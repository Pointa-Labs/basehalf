/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { promises as fs } from 'fs';
import { deflateSync } from 'zlib';
import { dirname, isAbsolute, resolve } from '../../../base/common/path.js';
import { BASEHALF_BOARD_CHIP_PINS } from '../../basehalfBoards/common/basehalfBoardCircuit.js';
import { BASEHALF_BOARD_DISPLAY_COLUMNS, IBaseHalfBoardDisplayNow, baseHalfBoardDisplayPixelColors, drawBaseHalfBoardDisplayPicture } from '../../basehalfBoards/common/basehalfBoardDisplay.js';
import { readBaseHalfBoardEeprom, readBaseHalfBoardFirmwareFile } from '../../basehalfBoards/common/basehalfBoardFirmware.js';
import { baseHalfBoardNamedFiles } from '../../basehalfBoards/common/basehalfBoardPartFiles.js';
import { IBaseHalfBoardGiven, baseHalfBoardReadsGiven, baseHalfBoardWorkedOutSense, readBaseHalfBoardAmbient, readBaseHalfBoardGivenOf } from '../../basehalfBoards/common/basehalfBoardGiven.js';
import { BASEHALF_BOARD_RUN_LONGEST, BASEHALF_BOARD_RUN_SAMPLES_ASKED_MOST, BASEHALF_BOARD_RUN_SERIAL_REPORT_MOST, baseHalfBoardRunLeastEvery } from '../../basehalfBoards/common/basehalfBoardRun.js';
import { BaseHalfBoardNetlistFile, baseHalfBoardNetlistFiles } from '../../basehalfBoards/common/basehalfBoardRunFiles.js';
import { readBaseHalfBoardSerialEntry } from '../../basehalfBoards/common/basehalfBoardSerialHost.js';
import { BaseHalfWorldRunError, IBaseHalfWorldRunBoard, IBaseHalfWorldRunReport, runBaseHalfWorld } from '../../basehalfBoards/common/basehalfWorldRun.js';
import { readBaseHalfWorldExpectations } from '../../basehalfBoards/common/basehalfWorldRunExpect.js';
import { baseHalfWorldRunBoardOf, readBaseHalfWorldRunBoard } from '../../basehalfBoards/common/basehalfWorldRunBoards.js';
import { BaseHalfBoardEngineMissingError, loadBaseHalfBoardEngine } from '../../basehalfBoards/node/basehalfBoardEngineLoader.js';
import { baseHalfBoardSecondStream, readBaseHalfBoardSerialSends } from '../../basehalfBoards/node/basehalfBoardSerialFiles.js';
import { baseHalfWorldUsedPath } from '../common/basehalfWorldFiles.js';
import { baseHalfWorldDisplayPlace } from '../common/basehalfWorldDisplayPlace.js';
import { baseHalfWorldFaceNameMatches } from '../common/basehalfWorldFaceNames.js';
import { BaseHalfWorldVec3, IBaseHalfWorldDisplay, IBaseHalfWorldTrail, baseHalfWorldTrailName, isBaseHalfWorldFileName } from '../common/basehalfWorldFormat.js';
import { BASEHALF_WORLD_PICTURE_BACKGROUND, BASEHALF_WORLD_PICTURE_EDGE, baseHalfWorldColor } from '../common/basehalfWorldMeshFiles.js';
import { BASEHALF_WORLD_VIEWS, BaseHalfWorldView, IBaseHalfWorldPictureBody, baseHalfWorldMovedMesh, drawBaseHalfWorldPicture } from '../common/basehalfWorldPicture.js';
import { encodeBaseHalfWorldPng } from '../common/basehalfWorldPng.js';
import { baseHalfWorldSetNumbers } from '../common/basehalfWorldExpressions.js';
import { readBaseHalfWorldHand } from '../common/basehalfWorldHand.js';
import { readBaseHalfWorld } from '../common/basehalfWorldReader.js';
import { baseHalfWorldSharedSet, gatherBaseHalfWorldShared } from '../common/basehalfWorldShared.js';
import { baseHalfWorldSetErrorsLed, buildBaseHalfWorldMeshes } from './basehalfWorldGather.js';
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
export const BASEHALF_WORLD_RUN_FIELDS: readonly string[] = ['run', 'for', 'press', 'serial', 'set', 'ambient', 'every', 'firmware', 'pictures', 'hand', 'sense', 'expect'];

