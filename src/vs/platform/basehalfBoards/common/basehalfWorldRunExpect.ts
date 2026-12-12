/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import type { BaseHalfBoardRunFindingKind } from './basehalfBoardCircuit.js';
import type { BaseHalfWorldRunFindingKind, IBaseHalfWorldRunBoard, IBaseHalfWorldRunner } from './basehalfWorldRun.js';

/**
 * What a run of a world is expected to do (docs/specs/world-running.md,
 * "What a run is expected to do", D249): the request's `expect`, each a
 * quantity the report gives, a bound, and a time, as a test bench checks a
 * machine from outside it. A world or a board file says what exists and
 * never what happens, so what is expected is given beside the presses that
 * drive the machine. The run looks at each quantity at each millisecond of
 * its time, and the report says whether it held, and the moment and the
 * value that decided it.
 */

/** The most expectations a request gives. */
export const BASEHALF_WORLD_EXPECT_MOST = 200;

/** The quantities an expectation reads, each by the field that names it. */
const QUANTITIES = ['joint', 'object', 'touch', 'current', 'net', 'sense', 'finding'] as const;
type Quantity = typeof QUANTITIES[number];

/** What an object's place is read as: where the centre of its mass stands, in millimetres, and how far it turned from the start, in degrees. */
const PLACES = ['x', 'y', 'z', 'turned'] as const;
type Place = typeof PLACES[number];

const BOUNDS = ['above', 'below', 'within', 'is'] as const;

/** The fields of an expectation. */
const FIELDS: readonly string[] = [...QUANTITIES, 'of', 'where', ...BOUNDS, 'at', 'from', 'to', 'by'];

/** The states of a quantity that `is` takes; a quantity without any takes a bound of numbers alone. */
const STATES: Readonly<Record<Quantity, readonly string[]>> = { joint: [], object: [], touch: ['touching', 'apart'], current: [], net: ['high', 'low'], sense: ['closed', 'open'], finding: ['present', 'absent'] };

/**
 * Every kind of finding a run makes, of the world and of a board: an
 * expectation of a kind the run never makes would hold whatever the machine
 * did, so a kind that is none of these is refused. The record lists each
 * kind of the two types, so a kind added to either is added here.
 */
const FINDING_KINDS: Readonly<Record<BaseHalfWorldRunFindingKind | BaseHalfBoardRunFindingKind, true>> = {
	'stalled': true, 'lost steps': true, 'over rating': true, 'unphysical': true,
	'conflict': true, 'floating': true, 'no power': true, 'unknown': true, 'no resistor': true, 'unsettled': true, 'no pull-up': true,
	'not on the bus': true, 'same address': true, 'dim': true, 'low supply': true, 'no pull-down': true, 'too hot': true, 'no answer': true,
	'wrong mode': true, 'no flash': true, 'stopped': true
};

/** The steps of the run in a second: its times are whole milliseconds. */
const STEPS_A_SECOND = 1000;

/** An expectation as the request gives it, read. Its times are in steps of the run, whole milliseconds. */
export interface IBaseHalfWorldExpectation {
	/** The expectation as the request gave it, which the report says again. */
	readonly given: Readonly<Record<string, unknown>>;
	readonly quantity: Quantity;
	/** The joint, the object, the part, the net, the sense, or the kind of finding; of a touch, its first object. */
	readonly name: string;
	/** The two objects of a touch. */
	readonly pair?: readonly [string, string];
	readonly of?: Place;
	readonly where?: string;
	readonly above?: number;
	readonly below?: number;
	readonly within?: readonly [number, number];
	readonly is?: string;
	/** The first and the last step of its time, both included. */
	readonly from: number;
	readonly to: number;
	/** Whether it holds where it holds at some step of its time (`by`), rather than at each (`at`, or `from` and `to`). */
	readonly once: boolean;
}

/** What the report says of an expectation (D249): it as the request gave it, whether it held, and the moment and the value that decided it. */
export type IBaseHalfWorldRunExpected = Readonly<Record<string, unknown>> & {
	readonly result: 'held' | 'failed' | 'undecided';
	readonly when?: number;
	readonly value?: number | string;
};

