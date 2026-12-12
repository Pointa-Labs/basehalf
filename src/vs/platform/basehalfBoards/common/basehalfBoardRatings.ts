/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BASEHALF_BOARD_CORE_REGULATOR, BaseHalfBoardChipKind, BaseHalfBoardPartFigures, IBaseHalfBoardCircuit, IBaseHalfBoardCircuitPart, IBaseHalfBoardElectrical, baseHalfBoardCoreRegulator, baseHalfBoardLoneNode } from './basehalfBoardCircuit.js';
import { BASEHALF_BOARD_GROUND, BaseHalfBoardDcElement, solveBaseHalfBoardDc } from './basehalfBoardDc.js';
import { IBaseHalfBoard, IBaseHalfBoardFileError } from './basehalfBoardFormat.js';

/**
 * The figures of the parts of a board whose currents a run works out
 * (docs/specs/board-running.md, "What a part is in the solve"), each with
 * its source in the specification, the makers' data sheets read on
 * 2026-11-29 (D173): what a microcontroller draws, drops, and may carry,
 * and the least supply its clock needs; the forward voltage of a light by
 * its colour, and its curve by the family of its material; the heat a
 * resistor takes by its footprint and a regulator by its package; the
 * reading of a resistor's ohms and a light's colour from the part's
 * `value`; and the resistance of the CC pins of a USB-C receptacle to the
 * ground.
 */

/** What a microcontroller is in the solve. A pair is a figure at 3 V and at 5 V of its supply. */
export interface IBaseHalfBoardChipFigures {
	/**
	 * Its own current while it runs, typical, at a supply of 5 V: points of
	 * a clock in hertz and a current, the clocks rising. It is in proportion
	 * to the clock up to the first point, on the straight line between two,
	 * and on the line of the last two beyond the last; at another supply it
	 * is in proportion to the supply's voltage.
	 */
	readonly own: readonly (readonly [number, number])[];
	/** The output resistance of a pin that drives, high or low, typical. */
	readonly outputOhms: readonly [number, number];
	readonly pullUpOhms: number;
	/** The absolute maximum ratings: the current of a pin, of `VCC` and of `GND`, how far a pin's voltage may go beyond its supply and below its ground, and the supply's voltage. */
	readonly pinAmpsMost: number;
	readonly supplyAmpsMost: number;
	readonly pinVoltsBeyond: number;
	readonly supplyVoltsMost: number;
	/** The most supply at which its data sheet runs it: above it and within its absolute maximum is a note, not a finding. */
	readonly supplyVoltsRun: number;
	/** The current of a pin at which the data sheet gives its output voltages. */
	readonly pinAmpsRecommended: readonly [number, number];
	/**
	 * The share of its supply that an input reads as low at most, and as
	 * high at least, by the supply: each holds below the supply `below`, the
	 * supplies rising.
	 */
	readonly input: readonly { readonly below: number; readonly low: number; readonly high: number }[];
	/**
	 * Its safe operating area: the least supply at clocks of its own, each
	 * as a clock in hertz and a voltage, the clocks rising. Up to the first
	 * clock the first voltage holds, between two the voltage is in
	 * proportion, and above the last no supply runs it.
	 */
	readonly speed: readonly (readonly [number, number])[];
	/**
	 * The groups of its pins whose currents its data sheet sums: what the
	 * pins of a group sink together, and what they source together, each at
	 * most `amps`. A group is its ports by their letters, all of whose pins
	 * it has, and single pins: `['J', 'A', 'PG2']`.
	 */
	readonly groups?: readonly { readonly of: readonly string[]; readonly amps: number }[];
	/**
	 * For a chip whose own current is its core's on a supply pin of its own,
	 * as an RP2040's on its DVDD (D208): that pin, and the voltage its `own`
	 * points are at, in proportion to which it is drawn. Without it, `own`
	 * is at 5 V of `VCC`.
	 */
	readonly ownAt?: { readonly pin: string; readonly volts: number };
	/** The own current of its pins' supply, at a voltage of it, in proportion to which it is drawn, where its data sheet gives one apart. */
	readonly pinsOwn?: { readonly amps: number; readonly volts: number };
	/** Its pull-down, for a chip whose pins have one. */
	readonly pullDownOhms?: number;
	/** The least voltage of each supply pin at which it runs, for a chip of several supplies; without it, its `VCC` from 1.8 V. */
	readonly runVolts?: Readonly<Record<string, number>>;
	/** That its reset pin holds it below what its inputs read as low, and lets it go from what they read as high, as an RP2040's `RUN`. */
	readonly resetAtInputs?: boolean;
	/**
	 * Its ADC's sample-and-hold (D246): the capacitance that takes the voltage a
	 * measurement reads, and the resistance between it and the pin, from its
	 * data sheet's figure of the analog input circuitry. Without it, a
	 * measurement reads its pin's voltage at its moment.
	 */
	readonly sampleHold?: { readonly farads: number; readonly ohms: number };
}

/**
 * The sample-and-hold of the ADC of the ATmega328P, the ATtiny85, and the
 * ATmega2560 (D246), alike in their data sheets' figures of the analog input
 * circuitry: 14 pF to VCC/2, behind a resistance of 1 to 100 kilohms, of which
 * the run takes 100, the slowest the figure allows, as none is typical. Atmel
 * 7810D-AVR-01/15, the ATmega328P's automotive data sheet, Figure 23-8, p. 212 (DS40002061B, too
 * large to read, was not); 2586Q-AVR-08/2013 Figure 17-8, p. 129; DS40002211A
 * Figure 26-8, p. 276.
 */
const AVR_SAMPLE_HOLD = { farads: 14e-12, ohms: 100e3 };

/** The pins of a group of a chip: of each port by its letter, `PA0` to `PA7`, and each single pin. */
export function baseHalfBoardGroupPins(of: readonly string[]): readonly string[] {
	return of.flatMap(each => each.length === 1 ? Array.from({ length: 8 }, (_, bit) => `P${each}${bit}`) : [each]);
}

