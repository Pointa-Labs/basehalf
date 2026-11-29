/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardChipKind, BaseHalfBoardPartFigures, IBaseHalfBoardCircuit, IBaseHalfBoardCircuitPart, IBaseHalfBoardElectrical, baseHalfBoardLoneNode } from './basehalfBoardCircuit.js';
import { IBaseHalfBoard, IBaseHalfBoardFileError } from './basehalfBoardFormat.js';

/**
 * The figures of the parts of a board whose currents a run works out
 * (docs/specs/board-running.md, "What a part is in the solve"), each with
 * its source in the specification: what a microcontroller draws, drops,
 * and may carry, and the least supply its clock needs, by its data sheet;
 * the forward voltage of a light by its colour, and its curve by the family
 * of its material; the heat a resistor and a regulator take by their
 * footprints; the reading of a resistor's ohms and a light's colour from
 * the part's `value`; and the resistors of the CC pins of a USB-C
 * receptacle.
 */

/** What a microcontroller is in the solve. A pair is a figure at 3 V and at 5 V of its supply. */
export interface IBaseHalfBoardChipFigures {
	/** Its own current while it runs, typical: in amperes for each hertz of its clock and each volt of its supply. */
	readonly ampsPerHertzVolt: number;
	/** The output resistance of a pin that drives, high or low, typical. */
	readonly outputOhms: readonly [number, number];
	readonly pullUpOhms: number;
	/** The absolute maximum ratings: the current of a pin, of `VCC` and of `GND`, how far a pin's voltage may go beyond its supply and below its ground, and the supply's voltage. */
	readonly pinAmpsMost: number;
	readonly supplyAmpsMost: number;
	readonly pinVoltsBeyond: number;
	readonly supplyVoltsMost: number;
	/** The current of a pin at which the data sheet gives its output voltages. */
	readonly pinAmpsRecommended: readonly [number, number];
	/** The share of its supply that an input reads as low at most, and as high at least. */
	readonly inputLow: number;
	readonly inputHigh: number;
	/**
	 * Its safe operating area: the least supply at clocks of its own, each
	 * as a clock in hertz and a voltage, the clocks rising. Up to the first
	 * clock the first voltage holds, between two the voltage is in
	 * proportion, and above the last no supply runs it.
	 */
	readonly speed: readonly (readonly [number, number])[];
}

/**
 * The ATmega328P by the data sheet of the ATmega48A/PA/88A/PA/168A/PA/328/P,
 * and the ATtiny85 by that of the ATtiny25/45/85: Absolute Maximum Ratings,
 * DC Characteristics (the supply current while active at 8 MHz and 5 V,
 * the pull-up of 20 to 50 kilohms, the currents the output voltages are given
 * at, the input voltages that read low and high), Typical Characteristics, Pin Driver Strength (the output
 * voltage against the current at 25 degrees), and Speed Grades (the maximum frequency against the supply; the
 * ATtiny85 in its grade without the V, from 2.7 V).
 */
export const BASEHALF_BOARD_CHIP_FIGURES: Readonly<Record<BaseHalfBoardChipKind, IBaseHalfBoardChipFigures>> = {
	atmega328p: { ampsPerHertzVolt: 5.2e-3 / (8e6 * 5), outputOhms: [40, 25], pullUpOhms: 35000, pinAmpsMost: 0.04, supplyAmpsMost: 0.2, pinVoltsBeyond: 0.5, supplyVoltsMost: 6, pinAmpsRecommended: [0.01, 0.02], inputLow: 0.3, inputHigh: 0.6, speed: [[4e6, 1.8], [10e6, 2.7], [20e6, 4.5]] },
	attiny85: { ampsPerHertzVolt: 5e-3 / (8e6 * 5), outputOhms: [40, 25], pullUpOhms: 35000, pinAmpsMost: 0.04, supplyAmpsMost: 0.2, pinVoltsBeyond: 0.5, supplyVoltsMost: 6, pinAmpsRecommended: [0.005, 0.01], inputLow: 0.3, inputHigh: 0.6, speed: [[10e6, 2.7], [20e6, 4.5]] }
};

