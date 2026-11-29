/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfWorldMode, BaseHalfWorldVec3, IBaseHalfWorldPlane } from './basehalfWorldFormat.js';
import { IBaseHalfWorldMesh } from './basehalfWorldPicture.js';

/**
 * The operations of the geometry kernel, as the engine calls them
 * (docs/specs/worlds.md, "The engine and what ships"). A body is a solid the
 * kernel holds. No operation changes a body it is given: each returns a new
 * one, so that the body after every step can be kept. Whoever gets a body
 * releases it.
 */
export type BaseHalfWorldBody = number;

/** An operation the kernel could not do, with its reason in plain words. */
export class BaseHalfWorldKernelError extends Error { }

/**
 * The reason of the module's `bh_combine` for a difference with nothing in it
 * (`build/basehalf/world-kernel/basehalfWorldKernelChanges.cpp`): a body that
 * the other takes away whole.
 */
export const BASEHALF_WORLD_KERNEL_ALL_TAKEN = 'the solid takes the whole body away';
/**
 * The reason of the module's `bh_shared` where the kernel's intersection of two
 * bodies has faces that close no space: an open result, or what two bodies that
 * only touch can leave. It is never taken for nothing shared.
 */
export const BASEHALF_WORLD_KERNEL_SHARED_OPEN = 'what the two hold is not a closed solid';

/** One piece of a profile's outline, in the two directions of its plane. */
export type BaseHalfWorldOutlinePiece =
	| { readonly kind: 'line'; readonly name: string; readonly from: readonly [number, number]; readonly to: readonly [number, number] }
	/** An arc about `center`, from the angle `start` by `sweep` degrees, counted from `u` towards `v`. */
	| { readonly kind: 'arc'; readonly name: string; readonly center: readonly [number, number]; readonly radius: number; readonly start: number; readonly sweep: number };

export interface IBaseHalfWorldKernelFace {
	/** A point of the face that is not on its edge. */
	readonly point: BaseHalfWorldVec3;
	/** The direction out of the body there, of length 1. */
	readonly normal: BaseHalfWorldVec3;
	/** What the face's surface is. */
	readonly kind: BaseHalfWorldFaceKind;
}

/** What the surface of a face is: one of the plain kinds, or any other. */
export type BaseHalfWorldFaceKind = 'plane' | 'cylinder' | 'cone' | 'sphere' | 'torus' | 'other';

/** The plain surface a face lies on, by its numbers; for any other surface they are 0. */
export interface IBaseHalfWorldKernelSurface {
	readonly kind: BaseHalfWorldFaceKind;
	/** A point of the axis; of a plane, a point of it; of a sphere, its middle. */
	readonly at: BaseHalfWorldVec3;
	/** The direction of the axis, of length 1; of a plane, the direction out of the body. */
	readonly axis: BaseHalfWorldVec3;
	/** Of a cylinder or a sphere; of a cone, at `at`; of a torus, of its ring. */
	readonly radius: number;
	/** Of a cone, how much the radius grows for each length along the axis; of a torus, the radius of its tube. */
	readonly other: number;
}

export interface IBaseHalfWorldKernelEdge {
	/** The two faces the edge lies between, by their place in `faces`; the same face twice where a face meets itself. */
	readonly faces: readonly [number, number];
	readonly from: BaseHalfWorldVec3;
	readonly to: BaseHalfWorldVec3;
	/** The point half way along the edge. */
	readonly middle: BaseHalfWorldVec3;
	/** Whether the edge is a straight line. */
	readonly straight: boolean;
}

export interface IBaseHalfWorldBounds {
	/** The least and the greatest corner of the box that holds the body. */
	readonly min: BaseHalfWorldVec3;
	readonly max: BaseHalfWorldVec3;
	/** Whether the body is closed: a solid, in however many pieces. */
	readonly closed: boolean;
	/** How many pieces the body is in: the spaces it fills that do not touch. */
	readonly pieces: number;
}

/** How two bodies lie to each other, and the least distance between their surfaces. */
export interface IBaseHalfWorldDistance {
	/** 0 for bodies that touch or share space; the least wall between them where one is inside the other. */
	readonly distance: number;
	readonly lies: 'apart' | 'touching' | 'sharing' | 'inside';
}

export interface IBaseHalfWorldMeasure {
	readonly volume: number;
	readonly area: number;
	/** The middle of the body's mass, for a body of one density; the origin for a body that is no closed solid. */
	readonly centre: BaseHalfWorldVec3;
}

/** The least distance between some faces of one body and some of another, and the point of each where they are that near. */
export interface IBaseHalfWorldGap {
	readonly distance: number;
	readonly from: BaseHalfWorldVec3;
	readonly to: BaseHalfWorldVec3;
}

