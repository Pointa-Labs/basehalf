/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// An AVR chip's watchdog (docs/specs/board-running.md, "Its watchdog", D212), by its data sheet, on avr8js's processor: a
// count of its own oscillator's cycles, at that oscillator's typical frequency, from when it starts and from each WDR, to
// the time-out its WDP bits choose, 2K to 1024K cycles; at the time-out an interrupt, a reset, or an interrupt and then a
// reset, by WDE and WDIE; WDE set at any time and cleared, and WDP changed, only within four cycles of a write that sets
// WDCE and WDE; and WDE held set while MCUSR's WDRF is. avr8js's own watchdog counted 128 kHz, could not set WDE without the
// timed sequence, and reset the chip by clearing its processor's list of clock events, which stops its timers: here a reset
// is the chip's to make, which starts it again from its reset.

import type { CPU } from 'avr8js';
import { BASEHALF_BOARD_MCUSR, type IBaseHalfBoardChipWatchdog } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardChipBlocks.js';

/** avr8js's interrupt of a block, which its package does not export by name. */
type AVRInterruptConfig = Parameters<CPU['setInterruptFlag']>[0];

/** The bits of WDTCSR (the ATtiny85's WDTCR). */
const WDIF = 0x80, WDIE = 0x40, WDP3 = 0x20, WDCE = 0x10, WDE = 0x08, WDP = 0x27;
/** The cycles for which WDCE allows a change, and the oscillator's cycles of the shortest time-out. */
const CHANGE_CYCLES = 4, SHORTEST = 2048;
/** The highest setting of WDP: the data sheets reserve those above it, which are taken as it. */
const LONGEST = 9;

/** An interrupt that says when it is taken, which the steps of the processor tell (boardClock.ts). */
type IBaseHalfBoardTakenInterrupt = AVRInterruptConfig & { taken?(): void };

/**
 * Gives a processor the watchdog of its chip at the board's `clock` in
 * hertz. `reset` is called when the watchdog resets the chip: the chip stops
 * at that instruction, and is started again from its reset.
 */
export function giveBaseHalfBoardWatchdog(cpu: CPU, clock: number, watchdog: IBaseHalfBoardChipWatchdog, reset: () => void): void {
	const { control, MCUSR } = watchdog;
	/** WDE as it acts: its bit, or WDRF, which holds it set. */
	const enabled = () => (cpu.data[control] & WDE) !== 0 || (cpu.data[MCUSR] & BASEHALF_BOARD_MCUSR.WDRF) !== 0;
	const running = () => enabled() || (cpu.data[control] & WDIE) !== 0;
	const timeOut = () => {
		const setting = Math.min(LONGEST, ((cpu.data[control] & WDP3) >> 2) | (cpu.data[control] & 0x07));
		return Math.max(1, Math.round((SHORTEST << setting) * clock / watchdog.hertz));
	};
	const interrupt: IBaseHalfBoardTakenInterrupt = {
		address: watchdog.vector, flagRegister: control, flagMask: WDIF, enableRegister: control, enableMask: WDIE,
		// In its interrupt and reset mode, the ATmega328P's and the ATmega2560's clear WDIE when the interrupt is taken.
		taken: () => {
			if (watchdog.clearsEnable === 'taken' && enabled()) {
				cpu.data[control] &= ~WDIE;
			}
		}
	};
	/** The cycle its count started at, the cycle its time-out is looked at next, and the cycle up to which WDCE allows a change. */
	let startedAt = 0;
	let scheduled: number | undefined;
	let changeUntil = 0;
	let gone = false;

	const look = () => {
		scheduled = undefined;
		if (gone || !running()) {
			return;
		}
		const due = startedAt + timeOut();
		if (cpu.cycles < due) {
			schedule(due);
			return;
		}
		if (enabled() && (!(cpu.data[control] & WDIE) || cpu.data[control] & WDIF)) {
			// A reset: in its reset mode, and in its interrupt and reset mode where the last interrupt was not taken.
			gone = true;
			reset();
			return;
		}
		cpu.setInterruptFlag(interrupt);
		// The ATtiny85 clears WDIE at the time-out itself, in its interrupt and reset mode.
		if (watchdog.clearsEnable === 'time-out' && enabled()) {
			cpu.data[control] &= ~WDIE;
		}
		startedAt = due;
		schedule(startedAt + timeOut());
	};
	/** Looks at the time-out at a cycle, sooner than a look already set, which looks again later where it is early. */
	const schedule = (due: number) => {
		if (scheduled !== undefined && scheduled <= due) {
			return;
		}
		if (scheduled !== undefined) {
			cpu.clearClockEvent(look);
		}
		scheduled = due;
		cpu.addClockEvent(look, due - cpu.cycles);
	};
	const clearChange = () => {
		if (cpu.cycles >= changeUntil) {
			cpu.data[control] &= ~WDCE;
		}
	};

	cpu.readHooks[control] = () => cpu.data[control] | (cpu.data[MCUSR] & BASEHALF_BOARD_MCUSR.WDRF ? WDE : 0);
	cpu.writeHooks[control] = (value, old) => {
		const was = running();
		let next = old;
		// WDIF is cleared by writing a one to it.
		if (value & WDIF) {
			next &= ~WDIF;
			cpu.clearInterrupt(interrupt, false);
		}
		next = (next & ~WDIE) | (value & WDIE);
		if (value & WDCE && value & WDE) {
			// The first write of the timed sequence: WDCE for four cycles, and WDE, which may be set at any time.
			next |= WDCE | WDE;
			changeUntil = cpu.cycles + CHANGE_CYCLES;
			cpu.addClockEvent(clearChange, CHANGE_CYCLES);
		} else if (cpu.cycles < changeUntil) {
			// The second: WDE and WDP as written, and WDCE cleared.
			next = (next & ~(WDE | WDP | WDCE)) | (value & (WDE | WDP));
			changeUntil = 0;
		} else {
			next |= value & WDE;
		}
		cpu.data[control] = next;
		cpu.updateInterruptEnable(interrupt, next);
		if (running()) {
			if (!was) {
				startedAt = cpu.cycles;
			}
			schedule(startedAt + timeOut());
		}
		return true;
	};
	// MCUSR's flags are cleared by writing a zero to them; clearing WDRF lets WDE be cleared.
	cpu.writeHooks[MCUSR] = (value, old) => {
		cpu.data[MCUSR] = old & value & watchdog.flags;
		return true;
	};
	cpu.onWatchdogReset = () => {
		if (running()) {
			startedAt = cpu.cycles;
		}
	};
	// A chip that starts with WDRF set has its watchdog on from its start, at its shortest time-out.
	if (running()) {
		schedule(timeOut());
	}
}
