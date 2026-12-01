/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// An AVR chip's EEPROM (docs/specs/board-running.md, "Its EEPROM", D212), by its data sheet, on avr8js's processor: EERE
// reads the byte at EEAR into EEDR and stops the chip four cycles; EEMPE allows EEPE for four cycles, and EEPE then erases
// and writes, erases, or writes by the EEPM bits, for the mode's time by the chip's own RC oscillator, stopping the chip two
// cycles; while EEPE is set a read, a write of EEAR, and a change of the EEPM bits do nothing; the ready interrupt is raised
// while EEPE is clear and EERIE set. avr8js's own EEPROM timed a byte erased and written as its erase and its write added,
// let EEMPE and EEPE be set by one write, and took any address.

import type { CPU } from 'avr8js';
import type { IBaseHalfBoardChipEeprom } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardChipBlocks.js';

/** avr8js's interrupt of a block, which its package does not export by name. */
type AVRInterruptConfig = Parameters<CPU['setInterruptFlag']>[0];

/** The bits of EECR. */
const EERE = 0x01, EEPE = 0x02, EEMPE = 0x04, EERIE = 0x08, EEPM0 = 0x10, EEPM1 = 0x20;
/** The cycles for which EEMPE allows EEPE, and those the chip stops for at a read and at the start of a write. */
const MASTER_CYCLES = 4, READ_HALT = 4, WRITE_HALT = 2;

/**
 * Gives a processor the EEPROM of its chip, which holds `memory` (its bytes,
 * kept by the caller through the chip's power-downs and resets), at the
 * board's `clock` in hertz.
 */
export function giveBaseHalfBoardEeprom(cpu: CPU, clock: number, eeprom: IBaseHalfBoardChipEeprom, memory: Uint8Array): void {
	const { EEARH, EEARL, EEDR, EECR } = eeprom;
	const ready: AVRInterruptConfig = { address: eeprom.vector, flagRegister: EECR, flagMask: EEPE, enableRegister: EECR, enableMask: EERIE, constant: true, inverseFlag: true };
	/** The cycle up to which EEMPE allows EEPE, and the cycle at which a write that goes on ends. */
	let masterUntil = 0;
	let busyUntil = 0;
	const cyclesOf = (seconds: number) => Math.max(1, Math.round(seconds * clock));
	const address = () => (((cpu.data[EEARH] & eeprom.high) << 8) | cpu.data[EEARL]) % eeprom.bytes;
	const busy = () => (cpu.data[EECR] & EEPE) !== 0;
	const clearMaster = () => {
		if (cpu.cycles >= masterUntil) {
			cpu.data[EECR] &= ~EEMPE;
		}
	};
	const done = () => {
		if (cpu.cycles >= busyUntil) {
			// EEPE clears, and the ready interrupt is raised while EERIE is set.
			cpu.setInterruptFlag(ready);
		}
	};
	// The address register keeps only the bits the EEPROM has, and takes nothing while a byte is written.
	cpu.writeHooks[EEARH] = value => {
		if (!busy()) {
			cpu.data[EEARH] = value & eeprom.high;
		}
		return true;
	};
	cpu.writeHooks[EEARL] = value => {
		if (!busy()) {
			cpu.data[EEARL] = value;
		}
		return true;
	};
	cpu.writeHooks[EECR] = (value, old) => {
		const writing = (old & EEPE) !== 0;
		// EEMPE allows EEPE only where it was set by an earlier write, within its four cycles.
		const allowed = (old & EEMPE) !== 0 && cpu.cycles < masterUntil;
		let next = (old & (EEPE | EEMPE)) | (value & EERIE) | (writing ? old & (EEPM0 | EEPM1) : value & (EEPM0 | EEPM1));
		if (value & EEMPE && !(old & EEMPE)) {
			next |= EEMPE;
			masterUntil = cpu.cycles + MASTER_CYCLES;
			cpu.addClockEvent(clearMaster, MASTER_CYCLES);
		}
		cpu.data[EECR] = next;
		cpu.updateInterruptEnable(ready, next);
		if (value & EERE && !writing) {
			cpu.data[EEDR] = memory[address()];
			cpu.cycles += READ_HALT;
			return true;
		}
		if (value & EEPE && allowed && !writing) {
			const mode = next & (EEPM0 | EEPM1);
			const at = address();
			const seconds = mode === 0 ? eeprom.seconds.both : mode === EEPM0 ? eeprom.seconds.erase : mode === EEPM1 ? eeprom.seconds.write : undefined;
			if (seconds === undefined) {
				// The fourth mode is reserved: it does nothing.
				return true;
			}
			// A write alone clears bits and sets none; an erase leaves 0xFF.
			memory[at] = mode === 0 ? cpu.data[EEDR] : mode === EEPM0 ? 0xff : memory[at] & cpu.data[EEDR];
			cpu.data[EECR] = next | EEPE;
			cpu.clearInterrupt(ready, false);
			const cycles = cyclesOf(seconds);
			busyUntil = cpu.cycles + cycles;
			cpu.addClockEvent(done, cycles);
			cpu.cycles += WRITE_HALT;
		}
		return true;
	};
}
