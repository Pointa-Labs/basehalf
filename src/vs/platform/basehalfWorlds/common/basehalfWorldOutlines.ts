/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfWorldProfile, BaseHalfWorldVec2 } from './basehalfWorldFormat.js';
import { BaseHalfWorldOutlinePiece } from './basehalfWorldKernel.js';

/**
 * A profile as the pieces of its outline, lines and arcs in order, each with
 * the name its side has in a step (docs/specs/worlds.md, "Steps that make a
 * shape"): `side.1`, `side.2`, and so on for the sides as they are given,
 * `corner.1` and so on for the rounded corners, each after the side it
 * follows, and `side` alone for a circle.
 */

/** A profile that makes no outline, in words for the file's author. */
export class BaseHalfWorldOutlineError extends Error { }

const DEGREES = 180 / Math.PI;

export function baseHalfWorldOutline(profile: BaseHalfWorldProfile): BaseHalfWorldOutlinePiece[] {
	switch (profile.kind) {
		case 'circle':
			return [{ kind: 'arc', name: 'side', center: profile.center, radius: profile.radius, start: 0, sweep: 360 }];
		case 'slot': {
			const r = profile.width / 2;
			const half = profile.length / 2 - r;
			const [cu, cv] = profile.center;
			return [
				{ kind: 'line', name: 'side.1', from: [cu - half, cv - r], to: [cu + half, cv - r] },
				{ kind: 'arc', name: 'side.2', center: [cu + half, cv], radius: r, start: -90, sweep: 180 },
				{ kind: 'line', name: 'side.3', from: [cu + half, cv + r], to: [cu - half, cv + r] },
				{ kind: 'arc', name: 'side.4', center: [cu - half, cv], radius: r, start: 90, sweep: 180 }
			];
		}
		case 'rect': {
			const [w, h] = profile.size;
			const [cu, cv] = profile.center;
			return polygonOutline([[cu - w / 2, cv - h / 2], [cu + w / 2, cv - h / 2], [cu + w / 2, cv + h / 2], [cu - w / 2, cv + h / 2]], profile.round);
		}
		case 'polygon':
			return polygonOutline(profile.points, profile.round);
		case 'path':
			return pathOutline(profile.start, profile.pieces);
	}
}