export interface IBaseHalfWorldKernel {
	box(from: BaseHalfWorldVec3, to: BaseHalfWorldVec3): BaseHalfWorldBody;
	cylinder(from: BaseHalfWorldVec3, to: BaseHalfWorldVec3, radius: number): BaseHalfWorldBody;
	cone(from: BaseHalfWorldVec3, to: BaseHalfWorldVec3, radiusFrom: number, radiusTo: number): BaseHalfWorldBody;
	sphere(center: BaseHalfWorldVec3, radius: number): BaseHalfWorldBody;
	torus(center: BaseHalfWorldVec3, axis: BaseHalfWorldVec3, radius: number, tube: number): BaseHalfWorldBody;
	/** The outline, closed and in order, pushed from the distance `from` to the distance `to` along the plane's normal. */
	extrude(plane: IBaseHalfWorldPlane, outline: readonly BaseHalfWorldOutlinePiece[], from: number, to: number): BaseHalfWorldBody;
	/** The outline turned by `angle` degrees about the plane's `u` or `v` through its origin. */
	revolve(plane: IBaseHalfWorldPlane, outline: readonly BaseHalfWorldOutlinePiece[], axis: 'u' | 'v', angle: number): BaseHalfWorldBody;

	/** The body turned about the fixed axes x, then y, then z, by degrees, and then moved. */
	placed(body: BaseHalfWorldBody, rotate: BaseHalfWorldVec3, move: BaseHalfWorldVec3): BaseHalfWorldBody;
	/** The body as a mirror shows it: the plane through `at` that looks along `normal`. */
	mirrored(body: BaseHalfWorldBody, at: BaseHalfWorldVec3, normal: BaseHalfWorldVec3): BaseHalfWorldBody;
	combine(body: BaseHalfWorldBody, tool: BaseHalfWorldBody, mode: BaseHalfWorldMode): BaseHalfWorldBody;
	/** Rounds the edges, given by their places in `edges`. */
	fillet(body: BaseHalfWorldBody, edges: readonly number[], radius: number): BaseHalfWorldBody;
	chamfer(body: BaseHalfWorldBody, edges: readonly number[], distance: number): BaseHalfWorldBody;
	/** Hollows the body to a wall, taking away the faces given by their places in `faces`. */
	shell(body: BaseHalfWorldBody, open: readonly number[], wall: number): BaseHalfWorldBody;

	faces(body: BaseHalfWorldBody): readonly IBaseHalfWorldKernelFace[];
	/** The plain surface of each face, in the order of `faces`. */
	surfaces(body: BaseHalfWorldBody): readonly IBaseHalfWorldKernelSurface[];
	edges(body: BaseHalfWorldBody): readonly IBaseHalfWorldKernelEdge[];
	/** The face a point lies on, by its place in `faces`, or -1 when it lies on none. */
	faceAt(body: BaseHalfWorldBody, point: BaseHalfWorldVec3): number;
	/** The edge nearest to a point, by its place in `edges`. */
	edgeNear(body: BaseHalfWorldBody, point: BaseHalfWorldVec3): number;
	/** The box that holds the body and whether it is closed, which costs little. */
	bounds(body: BaseHalfWorldBody): IBaseHalfWorldBounds;
	/** The volume and the area to a relative accuracy; the finer, the longer it takes. */
	measure(body: BaseHalfWorldBody, accuracy: number): IBaseHalfWorldMeasure;
	/**
	 * The volume of the space two closed bodies both hold, to a relative accuracy;
	 * 0 when they share none. That space may be in pieces that meet along an edge.
	 * Fails with {@link BASEHALF_WORLD_KERNEL_SHARED_OPEN} where the kernel's
	 * intersection of the two has faces that close no space.
	 */
	shared(body: BaseHalfWorldBody, other: BaseHalfWorldBody, accuracy: number): number;
	/** The least distance between faces of one body and faces of another, by their places in `faces`; no place means every face of that body. */
	gap(body: BaseHalfWorldBody, faces: readonly number[], other: BaseHalfWorldBody, otherFaces: readonly number[]): IBaseHalfWorldGap;
	/** The least distance between the surfaces of two bodies, and how they lie. */
	distance(body: BaseHalfWorldBody, other: BaseHalfWorldBody): IBaseHalfWorldDistance;
	/**
	 * The bodies as the text of one STEP file, each a solid of its own with its
	 * exact faces, in millimetres. `title` names the part; each body may have a
	 * name and a colour written `#rrggbb`. The same bodies give the same text.
	 */
	step(bodies: readonly { readonly body: BaseHalfWorldBody; readonly name: string; readonly color: string | undefined }[], title: string): string;
	/** Triangles that lie within `tolerance` of the body, and its edges as line pieces. */
	mesh(body: BaseHalfWorldBody, tolerance: number): IBaseHalfWorldMesh;
	release(body: BaseHalfWorldBody): void;
}