/** A figure at a supply voltage: in proportion between its figures at 3 V and at 5 V, and the nearer of the two beyond them. */
export function baseHalfBoardAtSupply(pair: readonly [number, number], volts: number): number {
	const share = Math.min(1, Math.max(0, (volts - 3) / 2));
	return pair[0] + (pair[1] - pair[0]) * share;
}

/** The least supply a chip runs from at a clock, by its safe operating area: nothing above its fastest clock, where no supply runs it. */
export function baseHalfBoardLeastSupply(figures: IBaseHalfBoardChipFigures, hertz: number): number | undefined {
	const speed = figures.speed;
	if (hertz <= speed[0][0]) {
		return speed[0][1];
	}
	for (let index = 1; index < speed.length; index++) {
		const [fromHertz, fromVolts] = speed[index - 1], [toHertz, toVolts] = speed[index];
		if (hertz <= toHertz) {
			return fromVolts + (toVolts - fromVolts) * (hertz - fromHertz) / (toHertz - fromHertz);
		}
	}
	return undefined;
}

/** The fastest clock a chip runs at from a supply, by its safe operating area: nothing below its least supply, where it runs at no clock. */
export function baseHalfBoardMostClock(figures: IBaseHalfBoardChipFigures, volts: number): number | undefined {
	const speed = figures.speed;
	if (volts < speed[0][1]) {
		return undefined;
	}
	for (let index = speed.length - 1; index > 0; index--) {
		const [fromHertz, fromVolts] = speed[index - 1], [toHertz, toVolts] = speed[index];
		if (volts >= toVolts) {
			return toHertz;
		}
		if (volts >= fromVolts) {
			return fromHertz + (toHertz - fromHertz) * (volts - fromVolts) / (toVolts - fromVolts);
		}
	}
	return speed[0][0];
}

/** The supply voltage a microcontroller's figures are taken at where nothing of the board holds its `VCC`. */
export const BASEHALF_BOARD_CHIP_VOLTS_UNKNOWN = 5;

/** A pressed button: the most contact resistance of a small tactile switch. */
export const BASEHALF_BOARD_BUTTON_OHMS = 0.1;
/** A resistor of 0 ohms is taken as this much. */
export const BASEHALF_BOARD_ZERO_OHMS = 0.001;
/** The current a light is given its forward voltage at. */
export const BASEHALF_BOARD_LIGHT_AT = 0.02;
/** The most current of a light whose model gives none. */
export const BASEHALF_BOARD_LIGHT_AMPS = 0.02;
/** The least current at which a light is lit where the currents are worked out: what makes a common indicator light seen. */
export const BASEHALF_BOARD_LIGHT_LIT = 0.001;

/**
 * The families of small lights, by their material, which their forward
 * voltage at 20 mA tells: below `below` volts. `slope` is the rise of the
 * voltage for each tenfold of the current, and `ohms` the resistance in
 * series, both typical of the data sheets' curves of each family
 * (docs/specs/board-running.md, "A light's curve").
 */
export const BASEHALF_BOARD_LIGHT_FAMILIES: readonly { readonly family: 'arsenide' | 'phosphide' | 'nitride'; readonly below: number; readonly slope: number; readonly ohms: number }[] = [
	{ family: 'arsenide', below: 1.6, slope: 0.1, ohms: 1.5 },
	{ family: 'phosphide', below: 2.6, slope: 0.1, ohms: 7 },
	{ family: 'nitride', below: Infinity, slope: 0.2, ohms: 12 }
];

