/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfWorldVec3 } from '../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { IBaseHalfWorldMesh } from '../../../../platform/basehalfWorlds/common/basehalfWorldPicture.js';
import { applyBaseHalfWorldMatrix, BaseHalfWorldMatrix } from './basehalfWorldJoints.js';
import { baseHalfWorldEyeDistance, baseHalfWorldLookAxes, IBaseHalfWorldLook, isBaseHalfWorldLookParallel } from './basehalfWorldLook.js';

/**
 * Looking inside a world in its view (docs/specs/worlds.md, "Looking
 * inside", D181): what is hidden and what is seen through, kept by the
 * names of the objects, and a section, a plane across an axis that cuts
 * every body, whose side towards the eye is taken away. None of it changes a
 * file.
 */

/** How an object is drawn: as it is, seen through, or not at all. */
export type BaseHalfWorldBodyLook = 'solid' | 'through' | 'hidden';

/** A plane across `x`, `y`, or `z` (0, 1, 2), where it stands along that axis, in millimetres. */
export interface IBaseHalfWorldSection {
	readonly axis: 0 | 1 | 2;
	readonly at: number;
}

/** A box, as the least and the greatest point it holds. */
export interface IBaseHalfWorldBox {
	readonly min: BaseHalfWorldVec3;
	readonly max: BaseHalfWorldVec3;
}

/**
 * What is hidden and what is seen through, by the names of the objects. It
 * holds through every build while the world has an object of the name.
 */
export class BaseHalfWorldLooks {

	private readonly hidden = new Set<string>();
	private readonly through = new Set<string>();

	lookOf(name: string): BaseHalfWorldBodyLook {
		return this.hidden.has(name) ? 'hidden' : this.through.has(name) ? 'through' : 'solid';
	}

	isHidden(name: string): boolean {
		return this.hidden.has(name);
	}

	isThrough(name: string): boolean {
		return this.through.has(name);
	}

	/** Hides an object, or shows it again. */
	toggleHidden(name: string): void {
		if (!this.hidden.delete(name)) {
			this.hidden.add(name);
		}
	}

	/** Makes an object seen through, or solid again. */
	toggleThrough(name: string): void {
		if (!this.through.delete(name)) {
			this.through.add(name);
		}
	}

	/** Lets go of the names the world has no object of any more. */
	keep(names: readonly string[]): void {
		const kept = new Set(names);
		for (const set of [this.hidden, this.through]) {
			for (const name of [...set]) {
				if (!kept.has(name)) {
					set.delete(name);
				}
			}
		}
	}
}

/** The side of a section's plane that is taken away in a look: the one the eye is on, 1 for the greater values and -1 for the lesser. */
export function baseHalfWorldSectionSide(look: IBaseHalfWorldLook, section: IBaseHalfWorldSection): 1 | -1 {
	const towardsEye = baseHalfWorldLookAxes(look).toEye[section.axis];
	return (isBaseHalfWorldLookParallel(look) ? towardsEye : look.center[section.axis] + towardsEye * baseHalfWorldEyeDistance(look) - section.at) >= 0 ? 1 : -1;
}

/** The box that holds the points of a mesh where its body is shown. */
export function baseHalfWorldShownBox(mesh: IBaseHalfWorldMesh, move: BaseHalfWorldMatrix | undefined): IBaseHalfWorldBox | undefined {
	const min: [number, number, number] = [Infinity, Infinity, Infinity];
	const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
	const { positions } = mesh;
	for (let i = 0; i + 2 < positions.length; i += 3) {
		const point: BaseHalfWorldVec3 = move ? applyBaseHalfWorldMatrix(move, [positions[i], positions[i + 1], positions[i + 2]]) : [positions[i], positions[i + 1], positions[i + 2]];
		for (let axis = 0; axis < 3; axis++) {
			min[axis] = Math.min(min[axis], point[axis]);
			max[axis] = Math.max(max[axis], point[axis]);
		}
	}
	return Number.isFinite(min[0]) ? { min, max } : undefined;
}

/** The middle of the box around some boxes; nothing for none. */
export function baseHalfWorldBoxesMiddle(boxes: readonly IBaseHalfWorldBox[]): BaseHalfWorldVec3 | undefined {
	const middle = (axis: 0 | 1 | 2) => (Math.min(...boxes.map(box => box.min[axis])) + Math.max(...boxes.map(box => box.max[axis]))) / 2;
	return boxes.length > 0 ? [middle(0), middle(1), middle(2)] : undefined;
}

/** Where a section's plane may stand along its axis: from one end of the boxes to the other; nothing where they have no length along it. */
export function baseHalfWorldSectionSpan(boxes: readonly IBaseHalfWorldBox[], axis: 0 | 1 | 2): { readonly from: number; readonly to: number } | undefined {
	if (boxes.length === 0) {
		return undefined;
	}
	const from = Math.min(...boxes.map(box => box.min[axis]));
	const to = Math.max(...boxes.map(box => box.max[axis]));
	return to - from > 1e-6 ? { from, to } : undefined;
}

/** Where a section's plane stands, as the panel says it: `y = 12.5`, in millimetres, to a hundredth. */
export function baseHalfWorldSectionText(section: IBaseHalfWorldSection): string {
	return `${'xyz'[section.axis]} = ${formatBaseHalfWorldPlace(section.at)}`;
}

/** A place along an axis, in millimetres, to a hundredth. */
export function formatBaseHalfWorldPlace(value: number): string {
	return String(Math.round(value * 100) / 100 + 0);
}
