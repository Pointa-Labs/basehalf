/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BASEHALF_WORLD_PICTURE_FILL } from '../../basehalfWorlds/common/basehalfWorldPicture.js';
import { IBaseHalfBoardCopper } from './basehalfBoardCopper.js';
import { baseHalfBoardPinOne } from './basehalfBoardFootprintDescription.js';
import { BASEHALF_BOARD_DEFAULT_RULES, BaseHalfBoardSide, BaseHalfBoardVec2, IBaseHalfBoardFootprint } from './basehalfBoardFormat.js';
import { IBaseHalfBoardBox, IBaseHalfBoardShape, baseHalfBoardRoundedRect, baseHalfBoardShapeBox, isInBaseHalfBoardPolygon } from './basehalfBoardGeometry.js';
import { IBaseHalfBoardLayout, IBaseHalfBoardPad, baseHalfBoardFootprintPadBox, baseHalfBoardPadShape } from './basehalfBoardLayout.js';
import { printBaseHalfBoardFootprintLines } from './basehalfBoardPrintedLines.js';
import { BaseHalfBoardColor, BaseHalfBoardRaster, baseHalfBoardTextSize } from './basehalfBoardRaster.js';

/**
 * The pictures of the board engine (docs/specs/boards.md, "The picture of a
 * board" and "The picture of a footprint"). A board is seen from one side:
 * the copper of that side over the dimmer copper of the other, each side's
 * pours under its traces, the place
 * each part takes, the ring of pin 1, the pin on each pad that holds it, the
 * names of the parts beside what they would cover, and the scale in a strip
 * of its own. Seen from the bottom the board is turned over as a world is:
 * `x` stays to the right and `y` comes towards the viewer. A footprint is
 * pictured alone, with each pad's pin on it or beside it.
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
/** The name of a part of the other side. */
export const BASEHALF_BOARD_PICTURE_NAME_BEHIND: BaseHalfBoardColor = [150, 164, 176];
/** The pin on a pad. */
export const BASEHALF_BOARD_PICTURE_PIN: BaseHalfBoardColor = [28, 30, 22];
/** The name of a net. */
export const BASEHALF_BOARD_PICTURE_NET: BaseHalfBoardColor = [255, 226, 130];
/** The outline of the place a part takes. */
export const BASEHALF_BOARD_PICTURE_PLACE: BaseHalfBoardColor = [116, 158, 140];
/** The ring around the pad of pin 1: light, and not the colour of the names, so that the two are told apart. */
export const BASEHALF_BOARD_PICTURE_PIN_ONE: BaseHalfBoardColor = [255, 246, 214];
/** The scale and its length. */
export const BASEHALF_BOARD_PICTURE_SCALE: BaseHalfBoardColor = [58, 64, 72];
/** The cross at the origin of a footprint. */
export const BASEHALF_BOARD_PICTURE_ORIGIN: BaseHalfBoardColor = [255, 110, 100];

/** How strong the copper of the other side is drawn. */
export const BASEHALF_BOARD_PICTURE_BEHIND = 0.4;
/** How strong a pour is drawn, of its side's copper, so that a trace over it is seen (Boards, "The picture of a board"). */
export const BASEHALF_BOARD_PICTURE_POUR = 0.5;

/** A dot of a name is this share of a millimetre of the board, from one point of the picture to four. */
const NAME_DOT = 0.085;
/** The least side of a dot at which a pin is written on its pad: a smaller text is not read reliably. */
const LEAST_PIN_DOT = 2;
/** How wide the ring of pin 1 is, in points of the picture. */
const PIN_ONE_RING = 2;

export interface IBaseHalfBoardPictureOptions {
	readonly width: number;
	readonly height: number;
	/** The side the board is seen from. */
	readonly side: BaseHalfBoardSide;
	/** The part of the board that is pictured, as its least `x` and `y` and its greatest; the whole board where it is left out. */
	readonly region?: readonly [number, number, number, number];
	/** Whether each net's name is written on its copper. */
	readonly nets?: boolean;
	/**
	 * `false` for a picture without the ground: clear around the board and
	 * in the holes that go through it, and without the strip of the scale,
	 * as a card shows a board on its own surface.
	 */
	readonly ground?: boolean;
}

