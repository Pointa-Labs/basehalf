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
import { ADXL345_PART, MPU6050_PART } from './basehalfBoardTestSensorChips.js';

/**
 * Parts of registers on the I2C and the SPI bus, and sensor chips by their
 * register maps (docs/specs/board-running.md, "A part of registers" and "A
 * sensor chip", criteria 107 and 108, D207): the reader of the map and its
 * errors, the two buses byte by byte with a microcontroller played by a
 * script, and the readings of the two sensor chips of the tests' part files
 * against the quantities the request gives them.
 */
suite('BaseHalf boards: parts of registers on I2C and SPI, and sensor chips by their register maps (D207)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	/** The test's footprints, and a row of pads for a chip of a bus by the number its name ends in: `chip14`, `qfn24`, `lga14`. */
	const footprints = (name: string): IBaseHalfBoardFootprint | string => {
		const count = /^(?:chip|qfn|lga)(\d+)$/.exec(name)?.[1];
		if (count === undefined) {
			return testFootprints(name);
		}
		const pads: IBaseHalfBoardFootprintPad[] = Array.from({ length: Number(count) }, (_, index) => ({ pin: String(index + 1), at: [index * 1.27, 0], size: [0.6, 1.2], round: 0, rotate: 0, drill: undefined, corners: undefined }));
		return { pads, holes: [], lines: [], body: undefined, overEdge: false };
	};
	const parts = { path: 'board.board.json', texts: new Map<string, string | undefined>([['parts/MPU-6050.part.json', MPU6050_PART], ['parts/ADXL345.part.json', ADXL345_PART]]) };

	/** A board with an ATmega328P played by a script, a supply, the parts given, and pull-ups on its I2C lines. */
	const board = (chips: string, nets: string) => `{
		"board": 1,
		"outline": { "rect": [60, 40] },
		"parts": [
			{ "name": "J1", "footprint": "pinrow2", "at": [-25, 0], "pins": { "VCC": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VCC": 3.3, "GND": 0 } } },
			{ "name": "U1", "footprint": "chip14", "at": [0, 0], "pins": { "VCC": 1, "GND": 2, "PC4": 3, "PC5": 4, "PB2": 5, "PB3": 6, "PB4": 7, "PB5": 8, "PB1": 9, "PB0": 10 },
				"model": { "is": "atmega328p", "clock": 1000000 } },
			{ "name": "R1", "footprint": "0603", "at": [0, 10], "value": "4k7", "model": "resistor" },
			{ "name": "R2", "footprint": "0603", "at": [4, 10], "value": "4k7", "model": "resistor" }${chips}
		],
		"nets": [
			{ "name": "3V3", "pins": ["J1.VCC", "U1.VCC", "R1.1", "R2.1"] },
			{ "name": "GND", "pins": ["J1.GND", "U1.GND"] },
			{ "name": "SDA", "pins": ["U1.PC4", "R1.2"] },
			{ "name": "SCL", "pins": ["U1.PC5", "R2.2"] }${nets}
		]
	}`;
	/** The nets of a board with its parts' pins added to them, each pin with its net. */
	const joined = (text: string, pins: readonly (readonly [string, string])[]) => {
		const value = JSON.parse(text) as { nets: { name: string; pins: string[] }[] };
		for (const [net, pin] of pins) {
			const more = [pin];
			const found = value.nets.find(each => each.name === net);
			if (found) {
				found.pins.push(...more);
			} else {
				value.nets.push({ name: net, pins: [...more] });
			}
		}
		return JSON.stringify(value);
	};
	const read = (text: string) => readBaseHalfBoard(text, footprints, parts);
	const errors = (text: string) => read(text).errors?.map(error => `${error.path}: ${error.message}`) ?? [];

	/** One step of a microcontroller a test plays: at a cycle of its clock of 1 MHz, what its pins do, and what its hardware does. */
	interface IStep {
		readonly at: number;
		readonly pins?: Record<string, BaseHalfBoardPinState>;
		readonly does?: (events: IBaseHalfBoardChipEvents) => void;
	}
	function scripted(script: readonly IStep[]): BaseHalfBoardChipMaker {
		return (_kind, _clock, _firmware, events): IBaseHalfBoardChip => {
			const states = new Map<string, BaseHalfBoardPinState>([['PC4', 'input'], ['PC5', 'input'], ['PB2', 'high'], ['PB3', 'low'], ['PB4', 'input'], ['PB5', 'low'], ['PB1', 'high'], ['PB0', 'high']]);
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
	const run = (text: string, script: readonly IStep[], seconds = 1, sense?: unknown): IBaseHalfBoardRunReport => {
		const reading = read(text);
		assert.deepStrictEqual(reading.errors, undefined);
		const given = sense === undefined ? undefined : readBaseHalfBoardRunSense(sense, reading.board!.parts);
		assert.strictEqual(given?.problem, undefined);
		return runBaseHalfBoard(baseHalfBoardCircuitOf(reading.board!), new Uint8Array(4), scripted(script), { for: seconds, presses: [] }, given?.sense ? { sense: given.sense } : {});
	};
	const write = (events: IBaseHalfBoardChipEvents, address: number, bytes: readonly number[], hertz = 100000): boolean[] => {
		events.i2cStart(hertz);
		const heard = [events.i2cAddress(address, false), ...bytes.map(byte => events.i2cWrite(byte))];
		events.i2cStop();
		return heard;
	};
	const readBytes = (events: IBaseHalfBoardChipEvents, address: number, register: number, count: number): number[] => {
		events.i2cStart(100000);
		events.i2cAddress(address, false);
		events.i2cWrite(register);
		events.i2cStart(100000);
		const bytes = [events.i2cAddress(address, true) ? 1 : 0, ...Array.from({ length: count }, (_, index) => events.i2cRead(index < count - 1))];
		events.i2cStop();
		return bytes;
	};
	const signed = (high: number, low: number) => ((high << 8) | low) << 16 >> 16;

	const mpu = ', { "name": "U2", "footprint": "qfn24", "at": [20, 0], "pins": { "VCC": 1, "GND": 2, "SDA": 3, "SCL": 4, "AD0": 5 }, "model": { "file": "parts/MPU-6050.part.json" } }';
	const mpuBoard = (ad0 = 'GND') => joined(board(mpu, ''), [['3V3', 'U2.VCC'], ['GND', 'U2.GND'], ['SDA', 'U2.SDA'], ['SCL', 'U2.SCL'], ...ad0 === 'none' ? [] : [[ad0, 'U2.AD0'] as const]]);

	test('a part file holds a sensor chip\'s register map, which a board names, each register, field, and quantity with its place', () => {
		const reading = read(mpuBoard());
		assert.deepStrictEqual(reading.errors, undefined);
		const model = reading.board!.parts.find(part => part.name === 'U2')!.model!;
		assert.strictEqual(model.is, 'i2c');
		if (model.is !== 'i2c') {
			return;
		}
		assert.deepStrictEqual(model.address, { pin: 'AD0', low: 0x68, high: 0x69 });
		assert.deepStrictEqual([...model.registers], [[0x19, 0], [0x1a, 0], [0x1b, 0], [0x1c, 0], [0x6b, 0x40], [0x75, 0x68]]);
		assert.deepStrictEqual([model.map!.fields.get('AFS_SEL'), model.map!.fields.get('SLEEP'), model.map!.names.get('WHO_AM_I'), [...model.map!.senses.keys()], model.map!.hertz, model.map!.ready, model.map!.resets],
			[{ register: 0x1c, high: 4, low: 3 }, { register: 0x6b, high: 6, low: 6 }, 0x75, ['acceleration', 'temperature', 'rotation'], 400000, 0.02, 'DEVICE_RESET']);
		// Its outputs are only read.
		assert.ok([0x3b, 0x3c, 0x41, 0x42, 0x48, 0x75].every(register => model.map!.only.has(register)));
	});

	test('each wrong thing of a part of registers is an error at its place (criterion 107)', () => {
		const one = (model: string) => errors(board(`, { "name": "U2", "footprint": "chip14", "at": [20, 0], "pins": { "VCC": 1, "GND": 2, "SDA": 3, "SCL": 4, "MOSI": 5, "MISO": 6, "SCK": 7, "CS": 8 }, "model": ${model} }`, ''));
		const has = (model: string, path: string, words: RegExp) => {
			const found = one(model);
			assert.ok(found.some(error => error.startsWith(`${path}: `) && words.test(error)), `${model}\n${JSON.stringify(found, undefined, 1)}`);
		};
		const i2c = (more: string) => `{ "is": "i2c", "address": 72, ${more} }`;
		const spi = (more: string) => `{ "is": "spi", "modes": [0, 3], ${more} }`;
		has(i2c('"registers": { "300": 1 }'), 'parts[4].model.registers.300', /number from 0 to 255/);
		has(i2c('"registers": { "1": 256 }'), 'parts[4].model.registers.1', /one byte/);
		has(i2c('"registers": { "1": { "name": "A" }, "2": { "name": "A" } }'), 'parts[4].model.registers.2.name', /once in the part/);
		has(i2c('"registers": { "1": { "fields": { "B": [4, 3], "C": [3, 2] } } }'), 'parts[4].model.registers.1.fields.C', /share no bit/);
		has(i2c('"registers": { "1": { "fields": { "B": 8 } } }'), 'parts[4].model.registers.1.fields.B', /from 0 to 7/);
		has(i2c('"registers": { "1": { "fields": { "B": [2, 4] } } }'), 'parts[4].model.registers.1.fields.B', /highest to the lowest/);
		has(i2c('"registers": { "1": { "only": "write" } }'), 'parts[4].model.registers.1.only', /"read"/);
		const sensing = (settings: string) => i2c(`"registers": { "1": { "name": "CTRL", "fields": { "RANGE": [1, 0] } } }, "senses": { "acceleration": { "axes": { "x": 16, "y": 18, "z": 20 }, ${settings} } }`);
		has(sensing('"scale": { "by": "FS", "is": [1, 2, 3, 4] }, "rate": 100'), 'parts[4].model.senses.acceleration.scale.by', /no field or register/);
		has(sensing('"scale": { "by": "RANGE", "is": [1, 2, 3] }, "rate": 100'), 'parts[4].model.senses.acceleration.scale.is', /takes 4 values/);
		has(sensing('"scale": 256, "rate": "100 * SPEED"'), 'parts[4].model.senses.acceleration.rate', /no field or register/);
		has(sensing('"scale": 256'), 'parts[4].model.senses.acceleration', /"rate"/);
		has(i2c('"senses": { "pressure": { "at": 1, "scale": 1, "rate": 1 } }'), 'parts[4].model.senses.pressure', /no quantity/);
		has(i2c('"senses": { "acceleration": { "axes": { "x": 16, "y": 17 }, "scale": 1, "rate": 1 } }'), 'parts[4].model.senses.acceleration.axes.y', /two outputs share no register/);
		has(i2c('"registers": { "16": { "fields": { "A": 0 } } }, "senses": { "temperature": { "at": 16, "scale": 1, "rate": 1 } }'), 'parts[4].model.senses.temperature.at', /holds the output/);
		has(i2c('"senses": { "acceleration": { "axes": { "x": 16, "w": 18 }, "scale": 1, "rate": 1 } }'), 'parts[4].model.senses.acceleration.axes.w', /no axis/);
		has(i2c('"senses": { "acceleration": { "axes": { "x": 16 }, "at": 18, "scale": 1, "rate": 1 } }'), 'parts[4].model.senses.acceleration', /"axes".*"at"/);
		has(i2c('"resets": "NOPE"'), 'parts[4].model.resets', /field of one bit/);
		has('{ "is": "i2c", "address": { "pin": "AD0", "low": "0x68", "high": "0x69" } }', 'parts[4].model', /"AD0"/);
		has('{ "is": "spi", "modes": [4] }', 'parts[4].model.modes', /0 to 3/);
		has('{ "is": "spi", "registers": {} }', 'parts[4].model', /SPI modes/);
		has(spi('"read": 6, "multiple": 6'), 'parts[4].model.multiple', /both are 6/);
		has('{ "is": "spi", "modes": [3], "select": "NSS" }', 'parts[4].model', /"NSS"/);
		has(i2c('"hertz": -1'), 'parts[4].model.hertz', /larger than 0/);
		// In a part file, each register and each quantity says where in its data sheet it is.
		const text = (file: string) => readBaseHalfBoard(board(', { "name": "U2", "footprint": "chip14", "at": [20, 0], "pins": { "VCC": 1, "GND": 2, "SDA": 3, "SCL": 4 }, "model": { "file": "parts/X.part.json" } }', ''), footprints, { path: 'board.board.json', texts: new Map([['parts/X.part.json', file]]) }).errors?.map(error => error.message).join('\n') ?? '';
		const partFile = (model: string, from = '"address": "p. 1"') => `{ "part": 1, "name": "X", "datasheet": "Its maker, X, Rev. A", "model": ${model}, "from": { ${from} } }`;
		assert.match(text(partFile('{ "is": "i2c", "address": 72, "registers": { "1": { "name": "A" } } }')), /each register says where in its data sheet it is.*register 1/);
		assert.match(text(partFile('{ "is": "i2c", "address": 72, "registers": { "1": 7 } }')), /says where in its data sheet it is: \{ "holds": 7/);
		assert.match(text(partFile('{ "is": "i2c", "address": 72, "senses": { "temperature": { "at": 1, "scale": 1, "rate": 1 } } }')), /each quantity says where in its data sheet its figures are/);
		assert.match(text(partFile('{ "is": "i2c", "address": 72, "hertz": 400000 }')), /"hertz" does not/);
		assert.strictEqual(text(partFile('{ "is": "i2c", "address": 72, "hertz": 400000, "registers": { "1": { "name": "A", "from": "p. 2" } } }', '"address": "p. 1", "hertz": "p. 3"')), '');
	});

	test('a part on I2C is written and read byte by byte: its pointer, a register only read, and an address that its pin sets (criterion 108)', () => {
		const generic = `, { "name": "U3", "footprint": "chip14", "at": [30, 0], "pins": { "VCC": 1, "GND": 2, "SDA": 3, "SCL": 4, "A0": 5 },
			"model": { "is": "i2c", "address": { "pin": "A0", "low": 80, "high": 81 }, "multiple": 7, "registers": { "0": { "name": "ID", "holds": "0x33", "only": "read" }, "1": 10, "2": 20, "3": 30 } } }`;
		const text = (a0: string) => joined(board(generic, ''), [['3V3', 'U3.VCC'], ['GND', 'U3.GND'], ['SDA', 'U3.SDA'], ['SCL', 'U3.SCL'], ...a0 === 'none' ? [] : [[a0, 'U3.A0'] as const]]);
		const heard: unknown[] = [];
		const report = run(text('GND'), [{
			at: 100, does: events => heard.push(
				// The identity is only read: a write keeps nothing.
				write(events, 80, [0, 0x55]), readBytes(events, 80, 0, 1),
				// Without the multiple bit the pointer stays: three reads of register 1. With it, 1, 2, 3.
				readBytes(events, 80, 1, 3), readBytes(events, 80, 0x81, 3),
				// The other address is not its own while A0 is low.
				write(events, 81, [1]))
		}]);
		assert.deepStrictEqual(heard, [[true, true, true], [1, 0x33], [1, 10, 10, 10], [1, 10, 20, 30], [false, false]]);
		assert.deepStrictEqual([report.devices!['U3'].address, report.devices!['U3'].addressed, report.devices!['U3'].registers, report.findings], [80, 7, undefined, []]);
		// With A0 high it answers at 81; with A0 on no level it answers nothing, and that is floating.
		const high = run(text('3V3'), [{ at: 100, does: events => heard.push(readBytes(events, 81, 1, 1), readBytes(events, 80, 1, 1)) }]);
		assert.deepStrictEqual([heard.slice(-2), high.devices!['U3'].address], [[[1, 10], [0, 255]], 81]);
		const none = run(text('none'), [{ at: 100, does: events => heard.push(readBytes(events, 80, 1, 1)) }]);
		assert.deepStrictEqual([heard.at(-1), none.findings.map(finding => [finding.kind, finding.where])], [[0, 255], [['floating', 'U3.A0']]]);
	});

	test('a part on SPI takes the bytes between the fall of its select and its rise, by its read and its multiple bits, in its modes alone (criterion 108)', () => {
		const adxl = `, { "name": "U4", "footprint": "lga14", "at": [30, 0], "pins": { "VCC": 1, "GND": 2, "MOSI": 3, "MISO": 4, "SCK": 5, "CS": 6 }, "model": { "file": "parts/ADXL345.part.json" } }`;
		const second = `, { "name": "U5", "footprint": "chip14", "at": [30, 10], "pins": { "VCC": 1, "GND": 2, "MOSI": 3, "MISO": 4, "SCK": 5, "CS": 6 }, "model": { "is": "spi", "modes": [0, 3], "hertz": 1000000, "registers": { "0": 66, "1": 77 } } }`;
		const text = joined(board(adxl + second, ''), [
			['3V3', 'U4.VCC'], ['3V3', 'U5.VCC'], ['GND', 'U4.GND'], ['GND', 'U5.GND'], ['MOSI', 'U1.PB3'], ['MOSI', 'U4.MOSI'], ['MOSI', 'U5.MOSI'], ['MISO', 'U1.PB4'], ['MISO', 'U4.MISO'], ['MISO', 'U5.MISO'],
			['SCK', 'U1.PB5'], ['SCK', 'U4.SCK'], ['SCK', 'U5.SCK'], ['CS4', 'U1.PB2'], ['CS4', 'U4.CS'], ['CS5', 'U1.PB1'], ['CS5', 'U5.CS']
		]);
		const heard: number[][] = [];
		const transfer = (events: IBaseHalfBoardChipEvents, bytes: readonly number[], mode = 3, hertz = 1000000, lsb = false) => heard.push(bytes.map(byte => events.spi(byte, hertz, mode, lsb)));
		const report = run(text, [
			// DEVID, then the multiple bit over BW_RATE and POWER_CTL, then without it twice of BW_RATE.
			{ at: 100, pins: { PB2: 'low' }, does: events => transfer(events, [0x80, 0]) },
			{ at: 110, pins: { PB2: 'high' } },
			{ at: 120, pins: { PB2: 'low' }, does: events => transfer(events, [0xc0 | 0x2c, 0, 0]) },
			{ at: 130, pins: { PB2: 'high' } },
			{ at: 140, pins: { PB2: 'low' }, does: events => transfer(events, [0x80 | 0x2c, 0, 0]) },
			{ at: 150, pins: { PB2: 'high' } },
			// A write of POWER_CTL, and its read back; DEVID is only read and keeps nothing.
			{ at: 160, pins: { PB2: 'low' }, does: events => transfer(events, [0x2d, 0x08]) },
			{ at: 170, pins: { PB2: 'high' } },
			{ at: 180, pins: { PB2: 'low' }, does: events => transfer(events, [0x00, 0x12, 0x80 | 0x2d]) },
			{ at: 190, pins: { PB2: 'high' } },
			{ at: 200, pins: { PB2: 'low' }, does: events => transfer(events, [0x80 | 0x2d, 0]) },
			{ at: 210, pins: { PB2: 'high' } },
			// Its bits sent lowest first come to it turned about: 0x01 is its 0x80, a read of DEVID, whose 0xE5 comes back turned about.
			{ at: 220, pins: { PB2: 'low' }, does: events => transfer(events, [0x01, 0], 3, 1000000, true) },
			{ at: 230, pins: { PB2: 'high' } },
			// In mode 0 it takes nothing: MISO has no level, and reads 0.
			{ at: 240, pins: { PB2: 'low' }, does: events => transfer(events, [0x80, 0], 0) },
			{ at: 250, pins: { PB2: 'high' } },
			// The other part, at 2 MHz, beyond its 1 MHz; then both selected at once.
			{ at: 260, pins: { PB1: 'low' }, does: events => transfer(events, [0x80, 0, 0], 3, 2000000) },
			{ at: 270, pins: { PB1: 'high' } },
			{ at: 280, pins: { PB1: 'low', PB2: 'low' }, does: events => transfer(events, [0x80, 0]) },
			{ at: 290, pins: { PB1: 'high', PB2: 'high' } }
		]);
		assert.deepStrictEqual(heard, [[0, 0xe5], [0, 0x0a, 0x00], [0, 0x0a, 0x0a], [0, 0], [0, 0, 0], [0, 0x08], [0, 0xa7], [0, 0], [0, 66, 77], [0, 0xe5 & 66]]);
		assert.deepStrictEqual(report.findings.map(finding => [finding.kind, finding.where]), [['wrong mode', 'U4'], ['over rating', 'U5'], ['conflict', 'U5.MISO']]);
		assert.deepStrictEqual([report.devices!['U4'].select, report.devices!['U4'].selected, report.devices!['U4'].registers, report.spi!.mode], ['U4.CS', 9, { 45: 8 }, 3]);
		// A write to DEVID, only read, keeps nothing; without the multiple bit its two bytes go to that one register.
		assert.deepStrictEqual(report.devices!['U4'].written, [{ at: 0.00016, register: 45, bytes: [8] }, { at: 0.00018, register: 0, bytes: [0x12, 0xad] }]);
	});

	test('an MPU-6050 by its part file reads what the request gives it through its scale, its range, its filter, and its noise, from when it is woken, and a burst is one reading (criterion 109)', () => {
		const at = (seconds: number) => Math.round(seconds * 1e6);
		const heard: { at: number; bytes: number[] }[] = [];
		const burst = (time: number) => ({ at: at(time), does: (events: IBaseHalfBoardChipEvents) => heard.push({ at: time, bytes: readBytes(events, 0x68, 0x3b, 14).slice(1) }) });
		const report = run(mpuBoard(), [
			{ at: at(0.001), does: events => heard.push({ at: 0.001, bytes: readBytes(events, 0x68, 0x75, 1) }) },
			{ at: at(0.03), does: events => heard.push({ at: 0.03, bytes: readBytes(events, 0x68, 0x75, 1) }) },
			// Asleep from its power-up: its outputs are 0.
			burst(0.04),
			// Woken, at ±4 g, ±500 degrees a second, and a filter of 44 Hz.
			{ at: at(0.05), does: events => write(events, 0x68, [0x6b, 0x01]) },
			{ at: at(0.051), does: events => write(events, 0x68, [0x1a, 0x03, 0x08, 0x08]) },
			burst(0.3), burst(0.31), burst(0.32)
		], 0.5, { U2: { acceleration: ['sin(30)', 0, 'cos(30)'], rotation: [0, 0, 30] } });
		// It answers nothing before its start-up time of 20 ms.
		assert.deepStrictEqual(heard.slice(0, 2).map(each => each.bytes), [[0, 255], [1, 0x68]]);
		assert.deepStrictEqual(heard[2].bytes, new Array(14).fill(0));
		const noise = 0.0004 * Math.sqrt(44) * 8192, turning = 0.005 * Math.sqrt(42) * 65.5;
		for (const { bytes } of heard.slice(3)) {
			const value = (index: number) => signed(bytes[2 * index], bytes[2 * index + 1]);
			const [ax, ay, az, t, gx, gy, gz] = [0, 1, 2, 3, 4, 5, 6].map(value);
			assert.ok(Math.abs(ax - 0.5 * 8192) < 4 * noise && Math.abs(ay) < 4 * noise && Math.abs(az - Math.cos(Math.PI / 6) * 8192) < 4 * noise, String([ax, ay, az]));
			assert.ok(Math.abs(gx) < 4 * turning && Math.abs(gy) < 4 * turning && Math.abs(gz - 30 * 65.5) < 4 * turning, String([gx, gy, gz]));
			// The air's 25 degrees.
			assert.strictEqual(t, Math.round((25 - 36.53) * 340));
		}
		// Each burst is a reading of its own: the noise differs from one to the next.
		assert.notDeepStrictEqual(heard[3].bytes, heard[4].bytes);
		const sensed = report.devices!['U2'].senses!;
		assert.deepStrictEqual([sensed['acceleration'].scale, sensed['acceleration'].range, sensed['acceleration'].rate, sensed['acceleration'].bandwidth, sensed['acceleration'].delay, sensed['rotation'].scale],
			[8192, 4, 1000, 44, 0.0049, 65.5]);
		assert.ok(Math.abs(sensed['acceleration'].readings - 449) <= 1, String(sensed['acceleration'].readings));
		assert.deepStrictEqual(report.devices!['U2'].registers, { 26: 3, 27: 8, 28: 8, 107: 1 });
		assert.deepStrictEqual(report.findings, []);
		// Never woken, it makes no reading, and its report says why.
		const asleep = run(mpuBoard(), [burst(0.04)], 0.1);
		assert.deepStrictEqual([asleep.devices!['U2'].senses!['acceleration'].readings, asleep.devices!['U2'].note], [0, '"U2" made no reading in the run: its "on", 1 - SLEEP, was 0 for the whole run, so its outputs held what they held at the start.']);
	});

	test('a distance the request does not give is nothing in front of the chip, held within its range, and one it gives is read', () => {
		const at = (seconds: number) => Math.round(seconds * 1e6);
		// A chip of distance in its board's model: its result in millimetres at 0x1E, up to 2 m, 50 times a second.
		const ranging = joined(board(', { "name": "U3", "footprint": "chip4", "at": [20, 0], "pins": { "VCC": 1, "GND": 2, "SDA": 3, "SCL": 4 }, "model": { "is": "i2c", "address": "0x29", '
			+ '"registers": { "0x1E": { "name": "RESULT", "only": "read" } }, "senses": { "distance": { "at": "0x1E", "bytes": 2, "order": "big", "scale": 1, "range": 2000, "rate": 50 } } } }', ''),
			[['3V3', 'U3.VCC'], ['GND', 'U3.GND'], ['SDA', 'U3.SDA'], ['SCL', 'U3.SCL']]);
		const result = (sense?: unknown) => {
			const heard: number[][] = [];
			run(ranging, [{ at: at(0.1), does: events => heard.push(readBytes(events, 0x29, 0x1e, 2)) }], 0.2, sense);
			return (heard[0][1] << 8) | heard[0][2];
		};
		assert.deepStrictEqual([result(), result({ U3: { distance: 150 } })], [2000, 150]);
	});

	test('a step of the quantity comes through the filter as its bandwidth and its delay say, and a reset of its register puts it back to sleep (criterion 109)', () => {
		const at = (seconds: number) => Math.round(seconds * 1e6);
		const readings: [number, number][] = [];
		const script: IStep[] = [
			{ at: at(0.03), does: events => write(events, 0x68, [0x6b, 0x01]) },
			// A filter of 21 Hz and a delay of 8.5 ms, at ±2 g.
			{ at: at(0.031), does: events => write(events, 0x68, [0x1a, 0x04]) }
		];
		for (let ms = 400; ms <= 560; ms++) {
			script.push({ at: at(ms / 1000), does: events => readings.push([ms / 1000, signed(...readBytes(events, 0x68, 0x3b, 2).slice(1) as [number, number])]) });
		}
		script.push({ at: at(0.6), does: events => write(events, 0x68, [0x6b, 0x80]) });
		script.push({ at: at(0.7), does: events => readings.push([0.7, readBytes(events, 0x68, 0x6b, 1)[1]]) });
		// A step of 1 g at 0.45 s, and no noise in the reading of its x: the request gives the quantity, and the part's own noise is small at ±2 g.
		const report = run(mpuBoard(), script, 0.8, { U2: { acceleration: ['min(1, max(0, (t - 0.45) * 1e9))', 0, 0] } });
		const before = readings.filter(([time]) => time < 0.45);
		assert.ok(before.every(([, value]) => Math.abs(value) < 200), JSON.stringify(before.slice(0, 5)));
		// The low-pass at 21 Hz has a time constant of 7.58 ms, and the delay of 8.5 ms is 0.92 ms beyond it: the reading is at 63% of
		// the step 0.92 + 7.58 ms after it, within the millisecond of its readings and the noise.
		const crossing = readings.find(([time, value]) => time > 0.45 && time < 0.6 && value >= 0.632 * 16384)![0];
		assert.ok(Math.abs(crossing - (0.45 + 0.0085)) <= 0.0015, String(crossing));
		const settled = readings.filter(([time]) => time > 0.52 && time < 0.6);
		assert.ok(settled.every(([, value]) => Math.abs(value - 16384) < 150), JSON.stringify(settled.slice(0, 3)));
		// DEVICE_RESET puts every register back: PWR_MGMT_1 holds 0x40 again.
		assert.deepStrictEqual([readings.at(-1), report.findings], [[0.7, 0x40], []]);
	});

	test('`sense` of the request is held against the board\'s sensor chips and refused in words', () => {
		const board = read(mpuBoard()).board!;
		const problem = (sense: unknown) => readBaseHalfBoardRunSense(sense, board.parts).problem;
		assert.match(problem({ U1: { acceleration: [0, 0, 1] } })!, /"U1".*reads nothing a run is given.*"U2"/);
		assert.match(problem({ U2: { pressure: 1 } })!, /which it does not read: it reads "acceleration", "temperature", "rotation"/);
		assert.match(problem({ U2: { acceleration: 1 } })!, /a list of 3/);
		assert.match(problem({ U2: { temperature: [1, 2, 3] } })!, /one number/);
		assert.match(problem({ U2: { temperature: 'tilt + t' } })!, /names "tilt"/);
		assert.match(problem({ U2: { temperature: '2 * (t' } })!, /cannot be worked out/);
		assert.strictEqual(problem({ U2: { temperature: '20 + t', acceleration: [0, '0.1 * t', 1] } }), undefined);
	});
});
