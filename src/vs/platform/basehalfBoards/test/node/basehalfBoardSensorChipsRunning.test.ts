/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { deflateSync } from 'zlib';
import { join } from '../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { encodeBaseHalfWorldPng } from '../../../basehalfWorlds/common/basehalfWorldPng.js';
import { drawBaseHalfBoardDisplayPicture } from '../../common/basehalfBoardDisplay.js';
import { IBaseHalfBoardRunReport } from '../../common/basehalfBoardRun.js';
import { runBaseHalfBoardCommand } from '../../node/basehalfBoardCommand.js';
import { ADXL345_PART, MPU6050_PART } from '../common/basehalfBoardTestSensorChips.js';
import { ADXL_FIRMWARE, MPU_FIRMWARE, OLED_FIRMWARE, OLED_SPI_FIRMWARE, TEST_FONT, TEST_FONT_CHARS } from './basehalfBoardSensorChipsFirmware.js';

/**
 * Sensor chips by their register maps and the SSD1306, run with firmware the
 * Arduino command line built with the core's own Wire and SPI libraries
 * (docs/specs/board-running.md, criteria 109 to 112, D207): an MPU-6050 on
 * I2C and an ADXL345 on SPI read the quantities the request gives them
 * through their scales and their noise, and an SSD1306 on I2C and on SPI
 * keeps the frame its firmware draws, pixel for pixel.
 */
