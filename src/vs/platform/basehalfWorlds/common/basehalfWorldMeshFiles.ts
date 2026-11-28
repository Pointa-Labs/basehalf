/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfWorldColor, IBaseHalfWorldMesh } from './basehalfWorldPicture.js';

/**
 * The files a world is written as for other programs
 * (docs/specs/worlds.md, "The command for agents"), and the colours of a
 * picture that is made outside a window, where no theme gives them.
 */

/** The colour of a body that its object gives none. */
export const BASEHALF_WORLD_BODY_COLOR: BaseHalfWorldColor = [205, 210, 217];
/** What is behind the bodies in a picture for an agent. */
export const BASEHALF_WORLD_PICTURE_BACKGROUND: BaseHalfWorldColor = [246, 247, 249];
export const BASEHALF_WORLD_PICTURE_EDGE: BaseHalfWorldColor = [46, 52, 62];
/** The colour of the space two objects share, in a picture that an agent looks at. */
export const BASEHALF_WORLD_PICTURE_SHARED: BaseHalfWorldColor = [214, 40, 40];

/** The red, green, and blue of a colour written as `#rrggbb`. */
export function baseHalfWorldColor(text: string | undefined): BaseHalfWorldColor {
	const parts = text ? /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(text) : null;
	return parts ? [parseInt(parts[1], 16), parseInt(parts[2], 16), parseInt(parts[3], 16)] : BASEHALF_WORLD_BODY_COLOR;
}

/**
 * The bodies as one STL file in its binary form: each triangle with its
 * direction out of the body, in millimetres.
 */
export function encodeBaseHalfWorldStl(meshes: readonly IBaseHalfWorldMesh[]): Uint8Array {
	const count = meshes.reduce((sum, mesh) => sum + mesh.triangles.length / 3, 0);
	const out = new Uint8Array(84 + count * 50);
	const view = new DataView(out.buffer);
	const title = 'BaseHalf world, millimetres';
	for (let i = 0; i < title.length; i++) {
		out[i] = title.charCodeAt(i);
	}
	view.setUint32(80, count, true);
	let at = 84;
	for (const mesh of meshes) {
		const { positions, triangles } = mesh;
		for (let t = 0; t < triangles.length; t += 3) {
			const a = triangles[t] * 3, b = triangles[t + 1] * 3, c = triangles[t + 2] * 3;
			const ux = positions[b] - positions[a], uy = positions[b + 1] - positions[a + 1], uz = positions[b + 2] - positions[a + 2];
			const vx = positions[c] - positions[a], vy = positions[c + 1] - positions[a + 1], vz = positions[c + 2] - positions[a + 2];
			const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
			const size = Math.hypot(nx, ny, nz) || 1;
			view.setFloat32(at, nx / size, true);
			view.setFloat32(at + 4, ny / size, true);
			view.setFloat32(at + 8, nz / size, true);
			for (const [corner, offset] of [[a, 12], [b, 24], [c, 36]] as const) {
				view.setFloat32(at + offset, positions[corner], true);
				view.setFloat32(at + offset + 4, positions[corner + 1], true);
				view.setFloat32(at + offset + 8, positions[corner + 2], true);
			}
			at += 50;
		}
	}
	return out;
}
