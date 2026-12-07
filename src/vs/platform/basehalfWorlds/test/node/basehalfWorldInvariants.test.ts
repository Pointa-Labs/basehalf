/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfWorldPhysics, baseHalfWorldSolverOptions } from '../../common/basehalfWorldPhysics.js';
import { BaseHalfPhysicsQuat, IBaseHalfPhysicsWorld, IBaseHalfWorldPhysicsEngine } from '../../common/basehalfWorldPhysicsEngine.js';
import { readBaseHalfWorld } from '../../common/basehalfWorldReader.js';
import { buildBaseHalfWorldMeshes } from '../../node/basehalfWorldGather.js';
import { loadBaseHalfWorldPhysics } from '../../node/basehalfWorldPhysicsLoader.js';

/**
 * What holds whatever the scene, and how fast the step's error falls
 * (docs/specs/world-physics.md, "The laws it keeps" and "The step's order",
 * D224; criteria 67 to 70). A law against its closed form shows one scene
 * right at one step. These show two things more: that the error of a law is
 * the step's, by the power the step's form gives it, so that a figure that
 * does not fall with the step is known for what it is; and that what no law
 * of one scene says, that nothing moves without a cause and no energy comes
 * from nowhere, holds in scenes that no closed form covers.
 */
suite('BaseHalf worlds: what holds in every scene, and how the step\'s error falls (D224)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(240000);

	let engine: IBaseHalfWorldPhysicsEngine;
	suiteSetup(async () => {
		engine = await loadBaseHalfWorldPhysics();
	});

	const g = 9.81;
	const UNTURNED: BaseHalfPhysicsQuat = [0, 0, 0, 1];
	/** A point turned by a unit quaternion, and by its inverse. */
	const rotate = (q: BaseHalfPhysicsQuat, v: readonly number[]): [number, number, number] => {
		const [x, y, z, w] = q;
		const tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]);
		return [v[0] + w * tx + (y * tz - z * ty), v[1] + w * ty + (z * tx - x * tz), v[2] + w * tz + (x * ty - y * tx)];
	};
	const unrotate = (q: BaseHalfPhysicsQuat, v: readonly number[]) => rotate([-q[0], -q[1], -q[2], q[3]], v);

	/** The solver's world as every run has it, in metres, but for its step. */
	const worldOf = (gravity: readonly [number, number, number], step: number): IBaseHalfPhysicsWorld => engine.world({ ...baseHalfWorldSolverOptions([gravity[0] * 1000, gravity[1] * 1000, gravity[2] * 1000], 0.02), step });
	/** A small ball of the solver, its middle and its centre at `at`. */
	const ballOf = (world: IBaseHalfPhysicsWorld, at: readonly [number, number, number], mass: number, inertia: readonly [number, number, number]) => world.body({
		kind: 'dynamic', ccd: false,
		shapes: [{ shape: { kind: 'ball', middle: at, radius: 0.01 }, friction: 0.5, bounce: 0 }],
		mass: { mass, centre: at, inertia, axes: UNTURNED }
	}).body;
	/** The steps the errors are held at: twice the world's millisecond, the millisecond, and half of it. */
	const STEPS = [0.002, 0.001, 0.0005];
	/** Half the step leaves a quarter of an error of the step's square: between these, with what the next power adds. */
	const assertSquare = (what: string, errors: readonly number[], mostAtAMillisecond: number) => {
		const falls = [Math.abs(errors[0] / errors[1]), Math.abs(errors[1] / errors[2])];
		assert.ok(falls.every(fall => fall > 3.5 && fall < 4.8), `${what}: off by ${errors.join(', ')} at steps of 2, 1, and 0.5 ms, falling by ${falls.join(' and ')}`);
		assert.ok(Math.abs(errors[1]) < mostAtAMillisecond, `${what}: off by ${errors[1]} at a millisecond`);
	};

	test('a pendulum\'s period and energy, a free top\'s turn and angular momentum, and a spring\'s period are off by the square of the step: half the step leaves a quarter', () => {
		// A ball of 100 g, 200 mm from a hinge, let go level: its period is 4 √(I / (m g L)) K(sin 45°), with K the complete elliptic
		// integral, by the mean of 1 and √(1 - k²) taken arithmetically and geometrically.
		const K = (k: number) => {
			let [a, b] = [1, Math.sqrt(1 - k * k)];
			for (let round = 0; round < 40; round++) {
				[a, b] = [(a + b) / 2, Math.sqrt(a * b)];
			}
			return Math.PI / (2 * a);
		};
		const m = 0.1, L = 0.2, own = 0.4 * m * 1e-4, about = m * L * L + own;
		const periodByHand = 4 * Math.sqrt(about / (m * L) / g) * K(Math.SQRT1_2);
		const periods: number[] = [], energies: number[] = [];
		for (const step of STEPS) {
			const world = worldOf([0, 0, -g], step);
			const body = ballOf(world, [L, 0, 0], m, [own, own, own]);
			world.joint({ kind: 'hinge', from: undefined, body, at: [0, 0, 0], axis: [0, 1, 0] });
			const passes: number[] = [];
			let before = L, worst = 0;
			for (let at = 1; at <= Math.round(8 / step); at++) {
				world.step();
				const centre = rotate(world.pose(body).turn, [L, 0, 0]), spin = world.velocity(body).angular[1];
				// Let go level and at rest, its energy is nothing: what it has is what it is off by.
				worst = Math.max(worst, Math.abs(0.5 * about * spin * spin + m * g * centre[2]));
				if (before > 0 && centre[0] <= 0) {
					passes.push((at - 1 + before / (before - centre[0])) * step);
				}
				before = centre[0];
			}
			world.dispose();
			periods.push((passes[passes.length - 1] - passes[0]) / (passes.length - 1) / periodByHand - 1);
			energies.push(worst / (m * g * L));
		}
		// Measured 4.9e-6, 1.27e-6, 3.2e-7 of the period and 1.4e-5, 3.1e-6, 7.2e-7 of m g L.
		assertSquare('the pendulum\'s period', periods, 2e-6);
		assertSquare('the pendulum\'s energy', energies, 5e-6);

		// A disc of 100 g, 50 mm in radius and 10 thick, with no gravity, turning at 30 rad/s about its axis and 10 across it: in
		// its own axes its turn rate goes round its axis at (I3 - I1) / I1 times its spin, and its angular momentum stands.
		const across = 0.1 * (3 * 0.05 ** 2 + 0.01 ** 2) / 12, along = 0.1 * 0.05 ** 2 / 2;
		const turns: number[] = [], momenta: number[] = [];
		for (const step of STEPS) {
			const world = worldOf([0, 0, 0], step);
			const body = ballOf(world, [0, 0, 0], 0.1, [across, across, along]);
			world.push(body, [0, 0, 0], undefined, [across * 10 / step, 0, along * 30 / step]);
			world.step();
			const own = () => unrotate(world.pose(body).turn, world.velocity(body).angular);
			const momentum = () => {
				const rate = own();
				return rotate(world.pose(body).turn, [across * rate[0], across * rate[1], along * rate[2]]);
			};
			const first = own(), held = momentum();
			let turned = 0, last = Math.atan2(first[1], first[0]);
			const steps = Math.round(2 / step);
			for (let at = 0; at < steps; at++) {
				world.step();
				const rate = own(), now = Math.atan2(rate[1], rate[0]);
				turned += now - last - 2 * Math.PI * Math.round((now - last) / (2 * Math.PI));
				last = now;
			}
			const kept = momentum();
			world.dispose();
			turns.push(turned / ((along - across) / across * first[2] * steps * step) - 1);
			momenta.push(Math.hypot(kept[0] - held[0], kept[1] - held[1], kept[2] - held[2]) / Math.hypot(...held));
		}
		// Measured 4.44e-6, 1.11e-6, 2.78e-7 of its turn and 2.3e-6, 5.8e-7, 1.4e-7 of its angular momentum over 2 s.
		assertSquare('the top\'s turn in its own axes', turns, 2e-6);
		assertSquare('the top\'s angular momentum', momenta, 1e-6);

		// 100 g on a slide, on a spring of 100 N/m let go 10 mm long: T = 2π √(m / k).
		const springs: number[] = [];
		for (const step of STEPS) {
			const world = worldOf([0, 0, 0], step);
			const body = ballOf(world, [0, 0, 0], 0.1, [1e-5, 1e-5, 1e-5]);
			world.joint({ kind: 'slide', from: undefined, body, at: [0, 0, 0], axis: [1, 0, 0] });
			world.spring({ from: undefined, body, fromAt: [-0.1, 0, 0], bodyAt: [0, 0, 0], rate: 100, length: 0.09, damping: 0 });
			const passes: number[] = [];
			let before = -1;
			for (let at = 1; at <= Math.round(4 / step); at++) {
				world.step();
				const out = world.pose(body).at[0] + 0.01;
				if (before > 0 && out <= 0) {
					passes.push((at - 1 + before / (before - out)) * step);
				}
				before = out;
			}
			world.dispose();
			springs.push((passes[passes.length - 1] - passes[0]) / (passes.length - 1) / (2 * Math.PI * Math.sqrt(0.1 / 100)) - 1);
		}
		// Measured -1.667e-4, -4.17e-5, -1.04e-5: a spring's force is the step's, and its error the square of ω times the step.
		assertSquare('the spring\'s period', springs, 6e-5);
	});

	test('a falling body is where g t² / 2 says at every step, and a rolling ball is off 5/7 g sin θ by half its contact\'s depth over its radius alone, the same at every step', () => {
		for (const step of STEPS) {
			const world = worldOf([0, 0, -g], step);
			const body = ballOf(world, [0, 0, 0], 0.1, [1e-5, 1e-5, 1e-5]);
			for (let at = 0; at < Math.round(1 / step); at++) {
				world.step();
			}
			const way = world.pose(body).at[2], speed = world.velocity(body).linear[2];
			world.dispose();
			// Measured within 2e-13 of each: a constant force is taken exactly, half before the move and half after it.
			assert.ok(Math.abs(way / (-g / 2) - 1) < 1e-12 && Math.abs(speed / -g - 1) < 1e-12, `at a step of ${step} s it fell ${way} m to ${speed} m/s`);
		}

		// A ball of 10 mm on a floor, gravity leant by 10 degrees: its way in 1 s against 5/7 g sin θ / 2. It rests a little in the
		// floor, as deep as its contact gives, and the two touch at the middle of where they overlap: it rolls on a radius less by
		// half its depth, and its way is short by 4/7 of that over its radius, whatever the step.
		const lean = 10 * Math.PI / 180, radius = 0.01, inertia = 0.4 * 0.1 * radius * radius;
		const offs: number[] = [], depths: number[] = [];
		for (const step of STEPS) {
			const world = worldOf([g * Math.sin(lean), 0, -g * Math.cos(lean)], step);
			world.body({ kind: 'fixed', shapes: [{ shape: { kind: 'box', middle: [0, 0, -0.01], half: [5, 1, 0.01], turn: UNTURNED }, friction: 0.5, bounce: 0 }] });
			const body = ballOf(world, [0, 0, radius], 0.1, [inertia, inertia, inertia]);
			for (let at = 0; at < Math.round(1 / step); at++) {
				world.step();
			}
			const pose = world.pose(body), centre = rotate(pose.turn, [0, 0, radius]).map((value, axis) => value + pose.at[axis]);
			world.dispose();
			offs.push(centre[0] / (5 / 7 * g * Math.sin(lean) / 2) - 1);
			depths.push(radius - centre[2]);
		}
		// Measured -3.84e-5 at each step, and 1.36 µm deep: by hand -3.88e-5.
		assert.ok(offs.every(off => Math.abs(off) < 5e-5) && Math.max(...offs) - Math.min(...offs) < 1e-6, `its way is off by ${offs.join(', ')}`);
		assert.ok(offs.every((off, index) => Math.abs(off / (-4 / 7 * depths[index] / 2 / radius) - 1) < 0.1), `off by ${offs.join(', ')} where it rests ${depths.join(', ')} m deep`);
	});

	test('a motor holds a mass to a place that moves with no lag, and where the place stops the mass passes it by v t e^(-ω t) of the step, nearer by the first power of the substep', () => {
		// 100 g on a slide, held to a place by a motor of 4e5 N/m damped critically, ω = 2000 rad/s, twice round in a step. The place
		// goes at 0.1 m/s for 50 ms and stops. While it goes, the place a motor holds to moves at the motor's speed through the step
		// (D224), and the mass is on it; a millisecond after it stops the mass is past it by v t e^(-ω t), 13.53 µm.
		const m = 0.1, k = 4e5, c = 2 * Math.sqrt(k * m), v = 0.1, byHand = v * 0.001 * Math.exp(-Math.sqrt(k / m) * 0.001);
		const past: number[] = [];
		for (const substeps of [4, 16, 64]) {
			const world = worldOf([0, 0, 0], 0.001);
			const body = ballOf(world, [0, 0, 0], m, [1e-5, 1e-5, 1e-5]);
			const joint = world.joint({ kind: 'slide', from: undefined, body, at: [0, 0, 0], axis: [1, 0, 0] });
			world.substeps(body, substeps);
			let lag = 0, over = 0;
			for (let step = 0; step < 100; step++) {
				const moving = step < 50;
				world.motor(joint, { position: moving ? v * step * 0.001 : v * 0.05, speed: moving ? v : 0, stiffness: k, damping: c, most: 1e9 });
				world.step();
				const at = world.pose(body).at[0];
				if (moving && step >= 20) {
					lag = Math.max(lag, Math.abs(v * (step + 1) * 0.001 - at));
				} else if (!moving) {
					over = Math.max(over, at - v * 0.05);
				}
			}
			world.dispose();
			assert.ok(lag < 1e-12, `at ${substeps} substeps it is ${lag} m off the place that moves`);
			past.push(over - byHand);
		}
		// Measured 16.67, 14.36, and 13.74 µm at 4, 16, and 64 substeps: 3.14, 0.83, and 0.21 µm past what it should be.
		assert.ok(past[0] > 0 && past[0] < 0.25 * byHand, `at four substeps it passes its stop by ${past[0] + byHand} m, by hand ${byHand}`);
		assert.ok(past[0] / past[1] > 3.3 && past[0] / past[1] < 4.6 && past[1] / past[2] > 3.3 && past[1] / past[2] < 4.6, `past by ${past.join(', ')} m more than by hand`);
	});

	// --- Scenes that nothing drives

	const floor = { name: 'floor', friction: 0.5, steps: [{ name: 'slab', do: 'box', from: [-3000, -3000, -10], to: [3000, 3000, 0] }] };
	const cube = (name: string, at: readonly number[], more: object = {}) => ({ name, moves: 'free', density: 1, friction: 0.5, at, ...more, steps: [{ name: 'cube', do: 'box', from: [-10, -10, 0], to: [10, 10, 20] }] });
	const rod = (name: string, from: number, turn: object) => ({ name, mass: 100, turn, steps: [{ name: 'bar', do: 'box', from: [from, -5, -5], to: [from + 200, 5, 5] }] });
	const sprung = (damping: number) => ({
		world: 1, gravity: [0, 0, 0], parameters: { x: { value: 10, range: [-40, 40] } },
		objects: [{ name: 'wall', steps: [{ name: 'wall', do: 'box', from: [-60, -20, -20], to: [-50, 20, 20] }] }, { name: 'carriage', mass: 100, at: ['x', 0, 0], steps: [{ name: 'block', do: 'box', from: [0, -10, -10], to: [20, 10, 10] }] }],
		springs: [{ objects: ['wall', 'carriage'], from: [-50, 0, 0], to: [10, 0, 0], rate: 0.04, length: 50, damping }]
	});
	const physicsOf = async (json: object, actuators: readonly { readonly name: string; readonly drives: readonly { readonly joint: string; readonly per: number }[]; readonly rotor: number }[] = []) => {
		const reading = readBaseHalfWorld(JSON.stringify(json));
		assert.deepStrictEqual(reading.errors, undefined);
		const { meshes } = await buildBaseHalfWorldMeshes(reading.world!, 'scene.world.json', async () => undefined, undefined);
		return new BaseHalfWorldPhysics({ world: reading.world!, meshes, actuators, engine });
	};

	test('in scenes that nothing drives, what moves never holds more energy than at its start, and what comes to rest is at rest', async () => {
		// Each scene: its world, its steps, the most its energy may stand above its start as a share of the most kinetic energy it
		// reaches, and whether it ends at rest. Its energy is its bodies' motion, their height, and its springs'; what a contact
		// holds as it gives is not in it, so the energy may fall and come back, by less than a hundredth of that kinetic energy.
		const scenes: readonly (readonly [string, object, number, number, boolean])[] = [
			['a box dropped askew that bounces', { world: 1, objects: [{ ...floor, bounce: 0.5 }, cube('box', [0, 0, 100], { bounce: 0.5, rotate: [10, 20, 0] })] }, 3000, 1e-6, true],
			['a ball down a ramp of 10 degrees onto a floor', {
				world: 1, objects: [floor,
					{ name: 'ramp', friction: 0.5, rotate: [0, 10, 0], steps: [{ name: 'slab', do: 'box', from: [-300, -50, -10], to: [0, 50, 0] }] },
					{ name: 'ball', moves: 'free', density: 1, friction: 0.5, rotate: [0, 10, 0], steps: [{ name: 'ball', do: 'sphere', center: [-250, 0, 10], radius: 10 }] }]
			}, 3000, 1e-6, false],
			['a cylinder down half a degree', {
				world: 1, objects: [
					{ name: 'ramp', friction: 0.5, rotate: [0, 0.5, 0], steps: [{ name: 'slab', do: 'box', from: [-2000, -100, -10], to: [2000, 100, 0] }] },
					{ name: 'roll', moves: 'free', density: 1, friction: 0.5, rotate: [0, 0.5, 0], steps: [{ name: 'disc', do: 'cylinder', from: [0, -15, 20], to: [0, 15, 20], radius: 20 }] }]
			}, 3000, 1e-6, false],
			['a block that slides down 30 degrees', {
				world: 1, objects: [
					{ name: 'ramp', friction: 0.4, rotate: [0, 30, 0], steps: [{ name: 'slab', do: 'box', from: [-2000, -100, -10], to: [2000, 100, 0] }] },
					{ name: 'block', moves: 'free', density: 1, friction: 0.4, rotate: [0, 30, 0], steps: [{ name: 'cube', do: 'box', from: [-10, -10, 0], to: [10, 10, 20] }] }]
			}, 1000, 1e-6, false],
			['a tower of five that falls over', { world: 1, objects: [floor, ...[0, 1, 2, 3, 4].map(index => cube(`c${index}`, [8 * index, 0, 20.5 * index]))] }, 3000, 1e-6, true],
			['a pile of twelve dropped', { world: 1, objects: [floor, ...[...Array(12).keys()].map(index => cube(`p${index}`, [(index % 3) * 14 - 14, (index % 2) * 9, 30 + index * 26], { rotate: [index * 17, index * 31, index * 7] }))] }, 3000, 1e-6, true],
			['a double pendulum', {
				world: 1, parameters: { upper: { value: 0, range: [-400, 400] }, lower: { value: 0, range: [-400, 400] } },
				objects: [{ name: 'post', steps: [{ name: 'foot', do: 'box', from: [-50, -50, -500], to: [50, 50, -490] }] }, rod('upper', 0, { around: 'y', at: [0, 0, 0], angle: 'upper' }), rod('lower', 200, [{ around: 'y', at: [200, 0, 0], angle: 'lower' }, { around: 'y', at: [0, 0, 0], angle: 'upper' }])]
			}, 5000, 1e-6, false],
			// A spring's energy swings about its own by the square of ω times the step, 1e-4 of it here.
			['a mass on a spring', sprung(0), 3000, 2e-4, false],
			['a mass on a damped spring', sprung(0.0004), 3000, 1e-6, false]
		];
		for (const [name, json, steps, above, rests] of scenes) {
			const physics = await physicsOf(json);
			const total = () => {
				const { kinetic, potential } = physics.energy();
				return kinetic + potential;
			};
			const start = total();
			let low = start, most = 0, over = 0, climb = 0;
			for (let step = 0; step < steps; step++) {
				physics.step();
				const now = total();
				over = Math.max(over, now - start);
				climb = Math.max(climb, now - low);
				low = Math.min(low, now);
				most = Math.max(most, physics.energy().kinetic);
			}
			const end = physics.energy().kinetic;
			const outside = physics.workDoneFromOutside;
			physics.dispose();
			assert.strictEqual(outside, 0, name);
			assert.ok(most > 0 && over <= above * most, `${name}: its energy stood ${over} J above its start, where it moved with ${most} J at the most`);
			// Measured at the most 0.0044 of it, the pile's, as its boxes land on each other.
			assert.ok(climb <= 0.01 * most, `${name}: its energy came back by ${climb} J, where it moved with ${most} J at the most`);
			assert.ok(!rests || end < 1e-20, `${name}: it ends moving with ${end} J`);
		}
	});

	test('balls and boxes that meet off their middles with no gravity keep their momentum to the last figure, and their angular momentum within a hundredth', () => {
		// Six bodies of 50 to 150 g thrown at a point between them, each spun: their momentum, and their angular momentum about
		// the origin, each body's own and its momentum's at its distance. Measured over 2 s, in which they meet in 15 steps: the
		// momentum within 6e-17 N·s of 0.081, the angular momentum within 0.5% of its 0.0037 kg·m²/s.
		const world = worldOf([0, 0, 0], 0.001);
		const bodies: { readonly body: number; readonly mass: number; readonly inertia: readonly [number, number, number]; readonly at: readonly [number, number, number] }[] = [];
		for (let index = 0; index < 6; index++) {
			const at: [number, number, number] = [0.06 * Math.cos(index * Math.PI / 3), 0.06 * Math.sin(index * Math.PI / 3), 0.01 * (index % 3 - 1)];
			const mass = 0.05 + 0.02 * index, half: [number, number, number] = [0.01 + 0.002 * index, 0.012, 0.008 + 0.001 * index];
			const round = 0.4 * mass * 0.012 ** 2;
			const inertia: [number, number, number] = index % 2 ? [mass * (half[1] ** 2 + half[2] ** 2) / 3, mass * (half[0] ** 2 + half[2] ** 2) / 3, mass * (half[0] ** 2 + half[1] ** 2) / 3] : [round, round, round];
			const body = world.body({
				kind: 'dynamic', ccd: false,
				shapes: [{ shape: index % 2 ? { kind: 'box', middle: at, half, turn: UNTURNED } : { kind: 'ball', middle: at, radius: 0.012 }, friction: 0.5, bounce: 0.5 }],
				mass: { mass, centre: at, inertia, axes: UNTURNED }
			}).body;
			bodies.push({ body, mass, inertia, at });
			const speed = [-at[0] * 8 + 0.1 * (index - 2.5), -at[1] * 8, -at[2] * 3];
			world.push(body, [mass * speed[0] / 0.001, mass * speed[1] / 0.001, mass * speed[2] / 0.001], undefined, [inertia[0] * (index - 2) * 3 / 0.001, inertia[1] * 2 / 0.001, inertia[2] * (3 - index) / 0.001]);
		}
		const sums = () => {
			const momentum = [0, 0, 0], angular = [0, 0, 0];
			let energy = 0;
			for (const { body, mass, inertia, at } of bodies) {
				const pose = world.pose(body), velocity = world.velocity(body);
				const centre = rotate(pose.turn, at).map((value, axis) => value + pose.at[axis]);
				const own = unrotate(pose.turn, velocity.angular), spin = rotate(pose.turn, [inertia[0] * own[0], inertia[1] * own[1], inertia[2] * own[2]]);
				for (let axis = 0; axis < 3; axis++) {
					const next = (axis + 1) % 3, last = (axis + 2) % 3;
					momentum[axis] += mass * velocity.linear[axis];
					angular[axis] += mass * (centre[next] * velocity.linear[last] - centre[last] * velocity.linear[next]) + spin[axis];
				}
				energy += 0.5 * mass * (velocity.linear[0] ** 2 + velocity.linear[1] ** 2 + velocity.linear[2] ** 2) + 0.5 * (inertia[0] * own[0] ** 2 + inertia[1] * own[1] ** 2 + inertia[2] * own[2] ** 2);
			}
			return { momentum, angular, energy };
		};
		world.step();
		const start = sums();
		let offMomentum = 0, offAngular = 0, mostEnergy = 0, met = 0;
		for (let step = 0; step < 2000; step++) {
			world.step();
			const now = sums();
			offMomentum = Math.max(offMomentum, Math.hypot(...now.momentum.map((value, axis) => value - start.momentum[axis])));
			offAngular = Math.max(offAngular, Math.hypot(...now.angular.map((value, axis) => value - start.angular[axis])));
			mostEnergy = Math.max(mostEnergy, now.energy);
			met += world.contacts().length > 0 ? 1 : 0;
		}
		world.dispose();
		assert.ok(met >= 10, `they met in ${met} steps`);
		assert.ok(offMomentum < 1e-12 * Math.hypot(...start.momentum), `their momentum changed by ${offMomentum} of ${Math.hypot(...start.momentum)} N·s`);
		// An impact's force reaches its two bodies at two points, apart by what the two moved against each other since the
		// contact was found: what it turns the two by does not cancel (docs/specs/world-physics.md, "Limits").
		assert.ok(offAngular < 0.01 * Math.hypot(...start.angular), `their angular momentum changed by ${offAngular} of ${Math.hypot(...start.angular)}`);
		assert.ok(mostEnergy <= start.energy * (1 + 1e-5), `their energy rose from ${start.energy} to ${mostEnergy} J`);
	});

	test('a parcel that a belt presses on a stop is pressed with μ m g while the belt slides beneath it, and stays pressed after the belt stands', async () => {
		// A parcel of 100 g on a belt of friction 0.5, against a stop smooth to it: the stop holds the belt's drag, 0.5 × 0.1 × 9.81 =
		// 0.4905 N. The belt runs to the end of its 300 mm and stands there. With friction solved only in the pass without the
		// push to place, the press fell from 0.394 to 0.20 N once the belt stood (D224).
		const physics = await physicsOf({
			world: 1, parameters: { belt: { value: 0, range: [0, 300] } },
			objects: [
				{ name: 'belt', friction: 0.5, surface: { joint: 'belt', along: [1, 0, 0] }, steps: [{ name: 'top', do: 'box', from: [0, -30, -8], to: [400, 30, 0] }] },
				{ name: 'stop', steps: [{ name: 'plate', do: 'box', from: [200, -40, 1], to: [210, 40, 40] }] },
				{ name: 'parcel', moves: 'free', mass: 100, friction: 0.5, at: [100, 0, 0], steps: [{ name: 'cube', do: 'box', from: [-15, -15, 0], to: [15, 15, 30] }] }
			],
			pairs: [{ objects: ['parcel', 'stop'], friction: 0 }]
		}, [{ name: 'motor', drives: [{ joint: 'belt', per: 40 }], rotor: 1e-5 }]);
		const press = () => physics.touches().filter(touch => (touch.a === 'stop' && touch.b === 'parcel') || (touch.a === 'parcel' && touch.b === 'stop')).reduce((sum, touch) => sum + touch.force, 0);
		const byHand = 0.5 * 0.1 * g;
		const pressed = new Map<number, number>();
		for (let step = 1; step <= 3000; step++) {
			physics.torque(0, 0.01);
			physics.step();
			if (step === 250 || step === 300 || step === 500 || step === 3000) {
				pressed.set(step, press());
			}
			if (step === 300) {
				assert.ok(physics.value('belt') < 300 && physics.speed('belt') > 100, `the belt at ${physics.value('belt')} mm`);
			}
		}
		const belt = [physics.value('belt'), physics.speed('belt')];
		physics.dispose();
		// Measured 0.49052 and 0.49050 N sliding; 0.45192 N half a second in and 0.45208 N at 3 s, the belt at its end.
		assert.ok(Math.abs(pressed.get(250)! / byHand - 1) < 0.001 && Math.abs(pressed.get(300)! / byHand - 1) < 0.001, JSON.stringify([...pressed]));
		assert.ok(Math.abs(belt[0] - 300) < 0.001 && Math.abs(belt[1]) < 1e-6, JSON.stringify(belt));
		assert.ok(pressed.get(3000)! > 0.9 * byHand && pressed.get(3000)! <= 1.001 * byHand, JSON.stringify([...pressed]));
		assert.ok(Math.abs(pressed.get(3000)! / pressed.get(500)! - 1) < 0.001, JSON.stringify([...pressed]));
	});
});
