/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { fitBaseHalfWorldEye } from '../../../../platform/basehalfWorlds/common/basehalfWorldEye.js';
import { BaseHalfWorldVec3 } from '../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { BASEHALF_WORLD_PICTURE_FILL, baseHalfWorldViewAxes } from '../../../../platform/basehalfWorlds/common/basehalfWorldPicture.js';

/**
 * The look of the world view (docs/specs/worlds.md, "The world view"): from
 * where a world is seen, what of it is in the middle of the view, and how
 * large. What is nearer to the eye is larger, as on the card (D215), except
 * in a look straight along an axis, which is parallel; and `z` stays up.
 * Everything here is numbers: the view draws a look, and the tests need no
 * window.
 */
export interface IBaseHalfWorldLook {
	/** The direction to the eye around `z`, in radians: its angle in the plane of `x` and `y`, counted from `x` towards `y`. */
	readonly turn: number;
	/** How far above the horizon the eye is, in radians; below it when negative. */
	readonly tilt: number;
	/** The point of the world in the middle of the view, in millimetres. */
	readonly center: BaseHalfWorldVec3;
	/** Pixels of the view for one millimetre of the world that is as far from the eye as the middle. */
	readonly scale: number;
	/** How far the eye is from the middle, in pixels of that size: what is nearer to it is drawn larger. `Infinity` for a parallel look. */
	readonly focal: number;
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

/** How far the bodies reach from the middle of the view along the line of sight, in millimetres: neither is negative. */
export interface IBaseHalfWorldDepths {
	readonly towards: number;
	readonly away: number;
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
/** Nothing nearer to the eye than this share of its way to the middle is drawn or picked. */
export const BASEHALF_WORLD_NEAREST = 0.01;

function add(a: BaseHalfWorldVec3, b: BaseHalfWorldVec3, share: number): BaseHalfWorldVec3 {
	return [a[0] + b[0] * share, a[1] + b[1] * share, a[2] + b[2] * share];
}

function less(a: BaseHalfWorldVec3, b: BaseHalfWorldVec3): BaseHalfWorldVec3 {
	return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function dot(a: BaseHalfWorldVec3, b: BaseHalfWorldVec3): number {
	return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function unit(a: BaseHalfWorldVec3): BaseHalfWorldVec3 {
	const size = Math.hypot(a[0], a[1], a[2]) || 1;
	return [a[0] / size, a[1] / size, a[2] / size];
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

/** Whether a look draws what is near no larger than what is far. */
export function isBaseHalfWorldLookParallel(look: Pick<IBaseHalfWorldLook, 'focal'>): boolean {
	return look.focal === Infinity;
}

/** How far the eye is from the middle of what it looks at, in millimetres: `Infinity` in a parallel look. */
export function baseHalfWorldEyeDistance(look: IBaseHalfWorldLook): number {
	return look.focal / look.scale;
}

/** The way from a point of the world to the eye, of length 1. */
export function baseHalfWorldToEyeFrom(look: IBaseHalfWorldLook, point: BaseHalfWorldVec3): BaseHalfWorldVec3 {
	const { toEye } = baseHalfWorldLookAxes(look);
	return isBaseHalfWorldLookParallel(look) ? toEye : unit(less(add(look.center, toEye, baseHalfWorldEyeDistance(look)), point));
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
 * the card fits them: their outline fills the same share of the frame, its
 * middle is the middle of the view, and the eye is where the card's is.
 * `positions` are the corners of the bodies, three numbers each. Nothing is
 * returned for no points and for a view without room. `room` is how much of
 * the view's width, from its left, the points are fitted to, where a panel
 * lies over the rest (docs/specs/worlds.md, "Changing a world by hand"):
 * their middle is then the middle of that room. A `parallel` look is fitted
 * to what the points span to the right and up.
 */
export function fitBaseHalfWorldLook(direction: IBaseHalfWorldDirection, positions: readonly Float32Array[], size: IBaseHalfWorldViewSize, room = size.width, parallel = false): IBaseHalfWorldLook | undefined {
	const width = Math.min(room, size.width);
	if (!(width > 0) || !(size.height > 0)) {
		return undefined;
	}
	const axes = baseHalfWorldLookAxes(direction);
	// The middle of the view lies that far to the right of the middle of the room.
	const beyond = (size.width - width) / 2;
	if (!parallel) {
		const eye = fitBaseHalfWorldEye(axes, positions, { width, height: size.height }, BASEHALF_WORLD_PICTURE_FILL, beyond);
		return eye && { turn: direction.turn, tilt: direction.tilt, center: eye.center, scale: eye.focal / eye.distance, focal: eye.focal };
	}
	const span = spanOf(positions, axes);
	if (!span) {
		return undefined;
	}
	const spanX = Math.max(span.max[0] - span.min[0], 1e-9);
	const spanY = Math.max(span.max[1] - span.min[1], 1e-9);
	const scale = Math.min(width * BASEHALF_WORLD_PICTURE_FILL / spanX, size.height * BASEHALF_WORLD_PICTURE_FILL / spanY);
	const middle = [(span.min[0] + span.max[0]) / 2, (span.min[1] + span.max[1]) / 2, (span.min[2] + span.max[2]) / 2];
	const center = add(add(add([0, 0, 0], axes.right, middle[0] + beyond / scale), axes.up, middle[1]), axes.toEye, middle[2]);
	return { turn: direction.turn, tilt: direction.tilt, center, scale, focal: Infinity };
}

/** An angle between a half turn either way. */
function withinHalfTurn(angle: number): number {
	const within = angle % (2 * Math.PI);
	return within > Math.PI ? within - 2 * Math.PI : within < -Math.PI ? within + 2 * Math.PI : within;
}

/** The middle of a look that has another direction, with what is at `pivot` at the same place of the view. */
function centerAbout(look: IBaseHalfWorldLook, direction: IBaseHalfWorldDirection, pivot: BaseHalfWorldVec3): BaseHalfWorldVec3 {
	const before = baseHalfWorldLookAxes(look), after = baseHalfWorldLookAxes(direction);
	const from = less(look.center, pivot);
	return add(add(add(pivot, after.right, dot(from, before.right)), after.up, dot(from, before.up)), after.toEye, dot(from, before.toEye));
}

/** The look from another direction, with what is at `pivot` where it was in the view. */
export function baseHalfWorldLookFrom(look: IBaseHalfWorldLook, direction: IBaseHalfWorldDirection, pivot: BaseHalfWorldVec3): IBaseHalfWorldLook {
	return { ...look, turn: direction.turn, tilt: direction.tilt, center: centerAbout(look, direction, pivot) };
}

/**
 * The look after a drag of `dx` pixels to the right and `dy` down: the world
 * turns with the pointer about `pivot`, which stays where it is in the view.
 * To the right turns it about `z`; down tilts its top towards the eye, and
 * stops before the eye stands straight above or below.
 */
export function turnBaseHalfWorldLook(look: IBaseHalfWorldLook, dx: number, dy: number, pivot: BaseHalfWorldVec3 = look.center): IBaseHalfWorldLook {
	const rate = Math.PI / PIXELS_PER_HALF_TURN;
	const tilt = Math.max(-BASEHALF_WORLD_TILT_LIMIT, Math.min(BASEHALF_WORLD_TILT_LIMIT, look.tilt + dy * rate));
	// Kept between a half turn either way, so that a look turned many times round stays exact.
	return baseHalfWorldLookFrom(look, { turn: withinHalfTurn(look.turn - dx * rate), tilt }, pivot);
}

/** The look after the world moved in the view by `dx` pixels to the right and `dy` down, where `scale` pixels are a millimetre. */
export function panBaseHalfWorldLook(look: IBaseHalfWorldLook, dx: number, dy: number, scale = look.scale): IBaseHalfWorldLook {
	const axes = baseHalfWorldLookAxes(look);
	return { ...look, center: add(add(look.center, axes.right, -dx / scale), axes.up, dy / scale) };
}

/**
 * The look with the eye `factor` times as near to `about`, where that point
 * of the world stays at its place of the view and is drawn that many times as
 * large. `limits` are the smallest and the largest scale the view shows.
 */
export function zoomBaseHalfWorldLook(look: IBaseHalfWorldLook, factor: number, about: BaseHalfWorldVec3, limits: { readonly min: number; readonly max: number }): IBaseHalfWorldLook {
	if (!Number.isFinite(factor) || factor <= 0) {
		return look;
	}
	const scale = Math.max(limits.min, Math.min(limits.max, look.scale * factor));
	if (scale === look.scale) {
		return look;
	}
	return { ...look, scale, center: add(about, less(look.center, about), look.scale / scale) };
}

/**
 * The look a share of the way from one to another. The middle goes as a zoom
 * carries it, so that what both looks show stays in the view; about a `pivot`
 * it goes with the direction, so that the pivot stays where it is.
 */
export function baseHalfWorldLookBetween(from: IBaseHalfWorldLook, to: IBaseHalfWorldLook, share: number, pivot?: BaseHalfWorldVec3): IBaseHalfWorldLook {
	if (share >= 1) {
		return to;
	}
	const turn = withinHalfTurn(from.turn + withinHalfTurn(to.turn - from.turn) * share);
	const tilt = from.tilt + (to.tilt - from.tilt) * share;
	const scale = from.scale * Math.pow(to.scale / from.scale, share);
	const bent = 1 / from.focal + (1 / to.focal - 1 / from.focal) * share;
	const focal = bent > 0 ? 1 / bent : Infinity;
	if (pivot) {
		return { turn, tilt, scale, focal, center: centerAbout(from, { turn, tilt }, pivot) };
	}
	const way = 1 / from.scale - 1 / to.scale;
	const gone = Math.abs(way) * from.scale > 1e-6 ? (1 / from.scale - 1 / scale) / way : share;
	return { turn, tilt, scale, focal, center: add(from.center, less(to.center, from.center), gone) };
}

/** How far a point is towards the eye from the middle of the view. */
function towardsEye(look: IBaseHalfWorldLook, point: BaseHalfWorldVec3): number {
	return dot(less(point, look.center), baseHalfWorldLookAxes(look).toEye);
}

/** How many pixels a millimetre is for something that far towards the eye from the middle, or nothing where that is not before the eye. */
function scaleTowards(look: IBaseHalfWorldLook, towards: number): number | undefined {
	const far = 1 - towards / baseHalfWorldEyeDistance(look);
	// A hair less than the nearest: what lies just there is before the eye, whatever the last figure says.
	return far >= BASEHALF_WORLD_NEAREST * (1 - 1e-9) ? look.scale / far : undefined;
}

/** How many pixels of the view a millimetre is at a point of the world, or nothing for a point that is not before the eye. */
export function baseHalfWorldScaleAt(look: IBaseHalfWorldLook, point: BaseHalfWorldVec3): number | undefined {
	return scaleTowards(look, towardsEye(look, point));
}

/** Where a point of the world is in the view. */
export interface IBaseHalfWorldPointInView extends IBaseHalfWorldViewPoint {
	/** How far it is towards the eye from the middle, in millimetres. */
	readonly towardsEye: number;
	/** How many pixels a millimetre is there. */
	readonly scale: number;
}

/** Where a point of the world is in the view, in its pixels, or nothing for a point that is not before the eye. */
export function baseHalfWorldPointInView(look: IBaseHalfWorldLook, size: IBaseHalfWorldViewSize, point: BaseHalfWorldVec3): IBaseHalfWorldPointInView | undefined {
	const axes = baseHalfWorldLookAxes(look);
	const from = less(point, look.center);
	const towards = dot(from, axes.toEye);
	const scale = scaleTowards(look, towards);
	return scale === undefined ? undefined : { x: size.width / 2 + dot(from, axes.right) * scale, y: size.height / 2 - dot(from, axes.up) * scale, towardsEye: towards, scale };
}

/** Whether every point is in the view, in so much of its width, from its left, as `room` says. */
export function isBaseHalfWorldInView(look: IBaseHalfWorldLook, positions: readonly Float32Array[], size: IBaseHalfWorldViewSize, room = size.width): boolean {
	return positions.every(points => {
		for (let i = 0; i + 2 < points.length; i += 3) {
			const at = baseHalfWorldPointInView(look, size, [points[i], points[i + 1], points[i + 2]]);
			if (!at || at.x < 0 || at.x > room || at.y < 0 || at.y > size.height) {
				return false;
			}
		}
		return true;
	});
}

/** The point of the world under a place of the view that is `towards` millimetres towards the eye from the middle. */
export function baseHalfWorldPlaceAt(look: IBaseHalfWorldLook, size: IBaseHalfWorldViewSize, at: IBaseHalfWorldViewPoint, towards = 0): BaseHalfWorldVec3 {
	const axes = baseHalfWorldLookAxes(look);
	const nearer = Math.min(towards, baseHalfWorldEyeDistance(look) * (1 - BASEHALF_WORLD_NEAREST));
	const scale = scaleTowards(look, nearer) ?? look.scale;
	return add(add(add(look.center, axes.right, (at.x - size.width / 2) / scale), axes.up, -(at.y - size.height / 2) / scale), axes.toEye, nearer);
}

/**
 * The line through the world under a place of the view. It starts `towards`
 * millimetres towards the eye from the middle of the view, which must be
 * farther than any body reaches, or as near to the eye as anything is drawn.
 */
export function baseHalfWorldRayAt(look: IBaseHalfWorldLook, size: IBaseHalfWorldViewSize, at: IBaseHalfWorldViewPoint, towards: number): IBaseHalfWorldRay {
	const axes = baseHalfWorldLookAxes(look);
	const away: BaseHalfWorldVec3 = [-axes.toEye[0], -axes.toEye[1], -axes.toEye[2]];
	const direction = add(add(away, axes.right, (at.x - size.width / 2) / look.focal), axes.up, -(at.y - size.height / 2) / look.focal);
	return { origin: baseHalfWorldPlaceAt(look, size, at, towards), direction: unit(direction) };
}

/**
 * How far the bodies reach from the middle of the view along the line of
 * sight, from the corners of the boxes that hold them. The view draws what
 * lies between, and starts its rays before it.
 */
export function baseHalfWorldDepths(look: IBaseHalfWorldLook, boxes: readonly { readonly min: BaseHalfWorldVec3; readonly max: BaseHalfWorldVec3 }[]): IBaseHalfWorldDepths {
	const { toEye } = baseHalfWorldLookAxes(look);
	let towards = 0, away = 0;
	for (const box of boxes) {
		for (let corner = 0; corner < 8; corner++) {
			const depth = ((corner & 1 ? box.max : box.min)[0] - look.center[0]) * toEye[0]
				+ ((corner & 2 ? box.max : box.min)[1] - look.center[1]) * toEye[1]
				+ ((corner & 4 ? box.max : box.min)[2] - look.center[2]) * toEye[2];
			towards = Math.max(towards, depth);
			away = Math.max(away, -depth);
		}
	}
	return { towards, away };
}

/**
 * The same look with its middle in the plane across the line of sight that a
 * point of the world lies in: the eye stays where it is, and so does all that
 * is in the view. A point that is not before the eye leaves the look as it is.
 */
export function baseHalfWorldLookThrough(look: IBaseHalfWorldLook, point: BaseHalfWorldVec3): IBaseHalfWorldLook {
	const towards = towardsEye(look, point);
	const scale = scaleTowards(look, towards);
	return scale === undefined ? look : { ...look, scale, center: add(look.center, baseHalfWorldLookAxes(look).toEye, towards) };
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

// --- looking straight along an axis

/** An end of an axis of the world: that of `+x` is where `x` grows. */
export interface IBaseHalfWorldAxisEnd {
	readonly axis: 0 | 1 | 2;
	readonly sign: 1 | -1;
}

/**
 * The direction that looks straight along an axis with the eye at an end of
 * it: from above with `x` to the right and `y` up, from below with `x` to the
 * right and `y` down, and from the sides with `z` up.
 */
export function baseHalfWorldAxisDirection(end: IBaseHalfWorldAxisEnd): IBaseHalfWorldDirection {
	if (end.axis === 2) {
		return { turn: -Math.PI / 2, tilt: end.sign * Math.PI / 2 };
	}
	return { turn: end.axis === 0 ? (end.sign > 0 ? 0 : Math.PI) : end.sign * Math.PI / 2, tilt: 0 };
}

/** An end of an axis as the figure at the corner of the view shows it, in a figure whose axes are 1 long. */
export interface IBaseHalfWorldAxisEndInView extends IBaseHalfWorldAxisEnd {
	/** How far it is to the right of the figure's middle, and how far below it. */
	readonly x: number;
	readonly y: number;
	/** How far it is towards the eye from the figure's middle. */
	readonly towardsEye: number;
}

/** The six ends of the axes as they lie in the view of a look, the farthest from the eye first. */
export function baseHalfWorldAxisEnds(direction: IBaseHalfWorldDirection): IBaseHalfWorldAxisEndInView[] {
	const { right, up, toEye } = baseHalfWorldLookAxes(direction);
	// Nothing is written as -0, which a style would show.
	const along = (axis: BaseHalfWorldVec3, end: IBaseHalfWorldAxisEnd, turned: 1 | -1) => axis[end.axis] * end.sign * turned || 0;
	const ends: IBaseHalfWorldAxisEnd[] = ([0, 1, 2] as const).flatMap(axis => [{ axis, sign: 1 as const }, { axis, sign: -1 as const }]);
	return ends
		.map(end => ({ ...end, x: along(right, end, 1), y: along(up, end, -1), towardsEye: along(toEye, end, 1) }))
		.sort((one, other) => one.towardsEye - other.towardsEye);
}

/** The end of an axis that a parallel look has its eye at, if any. */
export function baseHalfWorldAxisOfLook(look: IBaseHalfWorldLook): IBaseHalfWorldAxisEnd | undefined {
	if (!isBaseHalfWorldLookParallel(look)) {
		return undefined;
	}
	const { toEye } = baseHalfWorldLookAxes(look);
	for (const axis of [0, 1, 2] as const) {
		if (Math.abs(toEye[axis]) > 1 - 1e-9) {
			return { axis, sign: toEye[axis] > 0 ? 1 : -1 };
		}
	}
	return undefined;
}
