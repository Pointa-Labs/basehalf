/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardVec2 } from './basehalfBoardFormat.js';
import {
	BaseHalfBoardSchematicBox,
	BaseHalfBoardSchematicShape,
	BASEHALF_SCHEMATIC_TEXT,
	IBaseHalfBoardSchematic
} from './basehalfBoardSchematic.js';

/**
 * The schematic as a picture for an agent (docs/specs/schematic.md, "The
 * picture for agents"): a PNG drawn without a graphics library, as the
 * board's picture is, and an SVG of the same lines and texts. The same
 * schematic gives the same bytes.
 */

/** A step is drawn this many points large unless a size is asked. */
export const BASEHALF_SCHEMATIC_PICTURE_STEP = 24;
/** The most points of a side of the picture. */
export const BASEHALF_SCHEMATIC_PICTURE_MOST = 4096;

type Color = readonly [number, number, number];
const PAPER: Color = [255, 255, 255];
const INK: Color = [0, 0, 0];
const FLAG: Color = [96, 96, 96];
/** Lines are this wide, and wires this wide, in steps. */
const LINE_WIDTH = 0.07;
const WIRE_WIDTH = 0.09;
const JUNCTION = 0.16;

/**
 * The letters, each five dots wide and nine high, row by row from the top:
 * seven rows above the baseline and two below it for the small letters
 * that reach down.
 */
