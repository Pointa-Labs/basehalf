/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfWorldVec3, IBaseHalfWorld } from './basehalfWorldFormat.js';

/**
 * A person's hand on a running world (docs/specs/world-running.md, "A
 * person's hand", D210): what a person does over time, given by the
 * request and not worked out. The hand is outside the machine: on a joint
 * it is a grip that moves along the path the person means with no more than
 * a person's force, and on an object a force a person gives at a point.
 * This module reads the request's `hand`, holds the typical figures of a
 * finger and of a hand, and works out a grip's path; the physics holds the
 * grip as the solver's motor of the joint, and the run of a world says what
 * each action did. It knows no board.
 */

/**
 * A person's strength, the force a hand gives at the point where it holds,
 * in newtons, where an action gives none (D210): on a slide this force, and
 * on a hinge this force times the point's distance from the axis. It is what
 * nearly every adult gives with a fingertip, and with a hand in any
 * direction. The tip pinch of the 5th percentile man, thumb tip to index
 * finger, is 60 N in a momentary hold (MIL-STD-1472G, Figure 23, p. 80), and
 * the standard takes two thirds of each of its figures for women (5.1.4.3.2,
 * p. 80): 40 N. With the arm forward, the same man's preferred arm gives
 * 62 N in its weakest directions, up and outward (Figure 23), two thirds of
 * which is 41 N.
 */
export const BASEHALF_WORLD_HAND_FORCE = 40;
/**
 * The most a push button pressed by one finger should resist, in newtons: a
 * rule of a control's design, not a person's strength, by the U.S. Federal
 * Aviation Administration's Human Factors Design Standard (HFDS 2003,
 * chapter 6, Exhibit 6.1.5.8.1, p. 6-34). A finger that holds a control's key
 * at the end of its travel with more is said in the report's notes (D210).
 */
export const BASEHALF_WORLD_PUSH_BUTTON_MOST = 11;
/** How far off its path a grip gives its most: on a slide in metres, a tenth of a millimetre; on a hinge in radians, a tenth of a degree. */
export const BASEHALF_WORLD_HAND_GIVE_SLIDE = 1e-4;
export const BASEHALF_WORLD_HAND_GIVE_HINGE = 0.1 * Math.PI / 180;
/** A grip that has stood within its give for this long, in seconds, while it pushed with its most and short of its target, is held: stalled. */
export const BASEHALF_WORLD_HAND_STALL = 0.2;

/** A person's most on a joint where an action gives none: the force of `BASEHALF_WORLD_HAND_FORCE` on a slide, and on a hinge that force times the reach, in millimetres, of the point where the hand holds it, in newton-metres. */
export function baseHalfWorldHandMost(reach: number | undefined): number {
	return reach === undefined ? BASEHALF_WORLD_HAND_FORCE : BASEHALF_WORLD_HAND_FORCE * reach / 1000;
}

/** What a person's most is said as in the report: on a slide its force, and on a hinge its force at the reach where the hand holds, in millimetres, and the torque that gives. */
export function baseHalfWorldHandTypical(reach: number | undefined): string {
	const figure = (value: number) => Number(value.toPrecision(3)) + 0;
	return reach === undefined ? `a person's ${BASEHALF_WORLD_HAND_FORCE} N`
		: `a person's ${BASEHALF_WORLD_HAND_FORCE} N at ${figure(reach)} mm from the axis, ${figure(baseHalfWorldHandMost(reach))} N·m`;
}

/** An action of the hand as the request gives it (docs/specs/world-running.md, "A person's hand"). */
export interface IBaseHalfWorldHandAction {
	/** Its place in the request's `hand`. */
	readonly index: number;
	readonly at: number;
	/** How long the hand stays on, from `at`; until its next action on the same joint or object, or the end of the run, where it gives none. */
	readonly for?: number;
	/** A joint the hand moves: to `to`, or by `by`, along a path of `in` seconds. */
	readonly move?: string;
	readonly to?: number;
	readonly by?: number;
	readonly in?: number;
	/** A joint the hand holds where it stands. */
	readonly hold?: string;
	/** A joint or an object the hand lets go of. */
	readonly release?: string;
	/** An object the hand pushes with `force`, in newtons along the world's directions, at `point` of the object's own coordinates. */
	readonly push?: string;
	readonly force?: BaseHalfWorldVec3;
	/**
	 * Of a push, the point of the object it pushes at, in the object's own
	 * coordinates. Of a move or a hold, where the hand holds the joint's body
	 * (D210): a point of the world, in millimetres, as the world file places
	 * the objects at the run's start; unless given, the body's point farthest
	 * from a hinge's axis.
	 */
	readonly point?: BaseHalfWorldVec3;
	/** The most force (a slide) or torque (a hinge) the grip gives. */
	readonly most?: number;
}

