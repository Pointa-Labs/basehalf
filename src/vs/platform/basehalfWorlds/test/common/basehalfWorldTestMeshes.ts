/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { IBaseHalfWorldMesh } from '../../common/basehalfWorldPicture.js';

/** The mesh of a box between two corners, as a kernel would give it: each face its own four corners. */
export function boxMesh(from: readonly [number, number, number], to: readonly [number, number, number]): IBaseHalfWorldMesh {
	const positions: number[] = [];
	const normals: number[] = [];
	const triangles: number[] = [];
	const triangleFaces: number[] = [];
	const edges: number[] = [];
	const corner = (x: number, y: number, z: number): [number, number, number] => [x ? to[0] : from[0], y ? to[1] : from[1], z ? to[2] : from[2]];
	// The faces in the order -x, +x, -y, +y, -z, +z, each with its corners in turn about its outward direction.
	const faces: { readonly normal: [number, number, number]; readonly corners: [number, number, number][] }[] = [
		{ normal: [-1, 0, 0], corners: [corner(0, 0, 0), corner(0, 0, 1), corner(0, 1, 1), corner(0, 1, 0)] },
		{ normal: [1, 0, 0], corners: [corner(1, 0, 0), corner(1, 1, 0), corner(1, 1, 1), corner(1, 0, 1)] },
		{ normal: [0, -1, 0], corners: [corner(0, 0, 0), corner(1, 0, 0), corner(1, 0, 1), corner(0, 0, 1)] },
		{ normal: [0, 1, 0], corners: [corner(0, 1, 0), corner(0, 1, 1), corner(1, 1, 1), corner(1, 1, 0)] },
		{ normal: [0, 0, -1], corners: [corner(0, 0, 0), corner(0, 1, 0), corner(1, 1, 0), corner(1, 0, 0)] },
		{ normal: [0, 0, 1], corners: [corner(0, 0, 1), corner(1, 0, 1), corner(1, 1, 1), corner(0, 1, 1)] }
	];
	faces.forEach((face, index) => {
		const first = positions.length / 3;
		for (const point of face.corners) {
			positions.push(...point);
			normals.push(...face.normal);
		}
		triangles.push(first, first + 1, first + 2, first, first + 2, first + 3);
		triangleFaces.push(index, index);
		for (let i = 0; i < 4; i++) {
			edges.push(...face.corners[i], ...face.corners[(i + 1) % 4]);
		}
	});
	return {
		positions: new Float32Array(positions), normals: new Float32Array(normals),
		triangles: new Uint32Array(triangles), triangleFaces: new Uint32Array(triangleFaces), edges: new Float32Array(edges)
	};
}