const GLYPHS: Readonly<Record<string, string>> = {
	'A': '.###./#...#/#...#/#####/#...#/#...#/#...#', 'B': '####./#...#/#...#/####./#...#/#...#/####.', 'C': '.###./#...#/#..../#..../#..../#...#/.###.',
	'D': '####./#...#/#...#/#...#/#...#/#...#/####.', 'E': '#####/#..../#..../####./#..../#..../#####', 'F': '#####/#..../#..../####./#..../#..../#....',
	'G': '.###./#...#/#..../#.###/#...#/#...#/.###.', 'H': '#...#/#...#/#...#/#####/#...#/#...#/#...#', 'I': '.###./..#../..#../..#../..#../..#../.###.',
	'J': '..###/...#./...#./...#./...#./#..#./.##..', 'K': '#...#/#..#./#.#../##.../#.#../#..#./#...#', 'L': '#..../#..../#..../#..../#..../#..../#####',
	'M': '#...#/##.##/#.#.#/#.#.#/#...#/#...#/#...#', 'N': '#...#/##..#/#.#.#/#..##/#...#/#...#/#...#', 'O': '.###./#...#/#...#/#...#/#...#/#...#/.###.',
	'P': '####./#...#/#...#/####./#..../#..../#....', 'Q': '.###./#...#/#...#/#...#/#.#.#/#..#./.##.#', 'R': '####./#...#/#...#/####./#.#../#..#./#...#',
	'S': '.####/#..../#..../.###./....#/....#/####.', 'T': '#####/..#../..#../..#../..#../..#../..#..', 'U': '#...#/#...#/#...#/#...#/#...#/#...#/.###.',
	'V': '#...#/#...#/#...#/#...#/#...#/.#.#./..#..', 'W': '#...#/#...#/#...#/#.#.#/#.#.#/##.##/#...#', 'X': '#...#/#...#/.#.#./..#../.#.#./#...#/#...#',
	'Y': '#...#/#...#/.#.#./..#../..#../..#../..#..', 'Z': '#####/....#/...#./..#../.#.../#..../#####',
	'a': '...../...../.###./....#/.####/#...#/.####', 'b': '#..../#..../####./#...#/#...#/#...#/####.', 'c': '...../...../.###./#..../#..../#..../.###.',
	'd': '....#/....#/.####/#...#/#...#/#...#/.####', 'e': '...../...../.###./#...#/#####/#..../.###.', 'f': '..##./.#.../####./.#.../.#.../.#.../.#...',
	'g': '...../...../.####/#...#/#...#/#...#/.####/....#/.###.', 'h': '#..../#..../####./#...#/#...#/#...#/#...#', 'i': '..#../...../.##../..#../..#../..#../.###.',
	'j': '...#./...../..##./...#./...#./...#./...#./#..#./.##..', 'k': '#..../#..../#..#./#.#../##.../#.#../#..#.', 'l': '.##../..#../..#../..#../..#../..#../.###.',
	'm': '...../...../##.#./#.#.#/#.#.#/#.#.#/#.#.#', 'n': '...../...../####./#...#/#...#/#...#/#...#', 'o': '...../...../.###./#...#/#...#/#...#/.###.',
	'p': '...../...../####./#...#/#...#/#...#/####./#..../#....', 'q': '...../...../.####/#...#/#...#/#...#/.####/....#/....#', 'r': '...../...../#.##./##..#/#..../#..../#....',
	's': '...../...../.####/#..../.###./....#/####.', 't': '.#.../.#.../####./.#.../.#.../.#..#/..##.', 'u': '...../...../#...#/#...#/#...#/#..##/.##.#',
	'v': '...../...../#...#/#...#/#...#/.#.#./..#..', 'w': '...../...../#...#/#...#/#.#.#/#.#.#/.#.#.', 'x': '...../...../#...#/.#.#./..#../.#.#./#...#',
	'y': '...../...../#...#/#...#/#...#/#...#/.####/....#/.###.', 'z': '...../...../#####/...#./..#../.#.../#####',
	'0': '.###./#...#/#..##/#.#.#/##..#/#...#/.###.', '1': '..#../.##../..#../..#../..#../..#../.###.', '2': '.###./#...#/....#/...#./..#../.#.../#####',
	'3': '####./....#/....#/.###./....#/....#/####.', '4': '...#./..##./.#.#./#..#./#####/...#./...#.', '5': '#####/#..../####./....#/....#/#...#/.###.',
	'6': '.###./#..../#..../####./#...#/#...#/.###.', '7': '#####/....#/...#./..#../.#.../.#.../.#...', '8': '.###./#...#/#...#/.###./#...#/#...#/.###.',
	'9': '.###./#...#/#...#/.####/....#/....#/.###.',
	' ': '...../...../...../...../...../...../.....', '-': '...../...../...../#####/...../...../.....', '_': '...../...../...../...../...../...../#####',
	'.': '...../...../...../...../...../.##../.##..', ',': '...../...../...../...../...../.##../..#../.#...', '+': '...../..#../..#../#####/..#../..#../.....',
	'/': '....#/....#/...#./..#../.#.../#..../#....', '\\': '#..../#..../.#.../..#../...#./....#/....#', '(': '...#./..#../.#.../.#.../.#.../..#../...#.',
	')': '.#.../..#../...#./...#./...#./..#../.#...', ':': '...../.##../.##../...../.##../.##../.....', ';': '...../.##../.##../...../.##../.##../.#...',
	'=': '...../...../#####/...../#####/...../.....', '%': '##.../##..#/...#./..#../.#.../#..##/...##', '#': '.#.#./.#.#./#####/.#.#./#####/.#.#./.#.#.',
	'~': '...../...../.#.../#.#.#/...#./...../.....', '*': '...../..#../#.#.#/.###./#.#.#/..#../.....', '\'': '..#../..#../.#.../...../...../...../.....',
	'"': '.#.#./.#.#./...../...../...../...../.....', '!': '..#../..#../..#../..#../..#../...../..#..', '?': '.###./#...#/....#/...#./..#../...../..#..',
	'<': '...#./..#../.#.../#..../.#.../..#../...#.', '>': '.#.../..#../...#./....#/...#./..#../.#...', '[': '.###./.#.../.#.../.#.../.#.../.#.../.###.',
	']': '.###./...#./...#./...#./...#./...#./.###.', '&': '.##../#..#./#.#../.#.../#.#.#/#..#./.##.#', '@': '.###./#...#/#.###/#.#.#/#.###/#..../.###.',
	'$': '..#../.####/#.#../.###./..#.#/####./..#..', '^': '..#../.#.#./#...#/...../...../...../.....', '|': '..#../..#../..#../..#../..#../..#../..#..',
	'`': '.#.../..#../...../...../...../...../.....', '{': '...#./..#../..#../.#.../..#../..#../...#.', '}': '.#.../..#../..#../...#./..#../..#../.#...',
	'\u00b0': '.##../#..#./#..#./.##../...../...../.....', '\u00b5': '...../...../#...#/#...#/#...#/#..##/###.#/#..../#....', '\u03bc': '...../...../#...#/#...#/#...#/#..##/###.#/#..../#....',
	'\u2126': '.###./#...#/#...#/#...#/.#.#./.#.#./##.##', '\u03a9': '.###./#...#/#...#/#...#/.#.#./.#.#./##.##', '\u00b7': '...../...../...../..#../...../...../.....',
	'\u2212': '...../...../...../#####/...../...../.....', '\u2013': '...../...../...../#####/...../...../.....', '\u00d7': '...../#...#/.#.#./..#../.#.#./#...#/.....'
};

