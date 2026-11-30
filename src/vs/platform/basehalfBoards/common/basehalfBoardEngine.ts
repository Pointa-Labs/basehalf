/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { IBaseHalfBoardCheck, checkBaseHalfBoard } from './basehalfBoardCheck.js';
import { IBaseHalfBoardCopper, IBaseHalfBoardRouteObstacle } from './basehalfBoardCopper.js';
import { IBaseHalfBoardFanout, baseHalfBoardCarriers, baseHalfBoardFanoutObstacles, layBaseHalfBoardFanout, layBaseHalfBoardFanoutAfterPours, withBaseHalfBoardFanout } from './basehalfBoardFanout.js';
import { BASEHALF_BOARD_ROUTING_TIME, IBaseHalfBoard, IBaseHalfBoardFootprint } from './basehalfBoardFormat.js';
import { IBaseHalfBoardLayout, layOutBaseHalfBoard } from './basehalfBoardLayout.js';
import { IBaseHalfBoardPolygonOperations } from './basehalfBoardPolygons.js';
import { pourBaseHalfBoard } from './basehalfBoardPours.js';
import { IBaseHalfBoardNote, baseHalfBoardNotes } from './basehalfBoardPrintedLines.js';
import { IBaseHalfBoardRefusedRoute } from './basehalfBoardRefusals.js';
import { IBaseHalfBoardUnrouted, baseHalfBoardUnroutedFindings, routeBaseHalfBoard } from './basehalfBoardRouting.js';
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
	/**
	 * Copper that lies on the board before routing, beyond the pads, which
	 * the router keeps clear of as of a pad: the fanout of a carried net
	 * (Boards, "A net carried by its pour", D177), and the copper of the
	 * nets drawn in the turns before (Boards, "Drawing the copper", D188).
	 * Nothing for a board without either.
	 */
	readonly obstacles?: readonly IBaseHalfBoardRouteObstacle[];
	/** How much farther than the rules the router keeps from some of what is on the board: what a net broke a rule at in its turn before (D188). */
	readonly farther?: IBaseHalfBoardRouteFarther;
}

/**
 * The distances the router keeps beyond the rules from what a net came too
 * near when it was drawn before, in millimetres (Boards, "Drawing the
 * copper", D188): a pad and a hole without copper by their places in the
 * layout, the board's edge, and the holes of two vias.
 */
export interface IBaseHalfBoardRouteFarther {
	readonly pads?: Readonly<Record<number, number>>;
	readonly holes?: Readonly<Record<number, number>>;
	readonly edge?: number;
	readonly holeGap?: number;
}

/**
 * One way the router drew: it joins two pads of its net, and is made of
 * some of the net's traces and vias in the copper (Boards, "Drawing the
 * copper", D188).
 */
export interface IBaseHalfBoardRoutePath {
	readonly net: string;
	/** The pads it joins, by their places in the layout's `pads`: two, or none where the router did not say. */
	readonly pads: readonly number[];
	/** Its traces and its vias, by their places in its net's `traces` and `vias` in the copper. */
	readonly traces: readonly number[];
	readonly vias: readonly number[];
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
	/** The nets the router found no path for, which were left out of the copper: there only where there are some. */
	readonly left?: readonly string[];
	/**
	 * The routes the router refused when it stopped, before it routed or
	 * while it routed, each with its net and its two pads (D191): there only
	 * for a drawing that stopped so, which has no copper. The engine leaves
	 * out what was refused and asks again.
	 */
	readonly refused?: readonly IBaseHalfBoardRefusedRoute[];
	/** How many more routes the router refused and did not name. */
	readonly more?: number;
	/** The router's ways, of a drawing by the module: there only where the router drew some. */
	readonly paths?: readonly IBaseHalfBoardRoutePath[];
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
	/** The drawing of the copper: what was drawn, held to the rules, without the pours. */
	readonly routing: IBaseHalfBoardRouting;
	/** What the check found, with the findings of the nets that could not be routed (`routed`) before its own. */
	readonly check: IBaseHalfBoardCheck;
	/** The nets that were not drawn, or not all of them (Boards, "Drawing the copper", D188): there only where there are some. */
	readonly unrouted?: readonly IBaseHalfBoardUnrouted[];
	/** How long the drawing of the copper took, in milliseconds. */
	readonly routingTime: number;
	/** How long the pours took, in milliseconds: there only for a board with pours. */
	readonly pourTime?: number;
	/**
	 * The fanout of each pad of a carried net that needed one, with its via
	 * and trace or with none where no place kept the rules (Boards, "A net
	 * carried by its pour"): there only for a board with a carried net. Its
	 * copper is in `copper`, of its net.
	 */
	readonly fanout?: readonly IBaseHalfBoardFanout[];
	/** How long the search of the fanout took, before routing and after the pours, in milliseconds: there only for a board with a carried net. The pours made again after it are in `pourTime`. */
	readonly fanoutTime?: number;
	/** What the report says of the board that is no finding (Boards, "A light's mark"): there only where there is some. */
	readonly notes?: readonly IBaseHalfBoardNote[];
}

