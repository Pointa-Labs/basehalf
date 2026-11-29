/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfWorldProfile } from '../../basehalfWorlds/common/basehalfWorldFormat.js';
import { baseHalfWorldOutline } from '../../basehalfWorlds/common/basehalfWorldOutlines.js';
import { BaseHalfBoardVec2 } from './basehalfBoardFormat.js';

/**
 * The plane geometry the check of a board and its picture are made of
 * (docs/specs/boards.md, "Building", step 4). Every piece of copper, every
 * hole, and every part's place is one shape: a point, a line piece, or a
 * polygon, grown by a radius. A via is a point grown by half its pad, a piece
 * of a trace a line piece grown by half its width, and a pad with rounded
 * corners a smaller rectangle grown by the radius of the corners. The
 * distance between two shapes is then exact, for any angle.
 */
export interface IBaseHalfBoardShape {
	/** One point, the two ends of a line piece, or the corners of a polygon whose sides do not cross. */
	readonly points: readonly BaseHalfBoardVec2[];
	/** How far the shape reaches beyond its points. */
	readonly radius: number;
}

/** The least and the greatest corner of the box around something. */
export interface IBaseHalfBoardBox {
	readonly min: BaseHalfBoardVec2;
	readonly max: BaseHalfBoardVec2;
}

/** A distance, and the place on the board where it is measured. */
export interface IBaseHalfBoardGap {
	/** The distance between two shapes; less than 0 by how far they reach into each other. */
	readonly gap: number;
	readonly at: BaseHalfBoardVec2;
}

/**
 * A length a factory cannot tell from none, a tenth of a micrometre. Two
 * lengths that differ by less are the same length to the check, so that a
 * gap of 0.15 that arithmetic gives as 0.14999999 is the gap that was asked.
 */
export const BASEHALF_BOARD_TOLERANCE = 1e-4;

/** How far a polygon that stands for an arc may lie from the arc, in millimetres. */
const ARC_TOLERANCE = 0.002;

const RADIANS = Math.PI / 180;

/** A number of a board as it is kept: to the millionth of a millimetre, so that turning leaves no dust in it. */
export function roundBaseHalfBoardNumber(value: number): number {
	const rounded = Math.round(value * 1e6) / 1e6;
	return rounded === 0 ? 0 : rounded;
}

/** A point turned about the origin, counter to the clock. */
export function turnBaseHalfBoardPoint(point: BaseHalfBoardVec2, degrees: number): BaseHalfBoardVec2 {
	if (degrees === 0) {
		return point;
	}
	const cos = Math.cos(degrees * RADIANS), sin = Math.sin(degrees * RADIANS);
	return [point[0] * cos - point[1] * sin, point[0] * sin + point[1] * cos];
}

/** A rectangle with rounded corners, turned about its middle, as a shape. */
export function baseHalfBoardRoundedRect(at: BaseHalfBoardVec2, size: BaseHalfBoardVec2, round: number, rotate: number): IBaseHalfBoardShape {
	const radius = Math.max(0, Math.min(round, size[0] / 2, size[1] / 2));
	const halfX = size[0] / 2 - radius, halfY = size[1] / 2 - radius;
	const place = (x: number, y: number): BaseHalfBoardVec2 => {
		const turned = turnBaseHalfBoardPoint([x, y], rotate);
		return [at[0] + turned[0], at[1] + turned[1]];
	};
	const flatX = halfX < 1e-9, flatY = halfY < 1e-9;
	if (flatX && flatY) {
		return { points: [at], radius };
	}
	if (flatY) {
		return { points: [place(-halfX, 0), place(halfX, 0)], radius };
	}
	if (flatX) {
		return { points: [place(0, -halfY), place(0, halfY)], radius };
	}
	return { points: [place(-halfX, -halfY), place(halfX, -halfY), place(halfX, halfY), place(-halfX, halfY)], radius };
}

export function baseHalfBoardShapeBox(shape: IBaseHalfBoardShape): IBaseHalfBoardBox {
	let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
	for (const [x, y] of shape.points) {
		minX = Math.min(minX, x - shape.radius); maxX = Math.max(maxX, x + shape.radius);
		minY = Math.min(minY, y - shape.radius); maxY = Math.max(maxY, y + shape.radius);
	}
	return { min: [minX, minY], max: [maxX, maxY] };
}

/** Whether two boxes come within a distance of each other. */
export function baseHalfBoardBoxesNear(a: IBaseHalfBoardBox, b: IBaseHalfBoardBox, distance: number): boolean {
	return a.min[0] - distance <= b.max[0] && b.min[0] - distance <= a.max[0] && a.min[1] - distance <= b.max[1] && b.min[1] - distance <= a.max[1];
}

function cross(ax: number, ay: number, bx: number, by: number): number {
	return ax * by - ay * bx;
}

/** The point of a line piece that is nearest to a point. */
function nearestOnPiece(p: BaseHalfBoardVec2, a: BaseHalfBoardVec2, b: BaseHalfBoardVec2): BaseHalfBoardVec2 {
	const dx = b[0] - a[0], dy = b[1] - a[1];
	const lengthSquared = dx * dx + dy * dy;
	const along = lengthSquared > 0 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lengthSquared)) : 0;
	return [a[0] + along * dx, a[1] + along * dy];
}

