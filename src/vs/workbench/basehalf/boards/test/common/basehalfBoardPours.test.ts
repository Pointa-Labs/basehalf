/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { IBaseHalfBoardCopper } from '../../../../../platform/basehalfBoards/common/basehalfBoardCopper.js';
import { BASEHALF_BOARD_PICTURE_BEHIND, BASEHALF_BOARD_PICTURE_POUR } from '../../../../../platform/basehalfBoards/common/basehalfBoardPicture.js';
import { BaseHalfBoardPolygon } from '../../../../../platform/basehalfBoards/common/basehalfBoardPolygons.js';
import { BASEHALF_BOARD_SELECTED_RIM, baseHalfBoardDrawing } from '../../common/basehalfBoardDrawing.js';
import { pickBaseHalfBoard } from '../../common/basehalfBoardPicking.js';
import { TEST_BOARD_COPPER, testBoard } from './basehalfBoardTestData.js';

/**
 * Pours in the board view (docs/specs/boards.md, "The board view",
 * "Pours"), on the board of the tests with pours written by hand: a pour of
 * the net A in the lower left of the top, and one of B in the lower right of
 * the bottom. They are drawn under the traces of their side, the other
 * side's dimmer; a selected net's pour is drawn stronger; and a click on a
 * pour selects its net.
 */
suite('BaseHalf boards: pours in the board view (D167)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const rect = (x0: number, y0: number, x1: number, y1: number): BaseHalfBoardPolygon => [[[x0, y0], [x1, y0], [x1, y1], [x0, y1]]];
	const copper: IBaseHalfBoardCopper = {
		...TEST_BOARD_COPPER,
		pours: [
			{ pour: 0, net: 'A', side: 'top', islands: [rect(-9.5, -4.5, -7, -1)], area: 8.75, removed: 0, pads: [] },
			{ pour: 1, net: 'B', side: 'bottom', islands: [rect(6, -4.5, 9.5, -1)], area: 12.25, removed: 0, pads: [] }
		]
	};
	const board = testBoard(copper);

	test('a pour is drawn under the traces of its side, at half the strength of its side\'s copper, and the other side\'s dimmer still', () => {
		const told = baseHalfBoardDrawing(board, { side: 'top' }).slice(0, 4).map(item => item.kind === 'pour' ? `pour ${item.net} ${item.ink} ${item.opacity}` : item.kind === 'shape' ? `${item.of} ${item.ink}` : item.kind);
		assert.deepStrictEqual(told, ['board board', `pour B bottom ${BASEHALF_BOARD_PICTURE_BEHIND * BASEHALF_BOARD_PICTURE_POUR}`, 'trace bottom', 'trace bottom']);
		const items = baseHalfBoardDrawing(board, { side: 'top' });
		const pourA = items.findIndex(item => item.kind === 'pour' && item.net === 'A');
		const firstTraceOfTop = items.findIndex(item => item.kind === 'shape' && item.of === 'trace' && item.ink === 'top');
		assert.deepStrictEqual([pourA < firstTraceOfTop, (items[pourA] as { opacity: number }).opacity], [true, BASEHALF_BOARD_PICTURE_POUR]);
	});

	test('the pour of a selected net is drawn again, its rim first and then itself at full strength, with the rest of its copper', () => {
		const items = baseHalfBoardDrawing(board, { side: 'top', selection: { net: 'A', point: [-8, -3] } });
		const ofA = items.flatMap(item => item.kind === 'pour' && item.net === 'A' ? [`${item.ink} ${item.opacity} ${item.grow}`] : []);
		assert.deepStrictEqual(ofA, [`top ${BASEHALF_BOARD_PICTURE_POUR} 0`, `selected 1 ${BASEHALF_BOARD_SELECTED_RIM}`, 'top 1 0']);
	});

	test('a click on a pour selects its net, from its side and through the board where nothing of the side looked at lies over it', () => {
		const slack = 0.1;
		assert.deepStrictEqual({
			inside: pickBaseHalfBoard(board, 'top', [-8, -3], slack),
			nearItsEdge: pickBaseHalfBoard(board, 'top', [-6.95, -3], slack),
			beyondTheSlack: pickBaseHalfBoard(board, 'top', [-6.5, -3], slack),
			ofTheOtherSide: pickBaseHalfBoard(board, 'top', [8, -3], slack),
			fromBelow: pickBaseHalfBoard(board, 'bottom', [8, -3], slack)
		}, {
			inside: { kind: 'copper', net: 'A' },
			nearItsEdge: { kind: 'copper', net: 'A' },
			beyondTheSlack: undefined,
			ofTheOtherSide: { kind: 'copper', net: 'B' },
			fromBelow: { kind: 'copper', net: 'B' }
		});
	});
});
