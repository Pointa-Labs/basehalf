/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfWorldExpressionError, evaluateBaseHalfWorldExpression } from '../../basehalfWorlds/common/basehalfWorldExpressions.js';

/**
 * The register map of a part on a bus (docs/specs/board-running.md, "A part
 * of registers" and "A sensor chip", D207): its registers by their numbers,
 * with their names, their widths (D213), the fields of their bits, and which
 * the bus only reads; and for a sensor chip, the quantities its outputs
 * carry, each with the form of its output and the settings its fields
 * choose; and for a part that keeps time, what its registers count and what
 * goes with it ("A part that keeps time", D213). A specific part is the
 * register map its data sheet prints, which a part file holds: the engine
 * knows none by its name. This module holds the map's form and works a
 * setting out from the fields; basehalfBoardRegisterMapReader.ts reads the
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

/** The most bytes a register is wide (D213). */
export const BASEHALF_BOARD_REGISTER_BYTES_MOST = 4;

/** What the pointer does after a register's last byte (D213): it goes on to the next, it stays, or it goes on and wraps after the last. */
export const BASEHALF_BOARD_POINTERS = ['next', 'stays', 'wraps'] as const;
export type BaseHalfBoardPointer = typeof BASEHALF_BOARD_POINTERS[number];

/**
 * The name an expression of a part with a battery reads as 1 while the part
 * runs from its battery and 0 while it runs from its supply (D213); no
 * register or field takes it.
 */
export const BASEHALF_BOARD_BATTERY_NAME = 'battery';

/**
 * A setting of a sensor chip: a number; an expression of its fields and its
 * registers by their names; or a table by fields, taken at the number the
 * fields make together, the first as its highest bits.
 */
export type BaseHalfBoardSetting = number | string | { readonly by: readonly string[]; readonly is: readonly (number | string)[] };

/**
 * A field of a register: the register's number and its bits, from the
 * highest to the lowest, and what a write does to it, where its data sheet
 * says (D213): `read` for a field a write leaves as it is, `clear` for a flag
 * that a write of 0 clears and a write of 1 leaves.
 */
export interface IBaseHalfBoardRegisterField {
	readonly register: number;
	readonly high: number;
	readonly low: number;
	readonly only?: 'read' | 'clear';
}

/** A quantity a sensor chip senses, the outputs that carry it, and what its settings are. */
export interface IBaseHalfBoardChipQuantity {
	/** Each output by its axis, `x`, `y`, or `z`, or `` for a quantity of one value, with the register it begins at. */
	readonly outputs: readonly { readonly axis: string; readonly register: number }[];
	readonly bytes: 1 | 2;
	/** Whether each output is one register as wide as the output, and not the registers from it on, one byte each (D213). */
	readonly wide?: boolean;
	/** Whether its first register holds its highest byte. */
	readonly order: 'big' | 'little';
	readonly signed: boolean;
	/** How many bits its count has: all of its bytes' where it gives none. */
	readonly bits?: BaseHalfBoardSetting;
	/** 1 where its count stands at the highest bits of its bytes. */
	readonly left?: BaseHalfBoardSetting;
	/** Where the lowest bit of its count stands in its bytes, which `left` sets where it is not given (D213). */
	readonly shift?: BaseHalfBoardSetting;
	readonly scale: BaseHalfBoardSetting;
	readonly zero?: BaseHalfBoardSetting;
	readonly range?: BaseHalfBoardSetting;
	readonly rate: BaseHalfBoardSetting;
	/** The time from its power or its `on` to its first reading, in seconds: a period of its rate where it gives none (D213). */
	readonly first?: BaseHalfBoardSetting;
	readonly bandwidth?: BaseHalfBoardSetting;
	readonly delay?: BaseHalfBoardSetting;
	/** The density of its noise in its unit for a root hertz: one for every axis, or by axis. */
	readonly noise?: number | ReadonlyMap<string, number>;
	readonly bias?: number | ReadonlyMap<string, number>;
	readonly on?: BaseHalfBoardSetting;
}

/** The units a part that keeps time counts, in the order they carry (D213). */
export const BASEHALF_BOARD_TIME_UNITS = ['second', 'minute', 'hour', 'weekday', 'date', 'month', 'year'] as const;
export type BaseHalfBoardTimeUnit = typeof BASEHALF_BOARD_TIME_UNITS[number];

/**
 * What the registers of a part that keeps time count, and how its count runs
 * (D213): the field or register that holds each unit, in BCD; the field of
 * one bit that puts its hours in their 12-hour form; the least and the most
 * of its day of the week; its century's bit; the time from a restart of its
 * divider to its first step; the register a write of which restarts the
 * divider; whether its oscillator runs and whether its divider is held, as
 * expressions of its fields; and the field set when its oscillator stops.
 */
export interface IBaseHalfBoardCount {
	readonly units: ReadonlyMap<BaseHalfBoardTimeUnit, string>;
	readonly twelve?: string;
	readonly weekdays: readonly [number, number];
	readonly century?: string;
	readonly first: number;
	readonly restarts?: number;
	readonly oscillator?: BaseHalfBoardSetting;
	readonly hold?: BaseHalfBoardSetting;
	readonly stopped?: string;
}

