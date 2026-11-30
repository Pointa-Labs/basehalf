/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { IBaseHalfBoardCopper } from './basehalfBoardCopper.js';
import { BaseHalfBoardSide, BaseHalfBoardVec2 } from './basehalfBoardFormat.js';
import { BASEHALF_BOARD_TOLERANCE, IBaseHalfBoardBox, IBaseHalfBoardGap, IBaseHalfBoardShape, baseHalfBoardBoxesNear, baseHalfBoardInsideGap, baseHalfBoardRoundedRect, baseHalfBoardShapeBox, baseHalfBoardShapeGap, roundBaseHalfBoardNumber } from './basehalfBoardGeometry.js';
import { IBaseHalfBoardLayout, baseHalfBoardPadShape } from './basehalfBoardLayout.js';
import { BaseHalfBoardPolygonSides } from './basehalfBoardPolygons.js';

/**
 * The check of a board (docs/specs/boards.md, "Building", step 4). It reads
 * the pads and the copper as geometry and trusts nothing about how the
 * copper was drawn: which pads are joined is worked out from the shapes that
 * touch, and every distance is measured.
 */

/**
 * What a finding is about, as the specification names the five parts of the
 * check, and `routed`, a net that the drawing of the copper could not route
 * within the rules (Boards, "Drawing the copper", D188).
 */
export type BaseHalfBoardFindingKind = 'routed' | 'connected' | 'clear' | 'wide' | 'inside' | 'parts';

export interface IBaseHalfBoardFinding {
	readonly kind: BaseHalfBoardFindingKind;
	/** The nets the finding is about. */
	readonly nets: readonly string[];
	/** The parts the finding is about. */
	readonly parts: readonly string[];
	/** Where on the board it is. */
	readonly at: BaseHalfBoardVec2;
	/** The side of the board it is on, or nothing for what goes through the board. */
	readonly side: BaseHalfBoardSide | undefined;
	readonly message: string;
}

export interface IBaseHalfBoardNetCheck {
	readonly name: string;
	/** Whether the pads of the net are joined by copper into one piece. */
	readonly connected: boolean;
	/** For a net that is not: its pins, in the groups that copper joins. */
	readonly pieces: readonly (readonly string[])[];
}

export interface IBaseHalfBoardCheck {
	readonly nets: readonly IBaseHalfBoardNetCheck[];
	readonly findings: readonly IBaseHalfBoardFinding[];
	/** The box around the copper of each side, pads and vias with it; nothing for a side without copper. */
	readonly extents: { readonly top: IBaseHalfBoardBox | undefined; readonly bottom: IBaseHalfBoardBox | undefined };
	/**
	 * For a board with pours: for each pour's copper, in the order of the
	 * copper's `pours`, the pads of its net that lie in it and that its copper
	 * does not touch, by their place in the layout's `pads`. No finding: the
	 * pad is joined by its net's traces, which `connected` holds.
	 */
	readonly pours?: readonly (readonly number[])[];
	/**
	 * For a board with pours: for each pour's copper, in the order of the
	 * copper's `pours`, the pads of its net that its copper touches, by their
	 * place in the layout's `pads`. The KiCad board gives every other pad of
	 * the net on the pour's side within its zone no connection to the zones
	 * (Boards, "A KiCad board").
	 */
	readonly joined?: readonly (readonly number[])[];
	/**
	 * For a board with a carried net: for each pour that carries its net, how
	 * the pads of the net are joined to its copper (Boards, "A net carried by
	 * its pour", D177). No finding either: a pad left alone, or an island
	 * cut off, leaves the net in pieces, which `connected` holds.
	 */
	readonly carried?: readonly IBaseHalfBoardCarriedCheck[];
}

/** How the pads of a carried net are joined to the copper of the pour that carries it, each pad by its place in the layout's `pads`. */
export interface IBaseHalfBoardCarriedCheck {
	/** The place of the pour's copper in the copper's `pours`. */
	readonly copper: number;
	/** The pads that the pour's copper touches. */
	readonly byPour: readonly number[];
	/** The pads joined to the pour's copper through other copper of the net: their vias. */
	readonly byVias: readonly number[];
	/** The pads that no copper joins to the pour's. */
	readonly alone: readonly number[];
	/**
	 * The islands of the pour that are not one piece with the rest of the
	 * net, its piece with the most pads: each by its place in the islands of
	 * the pour's copper, with the pads of the net in its piece.
	 */
	readonly apart: readonly { readonly island: number; readonly pads: readonly number[] }[];
}

