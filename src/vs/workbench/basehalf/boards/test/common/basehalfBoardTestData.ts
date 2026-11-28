/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { checkBaseHalfBoard } from '../../../../../platform/basehalfBoards/common/basehalfBoardCheck.js';
import { IBaseHalfBoardCopper } from '../../../../../platform/basehalfBoards/common/basehalfBoardCopper.js';
import { layOutBaseHalfBoard } from '../../../../../platform/basehalfBoards/common/basehalfBoardLayout.js';
import { readBaseHalfBoard } from '../../../../../platform/basehalfBoards/common/basehalfBoardReader.js';
import { testFootprints } from '../../../../../platform/basehalfBoards/test/common/basehalfBoardTestFootprints.js';
import { IBaseHalfBoardBuiltData } from '../../common/basehalfBoardWorkerProtocol.js';

/**
 * A board with its copper written by hand, for the tests of the window that
 * run without the engine's libraries. It is 20 by 10 mm.
 *
 * - R1 stands at [-5, 0] and R2 at [5, 0] on the top, each a chip of two
 *   pads: at x = -5.825, -4.175, 4.175, and 5.825, 0.8 wide and 0.95 high.
 * - C1 stands at [0, -3] on the bottom, so it is mirrored: its pad 1 is at
 *   [0.825, -3] and its pad 2 at [-0.825, -3].
 * - J1 stands at [0, 3] on the top: two pads with holes at x = -1.27 and
 *   1.27, 1.5 across, which go through the board.
 * - The hole H1 is at [8, 3], 1 across.
 * - The net A joins R1.2 and R2.1 by one straight trace on the top.
 * - The net B joins R1.1 and C1.1: a trace on the top down to a via at
 *   [-5.825, -2], and from it a trace on the bottom around C1's other pad.
 * - The net C names R2.2 and J1.1 and has no copper: it is not connected.
 * - J1.2 is in no net.
 */
export const TEST_BOARD_TEXT = `{
	"board": 1,
	"outline": { "rect": [20, 10] },
	"holes": [ { "name": "H1", "at": [8, 3], "diameter": 1 } ],
	"parts": [
		{ "name": "R1", "footprint": "0603", "at": [-5, 0], "value": "10k" },
		{ "name": "R2", "footprint": "0603", "at": [5, 0] },
		{ "name": "C1", "footprint": "0603", "at": [0, -3], "side": "bottom", "value": "100nF" },
		{ "name": "J1", "footprint": "pinrow2", "at": [0, 3], "pins": { "SIG": 1 } }
	],
	"nets": [
		{ "name": "A", "pins": ["R1.2", "R2.1"] },
		{ "name": "B", "pins": ["R1.1", "C1.1"] },
		{ "name": "C", "pins": ["R2.2", "J1.SIG"] }
	]
}`;

export const TEST_BOARD_COPPER: IBaseHalfBoardCopper = {
	nets: [
		{ net: 'A', traces: [{ side: 'top', width: 0.2, points: [[-4.175, 0], [4.175, 0]] }], vias: [] },
		{
			net: 'B',
			traces: [
				{ side: 'top', width: 0.2, points: [[-5.825, 0], [-5.825, -2]] },
				{ side: 'bottom', width: 0.2, points: [[-5.825, -2], [-5.825, -4.4], [0.825, -4.4], [0.825, -3]] }
			],
			vias: [{ at: [-5.825, -2], pad: 0.6, drill: 0.3 }]
		}
	]
};

/** The board of {@link TEST_BOARD_TEXT} as the engine would answer it, with the copper given: laid out and checked. */
export function testBoard(copper: IBaseHalfBoardCopper = TEST_BOARD_COPPER, text = TEST_BOARD_TEXT): IBaseHalfBoardBuiltData {
	const reading = readBaseHalfBoard(text, testFootprints);
	assert.deepStrictEqual(reading.errors, undefined);
	const board = reading.board!;
	const layout = layOutBaseHalfBoard(board);
	return { layout, copper, check: checkBaseHalfBoard(layout, copper), parts: board.parts.map(part => ({ name: part.name, value: part.value, footprint: part.footprintName })) };
}
