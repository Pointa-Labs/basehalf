/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardVec2 } from './basehalfBoardFormat.js';
import { IBaseHalfBoardShape, baseHalfBoardShapeBox, isInBaseHalfBoardPolygon } from './basehalfBoardGeometry.js';

/**
 * A flat picture that shapes are painted into, without a graphics library,
 * so that the command for agents and a window make the same picture anywhere
 * (docs/specs/boards.md, "The command for agents"). Each point of the picture
 * is worked out from several points a side, as a world's picture is, which
 * smooths every edge. Places are given in points of the picture, from its
 * upper left corner, `y` downwards.
 */

export type BaseHalfBoardColor = readonly [number, number, number];

/** Each point of the picture is worked out from this many points a side. */
const SAMPLES = 2;

/** The letters a name is drawn with, each five dots wide and seven high, row by row from the top. */
const GLYPHS: Readonly<Record<string, string>> = {
	'A': '.###./#...#/#...#/#####/#...#/#...#/#...#',
	'B': '####./#...#/#...#/####./#...#/#...#/####.',
	'C': '.###./#...#/#..../#..../#..../#...#/.###.',
	'D': '####./#...#/#...#/#...#/#...#/#...#/####.',
	'E': '#####/#..../#..../####./#..../#..../#####',
	'F': '#####/#..../#..../####./#..../#..../#....',
	'G': '.###./#...#/#..../#.###/#...#/#...#/.###.',
	'H': '#...#/#...#/#...#/#####/#...#/#...#/#...#',
	'I': '.###./..#../..#../..#../..#../..#../.###.',
	'J': '..###/...#./...#./...#./...#./#..#./.##..',
	'K': '#...#/#..#./#.#../##.../#.#../#..#./#...#',
	'L': '#..../#..../#..../#..../#..../#..../#####',
	'M': '#...#/##.##/#.#.#/#.#.#/#...#/#...#/#...#',
	'N': '#...#/##..#/#.#.#/#..##/#...#/#...#/#...#',
	'O': '.###./#...#/#...#/#...#/#...#/#...#/.###.',
	'P': '####./#...#/#...#/####./#..../#..../#....',
	'Q': '.###./#...#/#...#/#...#/#.#.#/#..#./.##.#',
	'R': '####./#...#/#...#/####./#.#../#..#./#...#',
	'S': '.####/#..../#..../.###./....#/....#/####.',
	'T': '#####/..#../..#../..#../..#../..#../..#..',
	'U': '#...#/#...#/#...#/#...#/#...#/#...#/.###.',
	'V': '#...#/#...#/#...#/#...#/#...#/.#.#./..#..',
	'W': '#...#/#...#/#...#/#.#.#/#.#.#/##.##/#...#',
	'X': '#...#/#...#/.#.#./..#../.#.#./#...#/#...#',
	'Y': '#...#/#...#/.#.#./..#../..#../..#../..#..',
	'Z': '#####/....#/...#./..#../.#.../#..../#####',
	'0': '.###./#...#/#..##/#.#.#/##..#/#...#/.###.',
	'1': '..#../.##../..#../..#../..#../..#../.###.',
	'2': '.###./#...#/....#/...#./..#../.#.../#####',
	'3': '####./....#/....#/.###./....#/....#/####.',
	'4': '...#./..##./.#.#./#..#./#####/...#./...#.',
	'5': '#####/#..../####./....#/....#/#...#/.###.',
	'6': '.###./#..../#..../####./#...#/#...#/.###.',
	'7': '#####/....#/...#./..#../.#.../.#.../.#...',
	'8': '.###./#...#/#...#/.###./#...#/#...#/.###.',
	'9': '.###./#...#/#...#/.####/....#/....#/.###.',
	'-': '...../...../...../#####/...../...../.....',
	'_': '...../...../...../...../...../...../#####',
	'.': '...../...../...../...../...../.##../.##..',
	' ': '...../...../...../...../...../...../.....'
};

/** The dots of a letter: a name is drawn in capitals, as it is printed on a board. */
function glyph(letter: string): readonly string[] {
	return (GLYPHS[letter.toUpperCase()] ?? GLYPHS['-']).split('/');
}

/** How wide and how high a text is drawn, in dots: five for a letter and one between two. */
export function baseHalfBoardTextSize(text: string): BaseHalfBoardVec2 {
	return [text.length * 6 - 1, 7];
}

/** How many dots a text is drawn with. */
export function countBaseHalfBoardTextDots(text: string): number {
	let count = 0;
	for (const letter of text) {
		for (const row of glyph(letter)) {
			count += row.split('#').length - 1;
		}
	}
	return count;
}

