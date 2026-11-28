/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/** Red, green, and blue, each from 0 to 255: the picture's own kind of colour. */
type BaseHalfWorldColor = readonly [number, number, number];

/**
 * What a picture for an agent says about size and direction
 * (docs/specs/worlds.md, "The command for agents"): a bar of a round length
 * with its millimetres, and the three axes as the view sees them. Both are
 * drawn onto the finished picture, in its corners, with letters of BaseHalf's
 * own five points by seven, so that the picture needs no font.
 */

/** The letters the legend writes, five points wide and seven high, each row from the left. */
const GLYPHS: Readonly<Record<string, readonly string[]>> = {
	'0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
	'1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
	'2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
	'3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
	'4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
	'5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
	'6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
	'7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
	'8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
	'9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
	'.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
	'm': ['00000', '00000', '11010', '10101', '10101', '10101', '10101'],
	'x': ['00000', '00000', '10001', '01010', '00100', '01010', '10001'],
	'y': ['00000', '00000', '10001', '10001', '01111', '00001', '01110'],
	'z': ['00000', '00000', '11111', '00010', '00100', '01000', '11111'],
	' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000']
};

export const BASEHALF_WORLD_LEGEND_COLOR: BaseHalfWorldColor = [70, 76, 88];
/** The colours of the three axes: x red, y green, z blue, as the arrows of the world view are. */
export const BASEHALF_WORLD_AXIS_COLORS: readonly BaseHalfWorldColor[] = [[214, 68, 68], [62, 160, 82], [58, 110, 220]];

/** The round length, 1, 2, or 5 times a power of ten, whose bar is nearest to a sixth of the picture's width. */
export function baseHalfWorldScaleLength(pixelsPerMillimetre: number, width: number): number {
	const wanted = width / 6 / pixelsPerMillimetre;
	const power = Math.pow(10, Math.floor(Math.log10(wanted)));
	const [best] = [1, 2, 5, 10].map(step => step * power).sort((a, b) => Math.abs(a - wanted) - Math.abs(b - wanted));
	return Number(best.toPrecision(1));
}

interface ICanvas {
	readonly width: number;
	readonly height: number;
	readonly pixels: Uint8ClampedArray;
}

function point(canvas: ICanvas, x: number, y: number, color: BaseHalfWorldColor): void {
	if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) {
		return;
	}
	const at = (y * canvas.width + x) * 4;
	canvas.pixels[at] = color[0]; canvas.pixels[at + 1] = color[1]; canvas.pixels[at + 2] = color[2]; canvas.pixels[at + 3] = 255;
}

function block(canvas: ICanvas, x: number, y: number, w: number, h: number, color: BaseHalfWorldColor): void {
	for (let row = 0; row < h; row++) {
		for (let column = 0; column < w; column++) {
			point(canvas, Math.round(x) + column, Math.round(y) + row, color);
		}
	}
}

function line(canvas: ICanvas, x0: number, y0: number, x1: number, y1: number, thick: number, color: BaseHalfWorldColor): void {
	const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
	for (let step = 0; step <= steps; step++) {
		block(canvas, x0 + (x1 - x0) * step / steps - thick / 2, y0 + (y1 - y0) * step / steps - thick / 2, thick, thick, color);
	}
}

/** Writes text with its left end at `x` and its top at `y`, each point of a letter `size` points of the picture; returns its width. */
function write(canvas: ICanvas, text: string, x: number, y: number, size: number, color: BaseHalfWorldColor): number {
	let left = x;
	for (const letter of text) {
		const glyph = GLYPHS[letter] ?? GLYPHS[' '];
		glyph.forEach((row, rowIndex) => {
			for (let column = 0; column < row.length; column++) {
				if (row[column] === '1') {
					block(canvas, left + column * size, y + rowIndex * size, size, size, color);
				}
			}
		});
		left += 6 * size;
	}
	return left - x - size;
}

/**
 * Draws the legend: the axes at the lower left, as the view sees them, and
 * the bar with its length at the lower right. `right` and `up` are the view's
 * two directions in the picture.
 */
export function drawBaseHalfWorldLegend(canvas: ICanvas, pixelsPerMillimetre: number, right: readonly number[], up: readonly number[]): void {
	// Everything is sized by the picture, so that a small one is not covered and a large one is read.
	const unit = Math.max(1, Math.round(Math.min(canvas.width, canvas.height) / 450));
	const margin = 12 * unit;

	const reach = 26 * unit;
	const origin = [margin + reach, canvas.height - margin - reach];
	['x', 'y', 'z'].forEach((name, axis) => {
		const along = [right[axis], -up[axis]];
		// An axis that points at the eye or away from it has no length in the picture, and no letter.
		if (Math.hypot(along[0], along[1]) < 0.15) {
			return;
		}
		const end = [origin[0] + along[0] * reach, origin[1] + along[1] * reach];
		line(canvas, origin[0], origin[1], end[0], end[1], 2 * unit, BASEHALF_WORLD_AXIS_COLORS[axis]);
		const size = Math.hypot(along[0], along[1]);
		write(canvas, name, Math.round(end[0] + along[0] / size * 6 * unit - 2.5 * unit), Math.round(end[1] + along[1] / size * 6 * unit - 3.5 * unit), unit, BASEHALF_WORLD_AXIS_COLORS[axis]);
	});

	const length = baseHalfWorldScaleLength(pixelsPerMillimetre, canvas.width);
	const bar = Math.round(length * pixelsPerMillimetre);
	const barLeft = canvas.width - margin - bar;
	const barTop = canvas.height - margin - 2 * unit;
	block(canvas, barLeft, barTop, bar, 2 * unit, BASEHALF_WORLD_LEGEND_COLOR);
	block(canvas, barLeft, barTop - 4 * unit, 2 * unit, 6 * unit, BASEHALF_WORLD_LEGEND_COLOR);
	block(canvas, barLeft + bar - 2 * unit, barTop - 4 * unit, 2 * unit, 6 * unit, BASEHALF_WORLD_LEGEND_COLOR);
	const text = `${length} mm`;
	const textWidth = (text.length * 6 - 1) * unit;
	write(canvas, text, Math.round(barLeft + (bar - textWidth) / 2), barTop - 13 * unit, unit, BASEHALF_WORLD_LEGEND_COLOR);
}