/** The crystal a part counts on (D213): its frequency, and its spread from its data sheet, in parts a million either way, over spans of the air. */
export interface IBaseHalfBoardCrystal {
	readonly hertz: number;
	readonly ppm?: readonly (readonly [number, number, number])[];
}

/** A part's backup supply (D213): the pin it comes in on, what the part draws from it while it runs from it, and whether it answers its bus then. */
export interface IBaseHalfBoardBattery {
	readonly pin: string;
	readonly amps: number;
	readonly answers: boolean;
}

/**
 * A pin a part drives, open drain (D213): a square wave of its frequency
 * while `on` is not 0, with the edge that falls at each step of the count;
 * and otherwise low while `low` is not 0, and let go else.
 */
export interface IBaseHalfBoardOutput {
	readonly wave?: BaseHalfBoardSetting;
	readonly on?: BaseHalfBoardSetting;
	readonly low?: BaseHalfBoardSetting;
	readonly steps: 'fall' | 'rise';
}

/**
 * An alarm of a part that keeps time (D213): the field of its flag; whether
 * the flag is set at every step at which its comparisons hold, or only at
 * the step at which they begin to; and each unit it compares, with the field
 * or the number the unit is held against and whether that comparison is
 * made.
 */
export interface IBaseHalfBoardAlarm {
	readonly flag: string;
	readonly sets: 'every' | 'start';
	readonly compares: readonly { readonly unit: BaseHalfBoardTimeUnit; readonly is: string | number; readonly when?: BaseHalfBoardSetting }[];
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
	/** The registers wider than a byte, by their numbers, with their widths in bytes (D213). */
	readonly widths?: ReadonlyMap<number, number>;
	/** The registers whose lowest byte the bus moves first (D213). */
	readonly little?: ReadonlySet<number>;
	/** What the pointer does after a register's last byte: `next` where it is not given (D213). */
	readonly pointer?: BaseHalfBoardPointer;
	/** The highest register the part gives, after which a pointer that wraps comes back to 0 (D213). */
	readonly last?: number;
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
	/** What its registers count, for a part that keeps time (D213). */
	readonly counts?: IBaseHalfBoardCount;
	readonly crystal?: IBaseHalfBoardCrystal;
	readonly battery?: IBaseHalfBoardBattery;
	/** The pins it drives, by their names (D213). */
	readonly outputs?: ReadonlyMap<string, IBaseHalfBoardOutput>;
	readonly alarms?: readonly IBaseHalfBoardAlarm[];
	/** The fields and registers whose behaviour the run does not run, by their names (D213). */
	readonly notRun?: readonly string[];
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

/** The pins a part of registers has beside its bus and its supply (D213): its battery's, and those it drives. */
export function baseHalfBoardRegisterPins(map: IBaseHalfBoardRegisterMap | undefined): readonly string[] {
	return [...map?.battery ? [map.battery.pin] : [], ...map?.outputs?.keys() ?? []];
}

/** How many bytes a register is wide: 1 where the map gives no width (D213). */
export function baseHalfBoardRegisterWidth(map: IBaseHalfBoardRegisterMap | undefined, register: number): number {
	return map?.widths?.get(register) ?? 1;
}

/** The bits of a value from its bit `low` on, `count` of them: arithmetic, so that a register of 32 bits is right. */
export function baseHalfBoardBitsOf(value: number, low: number, count: number): number {
	return Math.floor(value / 2 ** low) % 2 ** count;
}

/** A value with its bits from `low` on, `count` of them, put to `bits`. */
export function baseHalfBoardWithBits(value: number, low: number, count: number, bits: number): number {
	const old = baseHalfBoardBitsOf(value, low, count);
	return value + (baseHalfBoardBitsOf(bits, 0, count) - old) * 2 ** low;
}

/** The value of a field or a register by its name, from what the registers hold. */
export function baseHalfBoardFieldValue(map: IBaseHalfBoardRegisterMap, holds: ArrayLike<number>, name: string): number | undefined {
	const field = map.fields.get(name);
	if (field) {
		return baseHalfBoardBitsOf(holds[field.register], field.low, field.high - field.low + 1);
	}
	const register = map.names.get(name);
	return register === undefined ? undefined : holds[register];
}

/** The width of a field or a register by its name, in bits. */
function widthOfName(map: IBaseHalfBoardRegisterMap, name: string): number {
	const field = map.fields.get(name);
	if (field) {
		return field.high - field.low + 1;
	}
	const register = map.names.get(name);
	return 8 * (register === undefined ? 1 : baseHalfBoardRegisterWidth(map, register));
}

/**
 * Works a setting out from what the registers hold. A setting whose
 * expression has no value is NaN. `battery`, where given, is the value of
 * the name a part with a battery reads (D213).
 */
export function baseHalfBoardSettingValue(map: IBaseHalfBoardRegisterMap, holds: ArrayLike<number>, setting: BaseHalfBoardSetting, battery?: number): number {
	const value = (name: string) => name === BASEHALF_BOARD_BATTERY_NAME && battery !== undefined ? battery : baseHalfBoardFieldValue(map, holds, name);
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
		index = index * 2 ** widthOfName(map, name) + (value(name) ?? 0);
	}
	const entry = setting.is[index];
	return typeof entry === 'number' ? entry : expression(entry);
}
