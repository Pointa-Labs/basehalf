/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { hasKey } from '../../../base/common/types.js';
import { BaseHalfWorldExpressionError, baseHalfWorldExpressionNames, evaluateBaseHalfWorldCondition, evaluateBaseHalfWorldExpression } from '../../basehalfWorlds/common/basehalfWorldExpressions.js';
import { BaseHalfWorldVec3, IBaseHalfWorld, IBaseHalfWorldBoardPart, IBaseHalfWorldBodySense, IBaseHalfWorldSense, IBaseHalfWorldTrail, baseHalfWorldTrailName } from '../../basehalfWorlds/common/basehalfWorldFormat.js';
import { BASEHALF_WORLD_FRICTION, BASEHALF_WORLD_PHYSICS_STEP, BaseHalfWorldPhysics, IBaseHalfWorldPhysicsActuator, IBaseHalfWorldPhysicsMesh, IBaseHalfWorldPhysicsNote } from '../../basehalfWorlds/common/basehalfWorldPhysics.js';
import { IBaseHalfWorldPhysicsEngine } from '../../basehalfWorlds/common/basehalfWorldPhysicsEngine.js';
import { BASEHALF_WORLD_HAND_FORCE, BASEHALF_WORLD_HAND_STALL, BASEHALF_WORLD_PUSH_BUTTON_MOST, IBaseHalfWorldHandAction, baseHalfWorldHandJoints, baseHalfWorldHandMost, baseHalfWorldHandPath, baseHalfWorldHandTypical } from '../../basehalfWorlds/common/basehalfWorldHand.js';
import { BaseHalfWorldTrailPath, IBaseHalfWorldRunTrail, IBaseHalfWorldRunTrailGrown, IBaseHalfWorldRunTrailNow, baseHalfWorldTrailKept } from '../../basehalfWorlds/common/basehalfWorldTrails.js';
import { BASEHALF_BOARD_MOTOR, BASEHALF_BOARD_SERVO, BASEHALF_BOARD_SERVO_BAND, BASEHALF_BOARD_STEPPER, IBaseHalfBoardActuatorMotion, IBaseHalfBoardServoFigures, IBaseHalfBoardStepperFigures, baseHalfBoardEncoderContacts, baseHalfBoardMotorFigures, baseHalfBoardServoBand, baseHalfBoardServoDrive, baseHalfBoardServoFigures, baseHalfBoardStepperCurrent, baseHalfBoardStepperFigures } from './basehalfBoardActuators.js';
import { BaseHalfBoardModel, BaseHalfBoardSensedQuantity, IBaseHalfBoardCircuit, baseHalfBoardLoneNode } from './basehalfBoardCircuit.js';
import type { IBaseHalfBoardCopperAt } from './basehalfBoardCopperCurrent.js';
import { IBaseHalfBoardNetlist } from './basehalfBoardLogic.js';
import { BASEHALF_BOARD_RUN_LIST_MOST, BASEHALF_BOARD_RUN_LONGEST, BASEHALF_BOARD_RUN_SAMPLES_ASKED_MOST, BASEHALF_BOARD_RUN_STEP, BaseHalfBoardChipMaker, baseHalfBoardRunEvery, BaseHalfBoardSensed, IBaseHalfBoardRunReport, IBaseHalfBoardRunner, IBaseHalfBoardSend, startBaseHalfBoardRun, withGiven } from './basehalfBoardRun.js';
import { IBaseHalfBoardLinesSend } from './basehalfBoardSerialHost.js';
import { BASEHALF_BOARD_GIVEN_EDGES_MOST, BaseHalfBoardGivenDriver, IBaseHalfBoardGiven, baseHalfBoardEncoderCrossings } from './basehalfBoardGiven.js';
import { isBaseHalfBoardWorkedQuantity } from './basehalfBoardSensors.js';
import { BASEHALF_BOARD_CHIP_FAR, BaseHalfBoardChipQuantity } from './basehalfBoardRegisterMap.js';
import type { IBaseHalfBoardDisplayNow } from './basehalfBoardDisplay.js';
import { IBaseHalfWorldExpectFinding, IBaseHalfWorldExpectation, IBaseHalfWorldRunExpected, startBaseHalfWorldExpect } from './basehalfWorldRunExpect.js';

/**
 * The run of a world (docs/specs/world-running.md, docs/specs/world-physics.md):
 * every board the world holds runs its firmware, as its board's run does,
 * and the world's bodies move by its physics, on one time base. An actuator
 * of a board gives its joint the torque of its current, its steps, or its
 * pulses, through the transmission its drive is; the senses set the input
 * parts of the boards from the joints and the bodies. The run goes on in
 * steps of a millisecond: in each every board runs to the step's end, in the
 * order of the world's objects, and then the physics steps. It is here,
 * beside the run of a board, since a world runs through its boards and the
 * engine of worlds imports nothing of boards; the model of the bodies is the
 * engine of worlds'. It reads no clock but the chips', so the same files and
 * request give the same report, however the runner was advanced.
 */

/** A board the world holds, as its run takes it: the object that is the board, its circuit, its firmware, and the netlists of its logic. */
export interface IBaseHalfWorldRunBoard {
	readonly object: string;
	readonly circuit: IBaseHalfBoardCircuit;
	readonly firmware: Uint8Array | undefined;
	readonly netlists?: ReadonlyMap<string, IBaseHalfBoardNetlist>;
	/** The copper of its nets at their pins, which its run holds to their currents (D191): of its nets without pours, in a world. */
	readonly copper?: IBaseHalfBoardCopperAt;
	/** What its microcontroller's EEPROM holds when the board is made, from the file its model's `eeprom` names (D212). */
	readonly eeprom?: Uint8Array;
}

/** The physics a world runs by (docs/specs/world-physics.md): the solver, and each object's triangles where it stands at the start, in millimetres. */
export interface IBaseHalfWorldRunPhysics {
	readonly engine: IBaseHalfWorldPhysicsEngine;
	readonly meshes: ReadonlyMap<string, IBaseHalfWorldPhysicsMesh>;
	/** The pairs of objects whose solids share space at the start, as `check` finds them, where they are known (D195). */
	readonly shared?: readonly (readonly [string, string])[];
}

export interface IBaseHalfWorldRunOptions {
	/** The most characters kept of what a serial line sent, the newest: all of it when left out. */
	readonly serialMost?: number;
	/** The air around every board, in degrees Celsius: a number, or what an expression of the time gives at a moment (D210). */
	readonly ambient?: number | ((at: number) => number);
	/** The time between two samples of a joint, and of a body of a board, in the report, in seconds: a whole number of milliseconds, 0.1 unless given. */
	readonly every?: number;
	/** The machine's time in milliseconds, by which a board's run too slow for the machine stops (D212): the command gives it. */
	readonly machine?: () => number;
	/**
	 * What a person's hand does over the run (D210; docs/specs/world-running.md,
	 * "A person's hand"), held against the world when the run starts; each
	 * action begins when the runner is told `hand` of it.
	 */
	readonly hand?: readonly IBaseHalfWorldHandAction[];
	/**
	 * What the request's `sense` gives parts of the world's boards over the
	 * run (D210; docs/specs/world-running.md, "What the world does not
	 * model"), each with its board's object, its values numbers or
	 * expressions of `t` and the world's parameters.
	 */
	readonly given?: readonly (IBaseHalfBoardGiven & { readonly board: string })[];
}

/** A world that cannot be run, in words that say what is wrong and what there is. */
export class BaseHalfWorldRunError extends Error { }

/**
 * The kinds of what the world finds: an actuator that stands while it is
 * driven, a stepper that loses steps, a gearbox driven above the torque it
 * takes (D193), and a run that left physics (D209).
 */
export type BaseHalfWorldRunFindingKind = 'stalled' | 'lost steps' | 'over rating' | 'unphysical';

export interface IBaseHalfWorldRunFinding {
	readonly kind: BaseHalfWorldRunFindingKind;
	/** The actuator, as `pcb.M1`, or the first of two objects. */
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
	/** Each time it came to an end, and left it. */
	readonly ends?: readonly { readonly at: number; readonly end: number; readonly left?: number }[];
	readonly samples: readonly number[];
}

export type IBaseHalfWorldRunSense =
	| { readonly is: 'closed' | 'touch'; readonly closed: readonly (readonly [number, number])[]; readonly times: number }
	| { readonly is: 'wiper' | 'accelerometer' | 'gyroscope' | 'distance' | 'force'; readonly start: number; readonly end: number; readonly least: number; readonly most: number }
	/** A sense of a sensor chip: the quantity it set, and what the world gave it at the start and at the end, of each of its axes (D207). */
	| { readonly is: 'accelerometer' | 'gyroscope' | 'distance' | 'force'; readonly chip: BaseHalfBoardChipQuantity; readonly start: readonly number[]; readonly end: readonly number[] }
	| { readonly is: 'cycles'; readonly end: number; readonly edges: number; readonly lost?: number };

/**
 * What the report says of a body that lies loose, by its first object
 * (docs/specs/world-physics.md, "What the report says", D195): what it
 * weighs, in grams, and the objects fixed to it; where the centre of its mass
 * stood at the start and at the end, in the world's millimetres; how it
 * turned from the start at the end, as a turn about an axis, a vector along
 * the axis as long as the angle in degrees; how far its centre went; how far
 * it turned, in degrees; and its samples, each its centre and its turn, six
 * numbers.
 */
export interface IBaseHalfWorldRunObject {
	readonly mass: number;
	readonly parts?: readonly string[];
	readonly start: BaseHalfWorldVec3;
	readonly end: BaseHalfWorldVec3;
	readonly turn: BaseHalfWorldVec3;
	readonly travel: number;
	readonly turned: number;
	readonly samples: readonly (readonly number[])[];
}

/**
 * What the report says of an action of a person's hand (D210; docs/specs/
 * world-running.md, "A person's hand"): of a grip of a joint (a `move`, a
 * `hold`, and a finger's `press` of a control), where the joint stood when
 * the hand took it and let it go, where it was to go, when it came there,
 * when the hand let go, the force or torque the grip gave then and its most
 * over the action, in its unit, of a hinge how far from its axis the hand
 * held it, in millimetres, whether its most was a person's strength, and
 * from when it was held; of a push, its force, its point, and how far the
 * point moved while it pushed.
 */
export type IBaseHalfWorldRunHand =
	| { readonly move?: string; readonly hold?: string; readonly press?: string; readonly joint?: string; readonly at: number; readonly start: number; readonly to: number; readonly reached?: number; readonly end: number; readonly until: number; readonly stalled?: number; readonly force: number; readonly most: number; readonly unit: 'N' | 'N·m'; readonly reach?: number; readonly typical?: string }
	| { readonly push: string; readonly at: number; readonly until: number; readonly force: BaseHalfWorldVec3; readonly point: BaseHalfWorldVec3; readonly moved: number };

/** Two bodies that came to touch after the start: the spans they touched, how fast they met, and the most force they pressed with. */
export interface IBaseHalfWorldRunContact {
	readonly a: string;
	readonly b: string;
	readonly from: readonly number[];
	readonly to: readonly number[];
	readonly speed: number;
	readonly force: number;
}

export interface IBaseHalfWorldRunReport {
	readonly ok: boolean;
	readonly ran: number;
	/** What the request expected of the machine, each with whether it held, and the moment and the value that decided it (D249). */
	readonly expected?: readonly IBaseHalfWorldRunExpected[];
	/** The time between two samples of a joint, in seconds. */
	readonly every: number;
	readonly joints: Readonly<Record<string, IBaseHalfWorldRunJoint>>;
	/** Each free object by its name (D193). */
	readonly objects?: Readonly<Record<string, IBaseHalfWorldRunObject>>;
	/** The pairs of bodies that came to touch after the start, in the order they first touched (D193). */
	readonly contacts?: readonly IBaseHalfWorldRunContact[];
	readonly senses?: Readonly<Record<string, IBaseHalfWorldRunSense>>;
	/** Each trail by its object, for a world with trails (docs/specs/world-running.md, "Trails"). */
	readonly trails?: Readonly<Record<string, IBaseHalfWorldRunTrail>>;
	/** Each press, with `held` for a control that latches: whether its part is pressed after it (D187). */
	readonly presses?: readonly { readonly part: string; readonly at: number; readonly changed: boolean; readonly held?: boolean }[];
	/** What a person's hand did, each action in the order of the request, and each press a finger made (D210). */
	readonly hand?: readonly IBaseHalfWorldRunHand[];
	readonly boards: Readonly<Record<string, IBaseHalfBoardRunReport>>;
	readonly findings: readonly IBaseHalfWorldRunFinding[];
	/** What the model of the run made of the files that is no finding (D193). */
	readonly notes?: readonly string[];
	readonly notModelled: string;
}

export const BASEHALF_WORLD_RUN_NOT_MODELLED = 'Bodies are rigid, and a contact gives a little: some micrometres under a body\'s weight, more under the push of a stalled motor. A body catches where it slides from one fixed object onto another that is not lower. A body turns no faster than 7,500 rpm. A coupling of two joints is felt at its actuator by inertia and weight, and not by what touches its second joint. The heat of motors and drivers, a stepper\'s coils, and wires between boards are not modelled.';
/** What a world with trails does not model of them, after the rest. */
export const BASEHALF_WORLD_RUN_NOT_MODELLED_TRAILS = 'A trail is the path of a point: what it lays, its width, its height, and the solid it makes, are not modelled.';

/** A joint that stands still for this long, in seconds, has ended its move. */
const REST = 0.01;
/** The samples of a joint and of a body in the report, at most, the first with them: what a request's `every` may ask (D195). */
const SAMPLES_MOST = BASEHALF_BOARD_RUN_SAMPLES_ASKED_MOST;
/** The steps in a second. */
const STEPS_A_SECOND = Math.round(1 / BASEHALF_BOARD_RUN_STEP);
/** A joint moves in a step where its value changes by more than this, in its own unit: what the solver's arithmetic leaves of a joint at rest is less. */
const MOVES = 1e-6;
/**
 * An actuator is stalled where it is driven one way and its shaft turns less
 * than STALL_TURN, in radians, for STALL seconds or more (D195): driven and
 * held. A shaft that passes through no speed as its drive turns it round, as
 * a balancing robot's wheels do, turns more in that time.
 */
const STALL = 0.2;
const STALL_TURN = 0.1 * Math.PI / 180;
/** The steps of a millisecond over which a gearbox's torque is held to its rating (D195). */
const GEARBOX_STEPS = 10;
/** What a joint rings by and is no move of its own, in its own unit: the give of a contact or a limit against a light body, some micrometres. */
const JITTER = 0.02;
/** A motor is driven against what holds it where its torque is more than its friction by this share of its stall torque. */
const DRIVEN = 0.1;
/** Two spans of a contact less than this apart are one, in seconds. */
const CONTACT_JOIN = 0.01;
/** How many objects a note of what stood in for figures names before it counts the rest (D227). */
const STAND_IN_NAMES_MOST = 8;
/** The time over which the report gives the most a pair pressed with, as the mean of the solver's force, in seconds (D209). */
const CONTACT_WINDOW = 0.01;

/** One standard gravity, in millimetres per second squared, the unit of an accelerometer's reading. */
const STANDARD_GRAVITY = 9806.65;
/** A touch's operating force where the sense gives none, in newtons: a lever's switch. */
const TOUCH_FORCE = 0.5;
/** How far an encoder's cycles move before a sense of them is taken again at a step of the physics: a millionth of a cycle, far below a quarter, above what the solver's arithmetic leaves of a joint at rest (D210). */
const ENCODER_STILL = 1e-6;

/** Where a person's hand has an object and pulls it to (D217), in the world's millimetres. */
export interface IBaseHalfWorldRunPull {
	readonly object: string;
	/** The point of the object's body that the hand took, as the world stood at the run's start: it moves with the body. */
	readonly point: BaseHalfWorldVec3;
	/** The place the hand pulls that point toward now. */
	readonly to: BaseHalfWorldVec3;
}

/**
 * A run of a world that is advanced step by step, as a board's runner is:
 * to a time, with a control pressed and let go and text sent at any moment
 * between, and asked at any moment what the joints, the bodies, the boards,
 * the actuators, and the senses do now.
 */
