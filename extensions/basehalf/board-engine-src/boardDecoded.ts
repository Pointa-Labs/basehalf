/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// An AVR chip's program decoded once (D257; docs/specs/board-running.md, "How a run keeps up").
//
// avr8js 0.21.1 runs an instruction by `avrInstruction`, which reads the word at the program counter and tests it
// against the masks of the instruction set one after another, up to a hundred of them, at every instruction it runs.
// Here each word of the program memory is decoded the first time it runs, by the same tests in the same order, into the
// kind of its instruction, with its registers, its constant, its bits, and where it goes after taken out of it, kept in
// tables by its address. Running it does what `avrInstruction` does for that word, line for line: the same registers and
// memory in the same order, each hook read and written through the processor's `readData` and `writeData` at the same
// moment, with the cycles it has counted by then, the same flags by the same expressions, the same cycles, and the same
// program counter, wrapped at the end of the program memory as avr8js wraps it. The program memory does not change while
// the chip runs: avr8js runs SPM as no instruction, and nothing else writes it. A word that only avr8js's own decoding
// should run (one outside the program memory, or one whose following word would be past its end) is run by
// `avrInstruction` itself. A chip whose program needs 22 bits returns to an address whose lower 16 bits are 0 itself,
// where avr8js goes to 0 (docs/specs/board-running.md, "The ATmega2560").
//
// The instructions are run by one function of the module for every chip, with the chip's tables as its own, so that the
// machine compiles it once for all the chips a process makes.

import { type CPU, avrInstruction } from 'avr8js';
import type { IBaseHalfBoardClock } from './boardClock.js';

/** The status register, the stack pointer, and the pointer registers X, Y, and Z in the data space, and RAMPZ and EIND. */
const SREG = 95, SPL = 93, SPH = 94, XL = 26, XH = 27, YL = 28, YH = 29, ZL = 30, ZH = 31, RAMPZ = 0x5b, EIND = 0x5c;

/** The first event of avr8js's list of the processor's, which it keeps to itself. */
interface IQueue {
	readonly nextClockEvent: { readonly cycles: number } | null;
}

/** The kinds of instruction, by avr8js's names; a word not yet decoded is 0. */
const enum Op {
	First = 0, Interpret, None, ADC, ADD, ADIW, AND, ANDI, ASR, BCLR, BLD, BRBC, BRBS, BSET, BST, CALL, CBI, COM, CP, CPC, CPI, CPSE, DEC, EICALL,
	EIJMP, ELPM, ELPMREG, ELPMINC, EOR, FMUL, FMULS, FMULSU, ICALL, IJMP, IN, INC, JMP, LAC, LAS, LAT, LDI, LDS, LDX, LDXINC, LDXDEC, LDY, LDYINC,
	LDYDEC, LDDY, LDZ, LDZINC, LDZDEC, LDDZ, LPM, LPMREG, LPMINC, LSR, MOV, MOVW, MUL, MULS, MULSU, NEG, OR, SBR, OUT, POP, PUSH, RCALL, RET, RETI,
	RJMP, ROR, SBC, SBCI, SBI, SBIC, SBIS, SBIW, SBRC, SBRS, STS, STX, STXINC, STXDEC, STY, STYINC, STYDEC, STDY, STZ, STZINC, STZDEC, STDZ, SUB,
	SUBI, SWAP, WDR, XCH
}

/** Whether a word begins an instruction of two words, as avr8js 0.21.1 decides it for a skip. */
function isTwoWords(opcode: number): boolean {
	return (opcode & 0xfe0f) === 0x9000 || (opcode & 0xfe0f) === 0x9200 || (opcode & 0xfe0e) === 0x940e || (opcode & 0xfe0e) === 0x940c;
}

/** The bounds of a run that the instructions are run within, which what they do may bring sooner. */
export interface IBaseHalfBoardBounds {
	/** The cycle the run stops at. */
	limit: number;
	/** The cycle the piece of the run that goes on goes to. */
	end: number;
	/** Whether the chip lost its power or reset itself. */
	stopped: boolean;
}

/** A chip's program decoded once: what runs its instructions. */
export interface IBaseHalfBoardProgram {
	/** Runs the instruction at the program counter, and its step. */
	step(): void;
	/**
	 * Runs instructions, each with its step, while the chip's cycles are
	 * before `bounds.limit`, `bounds.end`, and `before`, read again before
	 * each instruction, and it is not stopped.
	 */
	run(bounds: IBaseHalfBoardBounds, before: { readonly next: number }): void;
}

/** The program memory decoded: for each word, the kind of its instruction and three operands. */
interface ITables {
	readonly cpu: CPU;
	readonly steps: IBaseHalfBoardClock;
	readonly op: Uint8Array;
	readonly x: Int32Array;
	readonly y: Int32Array;
	readonly z: Int32Array;
}

