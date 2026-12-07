/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from '../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfWorldRunReport } from '../../../basehalfBoards/common/basehalfWorldRun.js';
import { BASEHALF_WORLD_GRAVITY, BaseHalfWorldPhysics, IBaseHalfWorldPhysicsActuator, IBaseHalfWorldPhysicsMesh, baseHalfWorldSolverOptions } from '../../common/basehalfWorldPhysics.js';
import { BaseHalfPhysicsQuat, BaseHalfPhysicsVec3, IBaseHalfWorldPhysicsEngine } from '../../common/basehalfWorldPhysicsEngine.js';
import { readBaseHalfWorld } from '../../common/basehalfWorldReader.js';
import { runBaseHalfWorldCommand } from '../../node/basehalfWorldCommand.js';
import { loadBaseHalfWorldPhysics } from '../../node/basehalfWorldPhysicsLoader.js';

/**
 * The mechanical laws the physics keeps (docs/specs/world-physics.md, "The
 * laws it keeps", D197), each by its closed-form scene, worked by hand here,
 * with its tolerance: Newton and Euler for free bodies and a gyroscope,
 * rolling, Coulomb's two coefficients, a chain's energy and joints that do
 * not drift, a four-bar linkage, and a spring by Hooke. The scenes that need
 * a body set going (a push of one step, as a blow) are built on the solver;
 * the others are world files run through the command or the physics of a
 * run.
 */
