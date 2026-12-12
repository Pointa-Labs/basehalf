/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { baseHalfWorldConvexPieces } from '../../common/basehalfWorldConvexPieces.js';

type Point = [number, number, number];

/**
 * The convex pieces a solid is cut into by its own faces (docs/specs/
 * world-physics.md, "The shape that touches", D228): they hold the solid's
 * space and no other, to the last places of its corners' numbers.
 */
suite('BaseHalf worlds: the convex pieces of a solid, cut by its own faces (D228)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	/** A surface of flat convex rings, each fanned into triangles with corners of its own, as a kernel gives its faces. */
	function surface(rings: readonly (readonly Point[])[]): { positions: Float32Array; triangles: Uint32Array } {
		const positions: number[] = [], triangles: number[] = [];
		for (const ring of rings) {
			const first = positions.length / 3;
			for (const point of ring) {
				positions.push(...point);
			}
			for (let index = 1; index + 1 < ring.length; index++) {
				triangles.push(first, first + index, first + index + 1);
			}
		}
		return { positions: Float32Array.from(positions), triangles: Uint32Array.from(triangles) };
	}
	/** The faces of a box in the order -z, +z, -y, +y, -x, +x, facing out, or in for a hollow. */
	function box([x0, y0, z0]: Point, [x1, y1, z1]: Point, hollow = false): Point[][] {
		const faces: Point[][] = [
			[[x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0]], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]],
			[[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]],
			[[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]]
		];
		return hollow ? faces.map(face => [...face].reverse()) : faces;
	}
	/** A keycap: a box of 18.5 by 18.5 by 7.4 with walls and a top of 1.2, open below, its middle at `at`. */
	function cap(at: Point = [0, 0, 0]): { positions: Float32Array; triangles: Uint32Array } {
		const a = 9.25, b = 8.05;
		const rim: Point[][] = [
			[[a, -a, 0], [b, -b, 0], [-b, -b, 0], [-a, -a, 0]], [[a, a, 0], [b, b, 0], [b, -b, 0], [a, -a, 0]],
			[[-a, a, 0], [-b, b, 0], [b, b, 0], [a, a, 0]], [[-a, -a, 0], [-b, -b, 0], [-b, b, 0], [-a, a, 0]]
		];
		const rings = [...box([-a, -a, 0], [a, a, 7.4]).slice(1), ...box([-b, -b, 0], [b, b, 6.2], true).slice(1), ...rim];
		return surface(rings.map(ring => ring.map(([x, y, z]): Point => [x + at[0], y + at[1], z + at[2]])));
	}
	/** A tube about z of so many flat sides. */
	function tube(sides: number, outer: number, inner: number, height: number): { positions: Float32Array; triangles: Uint32Array } {
		const rings: Point[][] = [];
		for (let index = 0; index < sides; index++) {
			const a = 2 * Math.PI * index / sides, b = 2 * Math.PI * (index + 1) / sides;
			const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
			rings.push(
				[[outer * ca, outer * sa, 0], [outer * cb, outer * sb, 0], [outer * cb, outer * sb, height], [outer * ca, outer * sa, height]],
				[[inner * ca, inner * sa, 0], [inner * ca, inner * sa, height], [inner * cb, inner * sb, height], [inner * cb, inner * sb, 0]],
				[[outer * ca, outer * sa, height], [outer * cb, outer * sb, height], [inner * cb, inner * sb, height], [inner * ca, inner * sa, height]],
				[[outer * ca, outer * sa, 0], [inner * ca, inner * sa, 0], [inner * cb, inner * sb, 0], [outer * cb, outer * sb, 0]]);
		}
		return surface(rings);
	}
	/** The box of a piece's corners, to a thousandth. */
	function boxOf(piece: Float32Array): [Point, Point] {
		const low: Point = [Infinity, Infinity, Infinity], high: Point = [-Infinity, -Infinity, -Infinity];
		for (let index = 0; index < piece.length; index++) {
			low[index % 3] = Math.min(low[index % 3], piece[index]);
			high[index % 3] = Math.max(high[index % 3], piece[index]);
		}
		const round = (point: Point): Point => [Math.round(point[0] * 1000) / 1000, Math.round(point[1] * 1000) / 1000, Math.round(point[2] * 1000) / 1000];
		return [round(low), round(high)];
	}
	const sorted = (pieces: Float32Array[]) => pieces.map(boxOf).sort((a, b) => a[0][2] - b[0][2] || a[0][0] - b[0][0] || a[0][1] - b[0][1] || a[1][0] - b[1][0]);

	test('a box is one piece, itself', () => {
		const { positions, triangles } = surface(box([0, 0, 0], [10, 20, 30]));
		const pieces = baseHalfWorldConvexPieces(positions, triangles, 8);
		assert.deepStrictEqual(pieces?.map(piece => [piece.length / 3, boxOf(piece)]), [[8, [[0, 0, 0], [10, 20, 30]]]]);
	});

	test('a cap that is open below is its top and its four walls, as thin as they are, and nothing of the space within it', () => {
		const { positions, triangles } = cap();
		const pieces = baseHalfWorldConvexPieces(positions, triangles, 8);
		assert.deepStrictEqual(pieces && sorted(pieces), [
			// Two walls of the cap's whole width and two between them, from its rim to its top's underside; and its top.
			[[-9.25, -9.25, 0], [9.25, -8.05, 6.2]], [[-9.25, -8.05, 0], [-8.05, 8.05, 6.2]], [[-9.25, 8.05, 0], [9.25, 9.25, 6.2]], [[8.05, -8.05, 0], [9.25, 8.05, 6.2]],
			[[-9.25, -9.25, 6.2], [9.25, 9.25, 7.4]]
		]);
		assert.ok(pieces!.every(piece => piece.length === 24), 'each piece is a box of eight corners');
	});

	test('a cap that stands far from the origin, its corners rounded as single-precision numbers, is cut the same', () => {
		const { positions, triangles } = cap([119.05, -219.05, 20.2]);
		const pieces = baseHalfWorldConvexPieces(positions, triangles, 8);
		assert.strictEqual(pieces?.length, 5);
		// No piece reaches into the space within the cap: 0.25 from its walls' inner faces there is none.
		const within = (piece: Float32Array) => { const [low, high] = boxOf(piece); return low[0] < 119.05 + 7.8 && high[0] > 119.05 - 7.8 && low[1] < -219.05 + 7.8 && high[1] > -219.05 - 7.8 && low[2] < 20.2 + 5.95; };
		assert.deepStrictEqual(pieces.filter(within).length, 0);
	});

	test('a tube of 32 flat sides is 32 pieces, none of which reaches into its bore or out of it', () => {
		const { positions, triangles } = tube(32, 10, 4, 5);
		const pieces = baseHalfWorldConvexPieces(positions, triangles, 64);
		assert.strictEqual(pieces?.length, 32);
		// How near the axis the line between two corners of a piece comes: a convex piece holds every such line.
		let nearest = Infinity, farthest = 0;
		for (const piece of pieces) {
			for (let a = 0; a < piece.length; a += 3) {
				farthest = Math.max(farthest, Math.hypot(piece[a], piece[a + 1]));
				assert.ok(piece[a + 2] >= -1e-6 && piece[a + 2] <= 5 + 1e-6);
				for (let b = a + 3; b < piece.length; b += 3) {
					const [dx, dy] = [piece[b] - piece[a], piece[b + 1] - piece[a + 1]];
					const along = dx * dx + dy * dy > 0 ? Math.min(1, Math.max(0, -(piece[a] * dx + piece[a + 1] * dy) / (dx * dx + dy * dy))) : 0;
					nearest = Math.min(nearest, Math.hypot(piece[a] + along * dx, piece[a + 1] + along * dy));
				}
			}
		}
		// The bore's flat sides stand 4 cos(pi / 32) from the axis at their middles.
		assert.ok(nearest >= 4 * Math.cos(Math.PI / 32) - 1e-5 && farthest <= 10 + 1e-5, `${nearest} ${farthest}`);
	});

	test('a solid of more pieces than asked, and a surface that is not closed, have none', () => {
		const whole = tube(32, 10, 4, 5);
		assert.strictEqual(baseHalfWorldConvexPieces(whole.positions, whole.triangles, 31), undefined);
		// A box without its top holds no volume of its own.
		const open = surface(box([0, 0, 0], [10, 20, 30]).filter((_, index) => index !== 1));
		assert.strictEqual(baseHalfWorldConvexPieces(open.positions, open.triangles, 8), undefined);
	});
});
