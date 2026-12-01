/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfBoardModel } from './basehalfBoardCircuit.js';
import { IBaseHalfBoardGiven, baseHalfBoardGivenValue, baseHalfBoardReadsGiven, baseHalfBoardWorkedOutSense, readBaseHalfBoardGivenOf } from './basehalfBoardGiven.js';
import { baseHalfBoardTimeText } from './basehalfBoardRegisterCount.js';
import { BaseHalfBoardChipQuantity } from './basehalfBoardRegisterMap.js';
import { BaseHalfBoardQuantityAt } from './basehalfBoardRegisterParts.js';

/**
 * What a request of a board's run gives its parts and asks of its displays
 * (docs/specs/board-running.md, "The command for agents", D207, D210):
 * `sense`, what each part that reads something reads over the run, as
 * numbers or expressions of the time `t`, as a test fixture gives it (a
 * sensor chip's quantities, an analog sensor's, a potentiometer's wiper, an
 * encoder's cycles); `pictures`, the displays' panels at moments of the
 * run; and `time`, the date and time each part that keeps time holds at the
 * run's start (D213). Each is read and held against the board's parts here,
 * and refused in words.
 */

/** The most pictures of displays a request asks. */
export const BASEHALF_BOARD_DISPLAY_PICTURES_MOST = 20;

/** A part of the board, by its name and its model, as the request is held against it. */
export interface IBaseHalfBoardRunSensePart {
	readonly name: string;
	readonly model: BaseHalfBoardModel | undefined;
}

/** What a sensor chip senses, by its quantities and how many values each has. */
function chipSenses(model: BaseHalfBoardModel | undefined): ReadonlyMap<BaseHalfBoardChipQuantity, number> | undefined {
	if (model?.is !== 'i2c' && model?.is !== 'spi') {
		return undefined;
	}
	const senses = model.map?.senses;
	return senses && senses.size > 0 ? new Map([...senses].map(([name, quantity]) => [name, quantity.outputs.length])) : undefined;
}

/**
 * Reads `sense` (D207, D210): by a part's name, what it reads over the run,
 * in one form for every kind of part. A sensor chip each quantity it senses
 * as a number or an expression of `t` for one of one value, and a list of
 * three for one of three axes; an analog sensor its quantity, one value for
 * each of its outputs; a potentiometer its `wiper`; an encoder its
 * `cycles`. Answers what gives each sensor chip its quantities at a time,
 * and every thing given, which a board alone's driver sets and the report
 * says; or the words of what is wrong.
 */
export function readBaseHalfBoardRunSense(field: unknown, parts: readonly IBaseHalfBoardRunSensePart[]): { readonly sense: Map<string, BaseHalfBoardQuantityAt>; readonly given: readonly IBaseHalfBoardGiven[]; readonly problem?: undefined } | { readonly sense?: undefined; readonly given?: undefined; readonly problem: string } {
	const example = '{"U3": {"acceleration": ["sin(30 * t)", 0, "cos(30 * t)"], "temperature": 30}, "U5": {"moisture": "60 - 2 * t"}, "RV1": {"wiper": 0.25}, "ENC1": {"cycles": "20 * t"}}';
	if (typeof field !== 'object' || field === null || Array.isArray(field)) {
		return { problem: `"sense" gives each part of the board that reads something what it reads over the run, by the part's name and the thing's, a number or an expression of the time "t" in seconds, a list for a quantity of several axes or outputs: ${example}.` };
	}
	const readers = parts.filter(part => baseHalfBoardReadsGiven(part.model)).map(part => `"${part.name}"`);
	const sense = new Map<string, BaseHalfBoardQuantityAt>();
	const given: IBaseHalfBoardGiven[] = [];
	for (const [name, what] of Object.entries(field)) {
		const part = parts.find(each => each.name === name);
		const worked = baseHalfBoardWorkedOutSense(name, part?.model);
		if (worked !== undefined) {
			return { problem: worked };
		}
		if (!part || !baseHalfBoardReadsGiven(part.model)) {
			return { problem: `"sense" gives "${name}" what it reads, and it is ${part ? 'a part that reads nothing a run is given' : 'no part of the board'}: ${readers.length > 0 ? `the parts that read what is given are ${readers.join(', ')}` : 'the board has no sensor chip, analog sensor, potentiometer, or encoder'}.` };
		}
		const read = readBaseHalfBoardGivenOf(name, name, what, part.model);
		if (!read.entries) {
			return { problem: read.problem };
		}
		given.push(...read.entries);
		if (chipSenses(part.model) === undefined) {
			continue;
		}
		// A sensor chip reads what is given itself, at its own rate, through what gives it its quantities at a time (D207).
		const values = new Map(read.entries.map(entry => [entry.thing as BaseHalfBoardChipQuantity, entry.values]));
		sense.set(name, (quantity, at) => values.get(quantity)?.map(one => baseHalfBoardGivenValue(one, at)));
	}
	return { sense, given };
}

