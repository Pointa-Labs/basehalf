/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { baseHalfWorldDraggedNumber, setBaseHalfWorldValue } from '../../../../platform/basehalfWorlds/common/basehalfWorldEdits.js';
import { BaseHalfWorldVec3, IBaseHalfWorldObject } from '../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { BaseHalfWorldMatrix, applyBaseHalfWorldMatrix, baseHalfWorldMatrixAfter, baseHalfWorldPlacementMatrix, invertBaseHalfWorldMatrix } from './basehalfWorldJoints.js';

/**
 * The place an object of a world has in its file once a hand moved and turned
 * it in the world (docs/specs/worlds.md, "Changing a world by hand", "Moving
 * and turning an object", D215): the `at` and the `rotate` with which the
 * object, turned by the `turn` the file gives it, stands where the hand put
 * it.
 */
export interface IBaseHalfWorldPlace {
	readonly at: BaseHalfWorldVec3;
	readonly rotate: BaseHalfWorldVec3;
}

/** A change smaller than this, in millimetres or degrees, is of the last figures of the arithmetic and not of the hand. */
const NOTHING = 5e-7;

const DEGREES = 180 / Math.PI;

/** The angle that is an angle but for whole turns, from -180 to 180. */
function within(angle: number): number {
	const rest = angle - 360 * Math.round(angle / 360);
	return rest <= -180 ? rest + 360 : rest;
}

/** The turns about `x`, then `y`, then `z` that make up a turn, nearest to three they may be near to, in degrees. */
function anglesOf(matrix: BaseHalfWorldMatrix, before: BaseHalfWorldVec3): [number, number, number] {
	const at = (row: number, column: number) => matrix[row * 4 + column];
	const sinY = Math.max(-1, Math.min(1, -at(2, 0)));
	if (Math.abs(sinY) > 1 - 1e-12) {
		// A quarter turn about y lays the turns about x and z on one line: the turn about z stays as it is.
		const z = before[2];
		const sum = sinY > 0 ? Math.atan2(at(0, 1), at(0, 2)) * DEGREES : Math.atan2(-at(0, 1), -at(0, 2)) * DEGREES;
		return [within(sinY > 0 ? sum + z : sum - z), sinY > 0 ? 90 : -90, z];
	}
	const y = Math.asin(sinY) * DEGREES;
	const x = Math.atan2(at(2, 1), at(2, 2)) * DEGREES, z = Math.atan2(at(1, 0), at(0, 0)) * DEGREES;
	// Two triples make up every turn.
	const ways: [number, number, number][] = [[within(x), within(y), within(z)], [within(x + 180), within(180 - y), within(z + 180)]];
	const away = (way: [number, number, number]) => way.reduce((sum, angle, axis) => sum + Math.abs(within(angle - before[axis])), 0);
	return away(ways[0]) <= away(ways[1]) ? ways[0] : ways[1];
}

/** The place an object has after everything of it was moved and turned in the world by a matrix. */
export function baseHalfWorldPlaceAfter(object: Pick<IBaseHalfWorldObject, 'rotate' | 'at' | 'turns'>, change: BaseHalfWorldMatrix): IBaseHalfWorldPlace {
	// What the file turns the object by comes after its place: the change is undone and done on the other side of it.
	const turned = baseHalfWorldPlacementMatrix({ rotate: [0, 0, 0], at: [0, 0, 0], turns: object.turns });
	const before = baseHalfWorldMatrixAfter(baseHalfWorldMatrixAfter(turned, change), invertBaseHalfWorldMatrix(turned));
	const at = applyBaseHalfWorldMatrix(before, object.at);
	const isTurn = [0, 1, 2].some(row => [0, 1, 2].some(column => Math.abs(before[row * 4 + column] - (row === column ? 1 : 0)) > 1e-12));
	const rotate = isTurn ? anglesOf(baseHalfWorldMatrixAfter(baseHalfWorldPlacementMatrix({ rotate: object.rotate, at: object.at, turns: [] }), before), object.rotate) : object.rotate;
	return { at, rotate };
}

/**
 * The text of a world file with an object moved and turned by a matrix: each
 * coordinate and each angle that changes, as a number, and every other
 * character as it is. Nothing where the text holds no such object.
 */
export function moveBaseHalfWorldObject(text: string, object: Pick<IBaseHalfWorldObject, 'path' | 'rotate' | 'at' | 'turns'>, change: BaseHalfWorldMatrix): string | undefined {
	const place = baseHalfWorldPlaceAfter(object, change);
	let next: string | undefined = text;
	for (const field of ['at', 'rotate'] as const) {
		for (const axis of [0, 1, 2]) {
			const apart = field === 'at' ? place.at[axis] - object.at[axis] : within(place.rotate[axis] - object.rotate[axis]);
			if (next !== undefined && Math.abs(apart) > NOTHING) {
				next = setBaseHalfWorldValue(next, `${object.path}.${field}[${axis}]`, baseHalfWorldDraggedNumber(place[field][axis]));
			}
		}
	}
	return next;
}
