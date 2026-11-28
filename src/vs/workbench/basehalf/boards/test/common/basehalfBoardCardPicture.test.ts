/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { BASEHALF_BOARD_PICTURE_BACKGROUND, BASEHALF_BOARD_PICTURE_BOARD, BASEHALF_BOARD_PICTURE_PAD, drawBaseHalfBoardPicture } from '../../../../../platform/basehalfBoards/common/basehalfBoardPicture.js';
import { clearBaseHalfBoardPictureGround } from '../../common/basehalfBoardCardPicture.js';
import { baseHalfBoardPointInView, fitBaseHalfBoardLook } from '../../common/basehalfBoardLook.js';
import { testBoard } from './basehalfBoardTestData.js';

suite('BaseHalf boards: the engine\'s picture on the card\'s own background (D162)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const ground = BASEHALF_BOARD_PICTURE_BACKGROUND;
	const boardColor = BASEHALF_BOARD_PICTURE_BOARD;

	test('the ground becomes clear, a rim that mixes with it becomes the board\'s colour with its share, and the rest stays', () => {
		// A row of five points: the ground, a half and a quarter of the board mixed with it, the board, and a pad.
		const mix = (share: number) => boardColor.map((value, channel) => Math.round(ground[channel] + (value - ground[channel]) * share));
		const pixels = new Uint8ClampedArray([
			...ground, 255,
			...mix(0.25), 255,
			...mix(0.5), 255,
			...boardColor, 255,
			...BASEHALF_BOARD_PICTURE_PAD, 255
		]);
		clearBaseHalfBoardPictureGround(pixels, 5, 1);
		const point = (index: number) => [...pixels.slice(index * 4, index * 4 + 4)];
		assert.deepStrictEqual([point(0), point(1).slice(0, 3), point(2).slice(0, 3), point(3), point(4)], [
			[0, 0, 0, 0],
			[...boardColor],
			// A point that is no neighbour of the ground stays as it is, also where its colour is a mix.
			mix(0.5),
			[...boardColor, 255],
			[...BASEHALF_BOARD_PICTURE_PAD, 255]
		]);
		assert.deepStrictEqual([Math.abs(point(1)[3] - 64) <= 1, point(2)[3]], [true, 255]);
	});

	test('the picture of a board is clear around the board and in its holes, and opaque on the board, on every pad, and on the copper', () => {
		const board = testBoard();
		const size = { width: 400, height: 300 };
		const picture = drawBaseHalfBoardPicture(board.layout, board.copper, { ...size, side: 'top' });
		const drawn = picture.pixels.slice();
		clearBaseHalfBoardPictureGround(picture.pixels, size.width, size.height);
		const look = fitBaseHalfBoardLook('top', board.layout, size)!;
		const alpha = (x: number, y: number) => {
			const at = baseHalfBoardPointInView(look, size, [x, y]);
			return picture.pixels[(Math.round(at.y) * size.width + Math.round(at.x)) * 4 + 3];
		};
		assert.deepStrictEqual({
			besideTheBoard: alpha(-11, 0),
			corner: alpha(-10.5, 5.5),
			board: alpha(-8, 4),
			trace: alpha(2, 0),
			pad: alpha(-5.825, 0.3),
			padWithAHole: alpha(-1.27, 3.6),
			itsHole: alpha(-1.27, 3),
			holeOfTheBoard: alpha(8, 3)
		}, {
			besideTheBoard: 0, corner: 0, board: 255, trace: 255, pad: 255, padWithAHole: 255, itsHole: 0, holeOfTheBoard: 0
		});
		// Nothing but the points at a rim changed its colour, and no point of the board became clear.
		let clear = 0, partly = 0, opaque = 0, recoloured = 0;
		for (let i = 0; i < size.width * size.height; i++) {
			const a = picture.pixels[i * 4 + 3];
			if (a === 0) {
				clear++;
			} else if (a === 255) {
				opaque++;
				recoloured += [0, 1, 2].some(channel => picture.pixels[i * 4 + channel] !== drawn[i * 4 + channel]) ? 1 : 0;
			} else {
				partly++;
			}
		}
		// The board is 20 by 10 at 16.8 points a millimetre: 336 by 168 points, less its three holes.
		const boardPoints = 336 * 168;
		assert.deepStrictEqual({ recoloured, clear: clear > size.width * size.height - boardPoints, opaque: opaque > boardPoints * 0.97 && opaque <= boardPoints, partly: partly < 400 }, { recoloured: 0, clear: true, opaque: true, partly: true });
	});
});
