/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { Node, parseTree } from '../../../base/common/json.js';
import { BaseHalfBoardSide, BaseHalfBoardVec2, IBaseHalfBoardFootprint, IBaseHalfBoardFootprintPad } from './basehalfBoardFormat.js';
import { roundBaseHalfBoardNumber } from './basehalfBoardGeometry.js';
import {
	baseHalfBoardSexpAtoms,
	baseHalfBoardSexpHead,
	baseHalfBoardSexpList,
	baseHalfBoardSexpLists,
	baseHalfBoardSexpNumber,
	BaseHalfBoardSexp,
	IBaseHalfBoardSexpAtom,
	IBaseHalfBoardSexpList,
	isBaseHalfBoardSexpList,
	readBaseHalfBoardSexp
} from './basehalfBoardSexp.js';

/**
 * Reads a KiCad footprint file (docs/specs/boards.md, "Footprints from KiCad
 * files"): its pads with copper, its holes without copper, the lines printed
 * on its part's side, and its courtyard, in BaseHalf's terms: about the
 * footprint's origin, as its part stands on the top, with `y` up. What a
 * board of this version cannot hold is refused with the line of the file;
 * what changes no copper and is not taken is said.
 */

/** The end of the name of a KiCad footprint file, in lower case. */
export const BASEHALF_BOARD_KICAD_FOOTPRINT_SUFFIX = '.kicad_mod';

/** Whether the `footprint` of a part, or a name given to the command, is the path of a KiCad footprint file. */
export function isBaseHalfBoardKicadFootprintName(name: string): boolean {
	return name.length > BASEHALF_BOARD_KICAD_FOOTPRINT_SUFFIX.length && name.toLowerCase().endsWith(BASEHALF_BOARD_KICAD_FOOTPRINT_SUFFIX);
}

/**
 * The footprint files the parts of a board file name, as the file writes
 * them, each once: a `footprint` that is such a path, or the `file` of a
 * footprint object. What is no board file names none; its reader says what
 * is wrong with it.
 */
export function baseHalfBoardFootprintFileNames(text: string): string[] {
	const root = parseTree(text, [], { allowTrailingComma: true, allowEmptyContent: false }) as Node | undefined;
	const parts = root?.type === 'object' ? propertyOf(root, 'parts') : undefined;
	const names: string[] = [];
	for (const part of parts?.type === 'array' ? parts.children ?? [] : []) {
		const footprint = part.type === 'object' ? propertyOf(part, 'footprint') : undefined;
		const name = footprint?.type === 'string' ? footprint.value : footprint?.type === 'object' ? propertyOf(footprint, 'file')?.value : undefined;
		if (typeof name === 'string' && isBaseHalfBoardKicadFootprintName(name) && !names.includes(name)) {
			names.push(name);
		}
	}
	return names;
}

function propertyOf(node: Node, name: string): Node | undefined {
	return node.children?.find(property => property.children?.[0]?.value === name)?.children?.[1];
}

/** A footprint file read. */
export interface IBaseHalfBoardKicadFootprint {
	readonly footprint: IBaseHalfBoardFootprint;
	/** The name the file gives the footprint. */
	readonly name: string;
	/** What the file has that is not taken: a sentence for each kind, with the lines of the file. */
	readonly left: readonly string[];
	/** The largest clearance the file gives of its own, for the footprint or a pad, with its line: a board holds it against its rules. */
	readonly clearance: { readonly value: number; readonly line: number } | undefined;
	/** Where the footprint's origin is, in KiCad's directions, for a footprint of a board file: `[0, 0]` for a footprint file. */
	readonly at: BaseHalfBoardVec2;
	/** The footprint's own angle in KiCad's file: 0 for a footprint file. */
	readonly angle: number;
	/** The side the file puts the footprint on: `B.Cu` is the bottom. */
	readonly side: BaseHalfBoardSide;
	/** The net each pad is in, by its place among `footprint.pads`, for a footprint of a board file. */
	readonly nets: readonly (string | undefined)[];
}

export type BaseHalfBoardKicadFootprintReading =
	| { readonly kicad: IBaseHalfBoardKicadFootprint; readonly problem?: undefined }
	| { readonly kicad?: undefined; readonly problem: string; readonly line: number };

/** Reads the text of a KiCad footprint file. */
export function readBaseHalfBoardKicadFootprint(text: string): BaseHalfBoardKicadFootprintReading {
	const read = readBaseHalfBoardSexp(text);
	if (!read.value) {
		return { problem: `it is not a KiCad footprint file: ${read.problem}`, line: read.line };
	}
	return readBaseHalfBoardKicadFootprintList(read.value);
}

/**
 * Reads one footprint as KiCad's S-expressions hold it: the list of a
 * footprint file, or a `footprint` of a board file, whose place, angle, and
 * side are then said too, and the net of each pad.
 */
export function readBaseHalfBoardKicadFootprintList(list: IBaseHalfBoardSexpList): BaseHalfBoardKicadFootprintReading {
	try {
		return { kicad: new FootprintReader(list).read() };
	} catch (error) {
		if (error instanceof Refusal) {
			return { problem: error.message, line: error.line };
		}
		throw error;
	}
}

/** What the file has that a board of this version does not hold. */
class Refusal extends Error {
	constructor(message: string, readonly line: number) {
		super(message);
	}
}

/** How far a line that stands for an arc or a curve may lie from it, in millimetres. */
const CURVE_TOLERANCE = 0.002;
/** The width of a printed line that the file gives no width. */
const LEAST_LINE_WIDTH = 0.1;
/** Two points nearer than this are one point, where lines of a courtyard meet. */
const SAME_POINT = 1e-4;
/** What a pad's number is, that a pin of a net can name. */
const PAD_NUMBER = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;

/** The tokens at the top of a footprint that change nothing of a board. */
const PASSED_OVER = new Set([
	'version', 'generator', 'generator_version', 'tedit', 'uuid', 'tstamp', 'locked', 'placed', 'at', 'layer', 'descr', 'tags',
	'path', 'sheetname', 'sheetfile', 'units', 'autoplace_cost90', 'autoplace_cost180', 'private_layers',
	'duplicate_pad_numbers_are_jumpers', 'jumper_pad_groups', 'zone_connect', 'thermal_width', 'thermal_gap', 'attr', 'table',
	'image', 'point', 'dimension', 'model', 'group', 'embedded_fonts', 'embedded_files', 'component_classes', 'variant', 'stackup'
]);
/** The tokens of a pad that change nothing of a board: a board of this part has no copper area for its zone settings. */
const PAD_PASSED_OVER = new Set([
	'uuid', 'tstamp', 'locked', 'pinfunction', 'pintype', 'die_length', 'die_delay', 'zone_connect', 'thermal_width',
	'thermal_bridge_width', 'thermal_bridge_angle', 'thermal_gap', 'teardrops', 'zone_layer_connections', 'property'
]);
/** The tokens of a pad that make a pad a board of this version does not hold, with what they are. */
const PAD_REFUSED: Readonly<Record<string, string>> = {
	padstack: 'a padstack, whose layers differ',
	backdrill: 'a hole that is drilled again from one side',
	tertiary_drill: 'a hole that is drilled again from one side',
	front_post_machining: 'a hole that is machined',
	back_post_machining: 'a hole that is machined'
};
const GRAPHICS = new Set(['fp_line', 'fp_rect', 'fp_poly', 'fp_circle', 'fp_arc', 'fp_curve']);
const TEXTS = new Set(['fp_text', 'fp_text_box', 'property', 'barcode']);

