/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfWorldVec3 } from './basehalfWorldFormat.js';

/**
 * What lies between the poses of a `vary` (docs/specs/worlds.md, "Between
 * the poses"): where the world stops being ok or is ok again, found by
 * halving, and where two objects come to share space, where they touch; and
 * the least gap of each pair along the way, found by golden sections about
 * each pose where it is least, with the passes of one thing through another
 * that the searches meet. A pair that nobody asked about, two objects that
 * move to each other (D176), is searched in the same way, and of it only a
 * pass is told. The world is built through one function of the value, so
 * that the searches hold apart from the engine.
 */

/** Two things nearer than this, in millimetres, touch. */
export const BASEHALF_WORLD_TOUCH = 1e-6;

/** The most builds that the work between the poses of one `vary` takes. */
export const BASEHALF_WORLD_MOTION_MOST_BUILDS = 400;

/**
 * The most gaps that are measured at the poses of one `vary` for the pairs
 * that move and that nobody named, so that they can be searched (D176): as
 * many pairs as fit at that many poses.
 */
export const BASEHALF_WORLD_MOTION_MOST_GAPS = 1000;

/** Two gaps of the poses that differ by less than this, in millimetres, are one. */
const SAME_GAP = 1e-6;

/** Where a golden section lays its next value: this share of the longer side, from the least so far. */
const GOLDEN = (3 - Math.sqrt(5)) / 2;

/** The least gap between two things at a value, and the point of each where they are that near. */
export interface IBaseHalfWorldMotionGap {
	readonly distance: number;
	readonly from: BaseHalfWorldVec3;
	readonly to: BaseHalfWorldVec3;
}

/** Two things by their names: objects, or faces of an object as `gaps` names them. */
export interface IBaseHalfWorldMotionNames {
	readonly a: string;
	readonly b: string;
}

/** What is wrong with the world at a value, as a pose says it. */
export interface IBaseHalfWorldMotionWrong {
	/** The pairs of objects that share space there, each by its two names in the order of the file. */
	readonly interferences: readonly IBaseHalfWorldMotionNames[];
	/** What else is wrong, in words: a step that failed, an object that could not be built, a body that is open or in pieces. */
	readonly failed: readonly string[];
}

/** What a build at a value is asked to say. */
export interface IBaseHalfWorldMotionAsk {
	/** Whether the world is ok there, and what is wrong where it is not. */
	readonly ok: boolean;
	/** The pairs whose gap is measured there. */
	readonly gaps: readonly IBaseHalfWorldMotionNames[];
}

/** What a build at a value says. */
export interface IBaseHalfWorldMotionLook {
	/** Whether the world is ok there, where that was asked. */
	readonly ok?: boolean;
	readonly wrong?: IBaseHalfWorldMotionWrong;
	/** The gap of each pair that was asked, in its order; nothing where one of the two is not there. */
	readonly gaps: readonly (IBaseHalfWorldMotionGap | undefined)[];
}

/** The world along the way: it is built at a value and says what is asked. Each call is one build. */
export type BaseHalfWorldMotionBuild = (value: number, ask: IBaseHalfWorldMotionAsk) => Promise<IBaseHalfWorldMotionLook>;

/**
 * A pair that is searched along the way: two things as `gaps` names them, two
 * objects that `near` listed, or two objects that move to each other.
 */
export interface IBaseHalfWorldMotionPair extends IBaseHalfWorldMotionNames {
	/** Whether the gap of the two is the same all the way, as for two objects of which neither moves. */
	readonly still: boolean;
	/**
	 * Whether the least of the pair was asked for, by `gaps` or `near`; so it
	 * is where this is left out. Of a pair that nobody asked about, the least
	 * is told only where the two pass through each other between two poses.
	 */
	readonly asked?: boolean;
}

/** A pose as it was built. */
export interface IBaseHalfWorldMotionPose {
	readonly value: number;
	readonly ok: boolean;
	readonly wrong: IBaseHalfWorldMotionWrong;
	/**
	 * The gap of each pair at the pose, in the order of the pairs: as it was
	 * measured, with its points; a distance known without them; or nothing
	 * where it is not known.
	 */
	readonly gaps: readonly (IBaseHalfWorldMotionGap | number | undefined)[];
}

