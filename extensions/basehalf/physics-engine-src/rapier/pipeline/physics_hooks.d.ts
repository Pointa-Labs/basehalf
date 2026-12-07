import { RawContactSurfaces } from "../raw";
import { RigidBodyHandle } from "../dynamics";
import { ColliderHandle } from "../geometry";
import { Vector } from "../math";
export declare enum ActiveHooks {
    NONE = 0,
    FILTER_CONTACT_PAIRS = 1,
    FILTER_INTERSECTION_PAIRS = 2,
    /**
     * BaseHalf (0003): the contacts of the collider take their friction and their surfaces' speeds from the table of
     * surfaces a step is given (`ContactSurfaces`).
     */
    MODIFY_SOLVER_CONTACTS = 4
}
export declare enum SolverFlags {
    EMPTY = 0,
    COMPUTE_IMPULSE = 1
}
export interface PhysicsHooks {
    /**
     * Function that determines if contacts computation should happen between two colliders, and how the
     * constraints solver should behave for these contacts.
     *
     * This will only be executed and taken into account if at least one of the involved colliders contains the
     * `ActiveHooks.FILTER_CONTACT_PAIR` flag in its active hooks.
     *
     * @param collider1 − Handle of the first collider involved in the potential contact.
     * @param collider2 − Handle of the second collider involved in the potential contact.
     * @param body1 − Handle of the first body involved in the potential contact.
     * @param body2 − Handle of the second body involved in the potential contact.
     */
    filterContactPair(collider1: ColliderHandle, collider2: ColliderHandle, body1: RigidBodyHandle, body2: RigidBodyHandle): SolverFlags | null;
    /**
     * Function that determines if intersection computation should happen between two colliders (where at least
     * one is a sensor).
     *
     * This will only be executed and taken into account if `one of the involved colliders contains the
     * `ActiveHooks.FILTER_INTERSECTION_PAIR` flag in its active hooks.
     *
     * @param collider1 − Handle of the first collider involved in the potential contact.
     * @param collider2 − Handle of the second collider involved in the potential contact.
     * @param body1 − Handle of the first body involved in the potential contact.
     * @param body2 − Handle of the second body involved in the potential contact.
     */
    filterIntersectionPair(collider1: ColliderHandle, collider2: ColliderHandle, body1: RigidBodyHandle, body2: RigidBodyHandle): boolean;
}
/**
 * BaseHalf (0003): the surfaces of colliders as the solver's contacts take them, through a hook in Rust: each collider's
 * coefficients of friction at rest and while it slides, the speed of its face that moves (a belt's top), and a pair of
 * colliders' own two coefficients. Two colliders in contact have the mean of their two, each coefficient alike, or their
 * pair's; a collider not in the table has Rapier's friction of the collider for both.
 *
 * A contact sticks, with the static coefficient, until its two surfaces have slipped `breakLoose` past each other since
 * they last stood, and slides, with the dynamic one, from then on; it stands again once it slips slower than `still`. A
 * collider in the table asks the hook of its contacts by `ActiveHooks.MODIFY_SOLVER_CONTACTS`; `World.step` takes the
 * table with an event queue.
 */
export declare class ContactSurfaces {
    raw: RawContactSurfaces;
    /**
     * @param still - the speed of slip below which a contact stands, in the world's units.
     * @param breakLoose - how far a contact slips before it slides, in the world's units.
     */
    constructor(still: number, breakLoose: number);
    free(): void;
    /**
     * The collider's coefficients of friction at rest and while it slides, the second not above the first.
     */
    setFriction(collider: ColliderHandle, staticFriction: number, dynamicFriction: number): void;
    /**
     * The collider's material under a load: its Young's modulus, in the world's units of force over area, its Poisson's
     * ratio, and its loss tangent. Two colliders that both have them resist rolling on each other where a ball lies on a
     * flat or on a ball, or a cylinder's side on a flat or along a cylinder's side: by the half-width of Hertz's contact
     * under the load and the share of the work of pressing it that the two materials do not give back.
     */
    setElastic(collider: ColliderHandle, modulus: number, poisson: number, loss: number): void;
    /**
     * The speed of the collider's face that moves, against its body, in the collider's own coordinates; the outward
     * normal of that face, in the same coordinates, of length 1; and the cosine of the cone about it within which a
     * contact is on that face.
     */
    setSurfaceVelocity(collider: ColliderHandle, velocity: Vector, facing: Vector, within: number): void;
    /**
     * The coefficients of friction where the two colliders touch, at rest and while they slide, in place of the mean of
     * their own.
     */
    setPairFriction(collider1: ColliderHandle, collider2: ColliderHandle, staticFriction: number, dynamicFriction: number): void;
}
