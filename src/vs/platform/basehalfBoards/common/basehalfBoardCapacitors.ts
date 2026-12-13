/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardDcElement, IBaseHalfBoardDcSolution, baseHalfBoardDcResponse, baseHalfBoardDcSourceResponse } from './basehalfBoardDc.js';
import { BaseHalfBoardExponentialsBuilder, IBaseHalfBoardExponentials } from './basehalfBoardExponentials.js';

/**
 * The capacitors and the windings of a board's run, carried in one linear
 * state (docs/specs/board-running.md, "A capacitor", "A winding",
 * "Capacitors and windings in one state", D204, D206). A capacitor's voltage
 * and a winding's current are states of the run: C du/dt = j and L di/dt =
 * e, so neither steps. At rest a capacitor carries nothing and a winding is
 * its resistance, and a state of the circuit is worked out at rest as
 * before. Within a state the circuit is linear on its pieces with sources
 * that hold still, a motor's turning among them: one more pass of the
 * state's own elimination for each capacitor (an ampere drawn at its nodes)
 * and each winding (a volt more in its row), every source at 0, gives H,
 * which takes each capacitor's current j and each winding's voltage e to how
 * far each is from rest, x - x0 = H [j; e]. So dx/dt = D H^-1 (x - x0), D the
 * reciprocals of the capacitances and inductances, whose answer is x(t) = x0
 * + e^(D H^-1 t) (x(0) - x0): one capacitor alone is e^(-t/tau), tau = Z C
 * (D204), one winding alone e^(-t/tau), tau its inductance over its way's
 * resistance (D187), and those that share a way go together by the
 * exponential of their matrix, whose complex eigenvalues are an LC's
 * ringing. Each voltage and current of the state is its value at rest and the
 * answer to each member's drive. Nothing here knows a board.
 */

/** A capacitor as the run takes it: its part, the nodes of its pins 1 and 2, its farads, and its series resistance, 0 for the ideal law. */
export interface IBaseHalfBoardCapacitor {
	readonly part: string;
	readonly a: string;
	readonly b: string;
	readonly farads: number;
	readonly ohms: number;
}

/**
 * Capacitors carried as one (D204): those without series resistance on the
 * same two nodes are one capacitor of their farads together, whose voltage
 * they share; any other is one by itself. Its voltage is that of its `a` over
 * its `b`; each capacitor of it has the sign of its own voltage against that
 * and its share of the current.
 */
export interface IBaseHalfBoardCapacitorUnit {
	readonly a: string;
	readonly b: string;
	readonly farads: number;
	readonly ohms: number;
	readonly members: readonly { readonly index: number; readonly sign: 1 | -1; readonly share: number }[];
}

/**
 * A winding of a state (D206): a motor's or an inductor's, a source in its
 * row of its turning (none for an inductor) and its resistance. Its current
 * is from its pin 1 to its pin 2, the negative of what its source gives.
 * `freewheels`: diodes carry its current on where its way opens, so that a
 * capacitor on that way takes no part of it.
 */
export interface IBaseHalfBoardStateWinding {
	readonly part: string;
	/** The place of its source among the state's elements. */
	readonly index: number;
	readonly henries: number;
	readonly freewheels: boolean;
	/**
	 * A supply's lead (D211): carried only where a capacitor shares its way,
	 * as the parts' own capacitance holds a rail through a lead's
	 * nanoseconds where none does, and no part of what lasts.
	 */
	readonly lead?: boolean;
}

/** The capacitors of a board as the units they are carried in, in the order of their first capacitors. */
export function baseHalfBoardCapacitorUnits(capacitors: readonly IBaseHalfBoardCapacitor[]): IBaseHalfBoardCapacitorUnit[] {
	const units: { a: string; b: string; farads: number; ohms: number; members: { index: number; sign: 1 | -1; share: number }[] }[] = [];
	const byPair = new Map<string, number>();
	capacitors.forEach((capacitor, index) => {
		const pair = capacitor.a < capacitor.b ? `${capacitor.a}\u0000${capacitor.b}` : `${capacitor.b}\u0000${capacitor.a}`;
		const known = capacitor.ohms === 0 ? byPair.get(pair) : undefined;
		if (known === undefined) {
			if (capacitor.ohms === 0) {
				byPair.set(pair, units.length);
			}
			units.push({ a: capacitor.a, b: capacitor.b, farads: capacitor.farads, ohms: capacitor.ohms, members: [{ index, sign: 1, share: 1 }] });
			return;
		}
		const unit = units[known];
		unit.farads += capacitor.farads;
		unit.members.push({ index, sign: capacitor.a === unit.a ? 1 : -1, share: 0 });
	});
	for (const unit of units) {
		for (const member of unit.members) {
			member.share = capacitors[member.index].farads / unit.farads;
		}
	}
	return units;
}

/** What a unit is in a state: carried through its way, held by sources at their voltage, or open, with a node no source reaches. */
const enum CapacitorWay {
	Free = 0,
	Held = 1,
	Open = 2
}

/** A ringing mode of a group: its period, and the rate its swing decays at. */
interface IRinging {
	readonly period: number;
	readonly decay: number;
}

/** Members that share a way, carried together: units of capacitors and windings, by their places in the state. */
interface IGroup {
	/** The members, by their places: a unit's place, or the number of units and a winding's. */
	readonly members: Int32Array;
	/** Each member's farads or henries. */
	readonly inertia: Float64Array;
	/** H of the group, row by row: how far each member is from rest for each member's drive, an ampere of a capacitor or a volt of a winding. */
	readonly h: Float64Array;
	/** One member alone: its time constant, by which it goes toward rest. */
	readonly tau: number;
	/** Two or more: H^-1, each member's drive by how far the members are from rest, and D H^-1, by whose exponential they go. */
	readonly inverse: Float64Array | undefined;
	readonly rate: Float64Array | undefined;
	/** The least and the most of its time constants, by which a crossing is sought, and its modes that ring. */
	readonly least: number;
	readonly most: number;
	readonly ringing: readonly IRinging[];
	/** The exponentials worked out, by the time they are for: a wave's spans come again and again. */
	readonly exponentials: Map<number, Float64Array>;
	/** The integrals of the exponential's square, by the time they are for, where a capacitor's ripple is held (D206). */
	readonly squares: Map<number, Float64Array>;
	/** The exponentials of the steps a crossing is sought by from its start, which every search of the group takes again (D206). */
	readonly steps: Map<number, Float64Array>;
	/** Two members whose modes are two real rates: the two, by which a crossing is found exactly (D206). */
	readonly pair?: { readonly one: number; readonly other: number };
	/**
	 * Whether the energy it holds above its rest, half the sum of each
	 * member's farads or henries times the square of how far it is from rest,
	 * never grows: so in a circuit of resistances, where the symmetric part of
	 * H^-1 is not positive (D211). Worked out when first asked.
	 */
	passive?: boolean;
	/** Its modes, worked out when first asked, and null where they do not give its matrix back (D211). */
	modes?: IModes | null;
}

/**
 * A group's modes (D211): the eigenvalues of its matrix D H^-1, the
 * eigenvector of each as a column of V, and V^-1, in complex numbers, so that
 * how far its members stand from rest after a time t is V e^(L t) V^-1 times
 * how far they stood, L the eigenvalues on a diagonal.
 */
interface IModes {
	readonly re: Float64Array;
	readonly im: Float64Array;
	/** V and V^-1, row by row: their real parts and their imaginary parts. */
	readonly vRe: Float64Array;
	readonly vIm: Float64Array;
	readonly iRe: Float64Array;
	readonly iIm: Float64Array;
}

/** The most the condition of V may be, the size of V times the size of V^-1, for the modes to be taken: what they lose to rounding is that times 1e-16 (D211). */
const MODES_CONDITION = 1e6;

/**
 * The capacitors and windings of one set of equations of a state (D204,
 * D206): what each unit and each winding is in it, the answer of every node
 * and element to each member's drive, the groups of members that share a
 * way, and what lasts of each winding. It depends on the structure of the
 * equations and the pieces of the solve, not on the values of the sources,
 * so it is worked out once for each plan.
 */
export interface IBaseHalfBoardStateWays {
	/** How many units of capacitors come before the windings among the members. */
	readonly units: number;
	readonly ways: Uint8Array;
	/** Whether each winding is carried in the state: its way at rest carries a current, or a capacitor's does. */
	readonly carried: Uint8Array;
	/** Whether a supply at its limit holds each winding's current at what its rest gives, where it is not carried (D244). */
	readonly held: Uint8Array;
	/** The place of each node among the entries of each member's `volts`. */
	readonly nodes: ReadonlyMap<string, number>;
	/** For each member, the voltage of each node and the current of each element for its drive: nothing for an open one. */
	readonly volts: readonly (Float64Array | undefined)[];
	readonly amps: readonly (Float64Array | undefined)[];
	readonly groups: readonly IGroup[];
	/** The group of each member, -1 for none. */
	readonly groupOf: Int32Array;
	/**
	 * What lasts (D187): for each winding whose way at rest carries a current,
	 * each element's current for each ampere it is from its rest, with the
	 * capacitors carrying nothing; nothing for the others.
	 */
	readonly lasting: readonly (Float64Array | undefined)[];
}

/** An impedance below this, in ohms, is a way that sources hold: a capacitor without series resistance across it takes their voltage at once. */
const HELD_OHMS = 1e-9;
/** Two units share a way where one's drop for an ampere at the other is more than this share of their own impedances. */
const SHARED = 1e-9;
/** A winding's way at rest carries a current where a volt more in it moves its current by more than this, in amperes: a way of less than a megohm (D187). */
const GOES = 1e-6;
/** A share of a capacitor's current that passes a winding, or of a winding's volt that comes across a capacitor, below which they share no way. */
const PASSES = 1e-9;
/** How many exponentials of each group are kept. */
const EXPONENTIALS_KEPT = 64;
/** How many times a sixteenth of a ringing mode's period a crossing is sought over, at most: 256 of its periods. */
const RINGING_STEPS = 4096;
/** How many exponentials of the steps of a crossing's search each group keeps. */
const STEPS_KEPT = 256;

