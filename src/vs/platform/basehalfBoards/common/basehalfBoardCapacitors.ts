/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardDcElement, IBaseHalfBoardDcSolution, IBaseHalfBoardDcVolts, baseHalfBoardDcResponse } from './basehalfBoardDc.js';

/**
 * The capacitors of a board's run (docs/specs/board-running.md, "A
 * capacitor", D204). A capacitor's voltage is a state of the run, as a
 * winding's current is (D187): its current is its capacitance times the rate
 * its voltage changes, so its voltage cannot step. At rest it carries
 * nothing, and a state of the circuit is worked out at rest as before. Within
 * a state the circuit is linear on its pieces: each capacitor's two nodes see
 * the voltage the state at rest gives them, and a way whose impedance one
 * more pass of the state's own elimination finds for each capacitor (one
 * ampere drawn at its nodes, every source at 0). With its series resistance
 * on that impedance's diagonal, C du/dt = Z^-1 (u0 - u), which has the closed
 * form u(t) = u0 + e^(-(Z C)^-1 t) (u(0) - u0): one capacitor alone is
 * e^(-t/tau), tau = Z C, and capacitors that share a way are carried together by
 * the exponential of their matrix. Each voltage and current of the state is
 * its value at rest and the answer to what the capacitors carry. Nothing here
 * knows a board.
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

/** Units that share a way, carried together. */
interface IGroup {
	/** The units, by their places. */
	readonly units: Int32Array;
	readonly farads: Float64Array;
	/** Its way's impedance with each unit's series resistance, row by row: the drop of each unit for an ampere drawn at another. */
	readonly ohms: Float64Array;
	/** One unit alone: its time constant. */
	readonly tau: number;
	/** Two or more: -(Z C)^-1, by whose exponential they go toward their voltages at rest, and Z^-1, by which they carry. */
	readonly rate: Float64Array | undefined;
	readonly siemens: Float64Array | undefined;
	/** The exponentials worked out, by the time they are for: a wave's spans come again and again. */
	readonly exponentials: Map<number, Float64Array>;
}

/**
 * The capacitors of one set of equations of a state (D204): what each unit
 * is in it, the answer of every node and element to an ampere drawn at each
 * unit, and the groups of units that share a way. It depends on the
 * structure of the equations and the pieces of the solve, not on the values
 * of the sources, so it is worked out once for each plan.
 */
export interface IBaseHalfBoardCapacitorWays {
	readonly ways: Uint8Array;
	/** The place of each node among the entries of each unit's `volts`. */
	readonly nodes: ReadonlyMap<string, number>;
	/** For each unit, the voltage of each node and the current of each element for an ampere drawn at it: nothing for an open unit. */
	readonly volts: readonly (Float64Array | undefined)[];
	readonly amps: readonly (Float64Array | undefined)[];
	readonly groups: readonly IGroup[];
	/** The time constants of the groups, each the least of its own: by which a crossing is sought. */
	readonly taus: readonly number[];
}

/** An impedance below this, in ohms, is a way that sources hold: a capacitor without series resistance across it takes their voltage at once. */
const HELD_OHMS = 1e-9;
/** Two units share a way where one's drop for an ampere at the other is more than this share of their own impedances. */
const SHARED = 1e-9;
/** How many exponentials of each group are kept. */
const EXPONENTIALS_KEPT = 64;

