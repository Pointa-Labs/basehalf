/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfWorld } from '../../../basehalfWorlds/common/basehalfWorldFormat.js';
import { BaseHalfWorldPhysics, IBaseHalfWorldPhysicsMesh } from '../../../basehalfWorlds/common/basehalfWorldPhysics.js';
import { IBaseHalfWorldPhysicsEngine } from '../../../basehalfWorlds/common/basehalfWorldPhysicsEngine.js';
import { readBaseHalfWorld } from '../../../basehalfWorlds/common/basehalfWorldReader.js';
import { loadBaseHalfWorldPhysics } from '../../../basehalfWorlds/node/basehalfWorldPhysicsLoader.js';
import { baseHalfBoardServoFigures } from '../../common/basehalfBoardActuators.js';
import { BaseHalfBoardModel } from '../../common/basehalfBoardCircuit.js';
import { BaseHalfBoardChipMaker } from '../../common/basehalfBoardRun.js';
import { IBaseHalfWorldRunReport, runBaseHalfWorld } from '../../common/basehalfWorldRun.js';
import { circuitOf, playedChip } from '../common/basehalfBoardTestPlayed.js';
import { boxMesh, meshesOfBoxes } from './basehalfWorldTestPhysics.js';

/**
 * A run that stays physical with light parts, joint friction that acts, also
 * against a person's hand, contact figures that are true, wheels driven alike
 * that turn alike, a fast body that stays whole on its joints, and a run that
 * leaves physics saying so (docs/specs/world-physics.md, criteria 44 to 50 and
 * 54 to 56, D209). The worlds are the smallest that the trials' failures came
 * down to, and scenes with a closed form, each figure worked by hand beside
 * it.
 */
