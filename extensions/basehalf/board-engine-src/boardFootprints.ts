/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// Footprints by name (Boards, "The board file"): the library `@tscircuit/footprinter`
// reads a name with its sizes in it, such as `0603` or `soic8`, and gives the
// footprint as a list of elements; this module turns them into the pads,
// holes, and lines BaseHalf keeps. It also holds what BaseHalf adds in the
// library's own grammar (Boards, "Footprints by name"): the sizes of the
// plain names that the library's do not fit the standard part with, and the
// two tests of a name that is read whole.

import { fp, getFootprintNames, getFootprintSizes } from '@tscircuit/footprinter';
import type { IBaseHalfBoardFootprintFamily, IBaseHalfBoardFootprintList, IBaseHalfBoardNamedFootprint } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardEngine.js';
import type { BaseHalfBoardVec2, IBaseHalfBoardFootprint, IBaseHalfBoardFootprintPad } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardFormat.js';
import { BASEHALF_BOARD_TOLERANCE, type IBaseHalfBoardShape, baseHalfBoardBoxesNear, baseHalfBoardRoundedRect, baseHalfBoardShapeBox, baseHalfBoardShapeGap, roundBaseHalfBoardNumber } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardGeometry.js';

/** One element of a footprint as the library gives it. */
type LibraryElement = Readonly<Record<string, unknown>>;

/**
 * The footprints of the library that are made for the board's edge: sockets
 * whose mouth hangs over it. The library says of no footprint that it hangs
 * over the edge; of these three the place the library gives the part reaches
 * beyond its pads on the side of the plug, by 1.95, 1.775, and 9.08 mm.
 */
const OVER_EDGE = /^(usba|usbcmidmount|usbmicro)(?![a-z])/i;

/** Something of a footprint that a board of this version does not hold. */
class NotHeld extends Error { }

function number(element: LibraryElement, key: string): number {
	const value = element[key];
	if (typeof value !== 'number' || !Number.isFinite(value)) {
		throw new NotHeld(`one of its ${String(element['type'])} elements has no "${key}"`);
	}
	return roundBaseHalfBoardNumber(value);
}

function optional(element: LibraryElement, key: string): number {
	return typeof element[key] === 'number' ? number(element, key) : 0;
}

function point(value: unknown, owner: LibraryElement): BaseHalfBoardVec2 {
	if (typeof value !== 'object' || value === null) {
		throw new NotHeld(`one of its ${String(owner['type'])} elements has a point that is none`);
	}
	return [number(value as LibraryElement, 'x'), number(value as LibraryElement, 'y')];
}

function points(value: unknown, owner: LibraryElement): BaseHalfBoardVec2[] {
	if (!Array.isArray(value)) {
		throw new NotHeld(`one of its ${String(owner['type'])} elements has no points`);
	}
	return value.map(one => point(one, owner));
}

/** The number of the pin a pad is soldered to: the first of the names the library gives the pad. */
function pin(element: LibraryElement): string {
	const hints = element['port_hints'];
	if (!Array.isArray(hints) || typeof hints[0] !== 'string' || hints[0].length === 0) {
		throw new NotHeld('one of its pads has no number');
	}
	return hints[0];
}

