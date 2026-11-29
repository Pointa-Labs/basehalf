/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BASEHALF_WORLD_HOLE_REACH, BaseHalfWorldClearanceSeries, BaseHalfWorldFastener, BaseHalfWorldHoleKind, BaseHalfWorldStep, BaseHalfWorldThread, BaseHalfWorldVec2, BaseHalfWorldVec3, IBaseHalfWorldHoleNamed, IBaseHalfWorldHoleStep, IBaseHalfWorldPlane } from './basehalfWorldFormat.js';

/**
 * Holes by what goes in them and fasteners by their standards
 * (docs/specs/worlds.md, "Holes by what goes in them" and "Fasteners",
 * D178): the figures of the standards and of the makers, the names of
 * fasteners, and the steps that make a fastener's body. The figures were
 * written from what the author knows of each document, and the
 * specification lists them to be held against the documents.
 */

export const BASEHALF_WORLD_HOLE_KINDS: readonly BaseHalfWorldHoleKind[] = ['clearance', 'tap', 'pilot', 'insert'];

export const BASEHALF_WORLD_CLEARANCE_SERIES: readonly BaseHalfWorldClearanceSeries[] = ['fine', 'medium', 'coarse'];

interface IHead {
	/** The head's diameter: of a cap screw `dk` max, of a countersunk screw `dk` theoretical max, at its top. */
	readonly diameter: number;
	/** `k` max. */
	readonly height: number;
	/** The socket across its flats, `s`, and its least depth, `t` min. */
	readonly socket: number;
	readonly depth: number;
	/** The least and the greatest length the standard gives the thread, both of them among `SCREW_LENGTHS`. */
	readonly lengths: readonly [number, number];
}

interface IThreadFigures {
	readonly diameter: number;
	readonly pitch: number;
	/** ISO 273. */
	readonly clearance: Readonly<Record<BaseHalfWorldClearanceSeries, number>>;
	/** The diameter less the pitch, to a drill of the usual sizes: 6.8 for M8. */
	readonly tap: number;
	/** 0.8 of the diameter, a maker's recommendation. */
	readonly pilot: number;
	/** A maker's heat-set insert: the hole and the insert's length. */
	readonly insert: { readonly hole: number; readonly length: number } | undefined;
	/** DIN 974-1, row 1, and the head's height and 0.4, or 0.6 from M8. */
	readonly counterbore: { readonly diameter: number; readonly depth: number };
	/** ISO 4762. */
	readonly capScrew: IHead;
	/** ISO 10642, from M3. */
	readonly countersunk: IHead | undefined;
	/** ISO 4032: across the flats, `s`, and the height, `m` max. */
	readonly nut: { readonly across: number; readonly height: number };
	/** ISO 7089: `d1` min, `d2` max, and `h`. */
	readonly washer: { readonly hole: number; readonly outside: number; readonly thickness: number };
}