/** Where the world changes between two poses. */
export interface IBaseHalfWorldMotionLimit {
	/** The value nearest the change at which the world is ok. */
	readonly value: number;
	/** Whether the world is ok until the value, along the way, and not just after it, or ok from it and not just before. */
	readonly ok: 'until' | 'from';
	/** What is wrong on the other side of the value, within `within` of it. */
	readonly wrong: IBaseHalfWorldMotionWrong;
	/** The value at which `wrong` was found. */
	readonly wrongAt: number;
}

/** The least gap of a pair along the way, and the value it is least at. */
export interface IBaseHalfWorldMotionLeast {
	/** The pair, by its place in the list of pairs. */
	readonly pair: number;
	readonly value: number;
	readonly distance: number;
	/** The points of the two where they are that near; nothing only where the builds were spent before they were measured. */
	readonly gap: IBaseHalfWorldMotionGap | undefined;
}

/** What lies between the poses. */
export interface IBaseHalfWorldMotion {
	/** The limits, in the order of the way. */
	readonly limits: readonly IBaseHalfWorldMotionLimit[];
	/**
	 * The least of each pair that was asked for and whose gap is known at a
	 * pose, and of each other pair that passes through another between two
	 * poses, in the order of the pairs.
	 */
	readonly least: readonly IBaseHalfWorldMotionLeast[];
	/** How many times two things pass through each other between two poses that are both ok. */
	readonly passes: number;
	/** How many builds the work took. */
	readonly builds: number;
	/** How many places the work left when its builds were spent. */
	readonly unrefined: number;
}

/** The way between the poses, as the poses found it. */
export interface IBaseHalfWorldMotionWay {
	/** The poses, in the order of the way. */
	readonly poses: readonly IBaseHalfWorldMotionPose[];
	/** The pairs whose least is asked. */
	readonly pairs: readonly IBaseHalfWorldMotionPair[];
	/** How finely: each value that is found lies within it of its place, and is a whole multiple of it or a pose's value. */
	readonly within: number;
	/** The most builds the work may take; by default `BASEHALF_WORLD_MOTION_MOST_BUILDS`. */
	readonly most?: number;
}

/**
 * Where an object stands at a pose: what its body was built from, as a text
 * that is the same for the same body before it was placed, and the turning
 * and moving that put it there, as the twelve numbers of a matrix by rows.
 */
export interface IBaseHalfWorldMotionStanding {
	readonly made: string;
	readonly matrix: readonly number[];
}

/**
 * Whether two objects keep their places to each other at every pose that
 * built (docs/specs/worlds.md, "Between the poses"): each is made the same
 * at every one, and the turn and move from where the one stands to where the
 * other does is the same at every one. Two that do are not searched.
 */
export function baseHalfWorldKeepPlaces(standings: readonly ReadonlyMap<string, IBaseHalfWorldMotionStanding | undefined>[], a: string, b: string): boolean {
	// The first's matrix undone and the second's done, by rows: for [R1 | t1] and [R2 | t2], [T R2 | T (t2 - t1)], T the transpose of R1.
	const between = (one: readonly number[], other: readonly number[]) => [0, 1, 2].flatMap(row => [0, 1, 2, 3].map(column =>
		[0, 1, 2].reduce((sum, k) => sum + one[k * 4 + row] * (other[k * 4 + column] - (column === 3 ? one[k * 4 + 3] : 0)), 0)));
	let first: { readonly a: string; readonly b: string; readonly between: readonly number[] } | undefined;
	for (const standing of standings) {
		const one = standing.get(a), other = standing.get(b);
		if (!one || !other) {
			return false;
		}
		const now = { a: one.made, b: other.made, between: between(one.matrix, other.matrix) };
		first ??= now;
		if (now.a !== first.a || now.b !== first.b || now.between.some((value, index) => Math.abs(value - first!.between[index]) > 1e-7)) {
			return false;
		}
	}
	return true;
}

/**
 * How finely what lies between the poses is found when `vary` does not say:
 * the largest power of ten that is at most a thousandth of the range, so
 * between a thousandth and a ten-thousandth of it.
 */
export function baseHalfWorldMotionWithin(from: number, to: number): number {
	return Number((10 ** Math.floor(Math.log10(Math.abs(to - from) / 1000) + 1e-9)).toPrecision(1));
}

