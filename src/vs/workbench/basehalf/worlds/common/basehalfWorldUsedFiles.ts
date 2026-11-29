/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { relativePath } from '../../../../base/common/resources.js';
import { URI } from '../../../../base/common/uri.js';
import { baseHalfBoardFootprintFileNames } from '../../../../platform/basehalfBoards/common/basehalfBoardKicadFootprint.js';
import { baseHalfWorldUsedPath, gatherBaseHalfWorldFiles, IBaseHalfWorldUsedFiles } from '../../../../platform/basehalfWorlds/common/basehalfWorldFiles.js';
import { BaseHalfWorldReading, IBaseHalfWorld } from '../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { readBaseHalfWorld } from '../../../../platform/basehalfWorlds/common/basehalfWorldReader.js';
import { baseHalfWorldSharedNames, gatherBaseHalfWorldShared, IBaseHalfWorldSharedFiles } from '../../../../platform/basehalfWorlds/common/basehalfWorldShared.js';
import { IFileService } from '../../../../platform/files/common/files.js';
import { baseHalfWorldVersion } from './basehalfWorlds.js';

/**
 * The files a world file or a board file is read with, read for the window:
 * the files it shares sizes with (docs/specs/worlds.md, "Sizes that files
 * share"), and for a world the world files and the board files it uses
 * ("Objects from other files" and "A board in a world"). The card's picture
 * and the view both read them here, each from the folder of the file that
 * names it, and both follow what was read: a world or a board is built
 * again when one of these files changes, appears, or goes.
 */

/** A world file is text that a person or an agent writes: a larger file is not read. */
export const BASEHALF_WORLD_FILE_MAX_BYTES = 16 * 1024 * 1024;

/** A file a world or a board is read with, as it was found then. */
export interface IBaseHalfWorldUsedFileRead {
	readonly resource: URI;
	/** The version of the content that was read; nothing for a file that is not there or cannot be read. */
	readonly version: string | undefined;
}

export interface IBaseHalfWorldUsedRead {
	/** What the engine is given with the world; nothing for a world that uses no file. */
	readonly used: IBaseHalfWorldUsedFiles | undefined;
	/**
	 * Every file that was read for the world, in the order they were read:
	 * the world files and the board files it uses, through however many
	 * files, and the files each of them, and the world itself, shares sizes
	 * with.
	 */
	readonly files: readonly IBaseHalfWorldUsedFileRead[];
	/**
	 * The text of each board file that was read, by its path; nothing for a
	 * world that names no board. The window has no library of footprints, so
	 * it reads a board as text, and the engine's worker reads the text into
	 * the board's solid.
	 */
	readonly boards: ReadonlyMap<string, string> | undefined;
	/** The files each of those boards shares sizes with, by the board's path; nothing while none shares any. The worker reads the board with them. */
	readonly boardShared: ReadonlyMap<string, IBaseHalfWorldSharedFiles> | undefined;
}

/** What the window says of a board whose text it read, until the engine's worker has read the text: an engine that reads no board answers with it. */
export const BASEHALF_WORLD_BOARD_NOT_READ_YET = 'was read as text, and the engine did not read it as a board';

/** The text of a world file without the mark of the byte order, which is no part of it. */
export function baseHalfWorldFileText(text: string): string {
	return text.charCodeAt(0) === 0xFEFF ? text.slice(1) : text;
}

/**
 * The path of a file from the folder of another, with forward slashes, as a
 * file of that folder would name it: `parts/tray.world.json`, or
 * `../sizes.world.json` for a file outside it. Both are paths of addresses.
 */
export function baseHalfWorldPathFrom(from: string, path: string): string {
	const folder = from.split('/');
	folder.pop();
	const parts = path.split('/');
	let same = 0;
	while (same < folder.length && same < parts.length - 1 && folder[same] === parts[same]) {
		same++;
	}
	return [...folder.slice(same).map(() => '..'), ...parts.slice(same)].join('/');
}

/**
 * The files of one reading of a world or a board, each read once, however
 * many files name it. The files have the address of the file that is read
 * for with another path: a path that a file names is taken from the folder
 * of that file, and may lead out of the workspace folder.
 */
export class BaseHalfWorldFileReads {

	/** Every file that was read, in the order they were first asked for. A file that is not there or cannot be read has no version. */
	readonly files: IBaseHalfWorldUsedFileRead[] = [];
	private readonly texts = new Map<string, Promise<string | undefined>>();

	/** @param resource The file that is read for: the world or the board of a card or a view. It is not read here. */
	constructor(private readonly fileService: Pick<IFileService, 'readFile'>, readonly resource: URI) { }

