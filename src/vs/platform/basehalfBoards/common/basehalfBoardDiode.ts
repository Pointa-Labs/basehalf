/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * A diode (docs/specs/board-running.md, "A diode", D187): its figures where
 * its model gives none, and its curve, which the solve of the currents takes
 * as it takes a light's: straight pieces between points of a law, nothing
 * below the first, and nothing backward. The law has the shape of the
 * typical forward characteristics of the 1N4001 to 1N4007 at 25 degrees,
 * Diodes Incorporated's DS28002 Rev. 11-3, Fig. 2 (p. 3), read from its
 * picture: 0.70 V at 10 mA, 0.78 V at 0.1 A, and 0.93 V at 1 A.
 */

/**
 * The 1N4001's: its typical forward voltage at its rated current (Fig. 2),
 * its average rectified current of 1.0 A, and its peak repetitive reverse
 * voltage of 50 V (DS28002, p. 2).
 */
export const BASEHALF_BOARD_DIODE = { volts: 0.93, amps: 1, reverseVolts: 50 } as const;

/** How much less a diode drops for each tenfold less current, in volts, and the drop of its resistance at its rated current. */
const SLOPE = 0.07;
const RESISTANCE_DROP = 0.09;

/** A diode's voltage at a current by its law: its forward voltage at its rated current, less its slope for each tenfold less, and its resistance's share. */
export function baseHalfBoardDiodeLaw(volts: number, amps: number, current: number): number {
	return volts + SLOPE * Math.log10(current / amps) + RESISTANCE_DROP * (current / amps - 1);
}

/**
 * The curve of a diode, as the points of its straight pieces, each a voltage
 * and a current: the law's at 1, 1.5, 2, 3, 4, 5, and 7 of each decade from
 * a millionth of its rated current to its rated current, and before them the
 * point at no current where the line of the first piece reaches it. A diode
 * carries nothing at 0 V or below (D211): the law, the 1N4001's shape,
 * reaches 0 V some decades below the rated current of a diode of a low
 * forward voltage, as a Schottky's, so its first points are left out while
 * the line of the first two would reach no current below 0 V. The pieces
 * stay less steep from each to the next, as the solve needs.
 */
export function baseHalfBoardDiodeCurve(volts: number, amps: number): readonly (readonly [number, number])[] {
	const currents: number[] = [];
	for (let decade = -6; decade <= 0; decade++) {
		for (const step of [1, 1.5, 2, 3, 4, 5, 7]) {
			const share = Number((step * 10 ** decade).toPrecision(3));
			if (share <= 1) {
				currents.push(share * amps);
			}
		}
	}
	const law = currents.map(current => [baseHalfBoardDiodeLaw(volts, amps, current), current] as const);
	const atNoCurrent = (from: number) => {
		const [firstVolts, firstAmps] = law[from], [nextVolts, nextAmps] = law[from + 1];
		return firstVolts - (nextVolts - firstVolts) / (nextAmps - firstAmps) * firstAmps;
	};
	let first = 0;
	while (first < law.length - 2 && atNoCurrent(first) < 0) {
		first++;
	}
	return [[Math.max(0, atNoCurrent(first)), 0], ...law.slice(first)];
}
