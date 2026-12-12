/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * The solver of a running world's physics, as the run of a world reaches it
 * (docs/specs/world-physics.md, "The engine and where it is"): rigid bodies
 * with their shapes, the hinges and slides that join them, and a step of a
 * fixed time. The bundle `extensions/basehalf/physics-engine-out/physicsEngine.js`
 * gives it with Rapier; this module imports nothing, so that every side of
 * the engine can name it. Everything is in SI units: metres, kilograms,
 * seconds, radians, newtons. A body, a shape, and a joint are numbers, given
 * in the order they were made, so that the same calls make the same world.
 */

export type BaseHalfPhysicsVec3 = readonly [number, number, number];
/** A turn as a unit quaternion: x, y, z, and w. */
export type BaseHalfPhysicsQuat = readonly [number, number, number, number];

/** The shape of a body that touches, in the coordinates of its body. */
export type BaseHalfPhysicsShape =
	/** Triangles as they are: for a fixed body, which needs no volume. */
	| { readonly kind: 'mesh'; readonly vertices: Float32Array; readonly triangles: Uint32Array }
	/** The convex hull of points. */
	| { readonly kind: 'hull'; readonly points: Float32Array }
	/**
	 * Convex hulls that together are one solid (D228), as one shape: the solver
	 * takes the contacts of its parts with another shape together where they
	 * share a normal, so that a solid of many parts that lies on a face is held
	 * by four points of the whole of what it lies on, as a convex one is (D230).
	 */
	| { readonly kind: 'hulls'; readonly parts: readonly Float32Array[] }
	/** The convex pieces of a closed mesh. */
	| { readonly kind: 'pieces'; readonly vertices: Float32Array; readonly triangles: Uint32Array }
	/** A ball, a box of its half sizes, and a cylinder along its own y of its half height, each about its middle, turned. */
	| { readonly kind: 'ball'; readonly middle: BaseHalfPhysicsVec3; readonly radius: number }
	| { readonly kind: 'box'; readonly middle: BaseHalfPhysicsVec3; readonly half: BaseHalfPhysicsVec3; readonly turn: BaseHalfPhysicsQuat }
	| { readonly kind: 'cylinder'; readonly middle: BaseHalfPhysicsVec3; readonly half: number; readonly radius: number; readonly turn: BaseHalfPhysicsQuat };

/** A shape of a body with its surface. */
export interface IBaseHalfPhysicsShapeDesc {
	readonly shape: BaseHalfPhysicsShape;
	/**
	 * The coefficient of friction of its surface at rest, its static one;
	 * two surfaces take the mean of theirs.
	 */
	readonly friction: number;
	/**
	 * Its coefficient while it slides, its dynamic one, not above its static
	 * one (D197): `friction` unless given. Two surfaces take the mean of theirs.
	 * The solver holds both: a contact sticks with the static one until it has
	 * slipped 0.01 mm since it last stood, and slides with the dynamic one from
	 * then on (D205).
	 */
	readonly sliding?: number;
	/** Its restitution; two surfaces take the mean of theirs. */
	readonly bounce: number;
	/**
	 * How its material gives under a load (D225): its Young's modulus in
	 * pascals, its Poisson's ratio, and its loss tangent. Two shapes that both
	 * have them resist rolling on each other where a ball lies on a flat or on a
	 * ball, or a cylinder's side on a flat or along a cylinder's side
	 * (docs/specs/world-physics.md, "Rolling resistance").
	 */
	readonly elastic?: { readonly modulus: number; readonly poisson: number; readonly loss: number };
}

/** The mass of a body: in kilograms, its centre in the body's coordinates, its principal moments of inertia (kg·m^2), and the turn of their axes. */
export interface IBaseHalfPhysicsMass {
	readonly mass: number;
	readonly centre: BaseHalfPhysicsVec3;
	readonly inertia: BaseHalfPhysicsVec3;
	readonly axes: BaseHalfPhysicsQuat;
}

