/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import * as assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { BaseHalfWorldVec3 } from '../../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { BASEHALF_WORLD_PICTURE_FILL, baseHalfWorldViewAxes } from '../../../../../platform/basehalfWorlds/common/basehalfWorldPicture.js';
import { boxMesh } from '../../../../../platform/basehalfWorlds/test/common/basehalfWorldTestMeshes.js';
import {
	BASEHALF_WORLD_TILT_LIMIT,
	baseHalfWorldLookAbout,
	baseHalfWorldLookAxes,
	baseHalfWorldOpeningDirection,
	baseHalfWorldPointInView,
	baseHalfWorldRayAt,
	baseHalfWorldReach,
	baseHalfWorldZoom,
	fitBaseHalfWorldLook,
	formatBaseHalfWorldZoom,
	IBaseHalfWorldLook,
	panBaseHalfWorldLook,
	turnBaseHalfWorldLook,
	zoomBaseHalfWorldLook
} from '../../common/basehalfWorldLook.js';

const near = (actual: number, expected: number, tolerance = 1e-9) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not ${expected}`);
const nearAll = (actual: readonly number[], expected: readonly number[], tolerance = 1e-9) => actual.forEach((value, index) => near(value, expected[index], tolerance));

suite('BaseHalf: the look of the world view', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const size = { width: 800, height: 600 };
	const box = boxMesh([-50, -35, 0], [50, 35, 30]);
	const limits = { min: 0.01, max: 1000 };

	/** The corners of the box as a look places them in the view. */
	function cornersInView(look: IBaseHalfWorldLook): { readonly x: number; readonly y: number }[] {
		const corners: { x: number; y: number }[] = [];
		for (let i = 0; i < box.positions.length; i += 3) {
			corners.push(baseHalfWorldPointInView(look, size, [box.positions[i], box.positions[i + 1], box.positions[i + 2]]));
		}
		return corners;
	}

	test('the view opens from the direction of the card\'s picture, with z up', () => {
		const opening = baseHalfWorldLookAxes(baseHalfWorldOpeningDirection());
		const picture = baseHalfWorldViewAxes('iso');
		nearAll(opening.right, picture.right);
		nearAll(opening.up, picture.up);
		nearAll(opening.toEye, picture.toEye);
	});

	test('fitting gives the framing of the picture: the same share of the frame, in its middle', () => {
		const look = fitBaseHalfWorldLook(baseHalfWorldOpeningDirection(), [box.positions], size)!;
		const corners = cornersInView(look);
		const xs = corners.map(corner => corner.x), ys = corners.map(corner => corner.y);
		const spanX = Math.max(...xs) - Math.min(...xs), spanY = Math.max(...ys) - Math.min(...ys);
		// The picture scales by the lesser of the two shares, so one side fills its share and the other no more.
		near(Math.max(spanX / size.width, spanY / size.height), BASEHALF_WORLD_PICTURE_FILL);
		assert.ok(spanX / size.width <= BASEHALF_WORLD_PICTURE_FILL + 1e-9 && spanY / size.height <= BASEHALF_WORLD_PICTURE_FILL + 1e-9);
		near((Math.max(...xs) + Math.min(...xs)) / 2, size.width / 2);
		near((Math.max(...ys) + Math.min(...ys)) / 2, size.height / 2);
		// The scale is the one the picture works out for a frame of this size.
		const axes = baseHalfWorldViewAxes('iso');
		const along = (axis: BaseHalfWorldVec3) => {
			const values: number[] = [];
			for (let i = 0; i < box.positions.length; i += 3) {
				values.push(box.positions[i] * axis[0] + box.positions[i + 1] * axis[1] + box.positions[i + 2] * axis[2]);
			}
			return Math.max(...values) - Math.min(...values);
		};
		near(look.scale, Math.min(size.width * BASEHALF_WORLD_PICTURE_FILL / along(axes.right), size.height * BASEHALF_WORLD_PICTURE_FILL / along(axes.up)));
	});

	test('nothing is fitted without bodies or without room', () => {
		assert.strictEqual(fitBaseHalfWorldLook(baseHalfWorldOpeningDirection(), [], size), undefined);
		assert.strictEqual(fitBaseHalfWorldLook(baseHalfWorldOpeningDirection(), [box.positions], { width: 0, height: 600 }), undefined);
	});

	test('a turn keeps z up and what is in the middle of the view in the middle', () => {
		let look = fitBaseHalfWorldLook(baseHalfWorldOpeningDirection(), [box.positions], size)!;
		for (const [dx, dy] of [[120, 0], [-35, 60], [400, -900], [-1000, 300], [7, 7]]) {
			look = turnBaseHalfWorldLook(look, dx, dy);
			const axes = baseHalfWorldLookAxes(look);
			// To the right stays level, and up in the view never points down in the world.
			near(axes.right[2], 0);
			assert.ok(axes.up[2] > 0, `up is ${axes.up}`);
			near(Math.hypot(...axes.right), 1);
			near(Math.hypot(...axes.up), 1);
			near(axes.right[0] * axes.up[0] + axes.right[1] * axes.up[1] + axes.right[2] * axes.up[2], 0);
			const middle = baseHalfWorldPointInView(look, size, look.center);
			near(middle.x, size.width / 2);
			near(middle.y, size.height / 2);
		}
	});

	test('a drag to the right carries the front of the world to the right, and a drag down tilts its top towards the eye', () => {
		const start: IBaseHalfWorldLook = { turn: -Math.PI / 2, tilt: 0.3, center: [0, 0, 0], scale: 2 };
		// Seen from the front, the point nearest to the eye is at the middle; after the drag it is right of it.
		const front: BaseHalfWorldVec3 = [0, -10, 0];
		near(baseHalfWorldPointInView(start, size, front).x, size.width / 2);
		assert.ok(baseHalfWorldPointInView(turnBaseHalfWorldLook(start, 40, 0), size, front).x > size.width / 2);
		assert.ok(turnBaseHalfWorldLook(start, 0, 40).tilt > start.tilt);
	});

	test('a tilt stops before the eye stands straight above or below', () => {
		const start: IBaseHalfWorldLook = { turn: 0.4, tilt: 0, center: [0, 0, 0], scale: 1 };
		near(turnBaseHalfWorldLook(start, 0, 100000).tilt, BASEHALF_WORLD_TILT_LIMIT);
		near(turnBaseHalfWorldLook(start, 0, -100000).tilt, -BASEHALF_WORLD_TILT_LIMIT);
		assert.ok(BASEHALF_WORLD_TILT_LIMIT < Math.PI / 2);
		// A turn about z goes round without an end, and stays between a half turn either way.
		const round = turnBaseHalfWorldLook(start, 100000, 0).turn;
		assert.ok(round >= -Math.PI && round <= Math.PI);
	});

	test('a zoom keeps the place under the pointer under it', () => {
		const look = turnBaseHalfWorldLook(fitBaseHalfWorldLook(baseHalfWorldOpeningDirection(), [box.positions], size)!, 50, -20);
		const at = { x: 610, y: 140 };
		const under = baseHalfWorldRayAt(look, size, at, 0).origin;
		for (const factor of [1.3, 0.4, 7]) {
			const zoomed = zoomBaseHalfWorldLook(look, factor, at, size, limits);
			near(zoomed.scale, look.scale * factor);
			const now = baseHalfWorldPointInView(zoomed, size, under);
			near(now.x, at.x, 1e-6);
			near(now.y, at.y, 1e-6);
			assert.deepStrictEqual([zoomed.turn, zoomed.tilt], [look.turn, look.tilt]);
		}
	});

	test('a zoom stops at the smallest and the largest scale', () => {
		const look: IBaseHalfWorldLook = { turn: 0, tilt: 0.5, center: [0, 0, 0], scale: 4 };
		const within = { min: 2, max: 8 };
		assert.strictEqual(zoomBaseHalfWorldLook(look, 100, { x: 10, y: 10 }, size, within).scale, 8);
		assert.strictEqual(zoomBaseHalfWorldLook(look, 0.001, { x: 10, y: 10 }, size, within).scale, 2);
		// At an end, and for a factor that is no size, the look is the one it was.
		assert.strictEqual(zoomBaseHalfWorldLook({ ...look, scale: 8 }, 2, { x: 10, y: 10 }, size, within).scale, 8);
		assert.strictEqual(zoomBaseHalfWorldLook(look, NaN, { x: 10, y: 10 }, size, within), look);
		assert.strictEqual(zoomBaseHalfWorldLook(look, 0, { x: 10, y: 10 }, size, within), look);
	});

	test('a pan moves the world in the view by the pixels asked', () => {
		const look = turnBaseHalfWorldLook(fitBaseHalfWorldLook(baseHalfWorldOpeningDirection(), [box.positions], size)!, -80, 30);
		const point: BaseHalfWorldVec3 = [12, -7, 22];
		const before = baseHalfWorldPointInView(look, size, point);
		const after = baseHalfWorldPointInView(panBaseHalfWorldLook(look, 37, -12), size, point);
		near(after.x - before.x, 37, 1e-9);
		near(after.y - before.y, -12, 1e-9);
		near(after.towardsEye, before.towardsEye, 1e-9);
	});

	test('turning about another point moves nothing that is drawn', () => {
		const look = fitBaseHalfWorldLook(baseHalfWorldOpeningDirection(), [box.positions], size)!;
		const point: BaseHalfWorldVec3 = [40, 20, 30];
		const about = baseHalfWorldLookAbout(look, point);
		const before = cornersInView(look), after = cornersInView(about);
		before.forEach((corner, index) => {
			near(after[index].x, corner.x, 1e-9);
			near(after[index].y, corner.y, 1e-9);
		});
		// The middle of the view is now as far towards the eye as the point.
		near(baseHalfWorldPointInView(about, size, point).towardsEye, 0, 1e-9);
	});

	test('a ray starts before every body and runs away from the eye', () => {
		const look = fitBaseHalfWorldLook(baseHalfWorldOpeningDirection(), [box.positions], size)!;
		const reach = baseHalfWorldReach(look, [{ min: [-50, -35, 0], max: [50, 35, 30] }]);
		const ray = baseHalfWorldRayAt(look, size, { x: 400, y: 300 }, reach + 1);
		const axes = baseHalfWorldLookAxes(look);
		nearAll(ray.direction, axes.toEye.map(value => -value));
		for (let i = 0; i < box.positions.length; i += 3) {
			const from: BaseHalfWorldVec3 = [box.positions[i] - ray.origin[0], box.positions[i + 1] - ray.origin[1], box.positions[i + 2] - ray.origin[2]];
			assert.ok(from[0] * ray.direction[0] + from[1] * ray.direction[1] + from[2] * ray.direction[2] > 0);
		}
	});

	test('the zoom reads as a share of the fitted size', () => {
		const look: IBaseHalfWorldLook = { turn: 0, tilt: 0, center: [0, 0, 0], scale: 5 };
		assert.deepStrictEqual([
			formatBaseHalfWorldZoom(baseHalfWorldZoom(look, 5)),
			formatBaseHalfWorldZoom(baseHalfWorldZoom(look, 4)),
			formatBaseHalfWorldZoom(baseHalfWorldZoom(look, 80)),
			formatBaseHalfWorldZoom(baseHalfWorldZoom(look, 0))
		], ['100%', '125%', '6.3%', '100%']);
	});
});