/** Whether a number is a time of the run, a whole number of milliseconds from 0 to its end; its step where it is. */
function stepOf(value: unknown, time: number): number | undefined {
	if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > time + 1e-9) {
		return undefined;
	}
	const step = Math.round(value * STEPS_A_SECOND);
	return Math.abs(value * STEPS_A_SECOND - step) < 1e-6 ? step : undefined;
}

/**
 * Reads the request's `expect` (D249): each expectation's fields, its
 * quantity, its bound, and its time, against a run of `time` seconds. What
 * is wrong is said in words that name the expectation by its place. The
 * names it gives are held against the world and its boards when the run
 * starts ({@link startBaseHalfWorldExpect}).
 */
export function readBaseHalfWorldExpectations(field: unknown, time: number): { readonly expectations: readonly IBaseHalfWorldExpectation[]; readonly problem?: undefined } | { readonly expectations?: undefined; readonly problem: string } {
	if (field === undefined) {
		return { expectations: [] };
	}
	if (!Array.isArray(field) || field.length === 0 || field.length > BASEHALF_WORLD_EXPECT_MOST) {
		return { problem: `"expect" is a list of what the machine is expected to do, ${BASEHALF_WORLD_EXPECT_MOST} at most, each a quantity the report gives ("joint", "object" with "of", "touch", "current", "net", "sense", or "finding"), a bound ("above", "below", "within", or "is"), and a time ("at"; "from" and "to"; or "by"): [{"joint": "z", "above": 39.9, "from": 0.8}].` };
	}
	const end = Math.floor(time * STEPS_A_SECOND + 1e-6);
	const expectations: IBaseHalfWorldExpectation[] = [];
	for (const [index, entry] of field.entries()) {
		const name = `expect[${index}]`;
		if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
			return { problem: `${name} is an expectation in braces, a quantity, a bound, and a time: {"joint": "z", "above": 39.9, "from": 0.8}.` };
		}
		const fields = entry as Record<string, unknown>;
		const unknown = Object.keys(fields).find(key => !FIELDS.includes(key));
		if (unknown !== undefined) {
			return { problem: `${name}: "${unknown}" is no field of an expectation. Its fields are ${FIELDS.map(key => `"${key}"`).join(', ')}.` };
		}
		const named = QUANTITIES.filter(key => fields[key] !== undefined);
		if (named.length !== 1) {
			return { problem: `${name} names ${named.length === 0 ? 'no quantity' : `two quantities, ${named.map(key => `"${key}"`).join(' and ')}`}: it reads one, a "joint" by its parameter, an "object" that lies loose with "of", two objects that "touch", a part's "current" as "pcb.J2", a "net" as "pcb.VM", a "sense" by its part as "pcb.J4", or a kind of "finding".` };
		}
		const quantity = named[0];
		const pair = fields['touch'];
		if (quantity === 'touch' && !(Array.isArray(pair) && pair.length === 2 && pair.every(each => typeof each === 'string' && each.length > 0) && pair[0] !== pair[1])) {
			return { problem: `${name}: "touch" names two objects of the world, whose bodies touch or are apart: ["rearWheel", "floor"].` };
		}
		const what = quantity === 'touch' ? (pair as string[])[0] : fields[quantity];
		if (typeof what !== 'string' || what.length === 0) {
			return { problem: `${name}: "${quantity}" is a name in quotes.` };
		}
		if ((quantity === 'current' || quantity === 'net') && !/^[^.]+\.[^.]/.test(what)) {
			return { problem: `${name}: "${quantity}" names a ${quantity === 'current' ? 'part' : 'net'} of a board with the board's object before it, as "${quantity === 'current' ? 'pcb.J2' : 'pcb.VM'}".` };
		}
		const of = fields['of'];
		if (quantity === 'object' ? !PLACES.includes(of as Place) : of !== undefined) {
			return {
				problem: quantity === 'object'
					? `${name}: "of" says what of the object is read: ${PLACES.map(each => `"${each}"`).join(', ')}, the place of the centre of its mass in millimetres, or the degrees it turned by from the start.`
					: `${name}: "of" goes with an "object" alone.`
			};
		}
		const where = fields['where'];
		if (where !== undefined && (quantity !== 'finding' || typeof where !== 'string' || where.length === 0)) {
			return { problem: quantity !== 'finding' ? `${name}: "where" goes with a "finding" alone.` : `${name}: "where" is the place of the finding as the report gives it, in quotes, as "pcb.J2".` };
		}
		const bounds = BOUNDS.filter(key => fields[key] !== undefined);
		if (bounds.length !== 1) {
			return { problem: `${name} gives ${bounds.length === 0 ? 'no bound' : `${bounds.map(key => `"${key}"`).join(' and ')}`}: it gives one, "above" a number, "below" a number, "within" the least and the most, or "is" a state${STATES[quantity].length > 0 ? `, which of a ${quantity} is ${STATES[quantity].map(each => `"${each}"`).join(' or ')}` : ''}.` };
		}
		const bound = bounds[0];
		const value = fields[bound];
		if (bound === 'is') {
			if (typeof value !== 'string' || !STATES[quantity].includes(value)) {
				return { problem: STATES[quantity].length > 0 ? `${name}: "is" of a ${quantity} is ${STATES[quantity].map(each => `"${each}"`).join(' or ')}.` : `${name}: a ${quantity} has a number, which "above", "below", or "within" bounds, and no state that "is" says.` };
			}
		} else if (quantity === 'finding') {
			return { problem: `${name}: a finding is "present" or "absent", which "is" says, and has no number to bound.` };
		} else if (bound === 'within') {
			if (!Array.isArray(value) || value.length !== 2 || !value.every(each => typeof each === 'number' && Number.isFinite(each)) || value[0] > value[1]) {
				return { problem: `${name}: "within" is the least and the most the quantity may be, two numbers, the least first: [88, 92].` };
			}
		} else if (typeof value !== 'number' || !Number.isFinite(value)) {
			return { problem: `${name}: "${bound}" is a number.` };
		}
		if (quantity === 'finding' && !Object.hasOwn(FINDING_KINDS, what)) {
			return { problem: `${name}: "${what}" is no kind of finding the run makes. The kinds are ${Object.keys(FINDING_KINDS).map(kind => `"${kind}"`).join(', ')}.` };
		}
		// Its time: a moment; throughout, from and to; or once, by.
		const times = (['at', 'from', 'to', 'by'] as const).filter(key => fields[key] !== undefined);
		if (fields['at'] !== undefined && times.length > 1) {
			return { problem: `${name}: "at" is a moment of its own, and goes without "from", "to", and "by".` };
		}
		if (fields['to'] !== undefined && fields['by'] !== undefined) {
			return { problem: `${name}: "to" ends a time it holds throughout, and "by" one in which it holds once; give one of the two.` };
		}
		const steps = new Map<string, number>();
		for (const key of times) {
			const step = stepOf(fields[key], time);
			if (step === undefined) {
				return { problem: `${name}: "${key}" is a time of the run in seconds, a whole number of milliseconds from 0 to the time of the run, ${time}.` };
			}
			steps.set(key, step);
		}
		const from = steps.get('at') ?? steps.get('from') ?? 0;
		const to = steps.get('at') ?? steps.get('by') ?? steps.get('to') ?? end;
		if (to < from) {
			return { problem: `${name}: "${fields['by'] !== undefined ? 'by' : 'to'}" comes before "from".` };
		}
		if (quantity === 'current' && to === 0) {
			return { problem: `${name}: a current is its mean over the millisecond that ends at its moment, and the first ends at 0.001 s: its time is not 0 alone.` };
		}
		if (quantity === 'touch' && to === 0) {
			return { problem: `${name}: what touches is what the physics finds after each of its steps, and the first ends at 0.001 s: its time is not 0 alone.` };
		}
		expectations.push({
			given: fields, quantity, name: what,
			...quantity === 'touch' ? { pair: [(pair as string[])[0], (pair as string[])[1]] as const } : {},
			...of !== undefined ? { of: of as Place } : {},
			...where !== undefined ? { where: where as string } : {},
			...bound === 'within' ? { within: [(value as number[])[0], (value as number[])[1]] as const } : { [bound]: value },
			from: quantity === 'current' || quantity === 'touch' ? Math.max(1, from) : from, to, once: fields['by'] !== undefined
		});
	}
	return { expectations };
}