export interface IBaseHalfWorldRunner {
	/** The boards, by their objects' names, in the order of the world, each with its runner. */
	readonly boards: readonly { readonly object: string; readonly runner: IBaseHalfBoardRunner }[];
	/** The joints the run moves or senses, by their names, in the order of the file's parameters. */
	readonly joints: readonly string[];
	/** The objects that move in the run, in the order of the file: those a view draws where the physics has them (D193). */
	readonly moving: readonly string[];
	/** The objects a person's hand can pull (D217): those whose bodies lie loose or move on a joint, in the order of the file. */
	readonly byHand: readonly string[];
	/** The bodies that lie loose, by their first objects, in the order of the file: those the report's `objects` gives (D195). */
	readonly loose: readonly string[];
	/**
	 * Where a loose body stands now, by its first object (D249): the centre of
	 * its mass in the world's millimetres, and how it is turned from how it
	 * stood at the start, a vector along the axis as long as the angle in
	 * degrees. Nothing for an object that is no loose body.
	 */
	place(object: string): { readonly centre: BaseHalfWorldVec3; readonly turn: BaseHalfWorldVec3 } | undefined;
	/**
	 * A motor's mean current over the last step of the physics, from its pin 1
	 * to its pin 2, by its actuator as `pcb.J2`: the current its torque was of
	 * (D249); 0 before the first step. Nothing for a part that is no motor the
	 * world drives.
	 */
	winding(part: string): number | undefined;
	/** Whether the bodies of two objects touch after the last step of the physics, as the report's `contacts` counts a pair that touched (D249). */
	touching(a: string, b: string): boolean;
	/** How long the world has run, in seconds: the time it was last advanced to. */
	readonly time: number;
	advance(to: number): void;
	/** The values every joint of the world stands at now, by its name, together. */
	values(): ReadonlyMap<string, number>;
	/** How each moving object moved from where the world is drawn, as twelve numbers each by rows in millimetres, in the order of `moving` (D193). */
	poses(): Float64Array;
	/**
	 * Presses a control's part now, by the part as `pcb.SW1` or by the
	 * control's object, and lets it go. Answers whether a net of its board
	 * changed its level. A control that latches turns over at each press and
	 * stays: a press presses its part or lets it go, and a release does
	 * nothing (D187).
	 */
	press(target: string, finger?: { readonly in?: number; readonly most?: number }): boolean;
	/** Lets a control go. For a control a finger presses along its joint (D210), answers whether its part's sense closed while the finger held it. */
	release(target: string): boolean;
	/**
	 * A person's hand takes an object at a point of it and pulls that point
	 * toward a place, from the next step on, until it is given another pull
	 * or none, which lets go (D217): with at most a person's force, as fast
	 * as that moves the body, and to rest at the place. Answers whether the
	 * object is a body that the run moves, which a hand pulls.
	 */
	pull(pull: IBaseHalfWorldRunPull | undefined): boolean;
	/**
	 * The force the hand that pulls gave, in newtons (D217): its mean over
	 * the steps since this was last asked, or nothing where no hand pulled
	 * in any of them. Asking begins the next mean.
	 */
	pullForce(): number | undefined;
	/** Begins an action of the hand that the run's options give, by its place in them, now (D210). */
	hand(index: number): void;
	/** Ends an action of the hand by its place, where it still acts: its hand lets go now (D210). */
	endHand(index: number): void;
	/** Whether a control, by its object or its part, is pressed by a finger along its joint (D210). */
	fingered(target: string): boolean;
	/** The parts that controls that latch hold pressed now, each as `pcb.J8` (D187). */
	readonly latched: ReadonlySet<string>;
	/** Sends text to a board's serial input, by the board's object, at the port whose receiving pin `pin` names by the chip's own name (`PJ0`), or at its first. Answers whether the board took it. */
	send(object: string, text: string, pin?: string): boolean;
	/** Sends lines to a board's serial port a line at a time from now on, each after the board's answer to the one before (D190). Answers whether the board has the port. */
	stream(object: string, lines: Omit<IBaseHalfBoardLinesSend, 'at' | 'pin'>, pin?: string): boolean;
	/** No more of the lines that go to a board's port is sent. */
	stopStream(object: string, pin?: string): void;
	/**
	 * Sets joints that no actuator drives, as a hand turns a knob or opens a
	 * lid: a hand moves each to its value and holds it there from the next
	 * step on, within its range. A joint that an actuator drives, and a name
	 * that is no joint, are not set. Answers whether a joint was set.
	 */
	set(values: ReadonlyMap<string, number>): boolean;
	/** Whether each sense holds now: a switch closed, a wiper where it stands, an encoder's cycles, by its part as `pcb.XMIN`; a sensor chip by its quantity, of three axes each, as `pcb.U2.acceleration.x` (D207, D210). */
	readonly senses: ReadonlyMap<string, boolean | number>;
	/** What the world found so far, in the order it was found: its own; a board's are its runner's. */
	readonly findings: readonly IBaseHalfWorldRunFinding[];
	/** The trails by their names, in the order of the file's trails. */
	readonly trails: readonly string[];
	/** A trail's path so far, by its name. */
	trail(name: string): IBaseHalfWorldRunTrailNow | undefined;
	/** A trail's polylines so far in the world's millimetres, by its name: one made on an object where that object stands now (D214). */
	trailPlaced(name: string): readonly (readonly BaseHalfWorldVec3[])[] | undefined;
	/** What a trail's path grew by from its `from`th point kept for good on, by its name (D189). */
	trailGrown(name: string, from: number, most: number): IBaseHalfWorldRunTrailGrown | undefined;
	report(): IBaseHalfWorldRunReport;
	/** Lets the solver's memory go: a run that is done with, reported or not. */
	dispose(): void;
}

function seconds(value: number): number {
	return Math.round(value * 1e6) / 1e6;
}

function value(of: number): number {
	return Math.round(of * 1e6) / 1e6 + 0;
}

function millimetres(of: number): number {
	return Math.round(of * 1e3) / 1e3 + 0;
}

function partText(part: IBaseHalfWorldBoardPart): string {
	return `${part.object}.${part.part}`;
}

/** The model a sense is for, as its form names it. */
const SENSED_MODEL: Readonly<Record<IBaseHalfWorldSense['is'], { readonly model: BaseHalfBoardModel['is']; readonly what: string }>> = {
	closed: { model: 'button', what: 'a button, which is closed while its condition holds' },
	touch: { model: 'button', what: 'a button, which is closed while bodies press on its object' },
	wiper: { model: 'potentiometer', what: 'a potentiometer, whose wiper it moves' },
	accelerometer: { model: 'sensor', what: 'an analog sensor of the board, a part whose model is "sensor", or a sensor chip on a bus, which it reads for' },
	gyroscope: { model: 'sensor', what: 'an analog sensor of the board, a part whose model is "sensor", or a sensor chip on a bus, which it reads for' },
	distance: { model: 'sensor', what: 'an analog sensor of the board, a part whose model is "sensor", or a sensor chip on a bus, which it reads for' },
	force: { model: 'sensor', what: 'an analog sensor of the board, a part whose model is "sensor", or a sensor chip on a bus, which it reads for' },
	cycles: { model: 'encoder', what: 'an encoder, whose contacts it turns' }
};

/** What an analog sensor senses for each form of a sense that reads one, and the form of a sense for each (D195). */
const SENSED_QUANTITY: Readonly<Record<Exclude<IBaseHalfWorldBodySense['is'], 'touch'>, BaseHalfBoardSensedQuantity>> = { accelerometer: 'acceleration', gyroscope: 'rotation', distance: 'distance', force: 'force' };
const BODY_FORM_OF: Readonly<Record<BaseHalfBoardSensedQuantity, string>> = { acceleration: '"accelerometer"', rotation: '"gyroscope"', distance: '"distance"', force: '"force"' };

/** Whether a sense reads the bodies, rather than an expression of the joints. */
function isBodySense(sense: IBaseHalfWorldSense): sense is IBaseHalfWorldBodySense {
	return sense.is !== 'closed' && sense.is !== 'wiper' && sense.is !== 'cycles';
}

interface IJoint {
	readonly name: string;
	readonly range: readonly [number, number] | undefined;
	value: number;
	/** Where its way was last taken: it went on from there where it moved more than JITTER. And where its last move ended. */
	kept: number;
	rested: number;
	/** When it began to go the way it goes from where it rests, and that way. */
	stirred: { readonly at: number; readonly way: number } | undefined;
	readonly start: number;
	least: number;
	most: number;
	travel: number;
	/** The move it is in, and those it made. */
	moving: { from: number; start: number; at: number; last: number; way: number; farthest: number } | undefined;
	readonly moves: { from: number; to: number; start: number; end: number }[];
	moveCount: number;
	readonly ends: { at: number; end: number; left?: number }[];
	/** The end it stands at now, if any. */
	atEnd: number | undefined;
	readonly samples: number[];
}

