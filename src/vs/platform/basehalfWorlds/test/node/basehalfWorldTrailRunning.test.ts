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
import { THERMOSTAT_FIRMWARE } from '../../../basehalfBoards/test/node/basehalfBoardHeatFirmware.js';
import { assertNear, assertTrail } from '../../../basehalfBoards/test/node/basehalfWorldTestPhysics.js';
import { runBaseHalfWorldCommand } from '../../node/basehalfWorldCommand.js';
import { SQUARE_FIRMWARE } from './basehalfWorldTrailFirmware.js';

/**
 * The trail of a nozzle, through the command (docs/specs/world-running.md,
 * "Trails", criteria 18 and 19): a board whose ATmega328P runs a sketch that
 * the Arduino command line compiled, stepping three axes and an extruder to
 * draw a square of 20 mm at two heights, in a world whose nozzle leaves a
 * trail while the extruder feeds; and the hot end of the tests of heat as a
 * second board of the same world.
 */
suite('BaseHalf worlds: the trail of a nozzle that firmware moves, and a hot end beside it (D185, D193)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let folder: string;

	/** Four step drivers at a sixteenth, on the pins of the sketch; their supply's nets, of 2 A at rest, 0.8 mm wide (D191). */
	const printerBoard = `{
		"board": 1,
		"outline": { "rect": [90, 60] },
		"parts": [
			{ "name": "J1", "footprint": "pinrow3", "at": [-40, 0], "rotate": 90, "value": "supply 12 V and 5 V", "pins": { "VM": 1, "VCC": 2, "GND": 3 }, "model": { "is": "supply", "volts": { "VM": 12, "VCC": 5, "GND": 0 } } },
			{ "name": "U1", "footprint": "dip28", "at": [-18, 0], "value": "ATmega328P", "pins": { "PD0": 2, "PD1": 3, "PD2": 4, "PD3": 5, "PD4": 6, "VCC": 7, "GND": 8, "PD5": 11, "PD6": 12, "PD7": 13, "PB4": 18, "PB5": 19 }, "model": { "is": "atmega328p", "clock": 16000000, "firmware": "square.hex" } },
			{ "name": "UX", "footprint": "pinrow4", "at": [10, 20], "value": "X step driver", "pins": { "STEP": 1, "DIR": 2, "VM": 3, "GND": 4 }, "model": { "is": "stepper", "microsteps": 16 } },
			{ "name": "UY", "footprint": "pinrow4", "at": [10, 7], "value": "Y step driver", "pins": { "STEP": 1, "DIR": 2, "VM": 3, "GND": 4 }, "model": { "is": "stepper", "microsteps": 16 } },
			{ "name": "UZ", "footprint": "pinrow4", "at": [10, -7], "value": "Z step driver", "pins": { "STEP": 1, "DIR": 2, "VM": 3, "GND": 4 }, "model": { "is": "stepper", "microsteps": 16 } },
			{ "name": "UE", "footprint": "pinrow4", "at": [10, -20], "value": "extruder step driver", "pins": { "STEP": 1, "DIR": 2, "VM": 3, "GND": 4 }, "model": { "is": "stepper", "microsteps": 16 } },
			{ "name": "J8", "footprint": "pinrow2", "at": [-40, 14], "value": "serial", "pins": { "RX": 1, "TX": 2 } }
		],
		"nets": [
			{ "name": "VM", "pins": ["J1.VM", "UX.VM", "UY.VM", "UZ.VM", "UE.VM"], "width": 0.8 },
			{ "name": "5V", "pins": ["J1.VCC", "U1.VCC"] },
			{ "name": "GND", "pins": ["J1.GND", "U1.GND", "UX.GND", "UY.GND", "UZ.GND", "UE.GND"], "width": 0.8 },
			{ "name": "XSTEP", "pins": ["U1.PD2", "UX.STEP"] },
			{ "name": "XDIR", "pins": ["U1.PD5", "UX.DIR"] },
			{ "name": "YSTEP", "pins": ["U1.PD3", "UY.STEP"] },
			{ "name": "YDIR", "pins": ["U1.PD6", "UY.DIR"] },
			{ "name": "ZSTEP", "pins": ["U1.PD4", "UZ.STEP"] },
			{ "name": "ZDIR", "pins": ["U1.PD7", "UZ.DIR"] },
			{ "name": "ESTEP", "pins": ["U1.PB4", "UE.STEP"] },
			{ "name": "EDIR", "pins": ["U1.PB5", "UE.DIR"] },
			{ "name": "RX", "pins": ["U1.PD0", "J8.RX"] },
			{ "name": "TX", "pins": ["U1.PD1", "J8.TX"] }
		]
	}`;

	/** The hot end of the tests of heat: a heater of 12 V and 40 W, a thermistor of 100 kilohms under 4.7 kilohms, and its block; its MOSFET in a TO-220 and the nets of the heater's 3.3 A 1.6 mm wide (D191). */
	const hotEndBoard = `{
		"board": 1,
		"outline": { "rect": [70, 44] },
		"bodies": { "hotend": { "capacity": 2, "loss": 0.065, "most": 285 } },
		"parts": [
			{ "name": "J1", "footprint": "pinrow3", "at": [-30, 0], "rotate": 90, "value": "supply 12 V and 5 V", "pins": { "VM": 1, "VCC": 2, "GND": 3 }, "model": { "is": "supply", "volts": { "VM": 12, "VCC": 5, "GND": 0 } } },
			{ "name": "U1", "footprint": "dip28", "at": [-8, 0], "value": "ATmega328P", "pins": { "PD0": 2, "PD1": 3, "VCC": 7, "GND": 8, "PB0": 14, "PB1": 15, "PC0": 23 }, "model": { "is": "atmega328p", "clock": 16000000, "firmware": "thermostat.hex" } },
			{ "name": "Q1", "footprint": "to220", "at": [10, 8], "value": "N-channel MOSFET", "pins": { "G": 1, "D": 2, "S": 3 }, "model": { "is": "mosfet", "amps": 10 } },
			{ "name": "J5", "footprint": "pinrow2", "at": [24, 8], "value": "heater cartridge 12 V 40 W", "model": { "is": "heater", "watts": 40, "volts": 12, "body": "hotend" } },
			{ "name": "R1", "footprint": "0603", "at": [10, -8], "value": "4.7k", "model": "resistor" },
			{ "name": "J6", "footprint": "pinrow2", "at": [24, -8], "value": "thermistor 100k 3950", "model": { "is": "thermistor", "ohms": 100000, "beta": 3950, "body": "hotend" } },
			{ "name": "J8", "footprint": "pinrow2", "at": [-30, 14], "value": "serial", "pins": { "RX": 1, "TX": 2 } }
		],
		"nets": [
			{ "name": "VM", "pins": ["J1.VM", "J5.1"], "width": 1.6 },
			{ "name": "5V", "pins": ["J1.VCC", "U1.VCC", "R1.1"] },
			{ "name": "GND", "pins": ["J1.GND", "U1.GND", "Q1.S", "J6.2"], "width": 1.6 },
			{ "name": "HEAT_GATE", "pins": ["U1.PB0", "Q1.G"] },
			{ "name": "HEAT", "pins": ["Q1.D", "J5.2"], "width": 1.6 },
			{ "name": "TEMP", "pins": ["U1.PC0", "R1.2", "J6.1"] },
			{ "name": "RX", "pins": ["U1.PD0", "J8.RX"] },
			{ "name": "TX", "pins": ["U1.PD1", "J8.TX"] }
		]
	}`;

	/** A nozzle at the joints x, y, and z over a bed, the printer's board, and the hot end's; x and y on belts of 40 mm a turn, z on a lead screw of 8 mm, the filament on a drive gear of 3200 sixteenths for 93 mm. */
	const printer = {
		world: 1,
		parameters: { x: { value: 10, range: [0, 200] }, y: { value: 10, range: [0, 200] }, z: { value: 0.2, range: [0, 100] }, e: 0 },
		objects: [
			{ name: 'bed', steps: [{ name: 'plate', do: 'box', from: [0, 0, -3], to: [200, 200, 0] }] },
			{ name: 'nozzle', at: ['x', 'y', 'z'], steps: [{ name: 'tip', do: 'cone', from: [0, 0, 0], to: [0, 0, 10], radius: [0.2, 3] }] },
			{ name: 'pcb', board: 'printer.board.json', at: [250, 0, 0] },
			{ name: 'heater', board: 'hotend.board.json', at: [250, 80, 0] }
		],
		drives: [
			{ part: 'pcb.UX', joint: 'x', per: 40 }, { part: 'pcb.UY', joint: 'y', per: 40 },
			{ part: 'pcb.UZ', joint: 'z', per: 8 }, { part: 'pcb.UE', joint: 'e', per: '3200 / 93' }
		],
		trails: [{ object: 'nozzle', while: 'e' }]
	};

	setup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-world-trail-'));
		const files: Record<string, string> = {
			'printer.board.json': printerBoard, 'square.hex': SQUARE_FIRMWARE,
			'hotend.board.json': hotEndBoard, 'thermostat.hex': THERMOSTAT_FIRMWARE,
			'printer.world.json': JSON.stringify(printer, undefined, '\t')
		};
		for (const [name, text] of Object.entries(files)) {
			await fs.writeFile(join(folder, name), text);
		}
	});

	teardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	async function run(request: object): Promise<{ readonly exitCode: number; readonly report: IBaseHalfWorldRunReport; readonly text: string }> {
		const result = await runBaseHalfWorldCommand(JSON.stringify(request), folder);
		return { exitCode: result.exitCode, report: result.output as IBaseHalfWorldRunReport, text: JSON.stringify(result.output) };
	}

	test('the firmware draws a square of 20 mm at two heights while it feeds: a trail of 160 mm in two layers of 80 mm, and the hot end heats beside it', async () => {
		const { exitCode, report, text } = await run({ run: 'printer.world.json', for: 2 });
		assert.strictEqual(exitCode, 0, text);
		assert.deepStrictEqual(report.boards['pcb'].serial[0].text, 'layer 1\r\nlayer 2\r\ndone\r\n');
		const square = (z: number) => [[10, 10, z], [30, 10, z], [30, 30, z], [10, 30, z], [10, 10, z]];
		// Under physics its rotors follow its steps within micrometres and ring about a corner, and the next side begins in the millisecond
		// the last ends in, at whose end the trail takes its point (D193): each corner within 0.05 mm, the path's own tolerance, and each
		// layer 80 mm within 0.1 mm.
		assert.deepStrictEqual(Object.keys(report.trails!), ['nozzle']);
		assertTrail(report.trails!['nozzle'], {
			length: 160, box: [[10, 10, 0.2], [30, 30, 0.4]],
			layers: [{ z: 0.2, length: 80, box: [[10, 10], [30, 30]] }, { z: 0.4, length: 80, box: [[10, 10], [30, 30]] }],
			path: { within: 0.05, polylines: [square(0.2), square(0.4)] }
		}, 0.1, 0.05);
		// The filament fed: 4 sides of 62 sixteenths and 40 more, drawn back by 40 between the layers, at 93 sixteenths a millimetre.
		assertNear(report.joints['e'].end, 2 * 248 / 93, 1e-4);
		assertNear(report.joints['z'].end, 0.4, 1e-4);
		const extruder = report.boards['pcb'].actuators!['UE'] as { steps: { forward: number; back: number }; lost: number };
		assert.deepStrictEqual([extruder.steps, extruder.lost], [{ forward: 2 * 288, back: 80 }, 0]);
		// The hot end's board runs beside it, in the same time: its block heats from 25 degrees by its closed form.
		const block = report.boards['heater'].heat!.bodies['hotend'];
		assert.ok(block.end > 60 && block.end < 70, String(block.end));
		assert.deepStrictEqual([report.ok, report.findings], [true, []]);
		// The same request gives the same report, byte for byte.
		assert.strictEqual((await run({ run: 'printer.world.json', for: 2 })).text, text);
	});

	test('a longer run takes its samples further apart, and a run of more than 600 s is refused', async () => {
		const { report } = await run({ run: 'printer.world.json', for: 2, every: 0.5 });
		assert.deepStrictEqual([report.every, report.joints['x'].samples.length, report.boards['heater'].heat!.every, report.boards['heater'].heat!.bodies['hotend'].samples.length], [0.5, 5, 0.5, 5]);
		const refused = await run({ run: 'printer.world.json', for: 600.5 });
		assert.deepStrictEqual([refused.exitCode, (refused.report as unknown as { error: string }).error], [1, '"for" is how long the world runs, in seconds of its own time: more than 0 and at most 600.']);
	});
});
