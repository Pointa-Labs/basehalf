/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfWorldVec3 } from '../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { IBaseHalfWorldMesh } from '../../../../platform/basehalfWorlds/common/basehalfWorldPicture.js';
import { applyBaseHalfWorldMatrix, BaseHalfWorldMatrix, invertBaseHalfWorldMatrix, turnBaseHalfWorldDirection } from './basehalfWorldJoints.js';
import { IBaseHalfWorldRay } from './basehalfWorldLook.js';

/**
 * Pointing in the world view (docs/specs/worlds.md, "The world view"): which
 * face of which body lies under a place of the view. It is worked out in the
 * window from the triangles the view draws, so a click answers at once and
 * asks nothing of the engine.
 */

/** Where a line through the world first meets a body. */
export interface IBaseHalfWorldHit {
	/** The body, by its place in the list of meshes. */
	readonly body: number;
	/** The triangle of that body's mesh, by its place in `triangles`; -1 for the fill of a section. */
	readonly triangle: number;
	/** The face the triangle lies on, by its place in the body's faces; -1 for the fill of a section, which is of no face. */
	readonly face: number;
	/** The point of the world that was met, where it is shown, in millimetres. */
	readonly point: BaseHalfWorldVec3;
	/** The same point of the body where it was built, which is where its file has it: the point itself unless the body is moved. */
	readonly builtPoint: BaseHalfWorldVec3;
	/** How far along the line the point is. */
	readonly distance: number;
}

/** A section, as pointing knows it (docs/specs/worlds.md, "Looking inside"). */
export interface IBaseHalfWorldPickSection {
	readonly axis: 0 | 1 | 2;
	readonly at: number;
	/** The side of the plane that is taken away: 1 for the greater values, -1 for the lesser. */
	readonly side: 1 | -1;
	/** Whether the cut of a body is filled: a closed body that is not seen through. */
	readonly filled: (body: number) => boolean;
}

/** What else pointing knows of what is drawn (D181). */
export interface IBaseHalfWorldPickOptions {
	/** The bodies a click passes: those that are hidden or seen through. */
	readonly passes?: (body: number) => boolean;
	/** How each body is moved from where it was built, by its place: nothing for one that is not. */
	readonly moves?: readonly (BaseHalfWorldMatrix | undefined)[];
	/** The section: what it takes away is passed, and the fill of a cut is met where it is drawn. */
	readonly section?: IBaseHalfWorldPickSection;
}

/** Each triangle of a mesh a line meets, from either side, with how far along the line it is met. */
function crossings(mesh: IBaseHalfWorldMesh, origin: BaseHalfWorldVec3, direction: BaseHalfWorldVec3, met: (triangle: number, distance: number) => void): void {
	const [ox, oy, oz] = origin;
	const [dx, dy, dz] = direction;
	const { positions, triangles } = mesh;
	for (let t = 0; t + 2 < triangles.length; t += 3) {
		const a = triangles[t] * 3, b = triangles[t + 1] * 3, c = triangles[t + 2] * 3;
		const ax = positions[a], ay = positions[a + 1], az = positions[a + 2];
		const e1x = positions[b] - ax, e1y = positions[b + 1] - ay, e1z = positions[b + 2] - az;
		const e2x = positions[c] - ax, e2y = positions[c + 1] - ay, e2z = positions[c + 2] - az;
		// The line meets the triangle's plane where the point's shares of its two sides are found; inside, both are positive and add up to 1 at most.
		const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
		const det = e1x * px + e1y * py + e1z * pz;
		// A triangle seen from its edge, or one without area, is met nowhere.
		if (Math.abs(det) < 1e-12) {
			continue;
		}
		const tx = ox - ax, ty = oy - ay, tz = oz - az;
		const u = (tx * px + ty * py + tz * pz) / det;
		if (u < 0 || u > 1) {
			continue;
		}
		const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
		const v = (dx * qx + dy * qy + dz * qz) / det;
		if (v < 0 || u + v > 1) {
			continue;
		}
		const distance = (e2x * qx + e2y * qy + e2z * qz) / det;
		if (distance >= 0) {
			met(t / 3, distance);
		}
	}
}

/**
 * How many times a line crosses a body's surface, from where it met the
 * triangles: a line through the side two triangles share meets both at one
 * place, which is one crossing.
 */
function crossingsOf(distances: number[]): number {
	distances.sort((one, other) => one - other);
	let count = 0;
	for (let index = 0; index < distances.length; index++) {
		if (index === 0 || distances[index] - distances[index - 1] > 1e-7) {
			count++;
		}
	}
	return count;
}

/**
 * The first triangle a line meets among the bodies, from either side of it:
 * a body that is open or cut is drawn from inside too. A body without a mesh
 * is passed over, and keeps its place in the list. With `options`, the line
 * passes what is hidden and seen through and what a section takes away, meets
 * the fill of a cut where the plane lies inside a filled body, and meets each
 * body where it is shown.
 */
