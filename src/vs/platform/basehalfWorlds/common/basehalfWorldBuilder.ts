/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { baseHalfWorldInertiaOfSolid, IBaseHalfWorldWeighedSolid } from './basehalfWorldMassProperties.js';
import { baseHalfWorldMaterial } from './basehalfWorldMaterials.js';
import { baseHalfWorldFaceNameMatches, baseHalfWorldFaceNameText, baseHalfWorldMakerFace, IBaseHalfWorldFaceName } from './basehalfWorldFaceNames.js';
import { BASEHALF_WORLD_FILE_NOT_THERE, baseHalfWorldUsedPath, IBaseHalfWorldUsedFiles } from './basehalfWorldFiles.js';
import { baseHalfWorldGearSteps } from './basehalfWorldGears.js';
import { BASEHALF_WORLD_STEEL_DENSITY, baseHalfWorldFastenerSteps, baseHalfWorldHoleSizes, baseHalfWorldHoleThread, baseHalfWorldScrewThread } from './basehalfWorldFasteners.js';
import { BASEHALF_WORLD_BOARD_COLOR, BASEHALF_WORLD_FASTENER_COLOR, BASEHALF_WORLD_HOLE_REACH, BaseHalfWorldEdgeChoice, BaseHalfWorldFastener, BaseHalfWorldMakerStep, BaseHalfWorldStep, BaseHalfWorldThread, BaseHalfWorldVec3, IBaseHalfWorld, IBaseHalfWorldHoleStep, IBaseHalfWorldObject, IBaseHalfWorldPlane, IBaseHalfWorldPlaneOn, isBaseHalfWorldMaker } from './basehalfWorldFormat.js';
import { BASEHALF_WORLD_KERNEL_ALL_TAKEN, BaseHalfWorldBody, BaseHalfWorldFaceKind, BaseHalfWorldKernelError, BaseHalfWorldOutlinePiece, IBaseHalfWorldBounds, IBaseHalfWorldDistance, IBaseHalfWorldKernel, IBaseHalfWorldKernelEdge, IBaseHalfWorldKernelFace, IBaseHalfWorldMeasure } from './basehalfWorldKernel.js';
import { baseHalfWorldOutline, BaseHalfWorldOutlineError } from './basehalfWorldOutlines.js';
import { IBaseHalfWorldMotionStanding } from './basehalfWorldMotion.js';
import { IBaseHalfWorldMesh } from './basehalfWorldPicture.js';
import { IRigid, placementOf, rigidOf } from './basehalfWorldPlacements.js';
import { baseHalfWorldThinWalls } from './basehalfWorldThin.js';
import { baseHalfWorldPossibleShare, baseHalfWorldThreadSolid } from './basehalfWorldThreads.js';

/**
 * Builds the bodies of a world from its steps with the kernel
 * (docs/specs/worlds.md, "Building"). It keeps the body after each step, so
 * that a changed world is built again from its first changed step.
 */

export interface IBaseHalfWorldStepResult {
	readonly name: string;
	/** `built`, `failed` with its error, or `not tried` after a step that failed. */
	readonly state: 'built' | 'failed' | 'not tried';
	readonly error?: string;
	/** Of a hole made by what goes in it: the sizes it got, as the report gives them (docs/specs/worlds.md, "Holes by what goes in them"). */
	readonly hole?: object;
}

export interface IBaseHalfWorldBuiltObject {
	readonly name: string;
	readonly color: string | undefined;
	/** What a cubic centimetre of the object weighs, in grams, where a file says it. */
	readonly density?: number;
	/** What the object weighs, in grams, where its file gives its `mass` in place of what its density gives (D195). */
	readonly mass?: number;
	/** The file and the object this object was taken from, for one that names a file. */
	readonly from?: { readonly file: string; readonly object: string };
	/** The board file this object is, for one that is a board (docs/specs/worlds.md, "A board in a world"). */
	readonly board?: string;
	/** The name of the fastener this object is, for one that is a fastener (docs/specs/worlds.md, "Fasteners"). */
	readonly fastener?: string;
	/** Of a screw: its thread, in which it is no interference (docs/specs/worlds.md, "A screw in its thread"). */
	readonly thread?: BaseHalfWorldThread;
	/** Why the object could not be taken from its file, in words. */
	readonly error?: string;
	/** The steps that make the body: the object's own, those of the object it was taken from, or those that make a board's solid. */
	readonly steps: readonly IBaseHalfWorldStepResult[];
	/** The body of the steps that built, where the object stands, or nothing when the first step failed. */
	readonly body: BaseHalfWorldBody | undefined;
	/** The name of each face of the body: its first, where it has several. */
	readonly faces: readonly IBaseHalfWorldFaceName[];
	/** Every name of each face of the body. A face that two steps made together has the names of both. */
	readonly faceNames: readonly BaseHalfWorldFaceNames[];
	/** The colour of each face that has one of its own, `#rrggbb`; nothing for an object whose faces all have the object's colour. */
	readonly faceColors?: readonly (string | undefined)[];
	/** The box that holds the body, whether it is closed, and how many pieces it is in. */
	readonly bounds: IBaseHalfWorldBounds | undefined;
}

export interface IBaseHalfWorldBuild {
	readonly objects: readonly IBaseHalfWorldBuiltObject[];
	/** Whether every object was found, every step built, and every body is one closed solid. */
	readonly ok: boolean;
}

/** The names of one face: one, or those of every face of a step that it is made of, the first being the face the step began with. */
export type BaseHalfWorldFaceNames = readonly IBaseHalfWorldFaceName[];

/** Whether a name as a step writes it means a face with these names. */
function named(written: string, names: BaseHalfWorldFaceNames): boolean {
	return names.some(name => baseHalfWorldFaceNameMatches(written, name));
}

/** The names of a face with those of another added, each once. */
function withNames(names: BaseHalfWorldFaceNames, more: BaseHalfWorldFaceNames): BaseHalfWorldFaceNames {
	const texts = new Set(names.map(baseHalfWorldFaceNameText));
	const added = more.filter(name => !texts.has(baseHalfWorldFaceNameText(name)));
	return added.length > 0 ? [...names, ...added] : names;
}

/** The body after a step, with the names of its faces. */
interface IStage {
	readonly key: string;
	readonly body: BaseHalfWorldBody;
	readonly names: readonly BaseHalfWorldFaceNames[];
}

/** The bodies kept of one list of steps: those of an object of a file, whoever uses it. */
interface IShape {
	readonly stages: IStage[];
}

/** One turning and moving of a body. */
interface IPlacement {
	readonly rotate: BaseHalfWorldVec3;
	readonly at: BaseHalfWorldVec3;
}

interface IPlaced {
	readonly key: string;
	readonly body: BaseHalfWorldBody;
	/** Whether `body` is the kernel's own, to be released, and not the last stage's. */
	readonly own: boolean;
	readonly names: readonly BaseHalfWorldFaceNames[];
	readonly bounds: IBaseHalfWorldBounds;
	/** What the body was built from before it was turned and moved: the list of steps, and those of them that built. */
	readonly made: IMade;
	/** The turnings and movings that put the body where it stands, in order. */
	readonly placements: readonly IPlacement[];
	measure?: IBaseHalfWorldMeasure;
	mesh?: IBaseHalfWorldMesh;
	/** The solid a run weighs a body by, once it is asked for. */
	weighed?: IBaseHalfWorldWeighedSolid;
	/** The pieces of a board's solid by the steps that made them, where the board stands, once they are asked for. */
	pieces?: readonly IBaseHalfWorldPiece[];
	/** The body less the threads of its holes of a thread, by the thread, once a screw of it is met; nothing where it has none. */
	threadFree?: Map<BaseHalfWorldThread, { readonly body: BaseHalfWorldBody; volume?: number } | undefined>;
}

/** The steps a body was built by: the key of their kept bodies, the steps, and how many of them built. */
interface IMade {
	readonly shape: string;
	readonly steps: readonly BaseHalfWorldStep[];
	/** How many of the steps built. */
	readonly built: number;
	/** The shape and the steps that built, as one text: two bodies with the same text are the same body before they are placed. */
	readonly key: string;
}

/** A piece of a board's solid: what one step of it made, where the board stands. */
export interface IBaseHalfWorldPiece {
	/** The name of the step: a part, the leads of a part, or the board, whose piece is the board after its holes. */
	readonly step: string;
	/** The solid of the step and of each of its copies. */
	readonly bodies: readonly BaseHalfWorldBody[];
	readonly bounds: readonly IBaseHalfWorldBounds[];
}

/** An object as it is built: the steps that make its body, whose bodies are kept under `shape`, and where it stands. */
interface IResolved {
	readonly shape: string;
	readonly steps: readonly BaseHalfWorldStep[];
	/** The placements from the object that has the steps outwards to the object of the world. */
	readonly placements: readonly IPlacement[];
	readonly color: string | undefined;
	readonly density: number | undefined;
	readonly mass?: number;
	readonly from: { readonly file: string; readonly object: string } | undefined;
	/** The board file whose solid the steps make, or nothing. */
	readonly board: string | undefined;
	/** The fastener whose body the steps make, or nothing. */
	readonly fastener?: BaseHalfWorldFastener;
}

/** Two bodies that share less than this, in cubic millimetres, only touch. */
export const BASEHALF_WORLD_SHARED_LEAST = 1e-6;

