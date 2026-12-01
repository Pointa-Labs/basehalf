/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { promises as fs } from 'fs';
import { deflateSync } from 'zlib';
import { basename, dirname, isAbsolute, join, resolve } from '../../../base/common/path.js';
import { baseHalfWorldSetNumbers } from '../../basehalfWorlds/common/basehalfWorldExpressions.js';
import { encodeBaseHalfWorldPng } from '../../basehalfWorlds/common/basehalfWorldPng.js';
import { BASEHALF_BOARD_CHIP_PINS, BASEHALF_BOARD_CHIPS } from '../common/basehalfBoardCircuit.js';
import { baseHalfBoardCircuitOf } from '../common/basehalfBoardCircuitOf.js';
import { baseHalfBoardCopperAt } from '../common/basehalfBoardCopperAt.js';
import { IBaseHalfBoardEngine, buildBaseHalfBoard } from '../common/basehalfBoardEngine.js';
import { readBaseHalfBoardEeprom, readBaseHalfBoardFirmwareFile } from '../common/basehalfBoardFirmware.js';
import { describeBaseHalfBoardFootprint } from '../common/basehalfBoardFootprintDescription.js';
import { BASEHALF_BOARD_ROUTING_TIME, BASEHALF_BOARD_ROUTING_TIME_MOST, BaseHalfBoardSide, IBaseHalfBoardFootprint, isBaseHalfBoardFileName } from '../common/basehalfBoardFormat.js';
import { BASEHALF_BOARD_KICAD_BOARD_SUFFIX, BASEHALF_BOARD_KICAD_PROJECT_SUFFIX, BASEHALF_BOARD_KICAD_RULES_SUFFIX, baseHalfBoardKicadSideRules, isBaseHalfBoardKicadBoardName, writeBaseHalfBoardKicadBoard, writeBaseHalfBoardKicadProject, writeBaseHalfBoardKicadRules } from '../common/basehalfBoardKicadBoard.js';
import { isBaseHalfBoardKicadFootprintName, readBaseHalfBoardKicadFootprint } from '../common/basehalfBoardKicadFootprint.js';
import { baseHalfBoardNamedFiles } from '../common/basehalfBoardPartFiles.js';
import { writeBaseHalfBoardPartsList, writeBaseHalfBoardPositionsList } from '../common/basehalfBoardLists.js';
import { drawBaseHalfBoardFootprintPicture, drawBaseHalfBoardPicture } from '../common/basehalfBoardPicture.js';
import { baseHalfBoardElectricalOf } from '../common/basehalfBoardRatings.js';
import { readBaseHalfBoardAmbient } from '../common/basehalfBoardGiven.js';
import { readBaseHalfBoard } from '../common/basehalfBoardReader.js';
import { baseHalfBoardReport } from '../common/basehalfBoardReport.js';
import { BASEHALF_SCHEMATIC_PICTURE_MOST, baseHalfBoardSchematicPictureSize, drawBaseHalfBoardSchematicPicture, writeBaseHalfBoardSchematicSvg } from '../common/basehalfBoardSchematicPicture.js';
import { layOutBaseHalfBoardSchematic } from '../common/basehalfBoardSchematicLayout.js';
import { BASEHALF_BOARD_RUN_EDGES_MOST, BASEHALF_BOARD_RUN_LONGEST, BASEHALF_BOARD_RUN_SAMPLES_ASKED_MOST, BASEHALF_BOARD_RUN_SERIAL_REPORT_MOST, baseHalfBoardClockEdges, baseHalfBoardRunLeastEvery, IBaseHalfBoardPress, IBaseHalfBoardRunReport, runBaseHalfBoard } from '../common/basehalfBoardRun.js';
import { drawBaseHalfBoardDisplayPicture } from '../common/basehalfBoardDisplay.js';
import { IBaseHalfBoardDisplayPicture, readBaseHalfBoardRunPictures, readBaseHalfBoardRunSense, readBaseHalfBoardRunTimes } from '../common/basehalfBoardRunSense.js';
import { BaseHalfBoardSerialEntry, readBaseHalfBoardSerialEntry } from '../common/basehalfBoardSerialHost.js';
import { BaseHalfBoardEngineMissingError, loadBaseHalfBoardEngine } from './basehalfBoardEngineLoader.js';
import { baseHalfBoardSecondStream, readBaseHalfBoardSerialSends } from './basehalfBoardSerialFiles.js';
import { gatherBaseHalfWorldShared } from '../../basehalfWorlds/common/basehalfWorldShared.js';
import { BASEHALF_BOARD_NOTHING_TO_RUN, BaseHalfBoardNetlistFile, baseHalfBoardNetlistFiles, readBaseHalfBoardNetlists } from '../common/basehalfBoardRunFiles.js';

/**
 * The command by which an agent runs the board engine without a window
 * (docs/specs/boards.md, "The command for agents"): `basehalf --board` with
 * one JSON object that asks to check a board, to picture it, to write what
 * a factory takes, to say what a footprint is, or to list the footprints.
 */

export interface IBaseHalfBoardCommandResult {
	/** 0 when what was asked was done and the board is `ok`; 1 otherwise. */
	readonly exitCode: number;
	/** What the command prints, as JSON. */
	readonly output: object;
}

type Size = readonly [number, number];

