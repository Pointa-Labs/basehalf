/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardVec2 } from '../../../../platform/basehalfBoards/common/basehalfBoardFormat.js';
import { BASEHALF_WORLD_PICTURE_FILL } from '../../../../platform/basehalfWorlds/common/basehalfWorldPicture.js';
import { IBaseHalfBoardViewPoint, IBaseHalfBoardViewSize } from './basehalfBoardLook.js';

/**
 * How the schematic of a board is looked at (docs/specs/schematic.md, "The
 * projection"): flat, at a place of the sheet and a size, `y` downward as the
 * sheet is drawn.
 */
export interface IBaseHalfBoardSchematicLook {
	/** The place of the sheet in the middle of the view, in steps. */
	readonly center: BaseHalfBoardVec2;
	/** How many pixels a step takes. */
	readonly scale: number;
}

/** Where a place of the sheet is in the view. */
export function baseHalfBoardSchematicPointInView(look: IBaseHalfBoardSchematicLook, size: IBaseHalfBoardViewSize, point: BaseHalfBoardVec2): IBaseHalfBoardViewPoint {
	return { x: size.width / 2 + (point[0] - look.center[0]) * look.scale, y: size.height / 2 + (point[1] - look.center[1]) * look.scale };
}

/** The place of the sheet under a place of the view. */
export function baseHalfBoardSchematicPointAt(look: IBaseHalfBoardSchematicLook, size: IBaseHalfBoardViewSize, at: IBaseHalfBoardViewPoint): BaseHalfBoardVec2 {
	return [look.center[0] + (at.x - size.width / 2) / look.scale, look.center[1] + (at.y - size.height / 2) / look.scale];
}

/** The look that fits a sheet to the view as a board is fitted: the sheet fills 0.84 of it, its middle in the middle. Nothing for a view without room. */
export function fitBaseHalfBoardSchematicLook(sheet: BaseHalfBoardVec2, size: IBaseHalfBoardViewSize): IBaseHalfBoardSchematicLook | undefined {
	if (!(size.width > 0) || !(size.height > 0) || !(sheet[0] > 0) || !(sheet[1] > 0)) {
		return undefined;
	}
	const scale = Math.min(size.width * BASEHALF_WORLD_PICTURE_FILL / sheet[0], size.height * BASEHALF_WORLD_PICTURE_FILL / sheet[1]);
	return { center: [sheet[0] / 2, sheet[1] / 2], scale };
}

/** The look with the sheet moved in the view by pixels to the right and down. */
export function panBaseHalfBoardSchematicLook(look: IBaseHalfBoardSchematicLook, dx: number, dy: number): IBaseHalfBoardSchematicLook {
	return dx === 0 && dy === 0 ? look : { ...look, center: [look.center[0] - dx / look.scale, look.center[1] - dy / look.scale] };
}

/** The look with the sheet `factor` times as large, where the place under `at` stays under it, within the scales `limits` allows. */
export function zoomBaseHalfBoardSchematicLook(look: IBaseHalfBoardSchematicLook, factor: number, at: IBaseHalfBoardViewPoint, size: IBaseHalfBoardViewSize, limits: { readonly min: number; readonly max: number }): IBaseHalfBoardSchematicLook {
	if (!Number.isFinite(factor) || factor <= 0) {
		return look;
	}
	const scale = Math.max(limits.min, Math.min(limits.max, look.scale * factor));
	if (scale === look.scale) {
		return look;
	}
	const under = baseHalfBoardSchematicPointAt(look, size, at);
	return { scale, center: [under[0] - (at.x - size.width / 2) / scale, under[1] - (at.y - size.height / 2) / scale] };
}

/** Whether a place of the sheet is in the view, at least `margin` pixels from its edges. */
export function baseHalfBoardSchematicLookShows(look: IBaseHalfBoardSchematicLook, size: IBaseHalfBoardViewSize, point: BaseHalfBoardVec2, margin: number): boolean {
	const at = baseHalfBoardSchematicPointInView(look, size, point);
	return at.x >= margin && at.y >= margin && at.x <= size.width - margin && at.y <= size.height - margin;
}