/** Decodes the word at `at` into the tables, by avr8js's tests in their order. */
function decode(tables: ITables, at: number): void {
	const { cpu, op, x, y, z } = tables;
	const { progMem } = cpu;
	const length = progMem.length;
	const opcode = progMem[at];
	// The word after it, which an instruction of two words and a skip read: past the end, avr8js reads what is not there.
	if (at + 1 >= length) {
		op[at] = Op.Interpret;
		return;
	}
	const following = progMem[at + 1];
	const D = (opcode & 0x1f0) >> 4;
	const R = (opcode & 0xf) | ((opcode & 0x200) >> 5);
	const D16 = ((opcode & 0xf0) >> 4) + 16;
	const K = (opcode & 0xf) | ((opcode & 0xf00) >> 4);
	const Q = (opcode & 7) | ((opcode & 0xc00) >> 7) | ((opcode & 0x2000) >> 8);
	/** Past the next instruction, of one word or two, for a skip; and where the skip goes. */
	const skip = isTwoWords(following) ? 2 : 1;
	const skipped = (at + skip + 1) % length;
	/** A branch's offset of seven bits. */
	const branch = (at + (((opcode & 0x1f8) >> 3) - (opcode & 0x200 ? 0x40 : 0)) + 1) % length;
	let kind: Op;
	let a = 0, b = 0, c = 0;
	if ((opcode & 0xfc00) === 0x1c00) {
		kind = Op.ADC; a = D; b = R;
	} else if ((opcode & 0xfc00) === 0xc00) {
		kind = Op.ADD; a = D; b = R;
	} else if ((opcode & 0xff00) === 0x9600) {
		kind = Op.ADIW; a = 2 * ((opcode & 0x30) >> 4) + 24; b = (opcode & 0xf) | ((opcode & 0xc0) >> 2);
	} else if ((opcode & 0xfc00) === 0x2000) {
		kind = Op.AND; a = D; b = R;
	} else if ((opcode & 0xf000) === 0x7000) {
		kind = Op.ANDI; a = D16; b = K;
	} else if ((opcode & 0xfe0f) === 0x9405) {
		kind = Op.ASR; a = D;
	} else if ((opcode & 0xff8f) === 0x9488) {
		kind = Op.BCLR; a = ~(1 << ((opcode & 0x70) >> 4));
	} else if ((opcode & 0xfe08) === 0xf800) {
		kind = Op.BLD; a = D; b = opcode & 7;
	} else if ((opcode & 0xfc00) === 0xf400) {
		kind = Op.BRBC; a = branch; b = 1 << (opcode & 7);
	} else if ((opcode & 0xfc00) === 0xf000) {
		kind = Op.BRBS; a = branch; b = 1 << (opcode & 7);
	} else if ((opcode & 0xff8f) === 0x9408) {
		kind = Op.BSET; a = 1 << ((opcode & 0x70) >> 4);
	} else if ((opcode & 0xfe08) === 0xfa00) {
		kind = Op.BST; a = D; b = opcode & 7;
	} else if ((opcode & 0xfe0e) === 0x940e) {
		kind = Op.CALL; a = ((following | ((opcode & 1) << 16) | ((opcode & 0x1f0) << 13)) - 1 + 1) % length; b = at + 2;
	} else if ((opcode & 0xff00) === 0x9800) {
		kind = Op.CBI; a = ((opcode & 0xf8) >> 3) + 32; b = 1 << (opcode & 7);
	} else if ((opcode & 0xfe0f) === 0x9400) {
		kind = Op.COM; a = D;
	} else if ((opcode & 0xfc00) === 0x1400) {
		kind = Op.CP; a = D; b = R;
	} else if ((opcode & 0xfc00) === 0x400) {
		kind = Op.CPC; a = D; b = R;
	} else if ((opcode & 0xf000) === 0x3000) {
		kind = Op.CPI; a = D16; b = K;
	} else if ((opcode & 0xfc00) === 0x1000) {
		kind = Op.CPSE; a = D; b = R; c = skipped | (skip << 24);
	} else if ((opcode & 0xfe0f) === 0x940a) {
		kind = Op.DEC; a = D;
	} else if (opcode === 0x9519) {
		kind = Op.EICALL; b = at + 1;
	} else if (opcode === 0x9419) {
		kind = Op.EIJMP;
	} else if (opcode === 0x95d8) {
		kind = Op.ELPM;
	} else if ((opcode & 0xfe0f) === 0x9006) {
		kind = Op.ELPMREG; a = D;
	} else if ((opcode & 0xfe0f) === 0x9007) {
		kind = Op.ELPMINC; a = D;
	} else if ((opcode & 0xfc00) === 0x2400) {
		kind = Op.EOR; a = D; b = R;
	} else if ((opcode & 0xff88) === 0x308) {
		kind = Op.FMUL; a = ((opcode & 0x70) >> 4) + 16; b = (opcode & 7) + 16;
	} else if ((opcode & 0xff88) === 0x380) {
		kind = Op.FMULS; a = ((opcode & 0x70) >> 4) + 16; b = (opcode & 7) + 16;
	} else if ((opcode & 0xff88) === 0x388) {
		kind = Op.FMULSU; a = ((opcode & 0x70) >> 4) + 16; b = (opcode & 7) + 16;
	} else if (opcode === 0x9509) {
		kind = Op.ICALL; b = at + 1;
	} else if (opcode === 0x9409) {
		kind = Op.IJMP;
	} else if ((opcode & 0xf800) === 0xb000) {
		kind = Op.IN; a = D; b = ((opcode & 0xf) | ((opcode & 0x600) >> 5)) + 32;
	} else if ((opcode & 0xfe0f) === 0x9403) {
		kind = Op.INC; a = D;
	} else if ((opcode & 0xfe0e) === 0x940c) {
		kind = Op.JMP; a = ((following | ((opcode & 1) << 16) | ((opcode & 0x1f0) << 13)) - 1 + 1) % length;
	} else if ((opcode & 0xfe0f) === 0x9206) {
		kind = Op.LAC; a = D;
	} else if ((opcode & 0xfe0f) === 0x9205) {
		kind = Op.LAS; a = D;
	} else if ((opcode & 0xfe0f) === 0x9207) {
		kind = Op.LAT; a = D;
	} else if ((opcode & 0xf000) === 0xe000) {
		kind = Op.LDI; a = D16; b = K;
	} else if ((opcode & 0xfe0f) === 0x9000) {
		kind = Op.LDS; a = D; b = following;
	} else if ((opcode & 0xfe0f) === 0x900c) {
		kind = Op.LDX; a = D;
	} else if ((opcode & 0xfe0f) === 0x900d) {
		kind = Op.LDXINC; a = D;
	} else if ((opcode & 0xfe0f) === 0x900e) {
		kind = Op.LDXDEC; a = D;
	} else if ((opcode & 0xfe0f) === 0x8008) {
		kind = Op.LDY; a = D;
	} else if ((opcode & 0xfe0f) === 0x9009) {
		kind = Op.LDYINC; a = D;
	} else if ((opcode & 0xfe0f) === 0x900a) {
		kind = Op.LDYDEC; a = D;
	} else if ((opcode & 0xd208) === 0x8008 && Q) {
		kind = Op.LDDY; a = D; b = Q;
	} else if ((opcode & 0xfe0f) === 0x8000) {
		kind = Op.LDZ; a = D;
	} else if ((opcode & 0xfe0f) === 0x9001) {
		kind = Op.LDZINC; a = D;
	} else if ((opcode & 0xfe0f) === 0x9002) {
		kind = Op.LDZDEC; a = D;
	} else if ((opcode & 0xd208) === 0x8000 && Q) {
		kind = Op.LDDZ; a = D; b = Q;
	} else if (opcode === 0x95c8) {
		kind = Op.LPM;
	} else if ((opcode & 0xfe0f) === 0x9004) {
		kind = Op.LPMREG; a = D;
	} else if ((opcode & 0xfe0f) === 0x9005) {
		kind = Op.LPMINC; a = D;
	} else if ((opcode & 0xfe0f) === 0x9406) {
		kind = Op.LSR; a = D;
	} else if ((opcode & 0xfc00) === 0x2c00) {
		kind = Op.MOV; a = D; b = R;
	} else if ((opcode & 0xff00) === 0x100) {
		kind = Op.MOVW; a = 2 * ((opcode & 0xf0) >> 4); b = 2 * (opcode & 0xf);
	} else if ((opcode & 0xfc00) === 0x9c00) {
		kind = Op.MUL; a = D; b = R;
	} else if ((opcode & 0xff00) === 0x200) {
		kind = Op.MULS; a = ((opcode & 0xf0) >> 4) + 16; b = (opcode & 0xf) + 16;
	} else if ((opcode & 0xff88) === 0x300) {
		kind = Op.MULSU; a = ((opcode & 0x70) >> 4) + 16; b = (opcode & 7) + 16;
	} else if ((opcode & 0xfe0f) === 0x9401) {
		kind = Op.NEG; a = D;
	} else if (opcode === 0) {
		kind = Op.None;
	} else if ((opcode & 0xfc00) === 0x2800) {
		kind = Op.OR; a = D; b = R;
	} else if ((opcode & 0xf000) === 0x6000) {
		kind = Op.SBR; a = D16; b = K;
	} else if ((opcode & 0xf800) === 0xb800) {
		kind = Op.OUT; a = D; b = ((opcode & 0xf) | ((opcode & 0x600) >> 5)) + 32;
	} else if ((opcode & 0xfe0f) === 0x900f) {
		kind = Op.POP; a = D;
	} else if ((opcode & 0xfe0f) === 0x920f) {
		kind = Op.PUSH; a = D;
	} else if ((opcode & 0xf000) === 0xd000) {
		kind = Op.RCALL; a = (at + ((opcode & 0x7ff) - (opcode & 0x800 ? 0x800 : 0)) + 1) % length; b = at + 1;
	} else if (opcode === 0x9508) {
		kind = Op.RET;
	} else if (opcode === 0x9518) {
		kind = Op.RETI;
	} else if ((opcode & 0xf000) === 0xc000) {
		kind = Op.RJMP; a = (at + ((opcode & 0x7ff) - (opcode & 0x800 ? 0x800 : 0)) + 1) % length;
	} else if ((opcode & 0xfe0f) === 0x9407) {
		kind = Op.ROR; a = D;
	} else if ((opcode & 0xfc00) === 0x800) {
		kind = Op.SBC; a = D; b = R;
	} else if ((opcode & 0xf000) === 0x4000) {
		kind = Op.SBCI; a = D16; b = K;
	} else if ((opcode & 0xff00) === 0x9a00) {
		kind = Op.SBI; a = ((opcode & 0xf8) >> 3) + 32; b = 1 << (opcode & 7);
	} else if ((opcode & 0xff00) === 0x9900) {
		kind = Op.SBIC; a = ((opcode & 0xf8) >> 3) + 32; b = 1 << (opcode & 7);
	} else if ((opcode & 0xff00) === 0x9b00) {
		kind = Op.SBIS; a = ((opcode & 0xf8) >> 3) + 32; b = 1 << (opcode & 7);
	} else if ((opcode & 0xff00) === 0x9700) {
		kind = Op.SBIW; a = 2 * ((opcode & 0x30) >> 4) + 24; b = (opcode & 0xf) | ((opcode & 0xc0) >> 2);
	} else if ((opcode & 0xfe08) === 0xfc00) {
		kind = Op.SBRC; a = D; b = 1 << (opcode & 7); c = skipped | (skip << 24);
	} else if ((opcode & 0xfe08) === 0xfe00) {
		kind = Op.SBRS; a = D; b = 1 << (opcode & 7); c = skipped | (skip << 24);
	} else if (opcode === 0x9588 || opcode === 0x95e8 || opcode === 0x95f8) {
		// SLEEP, SPM, and SPM(INC), which avr8js does not run.
		kind = Op.None;
	} else if ((opcode & 0xfe0f) === 0x9200) {
		kind = Op.STS; a = D; b = following;
	} else if ((opcode & 0xfe0f) === 0x920c) {
		kind = Op.STX; a = D;
	} else if ((opcode & 0xfe0f) === 0x920d) {
		kind = Op.STXINC; a = D;
	} else if ((opcode & 0xfe0f) === 0x920e) {
		kind = Op.STXDEC; a = D;
	} else if ((opcode & 0xfe0f) === 0x8208) {
		kind = Op.STY; a = D;
	} else if ((opcode & 0xfe0f) === 0x9209) {
		kind = Op.STYINC; a = D;
	} else if ((opcode & 0xfe0f) === 0x920a) {
		kind = Op.STYDEC; a = D;
	} else if ((opcode & 0xd208) === 0x8208 && Q) {
		kind = Op.STDY; a = D; b = Q;
	} else if ((opcode & 0xfe0f) === 0x8200) {
		kind = Op.STZ; a = D;
	} else if ((opcode & 0xfe0f) === 0x9201) {
		kind = Op.STZINC; a = D;
	} else if ((opcode & 0xfe0f) === 0x9202) {
		kind = Op.STZDEC; a = D;
	} else if ((opcode & 0xd208) === 0x8200 && Q) {
		kind = Op.STDZ; a = D; b = Q;
	} else if ((opcode & 0xfc00) === 0x1800) {
		kind = Op.SUB; a = D; b = R;
	} else if ((opcode & 0xf000) === 0x5000) {
		kind = Op.SUBI; a = D16; b = K;
	} else if ((opcode & 0xfe0f) === 0x9402) {
		kind = Op.SWAP; a = D;
	} else if (opcode === 0x95a8) {
		kind = Op.WDR;
	} else if ((opcode & 0xfe0f) === 0x9204) {
		kind = Op.XCH; a = D;
	} else {
		// A word that is no instruction avr8js knows does nothing but take its cycle.
		kind = Op.None;
	}
	op[at] = kind;
	x[at] = a;
	y[at] = b;
	z[at] = c;
}

