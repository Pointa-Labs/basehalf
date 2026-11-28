/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { DeferredPromise, timeout } from '../../../../../base/common/async.js';
import { VSBuffer } from '../../../../../base/common/buffer.js';
import { FileAccess, Schemas } from '../../../../../base/common/network.js';
import { joinPath } from '../../../../../base/common/resources.js';
import { URI } from '../../../../../base/common/uri.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { IEnvironmentService } from '../../../../../platform/environment/common/environment.js';
import { FileService } from '../../../../../platform/files/common/fileService.js';
import { InMemoryFileSystemProvider } from '../../../../../platform/files/common/inMemoryFilesystemProvider.js';
import { NullLogService } from '../../../../../platform/log/common/log.js';
import { BASEHALF_BOARD_ENGINE_MODULE, BASEHALF_BOARD_WORKER_MODULE, IBaseHalfBoardBuilt, IBaseHalfBoardEngineService, IBaseHalfBoardWanted } from '../../browser/basehalfBoardEngineService.js';
import { BaseHalfBoardPictureService } from '../../browser/basehalfBoardPictures.js';
import { baseHalfBoardPictureKey, parseBaseHalfBoardPictureEntry } from '../../common/basehalfBoardPictureCache.js';
import { IBaseHalfBoardPictureData } from '../../common/basehalfBoardWorkerProtocol.js';

const BOARD = URI.file('/workspace/device/main.board.json');
const CACHE = URI.file('/application/cache');
const PICTURES = joinPath(CACHE, 'CachedBoardPictures');
const KEY = baseHalfBoardPictureKey(BOARD);
const PICTURE = joinPath(PICTURES, `${KEY}.webp`);
const ENTRY = joinPath(PICTURES, `${KEY}.json`);

/** A picture 8 wide and 6 high as the worker makes it: clear, with a board in the middle four columns. */
function drawnPicture(): IBaseHalfBoardPictureData {
	const pixels = new Uint8ClampedArray(8 * 6 * 4);
	for (let y = 0; y < 6; y++) {
		for (let x = 2; x < 6; x++) {
			pixels.set([22, 58, 46, 255], (y * 8 + x) * 4);
		}
	}
	return { width: 8, height: 6, pixels, frame: [46, 30] };
}

function builtBoard(more: Partial<IBaseHalfBoardBuilt> = {}): IBaseHalfBoardBuilt {
	return { errors: undefined, ok: true, unconnected: 0, findings: 0, routing: undefined, holds: true, board: undefined, picture: drawnPicture(), took: 1, ...more };
}

/** An engine that builds nothing: it lists what it is asked, and a test answers each build. */
class StandInEngine implements IBaseHalfBoardEngineService {
	declare readonly _serviceBrand: undefined;
	readonly builds: { readonly key: string; readonly text: string; readonly wanted: IBaseHalfBoardWanted; readonly answer: DeferredPromise<IBaseHalfBoardBuilt | undefined> }[] = [];
	/** What every build answers at once, for a test that does not answer each. */
	answers: (() => IBaseHalfBoardBuilt | undefined) | undefined = () => builtBoard();

	build(key: string, text: string, wanted: IBaseHalfBoardWanted): Promise<IBaseHalfBoardBuilt | undefined> {
		const answer = new DeferredPromise<IBaseHalfBoardBuilt | undefined>();
		this.builds.push({ key, text, wanted, answer });
		if (this.answers) {
			try {
				void answer.complete(this.answers());
			} catch (error) {
				void answer.error(error);
			}
		}
		return answer.p;
	}

	forget(): void { }

	run(): never { throw new Error('a card runs no board'); }
}

async function until(condition: () => boolean): Promise<void> {
	for (let turn = 0; turn < 500 && !condition(); turn++) {
		await timeout(1);
	}
	assert.ok(condition(), 'What the test waited for did not come.');
}

