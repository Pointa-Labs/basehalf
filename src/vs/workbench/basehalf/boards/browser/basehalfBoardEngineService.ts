/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { mainWindow } from '../../../../base/browser/window.js';
import { getErrorMessage } from '../../../../base/common/errors.js';
import { Disposable, IDisposable, MutableDisposable, toDisposable } from '../../../../base/common/lifecycle.js';
import { AppResourcePath, FileAccess } from '../../../../base/common/network.js';
import { mark } from '../../../../base/common/performance.js';
import { IBaseHalfBoardFileError } from '../../../../platform/basehalfBoards/common/basehalfBoardFormat.js';
import { BaseHalfBoardNetlistFile } from '../../../../platform/basehalfBoards/common/basehalfBoardRunFiles.js';
import { IBaseHalfWorldSharedFiles } from '../../../../platform/basehalfWorlds/common/basehalfWorldShared.js';
import { InstantiationType, registerSingleton } from '../../../../platform/instantiation/common/extensions.js';
import { createDecorator } from '../../../../platform/instantiation/common/instantiation.js';
import { ILogService } from '../../../../platform/log/common/log.js';
import { createBlobWorker } from '../../../../platform/webWorker/browser/webWorkerServiceImpl.js';
import { IBaseHalfWorldRunFiles } from '../../worlds/common/basehalfWorldRunData.js';
import { IBaseHalfWorldRun, IBaseHalfWorldRunEvents } from '../../worlds/common/basehalfWorldRunService.js';
import { baseHalfWorldTextKey } from '../../worlds/common/basehalfWorldTextKey.js';
import { BASEHALF_BOARD_WORKER_FAILED, BASEHALF_BOARD_WORKER_LOADED, BASEHALF_BOARD_WORKER_READY, BaseHalfBoardBuildReply, BaseHalfBoardRunFrame, BaseHalfBoardRunReply, BaseHalfBoardRunStarted, BaseHalfBoardWorkerRequest, BaseHalfBoardWorldRunReply, IBaseHalfBoardBuildRequest, IBaseHalfBoardBuiltData, IBaseHalfBoardPictureData, IBaseHalfBoardPictureRequest, IBaseHalfBoardSchematicReply, IBaseHalfBoardWorkerStart, isBaseHalfBoardBuildReply, isBaseHalfBoardRunReply, isBaseHalfBoardSchematicReply, isBaseHalfBoardWorldRunReply } from '../common/basehalfBoardWorkerProtocol.js';

export const IBaseHalfBoardEngineService = createDecorator<IBaseHalfBoardEngineService>('baseHalfBoardEngineService');

export interface IBaseHalfBoardWanted {
	/** Asks for a picture of the built board. */
	readonly picture?: IBaseHalfBoardPictureRequest;
	/** Asks for the board as it was built: where everything lies, the copper, and what the check found. */
	readonly board?: boolean;
	/** The files the board shares sizes with, already read, with which the engine reads the board (docs/specs/worlds.md, "Sizes that files share"). */
	readonly shared?: IBaseHalfWorldSharedFiles;
	/**
	 * Asks for the board's schematic, which is told here as soon as the worker
	 * has laid it out, before the copper is drawn (docs/specs/schematic.md,
	 * "Where it runs"); also when a build of the same text that is under way
	 * lays it out first.
	 */
	readonly schematic?: (schematic: IBaseHalfBoardSchematicReply) => void;
}

/** A board file as the engine read and built it. */
export interface IBaseHalfBoardBuilt {
	/** What is wrong with the file, for a file that is no board: nothing was built then. */
	readonly errors: readonly IBaseHalfBoardFileError[] | undefined;
	/** Whether every net is connected and the check found nothing. */
	readonly ok: boolean;
	/** How many nets are not connected. */
	readonly unconnected: number;
	/** How many findings the check has beside those that say a net is not connected. */
	readonly findings: number;
	/** For a board whose copper was not drawn to the end: why. */
	readonly routing: string | undefined;
	/**
	 * Whether the answer is the file's, and so holds for every build of this
	 * text. It is not for a board whose copper was not drawn because the time
	 * ran out: nothing keeps such an answer, and the next look builds again.
	 */
	readonly holds: boolean;
	readonly board: IBaseHalfBoardBuiltData | undefined;
	readonly picture: IBaseHalfBoardPictureData | undefined;
	/** How long the build took in the worker, in milliseconds. */
	readonly took: number;
}

