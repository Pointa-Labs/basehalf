/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfWorldExpressionError, baseHalfWorldExpressionNames, evaluateBaseHalfWorldExpression } from '../../basehalfWorlds/common/basehalfWorldExpressions.js';
import { BaseHalfBoardModel } from './basehalfBoardCircuit.js';
import { BASEHALF_BOARD_AMBIENT, BASEHALF_BOARD_AMBIENT_LEAST, BASEHALF_BOARD_AMBIENT_MOST } from './basehalfBoardRatings.js';
import { BASEHALF_BOARD_CHIP_QUANTITIES, BaseHalfBoardChipQuantity } from './basehalfBoardRegisterMap.js';
import { baseHalfBoardSensorUnit } from './basehalfBoardSensors.js';

/**
 * What a run is given that it does not work out (docs/specs/board-running.md,
 * "The command for agents", D210): each part of a board that reads what the
 * request's `sense` gives it over the run, in one form for every kind of
 * part (an analog sensor its own quantity, whatever it is, a potentiometer
 * its wiper, an encoder its cycles, a sensor chip its quantities), each value
 * a number or an expression of the time `t`, and in a world of its
 * parameters too; the air of a run as an expression of the time; an
 * encoder's edges each at its own time; and what the report says was given.
 * A board alone is driven by `BaseHalfBoardGivenDriver`, and a world sets its
 * parts at the end of each step of its physics, as it sets its senses.
 */

/** The step at which what is given is taken, in seconds: the run's millisecond. */
const STEP = 0.001;
/** The most edges an encoder gives in a millisecond: beyond them it goes to where it ends, and its report counts those it could not give. */
export const BASEHALF_BOARD_GIVEN_EDGES_MOST = 1000;

/** What a part reads that a request gives it: an analog sensor's quantity, a potentiometer's wiper, an encoder's cycles, or a sensor chip's quantity. */
export type BaseHalfBoardGivenKind = 'sensor' | 'wiper' | 'cycles' | 'chip';

/** A thing a part is given over the run (D210). */
export interface IBaseHalfBoardGiven {
	/** The part, by its name on its board. */
	readonly part: string;
	readonly kind: BaseHalfBoardGivenKind;
	/** What it reads, as the report says it: a quantity's name, `wiper`, or `cycles`. */
	readonly thing: string;
	/** The unit of an analog sensor's quantity. */
	readonly unit?: string;
	/** An analog sensor's outputs, each with its value of `values` in their order. */
	readonly outputs?: readonly string[];
	/** Each value a number, or an expression of `t` and the names a world allows. */
	readonly values: readonly (number | string)[];
	/** An analog sensor's figures: the time between its readings, the time a reading takes to come out, and its noise's deviation. */
	readonly every?: number;
	readonly delay?: number;
	readonly noise?: number;
}

/** What the report says of a thing given (D210): its unit, and what it was at the start and the end, its least and its most; of an encoder, its cycles at the end and its edges. */
export type IBaseHalfBoardRunGivenThing =
	| { readonly unit?: string; readonly start: number | readonly number[]; readonly end: number | readonly number[]; readonly least: number | readonly number[]; readonly most: number | readonly number[] }
	| { readonly end: number; readonly edges: number; readonly lost?: number };

/** What the report says was given, by each part and the thing it reads. */
export type IBaseHalfBoardRunGiven = Readonly<Record<string, Readonly<Record<string, IBaseHalfBoardRunGivenThing>>>>;

/** What `notModelled` adds where a run was given something. */
export const BASEHALF_BOARD_RUN_NOT_MODELLED_GIVEN = 'What "given" holds is the request\'s, as a test fixture gives it, and not worked out by the run.';

/** What each kind of part reads that a request gives, for the words of a refusal: a sensor of temperature reads what the run works out. */
function readsOf(model: BaseHalfBoardModel | undefined): readonly string[] {
	if (model?.is === 'sensor') {
		return model.senses === 'temperature' ? [] : [model.senses];
	}
	if (model?.is === 'potentiometer') {
		return ['wiper'];
	}
	if (model?.is === 'encoder') {
		return ['cycles'];
	}
	if ((model?.is === 'i2c' || model?.is === 'spi') && model.map) {
		return [...model.map.senses.keys()];
	}
	return [];
}

