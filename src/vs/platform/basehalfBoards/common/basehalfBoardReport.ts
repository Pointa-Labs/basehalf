/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { IBaseHalfBoardFinding } from './basehalfBoardCheck.js';
import { baseHalfBoardCopperLength, countBaseHalfBoardVias } from './basehalfBoardCopper.js';
import { IBaseHalfBoardBuild } from './basehalfBoardEngine.js';
import { BaseHalfBoardSide } from './basehalfBoardFormat.js';
import { BaseHalfBoardReportBox, baseHalfBoardReportBox } from './basehalfBoardGeometry.js';
import { baseHalfBoardPolygonArea } from './basehalfBoardPolygons.js';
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
	/**
	 * Each pour that carries its net, with how the net's pads are joined to it, and the vias and the length of the
	 * traces of its fanout: there only for a board with a carried net (Boards, "A net carried by its pour").
	 */
	readonly carried?: readonly IBaseHalfBoardCarriedReport[];
	readonly findings: readonly IBaseHalfBoardFinding[];
	/**
	 * What is not wrong and will be read wrongly, each with the part it is
	 * about and a sentence that says what to change: a light whose printed mark
	 * is beside its anode. There only for a board that has some; it changes
	 * neither `ok` nor the findings.
	 */
	readonly notes?: readonly IBaseHalfBoardNote[];
}

/** How a carried net is joined to the pour that carries it, as the report says it (Boards, "A net carried by its pour"). */
export interface IBaseHalfBoardCarriedReport {
	readonly net: string;
	readonly side: BaseHalfBoardSide;
	/** The count of the net's pads, of those the pour's copper touches, and of those joined to it through their vias. */
	readonly pads: number;
	readonly byPour: number;
	readonly byVias: number;
	/** The count of the fanout's vias, and the length of its traces in millimetres. */
	readonly vias: number;
	readonly length: number;
	/** The pads that needed a via and found no place for one. */
	readonly noRoom?: readonly string[];
	/** The pads that no copper joins to the pour. */
	readonly alone?: readonly string[];
	/** The islands of the pour that are not one piece with the rest of the net, each with its box, its area, and the pads of its piece. */
	readonly apart?: readonly { readonly box: BaseHalfBoardReportBox; readonly area: number; readonly pads: readonly string[] }[];
}

export function baseHalfBoardReport(build: IBaseHalfBoardBuild): IBaseHalfBoardReport {
	const { check, copper, layout, routing } = build;
	// The router's copper: that of every net that no pour carries. The fanout of a carried net is counted in `carried`.
	const carriedNets = new Set((layout.pours ?? []).filter(pour => pour.carries).map(pour => pour.net));
	const routed = carriedNets.size > 0 ? { ...copper, nets: copper.nets.filter(net => !carriedNets.has(net.net)) } : copper;
	// Each pad once, by the name a finding gives it: two pads of one pin are one name.
	const names = (pads: readonly number[]) => [...new Set(pads.map(pad => layout.pads[pad].name))];
	return {
		ok: routing.finished && check.findings.length === 0 && check.nets.every(net => net.connected),
		parts: layout.parts.length,
		nets: layout.nets.length,
		vias: countBaseHalfBoardVias(routed),
		copperLength: Number(baseHalfBoardCopperLength(routed).toFixed(3)),
		box: baseHalfBoardReportBox(layout.outline),
		...(routing.finished ? {} : { routing: routing.reason ?? 'The copper was not drawn to the end.' }),
		connected: check.nets.map(net => net.connected ? { net: net.name, connected: true } : { net: net.name, connected: false, pieces: net.pieces }),
		// A pad without a number is no pin, which a net could name.
		unconnected: [...new Set(layout.pads.filter(pad => pad.net === undefined && !pad.open && pad.pin !== '').map(pad => pad.name))],
		places: layout.parts.map(part => ({ part: part.name, side: part.side, box: baseHalfBoardReportBox(part.body), ...(part.placed ? {} : { placed: false as const }) })),
		...(copper.pours ? {
			pours: copper.pours.map((pour, index) => {
				const unreached = names(check.pours?.[index] ?? []);
				return { net: pour.net, side: pour.side, area: pour.area, islands: pour.islands.length, removed: pour.removed, ...(unreached.length > 0 ? { unreached } : {}) };
			})
		} : {}),
		...(check.carried && copper.pours ? {
			carried: check.carried.map((one): IBaseHalfBoardCarriedReport => {
				const pour = copper.pours![one.copper];
				const own = copper.nets.find(net => net.net === pour.net);
				const noRoom = names((build.fanout ?? []).filter(fanout => fanout.net === pour.net && !fanout.via).map(fanout => fanout.pad));
				const alone = names(one.alone);
				const apart = one.apart.map(island => ({
					box: baseHalfBoardReportBox(pour.islands[island.island][0]),
					area: Number(baseHalfBoardPolygonArea(pour.islands[island.island]).toFixed(3)),
					pads: names(island.pads)
				}));
				return {
					net: pour.net, side: pour.side,
					pads: one.byPour.length + one.byVias.length + one.alone.length, byPour: one.byPour.length, byVias: one.byVias.length,
					vias: own ? countBaseHalfBoardVias({ nets: [own] }) : 0,
					length: own ? Number(baseHalfBoardCopperLength({ nets: [own] }).toFixed(3)) : 0,
					...(noRoom.length > 0 ? { noRoom } : {}),
					...(alone.length > 0 ? { alone } : {}),
					...(apart.length > 0 ? { apart } : {})
				};
			})
		} : {}),
		findings: check.findings,
		...(build.notes && build.notes.length > 0 ? { notes: build.notes } : {})
	};
}
