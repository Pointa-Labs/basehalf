/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfWorldVec3 } from '../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { BASEHALF_WORLD_TRAIL_KEPT_MOST } from '../../../../platform/basehalfWorlds/common/basehalfWorldTrails.js';

/**
 * A trail as the world view draws it (docs/specs/world-running.md, "A run in
 * the world view", "A trail", D189): the points a run told of it, four
 * numbers each, in a buffer whose drawn range grows. The points kept for good
 * come first, in the order of the path; the stretch being made stands after
 * them, written anew each time it is told; and the point after the last
 * begins a polyline, so that the last piece ends there. The scene draws from
 * these numbers as they are and takes again only those that changed. Told by
 * numbers, so that it is tested without a graphics context.
 */

/** The points of the stretch being made that a trail has room for: the runner keeps a stretch in pieces of 4,096 points, and no more of it stands. */
const STANDING_MOST = 4096;

/** The tube a trail is drawn as is this wide, in millimetres: the bore of the common nozzle. */
export const BASEHALF_WORLD_TRAIL_WIDTH = 0.4;
/** A trail is drawn never thinner than this, in pixels of the view, so that a long trail seen whole stays a line. */
export const BASEHALF_WORLD_TRAIL_LEAST_PIXELS = 2;

export class BaseHalfWorldDrawnTrail {

	/** Four numbers a point: x, y, z, and 1 where it begins a polyline; with room for the points kept, the stretch being made, and the point after the last. */
	readonly points = new Float32Array((BASEHALF_WORLD_TRAIL_KEPT_MOST + STANDING_MOST + 1) * 4);
	/** The points kept for good. */
	private keptCount = 0;
	/** The points drawn: those kept, and the stretch being made after them. */
	private drawn = 0;
	/** The first point that changed since the scene last took the points; infinite while none did. */
	private changedFrom = 0;
	/** The points kept when the run began, which a new start puts the trail back to. */
	private base = 0;
	/** The polylines that the points kept begin, and those of the stretch being made. */
	private keptPolylines = 0;
	private standingPolylines = 0;
	private least: [number, number, number] = [Infinity, Infinity, Infinity];
	private most: [number, number, number] = [-Infinity, -Infinity, -Infinity];

	constructor() {
		this.end();
	}

	get kept(): number {
		return this.keptCount;
	}

	get count(): number {
		return this.drawn;
	}

	get changed(): number {
		return this.changedFrom;
	}

	/** How many polylines are drawn. */
	get polylines(): number {
		return this.keptPolylines + this.standingPolylines;
	}

	/** The box of the points drawn, or nothing for a trail with none. */
	get box(): { readonly min: BaseHalfWorldVec3; readonly max: BaseHalfWorldVec3 } | undefined {
		return this.drawn > 0 ? { min: [...this.least], max: [...this.most] } : undefined;
	}

	/**
	 * What a run told: the points its path kept for good since it last told,
	 * which follow those kept, and the stretch being made after them as it
	 * stands, in place of the one told before. The trail keeps the first
	 * 100,000 points, the runner's own limit; the stretch being made is drawn
	 * while it follows them.
	 */
	grow(kept: Float32Array, standing: Float32Array): void {
		const from = this.keptCount;
		const room = BASEHALF_WORLD_TRAIL_KEPT_MOST - from;
		const adding = Math.min(room, Math.floor(kept.length / 4));
		this.points.set(kept.subarray(0, adding * 4), from * 4);
		this.keptCount += adding;
		this.keptPolylines += this.begins(from, this.keptCount);
		const full = adding < kept.length / 4 || this.keptCount >= BASEHALF_WORLD_TRAIL_KEPT_MOST;
		const stands = full ? 0 : Math.min(STANDING_MOST, Math.floor(standing.length / 4));
		this.points.set(standing.subarray(0, stands * 4), this.keptCount * 4);
		this.drawn = this.keptCount + stands;
		this.standingPolylines = this.begins(this.keptCount, this.drawn);
		this.widen(from, this.drawn);
		this.changedFrom = Math.min(this.changedFrom, from);
		this.end();
	}

	/** The run ended: the stretch being made stays as it was last told, as points kept. */
	settle(): void {
		this.keptCount = this.drawn;
		this.keptPolylines += this.standingPolylines;
		this.standingPolylines = 0;
	}

	/** A run begins: what is drawn stays, and the run's own points follow it; a new start puts the trail back to here. */
	begin(): void {
		this.settle();
		this.base = this.keptCount;
	}

	/** A new start: the points of the run that began after the last `begin` go. */
	back(): void {
		this.settle();
		if (this.drawn !== this.base) {
			this.cut(this.base);
		}
	}

	/** The trail goes: nothing of it is drawn. */
	clear(): void {
		this.base = 0;
		this.cut(0);
	}

	/** The scene took the points that changed. */
	taken(): void {
		this.changedFrom = Infinity;
	}

	/** Keeps the first points, and no more. */
	private cut(to: number): void {
		this.keptCount = this.drawn = to;
		this.keptPolylines = this.begins(0, to);
		this.standingPolylines = 0;
		this.least = [Infinity, Infinity, Infinity];
		this.most = [-Infinity, -Infinity, -Infinity];
		this.widen(0, to);
		this.changedFrom = Math.min(this.changedFrom, to);
		this.end();
	}

	/** How many of the points from one place to another begin a polyline. */
	private begins(from: number, to: number): number {
		let polylines = 0;
		for (let point = from; point < to; point++) {
			polylines += this.points[point * 4 + 3] > 0.5 ? 1 : 0;
		}
		return polylines;
	}

	private widen(from: number, to: number): void {
		for (let point = from; point < to; point++) {
			for (let axis = 0; axis < 3; axis++) {
				const value = this.points[point * 4 + axis];
				this.least[axis] = Math.min(this.least[axis], value);
				this.most[axis] = Math.max(this.most[axis], value);
			}
		}
	}

	/** The point after the last begins a polyline: the last piece ends at the last point. */
	private end(): void {
		this.points.fill(0, this.drawn * 4, this.drawn * 4 + 3);
		this.points[this.drawn * 4 + 3] = 1;
	}
}
