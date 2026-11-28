/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardSide, BaseHalfBoardVec2 } from './basehalfBoardFormat.js';
import { roundBaseHalfBoardNumber } from './basehalfBoardGeometry.js';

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

export interface IBaseHalfBoardCopper {
	/** The copper of each net that has some, in the order of the board's nets. */
	readonly nets: readonly IBaseHalfBoardNetCopper[];
}

/**
 * The copper with every trace at least as wide as its net asks. The router
 * draws some traces narrower than it was asked to (see boardEngine.ts), so the
 * engine widens what it drew and then checks the widened copper: a gap that
 * the widening closes is a finding of the check.
 */
export function widenBaseHalfBoardCopper(copper: IBaseHalfBoardCopper, widthOfNet: (net: string) => number | undefined): IBaseHalfBoardCopper {
	return {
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
 * (docs/specs/boards.md, "Building", step 4).
 */
export function writeBaseHalfBoardCopper(copper: IBaseHalfBoardCopper): string {
	const point = (value: BaseHalfBoardVec2) => [roundBaseHalfBoardNumber(value[0]), roundBaseHalfBoardNumber(value[1])];
	return JSON.stringify({
		nets: copper.nets.map(net => ({
			net: net.net,
			traces: net.traces.map(trace => ({ side: trace.side, width: roundBaseHalfBoardNumber(trace.width), points: trace.points.map(point) })),
			vias: net.vias.map(via => ({ at: point(via.at), pad: roundBaseHalfBoardNumber(via.pad), drill: roundBaseHalfBoardNumber(via.drill) }))
		}))
	});
}
