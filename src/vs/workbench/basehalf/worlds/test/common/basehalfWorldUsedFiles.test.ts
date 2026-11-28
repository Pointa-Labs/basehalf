/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import * as assert from 'assert';
import { VSBuffer } from '../../../../../base/common/buffer.js';
import { Schemas } from '../../../../../base/common/network.js';
import { URI } from '../../../../../base/common/uri.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { IBaseHalfWorld } from '../../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { readBaseHalfWorld } from '../../../../../platform/basehalfWorlds/common/basehalfWorldReader.js';
import { FileService } from '../../../../../platform/files/common/fileService.js';
import { IFileService } from '../../../../../platform/files/common/files.js';
import { InMemoryFileSystemProvider } from '../../../../../platform/files/common/inMemoryFilesystemProvider.js';
import { NullLogService } from '../../../../../platform/log/common/log.js';
import { baseHalfWorldFileText, baseHalfWorldReadVersion, baseHalfWorldUsedFilePath, readBaseHalfWorldUsedFiles } from '../../common/basehalfWorldUsedFiles.js';
import { baseHalfWorldVersion } from '../../common/basehalfWorlds.js';

const at = (path: string) => URI.from({ scheme: Schemas.inMemory, path });

/** A world of one object with a box of a height. */
const part = (name: string, height = 3) => `{ "world": 1, "objects": [ { "name": "${name}", "steps": [ { "name": "pad", "do": "box", "from": [0, 0, 0], "to": [8, 8, ${height}] } ] } ] }`;
/** A world whose objects are each the object of a file. */
const assembly = (...files: string[]) => JSON.stringify({ world: 1, objects: files.map((file, index) => ({ name: `part-${index + 1}`, file })) });

