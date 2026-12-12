/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * A part's junction over time (docs/specs/board-running.md, "A regulator's
 * heat over time", D241): its loss heats its junction through its package,
 * whose transient thermal impedance from the junction to the air is a sum of
 * first-order terms, each a share of its resistance to the air with a time
 * of its own, Z(t) = R x sum of share_i (1 - e^(-t / tau_i)). Each term's
 * rise follows the heat as a body follows its power, toward the heat times
 * its share of R by its time, exactly where the heat holds over a span; the
 * junction is the air and the sum of the rises. Nothing here works a circuit
 * out: the currents of a run give each span's heat.
 */

/** A package's network: each term's time, in seconds, and its share of the package's resistance to the air; the shares sum to 1. */
export type BaseHalfBoardThermalNetwork = readonly (readonly [number, number])[];

/** A part whose junction is followed: its resistance to the air, its network's shape, and the most temperature of its junction. */
export interface IBaseHalfBoardJunctionFigures {
	readonly thermal: number;
	readonly network: BaseHalfBoardThermalNetwork;
	readonly junction: number;
}

/** How many halvings find the time a junction passes a temperature within a span. */
const HALVINGS = 50;

/** The time over which the heat at the end of a run is its mean, in seconds: a second, as a diode's mean is held (D211). */
const LAST = 1;

/** The longest a heat that lasts is followed on from the end of a run, in seconds: past the longest term of any package. */
const ON_MOST = 1e5;

/** Each term's rise after a time from where it stands, with a heat in watts held over the time: toward its share of the heat times the resistance, by its time. */
export function baseHalfBoardRisesAfter(rises: readonly number[], figures: IBaseHalfBoardJunctionFigures, watts: number, time: number): number[] {
	return figures.network.map(([seconds, share], term) => {
		const toward = watts * share * figures.thermal;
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

/** The transient thermal impedance of a network at a time, from its junction to the air, in degrees for each watt: R x sum of share (1 - e^(-t / tau)). */
export function baseHalfBoardThermalImpedance(figures: IBaseHalfBoardJunctionFigures, time: number): number {
	return figures.thermal * baseHalfBoardRise(figures.network.map(([seconds, share]) => share * (1 - Math.exp(-time / seconds))));
}

interface IFollowed {
	rises: number[];
	/** Up to when it is followed. */
	at: number;
	/** Its hottest, with when. */
	most: { readonly celsius: number; readonly at: number; readonly watts: number } | undefined;
	/** When it first passed its most temperature. */
	passed: number | undefined;
	/** Its heat over the last second it was followed, each span's from, to, and mean watts, from `first` on. */
	last: { readonly from: number; readonly to: number; readonly watts: number }[];
	first: number;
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
			followed = { rises: this.figures.get(part)!.network.map(() => 0), at: 0, most: undefined, passed: undefined, last: [], first: 0 };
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

	/**
	 * Follows a part's junction to a time, with its heat in watts held from
	 * where it was followed to: the time it first passes its most temperature
	 * on the way, if it does. `lasting` is the heat the span's state comes to
	 * rest at, which what lasts past the end is the mean of (its heat unless
	 * given).
	 */
	follow(part: string, watts: number, to: number, lasting = watts): number | undefined {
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
		const after = baseHalfBoardRisesAfter(before, figures, watts, time);
		const limit = figures.junction - this.ambient;
		let passed: number | undefined;
		if (followed.passed === undefined && baseHalfBoardRise(after) > limit * (1 + 1e-9)) {
			// The first time it is above its most within the span, by halving: the terms each go one way, toward their own.
			let low = 0, high = time;
			for (let halving = 0; halving < HALVINGS; halving++) {
				const middle = (low + high) / 2;
				if (baseHalfBoardRise(baseHalfBoardRisesAfter(before, figures, watts, middle)) > limit) {
					high = middle;
				} else {
					low = middle;
				}
			}
			passed = followed.at + high;
			followed.passed = passed;
		}
		followed.rises = after;
		followed.last.push({ from: followed.at, to, watts: lasting });
		while (followed.first < followed.last.length - 1 && followed.last[followed.first].to <= to - LAST) {
			followed.first++;
		}
		if (followed.first > 1024 && followed.first * 2 > followed.last.length) {
			followed.last = followed.last.slice(followed.first);
			followed.first = 0;
		}
		followed.at = to;
		const celsius = this.ambient + baseHalfBoardRise(after);
		const hottest = passed !== undefined ? figures.junction : celsius;
		if (!followed.most || Math.max(hottest, celsius) > followed.most.celsius) {
			followed.most = { celsius: Math.max(hottest, celsius), at: passed !== undefined && hottest >= celsius ? passed : to, watts };
		}
		return passed;
	}

	/**
	 * Where a part's junction goes from where it was followed to, if the heat
	 * of its last second lasts, the mean over the second (or over all it was
	 * followed, if less) of the heat each state comes to rest at (D241): the
	 * heat, and how long after it passes its most temperature, if it does;
	 * nothing where it already did or was not followed.
	 */
	lasting(part: string): { readonly watts: number; readonly after: number | undefined } | undefined {
		const figures = this.figures.get(part);
		const followed = this.followed.get(part);
		if (!figures || !followed || followed.passed !== undefined || !(followed.at > 0)) {
			return undefined;
		}
		const from = Math.max(0, followed.at - LAST);
		let joules = 0;
		for (let index = followed.first; index < followed.last.length; index++) {
			const span = followed.last[index];
			const begin = Math.max(span.from, from);
			if (span.to > begin) {
				joules += span.watts * (span.to - begin);
			}
		}
		const watts = joules / (followed.at - from);
		const limit = figures.junction - this.ambient;
		const above = (time: number) => baseHalfBoardRise(baseHalfBoardRisesAfter(followed.rises, figures, watts, time)) > limit;
		if (!(watts * figures.thermal > limit * (1 + 1e-9))) {
			return { watts, after: undefined };
		}
		// From a millisecond, doubling to past it, then halving to it: the terms each go one way, toward their own.
		let high = 1e-3;
		while (!above(high) && high < ON_MOST) {
			high *= 2;
		}
		let low = 0;
		for (let halving = 0; halving < HALVINGS; halving++) {
			const middle = (low + high) / 2;
			if (above(middle)) {
				high = middle;
			} else {
				low = middle;
			}
		}
		return { watts, after: high };
	}

	/** The hottest its junction was, with when and the heat then, where it was followed. */
	most(part: string): { readonly celsius: number; readonly at: number; readonly watts: number } | undefined {
		return this.followed.get(part)?.most;
	}
}
