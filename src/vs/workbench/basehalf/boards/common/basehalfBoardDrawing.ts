/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardSide, BaseHalfBoardVec2 } from '../../../../platform/basehalfBoards/common/basehalfBoardFormat.js';
import { IBaseHalfBoardShape, baseHalfBoardRoundedRect } from '../../../../platform/basehalfBoards/common/basehalfBoardGeometry.js';
import { IBaseHalfBoardPad, baseHalfBoardPadShape } from '../../../../platform/basehalfBoards/common/basehalfBoardLayout.js';
import { BASEHALF_BOARD_PICTURE_BEHIND, BASEHALF_BOARD_PICTURE_POUR } from '../../../../platform/basehalfBoards/common/basehalfBoardPicture.js';
import { BaseHalfBoardPolygon } from '../../../../platform/basehalfBoards/common/basehalfBoardPolygons.js';
import { baseHalfBoardTraceShapes } from './basehalfBoardPicking.js';
import { IBaseHalfBoardSelection } from './basehalfBoardViewState.js';
import { IBaseHalfBoardBuiltData } from './basehalfBoardWorkerProtocol.js';

/**
 * What the board view draws, in the order it draws it (docs/specs/boards.md,
 * "The board view", "Drawing"): a list worked out from what the engine
 * answered, in the board's millimetres, which the view paints at the pixels
 * of the screen at every zoom. The order is the picture's: the board, the
 * copper of the other side, the copper of the side that is looked at, each
 * side's pours under its traces, the
 * vias, what is selected drawn stronger, the holes, and over them what the
 * view adds: the places of the parts, a button that is pressed and the
 * lights that are lit while the board runs (docs/specs/board-running.md, "A
 * run in the board view"), the names of the parts, and the marks of what is
 * not right.
 */

/**
 * What something is painted with. The first six are the board's own colours,
 * the ones its picture has under every theme; `selected` and `warning` are
 * what BaseHalf draws on the board.
 */
export type BaseHalfBoardInk = 'board' | 'top' | 'bottom' | 'pad' | 'via' | 'place' | 'selected' | 'warning';

export type BaseHalfBoardDrawItem =
	/** A filled shape. `grow` is how many pixels of the screen it reaches further at every zoom: the rim of what is selected. */
	| { readonly kind: 'shape'; readonly ink: BaseHalfBoardInk; readonly shape: IBaseHalfBoardShape; readonly grow: number; readonly of: 'board' | 'pad' | 'trace' | 'via' }
	/** An island of a pour: its outline with its holes, filled at a strength from 0 to 1, and grown by `grow` pixels for the rim of what is selected. */
	| { readonly kind: 'pour'; readonly ink: BaseHalfBoardInk; readonly net: string; readonly polygon: BaseHalfBoardPolygon; readonly opacity: number; readonly grow: number }
	/** A hole through the board: what is behind the board shows in it. */
	| { readonly kind: 'hole'; readonly shape: IBaseHalfBoardShape }
	/** The outline of the place a part takes, a line of `width` pixels; dashed for a part of the other side. */
	| { readonly kind: 'place'; readonly ink: BaseHalfBoardInk; readonly part: string; readonly points: readonly BaseHalfBoardVec2[]; readonly width: number; readonly dashed: boolean }
	/** A button that is pressed while the board runs: its place, filled. */
	| { readonly kind: 'pressed'; readonly part: string; readonly points: readonly BaseHalfBoardVec2[] }
	/** A light that is lit while the board runs: its place and its middle, at a strength from 0 to 1. */
	| { readonly kind: 'light'; readonly part: string; readonly points: readonly BaseHalfBoardVec2[]; readonly at: BaseHalfBoardVec2; readonly strength: number }
	/** The small mark at the place of a finding. */
	| { readonly kind: 'mark'; readonly at: BaseHalfBoardVec2 }
	/** The ring around the place of the finding whose line was clicked. */
	| { readonly kind: 'ring'; readonly at: BaseHalfBoardVec2 }
	/** The name of a part, on the middle of its place. A part of the other side has its name fainter. */
	| { readonly kind: 'name'; readonly text: string; readonly at: BaseHalfBoardVec2; readonly faint: boolean };

