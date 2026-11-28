/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { drawBaseHalfBoardPicture } from '../../../../../platform/basehalfBoards/common/basehalfBoardPicture.js';
import {
	baseHalfBoardFrame,
	baseHalfBoardLookShows,
	baseHalfBoardPointAt,
	baseHalfBoardPointInView,
	baseHalfBoardZoom,
	centerBaseHalfBoardLook,
	fitBaseHalfBoardLook,
	IBaseHalfBoardLook,
	panBaseHalfBoardLook,
	sideBaseHalfBoardLook,
	zoomBaseHalfBoardLook
} from '../../common/basehalfBoardLook.js';
import { testBoard } from './basehalfBoardTestData.js';

suite('BaseHalf boards: how the board view looks at a board (D162)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const board = testBoard();
	const size = { width: 800, height: 600 };
	const round = (value: number) => Math.round(value * 1e6) / 1e6;
	const rounded = (look: IBaseHalfBoardLook) => ({ side: look.side, center: look.center.map(round), scale: round(look.scale) });

	test('fitting gives the framing of the picture on the card: the board fills the same share of the view', () => {
		// The board is 20 by 10 and no part reaches beyond it: its width fills 0.84 of the view's.
		const look = fitBaseHalfBoardLook('top', board.layout, size)!;
		assert.deepStrictEqual(rounded(look), { side: 'top', center: [0, 0], scale: 33.6 });
		assert.deepStrictEqual(baseHalfBoardFrame(board.layout), { min: [-10, -5], max: [10, 5] });
		// The engine's picture of the same size has the board's corners where the look has them.
		const picture = drawBaseHalfBoardPicture(board.layout, board.copper, { width: 800, height: 600, side: 'top' });
		const corner = baseHalfBoardPointInView(look, size, [-10, 5]);
		const at = (x: number, y: number) => [...picture.pixels.slice((y * 800 + x) * 4, (y * 800 + x) * 4 + 3)];
		assert.deepStrictEqual([corner.x, corner.y], [64, 132]);
		// One point inside the corner is the board's colour, and one point outside it is not.
		assert.notDeepStrictEqual(at(66, 134), at(62, 130));
		assert.deepStrictEqual(at(66, 134), at(400, 250));
		// A view without room, and a board without an outline, have no look.
		assert.deepStrictEqual([fitBaseHalfBoardLook('top', board.layout, { width: 0, height: 600 }), fitBaseHalfBoardLook('top', { outline: [], parts: [] }, size)], [undefined, undefined]);
	});

	test('seen from the top y goes up; the bottom is the board turned over, so that x stays to the right and y comes down', () => {
		const top = fitBaseHalfBoardLook('top', board.layout, size)!;
		const bottom = sideBaseHalfBoardLook(top, 'bottom');
		assert.deepStrictEqual({
			top: baseHalfBoardPointInView(top, size, [5, 2]),
			bottom: baseHalfBoardPointInView(bottom, size, [5, 2]),
			same: sideBaseHalfBoardLook(top, 'top') === top,
			kept: [bottom.center, bottom.scale]
		}, {
			top: { x: 568, y: 232.8 },
			bottom: { x: 568, y: 367.2 },
			same: true,
			kept: [top.center, top.scale]
		});
		// The place under a point of the view is found again from either side.
		for (const look of [top, bottom]) {
			const back = baseHalfBoardPointAt(look, size, baseHalfBoardPointInView(look, size, [-3.25, 1.5]));
			assert.deepStrictEqual(back.map(round), [-3.25, 1.5]);
		}
	});

	test('a pan moves the board with the pointer on both sides, and a zoom keeps the place under the pointer', () => {
		const top = fitBaseHalfBoardLook('top', board.layout, size)!;
		const bottom = sideBaseHalfBoardLook(top, 'bottom');
		const at = { x: 568, y: 232.8 };
		for (const look of [top, bottom]) {
			const under = baseHalfBoardPointAt(look, size, at);
			// The board moves 30 to the right and 12 down: what was under the pointer is there.
			const panned = panBaseHalfBoardLook(look, 30, 12);
			assert.deepStrictEqual(baseHalfBoardPointAt(panned, size, { x: at.x + 30, y: at.y + 12 }).map(round), under.map(round));
			const zoomed = zoomBaseHalfBoardLook(look, 2, at, size, { min: 1, max: 1000 });
			assert.deepStrictEqual([round(zoomed.scale), baseHalfBoardPointAt(zoomed, size, at).map(round)], [67.2, under.map(round)]);
		}
		assert.strictEqual(panBaseHalfBoardLook(top, 0, 0), top);
		// The zoom stops at its limits, and a factor that is no size changes nothing.
		const limits = { min: 20, max: 50 };
		assert.deepStrictEqual([
			zoomBaseHalfBoardLook(top, 4, at, size, limits).scale,
			zoomBaseHalfBoardLook(top, 0.1, at, size, limits).scale,
			zoomBaseHalfBoardLook(top, 0, at, size, limits) === top,
			zoomBaseHalfBoardLook(top, Number.NaN, at, size, limits) === top,
			baseHalfBoardZoom(zoomBaseHalfBoardLook(top, 1.25, at, size, { min: 1, max: 1000 }), top.scale)
		], [50, 20, true, true, 1.25]);
	});

	test('a place is in the view when it is far enough from its edges, and the view can be put on a place', () => {
		const look = fitBaseHalfBoardLook('top', board.layout, size)!;
		const far = zoomBaseHalfBoardLook(look, 8, { x: 400, y: 300 }, size, { min: 1, max: 1000 });
		assert.deepStrictEqual([
			baseHalfBoardLookShows(look, size, [8, 3], 48),
			baseHalfBoardLookShows(look, size, [10, 5], 48),
			baseHalfBoardLookShows(look, size, [10, 5], 80),
			baseHalfBoardLookShows(far, size, [8, 3], 48)
		], [true, true, false, false]);
		const moved = centerBaseHalfBoardLook(far, [8, 3]);
		assert.deepStrictEqual([baseHalfBoardPointInView(moved, size, [8, 3]), moved.scale, moved.side], [{ x: 400, y: 300 }, far.scale, 'top']);
	});
});
