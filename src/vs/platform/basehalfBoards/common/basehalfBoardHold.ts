/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { IBaseHalfBoardCopper, IBaseHalfBoardRouteObstacle } from './basehalfBoardCopper.js';
import { BaseHalfBoardSide, BaseHalfBoardVec2 } from './basehalfBoardFormat.js';
import { BASEHALF_BOARD_TOLERANCE, IBaseHalfBoardBox, IBaseHalfBoardShape, baseHalfBoardBoxesNear, baseHalfBoardInsideGap, baseHalfBoardRoundedRect, baseHalfBoardShapeBox, baseHalfBoardShapeGap } from './basehalfBoardGeometry.js';
import { IBaseHalfBoardLayout, baseHalfBoardPadShape } from './basehalfBoardLayout.js';

/**
 * The copper the router drew, held to the board's rules before it is drawn
 * (docs/specs/boards.md, "Drawing the copper", D188). It measures what the
 * check measures of copper ("Building", step 4), with the same shapes, the
 * same distances, and the same tolerance, so that copper that breaks no rule
 * here is copper of which the check finds nothing.
 */

/** What a piece of drawn copper came too near, and what the router is given larger when its net is drawn again. */
export type BaseHalfBoardHeldThing =
	/** A pad of another net, or one that no net names: its place in the layout's `pads`. */
	| { readonly kind: 'pad'; readonly pad: number }
	/** The hole of a pad, which a via's hole came too near. */
	| { readonly kind: 'padHole'; readonly pad: number }
	/** A hole without copper: its place in the layout's `holes`. */
	| { readonly kind: 'hole'; readonly hole: number }
	| { readonly kind: 'edge' }
	/** Copper of another net that was drawn before: its key among what is kept (`baseHalfBoardCopperKey`). */
	| { readonly kind: 'kept'; readonly net: string; readonly key: string; readonly via: boolean }
	/** Copper laid before routing, the fanout of a carried net: its place among what is laid. */
	| { readonly kind: 'laid'; readonly net: string; readonly index: number; readonly via: boolean }
	/** Copper of another net drawn in the same turn: its key, which is its key among what is kept once it is kept. */
	| { readonly kind: 'drawn'; readonly net: string; readonly key: string; readonly via: boolean }
	/** The hole of another via of the same net drawn in the same turn. */
	| { readonly kind: 'ownVia' };

/** A rule that a piece of the drawn copper breaks. */
export interface IBaseHalfBoardBreak {
	/** The net whose drawn copper breaks it. */
	readonly net: string;
	/** The piece: a trace or a via of the net, by its place in the net's copper. */
	readonly piece: { readonly kind: 'trace' | 'via'; readonly index: number };
	readonly against: BaseHalfBoardHeldThing;
	/** How a finding names what it came near, as the check names it. */
	readonly label: string;
	/** The distance measured, less than 0 where the two reach into each other, and the distance the rule asks. */
	readonly gap: number;
	readonly asked: number;
	/** What the distance is called in a sentence: `gap`, `distance`, or `distance between holes`. */
	readonly distance: 'gap' | 'distance' | 'distance between holes';
	/** Where it is: the middle of the gap. */
	readonly at: BaseHalfBoardVec2;
	readonly side: BaseHalfBoardSide | undefined;
}

/** The key of a piece of a net's copper, which stays its own while the copper is kept. */
export function baseHalfBoardCopperKey(net: string, kind: 'trace' | 'via', index: number, segment = 0): string {
	return kind === 'via' ? `${net}|v${index}` : `${net}|t${index}|${segment}`;
}

/** One shape of copper or of a hole, with where it lies and what it is. */
interface IHeld {
	readonly shape: IBaseHalfBoardShape;
	readonly box: IBaseHalfBoardBox;
	readonly sides: readonly BaseHalfBoardSide[];
	/** Whose copper it is: a net, or a pad that no net names, which is its own. */
	readonly owner: string;
	readonly thing: BaseHalfBoardHeldThing;
	readonly label: string;
}

/** The shapes of a trace: each piece between two of its points, or one point. */
function traceShapes(points: readonly BaseHalfBoardVec2[], width: number): IBaseHalfBoardShape[] {
	return points.length === 1
		? [{ points: [points[0]], radius: width / 2 }]
		: points.slice(1).map((point, index) => ({ points: [points[index], point], radius: width / 2 }));
}

