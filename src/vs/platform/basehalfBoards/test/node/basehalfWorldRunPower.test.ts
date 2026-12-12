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
import { BaseHalfBoardModel, IBaseHalfBoardCircuit } from '../../common/basehalfBoardCircuit.js';
import { BaseHalfBoardChipMaker } from '../../common/basehalfBoardRun.js';
import { IBaseHalfWorldRunBoard, IBaseHalfWorldRunRequest, runBaseHalfWorld as runWorld, startBaseHalfWorldRun as startRun } from '../../common/basehalfWorldRun.js';
import { readBaseHalfWorldRunBoard } from '../../common/basehalfWorldRunBoards.js';
import { testFootprints } from '../common/basehalfBoardTestFootprints.js';
import { circuitOf, playedChip } from '../common/basehalfBoardTestPlayed.js';

/**
 * A world's controls that latch, a button closed at rest, power over time in
 * a world, and what a world's run said nothing of before
 * (docs/specs/world-running.md, criteria 27 to 30, D187), the board's chip
 * played by a script, its run under physics (D193).
 */
suite('BaseHalf boards: a key that latches powers a world\'s board, and what its run says (D187, D193)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let engine: IBaseHalfWorldPhysicsEngine;
	suiteSetup(async () => {
		engine = await loadBaseHalfWorldPhysics();
	});
	/** The worlds here have no body that the run moves: their joints turn their actuators' rotors (D193). */
	const runBaseHalfWorld = (world: IBaseHalfWorld, boards: readonly IBaseHalfWorldRunBoard[], makeChip: BaseHalfBoardChipMaker, request: IBaseHalfWorldRunRequest) => runWorld(world, boards, makeChip, { engine, meshes: new Map() }, request);
	const startBaseHalfWorldRun = (world: IBaseHalfWorld, boards: readonly IBaseHalfWorldRunBoard[], makeChip: BaseHalfBoardChipMaker) => startRun(world, boards, makeChip, { engine, meshes: new Map() });

	const chip: BaseHalfBoardModel = { is: 'chip', chip: 'atmega328p', clock: 1_000_000, firmware: undefined };
	const firmware = new Uint8Array(2);

	function world(json: object): IBaseHalfWorld {
		const reading = readBaseHalfWorld(JSON.stringify(json));
		assert.deepStrictEqual(reading.errors, undefined);
		return reading.world!;
	}

	/**
	 * A conveyor's board behind a key: the key's contact in the chip's supply line, a start button, a stop button that is
	 * closed at rest and opens while it is pressed, and a bridge whose motor supply is `vm`.
	 */
	const keyedBoard = (vm = '6V'): IBaseHalfBoardCircuit => circuitOf({
		J1: [{ is: 'supply', volts: new Map([['M', 6], ['L', 5], ['GND', 0]]) }, { M: '6V', L: 'RAW', GND: 'GND' }],
		SW3: [{ is: 'button' }, { 1: 'RAW', 2: '5V' }],
		U1: [chip, { VCC: '5V', GND: 'GND', PD2: 'START', PD3: 'STOP', PD5: 'IN1', PD6: 'IN2' }],
		U2: [{ is: 'bridge' }, { IN1: 'IN1', IN2: 'IN2', OUT1: 'A', OUT2: 'B', VM: vm, GND: 'GND' }],
		M1: [{ is: 'motor' }, { 1: 'A', 2: 'B' }],
		SW1: [{ is: 'button' }, { 1: 'START', 2: 'GND' }],
		SW2: [{ is: 'button', normally: 'closed' }, { 1: 'STOP', 2: 'GND' }]
	});

	/** Its firmware, played: from its reset it waits for the start button, runs the motor, and brakes when the stop button opens. */
	const conveyorChip = (): BaseHalfBoardChipMaker => {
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
			// The stop button is closed at rest, so its pin reads low; pressed, it opens, and the pin's pull-up reads high.
			if (running && io.read('PD3')) {
				running = false;
				io.set('PD6', 'high');
			}
		});
	};

	const conveyor = () => world({
		world: 1,
		parameters: { belt: 0 },
		objects: [
			{ name: 'pcb', board: 'conveyor.board.json' },
			{ name: 'startButton', steps: [{ name: 'cap', do: 'box', from: [0, 0, 0], to: [10, 10, 4] }] },
			{ name: 'stopButton', steps: [{ name: 'cap', do: 'box', from: [20, 0, 0], to: [30, 10, 4] }] },
			{ name: 'keySwitch', steps: [{ name: 'barrel', do: 'box', from: [40, 0, 0], to: [50, 10, 4] }] }
		],
		drives: [{ part: 'pcb.M1', joint: 'belt', per: 40 }],
		controls: [{ object: 'startButton', part: 'pcb.SW1' }, { object: 'stopButton', part: 'pcb.SW2' }, { object: 'keySwitch', part: 'pcb.SW3', latch: true }]
	});

	test('a key that latches turns over at each press and stays: the board starts from its reset when it is turned on, stops when it is turned off, and does not start its motor by itself when it is turned on again', () => {
		const presses = [{ part: 'keySwitch', at: 0.1, for: 0.1 }, { part: 'startButton', at: 0.3, for: 0.1 }, { part: 'keySwitch', at: 1, for: 0.1 }, { part: 'keySwitch', at: 1.5, for: 0.1 }];
		const report = runBaseHalfWorld(conveyor(), [{ object: 'pcb', circuit: keyedBoard(), firmware }], conveyorChip(), { for: 3, presses });
		// Each press of the key says whether it holds its contact after it; its let-go a tenth of a second later changes nothing.
		assert.deepStrictEqual(report.presses, [
			{ part: 'pcb.SW3', at: 0.1, changed: true, held: true },
			{ part: 'pcb.SW1', at: 0.3, changed: true },
			{ part: 'pcb.SW3', at: 1, changed: true, held: false },
			{ part: 'pcb.SW3', at: 1.5, changed: true, held: true }
		]);
		const pcb = report.boards['pcb'];
		assert.deepStrictEqual([report.ok, report.findings, pcb.findings, pcb.chip?.powered], [true, [], [], [[0.1, 1], [1.5, 3]]]);
		// The motor runs from the press of the start button, which the chip reads at its next millisecond, 0.301 s, in the step of the physics
		// from then, and coasts from the key's
		// turning off: its winding's current ends, and it slows by its friction alone. After the key is turned on again it stands.
		const belt = report.joints['belt'];
		const moves = belt.moves as readonly { from: number; to: number }[];
		assert.deepStrictEqual([moves.length, moves[0].from], [1, 0.301]);
		assert.ok(moves[0].to > 1 && moves[0].to < 1.5, JSON.stringify(moves));
		assert.deepStrictEqual(pcb.nets['IN1'], { rises: 1 });

		// The runner turns the key at a press, and a release leaves it as it is.
		const runner = startBaseHalfWorldRun(conveyor(), [{ object: 'pcb', circuit: keyedBoard(), firmware }], conveyorChip());
		assert.deepStrictEqual([runner.press('keySwitch'), [...runner.latched], runner.boards[0].runner.powered], [true, ['pcb.SW3'], true]);
		assert.deepStrictEqual([runner.release('keySwitch'), [...runner.latched], runner.boards[0].runner.powered], [false, ['pcb.SW3'], true]);
		runner.advance(0.01);
		assert.deepStrictEqual([runner.press('pcb.SW3'), [...runner.latched], runner.boards[0].runner.powered], [true, [], false]);
		runner.dispose();
	});

	test('a stop button that is closed at rest opens while it is pressed, which the chip reads and brakes at', () => {
		const presses = [{ part: 'keySwitch', at: 0.1, for: 0.1 }, { part: 'startButton', at: 0.3, for: 0.1 }, { part: 'stopButton', at: 0.8, for: 0.1 }];
		const report = runBaseHalfWorld(conveyor(), [{ object: 'pcb', circuit: keyedBoard(), firmware }], conveyorChip(), { for: 1.5, presses });
		assert.deepStrictEqual([report.presses?.[2], report.boards['pcb'].nets['IN2'], report.ok], [{ part: 'pcb.SW2', at: 0.8, changed: true }, { rises: 1 }, true]);
		// Braked at the chip's next millisecond after the press: the belt stops within a fifth of a second.
		const moves = report.joints['belt'].moves as readonly { from: number; to: number }[];
		assert.ok(moves[0].to > 0.801 && moves[0].to < 1, JSON.stringify(moves));
	});

	test('a bridge whose motor supply is in no net is "no power" when the firmware first drives it, where before its motor only stood still', () => {
		const presses = [{ part: 'keySwitch', at: 0.1, for: 0.1 }, { part: 'startButton', at: 0.3, for: 0.1 }];
		const report = runBaseHalfWorld(conveyor(), [{ object: 'pcb', circuit: keyedBoard('NOVM'), firmware }], conveyorChip(), { for: 1, presses });
		const pcb = report.boards['pcb'];
		assert.deepStrictEqual([report.ok, pcb.findings.map(finding => [finding.kind, finding.where, finding.at, finding.message]), report.joints['belt'].end], [false, [
			['no power', 'U2.VM', 0.301, 'U2.VM does not reach a high level, so the motor driver "U2" has no power and drives nothing, while its inputs tell it to drive.']
		], 0]);
	});

	test('a stepper stepped at a steady rate gives its steady speed and current, and the supply\'s', () => {
		const board = circuitOf({
			J1: [{ is: 'supply', volts: new Map([['M', 12], ['L', 5], ['GND', 0]]) }, { M: '12V', L: '5V', GND: 'GND' }],
			U1: [chip, { VCC: '5V', GND: 'GND', PD2: 'STEP', PD3: 'DIR' }],
			U2: [{ is: 'stepper', microsteps: 1 }, { STEP: 'STEP', DIR: 'DIR', VM: '12V', GND: 'GND' }]
		});
		// A step each millisecond from 0.1 s to 0.6 s: 1000 full steps a second of 200 is 300 turns a minute.
		const stepping = playedChip(['PD2', 'PD3'], 500, (cycle, io) => {
			io.set('PD3', 'high');
			io.set('PD2', cycle >= 100_000 && cycle < 600_000 && cycle % 1000 === 0 ? 'high' : 'low');
		});
		const turning = world({ world: 1, parameters: { x: 0 }, objects: [{ name: 'pcb', board: 'axis.board.json' }], drives: [{ part: 'pcb.U2', joint: 'x', per: 8 }] });
		const report = runBaseHalfWorld(turning, [{ object: 'pcb', circuit: board, firmware }], stepping, { for: 1, presses: [] });
		// From where its rotor's speed is first steady, a few milliseconds after its first step, to its last (D238): what its coils lose,
		// their 1.7 A held in each, peak, through 1.5 ohms in the two, 4.335 W, at 12 V, since at 300 rpm the supply still pushes all of
		// that current against what its turning makes and its inductance; nothing turns its load, so its coils' work is none on the mean.
		// The supply's is that and the chip's 0.65 mA at 1 MHz and 5 V.
		const { from, to, ...steady } = (report.boards['pcb'].actuators!['U2'] as { steady: { from: number; to: number } }).steady;
		assert.deepStrictEqual(steady, { rpm: 300, amps: 0.361, supplies: { J1: 0.362 } });
		assert.ok(from >= 0.101 && from <= 0.11 && to >= 0.599 && to <= 0.6, JSON.stringify([from, to]));
	});

	test('a board of a world is given another firmware by its object, which its microcontroller runs in place of its own; a board without one is refused it in words', () => {
		const chipBoard = `{ "board": 1, "outline": { "rect": [20, 10] }, "parts": [{ "name": "U1", "footprint": "0603", "at": [0, 0], "pins": { "VCC": 1, "GND": 2 }, "model": { "is": "atmega328p", "clock": 1000000, "firmware": "build/main.hex" } }], "nets": [] }`;
		assert.deepStrictEqual([readBaseHalfWorldRunBoard('pcb', 'main.board.json', chipBoard, testFootprints, undefined).chip, readBaseHalfWorldRunBoard('pcb', 'main.board.json', chipBoard, testFootprints, undefined, 'probe.hex').chip],
			[{ part: 'U1', firmware: 'build/main.hex', kind: 'atmega328p' }, { part: 'U1', firmware: 'probe.hex', given: true, kind: 'atmega328p' }]);
		const lampBoard = `{ "board": 1, "outline": { "rect": [20, 10] }, "parts": [{ "name": "R1", "footprint": "0603", "at": [0, 0], "model": "resistor" }], "nets": [] }`;
		assert.deepStrictEqual(readBaseHalfWorldRunBoard('lamp', 'lamp.board.json', lampBoard, testFootprints, undefined, 'probe.hex').problem,
			'"firmware" gives "lamp" the firmware probe.hex, and its board lamp.board.json has no microcontroller to run it.');
	});

	test('a control\'s "latch" is true or false, and anything else is an error of the file at its field', () => {
		const json = (latch: unknown) => JSON.stringify({ world: 1, objects: [{ name: 'pcb', board: 'conveyor.board.json' }, { name: 'keySwitch', steps: [{ name: 'barrel', do: 'box', from: [0, 0, 0], to: [10, 10, 4] }] }], controls: [{ object: 'keySwitch', part: 'pcb.SW3', latch }] });
		assert.deepStrictEqual([readBaseHalfWorld(json(true)).world?.controls?.[0].latch, readBaseHalfWorld(json(false)).world?.controls?.[0].latch], [true, undefined]);
		assert.deepStrictEqual(readBaseHalfWorld(json('yes')).errors?.map(error => [error.path, error.message]), [['controls[0].latch', '"latch" is true for a control that a press turns over and that stays, as a key or a toggle switch, and false or left out for a button that is pressed while it is held.']]);
	});
});
