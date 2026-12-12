/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { Node, ParseError, ParseErrorCode, parseTree } from '../../../base/common/json.js';
import { BASEHALF_WORLD_PARAMETER_NAME, BASEHALF_WORLD_RESERVED_NAMES, BaseHalfWorldExpressionError, evaluateBaseHalfWorldExpression } from './basehalfWorldExpressions.js';
import { BASEHALF_WORLD_FILE_NOT_THERE, baseHalfWorldUsedPath } from './basehalfWorldFiles.js';
import { BaseHalfWorldProfile, BaseHalfWorldVec2, IBaseHalfWorldFileError } from './basehalfWorldFormat.js';
import { IBaseHalfWorldSharedFiles } from './basehalfWorldShared.js';

/**
 * What the reader of a world file and the reader of a board file share
 * (docs/specs/worlds.md, "The world file"; docs/specs/boards.md, "The board
 * file"): JSON read with comments and a comma after the last entry, the place
 * and the line of every error, numbers that may be expressions over the
 * file's parameters, names, and the profile of an outline.
 */

/** What a name of a world file is: letters, digits, `-`, and `_`, starting with a letter. */
export const BASEHALF_WORLD_NAME = /^[A-Za-z][A-Za-z0-9_-]*$/;

/** The fields of an object node, by name. */
export type BaseHalfWorldFileFields = Map<string, Node>;

export abstract class BaseHalfWorldFileReader {

	protected readonly errors: IBaseHalfWorldFileError[] = [];
	private readonly lineStarts: number[] = [0];
	protected readonly parameters = new Map<string, number>();
	/** The file each parameter is from that the file takes from a file it shares sizes with, by the parameter's name. */
	protected readonly sharedParameters = new Map<string, string>();
	/** The range of each of the file's own parameters that has one, the lowest value first (docs/specs/worlds.md, "The world file"). */
	protected readonly ranges = new Map<string, readonly [number, number]>();
	/** The friction of each joint that gives one: newtons of a slide, newton-metres of a hinge (docs/specs/world-physics.md, "Joints"). */
	protected readonly frictions = new Map<string, number>();

	/**
	 * @param kind What the file is, as an error begins that is about the whole of it: `A world file`.
	 * @param shared The files the file shares sizes with, as they were gathered before the reading.
	 */
	constructor(protected readonly text: string, private readonly kind: string, private readonly set?: ReadonlyMap<string, number>, private readonly shared?: IBaseHalfWorldSharedFiles) {
		for (let i = 0; i < text.length; i++) {
			if (text.charCodeAt(i) === 10 /* \n */) {
				this.lineStarts.push(i + 1);
			}
		}
	}

	/** The file as a tree, or nothing, with the error, for a file that is not JSON. */
	protected parse(): Node | undefined {
		const parseErrors: ParseError[] = [];
		const root = parseTree(this.text, parseErrors, { allowTrailingComma: true, allowEmptyContent: false }) as Node | undefined;
		if (parseErrors.length > 0 || !root) {
			const first = parseErrors[0];
			this.errors.push({
				path: '',
				line: first ? this.lineAt(first.offset) : 1,
				message: first ? `The file is not JSON: ${jsonProblem(first.error)}.` : 'The file is empty.'
			});
			return undefined;
		}
		return root;
	}

	// --- places and errors

	protected lineAt(offset: number): number {
		let low = 0;
		let high = this.lineStarts.length - 1;
		while (low < high) {
			const middle = (low + high + 1) >> 1;
			if (this.lineStarts[middle] <= offset) {
				low = middle;
			} else {
				high = middle - 1;
			}
		}
		return low + 1;
	}

	protected fail(path: string, node: Node, message: string): undefined {
		this.errors.push({ path, line: this.lineAt(node.offset), message });
		return undefined;
	}

	/**
	 * A file the file names, by its path from the folder of the file, and its
	 * text as it was gathered with the files it shares sizes with: nothing
	 * for a file that is not there, cannot be read, or was not gathered.
	 */
	protected namedFile(name: string): { readonly path: string; readonly text: string | undefined } {
		const path = baseHalfWorldUsedPath(this.shared?.path ?? '', name);
		return { path, text: this.shared?.texts.get(path) };
	}

	// --- values

