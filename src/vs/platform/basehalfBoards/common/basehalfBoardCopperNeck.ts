/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import type { IBaseHalfBoardCopper } from './basehalfBoardCopper.js';
import type { BaseHalfBoardSide, BaseHalfBoardVec2 } from './basehalfBoardFormat.js';
import { IBaseHalfBoardShape, isInBaseHalfBoardPolygon } from './basehalfBoardGeometry.js';
import { IBaseHalfBoardLayout, baseHalfBoardPadShape } from './basehalfBoardLayout.js';

/**
 * The copper at a pin of a net with a pour (docs/specs/board-running.md, "The
 * copper of a net and its current", D191): the narrowest cross-section of
 * the net's copper, on both sides together, that parts the pin's pads from
 * the net's other pads and from the copper further than 5 mm from the pin.
 * It is worked out as a cut of least length across a grid of the copper:
 * each step of the grid to its eight neighbours is weighed so that a cut's
 * cost is its length, by the formula of Cauchy and Crofton as Boykov and
 * Kolmogorov give it for a grid ("Computing geodesics and minimal surfaces
 * via graph cuts", 2003), scaled so that a cut across copper that runs along
 * the grid or at 45 degrees to it costs its length, as the router's copper
 * runs; across copper at the angles between it costs up to 8.2% more. The
 * vias and the holes of pads join the two sides, and are not held
 * themselves. The cut is found as the most flow, by Dinic's method.
 */

/** How far from the pin's pads the copper is measured, in millimetres. */
export const BASEHALF_BOARD_NECK_REACH = 5;
/** The step of the grid, in millimetres, and the most steps of a side, beyond which the grid is coarser. */
const STEP = 0.05;
const MOST_CELLS = 250_000;
/** A flow of less is none. */
const EPS = 1e-12;
/** What a via or the hole of a pad carries between the two sides: more than any copper of a board, so that it is never the cut. */
const JOINED = 1e9;

export interface IBaseHalfBoardNeck {
	/** The width of the narrowest cross-section, in millimetres, on both sides together. */
	readonly width: number;
	/** Its middle, and the side the more of it lies on. */
	readonly at: BaseHalfBoardVec2;
	readonly side: BaseHalfBoardSide;
}

/** The eight neighbours of a step of the grid, and the step to the other side, as their offsets. */
const DX = [1, 1, 0, -1, -1, -1, 0, 1];
const DY = [0, 1, 1, 1, 0, -1, -1, -1];

function segmentDistance(px: number, py: number, a: BaseHalfBoardVec2, b: BaseHalfBoardVec2): number {
	const dx = b[0] - a[0], dy = b[1] - a[1];
	const length = dx * dx + dy * dy;
	const t = length > 0 ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / length)) : 0;
	return Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy));
}

/** Whether a point lies in a shape: its polygon or line grown by its radius. */
function inShape(px: number, py: number, shape: IBaseHalfBoardShape): boolean {
	const points = shape.points;
	if (points.length >= 3 && isInBaseHalfBoardPolygon([px, py], points)) {
		return true;
	}
	if (points.length === 1) {
		return Math.hypot(px - points[0][0], py - points[0][1]) <= shape.radius;
	}
	for (let index = 0; index < points.length; index++) {
		const next = points.length === 2 && index === 1 ? undefined : points[(index + 1) % points.length];
		if (next && segmentDistance(px, py, points[index], next) <= shape.radius) {
			return true;
		}
	}
	return false;
}

/**
 * The narrowest cross-section of a net's copper at the pads of a pin, or
 * nothing where no copper of the net leads away from them (such a pin is
 * apart, which the check says) or where they lie on the net's other pads,
 * from which no cut parts them.
 */
