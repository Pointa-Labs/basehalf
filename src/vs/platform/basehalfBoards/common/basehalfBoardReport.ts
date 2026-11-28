/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { IBaseHalfBoardFinding } from './basehalfBoardCheck.js';
import { baseHalfBoardCopperLength, countBaseHalfBoardVias } from './basehalfBoardCopper.js';
import { IBaseHalfBoardBuild } from './basehalfBoardEngine.js';

/**
 * The report of a built board (docs/specs/boards.md, "Building"): the counts,
 * each net with whether it is connected, every finding of the check, and
 * whether the board is `ok`.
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
	/** For a board whose copper was not drawn to the end: why. */
	readonly routing?: string;
	/** Each net, with whether it is connected, and for one that is not its pins in the groups that copper joins. */
	readonly connected: readonly { readonly net: string; readonly connected: boolean; readonly pieces?: readonly (readonly string[])[] }[];
	readonly findings: readonly IBaseHalfBoardFinding[];
}

export function baseHalfBoardReport(build: IBaseHalfBoardBuild): IBaseHalfBoardReport {
	const { check, copper, layout, routing } = build;
	return {
		ok: routing.finished && check.findings.length === 0 && check.nets.every(net => net.connected),
		parts: layout.parts.length,
		nets: layout.nets.length,
		vias: countBaseHalfBoardVias(copper),
		copperLength: Number(baseHalfBoardCopperLength(copper).toFixed(3)),
		...(routing.finished ? {} : { routing: routing.reason ?? 'The copper was not drawn to the end.' }),
		connected: check.nets.map(net => net.connected ? { net: net.name, connected: true } : { net: net.name, connected: false, pieces: net.pieces }),
		findings: check.findings
	};
}
