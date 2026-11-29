/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * A reader of Gerber and drill files written for the tests, apart from the
 * library that writes them: it says what is not well-formed in a file, and
 * where the file's copper lies, so that a test can hold the factory's files
 * against what the check saw (docs/specs/boards.md, acceptance criterion 5),
 * and the lines of a printed file and the openings of a mask file as shapes,
 * so that a test can hold the one against the other (criterion 26).
 */

export interface IGerberReading {
	/** What is not well-formed, in words; nothing for a file that is. */
	readonly problems: readonly string[];
	/** The box around everything the file draws, each aperture with its size. */
	readonly box: { readonly min: readonly [number, number]; readonly max: readonly [number, number] } | undefined;
	readonly flashes: number;
	readonly draws: number;
	readonly regions: number;
	/** Each region in the order of the file, with the polarity it was drawn in and its contours, each the points it goes through. */
	readonly areas: readonly { readonly clear: boolean; readonly contours: readonly (readonly (readonly [number, number])[])[] }[];
	/** Each line drawn outside a region with a round aperture: its two ends, and the aperture's diameter, which is the line's width. */
	readonly lines: readonly { readonly from: readonly [number, number]; readonly to: readonly [number, number]; readonly width: number }[];
	/**
	 * What each flash leaves, where it leaves it, as the board engine's shapes
	 * are written: the corners of a polygon, the ends of a line piece, or a
	 * point, grown by a radius. A flash of an aperture whose shape this reader
	 * does not know is a problem of the file.
	 */
	readonly shapes: readonly { readonly points: readonly (readonly [number, number])[]; readonly radius: number }[];
}

/** The shape an aperture leaves when it is flashed at the origin and not turned, as `IGerberReading.shapes` gives it; nothing for one this reader does not know. */
function flashShape(aperture: IAperture): { readonly points: readonly (readonly [number, number])[]; readonly radius: number } | undefined {
	const v = aperture.values;
	const pill = (width: number, height: number) => width >= height
		? { points: [[-(width - height) / 2, 0], [(width - height) / 2, 0]] as const, radius: height / 2 }
		: { points: [[0, -(height - width) / 2], [0, (height - width) / 2]] as const, radius: width / 2 };
	switch (aperture.template) {
		case 'C': return { points: [[0, 0]], radius: v[0] / 2 };
		case 'R': return { points: [[-v[0] / 2, -v[1] / 2], [v[0] / 2, -v[1] / 2], [v[0] / 2, v[1] / 2], [-v[0] / 2, v[1] / 2]], radius: 0 };
		case 'O': return pill(v[0], v[1]);
		// The width, the height, the diameter of the round ends, and how far each end's middle is from the middle.
		case 'HORZPILL': return { points: [[-v[3], 0], [v[3], 0]], radius: v[2] / 2 };
		case 'VERTPILL': return { points: [[0, -v[3]], [0, v[3]]], radius: v[2] / 2 };
		// A diameter, and where one end's middle is from the middle; the other end is opposite.
		case 'ROTATEDPILL': return { points: [[-v[1], -v[2]], [v[1], v[2]]], radius: v[0] / 2 };
		// A radius, and the four middles of its corners' arcs.
		case 'ROUNDRECT': return { points: [[v[1], v[2]], [v[3], v[4]], [v[5], v[6]], [v[7], v[8]]], radius: v[0] };
		default: return undefined;
	}
}

/**
 * Whether the regions of a file cover a point: each region darkens what lies
 * within its contours, or clears it when it is drawn in clear polarity, in
 * the order of the file, as a reader of Gerber files makes the image.
 */
export function isCoveredByGerberRegions(reading: IGerberReading, point: readonly [number, number]): boolean {
	let covered = false;
	for (const area of reading.areas) {
		let inside = false;
		for (const contour of area.contours) {
			for (let i = 0, j = contour.length - 1; i < contour.length; j = i++) {
				const [xi, yi] = contour[i], [xj, yj] = contour[j];
				if ((yi > point[1]) !== (yj > point[1]) && point[0] < (xj - xi) * (point[1] - yi) / (yj - yi) + xi) {
					inside = !inside;
				}
			}
		}
		if (inside) {
			covered = !area.clear;
		}
	}
	return covered;
}

interface IAperture {
	readonly template: string;
	readonly values: readonly number[];
}

/** Half the width and half the height of what an aperture leaves when it is flashed. */
function halfSize(aperture: IAperture, problems: string[]): readonly [number, number] {
	const v = aperture.values;
	switch (aperture.template) {
		case 'C': return [v[0] / 2, v[0] / 2];
		case 'R':
		case 'O':
		case 'HORZPILL':
		case 'VERTPILL': return [v[0] / 2, v[1] / 2];
		// A diameter, and how far each of the two ends is from the middle.
		case 'ROTATEDPILL': return [Math.abs(v[1]) + v[0] / 2, Math.abs(v[2]) + v[0] / 2];
		// A radius, and the four middles of its corners' arcs.
		case 'ROUNDRECT': return [Math.max(Math.abs(v[1]), Math.abs(v[3]), Math.abs(v[5]), Math.abs(v[7])) + v[0], Math.max(Math.abs(v[2]), Math.abs(v[4]), Math.abs(v[6]), Math.abs(v[8])) + v[0]];
		default:
			problems.push(`the size of an aperture of the kind ${aperture.template} is not known to this reader`);
			return [0, 0];
	}
}