/** The figures of each thread, in millimetres (the tables of docs/specs/worlds.md, "Holes by what goes in them" and "Fasteners"). */
const THREADS: Readonly<Record<BaseHalfWorldThread, IThreadFigures>> = {
	'M1.6': {
		diameter: 1.6, pitch: 0.35, clearance: { fine: 1.7, medium: 1.8, coarse: 2 }, tap: 1.25, pilot: 1.28, insert: undefined,
		counterbore: { diameter: 3.5, depth: 2 }, capScrew: { diameter: 3, height: 1.6, socket: 1.5, depth: 0.7, lengths: [2.5, 16] }, countersunk: undefined,
		nut: { across: 3.2, height: 1.3 }, washer: { hole: 1.7, outside: 4, thickness: 0.3 }
	},
	'M2': {
		diameter: 2, pitch: 0.4, clearance: { fine: 2.2, medium: 2.4, coarse: 2.6 }, tap: 1.6, pilot: 1.6, insert: { hole: 3.2, length: 3 },
		counterbore: { diameter: 4.4, depth: 2.4 }, capScrew: { diameter: 3.8, height: 2, socket: 1.5, depth: 1, lengths: [3, 20] }, countersunk: undefined,
		nut: { across: 4, height: 1.6 }, washer: { hole: 2.2, outside: 5, thickness: 0.3 }
	},
	'M2.5': {
		diameter: 2.5, pitch: 0.45, clearance: { fine: 2.7, medium: 2.9, coarse: 3.1 }, tap: 2.05, pilot: 2, insert: { hole: 3.6, length: 4 },
		counterbore: { diameter: 5.5, depth: 2.9 }, capScrew: { diameter: 4.5, height: 2.5, socket: 2, depth: 1.1, lengths: [4, 25] }, countersunk: undefined,
		nut: { across: 5, height: 2 }, washer: { hole: 2.7, outside: 6, thickness: 0.5 }
	},
	'M3': {
		diameter: 3, pitch: 0.5, clearance: { fine: 3.2, medium: 3.4, coarse: 3.6 }, tap: 2.5, pilot: 2.4, insert: { hole: 4, length: 5.7 },
		counterbore: { diameter: 6.5, depth: 3.4 }, capScrew: { diameter: 5.5, height: 3, socket: 2.5, depth: 1.3, lengths: [5, 30] },
		countersunk: { diameter: 6.72, height: 1.86, socket: 2, depth: 1.1, lengths: [8, 30] },
		nut: { across: 5.5, height: 2.4 }, washer: { hole: 3.2, outside: 7, thickness: 0.5 }
	},
	'M4': {
		diameter: 4, pitch: 0.7, clearance: { fine: 4.3, medium: 4.5, coarse: 4.8 }, tap: 3.3, pilot: 3.2, insert: { hole: 5.6, length: 8.1 },
		counterbore: { diameter: 8, depth: 4.4 }, capScrew: { diameter: 7, height: 4, socket: 3, depth: 2, lengths: [6, 40] },
		countersunk: { diameter: 8.96, height: 2.48, socket: 2.5, depth: 1.5, lengths: [8, 40] },
		nut: { across: 7, height: 3.2 }, washer: { hole: 4.3, outside: 9, thickness: 0.8 }
	},
	'M5': {
		diameter: 5, pitch: 0.8, clearance: { fine: 5.3, medium: 5.5, coarse: 5.8 }, tap: 4.2, pilot: 4, insert: { hole: 6.4, length: 9.5 },
		counterbore: { diameter: 10, depth: 5.4 }, capScrew: { diameter: 8.5, height: 5, socket: 4, depth: 2.5, lengths: [8, 50] },
		countersunk: { diameter: 11.2, height: 3.1, socket: 3, depth: 1.9, lengths: [8, 50] },
		nut: { across: 8, height: 4.7 }, washer: { hole: 5.3, outside: 10, thickness: 1 }
	},
	'M6': {
		diameter: 6, pitch: 1, clearance: { fine: 6.4, medium: 6.6, coarse: 7 }, tap: 5, pilot: 4.8, insert: { hole: 8, length: 12.7 },
		counterbore: { diameter: 11, depth: 6.4 }, capScrew: { diameter: 10, height: 6, socket: 5, depth: 3, lengths: [10, 60] },
		countersunk: { diameter: 13.44, height: 3.72, socket: 4, depth: 2.2, lengths: [8, 60] },
		nut: { across: 10, height: 5.2 }, washer: { hole: 6.4, outside: 12, thickness: 1.6 }
	},
	'M8': {
		diameter: 8, pitch: 1.25, clearance: { fine: 8.4, medium: 9, coarse: 10 }, tap: 6.8, pilot: 6.4, insert: { hole: 9.7, length: 12.7 },
		counterbore: { diameter: 15, depth: 8.6 }, capScrew: { diameter: 13, height: 8, socket: 6, depth: 4, lengths: [12, 80] },
		countersunk: { diameter: 17.92, height: 4.96, socket: 5, depth: 3, lengths: [10, 80] },
		nut: { across: 13, height: 6.8 }, washer: { hole: 8.4, outside: 16, thickness: 1.6 }
	}
};