/** A picture of a display at a moment of a run, and the file it is written to. */
export interface IBaseHalfBoardDisplayPicture {
	readonly part: string;
	readonly at: number;
	readonly out: string;
}

/**
 * Reads `pictures` of a board's run: each a display of the board, a moment
 * of the run, and a PNG to write it to, 20 at most. Answers them, or the
 * words of what is wrong.
 */
export function readBaseHalfBoardRunPictures(field: unknown, parts: readonly IBaseHalfBoardRunSensePart[], time: number): { readonly pictures: readonly IBaseHalfBoardDisplayPicture[]; readonly problem?: undefined } | { readonly pictures?: undefined; readonly problem: string } {
	const example = '[{"part": "U5", "at": 0.5, "out": "oled.png"}]';
	if (!Array.isArray(field) || field.length > BASEHALF_BOARD_DISPLAY_PICTURES_MOST) {
		return { problem: `"pictures" is a list of pictures of displays, ${BASEHALF_BOARD_DISPLAY_PICTURES_MOST} at most, each with its display, its moment, and the PNG it is written to: ${example}.` };
	}
	const displays = parts.filter(part => part.model?.is === 'ssd1306').map(part => `"${part.name}"`);
	const pictures: IBaseHalfBoardDisplayPicture[] = [];
	for (const one of field) {
		const entry = typeof one === 'object' && one !== null && !Array.isArray(one) ? one as Record<string, unknown> : undefined;
		const extra = entry ? Object.keys(entry).filter(key => key !== 'part' && key !== 'at' && key !== 'out') : [];
		if (!entry || extra.length > 0 || typeof entry.part !== 'string' || typeof entry.at !== 'number' || typeof entry.out !== 'string') {
			return { problem: `A picture of a display gives "part", "at", and "out", and nothing else: ${example}.` };
		}
		if (parts.find(part => part.name === entry.part)?.model?.is !== 'ssd1306') {
			return { problem: `"pictures" asks a picture of "${entry.part}", which is no display of the board: ${displays.length > 0 ? `its displays are ${displays.join(', ')}` : 'the board has none'}.` };
		}
		if (!(entry.at >= 0 && entry.at <= time)) {
			return { problem: `"pictures" asks a picture of "${entry.part}" at ${entry.at} s, outside the run of ${time} s.` };
		}
		if (!entry.out.toLowerCase().endsWith('.png') || entry.out.length === '.png'.length || pictures.some(picture => picture.out === entry.out)) {
			return { problem: `"out" of a picture names the PNG it is written to, a file whose name ends in .png, one for each picture; "${entry.out}" is not.` };
		}
		pictures.push({ part: entry.part, at: entry.at, out: entry.out });
	}
	return { pictures };
}

/**
 * Reads `time` (D213): by a part's name, the date and time a part that keeps
 * time holds at the run's start, in place of its model's. Answers them by
 * the parts' names, or the words of what is wrong.
 */
export function readBaseHalfBoardRunTimes(field: unknown, parts: readonly IBaseHalfBoardRunSensePart[]): { readonly times: ReadonlyMap<string, string>; readonly problem?: undefined } | { readonly times?: undefined; readonly problem: string } {
	const keepers = parts.filter(part => (part.model?.is === 'i2c' || part.model?.is === 'spi') && part.model.map?.counts !== undefined).map(part => `"${part.name}"`);
	const which = keepers.length > 0 ? `the parts that keep time are ${keepers.join(', ')}` : 'the board has no part that keeps time: a part of registers with its "counts"';
	if (typeof field !== 'object' || field === null || Array.isArray(field)) {
		return { problem: `"time" gives each part that keeps time the date and time it holds at the run's start, by the part's name: {"U3": "2024-02-28T23:59:50"}; ${which}.` };
	}
	const times = new Map<string, string>();
	for (const [name, value] of Object.entries(field)) {
		const part = parts.find(each => each.name === name);
		if (!part || !((part.model?.is === 'i2c' || part.model?.is === 'spi') && part.model.map?.counts !== undefined)) {
			return { problem: `"time" gives "${name}" a time, and ${part ? `"${name}" keeps no time` : `the board has no part "${name}"`}: ${which}.` };
		}
		const text = baseHalfBoardTimeText(value);
		if (text.time === undefined) {
			return { problem: `"time" of "${name}" ${text.problem}.` };
		}
		times.set(name, text.time);
	}
	return { times };
}
