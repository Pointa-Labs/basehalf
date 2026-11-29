/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { StringSHA1 } from '../../../base/common/hash.js';
import { IBaseHalfBoardCopper } from './basehalfBoardCopper.js';
import { BASEHALF_BOARD_POUR_THERMAL, BaseHalfBoardSide, BaseHalfBoardVec2, IBaseHalfBoard, IBaseHalfBoardFootprintPad, IBaseHalfBoardPart } from './basehalfBoardFormat.js';
import { roundBaseHalfBoardNumber } from './basehalfBoardGeometry.js';
import { BASEHALF_BOARD_KICAD_FOOTPRINT_SUFFIX, isBaseHalfBoardKicadFootprintName } from './basehalfBoardKicadFootprint.js';
import { baseHalfBoardFootprintPadBox, baseHalfBoardPadShape, IBaseHalfBoardLaidPour, IBaseHalfBoardLayout, IBaseHalfBoardPad } from './basehalfBoardLayout.js';
import { BaseHalfBoardPolygonSides, baseHalfBoardJoinedRing } from './basehalfBoardPolygons.js';
import { baseHalfBoardSpokeAngle, isBaseHalfBoardPadRound } from './basehalfBoardPours.js';
import { BASEHALF_BOARD_OWN_FOOTPRINT } from './basehalfBoardLists.js';
import { BaseHalfBoardSexpValue, baseHalfBoardSexpString, writeBaseHalfBoardSexp } from './basehalfBoardSexp.js';

/**
 * A board written out as a KiCad board and its project (docs/specs/boards.md,
 * "A KiCad board"): the board as BaseHalf built and checked it, its pours as
 * zones with BaseHalf's fill, in KiCad 8's format, so that KiCad 8, 9, and
 * 10 open it, and the project with the
 * board's rules as KiCad's design rules and its default net class. The same
 * board gives the same bytes.
 */

/** The end of the name of a KiCad board file, and of its project. */
export const BASEHALF_BOARD_KICAD_BOARD_SUFFIX = '.kicad_pcb';
export const BASEHALF_BOARD_KICAD_PROJECT_SUFFIX = '.kicad_pro';

/** KiCad 8's version of the board format: the oldest that KiCad 8, 9, and 10 all open. */
export const BASEHALF_BOARD_KICAD_VERSION = 20240108;

/** Where BaseHalf's origin is in KiCad's coordinates: the middle of the A4 page. */
export const BASEHALF_BOARD_KICAD_ORIGIN: BaseHalfBoardVec2 = [148.5, 105];

/** Whether an `out` of `export` names a KiCad board. */
export function isBaseHalfBoardKicadBoardName(name: string): boolean {
	return name.length > BASEHALF_BOARD_KICAD_BOARD_SUFFIX.length && name.toLowerCase().endsWith(BASEHALF_BOARD_KICAD_BOARD_SUFFIX);
}

/** A point of the board in KiCad's coordinates: `y` down, BaseHalf's origin in the middle of the page. */
export function baseHalfBoardKicadPoint(point: BaseHalfBoardVec2): BaseHalfBoardVec2 {
	return [roundBaseHalfBoardNumber(point[0] + BASEHALF_BOARD_KICAD_ORIGIN[0]), roundBaseHalfBoardNumber(BASEHALF_BOARD_KICAD_ORIGIN[1] - point[1])];
}

/** The layers of a board of two layers, with KiCad 8's numbers, its type of each, and its name for people. */
const LAYERS: readonly (readonly [number, string, string, string?])[] = [
	[0, 'F.Cu', 'signal'],
	[31, 'B.Cu', 'signal'],
	[32, 'B.Adhes', 'user', 'B.Adhesive'],
	[33, 'F.Adhes', 'user', 'F.Adhesive'],
	[34, 'B.Paste', 'user'],
	[35, 'F.Paste', 'user'],
	[36, 'B.SilkS', 'user', 'B.Silkscreen'],
	[37, 'F.SilkS', 'user', 'F.Silkscreen'],
	[38, 'B.Mask', 'user'],
	[39, 'F.Mask', 'user'],
	[40, 'Dwgs.User', 'user', 'User.Drawings'],
	[41, 'Cmts.User', 'user', 'User.Comments'],
	[42, 'Eco1.User', 'user', 'User.Eco1'],
	[43, 'Eco2.User', 'user', 'User.Eco2'],
	[44, 'Edge.Cuts', 'user'],
	[45, 'Margin', 'user'],
	[46, 'B.CrtYd', 'user', 'B.Courtyard'],
	[47, 'F.CrtYd', 'user', 'F.Courtyard'],
	[48, 'B.Fab', 'user'],
	[49, 'F.Fab', 'user']
];

