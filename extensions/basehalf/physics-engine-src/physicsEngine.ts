/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The one module of BaseHalf that Rapier is reached through (The physics of a
// running world, "The engine and where it is"): rigid bodies, their shapes,
// hinges and slides, and a fixed step, behind the interface of src/. It is
// built into one file that runs in Node and in a worker of a window alike,
// with Rapier's WebAssembly within it, and it asks no network. Its build is
// the one that is deterministic across machines.

import RAPIER from '@dimforge/rapier3d-deterministic-compat';
import type { BaseHalfPhysicsVec3, IBaseHalfPhysicsBodyDesc, IBaseHalfPhysicsContact, IBaseHalfPhysicsJointDesc, IBaseHalfPhysicsMotor, IBaseHalfPhysicsPose, IBaseHalfPhysicsVelocity, IBaseHalfPhysicsWorld, IBaseHalfPhysicsWorldOptions, IBaseHalfWorldPhysicsEngine } from '../../../src/vs/platform/basehalfWorlds/common/basehalfWorldPhysicsEngine.js';

/** Two shapes touch where they lie within this of each other, in metres: a contact that Rapier foresees farther apart carries nothing yet. */
const TOUCHING = 1e-5;
/** The penetration of contacts that the solver leaves, as a share of the machine's length unit: Rapier's own share of its unit. */
const ALLOWED_ERROR = 0.001;

const vector = (value: BaseHalfPhysicsVec3) => ({ x: value[0], y: value[1], z: value[2] });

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
	/** The force of each pair of shapes in the last step, by the pair of their colliders: a vector of the world in newtons, from the lower shape toward the higher. */
	private forces = new Map<string, readonly [number, number, number]>();

	constructor(private readonly options: IBaseHalfPhysicsWorldOptions) {
		this.world = new RAPIER.World(vector(options.gravity));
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
		this.world.gravity = vector(this.options.gravity);
		this.world.timestep = this.options.step;
		this.world.numSolverIterations = this.options.substeps;
		this.world.integrationParameters.contact_natural_frequency = this.options.contacts;
		// The penetration Rapier leaves is a thousandth of the machine's own size, its length unit, where Rapier's own length unit of
		// a metre leaves a millimetre (D195). Rapier's length unit stays a metre: it also bounds how fast a joint's end pushes back a
		// shaft that passed it, in radians a second as in metres, and at a machine's size a servo's arm passed its end by 0.07 degrees and
		// rang 0.02 degrees beyond it on its way back. The distance at which contacts are foreseen is given in metres.
		this.world.lengthUnit = 1;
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
			const { mass, centre, inertia, axes } = desc.mass;
			kind.setAdditionalMassProperties(mass, vector(centre), vector(inertia), { x: axes[0], y: axes[1], z: axes[2], w: axes[3] });
		}
		const body = this.world.createRigidBody(kind);
		const index = this.bodies.length;
		this.bodies.push(body);
		const shapes: number[] = [];
		for (const each of desc.shapes) {
			const shape = each.shape;
			let collider: RAPIER.ColliderDesc | null;
			switch (shape.kind) {
				// A mesh's triangles share their corners, and its flat faces have no edges inside them that a body bumps on as it slides over.
				case 'mesh': collider = RAPIER.ColliderDesc.trimesh(shape.vertices, shape.triangles, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES); break;
				case 'hull': collider = RAPIER.ColliderDesc.convexHull(shape.points); break;
				case 'pieces': collider = RAPIER.ColliderDesc.convexDecomposition(shape.vertices, shape.triangles); break;
				case 'ball': collider = RAPIER.ColliderDesc.ball(shape.radius).setTranslation(shape.middle[0], shape.middle[1], shape.middle[2]); break;
				case 'box': collider = RAPIER.ColliderDesc.cuboid(shape.half[0], shape.half[1], shape.half[2]).setTranslation(shape.middle[0], shape.middle[1], shape.middle[2]).setRotation({ x: shape.turn[0], y: shape.turn[1], z: shape.turn[2], w: shape.turn[3] }); break;
				case 'cylinder': collider = RAPIER.ColliderDesc.cylinder(shape.half, shape.radius).setTranslation(shape.middle[0], shape.middle[1], shape.middle[2]).setRotation({ x: shape.turn[0], y: shape.turn[1], z: shape.turn[2], w: shape.turn[3] }); break;
			}
			// Points that make no hull, as a flat part, or a mesh that falls into no pieces: its hull, or its corners.
			if (!collider && (shape.kind === 'hull' || shape.kind === 'pieces')) {
				collider = RAPIER.ColliderDesc.convexHull(shape.kind === 'hull' ? shape.points : shape.vertices);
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
			return { x: desc.at[0] - at.x, y: desc.at[1] - at.y, z: desc.at[2] - at.z };
		};
		const data = desc.kind === 'hinge' ? RAPIER.JointData.revolute(local(from), local(body), vector(desc.axis)) : RAPIER.JointData.prismatic(local(from), local(body), vector(desc.axis));
		const joint = this.world.createImpulseJoint(data, from, body, true) as RAPIER.UnitImpulseJoint;
		joint.setContactsEnabled(false);
		if (desc.limits) {
			joint.setLimits(desc.limits[0], desc.limits[1]);
		}
		joint.configureMotorModel(RAPIER.MotorModel.ForceBased);
		this.joints.push(joint);
		return this.joints.length - 1;
	}

	motor(joint: number, motor: IBaseHalfPhysicsMotor): void {
		const made = this.joints[joint];
		made.configureMotor(motor.position, motor.speed, motor.stiffness, motor.damping);
		made.setMotorMaxForce(motor.most);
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

	pair(one: readonly number[], other: readonly number[], friction: number): void {
		// Rapier holds a friction for each shape and a rule by which two combine, and no friction of a pair: each shape of the
		// pair has a copy on its body, of no mass, whose friction is the root of the pair's, and two copies multiply theirs.
		const pair = this.pairs++;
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
			made.addForceAtPoint(vector(force), vector(at), true);
		} else {
			made.addForce(vector(force), true);
		}
		if (torque) {
			made.addTorque(vector(torque), true);
		}
		this.pushed.add(made);
	}

	place(body: number, pose: IBaseHalfPhysicsPose): void {
		const made = this.bodies[body];
		made.setNextKinematicTranslation(vector(pose.at));
		made.setNextKinematicRotation({ x: pose.turn[0], y: pose.turn[1], z: pose.turn[2], w: pose.turn[3] });
	}

	step(): void {
		this.world.step(this.events, this.hooks);
		this.takeForces();
		// A force is given for one step.
		for (const body of this.pushed) {
			body.resetForces(false);
			body.resetTorques(false);
		}
		this.pushed.clear();
	}

	pose(body: number): IBaseHalfPhysicsPose {
		const made = this.bodies[body];
		const at = made.translation(), turn = made.rotation();
		return { at: [at.x, at.y, at.z], turn: [turn.x, turn.y, turn.z, turn.w] };
	}

	velocity(body: number): IBaseHalfPhysicsVelocity {
		const made = this.bodies[body];
		const linear = made.linvel(), angular = made.angvel();
		return { linear: [linear.x, linear.y, linear.z], angular: [angular.x, angular.y, angular.z] };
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
			forces.set(this.pairKey(event.collider1(), event.collider2()), [way * total.x * this.share, way * total.y * this.share, way * total.z * this.share]);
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
				if (!(nearest <= TOUCHING) && impulse === 0 && !pushed) {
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
				const force = pushed ? Math.hypot(pushed[0], pushed[1], pushed[2]) : impulse * this.share / this.options.step;
				const middle: [number, number, number] = count > 0 ? [point[0] / count, point[1] / count, point[2] / count] : [NaN, NaN, NaN];
				const spread = points.length > 0 ? points.reduce((sum, each) => sum + Math.hypot(each[0] - middle[0], each[1] - middle[1], each[2] - middle[2]), 0) / points.length : 0;
				found.push({
					a: Math.min(a, b), b: Math.max(a, b),
					force,
					normal: [normal[0] / size, normal[1] / size, normal[2] / size],
					point: middle,
					depth: Math.max(0, depth),
					spread
				});
			});
		}
		// In the order of the shapes, the same however the solver held them.
		return found.sort((one, other) => one.a - other.a || one.b - other.b);
	}

	ray(from: BaseHalfPhysicsVec3, toward: BaseHalfPhysicsVec3, most: number, passes: readonly number[]): { readonly distance: number; readonly shape: number } | undefined {
		const passed = new Set(passes.flatMap(shape => [this.colliders[shape].handle, ...this.copiesOfShape.get(shape) ?? []]));
		const hit = this.world.castRay(new RAPIER.Ray(vector(from), vector(toward)), most, true, undefined, undefined, undefined, undefined, collider => !passed.has(collider.handle));
		const shape = hit ? this.shapeOf.get(hit.collider.handle) : undefined;
		return hit && shape !== undefined ? { distance: hit.timeOfImpact, shape } : undefined;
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
			this.joints = this.joints.map(joint => restored.getImpulseJoint(joint.handle) as RAPIER.UnitImpulseJoint);
			this.anchor = this.anchor && restored.getRigidBody(this.anchor.handle);
		} else {
			this.world.gravity = gravity;
		}
		this.configure();
		return found;
	}

	velocityAt(body: number, at: BaseHalfPhysicsVec3): BaseHalfPhysicsVec3 {
		const velocity = this.bodies[body].velocityAtPoint(vector(at));
		return [velocity.x, velocity.y, velocity.z];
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
