/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { roundBaseHalfBoardNumber } from './basehalfBoardGeometry.js';

/**
 * The S-expressions of KiCad's files (docs/specs/boards.md, "Footprints from
 * KiCad files" and "A KiCad board"): lists in parentheses of atoms and lists,
 * an atom a token, a number, or a string in quotes. Reading keeps the line
 * each item starts on, so that an error of a footprint file names its line;
 * writing lays a file out as KiCad lays out its own.
 */

/** An atom: a token (`smd`), a number (`0.5`), or a string, which was written in quotes. */
export interface IBaseHalfBoardSexpAtom {
	readonly atom: string;
	/** Whether it was written in quotes: a string, which is never taken for a token. */
	readonly quoted: boolean;
	/** The line it starts on, counted from 1. */
	readonly line: number;
}

/** A list in parentheses. Its first item is the token that says what it is, in every list KiCad writes. */
export interface IBaseHalfBoardSexpList {
	readonly list: readonly BaseHalfBoardSexp[];
	/** The line its opening parenthesis is on, counted from 1. */
	readonly line: number;
}

export type BaseHalfBoardSexp = IBaseHalfBoardSexpAtom | IBaseHalfBoardSexpList;

export type BaseHalfBoardSexpReading =
	| { readonly value: IBaseHalfBoardSexpList; readonly problem?: undefined }
	| { readonly value?: undefined; readonly problem: string; readonly line: number };

/** Whether an item is a list. */
export function isBaseHalfBoardSexpList(item: BaseHalfBoardSexp | undefined): item is IBaseHalfBoardSexpList {
	return item !== undefined && 'list' in item;
}

/**
 * Reads the text of a file of S-expressions: one list, with nothing but
 * white space around it. A string may hold `\"`, `\\`, and `\n`, `\r`,
 * `\t` as KiCad writes them; any other character after `\` is itself.
 */
