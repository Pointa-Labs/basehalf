/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfWorldVec3 } from './basehalfWorldFormat.js';

/**
 * The mass of a solid from the triangles of its surface
 * (docs/specs/world-physics.md, "Mass"): its volume, its centre, and its
 * inertia, as of a body of one density, by the tetrahedra its triangles make
 * with a point; and the principal moments and axes of an inertia. Lengths
 * are whatever the triangles are in, so a mesh in millimetres gives cubic
 * millimetres and moments in mm^5 for a density of 1.
 */

/** A symmetric 3 × 3 matrix by rows: xx, xy, xz, yy, yz, zz. */
export type BaseHalfWorldSymmetric = readonly [number, number, number, number, number, number];

export interface IBaseHalfWorldMassProperties {
	/** The volume of the solid; for a mass, the mass. */
	readonly volume: number;
	readonly centre: BaseHalfWorldVec3;
	/** The inertia about the centre, of a density of 1 (or of the mass where it is scaled). */
	readonly inertia: BaseHalfWorldSymmetric;
}

/**
 * The volume, centre, and inertia of the closed surface of triangles: each
 * triangle and a point inside the box of the corners make a tetrahedron,
 * whose volume is signed by the triangle's side, so that a closed surface
 * whose triangles face out gives its solid. A surface that holds no volume
 * gives 0.
 */
export function baseHalfWorldMassOfTriangles(positions: Float32Array | readonly number[], triangles: Uint32Array | readonly number[]): IBaseHalfWorldMassProperties {
	// The tetrahedra are taken from the middle of the corners' box, where the sums keep their figures best.
	let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
	for (let index = 0; index < positions.length; index += 3) {
		minX = Math.min(minX, positions[index]); maxX = Math.max(maxX, positions[index]);
		minY = Math.min(minY, positions[index + 1]); maxY = Math.max(maxY, positions[index + 1]);
		minZ = Math.min(minZ, positions[index + 2]); maxZ = Math.max(maxZ, positions[index + 2]);
	}
	if (!(maxX >= minX)) {
		return { volume: 0, centre: [0, 0, 0], inertia: [0, 0, 0, 0, 0, 0] };
	}
	const ox = (minX + maxX) / 2, oy = (minY + maxY) / 2, oz = (minZ + maxZ) / 2;
	let volume = 0, cx = 0, cy = 0, cz = 0;
	// The second moments about the point: the sums of x^2, xy, and so on over the solid.
	let xx = 0, yy = 0, zz = 0, xy = 0, xz = 0, yz = 0;
	for (let index = 0; index < triangles.length; index += 3) {
		const a = triangles[index] * 3, b = triangles[index + 1] * 3, c = triangles[index + 2] * 3;
		const ax = positions[a] - ox, ay = positions[a + 1] - oy, az = positions[a + 2] - oz;
		const bx = positions[b] - ox, by = positions[b + 1] - oy, bz = positions[b + 2] - oz;
		const qx = positions[c] - ox, qy = positions[c + 1] - oy, qz = positions[c + 2] - oz;
		// Six times the signed volume of the tetrahedron of the point and the triangle.
		const det = ax * (by * qz - bz * qy) - ay * (bx * qz - bz * qx) + az * (bx * qy - by * qx);
		volume += det / 6;
		cx += det * (ax + bx + qx) / 24;
		cy += det * (ay + by + qy) / 24;
		cz += det * (az + bz + qz) / 24;
		// The tetrahedron's second moments about the point: det / 120 (a a^T + b b^T + c c^T + s s^T), s = a + b + c.
		const sx = ax + bx + qx, sy = ay + by + qy, sz = az + bz + qz;
		const k = det / 120;
		xx += k * (ax * ax + bx * bx + qx * qx + sx * sx);
		yy += k * (ay * ay + by * by + qy * qy + sy * sy);
		zz += k * (az * az + bz * bz + qz * qz + sz * sz);
		xy += k * (ax * ay + bx * by + qx * qy + sx * sy);
		xz += k * (ax * az + bx * bz + qx * qz + sx * sz);
		yz += k * (ay * az + by * bz + qy * qz + sy * sz);
	}
	if (!(Math.abs(volume) > 0)) {
		return { volume: 0, centre: [ox, oy, oz], inertia: [0, 0, 0, 0, 0, 0] };
	}
	const mx = cx / volume, my = cy / volume, mz = cz / volume;
	// The second moments about the centre, then the inertia: the trace less the moment, off the diagonal its negative.
	const sxx = xx - volume * mx * mx, syy = yy - volume * my * my, szz = zz - volume * mz * mz;
	const sxy = xy - volume * mx * my, sxz = xz - volume * mx * mz, syz = yz - volume * my * mz;
	return {
		volume,
		centre: [mx + ox, my + oy, mz + oz],
		inertia: [syy + szz, -sxy, -sxz, sxx + szz, -syz, sxx + syy]
	};
}

