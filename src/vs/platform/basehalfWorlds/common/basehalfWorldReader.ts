/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { Node, ParseError, ParseErrorCode, parseTree } from '../../../base/common/json.js';
import { BASEHALF_WORLD_PARAMETER_NAME, BASEHALF_WORLD_RESERVED_NAMES, BaseHalfWorldExpressionError, evaluateBaseHalfWorldExpression } from './basehalfWorldExpressions.js';
import { BASEHALF_WORLD_CHANGES, BASEHALF_WORLD_FORMAT_VERSION, BASEHALF_WORLD_MAKERS, BaseHalfWorldEdgeChoice, BaseHalfWorldMode, BaseHalfWorldProfile, BaseHalfWorldReading, BaseHalfWorldStep, BaseHalfWorldVec2, BaseHalfWorldVec3, IBaseHalfWorldFileError, IBaseHalfWorldObject, IBaseHalfWorldPlane, IBaseHalfWorldPlaneOn, IBaseHalfWorldSource, isBaseHalfWorldFileName } from './basehalfWorldFormat.js';

/**
 * Reads the text of a world file (docs/specs/worlds.md, "The world file" and
 * "Building", step 1). Every error names its place and its line, and a file
 * with an error gives no world.
 */
export function readBaseHalfWorld(text: string): BaseHalfWorldReading {
	return new WorldReader(text).read();
}

const NAME = /^[A-Za-z][A-Za-z0-9_-]*$/;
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

/** The fields of an object node, by name. */
type Fields = Map<string, Node>;

class WorldReader {

	private readonly errors: IBaseHalfWorldFileError[] = [];
	private readonly lineStarts: number[] = [0];
	private readonly parameters = new Map<string, number>();

	constructor(private readonly text: string) {
		for (let i = 0; i < text.length; i++) {
			if (text.charCodeAt(i) === 10 /* \n */) {
				this.lineStarts.push(i + 1);
			}
		}
	}

	read(): BaseHalfWorldReading {
		const parseErrors: ParseError[] = [];
		const root = parseTree(this.text, parseErrors, { allowTrailingComma: true, allowEmptyContent: false }) as Node | undefined;
		if (parseErrors.length > 0 || !root) {
			const first = parseErrors[0];
			return {
				errors: [{
					path: '',
					line: first ? this.lineAt(first.offset) : 1,
					message: first ? `The file is not JSON: ${jsonProblem(first.error)}.` : 'The file is empty.'
				}]
			};
		}
		const top = this.fields(root, '', ['world', 'parameters', 'objects']);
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
		const parameters = top.get('parameters');
		if (parameters) {
			this.readParameters(parameters);
		}
		const objects: IBaseHalfWorldObject[] = [];
		const objectsNode = top.get('objects');
		if (!objectsNode) {
			this.fail('objects', root, 'A world file has a list of "objects".');
		} else if (objectsNode.type !== 'array') {
			this.fail('objects', objectsNode, '"objects" is a list.');
		} else {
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
		return { world: { parameters: this.parameters, objects } };
	}

	// --- places and errors

	private lineAt(offset: number): number {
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

	private fail(path: string, node: Node, message: string): undefined {
		this.errors.push({ path, line: this.lineAt(node.offset), message });
		return undefined;
	}

	// --- values

	/** The fields of an object, with an error for a field the format does not have. */
	private fields(node: Node, path: string, allowed: readonly string[]): Fields | undefined {
		if (node.type !== 'object') {
			return this.fail(path, node, `${path ? `"${lastOf(path)}"` : 'A world file'} is an object in braces.`);
		}
		const fields: Fields = new Map();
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
				this.fail(place, key, `"${name}" is not a field here. The fields are ${allowed.map(field => `"${field}"`).join(', ')}.`);
				continue;
			}
			fields.set(name, value);
		}
		return fields;
	}