/** The ways of the capacitors and windings of a solved state, or nothing where its equations have no single answer. */
export function baseHalfBoardStateWays(units: readonly IBaseHalfBoardCapacitorUnit[], windings: readonly IBaseHalfBoardStateWinding[], elements: readonly BaseHalfBoardDcElement[], solution: IBaseHalfBoardDcSolution): IBaseHalfBoardStateWays | undefined {
	const nu = units.length, nw = windings.length;
	const count = nu + nw;
	const response = nu > 0 ? baseHalfBoardDcResponse(elements, solution, units.map(unit => [unit.a, unit.b] as const)) : undefined;
	const sources = nw > 0 ? baseHalfBoardDcSourceResponse(elements, solution, windings.map(winding => winding.index)) : undefined;
	if ((nu > 0 && !response) || (nw > 0 && !sources) || count === 0) {
		return undefined;
	}
	const nodes = (response ?? sources)!.nodes;
	const volts: (Float64Array | undefined)[] = [...response?.volts ?? [], ...sources?.volts ?? []];
	const amps: (Float64Array | undefined)[] = [...response?.amps ?? [], ...sources?.amps ?? []];
	const drop = (unit: number, of: Float64Array) => {
		const va = nodes.get(units[unit].a), vb = nodes.get(units[unit].b);
		return (va === undefined ? 0 : of[va]) - (vb === undefined ? 0 : of[vb]);
	};
	// H[j][k]: how far member j is from rest for member k's drive. A unit's voltage falls by Z for an ampere drawn at a unit, with
	// its own series resistance on its diagonal, and moves by what a volt more in a winding puts across it; a winding's current is
	// the negative of its source's, for an ampere drawn at a unit and for a volt more in a winding.
	const h = new Float64Array(count * count);
	const ways = new Uint8Array(nu);
	for (let k = 0; k < count; k++) {
		const of = volts[k];
		if (k < nu && (!of || units[k].a === units[k].b)) {
			ways[k] = of ? CapacitorWay.Held : CapacitorWay.Open;
			continue;
		}
		if (!of) {
			continue;
		}
		for (let j = 0; j < count; j++) {
			if (j < nu) {
				h[j * count + k] = volts[j] ? drop(j, of) : 0;
			} else {
				h[j * count + k] = -amps[k]![windings[j - nu].index];
			}
		}
	}
	for (let k = 0; k < nu; k++) {
		if (ways[k] === CapacitorWay.Free) {
			h[k * count + k] -= units[k].ohms;
		}
	}
	/** Whether a winding and a unit share a way: a volt in the winding's row moves the unit, or an ampere at the unit the winding. */
	const shares = (m: number, j: number) => Math.abs(h[(nu + m) * count + j]) > PASSES || Math.abs(h[j * count + nu + m]) > PASSES;
	/**
	 * Whether a supply at its limit is in a winding's way (D244): a volt in the winding's row moves the voltage across it. It holds
	 * the winding's current at what its rest gives, the share of its limit that the winding's way takes, so the winding is no
	 * member of the state, and no gap opens in its way.
	 */
	const limiting = elements.flatMap((element, index) => element.is === 'source' && solution.modes[index] === 'limiting' ? [element] : []);
	const pinned = (of: Float64Array) => limiting.some(source => {
		const plus = nodes.get(source.plus), minus = nodes.get(source.minus);
		return Math.abs((plus === undefined ? 0 : of[plus]) - (minus === undefined ? 0 : of[minus])) > PASSES;
	});
	// A winding is carried where its way at rest carries a current, or where a capacitor's current passes it and no diode takes it
	// when its way opens (D206); a supply's lead only where a capacitor shares its way (D211); not one whose current a supply at its
	// limit holds (D244); otherwise its way is open.
	const carried = new Uint8Array(nw);
	const held = new Uint8Array(nw);
	for (let m = 0; m < nw; m++) {
		const k = nu + m;
		if (!volts[k]) {
			continue;
		}
		if (windings[m].lead) {
			for (let j = 0; j < nu && !carried[m]; j++) {
				if (ways[j] === CapacitorWay.Free && shares(m, j)) {
					carried[m] = 1;
				}
			}
			continue;
		}
		if (limiting.length > 0 && pinned(volts[k]!)) {
			held[m] = 1;
			continue;
		}
		if (Math.abs(h[k * count + k]) > GOES) {
			carried[m] = 1;
			continue;
		}
		if (!windings[m].freewheels) {
			for (let j = 0; j < nu && !carried[m]; j++) {
				if (ways[j] === CapacitorWay.Free && shares(m, j)) {
					carried[m] = 1;
				}
			}
		}
	}
	// A unit across what sources hold takes their voltage at once, but where a volt in the row of a winding that is carried moves
	// it: a capacitor across a supply through its lead is carried with the lead, as an LC (D211). One that a source holds whatever
	// the winding does, as one on a regulator's output, is held, though its current passes the winding.
	for (let k = 0; k < nu; k++) {
		if (ways[k] === CapacitorWay.Free && !(-h[k * count + k] > HELD_OHMS)) {
			let moved = false;
			for (let m = 0; m < nw && !moved; m++) {
				moved = carried[m] === 1 && Math.abs(h[k * count + nu + m]) > PASSES;
			}
			if (!moved) {
				ways[k] = CapacitorWay.Held;
			}
		}
	}
	const free = (member: number) => member < nu ? ways[member] === CapacitorWay.Free : carried[member - nu] === 1;
	const coupled = (j: number, k: number): boolean => {
		const jk = Math.abs(h[j * count + k]), kj = Math.abs(h[k * count + j]);
		if (j < nu && k < nu) {
			const own = Math.sqrt(h[j * count + j] * h[k * count + k]);
			return jk > SHARED * own || kj > SHARED * own;
		}
		if (j >= nu && k >= nu) {
			const own = Math.sqrt(Math.abs(h[j * count + j] * h[k * count + k]));
			return own > 0 ? jk > SHARED * own || kj > SHARED * own : jk > PASSES * GOES || kj > PASSES * GOES;
		}
		return jk > PASSES || kj > PASSES;
	};
	// The groups: members joined by a way that one's drive moves the other through.
	const groupOf = new Int32Array(count).fill(-1);
	const groups: IGroup[] = [];
	for (let first = 0; first < count; first++) {
		if (!free(first) || groupOf[first] >= 0) {
			continue;
		}
		const members: number[] = [first];
		groupOf[first] = groups.length;
		for (let at = 0; at < members.length; at++) {
			const j = members[at];
			for (let k = 0; k < count; k++) {
				if (!free(k) || groupOf[k] >= 0) {
					continue;
				}
				if (coupled(j, k)) {
					groupOf[k] = groups.length;
					members.push(k);
				}
			}
		}
		members.sort((x, y) => x - y);
		groups.push(groupFor(members, h, count, nu, units, windings));
	}
	// What lasts: the windings whose ways at rest carry a current, with the capacitors carrying nothing (D187).
	const lasting: (Float64Array | undefined)[] = windings.map(() => undefined);
	const closed: number[] = [];
	for (let m = 0; m < nw; m++) {
		// A supply's lead is no part of what lasts: its current passes with the capacitors' charge (D211).
		if (volts[nu + m] && Math.abs(h[(nu + m) * count + nu + m]) > GOES && !windings[m].lead) {
			closed.push(m);
		}
	}
	if (closed.length > 0) {
		const c = closed.length;
		const g = new Float64Array(c * c);
		closed.forEach((m, r) => closed.forEach((n, s) => g[r * c + s] = h[(nu + m) * count + nu + n]));
		const inverse = inverseOf(g, c) ?? inverseOf(eased(g, c, Array.from({ length: c }, (_, r) => r)), c);
		if (inverse) {
			closed.forEach((m, s) => {
				const shares = new Float64Array(elements.length);
				closed.forEach((n, r) => {
					const factor = inverse[r * c + s];
					const answer = amps[nu + n]!;
					for (let index = 0; index < shares.length; index++) {
						shares[index] += answer[index] * factor;
					}
				});
				for (let index = 0; index < shares.length; index++) {
					if (Math.abs(shares[index]) < 1e-12) {
						shares[index] = 0;
					}
				}
				lasting[m] = shares;
			});
		}
	}
	return { units: nu, ways, carried, held, nodes, volts, amps, groups, groupOf, lasting };
}

/** H with a billionth of its largest own entry of each kind taken from its diagonal: a way that has no inverse is given one (D204, D206). */
function eased(h: Float64Array, n: number, kinds: readonly number[]): Float64Array {
	const largest = new Map<number, number>();
	for (let r = 0; r < n; r++) {
		largest.set(kinds[r], Math.max(largest.get(kinds[r]) ?? 0, Math.abs(h[r * n + r])));
	}
	const out = h.slice();
	for (let r = 0; r < n; r++) {
		out[r * n + r] -= (largest.get(kinds[r]) ?? 0) * 1e-9;
	}
	return out;
}

