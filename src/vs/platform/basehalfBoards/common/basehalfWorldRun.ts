/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { hasKey } from '../../../base/common/types.js';
import { BaseHalfWorldExpressionError, baseHalfWorldExpressionNames, evaluateBaseHalfWorldCondition, evaluateBaseHalfWorldExpression } from '../../basehalfWorlds/common/basehalfWorldExpressions.js';
import { BaseHalfWorldVec3, BaseHalfWorldWritten, IBaseHalfWorld, IBaseHalfWorldBoardPart, IBaseHalfWorldSense, IBaseHalfWorldTrail, baseHalfWorldTrailName } from '../../basehalfWorlds/common/basehalfWorldFormat.js';
import { BaseHalfWorldTrailPath, IBaseHalfWorldRunTrail, IBaseHalfWorldRunTrailGrown, IBaseHalfWorldRunTrailNow, baseHalfWorldTrailKept, baseHalfWorldWrittenPlace, baseHalfWorldWrittenPlaceBack } from '../../basehalfWorlds/common/basehalfWorldTrails.js';
import { baseHalfBoardEncoderContacts } from './basehalfBoardActuators.js';
import { BaseHalfBoardModel, IBaseHalfBoardCircuit } from './basehalfBoardCircuit.js';
import type { IBaseHalfBoardCopperAt } from './basehalfBoardCopperCurrent.js';
import { IBaseHalfBoardNetlist } from './basehalfBoardLogic.js';
import { BASEHALF_BOARD_RUN_LIST_MOST, BASEHALF_BOARD_RUN_LONGEST, BASEHALF_BOARD_RUN_STEP, BaseHalfBoardChipMaker, BaseHalfBoardSensed, IBaseHalfBoardRunReport, IBaseHalfBoardRunner, IBaseHalfBoardSend, startBaseHalfBoardRun } from './basehalfBoardRun.js';
import { IBaseHalfBoardLinesSend } from './basehalfBoardSerialHost.js';

/**
 * The run of a world (docs/specs/world-running.md): every board the world
 * holds runs its firmware, as its board's run does, and the joints on one
 * time base. An actuator of a board moves the joints its drives name, which
 * stop at their ends; the senses set the input parts of the boards from the
 * joints. The run goes on in steps of a millisecond, in each of which the
 * boards run in the order of the world's objects. It is here, beside the run
 * of a board, since a world runs through its boards and the engine of worlds
 * imports nothing of boards; the world file's drives, senses, and controls
 * are read by the reader of worlds. It reads no clock but the chips', so the
 * same files and request give the same report, however the runner was
 * advanced.
 */

/** A board the world holds, as its run takes it: the object that is the board, its circuit, its firmware, and the netlists of its logic. */
export interface IBaseHalfWorldRunBoard {
	readonly object: string;
	readonly circuit: IBaseHalfBoardCircuit;
	readonly firmware: Uint8Array | undefined;
	readonly netlists?: ReadonlyMap<string, IBaseHalfBoardNetlist>;
	/** The copper of its nets at their pins, which its run holds to their currents (D191): of its nets without pours, in a world. */
	readonly copper?: IBaseHalfBoardCopperAt;
}

export interface IBaseHalfWorldRunOptions {
	/** The most characters kept of what a serial line sent, the newest: all of it when left out. */
	readonly serialMost?: number;
	/** The air around every board, in degrees Celsius. */
	readonly ambient?: number;
	/** The time between two samples of a joint, and of a body of a board, in the report, in seconds: a whole number of milliseconds, 0.1 unless given. */
	readonly every?: number;
}

/** A world that cannot be run, in words that say what is wrong and what there is. */
export class BaseHalfWorldRunError extends Error { }

/** The kinds of what the world finds: an actuator held at a joint's end that does not slip. */
export type BaseHalfWorldRunFindingKind = 'stalled' | 'lost steps';

export interface IBaseHalfWorldRunFinding {
	readonly kind: BaseHalfWorldRunFindingKind;
	/** The actuator, as `pcb.M1`. */
	readonly where: string;
	readonly at: number;
	readonly message: string;
}

/** What the report says of a joint (docs/specs/world-running.md, "The command for agents"). */
export interface IBaseHalfWorldRunJoint {
	readonly start: number;
	readonly end: number;
	readonly least: number;
	readonly most: number;
	readonly travel: number;
	readonly moves: readonly { readonly from: number; readonly to: number; readonly start: number; readonly end: number }[] | number;
	/** Each time it came to an end, and left it; with `slipped` where a drive that slips ran on there: when, and how far beyond the end (D187). */
	readonly ends?: readonly { readonly at: number; readonly end: number; readonly left?: number; readonly slipped?: { readonly from: number; readonly to: number; readonly by: number } }[];
	readonly samples: readonly number[];
}

export type IBaseHalfWorldRunSense =
	| { readonly is: 'closed'; readonly closed: readonly (readonly [number, number])[]; readonly times: number }
	| { readonly is: 'wiper'; readonly start: number; readonly end: number; readonly least: number; readonly most: number }
	| { readonly is: 'cycles'; readonly end: number; readonly edges: number };

export interface IBaseHalfWorldRunReport {
	readonly ok: boolean;
	readonly ran: number;
	/** The time between two samples of a joint, in seconds. */
	readonly every: number;
	readonly joints: Readonly<Record<string, IBaseHalfWorldRunJoint>>;
	readonly senses?: Readonly<Record<string, IBaseHalfWorldRunSense>>;
	/** Each trail by its object, for a world with trails (docs/specs/world-running.md, "Trails"). */
	readonly trails?: Readonly<Record<string, IBaseHalfWorldRunTrail>>;
	/** Each press, with `held` for a control that latches: whether its part is pressed after it (D187). */
	readonly presses?: readonly { readonly part: string; readonly at: number; readonly changed: boolean; readonly held?: boolean }[];
	readonly boards: Readonly<Record<string, IBaseHalfBoardRunReport>>;
	readonly findings: readonly IBaseHalfWorldRunFinding[];
	readonly notModelled: string;
}