type Request =
	| { readonly kind: 'check'; readonly file: string; readonly time: number | undefined }
	| { readonly kind: 'picture'; readonly file: string; readonly out: string; readonly side: BaseHalfBoardSide; readonly size: Size; readonly region: readonly [number, number, number, number] | undefined; readonly nets: boolean }
	| { readonly kind: 'export'; readonly file: string; readonly out: string }
	| { readonly kind: 'schematic'; readonly file: string; readonly out: string; readonly size: Size | undefined; readonly region: readonly [number, number, number, number] | undefined }
	| { readonly kind: 'footprint'; readonly footprint: string | object; readonly out: string | undefined; readonly size: Size }
	| { readonly kind: 'footprints' }
	| { readonly kind: 'run'; readonly file: string; readonly for: number; readonly firmware: string | undefined; readonly eeprom: string | undefined; readonly presses: readonly IBaseHalfBoardPress[]; readonly watch: readonly string[]; readonly serial: readonly BaseHalfBoardSerialEntry[]; readonly analog: ReadonlyMap<string, number>; readonly set: ReadonlyMap<string, number> | undefined; readonly ambient: number | ((at: number) => number) | undefined; readonly every: number | undefined; readonly sense: unknown; readonly pictures: unknown; readonly time: unknown };

class RequestError extends Error { }

/** Names in words: "a", "a and b", "a, b, and c". */
function listed(names: readonly string[]): string {
	return names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
}

const USAGE = 'Give one JSON object: {"check": "<file>"}, {"picture": "<file>", "out": "<file>.png"}, {"schematic": "<file>", "out": "<file>.png"}, {"export": "<file>", "out": "<folder>"}, {"footprint": "<name>"}, {"footprints": true}, or {"run": "<file>"}.';

/** The names of the two lists that `export` writes beside the factory's files. */
export const BASEHALF_BOARD_PARTS_LIST = 'parts.csv';
export const BASEHALF_BOARD_POSITIONS_LIST = 'positions.csv';

const KINDS = ['check', 'picture', 'schematic', 'export', 'footprint', 'footprints', 'run'] as const;
const FIELDS: Readonly<Record<typeof KINDS[number], readonly string[]>> = {
	check: ['check', 'time'],
	picture: ['picture', 'out', 'side', 'size', 'region', 'nets'],
	schematic: ['schematic', 'out', 'size', 'region'],
	export: ['export', 'out'],
	footprint: ['footprint', 'out', 'size'],
	footprints: ['footprints'],
	run: ['run', 'for', 'firmware', 'eeprom', 'press', 'watch', 'serial', 'analog', 'set', 'ambient', 'every', 'sense', 'pictures', 'time']
};

function pictureName(out: unknown): string {
	if (typeof out !== 'string' || !out.toLowerCase().endsWith('.png') || out.length === '.png'.length) {
		throw new RequestError('"out" names the picture to write, a file whose name ends in .png.');
	}
	return out;
}

