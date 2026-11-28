/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { Node, parseTree } from '../../../base/common/json.js';
import { baseHalfWorldUsedPath } from './basehalfWorldFiles.js';

/**
 * The files a world file or a board file shares sizes with
 * (docs/specs/worlds.md, "Sizes that files share"): which they are, and
 * reading them all before the file is read. A reader of files reads no file
 * itself, so one who has a file read gathers these first and gives them to
 * the reader.
 */

/** The files a file shares sizes with, and the files those share, each by its path. */
export interface IBaseHalfWorldSharedFiles {
	/** The path of the file itself, with forward slashes, from which the files it names are found. */
	readonly path: string;
	/** The text of each file, or nothing for a file that is not there or cannot be read. */
	readonly texts: ReadonlyMap<string, string | undefined>;
}

/** Reads the text of a file, or gives nothing for a file that is not there or cannot be read. */
export type BaseHalfWorldSharedRead = (path: string) => Promise<string | undefined>;

/**
 * The files a text names in `shared`, as it writes them. What is no list of
 * texts gives none here: the reader of the file says what is wrong with it.
 */
export function baseHalfWorldSharedNames(text: string): string[] {
	const root = parseTree(text, [], { allowTrailingComma: true, allowEmptyContent: false }) as Node | undefined;
	if (root?.type !== 'object') {
		return [];
	}
	const list = root.children?.find(property => property.children?.[0]?.value === 'shared')?.children?.[1];
	if (list?.type !== 'array') {
		return [];
	}
	return (list.children ?? []).filter(entry => entry.type === 'string').map(entry => String(entry.value));
}

/**
 * Reads every file a file shares sizes with, and the files those share.
 * Each file is read once, so files that share each other in a circle end
 * the reading; the reader of the file refuses the circle in words.
 */
export async function gatherBaseHalfWorldShared(text: string, path: string, read: BaseHalfWorldSharedRead): Promise<IBaseHalfWorldSharedFiles> {
	const texts = new Map<string, string | undefined>();
	const waiting: { readonly text: string; readonly path: string }[] = [{ text, path }];
	while (waiting.length > 0) {
		const next = waiting.pop()!;
		for (const name of baseHalfWorldSharedNames(next.text)) {
			const shared = baseHalfWorldUsedPath(next.path, name);
			if (texts.has(shared) || shared === path) {
				continue;
			}
			const found = await read(shared);
			texts.set(shared, found);
			if (found !== undefined) {
				waiting.push({ text: found, path: shared });
			}
		}
	}
	return { path, texts };
}

/** The paths of the files a file was found to share sizes with, for following them. */
export function baseHalfWorldSharedPaths(shared: IBaseHalfWorldSharedFiles | undefined): string[] {
	return [...shared?.texts.keys() ?? []];
}