/** The pins of a group of a chip in words: `PJ0 to PJ7, PA0 to PA7, and PG2`. */
export function baseHalfBoardGroupWords(of: readonly string[]): string {
	const words = of.map(each => each.length === 1 ? `P${each}0 to P${each}7` : each);
	return words.length < 3 ? words.join(' and ') : `${words.slice(0, -1).join(', ')}, and ${words[words.length - 1]}`;
}

/**
 * The ATmega328P by Microchip's DS40002061B, the data sheet of the
 * ATmega48A/PA/88A/PA/168A/PA/328/P, and the ATtiny85 by Atmel's
 * 2586Q-AVR-08/2013, that of the ATtiny25/45/85 (docs/specs/board-running.md,
 * "The microcontrollers", where each figure has its place): the supply
 * current while active (DS40002061B Table 29-8 at 8 MHz, Fig. 31-333 at
 * 16 MHz; 2586Q Table 21-1); the drop of a pin at 25 degrees, 10 mA at 3 V
 * and 20 mA at 5 V, sinking and sourcing, whose mean is the resistance the
 * run takes for both chips (Figs 31-352 to 31-355; the ATtiny85's own, Figs
 * 22-19 and 22-21, within 3 ohms of it); the pull-up of 20 to 50 kilohms and
 * the currents the output voltages are given at (Table 30-1); the absolute
 * maxima (section 29.1); the input voltages that read low and high; and the
 * speed grades (section 29.3, Fig. 29-1; the ATtiny85 in its grade without
 * the V, from 2.7 V). The ATtiny85's pull-up and input voltages were not
 * read, and are taken as the ATmega328P's.
 *
 * The ATmega2560 by Microchip's DS40002211A, the data sheet of the
 * ATmega640/1280/1281/2560/2561, read on 2026-11-30 (D183): the supply
 * current while active (section 31.1 at 8 MHz, Fig. 32-2 at 16 MHz); the
 * drop of a pin (Figs 32-22 to 32-25), whose means are within 2 ohms of
 * the ATmega328P's, which the run takes; the pull-up on its curves (Figs
 * 32-17 and 32-18); the absolute maxima (section 31), of which 200 mA is of
 * each of its four VCC pins; the currents its output voltages are given at,
 * the sums of its groups of pins (section 31.1, notes 3 and 4), and its
 * input voltages; and its speed grade (Fig. 31-4), the ATmega2560V not
 * told apart.
 */
export const BASEHALF_BOARD_CHIP_FIGURES: Readonly<Record<BaseHalfBoardChipKind, IBaseHalfBoardChipFigures>> = {
	atmega328p: {
		own: [[8e6, 5.2e-3], [16e6, 9.6e-3]], outputOhms: [35, 25], pullUpOhms: 35000, pinAmpsMost: 0.04, supplyAmpsMost: 0.2, pinVoltsBeyond: 0.5, supplyVoltsMost: 6, supplyVoltsRun: 5.5,
		pinAmpsRecommended: [0.01, 0.02], input: [{ below: 2.4, low: 0.2, high: 0.7 }, { below: Infinity, low: 0.3, high: 0.6 }], speed: [[4e6, 1.8], [10e6, 2.7], [20e6, 4.5]], sampleHold: AVR_SAMPLE_HOLD
	},
	attiny85: {
		own: [[8e6, 5e-3]], outputOhms: [35, 25], pullUpOhms: 35000, pinAmpsMost: 0.04, supplyAmpsMost: 0.2, pinVoltsBeyond: 0.5, supplyVoltsMost: 6, supplyVoltsRun: 5.5,
		pinAmpsRecommended: [0.005, 0.01], input: [{ below: 2.4, low: 0.2, high: 0.7 }, { below: Infinity, low: 0.3, high: 0.6 }], speed: [[10e6, 2.7], [20e6, 4.5]], sampleHold: AVR_SAMPLE_HOLD
	},
	atmega2560: {
		own: [[8e6, 10e-3], [16e6, 20.3e-3]], outputOhms: [35, 25], pullUpOhms: 36000, pinAmpsMost: 0.04, supplyAmpsMost: 0.8, pinVoltsBeyond: 0.5, supplyVoltsMost: 6, supplyVoltsRun: 5.5,
		pinAmpsRecommended: [0.01, 0.02], input: [{ below: 2.4, low: 0.2, high: 0.7 }, { below: Infinity, low: 0.3, high: 0.6 }], speed: [[16e6, 4.5]], sampleHold: AVR_SAMPLE_HOLD,
		groups: [
			{ of: ['J', 'A', 'PG2'], amps: 0.2 },
			{ of: ['C', 'PG0', 'PG1', 'D', 'L'], amps: 0.2 },
			{ of: ['PG3', 'PG4', 'B', 'H'], amps: 0.2 },
			{ of: ['E', 'PG5'], amps: 0.1 },
			{ of: ['F', 'K'], amps: 0.1 }
		]
	},
	// The RP2040 by Raspberry Pi Ltd's RP2040 Datasheet, release 13 (docs/specs/board-running.md, "The RP2040", D208): its core's
	// current at DVDD of 1.1 V against its system clock, Fig. 173 at room temperature (both cores busy), and its pins' own at
	// IOVDD, Table 658; a pin at its drive of 4 mA, Fig. 172, the mean of 42 ohms sourcing and 31 sinking at 3.3 V; its
	// pull-up and pull-down, the middle of Table 646's 50 to 80 kilohms; no current of a pin or of a supply that it gives as a
	// maximum (Tables 643 and 646), so none held; a pin from -0.5 V to IOVDD and 0.5 V, and IOVDD to 3.63 V (Table 643); the
	// IOH and IOL of its output voltages, 4 mA, and its input levels by IOVDD (Table 646); IOVDD from 1.62 V with a crystal
	// of 1 to 15 MHz (Table 655, section 2.15.2.2); the sums of what its pins source and sink, 50 mA each (Table 646); its
	// supplies' least voltages (Table 655); and its RUN, held and let go at its inputs' levels.
	rp2040: {
		own: [[12e6, 4.7e-3], [50e6, 13.7e-3], [100e6, 23.6e-3], [150e6, 33.3e-3]], ownAt: { pin: 'DVDD', volts: 1.1 }, pinsOwn: { amps: 1.2e-3, volts: 3.3 },
		outputOhms: [37, 37], pullUpOhms: 65000, pullDownOhms: 65000, pinAmpsMost: Infinity, supplyAmpsMost: Infinity, pinVoltsBeyond: 0.5, supplyVoltsMost: 3.63, supplyVoltsRun: 3.63,
		pinAmpsRecommended: [0.004, 0.004], input: [{ below: 2.15, low: 0.35, high: 0.65 }, { below: 2.9, low: 0.7 / 2.5, high: 1.7 / 2.5 }, { below: Infinity, low: 0.8 / 3.3, high: 2 / 3.3 }],
		speed: [[15e6, 1.62]],
		groups: [{ of: Array.from({ length: 30 }, (_, index) => `GPIO${index}`), amps: 0.05 }],
		runVolts: { IOVDD: 1.62, DVDD: 1.05, VREG_VIN: 1.62 },
		resetAtInputs: true
	}
};

