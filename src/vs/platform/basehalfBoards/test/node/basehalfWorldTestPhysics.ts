/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { IBaseHalfWorldPhysicsMesh } from '../../../basehalfWorlds/common/basehalfWorldPhysics.js';
import { IBaseHalfWorldRunTrail } from '../../../basehalfWorlds/common/basehalfWorldTrails.js';

/**
 * The bodies of the tests of a world's run under physics
 * (docs/specs/world-physics.md, "Verification"), without the kernel: the
 * triangles of boxes, where the objects stand at the start, in millimetres.
 */

/** The triangles of a box from one corner to the other, facing out. */
export function boxMesh(from: readonly [number, number, number], to: readonly [number, number, number]): IBaseHalfWorldPhysicsMesh {
	const [x0, y0, z0] = from, [x1, y1, z1] = to;
	const corners = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
	const triangles = [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7];
	return { positions: new Float32Array(corners.flat()), triangles: new Uint32Array(triangles) };
}

interface IBoxObject {
	readonly name: string;
	readonly at?: readonly unknown[];
	readonly steps?: readonly { readonly do: string; readonly from?: readonly number[]; readonly to?: readonly number[] }[];
}

/**
 * The meshes of the objects of a world written as JSON whose steps are boxes
 * that add, each moved by its object's `at` where that is numbers: what the
 * kernel builds of them, as one mesh an object.
 */
export function meshesOfBoxes(written: readonly object[]): Map<string, IBaseHalfWorldPhysicsMesh> {
	const meshes = new Map<string, IBaseHalfWorldPhysicsMesh>();
	for (const object of written as readonly IBoxObject[]) {
		const boxes = (object.steps ?? []).filter(step => step.do === 'box' && step.from && step.to);
		if (boxes.length === 0) {
			continue;
		}
		const at = object.at && object.at.every(value => typeof value === 'number') ? object.at as readonly number[] : [0, 0, 0];
		const positions: number[] = [];
		const triangles: number[] = [];
		for (const step of boxes) {
			const box = boxMesh([step.from![0] + at[0], step.from![1] + at[1], step.from![2] + at[2]], [step.to![0] + at[0], step.to![1] + at[1], step.to![2] + at[2]]);
			const base = positions.length / 3;
			positions.push(...box.positions);
			triangles.push(...[...box.triangles].map(corner => corner + base));
		}
		meshes.set(object.name, { positions: new Float32Array(positions), triangles: new Uint32Array(triangles) });
	}
	return meshes;
}

/**
 * A trail's path under physics: its steppers' rotors follow their steps, and
 * pass the last at a stop by the steps' speed over e times the frequency of
 * the rotor on its magnets' spring, v / (e √(k / J)), as a critically damped
 * mass does: 0.0284 mm at 125 mm/s for a rotor of 54 g·cm² on 14.1 N·m a
 * radian, the 0.283 N·m of its coils' 1.7 A times its 50 teeth, and 40 mm a
 * turn (docs/specs/world-physics.md, "A stepper", D224, D238). So a path is
 * its corners within 0.03 mm, and each of its points within as much of the
 * way between them.
 */
export const TRAIL_WITHIN = 0.03;

function fromSegment(point: readonly number[], a: readonly number[], b: readonly number[]): number {
	const way = b.map((value, axis) => value - a[axis]);
	const size = way.reduce((sum, value) => sum + value * value, 0);
	const share = size > 0 ? Math.max(0, Math.min(1, point.reduce((sum, value, axis) => sum + (value - a[axis]) * way[axis], 0) / size)) : 0;
	return Math.hypot(...point.map((value, axis) => value - (a[axis] + share * way[axis])));
}

/** Asserts that each polyline goes through its corners within `within`, with no point of it farther from the way between them. */
export function assertPath(polylines: readonly (readonly (readonly number[])[])[], expected: readonly (readonly (readonly number[])[])[], within = TRAIL_WITHIN): void {
	assert.strictEqual(polylines.length, expected.length, JSON.stringify(polylines));
	polylines.forEach((points, index) => {
		const corners = expected[index];
		const segments = corners.length > 1 ? corners.slice(1).map((corner, at) => [corners[at], corner] as const) : [[corners[0], corners[0]] as const];
		for (const point of points) {
			assert.ok(Math.min(...segments.map(([a, b]) => fromSegment(point, a, b))) <= within, `${JSON.stringify(point)} is off ${JSON.stringify(corners)}`);
		}
		for (const corner of corners) {
			assert.ok(Math.min(...points.map(point => Math.hypot(...point.map((value, axis) => value - corner[axis])))) <= within, `${JSON.stringify(corner)} is missing from ${JSON.stringify(points)}`);
		}
	});
}

export function assertNear(actual: number, expected: number, within: number): void {
	assert.ok(Math.abs(actual - expected) <= within, `${actual} where ${expected} within ${within}`);
}

/** Asserts that a box's corners are its expected ones within `within`. */
export function assertBox(box: readonly (readonly number[])[] | undefined, expected: readonly (readonly number[])[], within = TRAIL_WITHIN): void {
	assert.ok(box, 'a box');
	box.forEach((corner, index) => corner.forEach((value, axis) => assertNear(value, expected[index][axis], within)));
}

/** A trail's layers, which a report gives as a list where there are few enough. */
export function layersOf(trail: IBaseHalfWorldRunTrail): readonly { readonly z: number; readonly length: number; readonly box: readonly (readonly number[])[] }[] {
	assert.ok(Array.isArray(trail.layers), JSON.stringify(trail.layers));
	return trail.layers;
}

/** Asserts a trail's report against what its steps make: its length and each layer's within `lengthWithin`, its boxes, and its path. */
export function assertTrail(trail: IBaseHalfWorldRunTrail, expected: { readonly length: number; readonly box: readonly (readonly number[])[]; readonly layers: readonly { readonly z: number; readonly length: number; readonly box: readonly (readonly number[])[] }[]; readonly path: { readonly within: number; readonly polylines: readonly (readonly (readonly number[])[])[] } }, lengthWithin: number, within = TRAIL_WITHIN): void {
	assertNear(trail.length, expected.length, lengthWithin * Math.max(1, expected.layers.length));
	assertBox(trail.box, expected.box, within);
	const layers = layersOf(trail);
	assert.deepStrictEqual(layers.map(layer => layer.z), expected.layers.map(layer => layer.z));
	layers.forEach((layer, index) => {
		assertNear(layer.length, expected.layers[index].length, lengthWithin);
		assertBox(layer.box, expected.layers[index].box, within);
	});
	assert.strictEqual(trail.path.within, expected.path.within);
	assertPath(trail.path.polylines, expected.path.polylines, within);
}
