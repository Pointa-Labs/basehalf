/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { checkBaseHalfBoard } from './basehalfBoardCheck.js';
import { IBaseHalfBoardCopper, IBaseHalfBoardNetCopper, IBaseHalfBoardRouteObstacle, IBaseHalfBoardTrace, IBaseHalfBoardVia } from './basehalfBoardCopper.js';
import { BaseHalfBoardSide, BaseHalfBoardVec2 } from './basehalfBoardFormat.js';
import { BASEHALF_BOARD_TOLERANCE, IBaseHalfBoardBox, IBaseHalfBoardShape, baseHalfBoardBoxesNear, baseHalfBoardRoundedRect, baseHalfBoardShapeBox, baseHalfBoardShapeGap, isInBaseHalfBoardPolygon, roundBaseHalfBoardNumber } from './basehalfBoardGeometry.js';
import { IBaseHalfBoardLayout, IBaseHalfBoardPad, baseHalfBoardPadShape } from './basehalfBoardLayout.js';
import { BaseHalfBoardPolygonSides, isInBaseHalfBoardPolygonWithHoles } from './basehalfBoardPolygons.js';

/**
 * The fanout of a net that a pour carries (docs/specs/boards.md, "A net
 * carried by its pour", D177): a via beside each pad of the net that the
 * pour does not join by itself, and a trace from the pad's middle to the
 * via's. Each via goes at the nearest place that keeps every rule against
 * what lies there: before routing, the pads, the holes, the edge, and the
 * fanout laid so far, so that the router keeps clear of it; after the pours,
 * all of the copper, with the via's middle in the pour.
 */

/** How much more than the rules every distance of the fanout keeps, as the router is asked for every distance (boardRouting.ts). */
const HAIR = 0.01;

/** How far the distance of a via's middle from its pad's middle grows between two tries. */
const STEP = 0.05;

/** The furthest a via's copper lies from its pad's copper: a via further away is a trace of its own. */
export const BASEHALF_BOARD_FANOUT_REACH = 3;

/** The directions tried at each distance, in degrees from a pad's own first side: along its sides, at 45 degrees to them, and then every 5 degrees, counter to the clock. */
const DIRECTIONS: readonly number[] = (() => {
	const first = [0, 90, 180, 270, 45, 135, 225, 315];
	const rest: number[] = [];
	for (let degrees = 5; degrees < 360; degrees += 5) {
		if (!first.includes(degrees)) {
			rest.push(degrees);
		}
	}
	return [...first, ...rest];
})();

/** The fanout of one pad: its via and the trace that joins them, or nothing where no place kept the rules. */
export interface IBaseHalfBoardFanout {
	/** The pad, by its place in the layout's pads. */
	readonly pad: number;
	readonly net: string;
	/** The pour that carries the net, by its place in the layout's pours. */
	readonly pour: number;
	/** The via beside the pad, or nothing for a pad of which no place keeps the rules. */
	readonly via: IBaseHalfBoardVia | undefined;
	/** The trace from the pad's middle to the via's middle, with the via. */
	readonly trace: IBaseHalfBoardTrace | undefined;
	/** Whether it was laid after the pours, in the room the copper left. */
	readonly after: boolean;
}

/** A pour that carries its net: its place in the layout's pours, its net, and its one side. */
export interface IBaseHalfBoardCarrier {
	readonly pour: number;
	readonly net: string;
	readonly side: BaseHalfBoardSide;
}

/** The pours of a layout that carry their nets, in the order of the file. */
export function baseHalfBoardCarriers(layout: IBaseHalfBoardLayout): IBaseHalfBoardCarrier[] {
	return (layout.pours ?? []).flatMap((pour, index) => pour.carries && pour.sides.length === 1 ? [{ pour: index, net: pour.net, side: pour.sides[0] }] : []);
}

function otherSide(side: BaseHalfBoardSide): BaseHalfBoardSide {
	return side === 'top' ? 'bottom' : 'top';
}

/** Whether a pad has copper on the side of its pour: a pad with a hole, or one of a part on that side. */
function isOnSide(pad: IBaseHalfBoardPad, side: BaseHalfBoardSide): boolean {
	return pad.sides.includes(side);
}

