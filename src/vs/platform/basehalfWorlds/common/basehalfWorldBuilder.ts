/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { baseHalfWorldFaceNameMatches, baseHalfWorldFaceNameText, baseHalfWorldMakerFace, IBaseHalfWorldFaceName } from './basehalfWorldFaceNames.js';
import { BaseHalfWorldEdgeChoice, BaseHalfWorldMakerStep, BaseHalfWorldStep, BaseHalfWorldVec3, IBaseHalfWorld, IBaseHalfWorldObject, isBaseHalfWorldMaker } from './basehalfWorldFormat.js';
import { BaseHalfWorldBody, BaseHalfWorldKernelError, BaseHalfWorldOutlinePiece, IBaseHalfWorldBounds, IBaseHalfWorldKernel, IBaseHalfWorldKernelEdge, IBaseHalfWorldMeasure } from './basehalfWorldKernel.js';
import { baseHalfWorldOutline, BaseHalfWorldOutlineError } from './basehalfWorldOutlines.js';
import { IBaseHalfWorldMesh } from './basehalfWorldPicture.js';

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
}

export interface IBaseHalfWorldBuiltObject {
	readonly name: string;
	readonly color: string | undefined;
	readonly steps: readonly IBaseHalfWorldStepResult[];
	/** The body of the steps that built, where the object stands, or nothing when the first step failed. */
	readonly body: BaseHalfWorldBody | undefined;
	/** The name of each face of the body. */
	readonly faces: readonly IBaseHalfWorldFaceName[];
	/** The box that holds the body, and whether the body is one closed solid. */
	readonly bounds: IBaseHalfWorldBounds | undefined;
}

export interface IBaseHalfWorldBuild {
	readonly objects: readonly IBaseHalfWorldBuiltObject[];
	/** Whether every step built and every body is one closed solid. */
	readonly ok: boolean;
}

/** The body after a step, with the names of its faces. */
interface IStage {
	readonly key: string;
	readonly body: BaseHalfWorldBody;
	readonly names: readonly IBaseHalfWorldFaceName[];
}

interface IPlaced {
	readonly key: string;
	readonly body: BaseHalfWorldBody;
	/** Whether `body` is the kernel's own, to be released, and not the last stage's. */
	readonly own: boolean;
	readonly names: readonly IBaseHalfWorldFaceName[];
	readonly bounds: IBaseHalfWorldBounds;
	measure?: IBaseHalfWorldMeasure;
	mesh?: IBaseHalfWorldMesh;
}

interface IKept {
	stages: IStage[];
	placed: IPlaced | undefined;
}

/** Two bodies that share less than this, in cubic millimetres, only touch. */
export const BASEHALF_WORLD_SHARED_LEAST = 1e-6;

/** Two objects whose bodies share space. */
export interface IBaseHalfWorldInterference {
	readonly a: string;
	readonly b: string;
	/** The volume they share, in cubic millimetres, true to a thousandth of itself. */
	readonly volume: number;
}

/** How fine the volume and the area of a body are worked out: to this part of themselves. */
export const BASEHALF_WORLD_MEASURE_ACCURACY = 1e-6;

class StepError extends Error { }

function stepKey(step: BaseHalfWorldStep): string {
	return JSON.stringify({ ...step, line: undefined, path: undefined });
}

export class BaseHalfWorldBuilder {

	private readonly kept = new Map<string, IKept>();

	constructor(private readonly kernel: IBaseHalfWorldKernel) { }

	build(world: IBaseHalfWorld): IBaseHalfWorldBuild {
		const names = new Set(world.objects.map(object => object.name));
		for (const [name, kept] of this.kept) {
			if (!names.has(name)) {
				this.forget(kept, 0);
				this.kept.delete(name);
			}
		}
		const objects = world.objects.map(object => this.buildObject(object));
		return {
			objects,
			ok: objects.every(object => object.steps.every(step => step.state === 'built') && object.bounds?.closed === true)
		};
	}