export function pickBaseHalfWorld(meshes: readonly (IBaseHalfWorldMesh | undefined)[], ray: IBaseHalfWorldRay, options: IBaseHalfWorldPickOptions = {}): IBaseHalfWorldHit | undefined {
	const section = options.section;
	// Where the line crosses the plane of a section, which is where a fill would be met.
	const toPlane = section && Math.abs(ray.direction[section.axis]) > 1e-12 ? (section.at - ray.origin[section.axis]) / ray.direction[section.axis] : undefined;
	const shownAt = (distance: number): BaseHalfWorldVec3 => [ray.origin[0] + ray.direction[0] * distance, ray.origin[1] + ray.direction[1] * distance, ray.origin[2] + ray.direction[2] * distance];
	let nearest: { body: number; triangle: number; distance: number } | undefined;
	for (let body = 0; body < meshes.length; body++) {
		const mesh = meshes[body];
		if (!mesh || options.passes?.(body)) {
			continue;
		}
		// The line in the body's own place: a moved body is met where it is shown, at the same distance along the line.
		const move = options.moves?.[body];
		const back = move ? invertBaseHalfWorldMatrix(move) : undefined;
		const origin = back ? applyBaseHalfWorldMatrix(back, ray.origin) : ray.origin;
		const direction = back ? turnBaseHalfWorldDirection(back, ray.direction) : ray.direction;
		const filled = section && toPlane !== undefined && toPlane >= 0 && section.filled(body);
		const beyondPlane: number[] = [];
		crossings(mesh, origin, direction, (triangle, distance) => {
			if (section) {
				const point = shownAt(distance);
				// What the section took away is not there to be met.
				if (section.side * (point[section.axis] - section.at) > 1e-9) {
					return;
				}
				if (filled && distance > toPlane) {
					beyondPlane.push(distance);
				}
			}
			if (!nearest || distance < nearest.distance) {
				nearest = { body, triangle, distance };
			}
		});
		// The plane lies inside a filled body where the line crosses its faces beyond the plane an odd number of times.
		if (filled && crossingsOf(beyondPlane) % 2 === 1 && (!nearest || toPlane! <= nearest.distance)) {
			nearest = { body, triangle: -1, distance: toPlane! };
		}
	}
	if (!nearest) {
		return undefined;
	}
	const { body, triangle, distance } = nearest;
	const point = shownAt(distance);
	const move = options.moves?.[body];
	return {
		body,
		triangle,
		face: triangle < 0 ? -1 : meshes[body]!.triangleFaces[triangle],
		point,
		builtPoint: move ? applyBaseHalfWorldMatrix(invertBaseHalfWorldMatrix(move), point) : point,
		distance
	};
}

/**
 * The outline of faces of a body, as line pieces of six numbers each: the
 * sides of their triangles that only one triangle has. Corners are told by
 * where they are, so that the seam where a round face closes on itself is no
 * outline, and neither is the line between two of the given faces.
 */
export function baseHalfWorldFacesOutline(mesh: IBaseHalfWorldMesh, faces: ReadonlySet<number>): Float32Array {
	const { positions, triangles, triangleFaces } = mesh;
	// A corner by its place, to a ten-thousandth of a millimetre.
	const places = new Map<string, number>();
	const placeOf = (corner: number): number => {
		const key = `${Math.round(positions[corner * 3] * 1e4)},${Math.round(positions[corner * 3 + 1] * 1e4)},${Math.round(positions[corner * 3 + 2] * 1e4)}`;
		let place = places.get(key);
		if (place === undefined) {
			place = places.size;
			places.set(key, place);
		}
		return place;
	};
	const sides = new Map<string, { count: number; from: number; to: number }>();
	for (let t = 0; t + 2 < triangles.length; t += 3) {
		if (!faces.has(triangleFaces[t / 3])) {
			continue;
		}
		for (let side = 0; side < 3; side++) {
			const from = triangles[t + side], to = triangles[t + (side + 1) % 3];
			const a = placeOf(from), b = placeOf(to);
			if (a === b) {
				continue;
			}
			const key = a < b ? `${a}-${b}` : `${b}-${a}`;
			const known = sides.get(key);
			if (known) {
				known.count++;
			} else {
				sides.set(key, { count: 1, from, to });
			}
		}
	}
	const pieces: number[] = [];
	for (const side of sides.values()) {
		if (side.count === 1) {
			pieces.push(
				positions[side.from * 3], positions[side.from * 3 + 1], positions[side.from * 3 + 2],
				positions[side.to * 3], positions[side.to * 3 + 1], positions[side.to * 3 + 2]
			);
		}
	}
	return new Float32Array(pieces);
}
