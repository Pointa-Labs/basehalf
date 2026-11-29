/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import type { IBaseHalfBoardCheck } from '../../../../platform/basehalfBoards/common/basehalfBoardCheck.js';
import type { BaseHalfBoardChipKind, BaseHalfBoardModel } from '../../../../platform/basehalfBoards/common/basehalfBoardCircuit.js';
import type { IBaseHalfBoardCopper } from '../../../../platform/basehalfBoards/common/basehalfBoardCopper.js';
import type { BaseHalfBoardSide, IBaseHalfBoardFileError, IBaseHalfBoardPart } from '../../../../platform/basehalfBoards/common/basehalfBoardFormat.js';
import type { IBaseHalfBoardLayout } from '../../../../platform/basehalfBoards/common/basehalfBoardLayout.js';
import type { IBaseHalfBoardRunnerFinding } from '../../../../platform/basehalfBoards/common/basehalfBoardRun.js';
import type { BaseHalfBoardNetlistFile } from '../../../../platform/basehalfBoards/common/basehalfBoardRunFiles.js';
import type { IBaseHalfWorldSharedFiles } from '../../../../platform/basehalfWorlds/common/basehalfWorldShared.js';

/**
 * What the window and its worker that builds boards say to each other
 * (docs/specs/boards.md, "The card": the picture is made in a worker that
 * holds the engine; docs/specs/board-running.md, "A run in the board view":
 * a board runs there too). The worker's bundle imports this module, so it
 * imports nothing but the types of the engine, which leave no code behind.
 */

/** The worker says this once, when its own code is loaded and it can hear the window. The window then sends the start. */
export const BASEHALF_BOARD_WORKER_LOADED = 'basehalf.board.loaded';
/** The worker says this once, when the engine's libraries are loaded. */
export const BASEHALF_BOARD_WORKER_READY = 'basehalf.board.ready';
/** The worker says this when it could not start, with `message`. */
export const BASEHALF_BOARD_WORKER_FAILED = 'basehalf.board.failed';

/** The first message to the worker: where the bundle of the engine's libraries is. */
export interface IBaseHalfBoardWorkerStart {
	readonly type: 'basehalf.board.start';
	readonly engineUrl: string;
}

export interface IBaseHalfBoardPictureRequest {
	readonly width: number;
	readonly height: number;
	/** The side the board is seen from. */
	readonly side: BaseHalfBoardSide;
	/** Whether the picture is drawn without the engine's ground and the strip of its scale: clear around the board and in its holes, as a card shows it. */
	readonly clear: boolean;
}

export interface IBaseHalfBoardBuildRequest {
	readonly type: 'basehalf.board.build';
	readonly id: number;
	/** The text of the board file. The same text gives the same copper, so the worker keeps what it built of a text. */
	readonly text: string;
	/**
	 * The files the board shares sizes with, as the window read them
	 * (docs/specs/worlds.md, "Sizes that files share"), or nothing for a
	 * board that names none. The board is read with them, and what the
	 * worker keeps of the text it keeps for their texts too.
	 */
	readonly shared: IBaseHalfWorldSharedFiles | undefined;
	/** Asks for a picture of the built board. */
	readonly picture: IBaseHalfBoardPictureRequest | undefined;
	/** Asks for the board as it was built: where everything lies, the copper, and what the check found. */
	readonly board: boolean;
}

/** Starts a run of a board (docs/specs/board-running.md, "A run in the board view"). The worker answers with `started` or with `ended`. */
export interface IBaseHalfBoardRunRequest {
	readonly type: 'basehalf.board.run';
	/** What tells this run from the others of the window. */
	readonly id: number;
	/** The text of the board file. */
	readonly text: string;
	/** The files it shares sizes with, as they were gathered, or nothing for a board that shares none. */
	readonly shared?: IBaseHalfWorldSharedFiles;
	/** The program of its microcontroller, as the bytes of its firmware file: left out for a board without a microcontroller. */
	readonly firmware?: Uint8Array;
	/**
	 * The netlist files its logic parts name, each by its path as the board
	 * file writes it: the text of the file, or for one that was not read
	 * why. The worker reads them, and says in words what cannot be run.
	 */
	readonly netlists?: Readonly<Record<string, BaseHalfBoardNetlistFile>>;
}

/** A button of a running board goes down, or is let go. */
export interface IBaseHalfBoardRunPressRequest {
	readonly type: 'basehalf.board.run.press';
	readonly id: number;
	readonly part: string;
	readonly down: boolean;
	/**
	 * For a button that is let go: how long it was held, in milliseconds. The
	 * button is down on the board for at least that long, also when the
	 * worker hears the press late and its release with it, as after it built
	 * a board.
	 */
	readonly held?: number;
}

/** Ends a run. The worker says nothing of it afterwards. */
export interface IBaseHalfBoardRunStopRequest {
	readonly type: 'basehalf.board.run.stop';
	readonly id: number;
}

export type BaseHalfBoardWorkerRequest = IBaseHalfBoardWorkerStart | IBaseHalfBoardBuildRequest | IBaseHalfBoardRunRequest | IBaseHalfBoardRunPressRequest | IBaseHalfBoardRunStopRequest;

/** What the view says of a part beside its place: what its file gives it. */
export interface IBaseHalfBoardPartData {
	readonly name: string;
	/** What is printed in the list of parts: `10uF`. */
	readonly value: string | undefined;
	/** The name of its footprint, or nothing for a footprint whose pads the file gives. */
	readonly footprint: string | undefined;
	/** What the part does in the circuit of a board that is run: left out for a part that is not in it. */
	readonly model?: BaseHalfBoardModel['is'];
	/** For a microcontroller whose model names one: the path of its firmware file, from the board file's folder. */
	readonly firmware?: string;
	/** For a logic part: the path of its netlist file, from the board file's folder. */
	readonly netlist?: string;
}