/** A group of members, its matrices, and the times a crossing is sought by. */
function groupFor(members: readonly number[], full: Float64Array, count: number, nu: number, units: readonly IBaseHalfBoardCapacitorUnit[], windings: readonly IBaseHalfBoardStateWinding[]): IGroup {
	const n = members.length;
	const inertia = Float64Array.from(members, k => k < nu ? units[k].farads : windings[k - nu].henries);
	let h: Float64Array = new Float64Array(n * n);
	for (let r = 0; r < n; r++) {
		for (let c = 0; c < n; c++) {
			h[r * n + c] = full[members[r] * count + members[c]];
		}
	}
	const exponentials = new Map<number, Float64Array>(), squares = new Map<number, Float64Array>(), steps = new Map<number, Float64Array>();
	if (n === 1) {
		const tau = -h[0] * inertia[0];
		return { members: Int32Array.from(members), inertia, h, tau, inverse: undefined, rate: undefined, least: tau, most: tau, ringing: [], exponentials, squares, steps };
	}
	// H^-1, and D H^-1. A way that has no inverse (capacitors without series resistance in a loop through what sources hold, or
	// windings without resistance in a row with nothing between) takes a billionth of its largest own entry of each kind on its
	// diagonal: a series resistance in each capacitor, and a conductance across each winding, which no figure of a part gives.
	let inverse = inverseOf(h, n);
	if (!inverse) {
		h = eased(h, n, members.map(k => k < nu ? 0 : 1));
		inverse = inverseOf(h, n) ?? new Float64Array(n * n);
	}
	const rate = new Float64Array(n * n);
	for (let r = 0; r < n; r++) {
		for (let c = 0; c < n; c++) {
			rate[r * n + c] = inverse[r * n + c] / inertia[r];
		}
	}
	// Two members: their modes are the roots of s^2 - trace s + determinant; where they are two real rates, a crossing is found exactly.
	let pair: IGroup['pair'];
	if (n === 2) {
		const half = (rate[0] + rate[3]) / 2, product = rate[0] * rate[3] - rate[1] * rate[2];
		const spread = half * half - product;
		if (spread > 1e-12 * half * half) {
			pair = { one: half + Math.sqrt(spread), other: half - Math.sqrt(spread) };
		}
	}
	// The times a crossing is sought by: of capacitors alone, their own time constants (D204); with a winding, the group's modes.
	let least = Infinity, most = 0;
	const ringing: IRinging[] = [];
	if (members.every(k => k < nu)) {
		for (let r = 0; r < n; r++) {
			const tau = -h[r * n + r] * inertia[r];
			least = Math.min(least, tau);
			most = Math.max(most, tau);
		}
	} else {
		const modes = baseHalfBoardEigenvalues(rate, n);
		if (modes) {
			let slowest = 0, fastest = 0;
			for (let r = 0; r < n; r++) {
				const size = Math.hypot(modes.re[r], modes.im[r]);
				fastest = Math.max(fastest, size);
				slowest = slowest === 0 ? Math.abs(modes.re[r]) : Math.min(slowest, Math.abs(modes.re[r]));
				if (Math.abs(modes.im[r]) > 1e-9 * size && modes.im[r] > 0) {
					ringing.push({ period: 2 * Math.PI / modes.im[r], decay: Math.abs(modes.re[r]) });
				}
			}
			least = fastest > 0 ? 1 / fastest : Infinity;
			most = slowest > 0 ? 1 / slowest : Infinity;
		} else {
			// Without its modes, a bound of them: no mode is faster than the matrix's largest row sum.
			let norm = 0;
			for (let r = 0; r < n; r++) {
				let sum = 0;
				for (let c = 0; c < n; c++) {
					sum += Math.abs(rate[r * n + c]);
				}
				norm = Math.max(norm, sum);
			}
			least = norm > 0 ? 1 / norm : Infinity;
			most = Infinity;
			ringing.push({ period: 2 * Math.PI * least, decay: 0 });
		}
	}
	return { members: Int32Array.from(members), inertia, h, tau: least, inverse, rate, least, most, ringing, exponentials, squares, steps, ...pair ? { pair } : {} };
}

/**
 * The impedance of a unit's way, with its own series resistance, in ohms:
 * how far its voltage falls for an ampere it carries, the others carrying
 * nothing. Nothing for a member that is not carried, or a winding (D206).
 */
export function baseHalfBoardStateImpedance(ways: IBaseHalfBoardStateWays, member: number): number | undefined {
	const place = ways.groupOf[member];
	if (place < 0 || member >= ways.units) {
		return undefined;
	}
	const group = ways.groups[place];
	const n = group.members.length;
	const row = group.members.indexOf(member);
	return -group.h[row * n + row];
}

/**
 * The state at rest in a state: each unit's voltage, NaN for a unit with a
 * node no source reaches, and each winding's current through its way, from
 * its pin 1 to its pin 2.
 */
export function baseHalfBoardStateRest(units: readonly IBaseHalfBoardCapacitorUnit[], windings: readonly IBaseHalfBoardStateWinding[], solution: IBaseHalfBoardDcSolution): Float64Array {
	const rest = new Float64Array(units.length + windings.length);
	units.forEach((unit, k) => {
		const a = solution.volts.get(unit.a), b = solution.volts.get(unit.b);
		rest[k] = a === undefined || b === undefined ? NaN : a - b;
	});
	windings.forEach((winding, m) => rest[units.length + m] = winding.index >= 0 ? -solution.amps[winding.index] : 0);
	return rest;
}

/**
 * The units as a state begins (D204): each keeps its voltage, but one that
 * sources hold, which takes their voltage at once. Answers the charge each
 * unit took at that moment, in coulombs, drawn at its nodes. The windings
 * are the caller's: a carried one keeps its current.
 */
export function baseHalfBoardStateEnter(units: readonly IBaseHalfBoardCapacitorUnit[], ways: IBaseHalfBoardStateWays, rest: Float64Array, now: Float64Array): Float64Array {
	const taken = new Float64Array(units.length);
	for (let k = 0; k < units.length; k++) {
		if (ways.ways[k] === CapacitorWay.Held && !Number.isNaN(rest[k])) {
			taken[k] = units[k].farads * (rest[k] - now[k]);
			now[k] = rest[k];
		}
	}
	return taken;
}

/**
 * The state after a time from what it was at a state's start: each carried
 * member toward its rest by its group's exponential, the others as they
 * are; and each member's drive then, a capacitor's current drawn at its `a`
 * and given back at its `b`, or the voltage across a winding's inductance,
 * from its pin 1 to its pin 2. A function of the time since the state's
 * start alone, so that asking it at more moments changes nothing.
 */
export function baseHalfBoardStateAfter(ways: IBaseHalfBoardStateWays, rest: Float64Array, from: Float64Array, time: number): { readonly x: Float64Array; readonly drive: Float64Array } {
	const x = from.slice();
	const drive = new Float64Array(from.length);
	for (const group of ways.groups) {
		groupAfter(group, rest, from, time, x, drive);
	}
	return { x, drive };
}

/**
 * Each member's drive after a time from a state's start as a sum of
 * exponentials of that time (D256), the same function as the drive
 * `baseHalfBoardStateAfter` gives at each time: a member alone by its time
 * constant, a group of two or more by its modes, H^-1 V e^(L t) V^-1 times
 * how far its members stood from rest (D211). Nothing where a group of two or
 * more has no modes, which goes by the exponential of its matrix instead.
 */
export function baseHalfBoardStateDriveExponentials(ways: IBaseHalfBoardStateWays, rest: Float64Array, from: Float64Array): (IBaseHalfBoardExponentials | undefined)[] | undefined {
	const drives: (IBaseHalfBoardExponentials | undefined)[] = new Array(from.length).fill(undefined);
	for (const group of ways.groups) {
		const n = group.members.length;
		if (n === 1) {
			const k = group.members[0];
			if (Number.isNaN(rest[k]) || from[k] === rest[k]) {
				continue;
			}
			const one = new BaseHalfBoardExponentialsBuilder();
			one.add((from[k] - rest[k]) / group.h[0], 0, -1 / group.tau, 0);
			drives[k] = one.build();
			continue;
		}
		const modes = modesOf(group);
		if (!modes) {
			return undefined;
		}
		// s = V^-1 times how far the members stood from rest, each mode's share.
		const sRe = new Float64Array(n), sIm = new Float64Array(n);
		for (let j = 0; j < n; j++) {
			for (let c = 0; c < n; c++) {
				const k = group.members[c];
				const away = Number.isNaN(rest[k]) ? 0 : from[k] - rest[k];
				sRe[j] += modes.iRe[j * n + c] * away;
				sIm[j] += modes.iIm[j * n + c] * away;
			}
		}
		for (let r = 0; r < n; r++) {
			const one = new BaseHalfBoardExponentialsBuilder();
			for (let j = 0; j < n; j++) {
				// (H^-1 V)_rj s_j at the mode's rate.
				let wRe = 0, wIm = 0;
				for (let c = 0; c < n; c++) {
					const h = group.inverse![r * n + c];
					wRe += h * modes.vRe[c * n + j];
					wIm += h * modes.vIm[c * n + j];
				}
				one.add(wRe * sRe[j] - wIm * sIm[j], wRe * sIm[j] + wIm * sRe[j], modes.re[j], modes.im[j]);
			}
			drives[group.members[r]] = one.build();
		}
	}
	return drives;
}

/** A group's members and their drives after a time from a state's start, written into `x` and `drive` at their places. */
function groupAfter(group: IGroup, rest: Float64Array, from: Float64Array, time: number, x: Float64Array, drive: Float64Array): void {
	const n = group.members.length;
	if (n === 1) {
		const k = group.members[0];
		if (Number.isNaN(rest[k])) {
			return;
		}
		const decay = time > 0 ? Math.exp(-time / group.tau) : 1;
		x[k] = rest[k] + (from[k] - rest[k]) * decay;
		drive[k] = (x[k] - rest[k]) / group.h[0];
		return;
	}
	const now = awayAt(group, rest, from, time);
	for (let r = 0; r < n; r++) {
		const k = group.members[r];
		x[k] = Number.isNaN(rest[k]) ? from[k] : rest[k] + now[r];
	}
	// What each drives: H^-1 times how far it is from rest.
	for (let r = 0; r < n; r++) {
		let sum = 0;
		for (let c = 0; c < n; c++) {
			sum += group.inverse![r * n + c] * now[c];
		}
		drive[group.members[r]] = sum;
	}
}

