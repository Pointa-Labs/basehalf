/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { hasKey } from '../../../../base/common/types.js';
import { BaseHalfWorldPhysics } from '../../common/basehalfWorldPhysics.js';
import { IBaseHalfWorldPhysicsEngine } from '../../common/basehalfWorldPhysicsEngine.js';
import { readBaseHalfWorld } from '../../common/basehalfWorldReader.js';
import { buildBaseHalfWorldMeshes } from '../../node/basehalfWorldGather.js';

/**
 * One scene said in several ways (docs/specs/world-physics.md, "One scene
 * said in several ways", D230). A scene of solids on a table is made from a
 * number, and run as it is written and again in ways that say the same
 * physical thing: its solids drawn by other steps, a body made of two
 * objects, the whole of it moved and turned with its gravity, its objects in
 * another order, something that touches nothing added, every mass three
 * times as great, the step halved. What the bodies do is the same in each,
 * and where a law says what they do, it is that. A way that differs is a
 * fault of the engine, found without knowing what the scene should do.
 */

type Vec = readonly [number, number, number];
/** A turn as nine numbers by rows. */
type Turn = readonly number[];

const G = 9806.65;
const RADIANS = Math.PI / 180;

/** A number in [0, 1) from a seed, the same on every machine (mulberry32). */
function randomOf(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6D2B79F5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

const about = (axis: 0 | 1 | 2, degrees: number): Turn => {
	const c = Math.cos(degrees * RADIANS), s = Math.sin(degrees * RADIANS);
	return axis === 0 ? [1, 0, 0, 0, c, -s, 0, s, c] : axis === 1 ? [c, 0, s, 0, 1, 0, -s, 0, c] : [c, -s, 0, s, c, 0, 0, 0, 1];
};
const times = (a: Turn, b: Turn): Turn => [0, 1, 2].flatMap(row => [0, 1, 2].map(column => a[row * 3] * b[column] + a[row * 3 + 1] * b[3 + column] + a[row * 3 + 2] * b[6 + column]));
const turned = (turn: Turn, v: Vec): Vec => [turn[0] * v[0] + turn[1] * v[1] + turn[2] * v[2], turn[3] * v[0] + turn[4] * v[1] + turn[5] * v[2], turn[6] * v[0] + turn[7] * v[1] + turn[8] * v[2]];
const back = (turn: Turn, v: Vec): Vec => [turn[0] * v[0] + turn[3] * v[1] + turn[6] * v[2], turn[1] * v[0] + turn[4] * v[1] + turn[7] * v[2], turn[2] * v[0] + turn[5] * v[1] + turn[8] * v[2]];
const plus = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const minus = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const size = (a: Vec) => Math.hypot(a[0], a[1], a[2]);
const UNTURNED: Turn = [1, 0, 0, 0, 1, 0, 0, 0, 1];
/** A turn as a world file's `rotate`: degrees about x, then y, then z. */
const rotateOf = (turn: Turn): Vec => {
	const b = -Math.asin(Math.max(-1, Math.min(1, turn[6])));
	return [Math.atan2(turn[7], turn[8]) / RADIANS, b / RADIANS, Math.atan2(turn[3], turn[0]) / RADIANS];
};
const round = (value: number, places = 4) => Number(value.toFixed(places));

export type BaseHalfSameSceneKind = 'box' | 'cylinder' | 'prism' | 'cap' | 'angle' | 'holed' | 'tube' | 'ball';
export type BaseHalfSameSceneFamily = 'rest' | 'drop' | 'slope' | 'stack' | 'edge';
export type BaseHalfSameSceneWay = 'written' | 'redrawn' | 'split' | 'floor' | 'tables' | 'shifted' | 'quarter' | 'turned' | 'tilted' | 'reordered' | 'bystander' | 'heavier' | 'halved';

/** A solid that stands on its own z = 0 about its own z axis, and where the scene puts it. */
interface IBody {
	readonly name: string;
	readonly kind: BaseHalfSameSceneKind;
	/** Its width along x, its depth along y, and its height; a round one's width is its diameter, a prism's its width across flats. */
	readonly w: number;
	readonly d: number;
	readonly h: number;
	readonly wall: number;
	readonly sides: number;
	readonly open: 'below' | 'above';
	/** Where its own origin is in the scene, and its turn about z there, in degrees. */
	readonly at: Vec;
	readonly turn: number;
	readonly mass: number;
	readonly friction: number;
	/** What it does in the scene's time, where a law says: it stays, it comes down by a gap, it goes along the slope, or it falls. */
	readonly does: { readonly stays: true } | { readonly lands: number } | { readonly slides: number; readonly along: Vec } | { readonly falls: true };
}

export interface IBaseHalfSameScene {
	readonly seed: number;
	readonly family: BaseHalfSameSceneFamily;
	readonly half: number;
	readonly floorFriction: number;
	readonly gravity: Vec;
	readonly seconds: number;
	readonly bodies: readonly IBody[];
}

export interface IBaseHalfSameSceneFinding {
	readonly seed: number;
	readonly family: BaseHalfSameSceneFamily;
	readonly way: BaseHalfSameSceneWay;
	readonly body: string;
	readonly kind: BaseHalfSameSceneKind;
	/** `law`: the scene as written does not do what its law says. `differs`: this way of saying it does another thing than the scene as written. `note`: the run says of bodies that only touch that they share space. `error`: the run failed. */
	readonly what: 'law' | 'differs' | 'note' | 'error';
	readonly detail: string;
	/** How far off, in millimetres, where that is what it is. */
	readonly off?: number;
	/** The limit of the engine that the finding is one of, where it is one the specification states (world physics, "Limits"). */
	readonly known?: string;
	readonly world: object;
}

const KINDS: readonly BaseHalfSameSceneKind[] = ['box', 'cylinder', 'prism', 'cap', 'angle', 'holed', 'tube', 'ball'];
const FAMILIES: readonly BaseHalfSameSceneFamily[] = ['rest', 'drop', 'slope', 'stack', 'edge'];

/** The scene of a seed. */
export function baseHalfSameSceneOf(seed: number): IBaseHalfSameScene {
	const random = randomOf(seed);
	const between = (least: number, most: number, step = 0.5) => least + Math.round(random() * (most - least) / step) * step;
	const pick = <T>(of: readonly T[]): T => of[Math.min(of.length - 1, Math.floor(random() * of.length))];
	const family = FAMILIES[seed % FAMILIES.length];
	const half = family === 'slope' ? 400 : 100;
	const floorFriction = between(0.2, 0.8, 0.05);
	// A slope is the world's gravity turned, by an angle down a direction: the table stays as it is written.
	const angle = family === 'slope' ? between(5, 40, 1) : 0, heading = between(0, 345, 15);
	const downhill: Vec = [Math.cos(heading * RADIANS), Math.sin(heading * RADIANS), 0];
	const gravity: Vec = [G * Math.sin(angle * RADIANS) * downhill[0], G * Math.sin(angle * RADIANS) * downhill[1], -G * Math.cos(angle * RADIANS)];
	const seconds = family === 'slope' ? 0.3 : family === 'edge' ? 0.6 : 1;

	const body = (name: string, kinds: readonly BaseHalfSameSceneKind[], low: boolean): Omit<IBody, 'at' | 'does'> => {
		const kind = pick(kinds);
		const w = between(12, 40, 1);
		const d = kind === 'box' || kind === 'cap' || kind === 'angle' || kind === 'holed' ? between(12, 40, 1) : w;
		const h = kind === 'ball' ? w : kind === 'holed' ? between(2, 6, 0.5) : low ? between(3, Math.max(3, 0.55 * Math.min(w, d)), 0.5) : between(4, 30, 1);
		const wall = kind === 'holed' || kind === 'tube' ? between(2, 0.3 * Math.min(w, d), 0.25) : between(1, Math.min(3, 0.3 * Math.min(w, d, 2 * h)), 0.25);
		return { name, kind, w, d, h, wall, sides: pick([3, 5, 6, 8]), open: pick(['below', 'above'] as const), turn: pick([0, 0, 90, between(0, 359, 1)]), mass: between(2, 200, 1), friction: between(0.2, 0.8, 0.05) };
	};
	const bodies: IBody[] = [];
	if (family === 'rest' || family === 'drop') {
		const count = pick([1, 1, 2]);
		for (let index = 0; index < count; index++) {
			const made = body(`b${index + 1}`, KINDS, false);
			const gap = family === 'drop' ? between(0.5, 3, 0.25) : 0;
			// The first in the table's very middle one time in three, as a thing drawn about the origin is.
			const at: Vec = index === 0 ? (random() < 0.34 ? [0, 0, gap] : [between(-40, 0, 0.5), between(-40, 40, 0.5), gap]) : [between(45, 75, 0.5), between(-40, 40, 0.5), gap];
			bodies.push({ ...made, at, does: gap > 0 ? { lands: gap } : { stays: true } });
		}
	} else if (family === 'slope') {
		const made = body('b1', ['box', 'cylinder', 'prism', 'cap', 'holed', 'tube'], true);
		// Coulomb's law with the mean of the two surfaces: it holds below the angle whose tangent is that, and above it goes
		// g (sin a - mu cos a) t^2 / 2 down the slope. Angles within 0.05 of that tangent are left out.
		const tangent = Math.tan(angle * RADIANS);
		let friction = made.friction;
		if (Math.abs(tangent - (friction + floorFriction) / 2) < 0.05) {
			const above = round(2 * (tangent + 0.1) - floorFriction, 2);
			friction = above <= 1 ? above : round(2 * (tangent - 0.1) - floorFriction, 2);
		}
		const mu = (friction + floorFriction) / 2;
		const goes = tangent > mu ? 0.5 * G * (Math.sin(angle * RADIANS) - mu * Math.cos(angle * RADIANS)) * seconds * seconds : 0;
		bodies.push({ ...made, friction, at: [between(-20, 20, 0.5), between(-20, 20, 0.5), 0], does: goes > 0 ? { slides: goes, along: downhill } : { stays: true } });
	} else if (family === 'stack') {
		const under = body('b1', ['box', 'cylinder', 'prism', 'holed'], true);
		const lower = { ...under, w: under.w + 30, d: under.d + 30, wall: Math.min(under.wall, 4) };
		const upper = body('b2', ['box', 'cylinder', 'prism', 'cap', 'holed', 'tube', 'ball'], true);
		const at: Vec = [between(-30, 30, 0.5), between(-30, 30, 0.5), 0];
		bodies.push({ ...lower, at, does: { stays: true } });
		// A ball on a plate with a hole would sit in it: the upper one stands on a face without one.
		bodies.push({ ...upper, w: Math.min(upper.w, 24), d: Math.min(upper.d, 24), at: [at[0] + (lower.kind === 'holed' ? 0.3 * lower.w : between(-2, 2, 0.5)), at[1] + between(-2, 2, 0.5), lower.h], does: { stays: true } });
		if (lower.kind === 'holed') {
			bodies[1] = { ...bodies[1], w: Math.min(bodies[1].w, 0.3 * lower.w), d: Math.min(bodies[1].d, 0.3 * lower.w) };
		}
	} else {
		// Its middle a little within the table's edge at +x, where it stays, or a little beyond it, where it falls.
		const made = body('b1', ['box', 'cylinder', 'prism', 'cap', 'holed', 'tube'], false);
		const within = random() < 0.5, by = between(1, 5, 0.5);
		bodies.push({ ...made, at: [half + (within ? -by : by), between(-40, 40, 0.5), 0], does: within ? { stays: true } : { falls: true } });
	}
	return { seed, family, half, floorFriction, gravity, seconds, bodies };
}

/** A body's solid in its own coordinates, as steps: as it is first written, or the same solid by other steps. */
function stepsOf(body: IBody, redrawn: boolean): object[][] {
	const { w, d, h, wall } = body;
	const box = (name: string, from: Vec, to: Vec) => ({ name, do: 'box', from, to });
	const cut = 0.4 * h;
	switch (body.kind) {
		case 'box':
			return redrawn ? [[box('lower', [-w / 2, -d / 2, 0], [w / 2, d / 2, cut])], [box('upper', [-w / 2, -d / 2, cut], [w / 2, d / 2, h])]] : [[box('whole', [-w / 2, -d / 2, 0], [w / 2, d / 2, h])]];
		case 'cylinder':
			return redrawn
				? [[{ name: 'lower', do: 'cylinder', from: [0, 0, 0], to: [0, 0, cut], radius: w / 2 }], [{ name: 'upper', do: 'cylinder', from: [0, 0, cut], to: [0, 0, h], radius: w / 2 }]]
				: [[{ name: 'whole', do: 'cylinder', from: [0, 0, 0], to: [0, 0, h], radius: w / 2 }]];
		case 'prism': {
			const bar = (name: string, span: readonly number[]) => ({ name, do: 'extrude', plane: 'xy', profile: { regular: body.sides, across: w }, span });
			return redrawn ? [[bar('lower', [0, cut])], [bar('upper', [cut, h])]] : [[bar('whole', [0, h])]];
		}
		case 'cap': {
			if (!redrawn) {
				return [[box('outer', [-w / 2, -d / 2, 0], [w / 2, d / 2, h]), { name: 'hollow', do: 'shell', wall, open: [body.open === 'below' ? 'outer.-z' : 'outer.+z'] }]];
			}
			// Its lid and its four walls: two of its whole width, and two between them.
			const [low, high] = body.open === 'below' ? [0, h - wall] : [wall, h];
			return [
				[box('lid', [-w / 2, -d / 2, body.open === 'below' ? h - wall : 0], [w / 2, d / 2, body.open === 'below' ? h : wall])],
				[box('front', [-w / 2, -d / 2, low], [w / 2, -d / 2 + wall, high])],
				[box('rear', [-w / 2, d / 2 - wall, low], [w / 2, d / 2, high])],
				[box('left', [-w / 2, -d / 2 + wall, low], [-w / 2 + wall, d / 2 - wall, high])],
				[box('right', [w / 2 - wall, -d / 2 + wall, low], [w / 2, d / 2 - wall, high])]
			];
		}
		case 'angle': {
			const t = Math.min(wall + 1, h);
			return redrawn
				? [[box('upright', [-w / 2, -d / 2, 0], [-w / 2 + t, d / 2, h])], [box('foot', [-w / 2 + t, -d / 2, 0], [w / 2, d / 2, t])]]
				: [[box('foot', [-w / 2, -d / 2, 0], [w / 2, d / 2, t])], [box('upright', [-w / 2, -d / 2, t], [-w / 2 + t, d / 2, h])]];
		}
		case 'holed': {
			const hole = { name: 'hole', do: 'hole', from: [0, 0, h], to: [0, 0, 0], radius: wall };
			return redrawn ? [[box('lower', [-w / 2, -d / 2, 0], [w / 2, d / 2, cut]), box('upper', [-w / 2, -d / 2, cut], [w / 2, d / 2, h]), hole]] : [[box('whole', [-w / 2, -d / 2, 0], [w / 2, d / 2, h]), hole]];
		}
		case 'tube': {
			const hole = { name: 'bore', do: 'hole', from: [0, 0, h], to: [0, 0, 0], radius: wall };
			return redrawn
				? [[{ name: 'lower', do: 'cylinder', from: [0, 0, 0], to: [0, 0, cut], radius: w / 2 }, { name: 'upper', do: 'cylinder', from: [0, 0, cut], to: [0, 0, h], radius: w / 2 }, hole]]
				: [[{ name: 'whole', do: 'cylinder', from: [0, 0, 0], to: [0, 0, h], radius: w / 2 }, hole]];
		}
		case 'ball':
			return [[{ name: 'whole', do: 'sphere', center: [0, 0, w / 2], radius: w / 2 }]];
	}
}

/** The share of a body's mass in each of the pieces `stepsOf` gives it redrawn, by their volumes. */
function sharesOf(body: IBody): readonly number[] {
	const { w, d, h, wall } = body;
	switch (body.kind) {
		case 'box': case 'cylinder': case 'prism':
			return [0.4, 0.6];
		case 'cap': {
			const side = h - wall;
			const volumes = [w * d * wall, w * wall * side, w * wall * side, wall * (d - 2 * wall) * side, wall * (d - 2 * wall) * side];
			const all = volumes.reduce((sum, each) => sum + each, 0);
			return volumes.map(each => each / all);
		}
		case 'angle': {
			const t = Math.min(wall + 1, h);
			const volumes = [t * d * h, (w - t) * d * t];
			return volumes.map(each => each / (volumes[0] + volumes[1]));
		}
		default:
			return [1];
	}
}

/** The ways a scene can be said that its kinds of solid allow. */
export function baseHalfSameSceneWays(scene: IBaseHalfSameScene): readonly BaseHalfSameSceneWay[] {
	const ways: BaseHalfSameSceneWay[] = ['floor', 'tables', 'shifted', 'quarter', 'turned', 'tilted', 'reordered', 'bystander', 'heavier', 'halved'];
	if (scene.bodies.some(body => body.kind !== 'ball')) {
		ways.unshift('redrawn');
	}
	if (scene.bodies.some(body => sharesOf(body).length > 1)) {
		ways.splice(1, 0, 'split');
	}
	return ways;
}

/** How a way moves the whole scene: a turn about the origin, then a move. */
function movedBy(way: BaseHalfSameSceneWay): { readonly turn: Turn; readonly move: Vec } {
	switch (way) {
		case 'shifted': return { turn: UNTURNED, move: [137.3, -61.7, 12.9] };
		case 'quarter': return { turn: about(2, 90), move: [0, 0, 0] };
		case 'turned': return { turn: about(2, 37.3), move: [-23.1, 48.6, 0] };
		case 'tilted': return { turn: times(about(1, 23), about(0, -17)), move: [5.5, -9.25, 31] };
		default: return { turn: UNTURNED, move: [0, 0, 0] };
	}
}

/** The world file of a scene said one way. */
export function baseHalfSameSceneWorld(scene: IBaseHalfSameScene, way: BaseHalfSameSceneWay): object {
	const { turn, move } = movedBy(way);
	const placed = (own: number, at: Vec) => ({ rotate: rotateOf(times(turn, about(2, own))).map(value => round(value, 9)), at: plus(turned(turn, at), move).map(value => round(value, 9)) });
	const half = scene.half;
	const slab = (name: string, from: Vec, to: Vec) => ({ name, do: 'box', from, to });
	const table = {
		name: 'table', friction: scene.floorFriction, ...placed(0, [0, 0, 0]),
		steps: way === 'floor' ? [slab('near', [-half, -half, -10], [0, half, 0]), slab('far', [0, -half, -10], [half, half, 0])]
			: way === 'tables' ? [slab('near', [-half, -half, -10], [0, half, 0])]
				: [slab('slab', [-half, -half, -10], [half, half, 0])]
	};
	// The table as two objects that stand flush against each other.
	const beyond = { name: 'table-beyond', friction: scene.floorFriction, ...placed(0, [0, 0, 0]), steps: [slab('far', [0, -half, -10], [half, half, 0])] };
	const weight = way === 'heavier' ? 3 : 1;
	const objects: object[] = way === 'tables' ? [table, beyond] : [table];
	for (const body of scene.bodies) {
		const pieces = stepsOf(body, way === 'redrawn' || way === 'split');
		const own = { moves: 'free', friction: body.friction, ...placed(body.turn, body.at) };
		if (way === 'split' && pieces.length > 1) {
			const shares = sharesOf(body);
			pieces.forEach((steps, index) => objects.push(index === 0
				? { name: body.name, ...own, mass: round(body.mass * weight * shares[0], 9), steps }
				: { name: `${body.name}-${index + 1}`, on: body.name, friction: body.friction, ...placed(body.turn, body.at), mass: round(body.mass * weight * shares[index], 9), steps }));
		} else {
			objects.push({ name: body.name, ...own, mass: body.mass * weight, steps: pieces.flat() });
		}
	}
	if (way === 'bystander') {
		// A post, and a block on a slab of its own, five metres away.
		objects.push({ name: 'post', friction: 0.5, at: [5000, 0, 0], steps: [slab('post', [-10, -10, 0], [10, 10, 200])] });
		objects.push({ name: 'slab', friction: 0.5, at: [-5000, 300, 0], steps: [slab('slab', [-50, -50, -10], [50, 50, 0])] });
		objects.push({ name: 'block', moves: 'free', mass: 30, friction: 0.5, at: [-5000, 300, 0], steps: [slab('block', [-8, -8, 0], [8, 8, 16])] });
	}
	if (way === 'reordered') {
		objects.reverse();
	}
	return { world: 1, gravity: turned(turn, scene.gravity).map(value => round(value, 9)), objects };
}

/** Where three points of each body are after the scene's time, in the scene's own coordinates as it is first written, with what the run said. */
interface IRun {
	readonly points: ReadonlyMap<string, readonly [Vec, Vec, Vec]>;
	readonly shared: readonly string[];
}

/** Three points that move with a body: the middle of its height on its axis, and two 15 mm from it. */
const marksOf = (body: IBody): readonly [Vec, Vec, Vec] => {
	const middle = plus(body.at, [0, 0, body.h / 2]);
	return [middle, plus(middle, [15, 0, 0]), plus(middle, [0, 15, 0])];
};

async function run(engine: IBaseHalfWorldPhysicsEngine, scene: IBaseHalfSameScene, way: BaseHalfSameSceneWay, world: object): Promise<IRun> {
	const reading = readBaseHalfWorld(JSON.stringify(world));
	if (!reading.world) {
		throw new Error(JSON.stringify(reading.errors));
	}
	const { meshes } = await buildBaseHalfWorldMeshes(reading.world, 'same.world.json', async () => undefined, undefined);
	const halved = way === 'halved';
	const physics = new BaseHalfWorldPhysics({ world: reading.world, meshes, actuators: [], engine: halved ? { ...engine, world: options => engine.world({ ...options, step: options.step / 2 }) } : engine });
	try {
		const steps = Math.round(scene.seconds * 1000) * (halved ? 2 : 1);
		for (let step = 0; step < steps; step++) {
			physics.step();
		}
		const { turn, move } = movedBy(way);
		const points = new Map<string, readonly [Vec, Vec, Vec]>();
		for (const body of scene.bodies) {
			const matrix = physics.move(body.name);
			const now = (mark: Vec): Vec => {
				const start = plus(turned(turn, mark), move);
				const at: Vec = [0, 1, 2].map(row => matrix[row * 4] * start[0] + matrix[row * 4 + 1] * start[1] + matrix[row * 4 + 2] * start[2] + matrix[row * 4 + 3]) as unknown as Vec;
				return back(turn, minus(at, move));
			};
			const marks = marksOf(body);
			points.set(body.name, [now(marks[0]), now(marks[1]), now(marks[2])]);
		}
		return { points, shared: physics.notes.filter(note => /share space|deep in each other/.test(note.message)).map(note => note.message) };
	} finally {
		physics.dispose();
	}
}

/** How far each body's middle went in a scene said one way, in the scene's own coordinates. */
export async function baseHalfSameSceneWent(engine: IBaseHalfWorldPhysicsEngine, scene: IBaseHalfSameScene, way: BaseHalfSameSceneWay): Promise<ReadonlyMap<string, Vec>> {
	const result = await run(engine, scene, way, baseHalfSameSceneWorld(scene, way));
	return new Map(scene.bodies.map(body => [body.name, minus(result.points.get(body.name)![0], marksOf(body)[0])]));
}

/**
 * How far a body lies in what it lies on, in millimetres, for each time its
 * own weight that presses on it (world physics, "Limits", "A contact gives by
 * the mass it moves"): measured, 0.0024 for a body alone, 0.026 for one of
 * 10 g under 100 g, 0.24 for one of 2 g under 200 g.
 */
const GIVE = 0.0024;
/** How near a body that stays, or comes down and stays, is held to where the law puts it, in millimetres, before what its contacts give. */
const NEAR = 0.05;

/** The limit of the engine a finding of a scene said one way is one of, where the specification states it. */
function knownOf(scene: IBaseHalfSameScene, way: BaseHalfSameSceneWay): string | undefined {
	if (scene.family === 'drop' && way === 'tables') {
		return 'a body that comes down on two fixed objects at once is held by one of them first, and rocks';
	}
	if (scene.family === 'stack' && scene.bodies.some(each => each.kind === 'ball')) {
		return 'a ball on a body that is free rolls as that body gives under it';
	}
	return undefined;
}

/** A scene as it is written against its laws, and each other way of saying it against that: what differs. */
export async function baseHalfSameSceneFindings(engine: IBaseHalfWorldPhysicsEngine, scene: IBaseHalfSameScene, ways: readonly BaseHalfSameSceneWay[] = baseHalfSameSceneWays(scene)): Promise<IBaseHalfSameSceneFinding[]> {
	const findings: IBaseHalfSameSceneFinding[] = [];
	const found = (way: BaseHalfSameSceneWay, body: IBody, what: IBaseHalfSameSceneFinding['what'], detail: string, world: object, off?: number) =>
		findings.push({ seed: scene.seed, family: scene.family, way, body: body.name, kind: body.kind, what, detail, off, world, known: knownOf(scene, way) });
	const tried = async (way: BaseHalfSameSceneWay): Promise<IRun | undefined> => {
		const world = baseHalfSameSceneWorld(scene, way);
		try {
			const result = await run(engine, scene, way, world);
			for (const message of result.shared) {
				found(way, scene.bodies[0], 'note', message.slice(0, 160), world);
			}
			return result;
		} catch (error) {
			found(way, scene.bodies[0], 'error', String(error).slice(0, 300), world);
			return undefined;
		}
	};
	const went = (body: IBody, points: readonly [Vec, Vec, Vec]) => marksOf(body).map((mark, index) => minus(points[index], mark));
	const fell = (body: IBody, points: readonly [Vec, Vec, Vec]) => went(body, points)[0][2] < -20;

	const written = await tried('written');
	if (!written) {
		return findings;
	}
	const world = baseHalfSameSceneWorld(scene, 'written');
	// What a body's contacts give under what lies on it, and under it: the bodies of a stack in their order from the table.
	const gives = scene.bodies.map((body, index) => GIVE * (1 + scene.bodies.slice(index + 1).reduce((sum, above) => sum + above.mass, 0) / body.mass));
	const near = (body: IBody) => NEAR + 2 * (scene.family === 'stack' ? gives.slice(0, scene.bodies.indexOf(body) + 1).reduce((sum, each) => sum + each, 0) : GIVE);
	for (const body of scene.bodies) {
		const moved = went(body, written.points.get(body.name)!);
		const most = Math.max(...moved.map(size));
		if (hasKey(body.does, { stays: true })) {
			if (most > near(body)) {
				found('written', body, 'law', `stays where it is put, and went ${round(most)} mm (${moved[0].map(value => round(value)).join(', ')})`, world, most);
			}
		} else if (hasKey(body.does, { lands: true })) {
			const lands = body.does.lands;
			const off = Math.max(...moved.map(each => size(minus(each, [0, 0, -lands]))));
			if (off > near(body)) {
				found('written', body, 'law', `comes down ${lands} mm and stays, and went (${moved[0].map(value => round(value)).join(', ')})`, world, off);
			}
		} else if (hasKey(body.does, { slides: true })) {
			const slides = body.does.slides;
			const law: Vec = [body.does.along[0] * slides, body.does.along[1] * slides, 0];
			const off = Math.max(...moved.map(each => size(minus(each, law))));
			if (off > NEAR + 0.01 * slides) {
				found('written', body, 'law', `goes ${round(slides)} mm down the slope, and went (${moved[0].map(value => round(value)).join(', ')}) where the law gives (${law.map(value => round(value)).join(', ')})`, world, off);
			}
		} else if (!fell(body, written.points.get(body.name)!)) {
			found('written', body, 'law', `falls from the table, and went (${moved[0].map(value => round(value)).join(', ')})`, world);
		}
	}
	for (const way of ways) {
		const other = await tried(way);
		if (!other) {
			continue;
		}
		const said = baseHalfSameSceneWorld(scene, way);
		for (const body of scene.bodies) {
			const first = written.points.get(body.name)!, second = other.points.get(body.name)!;
			// What falls from the table tumbles, and where it is then is not held to: that it fell is.
			if (fell(body, first) || fell(body, second)) {
				if (fell(body, first) !== fell(body, second)) {
					found(way, body, 'differs', `${fell(body, first) ? 'fell' : 'stayed'} as written, and ${fell(body, second) ? 'fell' : 'stayed'} said this way`, said);
				}
				continue;
			}
			const off = Math.max(...first.map((point, index) => size(minus(second[index], point))));
			const reach = Math.max(...went(body, first).map(size));
			// What a contact gives is not the same on a floor that is a mesh as on one that is a box, nor at half the step.
			if (off > near(body) + (way === 'halved' ? 0.02 : 0.01) * reach) {
				found(way, body, 'differs', `went (${went(body, first)[0].map(value => round(value)).join(', ')}) as written and (${went(body, second)[0].map(value => round(value)).join(', ')}) said this way, ${round(off)} mm apart`, said, off);
			}
		}
	}
	return findings;
}