/** Something a via or a trace keeps its distance from, with its box. */
interface IItem {
	readonly shape: IBaseHalfBoardShape;
	readonly box: IBaseHalfBoardBox;
	readonly sides: readonly BaseHalfBoardSide[];
	/** The net it is of, or nothing for a pad that no net names and a hole. */
	readonly net: string | undefined;
}

/** Copper laid before the via being placed: a via of the fanout, or a trace or via of the copper drawn. */
interface ICopperItem extends IItem {
	readonly via: boolean;
}

/** The copper of a pour of another net, which a via and a trace keep the larger of `clearance` and the pour's own clearance from. */
interface IPourItem {
	readonly sides: BaseHalfBoardPolygonSides;
	readonly side: BaseHalfBoardSide;
	readonly distance: number;
}

function item(shape: IBaseHalfBoardShape, sides: readonly BaseHalfBoardSide[], net: string | undefined): IItem {
	return { shape, box: baseHalfBoardShapeBox(shape), sides, net };
}

function padDrill(pad: IBaseHalfBoardPad): IBaseHalfBoardShape | undefined {
	return pad.drill ? baseHalfBoardRoundedRect(pad.at, pad.drill, Math.min(pad.drill[0], pad.drill[1]) / 2, pad.rotate) : undefined;
}

/** What a search of one pad asks: the side or sides its trace may lie on, in the order they are tried, and the islands its via's middle must lie in. */
interface IAsk {
	readonly traceSides: readonly BaseHalfBoardSide[];
	/** After the pours: the islands of the pour, one of which holds the via's middle. */
	readonly islands?: readonly BaseHalfBoardPolygonSides[];
}

/**
 * What lies on the board, which a via and its trace keep their distances
 * from, and the search of the nearest place of a via that keeps them all.
 */
class Room {

	private readonly pads: (IItem & { readonly drill: IBaseHalfBoardShape | undefined })[];
	/** The holes that carry no copper. */
	private readonly holes: IItem[];
	/** Every drilled hole but those of vias: of the pads and without copper. */
	private readonly drills: IItem[];
	/** The holes of vias laid or drawn. */
	private readonly viaDrills: IItem[] = [];
	private readonly copper: ICopperItem[] = [];
	private readonly outlineSides: readonly (readonly [BaseHalfBoardVec2, BaseHalfBoardVec2])[];

	constructor(private readonly layout: IBaseHalfBoardLayout, private readonly pours: readonly IPourItem[] = []) {
		this.pads = layout.pads.map(pad => ({ ...item(baseHalfBoardPadShape(pad), pad.sides, pad.net), drill: padDrill(pad) }));
		this.holes = layout.holes.map(hole => item({ points: [hole.at], radius: hole.diameter / 2 }, ['top', 'bottom'], undefined));
		this.drills = [...this.pads.flatMap(pad => pad.drill ? [item(pad.drill, ['top', 'bottom'], pad.net)] : []), ...this.holes];
		this.outlineSides = layout.outline.map((point, index) => [point, layout.outline[(index + 1) % layout.outline.length]] as const);
	}

	/** Lays a via and a trace, which what is placed after keeps its distance from. */
	add(net: string, via: IBaseHalfBoardVia | undefined, trace: IBaseHalfBoardTrace | undefined): void {
		if (via) {
			this.copper.push({ ...item({ points: [via.at], radius: via.pad / 2 }, ['top', 'bottom'], net), via: true });
			this.viaDrills.push(item({ points: [via.at], radius: via.drill / 2 }, ['top', 'bottom'], net));
		}
		if (trace) {
			for (let i = 1; i < trace.points.length; i++) {
				this.copper.push({ ...item({ points: [trace.points[i - 1], trace.points[i]], radius: trace.width / 2 }, [trace.side], net), via: false });
			}
		}
	}

	/** Lays the copper of other nets that was drawn, which a via after the pours keeps its distance from. */
	addDrawn(copper: IBaseHalfBoardCopper, carried: ReadonlySet<string>): void {
		for (const net of copper.nets) {
			if (carried.has(net.net)) {
				continue;
			}
			for (const trace of net.traces) {
				if (trace.points.length === 1) {
					this.copper.push({ ...item({ points: [trace.points[0]], radius: trace.width / 2 }, [trace.side], net.net), via: false });
				}
				this.add(net.net, undefined, trace);
			}
			for (const via of net.vias) {
				this.add(net.net, via, undefined);
			}
		}
	}

