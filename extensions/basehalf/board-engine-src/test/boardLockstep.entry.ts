/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The page of the test of a chip's decoded program (D257): chips of the engine, made as a board's run makes them, run
// firmware a step at a time, and the test reads their state after each step. test.boardLockstep.mts bundles this twice,
// once as the engine is built and once with each instruction decoded as it runs, and steps both side by side: their
// processors must be the same after every step, to the bit.

import { CPU } from 'avr8js';
import { readBaseHalfBoardFirmware, readBaseHalfBoardUf2 } from '../../../../src/vs/platform/basehalfBoards/common/basehalfBoardFirmware.js';
import type { IBaseHalfBoardChip, IBaseHalfBoardChipEvents } from '../../../../src/vs/platform/basehalfBoards/common/basehalfBoardRun.js';
import { makeChip } from '../boardChip.js';
import type { IBaseHalfBoardClock } from '../boardClock.js';
import { decodeBaseHalfBoardProgram, type IBaseHalfBoardProgram } from '../boardDecoded.js';
import type { CortexM0Core } from '../chips/armv6m/cortex-m0-core.js';
import { CortexM0Code } from '../chips/armv6m/cortex-m0-decoded.js';
import { SimulationClock } from '../chips/clock/simulation-clock.js';
import { bootromB1 } from '../chips/rp2040/bootrom.js';
import { RP2040 } from '../chips/rp2040/rp2040.js';
import type { KeptLogger } from '../chips/utils/logging.js';
import { LOCKSTEP_RECORD } from './boardLockstepRecord.js';
import { STEPS_CASES } from './boardSteps.entry.js';

const MHZ_16 = 16e6;

/** The events a chip tells, each as a line that begins with its cycle, into `told`. */
function telling(told: string[], made: { chip?: IBaseHalfBoardChip }): IBaseHalfBoardChipEvents {
	const tell = (what: string) => told.push(`${made.chip?.cycles ?? 0} ${what}`);
	return {
		pinsChanged: pins => tell(`pins ${(pins ?? made.chip?.pins ?? []).map(pin => `${pin}=${made.chip?.pin(pin)}`).join(' ')}`),
		read: pins => tell(`read ${pins.join(' ')}`),
		serial: (pin, baud, byte) => tell(`serial ${pin} ${baud} ${byte}`),
		i2cStart: hertz => tell(`i2c start ${hertz}`),
		i2cAddress: (address, read) => {
			tell(`i2c address ${address} ${read}`);
			return false;
		},
		i2cWrite: byte => {
			tell(`i2c write ${byte}`);
			return false;
		},
		i2cRead: acknowledged => {
			tell(`i2c read ${acknowledged}`);
			return 0xff;
		},
		i2cStop: () => tell('i2c stop'),
		spi: (out, hertz) => {
			tell(`spi ${out} ${hertz}`);
			return 0;
		},
		measure: (of, reference, steps) => {
			tell(`measure ${of} ${JSON.stringify(reference)} ${steps}`);
			return 0;
		},
		received: (byte, taken, port) => tell(`received ${byte} ${taken} ${port}`),
		restarted: cause => tell(`restarted ${cause}`),
		notRun: (block, register) => tell(`not run ${block} ${register}`),
		halted: why => tell(`halted ${why}`)
	};
}

/** The AVR chip being stepped: its processor, the cycles of a step, the cycle it runs to, the inputs given to it at their cycles, and what it told. */
let avr: { chip: IBaseHalfBoardChip; cpu: CPU; stride: number; end: number; inputs: { at: number; give: () => void }[]; next: number; told: string[] } | undefined;

/** The cycles of a step where loops are gone over: enough for a loop to be gone over within it. */
const LOOPS_STRIDE = 4096;

/**
 * Makes the chip of a case of the test of a chip's steps, with its inputs, to
 * run to `cycles`; where `everyInstruction`, it runs each instruction and goes
 * over no loop at once (D255).
 */
export function openAvr(name: string, everyInstruction: boolean, cycles: number): void {
	const run = STEPS_CASES.find(each => each.name === name);
	if (!run) {
		throw new Error(`No case "${name}".`);
	}
	const firmware = readBaseHalfBoardFirmware(run.firmware);
	if (!firmware.bytes) {
		throw new Error(firmware.problem);
	}
	const told: string[] = [];
	const made: { chip?: IBaseHalfBoardChip } = {};
	LOCKSTEP_RECORD.cpu = undefined;
	const chip = made.chip = makeChip(run.kind, MHZ_16, firmware.bytes, telling(told, made), undefined, { everyInstruction });
	const cpu = LOCKSTEP_RECORD.cpu as CPU | undefined;
	if (!cpu) {
		throw new Error('The chip was given no program.');
	}
	const inputs = [...run.given.map(given => ({ at: given.at, give: () => chip.setInput(given.pin, given.high) })),
	...(run.sent ?? []).map(sent => ({ at: sent.at, give: () => chip.receive?.(sent.bytes) }))].sort((one, other) => one.at - other.at);
	avr = { chip, cpu, stride: everyInstruction ? 1 : LOOPS_STRIDE, end: cycles, inputs, next: 0, told };
}