export const BASEHALF_WORLD_THREADS = Object.keys(THREADS) as readonly BaseHalfWorldThread[];

/** The threads that have an insert in the maker's table. */
export const BASEHALF_WORLD_INSERT_THREADS = BASEHALF_WORLD_THREADS.filter(thread => THREADS[thread].insert !== undefined);

/** The threads that ISO 10642 has. */
export const BASEHALF_WORLD_COUNTERSUNK_THREADS = BASEHALF_WORLD_THREADS.filter(thread => THREADS[thread].countersunk !== undefined);

/** The lengths of the screws of ISO 4762 and of ISO 10642, of which each thread has those between two of them. */
const SCREW_LENGTHS: readonly number[] = [2.5, 3, 4, 5, 6, 8, 10, 12, 16, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 80];

/** The shortest and the longest standoff, which no standard fixes. */
export const BASEHALF_WORLD_STANDOFF_LENGTHS: readonly [number, number] = [1, 100];

/** What a cubic centimetre of a fastener weighs where its object does not say: steel, in grams. */
export const BASEHALF_WORLD_STEEL_DENSITY = 7.85;

/** Where the figures are from, as the command says it. */
const FROM = {
	thread: 'ISO 261, the coarse pitch',
	clearance: 'ISO 273',
	tap: 'the usual tap drill, the diameter less the pitch to a drill of the usual sizes: the drill ISO 2306 gives for a thread of class 6H',
	pilot: 'a maker\'s recommendation: 0.8 of the diameter, for a screw that forms its own thread in a stiff plastic such as ABS',
	insert: 'a maker\'s recommendation for its heat-set inserts for printed parts, and the length of its usual insert',
	counterbore: 'DIN 974-1, row 1, for the head of ISO 4762 without a washer; the depth is the head\'s height and the allowance of the usual tables',
	sink: 'ISO 10642: the head\'s theoretical diameter, at 90 degrees, so that the head is flush at most'
} as const;

/** Whether a text is a thread of the table. */
export function isBaseHalfWorldThread(text: string): text is BaseHalfWorldThread {
	return Object.hasOwn(THREADS, text);
}

/** A list in words: `"M2", "M3", and "M4"`. */
export function baseHalfWorldListed(values: readonly (string | number)[], quoted = false): string {
	const words = values.map(value => quoted ? `"${value}"` : String(value));
	return words.length > 1 ? `${words.slice(0, -1).join(', ')}, and ${words[words.length - 1]}` : words.join('');
}

/** The major diameter of a thread, which a screw's body is. */
export function baseHalfWorldThreadDiameter(thread: BaseHalfWorldThread): number {
	return THREADS[thread].diameter;
}

/** The radius of a hole that is made by what goes in it. */
export function baseHalfWorldNamedHoleRadius(named: IBaseHalfWorldHoleNamed): number {
	const figures = THREADS[named.thread];
	switch (named.kind) {
		case 'clearance': return figures.clearance[named.series ?? 'medium'] / 2;
		case 'tap': return figures.tap / 2;
		case 'pilot': return figures.pilot / 2;
		case 'insert': return figures.insert!.hole / 2;
	}
}

/** The length of the insert of a thread's table, or nothing for a thread with none. */
export function baseHalfWorldInsertLength(thread: BaseHalfWorldThread): number | undefined {
	return THREADS[thread].insert?.length;
}

/** The counterbore for the head of a cap screw of ISO 4762 of a thread. */
export function baseHalfWorldCounterbore(thread: BaseHalfWorldThread): { readonly radius: number; readonly depth: number } {
	const bore = THREADS[thread].counterbore;
	return { radius: bore.diameter / 2, depth: bore.depth };
}

