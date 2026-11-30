/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardVec2 } from '../../../../platform/basehalfBoards/common/basehalfBoardFormat.js';
import { IBaseHalfBoardSchematic } from '../../../../platform/basehalfBoards/common/basehalfBoardSchematic.js';
import { IBaseHalfBoardProblem, IBaseHalfBoardSelection } from './basehalfBoardViewState.js';
import { IBaseHalfBoardBuiltData } from './basehalfBoardWorkerProtocol.js';

/**
 * What a click in the schematic meets (docs/specs/schematic.md, "Pointing"),
 * and where a line of the strip is in it ("What is not right"). A click
 * selects what the board view's click would: a part, or a net with the pin
 * of a pin, by their names; a click in the schematic hits no place of the
 * board, so the selection has no point.
 */

/** How far a place is from a piece of a line. */
function distanceTo(point: BaseHalfBoardVec2, from: BaseHalfBoardVec2, to: BaseHalfBoardVec2): number {
	const dx = to[0] - from[0], dy = to[1] - from[1];
	const length = dx * dx + dy * dy;
	const along = length > 0 ? Math.max(0, Math.min(1, ((point[0] - from[0]) * dx + (point[1] - from[1]) * dy) / length)) : 0;
	return Math.hypot(point[0] - from[0] - along * dx, point[1] - from[1] - along * dy);
}

function inBox(point: BaseHalfBoardVec2, box: readonly [number, number, number, number], slack = 0): boolean {
	return point[0] >= box[0] - slack && point[0] <= box[2] + slack && point[1] >= box[1] - slack && point[1] <= box[3] + slack;
}

/**
 * What a click at a place of the sheet selects: a pin, with its net, where
 * the click is within `slack` of the pin's stem; else a label, a flag, a
 * tag, or a wire of a net, its net; else the body of a symbol, its part;
 * else nothing, which is the board. `slack` is a few pixels of the view, in
 * steps, so that a thin line can be pointed at.
 */
export function pickBaseHalfBoardSchematic(schematic: IBaseHalfBoardSchematic, point: BaseHalfBoardVec2, slack: number): IBaseHalfBoardSelection | undefined {
	// The pins first: a pin lies on the edge of its body, where a click is meant for the pin.
	let pin: { readonly pin: string; readonly net?: string; readonly gap: number } | undefined;
	for (const symbol of schematic.symbols) {
		for (const each of symbol.pins) {
			const gap = distanceTo(point, each.base, each.at);
			if (gap <= slack && (!pin || gap < pin.gap)) {
				pin = { pin: each.pin, ...(each.net !== undefined ? { net: each.net } : {}), gap };
			}
		}
	}
	if (pin) {
		return { ...(pin.net !== undefined ? { net: pin.net } : {}), pin: pin.pin };
	}
	for (const label of schematic.labels) {
		if (inBox(point, label.box, slack)) {
			return { net: label.net };
		}
	}
	for (const flag of schematic.flags) {
		if (inBox(point, flag.box, slack)) {
			return { net: flag.net, pin: flag.pin };
		}
	}
	for (const tag of schematic.tags) {
		if (inBox(point, tag.box)) {
			return { net: tag.net };
		}
	}
	let wire: { readonly net: string; readonly gap: number } | undefined;
	for (const each of schematic.wires) {
		for (let index = 1; index < each.points.length; index++) {
			const gap = distanceTo(point, each.points[index - 1], each.points[index]);
			if (gap <= slack && (!wire || gap < wire.gap)) {
				wire = { net: each.net, gap };
			}
		}
	}
	if (wire) {
		return { net: wire.net };
	}
	// The last of the file where the bodies of several hold it, as it is drawn over the others.
	for (let index = schematic.symbols.length - 1; index >= 0; index--) {
		if (inBox(point, schematic.symbols[index].body, slack)) {
			return { part: schematic.symbols[index].part };
		}
	}
	return undefined;
}

/** The symbol of a part, by its name. */
function symbolOf(schematic: IBaseHalfBoardSchematic, part: string) {
	return schematic.symbols.find(symbol => symbol.part === part);
}

/** The middle of a symbol's body. */
function middleOf(body: readonly [number, number, number, number]): BaseHalfBoardVec2 {
	return [(body[0] + body[2]) / 2, (body[1] + body[3]) / 2];
}

/**
 * Where a line of the strip is in the schematic: at the end of the pin it
 * names; on the middle of the symbol of the part it names where it names a
 * part and no net; else at the end of the pin of the pad of its nets or its
 * parts nearest its place on the board, or on the middle of that pad's
 * part where the pad has no pin of the schematic. Nothing for a line that
 * names nothing the schematic has.
 */
export function baseHalfBoardSchematicPlaceOf(problem: IBaseHalfBoardProblem, board: IBaseHalfBoardBuiltData | undefined, schematic: IBaseHalfBoardSchematic): BaseHalfBoardVec2 | undefined {
	const pins = schematic.symbols.flatMap(symbol => symbol.pins);
	// A finding at a pin: that pin, named as the file names it or by the number of its pad.
	for (const name of problem.pins ?? []) {
		const found = pins.find(each => each.pin === name || each.numbers.some(number => `${each.pin.slice(0, each.pin.length - each.name.length)}${number}` === name));
		if (found) {
			return found.at;
		}
	}
	// A finding of a part and no net: its symbol.
	if ((problem.parts ?? []).length > 0 && (problem.nets ?? []).length === 0) {
		const symbol = symbolOf(schematic, problem.parts![0]);
		if (symbol) {
			return middleOf(symbol.body);
		}
	}
	// Else the pad of its nets or its parts nearest its place on the board.
	const at = problem.at;
	const nets = new Set(problem.nets ?? []), parts = new Set(problem.parts ?? []);
	if (!at || !board || (nets.size === 0 && parts.size === 0)) {
		return undefined;
	}
	let nearest: { readonly name: string; readonly part: string; readonly gap: number } | undefined;
	for (const pad of board.layout.pads) {
		if (!(pad.net !== undefined && nets.has(pad.net)) && !parts.has(pad.part)) {
			continue;
		}
		const gap = Math.hypot(pad.at[0] - at[0], pad.at[1] - at[1]);
		if (!nearest || gap < nearest.gap) {
			nearest = { name: pad.name, part: pad.part, gap };
		}
	}
	if (!nearest) {
		return undefined;
	}
	const name = nearest.name;
	const pin = pins.find(each => each.pin === name);
	if (pin) {
		return pin.at;
	}
	const symbol = symbolOf(schematic, nearest.part);
	return symbol ? middleOf(symbol.body) : undefined;
}