/** How far each member of a group is from rest after a time from a state's start, by its modes or by the exponential of its matrix. */
function awayAt(group: IGroup, rest: Float64Array, from: Float64Array, time: number): Float64Array {
	const n = group.members.length;
	const away = new Float64Array(n);
	for (let r = 0; r < n; r++) {
		const k = group.members[r];
		away[r] = Number.isNaN(rest[k]) ? 0 : from[k] - rest[k];
	}
	if (!(time > 0)) {
		return away;
	}
	if (n === 1) {
		away[0] *= Math.exp(-time / group.tau);
		return away;
	}
	const modes = modesOf(group);
	if (modes) {
		// By its modes (D211): V e^(L t) V^-1 times how far the members stood, the same closed form at the cost of a product.
		const cRe = new Float64Array(n), cIm = new Float64Array(n);
		for (let j = 0; j < n; j++) {
			let sRe = 0, sIm = 0;
			for (let c = 0; c < n; c++) {
				sRe += modes.iRe[j * n + c] * away[c];
				sIm += modes.iIm[j * n + c] * away[c];
			}
			const decay = Math.exp(modes.re[j] * time), turn = modes.im[j] * time;
			const eRe = turn === 0 ? decay : decay * Math.cos(turn), eIm = turn === 0 ? 0 : decay * Math.sin(turn);
			cRe[j] = sRe * eRe - sIm * eIm;
			cIm[j] = sRe * eIm + sIm * eRe;
		}
		const moved = new Float64Array(n);
		for (let r = 0; r < n; r++) {
			let sum = 0;
			for (let j = 0; j < n; j++) {
				sum += modes.vRe[r * n + j] * cRe[j] - modes.vIm[r * n + j] * cIm[j];
			}
			moved[r] = sum;
		}
		return moved;
	}
	const exponential = exponentialOf(group, time);
	const now = new Float64Array(n);
	for (let r = 0; r < n; r++) {
		let sum = 0;
		for (let c = 0; c < n; c++) {
			sum += exponential[r * n + c] * away[c];
		}
		now[r] = sum;
	}
	return now;
}

/**
 * What each carried member's state adds up to between two times from a
 * state's start, in its unit and seconds: a winding's charge, by which its
 * mean current over a span is worked out (D206). The integral of how far a
 * group is from rest is the inverse of its matrix, H D^-1, times how far it
 * moved; a member not carried stands where it was.
 */
export function baseHalfBoardStateIntegral(ways: IBaseHalfBoardStateWays, rest: Float64Array, from: Float64Array, begin: number, end: number): Float64Array {
	const span = end - begin;
	const sum = Float64Array.from(from, value => value * span);
	if (!(span > 0)) {
		return sum.fill(0);
	}
	for (const group of ways.groups) {
		const n = group.members.length;
		if (n === 1) {
			const k = group.members[0];
			if (Number.isNaN(rest[k])) {
				continue;
			}
			const away = from[k] - rest[k];
			const atBegin = away * (begin > 0 ? Math.exp(-begin / group.tau) : 1), atEnd = away * Math.exp(-end / group.tau);
			sum[k] = rest[k] * span + group.tau * (atBegin - atEnd);
			continue;
		}
		const before = awayAt(group, rest, from, begin), after = awayAt(group, rest, from, end);
		for (let r = 0; r < n; r++) {
			const k = group.members[r];
			if (Number.isNaN(rest[k])) {
				continue;
			}
			let moved = 0;
			for (let c = 0; c < n; c++) {
				moved += group.h[r * n + c] * group.inertia[c] * (after[c] - before[c]);
			}
			sum[k] = rest[k] * span + moved;
		}
	}
	return sum;
}

/**
 * The mean of each member and of each member's drive between two times from
 * a state's start (D248), as `baseHalfBoardStateAfter` gives them at one
 * time: each voltage and current of the state is its rest and its answer to
 * the drives, so it is linear in them, and its mean over the span is its
 * rest and its answer to their means. How far a group stands from rest adds
 * up over the span to H D^-1 times how far it moved, and each drive is H^-1
 * times how far its group stands from rest; a member alone has its own
 * exponential's. Over no span, the state at its start.
 */
export function baseHalfBoardStateMean(ways: IBaseHalfBoardStateWays, rest: Float64Array, from: Float64Array, begin: number, end: number): { readonly x: Float64Array; readonly drive: Float64Array } {
	const span = end - begin;
	if (!(span > 0)) {
		return baseHalfBoardStateAfter(ways, rest, from, begin);
	}
	const x = from.slice();
	const drive = new Float64Array(from.length);
	for (const group of ways.groups) {
		const n = group.members.length;
		if (n === 1) {
			const k = group.members[0];
			if (Number.isNaN(rest[k])) {
				continue;
			}
			const away = from[k] - rest[k];
			const mean = away * group.tau * ((begin > 0 ? Math.exp(-begin / group.tau) : 1) - Math.exp(-end / group.tau)) / span;
			x[k] = rest[k] + mean;
			drive[k] = mean / group.h[0];
			continue;
		}
		const before = awayAt(group, rest, from, begin), after = awayAt(group, rest, from, end);
		const mean = new Float64Array(n);
		for (let r = 0; r < n; r++) {
			let moved = 0;
			for (let c = 0; c < n; c++) {
				moved += group.h[r * n + c] * group.inertia[c] * (after[c] - before[c]);
			}
			mean[r] = moved / span;
			const k = group.members[r];
			if (!Number.isNaN(rest[k])) {
				x[k] = rest[k] + mean[r];
			}
		}
		for (let r = 0; r < n; r++) {
			let sum = 0;
			for (let c = 0; c < n; c++) {
				sum += group.inverse![r * n + c] * mean[c];
			}
			drive[group.members[r]] = sum;
		}
	}
	return { x, drive };
}

/**
 * The shortest time over which a state's members change (D240): the least
 * time constant of each group, and the period of each of its modes that
 * rings. Infinity for a state of none.
 */
export function baseHalfBoardStateShortest(ways: IBaseHalfBoardStateWays): number {
	let shortest = Infinity;
	for (const group of ways.groups) {
		shortest = Math.min(shortest, group.least);
		for (const ringing of group.ringing) {
			shortest = Math.min(shortest, ringing.period);
		}
	}
	return shortest;
}

/**
 * The integral of the square of a member's drive between two times from a
 * state's start (D206): a capacitor's current squared, in A^2 s, by which its
 * ripple is held. For a group it is (c x c) . K . (d x d), d how far the
 * group is from rest at `begin`, c the member's row of H^-1, and K the
 * integral of e^(Ms) x e^(Ms) over the span, by the exponential of the
 * matrix [[M + M, I], [0, 0]], worked out once for each span.
 */
export function baseHalfBoardStateSquare(ways: IBaseHalfBoardStateWays, rest: Float64Array, from: Float64Array, begin: number, end: number, member: number): number {
	const place = ways.groupOf[member];
	const span = end - begin;
	if (place < 0 || !(span > 0)) {
		return 0;
	}
	const group = ways.groups[place];
	const n = group.members.length;
	if (n === 1) {
		if (Number.isNaN(rest[member])) {
			return 0;
		}
		const drive = (from[member] - rest[member]) / group.h[0];
		return drive * drive * group.tau / 2 * ((begin > 0 ? Math.exp(-2 * begin / group.tau) : 1) - Math.exp(-2 * end / group.tau));
	}
	const away = awayAt(group, rest, from, begin);
	const row = group.members.indexOf(member);
	const c = group.inverse!.subarray(row * n, row * n + n);
	const k = squareOf(group, span);
	const nn = n * n;
	let sum = 0;
	for (let pq = 0; pq < nn; pq++) {
		const weight = c[Math.floor(pq / n)] * c[pq % n];
		if (weight === 0) {
			continue;
		}
		let inner = 0;
		for (let ij = 0; ij < nn; ij++) {
			inner += k[pq * nn + ij] * away[Math.floor(ij / n)] * away[ij % n];
		}
		sum += weight * inner;
	}
	return Math.max(0, sum);
}

/** The integral of e^(Ms) x e^(Ms) over a span of a group, kept for each span as its exponentials are. */
function squareOf(group: IGroup, span: number): Float64Array {
	const known = group.squares.get(span);
	if (known) {
		return known;
	}
	const n = group.members.length, nn = n * n, size = 2 * nn;
	const rate = group.rate!;
	// [[M + M, I], [0, 0]]: its exponential's upper right is the integral of the exponential of M + M, which is e^(Ms) x e^(Ms).
	const augmented = new Float64Array(size * size);
	for (let p = 0; p < n; p++) {
		for (let q = 0; q < n; q++) {
			for (let i = 0; i < n; i++) {
				for (let j = 0; j < n; j++) {
					augmented[(p * n + q) * size + i * n + j] = (q === j ? rate[p * n + i] : 0) + (p === i ? rate[q * n + j] : 0);
				}
			}
		}
	}
	for (let r = 0; r < nn; r++) {
		augmented[r * size + nn + r] = 1;
	}
	const exponential = baseHalfBoardMatrixExponential(augmented, size, span);
	const out = new Float64Array(nn * nn);
	for (let r = 0; r < nn; r++) {
		for (let c = 0; c < nn; c++) {
			out[r * nn + c] = exponential[r * size + nn + c];
		}
	}
	if (group.squares.size < EXPONENTIALS_KEPT) {
		group.squares.set(span, out);
	}
	return out;
}

/** e^(rate t) of a group, worked out once for each time it is asked at, as many as are kept. */
function exponentialOf(group: IGroup, time: number): Float64Array {
	const known = group.exponentials.get(time);
	if (known) {
		return known;
	}
	const n = group.members.length;
	const exponential = baseHalfBoardMatrixExponential(group.rate!, n, time);
	if (group.exponentials.size < EXPONENTIALS_KEPT) {
		group.exponentials.set(time, exponential);
	}
	return exponential;
}

/**
 * The exponential of a square matrix times a time, e^(A t), by scaling and
 * squaring (D204): A t is halved until its largest column sum is at most a
 * half, its series is taken to the power 16, whose next term is below 1e-20
 * of it, and the result squared as many times as it was halved. Its
 * arithmetic is in a fixed order, so the same matrix and time give the same
 * answer to the last bit.
 */
export function baseHalfBoardMatrixExponential(matrix: Float64Array, n: number, time: number): Float64Array {
	let norm = 0;
	for (let c = 0; c < n; c++) {
		let sum = 0;
		for (let r = 0; r < n; r++) {
			sum += Math.abs(matrix[r * n + c] * time);
		}
		norm = Math.max(norm, sum);
	}
	const halvings = norm > 0.5 ? Math.ceil(Math.log2(norm / 0.5)) : 0;
	const scale = time / 2 ** halvings;
	const x = matrix.map(value => value * scale);
	// The series: I + X + X^2/2 + ... + X^16/16!.
	let term = identity(n);
	const sum = identity(n);
	for (let power = 1; power <= 16; power++) {
		term = multiply(term, x, n);
		for (let index = 0; index < term.length; index++) {
			term[index] /= power;
			sum[index] += term[index];
		}
	}
	let result = sum;
	for (let squaring = 0; squaring < halvings; squaring++) {
		result = multiply(result, result, n);
	}
	return result;
}