export const BASEHALF_WORLD_RUN_NOT_MODELLED = 'What moves has no mass, force, or friction: a motor turns at the speed its voltage and its time constant give, a joint stops at its ends, and a drive slips only where it says so. A sense is a condition of joints, not of bodies that touch. The heat of motors and drivers, a stepper\'s coils and its torque, and wires between boards are not modelled.';
/** What a world with trails does not model of them, after the rest. */
export const BASEHALF_WORLD_RUN_NOT_MODELLED_TRAILS = 'A trail is the path of a point: what it lays, its width, its height, and the solid it makes, are not modelled.';

/** A joint that stands still for this long, in seconds, has ended its move. */
const REST = 0.01;
/** The samples of a joint in the report, at most, the first with them. */
const SAMPLES_MOST = 201;
/** The steps in a second. */
const STEPS_A_SECOND = Math.round(1 / BASEHALF_BOARD_RUN_STEP);

/**
 * A run of a world that is advanced step by step, as a board's runner is:
 * to a time, with a control pressed and let go and text sent at any moment
 * between, and asked at any moment what the joints, the boards, the
 * actuators, and the senses do now.
 */
export interface IBaseHalfWorldRunner {
	/** The boards, by their objects' names, in the order of the world, each with its runner. */
	readonly boards: readonly { readonly object: string; readonly runner: IBaseHalfBoardRunner }[];
	/** The joints the run moves or senses, by their names, in the order of the file's parameters. */
	readonly joints: readonly string[];
	/** How long the world has run, in seconds: the time it was last advanced to. */
	readonly time: number;
	advance(to: number): void;
	/** The values every joint of the world stands at now, by its name, together: what poses the world's bodies. */
	values(): ReadonlyMap<string, number>;
	/**
	 * Presses a control's part now, by the part as `pcb.SW1` or by the
	 * control's object, and lets it go. Answers whether a net of its board
	 * changed its level. A control that latches turns over at each press and
	 * stays: a press presses its part or lets it go, and a release does
	 * nothing (D187).
	 */
	press(target: string): boolean;
	release(target: string): boolean;
	/** The parts that controls that latch hold pressed now, each as `pcb.J8` (D187). */
	readonly latched: ReadonlySet<string>;
	/** Sends text to a board's serial input, by the board's object, at the port whose receiving pin `pin` names by the chip's own name (`PJ0`), or at its first. Answers whether the board took it. */
	send(object: string, text: string, pin?: string): boolean;
	/**
	 * Sends lines to a board's serial port a line at a time from now on, by
	 * the board's object and the port's receiving pin, each after the board's
	 * answer to the one before (D190). Answers whether the board has the port.
	 */
	stream(object: string, lines: Omit<IBaseHalfBoardLinesSend, 'at' | 'pin'>, pin?: string): boolean;
	/** No more of the lines that go to a board's port is sent. */
	stopStream(object: string, pin?: string): void;
	/**
	 * Sets joints that no drive moves now, as a hand turns a knob or opens a
	 * lid (docs/specs/world-running.md, "The runner"): each stands at its
	 * value at once, within its range, and every sense that reads it is
	 * worked out again. A joint that a drive moves, and a name that is no
	 * joint, are not set. Answers whether a joint moved.
	 */
	set(values: ReadonlyMap<string, number>): boolean;
	/** Whether each sense holds now: a switch closed, a wiper where it stands, an encoder's cycles, by its part as `pcb.XMIN`. */
	readonly senses: ReadonlyMap<string, boolean | number>;
	/** What the world found so far, in the order it was found: its own; a board's are its runner's. */
	readonly findings: readonly IBaseHalfWorldRunFinding[];
	/** The trails by their names, in the order of the file's trails: each its object's name unless it has one of its own (docs/specs/world-running.md, "Trails", D190). */
	readonly trails: readonly string[];
	/** A trail's path so far, by its name: the polylines kept with the stretch being made, its length, and whether it is being made now. */
	trail(name: string): IBaseHalfWorldRunTrailNow | undefined;
	/** What a trail's path grew by from its `from`th point kept for good on, by its name: at most `most` points kept for good, and the stretch being made after them (D189). */
	trailGrown(name: string, from: number, most: number): IBaseHalfWorldRunTrailGrown | undefined;
	report(): IBaseHalfWorldRunReport;
}

function seconds(value: number): number {
	return Math.round(value * 1e6) / 1e6;
}

function value(of: number): number {
	return Math.round(of * 1e6) / 1e6 + 0;
}

function partText(part: IBaseHalfWorldBoardPart): string {
	return `${part.object}.${part.part}`;
}

/** The model a sense is for, as its form names it. */
const SENSED_MODEL: Readonly<Record<IBaseHalfWorldSense['is'], { readonly model: BaseHalfBoardModel['is']; readonly what: string }>> = {
	closed: { model: 'button', what: 'a button, which is closed while its condition holds' },
	wiper: { model: 'potentiometer', what: 'a potentiometer, whose wiper it moves' },
	cycles: { model: 'encoder', what: 'an encoder, whose contacts it turns' }
};

interface IJoint {
	readonly name: string;
	readonly range: readonly [number, number] | undefined;
	value: number;
	readonly start: number;
	least: number;
	most: number;
	travel: number;
	/** The move it is in, and those it made. */
	moving: { from: number; start: number; at: number; last: number; way: number } | undefined;
	readonly moves: { from: number; to: number; start: number; end: number }[];
	moveCount: number;
	readonly ends: { at: number; end: number; left?: number; slipped?: { from: number; to: number; by: number } }[];
	readonly samples: number[];
	/** The senses that read it, directly or through a parameter worked out from it. */
	readonly senses: ISense[];
}

interface ISense {
	readonly sense: IBaseHalfWorldSense;
	readonly board: number;
	/** What it holds now: a switch closed, a wiper's place, an encoder's cycles with its contacts. */
	last: boolean | number | undefined;
	contacts: readonly [boolean, boolean] | undefined;
	// What the report says of it.
	readonly closed: [number, number | undefined][];
	times: number;
	start: number | undefined;
	least: number;
	most: number;
	edges: number;
}

interface IDrive {
	readonly joint: IJoint;
	readonly per: number;
	readonly slips: boolean;
}

/** A piece of a feed's way: the points of the way between two forward moves of its joint, the way they make, and where the second put the point (D190). */
interface IFeedPiece {
	readonly points: readonly BaseHalfWorldVec3[];
	readonly way: number;
	readonly end: BaseHalfWorldVec3;
}

