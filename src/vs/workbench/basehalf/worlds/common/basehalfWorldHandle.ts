/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfWorldVec3 } from '../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { BaseHalfWorldMatrix } from './basehalfWorldJoints.js';
import { baseHalfWorldEyeDistance, baseHalfWorldLookAxes, baseHalfWorldPointInView, baseHalfWorldRayAt, baseHalfWorldToEyeFrom, IBaseHalfWorldLook, IBaseHalfWorldViewPoint, IBaseHalfWorldViewSize } from './basehalfWorldLook.js';

/**
 * The handle that moves and turns what is selected in a world
 * (docs/specs/worlds.md, "Changing a world by hand", "Moving and turning an
 * object", D215): where its arrows, squares, and rings are in the view, which
 * of them a press meets, and what a drag of one does. It is as large at every
 * zoom: its sizes are pixels of the view, along the axes of the world as the
 * eye sees them where it stands. Everything here is numbers.
 */

/** An axis of the world by its place: 0 is `x`, 1 is `y`, and 2 is `z`. */
export type BaseHalfWorldAxis = 0 | 1 | 2;

export const BASEHALF_WORLD_AXES: readonly BaseHalfWorldAxis[] = [0, 1, 2];

/**
 * A part of the handle: an arrow along its axis, a square across its axis,
 * which moves in the plane of the other two, or a ring about its axis.
 */
export interface IBaseHalfWorldHandlePart {
	readonly kind: 'arrow' | 'square' | 'ring';
	readonly axis: BaseHalfWorldAxis;
}

/** Where an arrow begins and where its point is, from the middle of the handle, in pixels, when its axis lies across the line of sight. */
export const BASEHALF_WORLD_ARROW = { from: 60, to: 96 } as const;
/** How long the head of an arrow is, and half how wide, in pixels. */
export const BASEHALF_WORLD_ARROW_HEAD = { length: 14, halfWidth: 5 } as const;
/** How far a ring is from the middle, in pixels. */
export const BASEHALF_WORLD_RING = 52;
/** Where a square begins and ends along the two axes of its plane, in pixels: its far corner is nearer to the middle than any ring. */
export const BASEHALF_WORLD_SQUARE = { from: 10, to: 30 } as const;
/** A press this near to an arrow or a ring takes it, where it is in no square. */
export const BASEHALF_WORLD_HANDLE_REACH = 9;
/** A press this near to an arrow is on the arrow as it is drawn, which lies over the squares. */
const ON_AN_ARROW = BASEHALF_WORLD_ARROW_HEAD.halfWidth;
/** An axis that points at the eye is a dot in the view: an arrow shorter than this share of its length is not shown and cannot be dragged. */
export const BASEHALF_WORLD_ARROW_LEAST = 0.3;
/** A square that is seen at less than this angle from its side is not shown. */
export const BASEHALF_WORLD_SQUARE_LEAST = Math.sin(12 * Math.PI / 180);
/** A ring that is seen at less than this angle from its side is turned by the way along it, and not by the angle in its plane. */
const RING_FROM_ITS_SIDE = Math.sin(15 * Math.PI / 180);
/** A drag moves by whole steps of this many millimetres along each axis. */
export const BASEHALF_WORLD_MOVE_STEP = 0.1;
/** A drag of a ring turns by whole steps of this many degrees, and with the zoom key held by these. */
export const BASEHALF_WORLD_TURN_STEP = 15;
export const BASEHALF_WORLD_TURN_STEP_FREE = 0.1;

function unit(axis: BaseHalfWorldAxis): BaseHalfWorldVec3 {
	return [axis === 0 ? 1 : 0, axis === 1 ? 1 : 0, axis === 2 ? 1 : 0];
}

