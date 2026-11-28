/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * A DXF file of flat outlines (docs/specs/worlds.md, "The command for
 * agents", `.dxf`): lines, arcs, and circles in millimetres, each on the
 * layer of its object, in the plain form of the format that every program
 * for cutting reads. The file says nothing of when it was written.
 */

/** A point of the plane. */
export type BaseHalfWorldFlatPoint = readonly [number, number];

/** A piece of an outline in the plane. An arc goes counter to the clock from `from` to `to`, both angles in degrees. */
export type BaseHalfWorldFlatPiece =
	| { readonly is: 'line'; readonly from: BaseHalfWorldFlatPoint; readonly to: BaseHalfWorldFlatPoint }
	| { readonly is: 'arc'; readonly center: BaseHalfWorldFlatPoint; readonly radius: number; readonly from: number; readonly to: number }
	| { readonly is: 'circle'; readonly center: BaseHalfWorldFlatPoint; readonly radius: number };

export interface IBaseHalfWorldFlatOutline {
	/** The name of the object, which is the name of its layer. */
	readonly name: string;
	readonly pieces: readonly BaseHalfWorldFlatPiece[];
}

/** A number as the file writes it: to a millionth, without a trail of zeros. */
function number(value: number): string {
	const rounded = Math.round(value * 1e6) / 1e6;
	return String(Object.is(rounded, -0) ? 0 : rounded);
}

/** An angle as the file writes it: from 0 up to 360, and not 360 itself. */
function degrees(value: number): string {
	const written = number(value);
	return written === '360' ? '0' : written;
}

/** The name of a layer: what the format takes of an object's name. */
function layer(name: string): string {
	return name.replace(/[^A-Za-z0-9_-]/g, '_') || '0';
}

export function encodeBaseHalfWorldDxf(outlines: readonly IBaseHalfWorldFlatOutline[]): string {
	const lines: string[] = [];
	const put = (...pairs: (string | number)[]) => {
		for (const each of pairs) {
			lines.push(String(each));
		}
	};
	// The header says the release of the format and that lengths are millimetres.
	put(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 9, '$INSUNITS', 70, 4, 9, '$MEASUREMENT', 70, 1, 0, 'ENDSEC');
	put(0, 'SECTION', 2, 'TABLES', 0, 'TABLE', 2, 'LAYER', 70, outlines.length);
	for (const outline of outlines) {
		put(0, 'LAYER', 2, layer(outline.name), 70, 0, 62, 7, 6, 'CONTINUOUS');
	}
	put(0, 'ENDTAB', 0, 'ENDSEC');
	put(0, 'SECTION', 2, 'ENTITIES');
	for (const outline of outlines) {
		const on = layer(outline.name);
		for (const piece of outline.pieces) {
			if (piece.is === 'line') {
				put(0, 'LINE', 8, on, 10, number(piece.from[0]), 20, number(piece.from[1]), 30, 0, 11, number(piece.to[0]), 21, number(piece.to[1]), 31, 0);
			} else if (piece.is === 'circle') {
				put(0, 'CIRCLE', 8, on, 10, number(piece.center[0]), 20, number(piece.center[1]), 30, 0, 40, number(piece.radius));
			} else {
				put(0, 'ARC', 8, on, 10, number(piece.center[0]), 20, number(piece.center[1]), 30, 0, 40, number(piece.radius), 50, degrees(piece.from), 51, degrees(piece.to));
			}
		}
	}
	put(0, 'ENDSEC', 0, 'EOF');
	return lines.join('\n') + '\n';
}

/** The angle of a point about a middle, in degrees from 0 up to 360. */
function angle(center: BaseHalfWorldFlatPoint, point: BaseHalfWorldFlatPoint): number {
	const degrees = Math.atan2(point[1] - center[1], point[0] - center[0]) * 180 / Math.PI;
	return degrees < 0 ? degrees + 360 : degrees;
}

/**
 * The arc of a circle through three points of the plane, from the first to
 * the last by way of the middle one; a circle where the first and the last
 * are one point. Nothing for three points on a line.
 */
export function baseHalfWorldFlatArc(from: BaseHalfWorldFlatPoint, middle: BaseHalfWorldFlatPoint, to: BaseHalfWorldFlatPoint): BaseHalfWorldFlatPiece | undefined {
	if (Math.hypot(to[0] - from[0], to[1] - from[1]) < 1e-9) {
		// A closed edge: its middle lies across the circle.
		const center: BaseHalfWorldFlatPoint = [(from[0] + middle[0]) / 2, (from[1] + middle[1]) / 2];
		const radius = Math.hypot(middle[0] - from[0], middle[1] - from[1]) / 2;
		return radius > 1e-9 ? { is: 'circle', center, radius } : undefined;
	}
	const ax = from[0], ay = from[1], bx = middle[0], by = middle[1], cx = to[0], cy = to[1];
	const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
	if (Math.abs(d) < 1e-12) {
		return undefined;
	}
	const a2 = ax * ax + ay * ay, b2 = bx * bx + by * by, c2 = cx * cx + cy * cy;
	// Adding 0 makes a middle of -0 one of 0.
	const center: BaseHalfWorldFlatPoint = [(a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / d + 0, (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / d + 0];
	const radius = Math.hypot(ax - center[0], ay - center[1]);
	// Counter to the clock from the first to the last where the middle lies on that way, and else from the last to the first.
	const start = angle(center, from), mid = angle(center, middle), end = angle(center, to);
	const turn = (value: number) => (value - start + 360) % 360;
	return turn(mid) < turn(end) ? { is: 'arc', center, radius, from: start, to: end } : { is: 'arc', center, radius, from: end, to: start };
}

/**
 * Arcs of one circle that together go all the way round are that circle:
 * the two halves a seam cuts a hole's edge into are one hole.
 */
export function joinBaseHalfWorldFlatCircles(pieces: readonly BaseHalfWorldFlatPiece[]): BaseHalfWorldFlatPiece[] {
	const out: BaseHalfWorldFlatPiece[] = [];
	const rings = new Map<string, { arcs: Extract<BaseHalfWorldFlatPiece, { is: 'arc' }>[]; swept: number }>();
	for (const piece of pieces) {
		if (piece.is !== 'arc') {
			out.push(piece);
			continue;
		}
		const key = `${piece.center[0].toFixed(5)},${piece.center[1].toFixed(5)},${piece.radius.toFixed(5)}`;
		const ring = rings.get(key) ?? { arcs: [], swept: 0 };
		ring.arcs.push(piece);
		ring.swept += (piece.to - piece.from + 360) % 360 || 360;
		rings.set(key, ring);
	}
	for (const ring of rings.values()) {
		if (Math.abs(ring.swept - 360) < 1e-4) {
			out.push({ is: 'circle', center: ring.arcs[0].center, radius: ring.arcs[0].radius });
		} else {
			out.push(...ring.arcs);
		}
	}
	return out;
}