	/** The triangles and edges of a built object, where it stands. */
	mesh(object: IBaseHalfWorldBuiltObject): IBaseHalfWorldMesh | undefined {
		const placed = this.kept.get(object.name)?.placed;
		if (!placed || placed.body !== object.body) {
			return undefined;
		}
		if (!placed.mesh) {
			const { min, max } = placed.bounds;
			const size = Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]);
			placed.mesh = this.kernel.mesh(placed.body, Math.max(0.05, size / 40000));
		}
		return placed.mesh;
	}

	/**
	 * The volume and the area of a built object, to a millionth of themselves.
	 * Working them out takes as long as building, and far longer when asked
	 * for finer, so it is done when they are asked for.
	 */
	measure(object: IBaseHalfWorldBuiltObject): IBaseHalfWorldMeasure | undefined {
		const placed = this.kept.get(object.name)?.placed;
		if (!placed || placed.body !== object.body) {
			return undefined;
		}
		placed.measure ??= this.kernel.measure(placed.body, BASEHALF_WORLD_MEASURE_ACCURACY);
		return placed.measure;
	}

	/**
	 * The pairs of objects whose bodies share space, with the volume each pair
	 * shares (docs/specs/worlds.md, "Objects that share space"). Only objects
	 * whose boxes overlap are asked.
	 */
	interferences(build: IBaseHalfWorldBuild): IBaseHalfWorldInterference[] {
		const found: IBaseHalfWorldInterference[] = [];
		const solids = build.objects.filter(object => object.body !== undefined && object.bounds?.closed && this.kept.get(object.name)?.placed?.body === object.body);
		for (let i = 0; i < solids.length; i++) {
			for (let j = i + 1; j < solids.length; j++) {
				const a = solids[i], b = solids[j];
				const apart = [0, 1, 2].some(axis => a.bounds!.max[axis] <= b.bounds!.min[axis] || b.bounds!.max[axis] <= a.bounds!.min[axis]);
				if (apart) {
					continue;
				}
				const volume = this.kernel.shared(a.body!, b.body!, 1e-3);
				if (volume > BASEHALF_WORLD_SHARED_LEAST) {
					found.push({ a: a.name, b: b.name, volume });
				}
			}
		}
		return found;
	}

	dispose(): void {
		for (const kept of this.kept.values()) {
			this.forget(kept, 0);
		}
		this.kept.clear();
	}

	/** Releases what was kept of an object from a step on. */
	private forget(kept: IKept, from: number): void {
		if (kept.placed?.own) {
			this.kernel.release(kept.placed.body);
		}
		kept.placed = undefined;
		for (const stage of kept.stages.splice(from)) {
			this.kernel.release(stage.body);
		}
	}

	private buildObject(object: IBaseHalfWorldObject): IBaseHalfWorldBuiltObject {
		let kept = this.kept.get(object.name);
		if (!kept) {
			kept = { stages: [], placed: undefined };
			this.kept.set(object.name, kept);
		}
		const keys = object.steps.map(stepKey);
		let same = 0;
		while (same < kept.stages.length && same < keys.length && kept.stages[same].key === keys[same]) {
			same++;
		}
		const placedKey = JSON.stringify([keys.slice(0, same), object.at, object.rotate]);
		if (same < kept.stages.length || kept.placed?.key !== placedKey) {
			this.forget(kept, same);
		}

		const steps: IBaseHalfWorldStepResult[] = object.steps.slice(0, same).map(step => ({ name: step.name, state: 'built' }));
		for (let index = same; index < object.steps.length; index++) {
			const step = object.steps[index];
			try {
				const before = kept.stages[index - 1];
				kept.stages.push({ key: keys[index], ...this.buildStep(step, before) });
				steps.push({ name: step.name, state: 'built' });
			} catch (error) {
				if (!(error instanceof StepError)) {
					throw error;
				}
				steps.push({ name: step.name, state: 'failed', error: error.message });
				for (const later of object.steps.slice(index + 1)) {
					steps.push({ name: later.name, state: 'not tried' });
				}
				break;
			}
		}

		const last = kept.stages[kept.stages.length - 1];
		if (!last) {
			return { name: object.name, color: object.color, steps, body: undefined, faces: [], bounds: undefined };
		}
		const key = JSON.stringify([keys.slice(0, kept.stages.length), object.at, object.rotate]);
		if (kept.placed?.key !== key) {
			if (kept.placed?.own) {
				this.kernel.release(kept.placed.body);
			}
			kept.placed = this.place(key, object, last);
		}
		return { name: object.name, color: object.color, steps, body: kept.placed.body, faces: kept.placed.names, bounds: kept.placed.bounds };
	}

	/** The body where the object stands: the last stage's own when the object is neither turned nor moved. */
	private place(key: string, object: IBaseHalfWorldObject, last: IStage): IPlaced {
		if (object.at.every(value => value === 0) && object.rotate.every(value => value === 0)) {
			return { key, body: last.body, own: false, names: last.names, bounds: this.kernel.bounds(last.body) };
		}
		const body = this.kernel.placed(last.body, object.rotate, object.at);
		// The faces of the placed body are found again by where each face went.
		const move = placement(object.rotate, object.at);
		const names: IBaseHalfWorldFaceName[] = new Array(last.names.length);
		this.kernel.faces(last.body).forEach((face, index) => {
			const at = this.kernel.faceAt(body, move(face.point));
			names[at >= 0 ? at : index] = last.names[index];
		});
		for (let i = 0; i < names.length; i++) {
			names[i] ??= last.names[i];
		}
		return { key, body, own: true, names, bounds: this.kernel.bounds(body) };
	}

	// --- one step

	private buildStep(step: BaseHalfWorldStep, before: IStage | undefined): { body: BaseHalfWorldBody; names: readonly IBaseHalfWorldFaceName[] } {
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
				const body = this.kernelDoes(step.do === 'fillet' ? 'round these edges' : 'cut these edges flat',
					() => step.do === 'fillet' ? this.kernel.fillet(before.body, edges, step.radius) : this.kernel.chamfer(before.body, edges, step.distance));
				return { body, names: this.inherit(body, [before], () => ({ step: step.name, copy: 1, face: '' })) };
			}
			case 'shell': {
				const open: number[] = [];
				for (const written of step.open) {
					const found = before.names.flatMap((name, index) => baseHalfWorldFaceNameMatches(written, name) ? [index] : []);
					if (found.length === 0) {
						throw new StepError(`No face "${written}" is left.`);
					}
					open.push(...found);
				}
				const body = this.kernelDoes('hollow the body', () => this.kernel.shell(before.body, [...new Set(open)], step.wall));
				const names = this.kernel.faces(body).map((face): IBaseHalfWorldFaceName => {
					const same = this.kernel.faceAt(before.body, face.point);
					if (same >= 0) {
						// What is left of a face that was taken away is the rim of the opening.
						return open.includes(same) ? { step: step.name, copy: 1, face: 'rim' } : before.names[same];
					}
					// An inner face lies one wall inside the face it is the inside of.
					const outside: BaseHalfWorldVec3 = [face.point[0] - face.normal[0] * step.wall, face.point[1] - face.normal[1] * step.wall, face.point[2] - face.normal[2] * step.wall];
					const source = this.kernel.faceAt(before.body, outside);
					return { step: step.name, copy: 1, face: source >= 0 && !open.includes(source) ? `inside.${baseHalfWorldFaceNameText(before.names[source])}` : 'rim' };
				});
				return { body, names };
			}
		}
	}

	private make(step: BaseHalfWorldMakerStep, before: IStage | undefined): { body: BaseHalfWorldBody; names: readonly IBaseHalfWorldFaceName[] } {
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
		const offsets: BaseHalfWorldVec3[] = [[0, 0, 0], ...step.copies];
		// The solid and its copies are kept until the faces are named, and released then.
		const solids: BaseHalfWorldBody[] = [];
		// What the step has built so far: the body before it is kept, every other one is released when it is passed.
		let body = before?.body;
		let own = false;
		try {
			solids.push(this.kernelDoes(`make the ${step.do}`, () => this.solid(step, outline)));
			for (const offset of step.copies) {
				solids.push(this.kernelDoes('copy the solid', () => this.kernel.placed(solids[0], [0, 0, 0], offset)));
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
			const names = this.kernel.faces(made).map((face): IBaseHalfWorldFaceName => {
				if (before) {
					const at = this.kernel.faceAt(before.body, face.point);
					if (at >= 0) {
						return before.names[at];
					}
				}
				const asMade = step.mode === 'cut' ? { point: face.point, normal: [-face.normal[0], -face.normal[1], -face.normal[2]] as const } : face;
				for (let copy = 0; copy < solids.length; copy++) {
					if (this.kernel.faceAt(solids[copy], face.point) >= 0) {
						return { step: step.name, copy: copy + 1, face: baseHalfWorldMakerFace(step, outline, asMade, offsets[copy]) };
					}
				}
				return { step: step.name, copy: 1, face: '' };
			});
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

	private solid(step: BaseHalfWorldMakerStep, outline: readonly BaseHalfWorldOutlinePiece[] | undefined): BaseHalfWorldBody {
		switch (step.do) {
			case 'box': return this.kernel.box(step.from, step.to);
			case 'cylinder': return this.kernel.cylinder(step.from, step.to, step.radius);
			case 'cone': return step.radius[0] === step.radius[1]
				? this.kernel.cylinder(step.from, step.to, step.radius[0])
				: this.kernel.cone(step.from, step.to, step.radius[0], step.radius[1]);
			case 'sphere': return this.kernel.sphere(step.center, step.radius);
			case 'torus': return this.kernel.torus(step.center, step.axis, step.radius, step.tube);
			case 'extrude': return this.kernel.extrude(step.plane, outline!, step.span[0], step.span[1]);
			case 'revolve': return this.kernel.revolve(step.plane, outline!, step.axis, step.angle);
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

	/** The names of a new body's faces: each has the name of the face of an earlier body that it lies on, or a new one. */
	private inherit(body: BaseHalfWorldBody, sources: readonly { readonly body: BaseHalfWorldBody; readonly names: readonly IBaseHalfWorldFaceName[] }[], fresh: () => IBaseHalfWorldFaceName): IBaseHalfWorldFaceName[] {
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
		const matches = (written: string, face: number) => baseHalfWorldFaceNameMatches(written, stage.names[face]);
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

function describeChoice(choice: BaseHalfWorldEdgeChoice): string {
	switch (choice.kind) {
		case 'between': return `"between": ["${choice.a}", "${choice.b}"]`;
		case 'around': return `"around": "${choice.face}"`;
		case 'along': return `"along": ${JSON.stringify(choice.direction)}${choice.of ? `, "of": "${choice.of}"` : ''}`;
		case 'near': return `"near": ${JSON.stringify(choice.point)}`;
	}
}

/** Where a point goes when its object is turned about x, then y, then z, and then moved. */
function placement(rotate: BaseHalfWorldVec3, move: BaseHalfWorldVec3): (point: BaseHalfWorldVec3) => BaseHalfWorldVec3 {
	const [cx, cy, cz] = rotate.map(angle => Math.cos(angle * Math.PI / 180));
	const [sx, sy, sz] = rotate.map(angle => Math.sin(angle * Math.PI / 180));
	return ([x, y, z]) => {
		const y1 = y * cx - z * sx, z1 = y * sx + z * cx;
		const x2 = x * cy + z1 * sy, z2 = -x * sy + z1 * cy;
		const x3 = x2 * cz - y1 * sz, y3 = x2 * sz + y1 * cz;
		return [x3 + move[0], y3 + move[1], z2 + move[2]];
	};
}

/** What a build says, as the command for agents prints it. */
export interface IBaseHalfWorldReport {
	/** Whether every step built, every body is one closed solid, and no two objects share space. */
	readonly ok: boolean;
	readonly objects: readonly object[];
	readonly interferences: readonly IBaseHalfWorldInterference[];
}

/** The report of a build, with the measures of each body and the objects that share space. */
export function baseHalfWorldReport(build: IBaseHalfWorldBuild, builder: BaseHalfWorldBuilder): IBaseHalfWorldReport {
	const round = (value: number) => Math.round(value * 1e4) / 1e4;
	// A measure is true to a millionth of itself, so it is printed with the seven figures that are.
	const measured = (value: number) => Number(value.toPrecision(7));
	const interferences = builder.interferences(build).map(pair => ({ a: pair.a, b: pair.b, volume: Number(pair.volume.toPrecision(4)) }));
	return {
		ok: build.ok && interferences.length === 0,
		objects: build.objects.map(object => {
			const measure = builder.measure(object);
			return {
				name: object.name,
				steps: object.steps.map(step => step.state === 'failed' ? { name: step.name, state: step.state, error: step.error } : { name: step.name, state: step.state }),
				...(object.bounds && measure ? {
					volume: measured(measure.volume),
					area: measured(measure.area),
					box: { min: object.bounds.min.map(round), max: object.bounds.max.map(round) },
					faces: object.faces.length,
					closed: object.bounds.closed
				} : {})
			};
		}),
		interferences
	};
}