/** The layers of a pad, by the side of the board. */
interface IPadLayers {
	readonly copper: { front: boolean; back: boolean; inner: boolean };
	readonly mask: { front: boolean; back: boolean };
	readonly paste: { front: boolean; back: boolean };
}

function atomOf(item: BaseHalfBoardSexp | undefined): IBaseHalfBoardSexpAtom | undefined {
	return item && !isBaseHalfBoardSexpList(item) ? item : undefined;
}

/** KiCad's turn of a point (its `RotatePoint`): with `y` down, counter to the clock seen from the top. */
function kicadTurn(point: BaseHalfBoardVec2, degrees: number): BaseHalfBoardVec2 {
	if (degrees === 0) {
		return point;
	}
	const radians = degrees * Math.PI / 180;
	const cos = Math.cos(radians), sin = Math.sin(radians);
	return [point[0] * cos + point[1] * sin, point[1] * cos - point[0] * sin];
}

/** An angle from 0 up to, and not with, `turn`. */
function within(degrees: number, turn: number): number {
	const angle = roundBaseHalfBoardNumber(((degrees % turn) + turn) % turn);
	return angle === turn ? 0 : angle;
}

function lineList(lines: readonly number[]): string {
	const sorted = [...new Set(lines)].sort((a, b) => a - b);
	const shown = sorted.slice(0, 6).map(String);
	const more = sorted.length - shown.length;
	if (more > 0) {
		return `lines ${shown.join(', ')}, and ${more} more`;
	}
	if (shown.length === 1) {
		return `line ${shown[0]}`;
	}
	return `lines ${shown.slice(0, -1).join(', ')}${shown.length > 2 ? ',' : ''} and ${shown[shown.length - 1]}`;
}

class FootprintReader {

	private side: BaseHalfBoardSide = 'top';
	private angle = 0;
	private at: BaseHalfBoardVec2 = [0, 0];
	private readonly pads: IBaseHalfBoardFootprintPad[] = [];
	private readonly nets: (string | undefined)[] = [];
	private readonly holes: { at: BaseHalfBoardVec2; diameter: number }[] = [];
	private readonly lines: { points: BaseHalfBoardVec2[]; width: number }[] = [];
	/** The closed outlines and the open pieces drawn on the courtyard of the part's side. */
	private readonly courtyard: { closed: BaseHalfBoardVec2[][]; pieces: BaseHalfBoardVec2[][] } = { closed: [], pieces: [] };
	private readonly left = { paste: [] as number[], mask: [] as number[], otherSide: [] as number[], filled: [] as number[] };
	private clearance: { value: number; line: number } | undefined;

	constructor(private readonly root: IBaseHalfBoardSexpList) { }

	read(): IBaseHalfBoardKicadFootprint {
		const head = baseHalfBoardSexpHead(this.root);
		if (head !== 'footprint' && head !== 'module') {
			throw new Refusal(`it is no KiCad footprint: its list begins with ${head === undefined ? 'no token' : `"${head}"`}, and a footprint's with "footprint"`, this.root.line);
		}
		const name = atomOf(this.root.list[1]);
		if (!name) {
			throw new Refusal('the footprint has no name', this.root.line);
		}
		// The side and the angle come first: every item of the footprint is read from them.
		const layer = baseHalfBoardSexpList(this.root, 'layer');
		this.side = layer && baseHalfBoardSexpAtoms(layer)[0]?.atom === 'B.Cu' ? 'bottom' : 'top';
		const at = baseHalfBoardSexpList(this.root, 'at');
		if (at) {
			const [x, y, angle] = baseHalfBoardSexpAtoms(at).map(baseHalfBoardSexpNumber);
			this.at = [x ?? 0, y ?? 0];
			this.angle = angle ?? 0;
		}
		for (const item of this.root.list.slice(2)) {
			if (!isBaseHalfBoardSexpList(item)) {
				// A bare `locked` or `placed`.
				continue;
			}
			const token = baseHalfBoardSexpHead(item);
			if (token === undefined) {
				throw new Refusal('the footprint holds a list that begins with no token', item.line);
			}
			if (token === 'pad') {
				this.pad(item);
			} else if (GRAPHICS.has(token)) {
				this.graphic(item, token);
			} else if (TEXTS.has(token)) {
				this.text(item);
			} else if (token === 'zone') {
				throw new Refusal(baseHalfBoardSexpList(item, 'keepout') ? 'an area that keeps copper out, which the router of a board of this version does not keep to' : 'a zone of copper, which a board of this version does not have', item.line);
			} else if (token === 'net_tie_pad_groups') {
				throw new Refusal('a net tie, whose pads join two nets on purpose, where the check of a board holds every net apart', item.line);
			} else if (token === 'solder_mask_margin') {
				this.margin(item, this.left.mask);
			} else if (token === 'solder_paste_margin' || token === 'solder_paste_margin_ratio' || token === 'solder_paste_ratio') {
				this.margin(item, this.left.paste);
			} else if (token === 'clearance') {
				this.ownClearance(item);
			} else if (!PASSED_OVER.has(token)) {
				throw new Refusal(`the footprint holds "${token}", which this reader does not know`, item.line);
			}
		}
		if (this.pads.length === 0) {
			throw new Refusal('the footprint has no pad with copper', this.root.line);
		}
		return {
			footprint: { pads: this.pads, holes: this.holes, lines: this.lines, body: this.body(), overEdge: false, name: name.atom },
			name: name.atom,
			left: this.leftWords(),
			clearance: this.clearance,
			at: this.at,
			angle: this.angle,
			side: this.side,
			nets: this.nets
		};
	}

	// --- directions

	/** A point about the footprint's origin in KiCad's directions, where BaseHalf has it in the footprint as it stands on the top. */
	private frame(point: BaseHalfBoardVec2): BaseHalfBoardVec2 {
		// KiCad turns a part over by mirroring it in y: a point of a footprint on the bottom is the point of the top footprint, mirrored, and so needs no turning of y.
		return this.side === 'top'
			? [roundBaseHalfBoardNumber(point[0]), roundBaseHalfBoardNumber(-point[1])]
			: [roundBaseHalfBoardNumber(point[0]), roundBaseHalfBoardNumber(point[1])];
	}

