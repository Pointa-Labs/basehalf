/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfWorld } from '../../../basehalfWorlds/common/basehalfWorldFormat.js';
import { IBaseHalfWorldPhysicsEngine } from '../../../basehalfWorlds/common/basehalfWorldPhysicsEngine.js';
import { readBaseHalfWorld } from '../../../basehalfWorlds/common/basehalfWorldReader.js';
import { loadBaseHalfWorldPhysics } from '../../../basehalfWorlds/node/basehalfWorldPhysicsLoader.js';
import { baseHalfBoardServoFigures } from '../../common/basehalfBoardActuators.js';
import { BaseHalfBoardModel, IBaseHalfBoardCircuit } from '../../common/basehalfBoardCircuit.js';
import { BaseHalfBoardChipMaker } from '../../common/basehalfBoardRun.js';
import { BaseHalfWorldRunError, IBaseHalfWorldRunBoard, IBaseHalfWorldRunOptions, IBaseHalfWorldRunReport, IBaseHalfWorldRunRequest, runBaseHalfWorld as runWorld, startBaseHalfWorldRun as startRun } from '../../common/basehalfWorldRun.js';
import { circuitOf, playedChip } from '../common/basehalfBoardTestPlayed.js';
import { meshesOfBoxes } from './basehalfWorldTestPhysics.js';

/**
 * The run of a world whose boards a script plays (docs/specs/world-running.md,
 * "Verification"), under physics (docs/specs/world-physics.md, D193): a
 * control that starts a belt that carries a box to a switch it presses, a
 * carriage that stalls at its end, a stepper homed to its switch and one that
 * loses its steps at its end, the same run in pieces, two boards that meet
 * through the world, a knob and an encoder, a servo at its end, what cannot
 * be run, the runner, and a hand that sets a joint. Where the physics moves
 * a joint that moves no body, its actuator turns its own rotor.
 */
