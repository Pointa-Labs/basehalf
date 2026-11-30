/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../nls.js';
import { IBaseHalfBoardFinding } from '../../../../platform/basehalfBoards/common/basehalfBoardCheck.js';
import { BaseHalfBoardSide, BaseHalfBoardVec2, IBaseHalfBoardFileError } from '../../../../platform/basehalfBoards/common/basehalfBoardFormat.js';
import { IBaseHalfAgentSelectionBoard } from '../../agentArea/common/basehalfAgentSelection.js';
import { BaseHalfBoardHit } from './basehalfBoardPicking.js';
import { IBaseHalfBoardBuiltData } from './basehalfBoardWorkerProtocol.js';

/**
 * What the board view holds of a built board besides its look
 * (docs/specs/boards.md, "The board view"): what is selected on it, what of
 * that agents see, and what is not right. All of it is told by names, which
 * a build keeps where the places of parts and of copper change.
 */

/**
 * What is selected on a board: a part, or a net, with the pin for a pad. A
 * pad that no net names is its pin alone. Nothing selected is the board
 * itself.
 */
export interface IBaseHalfBoardSelection {
	/** The selected part by its name. */
	readonly part?: string;
	/** The net of the selected pad, trace, or via. */
	readonly net?: string;
	/** The pin of the selected pad, as a finding names it: `U1.VIN`. */
	readonly pin?: string;
	/** Where the click hit, in the board's millimetres: nothing for a selection made in the schematic, which hits no place of the board (D194). */
	readonly point?: BaseHalfBoardVec2;
}

/** What a click that met something of the board selects. */
export function baseHalfBoardSelectionAt(board: IBaseHalfBoardBuiltData, hit: BaseHalfBoardHit, point: BaseHalfBoardVec2): IBaseHalfBoardSelection | undefined {
	switch (hit.kind) {
		case 'part': {
			const part = board.layout.parts[hit.part];
			return part ? { part: part.name, point } : undefined;
		}
		case 'pad': {
			const pad = board.layout.pads[hit.pad];
			return pad ? { ...(pad.net !== undefined ? { net: pad.net } : {}), pin: pad.name, point } : undefined;
		}
		case 'copper':
			return { net: hit.net, point };
	}
}

/**
 * The selection after the board was built again: a part stays selected while
 * the board has a part of its name, and a net while it has a net of its
 * name. A selected pad stays while a pad of its pin is there, with the net
 * that pad is in now; when the pad is gone, its net stays selected while the
 * board has it. Otherwise nothing is selected.
 */
export function keepBaseHalfBoardSelection(selection: IBaseHalfBoardSelection | undefined, board: IBaseHalfBoardBuiltData): IBaseHalfBoardSelection | undefined {
	if (!selection) {
		return undefined;
	}
	if (selection.part !== undefined) {
		return board.layout.parts.some(part => part.name === selection.part) ? selection : undefined;
	}
	const hasNet = (net: string | undefined) => net !== undefined && board.layout.nets.some(candidate => candidate.name === net);
	if (selection.pin !== undefined) {
		const pad = board.layout.pads.find(candidate => candidate.name === selection.pin);
		if (pad) {
			return pad.net === selection.net ? selection : { ...(pad.net !== undefined ? { net: pad.net } : {}), pin: selection.pin, ...(selection.point ? { point: selection.point } : {}) };
		}
		return hasNet(selection.net) ? { net: selection.net, ...(selection.point ? { point: selection.point } : {}) } : undefined;
	}
	return hasNet(selection.net) ? selection : undefined;
}

/**
 * What agents see of a board in its view (the selection agents can see): the
 * board by its path, and the part, or the net and the pin, of what is
 * selected on it, with the point that was clicked. The schematic tells the
 * same of the one selection with `view: "schematic"` and no point: a click
 * there hits no place of the board (docs/specs/schematic.md, "Pointing").
 */