/** The rim of what is selected, in pixels of the screen. */
export const BASEHALF_BOARD_SELECTED_RIM = 1.5;
/** The outline of a part's place, and of the selected part's, in pixels of the screen. */
const PLACE_WIDTH = 1;
const SELECTED_PLACE_WIDTH = 2;
/** A light of the side that is not looked at is drawn at this share of its strength, as the name of its part is fainter. */
export const BASEHALF_BOARD_LIGHT_BEHIND = 0.4;

export interface IBaseHalfBoardDrawingOptions {
	/** The side that is looked at. */
	readonly side: BaseHalfBoardSide;
	readonly selection?: IBaseHalfBoardSelection;
	/** The places of the findings, which carry a mark while the board is not right. */
	readonly marks?: readonly BaseHalfBoardVec2[];
	/** The place of the finding whose line was clicked. */
	readonly ring?: BaseHalfBoardVec2;
	/** While the board runs: the lights that are lit, each part with its strength from 0 to 1. */
	readonly lights?: ReadonlyMap<string, number>;
	/** While the board runs: the button that is pressed. */
	readonly pressed?: string;
}

function drillShape(pad: IBaseHalfBoardPad): IBaseHalfBoardShape | undefined {
	return pad.drill ? baseHalfBoardRoundedRect(pad.at, pad.drill, Math.min(pad.drill[0], pad.drill[1]) / 2, pad.rotate) : undefined;
}

/** The middle of the box around the place of a part. */
export function baseHalfBoardPlaceMiddle(body: readonly BaseHalfBoardVec2[]): BaseHalfBoardVec2 {
	const xs = body.map(corner => corner[0]), ys = body.map(corner => corner[1]);
	return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
}