/**
 * Gives the inputs that are due, and runs the chip a step on: one cycle, which
 * is one instruction with the interrupt it takes after it, where it runs each,
 * else 4096 cycles; answers false once it is at its end.
 */
export function stepAvr(): boolean {
	const run = avr!;
	const { chip } = run;
	while (run.next < run.inputs.length && run.inputs[run.next].at <= chip.cycles) {
		run.inputs[run.next++].give();
	}
	if (chip.cycles >= run.end) {
		return false;
	}
	chip.run(Math.min(chip.cycles + run.stride, run.end, run.next < run.inputs.length ? run.inputs[run.next].at : Infinity));
	return true;
}

/**
 * The AVR chip's program counter, its cycles, the cycles it went over at once
 * (D255), its data space (its registers, its status register, its I/O, and its
 * memory), and how many events it told.
 */
export function avrState(): { readonly pc: number; readonly cycles: number; readonly passed: number; readonly data: Uint8Array; readonly told: number } {
	const { chip, cpu, told } = avr!;
	return { pc: cpu.pc, cycles: cpu.cycles, passed: chip.passed ?? 0, data: cpu.data, told: told.length };
}

/** What the AVR chip told. */
export function avrTold(): readonly string[] {
	return avr!.told;
}

/** The same numbers from the same seed in both bundles: a generator of 32 bits a call. */
function random(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let mixed = Math.imul(state ^ (state >>> 15), state | 1);
		mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
		return (mixed ^ (mixed >>> 14)) >>> 0;
	};
}

/** The status register, the stack pointer, the pointer registers X, Y, and Z, RAMPZ, and EIND in the data space. */
const SREG = 0x5f, SPL = 0x5d, SPH = 0x5e, XL = 26, YL = 28, ZL = 30, RAMPZ = 0x5b, EIND = 0x5c;

/** What hooks saw: a hash of the numbers they were given, and how many times they were called. */
interface ISeen {
	hash: number;
	calls: number;
}

/** Adds numbers to what hooks saw. */
function see(seen: ISeen, ...values: number[]): void {
	for (const value of values) {
		seen.hash = (Math.imul(seen.hash, 31) + (value | 0)) | 0;
	}
	seen.calls++;
}

/** The AVR processor that runs every word of the instruction set, and what its hooks saw. */
let words: { cpu: CPU; program: IBaseHalfBoardProgram; next: () => number; count: number; at: number; seen: ISeen } | undefined;

/**
 * Every word of an AVR's instruction set (D257): a processor with 8 KB of
 * memory whose program memory holds `count` words from `first`, each at an
 * even address and followed by a random word, which its operands take where
 * it has two; with a 16-bit program counter, or a 22-bit one where `wide`. The
 * I/O registers have hooks that read a value of the cycles, the program
 * counter, and the address, tell what they saw, and some of which take cycles
 * or keep a write from the memory. Each step runs one of the words, then a
 * JMP that the program memory's last word cuts short.
 */
export function openWords(first: number, count: number, wide: boolean, seed: number): void {
	const next = random(seed);
	const program = new Uint16Array(wide ? 0x20000 : 0x10000);
	for (let at = 0; at < program.length; at++) {
		program[at] = next() & 0xffff;
	}
	for (let index = 0; index < count; index++) {
		program[2 * index] = first + index;
	}
	program[program.length - 1] = 0x940c;
	const cpu = new CPU(program, 8192);
	const seen: ISeen = { hash: 0, calls: 0 };
	for (let address = 0; address < 0x100; address++) {
		if (address === SREG || address === SPL || address === SPH || address === RAMPZ || address === EIND) {
			continue;
		}
		cpu.readHooks[address] = at => {
			see(seen, 1, cpu.cycles, cpu.pc, at);
			if (at % 5 === 0) {
				cpu.cycles += 2;
			}
			return (cpu.cycles * 37 + at * 11 + cpu.pc) & 0xff;
		};
		cpu.writeHooks[address] = (value, old, at, mask) => {
			see(seen, 2, cpu.cycles, cpu.pc, at, value, old, mask);
			if (at % 7 === 0) {
				cpu.cycles += 3;
			}
			return at >= 32 && at % 3 === 0;
		};
	}
	cpu.onWatchdogReset = () => see(seen, 3, cpu.cycles, cpu.pc);
	const clock: Pick<IBaseHalfBoardClock, 'tick'> = { tick: () => cpu.tick() };
	words = { cpu, program: decodeBaseHalfBoardProgram(cpu, clock as IBaseHalfBoardClock), next, count, at: 0, seen };
}