/** The lines and arcs of a path, from its first point round to it again. */
function pathOutline(start: BaseHalfWorldVec2, pieces: readonly { readonly through: BaseHalfWorldVec2 | undefined; readonly to: BaseHalfWorldVec2 }[]): BaseHalfWorldOutlinePiece[] {
	const same = (a: BaseHalfWorldVec2, b: BaseHalfWorldVec2) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-9;
	const outline: BaseHalfWorldOutlinePiece[] = [];
	let at = start;
	// A path that does not end where it began is closed by a line.
	const all = pieces.length > 0 && same(pieces[pieces.length - 1].to, start) ? pieces : [...pieces, { through: undefined, to: start }];
	for (const piece of all) {
		const name = `side.${outline.length + 1}`;
		if (same(piece.to, at)) {
			throw new BaseHalfWorldOutlineError(`two points of the outline are the same, ${JSON.stringify(piece.to)}`);
		}
		if (!piece.through) {
			outline.push({ kind: 'line', name, from: at, to: piece.to });
			at = piece.to;
			continue;
		}
		// The circle through the three points: its middle is as far from each.
		const [ax, ay] = at, [bx, by] = piece.through, [cx, cy] = piece.to;
		const twice = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
		const span = Math.max(Math.hypot(bx - ax, by - ay), Math.hypot(cx - bx, cy - by));
		if (Math.abs(twice) < 1e-9 * span * span) {
			throw new BaseHalfWorldOutlineError(`the three points of an arc lie on one line: ${JSON.stringify(at)}, ${JSON.stringify(piece.through)}, ${JSON.stringify(piece.to)}`);
		}
		const a2 = ax * ax + ay * ay, b2 = bx * bx + by * by, c2 = cx * cx + cy * cy;
		const center: BaseHalfWorldVec2 = [(a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / twice, (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / twice];
		const angle = (point: BaseHalfWorldVec2) => Math.atan2(point[1] - center[1], point[0] - center[0]) * DEGREES;
		const begin = angle(at);
		const turned = (to: number) => ((to - begin) % 360 + 360) % 360;
		// The arc goes the way that passes the middle point before the end.
		const counter = turned(angle(piece.to));
		const sweep = turned(angle(piece.through)) < counter ? counter : counter - 360;
		outline.push({ kind: 'arc', name, center, radius: Math.hypot(ax - center[0], ay - center[1]), start: begin, sweep });
		at = piece.to;
	}
	if (outline.length < 2) {
		throw new BaseHalfWorldOutlineError('a path of one line encloses nothing');
	}
	return outline;
}

/** The sides of a polygon from its first point on, and an arc at each corner that is rounded. */
function polygonOutline(points: readonly BaseHalfWorldVec2[], round: number): BaseHalfWorldOutlinePiece[] {
	const count = points.length;
	// Where each side begins and ends once its corners are rounded.
	const starts: BaseHalfWorldVec2[] = [];
	const ends: BaseHalfWorldVec2[] = [];
	const arcs: (BaseHalfWorldOutlinePiece | undefined)[] = [];
	for (let i = 0; i < count; i++) {
		const corner = points[i];
		const before = points[(i + count - 1) % count];
		const after = points[(i + 1) % count];
		const inX = corner[0] - before[0], inY = corner[1] - before[1];
		const outX = after[0] - corner[0], outY = after[1] - corner[1];
		const inLength = Math.hypot(inX, inY), outLength = Math.hypot(outX, outY);
		if (inLength < 1e-9 || outLength < 1e-9) {
			throw new BaseHalfWorldOutlineError(`two points of the outline are the same, ${JSON.stringify(corner)}`);
		}
		const turn = Math.atan2(inX * outY - inY * outX, inX * outX + inY * outY);
		if (round <= 0 || Math.abs(turn) < 1e-9) {
			starts[i] = corner;
			ends[(i + count - 1) % count] = corner;
			arcs[i] = undefined;
			continue;
		}
		if (Math.abs(Math.abs(turn) - Math.PI) < 1e-9) {
			throw new BaseHalfWorldOutlineError(`the outline turns back on itself at ${JSON.stringify(corner)}`);
		}
		// The arc touches both sides at this distance from the corner.
		const reach = round * Math.tan(Math.abs(turn) / 2);
		const tangentIn: BaseHalfWorldVec2 = [corner[0] - inX / inLength * reach, corner[1] - inY / inLength * reach];
		const tangentOut: BaseHalfWorldVec2 = [corner[0] + outX / outLength * reach, corner[1] + outY / outLength * reach];
		const side = turn > 0 ? 1 : -1;
		const center: BaseHalfWorldVec2 = [tangentIn[0] - side * inY / inLength * round, tangentIn[1] + side * inX / inLength * round];
		ends[(i + count - 1) % count] = tangentIn;
		starts[i] = tangentOut;
		arcs[i] = {
			kind: 'arc', name: `corner.${i === 0 ? count : i}`, center, radius: round,
			start: Math.atan2(tangentIn[1] - center[1], tangentIn[0] - center[0]) * DEGREES, sweep: turn * DEGREES
		};
	}
	const pieces: BaseHalfWorldOutlinePiece[] = [];
	for (let i = 0; i < count; i++) {
		const from = starts[i], to = ends[i];
		const sideX = points[(i + 1) % count][0] - points[i][0], sideY = points[(i + 1) % count][1] - points[i][1];
		const left = (to[0] - from[0]) * sideX + (to[1] - from[1]) * sideY;
		if (left < -1e-9) {
			throw new BaseHalfWorldOutlineError(`"round" is too large for the side from ${JSON.stringify(points[i])} to ${JSON.stringify(points[(i + 1) % count])}`);
		}
		if (left > 1e-9) {
			pieces.push({ kind: 'line', name: `side.${i + 1}`, from, to });
		}
		const arc = arcs[(i + 1) % count];
		if (arc) {
			pieces.push(arc);
		}
	}
	return pieces;
}

/** How far a point of the plane is from a piece of an outline. */
function distanceToPiece(piece: BaseHalfWorldOutlinePiece, u: number, v: number): number {
	if (piece.kind === 'line') {
		const dx = piece.to[0] - piece.from[0], dy = piece.to[1] - piece.from[1];
		const lengthSquared = dx * dx + dy * dy;
		const along = lengthSquared > 0 ? Math.max(0, Math.min(1, ((u - piece.from[0]) * dx + (v - piece.from[1]) * dy) / lengthSquared)) : 0;
		return Math.hypot(u - piece.from[0] - along * dx, v - piece.from[1] - along * dy);
	}
	const angle = Math.atan2(v - piece.center[1], u - piece.center[0]) * DEGREES;
	// How far the point's angle is into the arc, in the arc's own direction.
	const into = ((angle - piece.start) * Math.sign(piece.sweep) % 360 + 360) % 360;
	if (into <= Math.abs(piece.sweep) + 1e-9) {
		return Math.abs(Math.hypot(u - piece.center[0], v - piece.center[1]) - piece.radius);
	}
	const end = (angle: number) => Math.hypot(u - piece.center[0] - piece.radius * Math.cos(angle / DEGREES), v - piece.center[1] - piece.radius * Math.sin(angle / DEGREES));
	return Math.min(end(piece.start), end(piece.start + piece.sweep));
}

/** The piece of an outline that a point of the plane lies nearest to. */
export function nearestBaseHalfWorldOutlinePiece(outline: readonly BaseHalfWorldOutlinePiece[], u: number, v: number): BaseHalfWorldOutlinePiece {
	let nearest = outline[0];
	let least = Infinity;
	for (const piece of outline) {
		const distance = distanceToPiece(piece, u, v);
		if (distance < least) {
			least = distance;
			nearest = piece;
		}
	}
	return nearest;
}
