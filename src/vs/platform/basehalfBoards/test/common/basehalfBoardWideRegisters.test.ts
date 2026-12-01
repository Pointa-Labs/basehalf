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
import { BaseHalfBoardChipMaker, IBaseHalfBoardChip, IBaseHalfBoardChipEvents, IBaseHalfBoardRunReport, runBaseHalfBoard } from '../../common/basehalfBoardRun.js';
import { readBaseHalfBoardRunSense } from '../../common/basehalfBoardRunSense.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';
import { DS3231_PART, LM75A_PART, MCP9808_PART, PCF8563_PART, TMP102_PART } from './basehalfBoardTestTimeParts.js';

/**
 * Registers as wide as a part's data sheet says (docs/specs/board-running.md,
 * "A part of registers" and "A sensor chip", criteria 146, 147, 149, and 155,
 * D213): the reader of widths, orders, fields that a write leaves or only
 * clears, the pointer, an address that several pins set, `first`, and
 * `shift`, each wrong thing at its place; and the bus byte by byte with a
 * microcontroller played by a script, against the MCP9808's, the LM75A's, and
 * the TMP102's part files and their data sheets.
 */
suite('BaseHalf boards: registers as wide as the data sheet says (D213)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	/** The test's footprints, and a row of pads for a chip: `chip14`, or by its package's name, `msop8`. */
	const footprints = (name: string): IBaseHalfBoardFootprint | string => {
		// A row of pads for a chip by its package's name, as its part file's package is held against it, or by the number a name ends in.
		const count = ({ msop8: 8, soic8: 8, sot563: 6 } as Record<string, number>)[name] ?? /^chip(\d+)$/.exec(name)?.[1];
		if (count === undefined) {
			return testFootprints(name);
		}
		const pads: IBaseHalfBoardFootprintPad[] = Array.from({ length: Number(count) }, (_, index) => ({ pin: String(index + 1), at: [index * 1.27, 0], size: [0.6, 1.2], round: 0, rotate: 0, drill: undefined, corners: undefined }));
		return { pads, holes: [], lines: [], body: undefined, overEdge: false };
	};
	const texts = new Map<string, string | undefined>([['parts/MCP9808.part.json', MCP9808_PART], ['parts/LM75A.part.json', LM75A_PART], ['parts/TMP102.part.json', TMP102_PART], ['parts/DS3231.part.json', DS3231_PART], ['parts/PCF8563.part.json', PCF8563_PART]]);
	const read = (text: string, files = texts) => readBaseHalfBoard(text, footprints, { path: 'board.board.json', texts: files });
	const errors = (text: string, files = texts) => read(text, files).errors?.map(error => `${error.path}: ${error.message}`) ?? [];

	/** A board with an ATmega328P played by a script, a supply of 3.3 V, pull-ups on its I2C lines, and the parts given. */
	const board = (parts: string, nets: string) => `{
		"board": 1,
		"outline": { "rect": [80, 60] },
		"parts": [
			{ "name": "J1", "footprint": "pinrow2", "at": [-35, 0], "pins": { "VCC": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VCC": 3.3, "GND": 0 } } },
			{ "name": "U1", "footprint": "chip14", "at": [0, 25], "pins": { "VCC": 1, "GND": 2, "PC4": 3, "PC5": 4 }, "model": { "is": "atmega328p", "clock": 1000000 } },
			{ "name": "R1", "footprint": "0603", "at": [20, 25], "value": "4k7", "model": "resistor" },
			{ "name": "R2", "footprint": "0603", "at": [24, 25], "value": "4k7", "model": "resistor" }${parts}
		],
		"nets": [
			{ "name": "3V3", "pins": ["J1.VCC", "U1.VCC", "R1.1", "R2.1"] },
			{ "name": "GND", "pins": ["J1.GND", "U1.GND"] },
			{ "name": "SDA", "pins": ["U1.PC4", "R1.2"] },
			{ "name": "SCL", "pins": ["U1.PC5", "R2.2"] }${nets}
		]
	}`;
	/** A board's text with pins put into nets, a net made where there is none. */
	const joined = (text: string, pins: readonly (readonly [string, string])[]) => {
		const value = JSON.parse(text) as { nets: { name: string; pins: string[] }[] };
		for (const [net, pin] of pins) {
			const found = value.nets.find(each => each.name === net);
			if (found) {
				found.pins.push(pin);
			} else {
				value.nets.push({ name: net, pins: [pin] });
			}
		}
		return JSON.stringify(value);
	};
	/** The three sensors on the bus: the MCP9808 at 0x18 by its three pins on the ground, the LM75A at 0x48, and the TMP102 at 0x49 by its ADD0 on 3.3 V. */
	const sensors = (a0 = 'GND') => joined(board(`,
		{ "name": "U2", "footprint": "msop8", "at": [0, 10], "pins": { "SDA": 1, "SCL": 2, "Alert": 3, "GND": 4, "A2": 5, "A1": 6, "A0": 7, "VCC": 8 }, "model": { "file": "parts/MCP9808.part.json" } },
		{ "name": "U3", "footprint": "soic8", "at": [0, 0], "pins": { "SDA": 1, "SCL": 2, "OS": 3, "GND": 4, "A2": 5, "A1": 6, "A0": 7, "VCC": 8 }, "model": { "file": "parts/LM75A.part.json" } },
		{ "name": "U4", "footprint": "sot563", "at": [0, -10], "pins": { "SCL": 1, "GND": 2, "ALERT": 3, "ADD0": 4, "VCC": 5, "SDA": 6 }, "model": { "file": "parts/TMP102.part.json" } }`, ''), [
		['3V3', 'U2.VCC'], ['3V3', 'U3.VCC'], ['3V3', 'U4.VCC'], ['3V3', 'U4.ADD0'], ['GND', 'U2.GND'], ['GND', 'U3.GND'], ['GND', 'U4.GND'],
		[a0, 'U2.A0'], ['GND', 'U2.A1'], ['GND', 'U2.A2'], ['GND', 'U3.A0'], ['GND', 'U3.A1'], ['GND', 'U3.A2'],
		['SDA', 'U2.SDA'], ['SDA', 'U3.SDA'], ['SDA', 'U4.SDA'], ['SCL', 'U2.SCL'], ['SCL', 'U3.SCL'], ['SCL', 'U4.SCL']
	]);

	/** One step of a microcontroller a test plays: at a cycle of its clock of 1 MHz, what its hardware does. */
	interface IStep {
		readonly at: number;
		readonly pins?: Record<string, BaseHalfBoardPinState>;
		readonly does?: (events: IBaseHalfBoardChipEvents) => void;
	}
	function scripted(script: readonly IStep[]): BaseHalfBoardChipMaker {
		return (_kind, _clock, _firmware, events): IBaseHalfBoardChip => {
			const states = new Map<string, BaseHalfBoardPinState>([['PC4', 'input'], ['PC5', 'input']]);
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
						if (step.pins) {
							Object.entries(step.pins).forEach(([name, state]) => states.set(name, state));
							events.pinsChanged();
						}
						step.does?.(events);
					}
					played.cycles = until;
				}
			};
			return played;
		};
	}
	const at = (seconds: number) => Math.round(seconds * 1e6);
	const run = (text: string, script: readonly IStep[], seconds = 1, sense?: unknown): IBaseHalfBoardRunReport => {
		const reading = read(text);
		assert.deepStrictEqual(reading.errors, undefined);
		const given = sense === undefined ? undefined : readBaseHalfBoardRunSense(sense, reading.board!.parts);
		return runBaseHalfBoard(baseHalfBoardCircuitOf(reading.board!), new Uint8Array(4), scripted(script), { for: seconds, presses: [] }, given?.sense ? { sense: given.sense } : {});
	};
	const write = (events: IBaseHalfBoardChipEvents, address: number, bytes: readonly number[]): boolean[] => {
		events.i2cStart(100000);
		const heard = [events.i2cAddress(address, false), ...bytes.map(byte => events.i2cWrite(byte))];
		events.i2cStop();
		return heard;
	};
	/** Sets the pointer to a register and reads bytes of it: the acknowledge of the address first, then the bytes. */
	const readBytes = (events: IBaseHalfBoardChipEvents, address: number, register: number, count: number): number[] => {
		events.i2cStart(100000);
		events.i2cAddress(address, false);
		events.i2cWrite(register);
		events.i2cStart(100000);
		const bytes = [events.i2cAddress(address, true) ? 1 : 0, ...Array.from({ length: count }, (_, index) => events.i2cRead(index < count - 1))];
		events.i2cStop();
		return bytes;
	};

	test('a part file gives its registers their widths, its pointer, and an address that several pins set, each with its place', () => {
		const reading = read(sensors());
		assert.deepStrictEqual(reading.errors, undefined);
		const model = (name: string) => reading.board!.parts.find(part => part.name === name)!.model!;
		const mcp = model('U2'), lm = model('U3'), tmp = model('U4');
		assert.ok(mcp.is === 'i2c' && lm.is === 'i2c' && tmp.is === 'i2c');
		if (mcp.is !== 'i2c' || lm.is !== 'i2c' || tmp.is !== 'i2c') {
			return;
		}
		assert.deepStrictEqual([mcp.address, [...mcp.registers].filter(([register]) => register >= 6), [...mcp.map!.widths!.keys()], mcp.map!.pointer, mcp.map!.senses.get('temperature')!.wide],
			[{ pins: ['A2', 'A1', 'A0'], low: 0x18 }, [[6, 0x0054], [7, 0x0400], [8, 0x03]], [0, 1, 2, 3, 4, 5, 6, 7], 'stays', true]);
		assert.deepStrictEqual([[...lm.map!.widths!.keys()], lm.registers.get(3), lm.map!.fields.get('SHUTDOWN')], [[0, 2, 3], 0x5000, { register: 1, high: 0, low: 0 }]);
		assert.deepStrictEqual([tmp.registers.get(1), tmp.map!.fields.get('R'), tmp.map!.fields.get('AL'), tmp.map!.fields.get('SD')],
			[0x60A0, { register: 1, high: 14, low: 13, only: 'read' }, { register: 1, high: 5, low: 5, only: 'read' }, { register: 1, high: 8, low: 8 }]);
		assert.deepStrictEqual(mcp.map!.notRun, ['ALERT_CNT', 'CRIT_LOCK', 'WIN_LOCK']);
	});

	test('each wrong thing of a register\'s width, its fields, its pointer, and an address of several pins is an error at its place (criterion 146)', () => {
		const one = (model: string) => errors(joined(board(`, { "name": "U2", "footprint": "chip8", "at": [20, 0], "pins": { "VCC": 1, "GND": 2, "SDA": 3, "SCL": 4, "A0": 5, "A1": 6 }, "model": ${model} }`, ''),
			[['3V3', 'U2.VCC'], ['GND', 'U2.GND'], ['SDA', 'U2.SDA'], ['SCL', 'U2.SCL']]));
		const has = (model: string, path: string, words: RegExp) => {
			const found = one(model);
			assert.ok(found.some(error => error.startsWith(`${path}: `) && words.test(error)), `${model}\n${JSON.stringify(found, undefined, 1)}`);
		};
		const i2c = (more: string) => `{ "is": "i2c", "address": 72, ${more} }`;
		has(i2c('"registers": { "1": { "bytes": 5 } }'), 'parts[4].model.registers.1.bytes', /from 1 to 4/);
		has(i2c('"registers": { "1": { "bytes": 2, "holds": 65536 } }'), 'parts[4].model.registers.1.holds', /from 0 to 65535/);
		has(i2c('"registers": { "1": { "holds": 256 } }'), 'parts[4].model.registers.1.holds', /from 0 to 255/);
		has(i2c('"registers": { "1": { "bytes": 2, "fields": { "F": 16 } } }'), 'parts[4].model.registers.1.fields.F', /from 0 to 15/);
		has(i2c('"registers": { "1": { "order": "middle" } }'), 'parts[4].model.registers.1.order', /"big".*"little"/);
		has(i2c('"registers": { "1": { "fields": { "F": { "bits": 1, "only": "write" } } } }'), 'parts[4].model.registers.1.fields.F.only', /"read".*"clear"/);
		has(i2c('"registers": { "1": { "fields": { "F": { "only": "clear" } } } }'), 'parts[4].model.registers.1.fields.F', /"bits"/);
		has(i2c('"registers": { "1": { "name": "battery" } }'), 'parts[4].model.registers.1.name', /battery/);
		has(i2c('"registers": { "5": { "bytes": 2 } }, "senses": { "temperature": { "at": 5, "bytes": 1, "scale": 1, "rate": 1 } }'), 'parts[4].model.senses.temperature.at', /as wide as it/);
		has(i2c('"registers": { "6": { "bytes": 2 } }, "senses": { "temperature": { "at": 5, "bytes": 2, "scale": 1, "rate": 1 } }'), 'parts[4].model.senses.temperature.at', /next byte/);
		has(i2c('"pointer": "jumps"'), 'parts[4].model.pointer', /"next".*"stays".*"wraps"/);
		has(i2c('"notRun": ["NOPE"]'), 'parts[4].model.notRun', /"NOPE" is no field/);
		has('{ "is": "i2c", "address": { "pins": ["A0", "A1"], "low": "0x19" } }', 'parts[4].model.address.low', /whole number of 4s/);
		has('{ "is": "i2c", "address": { "pins": ["A0", "A9"], "low": "0x18" } }', 'parts[4].model', /"A9"/);
	});

	test('a part of wide registers on I2C is read and written whole, byte by byte, and its pointer stays, goes on, or wraps (criterion 147)', () => {
		const heard: unknown[] = [];
		const report = run(sensors(), [{
			at: 100, does: events => heard.push(
				// The MCP9808's identities, two bytes each, and a third byte that is the register again: its pointer stays.
				readBytes(events, 0x18, 0x06, 3), readBytes(events, 0x18, 0x07, 2),
				// Its resolution of one byte, between registers of two.
				readBytes(events, 0x18, 0x08, 2),
				// The LM75A's configuration of one byte, and its Tos of two, given again by a read of four.
				readBytes(events, 0x48, 0x01, 1), readBytes(events, 0x48, 0x03, 4),
				// The TMP102's configuration, written 0x0000: its read-only bits keep what they hold.
				write(events, 0x49, [0x01, 0x00, 0x00]), readBytes(events, 0x49, 0x01, 2),
				// Its THIGH written its first byte alone keeps its second.
				write(events, 0x49, [0x03, 0x12]), readBytes(events, 0x49, 0x03, 2))
		}]);
		assert.deepStrictEqual(heard, [
			[1, 0x00, 0x54, 0x00], [1, 0x04, 0x00], [1, 0x03, 0x03],
			[1, 0x00], [1, 0x50, 0x00, 0x50, 0x00],
			[true, true, true, true], [1, 0x60, 0x20],
			[true, true, true], [1, 0x12, 0x00]
		]);
		// The report says a wide register by its value; the TMP102 is held to 0.25 readings a second from its write.
		assert.deepStrictEqual([report.devices!['U4'].registers, report.devices!['U4'].senses!['temperature'].rate, report.findings], [{ 1: 0x6020, 3: 0x1200 }, 0.25, []]);
		// With its A0 high the MCP9808 answers at 0x19.
		const high = run(sensors('3V3'), [{ at: 100, does: events => heard.push(readBytes(events, 0x19, 0x06, 2), readBytes(events, 0x18, 0x06, 2)) }]);
		assert.deepStrictEqual([heard.slice(-2), high.devices!['U2'].address], [[[1, 0x00, 0x54], [0, 0xff, 0xff]], 0x19]);
	});

	test('"next" goes on after 255 to 0 and "wraps" after the part\'s last register, and a flag that only clears is cleared by a 0 and kept by a 1 (criterion 147)', () => {
		const part = (pointer: string) => joined(board(`, { "name": "U2", "footprint": "chip4", "at": [20, 0], "pins": { "VCC": 1, "GND": 2, "SDA": 3, "SCL": 4 },
			"model": { "is": "i2c", "address": 80, ${pointer} "registers": { "0": { "bytes": 2, "holds": "0x1234", "order": "little" }, "1": 5, "2": { "holds": 7, "fields": { "F": { "bits": 0, "only": "clear" }, "R": { "bits": 1, "only": "read" }, "W": [7, 2] } }, "255": 9 } } }`, ''),
			[['3V3', 'U2.VCC'], ['GND', 'U2.GND'], ['SDA', 'U2.SDA'], ['SCL', 'U2.SCL']]);
		const heard: number[][] = [];
		run(part('"pointer": "wraps",'), [{ at: 100, does: events => heard.push(readBytes(events, 80, 0, 4), readBytes(events, 80, 255, 3)) }]);
		run(part(''), [{ at: 100, does: events => heard.push(readBytes(events, 80, 255, 3)) }]);
		// Little order: 0x34 first. Wraps: after 255, its last, register 0; next: after 255, 0 too, as before.
		assert.deepStrictEqual(heard, [[1, 0x34, 0x12, 5, 7], [1, 9, 0x34, 0x12], [1, 9, 0x34, 0x12]]);
		const flags: number[][] = [];
		run(part(''), [{
			at: 100, does: events => {
				write(events, 80, [2, 0x00]);
				flags.push(readBytes(events, 80, 2, 1));
				write(events, 80, [2, 0xff]);
				flags.push(readBytes(events, 80, 2, 1));
			}
		}]);
		// 7 is F 1, R 1, W 1: a write of 0 clears F and keeps R, and W takes 0; a write of 0xff keeps F at 0 and R at 1, and W takes its bits.
		assert.deepStrictEqual(flags, [[1, 0x02], [1, 0xfe]]);
	});

	test('the three sensors read the air to their resolution from their first reading, and the MCP9808 by its resolution and its shutdown (criteria 148 and 149)', () => {
		const heard: number[][] = [];
		const reads = (time: number) => ({
			at: at(time), does: (events: IBaseHalfBoardChipEvents) => heard.push([...readBytes(events, 0x18, 0x05, 2).slice(1), ...readBytes(events, 0x48, 0x00, 2).slice(1), ...readBytes(events, 0x49, 0x00, 2).slice(1)])
		});
		run(sensors(), [reads(0.005), reads(0.015), reads(0.15), reads(0.3)], 0.4);
		// The air's 25 degrees: the TMP102 first at 10 ms, the LM75A at 100 ms, the MCP9808 at 250 ms; 400 counts of 0.0625 degrees,
		// 200 of 0.125 at the highest 11 bits, and 400 at the highest 12.
		assert.deepStrictEqual(heard, [
			[0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0x19, 0x00], [0, 0, 0x19, 0x00, 0x19, 0x00], [0x01, 0x90, 0x19, 0x00, 0x19, 0x00]
		]);
		// In air of 23.3 degrees the MCP9808 reads 373 counts at 0.0625 degrees; shut down, set to 0.5 degrees, and woken, it reads 47
		// half degrees from its bit 3, 376, a reading each 30 ms; shut down again, it reads no more.
		const coarse: number[][] = [];
		const reading = read(sensors());
		const report = runBaseHalfBoard(baseHalfBoardCircuitOf(reading.board!), new Uint8Array(4), scripted([
			{ at: at(0.26), does: events => coarse.push(readBytes(events, 0x18, 0x05, 2)) },
			{ at: at(0.27), does: events => write(events, 0x18, [0x01, 0x01, 0x00]) },
			{ at: at(0.28), does: events => write(events, 0x18, [0x08, 0x00]) },
			{ at: at(0.29), does: events => write(events, 0x18, [0x01, 0x00, 0x00]) },
			{ at: at(0.4), does: events => coarse.push(readBytes(events, 0x18, 0x05, 2)) },
			{ at: at(0.45), does: events => write(events, 0x18, [0x01, 0x01, 0x00]) },
			{ at: at(0.6), does: events => coarse.push(readBytes(events, 0x18, 0x05, 2)) }
		]), { for: 0.7, presses: [] }, { ambient: 23.3 });
		assert.deepStrictEqual(coarse, [[1, 0x01, 0x75], [1, 0x01, 0x78], [1, 0x01, 0x78]]);
		// One reading at 0.25 s, then from 0.29 s each 30 ms to 0.45 s: 0.32, 0.35, 0.38, 0.41, 0.44.
		assert.deepStrictEqual(report.devices!['U2'].senses!['temperature'], { scale: 2, rate: 33.333, readings: 6 });
	});
});