/** Works out what lies between the poses of a `vary`, building the world through `build`. */
export function findBaseHalfWorldMotion(way: IBaseHalfWorldMotionWay, build: BaseHalfWorldMotionBuild): Promise<IBaseHalfWorldMotion> {
	return new MotionSearch(way, build).find();
}

/** The builds that the work may take are spent. */
class Spent extends Error { }

/** A gap at a pose, with the place of the pose. */
interface ISample {
	readonly pose: number;
	readonly value: number;
	readonly distance: number;
	readonly gap: IBaseHalfWorldMotionGap | undefined;
}

/** A pose whose gap is less than at the poses about it, with the poses that hold the least between them. */
interface IValley {
	readonly pair: number;
	readonly low: number;
	readonly middle: ISample;
	readonly high: number;
}

/** What is known of the world at one value. */
interface IKnown {
	ok?: boolean;
	wrong?: IBaseHalfWorldMotionWrong;
	readonly gaps: Map<string, IBaseHalfWorldMotionGap | undefined>;
}

/** What a look at a value found. */
interface IFound {
	readonly ok: boolean | undefined;
	readonly wrong: IBaseHalfWorldMotionWrong | undefined;
	gap(pair: IBaseHalfWorldMotionNames): IBaseHalfWorldMotionGap | undefined;
}

const NOTHING_WRONG: IBaseHalfWorldMotionWrong = { interferences: [], failed: [] };

function key(pair: IBaseHalfWorldMotionNames): string {
	return `${pair.a}\n${pair.b}`;
}

function samePair(pair: IBaseHalfWorldMotionNames): (other: IBaseHalfWorldMotionNames) => boolean {
	return other => (other.a === pair.a && other.b === pair.b) || (other.a === pair.b && other.b === pair.a);
}

/** The distance of a gap, where a gap that is not there is no nearness at all. */
function distanceOf(gap: IBaseHalfWorldMotionGap | undefined): number {
	return gap?.distance ?? Infinity;
}

class MotionSearch {

	private readonly known = new Map<number, IKnown>();
	private readonly limits: IBaseHalfWorldMotionLimit[] = [];
	/** The ways between two poses, by the place of the first, on which a pass was told. */
	private readonly passed = new Set<number>();
	/** The pairs, by their place, that pass through each other on some way, each with where the two first touch. */
	private readonly passing = new Map<number, IBaseHalfWorldMotionLeast>();
	private readonly most: number;
	private builds = 0;
	private unrefined = 0;
	private passes = 0;

	constructor(private readonly way: IBaseHalfWorldMotionWay, private readonly build: BaseHalfWorldMotionBuild) {
		this.most = way.most ?? BASEHALF_WORLD_MOTION_MOST_BUILDS;
		// What the poses found is known: a value is built once however many searches ask for it.
		for (const pose of way.poses) {
			const gaps = new Map<string, IBaseHalfWorldMotionGap | undefined>();
			pose.gaps.forEach((gap, index) => {
				if (typeof gap === 'object') {
					gaps.set(key(way.pairs[index]), gap);
				}
			});
			this.known.set(pose.value, { ok: pose.ok, wrong: pose.wrong, gaps });
		}
	}

	async find(): Promise<IBaseHalfWorldMotion> {
		await this.limitsOfPoses();
		const least = await this.leastOfPairs();
		const along = Math.sign(this.way.poses[this.way.poses.length - 1].value - this.way.poses[0].value);
		this.limits.sort((one, other) => along * (one.value - other.value));
		return { limits: this.limits, least, passes: this.passes, builds: this.builds, unrefined: this.unrefined };
	}

	// --- the world at a value

	/** What the world is at a value: built for what is not known of it yet, and only then. */
	private async look(value: number, ok: boolean, pairs: readonly IBaseHalfWorldMotionNames[]): Promise<IFound> {
		let known = this.known.get(value);
		if (!known) {
			known = { gaps: new Map() };
			this.known.set(value, known);
		}
		const asked = known;
		const missing = pairs.filter(pair => !asked.gaps.has(key(pair)));
		if ((ok && asked.ok === undefined) || missing.length > 0) {
			if (this.builds >= this.most) {
				throw new Spent();
			}
			this.builds++;
			const look = await this.build(value, { ok: ok && asked.ok === undefined, gaps: missing });
			if (look.ok !== undefined) {
				asked.ok = look.ok;
				asked.wrong = look.wrong ?? NOTHING_WRONG;
			}
			missing.forEach((pair, index) => asked.gaps.set(key(pair), look.gaps[index]));
		}
		return { ok: asked.ok, wrong: asked.wrong, gap: pair => asked.gaps.get(key(pair)) };
	}

