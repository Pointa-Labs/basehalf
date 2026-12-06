/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import type { BaseHalfBoardFootprintLibrary } from '../../../../platform/basehalfBoards/common/basehalfBoardFormat.js';
import { BASEHALF_BOARD_AMBIENT } from '../../../../platform/basehalfBoards/common/basehalfBoardRatings.js';
import type { BaseHalfBoardChipMaker, IBaseHalfBoardRunner } from '../../../../platform/basehalfBoards/common/basehalfBoardRun.js';
import type { IBaseHalfBoardStreamLine } from '../../../../platform/basehalfBoards/common/basehalfBoardSerialHost.js';
import { type IBaseHalfWorldRunBoard, type IBaseHalfWorldRunPull, type IBaseHalfWorldRunner, startBaseHalfWorldRun } from '../../../../platform/basehalfBoards/common/basehalfWorldRun.js';
import { readBaseHalfBoardEeprom } from '../../../../platform/basehalfBoards/common/basehalfBoardFirmware.js';
import { baseHalfWorldRunBoardOf, readBaseHalfWorldRunBoard } from '../../../../platform/basehalfBoards/common/basehalfWorldRunBoards.js';
import type { BaseHalfWorldVec3, IBaseHalfWorld, IBaseHalfWorldBodySense } from '../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import type { IBaseHalfWorldPhysicsMesh } from '../../../../platform/basehalfWorlds/common/basehalfWorldPhysics.js';
import type { IBaseHalfWorldPhysicsEngine } from '../../../../platform/basehalfWorlds/common/basehalfWorldPhysicsEngine.js';
import { BASEHALF_WORLD_RUN_FRAME_MS, BASEHALF_WORLD_RUN_TRAIL_FRAME_MOST, type IBaseHalfWorldRunFindingData, type IBaseHalfWorldRunNumber, type IBaseHalfWorldRunSerialData, type IBaseHalfWorldRunStreamData, type IBaseHalfWorldRunTrailData } from '../../worlds/common/basehalfWorldRunData.js';
import { BASEHALF_BOARD_RUN_FRAME_MS, BASEHALF_BOARD_RUN_PIECE, BASEHALF_BOARD_RUN_REST_MS, BASEHALF_BOARD_RUN_SERIAL_MOST, BASEHALF_BOARD_RUN_TIME_MS, BaseHalfRunButtons, BaseHalfRunLight, baseHalfRunMessageOf, type IBaseHalfRunClock, type IBaseHalfRunSlicing, sliceBaseHalfRun } from './basehalfBoardRuns.js';
import { BaseHalfBoardDisplayTeller } from './basehalfBoardDisplays.js';
import type { IBaseHalfBoardRunDisplayData } from '../../../../platform/basehalfBoards/common/basehalfBoardDisplay.js';
import type { BaseHalfBoardWorldRunReply, IBaseHalfBoardWorldRunRequest } from './basehalfBoardWorkerProtocol.js';

/**
 * What the window's worker does with a run of a world
 * (docs/specs/world-running.md, "A run in the world view"): it reads each
 * board of the world from the texts the window read, starts the runner the
 * command uses, advances it in step with real time in the slices of a
 * board's run, and tells the window what changed, at most 60 times a
 * second: the joints that a drive moves, the lights, the serial text, the
 * findings, the numbers of the run with the temperature of each body, what
 * each trail grew by, by its name, and where the lines sent to a port a line
 * at a time stand (D190). The worker's bundle takes this module in; a test
 * plays its clock and its timers.
 */

/** The clock, the timers, and the way to the window. */
export interface IBaseHalfWorldRunsHost extends IBaseHalfRunClock {
	post(reply: BaseHalfBoardWorldRunReply): void;
}