suite('BaseHalf boards: a world stays physical with light parts, its joints\' friction acts, and its contacts\' figures are true (D209)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let engine: IBaseHalfWorldPhysicsEngine;
	suiteSetup(async () => {
		engine = await loadBaseHalfWorldPhysics();
	});

	function world(json: object): IBaseHalfWorld {
		const reading = readBaseHalfWorld(JSON.stringify(json));
		assert.deepStrictEqual(reading.errors, undefined);
		return reading.world!;
	}

	const chip: BaseHalfBoardModel = { is: 'chip', chip: 'atmega328p', clock: 1_000_000, firmware: undefined };
	const firmware = new Uint8Array(2);
	const noChip: BaseHalfBoardChipMaker = () => { throw new Error('No chip runs here.'); };
	/** A micro servo of 0.1765 N·m and 0.1 s for 60 degrees, its pulse from 1000 to 2000 µs over 180 degrees, as the trial's rig's. */
	const servo: BaseHalfBoardModel = { is: 'servo', pulse: [1000, 2000], angle: 180, speed: 0.1, torque: 0.1765 };
	const servoBoard = () => circuitOf({
		J1: [{ is: 'supply', volts: new Map([['L', 5], ['GND', 0]]) }, { L: '5V', GND: 'GND' }],
		U1: [chip, { VCC: '5V', GND: 'GND', PB1: 'S1', PB2: 'S2' }],
		S1: [servo, { SIG: 'S1', VCC: '5V', GND: 'GND' }],
		S2: [servo, { SIG: 'S2', VCC: '5V', GND: 'GND' }]
	});
	/** The width of a servo's pulse for an angle from the middle of its travel, in µs. */
	const width = (degrees: number) => 1500 + degrees * 1000 / 180;
	/** A pulse every 20 ms on each of the two servos' pins, by a script of [from, the first's width, the second's], in steps of 50 µs. */
	const pulses = (script: readonly (readonly [number, number, number])[]): BaseHalfBoardChipMaker => playedChip(['PB1', 'PB2'], 50, (cycle, io) => {
		const now = cycle / 1e6;
		const step = script.filter(each => each[0] <= now).at(-1) ?? script[0];
		io.set('PB1', cycle % 20000 < step[1] ? 'high' : 'low');
		io.set('PB2', cycle % 20000 < step[2] ? 'high' : 'low');
	});
	/** A DC motor of the defaults straight on 6 V from the start: its winding of 6 Ω, its 200 rpm and 0.1 A at no load. */
	const motorBoard = () => circuitOf({
		J1: [{ is: 'supply', volts: new Map([['M', 6], ['GND', 0]]) }, { M: 'VM', GND: 'GND' }],
		M1: [{ is: 'motor' }, { 1: 'VM', 2: 'GND' }]
	});
	/** The defaults' constant, N·m an ampere: 6 V less 0.1 A × 6 Ω over 200 rpm in radians a second; its friction, 0.1 A of it. */
	const k = (6 - 0.1 * 6) / (200 / 60) / (2 * Math.PI);
	const assertPhysical = (report: IBaseHalfWorldRunReport) => assert.deepStrictEqual(report.findings.filter(finding => finding.kind === 'unphysical'), []);

	test('two servos on a gimbal of a stick of 1.25 g and a frame of 0.07 g turn it as they are told, and nothing leaves physics', () => {
		// The trial's thumb on its joystick: the frame turns about y by `jx`, the stick on it about x by `jy`, each joint turned by a
		// servo whose rotor through its gears is 3000 g·cm² at its horn, 0.0003 kg·m², 240,000 times the frame's own inertia.
		// Before D209 the rotor was its joint's body's inertia about the joint's line and in its gyroscopic forces: the stick's
		// spin of jy, carried about jx, went into the axes across in a substep, and the run left physics when jx passed 0 at
		// speed, its joints flipping between their ends and its second servo at -707 degrees of its 180, its report `ok`.
		const objects = [
			{ name: 'frame', steps: [{ name: 'foot', do: 'box', from: [-30, -30, -20], to: [30, 30, -10] }] },
			{ name: 'gimbal', mass: 0.067, turn: { around: 'y', at: [0, 0, 0], angle: 'jx' }, steps: [{ name: 'ring', do: 'box', from: [-4, -7.5, 6], to: [4, 7.5, 7] }] },
			{ name: 'stick', mass: 1.25, turn: [{ around: '-x', at: [0, 0, 0], angle: 'jy' }, { around: 'y', at: [0, 0, 0], angle: 'jx' }], steps: [{ name: 'shaft', do: 'box', from: [-2, -2, 8], to: [2, 2, 27] }] },
			{ name: 'pcb', board: 'rig.board.json' }
		];
		const gimbal = world({
			world: 1,
			parameters: { jx: { value: 0, range: [-20, 20], friction: 0.01 }, jy: { value: 0, range: [-20, 20], friction: 0.01 } },
			objects,
			drives: [{ part: 'pcb.S1', joint: 'jx', per: 360 }, { part: 'pcb.S2', joint: 'jy', per: 360 }]
		});
		const script = [[0, width(0), width(0)], [0.6, width(18), width(0)], [1.4, width(0), width(0)], [2, width(0), width(9)], [2.6, width(-18), width(-9)], [3.2, width(9), width(9)], [3.8, width(0), width(0)]] as const;
		const report = runBaseHalfWorld(gimbal, [{ object: 'pcb', circuit: servoBoard(), firmware }], pulses(script), { engine, meshes: meshesOfBoxes(objects) }, { for: 4.4, presses: [] }, { every: 0.01 });
		assertPhysical(report);
		const at = (joint: string, seconds: number) => report.joints[joint].samples[Math.round(seconds / 0.01)];
		// Each servo turns its joint to where it is told within 0.1 s at the 629 degrees a second 5 V gives its motor (D236), and stands
		// there within its dead band and the droop of its loop against its joint's friction and its gears' (D214): its band is 10 µs of
		// the 1000 of its 180 degrees, 1.8 degrees, and beyond the band its push grows over 5 degrees to the torque it holds on 5 V,
		// 0.2097 N·m, so the friction of 0.01 N·m and its gears' 0.0248 hold it up to 0.0348 / 0.2097 × 5 = 0.83 degrees beyond. Its
		// rotor may carry it on past its band, into its joint's end at 20 degrees, where it stands as its push meets the friction.
		const figures = baseHalfBoardServoFigures({ is: 'servo' });
		const bandAndDroop = 10 / 1000 * 180 + (0.01 + figures.friction) / (figures.torqueConstant * 5 / figures.ohms) * 5;
		for (const [joint, seconds, told] of [['jx', 0.7, 18], ['jx', 1.3, 18], ['jy', 2.1, 9], ['jx', 2.5, 0], ['jy', 2.5, 9], ['jx', 3.1, -18], ['jy', 3.1, -9], ['jx', 3.7, 9], ['jy', 3.7, 9], ['jx', 4.3, 0], ['jy', 4.3, 0]] as const) {
			assert.ok(Math.abs(at(joint, seconds) - told) <= bandAndDroop, `${joint} at ${seconds} s: ${at(joint, seconds)} where told ${told}`);
		}
		const angles = Object.values(report.boards['pcb'].actuators!).map(actuator => (actuator as { angle: number }).angle);
		assert.ok(angles.every(angle => angle >= 0 && angle <= 180), JSON.stringify(angles));
	});

	test('a servo that slams its horn of 1 g up under the tab of a pen of 15 g on a free slide lifts the pen, and nothing leaves physics', () => {
		// The trial's plotter's pen: the horn's corner, 14 mm from its hinge, under the tab 0.05 mm below it, the servo told 20 and
		// -25 degrees each 0.2 s. Before D209 the horn's rotor, 0.0003 kg·m² against the horn's own 1e-8 across its line, was in its
		// gyroscopic forces: the corner's push on the tab tipped the horn across its line, and its spin turned that over in a
		// substep; the run left physics, the horn at both its ends of ±90 degrees, the pen at both of its, and the horn pressing the
		// pen with 110,000 N, its report `ok`.
		const objects = [
			{ name: 'base', steps: [{ name: 'plate', do: 'box', from: [-60, -60, -6], to: [60, 60, 0] }] },
			{ name: 'arm', mass: 1, turn: { around: 'y', at: [22, -8, 38], angle: 'lift' }, steps: [{ name: 'horn', do: 'box', from: [8, -10, 36.5], to: [22, -6, 39.5] }] },
			{ name: 'pen', mass: 15, friction: 0.4, at: [0, 0, 'pz'], steps: [{ name: 'body', do: 'box', from: [-5, -5, 0.1], to: [5, 5, 85] }, { name: 'tab', do: 'box', from: [0, -11, 37.5], to: [12, 0, 39.5] }] },
			{ name: 'pcb', board: 'rig.board.json' }
		];
		const pen = world({
			world: 1,
			parameters: { pz: { value: 2.05, range: [-1, 15], friction: 0.05 }, lift: { value: 0, range: [-90, 90] } },
			objects,
			drives: [{ part: 'pcb.S1', joint: 'lift', per: 360 }]
		});
		const script: [number, number, number][] = [];
		for (let at = 0; at < 4; at += 0.4) {
			script.push([at, width(20), width(0)], [at + 0.2, width(-25), width(0)]);
		}
		const meshes = meshesOfBoxes(objects.map(object => object.name === 'pen' ? { ...object, at: [0, 0, 2.05] } : object));
		const report = runBaseHalfWorld(pen, [{ object: 'pcb', circuit: servoBoard(), firmware }], pulses(script), { engine, meshes }, { for: 4, presses: [] }, { every: 0.01 });
		assertPhysical(report);
		// The horn lifts the pen, which falls back onto the plate between, and neither comes to an end of its range.
		const { pz, lift } = report.joints;
		assert.ok(pz.most > 3 && pz.most < 15 && pz.least > -1 && lift.least > -90 && lift.most < 90, JSON.stringify([pz, lift].map(joint => [joint.least, joint.most])));
		// The horn presses the pen with no more than its servo's stall torque at its corner, 0.1765 N·m over 14 mm, 12.6 N, and
		// what stops the pen's 15 g in a millisecond from the corner's speed, some 0.25 m/s, 3.8 N.
		const pressed = report.contacts!.find(contact => contact.a === 'arm' && contact.b === 'pen')!;
		assert.ok(pressed.force < 12.6 + 3.8, JSON.stringify(report.contacts));
	});

	test('a motor between two loose bodies with no gravity turns them so that their angular momentum stays 0: its rotor turns with its joint, and with neither body', () => {
		// A chassis of 200 g, 80 by 40 by 20 mm, and on it a wheel of 50 g, 60 mm across and 10 wide, on an axle along y through both
		// centres, the defaults' motor turning the wheel from 6 V. Its rotor is 5.54e-4 kg·m² at its shaft, the wheel's joint's
		// armature (D209): the joint comes to its 200 rpm at no load, and the two bodies keep their angular momentum about the axle,
		// 0: the chassis turns the other way by the wheel's inertia over the two's. With the rotor in the wheel's body, as before
		// D209, the chassis turned at (2.25e-5 + 5.54e-4) / (1.1333e-4 + 2.25e-5 + 5.54e-4) = 0.836 of it, as if it pushed the rotor round.
		const floating = world({
			world: 1, gravity: [0, 0, 0],
			parameters: { wheel: 0 },
			objects: [
				{ name: 'chassis', moves: 'free', mass: 200, steps: [{ name: 'block', do: 'box', from: [-40, -20, -10], to: [40, 20, 10] }] },
				{ name: 'wheel', on: 'chassis', mass: 50, turn: { around: 'y', at: [0, 0, 0], angle: 'wheel' }, steps: [{ name: 'disc', do: 'cylinder', from: [0, 25, 0], to: [0, 35, 0], radius: 30 }] },
				{ name: 'pcb', board: 'motor.board.json' }
			],
			drives: [{ part: 'pcb.M1', joint: 'wheel', per: 360 }]
		});
		// The wheel's triangles: a box of its size about its axle. Its body weighs as the cylinder its file gives (D220); it touches nothing.
		const meshes = new Map([['chassis', boxMesh([-40, -20, -10], [40, 20, 10])], ['wheel', boxMesh([-30, 25, -30], [30, 35, 30])]]);
		const report = runBaseHalfWorld(floating, [{ object: 'pcb', circuit: motorBoard(), firmware: undefined }], noChip, { engine, meshes }, { for: 1, presses: [] }, { every: 0.01 });
		assertPhysical(report);
		const wheel = report.joints['wheel'].samples, chassis = report.objects!['chassis'].samples;
		// From 0.2 to 0.4 s, in degrees a second, the joint at its speed and the chassis turned less than half a turn: the joint's,
		// and the chassis's turn about y.
		const joint = (wheel[40] - wheel[20]) / 0.2;
		const turned = (chassis[40][4] - chassis[20][4]) / 0.2;
		assert.ok(Math.abs(joint - 1200) < 0.02 * 1200, `the joint at ${joint} degrees a second`);
		// The wheel's inertia as a cylinder of 30 mm radius, 50 g: m r² / 2 = 2.25e-5 kg·m² about y; the chassis's, 200 g of
		// 80 by 20 mm: m (80² + 20²) / 12 = 1.1333e-4. The chassis turns at -2.25e-5 / 1.3583e-4 = -0.1656 of the joint's speed.
		const share = -2.25e-5 / (2.25e-5 + 1.1333e-4);
		assert.ok(Math.abs(turned / joint - share) < 0.02, `the chassis at ${turned / joint} of the joint's speed, where by hand ${share}`);
		// Its spin-up from rest on its line, ω∞ (t − τ (1 − e^(−t / τ))), ω∞ its 1200 degrees a second and τ = J R / k², J the rotor,
		// 0.05 k² / R, and the two bodies' inertia in series, 2.25e-5 × 1.1333e-4 / 1.3583e-4 kg·m², which the joint turns, within 2%
		// at 0.05 and 0.1 s.
		const rotor = 0.05 * k * k / 6, inSeries = 2.25e-5 * 1.1333e-4 / (2.25e-5 + 1.1333e-4), tau = (rotor + inSeries) * 6 / (k * k);
		for (const seconds of [0.05, 0.1]) {
			const byHand = 1200 * (seconds - tau * (1 - Math.exp(-seconds / tau)));
			const run = wheel[Math.round(seconds / 0.01)];
			assert.ok(Math.abs(run - byHand) < 0.02 * byHand, `the joint at ${run} degrees at ${seconds} s, where by hand ${byHand}`);
		}
	});

	test('two wheels on a chassis that moves free, each turned alike by a motor of its own, turn alike, and the chassis goes straight', () => {
		// A chassis of 200 g on a skid of no friction, and a wheel of 30 g and 60 mm each side of it, 100 mm apart, each turned by
		// a motor of the defaults from one supply of 6 V. Identical bodies under identical forces move alike. Measured through the
		// command with this world: before, the motors' torques sped the light wheels' bodies up and their armatures took it back,
		// and the solver took the two joints in one order, the second seeing the chassis the first had moved; the wheels turned
		// 522.7 and 499.3 degrees in 0.5 s, 4.7% apart, and the chassis turned 4.7 degrees. A motor's torque now turns its
		// rotor, the joint's armature, and the joints are taken forward in one step and backward in the next (D209): 516.71 and
		// 516.55 degrees.
		const objects = [
			{ name: 'floor', friction: 0.8, steps: [{ name: 'slab', do: 'box', from: [-2000, -2000, -10], to: [2000, 2000, 0] }] },
			{ name: 'chassis', moves: 'free', mass: 200, steps: [{ name: 'block', do: 'box', from: [-70, -40, 20], to: [30, 40, 45] }] },
			{ name: 'skid', on: 'chassis', mass: 1, steps: [{ name: 'ball', do: 'sphere', center: [-55, 0, 10], radius: 10 }] },
			{ name: 'wheelL', on: 'chassis', mass: 30, friction: 1, turn: { around: 'y', at: [0, 0, 30], angle: 'wheelL' }, steps: [{ name: 'tyre', do: 'cylinder', from: [0, 45, 30], to: [0, 55, 30], radius: 30 }] },
			{ name: 'wheelR', on: 'chassis', mass: 30, friction: 1, turn: { around: 'y', at: [0, 0, 30], angle: 'wheelR' }, steps: [{ name: 'tyre', do: 'cylinder', from: [0, -55, 30], to: [0, -45, 30], radius: 30 }] },
			{ name: 'pcb', board: 'drive.board.json' }
		];
		const robot = world({
			world: 1,
			parameters: { wheelL: 0, wheelR: 0 },
			pairs: [{ objects: ['skid', 'floor'], friction: 0 }],
			objects,
			drives: [{ part: 'pcb.M1', joint: 'wheelL', per: 360 }, { part: 'pcb.M2', joint: 'wheelR', per: 360 }]
		});
		const twoMotors = circuitOf({
			J1: [{ is: 'supply', volts: new Map([['M', 6], ['GND', 0]]) }, { M: 'VM', GND: 'GND' }],
			M1: [{ is: 'motor' }, { 1: 'VM', 2: 'GND' }],
			M2: [{ is: 'motor' }, { 1: 'VM', 2: 'GND' }]
		});
		// The triangles each body's mass takes: the boxes of the objects' sizes; they touch by their balls, boxes, and cylinders.
		const meshes = new Map([
			['floor', boxMesh([-2000, -2000, -10], [2000, 2000, 0])], ['chassis', boxMesh([-70, -40, 20], [30, 40, 45])], ['skid', boxMesh([-65, -10, 0], [-45, 10, 20])],
			['wheelL', boxMesh([-30, 45, 0], [30, 55, 60])], ['wheelR', boxMesh([-30, -55, 0], [30, -45, 60])]
		]);
		const report = runBaseHalfWorld(robot, [{ object: 'pcb', circuit: twoMotors, firmware: undefined }], noChip, { engine, meshes }, { for: 0.5, presses: [] });
		assertPhysical(report);
		const left = report.joints['wheelL'].end, right = report.joints['wheelR'].end;
		assert.ok(left > 400 && Math.abs(left - right) < 0.01 * left, `the wheels turned ${left} and ${right} degrees`);
		// Its turn about the upright, in degrees, and how far it went aside from its start, in millimetres.
		const chassis = report.objects!['chassis'];
		assert.ok(Math.abs(chassis.turn[2]) < 0.1 && Math.abs(chassis.end[1] - chassis.start[1]) < 1, JSON.stringify(chassis));
	});

	test('a stick that its joint\'s friction holds stands at an angle where gravity\'s torque is less than the friction, and falls where it is more', () => {
		// A stick of 10 g, its centre 50 mm from its hinge: gravity's torque m g d sin θ is 0.004905 sin θ N·m. A friction of
		// 0.0025 N·m holds it below asin(0.0025 / 0.004905) = 30.64 degrees from upright. Before D209 the friction was a motor of the
		// joint solved before its locked axes, which gave back what gravity pushed along the hinge: the stick crept at a speed of its
		// own whatever the friction, 18 degrees to its end in 0.087 s in the trial.
		const stick = (start: number, ends = true) => world({
			world: 1,
			parameters: { tilt: ends ? { value: start, range: [-80, 80], friction: 0.0025 } : { value: start, friction: 0.0025 } },
			objects: [
				{ name: 'frame', steps: [{ name: 'foot', do: 'box', from: [-120, -20, -40], to: [120, 20, -30] }] },
				{ name: 'stick', mass: 10, turn: { around: 'y', at: [0, 0, 0], angle: 'tilt' }, steps: [{ name: 'rod', do: 'box', from: [-2, -2, 0], to: [2, 2, 100] }] }
			]
		});
		// The stick's triangles where it stands at the start, turned about y by its start.
		const meshes = (start: number) => {
			const rod = boxMesh([-2, -2, 0], [2, 2, 100]);
			const [c, s] = [Math.cos(start * Math.PI / 180), Math.sin(start * Math.PI / 180)];
			for (let index = 0; index < rod.positions.length; index += 3) {
				const [x, z] = [rod.positions[index], rod.positions[index + 2]];
				rod.positions[index] = x * c + z * s;
				rod.positions[index + 2] = -x * s + z * c;
			}
			return new Map([['frame', boxMesh([-120, -20, -40], [120, 20, -30])], ['stick', rod]]);
		};
		const held = (start: number, ends = true) => runBaseHalfWorld(stick(start, ends), [], noChip, { engine, meshes: meshes(start) }, { for: 1, presses: [] }).joints['tilt'];
		for (const start of [10, 29.5]) {
			const joint = held(start);
			assert.ok(Math.abs(joint.end - start) < 0.001, `from ${start} degrees it stands at ${joint.end}`);
		}
		// Above it, gravity turns it on: from 35 degrees it falls to its end at 80 within the run.
		assert.strictEqual(held(35).end, 80);
		// A joint without ends takes a friction too, and holds as the same joint with them.
		assert.ok(Math.abs(held(29.5, false).end - 29.5) < 0.001);
	});

	test('a hand turns a joint against its friction, and what its grip and its push give is work from outside the world (D210)', () => {
		// A carriage of 100 g on a slide along x, its joint's friction 0.3 N, gravity across the slide. A grip of 0.5 N toward 150 mm
		// ahead gives its most all the way, and the friction holds 0.3 N of it back: the carriage goes with (0.5 - 0.3) / 0.1 = 2 m/s²,
		// 40 mm in 0.2 s, where a grip that felt no friction took it 100 mm. A grip of 0.25 N, below the friction, moves it not at all.
		const carriage = world({
			world: 1,
			parameters: { x: { value: 20, range: [0, 200], friction: 0.3 } },
			objects: [
				{ name: 'rail', steps: [{ name: 'bar', do: 'box', from: [-50, -40, -30], to: [250, -30, -20] }] },
				{ name: 'carriage', mass: 100, at: ['x', 0, 0], steps: [{ name: 'block', do: 'box', from: [-10, -10, -10], to: [10, 10, 10] }] }
			]
		});
		const meshes = new Map([['rail', boxMesh([-50, -40, -30], [250, -30, -20])], ['carriage', boxMesh([10, -10, -10], [30, 10, 10])]]);
		const pulled = (most: number, seconds: number) => runBaseHalfWorld(carriage, [], noChip, { engine, meshes }, { for: seconds, presses: [] }, { hand: [{ index: 0, at: 0, move: 'x', to: 170, in: 0.05, most }] });
		const moved = pulled(0.5, 0.2);
		const grip = moved.hand![0] as { readonly end: number; readonly force: number };
		assert.ok(Math.abs(grip.end - 20 - 40) < 0.01 * 40 && grip.force === 0.5, JSON.stringify(grip));
		// The grip gave 0.5 N over 40 mm, 0.02 J, of which the carriage holds 0.1 × 0.4² / 2 = 0.008 J: the run stays in physics.
		assertPhysical(moved);
		const held = pulled(0.25, 0.5);
		const weak = held.hand![0] as { readonly end: number; readonly stalled?: number };
		assert.ok(Math.abs(weak.end - 20) < 0.001 && weak.stalled !== undefined, JSON.stringify(weak));
		assert.deepStrictEqual(held.findings.map(finding => [finding.kind, finding.where]), [['stalled', 'hand[0]']]);
		// A push of 1 N for 0.2 s on a free block of 100 g with no gravity: it goes 10 m/s² × 0.2² / 2 = 200 mm, and holds 0.2 J of
		// motion the push gave it, which nothing inside the world could have.
		const free = world({
			world: 1, gravity: [0, 0, 0],
			objects: [{ name: 'block', moves: 'free', mass: 100, steps: [{ name: 'cube', do: 'box', from: [-10, -10, -10], to: [10, 10, 10] }] }]
		});
		const pushed = runBaseHalfWorld(free, [], noChip, { engine, meshes: new Map([['block', boxMesh([-10, -10, -10], [10, 10, 10])]]) }, { for: 0.2, presses: [] }, { hand: [{ index: 0, at: 0, push: 'block', force: [1, 0, 0] }] });
		const push = pushed.hand![0] as { readonly moved: number };
		assert.ok(Math.abs(push.moved - 200) < 0.01 * 200, JSON.stringify(push));
		assertPhysical(pushed);
	});

	test('a free chassis on two wheels hinged to it, tumbling as it falls to 17 m/s, stays whole: the sweep that keeps a fast body from passing through what it meets skips the wheels its joints keep it from touching', () => {
		// A chassis of 140 g with an axle through two wheels of 12 g, 70 mm across, set tumbling about 22 rad/s by a push of 4 N for
		// 20 ms at its top, falls 1.8 s from rest. Rapier sweeps a body that moves free through each step against every body that is not
		// swept, and took its own wheels, which its axle reaches into, for an impact: it held the chassis where it was while the wheels
		// went on, and at 16.5 m/s their hinges came 28.7 mm apart. Without the sweep they keep within 0.003 mm.
		const json = {
			world: 1,
			parameters: { wheelL: { value: 0, friction: 0.001 }, wheelR: { value: 0, friction: 0.001 } },
			objects: [
				{ name: 'chassis', moves: 'free', mass: 140, steps: [{ name: 'body', do: 'box', from: [-11, -33, 26], to: [11, 33, 160] }, { name: 'axle', do: 'box', from: [-1.5, -45, 33.5], to: [1.5, 45, 36.5] }] },
				{ name: 'wheelL', on: 'chassis', mass: 12, turn: { around: 'y', at: [0, 0, 35], angle: 'wheelL' }, steps: [{ name: 'tyre', do: 'cylinder', from: [0, 34, 35], to: [0, 42, 35], radius: 35 }] },
				{ name: 'wheelR', on: 'chassis', mass: 12, turn: { around: 'y', at: [0, 0, 35], angle: 'wheelR' }, steps: [{ name: 'tyre', do: 'cylinder', from: [0, -42, 35], to: [0, -34, 35], radius: 35 }] }
			]
		};
		/** A wheel's triangles: a cylinder of 48 sides along y, from y0 to y1, about the axle. */
		const wheel = (y0: number, y1: number): IBaseHalfWorldPhysicsMesh => {
			const positions: number[] = [], triangles: number[] = [];
			for (let side = 0; side < 48; side++) {
				const angle = 2 * Math.PI * side / 48;
				positions.push(35 * Math.cos(angle), y0, 35 + 35 * Math.sin(angle), 35 * Math.cos(angle), y1, 35 + 35 * Math.sin(angle));
			}
			positions.push(0, y0, 35, 0, y1, 35);
			for (let side = 0; side < 48; side++) {
				const next = (side + 1) % 48;
				triangles.push(2 * side, 2 * next, 2 * side + 1, 2 * next, 2 * next + 1, 2 * side + 1, 96, 2 * next, 2 * side, 97, 2 * side + 1, 2 * next + 1);
			}
			return { positions: new Float32Array(positions), triangles: new Uint32Array(triangles) };
		};
		const meshes = meshesOfBoxes(json.objects);
		meshes.set('wheelL', wheel(34, 42));
		meshes.set('wheelR', wheel(-42, -34));
		const physics = new BaseHalfWorldPhysics({ world: world(json), meshes, actuators: [], engine });
		let apart = 0;
		for (let step = 1; step <= 1800; step++) {
			if (step <= 20) {
				physics.pushObject('chassis', physics.pointOf('chassis', [0, 0, 160]), [4, 0, 0]);
			}
			physics.step();
			// Each hinge's point as the chassis carries it and as its wheel does: one point while the joint holds.
			for (const [name, y] of [['wheelL', 38], ['wheelR', -38]] as const) {
				const onChassis = physics.pointOf('chassis', [0, y, 35]), onWheel = physics.pointOf(name, [0, y, 35]);
				apart = Math.max(apart, Math.hypot(onChassis[0] - onWheel[0], onChassis[1] - onWheel[1], onChassis[2] - onWheel[2]));
			}
		}
		const speed = Math.hypot(...physics.velocityOf('chassis', physics.pointOf('chassis', [0, 0, 93])).linear) / 1000;
		assert.ok(speed > 17 && apart < 0.02, `the chassis at ${speed} m/s, its hinges ${apart} mm apart at the most`);
		// The run of the same world, the push a hand's: no step of it leaves physics.
		const report = runBaseHalfWorld(world(json), [], noChip, { engine, meshes }, { for: 1.8, presses: [] }, { hand: [{ index: 0, at: 0, push: 'chassis', point: [0, 0, 160], force: [4, 0, 0], for: 0.02 }] });
		assertPhysical(report);
		assert.deepStrictEqual([report.ok, report.ran], [true, 1.8]);
	});

	test('a belt that a motor drives against a drag on its joint runs at the speed and draws the current of the motor\'s line', () => {
		// A drag of 2 N on the belt's travel, on a roller of 24 mm: 0.024 N·m at the motor's shaft, with its friction's 0.02578. Its
		// current is 0.1 + 0.024 / k = 0.1931 A, its turning 6 - 6 × 0.1931 = 4.841 V, 18.78 rad/s, 179.3 rpm. Before D209 a driven
		// joint's friction was not given: the motor ran at its no-load 200 rpm on 0.1 A whatever the drag.
		const belt = world({
			world: 1,
			parameters: { belt: { value: 0, friction: 2 } },
			objects: [
				{ name: 'belt', surface: { joint: 'belt', along: [1, 0, 0] }, steps: [{ name: 'top', do: 'box', from: [-300, -50, -10], to: [300, 50, 0] }] },
				{ name: 'pcb', board: 'belt.board.json' }
			],
			drives: [{ part: 'pcb.M1', joint: 'belt', per: 'pi * 24' }]
		});
		const report = runBaseHalfWorld(belt, [{ object: 'pcb', circuit: motorBoard(), firmware: undefined }], noChip, { engine, meshes: new Map([['belt', boxMesh([-300, -50, -10], [300, 50, 0])]]) }, { for: 1, presses: [] });
		const motor = report.boards['pcb'].actuators!['M1'] as { rpm: number; steady?: { amps: number } };
		const amps = 0.1 + 2 * 0.012 / k;
		const rpm = (6 - 6 * amps) / k * 60 / (2 * Math.PI);
		assert.ok(Math.abs(motor.rpm - rpm) < 0.01 * rpm, `${motor.rpm} rpm where by hand ${rpm}`);
		assert.ok(Math.abs(motor.steady!.amps - amps) < 0.01 * amps, `${motor.steady!.amps} A where by hand ${amps}`);
		assertPhysical(report);
	});

	test('a box dropped from 200 mm meets the plate at the speed of its fall, and a box at rest on it, and a block a spring presses on a stop, press with their weight and the spring\'s force', () => {
		// The speed at which two bodies meet is their approach along the contact's line at its point, as the step they first touch in
		// begins: √(2 g h) = √(2 × 9.81 × 0.2) = 1.981 m/s. Before D209 it was the speed of each object's own origin, which for an
		// object written about the world's origin turned with it at its distance: boxes falling less than 0.2 m read 2.4 to 7.2 m/s.
		const dropped = world({
			world: 1,
			objects: [
				{ name: 'plate', steps: [{ name: 'slab', do: 'box', from: [-200, -200, -10], to: [200, 200, 0] }] },
				{ name: 'box', moves: 'free', mass: 100, at: [100, 50, 200], steps: [{ name: 'cube', do: 'box', from: [-20, -20, 0], to: [20, 20, 40] }] },
				{ name: 'resting', moves: 'free', mass: 300, at: [-100, -50, 0], steps: [{ name: 'cube', do: 'box', from: [-20, -20, 0], to: [20, 20, 40] }] }
			]
		});
		const meshes = new Map([['plate', boxMesh([-200, -200, -10], [200, 200, 0])], ['box', boxMesh([80, 30, 200], [120, 70, 240])], ['resting', boxMesh([-120, -70, 0], [-80, -30, 40])]]);
		const report = runBaseHalfWorld(dropped, [], noChip, { engine, meshes }, { for: 0.5, presses: [] });
		const met = report.contacts!.find(contact => contact.b === 'box')!;
		assert.ok(Math.abs(met.speed - 1981) < 0.01 * 1981, JSON.stringify(report.contacts));
		// The box at rest touched from the start, met at no speed, and pressed with its weight, 0.3 × 9.81 = 2.943 N, the solver's
		// impulse over a millisecond.
		const rest = report.contacts!.find(contact => contact.b === 'resting')!;
		assert.deepStrictEqual([rest.from, rest.speed], [[0], 0]);
		assert.ok(Math.abs(rest.force - 2.943) < 0.01 * 2.943, JSON.stringify(rest));
		// A block of 5 g on a slide up, a spring of 0.075 N/mm under it 4 mm shorter than it is free, the keycap of the trial's keypad
		// held at its top by a stop: the stop holds 0.3 N less the block's 0.04905 N, 0.2510 N.
		const keycap = world({
			world: 1,
			parameters: { k: { value: 0, range: [-4, 1] } },
			objects: [
				{ name: 'housing', steps: [{ name: 'floor', do: 'box', from: [-20, -20, -30], to: [20, 20, -26] }] },
				{ name: 'stop', steps: [{ name: 'lip', do: 'box', from: [-20, -20, 10], to: [20, 20, 12] }] },
				{ name: 'cap', mass: 5, at: [0, 0, 'k'], steps: [{ name: 'block', do: 'box', from: [-9, -9, 0], to: [9, 9, 10] }] }
			],
			springs: [{ objects: ['housing', 'cap'], from: [0, 0, -26], to: [0, 0, 0], rate: 0.075, length: 30 }]
		});
		const keycapMeshes = new Map([['housing', boxMesh([-20, -20, -30], [20, 20, -26])], ['stop', boxMesh([-20, -20, 10], [20, 20, 12])], ['cap', boxMesh([-9, -9, 0], [9, 9, 10])]]);
		const pressed = runBaseHalfWorld(keycap, [], noChip, { engine, meshes: keycapMeshes }, { for: 0.5, presses: [] });
		const lip = pressed.contacts!.find(contact => contact.a === 'stop' || contact.b === 'stop')!;
		assert.ok(Math.abs(lip.force - 0.2510) < 0.02 * 0.2510, JSON.stringify(pressed.contacts));
		assertPhysical(report);
		assertPhysical(pressed);
	});

	test('a run that leaves physics says when and in what, and stops there', () => {
		// A spring of 100 N/mm on a block of 1 g rings at 1592 Hz, where the run's millisecond follows a spring to some 300: the step
		// overshoots it by tens of times, and what moves holds tens of joules where its spring held 0.05.
		const stiff = world({
			world: 1, gravity: [0, 0, 0],
			objects: [
				{ name: 'frame', steps: [{ name: 'wall', do: 'box', from: [-60, -10, -10], to: [-50, 10, 10] }] },
				{ name: 'mass', moves: 'free', mass: 1, steps: [{ name: 'block', do: 'box', from: [-5, -5, -5], to: [5, 5, 5] }] }
			],
			springs: [{ objects: ['frame', 'mass'], from: [-50, 0, 0], to: [-5, 0, 0], rate: 100, length: 44 }]
		});
		const meshes = new Map([['frame', boxMesh([-60, -10, -10], [-50, 10, 10])], ['mass', boxMesh([-5, -5, -5], [5, 5, 5])]]);
		const report = runBaseHalfWorld(stiff, [], noChip, { engine, meshes }, { for: 0.2, presses: [] });
		const left = report.findings.filter(finding => finding.kind === 'unphysical');
		assert.deepStrictEqual(left.map(finding => [finding.where, finding.at]), [['mass', 0.001]]);
		assert.match(left[0].message, /^The run left physics at 0\.001 s: what moves holds [0-9.]+ J of motion, where .* could have given it 0 J at the most\. What holds it: mass /);
		assert.deepStrictEqual([report.ok, report.ran], [false, 0.001]);
	});
});
