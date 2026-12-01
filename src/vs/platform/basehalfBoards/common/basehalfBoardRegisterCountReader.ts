/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { Node } from '../../../base/common/json.js';
import { BASEHALF_BOARD_TIME_UNITS, BaseHalfBoardSetting, BaseHalfBoardTimeUnit, IBaseHalfBoardAlarm, IBaseHalfBoardBattery, IBaseHalfBoardCount, IBaseHalfBoardCrystal, IBaseHalfBoardOutput, IBaseHalfBoardRegisterField, baseHalfBoardWholeOf } from './basehalfBoardRegisterMap.js';

/**
 * Reads what a part of registers that keeps time says beside its registers
 * (docs/specs/board-running.md, "A part that keeps time", D213): `counts`,
 * the units its registers count; `crystal`; `battery`; `outputs`, the pins it
 * drives; and `alarms`. Each wrong thing is an error at its place; in a part
 * file each of them says where in its data sheet it is, `from`.
 */

/** How a reader of a board's file lets this module read a part's fields and its numbers. */
interface IReader {
	fields(node: Node, path: string, allowed: readonly string[]): Map<string, Node> | undefined;
	number(node: Node, path: string): number | undefined;
}

/** What the reader of the register map knows when it reads these: the part's fields and registers, and how it reads a setting. */
export interface IBaseHalfBoardTimeFormsContext {
	readonly fields: ReadonlyMap<string, IBaseHalfBoardRegisterField>;
	readonly names: ReadonlyMap<string, number>;
	widthOf(name: string): number | undefined;
	setting(node: Node | undefined, at: string): BaseHalfBoardSetting | undefined;
	fail(at: string, node: Node, message: string): undefined;
}

/** The fewest bits that hold each unit in BCD: 59 in seven, 23 in six, 31 in six, 12 in five, 99 in eight. */
const UNIT_BITS: Readonly<Record<BaseHalfBoardTimeUnit, number>> = { second: 7, minute: 7, hour: 6, weekday: 3, date: 6, month: 5, year: 8 };
/** The units a count must have; the day of the week is the one it may go without. */
const UNITS_NEEDED: readonly BaseHalfBoardTimeUnit[] = ['second', 'minute', 'hour', 'date', 'month', 'year'];

/** A name of a pin: letters, digits, `-`, and `_`, as a board's pins are named. */
const PIN_NAME = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;

/** The words of each form, for its errors. */
const COUNT_FIELDS = [...BASEHALF_BOARD_TIME_UNITS, 'twelve', 'weekdays', 'century', 'first', 'restarts', 'oscillator', 'hold', 'stopped', 'from'];
const COUNT_EXAMPLE = '"counts": { "second": "SECONDS", "minute": "MINUTES", "hour": "HOUR", "twelve": "H12", "weekday": "DAY", "date": "DATE", "month": "MONTH", "century": "CENTURY", "year": "YEAR", "restarts": "SECONDS", "stopped": "OSF" }';

/**
 * Reads `counts`, `crystal`, `battery`, `outputs`, and `alarms` of a part of
 * registers, where it gives them: the map's parts of them, and the pins they
 * need beside the part's bus. Nothing where something is wrong, each wrong
 * thing said at its place.
 */
