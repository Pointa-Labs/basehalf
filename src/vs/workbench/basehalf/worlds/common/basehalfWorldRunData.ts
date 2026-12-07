/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import type { IBaseHalfBoardRunDisplayData } from '../../../../platform/basehalfBoards/common/basehalfBoardDisplay.js';
import type { BaseHalfBoardChipKind } from '../../../../platform/basehalfBoards/common/basehalfBoardCircuit.js';
import type { BaseHalfBoardNetlistFile } from '../../../../platform/basehalfBoards/common/basehalfBoardRunFiles.js';
import type { IBaseHalfBoardStreamNow } from '../../../../platform/basehalfBoards/common/basehalfBoardSerialHost.js';
import type { IBaseHalfWorld } from '../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import type { IBaseHalfWorldWeighedSolid } from '../../../../platform/basehalfWorlds/common/basehalfWorldMassProperties.js';
import type { IBaseHalfWorldSharedFiles } from '../../../../platform/basehalfWorlds/common/basehalfWorldShared.js';

/**
 * What a run of a world in its view is given and tells
 * (docs/specs/world-running.md, "A run in the world view"). The world view
 * starts the run through a service whose worker is the board view's, which
 * comes after the world view in the order of the folders; so what both sides
 * say is here, below both. The worker's bundle imports this module, so it
 * holds types alone, which leave no code behind.
 */

/** A board of the world's own file, as the window read its files for a run. */
export interface IBaseHalfWorldRunBoardFiles {
	/** The object of the world that is the board. */
	readonly object: string;
	/** The path of the board file as the world names it, for the words of what is wrong with it. */
	readonly file: string;
	/** The text of the board file. */
	readonly text: string;
	/** The files it shares sizes with, as they were read, or nothing for a board that shares none. */
	readonly shared?: IBaseHalfWorldSharedFiles;
	/** The program of its microcontroller, as the bytes of its firmware file: nothing for a board without one. */
	readonly firmware?: Uint8Array;
	/** The netlist files its logic parts name, each by its path as the board file writes it: its text, or why it was not read. */
	readonly netlists?: Readonly<Record<string, BaseHalfBoardNetlistFile>>;
	/** The file its microcontroller's EEPROM is written from, by its path as the model writes it, which the worker reads (D212). */
	readonly eeprom?: { readonly name: string; readonly content: Uint8Array };
}

/** What a run of a world is started with: the world as the window read it, at the values its joints start from, and its boards. */
export interface IBaseHalfWorldRunFiles {
	readonly world: IBaseHalfWorld;
	readonly boards: readonly IBaseHalfWorldRunBoardFiles[];
	/**
	 * The triangles of each object's body where the view has it when Run is
	 * pressed, in the world's millimetres (docs/specs/world-physics.md, "The
	 * view"): the shapes and the masses of the run's bodies.
	 */
	readonly meshes: readonly IBaseHalfWorldRunMeshData[];
}

/** The triangles of an object's body: its corners, three numbers each, and its triangles, three corners each. */
export interface IBaseHalfWorldRunMeshData {
	readonly object: string;
	readonly positions: Float32Array;
	readonly triangles: Uint32Array;
	/** The density its build has, a part file's where the world gives none (D193). */
	readonly density?: number;
	/** The solid itself as the kernel measures it, its volume in cubic millimetres and its centre where the object starts, which the run weighs its body by (D220). */
	readonly solid?: IBaseHalfWorldWeighedSolid;
}

/** A board of a running world, as the run began. */
export interface IBaseHalfWorldRunBoardData {
	readonly object: string;
	/** Its microcontroller: nothing for a board without one. */
	readonly chip?: { readonly part: string; readonly is: BaseHalfBoardChipKind; readonly clock: number };
	/** Whether its microcontroller could have its supply: one that nothing of its board could give power does not run; one behind a key runs, and starts when its power comes (D187). A board without one runs. */
	readonly powered: boolean;
	/** Its lights, by their parts' names, in the order of its file. */
	readonly lights: readonly string[];
}

/**
 * What a number of a run is (docs/specs/world-running.md, "A run in the
 * world view", "The numbers of the run"): the temperature of a body of a
 * board, in degrees Celsius (D189); a switch that a sense closes, 1 while it
 * is closed and 0 while it is open; the place of a potentiometer's wiper,
 * from 0 to 1; what an analog sensor reads, in g, degrees a second,
 * millimetres, or newtons (D195); the cycles of an encoder; the value of a
 * joint without ends; and the speed of a DC motor, in turns a minute.
 */
export type BaseHalfWorldRunNumberKind = 'celsius' | 'closed' | 'wiper' | 'cycles' | 'joint' | 'rpm' | 'touch' | 'accelerometer' | 'gyroscope' | 'distance' | 'force';

/** A row of the list of what a run says beyond its joints and lights. */
export interface IBaseHalfWorldRunNumber {
	/** What it is of: a body by its board's object and its name, as `heater.hotend`; a sense or a motor by its part, as `pcb.J4`; and a joint by its name. */
	readonly of: string;
	readonly kind: BaseHalfWorldRunNumberKind;
	/** Its value, to the figures the view shows. */
	readonly value: number;
	/** Of a body's temperature: whether a heater of it carried a current since the worker last looked (D189). */
	readonly on?: boolean;
}

