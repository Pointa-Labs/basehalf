/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * A winding's freewheel (docs/specs/board-running.md, "A winding's
 * freewheel", D195, D206). Where the way of a winding opens, as when a
 * bridge lets go of a motor or a MOSFET in a row with it turns off, its
 * current goes on through the diodes its way meets, which hold it against
 * the current along their curve, and falls to 0, where they carry nothing
 * back. A diode's curve is straight pieces (docs/specs/board-running.md, "A
 * diode"), so on each piece the way is a voltage and a resistance, and the
 * current is an exponential, exactly, from piece to piece. Within a state,
 * while its way carries a current at rest or through a capacitor, a winding
 * is carried with the state's capacitors and other windings
 * (basehalfBoardCapacitors.ts). Nothing here knows a board.
 */

/**
 * A part a winding's current passes on its way (D211): a diode, a bridge's
 * diode at an output, a MOSFET's body diode or its avalanche, or a chip's
 * pin's clamp. `element` is the place of the state's element whose current it
 * adds to, a diode's or a body diode's; `volts` an avalanche's breakdown
 * voltage, by which the energy it takes is its charge times it.
 */
export interface IBaseHalfBoardFreewheelCarrier {
	readonly part: string;
	readonly pin?: string;
	readonly kind: 'diode' | 'bridge' | 'body' | 'avalanche' | 'clamp';
	readonly element?: number;
	readonly volts?: number;
}

/** A way a winding's current goes on through: the voltage it holds against the current, beside its diodes, and the diodes' curves. */
export interface IBaseHalfBoardFreewheelWay {
	/** What it holds beside its diodes, in volts: what the circuit at rest holds between the two nodes the way closes at, as a bridge's `VM`, or 0 round a diode across the winding. */
	readonly volts: number;
	/** The curves of the diodes in a row on it, each as points of a voltage and a current, the first at no current; an avalanche's is a voltage at every current. */
	readonly curves: readonly (readonly (readonly [number, number])[])[];
	/** The supply whose own rail it gives the current back into, where it ends in a bridge's `VM`. */
	readonly returns?: string;
	/** The supply that gives the current, where the way closes through its rail, as an avalanche's to the ground and back through the supply (D211). */
	readonly draws?: string;
	/** The parts the current passes, whose current it is (D211). */
	readonly carriers?: readonly IBaseHalfBoardFreewheelCarrier[];
}

/**
 * A winding whose way is open, with the ways its current goes on through:
 * `forward` for a current from its pin 1 to its pin 2, `back` for one the
 * other way; `turning`, the voltage of its motor's turning, 0 for an
 * inductor; `ohms` and `henries`, its winding's.
 */
export interface IBaseHalfBoardFreewheel {
	readonly turning: number;
	readonly ohms: number;
	readonly henries: number;
	readonly forward: readonly IBaseHalfBoardFreewheelWay[];
	readonly back: readonly IBaseHalfBoardFreewheelWay[];
}

/** A piece of a way's voltage against its current: from one current to the next, a voltage at no current and a resistance. */
interface IPiece {
	readonly from: number;
	readonly to: number;
	readonly volts: number;
	readonly ohms: number;
}

/** The pieces of each way, worked out once: a way does not change within its state. */
const piecesOfWay = new WeakMap<IBaseHalfBoardFreewheelWay, readonly IPiece[]>();

/**
 * The pieces of a way: at each current where a curve of it has a point, its
 * voltage is its own volts and its diodes' lines added; beyond the last
 * point of a curve its last line goes on.
 */
function piecesOf(way: IBaseHalfBoardFreewheelWay): readonly IPiece[] {
	const known = piecesOfWay.get(way);
	if (known) {
		return known;
	}
	const ends = [...new Set(way.curves.flatMap(curve => curve.map(([, amps]) => amps)))].sort((a, b) => a - b);
	const pieces: IPiece[] = [];
	for (let at = 0; at < ends.length; at++) {
		const from = ends[at], to = at + 1 < ends.length ? ends[at + 1] : Infinity;
		let volts = way.volts, ohms = 0;
		for (const curve of way.curves) {
			// The piece of this curve that holds the current just above `from`: the line between two of its points.
			let piece = 0;
			while (piece < curve.length - 2 && from >= curve[piece + 1][1]) {
				piece++;
			}
			const [fromVolts, fromAmps] = curve[piece], [toVolts, toAmps] = curve[piece + 1];
			const slope = (toVolts - fromVolts) / (toAmps - fromAmps);
			volts += fromVolts - slope * fromAmps;
			ohms += slope;
		}
		pieces.push({ from, to, volts, ohms });
	}
	piecesOfWay.set(way, pieces);
	return pieces;
}