/** The exit code of a run in which what the request expected failed, where the run kept to physics to its end (D249). */
export const BASEHALF_WORLD_RUN_EXPECTATION_FAILED = 2;

/** The most pictures a run draws (D195). */
export const BASEHALF_WORLD_RUN_PICTURES_MOST = 50;

/** The fields of a picture of a run: its moment and its file, and what `picture` takes of how it is drawn; or a display's, by its part (D207). */
const PICTURE_FIELDS = ['at', 'out', 'view', 'size', 'objects', 'hide', 'part'];

class Refused extends Error { }

/** A moment of a run that a picture is of: where the objects that move stand, what each display shows, and each trail as far as it was made (D195, D214). */
interface IRunMoment {
	readonly moving: readonly string[];
	readonly poses: Float64Array;
	readonly shown: ReadonlyMap<string, IBaseHalfBoardDisplayNow | undefined>;
	readonly trails: readonly { readonly trail: IBaseHalfWorldTrail; readonly polylines: readonly (readonly BaseHalfWorldVec3[])[] }[];
}

/** A picture of the world at a moment of the run (D195). */
interface IRunPicture {
	readonly at: number;
	readonly out: string;
	/** A display of a board of the world, as `pcb.U5`, whose panel the picture is of (D207). */
	readonly part?: string;
	readonly view: BaseHalfWorldView;
	readonly size: readonly [number, number];
	readonly objects: readonly string[] | undefined;
	readonly hide: readonly string[] | undefined;
}

