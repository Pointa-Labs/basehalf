/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * A circuit at rest (docs/specs/board-running.md, "The currents of a run",
 * "The solve"): modified nodal analysis of resistors, sources, lights, and
 * regulators. The currents into each node add up to 0 and each source holds
 * its voltage, which is one set of linear equations once it is known which
 * piece of its curve each light is on and what each regulator does. Those
 * are guessed, the equations are solved by elimination, and each guess the
 * answer contradicts is changed, until none is: a light and a regulator are
 * pieces of straight lines. Nothing here knows a board.
 */

/** The node every voltage is from: the ground. No net has this name. */
export const BASEHALF_BOARD_GROUND = '';

export type BaseHalfBoardDcElement =
	/** A resistance between two nodes. Its current is from `a` to `b`. */
	| { readonly is: 'resistor'; readonly a: string; readonly b: string; readonly ohms: number }
	/**
	 * Holds `plus` at `volts` above `minus`, through `ohms` in series, 0 for
	 * none. Its current is what it gives out of `plus`. With `reference`, its
	 * `minus` is what the voltages of its island are over, where no such
	 * source before it is in that island and the ground is not (D234): a
	 * supply's pins over its own pin at 0 V. With `limit`, it gives that
	 * current at most (D244): where its voltage behind its resistance would
	 * give more, it gives `limit` whatever the voltage across it, a current of
	 * its own, until that voltage rises to its `volts` less what its resistance
	 * drops at `limit`.
	 */
	| { readonly is: 'source'; readonly plus: string; readonly minus: string; readonly volts: number; readonly ohms: number; readonly reference?: true; readonly limit?: number }
	/**
	 * A light by its curve: points of a voltage and a current, the first at
	 * no current, both rising from point to point, and less steep from piece
	 * to piece. It conducts nothing from `a` to `k` below the first point's
	 * voltage, is the straight line between two points on each piece, and
	 * the line of its last piece beyond its last point. Its current is from
	 * `a` to `k`.
	 */
	| { readonly is: 'light'; readonly a: string; readonly k: string; readonly curve: readonly (readonly [number, number])[] }
	/**
	 * Holds `vout` at `volts` above `gnd` while `vin` less what it drops at
	 * its current, `dropoutVolts` and its current times `dropoutOhms`, is at
	 * least `volts` above `gnd`; below that it is in dropout, `dropoutVolts`
	 * and `dropoutOhms` in a row from `vin` to `vout` (D196);
	 * with `vin` not above `gnd`, or a current that would run back from
	 * `vout` to `vin`, it gives nothing. What it gives comes in at `vin`, and
	 * while it gives, its own `quiescent` current flows from `vin` to `gnd`.
	 * Its current is what it gives at `vout`. With `enable`, it gives nothing
	 * while the voltage of that node over `gnd` is below the enable's
	 * `volts`, or no source reaches it; the enable carries no current. With
	 * `ratio`, what it holds `vout` at follows its input: `volts` and `ratio`
	 * times `vin` over `gnd`, as a sensor's output stage whose curve is a share
	 * of its supply holds its output (D211).
	 */
	| { readonly is: 'regulator'; readonly vin: string; readonly gnd: string; readonly vout: string; readonly volts: number; readonly dropoutVolts: number; readonly dropoutOhms: number; readonly quiescent: number; readonly enable?: { readonly node: string; readonly volts: number }; readonly ratio?: number };

/**
 * What a light or a regulator does in a guess: a light is off or on a piece
 * of its curve, by the piece's number from 0, the piece from its point of
 * that number to the next; a regulator holds its output, is in dropout, or
 * gives nothing; a source with a limit holds its voltage, `on`, or gives its
 * limit, `limiting` (D244). The other elements are `on`.
 */
export type BaseHalfBoardDcMode = 'on' | 'off' | 'regulating' | 'dropout' | 'limiting' | number;

/** The line of a piece of a light's curve: the voltage it has at no current, its resistance, and the currents of its ends, the last piece having no upper one. */
interface ILine {
	readonly threshold: number;
	readonly ohms: number;
	readonly from: number;
	readonly to: number;
}

/** The lines of each curve, worked out once: a curve does not change (D192). */
const curveLines = new WeakMap<readonly (readonly [number, number])[], readonly ILine[]>();

/** The lines of the pieces of a curve. */
function linesOf(curve: readonly (readonly [number, number])[]): readonly ILine[] {
	const known = curveLines.get(curve);
	if (known) {
		return known;
	}
	const lines: ILine[] = [];
	for (let piece = 0; piece < curve.length - 1; piece++) {
		const [fromVolts, fromAmps] = curve[piece], [toVolts, toAmps] = curve[piece + 1];
		const ohms = (toVolts - fromVolts) / (toAmps - fromAmps);
		lines.push({ threshold: fromVolts - ohms * fromAmps, ohms, from: fromAmps, to: piece === curve.length - 2 ? Infinity : toAmps });
	}
	curveLines.set(curve, lines);
	return lines;
}

/** The piece of a curve that holds a current that is not less than 0. */
function pieceOfAmps(lines: readonly ILine[], amps: number): number {
	let piece = 0;
	while (piece < lines.length - 1 && amps > lines[piece].to) {
		piece++;
	}
	return piece;
}

/** The piece of a curve that holds a voltage across the light above its first point's. */
function pieceOfVolts(curve: readonly (readonly [number, number])[], volts: number): number {
	let piece = 0;
	while (piece < curve.length - 2 && volts > curve[piece + 1][0]) {
		piece++;
	}
	return piece;
}

/** The voltages of the nodes of a solve, by their names: from the ground, and nothing for a node that no source reaches. */
export interface IBaseHalfBoardDcVolts {
	get(node: string): number | undefined;
	has(node: string): boolean;
	/**
	 * Whether two nodes have voltages over one reference: both in one island
	 * of what conducts (D234). Between two islands no current flows, and the
	 * difference of their voltages is nothing.
	 */
	same(one: string, other: string): boolean;
}

/** The voltage of a node over another, where both are in one island of a solve (D234); nothing otherwise. */
export function baseHalfBoardDcOver(volts: IBaseHalfBoardDcVolts, node: string, reference: string): number | undefined {
	const one = volts.get(node), other = volts.get(reference);
	return one !== undefined && other !== undefined && volts.same(node, reference) ? one - other : undefined;
}

