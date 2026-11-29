/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { baseHalfWorldThreadDiameter } from './basehalfWorldFasteners.js';
import { BASEHALF_WORLD_HOLE_REACH, BaseHalfWorldThread, BaseHalfWorldVec3, IBaseHalfWorldHoleStep } from './basehalfWorldFormat.js';
import { BaseHalfWorldBody, IBaseHalfWorldBounds, IBaseHalfWorldKernel } from './basehalfWorldKernel.js';

/**
 * What the builder of worlds measures between a screw and its part
 * (docs/specs/worlds.md, "A screw in its thread" and "Objects that share
 * space", D178): the thread of a hole that a screw of its thread takes, and
 * whether an answer of the space two bodies share is one they can give.
 */

/**
 * The thread of a hole, where the hole's step made it: about its axis from
 * a hundredth inside its wall to a hundredth beyond the thread's major
 * diameter, from two hundredths before `from` to the floor at `to`, or to
 * two hundredths beyond `to` for a hole that goes through. Whoever gets it
 * releases it.
 */
export function baseHalfWorldThreadSolid(kernel: IBaseHalfWorldKernel, hole: IBaseHalfWorldHoleStep, thread: BaseHalfWorldThread): BaseHalfWorldBody {
	const deep = Math.hypot(hole.to[0] - hole.from[0], hole.to[1] - hole.from[1], hole.to[2] - hole.from[2]);
	const along = (distance: number): BaseHalfWorldVec3 => [0, 1, 2].map(axis => hole.from[axis] + (hole.to[axis] - hole.from[axis]) * distance / deep) as [number, number, number];
	const reach = BASEHALF_WORLD_HOLE_REACH;
	const outer = kernel.cylinder(along(-2 * reach), along(hole.through ? deep + 2 * reach : deep), baseHalfWorldThreadDiameter(thread) / 2 + reach);
	let inner: BaseHalfWorldBody | undefined;
	try {
		// The inner side goes on past both ends, so that no face of it lies in a face of the outer.
		inner = kernel.cylinder(along(-3 * reach), along(deep + 3 * reach), hole.radius - reach);
		return kernel.combine(outer, inner, 'cut');
	} finally {
		kernel.release(outer);
		if (inner !== undefined) {
			kernel.release(inner);
		}
	}
}

/**
 * Whether two bodies can share this much: not more than the smaller of them
 * holds, nor the whole of one whose box does not lie within the other's, each
 * within what the volumes are measured to. `whole` is the volume of either,
 * and `least` the space below which two bodies share none.
 */
export function baseHalfWorldPossibleShare(kernel: IBaseHalfWorldKernel, a: BaseHalfWorldBody, b: BaseHalfWorldBody, volume: number, whole: (body: BaseHalfWorldBody) => number, least: number): boolean {
	if (!(volume > least)) {
		return true;
	}
	const ofA = whole(a), ofB = whole(b);
	const near = (one: number, other: number) => Math.abs(one - other) <= other * 1e-5 + least;
	if (volume > Math.min(ofA, ofB) && !near(volume, Math.min(ofA, ofB))) {
		return false;
	}
	const within = (one: IBaseHalfWorldBounds, other: IBaseHalfWorldBounds) => [0, 1, 2].every(axis => one.min[axis] >= other.min[axis] - 1e-6 && one.max[axis] <= other.max[axis] + 1e-6);
	const boxA = kernel.bounds(a), boxB = kernel.bounds(b);
	return !(near(volume, ofA) && !within(boxA, boxB)) && !(near(volume, ofB) && !within(boxB, boxA));
}