/** The ways of the capacitors of a solved state, or nothing where its equations have no single answer. */
export function baseHalfBoardCapacitorWays(units: readonly IBaseHalfBoardCapacitorUnit[], elements: readonly BaseHalfBoardDcElement[], solution: IBaseHalfBoardDcSolution): IBaseHalfBoardCapacitorWays | undefined {
	const response = baseHalfBoardDcResponse(elements, solution, units.map(unit => [unit.a, unit.b] as const));
	if (!response) {
		return undefined;
	}
	const count = units.length;
	const { nodes } = response;
	const drop = (unit: number, of: Float64Array) => {
		const a = units[unit].a, b = units[unit].b;
		const va = nodes.get(a), vb = nodes.get(b);
		return (va === undefined ? 0 : of[va]) - (vb === undefined ? 0 : of[vb]);
	};
	// The impedance of the way: Z[j][k], the fall of unit j's voltage for an ampere drawn at unit k, and each unit's own series
	// resistance on its diagonal.
	const ways = new Uint8Array(count);
	const z = new Float64Array(count * count);
	for (let k = 0; k < count; k++) {
		const volts = response.volts[k];
		if (!volts || units[k].a === units[k].b) {
			ways[k] = volts ? CapacitorWay.Held : CapacitorWay.Open;
			continue;
		}
		for (let j = 0; j < count; j++) {
			z[j * count + k] = response.volts[j] ? -drop(j, volts) : 0;
		}
	}
	for (let k = 0; k < count; k++) {
		if (ways[k] === CapacitorWay.Free) {
			z[k * count + k] += units[k].ohms;
			if (!(z[k * count + k] > HELD_OHMS)) {
				ways[k] = CapacitorWay.Held;
			}
		}
	}
	// The groups: units joined by a way that either's current changes the other's voltage through.
	const group = new Int32Array(count).fill(-1);
	const groups: IGroup[] = [];
	const taus: number[] = [];
	for (let first = 0; first < count; first++) {
		if (ways[first] !== CapacitorWay.Free || group[first] >= 0) {
			continue;
		}
		const members: number[] = [first];
		group[first] = groups.length;
		for (let at = 0; at < members.length; at++) {
			const j = members[at];
			for (let k = 0; k < count; k++) {
				if (ways[k] !== CapacitorWay.Free || group[k] >= 0) {
					continue;
				}
				const own = Math.sqrt(z[j * count + j] * z[k * count + k]);
				if (Math.abs(z[j * count + k]) > SHARED * own || Math.abs(z[k * count + j]) > SHARED * own) {
					group[k] = groups.length;
					members.push(k);
				}
			}
		}
		members.sort((x, y) => x - y);
		const n = members.length;
		const farads = Float64Array.from(members, k => units[k].farads);
		const ohms = new Float64Array(n * n);
		for (let r = 0; r < n; r++) {
			for (let c = 0; c < n; c++) {
				ohms[r * n + c] = z[members[r] * count + members[c]];
			}
		}
		if (n === 1) {
			const tau = ohms[0] * farads[0];
			groups.push({ units: Int32Array.from(members), farads, ohms, tau, rate: undefined, siemens: undefined, exponentials: new Map() });
			taus.push(tau);
			continue;
		}
		// Z^-1 and -(Z C)^-1 = -C^-1 Z^-1. A way that has no inverse (capacitors without series resistance in a loop through what
		// sources hold) takes a series resistance of a billionth of its largest impedance in each unit: its instant share of charge
		// then takes a billionth of the group's time, which is no figure of a part.
		let siemens = inverse(ohms, n);
		if (!siemens) {
			let largest = 0;
			for (let r = 0; r < n; r++) {
				largest = Math.max(largest, ohms[r * n + r]);
			}
			const eased = ohms.slice();
			for (let r = 0; r < n; r++) {
				eased[r * n + r] += largest * 1e-9;
			}
			siemens = inverse(eased, n) ?? new Float64Array(n * n);
		}
		const rate = new Float64Array(n * n);
		for (let r = 0; r < n; r++) {
			for (let c = 0; c < n; c++) {
				rate[r * n + c] = -siemens[r * n + c] / farads[r];
			}
		}
		let least = Infinity;
		for (let r = 0; r < n; r++) {
			least = Math.min(least, ohms[r * n + r] * farads[r]);
		}
		groups.push({ units: Int32Array.from(members), farads, ohms, tau: least, rate, siemens, exponentials: new Map() });
		taus.push(least);
	}
	return { ways, nodes, volts: response.volts, amps: response.amps, groups, taus };
}

/** The voltage of each unit at rest in a state, with the capacitors carrying nothing: NaN for a unit with a node no source reaches. */
export function baseHalfBoardCapacitorRest(units: readonly IBaseHalfBoardCapacitorUnit[], volts: IBaseHalfBoardDcVolts): Float64Array {
	return Float64Array.from(units, unit => {
		const a = volts.get(unit.a), b = volts.get(unit.b);
		return a === undefined || b === undefined ? NaN : a - b;
	});
}

/**
 * The units as a state begins (D204): each keeps its voltage, but one that
 * sources hold, which takes their voltage at once. Answers the charge each
 * unit took at that moment, in coulombs, drawn at its nodes.
 */
export function baseHalfBoardCapacitorsEnter(units: readonly IBaseHalfBoardCapacitorUnit[], ways: IBaseHalfBoardCapacitorWays, rest: Float64Array, voltages: Float64Array): Float64Array {
	const taken = new Float64Array(units.length);
	for (let k = 0; k < units.length; k++) {
		if (ways.ways[k] === CapacitorWay.Held && !Number.isNaN(rest[k])) {
			taken[k] = units[k].farads * (rest[k] - voltages[k]);
			voltages[k] = rest[k];
		}
	}
	return taken;
}

/**
 * The units after a time in a state from their voltages at its start: each
 * free one toward its voltage at rest by its way, the others as they are; and
 * the current each carries then, drawn at its `a` and given back at its `b`.
 * A function of the time since the state's start alone, so that asking it at
 * more moments changes nothing.
 */
