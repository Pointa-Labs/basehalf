/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { IBaseHalfBoardCheck, IBaseHalfBoardFinding } from './basehalfBoardCheck.js';
import { IBaseHalfBoardCopper, IBaseHalfBoardNetCopper, IBaseHalfBoardRouteObstacle, IBaseHalfBoardTrace, IBaseHalfBoardVia, widenBaseHalfBoardCopper } from './basehalfBoardCopper.js';
import type { IBaseHalfBoardEngine, IBaseHalfBoardRouteFarther, IBaseHalfBoardRoutePath, IBaseHalfBoardRouting } from './basehalfBoardEngine.js';
import { BaseHalfBoardVec2 } from './basehalfBoardFormat.js';
import { BASEHALF_BOARD_TOLERANCE, baseHalfBoardShapeBox } from './basehalfBoardGeometry.js';
import { IBaseHalfBoardBreak, baseHalfBoardCopperKey, holdBaseHalfBoardCopper } from './basehalfBoardHold.js';
import { IBaseHalfBoardLaidNet, IBaseHalfBoardLayout, baseHalfBoardPadShape } from './basehalfBoardLayout.js';
import { IBaseHalfBoardRefusedRoute } from './basehalfBoardRefusals.js';

/**
 * How the copper of a board is drawn (docs/specs/boards.md, "Drawing the
 * copper", D188): the nets in turns by their widths, the widest first, what
 * the router gives held to the rules before it is drawn, a net whose copper
 * breaks them drawn again with what it broke given larger, and what still
 * breaks them not drawn. The router is reached through the engine; this
 * module decides, with BaseHalf's own geometry, what is kept.
 */

/** How many times a net whose copper breaks a rule is drawn again. */
export const BASEHALF_BOARD_DRAWN_AGAIN = 3;

/** How much more than what was missing a thing a net broke a rule at is given larger, in millimetres. */
const MORE = 0.01;

/** A net the router could not draw within the rules: no path, or copper that still broke a rule. */
export interface IBaseHalfBoardUnrouted {
	readonly net: string;
	/** No path, copper that broke a rule, or the time the drawing is given that ran out before the net was drawn (D195). */
	readonly why: 'path' | 'rules' | 'time';
	/** The pads that the copper that is not drawn was to join: two for each way of the router, or the net's pads where it has no copper. */
	readonly ways: readonly (readonly number[])[];
	/** The last rule its copper broke, for copper that broke the rules. */
	readonly last?: IBaseHalfBoardBreak;
	/** The pad that was left out of a net of more pads for a route the router refused, which its finding is at (D191). */
	readonly at?: number;
}

/** A pad left out of a net of more pads for a route the router refused, and the route's other pad (D191). */
interface ILeftOut {
	readonly pad: number;
	readonly other: number;
	/** Whether the other pad was left out first and came back, the router having refused a route from it: then this is the one. */
	readonly swapped: boolean;
}

/**
 * How much room a pad has: the gap between the box around its copper and the
 * box around the nearest pad of another net or of no net on one of its
 * sides. Of a route the router refuses, the pad with less room is the one it
 * is likelier not to reach (D191).
 */
function roomOf(layout: IBaseHalfBoardLayout, pad: number): number {
	const own = layout.pads[pad];
	const box = baseHalfBoardShapeBox(baseHalfBoardPadShape(own));
	let least = Infinity;
	layout.pads.forEach((other, index) => {
		if (index === pad || (other.net !== undefined && other.net === own.net) || !other.sides.some(side => own.sides.includes(side))) {
			return;
		}
		const near = baseHalfBoardShapeBox(baseHalfBoardPadShape(other));
		const dx = Math.max(0, near.min[0] - box.max[0], box.min[0] - near.max[0]);
		const dy = Math.max(0, near.min[1] - box.max[1], box.min[1] - near.max[1]);
		least = Math.min(least, Math.hypot(dx, dy));
	});
	return least;
}

