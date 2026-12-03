/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { fitBaseHalfWorldEye } from '../../common/basehalfWorldEye.js';
import { baseHalfWorldPictureBodies, BaseHalfWorldView, baseHalfWorldViewAxes, drawBaseHalfWorldPicture, IBaseHalfWorldPicture } from '../../common/basehalfWorldPicture.js';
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

	test('with near and far, what is nearer to the eye is drawn larger, and without, equal lengths are equal wherever they are (D215)', () => {
		// Two plates as large, seen from the front: the red one 200 mm nearer to the eye than the blue one, beside it.
		const bodies = [
			{ mesh: boxMesh([-70, -110, 0], [-10, -100, 60]), color: [250, 0, 0] as const },
			{ mesh: boxMesh([10, 100, 0], [70, 110, 60]), color: [0, 0, 250] as const }
		];
		const span = (nearAndFar: boolean, reddish: boolean) => {
			const picture = drawBaseHalfWorldPicture(bodies, { width: 480, height: 360, view: 'front', nearAndFar, background: undefined, edgeColor: BLACK });
			let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
			for (let y = 0; y < picture.height; y++) {
				for (let x = 0; x < picture.width; x++) {
					const [r, , b, opaque] = pixel(picture, x, y);
					if (opaque && (reddish ? r > 80 && b < 40 : b > 80 && r < 40)) {
						left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
					}
				}
			}
			return { wide: right - left + 1, high: bottom - top + 1 };
		};
		const flat = [span(false, true), span(false, false)];
		assert.ok(Math.abs(flat[0].wide - flat[1].wide) <= 2 && Math.abs(flat[0].high - flat[1].high) <= 2, JSON.stringify(flat));
		const deep = [span(true, true), span(true, false)];
		// The eye is three and a half radii from the middle: what is 100 mm nearer than it is that much larger than what is 100 mm farther.
		const radius = Math.hypot(70, 110, 30);
		const larger = (3.5 * radius + 100) / (3.5 * radius - 110);
		assert.ok(Math.abs(deep[0].wide / deep[1].wide - larger) < 0.06 && Math.abs(deep[0].high / deep[1].high - larger) < 0.06, `${JSON.stringify(deep)} is not ${larger}`);
	});

	test('a picture with near and far is as large as it fits and in the middle, draws each point where the eye sees it, and hides what is behind (D215)', () => {
		const mesh = boxMesh([-50, -35, 0], [50, 35, 30]);
		const small = boxMesh([-4, 5, 30], [4, 13, 38]);
		const size = { width: 480, height: 360 };
		const picture = drawBaseHalfWorldPicture([{ mesh, color: GREY }, { mesh: small, color: [250, 0, 0] }], { ...size, view: 'iso', nearAndFar: true, background: undefined, edgeColor: BLACK });
		let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
		for (let y = 0; y < size.height; y++) {
			for (let x = 0; x < size.width; x++) {
				if (pixel(picture, x, y)[3] > 0) {
					left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
				}
			}
		}
		assert.ok(Math.abs(left + right + 1 - size.width) <= 3 && Math.abs(top + bottom + 1 - size.height) <= 3, `${left} ${right} ${top} ${bottom}`);
		assert.ok(Math.abs(Math.max((right - left) / size.width, (bottom - top) / size.height) - 0.84) < 0.02);
		// The middle of the top of the small box is where the eye sees it, and the far side of the large one, behind it, is not there.
		const axes = baseHalfWorldViewAxes('iso');
		const eye = fitBaseHalfWorldEye(axes, [mesh.positions, small.positions], size, 0.84)!;
		const seen = (point: readonly [number, number, number]) => {
			const [x, y, z] = [axes.right, axes.up, axes.toEye].map(axis => axis.reduce((sum, value, index) => sum + value * (point[index] - eye.center[index]), 0));
			const scale = eye.focal / (eye.distance - z);
			return pixel(picture, size.width / 2 + x * scale, size.height / 2 - y * scale);
		};
		const red = seen([0, 9, 38]);
		assert.ok(red[0] > 80 && red[1] < 40, `${red}`);
		const beside = seen([30, -20, 30]);
		assert.ok(beside[0] > 80 && Math.abs(beside[0] - beside[1]) < 5, `${beside}`);
	});

	test('a picture with near and far has no legend and nothing a run made, which are of a parallel view (D215)', () => {
		const bodies = [{ mesh: boxMesh([-50, -35, 0], [50, 35, 30]), color: GREY }];
		const plain = { width: 120, height: 90, view: 'iso', nearAndFar: true, background: undefined, edgeColor: BLACK } as const;
		const more = drawBaseHalfWorldPicture(bodies, { ...plain, legend: true, trails: [{ polylines: [[[0, 0, 40], [40, 0, 40]]], color: [250, 0, 0] }] });
		assert.deepStrictEqual([...more.pixels], [...drawBaseHalfWorldPicture(bodies, plain).pixels]);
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