/** What a board is run with: the files of a run, as the window read them (docs/specs/board-running.md, "A run in the board view"). */
export interface IBaseHalfBoardRunFiles {
	/** The text of the board file. */
	readonly text: string;
	/** The files it shares sizes with, as they were gathered, or nothing for a board that shares none. */
	readonly shared?: IBaseHalfWorldSharedFiles;
	/** The program of its microcontroller, as the bytes of its firmware file: nothing for a board without a microcontroller. */
	readonly firmware?: Uint8Array;
	/** The netlist files its logic parts name, each by its path as the board file writes it: its text, or why it was not read. */
	readonly netlists?: Readonly<Record<string, BaseHalfBoardNetlistFile>>;
	/** The file its microcontroller's EEPROM is written from, by its path as the model writes it (D212). */
	readonly eeprom?: { readonly name: string; readonly content: Uint8Array };
}

/** What a run of a board tells the one who started it (docs/specs/board-running.md, "A run in the board view"). */
export interface IBaseHalfBoardRunEvents {
	/** The run has begun: the board's time is 0. */
	started(run: BaseHalfBoardRunStarted): void;
	/** What changed since the frame before. */
	frame(frame: BaseHalfBoardRunFrame): void;
	/** The run could not begin, or ended by itself: the engine failed, or its worker ended. Nothing more is said of it. */
	ended(message: string): void;
}

/** A run of a board in the engine's worker. Disposing it ends the run, and nothing is said of it afterwards. */
export interface IBaseHalfBoardRun extends IDisposable {
	/** A button of the board goes down, or is let go. The board has it down for as long as it was held here. */
	press(part: string, down: boolean): void;
}

/**
 * Builds boards in the window, in a worker that holds the engine, so that
 * drawing the copper never holds up the window (docs/specs/boards.md, "The
 * card"). The worker and the engine's libraries are loaded with the first
 * build, and not before. One board is built at a time, and a newer build of
 * the same key takes the place of one that has not begun. A board runs in
 * the same worker (docs/specs/board-running.md, "A run in the board view"),
 * and so does a world (docs/specs/world-running.md, "A run in the world
 * view").
 */
export interface IBaseHalfBoardEngineService {
	readonly _serviceBrand: undefined;
	/**
	 * Reads the text of a board file and builds the board. `key` says what it
	 * is built for, such as a file on its card. The answer is `undefined`
	 * when a newer build of the same key took this one's place. It fails only
	 * when the engine itself does.
	 */
	build(key: string, text: string, wanted: IBaseHalfBoardWanted): Promise<IBaseHalfBoardBuilt | undefined>;
	/** Takes back a build of a key that has not begun, when nothing shows it any more. */
	forget(key: string): void;
	/**
	 * Runs a board in the worker, in step with real time, until what it
	 * answers is disposed: the text of the board file, with the program of
	 * its microcontroller and the netlists of its logic as their files hold
	 * them. The worker does not end for want of work while a run goes. A run
	 * ends by itself when it cannot begin with these files, when the engine
	 * fails, or when the worker ends, and says so.
	 */
	run(files: IBaseHalfBoardRunFiles, events: IBaseHalfBoardRunEvents): IBaseHalfBoardRun;
	/**
	 * Runs a world in the worker, in step with real time, until what it
	 * answers is disposed (docs/specs/world-running.md, "A run in the world
	 * view"): the world as the window read it, with the files of each board
	 * it holds. It ends by itself as a run of a board does, and says so.
	 */
	runWorld(files: IBaseHalfWorldRunFiles, events: IBaseHalfWorldRunEvents): IBaseHalfWorldRun;
}