/** A text that was drawn: the upper left corner of its first letter and the side of a dot, in points of the picture. */
export interface IBaseHalfBoardPictureText {
	readonly at: BaseHalfBoardVec2;
	readonly dot: number;
}

/** How a place of the board becomes a point of the picture. */
export interface IBaseHalfBoardPictureFrame {
	/** Points of the picture for a millimetre. */
	readonly scale: number;
	/** The place of the board that lies at `middle`. */
	readonly center: BaseHalfBoardVec2;
	/** The middle of the part of the picture that shows the board, in points. */
	readonly middle: BaseHalfBoardVec2;
	/** -1 where `y` of the board goes up in the picture, 1 where it goes down. */
	readonly up: -1 | 1;
	/** The height of the strip at the bottom that holds the scale. */
	readonly strip: number;
}

export interface IBaseHalfBoardPictureScale {
	/** The length of the bar, in millimetres. */
	readonly length: number;
	/** The text beside it. */
	readonly text: string;
	/** The left end of the bar, in points of the picture. */
	readonly at: BaseHalfBoardVec2;
	/** The length of the bar, in points. */
	readonly points: number;
}

export interface IBaseHalfBoardPicture {
	readonly width: number;
	readonly height: number;
	/** Red, green, blue, and opacity for each point, row by row from the top. */
	readonly pixels: Uint8ClampedArray;
	readonly frame: IBaseHalfBoardPictureFrame;
	readonly scale: IBaseHalfBoardPictureScale;
	/** Each part's name that was drawn. */
	readonly names: readonly (IBaseHalfBoardPictureText & { readonly name: string })[];
	/** Each pin that was written, by the pin as a finding names it (`U1.VIN`), with the text on its pad. */
	readonly pins: readonly (IBaseHalfBoardPictureText & { readonly pin: string; readonly text: string })[];
	/** Each net's name that was written. */
	readonly nets: readonly (IBaseHalfBoardPictureText & { readonly net: string })[];
	/** The nets whose name was asked for and found no room on its copper or beside it. */
	readonly unwritten: readonly string[];
}

export interface IBaseHalfBoardFootprintPicture {
	readonly width: number;
	readonly height: number;
	readonly pixels: Uint8ClampedArray;
	readonly frame: IBaseHalfBoardPictureFrame;
	readonly scale: IBaseHalfBoardPictureScale;
	/** Each pad's pin that was written, in the order of the pads, and whether it stands on its pad or beside it. */
	readonly pins: readonly (IBaseHalfBoardPictureText & { readonly pin: string; readonly on: boolean })[];
	/** The pads whose pin found no room, by their place in the footprint's pads. */
	readonly unwritten: readonly number[];
}

/** A box of the picture, in points. */
interface IPixelBox {
	readonly x0: number;
	readonly y0: number;
	readonly x1: number;
	readonly y1: number;
}

function overlaps(a: IPixelBox, b: IPixelBox): boolean {
	return a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
}

/** A box grown by a margin on every side. */
function grown(box: IPixelBox, margin: number): IPixelBox {
	return { x0: box.x0 - margin, y0: box.y0 - margin, x1: box.x1 + margin, y1: box.y1 + margin };
}

/** The part of a picture that shows the board or the footprint, with the strip of the scale under it. */
class Canvas {

	readonly raster: BaseHalfBoardRaster;
	readonly frame: IBaseHalfBoardPictureFrame;
	/** The part of the picture above the strip. */
	readonly area: IPixelBox;

	constructor(readonly width: number, readonly height: number, box: IBaseHalfBoardBox, fill: number, up: -1 | 1, private readonly ground = true) {
		this.raster = new BaseHalfBoardRaster(width, height, ground ? BASEHALF_BOARD_PICTURE_BACKGROUND : undefined);
		const strip = ground ? Math.min(Math.max(14, Math.round(height / 30)), Math.floor(height / 3)) : 0;
		this.area = { x0: 0, y0: 0, x1: width, y1: height - strip };
		const scale = Math.min(width * fill / Math.max(box.max[0] - box.min[0], 1e-9), (height - strip) * fill / Math.max(box.max[1] - box.min[1], 1e-9));
		this.frame = { scale, center: [(box.min[0] + box.max[0]) / 2, (box.min[1] + box.max[1]) / 2], middle: [width / 2, (height - strip) / 2], up, strip };
	}

