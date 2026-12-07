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
 * A solid as a run weighs a body by it (docs/specs/world-physics.md, "Mass",
 * D220, D224): its volume in cubic millimetres, its centre in the world's
 * millimetres where the object stands at the start, and its inertia about
 * that centre along the world's axes, of a density of 1, in mm^5.
 */
export interface IBaseHalfWorldWeighedSolid {
	readonly volume: number;
	readonly centre: BaseHalfWorldVec3;
	readonly inertia?: BaseHalfWorldSymmetric;
}

/** The triangles of a solid's surface, with the surface's own direction at each corner. */
export interface IBaseHalfWorldTriangles {
	readonly positions: Float32Array | readonly number[];
	readonly triangles: Uint32Array | readonly number[];
	/** The direction the solid's surface faces at each corner, a unit vector for each. */
	readonly normals: Float32Array | readonly number[];
}

/**
 * Seven points of a triangle, each by its three shares of the corners and
 * its share of the area, that sum a polynomial of the fifth degree over the
 * triangle exactly (Radon 1948).
 */
const SEVEN_POINTS: readonly (readonly [number, number, number, number])[] = (() => {
	const points: [number, number, number, number][] = [[1 / 3, 1 / 3, 1 / 3, 0.225]];
	for (const [one, two, share] of [[0.059715871789770, 0.470142064105115, 0.132394152788506], [0.797426985353087, 0.101286507323456, 0.125939180544827]]) {
		points.push([one, two, two, share], [two, one, two, share], [two, two, one, share]);
	}
	return points;
})();

/**
 * What lies between the triangles of a surface and the surface itself, as a
 * solid of a density of 1: its volume, and its inertia about `centre`. It is
 * counted with its sign: more of the solid where a face bulges out of its
 * triangles, less where it is hollow behind them.
 *
 * Along an edge the surface's own direction turns from one corner to the
 * other, and the surface leaves the edge as an arc does its chord: by an
 * eighth of the edge times the change of the direction along it, at the
 * edge's middle, and, for the arc of a circle to hold the area its segment
 * has, by 3/40 of the square of that change more. Over the triangle the
 * surface stands off it, along the triangle's own direction, by the
 * quadratic that is nothing at the corners and each edge's distance at its
 * middle. An edge the surface does not bulge from, as one along the length
 * of a cylinder, has no distance; nor has a flat face; and a triangle that
 * stands across the surface, as the thin ones along the seam of a ball's
 * face, holds next to nothing.
 */
