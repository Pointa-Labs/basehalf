/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfWorld } from '../../../basehalfWorlds/common/basehalfWorldFormat.js';
import { readBaseHalfWorld } from '../../../basehalfWorlds/common/basehalfWorldReader.js';
import { BaseHalfBoardModel, IBaseHalfBoardCircuit } from '../../common/basehalfBoardCircuit.js';
import { BaseHalfBoardChipMaker } from '../../common/basehalfBoardRun.js';
import { BaseHalfWorldRunError, IBaseHalfWorldRunReport, runBaseHalfWorld, startBaseHalfWorldRun } from '../../common/basehalfWorldRun.js';
import { circuitOf, playedChip } from './basehalfBoardTestPlayed.js';

suite('BaseHalf boards: the run of a world, its boards played by a script (D182)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const chip: BaseHalfBoardModel = { is: 'chip', chip: 'atmega328p', clock: 1_000_000, firmware: undefined };
	const firmware = new Uint8Array(2);
	const supply: [BaseHalfBoardModel, Record<string, string>] = [{ is: 'supply', volts: new Map([['M', 6], ['L', 5], ['GND', 0]]) }, { M: '6V', L: '5V', GND: 'GND' }];

	function world(json: object, set?: ReadonlyMap<string, number>): IBaseHalfWorld {
		const reading = readBaseHalfWorld(JSON.stringify(json), { set });
		assert.deepStrictEqual(reading.errors, undefined);
		return reading.world!;
	}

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

	/** A belt without ends, and the box it carries, which stops against its end plate at 300 while the belt runs on under it. */
	const conveyor = (sensed = 'box >= 290') => world({
		world: 1,
		parameters: { belt: 0, box: { value: 0, range: [0, 300] } },
		objects: [{ name: 'pcb', board: 'conveyor.board.json' }, { name: 'startButton', steps: [{ name: 'cap', do: 'box', from: [0, 0, 0], to: [10, 10, 4] }] }],
		drives: [{ part: 'pcb.M1', joint: 'belt', per: 40 }, { part: 'pcb.M1', joint: 'box', per: 40, slips: true }],
		senses: [{ part: 'pcb.SW2', closed: sensed }],
		controls: [{ object: 'startButton', part: 'pcb.SW1' }]
	});

	const press = [{ part: 'startButton', at: 0.1, for: 0.1 }];

	test('a press of a control starts the motor, which moves the belt and the box until the box reaches the switch, which the chip reads and stops at', () => {
		const report = runBaseHalfWorld(conveyor(), [{ object: 'pcb', circuit: conveyorBoard(), firmware }], conveyorChip(true), { for: 4, presses: press });
		assert.deepStrictEqual(report.presses, [{ part: 'pcb.SW1', at: 0.1, changed: true }]);
		const { belt, box } = report.joints;
		// The chip reads the press at its next millisecond and runs the motor: both joints move together from then on.
		assert.deepStrictEqual([belt.moves, box.moves].map(moves => (moves as readonly { from: number }[]).map(move => move.from)), [[0.102], [0.102]]);
		// The box closes the switch at 290 and the bridge brakes within the millisecond the chip reads it in: it stops before
		// its end plate, and the belt with it.
		const closed = report.senses!['pcb.SW2'];
		assert.deepStrictEqual([closed.is, (closed as { times: number }).times], ['closed', 1]);
		assert.ok(box.end > 290 && box.end < 300, String(box.end));
		assert.strictEqual(belt.end, box.end);
		assert.deepStrictEqual(report.boards['pcb'].nets['IN2'], { rises: 1 });
		assert.deepStrictEqual([report.ok, report.findings], [true, []]);
		// The motor turned as far as the belt went, at 40 mm a turn.
		assert.strictEqual(Math.round((report.boards['pcb'].actuators!['M1'] as { turns: number }).turns * 40 * 1e3) / 1e3, Math.round(belt.end * 1e3) / 1e3);
		// Its samples rise from the press on, and stand still after the brake.
		assert.deepStrictEqual(belt.samples.slice(0, 2), [0, 0]);
		assert.deepStrictEqual(belt.samples.slice(-3), [belt.end, belt.end, belt.end]);
	});

	test('a box against its end plate stays there while the belt runs on under it: the drive slips, which its end says, and nothing is found', () => {
		const report = runBaseHalfWorld(conveyor(), [{ object: 'pcb', circuit: conveyorBoard(), firmware }], conveyorChip(false), { for: 4, presses: press });
		const { belt, box } = report.joints;
		assert.strictEqual(box.end, 300);
		assert.ok(belt.end > 400, String(belt.end));
		const arrived = box.ends!.find(end => end.end === 300)!;
		assert.ok(arrived.at > 2 && arrived.at < 2.5 && arrived.left === undefined, JSON.stringify(box.ends));
		// The drive slipped there from the box's arrival to the end of the run, as far as the belt ran on under it (D187).
		assert.deepStrictEqual([arrived.slipped?.from, arrived.slipped?.to, Math.abs(arrived.slipped!.by - (belt.end - 300)) < 1e-6], [arrived.at, 4, true]);
		assert.deepStrictEqual([report.ok, report.findings, (report.boards['pcb'].actuators!['M1'] as { stalls?: unknown }).stalls], [true, [], undefined]);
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
		assert.strictEqual(report.joints['x'].end, 60);
		assert.deepStrictEqual(report.findings.map(finding => [finding.kind, finding.where]), [['stalled', 'pcb.M1']]);
		const at = report.findings[0].at;
		assert.ok(at > 2.2 && at < 2.4, String(at));
		assert.match(report.findings[0].message, /^pcb\.M1 drives the joint "x" into its end at 60 from [0-9.]+ s, and stalls there with its shaft held, and draws up to 0\.943 A there while it is driven so\./);
		assert.deepStrictEqual((report.boards['pcb'].actuators!['M1'] as { stalls: unknown }).stalls, [[at, 4]]);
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
		// 10 - 0.2 mm at 40 mm a turn of 3200 microsteps is 784 steps, a tenth of a millisecond apart from 0.
		assert.strictEqual(report.joints['x'].end, 0.2);
		assert.deepStrictEqual(report.senses!['pcb.SW1'], { is: 'closed', closed: [[0.0783, 0.2]], times: 1 });
		assert.deepStrictEqual(report.boards['pcb'].actuators!['U2'], { is: 'stepper', microsteps: 16, steps: { forward: 0, back: 784 }, turns: -0.245, fastest: { hertz: 10000, at: 0 }, ignored: 0, lost: 0 });
		assert.deepStrictEqual([report.ok, report.findings], [true, []]);
	});

	test('a stepper stepped on into its end loses the steps beyond it: the finding "lost steps"', () => {
		const report = runBaseHalfWorld(axis('x <= -1'), [{ object: 'pcb', circuit: axisBoard(), firmware }], homing(), { for: 0.09995, presses: [] });
		assert.strictEqual(report.joints['x'].end, 0);
		// The 800th step reaches 0, at 0.0799 s; the steps from the 801st, at 0.08 s, move nothing.
		assert.deepStrictEqual(report.joints['x'].ends, [{ at: 0.0799, end: 0 }]);
		assert.deepStrictEqual(report.findings.map(finding => [finding.kind, finding.where, finding.at]), [['lost steps', 'pcb.U2', 0.08]]);
		assert.deepStrictEqual((report.boards['pcb'].actuators!['U2'] as { lost: number }).lost, 1000 - 800);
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
		const { boards, findings, notModelled, ...rest } = runner.report();
		const pieces = { ...rest, presses: [{ part: 'pcb.SW1', at: 0.1, changed }], boards, findings, notModelled };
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
		// 10 - 5 mm is 400 steps: the 400th at 0.0399 s.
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
		assert.ok(encoder.end > 10, String(encoder.end));
	});

	test('a servo commanded past the end of its arm\'s joint holds there, straining: the finding "stalled"', () => {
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
		// From the middle of its travel, 90 degrees, with the arm at 45: 45 degrees more at 600 a second, from 0.0024 s.
		assert.strictEqual(report.joints['arm'].end, 90);
		assert.deepStrictEqual(report.joints['arm'].ends, [{ at: 0.078, end: 90 }]);
		assert.deepStrictEqual(report.findings.map(finding => [finding.kind, finding.where, finding.at]), [['stalled', 'pcb.S1', 0.078]]);
		assert.strictEqual((report.boards['pcb'].actuators!['S1'] as { angle: number }).angle, 135);
	});

	test('a world that cannot be run is refused in words that say what is wrong and what there is', () => {
		const refused = (json: object, circuit: IBaseHalfBoardCircuit = conveyorBoard()) => {
			try {
				runBaseHalfWorld(world(json), [{ object: 'pcb', circuit, firmware }], conveyorChip(true), { for: 1, presses: [] });
			} catch (error) {
				assert.ok(error instanceof BaseHalfWorldRunError);
				return error.message;
			}
			return undefined;
		};
		const objects = [{ name: 'pcb', board: 'conveyor.board.json' }];
		assert.strictEqual(refused({ world: 1, objects: [{ name: 'cap', steps: [{ name: 'cap', do: 'box', from: [0, 0, 0], to: [1, 1, 1] }] }] }), 'The world holds no board to run: a world runs the boards it holds, each an object written with "board".');
		assert.strictEqual(refused({ world: 1, parameters: { x: 0 }, objects, drives: [{ part: 'pcb.SW1', joint: 'x', per: 8 }] }), 'drives[0]: "pcb.SW1" is a part whose model is "button", and a drive is moved by a motor, a stepper, or a servo.');
		assert.strictEqual(refused({ world: 1, parameters: { x: 0 }, objects, drives: [{ part: 'pcb.M9', joint: 'x', per: 8 }] }), 'drives[0]: "pcb.M9" is no part with a model on the board of "pcb", and a drive is moved by a motor, a stepper, or a servo.');
		assert.strictEqual(refused({ world: 1, parameters: { x: 0 }, objects, senses: [{ part: 'pcb.M1', closed: 'x > 1' }] }), 'senses[0]: "pcb.M1" is a part whose model is "motor", and a sense of "closed" sets a button, which is closed while its condition holds.');
		assert.strictEqual(refused({ world: 1, parameters: { x: 0 }, objects, senses: [{ part: 'pcb.SW2', wiper: 'x' }] }), 'senses[0]: "pcb.SW2" is a part whose model is "button", and a sense of "wiper" sets a potentiometer, whose wiper it moves.');
		assert.strictEqual(refused({ world: 1, objects: [...objects, { name: 'cap', steps: [{ name: 'cap', do: 'box', from: [0, 0, 0], to: [1, 1, 1] }] }], controls: [{ object: 'cap', part: 'pcb.M1' }] }), 'controls[0]: "pcb.M1" is a part whose model is "motor", and a control presses a button.');
		assert.strictEqual(refused({ world: 1, objects: [...objects, { name: 'lamp', steps: [{ name: 'lens', do: 'box', from: [0, 0, 0], to: [1, 1, 1] }] }], lights: [{ object: 'lamp', part: 'pcb.SW1' }] }), 'lights[0]: "pcb.SW1" is a part whose model is "button", and a light of the world shows a part whose model is "led".');
		// An object that shows a body shows one of its board's (D189).
		const block = { world: 1, objects: [...objects, { name: 'block', steps: [{ name: 'body', do: 'box', from: [0, 0, 0], to: [1, 1, 1] }] }] };
		const heated: IBaseHalfBoardCircuit = { ...conveyorBoard(), bodies: new Map([['hotend', { capacity: 2, loss: 0.065, most: 285 }], ['bed', { capacity: 350, loss: 1 }]]) };
		assert.strictEqual(refused({ ...block, heats: [{ object: 'block', body: 'pcb.hotend' }] }), 'heats[0]: "pcb.hotend" is no body of the board of "pcb", which has none: a board file names the bodies its heaters heat in "bodies".');
		assert.strictEqual(refused({ ...block, heats: [{ object: 'block', body: 'pcb.nozzle' }] }, heated), 'heats[0]: "pcb.nozzle" is no body of the board of "pcb", whose bodies are "hotend", "bed".');
		assert.strictEqual(refused({ ...block, heats: [{ object: 'block', body: 'pcb.bed' }] }, heated), undefined);
	});

	test('the runner gives the values of every joint together, the senses, and each board\'s runner, at any moment', () => {
		const runner = startBaseHalfWorldRun(conveyor(), [{ object: 'pcb', circuit: conveyorBoard(), firmware }], conveyorChip(false));
		assert.deepStrictEqual([...runner.values()], [['box', 0], ['belt', 0]]);
		assert.deepStrictEqual([runner.joints, [...runner.senses], runner.boards.map(board => board.object)], [['belt', 'box'], [['pcb.SW2', false]], ['pcb']]);
		runner.advance(0.1);
		runner.press('pcb.SW1');
		runner.advance(1);
		const values = runner.values();
		assert.ok(values.get('belt')! > 50 && values.get('belt') === values.get('box'));
		assert.ok(runner.boards[0].runner.actuator('M1')!.speed! > 3);
		const report: IBaseHalfWorldRunReport = runner.report();
		assert.strictEqual(report.ran, 1);
		// A runner that has reported runs no further.
		runner.advance(2);
		assert.strictEqual(runner.time, 1);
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
		// The chip read the wiper where the knob was set, from then on.
		assert.deepStrictEqual([report.boards['pcb'].analog!['U1.PC0'].reads, report.senses!['pcb.SW1']], [512, { is: 'closed', closed: [[0.1, 0.2]], times: 1 }]);
		assert.deepStrictEqual(report.joints['knob'], { start: 0, end: 135, least: 0, most: 135, travel: 135, moves: [{ from: 0.1, to: 0.1, start: 0, end: 135 }], ends: [{ at: 0, end: 0, left: 0.1 }], samples: [0, 0, 135] });
	});
});