/** The voltage of a way at a current not less than 0. */
export function baseHalfBoardFreewheelVolts(way: IBaseHalfBoardFreewheelWay, amps: number): number {
	const pieces = piecesOf(way);
	const piece = pieces.find(each => amps <= each.to) ?? pieces[pieces.length - 1];
	return piece.volts + piece.ohms * amps;
}

/** The way of the lower voltage at a current, of those that carry it: nothing where none does. */
export function baseHalfBoardFreewheelWay(ways: readonly IBaseHalfBoardFreewheelWay[], amps: number): IBaseHalfBoardFreewheelWay | undefined {
	let best: IBaseHalfBoardFreewheelWay | undefined, lowest = Infinity;
	for (const way of ways) {
		const volts = baseHalfBoardFreewheelVolts(way, Math.abs(amps));
		if (volts < lowest) {
			lowest = volts;
			best = way;
		}
	}
	return best;
}

/**
 * A winding's current after a time on its diodes (D195, D206), from what it
 * was: along the way of the lower voltage at that current, on each piece of
 * its curve an exponential toward the current that piece would hold, by
 * its inductance over its winding's resistance and the piece's, to the end
 * of the piece, and so on down to 0, where it stops. The turning stands
 * against a current that its motor drives forward. `charge` is what it
 * carried in that time, in ampere-seconds, and `way` the way it went by.
 */
export function baseHalfBoardFreewheelAfter(from: number, freewheel: IBaseHalfBoardFreewheel, time: number): { readonly now: number; readonly charge: number; readonly way: IBaseHalfBoardFreewheelWay | undefined } {
	const sign = Math.sign(from);
	const way = sign > 0 ? baseHalfBoardFreewheelWay(freewheel.forward, from) : sign < 0 ? baseHalfBoardFreewheelWay(freewheel.back, from) : undefined;
	if (!way) {
		// No diode carries it: it ends at once.
		return { now: 0, charge: 0, way: undefined };
	}
	if (!(time > 0)) {
		return { now: from, charge: 0, way };
	}
	const pieces = piecesOf(way);
	let amps = Math.abs(from), left = time, charge = 0;
	let piece = pieces.findIndex(each => amps <= each.to);
	if (piece < 0) {
		piece = pieces.length - 1;
	}
	// Its turning against the current: L da/dt = -(R + r) a - (v + sign E), with a the size of the current.
	const against = sign * freewheel.turning;
	for (let rounds = 0; rounds < 4 * pieces.length + 8 && left > 0; rounds++) {
		const { from: low, to: high, volts, ohms } = pieces[piece];
		const resistance = freewheel.ohms + ohms;
		const tau = freewheel.henries / resistance;
		const toward = -(volts + against) / resistance;
		// The end of the piece it goes toward, and when it reaches it.
		let reaches = Infinity, end = amps;
		if (toward < amps && toward < low) {
			end = low;
			reaches = amps <= low ? 0 : tau * Math.log((amps - toward) / (low - toward));
		} else if (toward > amps && toward > high) {
			end = high;
			reaches = tau * Math.log((toward - amps) / (toward - high));
		}
		const span = Math.min(reaches, left);
		const decay = Math.exp(-span / tau);
		charge += toward * span + (amps - toward) * tau * (1 - decay);
		left -= span;
		if (span === reaches) {
			amps = end;
			if (end === low) {
				if (piece === 0) {
					// At no current its diodes carry nothing back: it stops.
					amps = 0;
					break;
				}
				piece--;
			} else {
				piece++;
			}
		} else {
			amps = toward + (amps - toward) * decay;
		}
	}
	return { now: sign * amps, charge: sign * charge, way };
}