	readonly project = (point: BaseHalfBoardVec2): BaseHalfBoardVec2 => [
		this.frame.middle[0] + (point[0] - this.frame.center[0]) * this.frame.scale,
		this.frame.middle[1] + this.frame.up * (point[1] - this.frame.center[1]) * this.frame.scale
	];

	shape(one: IBaseHalfBoardShape): IBaseHalfBoardShape {
		return { points: one.points.map(this.project), radius: one.radius * this.frame.scale };
	}

	/** The box of a shape of the board, in points of the picture. */
	box(one: IBaseHalfBoardShape): IPixelBox {
		const box = baseHalfBoardShapeBox(this.shape(one));
		return { x0: box.min[0], y0: box.min[1], x1: box.max[0], y1: box.max[1] };
	}

	inArea(box: IPixelBox): boolean {
		return box.x0 >= this.area.x0 && box.x1 <= this.area.x1 && box.y0 >= this.area.y0 && box.y1 <= this.area.y1;
	}

	/** The part of a line piece that lies in the part of the picture above the strip, or nothing for a piece that lies outside it. */
	within(a: BaseHalfBoardVec2, b: BaseHalfBoardVec2): readonly [BaseHalfBoardVec2, BaseHalfBoardVec2] | undefined {
		let from = 0, to = 1;
		const dx = b[0] - a[0], dy = b[1] - a[1];
		// Each side of the area cuts the piece where it crosses that side.
		for (const [along, distance] of [[-dx, a[0] - this.area.x0], [dx, this.area.x1 - a[0]], [-dy, a[1] - this.area.y0], [dy, this.area.y1 - a[1]]]) {
			if (along === 0) {
				if (distance < 0) {
					return undefined;
				}
			} else if (along < 0) {
				from = Math.max(from, distance / along);
			} else {
				to = Math.min(to, distance / along);
			}
		}
		return from < to ? [[a[0] + from * dx, a[1] + from * dy], [a[0] + to * dx, a[1] + to * dy]] : undefined;
	}

	/** The box of a text with its upper left corner at whole points, about a middle. */
	textBox(text: string, dot: number, middleX: number, middleY: number): IPixelBox {
		const size = baseHalfBoardTextSize(text);
		const x0 = Math.round(middleX - size[0] * dot / 2), y0 = Math.round(middleY - size[1] * dot / 2);
		return { x0, y0, x1: x0 + size[0] * dot, y1: y0 + size[1] * dot };
	}

	/** Draws a text on a plate that reaches a dot beyond it. */
	plated(text: string, box: IPixelBox, dot: number, color: BaseHalfBoardColor): void {
		this.raster.fillRect(box.x0 - dot, box.y0 - dot, box.x1 - box.x0 + 2 * dot, box.y1 - box.y0 + 2 * dot, BASEHALF_BOARD_PICTURE_NAME_PLATE, 0.6);
		this.raster.drawText(text, box.x0, box.y0, dot, color);
	}

	/** A pad, with the ring of pin 1 under it where it is that pad. */
	pad(pad: IBaseHalfBoardPad, color: BaseHalfBoardColor, opacity: number, ring: boolean): void {
		const shape = this.shape(baseHalfBoardPadShape(pad));
		if (ring) {
			this.raster.fillShape({ points: shape.points, radius: shape.radius + PIN_ONE_RING }, BASEHALF_BOARD_PICTURE_PIN_ONE);
		}
		this.raster.fillShape(shape, color, opacity);
	}

	/** The hole of a pad goes through the board, so what is behind the board is seen in it. */
	drill(pad: IBaseHalfBoardPad): void {
		if (pad.drill) {
			this.raster.openShape(this.shape(baseHalfBoardRoundedRect(pad.at, pad.drill, Math.min(pad.drill[0], pad.drill[1]) / 2, pad.rotate)));
		}
	}