function surfacePad(element: LibraryElement): IBaseHalfBoardFootprintPad {
	const shape = element['shape'];
	switch (shape) {
		case 'rect':
		case 'rotated_rect': {
			const size: BaseHalfBoardVec2 = [number(element, 'width'), number(element, 'height')];
			const round = Math.min(optional(element, 'corner_radius') || optional(element, 'rect_border_radius'), size[0] / 2, size[1] / 2);
			return { pin: pin(element), at: [number(element, 'x'), number(element, 'y')], size, round, rotate: optional(element, 'ccw_rotation'), drill: undefined, corners: undefined };
		}
		case 'circle': {
			const radius = number(element, 'radius');
			return { pin: pin(element), at: [number(element, 'x'), number(element, 'y')], size: [radius * 2, radius * 2], round: radius, rotate: 0, drill: undefined, corners: undefined };
		}
		case 'pill':
		case 'rotated_pill': {
			const size: BaseHalfBoardVec2 = [number(element, 'width'), number(element, 'height')];
			return { pin: pin(element), at: [number(element, 'x'), number(element, 'y')], size, round: Math.min(size[0], size[1]) / 2, rotate: optional(element, 'ccw_rotation'), drill: undefined, corners: undefined };
		}
		case 'polygon': {
			const corners = points(element['points'], element);
			if (corners.length < 3) {
				throw new NotHeld('one of its pads is an outline of fewer than 3 points');
			}
			const minX = Math.min(...corners.map(corner => corner[0])), maxX = Math.max(...corners.map(corner => corner[0]));
			const minY = Math.min(...corners.map(corner => corner[1])), maxY = Math.max(...corners.map(corner => corner[1]));
			const at: BaseHalfBoardVec2 = [roundBaseHalfBoardNumber((minX + maxX) / 2), roundBaseHalfBoardNumber((minY + maxY) / 2)];
			return {
				pin: pin(element), at, size: [roundBaseHalfBoardNumber(maxX - minX), roundBaseHalfBoardNumber(maxY - minY)], round: 0, rotate: 0, drill: undefined,
				corners: corners.map(corner => [roundBaseHalfBoardNumber(corner[0] - at[0]), roundBaseHalfBoardNumber(corner[1] - at[1])] as const)
			};
		}
		default:
			throw new NotHeld(`one of its pads has the shape "${String(shape)}"`);
	}
}

function drilledPad(element: LibraryElement): IBaseHalfBoardFootprintPad {
	const shape = element['shape'];
	const at: BaseHalfBoardVec2 = [number(element, 'x'), number(element, 'y')];
	if (optional(element, 'hole_offset_x') !== 0 || optional(element, 'hole_offset_y') !== 0) {
		throw new NotHeld('one of its pads has its hole away from its middle');
	}
	switch (shape) {
		case 'circle': {
			const outer = number(element, 'outer_diameter'), hole = number(element, 'hole_diameter');
			return { pin: pin(element), at, size: [outer, outer], round: outer / 2, rotate: 0, drill: [hole, hole], corners: undefined };
		}
		case 'pill': {
			const size: BaseHalfBoardVec2 = [number(element, 'outer_width'), number(element, 'outer_height')];
			return { pin: pin(element), at, size, round: Math.min(size[0], size[1]) / 2, rotate: optional(element, 'ccw_rotation'), drill: [number(element, 'hole_width'), number(element, 'hole_height')], corners: undefined };
		}
		case 'circular_hole_with_rect_pad':
		case 'pill_hole_with_rect_pad': {
			const size: BaseHalfBoardVec2 = [number(element, 'rect_pad_width'), number(element, 'rect_pad_height')];
			const drill: BaseHalfBoardVec2 = shape === 'circular_hole_with_rect_pad'
				? [number(element, 'hole_diameter'), number(element, 'hole_diameter')]
				: [number(element, 'hole_width'), number(element, 'hole_height')];
			return { pin: pin(element), at, size, round: Math.min(optional(element, 'rect_border_radius'), size[0] / 2, size[1] / 2), rotate: optional(element, 'rect_ccw_rotation'), drill, corners: undefined };
		}
		default:
			throw new NotHeld(`one of its pads with a hole has the shape "${String(shape)}"`);
	}
}

