/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { IDisposable } from '../../../../base/common/lifecycle.js';
import { createDecorator } from '../../../../platform/instantiation/common/instantiation.js';
import type { IBaseHalfBoardStreamLine } from '../../../../platform/basehalfBoards/common/basehalfBoardSerialHost.js';
import { IBaseHalfWorldRunFiles, IBaseHalfWorldRunFrameData, IBaseHalfWorldRunStartedData } from './basehalfWorldRunData.js';

export const IBaseHalfWorldRunService = createDecorator<IBaseHalfWorldRunService>('baseHalfWorldRunService');

/** What a run of a world tells the view that started it (docs/specs/world-running.md, "A run in the world view"). */
export interface IBaseHalfWorldRunEvents {
	/** The run has begun: the world's time is 0. */
	started(run: IBaseHalfWorldRunStartedData): void;
	/** What changed since the frame before. */
	frame(frame: IBaseHalfWorldRunFrameData): void;
	/** The run could not begin, or ended by itself: the engine failed, or its worker ended. Nothing more is said of it. */
	ended(message: string): void;
}

/** A run of a world in the worker. Disposing it ends the run, and nothing is said of it afterwards. */
export interface IBaseHalfWorldRun extends IDisposable {
	/** A control goes down, or is let go, by its object. Its board has the button down for as long as it was held here. */
	press(object: string, down: boolean): void;
	/** Sends text to the serial input of a board, by its object, at the port whose receiving pin `pin` names by the chip's own name, or at its first. */
	send(board: string, text: string, pin?: string): void;
	/** Sends lines of a file to a port of a board a line at a time, each after the board answers the one before with a line that begins with `after` (D190). */
	stream(board: string, pin: string | undefined, lines: readonly IBaseHalfBoardStreamLine[], after: string, file: string): void;
	/** No more of the lines that go to a port of a board is sent. */
	stopStream(board: string, pin?: string): void;
	/** Sets joints that no drive moves, as a hand turns a knob. */
	set(values: ReadonlyMap<string, number>): void;
	/**
	 * A person's hand has an object at a point of it and pulls that point
	 * toward a place, or, with nothing, lets go (D217): the point as the world
	 * stood when the run began, the place as it is now, in the world's
	 * millimetres.
	 */
	pull(pull: { readonly object: string; readonly point: readonly [number, number, number]; readonly to: readonly [number, number, number] } | undefined): void;
}

/**
 * Runs worlds in the window (docs/specs/world-running.md, "A run in the world
 * view"): in the worker that builds and runs boards, in step with real time,
 * with the runner the command uses. Its implementation is the worker of
 * boards', which comes after the world view in the order of the folders.
 */
export interface IBaseHalfWorldRunService {
	readonly _serviceBrand: undefined;
	/**
	 * Runs a world until what it answers is disposed. A run ends by itself when
	 * it cannot begin with these files, when the engine fails, or when the
	 * worker ends, and says so.
	 */
	run(files: IBaseHalfWorldRunFiles, events: IBaseHalfWorldRunEvents): IBaseHalfWorldRun;
}
