/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { createScanner, findNodeAtLocation, JSONPath, Node, ParseError, parseTree, SyntaxKind } from '../../../base/common/json.js';
import { BaseHalfWorldExpressionError, evaluateBaseHalfWorldExpression } from './basehalfWorldExpressions.js';
import { readBaseHalfWorld } from './basehalfWorldReader.js';
import { IBaseHalfWorldSharedFiles } from './basehalfWorldShared.js';

/**
 * The changes a hand makes to a world file (docs/specs/worlds.md, "Changing
 * a world by hand"). Each is a function from the text of the file to its
 * next text, in which one value changed and every other character is as it
 * was: the comments, the layout, and the order of the fields. A place is
 * written as the reader writes it, such as `parameters.wall`,
 * `objects[0].at[2]`, or `objects[0].steps[3].profile.slot[1]`.
 */

/** What a hand writes: a number, or an expression as its text. */
export type BaseHalfWorldEditValue = number | string;

/** A number drawn from a drag has at most this many decimals. */
const DRAG_DECIMALS = 6;

/** A number is written with its digits down to this power of ten; a smaller one is no length. */
const SMALLEST_WRITTEN_OUT = 20;

/** A number as a person types it: digits with a point, a sign, and a power of ten. */
const TYPED_NUMBER = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;

/**
 * A number as BaseHalf writes it into a world file: the shortest text that
 * reads back as the same number, with its digits written out. A size is
 * never written as `1e-7`; only a number too small or too large to be a
 * length keeps its power of ten.
 */
export function baseHalfWorldNumberText(value: number): string {
	if (!Number.isFinite(value) || value === 0) {
		return '0';
	}
	const shortest = String(value);
	// The shortest text has a power of ten for a number under a millionth: its digits are written out after the zeros.
	const small = /^(-?)(\d)(?:\.(\d+))?e-(\d+)$/.exec(shortest);
	if (!small || Number(small[4]) > SMALLEST_WRITTEN_OUT) {
		return shortest;
	}
	return `${small[1]}0.${'0'.repeat(Number(small[4]) - 1)}${small[2]}${small[3] ?? ''}`;
}

/** A number that came from a drag: rounded to a millionth, which no pointer is finer than. */
export function baseHalfWorldDraggedNumber(value: number): number {
	const scale = Math.pow(10, DRAG_DECIMALS);
	const rounded = Math.round(value * scale) / scale;
	return rounded === 0 ? 0 : rounded;
}

/** Whether a text is a number, and not an expression. */
export function isBaseHalfWorldNumberText(text: string): boolean {
	return TYPED_NUMBER.test(text.trim()) && Number.isFinite(Number(text.trim()));
}

/**
 * A written number changed by a step, as the arrow keys change it: the sum
 * with as many decimals as the number or the step has, so that 0.1 and 0.2
 * make 0.3. Nothing for a text that is no number.
 */
export function stepBaseHalfWorldNumberText(written: string, by: number): string | undefined {
	const text = written.trim();
	if (!isBaseHalfWorldNumberText(text)) {
		return undefined;
	}
	const decimalsOf = (digits: string): number => /[eE]/.test(digits) ? 12 : Math.min(12, digits.includes('.') ? digits.length - digits.indexOf('.') - 1 : 0);
	const decimals = Math.max(decimalsOf(text), decimalsOf(String(Math.abs(by))));
	const scale = Math.pow(10, decimals);
	const sum = Math.round((Number(text) + by) * scale) / scale;
	return baseHalfWorldNumberText(sum);
}

/** A value as the characters that are written into the file. */
function valueText(value: BaseHalfWorldEditValue): string {
	return typeof value === 'number' ? baseHalfWorldNumberText(value) : JSON.stringify(value);
}

