/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { DeferredPromise, timeout } from '../../../../../base/common/async.js';
import { VSBuffer } from '../../../../../base/common/buffer.js';
import { Schemas } from '../../../../../base/common/network.js';
import { joinPath } from '../../../../../base/common/resources.js';
import { URI } from '../../../../../base/common/uri.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { IBaseHalfWorld } from '../../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { readBaseHalfWorld } from '../../../../../platform/basehalfWorlds/common/basehalfWorldReader.js';
import { IBaseHalfWorldBuiltObjectData } from '../../../../../platform/basehalfWorlds/common/basehalfWorldWorkerProtocol.js';
import { IEnvironmentService } from '../../../../../platform/environment/common/environment.js';
import { FileService } from '../../../../../platform/files/common/fileService.js';
import { InMemoryFileSystemProvider } from '../../../../../platform/files/common/inMemoryFilesystemProvider.js';
import { NullLogService } from '../../../../../platform/log/common/log.js';
import { IBaseHalfWorldBuilt, IBaseHalfWorldEngineService, IBaseHalfWorldWanted } from '../../browser/basehalfWorldEngineService.js';
import { BaseHalfWorldPictureService } from '../../browser/basehalfWorldPictures.js';
import { baseHalfWorldPictureKey, parseBaseHalfWorldPictureEntry } from '../../common/basehalfWorldPictureCache.js';
import { baseHalfWorldVersion } from '../../common/basehalfWorlds.js';

const WORLD = URI.file('/workspace/parts/enclosure.world.json');
/** A part that a world beside it uses. */
const LID = URI.file('/workspace/parts/lid.world.json');
const CACHE = URI.file('/application/cache');
const PICTURES = joinPath(CACHE, 'CachedWorldPictures');
const KEY = baseHalfWorldPictureKey(WORLD);
const PICTURE = joinPath(PICTURES, `${KEY}.webp`);
const ENTRY = joinPath(PICTURES, `${KEY}.json`);

/** A world of one object: a box of a height, and its upright edges rounded. The second step is on line 6. */
function boxWorld(height = 30, radius: number | string = 4): string {
	return [
		'{',
		'\t"world": 1,',
		'\t"objects": [',
		'\t\t{ "name": "part", "steps": [',
		`\t\t\t{ "name": "body", "do": "box", "from": [0, 0, 0], "to": [40, 20, ${height}] },`,
		`\t\t\t{ "name": "corners", "do": "fillet", "edges": { "along": "z" }, "radius": ${JSON.stringify(radius)} }`,
		'\t\t] }',
		'\t]',
		'}'
	].join('\n');
}

/** A world of two objects: a box of its own on line 4, and the object of the file of the lid on line 5. */
function deviceWorld(own = true): string {
	return [
		'{',
		'\t"world": 1,',
		'\t"objects": [',
		...(own ? ['\t\t{ "name": "part", "steps": [ { "name": "body", "do": "box", "from": [0, 0, 0], "to": [40, 20, 30] } ] },'] : []),
		'\t\t{ "name": "lid", "file": "lid.world.json" }',
		'\t]',
		'}'
	].join('\n');
}

/** A picture 8 wide and 6 high as the engine draws it: clear, with a body of light grey in the middle four columns. */
function drawnPicture(): { readonly width: number; readonly height: number; readonly pixels: Uint8ClampedArray } {
	const pixels = new Uint8ClampedArray(8 * 6 * 4);
	for (let y = 0; y < 6; y++) {
		for (let x = 2; x < 6; x++) {
			pixels.set([205, 210, 217, 255], (y * 8 + x) * 4);
		}
	}
	return { width: 8, height: 6, pixels };
}

function builtObject(steps: IBaseHalfWorldBuiltObjectData['steps'], closed = true): IBaseHalfWorldBuiltObjectData {
	return { name: 'part', color: undefined, from: undefined, error: undefined, steps, faces: [], bounds: { min: [0, 0, 0], max: [40, 20, 30], closed, pieces: 1 }, mesh: undefined };
}

