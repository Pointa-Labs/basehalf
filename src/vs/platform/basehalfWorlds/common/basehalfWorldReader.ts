/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { Node } from '../../../base/common/json.js';
import { IBaseHalfWorldSharedFiles } from './basehalfWorldShared.js';
import { BASEHALF_WORLD_NAME, BaseHalfWorldFileFields, BaseHalfWorldFileReader, lastOf, propertyOf } from './basehalfWorldFileReader.js';
import { BASEHALF_WORLD_CHANGES, BASEHALF_WORLD_COPIES_MOST, BASEHALF_WORLD_FORMAT_VERSION, BASEHALF_WORLD_MAKERS, BaseHalfWorldEdgeChoice, BaseHalfWorldMode, BaseHalfWorldReading, BaseHalfWorldStep, BaseHalfWorldVec3, IBaseHalfWorldCopy, IBaseHalfWorldObject, IBaseHalfWorldPlane, IBaseHalfWorldPlaneOn, IBaseHalfWorldSource, IBaseHalfWorldTurn, isBaseHalfWorldBoardFileName, isBaseHalfWorldFileName } from './basehalfWorldFormat.js';

/**
 * Reads the text of a world file (docs/specs/worlds.md, "The world file" and
 * "Building", step 1). Every error names its place and its line, and a file
 * with an error gives no world.
 */
export function readBaseHalfWorld(text: string, options?: IBaseHalfWorldReadOptions): BaseHalfWorldReading {
	return new WorldReader(text, options?.set, options?.shared).read();
}

/** How a world file is read other than as it stands. */
export interface IBaseHalfWorldReadOptions {
	/**
	 * Numbers that parameters of the file have in place of what the file gives
	 * them (docs/specs/worlds.md, "Parts that move"). A name that is no
	 * parameter of the file is an error at `set.<name>`.
	 */
	readonly set?: ReadonlyMap<string, number>;
	/**
	 * The files the file shares sizes with, as they were gathered before the
	 * reading ("Sizes that files share"). Without them a file that names
	 * some is refused at each.
	 */
	readonly shared?: IBaseHalfWorldSharedFiles;
}

const COLOR = /^#[0-9a-fA-F]{6}$/;
const AXES: Readonly<Record<string, BaseHalfWorldVec3>> = {
	'x': [1, 0, 0], '+x': [1, 0, 0], '-x': [-1, 0, 0],
	'y': [0, 1, 0], '+y': [0, 1, 0], '-y': [0, -1, 0],
	'z': [0, 0, 1], '+z': [0, 0, 1], '-z': [0, 0, -1]
};
const PLANES: Readonly<Record<string, { readonly u: BaseHalfWorldVec3; readonly v: BaseHalfWorldVec3; readonly normal: BaseHalfWorldVec3 }>> = {
	xy: { u: [1, 0, 0], v: [0, 1, 0], normal: [0, 0, 1] },
	yz: { u: [0, 1, 0], v: [0, 0, 1], normal: [1, 0, 0] },
	zx: { u: [0, 0, 1], v: [1, 0, 0], normal: [0, 1, 0] }
};

