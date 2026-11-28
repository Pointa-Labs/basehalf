/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { timeout } from '../../../../../base/common/async.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { NullLogService } from '../../../../../platform/log/common/log.js';
import { BASEHALF_BOARD_ENGINE_LOADED_MARK, BASEHALF_BOARD_ENGINE_WORKER_MARK, BaseHalfBoardEngineService } from '../../browser/basehalfBoardEngineService.js';
import { BASEHALF_BOARD_WORKER_LOADED, BASEHALF_BOARD_WORKER_READY, BaseHalfBoardBuildReply, BaseHalfBoardWorkerRequest, IBaseHalfBoardBuildRequest } from '../../common/basehalfBoardWorkerProtocol.js';

/** A worker that runs no thread: it keeps what it is sent, and a test answers for it. */
class StandInWorker {
	onmessage: ((event: MessageEvent) => void) | null = null;
	onerror: ((event: ErrorEvent) => void) | null = null;
	readonly sent: BaseHalfBoardWorkerRequest[] = [];
	terminated = false;
	postMessage(message: BaseHalfBoardWorkerRequest): void { this.sent.push(message); }
	terminate(): void { this.terminated = true; }
	say(data: unknown): void { this.onmessage?.({ data } as MessageEvent); }
	get builds(): IBaseHalfBoardBuildRequest[] { return this.sent.filter((message): message is IBaseHalfBoardBuildRequest => message.type === 'basehalf.board.build'); }
	/** Starts as the worker's bundle does: it says that it is loaded, is told where the libraries are, and says that they are loaded. */
	async start(): Promise<void> {
		this.say({ type: BASEHALF_BOARD_WORKER_LOADED });
		this.say({ type: BASEHALF_BOARD_WORKER_READY });
		await timeout(0);
	}
	built(id: number, more: Partial<Extract<BaseHalfBoardBuildReply, { type: 'basehalf.board.built' }>> = {}): void {
		this.say({ type: 'basehalf.board.built', id, errors: undefined, ok: true, unconnected: 0, findings: 0, routing: undefined, board: undefined, picture: undefined, took: 1, ...more });
	}
}

suite('BaseHalf boards: the engine in the window (D162)', () => {
	const store = ensureNoDisposablesAreLeakedInTestSuite();

	function createService() {
		const service = store.add(new BaseHalfBoardEngineService(new NullLogService()));
		const workers: StandInWorker[] = [];
		service.setWorkerFactory(() => {
			const worker = new StandInWorker();
			workers.push(worker);
			return worker as unknown as Worker;
		});
		return { service, workers };
	}
	const marks = (name: string) => performance.getEntriesByName(name).length;

	test('the worker and the libraries are loaded with the first build, and not before', async () => {
		const before = [marks(BASEHALF_BOARD_ENGINE_WORKER_MARK), marks(BASEHALF_BOARD_ENGINE_LOADED_MARK)];
		const { service, workers } = createService();
		// A window that builds no board has no worker, however long it is open.
		await timeout(0);
		assert.deepStrictEqual([workers.length, marks(BASEHALF_BOARD_ENGINE_WORKER_MARK) - before[0]], [0, 0]);

		const first = service.build('card:a', 'text a', { picture: { width: 8, height: 6, side: 'top', clear: true } });
		assert.deepStrictEqual([workers.length, marks(BASEHALF_BOARD_ENGINE_WORKER_MARK) - before[0], marks(BASEHALF_BOARD_ENGINE_LOADED_MARK) - before[1]], [1, 1, 0]);
		// Nothing is asked of the worker before the libraries are loaded.
		workers[0].say({ type: BASEHALF_BOARD_WORKER_LOADED });
		assert.deepStrictEqual(workers[0].sent.map(message => message.type), ['basehalf.board.start']);
		const start = workers[0].sent[0];
		assert.ok(start.type === 'basehalf.board.start' && start.engineUrl.endsWith('/extensions/basehalf/board-engine-out/boardEngine.js'));
		workers[0].say({ type: BASEHALF_BOARD_WORKER_READY });
		await timeout(0);
		assert.deepStrictEqual([marks(BASEHALF_BOARD_ENGINE_LOADED_MARK) - before[1], workers[0].builds.map(build => [build.text, build.picture, build.board])], [1, [['text a', { width: 8, height: 6, side: 'top', clear: true }, false]]]);
		workers[0].built(workers[0].builds[0].id, { ok: false, unconnected: 1, findings: 2 });
		assert.deepStrictEqual(await first, { errors: undefined, ok: false, unconnected: 1, findings: 2, routing: undefined, board: undefined, picture: undefined, took: 1 });
		// The next build goes to the same worker.
		const second = service.build('card:a', 'text b', { board: true });
		await timeout(0);
		assert.deepStrictEqual([workers.length, workers[0].builds.map(build => build.text)], [1, ['text a', 'text b']]);
		workers[0].built(workers[0].builds[1].id);
		await second;
	});

	test('one board is built at a time, and a newer build of a key takes the place of one that has not begun', async () => {
		const { service, workers } = createService();
		const running = service.build('card:a', 'a1', {});
		await workers[0].start();
		const waiting = service.build('card:b', 'b1', {});
		const replaced = service.build('view:c', 'c1', {});
		const newest = service.build('view:c', 'c2', {});
		// The build that took another's place answers nothing, at once.
		assert.strictEqual(await replaced, undefined);
		await timeout(0);
		assert.deepStrictEqual(workers[0].builds.map(build => build.text), ['a1']);
		workers[0].built(workers[0].builds[0].id);
		await running;
		await timeout(0);
		// A newer build of a key that is being built does not stop it: it waits for it.
		const again = service.build('card:b', 'b2', {});
		assert.deepStrictEqual(workers[0].builds.map(build => build.text), ['a1', 'b1']);
		workers[0].built(workers[0].builds[1].id);
		await waiting;
		await timeout(0);
		assert.deepStrictEqual(workers[0].builds.map(build => build.text), ['a1', 'b1', 'c2']);
		// A key that nothing shows any more gives its place up.
		service.forget('card:b');
		assert.strictEqual(await again, undefined);
		workers[0].built(workers[0].builds[2].id);
		await newest;
		await timeout(0);
		assert.deepStrictEqual(workers[0].builds.map(build => build.text), ['a1', 'b1', 'c2']);
	});

	test('an engine that fails says so for the build it was at, and the next build starts a new worker', async () => {
		const { service, workers } = createService();
		const broken = service.build('card:a', 'a1', {});
		await workers[0].start();
		workers[0].say({ type: 'basehalf.board.broke', id: workers[0].builds[0].id, message: 'The router gave up.' });
		await assert.rejects(broken, /The router gave up\./);
		// The worker itself stops: the build it was at fails, and the one after it has a worker of its own.
		const stopped = service.build('card:a', 'a2', {});
		await timeout(0);
		workers[0].onerror?.({ message: 'out of memory', preventDefault: () => undefined } as ErrorEvent);
		await assert.rejects(stopped, /out of memory/);
		const after = service.build('card:a', 'a3', {});
		assert.deepStrictEqual([workers.length, workers[0].terminated], [2, true]);
		await workers[1].start();
		workers[1].built(workers[1].builds[0].id);
		assert.strictEqual((await after)?.ok, true);
		// A worker that cannot start fails the build in words.
		const { service: other, workers: others } = createService();
		const never = other.build('card:a', 'a1', {});
		others[0].say({ type: 'basehalf.board.failed', message: 'The bundle is not there.' });
		await assert.rejects(never, /The engine did not start: The bundle is not there\./);
	});
});