export class BaseHalfBoardRaster {

	private readonly w: number;
	private readonly h: number;
	private readonly color: Float32Array;
	/** How much of each point is painted, from 0 to 1. */
	private readonly cover: Float32Array;
	/** While a shape is opened, painting takes away. */
	/** A picture on a ground of one colour, or, without one, a picture that is clear where nothing is painted. */
	constructor(readonly width: number, readonly height: number, private readonly background: BaseHalfBoardColor | undefined) {
		this.w = width * SAMPLES;
		this.h = height * SAMPLES;
		this.color = new Float32Array(this.w * this.h * 3);
		this.cover = new Float32Array(this.w * this.h);
		if (background) {
			this.cover.fill(1);
			for (let i = 0; i < this.w * this.h; i++) {
				this.color[i * 3] = background[0];
				this.color[i * 3 + 1] = background[1];
				this.color[i * 3 + 2] = background[2];
			}
		}
	}

	private blend(index: number, color: BaseHalfBoardColor, opacity: number): void {
		const at = index * 3;
		const under = this.cover[index];
		if (under >= 1) {
			this.color[at] += (color[0] - this.color[at]) * opacity;
			this.color[at + 1] += (color[1] - this.color[at + 1]) * opacity;
			this.color[at + 2] += (color[2] - this.color[at + 2]) * opacity;
			return;
		}
		// Over a point that is not painted wholly, what is under counts by its share.
		const cover = under + (1 - under) * opacity;
		if (cover > 0) {
			const kept = under * (1 - opacity);
			this.color[at] = (this.color[at] * kept + color[0] * opacity) / cover;
			this.color[at + 1] = (this.color[at + 1] * kept + color[1] * opacity) / cover;
			this.color[at + 2] = (this.color[at + 2] * kept + color[2] * opacity) / cover;
		}
		this.cover[index] = cover;
	}

	/** Opens a shape to what is behind the picture: the ground's colour, or clear in a picture without a ground. */
	openShape(shape: IBaseHalfBoardShape): void {
		if (this.background) {
			this.fillShape(shape, this.background);
			return;
		}
		this.opening = true;
		try {
			this.fillShape(shape, [0, 0, 0]);
		} finally {
			this.opening = false;
		}
	}

	private opening = false;

	private paint(index: number, color: BaseHalfBoardColor, opacity: number): void {
		if (this.opening) {
			this.cover[index] = 0;
		} else {
			this.blend(index, color, opacity);
		}
	}

	/** Paints the points of one row, from `from` up to `to`. */
	private span(y: number, from: number, to: number, color: BaseHalfBoardColor, opacity: number): void {
		const x0 = Math.max(0, from), x1 = Math.min(this.w, to);
		for (let x = x0; x < x1; x++) {
			this.paint(y * this.w + x, color, opacity);
		}
	}

	/** Paints a polygon, by the count of its sides to the left of each point. */
	fillPolygon(points: readonly BaseHalfBoardVec2[], color: BaseHalfBoardColor, opacity = 1): void {
		this.fillRings([points], color, opacity);
	}

	/**
	 * Paints the area that rings bound: a point is painted where a line from
	 * it crosses the rings an odd number of times, so that a polygon's holes
	 * are left out of it.
	 */
	fillRings(rings: readonly (readonly BaseHalfBoardVec2[])[], color: BaseHalfBoardColor, opacity = 1): void {
		const scaledRings = rings.filter(ring => ring.length >= 3).map(ring => ring.map(point => [point[0] * SAMPLES, point[1] * SAMPLES] as const));
		if (scaledRings.length === 0) {
			return;
		}
		let low = Infinity, high = -Infinity;
		for (const ring of scaledRings) {
			for (const point of ring) {
				low = Math.min(low, point[1]);
				high = Math.max(high, point[1]);
			}
		}
		const y0 = Math.max(0, Math.floor(low));
		const y1 = Math.min(this.h - 1, Math.ceil(high));
		for (let y = y0; y <= y1; y++) {
			const py = y + 0.5;
			const crossings: number[] = [];
			for (const scaled of scaledRings) {
				for (let i = 0, j = scaled.length - 1; i < scaled.length; j = i++) {
					const [xi, yi] = scaled[i], [xj, yj] = scaled[j];
					if ((yi > py) !== (yj > py)) {
						crossings.push((xj - xi) * (py - yi) / (yj - yi) + xi);
					}
				}
			}
			crossings.sort((a, b) => a - b);
			for (let i = 0; i + 1 < crossings.length; i += 2) {
				// A point is painted when its middle lies between the two sides.
				this.span(y, Math.ceil(crossings[i] - 0.5), Math.ceil(crossings[i + 1] - 0.5), color, opacity);
			}
		}
	}

