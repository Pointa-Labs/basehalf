/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { promises as fs } from 'fs';
import { hasKey } from '../../../base/common/types.js';
import { IBaseHalfBoardSend } from '../common/basehalfBoardRun.js';
import { BASEHALF_BOARD_SERIAL_FILE_MOST, BaseHalfBoardSerialEntry, IBaseHalfBoardLinesSend, baseHalfBoardSerialLines, baseHalfBoardSerialListLines, baseHalfBoardWideCharacter } from '../common/basehalfBoardSerialHost.js';

/**
 * What the entries of a request's `serial` send, with the files they name
 * read from the folder the command runs in (docs/specs/board-running.md, "A
 * line at a time, as a host sends", D190): a text at a time, or lines a line
 * at a time after each answer. The command of a board and of a world take
 * it; the pin of each is as the request writes it, `PART.PIN`.
 */
export async function readBaseHalfBoardSerialSends(entries: readonly BaseHalfBoardSerialEntry[], path: (name: string) => string): Promise<{ readonly sends: readonly ((IBaseHalfBoardSend | IBaseHalfBoardLinesSend) & { readonly board?: string })[]; readonly problem?: undefined } | { readonly sends?: undefined; readonly problem: string }> {
	const sends: ((IBaseHalfBoardSend | IBaseHalfBoardLinesSend) & { readonly board?: string })[] = [];
	for (const entry of entries) {
		const common = { at: entry.at, ...entry.pin !== undefined ? { pin: entry.pin } : {}, ...entry.board !== undefined ? { board: entry.board } : {} };
		const host = entry.after !== undefined ? { after: entry.after, ...entry.wait !== undefined ? { wait: entry.wait } : {} } : undefined;
		if (entry.is === 'text') {
			sends.push(host ? { ...common, ...host, lines: baseHalfBoardSerialLines(entry.text) } : { ...common, text: entry.text });
			continue;
		}
		if (entry.is === 'lines') {
			sends.push(host ? { ...common, ...host, lines: baseHalfBoardSerialListLines(entry.lines) } : { ...common, text: entry.lines.map(line => `${line}\n`).join('') });
			continue;
		}
		let text: string;
		try {
			const stat = await fs.stat(path(entry.file));
			if (stat.size > BASEHALF_BOARD_SERIAL_FILE_MOST) {
				return { problem: `The file ${entry.file} of "serial" has ${stat.size} bytes, and a file sent to a serial port has ${BASEHALF_BOARD_SERIAL_FILE_MOST} at most.` };
			}
			text = await fs.readFile(path(entry.file), 'utf8');
		} catch (error) {
			return { problem: `The file ${entry.file} of "serial" cannot be read: ${(error as NodeJS.ErrnoException).code === 'ENOENT' ? 'there is no such file' : (error as Error).message}.` };
		}
		const wide = baseHalfBoardWideCharacter(text);
		if (wide !== undefined) {
			return { problem: `"serial" sends each character as one byte, by its code, and "${wide}" in the file ${entry.file} has a code above 255.` };
		}
		sends.push(host ? { ...common, ...host, file: entry.file, lines: baseHalfBoardSerialLines(text) } : { ...common, text });
	}
	return { sends };
}

/**
 * The words of a second entry that sends lines a line at a time to one port,
 * by the port's receiving pin as `U1.PE0` that each entry goes to, with its
 * board's object for a world; nothing where each port is sent one.
 */
export function baseHalfBoardSecondStream(sends: readonly ((IBaseHalfBoardSend | IBaseHalfBoardLinesSend) & { readonly board?: string })[], portOf: (send: (IBaseHalfBoardSend | IBaseHalfBoardLinesSend) & { readonly board?: string }) => string): string | undefined {
	const ports = new Set<string>();
	for (const send of sends) {
		if (!hasKey(send, { lines: true })) {
			continue;
		}
		const port = portOf(send);
		if (ports.has(port)) {
			return `"serial" sends lines a line at a time to ${port} twice: a port takes one file or list of lines so in a run, so give them as one.`;
		}
		ports.add(port);
	}
	return undefined;
}
