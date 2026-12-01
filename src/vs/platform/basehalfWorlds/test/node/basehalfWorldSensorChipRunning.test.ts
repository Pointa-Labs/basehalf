/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { deflateSync, inflateSync } from 'zlib';
import { join } from '../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { drawBaseHalfBoardDisplayPicture } from '../../../basehalfBoards/common/basehalfBoardDisplay.js';
import { IBaseHalfWorldRunReport } from '../../../basehalfBoards/common/basehalfWorldRun.js';
import { MPU6050_PART } from '../../../basehalfBoards/test/common/basehalfBoardTestSensorChips.js';
import { TEST_FONT, TEST_FONT_CHARS } from '../../../basehalfBoards/test/node/basehalfBoardSensorChipsFirmware.js';
import { encodeBaseHalfWorldPng } from '../../common/basehalfWorldPng.js';
import { runBaseHalfWorldCommand } from '../../node/basehalfWorldCommand.js';
import { TILT_FIRMWARE } from './basehalfWorldSensorChipFirmware.js';

/**
 * A sensor chip on a bus that reads the world, and a display that shows what
 * the firmware made of it (docs/specs/world-running.md, criterion 46, D207):
 * a servo tilts a case about its x axis, from 0 to 60 degrees, with an
 * MPU-6050 turned a quarter on its board and an SSD1306; the firmware, built
 * by the Arduino command line with the core's own Wire library, reads the
 * tilt from the chip's x and z, and writes it on the display.
 */
