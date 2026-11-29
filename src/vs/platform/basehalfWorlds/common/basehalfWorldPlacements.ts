/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfWorldVec3, IBaseHalfWorldCopy } from './basehalfWorldFormat.js';

/**
 * How a copy of a step's solid and an object's placement turn and move a
 * body (docs/specs/worlds.md, "Steps that make a shape" and "The world
 * file"), as the builder of worlds gives them to the kernel and follows a
 * point of a body to where it goes.
 */
/** A copy's turn and move as the kernel takes them, and the way back from the copy to the solid it is a copy of. */
export interface IRigid {
	/** The turns about x, then y, then z, about the origin, in degrees. */
	readonly rotate: BaseHalfWorldVec3;
	readonly move: BaseHalfWorldVec3;
	/** Where a point of the copy is in the first solid. */
	readonly back: (point: BaseHalfWorldVec3) => BaseHalfWorldVec3;
	/** A direction of the copy as it is in the first solid. */
	readonly backDirection: (direction: BaseHalfWorldVec3) => BaseHalfWorldVec3;
	/** The mirrors the copy is made in, in place of a turn and a move. */
	readonly mirror?: IBaseHalfWorldCopy['mirror'];
}

export function rigidOf(copy: IBaseHalfWorldCopy): IRigid {
	if (copy.mirror) {
		// A mirror is its own way back: a point across each mirror's plane, a direction turned over across each axis.
		const { at, axes } = copy.mirror;
		const flipped = (value: BaseHalfWorldVec3, about: BaseHalfWorldVec3): BaseHalfWorldVec3 => [0, 1, 2].map(axis => (axes as readonly number[]).includes(axis) ? 2 * about[axis] - value[axis] : value[axis]) as [number, number, number];
		return { rotate: [0, 0, 0], move: [0, 0, 0], mirror: copy.mirror, back: point => flipped(point, at), backDirection: direction => flipped(direction, [0, 0, 0]) };
	}
	if (!copy.turn) {
		const move = copy.move;
		return { rotate: [0, 0, 0], move, back: point => [point[0] - move[0], point[1] - move[1], point[2] - move[2]], backDirection: direction => direction };
	}
	// The turn as a matrix, by rows.
	const [x, y, z] = copy.turn.axis;
	const c = Math.cos(copy.turn.angle * Math.PI / 180), s = Math.sin(copy.turn.angle * Math.PI / 180), k = 1 - c;
	const r = [
		[c + x * x * k, x * y * k - z * s, x * z * k + y * s],
		[y * x * k + z * s, c + y * y * k, y * z * k - x * s],
		[z * x * k - y * s, z * y * k + x * s, c + z * z * k]
	];
	const turned = (point: BaseHalfWorldVec3): BaseHalfWorldVec3 => [0, 1, 2].map(row => r[row][0] * point[0] + r[row][1] * point[1] + r[row][2] * point[2]) as [number, number, number];
	const backDirection = (direction: BaseHalfWorldVec3): BaseHalfWorldVec3 => [0, 1, 2].map(column => r[0][column] * direction[0] + r[1][column] * direction[1] + r[2][column] * direction[2]) as [number, number, number];
	// A turn about a line through `at` is the turn about the origin and a move.
	const at = copy.turn.at;
	const atTurned = turned(at);
	const move: BaseHalfWorldVec3 = [at[0] - atTurned[0] + copy.move[0], at[1] - atTurned[1] + copy.move[1], at[2] - atTurned[2] + copy.move[2]];
	// The same turn as turns about x, then y, then z.
	const degrees = (angle: number) => angle * 180 / Math.PI;
	const sy = Math.max(-1, Math.min(1, -r[2][0]));
	const rotate: BaseHalfWorldVec3 = Math.abs(sy) < 1 - 1e-12
		? [degrees(Math.atan2(r[2][1], r[2][2])), degrees(Math.asin(sy)), degrees(Math.atan2(r[1][0], r[0][0]))]
		: [degrees(Math.atan2(-r[1][2], r[1][1])), degrees(Math.asin(sy)), 0];
	return { rotate, move, back: point => backDirection([point[0] - move[0], point[1] - move[1], point[2] - move[2]]), backDirection };
}

/** Where a point goes when its object is turned about x, then y, then z, and then moved. */
export function placementOf(rotate: BaseHalfWorldVec3, move: BaseHalfWorldVec3): (point: BaseHalfWorldVec3) => BaseHalfWorldVec3 {
	const [cx, cy, cz] = rotate.map(angle => Math.cos(angle * Math.PI / 180));
	const [sx, sy, sz] = rotate.map(angle => Math.sin(angle * Math.PI / 180));
	return ([x, y, z]) => {
		const y1 = y * cx - z * sx, z1 = y * sx + z * cx;
		const x2 = x * cy + z1 * sy, z2 = -x * sy + z1 * cy;
		const x3 = x2 * cz - y1 * sz, y3 = x2 * sz + y1 * cz;
		return [x3 + move[0], y3 + move[1], z2 + move[2]];
	};
}
