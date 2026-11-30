/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// Drawing the copper (Boards, "Building", step 2, and "Drawing the copper"):
// the router `@tscircuit/capacity-autorouter` is given the pads, the holes,
// the outline, the nets of one turn, and the copper laid before, and gives
// back traces and vias, and the ways they make. What it gives is held to the
// rules by BaseHalf's own code, which decides what is drawn again
// (src/vs/platform/basehalfBoards/common/basehalfBoardRouting.ts).
//
// Only the router's default pipeline is taken, which works within this
// process. The two pipelines of the package that ask a server for cached
// routes are never named here, and the build fails if they or their hosts
// reach the bundle (esbuild.boardEngine.mts).

import { AutoroutingPipelineSolver, getGlobalInMemoryCache } from '@tscircuit/capacity-autorouter';
import type { IBaseHalfBoardCopper, IBaseHalfBoardNetCopper, IBaseHalfBoardRouteObstacle, IBaseHalfBoardTrace, IBaseHalfBoardVia } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardCopper.js';
import type { IBaseHalfBoardRouteFarther, IBaseHalfBoardRouteOptions, IBaseHalfBoardRoutePath, IBaseHalfBoardRouting } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardEngine.js';
import type { BaseHalfBoardSide, BaseHalfBoardVec2 } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardFormat.js';
import { baseHalfBoardShapeBox, roundBaseHalfBoardNumber } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardGeometry.js';
import { type IBaseHalfBoardLayout, baseHalfBoardPadShape } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardLayout.js';
import { baseHalfBoardRouterPadName, baseHalfBoardRouterWords, readBaseHalfBoardRefusal } from '../../../src/vs/platform/basehalfBoards/common/basehalfBoardRefusals.js';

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
	/** The two points of its connection that the trace joins: the pads, as `pad_<place>`. */
	readonly connectsTo?: readonly string[];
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

