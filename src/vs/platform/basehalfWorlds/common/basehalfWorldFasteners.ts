/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BASEHALF_WORLD_HOLE_REACH, BaseHalfWorldClearanceSeries, BaseHalfWorldFastener, BaseHalfWorldHead, BaseHalfWorldHoleKind, BaseHalfWorldStep, BaseHalfWorldThread, BaseHalfWorldVec2, BaseHalfWorldVec3, IBaseHalfWorldHoleNamed, IBaseHalfWorldHoleStep, IBaseHalfWorldPlane } from './basehalfWorldFormat.js';

/**
 * Holes by what goes in them and fasteners by their standards
 * (docs/specs/worlds.md, "Holes by what goes in them" and "Fasteners",
 * D178): the figures of the standards and of the makers, the names of
 * fasteners, and the steps that make a fastener's body. The metric figures
 * were written from what the author knows of each document, and the inch
 * figures (D214) read from public reproductions of their standards' tables;
 * the specification lists them all to be held against the documents.
 */

export const BASEHALF_WORLD_HOLE_KINDS: readonly BaseHalfWorldHoleKind[] = ['clearance', 'tap', 'pilot', 'insert'];

export const BASEHALF_WORLD_CLEARANCE_SERIES: readonly BaseHalfWorldClearanceSeries[] = ['fine', 'medium', 'coarse'];

/** Millimetres to the inch. */
const INCH = 25.4;

interface IHead {
	/** The head's diameter: of a cap screw `dk` max (`A` max of ASME B18.3), of a countersunk screw its theoretical diameter at its top. */
	readonly diameter: number;
	/** `k` max (`H` of ASME B18.3). */
	readonly height: number;
	/** The socket across its flats, `s` (`J`), and its least depth, `t` min (`T` min). */
	readonly socket: number;
	readonly depth: number;
	/** The least and the greatest length the screw is made in, both among the lengths of its series. */
	readonly lengths: readonly [number, number];
	/** Of a countersunk head, the angle of its cone, in degrees: 90 for ISO 10642, 82 for an inch flat head (D214). */
	readonly angle?: number;
}

/** What makes an inch thread an inch thread, beside its figures in millimetres (D214). */
interface IInch {
	/** The size the thread is of, as `#10` or `1/4`, which a nut and a washer of both its threads share. */
	readonly size: string;
	readonly perInch: number;
	readonly series: 'UNC' | 'UNF';
	/** The name of its tap drill, as `#7`. */
	readonly drill: string;
}

interface IThreadFigures {
	readonly diameter: number;
	readonly pitch: number;
	/** ISO 273, or for an inch thread ASME B18.2.8's close, normal, and loose fits. */
	readonly clearance: Readonly<Record<BaseHalfWorldClearanceSeries, number>>;
	/** The diameter less the pitch, to a drill of the usual sizes: 6.8 for M8; of an inch thread, the drill of a thread of 75%. */
	readonly tap: number;
	/** 0.8 of the diameter, a maker's recommendation. */
	readonly pilot: number;
	/** A maker's heat-set insert: the hole and the insert's length. */
	readonly insert: { readonly hole: number; readonly length: number } | undefined;
	/** DIN 974-1, row 1, and the head's height and 0.4, or 0.6 from M8; of an inch thread the counterbore of ASME B18.3's socket head and its head's height. */
	readonly counterbore: { readonly diameter: number; readonly depth: number };
	/** ISO 4762, or ASME B18.3's socket head cap screw. */
	readonly capScrew: IHead;
	/** ISO 10642, from M3, or ASME B18.3's flat head, from #4. */
	readonly countersunk: IHead | undefined;
	/** ISO 4032, or ASME B18.6.3's hex machine screw nut: across the flats, `s` (`F` max), and the height, `m` max (`H` max). */
	readonly nut: { readonly across: number; readonly height: number };
	/** ISO 7089, or ASME B18.22.1's plain washer of type A: `d1` min, `d2` max, and `h`. */
	readonly washer: { readonly hole: number; readonly outside: number; readonly thickness: number };
	/** Of an inch thread, what makes it one (D214). */
	readonly inch?: IInch;
}

/** The lengths of the screws of ISO 4762 and of ISO 10642, of which each thread has those between two of them. */
const SCREW_LENGTHS: readonly number[] = [2.5, 3, 4, 5, 6, 8, 10, 12, 16, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 80];

