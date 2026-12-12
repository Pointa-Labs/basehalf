/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { baseHalfWorldConvexPieces } from './basehalfWorldConvexPieces.js';
import { baseHalfWorldExpressionNames } from './basehalfWorldExpressions.js';
import { BaseHalfWorldVec3, BaseHalfWorldWritten, IBaseHalfWorld, IBaseHalfWorldObject, IBaseHalfWorldWrittenPlacement, isBaseHalfWorldMaker } from './basehalfWorldFormat.js';
import { baseHalfWorldGearPieces, baseHalfWorldGearPassing } from './basehalfWorldGears.js';
import { BASEHALF_WORLD_HAND_GIVE_HINGE, BASEHALF_WORLD_HAND_GIVE_SLIDE } from './basehalfWorldHand.js';
import { IBaseHalfWorldMassProperties, IBaseHalfWorldWeighedSolid, baseHalfWorldMassOfShape, baseHalfWorldMassOfTriangles, baseHalfWorldMassScaled, baseHalfWorldMassesTogether, baseHalfWorldPrincipalInertia } from './basehalfWorldMassProperties.js';
import { BaseHalfPhysicsQuat, BaseHalfPhysicsShape, BaseHalfPhysicsVec3, IBaseHalfPhysicsContact, IBaseHalfPhysicsMotor, IBaseHalfPhysicsWorld, IBaseHalfPhysicsWorldOptions, IBaseHalfWorldPhysicsEngine } from './basehalfWorldPhysicsEngine.js';
import { baseHalfWorldValueAt, baseHalfWorldWrittenPlaceMatrix } from './basehalfWorldTrails.js';

/**
 * The physics of a running world (docs/specs/world-physics.md): its model,
 * built once from the world as read and each object's triangles where it
 * stands at the start (its bodies, their shapes and masses, the hinges and
 * slides its joints are, each actuator's transmission, and its belts), and
 * the state that steps. It knows no board: the run of a world gives each
 * actuator's torque and motor before each step and takes the joints, the
 * bodies, and what touches after it. Every body starts unturned at the
 * origin of the solver's world, so that its pose is how it moved from where
 * the world is drawn. Lengths are millimetres here and metres in the solver.
 */

/** The pull of gravity unless the world gives one, in millimetres per second squared: `z` is up. */
export const BASEHALF_WORLD_GRAVITY: BaseHalfWorldVec3 = [0, 0, -9810];
/**
 * A thread that locks itself holds its nut with as much as is needed (D252):
 * a friction of the joint above any force a run's bodies ask of it, in N.
 */
const THREAD_LOCKED = 1e9;
/** A thread slides, and takes its surfaces' coefficient while they slide, where its joint moved faster than this in the last step, metres a second (D252). */
const THREAD_SLIDING = 1e-6;

/** A surface's friction and bounce unless its object gives them. */
export const BASEHALF_WORLD_FRICTION = 0.5;
export const BASEHALF_WORLD_BOUNCE = 0;
/** What a cubic centimetre of a moving body weighs where its object says nothing: water's, in grams. */
export const BASEHALF_WORLD_WATER = 1;
/** The time of a step of the physics, in seconds: the run's millisecond. */
export const BASEHALF_WORLD_PHYSICS_STEP = 0.001;
/** The substeps of the solver in a step. */
/** The substeps of a step of the solver. */
export const BASEHALF_WORLD_PHYSICS_SUBSTEPS = 4;
const SUBSTEPS = BASEHALF_WORLD_PHYSICS_SUBSTEPS;
/** How stiff a contact between two moving bodies is, in hertz: a stack of ten boxes stands at 300, and sinks and falls at Rapier's 30. */
const CONTACT_HERTZ = 300;
/**
 * How far apart two shapes are foreseen to touch, in metres: at Rapier's 2 cm
 * a box dropped flat lands thrown sideways by millimetres, and so it does at
 * 2 mm once each pair's contacts are worked out at every step (D195); at
 * half a millimetre it lands where it fell, within some hundredths.
 */
const PREDICTION = 0.0005;
/**
 * The bounds of the length unit, in metres (D195): the size of the smallest
 * moving part of the world, as the cube root of its solid's volume, within
 * them; a metre, Rapier's own, for a world in which nothing moves.
 */
export const BASEHALF_WORLD_LENGTH_UNIT_LEAST = 0.005;
export const BASEHALF_WORLD_LENGTH_UNIT_MOST = 1;
/** A belt's top is the face whose outward normal is within this angle of the belt's own +z, as its cosine: a body that touches it elsewhere, its side, is not carried (D195). */
const BELT_TOP = Math.cos(Math.PI / 4);
/** Two bodies that lie deeper than this in each other at the start share space, in metres (docs/specs/world-physics.md, "Surfaces"). */
const OVERLAP = 5e-5;
/** A moving body whose solid fills less of its convex hull than this touches by its convex pieces. */
const CONVEX_SHARE = 0.8;
/** The most triangles of a moving body that are cut into convex pieces; one of more touches by its hull. */
const PIECES_MOST = 20_000;
/** A solid that fills this share of its convex hull is convex: the rest is the rounding of its corners' numbers. */
const CONVEX_WHOLE = 1 - 1e-6;
/** The most triangles of a moving body that is cut by its own faces, and the most pieces it is cut into (D228). */
const EXACT_TRIANGLES_MOST = 4000;
const EXACT_PIECES_MOST = 64;
/** The mass of a body that holds a joint's place and no object of its own, in kilograms, beside its actuator's rotor. */
const LINK_LEAST = 1e-3;
/** Millimetres in a metre. */
const MM = 0.001;
/** A rotor whose joints move no body is a slide of the solver of so many radians a metre: its speed stays far below the solver's bound of 400 m/s. */
const ROTOR_RADIANS_A_METRE = 10;
/** A hand holds a joint by a spring of this frequency, critically damped, in hertz. */
const HAND_HERTZ = 20;
/** The most force (N) or torque (N·m) a hand holds a joint with. */
const HAND_MOST = 1e6;
/** A joint stands at an end within this share of its range. */
const AT_END = 1e-6;
/**
 * The substeps an island in which teeth meet takes for each tooth that
 * passes (D198): so many for each tooth at the island's fastest tooth rate,
 * from the world's four to `TEETH_SUBSTEPS_MOST`. Measured on a pair of 20
 * and 40 teeth of module 5 at 600 rpm at 20, 100, and 300 a tooth: more were
 * no steadier and took up to 42% longer.
 */
export const BASEHALF_WORLD_TOOTH_SUBSTEPS = 20;
/** The most substeps an island of teeth takes. */
const TEETH_SUBSTEPS_MOST = 64;
/**
 * A spring rings faster than the run's step follows where its angular
 * frequency on the mass it moves is more than this many radians in a step
 * (D197): some 150 Hz; above 2, some 300 Hz, its swing grows.
 */
const SPRING_RINGS_MOST = 1;

/**
 * The solver's figures for a world of a gravity, in millimetres per second
 * squared, and of a length unit, in metres: those every run takes, which a
 * test of the solver's laws takes too (D197).
 */
export function baseHalfWorldSolverOptions(gravity: BaseHalfWorldVec3, lengthUnit: number): IBaseHalfPhysicsWorldOptions {
	return { gravity: scaled(gravity, MM), step: BASEHALF_WORLD_PHYSICS_STEP, substeps: SUBSTEPS, contacts: CONTACT_HERTZ, prediction: PREDICTION, lengthUnit };
}

export interface IBaseHalfWorldPhysicsMesh {
	/** The corners of the triangles, in the world's millimetres, where the object stands at the start. */
	readonly positions: Float32Array;
	readonly triangles: Uint32Array;
	/** Its density in grams a cubic centimetre as its build has it, its part file's where the world gives none. */
	readonly density?: number;
	/**
	 * The solid itself (docs/specs/world-physics.md, "Mass", D220, D224): its volume and its centre as the kernel
	 * measures them, and its inertia about that centre. A body weighs by it; without it, by the triangles, whose flats
	 * cut a curved solid short.
	 */
	readonly solid?: IBaseHalfWorldWeighedSolid;
}

/** An actuator, as the physics knows it: its drives, each a joint and its travel for a turn of the shaft, in the order of the file, and its rotor's inertia at its shaft in kg·m^2. */
export interface IBaseHalfWorldPhysicsActuator {
	readonly name: string;
	readonly drives: readonly { readonly joint: string; readonly per: number }[];
	readonly rotor: number;
}

export interface IBaseHalfWorldPhysicsSetup {
	readonly world: IBaseHalfWorld;
	readonly meshes: ReadonlyMap<string, IBaseHalfWorldPhysicsMesh>;
	readonly actuators: readonly IBaseHalfWorldPhysicsActuator[];
	readonly engine: IBaseHalfWorldPhysicsEngine;
	/**
	 * The pairs of objects whose solids share space at the start, as `check`
	 * finds them, each by its two names, where they are known (D195): what the
	 * run's notes hold the shapes of its solver to.
	 */
	readonly shared?: readonly (readonly [string, string])[];
	/**
	 * What the objects that are the bodies of parts of boards weigh, in grams,
	 * by their names, each with whether it is the typical mass of its part's
	 * kind (D196): the part's own mass, or the typical one, said in a note.
	 */
	readonly masses?: ReadonlyMap<string, { readonly grams: number; readonly typical?: string }>;
	/** The parameters a person's hand moves or holds, which are joints of the run as a drive's are, without ends where they have no range (D210). */
	readonly handJoints?: readonly string[];
}

/** What an object is in the run (docs/specs/world-physics.md, "What each object is"): `none` for one that touches nothing, and for one that has no solid. */
export type BaseHalfWorldPhysicsRole = 'fixed' | 'jointed' | 'free' | 'placed' | 'none';

/** A turn and a move as twelve numbers by rows, each row of the turn followed by the move along its axis, in millimetres: a point `p` goes to `R p + t`. */
export type BaseHalfWorldPhysicsMatrix = readonly number[];

/** Two objects that touch after a step: the force they press each other with, in newtons; the line from `a` toward `b`; the middle of their points, in millimetres; and how deep they lie in each other, in millimetres. */
export interface IBaseHalfWorldPhysicsTouch {
	readonly a: string;
	readonly b: string;
	readonly force: number;
	readonly normal: BaseHalfWorldVec3;
	readonly point: BaseHalfWorldVec3;
	readonly depth: number;
}

/** What the model of the run made of an object that is no finding (docs/specs/world-physics.md, "What the report says"). */
export interface IBaseHalfWorldPhysicsNote {
	readonly object: string;
	readonly message: string;
}

/** A motor of an actuator in the units of its shaft (radians, rad/s, N·m/rad, N·m·s/rad, N·m), or nothing for a shaft that turns free. */
export type BaseHalfWorldShaftMotor = IBaseHalfPhysicsMotor;

// --- turns and moves

const IDENTITY: BaseHalfWorldPhysicsMatrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];

/** `second` after `first`. */
function then(first: BaseHalfWorldPhysicsMatrix, second: BaseHalfWorldPhysicsMatrix): number[] {
	const result: number[] = [];
	for (let row = 0; row < 3; row++) {
		for (let column = 0; column < 4; column++) {
			let value = column === 3 ? second[row * 4 + 3] : 0;
			for (let k = 0; k < 3; k++) {
				value += second[row * 4 + k] * first[k * 4 + column];
			}
			result.push(value);
		}
	}
	return result;
}

function inverse(matrix: BaseHalfWorldPhysicsMatrix): number[] {
	const result: number[] = [];
	for (let row = 0; row < 3; row++) {
		const t = -(matrix[row] * matrix[3] + matrix[4 + row] * matrix[7] + matrix[8 + row] * matrix[11]);
		result.push(matrix[row], matrix[4 + row], matrix[8 + row], t);
	}
	return result;
}

function apply(matrix: BaseHalfWorldPhysicsMatrix, point: BaseHalfWorldVec3): [number, number, number] {
	return [0, 1, 2].map(row => matrix[row * 4] * point[0] + matrix[row * 4 + 1] * point[1] + matrix[row * 4 + 2] * point[2] + matrix[row * 4 + 3]) as [number, number, number];
}

function turnBy(matrix: BaseHalfWorldPhysicsMatrix, direction: BaseHalfWorldVec3): [number, number, number] {
	return [0, 1, 2].map(row => matrix[row * 4] * direction[0] + matrix[row * 4 + 1] * direction[1] + matrix[row * 4 + 2] * direction[2]) as [number, number, number];
}

/** The quaternion (x, y, z, w) of a matrix's turn. */
function quaternionOfMatrix(m: BaseHalfWorldPhysicsMatrix): BaseHalfPhysicsQuat {
	const r = (row: number, column: number) => m[row * 4 + column];
	const trace = r(0, 0) + r(1, 1) + r(2, 2);
	let x: number, y: number, z: number, w: number;
	if (trace > 0) {
		const s = Math.sqrt(trace + 1) * 2;
		w = s / 4; x = (r(2, 1) - r(1, 2)) / s; y = (r(0, 2) - r(2, 0)) / s; z = (r(1, 0) - r(0, 1)) / s;
	} else if (r(0, 0) > r(1, 1) && r(0, 0) > r(2, 2)) {
		const s = Math.sqrt(1 + r(0, 0) - r(1, 1) - r(2, 2)) * 2;
		w = (r(2, 1) - r(1, 2)) / s; x = s / 4; y = (r(0, 1) + r(1, 0)) / s; z = (r(0, 2) + r(2, 0)) / s;
	} else if (r(1, 1) > r(2, 2)) {
		const s = Math.sqrt(1 + r(1, 1) - r(0, 0) - r(2, 2)) * 2;
		w = (r(0, 2) - r(2, 0)) / s; x = (r(0, 1) + r(1, 0)) / s; y = s / 4; z = (r(1, 2) + r(2, 1)) / s;
	} else {
		const s = Math.sqrt(1 + r(2, 2) - r(0, 0) - r(1, 1)) * 2;
		w = (r(1, 0) - r(0, 1)) / s; x = (r(0, 2) + r(2, 0)) / s; y = (r(1, 2) + r(2, 1)) / s; z = s / 4;
	}
	const size = Math.hypot(x, y, z, w);
	return [x / size, y / size, z / size, w / size];
}

/** The matrix of a pose of the solver: its turn, and its move in millimetres. */
function matrixOfPose(at: BaseHalfPhysicsVec3, q: BaseHalfPhysicsQuat): number[] {
	const [x, y, z, w] = q;
	return [
		1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), at[0] / MM,
		2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), at[1] / MM,
		2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y), at[2] / MM
	];
}

function poseOfMatrix(matrix: BaseHalfWorldPhysicsMatrix): { readonly at: BaseHalfPhysicsVec3; readonly turn: BaseHalfPhysicsQuat } {
	return { at: [matrix[3] * MM, matrix[7] * MM, matrix[11] * MM], turn: quaternionOfMatrix(matrix) };
}

/**
 * The axes of a symmetric matrix of three by three, by rows, and what it
 * gives along each: its eigenvalues and eigenvectors, by Jacobi's turns, each
 * of which takes one pair of entries beside the diagonal to nothing.
 */
function symmetricAxes(matrix: readonly number[]): { readonly values: [number, number, number]; readonly vectors: [number, number, number][] } {
	const a = [...matrix];
	const v = [1, 0, 0, 0, 1, 0, 0, 0, 1];
	for (let sweep = 0; sweep < 32; sweep++) {
		const beside = Math.abs(a[1]) + Math.abs(a[2]) + Math.abs(a[5]);
		if (!(beside > 1e-300) || beside < 1e-15 * (Math.abs(a[0]) + Math.abs(a[4]) + Math.abs(a[8]))) {
			break;
		}
		for (const [p, q] of [[0, 1], [0, 2], [1, 2]]) {
			const off = a[p * 3 + q];
			if (off === 0) {
				continue;
			}
			const theta = (a[q * 3 + q] - a[p * 3 + p]) / (2 * off);
			const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
			const c = 1 / Math.sqrt(t * t + 1), sine = t * c;
			for (let k = 0; k < 3; k++) {
				const kp = a[k * 3 + p], kq = a[k * 3 + q];
				a[k * 3 + p] = c * kp - sine * kq;
				a[k * 3 + q] = sine * kp + c * kq;
			}
			for (let k = 0; k < 3; k++) {
				const pk = a[p * 3 + k], qk = a[q * 3 + k];
				a[p * 3 + k] = c * pk - sine * qk;
				a[q * 3 + k] = sine * pk + c * qk;
			}
			for (let k = 0; k < 3; k++) {
				const kp = v[k * 3 + p], kq = v[k * 3 + q];
				v[k * 3 + p] = c * kp - sine * kq;
				v[k * 3 + q] = sine * kp + c * kq;
			}
		}
	}
	return { values: [a[0], a[4], a[8]], vectors: [[v[0], v[3], v[6]], [v[1], v[4], v[7]], [v[2], v[5], v[8]]] };
}