/**
 * The words that refuse a request's `sense` of a part that reads what the run
 * works out (D210): a sensor of temperature reads its body or the air, and
 * the air over the run is `ambient`. Nothing for any other part.
 */
export function baseHalfBoardWorkedOutSense(name: string, model: BaseHalfBoardModel | undefined): string | undefined {
	return model?.is === 'sensor' && model.senses === 'temperature'
		? `"sense" gives "${name}" what it reads, and it reads the temperature of ${model.body !== undefined ? `its body "${model.body}"` : 'the air around its board'}, which the run works out: the air over the run is "ambient", as "ambient": "20 + 0.01 * t".`
		: undefined;
}

/** Whether a part reads anything a request gives. */
export function baseHalfBoardReadsGiven(model: BaseHalfBoardModel | undefined): boolean {
	return readsOf(model).length > 0;
}

/**
 * Checks a number or an expression of what a request gives, said as
 * `given` (`"sense" gives "U5" its "moisture"`): a number, or an expression
 * whose names are `t` and those `allowed` gives, which works out at the
 * start, or would but for a division by 0 there. Answers the words of what
 * is wrong, or nothing.
 */
function checkValue(value: unknown, given: string, allowed: (name: string) => number | undefined, others: string): string | undefined {
	if (typeof value === 'number') {
		return Number.isFinite(value) ? undefined : `${given} as ${value}, and it is a number, or an expression in quotes.`;
	}
	if (typeof value !== 'string') {
		return `${given} as ${JSON.stringify(value)}, and it is a number, or an expression in quotes.`;
	}
	let names: readonly string[];
	try {
		names = baseHalfWorldExpressionNames(value);
	} catch (error) {
		if (error instanceof BaseHalfWorldExpressionError) {
			return `${given} as "${value}", which cannot be worked out: ${error.message}.`;
		}
		throw error;
	}
	const strange = names.filter(name => name !== 't' && allowed(name) === undefined);
	if (strange.length > 0) {
		return `${given} as "${value}", which names ${strange.map(name => `"${name}"`).join(', ')}: an expression of what a part reads names the time "t"${others}.`;
	}
	try {
		evaluateBaseHalfWorldExpression(value, name => name === 't' ? 0 : allowed(name));
	} catch (error) {
		if (!(error instanceof BaseHalfWorldExpressionError)) {
			throw error;
		}
		// A value that has none at the start alone, as 1 / t, is taken as 0 there.
		if (!/divides by 0/.test(error.message)) {
			return `${given} as "${value}", which cannot be worked out: ${error.message}.`;
		}
	}
	return undefined;
}

/**
 * Reads what a request gives one part (D210), by the thing it reads: the
 * part's name as the request writes it, what it gives, the part's model,
 * and the names an expression may take beside `t` with their values at the
 * start (none on a board alone, a world's parameters in a world). A sensor
 * chip's quantities are read as the chip's, and the entries say them for
 * the report. Answers the entries, or the words of what is wrong.
 */