/** The countersink for the head of a screw of ISO 10642 of a thread: its radius at the face, at 90 degrees; nothing below M3. */
export function baseHalfWorldCountersink(thread: BaseHalfWorldThread): { readonly radius: number; readonly angle: number } | undefined {
	const head = THREADS[thread].countersunk;
	return head && { radius: head.diameter / 2, angle: 90 };
}

/** Whether a hole has a thread in which a screw of its thread is no interference: one by `tap` or by `pilot`. */
export function baseHalfWorldHoleThread(step: IBaseHalfWorldHoleStep): BaseHalfWorldThread | undefined {
	return step.named && (step.named.kind === 'tap' || step.named.kind === 'pilot') ? step.named.thread : undefined;
}

/** The sizes a hole by what goes in it got, as the report gives them: in diameters, as the standards give them. */
export function baseHalfWorldHoleSizes(step: IBaseHalfWorldHoleStep): object | undefined {
	const named = step.named;
	if (!named) {
		return undefined;
	}
	const round = (value: number) => Math.round(value * 1e4) / 1e4 + 0;
	return {
		[named.kind]: named.thread,
		...(named.series ? { series: named.series } : {}),
		...(named.length !== undefined ? { length: named.length } : {}),
		diameter: round(step.radius * 2),
		...(named.head && step.counterbore ? { counterbore: { for: named.head, diameter: round(step.counterbore.radius * 2), depth: step.counterbore.depth } } : {}),
		...(named.head && step.sink ? { sink: { for: named.head, diameter: round(step.sink.radius * 2), angle: step.sink.angle } } : {})
	};
}

/** What the command says of the holes of a thread, in diameters, each with where it is from. */
export interface IBaseHalfWorldHolesSaid {
	readonly hole: BaseHalfWorldThread;
	readonly diameter: number;
	readonly pitch: number;
	readonly standard: string;
	readonly clearance: Readonly<Record<BaseHalfWorldClearanceSeries, number>> & { readonly standard: string };
	readonly tap: { readonly diameter: number; readonly standard: string };
	readonly pilot: { readonly diameter: number; readonly standard: string };
	readonly insert?: { readonly diameter: number; readonly length: number; readonly standard: string };
	readonly counterbore: { readonly for: 'ISO 4762'; readonly diameter: number; readonly depth: number; readonly standard: string };
	readonly sink?: { readonly for: 'ISO 10642'; readonly diameter: number; readonly angle: number; readonly standard: string };
}

/** What the command says of the holes of a thread (docs/specs/worlds.md, "The command for agents"). */
export function describeBaseHalfWorldHoles(thread: BaseHalfWorldThread): IBaseHalfWorldHolesSaid {
	const figures = THREADS[thread];
	return {
		hole: thread,
		diameter: figures.diameter,
		pitch: figures.pitch,
		standard: FROM.thread,
		clearance: { ...figures.clearance, standard: FROM.clearance },
		tap: { diameter: figures.tap, standard: FROM.tap },
		pilot: { diameter: figures.pilot, standard: FROM.pilot },
		...(figures.insert ? { insert: { diameter: figures.insert.hole, length: figures.insert.length, standard: FROM.insert } } : {}),
		counterbore: { for: 'ISO 4762', diameter: figures.counterbore.diameter, depth: figures.counterbore.depth, standard: FROM.counterbore },
		...(figures.countersunk ? { sink: { for: 'ISO 10642', diameter: figures.countersunk.diameter, angle: 90, standard: FROM.sink } } : {})
	};
}

// --- fasteners

const FORMS = 'A fastener is named as "M3x10 ISO 4762" (a socket head cap screw, 10 long under its head), "M3x10 ISO 10642" (a countersunk screw, 10 long with its head), "M3 ISO 4032" (a hex nut), "M3 ISO 7089" (a plain washer), or "M3x10 standoff" (a hex standoff with a thread inside it from end to end).';