function routerInput(layout: IBaseHalfBoardLayout, laid: readonly IBaseHalfBoardRouteObstacle[] = [], farther: IBaseHalfBoardRouteFarther = {}): RouterInput {
	const { clearance, edge, via, holeGap } = layout.rules;
	const obstacles = layout.pads.map((pad, index) => {
		// The router takes a pad as the box around it, whatever its shape and however it is turned: copper that keeps
		// its distance from the box keeps it from the pad. A pad that a net came too near is given larger (D188).
		const box = baseHalfBoardShapeBox(baseHalfBoardPadShape(pad));
		const more = 2 * (farther.pads?.[index] ?? 0);
		return {
			type: 'rect' as const,
			obstacleId: baseHalfBoardRouterPadName(index),
			layers: [...pad.sides],
			center: { x: (box.min[0] + box.max[0]) / 2, y: (box.min[1] + box.max[1]) / 2 },
			width: box.max[0] - box.min[0] + more,
			height: box.max[1] - box.min[1] + more,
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
		width: hole.diameter + grown + 2 * (farther.holes?.[index] ?? 0),
		height: hole.diameter + grown + 2 * (farther.holes?.[index] ?? 0),
		connectedTo: []
	}));
	const xs = layout.outline.map(point => point[0]), ys = layout.outline.map(point => point[1]);
	const connected = layout.nets.filter(net => net.pads.length >= 2);
	// The router draws every net at the least width it is given, and a net that asks for more as wide as it asks only
	// where it finds the room, down to the width of a pad it ends on. So the engine gives it the nets of one width at a
	// time, and that width is the least (Boards, "Drawing the copper", D188). Its distances are the rules', with the
	// hair: from D162 to D188 they were asked larger by what the widest net is wider than the least, which near pins
	// closer than that the router could not keep, and its repairs then left copper inside the rules' own distances.
	const least = Math.min(...(connected.length > 0 ? connected : layout.nets).map(net => net.width), ...(layout.nets.length === 0 ? [layout.rules.width] : []));
	return {
		layerCount: 2,
		minTraceWidth: least,
		nominalTraceWidth: least,
		minViaPadDiameter: via[0],
		minViaHoleDiameter: via[1],
		defaultObstacleMargin: clearance + HAIR,
		minTraceToPadEdgeClearance: clearance + HAIR,
		minViaEdgeToPadEdgeClearance: clearance + HAIR,
		// The router keeps the holes of two vias 0.1 mm apart unless it is told: on the measured board it put two
		// vias of one net with 0.2 mm between their holes, which KiCad's check found (D169).
		minViaHoleEdgeToViaHoleEdgeClearance: holeGap + HAIR + (farther.holeGap ?? 0),
		minPadEdgeToPadEdgeClearance: clearance,
		minTraceToHoleEdgeClearance: edge + HAIR,
		minBoardEdgeClearance: edge + HAIR + (farther.edge ?? 0),
		obstacles: [...obstacles, ...holes, ...obstaclesOf(laid)],
		connections: connected.map(net => ({
			name: net.name,
			// Each net says its own width. A net that says none gets some of its traces 0.1 mm wide from the
			// router, whatever least width the board asks for.
			nominalTraceWidth: net.width,
			pointsToConnect: net.pads.map(index => {
				const pad = layout.pads[index];
				const at = { x: pad.at[0], y: pad.at[1], pointId: baseHalfBoardRouterPadName(index), pcb_port_id: baseHalfBoardRouterPadName(index) };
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
 * one way between two pads of its net that may change sides at vias; here
 * each stretch on one side and of one width is a trace, and the via lies at
 * the end of the one and the start of the next. Each way is said with the
 * pads it joins and the traces and vias it was made into, so that the engine
 * can leave out a way that breaks a rule by itself (D188).
 */
function copperOf(traces: readonly IRoutedTrace[], layout: IBaseHalfBoardLayout): { readonly copper: IBaseHalfBoardCopper; readonly paths: readonly IBaseHalfBoardRoutePath[] } {
	const byNet = new Map<string, { traces: IBaseHalfBoardTrace[]; vias: IBaseHalfBoardVia[]; viaPlaces: Map<string, number> }>();
	const at = (point: IRoutePoint): BaseHalfBoardVec2 => [roundBaseHalfBoardNumber(point.x), roundBaseHalfBoardNumber(point.y)];
	const same = (a: BaseHalfBoardVec2, b: BaseHalfBoardVec2) => a[0] === b[0] && a[1] === b[1];
	const paths: { net: string; pads: number[]; traces: number[]; vias: number[] }[] = [];
	for (const routed of traces) {
		let net = byNet.get(routed.connection_name);
		if (!net) {
			net = { traces: [], vias: [], viaPlaces: new Map() };
			byNet.set(routed.connection_name, net);
		}
		// The pads the way joins: the router says the points it was given, which are the pads by their places.
		const pads = (routed.connectsTo ?? []).flatMap(id => /^pad_(\d+)$/.exec(id) ? [Number(id.slice('pad_'.length))] : []);
		const path = { net: routed.connection_name, pads, traces: [] as number[], vias: [] as number[] };
		paths.push(path);
		let current: { side: BaseHalfBoardSide; width: number; points: BaseHalfBoardVec2[] } | undefined;
		// Where the path was last, so that the stretch after a via starts at the via.
		let last: BaseHalfBoardVec2 | undefined;
		const close = () => {
			if (current && current.points.length >= 2) {
				path.traces.push(net.traces.length);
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
				let via = net.viaPlaces.get(key);
				if (via === undefined) {
					via = net.vias.length;
					net.viaPlaces.set(key, via);
					net.vias.push({ at: place, pad: roundBaseHalfBoardNumber(point.via_diameter ?? layout.rules.via[0]), drill: roundBaseHalfBoardNumber(point.via_hole_diameter ?? layout.rules.via[1]) });
				}
				// Two ways of a net may share a via; it is the copper of each.
				if (!path.vias.includes(via)) {
					path.vias.push(via);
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
	return { copper: { nets }, paths };
}

/** One run of the router over the nets of a layout: the copper, or why there is none, with the routes it made of the nets where it made them. */
type Attempt =
	| { readonly kind: 'drawn'; readonly copper: IBaseHalfBoardCopper; readonly paths: readonly IBaseHalfBoardRoutePath[] }
	| { readonly kind: 'late' }
	| { readonly kind: 'failed'; readonly failure: string; readonly connections?: ReadonlyMap<string, readonly number[]> };

/**
 * The routes the router made of the nets before it stopped, each by the name
 * of its connection with the pads it joins: a net of two pads is one route
 * of its own name, and a net of more pads routes of its name and `_mst` and
 * a number (D191).
 */
function routesOf(solver: AutoroutingPipelineSolver): ReadonlyMap<string, readonly number[]> | undefined {
	const connections = solver.srjWithPointPairs?.connections;
	if (!connections) {
		return undefined;
	}
	const routes = new Map<string, readonly number[]>();
	for (const connection of connections) {
		const pads = connection.pointsToConnect.flatMap(point => /^pad_(\d+)$/.exec(String(point.pointId ?? '')) ? [Number(String(point.pointId).slice('pad_'.length))] : []);
		routes.set(connection.name, pads);
	}
	return routes;
}

function attempt(layout: IBaseHalfBoardLayout, options: IBaseHalfBoardRouteOptions, started: number): Attempt {
	let solver: AutoroutingPipelineSolver | undefined;
	try {
		// The router keeps what it worked out for the whole process and takes it up again in a later run, which gave the
		// measured board 17 vias where it has 20 when it was routed after another board. A run starts from nothing, so
		// that the copper of a board is what its file gives, whatever was routed before it (D188).
		getGlobalInMemoryCache().clearCache();
		solver = new AutoroutingPipelineSolver(routerInput(layout, options.obstacles, options.farther));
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
			return { kind: 'failed', failure: String(solver.error), connections: routesOf(solver) };
		}
		const output = solver.getOutputSimpleRouteJson() as { readonly traces?: readonly IRoutedTrace[] };
		const { copper, paths } = copperOf(output.traces ?? [], layout);
		return { kind: 'drawn', copper, paths };
	} catch (error) {
		return { kind: 'failed', failure: error instanceof Error ? error.message : String(error), connections: solver && routesOf(solver) };
	}
}

/**
 * Draws the copper for the nets of a layout. The router draws all nets or
 * none: when it refuses a route, before it routes or while it routes, it
 * stops and names the routes it refused. What it refused is said in
 * `refused`, each route with its net and its two pads, and the engine's own
 * code decides what to leave out and asks again, so that a refused route
 * refuses that route alone (Boards, "Drawing the copper", D191). A sentence
 * of the router that names no route is said in `reason` with each name of
 * the router's own written as BaseHalf names it.
 */
export function routeBoard(layout: IBaseHalfBoardLayout, options: IBaseHalfBoardRouteOptions): IBaseHalfBoardRouting {
	const started = options.now();
	const nothing: IBaseHalfBoardCopper = { nets: [] };
	const result = attempt(layout, options, started);
	if (result.kind === 'drawn') {
		return { copper: result.copper, finished: true, reason: undefined, paths: result.paths };
	}
	if (result.kind === 'late') {
		return { copper: nothing, finished: false, reason: `The copper was not drawn within ${Math.round(options.time / 1000)} seconds.`, late: true };
	}
	const refusal = readBaseHalfBoardRefusal(result.failure, layout, result.connections);
	if (refusal) {
		const named = [...new Set(refusal.routes.map(route => route.net))];
		return {
			copper: nothing, finished: false, refused: refusal.routes, ...refusal.more > 0 ? { more: refusal.more } : {},
			reason: `The router refused ${refusal.routes.length + refusal.more === 1 ? 'a route' : `${refusal.routes.length + refusal.more} routes`} of the ${named.length === 1 ? 'net' : 'nets'} ${named.map(name => `"${name}"`).join(', ')}${refusal.more > 0 ? ' and of others' : ''}.`
		};
	}
	return { copper: nothing, finished: false, reason: `The router could not draw the copper: ${baseHalfBoardRouterWords(result.failure, layout).replace(/\.$/, '')}.` };
}