/** Two objects whose bodies share space. */
export interface IBaseHalfWorldInterference {
	readonly a: string;
	readonly b: string;
	/** The volume they share, in cubic millimetres, true to a thousandth of itself; NaN where no way of the kernel's measures it. */
	readonly volume: number;
}

/** A face as a list of faces gives it. */
/** An edge of the outline a plane cuts of a body. */
export interface IBaseHalfWorldOutlineEdge {
	readonly from: BaseHalfWorldVec3;
	readonly to: BaseHalfWorldVec3;
	/** The point half way along the edge. */
	readonly middle: BaseHalfWorldVec3;
	readonly straight: boolean;
	/** For an edge that is not straight: whether it is part of a circle. */
	readonly circular: boolean;
	/** For a curve that is no part of a circle: the name of the face of the body it is cut from, where it is known. */
	readonly face?: string;
}

export interface IBaseHalfWorldListedFace {
	readonly names: readonly string[];
	readonly kind: BaseHalfWorldFaceKind;
	/** A point of the face. */
	readonly at: BaseHalfWorldVec3;
	/** Of a plane: the direction out of the body. */
	readonly normal?: BaseHalfWorldVec3;
	/** Of a cylinder, a cone, and a torus: a point of the axis and its direction, of length 1. */
	readonly axis?: { readonly at: BaseHalfWorldVec3; readonly along: BaseHalfWorldVec3 };
	/** Of a sphere: its middle. */
	readonly center?: BaseHalfWorldVec3;
	/** Of a cylinder and a sphere; of a cone, at the axis's point; of a torus, of its ring. */
	readonly radius?: number;
	/** Of a cone: how much the radius grows for each millimetre along the axis. */
	readonly grows?: number;
	/** Of a torus: the radius of its tube. */
	readonly tube?: number;
}

/** The least distance between two named things, with the point of each where they are that near. */
export interface IBaseHalfWorldGapFound {
	readonly a: string;
	readonly b: string;
	readonly distance: number;
	readonly from: BaseHalfWorldVec3;
	readonly to: BaseHalfWorldVec3;
}

/** A gap that was asked between things of which one is not there, in words. */
export class BaseHalfWorldGapError extends Error { }

/** Two objects that share no space and come near each other. */
export interface IBaseHalfWorldNear {
	readonly a: string;
	readonly b: string;
	/** The least distance between their surfaces, in millimetres; 0 where they touch. */
	readonly distance: number;
}

/** How near the triangles of a body's mesh lie to it when nothing else is asked: 0.05 mm, or coarser for a body larger than 2 m. */
function usualTolerance(bounds: IBaseHalfWorldBounds): number {
	const { min, max } = bounds;
	return Math.max(0.05, Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / 40000);
}

/** How fine the volume and the area of a body are worked out: to this part of themselves. */
export const BASEHALF_WORLD_MEASURE_ACCURACY = 1e-6;

class StepError extends Error { }

/** An object that cannot be taken from its file. */
class ObjectError extends Error { }

function stepKey(step: BaseHalfWorldStep): string {
	return JSON.stringify({ ...step, line: undefined, path: undefined });
}

function stands(placement: IPlacement): boolean {
	return placement.at.some(value => value !== 0) || placement.rotate.some(value => value !== 0);
}

export class BaseHalfWorldBuilder {

	/** The bodies after each step, by the file and the object whose steps they are. */
	private readonly shapes = new Map<string, IShape>();
	/** The body of each object of the world where it stands, by the object's name. */
	private readonly placed = new Map<string, IPlaced>();
	/** The volume each pair of bodies shared the last time the pairs were asked, by the numbers of the two bodies. */
	private sharedKnown = new Map<string, number>();
	/** How each pair of bodies lay the last time the near pairs were asked, by the numbers of the two bodies. */
	private distanceKnown = new Map<string, IBaseHalfWorldDistance>();

	constructor(private readonly kernel: IBaseHalfWorldKernel) { }

	/**
	 * Builds a world. `used` holds the world files and the board files it
	 * uses, already read; an object that names a file fails in words without
	 * them.
	 */
	build(world: IBaseHalfWorld, used?: IBaseHalfWorldUsedFiles): IBaseHalfWorldBuild {
		const path = used?.path ?? '';
		const shapes = new Set<string>();
		const objects = world.objects.map(object => {
			let resolved: IResolved;
			try {
				resolved = this.resolve(object, path, used, [path]);
			} catch (error) {
				if (!(error instanceof ObjectError)) {
					throw error;
				}
				this.release(object.name);
				const failed: IBaseHalfWorldBuiltObject = { name: object.name, color: object.color, error: error.message, steps: [], body: undefined, faces: [], faceNames: [], bounds: undefined };
				return failed;
			}
			shapes.add(resolved.shape);
			return this.buildObject(object.name, resolved);
		});
		// What no object of this world uses any more is let go.
		const names = new Set(world.objects.map(object => object.name));
		for (const name of [...this.placed.keys()]) {
			if (!names.has(name)) {
				this.release(name);
			}
		}
		for (const [key, shape] of this.shapes) {
			if (!shapes.has(key)) {
				this.forget(shape, 0);
				this.shapes.delete(key);
			}
		}
		return {
			objects,
			ok: objects.every(object => !object.error && object.steps.every(step => step.state === 'built') && object.bounds?.closed === true && object.bounds.pieces === 1)
		};
	}

	/**
	 * The triangles and edges of a built object, where it stands. They lie
	 * within `tolerance` of the body, or, when none is given, within 0.05 mm
	 * or coarser for a large body; only that mesh is kept.
	 */
	mesh(object: IBaseHalfWorldBuiltObject, tolerance?: number): IBaseHalfWorldMesh | undefined {
		const placed = this.placed.get(object.name);
		if (!placed || placed.body !== object.body) {
			return undefined;
		}
		if (tolerance !== undefined) {
			return this.kernel.mesh(placed.body, tolerance);
		}
		placed.mesh ??= this.kernel.mesh(placed.body, usualTolerance(placed.bounds));
		return placed.mesh;
	}

