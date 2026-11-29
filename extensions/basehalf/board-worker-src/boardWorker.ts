/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The worker of the window that builds boards and runs them (Boards, "The
// card" and "The board view"; Running a board, "A run in the board view"). It
// loads the bundle of the engine's libraries when the window starts it. It
// reads, lays out, routes, and checks a board in this thread, so that drawing
// the copper never holds up the window, and draws the picture of a card. It
// runs a board, its microcontroller and its own logic, in slices, between
// which it hears the window.
// What it does with a build and with a run is in the two modules it takes in
// from src/, which are tested there; a board is built and run with the texts
// of the files it shares sizes with (Worlds, "Sizes that files share").

import type { IBaseHalfBoardEngine } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardEngine.js';
import { BaseHalfBoardBuilds } from '../../../src/vs/workbench/basehalf/boards/common/basehalfBoardBuilds.js';
import { BaseHalfBoardRuns } from '../../../src/vs/workbench/basehalf/boards/common/basehalfBoardRuns.js';
import { BASEHALF_BOARD_WORKER_FAILED, BASEHALF_BOARD_WORKER_LOADED, BASEHALF_BOARD_WORKER_READY, type BaseHalfBoardBuildReply, type BaseHalfBoardWorkerRequest } from '../../../src/vs/workbench/basehalf/boards/common/basehalfBoardWorkerProtocol.js';

interface IWorkerScope {
	onmessage: ((event: MessageEvent<BaseHalfBoardWorkerRequest>) => void) | null;
	postMessage(message: unknown, transfer?: Transferable[]): void;
	setTimeout(handler: () => void, milliseconds: number): number;
	clearTimeout(timer: number): void;
}

const scope = globalThis as unknown as IWorkerScope;
let builds: BaseHalfBoardBuilds | undefined;
let runs: BaseHalfBoardRuns | undefined;

// A slice of a run that is owed at once is started by a message the worker sends itself. A timer of no time waits four
// milliseconds once timers follow each other, a quarter of the time of a board that is behind. What the window said
// during the slice before was sent earlier than this message, and is heard first.
const soon = new MessageChannel();
const owed = new Map<number, () => void>();
/** The numbers of what is owed at once are below 0, apart from the numbers of timers. */
let nextOwed = -1;
soon.port1.onmessage = event => {
	const handler = owed.get(event.data as number);
	owed.delete(event.data as number);
	handler?.();
};

scope.onmessage = event => {
	const request = event.data;
	switch (request.type) {
		case 'basehalf.board.start':
			// The libraries are a bundle of their own, which this bundle must not take in: it is loaded by its address when the window says where it is.
			// eslint-disable-next-line no-restricted-syntax
			import(request.engineUrl)
				.then((module: { readonly boardEngine: IBaseHalfBoardEngine }) => {
					const engine = module.boardEngine;
					builds = new BaseHalfBoardBuilds(engine, () => performance.now());
					runs = new BaseHalfBoardRuns({
						now: () => performance.now(),
						setTimeout: (handler, milliseconds) => {
							if (milliseconds > 0) {
								return scope.setTimeout(handler, milliseconds);
							}
							const number = nextOwed--;
							owed.set(number, handler);
							soon.port2.postMessage(number);
							return number;
						},
						clearTimeout: timer => {
							if (timer < 0) {
								owed.delete(timer);
							} else {
								scope.clearTimeout(timer);
							}
						},
						post: reply => scope.postMessage(reply)
					}, name => engine.footprint(name), engine.chip);
					scope.postMessage({ type: BASEHALF_BOARD_WORKER_READY });
				}, error => scope.postMessage({ type: BASEHALF_BOARD_WORKER_FAILED, message: String(error?.message ?? error) }));
			return;
		case 'basehalf.board.build':
			try {
				const { reply, transfer } = builds!.build(request);
				scope.postMessage(reply, transfer);
			} catch (error) {
				// The engine failed in a way no file accounts for: what it kept of this text is not kept.
				builds?.forget(request.text, request.shared);
				const reply: BaseHalfBoardBuildReply = { type: 'basehalf.board.broke', id: request.id, message: String((error as Error)?.message ?? error) };
				scope.postMessage(reply);
			}
			return;
		case 'basehalf.board.run':
			runs?.start(request);
			return;
		case 'basehalf.board.run.press':
			runs?.press(request.id, request.part, request.down, request.held);
			return;
		case 'basehalf.board.run.stop':
			runs?.stop(request.id);
			return;
	}
};

scope.postMessage({ type: BASEHALF_BOARD_WORKER_LOADED });
