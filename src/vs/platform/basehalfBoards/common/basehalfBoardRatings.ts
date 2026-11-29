/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardChipKind, BaseHalfBoardPartFigures, IBaseHalfBoardElectrical } from './basehalfBoardCircuit.js';
import { IBaseHalfBoard, IBaseHalfBoardFileError } from './basehalfBoardFormat.js';

/**
 * The figures of the parts of a board whose currents a run works out
 * (docs/specs/board-running.md, "What a part is in the solve"), each with
 * its source in the specification: what a microcontroller draws, drops,
 * and may carry, by its data sheet; the forward voltage of a light by its
 * colour; the heat a resistor and a regulator take by their footprints;
 * and the reading of a resistor's ohms and a light's colour from the
 * part's `value`.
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
}

/**
 * The ATmega328P by the data sheet of the ATmega48A/PA/88A/PA/168A/PA/328/P,
 * and the ATtiny85 by that of the ATtiny25/45/85: Absolute Maximum Ratings,
 * DC Characteristics (the supply current while active at 8 MHz and 5 V,
 * the pull-up of 20 to 50 kilohms, the currents the output voltages are given
 * at, the input voltages that read low and high), and Typical Characteristics, Pin Driver Strength (the output
 * voltage against the current at 25 degrees).
 */
export const BASEHALF_BOARD_CHIP_FIGURES: Readonly<Record<BaseHalfBoardChipKind, IBaseHalfBoardChipFigures>> = {
	atmega328p: { ampsPerHertzVolt: 5.2e-3 / (8e6 * 5), outputOhms: [40, 25], pullUpOhms: 35000, pinAmpsMost: 0.04, supplyAmpsMost: 0.2, pinVoltsBeyond: 0.5, supplyVoltsMost: 6, pinAmpsRecommended: [0.01, 0.02], inputLow: 0.3, inputHigh: 0.6 },
	attiny85: { ampsPerHertzVolt: 5e-3 / (8e6 * 5), outputOhms: [40, 25], pullUpOhms: 35000, pinAmpsMost: 0.04, supplyAmpsMost: 0.2, pinVoltsBeyond: 0.5, supplyVoltsMost: 6, pinAmpsRecommended: [0.005, 0.01], inputLow: 0.3, inputHigh: 0.6 }
};

/** A figure at a supply voltage: in proportion between its figures at 3 V and at 5 V, and the nearer of the two beyond them. */
export function baseHalfBoardAtSupply(pair: readonly [number, number], volts: number): number {
	const share = Math.min(1, Math.max(0, (volts - 3) / 2));
	return pair[0] + (pair[1] - pair[0]) * share;
}

/** The supply voltage a microcontroller's figures are taken at where nothing of the board holds its `VCC`. */
export const BASEHALF_BOARD_CHIP_VOLTS_UNKNOWN = 5;

/** A pressed button: the most contact resistance of a small tactile switch. */
export const BASEHALF_BOARD_BUTTON_OHMS = 0.1;
/** A resistor of 0 ohms is taken as this much. */
export const BASEHALF_BOARD_ZERO_OHMS = 0.001;
/** A light above its threshold, and the current it is given its forward voltage at. */
export const BASEHALF_BOARD_LIGHT_OHMS = 10;
export const BASEHALF_BOARD_LIGHT_AT = 0.02;
/** The most current of a light whose model gives none. */
export const BASEHALF_BOARD_LIGHT_AMPS = 0.02;
/** The own current of a clock, a reset, logic, and a part on the I2C bus while it has power, and the output resistance of what it drives. */
export const BASEHALF_BOARD_SMALL_PART_AMPS = 0.001;
export const BASEHALF_BOARD_SMALL_PART_OUTPUT_OHMS = 25;
/** A regulator whose model gives none: the typical dropout and own current of the AP2112K-3.3, by its data sheet. */
export const BASEHALF_BOARD_REGULATOR_DROPOUT = 0.25;
export const BASEHALF_BOARD_REGULATOR_QUIESCENT = 0.000055;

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
				if (part.value === undefined) {
					unknown.push(part.name);
					break;
				}
				const ohms = baseHalfBoardOhms(part.value);
				if (ohms === undefined) {
					errors.push({ path: `${part.path}.value`, line: part.line, message: `The "value" of a resistor is its ohms in a run of a board with a supply: a number with R, k, or M after it or in place of its point, as "330", "4k7", "4.7k", "10K", "1M", "330R", or "0R"; "${part.value}" is none of these.` });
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
