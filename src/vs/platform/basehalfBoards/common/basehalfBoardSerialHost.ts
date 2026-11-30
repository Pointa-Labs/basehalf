/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * Lines sent to a serial port of a board a line at a time, as a host sends a
 * printer its G-code (docs/specs/board-running.md, "A line at a time, as a
 * host sends", D190): the first when it is asked, and each after it at the
 * moment the board sends the line feed that ends a line that begins with the
 * answer's text. The runner of a board holds one for each port that is sent
 * lines so, hears what the port sends, and gives the bytes of each line to
 * the port; the command of a board, of a world, and the window's worker send
 * lines the same way. It reads no clock: what it does at a time is the
 * board's own.
 */

/** A line to send, with its number in the text or the file it is of, from 1, or its place in a list. */
export interface IBaseHalfBoardStreamLine {
	readonly line: number;
	readonly text: string;
}

/** Lines sent a line at a time from a moment on: each after the board's answer to the one before begins with `after`. */
export interface IBaseHalfBoardLinesSend {
	readonly at: number;
	readonly lines: readonly IBaseHalfBoardStreamLine[];
	/** The text a line of the board's answer begins with, as `ok`. */
	readonly after: string;
	/** The most a line waits for its answer, in seconds from when it was sent: nothing for as long as the run goes on. */
	readonly wait?: number;
	/** The path of the file the lines are of, as the request names it. */
	readonly file?: string;
	/** The receiving pin of the port, by the chip's own name (`PJ0`), or nothing for the chip's first port. */
	readonly pin?: string;
}

/** A line sent, in a report. */
export interface IBaseHalfBoardRunStreamLine {
	readonly line: number;
	readonly text: string;
	/** When it was sent, and when the line feed of its answer came, in seconds. */
	readonly at: number;
	readonly answered?: number;
	/** How many of its bytes the receiver took, where it took fewer than the line has. */
	readonly taken?: number;
}

/** What a report says of lines sent a line at a time. */
export interface IBaseHalfBoardRunStream {
	/** The port's receiving pin, as `U1.PE0`. */
	readonly pin: string;
	readonly file?: string;
	readonly after: string;
	/** How many of its lines were sent, and how many were not. */
	readonly sent: number;
	readonly unsent: number;
	/** The first lines sent. */
	readonly lines: readonly IBaseHalfBoardRunStreamLine[];
	/** The line that had no answer when the run ended, or whose wait ran out, with when it ran out. */
	readonly waiting?: { readonly line: number; readonly text: string; readonly at: number; readonly ranOut?: number };
}

/** Where lines sent a line at a time stand now, as a view tells it. */
export interface IBaseHalfBoardStreamNow {
	readonly sent: number;
	readonly lines: number;
	/** The line that waits for its answer now. */
	readonly waiting?: { readonly line: number; readonly text: string };
	/** Why no more is sent: each line was answered, a wait ran out, or the sending was stopped. */
	readonly ended?: 'answered' | 'ran out' | 'stopped';
}

/** The lines of a report's list of lines sent, at most. */
const LINES_MOST = 200;

function seconds(value: number): number {
	return Math.round(value * 1e6) / 1e6;
}

/**
 * The lines a text or a file is sent as, a line at a time: what lies between
 * two line feeds, without a carriage return before a line feed, each with
 * its number from 1. A line of nothing but spaces and tabs is not sent, since
 * most firmware answers none.
 */
export function baseHalfBoardSerialLines(text: string): IBaseHalfBoardStreamLine[] {
	const lines: IBaseHalfBoardStreamLine[] = [];
	text.split('\n').forEach((line, index) => {
		const kept = line.endsWith('\r') ? line.slice(0, -1) : line;
		if (/[^ \t]/.test(kept)) {
			lines.push({ line: index + 1, text: kept });
		}
	});
	return lines;
}

/** The lines of a list, each with its place from 1; a line of nothing but spaces and tabs is not sent. */
export function baseHalfBoardSerialListLines(list: readonly string[]): IBaseHalfBoardStreamLine[] {
	return list.flatMap((text, index) => /[^ \t]/.test(text) ? [{ line: index + 1, text }] : []);
}

/** An entry of a request's `serial` as it was written, before a file it names is read. */
export type BaseHalfBoardSerialEntry =
	| { readonly at: number; readonly pin?: string; readonly board?: string; readonly is: 'text'; readonly text: string; readonly after?: string; readonly wait?: number }
	| { readonly at: number; readonly pin?: string; readonly board?: string; readonly is: 'lines'; readonly lines: readonly string[]; readonly after?: string; readonly wait?: number }
	| { readonly at: number; readonly pin?: string; readonly board?: string; readonly is: 'file'; readonly file: string; readonly after?: string; readonly wait?: number };

/** The character of a text that is no byte, by its code above 255, or nothing. */
export function baseHalfBoardWideCharacter(text: string): string | undefined {
	return [...text].find(letter => letter.charCodeAt(0) > 0xff || letter.length > 1);
}

/**
 * Reads an entry of a request's `serial` (docs/specs/board-running.md, "A
 * line at a time, as a host sends"): its time, its port's pin as `PART.PIN`,
 * for a world its board's object, one of `text`, `lines`, and `file`, and a
 * line at a time `after` an answer, with `wait`. Answers the entry, or the
 * words of what is wrong with it.
 */
export function readBaseHalfBoardSerialEntry(one: unknown, world: boolean): { readonly entry: BaseHalfBoardSerialEntry; readonly problem?: undefined } | { readonly entry?: undefined; readonly problem: string } {
	const example = world ? '[{"board": "pcb", "at": 0.2, "text": "go\\n"}]' : '[{"at": 0.2, "text": "on\\n"}]';
	const shape = world
		? `"serial" is a list of texts sent to a board's serial input, each with the board's object, when, in seconds, and the text: ${example}.`
		: `"serial" is a list of texts sent to the microcontroller's serial input, each with when, in seconds: ${example}.`;
	const fields = typeof one === 'object' && one !== null && !Array.isArray(one) ? one as Record<string, unknown> : undefined;
	if (!fields || typeof fields['at'] !== 'number' || !(fields['at'] >= 0) || (world && fields['board'] !== undefined && typeof fields['board'] !== 'string')) {
		return { problem: shape };
	}
	const at = fields['at'] as number;
	const known = world ? ['board', 'at', 'text', 'lines', 'file', 'after', 'wait', 'pin'] : ['at', 'text', 'lines', 'file', 'after', 'wait', 'pin'];
	const unknown = Object.keys(fields).find(key => !known.includes(key));
	if (unknown !== undefined) {
		return { problem: `"${unknown}" is no field of a text of "serial": its fields are ${known.map(key => `"${key}"`).join(', ')}.` };
	}
	const pin = fields['pin'];
	if (pin !== undefined && (typeof pin !== 'string' || pin.indexOf('.') <= 0)) {
		return { problem: `"pin" of a text of "serial" is the receiving pin of one of the microcontroller's serial ports, as "PART.PIN": {${world ? '"board": "pcb", ' : ''}"at": 0.2, "text": "on\\n", "pin": "U1.PJ0"}.` };
	}
	const forms = (['text', 'lines', 'file'] as const).filter(form => fields[form] !== undefined);
	if (forms.length !== 1) {
		return { problem: `A text of "serial" gives one of "text", the text itself, "lines", a list of lines, and "file", a file of text from the folder the command runs in${forms.length > 1 ? `, and this one gives ${forms.map(form => `"${form}"`).join(' and ')}` : ''}.` };
	}
	const after = fields['after'];
	if (after !== undefined && (typeof after !== 'string' || after.length === 0 || /[\r\n]/.test(after))) {
		return { problem: '"after" is the text a line of the board\'s answer begins with, as "ok", after which the next line is sent: a text of one line, not empty.' };
	}
	const wait = fields['wait'];
	if (wait !== undefined && (typeof wait !== 'number' || !(wait > 0) || !Number.isFinite(wait))) {
		return { problem: '"wait" is the most a line waits for its answer, in seconds from when it was sent: a number above 0.' };
	}
	if (wait !== undefined && after === undefined) {
		return { problem: '"wait" is how long a line sent a line at a time waits for its answer, and goes with "after", the text the answer begins with.' };
	}
	const common = { at, ...typeof pin === 'string' ? { pin } : {}, ...world && typeof fields['board'] === 'string' ? { board: fields['board'] } : {}, ...typeof after === 'string' ? { after } : {}, ...typeof wait === 'number' ? { wait } : {} };
	const form = forms[0];
	if (form === 'text') {
		const text = fields['text'];
		if (typeof text !== 'string' || text.length === 0) {
			return { problem: shape };
		}
		const wide = baseHalfBoardWideCharacter(text);
		if (wide !== undefined) {
			return { problem: `"serial" sends each character as one byte, by its code, and "${wide}" in ${JSON.stringify(text)} has a code above 255.` };
		}
		return { entry: { ...common, is: 'text', text } };
	}
	if (form === 'lines') {
		const lines = fields['lines'];
		if (!Array.isArray(lines) || lines.length === 0 || !lines.every(line => typeof line === 'string')) {
			return { problem: '"lines" of "serial" is a list of the lines sent, each a text without its line feed: ["G28", "G1 Z5 F600"].' };
		}
		const broken = (lines as string[]).find(line => /[\r\n]/.test(line));
		if (broken !== undefined) {
			return { problem: `A line of "lines" is one line, without its line feed, and ${JSON.stringify(broken)} holds a line feed or a carriage return: give each line apart.` };
		}
		const wide = (lines as string[]).map(baseHalfBoardWideCharacter).find(letter => letter !== undefined);
		if (wide !== undefined) {
			return { problem: `"serial" sends each character as one byte, by its code, and "${wide}" in "lines" has a code above 255.` };
		}
		return { entry: { ...common, is: 'lines', lines: lines as string[] } };
	}
	const file = fields['file'];
	if (typeof file !== 'string' || file.length === 0) {
		return { problem: '"file" of "serial" is the path of a file of text, from the folder the command runs in: "job.gcode".' };
	}
	return { entry: { ...common, is: 'file', file } };
}

/** The most bytes a file sent to a serial port may have: 16 MiB, more than a run of 600 s sends at 115,200 baud. */
export const BASEHALF_BOARD_SERIAL_FILE_MOST = 16 * 1024 * 1024;

/**
 * Lines sent to one port a line at a time, while a run goes: the first when
 * it starts, and each after it when the board's answer to the one before
 * comes; or none more, where a line's wait ran out or the sending was
 * stopped.
 */
export class BaseHalfBoardSerialHost {

	private next = 0;
	private sentCount = 0;
	private readonly kept: { readonly line: number; readonly text: string; readonly at: number; readonly sending: { readonly taken: number }; answered?: number }[] = [];
	/** The line that waits for its answer, with when it was sent, and the entry of it that the report keeps. */
	private waitingFor: { readonly line: number; readonly text: string; readonly at: number; readonly bytes: number; readonly sending: { readonly taken: number } } | undefined;
	private endedBy: IBaseHalfBoardStreamNow['ended'];
	private ranOutAt: number | undefined;

	/**
	 * `pin` is the port's receiving pin as a report says it, `U1.PE0`; `put`
	 * gives a line's bytes to the port at the moment it is called, and answers
	 * what counts the bytes its receiver takes; `found` is told of a wait that
	 * ran out, at its moment, in words.
	 */
	constructor(
		private readonly request: IBaseHalfBoardLinesSend,
		readonly pin: string,
		private readonly put: (text: string) => { readonly taken: number },
		private readonly found: (at: number, message: string) => void
	) { }

	/** Sends the first line, at a moment. */
	start(at: number): void {
		this.sendNext(at);
	}

	private sendNext(at: number): void {
		const line = this.request.lines[this.next];
		if (!line) {
			this.endedBy = 'answered';
			this.waitingFor = undefined;
			return;
		}
		this.next++;
		this.sentCount++;
		const text = `${line.text}\n`;
		const sending = this.put(text);
		this.waitingFor = { line: line.line, text: line.text, at, bytes: text.length, sending };
		if (this.kept.length < LINES_MOST) {
			this.kept.push({ line: line.line, text: line.text, at, sending });
		}
	}

	/** Whether lines are still to be sent or answered. */
	get going(): boolean {
		return this.endedBy === undefined;
	}

	/** When the wait of the line that waits runs out, where it has a wait and the sending goes on. */
	get deadline(): number | undefined {
		return this.going && this.waitingFor && this.request.wait !== undefined ? this.waitingFor.at + this.request.wait : undefined;
	}

	/**
	 * The board sent a line on the port, at a moment: the line that waits is
	 * answered where it begins with the answer's text, and the next is sent at
	 * once. An answer after its wait ran out counts for nothing.
	 */
	answer(line: string, at: number): void {
		const waiting = this.waitingFor;
		if (!this.going || !waiting || !line.startsWith(this.request.after)) {
			return;
		}
		const deadline = this.deadline;
		if (deadline !== undefined && at > deadline) {
			this.runOut(deadline);
			return;
		}
		const entry = this.kept.find(each => each.sending === waiting.sending);
		if (entry) {
			entry.answered = at;
		}
		this.waitingFor = undefined;
		this.sendNext(at);
	}

	/** The wait of the line that waits ran out, at its moment: no line after it is sent, and that is found. */
	runOut(at: number): void {
		const waiting = this.waitingFor;
		if (!this.going || !waiting) {
			return;
		}
		this.endedBy = 'ran out';
		this.ranOutAt = at;
		const unsent = this.request.lines.length - this.sentCount;
		const of = this.request.file ?? 'the lines';
		const after = unsent === 0 ? 'it was the last of them' : `the ${unsent} ${unsent === 1 ? 'line' : 'lines'} after it ${unsent === 1 ? 'was' : 'were'} not sent`;
		this.found(at, `Line ${waiting.line} of ${of}, ${JSON.stringify(waiting.text)}, was sent to ${this.pin} at ${seconds(waiting.at)} s, and no line that begins with ${JSON.stringify(this.request.after)} came back within ${this.request.wait} s: ${after}. A firmware that answers each line it takes with a line that begins so, or a longer "wait", lets them go.`);
	}

	/** No more is sent, as a person stops the sending. */
	stop(): void {
		if (this.going) {
			this.endedBy = 'stopped';
		}
	}

	/** Where the sending stands now. */
	now(): IBaseHalfBoardStreamNow {
		const waiting = this.waitingFor;
		return {
			sent: this.sentCount, lines: this.request.lines.length,
			...waiting && this.endedBy !== 'answered' ? { waiting: { line: waiting.line, text: waiting.text } } : {},
			...this.endedBy ? { ended: this.endedBy } : {}
		};
	}

	/** What the report says of the lines. */
	report(): IBaseHalfBoardRunStream {
		const waiting = this.waitingFor;
		return {
			pin: this.pin,
			...this.request.file !== undefined ? { file: this.request.file } : {},
			after: this.request.after,
			sent: this.sentCount,
			unsent: this.request.lines.length - this.sentCount,
			lines: this.kept.map(each => ({
				line: each.line, text: each.text, at: seconds(each.at),
				...each.answered !== undefined ? { answered: seconds(each.answered) } : {},
				...each.sending.taken < each.text.length + 1 ? { taken: each.sending.taken } : {}
			})),
			...waiting ? { waiting: { line: waiting.line, text: waiting.text, at: seconds(waiting.at), ...this.ranOutAt !== undefined ? { ranOut: seconds(this.ranOutAt) } : {} } } : {}
		};
	}
}