interface IWorldRunBoard {
	readonly object: string;
	readonly runner: IBaseHalfBoardRunner;
	readonly lights: Map<string, BaseHalfRunLight>;
	/** What the window was told of each display of the board, by its part (D207). */
	readonly displays: Map<string, BaseHalfBoardDisplayTeller>;
	/** How many findings of the board the window was told. */
	findings: number;
}

interface IWorldRun extends IBaseHalfRunSlicing {
	readonly id: number;
	readonly runner: IBaseHalfWorldRunner;
	readonly boards: readonly IWorldRunBoard[];
	readonly buttons: BaseHalfRunButtons;
	timer: number | undefined;
	/** The real time and the world's time when the run was last looked at for what changed, when its lights were, and the real time when the window was last told. */
	lookedAt: number;
	lookedTime: number;
	lightsAt: number;
	lightsTime: number;
	toldAt: number;
	/** The joints that a drive moves, and the value of each the window was told. */
	readonly driven: readonly string[];
	readonly joints: Map<string, number>;
	/** How many characters of each serial line the window was told, by the board's object and the pin. */
	readonly sent: Map<string, number>;
	/** How many of the world's own findings the window was told. */
	findings: number;
	/** The numbers of the run now, and what of each the window was told, by what it is of and its kind. */
	readonly numbersNow: () => IBaseHalfWorldRunNumber[];
	readonly numbers: Map<string, string>;
	/** Each trail by its name, with how many of its points kept for good the window was told, and the stretch being made as it was told last (D189, D190). */
	readonly trails: { readonly name: string; told: number; open: Float32Array }[];
	/** What the window was told of each port's lines sent a line at a time, by the board's object and the port's pin (D190). */
	readonly streams: Map<string, string>;
	/** Where the moving objects were when the window was last told, as twelve numbers each (D193). */
	poses: Float32Array;
	/** The force of the hand that pulls as the window was last told it, in newtons (D217). */
	hand: number | undefined;
}

/** A value of a number of the run to the figures the view shows. */
function figures(value: number, decimals: number): number {
	const scale = Math.pow(10, decimals);
	return Math.round(value * scale) / scale + 0;
}

/** The quantity a sense of the bodies sets of a sensor chip, by which its row is named (D210). */
const CHIP_QUANTITY: Readonly<Record<string, string>> = { accelerometer: 'acceleration', gyroscope: 'rotation', distance: 'distance', force: 'force' };

/**
 * The numbers of a run (docs/specs/world-running.md, "A run in the world
 * view", "The numbers of the run"): each body of a board with its
 * temperature and whether a heater of it was on since the last look (D189),
 * each sense by its part, each joint without ends, and each DC motor's
 * speed, in that order and each in the order of the file. Each call is a
 * look: what a heater did is told since the call before.
 */
