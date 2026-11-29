/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { timeout } from '../../../../../base/common/async.js';
import { runWithFakedTimers } from '../../../../../base/test/common/timeTravelScheduler.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { NullLogService } from '../../../../../platform/log/common/log.js';
import { BASEHALF_BOARD_ENGINE_LOADED_MARK, BASEHALF_BOARD_ENGINE_WORKER_MARK, BaseHalfBoardEngineService, IBaseHalfBoardRunEvents } from '../../browser/basehalfBoardEngineService.js';
import { BASEHALF_BOARD_WORKER_LOADED, BASEHALF_BOARD_WORKER_READY, BaseHalfBoardBuildReply, BaseHalfBoardRunReply, BaseHalfBoardWorkerRequest, IBaseHalfBoardBuildRequest, IBaseHalfBoardRunRequest } from '../../common/basehalfBoardWorkerProtocol.js';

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
	get runs(): IBaseHalfBoardRunRequest[] { return this.sent.filter((message): message is IBaseHalfBoardRunRequest => message.type === 'basehalf.board.run'); }
	/** What the worker was told of runs after they were started: `press 3 SW1 true`, `stop 3`. */
	get told(): string[] {
		return this.sent.flatMap(message => message.type === 'basehalf.board.run.press' ? [`press ${message.id} ${message.part} ${message.down}`] : message.type === 'basehalf.board.run.stop' ? [`stop ${message.id}`] : []);
	}
	runSays(reply: BaseHalfBoardRunReply): void { this.say(reply); }
	/** Starts as the worker's bundle does: it says that it is loaded, is told where the libraries are, and says that they are loaded. */
	async start(): Promise<void> {
		this.say({ type: BASEHALF_BOARD_WORKER_LOADED });
		this.say({ type: BASEHALF_BOARD_WORKER_READY });
		await timeout(0);
	}
	built(id: number, more: Partial<Extract<BaseHalfBoardBuildReply, { type: 'basehalf.board.built' }>> = {}): void {
		this.say({ type: 'basehalf.board.built', id, errors: undefined, ok: true, unconnected: 0, findings: 0, routing: undefined, holds: true, board: undefined, picture: undefined, took: 1, ...more });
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
		assert.deepStrictEqual(await first, { errors: undefined, ok: false, unconnected: 1, findings: 2, routing: undefined, holds: true, board: undefined, picture: undefined, took: 1 });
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

	/** One who started a run, and writes down what is heard of it. */
	function listener(heard: string[], name: string): IBaseHalfBoardRunEvents {
		return {
			started: run => heard.push(`${name} started ${run.powered ? 'with power' : 'without power'}`),
			frame: frame => heard.push(`${name} at ${frame.time}`),
			ended: message => heard.push(`${name} ended: ${message}`)
		};
	}
	const chip = { part: 'U1', is: 'attiny85', clock: 8000000 } as const;
	const frame = (id: number, time: number): BaseHalfBoardRunReply => ({ type: 'basehalf.board.run.frame', id, time, behind: 0, lights: {}, serial: [], findings: [] });

	test('a board runs in the worker from the start of its run until the run is disposed, and nothing is heard of it afterwards', async () => {
		const { service, workers } = createService();
		const heard: string[] = [];
		// The first run starts the worker, as the first build does.
		const run = service.run({ text: 'the board', firmware: new Uint8Array([12, 148]) }, listener(heard, 'a'));
		assert.strictEqual(workers.length, 1);
		// A press before the worker has the run reaches nothing.
		run.press('SW1', true);
		await workers[0].start();
		const started = workers[0].runs;
		assert.deepStrictEqual([started.map(request => [request.text, [...request.firmware!]]), workers[0].told], [[['the board', [12, 148]]], []]);
		const id = started[0].id;
		workers[0].runSays({ type: 'basehalf.board.run.started', id, chip, powered: true, findings: [] });
		workers[0].runSays(frame(id, 0.1));
		run.press('SW1', true);
		run.press('SW1', false);
		// A second run goes beside the first, and each hears its own.
		const other = service.run({ text: 'another board', firmware: new Uint8Array([1]) }, listener(heard, 'b'));
		await timeout(0);
		const otherId = workers[0].runs[1].id;
		workers[0].runSays({ type: 'basehalf.board.run.started', id: otherId, chip, powered: false, findings: [] });
		workers[0].runSays(frame(id, 0.2));
		assert.deepStrictEqual([workers.length, heard, workers[0].told], [1, ['a started with power', 'a at 0.1', 'b started without power', 'a at 0.2'], [`press ${id} SW1 true`, `press ${id} SW1 false`]]);

		// Disposed: the worker is told to stop it, once, and what it still says of the run is not heard.
		run.dispose();
		workers[0].runSays(frame(id, 0.3));
		run.dispose();
		run.press('SW1', true);
		assert.deepStrictEqual([heard.length, workers[0].told.slice(2)], [4, [`stop ${id}`]]);
		// A build goes on beside a run.
		const build = service.build('card:a', 'a1', {});
		await timeout(0);
		workers[0].built(workers[0].builds[0].id);
		assert.strictEqual((await build)?.ok, true);
		other.dispose();
		assert.deepStrictEqual(workers[0].told.slice(3), [`stop ${otherId}`]);
	});

	test('a board is run with the files of its run: its firmware, the netlists of its logic, or both, and the worker is given what there is', async () => {
		const { service, workers } = createService();
		const heard: string[] = [];
		// Logic alone: no program is given, and each netlist goes by its path as its text, or as why it was not read.
		const logic = service.run({ text: 'a counter', netlists: { 'logic/counter.json': { text: 'the gates' }, 'logic/gone.json': {} } }, listener(heard, 'a'));
		await workers[0].start();
		const both = service.run({ text: 'both', firmware: new Uint8Array([7]), netlists: { 'divider.json': { why: 'too large' } } }, listener(heard, 'b'));
		const plain = service.run({ text: 'a chip', firmware: new Uint8Array([9]) }, listener(heard, 'c'));
		await timeout(0);
		assert.deepStrictEqual(workers[0].runs.map(({ id, ...request }) => request), [
			{ type: 'basehalf.board.run', text: 'a counter', netlists: { 'logic/counter.json': { text: 'the gates' }, 'logic/gone.json': {} } },
			{ type: 'basehalf.board.run', text: 'both', firmware: new Uint8Array([7]), netlists: { 'divider.json': { why: 'too large' } } },
			{ type: 'basehalf.board.run', text: 'a chip', firmware: new Uint8Array([9]) }
		]);
		// A board that runs logic alone begins without a chip, and a run that cannot begin with its netlists ends in the worker's words.
		workers[0].runSays({ type: 'basehalf.board.run.started', id: workers[0].runs[0].id, powered: true, findings: [] });
		workers[0].runSays({ type: 'basehalf.board.run.ended', id: workers[0].runs[1].id, message: 'The netlist divider.json of "U3" cannot be read: too large.' });
		assert.deepStrictEqual(heard, ['a started with power', 'b ended: The netlist divider.json of "U3" cannot be read: too large.']);
		logic.dispose();
		both.dispose();
		plain.dispose();
		assert.deepStrictEqual(workers[0].told, [`stop ${workers[0].runs[0].id}`, `stop ${workers[0].runs[2].id}`]);
	});

	test('a run ends by itself when the engine fails, when the worker ends, and when the worker cannot start: each says so once, and the service holds nothing of it', async () => {
		const { service, workers } = createService();
		const heard: string[] = [];
		// The engine fails at the run: the worker says that it ended.
		const failed = service.run({ text: 'a', firmware: new Uint8Array(2) }, listener(heard, 'a'));
		await workers[0].start();
		const id = workers[0].runs[0].id;
		workers[0].runSays({ type: 'basehalf.board.run.started', id, chip, powered: true, findings: [] });
		workers[0].runSays({ type: 'basehalf.board.run.ended', id, message: 'The chip broke.' });
		workers[0].runSays(frame(id, 0.5));
		// The worker holds nothing of it any more: disposing it tells the worker nothing.
		failed.dispose();
		assert.deepStrictEqual([heard, workers[0].told], [['a started with power', 'a ended: The chip broke.'], []]);

		// The worker itself ends: every run in it ends, and a build it was at fails.
		heard.length = 0;
		const first = service.run({ text: 'b', firmware: new Uint8Array(2) }, listener(heard, 'b'));
		const second = service.run({ text: 'c', firmware: new Uint8Array(2) }, listener(heard, 'c'));
		const build = service.build('card:a', 'a1', {});
		await timeout(0);
		workers[0].onerror?.({ message: 'out of memory', preventDefault: () => undefined } as ErrorEvent);
		await assert.rejects(build, /out of memory/);
		first.dispose();
		second.press('SW1', true);
		assert.deepStrictEqual([heard, workers[0].terminated, workers[0].told], [['b ended: out of memory', 'c ended: out of memory'], true, []]);

		// A worker that cannot start ends the run in words, and the next run starts a worker of its own.
		const { service: other, workers: others } = createService();
		const never = other.run({ text: 'd', firmware: new Uint8Array(2) }, listener(heard, 'd'));
		others[0].say({ type: 'basehalf.board.failed', message: 'The bundle is not there.' });
		await timeout(0);
		never.dispose();
		assert.strictEqual(heard.at(-1), 'd ended: The engine did not start: The bundle is not there.');
		const next = other.run({ text: 'e', firmware: new Uint8Array(2) }, listener(heard, 'e'));
		assert.strictEqual(others.length, 2);
		await others[1].start();
		assert.deepStrictEqual(others[1].runs.map(request => request.text), ['e']);
		next.dispose();
	});

	test('a button that is let go says how long it was held, so that the board has it down that long', () => runWithFakedTimers({ useFakeTimers: true }, async () => {
		const { service, workers } = createService();
		const run = service.run({ text: 'the board', firmware: new Uint8Array(2) }, listener([], 'a'));
		await workers[0].start();
		run.press('SW1', true);
		await timeout(250);
		run.press('SW1', false);
		// A release of a button that did not go down here was held for no time.
		run.press('SW2', false);
		assert.deepStrictEqual(workers[0].sent.flatMap(message => message.type === 'basehalf.board.run.press' ? [[message.part, message.down, message.held]] : []),
			[['SW1', true, undefined], ['SW1', false, 250], ['SW2', false, 0]]);
		run.dispose();
	}));

	test('the worker ends after five minutes without work, and not while a board runs', () => runWithFakedTimers({ useFakeTimers: true }, async () => {
		const { service, workers } = createService();
		const build = service.build('card:a', 'a1', {});
		await workers[0].start();
		workers[0].built(workers[0].builds[0].id);
		await build;
		await timeout(4 * 60_000);
		assert.strictEqual(workers[0].terminated, false);
		await timeout(60_000 + 1000);
		assert.strictEqual(workers[0].terminated, true);

		// A run starts a worker again, and holds it for as long as it goes, also through a build that finishes meanwhile.
		const run = service.run({ text: 'the board', firmware: new Uint8Array(2) }, listener([], 'a'));
		await workers[1].start();
		await timeout(20 * 60_000);
		const again = service.build('card:a', 'a2', {});
		await timeout(0);
		workers[1].built(workers[1].builds[0].id);
		await again;
		await timeout(20 * 60_000);
		assert.deepStrictEqual([workers.length, workers[1].terminated], [2, false]);
		// The run is over: the five minutes count from here.
		run.dispose();
		await timeout(4 * 60_000);
		assert.strictEqual(workers[1].terminated, false);
		await timeout(60_000 + 1000);
		assert.strictEqual(workers[1].terminated, true);
	}));
});