/** The fields of an action of the hand. */
const FIELDS = ['at', 'for', 'move', 'to', 'by', 'in', 'hold', 'release', 'push', 'force', 'point', 'most'];
/** The fields each kind of action takes beside `at`. */
const KINDS: Readonly<Record<'move' | 'hold' | 'release' | 'push', readonly string[]>> = {
	move: ['to', 'by', 'in', 'point', 'most', 'for'],
	hold: ['point', 'most', 'for'],
	release: [],
	push: ['force', 'point', 'for']
};

const EXAMPLE = '[{"at": 0.2, "move": "knob", "by": 360, "in": 1}, {"at": 2, "hold": "lid", "for": 1}, {"at": 1, "push": "box", "point": [0, 0, 10], "force": [0, 2, 0], "for": 0.5}]';

function isVector(value: unknown): value is BaseHalfWorldVec3 {
	return Array.isArray(value) && value.length === 3 && value.every(each => typeof each === 'number' && Number.isFinite(each));
}

/**
 * Reads the request's `hand` against the world it runs (D210): each action
 * one of `move`, `hold`, `release`, and `push`, with the fields it takes, its
 * joint a parameter of the world's own file and its object one of the
 * file's. What the physics alone can say, a joint that an actuator drives,
 * is said when the world runs. Answers the actions, or the words of what is
 * wrong.
 */