/** The width of the lines of the board's edge and of a courtyard, as KiCad draws them. */
const EDGE_WIDTH = 0.05;
const COURTYARD_WIDTH = 0.05;

const q = baseHalfBoardSexpString;

/** An identifier made from the name of what it identifies, so that the same board gives the same identifiers. */
function uuidOf(identity: string): BaseHalfBoardSexpValue[] {
	const sha = new StringSHA1();
	sha.update(`basehalf kicad ${identity}`);
	const hex = sha.digest();
	// Shaped as an identifier made from a name (version 5), as KiCad reads any.
	const variant = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
	return ['uuid', q(`${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20, 32)}`)];
}

/** An angle from 0 up to, and not with, 360. */
function angleOf(degrees: number): number {
	const angle = roundBaseHalfBoardNumber(((degrees % 360) + 360) % 360);
	return angle === 360 ? 0 : angle;
}

/** `(at x y)`, with the angle where it is not 0, as KiCad writes it. */
function at(point: BaseHalfBoardVec2, angle = 0): BaseHalfBoardSexpValue[] {
	const turned = angleOf(angle);
	return turned === 0 ? ['at', point[0], point[1]] : ['at', point[0], point[1], turned];
}

function stroke(width: number): BaseHalfBoardSexpValue[] {
	return ['stroke', ['width', roundBaseHalfBoardNumber(width)], ['type', 'solid']];
}

/** The name KiCad gives a footprint: the library's name, the footprint file's name, or what the list of parts says for pads in the board file. */
function footprintNameOf(part: IBaseHalfBoardPart): string {
	const name = part.footprintName;
	if (name === undefined) {
		return BASEHALF_BOARD_OWN_FOOTPRINT;
	}
	if (isBaseHalfBoardKicadFootprintName(name)) {
		const file = name.slice(name.lastIndexOf('/') + 1);
		return file.slice(0, file.length - BASEHALF_BOARD_KICAD_FOOTPRINT_SUFFIX.length);
	}
	return name;
}

/**
 * The places of a part's footprint in KiCad's coordinates about its origin,
 * and the angles of it and of its pads, as KiCad keeps a part (Boards, "A
 * KiCad board"): a part on the top is its footprint with `y` turned down; a
 * part on the bottom is mirrored in `y` by KiCad and turned by half a turn
 * more, which leaves the numbers of its points as BaseHalf has them in the
 * footprint, and every pad's angle in the footprint negative.
 */
class PartFrame {

	/** The footprint's angle in KiCad's file. */
	readonly angle: number;

	constructor(private readonly side: BaseHalfBoardSide, rotate: number) {
		this.angle = angleOf(side === 'top' ? rotate : rotate + 180);
	}

	local(point: BaseHalfBoardVec2): BaseHalfBoardVec2 {
		return this.side === 'top'
			? [roundBaseHalfBoardNumber(point[0]), roundBaseHalfBoardNumber(-point[1])]
			: [roundBaseHalfBoardNumber(point[0]), roundBaseHalfBoardNumber(point[1])];
	}

	/** A pad's angle on the board, which is what KiCad's file gives a pad: its footprint's angle with its own. */
	padAngle(pad: IBaseHalfBoardFootprintPad): number {
		return angleOf(this.side === 'top' ? this.angle + pad.rotate : this.angle - pad.rotate);
	}

	layer(front: string): string {
		return this.side === 'top' ? `F.${front}` : `B.${front}`;
	}
}

