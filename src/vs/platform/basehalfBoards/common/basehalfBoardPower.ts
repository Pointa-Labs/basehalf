/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { IBaseHalfBoardCircuit, IBaseHalfBoardCircuitPart, IBaseHalfBoardCircuitState, baseHalfBoardLoneNode } from './basehalfBoardCircuit.js';

/**
 * Power over time (docs/specs/board-running.md, "Power over time", D187): a
 * part that needs power runs only while it has it, at every moment of a run.
 * A microcontroller starts from its reset when its power comes and stops when
 * it goes; logic, a clock, a reset, and a part on the I2C bus likewise. This
 * is what the run of a board asks of a part's power, and the spans in which
 * it had power, which its report says.
 */

/**
 * The least supply a microcontroller runs from, in volts, where the currents
 * are worked out: the least at which its data sheet runs any grade of it at
 * any clock, the ATmega328P from 1.8 V up to 4 MHz (DS40002061B section
 * 29.3, Fig. 29-1), the ATtiny85V from 1.8 V (2586Q, its speed grades), and
 * the ATmega2560V from 1.8 V up to 2 MHz (DS40002211A Figs 31-1 and 31-2),
 * which is also the lowest level of their brown-out detectors. Between it
 * and what its clock needs, a chip runs and is `low supply`.
 */
export const BASEHALF_BOARD_CHIP_RUN_VOLTS = 1.8;

/**
 * Whether a part's supply pin reaches its level: `VCC` a high, `GND` a low.
 * A net that two drivers fight over, as a ground that a pin drives high,
 * still has its supply's level: the fight is a `conflict`, and no loss of
 * power. With `weak`, a net that a weak high and a weak low both reach
 * counts too: its voltage decides, where the currents are worked out.
 */
export function baseHalfBoardReaches(state: IBaseHalfBoardCircuitState, part: IBaseHalfBoardCircuitPart, pin: string, weak = false): boolean {
	const node = part.nodes.get(pin) ?? baseHalfBoardLoneNode(part.name, pin);
	const level = state.level(node);
	return level === (pin === 'GND' ? 'low' : 'high') || state.conflicted(node) || (weak && level === 'unknown');
}

/** Whether a part's supply pins reach their levels: its `VCC` a high and its `GND` a low. */
export function baseHalfBoardHasLevels(state: IBaseHalfBoardCircuitState, part: IBaseHalfBoardCircuitPart): boolean {
	return baseHalfBoardReaches(state, part, 'VCC') && baseHalfBoardReaches(state, part, 'GND');
}

/**
 * Whether anything of the board could ever give a part power: whether its
 * `VCC` could reach a high and its `GND` a low with each button and contact
 * closed or open, and each MOSFET conducting or not, as suits each level
 * where it is sought. That is more than a run may reach, so that what is
 * found from it is only what no run could change: a supply pin in no net, a
 * net that nothing that gives reaches, a regulator whose enable is tied to
 * the ground. Where nothing could, the part is `no power` before the run;
 * where something could, as a key or a regulator's enable, the run is the
 * one to say whether it came.
 */
export function baseHalfBoardCouldHavePower(circuit: IBaseHalfBoardCircuit): (part: IBaseHalfBoardCircuitPart) => boolean {
	let could: ICould | undefined;
	return part => {
		could ??= couldReach(circuit);
		const nodeOf = (pin: string) => part.nodes.get(pin) ?? baseHalfBoardLoneNode(part.name, pin);
		return could.high.has(nodeOf('VCC')) && could.low.has(nodeOf('GND'));
	};
}

interface ICould {
	readonly high: ReadonlySet<string>;
	readonly low: ReadonlySet<string>;
}

/** The pins of a microcontroller's ports, which drive while it has power. */
const PORT_PIN = /^P[A-L][0-7]$/;

/**
 * The nodes each level could reach. A level comes from a supply's pin, from a
 * regulator that could give, and from the pins of a part that could have
 * power: a microcontroller's ports, logic, a clock's or a reset's output, a
 * motor driver's outputs. It goes through every switch, and weakly through a
 * resistor and what carries a level as a resistor does, and through a diode
 * one way, but not into a net that a supply's pin holds to the other level.
 */