export function readBaseHalfBoardSexp(text: string): BaseHalfBoardSexpReading {
	let line = 1;
	let index = 0;
	const stack: { readonly items: BaseHalfBoardSexp[]; readonly line: number }[] = [];
	let top: IBaseHalfBoardSexpList | undefined;
	const length = text.length;
	while (index < length) {
		const char = text[index];
		if (char === '\n') {
			line++;
			index++;
			continue;
		}
		if (char === ' ' || char === '\t' || char === '\r' || char === '\f' || char === '\v' || char === '\uFEFF') {
			index++;
			continue;
		}
		if (top) {
			return { problem: 'there is more after the list that ends the file', line };
		}
		if (char === '(') {
			stack.push({ items: [], line });
			index++;
			continue;
		}
		if (char === ')') {
			const open = stack.pop();
			if (!open) {
				return { problem: 'a parenthesis closes that no parenthesis opened', line };
			}
			const list: IBaseHalfBoardSexpList = { list: open.items, line: open.line };
			if (stack.length === 0) {
				top = list;
			} else {
				stack[stack.length - 1].items.push(list);
			}
			index++;
			continue;
		}
		if (stack.length === 0) {
			return { problem: 'the file does not begin with a parenthesis', line };
		}
		const start = line;
		if (char === '"') {
			let value = '';
			index++;
			let closed = false;
			while (index < length) {
				const next = text[index];
				if (next === '"') {
					closed = true;
					index++;
					break;
				}
				if (next === '\\' && index + 1 < length) {
					const escaped = text[index + 1];
					value += escaped === 'n' ? '\n' : escaped === 'r' ? '\r' : escaped === 't' ? '\t' : escaped;
					if (escaped === '\n') {
						line++;
					}
					index += 2;
					continue;
				}
				if (next === '\n') {
					line++;
				}
				value += next;
				index++;
			}
			if (!closed) {
				return { problem: 'a string in quotes does not end', line: start };
			}
			stack[stack.length - 1].items.push({ atom: value, quoted: true, line: start });
			continue;
		}
		let end = index;
		while (end < length && !/[\s()"]/.test(text[end])) {
			end++;
		}
		stack[stack.length - 1].items.push({ atom: text.slice(index, end), quoted: false, line: start });
		index = end;
	}
	if (stack.length > 0) {
		return { problem: 'a parenthesis is not closed', line: stack[stack.length - 1].line };
	}
	if (!top) {
		return { problem: 'the file is empty', line: 1 };
	}
	return { value: top };
}

/** The token a list starts with, or nothing for a list that starts with a string or a list. */
export function baseHalfBoardSexpHead(list: IBaseHalfBoardSexpList): string | undefined {
	const first = list.list[0];
	return first && !isBaseHalfBoardSexpList(first) && !first.quoted ? first.atom : undefined;
}

/** The lists among the items of a list that start with a token, in their order. */
export function baseHalfBoardSexpLists(list: IBaseHalfBoardSexpList, head: string): IBaseHalfBoardSexpList[] {
	return list.list.filter((item): item is IBaseHalfBoardSexpList => isBaseHalfBoardSexpList(item) && baseHalfBoardSexpHead(item) === head);
}

/** The first list among the items of a list that starts with a token. */
export function baseHalfBoardSexpList(list: IBaseHalfBoardSexpList, head: string): IBaseHalfBoardSexpList | undefined {
	return list.list.find((item): item is IBaseHalfBoardSexpList => isBaseHalfBoardSexpList(item) && baseHalfBoardSexpHead(item) === head);
}

/** The atoms of a list after its token. */
export function baseHalfBoardSexpAtoms(list: IBaseHalfBoardSexpList): IBaseHalfBoardSexpAtom[] {
	return list.list.slice(1).filter((item): item is IBaseHalfBoardSexpAtom => !isBaseHalfBoardSexpList(item));
}

/** The number an atom is, or nothing for an atom that is no number. */
export function baseHalfBoardSexpNumber(atom: IBaseHalfBoardSexpAtom | undefined): number | undefined {
	if (!atom || !/^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(atom.atom)) {
		return undefined;
	}
	const value = Number(atom.atom);
	return Number.isFinite(value) ? value : undefined;
}

// --- writing

/** A string to write in quotes. */
export interface IBaseHalfBoardSexpString {
	readonly string: string;
}

/** What is written: a list, a token, a number, or a string in quotes. */
export type BaseHalfBoardSexpValue = readonly BaseHalfBoardSexpValue[] | string | number | IBaseHalfBoardSexpString;

/** A string, to be written in quotes. */
export function baseHalfBoardSexpString(value: string): IBaseHalfBoardSexpString {
	return { string: value };
}

/** A number as KiCad writes one: to the millionth, with no zeros at its end and no exponent. */
export function writeBaseHalfBoardSexpNumber(value: number): string {
	const rounded = roundBaseHalfBoardNumber(value);
	if (Number.isInteger(rounded)) {
		return String(rounded);
	}
	return rounded.toFixed(6).replace(/0+$/, '').replace(/\.$/, '');
}

function writeAtom(value: string | number | IBaseHalfBoardSexpString): string {
	if (typeof value === 'number') {
		return writeBaseHalfBoardSexpNumber(value);
	}
	if (typeof value === 'string') {
		return value;
	}
	return `"${value.string.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n')}"`;
}

/**
 * A list as text, laid out as KiCad lays out its files: a list that holds
 * no list on one line; a list that holds lists with its atoms on its first
 * line, each list it holds on a line of its own one tab further in, and its
 * closing parenthesis on a line of its own.
 */
export function writeBaseHalfBoardSexp(value: readonly BaseHalfBoardSexpValue[], depth = 0): string {
	const indent = '\t'.repeat(depth);
	const atoms: string[] = [];
	const lists: (readonly BaseHalfBoardSexpValue[])[] = [];
	for (const item of value) {
		if (Array.isArray(item)) {
			lists.push(item);
		} else if (lists.length > 0) {
			throw new Error('An atom after a list is not written.');
		} else {
			atoms.push(writeAtom(item as string | number | IBaseHalfBoardSexpString));
		}
	}
	if (lists.length === 0) {
		return `${indent}(${atoms.join(' ')})`;
	}
	return `${indent}(${atoms.join(' ')}\n${lists.map(list => writeBaseHalfBoardSexp(list, depth + 1)).join('\n')}\n${indent})`;
}
