/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { promises as fs } from 'fs';
import { dirname, isAbsolute, resolve } from '../../../base/common/path.js';
import { BASEHALF_BOARD_CHIP_PINS } from '../../basehalfBoards/common/basehalfBoardCircuit.js';
import { readBaseHalfBoardFirmware } from '../../basehalfBoards/common/basehalfBoardFirmware.js';
import { baseHalfBoardFootprintFileNames } from '../../basehalfBoards/common/basehalfBoardKicadFootprint.js';
import { BASEHALF_BOARD_AMBIENT, BASEHALF_BOARD_AMBIENT_LEAST, BASEHALF_BOARD_AMBIENT_MOST } from '../../basehalfBoards/common/basehalfBoardRatings.js';
import { BASEHALF_BOARD_RUN_LONGEST, BASEHALF_BOARD_RUN_SERIAL_REPORT_MOST } from '../../basehalfBoards/common/basehalfBoardRun.js';
import { BaseHalfBoardNetlistFile, baseHalfBoardNetlistFiles } from '../../basehalfBoards/common/basehalfBoardRunFiles.js';
import { readBaseHalfBoardSerialEntry } from '../../basehalfBoards/common/basehalfBoardSerialHost.js';
import { BaseHalfWorldRunError, IBaseHalfWorldRunBoard, runBaseHalfWorld } from '../../basehalfBoards/common/basehalfWorldRun.js';
import { baseHalfWorldRunBoardOf, readBaseHalfWorldRunBoard } from '../../basehalfBoards/common/basehalfWorldRunBoards.js';
import { BaseHalfBoardEngineMissingError, loadBaseHalfBoardEngine } from '../../basehalfBoards/node/basehalfBoardEngineLoader.js';
import { baseHalfBoardSecondStream, readBaseHalfBoardSerialSends } from '../../basehalfBoards/node/basehalfBoardSerialFiles.js';
import { baseHalfWorldUsedPath } from '../common/basehalfWorldFiles.js';
import { isBaseHalfWorldFileName } from '../common/basehalfWorldFormat.js';
import { readBaseHalfWorld } from '../common/basehalfWorldReader.js';
import { baseHalfWorldSharedSet, gatherBaseHalfWorldShared } from '../common/basehalfWorldShared.js';
import { buildBaseHalfWorldMeshes } from './basehalfWorldGather.js';
import { BaseHalfWorldPhysicsMissingError, loadBaseHalfWorldPhysics } from './basehalfWorldPhysicsLoader.js';

/**
 * The form of `basehalf --world` that runs a world (docs/specs/world-running.md,
 * "The command for agents"): the world is read with the boards it holds,
 * each board's firmware and netlists from the board file's folder, and the
 * run of the world reports what its joints, its bodies, its actuators, its
 * senses, and its boards did. It builds the world's solids with the kernel
 * for the shapes and the masses of its bodies (docs/specs/world-physics.md),
 * loads the solver of its physics, and the libraries of boards for the
 * boards' footprints and their chip.
 */

/** The fields of the form. */
export const BASEHALF_WORLD_RUN_FIELDS: readonly string[] = ['run', 'for', 'press', 'serial', 'set', 'ambient', 'every', 'firmware'];

class Refused extends Error { }