	/** The angle of a pad in its footprint as it stands on the top, from the angle the file gives it on the board. */
	private padAngle(onBoard: number): number {
		return this.side === 'top' ? onBoard - this.angle : this.angle - onBoard;
	}

	// --- pads

	private pad(list: IBaseHalfBoardSexpList): void {
		const number = atomOf(list.list[1]), type = atomOf(list.list[2]), shape = atomOf(list.list[3]);
		if (!number || !type || !shape) {
			throw new Refusal('a pad has no number, kind, or shape', list.line);
		}
		const pin = number.atom;
		const what = pin === '' ? 'a pad without a number' : `the pad "${pin}"`;
		let at: BaseHalfBoardVec2 = [0, 0];
		let angle = 0;
		let size: BaseHalfBoardVec2 | undefined;
		let drill: { readonly oval: boolean; readonly size: BaseHalfBoardVec2 | undefined; readonly offset: BaseHalfBoardVec2 } | undefined;
		let layers: IPadLayers | undefined;
		let rratio = 0, chamferRatio = 0;
		let chamfer: string[] = [];
		let delta: BaseHalfBoardVec2 = [0, 0];
		let anchor: 'rect' | 'circle' = 'circle';
		let primitives: IBaseHalfBoardSexpList | undefined;
		let removeUnused = false, keepEnd = false;
		let net: string | undefined;
		const numbers = (item: IBaseHalfBoardSexpList, count: number, name: string): number[] => {
			const values = baseHalfBoardSexpAtoms(item).slice(0, count).map(baseHalfBoardSexpNumber);
			if (values.length < count || values.some(value => value === undefined)) {
				throw new Refusal(`${what} has a "${name}" that is not ${count} numbers`, item.line);
			}
			return values as number[];
		};
		for (const item of list.list.slice(4)) {
			if (!isBaseHalfBoardSexpList(item)) {
				// A bare `locked`.
				continue;
			}
			const token = baseHalfBoardSexpHead(item) ?? '';
			switch (token) {
				case 'at': {
					const [x, y] = numbers(item, 2, 'at');
					at = [x, y];
					angle = baseHalfBoardSexpNumber(baseHalfBoardSexpAtoms(item)[2]) ?? 0;
					break;
				}
				case 'size': {
					const [w, h] = numbers(item, 2, 'size');
					size = [w, h];
					break;
				}
				case 'drill': {
					const atoms = baseHalfBoardSexpAtoms(item);
					const oval = atoms[0]?.atom === 'oval';
					const values = atoms.filter(one => one.atom !== 'oval').map(baseHalfBoardSexpNumber).filter((value): value is number => value !== undefined);
					const offsetList = baseHalfBoardSexpList(item, 'offset');
					const offset = offsetList ? numbers(offsetList, 2, 'offset') : [0, 0];
					drill = { oval, size: values.length === 0 ? undefined : [values[0], oval && values.length > 1 ? values[1] : values[0]], offset: [offset[0], offset[1]] };
					break;
				}
				case 'layers':
					layers = this.padLayers(item);
					break;
				case 'roundrect_rratio':
					rratio = numbers(item, 1, token)[0];
					break;
				case 'chamfer_ratio':
					chamferRatio = numbers(item, 1, token)[0];
					break;
				case 'chamfer':
					chamfer = baseHalfBoardSexpAtoms(item).map(one => one.atom);
					break;
				case 'rect_delta': {
					const [dx, dy] = numbers(item, 2, token);
					delta = [dx, dy];
					break;
				}
				case 'options': {
					const anchorList = baseHalfBoardSexpList(item, 'anchor');
					if (anchorList) {
						anchor = baseHalfBoardSexpAtoms(anchorList)[0]?.atom === 'rect' ? 'rect' : 'circle';
					}
					break;
				}
				case 'primitives':
					primitives = item;
					break;
				case 'remove_unused_layers':
					// A bare token is yes, as KiCad 6 and 7 write it.
					removeUnused = baseHalfBoardSexpAtoms(item)[0]?.atom !== 'no';
					break;
				case 'keep_end_layers':
					keepEnd = baseHalfBoardSexpAtoms(item)[0]?.atom !== 'no';
					break;
				case 'net': {
					// KiCad 8 writes the number and the name, KiCad 10 the name alone.
					const named = baseHalfBoardSexpAtoms(item).filter(one => one.quoted);
					net = named.length > 0 && named[named.length - 1].atom !== '' ? named[named.length - 1].atom : undefined;
					break;
				}
				case 'clearance':
					this.ownClearance(item);
					break;
				case 'solder_mask_margin':
					this.margin(item, this.left.mask);
					break;
				case 'solder_paste_margin':
				case 'solder_paste_margin_ratio':
					this.margin(item, this.left.paste);
					break;
				case 'tenting':
					this.left.mask.push(item.line);
					break;
				default:
					if (PAD_REFUSED[token]) {
						throw new Refusal(`${what} is ${PAD_REFUSED[token]}`, item.line);
					}
					if (!PAD_PASSED_OVER.has(token)) {
						throw new Refusal(`${what} holds "${token}", which this reader does not know`, item.line);
					}
			}
		}
		if (!layers) {
			throw new Refusal(`${what} names no layers`, list.line);
		}
		const own = this.side === 'top' ? 'front' : 'back', other = this.side === 'top' ? 'back' : 'front';
		const copper = layers.copper;
		const kind = type.atom;
		if (kind === 'np_thru_hole') {
			this.holeWithoutCopper(list, what, at, size, drill, shape.atom, layers);
			return;
		}
		if (kind !== 'smd' && kind !== 'connect' && kind !== 'thru_hole') {
			throw new Refusal(`${what} is of the kind "${kind}", which this reader does not know`, list.line);
		}
		if (!copper.front && !copper.back && !copper.inner) {
			// A pad on the paste or the mask alone: an opening of the file's own.
			if (layers.paste.front || layers.paste.back) {
				this.left.paste.push(list.line);
			}
			if (layers.mask.front || layers.mask.back) {
				this.left.mask.push(list.line);
			}
			return;
		}
		if (pin !== '' && !PAD_NUMBER.test(pin)) {
			throw new Refusal(`the pad numbered "${pin}" has a number that a pin of a board file cannot name: letters, digits, "-", and "_"`, list.line);
		}
		if (!size || !(size[0] > 0) || !(size[1] > 0)) {
			throw new Refusal(`${what} has no size`, list.line);
		}
		const holed = kind === 'thru_hole';
		if (holed) {
			if (!copper.front || !copper.back) {
				throw new Refusal(`${what} has a hole and copper on ${copper.front || copper.back ? 'one side alone' : 'inner layers alone'}, and a pad with a hole here has copper on both sides`, list.line);
			}
			if (!drill?.size || !(drill.size[0] > 0) || !(drill.size[1] > 0)) {
				throw new Refusal(`${what} has a hole of no size`, list.line);
			}
			if (drill.offset[0] !== 0 || drill.offset[1] !== 0) {
				throw new Refusal(`${what} has its hole away from the middle of its copper`, list.line);
			}
			if (removeUnused && !keepEnd) {
				throw new Refusal(`${what} has its copper taken off the sides where nothing joins it ("remove_unused_layers" without "keep_end_layers"), and a pad with a hole here keeps its copper on both sides`, list.line);
			}
			if (!layers.mask.front || !layers.mask.back) {
				this.left.mask.push(list.line);
			}
			if (layers.paste.front || layers.paste.back) {
				this.left.paste.push(list.line);
			}
		} else {
			if (copper.inner) {
				throw new Refusal(`${what} has copper on inner layers, which a board of two layers has not`, list.line);
			}
			if (copper[own] && copper[other]) {
				throw new Refusal(`${what} has copper on both sides and no hole`, list.line);
			}
			if (!copper[own]) {
				throw new Refusal(`${what} has its copper on the other side of its part`, list.line);
			}
			if (!layers.mask[own] || layers.mask[other]) {
				this.left.mask.push(list.line);
			}
			if (!layers.paste[own] || layers.paste[other]) {
				this.left.paste.push(list.line);
			}
		}
		// The copper lies at the pad's place moved by the offset, turned with the pad; the hole of a pad with one lies at its place.
		const turn = angle - this.angle;
		const moved = kicadTurn(!holed && drill ? drill.offset : [0, 0], turn);
		const middle: BaseHalfBoardVec2 = [at[0] + moved[0], at[1] + moved[1]];
		const rotate = within(this.padAngle(angle), 360);
		const polygon = (corners: readonly BaseHalfBoardVec2[]): IBaseHalfBoardFootprintPad => this.polygonPad(pin, middle, corners.map(corner => {
			const turned = kicadTurn(corner, turn);
			return [middle[0] + turned[0], middle[1] + turned[1]] as const;
		}));
		const half: BaseHalfBoardVec2 = [size[0] / 2, size[1] / 2];
		let made: IBaseHalfBoardFootprintPad;
		switch (shape.atom) {
			case 'rect':
				made = this.roundedPad(pin, middle, size, 0, rotate);
				break;
			case 'circle':
				made = this.roundedPad(pin, middle, [size[0], size[0]], size[0] / 2, rotate);
				break;
			case 'oval':
				made = this.roundedPad(pin, middle, size, Math.min(size[0], size[1]) / 2, rotate);
				break;
			case 'roundrect': {
				const cut = chamfer.filter(corner => ['top_left', 'top_right', 'bottom_left', 'bottom_right'].includes(corner));
				if (cut.length > 0 && chamferRatio > 0) {
					if (rratio > 0) {
						throw new Refusal(`${what} has corners that are cut and corners that are rounded together`, list.line);
					}
					if (holed) {
						throw new Refusal(`${what} has a hole and cut corners, and a pad with a hole here is a rectangle, a circle, or an oval`, list.line);
					}
					// Each named corner is cut by the ratio times the shorter side; `top` is KiCad's -y.
					const c = Math.min(chamferRatio, 0.5) * Math.min(size[0], size[1]);
					const corners: BaseHalfBoardVec2[] = [];
					const corner = (name: string, x: number, y: number, first: BaseHalfBoardVec2, second: BaseHalfBoardVec2) => {
						if (cut.includes(name)) {
							corners.push(first, second);
						} else {
							corners.push([x, y]);
						}
					};
					const [w, h] = half;
					corner('top_left', -w, -h, [-w, -h + c], [-w + c, -h]);
					corner('top_right', w, -h, [w - c, -h], [w, -h + c]);
					corner('bottom_right', w, h, [w, h - c], [w - c, h]);
					corner('bottom_left', -w, h, [-w + c, h], [-w, h - c]);
					made = polygon(corners);
				} else {
					made = this.roundedPad(pin, middle, size, Math.min(Math.max(rratio, 0), 0.5) * Math.min(size[0], size[1]), rotate);
				}
				break;
			}
			case 'trapezoid': {
				if (holed) {
					throw new Refusal(`${what} has a hole and the shape of a trapezoid, and a pad with a hole here is a rectangle, a circle, or an oval`, list.line);
				}
				if (delta[0] === 0 && delta[1] === 0) {
					made = this.roundedPad(pin, middle, size, 0, rotate);
					break;
				}
				// KiCad's corners of a trapezoid, from its half sizes and half its delta.
				const [w, h] = half, dx = delta[0] / 2, dy = delta[1] / 2;
				made = polygon([[-w - dy, h + dx], [w + dy, h - dx], [w - dy, -h + dx], [-w + dy, -h - dx]]);
				break;
			}
			case 'custom': {
				if (holed) {
					throw new Refusal(`${what} has a hole and a shape of its own, and a pad with a hole here is a rectangle, a circle, or an oval`, list.line);
				}
				const outline = this.customOutline(what, size, anchor, primitives);
				made = outline ? polygon(outline) : this.roundedPad(pin, middle, anchor === 'circle' ? [size[0], size[0]] : size, anchor === 'circle' ? size[0] / 2 : 0, rotate);
				break;
			}
			default:
				throw new Refusal(`${what} has the shape "${shape.atom}", which this reader does not know`, list.line);
		}
		if (holed) {
			const hole: BaseHalfBoardVec2 = drill!.oval ? drill!.size! : [drill!.size![0], drill!.size![0]];
			const room = shape.atom === 'circle' ? [size[0], size[0]] : size;
			if (!(hole[0] < room[0] && hole[1] < room[1])) {
				throw new Refusal(`${what} has a hole no smaller than its copper`, list.line);
			}
			made = { ...made, drill: [roundBaseHalfBoardNumber(hole[0]), roundBaseHalfBoardNumber(hole[1])] };
		}
		this.pads.push(made);
		this.nets.push(net);
	}