/** Lays a board out, has its copper drawn and its pours poured, and checks what was drawn. It changes nothing it is given. */
export function buildBaseHalfBoard(board: IBaseHalfBoard, engine: IBaseHalfBoardEngine, options: { readonly now: () => number; readonly time?: number; readonly progress?: (stage: string, elapsed: number) => void }): IBaseHalfBoardBuild {
	const layout = layOutBaseHalfBoard(board);
	// A light whose printed mark is beside its anode is said, and is no finding (Boards, "A light's mark").
	const notes = baseHalfBoardNotes(board);
	const noted = notes.length > 0 ? { notes } : {};
	// A net that a pour carries is not routed; its pads off the pour's side get their vias first, which the router keeps clear of (D177).
	const carriers = baseHalfBoardCarriers(layout);
	const fanoutStarted = options.now();
	let fanout = carriers.length > 0 ? layBaseHalfBoardFanout(layout) : [];
	let fanoutTime = options.now() - fanoutStarted;
	const carried = new Set(carriers.map(carrier => carrier.net));
	const nets = carried.size > 0 ? layout.nets.filter(net => !carried.has(net.name)) : layout.nets;
	const started = options.now();
	// The nets are drawn by their widths, and what the router gives is held to the rules before it is drawn (Boards, "Drawing
	// the copper", D188). A board without a net to route has no copper to draw.
	const drawing = routeBaseHalfBoard(layout, nets, engine, {
		time: options.time ?? BASEHALF_BOARD_ROUTING_TIME, now: options.now, started, progress: options.progress,
		...(fanout.length > 0 ? { laid: baseHalfBoardFanoutObstacles(fanout) } : {})
	});
	const routing = drawing.routing;
	const routingTime = options.now() - started;
	const unrouted = drawing.unrouted.length > 0 ? { unrouted: drawing.unrouted } : {};
	// The copper is as wide as its nets ask.
	const widened = routing.copper;
	// The findings of the nets that could not be routed go before the check's own, each for a net the check finds not connected.
	const checked = (copper: IBaseHalfBoardCopper): IBaseHalfBoardCheck => {
		const check = checkBaseHalfBoard(layout, copper);
		const findings = baseHalfBoardUnroutedFindings(layout, drawing.unrouted, check);
		return findings.length > 0 ? { ...check, findings: [...findings, ...check.findings] } : check;
	};
	// A board with a carried net has a pour.
	if (!layout.pours) {
		return { layout, copper: widened, routing, check: checked(widened), routingTime, ...unrouted, ...noted };
	}
	// The pours are made from the routed copper, as wide as its nets ask, and from the fanout (Boards, "Pours").
	const poured = options.now();
	let routed = carriers.length > 0 ? withBaseHalfBoardFanout(widened, layout, fanout) : widened;
	let copper: IBaseHalfBoardCopper = { ...routed, pours: pourBaseHalfBoard(layout, routed, engine.polygons) };
	let pourTime = options.now() - poured;
	if (carriers.length === 0) {
		return { layout, copper, routing, check: checked(copper), routingTime, pourTime, ...unrouted, ...noted };
	}
	// A pad of a carried net that the pour joins neither by its copper nor through its via gets a via now, in the pour, and
	// where the fanout changed the pours are made again.
	const afterStarted = options.now();
	const after = layBaseHalfBoardFanoutAfterPours(layout, copper, fanout);
	fanoutTime += options.now() - afterStarted;
	if (after) {
		fanout = after.fanout;
	}
	if (after && after.changed > 0) {
		routed = withBaseHalfBoardFanout(widened, layout, fanout);
		const again = options.now();
		copper = { ...routed, pours: pourBaseHalfBoard(layout, routed, engine.polygons) };
		pourTime += options.now() - again;
	}
	return { layout, copper, routing, check: checked(copper), routingTime, pourTime, fanout, fanoutTime, ...unrouted, ...noted };
}