/** One piece of copper: a pad, a trace, a via, or an island of a pour. */
interface IPiece {
	readonly kind: 'pad' | 'trace' | 'via' | 'pour';
	/** How a finding names the piece, at the start of a sentence. */
	readonly label: string;
	/** Whose copper the piece is said to be: a net, or, for a pad that no net names, the pad itself. */
	readonly owner: string;
	readonly net: string | undefined;
	readonly part: string | undefined;
	readonly sides: readonly BaseHalfBoardSide[];
	readonly shapes: readonly IBaseHalfBoardShape[];
	readonly boxes: readonly IBaseHalfBoardBox[];
	readonly box: IBaseHalfBoardBox;
	/** Whether the piece may lie at or over the board's edge: a pad of a part that hangs over it. */
	readonly overEdge: boolean;
	/** The place of the layout's pad, for a pad. */
	readonly pad: number | undefined;
	/** For an island of a pour: the area it is, with its holes, and the place of its pour's copper in the copper's `pours`. */
	readonly island?: { readonly sides: BaseHalfBoardPolygonSides; readonly copper: number };
	/** The gap the piece asks of copper of other nets: the board's, or a pour's own. */
	readonly clearance: number;
	/** The distance the piece asks of the board's edge and of a hole. */
	readonly edge: number;
}

function boxAround(boxes: readonly IBaseHalfBoardBox[]): IBaseHalfBoardBox {
	return {
		min: [Math.min(...boxes.map(box => box.min[0])), Math.min(...boxes.map(box => box.min[1]))],
		max: [Math.max(...boxes.map(box => box.max[0])), Math.max(...boxes.map(box => box.max[1]))]
	};
}

function piece(fields: Omit<IPiece, 'boxes' | 'box'>): IPiece {
	const boxes = fields.shapes.map(baseHalfBoardShapeBox);
	return { ...fields, boxes, box: fields.island ? fields.island.sides.box : boxAround(boxes) };
}

/** The least gap between two pieces, among those of their shapes that may come within `reach`. */
function pieceGap(a: IPiece, b: IPiece, reach: number): IBaseHalfBoardGap | undefined {
	// An island of a pour is the area it is: what lies wholly within it touches it, as what crosses its sides does.
	if (a.island && b.island) {
		return a.island.sides.gapTo(b.island.sides, reach);
	}
	if (a.island || b.island) {
		const [island, other] = a.island ? [a.island, b] : [b.island!, a];
		let nearest: IBaseHalfBoardGap | undefined;
		for (const shape of other.shapes) {
			const gap = island.sides.gap(shape, reach);
			if (gap && (!nearest || gap.gap < nearest.gap)) {
				nearest = gap;
			}
		}
		return nearest;
	}
	let least: IBaseHalfBoardGap | undefined;
	for (let i = 0; i < a.shapes.length; i++) {
		for (let j = 0; j < b.shapes.length; j++) {
			if (!baseHalfBoardBoxesNear(a.boxes[i], b.boxes[j], reach)) {
				continue;
			}
			const gap = baseHalfBoardShapeGap(a.shapes[i], b.shapes[j]);
			if (!least || gap.gap < least.gap) {
				least = gap;
			}
		}
	}
	return least;
}

/** A length as a message prints it: in millimetres, to the thousandth. */
function mm(value: number): string {
	return `${Number(Math.max(0, value).toFixed(3))} mm`;
}

function place(at: BaseHalfBoardVec2): BaseHalfBoardVec2 {
	return [Number(at[0].toFixed(3)), Number(at[1].toFixed(3))];
}

function lower(label: string): string {
	return label.charAt(0).toLowerCase() + label.slice(1);
}

