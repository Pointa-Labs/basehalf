/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * The circuit of a board that is run (docs/specs/board-running.md, "The
 * circuit"): digital nets, with what drives them and what holds them weakly.
 * It knows no voltage and no current. A net is high, low, or neither; a
 * supply, a regulator, and an output pin drive a net; a level reaches a net
 * weakly through a resistor and from a pull-up; a pressed button makes two
 * nets one; a light is on while its anode reaches a high and its cathode a
 * low.
 */

/** What a part does in the circuit. */
export type BaseHalfBoardModel =
	/** Drives each of its named pins: high for a voltage above 0, low for 0. */
	| { readonly is: 'supply'; readonly volts: ReadonlyMap<string, number> }
	/** Drives `VOUT` high while `VIN` is high and `GND` low. */
	| { readonly is: 'regulator'; readonly volts: number }
	| { readonly is: 'resistor' }
	| { readonly is: 'led' }
	/** Joins its two pins while it is pressed: pads 1 and 2, or the two pins `between` names. */
	| { readonly is: 'button'; readonly between?: readonly [string, string] }
	| { readonly is: 'chip'; readonly chip: BaseHalfBoardChipKind; readonly clock: number; readonly firmware: string | undefined }
	/** While it has power, drives `OUT` low and high in turn, so many times a second. */
	| { readonly is: 'clock'; readonly hertz: number }
	/** While it has power, holds `OUT` low for so many seconds from the start, and high after: what resets a board when it is switched on. */
	| { readonly is: 'reset'; readonly seconds: number }
	/** Logic of the product's own: runs the netlist of gates a synthesizer wrote, by the ports its part names as pins. */
	| { readonly is: 'logic'; readonly netlist: string; readonly top: string | undefined }
	/** A part on the I2C bus, as its address and a map of registers: a sensor, a memory, a display. `registers` gives what the file says each holds at the start. */
	| { readonly is: 'i2c'; readonly address: number; readonly registers: ReadonlyMap<number, number> };

/** The microcontrollers that are run. */
export const BASEHALF_BOARD_CHIPS = ['atmega328p', 'attiny85'] as const;
export type BaseHalfBoardChipKind = typeof BASEHALF_BOARD_CHIPS[number];

/**
 * Which pins of a chip its own hardware is on, by the chip's own names, from
 * its data sheet: its I2C bus, its SPI bus, its serial port, and the pins it
 * measures, in the order of its channels. A chip has only what is run of it
 * (docs/specs/board-running.md, "The buses").
 */
export interface IBaseHalfBoardChipPins {
	readonly i2c?: { readonly sda: string; readonly scl: string };
	readonly spi?: { readonly mosi: string; readonly miso: string; readonly sck: string };
	readonly serial?: { readonly out: string; readonly in: string };
	readonly analog: readonly string[];
}

export const BASEHALF_BOARD_CHIP_PINS: Readonly<Record<BaseHalfBoardChipKind, IBaseHalfBoardChipPins>> = {
	// ADC6 and ADC7 are pins of the packages with 32 pins, and of no port.
	atmega328p: { i2c: { sda: 'PC4', scl: 'PC5' }, spi: { mosi: 'PB3', miso: 'PB4', sck: 'PB5' }, serial: { out: 'PD1', in: 'PD0' }, analog: ['PC0', 'PC1', 'PC2', 'PC3', 'PC4', 'PC5', 'ADC6', 'ADC7'] },
	// The ATtiny85's two buses are its one shift register, which the firmware clocks itself: not run as a bus.
	attiny85: { analog: ['PB5', 'PB2', 'PB4', 'PB3'] }
};

/** The addresses a part on an I2C bus may have: the seven bits, without those the standard keeps for itself. */
export const BASEHALF_BOARD_I2C_ADDRESS_LEAST = 0x08;
export const BASEHALF_BOARD_I2C_ADDRESS_MOST = 0x77;

/** The pins a model needs its part to have, by the names the model knows them by. A supply needs those it names, and a chip its supply pins. */
export const BASEHALF_BOARD_MODEL_PINS: Readonly<Record<Exclude<BaseHalfBoardModel['is'], 'supply' | 'chip' | 'logic'>, readonly string[]>> = {
	i2c: ['SDA', 'SCL', 'VCC', 'GND'],
	clock: ['OUT', 'VCC', 'GND'],
	reset: ['OUT', 'VCC', 'GND'],
	regulator: ['VIN', 'GND', 'VOUT'],
	resistor: ['1', '2'],
	led: ['A', 'K'],
	button: ['1', '2']
};

/** A part of the circuit: its model, and the node each of its pins is on. */
export interface IBaseHalfBoardCircuitPart {
	readonly name: string;
	readonly model: BaseHalfBoardModel;
	/** The node of each pin, by the pin's name: the name of its net, or a node of its own for a pin in no net. */
	readonly nodes: ReadonlyMap<string, string>;
}

export interface IBaseHalfBoardCircuit {
	readonly parts: readonly IBaseHalfBoardCircuitPart[];
	/** The names of the nets, which are nodes; a pin in no net is a node of its own and is not listed. */
	readonly nets: readonly string[];
}

/** The node of a pin that is in no net. No net has such a name. */
export function baseHalfBoardLoneNode(part: string, pin: string): string {
	return `~${part}.${pin}`;
}

/** What a pin of the microcontroller does at a moment. */
export type BaseHalfBoardPinState = 'high' | 'low' | 'input' | 'pullup';

/** What a net is at: high, low, held by nothing, or held both ways weakly. */
export type BaseHalfBoardLevel = 'high' | 'low' | 'none' | 'unknown';

export type BaseHalfBoardRunFindingKind = 'conflict' | 'floating' | 'no power' | 'unknown' | 'no resistor' | 'unsettled' | 'no pull-up' | 'not on the bus' | 'same address';

/** What a solving of the circuit found wrong, without the time, which the run adds. */
export interface IBaseHalfBoardCircuitFinding {
	readonly kind: BaseHalfBoardRunFindingKind;
	/** A pin (`U1.PB5`), a net, or a part. */
	readonly where: string;
	readonly message: string;
	/** For a conflict: the pins that hold the net, each as `PART.PIN`, by which a view shows where it is. */
	readonly pins?: readonly string[];
}

/** The circuit at one moment. */
export interface IBaseHalfBoardCircuitState {
	/** The level of a node. */
	level(node: string): BaseHalfBoardLevel;
	/** Whether two drivers hold a node to different levels: its level is then no question of weak holds. */
	conflicted(node: string): boolean;
	/** The lights that are on. */
	readonly lit: ReadonlySet<string>;
	readonly findings: readonly IBaseHalfBoardCircuitFinding[];
}

interface IDrive {
	readonly high: boolean;
	readonly who: string;
}

/**
 * Works out the circuit for what the microcontroller's pins do and which
 * buttons are pressed. `pinStates` gives each pin of the chip by its name;
 * a chip that has no power drives nothing. `others` gives what the pins of
 * the clocks and the logic parts do, by the part's name and the pin's: a
 * pin that is not among them drives nothing.
 */
export function solveBaseHalfBoardCircuit(circuit: IBaseHalfBoardCircuit, pinStates: ReadonlyMap<string, BaseHalfBoardPinState>, pressed: ReadonlySet<string>, others?: ReadonlyMap<string, ReadonlyMap<string, BaseHalfBoardPinState>>): IBaseHalfBoardCircuitState {
	const findings: IBaseHalfBoardCircuitFinding[] = [];

	// A pressed button makes its two nodes one.
	const joined = new Map<string, string>();
	const root = (node: string): string => {
		let at = node;
		for (let next = joined.get(at); next !== undefined; next = joined.get(at)) {
			at = next;
		}
		return at;
	};
	const nodeOf = (part: IBaseHalfBoardCircuitPart, pin: string) => root(part.nodes.get(pin) ?? baseHalfBoardLoneNode(part.name, pin));
	for (const part of circuit.parts) {
		if (part.model.is === 'button' && pressed.has(part.name)) {
			const a = nodeOf(part, '1'), b = nodeOf(part, '2');
			if (a !== b) {
				joined.set(a, b);
			}
		}
	}

	// What drives each node, what holds it weakly, and what joins it weakly to another.
	const strong = new Map<string, IDrive[]>();
	const pulled = new Map<string, boolean>();
	const through = new Map<string, string[]>();
	const drive = (node: string, high: boolean, who: string) => {
		const list = strong.get(node) ?? [];
		list.push({ high, who });
		strong.set(node, list);
	};
	for (const part of circuit.parts) {
		const model = part.model;
		if (model.is === 'supply') {
			for (const [pin, volts] of model.volts) {
				drive(nodeOf(part, pin), volts > 0, `${part.name}.${pin}`);
			}
		} else if (model.is === 'resistor') {
			const a = nodeOf(part, '1'), b = nodeOf(part, '2');
			through.set(a, [...through.get(a) ?? [], b]);
			through.set(b, [...through.get(b) ?? [], a]);
		} else if (model.is === 'clock' || model.is === 'reset' || model.is === 'logic') {
			for (const [pin, state] of others?.get(part.name) ?? []) {
				if (state === 'high' || state === 'low') {
					drive(nodeOf(part, pin), state === 'high', `${part.name}.${pin}`);
				}
			}
		} else if (model.is === 'chip') {
			for (const [pin, state] of pinStates) {
				if (state === 'high' || state === 'low') {
					drive(nodeOf(part, pin), state === 'high', `${part.name}.${pin}`);
				} else if (state === 'pullup') {
					pulled.set(nodeOf(part, pin), true);
				}
			}
		}
	}

	/** The levels that reach a node, and whether they are driven there or come weakly. */
	const reach = (node: string): { readonly high: boolean; readonly low: boolean; readonly driven: boolean } => {
		const drivers = strong.get(node);
		if (drivers) {
			return { high: drivers.some(driver => driver.high), low: drivers.some(driver => !driver.high), driven: true };
		}
		let high = false, low = false;
		const seen = new Set([node]);
		const queue = [node];
		for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
			if (pulled.get(next)) {
				high = true;
			}
			for (const other of through.get(next) ?? []) {
				if (seen.has(other)) {
					continue;
				}
				seen.add(other);
				const beyond = strong.get(other);
				if (beyond) {
					high = high || beyond.some(driver => driver.high);
					low = low || beyond.some(driver => !driver.high);
				} else {
					queue.push(other);
				}
			}
		}
		return { high, low, driven: false };
	};

	// A regulator drives its output while its input is high and its ground low; one may feed another.
	const regulators = circuit.parts.filter(part => part.model.is === 'regulator');
	const giving = new Set<string>();
	for (let changed = true; changed;) {
		changed = false;
		for (const part of regulators) {
			if (giving.has(part.name)) {
				continue;
			}
			const input = reach(nodeOf(part, 'VIN')), ground = reach(nodeOf(part, 'GND'));
			if (input.high && !input.low && ground.low && !ground.high) {
				giving.add(part.name);
				drive(nodeOf(part, 'VOUT'), true, `${part.name}.VOUT`);
				changed = true;
			}
		}
	}

	for (const [node, drivers] of strong) {
		if (drivers.some(driver => driver.high) && drivers.some(driver => !driver.high)) {
			findings.push({
				kind: 'conflict', where: node,
				message: `${drivers.map(driver => `${driver.who} holds it ${driver.high ? 'high' : 'low'}`).join(', and ')}: two drivers hold ${node.startsWith('~') ? 'one pin' : `the net "${node}"`} to different levels.`,
				pins: drivers.map(driver => driver.who)
			});
		}
	}

	const level = (node: string): BaseHalfBoardLevel => {
		const reached = reach(root(node));
		return reached.high && reached.low ? 'unknown' : reached.high ? 'high' : reached.low ? 'low' : 'none';
	};

	const lit = new Set<string>();
	for (const part of circuit.parts) {
		if (part.model.is !== 'led') {
			continue;
		}
		const anode = reach(nodeOf(part, 'A')), cathode = reach(nodeOf(part, 'K'));
		// A side that both levels reach, as one on a net two drivers fight over, has no level that lights a light.
		if (anode.high && !anode.low && cathode.low && !cathode.high) {
			lit.add(part.name);
			if (anode.driven && cathode.driven) {
				findings.push({ kind: 'no resistor', where: part.name, message: `"${part.name}" is lit with no resistor on its way: its two sides are driven high and low.` });
			}
		}
	}
	const conflicted = (node: string) => {
		const drivers = strong.get(root(node));
		return !!drivers && drivers.some(driver => driver.high) && drivers.some(driver => !driver.high);
	};
	return { level, conflicted, lit, findings };
}