const WHAT: Readonly<Record<BaseHalfWorldFastener['kind'], string>> = {
	'ISO 4762': 'a socket head cap screw',
	'ISO 10642': 'a countersunk screw with a hexagon socket',
	'ISO 4032': 'a hex nut',
	'ISO 7089': 'a plain washer',
	'standoff': 'a hex standoff with a thread inside it from end to end'
};

/** The thread of a fastener that is a screw, which goes into a thread of its own; nothing for a nut, a washer, and a standoff. */
export function baseHalfWorldScrewThread(fastener: BaseHalfWorldFastener): BaseHalfWorldThread | undefined {
	return fastener.kind === 'ISO 4762' || fastener.kind === 'ISO 10642' ? fastener.thread : undefined;
}

/** The lengths a screw's standard gives a thread. */
export function baseHalfWorldScrewLengths(kind: 'ISO 4762' | 'ISO 10642', thread: BaseHalfWorldThread): readonly number[] {
	const head = kind === 'ISO 4762' ? THREADS[thread].capScrew : THREADS[thread].countersunk;
	return head ? SCREW_LENGTHS.filter(length => length >= head.lengths[0] && length <= head.lengths[1]) : [];
}

/** Reads the name of a fastener, or says in words why it is none. */
export function readBaseHalfWorldFastener(name: string): { readonly fastener: BaseHalfWorldFastener; readonly problem?: undefined } | { readonly fastener?: undefined; readonly problem: string } {
	const parts = /^(M\d+(?:\.\d+)?)(?:x(\d+(?:\.\d+)?))? (ISO 4762|ISO 10642|ISO 4032|ISO 7089|standoff)$/.exec(name);
	if (!parts) {
		return { problem: `"${name}" is no fastener BaseHalf knows. ${FORMS}` };
	}
	const thread = parts[1];
	const kind = parts[3] as BaseHalfWorldFastener['kind'];
	if (!isBaseHalfWorldThread(thread)) {
		return { problem: `"${thread}" is no thread here: the threads are ${baseHalfWorldListed(BASEHALF_WORLD_THREADS, true)}, of the coarse pitch.` };
	}
	if (kind === 'ISO 10642' && !BASEHALF_WORLD_COUNTERSUNK_THREADS.includes(thread)) {
		return { problem: `ISO 10642 has countersunk screws of ${baseHalfWorldListed(BASEHALF_WORLD_COUNTERSUNK_THREADS, true)}, and none of ${thread}.` };
	}
	const length = parts[2] === undefined ? undefined : Number(parts[2]);
	if (kind === 'ISO 4032' || kind === 'ISO 7089') {
		if (length !== undefined) {
			return { problem: `"${name}": ${WHAT[kind]} has no length; it is "${thread} ${kind}".` };
		}
		return { fastener: { kind, name: `${thread} ${kind}`, thread } };
	}
	if (length === undefined) {
		return { problem: `"${name}" has no length: ${WHAT[kind]} is named with its length after its thread, as "${thread}x10 ${kind}".` };
	}
	if (kind === 'standoff') {
		const [shortest, longest] = BASEHALF_WORLD_STANDOFF_LENGTHS;
		if (!(length >= shortest && length <= longest)) {
			return { problem: `A standoff is from ${shortest} to ${longest} long; "${name}" is ${length}.` };
		}
	} else {
		const lengths = baseHalfWorldScrewLengths(kind, thread);
		if (!lengths.includes(length)) {
			return { problem: `${kind} gives a screw of ${thread} the lengths ${baseHalfWorldListed(lengths)}${kind === 'ISO 4762' ? ' under its head' : ' with its head'}, and not ${length}.` };
		}
	}
	return { fastener: { kind, name: `${thread}x${length} ${kind}`, thread, length } };
}

