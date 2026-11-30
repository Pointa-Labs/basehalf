/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { Emitter } from '../../../../base/common/event.js';
import { Disposable } from '../../../../base/common/lifecycle.js';
import { BaseHalfWorldVec3, IBaseHalfWorld, IBaseHalfWorldObject } from '../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { baseHalfWorldMotionWithin } from '../../../../platform/basehalfWorlds/common/basehalfWorldMotion.js';
import { placementOf, rigidOf } from '../../../../platform/basehalfWorlds/common/basehalfWorldPlacements.js';

/**
 * The joints of a world in its view (docs/specs/worlds.md, "Joints in the
 * view", D181): a parameter of the world's own file with a `range`, which the
 * view moves without writing the file. The values the joints stand at are
 * the view's own, held apart from the file's, and a pose is worked out from
 * them by the change of each object's placement alone, where every object is
 * made by the same steps as in the world that is drawn: a pose then costs a
 * reading of the file and a matrix for each body, and no build.
 */

/** A joint of a world: a parameter of its own file with a range. */
export interface IBaseHalfWorldJoint {
	readonly name: string;
	/** The lowest and the highest value it is meant to take. */
	readonly from: number;
	readonly to: number;
	/** The value the file gives it. */
	readonly value: number;
}

/** The joints of a world, in the order of its file: its own parameters that have a range. */
export function baseHalfWorldJoints(world: IBaseHalfWorld): IBaseHalfWorldJoint[] {
	const joints: IBaseHalfWorldJoint[] = [];
	for (const [name, value] of world.parameters) {
		const range = world.ranges?.get(name);
		if (range && !world.sharedParameters?.has(name)) {
			joints.push({ name, from: range[0], to: range[1], value });
		}
	}
	return joints;
}

/**
 * The joints without ends of a world (docs/specs/world-running.md, "Joints"),
 * in the order of its file: its own parameters without a range that a drive
 * moves, as a roller or a belt. A run moves them; they have no slider.
 */
export function baseHalfWorldFreeJoints(world: IBaseHalfWorld): { readonly name: string; readonly value: number }[] {
	const driven = new Set((world.drives ?? []).map(drive => drive.joint));
	return [...world.parameters].filter(([name]) => driven.has(name) && !world.ranges?.has(name) && !world.sharedParameters?.has(name)).map(([name, value]) => ({ name, value }));
}

/**
 * How finely a joint is moved in the view: the grid its check finds the
 * places of the way on (docs/specs/worlds.md, "Between the poses"), so that
 * a value the slider stands at is one that a press on a line of the check
 * moves it to.
 */
export function baseHalfWorldJointStep(joint: Pick<IBaseHalfWorldJoint, 'from' | 'to'>): number {
	return baseHalfWorldMotionWithin(joint.from, joint.to);
}

/** A value of a joint on its grid, within its range. */
export function snapBaseHalfWorldJointValue(joint: Pick<IBaseHalfWorldJoint, 'from' | 'to'>, value: number): number {
	const step = baseHalfWorldJointStep(joint);
	const snapped = Number((Math.round(value / step) * step).toPrecision(12));
	return Math.min(joint.to, Math.max(joint.from, snapped)) + 0;
}

/** A value of a joint as the panel writes it: with no more decimals than its grid has. */
export function formatBaseHalfWorldJointValue(joint: Pick<IBaseHalfWorldJoint, 'from' | 'to'>, value: number): string {
	const decimals = Math.max(0, -Math.floor(Math.log10(baseHalfWorldJointStep(joint)) + 1e-9));
	return String(Number(value.toFixed(decimals)) + 0);
}

// --- placements

/**
 * A turn and a move of a body, as twelve numbers by rows: the turn's three
 * rows, each followed by the move along its axis. A point `p` goes to
 * `R p + t`.
 */
export type BaseHalfWorldMatrix = readonly number[];

const IDENTITY: BaseHalfWorldMatrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];

/** The matrix of a placement, from where it takes the origin and the three directions. */
function matrixOf(place: (point: BaseHalfWorldVec3) => BaseHalfWorldVec3): number[] {
	const [origin, x, y, z] = [place([0, 0, 0]), place([1, 0, 0]), place([0, 1, 0]), place([0, 0, 1])];
	return [0, 1, 2].flatMap(row => [x[row] - origin[row], y[row] - origin[row], z[row] - origin[row], origin[row]]);
}