/** The outline of the place a part takes, from what the library says of it, or nothing where it says nothing. */
function bodyOf(elements: readonly LibraryElement[]): BaseHalfBoardVec2[] | undefined {
	const outlines: BaseHalfBoardVec2[][] = [];
	for (const element of elements) {
		if (element['type'] === 'pcb_courtyard_rect') {
			const [x, y] = point(element['center'], element);
			const halfX = number(element, 'width') / 2, halfY = number(element, 'height') / 2;
			outlines.push([[x - halfX, y - halfY], [x + halfX, y - halfY], [x + halfX, y + halfY], [x - halfX, y + halfY]]);
		} else if (element['type'] === 'pcb_courtyard_outline') {
			outlines.push(points(element['outline'], element));
		} else if (element['type'] === 'pcb_courtyard_circle') {
			const [x, y] = point(element['center'], element);
			const radius = number(element, 'radius');
			outlines.push(Array.from({ length: 32 }, (_, index) => [x + radius * Math.cos(index * Math.PI / 16), y + radius * Math.sin(index * Math.PI / 16)] as const));
		}
	}
	if (outlines.length === 0) {
		return undefined;
	}
	if (outlines.length === 1) {
		// The library gives a corner of some outlines several times over.
		const corners = outlines[0].map(corner => [roundBaseHalfBoardNumber(corner[0]), roundBaseHalfBoardNumber(corner[1])] as const);
		const different = corners.filter((corner, index) => {
			const before = corners[(index + corners.length - 1) % corners.length];
			return corner[0] !== before[0] || corner[1] !== before[1];
		});
		if (different.length >= 3) {
			return different;
		}
	}
	// Several outlines are taken as the box around them all.
	const all = outlines.flat();
	const minX = Math.min(...all.map(corner => corner[0])), maxX = Math.max(...all.map(corner => corner[0]));
	const minY = Math.min(...all.map(corner => corner[1])), maxY = Math.max(...all.map(corner => corner[1]));
	return [[minX, minY], [maxX, minY], [maxX, maxY], [minX, maxY]].map(corner => [roundBaseHalfBoardNumber(corner[0]), roundBaseHalfBoardNumber(corner[1])] as const);
}

/**
 * The sizes BaseHalf gives a plain name (Boards, "The plain names and the
 * standard parts"), as pieces of the library's grammar that are put after
 * the name's first piece. Each was held against published land patterns on
 * 2026-11-29; the specification has the table and its sources.
 */
interface IStandard {
	/** The first piece of a name that gets the sizes, in lower case. */
	readonly first: RegExp;
	readonly pieces: readonly string[];
	/**
	 * The sizes of the file that take the place of one of BaseHalf's, beside
	 * that size itself: in the families with pads on four sides, `w` or `h`
	 * given alone sets both, so either takes the place of BaseHalf's `w`.
	 */
	readonly sameSize?: Readonly<Record<string, string>>;
	/** Where the sizes are from, as the command says it. */
	readonly source: string;
	/** Whether the sizes are only of the plain count: a name with a count of its own (`to220_5`) keeps the library's. */
	readonly plainCount?: boolean;
}

const IPC_AND_MAKERS = 'IPC-7351 at density level B, and the makers\' drawings that agree with it';
/** The packages with pads on four sides (Boards, "The plain names and the standard parts", D175). */
const IPC_WORKED_OUT = 'IPC-7351 at density level B, worked out from the JEDEC outline MS-026 of the package, as KiCad\'s own footprint of the outline has it';
const QUAD: Readonly<Record<string, string>> = { h: 'w' };