	/**
	 * Where a text stands on a pad: with a dot's margin on every side, at
	 * the largest of the sides of a dot from `most` down to `least` that the
	 * pad holds. Nothing for a pad that holds none, and for one that is not
	 * wholly in the picture.
	 */
	onPad(pad: IBaseHalfBoardPad, text: string, most: number, least: number): { readonly box: IPixelBox; readonly dot: number } | undefined {
		const middle = this.project(pad.at);
		const size = baseHalfBoardTextSize(text);
		const upright = Math.abs(pad.rotate) < 1e-6 || Math.abs(pad.rotate - 90) < 1e-6 || Math.abs(pad.rotate - 180) < 1e-6;
		const padBox = this.box(baseHalfBoardPadShape(pad));
		if (!this.inArea(padBox)) {
			return undefined;
		}
		// A pad that is turned by other than a quarter turn holds its text within the square that fits in it.
		const side = Math.min(pad.size[0], pad.size[1]) * this.frame.scale / Math.SQRT2;
		const roomX = pad.corners || upright ? padBox.x1 - padBox.x0 : side, roomY = pad.corners || upright ? padBox.y1 - padBox.y0 : side;
		for (let dot = most; dot >= least; dot--) {
			if ((size[0] + 2) * dot > roomX || (size[1] + 2) * dot > roomY) {
				continue;
			}
			const box = this.textBox(text, dot, middle[0], middle[1]);
			if (pad.corners) {
				// A pad that is no rectangle holds the text where the text with its margin lies within its corners.
				const corners = pad.corners.map(this.project);
				const room = grown(box, dot);
				const within = (x: number, y: number) => isInBaseHalfBoardPolygon([x, y], corners);
				if (!(within(room.x0, room.y0) && within(room.x1, room.y0) && within(room.x1, room.y1) && within(room.x0, room.y1))) {
					continue;
				}
			}
			return { box, dot };
		}
		return undefined;
	}

	/** Draws the scale into its strip and gives the picture. */
	finish(): { readonly pixels: Uint8ClampedArray; readonly scale: IBaseHalfBoardPictureScale } {
		const { strip, scale } = this.frame;
		if (this.ground) {
			// Nothing of the board lies in the strip, whatever part of it is pictured.
			this.raster.fillRect(0, this.height - strip, this.width, strip, BASEHALF_BOARD_PICTURE_BACKGROUND);
		}
		// The longest round length that is not longer than a fifth of the picture's width.
		let length = 1e-3;
		for (let power = -3; power <= 4; power++) {
			for (const digit of [1, 2, 5]) {
				const candidate = Number((digit * 10 ** power).toPrecision(1));
				if (candidate * scale <= this.width / 5) {
					length = candidate;
				}
			}
		}
		const text = `${length} MM`;
		const dot = Math.max(1, Math.floor((strip - 4) / 9));
		const points = Math.max(1, Math.round(length * scale));
		const thick = Math.max(2, Math.round(strip / 8));
		const end = Math.max(1, Math.round(thick / 2));
		const left = Math.round(strip / 2), middle = this.height - strip / 2;
		if (!this.ground) {
			// A picture without the ground has no strip: the bar is worked out and not drawn.
			return { pixels: this.raster.pixels(), scale: { length, text, at: [left, middle], points } };
		}
		this.raster.fillRect(left, Math.round(middle - thick / 2), points, thick, BASEHALF_BOARD_PICTURE_SCALE);
		// The ends of the bar are marked, so that its length is read to the point.
		this.raster.fillRect(left, Math.round(middle - thick * 1.5), end, thick * 3, BASEHALF_BOARD_PICTURE_SCALE);
		this.raster.fillRect(left + points - end, Math.round(middle - thick * 1.5), end, thick * 3, BASEHALF_BOARD_PICTURE_SCALE);
		this.raster.drawText(text, left + points + 3 * dot, Math.round(middle - 3.5 * dot), dot, BASEHALF_BOARD_PICTURE_SCALE);
		return { pixels: this.raster.pixels(), scale: { length, text, at: [left, middle], points } };
	}
}

function boxAround(points: readonly BaseHalfBoardVec2[]): IBaseHalfBoardBox {
	return {
		min: [Math.min(...points.map(point => point[0])), Math.min(...points.map(point => point[1]))],
		max: [Math.max(...points.map(point => point[0])), Math.max(...points.map(point => point[1]))]
	};
}

