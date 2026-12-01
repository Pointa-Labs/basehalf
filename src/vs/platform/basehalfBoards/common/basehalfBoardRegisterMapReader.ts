/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { Node } from '../../../base/common/json.js';
import { BaseHalfWorldExpressionError, baseHalfWorldExpressionNames, evaluateBaseHalfWorldExpression } from '../../basehalfWorlds/common/basehalfWorldExpressions.js';
import { readBaseHalfBoardTimeForms } from './basehalfBoardRegisterCountReader.js';
import { BASEHALF_BOARD_BATTERY_NAME, BASEHALF_BOARD_CHIP_AXES, BASEHALF_BOARD_CHIP_QUANTITIES, BASEHALF_BOARD_POINTERS, BASEHALF_BOARD_REGISTER_BYTES_MOST, BaseHalfBoardChipQuantity, BaseHalfBoardPointer, BaseHalfBoardSetting, IBaseHalfBoardChipQuantity, IBaseHalfBoardRegisterField, IBaseHalfBoardRegisterMap, baseHalfBoardWholeOf } from './basehalfBoardRegisterMap.js';

/**
 * Reads the register map of a part on a bus from a board's model or a part
 * file (docs/specs/board-running.md, "A part of registers" and "A sensor
 * chip", D207), each wrong thing at its place. It stands apart from the
 * map's form, which the engine's own sources take without the reader of
 * files and its parse tree.
 */

/** How a reader of a board's file lets this module read and fail at a place. */
export interface IBaseHalfBoardRegisterMapReader {
	fail(path: string, node: Node, message: string): undefined;
	fields(node: Node, path: string, allowed: readonly string[]): Map<string, Node> | undefined;
	number(node: Node, path: string): number | undefined;
}

/** What a register's name and a field's are: letters, digits, and `_`, starting with a letter. */
const REGISTER_NAME = /^[A-Za-z][A-Za-z0-9_]*$/;

const QUANTITY_FIELDS = ['axes', 'at', 'bytes', 'order', 'signed', 'bits', 'left', 'shift', 'scale', 'zero', 'range', 'rate', 'first', 'bandwidth', 'delay', 'noise', 'bias', 'on', 'from'];

/** The fields of a register written as an object. */
const REGISTER_FIELDS = ['name', 'holds', 'only', 'fields', 'bytes', 'order', 'from'];

/** The pins a part of registers drives and draws from beside its bus, which its part needs (D213): its battery's and its outputs'. */
export interface IBaseHalfBoardRegisterMapRead {
	readonly registers: Map<number, number>;
	readonly map: IBaseHalfBoardRegisterMap;
	readonly pins: readonly string[];
}

/**
 * Reads the registers of a part of registers, and the quantities of a sensor
 * chip where it has `senses`: what each register holds at a reset, by its
 * number, and the rest of its map. In a part file each register written as
 * an object and each quantity says its own place in the data sheet, `from`.
 * Nothing, with the errors at their places, for a map that is wrong.
 */
