/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { baseHalfBoardEigenvalues } from '../../common/basehalfBoardCapacitors.js';

/**
 * The modes of a state's matrix (docs/specs/board-running.md, "Capacitors and
 * windings in one state", D206): the eigenvalues found, against matrices
 * whose eigenvalues are known by hand.
 */
suite('BaseHalf boards: the eigenvalues of a state\'s matrix are those known by hand (D206)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	/** How far the farthest of the known eigenvalues is from its own found one, as a share of its size (a known 0 as it is). */
	const off = (rows: readonly (readonly number[])[], known: readonly (readonly [number, number])[]) => {
		const n = rows.length;
		const matrix = Float64Array.from(rows.flat()), kept = matrix.slice();
		const found = baseHalfBoardEigenvalues(matrix, n);
		assert.ok(found, 'no eigenvalues');
		assert.deepStrictEqual(matrix, kept, 'the matrix was changed');
		// The two of a conjugate pair stand one after the other, and are each other's to the last digit.
		for (let k = 0; k < n; k++) {
			if (found.im[k] > 0) {
				assert.deepStrictEqual([found.re[k + 1], found.im[k + 1]], [found.re[k], -found.im[k]]);
				k++;
			} else {
				assert.strictEqual(found.im[k], 0);
			}
		}
		const left = Array.from(found.re, (re, k) => [re, found.im[k]]);
		assert.strictEqual(left.length, known.length);
		let farthest = 0;
		for (const [re, im] of known) {
			const far = left.map(([x, y]) => Math.hypot(x - re, y - im));
			const nearest = far.indexOf(Math.min(...far));
			farthest = Math.max(farthest, far[nearest] / (Math.hypot(re, im) || 1));
			left.splice(nearest, 1);
		}
		return farthest;
	};

	test('two of very different speeds each keep their digits: 0.1 uF and 1 mH behind 2.5 Mohm are at -4 and -2.5e9', () => {
		// x^2 + 2.5e9 x + 1e10 = 0, the small root by the large one.
		const large = -(2.5e9 + Math.sqrt(6.25e18 - 4e10)) / 2;
		assert.ok(off([[0, -1e4], [1e6, -2.5e9]], [[large, 0], [1e10 / large, 0]]) < 1e-15);
		assert.ok(off([[-2.5e9, 1e6], [-1e4, 0]], [[large, 0], [1e10 / large, 0]]) < 1e-15);
	});

	test('four windings and capacitors of two circuits apart, in any order, ring as each circuit does by itself', () => {
		// [0, b; -c, -2a] rings at -a +- i sqrt(bc - a^2).
		const circuits = [{ a: 5000, b: 1e5, c: 1e3 }, { a: 0.5, b: 40, c: 900 }];
		const known = circuits.flatMap(({ a, b, c }) => [[-a, Math.sqrt(b * c - a * a)], [-a, -Math.sqrt(b * c - a * a)]] as [number, number][]);
		const apart = [[0, 1e5, 0, 0], [-1e3, -1e4, 0, 0], [0, 0, 0, 40], [0, 0, -900, -1]];
		for (const order of [[0, 1, 2, 3], [2, 3, 0, 1], [0, 2, 1, 3], [3, 0, 2, 1], [1, 3, 0, 2]]) {
			assert.ok(off(order.map(r => order.map(c => apart[r][c])), known) < 1e-14, order.join());
		}
	});

	test('a matrix of whole numbers, its rows and columns mixed by whole steps, has the eigenvalues it was made of', () => {
		const made = [[-1, 0, 0, 0, 0, 0, 0], [0, -900, 0, 0, 0, 0, 0], [0, 0, -2, 30, 0, 0, 0], [0, 0, -30, -2, 0, 0, 0], [0, 0, 0, 0, -40, 5, 0], [0, 0, 0, 0, -5, -40, 0], [0, 0, 0, 0, 0, 0, 7]];
		const n = made.length;
		for (let step = 0; step < 16; step++) {
			// A row is added to another and the other's column is taken from its own, which changes no eigenvalue and loses no digit.
			const from = (step * 2 + Math.floor(step / n)) % n, to = (step * 3 + 1) % n;
			if (from !== to) {
				for (let c = 0; c < n; c++) {
					made[to][c] += made[from][c];
				}
				for (let r = 0; r < n; r++) {
					made[r][from] -= made[r][to];
				}
			}
		}
		assert.ok(made.flat().every(value => value !== 0), 'an entry is 0');
		assert.ok(off(made, [[-1, 0], [-900, 0], [-2, 30], [-2, -30], [-40, 5], [-40, -5], [7, 0]]) < 1e-12);
	});

	test('a round of 2 to 12 has the roots of 1, where the shifts of its last rows alone leave it as it is', () => {
		for (let n = 2; n <= 12; n++) {
			const round = Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => r === (c + 1) % n ? 1 : 0));
			const known = Array.from({ length: n }, (_, k) => [Math.cos(2 * Math.PI * k / n), Math.sin(2 * Math.PI * k / n)] as [number, number]);
			assert.ok(off(round, known) < 1e-13, String(n));
		}
	});

	test('a ringing that repeats is found twice, to half the digits that one alone is: (x^2 + 1)^2', () => {
		assert.ok(off([[0, 0, 0, -1], [1, 0, 0, 0], [0, 1, 0, -2], [0, 0, 1, 0]], [[0, 1], [0, -1], [0, 1], [0, -1]]) < 1e-7);
	});

	test('a matrix with nothing below its diagonal has its diagonal, one of zeros has zeros, and one with an entry that is no number has none', () => {
		assert.strictEqual(off([[3, 1, 4, 1], [0, -5, 9, 2], [0, 0, 6, 5], [0, 0, 0, -0.5]], [[3, 0], [-5, 0], [6, 0], [-0.5, 0]]), 0);
		assert.strictEqual(off([[0, 0, 0], [0, 0, 0], [0, 0, 0]], [[0, 0], [0, 0], [0, 0]]), 0);
		assert.strictEqual(off([[-4]], [[-4, 0]]), 0);
		assert.deepStrictEqual(baseHalfBoardEigenvalues(new Float64Array(0), 0), { re: new Float64Array(0), im: new Float64Array(0) });
		for (const entry of [NaN, Infinity, -Infinity]) {
			assert.strictEqual(baseHalfBoardEigenvalues(Float64Array.from([1, entry, 0, 1]), 2), undefined);
		}
	});
});