/** The plane `xy` at a height. */
function flatAt(z: number): IBaseHalfWorldPlane {
	return { origin: [0, 0, z], u: [1, 0, 0], v: [0, 1, 0], normal: [0, 0, 1] };
}

/** A hexagon `across` wide from flat to flat about the origin, its first flat the lowest, along `u`, as a `regular` profile is drawn. */
function hexagon(across: number): BaseHalfWorldVec2[] {
	const radius = across / (2 * Math.cos(Math.PI / 6));
	return Array.from({ length: 6 }, (_, corner) => {
		const angle = -Math.PI / 2 - Math.PI / 6 + corner * Math.PI / 3;
		return [radius * Math.cos(angle), radius * Math.sin(angle)] as const;
	});
}

/**
 * The steps that make a fastener's body in its own directions
 * (docs/specs/worlds.md, "Fasteners"): its axis along `z`, and `z = 0` the
 * face of the part it stands on or in. `line` and `path` are those of the
 * object that names it.
 */
export function baseHalfWorldFastenerSteps(fastener: BaseHalfWorldFastener, line: number, path: string): BaseHalfWorldStep[] {
	const at = { line, path, copies: [] };
	const figures = THREADS[fastener.thread];
	const d = figures.diameter;
	const prism = (name: string, across: number, length: number): BaseHalfWorldStep => ({
		...at, name, do: 'extrude', mode: 'add', plane: flatAt(0), on: undefined, profile: { kind: 'polygon', points: hexagon(across), round: 0 }, span: [-length, 0]
	});
	// A thread inside is the hole of its tap drill, as a tapped hole is.
	const thread = (length: number): IBaseHalfWorldHoleStep => ({
		...at, name: 'thread', do: 'hole', mode: 'cut', from: [0, 0, 0], to: [0, 0, -length], radius: figures.tap / 2, through: true, sink: undefined, counterbore: undefined,
		named: { kind: 'tap', thread: fastener.thread }
	});
	// A socket begins a hundredth above the face it is in, so that no face of it lies in that face.
	const socket = (head: IHead, top: number): BaseHalfWorldStep => ({
		...at, name: 'socket', do: 'extrude', mode: 'cut', plane: flatAt(top), on: undefined, profile: { kind: 'polygon', points: hexagon(head.socket), round: 0 }, span: [-head.depth, BASEHALF_WORLD_HOLE_REACH]
	});
	switch (fastener.kind) {
		case 'ISO 4762': {
			const head = figures.capScrew;
			// The shank begins inside the head, so that no face of it lies in the face the head bears with.
			return [
				{ ...at, name: 'head', do: 'cylinder', mode: 'add', from: [0, 0, 0], to: [0, 0, head.height], radius: head.diameter / 2 },
				{ ...at, name: 'shank', do: 'cylinder', mode: 'add', from: [0, 0, head.height / 2], to: [0, 0, -fastener.length], radius: d / 2 },
				socket(head, head.height)
			];
		}
		case 'ISO 10642': {
			const head = figures.countersunk!;
			// The cone of 90 degrees from the head's top at z = 0 narrows by 1 for each millimetre: it meets the shank at the
			// head's height and goes on inside it to a quarter of the diameter, so that the two cross and do not meet in a circle.
			return [
				{ ...at, name: 'head', do: 'cone', mode: 'add', from: [0, 0, 0], to: [0, 0, -(head.diameter / 2 - d / 4)], radius: [head.diameter / 2, d / 4] },
				{ ...at, name: 'shank', do: 'cylinder', mode: 'add', from: [0, 0, -head.height / 2], to: [0, 0, -fastener.length], radius: d / 2 },
				socket(head, 0)
			];
		}
		case 'ISO 4032':
			return [prism('nut', figures.nut.across, figures.nut.height), thread(figures.nut.height)];
		case 'ISO 7089': {
			const washer = figures.washer;
			return [
				{ ...at, name: 'washer', do: 'cylinder', mode: 'add', from: [0, 0, 0], to: [0, 0, -washer.thickness], radius: washer.outside / 2 },
				{ ...at, name: 'hole', do: 'hole', mode: 'cut', from: [0, 0, 0], to: [0, 0, -washer.thickness], radius: washer.hole / 2, through: true, sink: undefined, counterbore: undefined }
			];
		}
		case 'standoff':
			return [prism('standoff', figures.nut.across, fastener.length), thread(fastener.length)];
	}
}

