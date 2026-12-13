/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// A chip's loop that changes nothing, gone over at once (D255; docs/specs/board-running.md, "How a run keeps up").
//
// A firmware that waits goes round a loop, as a `loop()` that polls `millis()`, `Serial`, or a button between two ticks
// of its timer does, and each turn of it does what the turn before did. The chip runs a turn and holds the machine after
// it to the machine before: its program counter, its registers, its I/O, and the whole of its working memory, to the
// byte. It holds too that the turn did nothing more than that: it read and wrote no register that does something but the
// input of a port, whose pins the run's inputs hold while the chip runs; and its steps took no event of their list but a
// timer's count in place, took no interrupt, and put no event in the list and took none out. A turn that does so does the
// same at each turn after it, until the list's first event that is no count in place, or the cycle from which a timer's
// count meets a compare, its top, its bottom, or its overflow, or the end of what the chip runs to. The chip goes to the
// last turn that ends before it at once, and makes the counts in place that fall in the turns it went over at the ends of
// the instructions they fall after, as its steps make them. So the chip after is the chip that ran every instruction, to
// the bit.

import type { CPU } from 'avr8js';
import type { IBaseHalfBoardClock } from './boardClock.js';

/** The most instructions a turn is looked for in. */
const TURN_MOST = 1024;
/** The cycles before the chip looks again after a look that found no turn: at first, then twice as many each time, up to the most. */
const AGAIN_FIRST = 256;
const AGAIN_MOST = 1 << 16;
/** The looks in a row that the end of what the chip runs to may cut before the chip looks no sooner than after a look that found no turn. */
const CUTS_MOST = 4;
/** The looks in a row that may find no turn before the chip waits to look again: the first after a change, which a timer's event most often is, looks again at once. */
const MISSES_AT_ONCE = 1;

export interface IBaseHalfBoardIdle {
	/** The cycle from which the chip looks for a turn again; Infinity for a chip that runs every instruction. */
	next: number;
	/** The cycles gone over at once, which ran no instruction. */
	readonly passed: number;
	/** Looks for a turn of a loop that changes nothing from here, running the firmware as it goes, and goes over the turns it can. */
	look(): void;
}

/**
 * Gives a chip the going over of its loops that change nothing (D255).
 * `step` runs one instruction and its step; `bound` answers the cycle the
 * chip runs to now, or -Infinity where it stopped. `pureReads` are the data
 * addresses whose read, through its hook, gives what it gave as long as
 * nothing else changes and tells the run nothing new: the inputs of the
 * ports. A chip that runs every instruction never looks.
 */
export function goOverBaseHalfBoardLoops(cpu: CPU, steps: IBaseHalfBoardClock, pureReads: Iterable<number>, step: () => void, bound: () => number, everyInstruction: boolean): IBaseHalfBoardIdle {
	const { data, readHooks, writeHooks } = cpu;
	const pure = new Uint8Array(data.length);
	for (const address of pureReads) {
		pure[address] = 1;
	}
	// Every read and write of a register that does something goes through its hook, as avr8js 0.21.1 reads and writes them.
	cpu.readData = (address: number) => {
		if (address >= 32) {
			const hook = readHooks[address];
			if (hook) {
				if (pure[address] === 0) {
					steps.changed();
				}
				return hook(address);
			}
		}
		return data[address];
	};
	cpu.writeData = (address: number, value: number, mask = 0xff) => {
		const hook = writeHooks[address];
		if (hook) {
			steps.changed();
			if (hook(value, data[address], address, mask)) {
				return;
			}
		}
		data[address] = value;
	};

	// The machine before a turn, and the same compared by words, with the bytes past the last whole word.
	const before = new Uint8Array(data.length);
	const words = data.length >> 2;
	const now32 = new Uint32Array(data.buffer, data.byteOffset, words);
	const before32 = new Uint32Array(before.buffer, 0, words);
	const same = () => {
		for (let word = 0; word < words; word++) {
			if (now32[word] !== before32[word]) {
				return false;
			}
		}
		for (let byte = words << 2; byte < data.length; byte++) {
			if (data[byte] !== before[byte]) {
				return false;
			}
		}
		return true;
	};
	/** The end of each instruction of the turn, in cycles from its start; the last is the turn's length. */
	const ends: number[] = [];
	/** For each cycle into the turn, from 1 to its length, the end of the instruction it falls in, from the turn's start. */
	let endAt = new Uint32Array(TURN_MOST * 4 + 1);
	let again = AGAIN_FIRST;
	let cuts = 0;
	let misses = 0;
	let passed = 0;

	const backOff = () => {
		cuts = 0;
		if (++misses <= MISSES_AT_ONCE) {
			idle.next = cpu.cycles;
			return;
		}
		idle.next = cpu.cycles + again;
		again = Math.min(again * 2, AGAIN_MOST);
	};
	/** Goes over the turns of `turn` cycles that end before anything can change, from the end of the turn just run. */
	const goOver = (turn: number) => {
		const from = cpu.cycles;
		const quiet = steps.quietUntil();
		const turns = Math.floor((Math.min(quiet - 1, bound()) - from) / turn);
		if (turns > 0) {
			if (endAt.length <= turn) {
				endAt = new Uint32Array(turn + 1);
			}
			for (let index = 0, into = 1; index < ends.length; index++) {
				for (; into <= ends[index]; into++) {
					endAt[into] = ends[index];
				}
			}
			// The first end of an instruction at or after a cycle past `from`: that of the same instruction of its turn.
			const boundary = (cycle: number) => {
				const after = cycle - from;
				const whole = Math.floor((after - 1) / turn);
				return from + whole * turn + endAt[after - whole * turn];
			};
			steps.pass(boundary, from, from + turns * turn);
			passed += turns * turn;
		}
		again = AGAIN_FIRST;
		cuts = 0;
		misses = 0;
		// Look again once something has changed: from the quiet cycle, or at once where the end of the run came first.
		idle.next = quiet <= bound() ? quiet : cpu.cycles;
	};

	const idle: IBaseHalfBoardIdle = {
		next: everyInstruction ? Infinity : 0,
		get passed() {
			return passed;
		},
		look: () => {
			const start = cpu.cycles;
			const pc = cpu.pc;
			const changes = steps.changes;
			before.set(data);
			ends.length = 0;
			for (let instructions = 0; instructions < TURN_MOST; instructions++) {
				if (!(cpu.cycles < bound())) {
					// The run ends before a turn did: look again where it goes on, unless that keeps happening.
					if (++cuts < CUTS_MOST) {
						idle.next = cpu.cycles;
					} else {
						backOff();
					}
					return;
				}
				step();
				if (steps.changes !== changes) {
					backOff();
					return;
				}
				ends.push(cpu.cycles - start);
				if (cpu.pc === pc && same()) {
					goOver(cpu.cycles - start);
					return;
				}
			}
			backOff();
		}
	};
	return idle;
}
