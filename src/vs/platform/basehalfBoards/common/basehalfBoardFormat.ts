/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BASEHALF_WORLD_BOARD_FILE_SUFFIX, BaseHalfWorldProfile, IBaseHalfWorldFileError, isBaseHalfWorldBoardFileName } from '../../basehalfWorlds/common/basehalfWorldFormat.js';
import { BaseHalfBoardModel, IBaseHalfBoardBody } from './basehalfBoardCircuit.js';

/**
 * A board as its file gives it, after reading: every number worked out, every
 * default filled in, every footprint as its pads (docs/specs/boards.md, "The
 * board file"). Lengths are millimetres and angles degrees; `x` is to the
 * right and `y` away from the viewer, seen from the board's top.
 */

/** The end of a board file's name, in lower case: the one a world file knows a board by. */
export const BASEHALF_BOARD_FILE_SUFFIX = BASEHALF_WORLD_BOARD_FILE_SUFFIX;

/** The version of the format this BaseHalf reads and writes. */
export const BASEHALF_BOARD_FORMAT_VERSION = 1;

/** The most parts, nets, and pours a board may have, until a larger board was measured (Boards, "Limits"). */
export const BASEHALF_BOARD_MOST_PARTS = 200;
export const BASEHALF_BOARD_MOST_NETS = 300;
export const BASEHALF_BOARD_MOST_POURS = 16;

/** What a pour keeps and leaves where its file says nothing: what KiCad 10.0.7 gives a new zone (Boards, "Pours"). */
export const BASEHALF_BOARD_POUR_CLEARANCE = 0.5;
export const BASEHALF_BOARD_POUR_THERMAL: IBaseHalfBoardThermal = { gap: 0.5, width: 0.5 };
export const BASEHALF_BOARD_POUR_WIDTH = 0.25;

/** How long the drawing of the copper may take, in milliseconds (Boards, "Limits"). */
export const BASEHALF_BOARD_ROUTING_TIME = 60000;
/** The most time a check may give the drawing of the copper, in milliseconds: ten minutes, as a run's longest (D195). */
export const BASEHALF_BOARD_ROUTING_TIME_MOST = 600000;

/** Whether a file of this name is a board file. */
export function isBaseHalfBoardFileName(name: string): boolean {
	return isBaseHalfWorldBoardFileName(name);
}

export type BaseHalfBoardVec2 = readonly [number, number];

/** A side of the board. The top is the side at the greater `z`. */
export type BaseHalfBoardSide = 'top' | 'bottom';

/** The least distances and sizes the board is made with. */
export interface IBaseHalfBoardRules {
	/** The least gap between copper of two nets. */
	readonly clearance: number;
	/** The width of a trace whose net gives none. */
	readonly width: number;
	/** The pad and the drill of a via, as diameters. */
	readonly via: BaseHalfBoardVec2;
	/** The least distance of copper from the board's edge and from a hole. */
	readonly edge: number;
	/**
	 * The least gap between the walls of two drilled holes: of vias, of pads,
	 * and without copper. Two holes of one footprint are not held to it.
	 */
	readonly holeGap: number;
	/** The least width of a line printed beside a part: a thinner line is printed this wide (D171). */
	readonly silkWidth: number;
	/** The thickness of the copper of both sides, by which a run holds the copper of a net to its current (D191). */
	readonly copper: number;
	/** The most the copper may warm above the air at its current, in degrees Celsius (D191). */
	readonly rise: number;
}

/**
 * The rules of a board whose file gives none. `holeGap` is KiCad's default
 * for a board (D169); `silkWidth` the least width of a printed line that
 * factories state (D171); `copper` the 1 oz a square foot of copper that
 * factories make the outer layers of a board with unless asked for more, and
 * `rise` the rise in temperature boards are commonly laid out for (D191).
 */
export const BASEHALF_BOARD_DEFAULT_RULES: IBaseHalfBoardRules = { clearance: 0.15, width: 0.2, via: [0.6, 0.3], edge: 0.3, holeGap: 0.25, silkWidth: 0.15, copper: 0.035, rise: 10 };

/** The thickness of a board whose file gives none. */
export const BASEHALF_BOARD_DEFAULT_THICKNESS = 1.6;

/**
 * How far the leads of a part's pads with holes stand out of the board where
 * the part's `leads` does not say: the most that IPC J-STD-001 lets a lead
 * stand out on a board of class 3 (D176).
 */