/** A trail while the world runs: what it reads, and its path. */
interface ITrail {
	readonly trail: IBaseHalfWorldTrail;
	/** Its name, its object's unless it has one of its own (D190). */
	readonly name: string;
	readonly path: BaseHalfWorldTrailPath;
	/** The joints it reads: of its object's placement and of its `on` object's, the parameters worked out for them, and its `while`. */
	readonly reads: readonly IJoint[];
	/**
	 * For a trail made while a joint feeds (D190): that joint; where the point
	 * was last taken; the way since the joint last moved forward, its points,
	 * how many it may have before they are kept to the path's tolerance, and
	 * how long it is; the way of the last piece of the stretch being made; and
	 * a piece that waits for the piece after it to be measured by.
	 */
	readonly feed: IJoint | undefined;
	at: BaseHalfWorldVec3 | undefined;
	pending: BaseHalfWorldVec3[];
	pendingMost: number;
	pendingWay: number;
	lastWay: number | undefined;
	held: IFeedPiece | undefined;
}

/** The points of the way since a feed last moved forward that are kept whole; more are kept to the tolerance of a path, which holds what a trail could take of them. */
const PENDING_MOST = 4096;
/** A way of a feed's piece as long as twice the way it is measured by is no longer than it, to a millionth of the world's unit: the sums of steps differ by less (D190). */
const WAY_NEAR = 1e-6;

function distance(a: BaseHalfWorldVec3, b: BaseHalfWorldVec3): number {
	return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
}

/**
 * Starts a run of a world. Each board the world holds is given with its
 * circuit and its firmware; a world that cannot be run is refused with a
 * `BaseHalfWorldRunError` in words.
 */