function cross(a: BaseHalfWorldVec3, b: BaseHalfWorldVec3): BaseHalfWorldVec3 {
	return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function length(a: BaseHalfWorldVec3): number {
	return Math.hypot(a[0], a[1], a[2]);
}

function unit(a: BaseHalfWorldVec3): BaseHalfWorldVec3 {
	const size = length(a);
	return [a[0] / size, a[1] / size, a[2] / size];
}

type Fields = BaseHalfWorldFileFields;

/** The reading of a world file; what it shares with a board file is in the class it extends. */
class WorldReader extends BaseHalfWorldFileReader {

	constructor(text: string, set?: ReadonlyMap<string, number>, shared?: IBaseHalfWorldSharedFiles) {
		super(text, 'A world file', set, shared);
	}

	read(): BaseHalfWorldReading {
		const root = this.parse();
		if (!root) {
			return { errors: this.errors };
		}
		const top = this.fields(root, '', ['world', 'shared', 'parameters', 'objects']);
		if (!top) {
			return { errors: this.errors };
		}
		const version = top.get('world');
		if (!version) {
			this.fail('world', root, 'A world file says its version: "world": 1.');
		} else if (version.type !== 'number' || !Number.isInteger(version.value) || version.value < 1) {
			this.fail('world', version, '"world" is the version of the format, 1.');
		} else if (version.value > BASEHALF_WORLD_FORMAT_VERSION) {
			this.fail('world', version, `This world was written for a later BaseHalf (version ${version.value} of the format); this one reads version ${BASEHALF_WORLD_FORMAT_VERSION}.`);
			return { errors: this.errors };
		}
		const shared = top.get('shared');
		if (shared) {
			this.readShared(shared);
		}
		const parameters = top.get('parameters');
		if (parameters) {
			this.readParameters(parameters);
		}
		this.refuseUnknownSet(root);
		const objects: IBaseHalfWorldObject[] = [];
		const objectsNode = top.get('objects');
		// A file without objects holds sizes alone, for the files that share them.
		if (objectsNode && objectsNode.type !== 'array') {
			this.fail('objects', objectsNode, '"objects" is a list.');
		} else if (objectsNode) {
			const names = new Set<string>();
			(objectsNode.children ?? []).forEach((node, index) => {
				const object = this.readObject(node, `objects[${index}]`, names);
				if (object) {
					objects.push(object);
				}
			});
		}
		if (this.errors.length > 0) {
			return { errors: this.errors };
		}
		return { world: { parameters: this.parameters, ...this.sharedParameters.size > 0 ? { sharedParameters: this.sharedParameters } : {}, objects } };
	}

	private vec3(node: Node, path: string): BaseHalfWorldVec3 | undefined {
		return this.numbers(node, path, 3) as BaseHalfWorldVec3 | undefined;
	}

	private requiredVec3(fields: Fields, name: string, path: string, owner: Node): BaseHalfWorldVec3 | undefined {
		const node = this.required(fields, name, path, owner);
		return node ? this.vec3(node, `${path}.${name}`) : undefined;
	}

	private optionalVec3(fields: Fields, name: string, path: string): BaseHalfWorldVec3 | undefined {
		const node = fields.get(name);
		return node ? this.vec3(node, `${path}.${name}`) : [0, 0, 0];
	}

	/**
	 * Where a step makes its solid again: a list of offsets, a row
	 * (`count`, `step`), or a ring (`count`, `around`, `at`, `angle`).
	 */
	private readCopies(node: Node, path: string): IBaseHalfWorldCopy[] {
		const what = '"copies" is a list of offsets, each a list of 3 numbers; or a row, { "count": 4, "step": [10, 0, 0] }; or a ring, { "count": 12, "around": "z" }; or a mirror, { "mirror": "x" }.';
		if (node.type === 'array') {
			const copies: IBaseHalfWorldCopy[] = [];
			(node.children ?? []).forEach((child, index) => {
				const move = this.vec3(child, `${path}[${index}]`);
				if (move) {
					copies.push({ turn: undefined, move });
				}
			});
			if (copies.length > BASEHALF_WORLD_COPIES_MOST) {
				this.fail(path, node, `A step makes at most ${BASEHALF_WORLD_COPIES_MOST} copies; this one asks for ${copies.length}.`);
				return [];
			}
			return copies;
		}
		if (node.type !== 'object') {
			this.fail(path, node, what);
			return [];
		}
		const fields = this.fields(node, path, ['count', 'step', 'around', 'at', 'angle', 'mirror']);
		if (!fields) {
			return [];
		}
		const stepNode = fields.get('step');
		const aroundNode = fields.get('around');
		const mirrorNode = fields.get('mirror');
		if ([stepNode, aroundNode, mirrorNode].filter(one => one !== undefined).length !== 1) {
			this.fail(path, node, what);
			return [];
		}
		if (mirrorNode) {
			for (const name of ['count', 'angle']) {
				if (fields.has(name)) {
					this.fail(`${path}.${name}`, fields.get(name)!, `"${name}" does not go with "mirror": a mirror makes one copy, and two or three mirrors every copy they make together.`);
					return [];
				}
			}
			// One axis, or a list of two or three different ones.
			const letters = mirrorNode.type === 'array' ? (mirrorNode.children ?? []).map(child => child.type === 'string' ? child.value as string : '') : [mirrorNode.type === 'string' ? mirrorNode.value as string : ''];
			const axes = letters.map(letter => ['x', 'y', 'z'].indexOf(letter));
			if (axes.length === 0 || axes.includes(-1) || new Set(axes).size !== axes.length) {
				this.fail(`${path}.mirror`, mirrorNode, '"mirror" is "x", "y", or "z", the direction across which the solid is mirrored, or a list of two or three of them.');
				return [];
			}
			const at = this.optionalVec3(fields, 'at', path);
			if (!at) {
				return [];
			}
			// Every way of taking some of the mirrors, but none: one mirror makes one copy, two make three, three make seven.
			const copies: IBaseHalfWorldCopy[] = [];
			for (let chosen = 1; chosen < 1 << axes.length; chosen++) {
				copies.push({ mirror: { at, axes: axes.filter((_, index) => chosen & (1 << index)) as (0 | 1 | 2)[] }, turn: undefined, move: [0, 0, 0] });
			}
			return copies;
		}
		const countNode = this.required(fields, 'count', path, node);
		const count = countNode ? this.number(countNode, `${path}.count`) : undefined;
		if (count === undefined) {
			return [];
		}
		if (!Number.isInteger(count) || count < 2 || count > BASEHALF_WORLD_COPIES_MOST + 1) {
			this.fail(`${path}.count`, countNode!, `"count" is how many solids there are in all, the first with them: a whole number from 2 to ${BASEHALF_WORLD_COPIES_MOST + 1}; it is ${count}.`);
			return [];
		}
		if (stepNode) {
			for (const name of ['at', 'angle']) {
				if (fields.has(name)) {
					this.fail(`${path}.${name}`, fields.get(name)!, `"${name}" goes with "around"; a row has "count" and "step".`);
					return [];
				}
			}
			const step = this.vec3(stepNode, `${path}.step`);
			if (!step) {
				return [];
			}
			if (length(step) < 1e-9) {
				this.fail(`${path}.step`, stepNode, '"step" moves each solid from the one before it, so not all of its numbers are 0.');
				return [];
			}
			return Array.from({ length: count - 1 }, (_, index) => ({ turn: undefined, move: [step[0] * (index + 1), step[1] * (index + 1), step[2] * (index + 1)] as const }));
		}
		const axis = this.direction(aroundNode!, `${path}.around`);
		const at = this.optionalVec3(fields, 'at', path);
		const angleNode = fields.get('angle');
		const angle = angleNode ? this.number(angleNode, `${path}.angle`) : 360;
		if (!axis || !at || angle === undefined) {
			return [];
		}
		if (!(angle > 0 && angle <= 360)) {
			this.fail(`${path}.angle`, angleNode!, `"angle" is how far the ring goes round, more than 0 and at most 360 degrees; it is ${angle}.`);
			return [];
		}
		// A whole turn is shared out among the solids; less than a whole turn has its last solid turned by the whole angle.
		const each = angle === 360 ? 360 / count : angle / (count - 1);
		return Array.from({ length: count - 1 }, (_, index) => ({ turn: { at, axis, angle: each * (index + 1) }, move: [0, 0, 0] as const }));
	}

	/** A direction: an axis by its letter, or three numbers that are not all 0. Of length 1. */
	private direction(node: Node, path: string): BaseHalfWorldVec3 | undefined {
		if (node.type === 'string') {
			const axis = AXES[node.value];
			return axis ?? this.fail(path, node, `"${lastOf(path)}" is "x", "y", "z", one of them with "-" before it, or a list of 3 numbers.`);
		}
		const value = this.vec3(node, path);
		if (value && length(value) < 1e-9) {
			return this.fail(path, node, `"${lastOf(path)}" is a direction, so not all of its numbers are 0.`);
		}
		return value ? unit(value) : undefined;
	}

	// --- objects

	private readObject(node: Node, path: string, names: Set<string>): IBaseHalfWorldObject | undefined {
		const before = this.errors.length;
		const fields = this.fields(node, path, ['name', 'color', 'density', 'at', 'rotate', 'turn', 'steps', 'file', 'object', 'board']);
		if (!fields) {
			return undefined;
		}
		const nameNode = this.required(fields, 'name', path, node);
		const name = nameNode ? this.name(nameNode, `${path}.name`, names, 'an object') : undefined;
		let color: string | undefined;
		const colorNode = fields.get('color');
		if (colorNode) {
			if (colorNode.type !== 'string' || !COLOR.test(colorNode.value)) {
				this.fail(`${path}.color`, colorNode, '"color" is written as "#rrggbb".');
			} else {
				color = colorNode.value.toLowerCase();
			}
		}
		const at = this.optionalVec3(fields, 'at', path);
		const rotate = this.optionalVec3(fields, 'rotate', path);
		// The turns about a line, one or a list of them.
		const turns: IBaseHalfWorldTurn[] = [];
		const turnNode = fields.get('turn');
		if (turnNode) {
			const written = turnNode.type === 'array' ? (turnNode.children ?? []).map((child, index) => ({ child, at: `${path}.turn[${index}]` })) : [{ child: turnNode, at: `${path}.turn` }];
			for (const { child, at: turnPath } of written) {
				if (child.type !== 'object') {
					this.fail(turnPath, child, '"turn" is a turn about a line, { "around": "x", "at": [0, 35, 30], "angle": 60 }, or a list of them.');
					continue;
				}
				const turnFields = this.fields(child, turnPath, ['around', 'at', 'angle']);
				if (!turnFields) {
					continue;
				}
				const aroundNode = this.required(turnFields, 'around', turnPath, child);
				const axis = aroundNode ? this.direction(aroundNode, `${turnPath}.around`) : undefined;
				const turnAt = this.optionalVec3(turnFields, 'at', turnPath);
				const angleNode = this.required(turnFields, 'angle', turnPath, child);
				const angle = angleNode ? this.number(angleNode, `${turnPath}.angle`) : undefined;
				if (axis && turnAt && angle !== undefined) {
					turns.push({ at: turnAt, axis, angle });
				}
			}
		}
		const steps: BaseHalfWorldStep[] = [];
		let source: IBaseHalfWorldSource | undefined;
		let board: string | undefined;
		const stepsNode = fields.get('steps');
		const fileNode = fields.get('file');
		const objectNode = fields.get('object');
		const boardNode = fields.get('board');
		// A path of another file is taken from the folder of this one.
		const isPathFromHere = (value: string) => !(value.startsWith('/') || value.includes('\\') || /^[A-Za-z]:/.test(value));
		const lastOfPath = (value: string) => value.slice(value.lastIndexOf('/') + 1);
		if ((stepsNode ? 1 : 0) + (fileNode ? 1 : 0) + (boardNode ? 1 : 0) > 1) {
			const second = stepsNode && fileNode ? 'file' : 'board';
			this.fail(`${path}.${second}`, fields.get(second)!, 'An object has "steps" of its own, or is taken from a "file", or is a "board": one of the three.');
		} else if (objectNode && !fileNode) {
			this.fail(`${path}.object`, objectNode, '"object" goes with "file".');
		} else if (fileNode) {
			let object: string | undefined;
			if (objectNode) {
				if (objectNode.type !== 'string' || !BASEHALF_WORLD_NAME.test(objectNode.value)) {
					this.fail(`${path}.object`, objectNode, '"object" is the name of an object of the file.');
				} else {
					object = objectNode.value;
				}
			}
			if (fileNode.type !== 'string' || !isBaseHalfWorldFileName(lastOfPath(fileNode.value))) {
				this.fail(`${path}.file`, fileNode, '"file" is the path of a world file, whose name ends in .world.json.');
			} else if (!isPathFromHere(fileNode.value)) {
				this.fail(`${path}.file`, fileNode, '"file" is a path from the folder of this file, with forward slashes, such as "parts/foot.world.json" or "../lid.world.json".');
			} else {
				source = { file: fileNode.value, object };
			}
		} else if (boardNode) {
			if (boardNode.type !== 'string' || !isBaseHalfWorldBoardFileName(lastOfPath(boardNode.value))) {
				this.fail(`${path}.board`, boardNode, '"board" is the path of a board file, whose name ends in .board.json.');
			} else if (!isPathFromHere(boardNode.value)) {
				this.fail(`${path}.board`, boardNode, '"board" is a path from the folder of this file, with forward slashes, such as "main.board.json" or "../boards/main.board.json".');
			} else {
				board = boardNode.value;
			}
		} else if (!stepsNode) {
			this.fail(`${path}.steps`, node, 'An object has "steps", or a "file" it is taken from, or a "board" it is.');
		} else if (stepsNode.type !== 'array' || (stepsNode.children ?? []).length === 0) {
			this.fail(`${path}.steps`, stepsNode, '"steps" is a list with at least one step.');
		} else {
			const stepNames = new Set<string>();
			(stepsNode.children ?? []).forEach((child, index) => {
				const step = this.readStep(child, `${path}.steps[${index}]`, stepNames, index === 0);
				if (step) {
					steps.push(step);
				}
			});
		}
		if (this.errors.length > before || name === undefined || !at || !rotate) {
			return undefined;
		}
		// What a cubic centimetre of it weighs, in grams: 1.24 for a printed part, 2.7 for aluminium.
		const density = fields.has('density') ? this.positive(fields, 'density', path, node) : undefined;
		return { name, line: this.lineAt(node.offset), path, color, ...density !== undefined ? { density } : {}, at, rotate, turns, steps, source, board };
	}

	// --- steps

	private readStep(node: Node, path: string, names: Set<string>, first: boolean): BaseHalfWorldStep | undefined {
		if (node.type !== 'object') {
			return this.fail(path, node, 'A step is an object in braces.');
		}
		const doNode = propertyOf(node, 'do');
		if (!doNode) {
			return this.fail(`${path}.do`, node, 'A step says what it does: "do".');
		}
		const all: readonly string[] = [...BASEHALF_WORLD_MAKERS, ...BASEHALF_WORLD_CHANGES];
		if (doNode.type !== 'string' || !all.includes(doNode.value)) {
			return this.fail(`${path}.do`, doNode, `"do" is one of ${all.map(name => `"${name}"`).join(', ')}.`);
		}
		const kind = doNode.value as BaseHalfWorldStep['do'];
		const isMaker = (BASEHALF_WORLD_MAKERS as readonly string[]).includes(kind);
		if (first && (!isMaker || kind === 'hole')) {
			return this.fail(`${path}.do`, doNode, `The first step of an object makes its body, so it is one of ${BASEHALF_WORLD_MAKERS.filter(name => name !== 'hole').map(name => `"${name}"`).join(', ')}.`);
		}
		const own: Readonly<Record<BaseHalfWorldStep['do'], readonly string[]>> = {
			box: ['from', 'to'],
			cylinder: ['from', 'to', 'radius'],
			cone: ['from', 'to', 'radius'],
			sphere: ['center', 'radius'],
			torus: ['center', 'axis', 'radius', 'tube'],
			extrude: ['plane', 'at', 'profile', 'span'],
			revolve: ['plane', 'at', 'profile', 'axis', 'angle'],
			hole: ['from', 'to', 'radius', 'through', 'sink', 'counterbore'],
			fillet: ['edges', 'radius'],
			chamfer: ['edges', 'distance'],
			shell: ['wall', 'open']
		};
		const before = this.errors.length;
		const fields = this.fields(node, path, ['name', 'do', ...(isMaker ? ['mode', 'copies'] : []), ...own[kind]]);
		if (!fields) {
			return undefined;
		}
		// The names a face may begin with are the steps before this one.
		const earlier = new Set(names);
		const nameNode = this.required(fields, 'name', path, node);
		const name = nameNode ? this.name(nameNode, `${path}.name`, names, 'a step') : undefined;
		const base = { name: name ?? '', line: this.lineAt(node.offset), path };

		let mode: BaseHalfWorldMode = 'add';
		let copies: IBaseHalfWorldCopy[] = [];
		if (isMaker) {
			const modeNode = fields.get('mode');
			if (kind === 'hole') {
				// A hole is what is taken out.
				mode = 'cut';
				if (modeNode) {
					this.fail(`${path}.mode`, modeNode, 'A hole is taken out of the body, so it has no "mode".');
				}
			} else if (modeNode) {
				if (modeNode.type !== 'string' || !['add', 'cut', 'keep'].includes(modeNode.value)) {
					this.fail(`${path}.mode`, modeNode, '"mode" is "add", "cut", or "keep".');
				} else if (first && modeNode.value !== 'add') {
					this.fail(`${path}.mode`, modeNode, 'The first step of an object makes its body, so its mode is "add".');
				} else {
					mode = modeNode.value;
				}
			}
			const copiesNode = fields.get('copies');
			if (copiesNode) {
				copies = this.readCopies(copiesNode, `${path}.copies`);
			}
		}

		let step: BaseHalfWorldStep | undefined;
		switch (kind) {
			case 'box': {
				const from = this.requiredVec3(fields, 'from', path, node);
				const to = this.requiredVec3(fields, 'to', path, node);
				if (from && to) {
					if (from.some((value, index) => value === to[index])) {
						this.fail(`${path}.to`, fields.get('to')!, 'A box has a size in x, y, and z: "from" and "to" are opposite corners.');
					} else {
						step = {
							...base, do: 'box', mode, copies,
							from: [Math.min(from[0], to[0]), Math.min(from[1], to[1]), Math.min(from[2], to[2])],
							to: [Math.max(from[0], to[0]), Math.max(from[1], to[1]), Math.max(from[2], to[2])]
						};
					}
				}
				break;
			}
			case 'cylinder':
			case 'cone': {
				const from = this.requiredVec3(fields, 'from', path, node);
				const to = this.requiredVec3(fields, 'to', path, node);
				if (from && to && from.every((value, index) => value === to[index])) {
					this.fail(`${path}.to`, fields.get('to')!, '"from" and "to" are the two ends of the axis, so they differ.');
					break;
				}
				if (kind === 'cylinder') {
					const radius = this.positive(fields, 'radius', path, node);
					if (from && to && radius !== undefined) {
						step = { ...base, do: 'cylinder', mode, copies, from, to, radius };
					}
				} else {
					const radiusNode = this.required(fields, 'radius', path, node);
					const radius = radiusNode ? this.vec2(radiusNode, `${path}.radius`) : undefined;
					if (radius && radiusNode && (radius[0] < 0 || radius[1] < 0 || (radius[0] === 0 && radius[1] === 0))) {
						this.fail(`${path}.radius`, radiusNode, 'The radii of a cone are at "from" and at "to"; neither is less than 0, and one of them is larger.');
					} else if (from && to && radius) {
						step = { ...base, do: 'cone', mode, copies, from, to, radius };
					}
				}
				break;
			}
			case 'hole': {
				const from = this.requiredVec3(fields, 'from', path, node);
				const to = this.requiredVec3(fields, 'to', path, node);
				const radius = this.positive(fields, 'radius', path, node);
				if (from && to && from.every((value, index) => value === to[index])) {
					this.fail(`${path}.to`, fields.get('to')!, '"from" is where the hole begins and "to" where it ends, so they differ.');
					break;
				}
				const throughNode = fields.get('through');
				if (throughNode && throughNode.type !== 'boolean') {
					this.fail(`${path}.through`, throughNode, '"through" is true for a hole that goes on through whatever is beyond "to", or false.');
					break;
				}
				const sinkNode = fields.get('sink');
				const boreNode = fields.get('counterbore');
				if (sinkNode && boreNode) {
					this.fail(`${path}.counterbore`, boreNode, 'A hole has a "sink" or a "counterbore" at its mouth, or neither.');
					break;
				}
				if (!from || !to || radius === undefined) {
					break;
				}
				const deep = length([to[0] - from[0], to[1] - from[1], to[2] - from[2]]);
				let sink: { radius: number; angle: number } | undefined;
				let counterbore: { radius: number; depth: number } | undefined;
				// The mouth is wider than the hole and ends before the hole does.
				const wider = (owner: Node, ownerPath: string, ownerFields: Fields): number | undefined => {
					const wide = this.positive(ownerFields, 'radius', ownerPath, owner);
					if (wide !== undefined && !(wide > radius)) {
						return this.fail(`${ownerPath}.radius`, ownerFields.get('radius')!, `"radius" here is that of the hole's mouth, larger than the hole's own, ${radius}; it is ${wide}.`);
					}
					return wide;
				};
				if (sinkNode) {
					const sinkFields = this.fields(sinkNode, `${path}.sink`, ['radius', 'angle']);
					if (!sinkFields) {
						break;
					}
					const wide = wider(sinkNode, `${path}.sink`, sinkFields);
					const angleNode = sinkFields.get('angle');
					const angle = angleNode ? this.number(angleNode, `${path}.sink.angle`) : 90;
					if (wide === undefined || angle === undefined) {
						break;
					}
					if (!(angle >= 30 && angle <= 150)) {
						this.fail(`${path}.sink.angle`, angleNode!, `"angle" is the angle between the two sides of the cone, from 30 to 150 degrees; it is ${angle}.`);
						break;
					}
					const depth = (wide - radius) / Math.tan(angle * Math.PI / 360);
					if (!(depth < deep)) {
						this.fail(`${path}.sink`, sinkNode, `The cone of this sink is ${Number(depth.toFixed(4))} deep, and the hole ${Number(deep.toFixed(4))}: the sink ends before the hole does.`);
						break;
					}
					sink = { radius: wide, angle };
				}
				if (boreNode) {
					const boreFields = this.fields(boreNode, `${path}.counterbore`, ['radius', 'depth']);
					if (!boreFields) {
						break;
					}
					const wide = wider(boreNode, `${path}.counterbore`, boreFields);
					const depth = this.positive(boreFields, 'depth', `${path}.counterbore`, boreNode);
					if (wide === undefined || depth === undefined) {
						break;
					}
					if (!(depth < deep)) {
						this.fail(`${path}.counterbore.depth`, boreFields.get('depth')!, `"depth" is how deep the wide part is, less than the hole's own depth, ${Number(deep.toFixed(4))}; it is ${depth}.`);
						break;
					}
					counterbore = { radius: wide, depth };
				}
				step = { ...base, do: 'hole', mode, copies, from, to, radius, through: throughNode?.value === true, sink, counterbore };
				break;
			}
			case 'sphere': {
				const center = this.requiredVec3(fields, 'center', path, node);
				const radius = this.positive(fields, 'radius', path, node);
				if (center && radius !== undefined) {
					step = { ...base, do: 'sphere', mode, copies, center, radius };
				}
				break;
			}
			case 'torus': {
				const center = this.requiredVec3(fields, 'center', path, node);
				const axisNode = fields.get('axis');
				const axis = axisNode ? this.direction(axisNode, `${path}.axis`) : AXES.z;
				const radius = this.positive(fields, 'radius', path, node);
				const tube = this.positive(fields, 'tube', path, node);
				if (radius !== undefined && tube !== undefined && tube >= radius) {
					this.fail(`${path}.tube`, fields.get('tube')!, `The tube of a torus is thinner than its ring: "tube" is less than "radius", ${radius}.`);
				} else if (center && axis && radius !== undefined && tube !== undefined) {
					step = { ...base, do: 'torus', mode, copies, center, axis, radius, tube };
				}
				break;
			}
			case 'extrude':
			case 'revolve': {
				const placed = this.readPlane(fields, path, earlier);
				const plane = placed?.plane;
				const on = placed?.on;
				const profileNode = this.required(fields, 'profile', path, node);
				const profile = profileNode ? this.readProfile(profileNode, `${path}.profile`) : undefined;
				if (kind === 'extrude') {
					const spanNode = this.required(fields, 'span', path, node);
					const span = spanNode ? this.vec2(spanNode, `${path}.span`) : undefined;
					if (span && spanNode && span[0] === span[1]) {
						this.fail(`${path}.span`, spanNode, '"span" is two distances from the plane that differ.');
					} else if (plane && profile && span) {
						step = { ...base, do: 'extrude', mode, copies, plane, on, profile, span: [Math.min(span[0], span[1]), Math.max(span[0], span[1])] };
					}
				} else {
					const axisNode = this.required(fields, 'axis', path, node);
					let axis: 'u' | 'v' | undefined;
					if (axisNode) {
						if (axisNode.type !== 'string' || (axisNode.value !== 'u' && axisNode.value !== 'v')) {
							this.fail(`${path}.axis`, axisNode, '"axis" is "u" or "v": the line of the plane, through "at", that the profile turns about.');
						} else {
							axis = axisNode.value;
						}
					}
					const angleNode = fields.get('angle');
					const angle = angleNode ? this.number(angleNode, `${path}.angle`) : 360;
					if (angle !== undefined && angleNode && !(angle > 0 && angle <= 360)) {
						this.fail(`${path}.angle`, angleNode, `"angle" is more than 0 and at most 360 degrees; it is ${angle}.`);
					} else if (plane && profile && axis && angle !== undefined) {
						step = { ...base, do: 'revolve', mode, copies, plane, on, profile, axis, angle };
					}
				}
				break;
			}
			case 'fillet':
			case 'chamfer': {
				const edgesNode = this.required(fields, 'edges', path, node);
				const edges = edgesNode ? this.readEdges(edgesNode, `${path}.edges`, earlier) : undefined;
				if (kind === 'fillet') {
					const radius = this.positive(fields, 'radius', path, node);
					if (edges && radius !== undefined) {
						step = { ...base, do: 'fillet', edges, radius };
					}
				} else {
					const distance = this.positive(fields, 'distance', path, node);
					if (edges && distance !== undefined) {
						step = { ...base, do: 'chamfer', edges, distance };
					}
				}
				break;
			}
			case 'shell': {
				const wall = this.positive(fields, 'wall', path, node);
				const open: string[] = [];
				const openNode = fields.get('open');
				if (openNode) {
					if (openNode.type !== 'array') {
						this.fail(`${path}.open`, openNode, '"open" is a list of the names of the faces that are taken away.');
					} else {
						(openNode.children ?? []).forEach((child, index) => {
							const face = this.faceName(child, `${path}.open[${index}]`, earlier);
							if (face) {
								open.push(face);
							}
						});
					}
				}
				if (wall !== undefined) {
					step = { ...base, do: 'shell', wall, open };
				}
				break;
			}
		}
		return this.errors.length > before || name === undefined ? undefined : step;
	}

	/**
	 * The plane of a profile. For the plane of a face, `on` names the face, and
	 * the plane given with it only holds `at`: the engine finds the plane when
	 * the steps before have built.
	 */
	private readPlane(fields: Fields, path: string, steps: ReadonlySet<string>): { readonly plane: IBaseHalfWorldPlane; readonly on: IBaseHalfWorldPlaneOn | undefined } | undefined {
		const atNode = fields.get('at');
		const origin = atNode ? this.vec3(atNode, `${path}.at`) : [0, 0, 0] as const;
		const node = fields.get('plane');
		if (!node) {
			return origin ? { plane: { origin, ...PLANES.xy }, on: undefined } : undefined;
		}
		if (node.type === 'string') {
			const plane = PLANES[node.value];
			if (!plane) {
				return this.fail(`${path}.plane`, node, '"plane" is "xy", "yz", "zx", an object with "normal" and "right", or an object with "on", the name of a flat face.');
			}
			return origin ? { plane: { origin, ...plane }, on: undefined } : undefined;
		}
		if (node.type === 'object' && propertyOf(node, 'on')) {
			const own = this.fields(node, `${path}.plane`, ['on', 'right']);
			if (!own) {
				return undefined;
			}
			const face = this.faceName(own.get('on')!, `${path}.plane.on`, steps);
			const rightNode = own.get('right');
			const right = rightNode ? this.direction(rightNode, `${path}.plane.right`) : undefined;
			if (!face || !origin || (rightNode && !right)) {
				return undefined;
			}
			return { plane: { origin, ...PLANES.xy }, on: { face, right } };
		}
		const own = this.fields(node, `${path}.plane`, ['normal', 'right']);
		if (!own) {
			return undefined;
		}
		const normalNode = this.required(own, 'normal', `${path}.plane`, node);
		const rightNode = this.required(own, 'right', `${path}.plane`, node);
		const normal = normalNode ? this.direction(normalNode, `${path}.plane.normal`) : undefined;
		const right = rightNode ? this.direction(rightNode, `${path}.plane.right`) : undefined;
		if (!normal || !right || !origin) {
			return undefined;
		}
		// "right" gives the profile's first direction; what of it lies along the normal is left out.
		const along = right[0] * normal[0] + right[1] * normal[1] + right[2] * normal[2];
		const flat: BaseHalfWorldVec3 = [right[0] - along * normal[0], right[1] - along * normal[1], right[2] - along * normal[2]];
		if (length(flat) < 1e-6) {
			return this.fail(`${path}.plane.right`, rightNode!, '"right" is a direction in the plane, so it is not along "normal".');
		}
		const u = unit(flat);
		return { plane: { origin, u, v: cross(normal, u), normal }, on: undefined };
	}

	private readEdges(node: Node, path: string, steps: ReadonlySet<string>): BaseHalfWorldEdgeChoice[] | undefined {
		const nodes = node.type === 'array' ? node.children ?? [] : [node];
		if (nodes.length === 0) {
			return this.fail(path, node, '"edges" chooses at least once.');
		}
		const choices: BaseHalfWorldEdgeChoice[] = [];
		nodes.forEach((child, index) => {
			const place = node.type === 'array' ? `${path}[${index}]` : path;
			const fields = this.fields(child, place, ['between', 'around', 'along', 'of', 'near']);
			if (!fields) {
				return;
			}
			const kinds = (['between', 'around', 'along', 'near'] as const).filter(kind => fields.has(kind));
			if (kinds.length !== 1) {
				this.fail(place, child, 'A choice of edges is one of "between", "around", "along", or "near".');
				return;
			}
			const kind = kinds[0];
			const value = fields.get(kind)!;
			const ofNode = fields.get('of');
			if (ofNode && kind !== 'along') {
				this.fail(`${place}.of`, ofNode, '"of" goes with "along".');
				return;
			}
			switch (kind) {
				case 'between': {
					if (value.type !== 'array' || (value.children ?? []).length !== 2) {
						this.fail(`${place}.between`, value, '"between" is the names of two faces.');
						return;
					}
					const a = this.faceName(value.children![0], `${place}.between[0]`, steps);
					const b = this.faceName(value.children![1], `${place}.between[1]`, steps);
					if (a && b) {
						choices.push({ kind, a, b });
					}
					return;
				}
				case 'around': {
					const face = this.faceName(value, `${place}.around`, steps);
					if (face) {
						choices.push({ kind, face });
					}
					return;
				}
				case 'along': {
					const direction = this.direction(value, `${place}.along`);
					const of = ofNode ? this.faceName(ofNode, `${place}.of`, steps) : undefined;
					if (direction && (!ofNode || of)) {
						choices.push({ kind, direction, of });
					}
					return;
				}
				case 'near': {
					const point = this.vec3(value, `${place}.near`);
					if (point) {
						choices.push({ kind, point });
					}
					return;
				}
			}
		});
		return choices.length === nodes.length ? choices : undefined;
	}

	/** The name of faces: a step that comes before, a copy's number after `#`, and what follows a dot. */
	private faceName(node: Node, path: string, steps: ReadonlySet<string>): string | undefined {
		if (node.type !== 'string' || node.value.length === 0) {
			return this.fail(path, node, 'The name of a face is in quotes, such as "body.+z".');
		}
		const head = /^([A-Za-z][A-Za-z0-9_-]*)(#[1-9][0-9]*)?(\..+)?$/.exec(node.value);
		if (!head) {
			return this.fail(path, node, `"${node.value}" is not the name of a face: it begins with the name of a step, such as "body.+z".`);
		}
		if (!steps.has(head[1])) {
			return this.fail(path, node, `No step named "${head[1]}" comes before this one${steps.size > 0 ? `; the steps before it are ${[...steps].map(step => `"${step}"`).join(', ')}` : ''}.`);
		}
		return node.value;
	}
}
