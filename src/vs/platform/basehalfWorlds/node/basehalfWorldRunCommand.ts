/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { promises as fs } from 'fs';
import { dirname, isAbsolute, resolve } from '../../../base/common/path.js';
import { BASEHALF_BOARD_CHIP_PINS } from '../../basehalfBoards/common/basehalfBoardCircuit.js';
import { baseHalfBoardCircuitOf } from '../../basehalfBoards/common/basehalfBoardCircuitOf.js';
import { readBaseHalfBoardFirmware } from '../../basehalfBoards/common/basehalfBoardFirmware.js';
import { baseHalfBoardFootprintFileNames } from '../../basehalfBoards/common/basehalfBoardKicadFootprint.js';
import { BASEHALF_BOARD_AMBIENT, BASEHALF_BOARD_AMBIENT_LEAST, BASEHALF_BOARD_AMBIENT_MOST, baseHalfBoardElectricalOf } from '../../basehalfBoards/common/basehalfBoardRatings.js';
import { readBaseHalfBoard } from '../../basehalfBoards/common/basehalfBoardReader.js';
import { BASEHALF_BOARD_RUN_LONGEST, BASEHALF_BOARD_RUN_SERIAL_REPORT_MOST } from '../../basehalfBoards/common/basehalfBoardRun.js';
import { BaseHalfBoardNetlistFile, baseHalfBoardNetlistFiles, readBaseHalfBoardNetlists } from '../../basehalfBoards/common/basehalfBoardRunFiles.js';
import { BaseHalfWorldRunError, IBaseHalfWorldRunBoard, runBaseHalfWorld } from '../../basehalfBoards/common/basehalfWorldRun.js';
import { BaseHalfBoardEngineMissingError, loadBaseHalfBoardEngine } from '../../basehalfBoards/node/basehalfBoardEngineLoader.js';
import { baseHalfWorldUsedPath } from '../common/basehalfWorldFiles.js';
import { isBaseHalfWorldFileName } from '../common/basehalfWorldFormat.js';
import { readBaseHalfWorld } from '../common/basehalfWorldReader.js';
import { baseHalfWorldSharedSet, gatherBaseHalfWorldShared } from '../common/basehalfWorldShared.js';

/**
 * The form of `basehalf --world` that runs a world (docs/specs/world-running.md,
 * "The command for agents"): the world is read with the boards it holds,
 * each board's firmware and netlists from the board file's folder, and the
 * run of the world reports what its joints, its actuators, its senses, and
 * its boards did. It builds no solid, and loads the libraries of boards for
 * the boards' footprints and their chip.
 */

/** The fields of the form. */
export const BASEHALF_WORLD_RUN_FIELDS: readonly string[] = ['run', 'for', 'press', 'serial', 'set', 'ambient', 'every'];

class Refused extends Error { }

/** Runs the request whose fields are given, from the folder `cwd`. */
export async function runBaseHalfWorldRunCommand(fields: Readonly<Record<string, unknown>>, cwd: string): Promise<{ readonly exitCode: number; readonly output: object }> {
	try {
		return await run(fields, cwd);
	} catch (error) {
		if (error instanceof Refused || error instanceof BaseHalfWorldRunError) {
			return { exitCode: 1, output: { ok: false, error: error.message } };
		}
		if (error instanceof BaseHalfBoardEngineMissingError) {
			return { exitCode: 1, output: { ok: false, error: error.message } };
		}
		throw error;
	}
}

