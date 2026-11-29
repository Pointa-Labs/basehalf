/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfBoardCopper } from '../../common/basehalfBoardCopper.js';
import { BaseHalfBoardVec2 } from '../../common/basehalfBoardFormat.js';
import { layOutBaseHalfBoard } from '../../common/basehalfBoardLayout.js';
import { BASEHALF_BOARD_PICTURE_BEHIND, BASEHALF_BOARD_PICTURE_BOARD, BASEHALF_BOARD_PICTURE_BOTTOM, BASEHALF_BOARD_PICTURE_POUR, BASEHALF_BOARD_PICTURE_TOP, IBaseHalfBoardPicture, drawBaseHalfBoardPicture } from '../../common/basehalfBoardPicture.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';

/**
 * Pours in the picture of a board (docs/specs/boards.md, "The picture of a
 * board", "The pours"), on copper written by hand: a pour is drawn under the
 * traces of its side in that side's colour at half its strength, its holes
 * leave the board's colour, and the pour of the other side is dimmer still.
 */
suite('BaseHalf boards: pours in the picture of a board (D167)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const reading = readBaseHalfBoard(`{
	"board": 1,
	"outline": { "rect": [20, 10] },
	"parts": [ { "name": "R1", "footprint": "0603", "at": [-5, 0] }, { "name": "R2", "footprint": "0603", "at": [5, 0] } ],
	"nets": [ { "name": "GND", "pins": ["R1.1", "R2.2"] }, { "name": "SIG", "pins": ["R1.2", "R2.1"] } ]
}`, testFootprints);
	const layout = layOutBaseHalfBoard(reading.board!);
	// A pour of the top with a square hole in it, under a trace of SIG that crosses it; and a pour of the bottom beside it.
	const copper: IBaseHalfBoardCopper = {
		nets: [{ net: 'SIG', traces: [{ side: 'top', width: 0.4, points: [[-9, 3], [-1, 3]] }], vias: [] }],
		pours: [
			{ pour: 0, net: 'GND', side: 'top', islands: [[[[-9, 1.5], [-1, 1.5], [-1, 4.5], [-9, 4.5]], [[-6, 2], [-6, 2.5], [-5, 2.5], [-5, 2]]]], area: 23.5, removed: 0, pads: [] },
			{ pour: 0, net: 'GND', side: 'bottom', islands: [[[[1, 1.5], [9, 1.5], [9, 4.5], [1, 4.5]]]], area: 24, removed: 0, pads: [] }
		]
	};

	/** The colour of the picture at a place of the board. */
	function colorAt(picture: IBaseHalfBoardPicture, point: BaseHalfBoardVec2): number[] {
		const { scale, center, middle, up } = picture.frame;
		const x = Math.floor(middle[0] + (point[0] - center[0]) * scale), y = Math.floor(middle[1] + up * (point[1] - center[1]) * scale);
		const at = (y * picture.width + x) * 4;
		return [...picture.pixels.slice(at, at + 3)];
	}
	const mixed = (under: readonly number[], over: readonly number[], strength: number) => under.map((value, index) => Math.round(value + (over[index] - value) * strength));

	test('from the top: the pour of the top at half its strength, its hole the board\'s colour, the trace over it at full strength, and the pour of the bottom dimmer', () => {
		const picture = drawBaseHalfBoardPicture(layout, copper, { width: 800, height: 600, side: 'top' });
		assert.deepStrictEqual({
			pour: colorAt(picture, [-8, 2]),
			hole: colorAt(picture, [-5.5, 2.25]),
			trace: colorAt(picture, [-3, 3]),
			behind: colorAt(picture, [5, 2]),
			board: colorAt(picture, [5, -3])
		}, {
			pour: mixed(BASEHALF_BOARD_PICTURE_BOARD, BASEHALF_BOARD_PICTURE_TOP, BASEHALF_BOARD_PICTURE_POUR),
			hole: [...BASEHALF_BOARD_PICTURE_BOARD],
			trace: [...BASEHALF_BOARD_PICTURE_TOP],
			behind: mixed(BASEHALF_BOARD_PICTURE_BOARD, BASEHALF_BOARD_PICTURE_BOTTOM, BASEHALF_BOARD_PICTURE_BEHIND * BASEHALF_BOARD_PICTURE_POUR),
			board: [...BASEHALF_BOARD_PICTURE_BOARD]
		});
	});

	test('from the bottom the pour of the bottom is the one at half strength', () => {
		const picture = drawBaseHalfBoardPicture(layout, copper, { width: 800, height: 600, side: 'bottom' });
		assert.deepStrictEqual([colorAt(picture, [5, 2]), colorAt(picture, [-8, 2])], [
			mixed(BASEHALF_BOARD_PICTURE_BOARD, BASEHALF_BOARD_PICTURE_BOTTOM, BASEHALF_BOARD_PICTURE_POUR),
			mixed(BASEHALF_BOARD_PICTURE_BOARD, BASEHALF_BOARD_PICTURE_TOP, BASEHALF_BOARD_PICTURE_BEHIND * BASEHALF_BOARD_PICTURE_POUR)
		]);
	});
});