/** A figure at a supply voltage: in proportion between its figures at 3 V and at 5 V, and the nearer of the two beyond them. */
export function baseHalfBoardAtSupply(pair: readonly [number, number], volts: number): number {
	const share = Math.min(1, Math.max(0, (volts - 3) / 2));
	return pair[0] + (pair[1] - pair[0]) * share;
}

/** The supply voltage a chip's own current is given at. */
const OWN_AT_VOLTS = 5;

/** A chip's own current while it runs at a clock, typical, at a supply of 5 V: on the straight pieces of its points, from no current at no clock. */
export function baseHalfBoardOwnAmps(figures: IBaseHalfBoardChipFigures, hertz: number): number {
	const points: readonly (readonly [number, number])[] = [[0, 0], ...figures.own];
	let piece = 0;
	while (piece < points.length - 2 && hertz > points[piece + 1][0]) {
		piece++;
	}
	const [fromHertz, fromAmps] = points[piece], [toHertz, toAmps] = points[piece + 1];
	return fromAmps + (toAmps - fromAmps) * (hertz - fromHertz) / (toHertz - fromHertz);
}

/** The resistance a chip's own current is drawn through between its `VCC` (or the pin of `ownAt`) and its `GND` at a clock: what draws its current at the voltage its figures are at, and in proportion at another supply. */
export function baseHalfBoardOwnOhms(figures: IBaseHalfBoardChipFigures, hertz: number): number {
	return (figures.ownAt?.volts ?? OWN_AT_VOLTS) / baseHalfBoardOwnAmps(figures, hertz);
}

