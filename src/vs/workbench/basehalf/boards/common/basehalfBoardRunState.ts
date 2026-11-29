/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../nls.js';
import { BaseHalfBoardSide, BaseHalfBoardVec2 } from '../../../../platform/basehalfBoards/common/basehalfBoardFormat.js';
import { isInBaseHalfBoardPolygon } from '../../../../platform/basehalfBoards/common/basehalfBoardGeometry.js';
import { IBaseHalfBoardRunnerFinding } from '../../../../platform/basehalfBoards/common/basehalfBoardRun.js';
import { baseHalfBoardPlaceMiddle } from './basehalfBoardDrawing.js';
import { IBaseHalfBoardProblem } from './basehalfBoardViewState.js';
import { IBaseHalfBoardBuiltData, IBaseHalfBoardRunSerialData, IBaseHalfBoardRunUnknownData } from './basehalfBoardWorkerProtocol.js';

/**
 * What the board view holds of a run (docs/specs/board-running.md, "A run in
 * the board view"): whether its board can be run, which button a pointer is
 * on, where a finding of the run is, the text the board sent, and the words
 * of its time.
 */

/**
 * What of a board its view runs, with the files of the run as the board
 * file writes them: its microcontroller with the firmware file its model
 * names, the netlist files its logic parts name, or both.
 */
export interface IBaseHalfBoardRunnable {
	/** The microcontroller and its firmware file: nothing for a board that runs logic alone. */
	readonly chip?: string;
	readonly firmware?: string;
	/** The netlist files of its logic parts, each once, in the order of the file. */
	readonly netlists: readonly string[];
}

/**
 * What of a board its view runs: a board with a microcontroller that names
 * its firmware, with logic, or with both. Nothing for a board with neither,
 * and for one whose microcontroller names no firmware, with logic or
 * without.
 */
export function baseHalfBoardRunnable(board: IBaseHalfBoardBuiltData | undefined): IBaseHalfBoardRunnable | undefined {
	const chip = board?.parts.find(part => part.model === 'chip');
	const netlists = [...new Set(board?.parts.flatMap(part => part.model === 'logic' && part.netlist !== undefined ? [part.netlist] : []))];
	if (chip ? chip.firmware === undefined : netlists.length === 0) {
		return undefined;
	}
	return { ...(chip ? { chip: chip.name, firmware: chip.firmware } : {}), netlists };
}

/**
 * The button of the side that is looked at whose place holds a point, also
 * where a pad of it lies there: the last of the file where the places of
 * several do, as it is drawn over the others.
 */
export function baseHalfBoardButtonAt(board: IBaseHalfBoardBuiltData, side: BaseHalfBoardSide, point: BaseHalfBoardVec2): string | undefined {
	const buttons = new Set(board.parts.filter(part => part.model === 'button').map(part => part.name));
	for (let index = board.layout.parts.length - 1; index >= 0; index--) {
		const part = board.layout.parts[index];
		if (part.side === side && buttons.has(part.name) && isInBaseHalfBoardPolygon(point, part.body)) {
			return part.name;
		}
	}
	return undefined;
}

/**
 * The findings of a run as lines of the view's strip, each with its place:
 * a finding at a pin at the pad of that pin; one at a part on the middle of
 * the part; a conflict at the pad of the microcontroller's pin among the
 * pins that hold the net, and at the first of them that has a pad when the
 * microcontroller is none of them. A finding whose pad the board does not
 * have is a line without a place.
 */
export function baseHalfBoardRunProblems(board: IBaseHalfBoardBuiltData | undefined, chip: string | undefined, findings: readonly IBaseHalfBoardRunnerFinding[]): IBaseHalfBoardProblem[] {
	return findings.map(finding => {
		const problem = { id: `run|${finding.kind}|${finding.where}`, text: finding.message };
		if (!board) {
			return problem;
		}
		if (finding.pins.length === 0) {
			const part = board.layout.parts.find(candidate => candidate.name === finding.where);
			return part ? { ...problem, at: baseHalfBoardPlaceMiddle(part.body), side: part.side } : problem;
		}
		const ofChip = (pin: string) => chip !== undefined && pin.startsWith(`${chip}.`);
		for (const pin of [...finding.pins.filter(ofChip), ...finding.pins.filter(pin => !ofChip(pin))]) {
			// A pin is named as the file names it, or by the number of its pad.
			const pad = board.layout.pads.find(candidate => candidate.name === pin) ?? board.layout.pads.find(candidate => `${candidate.part}.${candidate.pin}` === pin);
			if (pad) {
				return { ...problem, at: pad.at, ...(pad.sides.length === 1 ? { side: pad.sides[0] } : {}) };
			}
		}
		return problem;
	});
}