function numbersOf(world: IBaseHalfWorld, runner: IBaseHalfWorldRunner, driven: ReadonlySet<string>): () => IBaseHalfWorldRunNumber[] {
	const senses = world.senses ?? [];
	const free = runner.joints.filter(name => driven.has(name) && !world.ranges?.has(name));
	const motors = runner.boards.flatMap(board => board.runner.actuators.filter(part => board.runner.actuator(part)?.is === 'motor').map(part => ({ board, part })));
	const bodies = runner.boards.flatMap(board => board.runner.bodies.map(body => ({ board, body, heated: 0 })));
	return () => {
		const held = runner.senses;
		const values = free.length > 0 ? runner.values() : undefined;
		return [
			...bodies.map((entry): IBaseHalfWorldRunNumber => {
				const now = entry.board.runner.body(entry.body);
				// A heater was on since the last look where the time it carried a current grew.
				const on = (now?.heated ?? 0) > entry.heated;
				entry.heated = now?.heated ?? 0;
				return { of: `${entry.board.object}.${entry.body}`, kind: 'celsius', value: figures(now?.celsius ?? BASEHALF_BOARD_AMBIENT, 1), on };
			}),
			...senses.flatMap((sense): IBaseHalfWorldRunNumber[] => {
				// A sensor of several outputs is said by the output each sense sets (D195).
				const output = sense.is === 'closed' || sense.is === 'wiper' || sense.is === 'cycles' ? undefined : (sense as IBaseHalfWorldBodySense).output;
				const part = `${sense.part.object}.${sense.part.part}${output !== undefined ? `.${output}` : ''}`;
				// A sensor chip is said by its part and its quantity, a chip sensed once for each (D210); one of three axes by each of its
				// axes, in its own directions (D207).
				const quantity = CHIP_QUANTITY[sense.is];
				const of = !held.has(part) && quantity !== undefined && (held.has(`${part}.${quantity}`) || held.has(`${part}.${quantity}.x`)) ? `${part}.${quantity}` : part;
				if (!held.has(of) && held.has(`${of}.x`)) {
					return ['x', 'y', 'z'].map(axis => ({ of: `${of}.${axis}`, kind: sense.is, value: figures(Number(held.get(`${of}.${axis}`) ?? 0), 3) }));
				}
				const now = held.get(of);
				return [{ of, kind: sense.is, value: sense.is === 'closed' || sense.is === 'touch' ? Number(now === true) : figures(Number(now ?? 0), 3) }];
			}),
			...free.map((name): IBaseHalfWorldRunNumber => ({ of: name, kind: 'joint', value: figures(values?.get(name) ?? 0, 3) })),
			...motors.map(({ board, part }): IBaseHalfWorldRunNumber => ({ of: `${board.object}.${part}`, kind: 'rpm', value: figures((board.runner.actuator(part)?.speed ?? 0) * 60, 1) }))
		];
	};
}

function numberKey(number: IBaseHalfWorldRunNumber): string {
	return `${number.kind}\n${number.of}`;
}

/** What of a number the window is told, to tell it again only when that changes: its value, and a heater's flame. */
function numberShown(number: IBaseHalfWorldRunNumber): string {
	return number.on ? `${number.value} on` : String(number.value);
}

/** Points as a frame tells them: four numbers each, x, y, z, and 1 where the point begins a polyline. */
function trailPoints(points: readonly BaseHalfWorldVec3[], begins: (index: number) => boolean): Float32Array {
	const array = new Float32Array(points.length * 4);
	points.forEach((point, index) => {
		array[index * 4] = point[0];
		array[index * 4 + 1] = point[1];
		array[index * 4 + 2] = point[2];
		array[index * 4 + 3] = begins(index) ? 1 : 0;
	});
	return array;
}

function samePoints(a: Float32Array, b: Float32Array): boolean {
	return a.length === b.length && a.every((value, index) => value === b[index]);
}


/** A joint moves in a frame where it moved more than this since it was last told, in its own unit (D193). */
export const BASEHALF_WORLD_RUN_JOINT_TOLD = 1e-4;

export class BaseHalfWorldRuns {

	private readonly runs = new Map<number, IWorldRun>();

	/** The runs whose physics is being loaded, by their numbers: one stopped meanwhile does not begin. */
	private readonly starting = new Set<number>();

	constructor(
		private readonly host: IBaseHalfWorldRunsHost,
		private readonly footprints: BaseHalfBoardFootprintLibrary,
		private readonly makeChip: BaseHalfBoardChipMaker,
		/** The solver of the physics, loaded for the first world that runs (D193). */
		private readonly physics: () => Promise<IBaseHalfWorldPhysicsEngine>
	) { }

	/** How many runs of worlds the worker holds. */
	get count(): number {
		return this.runs.size;
	}

	/** Starts a run once its physics is loaded, and says that it has begun or why it cannot. */
	start(request: IBaseHalfBoardWorldRunRequest): Promise<void> {
		// A run that is started again under its number takes the place of the one before.
		this.stop(request.id);
		this.starting.add(request.id);
		return this.physics().then(engine => {
			if (this.starting.delete(request.id)) {
				this.begin(request, engine);
			}
		}, error => {
			if (this.starting.delete(request.id)) {
				this.host.post({ type: 'basehalf.board.world.ended', id: request.id, message: `The physics engine could not be loaded: ${String((error as Error)?.message ?? error)}` });
			}
		});
	}