/** A world in which every step built, with its picture. */
function builtWorld(): IBaseHalfWorldBuilt {
	return { ok: true, objects: [builtObject([{ name: 'body', state: 'built' }, { name: 'corners', state: 'built' }])], interferences: [], picture: drawnPicture(), took: 1 };
}

/** An engine that builds nothing: it lists what it is asked, and a test answers each build. */
class StandInEngine implements IBaseHalfWorldEngineService {
	declare readonly _serviceBrand: undefined;
	readonly builds: { readonly key: string; readonly world: IBaseHalfWorld; readonly wanted: IBaseHalfWorldWanted; readonly answer: DeferredPromise<IBaseHalfWorldBuilt | undefined> }[] = [];
	readonly forgotten: string[] = [];
	/** What every build answers at once, for a test that does not answer each. */
	answers: (() => IBaseHalfWorldBuilt | undefined) | undefined = builtWorld;

	build(key: string, world: IBaseHalfWorld, wanted: IBaseHalfWorldWanted): Promise<IBaseHalfWorldBuilt | undefined> {
		const answer = new DeferredPromise<IBaseHalfWorldBuilt | undefined>();
		this.builds.push({ key, world, wanted, answer });
		if (this.answers) {
			try {
				void answer.complete(this.answers());
			} catch (error) {
				void answer.error(error);
			}
		}
		return answer.p;
	}

	forget(key: string): void {
		this.forgotten.push(key);
	}
}

/** The height of the box of the world a build was asked for. */
function heightOf(world: IBaseHalfWorld): number {
	const body = world.objects[0].steps[0];
	return body.do === 'box' ? body.to[2] : Number.NaN;
}

/** The height of the box of the lid that a build was given with its world, or why the lid's file gave none. */
function lidOf(wanted: IBaseHalfWorldWanted): number | string | undefined {
	const lid = wanted.used?.files.get(LID.path);
	return lid?.world ? heightOf(lid.world) : lid?.problem;
}

async function until(condition: () => boolean): Promise<void> {
	for (let turn = 0; turn < 500 && !condition(); turn++) {
		await timeout(1);
	}
	assert.ok(condition(), 'What the test waited for did not come.');
}