function pictureSize(value: unknown): Size {
	const size = value ?? [1200, 900];
	if (!Array.isArray(size) || size.length !== 2 || !size.every(length => Number.isInteger(length) && length >= 64 && length <= 4096)) {
		throw new RequestError('"size" is the width and the height of the picture, each a whole number from 64 to 4096.');
	}
	return [size[0], size[1]];
}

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
	const kinds = KINDS.filter(kind => Object.hasOwn(fields, kind));
	if (kinds.length !== 1) {
		throw new RequestError(USAGE);
	}
	const kind = kinds[0];
	const unknown = Object.keys(fields).find(key => !FIELDS[kind].includes(key));
	if (unknown !== undefined) {
		throw new RequestError(`"${unknown}" does not go with "${kind}". Its fields are ${FIELDS[kind].map(key => `"${key}"`).join(', ')}.`);
	}
	if (kind === 'footprints') {
		if (fields[kind] !== true) {
			throw new RequestError('"footprints" is true: it lists the families of footprints the library reads.');
		}
		return { kind };
	}
	if (kind === 'footprint') {
		const footprint = fields[kind];
		if (!(typeof footprint === 'string' && footprint.length > 0) && !(typeof footprint === 'object' && footprint !== null && !Array.isArray(footprint))) {
			throw new RequestError('"footprint" is the name of a footprint in quotes, such as "soic8", or an object with its "pads".');
		}
		return { kind, footprint, out: fields['out'] === undefined ? undefined : pictureName(fields['out']), size: pictureSize(fields['size']) };
	}
	const file = fields[kind];
	if (typeof file !== 'string' || !isBaseHalfBoardFileName(file)) {
		throw new RequestError(`"${kind}" names a board file, whose name ends in .board.json.`);
	}
	if (kind === 'check') {
		// The time the drawing of the copper is given, in seconds: a board whose copper is drawn within it has the same copper
		// whatever time it was given, so a dense board may be given more (D195).
		const time = fields['time'];
		if (time !== undefined && !(typeof time === 'number' && time >= 1 && time <= BASEHALF_BOARD_ROUTING_TIME_MOST / 1000)) {
			throw new RequestError(`"time" is how long the drawing of the copper is given, in seconds: from 1 to ${BASEHALF_BOARD_ROUTING_TIME_MOST / 1000}; it is ${BASEHALF_BOARD_ROUTING_TIME / 1000} unless given. A board whose copper is drawn within it has the same copper whatever time it is given.`);
		}
		return { kind, file, time: time as number | undefined };
	}
	if (kind === 'run') {
		const time = fields['for'] ?? 1;
		if (typeof time !== 'number' || !(time > 0) || time > BASEHALF_BOARD_RUN_LONGEST) {
			throw new RequestError(`"for" is how long the board runs, in seconds of the microcontroller's own time: more than 0 and at most ${BASEHALF_BOARD_RUN_LONGEST}.`);
		}
		const firmware = fields['firmware'];
		// Intel HEX for an AVR chip, a UF2 file or a binary image for an RP2040 (D208), which the chip's kind holds it to.
		if (firmware !== undefined && (typeof firmware !== 'string' || !/\.(hex|uf2|bin)$/i.test(firmware))) {
			throw new RequestError('"firmware" names the firmware file to run: an Intel HEX file, whose name ends in .hex, for an AVR chip, or a UF2 file (.uf2) or a binary image (.bin) for an RP2040.');
		}
		// What the chip's EEPROM holds, in place of what its model names (D212).
		const eeprom = fields['eeprom'];
		if (eeprom !== undefined && (typeof eeprom !== 'string' || !/\.(eep|hex)$/i.test(eeprom))) {
			throw new RequestError('"eeprom" names the file an AVR chip\'s EEPROM is written from: an Intel HEX file, whose name ends in .eep or .hex, as the Arduino command line writes <sketch>.ino.eep beside the firmware.');
		}
		const press = fields['press'] ?? [];
		const pressed = (one: unknown): one is { part: string; at: number; for: number } => typeof one === 'object' && one !== null
			&& typeof (one as { part?: unknown }).part === 'string' && typeof (one as { at?: unknown }).at === 'number' && (one as { at: number }).at >= 0
			&& typeof (one as { for?: unknown }).for === 'number' && (one as { for: number }).for > 0;
		if (!Array.isArray(press) || !press.every(pressed)) {
			throw new RequestError('"press" is a list of presses of buttons, each with the part, when, and for how long, in seconds: [{"part": "SW1", "at": 0.5, "for": 0.1}].');
		}
		const watch = fields['watch'] ?? [];
		if (!Array.isArray(watch) || watch.length > 32 || !watch.every(one => typeof one === 'string' && one.length > 0)) {
			throw new RequestError('"watch" is what is watched as it changes, 32 names at most: nets by their names, and signals of logic as "PART.signal": ["LED", "U3.count"].');
		}
		// Each text of "serial": a text at a time, or a file or lines a line at a time after each answer (D190).
		const serialField = fields['serial'] ?? [];
		if (!Array.isArray(serialField)) {
			throw new RequestError('"serial" is a list of texts sent to the microcontroller\'s serial input, each with when, in seconds: [{"at": 0.2, "text": "on\\n"}].');
		}
		const serial = serialField.map(one => {
			const read = readBaseHalfBoardSerialEntry(one, false);
			if (!read.entry) {
				throw new RequestError(read.problem);
			}
			return read.entry;
		});
		const analog = fields['analog'] ?? {};
		if (typeof analog !== 'object' || analog === null || Array.isArray(analog) || !Object.values(analog).every(volts => typeof volts === 'number' && volts >= 0 && Number.isFinite(volts))) {
			throw new RequestError('"analog" gives voltages to pins the microcontroller measures, each as "PART.PIN" with its volts, 0 or more: {"U1.PC0": 1.65}.');
		}
		// Other numbers for parameters of the board file, for this run, as a world's "set" gives them.
		let set: Map<string, number> | undefined;
		const setField = fields['set'];
		if (setField !== undefined) {
			// A number, or an expression of numbers in quotes (D195).
			const numbers = baseHalfWorldSetNumbers(setField);
			if (numbers.wrong !== undefined) {
				throw new RequestError(`"set" gives parameters of the board file other numbers for this run, each a number or an expression of numbers in quotes, such as {"ldr": 200000, "tilt": "0.5 + 0.1 * sin(5)"}.${numbers.wrong}`);
			}
			set = numbers.set;
		}
		// The air around the board, in which the heat a regulator takes is rated: a number, or an expression of the time (D210).
		const air = readBaseHalfBoardAmbient(fields['ambient'], time);
		if (air.problem !== undefined) {
			throw new RequestError(air.problem);
		}
		const ambient = air.ambient;
		// The time between two samples of a body's temperature, as for the joints of a world (docs/specs/world-running.md, "In a board's report: heat").
		const every = fields['every'];
		if (every !== undefined && !(typeof every === 'number' && every >= 0.001 && Math.abs(every * 1000 - Math.round(every * 1000)) < 1e-9 && every <= time)) {
			throw new RequestError('"every" is the time between two samples of a body\'s temperature in the report, in seconds: a whole number of milliseconds, from 0.001 to the time of the run; without it the samples are 0.1 s apart, or further apart for a run of more than 20 s, 201 at most.');
		}
		// The samples are as far apart as `every` asks, 2001 at most (D195).
		if (every !== undefined && time / every + 1 > BASEHALF_BOARD_RUN_SAMPLES_ASKED_MOST + 1e-9) {
			throw new RequestError(`"every" of ${every} s asks ${Math.floor(time / every + 1e-9) + 1} samples of a run of ${time} s, and a report holds ${BASEHALF_BOARD_RUN_SAMPLES_ASKED_MOST} at most: an "every" of ${baseHalfBoardRunLeastEvery(time)} s or more, or a shorter run, keeps within them.`);
		}
		// What sensor chips sense over the run, and pictures of displays, are held against the board when it is read (D207).
		return { kind, file, for: time, firmware, eeprom, presses: press.map(one => ({ part: one.part, at: one.at, for: one.for })), watch: watch as string[], serial, analog: new Map(Object.entries(analog as Record<string, number>)), set, ambient, every: every as number | undefined, sense: fields['sense'], pictures: fields['pictures'], time: fields['time'] };
	}
	const out = fields['out'];
	if (kind === 'schematic') {
		// A picture or SVG of the schematic BaseHalf draws from the board's parts and nets (D194).
		if (typeof out !== 'string' || !/\.(png|svg)$/i.test(out) || out.length <= '.png'.length) {
			throw new RequestError('"out" names the schematic to write: a picture whose name ends in .png, or an SVG whose name ends in .svg.');
		}
		const region = fields['region'];
		if (region !== undefined && !(Array.isArray(region) && region.length === 4 && region.every(one => typeof one === 'number' && Number.isFinite(one)) && region[2] > region[0] && region[3] > region[1])) {
			throw new RequestError('"region" is a box of the schematic\'s sheet in steps, [x1, y1, x2, y2], with x2 larger than x1 and y2 larger than y1: the box of a symbol in "symbols" is one.');
		}
		return { kind, file, out, size: fields['size'] === undefined ? undefined : pictureSize(fields['size']), region: region === undefined ? undefined : [region[0], region[1], region[2], region[3]] };
	}
	if (kind === 'export') {
		if (typeof out !== 'string' || out.length === 0) {
			throw new RequestError('"out" names the folder to write into.');
		}
		if (out.toLowerCase().endsWith(BASEHALF_BOARD_KICAD_PROJECT_SUFFIX)) {
			throw new RequestError(`"out" names the KiCad board to write, whose name ends in ${BASEHALF_BOARD_KICAD_BOARD_SUFFIX}: its project is written beside it.`);
		}
		return { kind, file, out };
	}
	const side = fields['side'] ?? 'top';
	if (side !== 'top' && side !== 'bottom') {
		throw new RequestError('"side" is "top" or "bottom".');
	}
	const region = fields['region'];
	if (region !== undefined && !(Array.isArray(region) && region.length === 4 && region.every(one => typeof one === 'number' && Number.isFinite(one)) && region[2] > region[0] && region[3] > region[1])) {
		throw new RequestError('"region" is a box of the board in millimetres, [x1, y1, x2, y2], with x2 larger than x1 and y2 larger than y1.');
	}
	const nets = fields['nets'] ?? false;
	if (typeof nets !== 'boolean') {
		throw new RequestError('"nets" is true to write each net\'s name on its copper, or false.');
	}
	return { kind, file, out: pictureName(out), side, size: pictureSize(fields['size']), region: region === undefined ? undefined : [region[0], region[1], region[2], region[3]], nets };
}