/** A grid of boxes, so that what lies near a shape is found without measuring everything. */
class Grid<T extends { readonly box: IBaseHalfBoardBox }> {
	private readonly cells = new Map<string, T[]>();
	constructor(private readonly size: number) { }
	private range(box: IBaseHalfBoardBox, reach: number): [number, number, number, number] {
		return [Math.floor((box.min[0] - reach) / this.size), Math.floor((box.min[1] - reach) / this.size), Math.floor((box.max[0] + reach) / this.size), Math.floor((box.max[1] + reach) / this.size)];
	}
	add(item: T): void {
		const [x0, y0, x1, y1] = this.range(item.box, 0);
		for (let x = x0; x <= x1; x++) {
			for (let y = y0; y <= y1; y++) {
				const key = `${x},${y}`;
				let cell = this.cells.get(key);
				if (!cell) {
					cell = [];
					this.cells.set(key, cell);
				}
				cell.push(item);
			}
		}
	}
	/** What may lie within `reach` of a box, each once, in the order it was added. */
	near(box: IBaseHalfBoardBox, reach: number, order: (item: T) => number): T[] {
		const [x0, y0, x1, y1] = this.range(box, reach);
		const found = new Set<T>();
		for (let x = x0; x <= x1; x++) {
			for (let y = y0; y <= y1; y++) {
				for (const item of this.cells.get(`${x},${y}`) ?? []) {
					if (baseHalfBoardBoxesNear(box, item.box, reach)) {
						found.add(item);
					}
				}
			}
		}
		return [...found].sort((a, b) => order(a) - order(b));
	}
}

/**
 * The rules that the copper `drawn` breaks against everything else on the
 * board: the pads, the board's edge and its holes, the copper `kept` from
 * before, the copper `laid` before routing, and the other nets of `drawn`.
 * Each trace is held as it is, so the copper is made as wide as its nets ask
 * before it is held. The breaks are in the order of the drawn copper.
 */