	/**
	 * The fields of an object, with an error for a field the format does not
	 * have; `told` holds what to say of a name that is no field and that a
	 * writer is likely to try.
	 */
	protected fields(node: Node, path: string, allowed: readonly string[], told?: ReadonlyMap<string, string>): BaseHalfWorldFileFields | undefined {
		if (node.type !== 'object') {
			return this.fail(path, node, `${path ? `"${lastOf(path)}"` : this.kind} is an object in braces.`);
		}
		const fields: BaseHalfWorldFileFields = new Map();
		for (const property of node.children ?? []) {
			const key = property.children?.[0];
			const value = property.children?.[1];
			if (!key || !value) {
				continue;
			}
			const name = String(key.value);
			const place = path ? `${path}.${name}` : name;
			if (fields.has(name)) {
				this.fail(place, key, `"${name}" is given twice.`);
				continue;
			}
			if (!allowed.includes(name)) {
				this.fail(place, key, told?.get(name) ?? `"${name}" is not a field here. The fields are ${allowed.map(field => `"${field}"`).join(', ')}.`);
				continue;
			}
			fields.set(name, value);
		}
		return fields;
	}

	protected number(node: Node, path: string): number | undefined {
		if (node.type === 'number') {
			return node.value;
		}
		if (node.type === 'string') {
			try {
				return evaluateBaseHalfWorldExpression(node.value, name => this.parameters.get(name));
			} catch (error) {
				if (error instanceof BaseHalfWorldExpressionError) {
					return this.fail(path, node, `"${node.value}" cannot be worked out: ${error.message}.`);
				}
				throw error;
			}
		}
		return this.fail(path, node, `"${lastOf(path)}" is a number, or an expression in quotes.`);
	}

	protected required(fields: BaseHalfWorldFileFields, name: string, path: string, owner: Node): Node | undefined {
		const node = fields.get(name);
		if (!node) {
			this.fail(`${path}.${name}`, owner, `"${name}" is missing.`);
		}
		return node;
	}

	protected positive(fields: BaseHalfWorldFileFields, name: string, path: string, owner: Node): number | undefined {
		const node = this.required(fields, name, path, owner);
		if (!node) {
			return undefined;
		}
		const value = this.number(node, `${path}.${name}`);
		if (value !== undefined && !(value > 0)) {
			return this.fail(`${path}.${name}`, node, `"${name}" is larger than 0; it is ${value}.`);
		}
		return value;
	}

	protected numbers(node: Node, path: string, count: number): number[] | undefined {
		if (node.type !== 'array' || (node.children ?? []).length !== count) {
			return this.fail(path, node, `"${lastOf(path)}" is a list of ${count} numbers.`);
		}
		const values = (node.children ?? []).map((child, index) => this.number(child, `${path}[${index}]`));
		return values.every(value => value !== undefined) ? values as number[] : undefined;
	}

	protected vec2(node: Node, path: string): BaseHalfWorldVec2 | undefined {
		return this.numbers(node, path, 2) as BaseHalfWorldVec2 | undefined;
	}

	protected name(node: Node, path: string, taken: Set<string>, what: string): string | undefined {
		if (node.type !== 'string' || !BASEHALF_WORLD_NAME.test(node.value)) {
			return this.fail(path, node, `The name of ${what} is letters, digits, "-", and "_", and starts with a letter.`);
		}
		if (taken.has(node.value)) {
			return this.fail(path, node, `The name "${node.value}" is used twice.`);
		}
		taken.add(node.value);
		return node.value;
	}

	// --- parameters

	/**
	 * Takes the parameters of the files the file shares sizes with
	 * (docs/specs/worlds.md, "Sizes that files share"), before its own are
	 * read. `trail` is the files that led to this one, for a file that is
	 * itself shared, and `read` what was made of each file that was read.
	 */
	protected readShared(node: Node, trail: readonly string[] = [], read = new Map<string, SharedParameters>()): void {
		if (node.type !== 'array' || (node.children ?? []).some(entry => entry.type !== 'string')) {
			this.fail('shared', node, '"shared" is a list of the files whose parameters this file has too: ["sizes.world.json"].');
			return;
		}
		const own = this.shared?.path ?? '';
		(node.children ?? []).forEach((entry, index) => {
			const path = `shared[${index}]`;
			const file = baseHalfWorldUsedPath(own, String(entry.value));
			const taken = sharedParametersOf(file, [...trail, own], this.shared, this.set, read);
			if (taken.problem !== undefined) {
				this.fail(path, entry, taken.problem);
				return;
			}
			for (const [name, { value, file: from }] of taken.parameters) {
				const before = this.sharedParameters.get(name);
				if (before === undefined) {
					this.parameters.set(name, value);
					this.sharedParameters.set(name, from);
				} else if (before !== from) {
					// The same file reached twice gives its parameters once.
					this.fail(path, entry, `The parameter "${name}" is in "${before}" and in "${from}": a name is a parameter once.`);
				}
			}
		});
	}