const STANDARD: readonly IStandard[] = [
	// 1.55 by 0.6 on rows 5.4 apart: in `soic`, `w` is the distance between the outer ends of the two rows.
	{ first: /^soic(8|14|16)?$/, pieces: ['w6.95mm', 'pl1.55mm', 'pw0.6mm'], source: IPC_AND_MAKERS },
	// The same pattern: in `ms012` and `ms013`, `w` is the distance between the inner ends of the rows.
	{ first: /^ms012$/, pieces: ['w3.85mm', 'pl1.55mm'], source: IPC_AND_MAKERS },
	// 1.9 by 0.6 on rows 9.4 apart.
	{ first: /^ms013$/, pieces: ['pl1.9mm'], source: IPC_AND_MAKERS },
	// 1.5 by 0.45 on rows 5.8 apart, at a pitch of 0.65.
	{ first: /^tssop(8|14|16|20)?$/, pieces: ['p0.65mm', 'w4.3mm', 'pl1.5mm', 'pw0.45mm'], source: 'the drawings of the package by Texas Instruments, with which a second maker\'s agree for 14 and 16 pins' },
	// 1.45 by 0.3 on rows 4.4 apart: in `msop` the middles of the rows are `w + pl - 0.4` apart.
	{ first: /^msop10$/, pieces: ['w3.35mm', 'pl1.45mm', 'pw0.3mm'], source: 'the drawings of the package by two makers that agree' },
	// The packages with pads on four sides: pads 1.475 long, 0.55 wide at a pitch of 0.8 and 0.3 at 0.5, on opposite
	// rows `w + pl - 0.2` apart, for bodies of 7, 10, 14, and 20 mm. In these families the inner ends of the left and
	// the right row are `w - 0.2` apart, those of the upper and the lower `h - 0.2`, and either alone sets both.
	{ first: /^tqfp(32|48)$/, pieces: ['w7.05mm'], sameSize: QUAD, source: IPC_WORKED_OUT },
	{ first: /^tqfp44$/, pieces: ['w10.05mm', 'p0.8mm', 'pw0.55mm'], sameSize: QUAD, source: IPC_WORKED_OUT },
	{ first: /^tqfp100$/, pieces: ['w14.05mm'], sameSize: QUAD, source: IPC_WORKED_OUT },
	{ first: /^tqfp144$/, pieces: ['w20.05mm', 'pl1.475mm', 'pw0.3mm'], sameSize: QUAD, source: IPC_WORKED_OUT },
	{ first: /^lqfp32$/, pieces: ['w7.05mm', 'p0.8mm', 'pl1.475mm', 'pw0.55mm'], sameSize: QUAD, source: IPC_WORKED_OUT },
	{ first: /^lqfp44$/, pieces: ['w10.05mm', 'p0.8mm', 'pl1.475mm', 'pw0.55mm'], sameSize: QUAD, source: IPC_WORKED_OUT },
	{ first: /^lqfp48$/, pieces: ['w7.05mm', 'pl1.475mm'], sameSize: QUAD, source: IPC_WORKED_OUT },
	{ first: /^lqfp100$/, pieces: ['w14.05mm', 'pl1.475mm'], sameSize: QUAD, source: IPC_WORKED_OUT },
	// The family alone, which the library reads as 64 pins with pads 0.25 mm square: the pads of `tqfp64`.
	{ first: /^tqfp$/, pieces: ['p0.5mm', 'pl1.475mm', 'pw0.3mm'], sameSize: QUAD, source: 'the pads of tqfp64, the count the library takes for the family alone' },
	// Leads 2.54 apart, as JEDEC's TO-220AB has them, in holes of 1.1 (D191). The library sets the pitch from the width of
	// the body it prints, 0.4 of it over the gaps between the pins, and reads `p` without using it: 12.7 gives 2.54.
	{ first: /^to220$/, pieces: ['w12.7mm', 'id1.1mm'], plainCount: true, source: 'JEDEC TO-220AB, its leads 2.54 mm apart, in holes of 1.1 mm as the common footprint of the outline has them after Vishay\'s drawing 66542' },
	// The SSOP of JEDEC MO-150, its body 5.3 mm wide, at 0.65 (D191): pads 1.9 by 0.4 on rows 7.0 apart, the middles of
	// the two rows being `w + 0.2` apart in this family.
	{ first: /^ssop(14|16|20|24|28)$/, pieces: ['p0.65mm', 'w6.8mm', 'pl1.9mm', 'pw0.4mm'], source: 'JEDEC MO-150, the SSOP of a body 5.3 mm wide at a pitch of 0.65 mm, as the common footprints of its variations have it' }
];

/** The families of which BaseHalf gives some plain name sizes of its own. */
const STANDARD_FAMILIES: ReadonlySet<string> = new Set(['soic', 'ms012', 'ms013', 'tssop', 'msop', 'tqfp', 'lqfp', 'to220', 'ssop']);

/** The pieces of a name, as the library takes it apart. */
function piecesOf(name: string): string[] {
	return name.trim().split(/_(?!metric)/);
}

/** What the library gives for a name, or nothing where it reads none. */
function ask(name: string): { readonly elements: readonly LibraryElement[]; readonly parameters: LibraryElement } | undefined {
	try {
		const made = fp.string(name);
		const elements = made.circuitJson() as unknown as readonly LibraryElement[];
		return { elements, parameters: made.params() as unknown as LibraryElement };
	} catch {
		return undefined;
	}
}

