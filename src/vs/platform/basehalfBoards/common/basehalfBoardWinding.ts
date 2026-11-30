/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardDcElement, BaseHalfBoardDcMode, solveBaseHalfBoardDc } from './basehalfBoardDc.js';

/**
 * The windings of a board's motors (docs/specs/world-running.md, "A DC
 * motor", D187). A motor's winding has inductance, so its current cannot
 * step: in each state of its board it goes from what it was toward the
 * current the state gives it at rest, by the time constant of its inductance
 * over the resistance of its way, and the current of every part on its way
 * goes with it. A state is a set of linear equations, so what a part carries
 * is its current at rest and, for each ampere the winding is from its own,
 * a share that one more solve of the state gives: with the voltage of the
 * motor's turning raised a little, its current falls by that voltage over
 * the resistance of its way, and each part's current changes in proportion.
 * Each motor's way is taken apart from another's.
 */

/** How much the voltage of a motor's turning is raised for the second solve, in volts: small, so that no light or regulator changes its piece. */
const NUDGE = 0.001;
/** A current is less than this share of an ampere's worth of the winding: no part of its way. */
const SHARE_LEAST = 1e-6;

/** A motor of a state: its element, its current at rest from its pin 1 to its pin 2, the time constant of its way, and the share of each element's current in its winding's. */
export interface IBaseHalfBoardWinding {
	readonly part: string;
	/** The place of its element in the state's elements. */
	readonly index: number;
	/** Its current at rest in the state, from its pin 1 to its pin 2. */
	readonly atRest: number;
	/** Its inductance over the resistance of its way, in seconds: 0 where its way is open, which ends its current at once. */
	readonly tau: number;
	/** For each element, how much its current changes for each ampere more through the winding: none for the winding's own element. */
	readonly shares: Float64Array;
	/**
	 * Where its way is open: the way its current goes on through diodes, as
	 * through a bridge's diodes while it coasts or a diode across the motor
	 * (D195). `forward` is the voltage the diodes hold against a current from
	 * pin 1 to pin 2, `back` against one the other way, Infinity where no
	 * diode carries it; `turning`, the voltage of the motor's turning; `ohms`,
	 * its winding's; `tau`, its inductance over them; and the supply each way
	 * gives its current back to, where it goes through a bridge's diodes into
	 * the supply's own rail.
	 */
	readonly freewheel?: { readonly forward: number; readonly back: number; readonly turning: number; readonly ohms: number; readonly tau: number; readonly forwardReturns?: string; readonly backReturns?: string };
}

/**
 * The windings of a state worked out at rest: for each motor, its element's
 * place and inductance. `amps` are the currents of the elements at rest, and
 * `modes` the pieces of the solve, which the second solve begins with. A
 * motor's element is a source that gives its current out of its pin 1.
 */
export function baseHalfBoardWindings(elements: readonly BaseHalfBoardDcElement[], amps: readonly number[], modes: readonly BaseHalfBoardDcMode[], motors: readonly { readonly part: string; readonly index: number; readonly henries: number }[]): IBaseHalfBoardWinding[] {
	return motors.map(({ part, index, henries }) => {
		const element = elements[index];
		const atRest = -amps[index];
		if (element.is !== 'source') {
			return { part, index, atRest, tau: 0, shares: new Float64Array(elements.length) };
		}
		const nudged = elements.map((each, at) => at === index ? { ...element, volts: element.volts + NUDGE } : each);
		const again = solveBaseHalfBoardDc(nudged, { guess: modes });
		const after = again.solution ? -again.solution.amps[index] : atRest;
		const fell = atRest - after;
		// A way that carries nothing more for a higher voltage is open: no current flows through the winding.
		if (!again.solution || !(Math.abs(fell) > NUDGE * SHARE_LEAST)) {
			return { part, index, atRest, tau: 0, shares: new Float64Array(elements.length) };
		}
		const shares = new Float64Array(elements.length);
		for (let at = 0; at < elements.length; at++) {
			// The element's current falls with the winding's: its share of each ampere the winding is from its own.
			const share = (again.solution.amps[at] - amps[at]) / -fell;
			shares[at] = at === index || Math.abs(share) < SHARE_LEAST ? 0 : share;
		}
		return { part, index, atRest, tau: henries * fell / NUDGE, shares };
	});
}

/**
 * A winding's current after a time in a state, from what it was: toward its
 * current at rest by its time constant. `area` is the integral of its
 * distance from its current at rest over that time, in ampere-seconds, by
 * which the charge of each part on its way is worked out exactly.
 */
export function baseHalfBoardWindingAfter(from: number, atRest: number, tau: number, time: number): { readonly now: number; readonly area: number } {
	if (!(tau > 0) || !(time > 0)) {
		return { now: tau > 0 ? from : atRest, area: 0 };
	}
	const decay = Math.exp(-time / tau);
	return { now: atRest + (from - atRest) * decay, area: (from - atRest) * tau * (1 - decay) };
}

/**
 * A winding's current after a time on its diodes (D195): its way is open, so
 * its current goes on through the diodes that its way meets, which hold the
 * voltage of their way against it, and falls toward that voltage less the
 * motor's turning over its winding, by its time constant, and stops at 0,
 * where the diodes carry nothing back. `charge` is what it carried in that
 * time, in ampere-seconds.
 */
export function baseHalfBoardFreewheelAfter(from: number, freewheel: NonNullable<IBaseHalfBoardWinding['freewheel']>, time: number): { readonly now: number; readonly charge: number } {
	const way = Math.sign(from);
	const clamp = way > 0 ? freewheel.forward : freewheel.back;
	if (way === 0 || !Number.isFinite(clamp) || !(freewheel.tau > 0) || !(time > 0)) {
		return { now: way !== 0 && Number.isFinite(clamp) ? from : 0, charge: 0 };
	}
	// The motor: its pin 1 over its pin 2 is its turning, its winding's drop, and its inductance's; the diodes hold that at -clamp.
	const toward = (-way * clamp - freewheel.turning) / freewheel.ohms;
	// It goes toward a current of the other way, and stops where it passes 0.
	const stops = Math.sign(toward) !== way ? freewheel.tau * Math.log((from - toward) / -toward) : Infinity;
	const span = Math.min(stops, time);
	const decay = Math.exp(-span / freewheel.tau);
	const charge = toward * span + (from - toward) * freewheel.tau * (1 - decay);
	return { now: span === stops ? 0 : toward + (from - toward) * decay, charge };
}

/** The currents of a state's elements with each winding where it is now: its current at rest and its share of each winding's distance from its own. */
export function baseHalfBoardWound(amps: readonly number[], windings: readonly IBaseHalfBoardWinding[], now: ReadonlyMap<string, number>): number[] {
	const wound = [...amps];
	for (const winding of windings) {
		const current = winding.tau > 0 || winding.freewheel ? now.get(winding.part) ?? 0 : winding.atRest;
		const away = current - winding.atRest;
		if (away !== 0) {
			for (let at = 0; at < wound.length; at++) {
				wound[at] += winding.shares[at] * away;
			}
		}
		// The winding's own element gives its current out of its pin 1: it carries the winding's current the other way.
		wound[winding.index] = -current;
	}
	return wound;
}