suite('BaseHalf worlds: a sensor chip on a bus reads the world, and a display shows what the firmware made of it (D207)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let folder: string;

	/** The tilt's board: 5 V, an ATmega328P at 16 MHz, 3.3 V for the MPU-6050, turned a quarter so that its x is the board's -y, an SSD1306 at 0x3C, the servo on pin 9, and a test point of the serial port. */
	const board = `{
		"board": 1,
		"outline": { "rect": [56, 36], "round": 2 },
		"parts": [
			{ "name": "J1", "footprint": "pinrow2", "at": [-24, 0], "rotate": 90, "value": "supply 5 V", "pins": { "VCC": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VCC": 5, "GND": 0 } } },
			{ "name": "U1", "footprint": "tqfp32", "at": [-8, 0], "value": "ATmega328P",
				"pins": { "GND": 3, "VCC": 4, "PB1": 13, "PC4": 27, "PC5": 28, "PD0": 30, "PD1": 31 },
				"model": { "is": "atmega328p", "clock": 16000000, "firmware": "tilt.hex" } },
			{ "name": "U4", "footprint": "sot23_5", "at": [-12, 12], "value": "3.3 V regulator", "pins": { "VIN": 1, "GND": 2, "VOUT": 5 }, "model": { "is": "regulator", "volts": 3.3 } },
			{ "name": "U2", "footprint": "qfn24", "at": [8, -8], "rotate": 270, "value": "MPU-6050",
				"pins": { "VCC": 13, "GND": 18, "SDA": 24, "SCL": 23, "AD0": 9 }, "model": { "file": "parts/MPU-6050.part.json" } },
			{ "name": "U3", "footprint": "pinrow4", "at": [14, 10], "value": "SSD1306 128x64", "height": 4, "body": { "size": [27, 14], "at": [0, -4] },
				"pins": { "GND": 1, "VCC": 2, "SCL": 3, "SDA": 4 }, "model": { "is": "ssd1306", "bus": "i2c", "address": 60 } },
			{ "name": "R1", "footprint": "0603", "at": [0, 12], "value": "4k7", "model": "resistor" },
			{ "name": "R2", "footprint": "0603", "at": [3, 12], "value": "4k7", "model": "resistor" },
			{ "name": "J2", "footprint": "pinrow3", "at": [-20, -12], "value": "tilt servo", "pins": { "SIG": 1, "VCC": 2, "GND": 3 }, "model": "servo" },
			{ "name": "TP1", "footprint": "pinrow2", "at": [22, -12], "value": "serial" }
		],
		"nets": [
			{ "name": "5V", "pins": ["J1.VCC", "U1.VCC", "U4.VIN", "U3.VCC", "J2.VCC"] },
			{ "name": "3V3", "pins": ["U4.VOUT", "U2.VCC", "R1.1", "R2.1"] },
			{ "name": "GND", "pins": ["J1.GND", "U1.GND", "U4.GND", "U2.GND", "U2.AD0", "U3.GND", "J2.GND"] },
			{ "name": "SDA", "pins": ["U1.PC4", "U2.SDA", "U3.SDA", "R1.2"] },
			{ "name": "SCL", "pins": ["U1.PC5", "U2.SCL", "U3.SCL", "R2.2"] },
			{ "name": "SERVO", "pins": ["U1.PB1", "J2.SIG"] },
			{ "name": "RX", "pins": ["U1.PD0", "TP1.1"] },
			{ "name": "TX", "pins": ["U1.PD1", "TP1.2"] }
		]
	}`;
	/** A stand, and a case on it that the servo tilts about x through its posts, with the board under it and the display on its top. */
	const world = (sense: object) => JSON.stringify({
		world: 1,
		parameters: { tilt: { value: 0, range: [-10, 90] } },
		objects: [
			{
				name: 'stand', color: '#5b6470', steps: [
					{ name: 'base', do: 'box', from: [-60, -40, -10], to: [60, 40, 0] },
					{ name: 'post', do: 'box', from: [-48, -6, 0], to: [-40, 6, 40] },
					{ name: 'other', do: 'box', from: [40, -6, 0], to: [48, 6, 40] }
				]
			},
			{ name: 'case', color: '#2f3a46', turn: { around: 'x', at: [0, 0, 40], angle: 'tilt' }, steps: [{ name: 'shell', do: 'box', from: [-36, -24, 36], to: [36, 24, 50] }] },
			{ name: 'pcb', board: 'tilt.board.json', at: [0, 0, 30], on: 'case', turn: { around: 'x', at: [0, 0, 40], angle: 'tilt' } }
		],
		drives: [{ part: 'pcb.J2', joint: 'tilt', per: 360 }],
		senses: [{ part: 'pcb.U2', accelerometer: 'case', ...sense }],
		displays: [{ object: 'case', part: 'pcb.U3', face: 'shell.+z', size: [44, 22] }]
	}, undefined, '\t');
	/** The chip at its place on the board, its x the case's -y, its y the case's x. */
	const chip = { at: [8, -8, 31.6], axes: [[0, -1, 0], [1, 0, 0], [0, 0, 1]] };

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-world-chip-'));
		await fs.mkdir(join(folder, 'parts'));
		await fs.writeFile(join(folder, 'parts', 'MPU-6050.part.json'), MPU6050_PART);
		await fs.writeFile(join(folder, 'tilt.hex'), TILT_FIRMWARE);
		await fs.writeFile(join(folder, 'tilt.board.json'), board);
		await fs.writeFile(join(folder, 'tilt.world.json'), world(chip));
		await fs.writeFile(join(folder, 'level.world.json'), world({ at: chip.at }));
		await fs.writeFile(join(folder, 'noisy.world.json'), world({ ...chip, noise: 0.01 }));
		// The same board with a part of plain registers in the chip's place, which senses nothing.
		await fs.writeFile(join(folder, 'plain.board.json'), board.replace('"model": { "file": "parts/MPU-6050.part.json" }', '"model": { "is": "i2c", "address": 104 }'));
		await fs.writeFile(join(folder, 'plain.world.json'), world(chip).replace('tilt.board.json', 'plain.board.json'));
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	const run = async (request: object) => {
		const result = await runBaseHalfWorldCommand(JSON.stringify(request), folder);
		return { exitCode: result.exitCode, report: result.output as IBaseHalfWorldRunReport & { readonly error?: string; readonly written?: readonly string[] } };
	};
	/** The time in milliseconds, the servo's angle the firmware commands, and the tilt it read, from each line it said. */
	const said = (report: IBaseHalfWorldRunReport) => report.boards['pcb'].serial[0].text.split(/\r?\n/).filter(line => line.startsWith('tilt ')).map(line => line.split(' ').slice(1).map(Number));

	/** The panel the firmware draws: TILT on pages 1 and 2 and the tilt, as "%4d", on pages 4 and 5, from column 16, in its font twice as large. */
	const panel = (tilt: number): Uint8Array => {
		const pages = new Uint8Array(1024);
		const big = (page: number, words: string) => [...words].forEach((letter, index) => {
			const glyph = TEST_FONT[TEST_FONT_CHARS.indexOf(letter)];
			for (let x = 0; x < 5; x++) {
				let tall = 0;
				for (let bit = 0; bit < 7; bit++) {
					tall |= ((glyph[x] >> bit) & 1) * (3 << (2 * bit));
				}
				for (const half of [0, 1]) {
					pages[(page + half) * 128 + 16 + index * 12 + 2 * x] = pages[(page + half) * 128 + 16 + index * 12 + 2 * x + 1] = half ? tall >> 8 : tall & 0xff;
				}
			}
		});
		big(1, 'TILT');
		big(4, String(tilt).padStart(4, ' '));
		return pages;
	};

	test('the world\'s accelerometer of the case sets the chip\'s three axes in its own directions, the firmware reads the tilt the servo gave the case within a degree, and the display shows it (criterion 46)', async () => {
		const { exitCode, report } = await run({ run: 'tilt.world.json', for: 4.5, pictures: [{ at: 4.5, part: 'pcb.U3', out: 'shots/screen.png' }] });
		assert.strictEqual(report.error, undefined, report.error);
		assert.deepStrictEqual([exitCode, report.ok, report.findings, report.written], [0, true, [], ['shots/screen.png']]);
		const tilt = report.joints['tilt'];
		// The servo stands at its middle with the case level, and tilts it by 60 degrees, where it holds it within its dead band of 10
		// microseconds, 0.97 degrees, and the droop of its loop under the case's weight, a degree at the most (D214): the case's weight
		// takes it past 60, toward where it hangs.
		assert.ok(Math.abs(tilt.end - 60) < 2, String(tilt.end));
		const sensed = report.senses!['pcb.U2.acceleration'] as { readonly is: string; readonly chip: string; readonly start: readonly number[]; readonly end: readonly number[] };
		const radians = tilt.end * Math.PI / 180;
		// In the chip's directions: its x is the case's -y, which tilts away from the world's up, and its y the case's x, the axis.
		assert.deepStrictEqual([sensed.is, sensed.chip], ['accelerometer', 'acceleration']);
		assert.ok([0, 1, 2].every(axis => Math.abs(sensed.start[axis] - [0, 0, 1][axis]) < 1e-3 && Math.abs(sensed.end[axis] - [-Math.sin(radians), 0, Math.cos(radians)][axis]) < 1e-3), JSON.stringify(sensed));
		const lines = said(report);
		// Level before the servo moves, and from 0.2 s after it stops the tilt it gave the case, within a degree. While it moves, the case
		// shakes a little with each step of the servo, and the chip reads that too.
		const level = lines.filter(([ms]) => ms < 500), settled = lines.filter(([ms]) => ms > 3700);
		assert.ok(level.length >= 6 && level.every(([, angle, read]) => angle === 0 && Math.abs(read) <= 1), JSON.stringify(level));
		assert.ok(settled.length >= 10 && settled.every(([, angle, read]) => angle === 60 && Math.abs(read - tilt.end) <= 1), JSON.stringify(settled));
		const device = report.boards['pcb'].devices!['U2'];
		assert.deepStrictEqual([device.address, device.senses!['acceleration'].scale, device.senses!['acceleration'].bandwidth], [0x68, 16384, 44]);
		assert.ok(device.senses!['acceleration'].readings > 4000, String(device.senses!['acceleration'].readings));
		// The display at the end: TILT and the tilt the firmware read last, pixel for pixel.
		const picture = Buffer.from(await fs.readFile(join(folder, 'shots/screen.png')));
		const shown = [-1, 0, 1].map(step => Math.round(tilt.end) + step).find(read =>
			picture.equals(Buffer.from(encodeBaseHalfWorldPng(drawBaseHalfBoardDisplayPicture({ rows: 64, pages: panel(read), strength: 0xcf / 255, version: 0 }), raw => deflateSync(raw)))));
		assert.ok(shown !== undefined && settled.some(([, , read]) => read === shown), `the display shows no tilt within a degree of ${tilt.end}`);
		assert.deepStrictEqual([report.boards['pcb'].displays!['U3'].on, report.boards['pcb'].displays!['U3'].lit], [true, true]);
	});

	test('a picture of the run from above draws the display on the case\'s top with its pixels as the panel\'s own picture of the same moment has them, dark before the firmware lit it (criterion 60, D214)', async () => {
		// Level, before the servo moves at 0.5 s: the case's top faces up, and the panel of 44 by 22 mm lies on it, its top toward y. The
		// case alone frames the picture, 72 by 48 mm in 720 by 480 points: 8.4 points a millimetre, and 2.89 a pixel of the panel.
		const shots = [
			{ at: 0, out: 'shown/0.png', view: 'top', size: [720, 480], objects: ['case'] }, { at: 0.45, out: 'shown/0.45.png', view: 'top', size: [720, 480], objects: ['case'] },
			{ at: 0.45, part: 'pcb.U3', out: 'shown/panel.png' }
		];
		const { exitCode, report } = await run({ run: 'tilt.world.json', for: 0.5, every: 0.05, pictures: shots });
		assert.deepStrictEqual([exitCode, report.written], [0, ['shown/0.png', 'shown/0.45.png', 'shown/panel.png']], report.error);
		// The case stands where the servo's dead band holds it, within a degree of level: the panel and the frame of the picture turn with it
		// about the hinge, 10 mm under the panel.
		const turned = report.joints['tilt'].samples[9] as number * Math.PI / 180;
		assert.ok(Math.abs(turned) < Math.PI / 180, String(turned));
		const across = (y: number, z: number) => y * Math.cos(turned) - (z - 40) * Math.sin(turned);
		const ends = [[-24, 36], [-24, 50], [24, 36], [24, 50]].map(([y, z]) => across(y, z));
		const [low, high] = [Math.min(...ends), Math.max(...ends)];
		const scale = Math.min(720 * 0.84 / 72, 480 * 0.84 / (high - low));
		const decoded = async (file: string, width: number) => {
			const png = await fs.readFile(join(folder, file));
			const raw = inflateSync(png.subarray(41, 41 + png.readUInt32BE(33)));
			return (x: number, y: number) => raw[Math.floor(y) * (width * 4 + 1) + 1 + Math.floor(x) * 4];
		};
		const [world, start, panel] = [await decoded('shown/0.45.png', 720), await decoded('shown/0.png', 720), await decoded('shown/panel.png', 512)];
		// The middle of each pixel of the panel, in points of the picture of the world, and in those of the panel's own, four a pixel.
		const middle = (column: number, row: number) => [360 + (-22 + (column + 0.5) * 44 / 128) * scale, 240 - (across(11 - (row + 0.5) * 22 / 64, 50.1) - (low + high) / 2) * scale] as const;
		let lit = 0;
		const differ: string[] = [];
		const dark: string[] = [];
		for (let row = 0; row < 64; row++) {
			for (let column = 0; column < 128; column++) {
				const own = panel(column * 4 + 1, row * 4 + 1) > 100;
				const drawn = world(...middle(column, row)) > 100;
				lit += own ? 1 : 0;
				if (own !== drawn) {
					differ.push(`${column},${row}`);
				}
				if (start(360 + (-22 + (column + 0.5) * 44 / 128) * 8.4, 240 - (11 - (row + 0.5) * 22 / 64) * 8.4) !== 0) {
					dark.push(`${column},${row}`);
				}
			}
		}
		// The firmware had written TILT and the tilt by then, and every pixel of the world's picture is as the panel's own has it.
		assert.ok(lit > 100, String(lit));
		assert.deepStrictEqual(differ.slice(0, 5), []);
		// At the start the panel is drawn dark: the firmware has not lit it.
		assert.deepStrictEqual(dark.slice(0, 5), []);
	});

	test('the chip reads in its own directions: without "axes" its x is the case\'s, along the turn\'s axis, and the firmware reads no tilt (criterion 46)', async () => {
		const { report } = await run({ run: 'level.world.json', for: 2 });
		assert.ok(report.joints['tilt'].end > 25, String(report.joints['tilt'].end));
		const lines = said(report);
		assert.ok(lines.length > 20 && lines.every(([, , read]) => Math.abs(read) <= 1), JSON.stringify(lines));
	});

	test('a sense of the chip with "noise", and one of a part of registers that senses nothing, are refused in words, and the same request gives the same report (criterion 46)', async () => {
		const noisy = await run({ run: 'noisy.world.json', for: 1 });
		assert.strictEqual(noisy.exitCode, 1);
		assert.match(noisy.report.error!, /^senses\[0\]: "pcb\.U2" is a sensor chip, whose readings have its own rate, filter, noise, and delay, from its part, and which reads its three axes at once, in its own directions on the object, "axes": leave out "noise"\.$/);
		assert.match((await run({ run: 'plain.world.json', for: 1 })).report.error!, /^senses\[0\]: "pcb\.U2" is a part of registers that senses nothing: a sensor chip gives its "senses" in its model or its part file\.$/);
		const once = await run({ run: 'tilt.world.json', for: 1.5 });
		const again = await run({ run: 'tilt.world.json', for: 1.5 });
		assert.strictEqual(JSON.stringify(again.report), JSON.stringify(once.report));
	});
});
