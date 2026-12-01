/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BASEHALF_BOARD_CHIP_DESCRIPTIONS } from './basehalfBoardChipBlocks.js';
import { BASEHALF_BOARD_FLASH_MOST, BaseHalfBoardChipKind } from './basehalfBoardCircuit.js';

/**
 * A firmware file as the bytes of a program (docs/specs/board-running.md,
 * "Limits"): Intel HEX, the file a compiler for a small microcontroller
 * writes. Each line is checked by its own sum, so a file that was cut or
 * changed is refused in words and never run. An RP2040's is what its flash
 * holds, from its start: a UF2 file or a binary image, as the Arduino core for
 * the RP2040 writes them (D208).
 */

export type BaseHalfBoardFirmware =
	| { readonly bytes: Uint8Array; readonly problem?: undefined }
	| { readonly bytes?: undefined; readonly problem: string };

/** The largest program a firmware file may hold here, in bytes: more than the largest chip that is run has. */
export const BASEHALF_BOARD_FIRMWARE_MOST = 1 << 20;

/**
 * Reads the text of an Intel HEX file. The bytes are placed at the addresses
 * the file gives, from 0; what the file does not give is 0xff, as an erased
 * chip has it.
 */
export function readBaseHalfBoardFirmware(text: string): BaseHalfBoardFirmware {
	const read = readIntelHex(text);
	return read.bytes && read.bytes.length === 0 ? { problem: 'holds no program' } : read;
}

/**
 * Reads what an AVR chip's EEPROM holds from its file (D212): Intel HEX, as
 * the Arduino command line writes `<sketch>.ino.eep` beside the firmware, its
 * addresses the EEPROM's own. A file without a byte, as the command line
 * writes for a sketch without `EEMEM` data, leaves it erased; a byte beyond
 * the chip's EEPROM is refused.
 */
export function readBaseHalfBoardEeprom(content: Uint8Array, kind: BaseHalfBoardChipKind): BaseHalfBoardFirmware {
	const bytes = BASEHALF_BOARD_CHIP_DESCRIPTIONS[kind].eeprom?.bytes;
	if (bytes === undefined) {
		return { problem: `is for an EEPROM, and an ${kind} has none` };
	}
	const read = readIntelHex(asciiOf(content));
	if (read.bytes && read.bytes.length > bytes) {
		return { problem: `places bytes up to the address ${read.bytes.length - 1}, beyond the ${bytes} bytes of an ${kind}'s EEPROM` };
	}
	return read;
}

/** Reads an Intel HEX file's bytes from address 0, none where it gives none. */
function readIntelHex(text: string): BaseHalfBoardFirmware {
	const placed: { readonly at: number; readonly data: number[] }[] = [];
	let base = 0;
	let end = 0;
	let ended = false;
	const lines = text.split(/\r?\n/);
	for (let index = 0; index < lines.length; index++) {
		const line = lines[index].trim();
		if (line === '') {
			continue;
		}
		const where = `line ${index + 1}`;
		if (ended) {
			return { problem: `has text after its last record, on ${where}` };
		}
		if (!/^:([0-9a-fA-F]{2}){5,}$/.test(line)) {
			return { problem: `is no Intel HEX file: ${where} is not a record` };
		}
		const numbers: number[] = [];
		for (let at = 1; at < line.length; at += 2) {
			numbers.push(parseInt(line.slice(at, at + 2), 16));
		}
		const count = numbers[0];
		if (numbers.length !== count + 5) {
			return { problem: `is cut or changed: the record on ${where} says ${count} bytes and holds ${numbers.length - 5}` };
		}
		if (numbers.reduce((sum, value) => (sum + value) & 0xff, 0) !== 0) {
			return { problem: `is cut or changed: the sum of the record on ${where} is wrong` };
		}
		const address = (numbers[1] << 8) | numbers[2];
		const data = numbers.slice(4, 4 + count);
		switch (numbers[3]) {
			case 0: {
				const at = base + address;
				if (at + count > BASEHALF_BOARD_FIRMWARE_MOST) {
					return { problem: `places bytes beyond ${BASEHALF_BOARD_FIRMWARE_MOST}, on ${where}` };
				}
				placed.push({ at, data });
				end = Math.max(end, at + count);
				break;
			}
			case 1:
				ended = true;
				break;
			case 2:
				base = ((data[0] << 8) | data[1]) << 4;
				break;
			case 4:
				base = ((data[0] << 8) | data[1]) * 65536;
				break;
			case 3:
			case 5:
				// Where the program starts: a chip that is run starts at its own reset.
				break;
			default:
				return { problem: `has a record of a kind that is not known, ${numbers[3]}, on ${where}` };
		}
	}
	if (!ended) {
		return { problem: 'is cut: it has no last record' };
	}
	const bytes = new Uint8Array(end).fill(0xff);
	for (const { at, data } of placed) {
		bytes.set(data, at);
	}
	return { bytes };
}

/** The UF2 format's block: its magic numbers at its start and its end, its flag that says it names its family, and its size. */
const UF2_BLOCK = 512;
const UF2_MAGIC_START0 = 0x0a324655;
const UF2_MAGIC_START1 = 0x9e5d5157;
const UF2_MAGIC_END = 0x0ab16f30;
const UF2_NOT_MAIN_FLASH = 0x00000001;
const UF2_FAMILY_PRESENT = 0x00002000;
/** The bytes a block carries at most. */
const UF2_PAYLOAD_MOST = 476;
/** The RP2040's family in the UF2 format, and the start of its flash in its memory map (R section 2.6.3). */
const RP2040_FAMILY = 0xe48bff56;
const RP2040_FLASH = 0x10000000;