/**
 * The volume and the inertia about its middle of a ball, a box by its half
 * sizes, or a cylinder along its own y by its half length, of a density of
 * 1, as their formulas give them (docs/specs/world-physics.md, "Mass", D220):
 * the inertia in the shape's own axes, turned by `turn`, a unit quaternion
 * (x, y, z, w).
 */
export function baseHalfWorldMassOfShape(shape: { readonly kind: 'ball'; readonly radius: number } | { readonly kind: 'box'; readonly half: BaseHalfWorldVec3 } | { readonly kind: 'cylinder'; readonly half: number; readonly radius: number }, middle: BaseHalfWorldVec3, turn: readonly [number, number, number, number]): IBaseHalfWorldMassProperties {
	let volume: number, moments: BaseHalfWorldVec3;
	if (shape.kind === 'ball') {
		volume = 4 / 3 * Math.PI * shape.radius ** 3;
		const moment = 2 / 5 * volume * shape.radius ** 2;
		moments = [moment, moment, moment];
	} else if (shape.kind === 'box') {
		const [a, b, c] = shape.half;
		volume = 8 * a * b * c;
		moments = [volume * (b * b + c * c) / 3, volume * (a * a + c * c) / 3, volume * (a * a + b * b) / 3];
	} else {
		volume = Math.PI * shape.radius ** 2 * 2 * shape.half;
		const across = volume * (3 * shape.radius ** 2 + 4 * shape.half ** 2) / 12;
		moments = [across, volume * shape.radius ** 2 / 2, across];
	}
	// R diag(moments) R^T, with the rows of R from the quaternion.
	const [x, y, z, w] = turn;
	const r = [
		[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
		[2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
		[2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]
	];
	const entry = (i: number, j: number) => r[i][0] * moments[0] * r[j][0] + r[i][1] * moments[1] * r[j][1] + r[i][2] * moments[2] * r[j][2];
	return { volume, centre: middle, inertia: [entry(0, 0), entry(0, 1), entry(0, 2), entry(1, 1), entry(1, 2), entry(2, 2)] };
}

/** The same solid scaled to a mass: its centre as it is, its inertia in proportion. */
export function baseHalfWorldMassScaled(of: IBaseHalfWorldMassProperties, mass: number): IBaseHalfWorldMassProperties {
	const share = of.volume > 0 ? mass / of.volume : 0;
	return { volume: mass, centre: of.centre, inertia: of.inertia.map(value => value * share) as unknown as BaseHalfWorldSymmetric };
}

/** Several masses as one: their mass, their centre, and their inertia about it, each moved to it by the parallel axes. */
export function baseHalfWorldMassesTogether(masses: readonly IBaseHalfWorldMassProperties[]): IBaseHalfWorldMassProperties {
	const total = masses.reduce((sum, each) => sum + each.volume, 0);
	if (!(total > 0)) {
		return { volume: 0, centre: masses[0]?.centre ?? [0, 0, 0], inertia: [0, 0, 0, 0, 0, 0] };
	}
	const centre: [number, number, number] = [0, 1, 2].map(axis => masses.reduce((sum, each) => sum + each.volume * each.centre[axis], 0) / total) as [number, number, number];
	const inertia = [0, 0, 0, 0, 0, 0];
	for (const each of masses) {
		const dx = each.centre[0] - centre[0], dy = each.centre[1] - centre[1], dz = each.centre[2] - centre[2];
		const m = each.volume;
		inertia[0] += each.inertia[0] + m * (dy * dy + dz * dz);
		inertia[1] += each.inertia[1] - m * dx * dy;
		inertia[2] += each.inertia[2] - m * dx * dz;
		inertia[3] += each.inertia[3] + m * (dx * dx + dz * dz);
		inertia[4] += each.inertia[4] - m * dy * dz;
		inertia[5] += each.inertia[5] + m * (dx * dx + dy * dy);
	}
	return { volume: total, centre, inertia: inertia as unknown as BaseHalfWorldSymmetric };
}

/**
 * The principal moments of an inertia and the turn of their axes, as a unit
 * quaternion (x, y, z, w) that turns the axes of the world onto them: by the
 * rotations of Jacobi, which end in the same few sweeps for the same matrix.
 */
export function baseHalfWorldPrincipalInertia(inertia: BaseHalfWorldSymmetric): { readonly moments: BaseHalfWorldVec3; readonly axes: readonly [number, number, number, number] } {
	const a = [[inertia[0], inertia[1], inertia[2]], [inertia[1], inertia[3], inertia[4]], [inertia[2], inertia[4], inertia[5]]];
	// The columns of v are the axes.
	const v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
	const scale = Math.abs(a[0][0]) + Math.abs(a[1][1]) + Math.abs(a[2][2]);
	for (let sweep = 0; sweep < 50; sweep++) {
		const off = Math.abs(a[0][1]) + Math.abs(a[0][2]) + Math.abs(a[1][2]);
		if (!(off > scale * 1e-15)) {
			break;
		}
		for (const [p, q] of [[0, 1], [0, 2], [1, 2]]) {
			if (Math.abs(a[p][q]) <= scale * 1e-18) {
				continue;
			}
			const theta = (a[q][q] - a[p][p]) / (2 * a[p][q]);
			const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
			const c = 1 / Math.sqrt(t * t + 1), s = t * c;
			for (let k = 0; k < 3; k++) {
				const akp = a[k][p], akq = a[k][q];
				a[k][p] = c * akp - s * akq;
				a[k][q] = s * akp + c * akq;
			}
			for (let k = 0; k < 3; k++) {
				const apk = a[p][k], aqk = a[q][k];
				a[p][k] = c * apk - s * aqk;
				a[q][k] = s * apk + c * aqk;
			}
			for (let k = 0; k < 3; k++) {
				const vkp = v[k][p], vkq = v[k][q];
				v[k][p] = c * vkp - s * vkq;
				v[k][q] = s * vkp + c * vkq;
			}
		}
	}
	// A right-handed frame: the third axis is the first times the second.
	const det = v[0][0] * (v[1][1] * v[2][2] - v[1][2] * v[2][1]) - v[0][1] * (v[1][0] * v[2][2] - v[1][2] * v[2][0]) + v[0][2] * (v[1][0] * v[2][1] - v[1][1] * v[2][0]);
	if (det < 0) {
		for (let k = 0; k < 3; k++) {
			v[k][2] = -v[k][2];
		}
	}
	return { moments: [Math.max(0, a[0][0]), Math.max(0, a[1][1]), Math.max(0, a[2][2])], axes: baseHalfWorldQuaternionOf(v) };
}

/** The unit quaternion (x, y, z, w) of a turn whose matrix is given by rows. */
export function baseHalfWorldQuaternionOf(m: readonly (readonly number[])[]): readonly [number, number, number, number] {
	const trace = m[0][0] + m[1][1] + m[2][2];
	let x: number, y: number, z: number, w: number;
	if (trace > 0) {
		const s = Math.sqrt(trace + 1) * 2;
		w = s / 4; x = (m[2][1] - m[1][2]) / s; y = (m[0][2] - m[2][0]) / s; z = (m[1][0] - m[0][1]) / s;
	} else if (m[0][0] > m[1][1] && m[0][0] > m[2][2]) {
		const s = Math.sqrt(1 + m[0][0] - m[1][1] - m[2][2]) * 2;
		w = (m[2][1] - m[1][2]) / s; x = s / 4; y = (m[0][1] + m[1][0]) / s; z = (m[0][2] + m[2][0]) / s;
	} else if (m[1][1] > m[2][2]) {
		const s = Math.sqrt(1 + m[1][1] - m[0][0] - m[2][2]) * 2;
		w = (m[0][2] - m[2][0]) / s; x = (m[0][1] + m[1][0]) / s; y = s / 4; z = (m[1][2] + m[2][1]) / s;
	} else {
		const s = Math.sqrt(1 + m[2][2] - m[0][0] - m[1][1]) * 2;
		w = (m[1][0] - m[0][1]) / s; x = (m[0][2] + m[2][0]) / s; y = (m[1][2] + m[2][1]) / s; z = s / 4;
	}
	const size = Math.hypot(x, y, z, w);
	return [x / size, y / size, z / size, w / size];
}
