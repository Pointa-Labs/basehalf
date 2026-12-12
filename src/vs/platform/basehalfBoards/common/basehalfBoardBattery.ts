/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * A battery over time (docs/specs/board-running.md, "A battery over time",
 * D243): a `supply` with a `curve` is a battery whose open-circuit voltage
 * follows the charge it has given, behind its inside resistance, `ohms`. So
 * it sags under a load by its `ohms`, as every supply with `ohms` does, and
 * falls as it empties, by its curve.
 */

/** The milliampere-hours of an ampere-second. */
export const BASEHALF_BOARD_MILLIAMPERE_HOURS = 1000 / 3600;

/**
 * The step its open-circuit voltage is taken in, in volts: a battery's
 * voltage moves by its curve as the run goes, and the circuit is worked out
 * again where it has moved by a millivolt (D243).
 */
export const BASEHALF_BOARD_BATTERY_STEP = 0.001;

/** The name a battery's share of its full voltage has among the values of a state, beside its part's name. */
export const BASEHALF_BOARD_BATTERY_SHARE = '#battery';

/**
 * Its open-circuit voltage after `given` milliampere-hours from full, by its
 * curve: on a straight line between the two points around it, and beyond
 * its last point on the line of its last piece, to 0 V at most, as a cell
 * past its cut-off falls (D243). The curve's first point is at 0.
 */
export function baseHalfBoardBatteryVolts(curve: readonly (readonly [number, number])[], given: number): number {
	if (given <= curve[0][0]) {
		return curve[0][1];
	}
	for (let index = 1; index < curve.length; index++) {
		const [x1, v1] = curve[index];
		if (given <= x1 || index === curve.length - 1) {
			const [x0, v0] = curve[index - 1];
			return Math.max(0, v0 + (v1 - v0) * (given - x0) / (x1 - x0));
		}
	}
	return curve[curve.length - 1][1];
}

/**
 * The share of its full voltage a battery gives open-circuit after `given`
 * milliampere-hours from full: its curve's voltage there over its curve's at
 * 0, by which each of its pins above 0 V is at its `volts` times that share.
 * So a curve of one cell is that of a battery of several in a row, as its
 * `volts` say (D243). It is taken in steps of a millivolt of its highest pin.
 */
export function baseHalfBoardBatteryShare(curve: readonly (readonly [number, number])[], given: number, highest: number): number {
	const share = baseHalfBoardBatteryVolts(curve, given) / curve[0][1];
	return highest > 0 ? Math.round(share * highest / BASEHALF_BOARD_BATTERY_STEP) * BASEHALF_BOARD_BATTERY_STEP / highest : share;
}
