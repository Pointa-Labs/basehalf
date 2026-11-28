/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BaseHalfWorldReading, IBaseHalfWorld } from './basehalfWorldFormat.js';

/**
 * The world files a world uses (docs/specs/worlds.md, "Objects from other
 * files"): which they are, and reading them all before a world is built.
 * This module imports only its sibling, so that the worker's bundle can.
 */

/** A world file that a world uses, as it was read: its world, or why it gives none, in words that follow the file's name. */
export type BaseHalfWorldUsedFile =
	| { readonly world: IBaseHalfWorld; readonly problem?: undefined }
	| { readonly world?: undefined; readonly problem: string };

/** The files a world uses, each by its path. */
export interface IBaseHalfWorldUsedFiles {
	/** The path of the world itself, with forward slashes, from which the files it names are found. */
	readonly path: string;
	readonly files: ReadonlyMap<string, BaseHalfWorldUsedFile>;
}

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
 * file as it was read, or nothing for a file that is not there or cannot be
 * read. Each file is read once, so files that use each other in a circle
 * end the reading; the builder refuses the circle in words.
 */
export async function gatherBaseHalfWorldFiles(world: IBaseHalfWorld, path: string, read: (path: string) => Promise<BaseHalfWorldReading | undefined>): Promise<IBaseHalfWorldUsedFiles> {
	const files = new Map<string, BaseHalfWorldUsedFile>();
	const waiting: { readonly world: IBaseHalfWorld; readonly path: string }[] = [{ world, path }];
	while (waiting.length > 0) {
		const next = waiting.pop()!;
		for (const object of next.world.objects) {
			if (!object.source) {
				continue;
			}
			const used = baseHalfWorldUsedPath(next.path, object.source.file);
			if (files.has(used) || used === path) {
				continue;
			}
			const reading = await read(used);
			if (!reading) {
				files.set(used, { problem: 'is not there or cannot be read' });
			} else if (!reading.world) {
				const first = reading.errors[0];
				files.set(used, { problem: first ? `has an error on line ${first.line}: ${first.message}` : 'is not a world' });
			} else {
				files.set(used, { world: reading.world });
				waiting.push({ world: reading.world, path: used });
			}
		}
	}
	return { path, files };
}

/** The paths of the files a world was found to use, for following them. */
export function baseHalfWorldUsedPaths(used: IBaseHalfWorldUsedFiles): string[] {
	return [...used.files.keys()];
}
