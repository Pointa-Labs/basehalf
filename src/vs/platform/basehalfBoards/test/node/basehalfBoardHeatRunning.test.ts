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
import { THERMOSTAT_FIRMWARE } from './basehalfBoardHeatFirmware.js';

/**
 * A hot end held at a temperature by its firmware (docs/specs/world-running.md,
 * "Heat", criterion 17): a board whose ATmega328P runs a sketch that the
 * Arduino command line compiled, switching a heater of 12 V and 40 W through
 * a MOSFET by what a thermistor of 100 kilohms and a beta of 3950 under
 * 4.7 kilohms reads, with a fan that cools the hot end; through the command.
 */
suite('BaseHalf boards: a hot end held at its temperature by its firmware (D185)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let folder: string;

	/**
	 * The hot end's board, its block a small one of 2 J/K that heats in seconds, and its supply's 12 V a parameter. Its heater's
	 * nets are 2 mm wide for its 3.3 A, and its MOSFET of 0.05 ohms is in a TO-220, whose 0.54 W puts its junction at 59 °C:
	 * in a SOT-23 of 330 °C/W it would be at 203 °C, which a run holds it to (D191).
	 */
	const board = (thermistor = '{ "is": "thermistor", "ohms": 100000, "beta": 3950, "body": "hotend" }', body = '{ "capacity": 2, "loss": 0.065, "most": 285 }') => `{
		"board": 1,
		"parameters": { "supply": 12 },
		"outline": { "rect": [70, 44] },
		"bodies": { "hotend": ${body} },
		"parts": [
			{ "name": "J1", "footprint": "pinrow3", "at": [-30, 0], "rotate": 90, "value": "supply 12 V and 5 V", "pins": { "VM": 1, "VCC": 2, "GND": 3 }, "model": { "is": "supply", "volts": { "VM": "supply", "VCC": 5, "GND": 0 } } },
			{ "name": "U1", "footprint": "dip28", "at": [-8, 0], "value": "ATmega328P", "pins": { "PD0": 2, "PD1": 3, "VCC": 7, "GND": 8, "PB0": 14, "PB1": 15, "PC0": 23 }, "model": { "is": "atmega328p", "clock": 16000000, "firmware": "thermostat.hex" } },
			{ "name": "Q1", "footprint": "to220", "at": [10, 8], "value": "N-channel MOSFET", "pins": { "G": 1, "D": 2, "S": 3 }, "model": { "is": "mosfet", "amps": 10 } },
			{ "name": "J5", "footprint": "pinrow2", "at": [24, 8], "value": "heater cartridge 12 V 40 W", "model": { "is": "heater", "watts": 40, "volts": 12, "body": "hotend" } },
			{ "name": "R1", "footprint": "0603", "at": [10, -8], "value": "4.7k", "model": "resistor" },
			{ "name": "J6", "footprint": "pinrow2", "at": [24, -8], "value": "thermistor 100k 3950", "model": ${thermistor} },
			{ "name": "Q2", "footprint": "sot23", "at": [10, 16], "value": "N-channel MOSFET", "pins": { "G": 1, "S": 2, "D": 3 }, "model": "mosfet" },
			{ "name": "J7", "footprint": "pinrow2", "at": [24, 16], "value": "part fan 12 V", "model": { "is": "motor", "volts": 12, "rpm": 5000, "stall": 0.15, "noLoad": 0.08, "seconds": 0.5, "cools": "hotend", "loss": 0.05 } },
			{ "name": "J8", "footprint": "pinrow2", "at": [-30, 14], "value": "serial", "pins": { "RX": 1, "TX": 2 } }
		],
		"nets": [
			{ "name": "VM", "pins": ["J1.VM", "J5.1", "J7.1"], "width": 2 },
			{ "name": "5V", "pins": ["J1.VCC", "U1.VCC", "R1.1"] },
			{ "name": "GND", "pins": ["J1.GND", "U1.GND", "Q1.S", "Q2.S", "J6.2"], "width": 2 },
			{ "name": "HEAT_GATE", "pins": ["U1.PB0", "Q1.G"] },
			{ "name": "HEAT", "pins": ["Q1.D", "J5.2"], "width": 2 },
			{ "name": "FAN_GATE", "pins": ["U1.PB1", "Q2.G"] },
			{ "name": "FAN", "pins": ["Q2.D", "J7.2"] },
			{ "name": "TEMP", "pins": ["U1.PC0", "R1.2", "J6.1"] },
			{ "name": "RX", "pins": ["U1.PD0", "J8.RX"] },
			{ "name": "TX", "pins": ["U1.PD1", "J8.TX"] }
		]
	}`;

	setup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-board-heat-'));
		const files: Record<string, string> = {
			'thermostat.hex': THERMOSTAT_FIRMWARE,
			'hotend.board.json': board(),
			// The thermistor off its body, reading the air, while the block was left hot.
			'loose.board.json': board('{ "is": "thermistor", "ohms": 100000, "beta": 3950 }', '{ "capacity": 2, "loss": 0.065, "most": 285, "start": 200 }')
		};
		for (const [name, text] of Object.entries(files)) {
			await fs.writeFile(join(folder, name), text);
		}
	});

	teardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	async function run(request: object): Promise<{ readonly exitCode: number; readonly report: IBaseHalfBoardRunReport; readonly text: string }> {
		const result = await runBaseHalfBoardCommand(JSON.stringify(request), folder);
		return { exitCode: result.exitCode, report: result.output as IBaseHalfBoardRunReport, text: JSON.stringify(result.output) };
	}

	/** The power of the heater, 3.6 ohms through the MOSFET's 0.05 ohms from 12 V, and the closed form of the block from 25 degrees. */
	const watts = (12 / 3.65) ** 2 * 3.6;
	const heated = (seconds: number) => 25 + watts / 0.065 * (1 - Math.exp(-seconds * 0.065 / 2));

	test('the firmware heats the hot end to 150 degrees and holds it there by its rule, on 21% of the time, and nothing is found', async () => {
		const { exitCode, report, text } = await run({ run: 'hotend.board.json', for: 12 });
		assert.strictEqual(exitCode, 0, text);
		const heat = report.heat!;
		const samples = heat.bodies['hotend'].samples;
		// Until the firmware first reads 151 degrees, at some 7.3 s, the block follows its closed form, from the moment the heater
		// first conducts, which is the time of its most current.
		const on = report.currents!.parts!['J5'].at!;
		assert.ok(on > 0 && on < 0.001, String(on));
		for (let index = 0; index <= 72; index++) {
			assert.ok(Math.abs(samples[index] - heated(Math.max(0, index / 10 - on))) <= 0.006, `${index}: ${samples[index]} against ${heated(index / 10 - on)}`);
		}
		// From then on it stays within the band of its rule, 149 to 151, by what the firmware reads.
		for (const sample of samples.slice(75)) {
			assert.ok(sample > 148.5 && sample < 151.5, String(sample));
		}
		assert.ok(heat.bodies['hotend'].most < 151.5, String(heat.bodies['hotend'].most));
		// Holding 150 degrees takes 0.065 W/K times 125 K, 8.1 W, a fifth of the 38.9 W: 7.3 s on, and some 21% of the rest.
		const share = heat.heaters!['J5'].on;
		assert.ok(share > 0.66 && share < 0.71, String(share));
		assert.strictEqual(heat.heaters!['J5'].joules, Number((watts * share * 12).toPrecision(3)));
		// The firmware says the temperature it reads every half second, within a step of its divider of the block's.
		const lines = report.serial[0].text.split('\r\n').filter(line => line.length > 0);
		assert.deepStrictEqual([lines.length, lines[0], lines[1]], [23, '35.0 on', '44.2 on']);
		lines.forEach((line, index) => {
			const said = Number(line.split(' ')[0]), sample = samples[(index + 1) * 5];
			assert.ok(Math.abs(said - sample) < 0.6, `${line} against ${sample}`);
		});
		assert.deepStrictEqual([report.currents!.parts!['J5'].watts, report.analog!['U1.PC0'].against, report.ok, report.findings], [38.9, 5, true, []]);
		// The same request gives the same report, byte for byte.
		assert.strictEqual((await run({ run: 'hotend.board.json', for: 12 })).text, text);
	});

	test('with its fan on, the hot end holds its temperature with its heater on more of the time', async () => {
		const still = (await run({ run: 'hotend.board.json', for: 12 })).report;
		const { exitCode, report, text } = await run({ run: 'hotend.board.json', for: 12, serial: [{ at: 0.01, text: 'F' }] });
		assert.strictEqual(exitCode, 0, text);
		// At its speed it adds its 0.05 W/K: holding 150 degrees takes 14.4 W, 37% of the heater's.
		assert.ok((report.actuators!['J7'] as { rpm: number }).rpm > 4900);
		assert.ok(report.heat!.heaters!['J5'].on > still.heat!.heaters!['J5'].on + 0.08, `${report.heat!.heaters!['J5'].on} against ${still.heat!.heaters!['J5'].on}`);
		for (const sample of report.heat!.bodies['hotend'].samples.slice(85)) {
			assert.ok(sample > 148.5 && sample < 151.5, String(sample));
		}
		assert.deepStrictEqual(report.findings, []);
	});

	test('a thermistor off its body reads the air: the firmware heats on, and the block is "too hot" past its most; on 24 V the heater is "over rating"', async () => {
		const loose = await run({ run: 'loose.board.json', for: 10 });
		assert.strictEqual(loose.exitCode, 1);
		// From 200 degrees toward 624 with a time constant of 30.8 s: past 285 after -30.8 ln(339 / 424) s.
		const at = -2 / 0.065 * Math.log((285 - 25 - watts / 0.065) / (200 - 25 - watts / 0.065));
		assert.deepStrictEqual(loose.report.findings.map(finding => [finding.kind, finding.where]), [['too hot', 'hotend']]);
		assert.ok(Math.abs(loose.report.findings[0].at - at) < 0.001, `${loose.report.findings[0].at} against ${at}`);
		assert.match(loose.report.findings[0].message, /^hotend is above 285 °C, the most it takes, from [0-9.]+ s: its heater J5 gives it 38\.9 W, which would hold it at 624 °C\. No thermistor reads it/);
		// What the firmware reads is the air.
		assert.ok(loose.report.serial[0].text.split('\r\n').filter(line => line.length > 0).every(line => line === '25.0 on'), loose.report.serial[0].text.slice(0, 80));
		assert.deepStrictEqual(loose.report.heat!.heaters!['J5'].on, 1);

		const doubled = await run({ run: 'hotend.board.json', for: 0.1, set: { supply: 24 } });
		assert.strictEqual(doubled.exitCode, 1);
		// Its 6.58 A also puts the MOSFET's junction at 25 + 6.58² × 0.05 × 62.5 = 160 °C, and needs 4.04 mm of the heater's nets of 2 mm (D191).
		assert.deepStrictEqual(doubled.report.findings.map(finding => [finding.kind, finding.where]), [['over rating', 'Q1'], ['over rating', 'J5'], ['over rating', 'J5.1'], ['over rating', 'J1.GND'], ['over rating', 'J5.2']]);
		assert.deepStrictEqual(doubled.report.findings[1].message, 'J5 turns 156 W into heat with 23.7 V across it, above its rating of 40 W, made for 40 W at 12 V. A heater made for the voltage it is given, or a lower supply, keeps it in its rating.');
		assert.match(doubled.report.findings[0].message, /^Q1 turns 2\.16 W into heat, its 0\.05 ohms at 6\.58 A, which puts its junction at 160 °C with 25 °C around it, above the 150 °C it takes/);
		// "every" is a whole number of milliseconds, and a board takes it.
		assert.deepStrictEqual((await run({ run: 'hotend.board.json', for: 0.5, every: 0.05 })).report.heat!.bodies['hotend'].samples.length, 11);
		assert.deepStrictEqual((await run({ run: 'hotend.board.json', for: 0.5, every: 0.0015 })).report, { ok: false, error: '"every" is the time between two samples of a body\'s temperature in the report, in seconds: a whole number of milliseconds, from 0.001 to the time of the run; without it the samples are 0.1 s apart, or further apart for a run of more than 20 s, 201 at most.' });
	});
});
