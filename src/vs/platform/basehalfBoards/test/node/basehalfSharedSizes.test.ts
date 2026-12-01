/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from '../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { runBaseHalfWorldCommand } from '../../../basehalfWorlds/node/basehalfWorldCommand.js';
import { runBaseHalfBoardCommand } from '../../node/basehalfBoardCommand.js';

/**
 * A product whose files share their sizes (docs/specs/worlds.md, "Sizes
 * that files share"), read by the two commands: the board is the one place
 * that says how large it is, and the tray around it and the world that
 * holds both follow it.
 */
suite('BaseHalf: the commands read the sizes that files share (D161, D162)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let folder: string;

	const write = (name: string, text: string) => fs.writeFile(join(folder, name), text);
	const sizes = (boardWidth: number) => `{ "world": 1, "parameters": { "boardWidth": ${boardWidth}, "boardDepth": 20, "gap": 0.5, "wall": 2 }, "objects": [] }`;

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-shared-'));
		await fs.mkdir(join(folder, 'parts'));
		await write('sizes.world.json', sizes(30));
		await write('main.board.json', `{
			"board": 1,
			"shared": ["sizes.world.json"],
			"outline": { "rect": ["boardWidth", "boardDepth"] },
			"parts": [
				{ "name": "R1", "footprint": "0603", "at": [-4, 0] },
				{ "name": "R2", "footprint": "0603", "at": [4, 0] }
			],
			"nets": [ { "name": "A", "pins": ["R1.2", "R2.1"] } ],
			"open": ["R1.1", "R2.2"]
		}`);
		// A part in a folder of its own shares the sizes of the folder above.
		await write('parts/tray.world.json', `{
			"world": 1,
			"shared": ["../sizes.world.json"],
			"parameters": { "inner": "boardWidth + 2 * gap", "deep": "boardDepth + 2 * gap" },
			"objects": [ { "name": "tray", "steps": [
				{ "name": "body", "do": "box", "from": ["-inner / 2 - wall", "-deep / 2 - wall", 0], "to": ["inner / 2 + wall", "deep / 2 + wall", 6] },
				{ "name": "room", "do": "box", "mode": "cut", "from": ["-inner / 2", "-deep / 2", "wall"], "to": ["inner / 2", "deep / 2", 6.01] }
			] } ]
		}`);
		await write('product.world.json', `{
			"world": 1,
			"shared": ["sizes.world.json"],
			"objects": [
				{ "name": "tray", "file": "parts/tray.world.json", "object": "tray" },
				{ "name": "pcb", "board": "main.board.json", "at": [0, 0, "wall"] }
			]
		}`);
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	const world = async (request: object) => (await runBaseHalfWorldCommand(JSON.stringify(request), folder)).output as { ok: boolean; objects?: { name: string; box?: { min: number[]; max: number[] } }[]; gaps?: { distance: number }[]; errors?: { path: string; message: string }[] };
	const board = async (request: object) => (await runBaseHalfBoardCommand(JSON.stringify(request), folder)).output as { ok: boolean; box?: number[]; errors?: { path: string; message: string }[] };
	const span = (report: Awaited<ReturnType<typeof world>>, name: string) => {
		const box = report.objects!.find(object => object.name === name)!.box!;
		return Number((box.max[0] - box.min[0]).toFixed(6));
	};

	test('one number changed in the one file changes the board, the part around it, and the product that holds both', async () => {
		const first = await world({ check: 'product.world.json', gaps: [['pcb', 'tray']] });
		assert.deepStrictEqual([first.ok, span(first, 'pcb'), span(first, 'tray'), first.gaps?.map(gap => Number(gap.distance.toFixed(6)))], [true, 30, 35, [0]]);
		assert.deepStrictEqual([(await board({ check: 'main.board.json' })).box], [[-15, -10, 15, 10]]);

		await write('sizes.world.json', sizes(40));
		const second = await world({ check: 'product.world.json' });
		assert.deepStrictEqual([second.ok, span(second, 'pcb'), span(second, 'tray')], [true, 40, 45]);
		assert.deepStrictEqual([(await board({ check: 'main.board.json' })).box], [[-20, -10, 20, 10]]);
		// A number set from outside for one reading reaches the shared parameter of the file that is read.
		const set = await world({ check: 'parts/tray.world.json', set: { boardWidth: 50 } });
		assert.deepStrictEqual([set.ok, span(set, 'tray')], [true, 55]);
		await write('sizes.world.json', sizes(30));
		// Set for the product, a size it shares is that size in the tray and the board it uses: the product is tried at another size without a file changed.
		const tried = await world({ check: 'product.world.json', set: { boardWidth: 50 }, gaps: [['pcb', 'tray']] });
		assert.deepStrictEqual([tried.ok, span(tried, 'pcb'), span(tried, 'tray'), tried.gaps?.map(gap => Number(gap.distance.toFixed(6)))], [true, 50, 55, [0]]);
		// And varied: each pose is the whole product at that size.
		const varied = await world({ check: 'product.world.json', vary: { boardWidth: [20, 60], steps: 3 } }) as unknown as { ok: boolean; poses: { ok: boolean; boardWidth: number }[] };
		assert.deepStrictEqual([varied.ok, varied.poses.map(pose => [pose.boardWidth, pose.ok])], [true, [[20, true], [40, true], [60, true]]]);
		// A size of the tray's own is not the product's to set, which the words say, and where it is (D214).
		assert.deepStrictEqual((await world({ check: 'product.world.json', set: { inner: 50 } })).errors?.map(error => error.message), ['The file has no parameter named "inner"; it has "boardWidth", "boardDepth", "gap", "wall". "set" reaches a parameter of the file, or one it takes from a file it names in "shared". "inner" is a parameter of tray.world.json itself, which "set" on product.world.json does not reach: keep it in a file that both share, as "shared": ["sizes.world.json"] in each, and "set" gives it its number in both.']);
	});

	test('a set of a size that a board of the world shares and the world does not is led to "shared", and shared from the world it reaches the board (criterion 62 of worlds, D214)', async () => {
		await write('lonely.world.json', `{ "world": 1, "objects": [ { "name": "pcb", "board": "main.board.json" } ] }`);
		const refused = await world({ check: 'lonely.world.json', set: { boardWidth: 50 } });
		assert.deepStrictEqual([refused.ok, refused.errors?.map(error => [error.path, error.message])], [false, [['set.boardWidth', 'The file has no parameter named "boardWidth". "set" reaches a parameter of the file, or one it takes from a file it names in "shared". "boardWidth" is a parameter of sizes.world.json, which main.board.json shares: share it from lonely.world.json too, as "shared": ["sizes.world.json"], and "set" gives it its number in every file that shares it.']]]);
		// The run says the same, before it runs.
		const run = (await runBaseHalfWorldCommand(JSON.stringify({ run: 'lonely.world.json', set: { boardWidth: 50 } }), folder)).output as { errors?: { message: string }[] };
		assert.strictEqual(run.errors?.[0].message, refused.errors?.[0].message);
		// Shared from the world, the size is reached, and the board takes the number.
		await write('lonely.world.json', `{ "world": 1, "shared": ["sizes.world.json"], "objects": [ { "name": "pcb", "board": "main.board.json" } ] }`);
		const reached = await world({ check: 'lonely.world.json', set: { boardWidth: 50 } });
		assert.deepStrictEqual([reached.ok, span(reached, 'pcb')], [true, 50]);
	});

	test('a shared file that is gone is an error of each file that names it, at its place', async () => {
		await fs.rename(join(folder, 'sizes.world.json'), join(folder, 'kept.world.json'));
		try {
			assert.deepStrictEqual((await board({ check: 'main.board.json' })).errors?.map(error => [error.path, error.message])[0], ['shared[0]', '"sizes.world.json" is not there or cannot be read.']);
			assert.deepStrictEqual((await world({ check: 'parts/tray.world.json' })).errors?.map(error => [error.path, error.message])[0], ['shared[0]', '"sizes.world.json" is not there or cannot be read.']);
		} finally {
			await fs.rename(join(folder, 'kept.world.json'), join(folder, 'sizes.world.json'));
		}
	});
});