/**
 * What a run says of the logic parts whose outputs are not known, as lines
 * of the view's strip that are no findings: how many of a part's outputs
 * are not known, and why in the runner's sentence, with the middle of the
 * part as the place a click shows. A part the board does not have is a line
 * without a place.
 */
export function baseHalfBoardRunUnknownLines(board: IBaseHalfBoardBuiltData | undefined, unknown: readonly IBaseHalfBoardRunUnknownData[]): IBaseHalfBoardProblem[] {
	return unknown.map(each => {
		const line = {
			id: `run|not known|${each.part}`,
			text: each.outputs === 1
				? localize('basehalf.board.run.unknownOutput', "1 output of \"{0}\" is not known. {1}", each.part, each.why)
				: localize('basehalf.board.run.unknownOutputs', "{0} outputs of \"{1}\" are not known. {2}", each.outputs, each.part, each.why)
		};
		const part = board?.layout.parts.find(candidate => candidate.name === each.part);
		return part ? { ...line, at: baseHalfBoardPlaceMiddle(part.body), side: part.side } : line;
	});
}

/** What a serial line of a running board sent, as far as the view keeps it. */
export interface IBaseHalfBoardSerialLine {
	/** The pin it leaves on: `U1.PD1`. */
	readonly pin: string;
	readonly baud: number;
	/** What was sent, as it was sent: the newest of it. */
	readonly text: string;
}

/** The view keeps this many characters of what a serial line sent, the newest. */
export const BASEHALF_BOARD_SERIAL_KEPT = 8000;

/** The kept lines with what was sent since: each line by its pin, in the order the pins first sent. */
export function addBaseHalfBoardSerial(lines: readonly IBaseHalfBoardSerialLine[], more: readonly IBaseHalfBoardRunSerialData[]): IBaseHalfBoardSerialLine[] {
	const next = [...lines];
	for (const sent of more) {
		const index = next.findIndex(line => line.pin === sent.pin);
		const text = ((index >= 0 ? next[index].text : '') + sent.text).slice(-BASEHALF_BOARD_SERIAL_KEPT);
		if (index >= 0) {
			next[index] = { pin: sent.pin, baud: sent.baud, text };
		} else {
			next.push({ pin: sent.pin, baud: sent.baud, text });
		}
	}
	return next;
}

/**
 * The text of a serial line as the view draws it: a new line where the board
 * sent a line feed, no carriage return, and a middle dot for every other
 * character that cannot be drawn.
 */
export function baseHalfBoardSerialShown(text: string): string {
	return text.replace(/\r/g, '').replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, '·');
}

/** What the view says above the text of a serial line: its pin and its speed. */
export function baseHalfBoardSerialLabel(line: IBaseHalfBoardSerialLine): string {
	return localize('basehalf.board.run.serialLabel', "{0}, {1} baud", line.pin, line.baud);
}

/**
 * The words of a running board's time: seconds to a tenth, and from a minute
 * on minutes, seconds, and tenths; and, while the board is a tenth of a
 * second or more behind real time, how far.
 */
export function baseHalfBoardRunTimeText(time: number, behind: number): string {
	// A tenth that has not passed is not shown.
	const tenths = Math.floor(time * 10 + 1e-6);
	const shown = tenths < 600
		? localize('basehalf.board.run.seconds', "{0} s", (tenths / 10).toFixed(1))
		: localize('basehalf.board.run.minutes', "{0}:{1}", Math.floor(tenths / 600), ((tenths % 600) / 10).toFixed(1).padStart(4, '0'));
	return behind >= 0.1 ? localize('basehalf.board.run.behind', "{0}, {1} s behind", shown, behind.toFixed(1)) : shown;
}

/** What stands in place of the time for a board whose microcontroller has no supply. */
export function baseHalfBoardNoPowerText(): string {
	return localize('basehalf.board.run.noPower', "No power");
}
