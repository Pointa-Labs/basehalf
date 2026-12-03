/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import * as assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { BaseHalfWorldVec3, IBaseHalfWorldObject, IBaseHalfWorldTurn } from '../../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { baseHalfWorldHandleMatrix } from '../../common/basehalfWorldHandle.js';
import { applyBaseHalfWorldMatrix, BaseHalfWorldMatrix, baseHalfWorldPlacementMatrix } from '../../common/basehalfWorldJoints.js';
import { baseHalfWorldPlaceAfter, moveBaseHalfWorldObject } from '../../common/basehalfWorldPlaces.js';

const near = (actual: number, expected: number, tolerance = 1e-9) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not ${expected}`);
const nearAll = (actual: readonly number[], expected: readonly number[], tolerance = 1e-9) => actual.forEach((value, index) => near(value, expected[index], tolerance));

type Placed = Pick<IBaseHalfWorldObject, 'rotate' | 'at' | 'turns'>;

suite('BaseHalf: the place a hand gives an object in its file', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const placed = (at: BaseHalfWorldVec3, rotate: BaseHalfWorldVec3, turns: readonly IBaseHalfWorldTurn[] = []): Placed => ({ at, rotate, turns });
	/** Numbers that look like none in particular, the same at each run. */
	const random = (() => {
		let state = 12345;
		return () => (state = (state * 1103515245 + 12345) % 2147483648) / 2147483648;
	})();

	/** Every point of the object stands where the change put it. */
	function assertStands(object: Placed, change: BaseHalfWorldMatrix): void {
		const place = baseHalfWorldPlaceAfter(object, change);
		const before = baseHalfWorldPlacementMatrix(object), after = baseHalfWorldPlacementMatrix({ ...object, ...place });
		for (const point of [[0, 0, 0], [10, 0, 0], [0, 20, 0], [-3, 4, 30]] as BaseHalfWorldVec3[]) {
			nearAll(applyBaseHalfWorldMatrix(after, point), applyBaseHalfWorldMatrix(change, applyBaseHalfWorldMatrix(before, point)), 1e-6);
		}
	}

	test('a move changes the place and leaves the turns as they are', () => {
		assert.deepStrictEqual(baseHalfWorldPlaceAfter(placed([10, 20, 30], [270, 0, -400]), baseHalfWorldHandleMatrix({ move: [1, -2, 3.5] }, [0, 0, 0])), { at: [11, 18, 33.5], rotate: [270, 0, -400] });
	});

	test('a turn about a point puts the object where the hand turned it, whatever turns it had', () => {
		for (let i = 0; i < 200; i++) {
			const angle = () => Math.round((random() * 720 - 360) * 10) / 10;
			const object = placed([random() * 100, random() * 100, random() * 100], [angle(), angle(), angle()]);
			const axis = Math.floor(random() * 3) as 0 | 1 | 2;
			assertStands(object, baseHalfWorldHandleMatrix({ turn: { axis, degrees: angle() } }, [random() * 50, random() * 50, random() * 50]));
		}
	});

	test('an object that stands a quarter turn about y is turned too, where the turns about x and z are one', () => {
		for (const y of [90, -90, 270]) {
			for (const axis of [0, 1, 2] as const) {
				assertStands(placed([5, 6, 7], [0, y, 0]), baseHalfWorldHandleMatrix({ turn: { axis, degrees: 30 } }, [1, 2, 3]));
				assertStands(placed([5, 6, 7], [40, 0, 10]), baseHalfWorldHandleMatrix({ turn: { axis, degrees: y } }, [1, 2, 3]));
			}
		}
	});

	test('the angles are those nearest to the ones the file had, from -180 to 180', () => {
		const turned = (rotate: BaseHalfWorldVec3, axis: 0 | 1 | 2, degrees: number) => baseHalfWorldPlaceAfter(placed([0, 0, 0], rotate), baseHalfWorldHandleMatrix({ turn: { axis, degrees } }, [0, 0, 0])).rotate.map(value => Math.round(value * 1e6) / 1e6 + 0);
		assert.deepStrictEqual(turned([0, 0, 0], 2, 45), [0, 0, 45]);
		assert.deepStrictEqual(turned([0, 0, 170], 2, 30), [0, 0, -160]);
		assert.deepStrictEqual(turned([0, 0, 135], 2, 45), [0, 0, 180]);
		assert.deepStrictEqual(turned([90, 0, 0], 0, 15), [105, 0, 0]);
		// A lid turned upside down stays a lid turned about x, with its turn about z.
		assert.deepStrictEqual(turned([180, 0, 0], 2, 30), [180, 0, 30]);
		assert.deepStrictEqual(turned([0, 80, 0], 1, 30), [0, 110, 0]);
	});

	test('an object with a turn of its own stands where the hand put it once the turn is made', () => {
		const hinge: IBaseHalfWorldTurn = { axis: [0, 0, 1], at: [10, 5, 0], angle: 40 };
		const lean: IBaseHalfWorldTurn = { axis: [1, 0.3, 0], at: [0, 0, 12], angle: -25 };
		for (const turns of [[hinge], [hinge, lean]]) {
			const object = placed([12, 0, 4], [0, 15, 30], turns);
			assertStands(object, baseHalfWorldHandleMatrix({ move: [4, 0, 0] }, [0, 0, 0]));
			assertStands(object, baseHalfWorldHandleMatrix({ move: [0, -3, 7] }, [0, 0, 0]));
			assertStands(object, baseHalfWorldHandleMatrix({ turn: { axis: 0, degrees: 60 } }, [3, 9, 2]));
		}
		// Turned by a quarter about z, a move along x in the world is one along y of its own.
		const place = baseHalfWorldPlaceAfter(placed([0, 0, 0], [0, 0, 0], [{ axis: [0, 0, 1], at: [0, 0, 0], angle: 90 }]), baseHalfWorldHandleMatrix({ move: [7, 0, 0] }, [0, 0, 0]));
		nearAll(place.at, [0, -7, 0], 1e-12);
		nearAll(place.rotate, [0, 0, 0]);
	});

	test('only the numbers that change are written, and every other character stays', () => {
		const text = [
			'{',
			'\t// The lid lies on the base.',
			'\t"units": "mm",',
			'\t"parameters": { "wall": 2 },',
			'\t"objects": [',
			'\t\t{ "name": "lid", "at": [10, "wall * 2", 30.5], "rotate": [0, 0, 90], "steps": [{ "name": "body", "box": { "size": [10, 10, 2] } }] },',
			'\t\t{ "name": "base", "steps": [{ "name": "body", "box": { "size": [10, 10, 2] } }] }',
			'\t]',
			'}',
			''
		].join('\n');
		const lid = { path: 'objects[0]', ...placed([10, 4, 30.5], [0, 0, 90]) };
		assert.strictEqual(moveBaseHalfWorldObject(text, lid, baseHalfWorldHandleMatrix({ move: [2.5, 0, 0] }, [0, 0, 0])), text.replace('"at": [10, ', '"at": [12.5, '));
		assert.strictEqual(moveBaseHalfWorldObject(text, lid, baseHalfWorldHandleMatrix({ move: [0, 2.5, -1] }, [0, 0, 0])), text.replace('"wall * 2", 30.5]', '6.5, 29.5]'));
		// About the object's own origin a turn writes its angle alone.
		assert.strictEqual(moveBaseHalfWorldObject(text, lid, baseHalfWorldHandleMatrix({ turn: { axis: 2, degrees: -45 } }, [10, 4, 0])), text.replace('[0, 0, 90]', '[0, 0, 45]'));
		// About another point its place goes around too.
		assert.strictEqual(moveBaseHalfWorldObject(text, lid, baseHalfWorldHandleMatrix({ turn: { axis: 2, degrees: 180 } }, [15, 4, 0])), text.replace('"at": [10, ', '"at": [20, ').replace('[0, 0, 90]', '[0, 0, -90]'));
		// A whole turn changes nothing.
		assert.strictEqual(moveBaseHalfWorldObject(text, lid, baseHalfWorldHandleMatrix({ turn: { axis: 2, degrees: 360 } }, [15, 4, 0])), text);
		assert.strictEqual(moveBaseHalfWorldObject(text, { ...lid, path: 'objects[7]' }, baseHalfWorldHandleMatrix({ move: [1, 0, 0] }, [0, 0, 0])), undefined);
	});

	test('an object without a place is given the list it needs, before its steps', () => {
		const text = [
			'{',
			'\t"units": "mm",',
			'\t"objects": [',
			'\t\t{',
			'\t\t\t"name": "base",',
			'\t\t\t"steps": [{ "name": "body", "box": { "size": [10, 10, 2] } }]',
			'\t\t}',
			'\t]',
			'}',
			''
		].join('\n');
		const base = { path: 'objects[0]', ...placed([0, 0, 0], [0, 0, 0]) };
		const moved = moveBaseHalfWorldObject(text, base, baseHalfWorldHandleMatrix({ move: [0, 0, 4] }, [0, 0, 0]))!;
		assert.deepStrictEqual(JSON.parse(moved).objects[0], { name: 'base', at: [0, 0, 4], steps: [{ name: 'body', box: { size: [10, 10, 2] } }] });
		assert.deepStrictEqual(Object.keys(JSON.parse(moved).objects[0]), ['name', 'at', 'steps']);
		const turned = moveBaseHalfWorldObject(text, base, baseHalfWorldHandleMatrix({ turn: { axis: 0, degrees: 90 } }, [0, 0, 1]))!;
		assert.deepStrictEqual(JSON.parse(turned).objects[0], { name: 'base', at: [0, 1, 1], rotate: [90, 0, 0], steps: [{ name: 'body', box: { size: [10, 10, 2] } }] });
	});
});