export function baseHalfBoardCopperNeck(layout: IBaseHalfBoardLayout, copper: IBaseHalfBoardCopper, net: string, pads: readonly number[]): IBaseHalfBoardNeck | undefined {
	if (pads.length === 0) {
		return undefined;
	}
	// The window: the pads of the pin and 5 mm around them, within the board.
	let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
	for (const pad of pads) {
		for (const [x, y] of baseHalfBoardPadShape(layout.pads[pad]).points) {
			const radius = baseHalfBoardPadShape(layout.pads[pad]).radius;
			minX = Math.min(minX, x - radius); maxX = Math.max(maxX, x + radius);
			minY = Math.min(minY, y - radius); maxY = Math.max(maxY, y + radius);
		}
	}
	const outlineXs = layout.outline.map(point => point[0]), outlineYs = layout.outline.map(point => point[1]);
	const x0 = Math.max(minX - BASEHALF_BOARD_NECK_REACH, Math.min(...outlineXs)), x1 = Math.min(maxX + BASEHALF_BOARD_NECK_REACH, Math.max(...outlineXs));
	const y0 = Math.max(minY - BASEHALF_BOARD_NECK_REACH, Math.min(...outlineYs)), y1 = Math.min(maxY + BASEHALF_BOARD_NECK_REACH, Math.max(...outlineYs));
	const step = Math.max(STEP, Math.sqrt((x1 - x0) * (y1 - y0) / MOST_CELLS));
	const nx = Math.max(1, Math.ceil((x1 - x0) / step)), ny = Math.max(1, Math.ceil((y1 - y0) / step));
	const cells = nx * ny;
	const centerX = (i: number) => x0 + (i + 0.5) * step, centerY = (j: number) => y0 + (j + 0.5) * step;
	const sides: readonly BaseHalfBoardSide[] = ['top', 'bottom'];
	// What each step of the grid is, on each side: copper of the net, where the pin's current comes in, or where it goes.
	const metal = new Uint8Array(2 * cells);
	const source = new Uint8Array(2 * cells);
	const sink = new Uint8Array(2 * cells);
	// The steps where a via or the hole of a pad joins the two sides.
	const joined = new Uint8Array(cells);
	/** Marks the steps whose middles lie in a shape, within the box of the shape grown by `reach`. */
	const fill = (box: readonly [number, number, number, number], inside: (x: number, y: number) => boolean, mark: (cell: number) => void) => {
		const i0 = Math.max(0, Math.floor((box[0] - x0) / step)), i1 = Math.min(nx - 1, Math.ceil((box[2] - x0) / step));
		const j0 = Math.max(0, Math.floor((box[1] - y0) / step)), j1 = Math.min(ny - 1, Math.ceil((box[3] - y0) / step));
		for (let j = j0; j <= j1; j++) {
			for (let i = i0; i <= i1; i++) {
				if (inside(centerX(i), centerY(j))) {
					mark(j * nx + i);
				}
			}
		}
	};
	const sideIndex = (side: BaseHalfBoardSide) => side === 'top' ? 0 : 1;
	const own = copper.nets.find(one => one.net === net);
	for (const trace of own?.traces ?? []) {
		const s = sideIndex(trace.side) * cells, r = trace.width / 2;
		for (let index = 0; index + 1 < trace.points.length || index === 0 && trace.points.length === 1; index++) {
			const a = trace.points[index], b = trace.points[Math.min(index + 1, trace.points.length - 1)];
			fill([Math.min(a[0], b[0]) - r, Math.min(a[1], b[1]) - r, Math.max(a[0], b[0]) + r, Math.max(a[1], b[1]) + r], (x, y) => segmentDistance(x, y, a, b) <= r, cell => metal[s + cell] = 1);
		}
	}
	for (const via of own?.vias ?? []) {
		const r = via.pad / 2;
		fill([via.at[0] - r, via.at[1] - r, via.at[0] + r, via.at[1] + r], (x, y) => Math.hypot(x - via.at[0], y - via.at[1]) <= r, cell => {
			metal[cell] = 1;
			metal[cells + cell] = 1;
			joined[cell] = 1;
		});
	}
	const ofPin = new Set(pads);
	layout.pads.forEach((pad, index) => {
		if (pad.net !== net) {
			return;
		}
		const shape = baseHalfBoardPadShape(pad);
		let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
		for (const [x, y] of shape.points) {
			bx0 = Math.min(bx0, x - shape.radius); bx1 = Math.max(bx1, x + shape.radius);
			by0 = Math.min(by0, y - shape.radius); by1 = Math.max(by1, y + shape.radius);
		}
		const through = pad.sides.length === 2;
		fill([bx0, by0, bx1, by1], (x, y) => inShape(x, y, shape), cell => {
			for (const side of pad.sides) {
				const s = sideIndex(side) * cells;
				metal[s + cell] = 1;
				(ofPin.has(index) ? source : sink)[s + cell] = 1;
			}
			if (through) {
				joined[cell] = 1;
			}
		});
	});
	// The islands of the net's pours, row by row: where a row crosses the rings of an island, between every other two crossings.
	for (const pour of copper.pours ?? []) {
		if (pour.net !== net) {
			continue;
		}
		const s = sideIndex(pour.side) * cells;
		for (const island of pour.islands) {
			const edges: [number, number, number, number][] = [];
			for (const ring of island) {
				for (let index = 0; index < ring.length; index++) {
					const a = ring[index], b = ring[(index + 1) % ring.length];
					if (Math.max(a[1], b[1]) >= y0 && Math.min(a[1], b[1]) <= y1) {
						edges.push([a[0], a[1], b[0], b[1]]);
					}
				}
			}
			for (let j = 0; j < ny; j++) {
				const y = centerY(j);
				const crossings: number[] = [];
				for (const [ax, ay, bx, by] of edges) {
					if ((ay > y) !== (by > y)) {
						crossings.push(ax + (y - ay) * (bx - ax) / (by - ay));
					}
				}
				crossings.sort((a, b) => a - b);
				for (let k = 0; k + 1 < crossings.length; k += 2) {
					const i0 = Math.max(0, Math.ceil((crossings[k] - x0) / step - 0.5)), i1 = Math.min(nx - 1, Math.floor((crossings[k + 1] - x0) / step - 0.5));
					for (let i = i0; i <= i1; i++) {
						metal[s + j * nx + i] = 1;
					}
				}
			}
		}
	}
	// The pin's pads on the net's other pads: no cut parts them, and the copper there is no neck.
	for (let node = 0; node < 2 * cells; node++) {
		if (source[node] && sink[node]) {
			return undefined;
		}
	}
	// Where the current goes: the other pads of the net, and the copper at the window's edge, past which the measure does not look.
	for (let s = 0; s < 2; s++) {
		for (let j = 0; j < ny; j++) {
			for (let i = 0; i < nx; i++) {
				const cell = s * cells + j * nx + i;
				if ((i === 0 || j === 0 || i === nx - 1 || j === ny - 1) && metal[cell] && !source[cell]) {
					sink[cell] = 1;
				}
			}
		}
	}
	// The capacity of a step: a cut's cost is its length (Cauchy and Crofton, for eight neighbours), scaled so that a cut across
	// copper that runs along the grid or at 45 degrees to it is its length: copper of the router runs so.
	const axial = step / (1 + Math.SQRT2), diagonal = step / (2 + Math.SQRT2);
	const nodes = 2 * cells;
	const residual = new Float64Array(nodes * 9);
	const neighbour = (node: number, d: number): number => {
		const s = node >= cells ? 1 : 0, cell = node - s * cells;
		if (d === 8) {
			return joined[cell] ? (1 - s) * cells + cell : -1;
		}
		const i = cell % nx + DX[d], j = Math.floor(cell / nx) + DY[d];
		return i < 0 || j < 0 || i >= nx || j >= ny ? -1 : s * cells + j * nx + i;
	};
	for (let node = 0; node < nodes; node++) {
		if (!metal[node]) {
			continue;
		}
		for (let d = 0; d < 9; d++) {
			const other = neighbour(node, d);
			if (other >= 0 && metal[other]) {
				residual[node * 9 + d] = d === 8 ? JOINED : d % 2 === 0 ? axial : diagonal;
			}
		}
	}
	const opposite = (d: number) => d === 8 ? 8 : (d + 4) % 8;
	const level = new Int32Array(nodes);
	const current = new Uint8Array(nodes);
	const queue = new Int32Array(nodes);
	const sources: number[] = [];
	for (let node = 0; node < nodes; node++) {
		if (source[node] && metal[node]) {
			sources.push(node);
		}
	}
	if (sources.length === 0) {
		return undefined;
	}
	const levels = (): boolean => {
		level.fill(-1);
		let head = 0, tail = 0;
		for (const node of sources) {
			level[node] = 0;
			queue[tail++] = node;
		}
		let reached = false;
		while (head < tail) {
			const node = queue[head++];
			if (sink[node]) {
				reached = true;
				continue;
			}
			for (let d = 0; d < 9; d++) {
				const other = neighbour(node, d);
				if (other >= 0 && level[other] < 0 && residual[node * 9 + d] > EPS) {
					level[other] = level[node] + 1;
					queue[tail++] = other;
				}
			}
		}
		return reached;
	};
	/** One way from a step where the current comes in to one where it goes, along the levels, and what it carries. */
	const path: number[] = [];
	const push = (start: number): number => {
		path.length = 0;
		if (level[start] !== 0) {
			return 0;
		}
		let node = start;
		for (; ;) {
			if (sink[node]) {
				let flow = Infinity;
				for (let k = 0; k < path.length; k += 2) {
					flow = Math.min(flow, residual[path[k] * 9 + path[k + 1]]);
				}
				for (let k = 0; k < path.length; k += 2) {
					const from = path[k], d = path[k + 1];
					residual[from * 9 + d] -= flow;
					residual[neighbour(from, d) * 9 + opposite(d)] += flow;
				}
				return flow;
			}
			let moved = false;
			while (current[node] < 9) {
				const d = current[node];
				const other = neighbour(node, d);
				if (other >= 0 && residual[node * 9 + d] > EPS && level[other] === level[node] + 1) {
					path.push(node, d);
					node = other;
					moved = true;
					break;
				}
				current[node]++;
			}
			if (!moved) {
				// A step from which no way leads on is passed over in this round.
				level[node] = -1;
				if (path.length === 0) {
					return 0;
				}
				const d = path.pop()!;
				node = path.pop()!;
				current[node] = d + 1;
			}
		}
	};
	let flow = 0;
	while (levels()) {
		current.fill(0);
		for (const start of sources) {
			for (let pushed = push(start); pushed > EPS; pushed = push(start)) {
				flow += pushed;
			}
		}
	}
	if (!(flow > EPS)) {
		return undefined;
	}
	// The cut: the steps the current can still reach, and the steps of the grid from them to those it cannot.
	levels();
	let sumX = 0, sumY = 0, weight = 0;
	const bySide = [0, 0];
	for (let node = 0; node < nodes; node++) {
		if (level[node] < 0 || sink[node]) {
			continue;
		}
		for (let d = 0; d < 8; d++) {
			const other = neighbour(node, d);
			if (other >= 0 && metal[other] && level[other] < 0) {
				const capacity = d % 2 === 0 ? axial : diagonal;
				const s = node >= cells ? 1 : 0, cell = node - s * cells, otherCell = other - s * cells;
				sumX += capacity * (centerX(cell % nx) + centerX(otherCell % nx)) / 2;
				sumY += capacity * (centerY(Math.floor(cell / nx)) + centerY(Math.floor(otherCell / nx))) / 2;
				weight += capacity;
				bySide[s] += capacity;
			}
		}
	}
	const at: BaseHalfBoardVec2 = weight > 0 ? [sumX / weight, sumY / weight] : layout.pads[pads[0]].at;
	return { width: flow, at, side: sides[bySide[1] > bySide[0] ? 1 : 0] };
}
