/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { IBaseHalfBoardExponentials, baseHalfBoardConstant, baseHalfBoardExponentialsAt, baseHalfBoardExponentialsBound, baseHalfBoardExponentialsIntegral, baseHalfBoardExponentialsLagged, baseHalfBoardExponentialsSlopeBound } from './basehalfBoardExponentials.js';

/**
 * A part's junction over time (docs/specs/board-running.md, "A regulator's
 * heat over time", D241): its loss heats its junction through its package,
 * whose transient thermal impedance from the junction to the air is a sum of
 * first-order terms, each a resistance with a time of its own,
 * Z(t) = sum of R_i (1 - e^(-t / tau_i)). Each term is the curve's part's:
 * its share of the resistance that part has to the air on the board its
 * curve was taken on. The part's own resistance to the air differs from it
 * by its board, which heat reaches last: the difference is the slowest
 * term's, and where it is less, the terms are taken from the slowest on
 * until they sum to it. Each term's rise follows the heat as a body follows
 * its power, toward the heat times its resistance by its time, exactly where
 * the heat holds over a span; the junction is the air and the sum of the
 * rises. Nothing here works a circuit out: the currents of a run give each
 * span's heat.
 */

/** A package's network: each term's time, in seconds, and its share of the package's resistance to the air; the shares sum to 1. */
export type BaseHalfBoardThermalNetwork = readonly (readonly [number, number])[];

/**
 * A part whose junction is followed: its resistance to the air, its network,
 * the resistance to the air of the part its network's curve was taken on
 * (its own where not given), and the most temperature of its junction.
 */
export interface IBaseHalfBoardJunctionFigures {
	readonly thermal: number;
	readonly network: BaseHalfBoardThermalNetwork;
	readonly curve?: number;
	readonly junction: number;
}

/** How many halvings find the time a junction passes a temperature within a span. */
const HALVINGS = 50;
/** How many pieces of a span the first time a junction passes its most is sought over, at most (D256). */
const LOOKED_MOST = 4096;

/**
 * Each term's time and resistance, in degrees for each watt: the curve's
 * part's share of its resistance, with the difference of the part's own at
 * the slowest term, or, where the part's own is less, taken from the slowest
 * term on, each to no less than none, until they sum to it.
 */
export function baseHalfBoardTerms(figures: IBaseHalfBoardJunctionFigures): (readonly [number, number])[] {
	const curve = figures.curve ?? figures.thermal;
	const terms = figures.network.map(([seconds, share]) => [seconds, share * curve] as [number, number]);
	const slowest = terms.reduce((most, [seconds], index) => seconds > terms[most][0] ? index : most, 0);
	let over = figures.thermal - curve;
	if (over >= 0) {
		terms[slowest][1] += over;
		return terms;
	}
	const bySlowest = terms.map((_, index) => index).sort((a, b) => terms[b][0] - terms[a][0]);
	for (const index of bySlowest) {
		const taken = Math.min(terms[index][1], -over);
		terms[index][1] -= taken;
		over += taken;
	}
	return terms;
}

/** Each term's rise after a time from where it stands, with a heat in watts held over the time: toward the heat times its resistance, by its time. */
export function baseHalfBoardRisesAfter(rises: readonly number[], terms: readonly (readonly [number, number])[], watts: number, time: number): number[] {
	return terms.map(([seconds, ohms], term) => {
		const toward = watts * ohms;
		return toward + (rises[term] - toward) * Math.exp(-time / seconds);
	});
}

/** Whether, with a heat held, some terms of a network rise and some fall: each goes toward the heat times its resistance. */
export function baseHalfBoardTurnsBothWays(rises: readonly number[], terms: readonly (readonly [number, number])[], watts: number): boolean {
	let rising = false, falling = false;
	terms.forEach(([, ohms], term) => {
		const toward = watts * ohms;
		rising ||= toward > rises[term];
		falling ||= toward < rises[term];
	});
	return rising && falling;
}

/** The rise of a part's junction above the air by its terms' rises. */
export function baseHalfBoardRise(rises: readonly number[]): number {
	let sum = 0;
	for (const rise of rises) {
		sum += rise;
	}
	return sum;
}

/** The transient thermal impedance of a part at a time, from its junction to the air, in degrees for each watt: sum of R_i (1 - e^(-t / tau_i)). */
export function baseHalfBoardThermalImpedance(figures: IBaseHalfBoardJunctionFigures, time: number): number {
	return baseHalfBoardRise(baseHalfBoardTerms(figures).map(([seconds, ohms]) => ohms * (1 - Math.exp(-time / seconds))));
}