export interface IBaseHalfBoardRouted {
	/** The copper that was kept, as wide as its nets ask: what is drawn. */
	readonly routing: IBaseHalfBoardRouting;
	/** The nets that were not drawn, or not all of them, in the order of the board's nets. */
	readonly unrouted: readonly IBaseHalfBoardUnrouted[];
}

export interface IBaseHalfBoardRoutingOptions {
	/** How long the drawing may take, every turn of it, in milliseconds. */
	readonly time: number;
	now(): number;
	/** When the drawing started, as `now` gives it: each turn has what is left of `time` since then. Read from `now` where it is not given. */
	readonly started?: number;
	progress?(stage: string, elapsed: number): void;
	/** Copper laid before routing, the fanout of a carried net, which no turn draws again. */
	readonly laid?: readonly IBaseHalfBoardRouteObstacle[];
}

/** The nets in the turns they are drawn in: by the widths they ask, the widest first, and in the order of the file within one width. */
export function baseHalfBoardTurns(nets: readonly IBaseHalfBoardLaidNet[]): IBaseHalfBoardLaidNet[][] {
	const widths = [...new Set(nets.map(net => net.width))].sort((a, b) => b - a);
	return widths.map(width => nets.filter(net => net.width === width));
}

/** The copper of nets as what the router keeps clear of, each piece grown by what a net broke a rule at it by. */
function obstaclesOf(copper: readonly IBaseHalfBoardNetCopper[], grown: ReadonlyMap<string, number>): IBaseHalfBoardRouteObstacle[] {
	const obstacles: IBaseHalfBoardRouteObstacle[] = [];
	for (const net of copper) {
		net.traces.forEach((trace, index) => {
			if (trace.points.length === 1) {
				obstacles.push({ net: net.net, side: trace.side, shape: { points: [trace.points[0]], radius: trace.width / 2 + (grown.get(baseHalfBoardCopperKey(net.net, 'trace', index)) ?? 0) } });
				return;
			}
			for (let segment = 0; segment + 1 < trace.points.length; segment++) {
				obstacles.push({ net: net.net, side: trace.side, shape: { points: [trace.points[segment], trace.points[segment + 1]], radius: trace.width / 2 + (grown.get(baseHalfBoardCopperKey(net.net, 'trace', index, segment)) ?? 0) } });
			}
		});
		net.vias.forEach((via, index) => {
			obstacles.push({ net: net.net, side: undefined, shape: { points: [via.at], radius: via.pad / 2 + (grown.get(baseHalfBoardCopperKey(net.net, 'via', index)) ?? 0) } });
		});
	}
	return obstacles;
}

/** A net's copper less the ways that break a rule: a via stays while a way that is kept has it. */
function withoutWays(net: IBaseHalfBoardNetCopper, ways: readonly IBaseHalfBoardRoutePath[], dropped: ReadonlySet<IBaseHalfBoardRoutePath>): IBaseHalfBoardNetCopper {
	const keptTraces = new Set<number>(), keptVias = new Set<number>();
	for (const way of ways) {
		if (!dropped.has(way)) {
			way.traces.forEach(index => keptTraces.add(index));
			way.vias.forEach(index => keptVias.add(index));
		}
	}
	const traces: IBaseHalfBoardTrace[] = net.traces.filter((_, index) => keptTraces.has(index));
	const vias: IBaseHalfBoardVia[] = net.vias.filter((_, index) => keptVias.has(index));
	return { net: net.net, traces, vias };
}

/** What the nets of a turn are given larger when they are drawn again: each thing their copper broke a rule at. */
class Grown {
	readonly pads: Record<number, number> = {};
	readonly holes: Record<number, number> = {};
	edge = 0;
	holeGap = 0;
	readonly copper = new Map<string, number>();
	readonly laid = new Map<number, number>();