/** The marks the window sets as the engine starts, by which a check tells that a window without a board never loaded it. */
export const BASEHALF_BOARD_ENGINE_WORKER_MARK = 'basehalf/boardEngine/willStartWorker';
export const BASEHALF_BOARD_ENGINE_LOADED_MARK = 'basehalf/boardEngine/didLoadLibraries';

/** The worker's bundle and the bundle of the engine's libraries, from the root of the application. */
export const BASEHALF_BOARD_WORKER_MODULE: AppResourcePath = 'vs/../../extensions/basehalf/board-worker-out/boardWorker.js';
export const BASEHALF_BOARD_ENGINE_MODULE: AppResourcePath = 'vs/../../extensions/basehalf/board-engine-out/boardEngine.js';
/** The bundle of the physics of a running world, which the worker loads for the first world it runs (D193). */
export const BASEHALF_WORLD_PHYSICS_MODULE: AppResourcePath = 'vs/../../extensions/basehalf/physics-engine-out/physicsEngine.js';

/** The worker ends after it was not used for this long; the libraries are loaded again when it is next needed. */
const WORKER_IDLE_MS = 5 * 60_000;
/** A worker that does not start in this time is given up. */
const WORKER_START_TIMEOUT_MS = 20_000;

interface IWaiting {
	readonly key: string;
	readonly request: IBaseHalfBoardBuildRequest;
	readonly resolve: (built: IBaseHalfBoardBuilt | undefined) => void;
	readonly reject: (error: Error) => void;
	/** Who is told the schematic, for a build that asks for it; told once. */
	schematic?: (schematic: IBaseHalfBoardSchematicReply) => void;
}

/** A run that the service holds: who hears of it, and the worker it runs in once it was sent there. */
interface IRunning {
	readonly events: IBaseHalfBoardRunEvents;
	worker: Worker | undefined;
}

/** A run of a world that the service holds. */
interface IWorldRunning {
	readonly events: IBaseHalfWorldRunEvents;
	worker: Worker | undefined;
}

/** What starts the worker. Tests give one that needs no thread. */
export type BaseHalfBoardWorkerFactory = (bootstrap: string) => Worker;

export class BaseHalfBoardEngineService extends Disposable implements IBaseHalfBoardEngineService {
	declare readonly _serviceBrand: undefined;

	private worker: Promise<Worker> | undefined;
	private nextId = 1;
	/** The builds that have not begun, the next one first. */
	private readonly waiting: IWaiting[] = [];
	/** The build the worker is at. */
	private running: IWaiting | undefined;
	/** The boards that run, and the worlds, by the number of each run. */
	private readonly runs = new Map<number, IRunning>();
	private readonly worldRuns = new Map<number, IWorldRunning>();
	private readonly idle = this._register(new MutableDisposable());
	private createWorker: BaseHalfBoardWorkerFactory = bootstrap => createBlobWorker(bootstrap, { name: 'BaseHalfBoardEngine' });

	constructor(@ILogService private readonly logService: ILogService) {
		super();
		this._register(toDisposable(() => this.stop('The window closed.')));
	}

	/** For tests: what starts the worker from now on. */
	setWorkerFactory(factory: BaseHalfBoardWorkerFactory): void {
		this.createWorker = factory;
	}

	build(key: string, text: string, wanted: IBaseHalfBoardWanted): Promise<IBaseHalfBoardBuilt | undefined> {
		this.idle.clear();
		const request: IBaseHalfBoardBuildRequest = { type: 'basehalf.board.build', id: this.nextId++, text, shared: wanted.shared && wanted.shared.texts.size > 0 ? wanted.shared : undefined, picture: wanted.picture, board: wanted.board ?? false, ...(wanted.schematic ? { schematic: true } : {}) };
		return new Promise((resolve, reject) => {
			const entry: IWaiting = { key, request, resolve, reject, ...(wanted.schematic ? { schematic: wanted.schematic } : {}) };
			// A newer build of the same key takes the place of one that has not begun.
			const older = this.waiting.findIndex(waiting => waiting.key === key);
			if (older >= 0) {
				this.waiting.splice(older, 1, entry)[0].resolve(undefined);
			} else {
				this.waiting.push(entry);
			}
			this.next();
		});
	}