export function readGerber(text: string): IGerberReading {
	const problems: string[] = [];
	if (!/M02\*\s*$/.test(text)) {
		problems.push('the file does not end with M02*');
	}
	if (/CreationDate|\d{4}-\d{2}-\d{2}T\d{2}:/.test(text)) {
		problems.push('the file tells the time it was written at');
	}
	// The file as its commands: those between percent signs, and those that end with a star.
	const commands: { readonly extended: boolean; readonly body: string }[] = [];
	let index = 0;
	while (index < text.length) {
		const char = text[index];
		if (char === '%') {
			const end = text.indexOf('%', index + 1);
			if (end < 0) {
				problems.push('a command between percent signs does not end');
				break;
			}
			commands.push({ extended: true, body: text.slice(index + 1, end) });
			index = end + 1;
		} else if (char === '\n' || char === '\r' || char === ' ') {
			index++;
		} else {
			const end = text.indexOf('*', index);
			if (end < 0) {
				problems.push(`a command does not end with a star: ${text.slice(index, index + 30)}`);
				break;
			}
			commands.push({ extended: false, body: text.slice(index, end) });
			index = end + 1;
		}
	}
	const apertures = new Map<number, IAperture>();
	const macros = new Set<string>();
	let decimals: number | undefined;
	let unit: string | undefined;
	let current: IAperture | undefined;
	let x = 0, y = 0;
	let inRegion = false;
	let clear = false;
	// How far a flash is turned, counter to the clock, in degrees.
	let rotation = 0;
	const areas: { clear: boolean; contours: [number, number][][] }[] = [];
	const lines: { from: readonly [number, number]; to: readonly [number, number]; width: number }[] = [];
	const shapes: { points: readonly (readonly [number, number])[]; radius: number }[] = [];
	let flashes = 0, draws = 0, regions = 0;
	let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
	const grow = (px: number, py: number, half: readonly [number, number]) => {
		minX = Math.min(minX, px - half[0]); maxX = Math.max(maxX, px + half[0]);
		minY = Math.min(minY, py - half[1]); maxY = Math.max(maxY, py + half[1]);
	};
	for (const command of commands) {
		const body = command.body.trim();
		let match: RegExpExecArray | null;
		if (command.extended) {
			if (!body.endsWith('*')) {
				problems.push(`a command between percent signs does not end with a star: ${body.slice(0, 30)}`);
			}
			if ((match = /^FSLAX(\d)(\d)Y(\d)(\d)\*$/.exec(body))) {
				decimals = Number(match[2]);
			} else if ((match = /^MO(MM|IN)\*$/.exec(body))) {
				unit = match[1];
			} else if ((match = /^ADD(\d+)([A-Za-z_][\w.]*)(?:,([^*]*))?\*$/.exec(body))) {
				const number = Number(match[1]);
				if (number < 10) {
					problems.push(`an aperture has a number below 10: D${number}`);
				}
				if (apertures.has(number)) {
					problems.push(`an aperture is defined twice: D${number}`);
				}
				if (!['C', 'R', 'O', 'P'].includes(match[2]) && !macros.has(match[2])) {
					problems.push(`the aperture D${number} uses a macro that is not defined: ${match[2]}`);
				}
				const values = (match[3] ?? '').split('X').map(Number);
				if (values.some(value => Number.isNaN(value))) {
					problems.push(`the sizes of the aperture D${number} are not numbers`);
				}
				apertures.set(number, { template: match[2], values });
			} else if ((match = /^AM([A-Za-z_][\w.]*)\*/.exec(body))) {
				macros.add(match[1]);
			} else if ((match = /^LP([DC])\*$/.exec(body))) {
				clear = match[1] === 'C';
			} else if ((match = /^LR(-?[\d.]+)\*$/.exec(body))) {
				rotation = Number(match[1]);
			} else if (!/^T[FAOD].*\*$/.test(body)) {
				problems.push(`a command between percent signs is not known: ${body.slice(0, 40)}`);
			}
			continue;
		}
		if (body.startsWith('G04') || ['G01', 'G02', 'G03', 'G74', 'G75', 'M02'].includes(body)) {
			continue;
		}
		if (body === 'G36') {
			inRegion = true;
			regions++;
			areas.push({ clear, contours: [] });
			continue;
		}
		if (body === 'G37') {
			inRegion = false;
			continue;
		}
		if ((match = /^D(\d+)$/.exec(body))) {
			current = apertures.get(Number(match[1]));
			if (!current) {
				problems.push(`an aperture is chosen that is not defined: D${match[1]}`);
			}
			continue;
		}
		if ((match = /^(?:G0[123])?(?:X(-?\d+))?(?:Y(-?\d+))?(?:I(-?\d+))?(?:J(-?\d+))?D0([123])$/.exec(body))) {
			if (decimals === undefined || unit === undefined) {
				problems.push('a place is given before the format and the unit');
				continue;
			}
			const nextX = match[1] !== undefined ? Number(match[1]) / 10 ** decimals : x;
			const nextY = match[2] !== undefined ? Number(match[2]) / 10 ** decimals : y;
			if (match[5] === '1') {
				if (!inRegion && !current) {
					problems.push('a line is drawn with no aperture chosen');
				}
				const half = inRegion || !current ? [0, 0] as const : halfSize(current, problems);
				grow(x, y, half);
				grow(nextX, nextY, half);
				draws++;
				if (inRegion) {
					const contours = areas[areas.length - 1].contours;
					if (contours.length === 0) {
						contours.push([[x, y]]);
					}
					contours[contours.length - 1].push([nextX, nextY]);
				} else if (current?.template === 'C') {
					lines.push({ from: [x, y], to: [nextX, nextY], width: current.values[0] });
				}
			} else if (match[5] === '2' && inRegion) {
				areas[areas.length - 1].contours.push([[nextX, nextY]]);
			} else if (match[5] === '3') {
				if (!current) {
					problems.push('an aperture is flashed with none chosen');
				} else {
					grow(nextX, nextY, halfSize(current, problems));
					const shape = flashShape(current);
					if (shape) {
						const cos = Math.cos(rotation * Math.PI / 180), sin = Math.sin(rotation * Math.PI / 180);
						shapes.push({ points: shape.points.map(([px, py]) => [nextX + px * cos - py * sin, nextY + px * sin + py * cos] as const), radius: shape.radius });
					}
				}
				flashes++;
			}
			x = nextX;
			y = nextY;
			continue;
		}
		problems.push(`a command is not known: ${body.slice(0, 40)}`);
	}
	if (decimals === undefined) {
		problems.push('the file gives no format of its numbers');
	}
	if (unit !== 'MM') {
		problems.push('the file is not in millimetres');
	}
	if (inRegion) {
		problems.push('a region is not closed');
	}
	return { problems: [...new Set(problems)], box: Number.isFinite(minX) ? { min: [minX, minY], max: [maxX, maxY] } : undefined, flashes, draws, regions, areas, lines, shapes };
}

