/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfWorldPhysics } from '../../common/basehalfWorldPhysics.js';
import { IBaseHalfWorldPhysicsEngine } from '../../common/basehalfWorldPhysicsEngine.js';
import { readBaseHalfWorld } from '../../common/basehalfWorldReader.js';
import { buildBaseHalfWorldMeshes } from '../../node/basehalfWorldGather.js';
import { loadBaseHalfWorldPhysics } from '../../node/basehalfWorldPhysicsLoader.js';

/**
 * A body put at rest on a level floor stays where it was put
 * (docs/specs/world-physics.md, "Mass", "The shape that touches", and "Units
 * and the step"; D219 to D222; criteria 58, 61, and 62). Three things moved
 * it, each a fault of every body of its kind and not of one: a centre of
 * mass taken from the drawing's triangles, some ten-thousandth of a radius
 * aside (D220); the solver's single precision, whose rounding of a
 * contact's depth left a resting body a speed (D221); and a curved shape's
 * contact kept from the step before, behind its lowest line (D222).
 */
suite('BaseHalf worlds: a body at rest on a level floor stays (D219 to D222)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(240000);

	let engine: IBaseHalfWorldPhysicsEngine;
	suiteSetup(async () => {
		engine = await loadBaseHalfWorldPhysics();
	});

	const slab = { name: 'floor', steps: [{ name: 'slab', do: 'box', from: [-400, -400, -10], to: [400, 400, 0] }] };
	// A floor that is no box touches by its triangles.
	const holed = { name: 'floor', steps: [{ name: 'slab', do: 'box', from: [-400, -400, -10], to: [400, 400, 0] }, { name: 'hole', do: 'cylinder', mode: 'cut', from: [300, 300, -20], to: [300, 300, 10], radius: 20 }] };

	/** How far the named objects' points have gone sideways after the seconds, in millimetres. */
	const goneAfter = async (objects: object[], points: readonly (readonly [string, [number, number, number]])[], seconds: number): Promise<number[]> => {
		const reading = readBaseHalfWorld(JSON.stringify({ world: 1, objects }));
		assert.deepStrictEqual(reading.errors, undefined);
		const { meshes } = await buildBaseHalfWorldMeshes(reading.world!, 'rest.world.json', async () => undefined, undefined);
		const physics = new BaseHalfWorldPhysics({ world: reading.world!, meshes, actuators: [], engine });
		const starts = points.map(([name, point]) => physics.pointOf(name, point));
		for (let step = 0; step < seconds * 1000; step++) {
			physics.step();
		}
		const gone = points.map(([name, point], index) => {
			const at = physics.pointOf(name, point);
			return Math.hypot(at[0] - starts[index][0], at[1] - starts[index][1]);
		});
		physics.dispose();
		return gone;
	};

	test('balls of 10 and 12 mm radius, one of them placed aside, lie within a millionth of a millimetre of where they were put after 5 s', async () => {
		const gone = await goneAfter([
			slab,
			{ name: 'small', moves: 'free', mass: 50, steps: [{ name: 'ball', do: 'sphere', center: [0, 0, 10], radius: 10 }] },
			{ name: 'aside', moves: 'free', mass: 50, at: [70, -40, 0], steps: [{ name: 'ball', do: 'sphere', center: [0, 0, 12], radius: 12 }] }
		], [['small', [0, 0, 10]], ['aside', [0, 0, 12]]], 5);
		assert.ok(gone.every(each => each < 1e-6), JSON.stringify(gone));
	});

	test('a cylinder lying on its side stays within a millionth of a millimetre for 5 s: thick or thin, in the middle or aside, and turned; on a floor of triangles within a ten-thousandth', async () => {
		const lying = (radius: number, extra: object = {}) => ({ name: 'c', moves: 'free', mass: 50, steps: [{ name: 'tyre', do: 'cylinder', from: [0, -5, radius], to: [0, 5, radius], radius }], ...extra });
		const cases: Record<string, [object[], number]> = {
			'of 12 mm radius': [[slab, lying(12)], 1e-6],
			'of 3 mm radius': [[slab, lying(3)], 1e-6],
			'put at (250, -180)': [[slab, lying(12, { at: [250, -180, 0] })], 1e-6],
			'turned 37 degrees about the upright': [[slab, lying(12, { rotate: [0, 0, 37] })], 1e-6],
			// Measured 0.00002 mm: the contact of a cylinder and a mesh's triangles is worked out triangle by triangle.
			'on a floor of triangles': [[holed, lying(12)], 1e-4]
		};
		for (const [what, [objects, most]] of Object.entries(cases)) {
			const [gone] = await goneAfter(objects, [['c', [0, 0, 5]]], 5);
			assert.ok(gone < most, `a cylinder ${what} went ${gone} mm`);
		}
	});

	test('a cylinder and a ball on a plate that itself lies free creep less than a micrometre a second, and the plate stays', async () => {
		// The solver's one pass over a stack's contacts in a substep leaves the plate a turn rate of its own, though it does not
		// turn, and what is round on it follows its top: measured 0.0005 mm a second (docs/specs/world-physics.md, "Limits").
		const plate = { name: 'plate', moves: 'free', mass: 500, steps: [{ name: 'p', do: 'box', from: [-100, -100, 0], to: [100, 100, 10] }] };
		const tops: Record<string, object> = {
			'a cylinder': { name: 'c', moves: 'free', mass: 50, steps: [{ name: 'tyre', do: 'cylinder', from: [0, -5, 22], to: [0, 5, 22], radius: 12 }] },
			'a ball': { name: 'c', moves: 'free', mass: 50, steps: [{ name: 'b', do: 'sphere', center: [0, 0, 20], radius: 10 }] }
		};
		for (const [what, top] of Object.entries(tops)) {
			const [gone, under] = await goneAfter([slab, plate, top], [['c', [0, 0, 15]], ['plate', [0, 0, 5]]], 5);
			assert.ok(gone < 0.005 && under < 0.001, `${what} went ${gone} mm in 5 s, the plate under it ${under}`);
		}
	});

	test('a box, and a cylinder stood on its end, stay within a millionth of a millimetre from the first second to the fifth', async () => {
		// Let go 0 mm above the floor, each settles into the depth the solver leaves in its first steps, a box by a third of a
		// micrometre sideways; from then on it stays.
		const cases: Record<string, object> = {
			'a box': { name: 'c', moves: 'free', mass: 50, steps: [{ name: 'b', do: 'box', from: [-10, -10, 0], to: [10, 10, 20] }] },
			'a cylinder on its end': { name: 'c', moves: 'free', mass: 50, steps: [{ name: 'tyre', do: 'cylinder', from: [0, 0, 0], to: [0, 0, 30], radius: 12 }] }
		};
		for (const [what, object] of Object.entries(cases)) {
			const [first] = await goneAfter([slab, object], [['c', [0, 0, 5]]], 1);
			const [fifth] = await goneAfter([slab, object], [['c', [0, 0, 5]]], 5);
			assert.ok(first < 1e-3 && Math.abs(fifth - first) < 1e-6, `${what} went ${first} mm in its first second and ${fifth} in five`);
		}
	});

	test('a cylinder laid on a larger one, the two just touching, is pressed along the line between their axes from its first step', async () => {
		// Two curved shapes that touch with nothing between them have one nearest point, and no direction from one to the
		// other: the solver's normal was any direction, and the upper cylinder's ends went 0.0003 and 0.0007 mm sideways and
		// sank 0.006 and 0.003 mm in the first step (D226). Its normal is found with the two drawn a little apart.
		const reading = readBaseHalfWorld(JSON.stringify({
			world: 1, objects: [
				{ name: 'under', steps: [{ name: 'log', do: 'cylinder', from: [0, -15, -40], to: [0, 15, -40], radius: 40 }] },
				{ name: 'c', moves: 'free', mass: 20, steps: [{ name: 'roll', do: 'cylinder', from: [0, -15, 10], to: [0, 15, 10], radius: 10 }] }]
		}));
		assert.deepStrictEqual(reading.errors, undefined);
		const { meshes } = await buildBaseHalfWorldMeshes(reading.world!, 'rest.world.json', async () => undefined, undefined);
		const physics = new BaseHalfWorldPhysics({ world: reading.world!, meshes, actuators: [], engine });
		const ends: [number, number, number][] = [[0, -15, 10], [0, 15, 10]];
		const starts = ends.map(end => physics.pointOf('c', end));
		for (let step = 1; step <= 5; step++) {
			physics.step();
			const moved = ends.map((end, index) => physics.pointOf('c', end).map((value, axis) => value - starts[index][axis]));
			for (const [x, y] of moved) {
				assert.ok(Math.abs(x) < 1e-9 && Math.abs(y) < 1e-9, `at step ${step} an end went ${x} and ${y} mm sideways`);
			}
			assert.ok(Math.abs(moved[0][2] - moved[1][2]) < 1e-9 && moved[0][2] < 0 && moved[0][2] > -0.001, `at step ${step} its ends sank ${-moved[0][2]} and ${-moved[1][2]} mm`);
		}
		physics.dispose();
	});
});