suite('BaseHalf worlds: the files a world uses, read for the window', () => {
	const store = ensureNoDisposablesAreLeakedInTestSuite();

	let fileService: FileService;
	/** The paths that were read, in order. */
	let reads: string[];
	let reader: Pick<IFileService, 'readFile'>;

	setup(() => {
		fileService = store.add(new FileService(new NullLogService()));
		store.add(fileService.registerProvider(Schemas.inMemory, store.add(new InMemoryFileSystemProvider())));
		reads = [];
		reader = {
			readFile: (resource, options, token) => {
				reads.push(resource.path);
				return fileService.readFile(resource, options, token);
			}
		};
	});

	async function write(files: Record<string, string>): Promise<void> {
		for (const [path, text] of Object.entries(files)) {
			await fileService.writeFile(at(path), VSBuffer.fromString(text));
		}
	}

	function world(text: string): IBaseHalfWorld {
		const reading = readBaseHalfWorld(text);
		assert.deepStrictEqual(reading.errors, undefined);
		return reading.world!;
	}

	const versionOf = async (path: string) => baseHalfWorldVersion(await fileService.resolve(at(path), { resolveMetadata: true }));

	test('a world whose objects have steps of their own uses no file, and nothing is read', async () => {
		const read = await readBaseHalfWorldUsedFiles(reader, at('/work/device/foot.world.json'), world(part('foot')));
		assert.deepStrictEqual({ read, reads }, { read: { used: undefined, files: [], boards: undefined }, reads: [] });
	});

	test('a board that a world names is read as its text, once, from the folder of the file that names it, and is followed as a world file is', async () => {
		// The device has the board twice, and a tray from a folder of parts that has a board of its own beside it.
		const device = JSON.stringify({ world: 1, objects: [{ name: 'pcb', board: 'main.board.json' }, { name: 'spare', board: 'main.board.json', at: [0, 0, 9] }, { name: 'tray', file: 'parts/tray.world.json' }, { name: 'lost', board: 'gone.board.json' }] });
		const tray = JSON.stringify({ world: 1, objects: [{ name: 'tray', steps: [{ name: 'floor', do: 'box', from: [0, 0, 0], to: [8, 8, 1] }] }, { name: 'daughter', board: 'small.board.json' }] });
		await write({
			'/work/device/device.world.json': device,
			'/work/device/main.board.json': '\uFEFF{ "board": 1, "outline": { "rect": [46, 30] } }',
			'/work/device/parts/tray.world.json': tray,
			'/work/device/parts/small.board.json': '{ "board": 1, "outline": { "rect": [10, 10] } }'
		});
		const read = await readBaseHalfWorldUsedFiles(reader, at('/work/device/device.world.json'), world(device));
		assert.deepStrictEqual({
			reads: [...reads].sort(),
			files: read.files.map(file => [file.resource.path, file.version]).sort(),
			// The texts of the boards that are there, without the mark of the byte order; the engine's worker reads them.
			texts: [...read.boards ?? []],
			// Until then the board is in the world's files as one that was not read as a board, and one that is not there as not there.
			boards: [...read.used?.boards ?? []],
			worlds: [...read.used?.files.keys() ?? []]
		}, {
			reads: ['/work/device/gone.board.json', '/work/device/main.board.json', '/work/device/parts/small.board.json', '/work/device/parts/tray.world.json'],
			files: [
				['/work/device/gone.board.json', undefined],
				['/work/device/main.board.json', await versionOf('/work/device/main.board.json')],
				['/work/device/parts/small.board.json', await versionOf('/work/device/parts/small.board.json')],
				['/work/device/parts/tray.world.json', await versionOf('/work/device/parts/tray.world.json')]
			],
			texts: [
				['/work/device/main.board.json', '{ "board": 1, "outline": { "rect": [46, 30] } }'],
				['/work/device/parts/small.board.json', '{ "board": 1, "outline": { "rect": [10, 10] } }']
			],
			boards: [
				['/work/device/main.board.json', { problem: 'was read as text, and the engine did not read it as a board' }],
				['/work/device/gone.board.json', { problem: 'is not there or cannot be read' }],
				['/work/device/parts/small.board.json', { problem: 'was read as text, and the engine did not read it as a board' }]
			],
			worlds: ['/work/device/parts/tray.world.json']
		});
		// A change of the board is another reading of the world.
		const before = baseHalfWorldReadVersion('1-2', read.files);
		await write({ '/work/device/main.board.json': '{ "board": 1, "outline": { "rect": [48, 30] } }' });
		const again = await readBaseHalfWorldUsedFiles(reader, at('/work/device/device.world.json'), world(device));
		assert.notStrictEqual(baseHalfWorldReadVersion('1-2', again.files), before);
	});

	test('each file is read once, from the folder of the file that names it, with the version of what was read', async () => {
		const device = assembly('lid.world.json', 'parts/foot.world.json', 'parts/foot.world.json', 'parts/stand.world.json');
		await write({
			'/work/device/device.world.json': device,
			'/work/device/lid.world.json': part('lid', 2),
			'/work/device/parts/foot.world.json': part('foot'),
			// The stand is made of the foot, which the device uses too, and names it from its own folder.
			'/work/device/parts/stand.world.json': assembly('foot.world.json')
		});
		const read = await readBaseHalfWorldUsedFiles(reader, at('/work/device/device.world.json'), world(device));
		const paths = ['/work/device/lid.world.json', '/work/device/parts/foot.world.json', '/work/device/parts/stand.world.json'];
		assert.deepStrictEqual({
			reads: [...reads].sort(),
			path: read.used?.path,
			used: [...read.used!.files].map(([path, file]) => [path, file.world?.objects.map(object => object.name), file.problem]).sort(),
			files: read.files.map(file => [file.resource.toString(), file.version]).sort()
		}, {
			reads: paths,
			path: '/work/device/device.world.json',
			used: [[paths[0], ['lid'], undefined], [paths[1], ['foot'], undefined], [paths[2], ['part-1'], undefined]],
			files: await Promise.all(paths.map(async path => [at(path).toString(), await versionOf(path)]))
		});
	});

	test('a file that is not there, and a file with an error, each say so for the objects that name them', async () => {
		const device = assembly('lid.world.json', 'gone.world.json', 'broken.world.json');
		await write({
			'/work/device/lid.world.json': part('lid'),
			'/work/device/broken.world.json': '{ "world": 1,\n  "objects": [ { "name": "knob", "steps": [], "colour": "#ffffff" } ]\n}'
		});
		const read = await readBaseHalfWorldUsedFiles(reader, at('/work/device/device.world.json'), world(device));
		const used = read.used!.files;
		assert.deepStrictEqual({
			lid: !!used.get('/work/device/lid.world.json')?.world,
			gone: used.get('/work/device/gone.world.json'),
			broken: /^has an error on line 2: /.test(used.get('/work/device/broken.world.json')?.problem ?? ''),
			// A file that is not there has no version: the world is built again when it appears.
			versions: read.files.map(file => [file.resource.path.slice('/work/device/'.length), file.version !== undefined]).sort(),
			reads: reads.length
		}, {
			lid: true,
			gone: { problem: 'is not there or cannot be read' },
			broken: true,
			versions: [['broken.world.json', true], ['gone.world.json', false], ['lid.world.json', true]],
			reads: 3
		});
	});

	test('a path may begin with ../ and lead out of the workspace folder, and is told to agents from that folder', async () => {
		const device = assembly('../parts/foot.world.json', '../../shared/./knob.world.json');
		await write({
			'/work/device/parts/foot.world.json': part('foot'),
			'/work/shared/knob.world.json': part('knob')
		});
		const resource = at('/work/device/assembly/device.world.json');
		const read = await readBaseHalfWorldUsedFiles(reader, resource, world(device));
		const folder = at('/work/device');
		assert.deepStrictEqual({
			files: read.files.map(file => [file.resource.toString(), file.version !== undefined]),
			built: [...read.used!.files].map(([path, file]) => [path, !!file.world]),
			told: read.files.map(file => baseHalfWorldUsedFilePath(folder, resource, file.resource.path))
		}, {
			files: [[at('/work/device/parts/foot.world.json').toString(), true], [at('/work/shared/knob.world.json').toString(), true]],
			built: [['/work/device/parts/foot.world.json', true], ['/work/shared/knob.world.json', true]],
			// A file of the workspace folder as its cards are told, and one outside it by the way there.
			told: ['parts/foot.world.json', '../shared/knob.world.json']
		});
	});

	test('files that use each other in a circle are each read once, and the world itself is not read again', async () => {
		const device = assembly('lid.world.json');
		await write({
			'/work/device/device.world.json': device,
			'/work/device/lid.world.json': assembly('seal.world.json', 'device.world.json'),
			'/work/device/seal.world.json': assembly('lid.world.json')
		});
		const read = await readBaseHalfWorldUsedFiles(reader, at('/work/device/device.world.json'), world(device));
		assert.deepStrictEqual({ reads: [...reads].sort(), files: read.files.length }, { reads: ['/work/device/lid.world.json', '/work/device/seal.world.json'], files: 2 });
	});

	test('a mark of the byte order is no part of a world file', async () => {
		assert.deepStrictEqual([baseHalfWorldFileText('﻿{}'), baseHalfWorldFileText('{}'), baseHalfWorldFileText('')], ['{}', '{}', '']);
		await write({ '/work/device/lid.world.json': `﻿${part('lid')}` });
		const read = await readBaseHalfWorldUsedFiles(reader, at('/work/device/device.world.json'), world(assembly('lid.world.json')));
		assert.deepStrictEqual(read.used!.files.get('/work/device/lid.world.json')?.world?.objects.map(object => object.name), ['lid']);
	});

	test('one reading of a world is told from another by the version of its file and of each file it uses', () => {
		const lid = at('/work/device/lid.world.json');
		const foot = at('/work/device/parts/foot.world.json');
		const versions = [
			baseHalfWorldReadVersion('10-200', []),
			baseHalfWorldReadVersion('10-200', [{ resource: lid, version: '5-640' }, { resource: foot, version: '6-80' }]),
			baseHalfWorldReadVersion('10-200', [{ resource: lid, version: '5-640' }, { resource: foot, version: '7-81' }]),
			baseHalfWorldReadVersion('10-200', [{ resource: lid, version: '5-640' }, { resource: foot, version: undefined }]),
			baseHalfWorldReadVersion('11-200', [{ resource: lid, version: '5-640' }, { resource: foot, version: '6-80' }]),
			baseHalfWorldReadVersion('10-200', [{ resource: lid, version: '5-640' }, { resource: foot, version: '6-80' }])
		];
		assert.deepStrictEqual({ alone: versions[0], differ: new Set(versions).size, same: versions[1] === versions[5] }, { alone: '10-200', differ: 5, same: true });
	});
});