export function baseHalfBoardDrawing(board: IBaseHalfBoardBuiltData, options: IBaseHalfBoardDrawingOptions): BaseHalfBoardDrawItem[] {
	const { layout, copper } = board;
	const seen = options.side;
	const other: BaseHalfBoardSide = seen === 'top' ? 'bottom' : 'top';
	const items: BaseHalfBoardDrawItem[] = [];
	const shape = (ink: BaseHalfBoardInk, one: IBaseHalfBoardShape, of: 'board' | 'pad' | 'trace' | 'via', grow = 0) => items.push({ kind: 'shape', ink, shape: one, grow, of });
	/** The colour a pad has from the side that is looked at: its own on that side, and the copper's of the other side otherwise. */
	const inkOfPad = (pad: IBaseHalfBoardPad): BaseHalfBoardInk => pad.sides.includes(seen) ? 'pad' : other;

	shape('board', { points: layout.outline, radius: 0 }, 'board');

	// A pour lies under the traces of its side, at the strength the picture gives it, the other side's dimmer.
	const pours = (side: BaseHalfBoardSide, opacity: number, net?: string, ink: BaseHalfBoardInk = side, grow = 0) => {
		for (const poured of copper.pours ?? []) {
			if (poured.side === side && (net === undefined || poured.net === net)) {
				for (const polygon of poured.islands) {
					items.push({ kind: 'pour', ink, net: poured.net, polygon, opacity, grow });
				}
			}
		}
	};

	const traces = (side: BaseHalfBoardSide, net?: string, ink: BaseHalfBoardInk = side, grow = 0) => {
		for (const drawn of copper.nets) {
			if (net !== undefined && drawn.net !== net) {
				continue;
			}
			for (const trace of drawn.traces) {
				if (trace.side === side) {
					for (const piece of baseHalfBoardTraceShapes(trace)) {
						shape(ink, piece, 'trace', grow);
					}
				}
			}
		}
	};
	const vias = (net?: string) => {
		for (const drawn of copper.nets) {
			if (net !== undefined && drawn.net !== net) {
				continue;
			}
			for (const via of drawn.vias) {
				shape('via', { points: [via.at], radius: via.pad / 2 }, 'via');
				// The hole of a via is drawn dark, as in the picture, so that its pad shows as a ring.
				shape('board', { points: [via.at], radius: via.drill / 2 }, 'via');
			}
		}
	};

	// The other side first, so that the side that is looked at lies over it.
	pours(other, BASEHALF_BOARD_PICTURE_BEHIND * BASEHALF_BOARD_PICTURE_POUR);
	traces(other);
	for (const pad of layout.pads) {
		if (!pad.sides.includes(seen)) {
			shape(other, baseHalfBoardPadShape(pad), 'pad');
		}
	}
	pours(seen, BASEHALF_BOARD_PICTURE_POUR);
	traces(seen);
	for (const pad of layout.pads) {
		if (pad.sides.includes(seen)) {
			shape('pad', baseHalfBoardPadShape(pad), 'pad');
		}
	}
	vias();

	// What is selected is drawn again over everything of the board, each piece with a rim: all the copper of the
	// selected net and every pad of it, or the one pad that no net names.
	const selection = options.selection;
	const selectedPads = selection && selection.part === undefined
		? layout.pads.filter(pad => selection.net !== undefined ? pad.net === selection.net : pad.name === selection.pin)
		: [];
	if (selection && selection.part === undefined) {
		const net = selection.net;
		const rim = BASEHALF_BOARD_SELECTED_RIM;
		if (net !== undefined) {
			pours(other, 1, net, 'selected', rim);
			pours(seen, 1, net, 'selected', rim);
			traces(other, net, 'selected', rim);
			traces(seen, net, 'selected', rim);
			for (const drawn of copper.nets) {
				if (drawn.net === net) {
					for (const via of drawn.vias) {
						shape('selected', { points: [via.at], radius: via.pad / 2 }, 'via', rim);
					}
				}
			}
		}
		for (const pad of selectedPads) {
			shape('selected', baseHalfBoardPadShape(pad), 'pad', rim);
		}
		if (net !== undefined) {
			pours(other, 1, net);
			pours(seen, 1, net);
			traces(other, net);
			traces(seen, net);
		}
		for (const pad of selectedPads) {
			shape(inkOfPad(pad), baseHalfBoardPadShape(pad), 'pad');
		}
		if (net !== undefined) {
			vias(net);
		}
	}

	// A hole of a pad or of the board goes through it, so what is behind the board is seen in it.
	for (const pad of layout.pads) {
		const drill = drillShape(pad);
		if (drill) {
			items.push({ kind: 'hole', shape: drill });
		}
	}
	for (const hole of layout.holes) {
		items.push({ kind: 'hole', shape: { points: [hole.at], radius: hole.diameter / 2 } });
	}

	// The place each part takes: those of the other side under those of this side, and the selected one last and stronger.
	const place = (part: typeof layout.parts[number], selected: boolean) => items.push({
		kind: 'place', ink: selected ? 'selected' : 'place', part: part.name, points: part.body,
		width: selected ? SELECTED_PLACE_WIDTH : PLACE_WIDTH, dashed: part.side !== seen
	});
	for (const side of [other, seen]) {
		for (const part of layout.parts) {
			if (part.side === side && part.name !== selection?.part) {
				place(part, false);
			}
		}
	}
	const selectedPart = selection?.part !== undefined ? layout.parts.find(part => part.name === selection.part) : undefined;
	if (selectedPart) {
		place(selectedPart, true);
	}

	// What the board does while it runs, over the copper and the places and under the names: the button that is
	// held down, and the lights, those of the other side fainter and under those of this side.
	const pressed = options.pressed !== undefined ? layout.parts.find(part => part.name === options.pressed) : undefined;
	if (pressed) {
		items.push({ kind: 'pressed', part: pressed.name, points: pressed.body });
	}
	if (options.lights && options.lights.size > 0) {
		for (const side of [other, seen]) {
			for (const part of layout.parts) {
				const strength = part.side === side ? options.lights.get(part.name) ?? 0 : 0;
				if (strength > 0) {
					items.push({ kind: 'light', part: part.name, points: part.body, at: baseHalfBoardPlaceMiddle(part.body), strength: Math.min(1, strength) * (side === seen ? 1 : BASEHALF_BOARD_LIGHT_BEHIND) });
				}
			}
		}
	}

	// The names, each on the middle of its part, over all of the board.
	for (const part of layout.parts) {
		items.push({ kind: 'name', text: part.name, at: baseHalfBoardPlaceMiddle(part.body), faint: part.side !== seen });
	}

	// What is not right is marked last: a finding often lies on the middle of a part, where its name is.
	for (const at of options.marks ?? []) {
		items.push({ kind: 'mark', at });
	}
	if (options.ring) {
		items.push({ kind: 'ring', at: options.ring });
	}
	return items;
}