export function readBaseHalfBoardGivenOf(name: string, partName: string, given: unknown, model: BaseHalfBoardModel | undefined, allowed: (name: string) => number | undefined = () => undefined, others = ' alone'): { readonly entries: readonly IBaseHalfBoardGiven[]; readonly problem?: undefined } | { readonly entries?: undefined; readonly problem: string } {
	const reads = readsOf(model);
	const example = model?.is === 'potentiometer' ? `{"${name}": {"wiper": "0.5 + 0.4 * sin(36 * t)"}}`
		: model?.is === 'encoder' ? `{"${name}": {"cycles": "20 * t"}}`
			: model?.is === 'sensor' ? `{"${name}": {"${model.senses}": ${model.outputs.length > 1 ? `[${model.outputs.map(() => 0).join(', ')}]` : '"60 - 2 * t"'}}}`
				: `{"${name}": {"acceleration": ["sin(30 * t)", 0, "cos(30 * t)"]}}`;
	if (reads.length === 0) {
		return { problem: `"sense" gives "${name}" what it reads, and it reads nothing a run is given: an analog sensor its quantity, a potentiometer its "wiper", an encoder its "cycles", and a sensor chip its quantities are given, and a button is pressed.` };
	}
	if (typeof given !== 'object' || given === null || Array.isArray(given)) {
		return { problem: `"sense" gives "${name}" what it reads by the thing's name: ${example}.` };
	}
	const entries: IBaseHalfBoardGiven[] = [];
	for (const [thing, value] of Object.entries(given as Record<string, unknown>)) {
		if (!reads.includes(thing)) {
			return { problem: `"sense" gives "${name}" "${thing}", which it does not read: it reads ${reads.map(each => `"${each}"`).join(', ')}.` };
		}
		const count = model?.is === 'sensor' ? model.outputs.length : (model?.is === 'i2c' || model?.is === 'spi') ? model.map!.senses.get(thing as never)!.outputs.length : 1;
		const list = Array.isArray(value) ? value : [value];
		if (list.length !== count || (Array.isArray(value) && count === 1)) {
			const what = model?.is === 'sensor' ? `one for each of its outputs, ${model.outputs.map(each => `"${each}"`).join(', ')}` : 'one for each of its axes';
			return { problem: `"sense" gives "${name}" its "${thing}" as ${count === 1 ? 'one number, or an expression in quotes' : `a list of ${count}, ${what}, each a number or an expression in quotes`}.` };
		}
		for (const [index, one] of list.entries()) {
			const wrong = checkValue(one, `"sense" gives "${name}" its "${thing}"${count > 1 ? `, ${model?.is === 'sensor' ? `at ${model.outputs[index]}` : `on its ${['x', 'y', 'z'][index] ?? index}`},` : ''}`, allowed, others);
			if (wrong !== undefined) {
				return { problem: wrong };
			}
		}
		if (model?.is === 'sensor') {
			entries.push({ part: partName, kind: 'sensor', thing, unit: baseHalfBoardSensorUnit(model.senses, model.unit), outputs: model.outputs, values: list as (number | string)[], ...model.every !== undefined ? { every: model.every } : {}, ...model.delay !== undefined ? { delay: model.delay } : {}, ...model.noise !== undefined ? { noise: model.noise } : {} });
		} else if (model?.is === 'potentiometer') {
			entries.push({ part: partName, kind: 'wiper', thing, values: list as (number | string)[] });
		} else if (model?.is === 'encoder') {
			entries.push({ part: partName, kind: 'cycles', thing, values: list as (number | string)[] });
		} else {
			entries.push({ part: partName, kind: 'chip', thing, values: list as (number | string)[] });
		}
	}
	return { entries };
}

/** Whether a name is a quantity a sensor chip senses. */
export function isBaseHalfBoardChipQuantity(name: string): boolean {
	return (BASEHALF_BOARD_CHIP_QUANTITIES as readonly string[]).includes(name);
}

/**
 * The value of what is given at a time, by the names a world allows beside
 * `t`: a number as it is, an expression worked out, and 0 where it has no
 * value at that moment, as 1 / t at 0.
 */
export function baseHalfBoardGivenValue(value: number | string, at: number, lookup: (name: string) => number | undefined = () => undefined): number {
	if (typeof value === 'number') {
		return value;
	}
	try {
		const worked = evaluateBaseHalfWorldExpression(value, name => name === 't' ? at : lookup(name));
		return Number.isFinite(worked) ? worked : 0;
	} catch (error) {
		if (error instanceof BaseHalfWorldExpressionError) {
			return 0;
		}
		throw error;
	}
}

/**
 * The edges of an encoder whose cycles go in a straight line from `from` at
 * `fromAt` to `to` at `toAt` (D210): each quarter of a cycle it passes is an
 * edge of one contact at its own time, with the cycles just past it, from
 * which its contacts are worked out. Answers them in the order of their
 * times; none where it stays within one quarter.
 */
export function baseHalfBoardEncoderCrossings(from: number, to: number, fromAt: number, toAt: number): { readonly at: number; readonly cycles: number }[] {
	const quarter = (cycles: number) => Math.floor(cycles * 4 + 1e-9);
	const first = quarter(from), last = quarter(to);
	if (first === last || to === from) {
		return [];
	}
	const crossings: { at: number; cycles: number }[] = [];
	const timeOf = (cycles: number) => fromAt + (cycles - from) / (to - from) * (toAt - fromAt);
	if (last > first) {
		// Going forward, it passes k / 4 into the quarter k.
		for (let k = first + 1; k <= last; k++) {
			crossings.push({ at: Math.min(toAt, Math.max(fromAt, timeOf(k / 4))), cycles: (k + 0.5) / 4 });
		}
	} else {
		// Going back, it passes k / 4 out of the quarter k into the one before.
		for (let k = first; k > last; k--) {
			crossings.push({ at: Math.min(toAt, Math.max(fromAt, timeOf(k / 4))), cycles: (k - 0.5) / 4 });
		}
	}
	return crossings;
}

