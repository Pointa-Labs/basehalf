/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import type { IBaseHalfBoardCheck } from '../../../../platform/basehalfBoards/common/basehalfBoardCheck.js';
import type { BaseHalfBoardChipKind, BaseHalfBoardLevel, BaseHalfBoardModel } from '../../../../platform/basehalfBoards/common/basehalfBoardCircuit.js';
import type { IBaseHalfBoardCopper } from '../../../../platform/basehalfBoards/common/basehalfBoardCopper.js';
import type { IBaseHalfBoardRunDisplayData } from '../../../../platform/basehalfBoards/common/basehalfBoardDisplay.js';
import type { BaseHalfBoardSide, IBaseHalfBoardFileError, IBaseHalfBoardPart } from '../../../../platform/basehalfBoards/common/basehalfBoardFormat.js';
import type { IBaseHalfBoardLayout } from '../../../../platform/basehalfBoards/common/basehalfBoardLayout.js';
import type { IBaseHalfBoardRunnerFinding } from '../../../../platform/basehalfBoards/common/basehalfBoardRun.js';
import type { IBaseHalfBoardSchematic } from '../../../../platform/basehalfBoards/common/basehalfBoardSchematic.js';
import type { BaseHalfBoardNetlistFile } from '../../../../platform/basehalfBoards/common/basehalfBoardRunFiles.js';
import type { IBaseHalfBoardStreamLine } from '../../../../platform/basehalfBoards/common/basehalfBoardSerialHost.js';
import type { IBaseHalfWorldSharedFiles } from '../../../../platform/basehalfWorlds/common/basehalfWorldShared.js';
import type { IBaseHalfWorldRunFiles, IBaseHalfWorldRunFrameData, IBaseHalfWorldRunStartedData } from '../../worlds/common/basehalfWorldRunData.js';

/**
 * What the window and its worker that builds boards say to each other
 * (docs/specs/boards.md, "The card": the picture is made in a worker that
 * holds the engine; docs/specs/board-running.md, "A run in the board view":
 * a board runs there too; docs/specs/world-running.md, "A run in the world
 * view": and a world). The worker's bundle imports this module, so it
 * imports nothing but the types of the engine and of a world's run, which
 * leave no code behind.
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
	/** Where the bundle of the physics of a running world is, which the worker loads for the first world it runs (D193). */
	readonly physicsUrl: string;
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
	/**
	 * Asks for the board's schematic (docs/specs/schematic.md): the worker
	 * lays it out when it has read the board and says so at once, before it
	 * draws the copper, with a `basehalf.board.schematic` of this build's
	 * number.
	 */
	readonly schematic?: boolean;
}

/**
 * The schematic of a build, which the worker says before the build's own
 * answer: laid out, or why it could not be. A file with an error has none,
 * and its build says its errors.
 */
export interface IBaseHalfBoardSchematicReply {
	readonly type: 'basehalf.board.schematic';
	readonly id: number;
	readonly schematic: IBaseHalfBoardSchematic | undefined;
	/** The words of a layout that failed, which no file should bring about. */
	readonly failure?: string;
	/** How long the layout took in the worker, in milliseconds: nothing for a schematic it had laid out before. */
	readonly took: number;
}

export function isBaseHalfBoardSchematicReply(value: unknown): value is IBaseHalfBoardSchematicReply {
	return (value as { readonly type?: unknown } | undefined)?.type === 'basehalf.board.schematic';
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
	/** The file its microcontroller's EEPROM is written from, by its path as the model writes it, which the worker reads (D212). */
	readonly eeprom?: { readonly name: string; readonly content: Uint8Array };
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

/** Starts a run of a world (docs/specs/world-running.md, "A run in the world view"). The worker answers with `started` or with `ended`. */
export interface IBaseHalfBoardWorldRunRequest {
	readonly type: 'basehalf.board.world.run';
	/** What tells this run from the others of the window, the runs of boards among them. */
	readonly id: number;
	readonly files: IBaseHalfWorldRunFiles;
}

/** A control of a running world goes down, or is let go, by its object; `held` is as a board's button's. */
export interface IBaseHalfBoardWorldPressRequest {
	readonly type: 'basehalf.board.world.press';
	readonly id: number;
	readonly object: string;
	readonly down: boolean;
	readonly held?: number;
}

/** Text for the serial input of a board of a running world, at the port whose receiving pin `pin` names by the chip's own name, or at its first. */
export interface IBaseHalfBoardWorldSendRequest {
	readonly type: 'basehalf.board.world.send';
	readonly id: number;
	readonly board: string;
	readonly text: string;
	readonly pin?: string;
}

/**
 * Lines for a serial port of a board of a running world, sent a line at a
 * time, each after the board answers the one before with a line that begins
 * with `after` (docs/specs/world-running.md, "A file sent to a port", D190):
 * at the port whose receiving pin `pin` names by the chip's own name, or at
 * its first. `file` is the name of the file they are of.
 */
export interface IBaseHalfBoardWorldStreamRequest {
	readonly type: 'basehalf.board.world.stream';
	readonly id: number;
	readonly board: string;
	readonly pin?: string;
	readonly lines: readonly IBaseHalfBoardStreamLine[];
	readonly after: string;
	readonly file: string;
}

/** No more of the lines that go to a port of a board of a running world is sent. */
export interface IBaseHalfBoardWorldUnstreamRequest {
	readonly type: 'basehalf.board.world.unstream';
	readonly id: number;
	readonly board: string;
	readonly pin?: string;
}

/** Joints of a running world that no drive moves, set by a hand, by name. */
export interface IBaseHalfBoardWorldSetRequest {
	readonly type: 'basehalf.board.world.set';
	readonly id: number;
	readonly values: Readonly<Record<string, number>>;
}

/**
 * A person's hand has an object of a running world at a point of it and
 * pulls that point toward a place, or, with no object, lets go (D217): the
 * point as the world stood at the run's start, the place as it is now, in the
 * world's millimetres.
 */
export interface IBaseHalfBoardWorldPullRequest {
	readonly type: 'basehalf.board.world.pull';
	readonly id: number;
	readonly pull?: { readonly object: string; readonly point: readonly [number, number, number]; readonly to: readonly [number, number, number] };
}

/** Ends a run of a world. The worker says nothing of it afterwards. */
export interface IBaseHalfBoardWorldStopRequest {
	readonly type: 'basehalf.board.world.stop';
	readonly id: number;
}

export type BaseHalfBoardWorldRequest = IBaseHalfBoardWorldRunRequest | IBaseHalfBoardWorldPressRequest | IBaseHalfBoardWorldSendRequest | IBaseHalfBoardWorldStreamRequest | IBaseHalfBoardWorldUnstreamRequest | IBaseHalfBoardWorldSetRequest | IBaseHalfBoardWorldPullRequest | IBaseHalfBoardWorldStopRequest;

export type BaseHalfBoardWorkerRequest = IBaseHalfBoardWorkerStart | IBaseHalfBoardBuildRequest | IBaseHalfBoardRunRequest | IBaseHalfBoardRunPressRequest | IBaseHalfBoardRunStopRequest | BaseHalfBoardWorldRequest;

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
	/** For a microcontroller whose model names one: the path of the file its EEPROM is written from (D212). */
	readonly eeprom?: string;
	/** For a logic part: the path of its netlist file, from the board file's folder. */
	readonly netlist?: string;
}

