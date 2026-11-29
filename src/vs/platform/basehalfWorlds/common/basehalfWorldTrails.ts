/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfWorldVec2, BaseHalfWorldVec3, BaseHalfWorldWritten, IBaseHalfWorldWrittenPlacement } from './basehalfWorldFormat.js';
import { placementOf, rigidOf } from './basehalfWorldPlacements.js';

/**
 * The path a trail keeps (docs/specs/world-running.md, "Trails"): the point
 * of an object, where its placement puts it at the joints' values, for each
 * stretch of the run while the trail is made; kept to within a tolerance of
 * its way, with its length, its box, its layers by height, and what the
 * report says of it. Nothing here knows a board or a run: the run of a world
 * gives the points.
 */

/** Every point of a trail's way is within this of the path kept, in the world's unit. */
export const BASEHALF_WORLD_TRAIL_WITHIN = 0.05;
/** The points of a trail's path that a run keeps, at most; its length, box, and layers hold all of it. */
export const BASEHALF_WORLD_TRAIL_KEPT_MOST = 100_000;
/** The points of a trail's path that a report gives, at most. */
export const BASEHALF_WORLD_TRAIL_REPORT_MOST = 1000;
/** The tolerances a report draws a path to, the least first, until it fits. */
const REPORT_WITHIN = [0.05, 0.1, 0.2, 0.4, 0.8, 1.6];
/** The points of a stretch that are kept to their tolerance at once: a stretch of more is kept in pieces of this many. */
const PIECE = 4096;
/** A point kept between two others that is within this of the line between them is on it, and is left out: as where two pieces meet on a straight line. */
const ON_THE_LINE = 1e-6;
/** The layers a report gives, at most; beyond that it gives their count. */
const LAYERS_MOST = 200;
/** A layer is told by its height to a thousandth of the world's unit. */
const HEIGHT = 1000;

/**
 * Where a placement written in a file puts a point, with each number worked
 * out by `value`: turned by `rotate` and moved to `at`, then turned about
 * each line of its turns, as the builder of worlds places an object.
 */
export function baseHalfWorldWrittenPlace(placement: IBaseHalfWorldWrittenPlacement, value: (written: BaseHalfWorldWritten) => number): (point: BaseHalfWorldVec3) => BaseHalfWorldVec3 {
	const three = (written: readonly BaseHalfWorldWritten[]): BaseHalfWorldVec3 => [value(written[0]), value(written[1]), value(written[2])];
	const places = [placementOf(three(placement.rotate), three(placement.at))];
	for (const turn of placement.turns) {
		const axis = three(turn.axis);
		const size = Math.hypot(axis[0], axis[1], axis[2]);
		const rigid = rigidOf({ turn: { at: three(turn.at), axis: [axis[0] / size, axis[1] / size, axis[2] / size], angle: value(turn.angle) }, move: [0, 0, 0] });
		places.push(placementOf(rigid.rotate, rigid.move));
	}
	return point => places.reduce((at, place) => place(at), point);
}

/** A layer of a trail in its report: its height, the length of its pieces, and their box in `x` and `y`. */
export interface IBaseHalfWorldRunTrailLayer {
	readonly z: number;
	readonly length: number;
	readonly box: readonly [BaseHalfWorldVec2, BaseHalfWorldVec2];
}

/** What the report says of a trail (docs/specs/world-running.md, "The command for agents"). */
export interface IBaseHalfWorldRunTrail {
	readonly length: number;
	/** Its least and its most corner, for a trail that was made. */
	readonly box?: readonly [BaseHalfWorldVec3, BaseHalfWorldVec3];
	/** Its layers by height, the lowest first, or their count where there are more than a report lists. */
	readonly layers: readonly IBaseHalfWorldRunTrailLayer[] | number;
	/** Its polylines, within `within` of the path kept, with no more than 1,000 points in all, and how many polylines are left out where they did not fit. */
	readonly path: { readonly within: number; readonly polylines: readonly (readonly BaseHalfWorldVec3[])[]; readonly more?: number };
	readonly note?: string;
}

/** A trail while a run goes: whether it is being made, its path so far, and its length so far. */
export interface IBaseHalfWorldRunTrailNow {
	readonly making: boolean;
	/** The polylines kept, and the stretch that is being made as it stands, each a list of points. */
	readonly polylines: readonly (readonly BaseHalfWorldVec3[])[];
	readonly length: number;
}