	/**
	 * The nearest place of a via beside a pad that keeps every rule, and the
	 * trace from the pad's middle to it: nearest by the trace's length, the
	 * directions along the pad's sides first. Nothing where no place within
	 * the reach keeps them.
	 */
	place(padIndex: number, net: string, width: number, ask: IAsk): { readonly via: IBaseHalfBoardVia; readonly trace: IBaseHalfBoardTrace } | undefined {
		const { clearance, edge, holeGap, via: [viaPad, viaDrill] } = this.layout.rules;
		const pad = this.layout.pads[padIndex];
		const own = baseHalfBoardPadShape(pad);
		const radius = viaPad / 2;
		const half = width / 2;
		// How far the pad reaches from its middle: no place of a via further than its reach and the via's is within the reach of the fanout.
		const padReach = Math.max(...own.points.map(point => Math.hypot(point[0] - pad.at[0], point[1] - pad.at[1]))) + own.radius;
		const farthest = padReach + radius + BASEHALF_BOARD_FANOUT_REACH;
		// The largest distance anything is kept at: what lies further from a via or a trace than this is not measured.
		const kept = Math.max(clearance, edge, holeGap, ...this.pours.map(one => one.distance)) + HAIR;
		// Only what lies near the pad can come near a via or a trace of it.
		const reach = farthest + radius + kept;
		const area: IBaseHalfBoardBox = { min: [pad.at[0] - reach, pad.at[1] - reach], max: [pad.at[0] + reach, pad.at[1] + reach] };
		const near = <T extends IItem>(items: readonly T[]) => items.filter(one => baseHalfBoardBoxesNear(one.box, area, 0));
		const pads = near(this.pads);
		const holes = near(this.holes);
		const drills = near([...this.drills, ...this.viaDrills]);
		const copper = near(this.copper);
		const outline = this.outlineSides.filter(([a, b]) => baseHalfBoardBoxesNear(baseHalfBoardShapeBox({ points: [a, b], radius: 0 }), area, 0));
		const gap = (a: IBaseHalfBoardShape, box: IBaseHalfBoardBox, b: IItem) => baseHalfBoardBoxesNear(box, b.box, kept) ? baseHalfBoardShapeGap(a, b.shape).gap : Infinity;
		const fromEdge = (shape: IBaseHalfBoardShape) => {
			let least = Infinity;
			for (const [a, b] of outline) {
				least = Math.min(least, baseHalfBoardShapeGap(shape, { points: [a, b], radius: 0 }).gap);
			}
			return least;
		};
		const fromPours = (shape: IBaseHalfBoardShape, side: BaseHalfBoardSide | undefined) => this.pours.every(one =>
			(side !== undefined && one.side !== side) || (one.sides.gap(shape, one.distance + HAIR)?.gap ?? Infinity) >= one.distance + HAIR);

		const viaKeeps = (at: BaseHalfBoardVec2): boolean => {
			const copperOf: IBaseHalfBoardShape = { points: [at], radius };
			const box = baseHalfBoardShapeBox(copperOf);
			const ownGap = baseHalfBoardShapeGap(copperOf, own).gap;
			if (ownGap < clearance + HAIR || ownGap > BASEHALF_BOARD_FANOUT_REACH) {
				return false;
			}
			if (!isInBaseHalfBoardPolygon(at, this.layout.outline) || fromEdge(copperOf) < edge + HAIR) {
				return false;
			}
			if (ask.islands && !ask.islands.some(island => isInBaseHalfBoardPolygonWithHoles(at, island.polygon))) {
				return false;
			}
			for (const one of pads) {
				// No via lies in a pad, of its own net or another.
				if (gap(copperOf, box, one) < clearance + HAIR) {
					return false;
				}
			}
			for (const one of holes) {
				if (gap(copperOf, box, one) < edge + HAIR) {
					return false;
				}
			}
			const drill: IBaseHalfBoardShape = { points: [at], radius: viaDrill / 2 };
			for (const one of drills) {
				if (gap(drill, box, one) < holeGap + HAIR) {
					return false;
				}
			}
			for (const one of copper) {
				// A via lies on no other via, and keeps its distance from copper of other nets; a trace of its own net may touch it.
				if (one.net === net && !one.via) {
					continue;
				}
				if (gap(copperOf, box, one) < clearance + HAIR) {
					return false;
				}
			}
			return fromPours(copperOf, undefined);
		};

		const traceKeeps = (trace: IBaseHalfBoardShape, side: BaseHalfBoardSide): boolean => {
			if (!isInBaseHalfBoardPolygon(trace.points[0], this.layout.outline) || fromEdge(trace) < edge + HAIR) {
				return false;
			}
			const box = baseHalfBoardShapeBox(trace);
			for (const one of pads) {
				// A trace may cross pads of its own net.
				if (one.net !== net && one.sides.includes(side) && gap(trace, box, one) < clearance + HAIR) {
					return false;
				}
			}
			for (const one of holes) {
				if (gap(trace, box, one) < edge + HAIR) {
					return false;
				}
			}
			for (const one of copper) {
				if (one.net !== net && one.sides.includes(side) && gap(trace, box, one) < clearance + HAIR) {
					return false;
				}
			}
			return fromPours(trace, side);
		};

		for (let step = 1; step * STEP <= farthest + 1e-9; step++) {
			const distance = step * STEP;
			for (const degrees of DIRECTIONS) {
				const angle = (pad.rotate + degrees) * Math.PI / 180;
				const at: BaseHalfBoardVec2 = [roundBaseHalfBoardNumber(pad.at[0] + distance * Math.cos(angle)), roundBaseHalfBoardNumber(pad.at[1] + distance * Math.sin(angle))];
				if (!viaKeeps(at)) {
					continue;
				}
				for (const side of ask.traceSides) {
					const trace: IBaseHalfBoardShape = { points: [pad.at, at], radius: half };
					if (traceKeeps(trace, side)) {
						return {
							via: { at, pad: viaPad, drill: viaDrill },
							trace: { side, width, points: [pad.at, at] }
						};
					}
				}
			}
		}
		return undefined;
	}
}