function cross(a: BaseHalfWorldVec3, b: BaseHalfWorldVec3): [number, number, number] {
	return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function dot(a: BaseHalfWorldVec3, b: BaseHalfWorldVec3): number {
	return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function scaled(a: BaseHalfWorldVec3, by: number): [number, number, number] {
	return [a[0] * by, a[1] * by, a[2] * by];
}

function minus(a: BaseHalfWorldVec3, b: BaseHalfWorldVec3): [number, number, number] {
	return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function unit(a: BaseHalfWorldVec3): [number, number, number] {
	const size = Math.hypot(a[0], a[1], a[2]);
	return size > 0 ? [a[0] / size, a[1] / size, a[2] / size] : [0, 0, 0];
}

/** How a move of the world turns and moves its points: about a line or along a direction; nothing for one that is both, as a screw. */
type Screw =
	| { readonly kind: 'hinge'; readonly axis: BaseHalfWorldVec3; readonly point: BaseHalfWorldVec3; readonly angle: number }
	| { readonly kind: 'slide'; readonly axis: BaseHalfWorldVec3; readonly length: number }
	| { readonly kind: 'still' };

function screwOf(move: BaseHalfWorldPhysicsMatrix): Screw | undefined {
	const q = quaternionOfMatrix(move);
	const t: BaseHalfWorldVec3 = [move[3], move[7], move[11]];
	const angle = 2 * Math.atan2(Math.hypot(q[0], q[1], q[2]), q[3]);
	if (Math.abs(angle) < 1e-10) {
		const size = Math.hypot(t[0], t[1], t[2]);
		return size < 1e-9 ? { kind: 'still' } : { kind: 'slide', axis: unit(t), length: size };
	}
	const axis = unit([q[0], q[1], q[2]]);
	// A turn about a line moves no point along it: a move along it too is a screw, which is no hinge.
	if (Math.abs(dot(t, axis)) > 1e-7 * Math.max(1, Math.hypot(t[0], t[1], t[2]))) {
		return undefined;
	}
	// The point of the line nearest the origin: (t + cot(theta/2) (n × t)) / 2.
	const cot = Math.cos(angle / 2) / Math.sin(angle / 2);
	const nt = cross(axis, t);
	return { kind: 'hinge', axis, point: [(t[0] + cot * nt[0]) / 2, (t[1] + cot * nt[1]) / 2, (t[2] + cot * nt[2]) / 2], angle };
}

/** Whether two moves of the world are the same, to a millionth of a millimetre and of a radian at the reach of 1 m. */
function sameMove(a: BaseHalfWorldPhysicsMatrix, b: BaseHalfWorldPhysicsMatrix): boolean {
	return a.every((value, index) => Math.abs(value - b[index]) <= (index % 4 === 3 ? 1e-6 : 1e-9));
}

/** The turn of a body about an axis of the world between two of its quaternions, from -pi to pi. */
function angleBetween(from: BaseHalfPhysicsQuat, to: BaseHalfPhysicsQuat, axis: BaseHalfWorldVec3): number {
	// to · from^-1, the turn of the world from one to the other.
	const [ax, ay, az, aw] = [-from[0], -from[1], -from[2], from[3]];
	const [bx, by, bz, bw] = to;
	const x = bw * ax + bx * aw + by * az - bz * ay;
	const y = bw * ay - bx * az + by * aw + bz * ax;
	const z = bw * az + bx * ay - by * ax + bz * aw;
	const w = bw * aw - bx * ax - by * ay - bz * az;
	let angle = 2 * Math.atan2(x * axis[0] + y * axis[1] + z * axis[2], w);
	if (angle > Math.PI) {
		angle -= 2 * Math.PI;
	} else if (angle < -Math.PI) {
		angle += 2 * Math.PI;
	}
	return angle;
}

// --- the model

/** A joint as the solver holds it: a hinge, a slide, or the rotor of an actuator whose joints move no body. */
interface IDof {
	readonly name: string;
	readonly kind: 'hinge' | 'slide' | 'rotor';
	/** The joint of the solver. */
	readonly joint: number;
	/** The body it moves, and the one it hangs from (nothing for the ground). */
	readonly body: number;
	readonly from: number | undefined;
	/** Its axis in the world at the start, of length 1; a hinge's line goes through `point`, in millimetres. */
	readonly axis: BaseHalfWorldVec3;
	readonly point: BaseHalfWorldVec3;
	/** The solver's coordinate for a unit of the joint: radians of a hinge, metres of a slide, and of a rotor its slide's metres. */
	readonly rate: number;
	/** Its coordinate in the solver since the start, a hinge's taken past a turn, and its speed over the last step. */
	coordinate: number;
	speed: number;
	/** The turn of the hinge as the bodies stood after the last step, from which the next is taken. */
	lastAngle: number;
	/** The actuator that drives it, by its place; nothing for a joint no actuator drives. */
	readonly actuator: number | undefined;
	/** Its own friction, N·m of a hinge or N of a slide (D209), and the value a hand holds it at. */
	readonly friction: number;
	held: number | undefined;
	/**
	 * Its armature (D209): its actuator's rotor as the joint sees it through
	 * the transmission, kg·m^2 of a hinge, kg of a slide, where the solver holds
	 * it with the joint; 0 for a joint no actuator drives, and for one whose
	 * body holds its rotor.
	 */
	readonly armature: number;
	/** The friction the solver holds it with now: its own, its actuator's (D209), and its thread's (D252). */
	holding: number;
	/** Its actuator's own friction as the joint sees it, N of a slide or N·m of a hinge (D209): a DC motor's, or a stepper's detent. */
	ofActuator?: number;
	/** The friction of its lead screw's thread as the joint sees it, in N, for the step (D252). */
	ofThread?: number;
	/** Its actuator's rotor as the joint sees it, wherever the solver holds it: kg·m^2 of a hinge, kg of a slide (D209). */
	readonly rotor: number;
	/**
	 * A person's grip of it (D210): the solver's motor toward its path, in the
	 * solver's coordinate (a hinge's within half a turn), within its most. Its
	 * friction is the solver's row beside it (D209), which the grip pulls
	 * against.
	 */
	grip?: { readonly position: number; readonly speed: number; readonly stiffness: number; readonly damping: number; readonly most: number };
}

/**
 * The thread of a lead screw (D252; docs/specs/world-physics.md, "A screw's
 * thread"): the slide of an actuator's shaft, whose nut slides on its
 * screw's flanks as the screw turns.
 */
interface IThreadRun {
	readonly shaft: IShaft;
	/** Its lead angle, whose tangent is its lead over the circle of its pitch diameter, in radians. */
	readonly lead: number;
	/** Its flank's half angle in the plane normal to the thread's ridge, in radians: tan of it is tan of the flank's times cos of the lead angle. */
	readonly flank: number;
	/** The coefficients of its screw's and nut's surfaces on each other: at rest, and while they slide. */
	readonly friction: number;
	readonly sliding: number;
	/** The joint's speed where the step before the last left it, and the steps it has taken, for its change of speed. */
	speed: number;
	steps: number;
	/** What pushed the joint from outside by the measure of the step before, N. */
	outside: number;
	/** The force the actuator was given along the joint in the last step, N. */
	given: number;
	/** The flank its nut presses: 1 where the screw pushes the nut along the joint's axis, -1 against it. */
	pressed: number;
}

/** A joint that follows an actuator's shaft without a body of its own in the solver: the second of the actuator's joints, or a belt's travel. */
interface IFollower {
	readonly name: string;
	readonly actuator: number;
	/** The joint's travel for a turn of the shaft. */
	readonly per: number;
}

/** A body of the solver and the objects it holds, each with where it stood at the start. */
interface IBody {
	readonly id: number;
	readonly role: BaseHalfWorldPhysicsRole;
	readonly objects: readonly string[];
	/** Of a placed body: the placements that put it, of its first object, with its start, to be worked out at the joints' values. */
	readonly placed?: { readonly placement: IBaseHalfWorldWrittenPlacement; readonly start: BaseHalfWorldPhysicsMatrix };
	/** Its mass, in kilograms, and its centre at the start, in millimetres. */
	readonly mass: number;
	readonly centre: BaseHalfWorldVec3;
	/** Its principal moments of inertia, kg·m^2, and their axes as the body stood at the start. */
	readonly moments: BaseHalfWorldVec3;
	readonly axes: BaseHalfPhysicsQuat;
	/** The shapes of the solver it has. */
	readonly shapes: readonly number[];
	/** The share of its mass that gravity pulls: less than all where its mass holds the rotor of a slide (D209). */
	readonly gravity: number;
}

/** An actuator as the solver turns it: its shaft is a joint of a body, or a rotor of its own. */
interface IShaft {
	readonly actuator: IBaseHalfWorldPhysicsActuator;
	/** The joint its shaft turns: its first drive's joint that moves a body, or a rotor of its own. */
	readonly dof: IDof;
	/** The solver's coordinate of its joint for a radian of its shaft. */
	readonly ratio: number;
	/** The shaft's turns of its joint at the start, for its angle. */
	readonly drives: readonly { readonly joint: string; readonly per: number }[];
	/** What is to be given in the next step: a torque, and a motor. */
	torque: number;
	motor: BaseHalfWorldShaftMotor | undefined;
	/** A stepper's magnets while its coils carry nothing, from the next step on (D253): its detent torque and its full steps a turn. */
	detent?: { readonly torque: number; readonly steps: number };
	/** The motor row its magnets are in the next step, while they hold it (D253). */
	magnets?: BaseHalfWorldShaftMotor;
	/**
	 * While its rotor passes its magnets' places (D253): its energy of motion
	 * and in them, J w^2 / 2 - (detent / steps) cos(steps x), J; and its energy
	 * of motion, its angle, and the magnets' torque as the last step began.
	 */
	passing?: { energy: number; motion: number; angle: number; torque: number };
}

/**
 * The mean speed over a full step, in radians a second, of a rotor of inertia
 * `inertia` that passes its magnets' places with energy `energy` of motion and
 * in them, more than their `barrier`, detent / steps (D253): a full step takes
 * it sqrt(J / 2) 4 K(m) / (steps sqrt(E + B)), m = 2 B / (E + B), K the
 * complete elliptic integral of the first kind, by the arithmetic-geometric mean.
 */
export function baseHalfWorldPassingSpeed(inertia: number, energy: number, barrier: number): number {
	const m = 2 * barrier / (energy + barrier);
	let a = 1, b = Math.sqrt(Math.max(0, 1 - m));
	for (let i = 0; i < 30 && Math.abs(a - b) > 1e-15 * a; i++) {
		[a, b] = [(a + b) / 2, Math.sqrt(a * b)];
	}
	const k = Math.PI / (2 * a);
	return Math.PI * Math.sqrt(2 * (energy + barrier) / inertia) / (2 * k);
}

/** The friction of a surface: its coefficient at rest, and while it slides (D197). */
interface ISurfaceFriction {
	readonly friction: number;
	readonly sliding: number;
}

/** A belt: its shapes, whose top moves in the solver (D205), its joint, and the direction its top runs in, in the world. */
interface IBelt {
	readonly object: string;
	readonly joint: string;
	readonly along: BaseHalfWorldVec3;
	/** The outward normal of its top, its own +z, in the world. */
	readonly up: BaseHalfWorldVec3;
	readonly shapes: ReadonlySet<number>;
	/**
	 * Where its joint is its actuator's own shaft: the body of the solver its
	 * shapes are on, its top (D205), which slides along its travel as its
	 * motor's rotor seen at its surface while its shapes stand.
	 */
	readonly top?: number;
}

/**
 * The friction of an object's surface (docs/specs/world-physics.md,
 * "Surfaces", D197): its own, or a typical surface's (D227: the engine holds
 * no table of materials); at rest and while it slides, the second the first
 * where nothing gives it apart.
 */
function surfaceFrictionOf(object: IBaseHalfWorldObject | undefined): ISurfaceFriction {
	if (object?.friction !== undefined) {
		return { friction: object.friction, sliding: object.sliding ?? object.friction };
	}
	return { friction: BASEHALF_WORLD_FRICTION, sliding: BASEHALF_WORLD_FRICTION };
}

/**
 * How an object's material gives under a load (docs/specs/world-physics.md,
 * "Rolling resistance", D225): its own figures, its modulus in pascals, or
 * none (D227).
 */
function surfaceElasticOf(object: IBaseHalfWorldObject | undefined): { readonly modulus: number; readonly poisson: number; readonly loss: number } | undefined {
	const elastic = object?.elastic;
	return elastic ? { modulus: elastic.modulus * 1e9, poisson: elastic.poisson, loss: elastic.loss } : undefined;
}

/**
 * The shape of an object that is one ball, box, or cylinder, where it stands
 * at the start, in metres: the solid of a single step that adds, with no
 * copies; nothing for any other object, which touches by its triangles.
 */
function primitiveOf(object: IBaseHalfWorldObject, start: BaseHalfWorldPhysicsMatrix): BaseHalfPhysicsShape | undefined {
	const step = object.steps.length === 1 && !object.source && !object.board && !object.fastener && !object.gear ? object.steps[0] : undefined;
	if (!step || !isBaseHalfWorldMaker(step) || step.mode !== 'add' || step.copies.length > 0) {
		return undefined;
	}
	const turn = quaternionOfMatrix(start);
	const world = (point: BaseHalfWorldVec3) => scaled(apply(start, point), MM);
	if (step.do === 'sphere') {
		return { kind: 'ball', middle: world(step.center), radius: step.radius * MM };
	}
	if (step.do === 'box') {
		const middle: BaseHalfWorldVec3 = [(step.from[0] + step.to[0]) / 2, (step.from[1] + step.to[1]) / 2, (step.from[2] + step.to[2]) / 2];
		const half: BaseHalfWorldVec3 = [Math.abs(step.to[0] - step.from[0]) / 2 * MM, Math.abs(step.to[1] - step.from[1]) / 2 * MM, Math.abs(step.to[2] - step.from[2]) / 2 * MM];
		return { kind: 'box', middle: world(middle), half, turn };
	}
	if (step.do === 'cylinder') {
		const axis = minus(step.to, step.from);
		const length = Math.hypot(axis[0], axis[1], axis[2]);
		if (!(length > 0)) {
			return undefined;
		}
		// The solver's cylinder is along its own y: turned onto the axis, and then as the object is.
		const n = unit(axis);
		const y: BaseHalfWorldVec3 = [0, 1, 0];
		const c = dot(y, n), k = cross(y, n);
		const size = Math.hypot(k[0], k[1], k[2]);
		const own: BaseHalfPhysicsQuat = size < 1e-12 ? (c > 0 ? [0, 0, 0, 1] : [1, 0, 0, 0]) : (() => {
			const angle = Math.atan2(size, c), s = Math.sin(angle / 2);
			return [k[0] / size * s, k[1] / size * s, k[2] / size * s, Math.cos(angle / 2)] as const;
		})();
		const middle: BaseHalfWorldVec3 = [(step.from[0] + step.to[0]) / 2, (step.from[1] + step.to[1]) / 2, (step.from[2] + step.to[2]) / 2];
		return { kind: 'cylinder', middle: world(middle), half: length / 2 * MM, radius: step.radius * MM, turn: multiplyQuaternions(turn, own) };
	}
	return undefined;
}

/** `a · b`: the turn b, then a. */
function multiplyQuaternions(a: BaseHalfPhysicsQuat, b: BaseHalfPhysicsQuat): BaseHalfPhysicsQuat {
	const [ax, ay, az, aw] = a, [bx, by, bz, bw] = b;
	return [aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz];
}

/**
 * The value of each joint of the world, a joint without ends among them: the
 * parameters with a range or a friction (D209), those that a drive or a belt
 * names, and those a hand moves (D210).
 */
function jointsOf(world: IBaseHalfWorld, handJoints: readonly string[] = []): string[] {
	const named = new Set<string>([...world.ranges?.keys() ?? [], ...world.frictions?.keys() ?? [], ...(world.drives ?? []).map(drive => drive.joint), ...world.objects.flatMap(object => object.surface ? [object.surface.joint] : []), ...handJoints]);
	return [...world.parameters.keys()].filter(name => named.has(name) && !world.sharedParameters?.has(name));
}

/** The joints each parameter worked out from them is worked out from. */
function derivedFrom(world: IBaseHalfWorld, joints: ReadonlySet<string>): Map<string, Set<string>> {
	const of = new Map<string, Set<string>>();
	for (const [name, text] of world.expressions ?? []) {
		if (joints.has(name)) {
			continue;
		}
		const set = new Set<string>();
		for (const used of baseHalfWorldExpressionNames(text)) {
			if (joints.has(used)) {
				set.add(used);
			}
			of.get(used)?.forEach(joint => set.add(joint));
		}
		if (set.size > 0) {
			of.set(name, set);
		}
	}
	return of;
}

/** The placement of an object as its file writes it, its numbers as they are where it writes none. */
function writtenOf(object: IBaseHalfWorldObject): IBaseHalfWorldWrittenPlacement {
	return object.placement ?? { at: object.at, rotate: object.rotate, turns: object.turns.map(turn => ({ at: turn.at, axis: turn.axis, angle: turn.angle })) };
}

/** The joints a placement names, directly or through a parameter worked out from them, in the order of the file. */
function jointsOfPlacement(placement: IBaseHalfWorldWrittenPlacement, order: readonly string[], derived: ReadonlyMap<string, ReadonlySet<string>>): string[] {
	const texts = [...placement.at, ...placement.rotate, ...placement.turns.flatMap(turn => [...turn.at, ...turn.axis, turn.angle])].filter((written): written is string => typeof written === 'string');
	const names = new Set<string>();
	for (const text of texts) {
		for (const used of baseHalfWorldExpressionNames(text)) {
			if (order.includes(used)) {
				names.add(used);
			}
			derived.get(used)?.forEach(joint => names.add(joint));
		}
	}
	return order.filter(name => names.has(name));
}

/**
 * The physics of a running world: built once, and stepped. Bodies, shapes,
 * and joints are made in the order of the file, so that the same world
 * makes the same solver's world.
 */
export class BaseHalfWorldPhysics {

	/** What each object is in the run, by its name. */
	readonly roles = new Map<string, BaseHalfWorldPhysicsRole>();
	readonly notes: IBaseHalfWorldPhysicsNote[] = [];
	/**
	 * The objects that move and touch as a ball or a cylinder, the shapes that
	 * resist rolling where both bodies give their figures (D225); the report
	 * says those that touched where one gave none (D227).
	 */
	readonly round = new Set<string>();
	/** The objects that give no `density` or `mass` and weigh as water, each with its grams: the report says them in one note (D228). */
	readonly asWater = new Map<string, number>();
	/**
	 * The moving objects that touch by a shape near their solid and not their
	 * solid's own (D228): one of too many faces to be cut by them into convex
	 * pieces, which touches by its hull or by pieces found in a grid. The
	 * report says those that touched something.
	 */
	readonly near = new Map<string, 'hull' | 'convex pieces'>();
	/** The pairs of objects that shared space at the start, which do not touch each other in the run. */
	readonly overlaps: (readonly [string, string, number])[] = [];
	/** The joints of the world whose values the run keeps, in the order of the file. */
	readonly joints: readonly string[];
	/** The objects that move in the run, in the order of the file: what a view draws moved. */
	readonly moving: readonly string[];
	/** The size of the machine's moving parts that the solver's tolerances are scaled by, in metres (D195). */
	readonly lengthUnit: number;
	/** Each object fixed to the body of the object it is on, by its name, with that object (D195). */
	readonly attachedTo: ReadonlyMap<string, string>;

	private readonly solver: IBaseHalfPhysicsWorld;
	private readonly world: IBaseHalfWorld;
	/** The shapes of the objects where they stand at the start, by which a hand finds where it holds a body (D210). */
	private readonly meshes: ReadonlyMap<string, IBaseHalfWorldPhysicsMesh>;
	private readonly values = new Map<string, number>();
	private readonly dofs = new Map<string, IDof>();
	private readonly followers = new Map<string, IFollower>();
	/** What each joint that a hand pulled a body of moves, by its name (D217). */
	private readonly shafts: IShaft[] = [];
	/** The threads of the lead screws that drives are (D252). */
	private readonly threads: IThreadRun[] = [];
	private readonly bodies: IBody[] = [];
	private readonly bodyOfObject = new Map<string, IBody>();
	/** The start placement of each object, by its name. */
	private readonly starts = new Map<string, BaseHalfWorldPhysicsMatrix>();
	private readonly objectOfShape: string[] = [];
	private readonly shaftInertias = new Map<number, number>();
	private readonly belts: IBelt[] = [];
	/** What the solver's shape of each moving object that is no ball, box, or cylinder is: its hull, or its convex pieces (D195). */
	private readonly shapeKinds = new Map<string, 'hull' | 'convex pieces'>();
	private readonly placedBodies: IBody[] = [];
	private readonly ghosts: { readonly object: string; readonly placement: IBaseHalfWorldWrittenPlacement; readonly start: BaseHalfWorldPhysicsMatrix }[] = [];
	private readonly gravity: BaseHalfWorldVec3;
	/** The touches after the last step, with the force of each and of its friction, by the pair of shapes. */
	private lastContacts: readonly IBaseHalfPhysicsContact[] = [];
	/** The loads of the belts in the last step on each actuator's shaft, in N·m: the friction the solver gave their tops (D205). */
	private readonly beltLoads = new Map<number, number>();
	/** The torque, or force, each joint's armature was last given by its motor, by the solver's number of the joint (D209). */
	private readonly armatureTorques = new Map<number, number>();
	/** The pose of each body after the last step, by its solver's number. */
	private readonly poses = new Map<number, { readonly at: BaseHalfPhysicsVec3; readonly turn: BaseHalfPhysicsQuat }>();
	/** Each placed body's start-to-now move, by its solver's number, for a view between steps. */
	private readonly placedMoves = new Map<number, BaseHalfWorldPhysicsMatrix>();
	/** The springs of the world as the solver holds them, each by its place in the file (D197). */
	private readonly springIds: { readonly name: string; readonly id: number }[] = [];
	/** Each gear of a moving body (D198): its body, the body it hangs from, its axis (a rack's line) at the start, and how its teeth pass. */
	private readonly gears: { readonly object: string; readonly body: number; readonly from: number | undefined; readonly axis: BaseHalfWorldVec3; readonly passing: ReturnType<typeof baseHalfWorldGearPassing> }[] = [];
	/** The gear of each shape of a gear, by its place in `gears`. */
	private readonly gearOfShape = new Map<number, number>();
	/** The substeps of each body whose teeth meet another's, by its solver's number, where they are more than the world's (D198). */
	private readonly teethSteps = new Map<number, number>();
	/**
	 * Each moving body's motion as the last step began (D209), by its solver's
	 * number: the centre of its mass in millimetres, its speed there in
	 * millimetres a second, and its turn rate in radians a second. Two bodies
	 * that touch for the first time after a step met at these speeds.
	 */
	private motionBefore = new Map<number, { readonly centre: BaseHalfWorldVec3; readonly linear: BaseHalfWorldVec3; readonly angular: BaseHalfWorldVec3 }>();
	/**
	 * The most work that what moves the world from outside it could have done
	 * on it so far, in joules (D209): a placed body on what it touches, a belt
	 * whose surface's speed is given on what lies on it, and a hand that holds
	 * or grips a joint or pushes an object (D210).
	 */
	private outside = 0;
	/** The hand's pushes for the next step (D210): each on a body, at its point at the start, in millimetres, with how strong it is, in newtons. */
	private pushes: { readonly body: number; readonly start: BaseHalfWorldVec3; readonly before: BaseHalfWorldVec3; readonly force: number }[] = [];

	constructor(setup: IBaseHalfWorldPhysicsSetup) {
		const { world, meshes, engine } = setup;
		this.world = world;
		this.meshes = meshes;
		this.gravity = world.gravity ?? BASEHALF_WORLD_GRAVITY;
		const order = jointsOf(world, setup.handJoints);
		this.joints = order;
		for (const name of order) {
			this.values.set(name, world.parameters.get(name)!);
		}
		const jointSet = new Set(order);
		const derived = derivedFrom(world, jointSet);
		const valueAt = (values: ReadonlyMap<string, number>) => baseHalfWorldValueAt(world, values);
		const placementAt = (placement: IBaseHalfWorldWrittenPlacement, values: ReadonlyMap<string, number>) => baseHalfWorldWrittenPlaceMatrix(placement, valueAt(values));
		const startValues = new Map(this.values);

		// Which joint each actuator drives as its shaft, and which follow it (docs/specs/world-physics.md, "Actuators").
		const driveOf = new Map<string, { readonly actuator: number; readonly per: number }>();
		setup.actuators.forEach((actuator, index) => actuator.drives.forEach(drive => driveOf.set(drive.joint, { actuator: index, per: drive.per })));

		// The objects, each with the joints its placement names.
		interface IObjectInfo { readonly object: IBaseHalfWorldObject; readonly placement: IBaseHalfWorldWrittenPlacement; readonly joints: readonly string[]; readonly start: BaseHalfWorldPhysicsMatrix; readonly mass?: IBaseHalfWorldMassProperties; readonly mesh?: IBaseHalfWorldPhysicsMesh }
		const infos: IObjectInfo[] = [];
		for (const object of world.objects) {
			const placement = writtenOf(object);
			const joints = object.placement ? jointsOfPlacement(placement, order, derived) : [];
			const start = placementAt(placement, startValues);
			this.starts.set(object.name, start);
			const mesh = meshes.get(object.name);
			infos.push({ object, placement, joints, start, mesh });
		}

		// An object "on" another, with no joint of its own beyond those of the object it is on, is fixed to that object's body,
		// whether that body stands, moves by its joints, or lies loose (D195): a battery on a chassis that moves free.
		const infoOf = new Map(infos.map(info => [info.object.name, info]));
		const solidOf = (info: IObjectInfo | undefined) => !!info && !!info.mesh && info.object.collides !== false;
		const attachedTo = new Map<string, string>();
		for (const info of infos) {
			const parent = info.object.on !== undefined ? infoOf.get(info.object.on) : undefined;
			if (parent && info.object.moves === undefined && info.joints.every(joint => parent.joints.includes(joint))) {
				attachedTo.set(info.object.name, parent.object.name);
			}
		}
		/** The object whose body an object is part of: itself, or the first of those it is on that is no part of another's. */
		const rootOf = (name: string): string => {
			const seen = new Set<string>();
			let at = name;
			while (attachedTo.has(at) && !seen.has(at)) {
				seen.add(at);
				at = attachedTo.get(at)!;
			}
			return at;
		};
		// A part of a body of nothing that touches, or of one that has no solid, is no part of it: it goes as its placement says.
		for (const name of [...attachedTo.keys()]) {
			if (!solidOf(infoOf.get(rootOf(name)))) {
				attachedTo.delete(name);
			}
		}
		/** The objects of the body of the objects given, in the order of the file: each with those fixed to it. */
		const membersOf = (roots: readonly IObjectInfo[]): IObjectInfo[] => {
			const names = new Set(roots.map(root => root.object.name));
			return infos.filter(info => names.has(rootOf(info.object.name)));
		};
		this.attachedTo = attachedTo;

		// The length unit: the size of the smallest part that moves, as the cube root of its solid's volume (D195).
		let smallest = Infinity;
		for (const info of infos) {
			const root = infoOf.get(rootOf(info.object.name))!;
			const moves = root.object.moves === 'free' || root.object.moves === 'placed' || root.joints.length > 0;
			if (!moves || !solidOf(info)) {
				continue;
			}
			const volume = Math.abs(baseHalfWorldMassOfTriangles(info.mesh!.positions, info.mesh!.triangles).volume);
			if (volume > 0) {
				smallest = Math.min(smallest, Math.cbrt(volume) * MM);
			}
		}
		this.lengthUnit = Number.isFinite(smallest) ? Math.min(BASEHALF_WORLD_LENGTH_UNIT_MOST, Math.max(BASEHALF_WORLD_LENGTH_UNIT_LEAST, smallest)) : BASEHALF_WORLD_LENGTH_UNIT_MOST;
		this.solver = engine.world(baseHalfWorldSolverOptions(this.gravity, this.lengthUnit));

		// Each moving object's motion for each of its joints, at the start: the move of the world when the joint alone moves by a step.
		const stepOf = (joint: string) => {
			const range = world.ranges?.get(joint);
			return range ? (range[1] - range[0]) / 10 : 10;
		};
		const moveFor = (info: IObjectInfo, joint: string, by: number, base: ReadonlyMap<string, number> = startValues) => {
			const values = new Map(base);
			values.set(joint, base.get(joint)! + by);
			return then(inverse(placementAt(info.placement, base)), placementAt(info.placement, values));
		};

		// The belt that each actuator drives the surface of, by the actuator's place: the first of its drives whose joint is a belt's
		// surface, the belt standing as the ground does. Its top is a body of the solver, the actuator's shaft, and its other joints
		// follow it (D205).
		const beltOfActuator = new Map<number, { readonly info: IObjectInfo; readonly drive: IBaseHalfWorldPhysicsActuator['drives'][number] }>();
		setup.actuators.forEach((actuator, index) => {
			for (const drive of actuator.drives) {
				const info = infos.find(each => each.object.surface?.joint === drive.joint && !attachedTo.has(each.object.name) && this.roleByFile(each) === 'fixed');
				if (info) {
					beltOfActuator.set(index, { info, drive });
					return;
				}
			}
		});

		// The joints a body of the solver turns: those that an actuator drives first, and those no actuator drives (docs/specs/world-physics.md, "Joints").
		const isDof = (joint: string) => {
			const drive = driveOf.get(joint);
			if (!drive) {
				return true;
			}
			// An actuator that drives a belt turns the belt's top, and its other joints follow it (D205).
			if (beltOfActuator.has(drive.actuator)) {
				return false;
			}
			const actuator = setup.actuators[drive.actuator];
			// An actuator's joint is the first of its drives whose joint moves a body; the others follow it.
			const first = actuator.drives.find(each => infos.some(info => info.joints.includes(each.joint) && this.movesByJoints(info.object)));
			return first?.joint === joint;
		};

		// The links: objects that the same joints move alike, each by the joint that is its own, from the body it hangs from.
		interface ILink { readonly infos: IObjectInfo[]; readonly joints: readonly string[]; readonly own: string | undefined; readonly screw: Screw | undefined; parent: ILink | 'ground' | string; key: string }
		const links: ILink[] = [];
		const linkOfObject = new Map<string, ILink>();
		const keyOf = (info: IObjectInfo) => JSON.stringify([info.object.on ?? null, info.joints, info.joints.map(joint => moveFor(info, joint, stepOf(joint)).map(value => Math.round(value * 1e6) / 1e6))]);
		for (const info of infos) {
			const role = this.roleByFile(info);
			if (role !== 'jointed' || attachedTo.has(info.object.name)) {
				continue;
			}
			const key = keyOf(info);
			const link = links.find(each => each.key === key);
			if (link) {
				link.infos.push(info);
				linkOfObject.set(info.object.name, link);
				continue;
			}
			const made: ILink = { infos: [info], joints: info.joints, own: undefined, screw: undefined, parent: 'ground', key };
			links.push(made);
			linkOfObject.set(info.object.name, made);
		}
		// Each link's parent and its own joint: the link of its joints but one that moves alike with them, or the object its `on` names.
		const resolved: ILink[] = [];
		const placedInfos: IObjectInfo[] = [];
		for (const link of links) {
			const first = link.infos[0];
			const on = first.object.on;
			let parent: ILink | 'ground' | string = 'ground';
			let own: string | undefined;
			if (on !== undefined) {
				const parentLink = linkOfObject.get(on);
				const parentJoints = parentLink ? parentLink.joints : [];
				const rest = link.joints.filter(joint => !parentJoints.includes(joint));
				parent = parentLink ?? on;
				own = rest.length === 1 ? rest[0] : undefined;
			} else if (link.joints.length === 1) {
				own = link.joints[0];
			} else {
				// The joints but one, and a link of them that moves alike with them.
				for (const joint of [...link.joints].reverse()) {
					const others = link.joints.filter(each => each !== joint);
					const candidate = links.find(each => each !== link && each.infos[0].object.on === undefined && each.joints.length === others.length && others.every(name => each.joints.includes(name))
						&& others.every(name => sameMove(moveFor(each.infos[0], name, stepOf(name)), moveFor(first, name, stepOf(name)))));
					if (candidate) {
						parent = candidate;
						own = joint;
						break;
					}
				}
			}
			const screw = own !== undefined ? screwOf(moveFor(first, own, stepOf(own))) : undefined;
			// A joint moves its link along a line or about it, in proportion to its value: twice its step is twice the move.
			const proportional = own !== undefined && screw !== undefined && screw.kind !== 'still' && (() => {
				const twice = screwOf(moveFor(first, own, 2 * stepOf(own)));
				if (!twice || twice.kind !== screw.kind) {
					return false;
				}
				if (screw.kind === 'slide' && twice.kind === 'slide') {
					return Math.abs(twice.length - 2 * screw.length) <= 1e-6 * Math.max(1, screw.length) && dot(twice.axis, screw.axis) > 1 - 1e-9;
				}
				if (screw.kind === 'hinge' && twice.kind === 'hinge') {
					const along = dot(twice.axis, screw.axis);
					const sameLine = Math.hypot(...cross(minus(twice.point, screw.point), screw.axis)) <= 1e-6;
					return along > 1 - 1e-9 && sameLine && Math.abs(twice.angle - 2 * screw.angle) <= 1e-7 * Math.max(1, Math.abs(screw.angle));
				}
				return false;
			})();
			if (own === undefined || !proportional) {
				for (const info of link.infos) {
					placedInfos.push(info);
					this.notes.push({ object: info.object.name, message: `${info.object.name} is moved where its placement puts it, and nothing pushes it back: ${own === undefined ? `its joints (${link.joints.join(', ')}) are no chain of hinges and slides that the physics finds from the placements; "on" names the object it hangs from` : `its joint "${own}" moves it neither along a line nor about one in proportion to its value`}.` });
				}
				continue;
			}
			(link as { own: string | undefined }).own = own;
			(link as { screw: Screw | undefined }).screw = screw;
			link.parent = parent;
			resolved.push(link);
		}
		// A link whose parent is placed is placed too, as is one whose own joint follows another's actuator, and one whose own
		// joint an earlier link has: one joint is one coordinate of the solver, and what else it moves goes where it puts it.
		let changed = true;
		while (changed) {
			changed = false;
			for (const link of [...resolved]) {
				const parentPlaced = typeof link.parent !== 'string' && !resolved.includes(link.parent);
				const taken = resolved.find(each => each.own === link.own) !== link;
				if (parentPlaced || taken || !isDof(link.own!)) {
					resolved.splice(resolved.indexOf(link), 1);
					placedInfos.push(...link.infos);
					changed = true;
				}
			}
		}

		// The shapes of a body: a fixed one's triangles as they are, a moving one's hull or its convex pieces.
		const shapesOf = (info: IObjectInfo, moving: boolean) => {
			const mesh = info.mesh;
			if (!mesh || info.object.collides === false) {
				return [];
			}
			const vertices = new Float32Array(mesh.positions.length);
			for (let index = 0; index < vertices.length; index++) {
				vertices[index] = mesh.positions[index] * MM;
			}
			// Its surface's friction is its own, or a typical surface's, which the run's notes say of what touched (D227): at rest and sliding
			// (D197), both held by the solver (D205); a belt's as any surface's, its top moving.
			const { friction, sliding } = surfaceFrictionOf(info.object), bounce = info.object.bounce ?? BASEHALF_WORLD_BOUNCE;
			// How its material gives under a load, by which round shapes resist rolling (D225).
			const elastic = surfaceElasticOf(info.object);
			const gear = info.object.gear;
			if (gear && moving) {
				// A gear touches by each tooth, a convex piece of its own, and by its hub or its back (D198): its pieces from z = 0 to its
				// width, where the object stands at the start.
				this.shapeKinds.set(info.object.name, 'convex pieces');
				return baseHalfWorldGearPieces(gear).map(piece => {
					const points = new Float32Array(piece.length * 6);
					piece.forEach(([u, v], index) => {
						points.set(scaled(apply(info.start, [u, v, 0]), MM), index * 6);
						points.set(scaled(apply(info.start, [u, v, gear.width]), MM), index * 6 + 3);
					});
					const shape: BaseHalfPhysicsShape = { kind: 'hull', points };
					return { shape, friction, sliding, bounce, elastic, object: info.object.name };
				});
			}
			let shape: BaseHalfPhysicsShape;
			const primitive = primitiveOf(info.object, info.start);
			if (primitive) {
				// An object of one ball, box, or cylinder touches by it, exactly (docs/specs/world-physics.md, "The shape that touches").
				shape = primitive;
				if (moving && (primitive.kind === 'ball' || primitive.kind === 'cylinder')) {
					this.round.add(info.object.name);
				}
			} else if (!moving) {
				shape = { kind: 'mesh', vertices, triangles: mesh.triangles };
			} else {
				const volume = Math.abs(baseHalfWorldMassOfTriangles(mesh.positions, mesh.triangles).volume) * 1e-9;
				const hull = engine.hullVolume(vertices);
				if (hull > 0 && volume >= CONVEX_WHOLE * hull) {
					// A convex solid is its hull.
					return [{ shape: { kind: 'hull' as const, points: vertices }, friction, sliding, bounce, elastic, object: info.object.name }];
				}
				// A solid that is not convex touches by its convex pieces, cut by its own faces: they hold its space and no other (D228).
				const pieces = mesh.triangles.length / 3 <= EXACT_TRIANGLES_MOST ? baseHalfWorldConvexPieces(vertices, mesh.triangles, EXACT_PIECES_MOST) : undefined;
				if (pieces) {
					return [{ shape: { kind: 'hulls' as const, parts: pieces }, friction, sliding, bounce, elastic, object: info.object.name }];
				}
				// One of too many faces for that touches by a shape that is near its solid: pieces found in a grid, or its hull.
				shape = hull > 0 && volume < CONVEX_SHARE * hull && mesh.triangles.length / 3 <= PIECES_MOST ? { kind: 'pieces', vertices, triangles: mesh.triangles } : { kind: 'hull', points: vertices };
				this.shapeKinds.set(info.object.name, shape.kind === 'pieces' ? 'convex pieces' : 'hull');
				this.near.set(info.object.name, shape.kind === 'pieces' ? 'convex pieces' : 'hull');
			}
			return [{ shape, friction, sliding, bounce, elastic, object: info.object.name }];
		};
		const massOf = (info: IObjectInfo): IBaseHalfWorldMassProperties | undefined => {
			const mesh = info.mesh;
			if (!mesh || info.object.collides === false) {
				return undefined;
			}
			// A body's mass, centre, and inertia are its solid's own, not its drawing's (D220): of the shape it touches by, where
			// that is the solid itself, by its formulas; else as the kernel measured the solid. The triangles of a curved solid
			// are flats inside it: they hold less than it does, and put its centre aside.
			const exact = primitiveOf(info.object, info.start);
			const own = exact?.kind === 'ball' ? baseHalfWorldMassOfShape(exact, exact.middle, [0, 0, 0, 1])
				: exact?.kind === 'box' || exact?.kind === 'cylinder' ? baseHalfWorldMassOfShape(exact, exact.middle, exact.turn) : undefined;
			const drawn = baseHalfWorldMassOfTriangles(mesh.positions, mesh.triangles);
			if (!own && !(Math.abs(drawn.volume) > 0)) {
				return undefined;
			}
			// In cubic millimetres; a shape of the solver is in metres.
			const volume = own ? own.volume / (MM * MM * MM) : mesh.solid?.volume ?? Math.abs(drawn.volume);
			if (!(volume > 0)) {
				return undefined;
			}
			// What it weighs: its own mass; the mass of the part of a board whose body it is (D196); its solid at its own density or
			// its part file's; and else as water, said in a note. No table of materials gives one (D227).
			const ofPart = setup.masses?.get(info.object.name);
			const density = info.object.density ?? info.mesh?.density;
			const grams = info.object.mass ?? ofPart?.grams ?? volume / 1000 * (density ?? BASEHALF_WORLD_WATER);
			if (info.object.mass === undefined && ofPart?.typical !== undefined) {
				this.notes.push({ object: info.object.name, message: `${info.object.name} weighs ${Number(grams.toPrecision(4))} g, ${ofPart.typical}: give its part's "mass" from its data sheet.` });
			} else if (info.object.mass === undefined && ofPart === undefined && density === undefined) {
				this.asWater.set(info.object.name, grams);
			}
			if (own) {
				// In kilograms and metres already.
				return baseHalfWorldMassScaled(own, grams / 1000);
			}
			// In kilograms and metres: the centre from millimetres, the inertia of grams times mm^2 to kg m^2. The solid's own
			// inertia about its centre (D224); for a mesh with no solid, the triangles' about their own centre.
			const solid = mesh.solid?.inertia ? { volume: mesh.solid.volume, centre: mesh.solid.centre, inertia: mesh.solid.inertia } : undefined;
			const scaledMass = baseHalfWorldMassScaled(solid ?? { volume: Math.abs(drawn.volume), centre: mesh.solid?.centre ?? drawn.centre, inertia: drawn.inertia }, grams / 1000);
			return { volume: scaledMass.volume, centre: scaled(scaledMass.centre, MM), inertia: scaledMass.inertia.map(value => value * 1e-6) as unknown as IBaseHalfWorldMassProperties['inertia'] };
		};
		const makeBody = (role: BaseHalfWorldPhysicsRole, kind: 'fixed' | 'dynamic' | 'kinematic', members: readonly IObjectInfo[], extra?: { readonly armature?: { readonly axis: BaseHalfWorldVec3; readonly kind: 'hinge' | 'slide'; readonly inertia: number } }): IBody => {
			const shapes = members.flatMap(info => shapesOf(info, kind !== 'fixed'));
			const masses = kind === 'dynamic' ? members.map(massOf).filter((each): each is IBaseHalfWorldMassProperties => each !== undefined) : [];
			let together = masses.length > 0 ? baseHalfWorldMassesTogether(masses) : { volume: 0, centre: scaled(members[0] ? apply(members[0].start, [0, 0, 0]) : [0, 0, 0], MM), inertia: [0, 0, 0, 0, 0, 0] as unknown as IBaseHalfWorldMassProperties['inertia'] };
			let gravityShare = 1;
			const armature = kind === 'dynamic' ? extra?.armature : undefined;
			if (kind === 'dynamic') {
				const ownMass = together.volume;
				let mass = Math.max(ownMass, masses.length > 0 ? 0 : LINK_LEAST);
				const inertia = [...together.inertia];
				if (armature) {
					// The rotor of its joint's actuator, where the body's every motion is the joint's own (D209): its inertia about a
					// hinge, which its gyroscopic forces leave out, and its mass along a slide that weighs nothing.
					const n = armature.axis;
					if (armature.kind === 'hinge') {
						inertia[0] += armature.inertia * n[0] * n[0];
						inertia[1] += armature.inertia * n[0] * n[1];
						inertia[2] += armature.inertia * n[0] * n[2];
						inertia[3] += armature.inertia * n[1] * n[1];
						inertia[4] += armature.inertia * n[1] * n[2];
						inertia[5] += armature.inertia * n[2] * n[2];
					} else {
						mass += armature.inertia;
					}
				}
				// A body without an object of its own still turns: its inertia is at least its rotor's or a gram's at a millimetre.
				const least = mass * 1e-6;
				if (inertia[0] < least) { inertia[0] = least; }
				if (inertia[3] < least) { inertia[3] = least; }
				if (inertia[5] < least) { inertia[5] = least; }
				gravityShare = mass > 0 ? ownMass / mass : 1;
				together = { volume: mass, centre: together.centre, inertia: inertia as unknown as IBaseHalfWorldMassProperties['inertia'] };
			}
			const principal = baseHalfWorldPrincipalInertia(together.inertia);
			const made = this.solver.body({
				kind,
				shapes: shapes.map(({ shape, friction, sliding, bounce, elastic }) => ({ shape, friction, sliding, bounce, elastic })),
				...kind === 'dynamic' ? { mass: { mass: together.volume, centre: together.centre, inertia: principal.moments, axes: principal.axes }, gravity: gravityShare, ccd: role === 'free' } : {},
				...armature?.kind === 'hinge' ? { armature: { axis: armature.axis, inertia: armature.inertia } } : {}
			});
			made.shapes.forEach((shape, index) => this.objectOfShape[shape] = shapes[index].object);
			const body: IBody = { id: made.body, role, objects: members.map(info => info.object.name), mass: kind === 'dynamic' ? together.volume : 0, centre: scaled(together.centre, 1 / MM), moments: principal.moments, axes: principal.axes, shapes: made.shapes, gravity: gravityShare };
			this.bodies.push(body);
			for (const info of members) {
				this.bodyOfObject.set(info.object.name, body);
				this.roles.set(info.object.name, role);
			}
			shapes.forEach((shape, index) => {
				const info = members.find(each => each.object.name === shape.object)!;
				const surface = info.object.surface;
				if (surface) {
					const belt = this.belts.find(each => each.object === shape.object);
					if (belt) {
						(belt.shapes as Set<number>).add(made.shapes[index]);
					} else {
						this.belts.push({ object: shape.object, joint: surface.joint, along: unit(turnBy(info.start, surface.along)), up: unit(turnBy(info.start, [0, 0, 1])), shapes: new Set([made.shapes[index]]) });
					}
				}
			});
			return body;
		};

		// The belts whose top is a body of the solver, its actuator's shaft (D205), and not a part of the ground; another belt on the
		// same joint stays on the ground.
		const topOf = new Map<string, number>();
		beltOfActuator.forEach((belt, index) => topOf.set(belt.info.object.name, index));

		// The ground: every fixed object, as one body, in the order of the file.
		const fixed = infos.filter(info => !attachedTo.has(info.object.name) && this.roleByFile(info) === 'fixed' && !topOf.has(info.object.name));
		const ground = makeBody('fixed', 'fixed', membersOf(fixed));
		// The top of each such belt, beside the ground in the order of the file (D205): the body of its actuator's rotor, a slide along
		// the belt's travel, a metre of the solver a metre of belt, its mass the rotor's inertia seen at the belt's surface, its shapes
		// the belt's, which stand where the belt is while it slides. What rides the belt, the belt's surface, and its motor are so one
		// solve: the friction that carries a box, or holds back one that a stop holds, is the motor's load at once. What the world
		// draws of the belt stays where it is, as the ground does.
		const tops = new Map<number, { readonly body: number; readonly along: BaseHalfWorldVec3; readonly ratio: number; readonly joint: string }>();
		for (const info of infos) {
			const index = topOf.get(info.object.name);
			if (index === undefined) {
				continue;
			}
			this.bodyOfObject.set(info.object.name, ground);
			this.roles.set(info.object.name, 'fixed');
			const actuator = setup.actuators[index];
			const drive = beltOfActuator.get(index)!.drive;
			const along = unit(turnBy(info.start, info.object.surface!.along));
			const ratio = drive.per * MM / (2 * Math.PI);
			const shapes = shapesOf(info, false);
			const made = this.solver.body({ kind: 'dynamic', shapes: shapes.map(({ shape, friction, sliding, bounce, elastic }) => ({ shape, friction, sliding, bounce, elastic })), mass: { mass: Math.max(actuator.rotor, 1e-9) / (ratio * ratio), centre: [0, 0, 0], inertia: [1e-6, 1e-6, 1e-6], axes: [0, 0, 0, 1] }, gravity: 0, stands: true });
			made.shapes.forEach(shape => this.objectOfShape[shape] = info.object.name);
			this.belts.push({ object: info.object.name, joint: drive.joint, along, up: unit(turnBy(info.start, [0, 0, 1])), shapes: new Set(made.shapes), top: made.body });
			tops.set(index, { body: made.body, along, ratio, joint: drive.joint });
		}
		for (const info of infos) {
			if (attachedTo.has(info.object.name)) {
				continue;
			}
			if (info.object.collides === false || !info.mesh) {
				this.roles.set(info.object.name, 'none');
				if (!info.mesh && info.object.collides !== false) {
					this.notes.push({ object: info.object.name, message: `${info.object.name} has no solid that was built, and is no body of the run.` });
				}
				if (info.joints.length > 0) {
					this.ghosts.push({ object: info.object.name, placement: info.placement, start: info.start });
				}
			}
		}

		// The rotors of the actuators whose joints move no body, and the links, the free bodies, and the placed bodies, in the order of the file.
		/**
		 * The armature of a joint an actuator drives (D209): its rotor's inertia
		 * as the joint sees it through the transmission, its own over the square
		 * of the joint's coordinate for a radian of the shaft (rate × per / 2 pi),
		 * kg·m^2 of a hinge, kg of a slide. It is the joint's, which the solver
		 * holds between the two bodies: a body that carried it turned the body it
		 * hangs from as if that body's motion were the rotor's (D209).
		 */
		const armatureOf = (joint: string, rate: number): number => {
			const drive = driveOf.get(joint);
			if (!drive) {
				return 0;
			}
			const actuator = setup.actuators[drive.actuator];
			const ratio = rate * drive.per / (2 * Math.PI);
			return actuator.rotor / (ratio * ratio);
		};
		/**
		 * Whether the rotor of a link's actuator may be the link's body's own
		 * inertia (D209): where the body's every motion along its joint is the
		 * joint's own. A slide's body is then on the ground; a hinge's hangs from
		 * the ground through slides and hinges whose lines lie across its own, as
		 * they stand at the start, so that nothing above turns it about its line.
		 * There the rotor in the body is the rotor in the joint, and what touches
		 * the body meets its rotor too. Elsewhere, the body that a free chassis
		 * carries or a hinge of the same line turns, the rotor is the joint's
		 * armature, held between the two bodies: in the body it would turn with
		 * them, and the body it hangs from would carry it.
		 */
		const rotorInBody = (link: ILink): boolean => {
			const own = link.screw as Exclude<Screw, { kind: 'still' }>;
			let at: ILink | 'ground' | string = link.parent;
			for (let depth = 0; depth < links.length + 1; depth++) {
				if (at === 'ground') {
					return true;
				}
				if (typeof at === 'string') {
					const parent = infoOf.get(at);
					return !!parent && this.roleByFile(parent) === 'fixed' && !attachedTo.has(at);
				}
				const above: ILink = at;
				if (own.kind === 'slide' || !resolved.includes(above)) {
					return false;
				}
				const screw = above.screw as Exclude<Screw, { kind: 'still' }>;
				if (screw.kind === 'hinge' && Math.abs(dot(screw.axis, own.axis)) > 1e-6) {
					return false;
				}
				at = above.parent;
			}
			return false;
		};
		const madeLinks = new Map<ILink, IBody>();
		const rotorsInBodies = new Set<ILink>();
		for (const info of infos) {
			if (info.object.collides === false || !info.mesh || attachedTo.has(info.object.name)) {
				continue;
			}
			const link = resolved.find(each => each.infos[0] === info);
			if (link) {
				const screw = link.screw as Exclude<Screw, { kind: 'still' }>;
				const step = stepOf(link.own!);
				const rate = screw.kind === 'hinge' ? screw.angle / step : screw.length * MM / step;
				const rotor = armatureOf(link.own!, rate);
				const inBody = rotor > 0 && rotorInBody(link);
				if (inBody) {
					rotorsInBodies.add(link);
				}
				const body = makeBody('jointed', 'dynamic', membersOf(link.infos), inBody ? { armature: { axis: screw.axis, kind: screw.kind, inertia: rotor } } : undefined);
				madeLinks.set(link, body);
				continue;
			}
			const role = this.roleByFile(info);
			if (role === 'free') {
				if (info.joints.length > 0) {
					this.notes.push({ object: info.object.name, message: `${info.object.name} moves free, and its placement's joints (${info.joints.join(', ')}) only say where it starts.` });
				}
				makeBody('free', 'dynamic', membersOf([info]));
			} else if (role === 'placed' || placedInfos.includes(info)) {
				const body = makeBody('placed', 'kinematic', membersOf([info]));
				(body as { placed?: IBody['placed'] }).placed = { placement: info.placement, start: info.start };
				this.placedBodies.push(body);
			}
		}

		// The joints of the solver: each link by its own joint from the body it hangs from, in the order of the links.
		for (const link of resolved) {
			const body = madeLinks.get(link)!;
			const screw = link.screw as Exclude<Screw, { kind: 'still' }>;
			const joint = link.own!;
			const step = stepOf(joint);
			const rate = screw.kind === 'hinge' ? screw.angle / step : screw.length * MM / step;
			const parent = link.parent === 'ground' ? undefined : typeof link.parent === 'string' ? this.bodyOfObject.get(link.parent) : madeLinks.get(link.parent);
			const parentId = parent && parent.role !== 'fixed' ? parent.id : undefined;
			const range = world.ranges?.get(joint);
			const start = startValues.get(joint)!;
			// Its ends, from where it starts: a hinge's within a turn either way, which the solver holds.
			let limits: [number, number] | undefined = range ? [(range[0] - start) * rate, (range[1] - start) * rate] : undefined;
			if (limits && screw.kind === 'hinge' && (limits[0] < -2 * Math.PI || limits[1] > 2 * Math.PI)) {
				limits = undefined;
				this.notes.push({ object: link.infos[0].object.name, message: `The hinge "${joint}" turns more than a turn from its start within its range, and has no ends in the run.` });
			}
			// A slide's axis is a direction, its place anywhere: through the body's centre of mass, where its constraints and its motor
			// pull through the centre and the solver holds it at once, where from a point aside a heavy body creeps along its axis.
			const point = screw.kind === 'hinge' ? screw.point : body.centre;
			// The rotor of its actuator: its body's where that is the joint's own, else the joint's armature (D209).
			const armature = rotorsInBodies.has(link) ? 0 : armatureOf(joint, rate);
			const id = this.solver.joint({ kind: screw.kind, from: parentId, body: body.id, at: scaled(point, MM), axis: screw.axis, ...limits ? { limits } : {}, ...armature > 0 ? { armature } : {} });
			const drive = driveOf.get(joint);
			// Its friction, Coulomb's law at the joint, held by the solver with the joint (D209).
			const friction = world.frictions?.get(joint) ?? 0;
			if (friction > 0) {
				this.solver.friction(id, friction);
			}
			this.dofs.set(joint, { name: joint, kind: screw.kind, joint: id, body: body.id, from: parentId, axis: screw.axis, point, rate, coordinate: 0, speed: 0, lastAngle: 0, actuator: drive?.actuator, friction, held: undefined, armature, holding: friction, rotor: armatureOf(joint, rate) });
		}
		this.turnAlone();

		// The pins that close loops of links, before what shares space is found: two bodies a pin joins touch each other nowhere, as
		// two a joint joins, and two links pinned together share the space of their pin.
		this.makePins(world);

		// Each actuator's shaft: its joint's, or a rotor of its own, and the joints that follow it.
		setup.actuators.forEach((actuator, index) => {
			const dof = actuator.drives.map(drive => this.dofs.get(drive.joint)).find((each): each is IDof => each !== undefined && each.actuator === index);
			let shaftDof = dof;
			if (!shaftDof) {
				// A rotor: a slide of the solver of ROTOR_RADIANS_A_METRE radians a metre, its mass its inertia at that scale; the rotor of
				// a belt's joint is the belt's top, made beside the ground (D205).
				const top = tops.get(index);
				const first = actuator.drives.find(drive => drive.joint === top?.joint) ?? actuator.drives[0];
				const ratio = top?.ratio ?? 1 / ROTOR_RADIANS_A_METRE;
				const rotorMass = Math.max(actuator.rotor, 1e-9) / (ratio * ratio);
				const body = top?.body ?? this.solver.body({ kind: 'dynamic', shapes: [], mass: { mass: rotorMass, centre: [0, 0, 0], inertia: [1e-6, 1e-6, 1e-6], axes: [0, 0, 0, 1] }, gravity: 0 }).body;
				const range = world.ranges?.get(first.joint);
				const start = startValues.get(first.joint)!;
				const rate = 2 * Math.PI / first.per * ratio;
				const limits: [number, number] | undefined = range ? [Math.min((range[0] - start) * rate, (range[1] - start) * rate), Math.max((range[0] - start) * rate, (range[1] - start) * rate)] : undefined;
				const axis = top?.along ?? [1, 0, 0];
				const id = this.solver.joint({ kind: 'slide', from: undefined, body, at: [0, 0, 0], axis, ...limits ? { limits } : {} });
				// Its friction (D209): along a belt, the force (N) on its travel, a metre of the solver a metre of belt; on a joint
				// that moves no body, the torque (N·m) on its actuator's shaft, which a metre of the rotor's slide turns by 1 / ratio.
				const friction = world.frictions?.get(first.joint) ?? 0;
				const holding = top ? friction : friction / ratio;
				if (holding > 0) {
					this.solver.friction(id, holding);
				}
				shaftDof = { name: first.joint, kind: 'rotor', joint: id, body, from: undefined, axis, point: [0, 0, 0], rate, coordinate: 0, speed: 0, lastAngle: 0, actuator: index, friction: holding, held: undefined, armature: 0, holding, rotor: 0 };
				this.dofs.set(first.joint, shaftDof);
			}
			const ownDrive = actuator.drives.find(drive => drive.joint === shaftDof!.name)!;
			const ratio = shaftDof.rate * ownDrive.per / (2 * Math.PI);
			this.shafts.push({ actuator, dof: shaftDof, ratio, drives: actuator.drives, torque: 0, motor: undefined });
			for (const drive of actuator.drives) {
				if (drive.joint !== shaftDof.name) {
					this.followers.set(drive.joint, { name: drive.joint, actuator: index, per: drive.per });
				}
			}
		});

		// The threads of lead screws (D252): a drive's thread is its shaft's slide, whose nut slides on the screw's flanks, with the
		// friction of the two objects' surfaces: their pair's, or the mean of their own, as a contact of the two takes it.
		for (const drive of world.drives ?? []) {
			if (!drive.thread) {
				continue;
			}
			const shaft = this.shafts.find(each => each.dof.name === drive.joint);
			if (!shaft || shaft.dof.kind !== 'slide') {
				this.notes.push({ object: drive.thread.nut, message: `The thread of ${drive.path} is not taken: ${shaft ? `its joint "${drive.joint}" is no slide that a nut moves along its screw` : `its joint "${drive.joint}" is not the joint its actuator turns, or its part is no actuator of the run`}.` });
				continue;
			}
			const { screw, nut } = drive.thread;
			const pair = world.pairs?.find(each => (each.objects[0] === screw && each.objects[1] === nut) || (each.objects[0] === nut && each.objects[1] === screw));
			const ofScrew = world.objects.find(object => object.name === screw), ofNut = world.objects.find(object => object.name === nut);
			const one = surfaceFrictionOf(ofScrew), other = surfaceFrictionOf(ofNut);
			const friction = pair ? pair.friction : (one.friction + other.friction) / 2;
			const sliding = pair ? pair.sliding ?? pair.friction : (one.sliding + other.sliding) / 2;
			if (!pair && (ofScrew?.friction === undefined || ofNut?.friction === undefined)) {
				const typical = [ofScrew?.friction === undefined ? screw : undefined, ofNut?.friction === undefined ? nut : undefined].filter(each => each !== undefined);
				this.notes.push({ object: nut, message: `The thread of ${drive.path} took a typical friction of ${BASEHALF_WORLD_FRICTION} for ${typical.join(' and ')}, with no "friction" given and no pair of ${screw} and ${nut}: give the pair's friction, which decides whether the screw holds its nut.` });
			}
			const lead = Math.atan(Math.abs(drive.per) / (Math.PI * drive.thread.pitchDiameter));
			const flank = Math.atan(Math.tan(drive.thread.flank * Math.PI / 180) * Math.cos(lead));
			this.threads.push({ shaft, lead, flank, friction, sliding, speed: 0, steps: 0, given: 0, outside: 0, pressed: 1 });
		}

		// A belt and the rollers that drive it are one mechanism: the bodies that its surface's actuator moves touch it nowhere, as the
		// roller inside the loop of its belt (docs/specs/world-physics.md, "A belt").
		const shapesByObject = new Map<string, number[]>();
		this.objectOfShape.forEach((object, shape) => {
			if (object !== undefined) {
				shapesByObject.set(object, [...shapesByObject.get(object) ?? [], shape]);
			}
		});
		for (const belt of this.belts) {
			const drive = driveOf.get(belt.joint);
			if (!drive) {
				continue;
			}
			const own = new Set(setup.actuators[drive.actuator].drives.map(each => each.joint));
			for (const info of infos) {
				if (info.object.name === belt.object || !info.joints.some(joint => own.has(joint))) {
					continue;
				}
				for (const one of shapesByObject.get(info.object.name) ?? []) {
					for (const other of belt.shapes) {
						this.solver.apart(one, other);
					}
				}
			}
		}

		// What shares space at the start does not touch in the run, as a screw in its nut, a shaft in its bearing, or a carriage in its rail
		// (docs/specs/world-physics.md, "Surfaces"): a note says each pair, the deepest of its shapes.
		// Two objects that share space anywhere touch each other nowhere: every pair of their shapes is apart, the shallow ones too.
		const depths = new Map<string, readonly [string, string, number]>();
		for (const contact of this.solver.overlaps(OVERLAP)) {
			const a = this.objectOfShape[contact.a], b = this.objectOfShape[contact.b];
			if (a !== undefined && b !== undefined && a !== b) {
				const key = `${a}\n${b}`;
				const depth = contact.depth / MM;
				if ((depths.get(key)?.[2] ?? -1) < depth) {
					depths.set(key, [a, b, depth]);
				}
			}
		}
		const sharedSolids = setup.shared ? new Set(setup.shared.flatMap(([a, b]) => [`${a}\n${b}`, `${b}\n${a}`])) : undefined;
		for (const [a, b, depth] of depths.values()) {
			for (const one of shapesByObject.get(a) ?? []) {
				for (const other of shapesByObject.get(b) ?? []) {
					this.solver.apart(one, other);
				}
			}
			this.overlaps.push([a, b, depth]);
			const deep = `${Number(depth.toPrecision(3))} mm deep`;
			if (sharedSolids && !sharedSolids.has(`${a}\n${b}`)) {
				// Their solids do not share space, as `check` finds: the shape the solver gives a moving one, its hull or its convex
				// pieces, holds space its solid leaves open, as the inside of a hollow chassis (D195).
				const approximate = [a, b].filter(name => this.shapeKinds.has(name));
				const one = approximate.length === 1 && this.shapeKinds.get(approximate[0]) === 'hull';
				const open = approximate.length > 0 ? `: ${approximate.map(name => `${name}'s ${this.shapeKinds.get(name)}`).join(' and ')} ${one ? 'holds space its solid leaves' : approximate.length > 1 ? 'hold space their solids leave' : 'hold space its solid leaves'} open, as the inside of a hollow body` : '';
				this.notes.push({ object: a, message: `The shapes the run gives ${a} and ${b} lie ${deep} in each other at the start, where their solids do not share space (\`check\` finds none)${open}. The two do not touch each other in the run. An object fixed to a moving body by "on" is one body with it.` });
				continue;
			}
			this.notes.push({ object: a, message: `${a} and ${b} share space at the start, ${deep}, and do not touch each other in the run, as a screw in its nut or a carriage on its rail: parts that are to meet stand apart at the start, or only touch (\`check\` says where they share space).` });
		}
		// The friction of each pair the file gives, in place of the mean of the two surfaces' own (D195): its two coefficients (D197),
		// held by the solver, a belt's as any pair's (D205).
		for (const pair of world.pairs ?? []) {
			const [a, b] = pair.objects;
			if (depths.has(`${a}\n${b}`) || depths.has(`${b}\n${a}`)) {
				continue;
			}
			const one = shapesByObject.get(a) ?? [], other = shapesByObject.get(b) ?? [];
			if (one.length > 0 && other.length > 0) {
				this.solver.pair(one, other, pair.friction, pair.sliding ?? pair.friction);
			}
		}
		this.makeSprings(world);
		// The gears of moving bodies, whose islands take the substeps of their teeth where they meet (D198).
		for (const body of this.bodies) {
			if (body.role !== 'jointed' && body.role !== 'free') {
				continue;
			}
			const own = [...this.dofs.values()].find(dof => dof.body === body.id && dof.kind !== 'rotor');
			for (const object of body.objects) {
				const gear = world.objects.find(each => each.name === object)?.gear;
				if (!gear) {
					continue;
				}
				const index = this.gears.length;
				this.gears.push({ object, body: body.id, from: own?.from, axis: unit(turnBy(this.starts.get(object)!, gear.kind === 'spur' ? [0, 0, 1] : [1, 0, 0])), passing: baseHalfWorldGearPassing(gear) });
				body.shapes.forEach(shape => {
					if (this.objectOfShape[shape] === object) {
						this.gearOfShape.set(shape, index);
					}
				});
			}
		}
		this.moving = world.objects.map(object => object.name).filter(name => {
			const role = this.roles.get(name);
			return role === 'jointed' || role === 'free' || role === 'placed' || this.ghosts.some(ghost => ghost.object === name);
		});
		for (const body of this.bodies) {
			this.poses.set(body.id, this.solver.pose(body.id));
		}
	}

	/** The two bodies of a pin's or a spring's objects, or a note of why it joins nothing. */
	private bodiesOf(objects: readonly [string, string], what: string): readonly [IBody, IBody] | undefined {
		const [a, b] = objects.map(name => this.bodyOfObject.get(name));
		const none = objects.find((_, index) => !(index === 0 ? a : b));
		if (none !== undefined || !a || !b) {
			this.notes.push({ object: none ?? objects[0], message: `${what} joins ${none}, which is no body of the run, and joins nothing.` });
			return undefined;
		}
		if (a === b) {
			this.notes.push({ object: objects[0], message: `${what} joins ${objects[0]} and ${objects[1]}, which are one body, and joins nothing.` });
			return undefined;
		}
		if (a.role === 'fixed' && b.role === 'fixed') {
			this.notes.push({ object: objects[0], message: `${what} joins ${objects[0]} and ${objects[1]}, which both stand, and moves nothing.` });
			return undefined;
		}
		return [a, b];
	}

	/**
	 * The bodies that turn about their own joint's line alone (D209): a body on
	 * a hinge or a slide whose frame stands, or only slides. Such a body never
	 * turns across its hinge's line, nor at all on a slide, so its inertia
	 * there meets no motion; where it carries rotors (its joint's, and those of
	 * the joints that hang from it), the solver is given it there as their
	 * inertia, by which the joints of a part of a gram pass a servo's reaction
	 * on to its frame within a substep, as the frame takes it. What the body
	 * does is the same. Its gyroscopic forces take no part in its motion, which
	 * is about one line, and are not worked out. A gimbal of 0.07 g that
	 * carried a servo's reaction passed it to its frame so slowly that the
	 * servo turned its stick at 20 degrees a second of its 600.
	 */
	private turnAlone(): void {
		const dofs = [...this.dofs.values()].filter(dof => dof.kind !== 'rotor');
		const alone = (dof: IDof): boolean => {
			let from = dof.from;
			for (let depth = 0; depth <= dofs.length; depth++) {
				if (from === undefined) {
					return true;
				}
				const above = dofs.find(each => each.body === from);
				if (!above || above.kind !== 'slide') {
					return false;
				}
				from = above.from;
			}
			return false;
		};
		for (const dof of dofs) {
			const body = this.bodies.find(each => each.id === dof.body);
			if (!body || body.role !== 'jointed' || !alone(dof)) {
				continue;
			}
			const carried = dofs.filter(each => each.from === body.id).reduce((sum, each) => sum + each.rotor, dof.rotor);
			if (!(carried > 0)) {
				continue;
			}
			// Its inertia about its centre as the solver has it, a tensor of six numbers, with what it carries across its line.
			const frame = matrixOfPose([0, 0, 0], body.axes);
			const tensor = [0, 0, 0, 0, 0, 0];
			const pairs: readonly (readonly [number, number])[] = [[0, 0], [0, 1], [0, 2], [1, 1], [1, 2], [2, 2]];
			pairs.forEach(([i, j], index) => {
				for (let k = 0; k < 3; k++) {
					tensor[index] += frame[i * 4 + k] * body.moments[k] * frame[j * 4 + k];
				}
				const across = dof.kind === 'hinge' ? (i === j ? 1 : 0) - dof.axis[i] * dof.axis[j] : (i === j ? 1 : 0);
				tensor[index] += carried * across;
			});
			const principal = baseHalfWorldPrincipalInertia(tensor as unknown as IBaseHalfWorldMassProperties['inertia']);
			this.solver.inertia(body.id, { mass: body.mass, centre: scaled(body.centre, MM), inertia: principal.moments, axes: principal.axes }, false);
		}
	}

	/**
	 * The pins of the world (docs/specs/world-physics.md, "Pins", D197): each
	 * a hinge of the solver between the bodies of its two objects, where they
	 * stand at the start, as the pin that closes a loop of links.
	 */
	private makePins(world: IBaseHalfWorld): void {
		for (const pin of world.pins ?? []) {
			const both = this.bodiesOf(pin.objects, `The pin at ${pin.path}`);
			if (!both) {
				continue;
			}
			const [from, body] = both[1].role === 'fixed' ? [both[1], both[0]] : both;
			const fromId = from.role === 'fixed' ? undefined : from.id;
			this.solver.joint({ kind: 'hinge', from: fromId, body: body.id, at: scaled(pin.at, MM), axis: pin.axis });
		}
	}

	/**
	 * The springs of the world (docs/specs/world-physics.md, "Springs", D197):
	 * each a spring of the solver between the bodies of its two objects, from
	 * its point on the first to its point on the second, in the solver's
	 * units: newtons a metre, metres, newton-seconds a metre.
	 */
	private makeSprings(world: IBaseHalfWorld): void {
		for (const spring of world.springs ?? []) {
			const both = this.bodiesOf(spring.objects, `The spring at ${spring.path}`);
			if (!both) {
				continue;
			}
			// The solver's spring has a body at its second end; its first may be the world itself.
			const [from, fromAt, body, bodyAt] = both[1].role === 'fixed' ? [both[1], spring.to, both[0], spring.from] : [both[0], spring.from, both[1], spring.to];
			const id = this.solver.spring({ from: from.role === 'fixed' ? undefined : from.id, body: body.id, fromAt: scaled(fromAt, MM), bodyAt: scaled(bodyAt, MM), rate: spring.rate / MM, length: spring.length * MM, damping: spring.damping / MM });
			this.springIds.push({ name: spring.path, id });
			// A spring that rings faster than the run's step follows, on the mass it moves between its two bodies, is said: its
			// swing is followed roughly from some 150 Hz and grows from some 300 (docs/specs/world-physics.md, "Springs").
			const masses = [from, body].filter(each => each.role !== 'fixed' && each.mass > 0).map(each => each.mass);
			const moved = masses.length === 2 ? masses[0] * masses[1] / (masses[0] + masses[1]) : masses[0];
			const ringing = moved > 0 ? Math.sqrt(spring.rate / MM / moved) : 0;
			if (ringing * BASEHALF_WORLD_PHYSICS_STEP > SPRING_RINGS_MOST) {
				this.notes.push({ object: spring.objects[0], message: `The spring at ${spring.path} rings at ${Number((ringing / (2 * Math.PI)).toPrecision(3))} Hz on the ${Number((moved * 1000).toPrecision(3))} g it moves, faster than the run's step of a millisecond follows a spring, some 150 Hz: its swing is followed roughly, and above some 300 Hz it grows. A part as stiff as that is a joint.` });
			}
		}
	}

	/**
	 * The substeps of each island in which teeth meet (docs/specs/world-physics.md,
	 * "Gears", D198): the teeth of two gears that touched in the last step
	 * take `BASEHALF_WORLD_TOOTH_SUBSTEPS` for each tooth that passes in the
	 * step at the faster of the two's tooth rate, their turn against the body
	 * each hangs from times its teeth over a turn, or a rack's slide over its
	 * pitch. A body whose teeth meet none goes back to the world's.
	 */
	private teethSubsteps(): void {
		const rateOf = (index: number): number => {
			const gear = this.gears[index];
			const velocity = this.solver.velocity(gear.body);
			const parent = gear.from !== undefined ? this.solver.velocity(gear.from) : { linear: [0, 0, 0] as const, angular: [0, 0, 0] as const };
			const axis = turnBy(matrixOfPose([0, 0, 0], this.solver.pose(gear.body).turn), gear.axis);
			const passing = gear.passing;
			return passing.kind === 'spur'
				? Math.abs(dot(minus(velocity.angular, parent.angular), axis)) * passing.teeth / (2 * Math.PI)
				: Math.abs(dot(minus(velocity.linear, parent.linear), axis)) / (passing.pitch * MM);
		};
		const wanted = new Map<number, number>();
		for (const contact of this.lastContacts) {
			const a = this.gearOfShape.get(contact.a), b = this.gearOfShape.get(contact.b);
			if (a === undefined || b === undefined || this.gears[a].body === this.gears[b].body) {
				continue;
			}
			const rate = Math.max(rateOf(a), rateOf(b));
			const substeps = Math.min(TEETH_SUBSTEPS_MOST, Math.max(SUBSTEPS, Math.ceil(BASEHALF_WORLD_TOOTH_SUBSTEPS * rate * BASEHALF_WORLD_PHYSICS_STEP)));
			for (const body of [this.gears[a].body, this.gears[b].body]) {
				wanted.set(body, Math.max(wanted.get(body) ?? SUBSTEPS, substeps));
			}
		}
		for (const body of new Set([...wanted.keys(), ...this.teethSteps.keys()])) {
			const substeps = wanted.get(body) ?? SUBSTEPS;
			if (substeps === (this.teethSteps.get(body) ?? SUBSTEPS)) {
				continue;
			}
			this.solver.substeps(body, substeps);
			if (substeps > SUBSTEPS) {
				this.teethSteps.set(body, substeps);
			} else {
				this.teethSteps.delete(body);
			}
		}
	}

	/** The substeps of the solver an object's body takes: the world's, or its teeth's (D198). */
	substepsOf(object: string): number {
		const body = this.bodyOfObject.get(object);
		return (body && this.teethSteps.get(body.id)) ?? SUBSTEPS;
	}

	/** Each spring of the world now, by its place in the file: its length in millimetres and the force it pulls its two ends together with, in newtons. */
	springs(): readonly { readonly name: string; readonly length: number; readonly force: number }[] {
		return this.springIds.map(({ name, id }) => {
			const state = this.solver.springState(id);
			return { name, length: state.length / MM, force: state.force };
		});
	}

	/** What an object is by its file alone: fixed, moved by its joints, free, or placed. */
	private roleByFile(info: { readonly object: IBaseHalfWorldObject; readonly joints: readonly string[]; readonly mesh?: IBaseHalfWorldPhysicsMesh }): BaseHalfWorldPhysicsRole {
		if (info.object.collides === false || !info.mesh) {
			return 'none';
		}
		if (info.object.moves === 'free') {
			return 'free';
		}
		if (info.object.moves === 'placed') {
			return 'placed';
		}
		return info.joints.length > 0 ? 'jointed' : 'fixed';
	}

	private movesByJoints(object: IBaseHalfWorldObject): boolean {
		return object.moves === undefined && object.collides !== false;
	}

	// --- the joints and the shafts

	/** The value of a joint now, in its own unit. */
	value(joint: string): number {
		return this.values.get(joint) ?? this.world.parameters.get(joint) ?? 0;
	}

	/** The speed of a joint over the last step, in its own unit a second. */
	speed(joint: string): number {
		const dof = this.dofs.get(joint);
		if (dof) {
			return dof.speed / dof.rate;
		}
		const follower = this.followers.get(joint);
		if (follower) {
			return this.shafts[follower.actuator].dof.speed / this.shafts[follower.actuator].ratio * follower.per / (2 * Math.PI);
		}
		return 0;
	}

	/** Whether the run moves a joint: a joint of the solver, or one that follows an actuator. */
	moves(joint: string): boolean {
		return this.dofs.has(joint) || this.followers.has(joint);
	}

	/** An actuator's shaft, by its place: its angle from the start in radians and its speed in radians a second. */
	shaft(actuator: number): { readonly angle: number; readonly speed: number } {
		const shaft = this.shafts[actuator];
		return { angle: shaft.dof.coordinate / shaft.ratio, speed: shaft.dof.speed / shaft.ratio };
	}

	/** The torque on an actuator's shaft in the next step, in N·m. */
	torque(actuator: number, torque: number): void {
		this.shafts[actuator].torque = torque;
	}

	/** The motor of an actuator's shaft from the next step on, in the shaft's units, or nothing for a shaft that turns free. */
	motor(actuator: number, motor: BaseHalfWorldShaftMotor | undefined): void {
		this.shafts[actuator].motor = motor;
	}

	/**
	 * A stepper's magnets from the next step on, while its coils carry nothing
	 * (D253), or nothing: its detent torque and its full steps a turn.
	 */
	detent(actuator: number, detent: { readonly torque: number; readonly steps: number } | undefined): void {
		this.shafts[actuator].detent = detent;
		if (!detent) {
			this.shafts[actuator].passing = undefined;
		}
	}

	/**
	 * The friction of an actuator itself from the next step on, a torque on its
	 * shaft in N·m (D209): a DC motor's, which its no-load current holds
	 * against, or a servo's gears'. The solver
	 * holds its joint with the joint's own friction and this, seen at the
	 * joint through the transmission, as one Coulomb friction.
	 */
	shaftFriction(actuator: number, torque: number): void {
		const shaft = this.shafts[actuator];
		shaft.dof.ofActuator = Math.abs(torque / shaft.ratio);
		this.holdJoint(shaft.dof);
	}

	/** The solver holds a joint with its own friction, its actuator's, and its thread's, as one Coulomb friction (D209, D252). */
	private holdJoint(dof: IDof): void {
		const holding = dof.friction + (dof.ofActuator ?? 0) + (dof.ofThread ?? 0);
		if (holding !== dof.holding) {
			dof.holding = holding;
			this.solver.friction(dof.joint, holding);
		}
	}

	/**
	 * The friction of each lead screw's thread for the next step (D252;
	 * docs/specs/world-physics.md, "A screw's thread"). The nut slides on a
	 * flank of the screw, which presses it with a force N normal to the
	 * flank; the friction there is mu' N, mu' the surfaces' coefficient over
	 * the cos of the flank's half angle, against the slip along the thread,
	 * and as a force of the joint mu' N over the sine of the lead angle. The
	 * screw's turn and the nut's travel are one motion, of the rotor turning
	 * as the actuator and the screw's push G turn it, and of the nut moving as
	 * G, the thread's friction, and the rest of what acts on it move it: the
	 * step's motion, G, N, and the friction follow together from those, for
	 * the way the joint goes and the flank N presses, as the one of the four
	 * whose motion, friction, and flank agree. Where none from rest does, the
	 * joint stands: as much friction as is needed holds it.
	 */
	private threadFrictions(): void {
		const dt = BASEHALF_WORLD_PHYSICS_STEP;
		for (const thread of this.threads) {
			const shaft = thread.shaft, dof = shaft.dof;
			const sin = Math.sin(thread.lead), cos = Math.cos(thread.lead);
			// What the solver's rows gave the joint in the last step, and so what the rest of the world pushed it with: its inertia
			// times its change of speed, less its motor's, the torque given, and its friction.
			const held = this.solver.jointForces(dof.joint);
			const inertia = this.inertiaAt(dof) + dof.armature;
			const rotor = Math.min(dof.rotor, inertia);
			// Before its first step, the weight of its body along it.
			const body = this.bodies.find(each => each.id === dof.body);
			const speed = this.speedOf(dof);
			const measured = thread.steps > 0 ? inertia * (speed - thread.speed) / dt - held.motor - thread.given - held.friction
				: (body ? body.mass * body.gravity * dot(this.gravity, dof.axis) * MM : 0);
			// The solver gives the push of its rows in the last of the step's substeps, not their mean over it: under a stiff motor what
			// one step's measure lays on the outside, the next one's takes back. The mean of the last two steps' is taken, a smoothing
			// that adds half a step to the lag; the balance over the whole step, each row's impulse summed over its substeps, is what
			// is right, and the bindings do not give it (world-physics.md, a screw's thread).
			const outside = thread.steps > 1 ? (measured + thread.outside) / 2 : measured;
			thread.outside = measured;
			thread.speed = speed;
			thread.steps++;
			// What turns the rotor in this step: its motor's push (a stepper's magnets as the solver last held them) and the torque given.
			const given = shaft.torque / shaft.ratio;
			thread.given = given;
			const drive = held.motor + given;
			const moving = Math.abs(dof.speed) > THREAD_SLIDING;
			const mu = (moving ? thread.sliding : thread.friction) / Math.cos(thread.flank);
			const ofActuator = dof.ofActuator ?? 0, own = dof.friction;
			let found: { readonly friction: number; readonly pressed: number } | undefined;
			// At rest it stands where its frictions can hold it so: the rotor's within its friction, the nut's within the joint's own, and
			// the thread's within its surfaces' coefficient at rest of its flank's force. Where they can, rest is what happens, as it is
			// where the parts give: a screw that locks itself turned down by a rotor lighter through its thread than its nut and load,
			// J k^2 tan (1 + mu' tan) / (mu' - tan) < m, has motions of rigid parts beside it that a real thread does not take.
			const holds = !moving && this.threadHolds(sin, cos, thread.friction / Math.cos(thread.flank), drive, outside, ofActuator, own);
			for (const way of moving ? [Math.sign(dof.speed)] : holds ? [] : [1, -1]) {
				for (const pressed of [thread.pressed, -thread.pressed]) {
					// The slip on this flank: (sin + way pressed mu cos) u = mu pressed G / cos, u the thread's friction against the way.
					const across = sin + way * pressed * mu * cos;
					if (!(Math.abs(across) > 1e-12)) {
						continue;
					}
					const share = mu * pressed / (cos * across);
					// The rotor: G + J a = drive - way its friction; the nut: m a - G + way u = outside - way own, u = share G. So the joint
					// moves as its nut and its rotor seen through the thread, `rotor (1 - way share)`, and as what pushes it beyond what
					// holds it steady.
					const through = 1 - way * share;
					const mass = inertia - rotor + through * rotor;
					const beyond = outside - way * own + through * (drive - way * ofActuator);
					const accel = beyond / mass;
					const push = drive - way * ofActuator - rotor * accel;
					const friction = share * push;
					const normal = -way * friction * cos + push / cos;
					if (friction >= 0 && Math.sign(normal) !== -pressed && (moving || way * accel > 0)) {
						found = { friction, pressed };
						break;
					}
				}
				if (found) {
					break;
				}
			}
			if (found) {
				thread.pressed = found.pressed;
			}
			dof.ofThread = Math.min(THREAD_LOCKED, found ? found.friction : THREAD_LOCKED);
			this.holdJoint(dof);
		}
	}

	/**
	 * Whether a thread's nut and screw can stand (D252): its rotor at rest with
	 * the screw's push G = drive - r, |r| up to the rotor's friction; its nut at
	 * rest with the thread's friction w = -(outside + G + f), |f| up to the
	 * joint's own; and w within what the flank holds at rest, |w| sin <= mu'
	 * |w cos + G / cos|. That is so where some of these has w = 0, or at a
	 * corner of the two frictions' ranges, where the flank's margin is most.
	 */
	private threadHolds(sin: number, cos: number, mu: number, drive: number, outside: number, rotor: number, own: number): boolean {
		if (Math.abs(outside + drive) <= rotor + own) {
			return true;
		}
		for (const r of [rotor, -rotor]) {
			for (const f of [own, -own]) {
				const push = drive - r;
				const w = -(outside + push + f);
				if (Math.abs(w) * sin <= mu * Math.abs(w * cos + push / cos)) {
					return true;
				}
			}
		}
		return false;
	}

	/** The joint an actuator turns, and whether it stands at an end of its range now, and which. */
	endOf(actuator: number): number | undefined {
		return this.endOfJoint(this.shafts[actuator].dof.name, this.value(this.shafts[actuator].dof.name));
	}

	/**
	 * Whether a joint at `value` stands at an end of its range, and which
	 * (D237): within a millionth of its range of it, or where its end holds it,
	 * at the end it is nearer.
	 */
	endOfJoint(name: string, value: number): number | undefined {
		const range = this.world.ranges?.get(name);
		if (!range) {
			return undefined;
		}
		const near = (range[1] - range[0]) * AT_END;
		const dof = this.dofs.get(name);
		const held = dof !== undefined && dof.kind !== 'rotor' && this.solver.endHeld(dof.joint);
		return Math.abs(value - range[0]) <= near || (held && value - range[0] < range[1] - value) ? range[0]
			: Math.abs(value - range[1]) <= near || held ? range[1] : undefined;
	}

	/** The objects an actuator's joint moves that touch other bodies now, each with what it touches. */
	touchingOf(actuator: number): readonly (readonly [string, string])[] {
		const body = this.shafts[actuator].dof.body;
		const objects = new Set(this.bodies.find(each => each.id === body)?.objects ?? []);
		return this.touches().filter(touch => objects.has(touch.a) !== objects.has(touch.b) && (objects.has(touch.a) || objects.has(touch.b)) && touch.force > 0)
			.map(touch => objects.has(touch.a) ? [touch.a, touch.b] as const : [touch.b, touch.a] as const);
	}

	/** A hand holds a joint that no actuator drives at a value, within its range, from the next step on (docs/specs/world-running.md, "The runner"). Answers whether it is a joint a hand may set. */
	hold(joint: string, to: number): boolean {
		const range = this.world.ranges?.get(joint);
		const value = range ? Math.min(range[1], Math.max(range[0], to)) : to;
		const dof = this.dofs.get(joint);
		if (dof) {
			if (dof.actuator !== undefined) {
				return false;
			}
			dof.held = value;
			return true;
		}
		if (this.followers.has(joint) || !this.values.has(joint)) {
			return false;
		}
		// A joint the physics holds no body for stands where it is set.
		this.values.set(joint, value);
		return true;
	}

	/**
	 * A person's grip of a joint that no actuator drives (D210; docs/specs/
	 * world-running.md, "A person's hand"): from `value`, its path's place as
	 * the next step starts, in the joint's own unit, at `speed` in its unit a
	 * second through that step, with at most `most` newtons of a slide or
	 * newton-metres of a hinge, as stiff as gives its most a tenth of a
	 * millimetre or of a degree off its path, and damped critically for what
	 * the joint moves; nothing lets go. The solver's motor holds the place
	 * that moves at that speed through the step, as a stepper's spring does
	 * (docs/specs/world-physics.md, "A stepper", D224). A joint that moves no
	 * body is set to where the path is at the step's end at once. Answers what the
	 * hand has of the joint: a grip of a joint of the solver, a joint it
	 * sets, or nothing for one a hand cannot take, as one an actuator drives.
	 */
	grip(joint: string, path: { readonly value: number; readonly speed: number; readonly most: number } | undefined): 'grip' | 'set' | undefined {
		const dof = this.dofs.get(joint);
		if (dof) {
			if (dof.actuator !== undefined || dof.kind === 'rotor') {
				return undefined;
			}
			if (!path) {
				// Let go: the joint's motor gives nothing, unless a hand holds the joint, which the next step sets it for.
				dof.grip = undefined;
				this.solver.motor(dof.joint, { position: 0, speed: 0, stiffness: 0, damping: 0, most: 0 });
				return 'grip';
			}
			const give = dof.kind === 'slide' ? BASEHALF_WORLD_HAND_GIVE_SLIDE : BASEHALF_WORLD_HAND_GIVE_HINGE;
			const stiffness = path.most / give;
			dof.grip = { position: this.placeOfMotor(dof, path.value), speed: path.speed * dof.rate, stiffness, damping: 2 * Math.sqrt(stiffness * this.inertiaAt(dof)), most: path.most };
			return 'grip';
		}
		if (this.followers.has(joint) || !this.values.has(joint)) {
			return undefined;
		}
		if (path) {
			this.values.set(joint, path.value + path.speed * BASEHALF_WORLD_PHYSICS_STEP);
		}
		return 'set';
	}

	/**
	 * Where the solver's motor of a joint is to hold it, for a value in the
	 * joint's own unit: its coordinate from where it was made. The solver's
	 * motor of a hinge measures its angle within half a turn either way and
	 * turns the shorter way to its place, by one turn at the most, so a
	 * hinge's place is given it within half a turn (D210): a hand turns a knob
	 * through ten turns as through one, where a place of ten turns had the
	 * knob spin away at the hand's most.
	 */
	private placeOfMotor(dof: IDof, value: number): number {
		const position = (value - this.startOf(dof.name)) * dof.rate;
		return dof.kind === 'hinge' ? position - 2 * Math.PI * Math.round(position / (2 * Math.PI)) : position;
	}

	/**
	 * The force (a slide) or the torque (a hinge) a grip gave in the last step
	 * (D210): its law at the step's end, with its path's place and speed then
	 * in the joint's own unit, its stiffness times how far the joint is from
	 * its path and its damping times how much slower it goes, within its most;
	 * nothing for a joint no grip holds.
	 */
	gripForce(joint: string, value: number, speed: number): number | undefined {
		const dof = this.dofs.get(joint);
		const grip = dof?.grip;
		if (!dof || !grip) {
			return undefined;
		}
		const law = grip.stiffness * ((value - this.startOf(joint)) * dof.rate - dof.coordinate) + grip.damping * (speed * dof.rate - dof.speed);
		return Math.max(-grip.most, Math.min(grip.most, law));
	}

	/**
	 * How far from a hinge's axis a hand holds the joint's body, in
	 * millimetres (D210): from `point`, a point of the world as the file
	 * places the objects at the start; unless given, from the body's point
	 * farthest from the axis, a knob's rim, a stick's tip, a lever's end.
	 * Nothing for a slide, and for a joint that moves no body.
	 */
	reachOf(joint: string, point?: BaseHalfWorldVec3): number | undefined {
		const dof = this.dofs.get(joint);
		if (!dof || dof.kind !== 'hinge') {
			return undefined;
		}
		const off = (x: number, y: number, z: number) => {
			const from = minus([x, y, z], dof.point);
			const along = dot(from, dof.axis);
			return Math.hypot(from[0] - along * dof.axis[0], from[1] - along * dof.axis[1], from[2] - along * dof.axis[2]);
		};
		if (point) {
			return off(point[0], point[1], point[2]);
		}
		let farthest = 0;
		for (const object of this.bodies.find(each => each.id === dof.body)?.objects ?? []) {
			const positions = this.meshes.get(object)?.positions;
			for (let index = 0; positions && index + 2 < positions.length; index += 3) {
				farthest = Math.max(farthest, off(positions[index], positions[index + 1], positions[index + 2]));
			}
		}
		return farthest;
	}

	/** How far off its path a grip of a joint gives its most, in the joint's own unit: a tenth of a millimetre or of a degree of what the joint moves (D210). */
	gripGive(joint: string): number {
		const dof = this.dofs.get(joint);
		return dof ? (dof.kind === 'slide' ? BASEHALF_WORLD_HAND_GIVE_SLIDE : BASEHALF_WORLD_HAND_GIVE_HINGE) / Math.abs(dof.rate) : 0;
	}

	/** Whether a joint of the solver is a slide; nothing for a joint that moves no body (D210). */
	slideOf(joint: string): boolean | undefined {
		const dof = this.dofs.get(joint);
		return dof ? dof.kind !== 'hinge' : undefined;
	}

	/** The actuator that drives a joint, by its place; nothing for one that no actuator drives. */
	driverOf(joint: string): number | undefined {
		return this.dofs.get(joint)?.actuator ?? this.followers.get(joint)?.actuator;
	}

	/** The joint of the solver that an object's body moves on and that no actuator drives, as a key on its slide (D210); nothing for one that stands or moves otherwise. */
	jointOfObject(object: string): string | undefined {
		const body = this.bodyOfObject.get(object);
		if (!body || body.role !== 'jointed') {
			return undefined;
		}
		for (const dof of this.dofs.values()) {
			if (dof.body === body.id && dof.actuator === undefined && dof.kind !== 'rotor') {
				return dof.name;
			}
		}
		return undefined;
	}

	/** The objects a joint's body holds that touch other bodies now, each with what it touches (D210). */
	touchingOfJoint(joint: string): readonly (readonly [string, string])[] {
		const dof = this.dofs.get(joint);
		const objects = new Set(dof ? this.bodies.find(each => each.id === dof.body)?.objects ?? [] : []);
		return this.touches().filter(touch => objects.has(touch.a) !== objects.has(touch.b) && (objects.has(touch.a) || objects.has(touch.b)) && touch.force > 0)
			.map(touch => objects.has(touch.a) ? [touch.a, touch.b] as const : [touch.b, touch.a] as const);
	}

	/**
	 * A person's push on an object for the next step (D210): a force in
	 * newtons along the world's directions at a point of the world, in
	 * millimetres, on the object's body. An object that stands, or that is
	 * placed, takes it as the ground does.
	 */
	pushObject(object: string, point: BaseHalfWorldVec3, force: BaseHalfWorldVec3): void {
		const body = this.bodyOfObject.get(object);
		if (body && (body.role === 'jointed' || body.role === 'free')) {
			this.solver.push(body.id, force, scaled(point, MM), undefined);
			// Where the point is on the body as it stood at the start, to find how far the push went in the step (D209).
			const pose = this.poses.get(body.id)!;
			this.pushes.push({ body: body.id, start: apply(inverse(matrixOfPose(pose.at, pose.turn)), point), before: point, force: Math.hypot(...force) });
		}
	}

	/**
	 * A person's hand that took an object's body at a point pulls that point
	 * toward a place for the next step (D217): the point as the world stood
	 * at the start and the place now, both in the world's millimetres. The
	 * hand holds the point as it holds a joint (D210): by a spring of
	 * `HAND_HERTZ`, critically damped, on what the body weighs at the point.
	 * Of a body that lies loose alone that is its mass, less as a pull there
	 * turns it about its centre. Of a body of a mechanism, one that joints
	 * hold to what stands or a loose body with the bodies on its joints, it
	 * is what the whole mechanism weighs there as it stands now, each
	 * joint's rotor with it; where joints hold it to what stands, the hand
	 * pulls along the ways they let the point go and no other.
	 * The hand gives no more than `most` newtons, and far from the place it
	 * comes no faster than `most` stops in the way that is left while it
	 * carries the weight of a free body. Answers the force the hand gives,
	 * in newtons, or nothing for a body that no hand moves.
	 */
	pullObject(object: string, point: BaseHalfWorldVec3, to: BaseHalfWorldVec3, most: number): BaseHalfWorldVec3 | undefined {
		const body = this.bodyOfObject.get(object);
		if (!body || (body.role !== 'jointed' && body.role !== 'free')) {
			return undefined;
		}
		const pose = this.poses.get(body.id)!;
		const move = matrixOfPose(pose.at, pose.turn);
		const now = apply(move, point);
		const way = scaled(minus(to, now), MM);
		const left = Math.hypot(...way);
		const speed = this.solver.velocityAt(body.id, scaled(now, MM));
		const omega = 2 * Math.PI * HAND_HERTZ;
		// A body that joints hold to what stands lets its point go only as they turn and slide, and at each the point weighs what the
		// joint moves: its body, what hangs from it, and its actuator's rotor. The hand's spring is on that, and pulls those ways alone.
		const mechanism = this.givenAtPoint(body.id, now);
		if (mechanism && !mechanism.loose) {
			const gives = mechanism.gives;
			// The ways the point can go, and what it weighs along each: the axes of that matrix, those along which it gives next to nothing left out.
			const { values, vectors } = symmetricAxes(gives);
			const least = Math.max(...values) * 1e-6;
			const free = [0, 1, 2].filter(index => values[index] > least && values[index] > 0);
			const within = (vector: BaseHalfWorldVec3, weigh: boolean): [number, number, number] => free.reduce<[number, number, number]>((sum, index) => {
				const share = dot(vector, vectors[index]) / (weigh ? values[index] : 1);
				return [sum[0] + share * vectors[index][0], sum[1] + share * vectors[index][1], sum[2] + share * vectors[index][2]];
			}, [0, 0, 0]);
			const ahead = within(way, false);
			const far = Math.hypot(...ahead);
			if (!(far > 0)) {
				// Held where no joint lets the point go toward the place, as on a hinge's line: no pull moves it.
				return [0, 0, 0];
			}
			const along = scaled(ahead, 1 / far);
			const fastest = Math.sqrt(2 * most / Math.hypot(...within(along, true)) * far);
			const wanted = scaled(along, Math.min(far * omega / 2, fastest));
			let pull = within(scaled(minus(wanted, within(speed, false)), 2 * omega), true);
			const size = Math.hypot(...pull);
			if (size > most) {
				pull = scaled(pull, most / size);
			}
			this.pushObject(object, now, pull);
			return pull;
		}
		// A loose body with the bodies on its joints is one mechanism in the hand, whichever of them it took.
		const whole = mechanism?.gives;
		const loose = mechanism?.loose ?? body;
		// What a force at the point gives the point of speed, for each newton second: of a body alone f / m + (I^-1 (r x f)) x r, the moments in their own axes.
		const arm = scaled(minus(now, apply(move, body.centre)), MM);
		const toOwn = inverse(matrixOfPose([0, 0, 0], body.axes)), toBody = inverse(move);
		const fromOwn = matrixOfPose([0, 0, 0], body.axes);
		const gives = (force: BaseHalfWorldVec3): [number, number, number] => {
			if (whole) {
				return [whole[0] * force[0] + whole[1] * force[1] + whole[2] * force[2], whole[3] * force[0] + whole[4] * force[1] + whole[5] * force[2], whole[6] * force[0] + whole[7] * force[1] + whole[8] * force[2]];
			}
			const own = turnBy(toOwn, turnBy(toBody, cross(arm, force)));
			const turns = turnBy(move, turnBy(fromOwn, [0, 1, 2].map(axis => body.moments[axis] > 0 ? own[axis] / body.moments[axis] : 0) as [number, number, number]));
			const turned = cross(turns, arm);
			return [force[0] / body.mass + turned[0], force[1] / body.mass + turned[1], force[2] / body.mass + turned[2]];
		};
		const columns = [gives([1, 0, 0]), gives([0, 1, 0]), gives([0, 0, 1])];
		// The force that gives the point a change of speed in a second: the inverse of those three, by their cross products.
		const [a, b, c] = columns;
		const volume = dot(a, cross(b, c));
		const rows = [scaled(cross(b, c), 1 / volume), scaled(cross(c, a), 1 / volume), scaled(cross(a, b), 1 / volume)];
		const forceFor = (change: BaseHalfWorldVec3): [number, number, number] => [dot(rows[0], change), dot(rows[1], change), dot(rows[2], change)];
		// The speed the spring wants of the point, half its frequency times the way, and no more than `most` stops in that way.
		let wanted = scaled(way, omega / 2);
		if (left > 0) {
			const along = scaled(way, 1 / left);
			// The most it slows the point along the way while it carries the body: |K^-1 (d along - g)| = most, solved for d. A body on a joint, or one heavier than the hand carries, has its weight on something else.
			const slowing = forceFor(along), carrying = loose.role === 'free' ? forceFor(scaled(this.gravity, -MM * loose.gravity)) : [0, 0, 0] as const;
			const heavy = Math.hypot(...carrying) >= most;
			const mixed = heavy ? 0 : dot(slowing, carrying), square = dot(slowing, slowing);
			const stops = (-mixed + Math.sqrt(mixed * mixed - square * ((heavy ? 0 : dot(carrying, carrying)) - most * most))) / square;
			const fastest = Math.sqrt(2 * stops * left);
			if (left * omega / 2 > fastest) {
				wanted = scaled(along, fastest);
			}
		}
		let force = forceFor(scaled(minus(wanted, speed), 2 * omega));
		const size = Math.hypot(...force);
		if (size > most) {
			force = scaled(force, most / size);
		}
		this.pushObject(object, now, force);
		return force;
	}

	/**
	 * What a force at a point of a body gives that point of speed, for each
	 * newton second, by rows (D217): J M^-1 J^T of the mechanism the body is
	 * of, as it stands now. The mechanism is the body that hangs from what
	 * stands, or the loose body, at the top of the body's joints, with every
	 * body that hangs from it. Its coordinates are its joints, and of a loose
	 * body its three moves and three turns besides; M is what the bodies
	 * weigh in those coordinates, each joint's rotor with it, and J how the
	 * point goes for each. Also the loose body, if it is one's. Nothing for a
	 * loose body that carries none, where a body has several joints, and
	 * where the bodies have no weight to work it out from.
	 */
	private givenAtPoint(body: number, now: BaseHalfWorldVec3): { readonly gives: number[]; readonly loose: IBody | undefined } | undefined {
		const jointOf = new Map<number, IDof>();
		for (const dof of this.dofs.values()) {
			if (dof.kind === 'rotor') {
				continue;
			}
			if (jointOf.has(dof.body)) {
				return undefined;
			}
			jointOf.set(dof.body, dof);
		}
		// Up from the body to the one whose joint hangs from what stands, or to the one that has no joint.
		let top = body, grounded = false;
		for (let steps = 0; ; steps++) {
			const own = jointOf.get(top);
			if (!own) {
				break;
			}
			if (own.from === undefined) {
				grounded = true;
				break;
			}
			if (steps > jointOf.size) {
				return undefined;
			}
			top = own.from;
		}
		const root = this.bodies.find(each => each.id === top);
		if (!root || (!grounded && root.role !== 'free')) {
			return undefined;
		}
		const below = (first: number): Set<number> => {
			const set = new Set<number>([first]);
			for (let grew = true; grew;) {
				grew = false;
				for (const dof of jointOf.values()) {
					if (dof.from !== undefined && set.has(dof.from) && !set.has(dof.body)) {
						set.add(dof.body);
						grew = true;
					}
				}
			}
			return set;
		};
		const all = below(top);
		if (!grounded && all.size === 1) {
			return undefined;
		}
		// Each body as it stands now: its mass, its centre in metres, and its moments about its centre, kg m^2, by rows.
		const parts = new Map<number, { readonly mass: number; readonly centre: [number, number, number]; readonly moments: number[] }>();
		for (const each of this.bodies) {
			const pose = all.has(each.id) ? this.poses.get(each.id) : undefined;
			if (!pose) {
				continue;
			}
			const move = matrixOfPose(pose.at, pose.turn), fromOwn = matrixOfPose([0, 0, 0], each.axes);
			const moments = [0, 0, 0, 0, 0, 0, 0, 0, 0];
			for (let axis = 0; axis < 3; axis++) {
				const along = turnBy(move, turnBy(fromOwn, [axis === 0 ? 1 : 0, axis === 1 ? 1 : 0, axis === 2 ? 1 : 0]));
				for (let row = 0; row < 3; row++) {
					for (let column = 0; column < 3; column++) {
						moments[row * 3 + column] += each.moments[axis] * along[row] * along[column];
					}
				}
			}
			parts.set(each.id, { mass: each.mass, centre: scaled(apply(move, each.centre), MM), moments });
		}
		// The coordinates: how fast each turns what it moves, and how a place of that goes, for a unit of it.
		const at = scaled(now, MM);
		const coordinates: { readonly turns: BaseHalfWorldVec3; readonly goes: (place: BaseHalfWorldVec3) => [number, number, number]; readonly moves: Set<number>; readonly least: number; readonly rotor: number }[] = [];
		for (const dof of jointOf.values()) {
			if (!all.has(dof.body)) {
				continue;
			}
			const from = dof.from === undefined ? undefined : this.poses.get(dof.from);
			const parent = from ? matrixOfPose(from.at, from.turn) : undefined;
			const axis = parent ? turnBy(parent, dof.axis) : dof.axis;
			const through = scaled(parent ? apply(parent, dof.point) : dof.point, MM);
			coordinates.push(dof.kind === 'hinge'
				? { turns: axis, goes: place => cross(axis, minus(place, through)), moves: below(dof.body), least: 1e-9, rotor: dof.rotor }
				: { turns: [0, 0, 0], goes: () => [axis[0], axis[1], axis[2]], moves: below(dof.body), least: 1e-6, rotor: dof.rotor });
		}
		if (!grounded) {
			for (let axis = 0; axis < 3; axis++) {
				const along: [number, number, number] = [axis === 0 ? 1 : 0, axis === 1 ? 1 : 0, axis === 2 ? 1 : 0];
				coordinates.push({ turns: [0, 0, 0], goes: () => along, moves: all, least: 0, rotor: 0 });
				coordinates.push({ turns: along, goes: place => cross(along, minus(place, at)), moves: all, least: 0, rotor: 0 });
			}
		}
		const count = coordinates.length;
		// M, with beside it J^T: three more columns, how the point goes for each coordinate.
		const rows: number[][] = [];
		for (let i = 0; i < count; i++) {
			const row = new Array<number>(count + 3).fill(0);
			for (let j = 0; j < count; j++) {
				for (const [id, part] of parts) {
					if (coordinates[i].moves.has(id) && coordinates[j].moves.has(id)) {
						const turned = coordinates[j].turns, m = part.moments;
						row[j] += part.mass * dot(coordinates[i].goes(part.centre), coordinates[j].goes(part.centre))
							+ dot(coordinates[i].turns, [m[0] * turned[0] + m[1] * turned[1] + m[2] * turned[2], m[3] * turned[0] + m[4] * turned[1] + m[5] * turned[2], m[6] * turned[0] + m[7] * turned[1] + m[8] * turned[2]]);
					}
				}
			}
			row[i] = Math.max(row[i] + coordinates[i].rotor, coordinates[i].least);
			const goes = coordinates[i].moves.has(body) ? coordinates[i].goes(at) : [0, 0, 0];
			row[count] = goes[0];
			row[count + 1] = goes[1];
			row[count + 2] = goes[2];
			rows.push(row);
		}
		const point = rows.map(row => [row[count], row[count + 1], row[count + 2]]);
		// M^-1 J^T, by taking each coordinate out of the rows after it, the largest left first.
		for (let i = 0; i < count; i++) {
			let largest = i;
			for (let k = i + 1; k < count; k++) {
				if (Math.abs(rows[k][i]) > Math.abs(rows[largest][i])) {
					largest = k;
				}
			}
			[rows[i], rows[largest]] = [rows[largest], rows[i]];
			const pivot = rows[i][i];
			if (!(Math.abs(pivot) > 0)) {
				return undefined;
			}
			for (let k = 0; k < count; k++) {
				if (k !== i && rows[k][i] !== 0) {
					const share = rows[k][i] / pivot;
					for (let column = i; column < count + 3; column++) {
						rows[k][column] -= share * rows[i][column];
					}
				}
			}
		}
		const gives = [0, 0, 0, 0, 0, 0, 0, 0, 0];
		for (let i = 0; i < count; i++) {
			for (let row = 0; row < 3; row++) {
				for (let column = 0; column < 3; column++) {
					gives[row * 3 + column] += point[i][row] * rows[i][count + column] / rows[i][i];
				}
			}
		}
		if (!gives.every(value => Number.isFinite(value))) {
			return undefined;
		}
		return { gives, loose: grounded ? undefined : root };
	}

	/** A hand lets go of a joint that it held at a value (D217): from the next step on the joint is the mechanism's alone. */
	letGo(joint: string): void {
		const dof = this.dofs.get(joint);
		if (dof && dof.held !== undefined) {
			dof.held = undefined;
			if (!dof.grip) {
				this.solver.motor(dof.joint, { position: 0, speed: 0, stiffness: 0, damping: 0, most: 0 });
			}
		}
	}

	// --- the step

	/** One step of the physics: each actuator's torque and motor with its belts' load, the belts' surfaces, the placed bodies, then the solver; and the joints taken. */
	step(): void {
		const dt = BASEHALF_WORLD_PHYSICS_STEP;
		// The motors of the joints a hand grips or holds. A joint's friction is the solver's, set with the joint (D209), which they pull against.
		for (const dof of this.dofs.values()) {
			if (dof.actuator !== undefined) {
				continue;
			}
			if (dof.grip) {
				// A person's grip, toward its path within its most (D210): the joint's motor, which its friction holds back (D209).
				this.solver.motor(dof.joint, dof.grip);
			} else if (dof.held !== undefined) {
				const target = this.placeOfMotor(dof, dof.held);
				const inertia = this.inertiaAt(dof);
				const omega = 2 * Math.PI * HAND_HERTZ;
				this.solver.motor(dof.joint, { position: target, speed: 0, stiffness: inertia * omega * omega, damping: 2 * inertia * omega, most: HAND_MOST });
			}
		}
		// Each belt's load from the step before, where its top is no body of the solver (it follows another joint of its actuator):
		// the friction the solver gave its top, along its travel, which its actuator's shaft turns against (D205). Such a belt stands
		// in the solver, so its load reaches the shaft through the run, a step after the solve that gave it. A belt whose top is its
		// actuator's rotor takes its load in the solve itself.
		this.beltLoads.clear();
		for (const contact of this.lastContacts) {
			const beltA = this.belts.find(belt => belt.shapes.has(contact.a)), beltB = this.belts.find(belt => belt.shapes.has(contact.b));
			const belt = beltA ?? beltB;
			if (!belt || (beltA && beltB) || belt.top !== undefined) {
				continue;
			}
			// Its top alone moves: a contact by a side is with a part that stands (D195).
			const fromBelt = beltA ? contact.normal : scaled(contact.normal, -1);
			if (dot(fromBelt, belt.up) < BELT_TOP) {
				continue;
			}
			// A contact's friction is that on its second shape, from its first.
			const onBelt = beltB ? contact.friction : scaled(contact.friction, -1);
			const follower = this.followers.get(belt.joint);
			const actuator = follower?.actuator ?? this.dofs.get(belt.joint)?.actuator;
			if (actuator !== undefined) {
				const per = follower?.per ?? this.shafts[actuator].drives.find(drive => drive.joint === belt.joint)!.per;
				this.beltLoads.set(actuator, (this.beltLoads.get(actuator) ?? 0) + dot(onBelt, belt.along) * per * MM / (2 * Math.PI));
			}
		}
		// A stepper's magnets (D253): -detent sin(steps x), x its rotor's angle from the nearest of their places of rest. They hold
		// it in the solver's motor row, as its coils do, stable at any inertia: a spring toward that place, as stiff as the sine is
		// over the way from it as the step starts, detent sin(steps x) / x, at most its detent. So it stands where the sine meets
		// its load; and since the sine over the way from a place grows less than the way, the spring pulls it back more than the
		// sine where it goes from the place and less where it comes back, and a rotor that swings gains no energy. A rotor whose
		// energy of motion and in them, J w^2 / 2 - (detent / steps) cos(steps x), is more than at the top between two places,
		// detent / steps, passes them, and over each full step they give back what they take. While it passes them its energy is
		// kept, and changes by what else does work on it; the step, which may pass several places, gives it the mean speed of its
		// energy over a full step, baseHalfWorldPassingSpeed, and the magnets do the work that takes. They catch it where its
		// energy comes to the barrier's, wherever between two places it is. Their pull on its speed within a full step is left
		// out (world-physics.md, a stepper).
		this.shafts.forEach((shaft, index) => {
			shaft.magnets = undefined;
			if (!shaft.detent) {
				return;
			}
			const { torque, steps } = shaft.detent;
			const speed = this.speedOf(shaft.dof) / shaft.ratio;
			const angle = shaft.dof.coordinate / shaft.ratio;
			const inertia = this.shaftInertia(index), barrier = torque / steps, motion = inertia * speed * speed / 2;
			const passing = shaft.passing;
			const energy = passing ? passing.energy + motion - passing.motion - passing.torque * (angle - passing.angle) : motion - barrier * Math.cos(steps * angle);
			if (energy > barrier && speed !== 0) {
				const given = inertia * (Math.sign(speed) * baseHalfWorldPassingSpeed(inertia, energy, barrier) - speed) / dt;
				shaft.passing = { energy, motion, angle, torque: given };
				shaft.torque += given;
				return;
			}
			shaft.passing = undefined;
			const place = Math.round(angle * steps / (2 * Math.PI)) * 2 * Math.PI / steps;
			const off = angle - place;
			const stiffness = Math.abs(steps * off) > 1e-9 ? torque * Math.sin(steps * off) / off : torque * steps;
			shaft.magnets = { position: place, speed: 0, stiffness, damping: 0, most: torque };
		});
		this.threadFrictions();
		for (const shaft of this.shafts) {
			const dof = shaft.dof;
			const motor = shaft.motor ?? shaft.magnets;
			const ratio = shaft.ratio;
			if (motor) {
				// The solver has a hinge's angle within a half turn either way and takes a motor's place within a turn of it: the place goes to
				// it less the whole turns the hinge has made, as far from that angle as it is from the hinge's angle taken past a turn.
				const turns = dof.kind === 'hinge' ? 2 * Math.PI * Math.round(dof.coordinate / (2 * Math.PI)) : 0;
				this.solver.motor(dof.joint, { position: motor.position * ratio - turns, speed: motor.speed * ratio, stiffness: motor.stiffness / (ratio * ratio), damping: motor.damping / (ratio * ratio), most: Math.abs(motor.most / ratio) });
			} else {
				this.solver.motor(dof.joint, { position: 0, speed: 0, stiffness: 0, damping: 0, most: 0 });
			}
			// A torque on the shaft, and its belts' load, as a force of its joint.
			const load = this.beltLoads.get(this.shafts.indexOf(shaft)) ?? 0;
			const force = (shaft.torque + load) / ratio;
			if (dof.kind !== 'rotor' && dof.armature > 0) {
				// The motor turns its rotor, the joint's armature, which turns the joint: the two bodies take the reaction
				// through the armature, as the gear and the motor's case pass it (D209).
				if (force !== (this.armatureTorques.get(dof.joint) ?? 0)) {
					this.solver.armatureTorque(dof.joint, force);
					this.armatureTorques.set(dof.joint, force);
				}
			} else if (force !== 0) {
				this.pushJoint(dof, force);
			}
		}
		// Each belt's top moves at its surface's speed (D205). A belt whose top is a body of the solver slides with it, and its other
		// faces, which ride the same body, are given its speed back, so that they stand; another belt's top is given the speed of its
		// surface as the step starts, its joint's speed along its travel, which the solver's contacts of its top take as the speed
		// of the belt's surface. The solver's friction carries what touches the top toward that speed.
		for (const belt of this.belts) {
			const speed = this.speed(belt.joint) * MM;
			for (const shape of belt.shapes) {
				if (belt.top !== undefined) {
					this.solver.surface(shape, scaled(belt.along, -speed), scaled(belt.up, -1), -BELT_TOP);
				} else {
					this.solver.surface(shape, scaled(belt.along, speed), belt.up, BELT_TOP);
				}
			}
		}
		// The placed bodies stand where their placements put them at the joints' values at the end of the step.
		const ahead = new Map(this.values);
		for (const [name, value] of this.values) {
			if (this.moves(name)) {
				ahead.set(name, value + this.speed(name) * dt);
			}
		}
		for (const body of this.placedBodies) {
			const move = then(inverse(body.placed!.start), baseHalfWorldWrittenPlaceMatrix(body.placed!.placement, baseHalfWorldValueAt(this.world, ahead)));
			const pose = poseOfMatrix(move);
			this.solver.place(body.id, pose);
			this.placedMoves.set(body.id, move);
		}
		if (this.gears.length > 0) {
			this.teethSubsteps();
		}
		// How each body moves as the step begins: what two bodies that first touch in the step met at (D209).
		const motion = new Map<number, { readonly centre: BaseHalfWorldVec3; readonly linear: BaseHalfWorldVec3; readonly angular: BaseHalfWorldVec3 }>();
		for (const body of this.bodies) {
			if (body.role !== 'fixed') {
				const pose = this.poses.get(body.id)!;
				const velocity = this.solver.velocity(body.id);
				motion.set(body.id, { centre: apply(matrixOfPose(pose.at, pose.turn), body.centre), linear: scaled(velocity.linear, 1 / MM), angular: velocity.angular });
			}
		}
		this.motionBefore = motion;
		// The joints a hand grips or holds, where each stands as the step begins, with the most its motor gives (D209, D210).
		const handBefore = [...this.dofs.values()].filter(dof => dof.actuator === undefined && (dof.grip || dof.held !== undefined))
			.map(dof => [dof, dof.coordinate, dof.grip ? dof.grip.most : HAND_MOST] as const);
		this.solver.step();
		for (const shaft of this.shafts) {
			shaft.torque = 0;
		}
		this.lastContacts = this.solver.contacts();
		this.cachedTouches = undefined;
		for (const body of this.bodies) {
			if (body.role !== 'fixed') {
				this.poses.set(body.id, this.solver.pose(body.id));
			}
		}
		// The joints from the bodies: a slide's move along its axis, a hinge's turn about it taken past a turn, a rotor's slide.
		for (const dof of this.dofs.values()) {
			const before = dof.coordinate;
			dof.coordinate = this.coordinateOf(dof);
			dof.speed = (dof.coordinate - before) / dt;
			this.values.set(dof.name, this.startOf(dof.name) + dof.coordinate / dof.rate);
		}
		for (const follower of this.followers.values()) {
			const angle = this.shaft(follower.actuator).angle;
			this.values.set(follower.name, this.startOf(follower.name) + follower.per * angle / (2 * Math.PI));
		}
		// The placed bodies where their placements put them at the joints' values now: the solver took each through the step toward
		// where the joints were bound at its start, which a joint that stopped in the step is not at.
		if (this.placedBodies.length > 0) {
			const now = baseHalfWorldValueAt(this.world, this.values);
			for (const body of this.placedBodies) {
				const move = then(inverse(body.placed!.start), baseHalfWorldWrittenPlaceMatrix(body.placed!.placement, now));
				this.placedMoves.set(body.id, move);
			}
		}
		this.workFromOutside(dt, handBefore);
	}

	/**
	 * What could have come into the world from outside it in the step (D209),
	 * at the most: a placed body's push and friction on what it touches times
	 * its speed there; the friction on a belt whose surface's speed is given
	 * times that speed; a hand's most force on a joint it grips or holds times
	 * how far the joint went; and the force of a hand's push times how far its
	 * point went (D210).
	 */
	private workFromOutside(dt: number, hand: readonly (readonly [IDof, number, number])[]): void {
		for (const contact of this.lastContacts) {
			for (const shape of [contact.a, contact.b]) {
				const object = this.objectOfShape[shape];
				const body = object !== undefined ? this.bodyOfObject.get(object) : undefined;
				if (body?.role === 'placed') {
					const speed = Math.hypot(...this.solver.velocityAt(body.id, contact.point));
					this.outside += (contact.force + Math.hypot(...contact.friction)) * speed * dt;
				}
			}
			const belt = this.belts.find(each => each.top === undefined && (each.shapes.has(contact.a) || each.shapes.has(contact.b)));
			if (belt) {
				this.outside += Math.hypot(...contact.friction) * Math.abs(this.speed(belt.joint)) * MM * dt;
			}
		}
		for (const [dof, before, most] of hand) {
			this.outside += most * Math.abs(dof.coordinate - before);
		}
		for (const push of this.pushes) {
			const pose = this.poses.get(push.body)!;
			this.outside += push.force * Math.hypot(...minus(apply(matrixOfPose(pose.at, pose.turn), push.start), push.before)) * MM;
		}
		this.pushes = [];
	}

	/** The most work from outside the world so far, in joules (D209): what a placed body, a belt's given speed, or a hand could have done on it. */
	get workDoneFromOutside(): number {
		return this.outside;
	}

	/**
	 * The energy of what moves now, in joules (D209): `kinetic`, each moving
	 * body's, its centre's speed and its turn, and each rotor's, an armature's
	 * at its joint's speed and a rotor's own body's at its shaft's; and
	 * `potential`, each moving body's height in gravity's field and each
	 * spring's, by Hooke. What moves can gather no more kinetic energy than its
	 * actuators, its placed bodies, a belt's given speed, and a hand put into
	 * it, and its potential energy gave up.
	 */
	energy(): { readonly kinetic: number; readonly potential: number } {
		const g = scaled(this.gravity, MM);
		let kinetic = 0, potential = 0;
		for (const body of this.bodies) {
			if (body.role !== 'jointed' && body.role !== 'free') {
				continue;
			}
			const pose = this.poses.get(body.id)!;
			const velocity = this.solver.velocity(body.id);
			kinetic += 0.5 * body.mass * dot(velocity.linear, velocity.linear);
			const frame = matrixOfPose([0, 0, 0], multiplyQuaternions(pose.turn, body.axes));
			for (let index = 0; index < 3; index++) {
				const along = frame[index] * velocity.angular[0] + frame[4 + index] * velocity.angular[1] + frame[8 + index] * velocity.angular[2];
				kinetic += 0.5 * body.moments[index] * along * along;
			}
			potential -= body.mass * body.gravity * dot(g, scaled(apply(matrixOfPose(pose.at, pose.turn), body.centre), MM));
		}
		for (const dof of this.dofs.values()) {
			if (dof.armature > 0) {
				const speed = this.speedOf(dof);
				kinetic += 0.5 * dof.armature * speed * speed;
			}
		}
		for (const shaft of this.shafts) {
			if (shaft.dof.kind === 'rotor') {
				const turning = this.speedOf(shaft.dof) / shaft.ratio;
				kinetic += 0.5 * shaft.actuator.rotor * turning * turning;
			}
		}
		for (const spring of this.springs()) {
			const given = this.world.springs?.find(each => each.path === spring.name);
			if (given) {
				const stretch = spring.length - given.length;
				potential += 0.5 * given.rate * stretch * stretch * MM;
			}
		}
		return { kinetic, potential };
	}

	/** What the moving bodies weigh together, in kilograms: those that joints move and those that lie loose (D209). */
	get movingMass(): number {
		return this.bodies.filter(body => body.role === 'jointed' || body.role === 'free').reduce((sum, body) => sum + body.mass, 0);
	}

	/**
	 * Each moving body's kinetic energy now, the most first, in joules (D209):
	 * by its first object, with its centre's speed in millimetres a second and
	 * the joints that move it.
	 */
	kineticEnergies(): readonly { readonly object: string; readonly energy: number; readonly speed: number; readonly joints: readonly string[] }[] {
		const found: { readonly object: string; readonly energy: number; readonly speed: number; readonly joints: readonly string[] }[] = [];
		for (const body of this.bodies) {
			if (body.role !== 'jointed' && body.role !== 'free') {
				continue;
			}
			const pose = this.poses.get(body.id)!;
			const velocity = this.solver.velocity(body.id);
			const frame = matrixOfPose([0, 0, 0], multiplyQuaternions(pose.turn, body.axes));
			let energy = 0.5 * body.mass * dot(velocity.linear, velocity.linear);
			for (let index = 0; index < 3; index++) {
				const along = frame[index] * velocity.angular[0] + frame[4 + index] * velocity.angular[1] + frame[8 + index] * velocity.angular[2];
				energy += 0.5 * body.moments[index] * along * along;
			}
			const joints = [...this.dofs.values()].filter(dof => dof.body === body.id && dof.kind !== 'rotor').map(dof => dof.name);
			found.push({ object: body.objects[0], energy, speed: Math.hypot(...velocity.linear) / MM, joints });
		}
		// A body with no number first, then the most.
		const valueOf = (energy: number) => Number.isFinite(energy) ? energy : Infinity;
		return found.sort((one, other) => valueOf(other.energy) - valueOf(one.energy) || 0);
	}

	/**
	 * How fast two objects that touch after the last step were closing along
	 * the line of their contact as the step began, in millimetres a second
	 * (D209): each one's speed at the contact's point, its centre's and its
	 * turn's, the first less the second along the line from the first toward
	 * the second; 0 for two that were parting.
	 */
	approachSpeed(touch: IBaseHalfWorldPhysicsTouch): number {
		const speedOf = (object: string): BaseHalfWorldVec3 => {
			const body = this.bodyOfObject.get(object);
			const motion = body ? this.motionBefore.get(body.id) : undefined;
			if (!motion) {
				return [0, 0, 0];
			}
			const turning = cross(motion.angular, minus(touch.point, motion.centre));
			return [motion.linear[0] + turning[0], motion.linear[1] + turning[1], motion.linear[2] + turning[2]];
		};
		return Math.max(0, dot(minus(speedOf(touch.a), speedOf(touch.b)), touch.normal));
	}

	private startOf(joint: string): number {
		return this.world.parameters.get(joint) ?? 0;
	}

	/** A joint's coordinate in the solver now, from where its bodies stand. */
	/**
	 * A joint's speed in the solver's coordinate as its bodies move now (D224):
	 * a rotor's slide's speed, a slide's body against its parent along the axis
	 * as the parent stands, a hinge's turn rate against its parent's about it.
	 * The world's energy is taken by it: how far a joint went in the last step
	 * over the step's time, which the boards and the report take as its speed,
	 * is its speed half a step ago.
	 */
	private speedOf(dof: IDof): number {
		const body = this.solver.pose(dof.body);
		const parent = dof.from === undefined ? undefined : this.solver.pose(dof.from);
		if (dof.kind === 'rotor') {
			const linear = this.solver.velocity(dof.body).linear;
			return dof.axis[0] === 1 ? linear[0] : dot(linear, dof.axis);
		}
		const axis = parent ? turnBy(matrixOfPose([0, 0, 0], parent.turn), dof.axis) : dof.axis;
		if (dof.kind === 'slide') {
			// The joint's point as the body carries it, and how fast the body and its parent each move there.
			const at = scaled(apply(matrixOfPose(body.at, body.turn), dof.point), MM);
			const own = this.solver.velocityAt(dof.body, at);
			return dot(dof.from === undefined ? own : minus(own, this.solver.velocityAt(dof.from, at)), axis);
		}
		const own = this.solver.velocity(dof.body).angular;
		return dot(dof.from === undefined ? own : minus(own, this.solver.velocity(dof.from).angular), axis);
	}

	private coordinateOf(dof: IDof): number {
		const body = this.solver.pose(dof.body);
		const parent = dof.from === undefined ? undefined : this.solver.pose(dof.from);
		if (dof.kind === 'rotor') {
			// Along its slide: a rotor's own along x, a belt's top along its travel (D205).
			return dof.axis[0] === 1 ? body.at[0] : dot(body.at, dof.axis);
		}
		if (dof.kind === 'slide') {
			// parent^-1 · body: how the joint's point, the body's centre, moved in the frame its parent had at the start, along the
			// axis it had then. The origin of the body's frame lies where the world's was, often far from the body: a turn of a
			// thousandth of a radian that a push gives the body within the give of its joint moved that origin by a tenth of a
			// millimetre, and a pusher read 312 rpm for a step of its motor's 200 (D195).
			const move = parent ? multiplyMatrices(inverse(matrixOfPose(parent.at, parent.turn)), matrixOfPose(body.at, body.turn)) : matrixOfPose(body.at, body.turn);
			return dot(minus(apply(move, dof.point), dof.point), dof.axis) * MM;
		}
		// A hinge's turn: the body's turn against its parent's, about the axis as the parent stands now, taken past a turn.
		const axis = parent ? turnBy(matrixOfPose([0, 0, 0], parent.turn), dof.axis) : dof.axis;
		const angle = angleBetween(parent ? parent.turn : [0, 0, 0, 1], body.turn, axis);
		let change = angle - dof.lastAngle;
		if (change > Math.PI) {
			change -= 2 * Math.PI;
		} else if (change < -Math.PI) {
			change += 2 * Math.PI;
		}
		dof.lastAngle = angle;
		return dof.coordinate + change;
	}

	/** The inertia a joint's body has along its own coordinate, as its solver's mass or its moment about its axis would be, at the least a gram's. */
	/** What a joint moves, as its coordinate has it: the moment of its body about a hinge, its own about its centre and its mass's at its reach, or its mass along a slide. */
	private inertiaAt(dof: IDof): number {
		const body = this.bodies.find(each => each.id === dof.body);
		const mass = body?.mass ?? LINK_LEAST;
		if (dof.kind === 'hinge') {
			const reach = Math.hypot(...cross(minus(body?.centre ?? dof.point, dof.point), dof.axis)) * MM;
			let own = 0;
			if (body) {
				// Its principal moments, each by the square of its axis's share of the hinge's.
				const frame = matrixOfPose([0, 0, 0], body.axes);
				for (let index = 0; index < 3; index++) {
					const along = frame[index] * dof.axis[0] + frame[4 + index] * dof.axis[1] + frame[8 + index] * dof.axis[2];
					own += body.moments[index] * along * along;
				}
			}
			return Math.max(own + mass * reach * reach, 1e-9);
		}
		return Math.max(mass, 1e-6);
	}

	/** The inertia an actuator's shaft turns, in kg·m^2: its rotor's, and what its joint moves, as the shaft has them. */
	shaftInertia(actuator: number): number {
		let inertia = this.shaftInertias.get(actuator);
		if (inertia === undefined) {
			const shaft = this.shafts[actuator];
			// A rotor's own body is its rotor; a joint's is what it moves, with its rotor where the body holds it, and its armature,
			// the rotor where the joint holds it (D209).
			inertia = shaft.dof.kind === 'rotor' ? Math.max(shaft.actuator.rotor, 1e-9) : (this.inertiaAt(shaft.dof) + shaft.dof.armature) * shaft.ratio * shaft.ratio;
			this.shaftInertias.set(actuator, inertia);
		}
		return inertia;
	}

	/** A force of a joint's own coordinate: along a slide or about a hinge, on its body and back on the one it hangs from. */
	private pushJoint(dof: IDof, force: number): void {
		if (dof.kind === 'rotor') {
			this.solver.push(dof.body, dof.axis[0] === 1 ? [force, 0, 0] : scaled(dof.axis, force), undefined, undefined);
			return;
		}
		// The axis as the body it hangs from stands now.
		const parent = dof.from === undefined ? undefined : this.solver.pose(dof.from);
		const axis = parent ? turnBy(matrixOfPose([0, 0, 0], parent.turn), dof.axis) : dof.axis;
		if (dof.kind === 'slide') {
			this.solver.push(dof.body, scaled(axis, force), undefined, undefined);
			if (dof.from !== undefined) {
				this.solver.push(dof.from, scaled(axis, -force), undefined, undefined);
			}
		} else {
			this.solver.push(dof.body, [0, 0, 0], undefined, scaled(axis, force));
			if (dof.from !== undefined) {
				this.solver.push(dof.from, [0, 0, 0], undefined, scaled(axis, -force));
			}
		}
	}

	// --- the bodies

	private cachedTouches: IBaseHalfWorldPhysicsTouch[] | undefined;

	/** The objects that touch after the last step, each pair once, in the order of the shapes. */
	touches(): readonly IBaseHalfWorldPhysicsTouch[] {
		if (this.cachedTouches) {
			return this.cachedTouches;
		}
		const touches: IBaseHalfWorldPhysicsTouch[] = [];
		for (const contact of this.lastContacts) {
			const a = this.objectOfShape[contact.a], b = this.objectOfShape[contact.b];
			if (a === undefined || b === undefined || a === b) {
				continue;
			}
			touches.push({ a, b, force: contact.force, normal: contact.normal, point: scaled(contact.point, 1 / MM), depth: contact.depth / MM });
		}
		this.cachedTouches = touches;
		return touches;
	}

	/** How an object moved from where it stood at the start, as a turn and a move in millimetres: the identity for one that stands. */
	move(object: string): BaseHalfWorldPhysicsMatrix {
		const body = this.bodyOfObject.get(object);
		if (body && body.role !== 'fixed') {
			const placed = this.placedMoves.get(body.id);
			if (placed) {
				return placed;
			}
			const pose = this.poses.get(body.id)!;
			return matrixOfPose(pose.at, pose.turn);
		}
		const ghost = this.ghosts.find(each => each.object === object);
		if (ghost) {
			return then(inverse(ghost.start), baseHalfWorldWrittenPlaceMatrix(ghost.placement, baseHalfWorldValueAt(this.world, this.values)));
		}
		return IDENTITY;
	}

	/**
	 * Where an object's body is now (D195): the centre of its mass in the
	 * world's millimetres, and how it turned from where it stood at the start,
	 * as a turn about an axis: a vector along the axis as long as the angle in
	 * degrees, from 0 to 180.
	 */
	placeOf(object: string): { readonly centre: [number, number, number]; readonly turn: [number, number, number] } {
		const body = this.bodyOfObject.get(object);
		const move = this.move(object);
		const centre = apply(move, body && body.role !== 'fixed' ? body.centre : apply(this.startOfObject(object), [0, 0, 0]));
		const q = quaternionOfMatrix(move);
		const sine = Math.hypot(q[0], q[1], q[2]);
		let angle = 2 * Math.atan2(sine, q[3]);
		if (angle > Math.PI) {
			angle -= 2 * Math.PI;
		}
		const by = sine > 1e-12 ? angle * 180 / Math.PI / sine : 0;
		return { centre, turn: [q[0] * by, q[1] * by, q[2] * by] };
	}

	/** The objects fixed to an object's body, each on it or on one fixed to it, in the order of the file (D195). */
	partsOf(object: string): readonly string[] {
		const body = this.bodyOfObject.get(object);
		return body ? body.objects.filter(name => name !== object) : [];
	}

	/** Where an object stood at the start: its placement then. */
	startOfObject(object: string): BaseHalfWorldPhysicsMatrix {
		return this.starts.get(object) ?? IDENTITY;
	}

	/** Where an object's point is now, the point in the object's own coordinates, in the world's millimetres. */
	pointOf(object: string, point: BaseHalfWorldVec3): [number, number, number] {
		return apply(this.move(object), apply(this.startOfObject(object), point));
	}

	/** An object's turn now, the matrix of its own coordinates in the world: by which a direction of its own is turned. */
	turnOfObject(object: string): BaseHalfWorldPhysicsMatrix {
		return then(this.startOfObject(object), this.move(object));
	}

	/** The velocity of an object's body: its linear velocity at a point of the world, in millimetres a second, and its turn rate in radians a second. */
	velocityOf(object: string, at: BaseHalfWorldVec3): { readonly linear: BaseHalfWorldVec3; readonly angular: BaseHalfWorldVec3 } {
		const body = this.bodyOfObject.get(object);
		if (!body || body.role === 'fixed') {
			return { linear: [0, 0, 0], angular: [0, 0, 0] };
		}
		const linear = this.solver.velocityAt(body.id, scaled(at, MM));
		return { linear: scaled(linear, 1 / MM), angular: this.solver.velocity(body.id).angular };
	}

	/** The pull of gravity, in millimetres per second squared. */
	get gravityOfWorld(): BaseHalfWorldVec3 {
		return this.gravity;
	}

	/**
	 * Where a ray from a point of the world along a direction first meets a
	 * body other than the object's own, within `most` millimetres: its
	 * distance, and the object it meets. It passes the shapes of the object's
	 * body where that moves, and the object's own shapes where it stands,
	 * since every object that stands is a shape of the one ground.
	 */
	ray(object: string, from: BaseHalfWorldVec3, toward: BaseHalfWorldVec3, most: number): { readonly distance: number; readonly object: string } | undefined {
		const body = this.bodyOfObject.get(object);
		const passes = !body ? [] : body.role === 'fixed' ? body.shapes.filter(shape => this.objectOfShape[shape] === object) : body.shapes;
		const hit = this.solver.ray(scaled(from, MM), unit(toward), most * MM, passes);
		const met = hit ? this.objectOfShape[hit.shape] : undefined;
		return hit && met !== undefined ? { distance: hit.distance / MM, object: met } : undefined;
	}

	/** The mass of an object's body in kilograms, or nothing for one that does not move. */
	massOf(object: string): number | undefined {
		const body = this.bodyOfObject.get(object);
		return body && body.role !== 'fixed' && body.role !== 'placed' ? body.mass : undefined;
	}

	/** The state of the solver as bytes. */
	snapshot(): Uint8Array {
		return this.solver.snapshot();
	}

	dispose(): void {
		this.solver.dispose();
	}
}

/** `b` first, then `a`: the product a · b of two moves. */
function multiplyMatrices(a: BaseHalfWorldPhysicsMatrix, b: BaseHalfWorldPhysicsMatrix): number[] {
	return then(b, a);
}

/** The worked-out value of a number as its file writes it, for a placement. */
export type BaseHalfWorldPhysicsValue = (written: BaseHalfWorldWritten) => number;
