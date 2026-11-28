/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { baseHalfWorldPictureBodies, BaseHalfWorldView, drawBaseHalfWorldPicture, IBaseHalfWorldPicture } from '../../common/basehalfWorldPicture.js';
import { encodeBaseHalfWorldPng } from '../../common/basehalfWorldPng.js';
import { boxMesh } from './basehalfWorldTestMeshes.js';

suite('BaseHalf worlds: the picture of a world (D161)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const GREY = [200, 200, 200] as const;
	const BLACK = [0, 0, 0] as const;

	function draw(view: BaseHalfWorldView, background: readonly [number, number, number] | undefined = undefined, width = 240, height = 180): IBaseHalfWorldPicture {
		return drawBaseHalfWorldPicture([{ mesh: boxMesh([-50, -35, 0], [50, 35, 30]), color: GREY }], { width, height, view, background, edgeColor: BLACK });
	}

	function pixel(picture: IBaseHalfWorldPicture, x: number, y: number): number[] {
		const at = (Math.round(y) * picture.width + Math.round(x)) * 4;
		return [...picture.pixels.subarray(at, at + 4)];
	}

	test('the bodies fill most of the picture, and what is behind them is clear', () => {
		const picture = draw('iso');
		assert.ok(picture.covered > 0.2 && picture.covered < 0.9, `covered ${picture.covered}`);
		assert.deepStrictEqual(pixel(picture, 2, 2), [0, 0, 0, 0]);
		assert.strictEqual(pixel(picture, 120, 90)[3], 255);
	});

	test('a view from the front shows the box as its width and its height', () => {
		const picture = draw('front');
		// 100 wide and 30 high in a picture of 240 by 180: the width fills 84 % of the picture's.
		const wide = 240 * 0.84;
		const high = wide * 30 / 100;
		assert.ok(Math.abs(picture.covered - wide * high / (240 * 180)) < 0.02, `covered ${picture.covered}`);
		assert.strictEqual(pixel(picture, 120, 90)[3], 255);
		assert.strictEqual(pixel(picture, 120, 90 - high / 2 - 6)[3], 0);
		assert.strictEqual(pixel(picture, 120 - wide / 2 - 6, 90)[3], 0);
	});

	test('the top is lit more than the sides, and the edges are drawn over the faces', () => {
		const picture = draw('iso', undefined, 480, 360);
		const top = pixel(picture, 240, 130);
		const side = pixel(picture, 300, 240);
		assert.ok(top[0] > side[0] + 10, `top ${top} side ${side}`);
		let darkest = 255;
		for (let i = 0; i < picture.pixels.length; i += 4) {
			if (picture.pixels[i + 3] === 255) {
				darkest = Math.min(darkest, picture.pixels[i]);
			}
		}
		assert.ok(darkest < 60, `the darkest point is ${darkest}`);
	});

	test('a body whose faces have colours of their own is drawn as one body for each colour, with its edges once', () => {
		const mesh = boxMesh([-50, -35, 0], [50, 35, 30]);
		const faces = Math.max(...mesh.triangleFaces) + 1;
		const colorOf = (written: string): [number, number, number] => written === 'dark' ? [40, 40, 40] : [250, 0, 0];
		// No face with a colour of its own: the body as it is.
		assert.deepStrictEqual(baseHalfWorldPictureBodies(mesh, GREY, undefined, colorOf), [{ mesh, color: GREY }]);
		assert.deepStrictEqual(baseHalfWorldPictureBodies(mesh, GREY, new Array(faces).fill(undefined), colorOf), [{ mesh, color: GREY }]);
		// Two faces dark, one red, the others the body's.
		const own = Array.from({ length: faces }, (_, face) => face < 2 ? 'dark' : face === 2 ? 'red' : undefined);
		const bodies = baseHalfWorldPictureBodies(mesh, GREY, own, colorOf);
		assert.deepStrictEqual(bodies.map(body => [body.color, body.mesh.triangleFaces.length, body.mesh.edges.length > 0]), [
			[[40, 40, 40], 4, true],
			[[250, 0, 0], 2, false],
			[GREY, mesh.triangleFaces.length - 6, false]
		]);
		assert.ok(bodies.every(body => [...body.mesh.triangleFaces].every(face => colorOf(own[face] ?? '')[0] === body.color[0] || own[face] === undefined)));
		// The picture of the parts is the picture of the whole where the colours are one.
		const whole = drawBaseHalfWorldPicture([{ mesh, color: GREY }], { width: 120, height: 90, view: 'iso', background: undefined, edgeColor: BLACK });
		const parts = drawBaseHalfWorldPicture(baseHalfWorldPictureBodies(mesh, GREY, own, () => [...GREY]), { width: 120, height: 90, view: 'iso', background: undefined, edgeColor: BLACK });
		assert.deepStrictEqual([...parts.pixels], [...whole.pixels]);
	});

	test('with a background, every point of the picture is opaque', () => {
		const picture = draw('top', [244, 245, 247]);
		assert.deepStrictEqual(pixel(picture, 1, 1), [244, 245, 247, 255]);
		for (let i = 3; i < picture.pixels.length; i += 4) {
			assert.strictEqual(picture.pixels[i], 255);
		}
	});

	test('no body gives a picture of the background alone', () => {
		const picture = drawBaseHalfWorldPicture([], { width: 8, height: 6, view: 'iso', background: undefined, edgeColor: BLACK });
		assert.strictEqual(picture.covered, 0);
		assert.ok(picture.pixels.every(value => value === 0));
	});

	test('a picture is written as a PNG file of its size', () => {
		const picture = draw('iso', undefined, 16, 12);
		const png = encodeBaseHalfWorldPng(picture);
		assert.deepStrictEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
		const view = new DataView(png.buffer, png.byteOffset);
		assert.deepStrictEqual([view.getUint32(16), view.getUint32(20), png[24], png[25]], [16, 12, 8, 6]);
		assert.strictEqual(String.fromCharCode(...png.subarray(png.length - 8, png.length - 4)), 'IEND');
	});
});
