/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardVec2, IBaseHalfBoard, IBaseHalfBoardFootprint, IBaseHalfBoardFootprintPad } from './basehalfBoardFormat.js';
import { IBaseHalfBoardBox, IBaseHalfBoardShape, baseHalfBoardBoxesNear, baseHalfBoardInsideGap, baseHalfBoardRoundedRect, baseHalfBoardShapeBox, baseHalfBoardShapeGap, isInBaseHalfBoardPolygon, roundBaseHalfBoardNumber } from './basehalfBoardGeometry.js';

/**
 * The lines printed on a board beside its parts (docs/specs/boards.md,
 * "Printed lines"), as a factory prints them: no thinner than the board's
 * `silkWidth`, and cut away where they would come nearer than a margin to a
 * pad or a hole whose mask is open, or to the board's edge, or lie off the
 * board. And which pad a footprint's own lines mark, which whoever makes the
 * board reads as a light's cathode ("A light's mark"), with the note of the
 * report for a light whose mark is beside its anode.
 */

/** How near a printed line comes, at the least, to a pad or a hole whose mask is open, and to the board's edge. */
export const BASEHALF_BOARD_PRINT_MARGIN = 0.1;

/**
 * How much nearer than its distance a line may pass and not be cut: what
 * arithmetic cannot tell from the distance, so that a line drawn at the
 * distance, also along a side or turned by any angle, is whole.
 */
const PASSES = 1e-7;

/** By how much more of their length a footprint's lines lie beside one pin's pads than beside the other's, at least, to mark it. */
const MARK_LEAD = 0.1;

/** The longest step along a line at which it is measured which pads it lies beside. */
const MARK_STEP = 0.005;

/** A line as it is printed: the points it goes through, and its width. */
export interface IBaseHalfBoardLine {
	readonly points: readonly BaseHalfBoardVec2[];
	readonly width: number;
}

/**
 * A line to print, in the frame where it is cut and in a frame of its own:
 * on the board, and about its footprint's origin, before the part is turned,
 * mirrored, or moved. A piece is cut at the same share of its length in both.
 */
export interface IBaseHalfBoardLineToPrint {
	/** The points where the line is cut. */
	readonly points: readonly BaseHalfBoardVec2[];
	/** The same points in the line's own frame. */
	readonly own: readonly BaseHalfBoardVec2[];
	readonly width: number;
}

/** What the lines of one side keep away from. */
export interface IBaseHalfBoardPrintBounds {
	/** The pads of the side and the holes without copper, where the mask is open. */
	readonly open: readonly IBaseHalfBoardShape[];
	/** The box around each of `open`. */
	readonly boxes: readonly IBaseHalfBoardBox[];
	/** The board's outline, outside which nothing is printed: nothing for a footprint pictured alone. */
	readonly outline: readonly BaseHalfBoardVec2[] | undefined;
}

/** What the lines of one side keep away from: the shapes where the mask is open, and the board's outline where there is a board. */
export function baseHalfBoardPrintBounds(open: readonly IBaseHalfBoardShape[], outline: readonly BaseHalfBoardVec2[] | undefined): IBaseHalfBoardPrintBounds {
	return { open, boxes: open.map(baseHalfBoardShapeBox), outline };
}

/** The lines as they are printed, and the same lines in their own frame. */
export interface IBaseHalfBoardPrinted {
	readonly lines: IBaseHalfBoardLine[];
	readonly own: IBaseHalfBoardLine[];
}

type Share = readonly [number, number];

function cross(ax: number, ay: number, bx: number, by: number): number {
	return ax * by - ay * bx;
}

/** Where `alpha + beta * t` lies from `least` to `most`: an interval of `t`, every `t`, or none. */
function within(alpha: number, beta: number, least: number, most: number): Share | undefined {
	if (beta === 0) {
		return alpha >= least && alpha <= most ? [-Infinity, Infinity] : undefined;
	}
	const from = (least - alpha) / beta, to = (most - alpha) / beta;
	return from < to ? [from, to] : [to, from];
}

/**
 * The share of the line piece from `a` by `u` (the points `a + t * u` for `t`
 * from 0 to 1) that lies nearer than `reach` to the line piece from `c` to
 * `e`, or to the point `c` where `e` is `c`. What lies near a line piece is
 * the capsule about it, the round ends and the band between them, which a
 * line meets in one interval.
 */