	private roundedPad(pin: string, middle: BaseHalfBoardVec2, size: BaseHalfBoardVec2, round: number, rotate: number): IBaseHalfBoardFootprintPad {
		// A rectangle is the same after half a turn.
		return {
			pin, at: this.frame(middle), size: [roundBaseHalfBoardNumber(size[0]), roundBaseHalfBoardNumber(size[1])], round: roundBaseHalfBoardNumber(round),
			rotate: within(rotate, 180), drill: undefined, corners: undefined
		};
	}

	/** A pad that is a polygon: its corners about the footprint's origin, in KiCad's directions. */
	private polygonPad(pin: string, middle: BaseHalfBoardVec2, corners: readonly BaseHalfBoardVec2[]): IBaseHalfBoardFootprintPad {
		const at = this.frame(middle);
		const relative = corners.map(corner => {
			const placed = this.frame(corner);
			return [roundBaseHalfBoardNumber(placed[0] - at[0]), roundBaseHalfBoardNumber(placed[1] - at[1])] as const;
		});
		const xs = relative.map(corner => corner[0]), ys = relative.map(corner => corner[1]);
		return {
			pin, at, size: [roundBaseHalfBoardNumber(Math.max(...xs) - Math.min(...xs)), roundBaseHalfBoardNumber(Math.max(...ys) - Math.min(...ys))],
			round: 0, rotate: 0, drill: undefined, corners: relative
		};
	}

