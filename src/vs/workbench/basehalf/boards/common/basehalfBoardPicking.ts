/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { IBaseHalfBoardCopper } from '../../../../platform/basehalfBoards/common/basehalfBoardCopper.js';
import { BaseHalfBoardSide, BaseHalfBoardVec2 } from '../../../../platform/basehalfBoards/common/basehalfBoardFormat.js';
import { IBaseHalfBoardShape, baseHalfBoardShapeGap, isInBaseHalfBoardPolygon } from '../../../../platform/basehalfBoards/common/basehalfBoardGeometry.js';
import { IBaseHalfBoardLayout, baseHalfBoardPadShape } from '../../../../platform/basehalfBoards/common/basehalfBoardLayout.js';
import { BaseHalfBoardPolygonSides } from '../../../../platform/basehalfBoards/common/basehalfBoardPolygons.js';

/**
 * What lies under a place of a board (docs/specs/boards.md, "The board
 * view", "Pointing"): a pad, a trace, a via, or a pour, a part, or nothing. It is
 * worked out from the shapes the engine answered, the ones the view draws.
 */
export type BaseHalfBoardHit =
	/** A pad, by its place in the layout's `pads`. */
	| { readonly kind: 'pad'; readonly pad: number }
	/** A trace, a via, or a pour of a net. */
	| { readonly kind: 'copper'; readonly net: string }
	/** A part, by its place in the layout's `parts`. */
	| { readonly kind: 'part'; readonly part: number };

/** The shapes of a trace: one for each piece of its line. */
export function baseHalfBoardTraceShapes(trace: { readonly points: readonly BaseHalfBoardVec2[]; readonly width: number }): IBaseHalfBoardShape[] {
	if (trace.points.length === 1) {
		return [{ points: [trace.points[0]], radius: trace.width / 2 }];
	}
	return trace.points.slice(1).map((point, index) => ({ points: [trace.points[index], point], radius: trace.width / 2 }));
}

/**
 * Where the traces of a side lie: the middle of each piece of each trace,
 * the longest piece first, in the board's millimetres. A check of the
 * window points at a trace there through the look the view says it has,
 * whatever the size of the screen's pixels.
 */
export function baseHalfBoardTracePlaces(copper: IBaseHalfBoardCopper, side: BaseHalfBoardSide): BaseHalfBoardVec2[] {
	return copper.nets.flatMap(net => net.traces.filter(trace => trace.side === side))
		.flatMap(trace => trace.points.slice(1).map((point, index) => [trace.points[index], point] as const))
		.map(([from, to]) => ({ at: [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2] as BaseHalfBoardVec2, length: Math.hypot(to[0] - from[0], to[1] - from[1]) }))
		.sort((one, other) => other.length - one.length)
		.map(piece => piece.at);
}

/** How far a place is from a shape: nothing or less within it. */
function gapTo(point: BaseHalfBoardVec2, shape: IBaseHalfBoardShape): number {
	return baseHalfBoardShapeGap({ points: [point], radius: 0 }, shape).gap;
}

/**
 * The copper of one side that a place meets: the piece that lies under it,
 * or else the nearest within `slack`. Where several lie under it, a via is
 * before a pad, a pad before a trace, and a trace before a pour, as they are
 * drawn over each other.
 */
function copperAt(layout: IBaseHalfBoardLayout, copper: IBaseHalfBoardCopper, side: BaseHalfBoardSide, point: BaseHalfBoardVec2, slack: number, onlyThisSide: boolean): BaseHalfBoardHit | undefined {
	let best: { hit: BaseHalfBoardHit; gap: number; rank: number } | undefined;
	const offer = (hit: BaseHalfBoardHit, gap: number, rank: number) => {
		// Every piece that lies under the place is as near as can be.
		const near = Math.max(0, gap);
		if (near <= slack && (!best || near < best.gap || (near === best.gap && rank < best.rank))) {
			best = { hit, gap: near, rank };
		}
	};
	if (!onlyThisSide) {
		for (const net of copper.nets) {
			for (const via of net.vias) {
				offer({ kind: 'copper', net: net.net }, gapTo(point, { points: [via.at], radius: via.pad / 2 }), 0);
			}
		}
	}
	layout.pads.forEach((pad, index) => {
		// A pad that goes through the board is met from the side that is looked at.
		if (pad.sides.includes(side) && !(onlyThisSide && pad.sides.length > 1)) {
			offer({ kind: 'pad', pad: index }, gapTo(point, baseHalfBoardPadShape(pad)), 1);
		}
	});
	for (const net of copper.nets) {
		for (const trace of net.traces) {
			if (trace.side !== side) {
				continue;
			}
			for (const shape of baseHalfBoardTraceShapes(trace)) {
				offer({ kind: 'copper', net: net.net }, gapTo(point, shape), 2);
			}
		}
	}
	// A pour is met under a trace: a click in it, or near its edge, is a click on its net.
	for (const poured of copper.pours ?? []) {
		if (poured.side !== side) {
			continue;
		}
		for (const island of poured.islands) {
			const gap = new BaseHalfBoardPolygonSides(island).gap({ points: [point], radius: 0 }, slack);
			if (gap) {
				offer({ kind: 'copper', net: poured.net }, gap.gap, 3);
			}
		}
	}
	return best?.hit;
}

/** The part of one side whose place holds a point: the last of the file where the places of several do, as it is drawn over the others. */
function partAt(layout: IBaseHalfBoardLayout, side: BaseHalfBoardSide, point: BaseHalfBoardVec2): BaseHalfBoardHit | undefined {
	for (let index = layout.parts.length - 1; index >= 0; index--) {
		const part = layout.parts[index];
		if (part.side === side && isInBaseHalfBoardPolygon(point, part.body)) {
			return { kind: 'part', part: index };
		}
	}
	return undefined;
}

/**
 * What a click at a place of the board meets, seen from `side`: the copper
 * of that side, with the vias and the pads that go through the board; else
 * the part of that side that stands there; else the copper of the other
 * side, which shows where nothing of this side lies over it; else the part
 * of the other side. `slack` is how far beside a piece of copper a click
 * still meets it, in millimetres: a few pixels of the view, so that a thin
 * trace can be pointed at.
 */
export function pickBaseHalfBoard(board: { readonly layout: IBaseHalfBoardLayout; readonly copper: IBaseHalfBoardCopper }, side: BaseHalfBoardSide, point: BaseHalfBoardVec2, slack: number): BaseHalfBoardHit | undefined {
	const other: BaseHalfBoardSide = side === 'top' ? 'bottom' : 'top';
	return copperAt(board.layout, board.copper, side, point, slack, false)
		?? partAt(board.layout, side, point)
		?? copperAt(board.layout, board.copper, other, point, slack, true)
		?? partAt(board.layout, other, point);
}