export function baseHalfBoardSelectionForAgents(path: string, selection: IBaseHalfBoardSelection | undefined, view?: 'schematic'): IBaseHalfAgentSelectionBoard {
	const shown = view ? { view } : {};
	const point = !view && selection?.point ? { point: selection.point } : {};
	if (!selection) {
		return { path, board: { ...shown } };
	}
	if (selection.part !== undefined) {
		return { path, board: { part: selection.part, ...shown, ...point } };
	}
	return { path, board: { ...(selection.net !== undefined ? { net: selection.net } : {}), ...(selection.pin !== undefined ? { pin: selection.pin } : {}), ...shown, ...point } };
}

/** What the bottom of the view says of the selection: its name first, and what else is to say of it after. */
export interface IBaseHalfBoardSelectedText {
	readonly name: string;
	readonly more: readonly string[];
}

/**
 * The words at the bottom of the view: a part's name, its value, and its
 * footprint; a net's name, and for a pad its pin. A pad that no net names
 * says so after its pin.
 */
export function baseHalfBoardSelectedText(selection: IBaseHalfBoardSelection | undefined, board: IBaseHalfBoardBuiltData | undefined): IBaseHalfBoardSelectedText | undefined {
	if (!selection) {
		return undefined;
	}
	if (selection.part !== undefined) {
		const part = board?.parts.find(candidate => candidate.name === selection.part);
		return { name: selection.part, more: [part?.value, part?.footprint].filter((text): text is string => !!text) };
	}
	if (selection.net !== undefined) {
		return { name: selection.net, more: selection.pin !== undefined ? [selection.pin] : [] };
	}
	return selection.pin !== undefined ? { name: selection.pin, more: [localize('basehalf.board.padWithoutNet', "in no net")] } : undefined;
}

/** What is not right on a built board, as one line of the strip at the top of the view. */
export interface IBaseHalfBoardProblem {
	/** What tells the line from the others of its board, and finds it again after a build: its kind, and the nets and parts it is about. */
	readonly id: string;
	readonly text: string;
	/** Where on the board it is; nothing for what has no place, such as why the copper was not drawn to the end. */
	readonly at?: BaseHalfBoardVec2;
	/** The side it is on; nothing for what goes through the board. */
	readonly side?: BaseHalfBoardSide;
	/** The nets, the parts, and the pins it is about, by which the schematic finds it (docs/specs/schematic.md, "What is not right"). */
	readonly nets?: readonly string[];
	readonly parts?: readonly string[];
	readonly pins?: readonly string[];
}

function idOfFinding(finding: IBaseHalfBoardFinding): string {
	return [finding.kind, finding.nets.join(','), finding.parts.join(','), finding.side ?? ''].join('|');
}

/**
 * The lines of the strip: why the copper was not drawn to the end, when it
 * was not; then each finding of the check, in the words of the report. A net
 * that is not connected is the finding that says so; one that has no such
 * finding gets a line of its own.
 */
export function baseHalfBoardProblems(board: IBaseHalfBoardBuiltData | undefined, routing: string | undefined): IBaseHalfBoardProblem[] {
	const problems: IBaseHalfBoardProblem[] = [];
	if (routing !== undefined) {
		problems.push({ id: 'routing', text: routing });
	}
	if (!board) {
		return problems;
	}
	const seen = new Map<string, number>();
	for (const finding of board.check.findings) {
		// Two findings of one kind about the same nets and parts are told apart by their order.
		const id = idOfFinding(finding);
		const count = seen.get(id) ?? 0;
		seen.set(id, count + 1);
		problems.push({ id: count === 0 ? id : `${id}|${count}`, text: finding.message, at: finding.at, ...(finding.side ? { side: finding.side } : {}), nets: finding.nets, parts: finding.parts });
	}
	for (const net of board.check.nets) {
		if (!net.connected && !board.check.findings.some(finding => finding.kind === 'connected' && finding.nets.includes(net.name))) {
			problems.push({ id: `connected|${net.name}||`, text: localize('basehalf.board.netNotConnected', "The net \"{0}\" is not connected.", net.name) });
		}
	}
	return problems;
}

/** An error of the file as one line: where it is, on which line, and what is wrong. */
export function baseHalfBoardFileErrorLine(error: IBaseHalfBoardFileError): { readonly place: string; readonly message: string } {
	const line = localize('basehalf.board.errorLine', "line {0}", error.line);
	return { place: error.path ? `${error.path}, ${line}` : line, message: error.message };
}
