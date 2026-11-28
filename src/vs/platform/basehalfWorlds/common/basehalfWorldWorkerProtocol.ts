/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { IBaseHalfWorldInterference, IBaseHalfWorldStepResult } from './basehalfWorldBuilder.js';
import { IBaseHalfWorldUsedFiles } from './basehalfWorldFiles.js';
import { IBaseHalfWorld } from './basehalfWorldFormat.js';
import { IBaseHalfWorldBounds } from './basehalfWorldKernel.js';
import { IBaseHalfWorldSharedFiles } from './basehalfWorldShared.js';
import { BaseHalfWorldColor, BaseHalfWorldView, IBaseHalfWorldMesh } from './basehalfWorldPicture.js';

/**
 * What the window and its worker that builds worlds say to each other
 * (docs/specs/worlds.md, "Limits": one window builds one world at a time, in
 * a worker). The worker's bundle imports this module, so it imports only its
 * siblings, which import nothing else.
 */

/** The worker says this once, when its own code is loaded and it can hear the window. The window then sends the start. */
export const BASEHALF_WORLD_WORKER_LOADED = 'basehalf.world.loaded';
/** The worker says this once, when the engine's module is loaded. */
export const BASEHALF_WORLD_WORKER_READY = 'basehalf.world.ready';
/** The worker says this when it could not start, with `message`. */
export const BASEHALF_WORLD_WORKER_FAILED = 'basehalf.world.failed';
/** The worker says this once, when it loaded the libraries of boards: for the first world that names a board, and not before. */
export const BASEHALF_WORLD_WORKER_BOARDS = 'basehalf.world.boards';

/** The first message to the worker: where the engine's module is, and where the libraries of boards are, which it loads when a world names a board. */
export interface IBaseHalfWorldWorkerStart {
	readonly type: 'basehalf.world.start';
	readonly moduleUrl: string;
	readonly boardEngineUrl: string;
}

export interface IBaseHalfWorldPictureRequest {
	readonly width: number;
	readonly height: number;
	readonly view: BaseHalfWorldView;
	/** The colour of a body whose object gives none. */
	readonly bodyColor: BaseHalfWorldColor;
	readonly edgeColor: BaseHalfWorldColor;
}

export interface IBaseHalfWorldBuildRequest {
	readonly type: 'basehalf.world.build';
	readonly id: number;
	/**
	 * What the world is built for, such as its file and the surface that
	 * shows it. The worker keeps the bodies of each key, so that the next
	 * build of the same key begins at the first changed step.
	 */
	readonly key: string;
	readonly world: IBaseHalfWorld;
	/** The world files the world uses, already read, or nothing for a world that uses none. */
	readonly used: IBaseHalfWorldUsedFiles | undefined;
	/**
	 * The text of each board file the world uses, by its path, or nothing for
	 * a world that names no board (docs/specs/worlds.md, "A board in a
	 * world"). A board is read with the library of footprints, which the
	 * worker has and the window has not: the worker reads each text into the
	 * steps of its solid, in place of what `used` holds for that path.
	 */
	readonly boardTexts: ReadonlyMap<string, string> | undefined;
	/**
	 * The files each of those boards shares sizes with, as the window read
	 * them, by the board's path (docs/specs/worlds.md, "Sizes that files
	 * share"); nothing while no board shares any. The worker reads a board
	 * with them.
	 */
	readonly boardShared: ReadonlyMap<string, IBaseHalfWorldSharedFiles> | undefined;
	/** Asks for a picture of the built world. */
	readonly picture: IBaseHalfWorldPictureRequest | undefined;
	/** Asks for the triangles and the edges of every body. */
	readonly meshes: boolean;
	/** Asks which objects share space (docs/specs/worlds.md, "Objects that share space"). */
	readonly checks: boolean;
}

/** Tells the worker that a key is no longer shown, so that it lets go of its bodies. */
export interface IBaseHalfWorldForgetRequest {
	readonly type: 'basehalf.world.forget';
	readonly key: string;
}

export type BaseHalfWorldWorkerRequest = IBaseHalfWorldWorkerStart | IBaseHalfWorldBuildRequest | IBaseHalfWorldForgetRequest;

export interface IBaseHalfWorldBuiltObjectData {
	readonly name: string;
	readonly color: string | undefined;
	/** For a body whose faces have colours of their own, as the parts of a board have: the colour of each face, or nothing for a face in the object's colour. */
	readonly faceColors?: readonly (string | undefined)[];
	/** The file and the object this object was taken from, for one that names a file. */
	readonly from: { readonly file: string; readonly object: string } | undefined;
	/** Why the object could not be taken from its file, in words. */
	readonly error: string | undefined;
	readonly steps: readonly IBaseHalfWorldStepResult[];
	/** The name of each face of the body, as a step writes it. */
	readonly faces: readonly string[];
	readonly bounds: IBaseHalfWorldBounds | undefined;
	readonly mesh: IBaseHalfWorldMesh | undefined;
}

/** Two objects that share space, with the triangles and edges of that space where the meshes were asked for. */
export interface IBaseHalfWorldInterferenceData extends IBaseHalfWorldInterference {
	readonly mesh?: IBaseHalfWorldMesh;
}

export interface IBaseHalfWorldPictureData {
	readonly width: number;
	readonly height: number;
	/** Red, green, blue, and opacity for each point, row by row from the top. */
	readonly pixels: Uint8ClampedArray;
}

export type BaseHalfWorldBuildReply =
	| {
		readonly type: 'basehalf.world.built';
		readonly id: number;
		/** Whether every object was found, every step built, every body is one closed solid, and, where it was asked, no two objects share space. */
		readonly ok: boolean;
		readonly objects: readonly IBaseHalfWorldBuiltObjectData[];
		/** The objects that share space, when that was asked; none otherwise. With the meshes, each has the mesh of the space it shares. */
		readonly interferences: readonly IBaseHalfWorldInterferenceData[];
		readonly picture: IBaseHalfWorldPictureData | undefined;
		/** How long the build took in the worker, in milliseconds. */
		readonly took: number;
		/**
		 * What failed in this build that is not the files', such as the
		 * libraries of boards that could not be loaded: the objects it
		 * concerns failed alone and the others were built. Such a build is
		 * shown, and nothing of it is kept beyond the window.
		 */
		readonly failure?: string;
	}
	| {
		/** The engine itself failed, which no file should bring about. */
		readonly type: 'basehalf.world.broke';
		readonly id: number;
		readonly message: string;
	};

export function isBaseHalfWorldBuildReply(value: unknown): value is BaseHalfWorldBuildReply {
	const type = (value as { readonly type?: unknown } | undefined)?.type;
	return type === 'basehalf.world.built' || type === 'basehalf.world.broke';
}