/** The lengths of the inch screws, in inches as their names write them, of which each size has those between two of them (D214). */
const INCH_LENGTHS: readonly string[] = ['1/8', '3/16', '1/4', '5/16', '3/8', '7/16', '1/2', '5/8', '3/4', '7/8', '1', '1-1/4', '1-1/2', '1-3/4', '2', '2-1/4', '2-1/2', '2-3/4', '3'];

/** A length in inches as a name writes it, a whole number, a fraction, both, or a decimal, as a number of inches; nothing for none. */
function inchesOf(written: string): number | undefined {
	const parts = /^(?:(\d+)(?:-(\d+)\/(\d+))?|(\d+)\/(\d+)|(\d*\.\d+))$/.exec(written);
	if (!parts) {
		return undefined;
	}
	if (parts[6] !== undefined) {
		return Number(parts[6]);
	}
	if (parts[4] !== undefined) {
		return Number(parts[5]) > 0 ? Number(parts[4]) / Number(parts[5]) : undefined;
	}
	const whole = Number(parts[1]);
	return parts[2] === undefined ? whole : Number(parts[3]) > 0 ? whole + Number(parts[2]) / Number(parts[3]) : undefined;
}

/** Inches in millimetres, to a millionth of a millimetre, so that a size of the tables is the number it is: 3/8 is 9.525. */
function millimetres(inches: number): number {
	return Math.round(inches * INCH * 1e6) / 1e6;
}

/** The figures of an inch screw's head, given in inches, in millimetres. */
function inchHead(diameter: number, height: number, socket: number, depth: number, lengths: readonly [string, string], angle?: number): IHead {
	return { diameter: millimetres(diameter), height: millimetres(height), socket: millimetres(socket), depth: millimetres(depth), lengths: [millimetres(inchesOf(lengths[0])!), millimetres(inchesOf(lengths[1])!)], ...angle !== undefined ? { angle } : {} };
}

/**
 * The figures of an inch thread, given in inches, in millimetres (D214;
 * docs/specs/worlds.md, the tables of "Inch threads" and of the inch
 * fasteners).
 */
function inchThread(inch: IInch, diameter: number, clearance: readonly [number, number, number], tap: number, counterbore: readonly [number, number], capScrew: IHead, countersunk: IHead | undefined, nut: readonly [number, number], washer: readonly [number, number, number]): IThreadFigures {
	return {
		diameter: millimetres(diameter), pitch: millimetres(1 / inch.perInch),
		clearance: { fine: millimetres(clearance[0]), medium: millimetres(clearance[1]), coarse: millimetres(clearance[2]) },
		tap: millimetres(tap), pilot: millimetres(0.8 * diameter), insert: undefined,
		counterbore: { diameter: millimetres(counterbore[0]), depth: millimetres(counterbore[1]) },
		capScrew, countersunk,
		nut: { across: millimetres(nut[0]), height: millimetres(nut[1]) },
		washer: { hole: millimetres(washer[0]), outside: millimetres(washer[1]), thickness: millimetres(washer[2]) },
		inch
	};
}

