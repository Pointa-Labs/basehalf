/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardSensedQuantity } from './basehalfBoardCircuit.js';

/**
 * An analog sensor on a board (docs/specs/board-running.md, "An analog
 * sensor", D195): a part whose outputs are voltages that a curve from its data
 * sheet gives for what it senses, which a world's sense sets. A sensor that is
 * a chip on a bus is for a later round.
 */

/** What a sensor senses, as its model names it, and the form of a world's sense that sets it. */
export const BASEHALF_BOARD_SENSED_QUANTITIES: readonly BaseHalfBoardSensedQuantity[] = ['acceleration', 'rotation', 'distance', 'force'];

/** The unit of each quantity, as a reading of the world gives it. */
export const BASEHALF_BOARD_SENSED_UNITS: Readonly<Record<BaseHalfBoardSensedQuantity, string>> = { acceleration: 'g', rotation: 'degrees a second', distance: 'millimetres', force: 'newtons' };

/** The fields of a sensor's model, beside `is`. */
export const BASEHALF_BOARD_SENSOR_FIELDS: readonly string[] = ['senses', 'curve', 'supply', 'outputs', 'amps', 'ohms', 'reads', 'every', 'delay', 'noise'];

/** The figures of a sensor, as a known part has them and a file may give them. */
export interface IBaseHalfBoardSensorFigures {
	readonly senses: BaseHalfBoardSensedQuantity;
	readonly curve: readonly (readonly [number, number])[];
	readonly supply?: number;
	readonly outputs: readonly string[];
	readonly amps: number;
	readonly ohms: number;
	readonly reads: number;
	readonly every?: number;
	readonly delay?: number;
	readonly noise?: number;
}

/**
 * The parts whose figures the run knows, by the part number their `value`
 * names (D195). The figures were written from the author's knowledge of each
 * maker's data sheet, not copied from the document, and each is to be held
 * against the PDF, at the page named, before a release relies on it:
 *
 * - The GP2Y0A41SK0F, Sharp's distance sensor of 40 to 300 mm, its output
 *   in volts at a supply of 5 V. Its Electro-optical Characteristics (p. 3):
 *   0.4 V at 300 mm and 2.25 V more at 40 mm, typical, and a current of
 *   12 mA; its timing chart (p. 3): a measurement every 16.5 ms, whose output
 *   comes at most 5 ms after it. Between 40 and 300 mm its output is in
 *   proportion to 1 / (L + 4.2 mm), as its curve against the inverse of the
 *   distance draws it (p. 4): through the two figures above, 11.636 / (L /
 *   10 + 0.42) + 0.0175 volts.
 * - The ADXL335, Analog Devices' accelerometer of three axes, its outputs a
 *   share of its supply. Its Specifications at a supply of 3 V (Table 1,
 *   p. 3): 1.5 V at 0 g, 300 mV a g, a range of 3.6 g either way at least, a
 *   current of 350 microamperes, and its outputs through 32 kilohms inside it.
 * - The ADXRS620, Analog Devices' rate gyroscope of 300 degrees a second
 *   either way, its output a share of its supply. Its Specifications at 5 V
 *   (Table 1, p. 3): 2.5 V at no rate, 6 mV a degree a second, a current of
 *   3.5 mA, and its output through 180 kilohms inside it.
 */
export const BASEHALF_BOARD_SENSORS: ReadonlyMap<string, IBaseHalfBoardSensorFigures> = new Map<string, IBaseHalfBoardSensorFigures>([
	['GP2Y0A41SK0F', {
		senses: 'distance',
		curve: [[40, 2.65], [50, 2.164], [60, 1.83], [80, 1.399], [100, 1.134], [150, 0.772], [200, 0.587], [250, 0.475], [300, 0.4]],
		outputs: ['OUT'], amps: 0.012, ohms: 25, reads: 300, every: 0.0165, delay: 0.005
	}],
	['ADXL335', { senses: 'acceleration', curve: [[-3.6, 0.42], [3.6, 2.58]], supply: 3, outputs: ['XOUT', 'YOUT', 'ZOUT'], amps: 0.00035, ohms: 32000, reads: 0 }],
	['ADXRS620', { senses: 'rotation', curve: [[-300, 0.7], [300, 4.3]], supply: 5, outputs: ['RATE'], amps: 0.0035, ohms: 180000, reads: 0 }]
]);

/** The output of a sensor whose part is no known one, where its model gives none. */
export const BASEHALF_BOARD_SENSOR_OUTPUT = 'OUT';

/** The known part a part's `value` names, by its number anywhere in it, whatever its case. */
export function baseHalfBoardKnownSensor(value: string | undefined): { readonly name: string; readonly figures: IBaseHalfBoardSensorFigures } | undefined {
	const upper = value?.toUpperCase() ?? '';
	for (const [name, figures] of BASEHALF_BOARD_SENSORS) {
		if (new RegExp(`(^|[^A-Z0-9])${name}([^A-Z0-9]|$)`).test(upper)) {
			return { name, figures };
		}
	}
	return undefined;
}

/**
 * The voltage of a sensor's output for what it senses (D195): its curve
 * interpolated in a straight line between its points, and held at its ends
 * beyond them; for an output that is a share of its supply, scaled by the
 * supply it has over the one its curve is at.
 */
export function baseHalfBoardSensorVolts(curve: readonly (readonly [number, number])[], supply: number | undefined, quantity: number, supplyNow: number): number {
	const scale = supply !== undefined ? supplyNow / supply : 1;
	if (curve.length === 0) {
		return 0;
	}
	if (quantity <= curve[0][0]) {
		return curve[0][1] * scale;
	}
	for (let index = 1; index < curve.length; index++) {
		const [x1, y1] = curve[index];
		if (quantity <= x1) {
			const [x0, y0] = curve[index - 1];
			return (y0 + (y1 - y0) * (quantity - x0) / (x1 - x0)) * scale;
		}
	}
	return curve[curve.length - 1][1] * scale;
}