/** The currents of a curve's points: 1, 1.5, 2, 3, 4, 5, and 7 of each decade from a microampere to 1 A. */
const LIGHT_CURVE_CURRENTS: readonly number[] = (() => {
	const currents: number[] = [];
	for (let decade = -6; decade <= 0; decade++) {
		for (const step of [1, 1.5, 2, 3, 4, 5, 7]) {
			const amps = Number((step * 10 ** decade).toPrecision(3));
			if (amps <= 1) {
				currents.push(amps);
			}
		}
	}
	return currents;
})();

/** A light's voltage at a current by its family's law: its forward voltage at 20 mA, the slope for each tenfold of the current, and the resistance in series. */
export function baseHalfBoardLightLaw(volts: number, amps: number): number {
	const family = BASEHALF_BOARD_LIGHT_FAMILIES.find(each => volts < each.below)!;
	return volts + family.slope * Math.log10(amps / BASEHALF_BOARD_LIGHT_AT) + family.ohms * (amps - BASEHALF_BOARD_LIGHT_AT);
}

/**
 * The curve of a light of a forward voltage at 20 mA, as the points of its
 * straight pieces, each a voltage and a current: the law's at each current
 * of the curve, and before them the point at no current where the line of
 * the first piece, from 1 to 1.5 microamperes, reaches it, where the light begins to
 * conduct. So no piece is steeper than the one before it.
 */
export function baseHalfBoardLightCurve(volts: number): readonly (readonly [number, number])[] {
	const law = LIGHT_CURVE_CURRENTS.map(amps => [baseHalfBoardLightLaw(volts, amps), amps] as const);
	const [[firstVolts, firstAmps], [nextVolts, nextAmps]] = law;
	return [[firstVolts - (nextVolts - firstVolts) / (nextAmps - firstAmps) * firstAmps, 0], ...law];
}

/** The voltage of a light's curve at a current: on the straight piece that holds it, and on the last piece's line beyond the last point. */
export function baseHalfBoardLightVolts(curve: readonly (readonly [number, number])[], amps: number): number {
	let piece = 0;
	while (piece < curve.length - 2 && amps > curve[piece + 1][1]) {
		piece++;
	}
	const [fromVolts, fromAmps] = curve[piece], [toVolts, toAmps] = curve[piece + 1];
	return fromVolts + (toVolts - fromVolts) * (amps - fromAmps) / (toAmps - fromAmps);
}
/** The own current of a clock, a reset, logic, and a part on the I2C bus while it has power, and the output resistance of what it drives. */
export const BASEHALF_BOARD_SMALL_PART_AMPS = 0.001;
export const BASEHALF_BOARD_SMALL_PART_OUTPUT_OHMS = 25;
/** A regulator whose model gives none: the typical dropout and own current of the AP2112K-3.3, by its data sheet. */
export const BASEHALF_BOARD_REGULATOR_DROPOUT = 0.25;
export const BASEHALF_BOARD_REGULATOR_QUIESCENT = 0.000055;
/** The voltage over its ground from which a regulator's enable turns it on, where its model gives none: the AP2112K-3.3's EN input high threshold. */
export const BASEHALF_BOARD_REGULATOR_ENABLE_VOLTS = 1.5;

/**
 * The resistor from a CC pin of a USB-C receptacle to the ground by which a
 * sink says that it is one: the Rd of the USB Type-C Specification, 5.1 kilohms
 * within the 20% allowed a sink that does not tell the current a source offers.
 */
export const BASEHALF_BOARD_USB_SINK_OHMS = 5100;
export const BASEHALF_BOARD_USB_SINK_LEAST = 4080;
export const BASEHALF_BOARD_USB_SINK_MOST = 6120;

/** The colour words of a light, each with its forward voltage at 20 mA, typical of small lights of its material. */
export const BASEHALF_BOARD_LIGHT_COLOURS: readonly (readonly [string, number])[] = [
	['red', 2.0], ['orange', 2.0], ['amber', 2.0], ['yellow', 2.1], ['green', 2.2],
	['blue', 3.2], ['white', 3.2], ['ultraviolet', 3.4], ['uv', 3.4], ['infrared', 1.2], ['ir', 1.2]
];
/** The colour a light whose `value` names none is taken as: the visible colour of the least forward voltage. */
export const BASEHALF_BOARD_LIGHT_COLOUR_UNNAMED = 'red';