/** The least distance between two line pieces, and the two points it lies between. */
function pieceDistance(a: BaseHalfBoardVec2, b: BaseHalfBoardVec2, c: BaseHalfBoardVec2, d: BaseHalfBoardVec2): { readonly distance: number; readonly p: BaseHalfBoardVec2; readonly q: BaseHalfBoardVec2; readonly crossed: boolean } {
	const d1 = cross(b[0] - a[0], b[1] - a[1], c[0] - a[0], c[1] - a[1]);
	const d2 = cross(b[0] - a[0], b[1] - a[1], d[0] - a[0], d[1] - a[1]);
	const d3 = cross(d[0] - c[0], d[1] - c[1], a[0] - c[0], a[1] - c[1]);
	const d4 = cross(d[0] - c[0], d[1] - c[1], b[0] - c[0], b[1] - c[1]);
	if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) {
		// The pieces cross, at this share of the way from a to b.
		const share = d3 / (d3 - d4);
		const point: BaseHalfBoardVec2 = [a[0] + share * (b[0] - a[0]), a[1] + share * (b[1] - a[1])];
		return { distance: 0, p: point, q: point, crossed: true };
	}
	// Pieces that do not cross are nearest at an end of one of them.
	const pairs: (readonly [BaseHalfBoardVec2, BaseHalfBoardVec2])[] = [
		[a, nearestOnPiece(a, c, d)], [b, nearestOnPiece(b, c, d)], [nearestOnPiece(c, a, b), c], [nearestOnPiece(d, a, b), d]
	];
	let best = pairs[0];
	let least = Infinity;
	for (const pair of pairs) {
		const distance = Math.hypot(pair[0][0] - pair[1][0], pair[0][1] - pair[1][1]);
		if (distance < least) {
			least = distance;
			best = pair;
		}
	}
	return { distance: least, p: best[0], q: best[1], crossed: false };
}

/** The sides of a shape's points: none grows to one piece of no length, so that every shape has a side. */
function sides(points: readonly BaseHalfBoardVec2[]): (readonly [BaseHalfBoardVec2, BaseHalfBoardVec2])[] {
	if (points.length === 1) {
		return [[points[0], points[0]]];
	}
	if (points.length === 2) {
		return [[points[0], points[1]]];
	}
	return points.map((point, index) => [point, points[(index + 1) % points.length]] as const);
}

/** Whether a point lies within a polygon, by the count of sides a ray from it crosses. */
export function isInBaseHalfBoardPolygon(point: BaseHalfBoardVec2, polygon: readonly BaseHalfBoardVec2[]): boolean {
	if (polygon.length < 3) {
		return false;
	}
	let inside = false;
	for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
		const [xi, yi] = polygon[i], [xj, yj] = polygon[j];
		if ((yi > point[1]) !== (yj > point[1]) && point[0] < (xj - xi) * (point[1] - yi) / (yj - yi) + xi) {
			inside = !inside;
		}
	}
	return inside;
}

/** The least distance between the points of two shapes, before either is grown, and the two points it lies between. */
function coreDistance(a: readonly BaseHalfBoardVec2[], b: readonly BaseHalfBoardVec2[]): { readonly distance: number; readonly p: BaseHalfBoardVec2; readonly q: BaseHalfBoardVec2 } {
	let least = Infinity;
	let p: BaseHalfBoardVec2 = a[0], q: BaseHalfBoardVec2 = b[0];
	for (const [a0, a1] of sides(a)) {
		for (const [b0, b1] of sides(b)) {
			const piece = pieceDistance(a0, a1, b0, b1);
			if (piece.distance < least) {
				least = piece.distance;
				p = piece.p;
				q = piece.q;
			}
		}
	}
	// Sides that do not meet may still be those of one shape within the other.
	if (least > 0) {
		if (isInBaseHalfBoardPolygon(b[0], a)) {
			return { distance: 0, p: b[0], q: b[0] };
		}
		if (isInBaseHalfBoardPolygon(a[0], b)) {
			return { distance: 0, p: a[0], q: a[0] };
		}
	}
	return { distance: least, p, q };
}

/**
 * How far two shapes are apart, and where: less than 0 when they reach into
 * each other. The place is the middle of the gap, or of what the two share.
 */
export function baseHalfBoardShapeGap(a: IBaseHalfBoardShape, b: IBaseHalfBoardShape): IBaseHalfBoardGap {
	const core = coreDistance(a.points, b.points);
	const gap = core.distance - a.radius - b.radius;
	if (core.distance <= 0) {
		return { gap, at: core.p };
	}
	// From the one shape's points towards the other's: past its own radius, and half the gap further.
	const share = (a.radius + gap / 2) / core.distance;
	return { gap, at: [core.p[0] + (core.q[0] - core.p[0]) * share, core.p[1] + (core.q[1] - core.p[1]) * share] };
}