	/** Begins a run with its physics, and says that it has begun or why it cannot. */
	private begin(request: IBaseHalfBoardWorldRunRequest, engine: IBaseHalfWorldPhysicsEngine): void {
		const ended = (message: string) => this.host.post({ type: 'basehalf.board.world.ended', id: request.id, message });
		const { world } = request.files;
		let runner: IBaseHalfWorldRunner;
		const boards: IBaseHalfWorldRunBoard[] = [];
		try {
			// Each board is read from the texts the window read, and what is wrong is said in the command's words.
			for (const given of request.files.boards) {
				const read = readBaseHalfWorldRunBoard(given.object, given.file, given.text, this.footprints, given.shared);
				if (!read.board) {
					ended(read.problem);
					return;
				}
				if (read.chip && !given.firmware) {
					ended(`No firmware is given for "${given.object}.${read.chip.part}".`);
					return;
				}
				// What its EEPROM holds is read here from the file the window gave, by its chip's kind, in the command's words (D212).
				let eeprom: Uint8Array | undefined;
				if (read.chip && given.eeprom) {
					const bytes = readBaseHalfBoardEeprom(given.eeprom.content, read.chip.kind);
					if (!bytes.bytes) {
						ended(`The EEPROM's file ${given.eeprom.name} of "${given.object}.${read.chip.part}" ${bytes.problem}.`);
						return;
					}
					eeprom = bytes.bytes;
				}
				const run = baseHalfWorldRunBoardOf(given.object, read.board, read.chip ? given.firmware : undefined, netlist => given.netlists?.[netlist] ?? {}, eeprom);
				if (!run.board) {
					ended(run.problem);
					return;
				}
				boards.push(run.board);
			}
			// The bodies are the view's, where it had them when Run was pressed (D193).
			const meshes = new Map<string, IBaseHalfWorldPhysicsMesh>(request.files.meshes.map(mesh => [mesh.object, { positions: mesh.positions, triangles: mesh.triangles, ...mesh.density !== undefined ? { density: mesh.density } : {}, ...mesh.solid ? { solid: mesh.solid } : {} }]));
			runner = startBaseHalfWorldRun(world, boards, this.makeChip, { engine, meshes }, { serialMost: BASEHALF_BOARD_RUN_SERIAL_MOST });
		} catch (error) {
			// A world that cannot be run, and a program larger than its chip's memory, are refused in words.
			ended(baseHalfRunMessageOf(error));
			return;
		}
		// The bodies of the boards, with the most each takes, which the window draws an object that shows one against (D189).
		const bodies = boards.flatMap(board => [...board.circuit.bodies ?? []].map(([name, body]) => ({ of: `${board.object}.${name}`, ...body.most !== undefined ? { most: body.most } : {} })));
		const now = this.host.now();
		const driven = new Set((world.drives ?? []).map(drive => drive.joint));
		const values = runner.values();
		const run: IWorldRun = {
			id: request.id, runner, origin: now, piece: BASEHALF_BOARD_RUN_PIECE, timer: undefined,
			boards: runner.boards.map(board => ({ object: board.object, runner: board.runner, lights: new Map(board.runner.lights.map(light => [light, new BaseHalfRunLight()])), displays: new Map(board.runner.displays.map(display => [display, new BaseHalfBoardDisplayTeller()])), findings: board.runner.findings.length })),
			buttons: new BaseHalfRunButtons(this.host),
			lookedAt: now, lookedTime: 0, lightsAt: now, lightsTime: 0, toldAt: now,
			driven: runner.joints.filter(name => driven.has(name)),
			joints: new Map([...values].filter(([name]) => driven.has(name))),
			sent: new Map(), findings: runner.findings.length,
			numbersNow: numbersOf(world, runner, driven),
			numbers: new Map(),
			trails: runner.trails.map(name => ({ name, told: 0, open: new Float32Array(0) })),
			streams: new Map(),
			poses: Float32Array.from(runner.poses()),
			hand: undefined
		};
		const numbers = run.numbersNow();
		for (const number of numbers) {
			run.numbers.set(numberKey(number), numberShown(number));
		}
		this.runs.set(run.id, run);
		this.host.post({
			type: 'basehalf.board.world.started', id: run.id,
			boards: runner.boards.map(({ object, runner: board }) => ({ object, ...(board.chip ? { chip: board.chip } : {}), powered: board.runs, lights: [...board.lights] })),
			driven: run.driven,
			numbers,
			findings: [...this.worldFindings(runner.findings), ...run.boards.flatMap(board => this.boardFindings(board.object, board.runner.findings))],
			bodies,
			air: BASEHALF_BOARD_AMBIENT,
			moving: runner.moving,
			byHand: runner.byHand
		});
		run.timer = this.host.setTimeout(() => this.step(run), 0);
	}

