/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardChipKind, IBaseHalfBoardFuses } from './basehalfBoardCircuit.js';

/**
 * An AVR chip's brown-out detector and its start-up time from a reset, as
 * its fuses choose them (docs/specs/board-running.md, "Its brown-out
 * detector", D245). The figures are the data sheets' typical ones:
 *
 * - The levels of BODLEVEL, bits 2 to 0 of the extended fuse of the
 *   ATmega328P and the ATmega2560 and of the high fuse of the ATtiny85: 111
 *   off, 110 1.8 V, 101 2.7 V, 100 4.3 V, the rest reserved (Atmel-42735B,
 *   the ATmega328/P, Table 32-8, pp. 370-371; Atmel 2586Q, the ATtiny85,
 *   Table 21-7, p. 166; Microchip DS40002211A, the ATmega2560, Table 31-6,
 *   p. 361), each from its fuse's table (Atmel-42735B Table 31-5, p. 348;
 *   2586Q Table 20-4, p. 148; DS40002211A Table 30-3, p. 326).
 * - Its hysteresis, 50 mV: it resets the chip once its supply falls below
 *   the level less half of it, and lets it go once it rises above the level
 *   and half of it (Atmel-42735B Table 32-7, p. 370, and section 15.5,
 *   p. 74; 2586Q Table 21-4, p. 165; DS40002211A Table 31-3, p. 360).
 * - Its start-up time from a reset by the low fuse: the start-up of the
 *   clock source its CKSEL, bits 3 to 0, chooses, in cycles of the
 *   oscillator, and the delay its SUT, bits 5 and 4, chooses, 14 cycles and
 *   the time-out the watchdog's oscillator counts, 0, 512, or 8K of its
 *   cycles (Atmel-42735B section 13.2.2, p. 50). The ATmega328P's tables:
 *   the clock sources, Table 13-1, p. 49; the time-out, 0, 4.1, and 65 ms
 *   at 5 V, Table 13-2, p. 50; the low power crystal, Table 13-4, p. 52;
 *   the full swing crystal, Table 13-6, p. 53; the low frequency crystal,
 *   Tables 13-9 and 13-10, p. 54; the calibrated internal RC, Table 13-12,
 *   p. 55; the 128 kHz internal, Table 13-14, p. 56; the external clock,
 *   Table 13-16, pp. 56-57. The ATmega2560's are the same (DS40002211A
 *   Tables 10-1, p. 40; 10-2, p. 41; 10-4, p. 42; 10-6, p. 43; 10-8, p. 44;
 *   10-10, p. 45; 10-12 and 10-14, p. 46). Where a table prints 4 ms and
 *   64 ms for the same 512 and 8K cycles, the time-out table's 4.1 and 65 ms
 *   are taken. The ATtiny85's (2586Q): its clock sources, Table 6-1, p. 25;
 *   its time-out, 4 and 64 ms, Table 6-2, p. 25; the external clock, Table
 *   6-3, p. 26; the calibrated internal RC, Table 6-7, p. 28; the 128 kHz
 *   internal, Table 6-9, p. 28; the low-frequency crystal, Table 6-10,
 *   p. 29; the crystal, Table 6-13, p. 30. Its PLL and its ATtiny15 mode
 *   are not run. CKDIV8, bit 7, programmed divides the oscillator by 8 for
 *   the chip's clock (Atmel-42735B section 13.12.2, p. 60), so the
 *   oscillator's cycles are at eight times its `clock` then.
 */

/** A brown-out detector's level, and its levels of reset and of release by its hysteresis, in volts. */
export interface IBaseHalfBoardBrownOut {
	readonly level: number;
	readonly falls: number;
	readonly rises: number;
}

/** The brown-out detector's hysteresis, in volts: VHYST, typical. */
export const BASEHALF_BOARD_BROWN_OUT_HYSTERESIS = 0.05;

/** The levels of BODLEVEL's codes, typical, in volts; a code not here is reserved, and 7 is the detector off. */
const LEVELS: Readonly<Record<number, number>> = { 6: 1.8, 5: 2.7, 4: 4.3 };

/** The fuse that holds a chip's BODLEVEL in its bits 2 to 0. */
function brownOutFuse(chip: BaseHalfBoardChipKind): 'high' | 'extended' | undefined {
	return chip === 'attiny85' ? 'high' : chip === 'atmega328p' || chip === 'atmega2560' ? 'extended' : undefined;
}

/** The fuse whose BODLEVEL its data sheet reserves, with the code as three bits; nothing where it is one of the four it gives. */
export function baseHalfBoardBrownOutReserved(chip: BaseHalfBoardChipKind, fuses: IBaseHalfBoardFuses): { readonly fuse: 'high' | 'extended'; readonly code: string } | undefined {
	const fuse = brownOutFuse(chip);
	const byte = fuse && fuses[fuse];
	if (fuse === undefined || byte === undefined) {
		return undefined;
	}
	const code = byte & 7;
	return code === 7 || LEVELS[code] !== undefined ? undefined : { fuse, code: code.toString(2).padStart(3, '0') };
}

/**
 * The brown-out detector its fuses set, or nothing where they set it off:
 * a fuse that the file does not give is as the chip comes, unprogrammed, its
 * BODLEVEL 111, the detector off.
 */
