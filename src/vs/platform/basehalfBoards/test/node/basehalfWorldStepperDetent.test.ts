/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfWorld } from '../../../basehalfWorlds/common/basehalfWorldFormat.js';
import { IBaseHalfWorldPhysicsEngine } from '../../../basehalfWorlds/common/basehalfWorldPhysicsEngine.js';
import { BaseHalfWorldPhysics } from '../../../basehalfWorlds/common/basehalfWorldPhysics.js';
import { readBaseHalfWorld } from '../../../basehalfWorlds/common/basehalfWorldReader.js';
import { loadBaseHalfWorldPhysics } from '../../../basehalfWorlds/node/basehalfWorldPhysicsLoader.js';
import { baseHalfBoardStepperFigures } from '../../common/basehalfBoardActuators.js';
import { IBaseHalfWorldRunReport, runBaseHalfWorld } from '../../common/basehalfWorldRun.js';
import { circuitOf, playedChip } from '../common/basehalfBoardTestPlayed.js';
import { meshesOfBoxes } from './basehalfWorldTestPhysics.js';

/**
 * A stepper's detent (docs/specs/world-physics.md, "A stepper", criteria 97
 * and 98, D253): with its coils carrying nothing, its magnets pull its rotor
 * by -detent sin(steps x), x its angle from the nearest of their places of
 * rest, a full step apart. The typical stepper's 200 full steps and detent of
 * 0.022 N·m (the 17HS4401's) make it a spring of 4.4 N·m a radian near a
 * place, up to 0.022 N·m a quarter of a full step from it.
 */
