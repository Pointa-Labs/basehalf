/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * A pulse held by its heat (docs/specs/board-running.md, "A diode's surge by
 * its heat", D240): a diode's surge current is given for a single half sine
 * of a width, 8.3 ms or 10 ms, and what the diode takes is the heat of that
 * pulse at its junction. Within so short a time the heat has not reached
 * the far side of the die, which is to it a body without end: a heat flux
 * q(s) into the face of such a body raises the face by
 * integral of q(s) / sqrt(pi k rho c (t - s)) ds (Carslaw and Jaeger,
 * Conduction of Heat in Solids, 2nd ed., 1959, chapter II: the
 * semi-infinite solid with a flux prescribed at its surface, by Duhamel's
 * theorem for a flux that varies). The heat is taken as the current's square, so a
 * pulse's heat at its junction at a time is the integral of i(s)^2 /
 * sqrt(t - s) from where it begins, and it is held to the hottest that the
 * half sine of the diode's surge reaches. Nothing here knows the circuit:
 * the currents of a run give each pulse's current as a function of time.
 */

/** The I2t of a single half sine of a peak and a width, in A^2 s: the peak squared times half the width. */
export function baseHalfBoardHalfSineSquare(peak: number, width: number): number {
	return peak * peak * width / 2;
}

/**
 * The least current whose square over a width reaches an I2t, in amperes: a
 * current that stays at or below it over the whole width takes no more than
 * that I2t, so a pulse of the width reaches its rating only where its
 * current is above it somewhere. For a half sine it is the peak over the
 * square root of 2.
 */
export function baseHalfBoardSquareCurrent(square: number, width: number): number {
	return Math.sqrt(square / width);
}

/**
 * How many equal pieces an integral begins with at least and at most, before
 * it halves where its pieces disagree, and how many of them a shortest time
 * of the function's own takes: so that a ringing of the span is not stepped
 * over.
 */
const PIECES_LEAST = 64;
const PIECES_MOST = 4096;
const PIECES_IN_SHORTEST = 4;
/** How many times a piece is halved at most. */
const DEPTH = 40;

/**
 * The integral of a function of time over a span, by Simpson's rule on the
 * span's pieces, each halved until its two halves agree with it within its
 * share of `tolerance`, an absolute bound of the error of the whole (the
 * error of Simpson's rule on a piece is about a fifteenth of the difference
 * of the two, which is added back). `shortest` is the shortest time over
 * which the function changes, a time constant or the period of a ringing:
 * the span begins in pieces of a quarter of it, from `least` (64 unless
 * given) to 4096 of them.
 */
export function baseHalfBoardIntegral(f: (t: number) => number, begin: number, end: number, tolerance: number, shortest = Infinity, least = PIECES_LEAST): number {
	const span = end - begin;
	if (!(span > 0)) {
		return 0;
	}
	const pieces = Math.min(PIECES_MOST, Math.max(least, Math.ceil(span * PIECES_IN_SHORTEST / shortest)));
	const step = span / pieces;
	let sum = 0;
	let left = f(begin);
	for (let piece = 0; piece < pieces; piece++) {
		const a = begin + piece * step, b = piece === pieces - 1 ? end : a + step;
		const right = f(b), middle = f((a + b) / 2);
		sum += refine(f, a, b, left, middle, right, simpson(a, b, left, middle, right), tolerance / pieces, DEPTH);
		left = right;
	}
	return sum;
}

function simpson(a: number, b: number, left: number, middle: number, right: number): number {
	return (b - a) / 6 * (left + 4 * middle + right);
}

function refine(f: (t: number) => number, a: number, b: number, left: number, middle: number, right: number, whole: number, tolerance: number, depth: number): number {
	const m = (a + b) / 2;
	const leftMiddle = f((a + m) / 2), rightMiddle = f((m + b) / 2);
	const one = simpson(a, m, left, leftMiddle, middle), other = simpson(m, b, middle, rightMiddle, right);
	const difference = one + other - whole;
	if (depth <= 0 || Math.abs(difference) <= 15 * tolerance) {
		return one + other + difference / 15;
	}
	return refine(f, a, m, left, leftMiddle, middle, one, tolerance / 2, depth - 1) + refine(f, m, b, middle, rightMiddle, right, other, tolerance / 2, depth - 1);
}

/** A part's rating of a pulse by its heat: the I2t of its half sine and the width it takes it over. */
export interface IBaseHalfBoardSurgeRating {
	/** Its I2t, in A^2 s. */
	readonly square: number;
	/** The width of the pulse it is given for, in seconds. */
	readonly width: number;
}

/**
 * The hottest a single half sine of a width makes the face of a body
 * without end, against its peak squared times the square root of its width:
 * the most over x of the integral from 0 to the lesser of x and 1 of
 * sin(pi u)^2 / sqrt(x - u) du, some 1.1681 at x near 0.668, after two
 * thirds of its width. Worked out once: with v = sqrt(x - u) the integral
 * is of 2 sin(pi (x - v^2))^2 dv, which is smooth, and its most is found by
 * golden section.
 */
export const BASEHALF_BOARD_HALF_SINE_HOTTEST = (() => {
	const heat = (x: number) => baseHalfBoardIntegral(v => 2 * Math.sin(Math.PI * (x - v * v)) ** 2, Math.sqrt(Math.max(0, x - 1)), Math.sqrt(x), 1e-13);
	let low = 0.5, high = 0.9;
	const golden = (Math.sqrt(5) - 1) / 2;
	for (let step = 0; step < 80; step++) {
		const one = high - golden * (high - low), other = low + golden * (high - low);
		if (heat(one) < heat(other)) {
			low = one;
		} else {
			high = other;
		}
	}
	return heat((low + high) / 2);
})();

/**
 * The hottest a part's rated half sine makes its junction, in A^2 s^(1/2):
 * its peak squared, twice its I2t over its width, times the square root of
 * its width, times the hottest of a half sine.
 */
export function baseHalfBoardSurgeHeat(rating: IBaseHalfBoardSurgeRating): number {
	return 2 * rating.square / rating.width * Math.sqrt(rating.width) * BASEHALF_BOARD_HALF_SINE_HOTTEST;
}

/**
 * The most I2t a flat pulse of a time takes by its heat at its junction, of
 * up to its rating's width: a flat current I makes the face 2 I^2 sqrt(t),
 * so it takes the half sine's hottest over 2 sqrt(t), times t, which grows
 * as the square root of its time (D240).
 */
export function baseHalfBoardFlatSquare(rating: IBaseHalfBoardSurgeRating, time: number): number {
	return baseHalfBoardSurgeHeat(rating) / 2 * Math.sqrt(time);
}

/** A pulse being held: from when, up to when it was followed, its I2t so far, its peak with its time, its hottest as a share of its rating's, and when its heat passed its rating's hottest, with its I2t then, if it did. */
export interface IBaseHalfBoardSurgePulse {
	readonly from: number;
	to: number;
	square: number;
	peak: number;
	peakAt: number;
	hottest: number;
	passed?: number;
	passedSquare?: number;
}

/** A piece of a part's current held: from and to, and the mean of its square over it. */
interface IPiece {
	readonly from: number;
	readonly to: number;
	readonly square: number;
}

/** How many halvings find the time a pulse's heat passes its rating: to a millionth of a millionth of the span. */
const HALVINGS = 40;

/**
 * The pulses of each part held by their heat (D240): a pulse begins at each
 * moment of the run's own at which the part carries more than the current
 * whose square over its width reaches its I2t, though another is held, and
 * is held over its width from there. The current's square is added piece by
 * piece as the run goes, by the function the currents give for the state
 * each span is of. Of the pulses held at a time, the first holds all that
 * the later ones hold and more, so its heat is the one held then: a later
 * pulse holds the part once the first ends.
 */
export class BaseHalfBoardSurges {

	/** The pulses held of each part, by when they began. */
	private readonly pulses = new Map<string, IBaseHalfBoardSurgePulse[]>();
	/** The pieces of each part's current from the first pulse held, and up to when they are. */
	private readonly pieces = new Map<string, { list: IPiece[]; to: number }>();
	/** The pulse of each part whose heat was the most, once it ended or passed its rating. */
	private readonly most = new Map<string, IBaseHalfBoardSurgePulse>();

	constructor(private readonly ratings: ReadonlyMap<string, IBaseHalfBoardSurgeRating>) { }

	/** Whether a pulse of any part is being held. */
	get holding(): boolean {
		return this.pulses.size > 0;
	}

	/** The parts held so. */
	get parts(): Iterable<string> {
		return this.ratings.keys();
	}

	rating(part: string): IBaseHalfBoardSurgeRating | undefined {
		return this.ratings.get(part);
	}

	/** The first pulse of a part being held, if any. */
	pulse(part: string): IBaseHalfBoardSurgePulse | undefined {
		return this.pulses.get(part)?.[0];
	}

	/** A moment of the run's own at which a part carries `amps`: the peak of each pulse held is kept, and a pulse begins where it is above the current of its I2t. */
	moment(part: string, amps: number, at: number): void {
		const rating = this.ratings.get(part);
		if (!rating) {
			return;
		}
		const held = this.pulses.get(part) ?? [];
		for (const pulse of held) {
			if (amps > pulse.peak) {
				pulse.peak = amps;
				pulse.peakAt = at;
			}
		}
		if (amps > baseHalfBoardSquareCurrent(rating.square, rating.width) && !held.some(pulse => pulse.from === at)) {
			held.push({ from: at, to: at, square: 0, peak: amps, peakAt: at, hottest: 0 });
			this.pulses.set(part, held);
			if (!this.pieces.has(part)) {
				this.pieces.set(part, { list: [], to: at });
			}
		}
	}

	/**
	 * Adds to each part's pulses held the square of its current from where it
	 * was followed to up to a time, in pieces, by `square`, the integral of
	 * the current's square over a span of the state the run is in, and
	 * `pieces`, how many pieces a span is followed in. Answers the pulses
	 * whose heat passed their rating's on the way; a pulse whose width ends
	 * by then is no longer held.
	 */
	to(at: number, square: (part: string, begin: number, end: number, tolerance: number) => number, pieces: (part: string, begin: number, end: number) => number): readonly { readonly part: string; readonly pulse: IBaseHalfBoardSurgePulse }[] {
		const passed: { readonly part: string; readonly pulse: IBaseHalfBoardSurgePulse }[] = [];
		for (const [part, held] of [...this.pulses]) {
			const rating = this.ratings.get(part)!;
			const hottest = baseHalfBoardSurgeHeat(rating);
			const tolerance = rating.square * 1e-6;
			const followed = this.pieces.get(part)!;
			// The times the span breaks at: where a pulse begins or ends within it.
			const breaks = new Set<number>([followed.to, at]);
			for (const pulse of held) {
				for (const time of [pulse.from, pulse.from + rating.width]) {
					if (time > followed.to && time < at) {
						breaks.add(time);
					}
				}
			}
			const times = [...breaks].sort((a, b) => a - b);
			for (let k = 0; k + 1 < times.length; k++) {
				const count = Math.max(1, Math.round(pieces(part, times[k], times[k + 1])));
				for (let piece = 0; piece < count; piece++) {
					const begin = times[k] + (times[k + 1] - times[k]) * piece / count, end = piece === count - 1 ? times[k + 1] : times[k] + (times[k + 1] - times[k]) * (piece + 1) / count;
					if (!(end > begin)) {
						continue;
					}
					const taken = square(part, begin, end, tolerance / count);
					followed.list.push({ from: begin, to: end, square: taken / (end - begin) });
					let first: IBaseHalfBoardSurgePulse | undefined;
					for (const pulse of held) {
						if (pulse.from <= begin && pulse.from + rating.width >= end) {
							pulse.square += taken;
							pulse.to = end;
							first ??= pulse;
						}
					}
					if (!first) {
						continue;
					}
					const heat = this.heatAt(followed.list, first.from, end) / hottest;
					first.hottest = Math.max(first.hottest, heat);
					if (heat > 1 + 1e-9 && !held.some(pulse => pulse.passed !== undefined) && !passed.some(each => each.part === part)) {
						// When it passed: the time within the piece at which its heat reaches its rating's hottest, by halving.
						const before = followed.list.pop()!;
						let low = begin, high = end;
						for (let halving = 0; halving < HALVINGS && high - low > (end - begin) * 1e-12; halving++) {
							const middle = (low + high) / 2;
							const some = square(part, begin, middle, tolerance / count);
							followed.list.push({ from: begin, to: middle, square: some / (middle - begin) });
							const over = this.heatAt(followed.list, first.from, middle) > hottest;
							followed.list.pop();
							if (over) {
								high = middle;
							} else {
								low = middle;
							}
						}
						followed.list.push(before);
						first.passed = high;
						first.passedSquare = first.square - taken + square(part, begin, high, tolerance / count);
						passed.push({ part, pulse: first });
					}
				}
			}
			followed.to = at;
			// The pulses whose width has ended, and the pieces before the first still held.
			const still = held.filter(pulse => {
				if (at >= pulse.from + rating.width) {
					this.kept(part, pulse);
					return false;
				}
				if (pulse.passed !== undefined) {
					this.kept(part, pulse);
				}
				return true;
			});
			if (still.length === 0) {
				this.pulses.delete(part);
				this.pieces.delete(part);
			} else {
				this.pulses.set(part, still);
				const from = still[0].from;
				followed.list = followed.list.filter(piece => piece.to > from);
			}
		}
		return passed;
	}

	/** The heat at a part's junction at a time of the pieces from a time on: each piece's square times 2 (sqrt(t - from) - sqrt(t - to)). */
	private heatAt(list: readonly IPiece[], from: number, at: number): number {
		let heat = 0;
		for (const piece of list) {
			if (piece.from >= from && piece.to <= at) {
				heat += piece.square * 2 * (Math.sqrt(at - piece.from) - Math.sqrt(at - piece.to));
			}
		}
		return heat;
	}

	private kept(part: string, pulse: IBaseHalfBoardSurgePulse): void {
		const most = this.most.get(part);
		if (!most || pulse.hottest > most.hottest) {
			this.most.set(part, pulse);
		}
	}

	/** The pulse of a part whose heat was the most, the first held among them. */
	mostOf(part: string): IBaseHalfBoardSurgePulse | undefined {
		const held = this.pulses.get(part)?.[0], most = this.most.get(part);
		return held && (!most || held.hottest > most.hottest) ? held : most;
	}
}
