/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { DeferredPromise } from '../../../../../base/common/async.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { IBaseHalfBoardEngine } from '../../../../../platform/basehalfBoards/common/basehalfBoardEngine.js';
import { testFootprints } from '../../../../../platform/basehalfBoards/test/common/basehalfBoardTestFootprints.js';
import { IBaseHalfWorldBuild } from '../../../../../platform/basehalfWorlds/common/basehalfWorldBuilder.js';
import { IBaseHalfWorldUsedFiles } from '../../../../../platform/basehalfWorlds/common/basehalfWorldFiles.js';
import { IBaseHalfWorld } from '../../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { readBaseHalfWorld } from '../../../../../platform/basehalfWorlds/common/basehalfWorldReader.js';
import { IBaseHalfWorldSharedFiles } from '../../../../../platform/basehalfWorlds/common/basehalfWorldShared.js';
import { IBaseHalfWorldBuildRequest } from '../../../../../platform/basehalfWorlds/common/basehalfWorldWorkerProtocol.js';
import { baseHalfWorldTextKey } from '../../common/basehalfWorldTextKey.js';
import { BASEHALF_WORLD_WORKER_WORLDS_KEPT, BaseHalfWorldWorkerBuilder, BaseHalfWorldWorkerBuilds } from '../../common/basehalfWorldWorkerBuilds.js';

/** A builder that builds no body: it lists what it was given, and says when it was let go. */
class StandInBuilder implements BaseHalfWorldWorkerBuilder {
	readonly built: { readonly world: IBaseHalfWorld; readonly used: IBaseHalfWorldUsedFiles | undefined }[] = [];
	disposed = 0;
	/** Whether its objects are closed solids, which can be measured. */
	closed = false;
	measured = 0;
	build(world: IBaseHalfWorld, used?: IBaseHalfWorldUsedFiles): IBaseHalfWorldBuild {
		this.built.push({ world, used });
		return {
			ok: true,
			objects: world.objects.map(object => ({ name: object.name, color: object.color, steps: [], body: undefined, faces: [], faceNames: [], bounds: this.closed ? { min: [0, 0, 0], max: [8, 8, 8], closed: true, pieces: 1 } : undefined }))
		};
	}
	mesh(): undefined { return undefined; }
	interferences(): [] { return []; }
	weighed(): { readonly volume: number; readonly centre: [number, number, number]; readonly inertia: [number, number, number, number, number, number] } | undefined {
		if (!this.closed) {
			return undefined;
		}
		this.measured++;
		// A cube of 8: 512 (8² + 8²) / 12 about each of its axes.
		return { volume: 512, centre: [4, 4, 4], inertia: [16384 / 3, 0, 0, 16384 / 3, 0, 16384 / 3] };
	}
	sharedMesh(): undefined { return undefined; }
	dispose(): void { this.disposed++; }
}

const WORLD_PATH = '/work/device/product.world.json';
const BOARD_PATH = '/work/device/main.board.json';
const BOARD = '{ "board": 1, "shared": ["sizes.world.json"], "outline": { "rect": ["board_w", 30] }, "parts": [], "nets": [] }';
const sizes = (width: number) => `{ "world": 1, "parameters": { "board_w": ${width} }, "objects": [] }`;
const sharedSizes = (width: number): IBaseHalfWorldSharedFiles => ({ path: 'main.board.json', texts: new Map([['sizes.world.json', sizes(width)]]) });

function worldOf(text: string): IBaseHalfWorld {
	const reading = readBaseHalfWorld(text);
	assert.deepStrictEqual(reading.errors, undefined);
	return reading.world!;
}

const PLAIN = worldOf('{ "world": 1, "objects": [ { "name": "shell", "steps": [ { "name": "body", "do": "box", "from": [0, 0, 0], "to": [8, 8, 8] } ] } ] }');
const WITH_BOARD = worldOf('{ "world": 1, "objects": [ { "name": "pcb", "board": "main.board.json" } ] }');

