/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { IBaseHalfWorldVaried, IBaseHalfWorldVariedLeast, IBaseHalfWorldVariedPose } from '../../../../../platform/basehalfWorlds/common/basehalfWorldVary.js';
import { baseHalfWorldJointCheck, baseHalfWorldLeastOfMotion, baseHalfWorldStretches } from '../../common/basehalfWorldJointChecks.js';

const ok = { interferences: [], failed: [] };
const lidInBase = { interferences: [{ a: 'base', b: 'lid' }], failed: [] };

/** Eleven poses from 0 to 120, ok where `wrong` gives nothing for the value. */
function poses(wrong: (value: number) => IBaseHalfWorldVariedPose['wrong'] | undefined): IBaseHalfWorldVariedPose[] {
	return Array.from({ length: 11 }, (_, index) => {
		const value = index * 12;
		const found = wrong(value);
		return { value, built: true, ok: !found, wrong: found ?? ok };
	});
}

function least(a: string, b: string, distance: number, value: number, gaps: readonly (number | undefined)[], still = false): IBaseHalfWorldVariedLeast {
	return { a, b, distance, value, from: [0, 0, 0], to: [0, 0, distance], pair: { a, b, still }, gaps };
}

suite('BaseHalf: what the check of a joint found, as its slider shows it (D181)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	test('a stretch where the world is not ok runs from the first value at which it is wrong to the last, or to the end of the range', () => {
		// The lid meets its stop between 96 and 108, at 104.9, and stays in it to the end.
		const stops = poses(value => value >= 108 ? lidInBase : undefined);
		assert.deepStrictEqual(baseHalfWorldStretches({ poses: stops, limits: [{ value: 104.9, ok: 'until', wrongAt: 105, interferences: [{ a: 'base', b: 'lid' }], failed: [] }] }), [
			{ from: 105, to: 120, interferences: [{ a: 'base', b: 'lid' }], failed: [] }
		]);
		// Where the builds were spent before the limit was found, the poses say it.
		assert.deepStrictEqual(baseHalfWorldStretches({ poses: stops, limits: [] }), [{ from: 108, to: 120, interferences: [{ a: 'base', b: 'lid' }], failed: [] }]);
		// A world wrong at the start and ok again, and a pass between two poses that are both ok: two stretches, in the order of the range.
		const both = poses(value => value === 0 ? { interferences: [], failed: ['lid: The body is not one closed solid.'] } : undefined);
		assert.deepStrictEqual(baseHalfWorldStretches({
			poses: both, limits: [
				{ value: 3.2, ok: 'from', wrongAt: 3.1, interferences: [], failed: ['lid: The body is not one closed solid.'] },
				{ value: 50, ok: 'until', wrongAt: 50.1, interferences: [{ a: 'lid', b: 'pin' }], failed: [] },
				{ value: 52.5, ok: 'from', wrongAt: 52.4, interferences: [{ a: 'lid', b: 'pin' }], failed: [] }
			]
		}).map(stretch => [stretch.from, stretch.to, stretch.failed.length, stretch.interferences.length]), [[0, 3.1, 1, 0], [50.1, 52.4, 0, 1]]);
		// A world ok all the way has none.
		assert.deepStrictEqual(baseHalfWorldStretches({ poses: poses(() => undefined), limits: [] }), []);
	});

	test('the least gap of the motion is of a pair that never touches and whose gap changes along the way, the nearest of them', () => {
		const found = baseHalfWorldLeastOfMotion({
			least: [
				// The lid rests on its base: it touches it.
				least('base', 'lid', 0, 0, [0, 0.5, 2, 4, 6, 8, 9, 9, 6, 0, 0]),
				// The pin keeps the same gap in the hole it turns in.
				least('lid', 'pin', 0.15, 0, Array.from({ length: 11 }, () => 0.15)),
				// The board's tallest part passes the lid's ceiling.
				least('pcb.J2', 'lid', 1, 0, [1, 1.4, 2.6, 5, 8, 12, 15, 17, 18, 18, 18]),
				least('cell', 'lid', 4, 0, [4, 4.5, 6, 9, 12, 15, 18, 20, 21, 21, 21]),
				// Two objects of which neither moves are no pair that moves.
				least('base', 'cell', 0.5, 0, Array.from({ length: 11 }, () => 0.5), true)
			]
		});
		assert.deepStrictEqual(found, { a: 'pcb.J2', b: 'lid', distance: 1, value: 0, from: [0, 0, 0], to: [0, 0, 1] });
		assert.strictEqual(baseHalfWorldLeastOfMotion({ least: [] }), undefined);
	});

	test('a check says whether it searched the whole way', () => {
		const varied = (unrefined: number, unsearched: number): IBaseHalfWorldVaried => ({ ok: true, within: 0.1, poses: poses(() => undefined), limits: [], least: [], builds: 3, unrefined, unsearched });
		assert.deepStrictEqual(baseHalfWorldJointCheck('open', varied(0, 0)), { joint: 'open', within: 0.1, stretches: [], short: false });
		assert.deepStrictEqual([baseHalfWorldJointCheck('open', varied(2, 0)).short, baseHalfWorldJointCheck('open', varied(0, 4)).short], [true, true]);
	});
});
