/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from '../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BASEHALF_BOARD_RUN_NOT_MODELLED_GIVEN } from '../../common/basehalfBoardGiven.js';
import { IBaseHalfBoardRunReport } from '../../common/basehalfBoardRun.js';
import { runBaseHalfBoardCommand } from '../../node/basehalfBoardCommand.js';
import { TMP36_PART } from '../common/basehalfBoardTestPartFiles.js';
import { INPUTS_FIRMWARE } from './basehalfBoardGivenFirmware.js';

/**
 * Every sensor of a board alone takes what it reads over the run, in one
 * form (docs/specs/board-running.md, "The command for agents", criterion
 * 125, D210): an analog soil probe its moisture, a potentiometer its wiper,
 * and an encoder its cycles, each an expression of the time, read by a
 * firmware the Arduino command line built, which says what it read every
 * 10 ms; the report says what was given. A sensor of temperature reads what
 * the run works out, the air given over time and a body that follows it
 * (criterion 129).
 */
suite('BaseHalf boards: every sensor of a board alone takes what it reads over the run (D210)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let folder: string;

	/**
	 * The test's board: 5 V, an ATmega328P at 16 MHz, a capacitive soil probe as this test writes it (2.95 V at 0% and 1.40 V at
	 * 100%, its output in volts) on PC0, a potentiometer of 10 kΩ from the ground at pad 1 to 5 V at pad 3 on PC1, an encoder on PD2
	 * and PD3 with its common contact on the ground, a key on PD4, and a test point of the serial port.
	 */
	const board = JSON.stringify({
		board: 1,
		outline: { rect: [60, 40], round: 2 },
		parts: [
			{ name: 'J1', footprint: 'pinrow2', at: [-26, 0], rotate: 90, value: 'supply 5 V', pins: { VCC: 1, GND: 2 }, model: { is: 'supply', volts: { VCC: 5, GND: 0 } } },
			{ name: 'U1', footprint: 'tqfp32', at: [-6, 0], value: 'ATmega328P', pins: { GND: 3, VCC: 4, PD2: 32, PD3: 1, PD4: 2, PC0: 23, PC1: 24, PD0: 30, PD1: 31 }, model: { is: 'atmega328p', clock: 16000000, firmware: 'inputs.hex' } },
			{ name: 'U5', footprint: 'pinrow3', at: [16, 10], value: 'soil probe', pins: { VCC: 1, GND: 2, OUT: 3 }, model: { is: 'sensor', senses: 'moisture', unit: '%', curve: [[0, 2.95], [100, 1.4]] } },
			{ name: 'RV1', footprint: 'pinrow3', at: [16, 0], value: '10k', model: 'potentiometer' },
			{ name: 'ENC1', footprint: 'pinrow3', at: [16, -10], value: 'encoder', pins: { A: 1, C: 2, B: 3 }, model: 'encoder' },
			{ name: 'SW1', footprint: 'pinrow2', at: [6, -14], value: 'key', model: 'button' },
			{ name: 'TP1', footprint: 'pinrow2', at: [24, 14], value: 'serial' }
		],
		nets: [
			{ name: '5V', pins: ['J1.VCC', 'U1.VCC', 'U5.VCC', 'RV1.3'] },
			{ name: 'GND', pins: ['J1.GND', 'U1.GND', 'U5.GND', 'RV1.1', 'ENC1.C', 'SW1.2'] },
			{ name: 'PROBE', pins: ['U1.PC0', 'U5.OUT'] },
			{ name: 'KNOB', pins: ['U1.PC1', 'RV1.2'] },
			{ name: 'ENCA', pins: ['U1.PD2', 'ENC1.A'] },
			{ name: 'ENCB', pins: ['U1.PD3', 'ENC1.B'] },
			{ name: 'KEY', pins: ['U1.PD4', 'SW1.1'] },
			{ name: 'RX', pins: ['U1.PD0', 'TP1.1'] },
			{ name: 'TX', pins: ['U1.PD1', 'TP1.2'] }
		]
	}, undefined, '\t');

	/**
	 * The board of the temperatures: the same chip and firmware, a TMP36 in the air on PC0, and on PC1 a sensor of temperature on a body of
	 * 1 J/K that loses 1 W/K to the air, its time constant 1 s, whose reading the test gives a delay of 0.1 s.
	 */
	const thermo = JSON.stringify({
		board: 1,
		outline: { rect: [60, 40], round: 2 },
		bodies: { room: { capacity: 1, loss: 1 } },
		parts: [
			{ name: 'J1', footprint: 'pinrow2', at: [-26, 0], rotate: 90, value: 'supply 5 V', pins: { VCC: 1, GND: 2 }, model: { is: 'supply', volts: { VCC: 5, GND: 0 } } },
			{ name: 'U1', footprint: 'tqfp32', at: [-6, 0], value: 'ATmega328P', pins: { GND: 3, VCC: 4, PC0: 23, PC1: 24, PD0: 30, PD1: 31 }, model: { is: 'atmega328p', clock: 16000000, firmware: 'inputs.hex' } },
			{ name: 'U5', footprint: 'pinrow3', at: [16, 10], value: 'TMP36', pins: { VCC: 1, OUT: 2, GND: 3 }, model: { file: 'parts/TMP36.part.json' } },
			{ name: 'U7', footprint: 'pinrow3', at: [16, 0], value: 'sensor on the room', pins: { VCC: 1, OUT: 2, GND: 3 }, model: { is: 'sensor', senses: 'temperature', body: 'room', delay: 0.1, curve: [[-40, 0.1], [125, 1.75]] } },
			{ name: 'TP1', footprint: 'pinrow2', at: [24, 14], value: 'serial' }
		],
		nets: [
			{ name: '5V', pins: ['J1.VCC', 'U1.VCC', 'U5.VCC', 'U7.VCC'] },
			{ name: 'GND', pins: ['J1.GND', 'U1.GND', 'U5.GND', 'U7.GND'] },
			{ name: 'AIR', pins: ['U1.PC0', 'U5.OUT'] },
			{ name: 'ROOM', pins: ['U1.PC1', 'U7.OUT'] },
			{ name: 'RX', pins: ['U1.PD0', 'TP1.1'] },
			{ name: 'TX', pins: ['U1.PD1', 'TP1.2'] }
		]
	}, undefined, '\t');

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-board-given-'));
		await fs.writeFile(join(folder, 'inputs.hex'), INPUTS_FIRMWARE);
		await fs.writeFile(join(folder, 'inputs.board.json'), board);
		await fs.mkdir(join(folder, 'parts'));
		await fs.writeFile(join(folder, 'parts', 'TMP36.part.json'), TMP36_PART);
		await fs.writeFile(join(folder, 'thermo.board.json'), thermo);
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	const run = async (request: object) => {
		const result = await runBaseHalfBoardCommand(JSON.stringify(request), folder);
		return { exitCode: result.exitCode, report: result.output as IBaseHalfBoardRunReport & { readonly error?: string } };
	};
	/** Each line the firmware said every 10 ms: its millis(), A0's and A1's readings, the encoder's edges, and its detents. */
	const lines = (report: IBaseHalfBoardRunReport) => report.serial[0].text.split(/\r?\n/).filter(line => line.startsWith('T ')).map(line => {
		const [, ms, , a, , b, , e, , d] = line.split(' ');
		return { ms: Number(ms), a: Number(a), b: Number(b), e: Number(e), d: Number(d) };
	});
	/** What the probe's curve gives at a moisture, read by the ADC against 5 V in 1024 steps, by hand. */
	const probe = (moisture: number) => Math.floor((2.95 + (1.4 - 2.95) * Math.min(100, Math.max(0, moisture)) / 100) / 5 * 1024 + 1e-9);

	test('a probe, a wiper, and an encoder each take what the request gives over the run, and the firmware reads them at each moment (criterion 125)', async () => {
		const request = { run: 'inputs.board.json', for: 1, sense: { U5: { moisture: '60 - 20 * t' }, RV1: { wiper: '0.5 + 0.4 * sin(36 * t)' }, ENC1: { cycles: '20 * t' } } };
		const { exitCode, report } = await run(request);
		assert.strictEqual(report.error, undefined, report.error);
		assert.deepStrictEqual([exitCode, report.ok, report.findings], [0, true, []]);
		const said = lines(report);
		assert.ok(said.length >= 95, String(said.length));
		for (const { ms, a, b, e, d } of said) {
			const t = ms / 1000;
			// The probe read within one step of its curve at the moisture of the moment, given at each millisecond; millis() is at most a
			// millisecond behind the run's time, in which the moisture moves by 0.02%.
			assert.ok(Math.abs(a - probe(60 - 20 * t)) <= 1, `${ms} ms: A0 read ${a}, and the curve gives ${probe(60 - 20 * t)}`);
			// The wiper divides 5 V: it reads 1024 times its place, within a step and the millisecond of the line.
			const wiper = 0.5 + 0.4 * Math.sin(36 * t * Math.PI / 180);
			assert.ok(Math.abs(b - wiper * 1024) <= 2, `${ms} ms: A1 read ${b} for a wiper at ${wiper}`);
			// 20 cycles a second are 80 edges, each at its own time; one detent a cycle.
			assert.ok(Math.abs(e - 80 * t) <= 1.5 && Math.abs(d - 20 * t) <= 1, `${ms} ms: ${e} edges and ${d} detents for ${20 * t} cycles`);
		}
		assert.deepStrictEqual(report.given, {
			U5: { moisture: { unit: '%', start: 60, end: 40, least: 40, most: 60 } },
			RV1: { wiper: { start: 0.5, end: Number((0.5 + 0.4 * Math.sin(36 * Math.PI / 180)).toFixed(6)), least: 0.5, most: Number((0.5 + 0.4 * Math.sin(36 * Math.PI / 180)).toFixed(6)) } },
			ENC1: { cycles: { end: 20, edges: 80 } }
		});
		assert.ok(report.notModelled.endsWith(BASEHALF_BOARD_RUN_NOT_MODELLED_GIVEN), report.notModelled);
		// The same request gives the same report.
		assert.strictEqual(JSON.stringify((await run(request)).report), JSON.stringify(report));
	});

	test('an encoder that passes more than a quarter of a cycle in a millisecond loses no edge (criterion 125)', async () => {
		// 400 cycles a second are 1,600 edges, one each 0.625 ms: each comes at its own time, and the firmware counts every one.
		const { report } = await run({ run: 'inputs.board.json', for: 0.5, sense: { ENC1: { cycles: '400 * t' } } });
		assert.deepStrictEqual([report.ok, report.findings], [true, []]);
		const last = lines(report).at(-1)!;
		assert.ok(Math.abs(last.e - 1600 * last.ms / 1000) <= 2, JSON.stringify(last));
		assert.deepStrictEqual(report.given!['ENC1'], { cycles: { end: 200, edges: 800 } });
		// Turned back, it counts down by the same edges.
		const back = await run({ run: 'inputs.board.json', for: 0.5, sense: { ENC1: { cycles: '-100 * t' } } });
		const end = lines(back.report).at(-1)!;
		assert.ok(Math.abs(end.e + 400 * end.ms / 1000) <= 2 && Math.abs(end.d + 100 * end.ms / 1000) <= 1, JSON.stringify(end));
	});

	test('what a part cannot take is refused in words that say what it reads (criterion 128)', async () => {
		const refused = async (sense: object) => (await run({ run: 'inputs.board.json', for: 0.1, sense })).report.error;
		assert.match((await refused({ SW1: { closed: 1 } }))!, /"SW1" what it reads, and it is a part that reads nothing a run is given: the parts that read what is given are "U5", "RV1", "ENC1"/);
		assert.match((await refused({ U5: { distance: 1 } }))!, /"U5" "distance", which it does not read: it reads "moisture"/);
		assert.match((await refused({ U5: { moisture: [1, 2] } }))!, /"U5" its "moisture" as one number, or an expression in quotes/);
		assert.match((await refused({ RV1: { wiper: 'knob / 270' } }))!, /names "knob": an expression of what a part reads names the time "t" alone/);
		assert.match((await refused({ ENC1: { cycles: '20 * (t' } }))!, /cannot be worked out/);
		assert.match((await refused({ U9: { moisture: 1 } }))!, /"U9" what it reads, and it is no part of the board/);
	});

	test('a TMP36 reads the air given over the run, and a sensor on a body the body as it follows the air, 0.1 s late, through their curves (criterion 129)', async () => {
		const { exitCode, report } = await run({ run: 'thermo.board.json', for: 1, ambient: '20 + 10 * t' });
		assert.strictEqual(report.error, undefined, report.error);
		assert.deepStrictEqual([exitCode, report.ok, report.findings], [0, true, []]);
		// A TMP36 gives 750 mV at 25 degrees and 10 mV a degree: 0.5 V + 0.01 V a degree, which the ADC reads against 5 V in 1024 steps.
		const counts = (celsius: number) => Math.floor((0.5 + 0.01 * celsius) / 5 * 1024 + 1e-9);
		// The body of 1 J/K and 1 W/K follows the air that rises 10 degrees a second from 20: 20 + 10 (t - 1 + e^-t).
		const body = (t: number) => t <= 0 ? 20 : 20 + 10 * (t - 1 + Math.exp(-t));
		const said = lines(report);
		assert.ok(said.length >= 95, String(said.length));
		for (const { ms, a, b } of said) {
			const t = ms / 1000;
			assert.ok(Math.abs(a - counts(20 + 10 * t)) <= 1, `${ms} ms: A0 read ${a}, and the TMP36 gives ${counts(20 + 10 * t)} for the air`);
			assert.ok(Math.abs(b - counts(body(t - 0.1))) <= 1, `${ms} ms: A1 read ${b}, and the body 0.1 s before gives ${counts(body(t - 0.1))}`);
		}
		// The run works the temperatures out, and nothing was given.
		assert.deepStrictEqual([report.given, report.heat?.bodies['room'].end], [undefined, Math.round(body(1) * 100) / 100]);
		const refused = async (sense: object) => (await run({ run: 'thermo.board.json', for: 0.1, sense })).report.error;
		assert.strictEqual(await refused({ U5: { temperature: 30 } }), '"sense" gives "U5" what it reads, and it reads the temperature of the air around its board, which the run works out: the air over the run is "ambient", as "ambient": "20 + 0.01 * t".');
		assert.match((await refused({ U7: { temperature: 30 } }))!, /reads the temperature of its body "room", which the run works out/);
	});
});
