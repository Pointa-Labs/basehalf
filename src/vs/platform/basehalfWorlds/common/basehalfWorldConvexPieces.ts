/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * The convex pieces of a solid, cut by its own faces (docs/specs/
 * world-physics.md, "The shape that touches", D228): the planes of the
 * solid's triangles cut the box of its corners into convex cells until none
 * holds a triangle within it, and the cells that lie in the solid are its
 * pieces. Each piece is bounded by planes of the solid's faces alone, so the
 * pieces together hold the space of the solid's triangles and no other: a
 * wall of a shell stays as thin as it is, and what stands 0.25 mm from it
 * stands 0.25 mm from its pieces.
 */

type Vec = [number, number, number];

interface IPlane {
	readonly normal: Vec;
	readonly offset: number;
}

/** A flat convex piece of the solid's surface, within one cell. */
interface IFragment {
	readonly points: readonly Vec[];
	readonly plane: IPlane;
	readonly area: number;
}

/** A convex cell: its faces, each a flat convex ring of corners. */
type Cell = readonly (readonly Vec[])[];

/** The planes a cell is tried by: those of its largest fragments. */
const CANDIDATES = 12;
/** The most cells that are cut before the solid is given up as one of too many pieces. */
const CELLS_MOST = 40_000;
/** How far the pieces' volume together may differ from the solid's, as a share of it. */
const VOLUME_WITHIN = 1e-3;

const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: Vec) => Math.hypot(a[0], a[1], a[2]);
const mix = (a: Vec, b: Vec, share: number): Vec => [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share, a[2] + (b[2] - a[2]) * share];

/** Twice the area of a flat ring, as the vector along its normal. */
function areaVector(points: readonly Vec[]): Vec {
	const sum: Vec = [0, 0, 0];
	for (let index = 1; index + 1 < points.length; index++) {
		const part = cross(sub(points[index], points[0]), sub(points[index + 1], points[0]));
		sum[0] += part[0]; sum[1] += part[1]; sum[2] += part[2];
	}
	return sum;
}

/** The parts of a flat convex ring on the plane's two sides; neither for a ring that lies in the plane. */
function splitRing(points: readonly Vec[], plane: IPlane, within: number): { readonly front?: Vec[]; readonly back?: Vec[] } {
	const distances = points.map(point => dot(plane.normal, point) - plane.offset);
	let above = false, below = false;
	for (const distance of distances) {
		above ||= distance > within;
		below ||= distance < -within;
	}
	if (!above && !below) {
		return {};
	}
	if (!below) {
		return { front: points as Vec[] };
	}
	if (!above) {
		return { back: points as Vec[] };
	}
	const front: Vec[] = [], back: Vec[] = [];
	for (let index = 0; index < points.length; index++) {
		const next = (index + 1) % points.length;
		const a = distances[index], b = distances[next];
		if (a >= -within) {
			front.push(points[index]);
		}
		if (a <= within) {
			back.push(points[index]);
		}
		if ((a > within && b < -within) || (a < -within && b > within)) {
			const cut = mix(points[index], points[next], a / (a - b));
			front.push(cut);
			back.push(cut);
		}
	}
	return { front: front.length >= 3 ? front : undefined, back: back.length >= 3 ? back : undefined };
}

/** The corners of a cell, each once. */
function cornersOf(cell: Cell, within: number): Vec[] {
	const corners: Vec[] = [];
	for (const face of cell) {
		for (const point of face) {
			if (!corners.some(corner => Math.abs(corner[0] - point[0]) <= within && Math.abs(corner[1] - point[1]) <= within && Math.abs(corner[2] - point[2]) <= within)) {
				corners.push(point);
			}
		}
	}
	return corners;
}

