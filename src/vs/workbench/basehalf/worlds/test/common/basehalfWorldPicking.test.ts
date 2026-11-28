/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import * as assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { IBaseHalfWorldMesh } from '../../../../../platform/basehalfWorlds/common/basehalfWorldPicture.js';
import { boxMesh } from '../../../../../platform/basehalfWorlds/test/common/basehalfWorldTestMeshes.js';
import { baseHalfWorldOpeningDirection, baseHalfWorldRayAt, baseHalfWorldReach, fitBaseHalfWorldLook } from '../../common/basehalfWorldLook.js';
import { baseHalfWorldFacesOutline, pickBaseHalfWorld } from '../../common/basehalfWorldPicking.js';

suite('BaseHalf: pointing in the world view', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	// The faces of a box are in the order -x, +x, -y, +y, -z, +z, two triangles each.
	const box = boxMesh([0, 0, 0], [10, 20, 30]);
	const far = boxMesh([100, 0, 0], [110, 20, 30]);

	test('a line meets the nearest triangle, and tells its face and the point', () => {
		// From above, straight down: the top of the box.
		const top = pickBaseHalfWorld([box], { origin: [2, 15, 100], direction: [0, 0, -1] })!;
		assert.deepStrictEqual({ body: top.body, face: top.face, triangle: top.triangle, point: top.point, distance: top.distance },
			{ body: 0, face: 5, triangle: 11, point: [2, 15, 30], distance: 70 });
		// The other triangle of the same face.
		assert.strictEqual(pickBaseHalfWorld([box], { origin: [8, 5, 100], direction: [0, 0, -1] })!.triangle, 10);
		// From the right, towards -x: the face +x, not the face -x behind it.
		const right = pickBaseHalfWorld([box], { origin: [50, 10, 15], direction: [-1, 0, 0] })!;
		assert.deepStrictEqual([right.face, right.point], [1, [10, 10, 15]]);
	});

	test('a line that passes the bodies meets nothing, and neither does one that points away', () => {
		assert.strictEqual(pickBaseHalfWorld([box], { origin: [11, 15, 100], direction: [0, 0, -1] }), undefined);
		assert.strictEqual(pickBaseHalfWorld([box], { origin: [2, 15, 100], direction: [0, 0, 1] }), undefined);
		assert.strictEqual(pickBaseHalfWorld([], { origin: [2, 15, 100], direction: [0, 0, -1] }), undefined);
		// A line over the top of the box, level with it.
		assert.strictEqual(pickBaseHalfWorld([box], { origin: [-5, 10, 31], direction: [1, 0, 0] }), undefined);
	});

	test('of several bodies the nearest is met, and a body without a mesh keeps its place', () => {
		const hit = pickBaseHalfWorld([undefined, far, box], { origin: [200, 10, 15], direction: [-1, 0, 0] })!;
		assert.deepStrictEqual([hit.body, hit.face, hit.point], [1, 1, [110, 10, 15]]);
		const other = pickBaseHalfWorld([undefined, far, box], { origin: [-200, 10, 15], direction: [1, 0, 0] })!;
		assert.deepStrictEqual([other.body, other.face, other.point], [2, 0, [0, 10, 15]]);
	});

	test('a face is met from inside too, as an open body is seen', () => {
		const inside = pickBaseHalfWorld([box], { origin: [5, 10, 15], direction: [0, 0, 1] })!;
		assert.deepStrictEqual([inside.face, inside.point], [5, [5, 10, 30]]);
	});

	test('the middle of the opening view of a box is on a face the eye sees', () => {
		const size = { width: 400, height: 300 };
		const look = fitBaseHalfWorldLook(baseHalfWorldOpeningDirection(), [box.positions], size)!;
		const reach = baseHalfWorldReach(look, [{ min: [0, 0, 0], max: [10, 20, 30] }]);
		const hit = pickBaseHalfWorld([box], baseHalfWorldRayAt(look, size, { x: 200, y: 150 }, reach + 1))!;
		// From the front, the right, and above, the eye sees -y, +x, and +z.
		assert.ok([1, 2, 5].includes(hit.face), `face ${hit.face}`);
		assert.strictEqual(pickBaseHalfWorld([box], baseHalfWorldRayAt(look, size, { x: 2, y: 2 }, reach + 1)), undefined);
	});

	test('the outline of a face is the sides only one of its triangles has', () => {
		const pieces = (outline: Float32Array): string[] => {
			const out: string[] = [];
			for (let i = 0; i < outline.length; i += 6) {
				const a = [outline[i], outline[i + 1], outline[i + 2]].join(','), b = [outline[i + 3], outline[i + 4], outline[i + 5]].join(',');
				out.push(a < b ? `${a} ${b}` : `${b} ${a}`);
			}
			return out.sort();
		};
		// The top: its four sides, without the line between its two triangles.
		assert.deepStrictEqual(pieces(baseHalfWorldFacesOutline(box, new Set([5]))), [
			'0,0,30 0,20,30', '0,0,30 10,0,30', '0,20,30 10,20,30', '10,0,30 10,20,30'
		]);
		// Two faces that meet: the line where they meet is no outline, though each has its own corners there.
		assert.strictEqual(baseHalfWorldFacesOutline(box, new Set([5, 1])).length / 6, 6);
		// Every face of a closed body: no outline at all.
		assert.strictEqual(baseHalfWorldFacesOutline(box, new Set([0, 1, 2, 3, 4, 5])).length, 0);
		assert.strictEqual(baseHalfWorldFacesOutline(box, new Set()).length, 0);
	});

	test('the seam where a round face closes on itself is no outline', () => {
		// A tube of four sides as one face, whose first and last corners lie in the same places without being the same corners.
		const ring = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 0]];
		const positions: number[] = [];
		for (const [x, y] of ring) {
			positions.push(x, y, 0, x, y, 5);
		}
		const triangles: number[] = [];
		for (let side = 0; side < 4; side++) {
			const a = side * 2, b = a + 1, c = a + 2, d = a + 3;
			triangles.push(a, c, b, b, c, d);
		}
		const tube: IBaseHalfWorldMesh = {
			positions: new Float32Array(positions), normals: new Float32Array(positions.length),
			triangles: new Uint32Array(triangles), triangleFaces: new Uint32Array(8), edges: new Float32Array(0)
		};
		const outline = baseHalfWorldFacesOutline(tube, new Set([0]));
		// The two rims of four sides each, and no upright line at the seam.
		assert.strictEqual(outline.length / 6, 8);
		for (let i = 0; i < outline.length; i += 6) {
			assert.strictEqual(outline[i + 2], outline[i + 5]);
		}
	});
});
