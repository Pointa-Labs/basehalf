/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from '../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { baseHalfBoardCircuitOf } from '../../common/basehalfBoardCircuitOf.js';
import { readBaseHalfBoardFirmware } from '../../common/basehalfBoardFirmware.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { BASEHALF_BOARD_RUN_NOT_MODELLED_AT_REST, IBaseHalfBoardRunReport, startBaseHalfBoardRun } from '../../common/basehalfBoardRun.js';
import { runBaseHalfBoardCommand } from '../../node/basehalfBoardCommand.js';
import { loadBaseHalfBoardEngine } from '../../node/basehalfBoardEngineLoader.js';
import { MEASURED_FIRMWARE, MEASURED_FIRMWARE_WITHOUT_PULL_UP, TINY_FIRMWARE } from '../common/basehalfBoardTestFirmware.js';

/**
 * Running a board with the engine's own microcontroller
 * (docs/specs/board-running.md, criteria 1 to 7): the firmware runs in the
 * emulator behind the adapter, against the circuit the board file's nets make.
 */
suite('BaseHalf boards: a board runs its firmware (D163)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(60000);

	let folder: string;

	/** The board of the measured firmware: an ATmega328P with a light, a second light, a button, a test point on the wave and on the serial line. */
	const measured = () => `{
		"board": 1,
		"outline": { "rect": [46, 30], "round": 2 },
		"parts": [
			{ "name": "J1", "footprint": "pinrow2", "at": [-20, 0], "rotate": 90, "pins": { "VCC": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VCC": 5, "GND": 0 } } },
			{ "name": "U1", "footprint": "tqfp32", "at": [0, 0], "value": "ATmega328P",
				"pins": { "PD3": 1, "GND": 3, "VCC": 4, "PB1": 13, "PB5": 17, "PD1": 31, "PD2": 32 },
				"model": { "is": "atmega328p", "clock": 16000000, "firmware": "measured.hex" } },
			{ "name": "R1", "footprint": "0603", "at": [10, 8], "value": "330", "model": "resistor" },
			{ "name": "D1", "footprint": "0603", "at": [14, 8], "pins": { "A": 1, "K": 2 }, "model": "led" },
			{ "name": "R2", "footprint": "0603", "at": [10, 4], "value": "330", "model": "resistor" },
			{ "name": "D2", "footprint": "0603", "at": [14, 4], "pins": { "A": 1, "K": 2 }, "model": "led" },
			{ "name": "SW1", "footprint": { "pads": [{ "pin": 1, "at": [-2.2, 0], "size": [1.2, 1.8] }, { "pin": 2, "at": [2.2, 0], "size": [1.2, 1.8] }] }, "at": [10, -8], "model": "button" },
			{ "name": "TP1", "footprint": "pinrow2", "at": [-10, 10], "value": "test" }
		],
		"nets": [
			{ "name": "5V", "pins": ["J1.VCC", "U1.VCC"] },
			{ "name": "GND", "pins": ["J1.GND", "U1.GND", "D1.K", "D2.K", "SW1.2"] },
			{ "name": "LED", "pins": ["U1.PB5", "R1.1"] },
			{ "name": "LED_A", "pins": ["R1.2", "D1.A"] },
			{ "name": "PRESSED", "pins": ["U1.PD3", "R2.1"] },
			{ "name": "PRESSED_A", "pins": ["R2.2", "D2.A"] },
			{ "name": "BUTTON", "pins": ["U1.PD2", "SW1.1"] },
			{ "name": "WAVE", "pins": ["U1.PB1", "TP1.1"] },
			{ "name": "TX", "pins": ["U1.PD1", "TP1.2"] }
		]
	}`;

	/** A board of an ATtiny85 fed through a regulator, with the same two lights and the button. */
	const tiny = `{
		"board": 1,
		"outline": { "rect": [30, 20], "round": 2 },
		"parts": [
			{ "name": "J1", "footprint": "pinrow2", "at": [-11, 0], "rotate": 90, "pins": { "VBUS": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VBUS": 5, "GND": 0 } } },
			{ "name": "U1", "footprint": "sot23_5", "at": [-5, 0], "pins": { "VIN": 1, "GND": 2, "EN": 3, "VOUT": 5 }, "model": { "is": "regulator", "volts": 3.3 } },
			{ "name": "U2", "footprint": "soic8", "at": [3, 0], "value": "ATtiny85",
				"pins": { "PB5": 1, "PB3": 2, "PB4": 3, "GND": 4, "PB0": 5, "PB1": 6, "PB2": 7, "VCC": 8 },
				"model": { "is": "attiny85", "clock": 8000000 } },
			{ "name": "R3", "footprint": "0603", "at": [10, 6], "model": "resistor" },
			{ "name": "D1", "footprint": "0603", "at": [10, 3], "pins": { "A": 1, "K": 2 }, "model": "led" },
			{ "name": "R5", "footprint": "0603", "at": [10, -3], "model": "resistor" },
			{ "name": "D2", "footprint": "0603", "at": [10, -6], "pins": { "A": 1, "K": 2 }, "model": "led" },
			{ "name": "R6", "footprint": "0603", "at": [-3, 7], "model": "resistor" },
			{ "name": "SW1", "footprint": { "pads": [{ "pin": 1, "at": [-2.2, 0], "size": [1.2, 1.8] }, { "pin": 2, "at": [2.2, 0], "size": [1.2, 1.8] }] }, "at": [-3, -7], "model": "button" }
		],
		"nets": [
			{ "name": "VBUS", "pins": ["J1.VBUS", "U1.VIN", "U1.EN"] },
			{ "name": "3V3", "pins": ["U1.VOUT", "U2.VCC"] },
			{ "name": "GND", "pins": ["J1.GND", "U1.GND", "U2.GND", "D1.K", "D2.K", "SW1.2", "R6.2"] },
			{ "name": "WAVE", "pins": ["U2.PB0", "R6.1"] },
			{ "name": "LED", "pins": ["U2.PB4", "R3.1"] },
			{ "name": "LED_A", "pins": ["R3.2", "D1.A"] },
			{ "name": "PRESSED", "pins": ["U2.PB1", "R5.1"] },
			{ "name": "PRESSED_A", "pins": ["R5.2", "D2.A"] },
			{ "name": "BUTTON", "pins": ["U2.PB3", "SW1.1"] }
		]
	}`;

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-board-run-'));
		await fs.writeFile(join(folder, 'measured.board.json'), measured());
		await fs.writeFile(join(folder, 'measured.hex'), MEASURED_FIRMWARE);
		await fs.writeFile(join(folder, 'open.hex'), MEASURED_FIRMWARE_WITHOUT_PULL_UP);
		await fs.writeFile(join(folder, 'tiny.board.json'), tiny);
		await fs.writeFile(join(folder, 'tiny.hex'), TINY_FIRMWARE);
		// The light's pin wired to ground, the chip's supply pin in no net, and the light the wrong way round.
		await fs.writeFile(join(folder, 'short.board.json'), measured().replace('"U1.GND", "D1.K"', '"U1.GND", "U1.PB5", "D1.K"').replace('{ "name": "LED", "pins": ["U1.PB5", "R1.1"] },', '{ "name": "LED", "pins": ["R1.1", "TP1.1"] },').replace('{ "name": "WAVE", "pins": ["U1.PB1", "TP1.1"] },', ''));
		await fs.writeFile(join(folder, 'dark.board.json'), measured().replace('"pins": ["J1.VCC", "U1.VCC"]', '"pins": ["J1.VCC", "TP1.1"]').replace('{ "name": "WAVE", "pins": ["U1.PB1", "TP1.1"] },', ''));
		await fs.writeFile(join(folder, 'reversed.board.json'), measured().replace('"pins": ["R1.2", "D1.A"]', '"pins": ["R1.2", "D1.K"]').replace('"U1.GND", "D1.K"', '"U1.GND", "D1.A"'));
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	const run = async (request: object) => {
		const result = await runBaseHalfBoardCommand(JSON.stringify(request), folder);
		return { exitCode: result.exitCode, report: result.output as IBaseHalfBoardRunReport & { readonly error?: string; readonly errors?: readonly { readonly path: string; readonly message: string }[] } };
	};
	const press = [{ part: 'SW1', at: 0.5, for: 0.1 }];
	/** What the report says beside a light whose value names no colour. */
	const UNNAMED = 'Its colour is not named in its "value", so it is taken as red, at 2 V at 20 mA: name its colour, as "value": "green", or give its "volts".';

	test('the measured firmware on its board: the text, the wave, the light four times, the second light while the button is down', async () => {
		const { exitCode, report } = await run({ run: 'measured.board.json', for: 2, press });
		assert.deepStrictEqual([exitCode, report], [0, {
			ok: true,
			ran: 2,
			chip: { part: 'U1', is: 'atmega328p', clock: 16000000 },
			serial: [{ pin: 'U1.PD1', baud: 9615, text: 'hello from avr\nDU' }],
			lights: { D1: { times: 4, on: [[0.264569, 0.514569], [0.764569, 1.014569], [1.264569, 1.514569], [1.764569, 2]] }, D2: { times: 1, on: [[0.5, 0.600001]] } },
			// A frequency and its duty are of the span from the first rise to the last (D175), and the serial pin says where its bytes are.
			nets: {
				LED: { rises: 4, frequency: 2, duty: 0.5, from: 0.264569, to: 1.764569 }, PRESSED: { rises: 1 }, WAVE: { rises: 1985, frequency: 1000, duty: 0.5, from: 0.015068, to: 1.999068 },
				TX: { rises: 0, note: 'U1.PD1 sent 17 bytes of the serial port, which are in "serial": a run gives what the chip\'s serial and bus hardware sends as bytes, and does not move its line bit by bit.' }
			},
			presses: [{ part: 'SW1', at: 0.5, changed: true }],
			// The board has a supply and its resistors their ohms, so its currents are worked out (D168).
			currents: {
				supplies: { J1: { amps: 0.0273, at: 0.5, average: 0.0144 } },
				parts: {
					U1: { amps: 0.0273, at: 0.5, pins: { PB5: { amps: 0.00877, at: 0.264569 }, PD3: { amps: 0.00877, at: 0.5 }, PD2: { amps: 0.000143, at: 0.5 } } },
					R1: { amps: 0.00877, watts: 0.0254, at: 0.264569 },
					D1: { amps: 0.00877, watts: 0.0165, at: 0.264569, note: UNNAMED },
					R2: { amps: 0.00877, watts: 0.0254, at: 0.5 },
					D2: { amps: 0.00877, watts: 0.0165, at: 0.5, note: UNNAMED },
					SW1: { amps: 0.000143, at: 0.5 }
				},
				// The voltage of each net a part's pin is on (D247).
				nets: { '5V': { volts: 5 }, BUTTON: { least: 0.0000143, leastAt: 0.5, most: 5, mostAt: 0.000001 }, GND: { volts: 0 }, LED: { least: 0, leastAt: 0.000001, most: 4.78, mostAt: 0.264569 }, LED_A: { least: 0, leastAt: 0.000001, most: 1.88, mostAt: 0.264569 }, PRESSED: { least: 0, leastAt: 0.000001, most: 4.78, mostAt: 0.5 }, PRESSED_A: { least: 0, leastAt: 0.000001, most: 1.88, mostAt: 0.5 }, TX: { volts: 5 }, WAVE: { volts: 0 } }
			},
			// The lights' forward voltages, a typical red light's, and no most current of their own (D196).
			figures: {
				D1: { assumed: { volts: '2 V at 20 mA: typical of its colour' }, unchecked: { amps: 'its most current is not held' } },
				D2: { assumed: { volts: '2 V at 20 mA: typical of its colour' }, unchecked: { amps: 'its most current is not held' } }
			},
			findings: [],
			notModelled: BASEHALF_BOARD_RUN_NOT_MODELLED_AT_REST
		}]);
		// The same request says the same, to the last figure.
		assert.deepStrictEqual((await run({ run: 'measured.board.json', for: 2, press })).report, report);
	});

	test('what is wrong in the circuit is found: a pin wired to ground, an input that nothing holds, a chip without its supply', async () => {
		const short = await run({ run: 'short.board.json', for: 1 });
		assert.deepStrictEqual([short.exitCode, short.report.findings.map(finding => [finding.kind, finding.where, finding.at])], [1, [['conflict', 'GND', 0.264569]]]);
		const open = await run({ run: 'measured.board.json', firmware: 'open.hex', for: 1 });
		assert.deepStrictEqual([open.exitCode, open.report.findings.map(finding => [finding.kind, finding.where])], [1, [['floating', 'U1.PD2']]]);
		const dark = await run({ run: 'dark.board.json', for: 1 });
		assert.deepStrictEqual([dark.exitCode, dark.report.ran, dark.report.findings.map(finding => [finding.kind, finding.where])], [1, 0, [['no power', 'U1.VCC']]]);
		// A light the wrong way round is never on, and that is no finding.
		const reversed = await run({ run: 'reversed.board.json', for: 1 });
		assert.deepStrictEqual([reversed.exitCode, reversed.report.lights.D1, reversed.report.findings], [0, { times: 0, on: [] }, []]);
	});

	test('an ATtiny85 behind a regulator: its timer\'s own output, its interrupt, and its pins, by the tables of its data sheet', async () => {
		const { exitCode, report } = await run({ run: 'tiny.board.json', firmware: 'tiny.hex', for: 2, press });
		assert.deepStrictEqual([exitCode, report.chip, report.lights, report.nets, report.findings], [0,
			{ part: 'U2', is: 'attiny85', clock: 8000000 },
			{ D1: { times: 4, on: [[0.249995, 0.499995], [0.749995, 0.999995], [1.249995, 1.499995], [1.749995, 1.999995]] }, D2: { times: 1, on: [[0.5, 0.6]] } },
			{ WAVE: { rises: 1000, frequency: 500, duty: 0.5, from: 0.000994, to: 1.998994 }, LED: { rises: 4, frequency: 2, duty: 0.5, from: 0.249995, to: 1.749995 }, PRESSED: { rises: 1 } },
			[]]);
	});

	test('a runner with the engine\'s microcontroller, advanced in step as a window advances it, does what the command reports', async () => {
		const engine = await loadBaseHalfBoardEngine();
		const start = (text: string, hex: string) => {
			const reading = readBaseHalfBoard(text, name => engine.footprint(name));
			assert.deepStrictEqual(reading.errors, undefined);
			return startBaseHalfBoardRun(baseHalfBoardCircuitOf(reading.board!), readBaseHalfBoardFirmware(hex).bytes!, engine.chip);
		};
		/** Advances a runner in pieces of ten thousandths of a second, with the button down from 0.5 to 0.6, and says what the lights are at each tenth. */
		const stepped = (runner: ReturnType<typeof start>, until: number) => {
			const seen: string[] = [];
			for (let piece = 1; piece <= until * 100; piece++) {
				runner.advance(piece / 100);
				if (piece === 50) {
					runner.press('SW1');
				} else if (piece === 60) {
					runner.release('SW1');
				}
				if (piece % 10 === 0) {
					seen.push(`${runner.lit('D1') ? 'D1' : '--'} ${runner.lit('D2') ? 'D2' : '--'}`);
				}
			}
			return seen;
		};

		const tinyRunner = start(tiny, TINY_FIRMWARE);
		assert.deepStrictEqual([tinyRunner.chip, tinyRunner.powered, tinyRunner.lights, tinyRunner.buttons], [{ part: 'U2', is: 'attiny85', clock: 8000000 }, true, ['D1', 'D2'], ['SW1']]);
		// The first light is on from 0.25 to 0.5 and from 0.75 to 1. The second is on while the button is down: at 0.6
		// the button was let go a moment ago, and the firmware has not looked at its pin since.
		assert.deepStrictEqual(stepped(tinyRunner, 1), ['-- --', '-- --', 'D1 --', 'D1 --', '-- --', '-- D2', '-- --', 'D1 --', 'D1 --', '-- --']);
		assert.deepStrictEqual([Math.round(tinyRunner.litFor('D1') * 1000), Math.round(tinyRunner.litFor('D2') * 1000), tinyRunner.level('LED'), tinyRunner.level('BUTTON'), tinyRunner.findings], [500, 100, 'low', 'high', []]);
		stepped(tinyRunner, 2);
		const whole = (await run({ run: 'tiny.board.json', firmware: 'tiny.hex', for: 2, press })).report;
		// The command's report adds what each press of its request did.
		assert.deepStrictEqual({ ...tinyRunner.report(), presses: whole.presses }, whole);

		// The serial text comes as it is sent: at 9600 baud a character takes about a thousandth of a second, and one is told when its sending begins.
		const measuredRunner = start(measured(), MEASURED_FIRMWARE);
		measuredRunner.advance(0.005);
		const early = measuredRunner.serial.map(line => [line.pin, line.baud, line.text, line.sent]);
		measuredRunner.advance(0.1);
		assert.deepStrictEqual([early, measuredRunner.serial], [[['U1.PD1', 9615, 'hello', 5]], [{ pin: 'U1.PD1', baud: 9615, text: 'hello from avr\n', sent: 15 }]]);
		stepped(measuredRunner, 2);
		const commanded = (await run({ run: 'measured.board.json', for: 2, press })).report;
		assert.deepStrictEqual({ ...measuredRunner.report(), presses: commanded.presses }, commanded);

		// The planted faults, as they are found: the pin wired to ground when it first goes high, with the pins that hold the net.
		const short = start(measured().replace('"U1.GND", "D1.K"', '"U1.GND", "U1.PB5", "D1.K"').replace('{ "name": "LED", "pins": ["U1.PB5", "R1.1"] },', '{ "name": "LED", "pins": ["R1.1", "TP1.1"] },').replace('{ "name": "WAVE", "pins": ["U1.PB1", "TP1.1"] },', ''), MEASURED_FIRMWARE);
		short.advance(0.2);
		assert.strictEqual(short.findings.length, 0);
		short.advance(0.3);
		assert.deepStrictEqual(short.findings.map(finding => [finding.kind, finding.where, finding.at, finding.pins]), [['conflict', 'GND', 0.264569, ['J1.GND', 'U1.PB5']]]);
	});

	test('what cannot be run is said in words', async () => {
		const error = async (request: object) => (await run(request)).report.error;
		assert.strictEqual(await error({ run: 'tiny.board.json' }), 'No firmware is named: give "firmware" with the request, or in the model of "U2".');
		assert.strictEqual(await error({ run: 'tiny.board.json', firmware: 'none.hex' }), 'The firmware none.hex cannot be read: there is no such file.');
		await fs.writeFile(join(folder, 'cut.hex'), TINY_FIRMWARE.split('\n').slice(0, 3).join('\n'));
		assert.strictEqual(await error({ run: 'tiny.board.json', firmware: 'cut.hex' }), 'The firmware cut.hex is cut: it has no last record.');
		assert.strictEqual(await error({ run: 'tiny.board.json', firmware: 'tiny.hex', press: [{ part: 'R3', at: 0, for: 1 }] }), '"R3" is no button of the board: a part that is pressed has the model "button".');
		assert.strictEqual(await error({ run: 'tiny.board.json', firmware: 'tiny.hex', for: 601 }), '"for" is how long the board runs, in seconds of the microcontroller\'s own time: more than 0 and at most 600.');
		// A program larger than the chip's memory.
		await fs.writeFile(join(folder, 'large.hex'), ':020000040001F9\n:0100000042BD\n:00000001FF\n');
		assert.strictEqual(await error({ run: 'tiny.board.json', firmware: 'large.hex' }), 'The firmware is 65537 bytes, and the program memory of an attiny85 holds 8192.');
		const noChip = '{ "board": 1, "outline": { "rect": [10, 10] }, "parts": [ { "name": "R1", "footprint": "0603", "at": [0, 0], "model": "resistor" } ], "nets": [] }';
		await fs.writeFile(join(folder, 'bare.board.json'), noChip);
		assert.strictEqual(await error({ run: 'bare.board.json', firmware: 'tiny.hex' }), 'The board has nothing to run: no part has a "model" that is a microcontroller or logic.');
	});

	test('a model that its part cannot be, and a second microcontroller, are errors of the file', async () => {
		const errorsOf = async (part: string) => {
			await fs.writeFile(join(folder, 'wrong.board.json'), `{ "board": 1, "outline": { "rect": [20, 20] }, "parts": [ ${part} ], "nets": [] }`);
			return (await run({ run: 'wrong.board.json', firmware: 'tiny.hex' })).report.errors?.map(error => [error.path, error.message]);
		};
		assert.deepStrictEqual(await errorsOf('{ "name": "D1", "footprint": "0603", "at": [0, 0], "model": "led" }'),
			[['parts[0].model', 'A led needs the pins "A", "K", and the part has none of those names: name them in "pins".']]);
		assert.deepStrictEqual(await errorsOf('{ "name": "U1", "footprint": "soic8", "at": [0, 0], "pins": { "VCC": 8, "GND": 4 }, "model": { "is": "attiny85" } }'),
			[['parts[0].model.clock', '"clock" is missing.']]);
		assert.deepStrictEqual(await errorsOf('{ "name": "U1", "footprint": "soic8", "at": [0, 0], "model": "esp32" }'),
			// The models of the actuators and of the parts a world senses are among them (D182).
			[['parts[0].model', '"model" is what the part does in the circuit: one of "supply", "regulator", "resistor", "capacitor", "inductor", "led", "diode", "button", "clock", "reset", "logic", "i2c", "spi", "ssd1306", "flash", "atmega328p", "attiny85", "atmega2560", "rp2040", "motor", "bridge", "stepper", "servo", "mosfet", "potentiometer", "encoder", "sensor", "heater", "thermistor", or an object with "is" and what that model takes.']]);
		const two = '{ "name": "U1", "footprint": "soic8", "at": [-5, 0], "pins": { "VCC": 8, "GND": 4 }, "model": { "is": "attiny85", "clock": 8000000 } }, { "name": "U2", "footprint": "soic8", "at": [5, 0], "pins": { "VCC": 8, "GND": 4 }, "model": { "is": "attiny85", "clock": 8000000 } }';
		assert.deepStrictEqual(await errorsOf(two), [['parts[1].model', 'A board is run with one microcontroller, and "U1" is one already.']]);
	});
});
