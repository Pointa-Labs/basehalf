/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The one module of BaseHalf that Rapier is reached through (The physics of a
// running world, "The engine and where it is"): rigid bodies, their shapes,
// hinges and slides, and a fixed step, behind the interface of src/. It is
// built into one file that runs in Node and in a worker of a window alike,
// with Rapier's WebAssembly within it, and it asks no network. Rapier is
// BaseHalf's own build of its source, the one that is deterministic across
// machines (D201, "Rapier, built from its source").

import RAPIER from './rapier/rapier.js';
import type { BaseHalfPhysicsShape, BaseHalfPhysicsVec3, IBaseHalfPhysicsBodyDesc, IBaseHalfPhysicsContact, IBaseHalfPhysicsJointDesc, IBaseHalfPhysicsMotor, IBaseHalfPhysicsPose, IBaseHalfPhysicsSpringDesc, IBaseHalfPhysicsVelocity, IBaseHalfPhysicsWorld, IBaseHalfPhysicsWorldOptions, IBaseHalfWorldPhysicsEngine } from '../../../src/vs/platform/basehalfWorlds/common/basehalfWorldPhysicsEngine.js';

/**
 * The solver's units of length in a metre (D199): Rapier works in
 * millimetres, while the world is given and answers in SI, converted here
 * alone. Rapier's test of two convex shapes holds tolerances of a fixed size
 * in its own unit: with lengths in metres it found convex pieces of a few
 * millimetres where they were not (D198), teeth 0.1 mm apart 1.2 mm in each
 * other and cubes of 3 to 16 mm sunk, thrown, or fallen through, and in
 * millimetres it finds them where they are. Masses stay in kilograms, so in
 * the solver a force is in millinewtons and a torque in micronewton-metres.
 */
const SCALE = 1000;
/** Two shapes touch where they lie within this of each other, in metres: a contact that Rapier foresees farther apart carries nothing yet. */
const TOUCHING = 1e-5;
/** The penetration of contacts that the solver leaves, as a share of the machine's length unit: Rapier's own share of its unit. */
const ALLOWED_ERROR = 0.001;
/**
 * A contact breaks loose, and slides with its dynamic friction, once it has
 * slipped this far since it last stood, in metres (D197): the pre-sliding
 * slip of a dry contact, some micrometres; a contact Rapier has just made
 * slips one or two while it settles.
 */
const BREAK_LOOSE = 1e-5;
/** A contact stands while it slips slower than this, in metres a second: Rapier lets one at rest creep some tenths of a micrometre a second. */
const STILL = 1e-5;

const vector = (value: BaseHalfPhysicsVec3) => ({ x: value[0], y: value[1], z: value[2] });
/** A vector of the world in the solver's units: a length, a speed, or a force times `SCALE`, a torque times its square. */
const toSolver = (value: BaseHalfPhysicsVec3, by = SCALE) => ({ x: value[0] * by, y: value[1] * by, z: value[2] * by });
/** A vector of the solver back in SI. */
const fromSolver = (value: { readonly x: number; readonly y: number; readonly z: number }, by = SCALE): [number, number, number] => [value.x / by, value.y / by, value.z / by];
const scaledPoints = (points: Float32Array) => points.map(each => each * SCALE);

/** A shape of the world as the solver takes it, its lengths in the solver's units. */
function solverShape(shape: BaseHalfPhysicsShape): RAPIER.ColliderDesc | null {
	switch (shape.kind) {
		// A mesh's triangles share their corners, and its flat faces have no edges inside them that a body bumps on as it slides over.
		case 'mesh': return RAPIER.ColliderDesc.trimesh(scaledPoints(shape.vertices), shape.triangles, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES);
		case 'hull': return RAPIER.ColliderDesc.convexHull(scaledPoints(shape.points));
		case 'pieces': return RAPIER.ColliderDesc.convexDecomposition(scaledPoints(shape.vertices), shape.triangles);
		case 'ball': return RAPIER.ColliderDesc.ball(shape.radius * SCALE).setTranslation(shape.middle[0] * SCALE, shape.middle[1] * SCALE, shape.middle[2] * SCALE);
		case 'box': return RAPIER.ColliderDesc.cuboid(shape.half[0] * SCALE, shape.half[1] * SCALE, shape.half[2] * SCALE).setTranslation(shape.middle[0] * SCALE, shape.middle[1] * SCALE, shape.middle[2] * SCALE).setRotation({ x: shape.turn[0], y: shape.turn[1], z: shape.turn[2], w: shape.turn[3] });
		case 'cylinder': return RAPIER.ColliderDesc.cylinder(shape.half * SCALE, shape.radius * SCALE).setTranslation(shape.middle[0] * SCALE, shape.middle[1] * SCALE, shape.middle[2] * SCALE).setRotation({ x: shape.turn[0], y: shape.turn[1], z: shape.turn[2], w: shape.turn[3] });
	}
}

type Vec = [number, number, number];
const sub = (a: { readonly x: number; readonly y: number; readonly z: number }, b: { readonly x: number; readonly y: number; readonly z: number }): Vec => [a.x - b.x, a.y - b.y, a.z - b.z];
const dot3 = (a: readonly number[], b: readonly number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross3 = (a: readonly number[], b: readonly number[]): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scale3 = (a: readonly number[], by: number): Vec => [a[0] * by, a[1] * by, a[2] * by];

/** The surface of a shape: its static and its dynamic coefficient, and how Rapier combines them with another's. */
interface ISurface {
	readonly friction: number;
	readonly sliding: number;
	/** A copy for a pair's friction, whose coefficients multiply the other side's. */
	readonly multiply?: boolean;
	/** A belt's, whose friction the run gives itself. */
	readonly gripless?: boolean;
}

/** A spring in the solver's units, its points in the coordinates of its bodies. */
interface ISpring {
	readonly from: number | undefined;
	readonly body: number;
	readonly fromAt: Vec;
	readonly bodyAt: Vec;
	readonly rate: number;
	readonly length: number;
	readonly damping: number;
}

/** A point turned by a unit quaternion. */
function rotate(q: { readonly x: number; readonly y: number; readonly z: number; readonly w: number }, p: { readonly x: number; readonly y: number; readonly z: number }): [number, number, number] {
	// t = 2 q × p, p' = p + w t + q × t.
	const tx = 2 * (q.y * p.z - q.z * p.y), ty = 2 * (q.z * p.x - q.x * p.z), tz = 2 * (q.x * p.y - q.y * p.x);
	return [p.x + q.w * tx + (q.y * tz - q.z * ty), p.y + q.w * ty + (q.z * tx - q.x * tz), p.z + q.w * tz + (q.x * ty - q.y * tx)];
}

class World implements IBaseHalfPhysicsWorld {

	private world: RAPIER.World;
	private bodies: RAPIER.RigidBody[] = [];
	private colliders: RAPIER.Collider[] = [];
	/** The shape of each collider, by its handle. */
	private readonly shapeOf = new Map<number, number>();
	/** The body of each shape. */
	private readonly bodyOfShape: number[] = [];
	private joints: RAPIER.UnitImpulseJoint[] = [];
	/** The body the world's joints hang from, made with the first of them. */
	private anchor: RAPIER.RigidBody | undefined;
	/** The pairs of shapes that never touch: for each shape's handle, the handles of those it does not touch. */
	private readonly apartPairs = new Map<number, Set<number>>();
	/** Each shape's description, by which a copy of it is made for a pair's friction. */
	private readonly descs: RAPIER.ColliderDesc[] = [];
	/**
	 * The copies of shapes that touch with a pair's friction (D195): for each
	 * copy's handle, its pair, its side of the pair, and the handle of the
	 * shape it copies. A copy touches the copies of the other side of its pair
	 * alone, and the two shapes it stands for touch only so.
	 */
	private readonly copies = new Map<number, { readonly pair: number; readonly side: 0 | 1; readonly of: number }>();
	/** For each shape's handle, the handles of the shapes it touches by copies of the two, with their pair's friction. */
	private readonly paired = new Map<number, Set<number>>();
	/** The handles of each shape's copies, by its place. */
	private readonly copiesOfShape = new Map<number, number[]>();
	private pairs = 0;
	/** The bodies pushed for the next step, whose forces go after it. */
	private readonly pushed = new Set<RAPIER.RigidBody>();
	/** Of the moving bodies, the shapes, by which the shapes that touch are found. */
	private moving: RAPIER.Collider[] = [];
	private readonly share: number;
	private readonly hooks: RAPIER.PhysicsHooks;
	/** The solver's events of the forces of contacts in a step, which hold the force of every pair, those with a mesh of triangles among them. */
	private readonly events = new RAPIER.EventQueue(true);
	/** The force of each pair of shapes in the last step, by the pair of their colliders: a vector of the world in the solver's millinewtons, from the lower shape toward the higher. */
	private forces = new Map<string, readonly [number, number, number]>();
	/** Each shape's surface, by its collider's handle (D197). */
	private readonly surfaces = new Map<number, ISurface>();
	/** The shapes that slide with less friction than they stick with, whose contacts the run gives the difference (D197). */
	private corrected: RAPIER.Collider[] = [];
	/** The substeps each body asks for its island, by its handle, where it asks more than the world's (D197). */
	private readonly ownSubsteps = new Map<number, number>();
	/** Whether each joint is a slide, whose travel is a length, or a hinge, whose travel is an angle. */
	private readonly slides: boolean[] = [];
	/** The substeps of the island of each body after the last step, by its handle, where they are more than the world's. */
	private islandSubsteps = new Map<number, number>();
	private readonly springs: ISpring[] = [];
	/** How far each pair of shapes that slides with less friction than it sticks with has slipped since it last stood, in the solver's millimetres, by the pair. */
	private slipped = new Map<string, number>();
	/** What the contacts of the last step leave to be given in the next: forces at points and torques, on bodies by their handles. */
	private pending: { readonly body: number; readonly force?: Vec; readonly at?: Vec; readonly torque?: Vec }[] = [];

	constructor(private readonly options: IBaseHalfPhysicsWorldOptions) {
		this.world = new RAPIER.World(toSolver(options.gravity));
		this.configure();
		// Rapier's impulses of a contact over a step add up to its force over the step and a share more for its last
		// substep: measured on bodies at rest, pressed, and on a slope, the force times (n + 1) / n for n substeps.
		this.share = options.substeps / (options.substeps + 1);
		this.hooks = {
			filterContactPair: (one, other) => {
				const a = this.copies.get(one), b = this.copies.get(other);
				if (a || b) {
					// A pair's copies touch the other side's alone, where the shapes they stand for are not kept apart.
					return a && b && a.pair === b.pair && a.side !== b.side && !this.apartPairs.get(a.of)?.has(b.of) ? RAPIER.SolverFlags.COMPUTE_IMPULSE : null;
				}
				return this.apartPairs.get(one)?.has(other) || this.paired.get(one)?.has(other) ? null : RAPIER.SolverFlags.COMPUTE_IMPULSE;
			},
			filterIntersectionPair: () => true
		};
	}

	/** The world's step and its solver's figures. */
	private configure(): void {
		this.world.gravity = toSolver(this.options.gravity);
		this.world.timestep = this.options.step;
		this.world.numSolverIterations = this.options.substeps;
		this.world.integrationParameters.contact_natural_frequency = this.options.contacts;
		// The penetration Rapier leaves is a thousandth of the machine's own size, its length unit, where Rapier's own length unit of
		// a metre leaves a millimetre (D195). Rapier's length unit stays a metre, `SCALE` of the solver's millimetres, so that what it
		// scales stays what it was in metres: the penetration left, the distance at which contacts are foreseen, both given in metres,
		// and how fast a contact pushes two shapes apart. It also bounds how fast a joint's end pushes back a shaft that passed it, in
		// radians a second as in its unit: at a machine's size a servo's arm passed its end by 0.07 degrees and rang 0.02 degrees
		// beyond it on its way back (D195), and at a metre in millimetres that bound is a thousand times what it was in metres (D199).
		this.world.lengthUnit = SCALE;
		this.world.integrationParameters.normalizedAllowedLinearError = ALLOWED_ERROR * this.options.lengthUnit;
		this.world.integrationParameters.normalizedPredictionDistance = this.options.prediction;
	}

	private pairKey(one: number, other: number): string {
		return one < other ? `${one} ${other}` : `${other} ${one}`;
	}

	body(desc: IBaseHalfPhysicsBodyDesc): { readonly body: number; readonly shapes: readonly number[] } {
		// The ground is a body that is moved nowhere, Rapier's kinematic body, and not its fixed one: a contact with a fixed body
		// gives some 2 mm a newton whatever its stiffness (a block of 33 g sank 0.069 mm, a stack of four 0.28 mm), where one with
		// a body that is moved nowhere gives what the stiffness of contacts asks, 0.0027 mm (D195).
		const kind = desc.kind === 'dynamic' ? RAPIER.RigidBodyDesc.dynamic() : RAPIER.RigidBodyDesc.kinematicPositionBased();
		// No body sleeps: Rapier stops one that has moved slower than its bounds for a while, which a wheel rolling down a gentle slope,
		// or a robot that balances, does while a force is on it.
		kind.setCanSleep(false);
		if (desc.gravity !== undefined) {
			kind.setGravityScale(desc.gravity);
		}
		if (desc.ccd) {
			kind.setCcdEnabled(true);
		}
		if (desc.mass) {
			// The mass in kilograms, its centre in the solver's units, its inertia in kilograms times their square.
			const { mass, centre, inertia, axes } = desc.mass;
			kind.setAdditionalMassProperties(mass, toSolver(centre), toSolver(inertia, SCALE * SCALE), { x: axes[0], y: axes[1], z: axes[2], w: axes[3] });
		}
		const body = this.world.createRigidBody(kind);
		const index = this.bodies.length;
		this.bodies.push(body);
		this.bodyIndex.set(body.handle, index);
		const shapes: number[] = [];
		for (const each of desc.shapes) {
			const shape = each.shape;
			let collider = solverShape(shape);
			// Points that make no hull, as a flat part, or a mesh that falls into no pieces: its hull, or its corners.
			if (!collider && (shape.kind === 'hull' || shape.kind === 'pieces')) {
				collider = RAPIER.ColliderDesc.convexHull(scaledPoints(shape.kind === 'hull' ? shape.points : shape.vertices));
			}
			if (!collider) {
				continue;
			}
			// A body's mass is its own, given with it: its shapes weigh nothing of their own. Every pair says its force. Every shape
			// asks the hook of its pairs, by which Rapier works each pair's contacts out again at every step: without it, it keeps a
			// pair's points while the two moved less than some 5% of the length unit against each other, and a block slid off a belt
			// on points left under it (D195).
			collider.setDensity(0);
			collider.setActiveHooks(RAPIER.ActiveHooks.FILTER_CONTACT_PAIRS);
			collider.setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(0);
			collider.setRestitution(each.bounce);
			// Rapier holds one coefficient: the static one, by which a contact sticks; while it slides, the run gives back the
			// difference to the dynamic one (D197).
			if (each.gripless) {
				collider.setFriction(0).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min);
			} else {
				collider.setFriction(each.friction);
			}
			const made = this.world.createCollider(collider, body);
			const id = this.colliders.length;
			this.colliders.push(made);
			this.descs.push(collider);
			this.shapeOf.set(made.handle, id);
			this.bodyOfShape.push(index);
			shapes.push(id);
			if (desc.kind !== 'fixed') {
				this.moving.push(made);
			}
			const sliding = Math.min(each.sliding ?? each.friction, each.friction);
			this.surfaces.set(made.handle, { friction: each.gripless ? 0 : each.friction, sliding: each.gripless ? 0 : sliding, gripless: each.gripless });
			if (sliding < each.friction && !each.gripless) {
				this.corrected.push(made);
			}
		}
		return { body: index, shapes };
	}

	joint(desc: IBaseHalfPhysicsJointDesc): number {
		const from = desc.from === undefined ? (this.anchor ??= this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed())) : this.bodies[desc.from];
		const body = this.bodies[desc.body];
		// Every body starts unturned, so a point and a direction of the world are the same in both bodies' coordinates, less
		// where each stands.
		const local = (of: RAPIER.RigidBody) => {
			const at = of.translation();
			return { x: desc.at[0] * SCALE - at.x, y: desc.at[1] * SCALE - at.y, z: desc.at[2] * SCALE - at.z };
		};
		const slide = desc.kind === 'slide';
		const data = slide ? RAPIER.JointData.prismatic(local(from), local(body), vector(desc.axis)) : RAPIER.JointData.revolute(local(from), local(body), vector(desc.axis));
		const joint = this.world.createImpulseJoint(data, from, body, true) as RAPIER.UnitImpulseJoint;
		joint.setContactsEnabled(false);
		if (desc.limits) {
			// A slide's ends are lengths; a hinge's, angles.
			const by = slide ? SCALE : 1;
			joint.setLimits(desc.limits[0] * by, desc.limits[1] * by);
		}
		joint.configureMotorModel(RAPIER.MotorModel.ForceBased);
		this.joints.push(joint);
		this.slides.push(slide);
		return this.joints.length - 1;
	}

	motor(joint: number, motor: IBaseHalfPhysicsMotor): void {
		const made = this.joints[joint];
		// A slide's travel is a length and its force times `SCALE`, so its stiffness and damping are the same numbers; a hinge's travel
		// is an angle and its torque times the square of `SCALE`, as are its stiffness and damping.
		const travel = this.slides[joint] ? SCALE : 1;
		const force = this.slides[joint] ? SCALE : SCALE * SCALE;
		made.configureMotor(motor.position * travel, motor.speed * travel, motor.stiffness * force / travel, motor.damping * force / travel);
		made.setMotorMaxForce(motor.most * force);
	}

	apart(a: number, b: number): void {
		const one = this.colliders[a].handle, other = this.colliders[b].handle;
		for (const [from, to] of [[one, other], [other, one]]) {
			let set = this.apartPairs.get(from);
			if (!set) {
				set = new Set();
				this.apartPairs.set(from, set);
			}
			set.add(to);
		}
	}

	pair(one: readonly number[], other: readonly number[], friction: number, sliding = friction): void {
		// Rapier holds a friction for each shape and a rule by which two combine, and no friction of a pair: each shape of the
		// pair has a copy on its body, of no mass, whose friction is the root of the pair's, and two copies multiply theirs.
		const pair = this.pairs++;
		const dynamic = Math.min(sliding, friction);
		const copy = (shape: number, side: 0 | 1) => {
			const original = this.colliders[shape];
			const desc = this.descs[shape].setFriction(Math.sqrt(friction)).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Multiply);
			const made = this.world.createCollider(desc, original.parent()!);
			this.copies.set(made.handle, { pair, side, of: original.handle });
			this.shapeOf.set(made.handle, shape);
			this.copiesOfShape.set(shape, [...this.copiesOfShape.get(shape) ?? [], made.handle]);
			if (this.moving.includes(original)) {
				this.moving.push(made);
			}
			this.surfaces.set(made.handle, { friction: Math.sqrt(friction), sliding: Math.sqrt(dynamic), multiply: true });
			if (dynamic < friction) {
				this.corrected.push(made);
			}
		};
		one.forEach(shape => copy(shape, 0));
		other.forEach(shape => copy(shape, 1));
		for (const a of one) {
			for (const b of other) {
				const [x, y] = [this.colliders[a].handle, this.colliders[b].handle];
				for (const [from, to] of [[x, y], [y, x]]) {
					let set = this.paired.get(from);
					if (!set) {
						set = new Set();
						this.paired.set(from, set);
					}
					set.add(to);
				}
			}
		}
	}

	push(body: number, force: BaseHalfPhysicsVec3, at: BaseHalfPhysicsVec3 | undefined, torque: BaseHalfPhysicsVec3 | undefined): void {
		const made = this.bodies[body];
		if (at) {
			made.addForceAtPoint(toSolver(force), toSolver(at), true);
		} else {
			made.addForce(toSolver(force), true);
		}
		if (torque) {
			made.addTorque(toSolver(torque, SCALE * SCALE), true);
		}
		this.pushed.add(made);
	}

	place(body: number, pose: IBaseHalfPhysicsPose): void {
		const made = this.bodies[body];
		made.setNextKinematicTranslation(toSolver(pose.at));
		made.setNextKinematicRotation({ x: pose.turn[0], y: pose.turn[1], z: pose.turn[2], w: pose.turn[3] });
	}

	substeps(body: number, substeps: number): void {
		// Rapier runs the island of a body with more solver iterations as many substeps more (D197): what a chain of hinges needs to
		// keep its energy, and no more for the rest of the world.
		const made = this.bodies[body];
		if (substeps > this.options.substeps) {
			made.setAdditionalSolverIterations(substeps - this.options.substeps);
			this.ownSubsteps.set(made.handle, substeps);
		} else {
			made.setAdditionalSolverIterations(0);
			this.ownSubsteps.delete(made.handle);
		}
	}

	spring(desc: IBaseHalfPhysicsSpringDesc): number {
		// Every body starts unturned where the world's origin is: a point of the world is its point less where the body stands.
		const local = (body: number | undefined, at: BaseHalfPhysicsVec3): Vec => {
			if (body === undefined) {
				return [at[0] * SCALE, at[1] * SCALE, at[2] * SCALE];
			}
			const stands = this.bodies[body].translation();
			return [at[0] * SCALE - stands.x, at[1] * SCALE - stands.y, at[2] * SCALE - stands.z];
		};
		// Its rate and damping, a force a length, are the same numbers in the solver's units.
		this.springs.push({ from: desc.from, body: desc.body, fromAt: local(desc.from, desc.fromAt), bodyAt: local(desc.body, desc.bodyAt), rate: desc.rate, length: desc.length * SCALE, damping: desc.damping });
		return this.springs.length - 1;
	}

	/** Where a point of a body's own coordinates is now, and how fast it moves; a point of the world's own stands. */
	private pointOf(body: number | undefined, at: Vec): { readonly at: Vec; readonly velocity: Vec } {
		if (body === undefined) {
			return { at, velocity: [0, 0, 0] };
		}
		const made = this.bodies[body];
		const stands = made.translation();
		const turned = rotate(made.rotation(), { x: at[0], y: at[1], z: at[2] });
		const point: Vec = [stands.x + turned[0], stands.y + turned[1], stands.z + turned[2]];
		const velocity = made.velocityAtPoint(vector(point));
		return { at: point, velocity: [velocity.x, velocity.y, velocity.z] };
	}

	springState(spring: number): { readonly length: number; readonly force: number } {
		const each = this.springs[spring];
		const a = this.pointOf(each.from, each.fromAt), b = this.pointOf(each.body, each.bodyAt);
		const way = sub(vector(b.at), vector(a.at));
		const length = Math.hypot(...way);
		const growing = length > 0 ? dot3(sub(vector(b.velocity), vector(a.velocity)), way) / length : 0;
		return { length: length / SCALE, force: (each.rate * (length - each.length) + each.damping * growing) / SCALE };
	}

	/**
	 * The force of each spring for the next step (D197). The force is given
	 * once a step and held through its substeps, in which a body's speed
	 * changes before its place does: so a body's place moves by its speed
	 * and (n + 1) / 2n of what the force adds over the step, for n substeps.
	 * A force taken where the body stands at the step's start would put more
	 * into a spring than it takes back, and its swing would grow; taken where
	 * each point will be (n - 1) / 2n of the step on, the step keeps the area
	 * of the spring's motion, which is to say its energy, as a swing without
	 * a solver keeps it.
	 */
	private pushSprings(): void {
		for (const each of this.springs) {
			const a = this.pointOf(each.from, each.fromAt), b = this.pointOf(each.body, each.bodyAt);
			const n = Math.max(this.substepsOf(each.from), this.substepsOf(each.body));
			const ahead = this.options.step * (n - 1) / (2 * n);
			const aheadA: Vec = [a.at[0] + ahead * a.velocity[0], a.at[1] + ahead * a.velocity[1], a.at[2] + ahead * a.velocity[2]];
			const aheadB: Vec = [b.at[0] + ahead * b.velocity[0], b.at[1] + ahead * b.velocity[1], b.at[2] + ahead * b.velocity[2]];
			const way = sub(vector(aheadB), vector(aheadA));
			const length = Math.hypot(...way);
			if (!(length > 0)) {
				continue;
			}
			const along = scale3(way, 1 / length);
			const growing = dot3(sub(vector(b.velocity), vector(a.velocity)), along);
			// It pulls its points together while it is longer than it is free, and pushes them apart while it is shorter.
			const force = each.rate * (length - each.length) + each.damping * growing;
			if (each.from !== undefined) {
				this.addForce(each.from, scale3(along, force), a.at, undefined);
			}
			this.addForce(each.body, scale3(along, -force), b.at, undefined);
		}
	}

	/** The substeps of the island a body was in at the last step: the world's, or more. */
	private substepsOf(body: number | undefined): number {
		return body === undefined ? this.options.substeps : this.islandSubsteps.get(this.bodies[body].handle) ?? this.options.substeps;
	}

	private addForce(body: number, force: Vec | undefined, at: Vec | undefined, torque: Vec | undefined): void {
		const made = this.bodies[body];
		if (!made.isDynamic()) {
			return;
		}
		if (force) {
			if (at) {
				made.addForceAtPoint(vector(force), vector(at), true);
			} else {
				made.addForce(vector(force), true);
			}
		}
		if (torque) {
			made.addTorque(vector(torque), true);
		}
		this.pushed.add(made);
	}

	step(): void {
		// Before the first step, an island is what its joints join.
		if (!this.stepped) {
			this.stepped = true;
			this.findIslands();
		}
		this.pushSprings();
		for (const each of this.pending) {
			const index = this.bodyIndex.get(each.body);
			if (index !== undefined) {
				this.addForce(index, each.force, each.at, each.torque);
			}
		}
		this.pending = [];
		this.world.step(this.events, this.hooks);
		this.findIslands();
		this.takeForces();
		// A force is given for one step.
		for (const body of this.pushed) {
			body.resetForces(false);
			body.resetTorques(false);
		}
		this.pushed.clear();
		this.correctContacts();
	}

	/** The place of each body in the list, by its handle. */
	private readonly bodyIndex = new Map<number, number>();
	private stepped = false;

	/**
	 * The islands of the last step where a body asks more substeps than the
	 * world's (D197): the bodies that a joint joins or that touch are one
	 * island, as Rapier makes them, and an island takes the most substeps of
	 * its bodies. What a step's contacts weigh depends on it.
	 */
	private findIslands(): void {
		if (this.ownSubsteps.size === 0) {
			if (this.islandSubsteps.size > 0) {
				this.islandSubsteps = new Map();
			}
			return;
		}
		const parent = new Map<number, number>();
		const root = (handle: number): number => {
			let at = handle;
			while (parent.has(at) && parent.get(at) !== at) {
				at = parent.get(at)!;
			}
			return at;
		};
		const join = (a: RAPIER.RigidBody, b: RAPIER.RigidBody) => {
			if (!a.isDynamic() || !b.isDynamic()) {
				return;
			}
			const ra = root(a.handle), rb = root(b.handle);
			if (ra !== rb) {
				parent.set(Math.max(ra, rb), Math.min(ra, rb));
			}
		};
		for (const joint of this.joints) {
			join(joint.body1(), joint.body2());
		}
		for (const collider of this.moving) {
			this.world.contactPairsWith(collider, other => {
				let touches = false;
				this.world.contactPair(collider, other, manifold => {
					touches ||= manifold.numContacts() > 0;
				});
				if (touches) {
					join(collider.parent()!, other.parent()!);
				}
			});
		}
		const most = new Map<number, number>();
		for (const [handle, substeps] of this.ownSubsteps) {
			const top = root(handle);
			most.set(top, Math.max(most.get(top) ?? this.options.substeps, substeps));
		}
		const islands = new Map<number, number>();
		for (const body of this.bodies) {
			const substeps = most.get(root(body.handle));
			if (substeps !== undefined) {
				islands.set(body.handle, substeps);
			}
		}
		this.islandSubsteps = islands;
	}

	/** Rapier's impulses of a contact over a step add up to its force over the step and one substep's more: the share of them that is the step's, for the substeps of the pair's island. */
	private shareOf(one: RAPIER.Collider, other: RAPIER.Collider): number {
		if (this.islandSubsteps.size === 0) {
			return this.share;
		}
		const n = Math.max(this.islandSubsteps.get(one.parent()!.handle) ?? this.options.substeps, this.islandSubsteps.get(other.parent()!.handle) ?? this.options.substeps);
		return n / (n + 1);
	}

	/** How two surfaces' coefficients combine, as Rapier combines their frictions: the mean, or for a pair's copies, the product. */
	private combined(one: ISurface, other: ISurface): { readonly friction: number; readonly sliding: number } | undefined {
		if (one.gripless || other.gripless) {
			return undefined;
		}
		return one.multiply && other.multiply
			? { friction: one.friction * other.friction, sliding: one.sliding * other.sliding }
			: { friction: (one.friction + other.friction) / 2, sliding: (one.sliding + other.sliding) / 2 };
	}

	/**
	 * Sliding friction, which the solver's own law of contact leaves out,
	 * worked out from the step's contacts and given in the next step (D197).
	 * Rapier holds one coefficient, the static one, by which a contact
	 * sticks. A contact breaks loose once it has slipped `BREAK_LOOSE` since
	 * it last stood, as a real one slips some micrometres before it slides
	 * (its pre-sliding slip): Rapier lets a contact it has just made slip by
	 * a micrometre or two while it settles, which is no sliding. While it
	 * slides, its friction is the dynamic one: the difference is given back
	 * along the slip, equal and opposite on the two bodies, at most what would
	 * stop the slip in a step, so that a contact that comes to rest sticks.
	 */
	private correctContacts(): void {
		if (this.corrected.length === 0) {
			return;
		}
		const seen = new Set<string>();
		const dt = this.options.step;
		const slipped = new Map<string, number>();
		for (const collider of this.corrected) {
			this.world.contactPairsWith(collider, other => {
				const key = this.pairKey(collider.handle, other.handle);
				if (seen.has(key)) {
					return;
				}
				seen.add(key);
				const pushed = this.forces.get(key);
				const pressed = pushed ? Math.hypot(pushed[0], pushed[1], pushed[2]) : 0;
				const surfaces = this.combined(this.surfaces.get(collider.handle)!, this.surfaces.get(other.handle)!);
				if (!(pressed > 0) || !surfaces || !(surfaces.sliding < surfaces.friction)) {
					return;
				}
				// The contact's points in the world and its line from `collider` toward `other`.
				const points: Vec[] = [];
				let line: Vec | undefined;
				this.world.contactPair(collider, other, (manifold, flipped) => {
					if (manifold.numContacts() === 0) {
						return;
					}
					const normal = manifold.normal();
					line ??= flipped ? [-normal.x, -normal.y, -normal.z] : [normal.x, normal.y, normal.z];
					for (let index = 0; index < manifold.numSolverContacts(); index++) {
						const at = manifold.solverContactPoint(index);
						if (at) {
							points.push([at.x, at.y, at.z]);
						}
					}
					if (manifold.numSolverContacts() === 0) {
						// A pair with a mesh of triangles has no points of the solver: its points are those of its contacts, in the world.
						const own = flipped ? other : collider;
						const at = own.translation(), turn = own.rotation();
						for (let index = 0; index < manifold.numContacts(); index++) {
							const local = manifold.localContactPoint1(index);
							if (local) {
								const turned = rotate(turn, local);
								points.push([at.x + turned[0], at.y + turned[1], at.z + turned[2]]);
							}
						}
					}
				});
				if (!line || points.length === 0) {
					return;
				}
				const n = line;
				const point: Vec = [0, 0, 0];
				for (const each of points) {
					point[0] += each[0] / points.length;
					point[1] += each[1] / points.length;
					point[2] += each[2] / points.length;
				}
				const one = collider.parent()!, two = other.parent()!;
				const velocityOne = one.velocityAtPoint(vector(point)), velocityTwo = two.velocityAtPoint(vector(point));
				const relative = sub(velocityOne, velocityTwo);
				const slip = sub(vector(relative), vector(scale3(n, dot3(n, relative))));
				const speed = Math.hypot(...slip);
				if (!(speed > STILL * SCALE)) {
					return;
				}
				// How far it has slipped since it last stood, in the solver's units: below its pre-sliding slip it still sticks.
				const far = (this.slipped.get(key) ?? 0) + speed * dt;
				slipped.set(key, far);
				if (far < BREAK_LOOSE * SCALE) {
					return;
				}
				const way = scale3(slip, 1 / speed);
				// The mass the contact's point has along the slip: what a force there moves it by.
				let yielding = 0;
				for (const body of [one, two]) {
					if (!body.isDynamic()) {
						continue;
					}
					const reach = sub(vector(point), body.worldCom());
					const lever = cross3(reach, way);
					const inverse = body.effectiveWorldInvInertia();
					const e = inverse.elements;
					const turned: Vec = [e[0] * lever[0] + e[1] * lever[1] + e[2] * lever[2], e[1] * lever[0] + e[3] * lever[1] + e[4] * lever[2], e[2] * lever[0] + e[4] * lever[1] + e[5] * lever[2]];
					yielding += body.invMass() + dot3(lever, turned);
				}
				if (!(yielding > 0)) {
					return;
				}
				const back = Math.min((surfaces.friction - surfaces.sliding) * pressed, speed / (yielding * dt));
				if (one.isDynamic()) {
					this.pending.push({ body: one.handle, force: scale3(way, back), at: point });
				}
				if (two.isDynamic()) {
					this.pending.push({ body: two.handle, force: scale3(way, -back), at: point });
				}
			});
		}
		this.slipped = slipped;
	}

	pose(body: number): IBaseHalfPhysicsPose {
		const made = this.bodies[body];
		const turn = made.rotation();
		return { at: fromSolver(made.translation()), turn: [turn.x, turn.y, turn.z, turn.w] };
	}

	velocity(body: number): IBaseHalfPhysicsVelocity {
		const made = this.bodies[body];
		const angular = made.angvel();
		return { linear: fromSolver(made.linvel()), angular: [angular.x, angular.y, angular.z] };
	}

	/** The forces of the step's contacts, by their pairs of shapes, from the lower toward the higher. */
	private takeForces(): void {
		const forces = new Map<string, readonly [number, number, number]>();
		this.events.drainContactForceEvents(event => {
			const one = this.shapeOf.get(event.collider1()), other = this.shapeOf.get(event.collider2());
			if (one === undefined || other === undefined) {
				return;
			}
			// The solver's force is that on the first collider's body; from the lower shape toward the higher, the other's.
			const total = event.totalForce();
			const way = one < other ? -1 : 1;
			const share = this.shareOf(this.world.getCollider(event.collider1()), this.world.getCollider(event.collider2()));
			forces.set(this.pairKey(event.collider1(), event.collider2()), [way * total.x * share, way * total.y * share, way * total.z * share]);
		});
		this.forces = forces;
	}

	contacts(): readonly IBaseHalfPhysicsContact[] {
		const found: IBaseHalfPhysicsContact[] = [];
		const seen = new Set<string>();
		for (const collider of this.moving) {
			const a = this.shapeOf.get(collider.handle)!;
			this.world.contactPairsWith(collider, other => {
				const b = this.shapeOf.get(other.handle);
				if (b === undefined) {
					return;
				}
				// Two shapes touch by their own colliders or by the copies of a pair's friction, never both.
				const key = this.pairKey(collider.handle, other.handle);
				if (seen.has(key)) {
					return;
				}
				seen.add(key);
				// Each pair is said with its lower shape first, its line from that shape toward the other.
				const [first, second] = a < b ? [collider, other] : [other, collider];
				let impulse = 0, count = 0, depth = -Infinity, nearest = Infinity;
				const normal = [0, 0, 0], point = [0, 0, 0];
				const points: [number, number, number][] = [];
				this.world.contactPair(first, second, (manifold, flipped) => {
					const contacts = manifold.numContacts();
					if (contacts === 0) {
						return;
					}
					const line = manifold.normal();
					const way = flipped ? -1 : 1;
					let pressed = 0;
					for (let index = 0; index < contacts; index++) {
						pressed += manifold.contactImpulse(index);
						const distance = manifold.contactDist(index);
						nearest = Math.min(nearest, distance);
						depth = Math.max(depth, -distance);
					}
					impulse += pressed;
					normal[0] += way * line.x * (pressed + 1e-12);
					normal[1] += way * line.y * (pressed + 1e-12);
					normal[2] += way * line.z * (pressed + 1e-12);
					for (let index = 0; index < manifold.numSolverContacts(); index++) {
						const at = manifold.solverContactPoint(index);
						if (!at) {
							continue;
						}
						point[0] += at.x;
						point[1] += at.y;
						point[2] += at.z;
						points.push([at.x, at.y, at.z]);
						count++;
					}
				});
				const pushed = this.forces.get(key);
				if (!(nearest <= TOUCHING * SCALE) && impulse === 0 && !pushed) {
					return;
				}
				// A pair with a mesh of triangles has no points of the solver: its points are those of its contacts, in the world.
				if (count === 0) {
					this.world.contactPair(first, second, (manifold, flipped) => {
						const [own, by] = flipped ? [second, first] : [first, second];
						void by;
						const at = own.translation(), turn = own.rotation();
						for (let index = 0; index < manifold.numContacts(); index++) {
							const local = manifold.localContactPoint1(index);
							if (!local) {
								continue;
							}
							const turned = rotate(turn, local);
							point[0] += at.x + turned[0];
							point[1] += at.y + turned[1];
							point[2] += at.z + turned[2];
							points.push([at.x + turned[0], at.y + turned[1], at.z + turned[2]]);
							count++;
						}
					});
				}
				const size = Math.hypot(normal[0], normal[1], normal[2]) || 1;
				const force = pushed ? Math.hypot(pushed[0], pushed[1], pushed[2]) : impulse * this.shareOf(first, second) / this.options.step;
				const middle: [number, number, number] = count > 0 ? [point[0] / count, point[1] / count, point[2] / count] : [NaN, NaN, NaN];
				const spread = points.length > 0 ? points.reduce((sum, each) => sum + Math.hypot(each[0] - middle[0], each[1] - middle[1], each[2] - middle[2]), 0) / points.length : 0;
				// Its force, place, depth, and patch back in SI.
				found.push({
					a: Math.min(a, b), b: Math.max(a, b),
					force: force / SCALE,
					normal: [normal[0] / size, normal[1] / size, normal[2] / size],
					point: [middle[0] / SCALE, middle[1] / SCALE, middle[2] / SCALE],
					depth: Math.max(0, depth) / SCALE,
					spread: spread / SCALE
				});
			});
		}
		// In the order of the shapes, the same however the solver held them.
		return found.sort((one, other) => one.a - other.a || one.b - other.b);
	}

	ray(from: BaseHalfPhysicsVec3, toward: BaseHalfPhysicsVec3, most: number, passes: readonly number[]): { readonly distance: number; readonly shape: number } | undefined {
		const passed = new Set(passes.flatMap(shape => [this.colliders[shape].handle, ...this.copiesOfShape.get(shape) ?? []]));
		const hit = this.world.castRay(new RAPIER.Ray(toSolver(from), vector(toward)), most * SCALE, true, undefined, undefined, undefined, undefined, collider => !passed.has(collider.handle));
		const shape = hit ? this.shapeOf.get(hit.collider.handle) : undefined;
		return hit && shape !== undefined ? { distance: hit.timeOfImpact / SCALE, shape } : undefined;
	}

	overlaps(depth: number): readonly IBaseHalfPhysicsContact[] {
		// The solver finds what touches only in a step: one of no time without gravity, from a snapshot of the world, which is then
		// the world again, its bodies, its contacts, and its joints with what they carried, as if the step had not been.
		const kept = this.world.takeSnapshot();
		const gravity = this.world.gravity;
		this.world.gravity = { x: 0, y: 0, z: 0 };
		this.world.timestep = 1e-9;
		this.world.step(this.events, this.hooks);
		this.events.clear();
		this.forces = new Map();
		const found = this.contacts().filter(contact => contact.depth > depth);
		const restored = RAPIER.World.restoreSnapshot(kept);
		if (restored) {
			this.world.free();
			this.world = restored;
			this.bodies = this.bodies.map(body => restored.getRigidBody(body.handle));
			this.colliders = this.colliders.map(collider => restored.getCollider(collider.handle));
			this.moving = this.moving.map(collider => restored.getCollider(collider.handle));
			this.corrected = this.corrected.map(collider => restored.getCollider(collider.handle));
			this.joints = this.joints.map(joint => restored.getImpulseJoint(joint.handle) as RAPIER.UnitImpulseJoint);
			this.anchor = this.anchor && restored.getRigidBody(this.anchor.handle);
		} else {
			this.world.gravity = gravity;
		}
		this.configure();
		return found;
	}

	velocityAt(body: number, at: BaseHalfPhysicsVec3): BaseHalfPhysicsVec3 {
		return fromSolver(this.bodies[body].velocityAtPoint(toSolver(at)));
	}

	snapshot(): Uint8Array {
		return this.world.takeSnapshot();
	}

	dispose(): void {
		this.events.free();
		this.world.free();
	}
}

/** The solver, once Rapier's WebAssembly is ready. */
export const physicsEngine: Promise<IBaseHalfWorldPhysicsEngine> = RAPIER.init().then(() => ({
	version: `Rapier ${RAPIER.version()}`,
	world: options => new World(options),
	hullVolume: points => {
		// A hull is measured as a shape of a body of a density of 1 in a world of its own.
		const desc = RAPIER.ColliderDesc.convexHull(points);
		if (!desc) {
			return 0;
		}
		const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
		try {
			const collider = world.createCollider(desc.setDensity(1));
			return collider.mass();
		} finally {
			world.free();
		}
	}
}));
