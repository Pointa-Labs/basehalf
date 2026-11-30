/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// avr8js's own steps, which test.boardSteps.mts puts in the place of ../boardClock.ts in the second bundle of the test of a
// chip's steps (D192): each timer counts through its own clock event, as avr8js 0.21.1 alone counts it.

import type { AVRTimer, CPU } from 'avr8js';
import type { IBaseHalfBoardClock } from '../boardClock.js';

/** The processor's own steps: no timer's count is made in place. */
export function keepBaseHalfBoardTimerCounts(cpu: CPU): IBaseHalfBoardClock {
	return {
		keep: (_timers: readonly AVRTimer[]) => { },
		tick: () => cpu.tick()
	};
}