suite('BaseHalf boards: the pictures of boards for their cards (D162)', () => {
	const store = ensureNoDisposablesAreLeakedInTestSuite();

	let fileService: FileService;

	setup(async () => {
		fileService = store.add(new FileService(new NullLogService()));
		store.add(fileService.registerProvider(Schemas.file, store.add(new InMemoryFileSystemProvider())));
		// The two bundles of the engine, whose times and sizes are the engine's version.
		await fileService.writeFile(FileAccess.asFileUri(BASEHALF_BOARD_WORKER_MODULE), VSBuffer.fromString('the worker'));
		await fileService.writeFile(FileAccess.asFileUri(BASEHALF_BOARD_ENGINE_MODULE), VSBuffer.fromString('the libraries'));
	});

	/** A window's service on the disk of the test, with its own engine, which keeps a picture as the bytes it is given. */
	function openWindow(): { readonly service: BaseHalfBoardPictureService; readonly engine: StandInEngine } {
		const engine = new StandInEngine();
		const service = store.add(new BaseHalfBoardPictureService(fileService, { cacheHome: CACHE } as IEnvironmentService, engine, new NullLogService()));
		return { service, engine };
	}

	async function write(text: string): Promise<void> {
		await fileService.writeFile(BOARD, VSBuffer.fromString(text));
	}

	async function entry() {
		return parseBaseHalfBoardPictureEntry((await fileService.readFile(ENTRY)).value.toString());
	}

	test('asks the engine for the board from the top at the card\'s proportions, and keeps the picture in the application\'s cache, clear around the board', async () => {
		await write('﻿{ "board": 1 }');
		const { service, engine } = openWindow();
		assert.deepStrictEqual([service.peek(BOARD, '10-200'), service.last(BOARD)], [undefined, undefined]);

		const made = await service.picture(BOARD, '10-200');
		const kept = await entry();
		assert.deepStrictEqual({
			// The mark of the byte order is no part of the file's text.
			builds: engine.builds.map(build => ({ key: build.key, text: build.text, wanted: build.wanted })),
			made: { ...made, picture: made.picture && { ...made.picture, resource: made.picture.resource.with({ query: '' }).toString(), query: made.picture.resource.query === `basehalfBoardPicture=${encodeURIComponent(kept!.version)}` } },
			entry: { ...kept, version: /^1:\d+-10\+\d+-13:10-200$/.test(kept!.version) },
			known: [service.peek(BOARD, '10-200') === made, service.peek(BOARD, '11-200'), service.last(BOARD) === made]
		}, {
			builds: [{ key: `card:${BOARD.toString()}`, text: '{ "board": 1 }', wanted: { picture: { width: 960, height: 720, side: 'top', clear: true } } }],
			made: { picture: { resource: PICTURE.toString(), query: true, width: 8, height: 6, frame: [46, 30] }, ok: true, unconnected: 0, findings: 0 },
			// The version is the engine's, by the time and the size of its two bundles, and the file's.
			entry: { version: true, picture: { width: 8, height: 6, frame: [46, 30] }, ok: true, unconnected: 0, findings: 0 },
			known: [true, undefined, true]
		});

		// The file is a WebP picture of the engine's size that is clear where the worker left it clear, and loses nothing of the rest.
		const bytes = (await fileService.readFile(PICTURE)).value.buffer;
		assert.deepStrictEqual([String.fromCharCode(...bytes.subarray(0, 4)), String.fromCharCode(...bytes.subarray(8, 12))], ['RIFF', 'WEBP']);
		const bitmap = await createImageBitmap(new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'image/webp' }));
		const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
		const context = canvas.getContext('2d')!;
		context.drawImage(bitmap, 0, 0);
		bitmap.close();
		const read = context.getImageData(0, 0, canvas.width, canvas.height).data;
		const at = (x: number, y: number) => [...read.subarray((y * 8 + x) * 4, (y * 8 + x) * 4 + 4)];
		assert.deepStrictEqual({ size: [canvas.width, canvas.height], clear: [at(0, 0)[3], at(7, 5)[3]], board: [at(2, 0), at(5, 5)] }, {
			size: [8, 6],
			clear: [0, 0],
			// The board's own colour, as the engine drew it.
			board: [[22, 58, 46, 255], [22, 58, 46, 255]]
		});
	});

	test('a card at rest asks nothing of the engine: the kept picture of the file\'s version needs no build, in this window and in the next', async () => {
		await write('{ "board": 1 }');
		const first = openWindow();
		const made = await first.service.picture(BOARD, '10-200');
		await first.service.picture(BOARD, '10-200');
		assert.strictEqual(first.engine.builds.length, 1);

		const second = openWindow();
		const again = await second.service.picture(BOARD, '10-200');
		assert.deepStrictEqual([second.engine.builds.length, again.picture?.resource.toString(), again.ok], [0, made.picture?.resource.toString(), true]);

		// A changed file is another version: it is built, and its picture has another address, so that the window does not show the old one.
		const changed = await second.service.picture(BOARD, '11-200');
		assert.deepStrictEqual([second.engine.builds.length, changed.picture?.resource.query !== made.picture?.resource.query, second.service.peek(BOARD, '10-200'), second.service.last(BOARD) === changed], [1, true, undefined, true]);

		// An entry whose picture is gone is made again.
		await fileService.del(PICTURE);
		const third = openWindow();
		await third.service.picture(BOARD, '11-200');
		assert.deepStrictEqual([third.engine.builds.length, await fileService.exists(PICTURE)], [1, true]);

		// Another engine makes its own picture of the same file: the kept one is of the engine before.
		await fileService.writeFile(FileAccess.asFileUri(BASEHALF_BOARD_ENGINE_MODULE), VSBuffer.fromString('the libraries of a later BaseHalf'));
		const fourth = openWindow();
		const later = await fourth.service.picture(BOARD, '11-200');
		assert.deepStrictEqual([fourth.engine.builds.length, later.picture?.resource.query !== changed.picture?.resource.query], [1, true]);
	});

	test('the counts of a board that is not right are kept with its picture, so that the next window marks the card without a build', async () => {
		await write('{ "board": 1 }');
		const first = openWindow();
		first.engine.answers = () => builtBoard({ ok: false, unconnected: 1, findings: 3, routing: 'The router found no path for the net "TRAP".' });
		const marked = await first.service.picture(BOARD, '10-200');
		const second = openWindow();
		const kept = await second.service.picture(BOARD, '10-200');
		assert.deepStrictEqual({
			marked: { picture: !!marked.picture, ok: marked.ok, unconnected: marked.unconnected, findings: marked.findings, problem: marked.problem },
			kept: { picture: !!kept.picture, ok: kept.ok, unconnected: kept.unconnected, findings: kept.findings },
			builds: second.engine.builds.length
		}, {
			marked: { picture: true, ok: false, unconnected: 1, findings: 3, problem: undefined },
			kept: { picture: true, ok: false, unconnected: 1, findings: 3 },
			builds: 0
		});
	});

	test('an error of the file is answered with its words, place, and line, and kept; a file that cannot be read and an engine that fails are not kept', async () => {
		await write('{ "board": 2 }');
		const { service, engine } = openWindow();
		engine.answers = () => builtBoard({ errors: [{ path: 'board', line: 1, message: 'This is a board of a later BaseHalf.' }, { path: 'parts', line: 2, message: 'A second error.' }], ok: false, picture: undefined });
		const wrong = await service.picture(BOARD, '10-200');
		assert.deepStrictEqual([wrong, await entry().then(kept => kept?.problem)], [
			{ ok: false, unconnected: 0, findings: 0, problem: { kind: 'file', message: 'This is a board of a later BaseHalf.', path: 'board', line: 1 } },
			{ kind: 'file', message: 'This is a board of a later BaseHalf.', path: 'board', line: 1 }
		]);

		// The engine fails: the card says so, and the entry of the error before it stays as it was.
		engine.answers = () => { throw new Error('The engine did not start: its bundle is missing.'); };
		const failed = await service.picture(BOARD, '11-200');
		assert.deepStrictEqual([failed, (await entry())?.version.endsWith(':10-200')], [
			{ ok: false, unconnected: 0, findings: 0, problem: { kind: 'engine', message: 'The engine did not start: its bundle is missing.' } },
			true
		]);
		// The next window builds again.
		const next = openWindow();
		assert.strictEqual((await next.service.picture(BOARD, '11-200')).ok, true);
		assert.strictEqual(next.engine.builds.length, 1);

		// The file is gone.
		await fileService.del(BOARD);
		const gone = await next.service.picture(BOARD, '12-0');
		assert.deepStrictEqual([gone.problem?.kind, gone.ok, next.engine.builds.length], ['unreadable', false, 1]);
	});

	test('a failure that is not the file\'s is not remembered by the window: the card that asks next has the board built again', async () => {
		await write('{ "board": 1 }');
		const { service, engine } = openWindow();
		// The engine did not start.
		engine.answers = () => { throw new Error('The engine did not start: It did not start in time.'); };
		const failed = await service.picture(BOARD, '10-200');
		assert.deepStrictEqual({
			failed: failed.problem,
			// The window does not know the picture of this version: a card that is drawn now asks. Until it is answered it shows what was said last.
			peek: service.peek(BOARD, '10-200'), last: service.last(BOARD) === failed, builds: engine.builds.length, kept: await fileService.exists(ENTRY)
		}, { failed: { kind: 'engine', message: 'The engine did not start: It did not start in time.' }, peek: undefined, last: true, builds: 1, kept: false });
		// The engine works now: the same version of the file is built, and that is known.
		engine.answers = () => builtBoard();
		const built = await service.picture(BOARD, '10-200');
		assert.deepStrictEqual([built.ok, !!built.picture, engine.builds.length, service.peek(BOARD, '10-200') === built, (await entry())?.version.endsWith(':10-200')], [true, true, 2, true, true]);
		await service.picture(BOARD, '10-200');
		assert.strictEqual(engine.builds.length, 2);

		// The file could not be read once: the next card that asks reads it again.
		const { service: other, engine: otherEngine } = openWindow();
		const content = (await fileService.readFile(BOARD)).value;
		await fileService.del(BOARD);
		const unread = await other.picture(BOARD, '11-200');
		await fileService.writeFile(BOARD, content);
		const read = await other.picture(BOARD, '11-200');
		assert.deepStrictEqual([unread.problem?.kind, other.peek(BOARD, '11-200') === read, read.ok, otherEngine.builds.length], ['unreadable', true, true, 1]);

		// A picture that could not be made is asked again too.
		const { service: third, engine: thirdEngine } = openWindow();
		third.setEncoder(async () => { throw new Error('The window gave no canvas.'); });
		const unmade = await third.picture(BOARD, '12-200');
		third.setEncoder(async () => new Uint8Array([1, 2, 3]));
		const made = await third.picture(BOARD, '12-200');
		assert.deepStrictEqual([unmade.problem?.kind, !!made.picture, thirdEngine.builds.length], ['engine', true, 2]);
	});

	test('a board whose copper was not drawn because the time ran out is shown and not kept: no entry is written, and the next look builds again', async () => {
		await write('{ "board": 1 }');
		const { service, engine } = openWindow();
		engine.answers = () => builtBoard({ ok: false, unconnected: 2, routing: 'The copper was not drawn within 60 seconds.', holds: false });
		const late = await service.picture(BOARD, '10-200');
		assert.deepStrictEqual({
			// The card shows the picture that was drawn, the board without its copper, and its mark.
			late: { picture: !!late.picture, ok: late.ok, unconnected: late.unconnected, problem: late.problem },
			files: [await fileService.exists(PICTURE), await fileService.exists(ENTRY)],
			peek: service.peek(BOARD, '10-200'), last: service.last(BOARD) === late
		}, { late: { picture: true, ok: false, unconnected: 2, problem: undefined }, files: [true, false], peek: undefined, last: true });

		// The next look in this window tries again, and so does the next window: nothing was kept as the file's.
		await service.picture(BOARD, '10-200');
		const next = openWindow();
		next.engine.answers = () => builtBoard({ ok: false, unconnected: 2, routing: 'The copper was not drawn within 60 seconds.', holds: false });
		await next.service.picture(BOARD, '10-200');
		assert.deepStrictEqual([engine.builds.length, next.engine.builds.length, await fileService.exists(ENTRY)], [2, 1, false]);

		// This time the copper is drawn to the end: that is the file's answer, and it is kept.
		next.engine.answers = () => builtBoard();
		const drawn = await next.service.picture(BOARD, '10-200');
		await next.service.picture(BOARD, '10-200');
		assert.deepStrictEqual([drawn.ok, next.engine.builds.length, next.service.peek(BOARD, '10-200') === drawn, (await entry())?.ok], [true, 2, true, true]);

		// A kept entry of a version before is not this version's: a time-out of the next version leaves it, and it answers nothing for the new version.
		next.engine.answers = () => builtBoard({ ok: false, unconnected: 2, routing: 'The copper was not drawn within 60 seconds.', holds: false });
		const again = await next.service.picture(BOARD, '11-200');
		const kept = (await entry())?.version;
		const third = openWindow();
		await third.service.picture(BOARD, '11-200');
		assert.deepStrictEqual([again.ok, kept?.endsWith(':10-200'), third.engine.builds.length], [false, true, 1]);
	});

	test('a file that changes while its picture is made shows the picture of what it holds last', async () => {
		await write('{ "board": 1, "thickness": 1 }');
		const { service, engine } = openWindow();
		engine.answers = undefined;
		const first = service.picture(BOARD, '10-200');
		await until(() => engine.builds.length === 1);
		// The file changes, and its card asks anew: the engine's newer build takes the place of none here, since the first has begun.
		await write('{ "board": 1, "thickness": 2 }');
		const second = service.picture(BOARD, '11-200');
		void engine.builds[0].answer.complete(builtBoard());
		await until(() => engine.builds.length === 2);
		void engine.builds[1].answer.complete(builtBoard({ ok: false, findings: 1 }));
		const [older, newer] = await Promise.all([first, second]);
		// Both are answered with the picture of the newer version, which is what the window knows.
		assert.deepStrictEqual([older === newer, newer.findings, engine.builds.map(build => build.text), service.last(BOARD) === newer, (await entry())?.version.endsWith(':11-200')], [true, 1, ['{ "board": 1, "thickness": 1 }', '{ "board": 1, "thickness": 2 }'], true, true]);

		// A build whose place a newer build of the engine took is asked again with what the file holds then.
		const third = service.picture(BOARD, '12-200');
		await until(() => engine.builds.length === 3);
		void engine.builds[2].answer.complete(undefined);
		await until(() => engine.builds.length === 4);
		void engine.builds[3].answer.complete(builtBoard());
		assert.strictEqual((await third).ok, true);
	});
});