function nearPiece(a: BaseHalfBoardVec2, u: BaseHalfBoardVec2, c: BaseHalfBoardVec2, e: BaseHalfBoardVec2, reach: number): Share[] {
	const shares: Share[] = [];
	const uu = u[0] * u[0] + u[1] * u[1];
	const end = (q: BaseHalfBoardVec2) => {
		const dx = a[0] - q[0], dy = a[1] - q[1];
		const b = u[0] * dx + u[1] * dy, given = dx * dx + dy * dy - reach * reach;
		const room = b * b - uu * given;
		if (room > 0) {
			const root = Math.sqrt(room);
			shares.push([(-b - root) / uu, (-b + root) / uu]);
		}
	};
	end(c);
	const vx = e[0] - c[0], vy = e[1] - c[1];
	const vv = vx * vx + vy * vy;
	if (vv > 0) {
		end(e);
		const length = Math.sqrt(vv);
		const ax = a[0] - c[0], ay = a[1] - c[1];
		// Along the side from its start to its end, and less than `reach` across it.
		const along = within((ax * vx + ay * vy) / vv, (u[0] * vx + u[1] * vy) / vv, 0, 1);
		const across = within(cross(ax, ay, vx, vy) / length, cross(u[0], u[1], vx, vy) / length, -reach, reach);
		if (along && across && Math.min(along[1], across[1]) > Math.max(along[0], across[0])) {
			shares.push([Math.max(along[0], across[0]), Math.min(along[1], across[1])]);
		}
	}
	if (shares.length === 0) {
		return [];
	}
	return [[Math.min(...shares.map(share => share[0])), Math.max(...shares.map(share => share[1]))]];
}

/** The line piece from `a` by `u` cut where it crosses a polygon's sides: each share with whether it lies within the polygon. */
function polygonShares(a: BaseHalfBoardVec2, u: BaseHalfBoardVec2, polygon: readonly BaseHalfBoardVec2[]): { readonly share: Share; readonly inside: boolean }[] {
	const crossings = [0, 1];
	for (let i = 0; i < polygon.length; i++) {
		const p = polygon[i], q = polygon[(i + 1) % polygon.length];
		const wx = q[0] - p[0], wy = q[1] - p[1];
		const denominator = cross(u[0], u[1], wx, wy);
		// A side along the piece is met by the band about it, which every cut here has.
		if (denominator === 0) {
			continue;
		}
		const px = p[0] - a[0], py = p[1] - a[1];
		const t = cross(px, py, wx, wy) / denominator, s = cross(px, py, u[0], u[1]) / denominator;
		if (t > 0 && t < 1 && s >= 0 && s <= 1) {
			crossings.push(t);
		}
	}
	crossings.sort((x, y) => x - y);
	const shares: { share: Share; inside: boolean }[] = [];
	for (let i = 1; i < crossings.length; i++) {
		const from = crossings[i - 1], to = crossings[i];
		if (to > from) {
			const middle = (from + to) / 2;
			shares.push({ share: [from, to], inside: isInBaseHalfBoardPolygon([a[0] + middle * u[0], a[1] + middle * u[1]], polygon) });
		}
	}
	return shares;
}

/** The share of the line piece from `a` by `u` that lies nearer than `reach` to a shape's points: within them, or near a side. */
function nearPoints(a: BaseHalfBoardVec2, u: BaseHalfBoardVec2, points: readonly BaseHalfBoardVec2[], reach: number): Share[] {
	if (points.length < 3) {
		return nearPiece(a, u, points[0], points[points.length - 1], reach);
	}
	const shares = polygonShares(a, u, points).filter(one => one.inside).map(one => one.share);
	for (let i = 0; i < points.length; i++) {
		shares.push(...nearPiece(a, u, points[i], points[(i + 1) % points.length], reach));
	}
	return shares;
}

/** Whether a point is clear of what a line keeps away from, by `reach`. */
function clear(point: BaseHalfBoardVec2, reach: number, bounds: IBaseHalfBoardPrintBounds): boolean {
	const at: IBaseHalfBoardShape = { points: [point], radius: 0 };
	return bounds.open.every(shape => baseHalfBoardShapeGap(at, shape).gap >= reach)
		&& (!bounds.outline || baseHalfBoardInsideGap(at, bounds.outline).gap >= reach);
}

/**
 * The shares of the line piece from `a` to `b` that are printed, in order,
 * for a line whose middle keeps `distance` from what it keeps away from: all
 * of it where nothing cuts it, as `[0, 1]`, and otherwise what is left
 * between the cuts.
 */