	/**
	 * The outline of a custom pad about its place, before it is turned:
	 * nothing for a pad that is its anchor alone. A pad of several shapes,
	 * or of one that is no filled polygon drawn without width, or whose
	 * shape does not hold its anchor, is refused.
	 */
	private customOutline(what: string, size: BaseHalfBoardVec2, anchor: 'rect' | 'circle', primitives: IBaseHalfBoardSexpList | undefined): BaseHalfBoardVec2[] | undefined {
		// The box of a pad's number and a template of its spokes are no copper.
		const shapes = (primitives?.list.slice(1) ?? []).filter((item): item is IBaseHalfBoardSexpList => isBaseHalfBoardSexpList(item) && baseHalfBoardSexpHead(item) !== 'gr_bbox' && baseHalfBoardSexpHead(item) !== 'gr_vector');
		if (shapes.length === 0) {
			return undefined;
		}
		if (shapes.length > 1) {
			throw new Refusal(`${what} is made of ${shapes.length} shapes, and a pad here is one rectangle, circle, oval, or polygon`, shapes[1].line);
		}
		const shape = shapes[0];
		const token = baseHalfBoardSexpHead(shape);
		if (token !== 'gr_poly' && token !== 'gr_rect') {
			throw new Refusal(`${what} is made of a "${token}", and a shape of a pad here is a filled polygon or rectangle`, shape.line);
		}
		const width = this.strokeWidth(shape);
		if (width > 0) {
			throw new Refusal(`${what} is a shape drawn with lines ${width} mm wide, and a pad here is a polygon without a width`, shape.line);
		}
		const fill = this.fill(shape, token === 'gr_poly');
		if (fill !== 'filled') {
			throw new Refusal(`${what} is ${fill === 'hatched' ? 'a hatched shape' : 'an outline that is not filled'}, and a pad here is filled`, shape.line);
		}
		let outline: BaseHalfBoardVec2[];
		if (token === 'gr_rect') {
			const [start, end] = [this.point(shape, 'start'), this.point(shape, 'end')];
			outline = [[start[0], start[1]], [end[0], start[1]], [end[0], end[1]], [start[0], end[1]]];
		} else {
			const pts = baseHalfBoardSexpList(shape, 'pts');
			if (!pts || baseHalfBoardSexpLists(pts, 'arc').length > 0) {
				throw new Refusal(`${what} is a polygon ${pts ? 'with an arc in its outline' : 'without points'}, and a pad here is a polygon of straight sides`, shape.line);
			}
			outline = baseHalfBoardSexpLists(pts, 'xy').map(xy => this.pointOf(xy));
		}
		outline = outline.filter((point, index) => {
			const next = outline[(index + 1) % outline.length];
			return Math.hypot(point[0] - next[0], point[1] - next[1]) > SAME_POINT;
		});
		if (outline.length < 3) {
			throw new Refusal(`${what} is a polygon of fewer than 3 corners`, shape.line);
		}
		// The anchor is copper too: the pad is one polygon when the polygon holds it.
		const holds = anchor === 'circle'
			? isInside([0, 0], outline) && outline.every((point, index) => distanceToPiece([0, 0], point, outline[(index + 1) % outline.length]) >= size[0] / 2 - SAME_POINT)
			: rectangleWithin(size[0] / 2, size[1] / 2, outline);
		if (!holds) {
			throw new Refusal(`${what} is a shape that does not hold its anchor, so that its copper is two pieces`, shape.line);
		}
		return outline;
	}

	private holeWithoutCopper(list: IBaseHalfBoardSexpList, what: string, at: BaseHalfBoardVec2, size: BaseHalfBoardVec2 | undefined, drill: { readonly oval: boolean; readonly size: BaseHalfBoardVec2 | undefined; readonly offset: BaseHalfBoardVec2 } | undefined, shape: string, layers: IPadLayers): void {
		if (!drill?.size || !(drill.size[0] > 0)) {
			throw new Refusal(`${what} is a hole without copper and of no size`, list.line);
		}
		const hole = drill.oval ? drill.size : [drill.size[0], drill.size[0]] as const;
		const pad = size ?? [0, 0];
		// KiCad puts copper around a hole without plating that is smaller than its pad (its PAD::FlashLayer).
		const bare = drill.offset[0] === 0 && drill.offset[1] === 0 && (
			(shape === 'circle' && !drill.oval && hole[0] >= pad[0]) ||
			(shape === 'oval' && drill.oval && hole[0] >= pad[0] && hole[1] >= pad[1]));
		if (!bare && (layers.copper.front || layers.copper.back || layers.copper.inner)) {
			throw new Refusal(`${what} is a hole without plating with copper around it, which a board of this version does not have`, list.line);
		}
		if (Math.abs(hole[0] - hole[1]) > 1e-9) {
			throw new Refusal(`${what} is a hole without copper that is a slot, and such a hole here is round`, list.line);
		}
		this.holes.push({ at: this.frame(at), diameter: roundBaseHalfBoardNumber(hole[0]) });
	}

	private padLayers(list: IBaseHalfBoardSexpList): IPadLayers {
		const layers: IPadLayers = { copper: { front: false, back: false, inner: false }, mask: { front: false, back: false }, paste: { front: false, back: false } };
		for (const atom of baseHalfBoardSexpAtoms(list)) {
			const name = atom.atom;
			if (name === '*.Cu') {
				layers.copper.front = layers.copper.back = layers.copper.inner = true;
			} else if (name === 'F&B.Cu') {
				layers.copper.front = layers.copper.back = true;
			} else if (name === 'F.Cu') {
				layers.copper.front = true;
			} else if (name === 'B.Cu') {
				layers.copper.back = true;
			} else if (/^In\d+\.Cu$/.test(name)) {
				layers.copper.inner = true;
			} else if (name === '*.Mask' || name === 'F&B.Mask') {
				layers.mask.front = layers.mask.back = true;
			} else if (name === 'F.Mask') {
				layers.mask.front = true;
			} else if (name === 'B.Mask') {
				layers.mask.back = true;
			} else if (name === '*.Paste' || name === 'F&B.Paste') {
				layers.paste.front = layers.paste.back = true;
			} else if (name === 'F.Paste') {
				layers.paste.front = true;
			} else if (name === 'B.Paste') {
				layers.paste.back = true;
			}
		}
		return layers;
	}