function identity(n: number): Float64Array {
	const matrix = new Float64Array(n * n);
	for (let r = 0; r < n; r++) {
		matrix[r * n + r] = 1;
	}
	return matrix;
}

function multiply(one: Float64Array, other: Float64Array, n: number): Float64Array {
	const product = new Float64Array(n * n);
	for (let r = 0; r < n; r++) {
		for (let k = 0; k < n; k++) {
			const value = one[r * n + k];
			if (value === 0) {
				continue;
			}
			for (let c = 0; c < n; c++) {
				product[r * n + c] += value * other[k * n + c];
			}
		}
	}
	return product;
}

/** The inverse of a square matrix by elimination with the largest pivot of each column, or nothing where it has none. */
function inverseOf(matrix: Float64Array, n: number): Float64Array | undefined {
	const a = matrix.slice();
	const result = identity(n);
	let scale = 0;
	for (let index = 0; index < a.length; index++) {
		scale = Math.max(scale, Math.abs(a[index]));
	}
	for (let pivot = 0; pivot < n; pivot++) {
		let best = pivot;
		for (let r = pivot + 1; r < n; r++) {
			if (Math.abs(a[r * n + pivot]) > Math.abs(a[best * n + pivot])) {
				best = r;
			}
		}
		if (!(Math.abs(a[best * n + pivot]) > scale * 1e-12)) {
			return undefined;
		}
		if (best !== pivot) {
			for (let c = 0; c < n; c++) {
				[a[pivot * n + c], a[best * n + c]] = [a[best * n + c], a[pivot * n + c]];
				[result[pivot * n + c], result[best * n + c]] = [result[best * n + c], result[pivot * n + c]];
			}
		}
		const value = a[pivot * n + pivot];
		for (let c = 0; c < n; c++) {
			a[pivot * n + c] /= value;
			result[pivot * n + c] /= value;
		}
		for (let r = 0; r < n; r++) {
			const factor = a[r * n + pivot];
			if (r === pivot || factor === 0) {
				continue;
			}
			for (let c = 0; c < n; c++) {
				a[r * n + c] -= factor * a[pivot * n + c];
				result[r * n + c] -= factor * result[pivot * n + c];
			}
		}
	}
	return result;
}

/** The steps that the eigenvalues of a matrix may take in all, for each of its rows (D206): about twice the most that any took of a million and a half matrices made to be hard. */
const EIGENVALUE_STEPS = 30;
/** Each time this many steps have taken nothing off the end, the next goes by other shifts, which leads a matrix out of a round (D206). */
const EIGENVALUE_STEPS_ASIDE = 8;

/**
 * The eigenvalues of a real square matrix (D206), the two of a conjugate pair
 * one after the other. The matrix is evened and put in the order of its
 * sizes, so that the slow modes of a stiff circuit keep their digits, and
 * brought to Hessenberg form, with nothing more than one row below its
 * diagonal. Then the QR transformation of J. G. F. Francis (The Computer
 * Journal 4, 1961 and 1962) goes over it, two shifts at a time, until a row
 * or two at its end stand apart from the rest, and so on to its first. The
 * arithmetic is in a fixed order. Nothing where an entry is not a finite
 * number, or where it does not come to an end.
 */
export function baseHalfBoardEigenvalues(matrix: Float64Array, n: number): { readonly re: Float64Array; readonly im: Float64Array } | undefined {
	if (!matrix.every(value => Number.isFinite(value))) {
		return undefined;
	}
	const a = largestFirst(evened(matrix, n), n);
	toHessenberg(a, n);
	let size = 0;
	for (let index = 0; index < a.length; index++) {
		size += Math.abs(a[index]);
	}
	const re = new Float64Array(n), im = new Float64Array(n);
	// The rows from `end` on are done. The block that ends there starts below the last entry under the diagonal that is as good as 0.
	let end = n, steps = 0, since = 0;
	while (end > 0) {
		let start = end - 1;
		while (start > 0 && !standsApart(a, n, start, size)) {
			start--;
		}
		if (start > 0) {
			a[start * n + start - 1] = 0;
		}
		if (end - start > 2) {
			if (steps === EIGENVALUE_STEPS * n) {
				return undefined;
			}
			steps++;
			since++;
			francisStep(a, n, start, end, since % EIGENVALUE_STEPS_ASIDE === 0);
			continue;
		}
		if (end - start === 2) {
			// Each root by what it is off its own entry of the diagonal: the small one of a stiff pair is not the difference of two large ones.
			const last = start + 1;
			const one = a[start * n + start], other = a[last * n + last];
			const coupling = a[start * n + last] * a[last * n + start];
			const half = (one - other) / 2, square = half * half + coupling;
			if (square < 0) {
				re[start] = re[last] = other + half;
				im[start] = Math.sqrt(-square);
				im[last] = -im[start];
			} else {
				const root = Math.sqrt(square), far = half < 0 ? half - root : half + root;
				const off = far === 0 ? 0 : coupling / far;
				re[start] = one + off;
				re[last] = other - off;
			}
		} else {
			re[start] = a[start * n + start];
		}
		end = start;
		since = 0;
	}
	return { re, im };
}

/**
 * A matrix of the same eigenvalues with its rows and columns evened: a row
 * divided and its column multiplied by a power of two, which loses no digit,
 * until neither's sum beside the diagonal is more than four times the
 * other's. Each time that sum loses a fifth or more, so it comes to an end.
 */
function evened(matrix: Float64Array, n: number): Float64Array {
	const a = matrix.slice();
	for (let changed = true; changed;) {
		changed = false;
		for (let i = 0; i < n; i++) {
			let row = 0, column = 0;
			for (let k = 0; k < n; k++) {
				if (k !== i) {
					row += Math.abs(a[i * n + k]);
					column += Math.abs(a[k * n + i]);
				}
			}
			if (row === 0 || column === 0) {
				continue;
			}
			let by = 1;
			while (row / by > 4 * column * by) {
				by *= 2;
			}
			while (column * by > 4 * row / by) {
				by /= 2;
			}
			if (by !== 1) {
				changed = true;
				for (let k = 0; k < n; k++) {
					a[i * n + k] /= by;
					a[k * n + i] *= by;
				}
			}
		}
	}
	return a;
}

/** The matrix with its rows, and its columns with them, in the order of their sizes, the largest first. */
function largestFirst(a: Float64Array, n: number): Float64Array {
	const sizes = new Float64Array(n);
	for (let r = 0; r < n; r++) {
		for (let c = 0; c < n; c++) {
			const size = Math.abs(a[r * n + c]);
			sizes[r] += size;
			sizes[c] += size;
		}
	}
	const order = Array.from(sizes.keys()).sort((one, other) => sizes[other] - sizes[one] || one - other);
	const result = new Float64Array(n * n);
	for (let r = 0; r < n; r++) {
		for (let c = 0; c < n; c++) {
			result[r * n + c] = a[order[r] * n + order[c]];
		}
	}
	return result;
}

/**
 * A matrix brought to Hessenberg form in its place, its eigenvalues kept: in
 * each column the largest entry below the diagonal comes next under it, its
 * row and column with it; each row below loses its share of that row, and
 * that column gains the same shares of theirs.
 */
function toHessenberg(a: Float64Array, n: number): void {
	const shares = new Float64Array(n);
	for (let k = 0; k + 2 < n; k++) {
		const next = k + 1;
		let largest = next;
		for (let r = next + 1; r < n; r++) {
			if (Math.abs(a[r * n + k]) > Math.abs(a[largest * n + k])) {
				largest = r;
			}
		}
		const pivot = a[largest * n + k];
		if (pivot === 0) {
			continue;
		}
		if (largest !== next) {
			for (let c = 0; c < n; c++) {
				[a[next * n + c], a[largest * n + c]] = [a[largest * n + c], a[next * n + c]];
			}
			for (let r = 0; r < n; r++) {
				[a[r * n + next], a[r * n + largest]] = [a[r * n + largest], a[r * n + next]];
			}
		}
		for (let r = next + 1; r < n; r++) {
			shares[r] = a[r * n + k] / pivot;
			a[r * n + k] = 0;
			for (let c = next; c < n; c++) {
				a[r * n + c] -= shares[r] * a[next * n + c];
			}
		}
		for (let r = 0; r < n; r++) {
			for (let c = next + 1; c < n; c++) {
				a[r * n + next] += shares[c] * a[r * n + c];
			}
		}
	}
}

/** Whether the entry that joins row `k` to the one before it is less than the rounding of the two entries of the diagonal beside it, or of the whole where those are 0. */
function standsApart(a: Float64Array, n: number, k: number, size: number): boolean {
	const beside = Math.abs(a[(k - 1) * n + k - 1]) + Math.abs(a[k * n + k]);
	return Math.abs(a[k * n + k - 1]) <= Number.EPSILON / 2 * (beside === 0 ? size : beside);
}

/**
 * One step of Francis's over the rows from `start` up to `end`: the first
 * column of (A - x)(A - y), where x and y are the eigenvalues of the last two
 * rows, or a pair aside of the last entry, is taken to its first entry by a
 * reflection I - f v v^T of three rows and columns, and each entry that the
 * reflection before put below the Hessenberg form by the next.
 */