/**
 * The voltage of the supply that holds a node high: that of a supply's pin or
 * of a regulator's output on the node, or of the first found behind
 * resistors. Nothing when no supply and no regulator leads there. The
 * circuit works with levels; this is for what a chip measures against its
 * own supply (docs/specs/board-running.md, "What the chip measures").
 */
export function baseHalfBoardSupplyVolts(circuit: IBaseHalfBoardCircuit, node: string): number | undefined {
	const nodeOf = (part: IBaseHalfBoardCircuitPart, pin: string) => part.nodes.get(pin) ?? baseHalfBoardLoneNode(part.name, pin);
	const seen = new Set([node]);
	const queue = [node];
	for (let at = queue.shift(); at !== undefined; at = queue.shift()) {
		for (const part of circuit.parts) {
			const model = part.model;
			if (model.is === 'supply') {
				for (const [pin, volts] of model.volts) {
					if (volts > 0 && nodeOf(part, pin) === at) {
						return volts;
					}
				}
			} else if (model.is === 'regulator' && nodeOf(part, 'VOUT') === at) {
				return model.volts;
			}
		}
		for (const part of circuit.parts) {
			if (part.model.is !== 'resistor') {
				continue;
			}
			const a = nodeOf(part, '1'), b = nodeOf(part, '2');
			const other = a === at ? b : b === at ? a : undefined;
			if (other !== undefined && !seen.has(other)) {
				seen.add(other);
				queue.push(other);
			}
		}
	}
	return undefined;
}
