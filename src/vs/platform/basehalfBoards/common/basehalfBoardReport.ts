/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { IBaseHalfBoardFinding } from './basehalfBoardCheck.js';
import { baseHalfBoardCopperLength, countBaseHalfBoardVias } from './basehalfBoardCopper.js';
import { IBaseHalfBoardBuild } from './basehalfBoardEngine.js';
import { BaseHalfBoardSide } from './basehalfBoardFormat.js';
import { BaseHalfBoardReportBox, baseHalfBoardReportBox } from './basehalfBoardGeometry.js';
import { IBaseHalfBoardNote } from './basehalfBoardPrintedLines.js';

/**
 * The report of a built board (docs/specs/boards.md, "Building"): the counts,
 * the board's box, each net with whether it is connected, the pins no net
 * names, the place each part takes, each pour with its area, its islands, and
 * the pads it does not reach, every finding of the check, the notes of what
 * will be read wrongly, and whether the board is `ok`.
 */

/** What a build says, as the command for agents prints it. */
export interface IBaseHalfBoardReport {
	/** Whether every net is connected and the check found nothing. */
	readonly ok: boolean;
	readonly parts: number;
	readonly nets: number;
	readonly vias: number;
	/** The length of the traces, in millimetres. */
	readonly copperLength: number;
	/** The box around the board's outline. */
	readonly box: BaseHalfBoardReportBox;
	/** For a board whose copper was not drawn to the end: why. */
	readonly routing?: string;
	/** Each net, with whether it is connected, and for one that is not its pins in the groups that copper joins. */
	readonly connected: readonly { readonly net: string; readonly connected: boolean; readonly pieces?: readonly (readonly string[])[] }[];
	/** The pins that no net names and the file does not say are left open, each once. */
	readonly unconnected: readonly string[];
	/** Each part with its side and the box around the place it takes; `placed` is there, as false, for a part that is not placed. */
	readonly places: readonly { readonly part: string; readonly side: BaseHalfBoardSide; readonly box: BaseHalfBoardReportBox; readonly placed?: false }[];
	/**
	 * Each pour of the file on each of its sides, with the area of its copper, its islands, the islands taken away,
	 * and, where there are some, the pads of its net that lie in it and that it does not reach: there only for a
	 * board with pours.
	 */
	readonly pours?: readonly { readonly net: string; readonly side: BaseHalfBoardSide; readonly area: number; readonly islands: number; readonly removed: number; readonly unreached?: readonly string[] }[];
	readonly findings: readonly IBaseHalfBoardFinding[];
	/**
	 * What is not wrong and will be read wrongly, each with the part it is
	 * about and a sentence that says what to change: a light whose printed mark
	 * is beside its anode. There only for a board that has some; it changes
	 * neither `ok` nor the findings.
	 */
	readonly notes?: readonly IBaseHalfBoardNote[];
}

export function baseHalfBoardReport(build: IBaseHalfBoardBuild): IBaseHalfBoardReport {
	const { check, copper, layout, routing } = build;
	return {
		ok: routing.finished && check.findings.length === 0 && check.nets.every(net => net.connected),
		parts: layout.parts.length,
		nets: layout.nets.length,
		vias: countBaseHalfBoardVias(copper),
		copperLength: Number(baseHalfBoardCopperLength(copper).toFixed(3)),
		box: baseHalfBoardReportBox(layout.outline),
		...(routing.finished ? {} : { routing: routing.reason ?? 'The copper was not drawn to the end.' }),
		connected: check.nets.map(net => net.connected ? { net: net.name, connected: true } : { net: net.name, connected: false, pieces: net.pieces }),
		// A pad without a number is no pin, which a net could name.
		unconnected: [...new Set(layout.pads.filter(pad => pad.net === undefined && !pad.open && pad.pin !== '').map(pad => pad.name))],
		places: layout.parts.map(part => ({ part: part.name, side: part.side, box: baseHalfBoardReportBox(part.body), ...(part.placed ? {} : { placed: false as const }) })),
		...(copper.pours ? {
			pours: copper.pours.map((pour, index) => {
				// Each pad once, by the name a finding gives it: two pads of one pin are one name.
				const unreached = [...new Set((check.pours?.[index] ?? []).map(pad => layout.pads[pad].name))];
				return { net: pour.net, side: pour.side, area: pour.area, islands: pour.islands.length, removed: pour.removed, ...(unreached.length > 0 ? { unreached } : {}) };
			})
		} : {}),
		findings: check.findings,
		...(build.notes && build.notes.length > 0 ? { notes: build.notes } : {})
	};
}