/**
 * Runs the next word from a random state: its registers, its status register,
 * RAMPZ and EIND, its stack pointer and X, Y, and Z mostly within its memory
 * and now and then anywhere, at times a clock event due within three cycles
 * and an interrupt queued. Answers false once every word has run.
 */
export function stepWords(): boolean {
	const run = words!;
	if (run.at > run.count) {
		return false;
	}
	const { cpu, next } = run;
	const { data } = cpu;
	for (let register = 0; register < 32; register++) {
		data[register] = next() & 0xff;
	}
	data[SREG] = next() & 0xff;
	data[RAMPZ] = next() & 0xff;
	data[EIND] = next() & 0xff;
	const anywhere = (next() & 7) === 0;
	const address = (margin: number) => anywhere ? next() & 0xffff : next() % (data.length - margin);
	for (const low of [XL, YL, ZL]) {
		const value = address(64);
		data[low] = value & 0xff;
		data[low + 1] = value >> 8;
	}
	cpu.SP = anywhere ? next() & 0xffff : 0x100 + address(0x104);
	if ((next() & 3) === 0) {
		cpu.addClockEvent(() => see(run.seen, 4, cpu.cycles, cpu.pc), next() & 3);
	}
	if ((next() & 7) === 0) {
		const interrupt: Parameters<CPU['queueInterrupt']>[0] = { address: 2 * (1 + (next() & 15)), flagRegister: 0x100 + (next() & 0xff), flagMask: 1, enableRegister: 0x100, enableMask: 1, constant: (next() & 1) === 0 };
		cpu.queueInterrupt(interrupt);
	}
	cpu.pc = run.at < run.count ? 2 * run.at : cpu.progMem.length - 1;
	run.at++;
	run.program.step();
	return true;
}

/** The processor of the words after its last step: its program counter, cycles, and data space, and what its hooks saw. */
export function wordsState(): { readonly pc: number; readonly cycles: number; readonly data: Uint8Array; readonly seen: number; readonly calls: number } {
	const { cpu, seen } = words!;
	return { pc: cpu.pc, cycles: cpu.cycles, data: cpu.data, seen: seen.hash, calls: seen.calls };
}

/** The numbers of a core's state after an instruction: its registers, xPSR, PRIMASK, the other stack pointer, its cycles, its modes and events, and its pending interrupts. */
const STATE = 22;

/** The states of the RP2040's core after each instruction of the last step. */
let trace = new Float64Array(STATE * 4096);
let traced = 0;

function traceCore(core: CortexM0Core): void {
	if ((traced + 1) * STATE > trace.length) {
		const more = new Float64Array(trace.length * 2);
		more.set(trace);
		trace = more;
	}
	const at = traced++ * STATE;
	trace.set(core.registers, at);
	trace[at + 16] = core.xPSR;
	trace[at + 17] = core.PM ? 1 : 0;
	trace[at + 18] = core.bankedSP;
	trace[at + 19] = core.cycles;
	trace[at + 20] = (core.waiting ? 1 : 0) | (core.eventRegistered ? 2 : 0) | (core.interruptsUpdated ? 4 : 0) | (core.SPSEL << 3) | (core.nPRIV ? 16 : 0) | (core.currentMode << 5) | (core.pendingSVCall ? 64 : 0) | (core.pendingPendSV ? 128 : 0);
	trace[at + 21] = core.pendingInterrupts;
}

/** The RP2040 being stepped, and what it told. */
let rp2040: { chip: IBaseHalfBoardChip; core: CortexM0Core; told: string[] } | undefined;

/**
 * Makes an RP2040 with a firmware in its flash of 2 MB, its USB without a
 * host: the UF2 file of the tests of an RP2040, which the runner reads.
 */