/** A sequence of numbers from a seed, the same for the same seed: Mulberry32, as a sense of the world draws its noise. */
function sequence(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6D2B79F5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** A seed from a text: FNV-1a. */
function seedOf(text: string): number {
	let hash = 0x811c9dc5;
	for (let i = 0; i < text.length; i++) {
		hash ^= text.charCodeAt(i);
		hash = Math.imul(hash, 0x01000193);
	}
	return hash >>> 0;
}

/**
 * A normal noise of an output, drawn from its own sequence seeded by its
 * name, as `U7.OUT`, so that the same run reads the same (Mulberry32 and Box
 * and Muller): each call answers a draw of the deviation it is given, and 0,
 * drawing nothing, for none (D210).
 */
export function baseHalfBoardNoiseOf(name: string): (deviation: number) => number {
	const random = sequence(seedOf(name));
	return deviation => {
		if (!(deviation > 0)) {
			return 0;
		}
		const u = Math.max(random(), 1e-12), v = random();
		return deviation * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
	};
}

/** The value of a report to a millionth of its unit. */
function said(value: number): number {
	return Math.round(value * 1e6) / 1e6 + 0;
}

/** What the report says of each thing given: its values at the start and the end, its least and most; an encoder's cycles and edges. */
export class BaseHalfBoardGivenReport {
	private readonly things = new Map<string, { readonly unit?: string; start?: readonly number[]; end?: readonly number[]; least?: number[]; most?: number[]; edges?: number; lost?: number; cycles?: number }>();

	/** Takes a value of a thing given, at any moment it is set. */
	take(part: string, thing: string, values: readonly number[], unit?: string): void {
		const key = `${part}\n${thing}`;
		let entry = this.things.get(key);
		if (!entry) {
			entry = { ...unit !== undefined ? { unit } : {} };
			this.things.set(key, entry);
		}
		entry.start ??= [...values];
		entry.end = [...values];
		entry.least = values.map((value, index) => Math.min(entry!.least?.[index] ?? value, value));
		entry.most = values.map((value, index) => Math.max(entry!.most?.[index] ?? value, value));
	}

	/** Takes an encoder's cycles and the edges its contacts made. */
	edges(part: string, cycles: number, edges: number, lost = 0): void {
		const key = `${part}\ncycles`;
		const entry = this.things.get(key) ?? {};
		entry.cycles = cycles;
		entry.edges = (entry.edges ?? 0) + edges;
		if (lost > 0) {
			entry.lost = (entry.lost ?? 0) + lost;
		}
		this.things.set(key, entry);
	}

	/** Whether anything was given. */
	get any(): boolean {
		return this.things.size > 0;
	}

	report(): IBaseHalfBoardRunGiven {
		const given: Record<string, Record<string, IBaseHalfBoardRunGivenThing>> = {};
		for (const [key, entry] of this.things) {
			const [part, thing] = key.split('\n');
			given[part] ??= {};
			if (entry.cycles !== undefined) {
				given[part][thing] = { end: said(entry.cycles), edges: entry.edges ?? 0, ...entry.lost ? { lost: entry.lost } : {} };
				continue;
			}
			const one = (values: readonly number[] | undefined) => values && values.length === 1 ? said(values[0]) : (values ?? []).map(said);
			given[part][thing] = { ...entry.unit ? { unit: entry.unit } : {}, start: one(entry.start), end: one(entry.end), least: one(entry.least), most: one(entry.most) };
		}
		return given;
	}
}

/** What a driver sets on a board's part at a time: the run's own `sense`. */
export type BaseHalfBoardGivenSet = (part: string, value:
	| { readonly is: 'reads'; readonly output: string; readonly reads: number }
	| { readonly is: 'wiper'; readonly wiper: number }
	| { readonly is: 'cycles'; readonly cycles: number }
	| { readonly is: 'quantity'; readonly quantity: BaseHalfBoardChipQuantity; readonly values: readonly number[] }, at: number) => void;

/** An analog sensor's output that is given what it senses: its period in steps, its delay, its noise, and the readings on their way out. */
interface IGivenOutput {
	readonly output: string;
	readonly value: number | string;
	readonly period: number;
	readonly delay: number;
	readonly noise: number;
	readonly random: () => number;
}

/**
 * Sets the parts of a board that a request gives what they read (D210), a
 * millisecond at a time, at the times each takes it: a potentiometer's
 * wiper at each millisecond, an analog sensor at its `every` with its
 * `delay` and its `noise`, as a world's sense reads it, and an encoder at
 * each quarter of a cycle it passes, at its own time between two
 * milliseconds. On a board alone it sets them ahead of the run (`until`),
 * and a sensor chip reads what is given by itself, through the run's own
 * `sense` of it, the driver taking its values for the report. In a world it
 * sets them at the end of each step of the physics (`step`), with the
 * world's parameters as they stand then, as a sense of the world is set: a
 * sensor chip's quantities then, and an encoder's edges a step later, each
 * at its place in its millisecond.
 */
export class BaseHalfBoardGivenDriver {

	readonly report = new BaseHalfBoardGivenReport();
	private readonly outputs = new Map<IBaseHalfBoardGiven, readonly IGivenOutput[]>();
	private readonly cycles = new Map<IBaseHalfBoardGiven, number>();
	/** How far ahead the driver has set what is given, in steps of a millisecond. */
	private steps = -1;

	constructor(private readonly given: readonly IBaseHalfBoardGiven[], private readonly set: BaseHalfBoardGivenSet, private readonly world = false) {
		for (const entry of given) {
			if (entry.kind === 'sensor') {
				this.outputs.set(entry, (entry.outputs ?? []).map((output, index) => ({
					output, value: entry.values[index],
					period: Math.max(1, Math.round((entry.every ?? STEP) / STEP)), delay: entry.delay ?? 0, noise: entry.noise ?? 0,
					random: sequence(seedOf(`${entry.part}.${output}`))
				})));
			}
		}
	}

	/** A normal noise of a deviation, by an output's own sequence (Box and Muller). */
	private noise(output: IGivenOutput): number {
		if (!(output.noise > 0)) {
			return 0;
		}
		const u = Math.max(output.random(), 1e-12), v = output.random();
		return output.noise * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
	}

	/**
	 * Sets what is given up to a time, in seconds, each at its own time: the
	 * start at 0, then each millisecond after the last it set, and an encoder's
	 * edges between them.
	 */
	until(to: number): void {
		const last = Math.floor(to / STEP + 1e-9);
		while (this.steps < last) {
			this.steps++;
			this.take(this.steps, () => undefined);
		}
	}

	/** In a world: what is given at the end of a step of its physics, by the step's count from 0, with the world's parameters as they stand (D210). */
	step(index: number, lookup: (name: string) => number | undefined): void {
		this.steps = index;
		this.take(index, lookup);
	}

	private take(step: number, lookup: (name: string) => number | undefined): void {
		const at = step * STEP;
		// A world gives its board what its physics made in a step, an encoder's edges, a step later (D210).
		const late = this.world ? STEP : 0;
		for (const entry of this.given) {
			if (entry.kind === 'wiper') {
				const wiper = baseHalfBoardGivenValue(entry.values[0], at, lookup);
				this.set(entry.part, { is: 'wiper', wiper }, at);
				this.report.take(entry.part, entry.thing, [Math.min(1, Math.max(0, wiper))]);
			} else if (entry.kind === 'chip') {
				const values = entry.values.map(value => baseHalfBoardGivenValue(value, at, lookup));
				if (this.world) {
					this.set(entry.part, { is: 'quantity', quantity: entry.thing as BaseHalfBoardChipQuantity, values }, at);
				}
				this.report.take(entry.part, entry.thing, values);
			} else if (entry.kind === 'cycles') {
				const cycles = baseHalfBoardGivenValue(entry.values[0], at, lookup);
				const before = this.cycles.get(entry);
				this.cycles.set(entry, cycles);
				if (before === undefined) {
					this.set(entry.part, { is: 'cycles', cycles }, at);
					this.report.edges(entry.part, cycles, 0);
					continue;
				}
				const crossings = baseHalfBoardEncoderCrossings(before, cycles, at - STEP, at);
				if (crossings.length > BASEHALF_BOARD_GIVEN_EDGES_MOST) {
					// More edges than a millisecond takes: the encoder goes to where it ends, and the report counts what it could not give.
					this.set(entry.part, { is: 'cycles', cycles }, at + late);
					this.report.edges(entry.part, cycles, 1, crossings.length - 1);
					continue;
				}
				for (const crossing of crossings) {
					this.set(entry.part, { is: 'cycles', cycles: crossing.cycles }, crossing.at + late);
				}
				this.report.edges(entry.part, cycles, crossings.length);
			} else {
				const outputs = this.outputs.get(entry)!;
				const values = outputs.map(output => baseHalfBoardGivenValue(output.value, at, lookup));
				this.report.take(entry.part, entry.thing, values, entry.unit);
				outputs.forEach((output, index) => {
					if (step % output.period !== 0) {
						return;
					}
					const reads = values[index] + this.noise(output);
					// Before its first reading comes out, it reads what it reads at the start: it read so before the run.
					if (step === 0 && output.delay > 0) {
						this.set(entry.part, { is: 'reads', output: output.output, reads }, 0);
					}
					this.set(entry.part, { is: 'reads', output: output.output, reads }, at + output.delay);
				});
			}
		}
	}
}

/**
 * Reads the air of a run (D210): a number from -40 to 125 degrees Celsius, or an
 * expression of `t` in quotes whose value stays within them over the run,
 * worked out every tenth of a second to hold it so. Answers the air at a
 * time, a number where it is one, or the words of what is wrong. Where an
 * expression has no value at a moment, the air is what it was last.
 */
export function readBaseHalfBoardAmbient(field: unknown, time: number, of = 'the board'): { readonly ambient: number | ((at: number) => number) | undefined; readonly problem?: undefined } | { readonly ambient?: undefined; readonly problem: string } {
	const words = `"ambient" is the temperature of the air around ${of} in degrees Celsius, from ${BASEHALF_BOARD_AMBIENT_LEAST} to ${BASEHALF_BOARD_AMBIENT_MOST}, such as 40, or an expression of the time "t" in seconds in quotes, such as "20 + 0.01 * t"; it is ${BASEHALF_BOARD_AMBIENT} unless given.`;
	if (field === undefined) {
		return { ambient: undefined };
	}
	if (typeof field === 'number') {
		return field >= BASEHALF_BOARD_AMBIENT_LEAST && field <= BASEHALF_BOARD_AMBIENT_MOST ? { ambient: field } : { problem: words };
	}
	if (typeof field !== 'string') {
		return { problem: words };
	}
	let names: readonly string[];
	try {
		names = baseHalfWorldExpressionNames(field);
	} catch (error) {
		if (error instanceof BaseHalfWorldExpressionError) {
			return { problem: `"ambient" is "${field}", which cannot be worked out: ${error.message}. ${words}` };
		}
		throw error;
	}
	const strange = names.filter(name => name !== 't');
	if (strange.length > 0) {
		return { problem: `"ambient" is "${field}", which names ${strange.map(name => `"${name}"`).join(', ')}: the air is an expression of the time "t" alone.` };
	}
	const samples = Math.ceil(time / 0.1 + 1e-9);
	for (let index = 0; index <= samples; index++) {
		const at = Math.min(time, index * 0.1);
		let value: number;
		try {
			value = evaluateBaseHalfWorldExpression(field, () => at);
		} catch (error) {
			if (error instanceof BaseHalfWorldExpressionError) {
				return { problem: `"ambient" is "${field}", which cannot be worked out at ${Number(at.toFixed(6))} s: ${error.message}.` };
			}
			throw error;
		}
		if (!(value >= BASEHALF_BOARD_AMBIENT_LEAST && value <= BASEHALF_BOARD_AMBIENT_MOST)) {
			return { problem: `"ambient" is "${field}", which is ${Number.isFinite(value) ? `${Number(value.toPrecision(4))} \u00b0C` : 'no number'} at ${Number(at.toFixed(6))} s: the air of a run is from ${BASEHALF_BOARD_AMBIENT_LEAST} to ${BASEHALF_BOARD_AMBIENT_MOST} \u00b0C at every moment.` };
		}
	}
	let last = evaluateBaseHalfWorldExpression(field, () => 0);
	return {
		ambient: at => {
			try {
				const value = evaluateBaseHalfWorldExpression(field, () => at);
				if (Number.isFinite(value)) {
					last = value;
				}
			} catch (error) {
				if (!(error instanceof BaseHalfWorldExpressionError)) {
					throw error;
				}
			}
			return last;
		}
	};
}
