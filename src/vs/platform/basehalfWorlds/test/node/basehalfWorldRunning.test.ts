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
import { runBaseHalfWorldCommand } from '../../node/basehalfWorldCommand.js';
import { CONVEYOR_FIRMWARE, HOMING_FIRMWARE, KNOB_FIRMWARE } from './basehalfWorldRunFirmware.js';

/**
 * A world that runs, through the command, with firmware a compiler wrote for
 * an ATmega328P (docs/specs/world-running.md, criteria 5 to 8), under
 * physics (docs/specs/world-physics.md, D193): a conveyor whose button starts
 * its belt, which carries a loose parcel to the end switch it presses, which
 * stops it; a printer's axis homed by its stepper; a servo that a knob turns;
 * and two boards in one world.
 */
suite('BaseHalf worlds: a world runs its boards\' firmware, and its joints move (D182, D193)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let folder: string;

	/** The conveyor's board: a supply of 6 V for the motor and 5 V for the chip, a bridge, the motor's connector, a start button, an end switch, a light; the nets of the motor's current of 0.78 A are 0.3 mm wide (D191). */
	const conveyorBoard = `{
		"board": 1,
		"outline": { "rect": [70, 44] },
		"parts": [
			{ "name": "J1", "footprint": "pinrow3", "at": [-30, 0], "rotate": 90, "value": "supply 6 V and 5 V", "pins": { "VM": 1, "VCC": 2, "GND": 3 }, "model": { "is": "supply", "volts": { "VM": 6, "VCC": 5, "GND": 0 } } },
			{ "name": "U1", "footprint": "dip28", "at": [-8, 0], "value": "ATmega328P",
				"pins": { "PD0": 2, "PD1": 3, "PD2": 4, "PD3": 5, "VCC": 7, "GND": 8, "PD5": 11, "PD6": 12, "PB5": 19 },
				"model": { "is": "atmega328p", "clock": 16000000, "firmware": "conveyor.hex" } },
			{ "name": "U2", "footprint": "pinrow6", "at": [14, 12], "value": "DRV8833 carrier", "pins": { "IN1": 1, "IN2": 2, "OUT1": 3, "OUT2": 4, "VM": 5, "GND": 6 }, "model": "bridge" },
			{ "name": "J2", "footprint": "pinrow2", "at": [28, 12], "value": "belt motor", "model": "motor" },
			{ "name": "J3", "footprint": "pinrow2", "at": [14, -12], "value": "start button", "model": "button" },
			{ "name": "J4", "footprint": "pinrow2", "at": [28, -12], "value": "end switch", "model": "button" },
			{ "name": "J5", "footprint": "pinrow2", "at": [14, 0], "value": "serial", "pins": { "RX": 1, "TX": 2 } },
			{ "name": "R1", "footprint": "0603", "at": [4, -16], "value": "330", "model": "resistor" },
			{ "name": "D1", "footprint": "0603", "at": [8, -16], "value": "green", "pins": { "K": 1, "A": 2 }, "model": "led" }
		],
		"nets": [
			{ "name": "VM", "pins": ["J1.VM", "U2.VM"], "width": 0.3 },
			{ "name": "5V", "pins": ["J1.VCC", "U1.VCC"] },
			{ "name": "GND", "pins": ["J1.GND", "U1.GND", "U2.GND", "J3.2", "J4.2", "D1.K"], "width": 0.3 },
			{ "name": "START", "pins": ["U1.PD2", "J3.1"] },
			{ "name": "END", "pins": ["U1.PD3", "J4.1"] },
			{ "name": "IN1", "pins": ["U1.PD5", "U2.IN1"] },
			{ "name": "IN2", "pins": ["U1.PD6", "U2.IN2"] },
			{ "name": "MA", "pins": ["U2.OUT1", "J2.1"], "width": 0.3 },
			{ "name": "MB", "pins": ["U2.OUT2", "J2.2"], "width": 0.3 },
			{ "name": "RX", "pins": ["U1.PD0", "J5.RX"] },
			{ "name": "TX", "pins": ["U1.PD1", "J5.TX"] },
			{ "name": "LIGHT", "pins": ["U1.PB5", "R1.1"] },
			{ "name": "LIGHT_A", "pins": ["R1.2", "D1.A"] }
		]
	}`;

	/** The axis's board: a supply of 12 V and 5 V, a step driver's carrier at a sixteenth by its MS pins, the motor's connector, and the switch at the axis's end. */
	const axisBoard = `{
		"board": 1,
		"outline": { "rect": [70, 44] },
		"parts": [
			{ "name": "J1", "footprint": "pinrow3", "at": [-30, 0], "rotate": 90, "value": "supply 12 V and 5 V", "pins": { "VM": 1, "VCC": 2, "GND": 3 }, "model": { "is": "supply", "volts": { "VM": 12, "VCC": 5, "GND": 0 } } },
			{ "name": "U1", "footprint": "dip28", "at": [-8, 0], "value": "ATmega328P",
				"pins": { "PD0": 2, "PD1": 3, "PD4": 6, "VCC": 7, "GND": 8, "PD7": 13, "PB0": 14, "PB1": 15 },
				"model": { "is": "atmega328p", "clock": 16000000, "firmware": "homing.hex" } },
			{ "name": "U2", "footprint": "pinrow8", "at": [14, 12], "value": "A4988 carrier", "pins": { "EN": 1, "MS1": 2, "MS2": 3, "MS3": 4, "STEP": 5, "DIR": 6, "VM": 7, "GND": 8 }, "model": "stepper" },
			{ "name": "J2", "footprint": "pinrow4", "at": [28, 12], "value": "X motor" },
			{ "name": "J3", "footprint": "pinrow2", "at": [14, -12], "value": "X end switch", "model": "button" },
			{ "name": "J5", "footprint": "pinrow2", "at": [14, 0], "value": "serial", "pins": { "RX": 1, "TX": 2 } }
		],
		"nets": [
			{ "name": "VM", "pins": ["J1.VM", "U2.VM"] },
			{ "name": "5V", "pins": ["J1.VCC", "U1.VCC", "U2.MS1", "U2.MS2", "U2.MS3"] },
			{ "name": "GND", "pins": ["J1.GND", "U1.GND", "U2.GND", "J3.2"] },
			{ "name": "STEP", "pins": ["U1.PB1", "U2.STEP"] },
			{ "name": "DIR", "pins": ["U1.PB0", "U2.DIR"] },
			{ "name": "EN", "pins": ["U1.PD7", "U2.EN"] },
			{ "name": "XMIN", "pins": ["U1.PD4", "J3.1"] },
			{ "name": "RX", "pins": ["U1.PD0", "J5.RX"] },
			{ "name": "TX", "pins": ["U1.PD1", "J5.TX"] }
		]
	}`;

	/** The knob's board: a potentiometer whose wiper the chip measures, and a servo's connector. */
	const knobBoard = `{
		"board": 1,
		"outline": { "rect": [60, 40] },
		"parts": [
			{ "name": "J1", "footprint": "pinrow2", "at": [-26, 0], "rotate": 90, "value": "supply 5 V", "pins": { "VCC": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VCC": 5, "GND": 0 } } },
			{ "name": "U1", "footprint": "dip28", "at": [-6, 0], "value": "ATmega328P", "pins": { "VCC": 7, "GND": 8, "PB1": 15, "PC0": 23 },
				"model": { "is": "atmega328p", "clock": 16000000, "firmware": "knob.hex" } },
			{ "name": "RV1", "footprint": "pinrow3", "at": [16, -10], "value": "10k", "model": "potentiometer" },
			{ "name": "J2", "footprint": "pinrow3", "at": [16, 10], "value": "arm servo", "pins": { "SIG": 1, "VCC": 2, "GND": 3 }, "model": "servo" }
		],
		"nets": [
			{ "name": "5V", "pins": ["J1.VCC", "U1.VCC", "RV1.3", "J2.VCC"] },
			{ "name": "GND", "pins": ["J1.GND", "U1.GND", "RV1.1", "J2.GND"] },
			{ "name": "WIPER", "pins": ["U1.PC0", "RV1.2"] },
			{ "name": "SIG", "pins": ["U1.PB1", "J2.SIG"] }
		]
	}`;

	/**
	 * The conveyor under physics (D193): its frame's top is the belt's surface,
	 * which its motor moves at 40 mm a turn, the parcel of 100 g lies loose on
	 * it with its far face at 30, and the end switch is the face of the end
	 * plate at 320, which the parcel presses with the belt's push.
	 */
	const conveyor = {
		world: 1,
		parameters: { belt: 0 },
		objects: [
			{ name: 'frame', surface: { joint: 'belt', along: [1, 0, 0] }, steps: [{ name: 'rail', do: 'box', from: [-20, -30, -10], to: [340, 30, 0] }] },
			{ name: 'parcel', moves: 'free', mass: 100, steps: [{ name: 'body', do: 'box', from: [0, -15, 0], to: [30, 15, 30] }] },
			{ name: 'endPlate', steps: [{ name: 'plate', do: 'box', from: [320, -30, 2], to: [330, 30, 40] }] },
			{ name: 'startButton', at: [-30, 40, 0], steps: [{ name: 'cap', do: 'cylinder', from: [0, 0, 0], to: [0, 0, 6], radius: 6 }] },
			{ name: 'pcb', board: 'conveyor.board.json', at: [-60, 60, 0] }
		],
		drives: [{ part: 'pcb.J2', joint: 'belt', per: 40 }],
		senses: [{ part: 'pcb.J4', touch: 'endPlate', by: ['parcel'], force: 0.2 }],
		controls: [{ object: 'startButton', part: 'pcb.J3' }]
	};
	const axis = (closed: string) => ({
		world: 1,
		parameters: { x: { value: 120, range: [0, 220] } },
		objects: [
			{ name: 'rail', steps: [{ name: 'bar', do: 'box', from: [-20, -10, -10], to: [260, 10, 0] }] },
			{ name: 'carriage', at: ['x', 0, 0], steps: [{ name: 'block', do: 'box', from: [0, -15, 0], to: [40, 15, 20] }] },
			{ name: 'pcb', board: 'axis.board.json', at: [-60, 60, 0] }
		],
		drives: [{ part: 'pcb.U2', joint: 'x', per: 40 }],
		senses: [{ part: 'pcb.J3', closed }]
	});
	const knob = {
		world: 1,
		parameters: { knob: { value: 135, range: [0, 270] }, arm: { value: 90, range: [0, 180] } },
		objects: [
			{ name: 'dial', turn: { around: 'z', at: [0, 0, 0], angle: 'knob' }, steps: [{ name: 'cap', do: 'cylinder', from: [0, 0, 0], to: [0, 0, 8], radius: 10 }] },
			{ name: 'lever', at: [60, 0, 0], turn: { around: 'z', at: [60, 0, 0], angle: 'arm' }, steps: [{ name: 'bar', do: 'box', from: [0, -3, 0], to: [40, 3, 3] }] },
			{ name: 'pcb', board: 'knob.board.json', at: [0, 60, 0] }
		],
		drives: [{ part: 'pcb.J2', joint: 'arm', per: 360 }],
		senses: [{ part: 'pcb.RV1', wiper: 'knob / 270' }]
	};

	setup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-world-run-'));
		const files: Record<string, string> = {
			'conveyor.board.json': conveyorBoard, 'conveyor.hex': CONVEYOR_FIRMWARE, 'conveyor.world.json': JSON.stringify(conveyor, undefined, '\t'),
			'axis.board.json': axisBoard, 'homing.hex': HOMING_FIRMWARE, 'axis.world.json': JSON.stringify(axis('x <= 0.5'), undefined, '\t'), 'crash.world.json': JSON.stringify(axis('x <= -1'), undefined, '\t'),
			'knob.board.json': knobBoard, 'knob.hex': KNOB_FIRMWARE, 'knob.world.json': JSON.stringify(knob, undefined, '\t'),
			// Two boards in one world: the conveyor and the axis, each with what it drives and senses.
			'machine.world.json': JSON.stringify({
				world: 1,
				parameters: { ...conveyor.parameters, ...axis('x <= 0.5').parameters },
				// The axis beside the belt, 100 mm away, where its carriage meets nothing of it.
				objects: [
					...conveyor.objects,
					{ name: 'rail', at: [0, 100, 0], steps: [{ name: 'bar', do: 'box', from: [-20, -10, -10], to: [260, 10, 0] }] },
					{ name: 'carriage', at: ['x', 100, 0], steps: [{ name: 'block', do: 'box', from: [0, -15, 0], to: [40, 15, 20] }] },
					{ name: 'axisBoard', board: 'axis.board.json', at: [200, 160, 0] }
				],
				drives: [...conveyor.drives, { part: 'axisBoard.U2', joint: 'x', per: 40 }],
				senses: [...conveyor.senses, { part: 'axisBoard.J3', closed: 'x <= 0.5' }],
				controls: conveyor.controls
			}, undefined, '\t')
		};
		for (const [name, text] of Object.entries(files)) {
			await fs.writeFile(join(folder, name), text);
		}
	});

	teardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	async function run(request: object): Promise<{ readonly exitCode: number; readonly report: IBaseHalfWorldRunReport & { readonly error?: string; readonly errors?: readonly { readonly path: string; readonly message: string }[] }; readonly text: string }> {
		const result = await runBaseHalfWorldCommand(JSON.stringify(request), folder);
		return { exitCode: result.exitCode, report: result.output as IBaseHalfWorldRunReport & { error?: string }, text: JSON.stringify(result.output) };
	}

	test('the conveyor: its start button runs the belt by a wave on its bridge, the parcel presses the end switch, and the firmware brakes it there', async () => {
		const { exitCode, report, text } = await run({ run: 'conveyor.world.json', for: 4, press: [{ part: 'startButton', at: 0.5, for: 0.1 }] });
		assert.strictEqual(exitCode, 0, text);
		const board = report.boards['pcb'];
		assert.deepStrictEqual(board.serial, [{ pin: 'U1.PD1', baud: 9615, text: 'start\r\nend\r\n' }]);
		assert.deepStrictEqual(report.presses, [{ part: 'pcb.J3', at: 0.5, changed: true }]);
		const belt = report.joints['belt'], parcel = report.objects!['parcel'];
		// It begins within a millisecond of the press, and the belt carries the parcel 290 mm to the end plate, where it presses the
		// switch, which the firmware reads within some microseconds; the brake stops the belt within the next 5 mm, which it slips
		// under the parcel.
		const moved = (belt.moves as readonly { from: number; to: number }[])[0];
		assert.ok(moved.from >= 0.5 && moved.from < 0.502, String(moved.from));
		const closed = report.senses!['pcb.J4'] as { readonly closed: readonly (readonly [number, number])[]; readonly times: number };
		assert.strictEqual(closed.times, 1);
		assert.ok(Math.abs(parcel.end[0] - 305) < 0.2 && Math.abs(parcel.end[1]) < 0.5, JSON.stringify(parcel.end));
		assert.ok(belt.end > 290 && belt.end < 295.5, String(belt.end));
		// The braked belt stands, and the parcel stays pressed against the plate: the belt's friction pushed it there with some 0.4 N
		// while it slid beneath (the plate's own friction holding a part of its weight), and once the belt stands its static friction
		// holds what the plate pushes back with, some 0.3 N on the physics alone, above the switch's 0.2 N. So the switch stays closed
		// to the end of the run (D205: the friction is the solver's, which sticks; the run's own friction toward the belt's speed let
		// go of the parcel once the belt stood, and the switch opened).
		assert.ok(closed.closed.length === 1 && closed.closed[0][1] === 4 && closed.closed[0][0] < moved.to, JSON.stringify([closed, belt.moves]));
		// The light is lit while the belt runs, from the press until the firmware reads the switch.
		const lit = board.lights['D1'].on![0];
		assert.ok(lit[0] > 0.5 && lit[0] < 0.501 && lit[1] > closed.closed[0][0] && lit[1] < closed.closed[0][0] + 0.0001, JSON.stringify(board.lights));
		// The wave is timer 0's at 976.6 Hz, and the motor turned on it at some 168 rpm of its 200: the wave coasts between its
		// pulses, where its winding's current goes on through the bridge's diodes and falls to nothing within the gap, so it turns
		// by the current a pulse of 0.817 ms brings and what its diodes carry after it, and at its speed it carries 0.1 A on
		// average, which its friction takes (D187, D195).
		assert.ok(board.nets['IN1'].rises > 2200, JSON.stringify(board.nets['IN1']));
		const motor = board.actuators!['J2'] as { most: { rpm: number }; turns: number; steady: { rpm: number; amps: number } };
		assert.ok(motor.most.rpm > 165 && motor.most.rpm < 170, String(motor.most.rpm));
		assert.deepStrictEqual([Math.abs(motor.steady.rpm - motor.most.rpm) < 1, Math.abs(motor.steady.amps - 0.1) <= 0.001], [true, true]);
		assert.strictEqual(Math.round(motor.turns * 40 * 1e3), Math.round(belt.end * 1e3));
		// The motor drew its most at the end of its second pulse. The first takes it from rest toward 6 V over its 6 ohms and the
		// bridge's two switches, 0.9434 A, by the time constant of its way, 3 mH over 6.36 ohms: 0.9434 x (1 - e^(-0.817 / 0.4717))
		// = 0.7765 A. In the gap of 0.207 ms after it, the bridge's diodes carry that current on against the 6 V and their curve, 1.55 V
		// for the two at 0.78 A and 1.30 V at 0.1 A, and 0.094 A of it is left when the second pulse begins, which takes it from there:
		// 1.8 mA more at its end than where the two held 1.6 V at every current (D187, D195, D206). Against it stands what the motor's
		// turning makes, by the shaft's way in the millisecond before: under the first millisecond's torque, 0.1274 N·m less its
		// friction's 0.0258 on the rotor's and the parcel's 5.58e-4 kg·m², that way is a t² / 2, 0.091 rad/s over the millisecond, and
		// the current at the second pulse's end is 0.7896 A. Until D224 a substep took its whole change of speed before its move, the
		// way read 5/8 of a t², 0.114 rad/s, and the current 0.7889 A.
		assert.deepStrictEqual(board.currents?.parts?.['J2'], { amps: 0.79, at: 0.502666 });
		// The parcel met the plate at the belt's speed, 168 rpm at 40 mm a turn: 112 mm/s.
		const met = report.contacts!.find(contact => contact.a === 'endPlate' && contact.b === 'parcel')!;
		assert.ok(Math.abs(met.speed - 168 * 40 / 60) < 2 && Math.abs(met.from[0] - closed.closed[0][0]) < 0.002, JSON.stringify(report.contacts));
		assert.deepStrictEqual([report.ok, report.findings, board.findings], [true, [], []]);
		// The same request gives the same report, byte for byte.
		assert.strictEqual((await run({ run: 'conveyor.world.json', for: 4, press: [{ part: 'startButton', at: 0.5, for: 0.1 }] })).text, text);
	});

	test('with no switch that stops it, the parcel stays at its end plate while the belt runs on under it; a belt with an end stalls the motor there', async () => {
		// The end switch where the parcel never comes: the firmware runs the belt on, and the parcel stays at the plate, which friction lets
		// the belt slip under. The plate is smooth to the parcel, a pair of no friction (D195): with friction there, what the plate holds
		// of the parcel's weight is the solver's to choose, as it is of two rigid bodies pressed at two faces, and the belt's push under it
		// is no figure by hand (measured, the plate pressed it down with some 0.35 N more).
		const elsewhere = { ...conveyor, objects: [...conveyor.objects, { name: 'farPlate', steps: [{ name: 'plate', do: 'box', from: [400, -30, 2], to: [410, 30, 40] }] }], senses: [{ part: 'pcb.J4', touch: 'farPlate', by: ['parcel'], force: 0.2 }], pairs: [{ objects: ['parcel', 'endPlate'], friction: 0 }] };
		await fs.writeFile(join(folder, 'slip.world.json'), JSON.stringify(elsewhere));
		const slip = await run({ run: 'slip.world.json', for: 5, press: [{ part: 'startButton', at: 0.5, for: 0.1 }] });
		assert.strictEqual(slip.exitCode, 0, slip.text);
		const belt = slip.report.joints['belt'], parcel = slip.report.objects!['parcel'];
		assert.ok(Math.abs(parcel.end[0] - 305) < 0.2 && belt.end > 450, JSON.stringify([parcel.end, belt.end]));
		assert.deepStrictEqual(slip.report.findings, []);
		// The belt's friction on the parcel, 0.5 × 0.1 kg × 9.81 = 0.49 N at the belt's 6.37 mm, is 3.12 mN·m at the shaft: 12.1 mA more
		// of the motor's current, which turns a little slower under it.
		const motor = slip.report.boards['pcb'].actuators!['J2'] as { rpm: number; steady: { amps: number } };
		assert.ok(Math.abs(motor.steady.amps - (0.0995 + 0.0121)) <= 0.002 && motor.rpm < 165, JSON.stringify(motor));

		// The belt with ends of its own, 200 mm apart: the motor stalls there under its wave by the end, and draws its stall current in
		// each pulse, and what the bridge's diodes carry on in each gap: some 0.5 A on average over each millisecond (D195).
		await fs.writeFile(join(folder, 'stall.world.json'), JSON.stringify({ ...elsewhere, parameters: { belt: { value: 0, range: [0, 200] } } }));
		const stall = await run({ run: 'stall.world.json', for: 5, press: [{ part: 'startButton', at: 0.5, for: 0.1 }] });
		assert.strictEqual(stall.exitCode, 1);
		const found = stall.report.findings;
		assert.deepStrictEqual(found.map(finding => [finding.kind, finding.where, finding.at]), [['stalled', 'pcb.J2', stall.report.joints['belt'].ends![1].at]]);
		assert.match(found[0].message, /the end of the joint "belt" at 200 holds it, and its shaft turned less than a tenth of a degree in 0\.2 s, drawing 0\.[45][0-9]* A/);
		// One stall, from the end to the end of the run: the gaps of the wave between its pulses are within it.
		const stalls = (stall.report.boards['pcb'].actuators!['J2'] as { stalls: readonly (readonly [number, number])[] }).stalls;
		assert.deepStrictEqual([stalls.length, stalls[0][1]], [1, 5]);
		assert.ok(stalls[0][0] - found[0].at <= 0.011, JSON.stringify(stalls));
		assert.strictEqual(stall.report.joints['belt'].end, 200);
		// The parcel went as far as the belt.
		assert.ok(Math.abs(stall.report.objects!['parcel'].end[0] - 215) < 2, JSON.stringify(stall.report.objects!['parcel'].end));
	});

	test('the printer\'s axis: homed at 10 kHz to its switch at 0.5 mm, then 4000 steps away; driven past its end, it loses steps', async () => {
		const { exitCode, report, text } = await run({ run: 'axis.world.json', for: 2, every: 0.25 });
		assert.strictEqual(exitCode, 0, text);
		assert.deepStrictEqual(report.boards['pcb'].serial[0].text, 'homed\r\ndone\r\n');
		const x = report.joints['x'];
		// 120 - 0.5 mm at 40 mm a turn of 3200 microsteps is 9560 steps; 4000 more is 50 mm. Its switch follows its steps, at which the
		// firmware stops; its carriage of 24 g rings about each place it stops at by some hundredths of a millimetre, and stands there.
		assert.deepStrictEqual([x.start, x.samples.length], [120, 9]);
		assert.ok(Math.abs(x.end - 50.5) < 0.001 && x.least > 0.4 && x.least <= 0.5, JSON.stringify(x));
		const moves = x.moves as readonly { from: number; to: number; start: number; end: number }[];
		assert.ok(Math.abs(moves[0].end - 0.5) < 0.1 && moves.some(move => move.start < 1 && move.end > 50), JSON.stringify(moves));
		const stepper = report.boards['pcb'].actuators!['U2'] as { microsteps: number; steps: { forward: number; back: number }; fastest: { hertz: number }; lost: number };
		assert.deepStrictEqual([stepper.microsteps, stepper.steps, stepper.lost], [16, { forward: 4000, back: 9560 }, 0]);
		assert.ok(Math.abs(stepper.fastest.hertz - 10000) < 20, String(stepper.fastest.hertz));
		assert.strictEqual((report.senses!['pcb.J3'] as { times: number }).times, 1);
		// Its driver draws what its coils lose, 0.361 A at 12 V, and the work its coils do on its rotor (D238): most as they start it
		// away from the switch, at most their 0.283 N·m at the 19.6 rad/s of 10 kHz in sixteenths, 0.824 A in all.
		const drawn = report.boards['pcb'].currents?.parts?.['U2'] as { amps: number; at: number };
		const away = moves.find(move => move.start < 1 && move.end > 50)!;
		assert.ok(drawn.amps > 0.361 && drawn.amps <= 0.824 && drawn.at >= away.from && drawn.at - away.from < 0.01, JSON.stringify([drawn, away]));

		// With the switch where the carriage never comes, it is stepped on into the end at 0, where it falls back four full steps at a
		// time, and comes to its end again.
		const crash = await run({ run: 'crash.world.json', for: 1.5 });
		assert.strictEqual(crash.exitCode, 1);
		assert.deepStrictEqual(crash.report.findings.map(finding => [finding.kind, finding.where]), [['lost steps', 'pcb.U2']]);
		assert.match(crash.report.findings[0].message, /the end of the joint "x" at 0 holds its rotor/);
		const ends = crash.report.joints['x'].ends!;
		assert.ok(ends.length > 1 && ends.every(end => end.end === 0), JSON.stringify(ends.slice(0, 3)));
		assert.ok((crash.report.boards['pcb'].actuators!['U2'] as { lost: number }).lost > 4000);
	});

	test('the knob: the servo goes where the potentiometer behind the knob says, and the arm\'s joint follows it', async () => {
		const at = async (value: number) => (await run({ run: 'knob.world.json', for: 1, set: { knob: value } })).report;
		const middle = await at(135), full = await at(270), none = await at(0);
		// The wiper at its middle reads 512 of 1024, which the firmware sends as 1472 microseconds: 90 degrees, where the servo
		// stands, so it does not move.
		assert.deepStrictEqual([middle.boards['pcb'].analog?.['U1.PC0'].reads, (middle.boards['pcb'].actuators!['J2'] as { width: number }).width, middle.joints['arm'].travel], [512, 1472, 0]);
		assert.ok(Math.abs(full.joints['arm'].end - 180) < 0.1, String(full.joints['arm'].end));
		// At its end, which the servo holds it against within some micrometres.
		assert.deepStrictEqual([Math.abs(none.joints['arm'].end) < 1e-3, none.joints['arm'].ends], [true, [{ at: none.joints['arm'].ends![0].at, end: 0 }]]);
		// From 90 to 0 at 600 degrees a second, 0.15 s after the first command, and the 17.5 ms its rotor of 3000 g·cm² takes to gather
		// its speed of 10.47 rad/s by its 0.18 N·m.
		assert.ok(none.joints['arm'].ends![0].at > 0.165 + 0.0175 - 0.005 && none.joints['arm'].ends![0].at < 0.175 + 0.0175, JSON.stringify(none.joints['arm'].ends));
		assert.deepStrictEqual([middle.ok, full.ok, none.ok], [true, true, true]);
	});

	test('two boards in one world run on one time base, and the run of each keeps ahead of real time', async () => {
		const started = performance.now();
		const { exitCode, report, text } = await run({ run: 'machine.world.json', for: 4, press: [{ part: 'startButton', at: 0.5, for: 0.1 }] });
		const took = (performance.now() - started) / 1000;
		assert.strictEqual(exitCode, 0, text);
		assert.deepStrictEqual(Object.keys(report.boards), ['pcb', 'axisBoard']);
		assert.deepStrictEqual([report.boards['pcb'].serial[0].text, report.boards['axisBoard'].serial[0].text], ['start\r\nend\r\n', 'homed\r\ndone\r\n']);
		assert.ok(Math.abs(report.joints['x'].end - 50.5) < 0.001, String(report.joints['x'].end));
		assert.ok(Math.abs(report.objects!['parcel'].end[0] - 305) < 0.2, JSON.stringify(report.objects!['parcel'].end));
		// Two chips at 16 MHz, one of them stepped at 10 kHz with its currents worked out, the other a motor by a wave: 4 s of the
		// world in less than 4 s of the machine's, the loading of the engine with them.
		assert.ok(took < 4, `${took} s`);
	});

	test('what cannot be run is refused in words that say what is wrong and what there is', async () => {
		const refused = async (request: object) => {
			const result = await run(request);
			assert.strictEqual(result.exitCode, 1);
			return result.report.error ?? result.report.errors?.map(error => `${error.path}: ${error.message}`).join('\n');
		};
		assert.strictEqual(await refused({ run: 'conveyor.world.json', press: [{ part: 'lid', at: 0, for: 1 }] }), '"lid" is neither a control of the world nor a button of a board it holds, written as "pcb.SW1"; the controls are "startButton".');
		assert.strictEqual(await refused({ run: 'conveyor.world.json', press: [{ part: 'pcb.J2', at: 0, for: 1 }] }), '"pcb.J2" is neither a control of the world nor a button of a board it holds, written as "pcb.SW1"; the controls are "startButton".');
		assert.strictEqual(await refused({ run: 'conveyor.world.json', serial: [{ board: 'frame', at: 0, text: 'go' }] }), '"serial" sends text to "frame", which is no board of the world; "pcb" has one.');
		assert.strictEqual(await refused({ run: 'conveyor.world.json', for: 601 }), '"for" is how long the world runs, in seconds of its own time: more than 0 and at most 600.');
		assert.strictEqual(await refused({ run: 'conveyor.world.json', every: 0.0015 }), '"every" is the time between two samples of a joint and of a body in the report, in seconds: a whole number of milliseconds, from 0.001 to the time of the run; without it the samples are 0.1 s apart, or further apart for a run of more than 20 s, 201 at most.');
		assert.strictEqual(await refused({ run: 'conveyor.world.json', watch: ['IN1'] }), '"watch" does not go with "run". Its fields are "run", "for", "press", "serial", "set", "ambient", "every", "firmware", "pictures", "hand", "sense", "expect".');
		await fs.writeFile(join(folder, 'wrong.world.json'), JSON.stringify({ ...conveyor, drives: [{ part: 'pcb.J4', joint: 'belt', per: 40 }] }));
		assert.strictEqual(await refused({ run: 'wrong.world.json' }), 'drives[0]: "pcb.J4" is a part whose model is "button", and a drive is moved by a motor, a stepper, or a servo.');
		// A world without a board runs its bodies alone (D193).
		await fs.writeFile(join(folder, 'lonely.world.json'), JSON.stringify({ world: 1, objects: [{ name: 'floor', steps: [{ name: 'slab', do: 'box', from: [-50, -50, -10], to: [50, 50, 0] }] }, conveyor.objects[1]] }));
		const lonely = await run({ run: 'lonely.world.json', for: 0.2 });
		assert.deepStrictEqual([lonely.exitCode, lonely.report.boards, Math.abs(lonely.report.objects!['parcel'].end[2] - 15) < 0.1], [0, {}, true], lonely.text);
		await fs.writeFile(join(folder, 'missing.world.json'), JSON.stringify({ world: 1, objects: [{ name: 'pcb', board: 'nothing.board.json' }] }));
		assert.strictEqual(await refused({ run: 'missing.world.json' }), 'The board file nothing.board.json of "pcb" is not there or cannot be read.');
		await fs.writeFile(join(folder, 'drive.world.json'), JSON.stringify({ ...conveyor, drives: [{ part: 'pcb', joint: 'belt', per: 40 }] }));
		assert.match((await refused({ run: 'drive.world.json' }))!, /^drives\[0\]\.part: "part" is a part of a board of the world/);
	});
});