function dot(a: BaseHalfWorldVec3, b: BaseHalfWorldVec3): number {
	return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/** The other two axes, in the order in which a turn about `axis` goes from the first to the second. */
function others(axis: BaseHalfWorldAxis): readonly [BaseHalfWorldAxis, BaseHalfWorldAxis] {
	return axis === 0 ? [1, 2] : axis === 1 ? [2, 0] : [0, 1];
}

/** How the view shows the world about a point: where the point is, how many pixels a millimetre is, how far it is from the eye, and the way to the eye. */
interface IHere {
	readonly middle: IBaseHalfWorldViewPoint;
	readonly scale: number;
	/** From the eye along the line of sight, in millimetres: `Infinity` in a parallel look. */
	readonly far: number;
	readonly toEye: BaseHalfWorldVec3;
	/** For each axis, where a pixel of the handle along it goes in the view: to the right and down. */
	readonly axes: readonly IBaseHalfWorldViewPoint[];
}

function here(look: IBaseHalfWorldLook, size: IBaseHalfWorldViewSize, origin: BaseHalfWorldVec3): IHere | undefined {
	const middle = baseHalfWorldPointInView(look, size, origin);
	if (!middle) {
		return undefined;
	}
	const { right, up, toEye } = baseHalfWorldLookAxes(look);
	const far = baseHalfWorldEyeDistance(look) - middle.towardsEye;
	// What lies beside the middle of the view is seen aslant: going towards the eye there goes aside too.
	const aslantX = look.focal === Infinity ? 0 : (middle.x - size.width / 2) / look.focal, aslantY = look.focal === Infinity ? 0 : (size.height / 2 - middle.y) / look.focal;
	return {
		middle, scale: middle.scale, far,
		toEye: baseHalfWorldToEyeFrom(look, origin),
		axes: BASEHALF_WORLD_AXES.map(axis => ({ x: right[axis] + aslantX * toEye[axis], y: -(up[axis] + aslantY * toEye[axis]) }))
	};
}

/** A place of the view: `a` pixels of the handle along one axis and `b` along another from its middle. */
function placeOf(at: IHere, first: BaseHalfWorldAxis, a: number, second: BaseHalfWorldAxis, b: number): IBaseHalfWorldViewPoint {
	return { x: at.middle.x + at.axes[first].x * a + at.axes[second].x * b, y: at.middle.y + at.axes[first].y * a + at.axes[second].y * b };
}

// --- what the view draws

export interface IBaseHalfWorldHandleArrow {
	readonly axis: BaseHalfWorldAxis;
	/** Where its line begins and where its point is. */
	readonly from: IBaseHalfWorldViewPoint;
	readonly to: IBaseHalfWorldViewPoint;
	/** The two corners of its head beside the line, which with `to` make the head. */
	readonly head: readonly [IBaseHalfWorldViewPoint, IBaseHalfWorldViewPoint];
}

export interface IBaseHalfWorldHandleSquare {
	readonly axis: BaseHalfWorldAxis;
	readonly corners: readonly IBaseHalfWorldViewPoint[];
}

export interface IBaseHalfWorldHandleRing {
	readonly axis: BaseHalfWorldAxis;
	/** The half of it that is nearer to the eye, or all of it, whose last point is then its first. */
	readonly points: readonly IBaseHalfWorldViewPoint[];
}

/** On which side of the middle the squares lie, for each axis: 1 where it points to, and -1 the other way. */
export type BaseHalfWorldHandleSides = readonly [number, number, number];

/** The handle as the view draws it and as a press finds it, in the view's pixels. */
export interface IBaseHalfWorldHandle {
	readonly middle: IBaseHalfWorldViewPoint;
	readonly sides: BaseHalfWorldHandleSides;
	readonly arrows: readonly IBaseHalfWorldHandleArrow[];
	readonly squares: readonly IBaseHalfWorldHandleSquare[];
	readonly rings: readonly IBaseHalfWorldHandleRing[];
}

/** The pieces of a whole ring. */
const RING_PIECES = 64;
/** From this much of a ring facing the eye on, more than its nearer half is drawn, and from the other on, all of it. */
const RING_MORE = 0.85, RING_ALL = 0.94;

/** An axis that is this near to lying across the line of sight has no side that is nearer to the eye. */
const ACROSS = 1e-9;

/**
 * The handle whose middle is at a point of the world, as a look sees it, or
 * nothing where the point is not before the eye. Its squares lie on the side
 * that is nearer to the eye, where no ring runs over them, or on the side
 * that is said.
 */
export function baseHalfWorldHandle(look: IBaseHalfWorldLook, size: IBaseHalfWorldViewSize, origin: BaseHalfWorldVec3, sides?: BaseHalfWorldHandleSides): IBaseHalfWorldHandle | undefined {
	const at = here(look, size, origin);
	if (!at) {
		return undefined;
	}
	const side = (axis: BaseHalfWorldAxis) => at.toEye[axis] < -ACROSS ? -1 : 1;
	const squareSides: BaseHalfWorldHandleSides = sides ?? [side(0), side(1), side(2)];
	const arrows: IBaseHalfWorldHandleArrow[] = [];
	const squares: IBaseHalfWorldHandleSquare[] = [];
	const rings: IBaseHalfWorldHandleRing[] = [];
	for (const axis of BASEHALF_WORLD_AXES) {
		const [first, second] = others(axis);
		const share = Math.hypot(at.axes[axis].x, at.axes[axis].y);
		if (share >= BASEHALF_WORLD_ARROW_LEAST) {
			const to = placeOf(at, axis, BASEHALF_WORLD_ARROW.to, axis, 0);
			const alongX = at.axes[axis].x / share, alongY = at.axes[axis].y / share;
			const corner = (sign: number): IBaseHalfWorldViewPoint => ({
				x: to.x - alongX * BASEHALF_WORLD_ARROW_HEAD.length - alongY * BASEHALF_WORLD_ARROW_HEAD.halfWidth * sign,
				y: to.y - alongY * BASEHALF_WORLD_ARROW_HEAD.length + alongX * BASEHALF_WORLD_ARROW_HEAD.halfWidth * sign
			});
			arrows.push({ axis, from: placeOf(at, axis, BASEHALF_WORLD_ARROW.from, axis, 0), to, head: [corner(1), corner(-1)] });
		}
		const facing = Math.abs(dot(unit(axis), at.toEye));
		if (facing >= BASEHALF_WORLD_SQUARE_LEAST) {
			const { from, to } = BASEHALF_WORLD_SQUARE;
			squares.push({ axis, corners: [[from, from], [to, from], [to, to], [from, to]].map(([a, b]) => placeOf(at, first, a * squareSides[first], second, b * squareSides[second])) });
		}
		// The ring's nearer half has its middle where the way to the eye points in its plane, and more of the ring comes as it turns to face the eye.
		const nearest = Math.atan2(at.toEye[second], at.toEye[first]);
		const flat = Math.sqrt(Math.max(0, 1 - facing * facing));
		const beyond = Math.max(0, facing - RING_MORE) / (RING_ALL - RING_MORE) * Math.sqrt(1 - RING_ALL * RING_ALL);
		const half = facing >= RING_ALL || beyond >= flat ? Math.PI : Math.acos(-beyond / flat);
		const pieces = Math.max(2, Math.ceil(RING_PIECES * half / Math.PI));
		const points: IBaseHalfWorldViewPoint[] = [];
		for (let i = 0; i <= pieces; i++) {
			const angle = nearest - half + 2 * half * i / pieces;
			points.push(placeOf(at, first, BASEHALF_WORLD_RING * Math.cos(angle), second, BASEHALF_WORLD_RING * Math.sin(angle)));
		}
		rings.push({ axis, points });
	}
	return { middle: { x: at.middle.x, y: at.middle.y }, sides: squareSides, arrows, squares, rings };
}

/** How far a place is from a line between two places. */
function fromLine(at: IBaseHalfWorldViewPoint, from: IBaseHalfWorldViewPoint, to: IBaseHalfWorldViewPoint): number {
	const lineX = to.x - from.x, lineY = to.y - from.y;
	const length = lineX * lineX + lineY * lineY;
	// The place on the line that is nearest, kept between its two ends.
	const share = length > 0 ? Math.max(0, Math.min(1, ((at.x - from.x) * lineX + (at.y - from.y) * lineY) / length)) : 0;
	return Math.hypot(at.x - (from.x + lineX * share), at.y - (from.y + lineY * share));
}

/** Whether a place is in a figure with four corners, in one order or the other. */
function inside(at: IBaseHalfWorldViewPoint, corners: readonly IBaseHalfWorldViewPoint[]): boolean {
	let left = 0;
	corners.forEach((corner, index) => {
		const next = corners[(index + 1) % corners.length];
		left += Math.sign((next.x - corner.x) * (at.y - corner.y) - (next.y - corner.y) * (at.x - corner.x));
	});
	return Math.abs(left) === corners.length;
}

/**
 * The part of a handle that a press takes: what is drawn under it, an arrow
 * over a square, or else the nearest arrow or ring within reach.
 */
export function baseHalfWorldHandlePartAt(handle: IBaseHalfWorldHandle, at: IBaseHalfWorldViewPoint): IBaseHalfWorldHandlePart | undefined {
	let nearest: { readonly part: IBaseHalfWorldHandlePart; readonly distance: number } | undefined;
	const offer = (part: IBaseHalfWorldHandlePart, distance: number) => {
		if (distance <= BASEHALF_WORLD_HANDLE_REACH && (!nearest || distance < nearest.distance)) {
			nearest = { part, distance };
		}
	};
	for (const arrow of handle.arrows) {
		offer({ kind: 'arrow', axis: arrow.axis }, fromLine(at, arrow.from, arrow.to));
	}
	const square = nearest && nearest.distance <= ON_AN_ARROW ? undefined : handle.squares.find(candidate => inside(at, candidate.corners));
	if (square) {
		return { kind: 'square', axis: square.axis };
	}
	for (const ring of handle.rings) {
		let distance = Infinity;
		for (let i = 1; i < ring.points.length; i++) {
			distance = Math.min(distance, fromLine(at, ring.points[i - 1], ring.points[i]));
		}
		offer({ kind: 'ring', axis: ring.axis }, distance);
	}
	return nearest?.part;
}

// --- what a drag does

/** What a drag of the handle did: how far it moved along each axis, in millimetres, or by how many degrees it turned about one. */
export type BaseHalfWorldHandleChange = { readonly move: BaseHalfWorldVec3; readonly turn?: undefined } | { readonly turn: { readonly axis: BaseHalfWorldAxis; readonly degrees: number }; readonly move?: undefined };

function snapped(value: number, step: number): number {
	const steps = Math.round(value / step);
	// A tenth has no exact number: whole steps are divided out of a whole number of them.
	const result = Math.round(steps * step * 1e6) / 1e6;
	return result === 0 ? 0 : result;
}

/** The distance a drag moves: whole tenths of a millimetre, or, while the zoom key is held, any amount down to a millionth. */
export function snapBaseHalfWorldMove(distance: number, free: boolean): number {
	return snapped(distance, free ? 1e-6 : BASEHALF_WORLD_MOVE_STEP);
}

/** The angle a drag turns, in degrees: whole steps of 15, or, while the zoom key is held, tenths. */
export function snapBaseHalfWorldTurn(degrees: number, free: boolean): number {
	return snapped(degrees, free ? BASEHALF_WORLD_TURN_STEP_FREE : BASEHALF_WORLD_TURN_STEP);
}

/** Whether a change leaves everything where it was. */
export function isBaseHalfWorldHandleChangeNothing(change: BaseHalfWorldHandleChange): boolean {
	return change.turn ? change.turn.degrees % 360 === 0 : change.move.every(distance => distance === 0);
}

/** What a drag did, as the view says it beside the handle: `12 mm`, `12, -3 mm` for the two axes of a square, and a turn as `45` with the sign of degrees. */
export function formatBaseHalfWorldHandleChange(part: IBaseHalfWorldHandlePart, change: BaseHalfWorldHandleChange): string {
	const text = (value: number) => String(Math.round(value * 1e6) / 1e6 || 0);
	if (change.turn) {
		return `${text(change.turn.degrees)}\u00b0`;
	}
	if (part.kind === 'arrow') {
		return `${text(change.move[part.axis])} mm`;
	}
	return `${BASEHALF_WORLD_AXES.filter(axis => axis !== part.axis).map(axis => text(change.move[axis])).join(', ')} mm`;
}

/** What a change does to every point of what it moves: a turn is about the line through `origin`. */
export function baseHalfWorldHandleMatrix(change: BaseHalfWorldHandleChange, origin: BaseHalfWorldVec3): BaseHalfWorldMatrix {
	if (!change.turn) {
		return [1, 0, 0, change.move[0], 0, 1, 0, change.move[1], 0, 0, 1, change.move[2]];
	}
	const { axis, degrees } = change.turn;
	const [first, second] = others(axis);
	// The quarter turns are exact, so that a body turned by one stands along the axes to the last figure.
	const quarters = degrees / 90;
	const cos = Number.isInteger(quarters) ? [1, 0, -1, 0][((quarters % 4) + 4) % 4] : Math.cos(degrees * Math.PI / 180);
	const sin = Number.isInteger(quarters) ? [0, 1, 0, -1][((quarters % 4) + 4) % 4] : Math.sin(degrees * Math.PI / 180);
	const turn = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
	turn[first][first] = cos;
	turn[first][second] = -sin;
	turn[second][first] = sin;
	turn[second][second] = cos;
	return turn.flatMap((row, index) => [...row, origin[index] - dot(row as unknown as BaseHalfWorldVec3, origin)]);
}

/** A pointer that goes past the place where an axis of the world ends in the view, at the horizon, moves no farther than this share of the way. */
const BEFORE_THE_END = 0.05;
/** A pointer that goes to the horizon of a square's plane moves nothing farther than this many times the way from the eye to the handle. */
const FARTHEST = 50;

/**
 * A drag of a part of the handle, from the press on: what the pointer's place
 * does to what is moved, from where it was pressed. The middle of the handle
 * is where it was when the drag began, however far it has moved; and where the
 * pointer gives no place, as past the horizon, what it did last stays.
 */
export class BaseHalfWorldHandleDrag {

	/** Along an arrow, how far the pressed place is along the axis, and in a square, where it is. */
	private readonly start: number;
	private readonly place: BaseHalfWorldVec3;
	private last: BaseHalfWorldHandleChange;
	/** About a ring: the angle of the last place, and how far it has gone around since the press, in degrees. */
	private angle: number;
	private gone = 0;

	constructor(readonly part: IBaseHalfWorldHandlePart, private readonly origin: BaseHalfWorldVec3, look: IBaseHalfWorldLook, size: IBaseHalfWorldViewSize, private readonly pressed: IBaseHalfWorldViewPoint) {
		this.last = part.kind === 'ring' ? { turn: { axis: part.axis, degrees: 0 } } : { move: [0, 0, 0] };
		this.start = (part.kind === 'arrow' ? this.along(look, size, pressed) : undefined) ?? 0;
		this.place = (part.kind === 'square' ? this.inPlane(look, size, pressed) : undefined) ?? origin;
		this.angle = (part.kind === 'ring' ? this.around(look, size, pressed) : undefined)?.degrees ?? 0;
	}

	/** What the drag has done once the pointer is at a place. */
	to(look: IBaseHalfWorldLook, size: IBaseHalfWorldViewSize, at: IBaseHalfWorldViewPoint, free: boolean): BaseHalfWorldHandleChange {
		const { kind, axis } = this.part;
		if (kind === 'arrow') {
			const along = this.along(look, size, at);
			if (along !== undefined) {
				const distance = snapBaseHalfWorldMove(along - this.start, free);
				this.last = { move: [axis === 0 ? distance : 0, axis === 1 ? distance : 0, axis === 2 ? distance : 0] };
			}
		} else if (kind === 'square') {
			const place = this.inPlane(look, size, at);
			if (place) {
				const move = BASEHALF_WORLD_AXES.map(each => each === axis ? 0 : snapBaseHalfWorldMove(place[each] - this.place[each], free));
				this.last = { move: [move[0], move[1], move[2]] };
			}
		} else {
			const around = this.around(look, size, at);
			if (around) {
				// The way around is counted on, so that a whole turn and more can be made: each place is the shorter way from the one before.
				const by = (around.degrees - this.angle) % 360;
				this.gone += !around.circle ? around.degrees - this.angle : by > 180 ? by - 360 : by < -180 ? by + 360 : by;
				this.angle = around.degrees;
				this.last = { turn: { axis, degrees: snapBaseHalfWorldTurn(this.gone, free) } };
			}
		}
		return this.last;
	}

	/**
	 * How far along the arrow's axis the place is that the pointer is nearest
	 * to in the view, in millimetres from the middle. With near and far a
	 * millimetre of the axis is fewer pixels the farther it is from the eye,
	 * and the axis ends in the view where it meets the horizon.
	 */
	private along(look: IBaseHalfWorldLook, size: IBaseHalfWorldViewSize, at: IBaseHalfWorldViewPoint): number | undefined {
		const axis = this.part.axis;
		const place = here(look, size, this.origin);
		const share = place ? Math.hypot(place.axes[axis].x, place.axes[axis].y) : 0;
		if (!place || share < BASEHALF_WORLD_ARROW_LEAST / 2) {
			return undefined;
		}
		const pixels = ((at.x - place.middle.x) * place.axes[axis].x + (at.y - place.middle.y) * place.axes[axis].y) / share;
		// A millimetre along the axis goes this share of the way from the eye farther away.
		const away = -dot(unit(axis), baseHalfWorldLookAxes(look).toEye) / place.far;
		const pixelsAMillimetre = share * place.scale;
		return pixels / Math.max(pixelsAMillimetre - pixels * away, pixelsAMillimetre * BEFORE_THE_END);
	}

	/** The point of the square's plane, or the ring's, under a place of the view. */
	private inPlane(look: IBaseHalfWorldLook, size: IBaseHalfWorldViewSize, at: IBaseHalfWorldViewPoint): BaseHalfWorldVec3 | undefined {
		const axis = this.part.axis;
		const parallel = look.focal === Infinity;
		const ray = baseHalfWorldRayAt(look, size, at, parallel ? 0 : Infinity);
		const across = ray.direction[axis];
		const way = (this.origin[axis] - ray.origin[axis]) / across;
		if (Math.abs(across) < 1e-3 || (!parallel && (way <= 0 || way > FARTHEST * baseHalfWorldEyeDistance(look)))) {
			return undefined;
		}
		return [0, 1, 2].map(each => each === axis ? this.origin[axis] : ray.origin[each] + ray.direction[each] * way) as [number, number, number];
	}

	/** The angle of a place about the ring's axis, in degrees: in the ring's plane, on its circle, or along the ring where it is seen from its side. */
	private around(look: IBaseHalfWorldLook, size: IBaseHalfWorldViewSize, at: IBaseHalfWorldViewPoint): { readonly degrees: number; readonly circle: boolean } | undefined {
		const axis = this.part.axis;
		const [first, second] = others(axis);
		const place = here(look, size, this.origin);
		if (!place) {
			return undefined;
		}
		if (Math.abs(place.toEye[axis]) >= RING_FROM_ITS_SIDE) {
			const point = this.inPlane(look, size, at);
			return point && { degrees: Math.atan2(point[second] - this.origin[second], point[first] - this.origin[first]) * 180 / Math.PI, circle: true };
		}
		// Seen from its side the ring is a line: the place nearest to the eye goes along it, as the ring turns.
		const nearest = Math.atan2(place.toEye[second], place.toEye[first]);
		const x = -Math.sin(nearest) * place.axes[first].x + Math.cos(nearest) * place.axes[second].x;
		const y = -Math.sin(nearest) * place.axes[first].y + Math.cos(nearest) * place.axes[second].y;
		const along = ((at.x - this.pressed.x) * x + (at.y - this.pressed.y) * y) / (x * x + y * y);
		return { degrees: along / BASEHALF_WORLD_RING * 180 / Math.PI, circle: false };
	}
}