export function openRp2040(file: Uint8Array): void {
	const uf2 = readBaseHalfBoardUf2(file);
	if (!uf2.bytes) {
		throw new Error(uf2.problem);
	}
	const told: string[] = [];
	const made: { chip?: IBaseHalfBoardChip } = {};
	LOCKSTEP_RECORD.core = undefined;
	const chip = made.chip = makeChip('rp2040', 12e6, uf2.bytes, telling(told, made), undefined, { flash: { bytes: 2 * 1024 * 1024, on: true }, usb: false });
	const core = LOCKSTEP_RECORD.core as CortexM0Core | undefined;
	if (!core) {
		throw new Error('The RP2040 was given no code.');
	}
	LOCKSTEP_RECORD.afterInstruction = () => traceCore(core);
	rp2040 = { chip, core, told };
}

/** Runs the RP2040 `cycles` of its crystal on; answers the instructions it ran. */
export function stepRp2040(cycles: number): number {
	traced = 0;
	rp2040!.chip.run(rp2040!.chip.cycles + cycles);
	return traced;
}

/** The states of the RP2040's core after each instruction of the last step, its working memory, and how many events it told. */
export function rp2040State(): { readonly trace: Float64Array; readonly sram: Uint8Array; readonly told: number } {
	const { core, told } = rp2040!;
	return { trace: trace.subarray(0, traced * STATE), sram: (core.bus as RP2040).sram, told: told.length };
}

/** What the RP2040 told. */
export function rp2040Told(): readonly string[] {
	return rp2040!.told;
}

/** BL from `at` to `to`, ahead of it by less than 4 MB: its two halfwords. */
function bl(at: number, to: number): [number, number] {
	const offset = (to - at - 4) >> 1;
	return [0xf000 | ((offset >> 11) & 0x3ff), 0xf800 | (offset & 0x7ff)];
}

/** B from `at` to `to`, within 2 KB. */
function b(at: number, to: number): number {
	return 0xe000 | (((to - at - 4) >> 1) & 0x7ff);
}

/**
 * A program in a flash of 4 KB: a loop that counts in R0 and calls a function
 * by a BL whose halves lie on two pages of the decoded code, one that adds
 * `adds` to R1 or one that adds 5 to R2, as `toFirst` says.
 */
function program(adds: number, toFirst: boolean): Uint8Array {
	const bytes = new Uint8Array(4096).fill(0xff);
	const put = (at: number, ...halfwords: number[]) => halfwords.forEach((halfword, index) => {
		bytes[at + 2 * index] = halfword & 0xff;
		bytes[at + 2 * index + 1] = halfword >> 8;
	});
	// movs r0, #0; movs r1, #0; movs r2, #0; b loop
	put(0x000, 0x2000, 0x2100, 0x2200, b(0x006, 0x3fa));
	// loop: adds r0, #1; nop; bl; b loop
	put(0x3fa, 0x3001, 0xbf00, ...bl(0x3fe, toFirst ? 0x404 : 0x408), b(0x402, 0x3fa));
	// adds r1, #adds; bx lr; adds r2, #5; bx lr
	put(0x404, 0x3100 | adds, 0x4770, 0x3205, 0x4770);
	return bytes;
}

/**
 * The flash written while its code runs (D257): an RP2040 with a flash of
 * 4 KB runs `program(3, false)` from it, its core started at the flash;
 * after 1000 instructions, the second half of its BL is programmed to call
 * the first function; after 1000 more, the flash is erased and programmed with
 * `program(7, true)`; then 1000 more run. Answers the states of the core after
 * each instruction, and R0 to R2 after each thousand.
 */
export function flashWritten(): { readonly trace: Float64Array; readonly ends: readonly (readonly number[])[] } {
	const flash = new Uint8Array(4096);
	flash.set(program(3, false));
	const mcu = new RP2040(new SimulationClock(), flash);
	mcu.loadBootrom(bootromB1);
	const { core } = mcu;
	core.PC = 0x10000000;
	core.SP = 0x20001000;
	const code = new CortexM0Code(core, [{ from: 0, to: 0x4000, bytes: 0x4000 }, { from: 0x10000000, to: 0x14000000, bytes: flash.length }]);
	mcu.ssi.flash.onChange = (from, to) => code.changed(1, from, to);
	LOCKSTEP_RECORD.afterInstruction = () => traceCore(core);
	traced = 0;
	const send = (...out: number[]) => {
		for (const byte of out) {
			mcu.ssi.flash.exchange(byte);
		}
		mcu.ssi.flash.deselect();
	};
	// A page program of the flash's commands, a page of 256 bytes at a time.
	const write = (at: number, bytes: Uint8Array) => {
		for (let page = at; page < at + bytes.length; page += 256) {
			send(0x06);
			send(0x02, (page >> 16) & 0xff, (page >> 8) & 0xff, page & 0xff, ...bytes.subarray(page - at, page - at + 256));
		}
	};
	const ends: number[][] = [];
	const run = (instructions: number) => {
		for (let i = 0; i < instructions; i++) {
			code.execute();
		}
		ends.push([...core.registers.subarray(0, 3)]);
	};
	run(1000);
	// Programming clears bits: the BL's second half, at the start of the decoded code's second page, now calls the first function.
	write(0x400, program(3, true).subarray(0x400, 0x402));
	run(1000);
	// A sector erased, and a program written in its place.
	send(0x06);
	send(0x20, 0, 0, 0);
	write(0, program(7, true).subarray(0, 0x40c));
	run(1000);
	return { trace: trace.slice(0, traced * STATE), ends };
}