/**
 * What a trail's path grew by from a point of it on (docs/specs/world-running.md,
 * "The runner", D189): the points kept for good, in the order of the path,
 * each with whether it begins a polyline; and the stretch being made after
 * them, as it stands, which the points to come may change.
 */
export interface IBaseHalfWorldRunTrailGrown {
	/** The points kept for good from the point asked from on, at most as many as asked. */
	readonly points: readonly BaseHalfWorldVec3[];
	/** For each of `points`, whether it begins a polyline. */
	readonly begins: readonly boolean[];
	/** How many points the path has kept for good in all. */
	readonly kept: number;
	/** The stretch being made after the points kept for good, as it stands: nothing while none is made, and while points kept for good are left to give. */
	readonly open: readonly BaseHalfWorldVec3[];
	/** Whether the first point of `open` begins a polyline: the stretch being made has no point kept for good yet. */
	readonly opens: boolean;
}

function distance(a: BaseHalfWorldVec3, b: BaseHalfWorldVec3): number {
	return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
}

/** How far a point is from the piece of a line between two points. */
function fromPiece(point: BaseHalfWorldVec3, a: BaseHalfWorldVec3, b: BaseHalfWorldVec3): number {
	const along = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
	const length = along[0] * along[0] + along[1] * along[1] + along[2] * along[2];
	const share = length === 0 ? 0 : Math.max(0, Math.min(1, ((point[0] - a[0]) * along[0] + (point[1] - a[1]) * along[1] + (point[2] - a[2]) * along[2]) / length));
	return Math.hypot(point[0] - a[0] - share * along[0], point[1] - a[1] - share * along[1], point[2] - a[2] - share * along[2]);
}

/**
 * The points of a polyline that are kept within a tolerance of it, by their
 * places: its two ends, and between them the point farthest from the line
 * of the two points kept on either side, where it is farther than the
 * tolerance, again and again (the rule of Douglas and Peucker).
 */
function kept(points: readonly BaseHalfWorldVec3[], within: number): number[] {
	if (points.length < 3) {
		return points.map((_, index) => index);
	}
	const keep = new Uint8Array(points.length);
	keep[0] = keep[points.length - 1] = 1;
	const pieces: [number, number][] = [[0, points.length - 1]];
	for (let piece = pieces.pop(); piece; piece = pieces.pop()) {
		const [from, to] = piece;
		let farthest = -1, far = within;
		for (let index = from + 1; index < to; index++) {
			const away = fromPiece(points[index], points[from], points[to]);
			if (away > far) {
				far = away;
				farthest = index;
			}
		}
		if (farthest >= 0) {
			keep[farthest] = 1;
			pieces.push([from, farthest], [farthest, to]);
		}
	}
	const places: number[] = [];
	keep.forEach((one, index) => {
		if (one) {
			places.push(index);
		}
	});
	return places;
}

function thousandth(value: number): number {
	return Math.round(value * 1000) / 1000 + 0;
}

function pointOf(point: BaseHalfWorldVec3): BaseHalfWorldVec3 {
	return [thousandth(point[0]), thousandth(point[1]), thousandth(point[2])];
}

interface ILayer {
	length: number;
	least: [number, number];
	most: [number, number];
}

/**
 * The path of a trail, stretch by stretch: each stretch is a polyline,
 * kept to within {@link BASEHALF_WORLD_TRAIL_WITHIN} of its way, a piece of
 * at most 4,096 points at a time, with the length of what is kept, the box of
 * every point, and the layers of its pieces by height. A point kept where two
 * pieces meet is left out where it lies on the line between its neighbours.
 */
export class BaseHalfWorldTrailPath {

	/** The polylines kept, the last the stretch being made while one is. */
	private readonly polylines: BaseHalfWorldVec3[][] = [];
	/** The points of the stretch being made since its last point that is kept, which is the first of them. */
	private buffer: BaseHalfWorldVec3[] = [];
	private making = false;
	private points = 0;
	/** Whether a point was not kept for want of room. */
	private cut = false;
	private length = 0;
	private least: [number, number, number] | undefined;
	private most: [number, number, number] | undefined;
	private readonly layers = new Map<number, ILayer>();
	/**
	 * The stretch being made as it stands, by the places of its points in the
	 * buffer: kept to the tolerance piece by piece as it grew, so that a view
	 * that asks for it at each of its frames costs what it grew by since.
	 * Nothing until it is first asked for, and again when the buffer begins
	 * anew.
	 */
	private standingPlaces: number[] | undefined;

	/** Whether a stretch is being made. */
	get open(): boolean {
		return this.making;
	}

