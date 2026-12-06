/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { baseHalfWorldMassOfShape, baseHalfWorldMassOfTriangles } from '../../common/basehalfWorldMassProperties.js';
import { BaseHalfWorldPhysics } from '../../common/basehalfWorldPhysics.js';
import { IBaseHalfWorldPhysicsEngine } from '../../common/basehalfWorldPhysicsEngine.js';
import { readBaseHalfWorld } from '../../common/basehalfWorldReader.js';
import { buildBaseHalfWorldMeshes } from '../../node/basehalfWorldGather.js';
import { loadBaseHalfWorldPhysics } from '../../node/basehalfWorldPhysicsLoader.js';

/**
 * A body's mass, centre, and inertia are its solid's own
 * (docs/specs/world-physics.md, "Mass", D220; criteria 59 and 60): a ball's,
 * a box's, and a cylinder's by their formulas, any other solid's as the
 * kernel measures it. The triangles a solid is drawn by are flats inside its
 * curves: they hold less than the solid, and put its centre aside.
 */
suite('BaseHalf worlds: a body weighs by its solid, not by its drawing (D220)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let engine: IBaseHalfWorldPhysicsEngine;
	suiteSetup(async () => {
		engine = await loadBaseHalfWorldPhysics();
	});

	const physicsOf = async (objects: object[]) => {
		const reading = readBaseHalfWorld(JSON.stringify({ world: 1, objects }));
		assert.deepStrictEqual(reading.errors, undefined);
		const { meshes } = await buildBaseHalfWorldMeshes(reading.world!, 'mass.world.json', async () => undefined, undefined);
		return { meshes, physics: new BaseHalfWorldPhysics({ world: reading.world!, meshes, actuators: [], engine }) };
	};

	test('a ball, a cylinder, and a box of aluminium weigh their volume by formula times 2.7 g/cm³, to a millionth of a millionth', async () => {
		const { physics } = await physicsOf([
			{ name: 'ball', moves: 'free', density: 2.7, steps: [{ name: 'b', do: 'sphere', center: [0, 0, 10], radius: 10 }] },
			{ name: 'rod', moves: 'free', density: 2.7, at: [50, 0, 0], rotate: [20, 30, 40], steps: [{ name: 'c', do: 'cylinder', from: [0, 0, 0], to: [0, 0, 10], radius: 12 }] },
			{ name: 'block', moves: 'free', density: 2.7, at: [-50, 0, 0], steps: [{ name: 'b', do: 'box', from: [0, 0, 0], to: [10, 20, 30] }] }
		]);
		const byHand = { ball: 4 / 3 * Math.PI * 1000, rod: Math.PI * 144 * 10, block: 6000 };
		for (const [name, volume] of Object.entries(byHand)) {
			const kilograms = physics.massOf(name)!;
			assert.ok(Math.abs(kilograms / (volume * 2.7e-6) - 1) < 1e-12, `${name} weighs ${kilograms} kg, by hand ${volume * 2.7e-6}`);
		}
		physics.dispose();
	});

	test('a plate with a round hole off its middle weighs what the kernel measures of its solid, and its centre is the solid\'s: its triangles hold more, a polygon for the hole', async () => {
		// 40 by 40 by 10 mm, a hole of 5 mm radius through it at (10, 0): 16,000 - 250 π cubic millimetres, its centre off the middle
		// by the hole's share, -10 · 25 π / (1600 - 25 π) along x.
		const { meshes, physics } = await physicsOf([
			{ name: 'plate', moves: 'free', density: 1, steps: [{ name: 'slab', do: 'box', from: [-20, -20, 0], to: [20, 20, 10] }, { name: 'hole', do: 'cylinder', mode: 'cut', from: [10, 0, -5], to: [10, 0, 15], radius: 5 }] }
		]);
		const volume = 16000 - 250 * Math.PI, centre = -10 * 25 * Math.PI / (1600 - 25 * Math.PI);
		const mesh = meshes.get('plate')!;
		assert.ok(mesh.solid !== undefined);
		assert.ok(Math.abs(mesh.solid.volume / volume - 1) < 1e-5, `the kernel measures ${mesh.solid.volume} mm³, by hand ${volume}`);
		assert.ok(Math.abs(mesh.solid.centre[0] - centre) < 1e-4 && Math.abs(mesh.solid.centre[1]) < 1e-4 && Math.abs(mesh.solid.centre[2] - 5) < 1e-4, JSON.stringify([mesh.solid.centre, centre]));
		assert.ok(Math.abs(physics.massOf('plate')! / (volume * 1e-6) - 1) < 1e-5, `it weighs ${physics.massOf('plate')} kg, by hand ${volume * 1e-6}`);
		// Its drawing holds more than the solid by more than the kernel's measure is off: the test tells the two apart.
		const drawn = Math.abs(baseHalfWorldMassOfTriangles(mesh.positions, mesh.triangles).volume);
		assert.ok(drawn / volume - 1 > 1e-4, `its triangles hold ${drawn} mm³`);
		physics.dispose();
	});

	test('the mass of a shape by its formulas: a ball\'s 2/5 m r², a box\'s m (b² + c²) / 12, a cylinder\'s m r² / 2 about its axis and m (3 r² + h²) / 12 across, turned with the shape', () => {
		const ball = baseHalfWorldMassOfShape({ kind: 'ball', radius: 2 }, [1, 2, 3], [0, 0, 0, 1]);
		const ballVolume = 4 / 3 * Math.PI * 8;
		assert.ok(Math.abs(ball.volume - ballVolume) < 1e-12 && ball.centre.every((each, index) => each === [1, 2, 3][index]));
		assert.ok([0, 3, 5].every(index => Math.abs(ball.inertia[index] - 0.4 * ballVolume * 4) < 1e-12) && [1, 2, 4].every(index => ball.inertia[index] === 0), JSON.stringify(ball.inertia));

		const box = baseHalfWorldMassOfShape({ kind: 'box', half: [1, 2, 3] }, [0, 0, 0], [0, 0, 0, 1]);
		assert.ok(Math.abs(box.volume - 48) < 1e-12 && Math.abs(box.inertia[0] - 48 * (16 + 36) / 12) < 1e-9 && Math.abs(box.inertia[3] - 48 * (4 + 36) / 12) < 1e-9 && Math.abs(box.inertia[5] - 48 * (4 + 16) / 12) < 1e-9, JSON.stringify(box));

		// A cylinder along its own y, of half a height of 5 and a radius of 2, turned a quarter about x: its axis lies along z.
		const half = Math.SQRT1_2;
		const cylinder = baseHalfWorldMassOfShape({ kind: 'cylinder', half: 5, radius: 2 }, [0, 0, 0], [half, 0, 0, half]);
		const volume = Math.PI * 4 * 10, along = volume * 4 / 2, across = volume * (3 * 4 + 100) / 12;
		assert.ok(Math.abs(cylinder.volume - volume) < 1e-12);
		assert.ok(Math.abs(cylinder.inertia[0] - across) < 1e-9 && Math.abs(cylinder.inertia[3] - across) < 1e-9 && Math.abs(cylinder.inertia[5] - along) < 1e-9, JSON.stringify([cylinder.inertia, along, across]));
		assert.ok([1, 2, 4].every(index => Math.abs(cylinder.inertia[index]) < 1e-9), JSON.stringify(cylinder.inertia));
	});
});