function request(key: string, id: number, world: IBaseHalfWorld, shared?: IBaseHalfWorldSharedFiles | 'none'): IBaseHalfWorldBuildRequest {
	const board = world === WITH_BOARD;
	return {
		type: 'basehalf.world.build', id, key, world,
		used: board ? { path: WORLD_PATH, files: new Map(), boards: new Map([[BOARD_PATH, { problem: 'was read as text' }]]) } : undefined,
		boardTexts: board ? new Map([[BOARD_PATH, BOARD]]) : undefined,
		boardShared: board && shared !== 'none' ? new Map([[BOARD_PATH, shared ?? sharedSizes(46)]]) : undefined,
		picture: undefined, meshes: false, checks: false
	};
}

/** The worker's builds over builders that build nothing, with the libraries of boards loaded when a test lets them. */
function createBuilds() {
	const builders: StandInBuilder[] = [];
	let loads = 0;
	let libraries = new DeferredPromise<Pick<IBaseHalfBoardEngine, 'footprint'>>();
	const builds = new BaseHalfWorldWorkerBuilds({
		createBuilder: () => {
			const builder = new StandInBuilder();
			builders.push(builder);
			return builder;
		},
		loadBoardEngine: () => {
			loads++;
			return libraries.p;
		},
		now: () => 0,
		giveWay: () => Promise.resolve()
	});
	return {
		builds, builders,
		loads: () => loads,
		load: () => libraries.complete({ footprint: testFootprints }),
		fail: (message: string) => libraries.error(new Error(message)),
		/** The libraries are asked for anew, as after a load that failed. */
		again: () => libraries = new DeferredPromise()
	};
}

/** The width of the board a builder was given, from the first step of its solid. */
function boardWidth(builder: StandInBuilder, build = builder.built.length - 1): number | string | undefined {
	const board = builder.built[build].used?.boards?.get(BOARD_PATH);
	const step = board?.steps?.[0];
	return step?.do === 'extrude' && step.profile.kind === 'rect' ? step.profile.size[0] : board?.problem;
}