/** A finding of the run, of the world or of a board, with its place as the report gives it: a board's with its object before it. */
export interface IBaseHalfWorldExpectFinding {
	readonly kind: string;
	readonly where: string;
	readonly at: number;
	readonly message: string;
}

/** The run's look at what it is expected to do, as it goes (D249). */
export interface IBaseHalfWorldExpectJudge {
	/** The next step of the run at which a quantity is to be looked at, or nothing where none is. */
	next(): number | undefined;
	/** Looks at each quantity whose time takes the step, the runner advanced to it. */
	look(step: number): void;
	/** What the report says of each expectation, from what was looked at and the findings of the run, which ran for `ran` seconds. */
	results(findings: readonly IBaseHalfWorldExpectFinding[], ran: number): readonly IBaseHalfWorldRunExpected[];
}

/** An expectation as it is looked at: what decided it, and where a bound of numbers is, the moment it came nearest its bound. */
interface IJudged {
	readonly expectation: IBaseHalfWorldExpectation;
	/** The first step it is looked at: a current also the step before its time, from which its mean is taken. */
	readonly first: number;
	decided?: { readonly held: boolean; readonly step: number; readonly value: number | string };
	nearest?: { readonly step: number; readonly value: number; readonly margin: number };
}

function listed(names: readonly string[], none: string): string {
	return names.length === 0 ? none : names.map(name => `"${name}"`).join(', ');
}