/** What the library says it read from a name: the sizes of the family, each a number, a text, or yes and no. */
function sizesOf(name: string): Record<string, number | string | boolean> {
	let read: LibraryElement;
	try {
		read = fp.string(name).json() as unknown as LibraryElement;
	} catch {
		return {};
	}
	const sizes: Record<string, number | string | boolean> = {};
	for (const [key, value] of Object.entries(read)) {
		if (key === 'fn' || key === 'string' || key === read['fn']) {
			continue;
		}
		if (typeof value === 'number' && Number.isFinite(value)) {
			sizes[key] = roundBaseHalfBoardNumber(value);
		} else if (typeof value === 'string') {
			// The library keeps the lengths of some families as it was given them: "2.275mm".
			const length = /^(-?\d+(?:\.\d+)?)mm$/.exec(value);
			sizes[key] = length ? roundBaseHalfBoardNumber(Number(length[1])) : value;
		} else if (typeof value === 'boolean') {
			sizes[key] = value;
		}
	}
	return sizes;
}

/** The pads in the order of their numbers, a pad whose number is no whole number after them. */
function inOrder(pads: readonly IBaseHalfBoardFootprintPad[]): IBaseHalfBoardFootprintPad[] {
	const whole = (pad: IBaseHalfBoardFootprintPad) => /^\d+$/.test(pad.pin);
	return [...pads.filter(whole).sort((a, b) => Number(a.pin) - Number(b.pin)), ...pads.filter(pad => !whole(pad))];
}

/**
 * The numbers of a package with two upright rows of pads put right: the
 * left row counted down from its top, and the right row from its bottom up,
 * counter to the clock, as every drawing of such a package counts. The
 * library counts the right row of `msop` and `son` from the top, so that
 * pin 5 of eight lies beside pin 1. A pad in neither row, as one under the
 * package, keeps its number.
 */
function renumberRound(pads: readonly IBaseHalfBoardFootprintPad[]): IBaseHalfBoardFootprintPad[] {
	const left = pads.filter(pad => pad.at[0] < -1e-6 && /^\d+$/.test(pad.pin)).sort((a, b) => b.at[1] - a.at[1]);
	const right = pads.filter(pad => pad.at[0] > 1e-6 && /^\d+$/.test(pad.pin)).sort((a, b) => a.at[1] - b.at[1]);
	const renumbered = new Map<IBaseHalfBoardFootprintPad, string>();
	left.forEach((pad, index) => renumbered.set(pad, String(index + 1)));
	right.forEach((pad, index) => renumbered.set(pad, String(left.length + index + 1)));
	return inOrder(pads.map(pad => renumbered.has(pad) ? { ...pad, pin: renumbered.get(pad)! } : pad));
}

/**
 * The numbers of a header whose pins lie in two lines, put as a real header
 * of two rows is numbered (Boards, "How the pads are numbered", D175):
 * across, pin 2 beside pin 1. Two rows along `x`, as the library lays
 * `rows2`, are KiCad's header turned a quarter turn counter to the clock:
 * pin 1 at the left of the lower row, pin 2 above it, and on to the right.
 * Two pins in each of more rows stand as KiCad draws a header: pin 1 at the
 * upper left, pin 2 to its right, and on down. Each pad keeps its place;
 * the numbers are by the place, and pin 1 has the shape of the library's
 * pin 1, its square pad, and every other pin that of the others. Anything
 * else is as the library made it.
 */
function renumberHeader(pads: readonly IBaseHalfBoardFootprintPad[], rows: number): IBaseHalfBoardFootprintPad[] {
	const levels = (values: readonly number[]) => [...new Set(values.map(value => roundBaseHalfBoardNumber(value)))].sort((a, b) => a - b);
	const xs = levels(pads.map(pad => pad.at[0])), ys = levels(pads.map(pad => pad.at[1]));
	let numberOf: (pad: IBaseHalfBoardFootprintPad) => number;
	if (rows === 2 && ys.length === 2) {
		numberOf = pad => 2 * xs.indexOf(roundBaseHalfBoardNumber(pad.at[0])) + (roundBaseHalfBoardNumber(pad.at[1]) === ys[0] ? 1 : 2);
	} else if (rows > 2 && xs.length === 2) {
		numberOf = pad => 2 * (ys.length - 1 - ys.indexOf(roundBaseHalfBoardNumber(pad.at[1]))) + (roundBaseHalfBoardNumber(pad.at[0]) === xs[0] ? 1 : 2);
	} else {
		return [...pads];
	}
	const first = pads.find(pad => pad.pin === '1'), other = pads.find(pad => pad.pin !== '1') ?? first;
	const shapeOf = (pad: IBaseHalfBoardFootprintPad | undefined) => pad && { size: pad.size, round: pad.round, rotate: pad.rotate, drill: pad.drill, corners: pad.corners };
	return inOrder(pads.map(pad => {
		const number = numberOf(pad);
		return { ...pad, ...shapeOf(number === 1 ? first : other), pin: String(number) };
	}));
}

