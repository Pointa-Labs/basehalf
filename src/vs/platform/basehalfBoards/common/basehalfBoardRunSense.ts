/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfWorldExpressionError, baseHalfWorldExpressionNames, evaluateBaseHalfWorldExpression } from '../../basehalfWorlds/common/basehalfWorldExpressions.js';
import { BaseHalfBoardModel } from './basehalfBoardCircuit.js';
import { BASEHALF_BOARD_CHIP_QUANTITIES, BaseHalfBoardChipQuantity } from './basehalfBoardRegisterMap.js';
import { BaseHalfBoardQuantityAt } from './basehalfBoardRegisterParts.js';

/**
 * What a request of a board's run gives its sensor chips and asks of its
 * displays (docs/specs/board-running.md, "The command for agents", D207):
 * `sense`, the quantities each sensor chip senses over the run, as numbers or
 * expressions of the time `t`, as a test fixture moves the board on the desk;
 * and `pictures`, the displays' panels at moments of the run. Each is read
 * and held against the board's parts here, and refused in words.
 */

/** The most pictures of displays a request asks. */
export const BASEHALF_BOARD_DISPLAY_PICTURES_MOST = 20;

/** A part of the board, by its name and its model, as the request is held against it. */
export interface IBaseHalfBoardRunSensePart {
	readonly name: string;
	readonly model: BaseHalfBoardModel | undefined;
}

/** What a sensor chip senses, by its quantities and how many values each has. */
function sensesOf(model: BaseHalfBoardModel | undefined): ReadonlyMap<BaseHalfBoardChipQuantity, number> | undefined {
	if (model?.is !== 'i2c' && model?.is !== 'spi') {
		return undefined;
	}
	const senses = model.map?.senses;
	return senses && senses.size > 0 ? new Map([...senses].map(([name, quantity]) => [name, quantity.outputs.length])) : undefined;
}

/**
 * Reads `sense`: by a sensor chip's name, each quantity it senses as a
 * number or an expression of `t` for one of one value, and a list of three
 * for one of three axes. Answers what gives each part its quantities at a
 * time, or the words of what is wrong.
 */
export function readBaseHalfBoardRunSense(field: unknown, parts: readonly IBaseHalfBoardRunSensePart[]): { readonly sense: Map<string, BaseHalfBoardQuantityAt>; readonly problem?: undefined } | { readonly sense?: undefined; readonly problem: string } {
	const example = '{"U3": {"acceleration": ["sin(30 * t)", 0, "cos(30 * t)"], "temperature": 30}}';
	if (typeof field !== 'object' || field === null || Array.isArray(field)) {
		return { problem: `"sense" gives each sensor chip of the board what it senses over the run, by the part's name and the quantity's, a number or an expression of the time "t" in seconds, three for a quantity of three axes: ${example}.` };
	}
	const chips = parts.filter(part => sensesOf(part.model) !== undefined).map(part => `"${part.name}"`);
	const sense = new Map<string, BaseHalfBoardQuantityAt>();
	for (const [name, given] of Object.entries(field)) {
		const part = parts.find(each => each.name === name);
		const senses = sensesOf(part?.model);
		if (!senses) {
			return { problem: `"sense" gives "${name}" quantities, and it is no sensor chip of the board: a part of registers with "senses", ${chips.length > 0 ? `as ${chips.join(', ')}` : 'which the board has none of'}.` };
		}
		if (typeof given !== 'object' || given === null || Array.isArray(given)) {
			return { problem: `"sense" gives "${name}" its quantities by their names: ${example}.` };
		}
		const values = new Map<BaseHalfBoardChipQuantity, readonly (number | string)[]>();
		for (const [quantity, value] of Object.entries(given as Record<string, unknown>)) {
			const axes = senses.get(quantity as BaseHalfBoardChipQuantity);
			if (!(BASEHALF_BOARD_CHIP_QUANTITIES as readonly string[]).includes(quantity) || axes === undefined) {
				return { problem: `"sense" gives "${name}" "${quantity}", which it does not sense: it senses ${[...senses.keys()].map(each => `"${each}"`).join(', ')}.` };
			}
			const list = Array.isArray(value) ? value : [value];
			if (list.length !== axes || (Array.isArray(value) && axes === 1) || !list.every(one => typeof one === 'number' && Number.isFinite(one) || typeof one === 'string')) {
				return { problem: `"sense" gives "${name}" its "${quantity}" as ${axes === 1 ? 'one number, or an expression of "t" in quotes' : `a list of ${axes}, one for each of its axes, each a number or an expression of "t" in quotes`}.` };
			}
			for (const one of list) {
				if (typeof one !== 'string') {
					continue;
				}
				const other = baseHalfWorldExpressionNames(one).filter(each => each !== 't');
				if (other.length > 0) {
					return { problem: `"sense" gives "${name}" its "${quantity}" as "${one}", which names ${other.map(each => `"${each}"`).join(', ')}: an expression of what a part senses names the time "t" alone.` };
				}
				try {
					evaluateBaseHalfWorldExpression(one, each => each === 't' ? 0 : undefined);
				} catch (error) {
					if (error instanceof BaseHalfWorldExpressionError) {
						return { problem: `"sense" gives "${name}" its "${quantity}" as "${one}", which cannot be worked out: ${error.message}.` };
					}
					throw error;
				}
			}
			values.set(quantity as BaseHalfBoardChipQuantity, list as readonly (number | string)[]);
		}
		sense.set(name, (quantity, at) => {
			const list = values.get(quantity);
			return list?.map(one => {
				if (typeof one === 'number') {
					return one;
				}
				try {
					return evaluateBaseHalfWorldExpression(one, each => each === 't' ? at : undefined);
				} catch (error) {
					// An expression with no value at a time, as 1 / t at 0, reads 0 then.
					if (error instanceof BaseHalfWorldExpressionError) {
						return 0;
					}
					throw error;
				}
			});
		});
	}
	return { sense };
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
