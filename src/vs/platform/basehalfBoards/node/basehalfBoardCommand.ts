/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { promises as fs } from 'fs';
import { deflateSync } from 'zlib';
import { isAbsolute, join, resolve } from '../../../base/common/path.js';
import { encodeBaseHalfWorldPng } from '../../basehalfWorlds/common/basehalfWorldPng.js';
import { IBaseHalfBoardEngine, buildBaseHalfBoard } from '../common/basehalfBoardEngine.js';
import { BaseHalfBoardSide, isBaseHalfBoardFileName } from '../common/basehalfBoardFormat.js';
import { writeBaseHalfBoardPartsList, writeBaseHalfBoardPositionsList } from '../common/basehalfBoardLists.js';
import { drawBaseHalfBoardPicture } from '../common/basehalfBoardPicture.js';
import { readBaseHalfBoard } from '../common/basehalfBoardReader.js';
import { baseHalfBoardReport } from '../common/basehalfBoardReport.js';
import { BaseHalfBoardEngineMissingError, loadBaseHalfBoardEngine } from './basehalfBoardEngineLoader.js';

/**
 * The command by which an agent runs the board engine without a window
 * (docs/specs/boards.md, "The command for agents"): `basehalf --board` with
 * one JSON object that asks to check a board, to picture it, or to write
 * what a factory takes.
 */

export interface IBaseHalfBoardCommandResult {
	/** 0 when what was asked was done and the board is `ok`; 1 otherwise. */
	readonly exitCode: number;
	/** What the command prints, as JSON. */
	readonly output: object;
}

type Request =
	| { readonly kind: 'check'; readonly file: string }
	| { readonly kind: 'picture'; readonly file: string; readonly out: string; readonly side: BaseHalfBoardSide; readonly size: readonly [number, number] }
	| { readonly kind: 'export'; readonly file: string; readonly out: string };

class RequestError extends Error { }

const USAGE = 'Give one JSON object: {"check": "<file>"}, {"picture": "<file>", "out": "<file>.png"}, or {"export": "<file>", "out": "<folder>"}.';

/** The names of the two lists that `export` writes beside the factory's files. */
export const BASEHALF_BOARD_PARTS_LIST = 'parts.csv';
export const BASEHALF_BOARD_POSITIONS_LIST = 'positions.csv';

function parseRequest(argument: string): Request {
	let value: unknown;
	try {
		value = JSON.parse(argument);
	} catch {
		throw new RequestError(`What follows --board is not JSON. ${USAGE}`);
	}
	if (typeof value !== 'object' || value === null || Array.isArray(value)) {
		throw new RequestError(USAGE);
	}
	const fields = value as Record<string, unknown>;
	const kinds = (['check', 'picture', 'export'] as const).filter(kind => Object.hasOwn(fields, kind));
	if (kinds.length !== 1) {
		throw new RequestError(USAGE);
	}
	const kind = kinds[0];
	const allowed: Record<typeof kind, readonly string[]> = { check: ['check'], picture: ['picture', 'out', 'side', 'size'], export: ['export', 'out'] };
	const unknown = Object.keys(fields).find(key => !allowed[kind].includes(key));
	if (unknown !== undefined) {
		throw new RequestError(`"${unknown}" does not go with "${kind}". Its fields are ${allowed[kind].map(key => `"${key}"`).join(', ')}.`);
	}
	const file = fields[kind];
	if (typeof file !== 'string' || !isBaseHalfBoardFileName(file)) {
		throw new RequestError(`"${kind}" names a board file, whose name ends in .board.json.`);
	}
	if (kind === 'check') {
		return { kind, file };
	}
	const out = fields['out'];
	if (kind === 'export') {
		if (typeof out !== 'string' || out.length === 0) {
			throw new RequestError('"out" names the folder to write into.');
		}
		return { kind, file, out };
	}
	if (typeof out !== 'string' || !out.toLowerCase().endsWith('.png') || out.length === '.png'.length) {
		throw new RequestError('"out" names the picture to write, a file whose name ends in .png.');
	}
	const side = fields['side'] ?? 'top';
	if (side !== 'top' && side !== 'bottom') {
		throw new RequestError('"side" is "top" or "bottom".');
	}
	const size = fields['size'] ?? [1200, 900];
	if (!Array.isArray(size) || size.length !== 2 || !size.every(length => Number.isInteger(length) && length >= 64 && length <= 4096)) {
		throw new RequestError('"size" is the width and the height of the picture, each a whole number from 64 to 4096.');
	}
	return { kind, file, out, side, size: [size[0], size[1]] };
}