	/** A control goes down, or is let go, by its object, as a board's button is: down for as long as it was held in the window. */
	press(id: number, object: string, down: boolean, held = 0): void {
		const run = this.runs.get(id);
		if (!run) {
			return;
		}
		run.buttons.press(object, down, held, pressed => {
			try {
				if (pressed) {
					run.runner.press(object);
				} else {
					run.runner.release(object);
				}
			} catch (error) {
				this.end(run, baseHalfRunMessageOf(error));
			}
		});
	}

	/** Text for the serial input of a board, by its object, at the port whose receiving pin `pin` names, or at its first. */
	send(id: number, board: string, text: string, pin?: string): void {
		const run = this.runs.get(id);
		const target = run?.boards.find(each => each.object === board);
		if (!run || !target) {
			return;
		}
		try {
			target.runner.send(text, pin);
		} catch (error) {
			this.end(run, baseHalfRunMessageOf(error));
		}
	}

	/** Lines for a port of a board, by its object, sent a line at a time, each after the board answers the one before (D190). */
	stream(id: number, board: string, pin: string | undefined, lines: readonly IBaseHalfBoardStreamLine[], after: string, file: string): void {
		const run = this.runs.get(id);
		const target = run?.boards.find(each => each.object === board);
		if (!run || !target) {
			return;
		}
		try {
			target.runner.stream({ lines, after, file }, pin);
		} catch (error) {
			this.end(run, baseHalfRunMessageOf(error));
		}
	}

	/** No more of the lines that go to a port of a board is sent. */
	stopStream(id: number, board: string, pin?: string): void {
		this.runs.get(id)?.boards.find(each => each.object === board)?.runner.stopStream(pin);
	}

	/** Sets joints that no drive moves, as a hand does. */
	set(id: number, values: Readonly<Record<string, number>>): void {
		const run = this.runs.get(id);
		if (!run) {
			return;
		}
		try {
			run.runner.set(new Map(Object.entries(values)));
		} catch (error) {
			this.end(run, baseHalfRunMessageOf(error));
		}
	}

	/** A person's hand pulls an object of the run toward a place, or lets go (D217). */
	pull(id: number, pull: IBaseHalfWorldRunPull | undefined): void {
		const run = this.runs.get(id);
		if (!run) {
			return;
		}
		try {
			run.runner.pull(pull);
		} catch (error) {
			this.end(run, baseHalfRunMessageOf(error));
		}
	}

	/** Ends a run. Nothing is said of it afterwards, and no timer of it is left, nor its physics. */
	stop(id: number): void {
		this.starting.delete(id);
		const run = this.runs.get(id);
		if (run) {
			this.runs.delete(id);
			if (run.timer !== undefined) {
				this.host.clearTimeout(run.timer);
				run.timer = undefined;
			}
			run.buttons.clear();
			run.runner.dispose();
		}
	}