/**
 * How far a shape that lies within an outline is from it, and where: less
 * than 0 when the shape reaches over the outline or lies outside it.
 */
export function baseHalfBoardInsideGap(shape: IBaseHalfBoardShape, outline: readonly BaseHalfBoardVec2[]): IBaseHalfBoardGap {
	let least = Infinity;
	let at: BaseHalfBoardVec2 = shape.points[0];
	let crossed: BaseHalfBoardVec2 | undefined;
	// How far the shape's points lie outside the outline, at most, and which of them does.
	let beyond = -Infinity;
	let outermost: BaseHalfBoardVec2 | undefined;
	for (const point of shape.points) {
		if (isInBaseHalfBoardPolygon(point, outline)) {
			continue;
		}
		let distance = Infinity;
		for (const [b0, b1] of sides(outline)) {
			distance = Math.min(distance, pieceDistance(point, point, b0, b1).distance);
		}
		if (distance > beyond) {
			beyond = distance;
			outermost = point;
		}
	}
	if (outermost) {
		return { gap: -beyond - shape.radius, at: outermost };
	}
	for (const [a0, a1] of sides(shape.points)) {
		for (const [b0, b1] of sides(outline)) {
			const piece = pieceDistance(a0, a1, b0, b1);
			crossed ??= piece.crossed ? piece.q : undefined;
			if (piece.distance < least) {
				least = piece.distance;
				at = piece.q;
			}
		}
	}
	if (crossed) {
		// Every point of the shape is within the outline, and yet a side of it goes through the outline: over a notch.
		return { gap: -shape.radius - 2 * BASEHALF_BOARD_TOLERANCE, at: crossed };
	}
	return { gap: least - shape.radius, at };
}

/**
 * The outline of a board as a polygon. A rounded corner, a circle, and the
 * ends of a slot become short sides whose corners lie on the arc, so the
 * polygon is nowhere outside the outline and nowhere further inside it than
 * two thousandths of a millimetre. It throws what `baseHalfWorldOutline`
 * throws for a profile that makes no outline.
 */
export function baseHalfBoardOutlinePolygon(profile: BaseHalfWorldProfile): BaseHalfBoardVec2[] {
	const points: BaseHalfBoardVec2[] = [];
	for (const piece of baseHalfWorldOutline(profile)) {
		if (piece.kind === 'line') {
			points.push([roundBaseHalfBoardNumber(piece.from[0]), roundBaseHalfBoardNumber(piece.from[1])]);
			continue;
		}
		const step = 2 * Math.acos(Math.max(0, 1 - ARC_TOLERANCE / piece.radius)) / RADIANS;
		const count = Math.max(2, Math.ceil(Math.abs(piece.sweep) / step));
		// The arc's last point is the first of the piece that follows it.
		for (let i = 0; i < count; i++) {
			const angle = (piece.start + piece.sweep * i / count) * RADIANS;
			points.push([roundBaseHalfBoardNumber(piece.center[0] + piece.radius * Math.cos(angle)), roundBaseHalfBoardNumber(piece.center[1] + piece.radius * Math.sin(angle))]);
		}
	}
	// A piece that ends where the next begins gives the same point twice.
	return points.filter((point, index) => {
		const before = points[(index + points.length - 1) % points.length];
		return Math.hypot(point[0] - before[0], point[1] - before[1]) > 1e-9;
	});
}

/**
 * Whether two outlines share ground: a corner of one lies within the other,
 * or their sides cross. Outlines that only touch do not.
 */
export function baseHalfBoardOutlinesMeet(a: readonly BaseHalfBoardVec2[], b: readonly BaseHalfBoardVec2[]): boolean {
	const within = (point: BaseHalfBoardVec2, outline: readonly BaseHalfBoardVec2[]) => baseHalfBoardInsideGap({ points: [point], radius: 0 }, outline).gap > BASEHALF_BOARD_TOLERANCE;
	if (a.some(point => within(point, b)) || b.some(point => within(point, a))) {
		return true;
	}
	for (const [a0, a1] of sides(a)) {
		for (const [b0, b1] of sides(b)) {
			if (pieceDistance(a0, a1, b0, b1).crossed) {
				return true;
			}
		}
	}
	return false;
}

/** A box as the report writes it: its least `x` and `y` and its greatest, in millimetres to the thousandth. */
export type BaseHalfBoardReportBox = readonly [number, number, number, number];

/** The box around some points, as the report writes it. */
export function baseHalfBoardReportBox(points: readonly BaseHalfBoardVec2[]): BaseHalfBoardReportBox {
	// A half is rounded away from 0 on both sides of it, so that a place about its part's middle has the same numbers left and right.
	const thousandth = (value: number) => (value < 0 ? -1 : 1) * Math.round(Math.abs(value) * 1000 + 1e-6) / 1000 + 0;
	return [
		thousandth(Math.min(...points.map(point => point[0]))), thousandth(Math.min(...points.map(point => point[1]))),
		thousandth(Math.max(...points.map(point => point[0]))), thousandth(Math.max(...points.map(point => point[1])))
	];
}