function francisStep(a: Float64Array, n: number, start: number, end: number, aside: boolean): void {
	const last = end - 1, before = end - 2;
	let one = a[before * n + before], other = a[last * n + last];
	let coupling = a[before * n + last] * a[last * n + before];
	if (aside) {
		const far = Math.abs(a[last * n + before]) + Math.abs(a[before * n + before - 1]);
		one = other = other + far / 2;
		coupling = -far * far;
	}
	// The column's three entries, each by the first entry below the diagonal.
	const first = a[start * n + start], second = a[(start + 1) * n + start + 1];
	const v = new Float64Array(3);
	v[0] = ((first - one) * (first - other) - coupling) / a[(start + 1) * n + start] + a[start * n + start + 1];
	v[1] = first - one + (second - other);
	v[2] = a[(start + 2) * n + start + 1];
	for (let k = start; k < last; k++) {
		const count = Math.min(3, end - k);
		let largest = 0;
		for (let i = 0; i < count; i++) {
			if (k > start) {
				v[i] = a[(k + i) * n + k - 1];
			}
			largest = Math.max(largest, Math.abs(v[i]));
		}
		if (largest === 0) {
			continue;
		}
		let squares = 0;
		for (let i = 0; i < count; i++) {
			v[i] /= largest;
			squares += v[i] * v[i];
		}
		const to = v[0] < 0 ? Math.sqrt(squares) : -Math.sqrt(squares);
		v[0] -= to;
		const f = -1 / (to * v[0]);
		if (k > start) {
			a[k * n + k - 1] = to * largest;
			for (let i = 1; i < count; i++) {
				a[(k + i) * n + k - 1] = 0;
			}
		}
		for (let c = k; c < end; c++) {
			let sum = 0;
			for (let i = 0; i < count; i++) {
				sum += v[i] * a[(k + i) * n + c];
			}
			for (let i = 0; i < count; i++) {
				a[(k + i) * n + c] -= f * sum * v[i];
			}
		}
		for (let r = start; r < Math.min(k + 4, end); r++) {
			let sum = 0;
			for (let i = 0; i < count; i++) {
				sum += v[i] * a[r * n + k + i];
			}
			for (let i = 0; i < count; i++) {
				a[r * n + k + i] -= f * sum * v[i];
			}
		}
	}
}

/**
 * The weights on each member's drive whose sum is how far one member stands
 * from its rest (D211): its row of H within its group, so that a member's own
 * value is sought as a crossing, as a lead's current at half its peak.
 * Nothing for a member that is carried in no group.
 */
export function baseHalfBoardStateMemberWeights(ways: IBaseHalfBoardStateWays, member: number): Float64Array | undefined {
	const place = ways.groupOf[member];
	if (place < 0) {
		return undefined;
	}
	const group = ways.groups[place];
	const n = group.members.length;
	const row = group.members.indexOf(member);
	const weights = new Float64Array(ways.groupOf.length);
	for (let c = 0; c < n; c++) {
		weights[group.members[c]] = group.h[row * n + c];
	}
	return weights;
}

/**
 * A bound of how far a sum of a state's members' drives, `weights` for each,
 * can stand from its rest at any time from a moment on, where the members
 * stand at `now` (D211): for a member alone, how far it stands now, since it
 * only goes toward rest; for a group whose energy above its rest never grows,
 * the size of the sum's weights by the members' farads and henries times the
 * square root of twice that energy, by the inequality of Cauchy and Schwarz;
 * and for a group with modes, none of which grows, the sum of the size of
 * each mode's part of the sum, which is as tight as the sum can move: the
 * smaller of the two. Infinity for a group with neither, as one of a
 * regulator that holds its output from its input where its modes cannot be
 * worked out. A search for a crossing is spared where the sum's rest lies
 * farther from the level than the bound.
 */
export function baseHalfBoardStateBound(ways: IBaseHalfBoardStateWays, rest: Float64Array, now: Float64Array, weights: Float64Array): number {
	let bound = 0;
	for (const group of ways.groups) {
		const n = group.members.length;
		let weighed = false;
		for (const k of group.members) {
			if (weights[k] !== 0) {
				weighed = true;
				break;
			}
		}
		if (!weighed) {
			continue;
		}
		if (n === 1) {
			const k = group.members[0];
			if (!Number.isNaN(rest[k])) {
				bound += Math.abs(weights[k] * (now[k] - rest[k]) / group.h[0]);
			}
			continue;
		}
		const modal = modalBound(group, weights, rest, now, 0);
		if (!passiveOf(group)) {
			if (modal === Infinity) {
				return Infinity;
			}
			bound += modal;
			continue;
		}
		// The weight of each member's distance from rest, the weights times H^-1, by its farads or henries; and the energy.
		let size = 0, energy = 0;
		for (let c = 0; c < n; c++) {
			let u = 0;
			for (let r = 0; r < n; r++) {
				u += weights[group.members[r]] * group.inverse![r * n + c];
			}
			size += u * u / group.inertia[c];
			const k = group.members[c];
			const away = Number.isNaN(rest[k]) ? 0 : now[k] - rest[k];
			energy += group.inertia[c] * away * away;
		}
		bound += Math.min(Math.sqrt(size * energy), modal);
	}
	return bound;
}

/**
 * The coefficients of a sum of a group's drives, `weights` for each member,
 * on its modes, from where its members stand at `at` (D211): the sum less
 * its rest is then the real part of the sum of coef_j e^(l_j t), t from
 * there. Into `re` and `im`, one for each mode; false where the group has no
 * modes.
 */
function modalCoefficients(group: IGroup, weights: Float64Array, rest: Float64Array, at: Float64Array, re: Float64Array, im: Float64Array): boolean {
	const n = group.members.length;
	if (n === 1) {
		const k = group.members[0];
		re[0] = Number.isNaN(rest[k]) ? 0 : weights[k] * (at[k] - rest[k]) / group.h[0];
		im[0] = 0;
		return true;
	}
	const modes = modesOf(group);
	if (!modes) {
		return false;
	}
	const inverse = group.inverse!;
	// The sum's weight on each member's distance from rest, the weights times H^-1.
	const by = new Float64Array(n);
	for (let c = 0; c < n; c++) {
		for (let r = 0; r < n; r++) {
			by[c] += weights[group.members[r]] * inverse[r * n + c];
		}
	}
	for (let j = 0; j < n; j++) {
		// The sum's weight on mode j, by V's column j; and how far the members stand on it, by V^-1's row j.
		let gRe = 0, gIm = 0, cRe = 0, cIm = 0;
		for (let c = 0; c < n; c++) {
			gRe += by[c] * modes.vRe[c * n + j];
			gIm += by[c] * modes.vIm[c * n + j];
			const k = group.members[c];
			const away = Number.isNaN(rest[k]) ? 0 : at[k] - rest[k];
			cRe += modes.iRe[j * n + c] * away;
			cIm += modes.iIm[j * n + c] * away;
		}
		re[j] = gRe * cRe - gIm * cIm;
		im[j] = gRe * cIm + gIm * cRe;
	}
	return true;
}

/** The rate of each mode of a group: its eigenvalues' real parts, or a member alone's -1 / tau. Nothing where it has no modes. */
function modeRates(group: IGroup): Float64Array | undefined {
	return group.members.length === 1 ? Float64Array.of(-1 / group.tau) : modesOf(group)?.re;
}

/**
 * How far a sum of a group's drives can stand from its rest at any time from
 * `after` on, after a moment where its members stand at `at`, by its modes
 * (D211). Infinity where it has no modes, or one of them grows.
 */
function modalBound(group: IGroup, weights: Float64Array, rest: Float64Array, at: Float64Array, after: number): number {
	const n = group.members.length;
	const rates = modeRates(group);
	const re = new Float64Array(n), im = new Float64Array(n);
	if (!rates || !modalCoefficients(group, weights, rest, at, re, im)) {
		return Infinity;
	}
	return boundOf(re, im, rates, after);
}

/**
 * The sum of the sizes of the modes' coefficients, each by its decay after a
 * time, which every later time's is below where no mode grows: a thousandth
 * more, far above what the modes lose to rounding. Infinity where one grows.
 */
function boundOf(re: Float64Array, im: Float64Array, rates: Float64Array, after: number): number {
	let sum = 0;
	for (let j = 0; j < re.length; j++) {
		if (rates[j] > 0) {
			return Infinity;
		}
		sum += Math.hypot(re[j], im[j]) * (after > 0 ? Math.exp(rates[j] * after) : 1);
	}
	return sum * (1 + 1e-3) + 1e-15;
}

/** A group's modes, worked out once (D211); nothing for a member alone, or where they do not give its matrix back. */
function modesOf(group: IGroup): IModes | undefined {
	if (group.modes === undefined) {
		group.modes = group.members.length > 1 ? decomposed(group.rate!, group.members.length) ?? null : null;
	}
	return group.modes ?? undefined;
}

/**
 * The eigenvalues and eigenvectors of a real square matrix, and the inverse
 * of the eigenvectors (D211): each eigenvector is the vector that A - l I
 * takes to 0, by elimination with the largest entry left as each pivot, and
 * V^-1 by elimination too. Nothing where A V is not V L within 1e-11 of
 * the size of A, V^-1 V not I within 1e-9, or the condition of V is above
 * MODES_CONDITION, as where a mode repeats and its vectors are nearly one.
 */
function decomposed(a: Float64Array, n: number): IModes | undefined {
	const values = baseHalfBoardEigenvalues(a, n);
	if (!values) {
		return undefined;
	}
	let scale = 0;
	for (let index = 0; index < a.length; index++) {
		scale = Math.max(scale, Math.abs(a[index]));
	}
	if (!(scale > 0)) {
		return undefined;
	}
	const vRe = new Float64Array(n * n), vIm = new Float64Array(n * n);
	for (let j = 0; j < n; j++) {
		if (!eigenvector(a, n, values.re[j], values.im[j], vRe, vIm, j)) {
			return undefined;
		}
	}
	const inverse = complexInverse(vRe, vIm, n);
	if (!inverse) {
		return undefined;
	}
	// The condition of V by the largest sums of the sizes of a row's entries, V's and V^-1's.
	let sizeOf = 0, sizeOfInverse = 0;
	for (let r = 0; r < n; r++) {
		let row = 0, inverseRow = 0;
		for (let c = 0; c < n; c++) {
			row += Math.hypot(vRe[r * n + c], vIm[r * n + c]);
			inverseRow += Math.hypot(inverse.re[r * n + c], inverse.im[r * n + c]);
		}
		sizeOf = Math.max(sizeOf, row);
		sizeOfInverse = Math.max(sizeOfInverse, inverseRow);
	}
	if (!(sizeOf * sizeOfInverse <= MODES_CONDITION)) {
		return undefined;
	}
	// A V = V L, each column by its own eigenvalue, against the size of A; and V^-1 V = I.
	for (let j = 0; j < n; j++) {
		const size = scale * n + Math.hypot(values.re[j], values.im[j]);
		for (let r = 0; r < n; r++) {
			let sRe = -(values.re[j] * vRe[r * n + j] - values.im[j] * vIm[r * n + j]);
			let sIm = -(values.re[j] * vIm[r * n + j] + values.im[j] * vRe[r * n + j]);
			for (let c = 0; c < n; c++) {
				sRe += a[r * n + c] * vRe[c * n + j];
				sIm += a[r * n + c] * vIm[c * n + j];
			}
			if (!(Math.hypot(sRe, sIm) <= 1e-11 * size)) {
				return undefined;
			}
		}
	}
	for (let r = 0; r < n; r++) {
		for (let c = 0; c < n; c++) {
			let sRe = r === c ? -1 : 0, sIm = 0;
			for (let k = 0; k < n; k++) {
				sRe += inverse.re[r * n + k] * vRe[k * n + c] - inverse.im[r * n + k] * vIm[k * n + c];
				sIm += inverse.re[r * n + k] * vIm[k * n + c] + inverse.im[r * n + k] * vRe[k * n + c];
			}
			if (!(Math.hypot(sRe, sIm) <= 1e-9)) {
				return undefined;
			}
		}
	}
	return { re: values.re, im: values.im, vRe, vIm, iRe: inverse.re, iIm: inverse.im };
}