	/** Whether the world is ok at a value with these pairs apart: the side of a limit on which it is ok. */
	private clear(pairs: readonly IBaseHalfWorldMotionNames[]): (value: number) => Promise<boolean> {
		return async value => {
			const found = await this.look(value, true, pairs);
			return found.ok === true && pairs.every(pair => distanceOf(found.gap(pair)) > BASEHALF_WORLD_TOUCH);
		};
	}

	/** What is wrong at a value beyond a limit: what shares space there, the pairs that touch there among these, and what failed. */
	private async wrongAt(value: number, pairs: readonly IBaseHalfWorldMotionNames[]): Promise<IBaseHalfWorldMotionWrong> {
		const found = await this.look(value, true, pairs);
		const wrong = found.wrong ?? NOTHING_WRONG;
		const touching = pairs.filter(pair => distanceOf(found.gap(pair)) <= BASEHALF_WORLD_TOUCH && !wrong.interferences.some(samePair(pair)));
		return { interferences: [...wrong.interferences, ...touching.map(({ a, b }) => ({ a, b }))], failed: wrong.failed };
	}

	// --- values

	/** The value of the grid of `within` nearest to a value. */
	private onGrid(value: number): number {
		const within = this.way.within;
		return Number((Math.round(value / within) * within).toPrecision(12));
	}

	/** A value of the grid strictly between two values, the nearest to their middle; nothing where none is. */
	private between(one: number, other: number): number | undefined {
		const middle = this.onGrid((one + other) / 2);
		return middle > Math.min(one, other) && middle < Math.max(one, other) ? middle : undefined;
	}

	/**
	 * Halves the way from a value where `isGood` holds to one where it does
	 * not, until the two are within `within`: the last value where it holds
	 * and the first where it does not.
	 */
	private async halve(good: number, bad: number, isGood: (value: number) => Promise<boolean>): Promise<readonly [number, number]> {
		while (Math.abs(bad - good) > this.way.within * (1 + 1e-9)) {
			const middle = this.between(good, bad);
			if (middle === undefined) {
				break;
			}
			if (await isGood(middle)) {
				good = middle;
			} else {
				bad = middle;
			}
		}
		return [good, bad];
	}

	// --- limits

	/** The limits between two poses of which one is ok and the other not. */
	private async limitsOfPoses(): Promise<void> {
		const poses = this.way.poses;
		for (let index = 0; index + 1 < poses.length; index++) {
			if (poses[index].ok === poses[index + 1].ok) {
				continue;
			}
			const [good, bad] = poses[index].ok ? [poses[index], poses[index + 1]] : [poses[index + 1], poses[index]];
			try {
				// Two objects that share space beyond the change and are apart where the world is ok: the limit is where they touch.
				const sharing = bad.wrong.interferences;
				const atGood = sharing.length > 0 ? await this.look(good.value, false, sharing) : undefined;
				const apart = sharing.filter(pair => (atGood?.gap(pair)?.distance ?? 0) > BASEHALF_WORLD_TOUCH);
				const [ok, notOk] = await this.halve(good.value, bad.value, this.clear(apart));
				this.limits.push({ value: ok, ok: poses[index].ok ? 'until' : 'from', wrong: await this.wrongAt(notOk, apart), wrongAt: notOk });
			} catch (error) {
				if (!(error instanceof Spent)) {
					throw error;
				}
				this.unrefined++;
			}
		}
	}

	// --- the least gap of each pair

	private samples(pair: number): ISample[] {
		return this.way.poses.flatMap((pose, index) => {
			const gap = pose.gaps[pair];
			if (gap === undefined) {
				return [];
			}
			return [{ pose: index, value: pose.value, distance: typeof gap === 'number' ? gap : gap.distance, gap: typeof gap === 'number' ? undefined : gap }];
		});
	}