export function checkBaseHalfBoard(layout: IBaseHalfBoardLayout, copper: IBaseHalfBoardCopper): IBaseHalfBoardCheck {
	const { clearance, edge } = layout.rules;
	const tolerance = BASEHALF_BOARD_TOLERANCE;
	const partOfPad = new Map<number, { readonly overEdge: boolean }>();
	for (const part of layout.parts) {
		for (const pad of part.pads) {
			partOfPad.set(pad, part);
		}
	}

	// --- the pieces of copper
	const pieces: IPiece[] = [];
	layout.pads.forEach((pad, index) => {
		pieces.push(piece({
			kind: 'pad', label: `The pad ${pad.name}`, owner: pad.net ?? `pad ${pad.part}.${pad.pin}`, net: pad.net, part: pad.part,
			sides: pad.sides, shapes: [baseHalfBoardPadShape(pad)], overEdge: partOfPad.get(index)?.overEdge ?? false, pad: index, clearance, edge
		}));
	});
	const widthOfNet = new Map(layout.nets.map(net => [net.name, net.width]));
	const findings: IBaseHalfBoardFinding[] = [];
	const narrow: IBaseHalfBoardFinding[] = [];
	for (const net of copper.nets) {
		for (const trace of net.traces) {
			if (trace.points.length === 0) {
				continue;
			}
			const shapes: IBaseHalfBoardShape[] = trace.points.length === 1
				? [{ points: [trace.points[0]], radius: trace.width / 2 }]
				: trace.points.slice(1).map((point, index) => ({ points: [trace.points[index], point], radius: trace.width / 2 }));
			pieces.push(piece({ kind: 'trace', label: `A trace of the net "${net.net}"`, owner: net.net, net: net.net, part: undefined, sides: [trace.side], shapes, overEdge: false, pad: undefined, clearance, edge }));
			const asked = widthOfNet.get(net.net) ?? layout.rules.width;
			if (trace.width < asked - tolerance) {
				narrow.push({
					kind: 'wide', nets: [net.net], parts: [], at: place(trace.points[0]), side: trace.side,
					message: `A trace of the net "${net.net}" is ${mm(trace.width)} wide; its net asks for ${mm(asked)}.`
				});
			}
		}
		for (const via of net.vias) {
			pieces.push(piece({ kind: 'via', label: `A via of the net "${net.net}"`, owner: net.net, net: net.net, part: undefined, sides: ['top', 'bottom'], shapes: [{ points: [via.at], radius: via.pad / 2 }], overEdge: false, pad: undefined, clearance, edge }));
		}
	}
	// Each island of a pour is a piece, which asks the pour's own clearance of copper of other nets, and the larger of
	// that and the board's `edge` of the edge and of a hole (Boards, "Pours").
	// The piece of each island of each pour's copper, by the place of the copper in `pours`.
	const islandPieces: number[][] = [];
	(copper.pours ?? []).forEach((poured, index) => {
		const pour = layout.pours?.[poured.pour];
		const asked = Math.max(clearance, pour?.clearance ?? clearance);
		islandPieces.push([]);
		for (const island of poured.islands) {
			const sides = new BaseHalfBoardPolygonSides(island);
			islandPieces[index].push(pieces.length);
			pieces.push(piece({
				kind: 'pour', label: `The pour of the net "${poured.net}"`, owner: poured.net, net: poured.net, part: undefined, sides: [poured.side],
				shapes: sides.sides.map(side => side.shape), overEdge: false, pad: undefined, island: { sides, copper: index }, clearance: asked, edge: Math.max(edge, asked)
			}));
		}
	});

	// --- which pieces touch, and which come too near
	const group = pieces.map((_, index) => index);
	const find = (index: number): number => {
		while (group[index] !== index) {
			group[index] = group[group[index]];
			index = group[index];
		}
		return index;
	};
	interface INear { readonly a: number; readonly b: number; readonly gap: IBaseHalfBoardGap; readonly side: BaseHalfBoardSide; readonly asked: number }
	const touching: INear[] = [];
	const near: INear[] = [];
	// The pads each pour's copper touches, by the place of its copper in `pours`.
	const joined = new Map<number, Set<number>>();
	for (let a = 0; a < pieces.length; a++) {
		for (let b = a + 1; b < pieces.length; b++) {
			const side = pieces[a].sides.find(one => pieces[b].sides.includes(one));
			const asked = Math.max(pieces[a].clearance, pieces[b].clearance);
			const reach = asked + tolerance;
			if (!side || !baseHalfBoardBoxesNear(pieces[a].box, pieces[b].box, reach)) {
				continue;
			}
			const gap = pieceGap(pieces[a], pieces[b], reach);
			if (!gap) {
				continue;
			}
			if (gap.gap <= tolerance) {
				group[find(a)] = find(b);
				if (pieces[a].owner !== pieces[b].owner) {
					touching.push({ a, b, gap, side, asked });
				}
				for (const [island, pad] of [[pieces[a], pieces[b]], [pieces[b], pieces[a]]] as const) {
					if (island.island && pad.pad !== undefined) {
						let pads = joined.get(island.island.copper);
						if (!pads) {
							pads = new Set();
							joined.set(island.island.copper, pads);
						}
						pads.add(pad.pad);
					}
				}
			} else if (gap.gap < asked - tolerance && pieces[a].owner !== pieces[b].owner && !(pieces[a].kind === 'pad' && pieces[b].kind === 'pad')) {
				near.push({ a, b, gap, side, asked });
			}
		}
	}

	// --- connected: the pads of each net are in one group
	const nets: IBaseHalfBoardNetCheck[] = layout.nets.map(net => {
		const groups = new Map<number, number[]>();
		for (const pad of net.pads) {
			const root = find(pad);
			let members = groups.get(root);
			if (!members) {
				members = [];
				groups.set(root, members);
			}
			members.push(pad);
		}
		if (groups.size <= 1) {
			return { name: net.name, connected: true, pieces: [] };
		}
		const apart = [...groups.values()];
		// A pin on several pads that the copper parts is named with each of its pads, so that the pad cut off is seen (D195).
		const split = new Set([...new Set(net.pads.map(pad => layout.pads[pad].name))].filter(name => apart.filter(members => members.some(pad => layout.pads[pad].name === name)).length > 1));
		const names = apart.map(members => [...new Set(members.map(pad => split.has(layout.pads[pad].name) ? `${layout.pads[pad].name} (pad ${layout.pads[pad].pin})` : layout.pads[pad].name))]);
		findings.push({
			kind: 'connected', nets: [net.name], parts: [...new Set(apart.slice(1).flat().map(pad => layout.pads[pad].part))], at: place(layout.pads[apart[1][0]].at), side: undefined,
			message: `The net "${net.name}" is in ${apart.length} pieces that no copper joins: ${names.map(group => group.join(', ')).join(' | ')}.`
		});
		return { name: net.name, connected: false, pieces: names };
	});

	// --- clear: copper of two nets, and copper and a pad of another net
	const about = (a: IPiece, b: IPiece) => ({
		nets: [...new Set([a.net, b.net].filter((net): net is string => net !== undefined))],
		parts: [...new Set([a.part, b.part].filter((part): part is string => part !== undefined))]
	});
	const sideWords = (side: BaseHalfBoardSide) => side === 'top' ? 'on the top' : 'on the bottom';
	for (const pair of touching) {
		const a = pieces[pair.a], b = pieces[pair.b];
		findings.push({
			kind: 'clear', ...about(a, b), at: place(pair.gap.at), side: pair.side,
			message: `${a.label} touches ${lower(b.label)} ${sideWords(pair.side)}${a.net === undefined || b.net === undefined ? ', which is in no net' : ''}.`
		});
	}
	for (const pair of near) {
		// Copper of one piece is not too near itself, whatever it is said to be of.
		if (find(pair.a) === find(pair.b)) {
			continue;
		}
		const a = pieces[pair.a], b = pieces[pair.b];
		findings.push({
			kind: 'clear', ...about(a, b), at: place(pair.gap.at), side: pair.side,
			message: `${a.label} is ${mm(pair.gap.gap)} from ${lower(b.label)} ${sideWords(pair.side)}; the least gap is ${mm(pair.asked)}.`
		});
	}

	// --- wide
	findings.push(...narrow);

	// --- inside: away from the outline and from every hole
	for (const one of pieces) {
		if (!one.overEdge) {
			let least: IBaseHalfBoardGap | undefined;
			for (const shape of one.shapes) {
				const gap = baseHalfBoardInsideGap(shape, layout.outline);
				if (!least || gap.gap < least.gap) {
					least = gap;
				}
			}
			if (least && least.gap < one.edge - tolerance) {
				findings.push({
					kind: 'inside', nets: one.net === undefined ? [] : [one.net], parts: one.part === undefined ? [] : [one.part], at: place(least.at), side: one.sides.length === 1 ? one.sides[0] : undefined,
					message: least.gap < -tolerance
						? `${one.label} reaches over the board's edge.`
						: `${one.label} is ${mm(least.gap)} from the board's edge; the least distance is ${mm(one.edge)}.`
				});
			}
		}
		for (const hole of layout.holes) {
			// A pad and a hole of one footprint are where their footprint has them.
			if (hole.part !== undefined && hole.part === one.part) {
				continue;
			}
			const shape: IBaseHalfBoardShape = { points: [hole.at], radius: hole.diameter / 2 };
			const gap = pieceGap(one, piece({ kind: 'via', label: '', owner: '', net: undefined, part: undefined, sides: [], shapes: [shape], overEdge: false, pad: undefined, clearance, edge }), one.edge + tolerance);
			if (gap && gap.gap < one.edge - tolerance) {
				const name = hole.part === undefined ? `the hole "${hole.name}"` : `a hole of "${hole.part}"`;
				findings.push({
					kind: 'inside', nets: one.net === undefined ? [] : [one.net], parts: [...new Set([one.part, hole.part].filter((part): part is string => part !== undefined))], at: place(gap.gap < 0 ? hole.at : gap.at), side: one.sides.length === 1 ? one.sides[0] : undefined,
					message: gap.gap < -tolerance
						? `${one.label} lies over ${name}.`
						: `${one.label} is ${mm(gap.gap)} from ${name}; the least distance is ${mm(one.edge)}.`
				});
			}
		}
	}

	// --- inside: no two drilled holes nearer each other than `holeGap`, wall to wall (D169)
	findings.push(...holesTooNear(layout, copper));

	// --- parts: none in another's place, none over the edge
	const bodies = layout.parts.map(part => {
		const shape: IBaseHalfBoardShape = { points: part.body, radius: 0 };
		return { part, shape, box: baseHalfBoardShapeBox(shape) };
	});
	for (let a = 0; a < bodies.length; a++) {
		for (let b = a + 1; b < bodies.length; b++) {
			if (bodies[a].part.side !== bodies[b].part.side || !baseHalfBoardBoxesNear(bodies[a].box, bodies[b].box, 0)) {
				continue;
			}
			if (sharesGround(bodies[a].part.body, bodies[b].part.body)) {
				findings.push({
					kind: 'parts', nets: [], parts: [bodies[a].part.name, bodies[b].part.name], at: place(baseHalfBoardShapeGap(bodies[a].shape, bodies[b].shape).at), side: bodies[a].part.side,
					message: `"${bodies[a].part.name}" and "${bodies[b].part.name}" stand in each other's place ${sideWords(bodies[a].part.side)}.`
				});
			}
		}
	}
	for (const body of bodies) {
		if (body.part.overEdge) {
			continue;
		}
		const gap = baseHalfBoardInsideGap(body.shape, layout.outline);
		if (gap.gap < -tolerance) {
			findings.push({
				kind: 'parts', nets: [], parts: [body.part.name], at: place(gap.at), side: body.part.side,
				message: `"${body.part.name}" stands over the board's edge, and its footprint does not say that it hangs over it.`
			});
		}
	}

	// --- where the copper of each side lies
	const extent = (side: BaseHalfBoardSide) => {
		const boxes = pieces.filter(one => one.sides.includes(side)).map(one => one.box);
		if (boxes.length === 0) {
			return undefined;
		}
		const box = boxAround(boxes);
		return { min: [roundBaseHalfBoardNumber(box.min[0]), roundBaseHalfBoardNumber(box.min[1])] as const, max: [roundBaseHalfBoardNumber(box.max[0]), roundBaseHalfBoardNumber(box.max[1])] as const };
	};
	// The pads of a pour's net that lie in it and that its copper does not touch: what the report says of each pour.
	const unreached = copper.pours?.map((poured, index) => poured.pads.filter(pad => !joined.get(index)?.has(pad)));
	// How the pads of each carried net are joined to the pour that carries it (D177).
	const carried: IBaseHalfBoardCarriedCheck[] = [];
	(copper.pours ?? []).forEach((poured, index) => {
		if (!layout.pours?.[poured.pour]?.carries) {
			return;
		}
		const pads = layout.nets.find(net => net.name === poured.net)?.pads ?? [];
		const touched = joined.get(index) ?? new Set<number>();
		const roots = new Set(islandPieces[index].map(one => find(one)));
		// The piece of the net with the most pads is the rest of it; of two with as many, the one of the earlier pad.
		const sizes = new Map<number, number>();
		for (const pad of pads) {
			sizes.set(find(pad), (sizes.get(find(pad)) ?? 0) + 1);
		}
		let main: number | undefined;
		for (const pad of pads) {
			const root = find(pad);
			if (main === undefined || sizes.get(root)! > sizes.get(main)!) {
				main = root;
			}
		}
		const apart: { island: number; pads: number[] }[] = [];
		islandPieces[index].forEach((one, island) => {
			const root = find(one);
			const piecePads = pads.filter(pad => find(pad) === root);
			if (root !== main && piecePads.length > 0) {
				apart.push({ island, pads: piecePads });
			}
		});
		carried.push({
			copper: index,
			byPour: pads.filter(pad => touched.has(pad)),
			byVias: pads.filter(pad => !touched.has(pad) && roots.has(find(pad))),
			alone: pads.filter(pad => !roots.has(find(pad))),
			apart
		});
	});
	// The pads of each pour's net that its copper touches.
	const touchedPads = copper.pours?.map((poured, index) => {
		const pads = layout.nets.find(net => net.name === poured.net)?.pads ?? [];
		return pads.filter(pad => joined.get(index)?.has(pad));
	});
	return {
		nets, findings, extents: { top: extent('top'), bottom: extent('bottom') },
		...unreached ? { pours: unreached } : {}, ...touchedPads ? { joined: touchedPads } : {}, ...carried.length > 0 ? { carried } : {}
	};
}