	/** The text of a file by its path, without the mark of the byte order; nothing for a file that is not there or cannot be read. */
	text(path: string): Promise<string | undefined> {
		let text = this.texts.get(path);
		if (!text) {
			const file = this.resource.with({ path });
			// Listed when it is asked for, so that the order of the files is the order of the reading whatever the disk answers first.
			const listed = this.files.length;
			this.files.push({ resource: file, version: undefined });
			text = this.fileService.readFile(file, { limits: { size: BASEHALF_WORLD_FILE_MAX_BYTES } }).then(content => {
				this.files[listed] = { resource: file, version: baseHalfWorldVersion(content) };
				return baseHalfWorldFileText(content.value.toString());
			}, () => undefined);
			this.texts.set(path, text);
		}
		return text;
	}

	/**
	 * The files a text shares sizes with, and the files those share, read
	 * (docs/specs/worlds.md, "Sizes that files share"), and for a board the
	 * footprint files its parts name (docs/specs/boards.md, "Footprints from
	 * KiCad files"). `path` is the path of the address of the file the text
	 * is of. Nothing for a text that names none: its reader then needs none.
	 *
	 * The files are named by their paths from the folder of the file that is
	 * read for, the text's own file too: the reader says an error of a
	 * shared file with that name, and names the file a shared parameter is
	 * written in by it. `baseHalfWorldUsedPath` from the file that is read
	 * for gives the path of the address again.
	 */
	async shared(text: string, path: string): Promise<IBaseHalfWorldSharedFiles | undefined> {
		const footprints = baseHalfBoardFootprintFileNames(text);
		if (baseHalfWorldSharedNames(text).length === 0 && footprints.length === 0) {
			return undefined;
		}
		return gatherBaseHalfWorldShared(text, baseHalfWorldPathFrom(this.resource.path, path), shared => this.text(baseHalfWorldUsedPath(this.resource.path, shared)), footprints);
	}
}

/**
 * Reads every file a world uses, each once. A file that is not there or
 * cannot be read fails the objects that name it, in the engine's words, and
 * is listed without a version. A world file is read with the files it shares
 * sizes with. A board file is read as its text, which the engine's worker
 * reads into the board's solid, with the files the board shares sizes with.
 */
export async function readBaseHalfWorldUsedFiles(reads: BaseHalfWorldFileReads, world: IBaseHalfWorld): Promise<IBaseHalfWorldUsedRead> {
	if (!world.objects.some(object => object.source || object.board !== undefined)) {
		return { used: undefined, files: [...reads.files], boards: undefined, boardShared: undefined };
	}
	const boards = new Map<string, string>();
	const boardShared = new Map<string, IBaseHalfWorldSharedFiles>();
	const used = await gatherBaseHalfWorldFiles(world, reads.resource.path, async path => {
		const text = await reads.text(path);
		return text === undefined ? undefined : readBaseHalfWorld(text, { shared: await reads.shared(text, path) });
	}, async path => {
		const text = await reads.text(path);
		if (text === undefined) {
			return undefined;
		}
		boards.set(path, text);
		const shared = await reads.shared(text, path);
		if (shared) {
			boardShared.set(path, shared);
		}
		return { problem: BASEHALF_WORLD_BOARD_NOT_READ_YET };
	});
	return { used, files: [...reads.files], boards: boards.size > 0 ? boards : undefined, boardShared: boardShared.size > 0 ? boardShared : undefined };
}

/** A world file as the window read it, with every file it is read with. */
export interface IBaseHalfWorldFileRead extends IBaseHalfWorldUsedRead {
	/** The world, or the errors of its file. */
	readonly reading: BaseHalfWorldReading;
	/** The files the world file itself shares sizes with, as they were read; nothing for a file that names none. */
	readonly shared: IBaseHalfWorldSharedFiles | undefined;
}

/**
 * Reads a world file for the window from its text: the files it shares
 * sizes with first, then the file with them, then the files the world uses.
 * A file with an error still lists the shared files that were read, since
 * the error may be one of theirs, and goes when that file is put right.
 */
export async function readBaseHalfWorldFile(fileService: Pick<IFileService, 'readFile'>, resource: URI, text: string): Promise<IBaseHalfWorldFileRead> {
	const reads = new BaseHalfWorldFileReads(fileService, resource);
	const own = baseHalfWorldFileText(text);
	const shared = await reads.shared(own, resource.path);
	const reading = readBaseHalfWorld(own, { shared });
	if (!reading.world) {
		return { reading, shared, used: undefined, files: [...reads.files], boards: undefined, boardShared: undefined };
	}
	return { reading, shared, ...await readBaseHalfWorldUsedFiles(reads, reading.world) };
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