suite('BaseHalf worlds: the laws the physics keeps, each against its closed form (D197)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(240000);

	let engine: IBaseHalfWorldPhysicsEngine;
	let folder: string;
	const STEP = 0.001;
	const g = 9.81;

	suiteSetup(async () => {
		engine = await loadBaseHalfWorldPhysics();
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-world-laws-'));
		// A board of a supply of 6 V and a motor across it, which turns at its 200 rpm from the start.
		await fs.writeFile(join(folder, 'motor.board.json'), JSON.stringify({
			board: 1,
			outline: { rect: [30, 20] },
			parts: [
				{ name: 'J1', footprint: 'pinrow2', at: [-8, 0], pins: { VM: 1, GND: 2 }, model: { is: 'supply', volts: { VM: 6, GND: 0 } } },
				{ name: 'M1', footprint: 'pinrow2', at: [8, 0], value: 'motor', model: 'motor' }
			],
			nets: [{ name: 'VM', pins: ['J1.VM', 'M1.1'], width: 0.5 }, { name: 'GND', pins: ['J1.GND', 'M1.2'], width: 0.5 }]
		}));
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	const run = async (name: string, world: object, request: object): Promise<IBaseHalfWorldRunReport> => {
		await fs.writeFile(join(folder, name), JSON.stringify(world));
		const result = await runBaseHalfWorldCommand(JSON.stringify({ run: name, ...request }), folder);
		const output = result.output as IBaseHalfWorldRunReport & { readonly error?: string; readonly errors?: unknown };
		assert.strictEqual(output.error, undefined, output.error);
		assert.strictEqual(output.errors, undefined, JSON.stringify(output.errors));
		return output;
	};

	/** A point turned by a unit quaternion, and by its inverse. */
	const rotate = (q: BaseHalfPhysicsQuat, v: readonly number[]): [number, number, number] => {
		const [x, y, z, w] = q;
		const tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]);
		return [v[0] + w * tx + (y * tz - z * ty), v[1] + w * ty + (z * tx - x * tz), v[2] + w * tz + (x * ty - y * tx)];
	};
	const unrotate = (q: BaseHalfPhysicsQuat, v: readonly number[]) => rotate([-q[0], -q[1], -q[2], q[3]], v);
	const UNTURNED: BaseHalfPhysicsQuat = [0, 0, 0, 1];

	/** The triangles of a box from one corner to the other, in millimetres, facing out. */
	const boxMesh = (from: readonly number[], to: readonly number[]): IBaseHalfWorldPhysicsMesh => {
		const [x0, y0, z0] = from, [x1, y1, z1] = to;
		const corners = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
		return { positions: new Float32Array(corners.flat()), triangles: new Uint32Array([0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7]) };
	};

	/** The physics of a run of a world read from its JSON, its objects' triangles boxes. */
	const physicsOf = (json: object, meshes: Record<string, IBaseHalfWorldPhysicsMesh>, actuators: readonly IBaseHalfWorldPhysicsActuator[] = []): BaseHalfWorldPhysics => {
		const reading = readBaseHalfWorld(JSON.stringify(json));
		assert.deepStrictEqual(reading.errors, undefined);
		return new BaseHalfWorldPhysics({ world: reading.world!, meshes: new Map(Object.entries(meshes)), actuators, engine });
	};

	// --- Newton and Euler

	test('two free balls that meet with no gravity keep their momentum: with a bounce of 1 they part as fast as they met, of 0 they go on together', () => {
		// Balls of 0.1 and 0.3 kg, 20 mm in radius, set going at 1 and -0.5 m/s by a push of one step. By hand, u1 = ((m1 - e m2) v1 +
		// (1 + e) m2 v2) / (m1 + m2) and u2 = ((m2 - e m1) v2 + (1 + e) m1 v1) / (m1 + m2).
		const [m1, m2, v1, v2] = [0.1, 0.3, 1, -0.5];
		for (const bounce of [1, 0.5, 0]) {
			const world = engine.world(baseHalfWorldSolverOptions([0, 0, 0], 0.02));
			const ball = (x: number, mass: number) => world.body({
				kind: 'dynamic', ccd: true,
				shapes: [{ shape: { kind: 'ball', middle: [x, 0, 0], radius: 0.02 }, friction: 0.5, bounce }],
				mass: { mass, centre: [x, 0, 0], inertia: [0.4 * mass * 4e-4, 0.4 * mass * 4e-4, 0.4 * mass * 4e-4], axes: UNTURNED }
			}).body;
			const a = ball(-0.1, m1), b = ball(0.1, m2);
			world.push(a, [m1 * v1 / STEP, 0, 0], undefined, undefined);
			world.push(b, [m2 * v2 / STEP, 0, 0], undefined, undefined);
			const momentum = m1 * v1 + m2 * v2;
			let worst = 0;
			for (let step = 0; step < 400; step++) {
				world.step();
				worst = Math.max(worst, Math.abs(m1 * world.velocity(a).linear[0] + m2 * world.velocity(b).linear[0] - momentum));
			}
			const [u1, u2] = [world.velocity(a).linear[0], world.velocity(b).linear[0]];
			world.dispose();
			// Kept to the solver's single precision, a ten-millionth of a newton-second; they part as fast as their bounce says, to 0.1 mm/s.
			assert.ok(worst < 1e-6, `bounce ${bounce}: the momentum changed by ${worst}`);
			assert.ok(Math.abs(u1 - ((m1 - bounce * m2) * v1 + (1 + bounce) * m2 * v2) / (m1 + m2)) < 1e-4 && Math.abs(u2 - ((m2 - bounce * m1) * v2 + (1 + bounce) * m1 * v1) / (m1 + m2)) < 1e-4, `bounce ${bounce}: ${u1}, ${u2}`);
		}
	});

	test('a slow body goes and turns as its speed says: no way or turn of a substep is too small to count (D221)', () => {
		// A ball of 0.1 kg and 20 mm with no gravity. Pushed to 1 m/s it goes 0.3 m, and a push against it leaves it 10 µm/s: in 2 s it
		// goes 20 µm more. Turned at 10 rad/s by a radian, a torque against it leaves it 1e-4 rad/s: in 2 s it turns 2e-4 rad more. In
		// single precision a substep's 2.5 nm at 300 mm, and its 2.5e-8 rad at a radian, were less than the last figure, and both stood.
		const mass = 0.1, moment = 0.4 * mass * 4e-4;
		const world = engine.world(baseHalfWorldSolverOptions([0, 0, 0], 0.02));
		const ball = (y: number) => world.body({
			kind: 'dynamic', ccd: false,
			shapes: [{ shape: { kind: 'ball', middle: [0, y, 0], radius: 0.02 }, friction: 0.5, bounce: 0 }],
			mass: { mass, centre: [0, y, 0], inertia: [moment, moment, moment], axes: UNTURNED }
		}).body;
		const going = ball(0), turning = ball(1);
		world.push(going, [mass * 1 / STEP, 0, 0], undefined, undefined);
		world.push(turning, [0, 0, 0], undefined, [0, 0, moment * 10 / STEP]);
		for (let step = 0; step < 300; step++) {
			world.step();
			if (step === 99) {
				world.push(turning, [0, 0, 0], undefined, [0, 0, moment * (1e-4 - world.velocity(turning).angular[2]) / STEP]);
			}
		}
		world.push(going, [mass * (1e-5 - world.velocity(going).linear[0]) / STEP, 0, 0], undefined, undefined);
		world.step();
		const angleOf = () => 2 * Math.atan2(world.pose(turning).turn[2], world.pose(turning).turn[3]);
		const wayStart = world.pose(going).at[0], angleStart = angleOf();
		assert.ok(Math.abs(wayStart - 0.3) < 0.002 && Math.abs(angleStart - 1) < 0.03, JSON.stringify([wayStart, angleStart]));
		for (let step = 0; step < 2000; step++) {
			world.step();
		}
		const way = world.pose(going).at[0] - wayStart, angle = angleOf() - angleStart;
		world.dispose();
		assert.ok(Math.abs(way / 2e-5 - 1) < 1e-6, `it went ${way} m, by hand 2e-5`);
		assert.ok(Math.abs(angle / 2e-4 - 1) < 1e-6, `it turned ${angle} rad, by hand 2e-4`);
	});

	test('a free box keeps its angular momentum turning about each of its principal axes, and its turn about its middle axis is not stable', () => {
		// A box of 1 kg, 100 by 200 by 300 mm: its moments m (b² + c²) / 12, the most about x, the middle about y, the least about z. Set
		// turning at 10 rad/s about one of them, and a thousandth of that about the other two, by a push of one step.
		const inertia: BaseHalfPhysicsVec3 = [(0.04 + 0.09) / 12, (0.01 + 0.09) / 12, (0.01 + 0.04) / 12];
		for (const axis of [0, 1, 2]) {
			const world = engine.world(baseHalfWorldSolverOptions([0, 0, 0], 0.1));
			const body = world.body({ kind: 'dynamic', shapes: [], mass: { mass: 1, centre: [0, 0, 0], inertia, axes: UNTURNED } }).body;
			const turning = [0.01, 0.01, 0.01];
			turning[axis] = 10;
			world.push(body, [0, 0, 0], undefined, [inertia[0] * turning[0] / STEP, inertia[1] * turning[1] / STEP, inertia[2] * turning[2] / STEP]);
			world.step();
			const state = () => {
				const turn = world.pose(body).turn;
				const own = unrotate(turn, world.velocity(body).angular);
				return { own, momentum: rotate(turn, [inertia[0] * own[0], inertia[1] * own[1], inertia[2] * own[2]]) };
			};
			const start = state().momentum;
			let worst = 0, turnedOver = false;
			for (let step = 1; step < 10000; step++) {
				world.step();
				const now = state();
				worst = Math.max(worst, Math.hypot(now.momentum[0] - start[0], now.momentum[1] - start[1], now.momentum[2] - start[2]) / Math.hypot(...start));
				turnedOver ||= now.own[axis] < 0;
			}
			world.dispose();
			// Kept within 0.5% over 10 s: Rapier computes in single precision, and a turning body's speed grows by some 1e-7 of itself in
			// each of its substeps, 0.4% in 10 s at four (D197).
			assert.ok(worst <= 0.005, `about axis ${axis}: the angular momentum changed by ${worst}`);
			// About its most and its least axis it turns on; about its middle one it turns over, in some 1.5 s, and back.
			assert.strictEqual(turnedOver, axis === 1, `about axis ${axis}`);
		}
	});

	test('a disc spinning on a pivot of two hinges precesses at m g r / (I ω), nods by 2 m g r I⊥ / (I ω)² for as long as it turns, and keeps its spin', () => {
		// A disc of 1 kg, 100 mm across and 10 mm thick, at r = 100 mm along its axle from the pivot, spun at 600 rad/s by a push of one
		// step: I = m R² / 2 about its axle. Its axle lies level along y; the pivot is two rings of 20 g, the outer turning about z, the
		// inner about x in it, and the disc turns about y in the inner one. It takes the world's four substeps.
		const [m, R, t, r, spin] = [1, 0.05, 0.01, 0.1, 600];
		const own = m * R * R / 2, across = m * R * R / 4 + m * t * t / 12;
		const world = engine.world(baseHalfWorldSolverOptions(BASEHALF_WORLD_GRAVITY, 0.02));
		const ring = () => world.body({ kind: 'dynamic', shapes: [], mass: { mass: 0.02, centre: [0, 0, 0], inertia: [2e-6, 2e-6, 2e-6], axes: UNTURNED } }).body;
		const outer = ring(), inner = ring();
		const disc = world.body({ kind: 'dynamic', shapes: [], mass: { mass: m, centre: [0, r, 0], inertia: [across, own, across], axes: UNTURNED } }).body;
		world.joint({ kind: 'hinge', from: undefined, body: outer, at: [0, 0, 0], axis: [0, 0, 1] });
		world.joint({ kind: 'hinge', from: outer, body: inner, at: [0, 0, 0], axis: [1, 0, 0] });
		world.joint({ kind: 'hinge', from: inner, body: disc, at: [0, 0, 0], axis: [0, 1, 0] });
		world.push(disc, [0, 0, 0], undefined, [0, own * spin / STEP, 0]);
		world.step();
		const axle = () => rotate(world.pose(disc).turn, [0, 1, 0]);
		const spinOf = () => {
			const along = axle(), angular = world.velocity(disc).angular;
			return along[0] * angular[0] + along[1] * angular[1] + along[2] * angular[2];
		};
		const spinStart = spinOf();
		let turned = 0, last = 0, lowest = 0, lowestLate = 0;
		for (let step = 1; step < 4000; step++) {
			world.step();
			// The precession: the turn of the axle about z, taken past a turn.
			const along = axle();
			const yaw = Math.atan2(-along[0], along[1]);
			turned += ((yaw - last + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
			last = yaw;
			lowest = Math.min(lowest, Math.asin(along[2]));
			if (step >= 3000) {
				lowestLate = Math.min(lowestLate, Math.asin(along[2]));
			}
		}
		const spinEnd = spinOf();
		world.dispose();
		// Let go level and at rest, the axle goes round at m g r / (I ω) = 1.308 rad/s in the mean, and nods as it goes: about the
		// pivot the disc's moment across its axle is I⊥ = m R² / 4 + m t² / 12 + m r², its nod turns at I ω / I⊥ = 70.6 rad/s, and
		// falls to 2 m g r I⊥ / (I ω)² = 2.118° below level. The nod swings the axle's turn by 1.308 / 70.6 = 0.0185 rad either way,
		// 0.35% of the 5.2 rad it goes round in 4 s: the mean within 0.4%.
		const precession = turned / (3999 * STEP), byHand = m * g * r / (own * (spinStart + spinEnd) / 2);
		assert.ok(Math.abs(precession / byHand - 1) <= 0.004, `it precesses at ${precession} rad/s, by hand ${byHand}`);
		// Nothing takes the nod's energy: it is as deep in the fourth second as in the first (D224). Where the pivot's joints threw
		// away their share of what the disc's own turning gave it in each substep, the nod was gone in two seconds.
		const nod = 2 * m * g * r * (across + m * r * r) / (own * spin) ** 2 * 180 / Math.PI;
		assert.ok(Math.abs(-lowest * 180 / Math.PI / nod - 1) < 0.02 && Math.abs(-lowestLate * 180 / Math.PI / nod - 1) < 0.02, `its axle fell to ${lowest * 180 / Math.PI} degrees, and in its last second to ${lowestLate * 180 / Math.PI}, by hand ${-nod}`);
		assert.ok(Math.abs(spinStart - spin) < 1, String(spinStart));
		// Nothing acts about the disc's axle, so its spin about it stays (D223): its weight turns the axle round, and the pivot's
		// joints push through the disc's inertia as the disc stands at each substep. Through its inertia of the step's start, the
		// spin grew by 0.54% in these 4 s.
		assert.ok(Math.abs(spinEnd / spinStart - 1) < 1e-7, `its spin went from ${spinStart} to ${spinEnd} rad/s`);
	});

	// --- Rolling

	test('a solid ball rolls down a slope with 5/7 g sin θ and a solid cylinder with 2/3 g sin θ where their friction holds them, and each slides with g (sin θ - μ cos θ) where it cannot', async () => {
		// A ramp tilted about y, down along x; a ball or a cylinder of 20 mm radius on it. Each rolls without slipping where μ is at least
		// (2/7) tan θ for a ball and (1/3) tan θ for a cylinder (its friction holding its turn to its way), and slides otherwise.
		const accelerationOf = async (shape: 'ball' | 'cylinder', degrees: number, friction: number) => {
			const body = shape === 'ball'
				? { name: 'body', moves: 'free', density: 1, friction, rotate: [0, degrees, 0], steps: [{ name: 'ball', do: 'sphere', center: [0, 0, 20], radius: 20 }] }
				: { name: 'body', moves: 'free', density: 1, friction, rotate: [0, degrees, 0], steps: [{ name: 'disc', do: 'cylinder', from: [0, -15, 20], to: [0, 15, 20], radius: 20 }] };
			const report = await run(`roll-${shape}-${degrees}-${friction}.world.json`, {
				world: 1,
				objects: [{ name: 'ramp', friction, rotate: [0, degrees, 0], steps: [{ name: 'slab', do: 'box', from: [-2000, -100, -10], to: [2000, 100, 0] }] }, body]
			}, { for: 0.5, every: 0.01 });
			const samples = report.objects!['body'].samples, start = report.objects!['body'].start;
			const way = (index: number) => Math.hypot(samples[index][0] - start[0], samples[index][1] - start[1], samples[index][2] - start[2]);
			// From the way at 0.1, 0.3, and 0.5 s: past the moment it sets off.
			return ((way(50) - way(30)) - (way(30) - way(10))) / (0.2 * 0.2) / 1000;
		};
		const sine = (degrees: number) => Math.sin(degrees * Math.PI / 180), cosine = (degrees: number) => Math.cos(degrees * Math.PI / 180);
		const within = (measured: number, byHand: number, what: string) => assert.ok(Math.abs(measured / byHand - 1) <= 0.01, `${what}: ${measured} m/s², by hand ${byHand}`);
		within(await accelerationOf('ball', 10, 0.5), 5 / 7 * g * sine(10), 'a ball at 10 degrees');
		within(await accelerationOf('ball', 30, 0.2), 5 / 7 * g * sine(30), 'a ball at 30 degrees with a friction of 0.2, above (2/7) tan 30 = 0.165');
		// A cylinder's contact is its lowest line as it stands (D222), so it keeps the law on a gentle slope as on a steep one: when the
		// solver kept the points of the step before, the floor's force acted behind its axis, and it rolled 21% fast at 2 degrees.
		for (const degrees of [0.5, 2, 5, 10, 20]) {
			within(await accelerationOf('cylinder', degrees, 0.5), 2 / 3 * g * sine(degrees), `a cylinder at ${degrees} degrees`);
		}
		within(await accelerationOf('cylinder', 30, 0.5), 2 / 3 * g * sine(30), 'a cylinder at 30 degrees with a friction of 0.5, above (1/3) tan 30 = 0.192');
		within(await accelerationOf('ball', 30, 0.1), g * (sine(30) - 0.1 * cosine(30)), 'a ball at 30 degrees with a friction of 0.1, below 0.165: it slides');
		within(await accelerationOf('cylinder', 30, 0.1), g * (sine(30) - 0.1 * cosine(30)), 'a cylinder at 30 degrees with a friction of 0.1, below (1/3) tan 30 = 0.192: it slides');
	});

	// --- Coulomb's two coefficients

	test('a block holds on a slope below the angle whose tangent is its static friction, and slides above it with its dynamic friction', async () => {
		// A cube of 50 mm at rest on a plate turned about x, both with the 0.65 at rest and 0.42 sliding read for steel on steel, so held
		// below atan 0.65 = 33.0 degrees; and a pair's own { "static": 0.6, "dynamic": 0.4 }, held below 31.0 degrees. Above, it slides
		// with g (sin θ - μd cos θ): the friction it slides with, from its way at 0.2, 0.3, and 0.4 s, within 1% of μd. It is let go
		// resting on the plate: one let go a little above it lands sliding, and a block that slides on a slope steeper than atan μd
		// slides on, as a real one does.
		const slideOf = async (degrees: number, pair: boolean) => {
			const report = await run(`coulomb-${degrees}-${pair}.world.json`, {
				world: 1,
				objects: [
					{ name: 'plate', rotate: [degrees, 0, 0], density: 7.8, friction: { static: 0.65, dynamic: 0.42 }, steps: [{ name: 'slab', do: 'box', from: [-100, -400, -10], to: [100, 100, 0] }] },
					{ name: 'cube', moves: 'free', density: 7.8, friction: { static: 0.65, dynamic: 0.42 }, rotate: [degrees, 0, 0], steps: [{ name: 'body', do: 'box', from: [-25, -25, 0], to: [25, 25, 50] }] }
				],
				...pair ? { pairs: [{ objects: ['cube', 'plate'], friction: { static: 0.6, dynamic: 0.4 } }] } : {}
			}, { for: 0.4, every: 0.01 });
			const cube = report.objects!['cube'];
			const way = (index: number) => Math.hypot(...cube.samples[index].slice(0, 3).map((value, axis) => value - cube.start[axis]));
			const acceleration = (way(40) - 2 * way(30) + way(20)) / (0.1 * 0.1) / 1000;
			const theta = degrees * Math.PI / 180;
			return { moved: way(40), friction: (Math.sin(theta) - acceleration / g) / Math.cos(theta) };
		};
		assert.ok((await slideOf(32, false)).moved < 0.05, 'steel on steel holds at 32 degrees');
		for (const degrees of [36, 40]) {
			const { friction } = await slideOf(degrees, false);
			assert.ok(Math.abs(friction / 0.42 - 1) <= 0.01, `steel on steel at ${degrees} degrees slides with ${friction}`);
		}
		assert.ok((await slideOf(29, true)).moved < 0.05, 'the pair holds at 29 degrees');
		for (const degrees of [32, 35]) {
			const { friction } = await slideOf(degrees, true);
			assert.ok(Math.abs(friction / 0.4 - 1) <= 0.01, `the pair at ${degrees} degrees slides with ${friction}`);
		}
	});

	test('a pull that rises slowly holds a block until it passes its static friction, and the block then slides against its lower dynamic friction', () => {
		// A block of 100 g on a level plate, static 0.6 and dynamic 0.4, pulled by a force that rises 0.5 N a second: it holds until the
		// pull passes 0.6 m g = 0.589 N, at 1.177 s, and slides against 0.4 m g = 0.392 N.
		const [m, half] = [0.1, 0.02];
		const world = engine.world(baseHalfWorldSolverOptions(BASEHALF_WORLD_GRAVITY, 0.04));
		world.body({ kind: 'kinematic', shapes: [{ shape: { kind: 'box', middle: [0, 0, -0.005], half: [0.5, 0.1, 0.005], turn: UNTURNED }, friction: 0.6, sliding: 0.4, bounce: 0 }] });
		const block = world.body({
			kind: 'dynamic',
			shapes: [{ shape: { kind: 'box', middle: [0, 0, half], half: [half, half, half], turn: UNTURNED }, friction: 0.6, sliding: 0.4, bounce: 0 }],
			mass: { mass: m, centre: [0, 0, half], inertia: [m * 8 * half * half / 12, m * 8 * half * half / 12, m * 8 * half * half / 12], axes: UNTURNED }
		}).body;
		let set: number | undefined, lastSpeed = 0, sliding: number | undefined;
		for (let step = 1; step <= 1500; step++) {
			const pull = 0.5 * step * STEP;
			world.push(block, [pull, 0, 0], undefined, undefined);
			world.step();
			const at = world.pose(block).at[0], speed = world.velocity(block).linear[0];
			if (pull < 0.99 * 0.6 * m * g) {
				assert.ok(Math.abs(at) < 1e-5, `it moved ${at} m under a pull of ${pull} N`);
			} else if (set === undefined && at > 2e-6) {
				set = step;
			}
			// A tenth of a second after it set off, what holds it back: the pull less what speeds it up.
			if (set !== undefined && step === set + 100) {
				sliding = (pull - m * (speed - lastSpeed) / STEP) / (m * g);
			}
			lastSpeed = speed;
		}
		world.dispose();
		assert.ok(set !== undefined && Math.abs(0.5 * set * STEP / (0.6 * m * g) - 1) <= 0.02, `it set off at ${set} ms`);
		assert.ok(sliding !== undefined && Math.abs(sliding / 0.4 - 1) <= 0.005, `it slid against ${sliding} of its weight`);
	});

	// --- Chains

	/** A rod of 200 mm by 10 by 10 along x from `from`, of 100 g. */
	const rod = (name: string, from: number, turn: object) => ({ name, mass: 100, turn, steps: [{ name: 'bar', do: 'box', from: [from, -5, -5], to: [from + 200, 5, 5] }] });
	const post = { name: 'post', steps: [{ name: 'foot', do: 'box', from: [-50, -50, -500], to: [50, 50, -490] }] };

	test('a double pendulum keeps its energy within 0.02% over 10 s at the world\'s four substeps, and its joints stay together', () => {
		// Two rods let go level from a hinge at the origin about y: their energy, as their centres move and turn, against 2 m g L, the
		// fall of the chain from level to hanging. Its joints are solved together with the step taken the same from either end
		// (D224): where each was pushed back by itself after the move, the chain lost 6.7% of that in 10 s at four substeps.
		const physics = physicsOf({
			world: 1,
			parameters: { upper: { value: 0, range: [-400, 400] }, lower: { value: 0, range: [-400, 400] } },
			objects: [post, rod('upper', 0, { around: 'y', at: [0, 0, 0], angle: 'upper' }), rod('lower', 200, [{ around: 'y', at: [200, 0, 0], angle: 'lower' }, { around: 'y', at: [0, 0, 0], angle: 'upper' }])]
		}, { post: boxMesh([-50, -50, -500], [50, 50, -490]), upper: boxMesh([0, -5, -5], [200, 5, 5]), lower: boxMesh([200, -5, -5], [400, 5, 5]) });
		const [m, L] = [0.1, 0.2];
		// About its own centre a rod's moments are m (0.01² + 0.01²) / 12 along it and m (0.2² + 0.01²) / 12 across it.
		const own = [m * 2e-4 / 12, m * (L * L + 1e-4) / 12, m * (L * L + 1e-4) / 12];
		const energyOf = (name: string, centre: BaseHalfPhysicsVec3) => {
			const at = physics.pointOf(name, centre), velocity = physics.velocityOf(name, at);
			const turn = physics.turnOfObject(name);
			// Its turn rate along each of its own axes, the columns of its turn.
			const spins = [0, 1, 2].map(axis => turn[axis] * velocity.angular[0] + turn[4 + axis] * velocity.angular[1] + turn[8 + axis] * velocity.angular[2]);
			const speed = velocity.linear.map(value => value / 1000);
			return 0.5 * m * (speed[0] ** 2 + speed[1] ** 2 + speed[2] ** 2) + 0.5 * spins.reduce((sum, spin, axis) => sum + own[axis] * spin * spin, 0) + m * g * at[2] / 1000;
		};
		const energy = () => energyOf('upper', [100, 0, 0]) + energyOf('lower', [300, 0, 0]);
		const start = energy();
		let worst = 0, apart = 0;
		for (let step = 0; step < 10000; step++) {
			physics.step();
			worst = Math.max(worst, Math.abs(energy() - start));
			// The two rods' ends at their hinge.
			const end = physics.pointOf('upper', [200, 0, 0]), begin = physics.pointOf('lower', [200, 0, 0]);
			apart = Math.max(apart, Math.hypot(end[0] - begin[0], end[1] - begin[1], end[2] - begin[2]));
		}
		assert.deepStrictEqual([physics.substepsOf('upper'), physics.substepsOf('lower'), physics.substepsOf('post')], [4, 4, 4]);
		physics.dispose();
		assert.ok(worst / (2 * m * g * L) <= 0.0002, `its energy changed by ${worst / (2 * m * g * L)} of 2 m g L`);
		assert.ok(apart <= 0.01, `its rods' ends came ${apart} mm apart at their hinge`);
	});

	test('a chain of four links held level by its motors does not drift over 60 s', () => {
		// Four rods of 100 mm and 50 g on hinges about y at 0, 100, 200, and 300 mm, each held at its start by its motor, a spring of
		// 20 N·m a radian damped: under gravity each sags to where its spring holds what hangs from it, and then stays.
		const link = (index: number) => ({
			name: `link${index}`, mass: 50,
			turn: Array.from({ length: index + 1 }, (_, joint) => ({ around: 'y', at: [100 * (index - joint), 0, 0], angle: `j${index - joint}` })),
			steps: [{ name: 'bar', do: 'box', from: [100 * index, -5, -5], to: [100 * index + 100, 5, 5] }]
		});
		const actuators = [0, 1, 2, 3].map(index => ({ name: `M${index}`, drives: [{ joint: `j${index}`, per: 360 }], rotor: 1e-6 }));
		const physics = physicsOf({
			world: 1,
			parameters: Object.fromEntries([0, 1, 2, 3].map(index => [`j${index}`, { value: 0, range: [-90, 90] }])),
			objects: [post, ...[0, 1, 2, 3].map(link)]
		}, { post: boxMesh([-50, -50, -500], [50, 50, -490]), ...Object.fromEntries([0, 1, 2, 3].map(index => [`link${index}`, boxMesh([100 * index, -5, -5], [100 * index + 100, 5, 5])])) }, actuators);
		actuators.forEach((_, index) => physics.motor(index, { position: 0, speed: 0, stiffness: 20, damping: 1, most: 10 }));
		const values = () => [0, 1, 2, 3].map(index => physics.value(`j${index}`));
		let settled: number[] = [], apart = 0;
		for (let step = 1; step <= 60000; step++) {
			physics.step();
			if (step === 1000) {
				settled = values();
			}
			for (let index = 0; index < 3; index++) {
				const end = physics.pointOf(`link${index}`, [100 * index + 100, 0, 0]), begin = physics.pointOf(`link${index + 1}`, [100 * index + 100, 0, 0]);
				apart = Math.max(apart, Math.hypot(end[0] - begin[0], end[1] - begin[1], end[2] - begin[2]));
			}
		}
		const end = values();
		physics.dispose();
		// The shoulder holds what hangs from it, 0.05 g (0.05 + 0.15 + 0.25 + 0.35) = 0.392 N·m, at 0.392 / 20 rad, some 1.1 degrees; from
		// 1 s to 60 s no joint moves by a thousandth of a degree, and the links' ends stay together within 0.02 mm.
		assert.ok(Math.abs(Math.abs(settled[0]) - 0.392 / 20 * 180 / Math.PI) < 0.1, JSON.stringify(settled));
		assert.ok(end.every((value, index) => Math.abs(value - settled[index]) < 1e-3), JSON.stringify([settled, end]));
		assert.ok(apart <= 0.02, `the links' ends came ${apart} mm apart`);
	});

	// --- A four-bar linkage

	test('a four-bar linkage, a loop closed by a pin, keeps the Freudenstein equation within 0.1 degrees as its crank turns', async () => {
		// Ground 100 mm from O2 at the origin to O4, a crank of 30, a coupler of 90, a rocker of 70, on hinges about y, on a table without
		// gravity: a crank that turns whole, driven by a motor at its speed. Freudenstein: K1 cos θ4 - K2 cos θ2 + K3 = cos(θ2 - θ4), with
		// K1 = d / a, K2 = d / c, K3 = (a² - b² + c² + d²) / (2 a c), solved for the rocker's θ4 of the linkage as it is assembled.
		const [a, b, c, d] = [30, 90, 70, 100];
		const rockerAt = (crank: number) => {
			const [K1, K2, K3] = [d / a, d / c, (a * a - b * b + c * c + d * d) / (2 * a * c)];
			const A = Math.cos(crank) - K1 - K2 * Math.cos(crank) + K3, B = -2 * Math.sin(crank), C = K1 - (K2 + 1) * Math.cos(crank) + K3;
			return 2 * Math.atan((-B - Math.sqrt(B * B - 4 * A * C)) / (2 * A));
		};
		// An angle about y takes +x toward -z: a link of length l at angle θ reaches l (cos θ, 0, -sin θ) from its pivot.
		const rocker0 = rockerAt(0);
		const pinAt = [d + c * Math.cos(rocker0), 0, -c * Math.sin(rocker0)];
		const coupler0 = Math.atan2(-pinAt[2], pinAt[0] - a);
		const degrees = (radians: number) => radians * 180 / Math.PI;
		const bar = (from: number, length: number) => [{ name: 'bar', do: 'box', from: [from, -3, -3], to: [from + length, 3, 3] }];
		const report = await run('fourbar.world.json', {
			world: 1,
			gravity: [0, 0, 0],
			parameters: { crank: 0, coupler: { value: degrees(coupler0), range: [-400, 400] }, rocker: { value: degrees(rocker0), range: [-400, 400] } },
			objects: [
				{ name: 'ground', steps: [{ name: 'bar', do: 'box', from: [-10, 20, -10], to: [110, 30, 10] }] },
				{ name: 'crank', density: 2.7, turn: { around: 'y', at: [0, 0, 0], angle: 'crank' }, steps: bar(0, a) },
				{ name: 'coupler', density: 2.7, turn: [{ around: 'y', at: [a, 0, 0], angle: 'coupler' }, { around: 'y', at: [0, 0, 0], angle: 'crank' }], steps: bar(a, b) },
				{ name: 'rocker', density: 2.7, turn: { around: 'y', at: [d, 0, 0], angle: 'rocker' }, steps: bar(d, c) },
				{ name: 'pcb', board: 'motor.board.json', at: [0, 0, -200] }
			],
			pins: [{ objects: ['coupler', 'rocker'], at: pinAt, axis: 'y' }],
			drives: [{ part: 'pcb.M1', joint: 'crank', per: 360 }]
		}, { for: 1, every: 0.005 });
		const crank = report.joints['crank'].samples, rocker = report.joints['rocker'].samples;
		let worst = 0;
		crank.forEach((value, index) => {
			const off = rocker[index] - degrees(rockerAt(value * Math.PI / 180));
			worst = Math.max(worst, Math.abs(((off + 540) % 360) - 180));
		});
		// Over three turns of its crank in the second, measured within 0.01 degrees.
		assert.ok(crank[crank.length - 1] > 720, String(crank[crank.length - 1]));
		assert.ok(worst <= 0.1, `the rocker is ${worst} degrees from the Freudenstein equation`);
		assert.deepStrictEqual(report.findings, []);
	});

	// --- A spring

	test('a mass on a spring swings with T = 2π √(m / k), its energy kept without damping and going only to its damping with it', async () => {
		// A carriage of 100 g on a slide along x, held to a wall by a spring of 0.04 N/mm (40 N/m) and a free length of 50 mm, let go
		// stretched by 10 mm: T = 2π √(0.1 / 40) = 0.31416 s. With a damping c of 0.0004 N·s/mm (0.4 N·s/m) its swing falls as
		// e^(-c t / 2m), to e^(-2) of itself in 1 s.
		const swingOf = async (damping: number, seconds: number, rate = 0.04) => {
			const report = await run(`spring-${damping}-${rate}.world.json`, {
				world: 1,
				gravity: [0, 0, 0],
				parameters: { x: { value: 10, range: [-40, 40] } },
				objects: [
					{ name: 'wall', steps: [{ name: 'wall', do: 'box', from: [-60, -20, -20], to: [-50, 20, 20] }] },
					{ name: 'carriage', mass: 100, at: ['x', 0, 0], steps: [{ name: 'block', do: 'box', from: [0, -10, -10], to: [20, 10, 10] }] }
				],
				springs: [{ objects: ['wall', 'carriage'], from: [-50, 0, 0], to: [10, 0, 0], rate, length: 50, damping }]
			}, { for: seconds, every: 0.005 });
			assert.deepStrictEqual(report.notes, rate > 100 ? [`The spring at springs[0] rings at ${Number((Math.sqrt(rate * 1000 / 0.1) / (2 * Math.PI)).toPrecision(3))} Hz on the 100 g it moves, faster than the run's step of a millisecond follows a spring, some 150 Hz: its swing is followed roughly, and above some 300 Hz it grows. A part as stiff as that is a joint.`] : undefined);
			return report.joints['x'].samples;
		};
		const free = await swingOf(0, 10);
		const crossings: number[] = [];
		for (let index = 1; index < free.length; index++) {
			if (free[index - 1] > 0 && free[index] <= 0) {
				crossings.push((index - 1 + free[index - 1] / (free[index - 1] - free[index])) * 0.005);
			}
		}
		const period = (crossings[crossings.length - 1] - crossings[0]) / (crossings.length - 1);
		const byHand = 2 * Math.PI * Math.sqrt(0.1 / 40);
		assert.ok(Math.abs(period / byHand - 1) <= 0.001, `it swings with a period of ${period} s, by hand ${byHand}`);
		// Its energy is its swing squared: the swing of its last period within 0.25% of the 10 mm it was let go at, its energy within 0.5%.
		const last = Math.max(...free.slice(-64).map(Math.abs));
		assert.ok(Math.abs(last / 10 - 1) <= 0.0025, `its swing at the end is ${last} mm`);
		// Damped, its swing falls by e^(-c t / 2m): the rate of its fall from its first peak to its last, within 2% of c / 2m = 2 a second.
		const damped = await swingOf(0.0004, 1);
		const peaks = damped.map((value, index) => [index * 0.005, value] as const).filter(([, value], index) => index > 0 && index < damped.length - 1 && value > damped[index - 1] && value >= damped[index + 1]);
		const [first, last2] = [peaks[0], peaks[peaks.length - 1]];
		const rate = Math.log(first[1] / last2[1]) / (last2[0] - first[0]);
		assert.ok(peaks.length >= 3 && Math.abs(rate / 2 - 1) <= 0.02, `damped, its swing falls at ${rate} a second over ${JSON.stringify(peaks)}`);
		// A spring of 200 N/mm on the 100 g rings at 225 Hz, faster than the run's step follows well: the notes say so.
		await swingOf(0, 0.01, 200);
	});
});