/** A hole drilled through the board, as the distance between holes is measured. */
interface IDrilledHole {
	/** How a finding names the hole, at the start of a sentence. */
	readonly label: string;
	/** How a finding names the hole after another that it names the same: the hole of another via of one net. */
	readonly again?: string;
	readonly net: string | undefined;
	/** The part whose footprint has the hole, or nothing for a via and a hole of the board. */
	readonly part: string | undefined;
	readonly shape: IBaseHalfBoardShape;
	readonly box: IBaseHalfBoardBox;
}

/**
 * Every two drilled holes that are nearer each other than the rules'
 * `holeGap`, wall to wall, as findings of `inside` (Boards, "Building", step
 * 4, D169): the holes of vias and of pads, and those without copper. Two
 * holes of one footprint are where its maker drew them, and are not held
 * against each other.
 */
function holesTooNear(layout: IBaseHalfBoardLayout, copper: IBaseHalfBoardCopper): IBaseHalfBoardFinding[] {
	const least = layout.rules.holeGap;
	const tolerance = BASEHALF_BOARD_TOLERANCE;
	const drilled: IDrilledHole[] = [];
	const add = (hole: Omit<IDrilledHole, 'box'>) => drilled.push({ ...hole, box: baseHalfBoardShapeBox(hole.shape) });
	// The pads first and the vias next, as the pieces of copper are; the holes without copper last, as a finding of copper names them.
	for (const pad of layout.pads) {
		if (pad.drill) {
			// A round hole is a circle and a slot a rounded slot, turned with its pad.
			add({ label: `The hole of the pad ${pad.name}`, net: pad.net, part: pad.part, shape: baseHalfBoardRoundedRect(pad.at, pad.drill, Math.min(pad.drill[0], pad.drill[1]) / 2, pad.rotate) });
		}
	}
	for (const net of copper.nets) {
		for (const via of net.vias) {
			add({ label: `The hole of a via of the net "${net.net}"`, again: `the hole of another via of the net "${net.net}"`, net: net.net, part: undefined, shape: { points: [via.at], radius: via.drill / 2 } });
		}
	}
	for (const hole of layout.holes) {
		add({ label: hole.part === undefined ? `The hole "${hole.name}"` : `A hole of "${hole.part}"`, net: undefined, part: hole.part, shape: { points: [hole.at], radius: hole.diameter / 2 } });
	}
	const findings: IBaseHalfBoardFinding[] = [];
	for (let a = 0; a < drilled.length; a++) {
		for (let b = a + 1; b < drilled.length; b++) {
			const one = drilled[a], other = drilled[b];
			if ((one.part !== undefined && one.part === other.part) || !baseHalfBoardBoxesNear(one.box, other.box, least + tolerance)) {
				continue;
			}
			const gap = baseHalfBoardShapeGap(one.shape, other.shape);
			if (gap.gap >= least - tolerance) {
				continue;
			}
			const second = other.label === one.label && other.again ? other.again : lower(other.label);
			findings.push({
				kind: 'inside',
				nets: [...new Set([one.net, other.net].filter((net): net is string => net !== undefined))],
				parts: [...new Set([one.part, other.part].filter((part): part is string => part !== undefined))],
				at: place(gap.at), side: undefined,
				message: gap.gap < -tolerance
					? `${one.label} overlaps ${second}.`
					: `${one.label} is ${mm(gap.gap)} from ${second}; the least distance between holes is ${mm(least)}.`
			});
		}
	}
	return findings;
}

