/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../nls.js';

/**
 * What a run in a view of Card Detail says in words: its time, and the text a
 * serial line sent (docs/specs/board-running.md, "A run in the board view";
 * docs/specs/world-running.md, "A run in the world view"). The board view and
 * the world view both show them, so they lie in the lower of the two
 * folders.
 */

/** What a serial line of a running board sent, as far as a view keeps it. */
export interface IBaseHalfBoardSerialLine {
	/** The pin it leaves on: `U1.PD1`. */
	readonly pin: string;
	readonly baud: number;
	/** What was sent, as it was sent: the newest of it. */
	readonly text: string;
}

/** A view keeps this many characters of what a serial line sent, the newest. */
export const BASEHALF_BOARD_SERIAL_KEPT = 8000;

/** The kept lines with what was sent since: each line by its pin, in the order the pins first sent. */
export function addBaseHalfBoardSerial(lines: readonly IBaseHalfBoardSerialLine[], more: readonly IBaseHalfBoardSerialLine[]): IBaseHalfBoardSerialLine[] {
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
 * The text of a serial line as a view draws it: a new line where the board
 * sent a line feed, no carriage return, and a middle dot for every other
 * character that cannot be drawn.
 */
export function baseHalfBoardSerialShown(text: string): string {
	return text.replace(/\r/g, '').replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, '·');
}

/** What a view says above the text of a serial line: its pin and its speed. */
export function baseHalfBoardSerialLabel(line: IBaseHalfBoardSerialLine): string {
	return localize('basehalf.board.run.serialLabel', "{0}, {1} baud", line.pin, line.baud);
}

/**
 * The words of a run's time: seconds to a tenth, and from a minute on
 * minutes, seconds, and tenths; and, while the run is a tenth of a second or
 * more behind real time, how far.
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