/** The pictures a request asks of the run, each a moment of it and the file it is written to, drawn as `picture` draws the world (D195). */
function readPictures(field: unknown, time: number): readonly IRunPicture[] {
	if (field === undefined) {
		return [];
	}
	if (!Array.isArray(field) || field.length === 0 || field.length > BASEHALF_WORLD_RUN_PICTURES_MOST) {
		throw new Refused(`"pictures" is a list of pictures of the world at moments of the run, ${BASEHALF_WORLD_RUN_PICTURES_MOST} at most, each with "at", the moment in seconds, and "out", the .png it is written to, and as "picture" takes them "view", "size", and "objects" or "hide": [{"at": 1.5, "out": "run-1.5.png", "view": "front"}].`);
	}
	const pictures: IRunPicture[] = [];
	field.forEach((entry: unknown, index) => {
		const name = `pictures[${index}]`;
		if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
			throw new Refused(`${name} is a picture in braces, with "at" and "out": {"at": 1.5, "out": "run-1.5.png"}.`);
		}
		const fields = entry as Record<string, unknown>;
		const unknown = Object.keys(fields).find(key => !PICTURE_FIELDS.includes(key));
		if (unknown !== undefined) {
			throw new Refused(`${name}: "${unknown}" is no field of a picture of a run. Its fields are ${PICTURE_FIELDS.map(key => `"${key}"`).join(', ')}.`);
		}
		const at = fields['at'];
		if (typeof at !== 'number' || !(at >= 0 && at <= time)) {
			throw new Refused(`${name}: "at" is the moment of the run the picture is of, in seconds: from 0 to the time of the run, ${time}.`);
		}
		const out = fields['out'];
		if (typeof out !== 'string' || !(out.toLowerCase().endsWith('.png') && out.length > 4)) {
			throw new Refused(`${name}: "out" names the picture to write, a file whose name ends in .png.`);
		}
		const twin = pictures.findIndex(picture => picture.out === out);
		if (twin >= 0) {
			throw new Refused(`${name}: "out" is ${out}, which pictures[${twin}] writes too: each picture is a file of its own.`);
		}
		// A picture of a display is of its panel, as a board's run writes one, and takes nothing of how the world is drawn (D207).
		const part = fields['part'];
		if (part !== undefined) {
			const drawnBy = ['view', 'size', 'objects', 'hide'].find(key => fields[key] !== undefined);
			if (typeof part !== 'string' || !/^[^.]+\.[^.]+$/.test(part) || drawnBy !== undefined) {
				throw new Refused(`${name}: "part" names a display of a board of the world, as "pcb.U5", whose panel the picture is of; it takes "at" and "out" alone${drawnBy !== undefined ? `, and not "${drawnBy}"` : ''}.`);
			}
			pictures.push({ at, out, part, view: 'iso', size: [0, 0], objects: undefined, hide: undefined });
			return;
		}
		const view = fields['view'] ?? 'iso';
		if (typeof view !== 'string' || !(BASEHALF_WORLD_VIEWS as readonly string[]).includes(view)) {
			throw new Refused(`${name}: "view" is one of ${BASEHALF_WORLD_VIEWS.map(each => `"${each}"`).join(', ')}.`);
		}
		const size = fields['size'] ?? [1200, 900];
		if (!Array.isArray(size) || size.length !== 2 || !size.every(side => Number.isInteger(side) && side >= 64 && side <= 4096)) {
			throw new Refused(`${name}: "size" is the width and the height of the picture, each a whole number from 64 to 4096.`);
		}
		const names = (key: 'objects' | 'hide'): readonly string[] | undefined => {
			const value = fields[key];
			if (value !== undefined && (!Array.isArray(value) || value.length === 0 || !value.every(each => typeof each === 'string'))) {
				throw new Refused(`${name}: "${key}" is a list of the names of objects, such as ["lid"].`);
			}
			return value as string[] | undefined;
		};
		const objects = names('objects'), hide = names('hide');
		if (objects && hide) {
			throw new Refused(`${name}: "objects" names the only objects that are drawn, and "hide" the ones that are not; give one of the two.`);
		}
		pictures.push({ at, out, view: view as BaseHalfWorldView, size: [size[0], size[1]], objects, hide });
	});
	return pictures;
}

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
	// A press of a control that a finger presses along its joint may give the seconds the finger takes and its most (D210).
	const pressed = (one: unknown): one is { part: string; at: number; for: number; in?: number; most?: number } => typeof one === 'object' && one !== null
		&& typeof (one as { part?: unknown }).part === 'string' && typeof (one as { at?: unknown }).at === 'number' && (one as { at: number }).at >= 0
		&& typeof (one as { for?: unknown }).for === 'number' && (one as { for: number }).for > 0
		&& ((one as { in?: unknown }).in === undefined || (typeof (one as { in?: unknown }).in === 'number' && (one as { in: number }).in >= 0))
		&& ((one as { most?: unknown }).most === undefined || (typeof (one as { most?: unknown }).most === 'number' && (one as { most: number }).most > 0))
		&& Object.keys(one).every(key => ['part', 'at', 'for', 'in', 'most'].includes(key));
	if (!Array.isArray(press) || !press.every(pressed)) {
		throw new Refused('"press" is a list of presses, each with the part, a board\'s button as "pcb.SW1" or a control\'s object, when, and for how long, in seconds, and for a control a finger presses along its joint the seconds the finger takes, "in", and its most force or torque, "most": [{"part": "startButton", "at": 0.5, "for": 0.1}].');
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
		// A number, or an expression of numbers in quotes (D195).
		const numbers = baseHalfWorldSetNumbers(setField);
		if (numbers.wrong !== undefined) {
			throw new Refused(`"set" gives parameters of the world other numbers for this run, a joint's start among them, each a number or an expression of numbers in quotes, such as {"x": 100, "tilt": "atan(5 / 120)"}.${numbers.wrong}`);
		}
		set = numbers.set;
	}
	// The air around every board: a number, or an expression of the time (D210).
	const air = readBaseHalfBoardAmbient(fields['ambient'], time, 'every board');
	if (air.problem !== undefined) {
		throw new Refused(air.problem);
	}
	const ambient = air.ambient;
	const every = fields['every'];
	if (every !== undefined && !(typeof every === 'number' && every >= 0.001 && Math.abs(every * 1000 - Math.round(every * 1000)) < 1e-9 && every <= time)) {
		throw new Refused(`"every" is the time between two samples of a joint and of a body in the report, in seconds: a whole number of milliseconds, from 0.001 to the time of the run; without it the samples are 0.1 s apart, or further apart for a run of more than 20 s, 201 at most.`);
	}
	// The samples are as far apart as `every` asks, 2001 at most (D195).
	if (every !== undefined && time / every + 1 > BASEHALF_BOARD_RUN_SAMPLES_ASKED_MOST + 1e-9) {
		throw new Refused(`"every" of ${every} s asks ${Math.floor(time / every + 1e-9) + 1} samples of a run of ${time} s, and a report holds ${BASEHALF_BOARD_RUN_SAMPLES_ASKED_MOST} at most: an "every" of ${baseHalfBoardRunLeastEvery(time)} s or more, or a shorter run, keeps within them.`);
	}

	// Another firmware for a board of the world, by its object: a variant of a machine needs no copy of its board file (D187).
	const firmwareField = fields['firmware'];
	if (firmwareField !== undefined && (typeof firmwareField !== 'object' || firmwareField === null || Array.isArray(firmwareField) || Object.keys(firmwareField).length === 0
		|| !Object.values(firmwareField).every(file => typeof file === 'string' && /\.(hex|uf2|bin)$/i.test(file)))) {
		throw new Refused('"firmware" gives boards of the world other firmware, each by the board\'s object with the path of a firmware file from the folder the command runs in: an Intel HEX file, whose name ends in .hex, for an AVR chip, or a UF2 file (.uf2) or a binary image (.bin) for an RP2040: {"pcb": "build/probe.hex"}.');
	}
	const otherFirmware = new Map(Object.entries((firmwareField ?? {}) as Record<string, string>));
	// Pictures of the world at moments of the run, drawn as "picture" draws it, each object where the run has it (D195).
	const pictures = readPictures(fields['pictures'], time);
	// What the machine is expected to do, each a quantity the report gives, a bound, and a time (D249).
	const expect = readBaseHalfWorldExpectations(fields['expect'], time);
	if (expect.problem !== undefined) {
		throw new Refused(expect.problem);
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
		// A `set` of a name a file the world uses has is led to `shared` (D214).
		return { exitCode: 1, output: { ok: false, errors: await baseHalfWorldSetErrorsLed(reading.errors ?? [], text, worldFile, readText) } };
	}
	const world = reading.world;
	const sharedSet = baseHalfWorldSharedSet(set, world.sharedParameters);
	// What a person's hand does over the run, held against the world (D210).
	const hand = readBaseHalfWorldHand(fields['hand'], time, world);
	if (hand.problem !== undefined) {
		throw new Refused(hand.problem);
	}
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
		const boardShared = await gatherBaseHalfWorldShared(boardText, boardFile, readText, baseHalfBoardNamedFiles(boardText));
		// The board is read, and what is wrong with it said, in the words the window's worker says too.
		const read = readBaseHalfWorldRunBoard(object.name, object.board, boardText, name => engine.footprint(name), { ...boardShared, set: sharedSet }, otherFirmware.get(object.name));
		if (!read.board) {
			throw new Refused(read.problem);
		}
		const folder = dirname(path(boardFile));
		let firmware: Uint8Array | undefined;
		const chip = read.chip;
		if (chip) {
			let content: Uint8Array;
			try {
				// The firmware the request gives is taken from the folder the command runs in, as `--board` takes its own.
				content = await fs.readFile(chip.given ? path(chip.firmware) : resolve(folder, chip.firmware));
			} catch (error) {
				throw new Refused(`The firmware ${chip.firmware} of "${object.name}.${chip.part}" cannot be read: ${(error as NodeJS.ErrnoException).code === 'ENOENT' ? 'there is no such file' : (error as Error).message}.`);
			}
			// Intel HEX for an AVR chip, a UF2 file or a binary image for an RP2040 (D208).
			const bytes = readBaseHalfBoardFirmwareFile(content, chip.firmware, chip.kind);
			if (!bytes.bytes) {
				throw new Refused(`The firmware ${chip.firmware} of "${object.name}.${chip.part}" ${bytes.problem}.`);
			}
			firmware = bytes.bytes;
		}
		// What its EEPROM holds when the board is made, from the file its model names in the board's folder (D212).
		let eeprom: Uint8Array | undefined;
		if (chip?.eeprom !== undefined) {
			let content: Uint8Array;
			try {
				content = await fs.readFile(resolve(folder, chip.eeprom));
			} catch (error) {
				throw new Refused(`The EEPROM's file ${chip.eeprom} of "${object.name}.${chip.part}" cannot be read: ${(error as NodeJS.ErrnoException).code === 'ENOENT' ? 'there is no such file' : (error as Error).message}.`);
			}
			const bytes = readBaseHalfBoardEeprom(content, chip.kind);
			if (!bytes.bytes) {
				throw new Refused(`The EEPROM's file ${chip.eeprom} of "${object.name}.${chip.part}" ${bytes.problem}.`);
			}
			eeprom = bytes.bytes;
		}
		const netlistFiles = new Map<string, BaseHalfBoardNetlistFile>();
		for (const netlist of baseHalfBoardNetlistFiles(read.board)) {
			try {
				netlistFiles.set(netlist, { text: await fs.readFile(resolve(folder, netlist), 'utf8') });
			} catch (error) {
				netlistFiles.set(netlist, (error as NodeJS.ErrnoException).code === 'ENOENT' ? {} : { why: (error as Error).message });
			}
		}
		const run = baseHalfWorldRunBoardOf(object.name, read.board, firmware, netlist => netlistFiles.get(netlist) ?? {}, eeprom);
		if (!run.board) {
			throw new Refused(run.problem);
		}
		boards.push(run.board);
	}

	// What the request gives parts of the world's boards over the run, by their board's object and part, in the form a board alone
	// takes, its expressions of the time and of the world's parameters (D210).
	const given: (IBaseHalfBoardGiven & { readonly board: string })[] = [];
	const senseField = fields['sense'];
	if (senseField !== undefined) {
		if (typeof senseField !== 'object' || senseField === null || Array.isArray(senseField)) {
			throw new Refused('"sense" gives parts of the world\'s boards what they read over the run that the world does not work out, by the part written as "pcb.U5" and the thing it reads, a number or an expression of the time "t" and the world\'s parameters: {"pcb.U5": {"moisture": "60 - 2 * t"}}.');
		}
		const parameter = (name: string) => world.parameters.get(name);
		for (const [name, what] of Object.entries(senseField)) {
			const dot = name.indexOf('.');
			const board = boards.find(each => each.object === name.slice(0, dot));
			const part = board?.circuit.parts.find(each => each.name === name.slice(dot + 1));
			const worked = baseHalfBoardWorkedOutSense(name, part?.model);
			if (worked !== undefined) {
				throw new Refused(worked);
			}
			if (dot <= 0 || !board || !part || !baseHalfBoardReadsGiven(part.model)) {
				const readers = boards.flatMap(each => each.circuit.parts.filter(one => baseHalfBoardReadsGiven(one.model)).map(one => `"${each.object}.${one.name}"`));
				throw new Refused(`"sense" gives "${name}" what it reads, and it is ${!board || !part ? 'no part of a board of the world, written as "pcb.U5"' : 'a part that reads nothing a run is given'}: ${readers.length > 0 ? `the parts that read what is given are ${readers.join(', ')}` : 'the world\'s boards have no sensor chip, analog sensor, potentiometer, or encoder'}.`);
			}
			const read = readBaseHalfBoardGivenOf(name, part.name, what, part.model, parameter, ' and the world\'s parameters');
			if (!read.entries) {
				throw new Refused(read.problem);
			}
			given.push(...read.entries.map(entry => ({ ...entry, board: board.object })));
		}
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
	const { meshes, shared: sharing, bodies, faced } = await buildBaseHalfWorldMeshes(world, worldFile, readText, set, pictures.length > 0);
	// A picture of a display is of an SSD1306 of a board of the world (D207).
	for (const [index, picture] of pictures.entries()) {
		if (picture.part === undefined) {
			continue;
		}
		const dot = picture.part.indexOf('.');
		const board = boards.find(each => each.object === picture.part!.slice(0, dot));
		if (board?.circuit.parts.find(part => part.name === picture.part!.slice(dot + 1))?.model.is !== 'ssd1306') {
			const displays = boards.flatMap(each => each.circuit.parts.filter(part => part.model.is === 'ssd1306').map(part => `"${each.object}.${part.name}"`));
			throw new Refused(`pictures[${index}]: "${picture.part}" is no display of a board of the world: ${displays.length > 0 ? `its displays are ${displays.join(', ')}` : 'its boards have none'}.`);
		}
	}
	// What each picture draws: the objects it names, or every one but those it hides, of those that have a body.
	const drawn = pictures.map((picture, index) => {
		if (picture.part !== undefined) {
			return [];
		}
		const all = world.objects.map(object => object.name);
		for (const name of picture.objects ?? picture.hide ?? []) {
			if (!all.includes(name)) {
				throw new Refused(`pictures[${index}]: the world has no object named "${name}"; it has ${all.map(each => `"${each}"`).join(', ')}.`);
			}
		}
		const meant = all.filter(name => (picture.objects ? picture.objects.includes(name) : !picture.hide?.includes(name)) && bodies?.has(name));
		if (meant.length === 0) {
			throw new Refused(`pictures[${index}] draws no object that has a body: ${picture.objects ? 'those it names have none' : 'it hides all that have one'}.`);
		}
		return meant;
	});
	// Where the objects that move stand at each moment of a picture, taken as the run goes (D195), with what each display shows
	// then and each trail as far as it was made (D214).
	const taken = new Map<number, IRunMoment>();
	const moments = [...new Set(pictures.map(picture => picture.at))].sort((a, b) => a - b);
	const shownParts = (at: number) => [...new Set([
		...pictures.filter(picture => picture.at === at && picture.part !== undefined).map(picture => picture.part!),
		...pictures.some(picture => picture.at === at && picture.part === undefined) ? (world.displays ?? []).map(display => `${display.part.object}.${display.part.part}`) : []
	])];
	const physics = await loadBaseHalfWorldPhysics();
	const report = runBaseHalfWorld(world, boards, engine.chip, { engine: physics, meshes, shared: sharing }, { for: time, presses: press.map(one => ({ part: one.part, at: one.at, for: one.for, ...one.in !== undefined ? { in: one.in } : {}, ...one.most !== undefined ? { most: one.most } : {} })), serial: sent, ...expect.expectations.length > 0 ? { expect: expect.expectations } : {} },
		{ ambient, every: every as number | undefined, serialMost: BASEHALF_BOARD_RUN_SERIAL_REPORT_MOST, machine: () => performance.now(), ...hand.hand.length > 0 ? { hand: hand.hand } : {}, ...given.length > 0 ? { given } : {} },
		moments.length > 0 ? {
			at: moments, take: (at, moving, poses, _values, shown, placed) => taken.set(at, {
				moving, poses, shown: new Map(shownParts(at).map(part => [part, shown(part)])),
				trails: pictures.some(picture => picture.at === at && picture.part === undefined) ? (world.trails ?? []).map(trail => ({ trail, polylines: placed(baseHalfWorldTrailName(trail)) ?? [] })) : []
			})
		} : undefined);
	if (pictures.length === 0) {
		return { exitCode: exitCodeOf(report), output: report };
	}
	// Where each display's panel lies on its face as the world is drawn from its file, worked out once for its rows, as the view does (D214).
	const panelPlaces = new Map<string, readonly [BaseHalfWorldVec3, BaseHalfWorldVec3, BaseHalfWorldVec3] | undefined>();
	const panelPlace = (display: IBaseHalfWorldDisplay, rows: number) => {
		const key = `${display.object}\n${display.face}\n${rows}`;
		if (!panelPlaces.has(key)) {
			const shown = faced?.get(display.object);
			const faces = shown ? shown.faces.flatMap((name, face) => baseHalfWorldFaceNameMatches(display.face, name) ? [face] : []) : [];
			panelPlaces.set(key, shown && faces.length > 0 ? baseHalfWorldDisplayPlace(shown.mesh, faces, { columns: BASEHALF_BOARD_DISPLAY_COLUMNS, rows }, display) : undefined);
		}
		return panelPlaces.get(key);
	};
	// Each picture of the world as the run had it at its moment: what moves where it stood then, the rest where it stands.
	const written: string[] = [];
	for (const [index, picture] of pictures.entries()) {
		const at = taken.get(picture.at)!;
		if (picture.part !== undefined) {
			// A display's panel as the run had it at its moment (D207).
			const shown = at.shown.get(picture.part);
			try {
				await fs.mkdir(dirname(path(picture.out)), { recursive: true });
				await fs.writeFile(path(picture.out), encodeBaseHalfWorldPng(shown ? drawBaseHalfBoardDisplayPicture(shown) : drawBaseHalfBoardDisplayPicture({ rows: 64, pages: new Uint8Array(1024), strength: 0, version: 0 }), raw => deflateSync(raw)));
			} catch (error) {
				return { exitCode: 1, output: { ...report, ok: false, written, error: `${picture.out} cannot be written: ${(error as Error).message}.` } };
			}
			written.push(picture.out);
			continue;
		}
		const placed: IBaseHalfWorldPictureBody[] = drawn[index].flatMap(name => {
			const own = bodies!.get(name)!;
			const place = at.moving.indexOf(name);
			return place < 0 ? own : own.map(body => ({ mesh: baseHalfWorldMovedMesh(body.mesh, at.poses, place * 12), color: body.color }));
		});
		// What the run made by then, as the world view draws it (D214): each trail, unless the object it is made on is not drawn, and each
		// display whose object is drawn, on its face where the object stands then.
		const trails = at.trails.filter(each => !each.trail.on || drawn[index].includes(each.trail.on.object)).map(each => ({
			polylines: each.polylines,
			color: baseHalfWorldColor(each.trail.color ?? world.objects.find(object => object.name === each.trail.object)?.color)
		}));
		const panels = (world.displays ?? []).flatMap(display => {
			const shown = at.shown.get(`${display.part.object}.${display.part.part}`);
			const corners = drawn[index].includes(display.object) && shown ? panelPlace(display, shown.rows) : undefined;
			if (!shown || !corners) {
				return [];
			}
			const place = at.moving.indexOf(display.object);
			const moved = place < 0 ? corners : corners.map(corner => [0, 1, 2].map(row => {
				const m = place * 12 + row * 4;
				return at.poses[m] * corner[0] + at.poses[m + 1] * corner[1] + at.poses[m + 2] * corner[2] + at.poses[m + 3];
			}) as unknown as BaseHalfWorldVec3) as unknown as typeof corners;
			return [{ corners: moved, columns: BASEHALF_BOARD_DISPLAY_COLUMNS, rows: shown.rows, pixels: baseHalfBoardDisplayPixelColors(shown) }];
		});
		const image = drawBaseHalfWorldPicture(placed, { width: picture.size[0], height: picture.size[1], view: picture.view, background: BASEHALF_WORLD_PICTURE_BACKGROUND, edgeColor: BASEHALF_WORLD_PICTURE_EDGE, legend: true, trails, panels });
		try {
			// The folder of the file is made where it is not there, as the picture's of a world is.
			await fs.mkdir(dirname(path(picture.out)), { recursive: true });
			await fs.writeFile(path(picture.out), encodeBaseHalfWorldPng(image, raw => deflateSync(raw)));
		} catch (error) {
			return { exitCode: 1, output: { ...report, ok: false, written, error: `${picture.out} cannot be written: ${(error as Error).message}.` } };
		}
		written.push(picture.out);
	}
	return { exitCode: exitCodeOf(report), output: { ...report, written } };
}

/**
 * The exit code of a run that reported (D249): 2 where an expectation failed
 * and the run kept to physics to its end; otherwise 0 where it found nothing,
 * and 1 where something was found, the world or a board, or it left physics.
 */
function exitCodeOf(report: IBaseHalfWorldRunReport): number {
	if (report.expected?.some(each => each.result === 'failed') && !report.findings.some(finding => finding.kind === 'unphysical')) {
		return BASEHALF_WORLD_RUN_EXPECTATION_FAILED;
	}
	return report.ok ? 0 : 1;
}
