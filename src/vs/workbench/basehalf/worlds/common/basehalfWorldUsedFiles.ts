/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { relativePath } from '../../../../base/common/resources.js';
import { URI } from '../../../../base/common/uri.js';
import { gatherBaseHalfWorldFiles, IBaseHalfWorldUsedFiles } from '../../../../platform/basehalfWorlds/common/basehalfWorldFiles.js';
import { IBaseHalfWorld } from '../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { readBaseHalfWorld } from '../../../../platform/basehalfWorlds/common/basehalfWorldReader.js';
import { IFileService } from '../../../../platform/files/common/files.js';
import { baseHalfWorldVersion } from './basehalfWorlds.js';

/**
 * The world files and the board files a world uses, read for the window
 * (docs/specs/worlds.md, "Objects from other files" and "A board in a
 * world"). The card's picture and the world view both read them here, each
 * from the folder of the file that names it, and both follow what was read:
 * a world is built again when one of these files changes, appears, or goes.
 */

/** A world file is text that a person or an agent writes: a larger file is not read. */
export const BASEHALF_WORLD_FILE_MAX_BYTES = 16 * 1024 * 1024;

/** A file a world uses, as it was found when the world was read. */
export interface IBaseHalfWorldUsedFileRead {
	readonly resource: URI;
	/** The version of the content that was read; nothing for a file that is not there or cannot be read. */
	readonly version: string | undefined;
}

export interface IBaseHalfWorldUsedRead {
	/** What the engine is given with the world; nothing for a world that uses no file. */
	readonly used: IBaseHalfWorldUsedFiles | undefined;
	/** Every file the world uses, world files and board files, through however many files, in the order they were read. */
	readonly files: readonly IBaseHalfWorldUsedFileRead[];
	/**
	 * The text of each board file that was read, by its path; nothing for a
	 * world that names no board. The window has no library of footprints, so
	 * it reads a board as text, and the engine's worker reads the text into
	 * the board's solid.
	 */
	readonly boards: ReadonlyMap<string, string> | undefined;
}

/** What the window says of a board whose text it read, until the engine's worker has read the text: an engine that reads no board answers with it. */
export const BASEHALF_WORLD_BOARD_NOT_READ_YET = 'was read as text, and the engine did not read it as a board';

/** The text of a world file without the mark of the byte order, which is no part of it. */
export function baseHalfWorldFileText(text: string): string {
	return text.charCodeAt(0) === 0xFEFF ? text.slice(1) : text;
}

/**
 * Reads every file a world uses, each once. The files have the address of
 * the world file with another path: the path a world file names is taken
 * from the folder of that file, and may lead out of the workspace folder.
 * A file that is not there or cannot be read fails the objects that name it,
 * in the engine's words, and is listed without a version. A board file is
 * read as its text, which the engine's worker reads into the board's solid.
 */
export async function readBaseHalfWorldUsedFiles(fileService: Pick<IFileService, 'readFile'>, resource: URI, world: IBaseHalfWorld): Promise<IBaseHalfWorldUsedRead> {
	if (!world.objects.some(object => object.source || object.board !== undefined)) {
		return { used: undefined, files: [], boards: undefined };
	}
	const files: IBaseHalfWorldUsedFileRead[] = [];
	const boards = new Map<string, string>();
	const used = await gatherBaseHalfWorldFiles(world, resource.path, async path => {
		const file = resource.with({ path });
		try {
			const content = await fileService.readFile(file, { limits: { size: BASEHALF_WORLD_FILE_MAX_BYTES } });
			files.push({ resource: file, version: baseHalfWorldVersion(content) });
			return readBaseHalfWorld(baseHalfWorldFileText(content.value.toString()));
		} catch {
			files.push({ resource: file, version: undefined });
			return undefined;
		}
	}, async path => {
		const file = resource.with({ path });
		try {
			const content = await fileService.readFile(file, { limits: { size: BASEHALF_WORLD_FILE_MAX_BYTES } });
			files.push({ resource: file, version: baseHalfWorldVersion(content) });
			boards.set(path, baseHalfWorldFileText(content.value.toString()));
			return { problem: BASEHALF_WORLD_BOARD_NOT_READ_YET };
		} catch {
			files.push({ resource: file, version: undefined });
			return undefined;
		}
	});
	return { used, files, boards: boards.size > 0 ? boards : undefined };
}

/**
 * What tells one reading of a world from another: the version of its own
 * file, and of each file it uses. Two readings with the same words hold the
 * same content.
 */
export function baseHalfWorldReadVersion(version: string, files: readonly IBaseHalfWorldUsedFileRead[]): string {
	return files.length === 0 ? version : [version, ...files.map(file => `${file.resource.path}=${file.version ?? ''}`)].join('\n');
}

/**
 * The path of a file a world uses from the workspace folder, with forward
 * slashes, as the path of the world itself is written for agents. `file` is
 * the path the engine names the file by: the path of its address. A file
 * outside the workspace folder begins with `../`.
 */
export function baseHalfWorldUsedFilePath(workspaceFolder: URI, world: URI, file: string): string {
	return relativePath(workspaceFolder, world.with({ path: file })) ?? file;
}
