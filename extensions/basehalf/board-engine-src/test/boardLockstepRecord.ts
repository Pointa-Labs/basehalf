/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// What the test of a chip's decoded program (test.boardLockstep.mts, D257) records of the chips it makes: the processor of
// the last AVR chip, as the engine gave it its program, and the core of the last RP2040, with what is done after each of
// its instructions.

import type { CPU } from 'avr8js';
import type { CortexM0Core } from '../chips/armv6m/cortex-m0-core.js';

export const LOCKSTEP_RECORD: { cpu?: CPU; core?: CortexM0Core; afterInstruction?: () => void } = {};