export function readBaseHalfBoardTimeForms(reader: IReader, path: string, nodes: {
	readonly counts?: Node; readonly crystal?: Node; readonly battery?: Node; readonly outputs?: Node; readonly alarms?: Node;
}, partFile: boolean, context: IBaseHalfBoardTimeFormsContext): { readonly map: { readonly counts?: IBaseHalfBoardCount; readonly crystal?: IBaseHalfBoardCrystal; readonly battery?: IBaseHalfBoardBattery; readonly outputs?: ReadonlyMap<string, IBaseHalfBoardOutput>; readonly alarms?: readonly IBaseHalfBoardAlarm[] }; readonly pins: readonly string[] } | undefined {
	let wrong = false;
	const fail = (at: string, node: Node, message: string): undefined => {
		wrong = true;
		return context.fail(at, node, message);
	};
	const fieldsOf = (node: Node, at: string, allowed: readonly string[], example: string): Map<string, Node> | undefined => {
		if (node.type !== 'object') {
			return fail(at, node, `"${at.slice(at.lastIndexOf('.') + 1)}" is an object: ${example}.`);
		}
		const own = reader.fields(node, at, allowed);
		if (!own) {
			wrong = true;
		}
		return own;
	};
	/** In a part file each of these forms says where in its data sheet it is. */
	const placed = (own: Map<string, Node>, at: string, node: Node, what: string) => {
		const fromNode = own.get('from');
		if (fromNode && (fromNode.type !== 'string' || (fromNode.value as string).trim().length === 0)) {
			fail(`${at}.from`, fromNode, `The place of ${what} in the data sheet is text in quotes: "p. 12, Alarms".`);
		} else if (partFile && !fromNode) {
			fail(at, node, `In a part file ${what} says where in its data sheet it is, as "from": "p. 12, Alarms".`);
		}
	};
	/** A field of one bit, by its name. */
	const bitField = (node: Node | undefined, at: string, what: string): string | undefined => {
		if (!node) {
			return undefined;
		}
		const name = node.type === 'string' ? node.value as string : undefined;
		const field = name !== undefined ? context.fields.get(name) : undefined;
		if (!field || field.high !== field.low) {
			return fail(at, node, `"${at.slice(at.lastIndexOf('.') + 1)}" names ${what}, a field of one bit, by its name; the part's fields are ${context.fields.size > 0 ? [...context.fields.keys()].map(each => `"${each}"`).join(', ') : 'none'}.`);
		}
		return name;
	};
	const pins: string[] = [];

	// What its registers count (D213).
	let counts: IBaseHalfBoardCount | undefined;
	if (nodes.counts) {
		const at = `${path}.counts`;
		const own = fieldsOf(nodes.counts, at, COUNT_FIELDS, `{ ${COUNT_EXAMPLE.slice(COUNT_EXAMPLE.indexOf('{') + 1)}`);
		if (own) {
			const units = new Map<BaseHalfBoardTimeUnit, string>();
			for (const unit of BASEHALF_BOARD_TIME_UNITS) {
				const node = own.get(unit);
				if (!node) {
					if (UNITS_NEEDED.includes(unit)) {
						fail(at, nodes.counts, `A part that keeps time names the field or the register that holds its "${unit}", in BCD as its data sheet places it: ${COUNT_EXAMPLE}.`);
					}
					continue;
				}
				const name = node.type === 'string' ? node.value as string : undefined;
				const width = name !== undefined ? context.widthOf(name) : undefined;
				if (name === undefined || width === undefined || !(context.fields.has(name) || context.names.has(name))) {
					fail(`${at}.${unit}`, node, `"${unit}" names the field or the register that holds it, by its name; the part's names are ${[...context.names.keys(), ...context.fields.keys()].map(each => `"${each}"`).join(', ') || 'none'}.`);
				} else if (width < UNIT_BITS[unit]) {
					fail(`${at}.${unit}`, node, `"${name}" has ${width} bits, and the ${unit} in BCD takes ${UNIT_BITS[unit]} at least.`);
				} else {
					units.set(unit, name);
				}
			}
			const twelve = bitField(own.get('twelve'), `${at}.twelve`, 'the bit that puts the hours in their 12-hour form');
			const century = bitField(own.get('century'), `${at}.century`, 'the bit of the century');
			const stopped = bitField(own.get('stopped'), `${at}.stopped`, 'the flag set when its oscillator stops');
			let weekdays: [number, number] = [1, 7];
			const weekdaysNode = own.get('weekdays');
			if (weekdaysNode) {
				const pair = weekdaysNode.type === 'array' ? (weekdaysNode.children ?? []).map(child => child.value) : [];
				if (pair.length !== 2 || !pair.every(value => typeof value === 'number' && Number.isInteger(value) && value >= 0) || (pair[1] as number) - (pair[0] as number) !== 6) {
					fail(`${at}.weekdays`, weekdaysNode, '"weekdays" are the least and the most its day of the week holds, seven days apart: [1, 7], or [0, 6].');
				} else {
					weekdays = [pair[0] as number, pair[1] as number];
				}
			}
			const weekday = units.get('weekday');
			if (weekday !== undefined && weekdays[1] >= 2 ** context.widthOf(weekday)!) {
				fail(`${at}.weekdays`, weekdaysNode ?? own.get('weekday')!, `The day of the week goes up to ${weekdays[1]}, and "${weekday}" has ${context.widthOf(weekday)} bits.`);
			}
			const hour = units.get('hour');
			if (twelve !== undefined && hour !== undefined && context.widthOf(hour) !== 6) {
				fail(`${at}.twelve`, own.get('twelve')!, `In its 12-hour form the hour's field holds the hour from 1 to 12 and its highest bit is PM, as bit 5 of the hours: "${hour}" has ${context.widthOf(hour)} bits, and it takes 6.`);
			}
			let first = 1;
			const firstNode = own.get('first');
			if (firstNode) {
				const value = reader.number(firstNode, `${at}.first`);
				if (value === undefined) {
					wrong = true;
				} else if (!(value > 0) || value > 2) {
					fail(`${at}.first`, firstNode, `"first" is the time in seconds from a restart of its divider to its first step, larger than 0 and at most 2: the DS3231's 1, the PCF8563's 0.507813; it is ${value}.`);
				} else {
					first = value;
				}
			}
			let restarts: number | undefined;
			const restartsNode = own.get('restarts');
			if (restartsNode) {
				const register = restartsNode.type === 'string' ? context.names.get(restartsNode.value as string) ?? baseHalfBoardWholeOf(restartsNode.value) : baseHalfBoardWholeOf(restartsNode.value);
				if (register === undefined || register > 0xff) {
					fail(`${at}.restarts`, restartsNode, '"restarts" names the register a write of which restarts its divider, by its name or its number, as the DS3231\'s seconds: "SECONDS".');
				} else {
					restarts = register;
				}
			}
			const oscillator = context.setting(own.get('oscillator'), `${at}.oscillator`);
			const hold = context.setting(own.get('hold'), `${at}.hold`);
			placed(own, at, nodes.counts, 'what its registers count');
			if (UNITS_NEEDED.every(unit => units.has(unit))) {
				counts = { units, weekdays, first, ...twelve !== undefined ? { twelve } : {}, ...century !== undefined ? { century } : {}, ...restarts !== undefined ? { restarts } : {}, ...oscillator !== undefined ? { oscillator } : {}, ...hold !== undefined ? { hold } : {}, ...stopped !== undefined ? { stopped } : {} };
			}
		}
	}

	// Its crystal: its frequency and its spread (D213).
	let crystal: IBaseHalfBoardCrystal | undefined;
	if (nodes.crystal) {
		const at = `${path}.crystal`;
		const own = fieldsOf(nodes.crystal, at, ['hertz', 'ppm', 'from'], '{ "hertz": 32768, "ppm": [[2, 0, 40], [3.5, -40, 85]] }');
		if (own) {
			let hertz = 32768;
			const hertzNode = own.get('hertz');
			if (hertzNode) {
				const value = reader.number(hertzNode, `${at}.hertz`);
				if (value === undefined) {
					wrong = true;
				} else if (!(value > 0)) {
					fail(`${at}.hertz`, hertzNode, `"hertz" is the crystal's frequency, larger than 0: 32768 for a crystal of 32.768 kHz; it is ${value}.`);
				} else {
					hertz = value;
				}
			}
			let ppm: [number, number, number][] | undefined;
			const ppmNode = own.get('ppm');
			const ppmWords = '"ppm" is the spread of its frequency from its data sheet, in parts a million either way: a number, or a list of [ppm, from \u00b0C, to \u00b0C] over spans of the air, as [[2, 0, 40], [3.5, -40, 85]].';
			if (ppmNode?.type === 'number') {
				if (!(ppmNode.value >= 0)) {
					fail(`${at}.ppm`, ppmNode, ppmWords);
				} else {
					ppm = [[ppmNode.value as number, -273.15, 1000]];
				}
			} else if (ppmNode?.type === 'array') {
				ppm = [];
				(ppmNode.children ?? []).forEach((child, index) => {
					const span = child.type === 'array' ? (child.children ?? []).map(each => each.value) : [];
					if (span.length !== 3 || !span.every(value => typeof value === 'number' && Number.isFinite(value)) || (span[0] as number) < 0 || (span[1] as number) >= (span[2] as number)) {
						fail(`${at}.ppm[${index}]`, child, `${ppmWords} A span runs from its lower temperature to its higher.`);
					} else {
						ppm!.push(span as [number, number, number]);
					}
				});
				if (ppm.length === 0 && (ppmNode.children ?? []).length === 0) {
					fail(`${at}.ppm`, ppmNode, ppmWords);
				}
			} else if (ppmNode) {
				fail(`${at}.ppm`, ppmNode, ppmWords);
			}
			placed(own, at, nodes.crystal, 'its crystal');
			crystal = { hertz, ...ppm ? { ppm } : {} };
		}
	}

	// Its battery: its pin, what it draws, and whether it answers the bus on it (D213).
	let battery: IBaseHalfBoardBattery | undefined;
	if (nodes.battery) {
		const at = `${path}.battery`;
		const own = fieldsOf(nodes.battery, at, ['pin', 'amps', 'answers', 'from'], '{ "pin": "VBAT", "amps": 0.0000008, "answers": true }');
		if (own) {
			const pinNode = own.get('pin'), ampsNode = own.get('amps'), answersNode = own.get('answers');
			const pin = pinNode?.type === 'string' && PIN_NAME.test(pinNode.value as string) ? pinNode.value as string : undefined;
			if (pin === undefined || pin === 'VCC' || pin === 'GND') {
				fail(pinNode ? `${at}.pin` : at, pinNode ?? nodes.battery, '"pin" names the pin of its backup supply, by its name in "pins", as "VBAT": not its "VCC" or its "GND".');
			}
			const amps = ampsNode ? reader.number(ampsNode, `${at}.amps`) : undefined;
			if (!ampsNode) {
				fail(at, nodes.battery, '"amps" is the current it draws from its battery while it counts on it, from its data sheet: 0.0000008 for 0.8 \u00b5A.');
			} else if (amps === undefined) {
				wrong = true;
			} else if (!(amps > 0) || amps > 0.1) {
				fail(`${at}.amps`, ampsNode, `"amps" is the current it draws from its battery, in amperes, larger than 0 and below 0.1: 0.0000008 for 0.8 \u00b5A; it is ${amps}.`);
			}
			if (answersNode && answersNode.type !== 'boolean') {
				fail(`${at}.answers`, answersNode, '"answers" is true where it answers its bus while it runs from its battery, as its data sheet says, and false where it does not.');
			}
			placed(own, at, nodes.battery, 'its battery');
			if (pin !== undefined && amps !== undefined) {
				battery = { pin, amps, answers: answersNode?.value === true };
				pins.push(pin);
			}
		}
	}

	// The pins it drives (D213).
	let outputs: Map<string, IBaseHalfBoardOutput> | undefined;
	if (nodes.outputs) {
		const at = `${path}.outputs`;
		const example = '{ "INT": { "wave": { "by": "RS", "is": [1, 1024, 4096, 8192] }, "on": "1 - INTCN", "low": "INTCN * A1F * A1IE" } }';
		if (nodes.outputs.type !== 'object' || (nodes.outputs.children ?? []).length === 0) {
			fail(at, nodes.outputs, `"outputs" gives each pin the part drives, by its name, with its square wave and when it is low: ${example}.`);
		}
		outputs = new Map();
		for (const property of nodes.outputs.type === 'object' ? nodes.outputs.children ?? [] : []) {
			const pin = String(property.children?.[0]?.value);
			const node = property.children?.[1];
			const pinAt = `${at}.${pin}`;
			if (!PIN_NAME.test(pin) || pin === 'VCC' || pin === 'GND' || pin === battery?.pin) {
				fail(pinAt, property, `"${pin}" is no pin the part drives: name each by its name in "pins".`);
				continue;
			}
			if (!node) {
				continue;
			}
			const own = fieldsOf(node, pinAt, ['wave', 'on', 'low', 'steps', 'from'], example);
			if (!own) {
				continue;
			}
			const wave = context.setting(own.get('wave'), `${pinAt}.wave`);
			const on = context.setting(own.get('on'), `${pinAt}.on`);
			const low = context.setting(own.get('low'), `${pinAt}.low`);
			const stepsNode = own.get('steps');
			if (stepsNode && stepsNode.value !== 'fall' && stepsNode.value !== 'rise') {
				fail(`${pinAt}.steps`, stepsNode, '"steps" is the edge of its wave that falls at each step of the count: "fall", or "rise".');
			}
			if (!own.get('wave') && !own.get('low')) {
				fail(pinAt, node, `An output gives its "wave", the frequency of its square wave, or "low", when it pulls its pin low, or both: ${example}.`);
			} else if (own.get('wave') && !nodes.counts) {
				fail(`${pinAt}.wave`, own.get('wave')!, 'A square wave is cut from the crystal of a part that keeps time: give the part its "counts".');
			} else if (own.get('on') && !own.get('wave')) {
				fail(`${pinAt}.on`, own.get('on')!, '"on" is whether the pin carries its square wave: give its "wave" too.');
			}
			placed(own, pinAt, node, `the output "${pin}"`);
			outputs.set(pin, { steps: stepsNode?.value === 'rise' ? 'rise' : 'fall', ...wave !== undefined ? { wave } : {}, ...on !== undefined ? { on } : {}, ...low !== undefined ? { low } : {} });
			pins.push(pin);
		}
	}

	// Its alarms, by the fields of their flags (D213).
	let alarms: IBaseHalfBoardAlarm[] | undefined;
	if (nodes.alarms) {
		const at = `${path}.alarms`;
		const example = '{ "A1F": { "second": { "is": "A1SEC", "when": "1 - A1M1" }, "minute": { "is": "A1MIN", "when": "1 - A1M2" } } }';
		if (nodes.alarms.type !== 'object' || (nodes.alarms.children ?? []).length === 0) {
			fail(at, nodes.alarms, `"alarms" gives each alarm by the field of its flag, with the units it compares: ${example}.`);
		} else if (!counts) {
			fail(at, nodes.alarms, 'An alarm compares what a part counts: give the part its "counts".');
		}
		alarms = [];
		for (const property of nodes.alarms.type === 'object' ? nodes.alarms.children ?? [] : []) {
			const flag = String(property.children?.[0]?.value);
			const node = property.children?.[1];
			const alarmAt = `${at}.${flag}`;
			const field = context.fields.get(flag);
			if (!field || field.high !== field.low) {
				fail(alarmAt, property, `"${flag}" is no field of one bit of the part: an alarm is named by the field of its flag.`);
				continue;
			}
			if (!node) {
				continue;
			}
			const own = fieldsOf(node, alarmAt, [...BASEHALF_BOARD_TIME_UNITS, 'sets', 'from'], example);
			if (!own) {
				continue;
			}
			const setsNode = own.get('sets');
			if (setsNode && setsNode.value !== 'every' && setsNode.value !== 'start') {
				fail(`${alarmAt}.sets`, setsNode, '"sets" is "every" where the flag is set at every step at which the comparisons hold, and "start" where only at the step at which they begin to.');
			}
			const compares: { unit: BaseHalfBoardTimeUnit; is: string | number; when?: BaseHalfBoardSetting }[] = [];
			for (const unit of BASEHALF_BOARD_TIME_UNITS) {
				const unitNode = own.get(unit);
				if (!unitNode) {
					continue;
				}
				const unitAt = `${alarmAt}.${unit}`;
				if (counts && !counts.units.has(unit)) {
					fail(unitAt, unitNode, `The alarm compares the ${unit}, which the part does not count: its "counts" names none.`);
					continue;
				}
				const unitOwn = fieldsOf(unitNode, unitAt, ['is', 'when'], '{ "is": "A1SEC", "when": "1 - A1M1" }');
				if (!unitOwn) {
					continue;
				}
				const isNode = unitOwn.get('is');
				const is = isNode?.type === 'string' && (context.fields.has(isNode.value as string) || context.names.has(isNode.value as string)) ? isNode.value as string
					: isNode?.type === 'number' && Number.isInteger(isNode.value) && isNode.value >= 0 ? isNode.value as number : undefined;
				if (is === undefined) {
					fail(isNode ? `${unitAt}.is` : unitAt, isNode ?? unitNode, '"is" is the field of the alarm\'s register that the unit is held against, by its name, or a number, as 0 for the seconds of an alarm that has none.');
					continue;
				}
				const when = context.setting(unitOwn.get('when'), `${unitAt}.when`);
				compares.push({ unit, is, ...when !== undefined ? { when } : {} });
			}
			placed(own, alarmAt, node, `the alarm "${flag}"`);
			alarms.push({ flag, sets: setsNode?.value === 'start' ? 'start' : 'every', compares });
		}
	}
	if (wrong) {
		return undefined;
	}
	return {
		map: { ...counts ? { counts } : {}, ...crystal ? { crystal } : {}, ...battery ? { battery } : {}, ...outputs && outputs.size > 0 ? { outputs } : {}, ...alarms && alarms.length > 0 ? { alarms } : {} },
		pins
	};
}