suite('BaseHalfWorldPictureService', () => {
	const store = ensureNoDisposablesAreLeakedInTestSuite();

	let fileService: FileService;

	setup(() => {
		fileService = store.add(new FileService(new NullLogService()));
		store.add(fileService.registerProvider(Schemas.file, store.add(new InMemoryFileSystemProvider())));
	});

	/** A window's service on the disk of the test, with its own engine. */
	function openWindow(): { readonly service: BaseHalfWorldPictureService; readonly engine: StandInEngine } {
		const engine = new StandInEngine();
		const service = store.add(new BaseHalfWorldPictureService(fileService, { cacheHome: CACHE } as IEnvironmentService, engine, new NullLogService()));
		return { service, engine };
	}

	async function write(text: string): Promise<void> {
		await fileService.writeFile(WORLD, VSBuffer.fromString(text));
	}

	async function entry() {
		return parseBaseHalfWorldPictureEntry((await fileService.readFile(ENTRY)).value.toString());
	}

	test('turns the pixels of a built world into a picture in the application\'s cache, clear where no body is', async () => {
		await write(boxWorld());
		const { service, engine } = openWindow();
		assert.deepStrictEqual([service.peek(WORLD, '10-200'), service.last(WORLD)], [undefined, undefined]);

		const made = await service.picture(WORLD, '10-200');
		assert.deepStrictEqual({
			builds: engine.builds.map(build => ({ key: build.key, wanted: build.wanted, height: heightOf(build.world) })),
			forgotten: engine.forgotten,
			made: { ...made, picture: made.picture && { ...made.picture, resource: made.picture.resource.toString() } },
			entry: await entry(),
			known: [service.peek(WORLD, '10-200') === made, service.peek(WORLD, '11-200'), service.last(WORLD) === made]
		}, {
			builds: [{
				key: `card:${WORLD.toString()}`,
				// The card's proportions, 4:3, from the front, the right, and above, in the world's own colours.
				// It asks which objects share space, for the card's mark.
				wanted: { picture: { width: 960, height: 720, view: 'iso', bodyColor: [205, 210, 217], edgeColor: [46, 52, 62] }, checks: true },
				height: 30
			}],
			forgotten: [],
			made: { picture: { resource: PICTURE.with({ query: 'basehalfWorldPicture=3%3A10-200' }).toString(), width: 8, height: 6 }, ok: true, failedSteps: 0, openBodies: 0, piecedBodies: 0, failedObjects: 0, interferences: 0 },
			entry: { version: '3:10-200', picture: { width: 8, height: 6 }, ok: true, failedSteps: 0, openBodies: 0, piecedBodies: 0, failedObjects: 0, interferences: 0 },
			known: [true, undefined, true]
		});

		// The file is a WebP picture of the engine's size that is clear where the engine left it clear, and loses nothing of the rest.
		const bytes = (await fileService.readFile(PICTURE)).value.buffer;
		assert.deepStrictEqual([String.fromCharCode(...bytes.subarray(0, 4)), String.fromCharCode(...bytes.subarray(8, 12))], ['RIFF', 'WEBP']);
		const bitmap = await createImageBitmap(new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'image/webp' }));
		const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
		const context = canvas.getContext('2d')!;
		context.drawImage(bitmap, 0, 0);
		bitmap.close();
		const read = context.getImageData(0, 0, canvas.width, canvas.height).data;
		const at = (x: number, y: number) => [...read.subarray((y * 8 + x) * 4, (y * 8 + x) * 4 + 4)];
		assert.deepStrictEqual({ size: [canvas.width, canvas.height], clear: [at(0, 0)[3], at(7, 5)[3]], body: [at(2, 0), at(4, 3), at(5, 5)] }, {
			size: [8, 6],
			clear: [0, 0],
			// The world's own colours, as the engine drew them.
			body: [[205, 210, 217, 255], [205, 210, 217, 255], [205, 210, 217, 255]]
		});
	});

	test('answers an error of the file with the first error\'s words, place, and line, and builds nothing', async () => {
		const text = boxWorld(30, 'wide');
		const first = readBaseHalfWorld(text).errors![0];
		await write(text);
		const { service, engine } = openWindow();

		const made = await service.picture(WORLD, '10-200');
		assert.deepStrictEqual({ made, where: [first.path, first.line], builds: engine.builds.length, entry: await entry(), picture: await fileService.exists(PICTURE) }, {
			made: { ok: false, failedSteps: 0, openBodies: 0, piecedBodies: 0, failedObjects: 0, interferences: 0, problem: { kind: 'file', message: first.message, path: 'objects[0].steps[1].radius', line: 6 } },
			where: ['objects[0].steps[1].radius', 6],
			builds: 0,
			// The words are kept: the next window says them without reading the file.
			entry: { version: '3:10-200', ok: false, failedSteps: 0, openBodies: 0, piecedBodies: 0, failedObjects: 0, interferences: 0, problem: { kind: 'file', message: first.message, path: 'objects[0].steps[1].radius', line: 6 } },
			picture: false
		});

		// What is not JSON is an error of the file as a whole.
		await write('{ "world": 1, "objects": [');
		const broken = await service.picture(WORLD, '11-26');
		assert.deepStrictEqual([broken.problem?.kind, typeof broken.problem?.message, broken.problem?.line, broken.picture, engine.builds.length], ['file', 'string', 1, undefined, 0]);
	});

	test('a build that a newer one replaced is asked again with what the file holds then, and is no failure', async () => {
		await write(boxWorld(30));
		const { service, engine } = openWindow();
		engine.answers = undefined;

		const asked = service.picture(WORLD, '10-200');
		await until(() => engine.builds.length === 1);
		// The file changes, and the build that had not begun is replaced.
		await write(boxWorld(45));
		void engine.builds[0].answer.complete(undefined);
		await until(() => engine.builds.length === 2);
		void engine.builds[1].answer.complete(builtWorld());

		const made = await asked;
		assert.deepStrictEqual({ heights: engine.builds.map(build => heightOf(build.world)), picture: !!made.picture, problem: made.problem, ok: made.ok, kept: (await entry())?.version }, {
			heights: [30, 45],
			picture: true,
			problem: undefined,
			ok: true,
			kept: '3:10-200'
		});
	});

	test('an older version that is answered after a newer one was asked for gives the newer picture, built once', async () => {
		await write(boxWorld(30));
		const { service, engine } = openWindow();
		engine.answers = undefined;

		const older = service.picture(WORLD, '10-200');
		await until(() => engine.builds.length === 1);
		await write(boxWorld(45));
		const newer = service.picture(WORLD, '11-200');
		await until(() => engine.builds.length === 2);
		// The engine drops the build of the older version for the newer one of the same key.
		void engine.builds[0].answer.complete(undefined);
		void engine.builds[1].answer.complete(builtWorld());

		const [olderMade, newerMade] = await Promise.all([older, newer]);
		assert.deepStrictEqual({
			same: olderMade === newerMade,
			heights: engine.builds.map(build => heightOf(build.world)),
			version: newerMade.picture?.resource.query,
			known: [service.peek(WORLD, '10-200'), service.peek(WORLD, '11-200') === newerMade, service.last(WORLD) === newerMade],
			kept: (await entry())?.version
		}, {
			same: true,
			heights: [30, 45],
			version: 'basehalfWorldPicture=3%3A11-200',
			known: [undefined, true, true],
			kept: '3:11-200'
		});
	});

	test('serves the cache for the same version of a file, in this window and the next, and builds again for a new one', async () => {
		await write(boxWorld(30));
		const first = openWindow();
		const made = await first.service.picture(WORLD, '10-200');
		const again = await first.service.picture(WORLD, '10-200');

		// Another window finds the entry and the picture, and builds nothing.
		const second = openWindow();
		const cached = await second.service.picture(WORLD, '10-200');
		assert.deepStrictEqual({
			again: again === made,
			builds: [first.engine.builds.length, second.engine.builds.length],
			cached: { ...cached, picture: cached.picture?.resource.toString() },
			known: second.service.peek(WORLD, '10-200') === cached
		}, {
			again: true,
			builds: [1, 0],
			cached: { ...made, picture: made.picture?.resource.toString() },
			known: true
		});

		// The file changes: its picture is made again, and the window knows the new version alone.
		await write(boxWorld(45));
		const changed = await second.service.picture(WORLD, '11-200');
		assert.deepStrictEqual({
			heights: second.engine.builds.map(build => heightOf(build.world)),
			version: changed.picture?.resource.query,
			known: [second.service.peek(WORLD, '10-200'), second.service.peek(WORLD, '11-200') === changed, second.service.last(WORLD) === changed],
			kept: (await entry())?.version
		}, {
			heights: [45],
			version: 'basehalfWorldPicture=3%3A11-200',
			known: [undefined, true, true],
			kept: '3:11-200'
		});

		// An entry whose picture is gone is made again.
		await fileService.del(PICTURE);
		const third = openWindow();
		await third.service.picture(WORLD, '11-200');
		assert.deepStrictEqual([third.engine.builds.length, await fileService.exists(PICTURE)], [1, true]);
	});

	test('a world in which a step failed shows what built and counts the step; one of which nothing built says the step\'s error', async () => {
		await write(boxWorld(30, 400));
		const { service, engine } = openWindow();
		const failed = [{ name: 'body', state: 'built' as const }, { name: 'corners', state: 'failed' as const, error: 'The radius 400 is too large for these edges.' }];
		engine.answers = () => ({ ok: false, objects: [builtObject(failed)], interferences: [], picture: drawnPicture(), took: 1 });
		const marked = await service.picture(WORLD, '10-200');

		// The first step of the only object failed: there is no body to draw.
		engine.answers = () => ({ ok: false, objects: [{ ...builtObject([{ name: 'body', state: 'failed', error: 'A box has three sides longer than nothing.' }, { name: 'corners', state: 'not tried' }]), bounds: undefined }], interferences: [], picture: undefined, took: 1 });
		const nothing = await service.picture(WORLD, '11-200');

		// A body that is not one closed solid is drawn, and marked.
		engine.answers = () => ({ ok: false, objects: [builtObject([{ name: 'body', state: 'built' }, { name: 'corners', state: 'built' }], false)], interferences: [], picture: drawnPicture(), took: 1 });
		const open = await service.picture(WORLD, '12-200');

		// A body that is closed and in several pieces is drawn, and counted apart from one that is not closed.
		engine.answers = () => ({ ok: false, objects: [{ ...builtObject([{ name: 'body', state: 'built' }, { name: 'corners', state: 'built' }]), bounds: { min: [0, 0, 0], max: [40, 20, 30], closed: true, pieces: 4 } }], interferences: [], picture: drawnPicture(), took: 1 });
		const pieced = await service.picture(WORLD, '12-201');

		// A world without objects builds, and has nothing to draw.
		await write('{ "world": 1, "objects": [] }');
		engine.answers = () => ({ ok: true, objects: [], interferences: [], picture: undefined, took: 1 });
		const empty = await service.picture(WORLD, '13-29');

		assert.deepStrictEqual({
			marked: { picture: !!marked.picture, ok: marked.ok, failedSteps: marked.failedSteps, openBodies: marked.openBodies, piecedBodies: marked.piecedBodies, problem: marked.problem },
			nothing,
			open: { picture: !!open.picture, ok: open.ok, failedSteps: open.failedSteps, openBodies: open.openBodies, piecedBodies: open.piecedBodies },
			pieced: { picture: !!pieced.picture, ok: pieced.ok, openBodies: pieced.openBodies, piecedBodies: pieced.piecedBodies },
			empty
		}, {
			marked: { picture: true, ok: false, failedSteps: 1, openBodies: 0, piecedBodies: 0, problem: undefined },
			nothing: { ok: false, failedSteps: 1, openBodies: 0, piecedBodies: 0, failedObjects: 0, interferences: 0, problem: { kind: 'nothingBuilt', message: 'A box has three sides longer than nothing.', path: 'objects[0].steps[0]', line: 5 } },
			open: { picture: true, ok: false, failedSteps: 0, openBodies: 1, piecedBodies: 0 },
			pieced: { picture: true, ok: false, openBodies: 0, piecedBodies: 1 },
			empty: { ok: true, failedSteps: 0, openBodies: 0, piecedBodies: 0, failedObjects: 0, interferences: 0, problem: { kind: 'noObjects', message: '' } }
		});
	});

	test('a world that names a board gives the engine the board\'s text, and a board that changes is told as a part is', async () => {
		const BOARD = URI.file('/workspace/parts/main.board.json');
		await write('{ "world": 1, "objects": [ { "name": "pcb", "board": "main.board.json" } ] }');
		await fileService.writeFile(BOARD, VSBuffer.fromString('{ "board": 1, "outline": { "rect": [46, 30] } }'));
		const { service, engine } = openWindow();
		const changes: string[] = [];
		store.add(service.onDidChangeWorld(world => changes.push(world.path)));
		await service.picture(WORLD, '10-200');
		const kept = await entry();
		assert.deepStrictEqual({
			boards: [...engine.builds[0].wanted.boards ?? []],
			// The board file is among the files the kept picture is of.
			used: kept?.used?.map(file => [file.path, file.version !== undefined])
		}, {
			boards: [[BOARD.path, '{ "board": 1, "outline": { "rect": [46, 30] } }']],
			used: [[BOARD.path, true]]
		});

		// An agent changes the board: who draws the world's card is told, and the next picture is built with the board as it is now.
		await fileService.writeFile(BOARD, VSBuffer.fromString('{ "board": 1, "outline": { "rect": [50, 30] } }'));
		await until(() => changes.length === 1);
		await service.picture(WORLD, '10-200');
		assert.deepStrictEqual([changes, engine.builds.length, engine.builds[1].wanted.boards?.get(BOARD.path)], [[WORLD.path], 2, '{ "board": 1, "outline": { "rect": [50, 30] } }']);

		// The next window does not hold the picture made before the board changed for the world's.
		const next = openWindow();
		await next.service.picture(WORLD, '10-200');
		assert.strictEqual(next.engine.builds.length, 0);
		await fileService.writeFile(BOARD, VSBuffer.fromString('{ "board": 1, "outline": { "rect": [52, 30] } }'));
		const later = openWindow();
		await later.service.picture(WORLD, '10-200');
		assert.strictEqual(later.engine.builds.length, 1);
	});

	test('a picture is of the world and of the files it uses: a part that changes is told, and the next picture is built with what it holds then', async () => {
		await write(deviceWorld());
		await fileService.writeFile(LID, VSBuffer.fromString(boxWorld(2)));
		const lidVersion = async () => baseHalfWorldVersion(await fileService.resolve(LID, { resolveMetadata: true }));
		const { service, engine } = openWindow();
		const told: string[] = [];
		store.add(service.onDidChangeWorld(world => told.push(world.toString())));

		const made = await service.picture(WORLD, '10-200');
		const first = await lidVersion();
		assert.deepStrictEqual({
			given: engine.builds.map(build => [build.wanted.used?.path, lidOf(build.wanted), build.wanted.checks]),
			used: (await entry())?.used,
			told
		}, {
			// The engine is given the world's path, from which it finds the lid, and the lid as it was read.
			given: [[WORLD.path, 2, true]],
			used: [{ path: LID.path, version: first }],
			told: []
		});

		// The lid is rewritten: the world's picture is of what the lid held before.
		await fileService.writeFile(LID, VSBuffer.fromString(boxWorld(12)));
		await until(() => told.length === 1);
		assert.deepStrictEqual({ told, known: service.peek(WORLD, '10-200'), last: service.last(WORLD) === made }, { told: [WORLD.toString()], known: undefined, last: true });
		const again = await service.picture(WORLD, '10-200');
		const second = await lidVersion();
		// One change that the file service tells twice, as an operation and as a change on disk, counts once.
		await timeout(30);
		assert.deepStrictEqual({
			lids: engine.builds.map(build => lidOf(build.wanted)),
			used: (await entry())?.used,
			// The same world file, and another picture: its address differs, so the window does not show the old one.
			version: (await entry())?.version,
			address: again.picture?.resource.query !== made.picture?.resource.query,
			known: [service.peek(WORLD, '10-200') === again, service.last(WORLD) === again],
			told: told.length,
			versions: first !== second
		}, {
			lids: [2, 12],
			used: [{ path: LID.path, version: second }],
			version: '3:10-200',
			address: true,
			known: [true, true],
			told: 1,
			versions: true
		});

		// The lid goes: the world is built again without it, and the entry says that it was not there.
		await fileService.del(LID);
		await until(() => told.length === 2);
		await service.picture(WORLD, '10-200');
		assert.deepStrictEqual({ lids: engine.builds.map(build => lidOf(build.wanted)), used: (await entry())?.used }, {
			lids: [2, 12, 'is not there or cannot be read'],
			used: [{ path: LID.path }]
		});
	});

	test('the entry of a world of parts holds while every part has its version, also in the next window, and is made again when one changed', async () => {
		await write(deviceWorld());
		await fileService.writeFile(LID, VSBuffer.fromString(boxWorld(2)));
		const first = openWindow();
		const made = await first.service.picture(WORLD, '10-200');

		// The next window finds the entry, asks what version the lid has now, and builds nothing.
		const second = openWindow();
		const cached = await second.service.picture(WORLD, '10-200');
		assert.deepStrictEqual({ builds: [first.engine.builds.length, second.engine.builds.length], cached: { ...cached, picture: cached.picture?.resource.toString() } }, {
			builds: [1, 0],
			cached: { ...made, picture: made.picture?.resource.toString() }
		});
		// It follows the lid from the entry alone: a change is told there too.
		const told: string[] = [];
		store.add(second.service.onDidChangeWorld(world => told.push(world.toString())));
		await fileService.writeFile(LID, VSBuffer.fromString(boxWorld(12)));
		await until(() => told.length === 1);

		// A window that opens after the lid changed has an entry of the lid as it was: the picture is made again.
		const third = openWindow();
		const remade = await third.service.picture(WORLD, '10-200');
		assert.deepStrictEqual({ lids: third.engine.builds.map(build => lidOf(build.wanted)), address: remade.picture?.resource.query !== made.picture?.resource.query }, { lids: [12], address: true });

		// A world that stops using the lid is followed no more.
		await write(boxWorld(30));
		await third.service.picture(WORLD, '11-200');
		const thirdTold: string[] = [];
		store.add(third.service.onDidChangeWorld(world => thirdTold.push(world.toString())));
		await fileService.writeFile(LID, VSBuffer.fromString(boxWorld(120)));
		await timeout(30);
		assert.deepStrictEqual(thirdTold, []);
	});

	test('the mark counts the objects that could not be taken from their file and the pairs that share space, and nothing built says the first error', async () => {
		await write(deviceWorld());
		const { service, engine } = openWindow();
		const missing = 'The file lid.world.json is not there or cannot be read.';
		const lid: IBaseHalfWorldBuiltObjectData = { ...builtObject([]), name: 'lid', error: missing, bounds: undefined };
		// The box built, the lid's file is not there, and the box shares space with a third object.
		engine.answers = () => ({
			ok: false,
			objects: [builtObject([{ name: 'body', state: 'built' }]), lid, { ...builtObject([{ name: 'pin', state: 'built' }]), name: 'pin' }],
			interferences: [{ a: 'part', b: 'pin', volume: 85.3 }],
			picture: drawnPicture(),
			took: 1
		});
		const marked = await service.picture(WORLD, '10-200');
		const kept = await entry();

		// The lid is the only object, and its file is not there: there is no body to draw.
		await write(deviceWorld(false));
		engine.answers = () => ({ ok: false, objects: [lid], interferences: [], picture: undefined, took: 1 });
		const nothing = await service.picture(WORLD, '11-200');

		assert.deepStrictEqual({
			marked: { ...marked, picture: !!marked.picture },
			kept: { ...kept, used: kept?.used?.length },
			nothing
		}, {
			marked: { picture: true, ok: false, failedSteps: 0, openBodies: 0, piecedBodies: 0, failedObjects: 1, interferences: 1 },
			// The counts are kept, so that the next window marks the card without building.
			kept: { version: '3:10-200', used: 1, picture: { width: 8, height: 6 }, ok: false, failedSteps: 0, openBodies: 0, piecedBodies: 0, failedObjects: 1, interferences: 1 },
			// The error names the file, and its place is where the world names the object.
			nothing: { ok: false, failedSteps: 0, openBodies: 0, piecedBodies: 0, failedObjects: 1, interferences: 0, problem: { kind: 'nothingBuilt', message: missing, path: 'objects[0]', line: 4 } }
		});
	});

	test('an engine that fails, and a file that cannot be read, answer with words that are not kept for the next window', async () => {
		await write(boxWorld(30));
		const first = openWindow();
		first.engine.answers = () => { throw new Error('The engine did not start: its module is missing.'); };
		const made = await first.service.picture(WORLD, '10-200');
		// This window does not try again for the same version of the file.
		const again = await first.service.picture(WORLD, '10-200');
		assert.deepStrictEqual({ made, again: again === made, builds: first.engine.builds.length, kept: [await fileService.exists(ENTRY), await fileService.exists(PICTURE)] }, {
			made: { ok: false, failedSteps: 0, openBodies: 0, piecedBodies: 0, failedObjects: 0, interferences: 0, problem: { kind: 'engine', message: 'The engine did not start: its module is missing.' } },
			again: true,
			builds: 1,
			kept: [false, false]
		});

		// The next window builds, and its engine works.
		const second = openWindow();
		const built = await second.service.picture(WORLD, '10-200');
		assert.deepStrictEqual([second.engine.builds.length, !!built.picture, built.problem], [1, true, undefined]);

		// A file that is gone is not read: the card says so, and nothing is built.
		await fileService.del(WORLD);
		const gone = await second.service.picture(WORLD, '11-0');
		assert.deepStrictEqual([gone.problem?.kind, gone.picture, second.engine.builds.length, (await entry())?.version], ['unreadable', undefined, 1, '3:10-200']);
	});
});
