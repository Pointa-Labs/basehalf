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
 * an ATmega328P (docs/specs/world-running.md, criteria 5 to 8): a conveyor
 * whose button starts its belt and whose end switch stops it, a printer's
 * axis homed by its stepper, a servo that a knob turns, and two boards in one
 * world.
 */
suite('BaseHalf worlds: a world runs its boards\' firmware, and its joints move (D182)', function () {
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

	const conveyor = {
		world: 1,
		parameters: { belt: 0, travel: { value: 0, range: [0, 300] } },
		objects: [
			{ name: 'frame', steps: [{ name: 'rail', do: 'box', from: [-20, -30, -10], to: [340, 30, 0] }] },
			{ name: 'parcel', at: ['travel', 0, 0], steps: [{ name: 'body', do: 'box', from: [0, -15, 0], to: [30, 15, 30] }] },
			{ name: 'startButton', at: [-30, 40, 0], steps: [{ name: 'cap', do: 'cylinder', from: [0, 0, 0], to: [0, 0, 6], radius: 6 }] },
			{ name: 'pcb', board: 'conveyor.board.json', at: [-60, 60, 0] }
		],
		drives: [{ part: 'pcb.J2', joint: 'belt', per: 40 }, { part: 'pcb.J2', joint: 'travel', per: 40, slips: true }],
		senses: [{ part: 'pcb.J4', closed: 'travel >= 290' }],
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
				objects: [...conveyor.objects, { name: 'axisBoard', board: 'axis.board.json', at: [200, 60, 0] }],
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

	test('the conveyor: its start button runs the belt by a wave on its bridge, the parcel closes the end switch, and the firmware brakes it there', async () => {
		const { exitCode, report, text } = await run({ run: 'conveyor.world.json', for: 4, press: [{ part: 'startButton', at: 0.5, for: 0.1 }] });
		assert.strictEqual(exitCode, 0, text);
		const board = report.boards['pcb'];
		assert.deepStrictEqual(board.serial, [{ pin: 'U1.PD1', baud: 9615, text: 'start\r\nend\r\n' }]);
		assert.deepStrictEqual(report.presses, [{ part: 'pcb.J3', at: 0.5, changed: true }]);
		const { belt, travel } = report.joints;
		// It begins within a millisecond of the press and runs until the switch at 290, which the firmware reads within some
		// microseconds, and the brake stops it within the next 5 mm.
		const moved = (travel.moves as readonly { from: number; to: number }[])[0];
		assert.ok(moved.from > 0.5 && moved.from < 0.502, String(moved.from));
		const closed = report.senses!['pcb.J4'] as { readonly closed: readonly (readonly [number, number])[]; readonly times: number };
		assert.deepStrictEqual([closed.times, closed.closed[0][1]], [1, 4]);
		assert.ok(travel.end > 290 && travel.end < 295.5, String(travel.end));
		assert.strictEqual(belt.end, travel.end);
		// The light is lit while the belt runs, from the press until the firmware reads the switch.
		const lit = board.lights['D1'].on![0];
		assert.ok(lit[0] > 0.5 && lit[0] < 0.501 && lit[1] > closed.closed[0][0] && lit[1] < closed.closed[0][0] + 0.0001, JSON.stringify(board.lights));
		// The wave is timer 0's at 976.6 Hz, and the motor turned on it at some 166 rpm of its 200: the wave coasts between its
		// pulses, where its winding's current falls to nothing, so it turns by the current a pulse of 0.817 ms brings, and at its
		// speed it carries 0.1 A on average, which its friction takes (D187).
		assert.ok(board.nets['IN1'].rises > 2200, JSON.stringify(board.nets['IN1']));
		const motor = board.actuators!['J2'] as { most: { rpm: number }; turns: number; steady: { rpm: number; amps: number } };
		assert.ok(motor.most.rpm > 160 && motor.most.rpm < 170, String(motor.most.rpm));
		assert.deepStrictEqual([Math.abs(motor.steady.rpm - motor.most.rpm) < 1, motor.steady.amps], [true, 0.1]);
		assert.strictEqual(Math.round(motor.turns * 40 * 1e3), Math.round(belt.end * 1e3));
		// The motor drew its most at the end of its first pulse, from rest: toward 6 V over its 6 ohms and the bridge's two
		// switches, 0.9434 A, by the time constant of its way, 3 mH over 6.36 ohms: 0.9434 x (1 - e^(-0.817 / 0.4717)) = 0.7765 A,
		// less the little its first turning took from it (D187).
		assert.deepStrictEqual(board.currents?.parts?.['J2'], { amps: 0.776, at: 0.501642 });
		assert.deepStrictEqual([report.ok, report.findings, board.findings], [true, [], []]);
		// The same request gives the same report, byte for byte.
		assert.strictEqual((await run({ run: 'conveyor.world.json', for: 4, press: [{ part: 'startButton', at: 0.5, for: 0.1 }] })).text, text);
	});

	test('with no switch that stops it, the parcel stays at its end plate while the belt runs on under it; a belt with an end stalls the motor there', async () => {
		// The end switch where the parcel never comes: the firmware runs the belt on, and the parcel's drive slips.
		await fs.writeFile(join(folder, 'slip.world.json'), JSON.stringify({ ...conveyor, senses: [{ part: 'pcb.J4', closed: 'travel >= 400' }] }));
		const slip = await run({ run: 'slip.world.json', for: 5, press: [{ part: 'startButton', at: 0.5, for: 0.1 }] });
		assert.strictEqual(slip.exitCode, 0, slip.text);
		const { belt, travel } = slip.report.joints;
		assert.deepStrictEqual([travel.end, travel.ends!.map(end => end.end), slip.report.findings], [300, [0, 300], []]);
		// The belt runs on at the speed the wave's pulses give, some 166 rpm: 40 mm a turn for the 4.5 s after the press.
		assert.ok(belt.end > 450, String(belt.end));
		// The parcel's end says that its drive slipped there, from its arrival to the end of the run, and how far the belt ran on (D187).
		const arrived = travel.ends![1];
		assert.deepStrictEqual([arrived.slipped?.from, arrived.slipped?.to, Math.abs(arrived.slipped!.by - (belt.end - 300)) < 1e-5], [arrived.at, 5, true]);

		// The belt with ends of its own, 200 mm apart, and a drive that does not slip: the motor stalls there under its wave, and
		// draws its stall current through the bridge in each pulse.
		await fs.writeFile(join(folder, 'stall.world.json'), JSON.stringify({ ...conveyor, parameters: { belt: { value: 0, range: [0, 200] }, travel: conveyor.parameters.travel }, senses: [{ part: 'pcb.J4', closed: 'travel >= 400' }] }));
		const stall = await run({ run: 'stall.world.json', for: 5, press: [{ part: 'startButton', at: 0.5, for: 0.1 }] });
		assert.strictEqual(stall.exitCode, 1);
		const found = stall.report.findings;
		assert.deepStrictEqual(found.map(finding => [finding.kind, finding.where, finding.at]), [['stalled', 'pcb.J2', stall.report.joints['belt'].ends![1].at]]);
		assert.match(found[0].message, /draws up to 0\.943 A there/);
		// One stall, from the end to the end of the run: the gaps of the wave between its pulses are within it.
		assert.deepStrictEqual((stall.report.boards['pcb'].actuators!['J2'] as { stalls: unknown }).stalls, [[found[0].at, 5]]);
		assert.deepStrictEqual([stall.report.joints['belt'].end, stall.report.joints['travel'].end], [200, 200]);
	});

	test('the printer\'s axis: homed at 10 kHz to its switch at 0.5 mm, then 4000 steps away; driven past its end, it loses steps', async () => {
		const { exitCode, report, text } = await run({ run: 'axis.world.json', for: 2, every: 0.25 });
		assert.strictEqual(exitCode, 0, text);
		assert.deepStrictEqual(report.boards['pcb'].serial[0].text, 'homed\r\ndone\r\n');
		const x = report.joints['x'];
		// 120 - 0.5 mm at 40 mm a turn of 3200 microsteps is 9560 steps; 4000 more is 50 mm.
		assert.deepStrictEqual([x.start, x.least, x.end, (x.moves as unknown[]).length, x.samples.length], [120, 0.5, 50.5, 2, 9]);
		const stepper = report.boards['pcb'].actuators!['U2'] as { microsteps: number; steps: { forward: number; back: number }; fastest: { hertz: number }; lost: number };
		assert.deepStrictEqual([stepper.microsteps, stepper.steps, stepper.lost], [16, { forward: 4000, back: 9560 }, 0]);
		assert.ok(Math.abs(stepper.fastest.hertz - 10000) < 20, String(stepper.fastest.hertz));
		assert.strictEqual((report.senses!['pcb.J3'] as { times: number }).times, 1);
		assert.deepStrictEqual(report.boards['pcb'].currents?.parts?.['U2'], { amps: 0.5, at: 0 });

		// With the switch where the carriage never comes, it is stepped on into the end at 0.
		const crash = await run({ run: 'crash.world.json', for: 1.5 });
		assert.strictEqual(crash.exitCode, 1);
		assert.deepStrictEqual(crash.report.findings.map(finding => [finding.kind, finding.where]), [['lost steps', 'pcb.U2']]);
		assert.deepStrictEqual(crash.report.joints['x'].ends, [{ at: crash.report.joints['x'].ends![0].at, end: 0 }]);
		assert.ok((crash.report.boards['pcb'].actuators!['U2'] as { lost: number }).lost > 4000);
	});

	test('the knob: the servo goes where the potentiometer behind the knob says, and the arm\'s joint follows it', async () => {
		const at = async (value: number) => (await run({ run: 'knob.world.json', for: 1, set: { knob: value } })).report;
		const middle = await at(135), full = await at(270), none = await at(0);
		// The wiper at its middle reads 512 of 1024, which the firmware sends as 1472 microseconds: 90 degrees, where the servo
		// stands, so it does not move.
		assert.deepStrictEqual([middle.boards['pcb'].analog?.['U1.PC0'].reads, (middle.boards['pcb'].actuators!['J2'] as { width: number }).width, middle.joints['arm'].travel], [512, 1472, 0]);
		assert.ok(Math.abs(full.joints['arm'].end - 180) < 0.1, String(full.joints['arm'].end));
		assert.deepStrictEqual([none.joints['arm'].end, none.joints['arm'].ends], [0, [{ at: none.joints['arm'].ends![0].at, end: 0 }]]);
		// From 90 to 0 at 600 degrees a second: 0.15 s after the first command.
		assert.ok(none.joints['arm'].ends![0].at > 0.165 && none.joints['arm'].ends![0].at < 0.175, JSON.stringify(none.joints['arm'].ends));
		assert.deepStrictEqual([middle.ok, full.ok, none.ok], [true, true, true]);
	});

	test('two boards in one world run on one time base, and the run of each keeps ahead of real time', async () => {
		const started = performance.now();
		const { exitCode, report, text } = await run({ run: 'machine.world.json', for: 4, press: [{ part: 'startButton', at: 0.5, for: 0.1 }] });
		const took = (performance.now() - started) / 1000;
		assert.strictEqual(exitCode, 0, text);
		assert.deepStrictEqual(Object.keys(report.boards), ['pcb', 'axisBoard']);
		assert.deepStrictEqual([report.boards['pcb'].serial[0].text, report.boards['axisBoard'].serial[0].text], ['start\r\nend\r\n', 'homed\r\ndone\r\n']);
		assert.strictEqual(report.joints['x'].end, 50.5);
		assert.ok(report.joints['travel'].end > 290);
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
		assert.strictEqual(await refused({ run: 'conveyor.world.json', every: 0.0015 }), '"every" is the time between two samples of a joint in the report, in seconds: a whole number of milliseconds, from 0.001 to the time of the run; it is 0.1 unless given.');
		assert.strictEqual(await refused({ run: 'conveyor.world.json', watch: ['IN1'] }), '"watch" does not go with "run". Its fields are "run", "for", "press", "serial", "set", "ambient", "every", "firmware".');
		await fs.writeFile(join(folder, 'wrong.world.json'), JSON.stringify({ ...conveyor, drives: [{ part: 'pcb.J4', joint: 'belt', per: 40 }] }));
		assert.strictEqual(await refused({ run: 'wrong.world.json' }), 'drives[0]: "pcb.J4" is a part whose model is "button", and a drive is moved by a motor, a stepper, or a servo.');
		await fs.writeFile(join(folder, 'lonely.world.json'), JSON.stringify({ world: 1, objects: [conveyor.objects[0]] }));
		assert.strictEqual(await refused({ run: 'lonely.world.json' }), 'The world holds no board to run: a world runs the boards it holds, each an object written with "board".');
		await fs.writeFile(join(folder, 'missing.world.json'), JSON.stringify({ world: 1, objects: [{ name: 'pcb', board: 'nothing.board.json' }] }));
		assert.strictEqual(await refused({ run: 'missing.world.json' }), 'The board file nothing.board.json of "pcb" is not there or cannot be read.');
		await fs.writeFile(join(folder, 'drive.world.json'), JSON.stringify({ ...conveyor, drives: [{ part: 'pcb', joint: 'belt', per: 40 }] }));
		assert.match((await refused({ run: 'drive.world.json' }))!, /^drives\[0\]\.part: "part" is a part of a board of the world/);
	});
});
