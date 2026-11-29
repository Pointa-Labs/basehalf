/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { IBaseHalfBoardCopper, IBaseHalfBoardPourCopper } from './basehalfBoardCopper.js';
import { BaseHalfBoardSide, BaseHalfBoardVec2 } from './basehalfBoardFormat.js';
import { BASEHALF_BOARD_TOLERANCE, IBaseHalfBoardShape, baseHalfBoardRoundedRect, isInBaseHalfBoardPolygon } from './basehalfBoardGeometry.js';
import { IBaseHalfBoardLaidPour, IBaseHalfBoardLayout, IBaseHalfBoardPad, baseHalfBoardPadShape } from './basehalfBoardLayout.js';
import { BASEHALF_BOARD_ARC_OUTSIDE, BaseHalfBoardPolygonSides, BaseHalfBoardRegion, IBaseHalfBoardPolygonOperations, baseHalfBoardPolygonArea, baseHalfBoardRingCapsules, baseHalfBoardShapeRegions, isInBaseHalfBoardRegion, roundBaseHalfBoardRegion } from './basehalfBoardPolygons.js';

/**
 * How the pours of a board are made (docs/specs/boards.md, "Pours", "How a
 * pour is made"): after routing, from the routed copper, each pour on each of
 * its sides in the order of the file. Every step is an operation on polygons
 * that the engine gives; what is grown or shrunk is grown with a capsule
 * about each side, and what is round is a polygon that lies outside it.
 */

/**
 * How much less than half its least width a pour is shrunk to find its thin
 * parts. Grown back by half its width, its edges then lie outside the pour's
 * own by more than the polygons of round things lie outside them, so that
 * what is kept is the pour as it was, and a part of the least width stays.
 */
const THIN_MARGIN = 2 * BASEHALF_BOARD_ARC_OUTSIDE;

/** What a pour keeps clear of, and how far: copper of another net, a pad no net names, a hole, or the copper of an earlier pour of another net. */
type Kept =
	| { readonly shape: IBaseHalfBoardShape; readonly region?: undefined; readonly distance: number }
	| { readonly shape?: undefined; readonly region: BaseHalfBoardRegion; readonly sides: readonly BaseHalfBoardPolygonSides[]; readonly distance: number };

/** A side of a pour that was made, which the pours after it keep clear of, or join. */
interface IPoured {
	readonly pour: IBaseHalfBoardLaidPour;
	readonly copper: IBaseHalfBoardPourCopper;
	readonly sides: readonly BaseHalfBoardPolygonSides[];
}

/** The regions of what a pour keeps clear of, grown by its distance and by `grow` more. */
function keptRegions(kept: Kept, grow: number): BaseHalfBoardRegion[] {
	if (kept.shape) {
		return baseHalfBoardShapeRegions(kept.shape, kept.distance + grow);
	}
	return [kept.region, ...baseHalfBoardRingCapsules(kept.region, kept.distance + grow)];
}

/** Whether a polygon comes nearer to what a pour keeps clear of than the pour keeps. */
function comesNear(sides: BaseHalfBoardPolygonSides, kept: Kept): boolean {
	let least = Infinity;
	if (kept.shape) {
		least = sides.gap(kept.shape, kept.distance)?.gap ?? Infinity;
	} else {
		for (const other of kept.sides) {
			least = Math.min(least, sides.gapTo(other, kept.distance)?.gap ?? Infinity);
		}
	}
	return least < kept.distance - BASEHALF_BOARD_TOLERANCE;
}

/** How far a spoke reaches into its pad: within the pad, so that the two join by more than a touch. */
const SPOKE_INTO_PAD = 0.01;

/** A pad less `SPOKE_INTO_PAD` on every side, as regions that lie within it. */
function padWithin(pad: IBaseHalfBoardPad, polygons: IBaseHalfBoardPolygonOperations): BaseHalfBoardRegion[] {
	if (pad.corners) {
		const region: BaseHalfBoardRegion = [[pad.corners]];
		return [polygons.difference(region, ...baseHalfBoardRingCapsules(region, SPOKE_INTO_PAD))];
	}
	const size: BaseHalfBoardVec2 = [Math.max(0, pad.size[0] - 2 * SPOKE_INTO_PAD), Math.max(0, pad.size[1] - 2 * SPOKE_INTO_PAD)];
	return baseHalfBoardShapeRegions(baseHalfBoardRoundedRect(pad.at, size, Math.max(0, pad.round - SPOKE_INTO_PAD), pad.rotate), 0, true);
}