	/** Each thing a net broke a rule at is given larger by the most that was missing there in this turn, and 0.01 mm more. */
	add(breaks: readonly IBaseHalfBoardBreak[]): void {
		const most = new Map<string, number>();
		for (const one of breaks) {
			const against = one.against;
			const key = against.kind === 'pad' || against.kind === 'padHole' ? `p${against.pad}`
				: against.kind === 'hole' ? `h${against.hole}`
					: against.kind === 'edge' ? 'e'
						: against.kind === 'ownVia' ? 'g'
							: against.kind === 'laid' ? `l${against.index}`
								: `c${against.key}`;
			most.set(key, Math.max(most.get(key) ?? 0, one.asked - one.gap + MORE));
		}
		for (const [key, more] of most) {
			const rest = key.slice(1);
			switch (key[0]) {
				case 'p': this.pads[Number(rest)] = (this.pads[Number(rest)] ?? 0) + more; break;
				case 'h': this.holes[Number(rest)] = (this.holes[Number(rest)] ?? 0) + more; break;
				case 'e': this.edge += more; break;
				case 'g': this.holeGap += more; break;
				case 'l': this.laid.set(Number(rest), (this.laid.get(Number(rest)) ?? 0) + more); break;
				default: this.copper.set(rest, (this.copper.get(rest) ?? 0) + more);
			}
		}
	}

	get farther(): IBaseHalfBoardRouteFarther {
		return { pads: this.pads, holes: this.holes, edge: this.edge, holeGap: this.holeGap };
	}
}

/**
 * The nets of a turn whose copper breaks a rule, to be drawn again: the one
 * with the most broken rules first, the later in the file of two with as
 * many, until what is left of the turn breaks none. A rule broken between two
 * nets of the turn is either's, and is gone once one of them is taken.
 */
function drawnAgain(breaks: readonly IBaseHalfBoardBreak[], order: ReadonlyMap<string, number>): Set<string> {
	const open = [...breaks];
	const again = new Set<string>();
	while (open.length > 0) {
		const counts = new Map<string, number>();
		for (const one of open) {
			counts.set(one.net, (counts.get(one.net) ?? 0) + 1);
		}
		const worst = [...counts].sort((a, b) => b[1] - a[1] || (order.get(b[0]) ?? 0) - (order.get(a[0]) ?? 0))[0][0];
		again.add(worst);
		for (let index = open.length - 1; index >= 0; index--) {
			const against = open[index].against;
			if (open[index].net === worst || (against.kind === 'drawn' && against.net === worst)) {
				open.splice(index, 1);
			}
		}
	}
	return again;
}

/**
 * Draws the copper of the nets of a layout that are routed: those of two
 * pads or more that no pour carries. A drawing whose time ran out, or that
 * the router gave up for a reason that names no net, has no copper.
 */
