/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { encodeBaseHalfWorldPng } from '../../../basehalfWorlds/common/basehalfWorldPng.js';
import { IBaseHalfBoardCopper } from '../../common/basehalfBoardCopper.js';
import { BaseHalfBoardSide } from '../../common/basehalfBoardFormat.js';
import { layOutBaseHalfBoard } from '../../common/basehalfBoardLayout.js';
import { BASEHALF_BOARD_PICTURE_BACKGROUND, BASEHALF_BOARD_PICTURE_BOARD, BASEHALF_BOARD_PICTURE_BOTTOM, BASEHALF_BOARD_PICTURE_NAME, BASEHALF_BOARD_PICTURE_PAD, BASEHALF_BOARD_PICTURE_TOP, BASEHALF_BOARD_PICTURE_VIA, IBaseHalfBoardPicture, drawBaseHalfBoardPicture } from '../../common/basehalfBoardPicture.js';
import { BaseHalfBoardRaster, baseHalfBoardTextSize, countBaseHalfBoardTextDots } from '../../common/basehalfBoardRaster.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';

/**
 * The picture of a known board: 20 by 10 mm in a picture of 400 by 300
 * points, so that a millimetre is 16.8 points and the board's middle the
 * picture's, [200, 150].
 */
suite('BaseHalf boards: the picture of a board (D162)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const reading = readBaseHalfBoard(`{
		"board": 1,
		"outline": { "rect": [20, 10] },
		"holes": [ { "name": "m1", "at": [8, 0], "diameter": 2 } ],
		"parts": [
			{ "name": "R1", "footprint": "0603", "at": [-5, 0] },
			{ "name": "j2", "footprint": "pinrow2", "at": [3, 0], "side": "bottom" }
		],
		"nets": [ { "name": "A", "pins": ["R1.2", "j2.1"] } ]
	}`, testFootprints);
	const layout = layOutBaseHalfBoard(reading.board!);
	const copper: IBaseHalfBoardCopper = {
		nets: [{
			net: 'A',
			traces: [{ side: 'top', width: 0.5, points: [[-8, 3], [6, 3]] }, { side: 'bottom', width: 0.5, points: [[-8, -3], [6, -3]] }],
			vias: [{ at: [-8, 3], pad: 1, drill: 0.4 }]
		}]
	};

	function draw(side: BaseHalfBoardSide): IBaseHalfBoardPicture {
		return drawBaseHalfBoardPicture(layout, copper, { width: 400, height: 300, side });
	}

	/** The colour of the picture at a place of the board, seen from a side. */
	function at(picture: IBaseHalfBoardPicture, side: BaseHalfBoardSide, x: number, y: number): number[] {
		const px = Math.floor(200 + x * 16.8), py = Math.floor(150 + (side === 'top' ? -y : y) * 16.8);
		const index = (py * picture.width + px) * 4;
		return [...picture.pixels.subarray(index, index + 3)];
	}

	function count(picture: IBaseHalfBoardPicture, color: readonly number[]): number {
		let found = 0;
		for (let i = 0; i < picture.pixels.length; i += 4) {
			if (picture.pixels[i] === color[0] && picture.pixels[i + 1] === color[1] && picture.pixels[i + 2] === color[2]) {
				found++;
			}
		}
		return found;
	}

	test('seen from the top: the board, the copper of each side in its colour, the pads, the via, and the holes', () => {
		const picture = draw('top');
		assert.deepStrictEqual([picture.width, picture.height, picture.pixels.length], [400, 300, 400 * 300 * 4]);
		assert.deepStrictEqual(at(picture, 'top', -11, 6), [...BASEHALF_BOARD_PICTURE_BACKGROUND]);
		assert.deepStrictEqual(at(picture, 'top', -9, -4.5), [...BASEHALF_BOARD_PICTURE_BOARD]);
		assert.deepStrictEqual(at(picture, 'top', 0, 3), [...BASEHALF_BOARD_PICTURE_TOP]);
		assert.deepStrictEqual(at(picture, 'top', 0, -3), [...BASEHALF_BOARD_PICTURE_BOTTOM]);
		// The pad R1.1 at [-5.825, 0], a little to the left of its middle so that the name does not cover the place.
		assert.deepStrictEqual(at(picture, 'top', -6.1, 0.3), [...BASEHALF_BOARD_PICTURE_PAD]);
		// A pad with a hole has copper on both sides: the ring is drawn as a pad, and the hole shows what is behind the board.
		assert.deepStrictEqual(at(picture, 'top', 4.27 + 0.62, 0), [...BASEHALF_BOARD_PICTURE_PAD]);
		assert.deepStrictEqual(at(picture, 'top', 4.27, 0), [...BASEHALF_BOARD_PICTURE_BACKGROUND]);
		assert.deepStrictEqual(at(picture, 'top', 8, 0), [...BASEHALF_BOARD_PICTURE_BACKGROUND]);
		// The via: its pad around its drill.
		assert.deepStrictEqual(at(picture, 'top', -8.35, 3), [...BASEHALF_BOARD_PICTURE_VIA]);
		assert.deepStrictEqual(at(picture, 'top', -8, 3), [...BASEHALF_BOARD_PICTURE_BOARD]);
	});

	test('seen from the bottom: the board is turned over, and a pad of the top shows in the colour of the top', () => {
		const picture = draw('bottom');
		// The trace of the bottom at y = -3 is now in the upper half of the picture.
		assert.deepStrictEqual([...picture.pixels.subarray((100 * 400 + 200) * 4, (100 * 400 + 200) * 4 + 3)], [...BASEHALF_BOARD_PICTURE_BOTTOM]);
		assert.deepStrictEqual(at(picture, 'bottom', 0, -3), [...BASEHALF_BOARD_PICTURE_BOTTOM]);
		assert.deepStrictEqual(at(picture, 'bottom', 0, 3), [...BASEHALF_BOARD_PICTURE_TOP]);
		assert.deepStrictEqual(at(picture, 'bottom', -6.1, 0.3), [...BASEHALF_BOARD_PICTURE_TOP]);
		assert.deepStrictEqual(at(picture, 'bottom', 4.27 + 0.62, 0), [...BASEHALF_BOARD_PICTURE_PAD]);
	});

	test('the name of every part is drawn on its part, in capitals, dot for dot', () => {
		for (const side of ['top', 'bottom'] as const) {
			const picture = draw(side);
			assert.deepStrictEqual(picture.names.map(name => [name.name, name.dot]), [['R1', 1], ['j2', 1]]);
			// No other colour of the picture is the names': each dot of each letter is one point.
			assert.strictEqual(count(picture, BASEHALF_BOARD_PICTURE_NAME), countBaseHalfBoardTextDots('R1') + countBaseHalfBoardTextDots('J2'));
			for (const name of picture.names) {
				const size = baseHalfBoardTextSize(name.name);
				let dots = 0;
				for (let y = name.at[1]; y < name.at[1] + size[1]; y++) {
					for (let x = name.at[0]; x < name.at[0] + size[0]; x++) {
						const index = (y * picture.width + x) * 4;
						dots += picture.pixels[index] === 255 && picture.pixels[index + 1] === 255 && picture.pixels[index + 2] === 255 ? 1 : 0;
					}
				}
				assert.strictEqual(dots, countBaseHalfBoardTextDots(name.name), name.name);
			}
		}
		// R1 stands at [-5, 0]: its name of 11 by 7 dots is about the place [116, 150] of the picture.
		assert.deepStrictEqual(draw('top').names[0].at, [111, 147]);
	});

	test('letters are five dots wide and seven high, and a lower-case letter is drawn as its capital', () => {
		const raster = new BaseHalfBoardRaster(12, 9, [0, 0, 0]);
		raster.drawText('t1', 0, 1, 1, [255, 255, 255]);
		const pixels = raster.pixels();
		const rows = Array.from({ length: 9 }, (_, y) => Array.from({ length: 12 }, (_, x) => pixels[(y * 12 + x) * 4] === 255 ? '#' : '.').join(''));
		assert.deepStrictEqual(rows, [
			'............',
			'#####...#...',
			'..#....##...',
			'..#.....#...',
			'..#.....#...',
			'..#.....#...',
			'..#.....#...',
			'..#....###..',
			'............'
		]);
		assert.strictEqual(countBaseHalfBoardTextDots('t1'), 11 + 10);
	});

	test('a shape is painted with smooth edges, and a picture is written as a PNG', () => {
		const raster = new BaseHalfBoardRaster(8, 8, [0, 0, 0]);
		raster.fillShape({ points: [[4, 4]], radius: 3 }, [200, 100, 0]);
		const pixels = raster.pixels();
		const red = (x: number, y: number) => pixels[(y * 8 + x) * 4];
		// The middle is the colour, a corner of the picture the background, and a point on the circle between them.
		assert.deepStrictEqual([red(4, 4), red(0, 0)], [200, 0]);
		assert.ok(red(1, 2) > 0 && red(1, 2) < 200, `edge ${red(1, 2)}`);
		const png = encodeBaseHalfWorldPng(draw('top'));
		assert.deepStrictEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
	});
});