interface IFollowed {
	rises: number[];
	/** Its terms' times and resistances. */
	readonly terms: readonly (readonly [number, number])[];
	/** The heat it was given since the run began, in joules. */
	joules: number;
	/** Up to when it is followed. */
	at: number;
	/** Its hottest, with when. */
	most: { readonly celsius: number; readonly at: number; readonly watts: number } | undefined;
	/** When it first passed its most temperature. */
	passed: number | undefined;
}

/**
 * The junctions of a run's parts that are followed over time (D241): each
 * span's heat, held over the span or as the law gives it over the span
 * (D256), moves each term of its network by its closed form, and the first
 * time a junction passes its most temperature is answered with the span's
 * heat. Its hottest, and where it first passes, are where its law puts them
 * within a span, not only at the span's ends.
 */
export class BaseHalfBoardJunctions {

	private readonly followed = new Map<string, IFollowed>();

	constructor(
		private readonly figures: ReadonlyMap<string, IBaseHalfBoardJunctionFigures>,
		/** The temperature of the air around the board, in degrees Celsius. */
		private readonly ambient: number
	) { }

	get parts(): Iterable<string> {
		return this.figures.keys();
	}

	figuresOf(part: string): IBaseHalfBoardJunctionFigures | undefined {
		return this.figures.get(part);
	}

	private of(part: string): IFollowed {
		let followed = this.followed.get(part);
		if (!followed) {
			const terms = baseHalfBoardTerms(this.figures.get(part)!);
			followed = { rises: terms.map(() => 0), terms, joules: 0, at: 0, most: undefined, passed: undefined };
			this.followed.set(part, followed);
		}
		return followed;
	}

	/** Up to when a part's junction is followed. */
	at(part: string): number {
		return this.of(part).at;
	}

	/** Its junction's temperature now, in degrees Celsius. */
	celsius(part: string): number {
		return this.ambient + baseHalfBoardRise(this.of(part).rises);
	}

	/** Its network's shortest time, in seconds. */
	shortest(part: string): number {
		return Math.min(...this.of(part).terms.map(([seconds]) => seconds));
	}

	/**
	 * Follows a part's junction to a time, with its heat in watts held from
	 * where it was followed to: the time it first passes its most temperature
	 * on the way, if it does.
	 */
	follow(part: string, watts: number, to: number): number | undefined {
		const figures = this.figures.get(part);
		if (!figures) {
			return undefined;
		}
		const followed = this.of(part);
		const time = to - followed.at;
		if (!(time > 0)) {
			return undefined;
		}
		const before = followed.rises;
		const after = baseHalfBoardRisesAfter(before, followed.terms, watts, time);
		const limit = figures.junction - this.ambient;
		if (baseHalfBoardTurnsBothWays(before, followed.terms, watts)) {
			// Some terms rise and some fall, so the sum may turn within the span: where it first passes and its hottest are sought by
			// the law's bound (D256).
			return this.followTurning(part, figures.junction, watts, before, after, time, to);
		}
		let passed: number | undefined;
		if (followed.passed === undefined && baseHalfBoardRise(after) > limit * (1 + 1e-9)) {
			// The first time it is above its most within the span, by halving: the terms each go one way, toward their own.
			let low = 0, high = time;
			for (let halving = 0; halving < HALVINGS; halving++) {
				const middle = (low + high) / 2;
				if (baseHalfBoardRise(baseHalfBoardRisesAfter(before, followed.terms, watts, middle)) > limit) {
					high = middle;
				} else {
					low = middle;
				}
			}
			passed = followed.at + high;
			followed.passed = passed;
		}
		followed.rises = after;
		followed.joules += watts * time;
		followed.at = to;
		const celsius = this.ambient + baseHalfBoardRise(after);
		const hottest = passed !== undefined ? figures.junction : celsius;
		if (!followed.most || Math.max(hottest, celsius) > followed.most.celsius) {
			followed.most = { celsius: Math.max(hottest, celsius), at: passed !== undefined && hottest >= celsius ? passed : to, watts };
		}
		return passed;
	}

	/** `follow` where its terms go both ways. */
	private followTurning(part: string, junction: number, watts: number, before: readonly number[], after: number[], time: number, to: number): number | undefined {
		const followed = this.of(part);
		const from = followed.at;
		const heat = baseHalfBoardConstant(watts);
		const risesAt = (t: number) => baseHalfBoardRisesAfter(before, followed.terms, watts, t);
		let passed: number | undefined;
		if (followed.passed === undefined) {
			const first = this.firstAbove(heat, followed.terms, before, 0, time, after, junction - this.ambient, risesAt);
			if (first !== undefined) {
				passed = from + first;
				followed.passed = passed;
			}
		}
		followed.rises = after;
		followed.joules += watts * time;
		followed.at = to;
		this.keepMost(followed, junction, heat, from, before, 0, time, after, risesAt, passed);
		return passed;
	}