/** The footprint file a footprint object of the request names, as a board file names one with what its format has no word for. */
function fileOf(value: object): string | undefined {
	const file = (value as { file?: unknown }).file;
	return typeof file === 'string' ? file : undefined;
}

/** What is wrong with a footprint object of the request that names a file, at its place, or nothing. */
function footprintFileObjectError(value: object, file: string): { readonly path: string; readonly message: string } | undefined {
	const unknown = Object.keys(value).find(field => field !== 'file' && field !== 'overEdge');
	const overEdge = (value as { overEdge?: unknown }).overEdge;
	if (unknown === 'pads') {
		return { path: 'file', message: 'A footprint has its "pads" or its "file", and not both.' };
	}
	if (unknown !== undefined) {
		return { path: unknown, message: `"${unknown}" is not a field here. The fields are "file", "overEdge".` };
	}
	if (overEdge !== undefined && typeof overEdge !== 'boolean') {
		return { path: 'overEdge', message: '"overEdge" is true for a part that is made to hang over the board\'s edge, or false.' };
	}
	if (!isBaseHalfBoardKicadFootprintName(file)) {
		return { path: 'file', message: '"file" is the path of a KiCad footprint file, whose name ends in .kicad_mod.' };
	}
	return undefined;
}

/** A footprint whose pads the request gives: read as a board file reads the footprint of a part. */
function writtenFootprint(value: object): { readonly footprint: IBaseHalfBoardFootprint; readonly errors?: undefined } | { readonly footprint?: undefined; readonly errors: readonly { readonly path: string; readonly message: string }[] } {
	const reading = readBaseHalfBoard(JSON.stringify({ board: 1, outline: { rect: [1, 1] }, parts: [{ name: 'F', footprint: value, at: [0, 0] }] }), name => `"${name}" is no footprint here.`);
	if (!reading.board) {
		return { errors: reading.errors.map(error => ({ path: error.path.replace(/^parts\[0\]\./, ''), message: error.message })) };
	}
	return { footprint: reading.board.parts[0].footprint };
}

