/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The core's own instructions, which the test of a chip's decoded program puts in the place of
// ../chips/armv6m/cortex-m0-decoded.ts (D257): each instruction is decoded by `executeInstruction` as it runs, as the
// engine's RP2040 ran it before its code was decoded once.

import type { CortexM0Core } from '../chips/armv6m/cortex-m0-core.js';
import type { ICortexM0CodeRegion } from '../chips/armv6m/cortex-m0-decoded.js';

export class CortexM0Code {
	constructor(readonly core: CortexM0Core, readonly regions: readonly ICortexM0CodeRegion[]) { }

	/** Nothing was decoded, so nothing is dropped. */
	changed(_region: number, _from: number, _to: number): void { }

	/** Runs the instruction at the program counter by `executeInstruction`, and answers its cycles. */
	execute(): number {
		return this.core.executeInstruction();
	}
}
