/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BASEHALF_WORLD_PICTURE_FILL } from '../../basehalfWorlds/common/basehalfWorldPicture.js';
import { IBaseHalfBoardCopper } from './basehalfBoardCopper.js';
import { BaseHalfBoardSide, BaseHalfBoardVec2 } from './basehalfBoardFormat.js';
import { IBaseHalfBoardShape, baseHalfBoardRoundedRect } from './basehalfBoardGeometry.js';
import { IBaseHalfBoardLayout, baseHalfBoardPadShape } from './basehalfBoardLayout.js';
import { BaseHalfBoardColor, BaseHalfBoardRaster, baseHalfBoardTextSize } from './basehalfBoardRaster.js';

/**
 * The picture of a board seen from one side (docs/specs/boards.md, "The
 * command for agents"): the outline, the pads, the copper of the top in one
 * colour and of the bottom in another, the vias and holes, and the names of
 * the parts. The copper of the side that is looked at lies over the copper
 * of the other. Seen from the bottom the board is turned over as a world is:
 * `x` stays to the right and `y` comes towards the viewer.
 */

/** What is around the board, and seen through its holes. */
export const BASEHALF_BOARD_PICTURE_BACKGROUND: BaseHalfBoardColor = [246, 247, 249];
/** The board where it has no copper. */
export const BASEHALF_BOARD_PICTURE_BOARD: BaseHalfBoardColor = [22, 58, 46];
/** The traces of the top, and its pads when the board is seen from below. */
export const BASEHALF_BOARD_PICTURE_TOP: BaseHalfBoardColor = [206, 74, 58];
/** The traces of the bottom, and its pads when the board is seen from above. */
export const BASEHALF_BOARD_PICTURE_BOTTOM: BaseHalfBoardColor = [64, 120, 214];
/** The pads of the side that is looked at. */
export const BASEHALF_BOARD_PICTURE_PAD: BaseHalfBoardColor = [222, 184, 92];
/** The pad of a via. */
export const BASEHALF_BOARD_PICTURE_VIA: BaseHalfBoardColor = [214, 218, 224];
/** The lines printed beside the parts of the side that is looked at. */
export const BASEHALF_BOARD_PICTURE_LINE: BaseHalfBoardColor = [176, 190, 184];
/** The names of the parts, and the plate each stands on so that it can be read over copper. */
export const BASEHALF_BOARD_PICTURE_NAME: BaseHalfBoardColor = [255, 255, 255];
export const BASEHALF_BOARD_PICTURE_NAME_PLATE: BaseHalfBoardColor = [12, 18, 16];

/** A dot of a name is this share of a millimetre of the board, and never less than a point of the picture. */
const NAME_DOT = 0.085;

export interface IBaseHalfBoardPictureOptions {
	readonly width: number;
	readonly height: number;
	/** The side the board is seen from. */
	readonly side: BaseHalfBoardSide;
}

export interface IBaseHalfBoardPicture {
	readonly width: number;
	readonly height: number;
	/** Red, green, blue, and opacity for each point, row by row from the top. */
	readonly pixels: Uint8ClampedArray;
	/** Each name that was drawn, with the upper left corner of its first letter and the side of a dot, in points of the picture. */
	readonly names: readonly { readonly name: string; readonly at: BaseHalfBoardVec2; readonly dot: number }[];
}

