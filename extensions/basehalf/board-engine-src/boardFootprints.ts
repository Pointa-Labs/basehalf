/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// Footprints by name (Boards, "The board file"): the library `@tscircuit/footprinter`
// reads a name with its sizes in it, such as `0603` or `soic8`, and gives the
// footprint as a list of elements; this module turns them into the pads,
// holes, and lines BaseHalf keeps.

import { fp } from '@tscircuit/footprinter';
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
 * The footprint of a name, or a sentence that says why there is none. Text,
 * notes for the factory's drawing, and the name the library would print
 * beside the part are left out: the board file names the part.
 */
export function footprintOfName(name: string): IBaseHalfBoardFootprint | string {
	let elements: readonly LibraryElement[];
	try {
		elements = fp.string(name).circuitJson() as unknown as readonly LibraryElement[];
	} catch {
		return `The library of footprints reads no footprint named "${name}".`;
	}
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