/** The two cells a plane cuts a convex cell into; one alone where the cell lies on one side. */
function splitCell(cell: Cell, plane: IPlane, within: number): { readonly front?: Cell; readonly back?: Cell } {
	let above = false, below = false;
	for (const face of cell) {
		for (const point of face) {
			const distance = dot(plane.normal, point) - plane.offset;
			above ||= distance > within;
			below ||= distance < -within;
		}
	}
	if (!below) {
		return { front: cell };
	}
	if (!above) {
		return { back: cell };
	}
	const front: Vec[][] = [], back: Vec[][] = [];
	const cut: Vec[] = [];
	for (const face of cell) {
		const parts = splitRing(face, plane, within);
		if (parts.front) {
			front.push(parts.front);
		}
		if (parts.back) {
			back.push(parts.back);
		}
		for (const point of parts.front ?? parts.back ?? face) {
			if (Math.abs(dot(plane.normal, point) - plane.offset) <= within && !cut.some(other => norm(sub(other, point)) <= within)) {
				cut.push(point);
			}
		}
	}
	if (cut.length >= 3) {
		// The cut of a convex cell is a convex ring: its corners in the order of their angle about their middle.
		const middle: Vec = [0, 0, 0];
		for (const point of cut) {
			middle[0] += point[0] / cut.length; middle[1] += point[1] / cut.length; middle[2] += point[2] / cut.length;
		}
		const along = sub(cut[0], middle);
		const across = cross(plane.normal, along);
		const ring = cut.map(point => ({ point, angle: Math.atan2(dot(sub(point, middle), across), dot(sub(point, middle), along)) })).sort((a, b) => a.angle - b.angle).map(each => each.point);
		front.push(ring);
		back.push(ring);
	}
	return { front, back };
}

/** The volume of a convex cell and its middle, and how thick it is: its volume over its largest face. */
function measure(cell: Cell, within: number): { readonly volume: number; readonly middle: Vec; readonly thickness: number } {
	const corners = cornersOf(cell, within);
	const middle: Vec = [0, 0, 0];
	for (const corner of corners) {
		middle[0] += corner[0] / corners.length; middle[1] += corner[1] / corners.length; middle[2] += corner[2] / corners.length;
	}
	let volume = 0, largest = 0;
	for (const face of cell) {
		const area = areaVector(face);
		volume += Math.abs(dot(area, sub(face[0], middle))) / 6;
		largest = Math.max(largest, norm(area) / 2);
	}
	return { volume, middle, thickness: largest > 0 ? volume / largest : 0 };
}

/**
 * How many times the surface winds about a point, by the solid angles of its
 * triangles (van Oosterom and Strackee, 1983): 1 within a closed surface, 0
 * outside it, whichever way its triangles face.
 */
function winding(point: Vec, corners: readonly Vec[], triangles: Uint32Array | readonly number[]): number {
	let sum = 0;
	for (let index = 0; index < triangles.length; index += 3) {
		const a = sub(corners[triangles[index]], point), b = sub(corners[triangles[index + 1]], point), c = sub(corners[triangles[index + 2]], point);
		const la = norm(a), lb = norm(b), lc = norm(c);
		sum += 2 * Math.atan2(dot(a, cross(b, c)), la * lb * lc + dot(a, b) * lc + dot(a, c) * lb + dot(b, c) * la);
	}
	return Math.abs(sum) / (4 * Math.PI);
}

/**
 * The convex pieces of the closed surface of triangles, each as its corners
 * (three numbers a corner, in the surface's units); undefined for a surface
 * of more than `most` pieces, or one whose pieces do not hold its volume (a
 * surface that is not closed).
 */
