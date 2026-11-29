/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from '../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { baseHalfWorldThinWalls } from '../../common/basehalfWorldThin.js';
import { runBaseHalfWorldCommand } from '../../node/basehalfWorldCommand.js';
import { boxMesh } from '../common/basehalfWorldTestMeshes.js';

/** How thin a body is (docs/specs/worlds.md, "How thin a body is"). */
suite('BaseHalf worlds: the walls of a body that are thinner than was asked (D161)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(60000);

	let folder: string;

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-world-thin-'));
		// A tray of 40 by 30 by 10 with walls of 2 and a floor of 0.4, a post of 1.2 across on the floor, and a slot through one wall that leaves 0.8 of it.
		await fs.writeFile(join(folder, 'tray.world.json'), `{ "world": 1, "objects": [ { "name": "tray", "steps": [
			{ "name": "body", "do": "box", "from": [0, 0, 0], "to": [40, 30, 10] },
			{ "name": "room", "do": "box", "mode": "cut", "from": [2, 2, 0.4], "to": [38, 28, 11] },
			{ "name": "post", "do": "cylinder", "from": [10, 15, 0.4], "to": [10, 15, 8], "radius": 0.6 },
			{ "name": "slot", "do": "box", "mode": "cut", "from": [-1, 12, 5], "to": [1.2, 18, 11] }
		] }, { "name": "block", "at": [60, 0, 0], "steps": [ { "name": "body", "do": "box", "from": [0, 0, 0], "to": [10, 10, 10] } ] } ] }`);
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	interface IThin { readonly object: string; readonly between: readonly [string, string]; readonly thickness: number; readonly at: readonly number[] }
	const check = async (request: object) => (await runBaseHalfWorldCommand(JSON.stringify({ check: 'tray.world.json', ...request }), folder)).output as { ok: boolean; thin?: IThin[]; error?: string };

	test('a floor a pocket left, a strip of a wall beside a slot, and a post: each between its two faces, the thinnest first, and the world is ok all the same', async () => {
		const report = await check({ thin: 1.5 });
		assert.deepStrictEqual([report.ok, report.thin!.map(wall => [wall.object, wall.between])], [true, [
			['tray', ['body.-z', 'room.-z']],
			['tray', ['room.-x', 'slot.+x']],
			['tray', ['post.side', 'post.side']]
		]]);
		const [floor, strip, post] = report.thin!;
		// Flat walls are true; the middle of the floor's wall is at half its thickness, of the strip's at x = 1.6.
		assert.deepStrictEqual([floor.thickness, floor.at[2], strip.thickness, strip.at[0]], [0.4, 0.2, 0.8, 1.6]);
		// The post is 1.2 across; its mesh lies inside it by less than what a round wall is true to.
		assert.ok(post.thickness > 1.1 && post.thickness <= 1.2, String(post.thickness));
		// The block of 10 has no wall under 1.5, and the tray's walls of 2 are none.
		assert.ok(report.thin!.every(wall => wall.object === 'tray'));
		// Asked for less than the thinnest, nothing is listed; a report that was not asked has no list.
		assert.deepStrictEqual([(await check({ thin: 0.3 })).thin, (await check({})).thin], [[], undefined]);
		// The walls of 2 are thin against 2.5: more pairs of faces, and the thinnest three as before.
		const wider = (await check({ thin: 2.5 })).thin!;
		assert.deepStrictEqual([wider.slice(0, 3).map(wall => wall.between), wider.some(wall => wall.between.join() === 'body.+x,room.+x' && wall.thickness === 2)], [report.thin!.map(wall => wall.between), true]);
	});

	test('what is asked wrongly is said in words', async () => {
		const said = '"thin" is a thickness in millimetres, more than 0 and at most 100: the walls of each object that are thinner are listed.';
		assert.deepStrictEqual([(await check({ thin: 0 })).error, (await check({ thin: '1' })).error, (await check({ thin: 200 })).error], [said, said, said]);
	});

	test('on a mesh: a plate is thin between its two wide faces, and each pair of faces is said once', () => {
		// A plate of 20 by 10 by 1: thin against 1.5 between bottom and top; against 0.5 nowhere.
		const plate = boxMesh([0, 0, 0], [20, 10, 1]);
		const walls = baseHalfWorldThinWalls(plate, 1.5);
		assert.deepStrictEqual([walls.length, Number(walls[0].thickness.toFixed(6)), Number(walls[0].at[2].toFixed(6))], [1, 1, 0.5]);
		assert.deepStrictEqual(baseHalfWorldThinWalls(plate, 0.5), []);
		// Against 15 the plate is thin across its depth of 10 too.
		assert.deepStrictEqual(baseHalfWorldThinWalls(plate, 15).map(wall => Number(wall.thickness.toFixed(6))), [1, 10]);
	});
});
