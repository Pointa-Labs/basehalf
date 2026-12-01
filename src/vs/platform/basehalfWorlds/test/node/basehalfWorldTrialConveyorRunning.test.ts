/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { dirname, join } from '../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfBoardRunReport } from '../../../basehalfBoards/common/basehalfBoardRun.js';
import { IBaseHalfWorldRunReport } from '../../../basehalfBoards/common/basehalfWorldRun.js';
import { runBaseHalfBoardCommand } from '../../../basehalfBoards/node/basehalfBoardCommand.js';
import { runBaseHalfWorldCommand } from '../../node/basehalfWorldCommand.js';
import { BASEHALF_WORLD_TRIAL_CONVEYOR, TRIAL_CONVEYOR_FIRMWARE, TRIAL_NOSTOP_FIRMWARE } from './basehalfWorldTrialConveyor.js';

/**
 * The conveyor of the eighth trial, its files as its agent wrote them, run
 * through the command (docs/specs/world-running.md, criteria 30 and 31,
 * D187): the key off at the start and on at 0.1 s, the firmware's IDLE, the
 * press of START, the box's arrival at the far switch, the key off and on
 * again, and IDLE again; and the agent's variant of its firmware given to
 * the board by the request, which runs the box into the end stop. Under
 * physics (D193) the box lies loose on the belt, which carries it by its
 * friction, and pushes the switch's lever.
 */
