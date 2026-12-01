/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { IBaseHalfWorldSharedFiles } from '../../basehalfWorlds/common/basehalfWorldShared.js';
import { BaseHalfBoardChipKind } from './basehalfBoardCircuit.js';
import { baseHalfBoardCircuitOf } from './basehalfBoardCircuitOf.js';
import { baseHalfBoardCopperAt } from './basehalfBoardCopperAt.js';
import { BaseHalfBoardFootprintLibrary, IBaseHalfBoard } from './basehalfBoardFormat.js';
import { baseHalfBoardElectricalOf } from './basehalfBoardRatings.js';
import { readBaseHalfBoard } from './basehalfBoardReader.js';
import { BaseHalfBoardNetlistFile, readBaseHalfBoardNetlists } from './basehalfBoardRunFiles.js';
import { IBaseHalfWorldRunBoard } from './basehalfWorldRun.js';

/**
 * What a run of a world reads of each board it holds, and the words of what
 * is wrong with one (docs/specs/world-running.md, "The command for agents"
 * and "A run in the world view"). The command and the window's worker both
 * read a board of a world here, each from the texts of its files, so that
 * each says the same words of the same file.
 */

/**
 * A board of a world as it was read for a run: the board, with its
 * microcontroller and the firmware file its model names, or the one the
 * request gives it in its place (`given`), or why it cannot run.
 */
export type BaseHalfWorldRunBoardReading =
	| { readonly board: IBaseHalfBoard; readonly chip: { readonly part: string; readonly firmware: string; readonly given?: boolean; readonly kind: BaseHalfBoardChipKind; readonly eeprom?: string } | undefined; readonly problem?: undefined }
	| { readonly board?: undefined; readonly chip?: undefined; readonly problem: string };

/**
 * Reads the board file of an object of a world for its run, with the files
 * it shares sizes with. An error of the file, an error of its figures, and a
 * microcontroller that names no firmware are said in words. `file` is the
 * path of the board file as the world names it. `firmware` is another
 * firmware the request gives the board, which its microcontroller runs in
 * place of its own (docs/specs/world-running.md, "The command for agents",
 * D187): a board without a microcontroller is refused it in words.
 */
export function readBaseHalfWorldRunBoard(object: string, file: string, text: string, footprints: BaseHalfBoardFootprintLibrary, shared: IBaseHalfWorldSharedFiles | undefined, firmware?: string): BaseHalfWorldRunBoardReading {
	const named = `The board file ${file} of "${object}"`;
	const read = readBaseHalfBoard(text, footprints, shared);
	if (!read.board) {
		const first = read.errors[0];
		return { problem: `${named} has an error on line ${first?.line ?? 1}: ${first?.message ?? 'it is no board'}` };
	}
	const figures = baseHalfBoardElectricalOf(read.board);
	if (figures.errors) {
		return { problem: `${named} has an error on line ${figures.errors[0].line}: ${figures.errors[0].message}` };
	}
	const chip = read.board.parts.find(part => part.model?.is === 'chip');
	// The kind of its chip, by which its firmware is read: Intel HEX for an AVR chip, a UF2 file or a binary image for an RP2040 (D208).
	const kind = chip?.model?.is === 'chip' ? chip.model.chip : 'atmega328p';
	// The file its EEPROM is written from, from the board's folder, whatever firmware it runs (D212).
	const eeprom = chip?.model?.is === 'chip' && chip.model.eeprom !== undefined ? { eeprom: chip.model.eeprom } : {};
	if (firmware !== undefined) {
		return chip
			? { board: read.board, chip: { part: chip.name, firmware, given: true, kind, ...eeprom } }
			: { problem: `"firmware" gives "${object}" the firmware ${firmware}, and its board ${file} has no microcontroller to run it.` };
	}
	const own = chip?.model?.is === 'chip' ? chip.model.firmware : undefined;
	if (chip && own === undefined) {
		return { problem: `No firmware is named for "${object}.${chip.name}": give "firmware" in the model of "${chip.name}" in ${file}.` };
	}
	return { board: read.board, chip: chip && own !== undefined ? { part: chip.name, firmware: own, kind, ...eeprom } : undefined };
}

/**
 * A board of a world as its run takes it, with the program of its
 * microcontroller and the netlist files of its logic as they were read. A
 * netlist that cannot be run is said in the command's words, after the
 * object's name.
 */
export function baseHalfWorldRunBoardOf(object: string, board: IBaseHalfBoard, firmware: Uint8Array | undefined, netlist: (path: string) => BaseHalfBoardNetlistFile, eeprom?: Uint8Array): { readonly board: IBaseHalfWorldRunBoard; readonly problem?: undefined } | { readonly board?: undefined; readonly problem: string } {
	const netlists = readBaseHalfBoardNetlists(board, netlist);
	if (!netlists.netlists) {
		return { problem: `"${object}": ${netlists.problem}` };
	}
	// The copper of its nets without pours is held to their currents; a world builds no board's copper, so a net with a pour is not measured (D191).
	return { board: { object, circuit: baseHalfBoardCircuitOf(board), firmware, netlists: netlists.netlists, copper: baseHalfBoardCopperAt(board, undefined), ...eeprom ? { eeprom } : {} } };
}