/** The heat a resistor takes by the size of its footprint, in watts: chip resistors of the RC series at 70 degrees, and a through-hole resistor of 6 mm. */
export const BASEHALF_BOARD_RESISTOR_WATTS: readonly (readonly [string, number])[] = [
	['01005', 0.031], ['0201', 0.05], ['0402', 0.063], ['0603', 0.1], ['0805', 0.125], ['1206', 0.25], ['1210', 0.5], ['2010', 0.75], ['2512', 1], ['axial', 0.25]
];

/**
 * The heat a regulator takes by its package, in watts: from 25 degrees
 * around it to 125 inside, through the package's resistance to the air on a
 * board of little copper, in still air.
 */
export const BASEHALF_BOARD_PACKAGE_WATTS: readonly (readonly [string, number, number])[] = [
	// The package, its resistance to the air in degrees for each watt, and the watts that makes.
	['sot23', 330, 0.3], ['sot23_5', 250, 0.4], ['sot89', 160, 0.6], ['sot223', 100, 1], ['to92', 200, 0.5], ['dpak', 80, 1.25], ['d2pak', 50, 2], ['to220', 62.5, 1.6]
];

/** The multiples a letter of a resistor's value stands for. */
const MULTIPLES: Readonly<Record<string, number>> = { R: 1, r: 1, k: 1e3, K: 1e3, M: 1e6, m: 1e-3 };

/**
 * The ohms a resistor's `value` says: a number with `R`, `k`, `K`, `M`, or
 * `m` after it or in place of its point, and the sign of ohms, `ohm`, or
 * `ohms` after all. Nothing for a value that is no such text.
 */
export function baseHalfBoardOhms(value: string): number | undefined {
	const text = value.trim().replace(/\s*(\u2126|\u03a9|ohms?)$/i, '');
	const plain = /^(\d+(?:\.\d+)?|\.\d+)\s*([RrKkMm]?)$/.exec(text);
	if (plain) {
		return Number(plain[1]) * (plain[2] ? MULTIPLES[plain[2]] : 1);
	}
	// A letter in place of the point: 4k7, 2R2, R47, 1M5.
	const pointed = /^(\d*)([RrKkMm])(\d+)$/.exec(text);
	if (pointed) {
		return Number(`${pointed[1] || '0'}.${pointed[3]}`) * MULTIPLES[pointed[2]];
	}
	return undefined;
}

/** The colour a light's `value` names, the first of the colour words in it, with its forward voltage. */
export function baseHalfBoardLightColour(value: string | undefined): { readonly colour: string; readonly volts: number } | undefined {
	const words = BASEHALF_BOARD_LIGHT_COLOURS.map(([word]) => word).join('|');
	const found = value === undefined ? null : new RegExp(`(?:^|[^a-z0-9])(${words})(?![a-z0-9])`, 'i').exec(value);
	if (!found) {
		return undefined;
	}
	const colour = found[1].toLowerCase();
	return { colour, volts: BASEHALF_BOARD_LIGHT_COLOURS.find(([word]) => word === colour)![1] };
}

/** The size of a resistor's footprint, by its name: the first piece between `_`, `-`, `.`, or `/` that is a size, or that begins with `axial`. */
export function baseHalfBoardResistorSize(footprint: string | undefined): string | undefined {
	for (const piece of (footprint ?? '').split(/[\/_.\-\s]+/)) {
		const size = /^[a-z]*(01005|0201|0402|0603|0805|1206|1210|2010|2512)$/i.exec(piece);
		if (size) {
			return size[1];
		}
		if (/^axial/i.test(piece)) {
			return 'axial';
		}
	}
	return undefined;
}