	/** Paints a shape: a point, a line piece, or a polygon, grown by its radius. */
	fillShape(shape: IBaseHalfBoardShape, color: BaseHalfBoardColor, opacity = 1): void {
		if (shape.points.length >= 3 && shape.radius <= 0) {
			this.fillPolygon(shape.points, color, opacity);
			return;
		}
		const points = shape.points.map(point => [point[0] * SAMPLES, point[1] * SAMPLES] as const);
		const radius = shape.radius * SAMPLES;
		const box = baseHalfBoardShapeBox({ points, radius });
		const x0 = Math.max(0, Math.floor(box.min[0])), x1 = Math.min(this.w - 1, Math.ceil(box.max[0]));
		const y0 = Math.max(0, Math.floor(box.min[1])), y1 = Math.min(this.h - 1, Math.ceil(box.max[1]));
		// The sides of the shape: one of no length for a point, one for a line piece, all of a polygon's.
		const count = points.length >= 3 ? points.length : 1;
		for (let y = y0; y <= y1; y++) {
			for (let x = x0; x <= x1; x++) {
				const px = x + 0.5, py = y + 0.5;
				let within = points.length >= 3 && isInBaseHalfBoardPolygon([px, py], points);
				for (let i = 0; i < count && !within; i++) {
					const a = points[i], b = points[(i + 1) % points.length];
					const dx = b[0] - a[0], dy = b[1] - a[1];
					const lengthSquared = dx * dx + dy * dy;
					const along = lengthSquared > 0 ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / lengthSquared)) : 0;
					const ox = px - a[0] - along * dx, oy = py - a[1] - along * dy;
					within = ox * ox + oy * oy <= radius * radius;
				}
				if (within) {
					this.paint(y * this.w + x, color, opacity);
				}
			}
		}
	}

	/** Draws the closed outline of a polygon as a line of a width. */
	strokePolygon(points: readonly BaseHalfBoardVec2[], width: number, color: BaseHalfBoardColor, opacity = 1): void {
		for (let i = 0; i < points.length; i++) {
			this.fillShape({ points: [points[i], points[(i + 1) % points.length]], radius: width / 2 }, color, opacity);
		}
	}

	/** Paints a rectangle whose sides lie along the picture's. */
	fillRect(x: number, y: number, width: number, height: number, color: BaseHalfBoardColor, opacity = 1): void {
		const y0 = Math.max(0, Math.round(y * SAMPLES)), y1 = Math.min(this.h, Math.round((y + height) * SAMPLES));
		for (let row = y0; row < y1; row++) {
			this.span(row, Math.round(x * SAMPLES), Math.round((x + width) * SAMPLES), color, opacity);
		}
	}

	/** Draws a text with its upper left corner at a place; each dot of a letter is `dot` points of the picture a side. */
	drawText(text: string, x: number, y: number, dot: number, color: BaseHalfBoardColor): void {
		[...text].forEach((letter, index) => {
			glyph(letter).forEach((row, line) => {
				for (let column = 0; column < row.length; column++) {
					if (row[column] === '#') {
						this.fillRect(x + (index * 6 + column) * dot, y + line * dot, dot, dot, color);
					}
				}
			});
		});
	}

	/** The picture: red, green, blue, and opacity for each point, row by row from the top. */
	pixels(): Uint8ClampedArray {
		const pixels = new Uint8ClampedArray(this.width * this.height * 4);
		const total = SAMPLES * SAMPLES;
		for (let y = 0; y < this.height; y++) {
			for (let x = 0; x < this.width; x++) {
				let r = 0, g = 0, b = 0, cover = 0;
				for (let sy = 0; sy < SAMPLES; sy++) {
					for (let sx = 0; sx < SAMPLES; sx++) {
						const sample = (y * SAMPLES + sy) * this.w + x * SAMPLES + sx;
						const index = sample * 3, share = this.cover[sample];
						r += this.color[index] * share; g += this.color[index + 1] * share; b += this.color[index + 2] * share;
						cover += share;
					}
				}
				// A point at a rim has the colour of what is painted of it, and its share as its opacity.
				const out = (y * this.width + x) * 4;
				if (cover > 0) {
					pixels[out] = r / cover; pixels[out + 1] = g / cover; pixels[out + 2] = b / cover;
				}
				pixels[out + 3] = Math.round(cover / total * 255);
			}
		}
		return pixels;
	}
}