/** `first` done, then `second`. */
function then(first: BaseHalfWorldMatrix, second: BaseHalfWorldMatrix): number[] {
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

/** The way back of a turn and a move. */
export function invertBaseHalfWorldMatrix(matrix: BaseHalfWorldMatrix): number[] {
	// The turn back is the turn's transpose, and the move back what that turn makes of the move, the other way.
	const result: number[] = [];
	for (let row = 0; row < 3; row++) {
		const t = -(matrix[row] * matrix[3] + matrix[4 + row] * matrix[7] + matrix[8 + row] * matrix[11]);
		result.push(matrix[row], matrix[4 + row], matrix[8 + row], t);
	}
	return result;
}

/** Where a point goes. */
export function applyBaseHalfWorldMatrix(matrix: BaseHalfWorldMatrix, point: BaseHalfWorldVec3): [number, number, number] {
	return [0, 1, 2].map(row => matrix[row * 4] * point[0] + matrix[row * 4 + 1] * point[1] + matrix[row * 4 + 2] * point[2] + matrix[row * 4 + 3]) as [number, number, number];
}

/** Where a direction goes: turned, and not moved. */
export function turnBaseHalfWorldDirection(matrix: BaseHalfWorldMatrix, direction: BaseHalfWorldVec3): [number, number, number] {
	return [0, 1, 2].map(row => matrix[row * 4] * direction[0] + matrix[row * 4 + 1] * direction[1] + matrix[row * 4 + 2] * direction[2]) as [number, number, number];
}

/** Whether a matrix moves nothing, to a millionth. */
export function isBaseHalfWorldMatrixIdentity(matrix: BaseHalfWorldMatrix | undefined): boolean {
	return !matrix || matrix.every((value, index) => Math.abs(value - IDENTITY[index]) <= 1e-9);
}

/**
 * Where an object of a world file puts its body, as the builder of worlds
 * places it (docs/specs/worlds.md, "The world file" and "Parts that move"):
 * turned by `rotate` and moved to `at`, then turned about each hinge of
 * `turn` in order. Each turn is the same turn about the origin and the same
 * move as the builder gives the kernel, so the matrix is the kernel's
 * placement to the last figure.
 */
export function baseHalfWorldPlacementMatrix(object: Pick<IBaseHalfWorldObject, 'rotate' | 'at' | 'turns'>): number[] {
	let matrix = matrixOf(placementOf(object.rotate, object.at));
	for (const turn of object.turns) {
		const rigid = rigidOf({ turn, move: [0, 0, 0] });
		matrix = then(matrix, matrixOf(placementOf(rigid.rotate, rigid.move)));
	}
	return matrix;
}

/** A move done after another: `second` after `first`, or `second` alone where there is no `first` (D193). */
export function baseHalfWorldMatrixAfter(first: BaseHalfWorldMatrix | undefined, second: ArrayLike<number>): number[] {
	const after = Array.from(second);
	return first ? then(first, after) : after;
}

/** What turns and moves a body from where one placement put it to where another puts it. */
export function baseHalfWorldMatrixBetween(from: BaseHalfWorldMatrix, to: BaseHalfWorldMatrix): number[] {
	return then(invertBaseHalfWorldMatrix(from), to);
}

/** A pose of a world: how each body moves from where the world that is drawn has it. */
export interface IBaseHalfWorldPose {
	/** By the place of the object: how its body moves, or nothing where it does not. */
	readonly moves: readonly (BaseHalfWorldMatrix | undefined)[];
	/**
	 * Whether some object is made by other steps at the values, or the world
	 * has other objects: the pose is then built in the worker, and `moves`
	 * says nothing.
	 */
	readonly built: boolean;
}

/** What an object's body is made of, apart from where it stands: two objects with the same text have the same body before they are placed. */
function madeOf(object: IBaseHalfWorldObject): string {
	return JSON.stringify([object.name, object.steps, object.source, object.board, object.fastener ?? null, object.gear ?? null, object.color ?? null]);
}

/**
 * The pose of a world by the change of each object's placement alone,
 * whatever else the values change (docs/specs/world-running.md, "A run in the
 * world view", "The pose"): while a world runs, an object whose steps change
 * keeps the body it was built with. `remade` names the objects made by other
 * steps at the values. A world with other objects has no such pose.
 */
export function baseHalfWorldPlacedPose(shown: IBaseHalfWorld, posed: IBaseHalfWorld): { readonly moves: readonly (BaseHalfWorldMatrix | undefined)[]; readonly remade: readonly string[] } | undefined {
	if (shown.objects.length !== posed.objects.length || shown.objects.some((object, index) => object.name !== posed.objects[index].name)) {
		return undefined;
	}
	const remade: string[] = [];
	const moves = shown.objects.map((before, index) => {
		const after = posed.objects[index];
		if (madeOf(before) !== madeOf(after)) {
			remade.push(before.name);
		}
		const move = baseHalfWorldMatrixBetween(baseHalfWorldPlacementMatrix(before), baseHalfWorldPlacementMatrix(after));
		return isBaseHalfWorldMatrixIdentity(move) ? undefined : move;
	});
	return { moves, remade };
}

/**
 * The pose of a world read at other values of its joints, against the world
 * that is drawn, both read from the same text: where each object is made the
 * same, its body moves by the change of its placement alone.
 */
export function baseHalfWorldPose(shown: IBaseHalfWorld, posed: IBaseHalfWorld): IBaseHalfWorldPose {
	if (shown.objects.length !== posed.objects.length) {
		return { moves: [], built: true };
	}
	const moves: (BaseHalfWorldMatrix | undefined)[] = [];
	for (let index = 0; index < shown.objects.length; index++) {
		const before = shown.objects[index], after = posed.objects[index];
		if (madeOf(before) !== madeOf(after)) {
			return { moves: [], built: true };
		}
		const move = baseHalfWorldMatrixBetween(baseHalfWorldPlacementMatrix(before), baseHalfWorldPlacementMatrix(after));
		moves.push(isBaseHalfWorldMatrixIdentity(move) ? undefined : move);
	}
	return { moves, built: false };
}

// --- the values of the joints

/**
 * The values the joints of a view stand at (docs/specs/worlds.md, "Joints in
 * the view"): the file's, except for the joints that were moved, which are
 * held here by name, apart from the file. A slider sets one; a run of the
 * world sets several at once, many times a second, the joints without ends
 * it moves among them. A joint whose value is the file's is no longer moved.
 */
export class BaseHalfWorldJointValues extends Disposable {

	private readonly _onDidChange = this._register(new Emitter<void>());
	/** The values changed, by `set` or `reset`; not by the joints of a new build. */
	readonly onDidChange = this._onDidChange.event;

	private joints: readonly IBaseHalfWorldJoint[] = [];
	/** The joints without ends that a run moves, which have no slider, with the file's values. */
	private free: readonly { readonly name: string; readonly value: number }[] = [];
	/** The joints that stand at another value than the file's, by name. */
	private readonly moved = new Map<string, number>();

	/** The joints of the world that is drawn, in the order of its file. */
	get all(): readonly IBaseHalfWorldJoint[] {
		return this.joints;
	}

	/** Whether some joint stands at another value than the file's: a preview. */
	get previewing(): boolean {
		return this.moved.size > 0;
	}

	/**
	 * The joints of a new build, and the joints without ends that a run of it
	 * moves. A moved joint stays moved while the file has it and another value
	 * for it.
	 */
	setJoints(joints: readonly IBaseHalfWorldJoint[], free: readonly { readonly name: string; readonly value: number }[] = []): void {
		this.joints = joints;
		this.free = free;
		for (const [name, value] of [...this.moved]) {
			const file = this.fileValue(name);
			if (file === undefined || file === value) {
				this.moved.delete(name);
			}
		}
	}

	/** The value the file gives a joint, of either kind; nothing for a name that is no joint. */
	fileValue(name: string): number | undefined {
		return this.joints.find(joint => joint.name === name)?.value ?? this.free.find(joint => joint.name === name)?.value;
	}

	/** Whether a joint stands at another value than the file's. */
	isMoved(name: string): boolean {
		return this.moved.has(name);
	}

	/** The value a joint stands at: the file's, or where it was moved to. */
	value(name: string): number | undefined {
		return this.moved.get(name) ?? this.fileValue(name);
	}

	/** The joints that stand at another value than the file's, by name. */
	movedValues(): ReadonlyMap<string, number> {
		return new Map(this.moved);
	}

	/** Moves joints, several at once: a value that is the file's ends that joint's preview. A name that is no joint is passed over. */
	set(values: ReadonlyMap<string, number>): void {
		let changed = false;
		for (const [name, value] of values) {
			const file = this.fileValue(name);
			if (file === undefined || !Number.isFinite(value)) {
				continue;
			}
			const before = this.moved.get(name);
			if (value === file) {
				changed = this.moved.delete(name) || changed;
			} else if (before !== value) {
				this.moved.set(name, value);
				changed = true;
			}
		}
		if (changed) {
			this._onDidChange.fire();
		}
	}

	/** Puts every joint back where the file has it. */
	reset(): void {
		if (this.moved.size > 0) {
			this.moved.clear();
			this._onDidChange.fire();
		}
	}
}
