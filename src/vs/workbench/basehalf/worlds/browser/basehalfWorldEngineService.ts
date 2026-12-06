/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { mainWindow } from '../../../../base/browser/window.js';
import { getErrorMessage } from '../../../../base/common/errors.js';
import { Disposable, IDisposable, MutableDisposable, toDisposable } from '../../../../base/common/lifecycle.js';
import { AppResourcePath, FileAccess } from '../../../../base/common/network.js';
import { mark } from '../../../../base/common/performance.js';
import { IBaseHalfWorldUsedFiles } from '../../../../platform/basehalfWorlds/common/basehalfWorldFiles.js';
import { IBaseHalfWorld } from '../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { IBaseHalfWorldSharedFiles } from '../../../../platform/basehalfWorlds/common/basehalfWorldShared.js';
import { BASEHALF_WORLD_WORKER_BOARDS, BASEHALF_WORLD_WORKER_FAILED, BASEHALF_WORLD_WORKER_LOADED, BASEHALF_WORLD_WORKER_READY, BaseHalfWorldBuildReply, BaseHalfWorldCheckReply, IBaseHalfWorldBuildRequest, IBaseHalfWorldBuiltObjectData, IBaseHalfWorldCheckedJoint, IBaseHalfWorldCheckRequest, IBaseHalfWorldForgetRequest, IBaseHalfWorldInterferenceData, IBaseHalfWorldJointCheck, IBaseHalfWorldPictureData, IBaseHalfWorldPictureRequest, IBaseHalfWorldStopCheckRequest, IBaseHalfWorldWorkerStart, isBaseHalfWorldBuildReply, isBaseHalfWorldCheckReply } from '../../../../platform/basehalfWorlds/common/basehalfWorldWorkerProtocol.js';
import { InstantiationType, registerSingleton } from '../../../../platform/instantiation/common/extensions.js';
import { createDecorator } from '../../../../platform/instantiation/common/instantiation.js';
import { ILogService } from '../../../../platform/log/common/log.js';
import { createBlobWorker } from '../../../../platform/webWorker/browser/webWorkerServiceImpl.js';

export const IBaseHalfWorldEngineService = createDecorator<IBaseHalfWorldEngineService>('baseHalfWorldEngineService');

export interface IBaseHalfWorldWanted {
	/** Asks for a picture of the built world. */
	readonly picture?: IBaseHalfWorldPictureRequest;
	/** Asks for the triangles and the edges of every body. */
	readonly meshes?: boolean;
	/** Asks which objects share space (docs/specs/worlds.md, "Objects that share space"). */
	readonly checks?: boolean;
	/** With the checks, asks the mesh of the space each pair shares without the meshes of the bodies: for a pose of the joints (docs/specs/worlds.md, "Joints in the view"). */
	readonly spaces?: boolean;
	/** Asks each closed solid's volume and centre, which a run weighs a body by (docs/specs/world-physics.md, "Mass", D220). */
	readonly solids?: boolean;
	/**
	 * What a build waits under: a newer build that waits under the same takes
	 * its place. By default the key; a pose of the joints is built with the
	 * bodies of its view and waits under a name of its own, so that a pose and
	 * a build of the file never take each other's place.
	 */
	readonly queue?: string;
	/** The world files the world uses, already read (docs/specs/worlds.md, "Objects from other files"). */
	readonly used?: IBaseHalfWorldUsedFiles;
	/** The text of each board file the world uses, by its path, which the engine reads (docs/specs/worlds.md, "A board in a world"). */
	readonly boards?: ReadonlyMap<string, string>;
	/** The files each of those boards shares sizes with, by the board's path, with which the engine reads the board (docs/specs/worlds.md, "Sizes that files share"). */
	readonly boardShared?: ReadonlyMap<string, IBaseHalfWorldSharedFiles>;
}