export interface IBaseHalfPhysicsBodyDesc {
	/** Fixed: never moves. Dynamic: moves by forces. Kinematic: moved where it is told, pushing what it meets. */
	readonly kind: 'fixed' | 'dynamic' | 'kinematic';
	readonly shapes: readonly IBaseHalfPhysicsShapeDesc[];
	/** For a dynamic body: its mass; its shapes have none of their own. */
	readonly mass?: IBaseHalfPhysicsMass;
	/** The share of gravity that pulls it: 1 unless given. */
	readonly gravity?: number;
	/** Whether a fast body is kept from passing through what it meets in one step. */
	readonly ccd?: boolean;
	/**
	 * The part of a dynamic body's inertia about a line of its own that is an
	 * armature (D209): the inertia of a rotor geared to the hinge that turns the
	 * body about that line, as the hinge sees it, kg·m^2, which `mass` holds
	 * with the rest. Its gyroscopic forces leave it out: the rotor spins in what
	 * holds it, and its own angular momentum is a gear ratio less.
	 */
	readonly armature?: { readonly axis: BaseHalfPhysicsVec3; readonly inertia: number };
	/**
	 * A dynamic body whose shapes stand where they were made while it slides,
	 * that turns not at all, and whose shapes touch only the bodies that move
	 * by forces and are no such body (D205): a belt's top, whose surface moves
	 * at the body's speed while its shape stays where the belt is.
	 */
	readonly stands?: boolean;
}

/**
 * A spring between two bodies, by Hooke (D197): its force along the line
 * between its two points is its rate times how much longer than its free
 * length it is, and its damping times how fast it grows, equal and opposite
 * on the two. Its points are in the world where the bodies stand when it is
 * made.
 */
export interface IBaseHalfPhysicsSpringDesc {
	/** The body of its first point, or nothing for the world itself. */
	readonly from: number | undefined;
	readonly body: number;
	readonly fromAt: BaseHalfPhysicsVec3;
	readonly bodyAt: BaseHalfPhysicsVec3;
	/** Newtons a metre. */
	readonly rate: number;
	/** Its free length, in metres. */
	readonly length: number;
	/** Newton-seconds a metre. */
	readonly damping: number;
}

/** A joint between two bodies, at its place and along its axis in the world, made where both bodies stand. */
export interface IBaseHalfPhysicsJointDesc {
	readonly kind: 'hinge' | 'slide';
	/** The body it hangs from, or nothing for the world itself. */
	readonly from: number | undefined;
	readonly body: number;
	/** A point of the line of a hinge, or any point of a slide, in the world. */
	readonly at: BaseHalfPhysicsVec3;
	/** Its direction, of length 1, in the world. */
	readonly axis: BaseHalfPhysicsVec3;
	/** Its ends, from where it is made: radians of a hinge, metres of a slide. */
	readonly limits?: readonly [number, number];
	/**
	 * Its armature (D209): the inertia of a rotor geared to it, as the joint
	 * sees it, kg·m^2 of a hinge and kg of a slide. It is the joint's own, as a
	 * multibody's armature is, and no body's: it resists a change of the
	 * joint's speed, solved with the joint, and the two bodies keep their own
	 * inertia. None unless given.
	 */
	readonly armature?: number;
}

/**
 * What a joint's motor gives, in the joint's own coordinate: a force (or a
 * torque) of `stiffness` times how far it is from `position`, and `damping`
 * times how much slower it is than `speed`, up to `most` either way. A
 * motor of 0 stiffness, a speed of 0, and a large damping holds the joint by
 * friction up to `most`.
 */
export interface IBaseHalfPhysicsMotor {
	readonly position: number;
	readonly speed: number;
	readonly stiffness: number;
	readonly damping: number;
	readonly most: number;
}

