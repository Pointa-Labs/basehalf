/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfWorld } from '../../../basehalfWorlds/common/basehalfWorldFormat.js';
import { IBaseHalfWorldPhysicsMesh } from '../../../basehalfWorlds/common/basehalfWorldPhysics.js';
import { IBaseHalfWorldPhysicsEngine } from '../../../basehalfWorlds/common/basehalfWorldPhysicsEngine.js';
import { readBaseHalfWorld } from '../../../basehalfWorlds/common/basehalfWorldReader.js';
import { loadBaseHalfWorldPhysics } from '../../../basehalfWorlds/node/basehalfWorldPhysicsLoader.js';
import { BaseHalfBoardModel, IBaseHalfBoardCircuit } from '../../common/basehalfBoardCircuit.js';
import { BaseHalfBoardChipMaker } from '../../common/basehalfBoardRun.js';
import { IBaseHalfWorldRunReport, runBaseHalfWorld, startBaseHalfWorldRun } from '../../common/basehalfWorldRun.js';
import { circuitOf, playedChip } from '../common/basehalfBoardTestPlayed.js';

/**
 * The actuators of a world's boards under physics (docs/specs/world-physics.md,
 * criteria 6 to 9 and 12), their chips played by a script and their bodies
 * boxes: a DC motor that lifts a load, a motor stalled by a block, a stepper
 * within its torque and beyond it, a servo, a belt that carries a box and
 * slips beneath it, and the same run twice. The figures are worked by hand
 * beside each.
 */