/** A world as the engine built it. */
export interface IBaseHalfWorldBuilt {
	/** Whether every step built and every body is one closed solid. */
	readonly ok: boolean;
	readonly objects: readonly IBaseHalfWorldBuiltObjectData[];
	/** The objects that share space, when that was asked; none otherwise. With the meshes, each has the mesh of the space it shares. */
	readonly interferences: readonly IBaseHalfWorldInterferenceData[];
	readonly picture: IBaseHalfWorldPictureData | undefined;
	/** How long the build took in the worker, in milliseconds. */
	readonly took: number;
	/** What failed in this build that is not the files', such as the libraries of boards that could not be loaded. Such a build is shown and not kept. */
	readonly failure?: string;
}

/**
 * Builds worlds in the window, in a worker, so that building never holds up
 * the window (docs/specs/worlds.md, "Limits"). One world is built at a time,
 * and a newer build of the same key takes the place of one that has not
 * begun.
 */
export interface IBaseHalfWorldEngineService {
	readonly _serviceBrand: undefined;
	/**
	 * Builds a world. `key` says what it is built for, such as a file on its
	 * card: the engine keeps the bodies of each key, so that the next build of
	 * the same key begins at the first changed step. The answer is `undefined`
	 * when a newer build of the same key took this one's place. It fails only
	 * when the engine itself does.
	 */
	build(key: string, world: IBaseHalfWorld, wanted: IBaseHalfWorldWanted): Promise<IBaseHalfWorldBuilt | undefined>;
	/** Lets go of the bodies kept for a key, when nothing shows it any more. */
	forget(key: string): void;
	/**
	 * Checks a world along each of its joints in the worker, as
	 * `"vary": "<joint>"` checks it (docs/specs/worlds.md, "Joints in the
	 * view"), and answers each joint as its check is done. The check gives way
	 * to the builds; a later check of the same key, and disposing, stop it.
	 */
	check(key: string, world: IBaseHalfWorldCheckInput, answer: (check: IBaseHalfWorldJointCheck) => void): IDisposable;
}

/** What the check of a world's joints is given: the text of its file, the files it is read with, and the joints. */
export interface IBaseHalfWorldCheckInput {
	readonly text: string;
	readonly shared: IBaseHalfWorldCheckRequest['shared'];
	readonly used: IBaseHalfWorldCheckRequest['used'];
	readonly boards: ReadonlyMap<string, string> | undefined;
	readonly boardShared: IBaseHalfWorldCheckRequest['boardShared'];
	readonly joints: readonly IBaseHalfWorldCheckedJoint[];
}

const engineRoot = 'vs/../../extensions/basehalf/world-engine-out';
const kernelModule = 'vs/../../extensions/basehalf/world-kernel/basehalfWorldKernel.wasm';
/** The libraries of boards, which the worker loads for the first world that names a board. */
export const BASEHALF_WORLD_BOARD_LIBRARIES_MODULE: AppResourcePath = 'vs/../../extensions/basehalf/board-engine-out/boardEngine.js';
/** The mark the window sets when the worker of worlds loaded the libraries of boards, by which a check tells that a world without a board never loads them. */
export const BASEHALF_WORLD_ENGINE_BOARDS_MARK = 'basehalf/worldEngine/didLoadBoardLibraries';
/** The worker ends after it was not used for this long; what it kept is built again when it is next needed. */
const WORKER_IDLE_MS = 5 * 60_000;
/** A worker that does not start in this time is given up. */
const WORKER_START_TIMEOUT_MS = 20_000;

interface IWaiting {
	readonly request: IBaseHalfWorldBuildRequest;
	/** What the build waits under: a newer build under the same takes its place. */
	readonly queue: string;
	readonly resolve: (built: IBaseHalfWorldBuilt | undefined) => void;
	readonly reject: (error: Error) => void;
}

export class BaseHalfWorldEngineService extends Disposable implements IBaseHalfWorldEngineService {
	declare readonly _serviceBrand: undefined;