/** A place as the steps that lead to it: `objects[0].at[2]` is `objects`, 0, `at`, 2. */
export function baseHalfWorldEditPath(place: string): JSONPath {
	const path: JSONPath = [];
	for (const part of place.split('.')) {
		const name = /^[^\[\]]*/.exec(part)![0];
		if (name) {
			path.push(name);
		}
		for (const index of part.slice(name.length).matchAll(/\[(\d+)\]/g)) {
			path.push(Number(index[1]));
		}
	}
	return path;
}

function parse(text: string): Node | undefined {
	const errors: ParseError[] = [];
	const root = parseTree(text, errors, { allowTrailingComma: true, allowEmptyContent: false }) as Node | undefined;
	return errors.length > 0 ? undefined : root;
}

function replace(text: string, offset: number, length: number, content: string): string {
	return text.slice(0, offset) + content + text.slice(offset + length);
}

/** The field of an object of the file by its name: the node of its value. */
function fieldOf(node: Node, name: string): Node | undefined {
	return propertyOf(node, name)?.children?.[1];
}

function propertyOf(node: Node, name: string): Node | undefined {
	return node.type === 'object' ? (node.children ?? []).find(property => property.children?.[0]?.value === name) : undefined;
}

/** The fields of a step that are names and choices, which a hand does not change: `on` names the face a profile is drawn on. */
const NOT_NUMBERS = new Set(['name', 'do', 'mode', 'edges', 'open', 'on']);
/** The fields that are a letter or a word where they are no list of numbers. */
const WORDS = new Set(['plane', 'axis', 'normal', 'right', 'around', 'mirror']);

/**
 * Whether a value of the file is a number that a hand changes: a parameter,
 * a number of where an object stands, or a number of a step. A name, a mode,
 * a colour, a file, and a choice of edges or faces are none, though some are
 * strings as an expression is.
 */
function isNumberAt(path: JSONPath, node: Node): boolean {
	if (node.type !== 'number' && node.type !== 'string') {
		return false;
	}
	if (path[0] === 'parameters') {
		// A parameter with a range has its number at `value` (D181).
		return path.length === 2 || (path.length === 3 && path[2] === 'value');
	}
	if (path[0] !== 'objects' || typeof path[1] !== 'number') {
		return false;
	}
	if (path[2] === 'at' || path[2] === 'rotate') {
		return path.length === 4;
	}
	if (path[2] !== 'steps' || typeof path[3] !== 'number' || path.length < 5) {
		return false;
	}
	const fields = path.slice(4);
	const last = fields.at(-1);
	return !fields.some(field => typeof field === 'string' && NOT_NUMBERS.has(field)) && !(node.type === 'string' && typeof last === 'string' && WORDS.has(last));
}

/**
 * The text of the file with one value changed: a parameter, one number of a
 * list, or a number field of an object or a step. An object that has no
 * `at` or `rotate` is given the list, with zeros beside the new value.
 * Nothing when the file is not JSON or has no such value.
 */
export function setBaseHalfWorldValue(text: string, place: string, value: BaseHalfWorldEditValue): string | undefined {
	const root = parse(text);
	if (!root) {
		return undefined;
	}
	const path = baseHalfWorldEditPath(place);
	const node = findNodeAtLocation(root, path);
	if (node) {
		return isNumberAt(path, node) ? replace(text, node.offset, node.length, valueText(value)) : undefined;
	}
	// The place of an object is `[0, 0, 0]` while the file does not say it.
	const [objects, object, field, index] = path;
	if (path.length !== 4 || objects !== 'objects' || typeof object !== 'number' || (field !== 'at' && field !== 'rotate') || typeof index !== 'number' || index > 2) {
		return undefined;
	}
	const owner = findNodeAtLocation(root, [objects, object]);
	if (owner?.type !== 'object' || propertyOf(owner, field)) {
		return undefined;
	}
	const numbers = [0, 1, 2].map(axis => axis === index ? valueText(value) : '0');
	return addField(text, owner, `${JSON.stringify(field)}: [${numbers.join(', ')}]`);
}

