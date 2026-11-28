/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfWorldVec3 } from '../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { baseHalfWorldLookAxes, baseHalfWorldPointInView, IBaseHalfWorldLook, IBaseHalfWorldViewPoint, IBaseHalfWorldViewSize } from './basehalfWorldLook.js';

/**
 * Moving an object of a world by an arrow (docs/specs/worlds.md, "Changing a
 * world by hand"): where the three arrows of a selected object are in the
 * view, which of them a press meets, and how far a drag of the pointer moves
 * the object along one. The view is parallel, so an axis of the world is a
 * straight line of the view, and every millimetre along it is the same
 * number of pixels wherever the object stands. Everything here is numbers.
 */

/** An axis of the world by its place: 0 is `x`, 1 is `y`, and 2 is `z`. */
export type BaseHalfWorldAxis = 0 | 1 | 2;

export const BASEHALF_WORLD_AXES: readonly BaseHalfWorldAxis[] = [0, 1, 2];

/** How long an arrow is in the view when its axis lies across the line of sight, in pixels. */
export const BASEHALF_WORLD_ARROW_LENGTH = 72;
/** How long the head of an arrow is, and half how wide, in pixels. */
export const BASEHALF_WORLD_ARROW_HEAD = { length: 14, halfWidth: 5 } as const;
/** An arrow begins this far from the middle of the box, and a press nearer to the middle than this is on no arrow: the three do not meet under one press. */
export const BASEHALF_WORLD_ARROW_GAP = 16;
/** A press this near to an arrow's line takes the arrow. */
export const BASEHALF_WORLD_ARROW_REACH = 9;
/** An axis that points at the eye is a dot in the view: an arrow shorter than this share of its length is not shown and cannot be dragged. */
export const BASEHALF_WORLD_ARROW_LEAST = 0.3;
/** A drag moves an object by whole steps of this many millimetres. */
export const BASEHALF_WORLD_MOVE_STEP = 0.1;

function unit(axis: BaseHalfWorldAxis): BaseHalfWorldVec3 {
	return [axis === 0 ? 1 : 0, axis === 1 ? 1 : 0, axis === 2 ? 1 : 0];
}

/**
 * One millimetre along an axis of the world as the view shows it: how many
 * pixels to the right and down. An axis that points at the eye gives nearly
 * nothing.
 */
export function baseHalfWorldAxisInView(look: IBaseHalfWorldLook, axis: BaseHalfWorldAxis): IBaseHalfWorldViewPoint {
	const { right, up } = baseHalfWorldLookAxes(look);
	return { x: right[axis] * look.scale, y: -up[axis] * look.scale };
}

/** How much of an axis the view shows: 1 for an axis across the line of sight, 0 for one that points at the eye. */
export function baseHalfWorldAxisShare(look: IBaseHalfWorldLook, axis: BaseHalfWorldAxis): number {
	const inView = baseHalfWorldAxisInView(look, axis);
	return Math.hypot(inView.x, inView.y) / look.scale;
}

/**
 * How far along an axis a drag of the pointer moves an object, in
 * millimetres: the pointer's movement, `dx` pixels to the right and `dy`
 * down, laid on the line of the axis in the view, by the pixels a millimetre
 * of the axis has there. So the place that was pressed stays under the
 * pointer while the pointer follows the arrow, and a movement across the
 * arrow moves nothing. Along an axis that points at the eye nothing moves.
 */
export function baseHalfWorldMoveAlongAxis(look: IBaseHalfWorldLook, axis: BaseHalfWorldAxis, dx: number, dy: number): number {
	if (baseHalfWorldAxisShare(look, axis) < BASEHALF_WORLD_ARROW_LEAST) {
		return 0;
	}
	const inView = baseHalfWorldAxisInView(look, axis);
	return (dx * inView.x + dy * inView.y) / (inView.x * inView.x + inView.y * inView.y);
}

/**
 * The distance a drag writes: whole tenths of a millimetre, or, while the
 * zoom key is held, any amount down to a millionth.
 */
export function snapBaseHalfWorldMove(distance: number, free: boolean): number {
	const steps = free ? 1e6 : 1 / BASEHALF_WORLD_MOVE_STEP;
	const snapped = Math.round(distance * steps) / steps;
	return snapped === 0 ? 0 : snapped;
}

/** The distance a drag has moved an object, as the view says it beside the arrow: `12 mm`, `-0.3 mm`. */
export function formatBaseHalfWorldMove(distance: number): string {
	const rounded = Math.round(distance * 1e6) / 1e6;
	return `${rounded === 0 ? 0 : rounded} mm`;
}