export interface IBaseHalfBoardDcSolution {
	/** The voltage of each node that a source reaches, over the reference of its island (D234); a node that none reaches is not here. */
	readonly volts: IBaseHalfBoardDcVolts;
	/** The current of each element, in the order the elements were given. */
	readonly amps: readonly number[];
	/** The piece of each element: that of a light and of a regulator, and `on` for the others. */
	readonly modes: readonly BaseHalfBoardDcMode[];
	/** How many sets of equations were solved before no guess was contradicted. */
	readonly rounds: number;
	/**
	 * The set of equations it was solved by, where the caller keeps plans:
	 * two solutions with the same have elements of one structure on the same
	 * pieces, and differ only in the values of their sources (D192).
	 */
	readonly plan?: object;
	/** For each regulator, whether its input and its ground are reached, without which it gives nothing (D211). */
	readonly usable?: readonly boolean[];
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
/**
 * Within a state, a light's current within this of no current is none, for
 * whether it is dark or on its first piece (D211): the conductances the solve
 * eases a way with, a billionth of its own, leave a winding's current and a
 * light's in a row with it some nanoamperes apart, as a lead's held at 0 as
 * the power comes on and the diode behind it.
 */
const AMPS_NONE = 1e-6;
/**
 * The resistance from the input of a regulator that gives nothing to its
 * ground, in ohms (D195): 100 gigohms, which takes a tenth of a nanoampere from
 * 12 V, less than a current the run counts, and gives its input a voltage.
 */
const OFF_OHMS = 1e11;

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

/**
 * The voltages of a solve's nodes: the ground's 0, and each island's
 * reference's (D234), and each unknown node's from its place among the
 * unknowns (D192). It reads them where they were worked out, so that a solve
 * makes no map of them.
 */
class SolvedVolts implements IBaseHalfBoardDcVolts {
	constructor(private readonly nodes: ReadonlyMap<string, number>, private readonly values: Float64Array, private readonly references: ReadonlySet<string>, private readonly islands: ReadonlyMap<string, number>) { }

	get(node: string): number | undefined {
		if (node === BASEHALF_BOARD_GROUND || this.references.has(node)) {
			return 0;
		}
		const index = this.nodes.get(node);
		return index === undefined ? undefined : this.values[index];
	}

	has(node: string): boolean {
		return node === BASEHALF_BOARD_GROUND || this.references.has(node) || this.nodes.has(node);
	}

	same(one: string, other: string): boolean {
		const island = this.islands.get(one);
		return island !== undefined && island === this.islands.get(other);
	}
}

/** One set of linear equations for a guess, solved: the voltages of the nodes a source reaches, and the currents. */
interface IWorked {
	readonly volts: IBaseHalfBoardDcVolts;
	readonly amps: number[];
	/** For each regulator, whether its input and its ground are reached, without which it gives nothing. */
	readonly usable: boolean[];
	readonly problem?: undefined;
}

/**
 * What one set of equations for a guess is, apart from the voltages of the
 * sources that hold theirs through a resistance, as a motor's turning does
 * (D192): which nodes a source reaches, which regulators give, the sources
 * that hold a voltage with no resistance, the unknowns, and the matrix of
 * the equations after its elimination, with each step the elimination took.
 * The right side of the equations of another circuit of this structure is
 * then taken through the same steps, in the same order, and its answer is
 * the one a whole solve of it gives, to the last digit.
 */
interface IPlan {
	/** The elements it was worked out for, by which another circuit is known to have its structure. */
	readonly elements: readonly BaseHalfBoardDcElement[];
	/** Two sources that hold a node at two voltages, where they do. */
	readonly problem?: BaseHalfBoardDcProblem;
	readonly usable: boolean[];
	readonly nodes: ReadonlyMap<string, number>;
	/** The node each island's voltages are over, but the ground (D234), and the island of each node that a source reaches. */
	readonly references: ReadonlySet<string>;
	readonly islands: ReadonlyMap<string, number>;
	readonly branch: readonly (number | undefined)[];
	readonly size: number;
	/**
	 * For each element: what it puts on the right side (`RIGHT_*`), the row
	 * of its current where it is an unknown, and the places of its ends among
	 * the unknowns, three to an element (a resistor's, a source's, and a
	 * light's two, and a regulator's input, ground, and output), with
	 * `AT_GROUND` for the ground and `AT_NONE` for a node no source reaches.
	 */
	readonly right: Uint8Array;
	readonly row: Int32Array;
	readonly at: Int32Array;
	/** The matrix after the elimination, its upper triangle and the row each pivot came from; nothing where it has no single answer. */
	readonly upper: Float64Array | undefined;
	readonly swapped: Int32Array;
	/** For each pivot, from `starts[pivot]` up to `starts[pivot + 1]`: the rows below it less a factor of its row. */
	readonly starts: Int32Array;
	readonly rows: Int32Array;
	readonly factors: Float64Array;
	/** The right side and the unknowns of a solve by the plan, made once and written anew at each (D192). */
	readonly scratch: { readonly right: Float64Array; readonly values: Float64Array };
}

/** What an element puts on the right side of its equations. */
const RIGHT_NONE = 0, RIGHT_HOLDS = 1, RIGHT_GIVES = 2, RIGHT_LINE = 3, RIGHT_REGULATOR = 4, RIGHT_LIMIT = 5;
/** The place among the unknowns of the ground, and of a node that no source reaches. */
const AT_GROUND = -1, AT_NONE = -2;

/**
 * The plans of the sets of equations a caller solves again and again (D192):
 * the states of a board's run, worked out again at each speed of its motors,
 * whose equations differ only in the voltage of a motor's turning. Each plan
 * is kept by a shape the caller names and the pieces of its guess, and is
 * taken only for elements of its structure.
 */
export class BaseHalfBoardDcPlans {
	private readonly plans = new Map<string, IPlan>();

	/** `most`: how many plans are kept; one beyond them is worked out each time it is needed. */
	constructor(private readonly most = 20_000) { }

	/** The plan kept for a shape and pieces, where its structure is that of `elements`. */
	get(key: string, elements: readonly BaseHalfBoardDcElement[]): IPlan | undefined {
		const plan = this.plans.get(key);
		return plan && sameStructure(plan.elements, elements) ? plan : undefined;
	}