/**
 * Adds a field to an object of the file, as the last one before `steps`,
 * `file`, `board`, or `fastener`, the field that says what the object is: on
 * a line of its own with that field's indentation where that one has a line
 * of its own, and before it on its line otherwise.
 */
function addField(text: string, object: Node, written: string): string {
	const before = (object.children ?? []).find(property => ['steps', 'file', 'board', 'fastener'].includes(String(property.children?.[0]?.value)));
	if (before) {
		const lineStart = text.lastIndexOf('\n', before.offset - 1) + 1;
		const indentation = text.slice(lineStart, before.offset);
		if (/^[ \t]*$/.test(indentation)) {
			const lineEnd = lineStart >= 2 && text[lineStart - 2] === '\r' ? '\r\n' : '\n';
			return replace(text, before.offset, 0, `${written},${lineEnd}${indentation}`);
		}
		return replace(text, before.offset, 0, `${written}, `);
	}
	const last = object.children?.at(-1);
	return last ? replace(text, last.offset + last.length, 0, `, ${written}`) : replace(text, object.offset + 1, 0, ` ${written} `);
}

/** Whether what a line holds after a place is only space and comments that end on the line. */
const ONLY_TRIVIA = /^[ \t]*(?:\/\*(?:(?!\*\/).)*\*\/[ \t]*)*(?:\/\/.*)?\r?$/;

/**
 * The text of the file without one of its objects, by the object's place
 * (`objects[1]`). The comma that parted it from its neighbour goes with it,
 * and so do its own lines where it has lines of its own; the comments on
 * the lines of its neighbours stay. Nothing when the file is not JSON or
 * has no such object.
 */
export function removeBaseHalfWorldObject(text: string, object: string): string | undefined {
	const root = parse(text);
	const path = baseHalfWorldEditPath(object);
	const index = path[1];
	const list = root && path.length === 2 && path[0] === 'objects' ? findNodeAtLocation(root, ['objects']) : undefined;
	const element = typeof index === 'number' ? list?.children?.[index] : undefined;
	if (list?.type !== 'array' || !element || typeof index !== 'number') {
		return undefined;
	}
	const start = element.offset;
	let end = element.offset + element.length;
	// The comma after the object goes with it; the last object of a list gives up the comma before it.
	const commaAfter = nextComma(text, end, list.offset + list.length);
	let commaBefore: number | undefined;
	if (commaAfter !== undefined) {
		end = commaAfter + 1;
	} else if (index > 0) {
		const previous = list.children![index - 1];
		commaBefore = nextComma(text, previous.offset + previous.length, start);
	}
	let from = start;
	let to = end;
	const lineStart = text.lastIndexOf('\n', start - 1) + 1;
	const lineBreak = text.indexOf('\n', end);
	const lineEnd = lineBreak < 0 ? text.length : lineBreak;
	if (/^[ \t]*$/.test(text.slice(lineStart, start)) && ONLY_TRIVIA.test(text.slice(end, lineEnd))) {
		// The object has lines of its own: they go whole, with a comment that stands after it on its last line.
		from = lineStart;
		to = lineBreak < 0 ? text.length : lineBreak + 1;
	} else {
		// On a line it shares, the space after it goes too.
		while (to < lineEnd && (text[to] === ' ' || text[to] === '\t')) {
			to++;
		}
	}
	let next = replace(text, from, to - from, '');
	if (commaBefore !== undefined) {
		// Nothing but space between the comma and the object: the space goes with both.
		const between = text.slice(commaBefore + 1, from);
		next = /^[ \t]*$/.test(between) ? replace(next, commaBefore, 1 + between.length, '') : replace(next, commaBefore, 1, '');
	}
	return next;
}