function printedShares(a: BaseHalfBoardVec2, b: BaseHalfBoardVec2, distance: number, bounds: IBaseHalfBoardPrintBounds): Share[] {
	const reach = distance - PASSES;
	const u: BaseHalfBoardVec2 = [b[0] - a[0], b[1] - a[1]];
	if (u[0] === 0 && u[1] === 0) {
		return clear(a, reach, bounds) ? [[0, 1]] : [];
	}
	const box: IBaseHalfBoardBox = { min: [Math.min(a[0], b[0]), Math.min(a[1], b[1])], max: [Math.max(a[0], b[0]), Math.max(a[1], b[1])] };
	const cut: Share[] = [];
	bounds.open.forEach((shape, index) => {
		if (baseHalfBoardBoxesNear(box, bounds.boxes[index], reach)) {
			cut.push(...nearPoints(a, u, shape.points, reach + shape.radius));
		}
	});
	const outline = bounds.outline;
	if (outline) {
		// Outside the board nothing is printed, and within it nothing nearer the edge than the margin.
		cut.push(...polygonShares(a, u, outline).filter(one => !one.inside).map(one => one.share));
		for (let i = 0; i < outline.length; i++) {
			const p = outline[i], q = outline[(i + 1) % outline.length];
			const side: IBaseHalfBoardBox = { min: [Math.min(p[0], q[0]), Math.min(p[1], q[1])], max: [Math.max(p[0], q[0]), Math.max(p[1], q[1])] };
			if (baseHalfBoardBoxesNear(box, side, reach)) {
				cut.push(...nearPiece(a, u, p, q, reach));
			}
		}
	}
	const sorted = cut.map(([from, to]): Share => [Math.max(0, from), Math.min(1, to)]).filter(([from, to]) => to > from).sort((x, y) => x[0] - y[0]);
	const printed: Share[] = [];
	let from = 0;
	for (const [start, end] of sorted) {
		if (start > from) {
			printed.push([from, start]);
		}
		from = Math.max(from, end);
	}
	if (from < 1) {
		printed.push([from, 1]);
	}
	return printed;
}

/** The point at a share of the piece from `points[k - 1]` to `points[k]`: either end as it is, and between them to the millionth. */
function pointAt(points: readonly BaseHalfBoardVec2[], k: number, t: number): BaseHalfBoardVec2 {
	if (t === 0) {
		return points[k - 1];
	}
	if (t === 1) {
		return points[k];
	}
	const a = points[k - 1], b = points[k];
	return [roundBaseHalfBoardNumber(a[0] + t * (b[0] - a[0])), roundBaseHalfBoardNumber(a[1] + t * (b[1] - a[1]))];
}

/** The length of a line through some points. */
function lengthOf(points: readonly BaseHalfBoardVec2[]): number {
	let length = 0;
	for (let k = 1; k < points.length; k++) {
		length += Math.hypot(points[k][0] - points[k - 1][0], points[k][1] - points[k - 1][1]);
	}
	return length;
}

/**
 * What is printed of some lines of one side: each at least `least` wide,
 * and cut where its middle would come nearer than half its width and the
 * margin to what it keeps away from, or lie outside the board. Each
 * straight piece is cut into the pieces that remain, and pieces that are
 * left whole stay joined, so a line that nothing cuts is the same line, its
 * points the same numbers. What a cut leaves of a line that is shorter than
 * the line is wide would print as a dot, and is left out.
 */
export function printBaseHalfBoardLines(lines: readonly IBaseHalfBoardLineToPrint[], bounds: IBaseHalfBoardPrintBounds, least: number): IBaseHalfBoardPrinted {
	const printed: IBaseHalfBoardLine[] = [], own: IBaseHalfBoardLine[] = [];
	for (const line of lines) {
		const width = Math.max(line.width, least);
		const distance = width / 2 + BASEHALF_BOARD_PRINT_MARGIN;
		// The pieces joined into lines, in both frames, and whether anything of the line was cut.
		const runs: { readonly points: BaseHalfBoardVec2[]; readonly own: BaseHalfBoardVec2[] }[] = [];
		let open = false, cut = false;
		for (let k = 1; k < line.points.length; k++) {
			const shares = printedShares(line.points[k - 1], line.points[k], distance, bounds);
			if (shares.length !== 1 || shares[0][0] !== 0 || shares[0][1] !== 1) {
				cut = true;
			}
			if (shares.length === 0) {
				open = false;
			}
			for (const [from, to] of shares) {
				// A piece that begins at its start goes on from the piece before, where that was left whole to its end.
				if (from > 0 || !open) {
					runs.push({ points: [pointAt(line.points, k, from)], own: [pointAt(line.own, k, from)] });
				}
				runs[runs.length - 1].points.push(pointAt(line.points, k, to));
				runs[runs.length - 1].own.push(pointAt(line.own, k, to));
				open = to === 1;
			}
		}
		for (const run of runs) {
			if (!cut || lengthOf(run.points) >= width) {
				printed.push({ points: run.points, width });
				own.push({ points: run.own, width });
			}
		}
	}
	return { lines: printed, own };
}

/** The shape of a footprint's pad, about the footprint's origin. */
function padShape(pad: IBaseHalfBoardFootprintPad): IBaseHalfBoardShape {
	return pad.corners
		? { points: pad.corners.map(corner => [pad.at[0] + corner[0], pad.at[1] + corner[1]] as const), radius: 0 }
		: baseHalfBoardRoundedRect(pad.at, pad.size, pad.round, pad.rotate);
}