	private worker: Promise<Worker> | undefined;
	private nextId = 1;
	/** The builds that have not begun, the next one first. */
	private readonly waiting: IWaiting[] = [];
	/** The build the worker is at. */
	private running: IWaiting | undefined;
	private readonly idle = this._register(new MutableDisposable());
	/** The checks of joints that run, by their id, each with its key and where its answers go. */
	private readonly checks = new Map<number, { readonly key: string; readonly answer: (check: IBaseHalfWorldJointCheck) => void }>();

	constructor(@ILogService private readonly logService: ILogService) {
		super();
		this._register(toDisposable(() => this.stop('The window closed.')));
	}

	build(key: string, world: IBaseHalfWorld, wanted: IBaseHalfWorldWanted): Promise<IBaseHalfWorldBuilt | undefined> {
		this.idle.clear();
		const boards = wanted.boards && wanted.boards.size > 0 ? wanted.boards : undefined;
		const request: IBaseHalfWorldBuildRequest = { type: 'basehalf.world.build', id: this.nextId++, key, world, used: wanted.used, boardTexts: boards, boardShared: boards && wanted.boardShared && wanted.boardShared.size > 0 ? wanted.boardShared : undefined, picture: wanted.picture, meshes: wanted.meshes ?? false, checks: wanted.checks ?? false, ...(wanted.spaces ? { spaces: true } : {}), ...(wanted.solids ? { solids: true } : {}) };
		const queue = wanted.queue ?? key;
		return new Promise((resolve, reject) => {
			const entry: IWaiting = { request, queue, resolve, reject };
			// A newer build of the same key takes the place of one that has not begun.
			const older = this.waiting.findIndex(waiting => waiting.queue === queue);
			if (older >= 0) {
				this.waiting.splice(older, 1, entry)[0].resolve(undefined);
			} else {
				this.waiting.push(entry);
			}
			this.next();
		});
	}

	forget(key: string): void {
		for (let index = this.waiting.length - 1; index >= 0; index--) {
			if (this.waiting[index].request.key === key) {
				this.waiting.splice(index, 1)[0].resolve(undefined);
			}
		}
		for (const [id, check] of [...this.checks]) {
			if (check.key === key) {
				this.checks.delete(id);
			}
		}
		const request: IBaseHalfWorldForgetRequest = { type: 'basehalf.world.forget', key };
		void this.worker?.then(worker => worker.postMessage(request), () => undefined);
	}

	check(key: string, world: IBaseHalfWorldCheckInput, answer: (check: IBaseHalfWorldJointCheck) => void): IDisposable {
		this.idle.clear();
		const id = this.nextId++;
		// A later check of the key takes the place of this one: the worker stops it, and its answers go nowhere.
		for (const [other, check] of [...this.checks]) {
			if (check.key === key) {
				this.checks.delete(other);
			}
		}
		this.checks.set(id, { key, answer });
		const boards = world.boards && world.boards.size > 0 ? world.boards : undefined;
		const request: IBaseHalfWorldCheckRequest = {
			type: 'basehalf.world.check', id, key, text: world.text, shared: world.shared, used: world.used,
			boardTexts: boards, boardShared: boards && world.boardShared && world.boardShared.size > 0 ? world.boardShared : undefined, joints: world.joints
		};
		// The check goes to the worker at once, beside the builds that wait their turn: it gives way to them there.
		this.start().then(worker => {
			if (this.checks.has(id)) {
				worker.postMessage(request);
			}
		}, error => {
			this.checks.delete(id);
			this.logService.warn(`[BaseHalf] the joints of a world were not checked: ${getErrorMessage(error)}`);
		});
		return toDisposable(() => {
			if (!this.checks.delete(id)) {
				return;
			}
			const stop: IBaseHalfWorldStopCheckRequest = { type: 'basehalf.world.stopCheck', key };
			void this.worker?.then(worker => worker.postMessage(stop), () => undefined);
			this.idleWhenQuiet();
		});
	}