/** A sequence of numbers from a seed, the same for the same seed: Mulberry32. */
function sequence(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6D2B79F5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

interface ISense {
	readonly sense: IBaseHalfWorldSense;
	readonly board: number;
	/** What it is said by in the report: its part, and the output of a sensor of several outputs, as `pcb.U3.XOUT` (D195). */
	readonly name: string;
	/** Of an analog sensor: the output it sets, and the figures it reads with, the sense's own or else its part's (D195). */
	readonly output: string | undefined;
	readonly every: number | undefined;
	readonly delay: number | undefined;
	readonly noise: number | undefined;
	/** Of a distance sensor, the farthest its curve reaches, in millimetres: what it reads where it meets nothing. */
	readonly far: number;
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
	/** An encoder's edges it could not give, more than a millisecond takes (D210). */
	lost: number;
	/** Its readings on their way out, for a sense with a delay, each with when it comes out. */
	readonly queue: { readonly at: number; readonly reading: number }[];
	/** Its noise, drawn from its own sequence. */
	readonly random: () => number;
	/** An accelerometer's velocity of its point at the step before, in millimetres a second. */
	velocity: BaseHalfWorldVec3 | undefined;
	/**
	 * How its object moved over the last step of the physics, taken at the step's end (D210): an accelerometer's acceleration of its
	 * point less gravity, in millimetres a second squared, and a gyroscope's turn rate, in radians a second, with its object's turn at
	 * the step's end; along the world's directions.
	 */
	felt?: BaseHalfWorldVec3;
	rate?: BaseHalfWorldVec3;
	turn?: readonly number[];
	/** Of a switch's sense, whether its button is closed at rest, `"normally": "closed"`, so that a touch opens it (D214). */
	readonly closedAtRest?: boolean;
	/** Of a sensor chip on a bus, the quantity it sets, which its part reads at its own rate, and how many axes it has (D207); and what it gave first and last. */
	readonly chip?: BaseHalfBoardChipQuantity;
	readonly chipAxes?: number;
	values?: readonly number[];
	firstValues?: readonly number[];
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
	readonly name: string;
	readonly path: BaseHalfWorldTrailPath;
	/** For a trail made while a joint feeds (D190): that joint's value when the point was last taken. */
	readonly feed: string | undefined;
	fed: number;
	at: BaseHalfWorldVec3 | undefined;
	pending: BaseHalfWorldVec3[];
	pendingMost: number;
	pendingWay: number;
	lastWay: number | undefined;
	held: IFeedPiece | undefined;
}

/** The points of the way since a feed last moved forward that are kept whole; more are kept to the tolerance of a path. */
const PENDING_MOST = 4096;
/**
 * A way of a feed's piece as long as twice the way it is measured by is no
 * longer than it, give or take 10 micrometres (D190): what a rotor rings
 * about its steps at a stop (D193) decides no break.
 */
const WAY_NEAR = 0.01;

function distance(a: BaseHalfWorldVec3, b: BaseHalfWorldVec3): number {
	return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
}

/** An actuator of a board as the run drives it: its board, its part, its kind and figures, and its state. */
interface IActuator {
	readonly name: string;
	readonly board: number;
	readonly part: string;
	readonly is: 'motor' | 'stepper' | 'servo';
	readonly index: number;
	/** A motor's figures: its constant, its own friction, and its stall torque, all in N·m an ampere or N·m. */
	readonly torqueConstant: number;
	readonly friction: number;
	readonly stallTorque: number;
	readonly rated: number | undefined;
	/**
	 * A stepper's: its coils' figures (D238), its detent torque, its rotor, its full steps, and where it is told to be in radians of
	 * its shaft; the most torque its coils gave in the step and the torque they gave its rotor as it began.
	 */
	readonly stepper: IBaseHalfBoardStepperFigures | undefined;
	readonly detent: number;
	/** Whether its coils held it in the step before: where they did not, its rotor may have turned under its detent. */
	held: boolean;
	coilMost: number;
	coilTorque: number;
	readonly rotor: number;
	readonly fullSteps: number;
	told: number;
	toldBefore: number;
	/** The most and the least it was told in the step of the physics, for a feed that went forward and back in one. */
	toldHigh: number;
	toldLow: number;
	/** A servo's travel in degrees. */
	readonly travel: number;
	/** A servo's motor seen at its output shaft, the nets of its VCC (a stepper's VM, D238) and its GND, and how hard its loop drove it in the step (D236). */
	readonly servo: IBaseHalfBoardServoFigures | undefined;
	readonly supply: readonly [string, string] | undefined;
	drive: number;
	/** The most power its motor could give in the step, by its supply then: what bounds the energy it gives the world. */
	servoPower: number;
	/** Since when it stands while it is driven, the angle of its shaft then, and the way it is driven; and whether it was said. */
	standingSince: number | undefined;
	standingAngle: number;
	standingWay: number;
	said: boolean;
	ratedSaid: boolean;
	/** A motor's torque in the step, and its shaft's speed before it, by which what its gearbox passes is worked out (D195). */
	torque: number;
	speedBefore: number;
	/** What its gearbox passed in each of the last steps, the newest last: its rating holds their mean (D195). */
	readonly passed: number[];
	/** Its shaft's angle as the step began, in radians: what it turned through in the step (D209). */
	angleBefore: number;
}

/**
 * Starts a run of a world. Each board the world holds is given with its
 * circuit and its firmware, and the world's physics with the triangles of
 * its objects; a world that cannot be run is refused with a
 * `BaseHalfWorldRunError` in words.
 */
export function startBaseHalfWorldRun(world: IBaseHalfWorld, given: readonly IBaseHalfWorldRunBoard[], makeChip: BaseHalfBoardChipMaker, physicsOf: IBaseHalfWorldRunPhysics, options: IBaseHalfWorldRunOptions = {}): IBaseHalfWorldRunner {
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

	// The actuators, each with its drives in the order of the file: a transmission each (docs/specs/world-physics.md, "Actuators").
	const actuators: IActuator[] = [];
	const physicsActuators: IBaseHalfWorldPhysicsActuator[] = [];
	for (const drive of world.drives ?? []) {
		const named = partText(drive.part);
		const { index, part } = partOf(drive.part, ['motor', 'stepper', 'servo'], 'a drive is moved by a motor, a stepper, or a servo', drive.path);
		let place = actuators.findIndex(each => each.name === named);
		if (place < 0) {
			const model = part.model;
			const motor = model.is === 'motor' ? baseHalfBoardMotorFigures(model) : undefined;
			const stepper = model.is === 'stepper' ? baseHalfBoardStepperFigures(model) : undefined;
			const servo = model.is === 'servo' ? baseHalfBoardServoFigures(model) : undefined;
			place = actuators.length;
			actuators.push({
				name: named, board: index, part: part.name, is: model.is as IActuator['is'], index: place,
				torqueConstant: motor?.torqueConstant ?? 0, friction: motor?.friction ?? 0, stallTorque: motor ? motor.torqueConstant * motor.stall : 0,
				rated: motor?.rated,
				stepper, detent: stepper?.detent ?? 0, held: false, coilMost: 0, coilTorque: 0, rotor: motor?.rotor ?? stepper?.rotor ?? servo?.rotor ?? 0, fullSteps: stepper?.steps ?? 0,
				told: 0, toldBefore: 0, toldHigh: 0, toldLow: 0,
				travel: servo?.travel ?? 0,
				servo, supply: servo || stepper ? [part.nodes.get(servo ? 'VCC' : 'VM') ?? baseHalfBoardLoneNode(part.name, servo ? 'VCC' : 'VM'), part.nodes.get('GND') ?? baseHalfBoardLoneNode(part.name, 'GND')] : undefined, drive: 0, servoPower: 0,
				standingSince: undefined, standingAngle: 0, standingWay: 0, said: false, ratedSaid: false, torque: 0, speedBefore: 0, passed: [], angleBefore: 0
			});
			physicsActuators.push({ name: named, drives: [], rotor: actuators[place].rotor });
		}
		(physicsActuators[place].drives as { joint: string; per: number }[]).push({ joint: drive.joint, per: drive.per });
	}
	for (const control of world.controls ?? []) {
		partOf(control.part, ['button'], 'a control presses a button', control.path);
	}
	for (const light of world.lights ?? []) {
		partOf(light.part, ['led'], 'a light of the world shows a part whose model is "led"', light.path);
	}
	// A face that shows a display shows an SSD1306 of a board (D207).
	for (const display of world.displays ?? []) {
		partOf(display.part, ['ssd1306'], 'a display of the world shows a part whose model is "ssd1306"', display.path);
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

	// What the objects that are the bodies of parts of boards weigh: their parts' own masses, or the typical mass of their kind (D196).
	const masses = new Map<string, { readonly grams: number; readonly typical?: string }>();
	for (const object of world.objects) {
		if (!object.part) {
			continue;
		}
		const { part } = partOf(object.part, ['motor', 'stepper', 'servo'], 'an object is the body of a motor, a stepper, or a servo, which weighs its "mass"', object.path);
		const model = part.model as Extract<BaseHalfBoardModel, { is: 'motor' | 'stepper' | 'servo' }>;
		const typical = model.is === 'motor' ? { grams: BASEHALF_BOARD_MOTOR.mass, of: 'a typical small DC gear motor\'s' } : model.is === 'stepper' ? { grams: BASEHALF_BOARD_STEPPER.mass, of: 'a typical NEMA 17 stepper\'s' } : { grams: BASEHALF_BOARD_SERVO.mass, of: 'a typical micro servo\'s' };
		masses.set(object.name, model.mass !== undefined ? { grams: model.mass } : { grams: typical.grams, typical: `the mass of ${typical.of}` });
	}
	// The physics: the model of the bodies, built once (docs/specs/world-physics.md, "The run"), a joint a hand moves among its joints (D210).
	const handJoints = baseHalfWorldHandJoints(options.hand ?? []);
	const physics = new BaseHalfWorldPhysics({ world, meshes: physicsOf.meshes, actuators: physicsActuators, engine: physicsOf.engine, ...physicsOf.shared ? { shared: physicsOf.shared } : {}, ...masses.size > 0 ? { masses } : {}, ...handJoints.length > 0 ? { handJoints } : {} });
	const dt = BASEHALF_WORLD_PHYSICS_STEP;

	// The joints: those the physics keeps, in the order of the file's parameters.
	const joints = new Map<string, IJoint>();
	for (const name of physics.joints) {
		const start = physics.value(name);
		const range = world.ranges?.get(name);
		joints.set(name, { name, range, value: start, kept: start, rested: start, stirred: undefined, start, least: start, most: start, travel: 0, moving: undefined, moves: [], moveCount: 0, ends: range && (start === range[0] || start === range[1]) ? [{ at: 0, end: start }] : [], atEnd: range && (start === range[0] || start === range[1]) ? start : undefined, samples: [] });
	}
	// The joints a stepper drives, each by its actuator, its value at the start, and its travel for a turn of the shaft: what its steps tell it.
	const toldOf = new Map<string, { readonly actuator: number; readonly start: number; readonly per: number }>();
	physicsActuators.forEach((actuator, index) => {
		if (actuators[index].is === 'stepper') {
			for (const drive of actuator.drives) {
				toldOf.set(drive.joint, { actuator: index, start: joints.get(drive.joint)?.value ?? world.parameters.get(drive.joint) ?? 0, per: drive.per });
			}
		}
	});

	/**
	 * How far a trail's joint has fed: where a stepper drives it, where its
	 * steps tell it, which its rotor follows within some micrometres and rings
	 * about at a stop, and the material is laid by the steps; else where the
	 * physics has it (docs/specs/world-physics.md, "Trails").
	 */
	const fedOf = (joint: string, most = false): number => {
		const told = toldOf.get(joint);
		if (told) {
			const actuator = actuators[told.actuator];
			// The most it fed in the step: its steps' highest place, or their lowest where a turn feeds it back. To a nanometre: a sum of
			// steps is where they put it, and not a rounding of it either side of a switch's place.
			const turned = !most ? actuator.told : told.per > 0 ? actuator.toldHigh : actuator.toldLow;
			return Math.round((told.start + told.per * turned / (2 * Math.PI)) * 1e9) / 1e9;
		}
		return joints.get(joint)!.value;
	};

	const expressions = world.expressions ?? new Map<string, string>();
	/**
	 * A parameter's value now: a joint's where it stands, or where its stepper's
	 * steps tell it, which its rotor follows within micrometres (D193); one
	 * worked out from a joint worked out again; and the others as the file has
	 * them.
	 */
	const lookupNow = () => {
		const memo = new Map<string, number>();
		const lookup = (name: string): number | undefined => {
			const joint = joints.get(name);
			if (joint) {
				return toldOf.has(name) ? fedOf(name) : joint.value;
			}
			const text = expressions.get(name);
			if (text === undefined) {
				return world.parameters.get(name);
			}
			let known = memo.get(name);
			if (known === undefined) {
				known = evaluateBaseHalfWorldExpression(text, lookup);
				memo.set(name, known);
			}
			return known;
		};
		return lookup;
	};

	const senses: ISense[] = [];
	(world.senses ?? []).forEach((sense, place) => {
		// A sense of the bodies sets an analog sensor or a sensor chip on a bus (D207).
		const kinds: readonly BaseHalfBoardModel['is'][] = SENSED_MODEL[sense.is].model === 'sensor' ? ['sensor', 'i2c', 'spi'] : [SENSED_MODEL[sense.is].model];
		const { index, part } = partOf(sense.part, kinds, `a sense of "${sense.is}" sets ${SENSED_MODEL[sense.is].what}`, sense.path);
		const chip = part.model.is === 'i2c' || part.model.is === 'spi' ? part.model : undefined;
		if (chip && !chip.map?.senses.size && isBodySense(sense)) {
			throw new BaseHalfWorldRunError(`${sense.path}: "${partText(sense.part)}" is a part of registers that senses nothing: a sensor chip gives its "senses" in its model or its part file.`);
		}
		if (chip && isBodySense(sense)) {
			const quantity = SENSED_QUANTITY[sense.is as Exclude<IBaseHalfWorldBodySense['is'], 'touch'>];
			const axes = chip.map!.senses.get(quantity)?.outputs.length;
			if (axes === undefined) {
				throw new BaseHalfWorldRunError(`${sense.path}: "${partText(sense.part)}" is a sensor chip of ${[...chip.map!.senses.keys()].join(', ')}, and a sense of "${sense.is}" reads ${quantity}: give it the sense of its kind.`);
			}
			// The rate, the filter, the noise, and the delay of its readings are its own, from its part.
			const own = (['every', 'delay', 'noise', 'bias', 'output'] as const).filter(name => sense[name] !== undefined);
			if (own.length > 0 || sense.axisGiven) {
				throw new BaseHalfWorldRunError(`${sense.path}: "${partText(sense.part)}" is a sensor chip, whose readings have its own rate, filter, noise, and delay, from its part, and which reads ${axes === 3 ? 'its three axes at once, in its own directions on the object, "axes"' : 'along its object\'s own axis'}: leave out ${[...own, ...sense.axisGiven ? ['axis'] : []].map(name => `"${name}"`).join(', ')}.`);
			}
			if (sense.axes && axes !== 3) {
				throw new BaseHalfWorldRunError(`${sense.path}: "axes" are the three directions of a sensor chip of three axes, and "${partText(sense.part)}" reads ${quantity} as one value.`);
			}
		} else if (isBodySense(sense) && sense.axes) {
			throw new BaseHalfWorldRunError(`${sense.path}: "axes" are the three directions of a sensor chip on a bus, and "${partText(sense.part)}" is an analog sensor: give the one axis of its output, "axis".`);
		}
		if (isBodySense(sense)) {
			const role = physics.roles.get(sense.object);
			if (role === undefined || role === 'none') {
				throw new BaseHalfWorldRunError(`${sense.path}: "${sense.object}" is no body of the run: ${role === 'none' ? 'it touches nothing or has no solid' : 'there is no such object'}.`);
			}
		}
		// An analog sensor reads what its part senses, at the output the sense names or its one output (D195).
		const model = part.model.is === 'sensor' ? part.model : undefined;
		let output: string | undefined;
		if (model && isBodySense(sense)) {
			const quantity = SENSED_QUANTITY[sense.is as Exclude<IBaseHalfWorldBodySense['is'], 'touch'>];
			if (model.senses !== quantity) {
				// A quantity the world does not work out is given by the request (D210).
				throw new BaseHalfWorldRunError(`${sense.path}: "${partText(sense.part)}" is a sensor of ${model.senses}, and a sense of "${sense.is}" reads ${quantity}: ${isBaseHalfBoardWorkedQuantity(model.senses) ? `give it the sense of its kind, ${BODY_FORM_OF[model.senses]}`
					: model.senses === 'temperature' ? 'it reads the temperature of its body, or of the air, which its board\'s heat works out, and no sense of the world sets it'
						: `the world does not work out ${model.senses}, which the request's "sense" gives it, as {"sense": {"${partText(sense.part)}": {"${model.senses}": "60 - 2 * t"}}}`}.`);
			}
			output = sense.output ?? (model.outputs.length === 1 ? model.outputs[0] : undefined);
			if (output === undefined || !model.outputs.includes(output)) {
				throw new BaseHalfWorldRunError(`${sense.path}: ${sense.output !== undefined ? `"${sense.output}" is no output of "${partText(sense.part)}"` : `"${partText(sense.part)}" has several outputs`}; name the one the sense sets with "output": ${model.outputs.map(each => `"${each}"`).join(', ')}.`);
			}
		}
		// A sensor chip's distance reaches as far as a ray of the run looks: its own range is its registers' at a moment (D207).
		const far = model ? model.curve[model.curve.length - 1][0] : chip ? BASEHALF_BOARD_CHIP_FAR : 0;
		const chipQuantity = chip && isBodySense(sense) ? SENSED_QUANTITY[sense.is as Exclude<IBaseHalfWorldBodySense['is'], 'touch'>] : undefined;
		// A sense is said by its part, an output of a sensor's by its output, and a chip's by its quantity, a chip being sensed once for each (D210).
		const name = `${partText(sense.part)}${isBodySense(sense) && sense.output !== undefined ? `.${sense.output}` : chipQuantity !== undefined ? `.${chipQuantity}` : ''}`;
		senses.push({
			sense, board: index, name, output, every: sense.every ?? model?.every, delay: sense.delay ?? model?.delay, noise: sense.noise ?? model?.noise, far,
			...chipQuantity ? { chip: chipQuantity, chipAxes: chip!.map!.senses.get(chipQuantity)!.outputs.length } : {},
			...part.model.is === 'button' && part.model.normally === 'closed' ? { closedAtRest: true } : {},
			last: undefined, contacts: undefined, closed: [], times: 0, start: undefined, least: Infinity, most: -Infinity, edges: 0, lost: 0, queue: [], random: sequence(0x5EED + place * 7919), velocity: undefined
		});
	});

	// The senses of the joints a stepper drives, by it, and of what is worked out from them: they follow its steps at once, as the
	// switch at an axis's end closes at the step that reaches it (docs/specs/world-physics.md, "Senses").
	const sensesOfStepper = new Map<number, ISense[]>();
	const jointsOfName = (name: string, seen = new Set<string>()): readonly string[] => {
		if (seen.has(name)) {
			return [];
		}
		seen.add(name);
		const text = joints.has(name) ? undefined : expressions.get(name);
		return text === undefined ? [name] : baseHalfWorldExpressionNames(text).flatMap(each => jointsOfName(each, seen));
	};
	for (const entry of senses) {
		const sense = entry.sense;
		if (isBodySense(sense)) {
			continue;
		}
		const steppers = new Set(baseHalfWorldExpressionNames(sense.text).flatMap(name => jointsOfName(name)).map(joint => toldOf.get(joint)?.actuator).filter((each): each is number => each !== undefined));
		for (const stepper of steppers) {
			let list = sensesOfStepper.get(stepper);
			if (!list) {
				list = [];
				sensesOfStepper.set(stepper, list);
			}
			list.push(entry);
		}
	}

	// The trails (docs/specs/world-running.md, "Trails"): each takes its point where the physics has its object.
	const trails: ITrail[] = [];
	for (const trail of world.trails ?? []) {
		const feed = trail.while.is === 'joint' && joints.has(trail.while.joint) ? trail.while.joint : undefined;
		trails.push({ trail, name: baseHalfWorldTrailName(trail), path: new BaseHalfWorldTrailPath(), feed, fed: feed !== undefined ? fedOf(feed) : 0, at: undefined, pending: [], pendingMost: PENDING_MOST, pendingWay: 0, lastWay: undefined, held: undefined });
	}

	// The joints the report says: those the drives move, those the physics moves, and those the senses read, in the order of the file's parameters.
	const reported = [...joints.keys()];

	const findings: IBaseHalfWorldRunFinding[] = [];
	let time = 0;
	let reportedRun: IBaseHalfWorldRunReport | undefined;
	/** The energy of what moves at the start, the most that the actuators put in since, and when the run left physics (D209). */
	const energyAtStart = physics.energy();
	/** Each moving body lifted by a millimetre against the standard gravity, in joules: what a solver's tolerances may give a body (D209). */
	const energyFloor = physics.movingMass * 9.80665 * 0.001;
	let workIn = 0;
	let left: number | undefined;
	const every = Math.max(BASEHALF_BOARD_RUN_STEP, Math.round((options.every ?? 0.1) * STEPS_A_SECOND) / STEPS_A_SECOND);
	const find = (kind: BaseHalfWorldRunFindingKind, where: string, at: number, message: string) => {
		if (findings.length < BASEHALF_BOARD_RUN_LIST_MOST) {
			findings.push({ kind, where, at: seconds(at), message });
		}
	};

	/** What a sense holds with the world as it stands, and what is set on its part. */
	const readingOf = (entry: ISense): number | boolean => {
		const sense = entry.sense;
		if (!isBodySense(sense)) {
			const lookup = lookupNow();
			try {
				return sense.is === 'closed' ? evaluateBaseHalfWorldCondition(sense.text, lookup) : evaluateBaseHalfWorldExpression(sense.text, lookup);
			} catch (error) {
				if (error instanceof BaseHalfWorldExpressionError) {
					throw new BaseHalfWorldRunError(`${sense.path}: "${sense.text}" cannot be worked out at ${[...joints.values()].map(joint => `${joint.name} = ${value(joint.value)}`).join(', ')}: ${error.message}.`);
				}
				throw error;
			}
		}
		return bodyReading(sense, entry);
	};
	/**
	 * How the object of an accelerometer or a gyroscope moved over the last
	 * step of the physics, taken at the end of each step whatever the sense's
	 * own period (D210): the acceleration of its point from its velocity at
	 * the step's start and end, less gravity, and its turn rate from how its
	 * turn changed through the step, along the world's directions. The
	 * solver's turn rate of a body at the end of a step is that of its last
	 * substep, which a stiff motor (a hand's grip, a stepper's spring) swings
	 * within the step about the rate the body turned at: a grip that turned a
	 * body at 36.8 degrees a second left it at 33.9 at each step's end. At the
	 * start, before a step, it is the solver's own.
	 */
	const movedOver = (entry: ISense, sense: IBaseHalfWorldBodySense, first: boolean): ISense => {
		const object = sense.object;
		if (sense.is === 'accelerometer') {
			const velocity = physics.velocityOf(object, physics.pointOf(object, sense.at)).linear;
			const before = first ? velocity : entry.velocity ?? velocity;
			entry.velocity = velocity;
			const gravity = physics.gravityOfWorld;
			entry.felt = [0, 1, 2].map(axis => (velocity[axis] - before[axis]) / dt - gravity[axis]) as unknown as BaseHalfWorldVec3;
			return entry;
		}
		const turn = physics.turnOfObject(object);
		const before = entry.turn;
		entry.turn = turn;
		if (first || !before) {
			entry.rate = physics.velocityOf(object, physics.pointOf(object, sense.at)).angular;
			return entry;
		}
		// The turn through the step, now times the inverse of before, as an axis and an angle: its rate is the axis times the angle over
		// the step's time.
		const through = (row: number, column: number) => turn[row * 4] * before[column * 4] + turn[row * 4 + 1] * before[column * 4 + 1] + turn[row * 4 + 2] * before[column * 4 + 2];
		const sine = [(through(2, 1) - through(1, 2)) / 2, (through(0, 2) - through(2, 0)) / 2, (through(1, 0) - through(0, 1)) / 2];
		const size = Math.hypot(sine[0], sine[1], sine[2]);
		const angle = Math.atan2(size, (through(0, 0) + through(1, 1) + through(2, 2) - 1) / 2);
		const by = size > 0 ? angle / size / dt : 0;
		entry.rate = [sine[0] * by, sine[1] * by, sine[2] * by];
		return entry;
	};
	/** A reading of the bodies (docs/specs/world-physics.md, "Senses"): a force in newtons, an acceleration in g, a turn rate in degrees a second, a distance in millimetres. */
	const bodyReading = (sense: IBaseHalfWorldBodySense, entry: ISense): number => {
		const object = sense.object;
		if (sense.is === 'touch') {
			// A person's push on the object presses on it too, for a touch that names no bodies (D210).
			let force = sense.by ? 0 : pushedOn.get(object) ?? 0;
			for (const touch of physics.touches()) {
				const other = touch.a === object ? touch.b : touch.b === object ? touch.a : undefined;
				if (other !== undefined && (!sense.by || sense.by.includes(other))) {
					force += touch.force;
				}
			}
			return force;
		}
		const turn = physics.turnOfObject(object);
		const axisInWorld = [0, 1, 2].map(row => turn[row * 4] * sense.axis[0] + turn[row * 4 + 1] * sense.axis[1] + turn[row * 4 + 2] * sense.axis[2]) as [number, number, number];
		const size = Math.hypot(axisInWorld[0], axisInWorld[1], axisInWorld[2]) || 1;
		const axis: BaseHalfWorldVec3 = [axisInWorld[0] / size, axisInWorld[1] / size, axisInWorld[2] / size];
		if (sense.is === 'accelerometer') {
			// Its acceleration less gravity over the last step, at its own point: 1 g up at rest, and 0 falling.
			const felt = entry.felt ?? movedOver(entry, sense, true).felt!;
			return (felt[0] * axis[0] + felt[1] * axis[1] + felt[2] * axis[2]) / STANDARD_GRAVITY;
		}
		if (sense.is === 'gyroscope') {
			const angular = entry.rate ?? movedOver(entry, sense, true).rate!;
			return (angular[0] * axis[0] + angular[1] * axis[1] + angular[2] * axis[2]) * 180 / Math.PI;
		}
		if (sense.is === 'distance') {
			// As far as its curve reaches: what it meets nowhere within it reads its far end.
			const far = entry.far;
			const hit = physics.ray(object, physics.pointOf(object, sense.at), axis, far);
			return hit ? hit.distance : far;
		}
		// A force: what the bodies that touch it press on it with, along its axis.
		let along = 0;
		for (const touch of physics.touches()) {
			if (touch.a === object || touch.b === object) {
				// The force on b is along the line from a to b; on a, the other way.
				const sign = touch.b === object ? 1 : -1;
				along += sign * touch.force * (touch.normal[0] * axis[0] + touch.normal[1] * axis[1] + touch.normal[2] * axis[2]);
			}
		}
		return along;
	};

	/** What a reading sets on a part: a button closed or open, a wiper's place, an encoder's cycles. */
	const sensedOf = (entry: ISense, reading: number | boolean): { readonly holds: boolean | number; readonly sensed: BaseHalfBoardSensed } => {
		const sense = entry.sense;
		if (sense.is === 'closed') {
			return { holds: reading as boolean, sensed: { is: 'closed', closed: reading as boolean } };
		}
		if (sense.is === 'touch') {
			// A touch presses the switch's lever as a finger does: a contact open at rest closes, and one closed at rest opens (D214).
			const pressed = (reading as number) >= (sense.force ?? TOUCH_FORCE);
			const closed = pressed !== (entry.closedAtRest === true);
			return { holds: closed, sensed: { is: 'closed', closed } };
		}
		if (sense.is === 'cycles') {
			return { holds: reading as number, sensed: { is: 'cycles', cycles: reading as number } };
		}
		if (sense.is === 'wiper') {
			return { holds: Math.min(1, Math.max(0, reading as number)), sensed: { is: 'wiper', wiper: reading as number } };
		}
		// An analog sensor reads it at its output, which its curve turns into a voltage (D195).
		return { holds: reading as number, sensed: { is: 'reads', output: entry.output!, reads: reading as number } };
	};

	/** A normal noise of a sense, by its own sequence (Box and Muller). */
	const noiseOf = (entry: ISense): number => {
		const deviation = entry.noise ?? 0;
		if (!(deviation > 0)) {
			return 0;
		}
		const u = Math.max(entry.random(), 1e-12), v = entry.random();
		return deviation * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
	};

	/**
	 * What a sensor chip senses with the world as it stands (D207): an
	 * acceleration less gravity and a turn rate on each of its axes, in the
	 * object's directions `axes` give or its own, in g and degrees a second;
	 * a distance and a force as an analog sensor's are.
	 */
	const chipReading = (sense: IBaseHalfWorldBodySense, entry: ISense): readonly number[] => {
		if (sense.is !== 'accelerometer' && sense.is !== 'gyroscope') {
			return [bodyReading(sense, entry)];
		}
		const turn = physics.turnOfObject(sense.object);
		const axes = sense.axes ?? [[1, 0, 0], [0, 1, 0], [0, 0, 1]] as const;
		const inWorld = axes.map(axis => {
			const turned = [0, 1, 2].map(row => turn[row * 4] * axis[0] + turn[row * 4 + 1] * axis[1] + turn[row * 4 + 2] * axis[2]);
			const size = Math.hypot(turned[0], turned[1], turned[2]) || 1;
			return turned.map(each => each / size);
		});
		const moved = entry.felt !== undefined || entry.rate !== undefined ? entry : movedOver(entry, sense, true);
		const vector = sense.is === 'accelerometer' ? moved.felt!.map(each => each / STANDARD_GRAVITY) : moved.rate!.map(each => each * 180 / Math.PI);
		return inWorld.map(axis => vector[0] * axis[0] + vector[1] * axis[1] + vector[2] * axis[2]);
	};

	/**
	 * Works a sense out again at a time, and sets its part where what it holds
	 * changed: by its period, its delay, its noise, and its bias. At the end of
	 * a step of the physics (`stepped`), an encoder that passed a quarter of
	 * its cycle or more in the step gives each edge at its own time, a step
	 * later (D210).
	 */
	const update = (entry: ISense, at: number, first = false, stepped = false) => {
		const sense = entry.sense;
		// A sense of the bodies' motion takes it over each step of the physics, at the step's end, whatever its own period (D210).
		if ((first || stepped) && isBodySense(sense) && (sense.is === 'accelerometer' || sense.is === 'gyroscope')) {
			movedOver(entry, sense, first);
		}
		// A sensor chip takes the world's quantity at each step, and reads it at its own rate through its own filter and noise (D207).
		if (entry.chip !== undefined && isBodySense(sense)) {
			const values = chipReading(sense, entry);
			entry.values = values;
			entry.firstValues ??= values;
			boards[entry.board].runner.sense(sense.part.part, { is: 'quantity', quantity: entry.chip, values }, at);
			return;
		}
		const period = Math.max(1, Math.round((entry.every ?? dt) / dt));
		const step = Math.round(at / dt);
		if (!first && step % period !== 0 && sense.is !== 'closed') {
			return;
		}
		let reading = readingOf(entry);
		if (typeof reading === 'number') {
			reading += (sense.bias ?? 0) + noiseOf(entry);
		}
		const delay = entry.delay ?? 0;
		if (delay > 0 && typeof reading === 'number') {
			entry.queue.push({ at: at + delay, reading });
			let latest: number | undefined;
			while (entry.queue.length > 0 && entry.queue[0].at <= at + 1e-9) {
				latest = entry.queue.shift()!.reading;
			}
			if (latest === undefined) {
				if (!first) {
					return;
				}
				// Before its first reading comes out, its output is what it reads at the start: it read so before the run (D195).
				latest = reading;
			}
			reading = latest;
		}
		const { holds, sensed } = sensedOf(entry, reading);
		if (sense.is === 'cycles' && stepped && typeof entry.last === 'number') {
			// A joint that a hand or an end holds rings by some thousand-millionths of its unit in the solver's arithmetic: the cycles are
			// taken again where they moved by more than a millionth of a cycle, so that an encoder held at a quarter does not chatter.
			if (Math.abs((holds as number) - entry.last) <= ENCODER_STILL) {
				return;
			}
			// Each quarter the cycles passed in the step is an edge at its own time, as they went at a steady speed through it, given to
			// the board a step later, at its place in the next millisecond, as what the physics made in a step is given (D210).
			const crossings = baseHalfBoardEncoderCrossings(entry.last, holds as number, at - period * dt, at);
			entry.last = holds;
			if (crossings.length === 0) {
				return;
			}
			entry.contacts = baseHalfBoardEncoderContacts(holds as number);
			if (crossings.length > BASEHALF_BOARD_GIVEN_EDGES_MOST) {
				entry.edges++;
				entry.lost += crossings.length - 1;
				boards[entry.board].runner.sense(sense.part.part, sensed, at + dt);
				return;
			}
			entry.edges += crossings.length;
			for (const crossing of crossings) {
				boards[entry.board].runner.sense(sense.part.part, { is: 'cycles', cycles: crossing.cycles }, crossing.at + dt);
			}
			return;
		}
		if (sense.is === 'cycles') {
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
		if (sense.is === 'closed' || sense.is === 'touch') {
			const open = entry.closed.length > 0 && entry.closed[entry.closed.length - 1][1] === undefined;
			if (holds && !open) {
				entry.times++;
				if (entry.closed.length < BASEHALF_BOARD_RUN_LIST_MOST) {
					entry.closed.push([at, undefined]);
				}
			} else if (!holds && open) {
				entry.closed[entry.closed.length - 1][1] = at;
			}
		} else if (sense.is !== 'cycles') {
			entry.start ??= holds as number;
			entry.least = Math.min(entry.least, holds as number);
			entry.most = Math.max(entry.most, holds as number);
		}
		boards[entry.board].runner.sense(sense.part.part, sensed, at);
	};

	/** A joint at its new value from the physics, at a time: its moves, its ends, its travel. */
	/** The joints an actuator drives. */
	const drivenJoints = new Set(physicsActuators.flatMap(actuator => actuator.drives.map(drive => drive.joint)));
	const setJoint = (joint: IJoint, to: number, at: number, from = at - dt) => {
		const moved = to - joint.value;
		if (Math.abs(moved) <= MOVES) {
			return false;
		}
		joint.value = to;
		joint.least = Math.min(joint.least, to);
		joint.most = Math.max(joint.most, to);
		// What a joint that no actuator drives rings by, pressed against its end by a body, is no move of its own and no way it went
		// (D193): it goes on the way it went until it comes back more than JITTER, and its travel is the way it went beyond that. A
		// joint an actuator drives goes where it is driven, by its steps or its turning, and each of its moves is its own.
		const jitter = drivenJoints.has(joint.name) ? 0 : JITTER;
		if (Math.abs(to - joint.kept) > jitter) {
			joint.travel += Math.abs(to - joint.kept);
			joint.kept = to;
		}
		const move = joint.moving;
		const way = move && Math.sign(moved) !== move.way && Math.abs(to - move.farthest) <= jitter ? move.way : Math.sign(moved);
		if (move && (move.way !== way || at - move.at > REST)) {
			closeMove(joint);
		}
		if (!joint.moving) {
			// It rings where it rests, and moves where it goes more than JITTER from there, from when it began to go so: the first
			// step of the way it goes since it last turned.
			if (!joint.stirred || joint.stirred.way !== Math.sign(moved)) {
				joint.stirred = { at: from, way: Math.sign(moved) };
			}
			if (Math.abs(to - joint.rested) > jitter) {
				joint.moving = { from: joint.stirred.at, start: joint.rested, at, last: to, way, farthest: to };
				joint.stirred = undefined;
			}
		} else {
			joint.moving.at = at;
			joint.moving.last = to;
			if ((to - joint.moving.farthest) * way > 0) {
				joint.moving.farthest = to;
			}
		}
		if (joint.range) {
			const near = (joint.range[1] - joint.range[0]) * 1e-6;
			const by = joint.atEnd === undefined ? near : Math.max(near, jitter);
			// Within its range's millionth of an end, or where its end holds it (D237).
			const end = Math.abs(to - joint.range[0]) <= by ? joint.range[0] : Math.abs(to - joint.range[1]) <= by ? joint.range[1] : physics.endOfJoint(joint.name, to);
			if (end === undefined && joint.atEnd !== undefined) {
				const last = joint.ends[joint.ends.length - 1];
				if (last && last.left === undefined) {
					last.left = at;
				}
			}
			if (end !== undefined && joint.atEnd !== end && joint.ends.length < BASEHALF_BOARD_RUN_LIST_MOST) {
				joint.ends.push({ at, end });
			}
			joint.atEnd = end;
		}
		return true;
	};
	const closeMove = (joint: IJoint) => {
		const move = joint.moving;
		if (!move) {
			return;
		}
		joint.moving = undefined;
		joint.rested = move.last;
		joint.moveCount++;
		if (joint.moves.length < BASEHALF_BOARD_RUN_LIST_MOST) {
			joint.moves.push({ from: move.from, to: move.at, start: move.start, end: move.last });
		}
	};

	// --- trails

	/** Where a trail's point is now: where the physics has its object, and for a trail made on an object, in that object's own coordinates (D190). */
	const trailPoint = (entry: ITrail): BaseHalfWorldVec3 => {
		const point = physics.pointOf(entry.trail.object, entry.trail.point);
		const on = entry.trail.on;
		if (!on) {
			return point;
		}
		const turn = physics.turnOfObject(on.object);
		const way = [point[0] - turn[3], point[1] - turn[7], point[2] - turn[11]];
		return [0, 1, 2].map(axis => turn[axis] * way[0] + turn[4 + axis] * way[1] + turn[8 + axis] * way[2]) as [number, number, number];
	};
	const takePiece = (entry: ITrail, piece: IFeedPiece) => {
		for (const point of piece.points) {
			entry.path.add(point);
		}
		entry.path.add(piece.end);
		entry.lastWay = piece.way;
	};
	const breakAt = (entry: ITrail, piece: IFeedPiece) => {
		entry.path.end();
		entry.path.add(piece.end);
		entry.lastWay = undefined;
	};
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
	 * A trail after a step of the physics (docs/specs/world-running.md,
	 * "Trails"). One made while a condition holds goes on where it holds. One
	 * made while a joint feeds goes from each forward move of that joint to
	 * the next, whatever the time between them (D190).
	 */
	const updateTrail = (entry: ITrail) => {
		const path = entry.path;
		const made = entry.trail.while;
		if (made.is === 'condition') {
			let holds: boolean;
			try {
				holds = evaluateBaseHalfWorldCondition(made.condition, lookupNow());
			} catch (error) {
				if (error instanceof BaseHalfWorldExpressionError) {
					throw new BaseHalfWorldRunError(`${entry.trail.path}: the trail of "${entry.trail.object}" cannot be worked out: ${error.message}.`);
				}
				throw error;
			}
			if (holds) {
				path.add(trailPoint(entry));
			} else {
				path.end();
			}
			return;
		}
		if (entry.feed === undefined) {
			return;
		}
		const fedNow = fedOf(entry.feed);
		const point = trailPoint(entry);
		// A feed that went forward in the step and drew back after it, in the step's millisecond: its last forward move first, where the
		// point is now, as a retraction follows the last step of a line at once.
		const fedMost = fedOf(entry.feed, true);
		if (fedMost - entry.fed > MOVES && fedNow < fedMost - MOVES) {
			entry.fed = fedMost;
			feedTrail(entry, 1, point);
		}
		const by = fedNow - entry.fed > MOVES ? 1 : fedNow - entry.fed < -MOVES ? -1 : 0;
		if (by !== 0) {
			entry.fed = fedNow;
		}
		feedTrail(entry, by, point);
	};
	/** A trail that a joint makes, after a step in which its feed moved forward, back, or not at all, with its point now. */
	const feedTrail = (entry: ITrail, by: number, point: BaseHalfWorldVec3) => {
		const path = entry.path;
		const step = entry.at ? distance(entry.at, point) : 0;
		if (by === 0 && step === 0) {
			return;
		}
		entry.at = point;
		if (by < 0) {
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

	// --- the boards, each with the world it runs in

	const actuatorOf = (board: number, part: string) => actuators.find(each => each.board === board && each.part === part);
	const boards = given.map((board, index) => ({
		object: board.object,
		runner: startBaseHalfBoardRun(board.circuit, board.firmware, makeChip, {
			serialMost: options.serialMost, netlists: board.netlists, ambient: options.ambient, every, copper: board.copper,
			// Its EEPROM's file and the machine's time (D212).
			...board.eeprom ? { eeprom: board.eeprom } : {}, ...options.machine ? { machine: options.machine } : {},
			world: {
				// A stepper's step moves where its rotor is told to be, in radians of its shaft (docs/specs/world-physics.md, "A stepper").
				step: (part, by, at) => {
					const actuator = actuatorOf(index, part);
					if (actuator) {
						actuator.told += by * 2 * Math.PI;
						actuator.toldHigh = Math.max(actuator.toldHigh, actuator.told);
						actuator.toldLow = Math.min(actuator.toldLow, actuator.told);
						for (const entry of sensesOfStepper.get(actuator.index) ?? []) {
							update(entry, at);
						}
					}
				},
				// A servo is told an angle of its travel: its shaft's angle from the middle of its travel.
				command: (part, angle) => {
					const actuator = actuatorOf(index, part);
					if (actuator) {
						actuator.told = (angle - actuator.travel / 2) * Math.PI / 180;
					}
				}
			}
		})
	}));


	// --- what the request gives the boards' parts (D210)

	// Each board's parts that the request gives what they read, set at the end of each step of the physics as a sense of the world
	// is set, with the world's parameters as they stand then; a part's thing that a sense of the world sets is the world's.
	const givenDrivers: { readonly board: number; readonly driver: BaseHalfBoardGivenDriver }[] = [];
	{
		const byBoard = new Map<number, IBaseHalfBoardGiven[]>();
		for (const entry of options.given ?? []) {
			const index = indexOf.get(entry.board);
			if (index === undefined) {
				throw new BaseHalfWorldRunError(`"sense" gives "${entry.board}.${entry.part}" what it reads, and "${entry.board}" is no board the world runs.`);
			}
			const named = `${entry.board}.${entry.part}`;
			const setByWorld = (world.senses ?? []).find(sense => partText(sense.part) === named && (
				entry.kind === 'wiper' ? sense.is === 'wiper'
					: entry.kind === 'cycles' ? sense.is === 'cycles'
						: entry.kind === 'chip' ? isBodySense(sense) && sense.is !== 'touch' && SENSED_QUANTITY[sense.is] === entry.thing
							: isBodySense(sense) && sense.is !== 'touch'));
			if (setByWorld) {
				throw new BaseHalfWorldRunError(`"sense" gives "${named}" its "${entry.thing}", which ${setByWorld.path} of the world sets: what the world works out of a part is the world's, and the request gives what it does not.`);
			}
			byBoard.set(index, [...byBoard.get(index) ?? [], entry]);
		}
		for (const [index, entries] of byBoard) {
			givenDrivers.push({ board: index, driver: new BaseHalfBoardGivenDriver(entries, (part, sensed, at) => boards[index].runner.sense(part, sensed, at), true) });
		}
	}

	// --- a person's hand (D210; docs/specs/world-running.md, "A person's hand")

	/** What the report says of an action of the hand as it goes, by its place in the request, and each press a finger made: its fields as `IBaseHalfWorldRunHand` has them. */
	type HandReport = Record<string, unknown>;
	/** A force to three figures. */
	const figureOf = (of: number) => Number(of.toPrecision(3)) + 0;
	/** A grip of a joint: its path, its most, its give in the joint's own unit, and how it stands. */
	interface IGrip {
		readonly report: HandReport;
		readonly joint: string;
		/** Whether the joint is a slide of the solver, a hinge, or one that moves no body. */
		readonly slide: boolean | undefined;
		readonly start: number;
		readonly to: number;
		readonly at: number;
		readonly take: number;
		readonly most: number;
		readonly give: number;
		readonly index: number | undefined;
		/** Since when it has pushed with its most and come no nearer its target than its give, and the nearest it came (D210). */
		standing: { since: number; nearest: number } | undefined;
		force: number;
	}
	interface IPush {
		readonly report: HandReport;
		readonly object: string;
		readonly point: BaseHalfWorldVec3;
		readonly force: BaseHalfWorldVec3;
		readonly index: number;
		last: BaseHalfWorldVec3;
		moved: number;
	}
	const handActions = options.hand ?? [];
	const grips = new Map<string, IGrip>();
	const pushes = new Map<string, IPush>();
	const handReports = new Map<number, HandReport>();
	const pressReports: HandReport[] = [];
	/** What the report says of the hand that is no finding, and the controls already said stiff (D210). */
	const handNotes: string[] = [];
	const stiffKeys = new Set<string>();
	/** What a person's pushes press each object with in the step, in newtons, which a touch of it reads (D210). */
	const pushedOn = new Map<string, number>();
	/** The object a person's hand has in the view, and where it pulls it to (D217). */
	let pulled: IBaseHalfWorldRunPull | undefined;
	/** What the hand that pulls gave in each step since it was last asked, summed, and how many steps (D217). */
	let pullGiven = 0, pullSteps = 0;
	// An action is held against the physics before the run: its joint is one a hand can take, its object a body.
	for (const action of handActions) {
		const joint = action.move ?? action.hold;
		if (joint !== undefined) {
			const driver = physics.driverOf(joint);
			if (driver !== undefined) {
				throw new BaseHalfWorldRunError(`hand[${action.index}]: "${joint}" is driven by ${actuators[driver].name}, and its joint is the actuator's: a hand moves a joint that no actuator drives.`);
			}
			if (physics.grip(joint, undefined) === undefined) {
				throw new BaseHalfWorldRunError(`hand[${action.index}]: "${joint}" is no joint a hand can move: it follows an actuator's shaft.`);
			}
		}
		if (action.push !== undefined) {
			const role = physics.roles.get(action.push);
			if (role === undefined || role === 'none') {
				throw new BaseHalfWorldRunError(`hand[${action.index}]: "${action.push}" is no body of the run, which a hand pushes: it touches nothing or has no solid.`);
			}
		}
	}
	const valueOf = (joint: string) => joints.get(joint)?.value ?? physics.value(joint);
	/**
	 * A grip of a joint begins now: from where the joint stands to `to`, along a path of `take` seconds, with at most `most`, or a
	 * person's strength where the hand holds, at `point` or a hinge's body's point farthest from its axis (D210).
	 */
	const beginGrip = (joint: string, to: number, take: number, most: number | undefined, report: HandReport, index: number | undefined, point?: BaseHalfWorldVec3): IGrip => {
		endGrip(joint);
		const start = valueOf(joint);
		const range = world.ranges?.get(joint);
		const target = range ? Math.min(range[1], Math.max(range[0], to)) : to;
		const slide = physics.slideOf(joint);
		const reach = slide === false ? physics.reachOf(joint, point) : undefined;
		const strength = slide === undefined ? 0 : most ?? baseHalfWorldHandMost(reach);
		const grip: IGrip = {
			report, joint, slide, start, to: target, at: time, take, index, most: strength,
			give: physics.gripGive(joint), standing: undefined, force: 0
		};
		Object.assign(report, { at: seconds(time), start: value(start), to: value(target) });
		if (slide === undefined) {
			report.note = 'It moves no body of the run, so the hand set it along its path, with no force.';
		} else {
			Object.assign(report, { unit: slide ? 'N' : 'N·m', ...reach !== undefined ? { reach: millimetres(reach) } : {}, ...most === undefined ? { typical: baseHalfWorldHandTypical(reach) } : {} });
		}
		grips.set(joint, grip);
		return grip;
	};
	/** A grip lets go now: where its joint stands, and the force it gave last. */
	const endGrip = (joint: string) => {
		const grip = grips.get(joint);
		if (!grip) {
			return;
		}
		grips.delete(joint);
		physics.grip(joint, undefined);
		Object.assign(grip.report, { end: value(valueOf(joint)), until: seconds(time) });
		if (grip.slide !== undefined) {
			Object.assign(grip.report, { force: figureOf(Math.abs(grip.force)), most: figureOf(Number(grip.report.most ?? 0)) });
		}
		// A finger that held a control's key at the end of its travel with more than a push button should resist is said, not found
		// (D210): a person presses it, and it is stiffer than a push button is made.
		const pressed = grip.report.press;
		if (typeof pressed === 'string' && grip.slide === true && grip.report.reached !== undefined && Math.abs(grip.force) > BASEHALF_WORLD_PUSH_BUTTON_MOST && !stiffKeys.has(pressed)) {
			stiffKeys.add(pressed);
			handNotes.push(`A finger held "${pressed}" at the end of its travel with ${figureOf(Math.abs(grip.force))} N, above the ${BASEHALF_WORLD_PUSH_BUTTON_MOST} N a push button pressed by one finger should resist (HFDS 2003, chapter 6, Exhibit 6.1.5.8.1, p. 6-34): a person presses it, and it is stiffer than a push button is made.`);
		}
	};
	const endPush = (object: string) => {
		const push = pushes.get(object);
		if (!push) {
			return;
		}
		pushes.delete(object);
		Object.assign(push.report, { until: seconds(time), moved: millimetres(push.moved) });
	};
	/** Begins an action of the hand by its place in the run's options. */
	const beginHand = (index: number) => {
		const action = handActions.find(each => each.index === index);
		if (!action || reportedRun) {
			return;
		}
		if (action.release !== undefined) {
			endGrip(action.release);
			endPush(action.release);
			return;
		}
		if (action.push !== undefined) {
			endPush(action.push);
			const report: HandReport = { push: action.push, at: seconds(time), until: seconds(time), force: action.force!, point: action.point ?? [0, 0, 0], moved: 0 };
			handReports.set(index, report);
			pushes.set(action.push, { report, object: action.push, point: action.point ?? [0, 0, 0], force: action.force!, index, last: physics.pointOf(action.push, action.point ?? [0, 0, 0]), moved: 0 });
			return;
		}
		const joint = (action.move ?? action.hold)!;
		const report: HandReport = { ...action.move !== undefined ? { move: joint } : { hold: joint }, at: 0, start: 0, to: 0, end: 0, until: 0 };
		handReports.set(index, report);
		const start = valueOf(joint);
		const to = action.move !== undefined ? action.to ?? start + action.by! : start;
		beginGrip(joint, to, action.move !== undefined ? action.in ?? 0 : 0, action.most, report, index, action.point);
	};
	/** Ends an action of the hand by its place, where it still acts. */
	const endHand = (index: number) => {
		for (const [joint, grip] of grips) {
			if (grip.index === index) {
				endGrip(joint);
			}
		}
		for (const [object, push] of pushes) {
			if (push.index === index) {
				endPush(object);
			}
		}
	};
	/** Before a step of the physics that ends at `at`: each grip toward where its path is then, and each push at its point. */
	const applyHand = (at: number) => {
		pushedOn.clear();
		// A grip's place is its path as the step starts, with its speed over the step: the solver's motor holds the place that moves at
		// that speed through the step (D224), so the joint is on the path at each step's end, neither ahead of it nor behind.
		for (const grip of grips.values()) {
			const before = baseHalfWorldHandPath(grip.start, grip.to, grip.at, grip.take, at - dt);
			const after = baseHalfWorldHandPath(grip.start, grip.to, grip.at, grip.take, at);
			physics.grip(grip.joint, { value: before.value, speed: (after.value - before.value) / dt, most: grip.most });
		}
		for (const push of pushes.values()) {
			physics.pushObject(push.object, physics.pointOf(push.object, push.point), push.force);
			pushedOn.set(push.object, (pushedOn.get(push.object) ?? 0) + Math.hypot(...push.force));
		}
		if (pulled) {
			const force = physics.pullObject(pulled.object, pulled.point, pulled.to, BASEHALF_WORLD_HAND_FORCE);
			if (force) {
				pushedOn.set(pulled.object, (pushedOn.get(pulled.object) ?? 0) + Math.hypot(...force));
				pullGiven += Math.hypot(...force);
				pullSteps++;
			}
		}
	};
	/** After a step of the physics: what each grip gave, whether it came where it was to go, and whether it is held; how far each push moved its point. */
	const followHand = (at: number) => {
		for (const grip of grips.values()) {
			const now = valueOf(grip.joint);
			// What the grip gave at the step's end: its law with its path there.
			const path = baseHalfWorldHandPath(grip.start, grip.to, grip.at, grip.take, at);
			const force = physics.gripForce(grip.joint, path.value, path.speed) ?? 0;
			grip.force = force;
			// Its most from the end of its path on, where its law is the force it holds with: along a path that moves, a stiff grip's law
			// at a step's end is the solver's place within its give rather than its force.
			const pathDone = at >= grip.at + grip.take - 1e-9;
			if (pathDone) {
				grip.report.most = Math.max(Number(grip.report.most ?? 0), Math.abs(force));
			}
			const off = Math.abs(now - grip.to);
			if (pathDone && off <= grip.give + Math.abs(grip.to) * 1e-12 && grip.report.reached === undefined) {
				grip.report.reached = seconds(at);
			}
			// Held: short of its target after its path, pushing with its most, and come no nearer it than its give for 0.2 s: what holds it
			// may give and ring as it is pushed, a contact under a person's force, and that is no way on.
			if (grip.slide !== undefined && pathDone && off > grip.give && Math.abs(force) >= grip.most * (1 - 1e-6)) {
				if (!grip.standing || off < grip.standing.nearest - grip.give) {
					grip.standing = { since: at - dt, nearest: off };
				}
				if (at - grip.standing.since >= BASEHALF_WORLD_HAND_STALL - 1e-9 && grip.report.stalled === undefined) {
					grip.report.stalled = seconds(grip.standing.since);
					const where = grip.index !== undefined ? `hand[${grip.index}]` : String(grip.report.press);
					const unit = grip.slide ? 'N' : 'N·m';
					find('stalled', where, grip.standing.since, `The hand that ${grip.report.press !== undefined ? `presses "${grip.report.press}" moves` : grip.report.move !== undefined ? 'moves' : 'holds'} the joint "${grip.joint}" is held from ${seconds(grip.standing.since)} s: ${heldOf(grip.joint, grip.to - now)} holds it at ${value(now)}, short of ${value(grip.to)}, and the hand pushes with its most, ${figureOf(grip.most)} ${unit}${grip.report.typical !== undefined ? `, ${grip.report.typical}` : ''}. A mechanism that gives way to that, or a hand of more force ("most"), moves it.`);
				}
			} else {
				grip.standing = undefined;
			}
		}
		for (const push of pushes.values()) {
			const point = physics.pointOf(push.object, push.point);
			push.moved += distance(push.last, point);
			push.last = point;
		}
	};
	/** What holds a joint as a hand pushes it one way, in words: an end of its range, a body its bodies touch, or the mechanism's load. */
	const heldOf = (joint: string, way: number): string => {
		const range = world.ranges?.get(joint);
		const now = valueOf(joint);
		if (range) {
			const near = (range[1] - range[0]) * 1e-6;
			if ((way > 0 && Math.abs(now - range[1]) <= near) || (way < 0 && Math.abs(now - range[0]) <= near)) {
				return `the end of the joint at ${value(way > 0 ? range[1] : range[0])}`;
			}
		}
		const touching = physics.touchingOfJoint(joint);
		if (touching.length > 0) {
			const [own, other] = touching[0];
			return `${other}, which ${own} meets,`;
		}
		return 'the mechanism\'s load (its springs, its weight, its friction)';
	};

	// The controls a finger presses along their joints (D210): a key on its slide, a plunger, a lever; its part is closed by the
	// mechanism, the world's sense of it.
	const fingers = new Map<string, { readonly object: string; readonly part: string; readonly joint: string }>();
	for (const control of world.controls ?? []) {
		const joint = control.latch ? undefined : physics.jointOfObject(control.object);
		const range = joint !== undefined ? world.ranges?.get(joint) : undefined;
		if (joint === undefined || !range) {
			continue;
		}
		const part = partText(control.part);
		const closes = (world.senses ?? []).some(sense => (sense.is === 'closed' || sense.is === 'touch') && partText(sense.part) === part);
		if (!closes) {
			throw new BaseHalfWorldRunError(`${control.path}: "${control.object}" moves on its joint "${joint}", so a press moves it along its travel as a finger does, and what closes "${part}" is the mechanism: give the switch a sense of the world, a "closed" condition of "${joint}" at its actuation point from its data sheet, as "${joint} ${range[0] < valueOf(joint) ? '<=' : '>='} ${value(range[0] < valueOf(joint) ? valueOf(joint) - (valueOf(joint) - range[0]) / 2 : valueOf(joint) + (range[1] - valueOf(joint)) / 2)}", or a "touch" of what its plunger presses.`);
		}
		const rest = valueOf(joint), near = (range[1] - range[0]) * 1e-6;
		if (Math.abs(rest - range[0]) > near && Math.abs(rest - range[1]) > near) {
			throw new BaseHalfWorldRunError(`${control.path}: "${control.object}" rests at ${value(rest)} of its joint "${joint}", at neither end of its range from ${value(range[0])} to ${value(range[1])}: a key rests at one end of its travel, where its spring holds it, and a press takes it to the other.`);
		}
		fingers.set(control.object, { object: control.object, part, joint });
	}
	/** The finger of a control by its object or its part, where a finger presses it along its joint. */
	const fingerOf = (target: string) => fingers.get(target) ?? [...fingers.values()].find(each => each.part === target);
	/** The finger presses as they go: the sense that closes each one's part, and when it began. */
	const fingerPresses = new Map<string, { readonly at: number; readonly report: HandReport }>();

	// --- free objects and contacts, for the report

	// Each body that lies loose, by its first object: the objects fixed to it are its parts (D195).
	interface IFree { readonly name: string; readonly start: BaseHalfWorldVec3; travel: number; last: BaseHalfWorldVec3; readonly samples: number[][] }
	const free: IFree[] = world.objects.filter(object => physics.roles.get(object.name) === 'free' && !physics.attachedTo.has(object.name)).map(object => {
		const start = physics.placeOf(object.name).centre;
		return { name: object.name, start, travel: 0, last: start, samples: [] };
	});
	/** A pair of objects that touched: its spans, how fast they met, the most they pressed with over 10 ms, and what they pressed with in each step of the last 10 ms (D209). */
	interface IContact { readonly a: string; readonly b: string; readonly from: number[]; readonly to: (number | undefined)[]; speed: number; force: number; touching: boolean; lastAt: number; readonly recent: { readonly at: number; readonly force: number }[] }
	const contacts: IContact[] = [];
	/** Every pair of objects that touched, each as its two names with a line break between: for what the notes say of them (D227). */
	const touched = new Set<string>();

	/**
	 * What stood in for the figures that objects which touched did not give
	 * (docs/specs/world-physics.md, "Materials", D227): the typical friction
	 * of a surface, and no resistance to the rolling of a ball or a cylinder.
	 * Each says what the run took, once, of the objects in the file's order.
	 */
	const standIns = (): string[] => {
		const objects = new Map(world.objects.map(object => [object.name, object]));
		const ownPair = (a: string, b: string) => (world.pairs ?? []).some(pair => (pair.objects[0] === a && pair.objects[1] === b) || (pair.objects[0] === b && pair.objects[1] === a));
		const typical = new Set<string>(), unresisted = new Set<string>(), near = new Set<string>();
		for (const key of touched) {
			const [a, b] = key.split('\n');
			for (const name of [a, b]) {
				if (physics.near.has(name)) {
					near.add(name);
				}
			}
			const one = objects.get(a), other = objects.get(b);
			if (!one || !other) {
				continue;
			}
			// A pair with a friction of its own takes neither surface's.
			if (!ownPair(a, b)) {
				for (const object of [one, other]) {
					if (object.friction === undefined) {
						typical.add(object.name);
					}
				}
			}
			if (!one.elastic || !other.elastic) {
				for (const object of [one, other]) {
					if (physics.round.has(object.name)) {
						unresisted.add(object.name);
					}
				}
			}
		}
		const listed = (names: ReadonlySet<string>, each: (name: string) => string = name => name) => {
			const all = world.objects.filter(object => names.has(object.name)).map(object => object.name);
			const said = all.slice(0, STAND_IN_NAMES_MOST).map(each), more = all.length - said.length;
			const parts = more > 0 ? [...said, `${more} more`] : said;
			return parts.length <= 2 ? parts.join(' and ') : `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}`;
		};
		const notes: string[] = [];
		// What weighs as water, in one note (D228): one object as it is, several each with its grams and their sum.
		const water = physics.asWater;
		const grams = (value: number) => Number(value.toPrecision(4));
		if (water.size === 1) {
			const [[name, weight]] = water;
			notes.push(`${name} has no "density" or "mass", and weighs as water: ${grams(weight)} g.`);
		} else if (water.size > 1) {
			const sum = [...water.values()].reduce((total, weight) => total + weight, 0);
			notes.push(`${listed(new Set(water.keys()), name => `${name} (${grams(water.get(name)!)} g)`)} have no "density" or "mass", and weigh as water: ${grams(sum)} g together.`);
		}
		if (near.size > 0) {
			// A shape that is not the solid's own is said of what touched by it (D228).
			const kinds = new Set([...near].map(name => physics.near.get(name)!));
			const shape = kinds.size > 1 ? 'its convex hull or pieces found in a grid' : kinds.has('hull') ? 'its convex hull' : 'convex pieces found in a grid';
			const one = near.size === 1;
			notes.push(`${listed(near)} touched by ${one ? 'a shape that is not its solid\'s' : 'shapes that are not their solids\''} own: a moving solid of too many faces to be cut into convex pieces by them touches by ${shape}, which ${kinds.size === 1 && kinds.has('convex pieces') ? 'hold' : 'holds'} some of the space its solid leaves open, so what stood close to it may have touched it where the solid would not.`);
		}
		if (typical.size > 0) {
			notes.push(`${listed(typical)} touched with no "friction" given: ${typical.size === 1 ? 'its surface' : 'each surface'} took a typical ${BASEHALF_WORLD_FRICTION}.`);
		}
		if (unresisted.size > 0) {
			notes.push(`Nothing resists the rolling of ${listed(unresisted)}: a ball or a cylinder is resisted where it and what it touches both give "elastic".`);
		}
		return notes;
	};

	const sample = () => {
		for (const name of reported) {
			const joint = joints.get(name)!;
			if (joint.samples.length < SAMPLES_MOST) {
				joint.samples.push(value(joint.value));
			}
		}
		for (const entry of free) {
			if (entry.samples.length < SAMPLES_MOST) {
				const place = physics.placeOf(entry.name);
				entry.samples.push([...place.centre.map(millimetres), ...place.turn.map(millimetres)]);
			}
		}
	};

	// At the start every sense is worked out from the world as the file has it, before anything runs, and so is a trail, and what the
	// request gives (D210).
	for (const entry of senses) {
		update(entry, 0, true);
	}
	if (givenDrivers.length > 0) {
		const lookup = lookupNow();
		for (const { driver } of givenDrivers) {
			driver.step(0, lookup);
		}
	}
	for (const entry of trails) {
		if (entry.trail.while.is === 'condition') {
			updateTrail(entry);
		} else {
			entry.at = trailPoint(entry);
		}
	}
	sample();

	/** A servo's dead band, in radians of its shaft, from its part's figures (D214). */
	const servoBands = new Map<IActuator, number>();
	const servoBandOf = (actuator: IActuator): number => {
		let band = servoBands.get(actuator);
		if (band === undefined) {
			const model = given[actuator.board].circuit.parts.find(part => part.name === actuator.part)?.model;
			band = model?.is === 'servo' ? baseHalfBoardServoBand(model) * Math.PI / 180 : 0;
			servoBands.set(actuator, band);
		}
		return band;
	};

	/** An actuator's torque and motor for the next step of the physics, from what its board did in the millisecond before (docs/specs/world-physics.md, "Actuators"). */
	const drive = (actuator: IActuator) => {
		const runner = boards[actuator.board].runner;
		actuator.angleBefore = physics.shaft(actuator.index).angle;
		if (actuator.is === 'motor') {
			// Its winding's mean current in the millisecond, times its constant; its friction holds its shaft up to what its no-load current does,
			// Coulomb's law with its joint's own friction, which the solver holds (D209).
			const amps = runner.charge(actuator.part) / dt;
			const torque = actuator.torqueConstant * amps;
			physics.torque(actuator.index, torque);
			physics.shaftFriction(actuator.index, actuator.friction);
			actuator.torque = torque;
			actuator.speedBefore = physics.shaft(actuator.index).speed;
			return amps;
		}
		if (actuator.is === 'stepper') {
			const shaft = physics.shaft(actuator.index);
			if (!runner.holds(actuator.part)) {
				// Its coils carry nothing: its magnets pull its rotor toward the nearest of their places of rest, a full step apart, by its
				// detent torque times the sine of how far it is from it in the period of a full step (D253).
				physics.motor(actuator.index, undefined);
				physics.detent(actuator.index, { torque: actuator.detent, steps: actuator.fullSteps });
				actuator.held = false;
				actuator.toldBefore = actuator.told;
				return 0;
			}
			physics.detent(actuator.index, undefined);
			if (!actuator.held) {
				// Its coils hold it again where its driver's phase is: at the place of the phase nearest its rotor, four full steps apart,
				// to which its rotor goes. Its steps count on from there; none of them are lost.
				const cycle = 4 * 2 * Math.PI / actuator.fullSteps;
				const by = cycle * Math.round((shaft.angle - actuator.told) / cycle);
				actuator.told += by;
				actuator.toldBefore += by;
				actuator.toldHigh = actuator.toldLow = actuator.told;
				actuator.held = true;
			}
			// Its coils' current (D238): what its driver holds in them, or less where its supply cannot push that through their
			// resistance, their inductance, and what its turning makes. Its magnets pull its rotor toward where it is told by that
			// current's torque, as a spring of that torque times its teeth, up to that torque; its driver's control of its current
			// damps it critically, for its rotor and what its joint moves. So its torque falls with its speed as its supply lets it.
			const figures = actuator.stepper!;
			const [vm, gnd] = actuator.supply!;
			const plus = runner.volts(vm), minus = runner.volts(gnd);
			const most = figures.torqueConstant * baseHalfBoardStepperCurrent(figures, shaft.speed, plus !== undefined && minus !== undefined ? plus - minus : undefined);
			const stiffness = most * actuator.fullSteps / 4;
			// The place its steps were at as the step started and the speed they went at in it: the solver's spring holds the place
			// that moves at that speed through the step (D224), so the rotor that follows the steps is neither ahead of them nor behind.
			const speed = (actuator.told - actuator.toldBefore) / dt;
			const held = actuator.toldBefore;
			actuator.toldBefore = actuator.told;
			// Its coils pull its rotor by their torque times the sine of how far it is from where it is told in the turn of its phase,
			// 4 full steps to a turn (D238). Within a full step of it that pull is the spring and its damping; farther, where the
			// pull falls as its rotor slips, it is that sine, and they no longer hold its rotor to its steps' speed: a rotor that
			// slips is pulled forward and back by turns, and its load stops it.
			const phase = (held - shaft.angle) * actuator.fullSteps / 4;
			const slipping = Math.abs(phase) > Math.PI / 2;
			const pull = slipping ? most * Math.abs(Math.sin(phase)) : most;
			const damping = slipping ? 0 : 2 * Math.sqrt(stiffness * physics.shaftInertia(actuator.index));
			physics.motor(actuator.index, { position: held, speed, stiffness, damping, most: pull });
			// What its coils give its rotor as the step begins, by which its driver draws from its supply.
			actuator.coilMost = most;
			actuator.coilTorque = Math.max(-pull, Math.min(pull, stiffness * (held - shaft.angle) + damping * (speed - shaft.speed)));
			return 0;
		}
		// A servo's own loop drives its motor (D214, D236): not within its dead band of where it is told, and beyond it in proportion to
		// how far beyond, with all of its supply from 5 degrees beyond. Its motor is a DC motor through its gears: its torque is its
		// winding's current, its drive's share of its supply less what its turning makes, over its winding; so within its band its bridge
		// holds its winding's ends together and it brakes by its speed. Its gears' friction holds its shaft throughout.
		const servo = actuator.servo!;
		physics.shaftFriction(actuator.index, servo.friction);
		const told = runner.told(actuator.part);
		if (told === undefined) {
			physics.motor(actuator.index, undefined);
			actuator.drive = 0;
			actuator.servoPower = 0;
			return 0;
		}
		const shaft = physics.shaft(actuator.index);
		const target = (told - actuator.travel / 2) * Math.PI / 180;
		const drive = baseHalfBoardServoDrive((target - shaft.angle) * 180 / Math.PI, servoBandOf(actuator) * 180 / Math.PI);
		// Its supply's voltage where the currents are worked out, and its figures' voltage where they are not.
		const [vcc, gnd] = actuator.supply!;
		const plus = runner.volts(vcc), minus = runner.volts(gnd);
		const volts = plus !== undefined && minus !== undefined ? Math.max(0, plus - minus) : servo.volts;
		const damping = servo.torqueConstant * servo.perRadian / servo.ohms;
		physics.motor(actuator.index, { position: 0, speed: drive * volts / servo.perRadian, stiffness: 0, damping, most: 2 * servo.torqueConstant * volts / servo.ohms });
		actuator.drive = drive;
		actuator.servoPower = 2 * servo.torqueConstant * volts * volts / (servo.ohms * servo.perRadian);
		return 0;
	};

	/**
	 * What a motor's gearbox passes to its load in the step (D195): its
	 * torque, less what accelerated its own rotor and what its friction took.
	 * At a start with nothing on its shaft that is little, though its current
	 * gives its stall torque.
	 */
	const gearboxTorque = (actuator: IActuator, speed: number): number => {
		const rotor = actuator.rotor * (speed - actuator.speedBefore) / dt;
		const passed = actuator.torque - rotor;
		if (Math.abs(speed) > 1e-9) {
			return passed - Math.sign(speed) * actuator.friction;
		}
		return Math.sign(passed) * Math.max(0, Math.abs(passed) - actuator.friction);
	};
	/** What an actuator does after a step of the physics: its motion for its board, and whether it stalls or loses steps. */
	const followActuator = (actuator: IActuator, amps: number, at: number): IBaseHalfBoardActuatorMotion => {
		const shaft = physics.shaft(actuator.index);
		const runner = boards[actuator.board].runner;
		if (actuator.is === 'motor' && actuator.rated !== undefined && !actuator.ratedSaid) {
			// Held over 10 ms, as what a gearbox bears: one step's push of a contact is no load it bears.
			actuator.passed.push(gearboxTorque(actuator, shaft.speed));
			if (actuator.passed.length > GEARBOX_STEPS) {
				actuator.passed.shift();
			}
			const passed = actuator.passed.reduce((sum, each) => sum + each, 0) / actuator.passed.length;
			if (actuator.passed.length === GEARBOX_STEPS && Math.abs(passed) > actuator.rated) {
				actuator.ratedSaid = true;
				const from = at - GEARBOX_STEPS * dt;
				find('over rating', actuator.name, from, `${actuator.name} passes its load ${Number(Math.abs(passed).toPrecision(3))} N·m through its gearbox over 10 ms from ${seconds(from)} s, more than the ${actuator.rated} N·m it takes ("rated"): a gearbox above its rating wears or breaks. What only speeds up the motor's own rotor is not passed. A load within it, or a motor that stalls below it, keeps it whole.`);
			}
		}
		let driven = false;
		/** The way it pushes its shaft. */
		let pushWay = 0;
		if (actuator.is === 'motor') {
			// Driven by more than its friction by a tenth of its stall torque: a wave's first pulses that only just pass its friction,
			// as a ramp's, leave it standing while they gather it, and that is no stall.
			driven = Math.abs(actuator.torqueConstant * amps) > actuator.friction + DRIVEN * actuator.stallTorque;
			pushWay = Math.sign(amps);
		} else if (actuator.is === 'servo') {
			const told = runner.told(actuator.part);
			const off = told === undefined ? 0 : (told - actuator.travel / 2) * Math.PI / 180 - shaft.angle;
			// Driven where it stands beyond its dead band by half the angle over which its push grows to its stall torque (D214).
			driven = told !== undefined && Math.abs(off) > servoBandOf(actuator) + BASEHALF_BOARD_SERVO_BAND * Math.PI / 180 / 2;
			pushWay = Math.sign(off);
		} else if (runner.holds(actuator.part)) {
			// A stepper whose told place runs more than two full steps from its rotor falls to the next place its magnets hold, four full steps away.
			const full = 2 * Math.PI / actuator.fullSteps;
			let lost = 0;
			const lostWay = Math.sign(actuator.told - shaft.angle);
			while (actuator.told - shaft.angle > 2 * full) {
				actuator.told -= 4 * full;
				actuator.toldBefore -= 4 * full;
				lost += 4;
			}
			while (shaft.angle - actuator.told > 2 * full) {
				actuator.told += 4 * full;
				actuator.toldBefore += 4 * full;
				lost += 4;
			}
			if (lost > 0) {
				runner.lose(actuator.part, lost);
				if (!actuator.said) {
					actuator.said = true;
					find('lost steps', actuator.name, at, `${actuator.name} loses steps from ${seconds(at)} s: ${heldBy(actuator, lostWay)} holds its rotor more than its torque at its speed pulls, so it falls behind where it is told by four full steps at a time, and from then on where it stands and where the firmware counts it differ. A load its torque holds at that speed, a slower speed, or a stepper of more torque keeps its steps.`);
				}
			}
		}
		// Driven one way, with its shaft within a tenth of a degree of where it stood, for 0.2 s: a stall, driven and held (D195).
		if (actuator.is !== 'stepper' && driven) {
			if (actuator.standingSince === undefined || pushWay !== actuator.standingWay || Math.abs(shaft.angle - actuator.standingAngle) > STALL_TURN) {
				actuator.standingSince = at - dt;
				actuator.standingAngle = shaft.angle;
				actuator.standingWay = pushWay;
			}
		} else {
			actuator.standingSince = undefined;
		}
		const held = actuator.standingSince !== undefined && at - actuator.standingSince >= STALL - 1e-9;
		if (held && !actuator.said) {
			actuator.said = true;
			const draws = actuator.is === 'motor' ? `, drawing ${Number(Math.abs(amps).toPrecision(3))} A` : '';
			find('stalled', actuator.name, actuator.standingSince!, `${actuator.name} is driven and held from ${seconds(actuator.standingSince!)} s: ${heldBy(actuator, pushWay)} holds it, and its shaft turned less than a tenth of a degree in ${STALL} s${draws}. ${actuator.is === 'servo' ? 'A servo held so strains and heats; a command its load lets it reach keeps it from straining.' : 'A stalled motor heats and strains what it drives; a switch the firmware reads stops it before, or a lighter load lets it turn.'}`);
		}
		const turns = shaft.angle / (2 * Math.PI);
		return {
			turns, speed: shaft.speed / (2 * Math.PI), held, ...held ? { since: actuator.standingSince } : {},
			...actuator.is === 'servo' ? { drive: actuator.drive } : {}, ...actuator.is === 'stepper' ? { torque: runner.holds(actuator.part) ? actuator.coilTorque : 0 } : {}
		};
	};
	/** What holds an actuator's joint, in words, as it pushes it one way: an end it pushes into, a body its joint's bodies touch, or its load. */
	const heldBy = (actuator: IActuator, way: number): string => {
		const end = physics.endOf(actuator.index);
		const drive = physicsActuators[actuator.index].drives[0];
		const range = drive ? world.ranges?.get(drive.joint) : undefined;
		// The joint's way for the shaft's: the drive's `per` may turn it round.
		const pushes = way * Math.sign(drive?.per ?? 1);
		if (end !== undefined && range && ((end === range[1] && pushes > 0) || (end === range[0] && pushes < 0))) {
			return `the end of the joint "${drive!.joint}" at ${value(end)}`;
		}
		const touching = physics.touchingOf(actuator.index);
		if (touching.length > 0) {
			const [own, other] = touching[0];
			return `${other}, which ${own} meets,`;
		}
		return 'its load';
	};

	/**
	 * Whether the run left physics in the step that ends at `at` (D209): a
	 * figure of the bodies that is no number, or more kinetic energy in what
	 * moves than could have come into it. What came in is the most that every
	 * actuator, every placed body, every belt of a given speed, and every hand
	 * could have done (a DC motor its torque through what its shaft turned, a
	 * servo or a stepper its most torque at its fastest, the rest as the
	 * physics counts it), and what the bodies' heights and the springs gave up
	 * since the start. The bound is that twice over, and each moving body
	 * lifted by a millimetre: the engine's own errors are a share of the energy
	 * that moves (a cylinder that rolls down a slope of half a degree gathers
	 * 60% more than its fall gave it, by its contact's force behind its axis),
	 * and a run that left physics passes the bound many times within
	 * milliseconds of the step it began in. The run stops there, and the
	 * finding says when and which bodies hold the energy: what follows is no
	 * machine's.
	 */
	const leftPhysics = (at: number): boolean => {
		for (const actuator of actuators) {
			const turned = physics.shaft(actuator.index).angle - actuator.angleBefore;
			const runner = boards[actuator.board].runner;
			workIn += actuator.is === 'motor' ? Math.max(0, actuator.torque * turned)
				: actuator.is === 'servo' ? actuator.servoPower * dt
					: runner.holds(actuator.part) ? actuator.coilMost * Math.abs(turned) : 0;
		}
		const { kinetic, potential } = physics.energy();
		const given = energyAtStart.kinetic + workIn + physics.workDoneFromOutside + Math.max(0, energyAtStart.potential - potential);
		if (Number.isFinite(kinetic) && Number.isFinite(potential) && kinetic <= 2 * given + energyFloor) {
			return false;
		}
		const holders = physics.kineticEnergies().filter(each => !Number.isFinite(each.energy) || each.energy > 0).slice(0, 3);
		const holding = holders.map(each => `${each.object} ${Number.isFinite(each.energy) ? `${Number(each.energy.toPrecision(3))} J, its centre at ${Number(each.speed.toPrecision(3))} mm/s${each.joints.length > 0 ? ` (${each.joints.map(joint => `"${joint}"`).join(', ')})` : ''}` : 'with no number for its motion'}`).join('; ');
		const what = Number.isFinite(kinetic) && Number.isFinite(potential) ? `what moves holds ${Number(kinetic.toPrecision(3))} J of motion, where its actuators, what moves it from outside, and what its heights and its springs gave up could have given it ${Number(given.toPrecision(3))} J at the most` : 'a figure of its bodies is no number';
		find('unphysical', holders[0]?.object ?? 'world', at, `The run left physics at ${seconds(at)} s: ${what}. ${holding ? `What holds it: ${holding}. ` : ''}The run stops there; what would follow is no machine's. Where a body is far lighter than what drives it or what it meets, a part of a few grams on the gears of a servo, or where a spring rings faster than the run's millisecond follows, is where to look.`);
		left = at;
		return true;
	};

	/** Each motor's mean current in the last step, by its actuator as `pcb.J2` (D249). */
	const windings = new Map(actuators.filter(actuator => actuator.is === 'motor').map(actuator => [actuator.name, 0]));
	/** A step of the physics at the end of a step of the boards: the actuators drive, the bodies move, and what follows them is taken. */
	const stepPhysics = (at: number) => {
		const amps = actuators.map(drive);
		for (const [index, actuator] of actuators.entries()) {
			if (actuator.is === 'motor') {
				windings.set(actuator.name, amps[index]);
			}
		}
		// A person's hand acts in the step as the actuators do (D210).
		applyHand(at);
		physics.step();
		if (leftPhysics(at)) {
			return;
		}
		const motions = new Map<number, Map<string, IBaseHalfBoardActuatorMotion>>();
		actuators.forEach((actuator, index) => {
			const motion = followActuator(actuator, amps[index], at);
			let ofBoard = motions.get(actuator.board);
			if (!ofBoard) {
				ofBoard = new Map();
				motions.set(actuator.board, ofBoard);
			}
			ofBoard.set(actuator.part, motion);
		});
		for (const [board, ofBoard] of motions) {
			boards[board].runner.move(ofBoard, at);
		}
		for (const joint of joints.values()) {
			// A joint at an end stands there: what the solver gives of its value past it is the give of its limit, some nanometres.
			const now = physics.value(joint.name);
			setJoint(joint, joint.range ? Math.min(joint.range[1], Math.max(joint.range[0], now)) : now, at);
		}
		for (const joint of joints.values()) {
			if (joint.moving && at - joint.moving.at > REST) {
				closeMove(joint);
			}
		}
		followHand(at);
		for (const entry of senses) {
			update(entry, at, false, true);
		}
		// What the request gives is set as the senses are, with the world's parameters as they stand now (D210).
		if (givenDrivers.length > 0) {
			const lookup = lookupNow();
			const index = Math.round(at * STEPS_A_SECOND);
			for (const { driver } of givenDrivers) {
				driver.step(index, lookup);
			}
		}
		for (const entry of trails) {
			updateTrail(entry);
		}
		for (const actuator of actuators) {
			actuator.toldHigh = actuator.toldLow = actuator.told;
		}
		for (const entry of free) {
			const now = physics.placeOf(entry.name).centre;
			entry.travel += distance(entry.last, now);
			entry.last = now;
		}
		// The contacts, with how fast the two met: the speed at which they closed along the line of the contact at its point as the step
		// in which they first touched began. Two that touch in the first step touched from the start, and met at none (D209).
		const touchingNow = new Set<string>();
		/** What each pair pressed with in the step, its shapes' forces along their lines added as vectors, in newtons. */
		const pressed = new Map<IContact, [number, number, number]>();
		for (const touch of physics.touches()) {
			const key = `${touch.a}\n${touch.b}`;
			touchingNow.add(key);
			touched.add(key);
			let contact = contacts.find(each => each.a === touch.a && each.b === touch.b);
			const sum = contact && pressed.get(contact);
			if (sum) {
				sum[0] += touch.force * touch.normal[0];
				sum[1] += touch.force * touch.normal[1];
				sum[2] += touch.force * touch.normal[2];
				continue;
			}
			if (!contact) {
				if (contacts.length >= BASEHALF_BOARD_RUN_LIST_MOST) {
					continue;
				}
				const atStart = at <= dt + 1e-9;
				contact = { a: touch.a, b: touch.b, from: [atStart ? 0 : at], to: [undefined], speed: atStart ? 0 : physics.approachSpeed(touch), force: 0, touching: true, lastAt: at, recent: [] };
				contacts.push(contact);
			} else if (!contact.touching) {
				// A pair that parted less than 10 ms ago touches on in the same span.
				if (at - contact.lastAt < CONTACT_JOIN) {
					contact.to[contact.to.length - 1] = undefined;
				} else if (contact.from.length < BASEHALF_BOARD_RUN_LIST_MOST) {
					contact.from.push(at);
					contact.to.push(undefined);
				}
				contact.touching = true;
			}
			pressed.set(contact, [touch.force * touch.normal[0], touch.force * touch.normal[1], touch.force * touch.normal[2]]);
			contact.lastAt = at;
		}
		// The most each pair pressed with, as the mean of the solver's force over the last 10 ms: a press that holds reads its force,
		// and a blow its impulse over 10 ms, where a millisecond's would be the contact's stiffness's (D209).
		for (const [contact, sum] of pressed) {
			contact.recent.push({ at, force: Math.hypot(...sum) });
			while (contact.recent.length > 0 && contact.recent[0].at <= at - CONTACT_WINDOW + 1e-9) {
				contact.recent.shift();
			}
			contact.force = Math.max(contact.force, contact.recent.reduce((total, each) => total + each.force, 0) * dt / CONTACT_WINDOW);
		}
		for (const contact of contacts) {
			if (contact.touching && !touchingNow.has(`${contact.a}\n${contact.b}`)) {
				contact.touching = false;
				contact.to[contact.to.length - 1] = at;
			}
		}
	};
	/** The end of a step: the physics steps, and the joints are sampled where a sample is due. */
	const stepEnded = (at: number) => {
		stepPhysics(at);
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
		// Each board's report, with what the request gave its parts, said given (D210).
		boards.forEach((board, index) => {
			boardReports[board.object] = withGiven(board.runner.report(), givenDrivers.find(each => each.board === index)?.driver.report.report());
		});
		// The hand lets go at the end of the run, where it still acts (D210).
		for (const joint of [...grips.keys()]) {
			endGrip(joint);
		}
		for (const object of [...pushes.keys()]) {
			endPush(object);
		}
		const handReport = [...[...handReports].sort(([a], [b]) => a - b).map(([, report]) => report), ...pressReports] as unknown as IBaseHalfWorldRunHand[];
		const jointReport: Record<string, IBaseHalfWorldRunJoint> = {};
		for (const name of reported) {
			const joint = joints.get(name)!;
			closeMove(joint);
			const moves = joint.moves.map(move => ({ from: seconds(move.from), to: seconds(move.to), start: value(move.start), end: value(move.end) }));
			jointReport[name] = {
				start: value(joint.start), end: value(joint.value), least: value(joint.least), most: value(joint.most), travel: value(joint.travel),
				moves: joint.moveCount > BASEHALF_BOARD_RUN_LIST_MOST ? joint.moveCount : moves,
				...joint.range ? { ends: joint.ends.map(end => ({ at: seconds(end.at), end: value(end.end), ...end.left !== undefined ? { left: seconds(end.left) } : {} })) } : {},
				samples: joint.samples
			};
		}
		const objectReport: Record<string, IBaseHalfWorldRunObject> = {};
		for (const entry of free) {
			const place = physics.placeOf(entry.name);
			const turned = Math.hypot(...place.turn);
			const parts = physics.partsOf(entry.name);
			objectReport[entry.name] = {
				mass: Number(((physics.massOf(entry.name) ?? 0) * 1000).toPrecision(4)) + 0,
				...parts.length > 0 ? { parts } : {},
				start: entry.start.map(millimetres) as unknown as BaseHalfWorldVec3, end: place.centre.map(millimetres) as unknown as BaseHalfWorldVec3,
				turn: place.turn.map(millimetres) as unknown as BaseHalfWorldVec3,
				travel: millimetres(entry.travel), turned: Math.round(turned * 1000) / 1000 + 0, samples: entry.samples
			};
		}
		const senseReport: Record<string, IBaseHalfWorldRunSense> = {};
		for (const entry of senses) {
			const name = entry.name;
			const is = entry.sense.is;
			if (is === 'closed' || is === 'touch') {
				senseReport[name] = { is, closed: entry.closed.map(([from, to]) => [seconds(from), seconds(to ?? ran)] as const), times: entry.times };
			} else if (is === 'cycles') {
				senseReport[name] = { is, end: value(entry.last as number), edges: entry.edges, ...entry.lost > 0 ? { lost: entry.lost } : {} };
			} else if (entry.chip !== undefined && is !== 'wiper') {
				// What the world gave a sensor chip at the start and at the end, of each of its axes (D207).
				senseReport[name] = { is, chip: entry.chip, start: (entry.firstValues ?? []).map(value), end: (entry.values ?? []).map(value) };
			} else {
				const now = entry.last as number;
				senseReport[name] = { is, start: value(entry.start ?? now), end: value(now), least: value(Math.min(entry.least, now)), most: value(Math.max(entry.most, now)) };
			}
		}
		const trailReport: Record<string, IBaseHalfWorldRunTrail> = {};
		for (const entry of trails) {
			if (entry.feed !== undefined) {
				endFeed(entry);
			}
			trailReport[entry.name] = {
				...entry.trail.name !== undefined ? { object: entry.trail.object } : {},
				...entry.trail.on ? { on: entry.trail.on.object } : {},
				...entry.path.report()
			};
		}
		const contactReport: IBaseHalfWorldRunContact[] = contacts.map(contact => ({
			a: contact.a, b: contact.b, from: contact.from.map(seconds), to: contact.to.map(to => seconds(to ?? ran)),
			speed: Math.round(contact.speed * 10) / 10 + 0, force: Number(contact.force.toPrecision(3)) + 0
		}));
		const notes = [...physics.notes.map((note: IBaseHalfWorldPhysicsNote) => note.message), ...standIns(), ...handNotes];
		const ok = findings.length === 0 && Object.values(boardReports).every(board => board.ok);
		return {
			ok, ran, every,
			joints: jointReport,
			...free.length > 0 ? { objects: objectReport } : {},
			...contactReport.length > 0 ? { contacts: contactReport } : {},
			...senses.length > 0 ? { senses: senseReport } : {},
			...trails.length > 0 ? { trails: trailReport } : {},
			...handReport.length > 0 ? { hand: handReport } : {},
			boards: boardReports,
			findings: [...findings],
			...notes.length > 0 ? { notes } : {},
			notModelled: trails.length > 0 ? `${BASEHALF_WORLD_RUN_NOT_MODELLED} ${BASEHALF_WORLD_RUN_NOT_MODELLED_TRAILS}` : BASEHALF_WORLD_RUN_NOT_MODELLED
		};
	};

	/** A trail's path so far, with the stretch being made as it stands, by its name. */
	const trailNow = (name: string): IBaseHalfWorldRunTrailNow | undefined => {
		const entry = trails.find(each => each.name === name);
		const making = entry?.trail.while.is === 'condition' ? entry.path.open
			: !!entry && entry.path.open && !entry.held && (entry.lastWay === undefined || entry.pendingWay <= 2 * entry.lastWay + WAY_NEAR);
		return entry && entry.path.now(making);
	};

	let disposed = false;
	return {
		boards,
		joints: reported,
		moving: physics.moving,
		byHand: world.objects.map(object => object.name).filter(name => physics.roles.get(name) === 'free' || physics.roles.get(name) === 'jointed'),
		loose: free.map(entry => entry.name),
		place: object => free.some(entry => entry.name === object) ? physics.placeOf(object) : undefined,
		winding: part => windings.get(part),
		touching: (a, b) => physics.touches().some(touch => (touch.a === a && touch.b === b) || (touch.a === b && touch.b === a)),
		get time() {
			return time;
		},
		advance(to: number): void {
			if (reportedRun || disposed || !(to > time)) {
				return;
			}
			// A run that left physics stops where it left it (D209).
			while (time < to && left === undefined) {
				// The step the run is in, on the grid of milliseconds from the start: the boards run in its order to its end, and then the physics.
				// A time within a nanosecond of a step's end is its end, which the arithmetic of a caller's times may fall short of.
				const index = Math.floor(time * STEPS_A_SECOND + 1e-6);
				const stepEnds = (index + 1) / STEPS_A_SECOND;
				const until = to >= stepEnds - 1e-9 ? stepEnds : to;
				for (const board of boards) {
					board.runner.advance(until);
				}
				time = until;
				if (until === stepEnds) {
					stepEnded(stepEnds);
				}
			}
		},
		values: () => new Map([...joints].map(([name, joint]) => [name, joint.value])),
		poses: () => {
			const poses = new Float64Array(physics.moving.length * 12);
			physics.moving.forEach((name, index) => poses.set(physics.move(name), index * 12));
			return poses;
		},
		press: (target, finger) => {
			// A control whose key moves on its joint is pressed by a finger, which moves the key along its travel until the mechanism
			// closes the switch (D210): nothing changes at the moment of the press itself.
			const pressing = fingerOf(target);
			if (pressing && !reportedRun) {
				const now = valueOf(pressing.joint);
				const range = world.ranges!.get(pressing.joint)!;
				const far = Math.abs(now - range[0]) >= Math.abs(now - range[1]) ? range[0] : range[1];
				const report: HandReport = { press: pressing.object, joint: pressing.joint, at: 0, start: 0, to: 0, end: 0, until: 0 };
				if (pressReports.length < BASEHALF_BOARD_RUN_LIST_MOST) {
					pressReports.push(report);
				}
				fingerPresses.set(pressing.object, { at: time, report });
				beginGrip(pressing.joint, far, finger?.in ?? 0, finger?.most, report, undefined);
				return false;
			}
			const found = targetOf(target);
			if (!found) {
				return false;
			}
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
			// A finger lets go of its key, which its spring takes back; it answers whether the key's switch closed while it pressed (D210).
			const pressing = fingerOf(target);
			if (pressing) {
				const press = fingerPresses.get(pressing.object);
				fingerPresses.delete(pressing.object);
				if (!press) {
					return false;
				}
				if (grips.get(pressing.joint)?.report === press.report) {
					endGrip(pressing.joint);
				}
				const closes = senses.find(entry => (entry.sense.is === 'closed' || entry.sense.is === 'touch') && partText(entry.sense.part) === pressing.part);
				if (!closes) {
					return false;
				}
				const during = closes.closed.filter(([from, to]) => from <= time + 1e-9 && (to === undefined || to >= press.at - 1e-9));
				// A switch closed at rest changed where its contact opened while the finger held its key (D214).
				return closes.closedAtRest ? !during.some(([from, to]) => from <= press.at + 1e-9 && (to === undefined || to >= time - 1e-9)) : during.length > 0;
			}
			const found = targetOf(target);
			return found && !latching.has(`${given[found.board].object}.${found.part}`) ? boards[found.board].runner.release(found.part) : false;
		},
		pullForce: () => {
			const mean = pullSteps > 0 ? pullGiven / pullSteps : undefined;
			pullGiven = pullSteps = 0;
			return mean;
		},
		pull: pull => {
			if (!pull || reportedRun) {
				pulled = undefined;
				return false;
			}
			const role = physics.roles.get(pull.object);
			if ((role !== 'free' && role !== 'jointed') || ![...pull.point, ...pull.to].every(Number.isFinite)) {
				pulled = undefined;
				return false;
			}
			if (pulled?.object !== pull.object) {
				// The hand that takes a body is the one that held its joint at the value a person set: it holds the body now (D217).
				const joint = physics.jointOfObject(pull.object);
				if (joint !== undefined) {
					physics.letGo(joint);
				}
			}
			pulled = { object: pull.object, point: [pull.point[0], pull.point[1], pull.point[2]], to: [pull.to[0], pull.to[1], pull.to[2]] };
			return true;
		},
		hand: index => beginHand(index),
		endHand: index => endHand(index),
		fingered: target => fingerOf(target) !== undefined,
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
			let set = false;
			let atOnce = false;
			for (const [name, to] of values) {
				const joint = joints.get(name);
				if (!Number.isFinite(to) || reportedRun || !joint || !physics.hold(name, to)) {
					continue;
				}
				if (physics.moves(name)) {
					// A hand moves a body to where it is set over the next steps, as a hand does (docs/specs/world-physics.md, "Joints").
					const within = joint.range ? Math.min(joint.range[1], Math.max(joint.range[0], to)) : to;
					set = Math.abs(within - joint.value) > MOVES || set;
				} else if (setJoint(joint, physics.value(name), time, time)) {
					// A joint that moves no body is where it is set at once, and what senses it follows.
					set = atOnce = true;
				}
			}
			if (atOnce) {
				for (const entry of senses) {
					update(entry, time);
				}
			}
			return set;
		},
		get senses() {
			// A sensor chip holds what the world gives it now, by its part and its quantity (D210), a chip of three axes each of them by its
			// axis, as `pcb.U2.acceleration.x` (D207).
			return new Map(senses.flatMap((entry): [string, boolean | number][] => entry.chip === undefined ? [[entry.name, entry.last as boolean | number]]
				: entry.chipAxes === 3 ? (['x', 'y', 'z'] as const).map((axis, index): [string, number] => [`${entry.name}.${axis}`, entry.values?.[index] ?? 0])
					: [[entry.name, entry.values?.[0] ?? 0]]));
		},
		get findings() {
			return [...findings];
		},
		trails: trails.map(entry => entry.name),
		trailGrown: (name, from, most) => trails.find(each => each.name === name)?.path.grown(from, most),
		trail: trailNow,
		trailPlaced: name => {
			const polylines = trailNow(name)?.polylines;
			const on = trails.find(each => each.name === name)?.trail.on;
			if (!polylines || !on) {
				return polylines;
			}
			// A trail made on an object is in that object's own coordinates, which its turn now takes into the world's.
			const turn = physics.turnOfObject(on.object);
			return polylines.map(polyline => polyline.map(point => [0, 1, 2].map(row => turn[row * 4] * point[0] + turn[row * 4 + 1] * point[1] + turn[row * 4 + 2] * point[2] + turn[row * 4 + 3]) as unknown as BaseHalfWorldVec3));
		},
		report: () => reportedRun ??= report(),
		dispose: () => {
			if (!disposed) {
				disposed = true;
				physics.dispose();
			}
		}
	};
}

/** What a batch run of a world is asked: for how long, the presses of its controls, and what is sent to its boards, texts at a time and lines a line at a time (D190). */
export interface IBaseHalfWorldRunRequest {
	readonly for: number;
	/** Each press, and for a control a finger presses along its joint, the seconds the finger takes and its most (D210). */
	readonly presses: readonly { readonly part: string; readonly at: number; readonly for: number; readonly in?: number; readonly most?: number }[];
	readonly serial?: readonly ((IBaseHalfBoardSend | IBaseHalfBoardLinesSend) & { readonly board: string })[];
	/** What the machine is expected to do, as the request's `expect` gives it, read (D249). */
	readonly expect?: readonly IBaseHalfWorldExpectation[];
}

/**
 * Runs a world for a time of its own, with the presses and the text of the
 * request, and reports what it did: the batch the command runs, as
 * `runBaseHalfBoard` is a board's.
 */
/**
 * Moments of a run at which where its objects stand is taken, as a picture of
 * the world then is drawn from (docs/specs/world-running.md, "The command for
 * agents", D195): at each of `at`, `take` is given the moment, the objects
 * that move, how each moved from where the world is drawn, as twelve numbers
 * each by rows in millimetres in the order of `moving`, and the joints'
 * values. A moment of the end of the run is taken at the end; one beyond it
 * is not taken.
 */
export interface IBaseHalfWorldRunMoments {
	readonly at: readonly number[];
	/**
	 * `shown` gives what a display of a board shows then, by its board's object and its part, as `pcb.U5` (D207); `placed`
	 * each trail's polylines as far as it was made, by its name, in the world's millimetres (D214).
	 */
	take(at: number, moving: readonly string[], poses: Float64Array, values: ReadonlyMap<string, number>, shown: (part: string) => IBaseHalfBoardDisplayNow | undefined, placed: (trail: string) => readonly (readonly BaseHalfWorldVec3[])[] | undefined): void;
}

export function runBaseHalfWorld(world: IBaseHalfWorld, boards: readonly IBaseHalfWorldRunBoard[], makeChip: BaseHalfBoardChipMaker, physics: IBaseHalfWorldRunPhysics, request: IBaseHalfWorldRunRequest, options: IBaseHalfWorldRunOptions = {}, moments?: IBaseHalfWorldRunMoments): IBaseHalfWorldRunReport {
	if (!(request.for > 0) || request.for > BASEHALF_BOARD_RUN_LONGEST) {
		throw new BaseHalfWorldRunError(`A world runs for more than 0 and at most ${BASEHALF_BOARD_RUN_LONGEST} seconds of its own time.`);
	}
	// Samples as far apart as the request asks; without `every`, 201 at most (D195).
	const runner = startBaseHalfWorldRun(world, boards, makeChip, physics, { ...options, every: baseHalfBoardRunEvery(request.for, options.every) });
	// What a display of a board shows now, by its board's object and its part (D207).
	const shownOf = (part: string) => {
		const dot = part.indexOf('.');
		return runner.boards.find(each => each.object === part.slice(0, dot))?.runner.display(part.slice(dot + 1));
	};
	try {
		// What the machine is expected to do is looked at as the run goes, each quantity at each millisecond of its time, after what the
		// request does at that moment; its names are held against the world and its boards before the run (D249).
		const expecting = request.expect && request.expect.length > 0 ? startBaseHalfWorldExpect(request.expect, runner, boards, world.objects.map(object => object.name)) : undefined;
		if (expecting?.problem !== undefined) {
			throw new BaseHalfWorldRunError(expecting.problem);
		}
		const judge = expecting?.judge;
		/** Advances the run to a time, looking at what is expected at each step before it on the way. */
		const advance = (to: number) => {
			for (let step = judge?.next(); judge && step !== undefined && step / STEPS_A_SECOND < to - 1e-9; step = judge.next()) {
				runner.advance(step / STEPS_A_SECOND);
				judge.look(step);
			}
			runner.advance(to);
		};
		const presses: { part: string; at: number; changed: boolean; held?: boolean }[] = [];
		/** The presses a finger makes along a control's joint that it still holds, by what was pressed, with their place in `presses` (D210). */
		const fingered = new Map<string, number>();
		// The moments a control changes or text is sent, in order: at one moment a press is let go before one is pressed, and text is sent last;
		// where the objects stand is taken after them (D195).
		// An action of the hand begins at its moment and ends after its "for", where it gives one (D210).
		const changes: { readonly at: number; readonly part?: string; readonly down?: boolean; readonly board?: string; readonly text?: string; readonly lines?: IBaseHalfBoardLinesSend; readonly pin?: string; readonly take?: boolean; readonly finger?: { readonly in?: number; readonly most?: number }; readonly hand?: number; readonly ends?: boolean }[] = [
			...request.presses.flatMap(press => [{ at: press.at, part: press.part, down: true, finger: { ...press.in !== undefined ? { in: press.in } : {}, ...press.most !== undefined ? { most: press.most } : {} } }, { at: press.at + press.for, part: press.part, down: false }]),
			...(options.hand ?? []).flatMap(action => [{ at: action.at, hand: action.index }, ...action.for !== undefined ? [{ at: action.at + action.for, hand: action.index, ends: true }] : []]),
			...(request.serial ?? []).map(send => hasKey(send, { lines: true }) ? { at: send.at, board: send.board, lines: send, pin: send.pin } : { at: send.at, board: send.board, text: send.text, pin: send.pin }),
			...(moments?.at ?? []).map(at => ({ at, take: true }))
		].filter(moment => moment.at < request.for);
		// At one moment: a press is let go and a hand lets go first, then a press and a hand's action, then text, then what is taken.
		const order = (moment: typeof changes[number]) => moment.take ? 3 : moment.text !== undefined || moment.lines ? 2 : moment.hand !== undefined ? (moment.ends ? 0 : 1) : Number(moment.down);
		changes.sort((a, b) => a.at - b.at || order(a) - order(b));
		for (const moment of changes) {
			advance(moment.at);
			if (moment.take) {
				moments!.take(moment.at, runner.moving, runner.poses(), runner.values(), shownOf, name => runner.trailPlaced(name));
			} else if (moment.hand !== undefined) {
				if (moment.ends) {
					runner.endHand(moment.hand);
				} else {
					runner.hand(moment.hand);
				}
			} else if (moment.lines) {
				runner.stream(moment.board!, moment.lines, moment.pin);
			} else if (moment.text !== undefined) {
				runner.send(moment.board!, moment.text, moment.pin);
			} else if (moment.down) {
				const control = world.controls?.find(each => each.object === moment.part);
				const part = control ? partText(control.part) : moment.part!;
				const changed = runner.press(moment.part!, moment.finger);
				const latches = (world.controls ?? []).some(each => each.latch && partText(each.part) === part);
				presses.push({ part, at: moment.at, changed, ...latches ? { held: runner.latched.has(part) } : {} });
				if (runner.fingered(moment.part!)) {
					fingered.set(moment.part!, presses.length - 1);
				}
			} else {
				// A finger's press changed something where its key's switch closed while it held it (D210).
				const closed = runner.release(moment.part!);
				const place = fingered.get(moment.part!);
				if (place !== undefined) {
					presses[place].changed = closed;
					fingered.delete(moment.part!);
				}
			}
		}
		advance(request.for);
		// What is expected at the end of the run is looked at as the run ends, before a finger lets go.
		for (let step = judge?.next(); judge && step !== undefined && step / STEPS_A_SECOND <= request.for + 1e-9; step = judge.next()) {
			judge.look(step);
		}
		// A finger that still holds its key at the end changed something where its switch closed while it held it.
		for (const [part, place] of fingered) {
			presses[place].changed = runner.release(part);
		}
		for (const at of moments?.at ?? []) {
			if (at === request.for) {
				moments!.take(at, runner.moving, runner.poses(), runner.values(), shownOf, name => runner.trailPlaced(name));
			}
		}
		const { ok, ran, boards: boardReports, findings, notes, notModelled, ...report } = runner.report();
		// What was expected is said after how long the run ran, by the findings of the world and of each board, a board's at its place
		// with its object before it (D249).
		const expected = judge?.results([
			...findings,
			...Object.entries(boardReports).flatMap(([object, board]) => board.findings.map((finding): IBaseHalfWorldExpectFinding => ({ kind: finding.kind, where: `${object}.${finding.where}`, at: finding.at, message: finding.message })))
		], ran);
		// The presses are said after the senses, before what each board did.
		return { ok, ran, ...expected ? { expected } : {}, ...report, ...presses.length > 0 ? { presses } : {}, boards: boardReports, findings, ...notes ? { notes } : {}, notModelled };
	} finally {
		runner.dispose();
	}
}