function footprintOfElements(name: string, elements: readonly LibraryElement[]): IBaseHalfBoardFootprint | string {
	try {
		const pads: IBaseHalfBoardFootprintPad[] = [];
		const holes: { at: BaseHalfBoardVec2; diameter: number }[] = [];
		const lines: { points: BaseHalfBoardVec2[]; width: number }[] = [];
		for (const element of elements) {
			switch (element['type']) {
				case 'pcb_smtpad':
					pads.push(surfacePad(element));
					break;
				case 'pcb_plated_hole':
					pads.push(drilledPad(element));
					break;
				case 'pcb_hole':
					if (element['hole_shape'] !== 'circle') {
						throw new NotHeld(`one of its holes has the shape "${String(element['hole_shape'])}"`);
					}
					holes.push({ at: [number(element, 'x'), number(element, 'y')], diameter: number(element, 'hole_diameter') });
					break;
				case 'pcb_silkscreen_path':
					lines.push({ points: points(element['route'], element), width: optional(element, 'stroke_width') || 0.1 });
					break;
				case 'pcb_silkscreen_text':
				case 'pcb_fabrication_note_text':
				case 'pcb_fabrication_note_path':
				case 'pcb_courtyard_rect':
				case 'pcb_courtyard_outline':
				case 'pcb_courtyard_circle':
					break;
				case 'pcb_cutout':
					throw new NotHeld('it cuts a piece out of the board');
				default:
					throw new NotHeld(`it has an element of the kind "${String(element['type'])}"`);
			}
		}
		if (pads.length === 0) {
			throw new NotHeld('it has no pad');
		}
		return { pads, holes, lines, body: bodyOf(elements), overEdge: OVER_EDGE.test(name) };
	} catch (error) {
		if (error instanceof NotHeld) {
			return `The footprint "${name}" cannot be used on a board of this version: ${error.message}.`;
		}
		throw error;
	}
}

/**
 * What BaseHalf keeps of what the library gives for a name, as one text:
 * the pads, the holes, the lines, and the body. Two names that differ only
 * in what is left out, as the text the library would print beside a pin,
 * give the same.
 */
function keptOf(name: string, elements: readonly LibraryElement[]): string {
	return JSON.stringify(footprintOfElements(name, elements));
}

/**
 * The footprint of a name with what the library made of the name, or a
 * sentence that says why there is none. A name is read whole: a first piece
 * the library reads short, and a piece after `_` whose taking away changes
 * nothing of what the library gives, are answered with a sentence. Text,
 * notes for the factory's drawing, and the name the library would print
 * beside the part are left out of the footprint: the board file names the
 * part.
 */