/** The dots of a letter; one the type does not have is a middle dot. */
function glyph(letter: string): readonly string[] {
	return (GLYPHS[letter] ?? GLYPHS['\u00b7']).split('/');
}

/**
 * A flat picture of red, green, and blue, painted with what covers each
 * point: a line is covered as far as it reaches into a point, so that its
 * edges are smooth, and a filled shape by sixteen samples of each point.
 */
class SchematicRaster {

	private readonly rgb: Float32Array;

	constructor(readonly width: number, readonly height: number) {
		this.rgb = new Float32Array(width * height * 3);
		for (let index = 0; index < width * height; index++) {
			this.rgb.set(PAPER, index * 3);
		}
	}

	private blend(x: number, y: number, color: Color, cover: number): void {
		if (cover <= 0 || x < 0 || y < 0 || x >= this.width || y >= this.height) {
			return;
		}
		const at = (y * this.width + x) * 3;
		const share = Math.min(1, cover);
		this.rgb[at] += (color[0] - this.rgb[at]) * share;
		this.rgb[at + 1] += (color[1] - this.rgb[at + 1]) * share;
		this.rgb[at + 2] += (color[2] - this.rgb[at + 2]) * share;
	}

	/** A line through points, `width` points wide, with round ends. */
	line(points: readonly BaseHalfBoardVec2[], width: number, color: Color): void {
		if (points.length === 1) {
			this.disc(points[0], width / 2, color);
			return;
		}
		// Each point is covered once, by the nearest piece, so that pieces that meet do not darken where they meet.
		const half = width / 2;
		let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
		for (const [x, y] of points) {
			x1 = Math.min(x1, x); y1 = Math.min(y1, y); x2 = Math.max(x2, x); y2 = Math.max(y2, y);
		}
		const left = Math.max(0, Math.floor(x1 - half - 1)), right = Math.min(this.width - 1, Math.ceil(x2 + half + 1));
		const top = Math.max(0, Math.floor(y1 - half - 1)), bottom = Math.min(this.height - 1, Math.ceil(y2 + half + 1));
		for (let y = top; y <= bottom; y++) {
			for (let x = left; x <= right; x++) {
				const px = x + 0.5, py = y + 0.5;
				let nearest = Infinity;
				for (let index = 1; index < points.length; index++) {
					nearest = Math.min(nearest, distanceToSegment(px, py, points[index - 1], points[index]));
				}
				this.blend(x, y, color, half + 0.5 - nearest);
			}
		}
	}

	disc(center: BaseHalfBoardVec2, radius: number, color: Color): void {
		const left = Math.max(0, Math.floor(center[0] - radius - 1)), right = Math.min(this.width - 1, Math.ceil(center[0] + radius + 1));
		const top = Math.max(0, Math.floor(center[1] - radius - 1)), bottom = Math.min(this.height - 1, Math.ceil(center[1] + radius + 1));
		for (let y = top; y <= bottom; y++) {
			for (let x = left; x <= right; x++) {
				this.blend(x, y, color, radius + 0.5 - Math.hypot(x + 0.5 - center[0], y + 0.5 - center[1]));
			}
		}
	}

	/** A ring, or a piece of one from one angle to another, counter to the clock as the picture is seen. */
	ring(center: BaseHalfBoardVec2, radius: number, width: number, color: Color, from = 0, to = 360): void {
		const half = width / 2;
		const left = Math.max(0, Math.floor(center[0] - radius - half - 1)), right = Math.min(this.width - 1, Math.ceil(center[0] + radius + half + 1));
		const top = Math.max(0, Math.floor(center[1] - radius - half - 1)), bottom = Math.min(this.height - 1, Math.ceil(center[1] + radius + half + 1));
		const whole = to - from >= 360;
		const start = ((from % 360) + 360) % 360;
		const span = to - from;
		const end = (angle: number): BaseHalfBoardVec2 => [center[0] + radius * Math.cos(angle * Math.PI / 180), center[1] - radius * Math.sin(angle * Math.PI / 180)];
		for (let y = top; y <= bottom; y++) {
			for (let x = left; x <= right; x++) {
				const dx = x + 0.5 - center[0], dy = y + 0.5 - center[1];
				let distance = Math.abs(Math.hypot(dx, dy) - radius);
				if (!whole) {
					const angle = ((Math.atan2(-dy, dx) * 180 / Math.PI) % 360 + 360) % 360;
					const into = ((angle - start) % 360 + 360) % 360;
					if (into > span) {
						// Outside the piece: as far as its nearer end.
						const [a, b] = [end(from), end(to)];
						distance = Math.min(Math.hypot(x + 0.5 - a[0], y + 0.5 - a[1]), Math.hypot(x + 0.5 - b[0], y + 0.5 - b[1]));
					}
				}
				this.blend(x, y, color, half + 0.5 - distance);
			}
		}
	}

