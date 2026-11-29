/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * A circuit at rest (docs/specs/board-running.md, "The currents of a run",
 * "The solve"): modified nodal analysis of resistors, sources, lights, and
 * regulators. The currents into each node add up to 0 and each source holds
 * its voltage, which is one set of linear equations once it is known which
 * lights conduct and what each regulator does. Those are guessed, the
 * equations are solved by elimination, and each guess the answer
 * contradicts is changed, until none is: a light and a regulator are pieces
 * of straight lines. Nothing here knows a board.
 */

/** The node every voltage is from: the ground. No net has this name. */
export const BASEHALF_BOARD_GROUND = '';

export type BaseHalfBoardDcElement =
	/** A resistance between two nodes. Its current is from `a` to `b`. */
	| { readonly is: 'resistor'; readonly a: string; readonly b: string; readonly ohms: number }
	/** Holds `plus` at `volts` above `minus`, through `ohms` in series, 0 for none. Its current is what it gives out of `plus`. */
	| { readonly is: 'source'; readonly plus: string; readonly minus: string; readonly volts: number; readonly ohms: number }
	/** Conducts nothing from `a` to `k` below its threshold, and is `ohms` above it. Its current is from `a` to `k`. */
	| { readonly is: 'light'; readonly a: string; readonly k: string; readonly threshold: number; readonly ohms: number }
	/**
	 * Holds `vout` at `volts` above `gnd` while `vin` is at least `volts` and
	 * `dropout` above `gnd`; below that `vout` is `vin` less `dropout`; with
	 * `vin` not more than `dropout` above `gnd` it gives nothing. What it
	 * gives comes in at `vin`, and while it gives, its own `quiescent`
	 * current flows from `vin` to `gnd`. Its current is what it gives at
	 * `vout`.
	 */
	| { readonly is: 'regulator'; readonly vin: string; readonly gnd: string; readonly vout: string; readonly volts: number; readonly dropout: number; readonly quiescent: number };

/** The piece a light or a regulator is on: a light conducts or not; a regulator holds its output, is in dropout, or gives nothing. */
export type BaseHalfBoardDcMode = 'on' | 'off' | 'regulating' | 'dropout';

export interface IBaseHalfBoardDcSolution {
	/** The voltage of each node that a source reaches, from the ground; a node that none reaches is not here. */
	readonly volts: ReadonlyMap<string, number>;
	/** The current of each element, in the order the elements were given. */
	readonly amps: readonly number[];
	/** The piece of each element: that of a light and of a regulator, and `on` for the others. */
	readonly modes: readonly BaseHalfBoardDcMode[];
	/** How many sets of equations were solved before no guess was contradicted. */
	readonly rounds: number;
}

/** Why a circuit could not be worked out. */
export type BaseHalfBoardDcProblem =
	/**
	 * Two sources hold a node at different voltages with no resistance
	 * between them: `first` is the element that holds it already, `second`
	 * the one that would hold it otherwise, each by its place in the list,
	 * and `volts` the two voltages of `node` above the other node of
	 * `second`.
	 */
	| { readonly is: 'conflict'; readonly node: string; readonly first: number; readonly second: number; readonly volts: readonly [number, number] }
	/** The guesses did not come to rest in their rounds: the elements whose guesses changed or were still contradicted, or none when the equations had no single answer. */
	| { readonly is: 'unsettled'; readonly elements: readonly number[] };

export type BaseHalfBoardDcResult =
	| { readonly solution: IBaseHalfBoardDcSolution; readonly problem?: undefined }
	| { readonly solution?: undefined; readonly problem: BaseHalfBoardDcProblem };

/** A voltage is worked out to a thousand-millionth of a volt, and a current smaller than a thousand-millionth of an ampere is 0. */
const STEPS_A_VOLT = 1e9;
const VOLTS_STEP = 1 / STEPS_A_VOLT;
const AMPS_LEAST = 1e-9;

/** A union of nodes with, for each, its voltage over that of the root of its set where sources join them. */
class Joined {
	private readonly parent = new Map<string, string>();
	private readonly offset = new Map<string, number>();

