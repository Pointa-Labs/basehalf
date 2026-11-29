/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { BASEHALF_WORLD_TRAIL_KEPT_MOST } from '../../../../../platform/basehalfWorlds/common/basehalfWorldTrails.js';
import { BaseHalfWorldDrawnTrail } from '../../common/basehalfWorldRunTrails.js';

/**
 * A trail as the world view draws it (docs/specs/world-running.md, "A run in
 * the world view", "A trail", criterion 25): the points told of it in a
 * buffer whose drawn range grows, the stretch being made written after them,
 * and what a Stop, a Run, a new start, and Escape do to it.
 */
suite('BaseHalf worlds: the buffer of a trail that grows (D189)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	/** Points as a frame tells them: four numbers each, the last 1 where the point begins a polyline. */
	const told = (...points: readonly (readonly number[])[]) => new Float32Array(points.flat());
	/** The points a trail draws, each with whether it begins a polyline, to the figures of the numbers a frame tells. */
	const drawn = (trail: BaseHalfWorldDrawnTrail) => Array.from({ length: trail.count }, (_, point) => [...trail.points.subarray(point * 4, point * 4 + 4)].map(value => Math.round(value * 1e6) / 1e6));

	test('the points kept are added after those before, the stretch being made written after them in place of the last, and the point after the last begins a polyline', () => {
		const trail = new BaseHalfWorldDrawnTrail();
		assert.deepStrictEqual([trail.count, trail.box, trail.points[3]], [0, undefined, 1]);
		trail.grow(told([10, 10, 0.2, 1]), told([30, 10, 0.2, 0], [30, 20, 0.2, 0]));
		assert.deepStrictEqual([trail.kept, trail.count, trail.changed, trail.polylines, drawn(trail)], [1, 3, 0, 1, [[10, 10, 0.2, 1], [30, 10, 0.2, 0], [30, 20, 0.2, 0]]]);
		assert.deepStrictEqual([...trail.points.subarray(12, 16)], [0, 0, 0, 1]);
		trail.taken();
		// The corner is kept, and the stretch stands shorter after it: what was drawn before it stays as it was.
		trail.grow(told([30, 10, 0.2, 0]), told([30, 15, 0.2, 0]));
		assert.deepStrictEqual([trail.kept, trail.count, trail.changed, drawn(trail)], [2, 3, 1, [[10, 10, 0.2, 1], [30, 10, 0.2, 0], [30, 15, 0.2, 0]]]);
		trail.taken();
		// A new polyline, which begins after the stretch was made; and the stretch being made gone.
		trail.grow(told([30, 30, 0.2, 0], [10, 10, 0.4, 1]), told());
		assert.deepStrictEqual([trail.kept, trail.count, trail.changed, trail.polylines, trail.box], [4, 4, 2, 2, { min: [10, 10, Math.fround(0.2)], max: [30, 30, Math.fround(0.4)] }]);
		assert.deepStrictEqual([...trail.points.subarray(16, 20)], [0, 0, 0, 1]);
		trail.taken();
		assert.strictEqual(trail.changed, Infinity);
	});

	test('Stop keeps the stretch being made, Run draws on after it, a new start puts it back as it was at Run, and Escape takes it all away', () => {
		const trail = new BaseHalfWorldDrawnTrail();
		trail.grow(told([0, 0, 0, 1]), told([5, 0, 0, 0]));
		// Stop: what stands is kept.
		trail.settle();
		assert.deepStrictEqual([trail.kept, trail.count], [2, 2]);
		// Run again: the next run's points follow.
		trail.begin();
		trail.grow(told([0, 5, 0, 1], [5, 5, 0, 0]), told());
		assert.deepStrictEqual([trail.count, trail.polylines], [4, 2]);
		trail.taken();
		// A new start: back as it was at Run, and the point after the last begins a polyline again.
		trail.back();
		assert.deepStrictEqual([trail.count, trail.polylines, trail.changed, drawn(trail), [...trail.points.subarray(8, 12)]], [2, 1, 2, [[0, 0, 0, 1], [5, 0, 0, 0]], [0, 0, 0, 1]]);
		assert.deepStrictEqual(trail.box, { min: [0, 0, 0], max: [5, 0, 0] });
		trail.taken();
		trail.clear();
		assert.deepStrictEqual([trail.count, trail.kept, trail.changed, trail.box, trail.polylines, trail.points[3]], [0, 0, 0, undefined, 0, 1]);
	});

	test('a trail draws its first 100,000 points kept and no more, without the stretch being made after them', () => {
		const trail = new BaseHalfWorldDrawnTrail();
		const many = new Float32Array((BASEHALF_WORLD_TRAIL_KEPT_MOST - 1) * 4);
		for (let point = 0; point < BASEHALF_WORLD_TRAIL_KEPT_MOST - 1; point++) {
			many.set([point * 0.1, point % 2, 0.2, point === 0 ? 1 : 0], point * 4);
		}
		trail.grow(many, told([1, 1, 1, 0]));
		assert.deepStrictEqual([trail.kept, trail.count], [BASEHALF_WORLD_TRAIL_KEPT_MOST - 1, BASEHALF_WORLD_TRAIL_KEPT_MOST]);
		trail.grow(told([2, 2, 0.2, 0], [3, 3, 0.2, 0]), told([4, 4, 0.2, 0]));
		assert.deepStrictEqual([trail.kept, trail.count, drawn(trail).at(-1)], [BASEHALF_WORLD_TRAIL_KEPT_MOST, BASEHALF_WORLD_TRAIL_KEPT_MOST, [2, 2, 0.2, 0]]);
		assert.strictEqual(trail.points[BASEHALF_WORLD_TRAIL_KEPT_MOST * 4 + 3], 1);
	});
});