export function baseHalfWorldConvexPieces(positions: Float32Array | readonly number[], triangles: Uint32Array | readonly number[], most: number): Float32Array[] | undefined {
	const corners: Vec[] = [];
	const low: Vec = [Infinity, Infinity, Infinity], high: Vec = [-Infinity, -Infinity, -Infinity];
	let reach = 0;
	for (let index = 0; index < positions.length; index += 3) {
		const corner: Vec = [positions[index], positions[index + 1], positions[index + 2]];
		corners.push(corner);
		for (let axis = 0; axis < 3; axis++) {
			low[axis] = Math.min(low[axis], corner[axis]);
			high[axis] = Math.max(high[axis], corner[axis]);
			reach = Math.max(reach, Math.abs(corner[axis]));
		}
	}
	if (corners.length === 0 || triangles.length === 0) {
		return undefined;
	}
	const size = norm(sub(high, low));
	// Corners are given as single-precision numbers: two that are one lie within some of their last places of each other.
	const within = Math.max(1e-9, 2e-6 * (reach + size));

	// The solid's volume, each triangle signed by its side.
	let solid = 0;
	const fragments: IFragment[] = [];
	for (let index = 0; index < triangles.length; index += 3) {
		const a = corners[triangles[index]], b = corners[triangles[index + 1]], c = corners[triangles[index + 2]];
		solid += dot(sub(a, low), cross(sub(b, low), sub(c, low))) / 6;
		const area = cross(sub(b, a), sub(c, a));
		const length = norm(area);
		// A triangle of no area, a sliver of a drawn curve's seam, bounds nothing.
		if (length <= within * size) {
			continue;
		}
		const normal: Vec = [area[0] / length, area[1] / length, area[2] / length];
		fragments.push({ points: [a, b, c], plane: { normal, offset: dot(normal, a) }, area: length / 2 });
	}
	solid = Math.abs(solid);
	if (!(solid > 0)) {
		return undefined;
	}

	// The box of the corners, a little larger, so that no triangle lies in its faces.
	const margin = Math.max(size * 0.01, within * 100);
	const [x0, y0, z0] = [low[0] - margin, low[1] - margin, low[2] - margin], [x1, y1, z1] = [high[0] + margin, high[1] + margin, high[2] + margin];
	const box: Cell = [
		[[x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0]], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]],
		[[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]],
		[[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]]
	];

	// The largest first, and so in every cell: the parts of a fragment that is cut stand where it stood.
	fragments.sort((a, b) => b.area - a.area);
	const pieces: Float32Array[] = [];
	let held = 0, cut = 0;
	const waiting: { readonly cell: Cell; readonly fragments: readonly IFragment[] }[] = [{ cell: box, fragments }];
	while (waiting.length > 0) {
		const { cell, fragments: inside } = waiting.pop()!;
		if (inside.length === 0) {
			// A cell that no triangle passes through lies in the solid as a whole or outside it as a whole: where its middle lies.
			const { volume, middle, thickness } = measure(cell, within);
			if (thickness > 4 * within && winding(middle, corners, triangles) > 0.5) {
				if (pieces.length === most) {
					return undefined;
				}
				held += volume;
				pieces.push(Float32Array.from(cornersOf(cell, within).flat()));
			}
			continue;
		}
		if (++cut > CELLS_MOST) {
			return undefined;
		}
		// The plane that cuts the fewest of the cell's fragments in two, of those of its largest: a face of the solid as a whole,
		// before one that would cut others.
		const largest = inside.slice(0, CANDIDATES);
		let plane = largest[0].plane, fewest = Infinity;
		for (const candidate of largest) {
			let spans = 0;
			for (const fragment of inside) {
				let above = false, below = false;
				for (const point of fragment.points) {
					const distance = dot(candidate.plane.normal, point) - candidate.plane.offset;
					above ||= distance > within;
					below ||= distance < -within;
				}
				if (above && below && ++spans >= fewest) {
					break;
				}
			}
			if (spans < fewest) {
				fewest = spans;
				plane = candidate.plane;
			}
		}
		const front: IFragment[] = [], back: IFragment[] = [];
		for (const fragment of inside) {
			const parts = splitRing(fragment.points, plane, within);
			for (const [points, side] of [[parts.front, front], [parts.back, back]] as const) {
				if (!points) {
					continue;
				}
				const area = points === fragment.points ? fragment.area : norm(areaVector(points)) / 2;
				if (area > within * within) {
					side.push({ points, plane: fragment.plane, area });
				}
			}
		}
		const cells = splitCell(cell, plane, within);
		// A plane that only grazes the cell leaves it whole, with the fragments of its one side: those in the plane are in a face now.
		if (cells.front) {
			waiting.push({ cell: cells.front, fragments: cells.back ? front : [...front, ...back] });
		}
		if (cells.back) {
			waiting.push({ cell: cells.back, fragments: cells.front ? back : [...front, ...back] });
		}
	}
	return pieces.length > 0 && Math.abs(held - solid) <= VOLUME_WITHIN * solid ? pieces : undefined;
}
