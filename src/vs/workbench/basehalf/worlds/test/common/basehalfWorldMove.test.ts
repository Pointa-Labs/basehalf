/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import * as assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { BaseHalfWorldVec3 } from '../../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { boxMesh } from '../../../../../platform/basehalfWorlds/test/common/basehalfWorldTestMeshes.js';
import { baseHalfWorldOpeningDirection, baseHalfWorldPointInView, IBaseHalfWorldLook } from '../../common/basehalfWorldLook.js';
import {
	BASEHALF_WORLD_ARROW_GAP,
	BASEHALF_WORLD_ARROW_HEAD,
	BASEHALF_WORLD_ARROW_LENGTH,
	BASEHALF_WORLD_AXES,
	baseHalfWorldArrowAt,
	baseHalfWorldArrows,
	baseHalfWorldAxisInView,
	baseHalfWorldAxisShare,
	baseHalfWorldBoxMiddle,
	baseHalfWorldMoveAlongAxis,
	formatBaseHalfWorldMove,
	snapBaseHalfWorldMove
} from '../../common/basehalfWorldMove.js';

const near = (actual: number, expected: number, tolerance = 1e-9) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not ${expected}`);

suite('BaseHalf: moving an object of a world by an arrow', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const size = { width: 800, height: 600 };
	/** The look a world opens with, four pixels for a millimetre. */
	const opening: IBaseHalfWorldLook = { ...baseHalfWorldOpeningDirection(), center: [0, 0, 15], scale: 4 };
	/** From the front, level: `y` points away from the eye. */
	const front: IBaseHalfWorldLook = { turn: -Math.PI / 2, tilt: 0, center: [0, 0, 0], scale: 4 };
	const along = (axis: number, distance: number, from: BaseHalfWorldVec3 = [0, 0, 0]): BaseHalfWorldVec3 => [from[0] + (axis === 0 ? distance : 0), from[1] + (axis === 1 ? distance : 0), from[2] + (axis === 2 ? distance : 0)];

	test('a millimetre along an axis is as many pixels in the view as the look places it', () => {
		for (const look of [opening, front, { ...opening, turn: 1.1, tilt: -0.4, scale: 9.5 }]) {
			for (const axis of BASEHALF_WORLD_AXES) {
				const from = baseHalfWorldPointInView(look, size, [3, -7, 11]);
				const to = baseHalfWorldPointInView(look, size, along(axis, 1, [3, -7, 11]));
				const inView = baseHalfWorldAxisInView(look, axis);
				near(inView.x, to.x - from.x);
				near(inView.y, to.y - from.y);
			}
		}
		// From the front, `x` runs to the right and `z` up, each by the scale, and `y` is a point.
		assert.deepStrictEqual(BASEHALF_WORLD_AXES.map(axis => Math.round(baseHalfWorldAxisShare(front, axis) * 1e6) / 1e6), [1, 0, 1]);
		near(baseHalfWorldAxisInView(front, 0).x, 4);
		near(baseHalfWorldAxisInView(front, 2).y, -4);
	});

	test('a drag moves an object by the pointer\'s movement laid on the line of the axis', () => {
		for (const look of [opening, { ...opening, turn: 0.3, tilt: 0.9, scale: 2.5 }]) {
			for (const axis of BASEHALF_WORLD_AXES) {
				const inView = baseHalfWorldAxisInView(look, axis);
				// A pointer that follows the arrow moves the object as far as the arrow's place moves under it.
				near(baseHalfWorldMoveAlongAxis(look, axis, inView.x * 12, inView.y * 12), 12);
				near(baseHalfWorldMoveAlongAxis(look, axis, -inView.x * 3.7, -inView.y * 3.7), -3.7);
				// A movement across the arrow moves nothing, and one askew only by its part along it.
				near(baseHalfWorldMoveAlongAxis(look, axis, -inView.y * 50, inView.x * 50), 0);
				near(baseHalfWorldMoveAlongAxis(look, axis, inView.x * 5 - inView.y * 50, inView.y * 5 + inView.x * 50), 5);
			}
		}
		// From the front: 48 pixels to the right are 12 mm along x, 48 up are 12 mm along z.
		near(baseHalfWorldMoveAlongAxis(front, 0, 48, 0), 12);
		near(baseHalfWorldMoveAlongAxis(front, 2, 0, -48), 12);
		// Along an axis that points at the eye nothing moves, however far the pointer goes.
		assert.strictEqual(baseHalfWorldMoveAlongAxis(front, 1, 300, 200), 0);
	});

	test('a drag moves by whole tenths of a millimetre, and by any amount while the zoom key is held', () => {
		assert.deepStrictEqual([12.04, 11.96, 0.04, -0.04, -0.26, 3.25001].map(distance => snapBaseHalfWorldMove(distance, false)), [12, 12, 0, 0, -0.3, 3.3]);
		assert.deepStrictEqual([12.04, 0.04, -0.2600004, 0.00000004].map(distance => snapBaseHalfWorldMove(distance, true)), [12.04, 0.04, -0.26, 0]);
		// No distance is a zero with a sign.
		assert.ok(Object.is(snapBaseHalfWorldMove(-0.01, false), 0));
		assert.deepStrictEqual([12, -0.3, 0, 3.25, 0.30000000000000004].map(formatBaseHalfWorldMove), ['12 mm', '-0.3 mm', '0 mm', '3.25 mm', '0.3 mm']);
	});

	test('the arrows keep their size in the view at every zoom, and an axis that points at the eye has none', () => {
		const origin: BaseHalfWorldVec3 = [10, -5, 20];
		for (const scale of [0.5, 4, 60]) {
			const look = { ...opening, scale };
			const arrows = baseHalfWorldArrows(look, origin);
			assert.deepStrictEqual(arrows.map(arrow => arrow.axis), [0, 1, 2]);
			for (const arrow of arrows) {
				const middle = baseHalfWorldPointInView(look, size, origin);
				const from = baseHalfWorldPointInView(look, size, arrow.from);
				const to = baseHalfWorldPointInView(look, size, arrow.to);
				const share = baseHalfWorldAxisShare(look, arrow.axis);
				near(Math.hypot(to.x - middle.x, to.y - middle.y), BASEHALF_WORLD_ARROW_LENGTH * share, 1e-6);
				near(Math.hypot(from.x - middle.x, from.y - middle.y), BASEHALF_WORLD_ARROW_GAP * share, 1e-6);
				// The head is as wide in the view whichever way the arrow points: it lies flat towards the eye.
				const [left, right] = arrow.head.map(corner => baseHalfWorldPointInView(look, size, corner));
				near(Math.hypot(left.x - right.x, left.y - right.y), BASEHALF_WORLD_ARROW_HEAD.halfWidth * 2, 1e-6);
				near(left.towardsEye, right.towardsEye, 1e-6);
			}
		}
		assert.deepStrictEqual(baseHalfWorldArrows(front, origin).map(arrow => arrow.axis), [0, 2]);
	});

	test('a press takes the arrow whose line is nearest, within its reach, and none elsewhere', () => {
		const origin: BaseHalfWorldVec3 = [0, 0, 15];
		const middle = baseHalfWorldPointInView(opening, size, origin);
		for (const axis of BASEHALF_WORLD_AXES) {
			const inView = baseHalfWorldAxisInView(opening, axis);
			const length = Math.hypot(inView.x, inView.y);
			// Halfway along the arrow, on its line and six pixels beside it.
			const on = { x: middle.x + inView.x / opening.scale * 40, y: middle.y + inView.y / opening.scale * 40 };
			assert.strictEqual(baseHalfWorldArrowAt(opening, size, origin, on), axis);
			assert.strictEqual(baseHalfWorldArrowAt(opening, size, origin, { x: on.x - inView.y / length * 6, y: on.y + inView.x / length * 6 }), axis);
			// Fifteen pixels beside it, and beyond its point, is no arrow.
			assert.strictEqual(baseHalfWorldArrowAt(opening, size, origin, { x: on.x - inView.y / length * 15, y: on.y + inView.x / length * 15 }), undefined);
			assert.strictEqual(baseHalfWorldArrowAt(opening, size, origin, { x: middle.x + inView.x / opening.scale * 100, y: middle.y + inView.y / opening.scale * 100 }), undefined);
		}
		// The middle of the box itself is the object's, not an arrow's: a click there selects a face.
		assert.strictEqual(baseHalfWorldArrowAt(opening, size, origin, middle), undefined);
		assert.strictEqual(baseHalfWorldArrowAt(opening, size, origin, { x: 5, y: 5 }), undefined);
	});

	test('the arrows are at the middle of the box that holds the body', () => {
		assert.deepStrictEqual(baseHalfWorldBoxMiddle(boxMesh([-50, -35, 30], [50, 35, 32]).positions), [0, 0, 31]);
		assert.deepStrictEqual(baseHalfWorldBoxMiddle(boxMesh([10, 0, 0], [20, 4, 6]).positions), [15, 2, 3]);
		assert.strictEqual(baseHalfWorldBoxMiddle(new Float32Array(0)), undefined);
	});
});