	private number(node: Node, path: string): number | undefined {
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

	private required(fields: Fields, name: string, path: string, owner: Node): Node | undefined {
		const node = fields.get(name);
		if (!node) {
			this.fail(`${path}.${name}`, owner, `"${name}" is missing.`);
		}
		return node;
	}

	private positive(fields: Fields, name: string, path: string, owner: Node): number | undefined {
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

	private numbers(node: Node, path: string, count: number): number[] | undefined {
		if (node.type !== 'array' || (node.children ?? []).length !== count) {
			return this.fail(path, node, `"${lastOf(path)}" is a list of ${count} numbers.`);
		}
		const values = (node.children ?? []).map((child, index) => this.number(child, `${path}[${index}]`));
		return values.every(value => value !== undefined) ? values as number[] : undefined;
	}

	private vec3(node: Node, path: string): BaseHalfWorldVec3 | undefined {
		return this.numbers(node, path, 3) as BaseHalfWorldVec3 | undefined;
	}

	private vec2(node: Node, path: string): BaseHalfWorldVec2 | undefined {
		return this.numbers(node, path, 2) as BaseHalfWorldVec2 | undefined;
	}

	private requiredVec3(fields: Fields, name: string, path: string, owner: Node): BaseHalfWorldVec3 | undefined {
		const node = this.required(fields, name, path, owner);
		return node ? this.vec3(node, `${path}.${name}`) : undefined;
	}

	private optionalVec3(fields: Fields, name: string, path: string): BaseHalfWorldVec3 | undefined {
		const node = fields.get(name);
		return node ? this.vec3(node, `${path}.${name}`) : [0, 0, 0];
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

	private name(node: Node, path: string, taken: Set<string>, what: string): string | undefined {
		if (node.type !== 'string' || !NAME.test(node.value)) {
			return this.fail(path, node, `The name of ${what} is letters, digits, "-", and "_", and starts with a letter.`);
		}
		if (taken.has(node.value)) {
			return this.fail(path, node, `The name "${node.value}" is used twice.`);
		}
		taken.add(node.value);
		return node.value;
	}

	// --- parameters

	private readParameters(node: Node): void {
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
			} else if (this.parameters.has(name)) {
				this.fail(path, key, `The parameter "${name}" is given twice.`);
			} else {
				const number = this.number(value, path);
				if (number !== undefined) {
					this.parameters.set(name, number);
				}
			}
		}
	}

	// --- objects

	private readObject(node: Node, path: string, names: Set<string>): IBaseHalfWorldObject | undefined {
		const before = this.errors.length;
		const fields = this.fields(node, path, ['name', 'color', 'at', 'rotate', 'steps', 'file', 'object']);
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
		const steps: BaseHalfWorldStep[] = [];
		let source: IBaseHalfWorldSource | undefined;
		const stepsNode = fields.get('steps');
		const fileNode = fields.get('file');
		const objectNode = fields.get('object');
		if (stepsNode && fileNode) {
			this.fail(`${path}.file`, fileNode, 'An object has "steps" of its own or is taken from a "file", not both.');
		} else if (fileNode) {
			let object: string | undefined;
			if (objectNode) {
				if (objectNode.type !== 'string' || !NAME.test(objectNode.value)) {
					this.fail(`${path}.object`, objectNode, '"object" is the name of an object of the file.');
				} else {
					object = objectNode.value;
				}
			}
			if (fileNode.type !== 'string' || !isBaseHalfWorldFileName(fileNode.value.slice(fileNode.value.lastIndexOf('/') + 1))) {
				this.fail(`${path}.file`, fileNode, '"file" is the path of a world file, whose name ends in .world.json.');
			} else if (fileNode.value.startsWith('/') || fileNode.value.includes('\\') || /^[A-Za-z]:/.test(fileNode.value)) {
				this.fail(`${path}.file`, fileNode, '"file" is a path from the folder of this file, with forward slashes, such as "parts/foot.world.json" or "../lid.world.json".');
			} else {
				source = { file: fileNode.value, object };
			}
		} else if (objectNode) {
			this.fail(`${path}.object`, objectNode, '"object" goes with "file".');
		} else if (!stepsNode) {
			this.fail(`${path}.steps`, node, 'An object has "steps", or a "file" it is taken from.');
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
		return { name, line: this.lineAt(node.offset), path, color, at, rotate, steps, source };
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
		if (first && !isMaker) {
			return this.fail(`${path}.do`, doNode, `The first step of an object makes its body, so it is one of ${BASEHALF_WORLD_MAKERS.map(name => `"${name}"`).join(', ')}.`);
		}
		const own: Readonly<Record<BaseHalfWorldStep['do'], readonly string[]>> = {
			box: ['from', 'to'],
			cylinder: ['from', 'to', 'radius'],
			cone: ['from', 'to', 'radius'],
			sphere: ['center', 'radius'],
			torus: ['center', 'axis', 'radius', 'tube'],
			extrude: ['plane', 'at', 'profile', 'span'],
			revolve: ['plane', 'at', 'profile', 'axis', 'angle'],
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
		const copies: BaseHalfWorldVec3[] = [];
		if (isMaker) {
			const modeNode = fields.get('mode');
			if (modeNode) {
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
				if (copiesNode.type !== 'array') {
					this.fail(`${path}.copies`, copiesNode, '"copies" is a list of offsets, each a list of 3 numbers.');
				} else {
					(copiesNode.children ?? []).forEach((child, index) => {
						const offset = this.vec3(child, `${path}.copies[${index}]`);
						if (offset) {
							copies.push(offset);
						}
					});
				}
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

	private readProfile(node: Node, path: string): BaseHalfWorldProfile | undefined {
		const fields = this.fields(node, path, ['rect', 'circle', 'slot', 'polygon', 'center', 'round']);
		if (!fields) {
			return undefined;
		}
		const kinds = (['rect', 'circle', 'slot', 'polygon'] as const).filter(kind => fields.has(kind));
		if (kinds.length !== 1) {
			return this.fail(path, node, 'A profile is one outline: "rect", "circle", "slot", or "polygon".');
		}
		const kind = kinds[0];
		const shape = fields.get(kind)!;
		const centerNode = fields.get('center');
		const center = centerNode ? this.vec2(centerNode, `${path}.center`) : [0, 0] as const;
		const roundNode = fields.get('round');
		let round = 0;
		if (roundNode) {
			if (kind === 'circle' || kind === 'slot') {
				return this.fail(`${path}.round`, roundNode, `"round" rounds the corners of a "rect" or a "polygon"; a ${kind} has none.`);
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

function lastOf(path: string): string {
	const dot = path.lastIndexOf('.');
	return (dot < 0 ? path : path.slice(dot + 1)).replace(/\[\d+\]$/, '');
}

function propertyOf(node: Node, name: string): Node | undefined {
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
