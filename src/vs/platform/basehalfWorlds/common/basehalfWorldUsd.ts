/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfWorldColor, IBaseHalfWorldMesh } from './basehalfWorldPicture.js';

/**
 * A world as a USD file in its text form (docs/specs/worlds.md, "The command
 * for agents"): one mesh for each object under one root, in millimetres with
 * `z` up, each with its colour. USD holds what was built and not the steps
 * that built it, so it is a file to give away and never the world's source.
 * The same meshes give the same text.
 */

export interface IBaseHalfWorldUsdObject {
	readonly name: string;
	readonly color: BaseHalfWorldColor;
	readonly mesh: IBaseHalfWorldMesh;
}

/** A name as USD takes one: letters, digits, and `_`, not beginning with a digit, and no name twice. */
function primName(name: string, taken: Set<string>): string {
	let prim = name.replace(/[^A-Za-z0-9_]/g, '_');
	if (!/^[A-Za-z_]/.test(prim)) {
		prim = `_${prim}`;
	}
	while (taken.has(prim)) {
		prim += '_';
	}
	taken.add(prim);
	return prim;
}

/** A number with as many decimals as a mesh's 32 bits hold, and no tail of zeros. */
function real(value: number): string {
	const text = value.toFixed(5).replace(/\.?0+$/, '');
	return text === '-0' ? '0' : text;
}

function triples(values: ArrayLike<number>): string {
	const parts: string[] = [];
	for (let i = 0; i < values.length; i += 3) {
		parts.push(`(${real(values[i])}, ${real(values[i + 1])}, ${real(values[i + 2])})`);
	}
	return parts.join(', ');
}

export function encodeBaseHalfWorldUsd(objects: readonly IBaseHalfWorldUsdObject[], title: string): string {
	const taken = new Set<string>();
	const root = primName(title, taken);
	const lines: string[] = [
		'#usda 1.0',
		'(',
		`    defaultPrim = "${root}"`,
		'    metersPerUnit = 0.001',
		'    upAxis = "Z"',
		')',
		'',
		`def Xform "${root}"`,
		'{'
	];
	for (const object of objects) {
		const { positions, normals, triangles } = object.mesh;
		const count = triangles.length / 3;
		lines.push(
			`    def Mesh "${primName(object.name, taken)}"`,
			'    {',
			`        int[] faceVertexCounts = [${new Array(count).fill(3).join(', ')}]`,
			`        int[] faceVertexIndices = [${Array.from(triangles).join(', ')}]`,
			'        normal3f[] normals = [' + triples(normals) + '] (',
			'            interpolation = "vertex"',
			'        )',
			`        point3f[] points = [${triples(positions)}]`,
			`        color3f[] primvars:displayColor = [(${real(object.color[0] / 255)}, ${real(object.color[1] / 255)}, ${real(object.color[2] / 255)})]`,
			'        uniform token subdivisionScheme = "none"',
			'    }'
		);
	}
	lines.push('}', '');
	return lines.join('\n');
}