	/**
	 * The mesh of a built object cut open at a plane across an axis
	 * (docs/specs/worlds.md, "The command for agents"): what lies beyond `at`
	 * towards `side` (1 for the greater values, -1 for the lesser) is taken
	 * away. `cut` is the triangles of the faces the cut left. Nothing when the
	 * whole body is taken away.
	 */
	sectionMesh(object: IBaseHalfWorldBuiltObject, axis: 0 | 1 | 2, at: number, side: 1 | -1): { readonly mesh: IBaseHalfWorldMesh; readonly cut: Uint32Array } | undefined {
		const placed = this.placed.get(object.name);
		if (!placed || placed.body !== object.body) {
			return undefined;
		}
		const { min, max } = placed.bounds;
		if (side > 0 ? at >= max[axis] : at <= min[axis]) {
			const whole = this.mesh(object);
			return whole && { mesh: whole, cut: new Uint32Array(0) };
		}
		if (side > 0 ? at <= min[axis] : at >= max[axis]) {
			return undefined;
		}
		const margin = 1 + Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]);
		const from: [number, number, number] = [min[0] - margin, min[1] - margin, min[2] - margin];
		const to: [number, number, number] = [max[0] + margin, max[1] + margin, max[2] + margin];
		if (side > 0) {
			from[axis] = at;
		} else {
			to[axis] = at;
		}
		const away = this.kernel.box(from, to);
		let open: BaseHalfWorldBody;
		try {
			open = this.kernel.combine(placed.body, away, 'cut');
		} finally {
			this.kernel.release(away);
		}
		try {
			const mesh = this.kernel.mesh(open, usualTolerance(placed.bounds));
			// A triangle of a face the cut left has its three corners in the plane.
			const cut: number[] = [];
			const inPlane = (corner: number) => Math.abs(mesh.positions[corner * 3 + axis] - at) < 1e-4;
			for (let index = 0; index < mesh.triangles.length; index += 3) {
				if (inPlane(mesh.triangles[index]) && inPlane(mesh.triangles[index + 1]) && inPlane(mesh.triangles[index + 2])) {
					cut.push(index / 3);
				}
			}
			return { mesh, cut: Uint32Array.from(cut) };
		} finally {
			this.kernel.release(open);
		}
	}

	/**
	 * The outline of a built object where a plane cuts it: the edges the cut
	 * leaves in the plane, each straight or by three points of its curve, with
	 * whether that curve is part of a circle. Nothing for a plane that does
	 * not meet the body.
	 */
	outline(object: IBaseHalfWorldBuiltObject, axis: 0 | 1 | 2, at: number): readonly IBaseHalfWorldOutlineEdge[] | undefined {
		const placed = this.placed.get(object.name);
		if (!placed || placed.body !== object.body) {
			return undefined;
		}
		const { min, max } = placed.bounds;
		if (at <= min[axis] || at >= max[axis]) {
			return undefined;
		}
		const margin = 1 + Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]);
		const from: [number, number, number] = [min[0] - margin, min[1] - margin, min[2] - margin];
		const to: [number, number, number] = [max[0] + margin, max[1] + margin, max[2] + margin];
		from[axis] = at;
		const away = this.kernel.box(from, to);
		let open: BaseHalfWorldBody;
		try {
			open = this.kernel.combine(placed.body, away, 'cut');
		} finally {
			this.kernel.release(away);
		}
		try {
			const surfaces = this.kernel.surfaces(open);
			const inPlane = (point: BaseHalfWorldVec3) => Math.abs(point[axis] - at) < 1e-6;
			const edges: IBaseHalfWorldOutlineEdge[] = [];
			for (const edge of this.kernel.edges(open)) {
				if (!inPlane(edge.from) || !inPlane(edge.to) || !inPlane(edge.middle)) {
					continue;
				}
				// A curve in the plane is part of a circle where the face it borders is round about an axis that stands on the plane, or is a sphere.
				const round = edge.straight || edge.faces.some(face => {
					const surface = surfaces[face];
					return surface.kind === 'sphere' || ((surface.kind === 'cylinder' || surface.kind === 'cone' || surface.kind === 'torus') && Math.abs(Math.abs(surface.axis[axis]) - 1) < 1e-9);
				});
				// A curve that is none is told with the face of the body it is cut from.
				const cut = round ? -1 : this.kernel.faceAt(placed.body, edge.middle);
				edges.push({ from: edge.from, to: edge.to, middle: edge.middle, straight: edge.straight, circular: round, ...cut >= 0 ? { face: baseHalfWorldFaceNameText(placed.names[cut][0]) } : {} });
			}
			return edges;
		} finally {
			this.kernel.release(open);
		}
	}

	/**
	 * Every face of a built object: its names, what its surface is, a point of
	 * it, and the numbers of a plain surface, by which what lies between two
	 * faces is worked out: a plane's direction out of the body, the axis and the
	 * radius of what is round.
	 */
	faceList(object: IBaseHalfWorldBuiltObject): IBaseHalfWorldListedFace[] {
		const placed = this.placed.get(object.name);
		if (!placed || placed.body !== object.body) {
			return [];
		}
		const surfaces = this.kernel.surfaces(placed.body);
		return this.kernel.faces(placed.body).map((face, index) => {
			const surface = surfaces[index];
			const axis = { at: surface.at, along: surface.axis };
			return {
				names: placed.names[index].map(baseHalfWorldFaceNameText), kind: face.kind, at: face.point,
				...(surface.kind === 'plane' ? { normal: surface.axis }
					: surface.kind === 'cylinder' ? { axis, radius: surface.radius }
						: surface.kind === 'cone' ? { axis, radius: surface.radius, grows: surface.other }
							: surface.kind === 'sphere' ? { center: surface.at, radius: surface.radius }
								: surface.kind === 'torus' ? { axis, radius: surface.radius, tube: surface.other }
									: {})
			};
		});
	}

	/**
	 * The least distance between two things that are named
	 * (docs/specs/worlds.md, "How near objects come"): each an object, or
	 * faces of an object written as its name, a dot, and a face name, which
	 * means every face whose name continues it. Fails in words for a name that
	 * names nothing.
	 */
	gap(build: IBaseHalfWorldBuild, a: string, b: string): IBaseHalfWorldGapFound {
		const meant = (written: string) => {
			const dot = written.indexOf('.');
			const objectName = dot < 0 ? written : written.slice(0, dot);
			const object = build.objects.find(candidate => candidate.name === objectName);
			const placed = object && this.placed.get(object.name);
			if (!object || !placed || placed.body !== object.body) {
				throw new BaseHalfWorldGapError(`"${written}" names no object that built; the world has ${build.objects.filter(candidate => candidate.body !== undefined).map(candidate => `"${candidate.name}"`).join(', ') || 'none'}.`);
			}
			if (dot < 0) {
				return { body: placed.body, faces: [] as number[] };
			}
			const face = written.slice(dot + 1);
			const faces = placed.names.flatMap((names, index) => named(face, names) ? [index] : []);
			if (faces.length === 0) {
				throw new BaseHalfWorldGapError(`The object "${objectName}" has no face "${face}".`);
			}
			return { body: placed.body, faces };
		};
		const first = meant(a), second = meant(b);
		const found = this.kernel.gap(first.body, first.faces, second.body, second.faces);
		return { a, b, distance: found.distance, from: found.from, to: found.to };
	}

	/**
	 * The pairs of objects that share no space and whose surfaces come nearer
	 * than `within` (docs/specs/worlds.md, "How near objects come"). Only
	 * objects whose boxes come that near are measured, and a pair whose two
	 * bodies are those of the last time is not measured again.
	 */
	near(build: IBaseHalfWorldBuild, within: number): IBaseHalfWorldNear[] {
		const found: IBaseHalfWorldNear[] = [];
		const known = new Map<string, IBaseHalfWorldDistance>();
		const solids = build.objects.filter(object => object.body !== undefined && this.placed.get(object.name)?.body === object.body);
		for (let i = 0; i < solids.length; i++) {
			for (let j = i + 1; j < solids.length; j++) {
				const a = solids[i], b = solids[j];
				const gaps = [0, 1, 2].map(axis => Math.max(0, a.bounds!.min[axis] - b.bounds!.max[axis], b.bounds!.min[axis] - a.bounds!.max[axis]));
				if (Math.hypot(gaps[0], gaps[1], gaps[2]) >= within) {
					continue;
				}
				// Two bodies that were measured the last time are as far apart as they were.
				const pair = `${a.body},${b.body}`;
				const between = this.distanceKnown.get(pair) ?? this.kernel.distance(a.body!, b.body!);
				known.set(pair, between);
				// A distance that is the one asked, to the millionth of a millimetre, is not nearer than it.
				if (between.lies !== 'sharing' && between.distance < within - 1e-9) {
					found.push({ a: a.name, b: b.name, distance: between.distance });
				}
			}
		}
		this.distanceKnown = known;
		return found;
	}

	/**
	 * Where a built object stands (docs/specs/worlds.md, "Between the
	 * poses"): two objects keep their places to each other along a way where
	 * each is made the same at every value and the one's matrix is the
	 * other's turned and moved the same way.
	 */
	standing(object: IBaseHalfWorldBuiltObject): IBaseHalfWorldMotionStanding | undefined {
		const placed = this.placed.get(object.name);
		if (!placed || placed.body !== object.body) {
			return undefined;
		}
		const moves = placed.placements.map(placement => placementOf(placement.rotate, placement.at));
		const to = (point: BaseHalfWorldVec3) => moves.reduce((at, move) => move(at), point);
		const [origin, x, y, z] = [to([0, 0, 0]), to([1, 0, 0]), to([0, 1, 0]), to([0, 0, 1])];
		const matrix = [0, 1, 2].flatMap(row => [x[row] - origin[row], y[row] - origin[row], z[row] - origin[row], origin[row]]);
		return { made: placed.made.key, matrix };
	}

	/**
	 * The step whose face a point of a built object lies on, by the first name
	 * of that face; nothing where the point lies on no face of the body.
	 */
	stepAt(object: IBaseHalfWorldBuiltObject, point: BaseHalfWorldVec3): string | undefined {
		const placed = this.placed.get(object.name);
		if (!placed || placed.body !== object.body) {
			return undefined;
		}
		const face = this.kernel.faceAt(placed.body, point);
		return face >= 0 ? placed.names[face][0].step : undefined;
	}

	/**
	 * The pieces of a board's solid where the board stands, by the steps that
	 * made them (docs/specs/worlds.md, "A board in a world"): the board after
	 * its holes, and the solid of each step that adds to it, a part or the
	 * leads of a part, with its copies. Nothing for an object that is no
	 * board. They are made when first asked for, and kept with the body.
	 */
	pieces(object: IBaseHalfWorldBuiltObject): readonly IBaseHalfWorldPiece[] | undefined {
		const placed = this.placed.get(object.name);
		if (!placed || placed.body !== object.body || object.board === undefined) {
			return undefined;
		}
		const stages = this.shapes.get(placed.made.shape)?.stages ?? [];
		const steps = placed.made.steps;
		if (placed.pieces || stages.length === 0) {
			return placed.pieces;
		}
		const pieces: IBaseHalfWorldPiece[] = [];
		// Every body made here is the pieces' own: turned and moved where the board is, or a copy of a kept one.
		const where = (body: BaseHalfWorldBody, kept: boolean) => {
			if (placed.placements.length === 0) {
				return kept ? this.kernel.placed(body, [0, 0, 0], [0, 0, 0]) : body;
			}
			const moved = this.placedBody(body, placed.placements);
			if (!kept) {
				this.kernel.release(body);
			}
			return moved;
		};
		try {
			// The board is the body after the steps that take its holes out of it.
			let board = 0;
			while (board + 1 < stages.length && isBaseHalfWorldMaker(steps[board + 1]) && (steps[board + 1] as BaseHalfWorldMakerStep).mode === 'cut') {
				board++;
			}
			const boardBody = where(stages[board].body, true);
			pieces.push({ step: steps[0].name, bodies: [boardBody], bounds: [this.kernel.bounds(boardBody)] });
			for (let index = board + 1; index < stages.length; index++) {
				const step = steps[index];
				if (!isBaseHalfWorldMaker(step) || step.mode !== 'add') {
					continue;
				}
				const made: BaseHalfWorldBody[] = [];
				try {
					made.push(this.solid(step, step.do === 'extrude' || step.do === 'revolve' ? baseHalfWorldOutline(step.profile) : undefined));
					for (const copy of step.copies.map(rigidOf)) {
						made.push(this.copyOf(made[0], copy));
					}
				} catch (error) {
					made.forEach(body => this.kernel.release(body));
					throw error;
				}
				const bodies = made.map(body => where(body, false));
				pieces.push({ step: step.name, bodies, bounds: bodies.map(body => this.kernel.bounds(body)) });
			}
		} catch (error) {
			pieces.forEach(piece => piece.bodies.forEach(body => this.kernel.release(body)));
			throw error;
		}
		placed.pieces = pieces;
		return pieces;
	}

	/**
	 * The pieces of two objects that share space, where one of them or both is
	 * a board (docs/specs/worlds.md, "Objects that share space"): each step of
	 * a board's solid whose own piece shares more than
	 * `BASEHALF_WORLD_SHARED_LEAST` with the other object, or with a piece of
	 * the other board, named after the object and a dot (`pcb.J2`), with the
	 * volume it shares. Nothing where neither is a board.
	 */
	boardShares(build: IBaseHalfWorldBuild, pair: { readonly a: string; readonly b: string }): IBaseHalfWorldInterference[] | undefined {
		const first = build.objects.find(object => object.name === pair.a), second = build.objects.find(object => object.name === pair.b);
		if (!first?.body || !second?.body || !first.bounds || !second.bounds) {
			return undefined;
		}
		const piecesOf = (object: IBaseHalfWorldBuiltObject) => this.pieces(object)?.map(piece => ({ name: `${object.name}.${piece.step}`, bodies: piece.bodies, bounds: piece.bounds }));
		const firstPieces = piecesOf(first), secondPieces = piecesOf(second);
		if (!firstPieces && !secondPieces) {
			return undefined;
		}
		const whole = (object: IBaseHalfWorldBuiltObject) => [{ name: object.name, bodies: [object.body!], bounds: [object.bounds!] }];
		const volumes = new Map<BaseHalfWorldBody, number>();
		const volumeOf = (body: BaseHalfWorldBody) => {
			const object = body === first.body ? first : body === second.body ? second : undefined;
			if (object) {
				return this.measure(object)?.volume ?? NaN;
			}
			let volume = volumes.get(body);
			if (volume === undefined) {
				volume = this.kernel.measure(body, BASEHALF_WORLD_MEASURE_ACCURACY).volume;
				volumes.set(body, volume);
			}
			return volume;
		};
		const apart = (one: IBaseHalfWorldBounds, other: IBaseHalfWorldBounds) => [0, 1, 2].some(axis => one.max[axis] <= other.min[axis] || other.max[axis] <= one.min[axis]);
		const found: IBaseHalfWorldInterference[] = [];
		for (const one of firstPieces ?? whole(first)) {
			for (const other of secondPieces ?? whole(second)) {
				let volume = 0;
				one.bodies.forEach((body, i) => other.bodies.forEach((otherBody, j) => {
					if (!apart(one.bounds[i], other.bounds[j])) {
						volume += this.sharedOf(body, otherBody, volumeOf);
					}
				}));
				if (!(volume <= BASEHALF_WORLD_SHARED_LEAST)) {
					found.push({ a: one.name, b: other.name, volume });
				}
			}
		}
		return found;
	}

	/**
	 * The walls of a built object that are thinner than `under`, the thinnest
	 * first, each between two faces by their names (docs/specs/worlds.md,
	 * "How thin a body is"). It is measured on a mesh that lies at least as
	 * near to the body as a twentieth of what is asked.
	 */
	thin(object: IBaseHalfWorldBuiltObject, under: number): { readonly between: readonly [string, string]; readonly thickness: number; readonly at: BaseHalfWorldVec3 }[] {
		const placed = this.placed.get(object.name);
		if (!placed || placed.body !== object.body) {
			return [];
		}
		const usual = usualTolerance(placed.bounds);
		const mesh = under / 20 < usual ? this.kernel.mesh(placed.body, Math.max(0.001, under / 20)) : this.mesh(object)!;
		const name = (face: number) => baseHalfWorldFaceNameText(placed.names[face][0]);
		return baseHalfWorldThinWalls(mesh, under).map(wall => ({ between: [name(wall.faces[0]), name(wall.faces[1])], thickness: wall.thickness, at: [wall.at[0], wall.at[1], wall.at[2]] }));
	}

	/**
	 * The volume and the area of a built object, to a millionth of themselves.
	 * Working them out takes as long as building, and far longer when asked
	 * for finer, so it is done when they are asked for.
	 */
	measure(object: IBaseHalfWorldBuiltObject): IBaseHalfWorldMeasure | undefined {
		const placed = this.placed.get(object.name);
		if (!placed || placed.body !== object.body) {
			return undefined;
		}
		placed.measure ??= this.kernel.measure(placed.body, BASEHALF_WORLD_MEASURE_ACCURACY);
		return placed.measure;
	}

	/**
	 * The solid of a built object that a run weighs a body by
	 * (docs/specs/world-physics.md, "Mass", D220, D224): its volume and its
	 * centre as the kernel measures them, and its inertia about that centre,
	 * of a density of 1, from its triangles and what lies between them and its
	 * faces (`baseHalfWorldInertiaOfSolid`). Nothing for an object that is no
	 * closed solid.
	 */
	weighed(object: IBaseHalfWorldBuiltObject): IBaseHalfWorldWeighedSolid | undefined {
		const placed = this.placed.get(object.name);
		if (!placed || placed.body !== object.body || !placed.bounds.closed) {
			return undefined;
		}
		if (!placed.weighed) {
			const measure = this.measure(object), mesh = this.mesh(object);
			if (!measure || !(measure.volume > 0) || !mesh || mesh.triangles.length === 0) {
				return undefined;
			}
			const inertia = baseHalfWorldInertiaOfSolid(measure.volume, measure.centre, mesh, BASEHALF_WORLD_MEASURE_ACCURACY);
			placed.weighed = { volume: measure.volume, centre: measure.centre, inertia };
		}
		return placed.weighed;
	}

	/**
	 * The pairs of objects whose bodies share space, with the volume each pair
	 * shares (docs/specs/worlds.md, "Objects that share space"). Only objects
	 * whose boxes overlap are asked, and a pair whose two bodies are those of
	 * the last time is not worked out again. A volume that no way of the
	 * kernel's measures is NaN.
	 */
	interferences(build: IBaseHalfWorldBuild): IBaseHalfWorldInterference[] {
		const found: IBaseHalfWorldInterference[] = [];
		const known = new Map<string, number>();
		const solids = build.objects.filter(object => object.body !== undefined && object.bounds?.closed && this.placed.get(object.name)?.body === object.body);
		for (let i = 0; i < solids.length; i++) {
			for (let j = i + 1; j < solids.length; j++) {
				const a = solids[i], b = solids[j];
				const apart = [0, 1, 2].some(axis => a.bounds!.max[axis] <= b.bounds!.min[axis] || b.bounds!.max[axis] <= a.bounds!.min[axis]);
				if (apart) {
					continue;
				}
				// The kernel never gives a number to a body twice, so the two numbers say the two bodies.
				const pair = `${a.body},${b.body}`;
				const volume = this.sharedKnown.get(pair) ?? this.sharedVolume(a, b);
				known.set(pair, volume);
				if (!(volume <= BASEHALF_WORLD_SHARED_LEAST)) {
					found.push({ a: a.name, b: b.name, volume });
				}
			}
		}
		this.sharedKnown = known;
		return found;
	}

	/**
	 * The volume of the space two closed bodies both hold, as the kernel's
	 * intersection of them holds it, also where that space is in pieces that
	 * meet along an edge. Where the intersection is no closed solid, or the
	 * kernel cannot make it, and the kernel's own test of how two bodies lie
	 * says they share space or that one is inside the other, it is what the
	 * first loses when the second is taken out of it, or what the second
	 * loses, or what the two lose when they are united: the first of these
	 * that is a closed solid. NaN where none is. Each is measured as finely as
	 * a body is, so that the ways agree.
	 */
	private sharedVolume(first: IBaseHalfWorldBuiltObject, second: IBaseHalfWorldBuiltObject): number {
		// A screw shares its thread with an object that has a thread of its own (docs/specs/worlds.md, "A screw in its thread").
		const one = this.meetsScrew(first, second.thread), other = this.meetsScrew(second, first.thread);
		return this.sharedOf(one.body, other.body, body => body === one.body ? one.volume() : other.volume());
	}

	/** The volume two closed bodies share, as `sharedVolume` works it out; `whole` is the volume of either of the two. */
	private sharedOf(a: BaseHalfWorldBody, b: BaseHalfWorldBody, whole: (body: BaseHalfWorldBody) => number): number {
		// An answer no two bodies can give is not taken (D178): where two cylinders whose axes are parallel cross, the kernel's
		// intersection may be the whole of one of them, and a difference or a union may leave one out whole.
		const possible = (volume: number) => baseHalfWorldPossibleShare(this.kernel, a, b, volume, whole, BASEHALF_WORLD_SHARED_LEAST);
		try {
			const volume = this.kernel.shared(a, b, BASEHALF_WORLD_MEASURE_ACCURACY);
			if (possible(volume)) {
				return volume;
			}
		} catch (error) {
			// Faces that close no space (BASEHALF_WORLD_KERNEL_SHARED_OPEN) are an open intersection, or what two
			// bodies that only touch leave, and how the two lie tells which; as it does where the kernel refused the intersection.
			if (!(error instanceof BaseHalfWorldKernelError)) {
				throw error;
			}
		}
		const lies = this.kernel.distance(a, b).lies;
		if (lies === 'apart' || lies === 'touching') {
			return 0;
		}
		// What is left of a body when another is taken out of or added to it, where that is a closed solid; 0 where nothing
		// is left. Of two bodies that cross each other, neither takes the other away whole: the kernel saying so is wrong.
		const left = (one: BaseHalfWorldBody, other: BaseHalfWorldBody, mode: 'cut' | 'add'): number | undefined => {
			let rest: BaseHalfWorldBody;
			try {
				rest = this.kernel.combine(one, other, mode);
			} catch (error) {
				if (error instanceof BaseHalfWorldKernelError) {
					return error.message === BASEHALF_WORLD_KERNEL_ALL_TAKEN && lies === 'inside' ? 0 : undefined;
				}
				throw error;
			}
			try {
				return this.kernel.bounds(rest).closed ? this.kernel.measure(rest, BASEHALF_WORLD_MEASURE_ACCURACY).volume : undefined;
			} finally {
				this.kernel.release(rest);
			}
		};
		const firstLeft = left(a, b, 'cut');
		if (firstLeft !== undefined && possible(whole(a) - firstLeft)) {
			return whole(a) - firstLeft;
		}
		const secondLeft = left(b, a, 'cut');
		if (secondLeft !== undefined && possible(whole(b) - secondLeft)) {
			return whole(b) - secondLeft;
		}
		const united = left(a, b, 'add');
		return united !== undefined && possible(whole(a) + whole(b) - united) ? whole(a) + whole(b) - united : NaN;
	}

	/**
	 * An object's body as a screw of a thread meets it (docs/specs/worlds.md,
	 * "A screw in its thread"): less the thread of each of its holes of that
	 * thread, by `tap` or by `pilot`, which a nut and a standoff have too. The
	 * object's own body where no screw is asked of or the object has no such
	 * hole. What is made is kept with the body, for each thread.
	 */
	private meetsScrew(object: IBaseHalfWorldBuiltObject, thread: BaseHalfWorldThread | undefined): { readonly body: BaseHalfWorldBody; readonly volume: () => number } {
		const own = { body: object.body!, volume: () => this.measure(object)?.volume ?? NaN };
		const placed = this.placed.get(object.name);
		if (thread === undefined || !placed || placed.body !== object.body) {
			return own;
		}
		placed.threadFree ??= new Map();
		if (!placed.threadFree.has(thread)) {
			placed.threadFree.set(thread, this.withoutThreads(placed, thread));
		}
		const free = placed.threadFree.get(thread);
		return free ? { body: free.body, volume: () => free.volume ??= this.kernel.measure(free.body, BASEHALF_WORLD_MEASURE_ACCURACY).volume } : own;
	}

	/** A placed body less the threads of those of its holes that built and have the thread; nothing where none has, or the kernel cannot take them out. */
	private withoutThreads(placed: IPlaced, thread: BaseHalfWorldThread): { readonly body: BaseHalfWorldBody } | undefined {
		const holes = placed.made.steps.slice(0, placed.made.built).filter((step): step is IBaseHalfWorldHoleStep => step.do === 'hole' && baseHalfWorldHoleThread(step) === thread);
		if (holes.length === 0) {
			return undefined;
		}
		let body = placed.body;
		const made: BaseHalfWorldBody[] = [];
		try {
			for (const hole of holes) {
				const first = baseHalfWorldThreadSolid(this.kernel, hole, thread);
				made.push(first);
				for (const copy of hole.copies.map(rigidOf)) {
					made.push(this.copyOf(first, copy));
				}
			}
			for (const each of made) {
				const where = placed.placements.length > 0 ? this.placedBody(each, placed.placements) : each;
				try {
					const next = this.kernel.combine(body, where, 'cut');
					if (body !== placed.body) {
						this.kernel.release(body);
					}
					body = next;
				} finally {
					if (where !== each) {
						this.kernel.release(where);
					}
				}
			}
			return { body };
		} catch (error) {
			if (!(error instanceof BaseHalfWorldKernelError)) {
				throw error;
			}
			// Where the threads cannot be taken out, the screw meets the whole body, and what it shares there is counted.
			if (body !== placed.body) {
				this.kernel.release(body);
			}
			return undefined;
		} finally {
			made.forEach(each => this.kernel.release(each));
		}
	}

	/**
	 * The built objects as the text of one STEP file, each a solid of its own
	 * with its exact faces, its name and its colour, where they stand
	 * (docs/specs/worlds.md, "The command for agents"); with `only`, the objects
	 * of those names. Nothing when no object has a body.
	 */
	step(build: IBaseHalfWorldBuild, title: string, only?: ReadonlySet<string>): string | undefined {
		const bodies = build.objects.flatMap(object => object.body !== undefined && (only?.has(object.name) ?? true) && this.placed.get(object.name)?.body === object.body
			? [{ body: object.body, name: object.name, color: object.color }] : []);
		return bodies.length > 0 ? this.kernel.step(bodies, title) : undefined;
	}

	/**
	 * The triangles and edges of the space two objects share, so that a person
	 * sees where they meet; nothing for objects that share none.
	 */
	sharedMesh(build: IBaseHalfWorldBuild, pair: IBaseHalfWorldInterference): IBaseHalfWorldMesh | undefined {
		const objectOf = (name: string) => {
			const object = build.objects.find(candidate => candidate.name === name);
			return object?.body !== undefined && this.placed.get(name)?.body === object.body ? object : undefined;
		};
		const first = objectOf(pair.a), second = objectOf(pair.b);
		if (first === undefined || second === undefined) {
			return undefined;
		}
		// What a screw shares with its thread is not drawn (docs/specs/worlds.md, "A screw in its thread").
		const a = this.meetsScrew(first, second.thread).body, b = this.meetsScrew(second, first.thread).body;
		let shared: BaseHalfWorldBody;
		try {
			shared = this.kernel.combine(a, b, 'keep');
		} catch (error) {
			if (error instanceof BaseHalfWorldKernelError) {
				return undefined;
			}
			throw error;
		}
		try {
			// What the kernel keeps of two bodies it measured another way may be no part of what they share (D178): a closed
			// solid is drawn only where it holds what was measured.
			if (Number.isFinite(pair.volume) && this.kernel.bounds(shared).closed && !(Math.abs(this.kernel.measure(shared, 1e-4).volume - pair.volume) <= pair.volume * 0.01 + BASEHALF_WORLD_SHARED_LEAST)) {
				return undefined;
			}
			return this.kernel.mesh(shared, 0.05);
		} finally {
			this.kernel.release(shared);
		}
	}

	dispose(): void {
		this.sharedKnown.clear();
		this.distanceKnown.clear();
		for (const name of [...this.placed.keys()]) {
			this.release(name);
		}
		for (const shape of this.shapes.values()) {
			this.forget(shape, 0);
		}
		this.shapes.clear();
	}

	/** Releases the bodies kept of a list of steps from a step on. */
	private forget(shape: IShape, from: number): void {
		for (const stage of shape.stages.splice(from)) {
			this.kernel.release(stage.body);
		}
	}

	/** Releases the body of an object where it stands, and the pieces and the bodies without threads made of it. */
	private release(name: string): void {
		const placed = this.placed.get(name);
		if (placed?.own) {
			this.kernel.release(placed.body);
		}
		for (const piece of placed?.pieces ?? []) {
			piece.bodies.forEach(body => this.kernel.release(body));
		}
		for (const free of placed?.threadFree?.values() ?? []) {
			if (free) {
				this.kernel.release(free.body);
			}
		}
		this.placed.delete(name);
	}

	/**
	 * The steps that make an object's body and where it stands: its own, or
	 * those of the object it is taken from, in whichever file they are.
	 * `trail` is the files that led here, the world's first.
	 */
	private resolve(object: IBaseHalfWorldObject, path: string, used: IBaseHalfWorldUsedFiles | undefined, trail: readonly string[]): IResolved {
		// Where the object stands, and then each turn about a line, as a turn about the origin and a move.
		const placement: readonly IPlacement[] = [{ rotate: object.rotate, at: object.at }, ...object.turns.map(turn => {
			const rigid = rigidOf({ turn, move: [0, 0, 0] });
			return { rotate: rigid.rotate, at: rigid.move };
		})];
		// What is wrong with a file, as a sentence that names it.
		const problemOf = (written: string, problem: string) => `The file ${written} ${problem}${/[.!?]$/.test(problem) ? '' : '.'}`;
		if (object.board !== undefined) {
			// A board is the steps that the engine of boards made of it: its solid, in the board's own directions.
			const file = baseHalfWorldUsedPath(path, object.board);
			if (!used?.boards) {
				throw new ObjectError(`The board ${object.board} was not read: a world with a board is built by the command for agents, and not yet for a card or a view.`);
			}
			const found = used.boards.get(file);
			if (!found?.steps) {
				throw new ObjectError(problemOf(object.board, found?.problem ?? BASEHALF_WORLD_FILE_NOT_THERE));
			}
			// The bodies are kept by the board file, so that every object that is this board shares them.
			return { shape: `${file}\n board`, steps: found.steps, placements: placement, color: object.color ?? BASEHALF_WORLD_BOARD_COLOR, density: object.density ?? baseHalfWorldMaterial(object.material)?.density, mass: object.mass, from: undefined, board: file };
		}
		if (object.fastener) {
			// A fastener is the steps its standard's sizes make, kept by its name, so that every object that is that fastener shares them.
			const steps = baseHalfWorldFastenerSteps(object.fastener, object.line, `${object.path}.fastener`);
			return {
				shape: `fastener\n${object.fastener.name}`, steps, placements: placement, color: object.color ?? BASEHALF_WORLD_FASTENER_COLOR,
				density: object.density ?? baseHalfWorldMaterial(object.material)?.density ?? BASEHALF_WORLD_STEEL_DENSITY, mass: object.mass, from: undefined, board: undefined, fastener: object.fastener
			};
		}
		if (object.gear) {
			// A gear is the steps of its standard's figures, kept by them, so that every object that is that gear shares them (D198).
			const steps = baseHalfWorldGearSteps(object.gear, object.line, `${object.path}.${object.gear.kind === 'spur' ? 'gear' : 'rack'}`);
			return {
				shape: `gear\n${JSON.stringify(object.gear)}`, steps, placements: placement, color: object.color ?? BASEHALF_WORLD_FASTENER_COLOR,
				density: object.density ?? baseHalfWorldMaterial(object.material)?.density, mass: object.mass, from: undefined, board: undefined
			};
		}
		if (!object.source) {
			return { shape: `${path}\n${object.name}`, steps: object.steps, placements: placement, color: object.color, density: object.density ?? baseHalfWorldMaterial(object.material)?.density, mass: object.mass, from: undefined, board: undefined };
		}
		const file = baseHalfWorldUsedPath(path, object.source.file);
		const name = (which: string) => which.slice(which.lastIndexOf('/') + 1);
		if (trail.includes(file)) {
			throw new ObjectError(`${name(file)} would use itself: ${[...trail.slice(trail.indexOf(file)), file].map(name).join(', then ')}.`);
		}
		const found = used?.files.get(file);
		if (!found?.world) {
			throw new ObjectError(problemOf(object.source.file, found?.problem ?? BASEHALF_WORLD_FILE_NOT_THERE));
		}
		const objects = found.world.objects;
		const wanted = object.source.object;
		const taken = wanted === undefined ? (objects.length === 1 ? objects[0] : undefined) : objects.find(candidate => candidate.name === wanted);
		if (!taken) {
			throw new ObjectError(wanted === undefined
				? `The file ${object.source.file} has ${objects.length === 0 ? 'no object' : `${objects.length} objects`}, so "object" says which one is meant${objects.length > 0 ? `: ${objects.map(candidate => `"${candidate.name}"`).join(', ')}` : ''}.`
				: `The file ${object.source.file} has no object named "${wanted}"${objects.length > 0 ? `; it has ${objects.map(candidate => `"${candidate.name}"`).join(', ')}` : ''}.`);
		}
		const inner = this.resolve(taken, file, used, [...trail, file]);
		return {
			shape: inner.shape,
			steps: inner.steps,
			placements: [...inner.placements, ...placement],
			color: object.color ?? inner.color,
			// A part weighs what its own file says, unless the world that uses it says otherwise.
			density: object.density ?? baseHalfWorldMaterial(object.material)?.density ?? inner.density,
			mass: object.mass ?? inner.mass,
			from: inner.from ?? { file, object: taken.name },
			board: inner.board,
			...(inner.fastener ? { fastener: inner.fastener } : {})
		};
	}

	private buildObject(name: string, resolved: IResolved): IBaseHalfWorldBuiltObject {
		let shape = this.shapes.get(resolved.shape);
		if (!shape) {
			shape = { stages: [] };
			this.shapes.set(resolved.shape, shape);
		}
		const keys = resolved.steps.map(stepKey);
		let same = 0;
		while (same < shape.stages.length && same < keys.length && shape.stages[same].key === keys[same]) {
			same++;
		}
		if (same < shape.stages.length) {
			// The bodies of the changed steps go, and with them every object that stands on the last of them.
			const gone = new Set(shape.stages.slice(same).map(stage => stage.body));
			for (const [placedName, placed] of this.placed) {
				if (!placed.own && gone.has(placed.body)) {
					this.release(placedName);
				}
			}
			this.forget(shape, same);
		}

		const steps: IBaseHalfWorldStepResult[] = resolved.steps.slice(0, same).map(step => ({ name: step.name, state: 'built' }));
		for (let index = same; index < resolved.steps.length; index++) {
			const step = resolved.steps[index];
			try {
				const before = shape.stages[index - 1];
				shape.stages.push({ key: keys[index], ...this.buildStep(step, before) });
				steps.push({ name: step.name, state: 'built' });
			} catch (error) {
				if (!(error instanceof StepError)) {
					throw error;
				}
				steps.push({ name: step.name, state: 'failed', error: error.message });
				for (const later of resolved.steps.slice(index + 1)) {
					steps.push({ name: later.name, state: 'not tried' });
				}
				break;
			}
		}

		// A hole made by what goes in it says the sizes it got.
		steps.forEach((result, index) => {
			const step = resolved.steps[index];
			const hole = step.do === 'hole' ? baseHalfWorldHoleSizes(step) : undefined;
			if (hole) {
				steps[index] = { ...result, hole };
			}
		});
		const thread = resolved.fastener && baseHalfWorldScrewThread(resolved.fastener);
		const from = {
			...(resolved.from ? { from: resolved.from } : {}), ...(resolved.board !== undefined ? { board: resolved.board } : {}),
			...(resolved.fastener ? { fastener: resolved.fastener.name } : {}), ...(thread ? { thread } : {})
		};
		const weighs = { ...resolved.density !== undefined ? { density: resolved.density } : {}, ...resolved.mass !== undefined ? { mass: resolved.mass } : {} };
		const last = shape.stages[shape.stages.length - 1];
		if (!last) {
			this.release(name);
			return { name, color: resolved.color, ...weighs, ...from, steps, body: undefined, faces: [], faceNames: [], bounds: undefined };
		}
		const placements = resolved.placements.filter(stands);
		const made: IMade = { shape: resolved.shape, steps: resolved.steps, built: shape.stages.length, key: JSON.stringify([resolved.shape, keys.slice(0, shape.stages.length)]) };
		const key = JSON.stringify([made.key, placements]);
		let placed = this.placed.get(name);
		if (placed?.key !== key) {
			this.release(name);
			placed = this.place(key, made, placements, last);
			this.placed.set(name, placed);
		}
		// A face that a step with a colour of its own made has that colour: the parts on a board.
		const tinted = new Map(resolved.steps.flatMap(step => isBaseHalfWorldMaker(step) && step.color ? [[step.name, step.color] as const] : []));
		const faceColors = tinted.size > 0 ? { faceColors: placed.names.map(names => tinted.get(names[0].step)) } : {};
		return { name, color: resolved.color, ...weighs, ...from, steps, body: placed.body, faces: placed.names.map(names => names[0]), faceNames: placed.names, bounds: placed.bounds, ...faceColors };
	}

	/** The body where the object stands: the last stage's own when the object is neither turned nor moved. */
	private place(key: string, made: IMade, placements: readonly IPlacement[], last: IStage): IPlaced {
		if (placements.length === 0) {
			return { key, body: last.body, own: false, names: last.names, bounds: this.kernel.bounds(last.body), made, placements };
		}
		const body = this.placedBody(last.body, placements);
		// The faces of the placed body are found again by where each face went.
		const moves = placements.map(placement => placementOf(placement.rotate, placement.at));
		const names: BaseHalfWorldFaceNames[] = new Array(last.names.length);
		this.kernel.faces(last.body).forEach((face, index) => {
			const at = this.kernel.faceAt(body, moves.reduce((point, move) => move(point), face.point));
			names[at >= 0 ? at : index] = last.names[index];
		});
		for (let i = 0; i < names.length; i++) {
			names[i] ??= last.names[i];
		}
		return { key, body, own: true, names, bounds: this.kernel.bounds(body), made, placements };
	}

	/** A body turned and moved by each placement in order: the body itself where there is none, and else a body of its own. */
	private placedBody(body: BaseHalfWorldBody, placements: readonly IPlacement[]): BaseHalfWorldBody {
		let placed = body;
		for (const placement of placements) {
			const next = this.kernel.placed(placed, placement.rotate, placement.at);
			if (placed !== body) {
				this.kernel.release(placed);
			}
			placed = next;
		}
		return placed;
	}

	// --- one step

	private buildStep(step: BaseHalfWorldStep, before: IStage | undefined): { body: BaseHalfWorldBody; names: readonly BaseHalfWorldFaceNames[] } {
		if (isBaseHalfWorldMaker(step)) {
			return this.make(step, before);
		}
		if (!before) {
			throw new StepError('There is no body yet for this step to change.');
		}
		switch (step.do) {
			case 'fillet':
			case 'chamfer': {
				const edges = this.chooseEdges(step.edges, before);
				const body = step.do === 'fillet'
					? this.changeEdges(before, edges, 'round', 'radius', step.radius, (chosen, radius) => this.kernel.fillet(before.body, chosen, radius))
					: this.changeEdges(before, edges, 'cut flat', 'distance', step.distance, (chosen, distance) => this.kernel.chamfer(before.body, chosen, distance));
				return { body, names: this.inherit(body, [before], () => [{ step: step.name, copy: 1, face: '' }]) };
			}
			case 'shell': {
				const open: number[] = [];
				for (const written of step.open) {
					const found = before.names.flatMap((names, index) => named(written, names) ? [index] : []);
					if (found.length === 0) {
						throw new StepError(`No face "${written}" is left.`);
					}
					open.push(...found);
				}
				const body = this.kernelDoes('hollow the body', () => this.kernel.shell(before.body, [...new Set(open)], step.wall));
				const rim: BaseHalfWorldFaceNames = [{ step: step.name, copy: 1, face: 'rim' }];
				const names = this.kernel.faces(body).map((face): BaseHalfWorldFaceNames => {
					const same = this.kernel.faceAt(before.body, face.point);
					if (same >= 0) {
						// What is left of a face that was taken away is the rim of the opening.
						return open.includes(same) ? rim : before.names[same];
					}
					// An inner face lies one wall inside the face it is the inside of, and is the inside of each of that face's names.
					const outside: BaseHalfWorldVec3 = [face.point[0] - face.normal[0] * step.wall, face.point[1] - face.normal[1] * step.wall, face.point[2] - face.normal[2] * step.wall];
					const source = this.kernel.faceAt(before.body, outside);
					return source >= 0 && !open.includes(source)
						? before.names[source].map(name => ({ step: step.name, copy: 1, face: `inside.${baseHalfWorldFaceNameText(name)}` }))
						: rim;
				});
				return { body, names };
			}
		}
	}

	private make(written: BaseHalfWorldMakerStep, before: IStage | undefined): { body: BaseHalfWorldBody; names: readonly BaseHalfWorldFaceNames[] } {
		// A profile drawn on a face has its plane where the steps before put that face.
		const step = (written.do === 'extrude' || written.do === 'revolve') && written.on ? { ...written, plane: this.planeOn(written.on, written.plane.origin, before) } : written;
		let outline: BaseHalfWorldOutlinePiece[] | undefined;
		if (step.do === 'extrude' || step.do === 'revolve') {
			try {
				outline = baseHalfWorldOutline(step.profile);
			} catch (error) {
				if (error instanceof BaseHalfWorldOutlineError) {
					throw new StepError(`The profile makes no outline: ${error.message}.`);
				}
				throw error;
			}
		}
		const copies = step.copies.map(rigidOf);
		// The solid and its copies are kept until the faces are named, and released then.
		const solids: BaseHalfWorldBody[] = [];
		// What the step has built so far: the body before it is kept, every other one is released when it is passed.
		let body = before?.body;
		let own = false;
		try {
			solids.push(this.kernelDoes(`make the ${step.do}`, () => this.solid(step, outline)));
			for (const copy of copies) {
				solids.push(this.kernelDoes('copy the solid', () => this.copyOf(solids[0], copy)));
			}
			for (const solid of solids) {
				const target = body;
				const joined = target === undefined
					? this.kernelDoes('copy the solid', () => this.kernel.placed(solid, [0, 0, 0], [0, 0, 0]))
					: this.kernelDoes(step.mode === 'add' ? 'unite the solid with the body' : step.mode === 'cut' ? 'take the solid out of the body' : 'keep what the solid and the body both hold',
						() => this.kernel.combine(target, solid, step.mode));
				if (own && target !== undefined) {
					this.kernel.release(target);
				}
				body = joined;
				own = true;
			}
			// Each face of the new body lies on a face of the body before, whose name it
			// keeps, or on the solid or one of its copies, where it is named by what it
			// is in the step. A face of a solid that was taken out looks the other way.
			const made = body!;
			// What a face of the solid or of a copy is in the step: a face of a copy is seen from where the first solid is.
			const makerName = (copy: number, face: Pick<IBaseHalfWorldKernelFace, 'point' | 'normal'>): IBaseHalfWorldFaceName => ({
				step: step.name, copy: copy + 1,
				face: baseHalfWorldMakerFace(step, outline, copy === 0 ? face : { point: copies[copy - 1].back(face.point), normal: copies[copy - 1].backDirection(face.normal) }, [0, 0, 0])
			});
			const names = this.kernel.faces(made).map((face): BaseHalfWorldFaceNames => {
				if (before) {
					const at = this.kernel.faceAt(before.body, face.point);
					if (at >= 0) {
						return before.names[at];
					}
				}
				const asMade = step.mode === 'cut' ? { point: face.point, normal: [-face.normal[0], -face.normal[1], -face.normal[2]] as const } : face;
				for (let copy = 0; copy < solids.length; copy++) {
					if (this.kernel.faceAt(solids[copy], face.point) >= 0) {
						return [makerName(copy, asMade)];
					}
				}
				return [{ step: step.name, copy: 1, face: '' }];
			});
			// A face of the new body may be made of a face that was there and a face of the solid
			// laid into the same plane, or onto the same round surface. It is found from the other
			// side: each face that was there, and each face of the solid and its copies, gives its
			// name to the face of the new body that its own inner point lies on.
			// The names a face had before the step come first, whichever part of it the kernel's point is in.
			if (before) {
				this.kernel.faces(before.body).forEach((face, index) => {
					const at = this.kernel.faceAt(made, face.point);
					if (at >= 0) {
						names[at] = withNames(before.names[index], names[at]);
					}
				});
			}
			if (step.mode === 'add') {
				solids.forEach((solid, copy) => this.kernel.faces(solid).forEach(face => {
					const at = this.kernel.faceAt(made, face.point);
					if (at >= 0) {
						names[at] = withNames(names[at], [makerName(copy, face)]);
					}
				}));
			}
			return { body: made, names };
		} catch (error) {
			if (own && body !== undefined) {
				this.kernel.release(body);
			}
			throw error;
		} finally {
			for (const solid of solids) {
				this.kernel.release(solid);
			}
		}
	}

	/**
	 * The plane of a flat face of the body: through the face, with the direction
	 * out of the body as its normal, and its origin at the point of the plane
	 * that `at` lies above or below.
	 */
	private planeOn(on: IBaseHalfWorldPlaneOn, at: BaseHalfWorldVec3, before: IStage | undefined): IBaseHalfWorldPlane {
		const faces = before ? this.kernel.faces(before.body) : [];
		const found = faces.filter((_face, index) => named(on.face, before!.names[index]));
		if (found.length === 0) {
			throw new StepError(`No face "${on.face}" is left.`);
		}
		const face = found[0];
		if (face.kind !== 'plane') {
			throw new StepError(`The face "${on.face}" is not flat, so no profile is drawn on it.`);
		}
		const normal = face.normal;
		const dot = (a: BaseHalfWorldVec3, b: BaseHalfWorldVec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
		const flat = (direction: BaseHalfWorldVec3): BaseHalfWorldVec3 => {
			const along = dot(direction, normal);
			return [direction[0] - along * normal[0], direction[1] - along * normal[1], direction[2] - along * normal[2]];
		};
		let right = flat(on.right ?? [1, 0, 0]);
		if (Math.hypot(right[0], right[1], right[2]) < 1e-6) {
			if (on.right) {
				throw new StepError(`"right" is a direction in the plane of the face "${on.face}", so it is not the direction the face looks in.`);
			}
			right = flat([0, 1, 0]);
		}
		const size = Math.hypot(right[0], right[1], right[2]);
		const u: BaseHalfWorldVec3 = [right[0] / size, right[1] / size, right[2] / size];
		const v: BaseHalfWorldVec3 = [normal[1] * u[2] - normal[2] * u[1], normal[2] * u[0] - normal[0] * u[2], normal[0] * u[1] - normal[1] * u[0]];
		const off = dot([at[0] - face.point[0], at[1] - face.point[1], at[2] - face.point[2]], normal);
		return { origin: [at[0] - off * normal[0], at[1] - off * normal[1], at[2] - off * normal[2]], u, v, normal };
	}

	/** The solid of a step made again as a copy makes it: as mirrors show it, or turned and moved. */
	private copyOf(solid: BaseHalfWorldBody, copy: IRigid): BaseHalfWorldBody {
		// A copy in several mirrors is mirrored in one after the other; each body but the last is let go.
		let mirrored = solid;
		for (const axis of copy.mirror?.axes ?? []) {
			const next = this.kernel.mirrored(mirrored, copy.mirror!.at, [axis === 0 ? 1 : 0, axis === 1 ? 1 : 0, axis === 2 ? 1 : 0]);
			if (mirrored !== solid) {
				this.kernel.release(mirrored);
			}
			mirrored = next;
		}
		return mirrored === solid ? this.kernel.placed(solid, copy.rotate, copy.move) : mirrored;
	}

	private solid(step: BaseHalfWorldMakerStep, outline: readonly BaseHalfWorldOutlinePiece[] | undefined): BaseHalfWorldBody {
		switch (step.do) {
			case 'box': return this.kernel.box(step.from, step.to);
			case 'cylinder': return this.kernel.cylinder(step.from, step.to, step.radius);
			case 'cone': return step.radius[0] === step.radius[1]
				? this.kernel.cylinder(step.from, step.to, step.radius[0])
				: this.kernel.cone(step.from, step.to, step.radius[0], step.radius[1]);
			case 'sphere': return this.kernel.sphere(step.center, step.radius);
			case 'torus': return this.kernel.torus(step.center, step.axis, step.radius, step.tube);
			case 'hole': return this.holeSolid(step);
			case 'extrude': return this.kernel.extrude(step.plane, outline!, step.span[0], step.span[1]);
			case 'revolve': return this.kernel.revolve(step.plane, outline!, step.axis, step.angle);
		}
	}

	/**
	 * The solid a hole takes out: its bore, begun a little before `from` and, for
	 * one that goes through, ended a little beyond `to`; and with it the cone of
	 * its sink or the wide bore at its mouth.
	 */
	private holeSolid(step: IBaseHalfWorldHoleStep): BaseHalfWorldBody {
		const deep = Math.hypot(step.to[0] - step.from[0], step.to[1] - step.from[1], step.to[2] - step.from[2]);
		const along = (distance: number): BaseHalfWorldVec3 => [0, 1, 2].map(axis => step.from[axis] + (step.to[axis] - step.from[axis]) * distance / deep) as [number, number, number];
		const reach = BASEHALF_WORLD_HOLE_REACH;
		const bore = this.kernel.cylinder(along(-reach), along(step.through ? deep + reach : deep), step.radius);
		let mouth: BaseHalfWorldBody | undefined;
		try {
			if (step.sink) {
				// The cone widens by this much for each length towards the mouth, and goes on a little before it.
				const slope = Math.tan(step.sink.angle * Math.PI / 360);
				mouth = this.kernel.cone(along(-reach), along((step.sink.radius - step.radius) / slope), step.sink.radius + reach * slope, step.radius);
			} else if (step.counterbore) {
				mouth = this.kernel.cylinder(along(-reach), along(step.counterbore.depth), step.counterbore.radius);
			}
			return mouth === undefined ? bore : this.kernel.combine(bore, mouth, 'add');
		} finally {
			if (mouth !== undefined) {
				this.kernel.release(mouth);
				this.kernel.release(bore);
			}
		}
	}

	private kernelDoes<T>(what: string, operation: () => T): T {
		try {
			return operation();
		} catch (error) {
			if (error instanceof BaseHalfWorldKernelError) {
				throw new StepError(`The engine could not ${what}: ${error.message}.`);
			}
			throw error;
		}
	}

	/**
	 * Rounds the chosen edges or cuts them flat. When the kernel refuses, each
	 * edge is tried alone, and an edge that is refused alone is tried with a
	 * hundredth of the size, so that the error names the edges that cannot be
	 * changed and says whether a smaller size would do.
	 */
	private changeEdges(before: IStage, chosen: readonly number[], what: string, sizeName: string, size: number, change: (edges: readonly number[], size: number) => BaseHalfWorldBody): BaseHalfWorldBody {
		try {
			return change(chosen, size);
		} catch (error) {
			if (!(error instanceof BaseHalfWorldKernelError)) {
				throw error;
			}
			const builds = (edges: readonly number[], withSize: number) => {
				try {
					this.kernel.release(change(edges, withSize));
					return true;
				} catch (refusal) {
					if (!(refusal instanceof BaseHalfWorldKernelError)) {
						throw refusal;
					}
					return false;
				}
			};
			const edges = this.kernel.edges(before.body);
			const number = (value: number) => Math.round(value * 1e3) / 1e3 + 0;
			const describe = (index: number) => {
				const edge = edges[index];
				const [first, second] = edge.faces.map(face => baseHalfWorldFaceNameText(before.names[face][0]));
				return `the edge between "${first}" and "${second}" at [${edge.middle.map(number).join(', ')}]`;
			};
			// The pieces of one edge are tried together: a round cannot stop in the middle of a smooth edge.
			const chains = new Map<number, number[]>();
			for (const index of chosen) {
				const chain = chainOf(edges, index).filter(piece => chosen.includes(piece));
				chains.set(Math.min(...chain), chain);
			}
			const refused = chains.size === 1 ? [...chosen] : [...chains.values()].filter(chain => !builds(chain, size)).flat();
			if (refused.length === 0) {
				throw new StepError(builds(chosen, size / 100)
					? `The engine could not ${what} these ${chosen.length} edges with the ${sizeName} ${number(size)}, though it can ${what} each of them alone: a smaller ${sizeName} builds, so ${number(size)} is too large where the edges come near each other (${error.message}).`
					: `The engine could not ${what} these ${chosen.length} edges together, though it can ${what} each of them alone (${error.message}). Changing them in steps of their own, one after another, may build.`);
			}
			// A far smaller size tells an edge the size is too large for from one the kernel cannot change at all.
			const smaller = refused.filter(index => builds(chainOf(edges, index).filter(piece => chosen.includes(piece)), size / 100));
			const reason = smaller.length === refused.length
				? `a smaller ${sizeName} builds there, so ${number(size)} is too large for ${refused.length === 1 ? 'it' : 'them'}`
				: smaller.length === 0
					? `no ${sizeName} builds there, so it is the shape at ${refused.length === 1 ? 'this edge' : 'these edges'} and not the ${sizeName} that the kernel cannot do`
					: `a smaller ${sizeName} builds at ${smaller.length} of them, and none at the others`;
			const shown = refused.slice(0, 4).map(describe).join('; ');
			const more = refused.length > 4 ? `; and ${refused.length - 4} more` : '';
			throw new StepError(chosen.length === 1
				? `The engine could not ${what} ${shown}: ${reason} (${error.message}).`
				: `The engine could not ${what} ${refused.length} of the ${chosen.length} edges chosen, even alone: ${shown}${more}; ${reason} (${error.message}).`);
		}
	}

	/** The names of a new body's faces: each has the name of the face of an earlier body that it lies on, or a new one. */
	private inherit(body: BaseHalfWorldBody, sources: readonly { readonly body: BaseHalfWorldBody; readonly names: readonly BaseHalfWorldFaceNames[] }[], fresh: () => BaseHalfWorldFaceNames): BaseHalfWorldFaceNames[] {
		return this.kernel.faces(body).map(face => {
			for (const source of sources) {
				const at = this.kernel.faceAt(source.body, face.point);
				if (at >= 0) {
					return source.names[at];
				}
			}
			return fresh();
		});
	}

	// --- choosing edges

	private chooseEdges(choices: readonly BaseHalfWorldEdgeChoice[], stage: IStage): number[] {
		const edges = this.kernel.edges(stage.body);
		const matches = (written: string, face: number) => named(written, stage.names[face]);
		const chosen = new Set<number>();
		for (const choice of choices) {
			// The line where a round face meets itself is no edge of the shape, and no choice finds it.
			const found = edges.flatMap((edge, index) => edge.faces[0] !== edge.faces[1] && this.edgeIsChosen(choice, edge, matches) ? [index] : []);
			if (choice.kind === 'near') {
				found.push(this.kernel.edgeNear(stage.body, choice.point));
			}
			if (found.length === 0) {
				throw new StepError(`${describeChoice(choice)} finds no edge.`);
			}
			found.forEach(index => chosen.add(index));
		}
		// An edge that a seam or a corner of a neighbour cuts in pieces is one edge to whoever chose it: every piece goes with it.
		for (const index of [...chosen]) {
			chainOf(edges, index).forEach(piece => chosen.add(piece));
		}
		return [...chosen].sort((a, b) => a - b);
	}

	private edgeIsChosen(choice: BaseHalfWorldEdgeChoice, edge: IBaseHalfWorldKernelEdge, matches: (written: string, face: number) => boolean): boolean {
		const [first, second] = edge.faces;
		switch (choice.kind) {
			case 'between':
				return (matches(choice.a, first) && matches(choice.b, second)) || (matches(choice.a, second) && matches(choice.b, first));
			case 'around':
				return matches(choice.face, first) !== matches(choice.face, second);
			case 'along': {
				if (!edge.straight) {
					return false;
				}
				const line: BaseHalfWorldVec3 = [edge.to[0] - edge.from[0], edge.to[1] - edge.from[1], edge.to[2] - edge.from[2]];
				const size = Math.hypot(line[0], line[1], line[2]);
				const along = Math.abs(line[0] * choice.direction[0] + line[1] * choice.direction[1] + line[2] * choice.direction[2]) / size;
				return along > 1 - 1e-9 && (choice.of === undefined || matches(choice.of, first) || matches(choice.of, second));
			}
			case 'near':
				return false;
		}
	}
}