async function run(fields: Readonly<Record<string, unknown>>, cwd: string): Promise<{ readonly exitCode: number; readonly output: object }> {
	const file = fields['run'];
	if (typeof file !== 'string' || !isBaseHalfWorldFileName(file)) {
		throw new Refused('"run" names a world file, whose name ends in .world.json.');
	}
	const time = fields['for'] ?? 1;
	if (typeof time !== 'number' || !(time > 0) || time > BASEHALF_BOARD_RUN_LONGEST) {
		throw new Refused(`"for" is how long the world runs, in seconds of its own time: more than 0 and at most ${BASEHALF_BOARD_RUN_LONGEST}.`);
	}
	const press = fields['press'] ?? [];
	const pressed = (one: unknown): one is { part: string; at: number; for: number } => typeof one === 'object' && one !== null
		&& typeof (one as { part?: unknown }).part === 'string' && typeof (one as { at?: unknown }).at === 'number' && (one as { at: number }).at >= 0
		&& typeof (one as { for?: unknown }).for === 'number' && (one as { for: number }).for > 0;
	if (!Array.isArray(press) || !press.every(pressed)) {
		throw new Refused('"press" is a list of presses, each with the part, a board\'s button as "pcb.SW1" or a control\'s object, when, and for how long, in seconds: [{"part": "startButton", "at": 0.5, "for": 0.1}].');
	}
	const serial = fields['serial'] ?? [];
	const sends = (one: unknown): one is { board?: string; at: number; text: string } => typeof one === 'object' && one !== null
		&& ((one as { board?: unknown }).board === undefined || typeof (one as { board?: unknown }).board === 'string')
		&& typeof (one as { at?: unknown }).at === 'number' && (one as { at: number }).at >= 0
		&& typeof (one as { text?: unknown }).text === 'string' && (one as { text: string }).text.length > 0;
	if (!Array.isArray(serial) || !serial.every(sends)) {
		throw new Refused('"serial" is a list of texts sent to a board\'s serial input, each with the board\'s object, when, in seconds, and the text: [{"board": "pcb", "at": 0.2, "text": "go\\n"}].');
	}
	for (const one of serial) {
		const wide = [...one.text].find(letter => letter.charCodeAt(0) > 0xff || letter.length > 1);
		if (wide !== undefined) {
			throw new Refused(`"serial" sends each character as one byte, by its code, and "${wide}" in ${JSON.stringify(one.text)} has a code above 255.`);
		}
	}
	let set: Map<string, number> | undefined;
	const setField = fields['set'];
	if (setField !== undefined) {
		const entries = typeof setField === 'object' && setField !== null && !Array.isArray(setField) ? Object.entries(setField) : [];
		if (entries.length === 0 || !entries.every(([, value]) => typeof value === 'number' && Number.isFinite(value))) {
			throw new Refused('"set" gives parameters of the world other numbers for this run, a joint\'s start among them, such as {"x": 100}.');
		}
		set = new Map(entries as [string, number][]);
	}
	const ambient = fields['ambient'];
	if (ambient !== undefined && (typeof ambient !== 'number' || !(ambient >= BASEHALF_BOARD_AMBIENT_LEAST && ambient <= BASEHALF_BOARD_AMBIENT_MOST))) {
		throw new Refused(`"ambient" is the temperature of the air around every board in degrees Celsius, from ${BASEHALF_BOARD_AMBIENT_LEAST} to ${BASEHALF_BOARD_AMBIENT_MOST}; it is ${BASEHALF_BOARD_AMBIENT} unless given.`);
	}
	const every = fields['every'];
	if (every !== undefined && !(typeof every === 'number' && every >= 0.001 && Math.abs(every * 1000 - Math.round(every * 1000)) < 1e-9 && every <= time)) {
		throw new Refused(`"every" is the time between two samples of a joint in the report, in seconds: a whole number of milliseconds, from 0.001 to the time of the run; it is 0.1 unless given.`);
	}

	const path = (name: string) => isAbsolute(name) ? name : resolve(cwd, name);
	const readText = async (name: string) => {
		try {
			return await fs.readFile(path(name), 'utf8');
		} catch {
			return undefined;
		}
	};
	const worldFile = file.replace(/\\/g, '/');
	const text = await readText(worldFile);
	if (text === undefined) {
		throw new Refused(`The world file ${file} cannot be read: there is no such file, or it cannot be opened.`);
	}
	const shared = await gatherBaseHalfWorldShared(text, worldFile, readText);
	const reading = readBaseHalfWorld(text, { set, shared });
	if (!reading.world) {
		return { exitCode: 1, output: { ok: false, errors: reading.errors } };
	}
	const world = reading.world;
	const sharedSet = baseHalfWorldSharedSet(set, world.sharedParameters);

	// Each board the world holds, read with the library of footprints, which the engine of boards has, as `--board` reads it.
	const engine = await loadBaseHalfBoardEngine();
	const boards: IBaseHalfWorldRunBoard[] = [];
	for (const object of world.objects) {
		if (object.board === undefined) {
			continue;
		}
		const boardFile = baseHalfWorldUsedPath(worldFile, object.board);
		const named = `The board file ${object.board} of "${object.name}"`;
		const boardText = await readText(boardFile);
		if (boardText === undefined) {
			throw new Refused(`${named} is not there or cannot be read.`);
		}
		const boardShared = await gatherBaseHalfWorldShared(boardText, boardFile, readText, baseHalfBoardFootprintFileNames(boardText));
		const read = readBaseHalfBoard(boardText, name => engine.footprint(name), { ...boardShared, set: sharedSet });
		if (!read.board) {
			const first = read.errors[0];
			throw new Refused(`${named} has an error on line ${first?.line ?? 1}: ${first?.message ?? 'it is no board'}`);
		}
		const figures = baseHalfBoardElectricalOf(read.board);
		if (figures.errors) {
			throw new Refused(`${named} has an error on line ${figures.errors[0].line}: ${figures.errors[0].message}`);
		}
		const folder = dirname(path(boardFile));
		let firmware: Uint8Array | undefined;
		const chip = read.board.parts.find(part => part.model?.is === 'chip');
		if (chip && chip.model?.is === 'chip') {
			if (chip.model.firmware === undefined) {
				throw new Refused(`No firmware is named for "${object.name}.${chip.name}": give "firmware" in the model of "${chip.name}" in ${object.board}.`);
			}
			let hex: string;
			try {
				hex = await fs.readFile(resolve(folder, chip.model.firmware), 'utf8');
			} catch (error) {
				throw new Refused(`The firmware ${chip.model.firmware} of "${object.name}.${chip.name}" cannot be read: ${(error as NodeJS.ErrnoException).code === 'ENOENT' ? 'there is no such file' : (error as Error).message}.`);
			}
			const bytes = readBaseHalfBoardFirmware(hex);
			if (!bytes.bytes) {
				throw new Refused(`The firmware ${chip.model.firmware} of "${object.name}.${chip.name}" ${bytes.problem}.`);
			}
			firmware = bytes.bytes;
		}
		const netlistFiles = new Map<string, BaseHalfBoardNetlistFile>();
		for (const netlist of baseHalfBoardNetlistFiles(read.board)) {
			try {
				netlistFiles.set(netlist, { text: await fs.readFile(resolve(folder, netlist), 'utf8') });
			} catch (error) {
				netlistFiles.set(netlist, (error as NodeJS.ErrnoException).code === 'ENOENT' ? {} : { why: (error as Error).message });
			}
		}
		const netlists = readBaseHalfBoardNetlists(read.board, netlist => netlistFiles.get(netlist) ?? {});
		if (!netlists.netlists) {
			throw new Refused(`"${object.name}": ${netlists.problem}`);
		}
		boards.push({ object: object.name, circuit: baseHalfBoardCircuitOf(read.board), firmware, netlists: netlists.netlists });
	}

	// What is pressed is a control's object, or a button of a board the world holds.
	for (const one of press) {
		if (world.controls?.some(control => control.object === one.part)) {
			continue;
		}
		const dot = one.part.indexOf('.');
		const board = boards.find(each => each.object === one.part.slice(0, dot));
		if (dot <= 0 || board?.circuit.parts.find(part => part.name === one.part.slice(dot + 1))?.model.is !== 'button') {
			const controls = (world.controls ?? []).map(control => `"${control.object}"`);
			throw new Refused(`"${one.part}" is neither a control of the world nor a button of a board it holds, written as "pcb.SW1"${controls.length > 0 ? `; the controls are ${controls.join(', ')}` : ''}.`);
		}
	}
	// Text goes to a board whose chip has a serial port: the board named, or the one board that has one.
	const talking = boards.filter(board => board.circuit.parts.some(part => part.model.is === 'chip' && BASEHALF_BOARD_CHIP_PINS[part.model.chip].serial));
	const sent = serial.map(one => {
		const board = one.board ?? (talking.length === 1 ? talking[0].object : undefined);
		if (board === undefined || !talking.some(each => each.object === board)) {
			throw new Refused(one.board === undefined
				? `"serial" names no "board", and ${talking.length === 0 ? 'no board of the world has' : 'more than one board of the world has'} a microcontroller with a serial port${talking.length > 1 ? `: ${talking.map(each => `"${each.object}"`).join(', ')}` : ''}.`
				: `"serial" sends text to "${one.board}", which is ${boards.some(each => each.object === one.board) ? 'a board without a microcontroller with a serial port' : 'no board of the world'}${talking.length > 0 ? `; ${talking.map(each => `"${each.object}"`).join(', ')} ${talking.length === 1 ? 'has' : 'have'} one` : ''}.`);
		}
		return { board, at: one.at, text: one.text };
	});
	const report = runBaseHalfWorld(world, boards, engine.chip, { for: time, presses: press.map(one => ({ part: one.part, at: one.at, for: one.for })), serial: sent }, { ambient: ambient as number | undefined, every: every as number | undefined, serialMost: BASEHALF_BOARD_RUN_SERIAL_REPORT_MOST });
	return { exitCode: report.ok ? 0 : 1, output: report };
}
