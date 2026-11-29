/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfWorldBuilder, BaseHalfWorldGapError, IBaseHalfWorldBuild, IBaseHalfWorldNear } from './basehalfWorldBuilder.js';
import { IBaseHalfWorldUsedFiles } from './basehalfWorldFiles.js';
import { BaseHalfWorldReading, BaseHalfWorldVec3, IBaseHalfWorld, IBaseHalfWorldFileError } from './basehalfWorldFormat.js';
import { BASEHALF_WORLD_MOTION_MOST_GAPS, baseHalfWorldKeepPlaces, baseHalfWorldMotionWithin, findBaseHalfWorldMotion, IBaseHalfWorldMotionGap, IBaseHalfWorldMotionPair, IBaseHalfWorldMotionStanding, IBaseHalfWorldMotionWrong } from './basehalfWorldMotion.js';
import { baseHalfWorldMass, baseHalfWorldNameAt, baseHalfWorldNamedInterferences, baseHalfWorldNamedPairs } from './basehalfWorldReport.js';

/**
 * A world built at several values of one parameter, its poses, and what lies
 * between them (docs/specs/worlds.md, "Parts that move" and "Between the
 * poses"): what `check` with `vary` does. The command for agents prints it,
 * and the window's worker runs it for each joint of a world in its view, to
 * draw what it found on the joint's slider (D181), so that the person and the
 * agent check a motion the same way.
 */

/** A parameter built at several values from one to another, the ends with them. */
export interface IBaseHalfWorldVary {
	readonly name: string;
	readonly from: number;
	readonly to: number;
	readonly steps: number;
	/** How finely what lies between the poses is found, where the request says. */
	readonly within: number | undefined;
}

export interface IBaseHalfWorldVaryOptions {
	readonly vary: IBaseHalfWorldVary;
	/** The world as the file has it, with what was set from outside, as it was built. */
	readonly world: IBaseHalfWorld;
	readonly build: IBaseHalfWorldBuild;
	/** Whether the world is ok as the file has it. */
	readonly ok: boolean;
	readonly builder: BaseHalfWorldBuilder;
	/** The file read with what was set from outside and the parameter at a value. Reading is no build. */
	readonly read: (value: number) => BaseHalfWorldReading;
	/** The files the world uses, read for a world at a value: read again where the parameter is a size the world shares. */
	readonly usedAt: (world: IBaseHalfWorld, value: number) => Promise<IBaseHalfWorldUsedFiles | undefined>;
	/** The pairs whose gap is measured at every pose and searched between them. */
	readonly gaps?: readonly (readonly [string, string])[];
	/** Lists the pairs that come nearer than this at each pose, and searches the least of each. */
	readonly near?: number;
	/**
	 * Asks the least of every pair that moves to each other, as of a pair that
	 * `gaps` names; otherwise only a pass of such a pair is told. The view asks
	 * it, to show how near the parts that move pass (D181).
	 */
	readonly askMoving?: boolean;
	/** Writes each pose as the report of the command has it, with what the world weighs there; it takes a measure of the bodies. */
	readonly report?: boolean;
	/**
	 * Done before each build: the window's worker gives way to the view's own
	 * builds there, and stops a check that is no longer wanted by failing.
	 */
	readonly beforeBuild?: () => Promise<void>;
}

/** A pose as it was built. */
export interface IBaseHalfWorldVariedPose {
	readonly value: number;
	/** Whether the file could be read at the value. */
	readonly built: boolean;
	readonly ok: boolean;
	readonly wrong: IBaseHalfWorldMotionWrong;
	/** The pose as the report of the command has it, where that was asked. */
	readonly report?: object;
}

/** Where the world changes between two poses, with the part of a board named that meets another object. */
export interface IBaseHalfWorldVariedLimit {
	readonly value: number;
	readonly ok: 'until' | 'from';
	/** The value at which what is wrong was found, on the other side of `value`. */
	readonly wrongAt: number;
	readonly interferences: readonly { readonly a: string; readonly b: string }[];
	readonly failed: readonly string[];
}