/**
 * Reads a UF2 file for the RP2040 into what its flash holds from its start:
 * each block at the address of the flash it gives, 0xff where no block gives
 * one, as an erased flash has it. A block that is cut, of another family, or
 * for a place outside the flash is refused in words.
 */
export function readBaseHalfBoardUf2(content: Uint8Array): BaseHalfBoardFirmware {
	if (content.length === 0 || content.length % UF2_BLOCK !== 0) {
		return { problem: `is no UF2 file: its ${content.length} bytes are no whole number of blocks of ${UF2_BLOCK}` };
	}
	const view = new DataView(content.buffer, content.byteOffset, content.byteLength);
	const placed: { readonly at: number; readonly data: Uint8Array }[] = [];
	let end = 0;
	for (let block = 0; block * UF2_BLOCK < content.length; block++) {
		const at = block * UF2_BLOCK;
		if (view.getUint32(at, true) !== UF2_MAGIC_START0 || view.getUint32(at + 4, true) !== UF2_MAGIC_START1 || view.getUint32(at + UF2_BLOCK - 4, true) !== UF2_MAGIC_END) {
			return { problem: `is no UF2 file, or is cut or changed: its block ${block} does not begin and end with the format's magic numbers` };
		}
		const flags = view.getUint32(at + 8, true);
		if (flags & UF2_NOT_MAIN_FLASH) {
			continue;
		}
		const family = view.getUint32(at + 28, true);
		if (flags & UF2_FAMILY_PRESENT && family !== RP2040_FAMILY) {
			return { problem: `is for another family of chips: its block ${block} names the family 0x${family.toString(16).padStart(8, '0')}, and the RP2040's is 0x${RP2040_FAMILY.toString(16)}` };
		}
		const address = view.getUint32(at + 12, true);
		const size = view.getUint32(at + 16, true);
		if (size > UF2_PAYLOAD_MOST) {
			return { problem: `is cut or changed: its block ${block} says it carries ${size} bytes, more than a block holds` };
		}
		if (address < RP2040_FLASH || address + size > RP2040_FLASH + BASEHALF_BOARD_FLASH_MOST) {
			return { problem: `places bytes outside the flash: its block ${block} is for 0x${address.toString(16)}, and the RP2040's flash is read from 0x${RP2040_FLASH.toString(16)} for 16 MB` };
		}
		placed.push({ at: address - RP2040_FLASH, data: content.subarray(at + 32, at + 32 + size) });
		end = Math.max(end, address - RP2040_FLASH + size);
	}
	if (end === 0) {
		return { problem: 'holds no program for the flash' };
	}
	const bytes = new Uint8Array(end).fill(0xff);
	for (const { at, data } of placed) {
		bytes.set(data, at);
	}
	return { bytes };
}

/**
 * Reads a firmware file for a chip: for an AVR chip an Intel HEX file; for an
 * RP2040, by its name, a UF2 file, `.uf2`, or a binary image of its flash from
 * its start, `.bin` (D208), and a file of another kind is refused in words
 * that say which it takes.
 */
export function readBaseHalfBoardFirmwareFile(content: Uint8Array, name: string, kind: BaseHalfBoardChipKind): BaseHalfBoardFirmware {
	if (kind === 'rp2040') {
		if (/\.uf2$/i.test(name)) {
			return readBaseHalfBoardUf2(content);
		}
		if (/\.bin$/i.test(name)) {
			return content.length === 0 ? { problem: 'holds no program' } : content.length > BASEHALF_BOARD_FLASH_MOST ? { problem: `is ${content.length} bytes, more than the 16 MB of flash an RP2040 reads` } : { bytes: content };
		}
		return { problem: 'is no firmware of an RP2040, which takes a UF2 file (.uf2) or a binary image of its flash (.bin), as the Arduino command line writes them beside the sketch' };
	}
	if (/\.(uf2|bin)$/i.test(name)) {
		return { problem: 'is a UF2 file or a binary image, which an RP2040 runs: an AVR chip runs an Intel HEX file (.hex), as the Arduino command line writes it beside the sketch' };
	}
	return readBaseHalfBoardFirmware(asciiOf(content));
}

/** The text of a file of ASCII, as an Intel HEX file is, read in pieces so that a large one passes no limit of arguments. */
function asciiOf(content: Uint8Array): string {
	let text = '';
	for (let at = 0; at < content.length; at += 0x8000) {
		text += String.fromCharCode(...content.subarray(at, at + 0x8000));
	}
	return text;
}

/**
 * Reads a firmware file by its name alone, as the window does, whose reader
 * has held the name to its chip's kind: a UF2 file (`.uf2`), a binary image
 * (`.bin`), or else Intel HEX (D208).
 */
export function readBaseHalfBoardFirmwareNamed(content: Uint8Array, name: string): BaseHalfBoardFirmware {
	return readBaseHalfBoardFirmwareFile(content, name, /\.(uf2|bin)$/i.test(name) ? 'rp2040' : 'atmega328p');
}
