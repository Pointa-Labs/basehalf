/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfWorldMakerStep, BaseHalfWorldVec3, IBaseHalfWorldPlane } from './basehalfWorldFormat.js';
import { BaseHalfWorldOutlinePiece, IBaseHalfWorldKernelFace } from './basehalfWorldKernel.js';
import { nearestBaseHalfWorldOutlinePiece } from './basehalfWorldOutlines.js';

/**
 * The names of faces (docs/specs/worlds.md, "Naming faces and choosing
 * edges"). A face is named by the step that made it, the copy of that step,
 * and what the face is in the step.
 */
export interface IBaseHalfWorldFaceName {
	readonly step: string;
	/** The copy of the step that made the face, counted from 1. */
	readonly copy: number;
	/** What the face is in its step, such as `+z` or `side.2`, or nothing for a step whose faces have no names of their own. */
	readonly face: string;
}

export function baseHalfWorldFaceNameText(name: IBaseHalfWorldFaceName): string {
	return `${name.step}${name.copy > 1 ? `#${name.copy}` : ''}${name.face ? `.${name.face}` : ''}`;
}

/** Whether a name as a step writes it means this face: the face itself, or every face whose name continues it after a dot. */
export function baseHalfWorldFaceNameMatches(written: string, name: IBaseHalfWorldFaceName): boolean {
	const parts = /^([A-Za-z][A-Za-z0-9_-]*)(?:#([1-9][0-9]*))?(?:\.(.+))?$/.exec(written);
	if (!parts || parts[1] !== name.step) {
		return false;
	}
	if (parts[2] !== undefined && Number(parts[2]) !== name.copy) {
		return false;
	}
	return parts[3] === undefined || name.face === parts[3] || name.face.startsWith(`${parts[3]}.`);
}

function subtract(a: BaseHalfWorldVec3, b: BaseHalfWorldVec3): BaseHalfWorldVec3 {
	return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function dot(a: BaseHalfWorldVec3, b: BaseHalfWorldVec3): number {
	return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/** A face's direction counts as along another when they are closer than about half a degree. */
const ALONG = 0.99996;

/**
 * What a face of the solid a step made is in that step. `offset` is where
 * the solid was moved to, for a copy.
 */
export function baseHalfWorldMakerFace(step: BaseHalfWorldMakerStep, outline: readonly BaseHalfWorldOutlinePiece[] | undefined, face: Pick<IBaseHalfWorldKernelFace, 'point' | 'normal'>, offset: BaseHalfWorldVec3): string {
	const point = subtract(face.point, offset);
	switch (step.do) {
		case 'box': {
			const axis = [0, 1, 2].reduce((best, i) => Math.abs(face.normal[i]) > Math.abs(face.normal[best]) ? i : best, 0);
			return `${face.normal[axis] < 0 ? '-' : '+'}${'xyz'[axis]}`;
		}
		case 'cylinder':
		case 'cone': {
			const axis = subtract(step.to, step.from);
			const size = Math.hypot(axis[0], axis[1], axis[2]);
			const along = dot(face.normal, axis) / size;
			if (Math.abs(along) < ALONG) {
				return 'side';
			}
			return dot(subtract(point, step.from), axis) / size < size / 2 ? 'from' : 'to';
		}
		case 'hole': {
			const axis = subtract(step.to, step.from);
			const deep = Math.hypot(axis[0], axis[1], axis[2]);
			const into = dot(subtract(point, step.from), axis) / deep;
			if (Math.abs(dot(face.normal, axis)) / deep >= ALONG) {
				// A flat face square to the hole: the ring where a wide bore ends, or the hole's bottom.
				return step.counterbore && Math.abs(into - step.counterbore.depth) < Math.abs(into - deep) ? 'shoulder' : 'floor';
			}
			const from = subtract(point, step.from);
			const out = Math.hypot(from[0] - into * axis[0] / deep, from[1] - into * axis[1] / deep, from[2] - into * axis[2] / deep);
			if (Math.abs(out - step.radius) < 1e-6) {
				return 'side';
			}
			return step.counterbore ? 'counterbore' : 'sink';
		}
		case 'sphere':
		case 'torus':
			return 'face';
		case 'extrude': {
			if (Math.abs(dot(face.normal, step.plane.normal)) >= ALONG) {
				const height = dot(subtract(point, step.plane.origin), step.plane.normal);
				return Math.abs(height - step.span[0]) < Math.abs(height - step.span[1]) ? 'start' : 'end';
			}
			return outlineSide(step.plane, outline!, point);
		}
		case 'revolve': {
			const axis = step.axis === 'u' ? step.plane.u : step.plane.v;
			const other = step.axis === 'u' ? step.plane.v : step.plane.u;
			const from = subtract(point, step.plane.origin);
			const height = dot(from, axis);
			const out: BaseHalfWorldVec3 = [from[0] - height * axis[0], from[1] - height * axis[1], from[2] - height * axis[2]];
			const radius = Math.hypot(out[0], out[1], out[2]);
			if (step.angle < 360 && radius > 1e-9 && Math.abs(dot(face.normal, out)) / radius < 1e-6 && Math.abs(dot(face.normal, axis)) < 1e-6) {
				// A flat end holds the axis: the first is in the profile's own plane.
				return Math.abs(dot(face.normal, step.plane.normal)) >= ALONG && dot(out, other) > 0 ? 'start' : 'end';
			}
			// The profile lies on the side of the axis where its own points are.
			const sign = outlineSign(outline!, step.axis);
			const piece = step.axis === 'u'
				? nearestBaseHalfWorldOutlinePiece(outline!, height, sign * radius)
				: nearestBaseHalfWorldOutlinePiece(outline!, sign * radius, height);
			return piece.name;
		}
	}
}

function outlineSide(plane: IBaseHalfWorldPlane, outline: readonly BaseHalfWorldOutlinePiece[], point: BaseHalfWorldVec3): string {
	const from = subtract(point, plane.origin);
	return nearestBaseHalfWorldOutlinePiece(outline, dot(from, plane.u), dot(from, plane.v)).name;
}

/** On which side of the axis an outline lies: 1 where the other direction is positive. */
function outlineSign(outline: readonly BaseHalfWorldOutlinePiece[], axis: 'u' | 'v'): number {
	const index = axis === 'u' ? 1 : 0;
	let sum = 0;
	for (const piece of outline) {
		sum += piece.kind === 'line' ? piece.from[index] + piece.to[index] : 2 * piece.center[index];
	}
	return sum < 0 ? -1 : 1;
}
