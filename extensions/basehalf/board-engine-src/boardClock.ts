/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The steps of a chip's processor, with its timers' counts made in place (D192).
//
// avr8js counts a timer at each tick of its prescaler through an event of the processor's list of
// clock events: the event runs the timer's count, which counts what passed since it last counted,
// looks for a compare and an overflow on the way, and puts a new event in the list for the next tick,
// and the processor takes the old one out. A timer that counts every cycle, as one that makes a wave of
// 20 kHz from a clock of 16 MHz does, does that after every instruction, and that was most of a chip's
// time. Here a step takes the first event of the list as avr8js's own step does, one at a step, and
// where it is a timer's count in which no compare, no overflow, no top, and no bottom falls, and before
// which nothing was written to the timer's count or its clock, the step moves the count as avr8js would
// and puts the same event back in the list at the place avr8js would put the new one. Any other event
// and any other count are avr8js's own. So every event, and the interrupt it may raise, comes at the
// instruction it came at. What this reads of avr8js 0.21.1 is its own code's: the list, its pool of
// entries, and a timer's count, its clock, its direction, and its compares.

import { type AVRTimer, type CPU, avrInterrupt } from 'avr8js';

/** What of avr8js's timer a count in place reads and writes, which its types keep private. */
interface ITimerInside {
	tcnt: number;
	lastCycle: number;
	readonly divider: number;
	readonly tcntUpdated: boolean;
	readonly updateDivider: boolean;
	readonly timerMode: number;
	readonly countingUp: boolean;
	readonly ocrA: number;
	readonly ocrB: number;
	readonly ocrC: number;
	readonly hasOCRC: boolean;
	readonly TOP: number;
}

/** An event of avr8js's list of clock events, with the timer whose count it is, where it is one. */
interface IEntry {
	cycles: number;
	callback: () => void;
	next: IEntry | null;
	timer: ITimerInside | undefined;
}

/** What of avr8js's processor the steps read, which its types keep private. */
interface IProcessor {
	nextClockEvent: IEntry | null;
	readonly clockEventPool: IEntry[];
	readonly pendingInterrupts: ({ readonly address: number; readonly constant?: boolean; readonly flagRegister: number; readonly flagMask: number; readonly enableRegister: number; readonly enableMask: number; readonly taken?: () => void } | null)[];
}

/** avr8js's modes of a timer that counts up and down. */
const PHASE_CORRECT = 1, PHASE_FREQUENCY_CORRECT = 4;
/** How many entries avr8js keeps in its pool. */
const POOL = 10;

export interface IBaseHalfBoardClock {
	/** Makes the counts of these timers in place from now on, where nothing falls in them. */
	keep(timers: readonly AVRTimer[]): void;
	/**
	 * A step of the processor after an instruction, as avr8js's `tick`: the
	 * first event of the list, if it is due, and then an interrupt, if one is
	 * pending and the status register lets it be taken. It does nothing else,
	 * and a program decoded once does not ask for it where neither is (D257).
	 */
	tick(): void;
	/**
	 * How many times the chip did anything but run its instructions and make
	 * its counts in place (D255): an event of the list that was not a count in
	 * place, an interrupt taken, an event put in the list or taken out of it
	 * but by a count in place, and what `changed` counts.
	 */
	readonly changes: number;
	/** Counts a change of the chip's that the steps do not see: a register that does something was read or written (D255). */
	changed(): void;
	/**
	 * The first cycle at which a step could do anything but a count in place
	 * (D255): the cycle of the first event of the list that is no count in
	 * place, or the cycle from which a timer's count meets a compare, its top,
	 * its bottom, or its overflow, whichever is first; Infinity where the list
	 * is empty.
	 */
	quietUntil(): number;
	/**
	 * Makes the steps of the processor at the ends of instructions after
	 * cycle `from`, up to and with cycle `to`, without the instructions, as
	 * `tick` makes them (D255): at each end that `boundary` gives, the first
	 * event of the list, if it is due. Each of them is a count in place, as
	 * `to` is before `quietUntil()`; no interrupt is pending. The chip's
	 * cycles are `to` after. `boundary` answers the first end of an
	 * instruction at or after a cycle.
	 */
	pass(boundary: (cycle: number) => number, from: number, to: number): void;
}

