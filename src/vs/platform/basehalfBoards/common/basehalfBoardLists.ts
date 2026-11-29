/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { IBaseHalfBoard } from './basehalfBoardFormat.js';
import { roundBaseHalfBoardNumber } from './basehalfBoardGeometry.js';

/**
 * The two lists a factory takes with a board (docs/specs/boards.md, "The
 * command for agents"): the parts to buy, and where each part is put. Each
 * is a CSV file with a line for every part that is placed, in the order of
 * the board file.
 */

/** One field of a CSV line: in quotes when it holds a comma, a quote, or the end of a line. */
function field(value: string | number): string {
	const text = String(value);
	return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function csv(rows: readonly (readonly (string | number)[])[]): string {
	return rows.map(row => row.map(field).join(',')).join('\n') + '\n';
}

/** What the list of parts says for a footprint whose pads the board file gives. */
export const BASEHALF_BOARD_OWN_FOOTPRINT = 'pads in the board file';

/**
 * The list of parts to buy, `parts.csv`: each part with its value, its
 * footprint, and its maker's number. The footprint is named as a factory
 * expects it: the name the library reads, the name a footprint file gives
 * its footprint and not the file's path (D171), or what the list says of
 * pads in the board file.
 */
export function writeBaseHalfBoardPartsList(board: IBaseHalfBoard): string {
	return csv([
		['Name', 'Value', 'Footprint', 'Part'],
		// A footprint file that gives its footprint no name is named by its path, as before.
		...board.parts.filter(part => part.placed).map(part => [part.name, part.value ?? '', part.footprint.name || (part.footprintName ?? BASEHALF_BOARD_OWN_FOOTPRINT), part.part ?? ''])
	]);
}

/**
 * Where each part is put, `positions.csv`: the origin of its footprint in
 * millimetres, how far it is turned counter to the clock seen from the top,
 * in degrees from 0 up to 360, and its side.
 */
export function writeBaseHalfBoardPositionsList(board: IBaseHalfBoard): string {
	return csv([
		['Name', 'X', 'Y', 'Rotate', 'Side'],
		...board.parts.filter(part => part.placed).map(part => [
			part.name, roundBaseHalfBoardNumber(part.at[0]), roundBaseHalfBoardNumber(part.at[1]),
			roundBaseHalfBoardNumber(((part.rotate % 360) + 360) % 360) % 360, part.side
		])
	]);
}