/**
 * The lines of a footprint alone as they are printed (Boards, "The picture
 * of a footprint"): cut at its own pads and holes, which are all open, and at
 * least `least` wide.
 */
export function printBaseHalfBoardFootprintLines(footprint: IBaseHalfBoardFootprint, least: number): IBaseHalfBoardLine[] {
	const open = [...footprint.pads.map(padShape), ...footprint.holes.map((hole): IBaseHalfBoardShape => ({ points: [hole.at], radius: hole.diameter / 2 }))];
	return printBaseHalfBoardLines(footprint.lines.map(line => ({ points: line.points, own: line.points, width: line.width })), baseHalfBoardPrintBounds(open, undefined), least).lines;
}

/**
 * Which of two pins a footprint's own printed lines mark, each pin the
 * number of its pads (Boards, "A light's mark"): the pin whose pads more of
 * the lines' length lies nearer to, by a tenth of a millimetre or more.
 * Nothing where the lines lie as much beside both, as an outline around both
 * pads does, or where the footprint prints none.
 */
export function baseHalfBoardMarkedPin(footprint: IBaseHalfBoardFootprint, first: string, second: string, firstPads: readonly string[] = [first], secondPads: readonly string[] = [second]): string | undefined {
	// A pin of several pads is all of them (D175).
	const shapes = (pins: readonly string[]) => footprint.pads.filter(pad => pins.includes(pad.pin)).map(padShape);
	const firsts = shapes(firstPads), seconds = shapes(secondPads);
	if (firsts.length === 0 || seconds.length === 0) {
		return undefined;
	}
	const nearest = (point: BaseHalfBoardVec2, pads: readonly IBaseHalfBoardShape[]) => Math.min(...pads.map(pad => baseHalfBoardShapeGap({ points: [point], radius: 0 }, pad).gap));
	// The length that lies nearer the first pin's pads, less the length that lies nearer the second's.
	let lead = 0;
	for (const line of footprint.lines) {
		for (let k = 1; k < line.points.length; k++) {
			const a = line.points[k - 1], b = line.points[k];
			const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
			const steps = Math.max(1, Math.ceil(length / MARK_STEP));
			for (let i = 0; i < steps; i++) {
				const t = (i + 0.5) / steps;
				const point: BaseHalfBoardVec2 = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
				const toFirst = nearest(point, firsts), toSecond = nearest(point, seconds);
				lead += toFirst < toSecond ? length / steps : toSecond < toFirst ? -length / steps : 0;
			}
		}
	}
	return lead >= MARK_LEAD ? first : lead <= -MARK_LEAD ? second : undefined;
}

/** What the report says of a part that is no finding: the board is right, and will be read wrongly. */
export interface IBaseHalfBoardNote {
	/** The part the note is about. */
	readonly part: string;
	/** What will be read wrongly, and what to change, in a sentence. */
	readonly message: string;
}

/** A pad's number as a board file writes it in `pins`: a whole number bare, and any other in quotes. */
function pinText(pin: string): string {
	return /^(0|[1-9]\d*)$/.test(pin) ? pin : JSON.stringify(pin);
}

/**
 * The notes of a board (Boards, "A light's mark"): each light, a part whose
 * model is `led`, whose footprint's printed lines mark its anode's pad, which
 * whoever assembles or inspects the board reads as its cathode.
 */
export function baseHalfBoardNotes(board: IBaseHalfBoard): IBaseHalfBoardNote[] {
	const notes: IBaseHalfBoardNote[] = [];
	for (const part of board.parts) {
		if (part.model?.is !== 'led') {
			continue;
		}
		// The model names its pins, or the footprint numbers its pads so.
		const cathode = part.pins.get('K') ?? 'K', anode = part.pins.get('A') ?? 'A';
		if (cathode === anode || baseHalfBoardMarkedPin(part.footprint, cathode, anode, part.pinPads.get('K'), part.pinPads.get('A')) !== anode) {
			continue;
		}
		// The pads are given to the pins anew only where the file names them; numbers of the footprint's own stay where they are.
		const change = part.pins.has('K') && part.pins.has('A')
			? `Give the cathode the marked pad, "pins": { "K": ${pinText(anode)}, "A": ${pinText(cathode)} }, or take a footprint that marks pad ${cathode}.`
			: `Take a footprint that marks pad ${cathode}.`;
		notes.push({ part: part.name, message: `The printed lines of ${part.name} mark its pad ${anode}, and whoever assembles or inspects the board reads that mark as a light's cathode; its cathode, K, is pad ${cathode}. ${change}` });
	}
	return notes;
}