	/** The point is where the stretch being made goes on to, or where a new one begins. */
	add(point: BaseHalfWorldVec3): void {
		this.least = this.least ? [Math.min(this.least[0], point[0]), Math.min(this.least[1], point[1]), Math.min(this.least[2], point[2])] : [point[0], point[1], point[2]];
		this.most = this.most ? [Math.max(this.most[0], point[0]), Math.max(this.most[1], point[1]), Math.max(this.most[2], point[2])] : [point[0], point[1], point[2]];
		if (!this.making) {
			this.making = true;
			this.buffer = [point];
			this.standingPlaces = undefined;
			this.keep([], point, true);
			return;
		}
		const last = this.buffer[this.buffer.length - 1];
		if (last[0] === point[0] && last[1] === point[1] && last[2] === point[2]) {
			return;
		}
		this.buffer.push(point);
		if (this.buffer.length >= PIECE) {
			this.flush();
		}
	}

	/** The stretch being made ends where it last went. */
	end(): void {
		if (this.making) {
			this.flush();
			this.making = false;
			this.buffer = [];
			this.standingPlaces = undefined;
		}
	}

	/** Keeps the points of the stretch so far that are within the tolerance of it, from the first, which is kept already. */
	private flush(): void {
		const places = kept(this.buffer, BASEHALF_WORLD_TRAIL_WITHIN);
		for (let index = 1; index < places.length; index++) {
			this.keep(this.buffer[places[index - 1]], this.buffer[places[index]], false);
		}
		this.buffer = [this.buffer[this.buffer.length - 1]];
		this.standingPlaces = undefined;
	}

	/** A point that is kept, after the one before it, which is nothing where it begins a polyline: its piece is measured and put in its layer. */
	private keep(from: BaseHalfWorldVec3 | readonly [], point: BaseHalfWorldVec3, begins: boolean): void {
		if (this.points < BASEHALF_WORLD_TRAIL_KEPT_MOST) {
			const polyline = this.polylines[this.polylines.length - 1];
			if (begins) {
				this.polylines.push([point]);
				this.points++;
			} else if (polyline.length >= 2 && fromPiece(polyline[polyline.length - 1], polyline[polyline.length - 2], point) <= ON_THE_LINE) {
				// The last point is on the line to this one: this one takes its place.
				polyline[polyline.length - 1] = point;
			} else {
				polyline.push(point);
				this.points++;
			}
		} else {
			this.cut = true;
		}
		if (from.length === 0) {
			return;
		}
		const a = from as BaseHalfWorldVec3;
		const piece = distance(a, point);
		this.length += piece;
		const height = Math.round(a[2] * HEIGHT);
		if (height === Math.round(point[2] * HEIGHT)) {
			const layer = this.layers.get(height) ?? { length: 0, least: [Infinity, Infinity], most: [-Infinity, -Infinity] };
			layer.length += piece;
			layer.least = [Math.min(layer.least[0], a[0], point[0]), Math.min(layer.least[1], a[1], point[1])];
			layer.most = [Math.max(layer.most[0], a[0], point[0]), Math.max(layer.most[1], a[1], point[1])];
			this.layers.set(height, layer);
		}
	}

	/** The path so far, with the stretch being made as it stands, and its length; `making` is the run's to say. */
	now(making: boolean): IBaseHalfWorldRunTrailNow {
		// A polyline that is kept does not change after, but the one being made, which is given as it stands.
		const polylines: (readonly BaseHalfWorldVec3[])[] = this.polylines.slice();
		let length = this.length;
		if (this.making) {
			// The stretch being made, kept to its tolerance as it stands, without keeping it yet.
			const places = kept(this.buffer, BASEHALF_WORLD_TRAIL_WITHIN);
			const open = !this.cut && polylines.length > 0 ? [...polylines[polylines.length - 1]] : undefined;
			for (let index = 1; index < places.length; index++) {
				open?.push(this.buffer[places[index]]);
				length += distance(this.buffer[places[index - 1]], this.buffer[places[index]]);
			}
			if (open) {
				polylines[polylines.length - 1] = open;
			}
		}
		return { making, polylines, length };
	}

