/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import * as assert from 'assert';
import { VSBuffer } from '../../../../../base/common/buffer.js';
import { Schemas } from '../../../../../base/common/network.js';
import { URI } from '../../../../../base/common/uri.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { baseHalfWorldUsedPath } from '../../../../../platform/basehalfWorlds/common/basehalfWorldFiles.js';
import { IBaseHalfWorld } from '../../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { readBaseHalfWorld } from '../../../../../platform/basehalfWorlds/common/basehalfWorldReader.js';
import { FileService } from '../../../../../platform/files/common/fileService.js';
import { IFileService } from '../../../../../platform/files/common/files.js';
import { InMemoryFileSystemProvider } from '../../../../../platform/files/common/inMemoryFilesystemProvider.js';
import { NullLogService } from '../../../../../platform/log/common/log.js';
import { BaseHalfWorldFileReads, baseHalfWorldFileText, baseHalfWorldPathFrom, baseHalfWorldReadVersion, baseHalfWorldUsedFilePath, readBaseHalfWorldFile, readBaseHalfWorldUsedFiles } from '../../common/basehalfWorldUsedFiles.js';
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
		const read = await readBaseHalfWorldUsedFiles(new BaseHalfWorldFileReads(reader, at('/work/device/foot.world.json')), world(part('foot')));
		assert.deepStrictEqual({ read, reads }, { read: { used: undefined, files: [], boards: undefined, boardShared: undefined }, reads: [] });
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
		const read = await readBaseHalfWorldUsedFiles(new BaseHalfWorldFileReads(reader, at('/work/device/device.world.json')), world(device));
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
		const again = await readBaseHalfWorldUsedFiles(new BaseHalfWorldFileReads(reader, at('/work/device/device.world.json')), world(device));
		assert.notStrictEqual(baseHalfWorldReadVersion('1-2', again.files), before);
	});

	test('the footprint files a board\'s parts name are read with it, each once, from the folder of the board, and are listed to be followed (D166)', async () => {
		const footprint = '(footprint "pad"\n\t(layer "F.Cu")\n\t(pad "1" smd rect (at 0 0) (size 1 1) (layers "F.Cu"))\n)\n';
		const board = JSON.stringify({ board: 1, outline: { rect: [10, 10] }, parts: [{ name: 'J1', footprint: 'parts/pad.kicad_mod', at: [0, 0] }, { name: 'J2', footprint: { file: 'parts/pad.kicad_mod' }, at: [3, 0] }, { name: 'J3', footprint: '../gone.kicad_mod', at: [-3, 0] }] });
		const device = JSON.stringify({ world: 1, objects: [{ name: 'pcb', board: 'boards/main.board.json' }] });
		await write({ '/work/device/device.world.json': device, '/work/device/boards/main.board.json': board, '/work/device/boards/parts/pad.kicad_mod': footprint });
		// The board of a card or a view: its texts are named from its own folder.
		const reads = new BaseHalfWorldFileReads(reader, at('/work/device/boards/main.board.json'));
		const own = await reads.shared(board, '/work/device/boards/main.board.json');
		assert.deepStrictEqual({ path: own?.path, texts: [...own?.texts ?? []], files: reads.files.map(file => [file.resource.path, file.version]) }, {
			path: 'main.board.json',
			texts: [['parts/pad.kicad_mod', footprint], ['../gone.kicad_mod', undefined]],
			files: [['/work/device/boards/parts/pad.kicad_mod', await versionOf('/work/device/boards/parts/pad.kicad_mod')], ['/work/device/gone.kicad_mod', undefined]]
		});
		// A board a world names is given to the engine's worker with the footprint files its parts name, from the board's folder.
		const read = await readBaseHalfWorldUsedFiles(new BaseHalfWorldFileReads(reader, at('/work/device/device.world.json')), world(device));
		assert.deepStrictEqual({
			shared: [...read.boardShared?.get('/work/device/boards/main.board.json')?.texts ?? []],
			files: read.files.map(file => file.resource.path).sort()
		}, {
			shared: [['boards/parts/pad.kicad_mod', footprint], ['gone.kicad_mod', undefined]],
			files: ['/work/device/boards/main.board.json', '/work/device/boards/parts/pad.kicad_mod', '/work/device/gone.kicad_mod']
		});
		// A file that names no footprint file and shares nothing is read with nothing.
		assert.strictEqual(await new BaseHalfWorldFileReads(reader, at('/work/device/x.board.json')).shared('{ "board": 1, "parts": [ { "footprint": "0603" } ] }', '/work/device/x.board.json'), undefined);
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
		const read = await readBaseHalfWorldUsedFiles(new BaseHalfWorldFileReads(reader, at('/work/device/device.world.json')), world(device));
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
		const read = await readBaseHalfWorldUsedFiles(new BaseHalfWorldFileReads(reader, at('/work/device/device.world.json')), world(device));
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
		const read = await readBaseHalfWorldUsedFiles(new BaseHalfWorldFileReads(reader, resource), world(device));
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
		const read = await readBaseHalfWorldUsedFiles(new BaseHalfWorldFileReads(reader, at('/work/device/device.world.json')), world(device));
		assert.deepStrictEqual({ reads: [...reads].sort(), files: read.files.length }, { reads: ['/work/device/lid.world.json', '/work/device/seal.world.json'], files: 2 });
	});

	test('a file is read with the files it shares sizes with: each once, however many files share it, by its path from the folder of the world', async () => {
		// One file of sizes for the product, the board, and a tray in a folder of its own, which reaches it from there.
		const sizes = '﻿{ "world": 1, "parameters": { "board_w": 46, "board_d": 30 }, "objects": [] }';
		const board = '{ "board": 1, "shared": ["sizes.world.json"], "outline": { "rect": ["board_w", "board_d"] } }';
		const tray = '{ "world": 1, "shared": ["../sizes.world.json"], "parameters": { "gap": 1 }, "objects": [ { "name": "tray", "steps": [ { "name": "floor", "do": "box", "from": [0, 0, 0], "to": ["board_w + gap", "board_d + gap", 2] } ] } ] }';
		const product = '{ "world": 1, "shared": ["sizes.world.json"], "objects": [ { "name": "tray", "file": "parts/tray.world.json" }, { "name": "pcb", "board": "main.board.json", "at": [0, 0, "board_d / 10"] } ] }';
		await write({
			'/work/device/sizes.world.json': sizes,
			'/work/device/main.board.json': board,
			'/work/device/parts/tray.world.json': tray,
			'/work/device/product.world.json': product
		});
		const read = await readBaseHalfWorldFile(reader, at('/work/device/product.world.json'), product);
		const floor = read.used!.files.get('/work/device/parts/tray.world.json')!.world!.objects[0].steps[0];
		assert.deepStrictEqual({
			errors: read.reading.errors,
			// The world's own file was given as text, and every other file is read once.
			reads: [...reads].sort(),
			files: read.files.map(file => [file.resource.path, file.version]),
			// The reader names the file a parameter is written in by its path from the folder of the world.
			shared: [...read.reading.world!.sharedParameters!],
			own: { path: read.shared?.path, texts: [...read.shared!.texts.keys()] },
			at: read.reading.world!.objects[1].at,
			floor: floor.do === 'box' && floor.to,
			traySays: [...read.used!.files.get('/work/device/parts/tray.world.json')!.world!.sharedParameters!],
			// The board is read by the engine's worker, with the files it shares as the window read them, without the mark of the byte order.
			boardShared: [...read.boardShared!].map(([path, shared]) => [path, shared.path, [...shared.texts]])
		}, {
			errors: undefined,
			reads: ['/work/device/main.board.json', '/work/device/parts/tray.world.json', '/work/device/sizes.world.json'],
			files: [
				['/work/device/sizes.world.json', await versionOf('/work/device/sizes.world.json')],
				['/work/device/parts/tray.world.json', await versionOf('/work/device/parts/tray.world.json')],
				['/work/device/main.board.json', await versionOf('/work/device/main.board.json')]
			],
			shared: [['board_w', 'sizes.world.json'], ['board_d', 'sizes.world.json']],
			own: { path: 'product.world.json', texts: ['sizes.world.json'] },
			at: [0, 0, 3],
			floor: [47, 31, 2],
			traySays: [['board_w', 'sizes.world.json'], ['board_d', 'sizes.world.json']],
			boardShared: [['/work/device/main.board.json', 'main.board.json', [['sizes.world.json', sizes.slice(1)]]]]
		});
		// A changed size is another reading of the world, though the world file is as it was.
		const before = baseHalfWorldReadVersion('1-2', read.files);
		await write({ '/work/device/sizes.world.json': sizes.replace('46', '150') });
		const again = await readBaseHalfWorldFile(reader, at('/work/device/product.world.json'), product);
		const wider = again.used!.files.get('/work/device/parts/tray.world.json')!.world!.objects[0].steps[0];
		assert.deepStrictEqual({ differs: baseHalfWorldReadVersion('1-2', again.files) !== before, floor: wider.do === 'box' && wider.to }, { differs: true, floor: [151, 31, 2] });
	});

	test('a shared file that is not there is an error of the file that names it, in words that name it from the folder of the world, and is listed to be followed', async () => {
		const product = '{ "world": 1,\n "shared": ["../common/sizes.world.json"], "objects": [ { "name": "tray", "file": "tray.world.json" } ] }';
		await write({ '/work/device/tray.world.json': '{ "world": 1, "shared": ["more.world.json"], "objects": [] }' });
		const read = await readBaseHalfWorldFile(reader, at('/work/device/product.world.json'), product);
		assert.deepStrictEqual({
			errors: read.reading.errors?.map(error => [error.path, error.line, error.message]),
			// The world is not read, so the files it uses are not: only what the error may be of is followed.
			files: read.files.map(file => [file.resource.path, file.version]),
			used: read.used
		}, {
			errors: [['shared[0]', 2, '"../common/sizes.world.json" is not there or cannot be read.']],
			files: [['/work/common/sizes.world.json', undefined]],
			used: undefined
		});

		// With the sizes there, the world reads; the part whose own shared file is missing fails alone, and that file is followed too.
		await write({ '/work/common/sizes.world.json': '{ "world": 1, "parameters": { "w": 4 }, "objects": [] }' });
		const there = await readBaseHalfWorldFile(reader, at('/work/device/product.world.json'), product);
		assert.deepStrictEqual({
			errors: there.reading.errors,
			tray: there.used?.files.get('/work/device/tray.world.json'),
			files: there.files.map(file => [file.resource.path, file.version !== undefined])
		}, {
			errors: undefined,
			tray: { problem: 'has an error on line 1: "more.world.json" is not there or cannot be read.' },
			files: [['/work/common/sizes.world.json', true], ['/work/device/tray.world.json', true], ['/work/device/more.world.json', false]]
		});
	});

	test('the path of a file from the folder of another is the way a file of that folder names it, and leads back', () => {
		const from = '/work/device/product.world.json';
		const paths = ['/work/device/product.world.json', '/work/device/sizes.world.json', '/work/device/parts/tray.world.json', '/work/common/sizes.world.json', '/other/sizes.world.json'];
		assert.deepStrictEqual(paths.map(path => baseHalfWorldPathFrom(from, path)), ['product.world.json', 'sizes.world.json', 'parts/tray.world.json', '../common/sizes.world.json', '../../other/sizes.world.json']);
		assert.deepStrictEqual(paths.map(path => baseHalfWorldUsedPath(from, baseHalfWorldPathFrom(from, path))), paths);
	});

	test('a mark of the byte order is no part of a world file', async () => {
		assert.deepStrictEqual([baseHalfWorldFileText('﻿{}'), baseHalfWorldFileText('{}'), baseHalfWorldFileText('')], ['{}', '{}', '']);
		await write({ '/work/device/lid.world.json': `﻿${part('lid')}` });
		const read = await readBaseHalfWorldUsedFiles(new BaseHalfWorldFileReads(reader, at('/work/device/device.world.json')), world(assembly('lid.world.json')));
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
