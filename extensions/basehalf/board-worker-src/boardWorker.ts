/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The worker of the window that builds boards (Boards, "The card" and "The
// board view"). It loads the bundle of the engine's libraries when the window
// starts it, reads, lays out, routes, and checks a board in this thread, so
// that drawing the copper never holds up the window, and draws the picture of
// a card. The same text gives the same copper, so it keeps what it built of
// the texts it was given last, each with the texts of the files it shares
// sizes with (Worlds, "Sizes that files share").

import { type IBaseHalfBoardBuild, type IBaseHalfBoardEngine, buildBaseHalfBoard } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardEngine.js';
import type { IBaseHalfBoardFileError } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardFormat.js';
import { drawBaseHalfBoardPicture } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardPicture.js';
import { readBaseHalfBoard } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardReader.js';
import { baseHalfBoardReport } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardReport.js';
import type { IBaseHalfWorldSharedFiles } from '../../../src/vs/platform/basehalfWorlds/common/basehalfWorldShared.js';
import { baseHalfBoardFrame } from '../../../src/vs/workbench/basehalf/boards/common/basehalfBoardLook.js';
import { baseHalfWorldTextKey } from '../../../src/vs/workbench/basehalf/worlds/common/basehalfWorldTextKey.js';
import { BASEHALF_BOARD_WORKER_FAILED, BASEHALF_BOARD_WORKER_LOADED, BASEHALF_BOARD_WORKER_READY, type BaseHalfBoardBuildReply, type BaseHalfBoardWorkerRequest, type IBaseHalfBoardBuildRequest, type IBaseHalfBoardPartData, type IBaseHalfBoardPictureData } from '../../../src/vs/workbench/basehalf/boards/common/basehalfBoardWorkerProtocol.js';

interface IWorkerScope {
	onmessage: ((event: MessageEvent<BaseHalfBoardWorkerRequest>) => void) | null;
	postMessage(message: unknown, transfer?: Transferable[]): void;
}

/** What was made of one text: the errors of its file, or the board as it was built. */
type Made =
	| { readonly errors: readonly IBaseHalfBoardFileError[]; readonly build?: undefined }
	| { readonly errors?: undefined; readonly build: IBaseHalfBoardBuild; readonly parts: readonly IBaseHalfBoardPartData[]; readonly ok: boolean; readonly routing: string | undefined };

/** The texts whose boards are kept, each with the texts of the files it shares sizes with. The one built longest ago goes first. */
const BOARDS_KEPT = 6;

const scope = globalThis as unknown as IWorkerScope;
let engine: IBaseHalfBoardEngine | undefined;
const made = new Map<string, Made>();

function make(text: string, shared: IBaseHalfWorldSharedFiles | undefined): Made {
	const loaded = engine!;
	const reading = readBaseHalfBoard(text, name => loaded.footprint(name), shared);
	if (!reading.board) {
		return { errors: reading.errors };
	}
	const build = buildBaseHalfBoard(reading.board, loaded, { now: () => performance.now() });
	const report = baseHalfBoardReport(build);
	return {
		build,
		parts: reading.board.parts.map(part => ({ name: part.name, value: part.value, footprint: part.footprintName })),
		ok: report.ok,
		routing: report.routing
	};
}

function build(request: IBaseHalfBoardBuildRequest): { reply: BaseHalfBoardBuildReply; transfer: Transferable[] } {
	const started = performance.now();
	// A board that shares sizes is another board when a shared size changed, though its own text is the same.
	const kept = baseHalfWorldTextKey(request.text, request.shared);
	let board = made.get(kept);
	// Taking it out and putting it back makes it the newest.
	made.delete(kept);
	board ??= make(request.text, request.shared);
	made.set(kept, board);
	for (const text of made.keys()) {
		if (made.size <= BOARDS_KEPT) {
			break;
		}
		made.delete(text);
	}
	if (!board.build) {
		return { reply: { type: 'basehalf.board.built', id: request.id, errors: board.errors, ok: false, unconnected: 0, findings: 0, routing: undefined, board: undefined, picture: undefined, took: performance.now() - started }, transfer: [] };
	}
	const { layout, copper, check } = board.build;
	const transfer: Transferable[] = [];
	let picture: IBaseHalfBoardPictureData | undefined;
	if (request.picture) {
		// A board that is not right is pictured all the same.
		const drawn = drawBaseHalfBoardPicture(layout, copper, { width: request.picture.width, height: request.picture.height, side: request.picture.side, ground: !request.picture.clear });
		const frame = baseHalfBoardFrame(layout);
		picture = { width: drawn.width, height: drawn.height, pixels: drawn.pixels, frame: frame ? [frame.max[0] - frame.min[0], frame.max[1] - frame.min[1]] : [0, 0] };
		transfer.push(drawn.pixels.buffer);
	}
	const unconnected = check.nets.filter(net => !net.connected).length;
	return {
		reply: {
			type: 'basehalf.board.built', id: request.id, errors: undefined, ok: board.ok,
			unconnected,
			// A net that is not connected has a finding that says so: it is counted once, as a net.
			findings: check.findings.filter(finding => finding.kind !== 'connected').length,
			routing: board.routing,
			board: request.board ? { layout, copper, check, parts: board.parts } : undefined,
			picture, took: performance.now() - started
		},
		transfer
	};
}

scope.onmessage = event => {
	const request = event.data;
	switch (request.type) {
		case 'basehalf.board.start':
			// The libraries are a bundle of their own, which this bundle must not take in: it is loaded by its address when the window says where it is.
			// eslint-disable-next-line no-restricted-syntax
			import(request.engineUrl)
				.then((module: { readonly boardEngine: IBaseHalfBoardEngine }) => {
					engine = module.boardEngine;
					scope.postMessage({ type: BASEHALF_BOARD_WORKER_READY });
				}, error => scope.postMessage({ type: BASEHALF_BOARD_WORKER_FAILED, message: String(error?.message ?? error) }));
			return;
		case 'basehalf.board.build':
			try {
				const { reply, transfer } = build(request);
				scope.postMessage(reply, transfer);
			} catch (error) {
				// The engine failed in a way no file accounts for: what it kept of this text is not kept.
				made.delete(baseHalfWorldTextKey(request.text, request.shared));
				const reply: BaseHalfBoardBuildReply = { type: 'basehalf.board.broke', id: request.id, message: String((error as Error)?.message ?? error) };
				scope.postMessage(reply);
			}
			return;
	}
};

scope.postMessage({ type: BASEHALF_BOARD_WORKER_LOADED });
