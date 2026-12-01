/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfBoardModel, BaseHalfBoardPinState, IBaseHalfBoardCircuit } from '../../common/basehalfBoardCircuit.js';
import { BaseHalfBoardSsd1306, IBaseHalfBoardDisplayNow, drawBaseHalfBoardDisplayPicture } from '../../common/basehalfBoardDisplay.js';
import { BaseHalfBoardChipMaker, IBaseHalfBoardChip, IBaseHalfBoardChipEvents, runBaseHalfBoard, startBaseHalfBoardRun } from '../../common/basehalfBoardRun.js';

/**
 * The SSD1306 built into the engine (docs/specs/board-running.md, "A
 * display", criterion 105, D207): its commands and its data, its addressing
 * modes, its remaps, its rows on the panel by its COM pins, inverse, all on,
 * its contrast, its charge pump, its reset, and its two buses through a run
 * whose microcontroller is played by a script.
 */
suite('BaseHalf boards: an SSD1306 keeps its frame from its commands and its data (D207)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	/** Whether the pixel at a column and a row, from the panel's top left as one sees it, is lit. */
	const lit = (shown: IBaseHalfBoardDisplayNow, x: number, y: number) => ((shown.pages[(y >> 3) * 128 + x] >> (y & 7)) & 1) === 1;
	/** The lit pixels, as `x,y`. */
	const pixels = (shown: IBaseHalfBoardDisplayNow) => {
		const all: string[] = [];
		for (let y = 0; y < shown.rows; y++) {
			for (let x = 0; x < 128; x++) {
				if (lit(shown, x, y)) {
					all.push(`${x},${y}`);
				}
			}
		}
		return all;
	};
	const commands = (display: BaseHalfBoardSsd1306, bytes: readonly number[]) => bytes.forEach(byte => display.take(byte, false));
	const data = (display: BaseHalfBoardSsd1306, bytes: readonly number[]) => bytes.forEach(byte => display.take(byte, true));
	/** On, its pump enabled, and its remaps as its modules' libraries set them. */
	const upright = [0x8d, 0x14, 0xa1, 0xc8, 0xaf];
	const fresh = (rows: 64 | 32 = 64, pump = true) => {
		const display = new BaseHalfBoardSsd1306('U5', rows, pump);
		display.powerUp();
		return display;
	};

	test('in page mode a byte is 8 rows of a column, its lowest bit the top, and the column goes on along its page and back to its start', () => {
		const display = fresh();
		commands(display, [...upright, 0xb2, 0x03, 0x10]);
		data(display, [0x01, 0x80, 0xff]);
		// Page 2 is rows 16 to 23; column 3 its top row, column 4 its bottom, column 5 all eight.
		assert.deepStrictEqual(pixels(display.now()), ['3,16', '5,16', '5,17', '5,18', '5,19', '5,20', '5,21', '5,22', '4,23', '5,23']);
		// From column 127 it goes back to the column it was set to, on the same page.
		commands(display, [0xb0, 0x0e, 0x17]);
		data(display, [0x01, 0x01, 0x01]);
		assert.deepStrictEqual(pixels(display.now()).filter(each => each.endsWith(',0')), ['126,0', '127,0']);
	});

	test('in horizontal mode the column goes on to the next page, and in vertical mode the page to the next column, within the ranges of 21h and 22h', () => {
		const display = fresh();
		commands(display, [...upright, 0x20, 0x00, 0x21, 10, 11, 0x22, 1, 2]);
		data(display, [0x01, 0x01, 0x01, 0x01, 0x01]);
		// Columns 10 and 11 of page 1, then of page 2, then back to the start: column 10 of page 1 again.
		assert.deepStrictEqual(pixels(display.now()), ['10,8', '11,8', '10,16', '11,16']);
		const vertical = fresh();
		commands(vertical, [...upright, 0x20, 0x01, 0x21, 0, 127, 0x22, 6, 7]);
		data(vertical, [0x80, 0x80, 0x80]);
		assert.deepStrictEqual(pixels(vertical.now()), ['0,55', '1,55', '0,63']);
	});

	test('the panel is seen as modules mount it: remapped both ways, the first page is at the top and the first column at the left; at the reset, turned half about', () => {
		const remapped = fresh();
		commands(remapped, upright);
		data(remapped, [0x01]);
		const plain = fresh();
		commands(plain, [0x8d, 0x14, 0xaf]);
		data(plain, [0x01]);
		assert.deepStrictEqual([pixels(remapped.now()), pixels(plain.now())], [['0,0'], ['127,63']]);
	});

	test('the COM pins of the other wiring interleave its rows, the start line and the offset move them, and the multiplex ratio scans fewer', () => {
		const display = fresh();
		commands(display, [...upright, 0x20, 0x00]);
		// Rows 0 and 1 of the memory lit across column 0: page 0's two lowest bits.
		data(display, [0x03]);
		assert.deepStrictEqual(pixels(display.now()), ['0,0', '0,1']);
		// Sequential COM pins on a panel wired for the alternative ones: the rows land apart, half of the panel between them.
		commands(display, [0xda, 0x02]);
		assert.deepStrictEqual(pixels(display.now()), ['0,0', '0,32']);
		// A start line of 1 moves the picture up a row, the memory's first row coming round to the bottom.
		commands(display, [0xda, 0x12, 0x40 | 1]);
		assert.deepStrictEqual(pixels(display.now()), ['0,0', '0,63']);
		commands(display, [0x40, 0xd3, 2]);
		assert.deepStrictEqual(pixels(display.now()), ['0,62', '0,63']);
		// A ratio of 32 scans 32 of the rows, from COM31 to COM0 as C8h scans them: the memory's first two in the lower half of the panel.
		commands(display, [0xd3, 0, 0xa8, 31]);
		assert.deepStrictEqual(pixels(display.now()), ['0,32', '0,33']);
	});

	test('inverse lights what is 0, all on lights every pixel, and a lit pixel is as strong as its contrast', () => {
		const display = fresh();
		commands(display, upright);
		data(display, [0x01]);
		commands(display, [0xa7]);
		assert.strictEqual(pixels(display.now()).length, 128 * 64 - 1);
		commands(display, [0xa6, 0xa5]);
		assert.strictEqual(pixels(display.now()).length, 128 * 64);
		commands(display, [0xa4, 0x81, 0xcf]);
		assert.deepStrictEqual([pixels(display.now()), display.now().strength], [['0,0'], 0xcf / 255]);
		// Off, it shows nothing.
		commands(display, [0xae]);
		assert.deepStrictEqual(pixels(display.now()), []);
	});

	test('a panel that takes its voltage from the chip\'s own pump stays dark until 8Dh, 14h, and says so; one given it from outside lights without', () => {
		const pumped = fresh(64, true);
		commands(pumped, [0xa1, 0xc8, 0xaf]);
		data(pumped, [0xff]);
		assert.deepStrictEqual([pixels(pumped.now()).length, pumped.report('i2c', 60).note], [0, '"U5" is on and its charge pump is off, so its panel is dark: a panel that takes its voltage from the chip\'s own charge pump lights only after 8Dh, 14h, which the SSD1306\'s application note asks before AFh.']);
		commands(pumped, [0x8d, 0x14]);
		assert.deepStrictEqual([pixels(pumped.now()).length, pumped.report('i2c', 60).note], [8, undefined]);
		const outside = fresh(64, false);
		commands(outside, [0xa1, 0xc8, 0xaf]);
		data(outside, [0xff]);
		assert.strictEqual(pixels(outside.now()).length, 8);
		const never = fresh();
		assert.match(never.report('i2c', 60).note!, /never turned on/);
	});

	test('a panel of 32 rows is wired sequentially; its reset keeps its memory and its settings go to their reset', () => {
		const display = fresh(32);
		commands(display, [...upright, 0xa8, 31, 0xda, 0x02, 0x20, 0x00]);
		data(display, [0x01]);
		assert.deepStrictEqual(pixels(display.now()), ['0,0']);
		display.reset();
		// Off after its reset; turned on again with its remaps, its memory is as it was.
		commands(display, [...upright, 0xa8, 31, 0xda, 0x02]);
		assert.deepStrictEqual(pixels(display.now()), ['0,0']);
		// Its picture: four pixels of the picture a pixel, white at its contrast's strength.
		const picture = drawBaseHalfBoardDisplayPicture(display.now());
		assert.deepStrictEqual([picture.width, picture.height, [...picture.pixels.slice(0, 4)], [...picture.pixels.slice(16, 20)]], [512, 128, [127, 127, 127, 255], [0, 0, 0, 255]]);
	});

	const supply: BaseHalfBoardModel = { is: 'supply', volts: new Map([['VCC', 3.3], ['GND', 0]]) };
	const chip: BaseHalfBoardModel = { is: 'chip', chip: 'atmega328p', clock: 1000000, firmware: undefined };
	function circuit(parts: Record<string, [BaseHalfBoardModel, Record<string, string>]>): IBaseHalfBoardCircuit {
		const nets = new Set<string>();
		return {
			parts: Object.entries(parts).map(([name, [model, pins]]) => {
				Object.values(pins).forEach(net => nets.add(net));
				return { name, model, nodes: new Map(Object.entries(pins)) };
			}),
			nets: [...nets]
		};
	}
	function scripted(script: readonly { readonly at: number; readonly pins?: Record<string, BaseHalfBoardPinState>; readonly does?: (events: IBaseHalfBoardChipEvents) => void }[]): BaseHalfBoardChipMaker {
		return (_kind, _clock, _firmware, events): IBaseHalfBoardChip => {
			const states = new Map<string, BaseHalfBoardPinState>([['PC4', 'input'], ['PC5', 'input'], ['PB2', 'high'], ['PB1', 'low'], ['PB0', 'high']]);
			let next = 0;
			const played: IBaseHalfBoardChip & { cycles: number } = {
				cycles: 0, pins: [...states.keys()], pin: name => states.get(name) ?? 'input', setInput: () => { },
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

	test('over I2C a control byte says whether the bytes after it are commands or data, and a read gives nothing', () => {
		const board = circuit({
			J1: [supply, { VCC: '3V3', GND: 'GND' }],
			U1: [chip, { VCC: '3V3', GND: 'GND', PC4: 'SDA', PC5: 'SCL' }],
			R1: [{ is: 'resistor', ohms: 4700 }, { 1: '3V3', 2: 'SDA' }],
			R2: [{ is: 'resistor', ohms: 4700 }, { 1: '3V3', 2: 'SCL' }],
			U5: [{ is: 'ssd1306', bus: 'i2c', address: 60, rows: 64, pump: true }, { VCC: '3V3', GND: 'GND', SDA: 'SDA', SCL: 'SCL' }]
		});
		const send = (events: IBaseHalfBoardChipEvents, bytes: readonly number[]) => {
			events.i2cStart(400000);
			const heard = [events.i2cAddress(60, false), ...bytes.map(byte => events.i2cWrite(byte))];
			events.i2cStop();
			return heard;
		};
		const heard: unknown[] = [];
		const runner = startBaseHalfBoardRun(board, new Uint8Array(4), scripted([
			// A stream of commands, then a command and a byte of data each after a control byte of its own, then a stream of data.
			{ at: 100, does: events => heard.push(send(events, [0x00, 0x8d, 0x14, 0xa1, 0xc8, 0x20, 0x00, 0xaf])) },
			{ at: 200, does: events => heard.push(send(events, [0x80, 0x21, 0x80, 2, 0x80, 127, 0xc0, 0x01])) },
			{ at: 300, does: events => heard.push(send(events, [0x40, 0x02, 0x04])) },
			{
				at: 400, does: events => {
					events.i2cStart(400000);
					heard.push([events.i2cAddress(60, true), events.i2cRead(false)]);
					events.i2cStop();
				}
			}
		]));
		runner.advance(0.01);
		assert.deepStrictEqual(heard, [[true, true, true, true, true, true, true, true, true], [true, true, true, true, true, true, true, true, true], [true, true, true, true], [true, 255]]);
		assert.deepStrictEqual(pixels(runner.display('U5')!), ['2,0', '3,1', '4,2']);
		const report = runner.report();
		assert.deepStrictEqual([report.displays!['U5'], report.findings], [{ bus: 'i2c', address: 60, on: true, lit: true, contrast: 0x7f, pixels: 3, commands: 6, data: 3 }, []]);
	});

	test('over SPI it takes a byte while CS is low, a command or data by DC, and RES holds it in its reset', () => {
		const board = circuit({
			J1: [supply, { VCC: '3V3', GND: 'GND' }],
			U1: [chip, { VCC: '3V3', GND: 'GND', PB3: 'MOSI', PB5: 'SCK', PB2: 'CS', PB1: 'DC', PB0: 'RES' }],
			U5: [{ is: 'ssd1306', bus: 'spi', rows: 64, pump: true }, { VCC: '3V3', GND: 'GND', MOSI: 'MOSI', SCK: 'SCK', CS: 'CS', DC: 'DC', RES: 'RES' }]
		});
		const bytes = (events: IBaseHalfBoardChipEvents, list: readonly number[], mode = 0) => list.forEach(byte => events.spi(byte, 4000000, mode));
		const report = runBaseHalfBoard(board, new Uint8Array(4), scripted([
			// CS high: nothing is taken.
			{ at: 100, does: events => bytes(events, [0x8d, 0x14, 0xa1, 0xc8, 0xaf]) },
			{ at: 200, pins: { PB2: 'low' }, does: events => bytes(events, [0x8d, 0x14, 0xa1, 0xc8, 0x20, 0x00, 0xaf]) },
			{ at: 300, pins: { PB1: 'high' }, does: events => bytes(events, [0x01, 0x01], 3) },
			// In mode 1 the byte is not taken.
			{ at: 400, does: events => bytes(events, [0xff], 1) },
			{ at: 500, pins: { PB2: 'high' } },
			// RES low: its reset, off; let go and turned on again, the memory is as it was.
			{ at: 600, pins: { PB0: 'low' } },
			{ at: 700, pins: { PB0: 'high', PB2: 'low', PB1: 'low' }, does: events => bytes(events, [0x8d, 0x14, 0xa1, 0xc8, 0xaf]) }
		]), { for: 0.01, presses: [], pictures: [{ part: 'U5', at: 0.00065 }, { part: 'U5', at: 0.0075 }] });
		assert.deepStrictEqual(report.displays!['U5'], { bus: 'spi', on: true, lit: true, contrast: 0x7f, pixels: 2, commands: 9, data: 2, pictures: [{ at: 0.00065, pixels: 0 }, { at: 0.0075, pixels: 2 }] });
		assert.deepStrictEqual(report.findings.map(finding => [finding.kind, finding.where]), [['wrong mode', 'U5']]);
	});
});