export function startBaseHalfWorldRun(world: IBaseHalfWorld, given: readonly IBaseHalfWorldRunBoard[], makeChip: BaseHalfBoardChipMaker, options: IBaseHalfWorldRunOptions = {}): IBaseHalfWorldRunner {
	const boardObjects = world.objects.filter(object => object.board !== undefined).map(object => object.name);
	if (boardObjects.length === 0) {
		throw new BaseHalfWorldRunError('The world holds no board to run: a world runs the boards it holds, each an object written with "board".');
	}
	const indexOf = new Map(given.map((board, index) => [board.object, index]));
	/** The part of a board an entry names, with its model, or the words of why it is not one of the kinds it is to be. */
	const partOf = (part: IBaseHalfWorldBoardPart, kinds: readonly BaseHalfBoardModel['is'][], what: string, path: string) => {
		const index = indexOf.get(part.object);
		if (index === undefined) {
			throw new BaseHalfWorldRunError(`${path}: the board of "${part.object}" is not run.`);
		}
		const found = given[index].circuit.parts.find(each => each.name === part.part);
		if (!found || !kinds.includes(found.model.is)) {
			throw new BaseHalfWorldRunError(`${path}: "${partText(part)}" is ${found ? `a part whose model is "${found.model.is}"` : `no part with a model on the board of "${part.object}"`}, and ${what}.`);
		}
		return { index, part: found };
	};

	// The joints: the parameters with a range, and those a drive moves without ends.
	const joints = new Map<string, IJoint>();
	const jointOf = (name: string) => {
		let joint = joints.get(name);
		if (!joint) {
			const start = world.parameters.get(name)!;
			const range = world.ranges?.get(name);
			joint = { name, range, value: start, start, least: start, most: start, travel: 0, moving: undefined, moves: [], moveCount: 0, ends: [], samples: [], senses: [] };
			if (range && (start === range[0] || start === range[1])) {
				joint.ends.push({ at: 0, end: start });
			}
			joints.set(name, joint);
		}
		return joint;
	};
	for (const name of world.ranges?.keys() ?? []) {
		jointOf(name);
	}
	const drives = new Map<string, IDrive[]>();
	for (const drive of world.drives ?? []) {
		partOf(drive.part, ['motor', 'stepper', 'servo'], 'a drive is moved by a motor, a stepper, or a servo', drive.path);
		drives.set(partText(drive.part), [...drives.get(partText(drive.part)) ?? [], { joint: jointOf(drive.joint), per: drive.per, slips: drive.slips }]);
	}
	for (const control of world.controls ?? []) {
		partOf(control.part, ['button'], 'a control presses a button', control.path);
	}
	for (const light of world.lights ?? []) {
		partOf(light.part, ['led'], 'a light of the world shows a part whose model is "led"', light.path);
	}
	// An object that shows a body shows one of its board's (D189).
	for (const heat of world.heats ?? []) {
		const index = indexOf.get(heat.body.object);
		const bodies = index === undefined ? undefined : [...given[index].circuit.bodies?.keys() ?? []];
		if (!bodies) {
			throw new BaseHalfWorldRunError(`${heat.path}: the board of "${heat.body.object}" is not run.`);
		}
		if (!bodies.includes(heat.body.body)) {
			throw new BaseHalfWorldRunError(`${heat.path}: "${heat.body.object}.${heat.body.body}" is no body of the board of "${heat.body.object}", ${bodies.length > 0 ? `whose bodies are ${bodies.map(name => `"${name}"`).join(', ')}` : 'which has none: a board file names the bodies its heaters heat in "bodies"'}.`);
		}
	}
	/** The joints a drive moves, which nothing but the run sets. */
	const driven = new Set([...drives.values()].flatMap(list => list.map(drive => drive.joint.name)));

	// The parameters worked out from a joint, which a sense that names them reads at the joint's value.
	const expressions = world.expressions ?? new Map<string, string>();
	const fromJoints = new Map<string, Set<string>>();
	for (const [name, text] of expressions) {
		if (joints.has(name)) {
			continue;
		}
		const of = new Set<string>();
		for (const used of baseHalfWorldExpressionNames(text)) {
			if (joints.has(used)) {
				of.add(used);
			}
			fromJoints.get(used)?.forEach(joint => of.add(joint));
		}
		if (of.size > 0) {
			fromJoints.set(name, of);
		}
	}
	/** A parameter's value now: a joint's where it stands, one worked out from a joint worked out again, and the others as the file has them. */
	const parameterNow = (memo: Map<string, number>) => {
		const lookup = (name: string): number | undefined => {
			const joint = joints.get(name);
			if (joint) {
				return joint.value;
			}
			if (!fromJoints.has(name)) {
				return world.parameters.get(name);
			}
			let known = memo.get(name);
			if (known === undefined) {
				known = evaluateBaseHalfWorldExpression(expressions.get(name)!, lookup);
				memo.set(name, known);
			}
			return known;
		};
		return lookup;
	};

	const senses: ISense[] = [];
	for (const sense of world.senses ?? []) {
		const { index } = partOf(sense.part, [SENSED_MODEL[sense.is].model], `a sense of "${sense.is}" sets ${SENSED_MODEL[sense.is].what}`, sense.path);
		const entry: ISense = { sense, board: index, last: undefined, contacts: undefined, closed: [], times: 0, start: undefined, least: Infinity, most: -Infinity, edges: 0 };
		senses.push(entry);
		for (const used of baseHalfWorldExpressionNames(sense.text)) {
			const reads = joints.has(used) ? [used] : [...fromJoints.get(used) ?? []];
			for (const joint of reads) {
				if (!joints.get(joint)!.senses.includes(entry)) {
					joints.get(joint)!.senses.push(entry);
				}
			}
		}
	}
	// The trails (docs/specs/world-running.md, "Trails"): each reads the joints of its object's placement, and those of its
	// `while`, directly or through the parameters worked out from them.
	const trails: ITrail[] = [];
	for (const trail of world.trails ?? []) {
		// The object it is made on is placed by its joints too (D190).
		const placements = [trail.placement, ...trail.on ? [trail.on.placement] : []];
		const texts = [...placements.flatMap(placement => [...placement.at, ...placement.rotate, ...placement.turns.flatMap(turn => [...turn.at, ...turn.axis, turn.angle])]), ...trail.while.is === 'condition' ? [trail.while.condition] : []]
			.filter((written): written is string => typeof written === 'string');
		const reads = new Set<IJoint>();
		for (const text of texts) {
			for (const used of baseHalfWorldExpressionNames(text)) {
				for (const joint of joints.has(used) ? [used] : [...fromJoints.get(used) ?? []]) {
					reads.add(joints.get(joint)!);
				}
			}
		}
		// A trail whose joint is none, as a parameter that no drive moves and that has no range, is never made.
		const feed = trail.while.is === 'joint' ? joints.get(trail.while.joint) : undefined;
		if (feed) {
			reads.add(feed);
		}
		trails.push({ trail, name: baseHalfWorldTrailName(trail), path: new BaseHalfWorldTrailPath(), reads: [...reads], feed, at: undefined, pending: [], pendingMost: PENDING_MOST, pendingWay: 0, lastWay: undefined, held: undefined });
	}

	// The joints the report says: those the drives move and those the senses read, in the order of the file's parameters.
	const reported = [...world.parameters.keys()].filter(name => joints.has(name) && ([...drives.values()].some(list => list.some(drive => drive.joint.name === name)) || joints.get(name)!.senses.length > 0));

	const findings: IBaseHalfWorldRunFinding[] = [];
	/** The actuators already found held. */
	const said = new Set<string>();
	/** The motors and the servos that drive a joint, which may stall at its end. */
	const stallable = new Map<string, { readonly board: number; readonly part: string; readonly linked: readonly IDrive[] }>();
	for (const drive of world.drives ?? []) {
		const named = partText(drive.part);
		const { index, part } = partOf(drive.part, ['motor', 'stepper', 'servo'], 'a drive is moved by a motor, a stepper, or a servo', drive.path);
		if (part.model.is !== 'stepper') {
			stallable.set(named, { board: index, part: part.name, linked: drives.get(named)! });
		}
	}
	let time = 0;
	/** The board that runs now in the step, by its place in the order, and the end of the step; none outside a step. */
	let running = -1;
	let stepEnds = 0;
	let reportedRun: IBaseHalfWorldRunReport | undefined;
	const every = Math.max(BASEHALF_BOARD_RUN_STEP, Math.round((options.every ?? 0.1) * STEPS_A_SECOND) / STEPS_A_SECOND);

	/** What a sense holds with the joints as they stand, and what is set on its part. */
	const senseNow = (entry: ISense): { readonly holds: boolean | number; readonly sensed: BaseHalfBoardSensed } => {
		const lookup = parameterNow(new Map());
		try {
			if (entry.sense.is === 'closed') {
				const closed = evaluateBaseHalfWorldCondition(entry.sense.text, lookup);
				return { holds: closed, sensed: { is: 'closed', closed } };
			}
			const number = evaluateBaseHalfWorldExpression(entry.sense.text, lookup);
			return entry.sense.is === 'wiper' ? { holds: Math.min(1, Math.max(0, number)), sensed: { is: 'wiper', wiper: number } } : { holds: number, sensed: { is: 'cycles', cycles: number } };
		} catch (error) {
			if (error instanceof BaseHalfWorldExpressionError) {
				throw new BaseHalfWorldRunError(`${entry.sense.path}: "${entry.sense.text}" cannot be worked out at ${[...joints.values()].map(joint => `${joint.name} = ${value(joint.value)}`).join(', ')}: ${error.message}.`);
			}
			throw error;
		}
	};

	/** Works a sense out again at a time, and sets its part where what it holds changed. */
	const update = (entry: ISense, at: number) => {
		const { holds, sensed } = senseNow(entry);
		if (entry.sense.is === 'cycles') {
			const contacts = baseHalfBoardEncoderContacts(holds as number);
			const changed = !entry.contacts || contacts[0] !== entry.contacts[0] || contacts[1] !== entry.contacts[1];
			if (entry.contacts && changed) {
				entry.edges += Number(contacts[0] !== entry.contacts[0]) + Number(contacts[1] !== entry.contacts[1]);
			}
			entry.last = holds;
			if (!changed) {
				return;
			}
			entry.contacts = contacts;
		} else {
			if (entry.last === holds) {
				return;
			}
			entry.last = holds;
		}
		if (entry.sense.is === 'closed') {
			const open = entry.closed.length > 0 && entry.closed[entry.closed.length - 1][1] === undefined;
			if (holds && !open) {
				entry.times++;
				if (entry.closed.length < BASEHALF_BOARD_RUN_LIST_MOST) {
					entry.closed.push([at, undefined]);
				}
			} else if (!holds && open) {
				entry.closed[entry.closed.length - 1][1] = at;
			}
		} else if (entry.sense.is === 'wiper') {
			entry.start ??= holds as number;
			entry.least = Math.min(entry.least, holds as number);
			entry.most = Math.max(entry.most, holds as number);
		}
		// A board that runs after the one that moved the joint, in this step, has the change at its time; one that ran
		// before has it at the end of the step.
		const runner = boards[entry.board].runner;
		runner.sense(entry.sense.part.part, sensed, running >= 0 && entry.board < running ? stepEnds : at);
	};

	/**
	 * A joint moves by so much at a time: it stops at its ends, and what reads
	 * it is worked out again. Its value is kept to a thousand-millionth of its
	 * unit, so that steps add up to the value they make: 784 steps of 0.0125
	 * from 10 are 0.2, where a switch at 0.2 closes. Answers how far it moved.
	 */
	const moveJoint = (joint: IJoint, by: number, at: number): number => {
		const sum = joint.value + by;
		let to = Math.abs(sum) < 1e6 ? Math.round(sum * 1e9) / 1e9 : sum;
		if (joint.range) {
			to = Math.min(joint.range[1], Math.max(joint.range[0], to));
		}
		const moved = to - joint.value;
		if (moved === 0) {
			return 0;
		}
		const wasAtEnd = joint.range !== undefined && (joint.value === joint.range[0] || joint.value === joint.range[1]);
		joint.value = to;
		joint.travel += Math.abs(moved);
		joint.least = Math.min(joint.least, to);
		joint.most = Math.max(joint.most, to);
		// Its moves: a stretch one way without standing still for 10 ms.
		const way = Math.sign(moved);
		const move = joint.moving;
		if (move && (move.way !== way || at - move.at > REST)) {
			closeMove(joint);
		}
		if (!joint.moving) {
			joint.moving = { from: at, start: to - moved, at, last: to, way };
		} else {
			joint.moving.at = at;
			joint.moving.last = to;
		}
		if (joint.range) {
			const atEnd = to === joint.range[0] || to === joint.range[1];
			if (wasAtEnd && !atEnd) {
				const last = joint.ends[joint.ends.length - 1];
				if (last && last.left === undefined) {
					last.left = at;
				}
			}
			if (atEnd && joint.ends.length < BASEHALF_BOARD_RUN_LIST_MOST) {
				joint.ends.push({ at, end: to });
			}
		}
		for (const entry of joint.senses) {
			update(entry, at);
		}
		return moved;
	};
	/** The parameters as they stand now, worked out at a trail's point, in the words of what cannot be. */
	const trailLookup = <T>(entry: ITrail, work: (lookup: (name: string) => number | undefined) => T): T => {
		try {
			return work(parameterNow(new Map()));
		} catch (error) {
			if (error instanceof BaseHalfWorldExpressionError) {
				throw new BaseHalfWorldRunError(`${entry.trail.path}: the trail of "${entry.trail.object}" cannot be worked out at ${[...joints.values()].map(joint => `${joint.name} = ${value(joint.value)}`).join(', ')}: ${error.message}.`);
			}
			throw error;
		}
	};
	/**
	 * Where a trail's point is, with the joints as they stand: where its
	 * object's placement puts it, and for a trail made on an object, taken
	 * back through that object's placement into its own coordinates (D190).
	 */
	const trailPoint = (entry: ITrail): BaseHalfWorldVec3 => trailLookup(entry, lookup => {
		const value = (written: BaseHalfWorldWritten) => typeof written === 'number' ? written : evaluateBaseHalfWorldExpression(written, lookup);
		const point = baseHalfWorldWrittenPlace(entry.trail.placement, value)(entry.trail.point);
		const on = entry.trail.on;
		return on ? baseHalfWorldWrittenPlaceBack(on.placement, value)(point) : point;
	});
	/** A piece of a feed's way is the trail: its points are the stretch's, and its way the stretch's last piece. */
	const takePiece = (entry: ITrail, piece: IFeedPiece) => {
		for (const point of piece.points) {
			entry.path.add(point);
		}
		entry.path.add(piece.end);
		entry.lastWay = piece.way;
	};
	/** A piece of a feed's way is no trail: the stretch ends at the forward move before it, and the next begins at the one that ends it. */
	const breakAt = (entry: ITrail, piece: IFeedPiece) => {
		entry.path.end();
		entry.path.add(piece.end);
		entry.lastWay = undefined;
	};
	/** A feed's stretch ends where its joint last moved forward: what waits to be measured is not of it, and the forward move that ends a piece that waits begins a stretch of its own. */
	const endFeed = (entry: ITrail) => {
		if (entry.held) {
			breakAt(entry, entry.held);
			entry.held = undefined;
		}
		entry.path.end();
		entry.pending = [];
		entry.pendingMost = PENDING_MOST;
		entry.pendingWay = 0;
		entry.lastWay = undefined;
	};
	/**
	 * A trail after the joints it reads moved, by how far each moved
	 * (docs/specs/world-running.md, "Trails"). One made while a condition holds
	 * goes on where it holds. One made while a joint feeds goes from each
	 * forward move of that joint to the next, whatever the time between them
	 * (D190): the way of the point between two forward moves is the trail
	 * where it is no longer than twice the way between the two before them, or
	 * than twice the way between the two after them, which a piece that the
	 * one before does not measure waits for; a longer way, as a travel, ends
	 * the stretch, and so does a move back.
	 */
	const updateTrail = (entry: ITrail, moved: ReadonlyMap<IJoint, number>) => {
		const path = entry.path;
		const made = entry.trail.while;
		if (made.is === 'condition') {
			if (trailLookup(entry, lookup => evaluateBaseHalfWorldCondition(made.condition, lookup))) {
				path.add(trailPoint(entry));
			} else {
				path.end();
			}
			return;
		}
		if (!entry.feed) {
			return;
		}
		const by = moved.get(entry.feed) ?? 0;
		const point = trailPoint(entry);
		const step = entry.at ? distance(entry.at, point) : 0;
		entry.at = point;
		if (by < 0) {
			// A move back, as a retraction: the stretch ended at the last forward move, and the way since is travel.
			endFeed(entry);
			return;
		}
		if (!path.open) {
			if (by > 0) {
				path.add(point);
				entry.lastWay = undefined;
			}
			return;
		}
		if (by === 0) {
			if (step > 0) {
				entry.pending.push(point);
				entry.pendingWay += step;
				// A long way without the feed is kept to the tolerance of a path, which is all the trail could take of it: again
				// once it has twice the points it kept, so that a way of many turns is not worked out anew at each point.
				if (entry.pending.length > entry.pendingMost) {
					entry.pending = baseHalfWorldTrailKept(entry.pending);
					entry.pendingMost = Math.max(PENDING_MOST, 2 * entry.pending.length);
				}
			}
			return;
		}
		const piece: IFeedPiece = { points: entry.pending, way: entry.pendingWay + step, end: point };
		entry.pending = [];
		entry.pendingMost = PENDING_MOST;
		entry.pendingWay = 0;
		const held = entry.held;
		entry.held = undefined;
		if (held) {
			// The piece that waited is measured by this one, which comes after it.
			if (held.way <= 2 * piece.way + WAY_NEAR) {
				takePiece(entry, held);
			} else {
				breakAt(entry, held);
			}
		}
		if (entry.lastWay !== undefined && piece.way <= 2 * entry.lastWay + WAY_NEAR) {
			takePiece(entry, piece);
		} else {
			entry.held = piece;
		}
	};

	const closeMove = (joint: IJoint) => {
		const move = joint.moving;
		if (!move) {
			return;
		}
		joint.moving = undefined;
		joint.moveCount++;
		if (joint.moves.length < BASEHALF_BOARD_RUN_LIST_MOST) {
			joint.moves.push({ from: move.from, to: move.at, start: move.start, end: move.last });
		}
	};

	/**
	 * An actuator of a board would turn by so many turns at a time: the
	 * joints its drives name move by it, each by its `per`, as far as the ends
	 * of those that do not slip allow; the turns it is allowed are answered.
	 */
	const move = (board: number, part: string, by: number, at: number): number => {
		const named = `${given[board].object}.${part}`;
		const linked = drives.get(named);
		if (!linked) {
			return by;
		}
		let allowed = by;
		let holding: IDrive | undefined;
		for (const drive of linked) {
			const range = drive.joint.range;
			if (drive.slips || !range) {
				continue;
			}
			const wanted = by * drive.per;
			const room = wanted > 0 ? range[1] - drive.joint.value : range[0] - drive.joint.value;
			const fits = Math.sign(room) === Math.sign(wanted) ? Math.min(Math.abs(room), Math.abs(wanted)) : 0;
			const turns = Math.sign(by) * fits / Math.abs(drive.per);
			if (Math.abs(turns) < Math.abs(allowed)) {
				allowed = turns;
				holding = drive;
			}
		}
		const moved = new Map<IJoint, number>();
		for (const drive of linked) {
			const by = moveJoint(drive.joint, allowed * drive.per, at);
			if (by !== 0) {
				moved.set(drive.joint, by);
			}
			// A drive that slips ran on beyond the end its joint stands at: said on the entry of that end (D187).
			const beyond = Math.abs(allowed * drive.per - by);
			if (drive.slips && drive.joint.range && beyond > 1e-9) {
				const entry = drive.joint.ends[drive.joint.ends.length - 1];
				if (entry && entry.end === drive.joint.value && entry.left === undefined) {
					entry.slipped ??= { from: at, to: at, by: 0 };
					entry.slipped.to = at;
					entry.slipped.by += beyond;
				}
			}
		}
		// A trail takes its point once every joint the actuator moves has moved.
		if (moved.size > 0) {
			for (const entry of trails) {
				if (entry.reads.some(joint => moved.has(joint))) {
					updateTrail(entry, moved);
				}
			}
		}
		// A stepper that is held loses the step, found once, at the first; a motor or a servo is found at the end of the
		// step, where it is driven against the end, which one that coasts into it is not.
		if (holding && Math.abs(allowed) < Math.abs(by) * (1 - 1e-9) && !said.has(named) && given[board].circuit.parts.find(each => each.name === part)?.model.is === 'stepper') {
			said.add(named);
			const end = (by * holding.per > 0 ? holding.joint.range![1] : holding.joint.range![0]);
			find('lost steps', named, at, `${named} is stepped on toward the end of the joint "${holding.joint.name}" at ${value(end)} from ${seconds(at)} s, and loses the steps beyond it: the joint stops at its end, and from then on where it stands and where the firmware counts it differ. A switch before the end that the firmware reads, or a joint whose range reaches as far as it is stepped, keeps it from losing steps.`);
		}
		return allowed;
	};

	const find = (kind: BaseHalfWorldRunFindingKind, where: string, at: number, message: string) => {
		if (findings.length < BASEHALF_BOARD_RUN_LIST_MOST) {
			findings.push({ kind, where, at: seconds(at), message });
		}
	};

	// The boards, each with the world it runs in.
	const boards = given.map((board, index) => ({
		object: board.object,
		runner: startBaseHalfBoardRun(board.circuit, board.firmware, makeChip, {
			serialMost: options.serialMost, netlists: board.netlists, ambient: options.ambient, every, copper: board.copper,
			world: { move: (part, by, at) => move(index, part, by, at) }
		})
	}));
	// At the start every sense is worked out from the joints as the file has them, before anything runs, and so is a trail
	// made while a condition holds.
	for (const entry of senses) {
		update(entry, 0);
	}
	for (const entry of trails) {
		if (entry.trail.while.is === 'condition') {
			updateTrail(entry, new Map());
		} else {
			entry.at = trailPoint(entry);
		}
	}
	const sample = () => {
		for (const name of reported) {
			const joint = joints.get(name)!;
			if (joint.samples.length < SAMPLES_MOST) {
				joint.samples.push(value(joint.value));
			}
		}
	};
	sample();

	/** A motor or a servo driven against a joint's end that does not slip is said, at the end of a step, with the current it draws there. */
	const tellStalls = () => {
		for (const [named, { board, part, linked }] of stallable) {
			if (said.has(named)) {
				continue;
			}
			const now = boards[board].runner.actuator(part);
			const holding = now?.held ? linked.find(drive => !drive.slips && drive.joint.range && (drive.joint.value === drive.joint.range[0] || drive.joint.value === drive.joint.range[1])) : undefined;
			if (!now || !holding) {
				continue;
			}
			said.add(named);
			const at = now.heldSince ?? time;
			const end = holding.joint.value;
			// The current at rest its winding goes toward there: what it draws held, driven steadily; a wave's pulses come to a part of it (D187).
			const held = now.rest ?? now.amps;
			const draws = held !== undefined ? `, and draws up to ${Number(Math.abs(held).toPrecision(3))} A there while it is driven so` : '';
			find('stalled', named, at, now.is === 'servo'
				? `${named} is driven against the end of the joint "${holding.joint.name}" at ${value(end)} from ${seconds(at)} s, and holds there, straining: a servo that pushes against an end draws its current and heats. A command within the joint's range keeps it from straining.`
				: `${named} drives the joint "${holding.joint.name}" into its end at ${value(end)} from ${seconds(at)} s, and stalls there with its shaft held${draws}. A switch before the end that the firmware reads stops it there, or a drive that slips at the end ("slips": true), as a belt under a box.`);
		}
	};
	/** The end of a step: what stalled in it is said, and the joints are sampled where a sample is due, at each whole number of its spans from the start. */
	const stepEnded = (at: number) => {
		tellStalls();
		if (Math.round(at * STEPS_A_SECOND) % Math.round(every * STEPS_A_SECOND) === 0) {
			sample();
		}
	};

	/** The parts of the controls that latch, and those they hold pressed now, each as `pcb.J8` (D187). */
	const latching = new Set((world.controls ?? []).filter(control => control.latch).map(control => partText(control.part)));
	const latched = new Set<string>();

	/** A control's part by itself or by the control's object: the board and the part. */
	const targetOf = (target: string): { readonly board: number; readonly part: string } | undefined => {
		const control = world.controls?.find(each => each.object === target);
		const part = control ? control.part : target.includes('.') ? { object: target.slice(0, target.indexOf('.')), part: target.slice(target.indexOf('.') + 1) } : undefined;
		const board = part ? indexOf.get(part.object) : undefined;
		return board !== undefined && part ? { board, part: part.part } : undefined;
	};

	const report = (): IBaseHalfWorldRunReport => {
		const ran = time;
		const boardReports: Record<string, IBaseHalfBoardRunReport> = {};
		for (const board of boards) {
			boardReports[board.object] = board.runner.report();
		}
		// What stalled in a step the run ended within is said too.
		tellStalls();
		const jointReport: Record<string, IBaseHalfWorldRunJoint> = {};
		for (const name of reported) {
			const joint = joints.get(name)!;
			closeMove(joint);
			const moves = joint.moves.map(move => ({ from: seconds(move.from), to: seconds(move.to), start: value(move.start), end: value(move.end) }));
			jointReport[name] = {
				start: value(joint.start), end: value(joint.value), least: value(joint.least), most: value(joint.most), travel: value(joint.travel),
				moves: joint.moveCount > BASEHALF_BOARD_RUN_LIST_MOST ? joint.moveCount : moves,
				...joint.range ? { ends: joint.ends.map(end => ({ at: seconds(end.at), end: value(end.end), ...end.left !== undefined ? { left: seconds(end.left) } : {}, ...end.slipped ? { slipped: { from: seconds(end.slipped.from), to: seconds(end.slipped.to), by: value(end.slipped.by) } } : {} })) } : {},
				samples: joint.samples
			};
		}
		const senseReport: Record<string, IBaseHalfWorldRunSense> = {};
		for (const entry of senses) {
			const name = partText(entry.sense.part);
			if (entry.sense.is === 'closed') {
				senseReport[name] = { is: 'closed', closed: entry.closed.map(([from, to]) => [seconds(from), seconds(to ?? ran)] as const), times: entry.times };
			} else if (entry.sense.is === 'wiper') {
				const now = entry.last as number;
				senseReport[name] = { is: 'wiper', start: value(entry.start ?? now), end: value(now), least: value(Math.min(entry.least, now)), most: value(Math.max(entry.most, now)) };
			} else {
				senseReport[name] = { is: 'cycles', end: value(entry.last as number), edges: entry.edges };
			}
		}
		// A stretch that goes on to the end ends there; the way after the last forward move of a feed is no part of it. Each
		// trail is said by its name, with its object where it has a name of its own, and the object it is made on (D190).
		const trailReport: Record<string, IBaseHalfWorldRunTrail> = {};
		for (const entry of trails) {
			if (entry.feed) {
				endFeed(entry);
			}
			trailReport[entry.name] = {
				...entry.trail.name !== undefined ? { object: entry.trail.object } : {},
				...entry.trail.on ? { on: entry.trail.on.object } : {},
				...entry.path.report()
			};
		}
		const ok = findings.length === 0 && Object.values(boardReports).every(board => board.ok);
		return {
			ok, ran, every,
			joints: jointReport,
			...senses.length > 0 ? { senses: senseReport } : {},
			...trails.length > 0 ? { trails: trailReport } : {},
			boards: boardReports,
			findings: [...findings],
			notModelled: trails.length > 0 ? `${BASEHALF_WORLD_RUN_NOT_MODELLED} ${BASEHALF_WORLD_RUN_NOT_MODELLED_TRAILS}` : BASEHALF_WORLD_RUN_NOT_MODELLED
		};
	};

	return {
		boards,
		joints: [...joints.keys()].sort((a, b) => [...world.parameters.keys()].indexOf(a) - [...world.parameters.keys()].indexOf(b)),
		get time() {
			return time;
		},
		advance(to: number): void {
			if (reportedRun || !(to > time)) {
				return;
			}
			while (time < to) {
				// The step the run is in, on the grid of milliseconds from the start: the boards run in its order to its end.
				const index = Math.floor(time * STEPS_A_SECOND + 1e-9);
				stepEnds = (index + 1) / STEPS_A_SECOND;
				const until = Math.min(to, stepEnds);
				for (let board = 0; board < boards.length; board++) {
					running = board;
					boards[board].runner.advance(until);
				}
				running = -1;
				time = until;
				if (until === stepEnds) {
					stepEnded(stepEnds);
				}
			}
		},
		values: () => new Map([...joints].map(([name, joint]) => [name, joint.value])),
		press: target => {
			const found = targetOf(target);
			if (!found) {
				return false;
			}
			// A control that latches turns over at each press, and stays (D187).
			const named = `${given[found.board].object}.${found.part}`;
			if (latching.has(named)) {
				const down = !latched.has(named);
				if (down) {
					latched.add(named);
				} else {
					latched.delete(named);
				}
				return down ? boards[found.board].runner.press(found.part) : boards[found.board].runner.release(found.part);
			}
			return boards[found.board].runner.press(found.part);
		},
		release: target => {
			const found = targetOf(target);
			// Letting go of a control that latches does nothing: it stays as the press left it.
			return found && !latching.has(`${given[found.board].object}.${found.part}`) ? boards[found.board].runner.release(found.part) : false;
		},
		get latched() {
			return new Set(latched);
		},
		send: (object, text, pin) => {
			const index = indexOf.get(object);
			return index !== undefined && boards[index].runner.send(text, pin);
		},
		stream: (object, lines, pin) => {
			const index = indexOf.get(object);
			return index !== undefined && boards[index].runner.stream(lines, pin);
		},
		stopStream: (object, pin) => {
			const index = indexOf.get(object);
			if (index !== undefined) {
				boards[index].runner.stopStream(pin);
			}
		},
		set: values => {
			let moved = false;
			for (const [name, to] of values) {
				const joint = joints.get(name);
				// A joint that a drive moves is the run's own.
				if (!joint || !Number.isFinite(to) || driven.has(name) || reportedRun) {
					continue;
				}
				moved = moveJoint(joint, to - joint.value, time) !== 0 || moved;
			}
			return moved;
		},
		get senses() {
			return new Map(senses.map(entry => [partText(entry.sense.part), entry.sense.is === 'cycles' ? entry.last as number : entry.last as boolean | number]));
		},
		get findings() {
			return [...findings];
		},
		trails: trails.map(entry => entry.name),
		trailGrown: (name, from, most) => trails.find(each => each.name === name)?.path.grown(from, most),
		trail: name => {
			const entry = trails.find(each => each.name === name);
			// A feed's stretch is being made while the way since its last forward move is no longer than twice its last piece (D190).
			const making = entry?.trail.while.is === 'condition' ? entry.path.open
				: !!entry && entry.path.open && !entry.held && (entry.lastWay === undefined || entry.pendingWay <= 2 * entry.lastWay + WAY_NEAR);
			return entry && entry.path.now(making);
		},
		report: () => reportedRun ??= report()
	};
}

