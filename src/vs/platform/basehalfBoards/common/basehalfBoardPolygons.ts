/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardVec2 } from './basehalfBoardFormat.js';
import { BASEHALF_BOARD_TOLERANCE, IBaseHalfBoardBox, IBaseHalfBoardGap, IBaseHalfBoardShape, baseHalfBoardBoxesNear, baseHalfBoardShapeBox, baseHalfBoardShapeGap, isInBaseHalfBoardPolygon, roundBaseHalfBoardNumber } from './basehalfBoardGeometry.js';

/**
 * Areas of copper as polygons (docs/specs/boards.md, "Pours"): what a pour is
 * made of and kept as. A region is polygons that lie apart, each its outline
 * and the holes in it. The unions, differences, and intersections of regions
 * are the engine's (basehalfBoardEngine.ts); what is here is BaseHalf's own:
 * the polygons of round things, areas, where a point lies, how far a shape
 * is from a region, and the forms KiCad and a factory keep a region in.
 */

/** A ring of a polygon: its corners in order, the first not given again at the end. */
export type BaseHalfBoardRing = readonly BaseHalfBoardVec2[];

/** A polygon: its outline, then each hole in it. */
export type BaseHalfBoardPolygon = readonly BaseHalfBoardRing[];

/** Polygons that lie apart. */
export type BaseHalfBoardRegion = readonly BaseHalfBoardPolygon[];

/**
 * The operations on regions that the engine gives (Boards, "The engine and
 * what ships"). Each takes regions whose polygons may overlap, and gives one
 * whose polygons lie apart, each outline counter to the clock and each hole
 * with it, and no ring that crosses itself.
 */
export interface IBaseHalfBoardPolygonOperations {
	union(...regions: BaseHalfBoardRegion[]): BaseHalfBoardRegion;
	/** The first region less all the others. */
	difference(subject: BaseHalfBoardRegion, ...clips: BaseHalfBoardRegion[]): BaseHalfBoardRegion;
	intersection(...regions: BaseHalfBoardRegion[]): BaseHalfBoardRegion;
}

/** How far a polygon that stands for a round thing lies outside it, at most, in millimetres. */
export const BASEHALF_BOARD_ARC_OUTSIDE = 0.002;

/**
 * How many corners the polygon of a circle of a radius has: as few as keep it
 * within `BASEHALF_BOARD_ARC_OUTSIDE` of the circle, a whole number of four,
 * and at least eight.
 */
function cornersOfCircle(radius: number): number {
	const count = Math.ceil(Math.PI / Math.acos(radius / (radius + BASEHALF_BOARD_ARC_OUTSIDE)));
	return Math.max(8, Math.ceil(count / 4) * 4);
}

/**
 * The corners of a polygon that holds a circle, its sides touching it. The
 * corners are at the same angles for every circle of one radius, so that two
 * arcs of one radius about one point are one arc: two arcs that crossed each
 * other at small angles make the operations on polygons fail.
 */
export function baseHalfBoardCircleCorners(center: BaseHalfBoardVec2, radius: number, inside = false): BaseHalfBoardVec2[] {
	const count = cornersOfCircle(radius);
	// The polygon within the circle has its corners on it; the one around it, its sides on it.
	const reach = inside ? radius : radius / Math.cos(Math.PI / count);
	const corners: BaseHalfBoardVec2[] = [];
	for (let k = 0; k < count; k++) {
		const angle = (k + 0.5) * 2 * Math.PI / count;
		corners.push([center[0] + reach * Math.cos(angle), center[1] + reach * Math.sin(angle)]);
	}
	return corners;
}

