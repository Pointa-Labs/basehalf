/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { IBaseHalfBoardCheck, checkBaseHalfBoard } from './basehalfBoardCheck.js';
import { IBaseHalfBoardCopper, widenBaseHalfBoardCopper } from './basehalfBoardCopper.js';
import { BASEHALF_BOARD_ROUTING_TIME, IBaseHalfBoard, IBaseHalfBoardFootprint } from './basehalfBoardFormat.js';
import { IBaseHalfBoardLayout, layOutBaseHalfBoard } from './basehalfBoardLayout.js';

/**
 * The engine of boards (docs/specs/boards.md, "Building" and "The engine and
 * what ships"): what the libraries do for it, as plain functions over plain
 * data, and the build that lays a board out, has its copper drawn, and checks
 * what was drawn. The libraries are behind one module, the bundle built from
 * `extensions/basehalf/board-engine-src/`; nothing here names them.
 */
export interface IBaseHalfBoardEngine {
	/** The footprint of a name, or a sentence that says why the library has none of that name. */
	footprint(name: string): IBaseHalfBoardFootprint | string;
	/** Draws the copper for the nets of a board that is laid out. */
	route(layout: IBaseHalfBoardLayout, options: IBaseHalfBoardRouteOptions): IBaseHalfBoardRouting;
	/** What a factory takes for the copper, the holes, and the outline: each file with its name and its text. */
	fabricate(layout: IBaseHalfBoardLayout, copper: IBaseHalfBoardCopper): IBaseHalfBoardFile[];
}

export interface IBaseHalfBoardRouteOptions {
	/** How long the drawing may take, in milliseconds. */
	readonly time: number;
	/** The time now, in milliseconds from any start. */
	now(): number;
	/** Called as the drawing goes on, with the name of the stage it is in. */
	progress?(stage: string, elapsed: number): void;
}

export interface IBaseHalfBoardRouting {
	/** What was drawn: nothing of a board whose drawing did not finish. */
	readonly copper: IBaseHalfBoardCopper;
	/** Whether the drawing finished. */
	readonly finished: boolean;
	/** For a drawing that did not finish: why, as a sentence. */
	readonly reason: string | undefined;
}

export interface IBaseHalfBoardFile {
	readonly name: string;
	readonly text: string;
}

/** A board that was built. */
export interface IBaseHalfBoardBuild {
	readonly layout: IBaseHalfBoardLayout;
	/** The copper that was checked: what the engine drew, with every trace as wide as its net asks. */
	readonly copper: IBaseHalfBoardCopper;
	readonly routing: IBaseHalfBoardRouting;
	readonly check: IBaseHalfBoardCheck;
	/** How long the drawing of the copper took, in milliseconds. */
	readonly routingTime: number;
}

/** Lays a board out, has its copper drawn, and checks what was drawn. It changes nothing it is given. */
export function buildBaseHalfBoard(board: IBaseHalfBoard, engine: IBaseHalfBoardEngine, options: { readonly now: () => number; readonly time?: number; readonly progress?: (stage: string, elapsed: number) => void }): IBaseHalfBoardBuild {
	const layout = layOutBaseHalfBoard(board);
	const started = options.now();
	// A board without a net has no copper to draw.
	const routing: IBaseHalfBoardRouting = layout.nets.length === 0
		? { copper: { nets: [] }, finished: true, reason: undefined }
		: engine.route(layout, { time: options.time ?? BASEHALF_BOARD_ROUTING_TIME, now: options.now, progress: options.progress });
	const routingTime = options.now() - started;
	const widthOfNet = new Map(layout.nets.map(net => [net.name, net.width]));
	const copper = widenBaseHalfBoardCopper(routing.copper, net => widthOfNet.get(net));
	return { layout, copper, routing, check: checkBaseHalfBoard(layout, copper), routingTime };
}
