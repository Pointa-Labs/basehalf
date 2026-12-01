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
import { DS3231_PART, LM75A_PART, MCP9808_PART, PCF8563_PART, TMP102_PART } from '../common/basehalfBoardTestTimeParts.js';
import { CLOCK_FIRMWARE, TEMPS_FIRMWARE } from './basehalfBoardRegisterChipsFirmware.js';

/**
 * Registers as wide as their data sheets say and parts that keep time, run
 * with firmware the Arduino command line built with the core's own Wire
 * library (docs/specs/board-running.md, criteria 148 to 154, D213): an
 * MCP9808, an LM75A, and a TMP102 read in the air the request gives, the
 * MCP9808's identities checked; a DS3231 set by its firmware and read after a
 * run of 600 s with its 1 Hz counted by an interrupt, carried across a day, a
 * month, and a leap year's 29 February from the time the request gives, kept
 * on its coin cell while its board's supply is cut, and its alarm; and a
 * PCF8563 held by its STOP, counted by its CLKOUT, and its alarm.
 */
suite('BaseHalf boards: wide registers and parts that keep time, run with firmware the Arduino command line built (D213)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let folder: string;

	/** A row of pads for a part whose package the test does not hold against its part file. */
	const pads = (count: number) => ({ pads: Array.from({ length: count }, (_, index) => ({ pin: String(index + 1), at: [index * 1.27, 0], size: [0.6, 1.2] })) });
	/** The pins of the ATmega328P on its TQFP of 32 that these boards use. */
	const chipPins = { GND: 3, VCC: 4, PD2: 32, PD3: 1, PC0: 23, PC1: 24, PC2: 25, PC4: 27, PC5: 28, PD0: 30, PD1: 31 };
	/** A chip at 16 MHz on 5 V, a regulator of 3.3 V for the three sensors and their bus's pull-ups. */
	const temps = {
		board: 1, outline: { rect: [60, 44], round: 2 },
		parts: [
			{ name: 'J1', footprint: 'pinrow2', at: [-26, 0], rotate: 90, pins: { VCC: 1, GND: 2 }, model: { is: 'supply', volts: { VCC: 5, GND: 0 } } },
			{ name: 'U5', footprint: 'sot23_5', at: [-14, 14], value: '3.3 V regulator', pins: { VIN: 1, GND: 2, VOUT: 5 }, model: { is: 'regulator', volts: 3.3 } },
			{ name: 'U1', footprint: 'tqfp32', at: [-8, 0], value: 'ATmega328P', pins: chipPins, model: { is: 'atmega328p', clock: 16000000, firmware: 'temps.hex' } },
			{ name: 'TP1', footprint: 'pinrow2', at: [-12, -16], value: 'serial' },
			{ name: 'U2', footprint: 'msop8', at: [12, -12], pins: { SDA: 1, SCL: 2, Alert: 3, GND: 4, A2: 5, A1: 6, A0: 7, VCC: 8 }, model: { file: 'parts/MCP9808.part.json' } },
			{ name: 'U3', footprint: 'soic8', at: [12, 0], pins: { SDA: 1, SCL: 2, OS: 3, GND: 4, A2: 5, A1: 6, A0: 7, VCC: 8 }, model: { file: 'parts/LM75A.part.json' } },
			{ name: 'U4', footprint: pads(6), at: [12, 12], pins: { SCL: 1, GND: 2, ALERT: 3, ADD0: 4, VCC: 5, SDA: 6 }, model: { file: 'parts/TMP102.part.json' } },
			{ name: 'R1', footprint: '0603', at: [4, 14], value: '4k7', model: 'resistor' },
			{ name: 'R2', footprint: '0603', at: [8, 14], value: '4k7', model: 'resistor' }
		],
		nets: [
			{ name: '5V', pins: ['J1.VCC', 'U1.VCC', 'U5.VIN'] },
			{ name: '3V3', pins: ['U5.VOUT', 'U2.VCC', 'U3.VCC', 'U4.VCC', 'U4.ADD0', 'R1.1', 'R2.1'] },
			{ name: 'GND', pins: ['J1.GND', 'U5.GND', 'U1.GND', 'U2.GND', 'U2.A0', 'U2.A1', 'U2.A2', 'U3.GND', 'U3.A0', 'U3.A1', 'U3.A2', 'U4.GND'] },
			{ name: 'SDA', pins: ['U1.PC4', 'R1.2', 'U2.SDA', 'U3.SDA', 'U4.SDA'] },
			{ name: 'SCL', pins: ['U1.PC5', 'R2.2', 'U2.SCL', 'U3.SCL', 'U4.SCL'] },
			{ name: 'RX', pins: ['U1.PD0', 'TP1.1'] }, { name: 'TX', pins: ['U1.PD1', 'TP1.2'] }
		]
	};
	/**
	 * A chip at 1 MHz on 3.3 V behind a key closed at rest, its pins A0, A1, and
	 * A2 choosing what its firmware does; a DS3231 with a CR2032 of 225 mAh on its
	 * VBAT (or its VBAT on the ground), its INT/SQW on PD2; or a PCF8563 with its
	 * crystal's figures, its CLKOUT on PD2 and its INT on PD3: its CLKOUT on no
	 * net where its firmware leaves it at the 32.768 kHz of its reset, whose
	 * edges a pin of the chip would take one by one.
	 */
	const clock = (rtc: 'ds3231' | 'pcf8563', a0: boolean, a1: boolean, cell = true, clockOut = true) => {
		const high = (on: boolean, pin: string) => on ? [pin] : [];
		const a2 = rtc === 'pcf8563';
		return {
			board: 1, outline: { rect: [60, 44], round: 2 },
			parts: [
				{ name: 'J1', footprint: 'pinrow2', at: [-26, 0], rotate: 90, pins: { VCC: 1, GND: 2 }, model: { is: 'supply', volts: { VCC: 3.3, GND: 0 } } },
				{ name: 'SW1', footprint: 'pinrow2', at: [-26, 10], value: 'power', model: { is: 'button', normally: 'closed' } },
				{ name: 'BT1', footprint: 'pinrow2', at: [-26, 20], rotate: 90, value: 'CR2032', pins: { VBAT: 1, GND: 2 }, model: { is: 'supply', volts: { VBAT: 3, GND: 0 }, capacity: 225 } },
				{ name: 'U1', footprint: 'tqfp32', at: [-8, 0], value: 'ATmega328P', pins: chipPins, model: { is: 'atmega328p', clock: 1000000, firmware: 'clock.hex' } },
				{ name: 'TP1', footprint: 'pinrow2', at: [-12, -16], value: 'serial' },
				rtc === 'ds3231'
					? { name: 'U2', footprint: pads(16), at: [12, 0], pins: { '32kHz': 1, VCC: 2, INT: 3, RST: 4, GND: 13, VBAT: 14, SDA: 15, SCL: 16 }, model: { file: 'parts/DS3231.part.json' } }
					: { name: 'U2', footprint: 'soic8', at: [12, 0], pins: { OSCI: 1, OSCO: 2, INT: 3, GND: 4, SDA: 5, SCL: 6, CLKOUT: 7, VCC: 8 }, model: { file: 'parts/PCF8563.part.json', crystal: { hertz: 32768, ppm: 20 } } },
				{ name: 'R1', footprint: '0603', at: [4, 14], value: '4k7', model: 'resistor' },
				{ name: 'R2', footprint: '0603', at: [8, 14], value: '4k7', model: 'resistor' }
			],
			nets: [
				{ name: 'IN', pins: ['J1.VCC', 'SW1.1'] },
				{ name: '3V3', pins: ['SW1.2', 'U1.VCC', 'U2.VCC', 'R1.1', 'R2.1', ...high(a0, 'U1.PC0'), ...high(a1, 'U1.PC1'), ...high(a2, 'U1.PC2')] },
				{ name: 'GND', pins: ['J1.GND', 'BT1.GND', 'U1.GND', 'U2.GND', ...high(!a0, 'U1.PC0'), ...high(!a1, 'U1.PC1'), ...high(!a2, 'U1.PC2'), ...rtc === 'ds3231' && !cell ? ['U2.VBAT'] : []] },
				...rtc === 'ds3231' && cell ? [{ name: 'CELL', pins: ['BT1.VBAT', 'U2.VBAT'] }] : [],
				{ name: 'SDA', pins: ['U1.PC4', 'R1.2', 'U2.SDA'] },
				{ name: 'SCL', pins: ['U1.PC5', 'R2.2', 'U2.SCL'] },
				...rtc === 'ds3231' ? [{ name: 'INT', pins: ['U1.PD2', 'U2.INT'] }] : [...clockOut ? [{ name: 'CLK', pins: ['U1.PD2', 'U2.CLKOUT'] }] : [], { name: 'INT', pins: ['U1.PD3', 'U2.INT'] }],
				{ name: 'RX', pins: ['U1.PD0', 'TP1.1'] }, { name: 'TX', pins: ['U1.PD1', 'TP1.2'] }
			]
		};
	};

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-board-registers-'));
		await fs.mkdir(join(folder, 'parts'));
		for (const [name, text] of [['MCP9808', MCP9808_PART], ['LM75A', LM75A_PART], ['TMP102', TMP102_PART], ['DS3231', DS3231_PART], ['PCF8563', PCF8563_PART]]) {
			await fs.writeFile(join(folder, 'parts', `${name}.part.json`), text);
		}
		await fs.writeFile(join(folder, 'temps.hex'), TEMPS_FIRMWARE);
		await fs.writeFile(join(folder, 'clock.hex'), CLOCK_FIRMWARE);
		await fs.writeFile(join(folder, 'temps.board.json'), JSON.stringify(temps));
		for (const [name, board] of [
			['set', clock('ds3231', false, false)], ['read', clock('ds3231', true, false)], ['read-nocell', clock('ds3231', true, false, false)], ['alarm', clock('ds3231', false, true)],
			['pcf-set', clock('pcf8563', false, false)], ['pcf-alarm', clock('pcf8563', false, true, true, false)]
		] as const) {
			await fs.writeFile(join(folder, `clock-${name}.board.json`), JSON.stringify(board));
		}
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	const run = async (request: object) => {
		const result = await runBaseHalfBoardCommand(JSON.stringify(request), folder);
		const report = result.output as IBaseHalfBoardRunReport & { readonly error?: string };
		assert.strictEqual(report.error, undefined, report.error);
		return { exitCode: result.exitCode, report };
	};
	const lines = (report: IBaseHalfBoardRunReport) => report.serial[0].text.split(/\r?\n/).filter(line => line.length > 0);

	test('an MCP9808, an LM75A, and a TMP102 by their part files: the MCP9808\'s identities, the LM75A\'s byte between its words, and each one\'s temperature to its resolution from its first reading (criterion 148)', async () => {
		const { exitCode, report } = await run({ run: 'temps.board.json', for: 1, ambient: 23.5 });
		const said = lines(report);
		assert.deepStrictEqual(said.slice(0, 4), ['mcp9808 0054 0400 found', 'mcp9808 resolution 3', 'lm75a conf 0 tos 50 0 50 0', 'tmp102 conf 60A0']);
		// 23.5 degrees: 376 sixteenths, 188 eighths, 376 sixteenths; each 0 before its first reading, the TMP102's at 10 ms, the LM75A's at
		// 100 ms, the MCP9808's at 250 ms.
		const readings = said.slice(4).map(line => line.split(' ').slice(1).map(Number));
		assert.deepStrictEqual(readings.slice(0, 4), [[6, 0, 0, 0], [108, 0, 188, 376], [210, 0, 188, 376], [312, 376, 188, 376]]);
		assert.ok(readings.slice(3).every(([, mcp, lm, tmp]) => mcp === 376 && lm === 188 && tmp === 376), said.join('\n'));
		assert.deepStrictEqual([exitCode, report.findings, report.devices!['U2'].senses!['temperature'].readings, report.devices!['U3'].senses!['temperature'].readings], [0, [], 4, 10]);
		// In air that warms by 2 degrees a second, each reads what the air was at its own last reading: at its own rate.
		const warming = await run({ run: 'temps.board.json', for: 2, ambient: '20 + 2 * t' });
		for (const [ms, mcp, lm, tmp] of lines(warming.report).slice(4).map(line => line.split(' ').slice(1).map(Number)).filter(([ms]) => ms > 300)) {
			const air = (at: number) => 20 + 2 * at;
			const at = ms / 1000;
			assert.ok(mcp <= Math.round(air(at) * 16) && mcp >= Math.round(air(at - 0.25 - 0.01) * 16), `${ms} ms: ${mcp}`);
			assert.ok(lm <= Math.round(air(at) * 8) && lm >= Math.round(air(at - 0.1 - 0.01) * 8), `${ms} ms: ${lm}`);
			assert.ok(tmp <= Math.round(air(at) * 16) && tmp >= Math.round(air(at - 0.25 - 0.01) * 16), `${ms} ms: ${tmp}`);
		}
	});

	test('a DS3231 that its firmware sets reads 599 s more at 599.9 s of a run of 600 s, its 1 Hz counted by an interrupt each second to the microsecond, and its 2 ppm said as a spread (criterion 150)', async () => {
		const { exitCode, report } = await run({ run: 'clock-set.board.json', for: 600 });
		const said = lines(report);
		assert.strictEqual(said[0], 'set 2024-06-01 12:00:00 6');
		const ticks = said.filter(line => line.startsWith('tick ')).map(line => line.split(' '));
		assert.deepStrictEqual(ticks.map(each => [each[1], `${each[3]} ${each[4]}`]), [['100', '2024-06-01 12:01:40'], ['200', '2024-06-01 12:03:20'], ['300', '2024-06-01 12:05:00'], ['400', '2024-06-01 12:06:40'], ['500', '2024-06-01 12:08:20']]);
		// Each hundred falls 100 s apart by micros(), whose step at 1 MHz is 64 us.
		for (let index = 1; index < ticks.length; index++) {
			assert.ok(Math.abs(Number(ticks[index][2]) - Number(ticks[index - 1][2]) - 100e6) <= 64, ticks.join('\n'));
		}
		// A run is 600 s at most, and the firmware's write of the seconds at 7 ms puts its 600th second at 600.007 s. At 599.9 s
		// by millis(): 12:09:59, 599 falls, the first to the last 598 s apart to the microsecond; its 2 ppm would be 1.2 ms over
		// the run.
		assert.strictEqual(said.at(-1), 'end 2024-06-01 12:09:59 6 599 598000000');
		const clockOf = report.devices!['U2'].clock!;
		assert.deepStrictEqual([clockOf.hertz, clockOf.ppm, clockOf.spread, clockOf.end, clockOf.steps], [32768, 2, '±1.2 ms over the run\'s 600 s', '2024-06-01T12:09:59', 599]);
		assert.deepStrictEqual([exitCode, report.findings], [0, []]);
	});

	test('a DS3231 given its time by the request carries across a day, a month, a year, a century, and a leap year\'s 29 February (criterion 151)', async () => {
		const read = async (time: string) => lines((await run({ run: 'clock-read.board.json', for: 11, time: { U2: time } })).report);
		assert.deepStrictEqual(await read('2024-02-28T23:59:50'), ['start 0 2024-02-28 23:59:50 3', 'time 2024-02-29 00:00:00 4']);
		assert.deepStrictEqual(await read('2023-02-28T23:59:55'), ['start 0 2023-02-28 23:59:55 2', 'time 2023-03-01 00:00:05 3']);
		assert.deepStrictEqual(await read('2024-12-31T23:59:55'), ['start 0 2024-12-31 23:59:55 2', 'time 2025-01-01 00:00:05 3']);
		assert.deepStrictEqual(await read('2099-12-31T23:59:55'), ['start 0 2099-12-31 23:59:55 4', 'time 2100-01-01 00:00:05 5']);
	});

	test('a DS3231 keeps the time on its coin cell while its board\'s supply is cut, and without a cell is a new part after it (criterion 152)', async () => {
		const cut = [{ part: 'SW1', at: 25, for: 60 }];
		const { report } = await run({ run: 'clock-read.board.json', for: 100, time: { U2: '2024-02-28T12:00:00' }, press: cut });
		assert.deepStrictEqual(lines(report), ['start 0 2024-02-28 12:00:00 3', 'time 2024-02-28 12:00:10 3', 'time 2024-02-28 12:00:20 3', 'start 0 2024-02-28 12:01:25 3', 'time 2024-02-28 12:01:35 3']);
		assert.deepStrictEqual([report.chip!.powered, report.devices!['U2'].clock!.battery, report.devices!['U2'].clock!.end], [[[0, 25.000001], [85, 100]], [[25.000001, 85]], '2024-02-28T12:01:40']);
		// The cell gives 0.8 uA for the 60 s of 100: 0.48 uA on average, 469,000 hours of its 225 mAh.
		assert.deepStrictEqual(report.currents!.supplies!['BT1'], { amps: 8e-7, at: 25.000001, average: 4.8e-7, hours: 469000 });
		const alone = (await run({ run: 'clock-read-nocell.board.json', for: 100, time: { U2: '2024-02-28T12:00:00' }, press: cut })).report;
		assert.deepStrictEqual(lines(alone).slice(3), ['start 1 2000-01-01 00:00:00 1', 'time 2000-01-01 00:00:10 1']);
	});

	test('the DS3231\'s alarm at the seconds 30 pulls INT/SQW low, which an interrupt takes, and the firmware\'s write of 0 to A1F lets it go (criterion 153)', async () => {
		const { report } = await run({ run: 'clock-alarm.board.json', for: 105, time: { U2: '2024-02-28T23:59:50' }, watch: ['INT'] });
		assert.deepStrictEqual(lines(report), ['alarm set', 'alarm 2024-02-29 00:00:30 4', 'alarm 2024-02-29 00:01:30 4']);
		const changes = report.watched!['INT'].at;
		assert.deepStrictEqual([changes[2][0], changes[2][1], changes[3][1], changes[4][0], changes[4][1]], [40, 'low', 'high', 100, 'low']);
		assert.ok(changes[3][0] > 40 && changes[3][0] < 40.05, String(changes));
		assert.deepStrictEqual(report.devices!['U2'].clock!.alarms, [{ flag: 'A1F', at: 40 }, { flag: 'A1F', at: 100 }]);
	});

	test('a PCF8563 its firmware sets while STOP holds it counts from 0.507813 s after STOP is let go, its CLKOUT at 1 Hz counted by an interrupt, and its alarm of a minute (criterion 154)', async () => {
		const { report } = await run({ run: 'clock-pcf-set.board.json', for: 105 });
		const said = lines(report);
		assert.deepStrictEqual([said[0], said[1].split(' ').slice(0, 2).concat(said[1].split(' ').slice(3)).join(' ')], ['set 2024-06-01 12:00:00 6', 'tick 100 2024-06-01 12:01:40 6']);
		assert.deepStrictEqual([report.devices!['U2'].clock!.steps, report.devices!['U2'].clock!.end, report.findings], [105, '2024-06-01T12:01:45', []]);
		// STOP let go by the firmware's last write of its setting; its first step 0.507813 s after, and not before.
		const released = report.devices!['U2'].written.find(write => write.register === 0 && write.bytes[0] === 0)!.at;
		const stepsBy = async (seconds: number) => (await run({ run: 'clock-pcf-set.board.json', for: seconds })).report.devices!['U2'].clock!.steps;
		assert.deepStrictEqual([await stepsBy(released + 0.507813 - 0.0001), await stepsBy(released + 0.507813 + 0.0001)], [0, 1]);
		// Its alarm at the minute 01 from 23:59:50: its seventieth step, 69.507813 s after the run's start.
		const alarm = await run({ run: 'clock-pcf-alarm.board.json', for: 75, time: { U2: '2024-02-28T23:59:50' } });
		assert.deepStrictEqual(lines(alarm.report), ['alarm set', 'alarm 2024-02-29 00:01:00 4']);
		assert.deepStrictEqual(alarm.report.devices!['U2'].clock!.alarms, [{ flag: 'AF', at: 69.507813 }]);
	});

	test('the same request with a part that keeps time gives the same report twice, byte for byte (criterion 157)', async () => {
		const request = { run: 'clock-alarm.board.json', for: 45, time: { U2: '2024-02-28T23:59:50' }, watch: ['INT'] };
		const one = await run(request), two = await run(request);
		assert.strictEqual(JSON.stringify(two.report), JSON.stringify(one.report));
	});
});