	/** A filled polygon, by sixteen samples of each point. */
	polygon(points: readonly BaseHalfBoardVec2[], color: Color): void {
		let y1 = Infinity, y2 = -Infinity, x1 = Infinity, x2 = -Infinity;
		for (const [x, y] of points) {
			x1 = Math.min(x1, x); y1 = Math.min(y1, y); x2 = Math.max(x2, x); y2 = Math.max(y2, y);
		}
		const top = Math.max(0, Math.floor(y1)), bottom = Math.min(this.height - 1, Math.ceil(y2));
		const left = Math.max(0, Math.floor(x1)), right = Math.min(this.width - 1, Math.ceil(x2));
		// A polygon wholly beside the picture, as one outside the box of a region, covers nothing of it (D195).
		if (right < left || bottom < top) {
			return;
		}
		const SAMPLES = 4;
		for (let y = top; y <= bottom; y++) {
			const covers = new Float32Array(right - left + 1);
			for (let sub = 0; sub < SAMPLES; sub++) {
				const py = y + (sub + 0.5) / SAMPLES;
				const crossings: number[] = [];
				for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
					const [xi, yi] = points[i], [xj, yj] = points[j];
					if ((yi > py) !== (yj > py)) {
						crossings.push((xj - xi) * (py - yi) / (yj - yi) + xi);
					}
				}
				crossings.sort((a, b) => a - b);
				for (let k = 0; k + 1 < crossings.length; k += 2) {
					for (let x = left; x <= right; x++) {
						const overlap = Math.max(0, Math.min(x + 1, crossings[k + 1]) - Math.max(x, crossings[k]));
						covers[x - left] += overlap / SAMPLES;
					}
				}
			}
			covers.forEach((cover, index) => this.blend(left + index, y, color, cover));
		}
	}

	/** A rectangle along the picture's sides, each point covered by its share of it. */
	rect(x: number, y: number, w: number, h: number, color: Color): void {
		for (let row = Math.max(0, Math.floor(y)); row < Math.min(this.height, Math.ceil(y + h)); row++) {
			const coverY = Math.min(row + 1, y + h) - Math.max(row, y);
			for (let column = Math.max(0, Math.floor(x)); column < Math.min(this.width, Math.ceil(x + w)); column++) {
				const coverX = Math.min(column + 1, x + w) - Math.max(column, x);
				this.blend(column, row, color, coverX * coverY);
			}
		}
	}

	pixels(): Uint8ClampedArray {
		const pixels = new Uint8ClampedArray(this.width * this.height * 4);
		for (let index = 0; index < this.width * this.height; index++) {
			pixels[index * 4] = Math.round(this.rgb[index * 3]);
			pixels[index * 4 + 1] = Math.round(this.rgb[index * 3 + 1]);
			pixels[index * 4 + 2] = Math.round(this.rgb[index * 3 + 2]);
			pixels[index * 4 + 3] = 255;
		}
		return pixels;
	}
}

function distanceToSegment(px: number, py: number, a: BaseHalfBoardVec2, b: BaseHalfBoardVec2): number {
	const dx = b[0] - a[0], dy = b[1] - a[1];
	const length = dx * dx + dy * dy;
	const along = length > 0 ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / length)) : 0;
	return Math.hypot(px - a[0] - along * dx, py - a[1] - along * dy);
}

/** The size of a picture of a schematic, or of a box of it, as the command takes it: the sheet at a step of 24 points, and smaller where a side would be larger than 4096. */
export function baseHalfBoardSchematicPictureSize(schematic: IBaseHalfBoardSchematic, region?: BaseHalfBoardSchematicBox): BaseHalfBoardVec2 {
	const [w, h] = region ? [region[2] - region[0], region[3] - region[1]] : schematic.size;
	const step = Math.min(BASEHALF_SCHEMATIC_PICTURE_STEP, BASEHALF_SCHEMATIC_PICTURE_MOST / Math.max(w, h, 1e-9));
	return [Math.max(64, Math.round(w * step)), Math.max(64, Math.round(h * step))];
}