export function routeBaseHalfBoard(layout: IBaseHalfBoardLayout, nets: readonly IBaseHalfBoardLaidNet[], engine: Pick<IBaseHalfBoardEngine, 'route'>, options: IBaseHalfBoardRoutingOptions): IBaseHalfBoardRouted {
	const started = options.started ?? options.now();
	const laid = options.laid ?? [];
	const widthOfNet = new Map(layout.nets.map(net => [net.name, net.width]));
	const order = new Map(layout.nets.map((net, index) => [net.name, index]));
	/** The copper kept so far, of every turn. */
	const kept: IBaseHalfBoardNetCopper[] = [];
	const unrouted: IBaseHalfBoardUnrouted[] = [];
	const finish = (routing: IBaseHalfBoardRouting): IBaseHalfBoardRouted => ({ routing, unrouted: [...unrouted].sort((a, b) => (order.get(a.net) ?? 0) - (order.get(b.net) ?? 0)) });
	// The first turn has all of the time; each turn after it what is left. Where it runs out, the copper drawn so far is kept,
	// and each net not drawn is said with its pins (D195).
	let turns = 0;
	const allTurns = baseHalfBoardTurns(nets.filter(net => net.pads.length >= 2));
	const late = (from: number, left: readonly IBaseHalfBoardLaidNet[]): IBaseHalfBoardRouted => {
		for (const net of [...left, ...allTurns.slice(from + 1).flat()]) {
			unrouted.push({ net: net.name, why: 'time', ways: [net.pads] });
		}
		const copper: IBaseHalfBoardCopper = { nets: [...kept].sort((a, b) => (order.get(a.net) ?? Infinity) - (order.get(b.net) ?? Infinity)) };
		return finish({ copper, finished: false, reason: `The copper was not drawn to the end within the ${Number((options.time / 1000).toPrecision(3))} s the drawing is given: the nets drawn so far are kept, and each net that was not drawn is a finding of "routed".`, late: true });
	};
	for (const [turnIndex, turn] of allTurns.entries()) {
		let pending: readonly IBaseHalfBoardLaidNet[] = turn;
		const grown = new Grown();
		/** How many times each net of the turn was drawn again. */
		const times = new Map<string, number>();
		/** The pads left out of each net of more pads for a route the router refused (D191). */
		const leftOut = new Map<string, ILeftOut[]>();
		/**
		 * Leaves out what the router refused, and gives the nets to ask for
		 * again: a net of two pads whole, and of a net of more pads the pad of
		 * the route it cannot reach; nothing where none of what it refused is
		 * a net of this drawing.
		 */
		const refuse = (refused: readonly IBaseHalfBoardRefusedRoute[]): IBaseHalfBoardLaidNet[] | undefined => {
			const next = [...pending];
			let changed = false;
			for (const route of refused) {
				const index = next.findIndex(net => net.name === route.net);
				if (index < 0) {
					continue;
				}
				const net = next[index];
				const pads = route.pads;
				changed = true;
				const entries = leftOut.get(net.name) ?? [];
				// A pad left out before whose route's other pad the router refuses now: that other pad is the one it cannot reach.
				const back = pads ? entries.findIndex(entry => !entry.swapped && pads.includes(entry.other) && !pads.includes(entry.pad)) : -1;
				// Else a route of a net of two pads is the net, and so is a route named without its pads.
				if (!pads || (back < 0 && (net.pads.length <= 2 || !pads.every(pad => net.pads.includes(pad))))) {
					next.splice(index, 1);
					unrouted.push({ net: net.name, why: 'path', ways: [pads ?? net.pads] });
					for (const out of entries) {
						unrouted.push({ net: net.name, why: 'path', ways: [[out.pad, out.other]], at: out.pad });
					}
					leftOut.delete(net.name);
					continue;
				}
				leftOut.set(net.name, entries);
				let without: readonly number[];
				if (back >= 0) {
					const entry = entries[back];
					entries[back] = { pad: entry.other, other: entry.pad, swapped: true };
					without = [...net.pads.filter(pad => pad !== entry.other), entry.pad].sort((a, b) => a - b);
				} else {
					// The pad with less room around it; the first the router named of two with as much.
					const out = roomOf(layout, pads[1]) < roomOf(layout, pads[0]) ? pads[1] : pads[0];
					entries.push({ pad: out, other: out === pads[0] ? pads[1] : pads[0], swapped: false });
					without = net.pads.filter(pad => pad !== out);
				}
				next[index] = { ...net, pads: without };
			}
			return changed ? next : undefined;
		};
		let first = true;
		while (pending.length > 0) {
			const time = turns++ === 0 ? options.time : options.time - (options.now() - started);
			if (time <= 0) {
				return late(turnIndex, pending);
			}
			// The copper laid before routing and the copper kept so far, each piece grown by what a net of this turn broke a rule at it by.
			const obstacles = [
				...laid.map((obstacle, index) => grown.laid.has(index) ? { ...obstacle, shape: { ...obstacle.shape, radius: obstacle.shape.radius + grown.laid.get(index)! } } : obstacle),
				...obstaclesOf(kept, grown.copper)
			];
			const routing = engine.route({ ...layout, nets: pending }, {
				time, now: options.now, progress: options.progress,
				...(obstacles.length > 0 ? { obstacles } : {}),
				...(first ? {} : { farther: grown.farther })
			});
			if (routing.late) {
				return late(turnIndex, pending);
			}
			// A route the router refused is refused alone: what it refused is left out, and the router is asked again (D191).
			if (routing.refused && routing.refused.length > 0) {
				const next = refuse(routing.refused);
				if (next) {
					pending = next;
					continue;
				}
			}
			if (!routing.finished && !routing.left) {
				// The router gave up for a reason that names no net.
				return finish({ copper: { nets: [] }, finished: false, reason: routing.reason });
			}
			// The copper of the nets of this turn, as wide as they ask, held to the rules against everything else on the board. Copper
			// that is said to be of no net of the board is no net's to hold or draw again: it is kept as it is given, once.
			const asked = new Set(pending.map(net => net.name));
			for (const net of routing.copper.nets) {
				if (!order.has(net.net) && !kept.some(one => one.net === net.net)) {
					kept.push(net);
				}
			}
			const drawn = widenBaseHalfBoardCopper({ nets: routing.copper.nets.filter(net => asked.has(net.net)) }, net => widthOfNet.get(net));
			const breaks = holdBaseHalfBoardCopper(layout, drawn, { nets: kept }, laid);
			const again = drawnAgain(breaks, order);
			for (const net of drawn.nets) {
				if (!again.has(net.net)) {
					kept.push(net);
				}
			}
			const next: IBaseHalfBoardLaidNet[] = [];
			const nowBroken: IBaseHalfBoardBreak[] = [];
			for (const name of again) {
				const own = breaks.filter(one => one.net === name);
				const count = (times.get(name) ?? 0) + 1;
				if (count <= BASEHALF_BOARD_DRAWN_AGAIN) {
					times.set(name, count);
					next.push(pending.find(net => net.name === name)!);
					nowBroken.push(...own);
					continue;
				}
				// Drawn again as often as it may be: each of its ways that breaks a rule is not drawn, and the rest stays.
				const net = drawn.nets.find(one => one.net === name)!;
				const ways = (routing.paths ?? []).filter(path => path.net === name);
				const broken = new Set<IBaseHalfBoardRoutePath>();
				for (const one of own) {
					// A via that two ways share is of both.
					for (const way of ways) {
						if (one.piece.kind === 'trace' ? way.traces.includes(one.piece.index) : way.vias.includes(one.piece.index)) {
							broken.add(way);
						}
					}
				}
				// Ways that the router did not say, or none found broken, leave the whole net out.
				const whole = broken.size === 0 || ways.some(way => way.pads.length < 2);
				if (!whole) {
					const rest = withoutWays(net, ways, broken);
					if (rest.traces.length > 0 || rest.vias.length > 0) {
						kept.push(rest);
					}
				}
				unrouted.push({ net: name, why: 'rules', ways: whole ? [pending.find(one => one.name === name)!.pads] : [...broken].map(way => way.pads), last: own[own.length - 1] });
			}
			grown.add(nowBroken);
			// A net the router found no path for has no copper: the router said so after it had moved the ways of the other nets,
			// and alone, among their copper kept as it is, it has less room than it had.
			for (const name of routing.left ?? []) {
				unrouted.push({ net: name, why: 'path', ways: [pending.find(net => net.name === name)!.pads] });
			}
			pending = next;
			first = false;
		}
		// Each pad left out of its net is a route the router refused, said at that pad.
		for (const [net, entries] of leftOut) {
			for (const out of entries) {
				unrouted.push({ net, why: 'path', ways: [[out.pad, out.other]], at: out.pad });
			}
		}
	}
	const copper: IBaseHalfBoardCopper = { nets: [...kept].sort((a, b) => (order.get(a.net) ?? Infinity) - (order.get(b.net) ?? Infinity)) };
	return finish({ copper, finished: true, reason: undefined });
}