	root(node: string): string {
		let at = node;
		for (let up = this.parent.get(at); up !== undefined && up !== at; up = this.parent.get(at)) {
			at = up;
		}
		return at;
	}

	/** The voltage of a node over that of its root. */
	over(node: string): number {
		let sum = 0;
		for (let at = node, up = this.parent.get(at); up !== undefined && up !== at; at = up, up = this.parent.get(at)) {
			sum += this.offset.get(at) ?? 0;
		}
		return sum;
	}

	/** Joins two nodes, `a` at `volts` above `b`. */
	join(a: string, b: string, volts = 0): void {
		const ra = this.root(a), rb = this.root(b);
		if (ra !== rb) {
			const offset = volts - this.over(a) + this.over(b);
			this.parent.set(ra, rb);
			this.offset.set(ra, offset);
		}
	}

	same(a: string, b: string): boolean {
		return this.root(a) === this.root(b);
	}
}

/** One set of linear equations for a guess, solved: the voltages of the nodes a source reaches, and the currents. */
interface IWorked {
	readonly volts: Map<string, number>;
	readonly amps: number[];
	/** For each regulator, whether its input and its ground are reached, without which it gives nothing. */
	readonly usable: boolean[];
	readonly problem?: undefined;
}

/**
 * Works out a circuit at rest. `guess` is the piece of each element to begin
 * with, as a solve before found it, and `rounds` how many sets of equations
 * are solved at most before the circuit is said not to come to rest: four
 * for each light and regulator, and eight more, unless given.
 */
export function solveBaseHalfBoardDc(elements: readonly BaseHalfBoardDcElement[], options: { readonly guess?: readonly BaseHalfBoardDcMode[]; readonly rounds?: number } = {}): BaseHalfBoardDcResult {
	const modes: BaseHalfBoardDcMode[] = elements.map((element, index) => {
		const guessed = options.guess?.[index];
		return element.is === 'light' ? (guessed === 'on' ? 'on' : 'off')
			: element.is === 'regulator' ? (guessed === 'dropout' || guessed === 'off' ? guessed : 'regulating')
				: 'on';
	});
	const pieces = elements.flatMap((element, index) => element.is === 'light' || element.is === 'regulator' ? [index] : []);
	const rounds = options.rounds ?? 4 * pieces.length + 8;
	const seen = new Set<string>();
	const changed = new Set<number>();
	let oneAtATime = false;
	for (let round = 1; ; round++) {
		const worked = work(elements, modes);
		if (worked.problem) {
			return { problem: worked.problem };
		}
		// The guesses that the answer contradicts, each with how far, in volts, and the piece it is to be on.
		const wrong: { readonly index: number; readonly by: number; readonly to: BaseHalfBoardDcMode }[] = [];
		for (const index of pieces) {
			const verdict = contradicted(elements[index], modes[index], worked, index);
			if (verdict) {
				wrong.push({ index, ...verdict });
			}
		}
		if (wrong.length === 0) {
			return { solution: { volts: worked.volts, amps: worked.amps, modes, rounds: round } };
		}
		if (round >= rounds) {
			return { problem: { is: 'unsettled', elements: [...new Set([...changed, ...wrong.map(each => each.index)])].sort((a, b) => a - b) } };
		}
		seen.add(modes.join());
		if (!oneAtATime) {
			const before = [...modes];
			for (const each of wrong) {
				modes[each.index] = each.to;
			}
			// Guesses that come back would come back again: from then on one is changed at a time.
			if (seen.has(modes.join())) {
				modes.splice(0, modes.length, ...before);
				oneAtATime = true;
			} else {
				wrong.forEach(each => changed.add(each.index));
			}
		}
		if (oneAtATime) {
			const most = wrong.reduce((best, each) => each.by > best.by ? each : best);
			modes[most.index] = most.to;
			changed.add(most.index);
		}
	}
}