export function drawBaseHalfBoardPicture(layout: IBaseHalfBoardLayout, copper: IBaseHalfBoardCopper, options: IBaseHalfBoardPictureOptions): IBaseHalfBoardPicture {
	const width = Math.max(1, Math.round(options.width));
	const height = Math.max(1, Math.round(options.height));
	const seen = options.side;
	const other: BaseHalfBoardSide = seen === 'top' ? 'bottom' : 'top';
	const colorOf = (side: BaseHalfBoardSide) => side === 'top' ? BASEHALF_BOARD_PICTURE_TOP : BASEHALF_BOARD_PICTURE_BOTTOM;

	// The frame: the board fills the same share of the picture as the bodies of a world do, and a region all of it.
	const region = options.region;
	const canvas = region
		? new Canvas(width, height, { min: [region[0], region[1]], max: [region[2], region[3]] }, 1, seen === 'top' ? -1 : 1, options.ground !== false)
		: new Canvas(width, height, boxAround([...layout.outline, ...layout.parts.flatMap(part => part.body)]), BASEHALF_WORLD_PICTURE_FILL, seen === 'top' ? -1 : 1, options.ground !== false);
	const { raster, project } = canvas;
	const scale = canvas.frame.scale;

	raster.fillPolygon(layout.outline.map(project), BASEHALF_BOARD_PICTURE_BOARD);

	// The pad of pin 1 of each part with more than one pad.
	const pinOne = new Set<number>();
	for (const part of layout.parts) {
		if (part.pads.length > 1) {
			pinOne.add(part.pads[baseHalfBoardPinOne(part.pads.map(pad => layout.pads[pad]))]);
		}
	}

	const traces = (side: BaseHalfBoardSide, opacity: number) => {
		for (const net of copper.nets) {
			for (const trace of net.traces) {
				if (trace.side !== side) {
					continue;
				}
				for (let i = 1; i < trace.points.length; i++) {
					raster.fillShape(canvas.shape({ points: [trace.points[i - 1], trace.points[i]], radius: trace.width / 2 }), colorOf(side), opacity);
				}
			}
		}
	};
	// A pour lies under the traces of its side, at half the strength of its side's copper.
	const pours = (side: BaseHalfBoardSide, opacity: number) => {
		for (const pour of copper.pours ?? []) {
			if (pour.side === side) {
				for (const island of pour.islands) {
					raster.fillRings(island.map(ring => ring.map(project)), colorOf(side), opacity);
				}
			}
		}
	};
	// The other side first and dimmer, so that the side that is looked at lies over it.
	pours(other, BASEHALF_BOARD_PICTURE_BEHIND * BASEHALF_BOARD_PICTURE_POUR);
	traces(other, BASEHALF_BOARD_PICTURE_BEHIND);
	layout.pads.forEach(pad => {
		if (!pad.sides.includes(seen)) {
			canvas.pad(pad, colorOf(other), BASEHALF_BOARD_PICTURE_BEHIND, false);
		}
	});
	pours(seen, BASEHALF_BOARD_PICTURE_POUR);
	traces(seen, 1);
	layout.pads.forEach((pad, index) => {
		if (pad.sides.includes(seen)) {
			canvas.pad(pad, BASEHALF_BOARD_PICTURE_PAD, 1, pinOne.has(index));
		}
	});
	for (const net of copper.nets) {
		for (const via of net.vias) {
			raster.fillShape(canvas.shape({ points: [via.at], radius: via.pad / 2 }), BASEHALF_BOARD_PICTURE_VIA);
			// The hole of a via is drawn dark, so that its pad shows as a ring however small the picture is.
			raster.fillShape(canvas.shape({ points: [via.at], radius: via.drill / 2 }), BASEHALF_BOARD_PICTURE_BOARD);
		}
	}
	layout.pads.forEach(pad => canvas.drill(pad));
	for (const hole of layout.holes) {
		raster.openShape(canvas.shape({ points: [hole.at], radius: hole.diameter / 2 }));
	}
	for (const part of layout.parts) {
		if (part.side !== seen) {
			continue;
		}
		// The lines as they are printed: as wide as the factory's files have them, and cut where they are (Boards, "Printed lines").
		for (const line of part.lines) {
			for (let i = 1; i < line.points.length; i++) {
				raster.fillShape({ points: [project(line.points[i - 1]), project(line.points[i])], radius: Math.max(0.5, line.width * scale / 2) }, BASEHALF_BOARD_PICTURE_LINE);
			}
		}
		// The place the part takes: the outline the check holds against the other parts'.
		raster.strokePolygon(part.body.map(project), 1, BASEHALF_BOARD_PICTURE_PLACE);
	}

	// The pins: each on its own pad, where the pad holds it.
	const pins: (IBaseHalfBoardPictureText & { pin: string; text: string })[] = [];
	const padBoxes: IPixelBox[] = [];
	for (const pad of layout.pads) {
		if (!pad.sides.includes(seen)) {
			continue;
		}
		padBoxes.push(canvas.box(baseHalfBoardPadShape(pad)));
		// A pad without a number carries nothing.
		if (pad.pin === '') {
			continue;
		}
		const text = pad.name.slice(pad.part.length + 1);
		const held = canvas.onPad(pad, text, 3, LEAST_PIN_DOT);
		if (held) {
			raster.drawText(text, held.box.x0, held.box.y0, held.dot, BASEHALF_BOARD_PICTURE_PIN);
			pins.push({ pin: pad.name, text, at: [held.box.x0, held.box.y0], dot: held.dot });
		}
	}

	// The names: on the middle of a part where that covers no pad, and beside the part otherwise.
	const taken: IPixelBox[] = [];
	const free = (box: IPixelBox, dot: number) => {
		const plate = grown(box, dot);
		return canvas.inArea(plate) && !padBoxes.some(pad => overlaps(plate, pad)) && !taken.some(one => overlaps(plate, one));
	};
	const most = Math.min(4, Math.max(1, Math.round(scale * NAME_DOT)));
	const names: (IBaseHalfBoardPictureText & { name: string })[] = [];
	for (const part of layout.parts) {
		const body = baseHalfBoardShapeBox({ points: part.body.map(project), radius: 0 });
		if (body.max[0] < canvas.area.x0 || body.min[0] > canvas.area.x1 || body.max[1] < canvas.area.y0 || body.min[1] > canvas.area.y1) {
			continue;
		}
		const middleX = (body.min[0] + body.max[0]) / 2, middleY = (body.min[1] + body.max[1]) / 2;
		const size = baseHalfBoardTextSize(part.name);
		let place: { box: IPixelBox; dot: number } | undefined;
		for (let dot = most; dot >= 1 && !place; dot--) {
			const halfX = size[0] * dot / 2, halfY = size[1] * dot / 2, gap = 3 * dot;
			const candidates: BaseHalfBoardVec2[] = [
				[middleX, middleY],
				[middleX, body.min[1] - gap - halfY],
				[middleX, body.max[1] + gap + halfY],
				[body.max[0] + gap + halfX, middleY],
				[body.min[0] - gap - halfX, middleY]
			];
			for (const [x, y] of candidates) {
				const box = canvas.textBox(part.name, dot, x, y);
				if (free(box, dot)) {
					place = { box, dot };
					break;
				}
			}
		}
		// A name that finds no free place stands above its part, at one point a dot.
		place ??= { box: canvas.textBox(part.name, 1, middleX, Math.max(canvas.area.y0 + 5, body.min[1] - 3 - size[1] / 2)), dot: 1 };
		canvas.plated(part.name, place.box, place.dot, part.side === seen ? BASEHALF_BOARD_PICTURE_NAME : BASEHALF_BOARD_PICTURE_NAME_BEHIND);
		taken.push(grown(place.box, place.dot));
		names.push({ name: part.name, at: [place.box.x0, place.box.y0], dot: place.dot });
	}

	// The nets: each name once, on the longest straight piece of the net's traces that has room for it, or beside that piece.
	const nets: (IBaseHalfBoardPictureText & { net: string })[] = [];
	const unwritten: string[] = [];
	if (options.nets) {
		const dot = Math.min(3, most);
		for (const net of copper.nets) {
			// Of each piece, what the picture shows of it: a net with no copper in the picture has no name there.
			const pieces: { readonly middle: BaseHalfBoardVec2; readonly length: number; readonly side: BaseHalfBoardSide }[] = [];
			for (const trace of net.traces) {
				for (let i = 1; i < trace.points.length; i++) {
					const seenPart = canvas.within(project(trace.points[i - 1]), project(trace.points[i]));
					if (seenPart) {
						const [a, b] = seenPart;
						pieces.push({ middle: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], length: Math.hypot(b[0] - a[0], b[1] - a[1]), side: trace.side });
					}
				}
			}
			if (pieces.length === 0) {
				continue;
			}
			// The side that is looked at before the other, and the longer piece before the shorter.
			const ofSeen = pieces.filter(piece => piece.side === seen);
			const shown = (ofSeen.length > 0 ? ofSeen : pieces).sort((a, b) => b.length - a.length);
			let box = shown.map(piece => canvas.textBox(net.net, dot, piece.middle[0], piece.middle[1])).find(one => free(one, dot));
			// Where no piece has room, the name stands beside the middle of one, the longest first and the nearest place first.
			const size = baseHalfBoardTextSize(net.net);
			for (let step = 1; step <= 4 && !box; step++) {
				for (const piece of shown) {
					const stepX = (size[0] / 2 + 2) * dot * step, stepY = (size[1] + 3) * dot * step;
					box = ([[0, -stepY], [0, stepY], [stepX, 0], [-stepX, 0]] as const)
						.map(([x, y]) => canvas.textBox(net.net, dot, piece.middle[0] + x, piece.middle[1] + y))
						.find(one => free(one, dot));
					if (box) {
						break;
					}
				}
			}
			if (!box) {
				unwritten.push(net.net);
				continue;
			}
			canvas.plated(net.net, box, dot, BASEHALF_BOARD_PICTURE_NET);
			taken.push(grown(box, dot));
			nets.push({ net: net.net, at: [box.x0, box.y0], dot });
		}
	}

	const finished = canvas.finish();
	return { width, height, pixels: finished.pixels, frame: canvas.frame, scale: finished.scale, names, pins, nets, unwritten };
}