function betweenTrianglesAndSurface(mesh: IBaseHalfWorldTriangles, centre: BaseHalfWorldVec3): { readonly volume: number; readonly inertia: BaseHalfWorldSymmetric } {
	const { positions, triangles, normals } = mesh;
	let volume = 0;
	// The second moments about the centre: xx, xy, xz, yy, yz, zz.
	let xx = 0, xy = 0, xz = 0, yy = 0, yz = 0, zz = 0;
	const corner: number[][] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], facing: number[][] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], off = [0, 0, 0];
	for (let index = 0; index < triangles.length; index += 3) {
		for (let at = 0; at < 3; at++) {
			const from = triangles[index + at] * 3;
			for (let axis = 0; axis < 3; axis++) {
				corner[at][axis] = positions[from + axis] - centre[axis];
				facing[at][axis] = normals[from + axis];
			}
		}
		const [a, b, c] = corner;
		const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
		const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
		const twice = Math.hypot(nx, ny, nz);
		if (!(twice > 0)) {
			continue;
		}
		// The triangle's own direction, and how far the surface stands off the middle of each edge along it.
		const mx = nx / twice, my = ny / twice, mz = nz / twice;
		let curved = false;
		for (let edge = 0; edge < 3; edge++) {
			const from = edge, to = (edge + 1) % 3;
			const tx = facing[to][0] - facing[from][0], ty = facing[to][1] - facing[from][1], tz = facing[to][2] - facing[from][2];
			const turned = tx * tx + ty * ty + tz * tz;
			off[edge] = 0;
			if (turned === 0) {
				continue;
			}
			const sx = facing[to][0] + facing[from][0], sy = facing[to][1] + facing[from][1], sz = facing[to][2] + facing[from][2];
			const along = Math.hypot(sx, sy, sz);
			if (!(along > 0)) {
				continue;
			}
			const bulge = ((corner[to][0] - corner[from][0]) * tx + (corner[to][1] - corner[from][1]) * ty + (corner[to][2] - corner[from][2]) * tz) / 8 * (1 + 3 / 40 * turned);
			// The surface leaves the edge along its own direction there: what of that is along the triangle's.
			off[edge] = bulge * (sx * mx + sy * my + sz * mz) / along;
			curved = curved || off[edge] !== 0;
		}
		if (!curved) {
			continue;
		}
		for (const [la, lb, lc, share] of SEVEN_POINTS) {
			const height = 4 * (off[0] * la * lb + off[1] * lb * lc + off[2] * lc * la), weight = twice / 2 * share;
			const x = la * a[0] + lb * b[0] + lc * c[0], y = la * a[1] + lb * b[1] + lc * c[1], z = la * a[2] + lb * b[2] + lc * c[2];
			// A column of the height on the point of the triangle: its volume, and its second moments along the triangle's direction.
			const first = weight * height, second = weight * height * height / 2, third = weight * height * height * height / 3;
			volume += first;
			xx += first * x * x + second * 2 * mx * x + third * mx * mx;
			xy += first * x * y + second * (mx * y + x * my) + third * mx * my;
			xz += first * x * z + second * (mx * z + x * mz) + third * mx * mz;
			yy += first * y * y + second * 2 * my * y + third * my * my;
			yz += first * y * z + second * (my * z + y * mz) + third * my * mz;
			zz += first * z * z + second * 2 * mz * z + third * mz * mz;
		}
	}
	return { volume, inertia: [yy + zz, -xy, -xz, xx + zz, -yz, xx + yy] };
}

/**
 * The inertia of a solid about its own centre, of a density of 1, where the
 * solid's own measure gives its volume and its centre and no inertia
 * (docs/specs/world-physics.md, "Mass", D224). The triangles of a curved
 * face are flats inside or outside it, and their inertia is off by what lies
 * between them and the face: by 0.2 to 0.8% within 0.05 mm of a tube, a
 * cylinder, or a ball of some 10 mm. That is added, as
 * `betweenTrianglesAndSurface` works it out of the triangles' corners and
 * the surface's direction at each. The same sum gives a volume, and it is
 * held against the solid's own, which is true to `measuredTo` of itself:
 * where the triangles with what was added are further from the solid's
 * volume than the triangles alone, the directions at the corners are not
 * the surface's, and the inertia is the triangles'.
 */
export function baseHalfWorldInertiaOfSolid(volume: number, centre: BaseHalfWorldVec3, mesh: IBaseHalfWorldTriangles, measuredTo: number): BaseHalfWorldSymmetric {
	// The inertia of the triangles about the solid's centre: their own about theirs, and their volume's at the distance.
	const of = baseHalfWorldMassOfTriangles(mesh.positions, mesh.triangles);
	const side = of.volume < 0 ? -1 : 1, held = Math.abs(of.volume);
	const [x, y, z] = [of.centre[0] - centre[0], of.centre[1] - centre[1], of.centre[2] - centre[2]];
	const flats: BaseHalfWorldSymmetric = [
		side * of.inertia[0] + held * (y * y + z * z), side * of.inertia[1] - held * x * y, side * of.inertia[2] - held * x * z,
		side * of.inertia[3] + held * (x * x + z * z), side * of.inertia[4] - held * y * z, side * of.inertia[5] + held * (x * x + y * y)
	];
	const between = betweenTrianglesAndSurface(mesh, centre);
	if (between.volume === 0 || Math.abs(held + side * between.volume - volume) > Math.abs(held - volume) + volume * measuredTo) {
		return flats;
	}
	return flats.map((value, index) => value + side * between.inertia[index]) as unknown as BaseHalfWorldSymmetric;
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
