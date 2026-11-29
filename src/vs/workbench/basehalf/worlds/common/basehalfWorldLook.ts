/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfWorldVec3 } from '../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { BASEHALF_WORLD_PICTURE_FILL, baseHalfWorldViewAxes } from '../../../../platform/basehalfWorlds/common/basehalfWorldPicture.js';

/**
 * The look of the world view (docs/specs/worlds.md, "The world view"): from
 * where a world is seen, what of it is in the middle of the view, and how
 * large. The view is parallel, as the picture on the card is, and `z` stays
 * up. Everything here is numbers: the view draws a look, and the tests need
 * no window.
 */
export interface IBaseHalfWorldLook {
	/** The direction to the eye around `z`, in radians: its angle in the plane of `x` and `y`, counted from `x` towards `y`. */
	readonly turn: number;
	/** How far above the horizon the eye is, in radians; below it when negative. */
	readonly tilt: number;
	/** The point of the world in the middle of the view, in millimetres. A turn is about this point. */
	readonly center: BaseHalfWorldVec3;
	/** Pixels of the view for one millimetre of the world. */
	readonly scale: number;
}

/** From where a world is seen, without what is in the middle and how large. */
export interface IBaseHalfWorldDirection {
	readonly turn: number;
	readonly tilt: number;
}

/** The size of the view, in its own pixels. */
export interface IBaseHalfWorldViewSize {
	readonly width: number;
	readonly height: number;
}

/** A place in the view, in its pixels from its top left corner. */
export interface IBaseHalfWorldViewPoint {
	readonly x: number;
	readonly y: number;
}

/** The directions of a look: to the right and up in the view, and towards the eye. Each has the length 1. */
export interface IBaseHalfWorldLookAxes {
	readonly right: BaseHalfWorldVec3;
	readonly up: BaseHalfWorldVec3;
	readonly toEye: BaseHalfWorldVec3;
}

/** A line through the world under a place of the view: from a point before every body, away from the eye. */
export interface IBaseHalfWorldRay {
	readonly origin: BaseHalfWorldVec3;
	/** Of length 1. */
	readonly direction: BaseHalfWorldVec3;
}

/** A drag of this many pixels turns the world by half a turn. */
const PIXELS_PER_HALF_TURN = 360;
/** A turn stops this far before the eye stands straight above or below the world, where left and right would have no meaning. */
export const BASEHALF_WORLD_TILT_LIMIT = Math.PI / 2 - Math.PI / 180;
/** The view shows a world from a twentieth of the size it fits at to two hundred times that size. */
export const BASEHALF_WORLD_MIN_ZOOM = 0.05;
export const BASEHALF_WORLD_MAX_ZOOM = 200;
/** One press of Zoom In makes the world this much larger, and one of Zoom Out as much smaller. */
export const BASEHALF_WORLD_ZOOM_STEP = 1.25;

function add(a: BaseHalfWorldVec3, b: BaseHalfWorldVec3, share: number): BaseHalfWorldVec3 {
	return [a[0] + b[0] * share, a[1] + b[1] * share, a[2] + b[2] * share];
}

