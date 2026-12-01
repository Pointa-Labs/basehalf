/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BASEHALF_WORLD_LIGHT, BaseHalfWorldColor, IBaseHalfWorldPicture, IBaseHalfWorldPictureBody, IBaseHalfWorldPicturePanel, IBaseHalfWorldPictureOptions, IBaseHalfWorldPictureTrail, drawBaseHalfWorldPicture } from '../../common/basehalfWorldPicture.js';
import { boxMesh } from './basehalfWorldTestMeshes.js';

/**
 * What a picture of a run draws over its bodies (docs/specs/world-running.md,
 * "The command for agents", D214): a trail as a thread 0.4 mm wide, or 2
 * points where that is wider, in its colour, lit as a body is and hidden where
 * a body stands before it; and a display's panel on its face, each pixel a
 * square of its own while it is larger than a point, and a line one pixel wide
 * kept where its pixels are smaller.
 */
suite('BaseHalf worlds: a picture of a run draws its trails and its panels (D214)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const GREY: BaseHalfWorldColor = [150, 150, 150];
	const INK: BaseHalfWorldColor = [40, 60, 200];
	const options = (width: number, height: number, more: Partial<IBaseHalfWorldPictureOptions> = {}): IBaseHalfWorldPictureOptions => ({ width, height, view: 'top', background: [255, 255, 255], edgeColor: [20, 20, 20], ...more });
	/** The colour of a point of a picture. */
	const at = (picture: IBaseHalfWorldPicture, x: number, y: number) => [0, 1, 2].map(channel => picture.pixels[(Math.floor(y) * picture.width + Math.floor(x)) * 4 + channel]);
	const ink = ([r, g, b]: number[]) => b > 90 && b > 2 * r && b > 2 * g;

	/** A plate of 100 by 100 mm seen from above in a picture of 500 points a side: 4.2 points a millimetre, its middle at the picture's. */
	const plate: IBaseHalfWorldPictureBody = { mesh: boxMesh([-50, -50, -2], [50, 50, 0]), color: GREY };
	const point = (x: number, y: number) => [250 + x * 4.2, 250 - y * 4.2] as const;
	/** A square of 40 mm drawn on the plate's top. */
	const square: IBaseHalfWorldPictureTrail = { polylines: [[[-20, -20, 0], [20, -20, 0], [20, 20, 0], [-20, 20, 0], [-20, -20, 0]]], color: INK };

	test('a trail is a thread in its colour along its path, 2 points wide where 0.4 mm is narrower, lit as a body is', () => {
		const picture = drawBaseHalfWorldPicture([plate], options(500, 500, { trails: [square] }));
		// Each side's middle and each corner is in the ink's colour; the plate's middle and a point 2 mm off a side are not.
		for (const [x, y] of [[0, -20], [20, 0], [0, 20], [-20, 0], [-20, -20], [20, 20]]) {
			assert.ok(ink(at(picture, ...point(x, y))), `${x}, ${y}: ${at(picture, ...point(x, y))}`);
		}
		assert.ok(!ink(at(picture, ...point(0, 0))) && !ink(at(picture, ...point(0, -18))) && !ink(at(picture, ...point(0, -22))));
		// The thread is lit as a body is: no darker than the light from everywhere, and no lighter than its colour.
		const [r, g, b] = at(picture, ...point(0, -20));
		assert.ok(b >= INK[2] * BASEHALF_WORLD_LIGHT.ambient - 1 && b <= INK[2] && r <= INK[0] && g <= INK[1], `${[r, g, b]}`);
		// Across a side the thread is some 2 points wide: the rows of ink at the middle of the lower side.
		const [x0, y0] = point(0, -20);
		const rows = [-4, -3, -2, -1, 0, 1, 2, 3, 4].filter(dy => ink(at(picture, x0, y0 + dy)));
		assert.ok(rows.length >= 1 && rows.length <= 3, JSON.stringify(rows));
	});

	test('a trail is hidden where a body stands before it, and a polyline of one point is a ball', () => {
		const block: IBaseHalfWorldPictureBody = { mesh: boxMesh([5, -30, 0], [15, -10, 10]), color: [200, 120, 40] };
		const dot: IBaseHalfWorldPictureTrail = { polylines: [[[-30, 30, 0]]], color: INK };
		const picture = drawBaseHalfWorldPicture([plate, block], options(500, 500, { trails: [square, dot] }));
		assert.ok(!ink(at(picture, ...point(10, -20))), String(at(picture, ...point(10, -20))));
		assert.ok(ink(at(picture, ...point(0, -20))) && ink(at(picture, ...point(-30, 30))));
	});

	test('what a run made does not change what a picture frames: with no trail and no panel it is the bodies\' picture, the same points', () => {
		const bare = drawBaseHalfWorldPicture([plate], options(200, 200));
		const none = drawBaseHalfWorldPicture([plate], options(200, 200, { trails: [{ polylines: [], color: INK }], panels: [] }));
		assert.deepStrictEqual(none.pixels, bare.pixels);
		// A trail beyond the bodies is cut by the frame, which stays theirs.
		const far = drawBaseHalfWorldPicture([plate], options(200, 200, { trails: [{ polylines: [[[-300, 0, 0], [300, 0, 0]]], color: INK }] }));
		assert.deepStrictEqual([0, 199].map(x => ink(at(far, x, 100))), [true, true]);
		assert.deepStrictEqual(far.pixels.filter((_, index) => index < 4 * 200 * 99), bare.pixels.filter((_, index) => index < 4 * 200 * 99));
	});

	/** A case of 80 by 40 mm, 10 high, and a panel of 128 by 64 pixels on its top, 64 by 32 mm: half a millimetre a pixel. */
	const box: IBaseHalfWorldPictureBody = { mesh: boxMesh([-40, -20, 0], [40, 20, 10]), color: GREY };
	const panelOf = (lit: (column: number, row: number) => boolean): IBaseHalfWorldPicturePanel => {
		const pixels = new Uint8Array(128 * 64 * 3);
		for (let row = 0; row < 64; row++) {
			for (let column = 0; column < 128; column++) {
				if (lit(column, row)) {
					pixels.set([236, 242, 248], (row * 128 + column) * 3);
				}
			}
		}
		return { corners: [[-32, 16, 10.1], [32, 16, 10.1], [-32, -16, 10.1]], columns: 128, rows: 64, pixels };
	};

	test('a panel shows each of its pixels as a square of its own, its first row at its top and its first column at its left, unlit by the picture\'s light', () => {
		// 800 by 400 points: 8.4 points a millimetre, 4.2 a pixel of the panel.
		const pattern = (column: number, row: number) => (column + 2 * row) % 3 === 0 || (row === 0 && column < 10);
		const picture = drawBaseHalfWorldPicture([box], options(800, 400, { panels: [panelOf(pattern)] }));
		const wrong: string[] = [];
		for (let row = 0; row < 64; row++) {
			for (let column = 0; column < 128; column++) {
				// The middle of the pixel, in millimetres, and in points.
				const x = -32 + (column + 0.5) * 0.5, y = 16 - (row + 0.5) * 0.5;
				const [r, g, b] = at(picture, 400 + x * 8.4, 200 - y * 8.4);
				const shown = pattern(column, row) ? r === 236 && g === 242 && b === 248 : r === 0 && g === 0 && b === 0;
				if (!shown) {
					wrong.push(`${column},${row}: ${[r, g, b]}`);
				}
			}
		}
		assert.deepStrictEqual(wrong.slice(0, 5), []);
		// Beside the panel the case's top is drawn as it is.
		assert.deepStrictEqual(at(picture, 400 + 36 * 8.4, 200), at(drawBaseHalfWorldPicture([box], options(800, 400)), 400 + 36 * 8.4, 200));
	});

	test('a panel whose pixels are smaller than a point keeps a line one pixel wide, as the mean of the pixels a point covers', () => {
		const line = panelOf(column => column === 64);
		// 50 by 25 points: 1.05 points a millimetre, nearly two pixels of the panel a point.
		const small = drawBaseHalfWorldPicture([box], options(50, 25, { panels: [line] }));
		const dark = drawBaseHalfWorldPicture([box], options(50, 25, { panels: [panelOf(() => false)] }));
		const row = Math.floor(12.5);
		const lit = Array.from({ length: 50 }, (_, x) => at(small, x, row)[0]);
		assert.ok(lit.some(value => value > 30), JSON.stringify(lit));
		assert.ok(Array.from({ length: 50 }, (_, x) => at(dark, x, row)[0]).filter((value, x) => x > 10 && x < 40).every(value => value === 0));
	});

	test('a panel is hidden where a body stands before it, and seen from its edge it is not drawn', () => {
		const lid: IBaseHalfWorldPictureBody = { mesh: boxMesh([0, -20, 10], [40, 20, 20]), color: [200, 120, 40] };
		const all = panelOf(() => true);
		const picture = drawBaseHalfWorldPicture([box, lid], options(800, 400, { panels: [all] }));
		// The panel's right half lies under the lid: the lid is drawn there.
		assert.deepStrictEqual(at(picture, 400 + 16 * 8.4, 200), at(drawBaseHalfWorldPicture([box, lid], options(800, 400)), 400 + 16 * 8.4, 200));
		assert.deepStrictEqual(at(picture, 400 - 16 * 8.4, 200), [236, 242, 248]);
		// From the front the panel is a line seen edge on, and nothing of it is drawn.
		const front = drawBaseHalfWorldPicture([box], options(400, 200, { view: 'front', panels: [all] }));
		assert.deepStrictEqual(front.pixels, drawBaseHalfWorldPicture([box], options(400, 200, { view: 'front' })).pixels);
	});
});