/**
 * The fanout before routing (Boards, "A net carried by its pour"): for each
 * pad of a carried net without a hole off its pour's side, in the order of
 * the layout, its via at the nearest place that keeps every rule against the
 * pads, the holes, the edge, and the fanout laid before it, or nothing where
 * no place does. A board without a carried net has none.
 */
export function layBaseHalfBoardFanout(layout: IBaseHalfBoardLayout): IBaseHalfBoardFanout[] {
	const carriers = baseHalfBoardCarriers(layout);
	if (carriers.length === 0) {
		return [];
	}
	const carrierOf = new Map(carriers.map(carrier => [carrier.net, carrier]));
	const widthOf = new Map(layout.nets.map(net => [net.name, net.width]));
	const room = new Room(layout);
	const fanout: IBaseHalfBoardFanout[] = [];
	layout.pads.forEach((pad, index) => {
		const carrier = pad.net === undefined ? undefined : carrierOf.get(pad.net);
		if (!carrier || isOnSide(pad, carrier.side)) {
			return;
		}
		const placed = room.place(index, carrier.net, widthOf.get(carrier.net) ?? layout.rules.width, { traceSides: pad.sides });
		room.add(carrier.net, placed?.via, placed?.trace);
		fanout.push({ pad: index, net: carrier.net, pour: carrier.pour, via: placed?.via, trace: placed?.trace, after: false });
	});
	return fanout;
}

/**
 * What the router is given of the fanout before routing, which it keeps
 * clear of as of a pad: each via, on both sides, and each trace.
 */
export function baseHalfBoardFanoutObstacles(fanout: readonly IBaseHalfBoardFanout[]): IBaseHalfBoardRouteObstacle[] {
	const obstacles: IBaseHalfBoardRouteObstacle[] = [];
	for (const one of fanout) {
		if (one.via && one.trace) {
			obstacles.push({ net: one.net, side: undefined, shape: { points: [one.via.at], radius: one.via.pad / 2 } });
			obstacles.push({ net: one.net, side: one.trace.side, shape: { points: one.trace.points, radius: one.trace.width / 2 } });
		}
	}
	return obstacles;
}

/**
 * The copper with the fanout in it: the vias and traces of each carried net
 * as copper of that net, in the order of the board's nets, as the router's
 * copper of a net is.
 */