function dot(a: BaseHalfWorldVec3, b: BaseHalfWorldVec3): number {
	return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/**
 * The directions of a look. To the right is always level, which is what
 * keeps `z` up in the view: the eye goes around the world and above or below
 * it, and never leans.
 */
export function baseHalfWorldLookAxes(direction: IBaseHalfWorldDirection): IBaseHalfWorldLookAxes {
	const cosTurn = Math.cos(direction.turn), sinTurn = Math.sin(direction.turn);
	const cosTilt = Math.cos(direction.tilt), sinTilt = Math.sin(direction.tilt);
	return {
		right: [-sinTurn, cosTurn, 0],
		up: [-sinTilt * cosTurn, -sinTilt * sinTurn, cosTilt],
		toEye: [cosTilt * cosTurn, cosTilt * sinTurn, sinTilt]
	};
}

/** The direction the view opens with: the one of the picture on the card, from the front, the right, and above. */
export function baseHalfWorldOpeningDirection(): IBaseHalfWorldDirection {
	const { toEye } = baseHalfWorldViewAxes('iso');
	return { turn: Math.atan2(toEye[1], toEye[0]), tilt: Math.asin(toEye[2]) };
}

/** What points span as a look sees them: to the right, up, and towards the eye. */
interface ISpan {
	readonly min: BaseHalfWorldVec3;
	readonly max: BaseHalfWorldVec3;
}

function spanOf(positions: readonly Float32Array[], axes: IBaseHalfWorldLookAxes): ISpan | undefined {
	const min: [number, number, number] = [Infinity, Infinity, Infinity];
	const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
	for (const points of positions) {
		for (let i = 0; i + 2 < points.length; i += 3) {
			const point: BaseHalfWorldVec3 = [points[i], points[i + 1], points[i + 2]];
			const seen = [dot(point, axes.right), dot(point, axes.up), dot(point, axes.toEye)];
			for (let axis = 0; axis < 3; axis++) {
				min[axis] = Math.min(min[axis], seen[axis]);
				max[axis] = Math.max(max[axis], seen[axis]);
			}
		}
	}
	return Number.isFinite(min[0]) ? { min, max } : undefined;
}

/**
 * The look from a direction that fits points to the view as the picture on
 * the card fits them: what they span to the right and up fills the same
 * share of the frame, and its middle is the middle of the view. `positions`
 * are the corners of the bodies, three numbers each. Nothing is returned for
 * no points and for a view without room. `room` is how much of the view's
 * width, from its left, the points are fitted to, where a panel lies over
 * the rest (docs/specs/worlds.md, "Changing a world by hand"): their middle
 * is then the middle of that room.
 */
export function fitBaseHalfWorldLook(direction: IBaseHalfWorldDirection, positions: readonly Float32Array[], size: IBaseHalfWorldViewSize, room = size.width): IBaseHalfWorldLook | undefined {
	const width = Math.min(room, size.width);
	if (!(width > 0) || !(size.height > 0)) {
		return undefined;
	}
	const axes = baseHalfWorldLookAxes(direction);
	const span = spanOf(positions, axes);
	if (!span) {
		return undefined;
	}
	const spanX = Math.max(span.max[0] - span.min[0], 1e-9);
	const spanY = Math.max(span.max[1] - span.min[1], 1e-9);
	const scale = Math.min(width * BASEHALF_WORLD_PICTURE_FILL / spanX, size.height * BASEHALF_WORLD_PICTURE_FILL / spanY);
	const middle = [(span.min[0] + span.max[0]) / 2, (span.min[1] + span.max[1]) / 2, (span.min[2] + span.max[2]) / 2];
	// The middle of the view lies that far to the right of the middle of the room.
	const beyond = (size.width - width) / 2 / scale;
	const center = add(add(add([0, 0, 0], axes.right, middle[0] + beyond), axes.up, middle[1]), axes.toEye, middle[2]);
	return { turn: direction.turn, tilt: direction.tilt, center, scale };
}

/**
 * The look after a drag of `dx` pixels to the right and `dy` down: the world
 * turns with the pointer about the middle of the view. To the right turns it
 * about `z`; down tilts its top towards the eye, and stops before the eye
 * stands straight above or below.
 */
export function turnBaseHalfWorldLook(look: IBaseHalfWorldLook, dx: number, dy: number): IBaseHalfWorldLook {
	const rate = Math.PI / PIXELS_PER_HALF_TURN;
	const tilt = Math.max(-BASEHALF_WORLD_TILT_LIMIT, Math.min(BASEHALF_WORLD_TILT_LIMIT, look.tilt + dy * rate));
	// Kept between a half turn either way, so that a look turned many times round stays exact.
	let turn = (look.turn - dx * rate) % (2 * Math.PI);
	if (turn > Math.PI) {
		turn -= 2 * Math.PI;
	} else if (turn < -Math.PI) {
		turn += 2 * Math.PI;
	}
	return { ...look, turn, tilt };
}

/** The look after the world moved in the view by `dx` pixels to the right and `dy` down. */
export function panBaseHalfWorldLook(look: IBaseHalfWorldLook, dx: number, dy: number): IBaseHalfWorldLook {
	const axes = baseHalfWorldLookAxes(look);
	return { ...look, center: add(add(look.center, axes.right, -dx / look.scale), axes.up, dy / look.scale) };
}

/**
 * The look with the world `factor` times as large, where the place of the
 * world under `at` stays under it. `limits` are the smallest and the largest
 * scale the view shows.
 */
export function zoomBaseHalfWorldLook(look: IBaseHalfWorldLook, factor: number, at: IBaseHalfWorldViewPoint, size: IBaseHalfWorldViewSize, limits: { readonly min: number; readonly max: number }): IBaseHalfWorldLook {
	if (!Number.isFinite(factor) || factor <= 0) {
		return look;
	}
	const scale = Math.max(limits.min, Math.min(limits.max, look.scale * factor));
	if (scale === look.scale) {
		return look;
	}
	const axes = baseHalfWorldLookAxes(look);
	const fromMiddleX = at.x - size.width / 2;
	const fromMiddleY = at.y - size.height / 2;
	// What was `fromMiddle / look.scale` millimetres from the middle is `fromMiddle / scale` from it now.
	const moved = 1 / look.scale - 1 / scale;
	return { ...look, scale, center: add(add(look.center, axes.right, fromMiddleX * moved), axes.up, -fromMiddleY * moved) };
}

/**
 * The look that turns about another point: the middle of the view moves
 * along the line of sight to where `point` is, which changes nothing that is
 * drawn. A turn is about what is in the middle of the view, so the view gives
 * the place of a body there before a turn begins.
 */
export function baseHalfWorldLookAbout(look: IBaseHalfWorldLook, point: BaseHalfWorldVec3): IBaseHalfWorldLook {
	const { toEye } = baseHalfWorldLookAxes(look);
	return { ...look, center: add(look.center, toEye, dot(point, toEye) - dot(look.center, toEye)) };
}

/** Where a point of the world is in the view, in its pixels, and how far it is towards the eye from the middle. */
export function baseHalfWorldPointInView(look: IBaseHalfWorldLook, size: IBaseHalfWorldViewSize, point: BaseHalfWorldVec3): IBaseHalfWorldViewPoint & { readonly towardsEye: number } {
	const axes = baseHalfWorldLookAxes(look);
	const from: BaseHalfWorldVec3 = [point[0] - look.center[0], point[1] - look.center[1], point[2] - look.center[2]];
	return {
		x: size.width / 2 + dot(from, axes.right) * look.scale,
		y: size.height / 2 - dot(from, axes.up) * look.scale,
		towardsEye: dot(from, axes.toEye)
	};
}

/**
 * The line through the world under a place of the view. It starts `before`
 * millimetres towards the eye from the middle of the view, which must be
 * farther than any body reaches.
 */
export function baseHalfWorldRayAt(look: IBaseHalfWorldLook, size: IBaseHalfWorldViewSize, at: IBaseHalfWorldViewPoint, before: number): IBaseHalfWorldRay {
	const axes = baseHalfWorldLookAxes(look);
	const origin = add(add(add(look.center, axes.right, (at.x - size.width / 2) / look.scale), axes.up, -(at.y - size.height / 2) / look.scale), axes.toEye, before);
	return { origin, direction: [-axes.toEye[0], -axes.toEye[1], -axes.toEye[2]] };
}

/**
 * How far a body can be from the middle of the view: the distance to the
 * farthest corner of the boxes that hold the bodies. The view places its eye
 * and starts its rays beyond it.
 */
export function baseHalfWorldReach(look: IBaseHalfWorldLook, boxes: readonly { readonly min: BaseHalfWorldVec3; readonly max: BaseHalfWorldVec3 }[]): number {
	let reach = 0;
	for (const box of boxes) {
		for (let corner = 0; corner < 8; corner++) {
			const x = (corner & 1 ? box.max : box.min)[0] - look.center[0];
			const y = (corner & 2 ? box.max : box.min)[1] - look.center[1];
			const z = (corner & 4 ? box.max : box.min)[2] - look.center[2];
			reach = Math.max(reach, Math.hypot(x, y, z));
		}
	}
	return reach;
}

/** The zoom the control shows: the scale of a look as a share of the scale at which the world fits the view. */
export function baseHalfWorldZoom(look: IBaseHalfWorldLook, fitScale: number): number {
	return fitScale > 0 ? look.scale / fitScale : 1;
}

/** The zoom as the control writes it, such as `125%`. */
export function formatBaseHalfWorldZoom(zoom: number): string {
	const percent = zoom * 100;
	return `${percent >= 10 ? Math.round(percent) : Math.round(percent * 10) / 10}%`;
}