/** How far within its bound a number is: less than 0 where it is beyond it. */
function margin(expectation: IBaseHalfWorldExpectation, value: number): number {
	if (expectation.within) {
		return Math.min(value - expectation.within[0], expectation.within[1] - value);
	}
	return expectation.above !== undefined ? value - expectation.above : expectation.below! - value;
}

function holds(expectation: IBaseHalfWorldExpectation, value: number | string | undefined): boolean {
	if (expectation.is !== undefined) {
		return value === expectation.is;
	}
	if (typeof value !== 'number') {
		return false;
	}
	return expectation.within ? value >= expectation.within[0] && value <= expectation.within[1] : expectation.above !== undefined ? value > expectation.above : value < expectation.below!;
}

/** A value as the report gives its quantity. */
function reported(expectation: IBaseHalfWorldExpectation, value: number | string): number | string {
	if (typeof value === 'string') {
		return value;
	}
	switch (expectation.quantity) {
		case 'object':
			return Math.round(value * 1e3) / 1e3 + 0;
		case 'current':
		case 'net':
			return Number(value.toPrecision(4)) + 0;
		default:
			return Math.round(value * 1e6) / 1e6 + 0;
	}
}

/**
 * Starts looking at what a run is expected to do (D249): each name the
 * expectations give is held against the world's joints, its loose bodies,
 * its senses, and its boards' parts and nets, as the runner has them at its
 * start, before it is advanced. A name that is none of them is a problem,
 * said with what there is.
 */