	// --- what the file gives of its own

	private margin(item: IBaseHalfBoardSexpList, into: number[]): void {
		// A margin of 0 is no margin: KiCad 8 and earlier write it for one that is not set.
		if ((baseHalfBoardSexpNumber(baseHalfBoardSexpAtoms(item)[0]) ?? 0) !== 0) {
			into.push(item.line);
		}
	}

	private ownClearance(item: IBaseHalfBoardSexpList): void {
		const value = baseHalfBoardSexpNumber(baseHalfBoardSexpAtoms(item)[0]);
		// A clearance of 0 is none: KiCad 8 and earlier write it for one that is not set.
		if (value !== undefined && value > 0 && (!this.clearance || value > this.clearance.value)) {
			this.clearance = { value: roundBaseHalfBoardNumber(value), line: item.line };
		}
	}

	private leftWords(): string[] {
		const words: string[] = [];
		if (this.left.paste.length > 0) {
			words.push(`Paste of the file's own, on ${lineList(this.left.paste)}: BaseHalf puts paste on each pad without a hole, as its copper is.`);
		}
		if (this.left.mask.length > 0) {
			words.push(`The mask of the file's own, on ${lineList(this.left.mask)}: BaseHalf opens the mask on each pad, as its copper is.`);
		}
		if (this.left.otherSide.length > 0) {
			words.push(`Lines printed on the other side, on ${lineList(this.left.otherSide)}: BaseHalf prints on the part's own side.`);
		}
		if (this.left.filled.length > 0) {
			words.push(`Filled printing, on ${lineList(this.left.filled)}: BaseHalf prints its outline.`);
		}
		return words;
	}

	// --- printed lines, the courtyard, and text

	private text(item: IBaseHalfBoardSexpList): void {
		const layer = this.layersOf(item).find(name => this.isCopper(name));
		if (layer === undefined) {
			return;
		}
		const effects = baseHalfBoardSexpList(item, 'effects');
		const hidden = (list: IBaseHalfBoardSexpList | undefined) => !!list && (list.list.some(one => !isBaseHalfBoardSexpList(one) && !one.quoted && one.atom === 'hide')
			|| baseHalfBoardSexpLists(list, 'hide').some(hide => baseHalfBoardSexpAtoms(hide)[0]?.atom !== 'no'));
		if (!hidden(item) && !hidden(effects)) {
			throw new Refusal(`text on the copper layer ${layer}, which is copper that is no pad`, item.line);
		}
	}

	private graphic(item: IBaseHalfBoardSexpList, token: string): void {
		const layers = this.layersOf(item);
		const copper = layers.find(name => this.isCopper(name));
		if (copper !== undefined) {
			throw new Refusal(`a "${token}" on the copper layer ${copper}, which is copper that is no pad`, item.line);
		}
		if (layers.includes('Edge.Cuts')) {
			throw new Refusal(`a "${token}" on Edge.Cuts, which cuts a piece out of the board`, item.line);
		}
		const layer = layers[0];
		if (layer === undefined) {
			return;
		}
		const own = this.side === 'top' ? 'F' : 'B', other = this.side === 'top' ? 'B' : 'F';
		if (/^[FB]\.(Mask|Paste)$/.test(layer)) {
			(layer.endsWith('Paste') ? this.left.paste : this.left.mask).push(item.line);
			return;
		}
		if (layer === `${other}.SilkS`) {
			this.left.otherSide.push(item.line);
			return;
		}
		const silk = layer === `${own}.SilkS`, courtyard = layer === `${own}.CrtYd`;
		if (!silk && !courtyard) {
			return;
		}
		const { closed, open } = this.shapeOf(item, token);
		if (silk) {
			const width = this.strokeWidth(item);
			if (this.fill(item, token === 'fp_poly') !== 'none') {
				this.left.filled.push(item.line);
			}
			for (const points of closed) {
				this.lines.push({ points: [...points, points[0]], width: width > 0 ? roundBaseHalfBoardNumber(width) : LEAST_LINE_WIDTH });
			}
			for (const points of open) {
				this.lines.push({ points, width: width > 0 ? roundBaseHalfBoardNumber(width) : LEAST_LINE_WIDTH });
			}
		} else {
			this.courtyard.closed.push(...closed);
			this.courtyard.pieces.push(...open);
		}
	}

	/** The outlines a shape closes and the pieces it leaves open, about the footprint's origin as BaseHalf has it. */
	private shapeOf(item: IBaseHalfBoardSexpList, token: string): { closed: BaseHalfBoardVec2[][]; open: BaseHalfBoardVec2[][] } {
		const place = (points: readonly BaseHalfBoardVec2[]) => points.map(point => this.frame(point));
		switch (token) {
			case 'fp_line':
				return { closed: [], open: [place([this.point(item, 'start'), this.point(item, 'end')])] };
			case 'fp_rect': {
				const start = this.point(item, 'start'), end = this.point(item, 'end');
				const radiusList = baseHalfBoardSexpList(item, 'radius');
				const given = radiusList ? baseHalfBoardSexpNumber(baseHalfBoardSexpAtoms(radiusList)[0]) ?? 0 : 0;
				const radius = Math.min(given, Math.abs(end[0] - start[0]) / 2, Math.abs(end[1] - start[1]) / 2);
				const [x0, x1] = [Math.min(start[0], end[0]), Math.max(start[0], end[0])], [y0, y1] = [Math.min(start[1], end[1]), Math.max(start[1], end[1])];
				if (radius <= 0) {
					return { closed: [place([[x0, y0], [x1, y0], [x1, y1], [x0, y1]])], open: [] };
				}
				// A rectangle of KiCad 10 with rounded corners: a quarter of a circle at each.
				const corners: BaseHalfBoardVec2[] = [];
				const quarter = (cx: number, cy: number, from: number) => {
					corners.push(...arcPoints([cx, cy], radius, from, from + 90));
				};
				quarter(x1 - radius, y0 + radius, 270);
				quarter(x1 - radius, y1 - radius, 0);
				quarter(x0 + radius, y1 - radius, 90);
				quarter(x0 + radius, y0 + radius, 180);
				return { closed: [place(corners)], open: [] };
			}
			case 'fp_poly': {
				const pts = baseHalfBoardSexpList(item, 'pts');
				const points = pts ? this.outlinePoints(pts) : [];
				return points.length >= 3 ? { closed: [place(points)], open: [] } : { closed: [], open: points.length === 2 ? [place(points)] : [] };
			}
			case 'fp_circle': {
				const center = this.point(item, 'center'), end = this.point(item, 'end');
				const radius = Math.hypot(end[0] - center[0], end[1] - center[1]);
				return { closed: [place(arcPoints(center, radius, 0, 360).slice(0, -1))], open: [] };
			}
			case 'fp_arc':
				return { closed: [], open: [place(this.arc(item))] };
			case 'fp_curve': {
				const pts = baseHalfBoardSexpList(item, 'pts');
				const points = pts ? baseHalfBoardSexpLists(pts, 'xy').map(xy => this.pointOf(xy)) : [];
				if (points.length !== 4) {
					throw new Refusal('a curve that has not 4 points', item.line);
				}
				return { closed: [], open: [place(bezierPoints(points[0], points[1], points[2], points[3]))] };
			}
		}
		return { closed: [], open: [] };
	}

