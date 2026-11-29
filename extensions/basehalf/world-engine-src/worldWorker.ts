/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The worker of the window that builds worlds (Worlds, "Limits"). It runs the
// engine in this thread, so that building never holds up the window, and it
// keeps the bodies of each world it was asked for, so that a changed world is
// built again from its first changed step. It also checks a world along each
// of its joints for the view, giving way to the view's builds between each
// two of its own (Worlds, "Joints in the view"). A board that a world names is read
// here, with the library of footprints: the libraries of boards are loaded
// for the first world that names a board, and not before (Worlds, "A board in
// a world"). What a build and a forgotten key do is in
// `worlds/common/basehalfWorldWorkerBuilds.ts`, which is tested without a
// worker; this file gives it the engine's module, the libraries, and the
// window's messages.

import type { IBaseHalfBoardEngine } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardEngine.js';
import { BaseHalfWorldBuilder } from '../../../src/vs/platform/basehalfWorlds/common/basehalfWorldBuilder.js';
import { type BaseHalfWorldKernelModule, instantiateBaseHalfWorldKernel } from '../../../src/vs/platform/basehalfWorlds/common/basehalfWorldKernelModule.js';
import { BASEHALF_WORLD_WORKER_BOARDS, BASEHALF_WORLD_WORKER_FAILED, BASEHALF_WORLD_WORKER_LOADED, BASEHALF_WORLD_WORKER_READY, type BaseHalfWorldWorkerRequest } from '../../../src/vs/platform/basehalfWorlds/common/basehalfWorldWorkerProtocol.js';
import { BaseHalfWorldWorkerBuilds } from '../../../src/vs/workbench/basehalf/worlds/common/basehalfWorldWorkerBuilds.js';

interface IWorkerScope {
	onmessage: ((event: MessageEvent<BaseHalfWorldWorkerRequest>) => void) | null;
	postMessage(message: unknown, transfer?: Transferable[]): void;
}

const scope = globalThis as unknown as IWorkerScope;
let kernel: BaseHalfWorldKernelModule | undefined;
/** Where the libraries of boards are, and the libraries once a world named a board. */
let boardEngineUrl: string | undefined;
let boardEngine: Promise<IBaseHalfBoardEngine> | undefined;

function loadBoardEngine(): Promise<IBaseHalfBoardEngine> {
	// The libraries are a bundle of their own, which this bundle must not take in: it is loaded by its address, for the first world that names a board.
	// eslint-disable-next-line no-restricted-syntax
	boardEngine ??= import(boardEngineUrl!).then((module: { readonly boardEngine: IBaseHalfBoardEngine }) => {
		scope.postMessage({ type: BASEHALF_WORLD_WORKER_BOARDS });
		return module.boardEngine;
	});
	// A load that failed is tried again for the next world that names a board.
	boardEngine.catch(() => boardEngine = undefined);
	return boardEngine;
}

const builds = new BaseHalfWorldWorkerBuilds({
	createBuilder: () => new BaseHalfWorldBuilder(kernel!),
	loadBoardEngine,
	now: () => performance.now(),
	// A check of a joint waits here between each two of its builds, so that a message of the window, as a build
	// of the view, is taken in between (Worlds, "Joints in the view").
	giveWay: () => new Promise(resolve => setTimeout(resolve, 0))
});

scope.onmessage = event => {
	const request = event.data;
	switch (request.type) {
		case 'basehalf.world.start':
			boardEngineUrl = request.boardEngineUrl;
			fetch(request.moduleUrl)
				.then(response => response.ok ? response.arrayBuffer() : Promise.reject(new Error(`The engine's module could not be read (${response.status}).`)))
				.then(bytes => instantiateBaseHalfWorldKernel(bytes))
				.then(loaded => {
					kernel = loaded;
					scope.postMessage({ type: BASEHALF_WORLD_WORKER_READY });
				}, error => scope.postMessage({ type: BASEHALF_WORLD_WORKER_FAILED, message: String(error?.message ?? error) }));
			return;
		case 'basehalf.world.forget':
			builds.forget(request.key);
			return;
		case 'basehalf.world.build':
			void builds.build(request).then(({ reply, transfer }) => scope.postMessage(reply, transfer));
			return;
		case 'basehalf.world.check':
			void builds.check(request, reply => scope.postMessage(reply));
			return;
		case 'basehalf.world.stopCheck':
			builds.stopCheck(request.key);
			return;
	}
};

scope.postMessage({ type: BASEHALF_WORLD_WORKER_LOADED });