suite('BaseHalf boards: the actuators of a world under physics (D193)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let engine: IBaseHalfWorldPhysicsEngine;
	suiteSetup(async () => {
		engine = await loadBaseHalfWorldPhysics();
	});

	/** The triangles of a box from one corner to the other, in millimetres, facing out. */
	function boxMesh(from: readonly [number, number, number], to: readonly [number, number, number]): IBaseHalfWorldPhysicsMesh {
		const [x0, y0, z0] = from, [x1, y1, z1] = to;
		const corners = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
		const triangles = [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7];
		return { positions: new Float32Array(corners.flat()), triangles: new Uint32Array(triangles) };
	}

	function world(json: object): IBaseHalfWorld {
		const reading = readBaseHalfWorld(JSON.stringify(json));
		assert.deepStrictEqual(reading.errors, undefined);
		return reading.world!;
	}

	const chip: BaseHalfBoardModel = { is: 'chip', chip: 'atmega328p', clock: 1_000_000, firmware: undefined };
	const firmware = new Uint8Array(2);
	const supply = (volts = 6): [BaseHalfBoardModel, Record<string, string>] => [{ is: 'supply', volts: new Map([['M', volts], ['L', 5], ['GND', 0]]) }, { M: 'VM', L: '5V', GND: 'GND' }];
	/** A board whose supply drives its motor straight, from the start: no chip, no driver. */
	const motorBoard = (model: BaseHalfBoardModel = { is: 'motor' }): IBaseHalfBoardCircuit => circuitOf({ J1: supply(), M1: [model, { 1: 'VM', 2: 'GND' }] });
	const noChip: BaseHalfBoardChipMaker = () => { throw new Error('No chip runs here.'); };

	/** A frame below everything, a carriage of 100 mm of steel's 8 g a cubic centimetre, 8 kg, and the board, its carriage on the joint `z` up or `x` along. */
	const lift = (along: 'x' | 'z', extra: object[] = []) => world({
		world: 1,
		parameters: { z: { value: 0, range: [0, 400] } },
		objects: [
			{ name: 'frame', steps: [{ name: 'foot', do: 'box', from: [-300, -300, -20], to: [300, 300, -10] }] },
			{ name: 'carriage', density: 8, at: along === 'z' ? [0, 0, 'z'] : ['z', 0, 0], steps: [{ name: 'block', do: 'box', from: [-50, -50, 0], to: [50, 50, 100] }] },
			...extra,
			{ name: 'pcb', board: 'lift.board.json' }
		],
		drives: [{ part: 'pcb.M1', joint: 'z', per: 8 }]
	});
	const liftMeshes = (extra: Record<string, IBaseHalfWorldPhysicsMesh> = {}) => new Map(Object.entries({ frame: boxMesh([-300, -300, -20], [300, 300, -10]), carriage: boxMesh([-50, -50, 0], [50, 50, 100]), ...extra }));

	test('a DC motor that lifts a load runs slower and draws more current than unloaded, on its torque line worked by hand', () => {
		// The defaults: a winding of 6 Ω, a constant of 0.25783 N·m an ampere, a friction of 0.025783 N·m.
		const k = (6 - 0.1 * 6) / (200 / 60) / (2 * Math.PI);
		const unloaded = runBaseHalfWorld(lift('x'), [{ object: 'pcb', circuit: motorBoard(), firmware: undefined }], noChip, { engine, meshes: liftMeshes() }, { for: 1, presses: [] });
		const free = unloaded.boards['pcb'].actuators!['M1'] as { rpm: number; steady?: { amps: number } };
		// Along a slide, nothing loads it but its friction: 200 rpm on 0.1 A.
		assert.ok(Math.abs(free.rpm - 200) <= 0.02 * 200, JSON.stringify(free));
		assert.ok(Math.abs(free.steady!.amps - 0.1) <= 0.002, JSON.stringify(free));
		// Up a lead screw of 8 mm, 8 kg weigh 78.48 N: 0.09992 N·m at the shaft. Its current is 0.1 + 0.09992 / k = 0.4876 A, its
		// turning 6 - 6 × 0.4876 = 3.075 V, 11.93 rad/s, 113.9 rpm.
		const loaded = runBaseHalfWorld(lift('z'), [{ object: 'pcb', circuit: motorBoard(), firmware: undefined }], noChip, { engine, meshes: liftMeshes() }, { for: 1, presses: [] });
		const held = loaded.boards['pcb'].actuators!['M1'] as { rpm: number; steady?: { amps: number } };
		const load = 8 * 9.81 * 0.008 / (2 * Math.PI);
		const amps = 0.1 + load / k;
		const rpm = (6 - 6 * amps) / k * 60 / (2 * Math.PI);
		assert.ok(Math.abs(held.rpm - rpm) <= 0.02 * rpm, `${held.rpm} rpm where by hand ${rpm}`);
		assert.ok(Math.abs(held.steady!.amps - amps) <= 0.02 * amps, `${held.steady!.amps} A where by hand ${amps}`);
		assert.ok(held.rpm < free.rpm && held.steady!.amps > free.steady!.amps);
		// The carriage rose at 113.9 rpm × 8 mm a turn: 15.19 mm/s once it came to speed.
		assert.ok(loaded.joints['z'].end > 0.9 * 15.19 * 0.8 && loaded.joints['z'].end < 15.19, String(loaded.joints['z'].end));
		assert.deepStrictEqual([loaded.ok, loaded.findings], [true, []]);
	});

	test('a gearbox is held to the torque it passes to its load, not to what speeds up its motor\'s own rotor (D195)', () => {
		// A gearbox rated 0.05 N·m. At the start, along a slide, the motor gives its stall torque of 0.258 N·m, nearly all of
		// which speeds up its own rotor of 5.54 × 10⁻⁴ kg·m²: what speeds up the carriage of 8 kg through a screw of 8 mm, its
		// 1.3 × 10⁻⁵ kg·m² at the shaft, passes the gearbox, some 0.005 N·m. That is no finding.
		const rated: BaseHalfBoardModel = { is: 'motor', rated: 0.05 };
		const along = runBaseHalfWorld(lift('x'), [{ object: 'pcb', circuit: motorBoard(rated), firmware: undefined }], noChip, { engine, meshes: liftMeshes() }, { for: 0.5, presses: [] });
		assert.deepStrictEqual(along.findings, []);
		// Up the screw the gearbox passes the weight's 0.0999 N·m from the start, held over 10 ms: more than its 0.05.
		const up = runBaseHalfWorld(lift('z'), [{ object: 'pcb', circuit: motorBoard(rated), firmware: undefined }], noChip, { engine, meshes: liftMeshes() }, { for: 0.5, presses: [] });
		assert.deepStrictEqual(up.findings.map(finding => [finding.kind, finding.where]), [['over rating', 'pcb.M1']]);
		const passed = Number(/passes its load ([0-9.]+) N·m through its gearbox over 10 ms/.exec(up.findings[0].message)?.[1]);
		assert.ok(Math.abs(passed - 0.0999) <= 0.1 * 0.0999, up.findings[0].message);
	});

	test('a DC motor whose carriage meets a block stalls by the block, drawing its stall current', () => {
		const blocked = lift('x', [{ name: 'block', steps: [{ name: 'wall', do: 'box', from: [70, -60, 0], to: [90, 60, 100] }] }]);
		const report = runBaseHalfWorld(blocked, [{ object: 'pcb', circuit: motorBoard(), firmware: undefined }], noChip, { engine, meshes: liftMeshes({ block: boxMesh([70, -60, 0], [90, 60, 100]) }) }, { for: 2, presses: [] });
		// The carriage's face at 50 meets the block at 70: the joint stands at 20, and the contact gives a little under the
		// motor's push of some 180 N.
		assert.ok(Math.abs(report.joints['z'].end - 20) <= 0.2, String(report.joints['z'].end));
		const stalled = report.findings.find(finding => finding.kind === 'stalled');
		assert.ok(stalled, JSON.stringify(report.findings));
		assert.strictEqual(stalled.where, 'pcb.M1');
		// Its stall current: 6 V over its winding of 6 Ω, less what the little it still turns against the block makes.
		assert.match(stalled.message, /block, which carriage meets, holds it, and its shaft turned less than a tenth of a degree in 0\.2 s, drawing (0\.99\d*|1) A/);
		assert.ok(report.contacts!.some(contact => contact.a === 'carriage' && contact.b === 'block' || contact.a === 'block' && contact.b === 'carriage'), JSON.stringify(report.contacts));
		assert.strictEqual(report.ok, false);
	});

	/** A printer's axis: a carriage of 1 kg on a belt of 40 mm a turn, a stepper at a sixteenth that its chip steps at a rate, toward 0 or up. */
	const axisBoard = (): IBaseHalfBoardCircuit => circuitOf({
		J1: supply(12),
		U1: [chip, { VCC: '5V', GND: 'GND', PD2: 'STEP', PD3: 'DIR' }],
		U2: [{ is: 'stepper', microsteps: 16 }, { STEP: 'STEP', DIR: 'DIR', VM: 'VM', GND: 'GND' }]
	});
	/** A chip that steps at `hertz` of full steps' sixteenths, forward. */
	const stepping = (hertz: number): BaseHalfBoardChipMaker => playedChip(['PD2', 'PD3'], Math.round(1e6 / hertz / 2), (cycle, io) => {
		if (cycle === 0) {
			io.set('PD3', 'high');
		}
		io.set('PD2', io.state('PD2') === 'high' ? 'low' : 'high');
	});
	const axis = (density: number, along: 'x' | 'z', extra: object[] = []) => world({
		world: 1,
		parameters: { x: { value: 0, range: [0, 1000] } },
		objects: [
			{ name: 'frame', steps: [{ name: 'foot', do: 'box', from: [-300, -300, -20], to: [300, 300, -10] }] },
			{ name: 'carriage', density, at: along === 'z' ? [0, 0, 'x'] : ['x', 0, 0], steps: [{ name: 'block', do: 'box', from: [-50, -50, 0], to: [50, 50, 100] }] },
			...extra,
			{ name: 'pcb', board: 'axis.board.json' }
		],
		drives: [{ part: 'pcb.U2', joint: 'x', per: 40 }]
	});

	test('a stepper within its torque follows every step; one driven into a block loses steps by the block', () => {
		// 4 kHz of sixteenths is 1.25 turns a second, 50 mm/s on a belt of 40 mm: in 0.5 s, 2000 steps, 25 mm.
		const free = runBaseHalfWorld(axis(1, 'x'), [{ object: 'pcb', circuit: axisBoard(), firmware }], stepping(4000), { engine, meshes: liftMeshes() }, { for: 0.5, presses: [] });
		const stepper = free.boards['pcb'].actuators!['U2'] as { steps: { forward: number }; lost: number };
		assert.strictEqual(stepper.lost, 0);
		const told = stepper.steps.forward * 40 / 3200;
		assert.ok(Math.abs(free.joints['x'].end - told) <= 0.1, `${free.joints['x'].end} mm where it was told ${told}`);
		assert.deepStrictEqual(free.findings, []);
		// A block 10 mm before the carriage's face holds it: the told place runs on, and the rotor falls back by four full steps at a time.
		const blocked = runBaseHalfWorld(axis(1, 'x', [{ name: 'block', steps: [{ name: 'wall', do: 'box', from: [60, -60, 0], to: [80, 60, 100] }] }]), [{ object: 'pcb', circuit: axisBoard(), firmware }], stepping(4000), { engine, meshes: liftMeshes({ block: boxMesh([60, -60, 0], [80, 60, 100]) }) }, { for: 0.5, presses: [] });
		assert.ok(Math.abs(blocked.joints['x'].end - 10) <= 0.2, String(blocked.joints['x'].end));
		const lost = blocked.findings.find(finding => finding.kind === 'lost steps');
		assert.ok(lost, JSON.stringify(blocked.findings));
		assert.match(lost.message, /block, which carriage meets,/);
		const steps = blocked.boards['pcb'].actuators!['U2'] as { lost: number };
		// Each fall is four full steps, 64 sixteenths.
		assert.ok(steps.lost > 0 && steps.lost % 64 === 0, String(steps.lost));
	});

	test('a stepper that lifts a load beyond its torque at its speed loses steps by its load', () => {
		// 0.4 N·m through a belt of 40 mm a turn pulls 62.8 N at rest: 1 kg is lifted, and 10 kg, 98 N, is not.
		const light = runBaseHalfWorld(axis(1, 'z'), [{ object: 'pcb', circuit: axisBoard(), firmware }], stepping(2000), { engine, meshes: liftMeshes() }, { for: 0.5, presses: [] });
		assert.deepStrictEqual([(light.boards['pcb'].actuators!['U2'] as { lost: number }).lost, light.findings], [0, []]);
		const heavy = runBaseHalfWorld(axis(10, 'z'), [{ object: 'pcb', circuit: axisBoard(), firmware }], stepping(2000), { engine, meshes: liftMeshes() }, { for: 0.5, presses: [] });
		const lost = heavy.findings.find(finding => finding.kind === 'lost steps');
		assert.ok(lost, JSON.stringify(heavy.findings));
		assert.match(lost.message, /its load holds its rotor/);
		assert.ok(heavy.joints['x'].end < 5, String(heavy.joints['x'].end));
	});

	test('a servo turns an arm to the angle its pulse asks at its speed, and holds it', () => {
		const arm = world({
			world: 1,
			parameters: { arm: { value: 0, range: [-90, 90] } },
			objects: [
				{ name: 'frame', steps: [{ name: 'foot', do: 'box', from: [-300, -300, -20], to: [300, 300, -10] }] },
				// An arm of 100 by 10 by 4 mm of plastic, about z through its end: it turns in the plane, where gravity does not load it.
				{ name: 'horn', density: 1.24, turn: { around: 'z', at: [0, 0, 0], angle: 'arm' }, steps: [{ name: 'bar', do: 'box', from: [0, -5, 0], to: [100, 5, 4] }] },
				{ name: 'pcb', board: 'arm.board.json' }
			],
			drives: [{ part: 'pcb.S1', joint: 'arm', per: 360 }]
		});
		const board = circuitOf({ J1: supply(), U1: [chip, { VCC: '5V', GND: 'GND', PB1: 'SIG' }], S1: [{ is: 'servo' }, { SIG: 'SIG', VCC: '5V', GND: 'GND' }] });
		// A pulse of 1800 µs every 20 ms: (1800 - 544) / 1856 of 180 degrees, 121.81, so 31.81 from the middle its joint starts at.
		const pulses = playedChip(['PB1'], 100, (cycle, io) => io.set('PB1', cycle % 20000 < 1800 ? 'high' : 'low'));
		const report = runBaseHalfWorld(arm, [{ object: 'pcb', circuit: board, firmware }], pulses, { engine, meshes: new Map([['frame', boxMesh([-300, -300, -20], [300, 300, -10])], ['horn', boxMesh([0, -5, 0], [100, 5, 4])]]) }, { for: 0.5, presses: [] });
		const target = (1800 - 544) / 1856 * 180 - 90;
		// Within its dead band of 10 µs of the 1856 of its travel, 0.97 degrees: its push ends at the band's edge, and its motor brakes
		// the arm as it coasts on (D214); at the 629 degrees a second 5 V gives its motor (D236) it coasts across its band, to within
		// it on the far side. Its gears' friction holds it where its push no longer passes it.
		const band = 10 / 1856 * 180;
		const end = report.joints['arm'].end;
		assert.ok(Math.abs(end - target) <= band, `${end} where it is told ${target}, its band ${band}`);
		// At 629 degrees a second unloaded it comes there in some 50 ms after its first pulse ends.
		const move = (report.joints['arm'].moves as readonly { from: number; to: number }[])[0];
		assert.ok(move.to - move.from < 0.1, JSON.stringify(move));
		assert.deepStrictEqual(report.findings, []);
	});

	/**
	 * A belt of 600 by 100 mm with its top at 0, its surface the joint `belt`, a motor on a roller of 24 mm, 75.4 mm of belt a turn, and
	 * a box on it: the belt's and the box's friction one coefficient or two; with a roller of aluminium at the belt's far end that the
	 * motor turns with the belt, its first drive.
	 */
	const conveyor = (grams: number, stop: boolean, friction: number | { readonly static: number; readonly dynamic: number } = 0.5, roller = false) => world({
		world: 1,
		parameters: { belt: 0, ...roller ? { roller: 0 } : {} },
		objects: [
			{ name: 'belt', friction, surface: { joint: 'belt', along: [1, 0, 0] }, steps: [{ name: 'top', do: 'box', from: [-300, -50, -10], to: [300, 50, 0] }] },
			...roller ? [{ name: 'roller', density: 2.7, turn: { around: 'y', at: [312, 0, -12], angle: 'roller' }, steps: [{ name: 'drum', do: 'box', from: [302, -40, -22], to: [322, 40, -2] }] }] : [],
			{ name: 'box', moves: 'free', mass: grams, friction, at: [-250, 0, 0], steps: [{ name: 'cube', do: 'box', from: [-20, -20, 0], to: [20, 20, 40] }] },
			...stop ? [{ name: 'stop', steps: [{ name: 'plate', do: 'box', from: [100, -60, 0], to: [110, 60, 60] }] }] : [],
			{ name: 'pcb', board: 'belt.board.json' }
		],
		drives: [...roller ? [{ part: 'pcb.M1', joint: 'roller', per: -360 }] : [], { part: 'pcb.M1', joint: 'belt', per: 'pi * 24' }],
		// A stop smooth to the box, a pair of no friction (D195), which carries none of the box's weight by its friction: a stop of no
		// friction of its own has the mean of its 0 and the box's 0.5 with it.
		...stop ? { pairs: [{ objects: ['box', 'stop'], friction: 0 }] } : {}
	});
	const conveyorMeshes = (stop: boolean, roller = false) => new Map(Object.entries({
		belt: boxMesh([-300, -50, -10], [300, 50, 0]), box: boxMesh([-270, -20, 0], [-230, 20, 40]),
		...roller ? { roller: boxMesh([302, -40, -22], [322, 40, -2]) } : {},
		...stop ? { stop: boxMesh([100, -60, 0], [110, 60, 60]) } : {}
	}));
	type IMotorReport = { readonly rpm: number; readonly most: { readonly rpm: number }; readonly steady?: { readonly rpm: number; readonly amps: number } };
	/** The motor's constant, N·m an ampere: its 6 V less its no-load 0.1 A over its 6 ohms, over its 200 rpm in radians a second. */
	const k = (6 - 0.1 * 6) / (200 / 60) / (2 * Math.PI);

	test('a belt carries a box at its speed, a light box and a heavy one alike, and lets it slip beneath where a stop holds it, which its motor feels', () => {
		const speeds = [1000, 5000].map(grams => {
			const report = runBaseHalfWorld(conveyor(grams, false), [{ object: 'pcb', circuit: motorBoard(), firmware: undefined }], noChip, { engine, meshes: conveyorMeshes(false) }, { for: 1, presses: [], }, { every: 0.01 });
			const belt = report.joints['belt'];
			const box = report.objects!['box'];
			// Over the last 0.2 s: the belt's speed and the box's, in millimetres a second.
			const beltSpeed = (belt.samples[100] - belt.samples[80]) / 0.2;
			const boxSpeed = (box.samples[100][0] - box.samples[80][0]) / 0.2;
			assert.ok(boxSpeed >= 0.7 * beltSpeed && boxSpeed <= 1.1 * beltSpeed, `the box at ${boxSpeed} mm/s on a belt at ${beltSpeed}`);
			// The belt's top is a body of the solver, the motor's rotor (D205): the box speeds up with the belt and its motor as one mass,
			// and the motor comes to its 200 rpm at no load and stays there, never past it. Given the surface's speed alone, with the
			// box's friction reaching the motor a step late, the box of 5 kg rang with the motor, which ran to 207 rpm with no steady speed.
			const motor = report.boards['pcb'].actuators!['M1'] as IMotorReport;
			assert.ok(motor.steady !== undefined && Math.abs(motor.steady.rpm - 200) < 1 && motor.most.rpm <= 200.5, `a box of ${grams} g: ${JSON.stringify(motor)}`);
			return { boxSpeed, amps: motor.steady!.amps };
		});
		assert.ok(Math.abs(speeds[0].boxSpeed - speeds[1].boxSpeed) <= 200, JSON.stringify(speeds));
		// Against a stop the box stands, and the belt runs on beneath it: the motor carries the friction of 1 kg, 0.5 × 9.81 N on
		// the belt's 12 mm of radius, 0.0589 N·m, 0.228 A more than unloaded.
		const held = runBaseHalfWorld(conveyor(1000, true), [{ object: 'pcb', circuit: motorBoard(), firmware: undefined }], noChip, { engine, meshes: conveyorMeshes(true) }, { for: 3, presses: [] }, { every: 0.01 });
		const box = held.objects!['box'];
		assert.ok(Math.abs(box.end[0] - (100 - 20)) <= 0.5, JSON.stringify(box.end));
		assert.ok(held.joints['belt'].end > 400, String(held.joints['belt'].end));
		const motor = held.boards['pcb'].actuators!['M1'] as IMotorReport;
		const more = 0.5 * 9.81 * 0.012 / k;
		assert.ok(Math.abs(motor.steady!.amps - speeds[0].amps - more) <= 0.1 * more, `${motor.steady!.amps} A where unloaded ${speeds[0].amps} and by hand ${more} more`);
	});

	test('a box held by a stop slips beneath the belt against its dynamic friction, and the belt\'s motor carries that friction in the same solve (D205)', () => {
		// The belt and the box each of 0.6 at rest and 0.4 sliding. Carried, the box rides the belt at its speed; held by the stop, it
		// slips beneath it against 0.4 × 1 kg × 9.81 = 3.92 N on the belt's 12 mm, 0.0471 N·m: 0.1826 A more than unloaded, which the
		// motor draws as it turns slower. Measured 0.1830 A (D205).
		const two = { static: 0.6, dynamic: 0.4 };
		const carried = runBaseHalfWorld(conveyor(1000, false, two), [{ object: 'pcb', circuit: motorBoard(), firmware: undefined }], noChip, { engine, meshes: conveyorMeshes(false) }, { for: 1, presses: [] }, { every: 0.01 });
		const belt = carried.joints['belt'], box = carried.objects!['box'];
		const beltSpeed = (belt.samples[100] - belt.samples[80]) / 0.2, boxSpeed = (box.samples[100][0] - box.samples[80][0]) / 0.2;
		assert.ok(Math.abs(boxSpeed / beltSpeed - 1) < 0.001, `the box at ${boxSpeed} mm/s on a belt at ${beltSpeed}`);
		const unloaded = (carried.boards['pcb'].actuators!['M1'] as IMotorReport).steady!.amps;
		const held = runBaseHalfWorld(conveyor(1000, true, two), [{ object: 'pcb', circuit: motorBoard(), firmware: undefined }], noChip, { engine, meshes: conveyorMeshes(true) }, { for: 3, presses: [] }, { every: 0.01 });
		assert.ok(Math.abs(held.objects!['box'].end[0] - (100 - 20)) <= 0.5, JSON.stringify(held.objects!['box'].end));
		const motor = held.boards['pcb'].actuators!['M1'] as IMotorReport;
		const more = 0.4 * 9.81 * 0.012 / k;
		assert.ok(Math.abs(motor.steady!.amps - unloaded - more) <= 0.02 * more, `${motor.steady!.amps} A where unloaded ${unloaded} and by hand ${more} more`);
		assert.deepStrictEqual(held.findings, []);
	});

	test('an actuator that turns a belt and its roller takes the belt\'s top as its shaft: the roller turns with the belt, and a heavy box rides with the motor as one mass (D205)', () => {
		// The roller is the first drive, of 360 degrees a turn backwards, and the belt the second: the belt's top is the shaft, and the
		// roller follows it, turned by the belt's travel over its 75.4 mm a turn. The box of 5 kg weighs more than the rotor seen at the
		// belt, 3.85 kg.
		const report = runBaseHalfWorld(conveyor(5000, false, 0.5, true), [{ object: 'pcb', circuit: motorBoard(), firmware: undefined }], noChip, { engine, meshes: conveyorMeshes(false, true) }, { for: 1, presses: [] }, { every: 0.01 });
		const belt = report.joints['belt'], box = report.objects!['box'];
		const beltSpeed = (belt.samples[100] - belt.samples[80]) / 0.2, boxSpeed = (box.samples[100][0] - box.samples[80][0]) / 0.2;
		assert.ok(Math.abs(boxSpeed / beltSpeed - 1) < 0.001 && Math.abs(beltSpeed - 200 / 60 * Math.PI * 24) < 2, `the box at ${boxSpeed} mm/s on a belt at ${beltSpeed}`);
		assert.ok(Math.abs(report.joints['roller'].end + belt.end / (Math.PI * 24) * 360) < 1e-4, JSON.stringify([report.joints['roller'].end, belt.end]));
		const motor = report.boards['pcb'].actuators!['M1'] as IMotorReport;
		assert.ok(motor.steady !== undefined && Math.abs(motor.steady.rpm - 200) < 1 && motor.most.rpm <= 200.5, JSON.stringify(motor));
		assert.deepStrictEqual(report.findings, []);
	});

	test('an accelerometer reads 1 g up at rest and none falling, a gyroscope the turn rate of its arm, and their noise is the same in two runs (criterion 11)', () => {
		// The sensors are analog sensors of the board (D195), each with a straight curve over its range at the 5 V it is fed.
		const sensor = (senses: string, curve: readonly (readonly [number, number])[], figures: object = {}): BaseHalfBoardModel => ({ is: 'sensor', senses, curve, supply: 5, outputs: ['OUT'], amps: 0.001, ohms: 25, reads: 0, ...figures } as BaseHalfBoardModel);
		const sensors = (): IBaseHalfBoardCircuit => circuitOf({
			J1: supply(), M1: [{ is: 'motor' }, { 1: 'VM', 2: 'GND' }],
			U1: [sensor('acceleration', [[-2, 0], [2, 5]]), { VCC: '5V', GND: 'GND', OUT: 'ACC' }],
			U2: [sensor('rotation', [[-2000, 0], [2000, 5]]), { VCC: '5V', GND: 'GND', OUT: 'GYRO' }],
			U3: [sensor('acceleration', [[-2, 0], [2, 5]]), { VCC: '5V', GND: 'GND', OUT: 'NOISY' }],
			// A sensor whose readings come 20 ms late: before its first comes out, it reads what it read at the start.
			U4: [sensor('acceleration', [[-2, 0], [2, 5]], { delay: 0.02 }), { VCC: '5V', GND: 'GND', OUT: 'LATE' }]
		});
		const json = {
			world: 1,
			parameters: { spin: 0 },
			objects: [
				{ name: 'floor', steps: [{ name: 'slab', do: 'box', from: [-100, -100, -10], to: [100, 100, 0] }] },
				// A box of 40 mm let go 49 mm over the floor: it falls for 0.1 s, and rests from then.
				{ name: 'box', moves: 'free', mass: 100, at: [0, 0, 49.05], steps: [{ name: 'body', do: 'box', from: [-20, -20, 0], to: [20, 20, 40] }] },
				// An arm that the motor turns about z, 200 rpm at no load: 1200 degrees a second.
				{ name: 'arm', density: 2.7, turn: { around: 'z', at: [300, 0, 0], angle: 'spin' }, steps: [{ name: 'bar', do: 'box', from: [300, -5, 10], to: [340, 5, 20] }] },
				// A block that rests on the floor from the start, which the late sensor is on: 1 g up from the start.
				{ name: 'block', steps: [{ name: 'body', do: 'box', from: [-60, -60, 0], to: [-40, -40, 20] }] },
				{ name: 'pcb', board: 'sensors.board.json' }
			],
			drives: [{ part: 'pcb.M1', joint: 'spin', per: 360 }],
			senses: [
				{ part: 'pcb.U1', accelerometer: 'box', axis: [0, 0, 1] },
				{ part: 'pcb.U2', gyroscope: 'arm', axis: [0, 0, 1] },
				{ part: 'pcb.U3', accelerometer: 'box', axis: [0, 0, 1], every: 0.01, noise: 0.05, bias: 0.1 },
				{ part: 'pcb.U4', accelerometer: 'block', axis: [0, 0, 1] }
			]
		};
		const meshes = new Map(Object.entries({
			floor: boxMesh([-100, -100, -10], [100, 100, 0]), box: boxMesh([-20, -20, 49.05], [20, 20, 89.05]), arm: boxMesh([300, -5, 10], [340, 5, 20]), block: boxMesh([-60, -60, 0], [-40, -40, 20])
		}));
		const runner = startBaseHalfWorldRun(world(json), [{ object: 'pcb', circuit: sensors(), firmware: undefined }], noChip, { engine, meshes });
		const reads = (part: string) => runner.senses.get(part) as number;
		// The late one reads its 1 g from the start, before its first reading comes out 20 ms later.
		runner.advance(0.005);
		assert.ok(Math.abs(reads('pcb.U4') - 1) < 0.01, String(reads('pcb.U4')));
		// Falling: it feels nothing, 0 g.
		runner.advance(0.05);
		assert.ok(Math.abs(reads('pcb.U1')) < 0.02, String(reads('pcb.U1')));
		// At rest on the floor: 1 g up; the arm at its 1200 degrees a second.
		runner.advance(0.55);
		assert.ok(Math.abs(reads('pcb.U1') - 1) < 0.02, String(reads('pcb.U1')));
		assert.ok(Math.abs(reads('pcb.U2') - 1200) < 0.01 * 1200, String(reads('pcb.U2')));
		// The noisy one reads every 10 ms, 1 g and its bias of 0.1 g, give or take its noise of 0.05 g: within four of its deviations.
		const noisy = reads('pcb.U3');
		assert.ok(Math.abs(noisy - 1.1) < 4 * 0.05 && noisy !== 1.1, String(noisy));
		const once = runner.report();
		runner.dispose();
		assert.deepStrictEqual(Object.keys(once.senses!), ['pcb.U1', 'pcb.U2', 'pcb.U3', 'pcb.U4']);
		const again = runBaseHalfWorld(world(json), [{ object: 'pcb', circuit: sensors(), firmware: undefined }], noChip, { engine, meshes }, { for: 0.55, presses: [] });
		assert.strictEqual(JSON.stringify(again.senses), JSON.stringify(once.senses));
	});

	test('the same run gives the same report, byte for byte, and a runner advanced in pieces reports the same', () => {
		const once = JSON.stringify(runBaseHalfWorld(conveyor(1000, true), [{ object: 'pcb', circuit: motorBoard(), firmware: undefined }], noChip, { engine, meshes: conveyorMeshes(true) }, { for: 1, presses: [] }));
		const again = JSON.stringify(runBaseHalfWorld(conveyor(1000, true), [{ object: 'pcb', circuit: motorBoard(), firmware: undefined }], noChip, { engine, meshes: conveyorMeshes(true) }, { for: 1, presses: [] }));
		assert.strictEqual(again, once);
		const runner = startBaseHalfWorldRun(conveyor(1000, true), [{ object: 'pcb', circuit: motorBoard(), firmware: undefined }], noChip, { engine, meshes: conveyorMeshes(true) }, { every: 0.1 });
		let seed = 7;
		while (runner.time < 1) {
			seed = (seed * 48271) % 2147483647;
			runner.advance(Math.min(1, runner.time + Math.max(1e-6, (seed % 37000) / 1e6)));
		}
		const { boards, findings, notes, notModelled, ...rest } = runner.report();
		runner.dispose();
		const pieces: IBaseHalfWorldRunReport = { ...rest, boards, findings, ...notes ? { notes } : {}, notModelled };
		assert.strictEqual(JSON.stringify(pieces), once);
	});
});