	/**
	 * Whether a parameter of the file may have a range, which makes a
	 * parameter of a world a joint (docs/specs/worlds.md, "The world file",
	 * D181). A board's parameters have none.
	 */
	protected takesRanges(): boolean {
		return true;
	}

	protected readParameters(node: Node): void {
		if (node.type !== 'object') {
			this.fail('parameters', node, '"parameters" is an object in braces: a name and its number, for each.');
			return;
		}
		for (const property of node.children ?? []) {
			const key = property.children?.[0];
			const value = property.children?.[1];
			if (!key || !value) {
				continue;
			}
			const name = String(key.value);
			const path = `parameters.${name}`;
			if (!BASEHALF_WORLD_PARAMETER_NAME.test(name)) {
				this.fail(path, key, `The name of a parameter is letters, digits, and "_", and does not start with a digit.`);
			} else if (BASEHALF_WORLD_RESERVED_NAMES.includes(name)) {
				this.fail(path, key, `"${name}" means something in every expression, so no parameter has that name.`);
			} else if (this.sharedParameters.has(name)) {
				this.fail(path, key, `"${name}" is a parameter of "${this.sharedParameters.get(name)}", which this file shares: a name is a parameter once.`);
			} else if (this.parameters.has(name)) {
				this.fail(path, key, `The parameter "${name}" is given twice.`);
			} else {
				const number = value.type === 'object' ? this.rangedParameter(name, value, path) : this.number(value, path);
				if (number !== undefined) {
					// A parameter that is set from outside has that number, and those after it are worked out from it.
					this.parameters.set(name, this.set?.get(name) ?? number);
				}
			}
		}
	}

	/**
	 * A parameter written with its range, `{ "value": 0, "range": [0, 120] }`:
	 * its value, which lies within the range, the lowest value of the range
	 * first. The range's values may be expressions of the parameters before
	 * it. The range is kept; the value is answered.
	 */
	private rangedParameter(name: string, node: Node, path: string): number | undefined {
		if (!this.takesRanges()) {
			return this.fail(path, node, `"${name}" is a number, or an expression in quotes: a board's parameters have no range, which makes a parameter of a world a joint.`);
		}
		const fields = this.fields(node, path, ['value', 'range', 'friction']);
		if (!fields) {
			return undefined;
		}
		// What holds the joint still and slows it, up to so much (D193).
		const frictionNode = fields.get('friction');
		if (frictionNode) {
			const friction = this.number(frictionNode, `${path}.friction`);
			if (friction !== undefined && !(friction >= 0)) {
				this.fail(`${path}.friction`, frictionNode, `"friction" is the force of a slide in newtons, or the torque of a hinge in newton-metres, that holds the joint still and slows it: 0 or more.`);
			} else if (friction !== undefined) {
				// A friction of 0 is a joint's too, one that nothing holds (D233).
				this.frictions.set(name, friction);
			}
		}
		// A joint without ends takes a friction too, a roller's or a knob's bearing (D209): `range` says where its ends are, where it has some.
		const valueNode = this.required(fields, 'value', path, node);
		const rangeNode = frictionNode && !fields.has('range') ? undefined : this.required(fields, 'range', path, node);
		const value = valueNode ? this.number(valueNode, `${path}.value`) : undefined;
		if (!rangeNode || value === undefined) {
			return value;
		}
		// A range that is wrong is said at its place, and the parameter keeps its value, so that what names it brings no error
		// of its own after this one (D195).
		const what = `"range" is the lowest and the highest value "${name}" is meant to take, the lowest first: two numbers or expressions, such as [0, 120].`;
		const ends = rangeNode.type === 'array' && (rangeNode.children ?? []).length === 2 ? rangeNode.children! : undefined;
		if (!ends) {
			this.fail(`${path}.range`, rangeNode, what);
			return value;
		}
		const lowest = this.number(ends[0], `${path}.range[0]`);
		const highest = this.number(ends[1], `${path}.range[1]`);
		if (lowest === undefined || highest === undefined) {
			return value;
		}
		if (!(lowest < highest)) {
			this.fail(`${path}.range`, rangeNode, `${what} It is from ${lowest} to ${highest}${lowest === highest ? ': a part that is not to move against another has no joint, and stands fixed to the object it is "on"' : ''}.`);
			return value;
		}
		if (value < lowest || value > highest) {
			this.fail(`${path}.value`, valueNode!, `"${name}" is ${value}, outside its range from ${lowest} to ${highest}.`);
			return value;
		}
		this.ranges.set(name, [lowest, highest]);
		return value;
	}

