/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardVec2, IBaseHalfBoardFootprint } from './basehalfBoardFormat.js';
import { BaseHalfBoardReportBox, baseHalfBoardReportBox } from './basehalfBoardGeometry.js';
import { baseHalfBoardFootprintPadBox } from './basehalfBoardLayout.js';

/**
 * What a footprint is, as the command for agents prints it
 * (docs/specs/boards.md, "The command for agents", `footprint`): its pads
 * with their pins, places, and sizes, its holes, where pin 1 is, the pitch,
 * and the two boxes. All of it is about the footprint's own origin, before a
 * part is turned, mirrored, or moved.
 */

export interface IBaseHalfBoardDescribedPad {
	readonly pin: string;
	/** The middle of the pad. */
	readonly at: BaseHalfBoardVec2;
	/** The width along `x` and the height along `y`, before the pad is turned. */
	readonly size: BaseHalfBoardVec2;
	/** The radius of the pad's corners, for a pad that has rounded ones. */
	readonly round?: number;
	/** The diameter of a round hole, or the width and the height of a hole that is a slot. */
	readonly drill?: number | BaseHalfBoardVec2;
	/** How far the pad is turned in the footprint, for a pad that is turned. */
	readonly rotate?: number;
	/** The corners of a pad that is no rectangle, about its middle. */
	readonly corners?: readonly BaseHalfBoardVec2[];
}

export interface IBaseHalfBoardFootprintDescription {
	readonly pads: readonly IBaseHalfBoardDescribedPad[];
	readonly holes: readonly { readonly at: BaseHalfBoardVec2; readonly diameter: number }[];
	/** The middle of the pad of pin 1. */
	readonly pin1: BaseHalfBoardVec2;
	/** The least distance between the middles of two pads in one row or one column, for a footprint of three pads or more that has such pads. */
	readonly pitch?: number;
	/** The box around the pads and the holes. */
	readonly padBox: BaseHalfBoardReportBox;
	/** The box around the place the part takes. */
	readonly place: BaseHalfBoardReportBox;
	readonly overEdge: boolean;
}

/** Which of some pads is the pad of pin 1: the one numbered `1`, or else the first that has a number, or else the first. */
export function baseHalfBoardPinOne(pads: readonly { readonly pin: string }[]): number {
	const numbered = pads.findIndex(pad => pad.pin === '1');
	const first = pads.findIndex(pad => pad.pin !== '');
	return numbered >= 0 ? numbered : first >= 0 ? first : 0;
}

/** Two lengths that are the same to a millionth of a millimetre. */
function same(a: number, b: number): boolean {
	return Math.abs(a - b) < 1e-6;
}

export function describeBaseHalfBoardFootprint(footprint: IBaseHalfBoardFootprint): IBaseHalfBoardFootprintDescription {
	let pitch: number | undefined;
	if (footprint.pads.length >= 3) {
		for (let a = 0; a < footprint.pads.length; a++) {
			for (let b = a + 1; b < footprint.pads.length; b++) {
				const first = footprint.pads[a].at, second = footprint.pads[b].at;
				// Two pads of one row or one column, and not two pads of one place.
				if (same(first[0], second[0]) !== same(first[1], second[1])) {
					const distance = Math.abs(first[0] - second[0]) + Math.abs(first[1] - second[1]);
					pitch = pitch === undefined ? distance : Math.min(pitch, distance);
				}
			}
		}
	}
	const padBox = baseHalfBoardFootprintPadBox(footprint);
	return {
		pads: footprint.pads.map(pad => ({
			pin: pad.pin,
			at: pad.at,
			size: pad.size,
			...(pad.round > 0 ? { round: pad.round } : {}),
			...(pad.drill ? { drill: same(pad.drill[0], pad.drill[1]) ? pad.drill[0] : pad.drill } : {}),
			...(pad.rotate !== 0 ? { rotate: pad.rotate } : {}),
			...(pad.corners ? { corners: pad.corners } : {})
		})),
		holes: footprint.holes.map(hole => ({ at: hole.at, diameter: hole.diameter })),
		pin1: footprint.pads[baseHalfBoardPinOne(footprint.pads)].at,
		...(pitch === undefined ? {} : { pitch: Number(pitch.toFixed(6)) }),
		padBox: baseHalfBoardReportBox(padBox),
		place: baseHalfBoardReportBox(footprint.body ?? padBox),
		overEdge: footprint.overEdge
	};
}