/** The distance from a point to the nearest side of a polygon. */
function distanceToSides(point: BaseHalfBoardVec2, polygon: readonly BaseHalfBoardVec2[]): number {
	let least = Infinity;
	for (let i = 0; i < polygon.length; i++) {
		const a = polygon[i], b = polygon[(i + 1) % polygon.length];
		const dx = b[0] - a[0], dy = b[1] - a[1];
		const length = dx * dx + dy * dy;
		const t = length === 0 ? 0 : Math.max(0, Math.min(1, ((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / length));
		least = Math.min(least, Math.hypot(point[0] - a[0] - t * dx, point[1] - a[1] - t * dy));
	}
	return least;
}

function insidePolygon(point: BaseHalfBoardVec2, polygon: readonly BaseHalfBoardVec2[]): boolean {
	let inside = false;
	for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
		const [xi, yi] = polygon[i], [xj, yj] = polygon[j];
		if ((yi > point[1]) !== (yj > point[1]) && point[0] < (xj - xi) * (point[1] - yi) / (yj - yi) + xi) {
			inside = !inside;
		}
	}
	return inside;
}

/**
 * A point well inside a polygon, for the anchor of a custom pad, which is
 * copper too: the pad's place where it lies inside, and else the middle of
 * the corners or the middle of a diagonal, whichever is furthest from the
 * sides.
 */
function anchorOf(at: BaseHalfBoardVec2, polygon: readonly BaseHalfBoardVec2[]): { readonly point: BaseHalfBoardVec2; readonly room: number } {
	const middle: BaseHalfBoardVec2 = [polygon.reduce((sum, point) => sum + point[0], 0) / polygon.length, polygon.reduce((sum, point) => sum + point[1], 0) / polygon.length];
	const candidates: BaseHalfBoardVec2[] = [at, middle];
	for (let i = 0; i < polygon.length; i++) {
		const a = polygon[i], b = polygon[(i + 2) % polygon.length];
		candidates.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
	}
	let best: { point: BaseHalfBoardVec2; room: number } | undefined;
	for (const point of candidates) {
		if (!insidePolygon(point, polygon)) {
			continue;
		}
		const room = distanceToSides(point, polygon);
		if (point === at && room > 1e-3) {
			return { point, room };
		}
		if (!best || room > best.room) {
			best = { point, room };
		}
	}
	return best ?? { point: middle, room: 0 };
}

function footprintText(name: string, value: string, frame: PartFrame, size: number, hidden: boolean, identity: string, mirrored: boolean): BaseHalfBoardSexpValue[] {
	return [
		'property', q(name), q(value),
		at([0, 0], frame.angle),
		['layer', q(frame.layer('Fab'))],
		...(hidden ? [['hide', 'yes']] : []),
		uuidOf(identity),
		['effects', ['font', ['size', size, size], ['thickness', roundBaseHalfBoardNumber(size * 0.15)]], ...(mirrored ? [['justify', 'mirror']] : [])]
	];
}

/**
 * The angle of a pad's spokes as KiCad's file gives it, from the pad's own
 * angle in the file, where KiCad would by default turn them otherwise than
 * BaseHalf does (Boards, "A KiCad board"): KiCad's default is 45 degrees for
 * a round pad and for a custom pad, whose anchor is a circle, and along the
 * pad's sides for any other. Nothing where the two agree.
 */
function spokeAngleOf(laid: IBaseHalfBoardPad, kicadAngle: number, custom: boolean): number | undefined {
	const turn = (degrees: number) => roundBaseHalfBoardNumber(((degrees % 90) + 90) % 90) % 90;
	const wanted = turn(baseHalfBoardSpokeAngle(laid) - kicadAngle);
	const usual = custom || isBaseHalfBoardPadRound(laid) ? 45 : 0;
	return wanted === usual ? undefined : wanted;
}

/**
 * The pad of a footprint, its place and angle in KiCad's terms, its shape,
 * and its net. `poured` says whether a pour of its net joins pads by spokes,
 * and `unjoined` that the pad lies in a pour of its net that does not join
 * it (Boards, "Pours", D175).
 */
function padOf(pad: IBaseHalfBoardFootprintPad, frame: PartFrame, part: IBaseHalfBoardPart, net: { readonly number: number; readonly name: string } | undefined, identity: string, laid: IBaseHalfBoardPad, poured: boolean, unjoined: boolean): BaseHalfBoardSexpValue[] {
	const layers = pad.drill
		? [q('*.Cu'), q('*.Mask')]
		: [q(frame.layer('Cu')), ...(part.placed ? [q(frame.layer('Paste'))] : []), q(frame.layer('Mask'))];
	const netList: BaseHalfBoardSexpValue[] = net ? [['net', net.number, q(net.name)]] : [];
	// A pad of a net that a pour joins by spokes has their angle where KiCad would turn them otherwise. A pad that the pour
	// does not join has no connection to the zone, so that KiCad's own fill leaves it as BaseHalf's does.
	const spokes = (kicadAngle: number, custom: boolean): BaseHalfBoardSexpValue[][] => {
		if (unjoined) {
			return [['zone_connect', 0]];
		}
		const angle = poured ? spokeAngleOf(laid, kicadAngle, custom) : undefined;
		return angle === undefined ? [] : [['thermal_bridge_angle', angle]];
	};
	if (pad.corners) {
		// A pad that is no rectangle is KiCad's custom pad: an anchor inside it and the polygon, which hold the same copper.
		const corners = pad.corners.map(corner => [pad.at[0] + corner[0], pad.at[1] + corner[1]] as const);
		const anchor = anchorOf(pad.at, corners);
		const place = frame.local(anchor.point);
		const diameter = roundBaseHalfBoardNumber(Math.max(0.001, Math.min(anchor.room, Math.min(pad.size[0], pad.size[1]) / 2)));
		return [
			'pad', q(pad.pin), 'smd', 'custom',
			at(place, frame.angle),
			['size', diameter, diameter],
			['layers', ...layers],
			...netList,
			...spokes(frame.angle, true),
			['options', ['clearance', 'outline'], ['anchor', 'circle']],
			['primitives', ['gr_poly', ['pts', ...corners.map(corner => {
				const local = frame.local(corner);
				return ['xy', roundBaseHalfBoardNumber(local[0] - place[0]), roundBaseHalfBoardNumber(local[1] - place[1])];
			})], ['width', 0], ['fill', 'yes']]],
			uuidOf(identity)
		];
	}
	const [w, h] = pad.size;
	const round = Math.min(pad.round, w / 2, h / 2);
	const full = round > 0 && Math.abs(round * 2 - Math.min(w, h)) < 1e-9;
	const shape = round <= 0 ? 'rect' : full ? (Math.abs(w - h) < 1e-9 ? 'circle' : 'oval') : 'roundrect';
	const drill: BaseHalfBoardSexpValue[] = !pad.drill ? [] : Math.abs(pad.drill[0] - pad.drill[1]) < 1e-9
		? [['drill', pad.drill[0]]]
		: [['drill', 'oval', pad.drill[0], pad.drill[1]]];
	return [
		'pad', q(pad.pin), pad.drill ? 'thru_hole' : 'smd', shape,
		at(frame.local(pad.at), frame.padAngle(pad)),
		['size', w, h],
		...drill,
		['layers', ...layers],
		...(shape === 'roundrect' ? [['roundrect_rratio', roundBaseHalfBoardNumber(round / Math.min(w, h))]] : []),
		...netList,
		...spokes(frame.padAngle(pad), false),
		uuidOf(identity)
	];
}

function footprintOf(part: IBaseHalfBoardPart, index: number, layout: IBaseHalfBoardLayout, numberOfNet: ReadonlyMap<string, number>, unjoined: ReadonlySet<number>): BaseHalfBoardSexpValue[] {
	const frame = new PartFrame(part.side, part.rotate);
	const laid = layout.parts[index];
	const identity = `part ${part.name}`;
	const footprint = part.footprint;
	const place = footprint.body ?? baseHalfBoardFootprintPadBox(footprint);
	const xs = place.map(point => point[0]), ys = place.map(point => point[1]);
	// The name stands on the fabrication layer, as large as the part's place allows.
	const textSize = roundBaseHalfBoardNumber(Math.max(0.25, Math.min(1, 0.3 * Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)))));
	const mirrored = part.side === 'bottom';
	const children: BaseHalfBoardSexpValue[][] = [
		footprintText('Reference', part.name, frame, textSize, false, `${identity} reference`, mirrored),
		footprintText('Value', part.value ?? '', frame, textSize, true, `${identity} value`, mirrored)
	];
	if (part.part !== undefined) {
		children.push(footprintText('Part', part.part, frame, textSize, true, `${identity} part`, mirrored));
	}
	children.push(['attr', footprint.pads.some(pad => pad.drill) ? 'through_hole' : 'smd', ...(part.placed ? [] : ['exclude_from_pos_files', 'exclude_from_bom'])]);
	// The printed lines as they are printed, each piece that remains of a cut a line of its own (Boards, "Printed lines").
	laid.footprintLines.forEach((line, lineIndex) => {
		for (let k = 1; k < line.points.length; k++) {
			const start = frame.local(line.points[k - 1]), end = frame.local(line.points[k]);
			if (start[0] !== end[0] || start[1] !== end[1]) {
				children.push(['fp_line', ['start', ...start], ['end', ...end], stroke(line.width), ['layer', q(frame.layer('SilkS'))], uuidOf(`${identity} line ${lineIndex} ${k}`)]);
			}
		}
	});
	place.forEach((corner, k) => {
		const start = frame.local(corner), end = frame.local(place[(k + 1) % place.length]);
		if (start[0] !== end[0] || start[1] !== end[1]) {
			children.push(['fp_line', ['start', ...start], ['end', ...end], stroke(COURTYARD_WIDTH), ['layer', q(frame.layer('CrtYd'))], uuidOf(`${identity} courtyard ${k}`)]);
		}
	});
	footprint.pads.forEach((pad, padIndex) => {
		const placed = layout.pads[laid.pads[padIndex]];
		const net = placed.net;
		const poured = net !== undefined && (layout.pours ?? []).some(pour => pour.net === net && pour.thermal !== undefined);
		children.push(padOf(pad, frame, part, net === undefined ? undefined : { number: numberOfNet.get(net) ?? 0, name: net }, `${identity} pad ${padIndex}`, placed, poured, unjoined.has(laid.pads[padIndex])));
	});
	footprint.holes.forEach((hole, holeIndex) => {
		children.push(['pad', q(''), 'np_thru_hole', 'circle', at(frame.local(hole.at)), ['size', hole.diameter, hole.diameter], ['drill', hole.diameter], ['layers', q('*.Cu'), q('*.Mask')], uuidOf(`${identity} hole ${holeIndex}`)]);
	});
	return ['footprint', q(footprintNameOf(part)), ['layer', q(part.side === 'top' ? 'F.Cu' : 'B.Cu')], uuidOf(identity), at(baseHalfBoardKicadPoint(part.at), frame.angle), ...children];
}