	/** The points of an arc: from its start through its middle to its end, or, in a file of KiCad 5, from the point it starts at about its centre by its angle. */
	private arc(item: IBaseHalfBoardSexpList): BaseHalfBoardVec2[] {
		const angleList = baseHalfBoardSexpList(item, 'angle');
		if (angleList && !baseHalfBoardSexpList(item, 'mid')) {
			// KiCad 5: `start` is the centre and `end` where the arc starts; a positive angle goes with the clock seen from the top, which with y down is the turn of mathematics.
			const center = this.point(item, 'start'), start = this.point(item, 'end');
			const angle = baseHalfBoardSexpNumber(baseHalfBoardSexpAtoms(angleList)[0]) ?? 0;
			const radius = Math.hypot(start[0] - center[0], start[1] - center[1]);
			const from = Math.atan2(start[1] - center[1], start[0] - center[0]) * 180 / Math.PI;
			return arcPoints(center, radius, from, from + angle);
		}
		return threePointArc(this.point(item, 'start'), this.point(item, 'mid'), this.point(item, 'end'));
	}

	/** The points of an outline: its points, and the points of each arc in it, in their order. */
	private outlinePoints(pts: IBaseHalfBoardSexpList): BaseHalfBoardVec2[] {
		const points: BaseHalfBoardVec2[] = [];
		for (const item of pts.list.slice(1)) {
			if (!isBaseHalfBoardSexpList(item)) {
				continue;
			}
			const token = baseHalfBoardSexpHead(item);
			if (token === 'xy') {
				points.push(this.pointOf(item));
			} else if (token === 'arc') {
				const arc = threePointArc(this.point(item, 'start'), this.point(item, 'mid'), this.point(item, 'end'));
				points.push(...(points.length > 0 ? arc.slice(1) : arc));
			}
		}
		return points.filter((point, index) => index === 0 || Math.hypot(point[0] - points[index - 1][0], point[1] - points[index - 1][1]) > SAME_POINT);
	}

	/**
	 * The place the part takes: the one closed outline of its courtyard, also
	 * one that lines and arcs close, or the box around several; nothing for a
	 * footprint without a courtyard.
	 */
	private body(): BaseHalfBoardVec2[] | undefined {
		const loops = chainPieces(this.courtyard.pieces);
		const outlines = [...this.courtyard.closed, ...(loops ?? [])];
		const all = [...this.courtyard.closed.flat(), ...this.courtyard.pieces.flat()];
		if (all.length === 0) {
			return undefined;
		}
		if (loops && outlines.length === 1) {
			const corners = outlines[0].filter((point, index, list) => {
				const before = list[(index + list.length - 1) % list.length];
				return Math.hypot(point[0] - before[0], point[1] - before[1]) > SAME_POINT;
			});
			if (corners.length >= 3) {
				return corners;
			}
		}
		const xs = all.map(point => point[0]), ys = all.map(point => point[1]);
		const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
		return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
	}

	// --- values

	/** The layers an item is on: its `layer`, and the `layers` a shape of KiCad 9 may have beside it. */
	private layersOf(item: IBaseHalfBoardSexpList): string[] {
		return [...baseHalfBoardSexpLists(item, 'layer'), ...baseHalfBoardSexpLists(item, 'layers')].flatMap(list => baseHalfBoardSexpAtoms(list).map(atom => atom.atom));
	}

	private isCopper(layer: string): boolean {
		return layer === 'F.Cu' || layer === 'B.Cu' || layer === '*.Cu' || layer === 'F&B.Cu' || /^In\d+\.Cu$/.test(layer);
	}

	/** The width of a shape's lines: of its `stroke`, or its `width` in files of KiCad 6 and earlier; 0 where it gives none. */
	private strokeWidth(item: IBaseHalfBoardSexpList): number {
		const stroke = baseHalfBoardSexpList(item, 'stroke');
		const width = baseHalfBoardSexpList(stroke ?? item, 'width') ?? baseHalfBoardSexpList(item, 'width');
		return width ? baseHalfBoardSexpNumber(baseHalfBoardSexpAtoms(width)[0]) ?? 0 : 0;
	}

	/** Whether a shape is filled. A polygon of a file that says nothing is filled, as KiCad reads one. */
	private fill(item: IBaseHalfBoardSexpList, polygon: boolean): 'filled' | 'none' | 'hatched' {
		const fill = baseHalfBoardSexpList(item, 'fill');
		const value = fill ? baseHalfBoardSexpAtoms(fill)[0]?.atom : undefined;
		if (value === undefined) {
			return polygon ? 'filled' : 'none';
		}
		return value === 'yes' || value === 'solid' ? 'filled' : value === 'no' || value === 'none' ? 'none' : 'hatched';
	}

	private point(item: IBaseHalfBoardSexpList, token: string): BaseHalfBoardVec2 {
		const list = baseHalfBoardSexpList(item, token);
		if (!list) {
			throw new Refusal(`a "${baseHalfBoardSexpHead(item)}" has no "${token}"`, item.line);
		}
		return this.pointOf(list);
	}

	/** The point a list of two numbers is, as `(xy X Y)` and `(start X Y)` are. */
	private pointOf(list: IBaseHalfBoardSexpList): BaseHalfBoardVec2 {
		const [x, y] = this.numbersOf(list, 2);
		return [x, y];
	}

	private numbersOf(list: IBaseHalfBoardSexpList, count: number): number[] {
		const values = baseHalfBoardSexpAtoms(list).slice(0, count).map(baseHalfBoardSexpNumber);
		if (values.length < count || values.some(value => value === undefined)) {
			throw new Refusal(`a "${baseHalfBoardSexpHead(list)}" that is not ${count} numbers`, list.line);
		}
		return values as number[];
	}
}

// --- plane geometry, in KiCad's directions