/** Two shapes that touch after a step. */
export interface IBaseHalfPhysicsContact {
	readonly a: number;
	readonly b: number;
	/** The force they pressed each other with along the contact's line in the step, in newtons. */
	readonly force: number;
	/** The force of their friction in the step, along their surfaces: on `b` from `a`, in newtons, a vector of the world (D205). */
	readonly friction: BaseHalfPhysicsVec3;
	/** The line of the contact, from `a` toward `b`, of length 1. */
	readonly normal: BaseHalfPhysicsVec3;
	/** The middle of the points of the contact, in the world. */
	readonly point: BaseHalfPhysicsVec3;
	/** How deep the two lie in each other, in metres: 0 for two that touch. */
	readonly depth: number;
	/** How far the points of the contact lie from their middle, on the mean, in metres: the reach of its patch. */
	readonly spread: number;
}

export interface IBaseHalfPhysicsPose {
	readonly at: BaseHalfPhysicsVec3;
	readonly turn: BaseHalfPhysicsQuat;
}

export interface IBaseHalfPhysicsVelocity {
	readonly linear: BaseHalfPhysicsVec3;
	readonly angular: BaseHalfPhysicsVec3;
}

/** A world of bodies that steps. Every body starts unturned at the world's origin: its pose is how it moved from where its shapes are given. */
export interface IBaseHalfPhysicsWorld {
	/** Makes a body, and answers it and its shapes, in their order. */
	body(desc: IBaseHalfPhysicsBodyDesc): { readonly body: number; readonly shapes: readonly number[] };
	joint(desc: IBaseHalfPhysicsJointDesc): number;
	/**
	 * Sets the mass of a dynamic body the solver takes, in place of the one it
	 * was made with, and whether its gyroscopic forces are worked out (D209):
	 * a body that turns about one line of its own alone takes no part in them.
	 */
	inertia(body: number, mass: IBaseHalfPhysicsMass, gyroscopic: boolean): void;
	/** Sets a joint's motor, from the next step on. */
	motor(joint: number, motor: IBaseHalfPhysicsMotor): void;
	/**
	 * Sets a joint's friction from the next step on (D209): the most torque
	 * (N·m) of a hinge, or force (N) of a slide, that holds it still or slows
	 * it, Coulomb's law at the joint, solved with the joint. 0 for none.
	 */
	friction(joint: number, friction: number): void;
	/**
	 * Whether an end of a joint held it in the last substep of the last step
	 * (D237): the end gave it an impulse. A joint pressed against its end stands
	 * there within what the solver leaves, some micro-radians short of it where
	 * its friction is solved with it, and its end holds it all the same.
	 */
	endHeld(joint: number): boolean;
	/**
	 * The force (N) along a slide, or the torque (N·m) about a hinge, that a
	 * joint's motor and its friction gave it in the last substep of the last
	 * step (D252): what the solver's rows of them held, more than 0 where they
	 * pushed the joint's body along its axis, against the body it hangs from.
	 */
	jointForces(joint: number): { readonly motor: number; readonly friction: number };
	/**
	 * Sets the torque (N·m) of a hinge, or the force (N) of a slide, that a
	 * motor gives the rotor of a joint's armature, from the next step on until
	 * it is set again (D209): it turns the rotor, and through the armature's
	 * row the joint, the joint's two bodies taking the reaction. It acts only
	 * on a joint made with an armature.
	 */
	armatureTorque(joint: number, torque: number): void;
	/** The two shapes never touch. */
	apart(a: number, b: number): void;
	/**
	 * The friction of the shapes of one list where they touch those of the
	 * other, in place of the mean of their own (D195): the coefficients of the
	 * pair at rest and while it slides (D197), the second `friction` unless
	 * given, both held by the solver (D205). Given before the first step; a
	 * pair of shapes that never touch is left so.
	 */
	pair(one: readonly number[], other: readonly number[], friction: number, sliding?: number): void;
	/**
	 * The speed of a shape's surface against its body, a belt's top, from the
	 * next step on (D205): `velocity` in metres a second and `facing`, the
	 * outward normal of the face that moves, of length 1, both in the
	 * coordinates the world had at the start (every body starts unturned);
	 * `within`, the cosine of the cone about `facing` within which a contact's
	 * outward normal is on that face. The solver's contacts of that face take
	 * it as their surface's speed, moving what touches it toward that speed by
	 * their friction; a contact elsewhere on the shape takes none.
	 */
	surface(shape: number, velocity: BaseHalfPhysicsVec3, facing: BaseHalfPhysicsVec3, within: number): void;
	/**
	 * The substeps of the solver a body's island takes, where it needs more
	 * than the world's (D197): the island of the bodies it is joined to or
	 * touches takes the most of theirs.
	 */
	substeps(body: number, substeps: number): void;
	/** Makes a spring, from the next step on, and answers it. */
	spring(desc: IBaseHalfPhysicsSpringDesc): number;
	/** A spring now: its length in metres, and the force it pulls its two points together with, in newtons (a push is less than 0). */
	springState(spring: number): { readonly length: number; readonly force: number };
	/** Adds a force at a point of the world, and a torque, to a body for the next step. */
	push(body: number, force: BaseHalfPhysicsVec3, at: BaseHalfPhysicsVec3 | undefined, torque: BaseHalfPhysicsVec3 | undefined): void;
	/** Where a kinematic body is to stand at the end of the next step. */
	place(body: number, pose: IBaseHalfPhysicsPose): void;
	/** One step of the world's time. */
	step(): void;
	pose(body: number): IBaseHalfPhysicsPose;
	velocity(body: number): IBaseHalfPhysicsVelocity;
	/** The shapes that touch after the last step, each pair once, with the force of the step. */
	contacts(): readonly IBaseHalfPhysicsContact[];
	/** Where a ray from a point along a direction first meets a shape within `most` metres, other than the shapes it passes. */
	ray(from: BaseHalfPhysicsVec3, toward: BaseHalfPhysicsVec3, most: number, passes: readonly number[]): { readonly distance: number; readonly shape: number } | undefined;
	/**
	 * The shapes that lie in each other deeper than `depth` metres where the
	 * bodies stand now, before any step: the world is put back as it was.
	 */
	overlaps(depth: number): readonly IBaseHalfPhysicsContact[];
	/** The velocity of the point of a body that is at a point of the world now. */
	velocityAt(body: number, at: BaseHalfPhysicsVec3): BaseHalfPhysicsVec3;
	/** The state of the world as bytes, which two worlds that are the same share. */
	snapshot(): Uint8Array;
	dispose(): void;
}

export interface IBaseHalfPhysicsWorldOptions {
	/** In metres per second squared. */
	readonly gravity: BaseHalfPhysicsVec3;
	/** The time of a step, in seconds. */
	readonly step: number;
	/** The substeps of the solver in a step. */
	readonly substeps: number;
	/** How stiff a contact between two moving bodies is, as the frequency at which it would ring, in hertz. */
	readonly contacts: number;
	/** How far apart two shapes are foreseen to touch, in metres. */
	readonly prediction: number;
	/**
	 * The size of the machine's moving parts, in metres (D195): the depth of
	 * a contact the solver leaves uncorrected is a thousandth of it.
	 */
	readonly lengthUnit: number;
}

/** The solver, which the bundle gives once it is ready. */
export interface IBaseHalfWorldPhysicsEngine {
	/** The solver and its version, as the report says them: "Rapier 0.20.0". */
	readonly version: string;
	world(options: IBaseHalfPhysicsWorldOptions): IBaseHalfPhysicsWorld;
	/** The volume of the convex hull of points, three numbers each, in cubic metres; 0 for points that hold none. */
	hullVolume(points: Float32Array): number;
}