/** What the command says of a fastener: the sizes of its kind, in diameters, and the box that holds it in its own directions. */
export interface IBaseHalfWorldFastenerSaid {
	readonly fastener: string;
	readonly is: string;
	readonly standard: string;
	readonly thread: BaseHalfWorldThread;
	readonly pitch: number;
	/** Of a screw. */
	readonly head?: { readonly diameter: number; readonly height: number };
	readonly socket?: { readonly across: number; readonly depth: number };
	readonly lengths?: readonly number[];
	/** Of a screw and a standoff. */
	readonly length?: number;
	/** Of a nut and a standoff. */
	readonly across?: number;
	readonly bore?: number;
	/** Of a nut. */
	readonly height?: number;
	/** Of a washer. */
	readonly hole?: number;
	readonly outside?: number;
	readonly thickness?: number;
	readonly box: { readonly min: readonly number[]; readonly max: readonly number[] };
}

/** What the command says of a fastener (docs/specs/worlds.md, "The command for agents"): its sizes, the standard they are from, and the box that holds it in its own directions. */
export function describeBaseHalfWorldFastener(fastener: BaseHalfWorldFastener): IBaseHalfWorldFastenerSaid {
	const figures = THREADS[fastener.thread];
	const round = (value: number) => Math.round(value * 1e4) / 1e4 + 0;
	const box = (min: BaseHalfWorldVec3, max: BaseHalfWorldVec3) => ({ box: { min: min.map(round), max: max.map(round) } });
	const said = { fastener: fastener.name, is: WHAT[fastener.kind] };
	const thread = { thread: fastener.thread, pitch: figures.pitch };
	switch (fastener.kind) {
		case 'ISO 4762':
		case 'ISO 10642': {
			const head = fastener.kind === 'ISO 4762' ? figures.capScrew : figures.countersunk!;
			const r = head.diameter / 2;
			return {
				...said, standard: fastener.kind, ...thread,
				head: { diameter: head.diameter, height: head.height },
				socket: { across: head.socket, depth: head.depth },
				length: fastener.length,
				lengths: baseHalfWorldScrewLengths(fastener.kind, fastener.thread),
				...box([-r, -r, -fastener.length], [r, r, fastener.kind === 'ISO 4762' ? head.height : 0])
			};
		}
		case 'ISO 4032':
		case 'standoff': {
			const across = figures.nut.across;
			const length = fastener.kind === 'standoff' ? fastener.length : figures.nut.height;
			// The corners of the hexagon lie along x, and two of its flats face y.
			const corner = across / (2 * Math.cos(Math.PI / 6));
			return {
				...said,
				standard: fastener.kind === 'ISO 4032' ? 'ISO 4032' : 'none fixes its sizes: its across flats are those of the nut of its thread, ISO 4032, as makers commonly make it, and its thread goes from end to end',
				...thread, across,
				...(fastener.kind === 'ISO 4032' ? { height: length } : { length }),
				bore: figures.tap,
				...box([-corner, -across / 2, -length], [corner, across / 2, 0])
			};
		}
		case 'ISO 7089': {
			const washer = figures.washer;
			const r = washer.outside / 2;
			return { ...said, standard: 'ISO 7089', ...thread, hole: washer.hole, outside: washer.outside, thickness: washer.thickness, ...box([-r, -r, -washer.thickness], [r, r, 0]) };
		}
	}
}