	/**
	 * Keeps the hottest a part's junction was, where it was hotter within a
	 * span than it was before: its hottest in the span, and its most
	 * temperature where it passed it in the span and the search was cut short.
	 */
	private keepMost(followed: IFollowed, junction: number, watts: IBaseHalfBoardExponentials, origin: number, before: readonly number[], a: number, b: number, after: readonly number[], risesAt: (t: number) => number[], passed: number | undefined): void {
		const most = followed.most ? followed.most.celsius - this.ambient : -Infinity;
		const hottest = this.hottest(watts, followed.terms, before, a, b, after, most, risesAt);
		if (hottest && hottest.rise > most) {
			followed.most = { celsius: this.ambient + hottest.rise, at: origin + hottest.at, watts: baseHalfBoardExponentialsAt(watts, hottest.at) };
		}
		if (passed !== undefined && followed.most!.celsius < junction) {
			followed.most = { celsius: junction, at: passed, watts: baseHalfBoardExponentialsAt(watts, passed - origin) };
		}
	}

	/**
	 * Follows a part's junction to a time with its heat as the law gives it
	 * over the span (D256): `watts` the heat at each time since `origin`, a
	 * sum of exponentials, through which each term of its network moves by
	 * its closed form, and its heat by its integral; so where it is followed
	 * changes nothing of where it stands. The time it first passes its most
	 * temperature on the way, if it does, is sought where a bound of its
	 * temperature over a piece of the span reaches its most, each term going
	 * no further than toward the most heat of the piece, nor faster than the
	 * most heat drives it. With the heat over the span on average.
	 */
	followExactly(part: string, watts: IBaseHalfBoardExponentials, origin: number, to: number): { readonly passed: number | undefined; readonly watts: number } | undefined {
		const figures = this.figures.get(part);
		if (!figures) {
			return undefined;
		}
		if (watts.re.length === 0) {
			// Heat that holds: each term goes toward it by its exponential, as `follow` has it.
			const passed = this.follow(part, watts.constant, to);
			return { passed, watts: watts.constant };
		}
		const followed = this.of(part);
		const time = to - followed.at;
		if (!(time > 0)) {
			return undefined;
		}
		const a = followed.at - origin, b = to - origin;
		const before = followed.rises;
		const terms = followed.terms;
		const risesAt = (t: number) => terms.map(([seconds, ohms], term) => before[term] * Math.exp(-(t - a) / seconds) + ohms * baseHalfBoardExponentialsLagged(watts, seconds, a, t));
		const after = risesAt(b);
		const limit = figures.junction - this.ambient;
		let passed: number | undefined;
		if (followed.passed === undefined) {
			const first = this.firstAbove(watts, terms, before, a, b, after, limit, risesAt);
			if (first !== undefined) {
				passed = origin + first;
				followed.passed = passed;
			}
		}
		const joules = baseHalfBoardExponentialsIntegral(watts, a, b);
		const mean = joules / time;
		followed.rises = after;
		followed.joules += joules;
		followed.at = to;
		this.keepMost(followed, figures.junction, watts, origin, before, a, b, after, risesAt, passed);
		return { passed, watts: mean };
	}

	/**
	 * Over a piece from low to high, bounds of the slope of a part's rise.
	 * The rise moves by the sum of each term's distance from where its heat
	 * drives it, R P - r, over its time; and that distance goes toward its
	 * time times R P' no faster than its own time takes it there, so it stays
	 * between where it began, or that times the piece's decay, and as much
	 * again as the most R P' drives it over the piece. Below and above, and
	 * the most its size can be.
	 */
	private slopeWithin(watts: IBaseHalfBoardExponentials, terms: readonly (readonly [number, number])[], low: number, rises: readonly number[], high: number): { readonly lower: number; readonly upper: number; readonly size: number } {
		const heat = baseHalfBoardExponentialsAt(watts, low);
		const turning = baseHalfBoardExponentialsSlopeBound(watts, low, high);
		const width = high - low;
		let lower = 0, upper = 0, size = 0;
		terms.forEach(([seconds, ohms], term) => {
			const away = ohms * heat - rises[term];
			const kept = Math.exp(-width / seconds);
			const driven = seconds * ohms * turning * -Math.expm1(-width / seconds);
			lower += ((away >= 0 ? away * kept : away) - driven) / seconds;
			upper += ((away <= 0 ? away * kept : away) + driven) / seconds;
			size += (Math.abs(away) + driven) / seconds;
		});
		return { lower, upper, size };
	}

