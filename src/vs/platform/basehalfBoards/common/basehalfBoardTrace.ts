/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/** A time in seconds as a report writes it: to a millionth. */
function seconds(value: number): number {
	return Math.round(value * 1e6) / 1e6;
}

/**
 * What a thing that is on and off did in a run, a light or a net
 * (docs/specs/board-running.md): the times it came on, and for a regular one
 * how often and how much of the time, both over the span from its first
 * coming on to its last (D175).
 */
export class BaseHalfBoardTrace {
	private readonly spans: [number, number][] = [];
	private count = 0;
	private since: number | undefined;
	private total = 0;
	private first: number | undefined;
	private last: number | undefined;
	/** How long it had been on when it first came on, and when it last came on: what lies between is its time on within the span. */
	private totalAtFirst = 0;
	private totalAtLast = 0;
	/** The longest and the shortest time from one coming on to the next. */
	private longest = 0;
	private shortest = Infinity;
	private started = false;

	/**
	 * @param countsFirst Whether being on from the start counts as coming on: it does for a light, and not for a net, which rises only from low.
	 * @param most The most spans it keeps, as many as a list of the report holds.
	 */
	constructor(private readonly countsFirst: boolean, private readonly most: number) { }

	set(on: boolean, at: number): void {
		const first = !this.started;
		this.started = true;
		if (on === (this.since !== undefined)) {
			return;
		}
		if (on && first && !this.countsFirst) {
			this.since = at;
			return;
		}
		if (on) {
			this.since = at;
			this.count++;
			if (this.last !== undefined) {
				this.longest = Math.max(this.longest, at - this.last);
				this.shortest = Math.min(this.shortest, at - this.last);
			}
			if (this.first === undefined) {
				this.first = at;
				this.totalAtFirst = this.total;
			}
			this.last = at;
			this.totalAtLast = this.total;
		} else {
			this.total += at - this.since!;
			if (this.spans.length < this.most) {
				this.spans.push([seconds(this.since!), seconds(at)]);
			}
			this.since = undefined;
		}
	}

	get times(): number {
		return this.count;
	}

	/** Whether it is on now. */
	get on(): boolean {
		return this.since !== undefined;
	}

	/** How long it was on up to a time, in seconds. */
	onFor(at: number): number {
		return this.total + (this.since !== undefined ? Math.max(0, at - this.since) : 0);
	}

	/**
	 * Ends the trace at the end of the run: its spans, and over the span from
	 * its first coming on to its last its frequency and its duty, the share
	 * of that span it was on.
	 */
	end(at: number): { readonly spans: readonly (readonly [number, number])[]; readonly frequency: number | undefined; readonly duty: number | undefined; readonly from: number | undefined; readonly to: number | undefined; readonly regular: boolean } {
		this.set(false, at);
		const span = this.last !== undefined && this.first !== undefined ? this.last - this.first : 0;
		const frequency = this.count >= 3 && span > 0 ? (this.count - 1) / span : undefined;
		// Regular: no gap between two comings-on differs from another by more than a hundredth.
		const regular = frequency !== undefined && this.longest - this.shortest <= this.longest * 0.01;
		// It is off just before it comes on, so what it was on between its first and its last coming on is the difference.
		const duty = frequency !== undefined ? (this.totalAtLast - this.totalAtFirst) / span : undefined;
		return { spans: this.spans, frequency, duty, from: this.first, to: this.last, regular };
	}
}
