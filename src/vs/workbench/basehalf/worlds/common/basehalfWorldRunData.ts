/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import type { BaseHalfBoardChipKind } from '../../../../platform/basehalfBoards/common/basehalfBoardCircuit.js';
import type { BaseHalfBoardNetlistFile } from '../../../../platform/basehalfBoards/common/basehalfBoardRunFiles.js';
import type { IBaseHalfWorld } from '../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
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
}

/** What a run of a world is started with: the world as the window read it, at the values its joints start from, and its boards. */
export interface IBaseHalfWorldRunFiles {
	readonly world: IBaseHalfWorld;
	readonly boards: readonly IBaseHalfWorldRunBoardFiles[];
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
 * world view", "The numbers of the run"): a switch that a sense closes, 1
 * while it is closed and 0 while it is open; the place of a potentiometer's
 * wiper, from 0 to 1; the cycles of an encoder; the value of a joint without
 * ends; and the speed of a DC motor, in turns a minute.
 */
export type BaseHalfWorldRunNumberKind = 'closed' | 'wiper' | 'cycles' | 'joint' | 'rpm';

/** A row of the list of what a run says beyond its joints and lights. */
export interface IBaseHalfWorldRunNumber {
	/** What it is of: a sense or a motor by its part, as `pcb.J4`, and a joint by its name. */
	readonly of: string;
	readonly kind: BaseHalfWorldRunNumberKind;
	/** Its value, to the figures the view shows. */
	readonly value: number;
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
}

/** The window is told what changed of a running world at most this often, in milliseconds: what moves is seen at the rate of the screen. */
export const BASEHALF_WORLD_RUN_FRAME_MS = 16;