export function readBaseHalfWorldHand(field: unknown, time: number, world: IBaseHalfWorld): { readonly hand: readonly IBaseHalfWorldHandAction[]; readonly problem?: undefined } | { readonly hand?: undefined; readonly problem: string } {
	if (field === undefined) {
		return { hand: [] };
	}
	if (!Array.isArray(field)) {
		return { problem: `"hand" is a list of what a person does over the run, each action a "move", a "hold", a "release", or a "push" at a time: ${EXAMPLE}.` };
	}
	const parameters = [...world.parameters.keys()].filter(name => !world.sharedParameters?.has(name));
	const objects = world.objects.map(object => object.name);
	const joints = `the world's own parameters are ${parameters.map(name => `"${name}"`).join(', ') || 'none'}`;
	const hand: IBaseHalfWorldHandAction[] = [];
	for (const [index, one] of field.entries()) {
		const at = `hand[${index}]`;
		if (typeof one !== 'object' || one === null || Array.isArray(one)) {
			return { problem: `${at} is an action in braces: ${EXAMPLE}.` };
		}
		const entry = one as Record<string, unknown>;
		const unknown = Object.keys(entry).find(key => !FIELDS.includes(key));
		if (unknown !== undefined) {
			return { problem: `${at}: "${unknown}" is no field of an action of the hand. Its fields are ${FIELDS.map(key => `"${key}"`).join(', ')}.` };
		}
		const kinds = (Object.keys(KINDS) as (keyof typeof KINDS)[]).filter(kind => entry[kind] !== undefined);
		if (kinds.length !== 1) {
			return { problem: `${at} is one action: a "move" of a joint to "to" or by "by" in "in" seconds, a "hold" of a joint where it stands, a "release" of a joint or an object, or a "push" of an object with a "force" at a "point"; it gives ${kinds.length === 0 ? 'none of them' : kinds.map(kind => `"${kind}"`).join(' and ')}.` };
		}
		const kind = kinds[0];
		const stray = Object.keys(entry).find(key => key !== 'at' && key !== kind && !KINDS[kind].includes(key));
		if (stray !== undefined) {
			return { problem: `${at}: "${stray}" does not go with a "${kind}"${KINDS[kind].length > 0 ? `, which takes ${KINDS[kind].map(key => `"${key}"`).join(', ')}` : ', which takes nothing beside "at"'}.` };
		}
		const when = entry['at'];
		if (typeof when !== 'number' || !(when >= 0) || !(when < time)) {
			return { problem: `${at}: "at" is when the hand acts, in seconds, from 0 to before the end of the run of ${time} s.` };
		}
		const name = entry[kind];
		if (typeof name !== 'string') {
			return { problem: `${at}: "${kind}" names ${kind === 'push' ? 'an object of the world\'s own file' : kind === 'release' ? 'a joint or an object of the world\'s own file' : 'a joint of the world\'s own file'}, in quotes.` };
		}
		if (kind === 'push' && !objects.includes(name)) {
			return { problem: `${at}: "${name}" is no object of the world's own file, which the hand pushes; its objects are ${objects.map(each => `"${each}"`).join(', ')}.` };
		}
		if ((kind === 'move' || kind === 'hold') && !parameters.includes(name)) {
			return { problem: `${at}: "${name}" is no parameter of the world's own file, which the hand ${kind === 'move' ? 'moves' : 'holds'} as a joint; ${joints}.` };
		}
		if (kind === 'release' && !parameters.includes(name) && !objects.includes(name)) {
			return { problem: `${at}: "${name}" is neither a joint nor an object of the world's own file, which the hand lets go of; ${joints}.` };
		}
		const number = (key: string, positive: boolean): number | undefined | string => {
			const value = entry[key];
			if (value === undefined) {
				return undefined;
			}
			if (typeof value !== 'number' || !Number.isFinite(value) || (positive ? !(value > 0) : !(value >= 0))) {
				return `${at}: "${key}" is ${key === 'in' ? 'the seconds the hand takes along its path, 0 or more' : key === 'for' ? 'how long the hand stays on, in seconds, more than 0' : 'the most force, in newtons, the hand gives a slide, or the most torque, in newton-metres, it gives a hinge, more than 0'}.`;
			}
			return value;
		};
		const holds = number('for', true), takes = number('in', false), most = number('most', true);
		for (const value of [holds, takes, most]) {
			if (typeof value === 'string') {
				return { problem: value };
			}
		}
		if (kind === 'move') {
			const to = entry['to'], by = entry['by'];
			if ((to === undefined) === (by === undefined)) {
				return { problem: `${at}: a "move" gives one of "to", the value the hand takes the joint to, and "by", how far it takes it, in the joint's own unit.` };
			}
			const value = to ?? by;
			if (typeof value !== 'number' || !Number.isFinite(value)) {
				return { problem: `${at}: "${to !== undefined ? 'to' : 'by'}" is a number in the joint's own unit.` };
			}
		}
		if (kind === 'push') {
			if (!isVector(entry['force'])) {
				return { problem: `${at}: a "push" gives its "force", three numbers in newtons along the world's directions, as [0, 2, 0].` };
			}
			if (entry['point'] !== undefined && !isVector(entry['point'])) {
				return { problem: `${at}: "point" is the point of the object the hand pushes at, three numbers in its own coordinates, [0, 0, 0] unless given.` };
			}
		} else if (entry['point'] !== undefined && !isVector(entry['point'])) {
			return { problem: `${at}: "point" is where the hand holds the joint's body, three numbers in millimetres of the world as the file places the objects at the start, as [55, 0, 3]; unless given, a hinge's body is held at its point farthest from the axis.` };
		}
		hand.push({
			index, at: when, ...holds !== undefined ? { for: holds as number } : {}, [kind]: name,
			...typeof entry['to'] === 'number' ? { to: entry['to'] } : {}, ...typeof entry['by'] === 'number' ? { by: entry['by'] } : {},
			...takes !== undefined ? { in: takes as number } : {}, ...most !== undefined ? { most: most as number } : {},
			...isVector(entry['force']) ? { force: entry['force'] } : {}, ...isVector(entry['point']) ? { point: entry['point'] } : {}
		});
	}
	return { hand };
}

/** The parameters the hand moves or holds, which are joints of the run as a drive's are (D210). */
export function baseHalfWorldHandJoints(hand: readonly IBaseHalfWorldHandAction[]): readonly string[] {
	return [...new Set(hand.flatMap(action => action.move !== undefined ? [action.move] : action.hold !== undefined ? [action.hold] : []))];
}

/**
 * Where a grip's path is at a time, and how fast it goes, in the joint's own
 * unit: from `start` at `at` to `to` over `take` seconds along the path of
 * least jerk, as a person's hand moves from one place to another (Flash and
 * Hogan, "The coordination of arm movements", J. Neurosci. 5(7), 1985):
 * start + (to - start)(10 s^3 - 15 s^4 + 6 s^5) at the share s of its time, which
 * sets off and comes to rest with no speed and no acceleration, and passes
 * half the way at half the time; at `to` from then on, and with no time at
 * `to` at once.
 */
export function baseHalfWorldHandPath(start: number, to: number, at: number, take: number, time: number): { readonly value: number; readonly speed: number } {
	if (!(take > 0) || time >= at + take) {
		return { value: to, speed: 0 };
	}
	const s = Math.max(0, (time - at) / take);
	return { value: start + (to - start) * s * s * s * (10 - 15 * s + 6 * s * s), speed: (to - start) / take * 30 * s * s * (1 - s) * (1 - s) };
}