/** An arrow as the view draws it and as a press finds it. */
export interface IBaseHalfWorldArrow {
	readonly axis: BaseHalfWorldAxis;
	/** Where its line begins and where its point is, in millimetres of the world. */
	readonly from: BaseHalfWorldVec3;
	readonly to: BaseHalfWorldVec3;
	/** The two corners of its head beside the line, which with `to` make the head. */
	readonly head: readonly [BaseHalfWorldVec3, BaseHalfWorldVec3];
}

/**
 * The arrows of an object whose box has its middle at `origin`, as a look
 * sees them: along `x`, `y`, and `z`, each as long in the world as
 * `BASEHALF_WORLD_ARROW_LENGTH` pixels are at the look's scale, so that they
 * keep their size in the view at every zoom. The head lies flat towards the
 * eye. An axis that points at the eye has no arrow.
 */
export function baseHalfWorldArrows(look: IBaseHalfWorldLook, origin: BaseHalfWorldVec3): IBaseHalfWorldArrow[] {
	const { toEye } = baseHalfWorldLookAxes(look);
	const arrows: IBaseHalfWorldArrow[] = [];
	for (const axis of BASEHALF_WORLD_AXES) {
		if (baseHalfWorldAxisShare(look, axis) < BASEHALF_WORLD_ARROW_LEAST) {
			continue;
		}
		const along = unit(axis);
		const at = (pixels: number): BaseHalfWorldVec3 => [origin[0] + along[0] * pixels / look.scale, origin[1] + along[1] * pixels / look.scale, origin[2] + along[2] * pixels / look.scale];
		// Across the arrow, in the plane the eye looks at.
		const across: BaseHalfWorldVec3 = [along[1] * toEye[2] - along[2] * toEye[1], along[2] * toEye[0] - along[0] * toEye[2], along[0] * toEye[1] - along[1] * toEye[0]];
		const size = Math.hypot(across[0], across[1], across[2]);
		const base = at(BASEHALF_WORLD_ARROW_LENGTH - BASEHALF_WORLD_ARROW_HEAD.length);
		const side = (sign: number): BaseHalfWorldVec3 => {
			const reach = sign * BASEHALF_WORLD_ARROW_HEAD.halfWidth / look.scale / size;
			return [base[0] + across[0] * reach, base[1] + across[1] * reach, base[2] + across[2] * reach];
		};
		arrows.push({ axis, from: at(BASEHALF_WORLD_ARROW_GAP), to: at(BASEHALF_WORLD_ARROW_LENGTH), head: [side(1), side(-1)] });
	}
	return arrows;
}

/**
 * The arrow a press takes: the one whose line in the view is nearest to the
 * pointer, within `BASEHALF_WORLD_ARROW_REACH` pixels of it. Nothing when
 * the press is on no arrow, or at the middle where the three begin.
 */
export function baseHalfWorldArrowAt(look: IBaseHalfWorldLook, size: IBaseHalfWorldViewSize, origin: BaseHalfWorldVec3, at: IBaseHalfWorldViewPoint): BaseHalfWorldAxis | undefined {
	let nearest: { readonly axis: BaseHalfWorldAxis; readonly distance: number } | undefined;
	const middle = baseHalfWorldPointInView(look, size, origin);
	if (Math.hypot(at.x - middle.x, at.y - middle.y) < BASEHALF_WORLD_ARROW_GAP) {
		return undefined;
	}
	for (const arrow of baseHalfWorldArrows(look, origin)) {
		const from = baseHalfWorldPointInView(look, size, arrow.from);
		const to = baseHalfWorldPointInView(look, size, arrow.to);
		const lineX = to.x - from.x, lineY = to.y - from.y;
		// The place on the line that is nearest to the pointer, kept between its two ends.
		const share = Math.max(0, Math.min(1, ((at.x - from.x) * lineX + (at.y - from.y) * lineY) / (lineX * lineX + lineY * lineY)));
		const distance = Math.hypot(at.x - (from.x + lineX * share), at.y - (from.y + lineY * share));
		if (distance <= BASEHALF_WORLD_ARROW_REACH && (!nearest || distance < nearest.distance)) {
			nearest = { axis: arrow.axis, distance };
		}
	}
	return nearest?.axis;
}

/** The middle of the box that holds points, three numbers each; nothing for no points. */
export function baseHalfWorldBoxMiddle(positions: Float32Array): BaseHalfWorldVec3 | undefined {
	if (positions.length < 3) {
		return undefined;
	}
	const min = [Infinity, Infinity, Infinity];
	const max = [-Infinity, -Infinity, -Infinity];
	for (let i = 0; i + 2 < positions.length; i += 3) {
		for (let axis = 0; axis < 3; axis++) {
			min[axis] = Math.min(min[axis], positions[i + axis]);
			max[axis] = Math.max(max[axis], positions[i + axis]);
		}
	}
	return [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
}
