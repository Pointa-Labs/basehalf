/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfWorldMotionBuild, baseHalfWorldKeepPlaces, baseHalfWorldMotionWithin, findBaseHalfWorldMotion, IBaseHalfWorldMotion, IBaseHalfWorldMotionPose, IBaseHalfWorldMotionStanding } from '../../common/basehalfWorldMotion.js';

/**
 * What lies between the poses of a `vary` (docs/specs/worlds.md, "Between
 * the poses"), with the world replaced by functions of the value: the gap of
 * each pair, and where the two share space.
 */
suite('BaseHalf worlds: what lies between the poses of a vary (D172)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	/** Two things whose gap is a function of the value, and that share space where `shares` says, by default where they cross. */
	interface IPairOfFunctions {
		readonly a: string;
		readonly b: string;
		readonly gap: (value: number) => number;
		readonly shares?: (value: number) => boolean;
		readonly still?: boolean;
		/** Whether its least was asked for; a pair that nobody asked about is searched for a pass alone. */
		readonly asked?: boolean;
	}

	interface IRun {
		readonly motion: IBaseHalfWorldMotion;
		/** Every value that was built, in the order it was. */
		readonly built: readonly number[];
	}

	/** The way over `values` of a world of these pairs, in which `fails` says what fails at a value; the search between its poses. */
	async function run(pairs: readonly IPairOfFunctions[], values: readonly number[], within: number, options: { readonly fails?: (value: number) => string | undefined; readonly most?: number } = {}): Promise<IRun> {
		const state = (value: number) => {
			const interferences = pairs.filter(pair => (pair.shares ?? (at => pair.gap(at) <= 0))(value)).map(({ a, b }) => ({ a, b }));
			const failed = options.fails?.(value);
			return { ok: interferences.length === 0 && failed === undefined, wrong: { interferences, failed: failed === undefined ? [] : [failed] } };
		};
		const gapOf = (pair: IPairOfFunctions, value: number) => {
			const distance = Math.max(0, pair.gap(value));
			return { distance, from: [value, 0, 0] as const, to: [value, distance, 0] as const };
		};
		const built: number[] = [];
		const build: BaseHalfWorldMotionBuild = async (value, ask) => {
			built.push(value);
			return {
				...(ask.ok ? state(value) : {}),
				gaps: ask.gaps.map(asked => gapOf(pairs.find(pair => pair.a === asked.a && pair.b === asked.b)!, value))
			};
		};
		const poses: IBaseHalfWorldMotionPose[] = values.map(value => ({ value, ...state(value), gaps: pairs.map(pair => gapOf(pair, value)) }));
		const motion = await findBaseHalfWorldMotion({ poses, pairs: pairs.map(({ a, b, still, asked }) => ({ a, b, still: still ?? false, ...(asked !== undefined ? { asked } : {}) })), within, most: options.most }, build);
		return { motion, built };
	}

	/** The values from one to another in a number of steps, the ends with them, as `vary` makes them. */
	const steps = (from: number, to: number, count: number) => Array.from({ length: count }, (_, index) => Number((from + (to - from) * index / (count - 1)).toFixed(9)));

	/** Whether a value is a whole multiple of `within`, as every value a search builds between the poses is. */
	const onGrid = (value: number, within: number) => Math.abs(value / within - Math.round(value / within)) < 1e-6;

	// The lid of criterion 30: it touches its stop at 2 atan(1/2), and the volume the two share counts only
	// later, which is here 0.05 after the touch.
	const touch = 2 * Math.atan(0.5) * 180 / Math.PI;
	const lidAndStop: IPairOfFunctions = { a: 'lid', b: 'stop', gap: value => 0.0175 * (touch - value), shares: value => value > touch + 0.05 };

	test('a limit is found by halving to within, on its grid, and where two that share space beyond it touch', async () => {
		const { motion, built } = await run([lidAndStop], steps(0, 90, 7), 0.01);
		// What is wrong is told as it is at the first value where the two touch.
		assert.deepStrictEqual(motion.limits, [{ value: 53.13, ok: 'until', wrong: { interferences: [{ a: 'lid', b: 'stop' }], failed: [] }, wrongAt: 53.14 }]);
		assert.ok(touch - 53.13 > 0 && touch - 53.13 <= 0.01, `${touch}`);
		// Each value is built once and lies on the grid of 0.01, and the halving of 15 to 0.01 takes 11 builds.
		assert.deepStrictEqual([built.length, new Set(built).size, built.every(value => onGrid(value, 0.01)), motion.builds], [11, 11, true, 11]);
		// The pair touches at 53.14 first, which the search of its least finds with the builds of the limit.
		assert.deepStrictEqual(motion.least.map(least => [least.value, least.distance]), [[53.14, 0]]);
		// The other way along, the world is ok from there.
		const back = await run([lidAndStop], steps(90, 0, 7), 0.01);
		assert.deepStrictEqual(back.motion.limits.map(limit => [limit.value, limit.ok]), [[53.13, 'from']]);
	});

	test('where the world stops being ok for no pair, or where the pair touched already, the limit is where it stops being ok', async () => {
		// A step that fails for values above 3.217.
		const fails = (value: number) => value > 3.217 ? 'shell: corners: The engine could not round the edge.' : undefined;
		const failing = await run([], steps(0, 10, 11), 0.001, { fails });
		assert.deepStrictEqual(failing.motion.limits, [{ value: 3.217, ok: 'until', wrong: { interferences: [], failed: ['shell: corners: The engine could not round the edge.'] }, wrongAt: 3.218 }]);
		// A lid that lies on its base touches it all the way, and shares space with it from 12.5 on.
		const lying = await run([{ a: 'base', b: 'lid', gap: () => 0, shares: value => value > 12.5 }], steps(0, 30, 4), 0.01);
		assert.deepStrictEqual(lying.motion.limits.map(limit => [limit.value, limit.ok, limit.wrong.interferences]), [[12.5, 'until', [{ a: 'base', b: 'lid' }]]]);
		assert.deepStrictEqual(lying.motion.least.map(least => [least.value, least.distance]), [[0, 0]]);
	});

	test('golden sections end within within of a smooth least and of a corner, never above the least of the poses', async () => {
		const smooth = await run([{ a: 'lid', b: 'plug', gap: value => 0.5 + 0.001 * (value - 46.187) ** 2 }], steps(0, 90, 7), 0.01);
		const [least] = smooth.motion.least;
		assert.ok(Math.abs(least.value - 46.187) <= 0.01 && least.distance - 0.5 < 1e-6 && least.distance >= 0.5, JSON.stringify(least));
		// 30 to 0.01 by golden sections: 1.44 log2(3000) is 16.6.
		assert.ok(smooth.motion.builds <= 18, `${smooth.motion.builds}`);
		assert.deepStrictEqual([smooth.motion.limits, smooth.motion.passes, smooth.built.every(value => onGrid(value, 0.01))], [[], 0, true]);
		const corner = await run([{ a: 'lid', b: 'plug', gap: value => 0.3 + 0.1 * Math.abs(value - 37.777) }], steps(0, 90, 7), 0.01);
		assert.ok(Math.abs(corner.motion.least[0].value - 37.777) <= 0.01 && corner.motion.least[0].distance <= 0.3 + 0.001, JSON.stringify(corner.motion.least));
		// The least at an end of the way.
		const end = await run([{ a: 'lid', b: 'plug', gap: value => 2 + value }], steps(0, 90, 7), 0.01);
		assert.deepStrictEqual(end.motion.least.map(each => [each.value, each.distance]), [[0, 2]]);
	});

	test('every pose where the gap is less than about it is searched, so that a narrow least beside a shallow one is found', async () => {
		// Least 0.5 at 20, which the poses show, and 0.1 at 75, between two poses that show 1.6.
		const gap = (value: number) => Math.min(0.5 + 0.01 * (value - 20) ** 2, 0.1 + 0.3 * Math.abs(value - 75));
		const { motion } = await run([{ a: 'lid', b: 'plug', gap }], steps(0, 100, 11), 0.01);
		assert.deepStrictEqual([gap(20), gap(70), gap(80)], [0.5, 1.6, 1.6]);
		assert.ok(Math.abs(motion.least[0].value - 75) <= 0.01 && motion.least[0].distance <= 0.1 + 0.003, JSON.stringify(motion.least));
	});

	test('two that a search finds touching between two poses that are ok pass through each other where the world is not ok at the middle, and only touch where it is', async () => {
		// A blade that passes through a post from 19.5 to 20.5, between poses at 0 and 30 that are both ok.
		const blade: IPairOfFunctions = { a: 'blade', b: 'post', gap: value => Math.max(0, 2 * Math.abs(value - 20) - 1), shares: value => 2 * Math.abs(value - 20) - 1 < -0.1 };
		const passing = await run([blade], steps(0, 60, 3), 0.01);
		assert.deepStrictEqual(passing.motion.limits.map(limit => [limit.value, limit.ok, limit.wrong.interferences]), [[19.49, 'until', [{ a: 'blade', b: 'post' }]], [20.51, 'from', [{ a: 'blade', b: 'post' }]]]);
		assert.deepStrictEqual([passing.motion.passes, passing.motion.least.map(least => [least.value, least.distance])], [1, [[19.5, 0]]]);
		// Two that only touch, from 19.99 to 20.01, and never share space.
		const grazing = await run([{ a: 'blade', b: 'post', gap: value => Math.max(0, 2 * Math.abs(value - 20) - 0.03), shares: () => false }], steps(0, 60, 3), 0.01);
		assert.deepStrictEqual([grazing.motion.limits, grazing.motion.passes, grazing.motion.least.map(least => [least.value, least.distance])], [[], 0, [[19.99, 0]]]);
	});

	test('of a pair that nobody asked about only a pass is told, with its limits and where the two first touch (D176)', async () => {
		// The blade above, which nobody named: the pass is found as for a pair that was named, and told with the value where they first touch.
		const blade: IPairOfFunctions = { a: 'blade', b: 'post', gap: value => Math.max(0, 2 * Math.abs(value - 20) - 1), shares: value => 2 * Math.abs(value - 20) - 1 < -0.1, asked: false };
		const passing = await run([blade], steps(0, 60, 3), 0.01);
		assert.deepStrictEqual([passing.motion.passes, passing.motion.limits.map(limit => [limit.value, limit.ok, limit.wrongAt]), passing.motion.least.map(least => [least.pair, least.value, least.distance])],
			[1, [[19.49, 'until', 20], [20.51, 'from', 20]], [[0, 19.5, 0]]]);
		// Two that only touch between two poses, two that only come near, and two that touch at a pose: nothing is told, not even their least.
		const grazing = await run([{ a: 'blade', b: 'post', gap: value => Math.max(0, 2 * Math.abs(value - 20) - 0.03), shares: () => false, asked: false }], steps(0, 60, 3), 0.01);
		const near = await run([{ a: 'lid', b: 'plug', gap: value => 0.5 + 0.001 * (value - 46.187) ** 2, asked: false }], steps(0, 90, 7), 0.01);
		const lying = await run([{ a: 'base', b: 'lid', gap: value => Math.max(0, 10 - value), shares: () => false, asked: false }], steps(0, 30, 4), 0.01);
		assert.deepStrictEqual([grazing.motion, near.motion.least, near.motion.limits, lying.motion.least, lying.motion.builds].map(each => JSON.stringify(each)),
			[JSON.stringify({ limits: [], least: [], passes: 0, builds: grazing.motion.builds, unrefined: 0 }), '[]', '[]', '[]', '0']);
		// The search of a pair nobody asked about takes its builds as a named one does.
		assert.ok(near.motion.builds > 0 && near.motion.builds <= 18, `${near.motion.builds}`);
		// Beside a named pair, the named pair's least is told and the other's not.
		const both = await run([{ a: 'lid', b: 'plug', gap: value => 0.5 + 0.001 * (value - 46.187) ** 2 }, { a: 'lid', b: 'post', gap: value => 3 + value, asked: false }], steps(0, 90, 7), 0.01);
		assert.deepStrictEqual(both.motion.least.map(least => least.pair), [0]);
	});

	test('a pair that does not move takes no build, and the work takes at most the builds it is given', async () => {
		const still = await run([{ a: 'pcb', b: 'base', gap: () => 0.4, still: true }], steps(0, 90, 7), 0.01);
		assert.deepStrictEqual([still.motion.builds, still.motion.least.map(least => [least.value, least.distance])], [0, [[0, 0.4]]]);
		// Two valleys and three builds: the nearer is searched first, and the places left are counted.
		const gap = (value: number) => Math.min(0.5 + 0.01 * (value - 20) ** 2, 0.1 + 0.3 * Math.abs(value - 75));
		const spent = await run([{ a: 'lid', b: 'plug', gap }], steps(0, 100, 11), 0.01, { most: 3 });
		assert.deepStrictEqual([spent.motion.builds, spent.built.length, spent.motion.unrefined], [3, 3, 2]);
		assert.ok(spent.motion.least[0].distance <= 0.5, JSON.stringify(spent.motion.least));
	});

	test('two objects keep their places where both are made the same and the one is turned and moved to the other the same way at every pose (D176)', () => {
		// An object moved by `at` and then turned about x by an angle, about the line through [0, 35, 30], as an object of a world with
		// `at` and `turn` stands: as a matrix by rows.
		const turned = (angle: number, at: readonly number[] = [0, 0, 0]): number[] => {
			const [c, s] = [Math.cos(angle * Math.PI / 180), Math.sin(angle * Math.PI / 180)];
			const [y, z] = [35, 30];
			return [1, 0, 0, at[0], 0, c, -s, c * at[1] - s * at[2] + y - c * y + s * z, 0, s, c, s * at[1] + c * at[2] + z - s * y - c * z];
		};
		const pose = (lid: number[], window: number[], made = 'pane'): ReadonlyMap<string, IBaseHalfWorldMotionStanding | undefined> => new Map([['lid', { made: 'plate', matrix: lid }], ['window', { made, matrix: window }], ['base', { made: 'box', matrix: turned(0) }]]);
		const along = [0, 30, 60].map(angle => pose(turned(angle), turned(angle, [0, 1, 2])));
		assert.deepStrictEqual([baseHalfWorldKeepPlaces(along, 'lid', 'window'), baseHalfWorldKeepPlaces(along, 'lid', 'base'), baseHalfWorldKeepPlaces(along, 'base', 'base')], [true, false, true]);
		// The window on a hinge of its own, a window made otherwise at one pose, and one that is not built at one pose: they move to each other.
		const ownHinge = [0, 30, 60].map(angle => pose(turned(angle), turned(angle / 2, [0, 1, 2])));
		const remade = [0, 30, 60].map(angle => pose(turned(angle), turned(angle, [0, 1, 2]), angle === 30 ? 'wider pane' : 'pane'));
		const unbuilt = [...along.slice(0, 2), new Map([['lid', { made: 'plate', matrix: turned(60) }], ['window', undefined]])];
		assert.deepStrictEqual([baseHalfWorldKeepPlaces(ownHinge, 'lid', 'window'), baseHalfWorldKeepPlaces(remade, 'lid', 'window'), baseHalfWorldKeepPlaces(unbuilt, 'lid', 'window')], [false, false, false]);
	});

	test('how finely, when vary does not say: the largest power of ten that is at most a thousandth of the range', () => {
		assert.deepStrictEqual([[0, 90], [0, 110], [0, 50], [90, 0], [0, 1], [0, 1000], [-5, 5], [0, 360]].map(([from, to]) => baseHalfWorldMotionWithin(from, to)), [0.01, 0.1, 0.01, 0.01, 0.001, 1, 0.01, 0.1]);
	});
});