/** Whether the answer contradicts the piece an element is on, how far, and the piece it is to be on. */
function contradicted(element: BaseHalfBoardDcElement, mode: BaseHalfBoardDcMode, worked: IWorked, index: number): { readonly by: number; readonly to: BaseHalfBoardDcMode } | undefined {
	if (element.is === 'light') {
		if (mode === 'on') {
			const amps = worked.amps[index];
			return amps < -AMPS_LEAST ? { by: -amps * element.ohms, to: 'off' } : undefined;
		}
		const a = worked.volts.get(element.a), k = worked.volts.get(element.k);
		const over = a !== undefined && k !== undefined ? a - k - element.threshold : 0;
		return over > VOLTS_STEP ? { by: over, to: 'on' } : undefined;
	}
	if (element.is !== 'regulator') {
		return undefined;
	}
	const usable = worked.usable[index];
	const vin = worked.volts.get(element.vin), gnd = worked.volts.get(element.gnd);
	// How far its input is above what it drops: what it would give, at most.
	const head = usable && vin !== undefined && gnd !== undefined ? vin - gnd - element.dropout : -Infinity;
	switch (mode) {
		case 'regulating':
			return !usable ? { by: 1, to: 'off' } : head < element.volts - VOLTS_STEP ? { by: element.volts - head, to: 'dropout' } : undefined;
		case 'dropout':
			return !usable || head <= 0 ? { by: Math.max(1e-6, -head), to: 'off' } : head > element.volts + VOLTS_STEP ? { by: head - element.volts, to: 'regulating' } : undefined;
		default:
			return head > VOLTS_STEP ? { by: head, to: head >= element.volts ? 'regulating' : 'dropout' } : undefined;
	}
}