	/** Refuses a name that was set from outside and is no parameter of the file. */
	protected refuseUnknownSet(owner: Node): void {
		for (const name of this.set?.keys() ?? []) {
			if (!this.parameters.has(name)) {
				// The words lead to `shared`, by which a size another file keeps is reached (D214).
				this.fail(`set.${name}`, owner, `The file has no parameter named "${name}"${this.parameters.size > 0 ? `; it has ${[...this.parameters.keys()].map(each => `"${each}"`).join(', ')}` : ''}. "set" reaches a parameter of the file, or one it takes from a file it names in "shared".`);
			}
		}
	}

	protected readProfile(node: Node, path: string): BaseHalfWorldProfile | undefined {
		const fields = this.fields(node, path, ['rect', 'circle', 'slot', 'polygon', 'regular', 'path', 'across', 'radius', 'center', 'round']);
		if (!fields) {
			return undefined;
		}
		const kinds = (['rect', 'circle', 'slot', 'polygon', 'regular', 'path'] as const).filter(kind => fields.has(kind));
		if (kinds.length !== 1) {
			return this.fail(path, node, 'A profile is one outline: "rect", "circle", "slot", "polygon", "regular", or "path".');
		}
		for (const name of ['across', 'radius']) {
			if (kinds[0] !== 'regular' && fields.has(name)) {
				return this.fail(`${path}.${name}`, fields.get(name)!, `"${name}" is the size of a "regular"; a ${kinds[0]} has its own.`);
			}
		}
		const kind = kinds[0];
		const shape = fields.get(kind)!;
		const centerNode = fields.get('center');
		const center = centerNode ? this.vec2(centerNode, `${path}.center`) : [0, 0] as const;
		const roundNode = fields.get('round');
		let round = 0;
		if (roundNode) {
			if (kind === 'path') {
				return this.fail(`${path}.round`, roundNode, 'A "path" has its roundings as arcs; it has no "round".');
			}
			if (kind === 'circle' || kind === 'slot') {
				return this.fail(`${path}.round`, roundNode, `"round" rounds the corners of a "rect", a "polygon", or a "regular"; a ${kind} has none.`);
			}
			const value = this.number(roundNode, `${path}.round`);
			if (value === undefined) {
				return undefined;
			}
			if (value < 0) {
				return this.fail(`${path}.round`, roundNode, `"round" is not less than 0; it is ${value}.`);
			}
			round = value;
		}
		if (!center) {
			return undefined;
		}
		switch (kind) {
			case 'rect': {
				const size = this.vec2(shape, `${path}.rect`);
				if (!size) {
					return undefined;
				}
				if (!(size[0] > 0 && size[1] > 0)) {
					return this.fail(`${path}.rect`, shape, '"rect" is a width and a height, each larger than 0.');
				}
				if (round * 2 > Math.min(size[0], size[1])) {
					return this.fail(`${path}.round`, roundNode!, `"round" is at most half the shorter side, ${Math.min(size[0], size[1]) / 2}.`);
				}
				return { kind, size, center, round };
			}
			case 'circle': {
				const radius = this.number(shape, `${path}.circle`);
				if (radius === undefined) {
					return undefined;
				}
				if (!(radius > 0)) {
					return this.fail(`${path}.circle`, shape, `"circle" is a radius larger than 0; it is ${radius}.`);
				}
				return { kind, radius, center };
			}
			case 'slot': {
				const size = this.vec2(shape, `${path}.slot`);
				if (!size) {
					return undefined;
				}
				if (!(size[1] > 0 && size[0] > size[1])) {
					return this.fail(`${path}.slot`, shape, '"slot" is a length and a width; the width is larger than 0 and the length larger than the width.');
				}
				return { kind, length: size[0], width: size[1], center };
			}
			case 'regular': {
				const sides = this.number(shape, `${path}.regular`);
				if (sides === undefined) {
					return undefined;
				}
				if (!Number.isInteger(sides) || sides < 3 || sides > 360) {
					return this.fail(`${path}.regular`, shape, `"regular" is the number of equal sides, a whole number from 3 to 360; it is ${sides}.`);
				}
				const acrossNode = fields.get('across');
				const radiusNode = fields.get('radius');
				if ((acrossNode === undefined) === (radiusNode === undefined)) {
					return this.fail(path, node, 'A "regular" has one size: "across", from one side to the side opposite, or "radius", from the middle to a corner.');
				}
				const sizeNode = (acrossNode ?? radiusNode)!;
				const sizeName = acrossNode ? 'across' : 'radius';
				const size = this.number(sizeNode, `${path}.${sizeName}`);
				if (size === undefined) {
					return undefined;
				}
				if (!(size > 0)) {
					return this.fail(`${path}.${sizeName}`, sizeNode, `"${sizeName}" is larger than 0; it is ${size}.`);
				}
				// From the middle to a corner. Across is measured between two sides, or, with an odd number of them, from a side to the corner opposite.
				const inner = Math.cos(Math.PI / sides);
				const radius = acrossNode ? size / (sides % 2 === 0 ? 2 * inner : 1 + inner) : size;
				// The first side is the lowest and lies along u; the corners go counter to the clock.
				const points: BaseHalfWorldVec2[] = [];
				for (let corner = 0; corner < sides; corner++) {
					const angle = -Math.PI / 2 - Math.PI / sides + corner * 2 * Math.PI / sides;
					points.push([center[0] + radius * Math.cos(angle), center[1] + radius * Math.sin(angle)]);
				}
				return { kind: 'polygon', points, round };
			}
			case 'path': {
				if (centerNode) {
					return this.fail(`${path}.center`, centerNode, 'A "path" is where its points are; it has no "center".');
				}
				const what = '"path" is a list that begins with a point; then each entry is a point, to which a line goes, or { "through": [u, v], "to": [u, v] }, an arc.';
				const entries = shape.type === 'array' ? shape.children ?? [] : [];
				if (entries.length < 2 || entries[0].type !== 'array') {
					return this.fail(`${path}.path`, shape, what);
				}
				const start = this.vec2(entries[0], `${path}.path[0]`);
				const pieces: { through: BaseHalfWorldVec2 | undefined; to: BaseHalfWorldVec2 }[] = [];
				for (let index = 1; index < entries.length; index++) {
					const entry = entries[index];
					const entryPath = `${path}.path[${index}]`;
					if (entry.type === 'array') {
						const to = this.vec2(entry, entryPath);
						if (to) {
							pieces.push({ through: undefined, to });
						}
						continue;
					}
					if (entry.type !== 'object') {
						return this.fail(entryPath, entry, what);
					}
					const arc = this.fields(entry, entryPath, ['through', 'to']);
					if (!arc) {
						continue;
					}
					const throughNode = this.required(arc, 'through', entryPath, entry);
					const toNode = this.required(arc, 'to', entryPath, entry);
					const through = throughNode ? this.vec2(throughNode, `${entryPath}.through`) : undefined;
					const to = toNode ? this.vec2(toNode, `${entryPath}.to`) : undefined;
					if (through && to) {
						pieces.push({ through, to });
					}
				}
				return start && pieces.length === entries.length - 1 ? { kind, start, pieces } : undefined;
			}
			case 'polygon': {
				if (centerNode) {
					return this.fail(`${path}.center`, centerNode, 'A "polygon" is where its points are; it has no "center".');
				}
				if (shape.type !== 'array' || (shape.children ?? []).length < 3) {
					return this.fail(`${path}.polygon`, shape, '"polygon" is a list of at least 3 points, each a list of 2 numbers.');
				}
				const points: BaseHalfWorldVec2[] = [];
				(shape.children ?? []).forEach((child, index) => {
					const point = this.vec2(child, `${path}.polygon[${index}]`);
					if (point) {
						points.push(point);
					}
				});
				return points.length === (shape.children ?? []).length ? { kind, points, round } : undefined;
			}
		}
	}

}