/** What the view says of a part of a board file. */
export function baseHalfBoardPartData(part: IBaseHalfBoardPart): IBaseHalfBoardPartData {
	return {
		name: part.name, value: part.value, footprint: part.footprintName,
		...(part.model ? { model: part.model.is } : {}),
		...(part.model?.is === 'chip' && part.model.firmware !== undefined ? { firmware: part.model.firmware } : {}),
		...(part.model?.is === 'logic' ? { netlist: part.model.netlist } : {})
	};
}

/** A board as the engine built it: what the board view draws and points in. */
export interface IBaseHalfBoardBuiltData {
	readonly layout: IBaseHalfBoardLayout;
	/** The copper that was checked. */
	readonly copper: IBaseHalfBoardCopper;
	readonly check: IBaseHalfBoardCheck;
	/** Each part of the file, in its order, which is the order of the layout's parts. */
	readonly parts: readonly IBaseHalfBoardPartData[];
}

export interface IBaseHalfBoardPictureData {
	readonly width: number;
	readonly height: number;
	/** Red, green, blue, and opacity for each point, row by row from the top. */
	readonly pixels: Uint8ClampedArray;
	/** The width and the height of what the picture frames, the board with its parts, in millimetres. */
	readonly frame: readonly [number, number];
}

export type BaseHalfBoardBuildReply =
	| {
		readonly type: 'basehalf.board.built';
		readonly id: number;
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
		 * Whether the answer is the file's, and so holds for every build of
		 * this text. It is not for a board whose copper was not drawn because
		 * the time ran out: another try may draw it, so nothing keeps it.
		 */
		readonly holds: boolean;
		readonly board: IBaseHalfBoardBuiltData | undefined;
		readonly picture: IBaseHalfBoardPictureData | undefined;
		/** How long the worker took, in milliseconds: nearly nothing for a text it had built before. */
		readonly took: number;
	}
	| {
		/** The engine itself failed, which no file should bring about. */
		readonly type: 'basehalf.board.broke';
		readonly id: number;
		readonly message: string;
	};

export function isBaseHalfBoardBuildReply(value: unknown): value is BaseHalfBoardBuildReply {
	const type = (value as { readonly type?: unknown } | undefined)?.type;
	return type === 'basehalf.board.built' || type === 'basehalf.board.broke';
}

/** What a serial line of a running board sent since the window was last told. */
export interface IBaseHalfBoardRunSerialData {
	/** The pin it leaves on: `U1.PD1`. */
	readonly pin: string;
	readonly baud: number;
	readonly text: string;
}

/**
 * A logic part of a running board with outputs that are not known: before
 * its reset every design is so, and it is no finding.
 */
export interface IBaseHalfBoardRunUnknownData {
	readonly part: string;
	/** How many of its outputs have not been known for longer than the view waits before it says so. */
	readonly outputs: number;
	/** Why, as far as the logic knows, in the sentence the report's finding ends with. */
	readonly why: string;
}

export type BaseHalfBoardRunReply =
	| {
		/** The run has begun: the board's time is 0. */
		readonly type: 'basehalf.board.run.started';
		readonly id: number;
		/** The microcontroller: left out for a board that runs logic alone. */
		readonly chip?: { readonly part: string; readonly is: BaseHalfBoardChipKind; readonly clock: number };
		/** Whether the microcontroller has its supply. One that has none does not run, and the findings say which pin lacks its level. A board without one runs. */
		readonly powered: boolean;
		/** What is found before the board runs. */
		readonly findings: readonly IBaseHalfBoardRunnerFinding[];
	}
	| {
		/** What changed since the window was last told, at most a few dozen times a second. */
		readonly type: 'basehalf.board.run.frame';
		readonly id: number;
		/** The board's time, in seconds. */
		readonly time: number;
		/** How far the board's time is behind the real time since the run began, in seconds. */
		readonly behind: number;
		/** The lights whose strength changed, each with the share of the board's time it was on since the frame before: from 0 to 1. */
		readonly lights: Readonly<Record<string, number>>;
		/** What the serial lines sent since the frame before. */
		readonly serial: readonly IBaseHalfBoardRunSerialData[];
		/** What was found since the frame before. */
		readonly findings: readonly IBaseHalfBoardRunnerFinding[];
		/**
		 * The logic parts with outputs that are not known, all of them in the
		 * order of the file, when they differ from what the window was told
		 * last: left out while nothing of it changed, and empty when every
		 * output is known again.
		 */
		readonly unknown?: readonly IBaseHalfBoardRunUnknownData[];
	}
	| {
		/** The run could not begin, or ended by itself: the engine failed. The worker holds nothing of it any more. */
		readonly type: 'basehalf.board.run.ended';
		readonly id: number;
		readonly message: string;
	};

export type BaseHalfBoardRunStarted = Extract<BaseHalfBoardRunReply, { readonly type: 'basehalf.board.run.started' }>;
export type BaseHalfBoardRunFrame = Extract<BaseHalfBoardRunReply, { readonly type: 'basehalf.board.run.frame' }>;

export function isBaseHalfBoardRunReply(value: unknown): value is BaseHalfBoardRunReply {
	const type = (value as { readonly type?: unknown } | undefined)?.type;
	return type === 'basehalf.board.run.started' || type === 'basehalf.board.run.frame' || type === 'basehalf.board.run.ended';
}
