/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { boxMesh } from '../../../../../platform/basehalfWorlds/test/common/basehalfWorldTestMeshes.js';
import { baseHalfWorldOpeningDirection, IBaseHalfWorldLook } from '../../common/basehalfWorldLook.js';
import { baseHalfWorldBoxesMiddle, BaseHalfWorldLooks, baseHalfWorldSectionSide, baseHalfWorldSectionSpan, baseHalfWorldSectionText, baseHalfWorldShownBox } from '../../common/basehalfWorldLooking.js';

suite('BaseHalf: looking inside a world (D181)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	test('what is hidden and seen through is kept by the names of the objects, while the world has them', () => {
		const looks = new BaseHalfWorldLooks();
		looks.toggleHidden('lid');
		looks.toggleThrough('base');
		looks.toggleThrough('lid');
		assert.deepStrictEqual(['lid', 'base', 'pcb'].map(name => looks.lookOf(name)), ['hidden', 'through', 'solid']);
		// A hidden object is hidden whatever else it is; shown again, it is seen through as it was.
		looks.toggleHidden('lid');
		assert.strictEqual(looks.lookOf('lid'), 'through');
		looks.toggleHidden('lid');
		// A build whose world has no base any more lets the base go, and keeps the lid.
		looks.keep(['lid', 'pcb']);
		assert.deepStrictEqual(['lid', 'base'].map(name => looks.lookOf(name)), ['hidden', 'solid']);
		looks.keep(['lid', 'base']);
		assert.strictEqual(looks.lookOf('base'), 'solid');
	});

	test('a section takes away the side of its plane towards the eye, and stands within the box of what is shown', () => {
		// The opening look is from the front (the lesser y), the right (the greater x), and above (the greater z).
		for (const focal of [Infinity, 800]) {
			const opening: IBaseHalfWorldLook = { ...baseHalfWorldOpeningDirection(), center: [0, 0, 0], scale: 4, focal };
			assert.deepStrictEqual([0, 1, 2].map(axis => baseHalfWorldSectionSide(opening, { axis: axis as 0 | 1 | 2, at: 0 })), [1, -1, 1]);
			// Turned to look from behind, the other half of a cut across y is taken away.
			assert.strictEqual(baseHalfWorldSectionSide({ ...opening, turn: opening.turn + Math.PI }, { axis: 1, at: 0 }), 1);
			// An eye that looks up at a plane from under it is on its other side, and a parallel look has its eye beyond every plane.
			assert.strictEqual(baseHalfWorldSectionSide(opening, { axis: 2, at: 500 }), focal === Infinity ? 1 : -1);
		}
		const boxes = [baseHalfWorldShownBox(boxMesh([0, 0, 0], [10, 20, 30]), undefined)!, baseHalfWorldShownBox(boxMesh([0, 0, 0], [5, 5, 5]), [1, 0, 0, 40, 0, 1, 0, 0, 0, 0, 1, -2])!];
		assert.deepStrictEqual(boxes[1], { min: [40, 0, -2], max: [45, 5, 3] });
		assert.deepStrictEqual([baseHalfWorldSectionSpan(boxes, 0), baseHalfWorldSectionSpan(boxes, 2), baseHalfWorldSectionSpan([], 0)], [{ from: 0, to: 45 }, { from: -2, to: 30 }, undefined]);
		// What has no length along an axis cannot be cut across it.
		assert.strictEqual(baseHalfWorldSectionSpan([{ min: [0, 0, 1], max: [5, 5, 1] }], 2), undefined);
		assert.deepStrictEqual([baseHalfWorldSectionText({ axis: 1, at: 12.5 }), baseHalfWorldSectionText({ axis: 2, at: -0.004 }), baseHalfWorldSectionText({ axis: 0, at: 1 / 3 })], ['y = 12.5', 'z = 0', 'x = 0.33']);
	});

	test('the middle of several boxes is that of the box that holds them all', () => {
		const one = baseHalfWorldShownBox(boxMesh([-50, -35, 30], [50, 35, 32]), undefined)!;
		assert.deepStrictEqual(baseHalfWorldBoxesMiddle([one]), [0, 0, 31]);
		assert.deepStrictEqual(baseHalfWorldBoxesMiddle([{ min: [10, 0, 0], max: [20, 4, 6] }, { min: [-30, 2, 0], max: [-20, 6, 2] }]), [-5, 3, 3]);
		assert.strictEqual(baseHalfWorldBoxesMiddle([]), undefined);
		// A body without a point has no box.
		assert.strictEqual(baseHalfWorldShownBox({ ...boxMesh([0, 0, 0], [1, 1, 1]), positions: new Float32Array(0) }, undefined), undefined);
	});
});