/** The heads of the inch screws of each size, of both its threads (ASME B18.3-2003, D214). */
const SOCKET_HEADS: Readonly<Record<string, IHead>> = {
	'#2': inchHead(0.140, 0.086, 5 / 64, 0.038, ['1/8', '1']),
	'#4': inchHead(0.183, 0.112, 3 / 32, 0.051, ['1/8', '1-1/2']),
	'#6': inchHead(0.226, 0.138, 7 / 64, 0.064, ['1/8', '2']),
	'#8': inchHead(0.270, 0.164, 9 / 64, 0.077, ['1/8', '2-1/2']),
	'#10': inchHead(0.312, 0.190, 5 / 32, 0.090, ['1/8', '3']),
	'1/4': inchHead(0.375, 0.250, 3 / 16, 0.120, ['1/4', '3'])
};
const FLAT_HEADS: Readonly<Record<string, IHead | undefined>> = {
	'#2': undefined,
	'#4': inchHead(0.255, 0.083, 1 / 16, 0.055, ['3/16', '1'], 82),
	'#6': inchHead(0.307, 0.097, 5 / 64, 0.066, ['1/4', '1-1/4'], 82),
	'#8': inchHead(0.359, 0.112, 3 / 32, 0.076, ['1/4', '1-1/2'], 82),
	'#10': inchHead(0.411, 0.127, 1 / 8, 0.087, ['3/8', '2'], 82),
	'1/4': inchHead(0.531, 0.161, 5 / 32, 0.111, ['1/2', '2-1/2'], 82)
};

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
	},
	// The unified inch threads of ASME B1.1 (D214): diameter, clearance of ASME B18.2.8, the tap drill of a thread of 75%, the
	// counterbore of a socket head, the heads of ASME B18.3, the hex machine screw nut of ASME B18.6.3, and the plain washer of
	// ASME B18.22.1, type A, each in inches.
	'#2-56': inchThread({ size: '#2', perInch: 56, series: 'UNC', drill: '#50' }, 0.086, [0.094, 0.102, 0.116], 0.0700, [3 / 16, 0.086], SOCKET_HEADS['#2'], FLAT_HEADS['#2'], [0.188, 0.066], [0.094, 0.250, 0.020]),
	'#4-40': inchThread({ size: '#4', perInch: 40, series: 'UNC', drill: '#43' }, 0.112, [0.120, 0.128, 0.144], 0.0890, [7 / 32, 0.112], SOCKET_HEADS['#4'], FLAT_HEADS['#4'], [0.250, 0.098], [0.125, 0.312, 0.032]),
	'#6-32': inchThread({ size: '#6', perInch: 32, series: 'UNC', drill: '#36' }, 0.138, [0.154, 0.170, 0.185], 0.1065, [9 / 32, 0.138], SOCKET_HEADS['#6'], FLAT_HEADS['#6'], [0.312, 0.114], [0.156, 0.375, 0.049]),
	'#8-32': inchThread({ size: '#8', perInch: 32, series: 'UNC', drill: '#29' }, 0.164, [0.180, 0.196, 0.213], 0.1360, [5 / 16, 0.164], SOCKET_HEADS['#8'], FLAT_HEADS['#8'], [0.344, 0.130], [0.188, 0.438, 0.049]),
	'#10-24': inchThread({ size: '#10', perInch: 24, series: 'UNC', drill: '#25' }, 0.190, [0.206, 0.221, 0.238], 0.1495, [3 / 8, 0.190], SOCKET_HEADS['#10'], FLAT_HEADS['#10'], [0.375, 0.130], [0.219, 0.500, 0.049]),
	'#10-32': inchThread({ size: '#10', perInch: 32, series: 'UNF', drill: '#21' }, 0.190, [0.206, 0.221, 0.238], 0.1590, [3 / 8, 0.190], SOCKET_HEADS['#10'], FLAT_HEADS['#10'], [0.375, 0.130], [0.219, 0.500, 0.049]),
	'1/4-20': inchThread({ size: '1/4', perInch: 20, series: 'UNC', drill: '#7' }, 0.250, [0.266, 0.281, 0.297], 0.2010, [7 / 16, 0.250], SOCKET_HEADS['1/4'], FLAT_HEADS['1/4'], [0.438, 0.193], [0.281, 0.625, 0.065]),
	'1/4-28': inchThread({ size: '1/4', perInch: 28, series: 'UNF', drill: '#3' }, 0.250, [0.266, 0.281, 0.297], 0.2130, [7 / 16, 0.250], SOCKET_HEADS['1/4'], FLAT_HEADS['1/4'], [0.438, 0.193], [0.281, 0.625, 0.065])
};

export const BASEHALF_WORLD_THREADS = Object.keys(THREADS) as readonly BaseHalfWorldThread[];

/** The metric threads, and the inch threads of ASME B1.1 (D214). */
export const BASEHALF_WORLD_METRIC_THREADS = BASEHALF_WORLD_THREADS.filter(thread => THREADS[thread].inch === undefined);
export const BASEHALF_WORLD_INCH_THREADS = BASEHALF_WORLD_THREADS.filter(thread => THREADS[thread].inch !== undefined);

/** The threads that have an insert in the maker's table. */
export const BASEHALF_WORLD_INSERT_THREADS = BASEHALF_WORLD_THREADS.filter(thread => THREADS[thread].insert !== undefined);

/** The threads that ISO 10642 has, and the inch threads whose flat head ASME B18.3's table read here gives. */
export const BASEHALF_WORLD_COUNTERSUNK_THREADS = BASEHALF_WORLD_THREADS.filter(thread => THREADS[thread].countersunk !== undefined);