/**
 * The vector that A - l I takes to 0, written as column `column` of V with
 * its largest entry of size 1 (D211): by elimination with the largest entry
 * left as each pivot, of the rows and the columns, then the last unknown 1
 * and the others back from it. False where more than one unknown is free.
 */
function eigenvector(a: Float64Array, n: number, lRe: number, lIm: number, vRe: Float64Array, vIm: Float64Array, column: number): boolean {
	const mRe = new Float64Array(n * n), mIm = new Float64Array(n * n);
	for (let r = 0; r < n; r++) {
		for (let c = 0; c < n; c++) {
			mRe[r * n + c] = a[r * n + c] - (r === c ? lRe : 0);
			mIm[r * n + c] = r === c ? -lIm : 0;
		}
	}
	const columns = Int32Array.from({ length: n }, (_, index) => index);
	const swap = (array: Float64Array, one: number, other: number) => {
		const value = array[one];
		array[one] = array[other];
		array[other] = value;
	};
	for (let k = 0; k < n - 1; k++) {
		let best = 0, row = k, col = k;
		for (let r = k; r < n; r++) {
			for (let c = k; c < n; c++) {
				const size = mRe[r * n + c] * mRe[r * n + c] + mIm[r * n + c] * mIm[r * n + c];
				if (size > best) {
					best = size;
					row = r;
					col = c;
				}
			}
		}
		if (!(best > 0)) {
			return false;
		}
		for (let c = 0; c < n; c++) {
			swap(mRe, k * n + c, row * n + c);
			swap(mIm, k * n + c, row * n + c);
		}
		for (let r = 0; r < n; r++) {
			swap(mRe, r * n + k, r * n + col);
			swap(mIm, r * n + k, r * n + col);
		}
		const place = columns[k];
		columns[k] = columns[col];
		columns[col] = place;
		const pRe = mRe[k * n + k], pIm = mIm[k * n + k], pSize = pRe * pRe + pIm * pIm;
		for (let r = k + 1; r < n; r++) {
			const eRe = mRe[r * n + k], eIm = mIm[r * n + k];
			if (eRe === 0 && eIm === 0) {
				continue;
			}
			const fRe = (eRe * pRe + eIm * pIm) / pSize, fIm = (eIm * pRe - eRe * pIm) / pSize;
			for (let c = k; c < n; c++) {
				const uRe = mRe[k * n + c], uIm = mIm[k * n + c];
				mRe[r * n + c] -= fRe * uRe - fIm * uIm;
				mIm[r * n + c] -= fRe * uIm + fIm * uRe;
			}
		}
	}
	const xRe = new Float64Array(n), xIm = new Float64Array(n);
	xRe[n - 1] = 1;
	for (let k = n - 2; k >= 0; k--) {
		let sRe = 0, sIm = 0;
		for (let c = k + 1; c < n; c++) {
			sRe += mRe[k * n + c] * xRe[c] - mIm[k * n + c] * xIm[c];
			sIm += mRe[k * n + c] * xIm[c] + mIm[k * n + c] * xRe[c];
		}
		const pRe = mRe[k * n + k], pIm = mIm[k * n + k], pSize = pRe * pRe + pIm * pIm;
		if (!(pSize > 0)) {
			return false;
		}
		xRe[k] = -(sRe * pRe + sIm * pIm) / pSize;
		xIm[k] = -(sIm * pRe - sRe * pIm) / pSize;
	}
	let largest = 0;
	for (let k = 0; k < n; k++) {
		largest = Math.max(largest, Math.hypot(xRe[k], xIm[k]));
	}
	for (let k = 0; k < n; k++) {
		vRe[columns[k] * n + column] = xRe[k] / largest;
		vIm[columns[k] * n + column] = xIm[k] / largest;
	}
	return true;
}

/** The inverse of a complex square matrix by elimination with the largest pivot of each column, or nothing where it has none. */
function complexInverse(aRe: Float64Array, aIm: Float64Array, n: number): { readonly re: Float64Array; readonly im: Float64Array } | undefined {
	const mRe = aRe.slice(), mIm = aIm.slice();
	const re = identity(n), im = new Float64Array(n * n);
	for (let pivot = 0; pivot < n; pivot++) {
		let best = pivot, size = 0;
		for (let r = pivot; r < n; r++) {
			const each = mRe[r * n + pivot] * mRe[r * n + pivot] + mIm[r * n + pivot] * mIm[r * n + pivot];
			if (each > size) {
				size = each;
				best = r;
			}
		}
		if (!(size > 1e-24)) {
			return undefined;
		}
		if (best !== pivot) {
			for (const array of [mRe, mIm, re, im]) {
				for (let c = 0; c < n; c++) {
					const value = array[pivot * n + c];
					array[pivot * n + c] = array[best * n + c];
					array[best * n + c] = value;
				}
			}
		}
		const pRe = mRe[pivot * n + pivot], pIm = mIm[pivot * n + pivot], pSize = pRe * pRe + pIm * pIm;
		for (const [one, other] of [[mRe, mIm], [re, im]]) {
			for (let c = 0; c < n; c++) {
				const vRe = one[pivot * n + c], vIm = other[pivot * n + c];
				one[pivot * n + c] = (vRe * pRe + vIm * pIm) / pSize;
				other[pivot * n + c] = (vIm * pRe - vRe * pIm) / pSize;
			}
		}
		for (let r = 0; r < n; r++) {
			const fRe = mRe[r * n + pivot], fIm = mIm[r * n + pivot];
			if (r === pivot || (fRe === 0 && fIm === 0)) {
				continue;
			}
			for (const [one, other] of [[mRe, mIm], [re, im]]) {
				for (let c = 0; c < n; c++) {
					const uRe = one[pivot * n + c], uIm = other[pivot * n + c];
					one[r * n + c] -= fRe * uRe - fIm * uIm;
					other[r * n + c] -= fRe * uIm + fIm * uRe;
				}
			}
		}
	}
	return { re, im };
}

/** Whether a group's energy above its rest never grows: the symmetric part of H^-1 is not positive, by a factorisation of Cholesky. */
function passiveOf(group: IGroup): boolean {
	if (group.passive !== undefined) {
		return group.passive;
	}
	const n = group.members.length, inverse = group.inverse!;
	// -(H^-1 + H^-T), with a little on its diagonal for rounding, is to be positive semidefinite.
	const a = new Float64Array(n * n);
	let largest = 0;
	for (let r = 0; r < n; r++) {
		for (let c = 0; c < n; c++) {
			a[r * n + c] = -(inverse[r * n + c] + inverse[c * n + r]);
			largest = Math.max(largest, Math.abs(a[r * n + c]));
		}
	}
	for (let r = 0; r < n; r++) {
		a[r * n + r] += largest * 1e-9;
	}
	let passive = true;
	for (let j = 0; j < n && passive; j++) {
		let diagonal = a[j * n + j];
		for (let k = 0; k < j; k++) {
			diagonal -= a[j * n + k] * a[j * n + k];
		}
		if (!(diagonal > 0)) {
			passive = false;
			break;
		}
		const root = Math.sqrt(diagonal);
		a[j * n + j] = root;
		for (let i = j + 1; i < n; i++) {
			let sum = a[i * n + j];
			for (let k = 0; k < j; k++) {
				sum -= a[i * n + k] * a[j * n + k];
			}
			a[i * n + j] = sum / root;
		}
	}
	group.passive = passive;
	return passive;
}

/**
 * The first time after `begin`, up to `end`, both from a state's start, at
 * which a sum of the state's node voltages, `rest` at rest and `weights` for
 * each member's drive, reaches `level` from the side it is on at `begin`
 * (D204, D206): for a reading of a pin, a reset, or a chip's supply that the
 * capacitors and windings carry past what changes it. Nothing where it does
 * not reach it. One member alone reaches it on its exponential, worked out
 * exactly; otherwise it is sought at times spaced by each moving group's
 * time constants and its ringing, and found between two of them by halving,
 * to a billionth of a second.
 */