/** How a picture frames the sheet: the box it shows, fitted into its size and centred. */
function frameOf(schematic: IBaseHalfBoardSchematic, width: number, height: number, region?: BaseHalfBoardSchematicBox): { readonly scale: number; readonly dx: number; readonly dy: number } {
	const box = region ?? [0, 0, schematic.size[0], schematic.size[1]];
	const scale = Math.min(width / (box[2] - box[0]), height / (box[3] - box[1]));
	return { scale, dx: (width - (box[2] - box[0]) * scale) / 2 - box[0] * scale, dy: (height - (box[3] - box[1]) * scale) / 2 - box[1] * scale };
}

/** Every shape of the schematic as it is drawn at rest, each with whether it is of a flag. */
function shapesOf(schematic: IBaseHalfBoardSchematic): { readonly shapes: readonly BaseHalfBoardSchematicShape[]; readonly flag: boolean; readonly wire: boolean }[] {
	const list: { shapes: readonly BaseHalfBoardSchematicShape[]; flag: boolean; wire: boolean }[] = [];
	for (const symbol of schematic.symbols) {
		list.push({ shapes: [...symbol.shapes, ...(symbol.contact ? symbol.contact.closedAtRest ? symbol.contact.closed : symbol.contact.open : [])], flag: false, wire: false });
		for (const pin of symbol.pins) {
			if (pin.open) {
				// The cross of a pin left without a connection.
				const [x, y] = pin.at;
				list.push({ shapes: [{ kind: 'line', points: [[x - 0.3, y - 0.3], [x + 0.3, y + 0.3]] }, { kind: 'line', points: [[x - 0.3, y + 0.3], [x + 0.3, y - 0.3]] }], flag: false, wire: false });
			}
		}
	}
	for (const wire of schematic.wires) {
		list.push({ shapes: [{ kind: 'line', points: wire.points }], flag: false, wire: true });
	}
	for (const junction of schematic.junctions) {
		list.push({ shapes: [{ kind: 'circle', at: junction.at, radius: JUNCTION, fill: true }], flag: false, wire: true });
	}
	for (const label of schematic.labels) {
		list.push({ shapes: label.shapes, flag: false, wire: false });
	}
	for (const flag of schematic.flags) {
		list.push({ shapes: flag.shapes, flag: true, wire: false });
	}
	return list;
}

/** The schematic as a picture of `width` by `height` points: white, its lines and texts black, its flags grey (docs/specs/schematic.md, "The picture for agents"). */
export function drawBaseHalfBoardSchematicPicture(schematic: IBaseHalfBoardSchematic, options: { readonly width: number; readonly height: number; readonly region?: BaseHalfBoardSchematicBox }): { readonly width: number; readonly height: number; readonly pixels: Uint8ClampedArray } {
	const { width, height } = options;
	const raster = new SchematicRaster(width, height);
	const { scale, dx, dy } = frameOf(schematic, width, height, options.region);
	const at = (point: BaseHalfBoardVec2): BaseHalfBoardVec2 => [point[0] * scale + dx, point[1] * scale + dy];
	const lineWidth = Math.max(1, LINE_WIDTH * scale);
	const wireWidth = Math.max(1.2, WIRE_WIDTH * scale);
	for (const { shapes, flag, wire } of shapesOf(schematic)) {
		const color = flag ? FLAG : INK;
		for (const shape of shapes) {
			switch (shape.kind) {
				case 'line':
					raster.line(shape.points.map(at), wire ? wireWidth : lineWidth, color);
					break;
				case 'polygon':
					if (shape.fill) {
						raster.polygon(shape.points.map(at), color);
					} else {
						raster.line([...shape.points, shape.points[0]].map(at), lineWidth, color);
					}
					break;
				case 'circle':
					if (shape.fill) {
						raster.disc(at(shape.at), shape.radius * scale, color);
					} else {
						raster.ring(at(shape.at), shape.radius * scale, lineWidth, color);
					}
					break;
				case 'arc':
					raster.ring(at(shape.at), shape.radius * scale, lineWidth, color, shape.from, shape.to);
					break;
				case 'text':
					drawText(raster, shape, at, scale, color);
					break;
			}
		}
	}
	return { width, height, pixels: raster.pixels() };
}