/** The shares of a supply that an input reads as low at most and as high at least, at that supply. */
export function baseHalfBoardInputLevels(figures: IBaseHalfBoardChipFigures, volts: number): { readonly low: number; readonly high: number } {
	return figures.input.find(each => volts < each.below) ?? figures.input[figures.input.length - 1];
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
/** The least current at which a light is lit where the currents are worked out: what makes a common indicator light seen. */
export const BASEHALF_BOARD_LIGHT_LIT = 0.001;

/**
 * The families of small lights, by their material, which their forward
 * voltage at 20 mA tells: below `below` volts. `slope` is the rise of the
 * voltage for each tenfold of the current, and `ohms` the resistance in
 * series (docs/specs/board-running.md, "A light's curve"). The nitrides'
 * are fitted to the three typical points of Kingbright's APT1608QBC/D,
 * DSAD9944, a blue light of 0603: 2.57, 2.80, and 3.30 V at 1, 5, and
 * 20 mA. The phosphides' agree within 0.05 V with those of its
 * APT1608SURCK, DSAD0926, a red one. The arsenides' were not read.
 */
export const BASEHALF_BOARD_LIGHT_FAMILIES: readonly { readonly family: 'arsenide' | 'phosphide' | 'nitride'; readonly below: number; readonly slope: number; readonly ohms: number }[] = [
	{ family: 'arsenide', below: 1.6, slope: 0.1, ohms: 1.5 },
	{ family: 'phosphide', below: 2.6, slope: 0.1, ohms: 7 },
	{ family: 'nitride', below: Infinity, slope: 0.18, ohms: 26 }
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
/**
 * The own current of a clock, a reset, logic, and a part on the I2C bus
 * while it has power, where its model gives no `amps` (D175): a round
 * figure, read from no data sheet, which errs toward a battery that lasts
 * less; and the output resistance of what it drives.
 */
export const BASEHALF_BOARD_SMALL_PART_AMPS = 0.001;
export const BASEHALF_BOARD_SMALL_PART_OUTPUT_OHMS = 25;
/**
 * The figures of a typical small LDO, which a regulator whose part gives
 * none of them is run with, each said in the report as assumed (D196): its
 * dropout of 0.25 V at 600 mA, in proportion to its current, and its own
 * current of 55 microamperes, taken from a data sheet of such a part,
 * Diodes Incorporated's DS39724 Rev. 2-2 (p. 8 of 18), and no part's own.
 */
export const BASEHALF_BOARD_REGULATOR_DROPOUT = 0.25;
export const BASEHALF_BOARD_REGULATOR_AMPS = 0.6;
export const BASEHALF_BOARD_REGULATOR_QUIESCENT = 0.000055;
/** The voltage over its ground from which a typical LDO's enable turns it on, taken from the same data sheet (p. 8 of 18); said as assumed where a regulator names its enable and gives no `enableVolts`. */
export const BASEHALF_BOARD_REGULATOR_ENABLE_VOLTS = 1.5;
/**
 * The most temperature of a regulator's inside, in degrees Celsius, that
 * turns its `watts` at 25 degrees into the heat it takes in other air where
 * its model gives `watts` and no `junction`: what regulators are made to run
 * at, said as assumed.
 */
export const BASEHALF_BOARD_REGULATOR_JUNCTION = 125;
/**
 * The inductance of a supply's lead where its board gives none and gives its
 * resistance (D211): 1 uH, the least of the lumped inductance of a lead of 3
 * to 10 feet and an adapter's filter, 1 to 10 uH, that Linear Technology's
 * Application Note 88 (Goran Perica, March 2001, Figure 1, p. 1) draws, and
 * the input inductance its measurements take. Said as assumed where a run
 * carries it. A supply of no resistance takes none: its lead and the board's
 * capacitors would ring without end.
 */
export const BASEHALF_BOARD_SUPPLY_HENRIES = 1e-6;
/** The temperature of the air around a board, in degrees Celsius, where a run gives none; a part's `watts` is the heat it takes in it. */
export const BASEHALF_BOARD_AMBIENT = 25;
/** The temperatures of the air a board is run in, in degrees Celsius. */
export const BASEHALF_BOARD_AMBIENT_LEAST = -40;
export const BASEHALF_BOARD_AMBIENT_MOST = 125;

/**
 * The resistance from a CC pin of a USB-C receptacle to the ground by which
 * a sink says that it is one, its Rd: 5.1 kilohms within 20% for a sink that
 * does not detect the current a source advertises, and within 10% for one
 * that does, by the USB Type-C Cable and Connector Specification, Release
 * 2.5, section 4.11.1, Table 4-28 and its note 2.
 */
export const BASEHALF_BOARD_USB_SINK_OHMS = 5100;
export const BASEHALF_BOARD_USB_SINK_SPREAD = 0.2;
export const BASEHALF_BOARD_USB_SINK_SPREAD_DETECTING = 0.1;

/** The least and the most Rd of a sink, by whether it detects the current a source advertises. */
export function baseHalfBoardUsbSinkRange(detects: boolean): readonly [number, number] {
	const spread = detects ? BASEHALF_BOARD_USB_SINK_SPREAD_DETECTING : BASEHALF_BOARD_USB_SINK_SPREAD;
	return [Math.round(BASEHALF_BOARD_USB_SINK_OHMS * (1 - spread)), Math.round(BASEHALF_BOARD_USB_SINK_OHMS * (1 + spread))];
}

/**
 * The colour words of a light, each with its forward voltage at 20 mA: red
 * by Kingbright's APT1608SURCK (1.95 V, within 0.05 V), blue and white by
 * its APT1608QBC/D (3.30 V), and the others typical of small lights of
 * their material, not read from a data sheet.
 */
export const BASEHALF_BOARD_LIGHT_COLOURS: readonly (readonly [string, number])[] = [
	['red', 2.0], ['orange', 2.0], ['amber', 2.0], ['yellow', 2.1], ['green', 2.2],
	['blue', 3.3], ['white', 3.3], ['ultraviolet', 3.4], ['uv', 3.4], ['infrared', 1.2], ['ir', 1.2]
];
/** The colour a light whose `value` names none is taken as: the visible colour of the least forward voltage. */
export const BASEHALF_BOARD_LIGHT_COLOUR_UNNAMED = 'red';

/**
 * The heat a resistor takes by the size of its footprint, in watts, at
 * 70 degrees: chip resistors by Yageo's RC_L specification (0402, 0603,
 * 0805, 1206, and 2512 read from it), and a through-hole resistor of 6 mm.
 */
export const BASEHALF_BOARD_RESISTOR_WATTS: readonly (readonly [string, number])[] = [
	['01005', 0.031], ['0201', 0.05], ['0402', 0.063], ['0603', 0.1], ['0805', 0.125], ['1206', 0.25], ['1210', 0.5], ['2010', 0.75], ['2512', 1], ['axial', 0.25]
];

/**
 * The resistance of a regulator's package from its inside to the air, in
 * degrees Celsius for each watt, on a board of little copper in still air:
 * the heat it takes is the degrees its inside may rise above the air over
 * it. The SOT25 by the AP2112's data sheet, DS39724 (184); the others are
 * the round figures written before D173, which no data sheet was read for.
 */
export const BASEHALF_BOARD_PACKAGE_THERMAL: readonly (readonly [string, number])[] = [
	['sot23', 330], ['sot23_5', 184], ['sot89', 160], ['sot223', 100], ['to92', 200], ['dpak', 80], ['d2pak', 50], ['to220', 62.5]
];

/**
 * How a chip resistor's film follows its heat over time (D242), by the size
 * of its footprint: Vishay's D/CRCW e3, standard thick-film chip resistors,
 * document 20035, revision 14-Apr-2026, p. 5, "Single Pulse", the most
 * power of a single rectangular pulse of each time, P(t), that keeps it
 * within what its rating at 70 degrees keeps it at (its film at 155, p. 1).
 * Its film's rise after a time over its rise for good is then its rated
 * power over P(t): written as terms of a time in seconds and a share, which
 * sum to 1, fitted to the curve's points at each decade from 1 us to 100 s
 * within 1.3 percent of each. Each term's share is of the 85 degrees a watt
 * of film over air the size's rating makes, (155 - 70) / its watts; a
 * resistor whose own `watts` differ has the difference at the slowest term.
 * The other sizes have none.
 */
export const BASEHALF_BOARD_RESISTOR_NETWORKS: readonly (readonly [string, readonly (readonly [number, number])[]])[] = [
	['0402', [[1e-7, 0.0024], [1e-5, 0.0026], [3e-5, 0.0087], [0.001, 0.0169], [0.003, 0.0796], [0.1, 0.2203], [0.3, 0.3373], [3, 0.0668], [10, 0.2654]]],
	['0603', [[1e-7, 0.0018], [1e-5, 0.0034], [3e-5, 0.0023], [0.001, 0.018], [0.003, 0.0583], [0.1, 0.2385], [0.3, 0.1691], [3, 0.2896], [10, 0.219]]],
	['0805', [[1e-7, 0.0015], [1e-5, 0.0019], [3e-5, 0.004], [0.001, 0.0201], [0.003, 0.029], [0.1, 0.2558], [0.3, 0.0598], [3, 0.3727], [10, 0.2552]]],
	['1206', [[1e-7, 0.0018], [1e-5, 0.001], [3e-5, 0.0055], [0.001, 0.0198], [0.003, 0.0338], [0.1, 0.1876], [0.3, 0.3154], [3, 0.1594], [10, 0.2757]]],
	['2512', [[1e-7, 0.0019], [1e-5, 0.0004], [3e-5, 0.0069], [0.001, 0.008], [0.003, 0.0575], [0.1, 0.2266], [0.3, 0.1371], [3, 0.3483], [10, 0.2133]]]
];

/** The air a chip resistor's rating is given in, and the most temperature of its film, in degrees Celsius (Vishay 20035, p. 1). */
export const BASEHALF_BOARD_RESISTOR_AIR = 70;
export const BASEHALF_BOARD_RESISTOR_FILM = 155;

/**
 * How a package's junction follows its heat over time (D241): the shape of
 * its transient thermal impedance from the junction to the air, a single
 * pulse on a small board in still air, as terms of a time in seconds and a
 * share of its resistance to the air, which sum to 1. Each was fitted to a
 * data sheet's curve of a part in that package, read at each decade from a
 * millisecond to 100 or 1000 seconds, to within 0.02 of each reading over
 * the package's resistance (TO-220 within 0.05, hotter at 10 s); no
 * regulator's data sheet read gives one (D241):
 * - `sot223`: Diodes Incorporated's FZT851, DS33174 Rev. 7-2, p. 3, on
 *   52 x 52 mm of 2 oz copper, 42 degrees a watt at the end.
 * - `sot23`, and `sot23_5` as it: Diodes Incorporated's FMMT491, DS33091
 *   Rev. 8-2, p. 3, on 15 x 15 mm of 1 oz copper, 250.
 * - `sot89`: Diodes Incorporated's FCX491A, DS33055 Rev. 6-2, p. 3, Fig. 2,
 *   on 15 x 15 mm of 1 oz copper, 125.
 * - `dpak`: Zetex's ZXMN6A25K, Issue 3, November 2006, p. 3, on 25 x 25 mm
 *   of 1 oz copper, 59.1.
 * - `to220`: ST's BTA16, DS2114 Rev 11, p. 4, Figure 5, in its relative
 *   form against its 60 degrees a watt to the air.
 * A `to92` and a `d2pak` have none: no such curve was read.
 */
export const BASEHALF_BOARD_PACKAGE_NETWORKS: readonly (readonly [string, readonly (readonly [number, number])[]])[] = [
	['sot223', [[0.001, 0.05], [0.003, 0.026], [0.1, 0.089], [0.3, 0.214], [10, 0.184], [20, 0.172], [300, 0.265]]],
	['sot23', [[0.001, 0.046], [0.1, 0.126], [0.3, 0.434], [10, 0.145], [20, 0.173], [300, 0.076]]],
	['sot23_5', [[0.001, 0.046], [0.1, 0.126], [0.3, 0.434], [10, 0.145], [20, 0.173], [300, 0.076]]],
	['sot89', [[0.001, 0.042], [0.03, 0.031], [0.1, 0.008], [1, 0.336], [3, 0.06], [50, 0.523]]],
	['dpak', [[0.001, 0.016], [0.003, 0.017], [0.3, 0.087], [1, 0.014], [20, 0.276], [50, 0.291], [300, 0.299]]],
	['to220', [[0.001, 0.012], [0.01, 0.005], [0.1, 0.02], [1, 0.025], [50, 0.938]]]
];

/**
 * The resistance to the air of the part each package's network was fitted
 * to, on the board its curve was taken on, in degrees Celsius for each watt
 * (the figures above): each term keeps its share of it, and a part's own
 * resistance differs from it at the slowest term, its board's (D241).
 */
export const BASEHALF_BOARD_PACKAGE_NETWORK_THERMAL: Readonly<Record<string, number>> = {
	sot223: 42, sot23: 250, sot23_5: 250, sot89: 125, dpak: 59.1, to220: 60
};

/** Where each package's network is from, as the report says it. */
export const BASEHALF_BOARD_PACKAGE_NETWORK_FROM: Readonly<Record<string, string>> = {
	sot223: 'Diodes Incorporated\'s FZT851 (DS33174 Rev. 7-2, p. 3)',
	sot23: 'Diodes Incorporated\'s FMMT491 (DS33091 Rev. 8-2, p. 3)',
	sot23_5: 'Diodes Incorporated\'s FMMT491, a sot23 (DS33091 Rev. 8-2, p. 3)',
	sot89: 'Diodes Incorporated\'s FCX491A (DS33055 Rev. 6-2, p. 3)',
	dpak: 'Zetex\'s ZXMN6A25K (Issue 3, p. 3)',
	to220: 'ST\'s BTA16 (DS2114 Rev 11, p. 4)'
};

/**
 * The most temperature of a MOSFET's junction, in degrees Celsius, that turns
 * its `watts` at 25 degrees into the heat it takes in other air where its
 * model gives `watts` and no `junction`: the most of the common silicon
 * MOSFETs' data sheets (D191), said as assumed. A MOSFET whose model gives
 * neither is held to no heat (D196).
 */
export const BASEHALF_BOARD_MOSFET_JUNCTION = 150;

/**
 * The time a MOSFET's drain takes to rise or to fall, in seconds, where its
 * model gives none: a tenth of a microsecond, the order of a small
 * logic-level MOSFET's switching from a pin through some 100 ohms in its
 * gate, which no data sheet was read for (D191).
 */
export const BASEHALF_BOARD_MOSFET_SWITCHING = 1e-7;

/** The heat a regulator takes in air of a temperature: the degrees its inside may rise above the air over its package's resistance to it, none where the air is as warm as its inside may be, and nothing for one held to no heat. */
export function baseHalfBoardRegulatorWatts(figures: Extract<BaseHalfBoardPartFigures, { is: 'regulator' }>, ambient: number): number | undefined {
	return figures.thermal === undefined ? undefined : Math.max(0, figures.junction - ambient) / figures.thermal;
}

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

/** The powers of ten a letter of a capacitor's value stands for: pico, nano, micro (written `u` or as the sign of micro), and milli. */
const FARAD_POWERS: Readonly<Record<string, number>> = { p: -12, n: -9, u: -6, '\u00b5': -6, '\u03bc': -6, m: -3 };

/**
 * The farads a capacitor's `value` says (D204): a number with `p`, `n`, `u`
 * or the sign of micro, or `m` after it or in place of its point, and `F`
 * after all, or a number of farads: `100nF`, `100n`, `0.1uF`, `4u7`, `10uF`,
 * `1000pF`, `0.000001`. Nothing for a value that is no such text.
 */
export function baseHalfBoardFarads(value: string): number | undefined {
	const text = value.trim().replace(/\s*F$/, '');
	const plain = /^(\d+(?:\.\d+)?|\.\d+)\s*([pnu\u00b5\u03bcm]?)$/.exec(text);
	// Written as a number in tens, so that 100n is 1e-7 to the last digit.
	if (plain) {
		return Number(`${plain[1]}e${plain[2] ? FARAD_POWERS[plain[2]] : 0}`);
	}
	// A letter in place of the point: 4u7, 2n2, 1p5.
	const pointed = /^(\d*)([pnu\u00b5\u03bcm])(\d+)$/.exec(text);
	if (pointed) {
		return Number(`${pointed[1] || '0'}.${pointed[3]}e${FARAD_POWERS[pointed[2]]}`);
	}
	return undefined;
}

/** The powers of ten a letter of an inductor's value stands for: nano, micro (written `u` or as the sign of micro), and milli. */
const HENRY_POWERS: Readonly<Record<string, number>> = { n: -9, u: -6, '\u00b5': -6, '\u03bc': -6, m: -3 };

/**
 * The henries an inductor's `value` says (D206): a number with `n`, `u` or
 * the sign of micro, or `m` after it or in place of its point, and `H` after
 * all: `100nH`, `10uH`, `4u7H`, `2m2H`, `1mH`, `0.5H`. Nothing for a value
 * that is no such text: a value without its `H` is not taken, for a number
 * alone may be another figure.
 */
export function baseHalfBoardHenries(value: string): number | undefined {
	const named = /^(.*?)\s*H$/.exec(value.trim());
	if (!named) {
		return undefined;
	}
	const text = named[1];
	const plain = /^(\d+(?:\.\d+)?|\.\d+)\s*([nu\u00b5\u03bcm]?)$/.exec(text);
	if (plain) {
		return Number(`${plain[1]}e${plain[2] ? HENRY_POWERS[plain[2]] : 0}`);
	}
	const pointed = /^(\d*)([nu\u00b5\u03bcm])(\d+)$/.exec(text);
	if (pointed) {
		return Number(`${pointed[1] || '0'}.${pointed[3]}e${HENRY_POWERS[pointed[2]]}`);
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
			case 'capacitor': {
				// Its farads are its model's, or its value's (D204); its rated voltage is its own, or it is held to none (D196).
				const farads = model.farads ?? (part.value !== undefined ? baseHalfBoardFarads(part.value) : undefined);
				if (farads === undefined || !(farads > 0)) {
					errors.push(part.value === undefined || model.farads !== undefined
						? { path: `${part.path}.model`, line: part.line, message: 'A capacitor in a run of a board with a supply has its farads: its "value", as "100nF", "0.1uF", "4u7", or "10\u00b5F", or "farads" in its model.' }
						: { path: `${part.path}.value`, line: part.line, message: `The "value" of a capacitor is its farads in a run of a board with a supply: a number with p, n, u, or m after it or in place of its point, and F after all, as "100nF", "100n", "0.1uF", "4u7", "10\u00b5F", or "1000pF"; "${part.value}" is none of these. Its model may give its "farads" instead: { "is": "capacitor", "farads": 1e-6 }.` });
					break;
				}
				// Its rated voltage not given is said in the report's figures, as a light's most current is (D196).
				parts.set(part.name, {
					is: 'capacitor', farads, ohms: model.ohms ?? 0, volts: model.volts,
					leakOhms: model.leakage !== undefined && model.volts !== undefined ? model.volts / model.leakage : undefined,
					ripple: model.ripple
				});
				break;
			}
			case 'inductor': {
				// Its henries are its model's, or its value's (D206); its resistance and its rated current are its own, or none.
				const henries = model.henries ?? (part.value !== undefined ? baseHalfBoardHenries(part.value) : undefined);
				if (henries === undefined || !(henries > 0)) {
					errors.push(part.value === undefined || model.henries !== undefined
						? { path: `${part.path}.model`, line: part.line, message: 'An inductor in a run of a board with a supply has its henries: its "value", as "10uH", "4u7H", or "1mH", or "henries" in its model.' }
						: { path: `${part.path}.value`, line: part.line, message: `The "value" of an inductor is its henries in a run of a board with a supply: a number with n, u, or m after it or in place of its point, and H after all, as "100nH", "10uH", "4u7H", or "1mH"; "${part.value}" is none of these. Its model may give its "henries" instead: { "is": "inductor", "henries": 0.001 }.` });
					break;
				}
				parts.set(part.name, { is: 'inductor', henries, ohms: model.ohms ?? 0, amps: model.amps });
				break;
			}
			case 'led': {
				const named = baseHalfBoardLightColour(part.value);
				const volts = model.volts ?? named?.volts ?? BASEHALF_BOARD_LIGHT_COLOURS.find(([word]) => word === BASEHALF_BOARD_LIGHT_COLOUR_UNNAMED)![1];
				parts.set(part.name, {
					is: 'led', volts, amps: model.amps,
					...model.volts === undefined && !named ? { note: `Its colour is not named in its "value", so it is taken as ${BASEHALF_BOARD_LIGHT_COLOUR_UNNAMED}, at ${volts} V at 20 mA: name its colour, as "value": "green", or give its "volts".` } : {}
				});
				break;
			}
			case 'regulator': {
				// Its heat is held to its own rating (D196): its most temperature inside, through its package's resistance to the air, the
				// package's own by its footprint or what gives the model's watts at 25 degrees. A model that gives neither is held to none.
				const junction = model.junction ?? BASEHALF_BOARD_REGULATOR_JUNCTION;
				const rated = model.junction !== undefined || model.watts !== undefined;
				const found = rated && model.watts === undefined ? baseHalfBoardRegulatorPackage(part.footprintName, part.footprint.pads.length) : undefined;
				const thermal = !rated ? undefined : model.watts !== undefined ? (junction - BASEHALF_BOARD_AMBIENT) / model.watts : BASEHALF_BOARD_PACKAGE_THERMAL.find(([name]) => name === found)?.[1];
				// Its junction follows its heat over time by its package's network, by its footprint, where one is known (D241).
				const shape = thermal !== undefined ? baseHalfBoardRegulatorPackage(part.footprintName, part.footprint.pads.length) : undefined;
				const network = BASEHALF_BOARD_PACKAGE_NETWORKS.find(([name]) => name === shape)?.[1];
				// Its drop is a line of its current, from what it drops at no current to its dropout at the current it is given at (D196).
				const dropout = model.dropout ?? BASEHALF_BOARD_REGULATOR_DROPOUT;
				parts.set(part.name, {
					is: 'regulator', dropout, dropoutLeast: model.dropoutLeast ?? 0, amps: model.amps ?? BASEHALF_BOARD_REGULATOR_AMPS, rated: model.amps, quiescent: model.quiescent ?? BASEHALF_BOARD_REGULATOR_QUIESCENT,
					thermal, junction, package: model.watts === undefined && thermal !== undefined ? found : undefined,
					...network ? { network, networkOf: shape } : {},
					...model.enable !== undefined ? { enable: { pin: model.enable, volts: model.enableVolts ?? BASEHALF_BOARD_REGULATOR_ENABLE_VOLTS } } : {},
					...rated && thermal === undefined ? { note: `Its footprint is no package of the table, so its heat is held to no rating: give its "watts" in its model, the heat its package takes on this board with 25 \u00b0C around it.` } : {}
				});
				break;
			}
			case 'supply':
				// Its lead's inductance, its own, or a typical lead's where it gives the resistance that damps it: a typical lead with none
				// would ring with the board's capacitors without end, which no lead does, so a supply of no "ohms" has none of a lead
				// unless it gives it, nor one that holds its current at a limit, whose current its lead would carry on (D244); and its own
				// figure of a pulse (D211).
				parts.set(part.name, {
					is: 'supply', ohms: model.ohms ?? 0, amps: model.amps, capacity: model.capacity, henries: model.henries ?? ((model.ohms ?? 0) > 0 && model.limitAmps === undefined ? BASEHALF_BOARD_SUPPLY_HENRIES : 0),
					...model.pulse !== undefined ? { pulse: model.pulse } : {}, ...model.pulseSeconds !== undefined ? { pulseSeconds: model.pulseSeconds } : {}
				});
				break;
			case 'chip':
				// An RP2040's core regulator, a part of the run inside the chip, with the figures of the chip's data sheet (D208).
				if (model.chip === 'rp2040') {
					const core = BASEHALF_BOARD_CORE_REGULATOR;
					parts.set(baseHalfBoardCoreRegulator(part.name), { is: 'regulator', dropout: core.dropout, dropoutLeast: core.dropoutLeast, amps: core.amps, rated: core.amps, quiescent: core.quiescent, thermal: undefined, junction: BASEHALF_BOARD_REGULATOR_JUNCTION, package: undefined });
				}
				break;
			case 'mosfet': {
				// Its heat warms its junction through its package's resistance to the air, as a regulator's warms its inside (D191), and
				// is held to its own rating: a model that gives neither its "junction" nor its "watts" is held to none (D196).
				const junction = model.junction ?? BASEHALF_BOARD_MOSFET_JUNCTION;
				const rated = model.junction !== undefined || model.watts !== undefined;
				const found = rated && model.watts === undefined ? baseHalfBoardRegulatorPackage(part.footprintName, part.footprint.pads.length) : undefined;
				const thermal = !rated ? undefined : model.watts !== undefined ? (junction - BASEHALF_BOARD_AMBIENT) / model.watts : BASEHALF_BOARD_PACKAGE_THERMAL.find(([name]) => name === found)?.[1];
				parts.set(part.name, {
					is: 'mosfet', thermal, junction, package: model.watts === undefined && thermal !== undefined ? found : undefined, switching: model.switching ?? BASEHALF_BOARD_MOSFET_SWITCHING,
					...rated && thermal === undefined ? { note: `Its footprint is no package of the table, so its heat is held to no rating: give its "watts" in its model, the heat its data sheet says it takes with 25 \u00b0C around it.` } : {}
				});
				break;
			}
			case 'potentiometer': {
				// Its whole resistance, as a resistor's ohms are read (docs/specs/world-running.md, "Actuators on a board").
				if (model.ohms === undefined && part.value === undefined) {
					unknown.push(part.name);
					break;
				}
				const ohms = model.ohms ?? baseHalfBoardOhms(part.value!);
				if (ohms === undefined) {
					errors.push({ path: `${part.path}.value`, line: part.line, message: `The "value" of a potentiometer is its whole resistance in a run of a board with a supply, written as a resistor's: "10k", "4k7", "100K"; "${part.value}" is none of these. Its ohms may be given in its model too: { "is": "potentiometer", "ohms": 10000 }.` });
					break;
				}
				parts.set(part.name, { is: 'potentiometer', ohms: ohms === 0 ? BASEHALF_BOARD_ZERO_OHMS : ohms });
				break;
			}
		}
	}
	return errors.length > 0 ? { electrical: undefined, errors } : { electrical: { parts, unknown } };
}

/** A CC pin of a USB-C receptacle in the circuit: whether it has its Rd to the ground, and what lies between it and the ground. */
export interface IBaseHalfBoardSinkPin {
	/** The pin, by the name the supply's model knows it by, and its node. */
	readonly pin: string;
	readonly node: string;
	/** Whether its whole resistance to the ground is within the range of a sink's Rd, or a resistor whose ohms are not known is on its way there. */
	readonly held: boolean;
	/** Whether the pin is on the ground itself. */
	readonly grounded: boolean;
	/** Its whole resistance to the ground through the board's resistors, where they lead there and their ohms are known. */
	readonly ohms: number | undefined;
	/** The resistors on its way to the ground. */
	readonly resistors: readonly string[];
}

/** A supply that names the CC pins of a USB-C receptacle: whether its sink detects the current a source advertises, the range of its Rd by that, and its two pins. */
export interface IBaseHalfBoardUsbSink {
	readonly part: string;
	readonly detects: boolean;
	readonly range: readonly [number, number];
	readonly pins: readonly IBaseHalfBoardSinkPin[];
}

/**
 * The supplies of a circuit that name the CC pins of a USB-C receptacle,
 * each with its two pins (docs/specs/board-running.md, "A USB-C sink"). The
 * ground is the net of each pin of the supply at 0 V, and a pin's Rd is the
 * whole resistance between the pin's net and the ground through the parts
 * with the model `resistor`, as the solve gives it with 1 V on the pin and
 * nothing else.
 */
export function baseHalfBoardUsbSinks(circuit: IBaseHalfBoardCircuit): readonly IBaseHalfBoardUsbSink[] {
	const nodeOf = (part: IBaseHalfBoardCircuitPart, pin: string) => part.nodes.get(pin) ?? baseHalfBoardLoneNode(part.name, pin);
	const sinks: IBaseHalfBoardUsbSink[] = [];
	for (const part of circuit.parts) {
		const model = part.model;
		if (model.is !== 'supply' || !model.cc) {
			continue;
		}
		const grounds = new Set([...model.volts].filter(([, volts]) => volts === 0).map(([pin]) => nodeOf(part, pin)));
		const at = (node: string) => grounds.has(node) ? BASEHALF_BOARD_GROUND : node;
		// The board's resistors, each between its two nodes with the ground as one, and its ohms where they are known.
		const resistors = circuit.parts.filter(other => other.model.is === 'resistor').map(other => {
			const figures = circuit.electrical?.parts.get(other.name);
			return { name: other.name, a: at(nodeOf(other, '1')), b: at(nodeOf(other, '2')), ohms: figures?.is === 'resistor' ? figures.ohms : undefined };
		});
		const detects = model.ccDetects === true;
		const range = baseHalfBoardUsbSinkRange(detects);
		sinks.push({
			part: part.name, detects, range,
			pins: model.cc.map((pin): IBaseHalfBoardSinkPin => {
				const node = nodeOf(part, pin);
				if (grounds.has(node)) {
					return { pin, node, held: false, grounded: true, ohms: 0, resistors: [] };
				}
				// The resistors its net reaches before the ground: one whose ohms are not known there counts as its Rd.
				const reached = new Set([node]);
				const on: typeof resistors = [];
				for (let more = true; more;) {
					more = false;
					for (const each of resistors) {
						if (!on.includes(each) && (reached.has(each.a) || reached.has(each.b))) {
							on.push(each);
							for (const end of [each.a, each.b]) {
								if (end !== BASEHALF_BOARD_GROUND && !reached.has(end)) {
									reached.add(end);
									more = true;
								}
							}
						}
					}
				}
				const toGround = on.some(each => each.a === BASEHALF_BOARD_GROUND || each.b === BASEHALF_BOARD_GROUND);
				const unknown = on.filter(each => each.ohms === undefined);
				if (toGround && unknown.length > 0) {
					return { pin, node, held: true, grounded: false, ohms: undefined, resistors: on.map(each => each.name) };
				}
				// 1 V on the pin: the current it gives is the inverse of its whole resistance to the ground.
				const elements: BaseHalfBoardDcElement[] = [...on.map((each): BaseHalfBoardDcElement => ({ is: 'resistor', a: each.a, b: each.b, ohms: each.ohms! })), { is: 'source', plus: node, minus: BASEHALF_BOARD_GROUND, volts: 1, ohms: 0 }];
				const solved = toGround ? solveBaseHalfBoardDc(elements).solution : undefined;
				const amps = solved?.amps[elements.length - 1] ?? 0;
				if (!(amps > 0)) {
					return { pin, node, held: false, grounded: false, ohms: undefined, resistors: [] };
				}
				const ohms = 1 / amps;
				return { pin, node, held: ohms >= range[0] * (1 - 1e-9) && ohms <= range[1] * (1 + 1e-9), grounded: false, ohms, resistors: on.filter((_, index) => solved!.amps[index] !== 0).map(each => each.name) };
			})
		});
	}
	return sinks;
}