/** The shortest and the longest standoff, which no standard fixes: of a metric thread in millimetres, of an inch thread in inches (D214). */
export const BASEHALF_WORLD_STANDOFF_LENGTHS: readonly [number, number] = [1, 100];
const INCH_STANDOFF_LENGTHS: readonly [number, number] = [1 / 8, 4];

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
/** Where the figures of an inch thread are from (D214). */
const INCH_FROM = {
	clearance: 'ASME B18.2.8: "fine", "medium", and "coarse" are its close, normal, and loose fits',
	counterbore: 'the counterbore of ASME B18.3\'s socket head cap screw, as Machinery\'s Handbook gives it, as deep as the head is high',
	sink: 'ASME B18.3: the flat head\'s theoretical sharp diameter, at 82 degrees, so that the head is flush at most'
} as const;

/** Whether a text is a thread of the table. */
export function isBaseHalfWorldThread(text: string): text is BaseHalfWorldThread {
	return Object.hasOwn(THREADS, text);
}

/** Whether a thread is of the unified inch series (D214). */
export function isBaseHalfWorldInchThread(thread: BaseHalfWorldThread): boolean {
	return THREADS[thread].inch !== undefined;
}

/** A list in words: `"M2", "M3", and "M4"`. */
export function baseHalfWorldListed(values: readonly (string | number)[], quoted = false): string {
	const words = values.map(value => quoted ? `"${value}"` : String(value));
	return words.length > 1 ? `${words.slice(0, -1).join(', ')}, and ${words[words.length - 1]}` : words.join('');
}

/** The threads of the table in words: the metric ones of the coarse pitch, and the inch ones of ASME B1.1 (D214). */
export function baseHalfWorldThreadsSaid(): string {
	return `the metric threads of the coarse pitch, ${baseHalfWorldListed(BASEHALF_WORLD_METRIC_THREADS, true)}, and the inch threads of ASME B1.1, ${baseHalfWorldListed(BASEHALF_WORLD_INCH_THREADS, true)}`;
}

/** The major diameter of a thread, which a screw's body is. */
export function baseHalfWorldThreadDiameter(thread: BaseHalfWorldThread): number {
	return THREADS[thread].diameter;
}

/**
 * The thread of a lead screw by its size (D252; docs/specs/world-physics.md,
 * "A screw's thread"): its pitch, its pitch diameter, and its flank's half
 * angle, by its standard, or what is wrong with the size.
 * - `Tr<d>x<P>`, a trapezoidal thread of ISO 2904 (DIN 103): its flanks 30
 *   degrees apart, its pitch diameter d - 0.5 P (ISO 2904, the basic
 *   profile: d2 = d - 0.5 P).
 * - `M<d>x<P>`, and a metric thread of the table by its coarse pitch, of
 *   ISO 68-1: its flanks 60 degrees apart, its pitch diameter
 *   d - 0.649519 P (ISO 724: d2 = d - 2 x 3/8 H, H = 0.866025 P); an inch
 *   thread of the table has the same profile (ASME B1.1, the basic profile
 *   of the unified series).
 */