/** The parameters a shared file gives, each with the file it is written in, or why the file gives none. */
type SharedParameters =
	| { readonly parameters: ReadonlyMap<string, { readonly value: number; readonly file: string }>; readonly problem?: undefined }
	| { readonly parameters?: undefined; readonly problem: string };

/** Reads the parameters of a file that is shared, and of the files it shares: nothing else of it is read. */
class SharedFileReader extends BaseHalfWorldFileReader {

	constructor(text: string, set: ReadonlyMap<string, number> | undefined, private readonly file: string, files: IBaseHalfWorldSharedFiles | undefined, private readonly trail: readonly string[], private readonly read: Map<string, SharedParameters>) {
		super(text, 'A shared file', set, { path: file, texts: files?.texts ?? new Map(), set: files?.set });
	}

	take(): SharedParameters {
		const root = this.parse();
		if (root && root.type !== 'object') {
			return { problem: `"${this.file}" is not a world file or a board file.` };
		}
		const shared = root && propertyOf(root, 'shared');
		if (shared) {
			this.readShared(shared, this.trail, this.read);
		}
		const parameters = root && propertyOf(root, 'parameters');
		if (parameters) {
			this.readParameters(parameters);
		}
		const first = this.errors[0];
		if (first) {
			return { problem: `"${this.file}" has an error on line ${first.line}: ${first.message}` };
		}
		return { parameters: new Map([...this.parameters].map(([name, value]) => [name, { value, file: this.sharedParameters.get(name) ?? this.file }])) };
	}
}