export function namedFootprint(name: string): IBaseHalfBoardNamedFootprint | string {
	const pieces = piecesOf(name);
	// A name with a count of its own after its first piece keeps the library's sizes where BaseHalf's are of the plain count.
	const counted = pieces.slice(1).some(piece => /^\d+$/.test(piece));
	const standard = STANDARD.find(one => one.first.test(pieces[0].toLowerCase()) && !(one.plainCount && counted));
	// A size the file gives takes the place of the one BaseHalf gives the plain name, and of one it sets with it.
	const sizeOf = (piece: string) => /^[a-z]+/i.exec(piece)?.[0].toLowerCase();
	const readOf = (ofFile: readonly string[]) => {
		const given = new Set(ofFile.slice(1).flatMap(piece => {
			const size = sizeOf(piece);
			const same = size !== undefined ? standard?.sameSize?.[size] : undefined;
			return same !== undefined ? [size, same] : [size];
		}));
		return (standard ? [ofFile[0], ...standard.pieces.filter(piece => !given.has(sizeOf(piece))), ...ofFile.slice(1)] : ofFile).join('_');
	};
	const read = readOf(pieces);
	const made = ask(read);
	if (!made) {
		return `The library of footprints reads no footprint named "${name}".`;
	}
	// The first piece is read to its end: the library takes the number it starts with and passes over what follows.
	const { parameters } = made;
	if (typeof parameters['num_pins'] === 'number' && typeof parameters['fn'] === 'string') {
		const first = String(parameters['string'] ?? read).split('_')[0].toLowerCase();
		const understood = `${parameters['fn']}${parameters['num_pins']}`;
		if (first !== understood) {
			return `The library of footprints reads "${pieces[0]}" as "${understood}" and passes over the rest.`;
		}
	}
	// Every piece of the file changes the footprint, beside the name's other pieces.
	const whole = keptOf(name, made.elements);
	for (let index = 1; index < pieces.length; index++) {
		const without = ask(readOf([...pieces.slice(0, index), ...pieces.slice(index + 1)]));
		if (!without || keptOf(name, without.elements) !== whole) {
			continue;
		}
		const piece = pieces[index];
		const others = pieces.slice(1).filter((_, other) => other !== index - 1);
		if (others.length === 0) {
			return `The piece "${piece}" of the footprint "${name}" changes nothing: the library of footprints does not read it, or it says what the footprint has without it. Leave it out.`;
		}
		// Whether the piece changes the plain name alone tells a piece that another sets the size of from one that is not read.
		const plain = ask(readOf([pieces[0]])), alone = ask(readOf([pieces[0], piece]));
		const listed = others.map(other => `"${other}"`).join(', ');
		return plain && alone && keptOf(name, alone.elements) !== keptOf(name, plain.elements)
			? `The piece "${piece}" of the footprint "${name}" changes nothing beside its other ${others.length === 1 ? 'piece' : 'pieces'}, ${listed}: alone it changes the footprint, so another piece sets the same size. Leave one of them out.`
			: `The piece "${piece}" of the footprint "${name}" changes nothing, beside its other ${others.length === 1 ? 'piece' : 'pieces'}, ${listed}, or alone: the library of footprints does not read it, or it says what the footprint has without it. Leave it out.`;
	}
	const footprint = footprintOfElements(name, made.elements);
	if (typeof footprint === 'string') {
		return footprint;
	}
	// The numbers the library gives otherwise than real packages and connectors are numbered (Boards, "How the pads are numbered").
	const family = parameters['fn'];
	// The library keeps the count of rows as it was given in the name, a text.
	const rows = Number(parameters['rows'] ?? 1);
	const numbered = family === 'msop' || family === 'son' ? renumberRound(footprint.pads)
		: (family === 'pinrow' || family === 'headermodule') && rows >= 2 && parameters['pinnumbering'] === undefined ? renumberHeader(footprint.pads, rows)
			: footprint.pads;
	// Pads of two pins that meet are one piece of copper that no net can tell apart, which the check does not hold (D191).
	const meeting = meetingPads(numbered);
	if (meeting) {
		return `The footprint "${name}" cannot be used: its pads of the pins ${meeting[0]} and ${meeting[1]} meet, which joins the two pins in copper that no net can tell apart. Give the part's pads from its data sheet as { "pads": [...] }, or sizes that part them.`;
	}
	let sizes: Record<string, number | string | boolean> | undefined;
	return {
		footprint: numbered === footprint.pads ? footprint : { ...footprint, pads: numbered },
		read,
		// A name with a size of the file's own is no longer the pattern the source gives.
		standard: pieces.length === 1 ? standard?.source : undefined,
		// Worked out when it is asked for: a board that is read asks for the pads alone.
		get sizes() {
			if (!sizes) {
				const all = sizesOf(read);
				const count = all['num_pins'];
				sizes = { ...count === undefined ? {} : { 'num_pins': count }, ...changeablePieces(read, all) };
			}
			return sizes;
		}
	};
}

/**
 * The first two pins, in the order of the pads, of which a pad of the one
 * and a pad of the other overlap or touch, each pad held as the shape the
 * check holds it as; nothing where no two meet (Boards, "Leads on a pitch",
 * D191).
 */