export function baseHalfBoardBrownOut(chip: BaseHalfBoardChipKind, fuses: IBaseHalfBoardFuses | undefined): IBaseHalfBoardBrownOut | undefined {
	const fuse = brownOutFuse(chip);
	const byte = fuse && fuses?.[fuse];
	const level = byte === undefined ? undefined : LEVELS[byte & 7];
	const half = BASEHALF_BOARD_BROWN_OUT_HYSTERESIS / 2;
	return level === undefined ? undefined : { level, falls: Math.round((level - half) * 1e9) / 1e9, rises: Math.round((level + half) * 1e9) / 1e9 };
}

/** A crystal's start-up, in cycles of the oscillator, and its time-out, as 0, 512, or 8K cycles of the watchdog's, by CKSEL0 and SUT1:0. */
const CRYSTAL: readonly (readonly [number, number])[] = [
	[258, 1], [258, 2], [1024, 0], [1024, 1],
	[1024, 2], [16384, 0], [16384, 1], [16384, 2]
];

/** The time-outs of 0, 512, and 8K cycles of the watchdog's oscillator, typical, in seconds: an ATmega's at 5 V, and an ATtiny85's. */
const TIME_OUTS = { atmega: [0, 0.0041, 0.065], attiny85: [0, 0.004, 0.064] } as const;

/**
 * The start-up its low fuse chooses: the cycles of the oscillator from a
 * reset's release, 14 of them included where its table adds them, and its
 * time-out by 0, 1, or 2, for 0, 512, and 8K cycles of the watchdog's
 * oscillator; what is reserved, in words, where the data sheet reserves it;
 * nothing where the run does not run that clock source's start-up.
 */
function startUpOf(chip: BaseHalfBoardChipKind, low: number): { readonly cycles: number; readonly timeOut: number } | string | undefined {
	const cksel = low & 0x0F, sut = (low >> 4) & 3, high = low & 1;
	const ckselText = cksel.toString(2).padStart(4, '0');
	if (chip === 'atmega328p' || chip === 'atmega2560') {
		if (cksel >= 6) {
			// A low power crystal, 1000 to 1111, or a full swing crystal, 0110 and 0111: one table.
			const [cycles, timeOut] = CRYSTAL[(high << 2) | sut];
			return { cycles: cycles + 14, timeOut };
		}
		if (cksel === 1) {
			return `CKSEL, bits 3 to 0 of the low fuse, is ${ckselText}`;
		}
		if (sut === 3) {
			return `SUT, bits 5 and 4 of the low fuse, is 11 beside CKSEL ${ckselText}`;
		}
		// A low frequency crystal, 0100 and 0101, starts in 1K or 32K cycles by CKSEL0; the calibrated internal RC, 0010, the
		// 128 kHz internal, 0011, and an external clock, 0000, in 6.
		return { cycles: (cksel >= 4 ? (high ? 32768 : 1024) : 6) + 14, timeOut: sut };
	}
	if (chip !== 'attiny85') {
		return undefined;
	}
	if (cksel >= 8) {
		const [cycles, timeOut] = CRYSTAL[(high << 2) | sut];
		return { cycles: cycles + 14, timeOut };
	}
	if (cksel === 5 || cksel === 7) {
		return `CKSEL, bits 3 to 0 of the low fuse, is ${ckselText}`;
	}
	if (cksel === 1 || cksel === 3) {
		// Its PLL and its ATtiny15 mode, which the run does not hold.
		return undefined;
	}
	if (sut === 3) {
		return `SUT, bits 5 and 4 of the low fuse, is 11 beside CKSEL ${ckselText}`;
	}
	if (cksel === 6) {
		// A low-frequency crystal: 1K cycles and 4 or 64 ms, or 32K and 64 ms, with no 14 cycles of its own.
		return sut === 2 ? { cycles: 32768, timeOut: 2 } : { cycles: 1024, timeOut: sut + 1 };
	}
	// An external clock, 0000, the calibrated internal RC, 0010, and the 128 kHz internal, 0100: 6 cycles and 14.
	return { cycles: 6 + 14, timeOut: sut };
}

/** What of a chip's low fuse its data sheet reserves, in words; nothing where it reserves nothing of it. */
export function baseHalfBoardStartUpReserved(chip: BaseHalfBoardChipKind, fuses: IBaseHalfBoardFuses): string | undefined {
	const found = fuses.low === undefined ? undefined : startUpOf(chip, fuses.low);
	return typeof found === 'string' ? found : undefined;
}

/**
 * The time from a reset's release to the chip's first instruction, in
 * seconds, by its low fuse at its clock: nothing where the file gives no low
 * fuse, or where the run does not run the start-up of the clock source it
 * chooses, and the chip starts at once, as before D245. The oscillator runs
 * at its `clock`, or at eight times it where CKDIV8 is programmed.
 */
export function baseHalfBoardStartUp(chip: BaseHalfBoardChipKind, fuses: IBaseHalfBoardFuses | undefined, clock: number): number | undefined {
	const low = fuses?.low;
	const found = low === undefined ? undefined : startUpOf(chip, low);
	if (found === undefined || typeof found === 'string') {
		return undefined;
	}
	const oscillator = clock * ((low! & 0x80) === 0 ? 8 : 1);
	return found.cycles / oscillator + (chip === 'attiny85' ? TIME_OUTS.attiny85 : TIME_OUTS.atmega)[found.timeOut];
}
