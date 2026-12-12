/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfWorldPhysics } from '../../common/basehalfWorldPhysics.js';
import { IBaseHalfWorldPhysicsEngine } from '../../common/basehalfWorldPhysicsEngine.js';
import { IBaseHalfWorldDriveThread } from '../../common/basehalfWorldFormat.js';
import { readBaseHalfWorld } from '../../common/basehalfWorldReader.js';
import { buildBaseHalfWorldMeshes } from '../../node/basehalfWorldGather.js';
import { loadBaseHalfWorldPhysics } from '../../node/basehalfWorldPhysicsLoader.js';

/**
 * A lead screw's thread (docs/specs/world-physics.md, "A screw's thread",
 * D252): its nut slides on the screw's flanks, so the drive between the
 * screw's turn and the nut's travel carries their friction. Each scene is a
 * carriage of 3.5 kg on an upright slide, its nut on a Tr8 screw whose turn
 * is its actuator's shaft, a stepper's rotor of 54 g·cm², the friction of
 * the screw's and the nut's surfaces 0.15 both at rest and sliding, held
 * against the closed forms of a power screw (Shigley's Mechanical
 * Engineering Design, 10th edition, section 8-2, eq. 8-1, 8-2, 8-5):
 * - lead angle tan(lambda) = l / (pi d2), d2 = 7 mm, the flank's half angle
 *   15 degrees, in the plane normal to the thread atan(tan 15 cos lambda);
 * - mu' = mu / cos(alpha_n); the screw locks itself where mu' > tan(lambda);
 * - the torque to raise a load F, T = F d2/2 (l + pi mu' d2) / (pi d2 - mu' l),
 *   and to lower it, T = F d2/2 (pi mu' d2 - l) / (pi d2 + mu' l);
 * - the torque a load gives the screw it back-drives, F d2/2 (l - pi mu' d2) /
 *   (pi d2 + mu' l), with nothing turning the screw back;
 * - so its efficiency forward, eta = F l / (2 pi T_raise), and backward,
 *   tan(lambda - phi) / tan(lambda), tan(phi) = mu'; the rotor, of inertia
 *   J k^2 at the joint (k = 2 pi / l), is driven through the thread, so a
 *   motor's torque T moves the carriage as (m + eta J k^2) a = eta k T - F,
 *   and a load that back-drives it as (m + J k^2 / eta_back) a = k T_rotor /
 *   eta_back - F.
 */
