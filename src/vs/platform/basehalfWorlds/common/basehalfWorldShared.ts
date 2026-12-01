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
 * the reader. The footprint files a board file's parts name
 * (docs/specs/boards.md, "Footprints from KiCad files") are gathered with
 * them, among the same texts.
 */

/** The files a file shares sizes with, and the files those share, each by its path; for a board, also the footprint files it names. */
export interface IBaseHalfWorldSharedFiles {
	/** The path of the file itself, with forward slashes, from which the files it names are found. */
	readonly path: string;
	/** The text of each file, or nothing for a file that is not there or cannot be read. */
	readonly texts: ReadonlyMap<string, string | undefined>;
	/**
	 * Numbers that parameters of shared files have in place of what those
	 * files give them, by the file's path and the parameter's name: what was
	 * set from outside for the world that is read, for the files it uses.
	 */
	readonly set?: BaseHalfWorldSharedSet;
}

export type BaseHalfWorldSharedSet = ReadonlyMap<string, ReadonlyMap<string, number>>;

/**
 * Of the numbers set from outside for a file, those of parameters the file
 * takes from shared files, by the file each is written in: a shared size
 * is one number wherever it is shared, so the files the world uses are
 * read with it too.
 */
export function baseHalfWorldSharedSet(set: ReadonlyMap<string, number> | undefined, sharedParameters: ReadonlyMap<string, string> | undefined): BaseHalfWorldSharedSet | undefined {
	const byFile = new Map<string, Map<string, number>>();
	for (const [name, value] of set ?? []) {
		const file = sharedParameters?.get(name);
		if (file !== undefined) {
			const ofFile = byFile.get(file) ?? new Map<string, number>();
			ofFile.set(name, value);
			byFile.set(file, ofFile);
		}
	}
	return byFile.size > 0 ? byFile : undefined;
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
 * The names of the parameters a text of a world file or a board file has of
 * its own, as it writes them: what is no object gives none here, as the
 * reader of the file says what is wrong with it.
 */
export function baseHalfWorldParameterNames(text: string): string[] {
	const root = parseTree(text, [], { allowTrailingComma: true, allowEmptyContent: false }) as Node | undefined;
	if (root?.type !== 'object') {
		return [];
	}
	const parameters = root.children?.find(property => property.children?.[0]?.value === 'parameters')?.children?.[1];
	return parameters?.type === 'object' ? (parameters.children ?? []).map(property => String(property.children?.[0]?.value)) : [];
}

/**
 * Reads every file a file shares sizes with, and the files those share.
 * Each file is read once, so files that share each other in a circle end
 * the reading; the reader of the file refuses the circle in words. `also`
 * names more files the text itself reads, from its folder, as a board names
 * its footprint files; only their texts are taken.
 */
export async function gatherBaseHalfWorldShared(text: string, path: string, read: BaseHalfWorldSharedRead, also: readonly string[] = []): Promise<IBaseHalfWorldSharedFiles> {
	const texts = new Map<string, string | undefined>();
	for (const name of also) {
		const file = baseHalfWorldUsedPath(path, name);
		if (!texts.has(file) && file !== path) {
			texts.set(file, await read(file));
		}
	}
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