	private end(run: IWorldRun, message: string): void {
		if (this.runs.get(run.id) === run) {
			this.stop(run.id);
			this.host.post({ type: 'basehalf.board.world.ended', id: run.id, message });
		}
	}

	/** One slice: the world's time goes on toward the real time since the run began, for as long as the slice allows. */
	private step(run: IWorldRun): void {
		run.timer = undefined;
		if (this.runs.get(run.id) !== run) {
			return;
		}
		let caughtUp: boolean;
		try {
			caughtUp = sliceBaseHalfRun(run, () => this.host.now());
		} catch (error) {
			this.end(run, baseHalfRunMessageOf(error));
			return;
		}
		this.tell(run);
		// A world that has caught up rests until it is next looked at, and no longer than a board rests: what moves is then
		// told at the rate of a frame of the screen, where resting a board's while would tell it at every other look.
		const rest = caughtUp ? Math.max(1, Math.min(BASEHALF_BOARD_RUN_REST_MS, run.lookedAt + BASEHALF_WORLD_RUN_FRAME_MS - this.host.now())) : 0;
		run.timer = this.host.setTimeout(() => this.step(run), rest);
	}

	private worldFindings(findings: IBaseHalfWorldRunner['findings']): IBaseHalfWorldRunFindingData[] {
		return findings.map(({ kind, where, at, message }) => ({ kind, where, at, message }));
	}

	private boardFindings(board: string, findings: IBaseHalfBoardRunner['findings']): IBaseHalfWorldRunFindingData[] {
		return findings.map(({ kind, where, at, message }) => ({ board, kind, where, at, message }));
	}

