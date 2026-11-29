/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { IBaseHalfWorldMesh } from './basehalfWorldPicture.js';

/**
 * How thin a body is (docs/specs/worlds.md, "How thin a body is"): from
 * points of its surface, straight into the body, how far it is to where the
 * body ends again. It is measured on the body's mesh, so a round wall is
 * true to twice how near the mesh lies to it.
 */

/** A wall of a body that is thinner than was asked: the two faces it lies between, by their places in the body's faces, how thick it is at its thinnest, and the middle of the wall there. */
export interface IBaseHalfWorldThinWall {
	readonly faces: readonly [number, number];
	readonly thickness: number;
	readonly at: readonly [number, number, number];
}

/** Where a triangle is asked from: its middle, and a point towards each corner, so that a wide flat face is asked at more than one place. */
const SAMPLES: readonly (readonly [number, number, number])[] = [[1 / 3, 1 / 3, 1 / 3], [0.7, 0.15, 0.15], [0.15, 0.7, 0.15], [0.15, 0.15, 0.7]];

/**
 * The walls of a mesh that are thinner than `under`, the thinnest first, one
 * for each pair of faces. From each sample of each triangle a ray goes into
 * the body against the triangle's direction out; the first triangle it meets
 * is where the body ends, and what lies between is the wall there.
 */
export function baseHalfWorldThinWalls(mesh: IBaseHalfWorldMesh, under: number): IBaseHalfWorldThinWall[] {
	const { positions, normals, triangles, triangleFaces } = mesh;
	const count = triangleFaces.length;
	// Of each triangle: its corners, its direction out, and the box around it.
	const corners = new Float64Array(count * 9);
	const out = new Float64Array(count * 3);
	const boxes = new Float64Array(count * 6);
	for (let t = 0; t < count; t++) {
		for (let c = 0; c < 3; c++) {
			const corner = triangles[t * 3 + c] * 3;
			for (let axis = 0; axis < 3; axis++) {
				corners[t * 9 + c * 3 + axis] = positions[corner + axis];
			}
		}
		const o = t * 9;
		const ux = corners[o + 3] - corners[o], uy = corners[o + 4] - corners[o + 1], uz = corners[o + 5] - corners[o + 2];
		const vx = corners[o + 6] - corners[o], vy = corners[o + 7] - corners[o + 1], vz = corners[o + 8] - corners[o + 2];
		let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
		const length = Math.hypot(nx, ny, nz);
		if (length > 0) {
			// The triangle's own direction, turned to the side the body's surface points to at its first corner.
			const corner = triangles[t * 3] * 3;
			const side = nx * normals[corner] + ny * normals[corner + 1] + nz * normals[corner + 2] < 0 ? -1 : 1;
			nx *= side / length; ny *= side / length; nz *= side / length;
		}
		out[t * 3] = nx; out[t * 3 + 1] = ny; out[t * 3 + 2] = nz;
		for (let axis = 0; axis < 3; axis++) {
			boxes[t * 6 + axis] = Math.min(corners[o + axis], corners[o + 3 + axis], corners[o + 6 + axis]);
			boxes[t * 6 + 3 + axis] = Math.max(corners[o + axis], corners[o + 3 + axis], corners[o + 6 + axis]);
		}
	}

	const thinnest = new Map<string, IBaseHalfWorldThinWall>();
	// A hair inside the surface, so that the ray does not meet the triangle it starts on or its neighbours at their shared edge.
	const hair = Math.min(1e-4, under / 100);
	for (let t = 0; t < count; t++) {
		const dx = -out[t * 3], dy = -out[t * 3 + 1], dz = -out[t * 3 + 2];
		if (dx === 0 && dy === 0 && dz === 0) {
			continue;
		}
		const o = t * 9;
		for (const [a, b, c] of SAMPLES) {
			const px = corners[o] * a + corners[o + 3] * b + corners[o + 6] * c + dx * hair;
			const py = corners[o + 1] * a + corners[o + 4] * b + corners[o + 7] * c + dy * hair;
			const pz = corners[o + 2] * a + corners[o + 5] * b + corners[o + 8] * c + dz * hair;
			// The far end of what is asked: a wall as thick as `under` or thicker is none.
			const ex = px + dx * under, ey = py + dy * under, ez = pz + dz * under;
			const loX = Math.min(px, ex), hiX = Math.max(px, ex), loY = Math.min(py, ey), hiY = Math.max(py, ey), loZ = Math.min(pz, ez), hiZ = Math.max(pz, ez);
			let nearest = under, met = -1;
			for (let other = 0; other < count; other++) {
				const box = other * 6;
				if (other === t || boxes[box] > hiX || boxes[box + 3] < loX || boxes[box + 1] > hiY || boxes[box + 4] < loY || boxes[box + 2] > hiZ || boxes[box + 5] < loZ) {
					continue;
				}
				// Where the ray meets the triangle's plane, and whether that is within the triangle.
				const q = other * 9;
				const e1x = corners[q + 3] - corners[q], e1y = corners[q + 4] - corners[q + 1], e1z = corners[q + 5] - corners[q + 2];
				const e2x = corners[q + 6] - corners[q], e2y = corners[q + 7] - corners[q + 1], e2z = corners[q + 8] - corners[q + 2];
				const hx = dy * e2z - dz * e2y, hy = dz * e2x - dx * e2z, hz = dx * e2y - dy * e2x;
				const det = e1x * hx + e1y * hy + e1z * hz;
				if (Math.abs(det) < 1e-12) {
					continue;
				}
				const sx = px - corners[q], sy = py - corners[q + 1], sz = pz - corners[q + 2];
				const u = (sx * hx + sy * hy + sz * hz) / det;
				if (u < 0 || u > 1) {
					continue;
				}
				const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
				const v = (dx * qx + dy * qy + dz * qz) / det;
				if (v < 0 || u + v > 1) {
					continue;
				}
				const along = (e2x * qx + e2y * qy + e2z * qz) / det;
				if (along > 0 && along < nearest) {
					nearest = along;
					met = other;
				}
			}
			if (met < 0) {
				continue;
			}
			const thickness = nearest + hair;
			if (thickness >= under - 1e-9) {
				continue;
			}
			const first = triangleFaces[t], second = triangleFaces[met];
			const faces: [number, number] = first <= second ? [first, second] : [second, first];
			const key = `${faces[0]}:${faces[1]}`;
			const known = thinnest.get(key);
			if (!known || thickness < known.thickness - 1e-9) {
				// The middle of the wall, from the surface itself and not from the hair inside it.
				const half = thickness / 2 - hair;
				thinnest.set(key, { faces, thickness, at: [px + dx * half, py + dy * half, pz + dz * half] });
			}
		}
	}
	return [...thinnest.values()].sort((a, b) => a.thickness - b.thickness || a.faces[0] - b.faces[0] || a.faces[1] - b.faces[1]);
}