/**
 * Whether two outlines share ground: a corner of one, the middle of one of
 * its sides, or its own middle lies within the other, or their sides cross.
 * Outlines that only share a side or a corner do not, so that two parts
 * placed side by side are not in each other's place.
 */
function sharesGround(a: readonly BaseHalfBoardVec2[], b: readonly BaseHalfBoardVec2[]): boolean {
	if (a.length < 3 || b.length < 3) {
		return false;
	}
	const tolerance = BASEHALF_BOARD_TOLERANCE;
	const within = (point: BaseHalfBoardVec2, outline: readonly BaseHalfBoardVec2[]) => baseHalfBoardInsideGap({ points: [point], radius: 0 }, outline).gap > tolerance;
	const middle = (points: readonly BaseHalfBoardVec2[]): BaseHalfBoardVec2 => [points.reduce((sum, point) => sum + point[0], 0) / points.length, points.reduce((sum, point) => sum + point[1], 0) / points.length];
	// The middles of the sides find two outlines of one width, of which one is moved along the other.
	const marks = (points: readonly BaseHalfBoardVec2[]): BaseHalfBoardVec2[] => [...points, ...points.map((point, index) => middle([point, points[(index + 1) % points.length]])), middle(points)];
	if (marks(a).some(mark => within(mark, b)) || marks(b).some(mark => within(mark, a))) {
		return true;
	}
	// Two outlines may cross with no corner of either inside the other, as the bars of a plus sign do.
	const turn = (p: BaseHalfBoardVec2, q: BaseHalfBoardVec2, r: BaseHalfBoardVec2) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
	for (let i = 0; i < a.length; i++) {
		const a0 = a[i], a1 = a[(i + 1) % a.length];
		for (let j = 0; j < b.length; j++) {
			const b0 = b[j], b1 = b[(j + 1) % b.length];
			const d1 = turn(a0, a1, b0), d2 = turn(a0, a1, b1), d3 = turn(b0, b1, a0), d4 = turn(b0, b1, a1);
			if (((d1 > tolerance && d2 < -tolerance) || (d1 < -tolerance && d2 > tolerance)) && ((d3 > tolerance && d4 < -tolerance) || (d3 < -tolerance && d4 > tolerance))) {
				return true;
			}
		}
	}
	return false;
}