/**
 * The pieces of the edge that an edge is a piece of: the edges between the
 * same two faces that meet end to end, the edge itself with them. Two smooth
 * faces meet in a smooth line, so where two such edges share an end, one
 * goes on where the other stops.
 */
function chainOf(edges: readonly IBaseHalfWorldKernelEdge[], index: number): number[] {
	const same = (a: BaseHalfWorldVec3, b: BaseHalfWorldVec3) => Math.abs(a[0] - b[0]) < 1e-7 && Math.abs(a[1] - b[1]) < 1e-7 && Math.abs(a[2] - b[2]) < 1e-7;
	const [first, second] = edges[index].faces;
	if (first === second) {
		return [index];
	}
	const candidates = edges.flatMap((edge, at) => (edge.faces[0] === first && edge.faces[1] === second) || (edge.faces[0] === second && edge.faces[1] === first) ? [at] : []);
	const chain = [index];
	for (let next = 0; next < chain.length; next++) {
		const edge = edges[chain[next]];
		for (const at of candidates) {
			if (!chain.includes(at) && [edge.from, edge.to].some(end => same(end, edges[at].from) || same(end, edges[at].to))) {
				chain.push(at);
			}
		}
	}
	return chain.sort((a, b) => a - b);
}

function describeChoice(choice: BaseHalfWorldEdgeChoice): string {
	switch (choice.kind) {
		case 'between': return `"between": ["${choice.a}", "${choice.b}"]`;
		case 'around': return `"around": "${choice.face}"`;
		case 'along': return `"along": ${JSON.stringify(choice.direction)}${choice.of ? `, "of": "${choice.of}"` : ''}`;
		case 'near': return `"near": ${JSON.stringify(choice.point)}`;
	}
}