/** The shapes of the copper of a net on a side, which an island of its pour joins: its pads, its traces, and its vias. */
function copperOfNet(layout: IBaseHalfBoardLayout, copper: IBaseHalfBoardCopper, net: string, side: BaseHalfBoardSide): IBaseHalfBoardShape[] {
	const shapes: IBaseHalfBoardShape[] = [];
	for (const pad of layout.pads) {
		if (pad.net === net && pad.sides.includes(side)) {
			shapes.push(baseHalfBoardPadShape(pad));
		}
	}
	for (const drawn of copper.nets) {
		if (drawn.net !== net) {
			continue;
		}
		for (const trace of drawn.traces) {
			if (trace.side === side) {
				shapes.push(...traceShapes(trace));
			}
		}
		for (const via of drawn.vias) {
			shapes.push({ points: [via.at], radius: via.pad / 2 });
		}
	}
	return shapes;
}

function traceShapes(trace: { readonly points: readonly BaseHalfBoardVec2[]; readonly width: number }): IBaseHalfBoardShape[] {
	if (trace.points.length === 1) {
		return [{ points: [trace.points[0]], radius: trace.width / 2 }];
	}
	return trace.points.slice(1).map((point, index) => ({ points: [trace.points[index], point], radius: trace.width / 2 }));
}

/** Whether a pad is round: a circle, whose spokes go out at 45 degrees to its sides, as KiCad's do. */
export function isBaseHalfBoardPadRound(pad: IBaseHalfBoardPad): boolean {
	return !pad.corners && Math.abs(pad.size[0] - pad.size[1]) < 1e-9 && pad.round * 2 >= pad.size[0] - 1e-9;
}

/** The angle of a pad's first spoke, counter to the clock: along its own sides, and at 45 degrees to them for a round pad. */
export function baseHalfBoardSpokeAngle(pad: IBaseHalfBoardPad): number {
	return pad.rotate + (isBaseHalfBoardPadRound(pad) ? 45 : 0);
}

/**
 * The four spokes of a pad: rectangles from its middle out along each
 * direction, past the pad and its gap by half the pour's least width. A pad
 * whose spokes would be narrower than that width has none.
 */
function spokesOf(pad: IBaseHalfBoardPad, gap: number, width: number, least: number): { readonly shape: IBaseHalfBoardShape; readonly end: BaseHalfBoardVec2 }[] {
	const spoke = Math.min(width, pad.size[0], pad.size[1]);
	if (spoke < least - BASEHALF_BOARD_TOLERANCE) {
		return [];
	}
	const shape = baseHalfBoardPadShape(pad);
	const spokes: { shape: IBaseHalfBoardShape; end: BaseHalfBoardVec2 }[] = [];
	for (let k = 0; k < 4; k++) {
		const angle = (baseHalfBoardSpokeAngle(pad) + 90 * k) * Math.PI / 180;
		const direction: BaseHalfBoardVec2 = [Math.cos(angle), Math.sin(angle)];
		// How far the pad reaches from its middle that way.
		const reach = Math.max(...shape.points.map(point => (point[0] - pad.at[0]) * direction[0] + (point[1] - pad.at[1]) * direction[1])) + shape.radius;
		const length = reach + gap + least / 2;
		const end: BaseHalfBoardVec2 = [pad.at[0] + direction[0] * length, pad.at[1] + direction[1] * length];
		const across: BaseHalfBoardVec2 = [-direction[1] * spoke / 2, direction[0] * spoke / 2];
		spokes.push({
			shape: { points: [[pad.at[0] - across[0], pad.at[1] - across[1]], [end[0] - across[0], end[1] - across[1]], [end[0] + across[0], end[1] + across[1]], [pad.at[0] + across[0], pad.at[1] + across[1]]], radius: 0 },
			end
		});
	}
	return spokes;
}