suite('BaseHalf boards: sensor chips and a display, run with firmware the Arduino command line built (D207)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let folder: string;

	/** A supply of 5 V, an ATmega328P at 16 MHz, a regulator of 3.3 V for a part that runs from it, and a test point of its serial port. */
	const board = (parts: string, nets: string, chipPins: string, firmware: string) => `{
		"board": 1,
		"outline": { "rect": [60, 44], "round": 2 },
		"parts": [
			{ "name": "J1", "footprint": "pinrow2", "at": [-26, 0], "rotate": 90, "pins": { "VCC": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VCC": 5, "GND": 0 } } },
			{ "name": "U1", "footprint": "tqfp32", "at": [-8, 0], "value": "ATmega328P",
				"pins": { "GND": 3, "VCC": 4, ${chipPins}"PD0": 30, "PD1": 31 },
				"model": { "is": "atmega328p", "clock": 16000000, "firmware": "${firmware}" } },
			{ "name": "U4", "footprint": "sot23_5", "at": [-14, 14], "value": "3.3 V regulator", "pins": { "VIN": 1, "GND": 2, "VOUT": 5 }, "model": { "is": "regulator", "volts": 3.3 } },
			{ "name": "TP1", "footprint": "pinrow2", "at": [-12, -16], "value": "serial" },
			${parts}
		],
		"nets": [
			{ "name": "RX", "pins": ["U1.PD0", "TP1.1"] },
			{ "name": "TX", "pins": ["U1.PD1", "TP1.2"] },
			${nets}
		]
	}`;
	/** An MPU-6050 by its part file, AD0 on the ground, with the bus's pull-ups to its 3.3 V. */
	const mpuBoard = board(`
			{ "name": "U2", "footprint": "qfn24", "at": [12, -6], "value": "MPU-6050", "pins": { "VCC": 13, "GND": 18, "SDA": 24, "SCL": 23, "AD0": 9 }, "model": { "file": "parts/MPU-6050.part.json" } },
			{ "name": "R1", "footprint": "0603", "at": [4, 14], "value": "4k7", "model": "resistor" },
			{ "name": "R2", "footprint": "0603", "at": [8, 14], "value": "4k7", "model": "resistor" }`, `
			{ "name": "5V", "pins": ["J1.VCC", "U1.VCC", "U4.VIN"] },
			{ "name": "3V3", "pins": ["U4.VOUT", "U2.VCC", "R1.1", "R2.1"] },
			{ "name": "GND", "pins": ["J1.GND", "U1.GND", "U4.GND", "U2.GND", "U2.AD0"] },
			{ "name": "SDA", "pins": ["U1.PC4", "U2.SDA", "R1.2"] },
			{ "name": "SCL", "pins": ["U1.PC5", "U2.SCL", "R2.2"] }`, '"PC4": 27, "PC5": 28, ', 'mpu.hex');
	/** An ADXL345 by its part file, its pads as its LGA's rows, on the SPI bus with its select on PB2, pin 10. */
	const lga = JSON.stringify({ pads: [...Array.from({ length: 7 }, (_, index) => ({ pin: String(index + 1), at: [-2.4 + 0.8 * index, -1.2], size: [0.5, 0.8] })), ...Array.from({ length: 7 }, (_, index) => ({ pin: String(index + 8), at: [2.4 - 0.8 * index, 1.2], size: [0.5, 0.8] }))] });
	const adxlBoard = board(`
			{ "name": "U2", "footprint": ${lga}, "at": [12, -6], "value": "ADXL345", "pins": { "VCC": 1, "GND": 2, "CS": 7, "MISO": 12, "MOSI": 13, "SCK": 14 }, "model": { "file": "parts/ADXL345.part.json" } }`, `
			{ "name": "5V", "pins": ["J1.VCC", "U1.VCC", "U4.VIN"] },
			{ "name": "3V3", "pins": ["U4.VOUT", "U2.VCC"] },
			{ "name": "GND", "pins": ["J1.GND", "U1.GND", "U4.GND", "U2.GND"] },
			{ "name": "CS", "pins": ["U1.PB2", "U2.CS"] },
			{ "name": "MOSI", "pins": ["U1.PB3", "U2.MOSI"] },
			{ "name": "MISO", "pins": ["U1.PB4", "U2.MISO"] },
			{ "name": "SCK", "pins": ["U1.PB5", "U2.SCK"] }`, '"PB2": 14, "PB3": 15, "PB4": 16, "PB5": 17, ', 'adxl.hex');
	/** An SSD1306 module of 128 by 64 on I2C at 0x3C, or on SPI with its CS, DC, and RES on pins 10, 9, and 8. */
	const oledBoard = (spi: boolean) => spi
		? board(`
			{ "name": "U5", "footprint": "pinrow7", "at": [14, 10], "value": "SSD1306 128x64", "height": 4, "body": { "size": [27, 27], "at": [0, -12] },
				"pins": { "GND": 1, "VCC": 2, "SCK": 3, "MOSI": 4, "RES": 5, "DC": 6, "CS": 7 }, "model": { "is": "ssd1306", "bus": "spi" } }`, `
			{ "name": "5V", "pins": ["J1.VCC", "U1.VCC", "U4.VIN", "U5.VCC"] },
			{ "name": "GND", "pins": ["J1.GND", "U1.GND", "U4.GND", "U5.GND"] },
			{ "name": "SCK", "pins": ["U1.PB5", "U5.SCK"] },
			{ "name": "MOSI", "pins": ["U1.PB3", "U5.MOSI"] },
			{ "name": "RES", "pins": ["U1.PB0", "U5.RES"] },
			{ "name": "DC", "pins": ["U1.PB1", "U5.DC"] },
			{ "name": "CS", "pins": ["U1.PB2", "U5.CS"] }`, '"PB0": 12, "PB1": 13, "PB2": 14, "PB3": 15, "PB5": 17, ', 'oled-spi.hex')
		: board(`
			{ "name": "U5", "footprint": "pinrow4", "at": [14, 10], "value": "SSD1306 128x64", "height": 4, "body": { "size": [27, 27], "at": [0, -12] },
				"pins": { "GND": 1, "VCC": 2, "SCL": 3, "SDA": 4 }, "model": { "is": "ssd1306", "bus": "i2c", "address": 60 } },
			{ "name": "R1", "footprint": "0603", "at": [4, 14], "value": "4k7", "model": "resistor" },
			{ "name": "R2", "footprint": "0603", "at": [8, 14], "value": "4k7", "model": "resistor" }`, `
			{ "name": "5V", "pins": ["J1.VCC", "U1.VCC", "U4.VIN", "U5.VCC", "R1.1", "R2.1"] },
			{ "name": "GND", "pins": ["J1.GND", "U1.GND", "U4.GND", "U5.GND"] },
			{ "name": "SDA", "pins": ["U1.PC4", "U5.SDA", "R1.2"] },
			{ "name": "SCL", "pins": ["U1.PC5", "U5.SCL", "R2.2"] }`, '"PC4": 27, "PC5": 28, ', 'oled.hex');

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-board-chips-'));
		await fs.mkdir(join(folder, 'parts'));
		await fs.writeFile(join(folder, 'parts', 'MPU-6050.part.json'), MPU6050_PART);
		await fs.writeFile(join(folder, 'parts', 'ADXL345.part.json'), ADXL345_PART);
		await fs.writeFile(join(folder, 'mpu.hex'), MPU_FIRMWARE);
		await fs.writeFile(join(folder, 'adxl.hex'), ADXL_FIRMWARE);
		await fs.writeFile(join(folder, 'oled.hex'), OLED_FIRMWARE);
		await fs.writeFile(join(folder, 'oled-spi.hex'), OLED_SPI_FIRMWARE);
		await fs.writeFile(join(folder, 'mpu.board.json'), mpuBoard);
		await fs.writeFile(join(folder, 'adxl.board.json'), adxlBoard);
		await fs.writeFile(join(folder, 'oled.board.json'), oledBoard(false));
		await fs.writeFile(join(folder, 'oled-spi.board.json'), oledBoard(true));
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	const run = async (request: object) => {
		const result = await runBaseHalfBoardCommand(JSON.stringify(request), folder);
		return { exitCode: result.exitCode, report: result.output as IBaseHalfBoardRunReport & { readonly error?: string } };
	};
	const lines = (report: IBaseHalfBoardRunReport) => report.serial[0].text.split(/\r?\n/).filter(line => line.length > 0);
	const tilt = (degrees: number) => [`sin(${degrees})`, 0, `cos(${degrees})`];

	test('an MPU-6050 by its part file answers its identity, reads 0 asleep, and woken reads the tilt and the turn the request gives through its scale and its noise (criterion 109)', async () => {
		const { exitCode, report } = await run({ run: 'mpu.board.json', for: 0.4, sense: { U2: { acceleration: tilt(30), rotation: [0, 0, 30] } } });
		assert.strictEqual(report.error, undefined, report.error);
		const said = lines(report);
		assert.deepStrictEqual(said.slice(0, 2), ['who 68', 'asleep 0 0 0 0 0 0 0']);
		// At 4 g, 8192 counts a g; at 500 degrees a second, 65.5 counts a degree a second; the noise at 44 Hz and 42 Hz, four deviations of it.
		const noise = 0.0004 * Math.sqrt(44) * 8192, turning = 0.005 * Math.sqrt(42) * 65.5;
		const readings = said.slice(2).map(line => line.split(' ').slice(2).map(Number));
		assert.ok(readings.length >= 6, said.join('\n'));
		for (const [ax, ay, az, t, gx, gy, gz] of readings) {
			assert.ok(Math.abs(ax - 0.5 * 8192) < 4 * noise && Math.abs(ay) < 4 * noise && Math.abs(az - Math.cos(Math.PI / 6) * 8192) < 4 * noise, String([ax, ay, az]));
			assert.ok(Math.abs(gx) < 4 * turning && Math.abs(gy) < 4 * turning && Math.abs(gz - 30 * 65.5) < 4 * turning, String([gx, gy, gz]));
			// The air's 25 degrees: (25 - 36.53) * 340 counts.
			assert.strictEqual(t, -3920);
		}
		const device = report.devices!['U2'];
		assert.deepStrictEqual([device.address, device.registers, device.senses!['acceleration'].scale, device.senses!['acceleration'].bandwidth, device.senses!['rotation'].scale, device.senses!['temperature'].scale],
			[0x68, { 26: 3, 27: 8, 28: 8, 107: 1 }, 8192, 44, 65.5, 340]);
		assert.deepStrictEqual([exitCode, report.ok, report.findings], [0, true, []]);
	});

	test('an MPU-6050 follows a tilt that changes over the run, late by its filter\'s delay as its data sheet gives it (criterion 109)', async () => {
		// The board turns at 100 degrees a second about its y axis from 0.1 s: its x reads the sine, its z the cosine.
		const angle = 'max(0, 100 * (t - 0.1))';
		const { report } = await run({ run: 'mpu.board.json', for: 0.6, sense: { U2: { acceleration: [`sin(${angle})`, 0, `cos(${angle})`] } } });
		const readings = lines(report).slice(2).map(line => line.split(' ').map(Number)).filter(values => values[1] > 150);
		assert.ok(readings.length >= 6, lines(report).join('\n'));
		const lags = readings.map(values => {
			const read = Math.atan2(values[2], values[4]) * 180 / Math.PI;
			// The firmware says the time just before its burst, a whole millisecond, and the bus takes about 0.3 ms more to begin the burst.
			const meant = 100 * (values[1] / 1000 - 0.1);
			assert.ok(Math.abs(read - meant) < 1, `${values[1]} ms: ${read} against ${meant}`);
			return (meant - read) / 100;
		});
		// The filter of 44 Hz delays by 4.9 ms, less the 0.8 ms or so the burst begins after the time said: its noise, 0.15 degrees or 1.5 ms
		// at this speed, averages to 0.5 ms over the readings. With no delay, the readings would be early by 0.8 ms.
		const lag = lags.reduce((sum, each) => sum + each, 0) / lags.length;
		assert.ok(lag > 0.0025 && lag < 0.0055, `late by ${lag * 1000} ms`);
	});

	test('an ADXL345 by its part file on SPI in mode 3: its identity, 0 in standby, a tilt at full resolution and at 10 bits of 8 g, and in mode 0 nothing and `wrong mode` (criterion 110)', async () => {
		const { exitCode, report } = await run({ run: 'adxl.board.json', for: 0.2, sense: { U2: { acceleration: tilt(30) } } });
		assert.strictEqual(report.error, undefined, report.error);
		const said = lines(report);
		assert.deepStrictEqual([said[0], said[1], said[4]], ['id E5', 'standby 0 0 0', 'mode0 0']);
		const [full, ten] = [said[2], said[3]].map(line => line.split(' ').slice(1).map(Number));
		// 256 counts a g at full resolution, its noise 0.75 and 1.1 counts; 64 counts a g at 8 g in 10 bits, a quarter of that.
		assert.ok(Math.abs(full[0] - 128) <= 4 && Math.abs(full[1]) <= 4 && Math.abs(full[2] - Math.cos(Math.PI / 6) * 256) <= 5, said[2]);
		assert.ok(Math.abs(ten[0] - 32) <= 2 && Math.abs(ten[1]) <= 2 && Math.abs(ten[2] - Math.cos(Math.PI / 6) * 64) <= 2, said[3]);
		assert.deepStrictEqual(report.findings.map(finding => [finding.kind, finding.where]), [['wrong mode', 'U2']]);
		assert.deepStrictEqual([report.spi!.mode, report.devices!['U2'].select, report.devices!['U2'].senses!['acceleration'].rate, exitCode], [0, 'U2.CS', 100, 1]);
	});

	/** The picture the display's firmware draws: a frame around the panel, a checkerboard of 8 by 8 on columns 8 to 63 of pages 1 to 6, and BASEHALF on page 3 from column 72. */
	const drawn = (): Uint8Array => {
		const pages = new Uint8Array(1024);
		for (let page = 0; page < 8; page++) {
			for (let column = 0; column < 128; column++) {
				let byte = column === 0 || column === 127 ? 0xff : (page === 0 ? 0x01 : 0) | (page === 7 ? 0x80 : 0);
				if (column >= 8 && column < 64 && page >= 1 && page <= 6 && ((column >> 3) + page) & 1) {
					byte = 0xff;
				}
				pages[page * 128 + column] = byte;
			}
		}
		[...'BASEHALF'].forEach((letter, index) => {
			const glyph = TEST_FONT[TEST_FONT_CHARS.indexOf(letter)];
			for (let x = 0; x < 6; x++) {
				pages[3 * 128 + 72 + index * 6 + x] = glyph[x] ?? 0;
			}
		});
		return pages;
	};

	test('an SSD1306 keeps the frame its firmware draws, on I2C and on SPI alike, and its picture at a moment is that frame, pixel for pixel (criterion 111)', async () => {
		const expected = encodeBaseHalfWorldPng(drawBaseHalfBoardDisplayPicture({ rows: 64, pages: drawn(), strength: 0xcf / 255, version: 0 }), raw => deflateSync(raw));
		for (const [file, picture] of [['oled.board.json', 'shots/i2c.png'], ['oled-spi.board.json', 'shots/spi.png']]) {
			const { exitCode, report } = await run({ run: file, for: 0.3, pictures: [{ part: 'U5', at: 0.3, out: picture }] });
			assert.strictEqual(report.error, undefined, report.error);
			assert.deepStrictEqual(lines(report), ['drawn']);
			const display = report.displays!['U5'];
			assert.deepStrictEqual([display.on, display.lit, display.contrast, display.commands, display.data, display.pictures], [true, true, 0xcf, 22, 1024 + 48, [{ at: 0.3, pixels: display.pixels, written: picture }]]);
			assert.deepStrictEqual([exitCode, report.findings], [0, []]);
			// Its panel as the firmware drew it, pixel for pixel: the same bytes as the picture of the frame worked out here.
			assert.ok(Buffer.from(await fs.readFile(join(folder, picture))).equals(Buffer.from(expected)), `${file}: its picture is not the frame drawn`);
		}
	});

	test('a request with a sensor chip and a display gives the same report, and the same picture, byte for byte (criterion 112)', async () => {
		const request = { run: 'mpu.board.json', for: 0.3, sense: { U2: { acceleration: tilt(20), rotation: [5, 0, 0] } } };
		const once = await run(request);
		const again = await run(request);
		assert.strictEqual(JSON.stringify(again.report), JSON.stringify(once.report));
		const first = await run({ run: 'oled.board.json', for: 0.3, pictures: [{ part: 'U5', at: 0.2, out: 'shots/a.png' }] });
		const second = await run({ run: 'oled.board.json', for: 0.3, pictures: [{ part: 'U5', at: 0.2, out: 'shots/b.png' }] });
		assert.strictEqual(JSON.stringify(first.report).replace('shots/a.png', ''), JSON.stringify(second.report).replace('shots/b.png', ''));
		assert.ok(Buffer.from(await fs.readFile(join(folder, 'shots/a.png'))).equals(Buffer.from(await fs.readFile(join(folder, 'shots/b.png')))));
	});

	test('`sense` and `pictures` that the board cannot take are refused in words', async () => {
		assert.match((await run({ run: 'mpu.board.json', sense: { U1: { acceleration: [0, 0, 1] } } })).report.error!, /a part that reads nothing a run is given/);
		assert.match((await run({ run: 'mpu.board.json', pictures: [{ part: 'U2', at: 0.1, out: 'x.png' }] })).report.error!, /no display of the board: the board has none/);
		assert.match((await run({ run: 'oled.board.json', for: 0.2, pictures: [{ part: 'U5', at: 0.5, out: 'x.png' }] })).report.error!, /outside the run of 0.2 s/);
	});
});