suite('BaseHalf worlds: a lead screw\'s thread (D252)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(240000);

	let engine: IBaseHalfWorldPhysicsEngine;
	suiteSetup(async () => {
		engine = await loadBaseHalfWorldPhysics();
	});

	const mass = 3.5, rotor = 54e-7, mu = 0.15, d2 = 0.007, g = 9.81;
	const load = mass * g;

	/** The closed forms of a screw of lead `lead` (m). */
	function closed(lead: number) {
		const lambda = Math.atan(lead / (Math.PI * d2));
		const alphaN = Math.atan(Math.tan(15 * Math.PI / 180) * Math.cos(lambda));
		const muN = mu / Math.cos(alphaN);
		const k = 2 * Math.PI / lead;
		return {
			lambda, muN, k,
			locks: muN > Math.tan(lambda),
			raise: load * d2 / 2 * (lead + Math.PI * muN * d2) / (Math.PI * d2 - muN * lead),
			lower: load * d2 / 2 * (Math.PI * muN * d2 - lead) / (Math.PI * d2 + muN * lead),
			etaBack: Math.tan(lambda - Math.atan(muN)) / Math.tan(lambda),
			etaForward: load * lead / (2 * Math.PI * load * d2 / 2 * (lead + Math.PI * muN * d2) / (Math.PI * d2 - muN * lead)),
			rotorAtJoint: rotor * k * k
		};
	}

	/** A carriage on an upright slide `z`, its nut on a screw of `lead` mm a turn, and a torque on the screw's shaft each step. */
	async function run(lead: number, size: string, seconds: number, torque: (step: number) => number, detent = 0, kilograms = mass): Promise<readonly number[]> {
		const reading = readBaseHalfWorld(JSON.stringify({
			world: 1,
			parameters: { z: { value: 40, range: [0, 100] } },
			objects: [
				{ name: 'frame', steps: [{ name: 'back', do: 'box', from: [-60, 30, -20], to: [60, 45, 200] }] },
				{ name: 'screw', steps: [{ name: 'rod', do: 'cylinder', from: [0, 20, 0], to: [0, 20, 180], radius: 4 }] },
				{ name: 'carriage', mass: kilograms * 1000, at: [0, 0, 'z'], steps: [{ name: 'plate', do: 'box', from: [-40, 0, 0], to: [40, 10, 60] }] }
			],
			pairs: [{ objects: ['screw', 'carriage'], friction: mu }]
		}));
		assert.deepStrictEqual(reading.errors, undefined);
		const thread: IBaseHalfWorldDriveThread = { size, pitch: 2, pitchDiameter: 7, flank: 15, screw: 'screw', nut: 'carriage' };
		const world = { ...reading.world!, drives: [{ line: 1, path: 'drives[0]', part: { object: 'pcb', part: 'M1' }, joint: 'z', per: lead, thread }] };
		const { meshes } = await buildBaseHalfWorldMeshes(world, 'screw.world.json', async () => undefined, undefined);
		const physics = new BaseHalfWorldPhysics({ world, meshes, actuators: [{ name: 'M1', drives: [{ joint: 'z', per: lead }], rotor }], engine });
		physics.shaftFriction(0, detent);
		const z: number[] = [];
		for (let step = 0; step < seconds * 1000; step++) {
			physics.torque(0, torque(step));
			physics.step();
			z.push(physics.value('z'));
		}
		physics.dispose();
		return z;
	}

	/**
	 * A carriage carried at `speed` mm/s by its actuator's motor, a spring of 14 N·m a radian of the shaft critically damped, as a
	 * stepper's coils hold its rotor (D238), whose place moves at that speed: the torque the spring gives at the end of `seconds`.
	 */
	async function carry(lead: number, size: string, seconds: number, speed: number): Promise<number> {
		const reading = readBaseHalfWorld(JSON.stringify({
			world: 1,
			parameters: { z: { value: 40, range: [0, 100] } },
			objects: [
				{ name: 'frame', steps: [{ name: 'back', do: 'box', from: [-60, 30, -20], to: [60, 45, 200] }] },
				{ name: 'screw', steps: [{ name: 'rod', do: 'cylinder', from: [0, 20, 0], to: [0, 20, 180], radius: 4 }] },
				{ name: 'carriage', mass: mass * 1000, at: [0, 0, 'z'], steps: [{ name: 'plate', do: 'box', from: [-40, 0, 0], to: [40, 10, 60] }] }
			],
			pairs: [{ objects: ['screw', 'carriage'], friction: mu }]
		}));
		const thread: IBaseHalfWorldDriveThread = { size, pitch: 2, pitchDiameter: 7, flank: 15, screw: 'screw', nut: 'carriage' };
		const world = { ...reading.world!, drives: [{ line: 1, path: 'drives[0]', part: { object: 'pcb', part: 'M1' }, joint: 'z', per: lead, thread }] };
		const { meshes } = await buildBaseHalfWorldMeshes(world, 'screw.world.json', async () => undefined, undefined);
		const physics = new BaseHalfWorldPhysics({ world, meshes, actuators: [{ name: 'M1', drives: [{ joint: 'z', per: lead }], rotor }], engine });
		const turning = speed / lead * 2 * Math.PI, stiffness = 14;
		const damping = 2 * Math.sqrt(stiffness * physics.shaftInertia(0));
		const steps = Math.round(seconds * 1000);
		for (let step = 0; step < steps; step++) {
			physics.motor(0, { position: turning * step / 1000, speed: turning, stiffness, damping, most: 0.4 });
			physics.step();
		}
		const shaft = physics.shaft(0);
		physics.dispose();
		return stiffness * (turning * steps / 1000 - shaft.angle) + damping * (turning - shaft.speed);
	}

	/** The acceleration of a run over its last 100 ms, from where it was at their start, middle, and end, in m/s². */
	const accelerationOf = (z: readonly number[]) => (z[z.length - 1] - 2 * z[z.length - 51] + z[z.length - 101]) / 1000 / Math.pow(0.05, 2);

	test('the thread is read by its standard: a trapezoidal one of ISO 2904, a metric one of ISO 68-1, its starts from its lead, and its screw and nut', () => {
		const objects = [{ name: 'screw', steps: [{ name: 'rod', do: 'cylinder', from: [0, 0, 0], to: [0, 0, 100], radius: 4 }] }, { name: 'nut', at: [0, 0, 'z'], steps: [{ name: 'block', do: 'box', from: [-10, -10, 0], to: [10, 10, 10] }] }, { name: 'pcb', board: 'z.board.json' }];
		const read = (per: number, thread: object) => readBaseHalfWorld(JSON.stringify({ world: 1, parameters: { z: { value: 0, range: [0, 50] } }, objects, drives: [{ part: 'pcb.M1', joint: 'z', per, thread }] }));
		const tr = read(8, { size: 'Tr8x2', screw: 'screw', nut: 'nut' });
		assert.deepStrictEqual(tr.errors, undefined);
		assert.deepStrictEqual(tr.world!.drives![0].thread, { size: 'Tr8x2', pitch: 2, pitchDiameter: 7, flank: 15, screw: 'screw', nut: 'nut' });
		const metric = read(1.25, { size: 'M8', screw: 'screw', nut: 'nut' }).world!.drives![0].thread!;
		assert.ok(metric.pitch === 1.25 && Math.abs(metric.pitchDiameter - (8 - 0.649519 * 1.25)) < 1e-9 && metric.flank === 30, JSON.stringify(metric));
		assert.strictEqual(read(1, { size: 'M10x1', screw: 'screw', nut: 'nut' }).world!.drives![0].thread!.pitch, 1);
		// Three pitches and a half a turn is no screw; a size of no standard, a nut that is the screw, and an object the file lacks are errors.
		for (const [per, thread] of [[7, { size: 'Tr8x2', screw: 'screw', nut: 'nut' }], [8, { size: 'ACME8', screw: 'screw', nut: 'nut' }], [8, { size: 'Tr8x2', screw: 'screw', nut: 'screw' }], [8, { size: 'Tr8x2', screw: 'rod', nut: 'nut' }], [8, { size: 'Tr8x2', screw: 'screw' }]] as const) {
			const reading = read(per, thread);
			assert.ok(reading.errors?.some(error => error.path.startsWith('drives[0].thread')), JSON.stringify([thread, reading.errors]));
			assert.strictEqual(reading.world?.drives, undefined);
		}
	});

	test('a heavy carriage on a screw that locks itself stands with nothing turning it; on a steep lead it falls as fast as its rotor lets it', async () => {
		const fine = closed(0.002), steep = closed(0.008);
		assert.ok(fine.locks && !steep.locks);
		const stands = await run(2, 'Tr8x2', 1, () => 0);
		assert.ok(Math.abs(stands[stands.length - 1] - 40) < 1e-3, JSON.stringify(stands.slice(-3)));
		// The load turns the steep screw and its rotor through the thread, which takes its share of what it passes.
		const falls = await run(8, 'Tr8x2', 0.12, () => 0);
		const a = accelerationOf(falls), expected = -load / (mass + steep.rotorAtJoint / steep.etaBack);
		assert.ok(Math.abs(a - expected) < 0.01 * Math.abs(expected), JSON.stringify([a, expected]));
	});

	test('a rotor\'s friction holds a steep screw where it is at least the torque the load back-drives it with, and the thread\'s friction adds to it by the screw\'s efficiency backward', async () => {
		const steep = closed(0.008);
		const back = load * d2 / 2 * (0.008 - Math.PI * steep.muN * d2) / (Math.PI * d2 + steep.muN * 0.008);
		const holds = await run(8, 'Tr8x2', 0.5, () => 0, 1.03 * back);
		assert.ok(Math.abs(holds[holds.length - 1] - 40) < 1e-3, JSON.stringify(holds.slice(-3)));
		// Below it, the carriage falls by what the load gives beyond the rotor's friction through the thread, load - k T / eta_back.
		const falls = await run(8, 'Tr8x2', 0.2, () => 0, 0.9 * back);
		const a = accelerationOf(falls), expected = (-load + steep.k * 0.9 * back / steep.etaBack) / (mass + steep.rotorAtJoint / steep.etaBack);
		assert.ok(Math.abs(a - expected) < 0.01 * Math.abs(expected), JSON.stringify([a, expected]));
	});

	test('the torque that raises the load and the torque that lowers it are the power screw\'s, within the step', async () => {
		for (const [lead, size] of [[2, 'Tr8x2'], [8, 'Tr8x2']] as const) {
			const screw = closed(lead / 1000);
			// Just below the torque to raise it the carriage does not rise; just above, it rises by what is left of the torque past the
			// thread's friction.
			const short = await run(lead, size, 0.3, () => 0.98 * screw.raise);
			assert.ok(short[short.length - 1] < 40 + 1e-3, JSON.stringify([lead, short.slice(-2)]));
			const rises = await run(lead, size, 0.3, () => 1.1 * screw.raise);
			const a = accelerationOf(rises), expected = (screw.etaForward * screw.k * 1.1 * screw.raise - load) / (mass + screw.etaForward * screw.rotorAtJoint);
			assert.ok(Math.abs(a - expected) < 0.01 * expected, JSON.stringify([lead, a, expected]));
			// A motor's spring that carries the carriage up at a steady 10 mm/s gives the torque to raise it, and down, the torque to lower
			// it, or where the screw does not lock itself, holds it back with the torque its load turns the screw back with.
			const up = await carry(lead, size, 0.3, 10), down = await carry(lead, size, 0.3, -10);
			const lowering = screw.locks ? -screw.lower : load * d2 / 2 * (lead / 1000 - Math.PI * screw.muN * d2) / (Math.PI * d2 + screw.muN * lead / 1000);
			assert.ok(Math.abs(up - screw.raise) < 0.02 * screw.raise && Math.abs(down - lowering) < 0.02 * Math.abs(lowering), JSON.stringify([lead, up, screw.raise, down, lowering]));
			if (screw.locks) {
				// A screw that locks itself has to be turned down: short of the torque to lower its load it stands, beyond it, it goes down.
				const stays = await run(lead, size, 0.3, () => -0.95 * screw.lower);
				assert.ok(Math.abs(stays[stays.length - 1] - 40) < 1e-3, JSON.stringify([lead, stays.slice(-2)]));
				const lowers = await run(lead, size, 0.3, () => -1.2 * screw.lower);
				assert.ok(lowers[lowers.length - 1] < 40 - 0.1, JSON.stringify([lead, lowers.slice(-2)]));
				// A carriage of 100 kg on it, through the thread heavier than the rotor (m > J k^2 tan (1 + mu' tan) / (mu' - tan), 76 kg),
				// turned down with 0.9 times the torque to lower it, has motions of rigid parts that go down; the thread holds it at rest.
				const heavy = await run(lead, size, 0.3, () => -0.9 * screw.lower * 100 / mass, 0, 100);
				assert.ok(Math.abs(heavy[heavy.length - 1] - 40) < 1e-3, JSON.stringify([lead, heavy.slice(-2)]));
			}
		}
	});
});
