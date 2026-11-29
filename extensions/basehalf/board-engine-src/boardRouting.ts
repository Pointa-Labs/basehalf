/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// Drawing the copper (Boards, "Building", step 2): the router
// `@tscircuit/capacity-autorouter` is given the pads, the holes, the outline,
// and the nets, and gives back traces and vias.
//
// Only the router's default pipeline is taken, which works within this
// process. The two pipelines of the package that ask a server for cached
// routes are never named here, and the build fails if they or their hosts
// reach the bundle (esbuild.boardEngine.mts).

import { AutoroutingPipelineSolver } from '@tscircuit/capacity-autorouter';
import type { IBaseHalfBoardCopper, IBaseHalfBoardNetCopper, IBaseHalfBoardRouteObstacle, IBaseHalfBoardTrace, IBaseHalfBoardVia } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardCopper.js';
import type { IBaseHalfBoardRouteOptions, IBaseHalfBoardRouting } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardEngine.js';
import type { BaseHalfBoardSide, BaseHalfBoardVec2 } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardFormat.js';
import { baseHalfBoardShapeBox, roundBaseHalfBoardNumber } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardGeometry.js';
import { type IBaseHalfBoardLayout, baseHalfBoardPadShape } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardLayout.js';

// What the router is asked to keep beyond the least distances of the rules: it works on a grid and rounds, and a
// trace it draws a thousandth of a millimetre inside a rule is a finding of the check that no one can act on.
const HAIR = 0.01;

/** The router's input, as far as the engine fills it. */
type RouterInput = ConstructorParameters<typeof AutoroutingPipelineSolver>[0];

/** One point of a trace as the router gives it: on a wire, or at a via. */
interface IRoutePoint {
	readonly route_type: string;
	readonly x: number;
	readonly y: number;
	readonly width?: number;
	readonly layer?: string;
	readonly via_diameter?: number;
	readonly via_hole_diameter?: number;
}

interface IRoutedTrace {
	readonly connection_name: string;
	readonly route: readonly IRoutePoint[];
}

/**
 * The net the router is told a pad without a net is in: one of the pad's own,
 * which no connection names and no net of a board can be called, as the name
 * of a net has no space in it.
 */
function netOfUnusedPad(index: number): string {
	return `no net ${index}`;
}

/**
 * The copper laid before routing as the router's obstacles (Boards, "The
 * engine and what ships", D177): a circle as a circle of its diameter, and a
 * line piece as a rectangle as long as the piece and its two round ends,
 * as wide as the piece, turned with it. Each is of its net, which no
 * connection names, so the router keeps from it the distances it keeps
 * from a pad.
 */
function obstaclesOf(laid: readonly IBaseHalfBoardRouteObstacle[]): RouterInput['obstacles'] {
	return laid.map((obstacle, index) => {
		const layers = obstacle.side ? [obstacle.side] : ['top', 'bottom'];
		const { points, radius } = obstacle.shape;
		const [a, b] = [points[0], points[points.length - 1]];
		if (points.length === 1 || (a[0] === b[0] && a[1] === b[1])) {
			return { type: 'rect' as const, obstacleId: `laid_${index}`, shape: 'circle' as const, layers, center: { x: a[0], y: a[1] }, width: 2 * radius, height: 2 * radius, connectedTo: [obstacle.net] };
		}
		const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
		return {
			type: 'rect' as const, obstacleId: `laid_${index}`, layers,
			center: { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 },
			width: length + 2 * radius, height: 2 * radius,
			ccwRotationDegrees: Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI,
			connectedTo: [obstacle.net]
		};
	});
}