/** Where the next comma is from a place of the file, when nothing but space and comments stands before it. */
function nextComma(text: string, from: number, until: number): number | undefined {
	const scanner = createScanner(text, false);
	scanner.setPosition(from);
	for (; ;) {
		const token = scanner.scan();
		if (scanner.getTokenOffset() >= until) {
			return undefined;
		}
		if (token === SyntaxKind.CommaToken) {
			return scanner.getTokenOffset();
		}
		if (token !== SyntaxKind.Trivia && token !== SyntaxKind.LineBreakTrivia && token !== SyntaxKind.LineCommentTrivia && token !== SyntaxKind.BlockCommentTrivia) {
			return undefined;
		}
	}
}

//#region What can be changed

/** One number of the file as a hand changes it. */
export interface IBaseHalfWorldEditField {
	/** Where the number is in the file. */
	readonly place: string;
	/** What the file has there: a number with the characters it is written with, or the text of an expression. */
	readonly text: string;
	/** Whether the file has an expression there. */
	readonly expression: boolean;
}

/** The numbers of one field, such as the three of `from` or the one of `radius`. */
export interface IBaseHalfWorldEditRow {
	/** The name of the field, or of one of a list of lists: `copy 2`, `point 1`. */
	readonly name: string;
	readonly fields: readonly IBaseHalfWorldEditField[];
}

export interface IBaseHalfWorldEditStep {
	readonly name: string;
	/** What the step does, as `do` names it. */
	readonly do: string;
	readonly path: string;
	readonly rows: readonly IBaseHalfWorldEditRow[];
}

export interface IBaseHalfWorldEditObject {
	readonly name: string;
	readonly path: string;
	/** The world file the object is taken from, as the file writes it; nothing for an object with steps of its own. */
	readonly file: string | undefined;
	/** Where the object stands: `at` and `rotate`, three numbers each, zeros where the file does not say. */
	readonly stands: readonly IBaseHalfWorldEditRow[];
	readonly steps: readonly IBaseHalfWorldEditStep[];
}

/** Every number of a world file that a hand can change, in the order of the file. */
export interface IBaseHalfWorldEditable {
	/** The parameters, a row of one number each. */
	readonly parameters: readonly IBaseHalfWorldEditRow[];
	readonly objects: readonly IBaseHalfWorldEditObject[];
}

function isScalar(node: Node): boolean {
	return node.type === 'number' || node.type === 'string';
}

function fieldAt(text: string, node: Node, place: string): IBaseHalfWorldEditField {
	return node.type === 'string'
		? { place, text: String(node.value), expression: true }
		: { place, text: text.slice(node.offset, node.offset + node.length), expression: false };
}

/** The numbers an object of the file holds, in the order of its fields: each number, each list, each list of a list of lists, and those of an object in it, such as a profile. */
function rowsOf(text: string, node: Node, place: string, rows: IBaseHalfWorldEditRow[]): void {
	for (const property of node.children ?? []) {
		const key = property.children?.[0];
		const value = property.children?.[1];
		if (!key || !value || NOT_NUMBERS.has(String(key.value))) {
			continue;
		}
		const name = String(key.value);
		const at = `${place}.${name}`;
		if (isScalar(value)) {
			// A plane or an axis named by its letters is a choice.
			if (!(value.type === 'string' && WORDS.has(name))) {
				rows.push({ name, fields: [fieldAt(text, value, at)] });
			}
		} else if (value.type === 'array') {
			const children = value.children ?? [];
			if (children.length > 0 && children.every(isScalar)) {
				rows.push({ name, fields: children.map((child, index) => fieldAt(text, child, `${at}[${index}]`)) });
			} else {
				children.forEach((child, index) => {
					const numbers = child.type === 'array' ? child.children ?? [] : [];
					if (numbers.length > 0 && numbers.every(isScalar)) {
						// The first solid of a step is its copy 1: the first of `copies` is copy 2, as its faces are named.
						const rowName = name === 'copies' ? `copy ${index + 2}` : name === 'polygon' ? `point ${index + 1}` : `${name} ${index + 1}`;
						rows.push({ name: rowName, fields: numbers.map((number, inner) => fieldAt(text, number, `${at}[${index}][${inner}]`)) });
					}
				});
			}
		} else if (value.type === 'object') {
			rowsOf(text, value, at, rows);
		}
	}
}