/**
 * The pads of the pours' nets that have copper on a pour's side and lie in
 * its zone, within the pour's outline or the board's, and that none of the
 * pours touches (Boards, "A KiCad board", D175, D177). `joined` are the pads
 * each pour's copper touches, as the check found them, in the order of the
 * copper's pours. A pad that one pour joins is not one of them, though
 * another pour leaves it: KiCad's connection to a zone is one for all of a
 * pad's sides.
 */
function unjoinedPads(layout: IBaseHalfBoardLayout, copper: IBaseHalfBoardCopper, joined: readonly (readonly number[])[]): Set<number> {
	const touched = new Set(joined.flat());
	const unjoined = new Set<number>();
	for (const poured of copper.pours ?? []) {
		const pour = layout.pours?.[poured.pour];
		const zone = new BaseHalfBoardPolygonSides([pour?.outline ?? layout.outline]);
		layout.pads.forEach((pad, index) => {
			if (pad.net === poured.net && pad.sides.includes(poured.side) && !touched.has(index) && (zone.gap(baseHalfBoardPadShape(pad), 0)?.gap ?? Infinity) <= 0) {
				unjoined.add(index);
			}
		});
	}
	return unjoined;
}

/** A pad, by its part's name and its number, that KiCad's rules give no connection to the zones of one side. */
export interface IBaseHalfBoardKicadSideRule {
	readonly part: string;
	readonly pin: string;
	readonly side: BaseHalfBoardSide;
}

