/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from '../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfWorldRunReport } from '../../../basehalfBoards/common/basehalfWorldRun.js';
import { runBaseHalfWorldCommand } from '../../node/basehalfWorldCommand.js';
import { SORTER_BOARD, SORTER_FIRMWARE, SORTER_WORLD } from './basehalfWorldSorterFirmware.js';

/**
 * A sorter that a firmware runs under physics (docs/specs/world-physics.md,
 * criteria 10 and 12), through the command: its belt carries a part to the
 * light barrier, its pusher pushes the part off the belt, the part falls into
 * the bin, and the bin's floor closes the switch by the part's touch, which
 * the firmware reads.
 */
suite('BaseHalf worlds: a sorter pushes a part off its belt into its bin, whose switch the part closes (D193)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let folder: string;

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-world-sorter-'));
		await fs.writeFile(join(folder, 'sorter.board.json'), SORTER_BOARD);
		await fs.writeFile(join(folder, 'sorter.hex'), SORTER_FIRMWARE);
		await fs.writeFile(join(folder, 'sorter.world.json'), JSON.stringify(SORTER_WORLD, undefined, '\t'));
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	const run = async (request: object) => {
		const result = await runBaseHalfWorldCommand(JSON.stringify({ run: 'sorter.world.json', ...request }), folder);
		return { exitCode: result.exitCode, report: result.output as IBaseHalfWorldRunReport & { readonly error?: string } };
	};

	test('the belt carries the part to the barrier, the pusher pushes it into the bin, and its touch closes the bin\'s switch, which the firmware reads', async () => {
		const { exitCode, report } = await run({ for: 6 });
		assert.strictEqual(report.error, undefined, report.error);
		const board = report.boards['pcb'];
		const serial = board.serial![0].text;
		assert.match(serial, /^belt\r\npush \d+\r\nback\r\n/);
		assert.match(serial, /binned\r\n/);
		assert.match(serial, /home\r\n/);
		// The barrier read the part where it stood before it: under 400 of 1023, of a range of 200 mm.
		const eye = Number(/push (\d+)/.exec(serial)![1]);
		assert.ok(eye < 400, String(eye));
		// The part lies in the bin, on its floor at -80, upright or on a side of its 40 mm.
		const part = report.objects!['part'];
		assert.ok(part.end[0] > 45 && part.end[0] < 155 && part.end[1] > 60 && part.end[1] < 195, JSON.stringify(part.end));
		assert.ok(part.end[2] > -80.2 && part.end[2] < -40, JSON.stringify(part.end));
		// The part met the pusher, and then the bin's floor, on which it lies to the end.
		const met = (a: string, b: string) => report.contacts!.find(each => (each.a === a && each.b === b) || (each.a === b && each.b === a));
		const pushed = met('part', 'pusher')!, landed = met('part', 'binFloor')!;
		assert.ok(pushed && landed, JSON.stringify(report.contacts));
		assert.ok(landed.from[0] > pushed.from[0], JSON.stringify(report.contacts));
		assert.strictEqual(landed.to[landed.to.length - 1], 6);
		// The bin's switch closed when the part landed, which may bounce a few times as a real switch does, and stays closed;
		// the firmware lit its light at a closing it read within its loop: the first after the 150 ms it waits at the brake, which
		// holds its loop while the part falls.
		const caught = report.senses!['pcb.J6'] as { is: string; closed: readonly (readonly [number, number])[]; times: number };
		assert.strictEqual(caught.is, 'touch');
		assert.ok(Math.abs(caught.closed[0][0] - landed.from[0]) <= 0.002, JSON.stringify([caught, landed]));
		assert.strictEqual(caught.closed[caught.closed.length - 1][1], 6);
		const lit = board.lights['D1'].on![0][0];
		assert.ok(lit >= caught.closed[0][0] && caught.closed.some(([from]) => Math.abs(lit - from) <= 0.002), JSON.stringify([board.lights, caught]));
		// The pusher went out to its far switch and came back home.
		assert.ok(report.joints['push'].most >= 145, JSON.stringify(report.joints['push']));
		assert.ok(report.joints['push'].end < 1, JSON.stringify(report.joints['push']));
		assert.deepStrictEqual([exitCode, report.ok, report.findings, board.findings], [0, true, [], []]);
	});

	test('the same request gives the same report, byte for byte', async () => {
		const once = await run({ for: 3 });
		const again = await run({ for: 3 });
		assert.strictEqual(JSON.stringify(again.report), JSON.stringify(once.report));
	});
});