/** Solves the equations of one guess: the voltages of the nodes a source reaches, and each element's current; or the two sources that hold a node at two voltages. */
function work(elements: readonly BaseHalfBoardDcElement[], modes: readonly BaseHalfBoardDcMode[]): IWorked | { readonly problem: BaseHalfBoardDcProblem } {
	// Which nodes a source reaches, through what conducts. A regulator conducts once its input and its ground are reached
	// without it, and one may feed another.
	const reached = new Joined();
	const usable = elements.map(() => false);
	for (const element of elements) {
		if (element.is === 'resistor') {
			reached.join(element.a, element.b);
		} else if (element.is === 'source') {
			reached.join(element.plus, element.minus);
		}
	}
	elements.forEach((element, index) => {
		if (element.is === 'light' && modes[index] === 'on') {
			reached.join(element.a, element.k);
		}
	});
	// A regulator with two of its pins on one node does nothing.
	const whole = (element: BaseHalfBoardDcElement) => element.is !== 'regulator' || (element.vin !== element.gnd && element.vin !== element.vout && element.gnd !== element.vout);
	for (let more = true; more;) {
		more = false;
		elements.forEach((element, index) => {
			if (element.is === 'regulator' && whole(element) && !usable[index] && modes[index] !== 'off'
				&& reached.same(element.vin, BASEHALF_BOARD_GROUND) && reached.same(element.gnd, BASEHALF_BOARD_GROUND)) {
				usable[index] = true;
				reached.join(element.vout, modes[index] === 'regulating' ? element.gnd : element.vin);
				more = true;
			}
		});
	}
	// The usable regulators of which only the ground was missing are said so for the guess of their piece.
	elements.forEach((element, index) => {
		if (element.is === 'regulator' && modes[index] === 'off') {
			usable[index] = whole(element) && reached.same(element.vin, BASEHALF_BOARD_GROUND) && reached.same(element.gnd, BASEHALF_BOARD_GROUND);
		}
	});
	const grounded = (node: string) => reached.same(node, BASEHALF_BOARD_GROUND);

	// The sources that hold a voltage with no resistance: one that holds what others hold already adds nothing, and one
	// that would hold a node at another voltage is a conflict.
	const held = new Joined();
	const holder = new Map<string, number>();
	const branch: (number | undefined)[] = elements.map(() => undefined);
	let branches = 0;
	for (let index = 0; index < elements.length; index++) {
		const element = elements[index];
		let plus: string, minus: string, volts: number;
		if (element.is === 'source' && element.ohms === 0 && grounded(element.plus)) {
			[plus, minus, volts] = [element.plus, element.minus, element.volts];
		} else if (element.is === 'regulator' && usable[index] && modes[index] === 'regulating') {
			[plus, minus, volts] = [element.vout, element.gnd, element.volts];
		} else if (element.is === 'regulator' && usable[index] && modes[index] === 'dropout') {
			[plus, minus, volts] = [element.vin, element.vout, element.dropout];
		} else {
			continue;
		}
		if (held.same(plus, minus)) {
			const already = held.over(plus) - held.over(minus);
			if (Math.abs(already - volts) > VOLTS_STEP) {
				const first = holder.get(plus) ?? holder.get(minus) ?? index;
				return { problem: { is: 'conflict', node: element.is === 'regulator' ? element.vout : plus, first, second: index, volts: [already, volts] } };
			}
			continue;
		}
		held.join(plus, minus, volts);
		if (!holder.has(plus)) {
			holder.set(plus, index);
		}
		if (!holder.has(minus)) {
			holder.set(minus, index);
		}
		branch[index] = branches++;
	}

	// The unknowns: the voltage of each node a source reaches but the ground, then the current of each source that holds
	// a voltage. The ground is 0 and has no equation.
	const nodes = new Map<string, number>();
	const add = (node: string) => {
		if (node !== BASEHALF_BOARD_GROUND && grounded(node) && !nodes.has(node)) {
			nodes.set(node, nodes.size);
		}
	};
	for (const element of elements) {
		switch (element.is) {
			case 'resistor': add(element.a); add(element.b); break;
			case 'source': add(element.plus); add(element.minus); break;
			case 'light': add(element.a); add(element.k); break;
			case 'regulator': add(element.vin); add(element.gnd); add(element.vout); break;
		}
	}
	const size = nodes.size + branches;
	const matrix = new Float64Array(size * size);
	const right = new Float64Array(size);
	const at = (node: string) => nodes.get(node);
	const stamp = (row: number | undefined, column: number | undefined, value: number) => {
		if (row !== undefined && column !== undefined) {
			matrix[row * size + column] += value;
		}
	};
	const give = (node: string, amps: number) => {
		const row = at(node);
		if (row !== undefined) {
			right[row] += amps;
		}
	};
	/** A conductance between two nodes. */
	const conduct = (a: string, b: string, siemens: number) => {
		const ra = at(a), rb = at(b);
		stamp(ra, ra, siemens);
		stamp(rb, rb, siemens);
		stamp(ra, rb, -siemens);
		stamp(rb, ra, -siemens);
	};
	elements.forEach((element, index) => {
		switch (element.is) {
			case 'resistor':
				if (element.a !== element.b) {
					conduct(element.a, element.b, 1 / element.ohms);
				}
				break;
			case 'source':
				if (branch[index] !== undefined) {
					// The current J that leaves `plus` into the source, and its voltage.
					const row = nodes.size + branch[index]!;
					stamp(at(element.plus), row, 1);
					stamp(at(element.minus), row, -1);
					stamp(row, at(element.plus), 1);
					stamp(row, at(element.minus), -1);
					right[row] = element.volts;
				} else if (element.ohms > 0) {
					// Through its resistance: a conductance, and the current it would give into a short.
					conduct(element.plus, element.minus, 1 / element.ohms);
					give(element.plus, element.volts / element.ohms);
					give(element.minus, -element.volts / element.ohms);
				}
				break;
			case 'light':
				if (modes[index] === 'on' && element.a !== element.k) {
					conduct(element.a, element.k, 1 / element.ohms);
					give(element.a, element.threshold / element.ohms);
					give(element.k, -element.threshold / element.ohms);
				}
				break;
			case 'regulator':
				if (usable[index] && modes[index] !== 'off') {
					// Its own current, from its input to its ground.
					give(element.vin, -element.quiescent);
					give(element.gnd, element.quiescent);
					if (branch[index] !== undefined) {
						// The current J that leaves `vout` into it comes out of `vin`: it gives -J.
						const row = nodes.size + branch[index]!;
						stamp(at(element.vout), row, 1);
						stamp(at(element.vin), row, -1);
						if (modes[index] === 'regulating') {
							stamp(row, at(element.vout), 1);
							stamp(row, at(element.gnd), -1);
							right[row] = element.volts;
						} else {
							stamp(row, at(element.vin), 1);
							stamp(row, at(element.vout), -1);
							right[row] = element.dropout;
						}
					}
				}
				break;
		}
	});
	const values = eliminate(matrix, right, size);
	if (!values) {
		return { problem: { is: 'unsettled', elements: [] } };
	}

	const volts = new Map<string, number>([[BASEHALF_BOARD_GROUND, 0]]);
	for (const [node, index] of nodes) {
		volts.set(node, Math.round(values[index] * STEPS_A_VOLT) / STEPS_A_VOLT);
	}
	const voltage = (node: string) => volts.get(node);
	const amps = elements.map((element, index): number => {
		let value = 0;
		switch (element.is) {
			case 'resistor': {
				const a = voltage(element.a), b = voltage(element.b);
				value = a !== undefined && b !== undefined && element.a !== element.b ? (a - b) / element.ohms : 0;
				break;
			}
			case 'source': {
				const plus = voltage(element.plus), minus = voltage(element.minus);
				value = branch[index] !== undefined ? -values[nodes.size + branch[index]!]
					: element.ohms > 0 && plus !== undefined && minus !== undefined ? (element.volts - (plus - minus)) / element.ohms : 0;
				break;
			}
			case 'light': {
				const a = voltage(element.a), k = voltage(element.k);
				value = modes[index] === 'on' && a !== undefined && k !== undefined ? (a - k - element.threshold) / element.ohms : 0;
				break;
			}
			case 'regulator':
				value = branch[index] !== undefined ? -values[nodes.size + branch[index]!] : 0;
				break;
		}
		return Math.abs(value) < AMPS_LEAST ? 0 : value;
	});
	return { volts, amps, usable };
}

