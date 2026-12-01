/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfBoardPinState } from '../../common/basehalfBoardCircuit.js';
import { baseHalfBoardCircuitOf } from '../../common/basehalfBoardCircuitOf.js';
import { IBaseHalfBoardFootprint, IBaseHalfBoardFootprintPad } from '../../common/basehalfBoardFormat.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { BaseHalfBoardChipMaker, IBaseHalfBoardChip, IBaseHalfBoardChipEvents, IBaseHalfBoardPress, IBaseHalfBoardRunReport, runBaseHalfBoard } from '../../common/basehalfBoardRun.js';
import { readBaseHalfBoardRunTimes } from '../../common/basehalfBoardRunSense.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';
import { DS3231_PART, PCF8563_PART } from './basehalfBoardTestTimeParts.js';

/**
 * A part that keeps time (docs/specs/board-running.md, "A part that keeps
 * time", criteria 150 to 155 and 157, D213), with a microcontroller played by
 * a script on its own supply: the DS3231's and the PCF8563's part files, two
 * layouts of registers in one form; their counts carried as a calendar
 * carries from the time a request gives, a 12-hour form, a write that sets
 * the time and restarts the divider, a hold, a battery that keeps the count
 * while the supply is cut, its square wave and its alarms on its pins, and
 * each wrong thing of the form at its place.
 */
