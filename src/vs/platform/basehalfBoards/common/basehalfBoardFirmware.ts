/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * A firmware file as the bytes of a program (docs/specs/board-running.md,
 * "Limits"): Intel HEX, the file a compiler for a small microcontroller
 * writes. Each line is checked by its own sum, so a file that was cut or
 * changed is refused in words and never run.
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
	if (end === 0) {
		return { problem: 'holds no program' };
	}
	const bytes = new Uint8Array(end).fill(0xff);
	for (const { at, data } of placed) {
		bytes.set(data, at);
	}
	return { bytes };
}
