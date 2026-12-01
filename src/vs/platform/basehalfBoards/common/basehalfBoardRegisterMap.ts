/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfWorldExpressionError, evaluateBaseHalfWorldExpression } from '../../basehalfWorlds/common/basehalfWorldExpressions.js';

/**
 * The register map of a part on a bus (docs/specs/board-running.md, "A part
 * of registers" and "A sensor chip", D207): its registers by their numbers,
 * with their names, the fields of their bits, and which the bus only reads;
 * and for a sensor chip, the quantities its outputs carry, each with the
 * form of its output and the settings its fields choose. A specific part is
 * the register map its data sheet prints, which a part file holds: the
 * engine knows none by its name. This module holds the map's form and works
 * a setting out from the fields; basehalfBoardRegisterMapReader.ts reads the
 * map from a file, and basehalfBoardRegisterParts.ts runs it.
 */

/** What a sensor chip may sense, each in its unit: g, degrees a second, degrees Celsius, millimetres, newtons. */
export const BASEHALF_BOARD_CHIP_QUANTITIES = ['acceleration', 'rotation', 'temperature', 'distance', 'force'] as const;
export type BaseHalfBoardChipQuantity = typeof BASEHALF_BOARD_CHIP_QUANTITIES[number];

/** The axes of a quantity of three axes, in their order. */
export const BASEHALF_BOARD_CHIP_AXES = ['x', 'y', 'z'] as const;

/**
 * How far a sensor chip's distance looks, in millimetres: what it senses with
 * nothing in front of it, in a world where a ray meets nothing and on a board
 * alone where the request gives it no distance; its own range, which its
 * registers set, holds it (D207).
 */
export const BASEHALF_BOARD_CHIP_FAR = 4000;

/**
 * A setting of a sensor chip: a number; an expression of its fields and its
 * registers by their names; or a table by fields, taken at the number the
 * fields make together, the first as its highest bits.
 */
export type BaseHalfBoardSetting = number | string | { readonly by: readonly string[]; readonly is: readonly (number | string)[] };

/** A field of a register: the register's number and its bits, from the highest to the lowest. */
export interface IBaseHalfBoardRegisterField {
	readonly register: number;
	readonly high: number;
	readonly low: number;
}

/** A quantity a sensor chip senses, the outputs that carry it, and what its settings are. */
export interface IBaseHalfBoardChipQuantity {
	/** Each output by its axis, `x`, `y`, or `z`, or `` for a quantity of one value, with the register it begins at. */
	readonly outputs: readonly { readonly axis: string; readonly register: number }[];
	readonly bytes: 1 | 2;
	/** Whether its first register holds its highest byte. */
	readonly order: 'big' | 'little';
	readonly signed: boolean;
	/** How many bits its count has: all of its bytes' where it gives none. */
	readonly bits?: BaseHalfBoardSetting;
	/** 1 where its count stands at the highest bits of its bytes. */
	readonly left?: BaseHalfBoardSetting;
	readonly scale: BaseHalfBoardSetting;
	readonly zero?: BaseHalfBoardSetting;
	readonly range?: BaseHalfBoardSetting;
	readonly rate: BaseHalfBoardSetting;
	readonly bandwidth?: BaseHalfBoardSetting;
	readonly delay?: BaseHalfBoardSetting;
	/** The density of its noise in its unit for a root hertz: one for every axis, or by axis. */
	readonly noise?: number | ReadonlyMap<string, number>;
	readonly bias?: number | ReadonlyMap<string, number>;
	readonly on?: BaseHalfBoardSetting;
}

/** What a part of registers is beside what each register holds at a reset. */
export interface IBaseHalfBoardRegisterMap {
	/** The registers by their names. */
	readonly names: ReadonlyMap<string, number>;
	/** The registers the bus only reads: an identity, a status, the outputs of a sensor chip. */
	readonly only: ReadonlySet<number>;
	readonly fields: ReadonlyMap<string, IBaseHalfBoardRegisterField>;
	/** The quantities of a sensor chip, by their names; none for a part of plain registers. */
	readonly senses: ReadonlyMap<BaseHalfBoardChipQuantity, IBaseHalfBoardChipQuantity>;
	/** The bit of the first byte that asks the register to go on by one after each byte, where the part has one. */
	readonly multiple?: number;
	/** The fastest clock of its bus the part takes, in hertz: a rating. */
	readonly hertz?: number;
	/** The time from its power coming to when it answers, in seconds. */
	readonly ready?: number;
	/** A field that, written 1, puts every register back to what it holds after a reset. */
	readonly resets?: string;
	/** The body of its board whose temperature it senses, where it names one. */
	readonly body?: string;
}

/** A whole number given as a number or as a text in sixteens, `"0x3B"`. */
export function baseHalfBoardWholeOf(value: unknown): number | undefined {
	if (typeof value === 'number') {
		return Number.isInteger(value) && value >= 0 ? value : undefined;
	}
	if (typeof value === 'string') {
		const text = value.trim();
		if (/^0x[0-9a-f]+$/i.test(text)) {
			return parseInt(text.slice(2), 16);
		}
		if (/^[0-9]+$/.test(text)) {
			return Number(text);
		}
	}
	return undefined;
}


/** The value of a field or a register by its name, from what the registers hold. */
export function baseHalfBoardFieldValue(map: IBaseHalfBoardRegisterMap, holds: Uint8Array, name: string): number | undefined {
	const field = map.fields.get(name);
	if (field) {
		return (holds[field.register] >> field.low) & ((1 << (field.high - field.low + 1)) - 1);
	}
	const register = map.names.get(name);
	return register === undefined ? undefined : holds[register];
}

/** The width of a field or a register by its name, in bits. */
function widthOfName(map: IBaseHalfBoardRegisterMap, name: string): number {
	const field = map.fields.get(name);
	return field ? field.high - field.low + 1 : 8;
}

/** Works a setting out from what the registers hold. A setting whose expression has no value is NaN. */
export function baseHalfBoardSettingValue(map: IBaseHalfBoardRegisterMap, holds: Uint8Array, setting: BaseHalfBoardSetting): number {
	const value = (name: string) => baseHalfBoardFieldValue(map, holds, name);
	const expression = (text: string) => {
		try {
			return evaluateBaseHalfWorldExpression(text, value);
		} catch (error) {
			if (error instanceof BaseHalfWorldExpressionError) {
				return NaN;
			}
			throw error;
		}
	};
	if (typeof setting === 'number') {
		return setting;
	}
	if (typeof setting === 'string') {
		return expression(setting);
	}
	let index = 0;
	for (const name of setting.by) {
		index = (index << widthOfName(map, name)) | (value(name) ?? 0);
	}
	const entry = setting.is[index];
	return typeof entry === 'number' ? entry : expression(entry);
}
