/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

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
 * span's heat, held over the span, moves each term of its network by its
 * closed form, and the first time a junction passes its most temperature is
 * answered with the span's heat.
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