/**
 * The pads with a hole that a pour of their net joins on one side and that
 * a pour of their net on the other side, whose zone they lie in, does not
 * touch (Boards, "A KiCad board", D177). Such a pad keeps its connection to
 * the zones, which is one for all of a pad's sides in KiCad; a rule of
 * KiCad's own gives it none on the side BaseHalf's fill leaves it. A number
 * that several pads of a part share is given the rule only where no pad of
 * it is joined on that side.
 */
export function baseHalfBoardKicadSideRules(layout: IBaseHalfBoardLayout, copper: IBaseHalfBoardCopper, joined: readonly (readonly number[])[]): IBaseHalfBoardKicadSideRule[] {
	const touched = new Set(joined.flat());
	const touchedOn = (side: BaseHalfBoardSide) => new Set((copper.pours ?? []).flatMap((poured, index) => poured.side === side ? joined[index] ?? [] : []));
	const on = { top: touchedOn('top'), bottom: touchedOn('bottom') };
	const rules: IBaseHalfBoardKicadSideRule[] = [];
	const key = (rule: IBaseHalfBoardKicadSideRule) => `${rule.part}\n${rule.pin}\n${rule.side}`;
	const seen = new Set<string>();
	for (const poured of copper.pours ?? []) {
		const pour = layout.pours?.[poured.pour];
		const zone = new BaseHalfBoardPolygonSides([pour?.outline ?? layout.outline]);
		layout.pads.forEach((pad, index) => {
			if (pad.net !== poured.net || !pad.drill || on[poured.side].has(index) || !touched.has(index) || (zone.gap(baseHalfBoardPadShape(pad), 0)?.gap ?? Infinity) > 0) {
				return;
			}
			const rule = { part: pad.part, pin: pad.pin, side: poured.side };
			// A rule names the pads of a number: none of them may be joined on that side.
			const others = layout.pads.filter((other, otherIndex) => other.part === pad.part && other.pin === pad.pin && on[poured.side].has(otherIndex));
			if (!seen.has(key(rule)) && others.length === 0) {
				seen.add(key(rule));
				rules.push(rule);
			}
		});
	}
	return rules;
}

