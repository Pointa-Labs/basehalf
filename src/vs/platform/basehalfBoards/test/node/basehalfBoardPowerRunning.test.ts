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
import { POWER_FIRMWARE } from './basehalfBoardPowerFirmware.js';

/**
 * Power over time with the engine's microcontroller
 * (docs/specs/board-running.md, "Power over time", criteria 66 and 67, D187):
 * firmware compiled from a sketch starts from its reset at each power-up,
 * with its working memory as after one.
 */
suite('BaseHalf boards: firmware starts from its reset at each power-up (D187)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(60000);

	let folder: string;

	/** A battery of 5 V, a key in its line, an ATmega328P at 16 MHz behind it, its light on PB5, and a test point on its serial lines, the receiving one held high. */
	const keyed = `{
		"board": 1,
		"outline": { "rect": [46, 30], "round": 2 },
		"parts": [
			{ "name": "J1", "footprint": "pinrow2", "at": [-20, 0], "rotate": 90, "pins": { "VBAT": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VBAT": 5, "GND": 0 } } },
			{ "name": "SW1", "footprint": { "pads": [{ "pin": 1, "at": [-2.2, 0], "size": [1.2, 1.8] }, { "pin": 2, "at": [2.2, 0], "size": [1.2, 1.8] }] }, "at": [-12, -8], "value": "key", "model": "button" },
			{ "name": "U1", "footprint": "tqfp32", "at": [0, 0], "value": "ATmega328P",
				"pins": { "GND": 3, "VCC": 4, "PB5": 17, "PD0": 30, "PD1": 31 },
				"model": { "is": "atmega328p", "clock": 16000000, "firmware": "power.hex" } },
			{ "name": "R1", "footprint": "0603", "at": [10, 8], "value": "330", "model": "resistor" },
			{ "name": "D1", "footprint": "0603", "at": [14, 8], "value": "red", "pins": { "A": 1, "K": 2 }, "model": "led" },
			{ "name": "R2", "footprint": "0603", "at": [-4, 10], "value": "10k", "model": "resistor" },
			{ "name": "TP1", "footprint": { "pads": [{ "pin": 1, "at": [-2.54, 0], "size": [1.5, 1.5] }, { "pin": 2, "at": [0, 0], "size": [1.5, 1.5] }, { "pin": 3, "at": [2.54, 0], "size": [1.5, 1.5] }] }, "at": [-12, 10], "value": "serial" }
		],
		"nets": [
			{ "name": "BAT", "pins": ["J1.VBAT", "SW1.1"] },
			{ "name": "5V", "pins": ["SW1.2", "U1.VCC", "R2.1"] },
			{ "name": "GND", "pins": ["J1.GND", "U1.GND", "D1.K", "TP1.3"] },
			{ "name": "LED", "pins": ["U1.PB5", "R1.1"] },
			{ "name": "LED_A", "pins": ["R1.2", "D1.A"] },
			{ "name": "TX", "pins": ["U1.PD1", "TP1.1"] },
			{ "name": "RX", "pins": ["U1.PD0", "TP1.2", "R2.2"] }
		]
	}`;

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-power-'));
		await fs.writeFile(join(folder, 'keyed.board.json'), keyed);
		await fs.writeFile(join(folder, 'power.hex'), POWER_FIRMWARE);
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	const run = async (request: object): Promise<IBaseHalfBoardRunReport> => {
		const result = await runBaseHalfBoardCommand(JSON.stringify(request), folder);
		assert.strictEqual(result.exitCode, 0, JSON.stringify(result.output));
		return result.output as unknown as IBaseHalfBoardRunReport;
	};

	test('a key turned on twice starts the firmware twice from its reset: its count is 1 each time, as memory is 0 at a power-up, and its light blinks from its start each time', async () => {
		const report = await run({ run: 'keyed.board.json', for: 1.5, press: [{ part: 'SW1', at: 0.1, for: 0.5 }, { part: 'SW1', at: 0.8, for: 0.5 }] });
		assert.deepStrictEqual([report.ok, report.findings, report.chip?.powered, report.serial.map(line => line.text)], [true, [], [[0.1, 0.6], [0.8, 1.3]], ['start 1\r\nstart 1\r\n']]);
		// Each span blinks from the power-up's own start: lit for 0.1 s of each 0.2 s from just after it, and dark when the power goes.
		const on = report.lights.D1.on!;
		const after = (at: number) => on.filter(([from]) => from >= at && from < at + 0.5).map(([from, to]) => [Math.round((from - at) * 1000) / 1000, Math.round((to - at) * 1000) / 1000]);
		assert.deepStrictEqual([after(0.1), after(0.8), report.lights.D1.times], [[[0, 0.1], [0.2, 0.3], [0.4, 0.5]], [[0, 0.1], [0.2, 0.3], [0.4, 0.5]], 6]);
	});
});
