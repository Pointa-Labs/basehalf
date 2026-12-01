/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { readBaseHalfWorld } from '../../common/basehalfWorldReader.js';
import { baseHalfWorldSharedNames, baseHalfWorldSharedPaths, gatherBaseHalfWorldShared } from '../../common/basehalfWorldShared.js';

/** Sizes that files share (docs/specs/worlds.md, "Sizes that files share"). */
suite('BaseHalf worlds: sizes that files share (D161)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const box = '"objects": [ { "name": "a", "steps": [ { "name": "body", "do": "box", "from": [0, 0, 0], "to": ["w", "d", "h"] } ] } ]';

	/** Reads `main` among files, as one who has a file read does: the shared files are gathered first. */
	async function read(files: Record<string, string>, main = 'case/base.world.json', set?: ReadonlyMap<string, number>) {
		const asked: string[] = [];
		const shared = await gatherBaseHalfWorldShared(files[main], main, async path => {
			asked.push(path);
			return files[path];
		});
		const reading = readBaseHalfWorld(files[main], { shared, set });
		return { reading, asked, errors: reading.errors?.map(error => [error.path, error.line, error.message]) };
	}

	test('the parameters of a shared file are parameters of the file, known before its own, and the file says where each is from', async () => {
		const { reading, asked } = await read({
			'case/sizes.world.json': '{ "world": 1, "parameters": { "w": 65, "d": 30 }, "objects": [] }',
			'case/base.world.json': `{ "world": 1, "shared": ["sizes.world.json"], "parameters": { "h": "w / 5" }, ${box} }`
		});
		assert.deepStrictEqual(asked, ['case/sizes.world.json']);
		assert.deepStrictEqual([...reading.world!.parameters], [['w', 65], ['d', 30], ['h', 13]]);
		assert.deepStrictEqual([...reading.world!.sharedParameters!], [['w', 'case/sizes.world.json'], ['d', 'case/sizes.world.json']]);
		const step = reading.world!.objects[0].steps[0];
		assert.deepStrictEqual(step.do === 'box' && step.to, [65, 30, 13]);
		// A file of sizes alone may leave its objects out.
		assert.deepStrictEqual([...readBaseHalfWorld('{ "world": 1, "parameters": { "w": 65 } }').world!.parameters], [['w', 65]]);
		assert.deepStrictEqual(readBaseHalfWorld('{ "world": 1, "parameters": { "w": 65 } }').world!.objects, []);
		// A file that shares nothing says nothing of it.
		assert.strictEqual(readBaseHalfWorld('{ "world": 1, "parameters": { "w": 1 }, "objects": [] }').world!.sharedParameters, undefined);
	});

	test('a shared file may share files, a board file is shared for its parameters alone, and paths are from the folder of the file that names them', async () => {
		const { reading, asked } = await read({
			'common/units.world.json': '{ "world": 1, "parameters": { "wall": 2 }, "objects": [] }',
			// A board file with what a board needs: only its parameters are taken, so what else it holds is not read.
			'board/main.board.json': '{ "board": 1, "shared": ["../common/units.world.json"], "parameters": { "w": 65, "d": "30 + wall" }, "outline": { "rect": ["w", "d"] }, "parts": [ { "name": "R1", "footprint": "no-such-footprint", "at": [0, 0] } ], "nets": [] }',
			'case/base.world.json': `{ "world": 1, "shared": ["../board/main.board.json", "../common/units.world.json"], "parameters": { "h": "wall * 4" }, ${box} }`
		});
		assert.deepStrictEqual(asked.sort(), ['board/main.board.json', 'common/units.world.json']);
		// The same file reached twice gives its parameters once.
		assert.deepStrictEqual([...reading.world!.parameters], [['wall', 2], ['w', 65], ['d', 32], ['h', 8]]);
		assert.deepStrictEqual([...reading.world!.sharedParameters!], [['wall', 'common/units.world.json'], ['w', 'board/main.board.json'], ['d', 'board/main.board.json']]);
	});

	test('a name is a parameter once: in the file and a shared one, and in two shared files', async () => {
		const sizes = '{ "world": 1, "parameters": { "w": 65, "d": 30 }, "objects": [] }';
		assert.deepStrictEqual((await read({
			'case/sizes.world.json': sizes,
			'case/base.world.json': `{ "world": 1, "shared": ["sizes.world.json"],\n "parameters": { "h": 5,\n "w": 70 }, ${box} }`
		})).errors, [['parameters.w', 3, '"w" is a parameter of "case/sizes.world.json", which this file shares: a name is a parameter once.']]);
		assert.deepStrictEqual((await read({
			'case/sizes.world.json': sizes,
			'case/more.world.json': '{ "world": 1, "parameters": { "h": 5, "d": 31 }, "objects": [] }',
			'case/base.world.json': `{ "world": 1, "shared": ["sizes.world.json",\n "more.world.json"], ${box} }`
		})).errors, [['shared[1]', 2, 'The parameter "d" is in "case/sizes.world.json" and in "case/more.world.json": a name is a parameter once.']]);
	});

	test('a file that is not there, an error of a shared file\'s parameters, and a file that would share itself are errors at the place in "shared"', async () => {
		assert.deepStrictEqual((await read({
			'case/base.world.json': `{ "world": 1,\n "shared": ["sizes.world.json"], "parameters": { "w": 1, "d": 1, "h": 1 }, ${box} }`
		})).errors, [['shared[0]', 2, '"case/sizes.world.json" is not there or cannot be read.']]);
		assert.deepStrictEqual((await read({
			'case/sizes.world.json': '{ "world": 1,\n "parameters": { "w": 65,\n "d": "w +" }, "objects": [] }',
			'case/base.world.json': `{ "world": 1, "shared": ["sizes.world.json"], "parameters": { "w2": 1 }, "objects": [] }`
		})).errors?.map(error => [error[0], error[2]]), [['shared[0]', '"case/sizes.world.json" has an error on line 3: "w +" cannot be worked out: the expression ends too soon.']]);
		const circle = await read({
			'case/a.world.json': '{ "world": 1, "shared": ["b.world.json"], "parameters": { "a": 1 }, "objects": [] }',
			'case/b.world.json': '{ "world": 1, "shared": ["a.world.json"], "parameters": { "b": 1 }, "objects": [] }'
		}, 'case/a.world.json');
		// Each file is read once, so the gathering ends.
		assert.deepStrictEqual(circle.asked, ['case/b.world.json']);
		assert.deepStrictEqual(circle.errors, [['shared[0]', 1, '"case/b.world.json" has an error on line 1: The file would share itself: "case/a.world.json", then "case/b.world.json", then "case/a.world.json".']]);
		assert.deepStrictEqual((await read({ 'case/a.world.json': '{ "world": 1, "shared": ["./a.world.json"], "objects": [] }' }, 'case/a.world.json')).errors,
			[['shared[0]', 1, 'The file would share itself: "case/a.world.json", then "case/a.world.json".']]);
		assert.deepStrictEqual((await read({ 'case/a.world.json': '{ "world": 1, "shared": "sizes.world.json", "objects": [] }' }, 'case/a.world.json')).errors,
			[['shared', 1, '"shared" is a list of the files whose parameters this file has too: ["sizes.world.json"].']]);
		// A file read by one who gathered nothing has no shared file.
		assert.deepStrictEqual(readBaseHalfWorld('{ "world": 1, "shared": ["sizes.world.json"], "objects": [] }').errors?.map(error => error.message), ['"sizes.world.json" is not there or cannot be read.']);
	});

	test('a number set from outside reaches a shared parameter, and what the shared file works out from it', async () => {
		const files = {
			'case/sizes.world.json': '{ "world": 1, "parameters": { "w": 65, "d": "w / 2" }, "objects": [] }',
			'case/base.world.json': `{ "world": 1, "shared": ["sizes.world.json"], "parameters": { "h": "d / 2" }, ${box} }`
		};
		assert.deepStrictEqual([...(await read(files, 'case/base.world.json', new Map([['w', 80]]))).reading.world!.parameters], [['w', 80], ['d', 40], ['h', 20]]);
		assert.deepStrictEqual((await read(files, 'case/base.world.json', new Map([['x', 80]]))).errors?.map(error => error[2]), ['The file has no parameter named "x"; it has "w", "d", "h". "set" reaches a parameter of the file, or one it takes from a file it names in "shared".']);
	});

	test('the files a text names, and the paths that are followed', async () => {
		assert.deepStrictEqual(baseHalfWorldSharedNames('{ // sizes\n "shared": ["a.world.json", "../b.board.json", 3], }'), ['a.world.json', '../b.board.json']);
		assert.deepStrictEqual([baseHalfWorldSharedNames('{ "shared": "a" }'), baseHalfWorldSharedNames('not json'), baseHalfWorldSharedNames('[1]')], [[], [], []]);
		const shared = await gatherBaseHalfWorldShared('{ "shared": ["a.world.json", "gone.world.json"] }', 'x/main.world.json', async path => path === 'x/a.world.json' ? '{ "shared": ["../y/b.world.json"] }' : path === 'y/b.world.json' ? '{}' : undefined);
		assert.deepStrictEqual(baseHalfWorldSharedPaths(shared).sort(), ['x/a.world.json', 'x/gone.world.json', 'y/b.world.json']);
		assert.deepStrictEqual(baseHalfWorldSharedPaths(undefined), []);
	});
});
