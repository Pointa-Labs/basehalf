/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import type { IBaseHalfBoardCopper } from './basehalfBoardCopper.js';
import { IBaseHalfBoardCopperAt, IBaseHalfBoardCopperWidth } from './basehalfBoardCopperCurrent.js';
import { baseHalfBoardCopperNeck } from './basehalfBoardCopperNeck.js';
import type { IBaseHalfBoard } from './basehalfBoardFormat.js';
import type { IBaseHalfBoardLayout } from './basehalfBoardLayout.js';

/** A board's copper as it was built: its layout and its copper with the pours. */
export interface IBaseHalfBoardBuiltCopper {
	readonly layout: IBaseHalfBoardLayout;
	readonly copper: IBaseHalfBoardCopper;
}

/**
 * The copper at the pins of a board's nets, as a run is given it (docs/specs/
 * board-running.md, "The copper of a net and its current", D191). A net
 * without a pour of its own is as wide as its `width` at each pin. A net with
 * a pour has at least the narrower of its width and its pours' least width;
 * a current that needs more is measured on the board's copper, which `built`
 * gives: the command builds the board then, once, and the board view gives
 * the board it shows. Where `built` gives none, as for a board whose copper
 * was not drawn to the end, such a pin is not measured.
 */
export function baseHalfBoardCopperAt(board: IBaseHalfBoard, built: (() => IBaseHalfBoardBuiltCopper | undefined) | undefined): IBaseHalfBoardCopperAt {
	const widths = new Map(board.nets.map(net => [net.name, net.width]));
	let copper: IBaseHalfBoardBuiltCopper | null | undefined;
	return {
		copper: board.rules.copper,
		rise: board.rules.rise,
		at(net: string, part: string, needed: number): IBaseHalfBoardCopperWidth | 'not measured' | undefined {
			const width = widths.get(net);
			if (width === undefined) {
				return undefined;
			}
			const pours = (board.pours ?? []).filter(pour => pour.net === net);
			if (pours.length === 0) {
				return { width, measured: false };
			}
			// The least copper a pin of a net with a pour has: a trace of its width, its fanout, or its pour's thinnest copper.
			const least = Math.min(width, ...pours.map(pour => pour.width));
			if (!(needed > least)) {
				return { width: least, measured: false };
			}
			if (copper === undefined) {
				copper = built?.() ?? null;
			}
			if (!copper) {
				return 'not measured';
			}
			const layout = copper.layout;
			const pads = layout.pads.flatMap((pad, index) => pad.part === part && pad.net === net ? [index] : []);
			const neck = baseHalfBoardCopperNeck(layout, copper.copper, net, pads);
			return neck ? { width: neck.width, measured: true, at: neck.at, side: neck.side } : undefined;
		}
	};
}