export function startBaseHalfWorldExpect(expectations: readonly IBaseHalfWorldExpectation[], runner: IBaseHalfWorldRunner, boards: readonly IBaseHalfWorldRunBoard[], objects: readonly string[]): { readonly judge: IBaseHalfWorldExpectJudge; readonly problem?: undefined } | { readonly judge?: undefined; readonly problem: string } {
	const joints = [...runner.values().keys()];
	const senses = runner.senses;
	const boardOf = (written: string) => {
		const dot = written.indexOf('.');
		const index = boards.findIndex(board => board.object === written.slice(0, dot));
		return { index, rest: written.slice(dot + 1) };
	};
	for (const [index, expectation] of expectations.entries()) {
		const name = `expect[${index}]`;
		switch (expectation.quantity) {
			case 'joint':
				if (!joints.includes(expectation.name)) {
					return { problem: `${name}: "${expectation.name}" is no joint of the world: its joints are ${listed(joints, 'none')}.` };
				}
				break;
			case 'object':
				if (!runner.loose.includes(expectation.name)) {
					return { problem: `${name}: "${expectation.name}" is no body of the world that lies loose, by its first object: ${listed(runner.loose, 'the world has none')}. A joint's object is read by its joint.` };
				}
				break;
			case 'touch': {
				const other = expectation.pair!.find(each => !objects.includes(each));
				if (other !== undefined) {
					return { problem: `${name}: "${other}" is no object of the world: its objects are ${listed(objects, 'none')}.` };
				}
				break;
			}
			case 'current':
			case 'net': {
				const { index: board, rest } = boardOf(expectation.name);
				if (board < 0) {
					return { problem: `${name}: "${expectation.name}" names no board of the world before its ${expectation.quantity === 'current' ? 'part' : 'net'}: its boards are ${listed(boards.map(each => each.object), 'none')}.` };
				}
				const circuit = boards[board].circuit;
				if (expectation.quantity === 'net' && !circuit.nets.includes(rest)) {
					return { problem: `${name}: "${rest}" is no net of "${boards[board].object}": its nets are ${listed(circuit.nets, 'none')}.` };
				}
				if (expectation.quantity === 'current') {
					if (!circuit.parts.some(part => part.name === rest)) {
						return { problem: `${name}: "${rest}" is no part of "${boards[board].object}": its parts are ${listed(circuit.parts.map(part => part.name), 'none')}.` };
					}
					if (!runner.boards[board].runner.carried()) {
						return { problem: `${name}: the currents of "${boards[board].object}" are not worked out, so "${rest}" has none: a board's currents are worked out where it has a supply and each part's figures, as its own run's "currents" says.` };
					}
				}
				break;
			}
			case 'sense': {
				const now = senses.get(expectation.name);
				if (now === undefined) {
					return { problem: `${name}: "${expectation.name}" is no sense of the run: its senses are ${listed([...senses.keys()], 'none')}.` };
				}
				if ((typeof now === 'boolean') !== (expectation.is !== undefined)) {
					return { problem: typeof now === 'boolean' ? `${name}: "${expectation.name}" is a contact, "closed" or "open", which "is" says.` : `${name}: "${expectation.name}" reads a number, which "above", "below", or "within" bounds.` };
				}
				break;
			}
		}
	}

	const judged: IJudged[] = expectations.map(expectation => ({ expectation, first: expectation.quantity === 'current' ? expectation.from - 1 : expectation.from }));
	const looking = judged.filter(each => each.expectation.quantity !== 'finding');
	/** The next step not yet looked at; and the step at which the run stopped, where it stopped before its time. */
	let cursor = 0;
	let stopped: number | undefined;
	/** What each board's parts carried up to the last step looked at, for the boards whose currents are read: the mean of a step is the difference. */
	const carried = new Map<number, { readonly time: number; readonly charge: ReadonlyMap<string, number> }>();

	const read = (expectation: IBaseHalfWorldExpectation, step: number, values: () => ReadonlyMap<string, number>, means: (board: number) => ReadonlyMap<string, number> | undefined): number | string | undefined => {
		switch (expectation.quantity) {
			case 'joint':
				return values().get(expectation.name);
			case 'object': {
				const place = runner.place(expectation.name);
				if (!place) {
					return undefined;
				}
				return expectation.of === 'turned' ? Math.hypot(...place.turn) : place.centre[PLACES.indexOf(expectation.of!)];
			}
			case 'current': {
				// A motor's is the mean of its winding's current over the step, by which the physics turned it; another part's, what its
				// board's run counts it carried over the step (D194). Either as a size, whichever way it flows.
				const winding = runner.winding(expectation.name);
				if (winding !== undefined) {
					return Math.abs(winding);
				}
				const { index, rest } = boardOf(expectation.name);
				const mean = means(index);
				return mean ? Math.abs(mean.get(rest) ?? 0) : undefined;
			}
			case 'net': {
				const { index, rest } = boardOf(expectation.name);
				const board = runner.boards[index].runner;
				return expectation.is !== undefined ? board.level(rest) : board.volts(rest) ?? 'none';
			}
			case 'sense': {
				const now = runner.senses.get(expectation.name);
				return typeof now === 'boolean' ? (now ? 'closed' : 'open') : now;
			}
			case 'touch':
				return runner.touching(expectation.pair![0], expectation.pair![1]) ? 'touching' : 'apart';
		}
		return undefined;
	};

	const judge: IBaseHalfWorldExpectJudge = {
		next: () => {
			if (stopped !== undefined) {
				return undefined;
			}
			let next: number | undefined;
			for (const each of looking) {
				if (each.decided || each.expectation.to < cursor) {
					continue;
				}
				const step = Math.max(cursor, each.first);
				if (next === undefined || step < next) {
					next = step;
				}
			}
			return next;
		},
		look: step => {
			cursor = step + 1;
			// A run that left physics stops at the step it left it in, and is looked at no further.
			if (runner.time < step / STEPS_A_SECOND - 1e-9) {
				stopped = step;
				return;
			}
			let values: ReadonlyMap<string, number> | undefined;
			const valuesNow = () => values ??= runner.values();
			// Each board's mean currents over the step that ends now, from what its parts carried at the step before (D194).
			const means = new Map<number, ReadonlyMap<string, number> | undefined>();
			const meansOf = (board: number) => {
				if (!means.has(board)) {
					const before = carried.get(board);
					const now = runner.boards[board].runner.carried();
					let mean: Map<string, number> | undefined;
					if (now && before && now.time - before.time > 0) {
						mean = new Map();
						for (const [part, charge] of now.charge) {
							mean.set(part, (charge - (before.charge.get(part) ?? 0)) / (now.time - before.time));
						}
					}
					if (now) {
						carried.set(board, { time: now.time, charge: new Map(now.charge) });
					}
					means.set(board, mean);
				}
				return means.get(board);
			};
			for (const each of looking) {
				const expectation = each.expectation;
				if (each.decided || step < each.first || step > expectation.to) {
					continue;
				}
				if (step < expectation.from) {
					// The step before a current's time, from which its mean over its first step is taken.
					meansOf(boardOf(expectation.name).index);
					continue;
				}
				const value = read(expectation, step, valuesNow, meansOf);
				if (value === undefined) {
					continue;
				}
				const held = holds(expectation, value);
				// A moment decides it, as does the first step that does not hold of a time throughout and the first that holds of one by.
				if (expectation.from === expectation.to || (expectation.once ? held : !held)) {
					each.decided = { held, step, value };
					continue;
				}
				// Where a bound of numbers is, the moment it came nearest to it: the least margin of one that holds throughout, the most
				// of one that is yet to hold.
				if (typeof value === 'number' && expectation.is === undefined) {
					const by = margin(expectation, value);
					if (!each.nearest || (expectation.once ? by > each.nearest.margin : by < each.nearest.margin)) {
						each.nearest = { step, value, margin: by };
					}
				}
			}
		},
		results: (findings, ran) => {
			const ranTo = Math.floor(ran * STEPS_A_SECOND + 1e-6);
			return judged.map(({ expectation, decided, nearest }): IBaseHalfWorldRunExpected => {
				const given = expectation.given;
				const reached = expectation.to <= ranTo && (stopped === undefined || expectation.to < stopped);
				if (expectation.quantity === 'finding') {
					const found = findings.find(finding => finding.kind === expectation.name && (expectation.where === undefined || finding.where === expectation.where)
						&& finding.at >= expectation.from / STEPS_A_SECOND - 1e-9 && finding.at <= expectation.to / STEPS_A_SECOND + 1e-9);
					if (found) {
						return { ...given, result: expectation.is === 'present' ? 'held' : 'failed', when: found.at, value: found.message };
					}
					return { ...given, result: !reached ? 'undecided' : expectation.is === 'absent' ? 'held' : 'failed' };
				}
				if (decided) {
					return { ...given, result: decided.held ? 'held' : 'failed', when: decided.step / STEPS_A_SECOND, value: reported(expectation, decided.value) };
				}
				if (!reached) {
					return { ...given, result: 'undecided' };
				}
				return {
					...given, result: expectation.once ? 'failed' : 'held',
					...nearest ? { when: nearest.step / STEPS_A_SECOND, value: reported(expectation, nearest.value) } : {}
				};
			});
		}
	};
	return { judge };
}