async function runFootprintRequest(request: Request & { kind: 'footprint' | 'footprints' }, engine: IBaseHalfBoardEngine, path: (name: string) => string): Promise<IBaseHalfBoardCommandResult> {
	if (request.kind === 'footprints') {
		const list = engine.footprints();
		return {
			exitCode: 0,
			output: {
				ok: true,
				chips: list.chips,
				families: list.families.map(family => family.example === undefined
					? { family: family.family, example: null }
					: { family: family.family, example: family.example, pads: family.pads, pieces: family.pieces, ...(family.standard ? { standard: true } : {}) })
			}
		};
	}
	let footprint: IBaseHalfBoardFootprint;
	let said: object;
	const file = typeof request.footprint === 'string' ? request.footprint : fileOf(request.footprint);
	if (typeof request.footprint === 'object' && file !== undefined) {
		// A footprint file with what its own format has no word for, as a board file names one.
		const refused = footprintFileObjectError(request.footprint, file);
		if (refused) {
			return { exitCode: 1, output: { ok: false, errors: [refused] } };
		}
	}
	if (file !== undefined && isBaseHalfBoardKicadFootprintName(file)) {
		// A KiCad footprint file, from the folder the command runs in.
		let text: string;
		try {
			text = await fs.readFile(path(file), 'utf8');
		} catch (error) {
			return { exitCode: 1, output: { ok: false, error: `The footprint file ${file} cannot be read: ${(error as NodeJS.ErrnoException).code === 'ENOENT' ? 'there is no such file' : (error as Error).message}.` } };
		}
		const reading = readBaseHalfBoardKicadFootprint(text);
		if (!reading.kicad) {
			return { exitCode: 1, output: { ok: false, error: `The footprint file "${file}" cannot be used: ${reading.problem}, on line ${reading.line} of the file.` } };
		}
		const overEdge = typeof request.footprint === 'object' && (request.footprint as { overEdge?: unknown }).overEdge === true;
		footprint = { ...reading.kicad.footprint, overEdge };
		said = {
			footprint: file, name: reading.kicad.name,
			...(reading.kicad.clearance ? { clearance: reading.kicad.clearance.value } : {}),
			...(reading.kicad.left.length > 0 ? { left: reading.kicad.left } : {})
		};
	} else if (typeof request.footprint === 'string') {
		const named = engine.namedFootprint(request.footprint);
		if (typeof named === 'string') {
			return { exitCode: 1, output: { ok: false, error: named } };
		}
		footprint = named.footprint;
		said = { footprint: request.footprint, read: named.read, ...(named.standard === undefined ? {} : { standard: named.standard }), sizes: named.sizes };
	} else {
		const written = writtenFootprint(request.footprint);
		if (!written.footprint) {
			return { exitCode: 1, output: { ok: false, errors: written.errors } };
		}
		footprint = written.footprint;
		said = { footprint: 'pads' };
	}
	const output = { ok: true, ...said, ...describeBaseHalfBoardFootprint(footprint) };
	if (request.out === undefined) {
		return { exitCode: 0, output };
	}
	const picture = drawBaseHalfBoardFootprintPicture(footprint, { width: request.size[0], height: request.size[1] });
	try {
		// The folder of the picture is made where it is not there, as `export` makes its own (D175).
		await fs.mkdir(dirname(path(request.out)), { recursive: true });
		await fs.writeFile(path(request.out), encodeBaseHalfWorldPng(picture, raw => deflateSync(raw)));
	} catch (error) {
		return { exitCode: 1, output: { ...output, ok: false, written: null, error: `${request.out} cannot be written: ${(error as Error).message}.` } };
	}
	// A pin that found no room in the picture is said, so that the picture is not taken for all of them.
	return { exitCode: 0, output: { ...output, written: request.out, ...(picture.unwritten.length > 0 ? { unwritten: picture.unwritten.map(index => footprint.pads[index].pin) } : {}) } };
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
	let text = '';
	if (request.kind !== 'footprint' && request.kind !== 'footprints') {
		try {
			text = await fs.readFile(path(request.file), 'utf8');
		} catch (error) {
			return { exitCode: 1, output: { ok: false, error: `The board file ${request.file} cannot be read: ${(error as NodeJS.ErrnoException).code === 'ENOENT' ? 'there is no such file' : (error as Error).message}.` } };
		}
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
	if (request.kind === 'footprint' || request.kind === 'footprints') {
		return runFootprintRequest(request, engine, path);
	}
	// The files the board shares sizes with, and the footprint files its parts name, are read before it, from the folder of the file that names them.
	const shared = await gatherBaseHalfWorldShared(text, request.file.replace(/\\/g, '/'), async name => {
		try {
			return await fs.readFile(path(name), 'utf8');
		} catch {
			return undefined;
		}
	}, baseHalfBoardNamedFiles(text));
	// A run may give the board's parameters other numbers; the file stays as it is.
	const reading = readBaseHalfBoard(text, name => engine.footprint(name), shared, request.kind === 'run' ? request.set : undefined);
	if (!reading.board) {
		return { exitCode: 1, output: { ok: false, errors: reading.errors } };
	}
	if (request.kind === 'schematic') {
		return writeSchematic(reading.board, request, path);
	}
	if (request.kind === 'run') {
		// A run is of the circuit the file's nets make, and draws no copper.
		const circuit = baseHalfBoardCircuitOf(reading.board);
		const chip = reading.board.parts.find(part => part.model?.is === 'chip');
		if (!chip && !reading.board.parts.some(part => part.model?.is === 'logic')) {
			return { exitCode: 1, output: { ok: false, error: BASEHALF_BOARD_NOTHING_TO_RUN } };
		}
		// The currents of a board with a supply take the ohms of its resistors from their values: one that is none is an error of the file.
		const figures = baseHalfBoardElectricalOf(reading.board);
		if (figures.errors) {
			return { exitCode: 1, output: { ok: false, errors: figures.errors } };
		}
		for (const press of request.presses) {
			if (reading.board.parts.find(part => part.name === press.part)?.model?.is !== 'button') {
				return { exitCode: 1, output: { ok: false, error: `"${press.part}" is no button of the board: a part that is pressed has the model "button".` } };
			}
		}
		// Text is sent to a chip that has a serial port, and a voltage is given to a pin the chip measures.
		const chipKind = chip?.model?.is === 'chip' ? chip.model.chip : undefined;
		if (request.serial.length > 0 && (!chipKind || !BASEHALF_BOARD_CHIP_PINS[chipKind].serial)) {
			const have = BASEHALF_BOARD_CHIPS.filter(kind => BASEHALF_BOARD_CHIP_PINS[kind].serial).map(kind => `an ${kind}`);
			const error = chipKind
				? `"serial" sends text to the serial input of the microcontroller, and an ${chipKind} has no serial port of its own, which ${listed(have)} ${have.length === 1 ? 'has' : 'have'}.`
				: '"serial" sends text to the serial input of the microcontroller, and the board has no microcontroller.';
			return { exitCode: 1, output: { ok: false, error } };
		}
		// A text that names its pin arrives at the port whose receiving pin that is, by the chip's own name.
		const receiving = chip && chipKind ? (BASEHALF_BOARD_CHIP_PINS[chipKind].serial ?? []).map(port => `${chip.name}.${port.in}`) : [];
		for (const send of request.serial) {
			if (send.pin !== undefined && !receiving.includes(send.pin)) {
				return { exitCode: 1, output: { ok: false, error: `"serial" sends text to "${send.pin}", which is no receiving pin of a serial port of "${chip!.name}": an ${chipKind} receives on ${listed(receiving)}.` } };
			}
		}
		// A file is read from the folder the command runs in, and its lines are sent a line at a time where "after" says so (D190).
		const sending = await readBaseHalfBoardSerialSends(request.serial, path);
		if (!sending.sends) {
			return { exitCode: 1, output: { ok: false, error: sending.problem } };
		}
		const second = baseHalfBoardSecondStream(sending.sends, send => send.pin ?? receiving[0]);
		if (second !== undefined) {
			return { exitCode: 1, output: { ok: false, error: second } };
		}
		const serial = sending.sends.map(send => send.pin === undefined ? send : { ...send, pin: send.pin.slice(send.pin.indexOf('.') + 1) });
		for (const pin of request.analog.keys()) {
			const measured = chipKind ? BASEHALF_BOARD_CHIP_PINS[chipKind].analog : [];
			const dot = pin.indexOf('.');
			if (!chip || !chipKind) {
				return { exitCode: 1, output: { ok: false, error: `"analog" gives "${pin}" a voltage, and the board has no microcontroller to measure it.` } };
			}
			if (dot <= 0 || pin.slice(0, dot) !== chip.name || !measured.includes(pin.slice(dot + 1))) {
				return { exitCode: 1, output: { ok: false, error: `"analog" gives "${pin}" a voltage, and it is no pin that the microcontroller measures: "${chip.name}", an ${chipKind}, measures ${measured.map(name => `${chip.name}.${name}`).join(', ')}.` } };
			}
		}
		// The netlist of each logic part is taken from the board's folder, as its firmware is: each file is read once.
		const files = new Map<string, BaseHalfBoardNetlistFile>();
		for (const netlist of baseHalfBoardNetlistFiles(reading.board)) {
			try {
				files.set(netlist, { text: await fs.readFile(resolve(dirname(path(request.file)), netlist), 'utf8') });
			} catch (error) {
				files.set(netlist, (error as NodeJS.ErrnoException).code === 'ENOENT' ? {} : { why: (error as Error).message });
			}
		}
		const read = readBaseHalfBoardNetlists(reading.board, netlist => files.get(netlist) ?? {});
		if (!read.netlists) {
			return { exitCode: 1, output: { ok: false, error: read.problem } };
		}
		const netlists = read.netlists;
		// What is watched is a net of the board, or a signal that the netlist of a logic part names.
		for (const name of request.watch) {
			if (circuit.nets.includes(name)) {
				continue;
			}
			const dot = name.indexOf('.');
			const netlist = dot > 0 ? netlists.get(name.slice(0, dot)) : undefined;
			if (!netlist) {
				return { exitCode: 1, output: { ok: false, error: `"${name}" is watched and is no net of the board${dot > 0 ? `, and "${name.slice(0, dot)}" is no logic part` : ''}. The nets are ${circuit.nets.map(net => `"${net}"`).join(', ')}; a signal of logic is written "PART.signal".` } };
			}
			if (!netlist.signals.has(name.slice(dot + 1))) {
				return { exitCode: 1, output: { ok: false, error: `"${name}" is watched, and the module "${netlist.name}" names no signal "${name.slice(dot + 1)}". It names ${[...netlist.signals.keys()].map(signal => `"${signal}"`).join(', ')}; a signal the synthesizer took away is not among them.` } };
			}
		}
		// What the request gives sensor chips to sense, and the pictures of displays it asks (D207).
		const sense = request.sense === undefined ? undefined : readBaseHalfBoardRunSense(request.sense, reading.board.parts);
		if (sense?.problem !== undefined) {
			return { exitCode: 1, output: { ok: false, error: sense.problem } };
		}
		const pictures = request.pictures === undefined ? undefined : readBaseHalfBoardRunPictures(request.pictures, reading.board.parts, request.for);
		if (pictures?.problem !== undefined) {
			return { exitCode: 1, output: { ok: false, error: pictures.problem } };
		}
		// The date and time each part that keeps time holds at the run's start, in place of its model's (D213).
		const times = request.time === undefined ? undefined : readBaseHalfBoardRunTimes(request.time, reading.board.parts);
		if (times?.problem !== undefined) {
			return { exitCode: 1, output: { ok: false, error: times.problem } };
		}
		const edges = baseHalfBoardClockEdges(circuit, request.for);
		if (edges > BASEHALF_BOARD_RUN_EDGES_MOST) {
			return { exitCode: 1, output: { ok: false, error: `The clocks of the board make ${edges} edges in ${request.for} s, and a run takes ${BASEHALF_BOARD_RUN_EDGES_MOST} at most: run it for ${Number((request.for * BASEHALF_BOARD_RUN_EDGES_MOST / edges).toPrecision(2))} s or less.` } };
		}
		let firmware: Uint8Array | undefined;
		if (chip && chip.model?.is === 'chip') {
			// The firmware the request names is taken from the folder the command runs in, and the board's own from the board's folder.
			const firmwarePath = request.firmware !== undefined ? path(request.firmware) : chip.model.firmware !== undefined ? resolve(dirname(path(request.file)), chip.model.firmware) : undefined;
			if (firmwarePath === undefined) {
				return { exitCode: 1, output: { ok: false, error: `No firmware is named: give "firmware" with the request, or in the model of "${chip.name}".` } };
			}
			let content: Uint8Array;
			try {
				content = await fs.readFile(firmwarePath);
			} catch (error) {
				return { exitCode: 1, output: { ok: false, error: `The firmware ${request.firmware ?? chip.model.firmware} cannot be read: ${(error as NodeJS.ErrnoException).code === 'ENOENT' ? 'there is no such file' : (error as Error).message}.` } };
			}
			// Intel HEX for an AVR chip, a UF2 file or a binary image for an RP2040 (D208).
			const read = readBaseHalfBoardFirmwareFile(content, firmwarePath, chip.model.chip);
			if (!read.bytes) {
				return { exitCode: 1, output: { ok: false, error: `The firmware ${request.firmware ?? chip.model.firmware} ${read.problem}.` } };
			}
			firmware = read.bytes;
		}
		// What the chip's EEPROM holds when the board is made: the file the request names from the folder the command runs in, or
		// the model's from the board's folder; erased without either (D212).
		let eeprom: Uint8Array | undefined;
		const eepromName = request.eeprom ?? (chip?.model?.is === 'chip' ? chip.model.eeprom : undefined);
		if (chip && chip.model?.is === 'chip' && eepromName !== undefined) {
			let content: Uint8Array;
			try {
				content = await fs.readFile(request.eeprom !== undefined ? path(request.eeprom) : resolve(dirname(path(request.file)), eepromName));
			} catch (error) {
				return { exitCode: 1, output: { ok: false, error: `The EEPROM's file ${eepromName} cannot be read: ${(error as NodeJS.ErrnoException).code === 'ENOENT' ? 'there is no such file' : (error as Error).message}.` } };
			}
			const read = readBaseHalfBoardEeprom(content, chip.model.chip);
			if (!read.bytes) {
				return { exitCode: 1, output: { ok: false, error: `The EEPROM's file ${eepromName} ${read.problem}.` } };
			}
			eeprom = read.bytes;
		}
		// The copper of each net is held to its current: a net with a pour is measured on the board's copper, which is built for it,
		// once, when a pin of such a net first carries more than its width carries (D191).
		const board = reading.board;
		const copper = baseHalfBoardCopperAt(board, () => {
			try {
				const built = buildBaseHalfBoard(board, engine, { now: () => performance.now() });
				return built.routing.finished ? { layout: built.layout, copper: built.copper } : undefined;
			} catch {
				return undefined;
			}
		});
		let ran: IBaseHalfBoardRunReport;
		const taken: Uint8Array[] = [];
		try {
			ran = runBaseHalfBoard(circuit, firmware, engine.chip, {
				for: request.for, presses: request.presses, serial, analog: request.analog, ...sense?.given.length ? { given: sense.given } : {},
				...pictures?.pictures ? { pictures: pictures.pictures, picture: (index, shown) => taken[index] = encodeBaseHalfWorldPng(drawBaseHalfBoardDisplayPicture(shown), raw => deflateSync(raw)) } : {}
			}, {
				netlists, watch: request.watch, ambient: request.ambient, every: request.every, serialMost: BASEHALF_BOARD_RUN_SERIAL_REPORT_MOST, copper, ...sense?.sense ? { sense: sense.sense } : {},
				// The EEPROM's file, and the machine's time, by which a run too slow for the machine stops (D212).
				...eeprom ? { eeprom } : {}, ...times?.times ? { times: times.times } : {}, machine: () => performance.now()
			});
		} catch (error) {
			return { exitCode: 1, output: { ok: false, error: (error as Error).message } };
		}
		// Each picture of a display is written where the request says, its folder made where it is not there (D207).
		const written = await writeBaseHalfBoardDisplayPictures(pictures?.pictures ?? [], taken, path);
		if (written.error !== undefined) {
			return { exitCode: 1, output: { ...ran, ok: false, error: written.error } };
		}
		return { exitCode: ran.ok ? 0 : 1, output: baseHalfBoardWithWrittenPictures(ran, pictures?.pictures ?? [], written.done) };
	}
	let build;
	try {
		build = buildBaseHalfBoard(reading.board, engine, { now: () => performance.now(), ...request.kind === 'check' && request.time !== undefined ? { time: request.time * 1000 } : {} });
	} catch (error) {
		// The engine failed in a way no file accounts for, as the operations on polygons can (Boards, "Pours"): said in words.
		return { exitCode: 1, output: { ok: false, error: `The board engine failed: ${error instanceof Error ? error.message : String(error)}` } };
	}
	const report = baseHalfBoardReport(build);
	if (request.kind === 'check') {
		return { exitCode: report.ok ? 0 : 1, output: report };
	}
	if (request.kind === 'picture') {
		const picture = drawBaseHalfBoardPicture(build.layout, build.copper, { width: request.size[0], height: request.size[1], side: request.side, region: request.region, nets: request.nets });
		try {
			// The folder of the picture is made where it is not there, as `export` makes its own (D175).
			await fs.mkdir(dirname(path(request.out)), { recursive: true });
			await fs.writeFile(path(request.out), encodeBaseHalfWorldPng(picture, raw => deflateSync(raw)));
		} catch (error) {
			// An answer with an error is never ok, whatever the board is.
			return { exitCode: 1, output: { ...report, ok: false, written: null, error: `${request.out} cannot be written: ${(error as Error).message}.` } };
		}
		// A board that is right says only what was written, as a world does; one that is not says the report too.
		return { exitCode: report.ok ? 0 : 1, output: { ...(report.ok ? { ok: true } : report), written: request.out, ...(picture.unwritten.length > 0 ? { unwritten: picture.unwritten } : {}) } };
	}
	if (isBaseHalfBoardKicadBoardName(request.out)) {
		// A KiCad board is written for a board that builds, ok or not: what was not drawn is left for KiCad to show as connections to make.
		const name = basename(request.out).slice(0, -BASEHALF_BOARD_KICAD_BOARD_SUFFIX.length);
		// KiCad's own rules of the widths the nets ask, for a board whose nets ask some (D175), and of the pads that a pour joins
		// on one side and leaves on the other (D177).
		const rules = writeBaseHalfBoardKicadRules(reading.board, baseHalfBoardKicadSideRules(build.layout, build.copper, build.check.joined ?? []));
		const files = [
			{ name: basename(request.out), text: writeBaseHalfBoardKicadBoard(reading.board, build.layout, build.copper, build.check.joined) },
			{ name: `${name}${BASEHALF_BOARD_KICAD_PROJECT_SUFFIX}`, text: writeBaseHalfBoardKicadProject(reading.board, name) },
			...rules !== undefined ? [{ name: `${name}${BASEHALF_BOARD_KICAD_RULES_SUFFIX}`, text: rules }] : []
		];
		const folder = dirname(path(request.out));
		try {
			await fs.mkdir(folder, { recursive: true });
			for (const file of files) {
				await fs.writeFile(join(folder, file.name), file.text);
			}
		} catch (error) {
			return { exitCode: 1, output: { ...report, ok: false, written: null, error: `${request.out} cannot be written: ${(error as Error).message}.` } };
		}
		const written = { written: request.out, files: files.map(file => file.name) };
		return { exitCode: report.ok ? 0 : 1, output: report.ok ? { ok: true, ...written } : { ...report, ...written } };
	}
	if (!report.ok) {
		// A factory is given only a board that the check passed.
		const apart = report.connected.filter(net => !net.connected).length;
		const why = [
			...(report.routing ? [report.routing.replace(/\.$/, '')] : []),
			...(apart > 0 ? [`${apart} of its ${report.nets} nets ${apart === 1 ? 'is' : 'are'} not connected`] : []),
			...(report.findings.length > 0 ? [`the report has ${report.findings.length} ${report.findings.length === 1 ? 'finding' : 'findings'}`] : [])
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
		return { exitCode: 1, output: { ...report, ok: false, written: null, error: `${request.out} cannot be written into: ${(error as Error).message}.` } };
	}
	return { exitCode: 0, output: { ok: true, written: request.out, files: files.map(file => file.name) } };
}

/**
 * Writes the schematic of a board as a PNG or as SVG (docs/specs/schematic.md,
 * "The picture for agents"): laid out from the board's parts and nets, with
 * no copper drawn, so it is answered at once. It says what each part is
 * drawn as and the box of its symbol on the sheet, which is a `region`.
 */
async function writeSchematic(board: Parameters<typeof layOutBaseHalfBoardSchematic>[0], request: Request & { kind: 'schematic' }, path: (name: string) => string): Promise<IBaseHalfBoardCommandResult> {
	const schematic = layOutBaseHalfBoardSchematic(board);
	const size = request.size ?? baseHalfBoardSchematicPictureSize(schematic, request.region);
	const round = (value: number) => Math.round(value * 100) / 100;
	const output = {
		size, sheet: schematic.size,
		symbols: Object.fromEntries(schematic.symbols.map(symbol => [symbol.part, { is: symbol.is, box: symbol.place.map(round) }]))
	};
	const svg = request.out.toLowerCase().endsWith('.svg');
	try {
		const bytes = svg
			? new TextEncoder().encode(writeBaseHalfBoardSchematicSvg(schematic, { width: size[0], height: size[1], ...(request.region ? { region: request.region } : {}) }))
			: encodeBaseHalfWorldPng(drawBaseHalfBoardSchematicPicture(schematic, { width: Math.min(size[0], BASEHALF_SCHEMATIC_PICTURE_MOST), height: Math.min(size[1], BASEHALF_SCHEMATIC_PICTURE_MOST), ...(request.region ? { region: request.region } : {}) }), raw => deflateSync(raw));
		// The folder of the picture is made where it is not there, as `export` makes its own (D175).
		await fs.mkdir(dirname(path(request.out)), { recursive: true });
		await fs.writeFile(path(request.out), bytes);
	} catch (error) {
		return { exitCode: 1, output: { ok: false, written: null, error: `${request.out} cannot be written: ${(error as Error).message}.`, ...output } };
	}
	return { exitCode: 0, output: { ok: true, written: request.out, ...output } };
}

/**
 * Writes the pictures of displays a run took, each where its request says,
 * its folder made where it is not there (D207). Answers the places of those
 * written, by their places in the request, or the words of the first that
 * could not be.
 */
export async function writeBaseHalfBoardDisplayPictures(pictures: readonly IBaseHalfBoardDisplayPicture[], taken: readonly (Uint8Array | undefined)[], path: (name: string) => string): Promise<{ readonly done: readonly boolean[]; readonly error?: string }> {
	const done: boolean[] = [];
	for (let index = 0; index < pictures.length; index++) {
		const bytes = taken[index];
		if (!bytes) {
			done.push(false);
			continue;
		}
		try {
			await fs.mkdir(dirname(path(pictures[index].out)), { recursive: true });
			await fs.writeFile(path(pictures[index].out), bytes);
			done.push(true);
		} catch (error) {
			return { done, error: `${pictures[index].out} cannot be written: ${(error as Error).message}.` };
		}
	}
	return { done };
}

/** A report whose displays' pictures say where each was written, in the order of the request. */
export function baseHalfBoardWithWrittenPictures(report: IBaseHalfBoardRunReport, pictures: readonly IBaseHalfBoardDisplayPicture[], done: readonly boolean[]): IBaseHalfBoardRunReport {
	if (!report.displays || pictures.length === 0) {
		return report;
	}
	const displays = Object.fromEntries(Object.entries(report.displays).map(([part, display]) => {
		// The run takes a display's pictures in the order of their moments, and of the request where they are at one moment.
		const mine = pictures.map((picture, index) => ({ picture, index })).filter(each => each.picture.part === part).sort((a, b) => a.picture.at - b.picture.at || a.index - b.index);
		return [part, display.pictures ? { ...display, pictures: display.pictures.map((one, at) => mine[at] && done[mine[at].index] ? { ...one, written: mine[at].picture.out } : one) } : display];
	}));
	return { ...report, displays };
}
