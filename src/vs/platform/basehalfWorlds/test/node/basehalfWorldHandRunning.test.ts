/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from '../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BASEHALF_BOARD_RUN_NOT_MODELLED_GIVEN } from '../../../basehalfBoards/common/basehalfBoardGiven.js';
import { IBaseHalfWorldRunHand, IBaseHalfWorldRunReport } from '../../../basehalfBoards/common/basehalfWorldRun.js';
import { TMP36_PART } from '../../../basehalfBoards/test/common/basehalfBoardTestPartFiles.js';
import { MPU6050_PART } from '../../../basehalfBoards/test/common/basehalfBoardTestSensorChips.js';
import { IMU_FIRMWARE, INPUTS_FIRMWARE } from '../../../basehalfBoards/test/node/basehalfBoardGivenFirmware.js';
import { baseHalfWorldHandPath } from '../../common/basehalfWorldHand.js';
import { runBaseHalfWorldCommand } from '../../node/basehalfWorldCommand.js';

/**
 * A person's hand on a running world, and what the world does not model
 * given to it, read by firmware the Arduino command line built
 * (docs/specs/world-running.md, criteria 48, 49, 51 to 53, and 55 to 57,
 * D210): a hand turns an encoder's knob, a finger presses a key along its
 * travel until the mechanism closes its switch, a soil probe reads a
 * moisture given as an expression of the time and of a joint, an IMU takes
 * both its accelerometer and its gyroscope from the world, and an encoder
 * passes more than a quarter of a cycle in a millisecond without losing an
 * edge.
 */