suite('BaseHalf boards: the run of a world, its boards played by a script (D182, D193)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let engine: IBaseHalfWorldPhysicsEngine;
	suiteSetup(async () => {
		engine = await loadBaseHalfWorldPhysics();
	});

	const chip: BaseHalfBoardModel = { is: 'chip', chip: 'atmega328p', clock: 1_000_000, firmware: undefined };
	const firmware = new Uint8Array(2);
	const supply: [BaseHalfBoardModel, Record<string, string>] = [{ is: 'supply', volts: new Map([['M', 6], ['L', 5], ['GND', 0]]) }, { M: '6V', L: '5V', GND: 'GND' }];

	/** A world from its JSON, with the boxes of its objects as its bodies. */
	interface IWorldJson { readonly objects: readonly object[]; readonly [field: string]: unknown }
	interface IWorldOf { readonly world: IBaseHalfWorld; readonly json: IWorldJson }
	function world(json: IWorldJson, set?: ReadonlyMap<string, number>): IWorldOf {
		const reading = readBaseHalfWorld(JSON.stringify(json), { set });
		assert.deepStrictEqual(reading.errors, undefined);
		return { world: reading.world!, json };
	}
	const physicsOf = (of: IWorldOf) => ({ engine, meshes: meshesOfBoxes(of.json.objects) });
	const runBaseHalfWorld = (of: IWorldOf, boards: readonly IBaseHalfWorldRunBoard[], makeChip: BaseHalfBoardChipMaker, request: IBaseHalfWorldRunRequest, options?: IBaseHalfWorldRunOptions) => runWorld(of.world, boards, makeChip, physicsOf(of), request, options);
	const startBaseHalfWorldRun = (of: IWorldOf, boards: readonly IBaseHalfWorldRunBoard[], makeChip: BaseHalfBoardChipMaker, options?: IBaseHalfWorldRunOptions) => startRun(of.world, boards, makeChip, physicsOf(of), options);

	/** A conveyor's board: a start button and an end switch on the chip, and a bridge that drives the belt's motor. */
	const conveyorBoard = (): IBaseHalfBoardCircuit => circuitOf({
		J1: supply,
		U1: [chip, { VCC: '5V', GND: 'GND', PD2: 'START', PD3: 'END', PD5: 'IN1', PD6: 'IN2' }],
		U2: [{ is: 'bridge' }, { IN1: 'IN1', IN2: 'IN2', OUT1: 'A', OUT2: 'B', VM: '6V', GND: 'GND' }],
		M1: [{ is: 'motor' }, { 1: 'A', 2: 'B' }],
		SW1: [{ is: 'button' }, { 1: 'START', 2: 'GND' }],
		SW2: [{ is: 'button' }, { 1: 'END', 2: 'GND' }]
	});

	/** Its firmware, played: the start button runs the motor, and the end switch brakes it, where it is told to stop there. */
	const conveyorChip = (stops: boolean): BaseHalfBoardChipMaker => {
		let running = false;
		return playedChip(['PD2', 'PD3', 'PD5', 'PD6'], 1000, (cycle, io) => {
			if (cycle === 0) {
				running = false;
				io.set('PD2', 'pullup');
				io.set('PD3', 'pullup');
				io.set('PD5', 'low');
				io.set('PD6', 'low');
			}
			if (!running && !io.read('PD2')) {
				running = true;
				io.set('PD5', 'high');
			}
			if (running && stops && !io.read('PD3')) {
				running = false;
				// Both inputs high: the bridge brakes.
				io.set('PD6', 'high');
			}
		});
	};

	/**
	 * A belt whose surface its motor moves at 40 mm a turn, a box of 100 g on
	 * it with its far face at 40, and the end plate at 300 whose face is the
	 * end switch's, of an operating force of 0.2 N: the box closes it by its
	 * touch while the belt pushes it there, with its friction of 0.49 N. The
	 * plate is smooth to the box, a pair of no friction (D195): it holds none
	 * of the box's weight, which the belt's friction is worked out from.
	 */
	const conveyor = () => world({
		world: 1,
		parameters: { belt: 0 },
		objects: [
			{ name: 'pcb', board: 'conveyor.board.json' },
			{ name: 'top', surface: { joint: 'belt', along: [1, 0, 0] }, steps: [{ name: 'plate', do: 'box', from: [-20, -40, -10], to: [320, 40, 0] }] },
			{ name: 'box', moves: 'free', mass: 100, steps: [{ name: 'body', do: 'box', from: [0, -20, 0], to: [40, 20, 40] }] },
			{ name: 'end', steps: [{ name: 'plate', do: 'box', from: [300, -40, 2], to: [310, 40, 50] }] },
			{ name: 'startButton', steps: [{ name: 'cap', do: 'box', from: [0, 100, 0], to: [10, 110, 4] }] }
		],
		drives: [{ part: 'pcb.M1', joint: 'belt', per: 40 }],
		senses: [{ part: 'pcb.SW2', touch: 'end', by: ['box'], force: 0.2 }],
		controls: [{ object: 'startButton', part: 'pcb.SW1' }],
		pairs: [{ objects: ['box', 'end'], friction: 0 }]
	});

	const press = [{ part: 'startButton', at: 0.1, for: 0.1 }];

	test('a press of a control starts the motor, whose belt carries the box until it presses the end switch, which the chip reads and brakes at', () => {
		const report = runBaseHalfWorld(conveyor(), [{ object: 'pcb', circuit: conveyorBoard(), firmware }], conveyorChip(true), { for: 4, presses: press });
		assert.deepStrictEqual(report.presses, [{ part: 'pcb.SW1', at: 0.1, changed: true }]);
		const belt = report.joints['belt'], box = report.objects!['box'];
		// The chip reads the press at its next millisecond, 0.101 s, and runs the motor: the belt moves in the step from then on.
		assert.deepStrictEqual((belt.moves as readonly { from: number }[]).map(move => move.from), [0.101]);
		// The box goes 260 mm on the belt to the end plate at about the belt's speed, 200 rpm at 40 mm a turn at no load: 133 mm/s.
		const closed = report.senses!['pcb.SW2'] as { is: string; closed: readonly (readonly [number, number])[]; times: number };
		assert.deepStrictEqual([closed.is, closed.times], ['touch', 1]);
		const [at, opened] = closed.closed[0];
		assert.ok(at > 0.101 + 260 / 133.3 && at < 0.101 + 260 / 133.3 + 0.1, String(at));
		// It stands at the plate, its far face at 300, give or take the give of the contact: its centre at 280 (D195).
		assert.ok(Math.abs(box.end[0] - 280) < 0.2 && Math.abs(box.end[1]) < 0.5, JSON.stringify(box.end));
		// The bridge brakes within the millisecond the chip reads the switch in, and the belt stands within a tenth of a second. The box
		// stays pressed against the plate: the belt's friction pushed it there with 0.49 N, and once the belt stands its static friction
		// holds what the plate pushes back with, above the switch's 0.2 N, so the switch stays closed to the end of the run (D205: the
		// friction is the solver's, which sticks; the run's own friction toward the belt's speed let go of the box once the belt stood).
		assert.deepStrictEqual(report.boards['pcb'].nets['IN2'], { rises: 1 });
		const stopped = (belt.moves as readonly { to: number; end: number }[])[0];
		assert.ok(stopped.to - at < 0.15 && opened === 4, JSON.stringify([closed, belt.moves]));
		assert.deepStrictEqual([report.ok, report.findings], [true, []]);
		// The motor turned as far as the belt went, at 40 mm a turn.
		assert.strictEqual(Math.round((report.boards['pcb'].actuators!['M1'] as { turns: number }).turns * 40 * 1e3) / 1e3, Math.round(belt.end * 1e3) / 1e3);
		// The belt's samples rise from the press on, and stand still after the brake.
		assert.deepStrictEqual(belt.samples.slice(0, 2), [0, 0]);
		assert.deepStrictEqual(belt.samples.slice(-3), [belt.end, belt.end, belt.end]);
	});

	test('a box against its end plate stays there while the belt runs on under it: friction lets it slip, and the motor feels its friction', () => {
		const report = runBaseHalfWorld(conveyor(), [{ object: 'pcb', circuit: conveyorBoard(), firmware }], conveyorChip(false), { for: 4, presses: press });
		const box = report.objects!['box'], belt = report.joints['belt'];
		assert.ok(Math.abs(box.end[0] - 280) < 0.2 && belt.end > 500, JSON.stringify([box.end, belt.end]));
		// It presses the switch from its arrival to the end, with the friction the belt slips under it with.
		const closed = report.senses!['pcb.SW2'] as { closed: readonly (readonly [number, number])[]; times: number };
		assert.deepStrictEqual([closed.times, closed.closed[0][1]], [1, 4]);
		// The belt's friction on the box, 0.5 × 0.1 kg × 9.81 = 0.49 N at the belt's 6.37 mm, is 3.12 mN·m at the shaft: 12.1 mA of its
		// constant of 0.2578 N·m an ampere, and over its winding and the bridge's 6.36 Ω, 0.077 V of its turning, 2.9 rpm of its 199.
		const motor = report.boards['pcb'].actuators!['M1'] as { rpm: number };
		assert.ok(Math.abs(motor.rpm - (199 - 2.9)) < 1, JSON.stringify(motor));
		assert.deepStrictEqual([report.ok, report.findings, (report.boards['pcb'].actuators!['M1'] as { stalls?: unknown }).stalls], [true, [], undefined]);
	});

	test('a motor reversed under a heavy flywheel passes through no speed and is no stall: a stall is driven and held (D195)', () => {
		// A steel plate of 200 by 200 by 20 mm, 6.28 kg, turned about its middle: 0.0419 kg·m². Driven one way for 2 s and the
		// other for 2 s, the motor brakes it with some 0.46 N·m and turns it back, through no speed: its speed is within 1% of
		// its own at no load for some 40 ms there, which a rule of "driven and standing for 10 ms" took for a stall at each
		// reversal. Driven and held is driven one way with the shaft within a tenth of a degree for 0.2 s.
		const flywheel = world({
			world: 1,
			parameters: { spin: 0 },
			objects: [
				{ name: 'pcb', board: 'conveyor.board.json' },
				{ name: 'flywheel', density: 7.85, turn: { around: 'z', at: [0, 0, 0], angle: 'spin' }, steps: [{ name: 'plate', do: 'box', from: [-100, -100, 0], to: [100, 100, 20] }] }
			],
			drives: [{ part: 'pcb.M1', joint: 'spin', per: 360 }]
		});
		const report = runBaseHalfWorld(flywheel, [{ object: 'pcb', circuit: conveyorBoard(), firmware }], playedChip(['PD5', 'PD6'], 1000, (cycle, io) => {
			const forward = Math.floor(cycle / 2e6) % 2 === 0;
			io.set('PD5', forward ? 'high' : 'low');
			io.set('PD6', forward ? 'low' : 'high');
		}), { for: 4, presses: [] });
		const spin = report.joints['spin'];
		// It turned one way, came back through its turn, and the report has no stall.
		assert.ok(spin.most > 100 && spin.end < spin.most - 100, JSON.stringify([spin.most, spin.end]));
		assert.deepStrictEqual([report.findings, (report.boards['pcb'].actuators!['M1'] as { stalls?: unknown }).stalls], [[], undefined]);
	});

	test('a carriage driven into its end stalls its motor, which draws its stall current there: the finding "stalled"', () => {
		const screw = world({
			world: 1,
			parameters: { x: { value: 0, range: [0, 60] } },
			objects: [{ name: 'pcb', board: 'axis.board.json' }],
			drives: [{ part: 'pcb.M1', joint: 'x', per: 8 }]
		});
		const report = runBaseHalfWorld(screw, [{ object: 'pcb', circuit: conveyorBoard(), firmware }], playedChip(['PD5', 'PD6'], 1000, (cycle, io) => {
			if (cycle === 0) {
				io.set('PD5', 'high');
				io.set('PD6', 'low');
			}
		}), { for: 4, presses: [] });
		// 60 mm at 8 mm a turn is 7.5 turns: at its 200 rpm with its rotor alone, 2.25 s and a little to gather speed.
		assert.ok(Math.abs(report.joints['x'].end - 60) < 0.01, String(report.joints['x'].end));
		assert.deepStrictEqual(report.findings.map(finding => [finding.kind, finding.where]), [['stalled', 'pcb.M1']]);
		const at = report.findings[0].at;
		assert.ok(at > 2.25 && at < 2.35, String(at));
		// Its stall current: 6 V less the bridge's drop over its winding of 6 Ω.
		assert.match(report.findings[0].message, /^pcb\.M1 is driven and held from [0-9.]+ s: the end of the joint "x" at 60 holds it, and its shaft turned less than a tenth of a degree in 0\.2 s, drawing 0\.9[0-9]+ A\./);
		const stalls = (report.boards['pcb'].actuators!['M1'] as { stalls: readonly (readonly [number, number])[] }).stalls;
		assert.deepStrictEqual([stalls.length, stalls[0][1]], [1, 4]);
		assert.ok(Math.abs(stalls[0][0] - at) <= 0.011, JSON.stringify(stalls));
		assert.strictEqual(report.ok, false);
	});

	/** A printer's axis: a step driver on the chip's PD2 and PD3, and the switch at the axis's end on PD4. */
	const axisBoard = (): IBaseHalfBoardCircuit => circuitOf({
		J1: supply,
		U1: [chip, { VCC: '5V', GND: 'GND', PD2: 'STEP', PD3: 'DIR', PD4: 'XMIN' }],
		U2: [{ is: 'stepper', microsteps: 16 }, { STEP: 'STEP', DIR: 'DIR', VM: '6V', GND: 'GND' }],
		SW1: [{ is: 'button' }, { 1: 'XMIN', 2: 'GND' }]
	});
	/** Its firmware, played: it steps toward 0 at 10 kHz until the switch at the end reads closed. */
	const homing = (): BaseHalfBoardChipMaker => {
		let home = false;
		return playedChip(['PD2', 'PD3', 'PD4'], 50, (cycle, io) => {
			if (cycle === 0) {
				home = false;
				io.set('PD3', 'low');
				io.set('PD4', 'pullup');
			}
			if (home) {
				return;
			}
			if (!io.read('PD4')) {
				home = true;
				return;
			}
			io.set('PD2', io.state('PD2') === 'high' ? 'low' : 'high');
		});
	};
	const axis = (closed: string, at = 10) => world({
		world: 1,
		parameters: { x: { value: at, range: [0, 200] } },
		objects: [{ name: 'pcb', board: 'axis.board.json' }],
		drives: [{ part: 'pcb.U2', joint: 'x', per: 40 }],
		senses: [{ part: 'pcb.SW1', closed }]
	});

	test('a stepper homed at 10 kHz to its switch: the switch closes at the step that reaches it, and the chip stops there', () => {
		const report = runBaseHalfWorld(axis('x <= 0.2'), [{ object: 'pcb', circuit: axisBoard(), firmware }], homing(), { for: 0.2, presses: [] });
		// 10 - 0.2 mm at 40 mm a turn of 3200 microsteps is 784 steps, a tenth of a millisecond apart from 0. Its switch follows its steps,
		// which its rotor follows within micrometres (D193): it closes at the 784th, at 0.0783 s, where the chip stops, and the rotor at 0.2.
		assert.deepStrictEqual(report.senses!['pcb.SW1'], { is: 'closed', closed: [[0.0783, 0.2]], times: 1 });
		assert.deepStrictEqual(report.boards['pcb'].actuators!['U2'], { is: 'stepper', microsteps: 16, steps: { forward: 0, back: 784 }, turns: -0.245, fastest: { hertz: 10000, at: 0 }, ignored: 0, lost: 0 });
		assert.ok(Math.abs(report.joints['x'].end - 0.2) < 0.001, String(report.joints['x'].end));
		assert.deepStrictEqual([report.ok, report.findings], [true, []]);
	});

	test('a stepper stepped on into its end loses the steps beyond it: the finding "lost steps", by its end', () => {
		const report = runBaseHalfWorld(axis('x <= -1'), [{ object: 'pcb', circuit: axisBoard(), firmware }], homing(), { for: 0.09995, presses: [] });
		// The 800th step reaches 0, at 0.0799 s, and its rotor its end; its told place runs on, and 2 full steps of 16 microsteps past it, at the
		// 832nd step at 0.0831 s, the rotor falls back four full steps, at the step of the physics that ends at 0.084 s.
		assert.strictEqual(report.joints['x'].least, 0);
		assert.ok(report.joints['x'].ends!.length >= 1 && report.joints['x'].ends![0].end === 0, JSON.stringify(report.joints['x'].ends));
		assert.deepStrictEqual(report.findings.map(finding => [finding.kind, finding.where, finding.at]), [['lost steps', 'pcb.U2', 0.084]]);
		assert.match(report.findings[0].message, /the end of the joint "x" at 0 holds its rotor/);
		// Of the 1000 steps, 800 reach the end; of the 200 past it, the rotor lost three times four full steps, 192, and the rest it is told beyond
		// its end by less than two full steps, within four full steps of 0.8 mm, where it stands against its end or near it.
		assert.strictEqual((report.boards['pcb'].actuators!['U2'] as { lost: number }).lost, 192);
		assert.ok(report.joints['x'].end >= 0 && report.joints['x'].end < 0.8, String(report.joints['x'].end));
		assert.strictEqual(report.ok, false);
	});

	test('the same run advanced in one piece or in many pieces, pressed between them, reports the same, byte for byte', () => {
		const once = runBaseHalfWorld(conveyor(), [{ object: 'pcb', circuit: conveyorBoard(), firmware }], conveyorChip(true), { for: 3, presses: press });
		const runner = startBaseHalfWorldRun(conveyor(), [{ object: 'pcb', circuit: conveyorBoard(), firmware }], conveyorChip(true));
		// Pieces of every length from a millionth of a second to 37 ms, from a sequence of numbers that repeats.
		let seed = 7;
		const pieceTo = (to: number) => {
			while (runner.time < to) {
				seed = (seed * 48271) % 2147483647;
				runner.advance(Math.min(to, runner.time + Math.max(1e-6, (seed % 37000) / 1e6)));
			}
		};
		pieceTo(0.1);
		const changed = runner.press('startButton');
		pieceTo(0.2);
		runner.release('startButton');
		pieceTo(3);
		// The report of the batch says its presses after the senses, before the boards.
		const { boards, findings, notes, notModelled, ...rest } = runner.report();
		runner.dispose();
		const pieces = { ...rest, presses: [{ part: 'pcb.SW1', at: 0.1, changed }], boards, findings, ...notes ? { notes } : {}, notModelled };
		assert.strictEqual(JSON.stringify(pieces), JSON.stringify(once));
		assert.strictEqual(JSON.stringify(runBaseHalfWorld(conveyor(), [{ object: 'pcb', circuit: conveyorBoard(), firmware }], conveyorChip(true), { for: 3, presses: press })), JSON.stringify(once));
	});

	test('two boards meet through the world: a switch on a board that runs after the stepper\'s closes at the step, and on one that runs before it at the end of the step', () => {
		const sensor = circuitOf({
			J1: supply,
			U1: [chip, { VCC: '5V', GND: 'GND', PD4: 'XMIN', PB5: 'LED' }],
			R1: [{ is: 'resistor' }, { 1: 'LED', 2: 'LED_A' }],
			D1: [{ is: 'led' }, { A: 'LED_A', K: 'GND' }],
			SW1: [{ is: 'button' }, { 1: 'XMIN', 2: 'GND' }]
		});
		const axisOnly = circuitOf({
			J1: supply,
			U1: [chip, { VCC: '5V', GND: 'GND', PD2: 'STEP', PD3: 'DIR' }],
			U2: [{ is: 'stepper', microsteps: 16 }, { STEP: 'STEP', DIR: 'DIR', VM: '6V', GND: 'GND' }]
		});
		// The axis steps on; the sensor lights its light while it reads its switch closed.
		const stepping = playedChip(['PD2', 'PD3'], 50, (cycle, io) => {
			if (cycle === 0) {
				io.set('PD3', 'low');
			}
			io.set('PD2', io.state('PD2') === 'high' ? 'low' : 'high');
		});
		const watching = playedChip(['PD4', 'PB5'], 10, (cycle, io) => {
			if (cycle === 0) {
				io.set('PD4', 'pullup');
			}
			io.set('PB5', io.read('PD4') ? 'low' : 'high');
		});
		const both = (first: 'axis' | 'sensor') => {
			const objects = first === 'axis' ? [{ name: 'axis', board: 'axis.board.json' }, { name: 'sensor', board: 'sensor.board.json' }] : [{ name: 'sensor', board: 'sensor.board.json' }, { name: 'axis', board: 'axis.board.json' }];
			const boards = [{ object: 'axis', circuit: axisOnly, firmware }, { object: 'sensor', circuit: sensor, firmware }];
			const made = new Map<IBaseHalfBoardCircuit, BaseHalfBoardChipMaker>([[axisOnly, stepping], [sensor, watching]]);
			const ordered = objects.map(object => boards.find(board => board.object === object.name)!);
			// Each board's chip is its own script.
			const maker: BaseHalfBoardChipMaker = (kind, clock, bytes, events) => {
				const board = ordered[calls++ % ordered.length];
				return made.get(board.circuit)!(kind, clock, bytes, events);
			};
			let calls = 0;
			return runBaseHalfWorld(world({
				world: 1, parameters: { x: { value: 10, range: [0, 200] } }, objects,
				drives: [{ part: 'axis.U2', joint: 'x', per: 40 }], senses: [{ part: 'sensor.SW1', closed: 'x <= 5' }]
			}), ordered, maker, { for: 0.1, presses: [] });
		};
		// 10 - 5 mm is 400 steps: the 400th at 0.0399 s, at which the switch closes, as it follows the steps (D193).
		const after = both('axis'), before = both('sensor');
		assert.deepStrictEqual(after.senses!['sensor.SW1'], { is: 'closed', closed: [[0.0399, 0.1]], times: 1 });
		assert.deepStrictEqual(before.senses!['sensor.SW1'], { is: 'closed', closed: [[0.0399, 0.1]], times: 1 });
		// The light follows the switch within the 10 microseconds the sensor reads it in: at once after the stepper's board, and
		// at the end of the millisecond, 0.04 s, before it.
		assert.deepStrictEqual(after.boards['sensor'].lights['D1'], { times: 1, on: [[0.03991, 0.1]] });
		assert.deepStrictEqual(before.boards['sensor'].lights['D1'], { times: 1, on: [[0.04001, 0.1]] });
	});

	test('a potentiometer behind a knob is read where its joint puts its wiper, and an encoder on a roller makes four edges a cycle', () => {
		const board = circuitOf({
			J1: supply,
			U1: [chip, { VCC: '5V', GND: 'GND', PC0: 'WIPER', PD5: 'IN1', PD6: 'IN2' }],
			RV1: [{ is: 'potentiometer' }, { 1: 'GND', 2: 'WIPER', 3: '5V' }],
			U2: [{ is: 'bridge' }, { IN1: 'IN1', IN2: 'IN2', OUT1: 'A', OUT2: 'B', VM: '6V', GND: 'GND' }],
			M1: [{ is: 'motor' }, { 1: 'A', 2: 'B' }],
			ENC1: [{ is: 'encoder' }, { A: 'ENC_A', B: 'ENC_B', C: 'GND' }]
		});
		const played = playedChip(['PC0', 'PD5', 'PD6'], 1000, (cycle, io) => {
			if (cycle === 0) {
				io.set('PD5', 'high');
				io.set('PD6', 'low');
			}
			io.measure('PC0');
		});
		const knob = (at: number) => runBaseHalfWorld(world({
			world: 1, parameters: { knob: { value: 135, range: [0, 270] }, roller: 0 },
			objects: [{ name: 'pcb', board: 'knob.board.json' }],
			drives: [{ part: 'pcb.M1', joint: 'roller', per: 360 }],
			senses: [{ part: 'pcb.RV1', wiper: 'knob / 270' }, { part: 'pcb.ENC1', cycles: 'roller / 360 * 4' }]
		}, new Map([['knob', at]])), [{ object: 'pcb', circuit: board, firmware }], played, { for: 1, presses: [] });
		const middle = knob(135), turned = knob(270);
		assert.deepStrictEqual([middle.boards['pcb'].analog!['U1.PC0'].volts, middle.boards['pcb'].analog!['U1.PC0'].reads], [2.5, 512]);
		assert.deepStrictEqual([turned.boards['pcb'].analog!['U1.PC0'].volts, turned.boards['pcb'].analog!['U1.PC0'].reads], [5, 1023]);
		assert.deepStrictEqual(middle.senses!['pcb.RV1'], { is: 'wiper', start: 0.5, end: 0.5, least: 0.5, most: 0.5 });
		const encoder = middle.senses!['pcb.ENC1'] as { end: number; edges: number };
		assert.strictEqual(encoder.edges, Math.floor(encoder.end * 4));
		// The roller turns at its 200 rpm, 3.3 turns a second, after it gathers speed: four cycles a turn.
		assert.ok(encoder.end > 12 && encoder.end < 13.4, String(encoder.end));
	});

	test('a servo commanded past the end of its arm\'s joint holds there, straining: the finding "stalled", by its end (criterion 91)', () => {
		const board = circuitOf({
			J1: supply,
			U1: [chip, { VCC: '5V', GND: 'GND', PB1: 'SIG' }],
			S1: [{ is: 'servo' }, { SIG: 'SIG', VCC: '5V', GND: 'GND' }]
		});
		// Pulses of 2,400 microseconds every 20 ms: 180 degrees.
		const played = playedChip(['PB1'], 8, (cycle, io) => io.set('PB1', cycle % 20000 < 2400 ? 'high' : 'low'));
		const report = runBaseHalfWorld(world({
			world: 1, parameters: { arm: { value: 45, range: [0, 90] } },
			objects: [{ name: 'pcb', board: 'arm.board.json' }],
			drives: [{ part: 'pcb.S1', joint: 'arm', per: 360 }]
		}), [{ object: 'pcb', circuit: board, firmware }], played, { for: 0.3, presses: [] });
		// From the middle of its travel, 90 degrees, with the arm at 45: 45 degrees more at the speed 5 V gives its motor with nothing
		// on it, 628.5 a second (D236), from 0.0024 s.
		assert.ok(Math.abs(report.joints['arm'].end - 90) < 0.05, String(report.joints['arm'].end));
		// Its rotor of 3000 g·cm² gathers its speed with its motor's time constant, J R / (Kt Ke) = 17.8 ms, and is that long behind:
		// the arm reaches its end at 0.0918 s, and its end holds it there against its push and its gears' friction (D237).
		const figures = baseHalfBoardServoFigures({ is: 'servo' });
		const free = (5 - figures.noLoad * figures.ohms) / figures.perRadian * 180 / Math.PI;
		const lag = 3e-4 * figures.ohms / (figures.torqueConstant * figures.perRadian);
		const end = report.joints['arm'].ends!.find(each => Math.abs(each.end - 90) < 1e-9)!;
		assert.ok(Math.abs(end.at - (0.0024 + 45 / free + lag)) <= 0.002, JSON.stringify(report.joints['arm'].ends));
		assert.deepStrictEqual(report.findings.map(finding => [finding.kind, finding.where]), [['stalled', 'pcb.S1']]);
		assert.match(report.findings[0].message, /the end of the joint "arm" at 90 holds it/);
		assert.ok(Math.abs((report.boards['pcb'].actuators!['S1'] as { angle: number }).angle - 135) < 1e-3, JSON.stringify(report.boards['pcb'].actuators));
	});

	test('a world that cannot be run is refused in words that say what is wrong and what there is', () => {
		const refused = (json: IWorldJson, circuit: IBaseHalfBoardCircuit = conveyorBoard()) => {
			try {
				runBaseHalfWorld(world(json), [{ object: 'pcb', circuit, firmware }], conveyorChip(true), { for: 1, presses: [] });
			} catch (error) {
				assert.ok(error instanceof BaseHalfWorldRunError);
				return error.message;
			}
			return undefined;
		};
		const objects = [{ name: 'pcb', board: 'conveyor.board.json' }];
		assert.strictEqual(refused({ world: 1, parameters: { x: 0 }, objects, drives: [{ part: 'pcb.SW1', joint: 'x', per: 8 }] }), 'drives[0]: "pcb.SW1" is a part whose model is "button", and a drive is moved by a motor, a stepper, or a servo.');
		assert.strictEqual(refused({ world: 1, parameters: { x: 0 }, objects, drives: [{ part: 'pcb.M9', joint: 'x', per: 8 }] }), 'drives[0]: "pcb.M9" is no part with a model on the board of "pcb", and a drive is moved by a motor, a stepper, or a servo.');
		assert.strictEqual(refused({ world: 1, parameters: { x: 0 }, objects, senses: [{ part: 'pcb.M1', closed: 'x > 1' }] }), 'senses[0]: "pcb.M1" is a part whose model is "motor", and a sense of "closed" sets a button, which is closed while its condition holds.');
		assert.strictEqual(refused({ world: 1, parameters: { x: 0 }, objects, senses: [{ part: 'pcb.SW2', wiper: 'x' }] }), 'senses[0]: "pcb.SW2" is a part whose model is "button", and a sense of "wiper" sets a potentiometer, whose wiper it moves.');
		assert.strictEqual(refused({ world: 1, objects: [...objects, { name: 'cap', steps: [{ name: 'cap', do: 'box', from: [0, 0, 0], to: [1, 1, 1] }] }], controls: [{ object: 'cap', part: 'pcb.M1' }] }), 'controls[0]: "pcb.M1" is a part whose model is "motor", and a control presses a button.');
		assert.strictEqual(refused({ world: 1, objects: [...objects, { name: 'lamp', steps: [{ name: 'lens', do: 'box', from: [0, 0, 0], to: [1, 1, 1] }] }], lights: [{ object: 'lamp', part: 'pcb.SW1' }] }), 'lights[0]: "pcb.SW1" is a part whose model is "button", and a light of the world shows a part whose model is "led".');
		// A sense of bodies sets the part its kind sets: a touch a button, a sensor the wiper of its analog output (D193).
		assert.strictEqual(refused({ world: 1, objects: [...objects, { name: 'plate', steps: [{ name: 'body', do: 'box', from: [0, 0, 0], to: [1, 1, 1] }] }], senses: [{ part: 'pcb.M1', touch: 'plate' }] }), 'senses[0]: "pcb.M1" is a part whose model is "motor", and a sense of "touch" sets a button, which is closed while bodies press on its object.');
		// An object that shows a body shows one of its board's (D189).
		const block = { world: 1, objects: [...objects, { name: 'block', steps: [{ name: 'body', do: 'box', from: [0, 0, 0], to: [1, 1, 1] }] }] };
		const heated: IBaseHalfBoardCircuit = { ...conveyorBoard(), bodies: new Map([['hotend', { capacity: 2, loss: 0.065, most: 285 }], ['bed', { capacity: 350, loss: 1 }]]) };
		assert.strictEqual(refused({ ...block, heats: [{ object: 'block', body: 'pcb.hotend' }] }), 'heats[0]: "pcb.hotend" is no body of the board of "pcb", which has none: a board file names the bodies its heaters heat in "bodies".');
		assert.strictEqual(refused({ ...block, heats: [{ object: 'block', body: 'pcb.nozzle' }] }, heated), 'heats[0]: "pcb.nozzle" is no body of the board of "pcb", whose bodies are "hotend", "bed".');
		assert.strictEqual(refused({ ...block, heats: [{ object: 'block', body: 'pcb.bed' }] }, heated), undefined);
	});

	test('a world without a board runs its bodies alone', () => {
		const report = runWorld(world({ world: 1, objects: [{ name: 'cap', moves: 'free', steps: [{ name: 'cap', do: 'box', from: [0, 0, 0], to: [10, 10, 10] }] }] }).world, [], conveyorChip(true), { engine, meshes: meshesOfBoxes([{ name: 'cap', steps: [{ do: 'box', from: [0, 0, 0], to: [10, 10, 10] }] }]) }, { for: 0.1, presses: [] });
		// Nothing holds it: it falls g t² / 2, 49 mm in 0.1 s, its centre from 5 mm (D195).
		assert.ok(Math.abs(report.objects!['cap'].end[2] - (5 - 9810 * 0.01 / 2)) < 1, JSON.stringify(report.objects!['cap']));
		assert.deepStrictEqual([report.ok, report.boards, report.findings], [true, {}, []]);
	});

	test('the runner gives the values of every joint together, the senses, and each board\'s runner, at any moment', () => {
		const runner = startBaseHalfWorldRun(conveyor(), [{ object: 'pcb', circuit: conveyorBoard(), firmware }], conveyorChip(false));
		assert.deepStrictEqual([...runner.values()], [['belt', 0]]);
		assert.deepStrictEqual([runner.joints, [...runner.senses], runner.boards.map(board => board.object), runner.moving], [['belt'], [['pcb.SW2', false]], ['pcb'], ['box']]);
		runner.advance(0.1);
		runner.press('pcb.SW1');
		runner.advance(1);
		const values = runner.values();
		assert.ok(values.get('belt')! > 100, String(values.get('belt')));
		assert.ok(runner.boards[0].runner.actuator('M1')!.speed! > 3);
		// The box where the physics has it: a move from its start of 12 numbers, along the belt.
		const poses = runner.poses();
		assert.strictEqual(poses.length, 12);
		assert.ok(poses[3] > 100, String(poses[3]));
		const report: IBaseHalfWorldRunReport = runner.report();
		assert.strictEqual(report.ran, 1);
		// A runner that has reported runs no further.
		runner.advance(2);
		assert.strictEqual(runner.time, 1);
		runner.dispose();
	});

	test('a hand sets a joint that no drive moves, at once and within its range, and what senses it follows; a joint a drive moves is the run\'s own (D184)', () => {
		const board = circuitOf({
			J1: supply,
			U1: [chip, { VCC: '5V', GND: 'GND', PC0: 'WIPER', PD2: 'LID', PD5: 'IN1', PD6: 'IN2' }],
			RV1: [{ is: 'potentiometer' }, { 1: 'GND', 2: 'WIPER', 3: '5V' }],
			SW1: [{ is: 'button' }, { 1: 'LID', 2: 'GND' }],
			U2: [{ is: 'bridge' }, { IN1: 'IN1', IN2: 'IN2', OUT1: 'A', OUT2: 'B', VM: '6V', GND: 'GND' }],
			M1: [{ is: 'motor' }, { 1: 'A', 2: 'B' }]
		});
		// The chip reads the knob's wiper every millisecond, and turns its motor on.
		const played = playedChip(['PC0', 'PD2', 'PD5', 'PD6'], 1000, (cycle, io) => {
			if (cycle === 0) {
				io.set('PD2', 'pullup');
				io.set('PD5', 'high');
				io.set('PD6', 'low');
			}
			io.measure('PC0');
			io.read('PD2');
		});
		const runner = startBaseHalfWorldRun(world({
			world: 1, parameters: { knob: { value: 0, range: [0, 270] }, lid: { value: 0, range: [0, 90] }, roller: 0 },
			objects: [{ name: 'pcb', board: 'knob.board.json' }],
			drives: [{ part: 'pcb.M1', joint: 'roller', per: 360 }],
			senses: [{ part: 'pcb.RV1', wiper: 'knob / 270' }, { part: 'pcb.SW1', closed: 'lid >= 80' }]
		}), [{ object: 'pcb', circuit: board, firmware }], played);
		runner.advance(0.1);
		const before = runner.values().get('roller')!;
		// The knob turned to its middle, the lid opened past its end, and the roller, which its motor moves, left alone.
		assert.strictEqual(runner.set(new Map([['knob', 135], ['lid', 120], ['roller', 0], ['nothing', 4]])), true);
		assert.deepStrictEqual([runner.values().get('knob'), runner.values().get('lid')], [135, 90]);
		assert.deepStrictEqual([...runner.senses], [['pcb.RV1', 0.5], ['pcb.SW1', true]]);
		assert.ok(runner.values().get('roller')! >= before);
		// Setting what a joint already holds moves nothing.
		assert.strictEqual(runner.set(new Map([['knob', 135]])), false);
		runner.advance(0.2);
		const report = runner.report();
		runner.dispose();
		// The chip read the wiper where the knob was set, from then on.
		assert.deepStrictEqual([report.boards['pcb'].analog!['U1.PC0'].reads, report.senses!['pcb.SW1']], [512, { is: 'closed', closed: [[0.1, 0.2]], times: 1 }]);
		assert.deepStrictEqual(report.joints['knob'], { start: 0, end: 135, least: 0, most: 135, travel: 135, moves: [{ from: 0.1, to: 0.1, start: 0, end: 135 }], ends: [{ at: 0, end: 0, left: 0.1 }], samples: [0, 0, 135] });
	});
});
