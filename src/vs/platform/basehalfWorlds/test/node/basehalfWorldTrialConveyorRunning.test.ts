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
 * the board by the request, which runs the box into the end stop.
 */
suite('BaseHalf worlds: the trial\'s conveyor, behind its key, runs as its agent expected (D187)', function () {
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
		// 8 ms of samples, and DONE 3824 ms after it, at 3.924 s, a millisecond's sample after the box closed the switch.
		assert.deepStrictEqual([report.ok, report.findings, pcb.findings, pcb.chip?.powered, pcb.serial.map(line => line.text)], [true, [], [], [[0.1, 5], [5.5, 7]],
			['0 BOOT\r\n0 STATE IDLE\r\n408 STATE RUN\r\n3824 STATE DONE\r\n0 BOOT\r\n0 STATE IDLE\r\n']]);
		assert.deepStrictEqual(report.presses, [
			{ part: 'pcb.J8', at: 0.1, changed: true, held: true },
			{ part: 'pcb.J5', at: 0.5, changed: true },
			{ part: 'pcb.J8', at: 5, changed: true, held: false },
			{ part: 'pcb.J8', at: 5.5, changed: true, held: true }
		]);
		// RUN is lit from the press until the switch closes, and DONE from then until the key goes off; the box stops past the
		// switch at 225, before the end stop at 231.
		assert.deepStrictEqual([pcb.lights['J9'].on, pcb.lights['J10'].on, report.senses!['pcb.J4']], [[[0.508777, 3.92501]], [[3.92501, 5]], { is: 'closed', closed: [[3.925, 7]], times: 1 }]);
		const travel = report.joints['travel'];
		assert.ok(travel.end > 225 && travel.end < 231, String(travel.end));
		// The regulator gave nothing while the key was off, which its note says with the spans.
		assert.deepStrictEqual(pcb.currents?.parts?.['U2'].note, 'It gives nothing from 0 s to 0.1 s, and from 5 s to 5.5 s: its enable U2.EN is below the 1.5 V from which it gives, at 0.000012 V at 0 s.');
		// The currents mean what they say: the most the supply gave is while the belt gathered speed, and no pulse of the ramp's
		// wave is taken at rest; the motor's most is when the firmware braked it at full speed, its turning against its winding.
		assert.deepStrictEqual([pcb.currents?.supplies?.['J1'].amps, pcb.currents?.parts?.['J2']], [0.222, { amps: 1.35, at: 3.927 }]);
		// At full speed, 59.6 of its 60 rpm, the belt's motor carries 0.1 A, and the supply 0.12 A with the logic and the lights.
		assert.deepStrictEqual((pcb.actuators!['J2'] as { steady: unknown }).steady, { from: 1.621, to: 3.926, rpm: 59.6, amps: 0.0999, supplies: { J1: 0.12 } });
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

	test('the agent\'s variant of its firmware, given by the request in place of the board\'s own, runs the box into the end stop: the belt slips there, as its end says, until 8 s of running stop it as a jam', async () => {
		const { exitCode, report, text } = await run({
			run: 'conveyor.world.json', for: 10, firmware: { pcb: 'build/nostop.hex' },
			press: [{ part: 'keySwitch', at: 0.1, for: 0.1 }, { part: 'startBtn', at: 0.5, for: 0.1 }]
		});
		assert.strictEqual(exitCode, 0, text);
		const pcb = report.boards['pcb'];
		assert.deepStrictEqual(pcb.serial.map(line => line.text), ['0 BOOT\r\n0 STATE IDLE\r\n408 STATE RUN\r\n8408 STATE JAM\r\n']);
		// The belt slips under the box at the end stop from its arrival until the motor, braked at the jam at 8.508 s, stands.
		const travel = report.joints['travel'];
		const stop = travel.ends!.find(end => end.end === 231)!;
		assert.deepStrictEqual([travel.end, stop.left, stop.slipped!.from, stop.slipped!.to], [231, undefined, stop.at, 8.653]);
		// The same request with the board's own firmware stops at the switch.
		assert.ok((await run({ run: 'conveyor.world.json', for: 5, press: [{ part: 'keySwitch', at: 0.1, for: 0.1 }, { part: 'startBtn', at: 0.5, for: 0.1 }] })).report.joints['travel'].end < 231);
		// What cannot be given is refused in words.
		const refused = async (request: object) => {
			const result = await run(request);
			assert.strictEqual(result.exitCode, 1);
			return result.report.error;
		};
		assert.strictEqual(await refused({ run: 'conveyor.world.json', firmware: { panel: 'build/nostop.hex' } }), '"firmware" gives "panel" a firmware, and it is no board of the world: its board is "pcb".');
		assert.strictEqual(await refused({ run: 'conveyor.world.json', firmware: { pcb: 'build/nostop.elf' } }), '"firmware" gives boards of the world other firmware, each by the board\'s object with the path of an Intel HEX file from the folder the command runs in, whose name ends in .hex: {"pcb": "build/probe.hex"}.');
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
