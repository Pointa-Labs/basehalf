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
 * - Its start-up time from a reset by the low fuse, for a crystal (CKSEL
 *   1000 to 1111): the oscillator's start-up and 14 cycles of its clock,
 *   and the time-out the watchdog's oscillator counts, at its typical figure
 *   at 5 V (Atmel-42735B Tables 13-4, p. 52, and 13-2, p. 50, and section
 *   13.2.2, p. 50). The ATmega2560 takes the ATmega328P's table, which was
 *   not read for it; the ATtiny85's is not run.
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

/** The oscillator's start-up in cycles of its clock, and the time-out in seconds, of each CKSEL0 and SUT1:0 of a crystal: Table 13-4. */
const CRYSTAL: readonly (readonly [number, number])[] = [
	[258, 0.0041], [258, 0.065], [1024, 0], [1024, 0.0041],
	[1024, 0.065], [16384, 0], [16384, 0.0041], [16384, 0.065]
];

/**
 * The time from a reset's release to the chip's first instruction, in
 * seconds, by its low fuse at its clock: nothing where the file gives no low
 * fuse, or where the run does not run the start-up of the clock source it
 * chooses, and the chip starts at once, as before D245.
 */
export function baseHalfBoardStartUp(chip: BaseHalfBoardChipKind, fuses: IBaseHalfBoardFuses | undefined, clock: number): number | undefined {
	const low = fuses?.low;
	if (low === undefined || (chip !== 'atmega328p' && chip !== 'atmega2560') || (low & 0x08) === 0) {
		return undefined;
	}
	const [cycles, timeOut] = CRYSTAL[((low & 1) << 2) | ((low >> 4) & 3)];
	return (cycles + 14) / clock + timeOut;
}