suite('BaseHalf worlds: the trial\'s conveyor, behind its key, runs as its agent expected (D187, D193)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let folder: string;

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-trial-conveyor-'));
		const files: Record<string, string> = { ...BASEHALF_WORLD_TRIAL_CONVEYOR, 'build/conveyor.ino.hex': TRIAL_CONVEYOR_FIRMWARE, 'build/nostop.hex': TRIAL_NOSTOP_FIRMWARE };
		for (const [name, text] of Object.entries(files)) {
			await fs.mkdir(dirname(join(folder, name)), { recursive: true });
			await fs.writeFile(join(folder, name), text);
		}
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	async function run(request: object): Promise<{ readonly exitCode: number; readonly report: IBaseHalfWorldRunReport & { readonly error?: string }; readonly text: string }> {
		const result = await runBaseHalfWorldCommand(JSON.stringify(request), folder);
		return { exitCode: result.exitCode, report: result.output as IBaseHalfWorldRunReport & { error?: string }, text: JSON.stringify(result.output) };
	}

	test('the key turned on at 0.1 s boots the firmware into IDLE; START runs the belt, the box closes the far switch, and DONE; the key off and on again boots it into IDLE', async () => {
		const { exitCode, report, text } = await run({
			run: 'conveyor.world.json', for: 7,
			press: [{ part: 'keySwitch', at: 0.1, for: 0.1 }, { part: 'startBtn', at: 0.5, for: 0.1 }, { part: 'keySwitch', at: 5, for: 0.1 }, { part: 'keySwitch', at: 5.5, for: 0.1 }]
		});
		assert.strictEqual(exitCode, 0, text);
		const pcb = report.boards['pcb'];
		// The firmware's clock is its own from each power-up: RUN 408 ms after the key, as the press at 0.5 s is read after its
		// 8 ms of samples, and DONE some 3.83 s after it, a millisecond's sample after the box pushed the lever in 2 mm and closed the
		// switch, where the belt carried it from 0.52 s at its 59.6 rpm, 79.7 mm/s (D193).
		assert.deepStrictEqual([report.ok, report.findings, pcb.findings, pcb.chip?.powered], [true, [], [], [[0.1, 5], [5.5, 7]]]);
		const serial = pcb.serial.map(line => line.text).join('');
		const done = Number(/(\d+) STATE DONE/.exec(serial)![1]);
		assert.strictEqual(serial, `0 BOOT\r\n0 STATE IDLE\r\n408 STATE RUN\r\n${done} STATE DONE\r\n0 BOOT\r\n0 STATE IDLE\r\n`);
		const closed = report.senses!['pcb.J4'] as { is: string; closed: readonly (readonly [number, number])[]; times: number };
		assert.deepStrictEqual([closed.is, closed.times, closed.closed[0][1]], ['closed', 1, 7]);
		assert.ok(Math.abs(0.1 + done / 1000 - closed.closed[0][0]) <= 0.002 && closed.closed[0][0] > 3.8 && closed.closed[0][0] < 4, JSON.stringify([done, closed]));
		assert.deepStrictEqual(report.presses, [
			{ part: 'pcb.J8', at: 0.1, changed: true, held: true },
			{ part: 'pcb.J5', at: 0.5, changed: true },
			{ part: 'pcb.J8', at: 5, changed: true, held: false },
			{ part: 'pcb.J8', at: 5.5, changed: true, held: true }
		]);
		// RUN is lit from the press until the switch closes, and DONE from then until the key goes off; the box, loose on the belt, stops
		// past the switch at 223 + 2, before the end stop at 231, and the lever it pushed stands where it left it.
		const [lit, at] = pcb.lights['J9'].on![0];
		assert.deepStrictEqual([lit, pcb.lights['J10'].on], [0.508777, [[at, 5]]]);
		assert.ok(at > closed.closed[0][0] && at < closed.closed[0][0] + 0.0001, JSON.stringify(pcb.lights));
		const box = report.objects!['box'];
		// The report gives the centre of its mass, 35 mm along from its origin (D195).
		assert.ok(box.end[0] - 35 > 225 && box.end[0] - 35 < 231 && Math.abs(box.end[1]) < 1, JSON.stringify(box));
		const lever = report.joints['lever'];
		assert.ok(lever.end >= 2 && lever.end <= 8, JSON.stringify(lever));
		// The box rests on the belt from the start, and meets the lever after it (D209).
		assert.deepStrictEqual(report.contacts!.map(contact => [contact.a, contact.b, contact.from[0] === 0]), [['belt', 'box', true], ['box', 'lever', false]]);
		// The regulator gave nothing while the key was off, which its note says with the spans.
		assert.deepStrictEqual(pcb.currents?.parts?.['U2'].note, 'It gives nothing from 0 s to 0.1 s, and from 5 s to 5.5 s: its enable U2.EN is below the 1.5 V from which it gives, at 0.000012 V at 0 s.');
		// The currents mean what they say: the most the supply gave is while the belt gathered speed, and no pulse of the ramp's
		// wave is taken at rest; the motor's most is when the firmware braked it at full speed, its turning against its winding.
		const motorMost = pcb.currents!.parts!['J2'] as { amps: number; at: number };
		assert.ok(pcb.currents?.supplies?.['J1'].amps === 0.222 && Math.abs(motorMost.amps - 1.355) <= 0.01 && motorMost.at > at && motorMost.at < at + 0.005, JSON.stringify(pcb.currents));
		// At full speed, 59.6 of its 60 rpm, the belt's motor carries 0.1 A, its own friction, and the supply 0.119 A with the logic and
		// the lights. The belt's top is the motor's rotor and the box rides it at its speed (D205): the motor carries 0.0990 A where the
		// run's own friction of the belt, a step late, had it carry 0.0993 A and the supply 0.120 A.
		const { from, to, ...steady } = (pcb.actuators!['J2'] as { steady: { from: number; to: number; amps: number } }).steady;
		assert.deepStrictEqual({ ...steady, amps: Math.round(steady.amps * 100) / 100 }, { rpm: 59.6, amps: 0.1, supplies: { J1: 0.119 } });
		// The stretch begins where the belt's speed, coming up to its 79.6 mm/s, stays within 1% of where the stretch began: from some
		// 1.6 s to 1.8 s, by which moment's speed falls just inside the band (1.779 s; 1.609 s with the run's own friction of the belt,
		// the belt's speed the same within 0.01 mm/s every 10 ms of the ramp).
		assert.ok(from > 1.5 && from < 1.8 && Math.abs(to - motorMost.at) <= 0.003, JSON.stringify([from, to]));
	});

	test('the key turned off while the belt runs: the chip stops, the belt coasts to a stop, and the key turned on again boots it into IDLE, where the belt stands', async () => {
		const { exitCode, report, text } = await run({
			run: 'conveyor.world.json', for: 5,
			press: [{ part: 'keySwitch', at: 0.1, for: 0.1 }, { part: 'startBtn', at: 0.5, for: 0.1 }, { part: 'keySwitch', at: 2, for: 0.1 }, { part: 'keySwitch', at: 2.5, for: 0.1 }, { part: 'lightBtn', at: 3.2, for: 0.1 }]
		});
		assert.strictEqual(exitCode, 0, text);
		const pcb = report.boards['pcb'];
		assert.deepStrictEqual([pcb.chip?.powered, pcb.serial.map(line => line.text)], [[[0.1, 2], [2.5, 5]], ['0 BOOT\r\n0 STATE IDLE\r\n408 STATE RUN\r\n0 BOOT\r\n0 STATE IDLE\r\n709 LAMP ON\r\n']]);
		// The bridge's inputs fall to their resistors to the ground when the chip lets go of them: the motor coasts, and stops.
		const moves = report.joints['travel'].moves as readonly { from: number; to: number }[];
		assert.deepStrictEqual([moves.length, moves[0].to], [1, 2.746]);
	});

	test('the agent\'s variant of its firmware, given by the request in place of the board\'s own, runs the box into the end stop: the belt slips under it there, until 8 s of running stop it as a jam', async () => {
		const { exitCode, report, text } = await run({
			run: 'conveyor.world.json', for: 10, firmware: { pcb: 'build/nostop.hex' },
			press: [{ part: 'keySwitch', at: 0.1, for: 0.1 }, { part: 'startBtn', at: 0.5, for: 0.1 }]
		});
		assert.strictEqual(exitCode, 0, text);
		const pcb = report.boards['pcb'];
		assert.deepStrictEqual(pcb.serial.map(line => line.text), ['0 BOOT\r\n0 STATE IDLE\r\n408 STATE RUN\r\n8408 STATE JAM\r\n']);
		// The box comes to the end stop at 231, the face of the frame's stop at 296, which it presses from then on, and the lever stands
		// in at its end, 8 mm; the belt slips under the box until the motor, braked at the jam at 8.508 s, stands.
		const box = report.objects!['box'];
		assert.ok(Math.abs(box.end[0] - 35 - 231) < 0.1, JSON.stringify(box));
		const stopped = report.contacts!.find(contact => contact.a === 'frame' && contact.b === 'box')!;
		assert.deepStrictEqual([stopped.to[stopped.to.length - 1], Math.abs(report.joints['lever'].end - 8) < 0.001], [10, true]);
		const travel = report.joints['travel'];
		const moved = travel.moves as readonly { from: number; to: number }[];
		assert.ok(moved.length === 1 && moved[0].to > 8.508 && moved[0].to < 8.7 && travel.end > 500, JSON.stringify([travel.moves, travel.end]));
		// The same request with the board's own firmware stops at the switch, before the stop.
		const own = (await run({ run: 'conveyor.world.json', for: 5, press: [{ part: 'keySwitch', at: 0.1, for: 0.1 }, { part: 'startBtn', at: 0.5, for: 0.1 }] })).report;
		assert.ok(own.objects!['box'].end[0] - 35 < 230.9, JSON.stringify(own.objects!['box']));
		// What cannot be given is refused in words.
		const refused = async (request: object) => {
			const result = await run(request);
			assert.strictEqual(result.exitCode, 1);
			return result.report.error;
		};
		assert.strictEqual(await refused({ run: 'conveyor.world.json', firmware: { panel: 'build/nostop.hex' } }), '"firmware" gives "panel" a firmware, and it is no board of the world: its board is "pcb".');
		assert.strictEqual(await refused({ run: 'conveyor.world.json', firmware: { pcb: 'build/nostop.elf' } }), '"firmware" gives boards of the world other firmware, each by the board\'s object with the path of a firmware file from the folder the command runs in: an Intel HEX file, whose name ends in .hex, for an AVR chip, or a UF2 file (.uf2) or a binary image (.bin) for an RP2040: {"pcb": "build/probe.hex"}.');
		assert.strictEqual(await refused({ run: 'conveyor.world.json', firmware: { pcb: 'build/none.hex' } }), 'The firmware build/none.hex of "pcb.U1" cannot be read: there is no such file.');
	});

	test('the ramp\'s wave of 20 kHz begins at a duty of one count of 800: each of its pulses is a count long, where before a pulse at times lasted its whole period', async () => {
		const result = await runBaseHalfBoardCommand(JSON.stringify({ run: 'conveyor.board.json', for: 0.513, press: [{ part: 'J8', at: 0.1, for: 0.5 }, { part: 'J5', at: 0.5, for: 0.1 }], watch: ['IN2'] }), folder);
		const report = result.output as unknown as IBaseHalfBoardRunReport;
		// IN2 is held high between the pulses, which brake: a pulse low drives the motor forward, from 0.510883 s, two milliseconds
		// into the ramp. Each is shorter than a microsecond, so the report has it low and high again at one time.
		const changes = report.watched!['IN2'].at.filter(([at]) => at > 0.51);
		const lows = changes.filter(([, level]) => level === 'low').map(([at]) => at);
		const highs = changes.filter(([, level]) => level === 'high').map(([at]) => at);
		assert.deepStrictEqual([lows.length > 40, lows.every((at, index) => highs[index] === at)], [true, true]);
		// The motor's current is so small at the ramp's start: a few milliamperes, where a pulse of a whole period drove 1.3 A.
		assert.ok(report.currents!.parts!['J2'].amps < 0.01, JSON.stringify(report.currents!.parts!['J2']));
	});
});