suite('BaseHalf worlds: what the worker does with a build and a forgotten key (D161)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	test('a build gives each closed solid\'s volume, centre, and inertia where they are asked for, as a run asks, and measures nothing where they are not (D220, D224)', async () => {
		const worker = createBuilds();
		const plain = await worker.builds.build(request('view:a', 1, PLAIN));
		worker.builders[0].closed = true;
		const unasked = await worker.builds.build(request('view:a', 2, PLAIN));
		const asked = await worker.builds.build({ ...request('view:a', 3, PLAIN), solids: true });
		const solidOf = (reply: typeof plain.reply) => reply.type === 'basehalf.world.built' ? reply.objects.map(object => object.solid) : 'not built';
		assert.deepStrictEqual({ plain: solidOf(plain.reply), unasked: solidOf(unasked.reply), asked: solidOf(asked.reply), measured: worker.builders[0].measured },
			{ plain: [undefined], unasked: [undefined], asked: [{ volume: 512, centre: [4, 4, 4], inertia: [16384 / 3, 0, 0, 16384 / 3, 0, 16384 / 3] }], measured: 1 });
		// A body that is no closed solid has no volume to weigh by.
		worker.builders[0].closed = false;
		const open = await worker.builds.build({ ...request('view:a', 4, PLAIN), solids: true });
		assert.deepStrictEqual({ open: solidOf(open.reply), measured: worker.builders[0].measured }, { open: [undefined], measured: 1 });
	});

	test('a world without a board builds without the libraries of boards, and its bodies are kept for its key until the key is forgotten', async () => {
		const worker = createBuilds();
		const first = await worker.builds.build(request('view:a', 1, PLAIN));
		const second = await worker.builds.build(request('view:a', 2, PLAIN));
		assert.deepStrictEqual({
			replies: [first.reply.type, second.reply.type, first.reply.id, second.reply.id],
			failure: first.reply.type === 'basehalf.world.built' && first.reply.failure,
			loads: worker.loads(), builders: worker.builders.length, built: worker.builders[0].built.length, kept: worker.builds.kept
		}, { replies: ['basehalf.world.built', 'basehalf.world.built', 1, 2], failure: undefined, loads: 0, builders: 1, built: 2, kept: 1 });

		worker.builds.forget('view:a');
		assert.deepStrictEqual({ disposed: worker.builders[0].disposed, kept: worker.builds.kept }, { disposed: 1, kept: 0 });
		// A key that is built again after it was forgotten has a builder of its own, which is kept.
		await worker.builds.build(request('view:a', 3, PLAIN));
		assert.deepStrictEqual({ builders: worker.builders.length, disposed: worker.builders.map(builder => builder.disposed), kept: worker.builds.kept }, { builders: 2, disposed: [1, 0], kept: 1 });
	});

	test('a key that is forgotten while its build waits for the libraries of boards keeps nothing of that build', async () => {
		const worker = createBuilds();
		// The first world that names a board: the build waits for the libraries, and has made no builder yet.
		const building = worker.builds.build(request('view:a', 1, WITH_BOARD));
		await Promise.resolve();
		assert.deepStrictEqual({ loads: worker.loads(), builders: worker.builders.length }, { loads: 1, builders: 0 });

		// The view closes: there is no builder to let go of yet.
		worker.builds.forget('view:a');
		void worker.load();
		const { reply } = await building;
		assert.deepStrictEqual({
			// The build is answered all the same: the window waits for it.
			reply: [reply.type, reply.id],
			builders: worker.builders.length,
			built: worker.builders[0].built.length,
			// Its builder is let go once it has answered, and nothing is kept for the key.
			disposed: worker.builders[0].disposed,
			kept: worker.builds.kept
		}, { reply: ['basehalf.world.built', 1], builders: 1, built: 1, disposed: 1, kept: 0 });

		// The forgetting was of that build alone: the next build of the key is kept.
		await worker.builds.build(request('view:a', 2, WITH_BOARD));
		assert.deepStrictEqual({ disposed: worker.builders.map(builder => builder.disposed), kept: worker.builds.kept }, { disposed: [1, 0], kept: 1 });
		// A key forgotten at rest is forgotten at once, and another key's build in between changes nothing of it.
		worker.builds.forget('view:a');
		await worker.builds.build(request('card:b', 3, PLAIN));
		assert.deepStrictEqual({ disposed: worker.builders.map(builder => builder.disposed), kept: worker.builds.kept }, { disposed: [1, 1, 0], kept: 1 });
	});

	test('a board is read with the files it shares sizes with, and what is kept of it is kept for their texts too', async () => {
		const worker = createBuilds();
		void worker.load();
		await worker.builds.build(request('card:a', 1, WITH_BOARD));
		const builder = worker.builders[0];
		const kept = builder.built[0].used?.boards?.get(BOARD_PATH);
		assert.deepStrictEqual({ width: boardWidth(builder), loads: worker.loads() }, { width: 46, loads: 1 });

		// The same texts: the board that was read is given again, and not read again.
		await worker.builds.build(request('card:a', 2, WITH_BOARD));
		assert.strictEqual(builder.built[1].used?.boards?.get(BOARD_PATH), kept);

		// The size changed in the shared file, and the board's own text is as it was: the board is read again.
		await worker.builds.build(request('card:a', 3, WITH_BOARD, sharedSizes(52)));
		assert.deepStrictEqual({ width: boardWidth(builder), same: builder.built[2].used?.boards?.get(BOARD_PATH) === kept }, { width: 52, same: false });
		// And back: the first reading is still kept.
		await worker.builds.build(request('card:a', 4, WITH_BOARD));
		assert.strictEqual(builder.built[3].used?.boards?.get(BOARD_PATH), kept);

		// Without the shared file the board is refused, in the reader's words, and that is not the reading of the board with it.
		await worker.builds.build(request('card:a', 5, WITH_BOARD, 'none'));
		assert.strictEqual(boardWidth(builder), 'has an error on line 1: "sizes.world.json" is not there or cannot be read.');
	});

	test('libraries of boards that cannot be loaded fail the board alone, and the build says that this was not the files\'', async () => {
		const worker = createBuilds();
		void worker.fail('the bundle is not there');
		const { reply } = await worker.builds.build(request('card:a', 1, WITH_BOARD));
		assert.deepStrictEqual({
			reply: reply.type,
			failure: reply.type === 'basehalf.world.built' && reply.failure,
			board: boardWidth(worker.builders[0])
		}, {
			reply: 'basehalf.world.built',
			failure: 'The libraries of boards could not be loaded: the bundle is not there',
			board: 'cannot be read as a board: the bundle is not there'
		});

		// The next build asks for the libraries again, and with them says nothing of a failure.
		worker.again();
		void worker.load();
		const next = await worker.builds.build(request('card:a', 2, WITH_BOARD));
		assert.deepStrictEqual({ failure: next.reply.type === 'basehalf.world.built' && next.reply.failure, board: boardWidth(worker.builders[0]), loads: worker.loads() }, { failure: undefined, board: 46, loads: 2 });
	});

	test('an engine that fails is answered as broken, and the bodies of the oldest keys are let go', async () => {
		const worker = createBuilds();
		for (let index = 0; index <= BASEHALF_WORLD_WORKER_WORLDS_KEPT; index++) {
			await worker.builds.build(request(`card:${index}`, index, PLAIN));
		}
		assert.deepStrictEqual({ kept: worker.builds.kept, disposed: worker.builders.map(builder => builder.disposed).join('') }, { kept: BASEHALF_WORLD_WORKER_WORLDS_KEPT, disposed: `1${'0'.repeat(BASEHALF_WORLD_WORKER_WORLDS_KEPT)}` });

		const last = worker.builders.at(-1)!;
		last.build = () => { throw new Error('out of memory'); };
		const { reply } = await worker.builds.build(request(`card:${BASEHALF_WORLD_WORKER_WORLDS_KEPT}`, 99, PLAIN));
		assert.deepStrictEqual({ reply, kept: worker.builds.kept }, { reply: { type: 'basehalf.world.broke', id: 99, message: 'out of memory' }, kept: BASEHALF_WORLD_WORKER_WORLDS_KEPT - 1 });
	});

	test('the joints of a world are checked one after the other with a builder of the check\'s own, giving way before each build; a later check of the key, and forgetting it, stop it (D181)', async () => {
		const ways: DeferredPromise<void>[] = [];
		const builders: StandInBuilder[] = [];
		const asked: string[] = [];
		let fails = false;
		const builds = new BaseHalfWorldWorkerBuilds({
			createBuilder: () => {
				const builder = new StandInBuilder();
				builders.push(builder);
				return builder;
			},
			loadBoardEngine: () => Promise.reject(new Error('A world without a board loads no libraries.')),
			now: () => 0,
			giveWay: () => {
				const way = new DeferredPromise<void>();
				ways.push(way);
				return way.p;
			},
			// Two builds for each joint, as a check of the engine takes many.
			checkJoint: async options => {
				asked.push(`${options.joint.name} ${builders.indexOf(options.builder as unknown as StandInBuilder)}`);
				if (fails) {
					throw new Error('out of memory');
				}
				await options.beforeBuild();
				await options.beforeBuild();
				return { joint: options.joint.name, within: 0.1, stretches: [], short: false };
			}
		});
		const flush = () => new Promise(resolve => setTimeout(resolve, 0));
		const answers: string[] = [];
		const check = (key: string, id: number) => builds.check({
			type: 'basehalf.world.check', id, key, text: '{ "world": 1, "objects": [] }', shared: undefined, used: undefined, boardTexts: undefined, boardShared: undefined,
			joints: [{ name: 'open', from: 0, to: 120 }, { name: 'slide', from: 0, to: 40 }]
		}, reply => answers.push(`${reply.id} ${reply.type === 'basehalf.world.checked' ? reply.check.joint : `ended${reply.message ? ` ${reply.message}` : ''}`}`));

		// Each build waits for the worker to give way, and each joint is answered as its check is done.
		const first = check('check:a', 1);
		await flush();
		assert.deepStrictEqual([asked, ways.length, answers], [['open 0'], 1, []]);
		ways[0].complete();
		await flush();
		ways[1].complete();
		await flush();
		assert.deepStrictEqual(answers, ['1 open']);
		ways[2].complete();
		await flush();
		ways[3].complete();
		await first;
		assert.deepStrictEqual([asked, answers], [['open 0', 'slide 0'], ['1 open', '1 slide', '1 ended']]);

		// A later check of the key stops the one that runs: it answers nothing more, and the later one goes on with the same builder.
		answers.length = 0;
		const stopped = check('check:a', 2);
		await flush();
		const later = check('check:a', 3);
		await flush();
		ways[4].complete();
		ways[5].complete();
		await stopped;
		ways[6].complete();
		await flush();
		ways[7].complete();
		await flush();
		ways[8].complete();
		await later;
		assert.deepStrictEqual([answers, builders.length], [['3 open', '3 slide', '3 ended'], 1]);

		// Forgetting the key stops its check and lets its builder go.
		answers.length = 0;
		const forgotten = check('check:a', 4);
		await flush();
		builds.forget('check:a');
		ways[9].complete();
		await forgotten;
		assert.deepStrictEqual([answers, builders[0].disposed], [[], 1]);

		// An engine that fails ends the check, with its message.
		fails = true;
		await check('check:b', 5);
		assert.deepStrictEqual(answers, ['5 ended out of memory']);
	});

	test('what a worker keeps a text by tells a file that shares sizes by the texts of the files it shares', () => {
		const board = '{ "board": 1 }';
		const shared = (path: string, files: [string, string | undefined][]): IBaseHalfWorldSharedFiles => ({ path, texts: new Map(files) });
		const keys = [
			baseHalfWorldTextKey(board, undefined),
			baseHalfWorldTextKey(board, shared('main.board.json', [])),
			baseHalfWorldTextKey(board, shared('main.board.json', [['sizes.world.json', sizes(46)]])),
			baseHalfWorldTextKey(board, shared('main.board.json', [['sizes.world.json', sizes(52)]])),
			// A shared file that is not there is another reading than one that is empty.
			baseHalfWorldTextKey(board, shared('main.board.json', [['sizes.world.json', undefined]])),
			baseHalfWorldTextKey(board, shared('main.board.json', [['sizes.world.json', '']])),
			// The same text elsewhere names its shared files from there.
			baseHalfWorldTextKey(board, shared('boards/main.board.json', [['sizes.world.json', sizes(46)]])),
			baseHalfWorldTextKey(board, shared('main.board.json', [['sizes.world.json', sizes(46)], ['units.world.json', '{}']])),
			// The order in which the files were read does not matter.
			baseHalfWorldTextKey(board, shared('main.board.json', [['units.world.json', '{}'], ['sizes.world.json', sizes(46)]]))
		];
		assert.deepStrictEqual({
			plain: keys[0] === keys[1],
			differ: new Set(keys).size,
			order: keys[7] === keys[8],
			// A text is never taken for the key of a file that shares sizes.
			apart: baseHalfWorldTextKey(keys[2].slice(1), undefined) === keys[2]
		}, { plain: true, differ: 7, order: true, apart: false });
	});
});