function meetingPads(pads: readonly IBaseHalfBoardFootprintPad[]): readonly [string, string] | undefined {
	const shapes = pads.map((pad): IBaseHalfBoardShape => pad.corners
		? { points: pad.corners.map(corner => [pad.at[0] + corner[0], pad.at[1] + corner[1]] as const), radius: 0 }
		: baseHalfBoardRoundedRect(pad.at, pad.size, pad.round, pad.rotate));
	const boxes = shapes.map(shape => baseHalfBoardShapeBox(shape));
	for (let one = 0; one < pads.length; one++) {
		for (let other = one + 1; other < pads.length; other++) {
			if (pads[one].pin !== pads[other].pin && baseHalfBoardBoxesNear(boxes[one], boxes[other], BASEHALF_BOARD_TOLERANCE) && baseHalfBoardShapeGap(shapes[one], shapes[other]).gap <= BASEHALF_BOARD_TOLERANCE) {
				return [pads[one].pin, pads[other].pin];
			}
		}
	}
	return undefined;
}

/** The footprint of a name, or a sentence that says why there is none. */
export function footprintOfName(name: string): IBaseHalfBoardFootprint | string {
	const named = namedFootprint(name);
	return typeof named === 'string' ? named : named.footprint;
}

/** The counts a family is tried with, after its name alone, for a name of it that is read. */
const EXAMPLE_COUNTS = ['', '8', '4', '2', '3', '6', '16'];

/**
 * The pieces a name of a family may change, with the value a name has: as
 * far as the library says them of the name and a change of each changes the
 * footprint (Boards, "The command for agents", `footprint` and
 * `footprints`). What the library names and no name changes, as the kind
 * of a header's pins, is left out.
 */
function changeablePieces(read: string, sizes: Readonly<Record<string, number | string | boolean>>): Record<string, number | boolean> {
	const whole = ask(read);
	const pieces: Record<string, number | boolean> = {};
	if (!whole) {
		return pieces;
	}
	const text = keptOf(read, whole.elements);
	const changes = (piece: string) => {
		const changed = ask(`${read}_${piece}`);
		return changed !== undefined && keptOf(read, changed.elements) !== text;
	};
	for (const [key, value] of Object.entries(sizes)) {
		if (key === 'num_pins' || !/^[a-z]+$/i.test(key)) {
			continue;
		}
		if (typeof value === 'number') {
			// A length is tried one half larger, and a count one more.
			if (changes(`${key}${roundBaseHalfBoardNumber(value === 0 ? 1 : Math.abs(value) * 1.5)}mm`) || changes(`${key}${Math.round(value) + 1}`)) {
				pieces[key] = value;
			}
		} else if (value === false && changes(key)) {
			pieces[key] = value;
		}
	}
	return pieces;
}

/** What the library reads: the chips that are read by their number alone, and each family with a name of it that is read. */
export function footprintList(): IBaseHalfBoardFootprintList {
	const families: IBaseHalfBoardFootprintFamily[] = [];
	for (const family of [...getFootprintNames()].sort()) {
		let example: string | undefined;
		let named: IBaseHalfBoardNamedFootprint | undefined;
		for (const count of EXAMPLE_COUNTS) {
			const tried = namedFootprint(`${family}${count}`);
			if (typeof tried !== 'string') {
				example = `${family}${count}`;
				named = tried;
				break;
			}
		}
		// A family that is counted shows its count in its example: `soic8` for `soic`.
		const pins = named?.sizes['num_pins'];
		if (named && example === family && typeof pins === 'number') {
			const counted = namedFootprint(`${family}${pins}`);
			if (typeof counted !== 'string' && counted.footprint.pads.length === named.footprint.pads.length) {
				example = `${family}${pins}`;
				named = counted;
			}
		}
		families.push({
			family,
			example,
			pads: named?.footprint.pads.length,
			pieces: named ? Object.fromEntries(Object.entries(named.sizes).filter((entry): entry is [string, number | boolean] => entry[0] !== 'num_pins' && typeof entry[1] !== 'string')) : {},
			standard: STANDARD_FAMILIES.has(family)
		});
	}
	const chips = [...new Set(getFootprintSizes().map(size => size.imperial))].filter(size => typeof footprintOfName(size) !== 'string').sort();
	return { chips, families };
}