/** Where an object stands, as the file says it or as zeros. */
function standsOf(text: string, object: Node, path: string): IBaseHalfWorldEditRow[] {
	return ['at', 'rotate'].map(name => {
		const list = fieldOf(object, name);
		const numbers = list?.type === 'array' ? list.children ?? [] : [];
		return {
			name,
			fields: [0, 1, 2].map(index => {
				const place = `${path}.${name}[${index}]`;
				const number = numbers[index];
				return number && isScalar(number) ? fieldAt(text, number, place) : { place, text: '0', expression: false };
			})
		};
	});
}

/**
 * What a hand can change in a world file: the parameters, where each object
 * stands, and every number of every step. Names, modes, and choices of edges
 * and faces are left out. Nothing for a file that is not JSON.
 */
export function baseHalfWorldEditable(text: string): IBaseHalfWorldEditable | undefined {
	const root = parse(text);
	if (root?.type !== 'object') {
		return undefined;
	}
	const parameters: IBaseHalfWorldEditRow[] = [];
	for (const property of fieldOf(root, 'parameters')?.children ?? []) {
		const key = property.children?.[0];
		const value = property.children?.[1];
		if (key && value && isScalar(value)) {
			parameters.push({ name: String(key.value), fields: [fieldAt(text, value, `parameters.${key.value}`)] });
		} else if (key && value?.type === 'object') {
			// A parameter with a range is the row of its value; the numbers of the range are not changed here (D181).
			const own = fieldOf(value, 'value');
			if (own && isScalar(own)) {
				parameters.push({ name: String(key.value), fields: [fieldAt(text, own, `parameters.${key.value}.value`)] });
			}
		}
	}
	const objects: IBaseHalfWorldEditObject[] = [];
	const list = fieldOf(root, 'objects');
	(list?.type === 'array' ? list.children ?? [] : []).forEach((object, index) => {
		if (object.type !== 'object') {
			return;
		}
		const path = `objects[${index}]`;
		const steps: IBaseHalfWorldEditStep[] = [];
		const stepsNode = fieldOf(object, 'steps');
		(stepsNode?.type === 'array' ? stepsNode.children ?? [] : []).forEach((step, stepIndex) => {
			if (step.type !== 'object') {
				return;
			}
			const stepPath = `${path}.steps[${stepIndex}]`;
			const rows: IBaseHalfWorldEditRow[] = [];
			rowsOf(text, step, stepPath, rows);
			steps.push({ name: String(fieldOf(step, 'name')?.value ?? ''), do: String(fieldOf(step, 'do')?.value ?? ''), path: stepPath, rows });
		});
		const file = fieldOf(object, 'file');
		objects.push({
			name: String(fieldOf(object, 'name')?.value ?? ''),
			path,
			file: file?.type === 'string' ? file.value : undefined,
			stands: standsOf(text, object, path),
			steps
		});
	});
	return { parameters, objects };
}

//#endregion

//#region What is typed

/** A typed text that can be written: the value it is, and the file with it. Or why it is not written, in words. */
export type BaseHalfWorldTypedCheck =
	| { readonly value: BaseHalfWorldEditValue; readonly text: string; readonly problem?: undefined }
	| { readonly problem: string; readonly value?: undefined; readonly text?: undefined };

/**
 * The parameters of a file that an expression at a place can use: all of
 * them, or for a parameter those named before it. `shared` are the
 * parameters the file takes from the files it shares sizes with, which are
 * known before its own.
 */