/** Names in words: "a", "a and b", "a, b, and c". */
function listed(names: readonly string[]): string {
	return names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
}

/** Choices in words: "a", "a or b", "a, b, or c". */
function either(choices: readonly string[]): string {
	return choices.length < 3 ? choices.join(' or ') : `${choices.slice(0, -1).join(', ')}, or ${choices[choices.length - 1]}`;
}

function mm(value: number): string {
	return `${Number(Math.max(0, value).toFixed(3))} mm`;
}

function place(at: BaseHalfBoardVec2): BaseHalfBoardVec2 {
	return [Number(at[0].toFixed(3)), Number(at[1].toFixed(3))];
}

/** The parts with a pad within this distance of where a net was stopped are said to be there, in millimetres. */
const THERE = 1;

/**
 * Of a pad that a net's copper came near, the net's own pad on the same part
 * nearest it, the gap between the two, and the widest trace that ends on
 * that pad and keeps `clearance` from the other: its width across the line
 * between them and twice what the gap leaves beyond the clearance (D195).
 * Nothing where the net has no pad on that part.
 */
function ownPitch(layout: IBaseHalfBoardLayout, pads: readonly number[], near: number, clearance: number): { readonly own: number; readonly gap: number; readonly most: number } | undefined {
	const other = layout.pads[near];
	const box = baseHalfBoardShapeBox(baseHalfBoardPadShape(other));
	let best: { readonly own: number; readonly gap: number; readonly most: number } | undefined;
	for (const pad of pads) {
		if (layout.pads[pad].part !== other.part || pad === near) {
			continue;
		}
		const own = baseHalfBoardShapeBox(baseHalfBoardPadShape(layout.pads[pad]));
		const gapX = Math.max(0, box.min[0] - own.max[0], own.min[0] - box.max[0]);
		const gapY = Math.max(0, box.min[1] - own.max[1], own.min[1] - box.max[1]);
		const gap = Math.hypot(gapX, gapY);
		const across = gapX >= gapY ? own.max[0] - own.min[0] : own.max[1] - own.min[1];
		if (!best || gap < best.gap) {
			best = { own: pad, gap, most: Math.max(0, across + 2 * (gap - clearance)) };
		}
	}
	return best;
}