	/**
	 * The poses where the gap of a pair is less than at the poses before and
	 * after it, or at the one beside it at an end of the way; a run of poses
	 * with the same gap is one. A pose where the two touch is none: the least
	 * is 0 there.
	 */
	private valleys(pair: number, samples: readonly ISample[]): IValley[] {
		const valleys: IValley[] = [];
		for (let first = 0; first < samples.length;) {
			let last = first;
			while (last + 1 < samples.length && Math.abs(samples[last + 1].distance - samples[first].distance) <= SAME_GAP) {
				last++;
			}
			const distance = samples[first].distance;
			const before = samples[first - 1], after = samples[last + 1];
			if (distance > BASEHALF_WORLD_TOUCH && (!before || before.distance > distance + SAME_GAP) && (!after || after.distance > distance + SAME_GAP)) {
				valleys.push({ pair, low: (before ?? samples[first]).value, middle: samples[Math.floor((first + last) / 2)], high: (after ?? samples[last]).value });
			}
			first = last + 1;
		}
		return valleys;
	}

	private async leastOfPairs(): Promise<IBaseHalfWorldMotionLeast[]> {
		const pairs = this.way.pairs;
		const least: (IBaseHalfWorldMotionLeast | undefined)[] = pairs.map(() => undefined);
		const valleys: IValley[] = [];
		for (let index = 0; index < pairs.length; index++) {
			const samples = this.samples(index);
			if (samples.length === 0) {
				continue;
			}
			const lowest = samples.reduce((one, other) => other.distance < one.distance ? other : one);
			least[index] = { pair: index, value: lowest.value, distance: lowest.distance, gap: lowest.gap };
			if (pairs[index].still) {
				continue;
			}
			// Two that touch at a pose: the least is 0, where they first touch; that is asked only of a pair that was asked for.
			const touch = samples.findIndex(sample => sample.distance <= BASEHALF_WORLD_TOUCH);
			if (touch > 0 && pairs[index].asked !== false) {
				try {
					const apart = async (value: number) => distanceOf((await this.look(value, false, [pairs[index]])).gap(pairs[index])) > BASEHALF_WORLD_TOUCH;
					const [, first] = await this.halve(samples[touch - 1].value, samples[touch].value, apart);
					const gap = (await this.look(first, false, [pairs[index]])).gap(pairs[index]);
					least[index] = { pair: index, value: first, distance: distanceOf(gap), gap };
				} catch (error) {
					if (!(error instanceof Spent)) {
						throw error;
					}
					this.unrefined++;
				}
			} else if (touch === 0) {
				least[index] = { pair: index, value: samples[0].value, distance: samples[0].distance, gap: samples[0].gap };
			}
			valleys.push(...this.valleys(index, samples));
		}
		// The valleys of every pair, the least first: within the builds there are, the nearest places are searched.
		valleys.sort((one, other) => one.middle.distance - other.middle.distance);
		for (const valley of valleys) {
			let found = await this.golden(valley);
			if (found.distance <= BASEHALF_WORLD_TOUCH) {
				found = await this.touched(found);
			}
			const before = least[valley.pair]!;
			// Of two that touch, the least is where they first touch.
			if (found.distance < before.distance || (found.distance <= BASEHALF_WORLD_TOUCH && before.distance <= BASEHALF_WORLD_TOUCH && this.isBefore(found.value, before.value))) {
				least[valley.pair] = found;
			}
		}
		// Of a pair that nobody asked about, only a pass is told: where the two first touch on their way through each other.
		least.forEach((_each, index) => {
			if (pairs[index].asked === false) {
				least[index] = this.passing.get(index);
			}
		});
		// A least is told with the points where the two are that near.
		for (const [index, each] of least.entries()) {
			if (each && !each.gap) {
				try {
					const gap = (await this.look(each.value, false, [pairs[index]])).gap(pairs[index]);
					least[index] = { ...each, gap };
				} catch (error) {
					if (!(error instanceof Spent)) {
						throw error;
					}
					this.unrefined++;
				}
			}
		}
		return least.filter((each): each is IBaseHalfWorldMotionLeast => each !== undefined);
	}

	/** Whether a value comes before another along the way. */
	private isBefore(one: number, other: number): boolean {
		const poses = this.way.poses;
		return (poses[poses.length - 1].value - poses[0].value) * (other - one) > 0;
	}