	forget(key: string): void {
		const older = this.waiting.findIndex(waiting => waiting.key === key);
		if (older >= 0) {
			this.waiting.splice(older, 1)[0].resolve(undefined);
		}
	}

	run(files: IBaseHalfBoardRunFiles, events: IBaseHalfBoardRunEvents): IBaseHalfBoardRun {
		this.idle.clear();
		const id = this.nextId++;
		const entry: IRunning = { events, worker: undefined };
		this.runs.set(id, entry);
		const say = (worker: Worker, request: BaseHalfBoardWorkerRequest) => worker.postMessage(request);
		// When each button that is down went down: its release says how long it was held.
		const downAt = new Map<string, number>();
		this.start().then(
			worker => {
				// A run that was disposed, or that ended with a worker before this one, is not started.
				if (this.runs.get(id) === entry) {
					entry.worker = worker;
					const { text, shared, firmware, netlists, eeprom } = files;
					say(worker, { type: 'basehalf.board.run', id, text, ...(shared && shared.texts.size > 0 ? { shared } : {}), ...(firmware ? { firmware } : {}), ...(netlists ? { netlists } : {}), ...(eeprom ? { eeprom } : {}) });
				}
			},
			error => this.endRun(id, `The engine did not start: ${getErrorMessage(error)}`)
		);
		return {
			press: (part, down) => {
				if (this.runs.get(id) === entry && entry.worker) {
					const now = Date.now();
					const held = down ? undefined : Math.max(0, now - (downAt.get(part) ?? now));
					if (down) {
						downAt.set(part, now);
					} else {
						downAt.delete(part);
					}
					say(entry.worker, { type: 'basehalf.board.run.press', id, part, down, ...(held !== undefined ? { held } : {}) });
				}
			},
			dispose: () => {
				if (this.runs.get(id) !== entry) {
					return;
				}
				this.runs.delete(id);
				if (entry.worker) {
					say(entry.worker, { type: 'basehalf.board.run.stop', id });
				}
				this.rest();
			}
		};
	}

	runWorld(files: IBaseHalfWorldRunFiles, events: IBaseHalfWorldRunEvents): IBaseHalfWorldRun {
		this.idle.clear();
		const id = this.nextId++;
		const entry: IWorldRunning = { events, worker: undefined };
		this.worldRuns.set(id, entry);
		const say = (request: BaseHalfBoardWorkerRequest) => entry.worker?.postMessage(request);
		const live = () => this.worldRuns.get(id) === entry && !!entry.worker;
		// When each control that is down went down: its release says how long it was held.
		const downAt = new Map<string, number>();
		this.start().then(
			worker => {
				// A run that was disposed, or that ended with a worker before this one, is not started.
				if (this.worldRuns.get(id) === entry) {
					entry.worker = worker;
					say({ type: 'basehalf.board.world.run', id, files });
				}
			},
			error => this.endWorldRun(id, `The engine did not start: ${getErrorMessage(error)}`)
		);
		return {
			press: (object, down) => {
				if (live()) {
					const now = Date.now();
					const held = down ? undefined : Math.max(0, now - (downAt.get(object) ?? now));
					if (down) {
						downAt.set(object, now);
					} else {
						downAt.delete(object);
					}
					say({ type: 'basehalf.board.world.press', id, object, down, ...(held !== undefined ? { held } : {}) });
				}
			},
			send: (board, text, pin) => {
				if (live()) {
					say({ type: 'basehalf.board.world.send', id, board, text, ...(pin !== undefined ? { pin } : {}) });
				}
			},
			stream: (board, pin, lines, after, file) => {
				if (live()) {
					say({ type: 'basehalf.board.world.stream', id, board, ...(pin !== undefined ? { pin } : {}), lines, after, file });
				}
			},
			stopStream: (board, pin) => {
				if (live()) {
					say({ type: 'basehalf.board.world.unstream', id, board, ...(pin !== undefined ? { pin } : {}) });
				}
			},
			set: values => {
				if (live() && values.size > 0) {
					say({ type: 'basehalf.board.world.set', id, values: Object.fromEntries(values) });
				}
			},
			pull: pull => {
				if (live()) {
					say({ type: 'basehalf.board.world.pull', id, ...(pull ? { pull } : {}) });
				}
			},
			dispose: () => {
				if (this.worldRuns.get(id) !== entry) {
					return;
				}
				this.worldRuns.delete(id);
				say({ type: 'basehalf.board.world.stop', id });
				this.rest();
			}
		};
	}