export function readBaseHalfBoardRegisterMap(reader: IBaseHalfBoardRegisterMapReader, path: string, nodes: {
	readonly registers?: Node; readonly senses?: Node; readonly multiple?: Node; readonly hertz?: Node; readonly ready?: Node; readonly resets?: Node;
	readonly pointer?: Node; readonly counts?: Node; readonly crystal?: Node; readonly battery?: Node; readonly outputs?: Node; readonly alarms?: Node; readonly notRun?: Node;
}, partFile: boolean): IBaseHalfBoardRegisterMapRead | undefined {
	let wrong = false;
	const fail = (at: string, node: Node, message: string): undefined => {
		wrong = true;
		return reader.fail(at, node, message);
	};
	const registers = new Map<number, number>();
	const names = new Map<string, number>();
	const only = new Set<number>();
	const fields = new Map<string, IBaseHalfBoardRegisterField>();
	/** The registers wider than a byte, and those whose lowest byte goes first (D213). */
	const widths = new Map<number, number>();
	const little = new Set<number>();
	const example = '{ "0x75": { "name": "WHO_AM_I", "holds": "0x68", "only": "read" }, "0x1C": { "name": "ACCEL_CONFIG", "fields": { "AFS_SEL": [4, 3] } } }';
	if (nodes.registers && nodes.registers.type !== 'object') {
		fail(`${path}.registers`, nodes.registers, `"registers" gives the part's registers, each by its number, as the byte it holds or as what its data sheet's register map says of it: ${example}.`);
	}
	/** The bits each register's fields take, which no two fields share. */
	const taken = new Map<number, number>();
	for (const property of nodes.registers?.type === 'object' ? nodes.registers.children ?? [] : []) {
		const key = String(property.children?.[0]?.value);
		const valueNode = property.children?.[1];
		const at = `${path}.registers.${key}`;
		const register = baseHalfBoardWholeOf(key);
		if (register === undefined || register > 0xff || registers.has(register)) {
			fail(at, property, register !== undefined && registers.has(register) ? `The register ${register} is given twice.` : `A register is named by its number from 0 to 255, in tens or in sixteens ("0x0F"); "${key}" is neither.`);
			continue;
		}
		if (!valueNode) {
			continue;
		}
		if (valueNode.type !== 'object') {
			const value = baseHalfBoardWholeOf(valueNode.value);
			if (value === undefined || value > 0xff) {
				fail(at, valueNode, `A register holds one byte: a whole number from 0 to 255, or a text in sixteens ("0x80"), or it is an object of what its data sheet says of it: ${example}.`);
				continue;
			}
			if (partFile) {
				fail(at, valueNode, `In a part file a register says where in its data sheet it is: { "holds": ${value}, "from": "p. 8, Register Map" }.`);
				continue;
			}
			registers.set(register, value);
			continue;
		}
		const own = reader.fields(valueNode, at, REGISTER_FIELDS);
		if (!own) {
			wrong = true;
			continue;
		}
		// How wide it is, and the order its bytes go in (D213).
		let bytes = 1;
		const bytesNode = own.get('bytes');
		if (bytesNode) {
			const value = bytesNode.value;
			if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > BASEHALF_BOARD_REGISTER_BYTES_MOST) {
				fail(`${at}.bytes`, bytesNode, `"bytes" is how wide the register is, as its data sheet prints it: a whole number of bytes from 1 to ${BASEHALF_BOARD_REGISTER_BYTES_MOST}, as 2 for a register of 16 bits.`);
			} else {
				bytes = value;
				if (bytes > 1) {
					widths.set(register, bytes);
				}
			}
		}
		const orderNode = own.get('order');
		if (orderNode) {
			if (orderNode.value !== 'big' && orderNode.value !== 'little') {
				fail(`${at}.order`, orderNode, '"order" is "big" where the bus moves the register\'s highest byte first, and "little" where it moves its lowest first.');
			} else if (orderNode.value === 'little') {
				little.add(register);
			}
		}
		const bits = 8 * bytes;
		let holds = 0;
		const holdsNode = own.get('holds');
		if (holdsNode) {
			const value = baseHalfBoardWholeOf(holdsNode.value);
			if (value === undefined || value >= 2 ** bits) {
				fail(`${at}.holds`, holdsNode, bytes === 1 ? '"holds" is the byte the register holds after a reset: a whole number from 0 to 255, or a text in sixteens ("0x40").'
					: `"holds" is what the register of ${bytes} bytes holds after a reset: a whole number from 0 to ${2 ** bits - 1}, or a text in sixteens ("0x${'0'.repeat(2 * bytes - 2)}54").`);
			} else {
				holds = value;
			}
		}
		registers.set(register, holds);
		const nameNode = own.get('name');
		if (nameNode) {
			const name = nameNode.type === 'string' ? nameNode.value as string : undefined;
			if (name === undefined || !REGISTER_NAME.test(name)) {
				fail(`${at}.name`, nameNode, '"name" is the register\'s name in its data sheet: letters, digits, and "_", starting with a letter, as "PWR_MGMT_1".');
			} else if (name === BASEHALF_BOARD_BATTERY_NAME) {
				fail(`${at}.name`, nameNode, `"${name}" is the name an expression of the part reads while it runs from its battery: name the register otherwise, as its data sheet does in capitals.`);
			} else if (names.has(name) || fields.has(name)) {
				fail(`${at}.name`, nameNode, `"${name}" names a register or a field already: each name is once in the part.`);
			} else {
				names.set(name, register);
			}
		}
		const onlyNode = own.get('only');
		if (onlyNode) {
			if (onlyNode.value !== 'read') {
				fail(`${at}.only`, onlyNode, '"only" is "read" for a register the bus only reads, as an identity, a status, or an output.');
			} else {
				only.add(register);
			}
		}
		const fieldsNode = own.get('fields');
		if (fieldsNode && fieldsNode.type !== 'object') {
			fail(`${at}.fields`, fieldsNode, '"fields" gives the register\'s fields by their names in its data sheet, each its bit or its bits from the highest to the lowest: { "SLEEP": 6, "CLKSEL": [2, 0] }.');
		}
		for (const field of fieldsNode?.type === 'object' ? fieldsNode.children ?? [] : []) {
			const fieldName = String(field.children?.[0]?.value);
			let bitsNode = field.children?.[1];
			const fieldAt = `${at}.fields.${fieldName}`;
			if (!REGISTER_NAME.test(fieldName)) {
				fail(fieldAt, field, `"${fieldName}" is no name of a field: letters, digits, and "_", starting with a letter.`);
				continue;
			}
			if (fieldName === BASEHALF_BOARD_BATTERY_NAME) {
				fail(fieldAt, field, `"${fieldName}" is the name an expression of the part reads while it runs from its battery: name the field otherwise, as its data sheet does in capitals.`);
				continue;
			}
			if (names.has(fieldName) || fields.has(fieldName)) {
				fail(fieldAt, field, `"${fieldName}" names a register or a field already: each name is once in the part.`);
				continue;
			}
			// A field written as an object says what a write does to it (D213).
			let fieldOnly: 'read' | 'clear' | undefined;
			if (bitsNode?.type === 'object') {
				const fieldOwn = reader.fields(bitsNode, fieldAt, ['bits', 'only']);
				if (!fieldOwn) {
					wrong = true;
					continue;
				}
				const fieldOnlyNode = fieldOwn.get('only');
				if (fieldOnlyNode && fieldOnlyNode.value !== 'read' && fieldOnlyNode.value !== 'clear') {
					fail(`${fieldAt}.only`, fieldOnlyNode, '"only" of a field is "read" for a field a write leaves as it is, and "clear" for a flag that a write of 0 clears and a write of 1 leaves as it is.');
					continue;
				}
				fieldOnly = fieldOnlyNode?.value as 'read' | 'clear' | undefined;
				bitsNode = fieldOwn.get('bits');
				if (!bitsNode) {
					fail(fieldAt, field, `A field written as an object gives its "bits", its bit or its bits from the highest to the lowest, beside what a write does to it: { "bits": 1, "only": "clear" }.`);
					continue;
				}
			}
			const range = bitsNode?.type === 'number' ? [bitsNode.value as number, bitsNode.value as number]
				: bitsNode?.type === 'array' && (bitsNode.children ?? []).length === 2 ? (bitsNode.children ?? []).map(child => child.type === 'number' ? child.value as number : NaN) : undefined;
			if (!range || !range.every(bit => Number.isInteger(bit) && bit >= 0 && bit < bits) || range[0] < range[1]) {
				fail(fieldAt, bitsNode ?? field, `A field is its bit, from 0 to ${bits - 1}, or its bits from the highest to the lowest, as [4, 3]${bytes > 1 ? `, in the register of ${bytes} bytes` : ''}; "${fieldName}" is neither.`);
				continue;
			}
			const mask = (2 ** (range[0] - range[1] + 1) - 1) * 2 ** range[1];
			const before = taken.get(register) ?? 0;
			if (Math.floor(before / 2 ** range[1]) % 2 ** (range[0] - range[1] + 1) !== 0) {
				fail(fieldAt, bitsNode ?? field, `"${fieldName}" takes a bit that another field of the register takes: two fields share no bit.`);
				continue;
			}
			taken.set(register, before + mask);
			fields.set(fieldName, { register, high: range[0], low: range[1], ...fieldOnly !== undefined ? { only: fieldOnly } : {} });
		}
		const fromNode = own.get('from');
		if (fromNode && (fromNode.type !== 'string' || (fromNode.value as string).trim().length === 0)) {
			fail(`${at}.from`, fromNode, 'The place of the register in the data sheet is text in quotes: "p. 41, Register 107".');
		} else if (partFile && !fromNode) {
			fail(at, valueNode, `In a part file each register says where in its data sheet it is, as "from": "p. 41, Register 107"; the register ${key} does not.`);
		}
	}

	/** The width of a field or a register, by its name, in bits; and of `battery` in a part with a battery, one (D213). */
	const hasBattery = nodes.battery !== undefined;
	const widthOf = (name: string): number | undefined => {
		const field = fields.get(name);
		const register = names.get(name);
		return field ? field.high - field.low + 1 : register !== undefined ? 8 * (widths.get(register) ?? 1) : name === BASEHALF_BOARD_BATTERY_NAME && hasBattery ? 1 : undefined;
	};
	const known = () => [...names.keys(), ...fields.keys()];
	const knownText = () => known().length > 0 ? known().map(name => `"${name}"`).join(', ') : 'none: name them in "registers"';

	/** A setting: a number, an expression of the part's names, or a table by fields. */
	const setting = (node: Node | undefined, at: string): BaseHalfBoardSetting | undefined => {
		if (!node) {
			return undefined;
		}
		const expression = (text: string, where: string, owner: Node): string | undefined => {
			const unknown = baseHalfWorldExpressionNames(text).filter(name => widthOf(name) === undefined);
			if (unknown.length > 0) {
				return fail(where, owner, `"${text}" names ${unknown.map(name => `"${name}"`).join(', ')}, which ${unknown.length === 1 ? 'is no field or register' : 'are no fields or registers'} of the part; its names are ${knownText()}.`);
			}
			try {
				evaluateBaseHalfWorldExpression(text, () => 1);
			} catch (error) {
				if (error instanceof BaseHalfWorldExpressionError) {
					return fail(where, owner, `"${text}" cannot be worked out: ${error.message}.`);
				}
				throw error;
			}
			return text;
		};
		if (node.type === 'number') {
			return node.value as number;
		}
		if (node.type === 'string') {
			return expression(node.value as string, at, node);
		}
		if (node.type === 'object') {
			const own = reader.fields(node, at, ['by', 'is']);
			if (!own) {
				wrong = true;
				return undefined;
			}
			const byNode = own.get('by'), isNode = own.get('is');
			const by = byNode?.type === 'string' ? [byNode.value as string] : byNode?.type === 'array' ? (byNode.children ?? []).map(child => child.type === 'string' ? child.value as string : '') : undefined;
			if (!byNode || !by || by.length === 0) {
				return fail(`${at}.by`, byNode ?? node, '"by" names the field the table is taken by, or several, the first as the highest bits: "AFS_SEL" or ["FULL_RES", "RANGE"].');
			}
			const unknown = by.filter(name => widthOf(name) === undefined);
			if (unknown.length > 0) {
				return fail(`${at}.by`, byNode, `"by" names ${unknown.map(name => `"${name || '?'}"`).join(', ')}, which ${unknown.length === 1 ? 'is no field or register' : 'are no fields or registers'} of the part; its names are ${knownText()}.`);
			}
			const width = by.reduce((sum, name) => sum + widthOf(name)!, 0);
			const count = 2 ** width;
			if (!isNode || isNode.type !== 'array') {
				return fail(`${at}.is`, isNode ?? node, `"is" is the list of what the setting is at each value of ${by.map(name => `"${name}"`).join(' and ')}, from 0 to ${count - 1}: ${count} entries.`);
			}
			const entries: (number | string)[] = [];
			(isNode.children ?? []).forEach((child, index) => {
				if (child.type === 'number') {
					entries.push(child.value as number);
				} else if (child.type === 'string') {
					const text = expression(child.value as string, `${at}.is[${index}]`, child);
					entries.push(text ?? 0);
				} else {
					fail(`${at}.is[${index}]`, child, 'An entry of a table is a number or an expression in quotes.');
				}
			});
			if (entries.length !== count) {
				return fail(`${at}.is`, isNode, `${by.map(name => `"${name}"`).join(' and ')} ${by.length === 1 ? 'takes' : 'take'} ${count} values, from 0 to ${count - 1}, and the table has ${entries.length} entries: give one for each value, as the data sheet's table does, with the value of a reserved setting where it says what that is.`);
			}
			return { by, is: entries };
		}
		return fail(at, node, `"${at.slice(at.lastIndexOf('.') + 1)}" is a number, an expression of the part's fields in quotes, or a table by a field, { "by": "AFS_SEL", "is": [16384, 8192, 4096, 2048] }.`);
	};

	const senses = new Map<BaseHalfBoardChipQuantity, IBaseHalfBoardChipQuantity>();
	/** Each register an output takes, by the quantity that takes it. */
	const outputRegisters = new Map<number, string>();
	if (nodes.senses && nodes.senses.type !== 'object') {
		fail(`${path}.senses`, nodes.senses, `"senses" gives the quantities the chip senses, by their names (${BASEHALF_BOARD_CHIP_QUANTITIES.map(name => `"${name}"`).join(', ')}), each with its outputs and settings.`);
	}
	for (const property of nodes.senses?.type === 'object' ? nodes.senses.children ?? [] : []) {
		const quantity = String(property.children?.[0]?.value);
		const node = property.children?.[1];
		const at = `${path}.senses.${quantity}`;
		if (!(BASEHALF_BOARD_CHIP_QUANTITIES as readonly string[]).includes(quantity)) {
			fail(at, property, `"${quantity}" is no quantity a sensor chip senses: ${BASEHALF_BOARD_CHIP_QUANTITIES.map(name => `"${name}"`).join(', ')}.`);
			continue;
		}
		if (!node) {
			continue;
		}
		const own = reader.fields(node, at, QUANTITY_FIELDS);
		if (!own) {
			wrong = true;
			continue;
		}
		// Its outputs: the register of each axis, or of its one value.
		const outputs: { axis: string; register: number }[] = [];
		const axesNode = own.get('axes'), atNode = own.get('at');
		if ((axesNode ? 1 : 0) + (atNode ? 1 : 0) !== 1) {
			fail(at, node, `A quantity gives where its outputs are: "axes", the register each of "x", "y", and "z" begins at, for a quantity of three axes, or "at", the register its one value begins at.`);
			continue;
		}
		if (axesNode) {
			if (axesNode.type !== 'object' || (axesNode.children ?? []).length === 0) {
				fail(`${at}.axes`, axesNode, '"axes" gives the register each axis\'s output begins at: { "x": "0x3B", "y": "0x3D", "z": "0x3F" }.');
				continue;
			}
			for (const axis of axesNode.children ?? []) {
				const name = String(axis.children?.[0]?.value);
				const register = baseHalfBoardWholeOf(axis.children?.[1]?.value);
				if (!(BASEHALF_BOARD_CHIP_AXES as readonly string[]).includes(name) || outputs.some(output => output.axis === name)) {
					fail(`${at}.axes.${name}`, axis, `"${name}" is no axis: "x", "y", and "z", each once.`);
				} else if (register === undefined || register > 0xff) {
					fail(`${at}.axes.${name}`, axis.children?.[1] ?? axis, 'An output begins at a register by its number from 0 to 255, in tens or in sixteens ("0x3B").');
				} else {
					outputs.push({ axis: name, register });
				}
			}
		} else if (atNode) {
			const register = baseHalfBoardWholeOf(atNode.value);
			if (register === undefined || register > 0xff) {
				fail(`${at}.at`, atNode, '"at" is the register its output begins at, by its number from 0 to 255, in tens or in sixteens ("0x41").');
			} else {
				outputs.push({ axis: '', register });
			}
		}
		const bytesNode = own.get('bytes');
		const bytes = bytesNode ? bytesNode.value : 2;
		if (bytes !== 1 && bytes !== 2) {
			fail(`${at}.bytes`, bytesNode!, '"bytes" is how many bytes each output has: 1 or 2.');
			continue;
		}
		const orderNode = own.get('order');
		if (orderNode && orderNode.value !== 'big' && orderNode.value !== 'little') {
			fail(`${at}.order`, orderNode, '"order" is "big" where an output\'s first register holds its highest byte, and "little" where it holds its lowest.');
		}
		const signedNode = own.get('signed');
		if (signedNode && signedNode.type !== 'boolean') {
			fail(`${at}.signed`, signedNode, '"signed" is true for a count in two\'s complement, and false for one that is never below 0.');
		}
		// An output that begins at a register as wide as the output is that register; else it takes the registers from it on, one
		// byte each (D213).
		let wideOutputs: boolean | undefined;
		for (const output of outputs) {
			const where = `${at}.${output.axis ? `axes.${output.axis}` : 'at'}`;
			const width = widths.get(output.register) ?? 1;
			const wide = width > 1;
			if (wide && width !== bytes) {
				fail(where, (axesNode ?? atNode)!, `An output of ${bytes} ${bytes === 1 ? 'byte' : 'bytes'} begins at the register ${output.register}, which "registers" gives ${width} bytes wide: an output that is one register is as wide as it.`);
				continue;
			}
			if (wideOutputs !== undefined && wideOutputs !== wide) {
				fail(where, (axesNode ?? atNode)!, 'The outputs of a quantity are each one wide register, or each the registers from one on, one byte each: not some of each.');
				continue;
			}
			wideOutputs = wide;
			for (let index = 0; index < (wide ? 1 : bytes); index++) {
				const register = output.register + index;
				const other = outputRegisters.get(register);
				if (register > 0xff || other !== undefined) {
					fail(where, (axesNode ?? atNode)!, register > 0xff ? 'An output runs beyond the register 255.' : `An output takes the register ${register}, which ${other} takes too: two outputs share no register.`);
				} else if (index > 0 && widths.has(register)) {
					fail(where, (axesNode ?? atNode)!, `An output of ${bytes} bytes from the register ${output.register} takes the register ${register} as its next byte, and "registers" gives that register ${widths.get(register)} bytes wide.`);
				} else if ([...fields.values()].some(field => field.register === register) || (registers.get(register) ?? 0) !== 0) {
					fail(where, (axesNode ?? atNode)!, `An output takes the register ${register}, which "registers" gives fields or a byte it holds: the register of an output holds the output, and may be given a name alone.`);
				} else {
					outputRegisters.set(register, `"${quantity}"${output.axis ? ` of its "${output.axis}"` : ''}`);
					only.add(register);
				}
			}
		}
		const settingOf = (name: string) => setting(own.get(name), `${at}.${name}`);
		const scale = settingOf('scale');
		const rate = settingOf('rate');
		if (!own.get('scale') || !own.get('rate')) {
			fail(at, node, `A quantity gives its "scale", the counts of one unit of it, and its "rate", its readings a second, each from the data sheet: "scale": { "by": "AFS_SEL", "is": [16384, 8192, 4096, 2048] }, "rate": 1000.`);
			continue;
		}
		const byAxis = (name: string): number | ReadonlyMap<string, number> | undefined => {
			const valueNode = own.get(name);
			if (!valueNode) {
				return undefined;
			}
			if (valueNode.type === 'object') {
				const values = new Map<string, number>();
				for (const axis of valueNode.children ?? []) {
					const axisName = String(axis.children?.[0]?.value);
					const value = axis.children?.[1]?.value;
					if (!outputs.some(output => output.axis === axisName) || typeof value !== 'number' || !Number.isFinite(value) || (name === 'noise' && value < 0)) {
						fail(`${at}.${name}.${axisName}`, axis, `"${name}" of an axis is a number${name === 'noise' ? ' not below 0' : ''} for an axis of the quantity: ${outputs.map(output => `"${output.axis}"`).join(', ')}.`);
					} else {
						values.set(axisName, value);
					}
				}
				return values;
			}
			const value = reader.number(valueNode, `${at}.${name}`);
			if (value === undefined) {
				wrong = true;
				return undefined;
			}
			if (name === 'noise' && value < 0) {
				return fail(`${at}.${name}`, valueNode, `"noise" is the density of the quantity's noise for a root hertz, not below 0; it is ${value}.`);
			}
			return value;
		};
		const noise = byAxis('noise');
		const bias = byAxis('bias');
		const fromNode = own.get('from');
		if (fromNode && (fromNode.type !== 'string' || (fromNode.value as string).trim().length === 0)) {
			fail(`${at}.from`, fromNode, 'The place of the quantity\'s figures in the data sheet is text in quotes: "pp. 12-13, 30".');
		} else if (partFile && !fromNode) {
			fail(at, node, `In a part file each quantity says where in its data sheet its figures are, as "from": "pp. 12-13, 30"; "${quantity}" does not.`);
		}
		if (outputs.length === 0 || scale === undefined || rate === undefined) {
			continue;
		}
		senses.set(quantity as BaseHalfBoardChipQuantity, {
			outputs, bytes, order: orderNode?.value === 'little' ? 'little' : 'big', signed: signedNode?.value === true, scale, rate, ...wideOutputs ? { wide: true } : {},
			...optional('bits', settingOf('bits')), ...optional('left', settingOf('left')), ...optional('shift', settingOf('shift')), ...optional('first', settingOf('first')),
			...optional('zero', settingOf('zero')), ...optional('range', settingOf('range')),
			...optional('bandwidth', settingOf('bandwidth')), ...optional('delay', settingOf('delay')), ...optional('on', settingOf('on')),
			...optional('noise', noise), ...optional('bias', bias)
		});
	}

	// The bit of the first byte that moves the register on, the fastest clock, the time to answer, and the field that resets.
	let multiple: number | undefined;
	if (nodes.multiple) {
		multiple = nodes.multiple.type === 'number' && Number.isInteger(nodes.multiple.value) && nodes.multiple.value >= 0 && nodes.multiple.value <= 7 ? nodes.multiple.value as number : undefined;
		if (multiple === undefined) {
			fail(`${path}.multiple`, nodes.multiple, '"multiple" is the bit, from 0 to 7, of the first byte that asks the register to go on by one after each byte, as the data sheet names it.');
		}
	}
	const positive = (node: Node | undefined, name: string, none = false): number | undefined => {
		if (!node) {
			return undefined;
		}
		const value = reader.number(node, `${path}.${name}`);
		if (value === undefined) {
			wrong = true;
			return undefined;
		}
		if (none ? !(value >= 0) : !(value > 0)) {
			return fail(`${path}.${name}`, node, `"${name}" is ${none ? 'not below 0' : 'larger than 0'}; it is ${value}.`);
		}
		return value;
	};
	const hertz = positive(nodes.hertz, 'hertz');
	const ready = positive(nodes.ready, 'ready', true);
	let resets: string | undefined;
	if (nodes.resets) {
		const name = nodes.resets.type === 'string' ? nodes.resets.value as string : undefined;
		const field = name !== undefined ? fields.get(name) : undefined;
		if (!field || field.high !== field.low) {
			fail(`${path}.resets`, nodes.resets, `"resets" names a field of one bit that, written 1, resets every register, as "DEVICE_RESET"; the part's fields are ${fields.size > 0 ? [...fields.keys()].map(each => `"${each}"`).join(', ') : 'none'}.`);
		} else {
			resets = name;
		}
	}
	// What the pointer does after a register's last byte (D213).
	let pointer: BaseHalfBoardPointer | undefined;
	if (nodes.pointer) {
		if (!(BASEHALF_BOARD_POINTERS as readonly unknown[]).includes(nodes.pointer.value)) {
			fail(`${path}.pointer`, nodes.pointer, '"pointer" is what the pointer does after a register\'s last byte, as the data sheet says: "next", on to the next register; "stays", on the same register, which a read gives again; or "wraps", on to the next and after the part\'s last register to 0.');
		} else {
			pointer = nodes.pointer.value as BaseHalfBoardPointer;
		}
	}
	// The fields and registers whose behaviour the run does not run, said where firmware writes them (D213).
	let notRun: string[] | undefined;
	if (nodes.notRun) {
		const listed = nodes.notRun.type === 'array' ? (nodes.notRun.children ?? []).map(child => child.type === 'string' ? child.value as string : '') : undefined;
		const unknown = listed?.filter(name => !fields.has(name) && !names.has(name));
		if (!listed || listed.length === 0 || (unknown?.length ?? 0) > 0) {
			fail(`${path}.notRun`, nodes.notRun, `"notRun" lists the fields and registers whose behaviour the run does not run, by their names: ["CONV", "AGING"]${unknown && unknown.length > 0 ? `; ${unknown.map(name => `"${name || '?'}"`).join(', ')} ${unknown.length === 1 ? 'is no field or register' : 'are no fields or registers'} of the part` : ''}.`);
		} else {
			notRun = [...new Set(listed)];
		}
	}
	// What a part that keeps time counts, its crystal, its battery, its outputs, and its alarms (D213).
	const time = readBaseHalfBoardTimeForms(reader, path, nodes, partFile, {
		fields, names, widthOf, setting, fail: (at, node, message) => fail(at, node, message)
	});
	if (wrong || !time) {
		return undefined;
	}
	// The part's last register, after which a pointer that wraps comes back to 0.
	const last = Math.max(0, ...registers.keys(), ...outputRegisters.keys());
	return {
		registers,
		pins: time.pins,
		map: {
			names, only, fields, senses, ...widths.size > 0 ? { widths } : {}, ...little.size > 0 ? { little } : {}, ...optional('pointer', pointer),
			...pointer === 'wraps' ? { last } : {}, ...optional('multiple', multiple), ...optional('hertz', hertz), ...optional('ready', ready), ...optional('resets', resets),
			...optional('notRun', notRun), ...time.map
		}
	};
}

function optional<K extends string, V>(name: K, value: V | undefined): { [key in K]?: V } {
	return (value === undefined ? {} : { [name]: value }) as { [key in K]?: V };
}
