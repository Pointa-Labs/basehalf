/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardSensedQuantity } from './basehalfBoardCircuit.js';

/**
 * An analog sensor on a board (docs/specs/board-running.md, "An analog
 * sensor", D195): a part whose outputs are voltages that a curve from its data
 * sheet gives for what it senses, which a world's sense sets. Its figures are
 * its own, from its part file or its board (D196): the engine knows no sensor
 * by its name. A sensor that is a chip on a bus is for a later round.
 */

/** What a sensor senses, as its model names it, and the form of a world's sense that sets it. */
export const BASEHALF_BOARD_SENSED_QUANTITIES: readonly BaseHalfBoardSensedQuantity[] = ['acceleration', 'rotation', 'distance', 'force'];

/** The unit of each quantity, as a reading of the world gives it. */
export const BASEHALF_BOARD_SENSED_UNITS: Readonly<Record<BaseHalfBoardSensedQuantity, string>> = { acceleration: 'g', rotation: 'degrees a second', distance: 'millimetres', force: 'newtons' };

/** The fields of a sensor's model, beside `is`. */
export const BASEHALF_BOARD_SENSOR_FIELDS: readonly string[] = ['senses', 'unit', 'curve', 'supply', 'outputs', 'amps', 'ohms', 'reads', 'every', 'delay', 'noise', 'body'];

/**
 * What a sensor of temperature senses (D210): the temperature of the body of
 * heat it is on, its model's `body`, as a thermistor reads its body, or else
 * the air around the board, in degrees Celsius, which the run works out.
 */
export const BASEHALF_BOARD_TEMPERATURE = 'temperature';

/**
 * The name of a quantity the run does not work out that a sensor senses
 * (D210): a word in lower case, as `moisture`, `light`, `humidity`, or
 * `co2`, of letters, digits, spaces, and hyphens, 40 at most.
 */
export const BASEHALF_BOARD_GIVEN_QUANTITY = /^[a-z][a-z0-9 -]{0,39}$/;

/** The most characters of the unit of a quantity the run does not work out. */
export const BASEHALF_BOARD_GIVEN_UNIT_MOST = 20;

/** Whether a sensor's quantity is one a world works out (D195); any other but temperature, which a board's heat works out, is given to a run (D210). */
export function isBaseHalfBoardWorkedQuantity(quantity: string): quantity is BaseHalfBoardSensedQuantity {
	return (BASEHALF_BOARD_SENSED_QUANTITIES as readonly string[]).includes(quantity);
}

/** Whether a run is given what a sensor of this quantity reads (D210): every quantity but those a world works out and temperature. */
export function isBaseHalfBoardGivenQuantity(quantity: string): boolean {
	return !isBaseHalfBoardWorkedQuantity(quantity) && quantity !== BASEHALF_BOARD_TEMPERATURE;
}

/** The unit a sensor's quantity is in: one a world works out has its own; one the run does not, the unit its model gives (D210). */
export function baseHalfBoardSensorUnit(quantity: string, unit: string | undefined): string {
	return isBaseHalfBoardWorkedQuantity(quantity) ? BASEHALF_BOARD_SENSED_UNITS[quantity] : quantity === BASEHALF_BOARD_TEMPERATURE ? '\u00b0C' : unit ?? '';
}

/** The output of a sensor whose model names none. */
export const BASEHALF_BOARD_SENSOR_OUTPUT = 'OUT';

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