function couldReach(circuit: IBaseHalfBoardCircuit): ICould {
	const high = new Set<string>(), low = new Set<string>();
	const heldHigh = new Set<string>(), heldLow = new Set<string>();
	/** Ways that carry both levels both ways: switches, which may close; and ways that carry them weakly, which a supply's pin of the other level stops. */
	const switches: (readonly [string, string])[] = [];
	const weak: (readonly [string, string])[] = [];
	/** A diode's ways: a high from its anode to its cathode, and a low from its cathode to its anode. */
	const highWays: (readonly [string, string])[] = [];
	const lowWays: (readonly [string, string])[] = [];
	/** What drives while what it needs could be had: the nodes it drives, high alone or either level. */
	const drivers: { readonly needs: () => boolean; readonly nodes: readonly string[]; readonly both: boolean }[] = [];
	for (const part of circuit.parts) {
		const nodeOf = (pin: string) => part.nodes.get(pin) ?? baseHalfBoardLoneNode(part.name, pin);
		const powered = () => high.has(nodeOf('VCC')) && low.has(nodeOf('GND'));
		const model = part.model;
		switch (model.is) {
			case 'supply':
				for (const [pin, volts] of model.volts) {
					(volts > 0 ? heldHigh : heldLow).add(nodeOf(pin));
					(volts > 0 ? high : low).add(nodeOf(pin));
				}
				break;
			case 'regulator': {
				const enable = model.enable;
				drivers.push({ needs: () => high.has(nodeOf('VIN')) && low.has(nodeOf('GND')) && (enable === undefined || high.has(nodeOf(enable))), nodes: [nodeOf('VOUT')], both: false });
				break;
			}
			case 'chip':
				drivers.push({ needs: powered, nodes: [...part.nodes.keys()].filter(pin => PORT_PIN.test(pin)).map(nodeOf), both: true });
				break;
			case 'logic':
				drivers.push({ needs: powered, nodes: [...part.nodes.keys()].filter(pin => pin !== 'VCC' && pin !== 'GND').map(nodeOf), both: true });
				break;
			case 'clock':
			case 'reset':
				drivers.push({ needs: powered, nodes: [nodeOf('OUT')], both: true });
				break;
			case 'bridge':
				drivers.push({ needs: () => high.has(nodeOf('VM')) && low.has(nodeOf('GND')), nodes: [nodeOf('OUT1'), nodeOf('OUT2')], both: true });
				break;
			case 'button':
				switches.push([nodeOf('1'), nodeOf('2')]);
				break;
			case 'encoder':
				switches.push([nodeOf('A'), nodeOf('C')], [nodeOf('B'), nodeOf('C')]);
				break;
			case 'mosfet':
				switches.push([nodeOf('D'), nodeOf('S')]);
				break;
			case 'resistor':
			case 'motor':
			case 'heater':
			case 'thermistor':
				weak.push([nodeOf('1'), nodeOf('2')]);
				break;
			case 'potentiometer':
				weak.push([nodeOf('1'), nodeOf('2')], [nodeOf('2'), nodeOf('3')]);
				break;
			case 'diode':
				highWays.push([nodeOf('A'), nodeOf('K')]);
				lowWays.push([nodeOf('K'), nodeOf('A')]);
				break;
		}
	}
	let changed = true;
	const add = (set: Set<string>, node: string) => {
		if (!set.has(node)) {
			set.add(node);
			changed = true;
		}
	};
	while (changed) {
		changed = false;
		for (const driver of drivers) {
			if (driver.needs()) {
				for (const node of driver.nodes) {
					add(high, node);
					if (driver.both) {
						add(low, node);
					}
				}
			}
		}
		for (const [a, b] of switches) {
			for (const set of [high, low]) {
				if (set.has(a)) {
					add(set, b);
				}
				if (set.has(b)) {
					add(set, a);
				}
			}
		}
		for (const [a, b] of weak) {
			for (const [set, other] of [[high, heldLow], [low, heldHigh]] as const) {
				if (set.has(a) && !other.has(b)) {
					add(set, b);
				}
				if (set.has(b) && !other.has(a)) {
					add(set, a);
				}
			}
		}
		for (const [from, to] of highWays) {
			if (high.has(from) && !heldLow.has(to)) {
				add(high, to);
			}
		}
		for (const [from, to] of lowWays) {
			if (low.has(from) && !heldHigh.has(to)) {
				add(low, to);
			}
		}
	}
	return { high, low };
}

/**
 * The spans in which a part had power, each from a power-up to a power-down
 * or the end of the run. A power-up and a power-down at one moment leave no
 * span: the part ran no time.
 */
export class BaseHalfBoardPowerSpans {
	private readonly spans: [number, number | undefined][] = [];
	/** Whether the part had power at some moment of the run, for a time. */
	ran = false;
	/** Whether the part powered up at some moment and down at the same one. */
	tried = false;

	up(at: number): void {
		this.spans.push([at, undefined]);
	}

	down(at: number): void {
		const last = this.spans[this.spans.length - 1];
		if (last && last[1] === undefined) {
			if (last[0] === at) {
				this.spans.pop();
				this.tried = true;
			} else {
				last[1] = at;
				this.ran = true;
			}
		}
	}

	/** The spans up to the end of the run, as a report gives them: nothing where the part had power for the whole run. The first 200, as every list of a report. */
	report(end: number, most: number, seconds: (value: number) => number): readonly (readonly [number, number])[] | undefined {
		if (this.spans.length === 1 && this.spans[0][0] === 0 && this.spans[0][1] === undefined) {
			return undefined;
		}
		return this.spans.map(([from, to]) => [seconds(from), seconds(to ?? end)] as const).filter(([from, to]) => to > from).slice(0, most);
	}

	/** Whether it has power now. */
	get on(): boolean {
		const last = this.spans[this.spans.length - 1];
		return last !== undefined && last[1] === undefined;
	}

	/** Whether it had power at any moment, for a time or up to the end of the run. */
	get ever(): boolean {
		return this.ran || this.on;
	}
}