	/** A run of a world ended by itself: the one who started it is told, once, and the service holds nothing of it. */
	private endWorldRun(id: number, message: string): void {
		const entry = this.worldRuns.get(id);
		if (entry) {
			this.worldRuns.delete(id);
			this.rest();
			entry.events.ended(message);
		}
	}

	private worldRunAnswer(reply: BaseHalfBoardWorldRunReply): void {
		// What a worker says of a run that was stopped meanwhile is not heard.
		const entry = this.worldRuns.get(reply.id);
		if (!entry) {
			return;
		}
		switch (reply.type) {
			case 'basehalf.board.world.started':
				entry.events.started(reply);
				return;
			case 'basehalf.board.world.frame':
				entry.events.frame(reply);
				return;
			case 'basehalf.board.world.ended':
				this.endWorldRun(reply.id, reply.message);
				return;
		}
	}

	/** A run ended by itself: the one who started it is told, once, and the service holds nothing of it. */
	private endRun(id: number, message: string): void {
		const entry = this.runs.get(id);
		if (entry) {
			this.runs.delete(id);
			this.rest();
			entry.events.ended(message);
		}
	}

	private runAnswer(reply: BaseHalfBoardRunReply): void {
		// What a worker says of a run that was stopped meanwhile is not heard.
		const entry = this.runs.get(reply.id);
		if (!entry) {
			return;
		}
		switch (reply.type) {
			case 'basehalf.board.run.started':
				entry.events.started(reply);
				return;
			case 'basehalf.board.run.frame':
				entry.events.frame(reply);
				return;
			case 'basehalf.board.run.ended':
				this.endRun(reply.id, reply.message);
				return;
		}
	}

	/** With no build to do and no board that runs, the worker ends after its time without work. */
	private rest(): void {
		if (this.running || this.waiting.length > 0 || this.runs.size > 0 || this.worldRuns.size > 0) {
			return;
		}
		const timer = mainWindow.setTimeout(() => this.stop(), WORKER_IDLE_MS);
		this.idle.value = toDisposable(() => mainWindow.clearTimeout(timer));
	}

	private next(): void {
		if (this.running) {
			return;
		}
		const entry = this.waiting.shift();
		if (!entry) {
			this.rest();
			return;
		}
		this.running = entry;
		this.start().then(
			worker => worker.postMessage(entry.request),
			error => this.finish(entry.request.id, undefined, new Error(`The engine did not start: ${getErrorMessage(error)}`))
		);
	}

	private finish(id: number, built: IBaseHalfBoardBuilt | undefined, error: Error | undefined): void {
		const entry = this.running;
		if (!entry || entry.request.id !== id) {
			return;
		}
		this.running = undefined;
		if (error) {
			entry.reject(error);
		} else {
			entry.resolve(built);
		}
		this.next();
	}

	/**
	 * A schematic the worker laid out for the build it is at: told to that
	 * build, and to each build of the same text that waits for one, which
	 * then need not wait for the copper of the build before it.
	 */
	private schematicAnswer(reply: IBaseHalfBoardSchematicReply): void {
		const running = this.running;
		if (!running || running.request.id !== reply.id) {
			return;
		}
		const text = baseHalfWorldTextKey(running.request.text, running.request.shared);
		for (const entry of [running, ...this.waiting]) {
			if (entry.schematic && (entry === running || baseHalfWorldTextKey(entry.request.text, entry.request.shared) === text)) {
				const tell = entry.schematic;
				entry.schematic = undefined;
				tell(reply);
			}
		}
	}