export const BASEHALF_BOARD_LEAD_LENGTH = 1.5;

/**
 * One pad of a footprint, where the footprint has it: before its part is
 * turned, mirrored, or moved.
 */
export interface IBaseHalfBoardFootprintPad {
	/** The number of the pin the pad is soldered to, as the footprint counts it. */
	readonly pin: string;
	/** The middle of the pad. */
	readonly at: BaseHalfBoardVec2;
	/** The width and the height of the pad, before it is turned. */
	readonly size: BaseHalfBoardVec2;
	/** The radius of the pad's corners: 0 for a rectangle, half the shorter side for a circle or a rounded slot. */
	readonly round: number;
	/** How far the pad is turned in its footprint, counter to the clock. */
	readonly rotate: number;
	/**
	 * The hole through a pad that has one, as its width and height, turned as
	 * the pad is: two equal numbers for a round hole. A pad with a hole has
	 * copper on both sides of the board; a pad without one on its part's side.
	 */
	readonly drill: BaseHalfBoardVec2 | undefined;
	/** The corners of a pad that is no rectangle, about `at`; `size` is then the box around them. */
	readonly corners: readonly BaseHalfBoardVec2[] | undefined;
}

/** The copper a part is soldered to, and what else its footprint has, about the footprint's own origin. */
export interface IBaseHalfBoardFootprint {
	readonly pads: readonly IBaseHalfBoardFootprintPad[];
	/** Holes through the board that carry no copper. */
	readonly holes: readonly { readonly at: BaseHalfBoardVec2; readonly diameter: number }[];
	/** The lines printed on the board beside the part. */
	readonly lines: readonly { readonly points: readonly BaseHalfBoardVec2[]; readonly width: number }[];
	/** The outline of the place the part takes on the board, or nothing for the box around its pads and holes. */
	readonly body: readonly BaseHalfBoardVec2[] | undefined;
	/** Whether the part is made to hang over the board's edge. */
	readonly overEdge: boolean;
	/**
	 * The name a KiCad footprint file gives its footprint, for a footprint
	 * read from one: the list of parts names the footprint by it (D171).
	 */
	readonly name?: string;
}

/**
 * The library of footprints: the footprint of a name, or, for a name it does
 * not read, a sentence that says why. The engine gives it
 * (basehalfBoardEngine.ts); the reader of a board file asks it.
 */
export type BaseHalfBoardFootprintLibrary = (name: string) => IBaseHalfBoardFootprint | string;

export interface IBaseHalfBoardHole {
	/** The hole's name, unique among parts and holes. */
	readonly name: string;
	readonly line: number;
	readonly path: string;
	readonly at: BaseHalfBoardVec2;
	readonly diameter: number;
}

export interface IBaseHalfBoardPart {
	/** The part's name, unique among parts and holes: `R1`. */
	readonly name: string;
	/** The line of the file the part starts on, counted from 1. */
	readonly line: number;
	/** Where the part is in the file, such as `parts[3]`. */
	readonly path: string;
	/** The name of the footprint, or nothing for a footprint whose pads the file gives. */
	readonly footprintName: string | undefined;
	readonly footprint: IBaseHalfBoardFootprint;
	/** Where the footprint's origin is on the board. */
	readonly at: BaseHalfBoardVec2;
	/** How far the part is turned, counter to the clock seen from the top. */
	readonly rotate: number;
	readonly side: BaseHalfBoardSide;
	/** What is printed in the list of parts: `10uF`. */
	readonly value: string | undefined;
	/** The maker's number, for buying the part. */
	readonly part: string | undefined;
	/** The height of the part's body above the board. */
	readonly height: number | undefined;
	/**
	 * The part's own body where the file gives it: a rectangle in the
	 * footprint's directions, of a width along `x` and a depth along `y`,
	 * about `at` from the footprint's origin.
	 */
	readonly body?: { readonly size: BaseHalfBoardVec2; readonly at: BaseHalfBoardVec2 };
	/**
	 * How far the leads of the part's pads with holes stand out of the board
	 * on the side away from the part, where the file says it; a world takes
	 * {@link BASEHALF_BOARD_LEAD_LENGTH} otherwise (D176).
	 */
	readonly leads?: number;
	/**
	 * The names the file gives to pins, each with the number of its pad: for
	 * a pin of several pads, the first of them in the footprint's order, the
	 * number by which the pin is known.
	 */
	readonly pins: ReadonlyMap<string, string>;
	/** Each name of `pins` with the numbers of all of its pads, in the footprint's order: one, or the list the file gives (D175). */
	readonly pinPads: ReadonlyMap<string, readonly string[]>;
	/** Whether something is put on the part's pads: a part that is not placed gets no paste and stands in neither list. */
	readonly placed: boolean;
	/** What the part does in the circuit of a board that is run, or nothing for a part that is not in it. */
	readonly model: BaseHalfBoardModel | undefined;
}