	/**
	 * What the path grew by from its `from`th point kept for good on
	 * (docs/specs/world-running.md, "The runner", D189): those points, at most
	 * `most`, each with whether it begins a polyline; and, once every point
	 * kept for good is given, the stretch being made after them as it stands,
	 * whose first point is the last kept of its polyline. A point is kept for
	 * good when nothing changes it after: every point of a stretch that ended,
	 * and every point but the last of the stretch being made, which the next
	 * point kept takes the place of where the three lie on one line. A path
	 * that kept as many points as it keeps changes no more.
	 */
	grown(from: number, most: number): IBaseHalfWorldRunTrailGrown {
		const open = this.making && this.points < BASEHALF_WORLD_TRAIL_KEPT_MOST;
		const final = open ? this.points - 1 : this.points;
		const until = Math.min(final, from + Math.max(0, most));
		const points: BaseHalfWorldVec3[] = [];
		const begins: boolean[] = [];
		if (from >= 0 && from < until) {
			// The polyline that holds the point asked from, found from the end: what a view asks for is the newest.
			let polyline = this.polylines.length - 1;
			let first = this.points - this.polylines[polyline].length;
			while (first > from) {
				polyline--;
				first -= this.polylines[polyline].length;
			}
			let index = from - first;
			for (let at = from; at < until; at++) {
				while (index >= this.polylines[polyline].length) {
					polyline++;
					index = 0;
				}
				points.push(this.polylines[polyline][index]);
				begins.push(index === 0);
				index++;
			}
		}
		const standing = open && until === final ? this.standing() : [];
		return { points, begins, kept: final, open: standing, opens: standing.length > 0 && this.polylines[this.polylines.length - 1].length === 1 };
	}

	/**
	 * The points of the stretch being made, as it stands, each point of its way
	 * within the tolerance of them: the first is the last point kept of its
	 * polyline, and the last is where the stretch is now. From the last point
	 * kept before where it stood when last asked, what came since is kept to
	 * the tolerance again: a straight way stays two points, and the stretch
	 * that a flush keeps for good is worked out from all of the buffer.
	 */
	private standing(): readonly BaseHalfWorldVec3[] {
		const places = this.standingPlaces ??= [0];
		const end = this.buffer.length - 1;
		if (places[places.length - 1] !== end) {
			if (places.length > 1) {
				places.pop();
			}
			const from = places[places.length - 1];
			const piece = kept(this.buffer.slice(from), BASEHALF_WORLD_TRAIL_WITHIN);
			for (let index = 1; index < piece.length; index++) {
				places.push(from + piece[index]);
			}
		}
		return places.map(place => this.buffer[place]);
	}

	/** What the report says of the trail: its stretches end with the run. */
	report(): IBaseHalfWorldRunTrail {
		this.end();
		const layers = [...this.layers].sort((a, b) => a[0] - b[0]).map(([height, layer]) => ({
			z: thousandth(height / HEIGHT), length: thousandth(layer.length),
			box: [[thousandth(layer.least[0]), thousandth(layer.least[1])], [thousandth(layer.most[0]), thousandth(layer.most[1])]] as const
		}));
		return {
			length: thousandth(this.length),
			...this.least && this.most ? { box: [pointOf(this.least), pointOf(this.most)] as const } : {},
			layers: layers.length > LAYERS_MOST ? layers.length : layers,
			path: this.drawn(),
			...this.cut ? { note: `Its path has more than the ${BASEHALF_WORLD_TRAIL_KEPT_MOST.toLocaleString('en-US')} points a run keeps, and those beyond them are left out of "path": its length, its box, and its layers hold all of it.` } : {}
		};
	}

	/** The path as a report gives it: drawn to the least tolerance at which it fits in its points, and the first polylines that fit where none does. */
	private drawn(): IBaseHalfWorldRunTrail['path'] {
		let polylines: BaseHalfWorldVec3[][] = this.polylines;
		for (const within of REPORT_WITHIN) {
			polylines = within === BASEHALF_WORLD_TRAIL_WITHIN ? this.polylines : this.polylines.map(polyline => kept(polyline, within).map(index => polyline[index]));
			const points = polylines.reduce((sum, polyline) => sum + polyline.length, 0);
			if (points <= BASEHALF_WORLD_TRAIL_REPORT_MOST) {
				return { within, polylines: polylines.map(polyline => polyline.map(pointOf)) };
			}
		}
		const given: BaseHalfWorldVec3[][] = [];
		let points = 0;
		for (const polyline of polylines) {
			if (points + polyline.length > BASEHALF_WORLD_TRAIL_REPORT_MOST) {
				break;
			}
			given.push(polyline.map(pointOf));
			points += polyline.length;
		}
		return { within: REPORT_WITHIN[REPORT_WITHIN.length - 1], polylines: given, more: polylines.length - given.length };
	}
}