/**
 * Solves a square set of linear equations, written row by row, by
 * elimination with the largest pivot of each column. Nothing when it has no
 * single answer. The equations of a circuit are sparse: a row of zeros
 * below a pivot is passed over.
 */
function eliminate(matrix: Float64Array, right: Float64Array, size: number): Float64Array | undefined {
	let scale = 0;
	for (let index = 0; index < matrix.length; index++) {
		scale = Math.max(scale, Math.abs(matrix[index]));
	}
	const least = Math.max(scale, 1) * 1e-13;
	const columns: number[] = [];
	for (let pivot = 0; pivot < size; pivot++) {
		let best = pivot;
		for (let row = pivot + 1; row < size; row++) {
			if (Math.abs(matrix[row * size + pivot]) > Math.abs(matrix[best * size + pivot])) {
				best = row;
			}
		}
		if (!(Math.abs(matrix[best * size + pivot]) > least)) {
			return undefined;
		}
		if (best !== pivot) {
			for (let column = 0; column < size; column++) {
				const swap = matrix[pivot * size + column];
				matrix[pivot * size + column] = matrix[best * size + column];
				matrix[best * size + column] = swap;
			}
			const swap = right[pivot];
			right[pivot] = right[best];
			right[best] = swap;
		}
		// The columns of the pivot's row that are not 0, to the right of it.
		columns.length = 0;
		for (let column = pivot + 1; column < size; column++) {
			if (matrix[pivot * size + column] !== 0) {
				columns.push(column);
			}
		}
		const value = matrix[pivot * size + pivot];
		for (let row = pivot + 1; row < size; row++) {
			const below = matrix[row * size + pivot];
			if (below === 0) {
				continue;
			}
			const factor = below / value;
			matrix[row * size + pivot] = 0;
			for (const column of columns) {
				matrix[row * size + column] -= factor * matrix[pivot * size + column];
			}
			right[row] -= factor * right[pivot];
		}
	}
	const values = new Float64Array(size);
	for (let row = size - 1; row >= 0; row--) {
		let sum = right[row];
		for (let column = row + 1; column < size; column++) {
			sum -= matrix[row * size + column] * values[column];
		}
		values[row] = sum / matrix[row * size + row];
	}
	return values;
}
