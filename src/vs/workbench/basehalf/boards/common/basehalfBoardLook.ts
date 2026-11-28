/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardSide, BaseHalfBoardVec2 } from '../../../../platform/basehalfBoards/common/basehalfBoardFormat.js';
import { IBaseHalfBoardLayout } from '../../../../platform/basehalfBoards/common/basehalfBoardLayout.js';
import { BASEHALF_WORLD_PICTURE_FILL } from '../../../../platform/basehalfWorlds/common/basehalfWorldPicture.js';

/**
 * How the board view looks at a board (docs/specs/boards.md, "The board
 * view", "Looking"): flat, from one side, at a place and a size. Seen from
 * the top `x` is to the right and `y` up; the bottom is the board turned
 * over about `x`, so `x` stays to the right and `y` comes down.
 */
export interface IBaseHalfBoardLook {
	/** The side that is looked at. */
	readonly side: BaseHalfBoardSide;
	/** The place of the board that is in the middle of the view, in millimetres. */
	readonly center: BaseHalfBoardVec2;
	/** How many pixels a millimetre takes. */
	readonly scale: number;
}

export interface IBaseHalfBoardViewSize {
	readonly width: number;
	readonly height: number;
}

/** A place in the view, in pixels from its upper left corner. */
export interface IBaseHalfBoardViewPoint {
	readonly x: number;
	readonly y: number;
}

/** The view shows a board from a twentieth of the size it fits at to two hundred times that size, as a world. */
export const BASEHALF_BOARD_MIN_ZOOM = 0.05;
export const BASEHALF_BOARD_MAX_ZOOM = 200;
/** One press of Zoom In makes the board this much larger, and one of Zoom Out as much smaller. */
export const BASEHALF_BOARD_ZOOM_STEP = 1.25;

/** Whether `y` of the board goes down in the view: it does on the bottom. */
function down(side: BaseHalfBoardSide): number {
	return side === 'top' ? -1 : 1;
}

/** Where a place of the board is in the view. */
export function baseHalfBoardPointInView(look: IBaseHalfBoardLook, size: IBaseHalfBoardViewSize, point: BaseHalfBoardVec2): IBaseHalfBoardViewPoint {
	return {
		x: size.width / 2 + (point[0] - look.center[0]) * look.scale,
		y: size.height / 2 + down(look.side) * (point[1] - look.center[1]) * look.scale
	};
}

/** The place of the board that is under a place of the view. */
export function baseHalfBoardPointAt(look: IBaseHalfBoardLook, size: IBaseHalfBoardViewSize, at: IBaseHalfBoardViewPoint): BaseHalfBoardVec2 {
	return [
		look.center[0] + (at.x - size.width / 2) / look.scale,
		look.center[1] + down(look.side) * (at.y - size.height / 2) / look.scale
	];
}

/** The box around the board and the places its parts take: what a picture of the board frames. */
export function baseHalfBoardFrame(layout: Pick<IBaseHalfBoardLayout, 'outline' | 'parts'>): { readonly min: BaseHalfBoardVec2; readonly max: BaseHalfBoardVec2 } | undefined {
	let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
	for (const [x, y] of [...layout.outline, ...layout.parts.flatMap(part => part.body)]) {
		minX = Math.min(minX, x); maxX = Math.max(maxX, x);
		minY = Math.min(minY, y); maxY = Math.max(maxY, y);
	}
	return Number.isFinite(minX) ? { min: [minX, minY], max: [maxX, maxY] } : undefined;
}

/**
 * The look from a side that fits a board to the view as the picture on its
 * card fits it: the board with its parts fills the same share of the frame,
 * and its middle is the middle of the view. Nothing for a board without an
 * outline and for a view without room.
 */
export function fitBaseHalfBoardLook(side: BaseHalfBoardSide, layout: Pick<IBaseHalfBoardLayout, 'outline' | 'parts'>, size: IBaseHalfBoardViewSize): IBaseHalfBoardLook | undefined {
	const frame = baseHalfBoardFrame(layout);
	if (!frame || !(size.width > 0) || !(size.height > 0)) {
		return undefined;
	}
	const scale = Math.min(
		size.width * BASEHALF_WORLD_PICTURE_FILL / Math.max(frame.max[0] - frame.min[0], 1e-9),
		size.height * BASEHALF_WORLD_PICTURE_FILL / Math.max(frame.max[1] - frame.min[1], 1e-9));
	return { side, center: [(frame.min[0] + frame.max[0]) / 2, (frame.min[1] + frame.max[1]) / 2], scale };
}

/** The look with the board moved in the view by pixels to the right and down. */
export function panBaseHalfBoardLook(look: IBaseHalfBoardLook, dx: number, dy: number): IBaseHalfBoardLook {
	if (dx === 0 && dy === 0) {
		return look;
	}
	return { ...look, center: [look.center[0] - dx / look.scale, look.center[1] - down(look.side) * dy / look.scale] };
}

/**
 * The look with the board `factor` times as large, where the place of the
 * board under `at` stays under it. `limits` are the smallest and the largest
 * scale the view shows.
 */
export function zoomBaseHalfBoardLook(look: IBaseHalfBoardLook, factor: number, at: IBaseHalfBoardViewPoint, size: IBaseHalfBoardViewSize, limits: { readonly min: number; readonly max: number }): IBaseHalfBoardLook {
	if (!Number.isFinite(factor) || factor <= 0) {
		return look;
	}
	const scale = Math.max(limits.min, Math.min(limits.max, look.scale * factor));
	if (scale === look.scale) {
		return look;
	}
	const under = baseHalfBoardPointAt(look, size, at);
	return {
		...look, scale, center: [
			under[0] - (at.x - size.width / 2) / scale,
			under[1] - down(look.side) * (at.y - size.height / 2) / scale
		]
	};
}

/**
 * The look from the other side, or from the same: the board is turned over
 * about the line through the middle of the view, so the place in the middle
 * stays there and the size stays.
 */
export function sideBaseHalfBoardLook(look: IBaseHalfBoardLook, side: BaseHalfBoardSide): IBaseHalfBoardLook {
	return look.side === side ? look : { ...look, side };
}

/** Whether a place of the board is in the view, at least `margin` pixels from its edges. */
export function baseHalfBoardLookShows(look: IBaseHalfBoardLook, size: IBaseHalfBoardViewSize, point: BaseHalfBoardVec2, margin: number): boolean {
	const at = baseHalfBoardPointInView(look, size, point);
	return at.x >= margin && at.y >= margin && at.x <= size.width - margin && at.y <= size.height - margin;
}

/** The look with a place of the board in the middle of the view. */
export function centerBaseHalfBoardLook(look: IBaseHalfBoardLook, point: BaseHalfBoardVec2): IBaseHalfBoardLook {
	return { ...look, center: point };
}

/** The zoom the control shows: the scale of a look as a share of the scale at which the board fits the view. */
export function baseHalfBoardZoom(look: IBaseHalfBoardLook, fitScale: number): number {
	return fitScale > 0 ? look.scale / fitScale : 1;
}
