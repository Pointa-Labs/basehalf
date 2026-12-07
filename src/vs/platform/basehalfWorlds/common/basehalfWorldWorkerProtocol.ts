/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { IBaseHalfWorldInterference, IBaseHalfWorldStepResult } from './basehalfWorldBuilder.js';
import { IBaseHalfWorldUsedFiles } from './basehalfWorldFiles.js';
import { BaseHalfWorldVec3, IBaseHalfWorld } from './basehalfWorldFormat.js';
import { IBaseHalfWorldBounds } from './basehalfWorldKernel.js';
import { IBaseHalfWorldWeighedSolid } from './basehalfWorldMassProperties.js';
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
	/** Whether what is nearer is drawn larger, as on the card (D215). */
	readonly nearAndFar?: boolean;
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
	/**
	 * With the checks, asks the triangles and the edges of the space each pair
	 * shares without those of the bodies: for a pose of the joints, whose
	 * bodies the view moves itself (docs/specs/worlds.md, "Joints in the
	 * view").
	 */
	readonly spaces?: boolean;
	/**
	 * Asks each closed solid's volume and centre as the kernel measures them,
	 * which a run's physics weighs a body by (docs/specs/world-physics.md,
	 * "Mass", D220). Measuring takes as long as building, so it is asked when a
	 * run starts and not at every build.
	 */
	readonly solids?: boolean;
}

/** Tells the worker that a key is no longer shown, so that it lets go of its bodies. */
export interface IBaseHalfWorldForgetRequest {
	readonly type: 'basehalf.world.forget';
	readonly key: string;
}

/** A joint of a world, as its check is asked: a parameter of the world's own file and its range. */
export interface IBaseHalfWorldCheckedJoint {
	readonly name: string;
	readonly from: number;
	readonly to: number;
}

/**
 * Asks the worker to check the world for each joint as `"vary": "<joint>"`
 * checks it (docs/specs/worlds.md, "Joints in the view"), one joint after the
 * other, with a builder of its own, giving way to the builds of the view
 * between each two of its builds. A check of the same key that is asked
 * again stops the one before.
 */
export interface IBaseHalfWorldCheckRequest {
	readonly type: 'basehalf.world.check';
	readonly id: number;
	readonly key: string;
	/** The text of the world file, which the check reads at each value of a joint. */
	readonly text: string;
	/** The files the world file shares sizes with, as the window read them. */
	readonly shared: IBaseHalfWorldSharedFiles | undefined;
	readonly used: IBaseHalfWorldUsedFiles | undefined;
	readonly boardTexts: ReadonlyMap<string, string> | undefined;
	readonly boardShared: ReadonlyMap<string, IBaseHalfWorldSharedFiles> | undefined;
	readonly joints: readonly IBaseHalfWorldCheckedJoint[];
}

/** Stops the check of a key that is no longer wanted: its files changed, or the view closed. */
export interface IBaseHalfWorldStopCheckRequest {
	readonly type: 'basehalf.world.stopCheck';
	readonly key: string;
}

export type BaseHalfWorldWorkerRequest = IBaseHalfWorldWorkerStart | IBaseHalfWorldBuildRequest | IBaseHalfWorldForgetRequest | IBaseHalfWorldCheckRequest | IBaseHalfWorldStopCheckRequest;

/** What is wrong with the world at a value, as the check of a joint found it: the pairs that share space, a board's part named, and what failed. */
export interface IBaseHalfWorldJointWrong {
	readonly interferences: readonly { readonly a: string; readonly b: string }[];
	readonly failed: readonly string[];
}

/** A stretch of a joint's range where the world is not ok: from the first value at which it is wrong to the last. */
export interface IBaseHalfWorldJointStretch extends IBaseHalfWorldJointWrong {
	readonly from: number;
	readonly to: number;
}

/**
 * What the check of one joint found (docs/specs/worlds.md, "Joints in the
 * view", D181), as its slider shows it.
 */
export interface IBaseHalfWorldJointCheck {
	readonly joint: string;
	/** How finely the places of the way were found. */
	readonly within: number;
	/** The stretches of the range where the world is not ok, in the order of the range. */
	readonly stretches: readonly IBaseHalfWorldJointStretch[];
	/**
	 * The least gap of the motion: of the pairs that move to each other, those
	 * that never touch along the way and whose gap is not the same at every
	 * pose, the pair that comes nearest, with the value of the joint there
	 * and the two points.
	 */
	readonly least?: { readonly a: string; readonly b: string; readonly distance: number; readonly value: number; readonly from: BaseHalfWorldVec3; readonly to: BaseHalfWorldVec3 };
	/** Whether the check did not search the whole way: places were left when its builds were spent, or pairs that move were not measured. */
	readonly short: boolean;
}

/** The answer of a joint whose check is done, or the end of the check, with why it stopped where the engine failed. */
export type BaseHalfWorldCheckReply =
	| { readonly type: 'basehalf.world.checked'; readonly id: number; readonly check: IBaseHalfWorldJointCheck }
	| { readonly type: 'basehalf.world.checkEnded'; readonly id: number; readonly message?: string };

export function isBaseHalfWorldCheckReply(value: unknown): value is BaseHalfWorldCheckReply {
	const type = (value as { readonly type?: unknown } | undefined)?.type;
	return type === 'basehalf.world.checked' || type === 'basehalf.world.checkEnded';
}

export interface IBaseHalfWorldBuiltObjectData {
	readonly name: string;
	readonly color: string | undefined;
	/** For a body whose faces have colours of their own, as the parts of a board have: the colour of each face, or nothing for a face in the object's colour. */
	readonly faceColors?: readonly (string | undefined)[];
	/** The file and the object this object was taken from, for one that names a file. */
	readonly from: { readonly file: string; readonly object: string } | undefined;
	/** Its density, its part file's where the world gives none, which a run's physics weighs it by (D193). */
	readonly density?: number;
	/** Why the object could not be taken from its file, in words. */
	readonly error: string | undefined;
	readonly steps: readonly IBaseHalfWorldStepResult[];
	/** The name of each face of the body, as a step writes it. */
	readonly faces: readonly string[];
	readonly bounds: IBaseHalfWorldBounds | undefined;
	readonly mesh: IBaseHalfWorldMesh | undefined;
	/** The closed solid's volume in cubic millimetres and its centre, where they were asked for (D220). */
	readonly solid?: IBaseHalfWorldWeighedSolid;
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
