/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfWorldReading, BaseHalfWorldStep, IBaseHalfWorld } from './basehalfWorldFormat.js';

/**
 * The files a world uses: world files (docs/specs/worlds.md, "Objects from
 * other files") and board files ("A board in a world"). Which they are, and
 * reading them all before a world is built. This module imports only its
 * sibling, so that the worker's bundle can.
 */

/** A world file that a world uses, as it was read: its world, or why it gives none, in words that follow the file's name. */
export type BaseHalfWorldUsedFile =
	| { readonly world: IBaseHalfWorld; readonly problem?: undefined }
	| { readonly world?: undefined; readonly problem: string };

/**
 * A board file that a world uses, as it was read: the steps that make the
 * board's solid, in the board's own directions, or why it gives none, in
 * words that follow the file's name. The engine of boards makes the steps
 * (`basehalfBoards/common/basehalfBoardSolid.ts`); the engine of worlds
 * builds them as it builds the steps of any object.
 */
export type BaseHalfWorldUsedBoard =
	| { readonly steps: readonly BaseHalfWorldStep[]; readonly problem?: undefined }
	| { readonly steps?: undefined; readonly problem: string };

/** The files a world uses, each by its path. */
export interface IBaseHalfWorldUsedFiles {
	/** The path of the world itself, with forward slashes, from which the files it names are found. */
	readonly path: string;
	readonly files: ReadonlyMap<string, BaseHalfWorldUsedFile>;
	/** The board files, or nothing where they were gathered by one who reads no boards. */
	readonly boards: ReadonlyMap<string, BaseHalfWorldUsedBoard> | undefined;
}

/** Reads a world file that a world uses: the file as it was read, or nothing for a file that is not there or cannot be read. */
export type BaseHalfWorldFileRead = (path: string) => Promise<BaseHalfWorldReading | undefined>;

/** Reads a board file that a world uses: its solid as steps or why it gives none, or nothing for a file that is not there or cannot be read. */
export type BaseHalfWorldBoardRead = (path: string) => Promise<BaseHalfWorldUsedBoard | undefined>;

/** Why a file that is not there, or that cannot be read, gives nothing: in words that follow the file's name. */
export const BASEHALF_WORLD_FILE_NOT_THERE = 'is not there or cannot be read';

/** The path of a file that a world file names, from the folder of that world file. */
export function baseHalfWorldUsedPath(from: string, file: string): string {
	const parts = from.split('/');
	parts.pop();
	for (const part of file.split('/')) {
		if (part === '' || part === '.') {
			continue;
		}
		if (part === '..' && parts.length > 0 && parts[parts.length - 1] !== '..' && parts[parts.length - 1] !== '') {
			parts.pop();
		} else {
			parts.push(part);
		}
	}
	return parts.join('/');
}

/**
 * Reads every file a world uses, and the files those use. `read` gives a
 * world file as it was read, and `readBoard` a board file, each nothing for
 * a file that is not there or cannot be read. Each file is read once, so
 * files that use each other in a circle end the reading; the builder refuses
 * the circle in words. `readBoard` is called only for a board that is named,
 * so a world without one costs nothing of what reads boards; without
 * `readBoard` no board is read, and the builder says so of each.
 */
export async function gatherBaseHalfWorldFiles(world: IBaseHalfWorld, path: string, read: BaseHalfWorldFileRead, readBoard?: BaseHalfWorldBoardRead): Promise<IBaseHalfWorldUsedFiles> {
	const files = new Map<string, BaseHalfWorldUsedFile>();
	const boards = new Map<string, BaseHalfWorldUsedBoard>();
	const waiting: { readonly world: IBaseHalfWorld; readonly path: string }[] = [{ world, path }];
	while (waiting.length > 0) {
		const next = waiting.pop()!;
		for (const object of next.world.objects) {
			if (object.board !== undefined && readBoard) {
				const used = baseHalfWorldUsedPath(next.path, object.board);
				if (!boards.has(used)) {
					boards.set(used, await readBoard(used) ?? { problem: BASEHALF_WORLD_FILE_NOT_THERE });
				}
			}
			if (!object.source) {
				continue;
			}
			const used = baseHalfWorldUsedPath(next.path, object.source.file);
			if (files.has(used) || used === path) {
				continue;
			}
			const reading = await read(used);
			if (!reading) {
				files.set(used, { problem: BASEHALF_WORLD_FILE_NOT_THERE });
			} else if (!reading.world) {
				const first = reading.errors[0];
				files.set(used, { problem: first ? `has an error on line ${first.line}: ${first.message}` : 'is not a world' });
			} else {
				files.set(used, { world: reading.world });
				waiting.push({ world: reading.world, path: used });
			}
		}
	}
	return { path, files, boards: readBoard ? boards : undefined };
}

/** The paths of the world files and the board files a world was found to use, for following them. */
export function baseHalfWorldUsedPaths(used: IBaseHalfWorldUsedFiles): string[] {
	return [...used.files.keys(), ...(used.boards?.keys() ?? [])];
}