/** The package of a regulator's footprint, by the beginning of its name, with its pads for the two kinds of `sot23`. */
export function baseHalfBoardRegulatorPackage(footprint: string | undefined, pads: number): string | undefined {
	const name = (footprint ?? '').split('/').pop()!.replace(/\.kicad_mod$/i, '').toLowerCase().replace(/[-_\s]/g, '');
	if (name.startsWith('sot223')) {
		return 'sot223';
	}
	if (name.startsWith('sot25') || (name.startsWith('sot23') && pads >= 5)) {
		return 'sot23_5';
	}
	const begun = ([['sot23', 'sot23'], ['sot89', 'sot89'], ['to92', 'to92'], ['to252', 'dpak'], ['dpak', 'dpak'], ['to263', 'd2pak'], ['d2pak', 'd2pak'], ['to220', 'to220']] as const).find(([start]) => name.startsWith(start));
	return begun?.[1];
}

/**
 * What the currents of a run take of a board's parts beside their models
 * (docs/specs/board-running.md, "Ohms and colours"): nothing for a board
 * without a supply, whose currents are not worked out. A resistor's value
 * that is no number of ohms is an error of the file at the value.
 */
export function baseHalfBoardElectricalOf(board: IBaseHalfBoard): { readonly electrical: IBaseHalfBoardElectrical | undefined; readonly errors?: readonly IBaseHalfBoardFileError[] } {
	if (!board.parts.some(part => part.model?.is === 'supply')) {
		return { electrical: undefined };
	}
	const parts = new Map<string, BaseHalfBoardPartFigures>();
	const unknown: string[] = [];
	const errors: IBaseHalfBoardFileError[] = [];
	for (const part of board.parts) {
		const model = part.model;
		switch (model?.is) {
			case 'resistor': {
				// The model's own ohms, as a sensor's, take the place of the value, which is then not read.
				if (model.ohms === undefined && part.value === undefined) {
					unknown.push(part.name);
					break;
				}
				const ohms = model.ohms ?? baseHalfBoardOhms(part.value!);
				if (ohms === undefined) {
					errors.push({ path: `${part.path}.value`, line: part.line, message: `The "value" of a resistor is its ohms in a run of a board with a supply: a number with R, k, or M after it or in place of its point, as "330", "4k7", "4.7k", "10K", "1M", "330R", or "0R"; "${part.value}" is none of these. A resistor whose value is a name, as a sensor's, gives its ohms in its model: { "is": "resistor", "ohms": 5000 }.` });
					break;
				}
				const size = model.watts === undefined ? baseHalfBoardResistorSize(part.footprintName) : undefined;
				const watts = model.watts ?? BASEHALF_BOARD_RESISTOR_WATTS.find(([name]) => name === size)?.[1];
				parts.set(part.name, {
					is: 'resistor', ohms: ohms === 0 ? BASEHALF_BOARD_ZERO_OHMS : ohms, watts, size: watts === undefined ? undefined : size,
					...watts === undefined ? { note: `Its footprint names no size of resistor, so its heat is held to no rating: give its "watts" in its model, as { "is": "resistor", "watts": 0.25 }.` } : {}
				});
				break;
			}
			case 'led': {
				const named = baseHalfBoardLightColour(part.value);
				const volts = model.volts ?? named?.volts ?? BASEHALF_BOARD_LIGHT_COLOURS.find(([word]) => word === BASEHALF_BOARD_LIGHT_COLOUR_UNNAMED)![1];
				parts.set(part.name, {
					is: 'led', volts, amps: model.amps ?? BASEHALF_BOARD_LIGHT_AMPS,
					...model.volts === undefined && !named ? { note: `Its colour is not named in its "value", so it is taken as ${BASEHALF_BOARD_LIGHT_COLOUR_UNNAMED}, at ${volts} V at 20 mA: name its colour, as "value": "green", or give its "volts".` } : {}
				});
				break;
			}
			case 'regulator': {
				const found = model.watts === undefined ? baseHalfBoardRegulatorPackage(part.footprintName, part.footprint.pads.length) : undefined;
				const watts = model.watts ?? BASEHALF_BOARD_PACKAGE_WATTS.find(([name]) => name === found)?.[2];
				parts.set(part.name, {
					is: 'regulator', dropout: model.dropout ?? BASEHALF_BOARD_REGULATOR_DROPOUT, quiescent: model.quiescent ?? BASEHALF_BOARD_REGULATOR_QUIESCENT,
					amps: model.amps, watts, package: watts === undefined ? undefined : found,
					...model.enable !== undefined ? { enable: { pin: model.enable, volts: model.enableVolts ?? BASEHALF_BOARD_REGULATOR_ENABLE_VOLTS } } : {},
					...watts === undefined ? { note: `Its footprint is no package of the table, so its heat is held to no rating: give its "watts" in its model, the heat its package takes on this board.` } : {}
				});
				break;
			}
			case 'supply':
				parts.set(part.name, { is: 'supply', ohms: model.ohms ?? 0, amps: model.amps, capacity: model.capacity });
				break;
		}
	}
	return errors.length > 0 ? { electrical: undefined, errors } : { electrical: { parts, unknown } };
}

