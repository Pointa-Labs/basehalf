/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { mainWindow } from '../../../../base/browser/window.js';
import { getErrorMessage } from '../../../../base/common/errors.js';
import { Disposable, MutableDisposable, toDisposable } from '../../../../base/common/lifecycle.js';
import { AppResourcePath, FileAccess } from '../../../../base/common/network.js';
import { mark } from '../../../../base/common/performance.js';
import { IBaseHalfBoardFileError } from '../../../../platform/basehalfBoards/common/basehalfBoardFormat.js';
import { IBaseHalfWorldSharedFiles } from '../../../../platform/basehalfWorlds/common/basehalfWorldShared.js';
import { InstantiationType, registerSingleton } from '../../../../platform/instantiation/common/extensions.js';
import { createDecorator } from '../../../../platform/instantiation/common/instantiation.js';
import { ILogService } from '../../../../platform/log/common/log.js';
import { createBlobWorker } from '../../../../platform/webWorker/browser/webWorkerServiceImpl.js';
import { BASEHALF_BOARD_WORKER_FAILED, BASEHALF_BOARD_WORKER_LOADED, BASEHALF_BOARD_WORKER_READY, BaseHalfBoardBuildReply, IBaseHalfBoardBuildRequest, IBaseHalfBoardBuiltData, IBaseHalfBoardPictureData, IBaseHalfBoardPictureRequest, IBaseHalfBoardWorkerStart, isBaseHalfBoardBuildReply } from '../common/basehalfBoardWorkerProtocol.js';

export const IBaseHalfBoardEngineService = createDecorator<IBaseHalfBoardEngineService>('baseHalfBoardEngineService');

export interface IBaseHalfBoardWanted {
	/** Asks for a picture of the built board. */
	readonly picture?: IBaseHalfBoardPictureRequest;
	/** Asks for the board as it was built: where everything lies, the copper, and what the check found. */
	readonly board?: boolean;
	/** The files the board shares sizes with, already read, with which the engine reads the board (docs/specs/worlds.md, "Sizes that files share"). */
	readonly shared?: IBaseHalfWorldSharedFiles;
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
	readonly board: IBaseHalfBoardBuiltData | undefined;
	readonly picture: IBaseHalfBoardPictureData | undefined;
	/** How long the build took in the worker, in milliseconds. */
	readonly took: number;
}

/**
 * Builds boards in the window, in a worker that holds the engine, so that
 * drawing the copper never holds up the window (docs/specs/boards.md, "The
 * card"). The worker and the engine's libraries are loaded with the first
 * build, and not before. One board is built at a time, and a newer build of
 * the same key takes the place of one that has not begun.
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
}

/** The marks the window sets as the engine starts, by which a check tells that a window without a board never loaded it. */
export const BASEHALF_BOARD_ENGINE_WORKER_MARK = 'basehalf/boardEngine/willStartWorker';
export const BASEHALF_BOARD_ENGINE_LOADED_MARK = 'basehalf/boardEngine/didLoadLibraries';

/** The worker's bundle and the bundle of the engine's libraries, from the root of the application. */
export const BASEHALF_BOARD_WORKER_MODULE: AppResourcePath = 'vs/../../extensions/basehalf/board-worker-out/boardWorker.js';
export const BASEHALF_BOARD_ENGINE_MODULE: AppResourcePath = 'vs/../../extensions/basehalf/board-engine-out/boardEngine.js';

/** The worker ends after it was not used for this long; the libraries are loaded again when it is next needed. */
const WORKER_IDLE_MS = 5 * 60_000;
/** A worker that does not start in this time is given up. */
const WORKER_START_TIMEOUT_MS = 20_000;

interface IWaiting {
	readonly key: string;
	readonly request: IBaseHalfBoardBuildRequest;
	readonly resolve: (built: IBaseHalfBoardBuilt | undefined) => void;
	readonly reject: (error: Error) => void;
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
		const request: IBaseHalfBoardBuildRequest = { type: 'basehalf.board.build', id: this.nextId++, text, shared: wanted.shared && wanted.shared.texts.size > 0 ? wanted.shared : undefined, picture: wanted.picture, board: wanted.board ?? false };
		return new Promise((resolve, reject) => {
			const entry: IWaiting = { key, request, resolve, reject };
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

	private next(): void {
		if (this.running) {
			return;
		}
		const entry = this.waiting.shift();
		if (!entry) {
			const timer = mainWindow.setTimeout(() => this.stop(), WORKER_IDLE_MS);
			this.idle.value = toDisposable(() => mainWindow.clearTimeout(timer));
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

	private answer(reply: BaseHalfBoardBuildReply): void {
		if (reply.type === 'basehalf.board.built') {
			this.finish(reply.id, { errors: reply.errors, ok: reply.ok, unconnected: reply.unconnected, findings: reply.findings, routing: reply.routing, board: reply.board, picture: reply.picture, took: reply.took }, undefined);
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
					const begin: IBaseHalfBoardWorkerStart = { type: 'basehalf.board.start', engineUrl: FileAccess.asBrowserUri(BASEHALF_BOARD_ENGINE_MODULE).toString(true) };
					worker.postMessage(begin);
				} else if (data?.type === BASEHALF_BOARD_WORKER_READY) {
					started = true;
					mark(BASEHALF_BOARD_ENGINE_LOADED_MARK);
					mainWindow.clearTimeout(timeout);
					URL.revokeObjectURL(bootstrap);
					resolve(worker);
				} else if (data?.type === BASEHALF_BOARD_WORKER_FAILED) {
					fail(new Error(String(data.message)));
				} else if (isBaseHalfBoardBuildReply(data)) {
					this.answer(data);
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
	}
}

registerSingleton(IBaseHalfBoardEngineService, BaseHalfBoardEngineService, InstantiationType.Delayed);