export function drawBaseHalfBoardPicture(layout: IBaseHalfBoardLayout, copper: IBaseHalfBoardCopper, options: IBaseHalfBoardPictureOptions): IBaseHalfBoardPicture {
	const width = Math.max(1, Math.round(options.width));
	const height = Math.max(1, Math.round(options.height));
	const raster = new BaseHalfBoardRaster(width, height, BASEHALF_BOARD_PICTURE_BACKGROUND);
	const seen = options.side;
	const other: BaseHalfBoardSide = seen === 'top' ? 'bottom' : 'top';
	const colorOf = (side: BaseHalfBoardSide) => side === 'top' ? BASEHALF_BOARD_PICTURE_TOP : BASEHALF_BOARD_PICTURE_BOTTOM;

	// The frame: the board fills the same share of the picture as the bodies of a world do.
	let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
	for (const [x, y] of [...layout.outline, ...layout.parts.flatMap(part => part.body)]) {
		minX = Math.min(minX, x); maxX = Math.max(maxX, x);
		minY = Math.min(minY, y); maxY = Math.max(maxY, y);
	}
	const scale = Math.min(width * BASEHALF_WORLD_PICTURE_FILL / Math.max(maxX - minX, 1e-9), height * BASEHALF_WORLD_PICTURE_FILL / Math.max(maxY - minY, 1e-9));
	const centerX = (minX + maxX) / 2, centerY = (minY + maxY) / 2;
	const up = seen === 'top' ? -1 : 1;
	const project = (point: BaseHalfBoardVec2): BaseHalfBoardVec2 => [width / 2 + (point[0] - centerX) * scale, height / 2 + up * (point[1] - centerY) * scale];
	const shape = (one: IBaseHalfBoardShape): IBaseHalfBoardShape => ({ points: one.points.map(project), radius: one.radius * scale });

	raster.fillPolygon(layout.outline.map(project), BASEHALF_BOARD_PICTURE_BOARD);

	const traces = (side: BaseHalfBoardSide) => {
		for (const net of copper.nets) {
			for (const trace of net.traces) {
				if (trace.side !== side) {
					continue;
				}
				for (let i = 1; i < trace.points.length; i++) {
					raster.fillShape(shape({ points: [trace.points[i - 1], trace.points[i]], radius: trace.width / 2 }), colorOf(side));
				}
			}
		}
	};
	// The other side first, so that the side that is looked at lies over it.
	traces(other);
	for (const pad of layout.pads) {
		if (!pad.sides.includes(seen)) {
			raster.fillShape(shape(baseHalfBoardPadShape(pad)), colorOf(other));
		}
	}
	traces(seen);
	for (const pad of layout.pads) {
		if (pad.sides.includes(seen)) {
			raster.fillShape(shape(baseHalfBoardPadShape(pad)), BASEHALF_BOARD_PICTURE_PAD);
		}
	}
	for (const net of copper.nets) {
		for (const via of net.vias) {
			raster.fillShape(shape({ points: [via.at], radius: via.pad / 2 }), BASEHALF_BOARD_PICTURE_VIA);
			// The hole of a via is drawn dark, so that its pad shows as a ring however small the picture is.
			raster.fillShape(shape({ points: [via.at], radius: via.drill / 2 }), BASEHALF_BOARD_PICTURE_BOARD);
		}
	}
	// A hole of a pad or of the board goes through it, so what is behind the board is seen in it.
	for (const pad of layout.pads) {
		if (pad.drill) {
			raster.fillShape(shape(baseHalfBoardRoundedRect(pad.at, pad.drill, Math.min(pad.drill[0], pad.drill[1]) / 2, pad.rotate)), BASEHALF_BOARD_PICTURE_BACKGROUND);
		}
	}
	for (const hole of layout.holes) {
		raster.fillShape(shape({ points: [hole.at], radius: hole.diameter / 2 }), BASEHALF_BOARD_PICTURE_BACKGROUND);
	}
	for (const part of layout.parts) {
		if (part.side !== seen) {
			continue;
		}
		for (const line of part.lines) {
			for (let i = 1; i < line.points.length; i++) {
				raster.fillShape({ points: [project(line.points[i - 1]), project(line.points[i])], radius: Math.max(0.5, line.width * scale / 2) }, BASEHALF_BOARD_PICTURE_LINE);
			}
		}
	}

	// The names last, each on the middle of its part, so that nothing hides one.
	const dot = Math.max(1, Math.round(scale * NAME_DOT));
	const names: { name: string; at: BaseHalfBoardVec2; dot: number }[] = [];
	for (const part of layout.parts) {
		const middle = project([
			(Math.min(...part.body.map(corner => corner[0])) + Math.max(...part.body.map(corner => corner[0]))) / 2,
			(Math.min(...part.body.map(corner => corner[1])) + Math.max(...part.body.map(corner => corner[1]))) / 2
		]);
		const size = baseHalfBoardTextSize(part.name);
		const x = Math.round(middle[0] - size[0] * dot / 2), y = Math.round(middle[1] - size[1] * dot / 2);
		raster.fillRect(x - dot, y - dot, (size[0] + 2) * dot, (size[1] + 2) * dot, BASEHALF_BOARD_PICTURE_NAME_PLATE, 0.6);
		raster.drawText(part.name, x, y, dot, BASEHALF_BOARD_PICTURE_NAME);
		names.push({ name: part.name, at: [x, y], dot });
	}
	return { width, height, pixels: raster.pixels(), names };
}