/** A body of a board of a running world, by the board's object and its name, as `heater.hotend`, with the most it takes where its board file gives it (D189). */
export interface IBaseHalfWorldRunBodyData {
	readonly of: string;
	readonly most?: number;
}

/** A finding of a running world: the world's own, or one of a board's, whose object it names. */
export interface IBaseHalfWorldRunFindingData {
	/** The board's object, for a finding of a board. */
	readonly board?: string;
	readonly kind: string;
	/** Where it is: the actuator, as `pcb.M1`, or the pin or the part of the board. */
	readonly where: string;
	readonly at: number;
	readonly message: string;
}

/** What a serial line of a board sent since the window was last told. */
export interface IBaseHalfWorldRunSerialData {
	readonly board: string;
	/** The pin it leaves on: `U1.PD1`. */
	readonly pin: string;
	readonly baud: number;
	readonly text: string;
}

/** The run has begun: the world's time is 0. */
export interface IBaseHalfWorldRunStartedData {
	/** The boards that run, in the order of the world's objects. */
	readonly boards: readonly IBaseHalfWorldRunBoardData[];
	/** The joints that a drive moves, which the run alone sets, in the order of the file's parameters. */
	readonly driven: readonly string[];
	/** The numbers of the run as it begins, in the order the view lists them. */
	readonly numbers: readonly IBaseHalfWorldRunNumber[];
	/** What is found before anything runs. */
	readonly findings: readonly IBaseHalfWorldRunFindingData[];
	/** The bodies of the boards, in the order of the boards and of each board file, and the air of the run in degrees Celsius: what an object that shows a body is drawn against (D189). */
	readonly bodies: readonly IBaseHalfWorldRunBodyData[];
	readonly air: number;
	/** The objects that move in the run, in the order of the file: those each frame's `poses` place (D193). */
	readonly moving: readonly string[];
	/** The objects a person's hand can pull (D217): those whose bodies lie loose or move on a joint. */
	readonly byHand: readonly string[];
}

/**
 * What a trail grew by since the window was last told (docs/specs/world-running.md,
 * "A run in the world view", D189): four numbers a point, its x, y, and z,
 * and 1 where it begins a polyline or 0 where it goes on from the point
 * before it.
 */
export interface IBaseHalfWorldRunTrailData {
	/** The points its path kept for good since the window was last told, which follow those told before. */
	readonly kept: Float32Array;
	/** The stretch being made after them as it stands, in place of what was told of it before: empty while none is. */
	readonly open: Float32Array;
}

/** Where lines sent a line at a time to a port of a board stand, by the board's object and the port's receiving pin as `U1.PE0` (D190). */
export interface IBaseHalfWorldRunStreamData extends IBaseHalfBoardStreamNow {
	readonly board: string;
	readonly pin: string;
}

/** What changed since the window was last told. */
export interface IBaseHalfWorldRunFrameData {
	/** The world's time, in seconds. */
	readonly time: number;
	/** How far the world's time is behind the real time since the run began, in seconds. */
	readonly behind: number;
	/** The joints that a drive moves whose values changed, by name. */
	readonly joints: Readonly<Record<string, number>>;
	/** The lights whose strength changed, by the board's object and then the part: from 0 to 1. */
	readonly lights: Readonly<Record<string, Readonly<Record<string, number>>>>;
	readonly serial: readonly IBaseHalfWorldRunSerialData[];
	readonly findings: readonly IBaseHalfWorldRunFindingData[];
	/** The numbers of the run that changed. */
	readonly numbers: readonly IBaseHalfWorldRunNumber[];
	/** The trails that grew, by their names: each its object's unless it has one of its own (D189, D190). */
	readonly trails: Readonly<Record<string, IBaseHalfWorldRunTrailData>>;
	/** The lines sent a line at a time whose sending changed, each as it stands now: none where nothing changed (D190). */
	readonly streams?: readonly IBaseHalfWorldRunStreamData[];
	/** The displays whose panel changed, by the board's object and then the part, each with the pages that changed (D207). */
	readonly displays?: Readonly<Record<string, Readonly<Record<string, IBaseHalfBoardRunDisplayData>>>>;
	/**
	 * Where each moving object is, as the run's physics has it, where some
	 * moved since the window was last told (D193): twelve numbers each, the
	 * turn and the move in millimetres from where the world is drawn, by
	 * rows, in the order of the start's `moving`.
	 */
	readonly poses?: Float32Array;
	/**
	 * The force a person's hand pulls with, in newtons to two figures, where
	 * it changed (D217): its mean since the window was last told, and
	 * nothing in a frame after the hand let go.
	 */
	readonly hand?: number;
}

/** The window is told what changed of a running world at most this often, in milliseconds: what moves is seen at the rate of the screen. */
export const BASEHALF_WORLD_RUN_FRAME_MS = 16;

/** The points of a trail kept for good that one frame tells at most: the rest are told in the frames after (D189). */
export const BASEHALF_WORLD_RUN_TRAIL_FRAME_MOST = 10_000;
