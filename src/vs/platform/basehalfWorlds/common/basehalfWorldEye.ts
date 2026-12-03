/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * Where the eye is when a world is seen with near and far
 * (docs/specs/worlds.md, "The world view", D215): the picture on the card and
 * the look the world view opens on are both seen from here, so that a world
 * looks the same on its card and in its view. This module imports nothing.
 */

type Vec3 = readonly [number, number, number];

/** The eye of a fitted look stands this many radii of the bodies from their middle. */
export const BASEHALF_WORLD_EYE_RADII = 3.5;

export interface IBaseHalfWorldEye {
	/** The point in the middle of the frame, as far from the eye as the middle of the box around the points. */
	readonly center: Vec3;
	/** How far the eye is from that point, in millimetres. */
	readonly distance: number;
	/** How far the eye is from that point in units of the frame: a millimetre there is `focal / distance` of them. */
	readonly focal: number;
}

/** Nearer than this to the middle, in units of the frame, the outline of the points is in the middle. */
const IN_THE_MIDDLE = 1e-7;
/** Each round of the search puts the outline of the same points in the middle; it ends when they stay the same, which takes a few. */
const ROUNDS = 24;

/**
 * The eye that sees points from a direction: {@link BASEHALF_WORLD_EYE_RADII}
 * radii from the middle of the box around them, with their outline in the
 * middle of the frame and as large as `fill` of it. Where that middle is, and
 * so where the eye is, does not depend on the proportions of the frame.
 * `beyond` is how far the middle of the outline lies to the left of the
 * middle of the frame, in its units. Nothing is returned for no points.
 */
export function fitBaseHalfWorldEye(axes: { readonly right: Vec3; readonly up: Vec3; readonly toEye: Vec3 }, positions: readonly Float32Array[], frame: { readonly width: number; readonly height: number }, fill: number, beyond = 0): IBaseHalfWorldEye | undefined {
	const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
	let count = 0;
	for (const points of positions) {
		for (let i = 0; i + 2 < points.length; i += 3) {
			for (let axis = 0; axis < 3; axis++) {
				min[axis] = Math.min(min[axis], points[i + axis]);
				max[axis] = Math.max(max[axis], points[i + axis]);
			}
			count++;
		}
	}
	if (count === 0) {
		return undefined;
	}
	const middle = [0, 1, 2].map(axis => (min[axis] + max[axis]) / 2);
	// Each point as the eye sees it: how far to the right and up from the middle, and how far from the plane of the middle towards the eye.
	const seen = new Float64Array(count * 3);
	let radius = 0;
	let at = 0;
	for (const points of positions) {
		for (let i = 0; i + 2 < points.length; i += 3) {
			const x = points[i] - middle[0], y = points[i + 1] - middle[1], z = points[i + 2] - middle[2];
			radius = Math.max(radius, x * x + y * y + z * z);
			seen[at++] = x * axes.right[0] + y * axes.right[1] + z * axes.right[2];
			seen[at++] = x * axes.up[0] + y * axes.up[1] + z * axes.up[2];
			seen[at++] = x * axes.toEye[0] + y * axes.toEye[1] + z * axes.toEye[2];
		}
	}
	const distance = Math.max(Math.sqrt(radius), 1e-9) * BASEHALF_WORLD_EYE_RADII;
	let toRight = 0, toTop = 0, focal = 1;
	for (let round = 0; round < ROUNDS; round++) {
		// The outline, as slopes of the lines from the eye, and how far from the eye the points are that make it.
		let left = Infinity, right = -Infinity, bottom = Infinity, top = -Infinity;
		let leftFar = 1, rightFar = 1, bottomFar = 1, topFar = 1;
		for (let i = 0; i < seen.length; i += 3) {
			const far = distance - seen[i + 2];
			const x = (seen[i] - toRight) / far, y = (seen[i + 1] - toTop) / far;
			if (x < left) { left = x; leftFar = far; }
			if (x > right) { right = x; rightFar = far; }
			if (y < bottom) { bottom = y; bottomFar = far; }
			if (y > top) { top = y; topFar = far; }
		}
		const least = 1e-9 / distance;
		focal = Math.min(frame.width * fill / Math.max(right - left, least), frame.height * fill / Math.max(top - bottom, least));
		const offX = left + right + 2 * beyond / focal, offY = bottom + top;
		if (Math.abs(offX) * focal < IN_THE_MIDDLE && Math.abs(offY) * focal < IN_THE_MIDDLE) {
			break;
		}
		// The eye goes to where the same points are as far to one side as to the other.
		toRight += offX / (1 / leftFar + 1 / rightFar);
		toTop += offY / (1 / bottomFar + 1 / topFar);
	}
	const center = [0, 1, 2].map(axis => middle[axis] + axes.right[axis] * toRight + axes.up[axis] * toTop) as [number, number, number];
	return { center, distance, focal };
}