suite('BaseHalf boards: a part that keeps time (D213)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const footprints = (name: string): IBaseHalfBoardFootprint | string => {
		// A row of pads for a chip by its package's name, as its part file's package is held against it, or by the number a name ends in.
		const count = ({ msop8: 8, soic8: 8, sot563: 6 } as Record<string, number>)[name] ?? /^chip(\d+)$/.exec(name)?.[1];
		if (count === undefined) {
			return testFootprints(name);
		}
		const pads: IBaseHalfBoardFootprintPad[] = Array.from({ length: Number(count) }, (_, index) => ({ pin: String(index + 1), at: [index * 1.27, 0], size: [0.6, 1.2], round: 0, rotate: 0, drill: undefined, corners: undefined }));
		return { pads, holes: [], lines: [], body: undefined, overEdge: false };
	};
	const texts = new Map<string, string | undefined>([['parts/DS3231.part.json', DS3231_PART], ['parts/PCF8563.part.json', PCF8563_PART]]);
	const read = (text: string) => readBaseHalfBoard(text, footprints, { path: 'board.board.json', texts });
	const errors = (text: string) => read(text).errors?.map(error => `${error.path}: ${error.message}`) ?? [];

	/**
	 * A chip played by a script on a supply of 3.3 V, with pull-ups on its I2C
	 * lines and on INT, which its PD2 reads; the part that keeps time on a rail
	 * of its own that a key closed at rest cuts while it is pressed, and with
	 * its backup on a coin cell of 3 V and 225 mAh, or with its VBAT on the
	 * ground.
	 */
	const board = (rtc: string, cell = true) => `{
		"board": 1,
		"outline": { "rect": [80, 60] },
		"parts": [
			{ "name": "J1", "footprint": "pinrow2", "at": [-35, 0], "pins": { "VCC": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VCC": 3.3, "GND": 0 } } },
			{ "name": "BT1", "footprint": "pinrow2", "at": [-35, 20], "pins": { "VBAT": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VBAT": 3, "GND": 0 }, "capacity": 225 } },
			{ "name": "SW1", "footprint": "pinrow2", "at": [-25, 0], "model": { "is": "button", "normally": "closed" } },
			{ "name": "U1", "footprint": "chip14", "at": [0, 25], "pins": { "VCC": 1, "GND": 2, "PC4": 3, "PC5": 4, "PD2": 5 }, "model": { "is": "atmega328p", "clock": 1000000 } },
			{ "name": "R1", "footprint": "0603", "at": [20, 25], "value": "4k7", "model": "resistor" },
			{ "name": "R2", "footprint": "0603", "at": [24, 25], "value": "4k7", "model": "resistor" },
			{ "name": "R3", "footprint": "0603", "at": [28, 25], "value": "10k", "model": "resistor" },
			${rtc}
		],
		"nets": [
			{ "name": "3V3", "pins": ["J1.VCC", "U1.VCC", "R1.1", "R2.1", "R3.1", "SW1.1"] },
			{ "name": "RTC", "pins": ["SW1.2", "U2.VCC"] },
			{ "name": "GND", "pins": ["J1.GND", "BT1.GND", "U1.GND", "U2.GND"${cell ? '' : ', "U2.VBAT"'}] },
			${cell ? '{ "name": "CELL", "pins": ["BT1.VBAT", "U2.VBAT"] },' : ''}
			{ "name": "SDA", "pins": ["U1.PC4", "R1.2", "U2.SDA"] },
			{ "name": "SCL", "pins": ["U1.PC5", "R2.2", "U2.SCL"] },
			{ "name": "INT", "pins": ["U1.PD2", "R3.2", "U2.INT"] }
		]
	}`;
	const ds3231 = (more = '') => board(`{ "name": "U2", "footprint": "chip16", "at": [0, 0], "pins": { "32kHz": 1, "VCC": 2, "INT": 3, "RST": 4, "GND": 13, "VBAT": 14, "SDA": 15, "SCL": 16 }, "model": { "file": "parts/DS3231.part.json"${more} } }`);
	const ds3231Alone = (more = '') => board(`{ "name": "U2", "footprint": "chip16", "at": [0, 0], "pins": { "32kHz": 1, "VCC": 2, "INT": 3, "RST": 4, "GND": 13, "VBAT": 14, "SDA": 15, "SCL": 16 }, "model": { "file": "parts/DS3231.part.json"${more} } }`, false);
	/** A PCF8563 on the same chip's bus, its crystal's figures given by its board, its CLKOUT on PD2 with its pull-up, and its INT on a test point. */
	const pcf8563 = `{
		"board": 1,
		"outline": { "rect": [80, 60] },
		"parts": [
			{ "name": "J1", "footprint": "pinrow2", "at": [-35, 0], "pins": { "VCC": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VCC": 3.3, "GND": 0 } } },
			{ "name": "U1", "footprint": "chip14", "at": [0, 25], "pins": { "VCC": 1, "GND": 2, "PC4": 3, "PC5": 4, "PD2": 5 }, "model": { "is": "atmega328p", "clock": 1000000 } },
			{ "name": "R1", "footprint": "0603", "at": [20, 25], "value": "4k7", "model": "resistor" },
			{ "name": "R2", "footprint": "0603", "at": [24, 25], "value": "4k7", "model": "resistor" },
			{ "name": "R3", "footprint": "0603", "at": [28, 25], "value": "10k", "model": "resistor" },
			{ "name": "TP1", "footprint": "pinrow2", "at": [28, 0], "value": "INT" },
			{ "name": "U2", "footprint": "soic8", "at": [0, 0], "pins": { "OSCI": 1, "OSCO": 2, "INT": 3, "GND": 4, "SDA": 5, "SCL": 6, "CLKOUT": 7, "VCC": 8 },
				"model": { "file": "parts/PCF8563.part.json", "crystal": { "hertz": 32768, "ppm": 20 } } }
		],
		"nets": [
			{ "name": "3V3", "pins": ["J1.VCC", "U1.VCC", "R1.1", "R2.1", "R3.1", "U2.VCC"] },
			{ "name": "GND", "pins": ["J1.GND", "U1.GND", "U2.GND"] },
			{ "name": "SDA", "pins": ["U1.PC4", "R1.2", "U2.SDA"] },
			{ "name": "SCL", "pins": ["U1.PC5", "R2.2", "U2.SCL"] },
			{ "name": "CLK", "pins": ["U1.PD2", "R3.2", "U2.CLKOUT"] },
			{ "name": "INT", "pins": ["U2.INT", "TP1.1"] }
		]
	}`;

	interface IStep {
		readonly at: number;
		readonly does?: (events: IBaseHalfBoardChipEvents) => void;
	}
	function scripted(script: readonly IStep[]): BaseHalfBoardChipMaker {
		return (_kind, _clock, _firmware, events): IBaseHalfBoardChip => {
			const states = new Map<string, BaseHalfBoardPinState>([['PC4', 'input'], ['PC5', 'input'], ['PD2', 'input']]);
			let next = 0;
			const played: IBaseHalfBoardChip & { cycles: number } = {
				cycles: 0,
				pins: [...states.keys()],
				pin: name => states.get(name) ?? 'input',
				setInput: () => { },
				run: until => {
					while (next < script.length && script[next].at <= until) {
						const step = script[next++];
						played.cycles = step.at;
						step.does?.(events);
					}
					played.cycles = until;
				}
			};
			return played;
		};
	}
	const at = (seconds: number) => Math.round(seconds * 1e6);
	const run = (text: string, script: readonly IStep[], seconds: number, more: { readonly time?: unknown; readonly presses?: readonly IBaseHalfBoardPress[]; readonly watch?: readonly string[] } = {}): IBaseHalfBoardRunReport => {
		const reading = read(text);
		assert.deepStrictEqual(reading.errors, undefined);
		const times = more.time === undefined ? undefined : readBaseHalfBoardRunTimes(more.time, reading.board!.parts);
		assert.strictEqual(times?.problem, undefined);
		return runBaseHalfBoard(baseHalfBoardCircuitOf(reading.board!), new Uint8Array(4), scripted(script), { for: seconds, presses: more.presses ?? [] }, { ...times?.times ? { times: times.times } : {}, ...more.watch ? { watch: more.watch } : {} });
	};
	const write = (events: IBaseHalfBoardChipEvents, address: number, bytes: readonly number[]): void => {
		events.i2cStart(100000);
		events.i2cAddress(address, false);
		bytes.forEach(byte => events.i2cWrite(byte));
		events.i2cStop();
	};
	const readBytes = (events: IBaseHalfBoardChipEvents, address: number, register: number, count: number): number[] => {
		events.i2cStart(100000);
		events.i2cAddress(address, false);
		events.i2cWrite(register);
		events.i2cStart(100000);
		events.i2cAddress(address, true);
		const bytes = Array.from({ length: count }, (_, index) => events.i2cRead(index < count - 1));
		events.i2cStop();
		return bytes;
	};
	/** The DS3231's seven registers of its count, read at a time. */
	const clockAt = (heard: number[][], time: number, address = 0x68, register = 0x00): IStep => ({ at: at(time), does: events => heard.push(readBytes(events, address, register, 7)) });

	test('the DS3231 by its part file holds the time the request gives and carries as a calendar does, leap years included (criterion 151)', () => {
		const carried = (time: string, seconds: number) => {
			const heard: number[][] = [];
			const report = run(ds3231(), [clockAt(heard, seconds + 0.5)], seconds + 1, { time: { U2: time } });
			return { registers: heard[0], clock: report.devices!['U2'].clock! };
		};
		// A Wednesday 10 s before midnight, February of a leap year: the 29th, a Thursday.
		const leap = carried('2024-02-28T23:59:50', 10);
		assert.deepStrictEqual(leap.registers, [0x00, 0x00, 0x00, 4, 0x29, 0x02, 0x24]);
		assert.deepStrictEqual([leap.clock.start, leap.clock.end, leap.clock.steps, leap.clock.hertz, leap.clock.ppm, leap.clock.spread], ['2024-02-28T23:59:50', '2024-02-29T00:00:01', 11, 32768, 2, '±22 µs over the run\'s 11 s']);
		assert.deepStrictEqual(carried('2023-02-28T23:59:55', 5).registers, [0x00, 0x00, 0x00, 3, 0x01, 0x03, 0x23]);
		assert.deepStrictEqual(carried('2024-04-30T23:59:58', 2).registers, [0x00, 0x00, 0x00, 3, 0x01, 0x05, 0x24]);
		assert.deepStrictEqual(carried('2024-12-31T23:59:59', 1).registers, [0x00, 0x00, 0x00, 3, 0x01, 0x01, 0x25]);
		// From 99 to 00 the century bit turns: the month reads 0x81, and the Thursday is a Friday.
		assert.deepStrictEqual(carried('2099-12-31T23:59:59', 1).registers, [0x00, 0x00, 0x00, 5, 0x01, 0x81, 0x00]);
		// A new part, without a time: 01/01/00 01 00:00:00 with OSF set, counting from its first power.
		const heard: number[][] = [];
		const report = run(ds3231(), [clockAt(heard, 2.5), { at: at(2.6), does: events => heard.push(readBytes(events, 0x68, 0x0f, 1)) }], 3);
		assert.deepStrictEqual(heard, [[0x02, 0x00, 0x00, 1, 0x01, 0x01, 0x00], [0x88]]);
		assert.deepStrictEqual([report.devices!['U2'].clock!.start, report.devices!['U2'].clock!.end], ['2000-01-01T00:00:00', '2000-01-01T00:00:03']);
		// The model's time, beside its file, does as the request's.
		const own: number[][] = [];
		run(ds3231(', "time": "2024-02-28T23:59:50"'), [clockAt(own, 10.5)], 11);
		assert.deepStrictEqual(own[0], leap.registers);
	});

	test('a write of its seconds restarts its divider, its 12-hour form carries at noon and at midnight, and a read gives the count as it was at its start (criterion 151)', () => {
		const heard: number[][] = [];
		run(ds3231(), [
			// 11:59:59 PM in its 12-hour form, written at 0.3 s: its first step is 1 s after, at 1.3 s.
			{ at: at(0.3), does: events => write(events, 0x68, [0x00, 0x59, 0x59, 0x40 | 0x20 | 0x11, 3, 0x28, 0x02, 0x24]) },
			clockAt(heard, 1.29), clockAt(heard, 1.31),
			// 11:59:59 AM at 2 s: 12:00:00 PM at 3 s, the same date.
			{ at: at(2), does: events => write(events, 0x68, [0x00, 0x59, 0x59, 0x40 | 0x11]) },
			clockAt(heard, 3.01)
		], 3.5, { time: { U2: '2024-02-28T10:00:00' } });
		assert.deepStrictEqual(heard, [
			[0x59, 0x59, 0x71, 3, 0x28, 0x02, 0x24],
			[0x00, 0x00, 0x52, 4, 0x29, 0x02, 0x24],
			[0x00, 0x00, 0x72, 4, 0x29, 0x02, 0x24]
		]);
	});

	test('on its coin cell it keeps counting while its supply is cut, answers its bus, and draws its battery\'s current; without a cell it is a new part after; with EOSC it stops (criterion 152)', () => {
		const cut: IBaseHalfBoardPress[] = [{ part: 'SW1', at: 5, for: 10 }];
		const heard: number[][] = [];
		const report = run(ds3231(), [clockAt(heard, 10.5), clockAt(heard, 20.5)], 21, { time: { U2: '2024-02-28T12:00:00' }, presses: cut });
		assert.deepStrictEqual(heard, [[0x10, 0x00, 0x12, 3, 0x28, 0x02, 0x24], [0x20, 0x00, 0x12, 3, 0x28, 0x02, 0x24]]);
		assert.deepStrictEqual([report.devices!['U2'].clock!.battery, report.devices!['U2'].clock!.steps, report.findings], [[[5, 15]], 21, []]);
		// The cell gave 0.8 uA for 10 s of 21, and nothing else: its hours are its 225 mAh over that average.
		const cell = report.currents!.supplies!['BT1'];
		assert.deepStrictEqual([cell.amps, cell.average, cell.hours], [0.8e-6, Number((0.8e-6 * 10 / 21).toPrecision(3)), Number((225 / (0.8e-3 * 10 / 21)).toPrecision(3))]);
		// With its VBAT on the ground it loses all when its supply is cut, and is a new part when it comes back.
		const lost: number[][] = [];
		const alone = run(ds3231Alone(), [clockAt(lost, 16.5), { at: at(16.6), does: events => lost.push(readBytes(events, 0x68, 0x0f, 1)) }], 17, { time: { U2: '2024-02-28T12:00:00' }, presses: cut });
		assert.deepStrictEqual(lost, [[0x01, 0x00, 0x00, 1, 0x01, 0x01, 0x00], [0x88]]);
		assert.deepStrictEqual(alone.devices!['U2'].clock!.end, '2000-01-01T00:00:02');
		// With EOSC set its oscillator stops on its battery, and OSF is set: the 10 s on the cell are not counted.
		const stopped: number[][] = [];
		const eosc = run(ds3231(), [
			{ at: at(1), does: events => write(events, 0x68, [0x0e, 0x80 | 0x1c]) },
			clockAt(stopped, 20.5), { at: at(20.6), does: events => stopped.push(readBytes(events, 0x68, 0x0f, 1)) }
		], 21, { time: { U2: '2024-02-28T12:00:00' }, presses: cut });
		assert.deepStrictEqual(stopped, [[0x10, 0x00, 0x12, 3, 0x28, 0x02, 0x24], [0x88]]);
		assert.deepStrictEqual(eosc.devices!['U2'].clock!.stopped, [[5, 15]]);
	});

	test('its 1 Hz falls at each step and rises half a second before, and its alarms pull INT low at their steps, cleared by a write of 0 (criterion 153)', () => {
		// The square wave of 1 Hz, from its divider's restart by the write of its seconds at 0.5 s.
		const wave = run(ds3231(), [
			{ at: at(0.5), does: events => write(events, 0x68, [0x0e, 0x00]) },
			{ at: at(0.5), does: events => write(events, 0x68, [0x00, 0x00]) }
		], 4, { watch: ['INT'], time: { U2: '2024-02-28T12:00:00' } });
		const changes = wave.watched!['INT'].at;
		assert.deepStrictEqual(changes.slice(0, 7), [[0, 'high'], [0.5, 'low'], [1, 'high'], [1.5, 'low'], [2, 'high'], [2.5, 'low'], [3, 'high']]);
		assert.deepStrictEqual([wave.nets['INT'].rises, wave.nets['INT'].frequency], [4, 1]);
		// Alarm 1 at the seconds 30, alarm 2 at each :00: INT low from 00:00:30, let go at the write of 0 to A1F, which a write of 1 keeps 0.
		const flags: number[][] = [];
		const alarms = run(ds3231(), [
			{ at: at(0.1), does: events => write(events, 0x68, [0x07, 0x30, 0x80, 0x80, 0x80, 0x80, 0x80, 0x80, 0x05]) },
			{ at: at(45), does: events => write(events, 0x68, [0x0f, 0x08]) },
			{ at: at(46), does: events => write(events, 0x68, [0x0f, 0x09]) },
			{ at: at(46.5), does: events => flags.push(readBytes(events, 0x68, 0x0f, 1)) }
		], 75, { watch: ['INT'], time: { U2: '2024-02-28T23:59:50' } });
		assert.deepStrictEqual(alarms.watched!['INT'].at, [[0, 'high'], [40, 'low'], [45, 'high']]);
		// A2F set at 00:00:00, its interrupt not enabled, and both flags cleared by the write at 45 s, which a 1 does not set again;
		// A2F set again at 00:01:00.
		assert.deepStrictEqual([flags, alarms.devices!['U2'].clock!.alarms], [[[0x08]], [{ flag: 'A2F', at: 10 }, { flag: 'A1F', at: 40 }, { flag: 'A2F', at: 70 }]]);
		assert.deepStrictEqual(alarms.findings, []);
	});

	test('a PCF8563 by its part file: VL at a new part, STOP holds its divider and its first step is 0.507813 s after, its weekday 6 to 0, its century, its CLKOUT rising at each step, and an alarm at the start of a match (criterion 154)', () => {
		const heard: number[][] = [];
		const report = run(pcf8563, [
			// Its CLKOUT gives 32.768 kHz from its reset: 1 Hz from the start.
			{ at: 0, does: events => write(events, 0x51, [0x0d, 0x83]) },
			{ at: at(0.05), does: events => heard.push(readBytes(events, 0x51, 0x02, 1)) },
			// STOP, the time 23:59:58 of Saturday 31 December 2099, its CLKOUT at 1 Hz, its alarm at minute 01 with AIE; then STOP let go.
			{ at: at(0.1), does: events => write(events, 0x51, [0x00, 0x20]) },
			{ at: at(0.1), does: events => write(events, 0x51, [0x02, 0x58, 0x59, 0x23, 0x31, 0x06, 0x12, 0x99, 0x01, 0x80, 0x80, 0x80, 0x83]) },
			{ at: at(0.1), does: events => write(events, 0x51, [0x01, 0x02]) },
			{ at: at(0.2), does: events => write(events, 0x51, [0x00, 0x00]) },
			{ at: at(0.7), does: events => heard.push(readBytes(events, 0x51, 0x02, 7)) },
			{ at: at(0.71), does: events => heard.push(readBytes(events, 0x51, 0x02, 7)) },
			{ at: at(2.75), does: events => heard.push(readBytes(events, 0x51, 0x02, 7)) },
			// AF set at 00:01:00, the 62nd step, at 61.707813 s; cleared at 70 s, it is not set again in that minute.
			{ at: at(70), does: events => write(events, 0x51, [0x01, 0x02]) },
			{ at: at(80), does: events => heard.push(readBytes(events, 0x51, 0x01, 1)) }
		], 90, { watch: ['CLK', 'INT'] });
		assert.deepStrictEqual(heard, [
			[0x80],
			[0x58, 0x59, 0x23, 0x31, 0x06, 0x12, 0x99],
			[0x59, 0x59, 0x23, 0x31, 0x06, 0x12, 0x99],
			[0x01, 0x00, 0x00, 0x01, 0x00, 0x81, 0x00],
			[0x02]
		]);
		// Its first step at 0.2 + 0.507813 s, and its CLKOUT of 1 Hz, let go while STOP holds it, rising there and at each step after.
		const clk = report.watched!['CLK'].at.filter(([time]) => time >= 0.1);
		assert.deepStrictEqual(clk.slice(0, 5), [[0.1, 'high'], [0.207813, 'low'], [0.707813, 'high'], [1.207813, 'low'], [1.707813, 'high']]);
		assert.deepStrictEqual(report.devices!['U2'].clock!.alarms, [{ flag: 'AF', at: 61.707813 }]);
		assert.deepStrictEqual(report.watched!['INT'].at, [[0, 'none'], [61.707813, 'low'], [70, 'none']]);
		assert.deepStrictEqual([report.devices!['U2'].clock!.ppm, report.devices!['U2'].notRun], [20, undefined]);
	});

	test('each wrong thing of a part that keeps time is an error at its place, and a time is refused in words (criterion 155)', () => {
		const model = (text: string) => errors(board(`{ "name": "U2", "footprint": "chip16", "at": [0, 0], "pins": { "VCC": 2, "INT": 3, "GND": 13, "VBAT": 14, "SDA": 15, "SCL": 16 }, "model": ${text} }`));
		const has = (text: string, path: string, words: RegExp) => {
			const found = model(text);
			assert.ok(found.some(error => error.startsWith(`${path}: `) && words.test(error)), `${text}\n${JSON.stringify(found, undefined, 1)}`);
		};
		const registers = '"registers": { "0": { "name": "S" }, "1": { "name": "M" }, "2": { "name": "H", "fields": { "H12": 6, "HOUR": [5, 0] } }, "3": { "name": "D" }, "4": { "name": "N", "fields": { "F": 0, "W": [3, 1] } }, "5": { "name": "Y" }, "6": { "name": "C", "fields": { "AF": 0 } } }';
		const counts = '"second": "S", "minute": "M", "hour": "HOUR", "date": "D", "month": "N", "year": "Y"';
		const part = (more: string) => `{ "is": "i2c", "address": 104, ${registers}, ${more} }`;
		has(part(`"counts": { "second": "S", "minute": "M", "hour": "HOUR", "date": "D", "month": "N" }`), 'parts[7].model.counts', /"year"/);
		has(part(`"counts": { ${counts.replace('"S"', '"NOPE"')} }`), 'parts[7].model.counts.second', /"NOPE"|names the field/);
		has(part(`"counts": { ${counts.replace('"month": "N"', '"month": "W"')} }`), 'parts[7].model.counts.month', /3 bits.*5 at least/);
		has(part(`"counts": { ${counts}, "weekday": "D", "weekdays": [1, 6] }`), 'parts[7].model.counts.weekdays', /seven days apart/);
		has(part(`"counts": { ${counts}, "twelve": "HOUR" }`), 'parts[7].model.counts.twelve', /a field of one bit/);
		has(part(`"counts": { ${counts}, "first": 0 }`), 'parts[7].model.counts.first', /larger than 0/);
		has(part(`"counts": { ${counts}, "restarts": "Q" }`), 'parts[7].model.counts.restarts', /register/);
		has(part(`"counts": { ${counts}, "oscillator": "1 - battery" }`), 'parts[7].model.counts.oscillator', /"battery"/);
		has(part(`"counts": { ${counts} }, "crystal": { "ppm": [[2, 40, 0]] }`), 'parts[7].model.crystal.ppm[0]', /lower temperature to its higher/);
		has(part(`"counts": { ${counts} }, "battery": { "pin": "VB", "amps": 0.000001 }`), 'parts[7].model', /"VB"/);
		has(part(`"counts": { ${counts} }, "outputs": { "INT": { "on": "1" } }`), 'parts[7].model.outputs.INT', /"wave".*"low"/);
		has(part(`"counts": { ${counts} }, "outputs": { "INT": { "wave": 1, "steps": "up" } }`), 'parts[7].model.outputs.INT.steps', /"fall".*"rise"/);
		has(part(`"counts": { ${counts} }, "alarms": { "Q": { "second": { "is": 0 } } }`), 'parts[7].model.alarms.Q', /field of one bit/);
		has(part(`"counts": { ${counts} }, "alarms": { "AF": { "weekday": { "is": 1 } } }`), 'parts[7].model.alarms.AF.weekday', /does not count/);
		has(part(`"counts": { ${counts} }, "alarms": { "AF": { "sets": "once" } }`), 'parts[7].model.alarms.AF.sets', /"every".*"start"/);
		has(part(`"counts": { ${counts} }, "time": "2024-02-30T00:00:00"`), 'parts[7].model.time', /no date and time of the calendar/);
		has(part(`"counts": { ${counts} }, "time": "2100-01-01T00:00:00"`), 'parts[7].model.time', /2100 is outside them/);
		has(part('"time": "2024-01-01T00:00:00"'), 'parts[7].model.time', /counts no time/);
		// A time in a part file is the board's, never the part's.
		const texts2 = new Map(texts);
		texts2.set('parts/DS3231.part.json', DS3231_PART.replace('"hertz": 400000,', '"hertz": 400000, "time": "2024-01-01T00:00:00",'));
		const inFile = readBaseHalfBoard(ds3231(), footprints, { path: 'board.board.json', texts: texts2 }).errors?.map(error => error.message).join('\n') ?? '';
		assert.match(inFile, /"time" is the date and time the part holds at the run's start, which is its board's or the request's/);
		// The request's time: of a part that keeps none, and of no date.
		const parts = read(ds3231()).board!.parts;
		assert.match(readBaseHalfBoardRunTimes({ R1: '2024-01-01T00:00:00' }, parts).problem!, /"R1" keeps no time: the parts that keep time are "U2"/);
		assert.match(readBaseHalfBoardRunTimes({ U2: 'yesterday' }, parts).problem!, /"time" of "U2" is a date and a time/);
		assert.match(readBaseHalfBoardRunTimes(['U2'], parts).problem!, /by the part's name/);
	});

	test('a field its part file says is not run is said once at the first write that makes it other than 0, and the same request gives the same report twice (criterion 157)', () => {
		const script = (): IStep[] => [
			{ at: at(0.5), does: events => write(events, 0x68, [0x0e, 0x20 | 0x1c]) },
			{ at: at(0.6), does: events => write(events, 0x68, [0x0e, 0x20 | 0x1c]) },
			{ at: at(0.7), does: events => write(events, 0x68, [0x10, 0x05]) }
		];
		const one = run(ds3231(), script(), 2, { watch: ['INT'], time: { U2: '2024-02-28T23:59:50' } });
		assert.deepStrictEqual(one.devices!['U2'].notRun!.map(said => [said.field, said.at]), [['CONV', 0.5], ['AGING', 0.7]]);
		assert.match(one.devices!['U2'].notRun![0].says, /"CONV" was written 1, and what it does is not run/);
		const two = run(ds3231(), script(), 2, { watch: ['INT'], time: { U2: '2024-02-28T23:59:50' } });
		assert.strictEqual(JSON.stringify(two), JSON.stringify(one));
	});
});