/** A side of a pour, made from the routed copper and the pours before it. */
function pourSide(layout: IBaseHalfBoardLayout, copper: IBaseHalfBoardCopper, polygons: IBaseHalfBoardPolygonOperations, index: number, side: BaseHalfBoardSide, before: readonly IPoured[]): IPoured {
	const pour = layout.pours![index];
	const { net, clearance, thermal } = pour;
	const edge = Math.max(clearance, layout.rules.edge);
	const earlier = before.filter(one => one.copper.side === side);
	const ofNet = earlier.filter(one => one.copper.net === net);
	const board: BaseHalfBoardRegion = [[layout.outline]];
	const outline: BaseHalfBoardRegion | undefined = pour.outline ? [[pour.outline]] : undefined;

	/** The area the pour is poured in, shrunk by `grow`: within its outline and the board's edge, and outside the outline of an earlier pour of its net. */
	const within = (grow: number): BaseHalfBoardRegion => {
		const taken = ofNet.map(one => [[one.pour.outline ?? layout.outline]] as BaseHalfBoardRegion);
		let area = polygons.difference(board, ...baseHalfBoardRingCapsules(board, edge + grow), ...taken, ...grow > 0 ? taken.flatMap(region => baseHalfBoardRingCapsules(region, grow)) : []);
		if (outline && area.length > 0) {
			area = polygons.intersection(area, grow > 0 ? polygons.difference(outline, ...baseHalfBoardRingCapsules(outline, grow)) : outline);
		}
		return area;
	};
	const area = within(0);
	const nothing = (): IPoured => ({ pour, copper: { pour: index, net, side, islands: [], area: 0, removed: 0, pads: [] }, sides: [] });
	if (area.length === 0) {
		return nothing();
	}
	const areaSides = area.map(polygon => new BaseHalfBoardPolygonSides(polygon));
	const meetsArea = (shape: IBaseHalfBoardShape) => areaSides.some(sides => (sides.gap(shape, 0)?.gap ?? Infinity) < -BASEHALF_BOARD_TOLERANCE);

	// What the pour keeps clear of, on its side.
	const kept: Kept[] = [];
	for (const pad of layout.pads) {
		if (pad.sides.includes(side) && pad.net !== net) {
			kept.push({ shape: baseHalfBoardPadShape(pad), distance: clearance });
		}
	}
	for (const drawn of copper.nets) {
		if (drawn.net === net) {
			continue;
		}
		for (const trace of drawn.traces) {
			if (trace.side === side) {
				for (const shape of traceShapes(trace)) {
					kept.push({ shape, distance: clearance });
				}
			}
		}
		for (const via of drawn.vias) {
			kept.push({ shape: { points: [via.at], radius: via.pad / 2 }, distance: clearance });
		}
	}
	for (const hole of layout.holes) {
		kept.push({ shape: { points: [hole.at], radius: hole.diameter / 2 }, distance: edge });
	}
	for (const one of earlier) {
		if (one.copper.net !== net && one.copper.islands.length > 0) {
			kept.push({ region: one.copper.islands, sides: one.sides, distance: Math.max(clearance, one.pour.clearance) });
		}
	}

	// What the pour reaches, kept clear of everything else; then the pads of its net whose copper meets its area, with
	// the gap it leaves around each for a thermal. Of those, a pad that what it reaches touches, where a circle of the
	// pour's width fits, lies in the pour: one it joins. A pad the pour cannot come near, whose neighbours of other nets
	// take all the room around it, is not. Where a circle fits is what is left of the pour shrunk by half its width.
	const half = pour.width / 2;
	const shrunkArea = within(half - THIN_MARGIN);
	const reached = polygons.difference(area, ...kept.flatMap(one => keptRegions(one, 0)));
	const roomy = shrunkArea.length > 0 ? polygons.difference(shrunkArea, ...kept.flatMap(one => keptRegions(one, half - THIN_MARGIN))) : [];
	const roomySides = roomy.map(polygon => new BaseHalfBoardPolygonSides(polygon));
	const ringed: number[] = [];
	const joined: number[] = [];
	layout.pads.forEach((pad, padIndex) => {
		const shape = baseHalfBoardPadShape(pad);
		if (pad.net === net && pad.sides.includes(side) && meetsArea(shape)) {
			ringed.push(padIndex);
			if (roomySides.some(sides => (sides.gap(shape, half)?.gap ?? Infinity) <= half)) {
				joined.push(padIndex);
			}
		}
	});
	const gaps = thermal ? ringed.map(padIndex => ({ shape: baseHalfBoardPadShape(layout.pads[padIndex]), distance: thermal.gap })) : [];
	const clear = (grow: number) => [...kept.flatMap(one => keptRegions(one, grow)), ...gaps.flatMap(one => baseHalfBoardShapeRegions(one.shape, one.distance + grow))];
	const filled = gaps.length > 0 ? polygons.difference(reached, ...gaps.flatMap(one => baseHalfBoardShapeRegions(one.shape, one.distance))) : reached;

	// Thin parts: what is left of the pour shrunk by half its width, grown back, within the pour as it was.
	const shrunk = shrunkArea.length > 0 ? polygons.difference(shrunkArea, ...clear(half - THIN_MARGIN)) : [];
	let poured = shrunk.length > 0 ? polygons.intersection(polygons.union(shrunk, ...baseHalfBoardRingCapsules(shrunk, half)), filled) : [];

	// The spokes. A spoke is made where nothing the pour keeps clear of lies in its way and its end lies in the pour,
	// or in a spoke of another pad of the net whose end lies in it in turn, as KiCad joins two pads whose gaps meet.
	// A spoke begins a little within its pad, so that it joins the pad by more than a touch, and is copper of the pour
	// only outside that: the pad's own copper is the pad's.
	if (thermal && poured.length > 0) {
		const candidates = ringed.flatMap(padIndex => spokesOf(layout.pads[padIndex], thermal.gap, thermal.width, pour.width).map(spoke => ({ padIndex, ...spoke, inPour: isInBaseHalfBoardRegion(spoke.end, poured) })));
		const meeting = (spoke: typeof candidates[number]) => candidates.filter(other => other.padIndex !== spoke.padIndex && isInBaseHalfBoardPolygon(spoke.end, other.shape.points) && isInBaseHalfBoardPolygon(other.end, spoke.shape.points));
		const insides = new Map<number, BaseHalfBoardRegion[]>();
		const regions = new Map<typeof candidates[number], BaseHalfBoardRegion | undefined>();
		// The spoke's copper, or nothing where something the pour keeps clear of lies in its way.
		const clearOf = (spoke: typeof candidates[number]) => {
			if (!regions.has(spoke)) {
				let inside = insides.get(spoke.padIndex);
				if (!inside) {
					inside = padWithin(layout.pads[spoke.padIndex], polygons);
					insides.set(spoke.padIndex, inside);
				}
				const region = polygons.difference([[spoke.shape.points]], ...inside);
				const sides = region.map(polygon => new BaseHalfBoardPolygonSides(polygon));
				regions.set(spoke, kept.some(one => sides.some(spokeSides => comesNear(spokeSides, one))) ? undefined : region);
			}
			return regions.get(spoke);
		};
		// The spokes that can be made, each with those of other pads it meets where its own end is not in the pour.
		const made = new Map<typeof candidates[number], readonly (typeof candidates[number])[]>();
		for (const spoke of candidates) {
			const met = spoke.inPour ? [] : meeting(spoke);
			if ((spoke.inPour || met.length > 0) && clearOf(spoke) !== undefined) {
				made.set(spoke, met);
			}
		}
		// A pad is joined by two spokes or more, or by none, as KiCad's check asks (D175); a spoke that meets another pad's
		// stands while that pad keeps the spoke it meets. Taken away so until nothing changes.
		for (let changed = true; changed;) {
			changed = false;
			const counts = new Map<number, number>();
			for (const spoke of made.keys()) {
				counts.set(spoke.padIndex, (counts.get(spoke.padIndex) ?? 0) + 1);
			}
			for (const [spoke, met] of [...made]) {
				if (counts.get(spoke.padIndex) === 1 || (!spoke.inPour && !met.some(other => made.has(other)))) {
					made.delete(spoke);
					changed = true;
				}
			}
		}
		const spokes = [...made.keys()].map(spoke => clearOf(spoke)!);
		if (spokes.length > 0) {
			poured = polygons.intersection(polygons.union(poured, ...spokes), area);
		}
	}
	// A hole of a pad of its net goes through the pour too.
	const drills = layout.pads.filter(pad => pad.net === net && pad.drill).flatMap(pad => baseHalfBoardShapeRegions(baseHalfBoardRoundedRect(pad.at, pad.drill!, Math.min(pad.drill![0], pad.drill![1]) / 2, pad.rotate), 0));
	if (drills.length > 0 && poured.length > 0) {
		poured = polygons.difference(poured, ...drills);
	}

	// Islands: a piece that touches no copper of its net on its side is taken away.
	const own = copperOfNet(layout, copper, net, side);
	const islands = roundBaseHalfBoardRegion(poured);
	const keptIslands: typeof islands[number][] = [];
	const keptSides: BaseHalfBoardPolygonSides[] = [];
	for (const island of islands) {
		const sides = new BaseHalfBoardPolygonSides(island);
		const touches = own.some(shape => (sides.gap(shape, BASEHALF_BOARD_TOLERANCE)?.gap ?? Infinity) <= BASEHALF_BOARD_TOLERANCE)
			|| ofNet.some(one => one.sides.some(other => (sides.gapTo(other, BASEHALF_BOARD_TOLERANCE)?.gap ?? Infinity) <= BASEHALF_BOARD_TOLERANCE));
		if (touches) {
			keptIslands.push(island);
			keptSides.push(sides);
		}
	}
	const total = keptIslands.reduce((sum, island) => sum + baseHalfBoardPolygonArea(island), 0);
	return {
		pour,
		copper: { pour: index, net, side, islands: keptIslands, area: Number(total.toFixed(3)), removed: islands.length - keptIslands.length, pads: joined },
		sides: keptSides
	};
}

/**
 * The copper of a board's pours: each pour of the file on each of its sides,
 * the top before the bottom, in the order of the file. A board without pours
 * has none.
 */
export function pourBaseHalfBoard(layout: IBaseHalfBoardLayout, copper: IBaseHalfBoardCopper, polygons: IBaseHalfBoardPolygonOperations): IBaseHalfBoardPourCopper[] {
	const poured: IPoured[] = [];
	(layout.pours ?? []).forEach((pour, index) => {
		for (const side of pour.sides) {
			poured.push(pourSide(layout, copper, polygons, index, side, poured));
		}
	});
	return poured.map(one => one.copper);
}