	/** What a check of joints answered: a joint whose check is done, or the end of the check. */
	private answerCheck(reply: BaseHalfWorldCheckReply): void {
		const check = this.checks.get(reply.id);
		if (!check) {
			return;
		}
		if (reply.type === 'basehalf.world.checked') {
			check.answer(reply.check);
			return;
		}
		this.checks.delete(reply.id);
		if (reply.message !== undefined) {
			this.logService.warn(`[BaseHalf] the check of the joints of a world stopped: ${reply.message}`);
		}
		this.idleWhenQuiet();
	}

	/** The worker ends after a while when nothing is built or checked. */
	private idleWhenQuiet(): void {
		if (this.running || this.waiting.length > 0 || this.checks.size > 0) {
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
			this.idleWhenQuiet();
			return;
		}
		this.running = entry;
		this.start().then(
			worker => worker.postMessage(entry.request),
			error => this.finish(entry.request.id, undefined, new Error(`The engine did not start: ${getErrorMessage(error)}`))
		);
	}

	private finish(id: number, built: IBaseHalfWorldBuilt | undefined, error: Error | undefined): void {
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

	private answer(reply: BaseHalfWorldBuildReply): void {
		if (reply.type === 'basehalf.world.built') {
			this.finish(reply.id, { ok: reply.ok, objects: reply.objects, interferences: reply.interferences, picture: reply.picture, took: reply.took, ...(reply.failure !== undefined ? { failure: reply.failure } : {}) }, undefined);
		} else {
			this.finish(reply.id, undefined, new Error(reply.message));
		}
	}

	private start(): Promise<Worker> {
		this.worker ??= new Promise<Worker>((resolve, reject) => {
			const script = FileAccess.asBrowserUri(`${engineRoot}/worldWorker.js`).toString(true);
			// The bundle is a module of the window's own files; a module worker of a
			// blob imports it, as the workbench's own workers are started.
			const bootstrap = URL.createObjectURL(new Blob([`import(${JSON.stringify(script)}).catch(error => postMessage({ type: ${JSON.stringify(BASEHALF_WORLD_WORKER_FAILED)}, message: String(error) }));`], { type: 'text/javascript' }));
			const worker = createBlobWorker(bootstrap, { name: 'BaseHalfWorldEngine' });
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
				if (data?.type === BASEHALF_WORLD_WORKER_LOADED) {
					const begin: IBaseHalfWorldWorkerStart = { type: 'basehalf.world.start', moduleUrl: FileAccess.asBrowserUri(kernelModule).toString(true), boardEngineUrl: FileAccess.asBrowserUri(BASEHALF_WORLD_BOARD_LIBRARIES_MODULE).toString(true) };
					worker.postMessage(begin);
				} else if (data?.type === BASEHALF_WORLD_WORKER_READY) {
					started = true;
					mainWindow.clearTimeout(timeout);
					URL.revokeObjectURL(bootstrap);
					resolve(worker);
				} else if (data?.type === BASEHALF_WORLD_WORKER_BOARDS) {
					mark(BASEHALF_WORLD_ENGINE_BOARDS_MARK);
				} else if (data?.type === BASEHALF_WORLD_WORKER_FAILED) {
					fail(new Error(String(data.message)));
				} else if (isBaseHalfWorldBuildReply(data)) {
					this.answer(data);
				} else if (isBaseHalfWorldCheckReply(data)) {
					this.answerCheck(data);
				}
			};
			worker.onerror = event => {
				event.preventDefault();
				const error = new Error(event.message || 'The worker stopped.');
				if (started) {
					// The engine can run out of memory: the build it was at fails, and the next one starts a new worker.
					this.logService.warn(`[BaseHalf] the worker that builds worlds stopped: ${error.message}`);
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
		// The checks that ran end with the worker: the next build of their view asks again.
		this.checks.clear();
		void worker?.then(started => started.terminate(), () => undefined);
		const running = this.running;
		if (running) {
			this.running = undefined;
			running.reject(new Error(reason));
		}
	}
}

registerSingleton(IBaseHalfWorldEngineService, BaseHalfWorldEngineService, InstantiationType.Delayed);
