/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BASEHALF_WORLD_HAND_FORCE } from '../../common/basehalfWorldHand.js';
import { BaseHalfWorldPhysics } from '../../common/basehalfWorldPhysics.js';
import { IBaseHalfWorldPhysicsEngine } from '../../common/basehalfWorldPhysicsEngine.js';
import { readBaseHalfWorld } from '../../common/basehalfWorldReader.js';
import { buildBaseHalfWorldMeshes } from '../../node/basehalfWorldGather.js';
import { loadBaseHalfWorldPhysics } from '../../node/basehalfWorldPhysicsLoader.js';

/**
 * A person's hand pulls a body that one joint holds to what stands
 * (docs/specs/world-running.md, "A run in the world view", D217; criterion
 * 70): the hand's spring is on what the joint moves, its actuator's rotor
 * with it, so a carriage on a geared motor comes to the hand and stops there,
 * and does not swing about it as a body of its own few grams would.
 */
suite('BaseHalf worlds: a hand pulls a body on a joint that an actuator drives (D217)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let engine: IBaseHalfWorldPhysicsEngine;
	suiteSetup(async () => {
		engine = await loadBaseHalfWorldPhysics();
	});

	/**
	 * A carriage of 25 g on a slide of 300 mm along x, and an arm of 50 mm on
	 * a hinge along y. The actuator of each turns once for 40 mm, or for a
	 * turn of the arm, and its rotor is 5.5e-4 kg·m^2 at its shaft: 13.6 kg
	 * at the slide, a small geared motor's.
	 */
	const physicsOf = async () => {
		const reading = readBaseHalfWorld(JSON.stringify({
			world: 1,
			parameters: { travel: { value: 0, range: [0, 300] }, swing: { value: 0, range: [-170, 170] } },
			objects: [
				{ name: 'rail', steps: [{ name: 'bar', do: 'box', from: [-10, -5, -10], to: [340, 5, -2] }] },
				{ name: 'carriage', density: 1, at: ['travel', 0, 0], steps: [{ name: 'block', do: 'box', from: [0, -15, 0], to: [30, 15, 28] }] },
				{ name: 'arm', density: 1, turn: { around: 'y', at: [0, 100, 50], angle: 'swing' }, steps: [{ name: 'bar', do: 'box', from: [0, 95, 48], to: [50, 105, 52] }] }
			]
		}));
		assert.deepStrictEqual(reading.errors, undefined);
		const { meshes } = await buildBaseHalfWorldMeshes(reading.world!, 'pull.world.json', async () => undefined, undefined);
		return new BaseHalfWorldPhysics({ world: reading.world!, meshes, actuators: [{ name: 'M1', drives: [{ joint: 'travel', per: 40 }], rotor: 5.5e-4 }, { name: 'M2', drives: [{ joint: 'swing', per: 360 }], rotor: 5.5e-4 }], engine });
	};

	test('a carriage whose motor\'s rotor is 13.6 kg at its slide comes the 100 mm to the hand within half a second, passes it by less than a millimetre, and stays; the hand\'s force is along the slide alone', async () => {
		const physics = await physicsOf();
		const point: [number, number, number] = [15, 0, 28];
		let furthest = 0, across = 0, most = 0;
		const travel: number[] = [];
		for (let step = 0; step < 1500; step++) {
			// The place is 100 mm on, 30 mm to the side, and 40 mm up: the slide lets the point go along x only.
			const force = physics.pullObject('carriage', point, [115, 30, 68], BASEHALF_WORLD_HAND_FORCE)!;
			across = Math.max(across, Math.abs(force[1]), Math.abs(force[2]));
			most = Math.max(most, Math.hypot(...force));
			physics.step();
			furthest = Math.max(furthest, physics.value('travel'));
			travel.push(physics.value('travel'));
		}
		assert.ok(furthest < 101 && Math.abs(travel[499] - 100) < 1 && Math.abs(travel[1499] - 100) < 0.5, JSON.stringify([furthest, travel[499], travel[1499]]));
		assert.ok(across < 1e-9 && most <= BASEHALF_WORLD_HAND_FORCE + 1e-9 && most > 39, JSON.stringify([across, most]));
		physics.dispose();
	});

	test('an arm on a hinge with the same rotor turns to where the hand pulls its end, a quarter of a turn up, without passing it by a degree', async () => {
		const physics = await physicsOf();
		const end: [number, number, number] = [50, 100, 50];
		let furthest = 0;
		const swing: number[] = [];
		for (let step = 0; step < 3000; step++) {
			// The end of the arm 45 degrees up about y: x and z of the end turned.
			physics.pullObject('arm', end, [50 * Math.SQRT1_2, 100, 50 + 50 * Math.SQRT1_2], BASEHALF_WORLD_HAND_FORCE);
			physics.step();
			swing.push(physics.value('swing'));
			furthest = Math.max(furthest, Math.abs(physics.value('swing')));
		}
		assert.ok(furthest < 46 && Math.abs(Math.abs(swing[2999]) - 45) < 0.5, JSON.stringify([furthest, swing[999], swing[2999]]));
		physics.dispose();
	});

	test('the arm of a pan and tilt, each joint with that rotor, pulled by its end to a place that both must turn for, comes within a millimetre in a second and a half and does not swing about it', async () => {
		const reading = readBaseHalfWorld(JSON.stringify({
			world: 1,
			parameters: { pan: { value: 0, range: [-170, 170] }, tilt: { value: 0, range: [-80, 80] } },
			objects: [
				{ name: 'foot', steps: [{ name: 'plate', do: 'box', from: [-30, -30, -10], to: [30, 30, -2] }] },
				{ name: 'head', density: 1, turn: { around: 'z', at: [0, 0, 0], angle: 'pan' }, steps: [{ name: 'post', do: 'box', from: [-8, -8, 0], to: [8, 8, 36] }] },
				{ name: 'arm', density: 1, turn: [{ around: 'y', at: [0, 0, 40], angle: 'tilt' }, { around: 'z', at: [0, 0, 0], angle: 'pan' }], steps: [{ name: 'bar', do: 'box', from: [0, -5, 38], to: [60, 5, 42] }] }
			]
		}));
		assert.deepStrictEqual(reading.errors, undefined);
		const { meshes } = await buildBaseHalfWorldMeshes(reading.world!, 'pull.world.json', async () => undefined, undefined);
		const physics = new BaseHalfWorldPhysics({ world: reading.world!, meshes, actuators: [{ name: 'M1', drives: [{ joint: 'pan', per: 360 }], rotor: 5.5e-4 }, { name: 'M2', drives: [{ joint: 'tilt', per: 360 }], rotor: 5.5e-4 }], engine });
		// The end of the arm with the tilt 30 degrees up and the pan 40 degrees round.
		const end: [number, number, number] = [60, 0, 40];
		const reach = 60 * Math.cos(Math.PI / 6);
		const place: [number, number, number] = [reach * Math.cos(40 * Math.PI / 180), reach * Math.sin(40 * Math.PI / 180), 70];
		const apart: number[] = [];
		for (let step = 0; step < 3000; step++) {
			physics.pullObject('arm', end, place, BASEHALF_WORLD_HAND_FORCE);
			physics.step();
			const at = physics.pointOf('arm', end);
			apart.push(Math.hypot(at[0] - place[0], at[1] - place[1], at[2] - place[2]));
		}
		const there = apart.findIndex(each => each < 1);
		assert.ok(there >= 0 && there < 1500 && Math.max(...apart.slice(there)) < 2 && apart[2999] < 0.5, JSON.stringify([there, Math.max(...apart.slice(Math.max(there, 0))), apart[2999], Math.abs(physics.value('pan')), Math.abs(physics.value('tilt'))]));
		physics.dispose();
	});

	test('a cart of half a kilogram taken by a wheel of 10 g and lifted hangs from the hand within a millimetre and a half of its place: the hand has the whole cart, not the wheel alone', async () => {
		const reading = readBaseHalfWorld(JSON.stringify({
			world: 1,
			parameters: { left: { value: 0, friction: 0.001 }, right: { value: 0, friction: 0.001 } },
			objects: [
				{ name: 'chassis', moves: 'free', mass: 500, steps: [{ name: 'body', do: 'box', from: [-40, -25, 0], to: [40, 25, 16] }] },
				{ name: 'wheelL', on: 'chassis', mass: 10, turn: { around: 'y', at: [0, 0, 8], angle: 'left' }, steps: [{ name: 'tyre', do: 'cylinder', from: [0, 26, 8], to: [0, 34, 8], radius: 12 }] },
				{ name: 'wheelR', on: 'chassis', mass: 10, turn: { around: 'y', at: [0, 0, 8], angle: 'right' }, steps: [{ name: 'tyre', do: 'cylinder', from: [0, -34, 8], to: [0, -26, 8], radius: 12 }] }
			]
		}));
		assert.deepStrictEqual(reading.errors, undefined);
		const { meshes } = await buildBaseHalfWorldMeshes(reading.world!, 'pull.world.json', async () => undefined, undefined);
		const physics = new BaseHalfWorldPhysics({ world: reading.world!, meshes, actuators: [], engine });
		// The middle of the left wheel's outer face, and a place 20 mm above it.
		const hub: [number, number, number] = [0, 34, 8], place: [number, number, number] = [0, 34, 28];
		const apart: number[] = [];
		let most = 0;
		for (let step = 0; step < 3000; step++) {
			const force = physics.pullObject('wheelL', hub, place, BASEHALF_WORLD_HAND_FORCE)!;
			most = Math.max(most, Math.hypot(...force));
			physics.step();
			const at = physics.pointOf('wheelL', hub);
			apart.push(Math.hypot(at[0] - place[0], at[1] - place[1], at[2] - place[2]));
		}
		const held = apart.slice(1000);
		const mean = held.reduce((sum, each) => sum + each, 0) / held.length;
		assert.ok(Math.max(...held) < 3 && mean < 1.5 && most < BASEHALF_WORLD_HAND_FORCE + 1e-9, JSON.stringify([Math.max(...held), mean, most, Math.max(...apart)]));
		physics.dispose();
	});

	test('the hand\'s spring is on what the whole mechanism weighs at the point as it stands: the end of two links, in a line or bent, taken 5 mm aside, gains in a step the speed that a spring of 20 Hz gives it, 79 mm/s, within a tenth', async () => {
		for (const elbow of [0, 90, 150]) {
			const reading = readBaseHalfWorld(JSON.stringify({
				world: 1,
				parameters: { shoulder: { value: 0, range: [-170, 170], friction: 0 }, elbow: { value: elbow, range: [-170, 170], friction: 0 } },
				objects: [
					{ name: 'foot', steps: [{ name: 'plate', do: 'box', from: [-40, -40, -20], to: [-20, -20, -10] }] },
					{ name: 'upper', density: 1, turn: { around: 'z', at: [0, 0, 0], angle: 'shoulder' }, steps: [{ name: 'bar', do: 'box', from: [0, -5, -2], to: [60, 5, 2] }] },
					{ name: 'fore', density: 1, turn: [{ around: 'z', at: [60, 0, 0], angle: 'elbow' }, { around: 'z', at: [0, 0, 0], angle: 'shoulder' }], steps: [{ name: 'bar', do: 'box', from: [60, -4, 2], to: [120, 4, 6] }] }
				]
			}));
			assert.deepStrictEqual(reading.errors, undefined);
			const { meshes } = await buildBaseHalfWorldMeshes(reading.world!, 'pull.world.json', async () => undefined, undefined);
			const physics = new BaseHalfWorldPhysics({ world: reading.world!, meshes, actuators: [], engine });
			// The end of the second link as the file has it, and where it stands at the start with its elbow bent: a hand takes a point of the world as it stood at the start.
			const end: [number, number, number] = [120, 0, 4];
			const start = physics.pointOf('fore', end);
			// Aside: across the line from the shoulder to the end, in the plane the links turn in.
			const reach = Math.hypot(start[0], start[1]);
			const aside: [number, number, number] = [-start[1] / reach, start[0] / reach, 0];
			physics.pullObject('fore', start, [start[0] + 5 * aside[0], start[1] + 5 * aside[1], start[2]], BASEHALF_WORLD_HAND_FORCE);
			physics.step();
			const first = physics.pointOf('fore', end);
			physics.step();
			const second = physics.pointOf('fore', end);
			const speed = [(second[0] - first[0]) / 0.001, (second[1] - first[1]) / 0.001, (second[2] - first[2]) / 0.001];
			const along = speed[0] * aside[0] + speed[1] * aside[1], across = speed[1] * aside[0] - speed[0] * aside[1];
			const wanted = (2 * Math.PI * 20) ** 2 * 5 * 0.001;
			assert.ok(Math.abs(along - wanted) < 0.1 * wanted && Math.abs(across) < 0.1 * wanted, JSON.stringify([elbow, along, across, wanted]));
			physics.dispose();
		}
	});
});