/** Points on an arc about a centre, from one angle to another in degrees of mathematics, no further from the arc than the tolerance between them. */
function arcPoints(center: BaseHalfBoardVec2, radius: number, from: number, to: number): BaseHalfBoardVec2[] {
	const sweep = to - from;
	const step = radius > CURVE_TOLERANCE ? 2 * Math.acos(1 - CURVE_TOLERANCE / radius) * 180 / Math.PI : 90;
	const count = Math.max(1, Math.ceil(Math.abs(sweep) / step));
	const points: BaseHalfBoardVec2[] = [];
	for (let index = 0; index <= count; index++) {
		const angle = (from + sweep * index / count) * Math.PI / 180;
		points.push([center[0] + radius * Math.cos(angle), center[1] + radius * Math.sin(angle)]);
	}
	return points;
}

/** The points of the arc from a start through a middle to an end; a line where the three lie on one. */
function threePointArc(start: BaseHalfBoardVec2, mid: BaseHalfBoardVec2, end: BaseHalfBoardVec2): BaseHalfBoardVec2[] {
	const [ax, ay] = start, [bx, by] = mid, [cx, cy] = end;
	const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
	if (Math.abs(d) < 1e-12) {
		return [start, end];
	}
	const ux = ((ax * ax + ay * ay) * (by - cy) + (bx * bx + by * by) * (cy - ay) + (cx * cx + cy * cy) * (ay - by)) / d;
	const uy = ((ax * ax + ay * ay) * (cx - bx) + (bx * bx + by * by) * (ax - cx) + (cx * cx + cy * cy) * (bx - ax)) / d;
	const radius = Math.hypot(ax - ux, ay - uy);
	const angleOf = (x: number, y: number) => Math.atan2(y - uy, x - ux) * 180 / Math.PI;
	const a0 = angleOf(ax, ay), a1 = angleOf(bx, by), a2 = angleOf(cx, cy);
	// The way round from the start that passes the middle before the end.
	const forward = (value: number) => ((value - a0) % 360 + 360) % 360;
	const sweep = forward(a1) <= forward(a2) ? forward(a2) : forward(a2) - 360;
	const points = arcPoints([ux, uy], radius, a0, a0 + sweep);
	points[0] = start;
	points[points.length - 1] = end;
	return points;
}

/** The points of a cubic curve, enough that no piece between two of them lies further than the tolerance from it. */
function bezierPoints(p0: BaseHalfBoardVec2, p1: BaseHalfBoardVec2, p2: BaseHalfBoardVec2, p3: BaseHalfBoardVec2): BaseHalfBoardVec2[] {
	// The distance of a chord from the curve is at most an eighth of its second derivative, 6 times the largest second difference, over the count squared.
	const second = Math.max(Math.hypot(p0[0] - 2 * p1[0] + p2[0], p0[1] - 2 * p1[1] + p2[1]), Math.hypot(p1[0] - 2 * p2[0] + p3[0], p1[1] - 2 * p2[1] + p3[1]));
	const count = Math.min(1000, Math.max(1, Math.ceil(Math.sqrt(6 * second / (8 * CURVE_TOLERANCE)))));
	const points: BaseHalfBoardVec2[] = [];
	for (let index = 0; index <= count; index++) {
		const t = index / count, u = 1 - t;
		points.push([
			u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
			u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]
		]);
	}
	return points;
}

/** Joins pieces that meet end to end into closed outlines; nothing when a piece is left with an open end. */
function chainPieces(pieces: readonly BaseHalfBoardVec2[][]): BaseHalfBoardVec2[][] | undefined {
	const same = (a: BaseHalfBoardVec2, b: BaseHalfBoardVec2) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= SAME_POINT;
	const waiting = pieces.filter(piece => piece.length >= 2).map(piece => [...piece]);
	const loops: BaseHalfBoardVec2[][] = [];
	while (waiting.length > 0) {
		const loop = waiting.shift()!;
		while (!same(loop[0], loop[loop.length - 1]) || loop.length < 3) {
			const end = loop[loop.length - 1];
			const next = waiting.findIndex(piece => same(piece[0], end) || same(piece[piece.length - 1], end));
			if (next < 0) {
				return undefined;
			}
			const piece = waiting.splice(next, 1)[0];
			loop.push(...(same(piece[0], end) ? piece : [...piece].reverse()).slice(1));
		}
		loop.pop();
		loops.push(loop);
	}
	return loops;
}

/** Whether a point lies within a polygon or on its sides. */
function isInside(point: BaseHalfBoardVec2, polygon: readonly BaseHalfBoardVec2[]): boolean {
	let inside = false;
	for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
		const [xi, yi] = polygon[i], [xj, yj] = polygon[j];
		if (distanceToPiece(point, polygon[i], polygon[j]) <= SAME_POINT) {
			return true;
		}
		if ((yi > point[1]) !== (yj > point[1]) && point[0] < (xj - xi) * (point[1] - yi) / (yj - yi) + xi) {
			inside = !inside;
		}
	}
	return inside;
}

function distanceToPiece(point: BaseHalfBoardVec2, a: BaseHalfBoardVec2, b: BaseHalfBoardVec2): number {
	const dx = b[0] - a[0], dy = b[1] - a[1];
	const length = dx * dx + dy * dy;
	const t = length === 0 ? 0 : Math.max(0, Math.min(1, ((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / length));
	return Math.hypot(point[0] - a[0] - t * dx, point[1] - a[1] - t * dy);
}

/** Whether the rectangle of these half sizes about the origin lies within a polygon. */
function rectangleWithin(halfX: number, halfY: number, polygon: readonly BaseHalfBoardVec2[]): boolean {
	const corners: BaseHalfBoardVec2[] = [[-halfX, -halfY], [halfX, -halfY], [halfX, halfY], [-halfX, halfY]];
	if (!corners.every(corner => isInside(corner, polygon))) {
		return false;
	}
	// No corner of the polygon lies inside the rectangle, and no side of it crosses a side of the rectangle.
	const strictlyIn = (point: BaseHalfBoardVec2) => Math.abs(point[0]) < halfX - SAME_POINT && Math.abs(point[1]) < halfY - SAME_POINT;
	if (polygon.some(strictlyIn)) {
		return false;
	}
	const crosses = (a: BaseHalfBoardVec2, b: BaseHalfBoardVec2, c: BaseHalfBoardVec2, d: BaseHalfBoardVec2) => {
		const side = (p: BaseHalfBoardVec2, q: BaseHalfBoardVec2, r: BaseHalfBoardVec2) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
		const d1 = side(c, d, a), d2 = side(c, d, b), d3 = side(a, b, c), d4 = side(a, b, d);
		return ((d1 > 1e-12 && d2 < -1e-12) || (d1 < -1e-12 && d2 > 1e-12)) && ((d3 > 1e-12 && d4 < -1e-12) || (d3 < -1e-12 && d4 > 1e-12));
	};
	return polygon.every((point, index) => {
		const next = polygon[(index + 1) % polygon.length];
		return corners.every((corner, k) => !crosses(point, next, corner, corners[(k + 1) % 4]));
	});
}