/** A text in the type of dots, its baseline where the shape says. */
function drawText(raster: SchematicRaster, shape: Extract<BaseHalfBoardSchematicShape, { kind: 'text' }>, at: (point: BaseHalfBoardVec2) => BaseHalfBoardVec2, scale: number, color: Color): void {
	const type = BASEHALF_SCHEMATIC_TEXT[shape.size];
	const dot = type.dot * scale;
	const letters = [...shape.text];
	const width = (letters.length * 6 - 1) * dot;
	const [x, baseline] = at(shape.at);
	const left = shape.align === 'left' ? x : shape.align === 'center' ? x - width / 2 : x - width;
	const top = baseline - 7 * dot;
	letters.forEach((letter, index) => {
		glyph(letter).forEach((row, line) => {
			for (let column = 0; column < row.length; column++) {
				if (row[column] === '#') {
					raster.rect(left + (index * 6 + column) * dot, top + line * dot, dot, dot, color);
				}
			}
		});
	});
}

/** A colour of the picture as the SVG writes it. */
function hex(color: Color): string {
	return `#${color.map(part => part.toString(16).padStart(2, '0')).join('')}`;
}

/** A number as the SVG writes it: to a hundredth, without a needless zero. */
function n(value: number): string {
	const rounded = Math.round(value * 100) / 100;
	return String(rounded === 0 ? 0 : rounded);
}

function escape(text: string): string {
	return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** The schematic as SVG: the same lines, circles, and paths as the picture, and its texts as text in a font of one width. */
export function writeBaseHalfBoardSchematicSvg(schematic: IBaseHalfBoardSchematic, options: { readonly width: number; readonly height: number; readonly region?: BaseHalfBoardSchematicBox }): string {
	const { width, height } = options;
	const { scale, dx, dy } = frameOf(schematic, width, height, options.region);
	const x = (value: number) => n(value * scale + dx), y = (value: number) => n(value * scale + dy);
	const out: string[] = [
		`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
		`<rect width="${width}" height="${height}" fill="${hex(PAPER)}"/>`,
		`<g fill="none" stroke-linecap="round" stroke-linejoin="round" font-family="DejaVu Sans Mono, Menlo, Consolas, monospace">`
	];
	const lineWidth = n(Math.max(1, LINE_WIDTH * scale)), wireWidth = n(Math.max(1.2, WIRE_WIDTH * scale));
	for (const { shapes, flag, wire } of shapesOf(schematic)) {
		const color = hex(flag ? FLAG : INK);
		const width = wire ? wireWidth : lineWidth;
		for (const shape of shapes) {
			switch (shape.kind) {
				case 'line':
					out.push(`<polyline points="${shape.points.map(point => `${x(point[0])},${y(point[1])}`).join(' ')}" stroke="${color}" stroke-width="${width}"/>`);
					break;
				case 'polygon':
					out.push(`<polygon points="${shape.points.map(point => `${x(point[0])},${y(point[1])}`).join(' ')}" ${shape.fill ? `fill="${color}"` : `stroke="${color}" stroke-width="${width}"`}/>`);
					break;
				case 'circle':
					out.push(`<circle cx="${x(shape.at[0])}" cy="${y(shape.at[1])}" r="${n(shape.radius * scale)}" ${shape.fill ? `fill="${color}"` : `stroke="${color}" stroke-width="${width}"`}/>`);
					break;
				case 'arc': {
					const point = (angle: number) => [shape.at[0] + shape.radius * Math.cos(angle * Math.PI / 180), shape.at[1] - shape.radius * Math.sin(angle * Math.PI / 180)];
					const [a, b] = [point(shape.from), point(shape.to)];
					const large = shape.to - shape.from > 180 ? 1 : 0;
					// Counter to the clock as the sheet is seen is the sweep of 0 in the SVG's own directions.
					out.push(`<path d="M ${x(a[0])} ${y(a[1])} A ${n(shape.radius * scale)} ${n(shape.radius * scale)} 0 ${large} 0 ${x(b[0])} ${y(b[1])}" stroke="${color}" stroke-width="${width}"/>`);
					break;
				}
				case 'text': {
					const type = BASEHALF_SCHEMATIC_TEXT[shape.size];
					// A font of one width has its capitals about 0.7 of its size high.
					const size = n(type.height * scale / 0.7);
					const anchor = shape.align === 'left' ? 'start' : shape.align === 'center' ? 'middle' : 'end';
					out.push(`<text x="${x(shape.at[0])}" y="${y(shape.at[1])}" font-size="${size}" text-anchor="${anchor}" fill="${color}" stroke="none">${escape(shape.text)}</text>`);
					break;
				}
			}
		}
	}
	out.push('</g>', '</svg>');
	return `${out.join('\n')}\n`;
}