/**
 * The findings of the nets that could not be routed, of the kind `routed`
 * (Boards, "Drawing the copper", D188): each net that the check finds not
 * connected, with the pins it could not join, where it was stopped, and what
 * would make room. A net that is connected all the same has none.
 */
export function baseHalfBoardUnroutedFindings(layout: IBaseHalfBoardLayout, unrouted: readonly IBaseHalfBoardUnrouted[], check: IBaseHalfBoardCheck): IBaseHalfBoardFinding[] {
	const findings: IBaseHalfBoardFinding[] = [];
	for (const net of unrouted) {
		if (check.nets.find(one => one.name === net.net)?.connected !== false) {
			continue;
		}
		const laidNet = layout.nets.find(one => one.name === net.net);
		const width = laidNet?.width ?? layout.rules.width;
		const narrower = width > layout.rules.width + BASEHALF_BOARD_TOLERANCE ? [`give the net a smaller width than its ${Number(width.toFixed(3))} mm`] : [];
		const pin = (pad: number) => layout.pads[pad].name;
		if (net.why === 'time') {
			// The time ran out before the net was drawn: it is said at the first of its pads, with its pins (D195).
			const pins = [...new Set(net.ways.flat().map(pin))];
			const parts = [...new Set(net.ways.flat().map(pad => layout.pads[pad].part))];
			const first = layout.pads[net.ways.flat()[0]];
			findings.push({
				kind: 'routed', nets: [net.net], parts, at: place(first.at), side: first.sides.length === 1 ? first.sides[0] : undefined,
				message: `The net "${net.net}" was not routed between ${listed(pins)}: the time the drawing is given ran out before it was drawn. More room around the pins where nets crowd, fewer nets of a width of their own, or a check given more time, as "time": 120, lets it finish.`
			});
			continue;
		}
		if (net.why === 'path' || !net.last) {
			const pins = [...new Set(net.ways.flat().map(pin))];
			const parts = [...new Set(net.ways.flat().map(pad => layout.pads[pad].part))];
			const apart = check.findings.find(finding => finding.kind === 'connected' && finding.nets.includes(net.net));
			// A pad left out of a net of more pads is where the router was stopped, as far as it says (D191).
			const at = net.at !== undefined ? place(layout.pads[net.at].at) : apart?.at ?? place(layout.pads[net.ways.flat()[1] ?? net.ways.flat()[0]].at);
			findings.push({
				kind: 'routed', nets: [net.net], parts, at, side: net.at !== undefined && layout.pads[net.at].sides.length === 1 ? layout.pads[net.at].sides[0] : undefined,
				message: `The net "${net.net}" could not be routed: the router found no way between ${listed(pins)} that keeps the rules. Give it room around these pins: ${either(['move the parts beside them apart', 'turn one', 'widen the board', ...narrower])}, and check again.`
			});
			continue;
		}
		const last = net.last;
		const between = net.ways.map(way => `between ${listed([...new Set(way.map(pin))])}`).join(', and ');
		// The parts there: the part of a pad it came near, and the parts with a pad within a millimetre of the place, or else the
		// part of the nearest pad.
		const there: string[] = [];
		if (last.against.kind === 'pad' || last.against.kind === 'padHole') {
			there.push(layout.pads[last.against.pad].part);
		}
		const away = (pad: number) => Math.hypot(layout.pads[pad].at[0] - last.at[0], layout.pads[pad].at[1] - last.at[1]);
		for (const part of layout.parts) {
			if (part.pads.some(pad => away(pad) <= THERE) && !there.includes(part.name)) {
				there.push(part.name);
			}
		}
		// Where no pad is that near, the part of the nearest pad is the one there.
		if (there.length === 0 && layout.pads.length > 0) {
			there.push(layout.pads[layout.pads.reduce((nearest, _, pad) => away(pad) < away(nearest) ? pad : nearest, 0)].part);
		}
		const named = there.slice(0, 3);
		const parts = [...new Set([...net.ways.flat().map(pad => layout.pads[pad].part), ...named])];
		const came = last.gap <= BASEHALF_BOARD_TOLERANCE ? `at last it touched ${last.label}` : `at last ${mm(last.gap)} from ${last.label}`;
		const sideWords = last.side === undefined ? '' : last.side === 'top' ? ' on the top' : ' on the bottom';
		// Where what it came near is a pad beside one of its own pins on the same part, the room is the part's own pitch, which no
		// move of a part changes: a trace on its pad keeps its distance from the pad beside only up to a width (D195).
		const pitch = last.against.kind === 'pad' ? ownPitch(layout, laidNet?.pads ?? [], last.against.pad, last.asked) : undefined;
		if (pitch && width > pitch.most + BASEHALF_BOARD_TOLERANCE) {
			findings.push({
				kind: 'routed', nets: [net.net], parts: [...new Set(net.ways.flat().map(pad => layout.pads[pad].part))], at: place(last.at), side: last.side,
				message: `The net "${net.net}" could not be routed within the rules ${between}: each time the router drew it, its copper came nearer than the rules allow, ${came}${sideWords}, where the least ${last.distance} is ${mm(last.asked)}. Its width of ${Number(width.toFixed(3))} mm does not reach ${layout.pads[pitch.own].name} between the pads of ${layout.pads[pitch.own].part}, which stand ${mm(pitch.gap)} apart: a trace on its pad keeps ${mm(last.asked)} from the pad beside only at a width of ${mm(pitch.most)} or less, and no move of a part gives it more room there. Give the net a width of ${mm(pitch.most)} or less, and check again.`
			});
			continue;
		}
		const choices = last.against.kind === 'edge'
			? [`move the parts there away from the edge${named.length > 0 ? ` (${named.join(', ')})` : ''}`, 'widen the board']
			: last.against.kind === 'hole'
				? [`move the parts there away from the hole${named.length > 0 ? ` (${named.join(', ')})` : ''}`]
				: [`move the parts there apart${named.length > 0 ? ` (${named.join(', ')})` : ''}`, 'turn one', 'widen the board'];
		findings.push({
			kind: 'routed', nets: [net.net], parts, at: place(last.at), side: last.side,
			message: `The net "${net.net}" could not be routed within the rules ${between}: each time the router drew it, its copper came nearer than the rules allow, ${came}${sideWords}, where the least ${last.distance} is ${mm(last.asked)}. It needs ${mm(last.asked - last.gap)} more room there: ${either([...choices, ...narrower])}, and check again.`
		});
	}
	return findings;
}