export function baseHalfBoardCapacitorsAfter(ways: IBaseHalfBoardCapacitorWays, rest: Float64Array, from: Float64Array, time: number): { readonly volts: Float64Array; readonly amps: Float64Array } {
	const volts = from.slice();
	const amps = new Float64Array(from.length);
	for (const group of ways.groups) {
		const n = group.units.length;
		if (n === 1) {
			const k = group.units[0];
			if (Number.isNaN(rest[k])) {
				continue;
			}
			const decay = time > 0 ? Math.exp(-time / group.tau) : 1;
			volts[k] = rest[k] + (from[k] - rest[k]) * decay;
			amps[k] = (rest[k] - volts[k]) / group.ohms[0];
			continue;
		}
		const away = new Float64Array(n);
		for (let r = 0; r < n; r++) {
			const k = group.units[r];
			away[r] = Number.isNaN(rest[k]) ? 0 : from[k] - rest[k];
		}
		const exponential = time > 0 ? exponentialOf(group, time) : undefined;
		const now = new Float64Array(n);
		for (let r = 0; r < n; r++) {
			let sum = 0;
			if (exponential) {
				for (let c = 0; c < n; c++) {
					sum += exponential[r * n + c] * away[c];
				}
			} else {
				sum = away[r];
			}
			now[r] = sum;
			const k = group.units[r];
			volts[k] = Number.isNaN(rest[k]) ? from[k] : rest[k] + sum;
		}
		// What each carries: Z^-1 times how far it is below its voltage at rest.
		for (let r = 0; r < n; r++) {
			let sum = 0;
			for (let c = 0; c < n; c++) {
				sum -= group.siemens![r * n + c] * now[c];
			}
			amps[group.units[r]] = sum;
		}
	}
	return { volts, amps };
}

/** e^(rate t) of a group, worked out once for each time it is asked at, as many as are kept. */
function exponentialOf(group: IGroup, time: number): Float64Array {
	const known = group.exponentials.get(time);
	if (known) {
		return known;
	}
	const n = group.units.length;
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
function inverse(matrix: Float64Array, n: number): Float64Array | undefined {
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

/**
 * The first time after `begin`, up to `end`, both from a state's start, at
 * which a sum of the state's node voltages, `rest` at rest and `weights` for
 * each ampere each unit carries, reaches `level` from the side it is on at
 * `begin` (D204): for a reading of a pin, a reset, or a chip's supply that
 * the capacitors carry past what changes it. Nothing where it does not reach
 * it. One unit alone reaches it on its exponential, worked out exactly;
 * otherwise it is sought at times spread over each group's time constants and
 * found between two of them by halving, to a billionth of a second.
 */
export function baseHalfBoardCapacitorCrossing(ways: IBaseHalfBoardCapacitorWays, restVolts: Float64Array, from: Float64Array, rest: number, weights: Float64Array, level: number, begin: number, end: number): number | undefined {
	const value = (time: number) => {
		const { amps } = baseHalfBoardCapacitorsAfter(ways, restVolts, from, time);
		let sum = rest;
		for (let k = 0; k < amps.length; k++) {
			sum += weights[k] * amps[k];
		}
		return sum;
	};
	const side = Math.sign(value(begin) - level);
	if (side === 0 || !(end > begin)) {
		return undefined;
	}
	// The groups that move it.
	const moving = ways.groups.filter(group => {
		for (const k of group.units) {
			if (weights[k] !== 0 && !Number.isNaN(restVolts[k]) && from[k] !== restVolts[k]) {
				return true;
			}
		}
		return false;
	});
	if (moving.length === 0) {
		return undefined;
	}
	if (moving.length === 1 && moving[0].units.length === 1) {
		// One unit alone: rest + (value(0) - rest) e^(-t/tau) = level, which it reaches once at most.
		const ratio = (level - rest) / (value(0) - rest);
		if (!(ratio > 0 && ratio < 1)) {
			return undefined;
		}
		const time = -moving[0].tau * Math.log(ratio);
		return time > begin && time <= end ? time : undefined;
	}
	// Spread over each moving group's time constants, from a sixteenth of the least to forty times the most, up to the end.
	let least = Infinity, most = 0;
	for (const group of moving) {
		const n = group.units.length;
		for (let r = 0; r < n; r++) {
			const tau = group.ohms[r * n + r] * group.farads[r];
			least = Math.min(least, group.tau, tau);
			most = Math.max(most, tau);
		}
	}
	const last = Math.min(end, begin + 40 * most);
	let before = begin;
	for (let step = least / 16; ; step *= 1.5) {
		const time = Math.min(last, begin + step);
		if (Math.sign(value(time) - level) !== side) {
			let low = before, high = time;
			while (high - low > 1e-9 && high - low > high * 1e-12) {
				const middle = (low + high) / 2;
				if (Math.sign(value(middle) - level) === side) {
					low = middle;
				} else {
					high = middle;
				}
			}
			return high;
		}
		if (time >= last) {
			return undefined;
		}
		before = time;
	}
}