function routerInput(layout: IBaseHalfBoardLayout, laid: readonly IBaseHalfBoardRouteObstacle[] = []): RouterInput {
	const { clearance, edge, via, holeGap } = layout.rules;
	const obstacles = layout.pads.map((pad, index) => {
		// The router takes a pad as the box around it, whatever its shape and however it is turned.
		const box = baseHalfBoardShapeBox(baseHalfBoardPadShape(pad));
		return {
			type: 'rect' as const,
			obstacleId: `pad_${index}`,
			layers: [...pad.sides],
			center: { x: (box.min[0] + box.max[0]) / 2, y: (box.min[1] + box.max[1]) / 2 },
			width: box.max[0] - box.min[0],
			height: box.max[1] - box.min[1],
			// The router was seen to keep its distance only from a pad that is in some net: past a row of pads
			// that no net names it drew a trace 0.018 mm from them where 0.15 was asked, and it drew a trace
			// across the unused pad of a part that lay in its way. So a pad without a net is given to it in a
			// net of its own, and the router keeps away from it as from a pad of any net but the one it draws.
			connectedTo: [pad.net ?? netOfUnusedPad(index)]
		};
	});
	// The router was seen to keep the distance it keeps from a pad, not the one asked for holes, from a hole
	// without copper: 0.241 and 0.281 mm where 0.3 was asked. So a hole is given to it larger by what the
	// distance from a hole is more than the distance from a pad. A via's hole lies its ring further from the
	// hole than its copper does; where `edge` and the ring leave less than `holeGap` between the holes, the
	// hole is given larger by what `holeGap` less the ring is more than the distance from a pad (D169).
	// With the default rules they leave 0.45 mm against 0.25, and the hole is given as before.
	const ring = (via[0] - via[1]) / 2;
	const grown = Math.max(0, Math.max(edge, holeGap - ring) - clearance) * 2;
	const holes = layout.holes.map((hole, index) => ({
		type: 'rect' as const,
		obstacleId: `hole_${index}`,
		isNonPlatedHole: true,
		shape: 'circle' as const,
		layers: ['top', 'bottom'],
		center: { x: hole.at[0], y: hole.at[1] },
		width: hole.diameter + grown,
		height: hole.diameter + grown,
		connectedTo: []
	}));
	const xs = layout.outline.map(point => point[0]), ys = layout.outline.map(point => point[1]);
	const widths = layout.nets.map(net => net.width);
	const least = Math.min(layout.rules.width, ...widths);
	// The router keeps its distances for a trace of the least width, and draws a net that asks for more as wide
	// as it asks along the same path. So it is asked for distances that are larger by what the widest net is
	// wider: two traces of that net side by side then still leave the gap of the rules.
	const spare = Math.max(layout.rules.width, ...widths) - least;
	return {
		layerCount: 2,
		minTraceWidth: least,
		nominalTraceWidth: layout.rules.width,
		minViaPadDiameter: via[0],
		minViaHoleDiameter: via[1],
		defaultObstacleMargin: clearance + spare + HAIR,
		minTraceToPadEdgeClearance: clearance + spare + HAIR,
		minViaEdgeToPadEdgeClearance: clearance + HAIR,
		// The router keeps the holes of two vias 0.1 mm apart unless it is told: on the measured board it put two
		// vias of one net with 0.2 mm between their holes, which KiCad's check found (D169).
		minViaHoleEdgeToViaHoleEdgeClearance: holeGap + HAIR,
		minPadEdgeToPadEdgeClearance: clearance,
		minTraceToHoleEdgeClearance: edge + spare / 2 + HAIR,
		minBoardEdgeClearance: edge + spare / 2 + HAIR,
		obstacles: [...obstacles, ...holes, ...obstaclesOf(laid)],
		connections: layout.nets.filter(net => net.pads.length >= 2).map(net => ({
			name: net.name,
			// Each net says its own width. A net that says none gets some of its traces 0.1 mm wide from the
			// router, whatever least width the board asks for.
			nominalTraceWidth: net.width,
			pointsToConnect: net.pads.map(index => {
				const pad = layout.pads[index];
				const at = { x: pad.at[0], y: pad.at[1], pointId: `pad_${index}`, pcb_port_id: `pad_${index}` };
				return pad.sides.length === 1 ? { ...at, layer: pad.sides[0] } : { ...at, layers: [...pad.sides] };
			})
		})),
		bounds: { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) },
		outline: layout.outline.map(point => ({ x: point[0], y: point[1] }))
	};
}

function sideOf(layer: string | undefined): BaseHalfBoardSide | undefined {
	return layer === 'top' || layer === 'bottom' ? layer : undefined;
}

/**
 * The router's traces as the copper BaseHalf keeps. A trace of the router is
 * one path that may change sides at vias; here each stretch on one side and
 * of one width is a trace, and the via lies at the end of the one and the
 * start of the next.
 */