/**
 * The KiCad board of a board BaseHalf built: its layers, nets, parts, holes,
 * outline, copper, and pours. `joined` are the pads that each pour's copper
 * touches, as the check found them, in the order of the copper's pours: a
 * pad of a pour's net in its zone that none of the pours joins has no
 * connection to the zones in KiCad, so that KiCad's own fill leaves it as
 * BaseHalf's does (D175, D177). Without `joined`, every pad keeps KiCad's
 * connection to its zones.
 */
export function writeBaseHalfBoardKicadBoard(board: IBaseHalfBoard, layout: IBaseHalfBoardLayout, copper: IBaseHalfBoardCopper, joined?: readonly (readonly number[])[]): string {
	const numberOfNet = new Map(layout.nets.map((net, index) => [net.name, index + 1]));
	const unjoined = joined ? unjoinedPads(layout, copper, joined) : new Set<number>();
	const items: BaseHalfBoardSexpValue[] = [
		'kicad_pcb',
		['version', BASEHALF_BOARD_KICAD_VERSION],
		['generator', q('basehalf')],
		['general', ['thickness', board.thickness], ['legacy_teardrops', 'no']],
		['paper', q('A4')],
		['layers', ...LAYERS.map(([number, name, type, user]) => user ? [number, q(name), type, q(user)] : [number, q(name), type])],
		['setup',
			['pad_to_mask_clearance', 0],
			['allow_soldermask_bridges_in_footprints', 'no'],
			['aux_axis_origin', ...BASEHALF_BOARD_KICAD_ORIGIN],
			['grid_origin', ...BASEHALF_BOARD_KICAD_ORIGIN]
		],
		['net', 0, q('')],
		...layout.nets.map((net, index) => ['net', index + 1, q(net.name)])
	];
	board.parts.forEach((part, index) => items.push(footprintOf(part, index, layout, numberOfNet, unjoined)));
	// The board's holes, each a footprint of one hole without copper that is in no list of parts.
	for (const hole of board.holes) {
		const identity = `hole ${hole.name}`;
		const frame = new PartFrame('top', 0);
		items.push([
			'footprint', q('hole'), ['layer', q('F.Cu')], uuidOf(identity), at(baseHalfBoardKicadPoint(hole.at)),
			footprintText('Reference', hole.name, frame, 1, false, `${identity} reference`, false),
			footprintText('Value', '', frame, 1, true, `${identity} value`, false),
			['attr', 'board_only', 'exclude_from_pos_files', 'exclude_from_bom'],
			['pad', q(''), 'np_thru_hole', 'circle', at([0, 0]), ['size', hole.diameter, hole.diameter], ['drill', hole.diameter], ['layers', q('*.Cu'), q('*.Mask')], uuidOf(`${identity} pad`)]
		]);
	}
	// The outline the check held copper against, as lines on the board's edge.
	layout.outline.forEach((point, index) => {
		const start = baseHalfBoardKicadPoint(point), end = baseHalfBoardKicadPoint(layout.outline[(index + 1) % layout.outline.length]);
		if (start[0] !== end[0] || start[1] !== end[1]) {
			items.push(['gr_line', ['start', ...start], ['end', ...end], stroke(EDGE_WIDTH), ['layer', q('Edge.Cuts')], uuidOf(`edge ${index}`)]);
		}
	});
	for (const net of copper.nets) {
		// Copper the router said is of no net of the board is copper of KiCad's net 0.
		const number = numberOfNet.get(net.net) ?? 0;
		net.traces.forEach((trace, traceIndex) => {
			for (let k = 1; k < trace.points.length; k++) {
				const start = baseHalfBoardKicadPoint(trace.points[k - 1]), end = baseHalfBoardKicadPoint(trace.points[k]);
				if (start[0] !== end[0] || start[1] !== end[1]) {
					items.push(['segment', ['start', ...start], ['end', ...end], ['width', roundBaseHalfBoardNumber(trace.width)], ['layer', q(trace.side === 'top' ? 'F.Cu' : 'B.Cu')], ['net', number], uuidOf(`net ${net.net} trace ${traceIndex} ${k}`)]);
				}
			}
		});
		net.vias.forEach((via, viaIndex) => {
			items.push(['via', at(baseHalfBoardKicadPoint(via.at)), ['size', roundBaseHalfBoardNumber(via.pad)], ['drill', roundBaseHalfBoardNumber(via.drill)], ['layers', q('F.Cu'), q('B.Cu')], ['net', number], uuidOf(`net ${net.net} via ${viaIndex}`)]);
		});
	}
	(layout.pours ?? []).forEach((pour, index) => items.push(zoneOf(pour, index, layout, copper, numberOfNet)));
	return `${writeBaseHalfBoardSexp(items)}\n`;
}