export interface IDrillReading {
	readonly problems: readonly string[];
	/** Each tool: the diameter it drills, the places it drills at, and how many of them are the start of a slot. */
	readonly tools: readonly { readonly diameter: number; readonly holes: readonly (readonly [number, number])[]; readonly slots: number }[];
}

export function readDrill(text: string): IDrillReading {
	const problems: string[] = [];
	if (!text.startsWith('M48')) {
		problems.push('the file does not start with M48');
	}
	if (!/M30\s*$/.test(text)) {
		problems.push('the file does not end with M30');
	}
	if (!/^METRIC/m.test(text)) {
		problems.push('the file is not in millimetres');
	}
	if (/CreationDate|\d{4}-\d{2}-\d{2}T\d{2}:/.test(text)) {
		problems.push('the file tells the time it was written at');
	}
	const tools = new Map<string, { diameter: number; holes: (readonly [number, number])[]; slots: number }>();
	let header = true;
	let current: { diameter: number; holes: (readonly [number, number])[]; slots: number } | undefined;
	for (const line of text.split(/\r?\n/)) {
		let match: RegExpExecArray | null;
		if (line === '' || line.startsWith(';')) {
			continue;
		}
		if (line === '%') {
			header = false;
		} else if (header && (match = /^T(\d+)C([\d.]+)$/.exec(line))) {
			tools.set(match[1], { diameter: Number(match[2]), holes: [], slots: 0 });
		} else if (!header && (match = /^T(\d+)$/.exec(line))) {
			current = tools.get(match[1]);
			if (!current) {
				problems.push(`a tool is chosen that is not defined: T${match[1]}`);
			}
		} else if (!header && (match = /^X(-?[\d.]+)Y(-?[\d.]+)$/.exec(line))) {
			if (!current) {
				problems.push('a hole is drilled with no tool chosen');
			} else {
				current.holes.push([Number(match[1]), Number(match[2])]);
			}
		} else if (!header && /^G85X(-?[\d.]+)Y(-?[\d.]+)$/.test(line)) {
			if (current) {
				current.slots++;
			}
		} else if (!['M48', 'FMAT,2', 'METRIC', 'G90', 'G05', 'M30'].includes(line)) {
			problems.push(`a line is not known: ${line.slice(0, 30)}`);
		}
	}
	return { problems: [...new Set(problems)], tools: [...tools.values()] };
}