function copperOf(traces: readonly IRoutedTrace[], layout: IBaseHalfBoardLayout): IBaseHalfBoardCopper {
	const byNet = new Map<string, { traces: IBaseHalfBoardTrace[]; vias: IBaseHalfBoardVia[]; viaPlaces: Set<string> }>();
	const at = (point: IRoutePoint): BaseHalfBoardVec2 => [roundBaseHalfBoardNumber(point.x), roundBaseHalfBoardNumber(point.y)];
	const same = (a: BaseHalfBoardVec2, b: BaseHalfBoardVec2) => a[0] === b[0] && a[1] === b[1];
	for (const routed of traces) {
		let net = byNet.get(routed.connection_name);
		if (!net) {
			net = { traces: [], vias: [], viaPlaces: new Set() };
			byNet.set(routed.connection_name, net);
		}
		let current: { side: BaseHalfBoardSide; width: number; points: BaseHalfBoardVec2[] } | undefined;
		// Where the path was last, so that the stretch after a via starts at the via.
		let last: BaseHalfBoardVec2 | undefined;
		const close = () => {
			if (current && current.points.length >= 2) {
				net.traces.push(current);
			}
			current = undefined;
		};
		for (const point of routed.route) {
			const place = at(point);
			if (point.route_type === 'via') {
				if (current && !same(current.points[current.points.length - 1], place)) {
					current.points.push(place);
				}
				close();
				const key = `${place[0]},${place[1]}`;
				if (!net.viaPlaces.has(key)) {
					net.viaPlaces.add(key);
					net.vias.push({ at: place, pad: roundBaseHalfBoardNumber(point.via_diameter ?? layout.rules.via[0]), drill: roundBaseHalfBoardNumber(point.via_hole_diameter ?? layout.rules.via[1]) });
				}
				last = place;
				continue;
			}
			const side = sideOf(point.layer);
			if (point.route_type !== 'wire' || !side || typeof point.width !== 'number') {
				// A point the engine does not know ends the stretch; the check then finds what is left apart.
				close();
				last = undefined;
				continue;
			}
			const width = roundBaseHalfBoardNumber(point.width);
			if (!current || current.side !== side || current.width !== width) {
				// A new stretch starts where the path was: at a via, or where the width changes on one side.
				const start = current && current.side === side ? current.points[current.points.length - 1] : last && !current ? last : undefined;
				close();
				current = { side, width, points: start && !same(start, place) ? [start, place] : [place] };
			} else if (!same(current.points[current.points.length - 1], place)) {
				current.points.push(place);
			}
			last = place;
		}
		close();
	}
	// In the order of the board's nets; copper that is said to be of no net of the board comes after, by name.
	const nets: IBaseHalfBoardNetCopper[] = [];
	for (const net of layout.nets) {
		const found = byNet.get(net.name);
		if (found) {
			nets.push({ net: net.name, traces: found.traces, vias: found.vias });
			byNet.delete(net.name);
		}
	}
	for (const name of [...byNet.keys()].sort()) {
		nets.push({ net: name, traces: byNet.get(name)!.traces, vias: byNet.get(name)!.vias });
	}
	return { nets };
}

/** One run of the router over the nets of a layout: the copper, or why there is none. */
type Attempt =
	| { readonly kind: 'drawn'; readonly copper: IBaseHalfBoardCopper }
	| { readonly kind: 'late' }
	| { readonly kind: 'failed'; readonly failure: string };

function attempt(layout: IBaseHalfBoardLayout, options: IBaseHalfBoardRouteOptions, started: number): Attempt {
	try {
		const solver = new AutoroutingPipelineSolver(routerInput(layout, options.obstacles));
		let stage = '';
		while (!solver.solved && !solver.failed) {
			solver.step();
			const elapsed = options.now() - started;
			if (elapsed > options.time) {
				return { kind: 'late' };
			}
			if (options.progress) {
				const now = solver.getCurrentPhase();
				if (now !== stage) {
					stage = now;
					options.progress(stage, elapsed);
				}
			}
		}
		if (solver.failed) {
			return { kind: 'failed', failure: String(solver.error) };
		}
		const output = solver.getOutputSimpleRouteJson() as { readonly traces?: readonly IRoutedTrace[] };
		return { kind: 'drawn', copper: copperOf(output.traces ?? [], layout) };
	} catch (error) {
		return { kind: 'failed', failure: error instanceof Error ? error.message : String(error) };
	}
}

/**
 * Draws the copper for the nets of a layout. The router draws all nets or
 * none: when it finds no path for a net it stops, and names the net in what
 * it says. The engine then has the board drawn again without that net, so
 * that one net without a path does not leave every other net without copper;
 * the check finds the net that was left out, as it finds every net that is
 * not joined.
 */
export function routeBoard(layout: IBaseHalfBoardLayout, options: IBaseHalfBoardRouteOptions): IBaseHalfBoardRouting {
	const started = options.now();
	const nothing: IBaseHalfBoardCopper = { nets: [] };
	const left: string[] = [];
	let nets = layout.nets;
	for (; ;) {
		const result = attempt({ ...layout, nets }, options, started);
		if (result.kind === 'drawn') {
			if (left.length === 0) {
				return { copper: result.copper, finished: true, reason: undefined };
			}
			const names = left.map(name => `"${name}"`).join(', ');
			return { copper: result.copper, finished: false, reason: `The router found no path for the ${left.length === 1 ? 'net' : 'nets'} ${names}; the other nets were drawn without ${left.length === 1 ? 'it' : 'them'}.` };
		}
		if (result.kind === 'late') {
			return { copper: nothing, finished: false, reason: `The copper was not drawn within ${Math.round(options.time / 1000)} seconds.`, late: true };
		}
		// The router names the net it found no path for in parentheses.
		const named = nets.find(net => result.failure.includes(`(${net.name})`));
		if (!named || nets.length === 1) {
			return { copper: nothing, finished: false, reason: `The router could not draw the copper: ${result.failure.replace(/\.$/, '')}.` };
		}
		left.push(named.name);
		nets = nets.filter(net => net !== named);
	}
}