/** One pin of a net. */
export interface IBaseHalfBoardNetPin {
	/** The pin as the file writes it: `U1.VIN`. */
	readonly text: string;
	readonly part: string;
	/** The number of the pin's pad: for a pin of several pads, the first of them in the footprint's order. */
	readonly pin: string;
	/** The numbers of all of the pin's pads, in the footprint's order: `pin` alone, or every pad of the list `pins` gives it. */
	readonly pads: readonly string[];
}

export interface IBaseHalfBoardNet {
	/** The net's name, unique among nets. */
	readonly name: string;
	readonly line: number;
	readonly path: string;
	readonly pins: readonly IBaseHalfBoardNetPin[];
	/** The width of the net's traces. */
	readonly width: number;
}

/** How a pad of a pour's net is joined to the pour: across a gap around it, by spokes of a width. */
export interface IBaseHalfBoardThermal {
	readonly gap: number;
	readonly width: number;
}

/** A copper area of one net (Boards, "Pours"). */
export interface IBaseHalfBoardPour {
	readonly line: number;
	/** Where the pour is in the file, such as `pours[0]`. */
	readonly path: string;
	readonly net: string;
	/** The sides it is poured on: one, or both, the top first. */
	readonly sides: readonly BaseHalfBoardSide[];
	/** The gap it keeps from copper of other nets; from holes and the board's edge it keeps the larger of this and the board's `edge`. */
	readonly clearance: number;
	/** How its pads are joined to it: by spokes across a gap, or, for nothing, solid. */
	readonly thermal: IBaseHalfBoardThermal | undefined;
	/** The least width of copper it leaves. */
	readonly width: number;
	/** The outline it is poured within, or nothing for the whole board. */
	readonly outline: BaseHalfWorldProfile | undefined;
	/**
	 * Whether it carries its net in place of traces (Boards, "A net carried
	 * by its pour", D177): the net is not routed, and each of its pads
	 * reaches the pour by its hole, the pour's copper, or a via beside it.
	 * Such a pour is of one side and has no outline.
	 */
	readonly carries: boolean;
}

export interface IBaseHalfBoard {
	/** The parameters by name: those of the files the file shares sizes with, then its own in the order of the file. */
	readonly parameters: ReadonlyMap<string, number>;
	/** For a file that takes parameters from files it shares sizes with: the file each of those is written in, by the parameter's name. */
	readonly sharedParameters?: ReadonlyMap<string, string>;
	/** The board's one closed outline, in the plane of `x` and `y`. */
	readonly outline: BaseHalfWorldProfile;
	readonly thickness: number;
	readonly rules: IBaseHalfBoardRules;
	readonly holes: readonly IBaseHalfBoardHole[];
	readonly parts: readonly IBaseHalfBoardPart[];
	readonly nets: readonly IBaseHalfBoardNet[];
	/** The pins that are left without a connection on purpose. */
	readonly open: readonly IBaseHalfBoardNetPin[];
	/** The copper areas, in the order of the file: there only for a file that has some. */
	readonly pours?: readonly IBaseHalfBoardPour[];
	/** The bodies its heaters heat and its thermistors read, by their names (docs/specs/world-running.md, "Bodies"): there only for a file that has some. */
	readonly bodies?: ReadonlyMap<string, IBaseHalfBoardBody>;
}

/** What is wrong with a board file, at one place of it: as a world file's errors are. */
export type IBaseHalfBoardFileError = IBaseHalfWorldFileError;

/** A board file read: the board, or what is wrong with the file. */
export type BaseHalfBoardReading =
	| { readonly board: IBaseHalfBoard; readonly errors?: undefined }
	| { readonly board?: undefined; readonly errors: readonly IBaseHalfBoardFileError[] };
