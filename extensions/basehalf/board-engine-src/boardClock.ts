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
	/** A step of the processor after an instruction, as avr8js's `tick`: the first event of the list, if it is due, and then an interrupt. */
	tick(): void;
}

/** Whether a compare of the timer lies from `low` to `high`, both counted. */
function meets(timer: ITimerInside, low: number, high: number): boolean {
	return (low <= timer.ocrA && timer.ocrA <= high) || (low <= timer.ocrB && timer.ocrB <= high) || (timer.hasOCRC && low <= timer.ocrC && timer.ocrC <= high);
}

/** Takes a processor's steps into steps that make its timers' counts in place. */
export function keepBaseHalfBoardTimerCounts(cpu: CPU): IBaseHalfBoardClock {
	const processor = cpu as unknown as IProcessor;
	const timers = new Map<() => void, ITimerInside>();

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
		const at = cpu.cycles + Math.max(1, cycles);
		const entry: IEntry = processor.clockEventPool.pop() ?? { cycles: at, callback, next: null, timer: undefined };
		entry.callback = callback;
		entry.timer = timers.get(callback);
		insert(entry, at);
		return callback;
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
					head.callback();
					processor.nextClockEvent = head.next;
					if (processor.clockEventPool.length < POOL) {
						processor.clockEventPool.push(head);
					}
				}
			}
			const { nextInterrupt } = cpu;
			if (cpu.interruptsEnabled && nextInterrupt >= 0) {
				const interrupt = processor.pendingInterrupts[nextInterrupt]!;
				avrInterrupt(cpu, interrupt.address);
				if (!interrupt.constant) {
					cpu.clearInterrupt(interrupt);
				}
				// An interrupt that does more when it is taken, as the watchdog's that clears WDIE (D212).
				interrupt.taken?.();
			}
		}
	};
}
