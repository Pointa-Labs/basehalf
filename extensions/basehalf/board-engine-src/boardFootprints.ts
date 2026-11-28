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
import { roundBaseHalfBoardNumber } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardGeometry.js';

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
	/** Where the sizes are from, as the command says it. */
	readonly source: string;
}

const IPC_AND_MAKERS = 'IPC-7351 at density level B, and the makers\' drawings that agree with it';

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
	{ first: /^msop10$/, pieces: ['w3.35mm', 'pl1.45mm', 'pw0.3mm'], source: 'the drawings of the package by two makers that agree' }
];

/** The families of which BaseHalf gives some plain name sizes of its own. */
const STANDARD_FAMILIES: ReadonlySet<string> = new Set(['soic', 'ms012', 'ms013', 'tssop', 'msop']);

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

/**
 * The numbers of an `msop` put right. The library counts the right row from
 * the top, so that pin 5 of eight lies beside pin 1; every drawing of the
 * package counts counter to the clock, with pin 5 beside pin 4.
 */
function renumberMsop(pads: readonly IBaseHalfBoardFootprintPad[]): IBaseHalfBoardFootprintPad[] {
	const numbered = pads.filter(pad => /^\d+$/.test(pad.pin));
	const count = numbered.length;
	const renumbered = numbered.map(pad => {
		const number = Number(pad.pin);
		return number > count / 2 && number <= count ? { ...pad, pin: String(count + count / 2 + 1 - number) } : pad;
	});
	// The pads stay in the order of their numbers; a pad that has none, as the one under the package, comes after them.
	return [...renumbered.sort((a, b) => Number(a.pin) - Number(b.pin)), ...pads.filter(pad => !/^\d+$/.test(pad.pin))];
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
	const standard = STANDARD.find(one => one.first.test(pieces[0].toLowerCase()));
	// A size the file gives takes the place of the one BaseHalf gives the plain name.
	const sizeOf = (piece: string) => /^[a-z]+/i.exec(piece)?.[0].toLowerCase();
	const readOf = (ofFile: readonly string[]) => {
		const given = new Set(ofFile.slice(1).map(sizeOf));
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
	// Every piece of the file changes the footprint.
	const whole = keptOf(name, made.elements);
	for (let index = 1; index < pieces.length; index++) {
		const without = ask(readOf([...pieces.slice(0, index), ...pieces.slice(index + 1)]));
		if (without && keptOf(name, without.elements) === whole) {
			return `The piece "${pieces[index]}" of the footprint "${name}" changes nothing: the library of footprints does not read it, or it says what the footprint has without it. Leave it out.`;
		}
	}
	const footprint = footprintOfElements(name, made.elements);
	if (typeof footprint === 'string') {
		return footprint;
	}
	let sizes: Record<string, number | string | boolean> | undefined;
	return {
		footprint: parameters['fn'] === 'msop' ? { ...footprint, pads: renumberMsop(footprint.pads) } : footprint,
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
