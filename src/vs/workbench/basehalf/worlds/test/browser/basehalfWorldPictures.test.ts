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

const WORLD = URI.file('/workspace/parts/enclosure.world.json');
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
	return { name: 'part', color: undefined, from: undefined, error: undefined, steps, faces: [], bounds: { min: [0, 0, 0], max: [40, 20, 30], closed }, mesh: undefined };
}

/** A world in which every step built, with its picture. */
function builtWorld(): IBaseHalfWorldBuilt {
	return { ok: true, objects: [builtObject([{ name: 'body', state: 'built' }, { name: 'corners', state: 'built' }])], picture: drawnPicture(), took: 1 };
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
		const service = new BaseHalfWorldPictureService(fileService, { cacheHome: CACHE } as IEnvironmentService, engine, new NullLogService());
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
				wanted: { picture: { width: 960, height: 720, view: 'iso', bodyColor: [205, 210, 217], edgeColor: [46, 52, 62] } },
				height: 30
			}],
			forgotten: [],
			made: { picture: { resource: PICTURE.with({ query: 'basehalfWorldPicture=1%3A10-200' }).toString(), width: 8, height: 6 }, ok: true, failedSteps: 0, openBodies: 0 },
			entry: { version: '1:10-200', picture: { width: 8, height: 6 }, ok: true, failedSteps: 0, openBodies: 0 },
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
			made: { ok: false, failedSteps: 0, openBodies: 0, problem: { kind: 'file', message: first.message, path: 'objects[0].steps[1].radius', line: 6 } },
			where: ['objects[0].steps[1].radius', 6],
			builds: 0,
			// The words are kept: the next window says them without reading the file.
			entry: { version: '1:10-200', ok: false, failedSteps: 0, openBodies: 0, problem: { kind: 'file', message: first.message, path: 'objects[0].steps[1].radius', line: 6 } },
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
			kept: '1:10-200'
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
			version: 'basehalfWorldPicture=1%3A11-200',
			known: [undefined, true, true],
			kept: '1:11-200'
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
			version: 'basehalfWorldPicture=1%3A11-200',
			known: [undefined, true, true],
			kept: '1:11-200'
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
		engine.answers = () => ({ ok: false, objects: [builtObject(failed)], picture: drawnPicture(), took: 1 });
		const marked = await service.picture(WORLD, '10-200');

		// The first step of the only object failed: there is no body to draw.
		engine.answers = () => ({ ok: false, objects: [{ ...builtObject([{ name: 'body', state: 'failed', error: 'A box has three sides longer than nothing.' }, { name: 'corners', state: 'not tried' }]), bounds: undefined }], picture: undefined, took: 1 });
		const nothing = await service.picture(WORLD, '11-200');

		// A body that is not one closed solid is drawn, and marked.
		engine.answers = () => ({ ok: false, objects: [builtObject([{ name: 'body', state: 'built' }, { name: 'corners', state: 'built' }], false)], picture: drawnPicture(), took: 1 });
		const open = await service.picture(WORLD, '12-200');

		// A world without objects builds, and has nothing to draw.
		await write('{ "world": 1, "objects": [] }');
		engine.answers = () => ({ ok: true, objects: [], picture: undefined, took: 1 });
		const empty = await service.picture(WORLD, '13-29');

		assert.deepStrictEqual({
			marked: { picture: !!marked.picture, ok: marked.ok, failedSteps: marked.failedSteps, openBodies: marked.openBodies, problem: marked.problem },
			nothing,
			open: { picture: !!open.picture, ok: open.ok, failedSteps: open.failedSteps, openBodies: open.openBodies },
			empty
		}, {
			marked: { picture: true, ok: false, failedSteps: 1, openBodies: 0, problem: undefined },
			nothing: { ok: false, failedSteps: 1, openBodies: 0, problem: { kind: 'nothingBuilt', message: 'A box has three sides longer than nothing.', path: 'objects[0].steps[0]', line: 5 } },
			open: { picture: true, ok: false, failedSteps: 0, openBodies: 1 },
			empty: { ok: true, failedSteps: 0, openBodies: 0, problem: { kind: 'noObjects', message: '' } }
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
			made: { ok: false, failedSteps: 0, openBodies: 0, problem: { kind: 'engine', message: 'The engine did not start: its module is missing.' } },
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
		assert.deepStrictEqual([gone.problem?.kind, gone.picture, second.engine.builds.length, (await entry())?.version], ['unreadable', undefined, 1, '1:10-200']);
	});
});
