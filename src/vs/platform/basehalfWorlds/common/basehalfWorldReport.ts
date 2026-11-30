/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfWorldBuilder, BaseHalfWorldGapError, IBaseHalfWorldBuild, IBaseHalfWorldGapFound, IBaseHalfWorldInterference, IBaseHalfWorldNear } from './basehalfWorldBuilder.js';
import { BaseHalfWorldVec3 } from './basehalfWorldFormat.js';

/**
 * What the command for agents prints of a built world (docs/specs/worlds.md,
 * "The command for agents"): the report of a check, what the world weighs,
 * and the names a report gives what meets: where one of two objects is a
 * board, the step of the board's solid, `pcb.J2` (D176).
 */

/** What a build says, as the command for agents prints it. */
export interface IBaseHalfWorldReport {
	/** Whether every step built, every body is one closed solid in one piece, and no two objects share space. */
	readonly ok: boolean;
	readonly objects: readonly object[];
	readonly interferences: readonly IBaseHalfWorldInterference[];
	/** What the objects that have a density or a mass weigh together, in grams, the middle of their mass, and the objects that have neither. */
	readonly mass?: { readonly grams: number; readonly centre: readonly number[]; readonly unweighed?: readonly string[] };
	/** The pairs that come nearer than was asked, when it was asked. */
	readonly near?: readonly IBaseHalfWorldNear[];
	/** The distances that were asked for, each with the two points it lies between. */
	readonly gaps?: readonly IBaseHalfWorldGapFound[];
	/** The walls thinner than was asked, object by object, when it was asked. */
	readonly thin?: readonly { readonly object: string; readonly between: readonly [string, string]; readonly thickness: number; readonly at: BaseHalfWorldVec3; readonly thinWalls?: number }[];
}

/** What a report is asked to say beyond what it always says. */
export interface IBaseHalfWorldReportOptions {
	/** Lists the pairs of objects whose surfaces come nearer than this, in millimetres. */
	readonly near?: number;
	/** Gives the object of this name the list of its faces. */
	readonly faces?: string;
	/** Measures the least distance between each of these pairs of named things. */
	readonly gaps?: readonly (readonly [string, string])[];
	/** Lists the walls of each object that are thinner than this, in millimetres. */
	readonly thin?: number;
}

/** The most thin walls of one object a report lists. */
const THIN_MOST = 20;

/**
 * What the world weighs, where a file says what an object's stuff weighs
 * (docs/specs/worlds.md, "What a world weighs"): the grams of the objects
 * that have a density, the middle of their mass together, and the objects
 * that have none.
 */
export function baseHalfWorldMass(build: IBaseHalfWorldBuild, builder: BaseHalfWorldBuilder, round: (value: number) => number = value => Math.round(value * 1e4) / 1e4 + 0): { readonly mass?: { readonly grams: number; readonly centre: readonly number[]; readonly unweighed?: readonly string[] } } {
	let grams = 0;
	const moment = [0, 0, 0];
	const unweighed: string[] = [];
	let weighed = 0;
	for (const object of build.objects) {
		const measure = object.bounds?.closed ? builder.measure(object) : undefined;
		// An object weighs its `mass` where its file gives one, and else its volume at its density (D195).
		if (!measure || (object.density === undefined && object.mass === undefined)) {
			unweighed.push(object.name);
			continue;
		}
		const mass = object.mass ?? measure.volume * object.density! / 1000;
		weighed++;
		grams += mass;
		for (let axis = 0; axis < 3; axis++) {
			moment[axis] += mass * measure.centre[axis];
		}
	}
	if (weighed === 0 || grams <= 0) {
		return {};
	}
	return { mass: { grams: round(grams), centre: moment.map(each => round(each / grams)), ...(unweighed.length > 0 ? { unweighed } : {}) } };
}

/**
 * The pairs of objects that share space as a report lists them
 * (docs/specs/worlds.md, "Objects that share space"): a pair of which one is
 * a board is an entry for each step of the board's solid that shares the
 * space, named after the object and a dot (`pcb.J2`), with the volume that
 * step shares. A pair of which neither is a board is as it was found.
 */
export function baseHalfWorldNamedInterferences(build: IBaseHalfWorldBuild, builder: BaseHalfWorldBuilder, interferences: readonly IBaseHalfWorldInterference[]): IBaseHalfWorldInterference[] {
	return interferences.flatMap(pair => {
		const shares = builder.boardShares(build, pair);
		return shares && shares.length > 0 ? shares : [pair];
	});
}

/**
 * A name of a pair as a report gives it, with the point of the gap that lies
 * on that thing (docs/specs/worlds.md, "Between the poses"): a name that is
 * a whole board is the board and the step whose face the point lies on; any
 * other name is as it was given.
 */
export function baseHalfWorldNameAt(build: IBaseHalfWorldBuild, builder: BaseHalfWorldBuilder, name: string, point: BaseHalfWorldVec3): string {
	const object = name.includes('.') ? undefined : build.objects.find(candidate => candidate.name === name);
	const step = object?.board !== undefined ? builder.stepAt(object, point) : undefined;
	return step === undefined ? name : `${name}.${step}`;
}

