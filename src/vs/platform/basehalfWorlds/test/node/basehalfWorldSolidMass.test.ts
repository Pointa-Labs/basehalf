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
 * (docs/specs/world-physics.md, "Mass", D220, D224; criteria 59, 60, and
 * 65): a ball's, a box's, and a cylinder's by their formulas, any other
 * solid's volume and centre as the kernel measures them and its inertia
 * from its triangles and what lies between them and its faces. The
 * triangles a solid is drawn by are flats inside its curves: they hold less
 * than the solid, and put its centre aside.
 */
suite('BaseHalf worlds: a body weighs by its solid, not by its drawing (D220, D224)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let engine: IBaseHalfWorldPhysicsEngine;
	suiteSetup(async () => {
		engine = await loadBaseHalfWorldPhysics();
	});

	const physicsOf = async (objects: object[], parameters?: object) => {
		const reading = readBaseHalfWorld(JSON.stringify({ world: 1, ...parameters ? { parameters } : {}, objects }));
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

	test('a tube and a plate with a round hole off its middle have their solids\' inertia by formula within a millionth and half a ball within a ten-thousandth, where their triangles\' is off by a thousandth and more (D224)', async () => {
		const { meshes } = await physicsOf([
			{ name: 'tube', moves: 'free', density: 1, steps: [{ name: 'rod', do: 'cylinder', from: [0, 0, 0], to: [0, 0, 10], radius: 12 }, { name: 'bore', do: 'cylinder', mode: 'cut', from: [0, 0, -1], to: [0, 0, 11], radius: 6 }] },
			{ name: 'plate', moves: 'free', density: 1, at: [100, 0, 0], steps: [{ name: 'slab', do: 'box', from: [-20, -20, 0], to: [20, 20, 10] }, { name: 'hole', do: 'cylinder', mode: 'cut', from: [10, 0, -5], to: [10, 0, 15], radius: 5 }] },
			{ name: 'angle', moves: 'free', density: 1, at: [200, 0, 0], steps: [{ name: 'slab', do: 'box', from: [0, 0, 0], to: [30, 30, 10] }, { name: 'notch', do: 'box', mode: 'cut', from: [10, 10, -1], to: [31, 31, 11] }] },
			{ name: 'dome', moves: 'free', density: 1, at: [300, 0, 0], steps: [{ name: 'ball', do: 'sphere', center: [0, 0, 0], radius: 10 }, { name: 'under', do: 'box', mode: 'cut', from: [-11, -11, -11], to: [11, 11, 0] }] }
		]);
		const off = (name: string, byHand: readonly number[]) => {
			const inertia = meshes.get(name)!.solid!.inertia!;
			return Math.max(...[0, 3, 5].map((at, index) => Math.abs(inertia[at] / byHand[index] - 1)), ...[1, 2, 4].map(at => Math.abs(inertia[at]) / byHand[0]));
		};
		// A tube of radii 12 and 6 and a height of 10: V (R² + r²) / 2 about its axis, V (3 (R² + r²) + h²) / 12 across.
		const tube = Math.PI * (144 - 36) * 10;
		const tubeByHand = [tube * (3 * 180 + 100) / 12, tube * (3 * 180 + 100) / 12, tube * 180 / 2];
		assert.ok(off('tube', tubeByHand) < 1e-6, `the tube's inertia is off by ${off('tube', tubeByHand)}`);
		// Its triangles alone, within 0.05 mm of it, are off by 0.2%: the test tells the two apart.
		const drawn = baseHalfWorldMassOfTriangles(meshes.get('tube')!.positions, meshes.get('tube')!.triangles).inertia;
		assert.ok(Math.abs(drawn[5] / tubeByHand[2] - 1) > 1e-3, `its triangles' inertia about its axis is ${drawn[5]}, by hand ${tubeByHand[2]}`);
		// The plate of 40 by 40 by 10 less its hole of 5 mm radius at 10 mm from its middle, about the centre of what is left: each
		// about its own middle, and its volume at its distance from that centre.
		const slab = 16000, hole = 250 * Math.PI, centre = -10 * hole / (slab - hole);
		const across = slab * centre * centre - hole * (10 - centre) ** 2;
		const plateByHand = [slab * 1700 / 12 - hole * 175 / 12, slab * 1700 / 12 - hole * 175 / 12 + across, slab * 3200 / 12 - hole * 25 / 2 + across];
		assert.ok(off('plate', plateByHand) < 1e-6, `the plate's inertia is off by ${off('plate', plateByHand)}`);
		// A solid of flats alone is its triangles: an angle of 30 by 30 by 10 with arms 10 wide, a slab of 30 by 10 and one of
		// 10 by 20 beside it, about the centre of the two.
		const [a, b] = [3000, 2000], [ax, ay, bx, by] = [15, 5, 5, 20];
		const [cx, cy] = [(a * ax + b * bx) / (a + b), (a * ay + b * by) / (a + b)];
		const angleByHand = [
			a * (100 + 100) / 12 + a * (ay - cy) ** 2 + b * (400 + 100) / 12 + b * (by - cy) ** 2,
			a * (900 + 100) / 12 + a * (ax - cx) ** 2 + b * (100 + 100) / 12 + b * (bx - cx) ** 2,
			a * (900 + 100) / 12 + a * ((ax - cx) ** 2 + (ay - cy) ** 2) + b * (100 + 400) / 12 + b * ((bx - cx) ** 2 + (by - cy) ** 2)
		];
		const angle = meshes.get('angle')!.solid!.inertia!;
		assert.ok([0, 3, 5].every((at, index) => Math.abs(angle[at] / angleByHand[index] - 1) < 1e-6), JSON.stringify([angle, angleByHand]));
		assert.ok(Math.abs(angle[1] / -(a * (ax - cx) * (ay - cy) + b * (bx - cx) * (by - cy)) - 1) < 1e-6, JSON.stringify(angle));
		// Half a ball of 10 mm, a face that curves both ways: 2/5 V r² about its axis, 83/320 V r² across at its centre, which
		// is 3/8 r above its flat. Its triangles alone are off by 0.8%.
		const dome = 2 / 3 * Math.PI * 1000;
		const domeByHand = [dome * 100 * 83 / 320, dome * 100 * 83 / 320, dome * 100 * 2 / 5];
		assert.ok(Math.abs(meshes.get('dome')!.solid!.centre[2] - 3.75) < 1e-4, JSON.stringify(meshes.get('dome')!.solid!.centre));
		assert.ok(off('dome', domeByHand) < 1e-4, `the dome's inertia is off by ${off('dome', domeByHand)}`);
		const domeDrawn = baseHalfWorldMassOfTriangles(meshes.get('dome')!.positions, meshes.get('dome')!.triangles).inertia;
		assert.ok(Math.abs(domeDrawn[5] / domeByHand[2] - 1) > 3e-3, `its triangles' inertia about its axis is ${domeDrawn[5]}, by hand ${domeByHand[2]}`);
	});

	test('a tube hung by its rim swings with 2π √((R² + r²) / 2 + R²) / (g R)), within a ten-thousandth: with its triangles\' inertia it was five ten-thousandths slow (D224)', async () => {
		// The tube of radii 12 and 6, its axis along y, on a hinge along y through the top of its rim, let go 1 degree aside.
		const { physics } = await physicsOf([
			{ name: 'post', steps: [{ name: 'p', do: 'box', from: [-5, 20, 0], to: [5, 30, 10] }] },
			{ name: 'tube', density: 2.7, turn: { around: 'y', at: [0, 0, 12], angle: 'swing' }, steps: [{ name: 'rod', do: 'cylinder', from: [0, -5, 0], to: [0, 5, 0], radius: 12 }, { name: 'bore', do: 'cylinder', mode: 'cut', from: [0, -6, 0], to: [0, 6, 0], radius: 6 }] }
		], { swing: { value: 1, range: [-90, 90] } });
		// The times at which it passes its lowest going one way, between the steps on a line.
		const passes: number[] = [];
		let before = physics.value('swing');
		for (let step = 1; step <= 3000; step++) {
			physics.step();
			const now = physics.value('swing');
			if (before > 0 && now <= 0) {
				passes.push((step - 1 + before / (before - now)) * 0.001);
			}
			before = now;
		}
		physics.dispose();
		const period = (passes[passes.length - 1] - passes[0]) / (passes.length - 1);
		// Small swings of a degree are slower than the smallest by θ² / 16, two in a hundred thousand.
		const byHand = 2 * Math.PI * Math.sqrt(((144 + 36) / 2 + 144) / (9810 * 12)) * (1 + (Math.PI / 180) ** 2 / 16);
		assert.ok(passes.length >= 10 && Math.abs(period / byHand - 1) < 1e-4, `it swings in ${period} s, by hand ${byHand}, over ${passes.length} passes`);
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