/** Runs the request whose fields are given, from the folder `cwd`. */
export async function runBaseHalfWorldRunCommand(fields: Readonly<Record<string, unknown>>, cwd: string): Promise<{ readonly exitCode: number; readonly output: object }> {
	try {
		return await run(fields, cwd);
	} catch (error) {
		if (error instanceof Refused || error instanceof BaseHalfWorldRunError) {
			return { exitCode: 1, output: { ok: false, error: error.message } };
		}
		if (error instanceof BaseHalfBoardEngineMissingError || error instanceof BaseHalfWorldPhysicsMissingError) {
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
	// Each text of "serial": a text at a time, or a file or lines a line at a time after each answer, at a port by its pin (D190).
	const serialField = fields['serial'] ?? [];
	if (!Array.isArray(serialField)) {
		throw new Refused('"serial" is a list of texts sent to a board\'s serial input, each with the board\'s object, when, in seconds, and the text: [{"board": "pcb", "at": 0.2, "text": "go\\n"}].');
	}
	const serial = serialField.map(one => {
		const read = readBaseHalfBoardSerialEntry(one, true);
		if (!read.entry) {
			throw new Refused(read.problem);
		}
		return read.entry;
	});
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

	// Another firmware for a board of the world, by its object: a variant of a machine needs no copy of its board file (D187).
	const firmwareField = fields['firmware'];
	if (firmwareField !== undefined && (typeof firmwareField !== 'object' || firmwareField === null || Array.isArray(firmwareField) || Object.keys(firmwareField).length === 0
		|| !Object.values(firmwareField).every(file => typeof file === 'string' && /\.hex$/i.test(file)))) {
		throw new Refused('"firmware" gives boards of the world other firmware, each by the board\'s object with the path of an Intel HEX file from the folder the command runs in, whose name ends in .hex: {"pcb": "build/probe.hex"}.');
	}
	const otherFirmware = new Map(Object.entries((firmwareField ?? {}) as Record<string, string>));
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
	// What "firmware" names is a board of the world.
	const boardObjects = world.objects.filter(object => object.board !== undefined).map(object => object.name);
	for (const object of otherFirmware.keys()) {
		if (!boardObjects.includes(object)) {
			throw new Refused(`"firmware" gives "${object}" a firmware, and it is no board of the world: ${boardObjects.length === 0 ? 'the world holds none' : boardObjects.length === 1 ? `its board is "${boardObjects[0]}"` : `its boards are ${boardObjects.map(name => `"${name}"`).join(', ')}`}.`);
		}
	}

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
		// The board is read, and what is wrong with it said, in the words the window's worker says too.
		const read = readBaseHalfWorldRunBoard(object.name, object.board, boardText, name => engine.footprint(name), { ...boardShared, set: sharedSet }, otherFirmware.get(object.name));
		if (!read.board) {
			throw new Refused(read.problem);
		}
		const folder = dirname(path(boardFile));
		let firmware: Uint8Array | undefined;
		const chip = read.chip;
		if (chip) {
			let hex: string;
			try {
				// The firmware the request gives is taken from the folder the command runs in, as `--board` takes its own.
				hex = await fs.readFile(chip.given ? path(chip.firmware) : resolve(folder, chip.firmware), 'utf8');
			} catch (error) {
				throw new Refused(`The firmware ${chip.firmware} of "${object.name}.${chip.part}" cannot be read: ${(error as NodeJS.ErrnoException).code === 'ENOENT' ? 'there is no such file' : (error as Error).message}.`);
			}
			const bytes = readBaseHalfBoardFirmware(hex);
			if (!bytes.bytes) {
				throw new Refused(`The firmware ${chip.firmware} of "${object.name}.${chip.part}" ${bytes.problem}.`);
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
		const run = baseHalfWorldRunBoardOf(object.name, read.board, firmware, netlist => netlistFiles.get(netlist) ?? {});
		if (!run.board) {
			throw new Refused(run.problem);
		}
		boards.push(run.board);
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
	// Text goes to a board whose chip has a serial port: the board named, or the one board that has one; at the port whose
	// receiving pin it names, or at the chip's first.
	const talking = boards.filter(board => board.circuit.parts.some(part => part.model.is === 'chip' && BASEHALF_BOARD_CHIP_PINS[part.model.chip].serial));
	const receivingOf = (object: string) => boards.find(each => each.object === object)?.circuit.parts.flatMap(part => part.model.is === 'chip' ? (BASEHALF_BOARD_CHIP_PINS[part.model.chip].serial ?? []).map(port => `${part.name}.${port.in}`) : []) ?? [];
	const named = serial.map(one => {
		const board = one.board ?? (talking.length === 1 ? talking[0].object : undefined);
		if (board === undefined || !talking.some(each => each.object === board)) {
			throw new Refused(one.board === undefined
				? `"serial" names no "board", and ${talking.length === 0 ? 'no board of the world has' : 'more than one board of the world has'} a microcontroller with a serial port${talking.length > 1 ? `: ${talking.map(each => `"${each.object}"`).join(', ')}` : ''}.`
				: `"serial" sends text to "${one.board}", which is ${boards.some(each => each.object === one.board) ? 'a board without a microcontroller with a serial port' : 'no board of the world'}${talking.length > 0 ? `; ${talking.map(each => `"${each.object}"`).join(', ')} ${talking.length === 1 ? 'has' : 'have'} one` : ''}.`);
		}
		const receiving = receivingOf(board);
		if (one.pin !== undefined && !receiving.includes(one.pin)) {
			throw new Refused(`"serial" sends text to "${one.pin}" of "${board}", which is no receiving pin of a serial port of its microcontroller: it receives on ${receiving.join(', ')}.`);
		}
		return { ...one, board };
	});
	// A file is read from the folder the command runs in, as "firmware" is (D190).
	const read = await readBaseHalfBoardSerialSends(named, path);
	if (!read.sends) {
		throw new Refused(read.problem);
	}
	const second = baseHalfBoardSecondStream(read.sends, send => `${send.pin ?? receivingOf(send.board!)[0]} of "${send.board}"`);
	if (second !== undefined) {
		throw new Refused(second);
	}
	const sent = read.sends.map(send => ({ ...send, board: send.board!, ...send.pin !== undefined ? { pin: send.pin.slice(send.pin.indexOf('.') + 1) } : {} }));
	// The bodies of the run are the world's solids where they stand at the start, built as `check` builds them (D193).
	const meshes = await buildBaseHalfWorldMeshes(world, worldFile, readText, set);
	const physics = await loadBaseHalfWorldPhysics();
	const report = runBaseHalfWorld(world, boards, engine.chip, { engine: physics, meshes }, { for: time, presses: press.map(one => ({ part: one.part, at: one.at, for: one.for })), serial: sent }, { ambient: ambient as number | undefined, every: every as number | undefined, serialMost: BASEHALF_BOARD_RUN_SERIAL_REPORT_MOST });
	return { exitCode: report.ok ? 0 : 1, output: report };
}