/** The halfwords of the Thumb instruction set. */
const HALFWORDS = 0x10000;

/** The RP2040 that runs every halfword of the Thumb instruction set, its code, and the next to run. */
let halfwords: { mcu: RP2040; code: CortexM0Code; next: () => number; at: number } | undefined;

/**
 * Every halfword of the Thumb instruction set (D257): an RP2040 whose flash
 * of 256 KB holds each halfword at a multiple of four, followed by a random
 * one, which the second half of an instruction of two takes, and as its last
 * halfword the first half of a BL, which the flash's end cuts short.
 */
export function openHalfwords(seed: number): void {
	const next = random(seed);
	const flash = new Uint8Array(4 * HALFWORDS);
	for (let index = 0; index < HALFWORDS; index++) {
		const other = next() & 0xffff;
		flash.set([index & 0xff, index >> 8, other & 0xff, other >> 8], 4 * index);
	}
	flash.set([0x00, 0xf0], flash.length - 2);
	const mcu = new RP2040(new SimulationClock(), flash);
	mcu.loadBootrom(bootromB1);
	const code = new CortexM0Code(mcu.core, [{ from: 0, to: 0x4000, bytes: 0x4000 }, { from: 0x10000000, to: 0x14000000, bytes: flash.length }]);
	mcu.ssi.flash.onChange = (from, to) => code.changed(1, from, to);
	LOCKSTEP_RECORD.afterInstruction = () => traceCore(mcu.core);
	halfwords = { mcu, code, next, at: 0 };
}

/** Exception returns: to a handler, to thread mode on the main stack, and on the process stack. */
const EXCEPTION_RETURNS = [0xfffffff1, 0xfffffff9, 0xfffffffd];

/**
 * Runs the next halfword from a random state: R0 to R12 each a random number
 * or an address in the working memory, its flags, PRIMASK, and whether an
 * event is registered, its stack pointers in the working memory, a quarter of
 * the time in handler mode, where LR is half the time an exception return, and
 * through each of the four windows the flash is read through in turn; nothing
 * pending. Answers false once every halfword has run.
 */
export function stepHalfwords(): boolean {
	const run = halfwords!;
	if (run.at > HALFWORDS) {
		return false;
	}
	const { mcu, code, next } = run;
	const { core } = mcu;
	const memory = (margin: number) => (0x20000000 + next() % (mcu.sram.length - margin)) >>> 0;
	for (let register = 0; register < 13; register++) {
		core.registers[register] = (next() & 1) === 0 ? next() : memory(0x100);
	}
	core.SP = memory(0x200) & ~3;
	core.bankedSP = memory(0x200) & ~3;
	const handler = (next() & 3) === 0;
	core.currentMode = (handler ? 1 : 0) as typeof core.currentMode;
	core.IPSR = handler ? 1 + (next() & 31) : 0;
	core.LR = handler && (next() & 1) === 0 ? EXCEPTION_RETURNS[next() % 3] : next() | 1;
	core.APSR = next();
	core.PM = (next() & 3) === 0;
	core.eventRegistered = (next() & 1) === 0;
	core.waiting = false;
	core.interruptsUpdated = false;
	core.pendingInterrupts = 0;
	core.pendingNMI = core.pendingPendSV = core.pendingSVCall = core.pendingSystick = false;
	core.PC = run.at < HALFWORDS ? 0x10000000 + ((run.at & 3) << 24) + 4 * run.at : 0x10000000 + mcu.flash.length - 2;
	run.at++;
	traced = 0;
	code.execute();
	return true;
}

/** The RP2040 of the halfwords after its last step: its core's state, its working memory, and the warnings and errors it logged. */
export function halfwordsState(): { readonly trace: Float64Array; readonly sram: Uint8Array; readonly logged: number } {
	const { mcu } = halfwords!;
	return { trace: trace.subarray(0, traced * STATE), sram: mcu.sram, logged: (mcu.logger as KeptLogger).count };
}