	/**
	 * The most a part's rise can be over a piece, from its ends: the end it
	 * rises or falls to where its slope keeps one sign throughout; else no
	 * more than its ends and its most slope let it be between them, nor more
	 * than its terms reach, each going toward the most heat of the piece
	 * times its resistance from where it began.
	 */
	private mostWithin(watts: IBaseHalfBoardExponentials, terms: readonly (readonly [number, number])[], low: number, rises: readonly number[], lowRise: number, high: number, highRise: number): number {
		const { lower, upper, size } = this.slopeWithin(watts, terms, low, rises, high);
		if (lower >= 0) {
			return highRise;
		}
		if (upper <= 0) {
			return lowRise;
		}
		const heat = Math.max(baseHalfBoardExponentialsBound(watts, low, high), 0);
		let toward = 0;
		terms.forEach(([, ohms], term) => toward += Math.max(rises[term], ohms * heat));
		return Math.min(toward, (lowRise + highRise + size * (high - low)) / 2);
	}

	/**
	 * The hottest a part's rise is from a to b, with when, where it may be
	 * above `most`: nothing where a bound keeps it at or below. Each piece
	 * whose bound, `mostWithin`, is above the hottest found is halved.
	 */
	private hottest(watts: IBaseHalfBoardExponentials, terms: readonly (readonly [number, number])[], start: readonly number[], a: number, b: number, end: readonly number[], most: number, risesAt: (t: number) => number[]): { readonly rise: number; readonly at: number } | undefined {
		const startRise = baseHalfBoardRise(start), endRise = baseHalfBoardRise(end);
		let best = startRise >= endRise ? { rise: startRise, at: a } : { rise: endRise, at: b };
		const tolerance = 1e-9 * Math.max(1, Math.abs(best.rise));
		const narrowest = (b - a) * 2 ** -HALVINGS;
		let looked = 0;
		const pieces: [number, readonly number[], number, number, readonly number[], number][] = [[a, start, startRise, b, end, endRise]];
		while (pieces.length > 0) {
			const [low, lowRises, lowRise, high, highRises, highRise] = pieces.pop()!;
			if (this.mostWithin(watts, terms, low, lowRises, lowRise, high, highRise) <= Math.max(best.rise, most) + tolerance) {
				continue;
			}
			if (high - low <= narrowest || ++looked > LOOKED_MOST) {
				continue;
			}
			const middle = (low + high) / 2;
			const middleRises = risesAt(middle);
			const middleRise = baseHalfBoardRise(middleRises);
			if (middleRise > best.rise) {
				best = { rise: middleRise, at: middle };
			}
			pieces.push([middle, middleRises, middleRise, high, highRises, highRise], [low, lowRises, lowRise, middle, middleRises, middleRise]);
		}
		return best.rise > most ? best : undefined;
	}

	/**
	 * The first time from a to b its rise is above a limit, where it is above
	 * it by more than a part in 10^9 somewhere: nothing where a bound of each
	 * piece, `mostWithin`, keeps it at or below.
	 */
	private firstAbove(watts: IBaseHalfBoardExponentials, terms: readonly (readonly [number, number])[], start: readonly number[], a: number, b: number, end: number[], limit: number, risesAt: (t: number) => number[]): number | undefined {
		const narrowest = (b - a) * 2 ** -HALVINGS;
		let looked = 0;
		let found = false;
		const seek = (low: number, rises: readonly number[], high: number, highRises: number[]): number | undefined => {
			const lowRise = baseHalfBoardRise(rises), highRise = baseHalfBoardRise(highRises);
			if (highRise > limit * (1 + 1e-9)) {
				found = true;
			}
			const bound = this.mostWithin(watts, terms, low, rises, lowRise, high, highRise);
			if (!(bound > limit)) {
				return undefined;
			}
			if (high - low <= narrowest || ++looked > LOOKED_MOST) {
				return highRise > limit ? high : undefined;
			}
			const middle = (low + high) / 2;
			const middleRises = risesAt(middle);
			return seek(low, rises, middle, middleRises) ?? seek(middle, middleRises, high, highRises);
		};
		const first = seek(a, start, b, end);
		// Passed where somewhere it is above by more than a part in 10^9, as `follow` holds it.
		return first !== undefined && (found || baseHalfBoardRise(risesAt(first)) > limit * (1 + 1e-9)) ? first : undefined;
	}

	/**
	 * A part's mean heat over all it was followed, in watts, and where it
	 * puts its junction for good if it lasts, in degrees Celsius: what a run
	 * gives beside the part as what it assumes, not as what it reached (D241).
	 */
	mean(part: string): { readonly watts: number; readonly celsius: number } | undefined {
		const figures = this.figures.get(part);
		const followed = this.followed.get(part);
		if (!figures || !followed || !(followed.at > 0)) {
			return undefined;
		}
		const watts = followed.joules / followed.at;
		return { watts, celsius: this.ambient + watts * figures.thermal };
	}

	/** The hottest its junction was, with when and the heat then, where it was followed. */
	most(part: string): { readonly celsius: number; readonly at: number; readonly watts: number } | undefined {
		return this.followed.get(part)?.most;
	}
}