/**
 * The pairs of objects that are wrong at a value, as a limit names them
 * (docs/specs/worlds.md, "Between the poses"): a pair of which one is a board
 * is each step of it that shares space with the other there, and where the
 * two only touch, the step whose face the point of touch lies on. Each name
 * once, in the order the pairs were given.
 */
export function baseHalfWorldNamedPairs(build: IBaseHalfWorldBuild, builder: BaseHalfWorldBuilder, pairs: readonly { readonly a: string; readonly b: string }[]): { readonly a: string; readonly b: string }[] {
	const named = pairs.flatMap(pair => {
		const shares = builder.boardShares(build, pair);
		if (shares === undefined) {
			return [pair];
		}
		if (shares.length > 0) {
			return shares.map(({ a, b }) => ({ a, b }));
		}
		try {
			const touch = builder.gap(build, pair.a, pair.b);
			return [{ a: baseHalfWorldNameAt(build, builder, pair.a, touch.from), b: baseHalfWorldNameAt(build, builder, pair.b, touch.to) }];
		} catch (error) {
			if (error instanceof BaseHalfWorldGapError) {
				return [pair];
			}
			throw error;
		}
	});
	return [...new Map(named.map(pair => [`${pair.a}\n${pair.b}`, pair])).values()];
}

/** The report of a build, with the measures of each body and the objects that share space. */
export function baseHalfWorldReport(build: IBaseHalfWorldBuild, builder: BaseHalfWorldBuilder, options: IBaseHalfWorldReportOptions = {}): IBaseHalfWorldReport {
	const round = (value: number) => Math.round(value * 1e4) / 1e4 + 0;
	// A direction is written with six decimals, so that what is worked out from it is true to the fourth of a length.
	const fine = (value: number) => Math.round(value * 1e6) / 1e6 + 0;
	// A measure is true to a millionth of itself, so it is printed with the seven figures that are.
	const measured = (value: number) => Number(value.toPrecision(7));
	const interferences = baseHalfWorldNamedInterferences(build, builder, builder.interferences(build)).map(pair => ({ a: pair.a, b: pair.b, volume: Number(pair.volume.toPrecision(4)) }));
	return {
		ok: build.ok && interferences.length === 0,
		objects: build.objects.map(object => {
			const measure = builder.measure(object);
			return {
				name: object.name,
				...(object.from ? { file: object.from.file, object: object.from.object } : {}),
				...(object.board !== undefined ? { board: object.board } : {}),
				...(object.fastener !== undefined ? { fastener: object.fastener } : {}),
				...(object.error ? { error: object.error } : {}),
				// A hole made by what goes in it says the sizes it got.
				steps: object.steps.map(step => ({ name: step.name, state: step.state, ...(step.state === 'failed' ? { error: step.error } : {}), ...(step.hole ? { hole: step.hole } : {}) })),
				...(object.bounds && measure ? {
					volume: measured(measure.volume),
					area: measured(measure.area),
					// The middle of its mass, and what it weighs where a file says what its stuff weighs.
					...(object.bounds.closed ? { centre: measure.centre.map(round) } : {}),
					...(object.bounds.closed && (object.mass !== undefined || object.density !== undefined) ? { mass: round(object.mass ?? measure.volume * object.density! / 1000) } : {}),
					box: { min: object.bounds.min.map(round), max: object.bounds.max.map(round) },
					faces: object.faces.length,
					closed: object.bounds.closed,
					pieces: object.bounds.pieces
				} : {}),
				...(options.faces === object.name ? {
					faceList: builder.faceList(object).map(face => ({
						names: face.names, kind: face.kind, at: face.at.map(round),
						...(face.normal ? { normal: face.normal.map(fine) } : {}),
						...(face.axis ? { axis: { at: face.axis.at.map(round), along: face.axis.along.map(fine) } } : {}),
						...(face.center ? { center: face.center.map(round) } : {}),
						...(face.radius !== undefined ? { radius: round(face.radius) } : {}),
						...(face.grows !== undefined ? { grows: fine(face.grows) } : {}),
						...(face.tube !== undefined ? { tube: round(face.tube) } : {})
					}))
				} : {})
			};
		}),
		interferences,
		...baseHalfWorldMass(build, builder, round),
		...(options.thin !== undefined ? {
			thin: build.objects.flatMap(object => {
				const walls = object.body !== undefined ? builder.thin(object, options.thin!) : [];
				return walls.slice(0, THIN_MOST).map((wall, index) => ({
					object: object.name, between: wall.between, thickness: round(wall.thickness), at: wall.at.map(round) as unknown as BaseHalfWorldVec3,
					...(index === 0 && walls.length > THIN_MOST ? { thinWalls: walls.length } : {})
				}));
			})
		} : {}),
		...(options.near !== undefined ? { near: builder.near(build, options.near).map(pair => ({ a: pair.a, b: pair.b, distance: round(pair.distance) })) } : {}),
		...(options.gaps ? { gaps: options.gaps.map(([a, b]) => { const found = builder.gap(build, a, b); return { a, b, distance: round(found.distance), from: found.from.map(round) as unknown as BaseHalfWorldVec3, to: found.to.map(round) as unknown as BaseHalfWorldVec3 }; }) } : {})
	};
}
