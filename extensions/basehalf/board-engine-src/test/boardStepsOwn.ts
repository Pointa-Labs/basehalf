/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// avr8js's own steps, which test.boardSteps.mts puts in the place of ../boardClock.ts in the second bundle of the test of a
// chip's steps (D192, D255): each timer counts through its own clock event, as avr8js 0.21.1 alone counts it, and the chip
// runs every instruction.

import type { AVRTimer, CPU } from 'avr8js';
import type { IBaseHalfBoardClock } from '../boardClock.js';

/** The processor's own steps: no timer's count is made in place, and no loop is gone over. */
export function keepBaseHalfBoardTimerCounts(cpu: CPU): IBaseHalfBoardClock {
	let changes = 0;
	return {
		keep: (_timers: readonly AVRTimer[]) => { },
		tick: () => cpu.tick(),
		// Each time it is asked, something changed: no turn is found, and every instruction is run.
		get changes() {
			return changes++;
		},
		changed: () => {
			changes++;
		},
		quietUntil: () => cpu.cycles,
		pass: () => {
			throw new Error('avr8js alone goes over no loop.');
		}
	};
}