export function baseHalfBoardStateCrossing(ways: IBaseHalfBoardStateWays, restX: Float64Array, from: Float64Array, rest: number, weights: Float64Array, level: number, begin: number, end: number): number | undefined {
	// The groups that move it: the others add nothing to it, a weight of 0 or a member at rest.
	const moving = ways.groups.filter(group => {
		for (const k of group.members) {
			if (weights[k] !== 0 && !Number.isNaN(restX[k]) && from[k] !== restX[k]) {
				return true;
			}
		}
		return false;
	});
	if (moving.length === 0) {
		return undefined;
	}
	// Their members in the order of their places, as the sum over all of them takes them.
	const members = moving.flatMap(group => [...group.members]).sort((a, b) => a - b);
	const x = from.slice(), drive = new Float64Array(from.length);
	const value = (time: number) => {
		for (const group of moving) {
			groupAfter(group, restX, from, time, x, drive);
		}
		let sum = rest;
		for (const k of members) {
			sum += weights[k] * drive[k];
		}
		return sum;
	};
	const side = Math.sign(value(begin) - level);
	if (side === 0 || !(end > begin)) {
		return undefined;
	}
	if (moving.length === 1 && moving[0].members.length === 1) {
		// One member alone: rest + (value(0) - rest) e^(-t/tau) = level, which it reaches once at most.
		const ratio = (level - rest) / (value(0) - rest);
		if (!(ratio > 0 && ratio < 1)) {
			return undefined;
		}
		const time = -moving[0].tau * Math.log(ratio);
		return time > begin && time <= end ? time : undefined;
	}
	if (moving.length === 1 && moving[0].pair) {
		return pairCrossing(moving[0], moving[0].pair, restX, from, rest, weights, level, side, begin, end, value);
	}
	// Where the moving groups have modes, how far the sum can stand from its rest from a time on: a search whose level lies between
	// where the sum is and its rest goes on, and one whose rest lies on its side, farther from the level than that, ends there (D211).
	const bound = modalBoundOf(moving, restX, from, weights);
	const restAway = (rest - level) * side;
	const spared = (time: number) => bound !== undefined && restAway > bound(time);
	if (spared(begin)) {
		return undefined;
	}
	let least = Infinity, most = 0, period = Infinity, rings = 0;
	for (const group of moving) {
		least = Math.min(least, group.least);
		most = Math.max(most, group.most);
		for (const mode of group.ringing) {
			period = Math.min(period, mode.period);
			rings = Math.max(rings, mode.decay > 0 ? 40 / mode.decay : Infinity);
		}
	}
	/** Halving between a time on its side and one past the level, to a billionth of a second. */
	const halve = (low: number, high: number) => {
		while (high - low > 1e-9 && high - low > high * 1e-12) {
			const middle = (low + high) / 2;
			if (Math.sign(value(middle) - level) === side) {
				low = middle;
			} else {
				high = middle;
			}
		}
		return high;
	};
	if (rings === 0) {
		// Spread over the moving groups' time constants, from a sixteenth of the least to forty times the most, up to the end (D204):
		// each from where the groups are at its start by the exponential of its step, which every search of the group takes again.
		const last = Math.min(end, begin + 40 * most);
		const atBegin = moving.map(group => awayAt(group, restX, from, begin));
		const stepped = (step: number) => {
			moving.forEach((group, place) => {
				const n = group.members.length, away = atBegin[place];
				if (n === 1) {
					drive[group.members[0]] = away[0] * Math.exp(-step / group.tau) / group.h[0];
					return;
				}
				const exponential = stepExponential(group, step);
				for (let r = 0; r < n; r++) {
					let sum = 0;
					for (let c = 0; c < n; c++) {
						let moved = 0;
						for (let k = 0; k < n; k++) {
							moved += exponential[c * n + k] * away[k];
						}
						sum += group.inverse![r * n + c] * moved;
					}
					drive[group.members[r]] = sum;
				}
			});
			let sum = rest;
			for (const k of members) {
				sum += weights[k] * drive[k];
			}
			return sum;
		};
		let before = begin;
		for (let step = least / 16; ; step *= 1.5) {
			const time = Math.min(last, begin + step);
			if (Math.sign((time === begin + step ? stepped(step) : value(time)) - level) !== side) {
				return halve(before, time);
			}
			if (time >= last || spared(time)) {
				return undefined;
			}
			before = time;
		}
	}
	// A mode rings (D206): while it has not decayed by forty of its time constants, for 256 of its periods at most, at a sixteenth
	// of its period at most, by the exponential of that step taken again and again; then wider by half each time, up to forty of
	// the slowest time constants.
	const finest = period / 16;
	const ringsTo = begin + Math.min(rings, RINGING_STEPS * finest);
	const last = Math.min(end, Math.max(ringsTo, begin + 40 * most));
	const sampler = ringingSampler(moving, restX, from, rest, weights);
	let before = begin, step = Math.min(least / 16, finest), sampled = false;
	for (; ;) {
		const ringing = before < ringsTo;
		const width = ringing ? Math.min(step, finest) : step;
		const time = Math.min(last, before + width);
		let now: number;
		if (ringing && width === finest && time === before + finest) {
			if (!sampled) {
				sampler.reset(before);
				sampled = true;
			}
			now = sampler.next(finest);
		} else {
			now = value(time);
			sampled = false;
		}
		if (Math.sign(now - level) !== side) {
			return halve(before, time);
		}
		if (time >= last || spared(time)) {
			return undefined;
		}
		before = time;
		step *= 1.5;
	}
}

/**
 * How far a sum of the drives of groups that have modes can stand from its
 * rest at a time from a state's start, and at every later time (D211): from
 * each mode's part of the sum where the state started. Nothing where one of
 * the groups has no modes.
 */
function modalBoundOf(groups: readonly IGroup[], restX: Float64Array, from: Float64Array, weights: Float64Array): ((time: number) => number) | undefined {
	const re: number[] = [], im: number[] = [], rates: number[] = [];
	for (const group of groups) {
		const n = group.members.length;
		const groupRates = modeRates(group);
		const groupRe = new Float64Array(n), groupIm = new Float64Array(n);
		if (!groupRates || !modalCoefficients(group, weights, restX, from, groupRe, groupIm)) {
			return undefined;
		}
		re.push(...groupRe);
		im.push(...groupIm);
		rates.push(...groupRates);
	}
	const sizesRe = Float64Array.from(re), sizesIm = Float64Array.from(im), each = Float64Array.from(rates);
	return time => boundOf(sizesRe, sizesIm, each, time);
}

/**
 * A crossing of a sum that one group of two members with two real modes
 * moves (D206): from `begin` it is rest + A e^(l1 t) + B e^(l2 t), by
 * Sylvester's formula for the exponential of a matrix of two rows, which
 * turns once at most, where its slope is 0; so it reaches the level, if it
 * does, on one of the two stretches its turn parts, where it is sought by
 * halving to a billionth of a second, as `value` gives it.
 */
function pairCrossing(group: IGroup, pair: NonNullable<IGroup['pair']>, restX: Float64Array, from: Float64Array, rest: number, weights: Float64Array, level: number, side: number, begin: number, end: number, value: (time: number) => number): number | undefined {
	const away = awayAt(group, restX, from, begin);
	const rate = group.rate!, inverse = group.inverse!;
	// The weight of each member's distance from rest: the weights of its drives times H^-1.
	const [m0, m1] = group.members;
	const u0 = weights[m0] * inverse[0] + weights[m1] * inverse[2], u1 = weights[m0] * inverse[1] + weights[m1] * inverse[3];
	const { one, other } = pair;
	// u (M - l I) d for each mode.
	const minus = (l: number) => u0 * ((rate[0] - l) * away[0] + rate[1] * away[1]) + u1 * (rate[2] * away[0] + (rate[3] - l) * away[1]);
	const a = minus(other) / (one - other), b = -minus(one) / (one - other);
	const at = (t: number) => rest + a * Math.exp(one * t) + b * Math.exp(other * t) - level;
	const span = end - begin;
	// Where its slope is 0: a l1 e^(l1 t) + b l2 e^(l2 t) = 0.
	const ratio = -(b * other) / (a * one);
	const turn = ratio > 0 ? Math.log(ratio) / (one - other) : -1;
	const ends = turn > 0 && turn < span ? [turn, span] : [span];
	let low = 0;
	for (const high of ends) {
		if (Math.sign(at(high)) !== side) {
			// On this stretch it is monotone: halve between its two ends, by the state's own values.
			let l = begin + low, h = begin + high;
			while (h - l > 1e-9 && h - l > h * 1e-12) {
				const middle = (l + h) / 2;
				if (Math.sign(value(middle) - level) === side) {
					l = middle;
				} else {
					h = middle;
				}
			}
			return h > begin ? h : undefined;
		}
		low = high;
	}
	return undefined;
}

/** The exponential of a step a crossing is sought by, which every search of the group takes again: kept, up to STEPS_KEPT of them (D206, D211). */
function stepExponential(group: IGroup, step: number): Float64Array {
	let exponential = group.steps.get(step);
	if (!exponential) {
		exponential = baseHalfBoardMatrixExponential(group.rate!, group.members.length, step);
		if (group.steps.size < STEPS_KEPT) {
			group.steps.set(step, exponential);
		}
	}
	return exponential;
}

/**
 * A sum of a state's node voltages sampled at equal steps from a time, by
 * the exponential of the step taken again and again (D206): what a crossing
 * is sought by while a mode rings, at the cost of a product of each group's
 * matrix and its distance from rest at each step.
 */
function ringingSampler(groups: readonly IGroup[], restX: Float64Array, from: Float64Array, rest: number, weights: Float64Array): { next(step: number): number; reset(time: number): void } {
	// For each group: the weight of each of its member's distance from rest, its weights times H^-1, and its distance now.
	const parts = groups.map(group => {
		const n = group.members.length;
		const by = new Float64Array(n);
		for (let r = 0; r < n; r++) {
			if (n === 1) {
				by[0] = weights[group.members[0]] / group.h[0];
				break;
			}
			for (let c = 0; c < n; c++) {
				by[c] += weights[group.members[r]] * group.inverse![r * n + c];
			}
		}
		return { group, by, away: new Float64Array(n) as Float64Array, step: undefined as Float64Array | undefined, stepOf: 0 };
	});
	return {
		next(step: number): number {
			let sum = rest;
			for (const part of parts) {
				const { group, by } = part;
				const n = group.members.length;
				if (part.stepOf !== step || !part.step) {
					part.step = n === 1 ? Float64Array.of(Math.exp(-step / group.tau)) : stepExponential(group, step);
					part.stepOf = step;
				}
				const moved = new Float64Array(n);
				for (let r = 0; r < n; r++) {
					let each = 0;
					for (let c = 0; c < n; c++) {
						each += part.step[r * n + c] * part.away[c];
					}
					moved[r] = each;
				}
				part.away = moved;
				for (let r = 0; r < n; r++) {
					sum += by[r] * moved[r];
				}
			}
			return sum;
		},
		reset(time: number): void {
			for (const part of parts) {
				part.away = awayAt(part.group, restX, from, time);
			}
		}
	};
}
