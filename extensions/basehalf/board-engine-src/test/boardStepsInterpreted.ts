/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// avr8js's own instructions, which the tests of a chip's steps and of its decoded program put in the place of
// ../boardDecoded.ts (D257): each instruction is decoded by `avrInstruction` as it runs, as the engine's chip ran it before
// its program was decoded once, with its return of a 22-bit program counter to an address whose lower 16 bits are 0.

import { type CPU, avrInstruction } from 'avr8js';
import type { IBaseHalfBoardClock } from '../boardClock.js';
import type { IBaseHalfBoardBounds, IBaseHalfBoardProgram } from '../boardDecoded.js';

/** RET and RETI, which differ in their bit 4 alone, and RETI itself. */
const RETURN_MASK = 0xffef, RETURN = 0x9508, RETI = 0x9518;
/** The status register in the data space, and its bit that lets interrupts be taken. */
const SREG = 0x5f, INTERRUPTS = 0x80;

/**
 * Runs the instruction at the program counter by `avrInstruction`, and its
 * step. A chip whose program needs 22 bits makes its own returns to an
 * address whose lower 16 bits are 0: avr8js takes one from those bits before
 * it puts the upper ones beside them, and goes to 0.
 */
export function decodeBaseHalfBoardProgram(cpu: CPU, steps: IBaseHalfBoardClock): IBaseHalfBoardProgram {
	const instruction = interpreted(cpu);
	const step = () => {
		instruction();
		steps.tick();
	};
	return {
		step,
		run: (bounds: IBaseHalfBoardBounds, before: { readonly next: number }) => {
			while (cpu.cycles < bounds.limit && cpu.cycles < bounds.end && !bounds.stopped && cpu.cycles < before.next) {
				step();
			}
		}
	};
}

/** The instruction at the program counter, as the engine's chip ran it before its program was decoded once. */
function interpreted(cpu: CPU): () => void {
	if (!cpu.pc22Bits) {
		return () => avrInstruction(cpu);
	}
	return () => {
		const { progMem, data } = cpu;
		const opcode = progMem[cpu.pc];
		if ((opcode & RETURN_MASK) === RETURN) {
			// The three bytes of the return address are above the stack pointer, the upper first.
			const sp = cpu.SP;
			if (data[sp + 2] === 0 && data[sp + 3] === 0) {
				cpu.SP = sp + 3;
				cpu.pc = data[sp + 1] << 16;
				// A return takes five cycles with three bytes of address (the instruction set summary).
				cpu.cycles += 5;
				if (opcode === RETI) {
					data[SREG] |= INTERRUPTS;
				}
				return;
			}
		}
		avrInstruction(cpu);
	};
}