export function holdBaseHalfBoardCopper(layout: IBaseHalfBoardLayout, drawn: IBaseHalfBoardCopper, kept: IBaseHalfBoardCopper, laid: readonly IBaseHalfBoardRouteObstacle[]): IBaseHalfBoardBreak[] {
	const { clearance, edge, holeGap } = layout.rules;
	const tolerance = BASEHALF_BOARD_TOLERANCE;
	const both: readonly BaseHalfBoardSide[] = ['top', 'bottom'];

	// --- what the drawn copper is held against: its copper, and its holes
	const fixed: IHeld[] = [];
	const add = (list: IHeld[], held: Omit<IHeld, 'box'>) => list.push({ ...held, box: baseHalfBoardShapeBox(held.shape) });
	layout.pads.forEach((pad, index) => {
		add(fixed, { shape: baseHalfBoardPadShape(pad), sides: pad.sides, owner: pad.net ?? `pad ${pad.part}.${pad.pin}`, thing: { kind: 'pad', pad: index }, label: `the pad ${pad.name}` });
	});
	for (const net of kept.nets) {
		net.traces.forEach((trace, index) => traceShapes(trace.points, trace.width).forEach((shape, segment) => {
			add(fixed, { shape, sides: [trace.side], owner: net.net, thing: { kind: 'kept', net: net.net, key: baseHalfBoardCopperKey(net.net, 'trace', index, segment), via: false }, label: `a trace of the net "${net.net}"` });
		}));
		net.vias.forEach((via, index) => {
			add(fixed, { shape: { points: [via.at], radius: via.pad / 2 }, sides: both, owner: net.net, thing: { kind: 'kept', net: net.net, key: baseHalfBoardCopperKey(net.net, 'via', index), via: true }, label: `a via of the net "${net.net}"` });
		});
	}
	laid.forEach((obstacle, index) => {
		const via = obstacle.side === undefined;
		add(fixed, { shape: obstacle.shape, sides: obstacle.side ? [obstacle.side] : both, owner: obstacle.net, thing: { kind: 'laid', net: obstacle.net, index, via }, label: `${via ? 'a via' : 'a trace'} of the net "${obstacle.net}"` });
	});
	const holes: IHeld[] = [];
	layout.holes.forEach((hole, index) => {
		add(holes, { shape: { points: [hole.at], radius: hole.diameter / 2 }, sides: both, owner: '', thing: { kind: 'hole', hole: index }, label: hole.part === undefined ? `the hole "${hole.name}"` : `a hole of "${hole.part}"` });
	});
	// The drilled holes a via's hole keeps `holeGap` from: those of pads, of the vias kept and laid, and those without copper.
	const drills: IHeld[] = [];
	layout.pads.forEach((pad, index) => {
		if (pad.drill) {
			add(drills, { shape: baseHalfBoardRoundedRect(pad.at, pad.drill, Math.min(pad.drill[0], pad.drill[1]) / 2, pad.rotate), sides: both, owner: pad.net ?? '', thing: { kind: 'padHole', pad: index }, label: `the hole of the pad ${pad.name}` });
		}
	});
	for (const net of kept.nets) {
		net.vias.forEach((via, index) => {
			add(drills, { shape: { points: [via.at], radius: via.drill / 2 }, sides: both, owner: net.net, thing: { kind: 'kept', net: net.net, key: baseHalfBoardCopperKey(net.net, 'via', index), via: true }, label: `the hole of a via of the net "${net.net}"` });
		});
	}
	for (const held of holes) {
		drills.push(held);
	}
	const fixedGrid = new Grid<IHeld>(2);
	fixed.forEach(held => fixedGrid.add(held));
	const holeGrid = new Grid<IHeld>(2);
	holes.forEach(held => holeGrid.add(held));
	const drillGrid = new Grid<IHeld>(2);
	drills.forEach(held => drillGrid.add(held));
	const orderOf = new Map<IHeld, number>();
	[...fixed, ...holes, ...drills].forEach((held, index) => orderOf.set(held, index));
	const order = (held: IHeld) => orderOf.get(held) ?? 0;

	// --- the drawn copper, piece by piece
	interface IDrawn extends IHeld {
		readonly net: string;
		readonly piece: IBaseHalfBoardBreak['piece'];
		readonly drill?: IBaseHalfBoardShape;
		readonly order: number;
	}
	const pieces: IDrawn[] = [];
	for (const net of drawn.nets) {
		net.traces.forEach((trace, index) => traceShapes(trace.points, trace.width).forEach((shape, segment) => {
			pieces.push({ shape, box: baseHalfBoardShapeBox(shape), sides: [trace.side], owner: net.net, net: net.net, piece: { kind: 'trace', index }, thing: { kind: 'drawn', net: net.net, key: baseHalfBoardCopperKey(net.net, 'trace', index, segment), via: false }, label: `a trace of the net "${net.net}"`, order: pieces.length });
		}));
		net.vias.forEach((via, index) => {
			const shape: IBaseHalfBoardShape = { points: [via.at], radius: via.pad / 2 };
			pieces.push({ shape, box: baseHalfBoardShapeBox(shape), sides: both, owner: net.net, net: net.net, piece: { kind: 'via', index }, thing: { kind: 'drawn', net: net.net, key: baseHalfBoardCopperKey(net.net, 'via', index), via: true }, label: `a via of the net "${net.net}"`, drill: { points: [via.at], radius: via.drill / 2 }, order: pieces.length });
		});
	}
	const drawnGrid = new Grid<IDrawn>(2);
	pieces.forEach(piece => drawnGrid.add(piece));

	const breaks: IBaseHalfBoardBreak[] = [];
	const broke = (piece: IDrawn, against: BaseHalfBoardHeldThing, label: string, gap: number, asked: number, distance: IBaseHalfBoardBreak['distance'], at: BaseHalfBoardVec2, side: BaseHalfBoardSide | undefined) => {
		breaks.push({ net: piece.net, piece: piece.piece, against, label, gap, asked, distance, at, side });
	};
	for (const piece of pieces) {
		// Copper of other nets and pads of other nets: `clearance`, on a side they share.
		for (const other of fixedGrid.near(piece.box, clearance + tolerance, order)) {
			const side = piece.sides.find(one => other.sides.includes(one));
			if (!side || other.owner === piece.owner) {
				continue;
			}
			const gap = baseHalfBoardShapeGap(piece.shape, other.shape);
			if (gap.gap < clearance - tolerance) {
				broke(piece, other.thing, other.label, gap.gap, clearance, 'gap', gap.at, side);
			}
		}
		for (const other of drawnGrid.near(piece.box, clearance + tolerance, one => one.order)) {
			// Each pair of the same turn once: the later piece is held against the earlier.
			if (other.order >= piece.order || other.owner === piece.owner) {
				continue;
			}
			const side = piece.sides.find(one => other.sides.includes(one));
			if (!side) {
				continue;
			}
			const gap = baseHalfBoardShapeGap(piece.shape, other.shape);
			if (gap.gap < clearance - tolerance) {
				broke(piece, other.thing, other.label, gap.gap, clearance, 'gap', gap.at, side);
				broke(other, piece.thing, piece.label, gap.gap, clearance, 'gap', gap.at, side);
			}
		}
		// The board's edge and the holes without copper: `edge`.
		const inside = baseHalfBoardInsideGap(piece.shape, layout.outline);
		if (inside.gap < edge - tolerance) {
			broke(piece, { kind: 'edge' }, 'the board\'s edge', inside.gap, edge, 'distance', inside.at, piece.sides.length === 1 ? piece.sides[0] : undefined);
		}
		for (const hole of holeGrid.near(piece.box, edge + tolerance, order)) {
			const gap = baseHalfBoardShapeGap(piece.shape, hole.shape);
			if (gap.gap < edge - tolerance) {
				broke(piece, hole.thing, hole.label, gap.gap, edge, 'distance', gap.gap < 0 ? hole.shape.points[0] : gap.at, piece.sides.length === 1 ? piece.sides[0] : undefined);
			}
		}
		// The hole of a via: `holeGap` from every other drilled hole, wall to wall.
		if (piece.drill) {
			const box = baseHalfBoardShapeBox(piece.drill);
			for (const other of drillGrid.near(box, holeGap + tolerance, order)) {
				const gap = baseHalfBoardShapeGap(piece.drill, other.shape);
				if (gap.gap < holeGap - tolerance) {
					broke(piece, other.thing, other.label, gap.gap, holeGap, 'distance between holes', gap.at, undefined);
				}
			}
			for (const other of drawnGrid.near(box, holeGap + tolerance, one => one.order)) {
				if (!other.drill || other.order >= piece.order) {
					continue;
				}
				const gap = baseHalfBoardShapeGap(piece.drill, other.drill);
				if (gap.gap < holeGap - tolerance) {
					const thing: BaseHalfBoardHeldThing = other.net === piece.net ? { kind: 'ownVia' } : other.thing;
					const back: BaseHalfBoardHeldThing = other.net === piece.net ? { kind: 'ownVia' } : piece.thing;
					broke(piece, thing, `the hole of ${other.net === piece.net ? 'another via' : 'a via'} of the net "${other.net}"`, gap.gap, holeGap, 'distance between holes', gap.at, undefined);
					broke(other, back, `the hole of ${other.net === piece.net ? 'another via' : 'a via'} of the net "${piece.net}"`, gap.gap, holeGap, 'distance between holes', gap.at, undefined);
				}
			}
			for (const laidVia of fixedGrid.near(box, holeGap + tolerance, order)) {
				// A via laid before routing has a hole too: the fanout's vias are of the board's `via`.
				if (laidVia.thing.kind !== 'laid' || !laidVia.thing.via) {
					continue;
				}
				const drill: IBaseHalfBoardShape = { points: laidVia.shape.points, radius: layout.rules.via[1] / 2 };
				const gap = baseHalfBoardShapeGap(piece.drill, drill);
				if (gap.gap < holeGap - tolerance) {
					broke(piece, laidVia.thing, `the hole of a via of the net "${laidVia.thing.net}"`, gap.gap, holeGap, 'distance between holes', gap.at, undefined);
				}
			}
		}
	}
	// In the order of the drawn copper, each piece's breaks in the order they were found.
	const pieceOrder = new Map(pieces.map(piece => [`${piece.net}|${piece.piece.kind}|${piece.piece.index}`, piece.order]));
	return breaks
		.map((one, index) => ({ one, index, at: pieceOrder.get(`${one.net}|${one.piece.kind}|${one.piece.index}`) ?? 0 }))
		.sort((a, b) => a.at - b.at || a.index - b.index)
		.map(entry => entry.one);
}