	set(key: string, plan: IPlan): void {
		if (this.plans.size < this.most || this.plans.has(key)) {
			this.plans.set(key, plan);
		}
	}
}

/** Whether two lists of elements give one structure of equations: the same in all but the voltages of sources that hold theirs through a resistance. */
function sameStructure(one: readonly BaseHalfBoardDcElement[], other: readonly BaseHalfBoardDcElement[]): boolean {
	if (one.length !== other.length) {
		return false;
	}
	for (let index = 0; index < one.length; index++) {
		const a = one[index], b = other[index];
		if (a === b) {
			continue;
		}
		switch (a.is) {
			case 'resistor':
				if (b.is !== 'resistor' || a.a !== b.a || a.b !== b.b || a.ohms !== b.ohms) {
					return false;
				}
				break;
			case 'source':
				if (b.is !== 'source' || a.plus !== b.plus || a.minus !== b.minus || a.ohms !== b.ohms || (a.ohms === 0 && a.volts !== b.volts) || !(a.ohms >= 0)) {
					return false;
				}
				break;
			case 'light':
				if (b.is !== 'light' || a.a !== b.a || a.k !== b.k || a.curve !== b.curve) {
					return false;
				}
				break;
			case 'regulator':
				if (b.is !== 'regulator' || a.vin !== b.vin || a.gnd !== b.gnd || a.vout !== b.vout || a.volts !== b.volts || a.dropoutVolts !== b.dropoutVolts || a.dropoutOhms !== b.dropoutOhms || a.quiescent !== b.quiescent
					|| a.enable?.node !== b.enable?.node || a.enable?.volts !== b.enable?.volts || (a.ratio ?? 0) !== (b.ratio ?? 0)) {
					return false;
				}
				break;
		}
	}
	return true;
}

/**
 * The dark lights of an answer that it does not show to be dark (D232): those
 * with an end that no source reaches, in a group of such nodes that lights,
 * resistors, and sources join, into which one of them leads from a node that is reached and
 * out of which one leads to a node that is reached. A light on nodes that
 * nothing can drive a current through is dark, and is not among them.
 */
function unshownLights(elements: readonly BaseHalfBoardDcElement[], modes: readonly BaseHalfBoardDcMode[], pieces: readonly number[], volts: IBaseHalfBoardDcVolts): number[] {
	const dark = pieces.filter(index => {
		const element = elements[index];
		return element.is === 'light' && modes[index] === 'off' && (!volts.has(element.a) || !volts.has(element.k));
	});
	if (dark.length < 2) {
		return [];
	}
	// The groups of nodes that nothing reaches.
	const group = new Map<string, string>();
	const of = (node: string): string => {
		const next = group.get(node);
		if (next === undefined || next === node) {
			return node;
		}
		const root = of(next);
		group.set(node, root);
		return root;
	};
	const ends = (index: number) => {
		const element = elements[index] as BaseHalfBoardDcElement & { readonly is: 'light' };
		return [element.a, element.k] as const;
	};
	// Whatever else lies between two nodes that nothing reaches carries a current as soon as one is driven through them.
	const between = (element: BaseHalfBoardDcElement): readonly [string, string] | undefined =>
		element.is === 'light' ? [element.a, element.k] : element.is === 'resistor' ? [element.a, element.b] : element.is === 'source' ? [element.plus, element.minus] : undefined;
	for (const element of elements) {
		const pair = between(element);
		if (!pair) {
			continue;
		}
		for (const node of pair) {
			if (!volts.has(node) && !group.has(node)) {
				group.set(node, node);
			}
		}
		if (!volts.has(pair[0]) && !volts.has(pair[1])) {
			group.set(of(pair[0]), of(pair[1]));
		}
	}
	const into = new Set<string>(), out = new Set<string>();
	for (const index of dark) {
		const [a, k] = ends(index);
		if (volts.has(a)) {
			into.add(of(k));
		} else if (volts.has(k)) {
			out.add(of(a));
		}
	}
	return dark.filter(index => {
		const [a, k] = ends(index);
		const root = of(volts.has(a) ? k : a);
		return into.has(root) && out.has(root);
	});
}

/**
 * Works out a circuit at rest. `guess` is the piece of each element to begin
 * with, as a solve before found it, and `rounds` how many sets of equations
 * are solved at most before the circuit is said not to come to rest: four
 * for each light and regulator, and eight more, unless given. With `plans`
 * and `shape`, each set of equations takes the plan of its structure where
 * one is kept, and keeps its own (D192): the answer is the same either way.
 */
export function solveBaseHalfBoardDc(elements: readonly BaseHalfBoardDcElement[], options: { readonly guess?: readonly BaseHalfBoardDcMode[]; readonly rounds?: number; readonly plans?: BaseHalfBoardDcPlans; readonly shape?: string; readonly fixed?: boolean } = {}): BaseHalfBoardDcResult {
	const lines = elements.map(element => element.is === 'light' ? linesOf(element.curve) : undefined);
	const modes: BaseHalfBoardDcMode[] = elements.map((element, index) => {
		const guessed = options.guess?.[index];
		return element.is === 'light' ? (typeof guessed === 'number' && Number.isInteger(guessed) && guessed >= 0 && guessed < lines[index]!.length ? guessed : 'off')
			: element.is === 'regulator' ? (guessed === 'dropout' || guessed === 'off' ? guessed : 'regulating')
				: element.is === 'source' && element.limit !== undefined && guessed === 'limiting' ? 'limiting'
					: 'on';
	});
	const pieces = elements.flatMap((element, index) => element.is === 'light' || element.is === 'regulator' || (element.is === 'source' && element.limit !== undefined) ? [index] : []);
	const rounds = options.rounds ?? 4 * pieces.length + 8;
	// The guesses seen and the elements whose guess changed, made at the first change (D192).
	let seen: Set<string> | undefined;
	let changed: Set<number> | undefined;
	let oneAtATime = false;
	const { plans, shape } = options;
	for (let round = 1; ; round++) {
		// The structure of this set of equations, kept where the caller keeps plans by the pieces of its lights and regulators,
		// the one thing of it that a guess changes, and its answer.
		let key: string | undefined;
		if (plans && shape !== undefined) {
			key = `${shape}#`;
			for (const index of pieces) {
				key += `${modes[index]},`;
			}
		}
		let plan = key !== undefined ? plans!.get(key, elements) : undefined;
		if (!plan) {
			plan = planOf(elements, modes, lines);
			if (key !== undefined) {
				plans!.set(key, plan);
			}
		}
		const worked = solveWith(plan, elements, modes, lines);
		if (worked.problem) {
			return { problem: worked.problem };
		}
		// On the pieces given, whatever its answer says of them: the rest a state's members go toward while its pieces are those
		// (D211).
		if (options.fixed) {
			return { solution: { volts: worked.volts, amps: worked.amps, modes, rounds: round, usable: worked.usable, ...key !== undefined ? { plan } : {} } };
		}
		// The guesses that the answer contradicts, each with how far, in volts, and the piece it is to be on.
		const wrong: { readonly index: number; readonly by: number; readonly to: BaseHalfBoardDcMode }[] = [];
		for (const index of pieces) {
			const verdict = contradicted(elements[index], modes[index], worked, index, lines[index]);
			if (verdict) {
				wrong.push({ index, ...verdict });
			}
		}
		const seenSoFar = seen ??= new Set<string>();
		const changedSoFar = changed ??= new Set<number>();
		if (wrong.length === 0) {
			// A dark light with an end that no source reaches is not shown dark by this answer: no voltage is across it to hold
			// against its first point's, as across each of two lights in a row, whose middle node nothing reaches while both are
			// dark. The dark lights that lead from a node that is reached, through nodes that are not, to one that is are taken
			// to conduct, on their first piece, and the answer to that says which of them do: one whose current would run back
			// goes dark again. Guesses that were seen are not made again, so this ends (D232).
			const unshown = round < rounds ? unshownLights(elements, modes, pieces, worked.volts) : [];
			if (unshown.length > 0) {
				const before = modes.join();
				const woken = [...modes];
				unshown.forEach(index => woken[index] = 0);
				if (!seenSoFar.has(woken.join())) {
					seenSoFar.add(before);
					modes.splice(0, modes.length, ...woken);
					unshown.forEach(index => changedSoFar.add(index));
					continue;
				}
			}
			return { solution: { volts: worked.volts, amps: worked.amps, modes, rounds: round, usable: worked.usable, ...key !== undefined ? { plan } : {} } };
		}
		if (round >= rounds) {
			return { problem: { is: 'unsettled', elements: [...new Set([...changedSoFar, ...wrong.map(each => each.index)])].sort((a, b) => a - b) } };
		}
		seenSoFar.add(modes.join());
		if (!oneAtATime) {
			const before = [...modes];
			for (const each of wrong) {
				modes[each.index] = each.to;
			}
			// Guesses that come back would come back again: from then on one is changed at a time.
			if (seenSoFar.has(modes.join())) {
				modes.splice(0, modes.length, ...before);
				oneAtATime = true;
			} else {
				wrong.forEach(each => changedSoFar.add(each.index));
			}
		}
		if (oneAtATime) {
			const most = wrong.reduce((best, each) => each.by > best.by ? each : best);
			modes[most.index] = most.to;
			changedSoFar.add(most.index);
		}
	}
}

/**
 * Whether voltages and currents from outside a solve, as a state's at a
 * moment within it with what its capacitors and windings carry then,
 * contradict the piece an element is on (D211): how far, and the piece it is
 * to be on, by the solve's own rules; nothing where they do not. `usable` says
 * of a regulator whether its input and its ground are reached.
 */
export function baseHalfBoardDcContradicted(element: BaseHalfBoardDcElement, mode: BaseHalfBoardDcMode, volts: IBaseHalfBoardDcVolts, amps: readonly number[], index: number, usable: boolean): { readonly by: number; readonly to: BaseHalfBoardDcMode } | undefined {
	if (element.is !== 'light' && element.is !== 'regulator' && !(element.is === 'source' && element.limit !== undefined)) {
		return undefined;
	}
	const usables: boolean[] = [];
	usables[index] = usable;
	return contradicted(element, mode, { volts, amps: amps as number[], usable: usables }, index, element.is === 'light' ? linesOf(element.curve) : undefined, AMPS_NONE);
}

/** The lines of a light's curve, each piece's voltage at no current, its resistance, and the currents of its ends (D211). */
export function baseHalfBoardDcLines(curve: readonly (readonly [number, number])[]): readonly { readonly threshold: number; readonly ohms: number; readonly from: number; readonly to: number }[] {
	return linesOf(curve);
}

/**
 * Whether the answer contradicts the piece an element is on, how far, and
 * the piece it is to be on. A light whose current lies beyond the ends of
 * its piece goes to the piece that holds that current, and is dark for a
 * current below 0; a dark light across which the circuit puts more than
 * its first point's voltage goes to the piece that holds that voltage. A
 * piece's line lies above the curve beyond its ends, so a wrong piece
 * gives a light less than its answer: the guesses of one light come to it
 * from below, after one step down at most.
 */
function contradicted(element: BaseHalfBoardDcElement, mode: BaseHalfBoardDcMode, worked: IWorked, index: number, lines: readonly ILine[] | undefined, none = 0): { readonly by: number; readonly to: BaseHalfBoardDcMode } | undefined {
	if (element.is === 'light' && lines) {
		if (typeof mode === 'number') {
			const line = lines[mode];
			const amps = worked.amps[index];
			// A current at the end of a piece is on both; one beyond them by more than its last digits is on another. Within a
			// state, one within `none` of no current, as a winding holds a diode's at 0 as the power comes on, is on the first piece
			// (D211); the solve's own guesses keep to its last digits.
			const slack = AMPS_LEAST + Math.abs(amps) * 1e-9;
			if (amps < (none > 0 && mode === 0 ? -none : line.from - slack)) {
				return { by: (line.from - amps) * line.ohms, to: amps < -none ? 'off' : pieceOfAmps(lines, Math.max(0, amps)) };
			}
			return amps > line.to + slack ? { by: (amps - line.to) * line.ohms, to: pieceOfAmps(lines, amps) } : undefined;
		}
		// Across two islands no voltage is (D234): a light that alone would join them carries nothing.
		const across = baseHalfBoardDcOver(worked.volts, element.a, element.k);
		const over = across !== undefined ? across - element.curve[0][0] : 0;
		return over > VOLTS_STEP ? { by: over, to: pieceOfVolts(element.curve, across!) } : undefined;
	}
	if (element.is === 'source' && element.limit !== undefined) {
		// A source at its limit (D244): holding its voltage, it gives its limit once its current would be more; giving its limit, it
		// holds its voltage again once the voltage across it rises to what it holds at that current, or where nothing brings its
		// current back.
		const amps = worked.amps[index];
		if (mode !== 'limiting') {
			return amps > element.limit + AMPS_LEAST + element.limit * 1e-9 ? { by: (amps - element.limit) * Math.max(element.ohms, 1), to: 'limiting' } : undefined;
		}
		const across = baseHalfBoardDcOver(worked.volts, element.plus, element.minus);
		const holds = element.volts - element.ohms * element.limit;
		return across === undefined ? { by: 1, to: 'on' } : across > holds + VOLTS_STEP ? { by: across - holds, to: 'on' } : undefined;
	}
	if (element.is !== 'regulator') {
		return undefined;
	}
	const usable = worked.usable[index];
	const vin = worked.volts.get(element.vin), gnd = worked.volts.get(element.gnd), vout = worked.volts.get(element.vout);
	const amps = worked.amps[index];
	// How far its input is above its ground: with nothing drawn from it, what it would give at most.
	const input = usable && vin !== undefined && gnd !== undefined ? vin - gnd : -Infinity;
	// An enable below its level, or that no source reaches, holds it off: by how far below, in volts.
	const enable = element.enable;
	const enabled = enable ? baseHalfBoardDcOver(worked.volts, enable.node, element.gnd) : undefined;
	const below = !enable ? 0 : enabled === undefined ? enable.volts : Math.max(0, enable.volts - enabled);
	const held = below > VOLTS_STEP;
	// What it holds its output at: its volts, and its share of its input where it follows it (D211).
	const target = element.volts + (element.ratio ?? 0) * Math.max(0, input);
	switch (mode) {
		case 'regulating': {
			// Its input less what it drops at the current it gives: it holds its output while that is not below it.
			const head = input - element.dropoutVolts - element.dropoutOhms * Math.max(0, amps);
			return !usable || held ? { by: held ? below : 1, to: 'off' } : head < target - VOLTS_STEP ? { by: target - head, to: 'dropout' } : undefined;
		}
		case 'dropout': {
			// Its output is its input less its drop: above what it holds, it holds it; with no input, or a current that runs back
			// from its output, it gives nothing.
			if (!usable || held || input <= VOLTS_STEP || amps < -AMPS_LEAST) {
				return { by: held ? below : Math.max(1e-6, -input, -amps * element.dropoutOhms), to: 'off' };
			}
			const out = vout !== undefined && gnd !== undefined ? vout - gnd : -Infinity;
			return out > target + VOLTS_STEP ? { by: out - target, to: 'regulating' } : undefined;
		}
		default: {
			// It gives once its input is above its ground, but not into an output that something holds at its input less what it
			// drops at no current or above, below what it holds, where its current in dropout would run back (D211): as a capacitor
			// on its output holds it at 0 V while its input rises from 0 V through what it drops.
			const back = vin !== undefined && vout !== undefined && worked.volts.same(element.vout, element.vin) && vout - vin >= -element.dropoutVolts - VOLTS_STEP && input < target;
			return !held && !back && input > VOLTS_STEP ? { by: input, to: input >= target ? 'regulating' : 'dropout' } : undefined;
		}
	}
}

/**
 * The structure of the equations of one guess (D192): which nodes a source
 * reaches, which regulators give, the sources that hold a voltage with no
 * resistance (or the two that hold a node at two voltages), the unknowns,
 * and the matrix after its elimination, with each step of the elimination.
 * Nothing here takes a voltage of a source that holds its own through a
 * resistance, or the threshold of a light's piece: those are of the right
 * side, which `solveWith` works out.
 */
function planOf(elements: readonly BaseHalfBoardDcElement[], modes: readonly BaseHalfBoardDcMode[], lines: readonly (readonly ILine[] | undefined)[]): IPlan {
	// Which nodes a source reaches, through what conducts. A regulator conducts once its input and its ground are reached
	// without it, in one island, and one may feed another.
	const reached = new Joined();
	const usable = elements.map(() => false);
	elements.forEach((element, index) => {
		if (element.is === 'resistor') {
			reached.join(element.a, element.b);
		} else if (element.is === 'source' && modes[index] !== 'limiting') {
			// A source that gives its limit is a current of its own, which joins nothing (D244): what it feeds is reached through what
			// it feeds into.
			reached.join(element.plus, element.minus);
		}
	});
	/** The line of the piece a light is on, or nothing for a light that is off. */
	const lineOf = (index: number) => {
		const mode = modes[index];
		return typeof mode === 'number' ? lines[index]?.[mode] : undefined;
	};
	elements.forEach((element, index) => {
		if (element.is === 'light' && lineOf(index)) {
			reached.join(element.a, element.k);
		}
	});
	// An island of what conducts is reached where it holds the ground or a source's reference (D234): a supply holds its pins
	// over its own pin at 0 V, so no current goes from one supply to another but where something joins them.
	const anchors = elements.flatMap(element => element.is === 'source' && element.reference ? [element.minus] : []);
	const grounded = (node: string) => {
		const root = reached.root(node);
		return root === reached.root(BASEHALF_BOARD_GROUND) || anchors.some(anchor => reached.root(anchor) === root);
	};
	// A regulator with two of its pins on one node does nothing.
	const whole = (element: BaseHalfBoardDcElement) => element.is !== 'regulator' || (element.vin !== element.gnd && element.vin !== element.vout && element.gnd !== element.vout);
	// One that gives nothing still takes a little from its input, as on the desk (D195): a resistance of OFF_OHMS from its input
	// to its ground, by which its input has a voltage, so that a diode before it, which nothing else draws through, conducts.
	elements.forEach((element, index) => {
		if (element.is === 'regulator' && modes[index] === 'off' && whole(element)) {
			reached.join(element.vin, element.gnd);
		}
	});
	for (let more = true; more;) {
		more = false;
		elements.forEach((element, index) => {
			if (element.is === 'regulator' && whole(element) && !usable[index] && modes[index] !== 'off'
				&& reached.same(element.vin, element.gnd) && grounded(element.vin)) {
				usable[index] = true;
				reached.join(element.vout, modes[index] === 'regulating' ? element.gnd : element.vin);
				more = true;
			}
		});
	}
	// The usable regulators of which only the ground was missing are said so for the guess of their piece.
	elements.forEach((element, index) => {
		if (element.is === 'regulator' && modes[index] === 'off') {
			usable[index] = whole(element) && reached.same(element.vin, element.gnd) && grounded(element.vin);
		}
	});
	// Each island's reference: the ground where it holds it, and the first reference of a source in it otherwise.
	const references = new Set<string>();
	const referenced = new Set<string>([reached.root(BASEHALF_BOARD_GROUND)]);
	for (const anchor of anchors) {
		const root = reached.root(anchor);
		if (!referenced.has(root)) {
			referenced.add(root);
			references.add(anchor);
		}
	}
	const none = { elements, usable, nodes: new Map<string, number>(), references, islands: new Map<string, number>(), branch: [], size: 0, right: new Uint8Array(0), row: new Int32Array(0), at: new Int32Array(0), upper: undefined, swapped: new Int32Array(0), starts: new Int32Array(0), rows: new Int32Array(0), factors: new Float64Array(0), scratch: { right: new Float64Array(0), values: new Float64Array(0) } };

	// The sources that hold a voltage with no resistance: one that holds what others hold already adds nothing, and one
	// that would hold a node at another voltage is a conflict.
	const held = new Joined();
	const holder = new Map<string, number>();
	const branch: (number | undefined)[] = elements.map(() => undefined);
	let branches = 0;
	for (let index = 0; index < elements.length; index++) {
		const element = elements[index];
		let plus: string, minus: string, volts: number;
		if (element.is === 'source' && element.ohms === 0 && modes[index] !== 'limiting' && grounded(element.plus)) {
			[plus, minus, volts] = [element.plus, element.minus, element.volts];
		} else if (element.is === 'regulator' && usable[index] && modes[index] === 'regulating' && element.ratio) {
			// One whose output follows its input holds no voltage of its own: its current is an unknown all the same (D211).
			branch[index] = branches++;
			continue;
		} else if (element.is === 'regulator' && usable[index] && modes[index] === 'regulating') {
			[plus, minus, volts] = [element.vout, element.gnd, element.volts];
		} else if (element.is === 'regulator' && usable[index] && modes[index] === 'dropout' && element.dropoutOhms === 0) {
			[plus, minus, volts] = [element.vin, element.vout, element.dropoutVolts];
		} else if (element.is === 'regulator' && usable[index] && modes[index] === 'dropout') {
			// In dropout it is a resistance from its input to its output, which holds no voltage of its own: its current is an
			// unknown all the same.
			branch[index] = branches++;
			continue;
		} else {
			continue;
		}
		if (held.same(plus, minus)) {
			const already = held.over(plus) - held.over(minus);
			if (Math.abs(already - volts) > VOLTS_STEP) {
				const first = holder.get(plus) ?? holder.get(minus) ?? index;
				return { ...none, problem: { is: 'conflict', node: element.is === 'regulator' ? element.vout : plus, first, second: index, volts: [already, volts] } };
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
	const islands = new Map<string, number>();
	const islandOf = new Map<string, number>();
	const add = (node: string) => {
		if (islands.has(node) || !grounded(node)) {
			return;
		}
		const root = reached.root(node);
		let island = islandOf.get(root);
		if (island === undefined) {
			island = islandOf.size;
			islandOf.set(root, island);
		}
		islands.set(node, island);
		if (node !== BASEHALF_BOARD_GROUND && !references.has(node)) {
			nodes.set(node, nodes.size);
		}
	};
	add(BASEHALF_BOARD_GROUND);
	references.forEach(add);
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
	const at = (node: string) => nodes.get(node);
	const stamp = (row: number | undefined, column: number | undefined, value: number) => {
		if (row !== undefined && column !== undefined) {
			matrix[row * size + column] += value;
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
				if (modes[index] === 'limiting') {
					// Its limit is on the right side alone (D244).
					break;
				}
				if (branch[index] !== undefined) {
					// The current J that leaves `plus` into the source, and its voltage.
					const row = nodes.size + branch[index]!;
					stamp(at(element.plus), row, 1);
					stamp(at(element.minus), row, -1);
					stamp(row, at(element.plus), 1);
					stamp(row, at(element.minus), -1);
				} else if (element.ohms > 0) {
					// Through its resistance: a conductance, and the current it would give into a short.
					conduct(element.plus, element.minus, 1 / element.ohms);
				}
				break;
			case 'light': {
				// On a piece, the line of that piece: a voltage at no current and a resistance.
				const line = lineOf(index);
				if (line && element.a !== element.k) {
					conduct(element.a, element.k, 1 / line.ohms);
				}
				break;
			}
			case 'regulator':
				if (modes[index] === 'off' && whole(element)) {
					conduct(element.vin, element.gnd, 1 / OFF_OHMS);
				}
				if (usable[index] && modes[index] !== 'off' && branch[index] !== undefined) {
					// The current J that leaves `vout` into it comes out of `vin`: it gives -J.
					const row = nodes.size + branch[index]!;
					stamp(at(element.vout), row, 1);
					stamp(at(element.vin), row, -1);
					if (modes[index] === 'regulating') {
						stamp(row, at(element.vout), 1);
						stamp(row, at(element.gnd), -1);
						// Its output over its ground less its share of its input over its ground is its volts (D211).
						if (element.ratio) {
							stamp(row, at(element.vin), -element.ratio);
							stamp(row, at(element.gnd), element.ratio);
						}
					} else {
						// In dropout its input less its output is what it drops at no current and its resistance times what it gives, -J.
						stamp(row, at(element.vin), 1);
						stamp(row, at(element.vout), -1);
						stamp(row, row, element.dropoutOhms);
					}
				}
				break;
		}
	});
	// What each element puts on the right side, and where its ends are among the unknowns.
	const right = new Uint8Array(elements.length);
	const row = new Int32Array(elements.length).fill(-1);
	const ends = new Int32Array(elements.length * 3).fill(AT_NONE);
	const place = (index: number, end: number, node: string) => {
		ends[index * 3 + end] = node === BASEHALF_BOARD_GROUND || references.has(node) ? AT_GROUND : nodes.get(node) ?? AT_NONE;
	};
	elements.forEach((element, index) => {
		if (branch[index] !== undefined) {
			row[index] = nodes.size + branch[index]!;
		}
		switch (element.is) {
			case 'resistor':
				place(index, 0, element.a);
				place(index, 1, element.b);
				break;
			case 'source':
				place(index, 0, element.plus);
				place(index, 1, element.minus);
				right[index] = modes[index] === 'limiting' ? RIGHT_LIMIT : branch[index] !== undefined ? RIGHT_HOLDS : element.ohms > 0 ? RIGHT_GIVES : RIGHT_NONE;
				break;
			case 'light':
				place(index, 0, element.a);
				place(index, 1, element.k);
				right[index] = lineOf(index) && element.a !== element.k ? RIGHT_LINE : RIGHT_NONE;
				break;
			case 'regulator':
				place(index, 0, element.vin);
				place(index, 1, element.gnd);
				place(index, 2, element.vout);
				right[index] = usable[index] && modes[index] !== 'off' ? RIGHT_REGULATOR : RIGHT_NONE;
				break;
		}
	});
	return { elements, usable, nodes, references, islands, branch, size, right, row, at: ends, ...eliminate(matrix, size), scratch: { right: new Float64Array(size), values: new Float64Array(size) } };
}

/**
 * Solves the equations of one guess by its plan: the voltages of the nodes a
 * source reaches, and each element's current; or the two sources that hold a
 * node at two voltages. The right side is built element by element, and
 * taken through the steps of the elimination, in the order a whole solve
 * takes them.
 */
function solveWith(plan: IPlan, elements: readonly BaseHalfBoardDcElement[], modes: readonly BaseHalfBoardDcMode[], lines: readonly (readonly ILine[] | undefined)[]): IWorked | { readonly problem: BaseHalfBoardDcProblem } {
	if (plan.problem) {
		return { problem: plan.problem };
	}
	const { usable, nodes, size, upper, row, at } = plan;
	if (!upper) {
		return { problem: { is: 'unsettled', elements: [] } };
	}
	const right = plan.scratch.right.fill(0);
	/** Adds a current that an element gives into the node at a place among the unknowns, where it is one. */
	const give = (place: number, amps: number) => {
		if (place >= 0) {
			right[place] += amps;
		}
	};
	for (let index = 0; index < elements.length; index++) {
		const element = elements[index];
		switch (plan.right[index]) {
			case RIGHT_HOLDS:
				right[row[index]] = (element as Extract<BaseHalfBoardDcElement, { is: 'source' }>).volts;
				break;
			case RIGHT_GIVES: {
				const source = element as Extract<BaseHalfBoardDcElement, { is: 'source' }>;
				give(at[index * 3], source.volts / source.ohms);
				give(at[index * 3 + 1], -source.volts / source.ohms);
				break;
			}
			case RIGHT_LIMIT: {
				// A source at its limit gives it out of its plus and takes it back at its minus (D244).
				const limit = (element as Extract<BaseHalfBoardDcElement, { is: 'source' }>).limit!;
				give(at[index * 3], limit);
				give(at[index * 3 + 1], -limit);
				break;
			}
			case RIGHT_LINE: {
				const line = lines[index]![modes[index] as number];
				give(at[index * 3], line.threshold / line.ohms);
				give(at[index * 3 + 1], -line.threshold / line.ohms);
				break;
			}
			case RIGHT_REGULATOR: {
				// Its own current, from its input to its ground.
				const regulator = element as Extract<BaseHalfBoardDcElement, { is: 'regulator' }>;
				give(at[index * 3], -regulator.quiescent);
				give(at[index * 3 + 1], regulator.quiescent);
				if (row[index] >= 0 && modes[index] === 'regulating') {
					right[row[index]] = regulator.volts;
				} else if (row[index] >= 0 && modes[index] === 'dropout') {
					right[row[index]] = regulator.dropoutVolts;
				}
				break;
			}
		}
	}
	// The right side through the steps of the elimination, and the unknowns from the last row up.
	const { swapped, starts, rows, factors } = plan;
	for (let pivot = 0; pivot < size; pivot++) {
		const best = swapped[pivot];
		if (best !== pivot) {
			const swap = right[pivot];
			right[pivot] = right[best];
			right[best] = swap;
		}
		for (let step = starts[pivot]; step < starts[pivot + 1]; step++) {
			right[rows[step]] -= factors[step] * right[pivot];
		}
	}
	const values = plan.scratch.values;
	for (let line = size - 1; line >= 0; line--) {
		let sum = right[line];
		for (let column = line + 1; column < size; column++) {
			sum -= upper[line * size + column] * values[column];
		}
		values[line] = sum / upper[line * size + line];
	}

	// The voltages of the nodes, to a thousand-millionth of a volt, and the current of each element by them.
	const rounded = new Float64Array(nodes.size);
	for (let index = 0; index < nodes.size; index++) {
		rounded[index] = Math.round(values[index] * STEPS_A_VOLT) / STEPS_A_VOLT;
	}
	const voltage = (place: number) => place >= 0 ? rounded[place] : place === AT_GROUND ? 0 : undefined;
	const amps = new Array<number>(elements.length);
	for (let index = 0; index < elements.length; index++) {
		const element = elements[index];
		let value = 0;
		switch (element.is) {
			case 'resistor': {
				const a = voltage(at[index * 3]), b = voltage(at[index * 3 + 1]);
				value = a !== undefined && b !== undefined && element.a !== element.b ? (a - b) / element.ohms : 0;
				break;
			}
			case 'source': {
				const plus = voltage(at[index * 3]), minus = voltage(at[index * 3 + 1]);
				value = modes[index] === 'limiting' ? element.limit! : row[index] >= 0 ? -values[row[index]]
					: element.ohms > 0 && plus !== undefined && minus !== undefined ? (element.volts - (plus - minus)) / element.ohms : 0;
				break;
			}
			case 'light': {
				const a = voltage(at[index * 3]), k = voltage(at[index * 3 + 1]);
				const mode = modes[index];
				const line = typeof mode === 'number' ? lines[index]?.[mode] : undefined;
				value = line && a !== undefined && k !== undefined && element.a !== element.k ? (a - k - line.threshold) / line.ohms : 0;
				break;
			}
			case 'regulator':
				value = row[index] >= 0 ? -values[row[index]] : 0;
				break;
		}
		amps[index] = Math.abs(value) < AMPS_LEAST ? 0 : value;
	}
	return { volts: new SolvedVolts(nodes, rounded, plan.references, plan.islands), amps, usable };
}

/**
 * How a circuit at rest answers currents drawn at its ports (D204): with each
 * element on the piece its solve found and every source at 0, the voltage of
 * each node and the current of each element for one ampere drawn out of a
 * port's first node and given back at its second, port by port. A circuit is
 * linear on its pieces, so what a capacitor carries changes every voltage and
 * current of the state by these in proportion. It is worked out by the plan
 * the solve was worked out by: the same equations, with only their right
 * side new. A port with a node that no source reaches has no answer, since
 * no current can come out of such a node but through the port itself.
 */
export interface IBaseHalfBoardDcResponse {
	/** The place of each node among the entries of `volts`, as the solve's unknowns have them; the ground is 0 and has none. */
	readonly nodes: ReadonlyMap<string, number>;
	/** For each port, the voltage of each node for one ampere drawn: nothing for a port with a node no source reaches. */
	readonly volts: readonly (Float64Array | undefined)[];
	/** For each port, the current of each element for one ampere drawn, as the solve's currents are written. */
	readonly amps: readonly (Float64Array | undefined)[];
}

/** The answer of a solved circuit to one ampere drawn at each of its ports, or nothing where its equations have no single answer. */
export function baseHalfBoardDcResponse(elements: readonly BaseHalfBoardDcElement[], solution: IBaseHalfBoardDcSolution, ports: readonly (readonly [string, string])[]): IBaseHalfBoardDcResponse | undefined {
	const lines = elements.map(element => element.is === 'light' ? linesOf(element.curve) : undefined);
	const plan = (solution.plan as IPlan | undefined) ?? planOf(elements, solution.modes, lines);
	if (plan.problem || !plan.upper) {
		return undefined;
	}
	const { nodes, size, upper, row, at, swapped, starts, rows, factors } = plan;
	const modes = solution.modes;
	const placeOf = (node: string) => node === BASEHALF_BOARD_GROUND || plan.references.has(node) ? AT_GROUND : nodes.get(node) ?? AT_NONE;
	const volts: (Float64Array | undefined)[] = [];
	const amps: (Float64Array | undefined)[] = [];
	for (const [from, to] of ports) {
		const p = placeOf(from), m = placeOf(to);
		// A port between two islands takes no current: nothing brings it back (D234).
		if (p === AT_NONE || m === AT_NONE || plan.islands.get(from) !== plan.islands.get(to)) {
			volts.push(undefined);
			amps.push(undefined);
			continue;
		}
		// One ampere out of the first node and into the second; the voltages the sources hold are 0.
		const right = new Float64Array(size);
		if (p >= 0) {
			right[p] -= 1;
		}
		if (m >= 0) {
			right[m] += 1;
		}
		for (let pivot = 0; pivot < size; pivot++) {
			const best = swapped[pivot];
			if (best !== pivot) {
				const swap = right[pivot];
				right[pivot] = right[best];
				right[best] = swap;
			}
			for (let step = starts[pivot]; step < starts[pivot + 1]; step++) {
				right[rows[step]] -= factors[step] * right[pivot];
			}
		}
		const values = new Float64Array(size);
		for (let line = size - 1; line >= 0; line--) {
			let sum = right[line];
			for (let column = line + 1; column < size; column++) {
				sum -= upper[line * size + column] * values[column];
			}
			values[line] = sum / upper[line * size + line];
		}
		const voltage = (place: number) => place >= 0 ? values[place] : 0;
		const current = new Float64Array(elements.length);
		for (let index = 0; index < elements.length; index++) {
			const element = elements[index];
			const a = at[index * 3], b = at[index * 3 + 1];
			switch (element.is) {
				case 'resistor':
					current[index] = a !== AT_NONE && b !== AT_NONE && element.a !== element.b ? (voltage(a) - voltage(b)) / element.ohms : 0;
					break;
				case 'source':
					// One at its limit gives its limit whatever is drawn (D244).
					current[index] = modes[index] === 'limiting' ? 0 : row[index] >= 0 ? -values[row[index]] : element.ohms > 0 && a !== AT_NONE && b !== AT_NONE ? -(voltage(a) - voltage(b)) / element.ohms : 0;
					break;
				case 'light': {
					const mode = modes[index];
					const line = typeof mode === 'number' ? lines[index]?.[mode] : undefined;
					current[index] = line && a !== AT_NONE && b !== AT_NONE && element.a !== element.k ? (voltage(a) - voltage(b)) / line.ohms : 0;
					break;
				}
				case 'regulator':
					current[index] = row[index] >= 0 ? -values[row[index]] : 0;
					break;
			}
		}
		volts.push(values.slice(0, nodes.size));
		amps.push(current);
	}
	return { nodes, volts, amps };
}

/**
 * How a circuit at rest answers a volt more in each of some of its sources
 * (D206): with each element on the piece its solve found and every other
 * source at 0, the voltage of each node and the current of each element for
 * one volt more in the source, source by source. A winding is a source in
 * its row, of its turning and its resistance, so this is what the voltage
 * across its inductance does to the state: a winding's current is the
 * negative of its source's, which gives its current out of its first node.
 * Worked out by the plan the solve was worked out by, as a response to a
 * current drawn is. A source with a node that no source reaches, or that
 * holds what another holds already, has no answer: its way is open.
 */
export function baseHalfBoardDcSourceResponse(elements: readonly BaseHalfBoardDcElement[], solution: IBaseHalfBoardDcSolution, sources: readonly number[]): IBaseHalfBoardDcResponse | undefined {
	const lines = elements.map(element => element.is === 'light' ? linesOf(element.curve) : undefined);
	const plan = (solution.plan as IPlan | undefined) ?? planOf(elements, solution.modes, lines);
	if (plan.problem || !plan.upper) {
		return undefined;
	}
	const { nodes, size, upper, row, at, swapped, starts, rows, factors } = plan;
	const modes = solution.modes;
	const volts: (Float64Array | undefined)[] = [];
	const amps: (Float64Array | undefined)[] = [];
	for (const source of sources) {
		const element = elements[source];
		const p = at[source * 3], m = at[source * 3 + 1];
		const holds = row[source] >= 0;
		if (element?.is !== 'source' || p === AT_NONE || m === AT_NONE || (!holds && !(element.ohms > 0)) || plan.right[source] === RIGHT_NONE || plan.right[source] === RIGHT_LIMIT) {
			volts.push(undefined);
			amps.push(undefined);
			continue;
		}
		// A volt more: in the row of a source that holds its voltage, or, through its resistance, the current it gives into a short.
		const right = new Float64Array(size);
		if (holds) {
			right[row[source]] = 1;
		} else {
			if (p >= 0) {
				right[p] += 1 / element.ohms;
			}
			if (m >= 0) {
				right[m] -= 1 / element.ohms;
			}
		}
		for (let pivot = 0; pivot < size; pivot++) {
			const best = swapped[pivot];
			if (best !== pivot) {
				const swap = right[pivot];
				right[pivot] = right[best];
				right[best] = swap;
			}
			for (let step = starts[pivot]; step < starts[pivot + 1]; step++) {
				right[rows[step]] -= factors[step] * right[pivot];
			}
		}
		const values = new Float64Array(size);
		for (let line = size - 1; line >= 0; line--) {
			let sum = right[line];
			for (let column = line + 1; column < size; column++) {
				sum -= upper[line * size + column] * values[column];
			}
			values[line] = sum / upper[line * size + line];
		}
		const voltage = (place: number) => place >= 0 ? values[place] : 0;
		const current = new Float64Array(elements.length);
		for (let index = 0; index < elements.length; index++) {
			const each = elements[index];
			const a = at[index * 3], b = at[index * 3 + 1];
			switch (each.is) {
				case 'resistor':
					current[index] = a !== AT_NONE && b !== AT_NONE && each.a !== each.b ? (voltage(a) - voltage(b)) / each.ohms : 0;
					break;
				case 'source': {
					// The source raised gives its volt more through its resistance; every other is at 0.
					const own = index === source ? 1 : 0;
					current[index] = modes[index] === 'limiting' ? 0 : row[index] >= 0 ? -values[row[index]] : each.ohms > 0 && a !== AT_NONE && b !== AT_NONE ? (own - (voltage(a) - voltage(b))) / each.ohms : 0;
					break;
				}
				case 'light': {
					const mode = modes[index];
					const line = typeof mode === 'number' ? lines[index]?.[mode] : undefined;
					current[index] = line && a !== AT_NONE && b !== AT_NONE && each.a !== each.k ? (voltage(a) - voltage(b)) / line.ohms : 0;
					break;
				}
				case 'regulator':
					current[index] = row[index] >= 0 ? -values[row[index]] : 0;
					break;
			}
		}
		volts.push(values.slice(0, nodes.size));
		amps.push(current);
	}
	return { nodes, volts, amps };
}

/**
 * Eliminates a square set of linear equations, written row by row, with the
 * largest pivot of each column, and keeps each step: for each pivot the row
 * it was swapped with, and each row below it less a factor of its row. The
 * matrix after it is upper triangular. Nothing when it has no single answer.
 * The equations of a circuit are sparse: a row of zeros below a pivot is
 * passed over.
 */
function eliminate(matrix: Float64Array, size: number): Pick<IPlan, 'upper' | 'swapped' | 'starts' | 'rows' | 'factors'> {
	let scale = 0;
	for (let index = 0; index < matrix.length; index++) {
		scale = Math.max(scale, Math.abs(matrix[index]));
	}
	const least = Math.max(scale, 1) * 1e-13;
	const columns: number[] = [];
	const swapped = new Int32Array(size);
	const starts = new Int32Array(size + 1);
	const rows: number[] = [];
	const factors: number[] = [];
	for (let pivot = 0; pivot < size; pivot++) {
		let best = pivot;
		for (let row = pivot + 1; row < size; row++) {
			if (Math.abs(matrix[row * size + pivot]) > Math.abs(matrix[best * size + pivot])) {
				best = row;
			}
		}
		if (!(Math.abs(matrix[best * size + pivot]) > least)) {
			return { upper: undefined, swapped, starts, rows: new Int32Array(0), factors: new Float64Array(0) };
		}
		swapped[pivot] = best;
		starts[pivot] = rows.length;
		if (best !== pivot) {
			for (let column = 0; column < size; column++) {
				const swap = matrix[pivot * size + column];
				matrix[pivot * size + column] = matrix[best * size + column];
				matrix[best * size + column] = swap;
			}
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
			rows.push(row);
			factors.push(factor);
		}
	}
	starts[size] = rows.length;
	return { upper: matrix, swapped, starts, rows: Int32Array.from(rows), factors: Float64Array.from(factors) };
}