suite('BaseHalf worlds: a person\'s hand and what the world does not model, read by firmware (D210)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(240000);

	let folder: string;

	/**
	 * The test's board (as running a board's test of criterion 132 has it): 5 V, an ATmega328P at 16 MHz, a capacitive soil probe as
	 * this test writes it (2.95 V at 0% and 1.40 V at 100%) on PC0, a potentiometer of 10 kΩ on PC1, an encoder on PD2 and PD3, a key
	 * on PD4, and a test point of the serial port.
	 */
	const board = {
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
	};
	/**
	 * A panel with the board under it, an encoder's knob of aluminium on a shaft without ends, whose detents rest in the middle of the
	 * quarter both contacts are open in, an eighth of a cycle on, and a key of PLA on a slide of 4 mm held up by a spring of 0.075 N/mm
	 * that gives 0.3 N at rest, its switch operating 2 mm down, the spring damped near critically for the key's 3.2 g, as a key switch's
	 * stem damps it; no gravity, so the spring's own figures alone push back. `cycles` is how many cycles the encoder makes a turn.
	 */
	const panel = (change: (world: Record<string, unknown>) => void = () => { }, cycles = 20) => {
		const world: Record<string, unknown> = {
			world: 1,
			gravity: [0, 0, 0],
			parameters: { knob: 0, k: { value: 0, range: [-4, 0] }, valve: { value: 0, range: [0, 10] } },
			objects: [
				{ name: 'case', color: '#333333', steps: [{ name: 'shell', do: 'box', from: [-40, -30, -10], to: [40, 30, 0] }] },
				{ name: 'pcb', board: 'inputs.board.json', at: [0, 0, -8] },
				{ name: 'knob', color: '#aaaaaa', density: 2.7, friction: { static: 0.61, dynamic: 0.47 }, turn: { around: 'z', at: [20, 0, 0], angle: 'knob' }, steps: [{ name: 'cap', do: 'cylinder', from: [20, 0, 1], to: [20, 0, 14], radius: 10 }] },
				{ name: 'key', color: '#eeeeee', density: 1.24, friction: 0.5, at: [-20, 0, 'k'], steps: [{ name: 'cap', do: 'box', from: [-9, -9, 10], to: [9, 9, 18] }] },
				{ name: 'valve', color: '#2266aa', density: 1.24, friction: 0.5, at: ['valve', 25, 0], steps: [{ name: 'slider', do: 'box', from: [-5, -3, 1], to: [5, 3, 6] }] }
			],
			springs: [{ objects: ['case', 'key'], from: [-20, 0, 0], to: [-20, 0, 10], rate: 0.075, length: 14, damping: 0.001 }],
			senses: [{ part: 'pcb.ENC1', cycles: `knob / 360 * ${cycles} + 0.125` }, { part: 'pcb.SW1', closed: 'k <= -2' }],
			controls: [{ object: 'key', part: 'pcb.SW1' }]
		};
		change(world);
		return JSON.stringify(world, undefined, '\t');
	};

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-world-hand-run-'));
		await fs.writeFile(join(folder, 'inputs.hex'), INPUTS_FIRMWARE);
		await fs.writeFile(join(folder, 'inputs.board.json'), JSON.stringify(board, undefined, '\t'));
		await fs.writeFile(join(folder, 'panel.world.json'), panel());
		await fs.writeFile(join(folder, 'fine.world.json'), panel(undefined, 30));
		// A key held up by a spring of 1.5 N/mm and 16 mm free, 9 N at rest, 12 N where its switch operates, and 15 N at its bottom.
		await fs.writeFile(join(folder, 'stiff.world.json'), panel(world => world.springs = [{ objects: ['case', 'key'], from: [-20, 0, 0], to: [-20, 0, 10], rate: 1.5, length: 16, damping: 0.004 }]));
		// The key's switch with no sense of the world: what closes it is not said.
		await fs.writeFile(join(folder, 'unsensed.world.json'), panel(world => world.senses = [{ part: 'pcb.ENC1', cycles: 'knob / 360 * 20 + 0.125' }]));
		// The key on a pad that stands, whose switch a touch closes: a person's push on the pad presses it.
		await fs.writeFile(join(folder, 'pad.world.json'), panel(world => {
			world.objects = [...(world.objects as object[]).slice(0, 3), { name: 'pad', color: '#eeeeee', steps: [{ name: 'cap', do: 'box', from: [-29, -9, 0], to: [-11, 9, 4] }] }];
			world.springs = [];
			world.senses = [{ part: 'pcb.SW1', touch: 'pad', force: 0.5 }];
			world.controls = [];
		}));
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	const run = async (request: object) => {
		const result = await runBaseHalfWorldCommand(JSON.stringify(request), folder);
		return { exitCode: result.exitCode, report: result.output as IBaseHalfWorldRunReport & { readonly error?: string } };
	};
	const text = (report: IBaseHalfWorldRunReport) => report.boards['pcb'].serial[0].text.split(/\r?\n/);
	/** Each line the firmware said every 10 ms: its millis(), A0's and A1's readings, the encoder's edges, and its detents. */
	const lines = (report: IBaseHalfWorldRunReport) => text(report).filter(line => line.startsWith('T ')).map(line => {
		const [, ms, , a, , b, , e, , d] = line.split(' ');
		return { ms: Number(ms), a: Number(a), b: Number(b), e: Number(e), d: Number(d) };
	});
	/** The key's changes the firmware timed, by micros(), which counts from the core's start some 0.15 ms after the chip's. */
	const keys = (report: IBaseHalfWorldRunReport) => text(report).filter(line => line.startsWith('KEY ')).map(line => line.split(' ')).map(([, way, us]) => [way, Number(us) / 1e6] as const);
	type Grip = Extract<IBaseHalfWorldRunHand, { readonly at: number; readonly start: number }>;

	test('a hand turns an encoder\'s knob a turn and back, and the firmware counts its 20 detents and 80 edges, and back to 0 (criterion 48)', async () => {
		const { exitCode, report } = await run({ run: 'panel.world.json', for: 2.6, every: 0.01, hand: [{ at: 0.2, move: 'knob', by: 360, in: 1 }, { at: 1.4, move: 'knob', to: 0, in: 1 }] });
		assert.strictEqual(report.error, undefined, report.error);
		assert.deepStrictEqual([exitCode, report.ok, report.findings], [0, true, []]);
		// Along the path of least jerk within 0.1 degree.
		report.joints['knob'].samples.forEach((value, index) => {
			const t = index * 0.01;
			const path = t < 1.4 ? baseHalfWorldHandPath(0, 360, 0.2, 1, t).value : baseHalfWorldHandPath(360, 0, 1.4, 1, t).value;
			assert.ok(Math.abs(value - path) < 0.1, `${t} s: ${value} against ${path}`);
		});
		const said = lines(report);
		const at = (ms: number) => said.find(line => line.ms >= ms)!;
		assert.deepStrictEqual([at(1300).e, at(1300).d], [80, 20]);
		assert.deepStrictEqual([said.at(-1)!.e, said.at(-1)!.d], [0, 0]);
		assert.deepStrictEqual(report.senses!['pcb.ENC1'], { is: 'cycles', end: 0.125, edges: 160 });
		const turned = report.hand as Grip[];
		assert.deepStrictEqual(turned.map(grip => [grip.move, grip.at, grip.to, grip.reached, grip.until]), [['knob', 0.2, 360, 1.2, 1.4], ['knob', 1.4, 0, 2.4, 2.6]]);
	});

	test('a finger presses a key along its travel until the mechanism closes its switch at 2 mm, at half its path, and lets it go; the firmware reads both (criterion 49)', async () => {
		const { report } = await run({ run: 'panel.world.json', for: 0.6, press: [{ part: 'key', at: 0.3, for: 0.1, in: 0.04 }] });
		assert.deepStrictEqual([report.ok, report.findings, report.presses], [true, [], [{ part: 'pcb.SW1', at: 0.3, changed: true }]]);
		// The path passes 2 mm at its middle, 0.32 s, and the board takes it at the end of the physics' millisecond.
		const sensed = report.senses!['pcb.SW1'] as { readonly closed: readonly (readonly [number, number])[] };
		assert.ok(Math.abs(sensed.closed[0][0] - 0.32) <= 0.0015, JSON.stringify(sensed));
		const [down, up] = keys(report);
		assert.ok(down[0] === 'DOWN' && up[0] === 'UP' && Math.abs(down[1] - sensed.closed[0][0]) < 0.0005 && Math.abs(up[1] - sensed.closed[0][1]) < 0.0005, JSON.stringify([down, up, sensed]));
		// The finger held it at its bottom with the spring's 0.6 N.
		const press = report.hand![0] as Grip;
		assert.deepStrictEqual([press.press, press.joint, press.start, press.to, press.reached, press.until, press.unit], ['key', 'k', 0, -4, 0.34, 0.4, 'N']);
		assert.ok(Math.abs(press.force - 0.6) <= 0.006, JSON.stringify(press));
		// A person's finger, as fast as its 40 N moves the key: the switch closes within 2 ms.
		const quick = await run({ run: 'panel.world.json', for: 0.5, press: [{ part: 'pcb.SW1', at: 0.3, for: 0.05 }] });
		const closed = (quick.report.senses!['pcb.SW1'] as { readonly closed: readonly (readonly [number, number])[] }).closed;
		assert.ok(closed.length === 1 && closed[0][0] - 0.3 <= 0.002 && quick.report.presses![0].changed, JSON.stringify(closed));
		assert.deepStrictEqual([(quick.report.hand![0] as Grip).most, (quick.report.hand![0] as Grip).typical, quick.report.notes], [40, 'a person\'s 40 N', undefined]);
	});

	test('a key stiffer than a push button is made, 12 N at its switch and 15 N at its bottom, closes under a person\'s finger, and the notes say it (criterion 49)', async () => {
		const { report } = await run({ run: 'stiff.world.json', for: 0.5, press: [{ part: 'key', at: 0.1, for: 0.2 }] });
		assert.deepStrictEqual([report.ok, report.findings, report.presses, keys(report).map(([way]) => way)], [true, [], [{ part: 'pcb.SW1', at: 0.1, changed: true }], ['DOWN', 'UP']]);
		// Held at its bottom, its spring 6 mm long, 10 mm short of its 16 mm, less the grip's give of 0.1 mm at 40 N: 1.5 (10 - d) = 400 d,
		// 14.94 N.
		const press = report.hand![0] as Grip;
		assert.ok(Math.abs(press.force - 1.5 * 10 * 400 / 401.5) <= 0.15, JSON.stringify(press));
		assert.deepStrictEqual(report.notes, ['A finger held "key" at the end of its travel with 14.9 N, above the 11 N a push button pressed by one finger should resist (HFDS 2003, chapter 6, Exhibit 6.1.5.8.1, p. 6-34): a person presses it, and it is stiffer than a push button is made.']);
	});

	test('a finger too weak for the key\'s spring at 2 mm does not close its switch, and is held (criterion 49)', async () => {
		const { report } = await run({ run: 'panel.world.json', for: 0.8, press: [{ part: 'key', at: 0.1, for: 0.5, in: 0.04, most: 0.4 }] });
		assert.deepStrictEqual([report.presses, keys(report)], [[{ part: 'pcb.SW1', at: 0.1, changed: false }], []]);
		assert.deepStrictEqual(report.findings.map(finding => [finding.kind, finding.where]), [['stalled', 'key']]);
		assert.match(report.findings[0].message, /The hand that presses "key" moves the joint "k" is held/);
	});

	test('a control on a joint whose switch no sense of the world closes is refused in words (criterion 49)', async () => {
		assert.match((await run({ run: 'unsensed.world.json', for: 0.2 })).report.error!, /controls\[0\]: "key" moves on its joint "k", so a press moves it along its travel as a finger does, and what closes "pcb.SW1" is the mechanism: give the switch a sense of the world, a "closed" condition of "k" at its actuation point from its data sheet/);
	});

	test('a person\'s push on a pad that stands is read by a touch of it, and a joint an actuator drives takes no hand (criteria 51, 52)', async () => {
		const { report } = await run({ run: 'pad.world.json', for: 0.5, hand: [{ at: 0.1, push: 'pad', force: [0, 0, -2], for: 0.2 }] });
		assert.deepStrictEqual([report.ok, (report.senses!['pcb.SW1'] as { readonly closed: unknown }).closed], [true, [[0.101, 0.301]]]);
		assert.deepStrictEqual(keys(report).map(([way]) => way), ['DOWN', 'UP']);
		// A motor of the board's own drives the knob.
		await fs.writeFile(join(folder, 'motor.board.json'), JSON.stringify({ ...board, parts: [...board.parts, { name: 'M1', footprint: 'pinrow2', at: [0, 14], value: 'motor', model: 'motor' }], nets: [...board.nets.slice(0, 1).map(net => ({ ...net, pins: [...net.pins, 'M1.1'] })), ...board.nets.slice(1).map(net => net.name === 'GND' ? { ...net, pins: [...net.pins, 'M1.2'] } : net)] }));
		await fs.writeFile(join(folder, 'driven.world.json'), panel(world => {
			(world.objects as Record<string, unknown>[])[1].board = 'motor.board.json';
			world.drives = [{ part: 'pcb.M1', joint: 'knob', per: 360 }];
		}));
		assert.match((await run({ run: 'driven.world.json', for: 0.2, hand: [{ at: 0.1, move: 'knob', by: 90 }] })).report.error!, /hand\[0\]: "knob" is driven by pcb.M1, and its joint is the actuator's: a hand moves a joint that no actuator drives/);
	});

	test('an encoder that passes more than a quarter of a cycle in a millisecond gives every edge: ten turns in a second of an encoder of 30 cycles a turn (criterion 56)', async () => {
		// 300 cycles in a second along the path of least jerk, 562 a second at its fastest: 2,250 edges a second.
		const { report } = await run({ run: 'fine.world.json', for: 1.3, hand: [{ at: 0.1, move: 'knob', by: 3600, in: 1 }] });
		assert.deepStrictEqual([report.ok, report.findings], [true, []]);
		const last = lines(report).at(-1)!;
		assert.deepStrictEqual([last.e, last.d], [1200, 300]);
		const encoder = report.senses!['pcb.ENC1'] as { readonly end: number; readonly edges: number };
		assert.ok(encoder.edges === 1200 && Math.abs(encoder.end - 300.125) < 1e-4, JSON.stringify(encoder));
	});

	test('a soil probe reads a moisture the request gives as an expression of the time and of a joint a hand moves, through its curve (criterion 53)', async () => {
		const moisture = '20 + 3 * valve + 10 * t';
		const { report } = await run({ run: 'panel.world.json', for: 2, hand: [{ at: 0.5, move: 'valve', to: 10, in: 1 }], sense: { 'pcb.U5': { moisture } } });
		assert.strictEqual(report.error, undefined, report.error);
		assert.deepStrictEqual([report.ok, report.findings], [true, []]);
		const probe = (percent: number) => Math.floor((2.95 + (1.4 - 2.95) * percent / 100) / 5 * 1024 + 1e-9);
		for (const { ms, a } of lines(report)) {
			const t = ms / 1000;
			const valve = baseHalfWorldHandPath(0, 10, 0.5, 1, t).value;
			assert.ok(Math.abs(a - probe(20 + 3 * valve + 10 * t)) <= 1, `${ms} ms: A0 read ${a}, the curve ${probe(20 + 3 * valve + 10 * t)}`);
		}
		const given = report.boards['pcb'].given!['U5']['moisture'] as { readonly unit: string; readonly start: number; readonly end: number };
		// At the end 20 + 3 * 10 + 10 * 2, the valve where the hand holds it at its end, within the solver's millionths of a millimetre.
		assert.ok(given.unit === '%' && given.start === 20 && Math.abs(given.end - 70) < 1e-4, JSON.stringify(given));
		assert.ok(report.boards['pcb'].notModelled.endsWith(BASEHALF_BOARD_RUN_NOT_MODELLED_GIVEN));
		// What the world senses of a part is the world's.
		assert.match((await run({ run: 'panel.world.json', for: 0.2, sense: { 'pcb.ENC1': { cycles: '20 * t' } } })).report.error!, /"sense" gives "pcb.ENC1" its "cycles", which senses\[0\] of the world sets/);
		assert.match((await run({ run: 'panel.world.json', for: 0.2, sense: { 'pcb.U5': { moisture: 'soil + t' } } })).report.error!, /names "soil": an expression of what a part reads names the time "t" and the world's parameters/);
	});

	test('the same request with a hand, a press, given quantities, and the air over time gives the same report, byte for byte (criterion 57)', async () => {
		const request = { run: 'panel.world.json', for: 1, ambient: '20 + 0.5 * t', hand: [{ at: 0.2, move: 'knob', by: 180, in: 0.5 }], press: [{ part: 'key', at: 0.4, for: 0.1 }], sense: { 'pcb.U5': { moisture: '50 + 10 * t' }, 'pcb.RV1': { wiper: '0.2 + 0.5 * t' } } };
		const first = await run(request);
		assert.strictEqual(first.report.error, undefined, first.report.error);
		assert.strictEqual(JSON.stringify((await run(request)).report), JSON.stringify(first.report));
		assert.deepStrictEqual(Object.keys(first.report.boards['pcb'].given!), ['U5', 'RV1']);
	});

	test('in a world whose air is given over time, a TMP36 reads the air and a sensor on a body of the board reads the body, through their curves (criterion 58)', async () => {
		await fs.mkdir(join(folder, 'parts'), { recursive: true });
		await fs.writeFile(join(folder, 'parts', 'TMP36.part.json'), TMP36_PART);
		// The board of the temperatures of running a board's criterion 136: a TMP36 in the air on PC0, and on PC1 a sensor on a body of
		// 1 J/K that loses 1 W/K, its reading 0.1 s late.
		await fs.writeFile(join(folder, 'thermo.board.json'), JSON.stringify({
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
		}));
		await fs.writeFile(join(folder, 'thermo.world.json'), JSON.stringify({
			world: 1,
			objects: [
				{ name: 'case', color: '#333333', steps: [{ name: 'shell', do: 'box', from: [-40, -30, -10], to: [40, 30, 0] }] },
				{ name: 'pcb', board: 'thermo.board.json', at: [0, 0, -8] }
			]
		}));
		const { report } = await run({ run: 'thermo.world.json', for: 1, ambient: '20 + 10 * t' });
		assert.strictEqual(report.error, undefined, report.error);
		assert.deepStrictEqual([report.ok, report.findings], [true, []]);
		const counts = (celsius: number) => Math.floor((0.5 + 0.01 * celsius) / 5 * 1024 + 1e-9);
		const body = (t: number) => t <= 0 ? 20 : 20 + 10 * (t - 1 + Math.exp(-t));
		const said = lines(report);
		assert.ok(said.length >= 95, String(said.length));
		for (const { ms, a, b } of said) {
			const t = ms / 1000;
			assert.ok(Math.abs(a - counts(20 + 10 * t)) <= 1 && Math.abs(b - counts(body(t - 0.1))) <= 1, `${ms} ms: ${a} and ${b}, against ${counts(20 + 10 * t)} and ${counts(body(t - 0.1))}`);
		}
		// A sense of the world on it is refused: its board's heat works its temperature out.
		await fs.writeFile(join(folder, 'thermo-sensed.world.json'), JSON.stringify({
			world: 1,
			objects: [
				{ name: 'case', color: '#333333', steps: [{ name: 'shell', do: 'box', from: [-40, -30, -10], to: [40, 30, 0] }] },
				{ name: 'pcb', board: 'thermo.board.json', at: [0, 0, -8] }
			],
			senses: [{ part: 'pcb.U5', force: 'case' }]
		}));
		assert.match((await run({ run: 'thermo-sensed.world.json', for: 0.1 })).report.error!, /"pcb\.U5" is a sensor of temperature, and a sense of "force" reads force: it reads the temperature of its body, or of the air, which its board's heat works out, and no sense of the world sets it/);
	});

	test('an MPU-6050 takes both its accelerometer and its gyroscope from the world: as a hand tilts its case by 60 degrees in 3 s, the firmware reads the tilt within a degree and the turn rate within 2% (criterion 55)', async () => {
		await fs.mkdir(join(folder, 'parts'), { recursive: true });
		await fs.writeFile(join(folder, 'parts', 'MPU-6050.part.json'), MPU6050_PART);
		await fs.writeFile(join(folder, 'imu.hex'), IMU_FIRMWARE);
		// D207's board of the tilt without its servo and its display: an ATmega328P at 16 MHz, 3.3 V for the MPU-6050, turned a quarter
		// so that its x is the board's -y, and a test point of the serial port.
		await fs.writeFile(join(folder, 'imu.board.json'), JSON.stringify({
			board: 1,
			outline: { rect: [56, 36], round: 2 },
			parts: [
				{ name: 'J1', footprint: 'pinrow2', at: [-24, 0], rotate: 90, value: 'supply 5 V', pins: { VCC: 1, GND: 2 }, model: { is: 'supply', volts: { VCC: 5, GND: 0 } } },
				{ name: 'U1', footprint: 'tqfp32', at: [-8, 0], value: 'ATmega328P', pins: { GND: 3, VCC: 4, PC4: 27, PC5: 28, PD0: 30, PD1: 31 }, model: { is: 'atmega328p', clock: 16000000, firmware: 'imu.hex' } },
				{ name: 'U4', footprint: 'sot23_5', at: [-12, 12], value: '3.3 V regulator', pins: { VIN: 1, GND: 2, VOUT: 5 }, model: { is: 'regulator', volts: 3.3 } },
				{ name: 'U2', footprint: 'qfn24', at: [8, -8], rotate: 270, value: 'MPU-6050', pins: { VCC: 13, GND: 18, SDA: 24, SCL: 23, AD0: 9 }, model: { file: 'parts/MPU-6050.part.json' } },
				{ name: 'R1', footprint: '0603', at: [0, 12], value: '4k7', model: 'resistor' },
				{ name: 'R2', footprint: '0603', at: [3, 12], value: '4k7', model: 'resistor' },
				{ name: 'TP1', footprint: 'pinrow2', at: [22, -12], value: 'serial' }
			],
			nets: [
				{ name: '5V', pins: ['J1.VCC', 'U1.VCC', 'U4.VIN'] },
				{ name: '3V3', pins: ['U4.VOUT', 'U2.VCC', 'R1.1', 'R2.1'] },
				{ name: 'GND', pins: ['J1.GND', 'U1.GND', 'U4.GND', 'U2.GND', 'U2.AD0'] },
				{ name: 'SDA', pins: ['U1.PC4', 'U2.SDA', 'R1.2'] },
				{ name: 'SCL', pins: ['U1.PC5', 'U2.SCL', 'R2.2'] },
				{ name: 'RX', pins: ['U1.PD0', 'TP1.1'] },
				{ name: 'TX', pins: ['U1.PD1', 'TP1.2'] }
			]
		}));
		// The chip at its place on the board, its x the case's -y, its y the case's x, the axis the case tilts about: one sense of the
		// world for each of its quantities.
		const chip = { at: [8, -8, 31.6], axes: [[0, -1, 0], [1, 0, 0], [0, 0, 1]] };
		await fs.writeFile(join(folder, 'imu.world.json'), JSON.stringify({
			world: 1,
			parameters: { tilt: { value: 0, range: [-10, 90] } },
			objects: [
				{ name: 'stand', color: '#5b6470', steps: [{ name: 'base', do: 'box', from: [-60, -40, -10], to: [60, 40, 0] }, { name: 'post', do: 'box', from: [-48, -6, 0], to: [-40, 6, 40] }, { name: 'other', do: 'box', from: [40, -6, 0], to: [48, 6, 40] }] },
				{ name: 'case', color: '#2f3a46', turn: { around: 'x', at: [0, 0, 40], angle: 'tilt' }, steps: [{ name: 'shell', do: 'box', from: [-36, -24, 36], to: [36, 24, 50] }] },
				{ name: 'pcb', board: 'imu.board.json', at: [0, 0, 30], on: 'case', turn: { around: 'x', at: [0, 0, 40], angle: 'tilt' } }
			],
			senses: [{ part: 'pcb.U2', accelerometer: 'case', ...chip }, { part: 'pcb.U2', gyroscope: 'case', ...chip }]
		}));
		// The case stands on its hinge with its weight a little above it: the hand holds it level from the start, and tilts it from 0.5 s.
		const { report } = await run({ run: 'imu.world.json', for: 4.2, hand: [{ at: 0, hold: 'tilt' }, { at: 0.5, move: 'tilt', to: 60, in: 3 }] });
		assert.strictEqual(report.error, undefined, report.error);
		assert.deepStrictEqual([report.ok, report.findings], [true, []]);
		assert.deepStrictEqual(Object.keys(report.senses!), ['pcb.U2.acceleration', 'pcb.U2.rotation']);
		const [held, tilted] = report.hand as Grip[];
		assert.deepStrictEqual([held.hold, held.start, held.until, tilted.move, tilted.at, tilted.to, tilted.unit], ['tilt', 0, 0.5, 'tilt', 0.5, 60, 'N·m']);
		assert.ok(Math.abs(tilted.start) < 1e-4, String(tilted.start));
		// When each read began, in seconds, the tilt the firmware worked out from the acceleration, and the rate about the chip's y.
		const said = text(report).filter(line => line.startsWith('imu ')).map(line => line.split(' ').slice(1).map(Number)).map(([us, tilt, rate]) => ({ at: us / 1e6, tilt, rate: rate / 10 }));
		// The chip's readings come through its low-pass, the part's 4.9 ms behind the world for the acceleration and 4.8 ms for the
		// rotation: the case tilted along the hand's path then. The tilt is said in whole degrees, and the rate in tenths of a degree a
		// second with the chip's noise of 0.03 degrees a second.
		const path = (at: number) => baseHalfWorldHandPath(0, 60, 0.5, 3, at);
		const moving = said.filter(({ at }) => at > 0.55 && at < 3.45);
		const rateOff = moving.map(({ at, rate }) => ({ at, rate, off: Math.abs(rate - path(at - 0.0048).speed) - 0.02 * path(at - 0.0048).speed }));
		assert.ok(moving.length >= 120 && rateOff.every(({ off }) => off <= 0.3), JSON.stringify(rateOff.filter(({ off }) => off > 0.3).slice(0, 5)));
		assert.ok(said.every(({ at, tilt }) => Math.abs(tilt - path(at - 0.0049).value) <= 1), JSON.stringify(said.filter(({ at, tilt }) => Math.abs(tilt - path(at - 0.0049).value) > 1).slice(0, 5)));
		// At its fastest, half way, the hand turns the case at 1.875 times 20 degrees a second, 37.5, which the chip reads.
		const fastest = moving.reduce((most, each) => each.rate > most.rate ? each : most);
		assert.ok(Math.abs(fastest.rate - 37.5) <= 0.75 && Math.abs(fastest.at - 2) < 0.1, JSON.stringify(fastest));
		const settled = said.filter(({ at }) => at > 3.6);
		assert.ok(settled.length >= 20 && settled.every(({ tilt, rate }) => tilt === 60 && Math.abs(rate) <= 0.3), JSON.stringify(settled));
		const device = report.boards['pcb'].devices!['U2'];
		assert.ok(device.senses!['acceleration'].readings > 4000 && device.senses!['rotation'].readings > 4000, JSON.stringify(device.senses));
	});
});
