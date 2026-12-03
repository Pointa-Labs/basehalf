/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import * as assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BASEHALF_WORLD_EYE_RADII, fitBaseHalfWorldEye, IBaseHalfWorldEye } from '../../common/basehalfWorldEye.js';
import { baseHalfWorldViewAxes } from '../../common/basehalfWorldPicture.js';
import { boxMesh } from './basehalfWorldTestMeshes.js';

const near = (actual: number, expected: number, tolerance = 1e-9) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not ${expected}`);

suite('BaseHalf: the eye that sees a world with near and far', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const axes = baseHalfWorldViewAxes('iso');

	/** The outline of points as an eye sees them, in units of the frame from its middle. */
	function outline(eye: IBaseHalfWorldEye, positions: readonly Float32Array[]) {
		const bounds = { left: Infinity, right: -Infinity, bottom: Infinity, top: -Infinity };
		for (const points of positions) {
			for (let i = 0; i < points.length; i += 3) {
				const from = [0, 1, 2].map(axis => points[i + axis] - eye.center[axis]);
				const along = (axis: readonly number[]) => from.reduce((sum, value, index) => sum + value * axis[index], 0);
				const larger = eye.focal / (eye.distance - along(axes.toEye));
				bounds.left = Math.min(bounds.left, along(axes.right) * larger);
				bounds.right = Math.max(bounds.right, along(axes.right) * larger);
				bounds.bottom = Math.min(bounds.bottom, along(axes.up) * larger);
				bounds.top = Math.max(bounds.top, along(axes.up) * larger);
			}
		}
		return bounds;
	}

	test('the eye stands its radii from the middle of the points, with their outline in the middle and as large as it fits', () => {
		const bodies = [
			[boxMesh([-50, -35, 0], [50, 35, 30]).positions],
			[boxMesh([0, 0, 0], [2, 300, 4]).positions, boxMesh([-40, 10, 60], [-30, 20, 90]).positions],
			[boxMesh([1000, 1000, 1000], [1001, 1001, 1001]).positions]
		];
		for (const positions of bodies) {
			for (const frame of [{ width: 400, height: 300 }, { width: 200, height: 900 }, { width: 1200, height: 120 }]) {
				const eye = fitBaseHalfWorldEye(axes, positions, frame, 0.86)!;
				const min = [0, 1, 2].map(axis => Math.min(...positions.flatMap(points => [...points].filter((_, index) => index % 3 === axis))));
				const max = [0, 1, 2].map(axis => Math.max(...positions.flatMap(points => [...points].filter((_, index) => index % 3 === axis))));
				near(eye.distance, Math.hypot(...[0, 1, 2].map(axis => (max[axis] - min[axis]) / 2)) * BASEHALF_WORLD_EYE_RADII, 1e-2 * eye.distance * (positions.length - 1) * 30 + 1e-6 * eye.distance);
				const { left, right, bottom, top } = outline(eye, positions);
				near(left + right, 0, 1e-4);
				near(bottom + top, 0, 1e-4);
				near(Math.max((right - left) / frame.width, (top - bottom) / frame.height), 0.86, 1e-6);
			}
		}
	});

	test('where the eye is does not depend on the proportions of the frame', () => {
		const positions = [boxMesh([-50, -35, 0], [50, 35, 30]).positions, boxMesh([60, 60, 0], [70, 80, 100]).positions];
		const eyes = [{ width: 400, height: 300 }, { width: 200, height: 900 }, { width: 1200, height: 120 }].map(frame => fitBaseHalfWorldEye(axes, positions, frame, 0.86)!);
		for (const eye of eyes) {
			near(eye.distance, eyes[0].distance);
			eye.center.forEach((value, axis) => near(value, eyes[0].center[axis], 1e-4));
		}
	});

	test('the middle of the outline lies as far to the left as it is asked to', () => {
		const positions = [boxMesh([-50, -35, 0], [50, 35, 30]).positions];
		const eye = fitBaseHalfWorldEye(axes, positions, { width: 400, height: 300 }, 0.86, 120)!;
		const { left, right } = outline(eye, positions);
		near((left + right) / 2, -120, 1e-4);
	});

	test('no points have no eye, and a point has one', () => {
		assert.strictEqual(fitBaseHalfWorldEye(axes, [], { width: 400, height: 300 }, 0.86), undefined);
		assert.strictEqual(fitBaseHalfWorldEye(axes, [new Float32Array(0)], { width: 400, height: 300 }, 0.86), undefined);
		const eye = fitBaseHalfWorldEye(axes, [new Float32Array([1, 2, 3])], { width: 400, height: 300 }, 0.86)!;
		assert.ok([eye.distance, eye.focal, ...eye.center].every(Number.isFinite) && eye.distance > 0);
	});
});
