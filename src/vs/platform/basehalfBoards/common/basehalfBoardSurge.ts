/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * A pulse held by its heat (docs/specs/board-running.md, "A pulse", D240): a
 * diode's surge current is given for a pulse of a shape and a width, a
 * single half sine of 8.3 ms or 10 ms, and what the diode takes is the heat
 * of that pulse, the integral of its current's square over it, its I2t. A
 * pulse of the run is held to it by its own I2t over the same width from
 * where it begins. Nothing here knows the circuit: the currents of a run give
 * each pulse's current as a function of time.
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

/** A part's rating of a pulse by its heat: the I2t it takes and the width it takes it over. */
export interface IBaseHalfBoardSurgeRating {
	/** Its I2t, in A^2 s. */
	readonly square: number;
	/** The width of the pulse it is given for, in seconds. */
	readonly width: number;
}

/** A pulse being held: from when, up to when its square was added, the square so far, its peak with its time, and when its square passed its rating, if it did. */
export interface IBaseHalfBoardSurgePulse {
	readonly from: number;
	to: number;
	square: number;
	peak: number;
	peakAt: number;
	passed?: number;
}

/** How many halvings find the time a pulse's square passes its rating: to a millionth of a millionth of the span. */
const HALVINGS = 40;

/**
 * The pulses of each part held by its I2t (D240): a pulse begins at a moment
 * of the run's own at which the part carries more than the current whose
 * square over its width reaches its I2t, where no pulse of it is being held,
 * and is held over its width from there. Its square is added span by span as
 * the run goes, by the function the currents give for the state each span is
 * of, and a pulse whose square passes the I2t is over its rating.
 */
export class BaseHalfBoardSurges {

	private readonly pulses = new Map<string, IBaseHalfBoardSurgePulse>();
	/** Whether a pulse of any part is being held. */
	get holding(): boolean {
		return this.pulses.size > 0;
	}
	/** The pulse of each part whose square was the most, once it ended or passed its rating. */
	private readonly most = new Map<string, IBaseHalfBoardSurgePulse>();

	constructor(private readonly ratings: ReadonlyMap<string, IBaseHalfBoardSurgeRating>) { }

	/** The parts held so. */
	get parts(): Iterable<string> {
		return this.ratings.keys();
	}

	rating(part: string): IBaseHalfBoardSurgeRating | undefined {
		return this.ratings.get(part);
	}

	/** The pulse of a part being held, if any. */
	pulse(part: string): IBaseHalfBoardSurgePulse | undefined {
		return this.pulses.get(part);
	}

	/** A moment of the run's own at which a part carries `amps`: a pulse begins where it is above the current of its I2t and none is held; the peak of the one held is kept. */
	moment(part: string, amps: number, at: number): void {
		const rating = this.ratings.get(part);
		if (!rating) {
			return;
		}
		const held = this.pulses.get(part);
		if (held) {
			if (amps > held.peak) {
				held.peak = amps;
				held.peakAt = at;
			}
			return;
		}
		if (amps > baseHalfBoardSquareCurrent(rating.square, rating.width)) {
			this.pulses.set(part, { from: at, to: at, square: 0, peak: amps, peakAt: at });
		}
	}

	/**
	 * Adds to each pulse held the square of its part's current from where it
	 * was added to up to a time, within its width, by `square`, the integral of
	 * the current's square over a span of the state the run is in. Answers the
	 * pulses that passed their rating on the way; a pulse whose width ends by
	 * then is no longer held.
	 */
	to(at: number, square: (part: string, begin: number, end: number, tolerance: number) => number): readonly { readonly part: string; readonly pulse: IBaseHalfBoardSurgePulse }[] {
		const passed: { readonly part: string; readonly pulse: IBaseHalfBoardSurgePulse }[] = [];
		for (const [part, pulse] of [...this.pulses]) {
			const rating = this.ratings.get(part)!;
			const ends = pulse.from + rating.width;
			const end = Math.min(at, ends);
			if (end > pulse.to) {
				const before = pulse.square, begin = pulse.to;
				const tolerance = rating.square * 1e-6;
				pulse.square += square(part, begin, end, tolerance);
				pulse.to = end;
				if (pulse.passed === undefined && pulse.square > rating.square * (1 + 1e-9)) {
					// When it passed: the time within the span at which what it took reaches its rating, by halving.
					let low = begin, high = end;
					for (let halving = 0; halving < HALVINGS && high - low > (end - begin) * 1e-12; halving++) {
						const middle = (low + high) / 2;
						if (before + square(part, begin, middle, tolerance) > rating.square) {
							high = middle;
						} else {
							low = middle;
						}
					}
					pulse.passed = high;
					passed.push({ part, pulse });
				}
			}
			if (at >= ends) {
				this.pulses.delete(part);
				this.kept(part, pulse);
			} else if (pulse.square > rating.square) {
				this.kept(part, pulse);
			}
		}
		return passed;
	}

	private kept(part: string, pulse: IBaseHalfBoardSurgePulse): void {
		const most = this.most.get(part);
		if (!most || pulse.square > most.square) {
			this.most.set(part, pulse);
		}
	}

	/** The pulse of a part whose square was the most, the one held among them. */
	mostOf(part: string): IBaseHalfBoardSurgePulse | undefined {
		const held = this.pulses.get(part), most = this.most.get(part);
		return held && (!most || held.square > most.square) ? held : most;
	}
}