export function readBaseHalfWorldLeadThread(size: string): { readonly pitch: number; readonly pitchDiameter: number; readonly flank: number } | string {
	const said = 'a thread is "Tr8x2", a trapezoidal thread of ISO 2904 of 8 mm and a pitch of 2 mm, "M8x1", a metric thread of ISO 68-1 and its pitch, or ' + baseHalfWorldThreadsSaid();
	const metric = (diameter: number, pitch: number) => ({ pitch, pitchDiameter: diameter - 0.649519 * pitch, flank: 30 });
	if (isBaseHalfWorldThread(size)) {
		return metric(THREADS[size].diameter, THREADS[size].pitch);
	}
	const written = /^(Tr|M)(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)$/.exec(size);
	if (!written) {
		return said;
	}
	const diameter = Number(written[2]), pitch = Number(written[3]);
	if (!(pitch > 0) || !(diameter > pitch)) {
		return `"${size}" has a pitch that is not above 0 and below its diameter: ${said}.`;
	}
	return written[1] === 'Tr' ? { pitch, pitchDiameter: diameter - 0.5 * pitch, flank: 15 } : metric(diameter, pitch);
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

/** The heads whose counterbore and sink go with a thread by its standard: a metric thread's by their ISO standards, an inch thread's by their names (D214). */
export function baseHalfWorldHeadsOf(thread: BaseHalfWorldThread): { readonly counterbore: BaseHalfWorldHead; readonly sink: BaseHalfWorldHead } {
	return isBaseHalfWorldInchThread(thread) ? { counterbore: 'socket head', sink: 'flat head' } : { counterbore: 'ISO 4762', sink: 'ISO 10642' };
}

/** The counterbore for the head of a cap screw of a thread: of ISO 4762, or of ASME B18.3 for an inch thread. */
export function baseHalfWorldCounterbore(thread: BaseHalfWorldThread): { readonly radius: number; readonly depth: number } {
	const bore = THREADS[thread].counterbore;
	return { radius: bore.diameter / 2, depth: bore.depth };
}

/** The countersink for the head of a countersunk screw of a thread: its radius at the face, at the angle of its head; nothing for a thread whose head is not in the table. */
export function baseHalfWorldCountersink(thread: BaseHalfWorldThread): { readonly radius: number; readonly angle: number } | undefined {
	const head = THREADS[thread].countersunk;
	return head && { radius: head.diameter / 2, angle: head.angle ?? 90 };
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
		...(named.head && step.counterbore ? { counterbore: { for: named.head, diameter: round(step.counterbore.radius * 2), depth: round(step.counterbore.depth) } } : {}),
		...(named.head && step.sink ? { sink: { for: named.head, diameter: round(step.sink.radius * 2), angle: step.sink.angle } } : {})
	};
}

/** What the command says of the holes of a thread, in diameters, each with where it is from. */
export interface IBaseHalfWorldHolesSaid {
	readonly hole: BaseHalfWorldThread;
	readonly diameter: number;
	readonly pitch: number;
	/** Of an inch thread: its threads an inch (D214). */
	readonly threadsPerInch?: number;
	readonly standard: string;
	readonly clearance: Readonly<Record<BaseHalfWorldClearanceSeries, number>> & { readonly standard: string };
	readonly tap: { readonly diameter: number; readonly drill?: string; readonly standard: string };
	readonly pilot: { readonly diameter: number; readonly standard: string };
	readonly insert?: { readonly diameter: number; readonly length: number; readonly standard: string };
	readonly counterbore: { readonly for: BaseHalfWorldHead; readonly diameter: number; readonly depth: number; readonly standard: string };
	readonly sink?: { readonly for: BaseHalfWorldHead; readonly diameter: number; readonly angle: number; readonly standard: string };
}