export function withBaseHalfBoardFanout(copper: IBaseHalfBoardCopper, layout: IBaseHalfBoardLayout, fanout: readonly IBaseHalfBoardFanout[]): IBaseHalfBoardCopper {
	const own = new Map<string, { traces: IBaseHalfBoardTrace[]; vias: IBaseHalfBoardVia[] }>();
	for (const one of fanout) {
		if (!one.via || !one.trace) {
			continue;
		}
		let net = own.get(one.net);
		if (!net) {
			net = { traces: [], vias: [] };
			own.set(one.net, net);
		}
		net.traces.push(one.trace);
		net.vias.push(one.via);
	}
	if (own.size === 0) {
		return copper;
	}
	const drawn = new Map(copper.nets.map(net => [net.net, net]));
	const nets: IBaseHalfBoardNetCopper[] = [];
	for (const net of layout.nets) {
		const routed = drawn.get(net.name);
		const laid = own.get(net.name);
		if (routed && laid) {
			nets.push({ net: net.name, traces: [...routed.traces, ...laid.traces], vias: [...routed.vias, ...laid.vias] });
		} else if (routed) {
			nets.push(routed);
		} else if (laid) {
			nets.push({ net: net.name, traces: laid.traces, vias: laid.vias });
		}
		drawn.delete(net.name);
	}
	// Copper the router said is of no net of the board stays after, as it was.
	nets.push(...copper.nets.filter(net => drawn.has(net.net)));
	return { ...copper, nets };
}

/**
 * The fanout after the pours (Boards, "A net carried by its pour"): each pad
 * of a carried net that the pour joins neither by its copper nor through
 * its via gets a via in the room the copper leaves, with the via's middle in
 * an island of the pour, kept clear of all of the copper, the pours of other
 * nets at the larger of the board's clearance and their own; a via of it
 * that the pour does not reach is taken away with its trace. `changed`
 * counts the pads whose copper changed, after which the pours are made
 * again; nothing where no pad needed a via.
 */
