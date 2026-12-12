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
import { BASEHALF_BOARD_RUN_NOT_MODELLED, BASEHALF_BOARD_RUN_NOT_MODELLED_AT_REST, IBaseHalfBoardRunReport, startBaseHalfBoardRun } from '../../common/basehalfBoardRun.js';
import { runBaseHalfBoardCommand } from '../../node/basehalfBoardCommand.js';
import { loadBaseHalfBoardEngine } from '../../node/basehalfBoardEngineLoader.js';
import { MEASURED_FIRMWARE, SPI_ANALOG_FIRMWARE, TINY_FIRMWARE } from '../common/basehalfBoardTestFirmware.js';

/**
 * The currents of a run with the engine's own microcontroller
 * (docs/specs/board-running.md, "The currents of a run", criteria 32 to
 * 37): the firmware of the running tests on their boards with their
 * resistors given their ohms, through the command, and the faults that
 * destroy a first board planted in them.
 */
suite('BaseHalf boards: the currents of a board that runs its firmware (D168)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(60000);

	let folder: string;

	/** The board of the measured firmware, as in the test of criterion 1: an ATmega328P at 16 MHz and 5 V, two lights with their resistors, a button. */
	const measured = `{
		"board": 1,
		"outline": { "rect": [46, 30], "round": 2 },
		"parts": [
			{ "name": "J1", "footprint": "pinrow2", "at": [-20, 0], "rotate": 90, "pins": { "VCC": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VCC": 5, "GND": 0 } } },
			{ "name": "U1", "footprint": "tqfp32", "at": [0, 0], "value": "ATmega328P",
				"pins": { "PD3": 1, "GND": 3, "VCC": 4, "PB1": 13, "PB5": 17, "PD1": 31, "PD2": 32 },
				"model": { "is": "atmega328p", "clock": 16000000, "firmware": "measured.hex" } },
			{ "name": "R1", "footprint": "0603", "at": [10, 8], "value": "330", "model": "resistor" },
			{ "name": "D1", "footprint": "0603", "at": [14, 8], "pins": { "A": 1, "K": 2 }, "model": { "is": "led", "amps": 0.02 } },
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

	/** The ATtiny85 blinker behind a regulator of 3.3 V, as in the test of criterion 9, with its resistors given their ohms and its lights their colours. */
	const tiny = `{
		"board": 1,
		"outline": { "rect": [30, 20], "round": 2 },
		"parts": [
			{ "name": "J1", "footprint": "pinrow2", "at": [-11, 0], "rotate": 90, "pins": { "VBUS": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VBUS": 5, "GND": 0 } } },
			{ "name": "U1", "footprint": "sot23_5", "at": [-5, 0], "pins": { "VIN": 1, "GND": 2, "EN": 3, "VOUT": 5 }, "model": { "is": "regulator", "volts": 3.3, "amps": 0.6, "junction": 125 } },
			{ "name": "U2", "footprint": "soic8", "at": [3, 0], "value": "ATtiny85",
				"pins": { "PB5": 1, "PB3": 2, "PB4": 3, "GND": 4, "PB0": 5, "PB1": 6, "PB2": 7, "VCC": 8 },
				"model": { "is": "attiny85", "clock": 8000000, "firmware": "tiny.hex" } },
			{ "name": "R3", "footprint": "0603", "at": [10, 6], "value": "330", "model": "resistor" },
			{ "name": "D1", "footprint": "0603", "at": [10, 3], "value": "red", "pins": { "A": 1, "K": 2 }, "model": { "is": "led", "amps": 0.02 } },
			{ "name": "R5", "footprint": "0603", "at": [10, -3], "value": "330", "model": "resistor" },
			{ "name": "D2", "footprint": "0603", "at": [10, -6], "value": "green", "pins": { "A": 1, "K": 2 }, "model": "led" },
			{ "name": "R6", "footprint": "0603", "at": [-3, 7], "value": "10k", "model": "resistor" },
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

	/** An ATmega328P that measures PC0 and sends what it read: PC0 on a divider of two resistors of 10 k from the supply. */
	const divider = `{
		"board": 1,
		"outline": { "rect": [50, 34], "round": 2 },
		"parts": [
			{ "name": "J1", "footprint": "pinrow2", "at": [-21, 0], "rotate": 90, "pins": { "VCC": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VCC": 5, "GND": 0 } } },
			{ "name": "U1", "footprint": "tqfp32", "at": [0, 0], "value": "ATmega328P",
				"pins": { "GND": 3, "VCC": 4, "PB2": 14, "PB3": 15, "PB4": 16, "PB5": 17, "PC0": 23, "PD1": 31 },
				"model": { "is": "atmega328p", "clock": 16000000, "firmware": "spi-analog.hex" } },
			{ "name": "R1", "footprint": "0603", "at": [12, 10], "value": "10k", "model": "resistor" },
			{ "name": "R2", "footprint": "0603", "at": [6, 10], "value": "10k", "model": "resistor" },
			{ "name": "R3", "footprint": "0603", "at": [6, 6], "value": "10k", "model": "resistor" },
			{ "name": "J2", "footprint": "pinrow4", "at": [14, -6], "value": "to the memory" },
			{ "name": "TP1", "footprint": "pinrow2", "at": [-12, 12], "value": "sense, serial" }
		],
		"nets": [
			{ "name": "5V", "pins": ["J1.VCC", "U1.VCC", "R1.1", "R2.1"] },
			{ "name": "GND", "pins": ["J1.GND", "U1.GND", "R3.2"] },
			{ "name": "SS", "pins": ["U1.PB2", "J2.1"] },
			{ "name": "MOSI", "pins": ["U1.PB3", "J2.2"] },
			{ "name": "MISO", "pins": ["U1.PB4", "J2.3", "R1.2"] },
			{ "name": "SCK", "pins": ["U1.PB5", "J2.4"] },
			{ "name": "SENSE", "pins": ["U1.PC0", "TP1.1", "R2.2", "R3.1"] },
			{ "name": "TX", "pins": ["U1.PD1", "TP1.2"] }
		]
	}`;

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-board-currents-'));
		await fs.writeFile(join(folder, 'measured.hex'), MEASURED_FIRMWARE);
		await fs.writeFile(join(folder, 'tiny.hex'), TINY_FIRMWARE);
		await fs.writeFile(join(folder, 'spi-analog.hex'), SPI_ANALOG_FIRMWARE);
		await fs.writeFile(join(folder, 'measured.board.json'), measured);
		await fs.writeFile(join(folder, 'tiny.board.json'), tiny);
		await fs.writeFile(join(folder, 'divider.board.json'), divider);
		// A battery of 220 mAh in place of the supply.
		await fs.writeFile(join(folder, 'battery.board.json'), measured.replace('"volts": { "VCC": 5, "GND": 0 } }', '"volts": { "VCC": 5, "GND": 0 }, "capacity": 220 }'));
		// The planted faults: a resistor of 10 ohms in series with the light; the light straight on its pin; a resistor of 3.3 ohms on the
		// regulator's output, which asks it for 1 A, with the AP2112K's 600 mA and with a current of 1.5 A given; the ATtiny85's light with
		// 10 ohms.
		await fs.writeFile(join(folder, 'ten-ohms.board.json'), measured.replace('"at": [10, 8], "value": "330"', '"at": [10, 8], "value": "10"'));
		await fs.writeFile(join(folder, 'bare.board.json'), measured.replace('{ "name": "LED", "pins": ["U1.PB5", "R1.1"] },', '{ "name": "LED", "pins": ["U1.PB5", "D1.A"] },').replace('{ "name": "LED_A", "pins": ["R1.2", "D1.A"] },', ''));
		const oneAmp = tiny.replace('{ "name": "SW1"', '{ "name": "R7", "footprint": "2512", "at": [-8, -4], "value": "3R3", "model": "resistor" },\n{ "name": "SW1"')
			.replace('"U1.VOUT", "U2.VCC"', '"U1.VOUT", "U2.VCC", "R7.1"').replace('"SW1.2", "R6.2"', '"SW1.2", "R6.2", "R7.2"');
		await fs.writeFile(join(folder, 'one-amp.board.json'), oneAmp);
		await fs.writeFile(join(folder, 'one-amp-rated.board.json'), oneAmp.replace('"model": { "is": "regulator", "volts": 3.3, "amps": 0.6, "junction": 125 }', '"model": { "is": "regulator", "volts": 3.3, "amps": 1.5, "junction": 125 }'));
		// A load of 15 ohms on the regulator's output, which turns some 0.38 W into heat: within what a sot23_5 takes with 25 degrees
		// around it, and not with 60.
		await fs.writeFile(join(folder, 'warm.board.json'), tiny.replace('{ "name": "SW1"', '{ "name": "R7", "footprint": "2512", "at": [-8, -4], "value": "15", "model": "resistor" },\n{ "name": "SW1"')
			.replace('"U1.VOUT", "U2.VCC"', '"U1.VOUT", "U2.VCC", "R7.1"').replace('"SW1.2", "R6.2"', '"SW1.2", "R6.2", "R7.2"'));
		await fs.writeFile(join(folder, 'tiny-ten-ohms.board.json'), tiny.replace('"at": [10, 6], "value": "330"', '"at": [10, 6], "value": "10"'));
		// A value that is no number of ohms, and the board without its supply.
		await fs.writeFile(join(folder, 'pull-up.board.json'), measured.replace('"at": [10, 8], "value": "330"', '"at": [10, 8], "value": "pull-up"'));
		await fs.writeFile(join(folder, 'unsupplied.board.json'), measured.replace('"model": { "is": "supply", "volts": { "VCC": 5, "GND": 0 } }', '"value": "header"'));
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	const run = async (request: object) => {
		const result = await runBaseHalfBoardCommand(JSON.stringify(request), folder);
		return { exitCode: result.exitCode, report: result.output as IBaseHalfBoardRunReport & { readonly errors?: readonly { readonly path: string; readonly line: number; readonly message: string }[] } };
	};
	const press = [{ part: 'SW1', at: 0.5, for: 0.1 }];
	const unnamed = 'Its colour is not named in its "value", so it is taken as red, at 2 V at 20 mA: name its colour, as "value": "green", or give its "volts".';

	test('the measured firmware: each light\'s current, the chip\'s own, the pull-up in the pressed button, the supply\'s most and average, and a battery\'s hours', async () => {
		const { exitCode, report } = await run({ run: 'measured.board.json', for: 2, press });
		// Each light, on the red curve's piece from 7 mA (1.86341 V) to 10 mA (1.89990 V), 12.163 ohms (D170): 5 - (25 + 330) i =
		// 1.86341 + 12.163 (i - 7 mA), so i = 3.22173 / 367.163 = 8.77467 mA. The chip's own at 16 MHz and 5 V: 9.6 mA, on its data sheet's
		// curve (D173). The pull-up in the pressed button: 5 / 35000.1 = 0.142857 mA. The most, with both lights on and the button down from
		// 0.5 s: 27.2922 mA.
		assert.deepStrictEqual([exitCode, report.ok, report.findings, report.notModelled, report.currents], [0, true, [], BASEHALF_BOARD_RUN_NOT_MODELLED_AT_REST, {
			supplies: { J1: { amps: 0.0273, at: 0.5, average: 0.0144 } },
			parts: {
				U1: { amps: 0.0273, at: 0.5, pins: { PB5: { amps: 0.00877, at: 0.264569 }, PD3: { amps: 0.00877, at: 0.5 }, PD2: { amps: 0.000143, at: 0.5 } } },
				R1: { amps: 0.00877, watts: 0.0254, at: 0.264569 },
				D1: { amps: 0.00877, watts: 0.0165, at: 0.264569, note: unnamed },
				R2: { amps: 0.00877, watts: 0.0254, at: 0.5 },
				D2: { amps: 0.00877, watts: 0.0165, at: 0.5, note: unnamed },
				SW1: { amps: 0.000143, at: 0.5 }
			},
			// The voltage of each net (D247): the pressed button's net at the pull-up's 0.0143 mV over the contact's 0.1 ohm.
			nets: {
				'5V': { volts: 5 }, BUTTON: { least: 0.0000143, leastAt: 0.5, most: 5, mostAt: 0.000001 }, GND: { volts: 0 },
				LED: { least: 0, leastAt: 0.000001, most: 4.78, mostAt: 0.264569 }, LED_A: { least: 0, leastAt: 0.000001, most: 1.88, mostAt: 0.264569 },
				PRESSED: { least: 0, leastAt: 0.000001, most: 4.78, mostAt: 0.5 }, PRESSED_A: { least: 0, leastAt: 0.000001, most: 1.88, mostAt: 0.5 },
				TX: { volts: 5 }, WAVE: { volts: 0 }
			}
		}]);
		// The same request says the same, byte for byte. A battery of 220 mAh lasts 220 / 14.4 = 15.3 hours at the average.
		assert.strictEqual(JSON.stringify((await run({ run: 'measured.board.json', for: 2, press })).report), JSON.stringify(report));
		assert.deepStrictEqual((await run({ run: 'battery.board.json', for: 2, press })).report.currents?.supplies, { J1: { amps: 0.0273, at: 0.5, average: 0.0144, hours: 15.3 } });
	});

	test('the ATtiny85 blinker behind its regulator: its light\'s current, the chip\'s own, the regulator\'s heat, and the supply\'s average', async () => {
		const { exitCode, report } = await run({ run: 'tiny.board.json', for: 2, press });
		// At 3.3 V a pin drives through 33.5 ohms (D173). The red light is on its curve's piece from 4 mA (1.81810 V) to 5 mA (1.83479 V),
		// 16.691 ohms (D170): 3.3 - 363.5 i = 1.81810 + 16.691 (i - 4 mA), so i = 1.54866 / 380.191 = 4.07338 mA. The green one is on its
		// piece from 3 mA (1.99861 V) to 4 mA (2.01810 V), 19.494 ohms: i = 1.35987 / 382.994 = 3.55064 mA. The wave into 10 k
		// 3.3 / 10033.5 = 0.328898 mA, the pull-up 3.3 / 35000.1 = 0.0942854 mA, and the chip's own 5 * 3.3 / 5 = 3.3 mA. The regulator
		// gives the chip's 7.70228 mA with the red light and the wave, and turns (5 - 3.3) * 7.70228 mA + 5 * 0.055 mA = 13.4 mW into
		// heat; the supply gives that and its 0.055 mA. Its junction follows its heat in its sot23_5 of 184 degrees a watt, by the
		// FMMT491's terms taken from the slowest to sum to it, and is at 26.8 degrees at most in 2 s, the heat of a light that blinks (D241).
		assert.deepStrictEqual([exitCode, report.findings, report.currents], [0, [], {
			supplies: { J1: { amps: 0.00776, at: 0.250994, average: 0.00574 } },
			parts: {
				U1: { amps: 0.0077, watts: 0.0134, junction: 26.8, at: 0.250994 },
				U2: { amps: 0.0077, at: 0.250994, pins: { PB0: { amps: 0.000329, at: 0.000994 }, PB1: { amps: 0.00355, at: 0.5 }, PB4: { amps: 0.00407, at: 0.249995 }, PB3: { amps: 0.0000943, at: 0.5 } } },
				R3: { amps: 0.00407, watts: 0.00548, at: 0.249995 },
				D1: { amps: 0.00407, watts: 0.00741, at: 0.249995 },
				R5: { amps: 0.00355, watts: 0.00416, at: 0.5 },
				D2: { amps: 0.00355, watts: 0.00713, at: 0.5 },
				R6: { amps: 0.000329, watts: 0.00108, at: 0.000994 },
				SW1: { amps: 0.0000943, at: 0.5 }
			},
			// The voltage of each net (D247): the regulator's 3.3 V from its 5 V.
			nets: {
				'3V3': { volts: 3.3 }, BUTTON: { least: 0.00000943, leastAt: 0.5, most: 3.3, mostAt: 0.000001 }, GND: { volts: 0 },
				LED: { least: 0, leastAt: 0.000001, most: 3.16, mostAt: 0.249995 }, LED_A: { least: 0, leastAt: 0.000001, most: 1.82, mostAt: 0.249995 },
				PRESSED: { least: 0, leastAt: 0.000001, most: 3.18, mostAt: 0.5 }, PRESSED_A: { least: 0, leastAt: 0.000001, most: 2.01, mostAt: 0.5 },
				VBUS: { volts: 5 }, WAVE: { least: 0, leastAt: 0, most: 3.29, mostAt: 0.000994 }
			}
		}]);
		// A runner advanced in step, as the window advances it, works out the same currents.
		const engine = await loadBaseHalfBoardEngine();
		const reading = readBaseHalfBoard(tiny, name => engine.footprint(name));
		const runner = startBaseHalfBoardRun(baseHalfBoardCircuitOf(reading.board!), readBaseHalfBoardFirmware(TINY_FIRMWARE).bytes!, engine.chip);
		for (let piece = 1; piece <= 200; piece++) {
			runner.advance(piece / 100);
			if (piece === 50) {
				runner.press('SW1');
			} else if (piece === 60) {
				runner.release('SW1');
			}
		}
		assert.deepStrictEqual(runner.report().currents, report.currents);
	});

	test('the planted faults: a resistor of 10 ohms in series with a light, a light straight on a pin, and a regulator asked for 1 A', async () => {
		// On the red curve's piece from 70 mA (2.40441 V) to 100 mA (2.62990 V), 7.5163 ohms (D170): 5 - (25 + 10) i = 2.40441 +
		// 7.5163 (i - 70 mA), so i = 3.12173 / 42.5163 = 73.4243 mA, above the light's 20 mA and the pin's 40. The fix is the 3 V that
		// 5 V leaves at the light's 2 V of 20 mA, over 20 mA: 150 ohms.
		const ten = await run({ run: 'ten-ohms.board.json', for: 1 });
		assert.deepStrictEqual([ten.exitCode, ten.report.findings], [1, [
			{ kind: 'over rating', where: 'D1', message: 'D1 carries 73.4 mA, above its most current of 20 mA. R1 is 10 ohms: at 150 ohms or more it keeps D1 at 20 mA.', at: 0.264569 },
			{ kind: 'over rating', where: 'U1.PB5', message: 'U1.PB5 carries 73.4 mA, above its absolute maximum of 40 mA. More resistance in what it drives keeps it at its recommended 20 mA or less.', at: 0.264569 }
		]]);
		// On the same piece: 3.12173 / 32.5163 = 96.0052 mA.
		const bare = await run({ run: 'bare.board.json', for: 1 });
		assert.deepStrictEqual([bare.exitCode, bare.report.findings], [1, [
			{ kind: 'no resistor', where: 'D1', message: '"D1" is lit with no resistor on its way: its two sides are driven high and low.', at: 0.264569 },
			{ kind: 'over rating', where: 'D1', message: 'D1 carries 96 mA, above its most current of 20 mA. A resistor of at least 150 ohms in series with D1 keeps it at 20 mA.', at: 0.264569 },
			{ kind: 'over rating', where: 'U1.PB5', message: 'U1.PB5 carries 96 mA, above its absolute maximum of 40 mA. More resistance in what it drives keeps it at its recommended 20 mA or less.', at: 0.264569 }
		]]);
		// 3.3 V into 3.3 ohms is 1 A, above its own 600 mA (D173, D196): the regulator drops 0.416667 V at it, and holds its output from
		// 5 V; it turns its 1.7 V at 1 A, 1.71 W with its own current, into heat, more than the (125 - 25) / 184 = 0.543 W a sot23_5 takes
		// for good, and the resistor turns 3.3 W into heat, more than its 2512's 1 W. From the start: the chip has not yet driven a pin.
		// Its junction follows its heat (D241): 1.71 x 184 = 315 degrees above the air in time. Its terms are the FMMT491's of its 250
		// degrees a watt, taken from the slowest on to sum to 184: 11.5 of 1 ms, 31.5 of 0.1 s, 108.5 of 0.3 s, and 32.5 of 10 s. It is
		// 100 above the air where they reach 100 / 1.71 = 58.48 degrees a watt, 0.0897 s after it gives its 1 A; at 1 s it is at 283.
		const heat = 'junction passes the 125 °C it takes at 0.090012 s: it turns 1.71 W into heat, which in time puts it at 339 °C with 25 °C around it, through the 184 °C/W of a sot23_5 to the air';
		const cool = 'A lower input, less current, a package that takes the heat (a d2pak takes 2 W), or a regulator that switches keeps it cool.';
		// The resistor's film follows its heat by the 2512's curve of a single pulse (D242), which lets it 3.3 W until its network reaches
		// 1 / 3.3 = 0.303, worked by hand at 0.127863 s; found at the moment of the run's own that follows it there.
		const resistor = { kind: 'over rating', where: 'R7', message: 'R7 turns 3.3 W into heat, above the 1 W of a resistor in a 2512, and passes what that lets it at 0.127863 s: by its size\'s curve of a single pulse, a resistor takes more than its rating only for a time. It needs a resistor made for 3.3 W or more, more than the sizes of the table take.', at: 0.127994 };
		// Its 1 A is in nets of 0.2 mm, which carry 0.745 A: each is too narrow at its pin of most current, which 1 A needs 0.302 mm at (D191).
		const narrow = (net: string, pin: string) => ({ kind: 'over rating', where: pin, message: `The copper of the net "${net}" at ${pin} carries 1 A, which needs 0.302 mm of copper 0.035 mm thick to warm no more than 10 \u00b0C above the air (IPC-2221, outer layers); its traces are 0.2 mm wide. A "width" of 0.31 mm or more for the net, thicker copper ("copper": 0.07 in the rules), or a larger "rise" keeps it in its rating.`, at: 0 });
		const copper = [narrow('VBUS', 'J1.VBUS'), narrow('GND', 'J1.GND'), narrow('3V3', 'U1.VOUT')];
		const amp = await run({ run: 'one-amp.board.json', for: 1 });
		assert.deepStrictEqual([amp.exitCode, amp.report.findings, amp.report.currents?.parts?.U1, amp.report.currents?.supplies], [1, [
			{ kind: 'over rating', where: 'U1', message: 'U1 gives 1 A, above its most current of 600 mA. A regulator made for 1 A or more, or less on its output, keeps it in its rating.', at: 0 }, ...copper, resistor
		], { amps: 1.01, watts: 1.71, junction: 283, at: 0.250994, note: `Its ${heat}.` }, { J1: { amps: 1.01, at: 0.250994, average: 1.01 } }]);
		// Given a current of 1.5 A it is over its heat alone.
		const rated = await run({ run: 'one-amp-rated.board.json', for: 1 });
		assert.deepStrictEqual([rated.exitCode, rated.report.findings], [1, [
			// Found at the moment of the run's own that follows it there, the time it passed it said.
			...copper, { kind: 'over rating', where: 'U1', message: `U1's ${heat}. ${cool}`, at: 0.090994 }, resistor
		]]);
		// The ATtiny85's light with 10 ohms, on the red curve from 20 mA (2 V) to 30 mA (2.08761 V), 8.7609 ohms: 3.3 - (33.5 + 10) i =
		// 2 + 8.7609 (i - 20 mA), so i = 1.47522 / 52.2609 = 28.2279 mA: the light is over its 20 mA, and the pin is above its recommended
		// 5.75 mA at 3.3 V and within its 40 mA, which is said beside it and is no finding.
		const tinyTen = await run({ run: 'tiny-ten-ohms.board.json', for: 1 });
		assert.deepStrictEqual([tinyTen.exitCode, tinyTen.report.findings, tinyTen.report.currents?.parts?.U2.pins?.PB4], [1, [
			{ kind: 'over rating', where: 'D1', message: 'D1 carries 28.2 mA, above its most current of 20 mA. R3 is 10 ohms: at 65 ohms or more it keeps D1 at 20 mA.', at: 0.249995 }
		], { amps: 0.0282, at: 0.249995, note: 'Above its recommended 5.75 mA at 3.3 V from 0.249995 s, and within its absolute maximum of 40 mA: the data sheet gives the pin\'s levels only up to its recommended current.' }]);
	});

	test('the heat a regulator takes follows the air around the board, which the request may give, and a part\'s own most temperature inside (D173)', async () => {
		// 3.3 V into 15 ohms is 220 mA, with the chip's 3.3 mA from the start, 0.2233 A, and the wave's 0.33 mA from 0.000994 s, 0.2236 A, at
		// which the regulator turns its 1.7 V and its own current into 0.38 W of heat. A sot23_5 takes (125 - 25) / 184 = 0.543 W with 25
		// degrees around it, and (125 - 60) / 184 = 0.353 W with 60 for good. Its junction follows its heat over time (D241), by the
		// FMMT491's terms taken from the slowest to sum to 184, 62.5 degrees a watt by 0.1 s: 0.38 x 62.5 = 23.8 degrees above the
		// air, 48.8 with 25 around it and 83.8 with 60. Within its most in the run, it is found in neither. With 60 around it the mean
		// heat of the run, held for good, would put it at 130, past its 125: said beside it, as what that assumes.
		const cool = await run({ run: 'warm.board.json', for: 0.1 });
		assert.deepStrictEqual([cool.exitCode, cool.report.findings, cool.report.currents?.parts?.U1], [0, [], { amps: 0.224, watts: 0.38, junction: 48.8, at: 0.000994 }]);
		const warm = await run({ run: 'warm.board.json', for: 0.1, ambient: 60 });
		assert.deepStrictEqual([warm.exitCode, warm.report.findings, warm.report.currents?.parts?.U1.junction, warm.report.currents?.parts?.U1.note], [0, [], 83.8,
			'It turned 0.38 W into heat on average over the run, which held for good would put its junction at 130 °C with 60 °C around it, through the 184 °C/W of a sot23_5 to the air, past the 125 °C it takes: in the run, 0.1 s, it was at 83.8 °C at most.'
		]);
		// A most of 150 degrees inside, as the AP2112K's own, takes (150 - 60) / 184 = 0.489 W with 60 around it.
		await fs.writeFile(join(folder, 'warm-own.board.json'), (await fs.readFile(join(folder, 'warm.board.json'), 'utf8')).replace('"model": { "is": "regulator", "volts": 3.3, "amps": 0.6, "junction": 125 }', '"model": { "is": "regulator", "volts": 3.3, "amps": 0.6, "junction": 150 }'));
		assert.deepStrictEqual((await run({ run: 'warm-own.board.json', for: 0.1, ambient: 60 })).report.findings, []);
		// The air is a number of degrees from -40 to 125, or an expression of the time that stays within them at every moment (D210):
		// "60" is the expression of 60 degrees, as the number is.
		for (const ambient of [126, -41]) {
			assert.deepStrictEqual((await run({ run: 'warm.board.json', for: 0.1, ambient })).report, { ok: false, error: '"ambient" is the temperature of the air around the board in degrees Celsius, from -40 to 125, such as 40, or an expression of the time "t" in seconds in quotes, such as "20 + 0.01 * t"; it is 25 unless given.' });
		}
		assert.deepStrictEqual((await run({ run: 'warm-own.board.json', for: 0.1, ambient: '60' })).report.findings, []);
		assert.match(((await run({ run: 'warm.board.json', for: 0.1, ambient: '130 - t' })).report as { readonly error?: string }).error!, /"ambient" is "130 - t", which is 130 °C at 0 s/);
	});

	test('the chip measures the divider on its pin and sends what it read; a voltage given takes the divider\'s place', async () => {
		const { exitCode, report } = await run({ run: 'divider.board.json', for: 0.1 });
		// 2.5 V against 5 V is 512 of 1024.
		assert.deepStrictEqual([exitCode, report.serial[0].text, report.analog, report.findings], [0, '0512\n', { 'U1.PC0': { volts: 2.5, against: 5, times: 1, reads: 512 } }, []]);
		const given = await run({ run: 'divider.board.json', for: 0.1, analog: { 'U1.PC0': 1.65 } });
		assert.deepStrictEqual([given.report.serial[0].text, given.report.analog], ['0337\n', { 'U1.PC0': { volts: 1.65, against: 5, times: 1, reads: 337 } }]);
	});

	test('a value that is no number of ohms is an error of the file in a run, and the board checks as before; a board without a supply runs as before', async () => {
		const pullUp = await run({ run: 'pull-up.board.json', for: 1 });
		assert.deepStrictEqual([pullUp.exitCode, pullUp.report.errors], [1, [{ path: 'parts[2].value', line: 9, message: 'The "value" of a resistor is its ohms in a run of a board with a supply: a number with R, k, or M after it or in place of its point, as "330", "4k7", "4.7k", "10K", "1M", "330R", or "0R"; "pull-up" is none of these. A resistor whose value is a name, as a sensor\'s, gives its ohms in its model: { "is": "resistor", "ohms": 5000 }.' }]]);
		const checked = await runBaseHalfBoardCommand(JSON.stringify({ check: 'pull-up.board.json' }), folder);
		assert.strictEqual((checked.output as { readonly ok: boolean }).ok, true);
		// Without a supply nothing has power, and the report has no currents.
		const unsupplied = await run({ run: 'unsupplied.board.json', for: 1 });
		assert.deepStrictEqual([unsupplied.exitCode, Object.keys(unsupplied.report), unsupplied.report.notModelled], [1, ['ok', 'ran', 'chip', 'serial', 'lights', 'nets', 'findings', 'notModelled'], BASEHALF_BOARD_RUN_NOT_MODELLED]);
	});
});