/** What the command says of the holes of a thread (docs/specs/worlds.md, "The command for agents"). */
export function describeBaseHalfWorldHoles(thread: BaseHalfWorldThread): IBaseHalfWorldHolesSaid {
	const figures = THREADS[thread];
	const round = (value: number) => Math.round(value * 1e4) / 1e4 + 0;
	const inch = figures.inch;
	if (inch) {
		const heads = baseHalfWorldHeadsOf(thread);
		return {
			hole: thread,
			diameter: round(figures.diameter),
			pitch: round(figures.pitch),
			threadsPerInch: inch.perInch,
			standard: `ASME B1.1, the unified ${inch.series === 'UNC' ? 'coarse' : 'fine'} series (${inch.series}), ${inch.perInch} threads an inch`,
			clearance: { fine: round(figures.clearance.fine), medium: round(figures.clearance.medium), coarse: round(figures.clearance.coarse), standard: INCH_FROM.clearance },
			tap: { diameter: round(figures.tap), drill: inch.drill, standard: `the usual tap drill of a thread of 75% of its depth, the drill ${inch.drill}` },
			pilot: { diameter: round(figures.pilot), standard: FROM.pilot },
			counterbore: { for: heads.counterbore, diameter: round(figures.counterbore.diameter), depth: round(figures.counterbore.depth), standard: INCH_FROM.counterbore },
			...(figures.countersunk ? { sink: { for: heads.sink, diameter: round(figures.countersunk.diameter), angle: figures.countersunk.angle ?? 90, standard: INCH_FROM.sink } } : {})
		};
	}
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

const FORMS = 'A fastener of a metric thread is named as "M3x10 ISO 4762" (a socket head cap screw, 10 long under its head), "M3x10 ISO 10642" (a countersunk screw, 10 long with its head), "M3 ISO 4032" (a hex nut), "M3 ISO 7089" (a plain washer), or "M3x10 standoff" (a hex standoff with a thread inside it from end to end); one of an inch thread as "1/4-20x1/2 socket head", "1/4-20x1/2 flat head", "1/4-20 hex nut", "1/4-20 washer", or "1/4-20x1/2 standoff", its length in inches.';

const WHAT: Readonly<Record<BaseHalfWorldFastener['kind'], string>> = {
	'ISO 4762': 'a socket head cap screw',
	'ISO 10642': 'a countersunk screw with a hexagon socket',
	'ISO 4032': 'a hex nut',
	'ISO 7089': 'a plain washer',
	'socket head': 'a socket head cap screw of ASME B18.3',
	'flat head': 'a flat countersunk head cap screw of ASME B18.3',
	'hex nut': 'a hex machine screw nut of ASME B18.6.3',
	'washer': 'a plain washer of ASME B18.22.1, type A',
	'standoff': 'a hex standoff with a thread inside it from end to end'
};

/** The kinds of fastener of a metric thread and of an inch one (D214). */
const METRIC_KINDS: readonly BaseHalfWorldFastener['kind'][] = ['ISO 4762', 'ISO 10642', 'ISO 4032', 'ISO 7089', 'standoff'];
const INCH_KINDS: readonly BaseHalfWorldFastener['kind'][] = ['socket head', 'flat head', 'hex nut', 'washer', 'standoff'];

/** Whether a kind of fastener is a screw, which goes into a thread of its own: a cap screw or a countersunk one, by either standard. */
function isScrew(kind: BaseHalfWorldFastener['kind']): kind is 'ISO 4762' | 'ISO 10642' | 'socket head' | 'flat head' {
	return kind === 'ISO 4762' || kind === 'ISO 10642' || kind === 'socket head' || kind === 'flat head';
}

/** Whether a kind of fastener is a countersunk screw. */
function isCountersunk(kind: BaseHalfWorldFastener['kind']): boolean {
	return kind === 'ISO 10642' || kind === 'flat head';
}

/** The thread of a fastener that is a screw, which goes into a thread of its own; nothing for a nut, a washer, and a standoff. */
export function baseHalfWorldScrewThread(fastener: BaseHalfWorldFastener): BaseHalfWorldThread | undefined {
	return isScrew(fastener.kind) ? fastener.thread : undefined;
}

/** The lengths a screw's standard gives a thread, in millimetres. */
export function baseHalfWorldScrewLengths(kind: 'ISO 4762' | 'ISO 10642' | 'socket head' | 'flat head', thread: BaseHalfWorldThread): readonly number[] {
	const head = isCountersunk(kind) ? THREADS[thread].countersunk : THREADS[thread].capScrew;
	if (!head) {
		return [];
	}
	const series = isBaseHalfWorldInchThread(thread) ? INCH_LENGTHS.map(length => millimetres(inchesOf(length)!)) : SCREW_LENGTHS;
	return series.filter(length => length >= head.lengths[0] - 1e-9 && length <= head.lengths[1] + 1e-9);
}

/** The lengths of an inch screw of a thread, as its names write them (D214). */
function inchLengthNames(kind: 'socket head' | 'flat head', thread: BaseHalfWorldThread): readonly string[] {
	const lengths = baseHalfWorldScrewLengths(kind, thread);
	return INCH_LENGTHS.filter(name => lengths.some(length => Math.abs(length - millimetres(inchesOf(name)!)) < 1e-9));
}

/** Reads the name of a fastener, or says in words why it is none. */
export function readBaseHalfWorldFastener(name: string): { readonly fastener: BaseHalfWorldFastener; readonly problem?: undefined } | { readonly fastener?: undefined; readonly problem: string } {
	const parts = /^(M\d+(?:\.\d+)?|#\d+-\d+|\d+\/\d+-\d+)(?:x(\S+))? (ISO 4762|ISO 10642|ISO 4032|ISO 7089|socket head|flat head|hex nut|washer|standoff)$/.exec(name);
	if (!parts) {
		return { problem: `"${name}" is no fastener BaseHalf knows. ${FORMS}` };
	}
	const thread = parts[1];
	const kind = parts[3] as BaseHalfWorldFastener['kind'];
	if (!isBaseHalfWorldThread(thread)) {
		return { problem: `"${thread}" is no thread here: the threads are ${baseHalfWorldThreadsSaid()}.` };
	}
	const inch = isBaseHalfWorldInchThread(thread);
	// A metric thread takes the metric names and an inch thread the inch ones (D214).
	if (!(inch ? INCH_KINDS : METRIC_KINDS).includes(kind)) {
		return {
			problem: inch
				? `"${thread}" is an inch thread, whose fasteners are named "${thread}x1/2 socket head", "${thread}x1/2 flat head", "${thread} hex nut", "${thread} washer", and "${thread}x1/2 standoff": "${kind}" names a metric one.`
				: `"${thread}" is a metric thread, whose fasteners are named "${thread}x10 ISO 4762", "${thread}x10 ISO 10642", "${thread} ISO 4032", "${thread} ISO 7089", and "${thread}x10 standoff": "${kind}" names an inch one.`
		};
	}
	if (isCountersunk(kind) && !BASEHALF_WORLD_COUNTERSUNK_THREADS.includes(thread)) {
		const of = BASEHALF_WORLD_COUNTERSUNK_THREADS.filter(each => isBaseHalfWorldInchThread(each) === inch);
		return { problem: kind === 'flat head' ? `The flat heads of ASME B18.3 in BaseHalf's table are of ${baseHalfWorldListed(of, true)}, and none of ${thread}.` : `ISO 10642 has countersunk screws of ${baseHalfWorldListed(of, true)}, and none of ${thread}.` };
	}
	const written = parts[2];
	if (kind === 'ISO 4032' || kind === 'ISO 7089' || kind === 'hex nut' || kind === 'washer') {
		if (written !== undefined) {
			return { problem: `"${name}": ${WHAT[kind]} has no length; it is "${thread} ${kind}".` };
		}
		return { fastener: { kind, name: `${thread} ${kind}`, thread } };
	}
	if (written === undefined) {
		return { problem: `"${name}" has no length: ${WHAT[kind]} is named with its length after its thread, as "${thread}x${inch ? '1/2' : '10'} ${kind}".` };
	}
	if (inch) {
		// An inch length, in inches, as a whole number, a fraction, both, or a decimal (D214).
		const inches = inchesOf(written);
		if (inches === undefined) {
			return { problem: `"${name}": the length of an inch fastener is in inches, as "1", "3/8", or "1-1/4"; "${written}" is none.` };
		}
		if (kind === 'standoff') {
			const [shortest, longest] = INCH_STANDOFF_LENGTHS;
			if (!(inches >= shortest - 1e-9 && inches <= longest + 1e-9)) {
				return { problem: `An inch standoff is from 1/8 to ${longest} inches long; "${name}" is ${written}.` };
			}
			return { fastener: { kind, name: `${thread}x${written} ${kind}`, thread, length: millimetres(inches) } };
		}
		const lengths = inchLengthNames(kind as 'socket head' | 'flat head', thread);
		const length = lengths.find(each => Math.abs(inchesOf(each)! - inches) < 1e-9);
		if (length === undefined) {
			return { problem: `A ${kind} screw of ${thread} is made ${baseHalfWorldListed(lengths)} inches long${kind === 'socket head' ? ' under its head' : ' with its head'}, and not ${written}.` };
		}
		return { fastener: { kind, name: `${thread}x${length} ${kind}`, thread, length: millimetres(inchesOf(length)!) } };
	}
	if (!/^\d+(?:\.\d+)?$/.test(written)) {
		return { problem: `"${name}" is no fastener BaseHalf knows. ${FORMS}` };
	}
	const length = Number(written);
	if (kind === 'standoff') {
		const [shortest, longest] = BASEHALF_WORLD_STANDOFF_LENGTHS;
		if (!(length >= shortest && length <= longest)) {
			return { problem: `A standoff is from ${shortest} to ${longest} long; "${name}" is ${length}.` };
		}
	} else {
		const lengths = baseHalfWorldScrewLengths(kind as 'ISO 4762' | 'ISO 10642', thread);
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
		case 'ISO 4762':
		case 'socket head': {
			const head = figures.capScrew;
			// The shank begins inside the head, so that no face of it lies in the face the head bears with.
			return [
				{ ...at, name: 'head', do: 'cylinder', mode: 'add', from: [0, 0, 0], to: [0, 0, head.height], radius: head.diameter / 2 },
				{ ...at, name: 'shank', do: 'cylinder', mode: 'add', from: [0, 0, head.height / 2], to: [0, 0, -fastener.length], radius: d / 2 },
				socket(head, head.height)
			];
		}
		case 'ISO 10642':
		case 'flat head': {
			const head = figures.countersunk!;
			// The cone of the head's angle from its top at z = 0: its radius narrows by the tangent of half its angle for each millimetre,
			// 1 at 90 degrees. It meets the shank at the head's height and goes on inside it to a quarter of the diameter, so that the two
			// cross and do not meet in a circle.
			const narrows = head.angle === undefined || head.angle === 90 ? 1 : Math.tan(head.angle * Math.PI / 360);
			return [
				{ ...at, name: 'head', do: 'cone', mode: 'add', from: [0, 0, 0], to: [0, 0, -(head.diameter / 2 - d / 4) / narrows], radius: [head.diameter / 2, d / 4] },
				{ ...at, name: 'shank', do: 'cylinder', mode: 'add', from: [0, 0, -head.height / 2], to: [0, 0, -fastener.length], radius: d / 2 },
				socket(head, 0)
			];
		}
		case 'ISO 4032':
		case 'hex nut':
			return [prism('nut', figures.nut.across, figures.nut.height), thread(figures.nut.height)];
		case 'ISO 7089':
		case 'washer': {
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
	/** Of an inch fastener: the threads an inch of its thread (D214). */
	readonly threadsPerInch?: number;
	/** Of a screw. */
	readonly head?: { readonly diameter: number; readonly height: number; readonly angle?: number };
	readonly socket?: { readonly across: number; readonly depth: number };
	/** The lengths of its kind: in millimetres, or of an inch screw in inches as its names write them (D214). */
	readonly lengths?: readonly (number | string)[];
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
	const inch = figures.inch;
	const thread = { thread: fastener.thread, pitch: round(figures.pitch), ...inch ? { threadsPerInch: inch.perInch } : {} };
	switch (fastener.kind) {
		case 'ISO 4762':
		case 'ISO 10642':
		case 'socket head':
		case 'flat head': {
			const countersunk = isCountersunk(fastener.kind);
			const head = countersunk ? figures.countersunk! : figures.capScrew;
			const r = head.diameter / 2;
			return {
				...said, standard: inch ? 'ASME B18.3' : fastener.kind, ...thread,
				head: { diameter: round(head.diameter), height: round(head.height), ...inch && countersunk ? { angle: head.angle ?? 90 } : {} },
				socket: { across: round(head.socket), depth: round(head.depth) },
				length: round(fastener.length),
				lengths: inch ? inchLengthNames(fastener.kind as 'socket head' | 'flat head', fastener.thread) : baseHalfWorldScrewLengths(fastener.kind, fastener.thread),
				...box([-r, -r, -fastener.length], [r, r, countersunk ? 0 : head.height])
			};
		}
		case 'ISO 4032':
		case 'hex nut':
		case 'standoff': {
			const across = figures.nut.across;
			const length = fastener.kind === 'standoff' ? fastener.length : figures.nut.height;
			// The corners of the hexagon lie along x, and two of its flats face y.
			const corner = across / (2 * Math.cos(Math.PI / 6));
			const nutStandard = inch ? 'ASME B18.6.3' : 'ISO 4032';
			return {
				...said,
				standard: fastener.kind !== 'standoff' ? nutStandard : `none fixes its sizes: its across flats are those of the nut of its thread, ${nutStandard}, as makers commonly make it, and its thread goes from end to end`,
				...thread, across: round(across),
				...(fastener.kind !== 'standoff' ? { height: round(length) } : { length: round(length) }),
				bore: round(figures.tap),
				...box([-corner, -across / 2, -length], [corner, across / 2, 0])
			};
		}
		case 'ISO 7089':
		case 'washer': {
			const washer = figures.washer;
			const r = washer.outside / 2;
			return { ...said, standard: inch ? 'ASME B18.22.1, type A' : 'ISO 7089', ...thread, hole: round(washer.hole), outside: round(washer.outside), thickness: round(washer.thickness), ...box([-r, -r, -washer.thickness], [r, r, 0]) };
		}
	}
}
