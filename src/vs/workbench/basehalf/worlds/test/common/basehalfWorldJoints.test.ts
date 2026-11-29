/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { BaseHalfWorldVec3, IBaseHalfWorld } from '../../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { placementOf, rigidOf } from '../../../../../platform/basehalfWorlds/common/basehalfWorldPlacements.js';
import { readBaseHalfWorld } from '../../../../../platform/basehalfWorlds/common/basehalfWorldReader.js';
import { applyBaseHalfWorldMatrix, BaseHalfWorldJointValues, baseHalfWorldJoints, baseHalfWorldJointStep, baseHalfWorldPlacementMatrix, baseHalfWorldPose, formatBaseHalfWorldJointValue, invertBaseHalfWorldMatrix, isBaseHalfWorldMatrixIdentity, snapBaseHalfWorldJointValue } from '../../common/basehalfWorldJoints.js';

/** A lid that turns about a hinge along its back edge by `open`, a slide moved along `x` by `slide`, and a box that `width` sizes. */
const CASE = `{
	"world": 1,
	"parameters": { "open": { "value": 0, "range": [0, 120] }, "slide": { "value": 5, "range": [0, 40] }, "width": 20 },
	"objects": [
		{ "name": "base", "steps": [{ "name": "body", "do": "box", "from": [0, 0, 0], "to": ["width", 30, 10] }] },
		{ "name": "lid", "rotate": [0, 0, 90], "at": [40, 0, 0], "steps": [{ "name": "plate", "do": "box", "from": [0, 0, 10], "to": [40, 30, 12] }],
			"turn": { "around": "-x", "at": [0, 30, 10], "angle": "open" } },
		{ "name": "drawer", "at": ["slide", 0, 0], "steps": [{ "name": "tray", "do": "box", "from": [0, 0, 0], "to": [10, 10, 5] }] }
	]
}`;

function read(set?: Record<string, number>): IBaseHalfWorld {
	const reading = readBaseHalfWorld(CASE, set ? { set: new Map(Object.entries(set)) } : {});
	assert.deepStrictEqual(reading.errors, undefined);
	return reading.world!;
}

function near(actual: readonly number[], expected: readonly number[]): void {
	assert.ok(actual.length === expected.length && actual.every((value, index) => Math.abs(value - expected[index]) < 1e-9), `${actual} is not ${expected}`);
}