	/**
	 * The least of a pair's gap between the two poses about a valley, by golden
	 * sections: each value is laid into the longer side of the least so far, a
	 * share of 0.382 of it from the least, so that each build narrows the way
	 * to 0.618 of itself. It ends within `within` of the least, or where the two
	 * touch. Where the builds are spent, the least so far is the least.
	 */
	private async golden(valley: IValley): Promise<IBaseHalfWorldMotionLeast> {
		const pair = this.way.pairs[valley.pair];
		const within = this.way.within;
		let low = Math.min(valley.low, valley.high), high = Math.max(valley.low, valley.high);
		let best: IBaseHalfWorldMotionLeast = { pair: valley.pair, value: valley.middle.value, distance: valley.middle.distance, gap: valley.middle.gap };
		try {
			for (let round = 0; round < 200; round++) {
				const longer = high - best.value >= best.value - low ? high : low;
				if (Math.abs(longer - best.value) <= within * (1 + 1e-9)) {
					break;
				}
				const inside = (value: number) => value > Math.min(best.value, longer) && value < Math.max(best.value, longer);
				let next = this.onGrid(best.value + GOLDEN * (longer - best.value));
				if (!inside(next)) {
					next = this.onGrid(best.value + Math.sign(longer - best.value) * within);
					if (!inside(next)) {
						break;
					}
				}
				const gap = (await this.look(next, false, [pair])).gap(pair);
				if (distanceOf(gap) <= BASEHALF_WORLD_TOUCH) {
					return { pair: valley.pair, value: next, distance: distanceOf(gap), gap };
				}
				if (distanceOf(gap) < best.distance) {
					if (next > best.value) {
						low = best.value;
					} else {
						high = best.value;
					}
					best = { pair: valley.pair, value: next, distance: distanceOf(gap), gap };
				} else if (next > best.value) {
					high = next;
				} else {
					low = next;
				}
			}
		} catch (error) {
			if (!(error instanceof Spent)) {
				throw error;
			}
			this.unrefined++;
		}
		return best;
	}

	/**
	 * Two things that a search found touching between two poses. Between two
	 * poses that are ok and where the two are apart, the way on which they
	 * touch is found by halving towards each pose, and the world is checked at
	 * its middle: where it is not ok, they pass through each other, and the two
	 * ends of the way are limits. The least is 0 where they first touch.
	 */
	private async touched(touch: IBaseHalfWorldMotionLeast): Promise<IBaseHalfWorldMotionLeast> {
		const pair = this.way.pairs[touch.pair];
		const poses = this.way.poses;
		const value = touch.value;
		const index = poses.findIndex((pose, at) => at + 1 < poses.length && value > Math.min(pose.value, poses[at + 1].value) && value < Math.max(pose.value, poses[at + 1].value));
		if (index < 0 || this.passed.has(index)) {
			return touch;
		}
		const before = poses[index], after = poses[index + 1];
		try {
			const apartAt = async (at: number) => distanceOf((await this.look(at, false, [pair])).gap(pair)) > BASEHALF_WORLD_TOUCH;
			// A stretch where the world is not ok is told by the limits of the poses.
			if (!before.ok || !after.ok || !await apartAt(before.value) || !await apartAt(after.value)) {
				return touch;
			}
			const clear = this.clear([pair]);
			const [okUntil, firstTouch] = await this.halve(before.value, value, clear);
			const [okFrom, lastTouch] = await this.halve(after.value, value, clear);
			// The middle of the way on which they touch, where two that pass through each other share the most.
			const middle = Math.min(Math.max(this.onGrid((firstTouch + lastTouch) / 2), Math.min(firstTouch, lastTouch)), Math.max(firstTouch, lastTouch));
			const deep = await this.look(middle, true, [pair]);
			const first = (await this.look(firstTouch, false, [pair])).gap(pair);
			const touched: IBaseHalfWorldMotionLeast = { pair: touch.pair, value: firstTouch, distance: distanceOf(first), gap: first };
			if (deep.ok === false) {
				this.passed.add(index);
				const before = this.passing.get(touch.pair);
				if (!before || this.isBefore(firstTouch, before.value)) {
					this.passing.set(touch.pair, touched);
				}
				this.passes++;
				const wrong = deep.wrong ?? NOTHING_WRONG;
				this.limits.push({ value: okUntil, ok: 'until', wrong, wrongAt: middle }, { value: okFrom, ok: 'from', wrong, wrongAt: middle });
			}
			return touched;
		} catch (error) {
			if (!(error instanceof Spent)) {
				throw error;
			}
			this.unrefined++;
			return touch;
		}
	}
}