/**
 * The parameters of a shared file. `trail` is the files that led to it, the
 * first being the file that is read; a file that is among them would share
 * itself.
 */
function sharedParametersOf(file: string, trail: readonly string[], files: IBaseHalfWorldSharedFiles | undefined, set: ReadonlyMap<string, number> | undefined, read: Map<string, SharedParameters>): SharedParameters {
	if (trail.includes(file)) {
		return { problem: `The file would share itself: ${[...trail.slice(trail.indexOf(file)), file].map(each => `"${each}"`).join(', then ')}.` };
	}
	const known = read.get(file);
	if (known) {
		return known;
	}
	const text = files?.texts.get(file);
	// What was set from outside for this file's parameters, by name for the file that is read and by file for the files it uses.
	const ofFile = files?.set?.get(file);
	set = ofFile ? new Map([...set ?? [], ...ofFile]) : set;
	const taken: SharedParameters = text === undefined
		? { problem: `"${file}" ${BASEHALF_WORLD_FILE_NOT_THERE}.` }
		: new SharedFileReader(text, set, file, files, trail, read).take();
	read.set(file, taken);
	return taken;
}

export function lastOf(path: string): string {
	const dot = path.lastIndexOf('.');
	return (dot < 0 ? path : path.slice(dot + 1)).replace(/\[\d+\]$/, '');
}

export function propertyOf(node: Node, name: string): Node | undefined {
	for (const property of node.children ?? []) {
		if (property.children?.[0]?.value === name) {
			return property.children[1];
		}
	}
	return undefined;
}

function jsonProblem(code: ParseErrorCode): string {
	switch (code) {
		case ParseErrorCode.InvalidSymbol: return 'a character that does not belong there';
		case ParseErrorCode.InvalidNumberFormat: return 'a number that is not written as one';
		case ParseErrorCode.PropertyNameExpected: return 'the name of a field is expected, in quotes';
		case ParseErrorCode.ValueExpected: return 'a value is expected';
		case ParseErrorCode.ColonExpected: return 'a colon is expected after the name of a field';
		case ParseErrorCode.CommaExpected: return 'a comma is expected';
		case ParseErrorCode.CloseBraceExpected: return 'a closing brace is expected';
		case ParseErrorCode.CloseBracketExpected: return 'a closing bracket is expected';
		case ParseErrorCode.EndOfFileExpected: return 'there is text after the end';
		case ParseErrorCode.UnexpectedEndOfComment: return 'a comment does not end';
		case ParseErrorCode.UnexpectedEndOfString: return 'a string does not end';
		case ParseErrorCode.UnexpectedEndOfNumber: return 'a number does not end';
		case ParseErrorCode.InvalidUnicode: return 'a character code that is not one';
		case ParseErrorCode.InvalidEscapeCharacter: return 'an escape in a string that is not one';
		case ParseErrorCode.InvalidCharacter: return 'a character that a string cannot hold';
		default: return 'it cannot be read';
	}
}