suite('BaseHalf: the joints of a world in its view (D181)', () => {
	const store = ensureNoDisposablesAreLeakedInTestSuite();

	test('a joint is a parameter of the world\'s own file with a range, in the order of the file', () => {
		assert.deepStrictEqual(baseHalfWorldJoints(read()), [{ name: 'open', from: 0, to: 120, value: 0 }, { name: 'slide', from: 0, to: 40, value: 5 }]);
		// A parameter set from outside is the joint's value there.
		assert.deepStrictEqual(baseHalfWorldJoints(read({ open: 30 }))[0], { name: 'open', from: 0, to: 120, value: 30 });
		// A slider stands on the grid the check finds its places on: a thousandth of the range, a power of ten.
		assert.deepStrictEqual([baseHalfWorldJointStep({ from: 0, to: 120 }), baseHalfWorldJointStep({ from: 0, to: 40 })], [0.1, 0.01]);
		assert.deepStrictEqual([snapBaseHalfWorldJointValue({ from: 0, to: 120 }, 60.04), snapBaseHalfWorldJointValue({ from: 0, to: 120 }, 130), snapBaseHalfWorldJointValue({ from: 0, to: 120 }, -0.04)], [60, 120, 0]);
		assert.deepStrictEqual([formatBaseHalfWorldJointValue({ from: 0, to: 120 }, 104.9), formatBaseHalfWorldJointValue({ from: 0, to: 120 }, 60), formatBaseHalfWorldJointValue({ from: 0, to: 40 }, 12.345)], ['104.9', '60', '12.35']);
	});

	test('where an object puts its body is the builder\'s own placement: turned, moved, then turned about each hinge', () => {
		const lid = read({ open: 37 }).objects[1];
		const matrix = baseHalfWorldPlacementMatrix(lid);
		// The builder places a body by `rotate` and `at`, then by each turn as a turn about the origin and a move.
		const moves = [placementOf(lid.rotate, lid.at), ...lid.turns.map(turn => {
			const rigid = rigidOf({ turn, move: [0, 0, 0] });
			return placementOf(rigid.rotate, rigid.move);
		})];
		for (const point of [[0, 0, 0], [40, 30, 12], [-3, 7.5, 100]] as BaseHalfWorldVec3[]) {
			near(applyBaseHalfWorldMatrix(matrix, point), moves.reduce((at, move) => move(at), point));
		}
		// The way back takes a point back.
		near(applyBaseHalfWorldMatrix(invertBaseHalfWorldMatrix(matrix), applyBaseHalfWorldMatrix(matrix, [1, 2, 3])), [1, 2, 3]);
	});

	test('a pose of placements alone moves each body by the change of its placement, and one whose steps change is built', () => {
		const shown = read();
		const posed = baseHalfWorldPose(shown, read({ open: 90, slide: 25 }));
		assert.strictEqual(posed.built, false);
		// The base does not move; the drawer slides 20 along x; the lid turns up about its hinge.
		assert.strictEqual(posed.moves[0], undefined);
		near(applyBaseHalfWorldMatrix(posed.moves[2]!, [1, 2, 3]), [21, 2, 3]);
		const hinge = applyBaseHalfWorldMatrix(baseHalfWorldPlacementMatrix(shown.objects[1]), [0, 30, 10]);
		// A point of the lid where the file has it goes where the lid's placement at 90 puts it.
		near(applyBaseHalfWorldMatrix(posed.moves[1]!, hinge), applyBaseHalfWorldMatrix(baseHalfWorldPlacementMatrix(read({ open: 90 }).objects[1]), [0, 30, 10]));
		const corner = applyBaseHalfWorldMatrix(baseHalfWorldPlacementMatrix(shown.objects[1]), [40, 0, 12]);
		near(applyBaseHalfWorldMatrix(posed.moves[1]!, corner), applyBaseHalfWorldMatrix(baseHalfWorldPlacementMatrix(read({ open: 90 }).objects[1]), [40, 0, 12]));
		// The same values as the file's move nothing.
		assert.deepStrictEqual(baseHalfWorldPose(shown, read({ open: 0 })), { moves: [undefined, undefined, undefined], built: false });
		assert.ok(isBaseHalfWorldMatrixIdentity(undefined));
		// A size changes the steps of the base: the pose is built.
		assert.deepStrictEqual(baseHalfWorldPose(shown, read({ width: 25 })), { moves: [], built: true });
	});

	test('the values of the joints are held apart from the file\'s, several set at once, and a value that is the file\'s ends the preview of its joint', () => {
		const values = store.add(new BaseHalfWorldJointValues());
		let changes = 0;
		store.add(values.onDidChange(() => changes++));
		values.setJoints(baseHalfWorldJoints(read()));
		assert.deepStrictEqual([values.previewing, values.value('open'), values.value('slide')], [false, 0, 5]);
		// Two joints at once, and a name that is no joint passed over: one change.
		values.set(new Map([['open', 60], ['slide', 12], ['width', 3]]));
		assert.deepStrictEqual([changes, values.previewing, [...values.movedValues()], values.value('width')], [1, true, [['open', 60], ['slide', 12]], undefined]);
		// The same values again change nothing.
		values.set(new Map([['open', 60]]));
		assert.strictEqual(changes, 1);
		// The file's value ends that joint's preview.
		values.set(new Map([['slide', 5]]));
		assert.deepStrictEqual([changes, [...values.movedValues()], values.isMoved('slide')], [2, [['open', 60]], false]);
		// A new build keeps a moved joint while the file has another value for it, and ends it where the file came to have it.
		values.setJoints(baseHalfWorldJoints(read({ open: 30 })));
		assert.deepStrictEqual([...values.movedValues()], [['open', 60]]);
		values.setJoints(baseHalfWorldJoints(read({ open: 60 })));
		assert.deepStrictEqual([values.previewing, values.value('open'), changes], [false, 60, 2]);
		values.set(new Map([['open', 100]]));
		values.reset();
		assert.deepStrictEqual([values.previewing, changes], [false, 4]);
		values.reset();
		assert.strictEqual(changes, 4);
		// A joint the file no longer has is no longer moved.
		values.set(new Map([['open', 100]]));
		values.setJoints([]);
		assert.deepStrictEqual([values.previewing, values.value('open')], [false, undefined]);
	});
});
