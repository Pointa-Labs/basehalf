/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfWorldVec2, BaseHalfWorldVec3 } from '../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { IBaseHalfWorldMesh } from '../../../../platform/basehalfWorlds/common/basehalfWorldPicture.js';

/**
 * Where a display's panel lies on a face of an object while a world runs
 * (docs/specs/world-running.md, "Displays", D207): on the face's plane, a
 * tenth of a millimetre off it, centred on the middle of the face's box in
 * its plane, of the size the file gives or the largest of the panel's shape
 * that the box holds, its top toward `up` or toward the world's up, and
 * toward `y` on a face that looks up or down; as its top left, top right, and
 * bottom left corners where the world is drawn from its file.
 */

/** How far the panel stands off its face, in millimetres: so that the face does not hide it. */
const OFF = 0.1;
/** Two triangles of a face are of one plane while their directions are this close: about half a degree. */
const FLAT = 0.99996;

function cross(a: readonly number[], b: readonly number[]): BaseHalfWorldVec3 {
	return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function dot(a: readonly number[], b: readonly number[]): number {
	return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function unit(a: readonly number[]): BaseHalfWorldVec3 | undefined {
	const size = Math.hypot(a[0], a[1], a[2]);
	return size > 1e-12 ? [a[0] / size, a[1] / size, a[2] / size] : undefined;
}

/**
 * The corners of a panel of `columns` by `rows` on the faces of a mesh,
 * which are one flat face; nothing for faces that have no triangle or are
 * not flat, and for an `up` along the face's direction.
 */
export function baseHalfWorldDisplayPlace(mesh: IBaseHalfWorldMesh, faces: readonly number[], panel: { readonly columns: number; readonly rows: number }, given: { readonly size?: BaseHalfWorldVec2; readonly up?: BaseHalfWorldVec3 } = {}): readonly [BaseHalfWorldVec3, BaseHalfWorldVec3, BaseHalfWorldVec3] | undefined {
	const wanted = new Set(faces);
	const corner = (vertex: number): BaseHalfWorldVec3 => [mesh.positions[vertex * 3], mesh.positions[vertex * 3 + 1], mesh.positions[vertex * 3 + 2]];
	let normal: BaseHalfWorldVec3 = [0, 0, 0];
	const triangles: (readonly [BaseHalfWorldVec3, BaseHalfWorldVec3, BaseHalfWorldVec3])[] = [];
	for (let triangle = 0; triangle < mesh.triangleFaces.length; triangle++) {
		if (!wanted.has(mesh.triangleFaces[triangle])) {
			continue;
		}
		const [a, b, c] = [0, 1, 2].map(index => corner(mesh.triangles[triangle * 3 + index]));
		triangles.push([a, b, c]);
		const area = cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
		normal = [normal[0] + area[0], normal[1] + area[1], normal[2] + area[2]];
	}
	const out = unit(normal);
	if (!out || triangles.length === 0) {
		return undefined;
	}
	// A face of one plane: every triangle looks the way the whole does.
	for (const [a, b, c] of triangles) {
		const own = unit(cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]));
		if (own && dot(own, out) < FLAT) {
			return undefined;
		}
	}
	// Its top: `up`, or the world's up, or `y` on a face that looks up or down; laid into the face's plane.
	const toward = given.up ?? (Math.abs(out[2]) > 0.99 ? [0, 1, 0] : [0, 0, 1]);
	const along = dot(toward, out);
	const up = unit([toward[0] - along * out[0], toward[1] - along * out[1], toward[2] - along * out[2]]);
	if (!up) {
		return undefined;
	}
	// To the right of one who looks at the face from outside.
	const right = cross(up, out);
	// The face's box in its plane, and its middle.
	const points = triangles.flat();
	const origin = points[0];
	let [leftmost, rightmost, lowest, highest] = [Infinity, -Infinity, Infinity, -Infinity];
	for (const point of points) {
		const offset = [point[0] - origin[0], point[1] - origin[1], point[2] - origin[2]];
		const across = dot(offset, right), high = dot(offset, up);
		leftmost = Math.min(leftmost, across);
		rightmost = Math.max(rightmost, across);
		lowest = Math.min(lowest, high);
		highest = Math.max(highest, high);
	}
	const shape = panel.columns / panel.rows;
	const [width, height] = given.size ?? (() => {
		const wide = Math.min(rightmost - leftmost, (highest - lowest) * shape);
		return [wide, wide / shape];
	})();
	if (!(width > 0) || !(height > 0)) {
		return undefined;
	}
	const across = (leftmost + rightmost) / 2, high = (lowest + highest) / 2;
	const middle = [0, 1, 2].map(axis => origin[axis] + across * right[axis] + high * up[axis] + OFF * out[axis]);
	const at = (x: number, y: number): BaseHalfWorldVec3 => [0, 1, 2].map(axis => middle[axis] + x * right[axis] + y * up[axis]) as unknown as BaseHalfWorldVec3;
	return [at(-width / 2, height / 2), at(width / 2, height / 2), at(-width / 2, -height / 2)];
}
