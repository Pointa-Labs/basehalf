/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { Node } from '../../../base/common/json.js';
import { IBaseHalfWorldSharedFiles } from './basehalfWorldShared.js';
import { BASEHALF_WORLD_NAME, BaseHalfWorldFileFields, BaseHalfWorldFileReader, lastOf, propertyOf } from './basehalfWorldFileReader.js';
import { BASEHALF_WORLD_CLEARANCE_SERIES, BASEHALF_WORLD_COUNTERSUNK_THREADS, BASEHALF_WORLD_HOLE_KINDS, BASEHALF_WORLD_INSERT_THREADS, baseHalfWorldCounterbore, baseHalfWorldCountersink, baseHalfWorldHeadsOf, baseHalfWorldInsertLength, baseHalfWorldListed, baseHalfWorldNamedHoleRadius, baseHalfWorldThreadsSaid, isBaseHalfWorldInchThread, isBaseHalfWorldThread, readBaseHalfWorldFastener, readBaseHalfWorldLeadThread } from './basehalfWorldFasteners.js';
import { BASEHALF_WORLD_CHANGES, BASEHALF_WORLD_COPIES_MOST, BASEHALF_WORLD_FORMAT_VERSION, BASEHALF_WORLD_MAKERS, BaseHalfWorldEdgeChoice, BaseHalfWorldFastener, BaseHalfWorldMode, BaseHalfWorldReading, BaseHalfWorldStep, BaseHalfWorldVec3, BaseHalfWorldWritten3, IBaseHalfWorld, IBaseHalfWorldBoardPart, IBaseHalfWorldControl, IBaseHalfWorldCopy, IBaseHalfWorldDrive, IBaseHalfWorldDriveThread, IBaseHalfWorldHoleNamed, IBaseHalfWorldObject, IBaseHalfWorldPlane, IBaseHalfWorldPlaneOn, IBaseHalfWorldSense, IBaseHalfWorldSource, IBaseHalfWorldTrail, IBaseHalfWorldTurn, IBaseHalfWorldWrittenPlacement, isBaseHalfWorldBoardFileName, isBaseHalfWorldFileName, IBaseHalfWorldLight, IBaseHalfWorldHeat, IBaseHalfWorldDisplay, IBaseHalfWorldBoardBody, IBaseHalfWorldBodySense, IBaseHalfWorldPair, IBaseHalfWorldPin, IBaseHalfWorldSpring, BaseHalfWorldGear } from './basehalfWorldFormat.js';
import { baseHalfWorldGearProblem } from './basehalfWorldGears.js';
import { BaseHalfWorldExpressionError, evaluateBaseHalfWorldCondition, evaluateBaseHalfWorldExpression } from './basehalfWorldExpressions.js';

/**
 * Reads the text of a world file (docs/specs/worlds.md, "The world file" and
 * "Building", step 1). Every error names its place and its line, and a file
 * with an error gives no world.
 */
export function readBaseHalfWorld(text: string, options?: IBaseHalfWorldReadOptions): BaseHalfWorldReading {
	const reader = new WorldReader(text, options?.set, options?.shared);
	const reading = reader.read();
	// What runs the world is read with the rest of it, and given beside it (docs/specs/world-running.md).
	return reading.world && reader.run ? { world: { ...reading.world, ...reader.run } } : reading;
}

/**
 * What is said of a name that is no field of an object and that a writer is
 * likely to try (docs/specs/world-physics.md, "Materials", D227).
 */