export function layBaseHalfBoardFanoutAfterPours(layout: IBaseHalfBoardLayout, copper: IBaseHalfBoardCopper, fanout: readonly IBaseHalfBoardFanout[]): { readonly fanout: IBaseHalfBoardFanout[]; readonly changed: number } | undefined {
	const carriers = baseHalfBoardCarriers(layout);
	if (carriers.length === 0 || !copper.pours) {
		return undefined;
	}
	const widthOf = new Map(layout.nets.map(net => [net.name, net.width]));
	const fanoutOf = new Map(fanout.map(one => [one.pad, one]));
	// The islands of a pour that carries its net and that the check reads as apart from the rest of the net: traces of other
	// nets on the pour's side cut them off from the plane. A via there is cut off as one the pour does not reach is, and its
	// pad gets a via anew in the plane (D188). The check is given the copper of the carried nets and the pours alone, which
	// is all that joins a carried net.
	const carriedNets = new Set(carriers.map(carrier => carrier.net));
	const reading = checkBaseHalfBoard(layout, { nets: copper.nets.filter(net => carriedNets.has(net.net)), pours: copper.pours });
	const apartOf = new Map<number, Set<number>>();
	for (const one of reading.carried ?? []) {
		const poured = copper.pours[one.copper];
		const piece = new Map(one.apart.map(island => [island.island, island.pads.join(',')]));
		let away = new Set(piece.keys());
		if (away.size > 0 && away.size === poured.islands.length) {
			// The net's largest piece holds no island, as a pad alone that is earlier in the layout: the plane is then the island,
			// or the islands of one piece, whose piece has the most pads, the earlier pad first of two with as many.
			const pads = (island: number) => one.apart.find(entry => entry.island === island)!.pads;
			const plane = [...away].sort((a, b) => pads(b).length - pads(a).length || Math.min(...pads(a)) - Math.min(...pads(b)))[0];
			away = new Set([...away].filter(island => piece.get(island) !== piece.get(plane)));
		}
		apartOf.set(poured.pour, away);
	}
	// The islands of each pour that carries its net, those that are not apart, and of every pour of another net, which the
	// fanout keeps clear of.
	const islandsOf = new Map<number, BaseHalfBoardPolygonSides[]>();
	const apartIslandsOf = new Map<number, BaseHalfBoardPolygonSides[]>();
	const others: { readonly net: string; readonly item: IPourItem }[] = [];
	for (const poured of copper.pours) {
		const pour = layout.pours?.[poured.pour];
		const sides = poured.islands.map(island => new BaseHalfBoardPolygonSides(island));
		if (pour?.carries) {
			islandsOf.set(poured.pour, sides.filter((_, island) => !apartOf.get(poured.pour)?.has(island)));
			apartIslandsOf.set(poured.pour, sides.filter((_, island) => apartOf.get(poured.pour)?.has(island)));
		}
		for (const one of sides) {
			others.push({ net: poured.net, item: { sides: one, side: poured.side, distance: Math.max(layout.rules.clearance, pour?.clearance ?? layout.rules.clearance) } });
		}
	}
	// A pad the pour joins by its copper, or through its via, is joined; every other pad of the net asks for a via now. A via
	// that the pour does not reach, cut off by traces of other nets, is taken away with its trace for the new one.
	const touches = (islands: readonly BaseHalfBoardPolygonSides[], shape: IBaseHalfBoardShape) => islands.some(island => (island.gap(shape, BASEHALF_BOARD_TOLERANCE)?.gap ?? Infinity) <= BASEHALF_BOARD_TOLERANCE);
	const asked: { readonly pad: number; readonly carrier: IBaseHalfBoardCarrier }[] = [];
	// The pads whose via lies in an island that is apart: such a via stays where no place in the plane is found, so that the
	// report says the island that is cut off.
	const inApart = new Set<number>();
	for (const carrier of carriers) {
		const islands = islandsOf.get(carrier.pour) ?? [];
		layout.pads.forEach((pad, index) => {
			if (pad.net !== carrier.net) {
				return;
			}
			const via = fanoutOf.get(index)?.via;
			if ((isOnSide(pad, carrier.side) && touches(islands, baseHalfBoardPadShape(pad))) || (via && touches(islands, { points: [via.at], radius: via.pad / 2 }))) {
				return;
			}
			if (via && touches(apartIslandsOf.get(carrier.pour) ?? [], { points: [via.at], radius: via.pad / 2 })) {
				inApart.add(index);
			}
			asked.push({ pad: index, carrier });
		});
	}
	if (asked.length === 0) {
		return undefined;
	}
	const results = new Map<number, IBaseHalfBoardFanout>(fanout.map(one => [one.pad, one]));
	// The fanout that stays, which each via after keeps its distance from, with the vias laid after it.
	const replaced = new Set(asked.map(one => one.pad));
	const laidSoFar = fanout.filter(one => one.via && (!replaced.has(one.pad) || inApart.has(one.pad)));
	let changed = 0;
	// Each net's search keeps clear of the pours of the other nets; the pours of its own net take its copper.
	for (const carrier of carriers) {
		const mine = asked.filter(one => one.carrier === carrier).sort((a, b) => a.pad - b.pad);
		if (mine.length === 0) {
			continue;
		}
		const room = new Room(layout, others.filter(one => one.net !== carrier.net).map(one => one.item));
		room.addDrawn(copper, carriedNets);
		for (const one of laidSoFar) {
			room.add(one.net, one.via, one.trace);
		}
		for (const { pad: index } of mine) {
			const pad = layout.pads[index];
			// A pad with a hole has copper on both sides: its trace lies on the pour's side, or on the other where that has no room.
			const traceSides = pad.sides.length > 1 ? [carrier.side, otherSide(carrier.side)] : pad.sides;
			const placed = room.place(index, carrier.net, widthOf.get(carrier.net) ?? layout.rules.width, { traceSides, islands: islandsOf.get(carrier.pour) ?? [] });
			if (!placed && inApart.has(index)) {
				continue;
			}
			const one: IBaseHalfBoardFanout = { pad: index, net: carrier.net, pour: carrier.pour, via: placed?.via, trace: placed?.trace, after: true };
			if (placed) {
				room.add(carrier.net, placed.via, placed.trace);
				laidSoFar.push(one);
			}
			if (placed || results.get(index)?.via) {
				changed++;
			}
			results.set(index, one);
		}
	}
	return { fanout: [...results.values()].sort((a, b) => a.pad - b.pad), changed };
}
