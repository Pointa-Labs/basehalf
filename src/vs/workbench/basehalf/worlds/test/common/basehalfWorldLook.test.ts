/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import * as assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { BASEHALF_WORLD_EYE_RADII } from '../../../../../platform/basehalfWorlds/common/basehalfWorldEye.js';
import { BaseHalfWorldVec3 } from '../../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { BASEHALF_WORLD_PICTURE_FILL, baseHalfWorldViewAxes } from '../../../../../platform/basehalfWorlds/common/basehalfWorldPicture.js';
import { boxMesh } from '../../../../../platform/basehalfWorlds/test/common/basehalfWorldTestMeshes.js';
import {
	BASEHALF_WORLD_NEAREST,
	BASEHALF_WORLD_TILT_LIMIT,
	baseHalfWorldAxisDirection,
	baseHalfWorldAxisEnds,
	baseHalfWorldAxisOfLook,
	baseHalfWorldDepths,
	baseHalfWorldEyeDistance,
	baseHalfWorldLookAxes,
	baseHalfWorldLookBetween,
	baseHalfWorldLookFrom,
	baseHalfWorldLookThrough,
	baseHalfWorldOpeningDirection,
	baseHalfWorldPlaceAt,
	baseHalfWorldPointInView,
	baseHalfWorldRayAt,
	baseHalfWorldScaleAt,
	baseHalfWorldToEyeFrom,
	baseHalfWorldZoom,
	fitBaseHalfWorldLook,
	formatBaseHalfWorldZoom,
	IBaseHalfWorldAxisEnd,
	IBaseHalfWorldLook,
	IBaseHalfWorldPointInView,
	isBaseHalfWorldInView,
	isBaseHalfWorldLookParallel,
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
	/** The box as the opening look and a parallel one show it. */
	const opening = fitBaseHalfWorldLook(baseHalfWorldOpeningDirection(), [box.positions], size)!;
	const parallel = fitBaseHalfWorldLook(baseHalfWorldOpeningDirection(), [box.positions], size, size.width, true)!;

	const inView = (look: IBaseHalfWorldLook, point: BaseHalfWorldVec3): IBaseHalfWorldPointInView => {
		const place = baseHalfWorldPointInView(look, size, point);
		assert.ok(place, `${point} is not before the eye`);
		return place;
	};

	/** The corners of a body as a look places them in the view. */
	function cornersInView(look: IBaseHalfWorldLook, positions = box.positions): { readonly x: number; readonly y: number }[] {
		const corners: { x: number; y: number }[] = [];
		for (let i = 0; i < positions.length; i += 3) {
			corners.push(inView(look, [positions[i], positions[i + 1], positions[i + 2]]));
		}
		return corners;
	}

	const outline = (look: IBaseHalfWorldLook, positions = box.positions) => {
		const corners = cornersInView(look, positions);
		const xs = corners.map(corner => corner.x), ys = corners.map(corner => corner.y);
		return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
	};

	test('the view opens from the direction of the card\'s picture, with z up', () => {
		const axes = baseHalfWorldLookAxes(baseHalfWorldOpeningDirection());
		const picture = baseHalfWorldViewAxes('iso');
		nearAll(axes.right, picture.right);
		nearAll(axes.up, picture.up);
		nearAll(axes.toEye, picture.toEye);
	});

	test('a fitted look has the outline in the middle of the room and as large as it fits, with near and far and parallel', () => {
		for (const isParallel of [false, true]) {
			for (const [room, frame] of [[800, size], [520, size], [300, { width: 300, height: 900 }]] as const) {
				const look = fitBaseHalfWorldLook(baseHalfWorldOpeningDirection(), [box.positions], frame, room, isParallel)!;
				assert.strictEqual(isBaseHalfWorldLookParallel(look), isParallel);
				const corners = Array.from({ length: box.positions.length / 3 }, (_, i) => baseHalfWorldPointInView(look, frame, [box.positions[i * 3], box.positions[i * 3 + 1], box.positions[i * 3 + 2]])!);
				const xs = corners.map(corner => corner.x), ys = corners.map(corner => corner.y);
				const spanX = Math.max(...xs) - Math.min(...xs), spanY = Math.max(...ys) - Math.min(...ys);
				// The picture scales by the lesser of the two shares, so one side fills its share and the other no more.
				near(Math.max(spanX / room, spanY / frame.height), BASEHALF_WORLD_PICTURE_FILL, 1e-6);
				near((Math.max(...xs) + Math.min(...xs)) / 2, room / 2, 1e-6);
				near((Math.max(...ys) + Math.min(...ys)) / 2, frame.height / 2, 1e-6);
			}
		}
	});

	test('the eye of a fitted look is three and a half radii from the middle of the bodies, however wide the view is', () => {
		// The way from the middle of the box to its farthest corner.
		const radius = Math.hypot(50, 35, 15);
		for (const frame of [size, { width: 300, height: 900 }, { width: 1400, height: 240 }]) {
			const look = fitBaseHalfWorldLook({ turn: 0.4, tilt: 0.3 }, [box.positions], frame)!;
			near(baseHalfWorldEyeDistance(look), radius * BASEHALF_WORLD_EYE_RADII, 1e-9);
			near((look.center[0] - 0) * Math.cos(0.3) * Math.cos(0.4) + look.center[1] * Math.cos(0.3) * Math.sin(0.4) + (look.center[2] - 15) * Math.sin(0.3), 0, 1e-9);
			nearAll(look.center, fitBaseHalfWorldLook({ turn: 0.4, tilt: 0.3 }, [box.positions], size)!.center, 1e-4);
		}
	});

	test('what is nearer to the eye is drawn larger, and in a parallel look as large', () => {
		const { toEye, right } = baseHalfWorldLookAxes(opening);
		const at = (look: IBaseHalfWorldLook, towards: number, beside: number): BaseHalfWorldVec3 => [0, 1, 2].map(axis => look.center[axis] + toEye[axis] * towards + right[axis] * beside) as [number, number, number];
		const length = (look: IBaseHalfWorldLook, towards: number) => inView(look, at(look, towards, 5)).x - inView(look, at(look, towards, -5)).x;
		const far = baseHalfWorldEyeDistance(opening);
		near(length(opening, 0), 10 * opening.scale);
		// Half way to the eye it is twice as large, and as far again behind the middle half as large.
		near(length(opening, far / 2), 20 * opening.scale);
		near(length(opening, -far), 5 * opening.scale);
		near(length(parallel, 200), length(parallel, -200));
		near(inView(opening, at(opening, far / 2, 3)).scale, 2 * opening.scale);
		near(baseHalfWorldScaleAt(opening, at(opening, far / 2, 3))!, 2 * opening.scale);
		near(baseHalfWorldScaleAt(parallel, at(parallel, 1e6, 3))!, parallel.scale);
	});

	test('a point behind the eye, or nearer to it than a hundredth of the way, is not in the view', () => {
		const { toEye } = baseHalfWorldLookAxes(opening);
		const far = baseHalfWorldEyeDistance(opening);
		const towards = (share: number): BaseHalfWorldVec3 => [0, 1, 2].map(axis => opening.center[axis] + toEye[axis] * far * share) as [number, number, number];
		assert.ok(baseHalfWorldPointInView(opening, size, towards(1 - BASEHALF_WORLD_NEAREST)));
		assert.deepStrictEqual([1 - BASEHALF_WORLD_NEAREST / 2, 1, 1.5].map(share => baseHalfWorldPointInView(opening, size, towards(share))), [undefined, undefined, undefined]);
		assert.deepStrictEqual([1 - BASEHALF_WORLD_NEAREST / 2, 1, 1.5].map(share => baseHalfWorldScaleAt(opening, towards(share))), [undefined, undefined, undefined]);
	});

	test('what a look was fitted to is in the view, and in the room it was fitted to; a point that leaves them, or is not before the eye, is not', () => {
		const high = boxMesh([0, 0, 0], [10, 10, 260]);
		for (const look of [opening, parallel]) {
			assert.deepStrictEqual([isBaseHalfWorldInView(look, [box.positions], size), isBaseHalfWorldInView(look, [box.positions, high.positions], size), isBaseHalfWorldInView(look, [], size)], [true, false, true]);
			// The box fills 84 % of the view: at 110 % it is in the view still, and at 130 % it is not.
			assert.deepStrictEqual([1.1, 1.3].map(factor => isBaseHalfWorldInView(zoomBaseHalfWorldLook(look, factor, look.center, limits), [box.positions], size)), [true, false]);
			// A panel lies over the right of the view.
			const room = 520;
			assert.deepStrictEqual([fitBaseHalfWorldLook(look, [box.positions], size, room, isBaseHalfWorldLookParallel(look))!, look].map(each => isBaseHalfWorldInView(each, [box.positions], size, room)), [true, false]);
		}
		const behind = new Float32Array([5000, -5000, 5000]);
		assert.strictEqual(isBaseHalfWorldInView(opening, [behind], size), false);
	});

	test('nothing is fitted without bodies or without room', () => {
		for (const isParallel of [false, true]) {
			assert.strictEqual(fitBaseHalfWorldLook(baseHalfWorldOpeningDirection(), [], size, size.width, isParallel), undefined);
			assert.strictEqual(fitBaseHalfWorldLook(baseHalfWorldOpeningDirection(), [box.positions], { width: 0, height: 600 }, 0, isParallel), undefined);
			// A body that is a point has a look all the same.
			const point = fitBaseHalfWorldLook(baseHalfWorldOpeningDirection(), [new Float32Array([3, 4, 5])], size, size.width, isParallel)!;
			assert.ok([point.scale, ...point.center].every(Number.isFinite) && !Number.isNaN(point.focal));
			nearAll(point.center, [3, 4, 5], 1e-6);
		}
	});

	test('a turn keeps z up and the point it turns about where it is in the view', () => {
		for (const start of [opening, parallel]) {
			let look = start;
			const pivot: BaseHalfWorldVec3 = [40, 20, 30];
			for (const [dx, dy] of [[120, 0], [-35, 60], [400, -900], [-1000, 300], [7, 7]]) {
				const before = inView(look, pivot), middle = look.center;
				look = turnBaseHalfWorldLook(look, dx, dy, pivot);
				const axes = baseHalfWorldLookAxes(look);
				// To the right stays level, and up in the view never points down in the world.
				near(axes.right[2], 0);
				assert.ok(axes.up[2] > 0, `up is ${axes.up}`);
				near(Math.hypot(...axes.right), 1);
				near(Math.hypot(...axes.up), 1);
				near(axes.right[0] * axes.up[0] + axes.right[1] * axes.up[1] + axes.right[2] * axes.up[2], 0);
				const after = inView(look, pivot);
				near(after.x, before.x, 1e-6);
				near(after.y, before.y, 1e-6);
				near(after.towardsEye, before.towardsEye, 1e-6);
				assert.ok(Math.hypot(look.center[0] - middle[0], look.center[1] - middle[1], look.center[2] - middle[2]) > 0);
				assert.deepStrictEqual([look.scale, look.focal], [start.scale, start.focal]);
			}
			// About nothing else it turns about the middle of the view.
			const about = turnBaseHalfWorldLook(start, 90, 20);
			assert.deepStrictEqual(about.center.map(value => Math.round(value * 1e6)), start.center.map(value => Math.round(value * 1e6)));
		}
	});

	test('a drag to the right carries the front of the world to the right, and a drag down tilts its top towards the eye', () => {
		for (const focal of [1000, Infinity]) {
			const start: IBaseHalfWorldLook = { turn: -Math.PI / 2, tilt: 0.3, center: [0, 0, 0], scale: 2, focal };
			// Seen from the front, the point nearest to the eye is at the middle; after the drag it is right of it.
			const front: BaseHalfWorldVec3 = [0, -10, 0];
			near(inView(start, front).x, size.width / 2);
			assert.ok(inView(turnBaseHalfWorldLook(start, 40, 0), front).x > size.width / 2);
			assert.ok(turnBaseHalfWorldLook(start, 0, 40).tilt > start.tilt);
		}
	});

	test('a tilt stops before the eye stands straight above or below', () => {
		const start: IBaseHalfWorldLook = { turn: 0.4, tilt: 0, center: [0, 0, 0], scale: 1, focal: 900 };
		near(turnBaseHalfWorldLook(start, 0, 100000).tilt, BASEHALF_WORLD_TILT_LIMIT);
		near(turnBaseHalfWorldLook(start, 0, -100000).tilt, -BASEHALF_WORLD_TILT_LIMIT);
		assert.ok(BASEHALF_WORLD_TILT_LIMIT < Math.PI / 2);
		// A turn about z goes round without an end, and stays between a half turn either way.
		const round = turnBaseHalfWorldLook(start, 100000, 0).turn;
		assert.ok(round >= -Math.PI && round <= Math.PI);
	});

	test('a zoom keeps the point it is about where it is, and draws it that many times as large', () => {
		for (const start of [opening, parallel]) {
			const look = turnBaseHalfWorldLook(start, 50, -20);
			for (const point of [baseHalfWorldPlaceAt(look, size, { x: 610, y: 140 }), baseHalfWorldPlaceAt(look, size, { x: 200, y: 400 }, 40)]) {
				const before = inView(look, point);
				for (const factor of [1.3, 0.4, 7]) {
					const zoomed = zoomBaseHalfWorldLook(look, factor, point, limits);
					near(zoomed.scale, look.scale * factor);
					const now = inView(zoomed, point);
					near(now.x, before.x, 1e-6);
					near(now.y, before.y, 1e-6);
					near(now.scale, before.scale * factor, 1e-6);
					assert.deepStrictEqual([zoomed.turn, zoomed.tilt, zoomed.focal], [look.turn, look.tilt, look.focal]);
				}
			}
		}
	});

	test('a zoom stops at the smallest and the largest scale', () => {
		const look: IBaseHalfWorldLook = { turn: 0, tilt: 0.5, center: [0, 0, 0], scale: 4, focal: 800 };
		const within = { min: 2, max: 8 };
		const about: BaseHalfWorldVec3 = [1, 2, 3];
		assert.strictEqual(zoomBaseHalfWorldLook(look, 100, about, within).scale, 8);
		assert.strictEqual(zoomBaseHalfWorldLook(look, 0.001, about, within).scale, 2);
		// At an end, and for a factor that is no size, the look is the one it was.
		assert.strictEqual(zoomBaseHalfWorldLook({ ...look, scale: 8 }, 2, about, within).scale, 8);
		assert.strictEqual(zoomBaseHalfWorldLook(look, NaN, about, within), look);
		assert.strictEqual(zoomBaseHalfWorldLook(look, 0, about, within), look);
	});

	test('a pan carries what is as large as the scale it is given by the pixels asked', () => {
		for (const start of [opening, parallel]) {
			const look = turnBaseHalfWorldLook(start, -80, 30);
			for (const point of [[12, -7, 22], [40, 30, 0], [-45, 10, 30]] as BaseHalfWorldVec3[]) {
				const before = inView(look, point);
				const after = inView(panBaseHalfWorldLook(look, 37, -12, before.scale), point);
				near(after.x - before.x, 37, 1e-8);
				near(after.y - before.y, -12, 1e-8);
				near(after.towardsEye, before.towardsEye, 1e-9);
			}
			// Without a scale it is what is as far as the middle.
			const middle = inView(panBaseHalfWorldLook(look, 37, -12), look.center);
			nearAll([middle.x, middle.y], [size.width / 2 + 37, size.height / 2 - 12], 1e-8);
		}
	});

	test('the line through a place of the view meets the points that are drawn there', () => {
		for (const start of [opening, parallel]) {
			const look = turnBaseHalfWorldLook(start, 33, 21);
			const boxes = [{ min: [-50, -35, 0] as const, max: [50, 35, 30] as const }];
			const depths = baseHalfWorldDepths(look, boxes);
			for (let i = 0; i < box.positions.length; i += 3) {
				const corner: BaseHalfWorldVec3 = [box.positions[i], box.positions[i + 1], box.positions[i + 2]];
				const place = inView(look, corner);
				const ray = baseHalfWorldRayAt(look, size, place, depths.towards + 1);
				near(Math.hypot(...ray.direction), 1);
				const from = [0, 1, 2].map(axis => corner[axis] - ray.origin[axis]);
				const along = from[0] * ray.direction[0] + from[1] * ray.direction[1] + from[2] * ray.direction[2];
				// The ray starts before the corner, and the corner is on it.
				assert.ok(along > 0);
				near(Math.hypot(...from.map((value, axis) => value - ray.direction[axis] * along)), 0, 1e-6);
				// The way to the eye from the corner is the ray's, the other way round.
				nearAll(baseHalfWorldToEyeFrom(look, corner), ray.direction.map(value => -value), 1e-6);
				// The place of the view at the corner's depth is the corner.
				nearAll(baseHalfWorldPlaceAt(look, size, place, place.towardsEye), corner, 1e-6);
			}
		}
	});

	test('a ray that starts as far towards the eye as it can starts where the nearest is drawn', () => {
		const ray = baseHalfWorldRayAt(opening, size, { x: 120, y: 80 }, Infinity);
		const { toEye } = baseHalfWorldLookAxes(opening);
		const towards = [0, 1, 2].reduce((sum, axis) => sum + (ray.origin[axis] - opening.center[axis]) * toEye[axis], 0);
		near(towards, baseHalfWorldEyeDistance(opening) * (1 - BASEHALF_WORLD_NEAREST), 1e-6);
	});

	test('the depths are how far the bodies reach to the eye and away from it, and never less than the middle', () => {
		const look: IBaseHalfWorldLook = { turn: 0, tilt: 0, center: [10, 0, 0], scale: 1, focal: Infinity };
		assert.deepStrictEqual(baseHalfWorldDepths(look, [{ min: [-5, 0, 0], max: [30, 1, 1] }]), { towards: 20, away: 15 });
		assert.deepStrictEqual(baseHalfWorldDepths(look, [{ min: [12, 0, 0], max: [30, 1, 1] }]), { towards: 20, away: 0 });
		assert.deepStrictEqual(baseHalfWorldDepths(look, []), { towards: 0, away: 0 });
	});

	test('a look along an axis is parallel and straight, with x to the right from above and z up from the sides', () => {
		const of = (axis: 0 | 1 | 2, sign: 1 | -1) => baseHalfWorldLookAxes(baseHalfWorldAxisDirection({ axis, sign }));
		const ends: [IBaseHalfWorldAxisEnd, BaseHalfWorldVec3, BaseHalfWorldVec3][] = [
			// From above, x is to the right and y up; from below, x is to the right and y down.
			[{ axis: 2, sign: 1 }, [1, 0, 0], [0, 1, 0]],
			[{ axis: 2, sign: -1 }, [1, 0, 0], [0, -1, 0]],
			[{ axis: 0, sign: 1 }, [0, 1, 0], [0, 0, 1]],
			[{ axis: 0, sign: -1 }, [0, -1, 0], [0, 0, 1]],
			[{ axis: 1, sign: 1 }, [-1, 0, 0], [0, 0, 1]],
			[{ axis: 1, sign: -1 }, [1, 0, 0], [0, 0, 1]]
		];
		for (const [end, right, up] of ends) {
			const axes = of(end.axis, end.sign);
			nearAll(axes.right, right);
			nearAll(axes.up, up);
			nearAll(axes.toEye, [0, 1, 2].map(axis => axis === end.axis ? end.sign : 0));
			const look = fitBaseHalfWorldLook(baseHalfWorldAxisDirection(end), [box.positions], size, size.width, true)!;
			assert.deepStrictEqual(baseHalfWorldAxisOfLook(look), end);
			// Two bars of one length, one behind the other, are drawn as long.
			const beside = (end.axis + 1) % 3;
			const bar = (away: number) => [0, 10].map(along => inView(look, [0, 1, 2].map(axis => axis === end.axis ? away : axis === beside ? along : 0) as [number, number, number]));
			const long = (away: number) => { const [from, to] = bar(away); return Math.hypot(to.x - from.x, to.y - from.y); };
			near(long(-20), long(20));
			near(long(20), 10 * look.scale);
		}
		// A look with near and far is along no axis, and neither is a parallel one that is not straight.
		assert.strictEqual(baseHalfWorldAxisOfLook({ ...opening, ...baseHalfWorldAxisDirection({ axis: 0, sign: 1 }) }), undefined);
		assert.strictEqual(baseHalfWorldAxisOfLook(parallel), undefined);
	});

	test('a look from another direction has the point it is about where it was', () => {
		const pivot: BaseHalfWorldVec3 = [20, -10, 25];
		const before = inView(opening, pivot);
		const after = inView(baseHalfWorldLookFrom(opening, { turn: 2, tilt: -0.4 }, pivot), pivot);
		nearAll([after.x, after.y, after.towardsEye], [before.x, before.y, before.towardsEye], 1e-6);
	});

	test('the looks on the way to another begin with the one and end with the other, and keep what both show in the view', () => {
		// The look at a small part of the box, from the direction of the opening.
		const part = new Float32Array([40, 30, 20, 45, 34, 28, 42, 31, 22]);
		const to = fitBaseHalfWorldLook(opening, [part], size)!;
		const same = (a: IBaseHalfWorldLook, b: IBaseHalfWorldLook, tolerance: number) => nearAll([a.turn, a.tilt, a.scale, ...a.center, a.focal], [b.turn, b.tilt, b.scale, ...b.center, b.focal], tolerance);
		same(baseHalfWorldLookBetween(opening, to, 0), opening, 1e-6);
		assert.strictEqual(baseHalfWorldLookBetween(opening, to, 1), to);
		let scale = opening.scale;
		for (const share of [0.2, 0.4, 0.6, 0.8]) {
			const look = baseHalfWorldLookBetween(opening, to, share);
			assert.ok(look.scale > scale && look.scale < to.scale);
			scale = look.scale;
			const { left, right, top, bottom } = outline(look, part);
			assert.ok(left > 0 && right < size.width && top > 0 && bottom < size.height, `${left} ${right} ${top} ${bottom} at ${share}`);
		}
		// Looks of one size go straight from the one middle to the other.
		const beside = panBaseHalfWorldLook(opening, 100, 0);
		nearAll(baseHalfWorldLookBetween(opening, beside, 0.5).center, [0, 1, 2].map(axis => (opening.center[axis] + beside.center[axis]) / 2), 1e-9);
	});

	test('a look that goes along an axis keeps the point it is about in its place, and loses near and far on the way', () => {
		const pivot: BaseHalfWorldVec3 = [20, -10, 25];
		const direction = baseHalfWorldAxisDirection({ axis: 2, sign: 1 });
		const to: IBaseHalfWorldLook = { ...baseHalfWorldLookFrom(opening, direction, pivot), focal: Infinity };
		const focals: number[] = [];
		for (const share of [0.25, 0.5, 0.75]) {
			const look = baseHalfWorldLookBetween(opening, to, share, pivot);
			const { right, up } = baseHalfWorldLookAxes(look);
			const from = [0, 1, 2].map(axis => pivot[axis] - look.center[axis]);
			const of = baseHalfWorldLookAxes(opening), start = [0, 1, 2].map(axis => pivot[axis] - opening.center[axis]);
			for (const [now, then] of [[right, of.right], [up, of.up]]) {
				near(now.reduce((sum, value, axis) => sum + value * from[axis], 0), then.reduce((sum, value, axis) => sum + value * start[axis], 0), 1e-9);
			}
			focals.push(look.focal);
		}
		assert.ok(opening.focal < focals[0] && focals[0] < focals[1] && focals[1] < focals[2] && focals[2] < Infinity, focals.join(' '));
		// It turns the shorter way round.
		const half = baseHalfWorldLookBetween({ ...opening, turn: 3 }, { ...opening, turn: -3 }, 0.5);
		near(Math.abs(half.turn), Math.PI, 1e-9);
	});

	test('the same look with its middle in another plane shows every point where it was', () => {
		for (const look of [opening, parallel]) {
			for (const point of [[20, -10, 25], [-50, 35, 0], [0, 0, 60]] as const) {
				const moved = baseHalfWorldLookThrough(look, point);
				for (const corner of [[50, 35, 30], [-50, -35, 0], point] as const) {
					const before = inView(look, corner), after = inView(moved, corner);
					nearAll([after.x, after.y, after.scale], [before.x, before.y, before.scale], 1e-6);
				}
				// What is at the point is in the plane of the middle now, at the scale of the look.
				near(inView(moved, point).towardsEye, 0, 1e-9);
				near(inView(moved, point).scale, moved.scale, 1e-9);
				assert.strictEqual(moved.focal, look.focal);
			}
		}
		// A point behind the eye leaves the look as it is.
		const { toEye } = baseHalfWorldLookAxes(opening);
		const behind = baseHalfWorldEyeDistance(opening) * 1.5;
		assert.strictEqual(baseHalfWorldLookThrough(opening, [0, 1, 2].map(axis => opening.center[axis] + toEye[axis] * behind) as [number, number, number]), opening);
	});

	test('the ends of the axes lie in the corner\'s figure as they lie in the view, the farthest first', () => {
		// From above: x to the right, y up, and z towards the eye.
		const above = baseHalfWorldAxisEnds(baseHalfWorldAxisDirection({ axis: 2, sign: 1 }));
		const end = (ends: typeof above, axis: number, sign: number) => ends.find(each => each.axis === axis && each.sign === sign)!;
		nearAll([end(above, 0, 1).x, end(above, 0, 1).y, end(above, 1, 1).x, end(above, 1, 1).y, end(above, 2, 1).x, end(above, 2, 1).y], [1, 0, 0, -1, 0, 0], 1e-12);
		nearAll([end(above, 0, -1).x, end(above, 1, -1).y, end(above, 2, 1).towardsEye, end(above, 2, -1).towardsEye], [-1, 1, 1, -1], 1e-12);
		assert.deepStrictEqual([above.length, above[0].axis, above[0].sign, above[5].axis, above[5].sign], [6, 2, -1, 2, 1]);
		// The opening look: from the front, the right, and above, all three axes are seen to come towards the eye or go away from it as they do.
		const ends = baseHalfWorldAxisEnds(baseHalfWorldOpeningDirection());
		assert.deepStrictEqual(ends.map(each => each.towardsEye), [...ends.map(each => each.towardsEye)].sort((one, other) => one - other));
		assert.ok(end(ends, 0, 1).x > 0 && end(ends, 1, 1).x > 0 && end(ends, 2, 1).y < 0 && end(ends, 0, 1).towardsEye > 0 && end(ends, 1, 1).towardsEye < 0 && end(ends, 2, 1).towardsEye > 0, JSON.stringify(ends));
		// Each end is where a point of its axis lies in a view, for its length.
		const look: IBaseHalfWorldLook = { turn: 0.7, tilt: -0.3, center: [0, 0, 0], scale: 30, focal: Infinity };
		for (const each of baseHalfWorldAxisEnds(look)) {
			const point = [0, 1, 2].map(axis => axis === each.axis ? each.sign : 0) as [number, number, number];
			const place = inView(look, point);
			nearAll([each.x, each.y, each.towardsEye], [(place.x - size.width / 2) / 30, (place.y - size.height / 2) / 30, place.towardsEye], 1e-9);
		}
	});

	test('the zoom reads as a share of the fitted size', () => {
		const look: IBaseHalfWorldLook = { turn: 0, tilt: 0, center: [0, 0, 0], scale: 5, focal: 800 };
		assert.deepStrictEqual([
			formatBaseHalfWorldZoom(baseHalfWorldZoom(look, 5)),
			formatBaseHalfWorldZoom(baseHalfWorldZoom(look, 4)),
			formatBaseHalfWorldZoom(baseHalfWorldZoom(look, 80)),
			formatBaseHalfWorldZoom(baseHalfWorldZoom(look, 0))
		], ['100%', '125%', '6.3%', '100%']);
	});
});