/** A CC pin of a USB-C receptacle in the circuit: whether it has its resistor to the ground, and what lies between it and the ground. */
export interface IBaseHalfBoardSinkPin {
	/** The pin, by the name the supply's model knows it by, and its node. */
	readonly pin: string;
	readonly node: string;
	/** Whether a resistor of the range of a sink's lies between its net and the ground, or one whose ohms are not known. */
	readonly held: boolean;
	/** Whether the pin is on the ground itself. */
	readonly grounded: boolean;
	/** The resistors between its net and the ground, each with its ohms where they are known. */
	readonly resistors: readonly { readonly name: string; readonly ohms: number | undefined }[];
}

/**
 * The supplies of a circuit that name the CC pins of a USB-C receptacle,
 * each with its two pins (docs/specs/board-running.md, "A USB-C sink"). The
 * ground is the net of each pin of the supply at 0 V, and a pin's resistor
 * is a part with the model `resistor` between the pin's net and the ground.
 */
export function baseHalfBoardUsbSinks(circuit: IBaseHalfBoardCircuit): readonly { readonly part: string; readonly pins: readonly IBaseHalfBoardSinkPin[] }[] {
	const nodeOf = (part: IBaseHalfBoardCircuitPart, pin: string) => part.nodes.get(pin) ?? baseHalfBoardLoneNode(part.name, pin);
	const sinks: { readonly part: string; readonly pins: readonly IBaseHalfBoardSinkPin[] }[] = [];
	for (const part of circuit.parts) {
		const model = part.model;
		if (model.is !== 'supply' || !model.cc) {
			continue;
		}
		const grounds = new Set([...model.volts].filter(([, volts]) => volts === 0).map(([pin]) => nodeOf(part, pin)));
		sinks.push({
			part: part.name,
			pins: model.cc.map(pin => {
				const node = nodeOf(part, pin);
				const resistors = circuit.parts.filter(other => other.model.is === 'resistor' && [[nodeOf(other, '1'), nodeOf(other, '2')], [nodeOf(other, '2'), nodeOf(other, '1')]].some(([one, two]) => one === node && grounds.has(two) && one !== two))
					.map(other => {
						const figures = circuit.electrical?.parts.get(other.name);
						return { name: other.name, ohms: figures?.is === 'resistor' ? figures.ohms : undefined };
					});
				const held = !grounds.has(node) && resistors.some(each => each.ohms === undefined || (each.ohms >= BASEHALF_BOARD_USB_SINK_LEAST && each.ohms <= BASEHALF_BOARD_USB_SINK_MOST));
				return { pin, node, held, grounded: grounds.has(node), resistors };
			})
		});
	}
	return sinks;
}