/**
 * A pour as KiCad's zone (Boards, "A KiCad board"): its net, its layers, its
 * settings, a priority by its place in the list, the first the highest, its
 * outline, and BaseHalf's copper of it as the zone's fill, each island one
 * ring with its holes joined to its outline, as KiCad keeps a fill.
 */
function zoneOf(pour: IBaseHalfBoardLaidPour, index: number, layout: IBaseHalfBoardLayout, copper: IBaseHalfBoardCopper, numberOfNet: ReadonlyMap<string, number>): BaseHalfBoardSexpValue[] {
	const layer = (side: BaseHalfBoardSide) => q(side === 'top' ? 'F.Cu' : 'B.Cu');
	const thermal = pour.thermal ?? BASEHALF_BOARD_POUR_THERMAL;
	const priority = (layout.pours?.length ?? 0) - 1 - index;
	const points = (ring: readonly BaseHalfBoardVec2[]) => ['pts', ...ring.map(point => ['xy', ...baseHalfBoardKicadPoint(point)])];
	const filled: BaseHalfBoardSexpValue[][] = [];
	for (const poured of copper.pours ?? []) {
		if (poured.pour === index) {
			for (const island of poured.islands) {
				filled.push(['filled_polygon', ['layer', layer(poured.side)], points(baseHalfBoardJoinedRing(island))]);
			}
		}
	}
	return [
		'zone',
		['net', numberOfNet.get(pour.net) ?? 0],
		['net_name', q(pour.net)],
		pour.sides.length > 1 ? ['layers', ...pour.sides.map(layer)] : ['layer', layer(pour.sides[0])],
		uuidOf(`pour ${index}`),
		['hatch', 'edge', 0.5],
		...(priority > 0 ? [['priority', priority]] : []),
		['connect_pads', ...(pour.thermal ? [] : ['yes']), ['clearance', roundBaseHalfBoardNumber(pour.clearance)]],
		['min_thickness', roundBaseHalfBoardNumber(pour.width)],
		['filled_areas_thickness', 'no'],
		['fill', 'yes', ['thermal_gap', roundBaseHalfBoardNumber(thermal.gap)], ['thermal_bridge_width', roundBaseHalfBoardNumber(thermal.width)]],
		['polygon', points(pour.outline ?? layout.outline)],
		...filled
	];
}

/** A value of JSON with the keys of every object in order, as KiCad writes its files of settings. */
function sorted(value: unknown): unknown {
	if (Array.isArray(value)) {
		return value.map(sorted);
	}
	if (value && typeof value === 'object') {
		return Object.fromEntries(Object.keys(value).sort().map(key => [key, sorted((value as Record<string, unknown>)[key])]));
	}
	return value;
}

/**
 * The KiCad project beside the board (Boards, "A KiCad board"): KiCad 8's
 * project with the board's rules as its design rules and its default net
 * class, so that KiCad's own check holds the board to them. `name` is the
 * name of the board file without its end.
 */