/** The least gap of a pair along the way. */
export interface IBaseHalfWorldVariedLeast {
	/** The two, with the part of a board named where one is a board. */
	readonly a: string;
	readonly b: string;
	readonly distance: number;
	/** The value of the parameter it is least at. */
	readonly value: number;
	readonly from?: BaseHalfWorldVec3;
	readonly to?: BaseHalfWorldVec3;
	/** The pair as it was searched, by the names it was asked by. */
	readonly pair: IBaseHalfWorldMotionPair;
	/** The gap of the pair at each pose, in the order of the poses: nothing where it is not known. */
	readonly gaps: readonly (number | undefined)[];
}

export interface IBaseHalfWorldVaried {
	/** Whether the world is ok as the file has it, at every pose, and between the poses. */
	readonly ok: boolean;
	/** How finely the values between the poses are found. */
	readonly within: number;
	readonly poses: readonly IBaseHalfWorldVariedPose[];
	readonly limits: readonly IBaseHalfWorldVariedLimit[];
	readonly least: readonly IBaseHalfWorldVariedLeast[];
	/** How many builds the work between the poses took. */
	readonly builds: number;
	/** How many places the work left when its builds were spent. */
	readonly unrefined: number;
	/** How many pairs that move were not measured. */
	readonly unsearched: number;
}

/**
 * The world built at each value of the parameter, and what lies between the
 * poses. What does not change between two values is not built again. Fails
 * only where the engine or `beforeBuild` does.
 */
