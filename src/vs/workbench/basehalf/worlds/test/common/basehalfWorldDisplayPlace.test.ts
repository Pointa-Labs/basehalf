/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { boxMesh } from '../../../../../platform/basehalfWorlds/test/common/basehalfWorldTestMeshes.js';
import { baseHalfWorldDisplayPlace } from '../../common/basehalfWorldDisplayPlace.js';

/**
 * Where the world view puts a display's panel on a face of an object
 * (docs/specs/world-running.md, "Displays", D207): on the face, a tenth of a
 * millimetre off it, centred on the face's box, its top toward `up` or the
 * world's up, its first column at the left of one who looks at the face.
 */
suite('BaseHalf worlds: where a display lies on its face (D207)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	/** A case whose faces are the places 0 to 5: -x, +x, -y, +y, -z, +z. */
	const mesh = boxMesh([-36, -24, 36], [36, 24, 50]);
	const panel = { columns: 128, rows: 64 };
	const place = (faces: number[], given?: Parameters<typeof baseHalfWorldDisplayPlace>[3]) => baseHalfWorldDisplayPlace(mesh, faces, panel, given)?.map(corner => corner.map(value => Math.round(value * 1e6) / 1e6 + 0));

	test('on a face that looks up, its top is toward y and its first column toward -x, at its size, a tenth of a millimetre above the face', () => {
		// Its top left, its top right, and its bottom left corners.
		assert.deepStrictEqual(place([5], { size: [44, 22] }), [[-22, 11, 50.1], [22, 11, 50.1], [-22, -11, 50.1]]);
		// Without a size, the largest panel of its shape, two to one, that the face holds: 72 by 36 on a face of 72 by 48.
		assert.deepStrictEqual(place([5]), [[-36, 18, 50.1], [36, 18, 50.1], [-36, -18, 50.1]]);
		// Seen from below, its first column is toward +x.
		assert.deepStrictEqual(place([4], { size: [44, 22] }), [[22, 11, 35.9], [-22, 11, 35.9], [22, -11, 35.9]]);
	});

	test('on a side, its top is toward the world\'s up; `up` turns it, and an `up` along the face\'s direction, or faces of two planes, put it nowhere', () => {
		assert.deepStrictEqual(place([2], { size: [44, 22] }), [[-22, -24.1, 54], [22, -24.1, 54], [-22, -24.1, 32]]);
		// A panel of 32 rows, four to one, on the +x side: 48 by 12 at most.
		assert.deepStrictEqual(baseHalfWorldDisplayPlace(mesh, [1], { columns: 128, rows: 32 })?.map(corner => corner.map(value => Math.round(value * 1e6) / 1e6 + 0)), [[36.1, -24, 49], [36.1, 24, 49], [36.1, -24, 37]]);
		assert.deepStrictEqual(place([5], { size: [44, 22], up: [1, 0, 0] }), [[11, 22, 50.1], [11, -22, 50.1], [-11, 22, 50.1]]);
		// An `up` that leans out of the face is laid into it.
		assert.deepStrictEqual(place([5], { size: [44, 22], up: [0, 1, 1] }), place([5], { size: [44, 22] }));
		assert.strictEqual(place([5], { up: [0, 0, 1] }), undefined);
		assert.strictEqual(place([4, 5]), undefined);
		assert.strictEqual(place([9]), undefined);
	});
});