export function writeBaseHalfBoardKicadProject(board: IBaseHalfBoard, name: string): string {
	const { clearance, width, via, edge, holeGap } = board.rules;
	const least = board.nets.reduce((smallest, net) => Math.min(smallest, net.width), width);
	const mm = roundBaseHalfBoardNumber;
	const netClass = (className: string, trackWidth: number) => ({
		bus_width: 12, clearance: mm(clearance), diff_pair_gap: 0.25, diff_pair_via_gap: 0.25, diff_pair_width: 0.2, line_style: 0,
		microvia_diameter: 0.3, microvia_drill: 0.1, name: className, track_width: mm(trackWidth), via_diameter: mm(via[0]), via_drill: mm(via[1]), wire_width: 6
	});
	const classes = baseHalfBoardKicadNetClasses(board);
	const project = {
		board: {
			design_settings: {
				defaults: {},
				diff_pair_dimensions: [],
				drc_exclusions: [],
				meta: { filename: 'board_design_settings.json', version: 2 },
				rules: {
					min_clearance: mm(clearance),
					min_copper_edge_clearance: mm(edge),
					min_hole_clearance: mm(edge),
					// KiCad's own rule for the distance between the walls of two holes, which its check holds (D169).
					min_hole_to_hole: mm(holeGap),
					min_through_hole_diameter: mm(via[1]),
					min_track_width: mm(least),
					min_via_annular_width: mm((via[0] - via[1]) / 2),
					min_via_diameter: mm(via[0])
				},
				track_widths: [],
				via_dimensions: []
			}
		},
		boards: [],
		libraries: { pinned_footprint_libs: [], pinned_symbol_libs: [] },
		meta: { filename: `${name}${BASEHALF_BOARD_KICAD_PROJECT_SUFFIX}`, version: 1 },
		net_settings: {
			// The default net class with the board's rules and KiCad's own sizes of the rest; KiCad gives it the colours it gives any
			// class. Then a class for each width a net asks of its own, with its nets by the patterns of their names (D175).
			classes: [netClass('Default', width), ...classes.map(one => netClass(one.name, one.width))],
			meta: { version: 3 },
			net_colors: null,
			netclass_assignments: null,
			netclass_patterns: classes.flatMap(one => one.nets.map(net => ({ netclass: one.name, pattern: net })))
		},
		pcbnew: { page_layout_descr_file: '' },
		sheets: [],
		text_variables: {}
	};
	return `${JSON.stringify(sorted(project), undefined, 2)}\n`;
}

/** The end of the name of the file of KiCad's own rules beside a project, which KiCad reads with it. */
export const BASEHALF_BOARD_KICAD_RULES_SUFFIX = '.kicad_dru';

/**
 * The net classes of a board in KiCad (Boards, "A KiCad board", D175): one
 * for each width that a net asks other than the board's `width`, in the
 * order the nets first ask it, named for it, with its nets in the order of
 * the file. A board whose nets ask no width of their own has none.
 */
export function baseHalfBoardKicadNetClasses(board: IBaseHalfBoard): { readonly name: string; readonly width: number; readonly nets: readonly string[] }[] {
	const classes: { name: string; width: number; nets: string[] }[] = [];
	for (const net of board.nets) {
		const width = roundBaseHalfBoardNumber(net.width);
		if (width === roundBaseHalfBoardNumber(board.rules.width)) {
			continue;
		}
		let one = classes.find(each => each.width === width);
		if (!one) {
			one = { name: `Width ${width} mm`, width, nets: [] };
			classes.push(one);
		}
		one.nets.push(net.name);
	}
	return classes;
}

/**
 * KiCad's own rules beside the project: for a board whose nets ask widths of
 * their own (D175), for each net class a rule that holds a trace of it to
 * the class's width, which KiCad's check does not hold a trace to by its
 * class alone; and for each pad of `sides` (D177), a rule that gives it no
 * connection to the zones of that side's layer. Nothing for a board without
 * either.
 */
export function writeBaseHalfBoardKicadRules(board: IBaseHalfBoard, sides: readonly IBaseHalfBoardKicadSideRule[] = []): string | undefined {
	const classes = baseHalfBoardKicadNetClasses(board);
	if (classes.length === 0 && sides.length === 0) {
		return undefined;
	}
	const rules = [
		...classes.map(one => `(rule "${one.name}"\n\t(condition "A.NetClass == '${one.name}'")\n\t(constraint track_width (min ${one.width}mm)))`),
		...sides.map(one => {
			const layer = one.side === 'top' ? 'F.Cu' : 'B.Cu';
			return `(rule "No zone of ${layer} for ${one.part} ${one.pin}"\n\t(layer "${layer}")\n\t(condition "A.memberOfFootprint('${one.part}') && A.Pad_Number == '${one.pin}'")\n\t(constraint zone_connection none))`;
		})
	];
	return `(version 1)\n${rules.join('\n')}\n`;
}