/** The convex hull of points, counter to the clock, from the lowest-leftmost. */
export function baseHalfBoardHull(points: readonly BaseHalfBoardVec2[]): BaseHalfBoardVec2[] {
	const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
	const turn = (o: BaseHalfBoardVec2, a: BaseHalfBoardVec2, b: BaseHalfBoardVec2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
	const lower: BaseHalfBoardVec2[] = [];
	for (const point of sorted) {
		while (lower.length >= 2 && turn(lower[lower.length - 2], lower[lower.length - 1], point) <= 0) {
			lower.pop();
		}
		lower.push(point);
	}
	const upper: BaseHalfBoardVec2[] = [];
	for (let i = sorted.length - 1; i >= 0; i--) {
		const point = sorted[i];
		while (upper.length >= 2 && turn(upper[upper.length - 2], upper[upper.length - 1], point) <= 0) {
			upper.pop();
		}
		upper.push(point);
	}
	return lower.slice(0, -1).concat(upper.slice(0, -1));
}

/** Whether the corners of a polygon turn one way only. */
function isConvex(points: readonly BaseHalfBoardVec2[]): boolean {
	let sign = 0;
	for (let i = 0; i < points.length; i++) {
		const a = points[i], b = points[(i + 1) % points.length], c = points[(i + 2) % points.length];
		const turn = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
		if (Math.abs(turn) < 1e-12) {
			continue;
		}
		if (sign !== 0 && Math.sign(turn) !== sign) {
			return false;
		}
		sign = Math.sign(turn);
	}
	return true;
}

/**
 * A shape of the check (a point, a line piece, or a polygon, grown by its
 * radius) grown further by a distance, as a region that holds it and lies
 * within `BASEHALF_BOARD_ARC_OUTSIDE` of it. A point grown is a circle, a
 * line piece a capsule, and a polygon that turns one way the hull of a
 * circle about each corner. A polygon that turns both ways is given back
 * with the capsule about each side, which the union takes in. With `inside`
 * the region lies within the shape instead, and within 0.002 mm of it.
 */
export function baseHalfBoardShapeRegions(shape: IBaseHalfBoardShape, grow: number, inside = false): BaseHalfBoardRegion[] {
	const radius = shape.radius + grow;
	if (radius <= 1e-9) {
		return shape.points.length >= 3 ? [[[shape.points]]] : [];
	}
	if (shape.points.length < 3 || isConvex(shape.points)) {
		return [[[baseHalfBoardHull(shape.points.flatMap(point => baseHalfBoardCircleCorners(point, radius, inside)))]]];
	}
	return [[[shape.points]], ...shape.points.map((point, index) => [[baseHalfBoardHull([...baseHalfBoardCircleCorners(point, radius, inside), ...baseHalfBoardCircleCorners(shape.points[(index + 1) % shape.points.length], radius, inside)])]] as BaseHalfBoardRegion)];
}

/** The capsule of a distance about each side of each ring of a region: what grows the region by that distance, and what shrinks it. */
export function baseHalfBoardRingCapsules(region: BaseHalfBoardRegion, distance: number): BaseHalfBoardRegion[] {
	const capsules: BaseHalfBoardRegion[] = [];
	for (const polygon of region) {
		for (const ring of polygon) {
			for (let i = 0; i < ring.length; i++) {
				const a = ring[i], b = ring[(i + 1) % ring.length];
				capsules.push([[baseHalfBoardHull([...baseHalfBoardCircleCorners(a, distance), ...baseHalfBoardCircleCorners(b, distance)])]]);
			}
		}
	}
	return capsules;
}

/** The area a ring holds, larger than 0 for a ring counter to the clock. */
export function baseHalfBoardRingArea(ring: BaseHalfBoardRing): number {
	let twice = 0;
	for (let i = 0; i < ring.length; i++) {
		const a = ring[i], b = ring[(i + 1) % ring.length];
		twice += a[0] * b[1] - b[0] * a[1];
	}
	return twice / 2;
}

/** The area of a polygon: its outline less its holes. */
export function baseHalfBoardPolygonArea(polygon: BaseHalfBoardPolygon): number {
	return polygon.reduce((sum, ring, index) => sum + (index === 0 ? 1 : -1) * Math.abs(baseHalfBoardRingArea(ring)), 0);
}

/** Whether a point lies in a polygon: within its outline and in none of its holes. */
export function isInBaseHalfBoardPolygonWithHoles(point: BaseHalfBoardVec2, polygon: BaseHalfBoardPolygon): boolean {
	if (polygon.length === 0 || !isInBaseHalfBoardPolygon(point, polygon[0])) {
		return false;
	}
	for (let i = 1; i < polygon.length; i++) {
		if (isInBaseHalfBoardPolygon(point, polygon[i])) {
			return false;
		}
	}
	return true;
}

/** Whether a point lies in a region. */
export function isInBaseHalfBoardRegion(point: BaseHalfBoardVec2, region: BaseHalfBoardRegion): boolean {
	return region.some(polygon => isInBaseHalfBoardPolygonWithHoles(point, polygon));
}

/** The box around a polygon's outline. */
export function baseHalfBoardPolygonBox(polygon: BaseHalfBoardPolygon): IBaseHalfBoardBox {
	return baseHalfBoardShapeBox({ points: polygon[0] ?? [], radius: 0 });
}

/**
 * The sides of a polygon's rings, kept in squares of the board, so that the
 * sides near a place are found without going through all of them: a pour has
 * thousands.
 */
export class BaseHalfBoardPolygonSides {

	/** Each side as a shape of the check: a line piece of no radius, with its box. */
	readonly sides: readonly { readonly shape: IBaseHalfBoardShape; readonly box: IBaseHalfBoardBox }[];
	readonly box: IBaseHalfBoardBox;
	private readonly cells = new Map<number, number[]>();
	private readonly cell: number;

	constructor(readonly polygon: BaseHalfBoardPolygon) {
		const sides: { shape: IBaseHalfBoardShape; box: IBaseHalfBoardBox }[] = [];
		for (const ring of polygon) {
			for (let i = 0; i < ring.length; i++) {
				const shape: IBaseHalfBoardShape = { points: [ring[i], ring[(i + 1) % ring.length]], radius: 0 };
				sides.push({ shape, box: baseHalfBoardShapeBox(shape) });
			}
		}
		this.sides = sides;
		this.box = baseHalfBoardPolygonBox(polygon);
		const width = this.box.max[0] - this.box.min[0], height = this.box.max[1] - this.box.min[1];
		// About as many squares as sides, and none smaller than a tenth of a millimetre.
		this.cell = Math.max(0.1, Math.sqrt(Math.max(width * height, 1e-6) / Math.max(1, sides.length)) * 2);
		sides.forEach((side, index) => {
			for (const key of this.keys(side.box, 0)) {
				let list = this.cells.get(key);
				if (!list) {
					list = [];
					this.cells.set(key, list);
				}
				list.push(index);
			}
		});
	}

	private *keys(box: IBaseHalfBoardBox, reach: number): Generator<number> {
		const x0 = Math.floor((box.min[0] - reach - this.box.min[0]) / this.cell), x1 = Math.floor((box.max[0] + reach - this.box.min[0]) / this.cell);
		const y0 = Math.floor((box.min[1] - reach - this.box.min[1]) / this.cell), y1 = Math.floor((box.max[1] + reach - this.box.min[1]) / this.cell);
		for (let x = Math.max(x0, -1); x <= Math.min(x1, 1 << 15); x++) {
			for (let y = Math.max(y0, -1); y <= Math.min(y1, 1 << 15); y++) {
				yield (x + 1) * 65536 + (y + 1);
			}
		}
	}

	/** The sides that may come within `reach` of a box, each once, in the order of the polygon. */
	near(box: IBaseHalfBoardBox, reach: number): number[] {
		const found = new Set<number>();
		for (const key of this.keys(box, reach)) {
			for (const index of this.cells.get(key) ?? []) {
				if (baseHalfBoardBoxesNear(this.sides[index].box, box, reach)) {
					found.add(index);
				}
			}
		}
		return [...found].sort((a, b) => a - b);
	}

	/**
	 * How far a shape is from the polygon, and where: less than 0 when they
	 * share ground, also when the shape lies wholly within the polygon or the
	 * polygon wholly within the shape. A gap larger than `reach` may be told
	 * as nothing.
	 */
	gap(shape: IBaseHalfBoardShape, reach: number): IBaseHalfBoardGap | undefined {
		const box = baseHalfBoardShapeBox(shape);
		if (!baseHalfBoardBoxesNear(box, this.box, reach)) {
			return undefined;
		}
		let least: IBaseHalfBoardGap | undefined;
		for (const index of this.near(box, reach)) {
			const gap = baseHalfBoardShapeGap(shape, this.sides[index].shape);
			if (!least || gap.gap < least.gap) {
				least = gap;
			}
		}
		// A shape within the polygon, or the polygon within the shape, crosses none of its sides.
		if (isInBaseHalfBoardPolygonWithHoles(shape.points[0], this.polygon)) {
			const depth = least ? Math.max(least.gap, 0) : 0;
			return { gap: -depth - shape.radius - 2 * BASEHALF_BOARD_TOLERANCE, at: shape.points[0] };
		}
		const corner = this.polygon[0]?.[0];
		if (corner && baseHalfBoardShapeGap({ points: [corner], radius: 0 }, shape).gap < 0) {
			return { gap: -2 * BASEHALF_BOARD_TOLERANCE, at: corner };
		}
		return least;
	}

	/** How far two polygons are apart, and where, as `gap` says it of a shape. */
	gapTo(other: BaseHalfBoardPolygonSides, reach: number): IBaseHalfBoardGap | undefined {
		if (!baseHalfBoardBoxesNear(this.box, other.box, reach)) {
			return undefined;
		}
		const [few, many] = this.sides.length <= other.sides.length ? [this, other] : [other, this];
		let least: IBaseHalfBoardGap | undefined;
		for (const side of few.sides) {
			if (!baseHalfBoardBoxesNear(side.box, many.box, reach)) {
				continue;
			}
			for (const index of many.near(side.box, reach)) {
				const gap = baseHalfBoardShapeGap(side.shape, many.sides[index].shape);
				if (!least || gap.gap < least.gap) {
					least = gap;
				}
			}
		}
		for (const [inner, outer] of [[this, other], [other, this]] as const) {
			const corner = inner.polygon[0]?.[0];
			if (corner && isInBaseHalfBoardPolygonWithHoles(corner, outer.polygon)) {
				return { gap: -2 * BASEHALF_BOARD_TOLERANCE, at: corner };
			}
		}
		return least;
	}
}

/** A region with every point to the millionth of a millimetre, as a board keeps its numbers, and no point given twice in a row. */
export function roundBaseHalfBoardRegion(region: BaseHalfBoardRegion): BaseHalfBoardRegion {
	const polygons: BaseHalfBoardPolygon[] = [];
	for (const polygon of region) {
		const rings: BaseHalfBoardRing[] = [];
		for (const ring of polygon) {
			const points: BaseHalfBoardVec2[] = [];
			for (const point of ring) {
				const rounded: BaseHalfBoardVec2 = [roundBaseHalfBoardNumber(point[0]), roundBaseHalfBoardNumber(point[1])];
				const last = points[points.length - 1];
				if (!last || last[0] !== rounded[0] || last[1] !== rounded[1]) {
					points.push(rounded);
				}
			}
			while (points.length > 1 && points[0][0] === points[points.length - 1][0] && points[0][1] === points[points.length - 1][1]) {
				points.pop();
			}
			if (points.length >= 3) {
				rings.push(points);
			} else if (rings.length === 0) {
				// An outline that rounding takes away takes its holes with it.
				break;
			}
		}
		if (rings.length > 0) {
			polygons.push(rings);
		}
	}
	return polygons;
}

/**
 * A polygon as one ring, its holes joined to its outline by cuts of no width,
 * as KiCad keeps the fill of a zone (Boards, "A KiCad board"). The holes are
 * taken from the left: from the leftmost corner of each, the cut goes to the
 * left to the nearest side of what was joined so far, so that it crosses no
 * hole that is still to come.
 */
export function baseHalfBoardJoinedRing(polygon: BaseHalfBoardPolygon): BaseHalfBoardVec2[] {
	let ring: BaseHalfBoardVec2[] = [...(polygon[0] ?? [])];
	const leftmost = (hole: BaseHalfBoardRing) => {
		let best = 0;
		for (let i = 1; i < hole.length; i++) {
			if (hole[i][0] < hole[best][0] || (hole[i][0] === hole[best][0] && hole[i][1] < hole[best][1])) {
				best = i;
			}
		}
		return best;
	};
	const holes = polygon.slice(1).map(hole => ({ hole, start: leftmost(hole) }))
		.sort((a, b) => a.hole[a.start][0] - b.hole[b.start][0] || a.hole[a.start][1] - b.hole[b.start][1]);
	for (const { hole, start } of holes) {
		const from = hole[start];
		// The side to the left of the corner that lies nearest it, and where the cut meets it.
		let best: { index: number; at: BaseHalfBoardVec2 } | undefined;
		for (let i = 0; i < ring.length; i++) {
			const a = ring[i], b = ring[(i + 1) % ring.length];
			if ((a[1] > from[1]) === (b[1] > from[1])) {
				continue;
			}
			const x = a[0] + (from[1] - a[1]) * (b[0] - a[0]) / (b[1] - a[1]);
			if (x < from[0] && (!best || x > best.at[0])) {
				best = { index: i, at: [x, from[1]] };
			}
		}
		if (!best) {
			// No side lies to the left of the hole: it lies outside the outline, which a polygon of the operations never has.
			continue;
		}
		const around = [...hole.slice(start), ...hole.slice(0, start), from];
		ring = [...ring.slice(0, best.index + 1), best.at, ...around, best.at, ...ring.slice(best.index + 1)];
	}
	return ring;
}

/**
 * How deep each polygon of some regions lies in the holes of the others: 0
 * for one that lies in no hole, 1 for one in a hole of a polygon of depth 0,
 * and so on. A factory's file draws the holes of a polygon by clearing what
 * was drawn before, so the polygons are drawn from the least deep.
 */
export function baseHalfBoardPolygonDepths(polygons: readonly BaseHalfBoardPolygon[]): number[] {
	return polygons.map((polygon, index) => {
		const corner = polygon[0]?.[0];
		if (!corner) {
			return 0;
		}
		let depth = 0;
		polygons.forEach((other, otherIndex) => {
			if (otherIndex !== index && other.slice(1).some(hole => isInBaseHalfBoardPolygon(corner, hole))) {
				depth++;
			}
		});
		return depth;
	});
}