suite('BaseHalf worlds: a stepper\'s detent is its magnets\' torque, periodic in its rotor\'s angle (D253)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let engine: IBaseHalfWorldPhysicsEngine;
	suiteSetup(async () => {
		engine = await loadBaseHalfWorldPhysics();
	});

	const world = (json: object): IBaseHalfWorld => {
		const reading = readBaseHalfWorld(JSON.stringify(json));
		assert.deepStrictEqual(reading.errors, undefined);
		return reading.world!;
	};
	const figures = baseHalfBoardStepperFigures({ is: 'stepper' });
	const g = 9.81;

	/**
	 * A board whose chip gives its stepper `edges` microsteps of an eighth
	 * forward, one each 2 ms from 1 ms, and disables its driver from `off`
	 * seconds on.
	 */
	const stepping = (edges: number, off: number, inertia?: number) => {
		const circuit = circuitOf({
			J1: [{ is: 'supply', volts: new Map([['M', 24], ['L', 5], ['GND', 0]]) }, { M: 'VM', L: '5V', GND: 'GND' }],
			U1: [{ is: 'chip', chip: 'atmega328p', clock: 1_000_000, firmware: undefined }, { VCC: '5V', GND: 'GND', PD2: 'STEP', PD3: 'DIR', PD4: 'EN' }],
			U2: [{ is: 'stepper', microsteps: 8, ...inertia ? { inertia } : {} }, { STEP: 'STEP', DIR: 'DIR', VM: 'VM', GND: 'GND', EN: 'EN' }]
		});
		const chip = playedChip(['PD2', 'PD3', 'PD4'], 5, (cycle, io) => {
			io.set('PD3', 'high');
			io.set('PD4', cycle / 1e6 >= off ? 'high' : 'low');
			io.set('PD2', cycle < 2000 * edges && Math.floor(cycle / 1000) % 2 === 1 ? 'high' : 'low');
		});
		return { circuit, chip };
	};

	/** A carriage of `kilograms` on an upright slide, moved 8 mm a turn of the stepper's shaft by a screw of no friction, its slide's own friction 0.1 N. */
	const carriage = (kilograms: number, seconds: number): IBaseHalfWorldRunReport => {
		const objects = [
			{ name: 'frame', steps: [{ name: 'back', do: 'box', from: [-60, 30, -20], to: [60, 45, 200] }] },
			{ name: 'carriage', mass: kilograms * 1000, at: [0, 0, 'z'], steps: [{ name: 'plate', do: 'box', from: [-40, 0, 0], to: [40, 10, 60] }] },
			{ name: 'pcb', board: 'drive.board.json', at: [100, 0, -50] }
		];
		const lifting = world({ world: 1, parameters: { z: { value: 40, range: [0, 100], friction: 0.1 } }, objects, drives: [{ part: 'pcb.U2', joint: 'z', per: 8 }] });
		const { circuit, chip } = stepping(0, 0);
		return runBaseHalfWorld(lifting, [{ object: 'pcb', circuit, firmware: new Uint8Array(2) }], chip, { engine, meshes: meshesOfBoxes(objects) }, { for: seconds, presses: [] }, { every: 0.001 });
	};

	/**
	 * A rotor of `inertia` g·cm² on a joint that moves no body, its magnets on from the start, and a torque on its shaft each step:
	 * its angle (radians) and speed (radians a second) at each step.
	 */
	const rotorAlone = (inertia: number, seconds: number, torque: (step: number) => number, from = 0, friction = 0) => {
		const turning = world({ world: 1, parameters: { spin: { value: 0, range: [-1e6, 1e6] } }, objects: [{ name: 'frame', steps: [{ name: 'foot', do: 'box', from: [-10, -10, -10], to: [10, 10, 0] }] }] });
		const physics = new BaseHalfWorldPhysics({ world: turning, meshes: meshesOfBoxes([]), actuators: [{ name: 'M1', drives: [{ joint: 'spin', per: 360 }], rotor: inertia * 1e-7 }], engine });
		const angles: number[] = [], speeds: number[] = [];
		physics.shaftFriction(0, friction);
		for (let step = 0; step < seconds * 1000; step++) {
			physics.detent(0, step >= from ? { torque: figures.detent, steps: figures.steps } : undefined);
			physics.torque(0, torque(step));
			physics.step();
			angles.push(physics.shaft(0).angle);
			speeds.push(physics.shaft(0).speed);
		}
		const notes = physics.notes.map(note => note.message);
		physics.dispose();
		return { angles, speeds, notes };
	};

	test('a rotor that passes its magnets\' places keeps its mean speed, and they give it no energy', () => {
		// Frictionless rotors of 54 and 540 g·cm², brought to 150 turns a minute in 0.1 s and then let go with their coils off: their
		// energy, 6.7e-4 and 6.7e-3 J of motion, is more than the magnets' barrier, 2 x 0.022 / 200 = 2.2e-4 J. Over 2 s they go at
		// the mean speed of their energy over a full step, within 0.1%, and never faster, so their energy never grows.
		for (const inertia of [54, 540]) {
			const top = 150 / 60 * 2 * Math.PI, push = inertia * 1e-7 * top / 0.1;
			const { speeds, angles } = rotorAlone(inertia, 2.1, step => step < 100 ? push : 0, 100);
			// The push gives it `top` by the end of its 100 steps; the shaft's speed the step reports is its mean over the step.
			const energy = inertia * 1e-7 * top ** 2 / 2 - figures.detent / figures.steps * Math.cos(figures.steps * angles[99]);
			const mean = (angles[angles.length - 1] - angles[angles.length - 501]) / 0.5;
			assert.ok(Math.abs(mean / meanSpeed(inertia * 1e-7, energy) - 1) < 0.001, `${inertia}: ${mean} against ${meanSpeed(inertia * 1e-7, energy)}`);
			assert.ok(speeds.slice(101).every(speed => Math.abs(speed) <= Math.abs(speeds[100]) * (1 + 1e-9)), `${inertia}: ${Math.max(...speeds.slice(101))} against ${speeds[100]}`);
		}
		// At 30 turns a minute the 54 g·cm² rotor's energy, 2.7e-5 J, is less than the barrier: the magnets hold it, it swings in
		// the hollow it was let go in, and its energy of motion and in the magnets never grows.
		const slow = rotorAlone(54, 1.1, step => step < 100 ? 54e-7 * Math.PI / 0.1 : 0, 100);
		const energy = (step: number) => 54e-7 * slow.speeds[step] ** 2 / 2 - figures.detent / figures.steps * Math.cos(figures.steps * slow.angles[step]);
		const place = Math.round(slow.angles[100] * figures.steps / (2 * Math.PI)) * 2 * Math.PI / figures.steps;
		assert.ok(slow.angles.slice(100).every(angle => Math.abs(angle - place) < Math.PI / figures.steps), `${slow.angles.slice(-3)} about ${place}`);
		assert.ok(slow.speeds.slice(101).every((_, step) => energy(step + 101) <= energy(100) + 1e-9), `${energy(100)} ${Math.max(...slow.speeds.slice(101).map((_, step) => energy(step + 101)))}`);
	});

	/** The mean speed over a full step of a rotor of `inertia` kg·m² whose energy of motion and in its magnets is `energy` J: a full step over the time it takes, by Simpson's rule. */
	const meanSpeed = (inertia: number, energy: number) => {
		const barrier = figures.detent / figures.steps, parts = 2000, step = 2 * Math.PI / figures.steps / parts;
		let time = 0;
		for (let part = 0; part <= parts; part++) {
			const weight = part === 0 || part === parts ? 1 : part % 2 ? 4 : 2;
			time += weight / Math.sqrt(2 * (energy + barrier * Math.cos(figures.steps * part * step)) / inertia);
		}
		return 2 * Math.PI / figures.steps / (time * step / 3);
	};

	test('a rotor that passes its magnets\' places goes at the mean speed of its energy, and is caught where its energy comes to their barrier', () => {
		// A frictionless rotor of 54 g·cm² spun up in 74 steps to where its energy of motion is the barrier, 0.022 / 200 J, and let
		// go about the top between two places: its energy is about twice the barrier, and it turns on at the mean speed of that
		// energy over a full step, 81.7 turns a minute at twice the barrier exactly, between its 61 at a top and 105 at a place.
		const barrier = figures.detent / figures.steps, inertia = 54e-7;
		const top = Math.sqrt(2 * barrier / inertia);
		const free = rotorAlone(54, 2.074, step => step < 74 ? inertia * top / 0.074 : 0, 74);
		const energy = inertia * top ** 2 / 2 - barrier * Math.cos(figures.steps * free.angles[73]);
		assert.ok(Math.abs(energy / (2 * barrier) - 1) < 0.02, `${energy / barrier} barriers`);
		const turned = free.angles[free.angles.length - 1] - free.angles[1073];
		assert.ok(Math.abs(turned / meanSpeed(inertia, energy) - 1) < 0.005, `${turned} against ${meanSpeed(inertia, energy)} radians a second`);
		assert.ok(Math.abs(meanSpeed(inertia, 2 * barrier) * 30 / Math.PI - 81.7) < 0.05, `${meanSpeed(inertia, 2 * barrier) * 30 / Math.PI}`);
		// With 0.002 N·m of friction, let go at 150 turns a minute: it turns until the friction has taken all its energy above the
		// barrier, (E - B) / 0.002 radians, and stops within a full step of there.
		const fast = 150 / 60 * 2 * Math.PI;
		const slowing = rotorAlone(54, 1.6, step => step < 100 ? inertia * fast / 0.1 + 0.002 : 0, 100, 0.002);
		const had = inertia * slowing.speeds[99] ** 2 / 2 - barrier * Math.cos(figures.steps * slowing.angles[99]);
		const went = slowing.angles[slowing.angles.length - 1] - slowing.angles[99];
		assert.ok(slowing.speeds.slice(-100).every(speed => speed === 0 || Math.abs(speed) < 1e-6) || Math.abs(slowing.angles[slowing.angles.length - 1] - slowing.angles[slowing.angles.length - 100]) < 1e-6, `${slowing.speeds.slice(-3)}`);
		assert.ok(Math.abs(went - (had - barrier) / 0.002) < 2 * Math.PI / figures.steps, `${went} against ${(had - barrier) / 0.002} radians`);
	});

	test('a rotor of any inertia is held by its whole detent, and none of it is taken away', () => {
		// A rotor of 0.5 g·cm², whose magnets ring it some 9,400 times a second, far faster than a step of 1 ms: a load of 0.01 N·m,
		// less than its detent of 0.022, turns it to where the sine meets it, asin(0.01 / 0.022) / 200 radians, and it stands there; a
		// load of 0.03 N·m turns it on. Nothing is said of its magnets in the notes.
		const held = rotorAlone(0.5, 0.3, () => -0.01);
		const at = -Math.asin(0.01 / figures.detent) / figures.steps;
		assert.ok(held.angles.slice(-50).every(angle => Math.abs(angle - at) < 0.02 * Math.abs(at)), `${held.angles.slice(-3)} against ${at}`);
		assert.ok(!held.notes.some(note => note.includes('detent')), JSON.stringify(held.notes));
		const turned = rotorAlone(0.5, 0.3, () => -0.03);
		assert.ok(turned.angles[turned.angles.length - 1] < -2 * Math.PI, `${turned.angles[turned.angles.length - 1]}`);
	});

	test('criterion 97: with its coils off, a carriage stands where the magnets\' torque meets its load, and a heavier one falls with nothing taken by them over whole full steps', () => {
		// 1 kg at 8 mm a turn turns the shaft back with 0.01249 N·m, 0.568 of its detent: it sinks to sin(200 x) = 0.568, x = 3.018e-3
		// radians of its shaft, 3.843 µm of the carriage, within what the slide's friction of 0.1 N, 1.27e-4 N·m at the shaft, holds.
		const lead = 0.008, perRadian = lead / (2 * Math.PI);
		const light = carriage(1, 0.5);
		const load = 1 * g * perRadian;
		const at = (torque: number) => Math.asin(torque / figures.detent) / figures.steps * perRadian * 1000;
		const sunk = 40 - light.joints['z'].end;
		assert.ok(sunk >= at(load - 0.1 * perRadian) && sunk <= at(load + 0.1 * perRadian), `${sunk} mm, ${at(load)} mm`);
		// 2 kg turns it back with 0.02498 N·m, more than its detent: it falls, and what it gives up is what its rotor, its carriage, and
		// the slide's friction take; the magnets give back over each full step what they take in it, at most 2 detent / steps between.
		const heavy = carriage(2, 0.1);
		const z = heavy.joints['z'].samples;
		const n = z.length - 2;
		const fell = (40 - z[n]) / 1000;
		assert.ok(fell > 0.01, `${fell} m`);
		const speed = (z[n + 1] - z[n - 1]) / 1000 / 0.002;
		const inertia = 2 + figures.rotor / (perRadian * perRadian);
		const given = (2 * g - 0.1) * fell, kept = inertia * speed * speed / 2;
		assert.ok(given - kept >= 0 && given - kept <= 1.1 * 2 * figures.detent / figures.steps, `${given} J given, ${kept} J kept`);
	});

	test('criterion 97: a carriage on a lead screw whose driver idles off stands or falls by its thread and its stepper\'s magnets', () => {
		// A Tr8 of 0.15 (D252): its load turns a Tr8x8 back with F d2/2 (l - pi mu' d2) / (pi d2 + mu' l), 0.00679 N·m a kilogram. 2 kg,
		// 0.0136 N·m, is 0.62 of the detent: let go at a place, its rotor turns past where the magnets meet its load, at most to where
		// they took all the load gave, back torque times angle = detent (1 - cos x) / steps, and stands there, as they cannot raise it
		// back through the thread (it takes 0.0377 N·m). 5 kg, 0.0339 N·m, is more than the detent: it falls. A Tr8x2 locks itself, and
		// holds 5 kg with nothing turning it.
		const screw = (kilograms: number, per: number, size: string): IBaseHalfWorldRunReport => {
			const objects = [
				{ name: 'frame', steps: [{ name: 'back', do: 'box', from: [-60, 30, -20], to: [60, 45, 200] }] },
				{ name: 'screw', steps: [{ name: 'rod', do: 'box', from: [-4, 16, 0], to: [4, 24, 180] }] },
				{ name: 'carriage', mass: kilograms * 1000, at: [0, 0, 'z'], steps: [{ name: 'plate', do: 'box', from: [-40, 0, 0], to: [40, 10, 60] }] },
				{ name: 'pcb', board: 'drive.board.json', at: [100, 0, -50] }
			];
			const lifting = world({ world: 1, parameters: { z: { value: 40, range: [0, 100] } }, objects, pairs: [{ objects: ['screw', 'carriage'], friction: 0.15 }], drives: [{ part: 'pcb.U2', joint: 'z', per, thread: { size, screw: 'screw', nut: 'carriage' } }] });
			const { circuit, chip } = stepping(0, 0);
			return runBaseHalfWorld(lifting, [{ object: 'pcb', circuit, firmware: new Uint8Array(2) }], chip, { engine, meshes: meshesOfBoxes(objects) }, { for: 0.3, presses: [] });
		};
		const lead = 0.008, d2 = 0.007, lambda = Math.atan(lead / (Math.PI * d2));
		const mu = 0.15 / Math.cos(Math.atan(Math.tan(15 * Math.PI / 180) * Math.cos(lambda)));
		const back = 2 * g * d2 / 2 * (lead - Math.PI * mu * d2) / (Math.PI * d2 + mu * lead) / figures.detent;
		let most = Math.asin(back);
		while (back * most > 1 - Math.cos(most)) {
			most += 1e-4;
		}
		const millimetres = (x: number) => x / figures.steps / (2 * Math.PI) * 8;
		const stands = screw(2, 8, 'Tr8x2');
		const sunk = 40 - stands.joints['z'].end;
		assert.ok(sunk >= millimetres(Math.asin(back)) && sunk <= millimetres(most), `${sunk} mm, from ${millimetres(Math.asin(back))} to ${millimetres(most)}`);
		const falls = screw(5, 8, 'Tr8x2');
		assert.ok(40 - falls.joints['z'].end > 5, `${falls.joints['z'].end} mm`);
		const locks = screw(5, 2, 'Tr8x2');
		assert.ok(Math.abs(40 - locks.joints['z'].end) < 1e-3, `${locks.joints['z'].end} mm`);
	});

	test('criterion 98: a rotor its coils left between two places goes to the nearer, a full step apart', () => {
		// A disc on an upright hinge, its bearing's friction 0.002 N·m: its coils hold it at 3 or 5 eighths of a full step and let it go.
		const objects = [
			{ name: 'frame', steps: [{ name: 'foot', do: 'box', from: [-100, -100, -60], to: [100, 100, -50] }] },
			{ name: 'disc', mass: 20, turn: { around: 'z', at: [0, 0, 0], angle: 'shaft' }, steps: [{ name: 'plate', do: 'box', from: [-15, -15, 0], to: [15, 15, 5] }] },
			{ name: 'pcb', board: 'drive.board.json', at: [60, 0, -50] }
		];
		const turning = world({ world: 1, parameters: { shaft: { value: 0, friction: 0.002 } }, objects, drives: [{ part: 'pcb.U2', joint: 'shaft', per: 360 }] });
		const full = 360 / figures.steps;
		const within = Math.asin(0.002 / figures.detent) / figures.steps * 180 / Math.PI;
		for (const [edges, place] of [[3, 0], [5, full]] as const) {
			const { circuit, chip } = stepping(edges, 0.05);
			const report = runBaseHalfWorld(turning, [{ object: 'pcb', circuit, firmware: new Uint8Array(2) }], chip, { engine, meshes: meshesOfBoxes(objects) }, { for: 0.2, presses: [] }, { every: 0.001 });
			const shaft = report.joints['shaft'];
			// Held by its coils, it stands at its microsteps; let go, the magnets take it to the nearer place, and it stays there.
			assert.ok(Math.abs(shaft.samples[45] - edges * full / 8) < 0.05, `${edges}: ${shaft.samples[45]} degrees held`);
			assert.ok(Math.abs(shaft.end - place) <= within, `${edges}: ${shaft.end} degrees, ${place} within ${within}`);
		}
		// A rotor of 0.5 g·cm² that moves nothing, its coils off at 3 eighths of a full step: its whole detent takes it back to its place.
		const alone = world({ world: 1, parameters: { spin: { value: 0, range: [-360, 360] } }, objects: objects.filter(object => object.name !== 'disc'), drives: [{ part: 'pcb.U2', joint: 'spin', per: 360 }] });
		const { circuit, chip } = stepping(3, 0.05, 0.5);
		const light = runBaseHalfWorld(alone, [{ object: 'pcb', circuit, firmware: new Uint8Array(2) }], chip, { engine, meshes: meshesOfBoxes(objects) }, { for: 0.2, presses: [] }, { every: 0.001 });
		assert.ok(!light.notes?.some(note => note.startsWith('The detent of ')), JSON.stringify(light.notes));
		assert.ok(Math.abs(light.joints['spin'].end) < 0.01 * full, `${light.joints['spin'].end}`);
	});
});
