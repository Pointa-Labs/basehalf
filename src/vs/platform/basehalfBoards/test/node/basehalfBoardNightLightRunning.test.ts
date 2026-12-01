/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from '../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfBoardRunReport } from '../../common/basehalfBoardRun.js';
import { runBaseHalfBoardCommand } from '../../node/basehalfBoardCommand.js';
import { TINY_ANALOG_FIRMWARE } from '../common/basehalfBoardTestFirmware.js';

/**
 * The night light that an agent built in a trial (docs/specs/board-running.md,
 * criteria 41 to 45, D170), run through the command with the engine's own
 * microcontroller and the firmware of criterion 27, which holds PB0 high while
 * PB4 is at half of the supply or more: a board of two AA cells, and one fed
 * by a USB-C receptacle through a regulator, each with a light-dependent
 * resistor under 33 k as the divider on PB4 and a white light from PB0
 * through 39 ohms.
 */
suite('BaseHalf boards: the night light of a trial, run with its currents (D170)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(60000);

	let folder: string;

	/** The board of two AA cells as the trial wrote it, with the cells and the sensor as parameters. */
	const cells = `{
		"board": 1,
		// Night light: two AA cells (3 V), ATtiny85, a light-dependent resistor's divider into PB4, a white light on PB0.
		"outline": { "rect": [32, 24], "round": 2 },
		"parameters": { "cells": 3, "ldr": 200000 },
		"parts": [
			{ "name": "BT1", "footprint": "pinrow2", "at": [0, -9.5], "value": "2xAA holder leads", "pins": { "BAT": 1, "GND": 2 },
				"model": { "is": "supply", "volts": { "BAT": "cells", "GND": 0 }, "capacity": 2500 } },
			{ "name": "C2", "footprint": "0603", "at": [12, -5.5], "rotate": 270, "value": "1uF" },
			{ "name": "U2", "footprint": "soic8_w9.1mm_pl1.9mm", "at": [0, 3.5], "value": "ATtiny85", "part": "ATTINY85-20SU",
				"pins": { "PB5": 1, "PB3": 2, "PB4": 3, "GND": 4, "PB0": 5, "PB1": 6, "PB2": 7, "VCC": 8 },
				"model": { "is": "attiny85", "clock": 8000000, "firmware": "main.hex" } },
			{ "name": "C3", "footprint": "0603", "at": [6.6, 5.4], "value": "100nF" },
			{ "name": "R3", "footprint": "0603", "at": [-7, 2], "value": "33k", "model": "resistor" },
			{ "name": "LDR1", "footprint": "pinrow2", "at": [-10, 7], "value": "light-dependent resistor", "model": { "is": "resistor", "ohms": "ldr", "watts": 0.1 } },
			{ "name": "R4", "footprint": "0603", "at": [7, 2], "value": "39", "model": "resistor" },
			{ "name": "D1", "footprint": "0805", "at": [10, 7], "value": "white", "pins": { "K": 1, "A": 2 }, "model": "led" }
		],
		"nets": [
			{ "name": "GND", "pins": ["BT1.GND", "C2.2", "C3.2", "U2.GND", "LDR1.2", "D1.K"] },
			{ "name": "VBAT", "pins": ["BT1.BAT", "C2.1", "C3.1", "U2.VCC", "R3.1"] },
			{ "name": "SENSE", "pins": ["U2.PB4", "R3.2", "LDR1.1"] },
			{ "name": "LEDDRV", "pins": ["U2.PB0", "R4.1"] },
			{ "name": "LEDA", "pins": ["R4.2", "D1.A"] }
		],
		"open": ["U2.PB5", "U2.PB1", "U2.PB2", "U2.PB3"]
	}`;

	/**
	 * The board fed by USB-C as the trial wrote it, with its receptacle's pads written out, the CC pins named in its supply's model,
	 * and the regulator's enable in the regulator's.
	 */
	const usb = `{
		"board": 1,
		"outline": { "rect": [32, 24], "round": 2 },
		"parameters": { "ldr": 200000 },
		"parts": [
			{ "name": "J1", "footprint": { "pads": [
					{ "pin": "A1", "at": [-3.2, 0], "size": [0.6, 1.1] }, { "pin": "A4", "at": [-2.4, 0], "size": [0.6, 1.1] }, { "pin": "A5", "at": [-1.25, 0], "size": [0.3, 1.1] },
					{ "pin": "B5", "at": [1.75, 0], "size": [0.3, 1.1] }, { "pin": "B4", "at": [2.4, 0], "size": [0.6, 1.1] }, { "pin": "B1", "at": [3.2, 0], "size": [0.6, 1.1] },
					{ "pin": "S1", "at": [-4.3, 1.5], "size": [1, 1.6], "drill": 0.6 }, { "pin": "S1", "at": [4.3, 1.5], "size": [1, 1.6], "drill": 0.6 }] },
				"at": [0, -9.5], "value": "USB-C receptacle 16P", "pins": { "VBUS": "A4", "GND": "A1", "CC1": "A5", "CC2": "B5", "SHIELD": "S1" },
				"model": { "is": "supply", "volts": { "VBUS": 5, "GND": 0 }, "cc": ["CC1", "CC2"] } },
			{ "name": "R1", "footprint": "0603", "at": [-1.6, -2.8], "rotate": 90, "value": "5.1k", "model": "resistor" },
			{ "name": "R2", "footprint": "0603", "at": [1.6, -2.8], "rotate": 90, "value": "5.1k", "model": "resistor" },
			{ "name": "U1", "footprint": "sot23_5", "at": [8, -6], "value": "AP2112K-3.3", "part": "AP2112K-3.3TRG1",
				"pins": { "VIN": 1, "GND": 2, "EN": 3, "NC": 4, "VOUT": 5 },
				"model": { "is": "regulator", "volts": 3.3, "amps": 0.6, "dropout": 0.25, "quiescent": 0.000055, "enable": "EN" } },
			{ "name": "U2", "footprint": "soic8_w9.1mm_pl1.9mm", "at": [0, 3.5], "value": "ATtiny85", "part": "ATTINY85-20SU",
				"pins": { "PB5": 1, "PB3": 2, "PB4": 3, "GND": 4, "PB0": 5, "PB1": 6, "PB2": 7, "VCC": 8 },
				"model": { "is": "attiny85", "clock": 8000000, "firmware": "main.hex" } },
			{ "name": "R3", "footprint": "0603", "at": [-7, 2], "value": "33k", "model": "resistor" },
			{ "name": "LDR1", "footprint": "pinrow2", "at": [-10, 7], "value": "light-dependent resistor", "model": { "is": "resistor", "ohms": "ldr", "watts": 0.1 } },
			{ "name": "R4", "footprint": "0603", "at": [7, 2], "value": "39", "model": "resistor" },
			{ "name": "D1", "footprint": "0805", "at": [10, 7], "value": "white", "pins": { "K": 1, "A": 2 }, "model": "led" }
		],
		"nets": [
			{ "name": "VBUS", "pins": ["J1.VBUS", "J1.B4", "U1.VIN", "U1.EN"] },
			{ "name": "GND", "pins": ["J1.GND", "J1.B1", "J1.SHIELD", "R1.2", "R2.2", "U1.GND", "U2.GND", "LDR1.2", "D1.K"] },
			{ "name": "CC1", "pins": ["J1.CC1", "R1.1"] },
			{ "name": "CC2", "pins": ["J1.CC2", "R2.1"] },
			{ "name": "3V3", "pins": ["U1.VOUT", "U2.VCC", "R3.1"] },
			{ "name": "SENSE", "pins": ["U2.PB4", "R3.2", "LDR1.1"] },
			{ "name": "LEDDRV", "pins": ["U2.PB0", "R4.1"] },
			{ "name": "LEDA", "pins": ["R4.2", "D1.A"] }
		],
		"open": ["U1.NC", "U2.PB5", "U2.PB1", "U2.PB2", "U2.PB3"]
	}`;

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-board-night-light-'));
		await fs.writeFile(join(folder, 'main.hex'), TINY_ANALOG_FIRMWARE);
		await fs.writeFile(join(folder, 'cells.board.json'), cells);
		await fs.writeFile(join(folder, 'red.board.json'), cells.replace('"value": "white"', '"value": "red"'));
		await fs.writeFile(join(folder, 'resisted.board.json'), cells.replace('"value": "39"', '"value": "470"'));
		await fs.writeFile(join(folder, 'usb.board.json'), usb);
		await fs.writeFile(join(folder, 'usb-no-cc.board.json'), usb.replace('{ "name": "CC1", "pins": ["J1.CC1", "R1.1"] },', '').replace('{ "name": "CC2", "pins": ["J1.CC2", "R2.1"] },', ''));
		await fs.writeFile(join(folder, 'usb-one-cc.board.json'), usb.replace('{ "name": "CC2", "pins": ["J1.CC2", "R2.1"] },', ''));
		await fs.writeFile(join(folder, 'usb-enable-low.board.json'), usb.replace('"U1.VIN", "U1.EN"', '"U1.VIN"').replace('"LDR1.2", "D1.K"', '"LDR1.2", "D1.K", "U1.EN"'));
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	const run = async (request: object) => {
		const result = await runBaseHalfBoardCommand(JSON.stringify(request), folder);
		return { exitCode: result.exitCode, report: result.output as IBaseHalfBoardRunReport & { readonly error?: string; readonly errors?: readonly { readonly path: string; readonly line: number; readonly message: string }[] } };
	};
	const kinds = (report: IBaseHalfBoardRunReport) => report.findings.map(finding => [finding.kind, finding.where, finding.at]);

	test('in the dark the white light is lit by its 3.56 mA, which lights and currents both say, and the battery lasts less than in daylight', async () => {
		// The sensor at 200 k holds PB4 at 3 * 200 / 233 = 2.58 V, above half of 3 V, and the firmware drives PB0 high at its first reading.
		// The white light from PB0's 35 ohms at 3 V and 39 ohms (D173): on its curve between 3 mA (2.70970 V) and 4 mA (2.75819 V),
		// 48.489 ohms, 3 - 74 i = 2.70970 + 48.489 (i - 3 mA), so i = 0.435770 / 122.489 = 3.55763 mA. The cells give it, the chip's own
		// 3 mA at 8 MHz and 3 V, and the divider's 3 / 233000 = 0.0129 mA: 6.57 mA, so 2500 mAh last 381 hours.
		const dark = await run({ run: 'cells.board.json', for: 1 });
		assert.deepStrictEqual([dark.exitCode, dark.report.lights, dark.report.currents?.parts?.D1, dark.report.currents?.supplies, dark.report.findings], [0,
			{ D1: { times: 1, on: [[0.000201, 1]] } },
			{ amps: 0.00356, watts: 0.00974, at: 0.000201 },
			{ BT1: { amps: 0.00657, at: 0.000201, average: 0.00657, hours: 381 } },
			[]]);
		// In daylight the sensor at 5 k holds PB4 at 0.395 V, and the light is dark: the chip's 3 mA and the divider's 0.0789 mA last 812 hours.
		const day = await run({ run: 'cells.board.json', for: 1, set: { ldr: 5000 } });
		assert.deepStrictEqual([day.exitCode, day.report.lights, day.report.currents?.parts?.D1, day.report.currents?.supplies, day.report.analog?.['U2.PB4'].volts], [0,
			{ D1: { times: 0, on: [] } }, { amps: 0 }, { BT1: { amps: 0.00308, at: 0, average: 0.00308, hours: 812 } }, 0.395]);
		// A red light in its place is lit by 14.3 mA: between 10 mA (1.89990 V) and 15 mA (1.95251 V), 10.5218 ohms, 3 - 74 i =
		// 1.89990 + 10.5218 (i - 10 mA), so i = 1.20532 / 84.5218 = 14.2605 mA.
		const red = await run({ run: 'red.board.json', for: 1 });
		assert.deepStrictEqual([red.exitCode, red.report.lights.D1.times, red.report.currents?.parts?.D1.amps], [0, 1, 0.0143]);
	});

	test('the cells near their end, and a resistor too large: the light is dim and the chip below its supply, each with its fix', async () => {
		// At 2.4 V the light is on its curve between 0.1 mA (2.36841 V) and 0.15 mA (2.40141 V), 659.93 ohms: 0.0975783 / 733.929 =
		// 133 uA, below the 1 mA at which a light is seen, and the 2.4 V that drives it is below its 2.57 V at 1 mA. The ATtiny85 at 8 MHz
		// needs 2.7 V.
		const spent = await run({ run: 'cells.board.json', for: 1, set: { cells: 2.4 } });
		assert.deepStrictEqual([spent.exitCode, spent.report.lights.D1, spent.report.findings], [1, { times: 0, on: [] }, [
			{ kind: 'low supply', where: 'U2.VCC', at: 0, message: 'U2 runs at 8 MHz on 2.4 V, below the 2.7 V its data sheet asks at that clock. No clock of it runs on 2.4 V: a supply of 2.7 V or more keeps it within its data sheet.' },
			{ kind: 'dim', where: 'D1', at: 0.000201, message: 'D1 carries 0.133 mA while its levels light it, less than the 1 mA at which a light is seen: the 2.4 V that drives its way is below the 2.57 V it takes at 1 mA (its forward voltage is 3.3 V at 20 mA). A light of a lower forward voltage, a higher supply, or a transistor that drives it from a higher supply lights it.' }
		]]);
		// With 470 ohms at 3 V it carries 0.877 mA: the 3 V is enough, and the resistance on its way is not. Its way has 505 ohms, 1 mA
		// leaves (3 - 2.57181) / 1 mA = 428.19 of them, and R4 may have 470 - (505 - 428.19) = 393.19: 390 or less.
		const resisted = await run({ run: 'resisted.board.json', for: 1 });
		assert.deepStrictEqual([resisted.exitCode, resisted.report.findings], [1, [
			{ kind: 'dim', where: 'D1', at: 0.000201, message: 'D1 carries 0.877 mA while its levels light it, less than the 1 mA at which a light is seen: the 3 V that drives its way is more than the 2.57 V it takes at 1 mA (its forward voltage is 3.3 V at 20 mA), and the resistance on its way keeps it below. R4 is 470 ohms: at 390 ohms or less D1 carries 1 mA.' }
		]]);
	});

	test('set gives the board\'s parameters other numbers for a run, and is refused in words where it cannot', async () => {
		const words = '"set" gives parameters of the board file other numbers for this run, each a number or an expression of numbers in quotes, such as {"ldr": 200000, "tilt": "0.5 + 0.1 * sin(5)"}.';
		assert.deepStrictEqual((await run({ run: 'cells.board.json', set: { ldr: 'dark' } })).report.error, `${words} "dark" of "ldr" cannot be worked out: no parameter is named "dark"; an expression of "set" is of numbers alone.`);
		assert.deepStrictEqual((await run({ run: 'cells.board.json', set: {} })).report.error, words);
		assert.deepStrictEqual((await run({ run: 'cells.board.json', set: { ldr: [1] } })).report.error, words);
		// An expression of numbers is worked out, as the file's are (D195): 200 k in the dark, 5 k in the light.
		assert.deepStrictEqual((await run({ run: 'cells.board.json', for: 0.01, set: { ldr: '2 * 100000' } })).report.lights.D1.times, (await run({ run: 'cells.board.json', for: 0.01, set: { ldr: 200000 } })).report.lights.D1.times);
		assert.deepStrictEqual((await run({ run: 'cells.board.json', for: 0.01, set: { ldr: '5000 * cos(0)' } })).report.lights.D1.times, (await run({ run: 'cells.board.json', for: 0.01, set: { ldr: 5000 } })).report.lights.D1.times);
		const unknown = await run({ run: 'cells.board.json', set: { light: 1 } });
		assert.deepStrictEqual([unknown.exitCode, unknown.report.errors], [1, [{ path: 'set.light', line: 1, message: 'The file has no parameter named "light"; it has "cells", "ldr". "set" reaches a parameter of the file, or one it takes from a file it names in "shared".' }]]);
		// The file is as it was: the next run without set is in the dark again.
		assert.deepStrictEqual((await run({ run: 'cells.board.json', for: 0.01 })).report.lights.D1.times, 1);
		// "set" goes with "run" only.
		assert.deepStrictEqual((await run({ check: 'cells.board.json', set: { ldr: 5000 } })).report.error, '"set" does not go with "check". Its fields are "check", "time".');
	});

	test('the board fed by USB-C: with both CC resistors it runs, with none it has no power, with one it works one way round, and its enable held low holds it off', async () => {
		// From 3.3 V through 33.5 and 39 ohms the white light is on its curve between 5 mA (2.80163 V) and 7 mA (2.87993 V), 39.152 ohms:
		// 0.694128 / 111.652 = 6.22 mA.
		const both = await run({ run: 'usb.board.json', for: 1 });
		assert.deepStrictEqual([both.exitCode, both.report.findings, both.report.lights.D1.times, both.report.currents?.parts?.D1.amps], [0, [], 1, 0.00622]);
		const none = await run({ run: 'usb-no-cc.board.json', for: 1 });
		assert.deepStrictEqual([none.exitCode, none.report.ran, kinds(none.report), none.report.lights.D1.times], [1, 0, [['no pull-down', 'J1.CC1', 0], ['no pull-down', 'J1.CC2', 0], ['no power', 'U2.VCC', 0]], 0]);
		const one = await run({ run: 'usb-one-cc.board.json', for: 1 });
		assert.deepStrictEqual([one.exitCode, kinds(one.report), one.report.lights.D1.times], [1, [['no pull-down', 'J1.CC2', 0]], 1]);
		const held = await run({ run: 'usb-enable-low.board.json', for: 1 });
		assert.deepStrictEqual([held.exitCode, kinds(held.report), held.report.currents?.parts?.U1.note], [1, [['no power', 'U2.VCC', 0]], 'From 0 s it gives nothing: its enable U1.EN is at 0 V, below the 1.5 V from which it gives.']);
	});
});