/**
 * Runs instructions from the tables, each with its step: one where `count`
 * is 1 and `bounds` none, else while the chip's cycles are within the
 * bounds, read again before each.
 */
function execute(tables: ITables, bounds: IBaseHalfBoardBounds | undefined, before: { readonly next: number } | undefined): void {
	const { cpu, steps, op, x, y, z } = tables;
	const { data, progMem, progBytes, pc22Bits } = cpu;
	const queue = cpu as unknown as IQueue;
	const length = progMem.length;
	do {
		if (bounds !== undefined && !(cpu.cycles < bounds.limit && cpu.cycles < bounds.end && !bounds.stopped && cpu.cycles < before!.next)) {
			return;
		}
		const pc = cpu.pc;
		let kind = op[pc];
		if (kind === Op.First) {
			decode(tables, pc);
			kind = op[pc];
		}
		const a = x[pc], b = y[pc];
		switch (kind) {
			case Op.ADC: {
				const d = data[a];
				const r = data[b];
				const sum = d + r + (data[SREG] & 1);
				const result = sum & 255;
				data[a] = result;
				let sreg = data[SREG] & 0xc0;
				sreg |= result ? 0 : 2;
				sreg |= 128 & result ? 4 : 0;
				sreg |= (result ^ r) & (d ^ result) & 128 ? 8 : 0;
				sreg |= ((sreg >> 2) & 1) ^ ((sreg >> 3) & 1) ? 0x10 : 0;
				sreg |= sum & 256 ? 1 : 0;
				sreg |= 1 & ((d & r) | (r & ~result) | (~result & d)) ? 0x20 : 0;
				data[SREG] = sreg;
				cpu.pc = pc + 1;
				cpu.cycles++;
				break;
			}
			case Op.ADD: {
				const d = data[a];
				const r = data[b];
				const result = (d + r) & 255;
				data[a] = result;
				let sreg = data[SREG] & 0xc0;
				sreg |= result ? 0 : 2;
				sreg |= 128 & result ? 4 : 0;
				sreg |= (result ^ r) & (result ^ d) & 128 ? 8 : 0;
				sreg |= ((sreg >> 2) & 1) ^ ((sreg >> 3) & 1) ? 0x10 : 0;
				sreg |= (d + r) & 256 ? 1 : 0;
				sreg |= 1 & ((d & r) | (r & ~result) | (~result & d)) ? 0x20 : 0;
				data[SREG] = sreg;
				cpu.pc = pc + 1;
				cpu.cycles++;
				break;
			}
			case Op.ADIW: {
				const value = data[a] | (data[a + 1] << 8);
				const result = (value + b) & 0xffff;
				data[a] = result;
				data[a + 1] = result >> 8;
				let sreg = data[SREG] & 0xe0;
				sreg |= result ? 0 : 2;
				sreg |= 0x8000 & result ? 4 : 0;
				sreg |= ~value & result & 0x8000 ? 8 : 0;
				sreg |= ((sreg >> 2) & 1) ^ ((sreg >> 3) & 1) ? 0x10 : 0;
				sreg |= ~result & value & 0x8000 ? 1 : 0;
				data[SREG] = sreg;
				cpu.pc = pc + 1;
				cpu.cycles += 2;
				break;
			}
			case Op.AND: {
				const result = data[a] & data[b];
				data[a] = result;
				let sreg = data[SREG] & 0xe1;
				sreg |= result ? 0 : 2;
				sreg |= 128 & result ? 4 : 0;
				sreg |= ((sreg >> 2) & 1) ^ ((sreg >> 3) & 1) ? 0x10 : 0;
				data[SREG] = sreg;
				cpu.pc = pc + 1;
				cpu.cycles++;
				break;
			}
			case Op.ANDI: {
				const result = data[a] & b;
				data[a] = result;
				let sreg = data[SREG] & 0xe1;
				sreg |= result ? 0 : 2;
				sreg |= 128 & result ? 4 : 0;
				sreg |= ((sreg >> 2) & 1) ^ ((sreg >> 3) & 1) ? 0x10 : 0;
				data[SREG] = sreg;
				cpu.pc = pc + 1;
				cpu.cycles++;
				break;
			}
			case Op.ASR: {
				const value = data[a];
				const result = (value >>> 1) | (128 & value);
				data[a] = result;
				let sreg = data[SREG] & 0xe0;
				sreg |= result ? 0 : 2;
				sreg |= 128 & result ? 4 : 0;
				sreg |= value & 1;
				sreg |= ((sreg >> 2) & 1) ^ (sreg & 1) ? 8 : 0;
				sreg |= ((sreg >> 2) & 1) ^ ((sreg >> 3) & 1) ? 0x10 : 0;
				data[SREG] = sreg;
				cpu.pc = pc + 1;
				cpu.cycles++;
				break;
			}
			case Op.BCLR:
				data[SREG] &= a;
				cpu.pc = pc + 1;
				cpu.cycles++;
				break;
			case Op.BLD:
				data[a] = (~(1 << b) & data[a]) | (((data[SREG] >> 6) & 1) << b);
				cpu.pc = pc + 1;
				cpu.cycles++;
				break;
			case Op.BRBC:
				if (!(data[SREG] & b)) {
					cpu.pc = a;
					cpu.cycles += 2;
				} else {
					cpu.pc = pc + 1;
					cpu.cycles++;
				}
				break;
			case Op.BRBS:
				if (data[SREG] & b) {
					cpu.pc = a;
					cpu.cycles += 2;
				} else {
					cpu.pc = pc + 1;
					cpu.cycles++;
				}
				break;
			case Op.BSET:
				data[SREG] |= a;
				cpu.pc = pc + 1;
				cpu.cycles++;
				break;
			case Op.BST: {
				const d = data[a];
				data[SREG] = (data[SREG] & 0xbf) | ((d >> b) & 1 ? 0x40 : 0);
				cpu.pc = pc + 1;
				cpu.cycles++;
				break;
			}
			case Op.CALL: {
				// `b` is the return address, the word after the instruction's two.
				const sp = data[SPL] | (data[SPH] << 8);
				data[sp] = 255 & b;
				data[sp - 1] = (b >> 8) & 255;
				if (pc22Bits) {
					data[sp - 2] = (b >> 16) & 255;
				}
				const to = sp - (pc22Bits ? 3 : 2);
				data[SPL] = to;
				data[SPH] = to >> 8;
				cpu.pc = a;
				cpu.cycles += pc22Bits ? 5 : 4;
				break;
			}
			case Op.CBI: {
				const value = cpu.readData(a);
				cpu.writeData(a, value & ~b, b);
				cpu.pc = (cpu.pc + 1) % length;
				cpu.cycles++;
				break;
			}
			case Op.COM: {
				const result = 255 - data[a];
				data[a] = result;
				let sreg = (data[SREG] & 0xe1) | 1;
				sreg |= result ? 0 : 2;
				sreg |= 128 & result ? 4 : 0;
				sreg |= ((sreg >> 2) & 1) ^ ((sreg >> 3) & 1) ? 0x10 : 0;
				data[SREG] = sreg;
				cpu.pc = pc + 1;
				cpu.cycles++;
				break;
			}
			case Op.CP: {
				const val1 = data[a];
				const val2 = data[b];
				const result = val1 - val2;
				let sreg = data[SREG] & 0xc0;
				sreg |= result ? 0 : 2;
				sreg |= 128 & result ? 4 : 0;
				sreg |= 0 !== ((val1 ^ val2) & (val1 ^ result) & 128) ? 8 : 0;
				sreg |= ((sreg >> 2) & 1) ^ ((sreg >> 3) & 1) ? 0x10 : 0;
				sreg |= val2 > val1 ? 1 : 0;
				sreg |= 1 & ((~val1 & val2) | (val2 & result) | (result & ~val1)) ? 0x20 : 0;
				data[SREG] = sreg;
				cpu.pc = pc + 1;
				cpu.cycles++;
				break;
			}
			case Op.CPC: {
				const arg1 = data[a];
				const arg2 = data[b];
				let sreg = data[SREG];
				const r = arg1 - arg2 - (sreg & 1);
				sreg = (sreg & 0xc0) | (!r && (sreg >> 1) & 1 ? 2 : 0) | (arg2 + (sreg & 1) > arg1 ? 1 : 0);
				sreg |= 128 & r ? 4 : 0;
				sreg |= (arg1 ^ arg2) & (arg1 ^ r) & 128 ? 8 : 0;
				sreg |= ((sreg >> 2) & 1) ^ ((sreg >> 3) & 1) ? 0x10 : 0;
				sreg |= 1 & ((~arg1 & arg2) | (arg2 & r) | (r & ~arg1)) ? 0x20 : 0;
				data[SREG] = sreg;
				cpu.pc = pc + 1;
				cpu.cycles++;
				break;
			}
			case Op.CPI: {
				const arg1 = data[a];
				const r = arg1 - b;
				let sreg = data[SREG] & 0xc0;
				sreg |= r ? 0 : 2;
				sreg |= 128 & r ? 4 : 0;
				sreg |= (arg1 ^ b) & (arg1 ^ r) & 128 ? 8 : 0;
				sreg |= ((sreg >> 2) & 1) ^ ((sreg >> 3) & 1) ? 0x10 : 0;
				sreg |= b > arg1 ? 1 : 0;
				sreg |= 1 & ((~arg1 & b) | (b & r) | (r & ~arg1)) ? 0x20 : 0;
				data[SREG] = sreg;
				cpu.pc = pc + 1;
				cpu.cycles++;
				break;
			}
			case Op.CPSE:
				if (data[a] === data[b]) {
					const c = z[pc];
					cpu.pc = c & 0xffffff;
					cpu.cycles += (c >> 24) + 1;
				} else {
					cpu.pc = pc + 1;
					cpu.cycles++;
				}
				break;
			case Op.DEC: {
				const value = data[a];
				const result = value - 1;
				data[a] = result;
				let sreg = data[SREG] & 0xe1;
				sreg |= result ? 0 : 2;
				sreg |= 128 & result ? 4 : 0;
				sreg |= 128 === value ? 8 : 0;
				sreg |= ((sreg >> 2) & 1) ^ ((sreg >> 3) & 1) ? 0x10 : 0;
				data[SREG] = sreg;
				cpu.pc = pc + 1;
				cpu.cycles++;
				break;
			}
			case Op.EICALL: {
				const sp = data[SPL] | (data[SPH] << 8);
				const eind = data[EIND];
				data[sp] = b & 255;
				data[sp - 1] = (b >> 8) & 255;
				data[sp - 2] = (b >> 16) & 255;
				const to = sp - 3;
				data[SPL] = to;
				data[SPH] = to >> 8;
				cpu.pc = (((eind << 16) | data[ZL] | (data[ZH] << 8)) - 1 + 1) % length;
				cpu.cycles += 4;
				break;
			}
			case Op.EIJMP: {
				const eind = data[EIND];
				cpu.pc = (((eind << 16) | data[ZL] | (data[ZH] << 8)) - 1 + 1) % length;
				cpu.cycles += 2;
				break;
			}
			case Op.ELPM: {
				const rampz = data[RAMPZ];
				data[0] = progBytes[(rampz << 16) | data[ZL] | (data[ZH] << 8)];
				cpu.pc = pc + 1;
				cpu.cycles += 3;
				break;
			}
			case Op.ELPMREG: {
				const rampz = data[RAMPZ];
				data[a] = progBytes[(rampz << 16) | data[ZL] | (data[ZH] << 8)];
				cpu.pc = pc + 1;
				cpu.cycles += 3;
				break;
			}
			case Op.ELPMINC: {
				const rampz = data[RAMPZ];
				const i = data[ZL] | (data[ZH] << 8);
				data[a] = progBytes[(rampz << 16) | i];
				data[ZL] = i + 1;
				data[ZH] = (i + 1) >> 8;
				if (i === 0xffff) {
					data[RAMPZ] = (rampz + 1) % (progBytes.length >> 16);
				}
				cpu.pc = pc + 1;
				cpu.cycles += 3;
				break;
			}
			case Op.EOR: {
				const result = data[a] ^ data[b];
				data[a] = result;
				let sreg = data[SREG] & 0xe1;
				sreg |= result ? 0 : 2;
				sreg |= 128 & result ? 4 : 0;
				sreg |= ((sreg >> 2) & 1) ^ ((sreg >> 3) & 1) ? 0x10 : 0;
				data[SREG] = sreg;
				cpu.pc = pc + 1;
				cpu.cycles++;
				break;
			}
			case Op.FMUL: {
				const v1 = data[a];
				const v2 = data[b];
				const result = (v1 * v2) << 1;
				data[0] = result;
				data[1] = result >> 8;
				data[SREG] = (data[SREG] & 0xfc) | (0xffff & result ? 0 : 2) | ((v1 * v2) & 0x8000 ? 1 : 0);
				cpu.pc = pc + 1;
				cpu.cycles += 2;
				break;
			}
			case Op.FMULS: {
				const v1 = (data[a] << 24) >> 24;
				const v2 = (data[b] << 24) >> 24;
				const result = (v1 * v2) << 1;
				data[0] = result;
				data[1] = result >> 8;
				data[SREG] = (data[SREG] & 0xfc) | (0xffff & result ? 0 : 2) | ((v1 * v2) & 0x8000 ? 1 : 0);
				cpu.pc = pc + 1;
				cpu.cycles += 2;
				break;
			}
			case Op.FMULSU: {
				const v1 = (data[a] << 24) >> 24;
				const v2 = data[b];
				const result = (v1 * v2) << 1;
				data[0] = result;
				data[1] = result >> 8;
				data[SREG] = (data[SREG] & 0xfc) | (0xffff & result ? 2 : 0) | ((v1 * v2) & 0x8000 ? 1 : 0);
				cpu.pc = pc + 1;
				cpu.cycles += 2;
				break;
			}
			case Op.ICALL: {
				const sp = data[SPL] | (data[SPH] << 8);
				data[sp] = b & 255;
				data[sp - 1] = (b >> 8) & 255;
				if (pc22Bits) {
					data[sp - 2] = (b >> 16) & 255;
				}
				const to = sp - (pc22Bits ? 3 : 2);
				data[SPL] = to;
				data[SPH] = to >> 8;
				cpu.pc = ((data[ZL] | (data[ZH] << 8)) - 1 + 1) % length;
				cpu.cycles += pc22Bits ? 4 : 3;
				break;
			}
			case Op.IJMP:
				cpu.pc = ((data[ZL] | (data[ZH] << 8)) - 1 + 1) % length;
				cpu.cycles += 2;
				break;
			case Op.IN: {
				const value = cpu.readData(b);
				data[a] = value;
				cpu.pc = (cpu.pc + 1) % length;
				cpu.cycles++;
				break;
			}
			case Op.INC: {
				const d = data[a];
				const r = (d + 1) & 255;
				data[a] = r;
				let sreg = data[SREG] & 0xe1;
				sreg |= r ? 0 : 2;
				sreg |= 128 & r ? 4 : 0;
				sreg |= 127 === d ? 8 : 0;
				sreg |= ((sreg >> 2) & 1) ^ ((sreg >> 3) & 1) ? 0x10 : 0;
				data[SREG] = sreg;
				cpu.pc = pc + 1;
				cpu.cycles++;
				break;
			}
			case Op.JMP:
				cpu.pc = a;
				cpu.cycles += 3;
				break;
			case Op.LAC: {
				const clear = data[a];
				const value = cpu.readData(data[ZL] | (data[ZH] << 8));
				cpu.writeData(data[ZL] | (data[ZH] << 8), value & (255 - clear));
				data[a] = value;
				cpu.pc = (cpu.pc + 1) % length;
				cpu.cycles++;
				break;
			}
			case Op.LAS: {
				const set = data[a];
				const value = cpu.readData(data[ZL] | (data[ZH] << 8));
				cpu.writeData(data[ZL] | (data[ZH] << 8), value | set);
				data[a] = value;
				cpu.pc = (cpu.pc + 1) % length;
				cpu.cycles++;
				break;
			}
			case Op.LAT: {
				const r = data[a];
				const value = cpu.readData(data[ZL] | (data[ZH] << 8));
				cpu.writeData(data[ZL] | (data[ZH] << 8), r ^ value);
				data[a] = value;
				cpu.pc = (cpu.pc + 1) % length;
				cpu.cycles++;
				break;
			}
			case Op.LDI:
				data[a] = b;
				cpu.pc = pc + 1;
				cpu.cycles++;
				break;
			case Op.LDS: {
				cpu.cycles++;
				const value = cpu.readData(b);
				data[a] = value;
				cpu.pc = (cpu.pc + 1 + 1) % length;
				cpu.cycles++;
				break;
			}
			case Op.LDX:
				cpu.cycles++;
				data[a] = cpu.readData(data[XL] | (data[XH] << 8));
				cpu.pc = (cpu.pc + 1) % length;
				cpu.cycles++;
				break;
			case Op.LDXINC: {
				const i = data[XL] | (data[XH] << 8);
				cpu.cycles++;
				data[a] = cpu.readData(i);
				data[XL] = i + 1;
				data[XH] = (i + 1) >> 8;
				cpu.pc = (cpu.pc + 1) % length;
				cpu.cycles++;
				break;
			}
			case Op.LDXDEC: {
				const i = (data[XL] | (data[XH] << 8)) - 1;
				data[XL] = i;
				data[XH] = i >> 8;
				cpu.cycles++;
				data[a] = cpu.readData(i);
				cpu.pc = (cpu.pc + 1) % length;
				cpu.cycles++;
				break;
			}
			case Op.LDY:
				cpu.cycles++;
				data[a] = cpu.readData(data[YL] | (data[YH] << 8));
				cpu.pc = (cpu.pc + 1) % length;
				cpu.cycles++;
				break;
			case Op.LDYINC: {
				const i = data[YL] | (data[YH] << 8);
				cpu.cycles++;
				data[a] = cpu.readData(i);
				data[YL] = i + 1;
				data[YH] = (i + 1) >> 8;
				cpu.pc = (cpu.pc + 1) % length;
				cpu.cycles++;
				break;
			}
			case Op.LDYDEC: {
				const i = (data[YL] | (data[YH] << 8)) - 1;
				data[YL] = i;
				data[YH] = i >> 8;
				cpu.cycles++;
				data[a] = cpu.readData(i);
				cpu.pc = (cpu.pc + 1) % length;
				cpu.cycles++;
				break;
			}
			case Op.LDDY:
				cpu.cycles++;
				data[a] = cpu.readData((data[YL] | (data[YH] << 8)) + b);
				cpu.pc = (cpu.pc + 1) % length;
				cpu.cycles++;
				break;
			case Op.LDZ:
				cpu.cycles++;
				data[a] = cpu.readData(data[ZL] | (data[ZH] << 8));
				cpu.pc = (cpu.pc + 1) % length;
				cpu.cycles++;
				break;
			case Op.LDZINC: {
				const i = data[ZL] | (data[ZH] << 8);
				cpu.cycles++;
				data[a] = cpu.readData(i);
				data[ZL] = i + 1;
				data[ZH] = (i + 1) >> 8;
				cpu.pc = (cpu.pc + 1) % length;
				cpu.cycles++;
				break;
			}
			case Op.LDZDEC: {
				const i = (data[ZL] | (data[ZH] << 8)) - 1;
				data[ZL] = i;
				data[ZH] = i >> 8;
				cpu.cycles++;
				data[a] = cpu.readData(i);
				cpu.pc = (cpu.pc + 1) % length;
				cpu.cycles++;
				break;
			}
			case Op.LDDZ:
				cpu.cycles++;
				data[a] = cpu.readData((data[ZL] | (data[ZH] << 8)) + b);
				cpu.pc = (cpu.pc + 1) % length;
				cpu.cycles++;
				break;
			case Op.LPM:
				data[0] = progBytes[data[ZL] | (data[ZH] << 8)];
				cpu.pc = pc + 1;
				cpu.cycles += 3;
				break;
			case Op.LPMREG:
				data[a] = progBytes[data[ZL] | (data[ZH] << 8)];
				cpu.pc = pc + 1;
				cpu.cycles += 3;
				break;
			case Op.LPMINC: {
				const i = data[ZL] | (data[ZH] << 8);
				data[a] = progBytes[i];
				data[ZL] = i + 1;
				data[ZH] = (i + 1) >> 8;
				cpu.pc = pc + 1;
				cpu.cycles += 3;
				break;
			}
			case Op.LSR: {
				const value = data[a];
				const result = value >>> 1;
				data[a] = result;
				let sreg = data[SREG] & 0xe0;
				sreg |= result ? 0 : 2;
				sreg |= value & 1;
				sreg |= ((sreg >> 2) & 1) ^ (sreg & 1) ? 8 : 0;
				sreg |= ((sreg >> 2) & 1) ^ ((sreg >> 3) & 1) ? 0x10 : 0;
				data[SREG] = sreg;
				cpu.pc = pc + 1;
				cpu.cycles++;
				break;
			}
			case Op.MOV:
				data[a] = data[b];
				cpu.pc = pc + 1;
				cpu.cycles++;
				break;
			case Op.MOVW:
				data[a] = data[b];
				data[a + 1] = data[b + 1];
				cpu.pc = pc + 1;
				cpu.cycles++;
				break;
			case Op.MUL: {
				const result = data[a] * data[b];
				data[0] = result;
				data[1] = result >> 8;
				data[SREG] = (data[SREG] & 0xfc) | (0xffff & result ? 0 : 2) | (0x8000 & result ? 1 : 0);
				cpu.pc = pc + 1;
				cpu.cycles += 2;
				break;
			}
			case Op.MULS: {
				const result = ((data[a] << 24) >> 24) * ((data[b] << 24) >> 24);
				data[0] = result;
				data[1] = result >> 8;
				data[SREG] = (data[SREG] & 0xfc) | (0xffff & result ? 0 : 2) | (0x8000 & result ? 1 : 0);
				cpu.pc = pc + 1;
				cpu.cycles += 2;
				break;
			}
			case Op.MULSU: {
				const result = ((data[a] << 24) >> 24) * data[b];
				data[0] = result;
				data[1] = result >> 8;
				data[SREG] = (data[SREG] & 0xfc) | (0xffff & result ? 0 : 2) | (0x8000 & result ? 1 : 0);
				cpu.pc = pc + 1;
				cpu.cycles += 2;
				break;
			}
			case Op.NEG: {
				const value = data[a];
				const result = 0 - value;
				data[a] = result;
				let sreg = data[SREG] & 0xc0;
				sreg |= result ? 0 : 2;
				sreg |= 128 & result ? 4 : 0;
				sreg |= 128 === result ? 8 : 0;
				sreg |= ((sreg >> 2) & 1) ^ ((sreg >> 3) & 1) ? 0x10 : 0;
				sreg |= result ? 1 : 0;
				sreg |= 1 & (result | value) ? 0x20 : 0;
				data[SREG] = sreg;
				cpu.pc = pc + 1;
				cpu.cycles++;
				break;
			}
			case Op.None:
				cpu.pc = pc + 1;
				cpu.cycles++;
				break;
			case Op.OR: {
				const result = data[a] | data[b];
				data[a] = result;
				let sreg = data[SREG] & 0xe1;
				sreg |= result ? 0 : 2;
				sreg |= 128 & result ? 4 : 0;
				sreg |= ((sreg >> 2) & 1) ^ ((sreg >> 3) & 1) ? 0x10 : 0;
				data[SREG] = sreg;
				cpu.pc = pc + 1;
				cpu.cycles++;
				break;
			}
			case Op.SBR: {
				const result = data[a] | b;
				data[a] = result;
				let sreg = data[SREG] & 0xe1;
				sreg |= result ? 0 : 2;
				sreg |= 128 & result ? 4 : 0;
				sreg |= ((sreg >> 2) & 1) ^ ((sreg >> 3) & 1) ? 0x10 : 0;
				data[SREG] = sreg;
				cpu.pc = pc + 1;
				cpu.cycles++;
				break;
			}
			case Op.OUT:
				cpu.writeData(b, data[a]);
				cpu.pc = (cpu.pc + 1) % length;
				cpu.cycles++;
				break;
			case Op.POP: {
				const value = (data[SPL] | (data[SPH] << 8)) + 1;
				data[SPL] = value;
				data[SPH] = value >> 8;
				data[a] = data[value];
				cpu.pc = pc + 1;
				cpu.cycles += 2;
				break;
			}
			case Op.PUSH: {
				const value = data[SPL] | (data[SPH] << 8);
				data[value] = data[a];
				data[SPL] = value - 1;
				data[SPH] = (value - 1) >> 8;
				cpu.pc = pc + 1;
				cpu.cycles += 2;
				break;
			}
			case Op.RCALL: {
				// `b` is the return address, the word after the instruction.
				const sp = data[SPL] | (data[SPH] << 8);
				data[sp] = 255 & b;
				data[sp - 1] = (b >> 8) & 255;
				if (pc22Bits) {
					data[sp - 2] = (b >> 16) & 255;
				}
				const to = sp - (pc22Bits ? 3 : 2);
				data[SPL] = to;
				data[SPH] = to >> 8;
				cpu.pc = a;
				cpu.cycles += pc22Bits ? 4 : 3;
				break;
			}
			case Op.RET:
			case Op.RETI: {
				const sp = data[SPL] | (data[SPH] << 8);
				if (pc22Bits && data[sp + 2] === 0 && data[sp + 3] === 0) {
					// The three bytes of the return address are above the stack pointer, the upper first: an address whose lower
					// 16 bits are 0 is gone to here, where avr8js takes one from those bits before it puts the upper ones beside
					// them, and goes to 0. A return takes five cycles with three bytes of address (the instruction set summary).
					data[SPL] = sp + 3;
					data[SPH] = (sp + 3) >> 8;
					cpu.pc = data[sp + 1] << 16;
					cpu.cycles += 5;
				} else {
					const i = sp + (pc22Bits ? 3 : 2);
					data[SPL] = i;
					data[SPH] = i >> 8;
					let to = (data[i - 1] << 8) + data[i] - 1;
					if (pc22Bits) {
						to |= data[i - 2] << 16;
					}
					cpu.pc = (to + 1) % length;
					cpu.cycles += pc22Bits ? 5 : 4;
				}
				if (kind === Op.RETI) {
					data[SREG] |= 0x80;
				}
				break;
			}
			case Op.RJMP:
				cpu.pc = a;
				cpu.cycles += 2;
				break;
			case Op.ROR: {
				const d = data[a];
				const r = (d >>> 1) | ((data[SREG] & 1) << 7);
				data[a] = r;
				let sreg = data[SREG] & 0xe0;
				sreg |= r ? 0 : 2;
				sreg |= 128 & r ? 4 : 0;
				sreg |= 1 & d ? 1 : 0;
				sreg |= ((sreg >> 2) & 1) ^ (sreg & 1) ? 8 : 0;
				sreg |= ((sreg >> 2) & 1) ^ ((sreg >> 3) & 1) ? 0x10 : 0;
				data[SREG] = sreg;
				cpu.pc = pc + 1;
				cpu.cycles++;
				break;
			}
			case Op.SBC: {
				const val1 = data[a];
				const val2 = data[b];
				let sreg = data[SREG];
				const result = val1 - val2 - (sreg & 1);
				data[a] = result;
				sreg = (sreg & 0xc0) | (!result && (sreg >> 1) & 1 ? 2 : 0) | (val2 + (sreg & 1) > val1 ? 1 : 0);
				sreg |= 128 & result ? 4 : 0;
				sreg |= (val1 ^ val2) & (val1 ^ result) & 128 ? 8 : 0;
				sreg |= ((sreg >> 2) & 1) ^ ((sreg >> 3) & 1) ? 0x10 : 0;
				sreg |= 1 & ((~val1 & val2) | (val2 & result) | (result & ~val1)) ? 0x20 : 0;
				data[SREG] = sreg;
				cpu.pc = pc + 1;
				cpu.cycles++;
				break;
			}
			case Op.SBCI: {
				const val1 = data[a];
				let sreg = data[SREG];
				const result = val1 - b - (sreg & 1);
				data[a] = result;
				sreg = (sreg & 0xc0) | (!result && (sreg >> 1) & 1 ? 2 : 0) | (b + (sreg & 1) > val1 ? 1 : 0);
				sreg |= 128 & result ? 4 : 0;
				sreg |= (val1 ^ b) & (val1 ^ result) & 128 ? 8 : 0;
				sreg |= ((sreg >> 2) & 1) ^ ((sreg >> 3) & 1) ? 0x10 : 0;
				sreg |= 1 & ((~val1 & b) | (b & result) | (result & ~val1)) ? 0x20 : 0;
				data[SREG] = sreg;
				cpu.pc = pc + 1;
				cpu.cycles++;
				break;
			}
			case Op.SBI:
				cpu.writeData(a, cpu.readData(a) | b, b);
				cpu.cycles++;
				cpu.pc = (cpu.pc + 1) % length;
				cpu.cycles++;
				break;
			case Op.SBIC: {
				const value = cpu.readData(a);
				if (!(value & b)) {
					const size = isTwoWords(progMem[cpu.pc + 1]) ? 2 : 1;
					cpu.cycles += size;
					cpu.pc += size;
				}
				cpu.pc = (cpu.pc + 1) % length;
				cpu.cycles++;
				break;
			}
			case Op.SBIS: {
				const value = cpu.readData(a);
				if (value & b) {
					const size = isTwoWords(progMem[cpu.pc + 1]) ? 2 : 1;
					cpu.cycles += size;
					cpu.pc += size;
				}
				cpu.pc = (cpu.pc + 1) % length;
				cpu.cycles++;
				break;
			}
			case Op.SBIW: {
				const value = data[a] | (data[a + 1] << 8);
				const result = value - b;
				data[a] = result;
				data[a + 1] = result >> 8;
				let sreg = data[SREG] & 0xc0;
				sreg |= result ? 0 : 2;
				sreg |= 0x8000 & result ? 4 : 0;
				sreg |= value & ~result & 0x8000 ? 8 : 0;
				sreg |= ((sreg >> 2) & 1) ^ ((sreg >> 3) & 1) ? 0x10 : 0;
				sreg |= b > value ? 1 : 0;
				sreg |= 1 & ((~value & b) | (b & result) | (result & ~value)) ? 0x20 : 0;
				data[SREG] = sreg;
				cpu.pc = pc + 1;
				cpu.cycles += 2;
				break;
			}
			case Op.SBRC:
				if (!(data[a] & b)) {
					const c = z[pc];
					cpu.pc = c & 0xffffff;
					cpu.cycles += (c >> 24) + 1;
				} else {
					cpu.pc = pc + 1;
					cpu.cycles++;
				}
				break;
			case Op.SBRS:
				if (data[a] & b) {
					const c = z[pc];
					cpu.pc = c & 0xffffff;
					cpu.cycles += (c >> 24) + 1;
				} else {
					cpu.pc = pc + 1;
					cpu.cycles++;
				}
				break;
			case Op.STS:
				cpu.writeData(b, data[a]);
				cpu.pc = (cpu.pc + 1 + 1) % length;
				cpu.cycles += 2;
				break;
			case Op.STX:
				cpu.writeData(data[XL] | (data[XH] << 8), data[a]);
				cpu.cycles++;
				cpu.pc = (cpu.pc + 1) % length;
				cpu.cycles++;
				break;
			case Op.STXINC: {
				const i = data[XL] | (data[XH] << 8);
				cpu.writeData(i, data[a]);
				data[XL] = i + 1;
				data[XH] = (i + 1) >> 8;
				cpu.cycles++;
				cpu.pc = (cpu.pc + 1) % length;
				cpu.cycles++;
				break;
			}
			case Op.STXDEC: {
				const value = data[a];
				const i = (data[XL] | (data[XH] << 8)) - 1;
				data[XL] = i;
				data[XH] = i >> 8;
				cpu.writeData(i, value);
				cpu.cycles++;
				cpu.pc = (cpu.pc + 1) % length;
				cpu.cycles++;
				break;
			}
			case Op.STY:
				cpu.writeData(data[YL] | (data[YH] << 8), data[a]);
				cpu.cycles++;
				cpu.pc = (cpu.pc + 1) % length;
				cpu.cycles++;
				break;
			case Op.STYINC: {
				const value = data[a];
				const i = data[YL] | (data[YH] << 8);
				cpu.writeData(i, value);
				data[YL] = i + 1;
				data[YH] = (i + 1) >> 8;
				cpu.cycles++;
				cpu.pc = (cpu.pc + 1) % length;
				cpu.cycles++;
				break;
			}
			case Op.STYDEC: {
				const value = data[a];
				const i = (data[YL] | (data[YH] << 8)) - 1;
				data[YL] = i;
				data[YH] = i >> 8;
				cpu.writeData(i, value);
				cpu.cycles++;
				cpu.pc = (cpu.pc + 1) % length;
				cpu.cycles++;
				break;
			}
			case Op.STDY:
				cpu.writeData((data[YL] | (data[YH] << 8)) + b, data[a]);
				cpu.cycles++;
				cpu.pc = (cpu.pc + 1) % length;
				cpu.cycles++;
				break;
			case Op.STZ:
				cpu.writeData(data[ZL] | (data[ZH] << 8), data[a]);
				cpu.cycles++;
				cpu.pc = (cpu.pc + 1) % length;
				cpu.cycles++;
				break;
			case Op.STZINC: {
				const i = data[ZL] | (data[ZH] << 8);
				cpu.writeData(i, data[a]);
				data[ZL] = i + 1;
				data[ZH] = (i + 1) >> 8;
				cpu.cycles++;
				cpu.pc = (cpu.pc + 1) % length;
				cpu.cycles++;
				break;
			}
			case Op.STZDEC: {
				const value = data[a];
				const i = (data[ZL] | (data[ZH] << 8)) - 1;
				data[ZL] = i;
				data[ZH] = i >> 8;
				cpu.writeData(i, value);
				cpu.cycles++;
				cpu.pc = (cpu.pc + 1) % length;
				cpu.cycles++;
				break;
			}
			case Op.STDZ:
				cpu.writeData((data[ZL] | (data[ZH] << 8)) + b, data[a]);
				cpu.cycles++;
				cpu.pc = (cpu.pc + 1) % length;
				cpu.cycles++;
				break;
			case Op.SUB: {
				const val1 = data[a];
				const val2 = data[b];
				const result = val1 - val2;
				data[a] = result;
				let sreg = data[SREG] & 0xc0;
				sreg |= result ? 0 : 2;
				sreg |= 128 & result ? 4 : 0;
				sreg |= (val1 ^ val2) & (val1 ^ result) & 128 ? 8 : 0;
				sreg |= ((sreg >> 2) & 1) ^ ((sreg >> 3) & 1) ? 0x10 : 0;
				sreg |= val2 > val1 ? 1 : 0;
				sreg |= 1 & ((~val1 & val2) | (val2 & result) | (result & ~val1)) ? 0x20 : 0;
				data[SREG] = sreg;
				cpu.pc = pc + 1;
				cpu.cycles++;
				break;
			}
			case Op.SUBI: {
				const val1 = data[a];
				const result = val1 - b;
				data[a] = result;
				let sreg = data[SREG] & 0xc0;
				sreg |= result ? 0 : 2;
				sreg |= 128 & result ? 4 : 0;
				sreg |= (val1 ^ b) & (val1 ^ result) & 128 ? 8 : 0;
				sreg |= ((sreg >> 2) & 1) ^ ((sreg >> 3) & 1) ? 0x10 : 0;
				sreg |= b > val1 ? 1 : 0;
				sreg |= 1 & ((~val1 & b) | (b & result) | (result & ~val1)) ? 0x20 : 0;
				data[SREG] = sreg;
				cpu.pc = pc + 1;
				cpu.cycles++;
				break;
			}
			case Op.SWAP: {
				const i = data[a];
				data[a] = ((15 & i) << 4) | ((240 & i) >>> 4);
				cpu.pc = pc + 1;
				cpu.cycles++;
				break;
			}
			case Op.WDR:
				cpu.onWatchdogReset();
				cpu.pc = (cpu.pc + 1) % length;
				cpu.cycles++;
				break;
			case Op.XCH: {
				const val1 = data[a];
				const val2 = data[data[ZL] | (data[ZH] << 8)];
				data[data[ZL] | (data[ZH] << 8)] = val1;
				data[a] = val2;
				cpu.pc = pc + 1;
				cpu.cycles++;
				break;
			}
			default:
				// A program counter outside the program memory, or a word decoded to be run by avr8js's own decoding.
				avrInstruction(cpu);
		}
		// The step does something only where the first event of the list is due, or an interrupt is pending and let be taken.
		const head = queue.nextClockEvent;
		if ((head !== null && head.cycles <= cpu.cycles) || ((data[SREG] & 0x80) !== 0 && cpu.nextInterrupt >= 0)) {
			steps.tick();
		}
	} while (bounds !== undefined);
}

/**
 * Gives a chip's processor its program decoded once (D257), whose steps are
 * `steps`: answers what runs its instructions as `avrInstruction` runs them,
 * with the return of a 22-bit program counter to an address whose lower 16
 * bits are 0 put right.
 */
export function decodeBaseHalfBoardProgram(cpu: CPU, steps: IBaseHalfBoardClock): IBaseHalfBoardProgram {
	const length = cpu.progMem.length;
	const tables: ITables = { cpu, steps, op: new Uint8Array(length), x: new Int32Array(length), y: new Int32Array(length), z: new Int32Array(length) };
	return {
		step: () => execute(tables, undefined, undefined),
		run: (bounds, before) => execute(tables, bounds, before)
	};
}
