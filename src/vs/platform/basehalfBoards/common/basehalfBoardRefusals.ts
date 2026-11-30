/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import type { IBaseHalfBoardLayout } from './basehalfBoardLayout.js';

/**
 * What the router says when it stops for a route it refuses (Boards,
 * "Drawing the copper", D191): the routes it names, each a pair of pads of a
 * net, and how many more it refused and did not name. The router joins a net
 * by routes between two of its pads, names a route by the name of its
 * connection, the net's name or, for a net of more pads, the net's name with
 * `_mst` and a number, and names a pad by the name it was given, `pad_` and
 * its place in the layout. Nothing here asks the router: the engine's module
 * gives its sentence, and the routes it made of the nets where it has them.
 */

/** A route the router refused: the net it is of, and the two pads it was to join, by their places in the layout. */
export interface IBaseHalfBoardRefusedRoute {
	readonly net: string;
	/** The two pads, or nothing where the router named the route and neither its sentence nor its routes say them. */
	readonly pads: readonly [number, number] | undefined;
}

export interface IBaseHalfBoardRefusal {
	readonly routes: readonly IBaseHalfBoardRefusedRoute[];
	/** How many more routes the router refused and did not name. */
	readonly more: number;
}

/** The name the engine gives the router for a pad, by its place in the layout. */
export function baseHalfBoardRouterPadName(index: number): string {
	return `pad_${index}`;
}

/** The place of a pad in the layout from the name the router was given for it, or nothing for a name that is no pad's. */
function padOf(name: string, layout: IBaseHalfBoardLayout): number | undefined {
	const found = /^pad_(\d+)$/.exec(name.trim());
	const index = found ? Number(found[1]) : NaN;
	return Number.isInteger(index) && index >= 0 && index < layout.pads.length ? index : undefined;
}

/** The net of a connection of the router: the net of that name, or the net whose name it continues with `_mst` and a number. */
function netOf(connection: string, layout: IBaseHalfBoardLayout): string | undefined {
	const nets = new Set(layout.nets.map(net => net.name));
	if (nets.has(connection)) {
		return connection;
	}
	const root = /^(.+)_mst\d+$/.exec(connection)?.[1];
	return root !== undefined && nets.has(root) ? root : undefined;
}

/**
 * The routes a router's sentence says it refused, or nothing for a sentence
 * that names no route of a net of the layout. `connections` are the routes
 * the router made of the nets, each by its connection's name with the pads
 * it joins, by which a route named without its pads is known.
 */
export function readBaseHalfBoardRefusal(failure: string, layout: IBaseHalfBoardLayout, connections?: ReadonlyMap<string, readonly number[]>): IBaseHalfBoardRefusal | undefined {
	const routes: IBaseHalfBoardRefusedRoute[] = [];
	const add = (connection: string, a: string | undefined, b: string | undefined) => {
		const net = netOf(connection, layout);
		if (net === undefined) {
			return;
		}
		// The pads of the sentence, where it gives them as the engine named them; else those of the route the router made.
		const named = a !== undefined && b !== undefined ? [padOf(a, layout), padOf(b, layout)] : [];
		const known = connections?.get(connection);
		const pads = named.length === 2 && named[0] !== undefined && named[1] !== undefined ? [named[0], named[1]] : known && known.length === 2 ? [known[0], known[1]] : undefined;
		const own = pads && pads.every(pad => layout.pads[pad].net === net) ? [pads[0], pads[1]] as const : undefined;
		if (!routes.some(route => route.net === net && (route.pads === own || (route.pads && own && route.pads[0] === own[0] && route.pads[1] === own[1])))) {
			routes.push({ net, pads: own });
		}
	};
	let more = 0;
	if (failure.includes('Static reachability precheck failed')) {
		// "… rules E_DIR (pad_81->pad_175), GND_mst3 (pad_2->pad_9), +2 more": each route its connection and two points.
		for (const found of failure.matchAll(/([^\s,()]+) \(([^()\s]+)->([^()\s]+)\)/g)) {
			add(found[1], found[2], found[3]);
		}
		more = Number(/\+(\d+) more/.exec(failure)?.[1] ?? 0);
	}
	// "No path for 26 (TRAP) after allowing movable routes to be rerouted": a route by its number and its connection.
	for (const found of failure.matchAll(/No path for \d+ \(([^()\s]+)\)/g)) {
		add(found[1], undefined, undefined);
	}
	// The router's solvers of single routes say a connection by its name alone.
	for (const found of failure.matchAll(/No path (?:found for|between fixed terminals of) ([^\s,()]+)/g)) {
		add(found[1].replace(/\.$/, ''), undefined, undefined);
	}
	return routes.length > 0 ? { routes, more } : undefined;
}

/**
 * A sentence of the router with the names it was given for what is on the
 * board written as BaseHalf names them: a pad as its pin, a hole without
 * copper by its name, and the copper laid before routing as what it is. No
 * message of BaseHalf's has a name of the router's own (D191).
 */
export function baseHalfBoardRouterWords(text: string, layout: IBaseHalfBoardLayout): string {
	return text
		.replace(/\bpad_(\d+)\b/g, (whole, index: string) => layout.pads[Number(index)]?.name ?? whole)
		.replace(/\bhole_(\d+)\b/g, (whole, index: string) => layout.holes[Number(index)] ? `the hole "${layout.holes[Number(index)].name}"` : whole)
		.replace(/\blaid_\d+\b/g, 'the copper laid before routing')
		.replace(/\bno net (\d+)\b/g, (whole, index: string) => layout.pads[Number(index)] ? `the pad ${layout.pads[Number(index)].name}, which is in no net` : whole);
}