/**
 * Runs what follows `--board`. Paths are taken from `cwd`, the folder the
 * command runs in. It reads the board file and writes only what `out` names.
 */
export async function runBaseHalfBoardCommand(argument: string, cwd: string): Promise<IBaseHalfBoardCommandResult> {
	let request: Request;
	try {
		request = parseRequest(argument);
	} catch (error) {
		if (error instanceof RequestError) {
			return { exitCode: 1, output: { ok: false, error: error.message } };
		}
		throw error;
	}
	const path = (name: string) => isAbsolute(name) ? name : resolve(cwd, name);
	let text: string;
	try {
		text = await fs.readFile(path(request.file), 'utf8');
	} catch (error) {
		return { exitCode: 1, output: { ok: false, error: `The board file ${request.file} cannot be read: ${(error as NodeJS.ErrnoException).code === 'ENOENT' ? 'there is no such file' : (error as Error).message}.` } };
	}
	let engine: IBaseHalfBoardEngine;
	try {
		engine = await loadBaseHalfBoardEngine();
	} catch (error) {
		if (error instanceof BaseHalfBoardEngineMissingError) {
			return { exitCode: 1, output: { ok: false, error: error.message } };
		}
		throw error;
	}
	const reading = readBaseHalfBoard(text, name => engine.footprint(name));
	if (!reading.board) {
		return { exitCode: 1, output: { ok: false, errors: reading.errors } };
	}
	const build = buildBaseHalfBoard(reading.board, engine, { now: () => performance.now() });
	const report = baseHalfBoardReport(build);
	if (request.kind === 'check') {
		return { exitCode: report.ok ? 0 : 1, output: report };
	}
	if (request.kind === 'picture') {
		const picture = drawBaseHalfBoardPicture(build.layout, build.copper, { width: request.size[0], height: request.size[1], side: request.side });
		try {
			await fs.writeFile(path(request.out), encodeBaseHalfWorldPng(picture, raw => deflateSync(raw)));
		} catch (error) {
			return { exitCode: 1, output: { ...report, written: null, error: `${request.out} cannot be written: ${(error as Error).message}.` } };
		}
		return { exitCode: report.ok ? 0 : 1, output: { ...report, written: request.out } };
	}
	if (!report.ok) {
		// A factory is given only a board that the check passed.
		const apart = report.connected.filter(net => !net.connected).length;
		const why = [
			...(report.routing ? [report.routing.replace(/\.$/, '')] : []),
			...(apart > 0 ? [`${apart} of its ${report.nets} nets ${apart === 1 ? 'is' : 'are'} not connected`] : []),
			...(report.findings.length > 0 ? [`the check has ${report.findings.length} ${report.findings.length === 1 ? 'finding' : 'findings'}`] : [])
		];
		return { exitCode: 1, output: { ...report, written: null, error: `Nothing was written, because the board is not ok: ${why.join('; ')}.` } };
	}
	const files = [
		...engine.fabricate(build.layout, build.copper),
		{ name: BASEHALF_BOARD_PARTS_LIST, text: writeBaseHalfBoardPartsList(reading.board) },
		{ name: BASEHALF_BOARD_POSITIONS_LIST, text: writeBaseHalfBoardPositionsList(reading.board) }
	];
	try {
		await fs.mkdir(path(request.out), { recursive: true });
		for (const file of files) {
			await fs.writeFile(join(path(request.out), file.name), file.text);
		}
	} catch (error) {
		return { exitCode: 1, output: { ...report, written: null, error: `${request.out} cannot be written into: ${(error as Error).message}.` } };
	}
	return { exitCode: 0, output: { ...report, written: request.out, files: files.map(file => file.name) } };
}
