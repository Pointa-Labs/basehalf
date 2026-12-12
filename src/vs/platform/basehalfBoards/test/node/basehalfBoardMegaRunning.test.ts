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
import { I2C_SERIAL_FIRMWARE, SPI_ANALOG_FIRMWARE } from '../common/basehalfBoardTestFirmware.js';
import { FAR_FIRMWARE, MEGA_FIRMWARE } from '../common/basehalfBoardTestMega.js';

/**
 * An ATmega2560 run with the engine's own microcontroller
 * (docs/specs/board-running.md, "The ATmega2560", criteria 60 to 65): a
 * firmware the Arduino command line built from a sketch, one written by
 * hand where the place of each instruction is what is tested, and two
 * written for the ATmega328P, run through the command on a board of the
 * chip on its TQFP of 100 pins.
 */
suite('BaseHalf boards: a board runs an ATmega2560 (D183)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let folder: string;

	/**
	 * A board with an ATmega2560 at 16 MHz on its TQFP of 100 pins, its supply on all of its VCC and GND pads: a light on
	 * PL1 and one on PL0, a button from PK0 and one from PE4 to the ground, its four serial ports on a header, and the
	 * outputs of timers 4 and 5 and its channel 10, PK2, on another.
	 */
	const mega = `{
		"board": 1,
		"outline": { "rect": [70, 50], "round": 2 },
		"parts": [
			{ "name": "J1", "footprint": "pinrow2", "at": [-31, 0], "rotate": 90, "pins": { "VCC": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VCC": 5, "GND": 0 } } },
			{ "name": "U1", "footprint": "tqfp100", "at": [0, 0], "value": "ATmega2560",
				"pins": { "VCC": [10, 31, 61, 80], "GND": [11, 32, 62, 81, 99], "AVCC": 100, "PE0": 2, "PE1": 3, "PE4": 6, "PH0": 12, "PH1": 13, "PH3": 15, "PH4": 16, "PH5": 17,
					"PL0": 35, "PL1": 36, "PL3": 38, "PD2": 45, "PD3": 46, "PJ0": 63, "PJ1": 64, "PK2": 87, "PK0": 89 },
				"model": { "is": "atmega2560", "clock": 16000000, "firmware": "mega.hex" } },
			{ "name": "R1", "footprint": "0603", "at": [20, 10], "value": "330", "model": "resistor" },
			{ "name": "D1", "footprint": "0603", "at": [24, 10], "value": "red", "pins": { "K": 1, "A": 2 }, "model": "led" },
			{ "name": "R2", "footprint": "0603", "at": [20, 14], "value": "330", "model": "resistor" },
			{ "name": "D2", "footprint": "0603", "at": [24, 14], "value": "green", "pins": { "K": 1, "A": 2 }, "model": "led" },
			{ "name": "SW1", "footprint": "pinrow2", "at": [20, -10], "model": "button" },
			{ "name": "SW2", "footprint": "pinrow2", "at": [26, -10], "model": "button" },
			{ "name": "J2", "footprint": "pinrow8", "at": [-20, -18], "value": "serial ports" },
			{ "name": "J3", "footprint": "pinrow5", "at": [-20, 18], "value": "outputs and the sensor" }
		],
		"nets": [
			{ "name": "5V", "pins": ["J1.VCC", "U1.VCC", "U1.AVCC"] },
			{ "name": "GND", "pins": ["J1.GND", "U1.GND", "D1.K", "D2.K", "SW1.2", "SW2.2"] },
			{ "name": "BLINK", "pins": ["U1.PL1", "R1.1"] },
			{ "name": "BLINK_A", "pins": ["R1.2", "D1.A"] },
			{ "name": "HELD", "pins": ["U1.PL0", "R2.1"] },
			{ "name": "HELD_A", "pins": ["R2.2", "D2.A"] },
			{ "name": "BUTTON", "pins": ["U1.PK0", "SW1.1"] },
			{ "name": "FALL", "pins": ["U1.PE4", "SW2.1"] },
			{ "name": "RX0", "pins": ["U1.PE0", "J2.1"] },
			{ "name": "TX0", "pins": ["U1.PE1", "J2.2"] },
			{ "name": "RX1", "pins": ["U1.PD2", "J2.3"] },
			{ "name": "TX1", "pins": ["U1.PD3", "J2.4"] },
			{ "name": "RX2", "pins": ["U1.PH0", "J2.5"] },
			{ "name": "TX2", "pins": ["U1.PH1", "J2.6"] },
			{ "name": "RX3", "pins": ["U1.PJ0", "J2.7"] },
			{ "name": "TX3", "pins": ["U1.PJ1", "J2.8"] },
			{ "name": "QUARTER", "pins": ["U1.PH3", "J3.1"] },
			{ "name": "HALF", "pins": ["U1.PH4", "J3.2"] },
			{ "name": "THREE_QUARTERS", "pins": ["U1.PH5", "J3.3"] },
			{ "name": "WAVE", "pins": ["U1.PL3", "J3.4"] },
			{ "name": "SENSE", "pins": ["U1.PK2", "J3.5"] }
		]
	}`;

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-board-mega-'));
		await fs.writeFile(join(folder, 'mega.hex'), MEGA_FIRMWARE);
		await fs.writeFile(join(folder, 'far.hex'), FAR_FIRMWARE);
		await fs.writeFile(join(folder, 'mega.board.json'), mega);
		// The chip on 3.3 V, and at 20 MHz: both outside its data sheet's grade.
		await fs.writeFile(join(folder, 'low.board.json'), mega.replace('"volts": { "VCC": 5, "GND": 0 }', '"volts": { "VCC": 3.3, "GND": 0 }'));
		await fs.writeFile(join(folder, 'fast.board.json'), mega.replace('"clock": 16000000', '"clock": 20000000'));
		// A program memory of 256 KB and one byte: a byte at 0x40000, after the record of type 04 that places it there.
		await fs.writeFile(join(folder, 'large.hex'), ':020000040004F6\n:01000000FF00\n:00000001FF\n');
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	const run = async (request: object) => {
		const result = await runBaseHalfBoardCommand(JSON.stringify(request), folder);
		return { exitCode: result.exitCode, report: result.output as IBaseHalfBoardRunReport & { readonly error?: string } };
	};
	/** 2.5 V on channel 10, the first button pressed at 0.5 s and the second at 1 s, and text sent to USART3 and to USART0. */
	const request = {
		run: 'mega.board.json', for: 2, analog: { 'U1.PK2': 2.5 },
		press: [{ part: 'SW1', at: 0.5, for: 0.1 }, { part: 'SW2', at: 1, for: 0.1 }],
		serial: [{ at: 1.2, text: 'hello\n', pin: 'U1.PJ0' }, { at: 1.3, text: 'zero\n' }]
	};
	const bitByBit = 'a run gives what the chip\'s serial and bus hardware sends as bytes, and does not move its line bit by bit.';

	test('firmware built from a sketch: its timers on their pins, its four serial ports, a channel above 7, its EEPROM, its interrupts, and a function above 128 KB (criterion 60)', async () => {
		const { exitCode, report } = await run(request);
		// Timer 3 is started 0.284 thousandths of a second after the reset, and compares every quarter of a second, and its
		// interrupt toggles PL1. The loop sets PL0 by a read of PORTL and a write, three instructions apart: an interrupt taken
		// between them has its toggle of PL1 written back a cycle later, as the chip does. Whether one is taken there depends on
		// where the loop's cycles fall, which the phase of the ADC's clock from ADEN moves (D246), and on the interrupt's
		// latency: so the light's spans are held up to 1 s, where they are the timer's, and after it the times it was lit.
		const { D1: blinking, ...lights } = report.lights;
		const { BLINK: blink, ...nets } = report.nets;
		assert.deepStrictEqual([blinking?.times, blinking?.on?.slice(0, 2), blink?.rises], [4, [[0.250284, 0.500284], [0.750284, 1.000284]], 4]);
		assert.deepStrictEqual([exitCode, { ...report, lights, nets }], [0, {
			ok: true,
			ran: 2,
			chip: { part: 'U1', is: 'atmega2560', clock: 16000000 },
			serial: [
				// USART1: the reading of 2.5 V against 5 V, 512 of 1024; the EEPROM erased, then written; 2 + 3 and 4 + 5 above
				// 128 KB; and D, U from the pin change interrupt of PK0, and I from INT4 on PE4. At 9600 baud with its speed doubled
				// the divider is 207: 16 MHz over 8 times 208 is 9615 baud.
				{ pin: 'U1.PD3', baud: 9615, text: 'hello on usart1\nA10 512\neeprom 255 42\nfar 5 9\nDUI' },
				{ pin: 'U1.PH1', baud: 9615, text: 'two\n' },
				{ pin: 'U1.PJ1', baud: 9615, text: 'HELLO\n' },
				{ pin: 'U1.PE1', baud: 9615, text: 'zero\n' }
			],
			serialIn: [{ pin: 'U1.PJ0', at: 1.2, text: 'hello\n', taken: 6 }, { pin: 'U1.PE0', at: 1.3, text: 'zero\n', taken: 5 }],
			lights: {
				// The loop mirrors PK0 to PL0 within 9 millionths of a second of the press.
				D2: { times: 1, on: [[0.500009, 0.600009]] }
			},
			nets: {
				HELD: { rises: 1 },
				TX0: { rises: 0, note: `U1.PE1 sent 5 bytes of the serial port, which are in "serial": ${bitByBit}` },
				TX1: { rises: 0, note: `U1.PD3 sent 49 bytes of the serial port, which are in "serial": ${bitByBit}` },
				TX2: { rises: 0, note: `U1.PH1 sent 4 bytes of the serial port, which are in "serial": ${bitByBit}` },
				TX3: { rises: 0, note: `U1.PJ1 sent 6 bytes of the serial port, which are in "serial": ${bitByBit}` },
				// Timer 4 in fast PWM: 1 kHz on its three outputs, the third by the adapter's bottom (D183). avr8js clears an output
				// when the count reaches its compare, a count before the chip does, so each is high 1/2000 of the period less.
				QUARTER: { rises: 1999, frequency: 1000, duty: 0.249, from: 0.001314, to: 1.999314 },
				HALF: { rises: 1999, frequency: 1000, duty: 0.499, from: 0.001314, to: 1.999314 },
				THREE_QUARTERS: { rises: 1999, frequency: 1000, duty: 0.749, from: 0.001314, to: 1.999314 },
				// Timer 5 toggles its output at each compare, 1000 times a second.
				WAVE: { rises: 1000, frequency: 500, duty: 0.5, from: 0.001309, to: 1.999309 }
			},
			analog: { 'U1.PK2': { volts: 2.5, against: 5, times: 1, reads: 512 } },
			currents: {
				// Its own 20.3 mA at 16 MHz and 5 V (D183), the red light's 8.77 mA (criterion 32), the green one's 8.23 mA, where
				// 5 V less what 25 and 330 ohms drop meets its curve near 2.08 V, and a pull-up of 36 kilohms, 0.139 mA: 37.4 mA
				// at its most, both lights on and the first button down. On average the red light is on half the time, the green
				// a twentieth, and each pull-up a twentieth: 20.3 + 4.39 + 0.41 + 0.014 = 25.1 mA.
				supplies: { J1: { amps: 0.0374, at: 0.500009, average: 0.0251 } },
				parts: {
					U1: { amps: 0.0374, at: 0.500009, pins: { PL0: { amps: 0.00823, at: 0.500009 }, PL1: { amps: 0.00877, at: 0.250284 }, PK0: { amps: 0.000139, at: 0.5 }, PE4: { amps: 0.000139, at: 1 } } },
					R1: { amps: 0.00877, watts: 0.0254, at: 0.250284 },
					D1: { amps: 0.00877, watts: 0.0165, at: 0.250284 },
					R2: { amps: 0.00823, watts: 0.0224, at: 0.500009 },
					D2: { amps: 0.00823, watts: 0.0171, at: 0.500009 },
					SW1: { amps: 0.000139, at: 0.5 },
					SW2: { amps: 0.000139, at: 1 }
				},
				// The voltage of each net a part's pin is on (D247).
				nets: { '5V': { volts: 5 }, BLINK: { least: 0, leastAt: 0.000311, most: 4.78, mostAt: 0.250284 }, BLINK_A: { least: 0, leastAt: 0.000311, most: 1.88, mostAt: 0.250284 }, BUTTON: { least: 0.0000139, leastAt: 0.5, most: 5, mostAt: 0.000312 }, FALL: { least: 0.0000139, leastAt: 1, most: 5, mostAt: 0.000312 }, GND: { volts: 0 }, HALF: { volts: 0 }, HELD: { least: 0, leastAt: 0.000311, most: 4.79, mostAt: 0.500009 }, HELD_A: { least: 0, leastAt: 0.000311, most: 2.08, mostAt: 0.500009 }, QUARTER: { volts: 0 }, THREE_QUARTERS: { least: 0, leastAt: 0.000312, most: 5, mostAt: 0.5 }, TX0: { volts: 5 }, TX1: { volts: 5 }, TX2: { volts: 5 }, TX3: { volts: 5 }, WAVE: { least: 0, leastAt: 0.000311, most: 5, mostAt: 0.250284 } }
			},
			// The lights' forward voltages, typical of their colours, and no most current of their own (D196).
			figures: {
				D1: { assumed: { volts: '2 V at 20 mA: typical of its colour' }, unchecked: { amps: 'its most current is not held' } },
				D2: { assumed: { volts: '2.2 V at 20 mA: typical of its colour' }, unchecked: { amps: 'its most current is not held' } }
			},
			findings: [],
			notModelled: BASEHALF_BOARD_RUN_NOT_MODELLED_AT_REST,
			presses: [{ part: 'SW1', at: 0.5, changed: true }, { part: 'SW2', at: 1, changed: true }]
		}]);
		// The same request says the same, to the last figure.
		assert.deepStrictEqual((await run(request)).report, report);

		// A runner with the engine's microcontroller, advanced in step and pressed and sent text between, does what the command reports.
		const engine = await loadBaseHalfBoardEngine();
		const reading = readBaseHalfBoard(mega, name => engine.footprint(name));
		assert.deepStrictEqual(reading.errors, undefined);
		const runner = startBaseHalfBoardRun(baseHalfBoardCircuitOf(reading.board!), readBaseHalfBoardFirmware(MEGA_FIRMWARE).bytes!, engine.chip, { analog: new Map([['U1.PK2', 2.5]]) });
		for (let piece = 1; piece <= 200; piece++) {
			runner.advance(piece / 100);
			const at = piece / 100;
			if (at === 0.5) {
				runner.press('SW1');
			} else if (at === 0.6) {
				runner.release('SW1');
			} else if (at === 1) {
				runner.press('SW2');
			} else if (at === 1.1) {
				runner.release('SW2');
			} else if (at === 1.2) {
				assert.strictEqual(runner.send('hello\n', 'PJ0'), true);
			} else if (at === 1.3) {
				assert.strictEqual(runner.send('zero\n'), true);
			}
		}
		// A pin that is no receiving pin of the chip takes no text.
		assert.strictEqual(runner.send('lost', 'PB0'), false);
		const { presses, ...ran } = report;
		assert.deepStrictEqual([runner.report(), presses?.length], [ran, 2]);
	});

	test('firmware written by hand: a jump, calls, and returns above 128 KB, by EIND and Z, and a return to the first instruction above 128 KB, where an interrupt is taken (criterion 61)', async () => {
		const { exitCode, report } = await run({ run: 'mega.board.json', for: 2, firmware: 'far.hex' });
		// The text once: avr8js alone took the return to 0x10000 to 0, the reset, and the firmware said it again and again.
		assert.deepStrictEqual([exitCode, report.ok, report.serial, report.lights.D1, report.findings], [0, true,
			[{ pin: 'U1.PE1', baud: 9615, text: 'far\nCEJB\n' }],
			{ times: 4, on: [[0.249999, 0.499999], [0.749999, 0.999999], [1.249999, 1.499999], [1.749999, 1.999999]] },
			[]]);
	});

	test('a chip below the supply or above the clock of its grade is low supply: 4.5 V at any clock up to 16 MHz, and no supply above it (criterion 62)', async () => {
		const low = await run({ run: 'low.board.json', for: 0.1 });
		assert.deepStrictEqual([low.exitCode, low.report.findings.map(finding => [finding.kind, finding.where, finding.at, finding.message])], [1, [
			['low supply', 'U1.VCC', 0, 'U1 runs at 16 MHz on 3.3 V, below the 4.5 V its data sheet asks at that clock. No clock of it runs on 3.3 V: a supply of 4.5 V or more keeps it within its data sheet.']
		]]);
		const fast = await run({ run: 'fast.board.json', for: 0.1 });
		assert.deepStrictEqual([fast.exitCode, fast.report.findings.map(finding => [finding.kind, finding.where, finding.message])], [1, [
			['low supply', 'U1.VCC', 'U1 runs at 20 MHz, above the 16 MHz at which its data sheet runs it from 4.5 V: no supply keeps it within its data sheet at that clock. A clock of 16 MHz or less does.']
		]]);
		// Firmware built for 16 MHz runs at the board's 20 MHz with its timing scaled: its serial ports at 12019 baud.
		assert.deepStrictEqual(fast.report.serial.map(line => line.baud), [12019, 12019]);
	});

	test('firmware of the ATmega328P that uses only what both chips have at one address runs on it: its I2C bus on PD1 and PD0, its SPI bus on PB2, PB3, and PB1, and its channel 0 on PF0 (criterion 65)', async () => {
		// The board of criterion 23 with an ATmega2560: its light on PB5, the sensor at 72 on its own I2C pins, and its
		// first serial port on PE1 and PE0.
		const sensor = `{
			"board": 1,
			"outline": { "rect": [50, 34], "round": 2 },
			"parts": [
				{ "name": "J1", "footprint": "pinrow2", "at": [-21, 0], "rotate": 90, "pins": { "VCC": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VCC": 5, "GND": 0 } } },
				{ "name": "U1", "footprint": "tqfp100", "at": [0, 0], "value": "ATmega2560",
					"pins": { "VCC": [10, 31, 61, 80], "GND": [11, 32, 62, 81, 99], "PE0": 2, "PE1": 3, "PB2": 21, "PB3": 22, "PB5": 24, "PD0": 43, "PD1": 44, "PB1": 20, "PF0": 97 },
					"model": { "is": "atmega2560", "clock": 16000000, "firmware": "i2c-serial.hex" } },
				{ "name": "R1", "footprint": "0603", "at": [12, 10], "value": "330", "model": "resistor" },
				{ "name": "D1", "footprint": "0603", "at": [16, 10], "pins": { "K": 1, "A": 2 }, "model": "led" },
				{ "name": "U3", "footprint": "soic8", "at": [14, -6], "value": "sensor", "pins": { "SDA": 1, "SCL": 2, "GND": 4, "VCC": 8 },
					"model": { "is": "i2c", "address": 72, "registers": { "0": 3, "1": "0x80" } } },
				{ "name": "R4", "footprint": "0603", "at": [6, -12], "value": "4k7", "model": "resistor" },
				{ "name": "R5", "footprint": "0603", "at": [10, -12], "value": "4k7", "model": "resistor" },
				{ "name": "TP1", "footprint": "pinrow5", "at": [-12, 12], "value": "serial, the SPI bus, and the sensor" }
			],
			"nets": [
				{ "name": "5V", "pins": ["J1.VCC", "U1.VCC", "U3.VCC", "R4.1", "R5.1"] },
				{ "name": "GND", "pins": ["J1.GND", "U1.GND", "D1.K", "U3.GND"] },
				{ "name": "LED", "pins": ["U1.PB5", "R1.1"] },
				{ "name": "LED_A", "pins": ["R1.2", "D1.A"] },
				{ "name": "SDA", "pins": ["U1.PD1", "U3.SDA", "R4.2"] },
				{ "name": "SCL", "pins": ["U1.PD0", "U3.SCL", "R5.2"] },
				{ "name": "RX", "pins": ["U1.PE0", "TP1.1"] },
				{ "name": "TX", "pins": ["U1.PE1", "TP1.2"] },
				{ "name": "MOSI", "pins": ["U1.PB2", "TP1.3"] },
				{ "name": "MISO", "pins": ["U1.PB3", "TP1.4"] },
				{ "name": "SENSE", "pins": ["U1.PF0", "TP1.5"] }
			]
		}`;
		await fs.writeFile(join(folder, 'i2c-serial.hex'), I2C_SERIAL_FIRMWARE);
		await fs.writeFile(join(folder, 'spi-analog.hex'), SPI_ANALOG_FIRMWARE);
		await fs.writeFile(join(folder, 'sensor.board.json'), sensor);
		// The traffic, the light, and the text of criterion 23. A call and a return take a cycle more each on a chip whose
		// return addresses are three bytes (RCALL 4 and RET 5, by the instruction set summary), so what comes after the
		// firmware's calls comes a millionth of a second or two later than on the ATmega328P.
		const bus = await run({ run: 'sensor.board.json', for: 0.5, serial: [{ at: 0.3, text: 'on\n' }] });
		assert.deepStrictEqual([bus.exitCode, bus.report.findings, bus.report.serial, bus.report.serialIn, bus.report.lights, bus.report.i2c, bus.report.devices], [0, [],
			[{ pin: 'U1.PE1', baud: 9615, text: 'ON\n' }],
			[{ pin: 'U1.PE0', at: 0.3, text: 'on\n', taken: 3 }],
			{ D1: { times: 3, on: [[0.000776, 0.020777], [0.040778, 0.060779], [0.08078, 0.100781]] } },
			{
				sda: 'U1.PD1', scl: 'U1.PD0', hertz: 100000, count: 3, transfers: [
					{ at: 0.000013, address: 72, is: 'write', acknowledged: true, bytes: [0], acks: [true] },
					{ at: 0.000207, address: 72, is: 'read', acknowledged: true, bytes: [3, 128], acks: [true, false] },
					{ at: 0.000493, address: 72, is: 'write', acknowledged: true, bytes: [2, 129], acks: [true, true] }
				]
			},
			{ U3: { address: 72, addressed: 3, writes: 1, written: [{ at: 0.000493, register: 2, bytes: [129] }], registers: { 2: 129 } } }]);
		// Its DDRB, written for the ATmega328P's pins, makes PB3, the ATmega2560's MISO, an output that holds it low, so 0
		// comes in, and the third byte out is that 0; the second goes a millionth of a second later, after a call and a
		// return of three bytes. Channel 0 is PF0: 1.65 V against 5 V reads 337.
		const spi = await run({ run: 'sensor.board.json', for: 0.1, firmware: 'spi-analog.hex', analog: { 'U1.PF0': 1.65 } });
		assert.deepStrictEqual([spi.exitCode, spi.report.findings, spi.report.serial, spi.report.spi, spi.report.analog], [0, [],
			[{ pin: 'U1.PE1', baud: 9615, text: '0337\n' }],
			{ mosi: 'U1.PB2', miso: 'U1.PB3', sck: 'U1.PB1', hertz: 1000000, mode: 0, count: 3, bytes: [{ at: 0.000002, out: 0x9f, in: 0 }, { at: 0.000011, out: 0xa5, in: 0 }, { at: 0.000019, out: 0, in: 0 }] },
			{ 'U1.PF0': { volts: 1.65, against: 5, times: 1, reads: 337 } }]);
	});

	test('a request that cannot be run is refused in words that name what there is (criterion 63)', async () => {
		const error = async (more: object) => (await run({ run: 'mega.board.json', for: 0.1, ...more })).report.error;
		assert.strictEqual(await error({ serial: [{ at: 0, text: 'on', pin: 'U1.PB0' }] }), '"serial" sends text to "U1.PB0", which is no receiving pin of a serial port of "U1": an atmega2560 receives on U1.PE0, U1.PD2, U1.PH0, and U1.PJ0.');
		assert.strictEqual(await error({ serial: [{ at: 0, text: 'on', pin: 'U2.PJ0' }] }), '"serial" sends text to "U2.PJ0", which is no receiving pin of a serial port of "U1": an atmega2560 receives on U1.PE0, U1.PD2, U1.PH0, and U1.PJ0.');
		assert.strictEqual(await error({ serial: [{ at: 0, text: 'on', pin: 'PJ0' }] }), '"pin" of a text of "serial" is the receiving pin of one of the microcontroller\'s serial ports, as "PART.PIN": {"at": 0.2, "text": "on\\n", "pin": "U1.PJ0"}.');
		assert.strictEqual(await error({ analog: { 'U1.PA0': 1 } }), '"analog" gives "U1.PA0" a voltage, and it is no pin that the microcontroller measures: "U1", an atmega2560, measures U1.PF0, U1.PF1, U1.PF2, U1.PF3, U1.PF4, U1.PF5, U1.PF6, U1.PF7, U1.PK0, U1.PK1, U1.PK2, U1.PK3, U1.PK4, U1.PK5, U1.PK6, U1.PK7.');
		assert.strictEqual(await error({ firmware: 'large.hex' }), 'The firmware is 262145 bytes, and the program memory of an atmega2560 holds 262144.');
	});
});