/** What a batch run of a world is asked: for how long, the presses of its controls, and what is sent to its boards, texts at a time and lines a line at a time (D190). */
export interface IBaseHalfWorldRunRequest {
	readonly for: number;
	readonly presses: readonly { readonly part: string; readonly at: number; readonly for: number }[];
	readonly serial?: readonly ((IBaseHalfBoardSend | IBaseHalfBoardLinesSend) & { readonly board: string })[];
}

/**
 * Runs a world for a time of its own, with the presses and the text of the
 * request, and reports what it did: the batch the command runs, as
 * `runBaseHalfBoard` is a board's.
 */
export function runBaseHalfWorld(world: IBaseHalfWorld, boards: readonly IBaseHalfWorldRunBoard[], makeChip: BaseHalfBoardChipMaker, request: IBaseHalfWorldRunRequest, options: IBaseHalfWorldRunOptions = {}): IBaseHalfWorldRunReport {
	if (!(request.for > 0) || request.for > BASEHALF_BOARD_RUN_LONGEST) {
		throw new BaseHalfWorldRunError(`A world runs for more than 0 and at most ${BASEHALF_BOARD_RUN_LONGEST} seconds of its own time.`);
	}
	const runner = startBaseHalfWorldRun(world, boards, makeChip, { ...options, every: Math.max(options.every ?? 0.1, Math.ceil(request.for / (SAMPLES_MOST - 1) * STEPS_A_SECOND) / STEPS_A_SECOND) });
	const presses: { part: string; at: number; changed: boolean; held?: boolean }[] = [];
	// The moments a control changes or text is sent, in order: at one moment a press is let go before one is pressed, and text is sent last.
	// Lines sent a line at a time begin at their moment, and go on after each answer (D190).
	const moments: { readonly at: number; readonly part?: string; readonly down?: boolean; readonly board?: string; readonly text?: string; readonly lines?: IBaseHalfBoardLinesSend; readonly pin?: string }[] = [
		...request.presses.flatMap(press => [{ at: press.at, part: press.part, down: true }, { at: press.at + press.for, part: press.part, down: false }]),
		...(request.serial ?? []).map(send => hasKey(send, { lines: true }) ? { at: send.at, board: send.board, lines: send, pin: send.pin } : { at: send.at, board: send.board, text: send.text, pin: send.pin })
	].filter(moment => moment.at < request.for);
	const order = (moment: typeof moments[number]) => moment.text !== undefined || moment.lines ? 2 : Number(moment.down);
	moments.sort((a, b) => a.at - b.at || order(a) - order(b));
	for (const moment of moments) {
		runner.advance(moment.at);
		if (moment.lines) {
			runner.stream(moment.board!, moment.lines, moment.pin);
		} else if (moment.text !== undefined) {
			runner.send(moment.board!, moment.text, moment.pin);
		} else if (moment.down) {
			// A press is said by the part it presses, also where the request named the control's object.
			const control = world.controls?.find(each => each.object === moment.part);
			const part = control ? partText(control.part) : moment.part!;
			const changed = runner.press(moment.part!);
			// A press of a control that latches says whether it holds its part after it (D187).
			const latches = (world.controls ?? []).some(each => each.latch && partText(each.part) === part);
			presses.push({ part, at: moment.at, changed, ...latches ? { held: runner.latched.has(part) } : {} });
		} else {
			runner.release(moment.part!);
		}
	}
	runner.advance(request.for);
	const { boards: boardReports, findings, notModelled, ...report } = runner.report();
	// The presses are said after the senses, before what each board did.
	return { ...report, ...presses.length > 0 ? { presses } : {}, boards: boardReports, findings, notModelled };
}