	private answer(reply: BaseHalfBoardBuildReply): void {
		if (reply.type === 'basehalf.board.built') {
			this.finish(reply.id, { errors: reply.errors, ok: reply.ok, unconnected: reply.unconnected, findings: reply.findings, routing: reply.routing, holds: reply.holds, board: reply.board, picture: reply.picture, took: reply.took }, undefined);
		} else {
			this.finish(reply.id, undefined, new Error(reply.message));
		}
	}

	private start(): Promise<Worker> {
		this.worker ??= new Promise<Worker>((resolve, reject) => {
			const script = FileAccess.asBrowserUri(BASEHALF_BOARD_WORKER_MODULE).toString(true);
			// The bundle is a module of the window's own files; a module worker of a
			// blob imports it, as the workbench's own workers are started.
			const bootstrap = URL.createObjectURL(new Blob([`import(${JSON.stringify(script)}).catch(error => postMessage({ type: ${JSON.stringify(BASEHALF_BOARD_WORKER_FAILED)}, message: String(error) }));`], { type: 'text/javascript' }));
			mark(BASEHALF_BOARD_ENGINE_WORKER_MARK);
			const worker = this.createWorker(bootstrap);
			const timeout = mainWindow.setTimeout(() => fail(new Error('It did not start in time.')), WORKER_START_TIMEOUT_MS);
			let started = false;
			const fail = (error: Error) => {
				mainWindow.clearTimeout(timeout);
				URL.revokeObjectURL(bootstrap);
				worker.terminate();
				this.worker = undefined;
				reject(error);
			};
			worker.onmessage = event => {
				const data = event.data as { readonly type?: unknown; readonly message?: unknown } | undefined;
				if (data?.type === BASEHALF_BOARD_WORKER_LOADED) {
					const begin: IBaseHalfBoardWorkerStart = { type: 'basehalf.board.start', engineUrl: FileAccess.asBrowserUri(BASEHALF_BOARD_ENGINE_MODULE).toString(true), physicsUrl: FileAccess.asBrowserUri(BASEHALF_WORLD_PHYSICS_MODULE).toString(true) };
					worker.postMessage(begin);
				} else if (data?.type === BASEHALF_BOARD_WORKER_READY) {
					started = true;
					mark(BASEHALF_BOARD_ENGINE_LOADED_MARK);
					mainWindow.clearTimeout(timeout);
					URL.revokeObjectURL(bootstrap);
					resolve(worker);
				} else if (data?.type === BASEHALF_BOARD_WORKER_FAILED) {
					fail(new Error(String(data.message)));
				} else if (isBaseHalfBoardSchematicReply(data)) {
					this.schematicAnswer(data);
				} else if (isBaseHalfBoardBuildReply(data)) {
					this.answer(data);
				} else if (isBaseHalfBoardRunReply(data)) {
					this.runAnswer(data);
				} else if (isBaseHalfBoardWorldRunReply(data)) {
					this.worldRunAnswer(data);
				}
			};
			worker.onerror = event => {
				event.preventDefault();
				const error = new Error(event.message || 'The worker stopped.');
				if (started) {
					// The build it was at fails, and the next one starts a new worker.
					this.logService.warn(`[BaseHalf] the worker that builds boards stopped: ${error.message}`);
					this.stop(error.message);
					this.next();
				} else {
					fail(error);
				}
			};
		});
		return this.worker;
	}

	private stop(reason = 'The engine ended.'): void {
		const worker = this.worker;
		this.worker = undefined;
		void worker?.then(started => started.terminate(), () => undefined);
		const running = this.running;
		if (running) {
			this.running = undefined;
			running.reject(new Error(reason));
		}
		// The boards and the worlds that ran in the worker ended with it.
		for (const id of [...this.runs.keys()]) {
			this.endRun(id, reason);
		}
		for (const id of [...this.worldRuns.keys()]) {
			this.endWorldRun(id, reason);
		}
	}
}

registerSingleton(IBaseHalfBoardEngineService, BaseHalfBoardEngineService, InstantiationType.Delayed);