export async function varyBaseHalfWorld(options: IBaseHalfWorldVaryOptions): Promise<IBaseHalfWorldVaried> {
	const { vary, builder, world, build } = options;
	// The world at one value of the parameter: what does not change between two values is not built again. A size
	// the world shares is varied in the files it uses too, which are then read again for the value.
	const buildAt = async (value: number): Promise<{ readonly pose: IBaseHalfWorldBuild; readonly errors?: undefined } | { readonly pose?: undefined; readonly errors: readonly IBaseHalfWorldFileError[] }> => {
		const posed = options.read(value);
		if (!posed.world) {
			return { errors: posed.errors };
		}
		const used = await options.usedAt(posed.world, value);
		await options.beforeBuild?.();
		return { pose: builder.build(posed.world, used) };
	};
	// A gap is measured where the world has both things; one that has not is not measured there.
	const measured = (pose: IBaseHalfWorldBuild, a: string, b: string): IBaseHalfWorldMotionGap | undefined => {
		try {
			const found = builder.gap(pose, a, b);
			return { distance: found.distance, from: found.from, to: found.to };
		} catch (error) {
			if (error instanceof BaseHalfWorldGapError) {
				return undefined;
			}
			throw error;
		}
	};
	const values = Array.from({ length: vary.steps }, (_, index) => Number((vary.from + (vary.to - vary.from) * index / (vary.steps - 1)).toFixed(9)));
	const order = world.objects.map(object => object.name);
	// The objects that may stand otherwise at another value (docs/specs/worlds.md, "Between the poses"): those whose own
	// fields the parameter changes, and, where it is a size the world shares, every object from a file and every board.
	const forms = new Map<string, Set<string>>();
	for (const value of values) {
		for (const object of options.read(value).world?.objects ?? []) {
			forms.set(object.name, (forms.get(object.name) ?? new Set()).add(JSON.stringify(object)));
		}
	}
	const sharedVaried = world.sharedParameters?.has(vary.name) === true;
	const mayMove = new Set(world.objects.filter(object => (forms.get(object.name)?.size ?? 2) > 1 || (sharedVaried && (object.source !== undefined || object.board !== undefined))).map(object => object.name));
	// Each pair of which one may move is measured at every pose, unless `gaps` names the two whole objects.
	const namedWhole = (a: string, b: string) => (options.gaps ?? []).some(([one, other]) => (one === a && other === b) || (one === b && other === a));
	let moving = order.flatMap((a, at) => order.slice(at + 1).filter(b => (mayMove.has(a) || mayMove.has(b)) && !namedWhole(a, b)).map(b => ({ a, b })));
	let unsearched = 0;
	const poses: IBaseHalfWorldVariedPose[] = [];
	// What the search between the poses starts from: each pose as it was built.
	const seen: { readonly value: number; readonly built: boolean; readonly ok: boolean; readonly wrong: IBaseHalfWorldMotionWrong; readonly gaps: readonly (IBaseHalfWorldMotionGap | undefined)[]; readonly near: readonly IBaseHalfWorldNear[]; readonly moving: readonly (IBaseHalfWorldMotionGap | undefined)[] }[] = [];
	// The body of each object at each pose: one that is the same body at every pose does not move.
	const bodies = new Map<string, Set<number | undefined>>();
	// Where each object stands at each pose that built.
	const standings: Map<string, IBaseHalfWorldMotionStanding | undefined>[] = [];
	let everywhere = options.ok;
	for (const value of values) {
		const built = await buildAt(value);
		if (!built.pose) {
			everywhere = false;
			const wrong = { interferences: [], failed: built.errors.map(error => `${error.path}: ${error.message}`) };
			poses.push({ value, built: false, ok: false, wrong, ...(options.report ? { report: { [vary.name]: value, ok: false, errors: built.errors } } : {}) });
			seen.push({ value, built: false, ok: false, wrong, gaps: [], near: [], moving: [] });
			continue;
		}
		const pose = built.pose;
		for (const object of world.objects) {
			const body = pose.objects.find(each => each.name === object.name)?.body;
			bodies.set(object.name, (bodies.get(object.name) ?? new Set()).add(body));
		}
		standings.push(new Map(pose.objects.map(object => [object.name, builder.standing(object)])));
		// The pairs that may move are measured at most BASEHALF_WORLD_MOTION_MOST_GAPS times in all: those whose boxes come
		// nearest at the first pose that built, and the others are counted as not searched.
		if (standings.length === 1 && moving.length * vary.steps > BASEHALF_WORLD_MOTION_MOST_GAPS) {
			const box = (name: string) => pose.objects.find(object => object.name === name)?.bounds;
			const apart = ({ a, b }: { readonly a: string; readonly b: string }) => {
				const one = box(a), other = box(b);
				return one && other ? Math.hypot(...[0, 1, 2].map(axis => Math.max(0, one.min[axis] - other.max[axis], other.min[axis] - one.max[axis]))) : Infinity;
			};
			const kept = Math.floor(BASEHALF_WORLD_MOTION_MOST_GAPS / vary.steps);
			const nearest = new Set([...moving].sort((one, other) => apart(one) - apart(other)).slice(0, kept));
			unsearched = moving.length - kept;
			moving = moving.filter(pair => nearest.has(pair));
		}
		const found = builder.interferences(pose);
		const failed = baseHalfWorldFailed(pose);
		const ok = pose.ok && found.length === 0;
		everywhere = everywhere && ok;
		const near = options.near !== undefined ? builder.near(pose, options.near) : [];
		const gaps = (options.gaps ?? []).map(([a, b]) => measured(pose, a, b));
		const wrong = { interferences: found.map(({ a, b }) => ({ a, b })), failed };
		seen.push({ value, built: true, ok, wrong, gaps, near, moving: moving.map(({ a, b }) => measured(pose, a, b)) });
		poses.push({
			value, built: true, ok, wrong,
			...(options.report ? {
				report: {
					[vary.name]: value, ok, interferences: baseHalfWorldNamedInterferences(pose, builder, found).map(pair => ({ a: pair.a, b: pair.b, volume: Number(pair.volume.toPrecision(4)) })),
					// The middle of the world's mass moves with a part that moves.
					...baseHalfWorldMass(pose, builder),
					...(options.near !== undefined ? { near: near.map(pair => ({ a: pair.a, b: pair.b, distance: Math.round(pair.distance * 1e4) / 1e4 })) } : {}),
					// A gap that the pose has not both things for is left out of that pose.
					...(options.gaps ? { gaps: options.gaps.flatMap(([a, b], at) => gaps[at] ? [{ a, b, distance: Math.round(gaps[at].distance * 1e4) / 1e4 }] : []) } : {}),
					...(failed.length > 0 ? { failed } : {})
				}
			} : {})
		});
	}
	// What lies between the poses (docs/specs/worlds.md, "Between the poses"): the pairs whose least is asked are those
	// of `gaps`, and the pairs of objects that a pose lists as near, in the order of the file, each once; every other
	// pair that moves to each other is searched for a pass alone, or for its least too where that is asked.
	const listed = [...new Map(seen.flatMap(pose => pose.near).map(pair => [`${pair.a}\n${pair.b}`, pair])).values()]
		.sort((one, other) => order.indexOf(one.a) - order.indexOf(other.a) || order.indexOf(one.b) - order.indexOf(other.b))
		.filter(pair => !namedWhole(pair.a, pair.b));
	const objectOf = (name: string) => name.split('.')[0];
	const moves = (name: string) => (bodies.get(objectOf(name))?.size ?? 2) !== 1 || bodies.get(objectOf(name))!.has(undefined);
	const gapsAt = (index: number) => seen.map(pose => pose.gaps[index]);
	// A measured pair of which neither moves, or whose two move together, is no pair that moves.
	const movingAt = new Map<string, number>();
	moving.forEach(({ a, b }, at) => {
		if ((moves(a) || moves(b)) && !baseHalfWorldKeepPlaces(standings, a, b)) {
			movingAt.set(`${a}\n${b}`, at);
		}
	});
	const sampled = (a: string, b: string) => movingAt.get(`${a}\n${b}`);
	const pairs: IBaseHalfWorldMotionPair[] = [
		...(options.gaps ?? []).map(([a, b], index) => ({
			a, b,
			// Two faces of one object are as far apart all the way where they are so at every pose: the object only moves.
			still: (!moves(a) && !moves(b)) || (objectOf(a) === objectOf(b) && gapsAt(index).every(gap => gap !== undefined && Math.abs(gap.distance - gapsAt(index)[0]!.distance) <= 1e-6))
		})),
		...listed.map(pair => ({ a: pair.a, b: pair.b, still: sampled(pair.a, pair.b) === undefined && !moves(pair.a) && !moves(pair.b) })),
		...moving.filter(pair => sampled(pair.a, pair.b) !== undefined && !listed.some(each => each.a === pair.a && each.b === pair.b)).map(pair => ({ a: pair.a, b: pair.b, still: false, ...(options.askMoving ? {} : { asked: false }) }))
	];
	const within = vary.within ?? baseHalfWorldMotionWithin(vary.from, vary.to);
	// At a value where the file cannot be read, nothing is known of a pair. A pair of `gaps` was measured at the
	// pose, and so was a pair that moves. A pair of objects that a pose does not list is at least as far apart as
	// was asked, unless the two share space.
	const gapAt = (pose: typeof seen[number], pair: IBaseHalfWorldMotionPair, index: number): IBaseHalfWorldMotionGap | number | undefined => {
		const at = sampled(pair.a, pair.b);
		if (!pose.built) {
			return undefined;
		}
		if (index < (options.gaps ?? []).length) {
			return pose.gaps[index];
		}
		if (at !== undefined) {
			return pose.moving[at];
		}
		return pose.near.find(each => each.a === pair.a && each.b === pair.b)?.distance
			?? (pose.wrong.interferences.some(each => each.a === pair.a && each.b === pair.b) ? 0 : options.near!);
	};
	const motion = await findBaseHalfWorldMotion({
		within,
		pairs,
		poses: seen.map(pose => ({ value: pose.value, ok: pose.ok, wrong: pose.wrong, gaps: pairs.map((pair, index) => gapAt(pose, pair, index)) }))
	}, async (value, ask) => {
		const built = await buildAt(value);
		if (!built.pose) {
			return { ...(ask.ok ? { ok: false, wrong: { interferences: [], failed: built.errors.map(error => `${error.path}: ${error.message}`) } } : {}), gaps: ask.gaps.map(() => undefined) };
		}
		const pose = built.pose;
		const interferences = ask.ok ? builder.interferences(pose) : [];
		return {
			...(ask.ok ? { ok: pose.ok && interferences.length === 0, wrong: { interferences: interferences.map(({ a, b }) => ({ a, b })), failed: baseHalfWorldFailed(pose) } } : {}),
			gaps: ask.gaps.map(({ a, b }) => measured(pose, a, b))
		};
	});
	// Where one of two objects is a board, the report names the step of its solid that meets the other (D176): for a
	// limit, at the value where what is wrong was found, and for a least, at its value by the point on the board.
	const boards = new Set([...world.objects, ...build.objects].filter(object => object.board !== undefined).map(object => object.name));
	const hasBoard = (names: readonly string[]) => names.some(name => boards.has(name));
	const limits: IBaseHalfWorldVariedLimit[] = [];
	for (const limit of motion.limits) {
		let interferences: readonly { readonly a: string; readonly b: string }[] = limit.wrong.interferences;
		if (hasBoard(interferences.flatMap(({ a, b }) => [a, b]))) {
			const built = await buildAt(limit.wrongAt);
			interferences = built.pose ? baseHalfWorldNamedPairs(built.pose, builder, interferences) : interferences;
		}
		limits.push({ value: limit.value, ok: limit.ok, wrongAt: limit.wrongAt, interferences, failed: limit.wrong.failed });
	}
	const least: IBaseHalfWorldVariedLeast[] = [];
	for (const each of motion.least) {
		const pair = pairs[each.pair];
		let { a, b } = pair;
		if (each.gap && hasBoard([a, b])) {
			const built = await buildAt(each.value);
			if (built.pose) {
				[a, b] = [baseHalfWorldNameAt(built.pose, builder, a, each.gap.from), baseHalfWorldNameAt(built.pose, builder, b, each.gap.to)];
			}
		}
		const gaps = seen.map(pose => {
			const gap = gapAt(pose, pair, each.pair);
			return typeof gap === 'object' ? gap.distance : gap;
		});
		least.push({ a, b, distance: each.distance, value: each.value, ...(each.gap ? { from: each.gap.from, to: each.gap.to } : {}), pair, gaps });
	}
	return { ok: everywhere && motion.passes === 0, within, poses, limits, least, builds: motion.builds, unrefined: motion.unrefined, unsearched };
}

/**
 * What is wrong with a built world besides the space objects share, in the
 * words of the view's strip: the objects that could not be built, the steps
 * that failed, and the bodies that are not one closed solid or are in pieces.
 */
export function baseHalfWorldFailed(build: IBaseHalfWorldBuild): string[] {
	return build.objects.flatMap(object => [
		...(object.error ? [`${object.name}: ${object.error}`] : []),
		...object.steps.filter(step => step.state === 'failed').map(step => `${object.name}: ${step.name}: ${step.error}`),
		...(object.bounds && !object.bounds.closed ? [`${object.name}: The body is not one closed solid.`] : []),
		...(object.bounds?.closed && object.bounds.pieces > 1 ? [`${object.name}: The body is in ${object.bounds.pieces} pieces that do not touch.`] : [])
	]);
}