function parametersFor(root: Node, path: JSONPath, shared: ReadonlyMap<string, number>): Map<string, number> {
	const parameters = new Map<string, number>(shared);
	const own = path[0] === 'parameters' ? path[1] : undefined;
	for (const property of fieldOf(root, 'parameters')?.children ?? []) {
		const key = property.children?.[0];
		const value = property.children?.[1];
		if (!key || !value) {
			continue;
		}
		if (key.value === own) {
			break;
		}
		// A parameter with a range has its number at `value`.
		const number = value.type === 'object' ? fieldOf(value, 'value') : value;
		if (number?.type === 'number') {
			parameters.set(String(key.value), number.value);
		} else if (number?.type === 'string') {
			try {
				parameters.set(String(key.value), evaluateBaseHalfWorldExpression(number.value, name => parameters.get(name)));
			} catch (error) {
				if (!(error instanceof BaseHalfWorldExpressionError)) {
					throw error;
				}
			}
		}
	}
	return parameters;
}

/** What a typed text is checked with, beside the text of its file. */
export interface IBaseHalfWorldTypedWith {
	/**
	 * The files the file shares sizes with, as they were gathered
	 * (docs/specs/worlds.md, "Sizes that files share"): the file is read with
	 * them, and an expression may name their parameters.
	 */
	readonly shared?: IBaseHalfWorldSharedFiles;
	/**
	 * For a file whose parameters another file takes: what that other file
	 * would be refused for with this text of the file, in the reader's
	 * words, or nothing. A file that is no world itself, as a board file is,
	 * is checked by this alone.
	 */
	readonly refused?: (next: string) => string | undefined;
}

/**
 * Checks what was typed for a place of a world file before it is written. A
 * number is written as a number, and anything else is an expression that
 * the file's parameters can work out, with those of the files it shares
 * sizes with; a parameter uses only those named before it, as the reader
 * says. The file with the value must still read as a world: a radius of 0
 * is not written either, and the reader's words say why. So it is for a
 * file that takes its parameters, where `checked.refused` asks it.
 */
export function checkBaseHalfWorldTyped(text: string, place: string, typed: string, checked: IBaseHalfWorldTypedWith = {}): BaseHalfWorldTypedCheck {
	const trimmed = typed.trim();
	if (trimmed.length === 0) {
		return { problem: 'A number or an expression is expected.' };
	}
	const root = parse(text);
	if (!root) {
		return { problem: 'The file is not JSON, so nothing is written into it.' };
	}
	const before = readBaseHalfWorld(text, { shared: checked.shared });
	let value: BaseHalfWorldEditValue;
	if (TYPED_NUMBER.test(trimmed)) {
		value = Number(trimmed);
		if (!Number.isFinite(value)) {
			return { problem: `"${trimmed}" is too large to be a number.` };
		}
	} else {
		// A file that is no world itself and whose parameters another file takes has its expressions worked out by the reader of that file, below.
		if (before.world || !checked.refused) {
			const shared = new Map<string, number>();
			for (const name of before.world?.sharedParameters?.keys() ?? []) {
				shared.set(name, before.world!.parameters.get(name)!);
			}
			const parameters = parametersFor(root, baseHalfWorldEditPath(place), shared);
			try {
				evaluateBaseHalfWorldExpression(trimmed, name => parameters.get(name));
			} catch (error) {
				if (error instanceof BaseHalfWorldExpressionError) {
					return { problem: `"${trimmed}" cannot be worked out: ${error.message}.` };
				}
				throw error;
			}
		}
		value = trimmed;
	}
	const next = setBaseHalfWorldValue(text, place, value);
	if (next === undefined) {
		return { problem: 'The file has no such number any more.' };
	}
	// A file that read as a world before reads as one after: what the reader refuses is not written.
	const after = readBaseHalfWorld(next, { shared: checked.shared });
	if (after.errors && !before.errors) {
		return { problem: after.errors[0]?.message ?? 'The file would not be a world.' };
	}
	const refused = checked.refused?.(next);
	if (refused !== undefined) {
		return { problem: refused };
	}
	return { value, text: next };
}

//#endregion