/** Whether a compare of the timer lies from `low` to `high`, both counted. */
function meets(timer: ITimerInside, low: number, high: number): boolean {
	return (low <= timer.ocrA && timer.ocrA <= high) || (low <= timer.ocrB && timer.ocrB <= high) || (timer.hasOCRC && low <= timer.ocrC && timer.ocrC <= high);
}

/** Takes a processor's steps into steps that make its timers' counts in place. */
export function keepBaseHalfBoardTimerCounts(cpu: CPU): IBaseHalfBoardClock {
	const processor = cpu as unknown as IProcessor;
	const timers = new Map<() => void, ITimerInside>();
	/** What `changes` counts (D255). */
	let changes = 0;

	/** avr8js's own place in the list (0.21.1): before the first event of the same cycle or later, so that of the events of one cycle the one put there last is first. */
	const insert = (entry: IEntry, at: number) => {
		entry.cycles = at;
		let clockEvent = processor.nextClockEvent;
		let lastItem: IEntry | null = null;
		while (clockEvent && clockEvent.cycles < at) {
			lastItem = clockEvent;
			clockEvent = clockEvent.next;
		}
		if (lastItem) {
			lastItem.next = entry;
		} else {
			processor.nextClockEvent = entry;
		}
		entry.next = clockEvent;
	};
	// avr8js's own insertion, which also marks a timer's count.
	cpu.addClockEvent = (callback, cycles) => {
		changes++;
		const at = cpu.cycles + Math.max(1, cycles);
		const entry: IEntry = processor.clockEventPool.pop() ?? { cycles: at, callback, next: null, timer: undefined };
		entry.callback = callback;
		entry.timer = timers.get(callback);
		insert(entry, at);
		return callback;
	};
	// avr8js's own taking out, counted (D255): its `updateClockEvent` takes out through it too.
	const clear = cpu.clearClockEvent.bind(cpu);
	cpu.clearClockEvent = callback => {
		changes++;
		return clear(callback);
	};

	/**
	 * The cycle a timer's count that is due puts itself back at, where it is
	 * made in place, as avr8js's count makes it: where nothing was written to
	 * its count or its clock since it last counted, and its count, up only as
	 * in its normal mode, in CTC, and in fast PWM, passes no top and reaches
	 * no compare, or, up and down as in its modes of phase correct PWM,
	 * reaches neither its top, nor its bottom, nor a compare. Else undefined:
	 * the count is avr8js's.
	 */
	const countInPlace = (timer: ITimerInside): number | undefined => {
		const divider = timer.divider;
		if (timer.tcntUpdated || timer.updateDivider || divider <= 0) {
			return undefined;
		}
		const delta = cpu.cycles - timer.lastCycle;
		if (delta >= divider) {
			const counts = Math.floor(delta / divider);
			const from = timer.tcnt;
			let to: number;
			if (timer.timerMode === PHASE_CORRECT || timer.timerMode === PHASE_FREQUENCY_CORRECT) {
				if (timer.countingUp) {
					to = from + counts;
					if (to >= timer.TOP || meets(timer, from + 1, to)) {
						return undefined;
					}
				} else {
					to = from - counts;
					if (to <= 0 || meets(timer, to, from - 1)) {
						return undefined;
					}
				}
			} else {
				to = from + counts;
				if (to > timer.TOP || meets(timer, from + 1, to)) {
					return undefined;
				}
			}
			timer.lastCycle += counts * divider;
			timer.tcnt = to;
		}
		// As avr8js's count puts itself back: at the next tick of the prescaler.
		return cpu.cycles + Math.max(1, timer.lastCycle + divider - cpu.cycles);
	};

	/**
	 * The first cycle at which the event of the list could be anything but a
	 * count in place (D255). A count is in place, by `countInPlace`, while it
	 * counts fewer than the counts `k` to the first value at which something
	 * falls: from its count, its top passed, or reached as it counts up and
	 * down, its bottom reached as it counts down, or a compare met. So it is
	 * in place at each cycle before `lastCycle + k × divider`, which counts in
	 * place leave as it is: each moves `lastCycle` on by its counts and takes
	 * as many from `k`. An event of no timer, or of one whose count or clock
	 * was written, is avr8js's own at its cycle.
	 */
	const quietFrom = (entry: IEntry): number => {
		const timer = entry.timer;
		if (timer === undefined || timer.tcntUpdated || timer.updateDivider || timer.divider <= 0) {
			return entry.cycles;
		}
		const from = timer.tcnt;
		const compares = timer.hasOCRC ? [timer.ocrA, timer.ocrB, timer.ocrC] : [timer.ocrA, timer.ocrB];
		let k: number;
		if ((timer.timerMode === PHASE_CORRECT || timer.timerMode === PHASE_FREQUENCY_CORRECT) && !timer.countingUp) {
			// Down to `to`: none at 0 or below, and none of the compares from `to` to `from - 1`.
			k = from;
			for (const compare of compares) {
				if (compare < from) {
					k = Math.min(k, from - compare);
				}
			}
		} else {
			// Up to `to`: none at the top, as it counts up and down, or past it, and none of the compares from `from + 1` to `to`.
			k = timer.timerMode === PHASE_CORRECT || timer.timerMode === PHASE_FREQUENCY_CORRECT ? timer.TOP - from : timer.TOP + 1 - from;
			for (const compare of compares) {
				if (compare > from) {
					k = Math.min(k, compare - from);
				}
			}
		}
		// A step that counts nothing is in place whatever the count is.
		return Math.max(entry.cycles, timer.lastCycle + Math.max(1, k) * timer.divider);
	};

	return {
		keep: kept => {
			for (const timer of kept) {
				timers.set(timer.count, timer as unknown as ITimerInside);
			}
			// A count already in the list is marked where it is.
			for (let entry = processor.nextClockEvent; entry; entry = entry.next) {
				entry.timer = timers.get(entry.callback);
			}
		},
		tick: () => {
			const head = processor.nextClockEvent;
			if (head && head.cycles <= cpu.cycles) {
				const timer = head.timer;
				const at = timer === undefined ? undefined : countInPlace(timer);
				if (at !== undefined) {
					// The same event, put back where avr8js's count would put a new one.
					processor.nextClockEvent = head.next;
					insert(head, at);
				} else {
					changes++;
					head.callback();
					processor.nextClockEvent = head.next;
					if (processor.clockEventPool.length < POOL) {
						processor.clockEventPool.push(head);
					}
				}
			}
			const { nextInterrupt } = cpu;
			if (cpu.interruptsEnabled && nextInterrupt >= 0) {
				changes++;
				const interrupt = processor.pendingInterrupts[nextInterrupt]!;
				avrInterrupt(cpu, interrupt.address);
				if (!interrupt.constant) {
					cpu.clearInterrupt(interrupt);
				}
				// An interrupt that does more when it is taken, as the watchdog's that clears WDIE (D212).
				interrupt.taken?.();
			}
		},
		get changes() {
			return changes;
		},
		changed: () => {
			changes++;
		},
		quietUntil: () => {
			let quiet = Infinity;
			for (let entry = processor.nextClockEvent; entry; entry = entry.next) {
				// The list is in the order of its cycles: no event after one at or past the quiet cycle comes sooner.
				if (entry.cycles >= quiet) {
					break;
				}
				quiet = Math.min(quiet, quietFrom(entry));
			}
			return quiet;
		},
		pass: (boundary, from, to) => {
			// The end at which the last event was taken: a step takes one, so the next is taken at a later end.
			let last = from;
			for (let head = processor.nextClockEvent; head; head = processor.nextClockEvent) {
				const due = Math.max(head.cycles, last + 1);
				const end = boundary(due);
				if (end > to) {
					break;
				}
				if (!(end >= due)) {
					throw new Error(`The chip went over a loop to cycle ${to}, and the end of the instruction at cycle ${due} came before it, at ${end}.`);
				}
				cpu.cycles = end;
				const at = head.timer === undefined ? undefined : countInPlace(head.timer);
				if (at === undefined) {
					throw new Error(`The chip went over a loop to cycle ${to}, and the event of its list at cycle ${head.cycles} is no count in place.`);
				}
				processor.nextClockEvent = head.next;
				insert(head, at);
				last = end;
			}
			cpu.cycles = to;
		}
	};
}
