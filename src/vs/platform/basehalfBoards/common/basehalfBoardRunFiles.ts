/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardModel } from './basehalfBoardCircuit.js';
import { IBaseHalfBoard } from './basehalfBoardFormat.js';
import { BASEHALF_BOARD_LOGIC_RECIPE, IBaseHalfBoardNetlist, readBaseHalfBoardNetlist } from './basehalfBoardLogic.js';

/**
 * The files a run takes beside the board file, and the words for a run that
 * cannot begin with them (docs/specs/board-running.md, "Logic of one's own"
 * and "A run in the board view"). The command and the window's worker both
 * read a board's netlists here, so that each says of the same file the same
 * words.
 */

/** A board with neither a microcontroller nor logic. */
export const BASEHALF_BOARD_NOTHING_TO_RUN = 'The board has nothing to run: no part has a "model" that is a microcontroller or logic.';

/** A netlist file as it was read: its text, or for one that was not read why, with nothing for a file that is not there. */
export type BaseHalfBoardNetlistFile = { readonly text: string } | { readonly text?: undefined; readonly why?: string };

/** The netlist of each logic part of a board, by the part's name, or why the board cannot be run with its netlists. */
export type BaseHalfBoardNetlistsReading =
	| { readonly netlists: ReadonlyMap<string, IBaseHalfBoardNetlist>; readonly problem?: undefined }
	| { readonly netlists?: undefined; readonly problem: string };

/** The netlist files a board's logic parts name, each once, as the board file writes them: paths from the board file's folder. */
export function baseHalfBoardNetlistFiles(board: IBaseHalfBoard): string[] {
	return [...new Set(board.parts.flatMap(part => part.model?.is === 'logic' ? [part.model.netlist] : []))];
}

/**
 * Reads the netlist of each logic part, in the order of the file, from what
 * `file` gives for the path a part names. The first that cannot be run is
 * said in words: a file that is not there or was not read, with the
 * commands that write one; a file that is no netlist or holds what is not
 * run, in the words of the reader; and a part that names a pin its module
 * has not, with the ports the module has.
 */
export function readBaseHalfBoardNetlists(board: IBaseHalfBoard, file: (netlist: string) => BaseHalfBoardNetlistFile): BaseHalfBoardNetlistsReading {
	const netlists = new Map<string, IBaseHalfBoardNetlist>();
	// Two parts that name one file and one module are the same gates, read once.
	const read = new Map<string, ReturnType<typeof readBaseHalfBoardNetlist>>();
	for (const part of board.parts) {
		if (part.model?.is !== 'logic') {
			continue;
		}
		const model: Extract<BaseHalfBoardModel, { is: 'logic' }> = part.model;
		const written = file(model.netlist);
		if (written.text === undefined) {
			return { problem: `The netlist ${model.netlist} of "${part.name}" cannot be read: ${written.why ?? 'there is no such file'}. BaseHalf has no synthesizer; write the netlist with: ${BASEHALF_BOARD_LOGIC_RECIPE}` };
		}
		const key = `${model.top ?? ''}\n${model.netlist}`;
		const reading = read.get(key) ?? readBaseHalfBoardNetlist(written.text, model.top);
		read.set(key, reading);
		if (!reading.netlist) {
			return { problem: `The netlist ${model.netlist} of "${part.name}" ${reading.problem}` };
		}
		// A pin the part names is a port of the logic, or its supply.
		const ports = new Set([...reading.netlist.inputs, ...reading.netlist.outputs].map(port => port.name));
		const strange = [...part.pins.keys()].filter(pin => pin !== 'VCC' && pin !== 'GND' && !ports.has(pin));
		if (strange.length > 0) {
			return { problem: `"${part.name}" names the ${strange.length === 1 ? 'pin' : 'pins'} ${strange.map(pin => `"${pin}"`).join(', ')}, and the module "${reading.netlist.name}" of ${model.netlist} has no such port. Its ports are ${[...ports].map(port => `"${port}"`).join(', ')}; bit i of a port "name" of several bits is the pin "name_i".` };
		}
		netlists.set(part.name, reading.netlist);
	}
	return { netlists };
}