	/**
	 * Looks at what changed, not more often than a frame of a world's run, and
	 * tells the window: the joints, the serial text, the findings, and the
	 * numbers at once; the lights at the board view's span; and the time alone
	 * at its own, longer span.
	 */
	private tell(run: IWorldRun): void {
		const { runner } = run;
		const now = this.host.now();
		if (now - run.lookedAt < BASEHALF_WORLD_RUN_FRAME_MS || !(runner.time > run.lookedTime)) {
			return;
		}
		run.lookedAt = now;
		run.lookedTime = runner.time;
		const values = runner.values();
		const joints: Record<string, number> = {};
		for (const name of run.driven) {
			const value = values.get(name);
			// A joint is told where it moved more than a ten-thousandth of its unit since it was last told: what the physics' solver
			// leaves a joint at rest with is less (D193).
			const last = run.joints.get(name);
			if (value !== undefined && (last === undefined || Math.abs(value - last) > BASEHALF_WORLD_RUN_JOINT_TOLD)) {
				run.joints.set(name, value);
				joints[name] = value;
			}
		}
		// A light's strength is its share of the time since the last look, which the board view takes at most 30 times a second.
		const lights: Record<string, Record<string, number>> = {};
		const span = runner.time - run.lightsTime;
		if (now - run.lightsAt >= BASEHALF_BOARD_RUN_FRAME_MS && span > 0) {
			run.lightsAt = now;
			run.lightsTime = runner.time;
			for (const board of run.boards) {
				for (const [name, light] of board.lights) {
					const strength = light.look(board.runner.litFor(name), board.runner.litTimes(name), span);
					if (strength !== undefined) {
						(lights[board.object] ??= {})[name] = strength;
					}
				}
			}
		}
		const serial: IBaseHalfWorldRunSerialData[] = [];
		for (const board of run.boards) {
			for (const line of board.runner.serial) {
				const key = `${board.object}\n${line.pin}`;
				const more = line.sent - (run.sent.get(key) ?? 0);
				if (more > 0) {
					run.sent.set(key, line.sent);
					serial.push({ board: board.object, pin: line.pin, baud: line.baud, text: more < line.text.length ? line.text.slice(-more) : line.text });
				}
			}
		}
		const found = runner.findings;
		const findings = this.worldFindings(found.slice(run.findings));
		run.findings = found.length;
		for (const board of run.boards) {
			const ofBoard = board.runner.findings;
			findings.push(...this.boardFindings(board.object, ofBoard.slice(board.findings)));
			board.findings = ofBoard.length;
		}
		const numbers = run.numbersNow().filter(number => {
			const key = numberKey(number);
			const shown = numberShown(number);
			if (run.numbers.get(key) === shown) {
				return false;
			}
			run.numbers.set(key, shown);
			return true;
		});
		// What each trail grew by: the points kept for good since the window was last told, so many at most in a frame, and
		// the stretch being made as it stands where it differs from what was told of it (D189).
		const trails: Record<string, IBaseHalfWorldRunTrailData> = {};
		for (const trail of run.trails) {
			const grown = runner.trailGrown(trail.name, trail.told, BASEHALF_WORLD_RUN_TRAIL_FRAME_MOST);
			if (!grown) {
				continue;
			}
			const open = trailPoints(grown.open, index => index === 0 && grown.opens);
			if (grown.points.length === 0 && samePoints(open, trail.open)) {
				continue;
			}
			trail.told += grown.points.length;
			trail.open = open;
			trails[trail.name] = { kept: trailPoints(grown.points, index => grown.begins[index]), open };
		}
		// Where the lines sent to each port a line at a time stand, where that changed (D190): the newest sending of a port.
		const streams: IBaseHalfWorldRunStreamData[] = [];
		for (const board of run.boards) {
			const going = board.runner.streams;
			going.forEach((stream, index) => {
				if (going.slice(index + 1).some(later => later.pin === stream.pin)) {
					return;
				}
				const key = `${board.object}\n${stream.pin}`;
				const shown = JSON.stringify(stream);
				if (run.streams.get(key) !== shown) {
					run.streams.set(key, shown);
					streams.push({ board: board.object, ...stream });
				}
			});
		}
		// The pages of each display's panel that changed since the window was told them (D207).
		let displays: Record<string, Record<string, IBaseHalfBoardRunDisplayData>> | undefined;
		for (const board of run.boards) {
			for (const [part, teller] of board.displays) {
				const shown = board.runner.display(part);
				const told = shown ? teller.tell(shown) : undefined;
				if (told) {
					((displays ??= {})[board.object] ??= {})[part] = told;
				}
			}
		}
		// Where each moving object is, where one moved since the window was last told (D193).
		const poses = Float32Array.from(runner.poses());
		const moved = poses.some((each, index) => each !== run.poses[index]);
		if (moved) {
			run.poses = poses;
		}
		// What the hand that pulls gave since the window was last told, to two figures (D217).
		const given = runner.pullForce();
		const hand = given === undefined ? undefined : Number(given.toPrecision(2));
		const pulls = hand !== run.hand;
		run.hand = hand;
		if (Object.keys(joints).length === 0 && Object.keys(lights).length === 0 && serial.length === 0 && findings.length === 0 && numbers.length === 0 && Object.keys(trails).length === 0 && streams.length === 0 && !moved && !displays && !pulls && now - run.toldAt < BASEHALF_BOARD_RUN_TIME_MS) {
			return;
		}
		run.toldAt = now;
		this.host.post({
			type: 'basehalf.board.world.frame', id: run.id,
			time: Math.round(runner.time * 1000) / 1000,
			behind: Math.round(Math.max(0, (now - run.origin) / 1000 - runner.time) * 1000) / 1000,
			joints, lights, serial, findings, numbers, trails, streams,
			...moved ? { poses } : {},
			...displays ? { displays } : {},
			...pulls && hand !== undefined ? { hand } : {}
		});
	}
}