const BASEHALF_WORLD_OBJECT_TOLD: ReadonlyMap<string, string> = new Map([
	['material', '"material" is no field: BaseHalf holds no table of materials. An object gives its own figures: its "mass" in grams, or the "density" of what it is made of in grams a cubic centimetre; the "friction" of its surface, where a measurement of such surfaces is known; and its "elastic", where its three figures are known.']
]);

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
/** What each sense of the bodies reads, by which a part is sensed once for each thing it reads (D210). */
const BODY_QUANTITY: Readonly<Record<'accelerometer' | 'gyroscope' | 'distance' | 'force', string>> = { accelerometer: 'acceleration', gyroscope: 'rotation', distance: 'distance', force: 'force' };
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

	/** What runs the world, where the file has drives, senses, controls, trails, lights, or heats (docs/specs/world-running.md). */
	run: Pick<IBaseHalfWorld, 'drives' | 'senses' | 'controls' | 'trails' | 'lights' | 'heats' | 'displays' | 'expressions'> | undefined;

	constructor(text: string, private readonly setFromOutside?: ReadonlyMap<string, number>, shared?: IBaseHalfWorldSharedFiles) {
		super(text, 'A world file', setFromOutside, shared);
	}

	read(): BaseHalfWorldReading {
		const root = this.parse();
		if (!root) {
			return { errors: this.errors };
		}
		const top = this.fields(root, '', ['world', 'shared', 'parameters', 'objects', 'drives', 'senses', 'controls', 'trails', 'lights', 'heats', 'displays', 'gravity', 'pairs', 'pins', 'springs']);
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
		this.readRun(top, parameters, objects);
		const pairs = this.readPairs(top.get('pairs'), objects);
		const pins = this.readPins(top.get('pins'), objects);
		const springs = this.readSprings(top.get('springs'), objects);
		// The pull of gravity in a run, in millimetres per second squared (docs/specs/world-physics.md, "Units and the step").
		const gravityNode = top.get('gravity');
		const gravity = gravityNode ? this.vec3(gravityNode, 'gravity') : undefined;
		if (this.errors.length > 0) {
			return { errors: this.errors };
		}
		return {
			world: {
				parameters: this.parameters, ...this.sharedParameters.size > 0 ? { sharedParameters: this.sharedParameters } : {}, ...this.ranges.size > 0 ? { ranges: this.ranges } : {}, objects,
				...gravity ? { gravity } : {}, ...this.frictions.size > 0 ? { frictions: this.frictions } : {}, ...pairs.length > 0 ? { pairs } : {},
				...pins.length > 0 ? { pins } : {}, ...springs.length > 0 ? { springs } : {}
			}
		};
	}

	/**
	 * A coefficient of friction, or two (docs/specs/world-physics.md,
	 * "Surfaces", D197): one number, for a surface that sticks and slides
	 * alike, or `{ "static": 0.61, "dynamic": 0.47 }`, the first at rest and
	 * the second while it slides, not above the first.
	 */
	private readFriction(node: Node, path: string, one: string): { readonly friction: number; readonly sliding?: number } | undefined {
		if (node.type === 'object') {
			const fields = this.fields(node, path, ['static', 'dynamic']);
			if (!fields) {
				return undefined;
			}
			const staticNode = this.required(fields, 'static', path, node);
			const dynamicNode = this.required(fields, 'dynamic', path, node);
			const atRest = staticNode ? this.number(staticNode, `${path}.static`) : undefined;
			const sliding = dynamicNode ? this.number(dynamicNode, `${path}.dynamic`) : undefined;
			if (staticNode && atRest !== undefined && !(atRest >= 0)) {
				return this.fail(`${path}.static`, staticNode, '"static" is the coefficient of friction at rest, by which a surface sticks: 0 or more.');
			}
			if (dynamicNode && sliding !== undefined && !(sliding >= 0 && (atRest === undefined || sliding <= atRest))) {
				return this.fail(`${path}.dynamic`, dynamicNode, `"dynamic" is the coefficient of friction while the surface slides: 0 or more, and not above "static"${atRest !== undefined ? ` (${atRest})` : ''}, since a surface slides with no more friction than holds it.`);
			}
			return atRest !== undefined && sliding !== undefined ? { friction: atRest, sliding } : undefined;
		}
		const friction = this.number(node, path);
		if (friction !== undefined && !(friction >= 0)) {
			return this.fail(path, node, one);
		}
		return friction !== undefined ? { friction } : undefined;
	}

	/** Two objects of the file, by name, each once, as a pin's or a spring's `objects`. */
	private twoObjects(node: Node, path: string, named: readonly string[], example: string, what: string): [string, string] | undefined {
		const texts = (node.type === 'array' ? node.children ?? [] : []).map(item => item.type === 'string' ? item.value as string : '');
		if (texts.length !== 2 || texts.some(text => !named.includes(text)) || texts[0] === texts[1]) {
			return this.fail(path, node, `"objects" names the two objects of the world ${what}, as ${example}${named.length > 0 ? `; the objects are ${named.map(each => `"${each}"`).join(', ')}` : ''}.`);
		}
		return [texts[0], texts[1]];
	}

	/**
	 * The pins of the world (docs/specs/world-physics.md, "Pins", D197): each
	 * joins two objects about a line, a point of it and its direction in the
	 * world where the objects stand at the start.
	 */
	private readPins(node: Node | undefined, objects: readonly IBaseHalfWorldObject[]): IBaseHalfWorldPin[] {
		const example = '{ "objects": ["coupler", "rocker"], "at": [120, 0, 40], "axis": "y" }';
		if (!node) {
			return [];
		}
		if (node.type !== 'array') {
			this.fail('pins', node, `"pins" is a list, such as [${example}].`);
			return [];
		}
		const named = objects.map(object => object.name);
		const pins: IBaseHalfWorldPin[] = [];
		(node.children ?? []).forEach((child, index) => {
			const path = `pins[${index}]`;
			const fields = child.type === 'object' ? this.fields(child, path, ['objects', 'at', 'axis']) : this.fail(path, child, `A pin is an object in braces: ${example}.`);
			if (!fields) {
				return;
			}
			const objectsNode = this.required(fields, 'objects', path, child);
			const atNode = this.required(fields, 'at', path, child);
			const axisNode = this.required(fields, 'axis', path, child);
			const names = objectsNode ? this.twoObjects(objectsNode, `${path}.objects`, named, '["coupler", "rocker"]', 'that the pin joins') : undefined;
			const at = atNode ? this.vec3(atNode, `${path}.at`) : undefined;
			const axis = axisNode ? this.direction(axisNode, `${path}.axis`) : undefined;
			if (names && at && axis) {
				pins.push({ objects: names, at, axis, path });
			}
		});
		return pins;
	}

	/**
	 * The springs of the world (docs/specs/world-physics.md, "Springs", D197):
	 * each joins two objects from a point of the first to a point of the
	 * second, in the world where the objects stand at the start, with its
	 * rate, its free length, and its own damping.
	 */
	private readSprings(node: Node | undefined, objects: readonly IBaseHalfWorldObject[]): IBaseHalfWorldSpring[] {
		const example = '{ "objects": ["frame", "carriage"], "from": [0, 0, 0], "to": [0, 0, 40], "rate": 0.5, "length": 30 }';
		if (!node) {
			return [];
		}
		if (node.type !== 'array') {
			this.fail('springs', node, `"springs" is a list, such as [${example}].`);
			return [];
		}
		const named = objects.map(object => object.name);
		const springs: IBaseHalfWorldSpring[] = [];
		(node.children ?? []).forEach((child, index) => {
			const path = `springs[${index}]`;
			const fields = child.type === 'object' ? this.fields(child, path, ['objects', 'from', 'to', 'rate', 'length', 'damping']) : this.fail(path, child, `A spring is an object in braces: ${example}.`);
			if (!fields) {
				return;
			}
			const objectsNode = this.required(fields, 'objects', path, child);
			const fromNode = this.required(fields, 'from', path, child);
			const toNode = this.required(fields, 'to', path, child);
			const names = objectsNode ? this.twoObjects(objectsNode, `${path}.objects`, named, '["frame", "carriage"]', 'that the spring joins, the one its "from" is on first') : undefined;
			const from = fromNode ? this.vec3(fromNode, `${path}.from`) : undefined;
			const to = toNode ? this.vec3(toNode, `${path}.to`) : undefined;
			const rate = this.positive(fields, 'rate', path, child);
			const lengthNode = this.required(fields, 'length', path, child);
			let free: number | undefined;
			if (lengthNode) {
				free = this.number(lengthNode, `${path}.length`);
				if (free !== undefined && !(free >= 0)) {
					free = this.fail(`${path}.length`, lengthNode, '"length" is the spring\'s free length, in millimetres, 0 or more: how long it is with no force on it.');
				}
			}
			let damping: number | undefined = 0;
			const dampingNode = fields.get('damping');
			if (dampingNode) {
				damping = this.number(dampingNode, `${path}.damping`);
				if (damping !== undefined && !(damping >= 0)) {
					damping = this.fail(`${path}.damping`, dampingNode, '"damping" is the spring\'s own damping, in newton-seconds a millimetre, 0 or more: 0 unless given.');
				}
			}
			if (names && from && to && rate !== undefined && free !== undefined && damping !== undefined) {
				springs.push({ objects: names, from, to, rate, length: free, damping, path });
			}
		});
		return springs;
	}

	/**
	 * The pairs of objects whose surfaces touch with a friction of their own
	 * (docs/specs/world-physics.md, "Surfaces", D195): two objects of the file
	 * and the coefficient of friction where they touch, in place of the mean
	 * of their two surfaces' own.
	 */
	private readPairs(node: Node | undefined, objects: readonly IBaseHalfWorldObject[]): IBaseHalfWorldPair[] {
		const example = '{ "objects": ["box", "plate"], "friction": 0 }';
		if (!node) {
			return [];
		}
		if (node.type !== 'array') {
			this.fail('pairs', node, `"pairs" is a list, such as [${example}].`);
			return [];
		}
		const named = objects.map(object => object.name);
		const given = new Set<string>();
		const pairs: IBaseHalfWorldPair[] = [];
		(node.children ?? []).forEach((child, index) => {
			const path = `pairs[${index}]`;
			const fields = child.type === 'object' ? this.fields(child, path, ['objects', 'friction']) : this.fail(path, child, `A pair is an object in braces: ${example}.`);
			if (!fields) {
				return;
			}
			const objectsNode = this.required(fields, 'objects', path, child);
			const frictionNode = this.required(fields, 'friction', path, child);
			let names: [string, string] | undefined;
			if (objectsNode) {
				const texts = (objectsNode.type === 'array' ? objectsNode.children ?? [] : []).map(item => item.type === 'string' ? item.value as string : '');
				if (texts.length !== 2 || texts.some(text => !named.includes(text)) || texts[0] === texts[1]) {
					this.fail(`${path}.objects`, objectsNode, `"objects" names the two objects of the world whose surfaces touch with this friction, as ["box", "plate"]${named.length > 0 ? `; the objects are ${named.map(each => `"${each}"`).join(', ')}` : ''}.`);
				} else if (given.has([...texts].sort().join('\n'))) {
					this.fail(`${path}.objects`, objectsNode, `"${texts[0]}" and "${texts[1]}" have a friction of their own before this pair: a pair is given once.`);
				} else {
					names = [texts[0], texts[1]];
					given.add([...texts].sort().join('\n'));
				}
			}
			const friction = frictionNode ? this.readFriction(frictionNode, `${path}.friction`, '"friction" is the coefficient of friction where the two touch, 0 or more, in place of the mean of their two surfaces\' own; or { "static": 0.61, "dynamic": 0.47 }, the first at rest and the second while they slide.') : undefined;
			if (names && friction !== undefined) {
				pairs.push({ objects: names, friction: friction.friction, ...friction.sliding !== undefined ? { sliding: friction.sliding } : {} });
			}
		});
		return pairs;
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
		const fields = this.fields(node, path, ['name', 'color', 'density', 'at', 'rotate', 'turn', 'steps', 'file', 'object', 'board', 'fastener', 'gear', 'rack', 'moves', 'mass', 'friction', 'bounce', 'collides', 'on', 'surface', 'elastic', 'part'], BASEHALF_WORLD_OBJECT_TOLD);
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
		let fastener: BaseHalfWorldFastener | undefined;
		let gear: BaseHalfWorldGear | undefined;
		const stepsNode = fields.get('steps');
		const fileNode = fields.get('file');
		const objectNode = fields.get('object');
		const boardNode = fields.get('board');
		const fastenerNode = fields.get('fastener');
		// A path of another file is taken from the folder of this one.
		const isPathFromHere = (value: string) => !(value.startsWith('/') || value.includes('\\') || /^[A-Za-z]:/.test(value));
		const lastOfPath = (value: string) => value.slice(value.lastIndexOf('/') + 1);
		const what = (['steps', 'file', 'board', 'fastener', 'gear', 'rack'] as const).filter(field => fields.has(field));
		const gearNode = fields.get('gear') ?? fields.get('rack');
		if (what.length > 1) {
			this.fail(`${path}.${what[1]}`, fields.get(what[1])!, 'An object has "steps" of its own, or is taken from a "file", or is a "board", a "fastener", a "gear", or a "rack": one of the six.');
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
		} else if (fastenerNode) {
			// A fastener by its standard (docs/specs/worlds.md, "Fasteners").
			const read = fastenerNode.type === 'string' ? readBaseHalfWorldFastener(fastenerNode.value) : undefined;
			if (!read?.fastener) {
				this.fail(`${path}.fastener`, fastenerNode, read?.problem ?? '"fastener" is the name of a fastener in quotes, such as "M3x10 ISO 4762".');
			} else {
				fastener = read.fastener;
			}
		} else if (gearNode) {
			// A gear or a rack by its standard (docs/specs/worlds.md, "Gears", D198).
			gear = this.readGear(gearNode, fields.has('gear') ? 'spur' : 'rack', `${path}.${fields.has('gear') ? 'gear' : 'rack'}`);
		} else if (!stepsNode) {
			this.fail(`${path}.steps`, node, 'An object has "steps", or a "file" it is taken from, or a "board", a "fastener", a "gear", or a "rack" it is.');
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
		const physics = this.readObjectPhysics(fields, path, node);
		if (this.errors.length > before) {
			return undefined;
		}
		// Where it stands as written, for an object whose placement a run works out again at the joints' values (D193).
		const written = this.writtenPlacement(node);
		const moves = [...written.at, ...written.rotate, ...written.turns.flatMap(turn => [...turn.at, ...turn.axis, turn.angle])].some(each => typeof each === 'string');
		return { name, line: this.lineAt(node.offset), path, color, ...density !== undefined ? { density } : {}, at, rotate, turns, steps, source, board, ...fastener ? { fastener } : {}, ...gear ? { gear } : {}, ...moves ? { placement: written } : {}, ...physics };
	}

	/** A spur gear's figures, `{ "module": 1, "teeth": 20, "width": 10, "bore": 5 }`, or a rack's, its `height` in place of a bore (D198). */
	private readGear(node: Node, kind: 'spur' | 'rack', path: string): BaseHalfWorldGear | undefined {
		const fields = this.fields(node, path, kind === 'spur' ? ['module', 'teeth', 'width', 'bore'] : ['module', 'teeth', 'width', 'height']);
		if (!fields) {
			return undefined;
		}
		const module = this.positive(fields, 'module', path, node);
		const teeth = this.positive(fields, 'teeth', path, node);
		const width = this.positive(fields, 'width', path, node);
		let gear: BaseHalfWorldGear | undefined;
		if (kind === 'spur') {
			const boreNode = fields.get('bore');
			const bore = boreNode ? this.number(boreNode, `${path}.bore`) : 0;
			if (bore !== undefined && !(bore >= 0)) {
				return this.fail(`${path}.bore`, boreNode!, `"bore" is 0 or more; it is ${bore}.`);
			}
			gear = module !== undefined && teeth !== undefined && width !== undefined && bore !== undefined ? { kind, module, teeth, width, bore } : undefined;
		} else {
			const height = this.positive(fields, 'height', path, node);
			gear = module !== undefined && teeth !== undefined && width !== undefined && height !== undefined ? { kind, module, teeth, width, height } : undefined;
		}
		const problem = gear && baseHalfWorldGearProblem(gear);
		return problem ? this.fail(path, node, problem) : gear;
	}

	/**
	 * What an object is in a run beside its shape (docs/specs/world-physics.md,
	 * "Bodies"): how it moves, what it weighs, its surface, whether it
	 * touches, what it hangs from, and a belt's surface. What names another
	 * object is held to the file's objects once they are all read.
	 */
	private readObjectPhysics(fields: Fields, path: string, owner: Node): Pick<IBaseHalfWorldObject, 'moves' | 'mass' | 'friction' | 'sliding' | 'bounce' | 'collides' | 'on' | 'surface' | 'elastic' | 'part'> {
		const read: { -readonly [K in 'moves' | 'mass' | 'friction' | 'sliding' | 'bounce' | 'collides' | 'on' | 'surface' | 'elastic' | 'part']?: IBaseHalfWorldObject[K] } = {};
		// The part of a board whose body it is, off the board, which it weighs (D196); that it names a board's part is held once all objects are read.
		const partNode = fields.get('part');
		if (partNode) {
			const text = partNode.type === 'string' ? partNode.value as string : '';
			const dot = text.indexOf('.');
			if (dot <= 0 || !BASEHALF_WORLD_NAME.test(text.slice(0, dot)) || !/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(text.slice(dot + 1))) {
				this.fail(`${path}.part`, partNode, '"part" names the part of a board of the world whose body this object is, as the motor whose case it is: the board\'s object, a dot, and the part, as "pcb.M1".');
			} else {
				read.part = { object: text.slice(0, dot), part: text.slice(dot + 1) };
			}
		}
		const movesNode = fields.get('moves');
		if (movesNode && (movesNode.type !== 'string' || (movesNode.value !== 'free' && movesNode.value !== 'placed'))) {
			this.fail(`${path}.moves`, movesNode, '"moves" is "free", for a part that lies loose and falls, slides, and is carried, or "placed", for one that is moved where its placement puts it and that nothing pushes back; an object without it stands fixed, or is moved by the joints its placement names.');
		} else if (movesNode) {
			read.moves = movesNode.value as 'free' | 'placed';
		}
		if (fields.has('mass')) {
			read.mass = this.positive(fields, 'mass', path, owner);
		}
		const frictionNode = fields.get('friction');
		if (frictionNode) {
			const friction = this.readFriction(frictionNode, `${path}.friction`, '"friction" is the coefficient of friction of the object\'s surface, 0 or more: 0.5 unless given; or { "static": 0.61, "dynamic": 0.47 }, the first at rest and the second while it slides.');
			if (friction !== undefined) {
				read.friction = friction.friction;
				if (friction.sliding !== undefined) {
					read.sliding = friction.sliding;
				}
			}
		}
		// How it gives under a load, by which round bodies resist rolling (D225): three figures, all of them.
		const elasticNode = fields.get('elastic');
		if (elasticNode) {
			const example = '{ "modulus": 200, "poisson": 0.303, "loss": 0.003 }';
			const elasticFields = elasticNode.type === 'object' ? this.fields(elasticNode, `${path}.elastic`, ['modulus', 'poisson', 'loss']) : this.fail(`${path}.elastic`, elasticNode, `"elastic" is how the object's material gives under a load, by which a ball or a cylinder of it resists rolling: ${example}, its Young's modulus in gigapascals, its Poisson's ratio, and its loss tangent.`);
			if (elasticFields) {
				const modulusNode = this.required(elasticFields, 'modulus', `${path}.elastic`, elasticNode);
				const poissonNode = this.required(elasticFields, 'poisson', `${path}.elastic`, elasticNode);
				const lossNode = this.required(elasticFields, 'loss', `${path}.elastic`, elasticNode);
				const modulus = modulusNode ? this.number(modulusNode, `${path}.elastic.modulus`) : undefined;
				const poisson = poissonNode ? this.number(poissonNode, `${path}.elastic.poisson`) : undefined;
				const loss = lossNode ? this.number(lossNode, `${path}.elastic.loss`) : undefined;
				let held = modulus !== undefined && poisson !== undefined && loss !== undefined;
				if (modulusNode && modulus !== undefined && !(modulus > 0)) {
					this.fail(`${path}.elastic.modulus`, modulusNode, '"modulus" is the material\'s Young\'s modulus, in gigapascals: above 0, as 200 for steel or 70 for glass.');
					held = false;
				}
				if (poissonNode && poisson !== undefined && !(poisson > -1 && poisson <= 0.5)) {
					this.fail(`${path}.elastic.poisson`, poissonNode, '"poisson" is the material\'s Poisson\'s ratio, how much it widens across a push for what it shortens along it: above -1 and at most 0.5, as 0.303 for steel.');
					held = false;
				}
				if (lossNode && loss !== undefined && !(loss >= 0 && loss <= 1)) {
					this.fail(`${path}.elastic.loss`, lossNode, '"loss" is the material\'s loss tangent, the share of a cycle\'s elastic energy that turns to heat over 2 pi: from 0 to 1, as 0.003 for steel; the law of rolling resistance holds for a loss small against 1.');
					held = false;
				}
				if (held) {
					read.elastic = { modulus: modulus!, poisson: poisson!, loss: loss! };
				}
			}
		}
		const bounceNode = fields.get('bounce');
		if (bounceNode) {
			const bounce = this.number(bounceNode, `${path}.bounce`);
			if (bounce !== undefined && !(bounce >= 0 && bounce <= 1)) {
				this.fail(`${path}.bounce`, bounceNode, '"bounce" is the share of its speed a body keeps along the line of an impact, from 0 to 1: 0 unless given.');
			} else if (bounce !== undefined) {
				read.bounce = bounce;
			}
		}
		const collidesNode = fields.get('collides');
		if (collidesNode && (collidesNode.type !== 'boolean')) {
			this.fail(`${path}.collides`, collidesNode, '"collides" is false for an object that touches nothing in a run and has no mass there, as a mark or a point a trail follows.');
		} else if (collidesNode?.value === false) {
			read.collides = false;
		}
		const onNode = fields.get('on');
		if (onNode && (onNode.type !== 'string' || !BASEHALF_WORLD_NAME.test(onNode.value))) {
			this.fail(`${path}.on`, onNode, '"on" names the object this one hangs from by its joints, as a wheel on a free chassis.');
		} else if (onNode) {
			read.on = onNode.value as string;
		}
		const surfaceNode = fields.get('surface');
		if (surfaceNode) {
			const example = '{ "joint": "belt", "along": [1, 0, 0] }';
			const surfaceFields = surfaceNode.type === 'object' ? this.fields(surfaceNode, `${path}.surface`, ['joint', 'along']) : this.fail(`${path}.surface`, surfaceNode, `"surface" is a belt's surface that moves as a joint does: ${example}.`);
			if (surfaceFields) {
				const own = new Set([...this.parameters.keys()].filter(name => !this.sharedParameters.has(name)));
				const jointNode = this.required(surfaceFields, 'joint', `${path}.surface`, surfaceNode);
				const alongNode = this.required(surfaceFields, 'along', `${path}.surface`, surfaceNode);
				const along = alongNode ? this.direction(alongNode, `${path}.surface.along`) : undefined;
				if (jointNode && (jointNode.type !== 'string' || !own.has(jointNode.value))) {
					this.fail(`${path}.surface.joint`, jointNode, `"joint" names the parameter of this file that is the travel of the belt's surface, in millimetres, which a drive moves${own.size > 0 ? `: ${[...own].map(name => `"${name}"`).join(', ')}` : ', and the file has none'}.`);
				} else if (jointNode && along) {
					read.surface = { joint: jointNode.value as string, along };
				}
			}
		}
		return read;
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
			hole: ['from', 'to', 'radius', ...BASEHALF_WORLD_HOLE_KINDS, 'series', 'through', 'sink', 'counterbore'],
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
				const size = this.holeSize(fields, path, node);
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
				if (!from || !to || !size) {
					break;
				}
				const radius = size.radius;
				let named = size.named;
				const deep = length([to[0] - from[0], to[1] - from[1], to[2] - from[2]]);
				const shown = (value: number) => Number(value.toFixed(4));
				// The hole of an insert holds the whole insert.
				if (named?.length !== undefined && named.length > deep + 1e-9) {
					this.fail(`${path}.to`, fields.get('to')!, `The hole of an ${named.thread} insert ${named.length} long is at least ${named.length} deep, and this one is ${shown(deep)}: make it deeper, or name the insert by its length, as "${named.thread}x${shown(deep)}".`);
					break;
				}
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
				// A mouth for a head by its standard is that of a clearance hole: the head sits on the part the screw passes through. A metric
				// thread's heads are named by their ISO standards, and an inch thread's by their names (D214).
				const forHead = (mouthNode: Node, mouth: 'sink' | 'counterbore'): IBaseHalfWorldHoleNamed | undefined => {
					const sizes = mouth === 'sink' ? '{ "radius": 4.5, "angle": 90 }' : '{ "radius": 4, "depth": 3 }';
					const heads = named ? baseHalfWorldHeadsOf(named.thread) : undefined;
					const standards: readonly string[] = mouth === 'sink' ? ['ISO 10642', 'flat head'] : ['ISO 4762', 'socket head'];
					if (!standards.includes(String(mouthNode.value))) {
						return this.fail(`${path}.${mouth}`, mouthNode, `"${mouth}" is its sizes, ${sizes}, or the head it is for by its standard, ${heads ? `"${heads[mouth]}"` : `"${standards[0]}", or "${standards[1]}" for an inch thread`}.`);
					}
					if (named?.kind !== 'clearance') {
						return this.fail(`${path}.${mouth}`, mouthNode, `"${mouth}": "${mouthNode.value}" goes with "clearance", the hole a screw passes through, since the head sits on that part. A ${mouth} of another hole is given its sizes, ${sizes}.`);
					}
					if (mouthNode.value !== heads![mouth]) {
						return this.fail(`${path}.${mouth}`, mouthNode, `"${mouthNode.value}" is the head of ${isBaseHalfWorldInchThread(named.thread) ? 'a metric screw' : 'an inch screw'}, and ${named.thread} is ${isBaseHalfWorldInchThread(named.thread) ? 'an inch thread' : 'a metric thread'}: its ${mouth} is "${heads![mouth]}".`);
					}
					return { ...named, head: heads![mouth] };
				};
				if (sinkNode) {
					let angleNode: Node | undefined;
					if (sinkNode.type === 'string') {
						const head = forHead(sinkNode, 'sink');
						const countersink = head && baseHalfWorldCountersink(head.thread);
						if (head && !countersink) {
							const inch = isBaseHalfWorldInchThread(head.thread);
							const threads = baseHalfWorldListed(BASEHALF_WORLD_COUNTERSUNK_THREADS.filter(thread => isBaseHalfWorldInchThread(thread) === inch), true);
							this.fail(`${path}.sink`, sinkNode, `${inch ? `The flat heads of ASME B18.3 in BaseHalf's table are of ${threads}` : `ISO 10642 has countersunk screws of ${threads}`}, and none of ${head.thread}: give the sink its sizes from the drawing of the screw's head, { "radius": 2.5, "angle": ${inch ? 82 : 90} }.`);
						}
						if (!head || !countersink) {
							break;
						}
						named = head;
						sink = countersink;
					} else {
						const sinkFields = this.fields(sinkNode, `${path}.sink`, ['radius', 'angle']);
						if (!sinkFields) {
							break;
						}
						const wide = wider(sinkNode, `${path}.sink`, sinkFields);
						angleNode = sinkFields.get('angle');
						const angle = angleNode ? this.number(angleNode, `${path}.sink.angle`) : 90;
						if (wide === undefined || angle === undefined) {
							break;
						}
						sink = { radius: wide, angle };
					}
					if (!(sink.angle >= 30 && sink.angle <= 150)) {
						this.fail(`${path}.sink.angle`, angleNode!, `"angle" is the angle between the two sides of the cone, from 30 to 150 degrees; it is ${sink.angle}.`);
						break;
					}
					const depth = (sink.radius - radius) / Math.tan(sink.angle * Math.PI / 360);
					if (!(depth < deep)) {
						this.fail(`${path}.sink`, sinkNode, `The cone of this sink is ${shown(depth)} deep, and the hole ${shown(deep)}: the sink ends before the hole does.`);
						break;
					}
				}
				if (boreNode && boreNode.type === 'string') {
					const head = forHead(boreNode, 'counterbore');
					if (!head) {
						break;
					}
					named = head;
					counterbore = baseHalfWorldCounterbore(head.thread);
					if (!(counterbore.depth < deep)) {
						this.fail(`${path}.counterbore`, boreNode, `The counterbore for the head of ${isBaseHalfWorldInchThread(head.thread) ? `a ${head.thread} socket head cap screw of ASME B18.3` : `an ${head.thread} screw of ISO 4762`} is ${shown(counterbore.depth)} deep, and the hole ${shown(deep)}: the hole goes on below its counterbore.`);
						break;
					}
				} else if (boreNode) {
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
						this.fail(`${path}.counterbore.depth`, boreFields.get('depth')!, `"depth" is how deep the wide part is, less than the hole's own depth, ${shown(deep)}; it is ${depth}.`);
						break;
					}
					counterbore = { radius: wide, depth };
				}
				step = { ...base, do: 'hole', mode, copies, from, to, radius, through: throughNode?.value === true, sink, counterbore, ...named ? { named } : {} };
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
	 * The size of a hole: its radius, or what goes in it by a thread, whose
	 * size is then the table's (docs/specs/worlds.md, "Holes by what goes in
	 * them").
	 */
	private holeSize(fields: Fields, path: string, owner: Node): { readonly radius: number; readonly named?: IBaseHalfWorldHoleNamed } | undefined {
		const given = (['radius', ...BASEHALF_WORLD_HOLE_KINDS] as const).filter(field => fields.has(field));
		if (given.length !== 1) {
			return this.fail(given.length > 1 ? `${path}.${given[1]}` : `${path}.radius`, given.length > 1 ? fields.get(given[1])! : owner,
				'A hole has one size: its "radius", or what goes in it, one of "clearance", "tap", "pilot", and "insert", with a thread such as "M3".');
		}
		const kind = given[0];
		const seriesNode = fields.get('series');
		if (seriesNode && kind !== 'clearance') {
			return this.fail(`${path}.series`, seriesNode, '"series" goes with "clearance": it is the series of ISO 273 that the hole is of.');
		}
		if (kind === 'radius') {
			const radius = this.positive(fields, 'radius', path, owner);
			return radius === undefined ? undefined : { radius };
		}
		const node = fields.get(kind)!;
		// A metric thread, with an insert's length after it, or an inch thread of ASME B1.1 (D214).
		const written = node.type === 'string' ? /^(M\d+(?:\.\d+)?)(?:x(\d+(?:\.\d+)?))?$|^(#\d+-\d+|\d+\/\d+-\d+)$/.exec(node.value) : null;
		const thread = written?.[1] ?? written?.[3] ?? '';
		if (!written || !isBaseHalfWorldThread(thread) || (written[2] !== undefined && kind !== 'insert')) {
			return this.fail(`${path}.${kind}`, node, `"${kind}" is a thread, one of ${baseHalfWorldThreadsSaid()}${kind === 'insert' ? ', or a metric thread and the length of the insert, as "M3x4"' : ''}; it is ${JSON.stringify(node.value)}.`);
		}
		if (kind === 'clearance') {
			const series = seriesNode?.value ?? 'medium';
			if (!BASEHALF_WORLD_CLEARANCE_SERIES.includes(series)) {
				return this.fail(`${path}.series`, seriesNode!, '"series" is "fine", "medium", or "coarse", the series of ISO 273, or for an inch thread the close, normal, and loose fits of ASME B18.2.8, and "medium" where it is left out.');
			}
			const named: IBaseHalfWorldHoleNamed = { kind, thread, series };
			return { radius: baseHalfWorldNamedHoleRadius(named), named };
		}
		if (kind === 'insert') {
			const usual = baseHalfWorldInsertLength(thread);
			if (usual === undefined) {
				return this.fail(`${path}.insert`, node, `No heat-set insert of ${isBaseHalfWorldInchThread(thread) ? `an inch thread, ${thread},` : thread} is in BaseHalf's table, which has inserts of ${baseHalfWorldListed(BASEHALF_WORLD_INSERT_THREADS, true)}: give the hole the "radius" of the insert's own drawing.`);
			}
			const length = written[2] === undefined ? usual : Number(written[2]);
			if (!(length > 0)) {
				return this.fail(`${path}.insert`, node, `The length of an insert, after its thread, is larger than 0; it is ${length}.`);
			}
			const named: IBaseHalfWorldHoleNamed = { kind, thread, length };
			return { radius: baseHalfWorldNamedHoleRadius(named), named };
		}
		const named: IBaseHalfWorldHoleNamed = { kind, thread };
		return { radius: baseHalfWorldNamedHoleRadius(named), named };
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

	// --- what runs the world

	/**
	 * The drives, the senses, the controls, the trails, the lights, and the
	 * heats of the file (docs/specs/world-running.md): what names a part or a
	 * body of a board is held to the world's own objects that are boards, and
	 * what names a joint to the file's own parameters. Which parts and bodies
	 * a board has is not known here: the run says so of a part that is not
	 * what its entry asks, and of a body its board does not have.
	 */
	private readRun(top: Fields, parametersNode: Node | undefined, objects: readonly IBaseHalfWorldObject[]): void {
		const boards = new Set(objects.filter(object => object.board !== undefined).map(object => object.name));
		const own = new Set([...this.parameters.keys()].filter(name => !this.sharedParameters.has(name)));
		const named = new Set(objects.map(object => object.name));
		// What an object hangs from is another object of the file (D193).
		const objectNodes = top.get('objects')?.children ?? [];
		for (const object of objects) {
			// The part an object is the body of is a part of a board the world holds (D196).
			if (object.part !== undefined && !boards.has(object.part.object)) {
				const node = objectNodes.find(child => child.type === 'object' && propertyOf(child, 'name')?.value === object.name);
				const partNode = node ? propertyOf(node, 'part') : undefined;
				this.fail(`${object.path}.part`, partNode ?? node ?? top.get('objects')!, boards.size > 0
					? `"${object.part.object}" is no object of the world that is a board; ${boards.size === 1 ? 'the one that is is' : 'those that are are'} ${[...boards].map(name => `"${name}"`).join(', ')}.`
					: `"${object.part.object}" is no object of the world that is a board, and the world has none: an object that is a board is written with "board".`);
			}
			if (object.on !== undefined && (object.on === object.name || !named.has(object.on))) {
				const node = objectNodes.find(child => child.type === 'object' && propertyOf(child, 'name')?.value === object.name);
				const onNode = node ? propertyOf(node, 'on') : undefined;
				this.fail(`${object.path}.on`, onNode ?? node ?? top.get('objects')!, object.on === object.name
					? `"on" names the object this one hangs from, and not itself.`
					: `"on" names the object this one hangs from by its joints${named.size > 0 ? `; the objects are ${[...named].map(each => `"${each}"`).join(', ')}` : ''}.`);
			}
		}
		const list = (name: 'drives' | 'senses' | 'controls' | 'trails' | 'lights' | 'heats' | 'displays', example: string): readonly Node[] => {
			const node = top.get(name);
			if (node && node.type !== 'array') {
				this.fail(name, node, `"${name}" is a list, such as [${example}].`);
				return [];
			}
			return node?.children ?? [];
		};
		/** What names a part or a body of a board of the world: the board's object, a dot, and the name in the board file. */
		const ofBoard = (node: Node | undefined, path: string, owner: Node, field: 'part' | 'body'): { readonly object: string; readonly name: string } | undefined => {
			const what = field === 'part' ? 'a part of a board of the world, written as the board\'s object, a dot, and the part, as "pcb.M1"' : 'a body of a board of the world, written as the board\'s object, a dot, and the body, as "pcb.hotend"';
			if (!node) {
				return this.fail(`${path}.${field}`, owner, `"${field}" is missing: ${what}.`);
			}
			const text = node.type === 'string' ? node.value as string : '';
			const dot = text.indexOf('.');
			const object = text.slice(0, dot), name = text.slice(dot + 1);
			if (dot <= 0 || !BASEHALF_WORLD_NAME.test(object) || !/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(name)) {
				return this.fail(`${path}.${field}`, node, `"${field}" is ${what}.`);
			}
			if (!boards.has(object)) {
				return this.fail(`${path}.${field}`, node, boards.size > 0
					? `"${object}" is no object of the world that is a board; ${boards.size === 1 ? 'the one that is is' : 'those that are are'} ${[...boards].map(name => `"${name}"`).join(', ')}.`
					: `"${object}" is no object of the world that is a board, and the world has none: an object that is a board is written with "board".`);
			}
			return { object, name };
		};
		const partOf = (node: Node | undefined, path: string, owner: Node): IBaseHalfWorldBoardPart | undefined => {
			const named = ofBoard(node, path, owner, 'part');
			return named && { object: named.object, part: named.name };
		};
		const evaluate = (text: string) => evaluateBaseHalfWorldExpression(text, name => this.parameters.get(name));

		const drives: IBaseHalfWorldDrive[] = [];
		const driven = new Set<string>();
		list('drives', '{ "part": "pcb.M1", "joint": "belt", "per": 40 }').forEach((node, index) => {
			const path = `drives[${index}]`;
			// A drive slips where friction lets it now (D193): a box on a belt whose surface moves, not a field.
			const slips = node.type === 'object' ? propertyOf(node, 'slips') : undefined;
			if (slips) {
				this.fail(`${path}.slips`, slips, '"slips" is no field of a drive: a part slips where friction cannot hold it, as a box on a belt whose "surface" moves while an end stop holds the box, and a joint stops at its ends by their force.');
				return;
			}
			const fields = node.type === 'object' ? this.fields(node, path, ['part', 'joint', 'per', 'thread']) : this.fail(path, node, 'A drive is an object in braces: { "part": "pcb.M1", "joint": "belt", "per": 40 }.');
			if (!fields) {
				return;
			}
			const part = partOf(fields.get('part'), path, node);
			const jointNode = this.required(fields, 'joint', path, node);
			let joint: string | undefined;
			if (jointNode && (jointNode.type !== 'string' || !own.has(jointNode.value))) {
				this.fail(`${path}.joint`, jointNode, `"joint" names a parameter of this file that the drive moves${own.size > 0 ? `: ${[...own].map(name => `"${name}"`).join(', ')}` : ', and the file has none'}.`);
			} else if (jointNode && driven.has(jointNode.value)) {
				this.fail(`${path}.joint`, jointNode, `"${jointNode.value}" is driven by a drive before this one: a joint is moved by one drive at most.`);
			} else if (jointNode) {
				joint = jointNode.value as string;
				driven.add(joint);
			}
			const perNode = this.required(fields, 'per', path, node);
			let per = perNode ? this.number(perNode, `${path}.per`) : undefined;
			if (perNode && per === 0) {
				per = this.fail(`${path}.per`, perNode, '"per" is how far the joint moves for each turn of the actuator, in the joint\'s own unit, and not 0: the lead of a screw, or the teeth of a pulley times their pitch.');
			}
			// The thread of a lead screw (D252): its size by its standard, and the objects of its screw and its nut.
			let thread: IBaseHalfWorldDriveThread | undefined;
			let threadWrong = false;
			const threadNode = fields.get('thread');
			if (threadNode) {
				const example = '{ "size": "Tr8x2", "screw": "screw", "nut": "carriage" }';
				const threadFields = threadNode.type === 'object' ? this.fields(threadNode, `${path}.thread`, ['size', 'screw', 'nut']) : this.fail(`${path}.thread`, threadNode, `A drive's "thread" is its lead screw's thread, an object in braces: ${example}.`);
				threadWrong = !threadFields;
				if (threadFields) {
					const sizeNode = this.required(threadFields, 'size', `${path}.thread`, threadNode);
					const read = sizeNode?.type === 'string' ? readBaseHalfWorldLeadThread(sizeNode.value as string) : undefined;
					let figures: Exclude<typeof read, string> | undefined;
					if (sizeNode && (read === undefined || typeof read === 'string')) {
						this.fail(`${path}.thread.size`, sizeNode, `"size" is the thread's size by its standard: ${read ?? readBaseHalfWorldLeadThread('')}.`);
					} else if (read !== undefined && typeof read !== 'string' && per !== undefined) {
						// A screw advances by its lead a turn, a whole number of pitches: as many as it has starts.
						const starts = Math.abs(per) / read.pitch;
						if (Math.abs(starts - Math.round(starts)) > 1e-6 || Math.round(starts) < 1) {
							this.fail(`${path}.thread.size`, sizeNode!, `A screw of a pitch of ${read.pitch} mm advances by a whole number of pitches a turn, one for each of its starts, and "per" is ${Math.abs(per)}: ${Number(starts.toPrecision(4))} pitches.`);
						} else {
							figures = read;
						}
					}
					const objectOf = (key: 'screw' | 'nut'): string | undefined => {
						const at = this.required(threadFields, key, `${path}.thread`, threadNode);
						if (at && (at.type !== 'string' || !named.has(at.value))) {
							this.fail(`${path}.thread.${key}`, at, `"${key}" names the object of the ${key === 'screw' ? 'screw' : 'nut'}, an object of this file: the friction of the screw's and the nut's surfaces is the thread's.`);
							return undefined;
						}
						return at?.value as string | undefined;
					};
					const screw = objectOf('screw'), nut = objectOf('nut');
					if (screw !== undefined && screw === nut) {
						this.fail(`${path}.thread.nut`, threadFields.get('nut')!, '"screw" and "nut" are two objects: the nut slides on the screw\'s flanks.');
					} else if (figures && screw !== undefined && nut !== undefined) {
						thread = { size: sizeNode!.value as string, ...figures, screw, nut };
					} else {
						threadWrong = true;
					}
				}
			}
			if (part && joint !== undefined && per !== undefined && !threadWrong) {
				drives.push({ line: this.lineAt(node.offset), path, part, joint, per, ...thread ? { thread } : {} });
			}
		});

		const senses: IBaseHalfWorldSense[] = [];
		const sensed = new Set<string>();
		list('senses', '{ "part": "pcb.XMIN", "closed": "x <= 0.2" }').forEach((node, index) => {
			const path = `senses[${index}]`;
			const fields = node.type === 'object' ? this.fields(node, path, ['part', 'output', 'closed', 'wiper', 'cycles', 'touch', 'accelerometer', 'gyroscope', 'distance', 'force', 'by', 'at', 'axis', 'axes', 'toward', 'every', 'delay', 'noise', 'bias']) : this.fail(path, node, 'A sense is an object in braces: { "part": "pcb.XMIN", "closed": "x <= 0.2" }.');
			if (!fields) {
				return;
			}
			const part = partOf(fields.get('part'), path, node);
			const forms = (['closed', 'wiper', 'cycles', 'touch', 'accelerometer', 'gyroscope', 'distance'] as const).filter(form => fields.has(form));
			// "force" is a form of its own, and the operating force of a touch.
			const forceForm = fields.has('force') && !fields.has('touch');
			if (forms.length + (forceForm ? 1 : 0) !== 1) {
				const second = forms[1] ?? 'force';
				this.fail(forms.length === 0 && !forceForm ? path : `${path}.${second}`, forms.length === 0 && !forceForm ? node : fields.get(second)!, 'A sense has one of "closed", a condition of the joints for a button; "wiper", where a potentiometer\'s wiper stands; "cycles", how far an encoder has turned; "touch", an object that bodies press, for a button; and "accelerometer", "gyroscope", "distance", or "force", an object that an analog sensor of a board reads, for the part whose model is "sensor".');
				return;
			}
			// The figures of a sensor: its period, its delay, its noise, and its bias (D193).
			const figures: { every?: number; delay?: number; noise?: number; bias?: number } = {};
			for (const name of ['every', 'delay', 'noise', 'bias'] as const) {
				const figureNode = fields.get(name);
				if (!figureNode) {
					continue;
				}
				const figure = this.number(figureNode, `${path}.${name}`);
				if (figure === undefined) {
					return;
				}
				if (name === 'every' && !(figure >= 0.001 && Math.abs(figure * 1000 - Math.round(figure * 1000)) < 1e-9)) {
					this.fail(`${path}.every`, figureNode, '"every" is the time between two readings of the sensor, in seconds: a whole number of milliseconds, 0.001 or more.');
					return;
				}
				if ((name === 'delay' || name === 'noise') && !(figure >= 0)) {
					this.fail(`${path}.${name}`, figureNode, name === 'delay' ? '"delay" is how long a reading takes to reach the output, in seconds: 0 or more.' : '"noise" is the standard deviation of the noise of a reading, in its unit: 0 or more.');
					return;
				}
				figures[name] = figure;
			}
			const bodyForm = forceForm ? 'force' as const : forms[0] === 'touch' || forms[0] === 'accelerometer' || forms[0] === 'gyroscope' || forms[0] === 'distance' ? forms[0] : undefined;
			if (bodyForm) {
				const sense = this.readBodySense(bodyForm, fields, path, node, named);
				// A sensor of several outputs is sensed once at each (D195).
				const outputNode = fields.get('output');
				const output = outputNode?.type === 'string' && outputNode.value.length > 0 ? outputNode.value as string : undefined;
				if (outputNode && (bodyForm === 'touch' || output === undefined)) {
					this.fail(`${path}.output`, outputNode, bodyForm === 'touch' ? '"output" goes with a sensor\'s reading; a touch closes a button.' : '"output" names the pin of the sensor this sense sets, as "XOUT".');
					return;
				}
				// A part is sensed once for each thing it reads: a switch's contact, an output of a sensor, a quantity of a chip (D210).
				const sensedName = `${part?.object}.${part?.part}${output !== undefined ? `.${output}` : ''}`;
				const reads = bodyForm === 'touch' ? 'its contact' : `its ${BODY_QUANTITY[bodyForm]}`;
				const key = output !== undefined ? sensedName : `${sensedName}\n${bodyForm === 'touch' ? 'contact' : BODY_QUANTITY[bodyForm]}`;
				if (sense && part && sensed.has(key)) {
					this.fail(`${path}.part`, fields.get('part')!, output !== undefined
						? `"${sensedName}" is sensed by a sense before this one: an output of a sensor is sensed once.`
						: `"${sensedName}" is sensed for ${reads} by a sense before this one: a part is sensed once for each thing it reads, and a sensor chip once for each quantity.`);
					return;
				}
				if (sense && part) {
					sensed.add(key);
					senses.push({ line: this.lineAt(node.offset), path, part, ...sense, ...output !== undefined ? { output } : {}, ...figures });
				}
				return;
			}
			for (const name of ['by', 'at', 'axis', 'axes', 'toward', 'output'] as const) {
				if (fields.has(name)) {
					this.fail(`${path}.${name}`, fields.get(name)!, `"${name}" goes with a sense of bodies: ${name === 'output' ? '"accelerometer", "gyroscope", "distance", or "force"' : name === 'axes' ? '"accelerometer" or "gyroscope"' : '"touch", "accelerometer", "gyroscope", "distance", or "force"'}.`);
					return;
				}
			}
			const is = forms[0] as 'closed' | 'wiper' | 'cycles';
			const textNode = fields.get(is)!;
			if (textNode.type !== 'string') {
				this.fail(`${path}.${is}`, textNode, is === 'closed' ? '"closed" is a condition in quotes, such as "x <= 0.2".' : `"${is}" is an expression of the joints in quotes, such as "${is === 'wiper' ? 'knob / 270' : 'roller / 360 * 20'}".`);
				return;
			}
			try {
				if (is === 'closed') {
					evaluateBaseHalfWorldCondition(textNode.value, name => this.parameters.get(name));
				} else {
					evaluate(textNode.value);
				}
			} catch (error) {
				if (!(error instanceof BaseHalfWorldExpressionError)) {
					throw error;
				}
				this.fail(`${path}.${is}`, textNode, `"${textNode.value}" cannot be worked out: ${error.message}.`);
				return;
			}
			const key = `${part?.object}.${part?.part}\n${is === 'closed' ? 'contact' : is}`;
			if (part && sensed.has(key)) {
				this.fail(`${path}.part`, fields.get('part')!, `"${part.object}.${part.part}" is sensed for ${is === 'closed' ? 'its contact' : `its ${is}`} by a sense before this one: a part is sensed once for each thing it reads.`);
				return;
			}
			if (part) {
				sensed.add(key);
				senses.push({ line: this.lineAt(node.offset), path, part, is, text: textNode.value, ...figures });
			}
		});

		const controls: IBaseHalfWorldControl[] = [];
		const controlling = new Set<string>();
		list('controls', '{ "object": "startButton", "part": "pcb.SW1" }').forEach((node, index) => {
			const path = `controls[${index}]`;
			const fields = node.type === 'object' ? this.fields(node, path, ['object', 'part', 'latch']) : this.fail(path, node, 'A control is an object in braces: { "object": "startButton", "part": "pcb.SW1" }.');
			if (!fields) {
				return;
			}
			const objectNode = this.required(fields, 'object', path, node);
			let object: string | undefined;
			if (objectNode && (objectNode.type !== 'string' || !named.has(objectNode.value))) {
				this.fail(`${path}.object`, objectNode, '"object" names the object of the world that is pressed: a button\'s cap, a key.');
			} else if (objectNode && controlling.has(objectNode.value)) {
				this.fail(`${path}.object`, objectNode, `"${objectNode.value}" is a control before this one: an object is a control of one part at most.`);
			} else if (objectNode) {
				object = objectNode.value as string;
				controlling.add(object);
			}
			const part = partOf(fields.get('part'), path, node);
			// A control that latches, as a key or a toggle: a press turns it over and it stays (D187).
			const latchNode = fields.get('latch');
			if (latchNode && latchNode.type !== 'boolean') {
				this.fail(`${path}.latch`, latchNode, '"latch" is true for a control that a press turns over and that stays, as a key or a toggle switch, and false or left out for a button that is pressed while it is held.');
			} else if (object !== undefined && part) {
				controls.push({ line: this.lineAt(node.offset), path, object, part, ...latchNode?.value === true ? { latch: true } : {} });
			}
		});

		// The trails (docs/specs/world-running.md, "Trails"): a point of an object of the file, while a joint of the file moves
		// forward or a condition of the joints holds, with where the object stands as the file writes it; in the world, or on
		// another object, by a name of its own or its object's (D190).
		const trails: IBaseHalfWorldTrail[] = [];
		/** The names the trails have so far, each with whether a trail took it as its own `name` or as its object's. */
		const trailNames = new Map<string, 'name' | 'object'>();
		list('trails', '{ "object": "nozzle", "point": [0, 0, -30], "while": "e" }').forEach((node, index) => {
			const path = `trails[${index}]`;
			const fields = node.type === 'object' ? this.fields(node, path, ['object', 'point', 'while', 'color', 'on', 'name']) : this.fail(path, node, 'A trail is an object in braces: { "object": "nozzle", "point": [0, 0, -30], "while": "e" }.');
			if (!fields) {
				return;
			}
			const nameNode = fields.get('name');
			let name: string | undefined;
			if (nameNode && (nameNode.type !== 'string' || !BASEHALF_WORLD_NAME.test(nameNode.value))) {
				this.fail(`${path}.name`, nameNode, 'The name of a trail is letters, digits, "-", and "_", and starts with a letter: the report and the view say the trail by it.');
			} else if (nameNode && trailNames.has(nameNode.value)) {
				this.fail(`${path}.name`, nameNode, `The name "${nameNode.value}" is a trail's before this one${trailNames.get(nameNode.value) === 'object' ? ', which is named by its object' : ''}: no two trails have one name.`);
			} else if (nameNode) {
				name = nameNode.value as string;
				trailNames.set(name, 'name');
			}
			const objectNode = this.required(fields, 'object', path, node);
			let object: string | undefined;
			if (objectNode && (objectNode.type !== 'string' || !named.has(objectNode.value))) {
				this.fail(`${path}.object`, objectNode, '"object" names the object of the world whose point leaves the trail: a nozzle, a pen.');
			} else if (objectNode && !nameNode && trailNames.has(objectNode.value)) {
				// A trail without a name of its own is named by its object, which a trail before it has as its name.
				this.fail(`${path}.object`, objectNode, `A trail before this one is named "${objectNode.value}", the name the report gives a trail of "${objectNode.value}" without a "name" of its own: an object may make several trails, each but one with a "name", as { "name": "print", "object": "${objectNode.value}", … }.`);
			} else if (objectNode) {
				object = objectNode.value as string;
				if (!nameNode) {
					trailNames.set(object, 'object');
				}
			}
			// The object the trail is made on, whose own coordinates its path is in (D190).
			const onNode = fields.get('on');
			let on: IBaseHalfWorldTrail['on'];
			if (onNode && (onNode.type !== 'string' || !named.has(onNode.value))) {
				this.fail(`${path}.on`, onNode, `"on" names the object of the world the trail is made on, whose own coordinates its path is in, as a bed that moves under a nozzle${named.size > 0 ? `; the objects are ${[...named].map(each => `"${each}"`).join(', ')}` : ''}.`);
			} else if (onNode && onNode.value === object) {
				this.fail(`${path}.on`, onNode, `"${onNode.value}" is the trail's own object, in which its point stands still: "on" names another object, as the bed the point moves over.`);
			} else if (onNode) {
				const onFile = objectNodes.find(child => child.type === 'object' && propertyOf(child, 'name')?.value === onNode.value);
				on = onFile ? { object: onNode.value as string, placement: this.writtenPlacement(onFile) } : undefined;
			}
			const pointNode = fields.get('point');
			const point = pointNode ? this.vec3(pointNode, `${path}.point`) : [0, 0, 0] as const;
			const whileNode = this.required(fields, 'while', path, node);
			let made: IBaseHalfWorldTrail['while'] | undefined;
			if (whileNode && whileNode.type === 'string' && own.has(whileNode.value)) {
				made = { is: 'joint', joint: whileNode.value };
			} else if (whileNode && whileNode.type === 'string' && /[<>]/.test(whileNode.value)) {
				try {
					evaluateBaseHalfWorldCondition(whileNode.value, name => this.parameters.get(name));
					made = { is: 'condition', condition: whileNode.value };
				} catch (error) {
					if (!(error instanceof BaseHalfWorldExpressionError)) {
						throw error;
					}
					this.fail(`${path}.while`, whileNode, `"${whileNode.value}" cannot be worked out: ${error.message}.`);
				}
			} else if (whileNode) {
				this.fail(`${path}.while`, whileNode, `"while" names a joint of this file, for a trail made while it moves forward, as "e", or is a condition of the joints, for one made while it holds, as "pen <= 1"${own.size > 0 ? `; the file's parameters are ${[...own].map(name => `"${name}"`).join(', ')}` : ''}.`);
			}
			// The colour the view draws it in: that of what it lays, a filament's or an ink's (D189).
			const colorNode = fields.get('color');
			let color: string | undefined;
			if (colorNode && (colorNode.type !== 'string' || !COLOR.test(colorNode.value))) {
				this.fail(`${path}.color`, colorNode, '"color" is the colour the view draws the trail in, the colour of what it lays, written as "#rrggbb".');
			} else if (colorNode) {
				color = (colorNode.value as string).toLowerCase();
			}
			const objectFile = object === undefined ? undefined : objectNodes.find(child => child.type === 'object' && propertyOf(child, 'name')?.value === object);
			if (object !== undefined && point && made && objectFile && (!colorNode || color !== undefined) && (!nameNode || name !== undefined) && (!onNode || on !== undefined)) {
				trails.push({ line: this.lineAt(node.offset), path, ...name !== undefined ? { name } : {}, object, point, while: made, placement: this.writtenPlacement(objectFile), ...on ? { on } : {}, ...color !== undefined ? { color } : {} });
			}
		});

		// The lights (docs/specs/world-running.md, "Lights"): an object of the file that is lit while a light part of a board it
		// holds is.
		const lights: IBaseHalfWorldLight[] = [];
		const lit = new Set<string>();
		list('lights', '{ "object": "runLamp", "part": "pcb.D3" }').forEach((node, index) => {
			const path = `lights[${index}]`;
			const fields = node.type === 'object' ? this.fields(node, path, ['object', 'part']) : this.fail(path, node, 'A light is an object in braces: { "object": "runLamp", "part": "pcb.D3" }.');
			if (!fields) {
				return;
			}
			const objectNode = this.required(fields, 'object', path, node);
			let object: string | undefined;
			if (objectNode && (objectNode.type !== 'string' || !named.has(objectNode.value))) {
				this.fail(`${path}.object`, objectNode, '"object" names the object of the world that shows the light: a lamp, a lens.');
			} else if (objectNode && lit.has(objectNode.value)) {
				this.fail(`${path}.object`, objectNode, `"${objectNode.value}" shows a light before this one: an object shows one light at most.`);
			} else if (objectNode) {
				object = objectNode.value as string;
				lit.add(object);
			}
			const part = partOf(fields.get('part'), path, node);
			if (object !== undefined && part) {
				lights.push({ line: this.lineAt(node.offset), path, object, part });
			}
		});

		// The heats (docs/specs/world-running.md, "Heats", D189): an object of the file that shows how hot a body of a board
		// it holds is.
		const heats: IBaseHalfWorldHeat[] = [];
		const heated = new Set<string>();
		list('heats', '{ "object": "hotend", "body": "pcb.hotend" }').forEach((node, index) => {
			const path = `heats[${index}]`;
			const fields = node.type === 'object' ? this.fields(node, path, ['object', 'body']) : this.fail(path, node, 'An object that shows a body is an object in braces: { "object": "hotend", "body": "pcb.hotend" }.');
			if (!fields) {
				return;
			}
			const objectNode = this.required(fields, 'object', path, node);
			let object: string | undefined;
			if (objectNode && (objectNode.type !== 'string' || !named.has(objectNode.value))) {
				this.fail(`${path}.object`, objectNode, '"object" names the object of the world that shows how hot the body is: the block of a hot end, a bed.');
			} else if (objectNode && heated.has(objectNode.value)) {
				this.fail(`${path}.object`, objectNode, `"${objectNode.value}" shows a body before this one: an object shows one body at most.`);
			} else if (objectNode) {
				object = objectNode.value as string;
				heated.add(object);
			}
			const body = ofBoard(fields.get('body'), path, node, 'body');
			if (object !== undefined && body) {
				const shown: IBaseHalfWorldBoardBody = { object: body.object, body: body.name };
				heats.push({ line: this.lineAt(node.offset), path, object, body: shown });
			}
		});

		// The displays (docs/specs/world-running.md, "Displays", D207): a face of an object of the file that shows the pixels
		// of a display of a board it holds.
		const displays: IBaseHalfWorldDisplay[] = [];
		const shows = new Set<string>();
		list('displays', '{ "object": "case", "part": "pcb.U5", "face": "shell.+z" }').forEach((node, index) => {
			const path = `displays[${index}]`;
			const example = '{ "object": "case", "part": "pcb.U5", "face": "shell.+z", "size": [21.74, 10.86] }';
			const fields = node.type === 'object' ? this.fields(node, path, ['object', 'part', 'face', 'size', 'up']) : this.fail(path, node, `A display is an object in braces: ${example}.`);
			if (!fields) {
				return;
			}
			const objectNode = this.required(fields, 'object', path, node);
			let object: string | undefined;
			if (objectNode && (objectNode.type !== 'string' || !named.has(objectNode.value))) {
				this.fail(`${path}.object`, objectNode, '"object" names the object of the world on whose face the display is: the case of a screen.');
			} else if (objectNode && shows.has(objectNode.value)) {
				this.fail(`${path}.object`, objectNode, `"${objectNode.value}" shows a display before this one: an object shows one display at most.`);
			} else if (objectNode) {
				object = objectNode.value as string;
				shows.add(object);
			}
			const part = partOf(fields.get('part'), path, node);
			const faceNode = this.required(fields, 'face', path, node);
			const face = faceNode?.type === 'string' && /^[A-Za-z][A-Za-z0-9_-]*(?:#[1-9][0-9]*)?(?:\.[^\s]+)?$/.test(faceNode.value) ? faceNode.value as string : undefined;
			if (faceNode && face === undefined) {
				this.fail(`${path}.face`, faceNode, '"face" names a flat face of the object by the name of its step and its face, as "shell.+z".');
			}
			const sizeNode = fields.get('size');
			const size = sizeNode ? this.vec2(sizeNode, `${path}.size`) : undefined;
			if (sizeNode && size && !(size[0] > 0 && size[1] > 0)) {
				this.fail(`${path}.size`, sizeNode, '"size" is the width and the height of the panel\'s lit area in millimetres, each larger than 0, from its module\'s drawing: [21.74, 10.86].');
				return;
			}
			const upNode = fields.get('up');
			const up = upNode ? this.direction(upNode, `${path}.up`) : undefined;
			if ((sizeNode && !size) || (upNode && !up)) {
				return;
			}
			if (object !== undefined && part && face !== undefined) {
				displays.push({ line: this.lineAt(node.offset), path, object, part, face, ...size ? { size } : {}, ...up ? { up } : {} });
			}
		});

		// A run works its parameters out again where the world runs at all: where it has joints, or what runs it (D193).
		const placed = objects.some(object => object.placement !== undefined);
		if (drives.length === 0 && senses.length === 0 && controls.length === 0 && trails.length === 0 && lights.length === 0 && heats.length === 0 && displays.length === 0 && !placed && this.ranges.size === 0) {
			return;
		}
		// The parameters a run works out again when a joint changes: those of the file's own written as expressions, and
		// not those set from outside, which keep their number.
		const expressions = new Map<string, string>();
		for (const property of parametersNode?.type === 'object' ? parametersNode.children ?? [] : []) {
			const name = String(property.children?.[0]?.value);
			const value = property.children?.[1];
			const written = value?.type === 'object' ? propertyOf(value, 'value') : value;
			if (written?.type === 'string' && own.has(name) && !this.setFromOutside?.has(name)) {
				expressions.set(name, written.value);
			}
		}
		this.run = {
			...drives.length > 0 ? { drives } : {},
			...senses.length > 0 ? { senses } : {},
			...controls.length > 0 ? { controls } : {},
			...trails.length > 0 ? { trails } : {},
			...lights.length > 0 ? { lights } : {},
			...displays.length > 0 ? { displays } : {},
			...heats.length > 0 ? { heats } : {},
			...expressions.size > 0 ? { expressions } : {}
		};
	}

	/**
	 * A sense of bodies (docs/specs/world-physics.md, "Senses"): the object it
	 * reads, and of a touch the objects that press it and its operating force;
	 * of a sensor its point and its axis. What a sensor's reading gives is its
	 * part's curve (D195).
	 */
	private readBodySense(is: 'touch' | 'accelerometer' | 'gyroscope' | 'distance' | 'force', fields: Fields, path: string, owner: Node, named: ReadonlySet<string>): Omit<IBaseHalfWorldBodySense, 'line' | 'path' | 'part'> | undefined {
		const objectNode = fields.get(is)!;
		const what: Readonly<Record<typeof is, string>> = {
			touch: 'the object that bodies press, as the lever of a switch or the floor of a bin',
			accelerometer: 'the object the accelerometer is on',
			gyroscope: 'the object the gyroscope is on',
			distance: 'the object the distance sensor is on',
			force: 'the object the bodies that touch it press on, as a plate on a load cell'
		};
		if (objectNode.type !== 'string' || !named.has(objectNode.value)) {
			return this.fail(`${path}.${is}`, objectNode, `"${is}" names ${what[is]}${named.size > 0 ? `; the objects are ${[...named].map(each => `"${each}"`).join(', ')}` : ''}.`);
		}
		const object = objectNode.value as string;
		const vec = (name: 'at' | 'axis' | 'toward', fallback: BaseHalfWorldVec3, direction: boolean): BaseHalfWorldVec3 | undefined => {
			const node = fields.get(name);
			if (!node) {
				return fallback;
			}
			return direction ? this.direction(node, `${path}.${name}`) : this.vec3(node, `${path}.${name}`);
		};
		if (is === 'touch') {
			for (const name of ['at', 'axis', 'axes', 'toward'] as const) {
				if (fields.has(name)) {
					return this.fail(`${path}.${name}`, fields.get(name)!, `"${name}" goes with a sensor's reading; a touch has "by" and "force".`);
				}
			}
			const byNode = fields.get('by');
			let by: string[] | undefined;
			if (byNode) {
				const names = byNode.type === 'array' ? (byNode.children ?? []).map(child => child.type === 'string' ? child.value as string : undefined) : undefined;
				if (!names || names.length === 0 || names.some(name => name === undefined || !named.has(name))) {
					return this.fail(`${path}.by`, byNode, `"by" names the objects that press the touch, a list of the world's objects, such as ["box"]; without it any body does.`);
				}
				by = names as string[];
			}
			const forceNode = fields.get('force');
			const force = forceNode ? this.number(forceNode, `${path}.force`) : undefined;
			if (forceNode && force !== undefined && !(force > 0)) {
				return this.fail(`${path}.force`, forceNode, '"force" is the switch\'s operating force from its data sheet, in newtons, more than 0: 0.5 unless given.');
			}
			if (forceNode && force === undefined) {
				return undefined;
			}
			return { is, object, ...by ? { by } : {}, ...force !== undefined ? { force } : {}, at: [0, 0, 0], axis: [0, 0, 1] };
		}
		if (fields.has('by')) {
			return this.fail(`${path}.by`, fields.get('by')!, '"by" goes with a touch.');
		}
		if (is !== 'distance' && fields.has('toward')) {
			return this.fail(`${path}.toward`, fields.get('toward')!, '"toward" is the way a distance sensor looks; an accelerometer, a gyroscope, and a force have "axis".');
		}
		if (is === 'distance' && fields.has('axis')) {
			return this.fail(`${path}.axis`, fields.get('axis')!, 'A distance sensor looks "toward" a direction of its object.');
		}
		const at = vec('at', [0, 0, 0], false);
		const axis = is === 'distance' ? vec('toward', [0, 0, 1], true) : vec('axis', [0, 0, 1], true);
		if (!at || !axis) {
			return undefined;
		}
		// A sensor chip of three axes reads all three at once, in its own directions on the object (D207).
		const axesNode = fields.get('axes');
		let axes: readonly [BaseHalfWorldVec3, BaseHalfWorldVec3, BaseHalfWorldVec3] | undefined;
		if (axesNode) {
			const example = '[[0, 1, 0], [-1, 0, 0], [0, 0, 1]]';
			if (is !== 'accelerometer' && is !== 'gyroscope') {
				return this.fail(`${path}.axes`, axesNode, `"axes" are the directions of a sensor chip's three axes on its object, for an "accelerometer" or a "gyroscope": ${example}.`);
			}
			if (fields.has('axis')) {
				return this.fail(`${path}.axis`, fields.get('axis')!, '"axis" is the one axis of an analog sensor\'s output, and "axes" the three of a sensor chip: give one of them.');
			}
			const three = axesNode.type === 'array' && (axesNode.children ?? []).length === 3 ? (axesNode.children ?? []).map((child, index) => this.direction(child, `${path}.axes[${index}]`)) : undefined;
			if (!three) {
				return this.fail(`${path}.axes`, axesNode, `"axes" are three directions of the object, the chip's x, y, and z: ${example}.`);
			}
			if (three.some(each => each === undefined)) {
				return undefined;
			}
			const [x, y, z] = three as BaseHalfWorldVec3[];
			const square = (a: BaseHalfWorldVec3, b: BaseHalfWorldVec3) => Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b)) < 1e-6;
			if (!square(x, y) || !square(y, z) || !square(x, z)) {
				return this.fail(`${path}.axes`, axesNode, `"axes" are three directions at right angles to each other, as a chip's axes are: ${example}.`);
			}
			// A chip's z is along x × y; three that are not are a mirror of a chip, whose readings no chip makes.
			if ((x[1] * y[2] - x[2] * y[1]) * z[0] + (x[2] * y[0] - x[0] * y[2]) * z[1] + (x[0] * y[1] - x[1] * y[0]) * z[2] < 0) {
				return this.fail(`${path}.axes`, axesNode, `"axes" are a chip's x, y, and z, and a chip's z is along x × y: turn "z" around, or give its "x" and "y" the other way about: ${example}.`);
			}
			axes = [x, y, z];
		}
		return { is, object, at, axis, ...axes ? { axes } : {}, ...fields.has('axis') || fields.has('toward') ? { axisGiven: true } : {} };
	}

	/**
	 * Where an object stands as its file writes it, every number as it is
	 * written (docs/specs/world-running.md, "Trails"): a run works it out
	 * again at the joints' values. The object was read already, so what is
	 * written is right; an axis written as `"x"` is its direction.
	 */
	private writtenPlacement(object: Node): IBaseHalfWorldWrittenPlacement {
		const three = (node: Node | undefined): BaseHalfWorldWritten3 => node?.type === 'array' && (node.children ?? []).length === 3
			? (node.children ?? []).map(child => child.type === 'number' ? child.value as number : String(child.value)) as unknown as BaseHalfWorldWritten3
			: [0, 0, 0];
		const turnNode = propertyOf(object, 'turn');
		const turns = turnNode === undefined ? [] : turnNode.type === 'array' ? turnNode.children ?? [] : [turnNode];
		return {
			at: three(propertyOf(object, 'at')),
			rotate: three(propertyOf(object, 'rotate')),
			turns: turns.map(turn => {
				const around = propertyOf(turn, 'around');
				const angle = propertyOf(turn, 'angle');
				return {
					at: three(propertyOf(turn, 'at')),
					axis: around?.type === 'string' ? AXES[around.value as string] : three(around),
					angle: angle?.type === 'number' ? angle.value as number : String(angle?.value)
				};
			})
		};
	}
}
