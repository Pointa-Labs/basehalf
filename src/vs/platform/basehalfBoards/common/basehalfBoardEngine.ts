/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { IBaseHalfBoardCheck, checkBaseHalfBoard } from './basehalfBoardCheck.js';
import { IBaseHalfBoardCopper, widenBaseHalfBoardCopper } from './basehalfBoardCopper.js';
import { BASEHALF_BOARD_ROUTING_TIME, IBaseHalfBoard, IBaseHalfBoardFootprint } from './basehalfBoardFormat.js';
import { IBaseHalfBoardLayout, layOutBaseHalfBoard } from './basehalfBoardLayout.js';
import { IBaseHalfBoardPolygonOperations } from './basehalfBoardPolygons.js';
import { pourBaseHalfBoard } from './basehalfBoardPours.js';
import { IBaseHalfBoardNote, baseHalfBoardNotes } from './basehalfBoardPrintedLines.js';
import { BaseHalfBoardChipMaker } from './basehalfBoardRun.js';

/**
 * The engine of boards (docs/specs/boards.md, "Building" and "The engine and
 * what ships"): what the libraries do for it, as plain functions over plain
 * data, and the build that lays a board out, has its copper drawn, and checks
 * what was drawn. The libraries are behind one module, the bundle built from
 * `extensions/basehalf/board-engine-src/`; nothing here names them.
 */
export interface IBaseHalfBoardEngine {
	/** The footprint of a name, or a sentence that says why the library has none of that name or why the name is not read whole. */
	footprint(name: string): IBaseHalfBoardFootprint | string;
	/** The same, with what the library made of the name. */
	namedFootprint(name: string): IBaseHalfBoardNamedFootprint | string;
	/** What the library reads: its families, each with a name of it that is read. */
	footprints(): IBaseHalfBoardFootprintList;
	/** Makes the microcontroller of a board that is run, with its firmware loaded (docs/specs/board-running.md). */
	chip: BaseHalfBoardChipMaker;
	/** Draws the copper for the nets of a board that is laid out. */
	route(layout: IBaseHalfBoardLayout, options: IBaseHalfBoardRouteOptions): IBaseHalfBoardRouting;
	/** What a factory takes for the copper, the holes, and the outline: each file with its name and its text. */
	fabricate(layout: IBaseHalfBoardLayout, copper: IBaseHalfBoardCopper): IBaseHalfBoardFile[];
	/** The unions, differences, and intersections of polygons that the pours of a board are made with. */
	readonly polygons: IBaseHalfBoardPolygonOperations;
}

/** The footprint of a name with what the library made of the name (Boards, "The command for agents", `footprint`). */
export interface IBaseHalfBoardNamedFootprint {
	readonly footprint: IBaseHalfBoardFootprint;
	/** The name as the library was given it: with the sizes BaseHalf gives a plain name put after its first piece. */
	readonly read: string;
	/** For a plain name BaseHalf gives sizes of its own: where they are from. */
	readonly standard: string | undefined;
	/** The count of pins, and the sizes a name of the family may change after `_`, each with the value this name has. */
	readonly sizes: Readonly<Record<string, number | string | boolean>>;
}

export interface IBaseHalfBoardFootprintFamily {
	readonly family: string;
	/** A name of the family that the engine reads, or nothing where the family alone and with a count is not read. */
	readonly example: string | undefined;
	/** The count of the example's pads. */
	readonly pads: number | undefined;
	/** The sizes a name of the family may change after `_`, each with the value the example has. */
	readonly pieces: Readonly<Record<string, number | boolean>>;
	/** Whether BaseHalf gives some plain name of the family sizes of its own. */
	readonly standard: boolean;
}

export interface IBaseHalfBoardFootprintList {
	/** The sizes of chips with two pads that are read by their number alone. */
	readonly chips: readonly string[];
	readonly families: readonly IBaseHalfBoardFootprintFamily[];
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
	/**
	 * Whether the drawing did not finish because its time ran out. That is
	 * no answer of the file's: another try, on a machine that is less busy,
	 * may finish. It is left out for a drawing that finished, and for one the
	 * router gave up for a reason that is the board's.
	 */
	readonly late?: boolean;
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
	/** How long the pours took, in milliseconds: there only for a board with pours. */
	readonly pourTime?: number;
	/** What the report says of the board that is no finding (Boards, "A light's mark"): there only where there is some. */
	readonly notes?: readonly IBaseHalfBoardNote[];
}

/** Lays a board out, has its copper drawn and its pours poured, and checks what was drawn. It changes nothing it is given. */
export function buildBaseHalfBoard(board: IBaseHalfBoard, engine: IBaseHalfBoardEngine, options: { readonly now: () => number; readonly time?: number; readonly progress?: (stage: string, elapsed: number) => void }): IBaseHalfBoardBuild {
	const layout = layOutBaseHalfBoard(board);
	// A light whose printed mark is beside its anode is said, and is no finding (Boards, "A light's mark").
	const notes = baseHalfBoardNotes(board);
	const noted = notes.length > 0 ? { notes } : {};
	const started = options.now();
	// A board without a net has no copper to draw.
	const routing: IBaseHalfBoardRouting = layout.nets.length === 0
		? { copper: { nets: [] }, finished: true, reason: undefined }
		: engine.route(layout, { time: options.time ?? BASEHALF_BOARD_ROUTING_TIME, now: options.now, progress: options.progress });
	const routingTime = options.now() - started;
	const widthOfNet = new Map(layout.nets.map(net => [net.name, net.width]));
	const routed = widenBaseHalfBoardCopper(routing.copper, net => widthOfNet.get(net));
	if (!layout.pours) {
		return { layout, copper: routed, routing, check: checkBaseHalfBoard(layout, routed), routingTime, ...noted };
	}
	// The pours are made from the routed copper, as wide as its nets ask (Boards, "Pours").
	const poured = options.now();
	const copper: IBaseHalfBoardCopper = { ...routed, pours: pourBaseHalfBoard(layout, routed, engine.polygons) };
	const pourTime = options.now() - poured;
	return { layout, copper, routing, check: checkBaseHalfBoard(layout, copper), routingTime, pourTime, ...noted };
}