/** The picture of a footprint alone, about its own origin, seen from the top. */
export function drawBaseHalfBoardFootprintPicture(footprint: IBaseHalfBoardFootprint, options: { readonly width: number; readonly height: number }): IBaseHalfBoardFootprintPicture {
	const width = Math.max(1, Math.round(options.width));
	const height = Math.max(1, Math.round(options.height));
	// The pads as pads of a board on which the footprint stands at the origin, not turned.
	const pads: IBaseHalfBoardPad[] = footprint.pads.map(pad => ({
		part: '', pin: pad.pin, name: pad.pin, net: undefined, open: false, at: pad.at, size: pad.size, round: pad.round, rotate: pad.rotate,
		sides: pad.drill ? ['top', 'bottom'] : ['top'], drill: pad.drill,
		corners: pad.corners?.map(corner => [pad.at[0] + corner[0], pad.at[1] + corner[1]] as const)
	}));
	const padBox = baseHalfBoardFootprintPadBox(footprint);
	const body = footprint.body ?? padBox;
	// The lines as a board of the default rules prints them: cut at the footprint's own pads and holes, and at least its least width (Boards, "Printed lines").
	const lines = printBaseHalfBoardFootprintLines(footprint, BASEHALF_BOARD_DEFAULT_RULES.silkWidth);
	const canvas = new Canvas(width, height, boxAround([...body, ...padBox, ...lines.flatMap(line => line.points), [0, 0]]), 0.78, -1);
	const { raster, project } = canvas;
	const scale = canvas.frame.scale;

	raster.fillRect(canvas.area.x0, canvas.area.y0, canvas.area.x1 - canvas.area.x0, canvas.area.y1 - canvas.area.y0, BASEHALF_BOARD_PICTURE_BOARD);
	for (const line of lines) {
		for (let i = 1; i < line.points.length; i++) {
			raster.fillShape({ points: [project(line.points[i - 1]), project(line.points[i])], radius: Math.max(0.5, line.width * scale / 2) }, BASEHALF_BOARD_PICTURE_LINE);
		}
	}
	raster.strokePolygon(body.map(project), 1.5, BASEHALF_BOARD_PICTURE_PLACE);
	const one = baseHalfBoardPinOne(pads);
	pads.forEach((pad, index) => canvas.pad(pad, BASEHALF_BOARD_PICTURE_PAD, 1, pads.length > 1 && index === one));
	pads.forEach(pad => canvas.drill(pad));
	for (const hole of footprint.holes) {
		raster.fillShape(canvas.shape({ points: [hole.at], radius: hole.diameter / 2 }), BASEHALF_BOARD_PICTURE_BACKGROUND);
	}
	// The origin, under the pins, so that it hides none.
	const origin = project([0, 0]);
	const arm = Math.max(4, Math.round(Math.min(width, height) / 60));
	raster.fillShape({ points: [[origin[0] - arm, origin[1]], [origin[0] + arm, origin[1]]], radius: 0.9 }, BASEHALF_BOARD_PICTURE_ORIGIN);
	raster.fillShape({ points: [[origin[0], origin[1] - arm], [origin[0], origin[1] + arm]], radius: 0.9 }, BASEHALF_BOARD_PICTURE_ORIGIN);

	// The pins: on the pad where it holds its pin, and otherwise beside it, away from the footprint's middle.
	const padBoxes = pads.map(pad => canvas.box(baseHalfBoardPadShape(pad)));
	const around = boxAround(padBox);
	const middle = project([(around.min[0] + around.max[0]) / 2, (around.min[1] + around.max[1]) / 2]);
	const taken: IPixelBox[] = [];
	const pins: (IBaseHalfBoardPictureText & { pin: string; on: boolean })[] = [];
	const unwritten: number[] = [];
	const beside = (index: number, dot: number): IPixelBox | undefined => {
		const box = padBoxes[index];
		const size = baseHalfBoardTextSize(pads[index].pin);
		const x = (box.x0 + box.x1) / 2, y = (box.y0 + box.y1) / 2;
		const halfX = size[0] * dot / 2, halfY = size[1] * dot / 2, gap = 2 * dot + PIN_ONE_RING;
		const left: BaseHalfBoardVec2 = [box.x0 - gap - halfX, y], right: BaseHalfBoardVec2 = [box.x1 + gap + halfX, y];
		const above: BaseHalfBoardVec2 = [x, box.y0 - gap - halfY], below: BaseHalfBoardVec2 = [x, box.y1 + gap + halfY];
		// Away from the middle first, along the direction in which the pad lies further from it.
		const outward = Math.abs(x - middle[0]) >= Math.abs(y - middle[1])
			? (x < middle[0] ? [left, above, below, right] : [right, above, below, left])
			: (y < middle[1] ? [above, left, right, below] : [below, left, right, above]);
		for (const [cx, cy] of outward) {
			const text = canvas.textBox(pads[index].pin, dot, cx, cy);
			const room = grown(text, dot);
			if (canvas.inArea(room) && !padBoxes.some(pad => overlaps(room, pad)) && !taken.some(other => overlaps(room, other))) {
				return text;
			}
		}
		return undefined;
	};
	pads.forEach((pad, index) => {
		// A pad without a number has no pin to write.
		if (pad.pin === '') {
			return;
		}
		const held = canvas.onPad(pad, pad.pin, 5, LEAST_PIN_DOT);
		if (held) {
			raster.drawText(pad.pin, held.box.x0, held.box.y0, held.dot, BASEHALF_BOARD_PICTURE_PIN);
			pins.push({ pin: pad.pin, at: [held.box.x0, held.box.y0], dot: held.dot, on: true });
			return;
		}
		for (const dot of [3, 2, 1]) {
			const box = beside(index, dot);
			if (box) {
				raster.drawText(pad.pin, box.x0, box.y0, dot, BASEHALF_BOARD_PICTURE_NAME);
				taken.push(grown(box, dot));
				pins.push({ pin: pad.pin, at: [box.x0, box.y0], dot, on: false });
				return;
			}
		}
		unwritten.push(index);
	});

	const finished = canvas.finish();
	return { width, height, pixels: finished.pixels, frame: canvas.frame, scale: finished.scale, pins, unwritten };
}
