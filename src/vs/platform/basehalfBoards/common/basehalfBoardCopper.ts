/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardSide, BaseHalfBoardVec2 } from './basehalfBoardFormat.js';
import { IBaseHalfBoardShape, roundBaseHalfBoardNumber } from './basehalfBoardGeometry.js';
import { BaseHalfBoardRegion } from './basehalfBoardPolygons.js';

/**
 * The copper the engine drew for the nets of a board, as BaseHalf keeps it
 * (docs/specs/boards.md, "Terms"): traces and vias, by net. It is worked out
 * and never written into the board file.
 */

/** One trace: a line through its points on one side of the board, of one width. */
export interface IBaseHalfBoardTrace {
	readonly side: BaseHalfBoardSide;
	readonly width: number;
	readonly points: readonly BaseHalfBoardVec2[];
}

/** One via: a hole with a pad on both sides, which joins the two. */
export interface IBaseHalfBoardVia {
	readonly at: BaseHalfBoardVec2;
	/** The diameter of the pad. */
	readonly pad: number;
	/** The diameter of the hole. */
	readonly drill: number;
}

export interface IBaseHalfBoardNetCopper {
	/** The net the copper was drawn for. */
	readonly net: string;
	readonly traces: readonly IBaseHalfBoardTrace[];
	readonly vias: readonly IBaseHalfBoardVia[];
}

/** The copper of a pour on one side (Boards, "Pours"). */
export interface IBaseHalfBoardPourCopper {
	/** The pour's place in the board's list of pours. */
	readonly pour: number;
	readonly net: string;
	readonly side: BaseHalfBoardSide;
	/** Its islands: the pieces of copper that were kept, each its outline and its holes. */
	readonly islands: BaseHalfBoardRegion;
	/** The area of its copper, in square millimetres, to the thousandth. */
	readonly area: number;
	/** How many pieces touched no copper of its net and were taken away. */
	readonly removed: number;
	/** The pads of its net that lie in it, by their place in the layout's pads: the ones it is to join. */
	readonly pads: readonly number[];
}

export interface IBaseHalfBoardCopper {
	/** The copper of each net that has some, in the order of the board's nets. */
	readonly nets: readonly IBaseHalfBoardNetCopper[];
	/** The copper of the pours, each pour of the file on each of its sides, in their order: there only for a board with pours. */
	readonly pours?: readonly IBaseHalfBoardPourCopper[];
}

/**
 * Copper of a net that lies on the board before routing, which the router
 * keeps clear of as of a pad and which no connection it draws names: a
 * circle (one point with its radius) or a line piece with its half width, on
 * one side or on both. It is the fanout of a carried net (Boards, "A net
 * carried by its pour", D177).
 */
export interface IBaseHalfBoardRouteObstacle {
	readonly net: string;
	/** The side it lies on, or nothing for both. */
	readonly side: BaseHalfBoardSide | undefined;
	readonly shape: IBaseHalfBoardShape;
}

/**
 * The copper with every trace at least as wide as its net asks. The router
 * draws some traces narrower than it was asked to (see boardEngine.ts), so the
 * engine widens what it drew and then checks the widened copper: a gap that
 * the widening closes is a finding of the check.
 */
export function widenBaseHalfBoardCopper(copper: IBaseHalfBoardCopper, widthOfNet: (net: string) => number | undefined): IBaseHalfBoardCopper {
	return {
		...copper,
		nets: copper.nets.map(net => {
			const width = widthOfNet(net.net);
			return width === undefined ? net : { ...net, traces: net.traces.map(trace => trace.width < width ? { ...trace, width } : trace) };
		})
	};
}

/** The length of all traces, along their middles. */
export function baseHalfBoardCopperLength(copper: IBaseHalfBoardCopper): number {
	let length = 0;
	for (const net of copper.nets) {
		for (const trace of net.traces) {
			for (let i = 1; i < trace.points.length; i++) {
				length += Math.hypot(trace.points[i][0] - trace.points[i - 1][0], trace.points[i][1] - trace.points[i - 1][1]);
			}
		}
	}
	return length;
}

export function countBaseHalfBoardVias(copper: IBaseHalfBoardCopper): number {
	return copper.nets.reduce((sum, net) => sum + net.vias.length, 0);
}

/**
 * The copper as text, the same for the same copper on any machine: every
 * number to the millionth of a millimetre, every field in one order
 * (docs/specs/boards.md, "Building", step 5).
 */
export function writeBaseHalfBoardCopper(copper: IBaseHalfBoardCopper): string {
	const point = (value: BaseHalfBoardVec2) => [roundBaseHalfBoardNumber(value[0]), roundBaseHalfBoardNumber(value[1])];
	return JSON.stringify({
		nets: copper.nets.map(net => ({
			net: net.net,
			traces: net.traces.map(trace => ({ side: trace.side, width: roundBaseHalfBoardNumber(trace.width), points: trace.points.map(point) })),
			vias: net.vias.map(via => ({ at: point(via.at), pad: roundBaseHalfBoardNumber(via.pad), drill: roundBaseHalfBoardNumber(via.drill) }))
		})),
		...copper.pours ? {
			pours: copper.pours.map(pour => ({
				pour: pour.pour, net: pour.net, side: pour.side, area: pour.area, removed: pour.removed, pads: pour.pads,
				islands: pour.islands.map(polygon => polygon.map(ring => ring.map(point)))
			}))
		} : {}
	});
}