/** What the view says of a part of a board file. */
export function baseHalfBoardPartData(part: IBaseHalfBoardPart): IBaseHalfBoardPartData {
	return {
		name: part.name, value: part.value, footprint: part.footprintName,
		...(part.model ? { model: part.model.is } : {}),
		...(part.model?.is === 'chip' && part.model.firmware !== undefined ? { firmware: part.model.firmware } : {}),
		...(part.model?.is === 'chip' && part.model.eeprom !== undefined ? { eeprom: part.model.eeprom } : {}),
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
 * The state of a net of a running board as the schematic draws it
 * (docs/specs/schematic.md, "A run in the schematic"): its level, and its
 * voltage where the run works its currents out and the net has one, to three
 * figures. A net that rose twice or more since the frame before switches
 * faster than the eye follows: it has its share of the time high instead, to
 * a hundredth, taken over the last few frames, so that it stands still.
 */
export interface IBaseHalfBoardRunNetData {
	readonly level?: BaseHalfBoardLevel;
	readonly volts?: number;
	readonly high?: number;
}

/**
 * What a part of a running board does, as the schematic draws it: the
 * current it carried on average since the frame before, as a meter reads
 * it, to three figures, where the run works its currents out; a motor's
 * speed in turns a minute, forward above 0; a servo's angle in degrees.
 */
export interface IBaseHalfBoardRunPartData {
	readonly amps?: number;
	readonly rpm?: number;
	readonly angle?: number;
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
		/**
		 * Whether the microcontroller could have its supply. One that nothing of
		 * the board could give power does not run, and the findings say which
		 * pin lacks its level. One that has no power at the start but could, as
		 * behind a key, runs, and its chip starts when its power comes (D187). A
		 * board without one runs.
		 */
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
		/** The nets whose state changed since the frame before, by their names: all of them in the first frame, and left out while none changed. */
		readonly nets?: Readonly<Record<string, IBaseHalfBoardRunNetData>>;
		/** The parts whose current, speed, or angle changed since the frame before, by their names: all that have one in the first frame. */
		readonly parts?: Readonly<Record<string, IBaseHalfBoardRunPartData>>;
		/** The displays whose panel changed since the frame before, by their parts' names, each with the pages that changed (D207). */
		readonly displays?: Readonly<Record<string, IBaseHalfBoardRunDisplayData>>;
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

/** What the worker says of a run of a world. */
export type BaseHalfBoardWorldRunReply =
	| ({ readonly type: 'basehalf.board.world.started'; readonly id: number } & IBaseHalfWorldRunStartedData)
	| ({ readonly type: 'basehalf.board.world.frame'; readonly id: number } & IBaseHalfWorldRunFrameData)
	| {
		/** The run could not begin, or ended by itself: the engine failed. The worker holds nothing of it any more. */
		readonly type: 'basehalf.board.world.ended';
		readonly id: number;
		readonly message: string;
	};

export function isBaseHalfBoardWorldRunReply(value: unknown): value is BaseHalfBoardWorldRunReply {
	const type = (value as { readonly type?: unknown } | undefined)?.type;
	return type === 'basehalf.board.world.started' || type === 'basehalf.board.world.frame' || type === 'basehalf.board.world.ended';
}
