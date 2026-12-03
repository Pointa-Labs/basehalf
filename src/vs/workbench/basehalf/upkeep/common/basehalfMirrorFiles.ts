/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { VSBuffer } from '../../../../base/common/buffer.js';
import { basename, dirname } from '../../../../base/common/resources.js';
import { URI } from '../../../../base/common/uri.js';
import { FileOperationError, FileOperationResult, IFileService, toFileOperationResult } from '../../../../platform/files/common/files.js';
import { BASEHALF_GENERATION_INFO_FILE, BASEHALF_GENERATION_MADE_FILE, parseBaseHalfGenerationInfo, parseBaseHalfGenerationMade } from '../../generation/common/basehalfGenerationInfo.js';
import { BASEHALF_EDIT_RECORD_FILE, baseHalfIsEditOriginalName } from '../../mediaEdit/common/basehalfEditRecord.js';
import { BASEHALF_UPSTREAM_SIDECAR_FILE_NAME } from '../../references/common/basehalfReferenceStore.js';
import { BASEHALF_SYSTEM_FILE_NAMES } from '../../workspace/common/basehalfItemRules.js';
import { BASEHALF_MIRROR_TEMP_POSTFIX, baseHalfCommitMirrorFile } from '../../workspace/common/basehalfMirrorFileCommit.js';
import { baseHalfPreserveMirrorBytes } from '../../workspace/common/basehalfMirrorRecovery.js';
import { baseHalfAssertMirrorPathComponentsNotSymbolicLink, baseHalfWalkMirrorFiles, IBaseHalfMirrorFileEntry } from '../../workspace/common/basehalfMirrorTree.js';

/**
 * Reading, writing, and removing one per-node mirror file the way the mirror
 * cascade, relocation, and draft operations move card information: never
 * through a symbolic link, and against the bytes that were read, so that a
 * move that stopped in the middle can be run again without loss.
 */

/** Largest per-node mirror file a move reads (`badge.yaml` is capped at 128 KiB, `generation.yaml` and `made.yaml` at 256 KiB). */
export const BASEHALF_MIRROR_FILE_MAX_BYTES = 1024 * 1024;

/** Largest mirror file that is saved as a recovery copy before it gives way to one that moved to its path. */
export const BASEHALF_RECOVERY_COPY_MAX_BYTES = 16 * 1024 * 1024;

export const BASEHALF_BADGE_FILE_NAME = 'badge.yaml';
export const BASEHALF_APPEARANCE_FILE_NAME = 'appearance.yaml';

/** The card information that goes with a deleted item: its layout, its description, and its reading aids. */
const DELETED_WITH_ITEM: ReadonlySet<string> = new Set(['canvas.yaml', 'adhd.yaml', BASEHALF_BADGE_FILE_NAME]);
/** The card information that a move rewrites, or moves in an order of its own. */
const MOVED_BY_NAME: ReadonlySet<string> = new Set([...DELETED_WITH_ITEM, BASEHALF_UPSTREAM_SIDECAR_FILE_NAME, BASEHALF_GENERATION_INFO_FILE, BASEHALF_GENERATION_MADE_FILE]);

/** Whether a file in an item's mirror directory is card information: not a file of the system's, and not one that is still being written. */
export function baseHalfIsCardInformation(fileName: string): boolean {
	return !BASEHALF_SYSTEM_FILE_NAMES.has(fileName) && !fileName.startsWith('._') && !fileName.endsWith(BASEHALF_MIRROR_TEMP_POSTFIX);
}

/**
 * Whether a file in an item's mirror directory moves with the item as it is,
 * such as its color, its comments, or the original of an edited file: every
 * file that a move handles by name in no other way, so that a feature which
 * keeps a file there has nothing to add for it to follow (following moved
 * items, rule 4; mirror file resilience, "Structural operations").
 */
export function baseHalfMovesAsItIs(fileName: string): boolean {
	return baseHalfIsCardInformation(fileName) && !MOVED_BY_NAME.has(fileName);
}

/** Whether a file in an item's mirror directory is card information that a delete to the Trash can leave there. */
export function baseHalfMayStayOnTrash(fileName: string): boolean {
	return baseHalfIsCardInformation(fileName) && !DELETED_WITH_ITEM.has(fileName);
}

/**
 * Whether a file in an item's mirror directory, beside files with these names,
 * stays there when the item goes to the Trash, so that a restore brings the
 * card back whole (mirror file resilience, "Structural operations").
 * `generation.yaml` stays only beside a `made.yaml`: without one it would be
 * a draft. An edited file's original stays beside its edit record.
 */
export function baseHalfStaysOnTrash(fileName: string, names: ReadonlySet<string>): boolean {
	if (fileName === BASEHALF_GENERATION_INFO_FILE) {
		return names.has(BASEHALF_GENERATION_MADE_FILE);
	}
	if (baseHalfIsEditOriginalName(fileName)) {
		return names.has(BASEHALF_EDIT_RECORD_FILE);
	}
	return baseHalfMayStayOnTrash(fileName);
}

/** Whether the file is an edit record or the original beside it, which a move keeps together. */
export function baseHalfIsEditFile(fileName: string): boolean {
	return fileName === BASEHALF_EDIT_RECORD_FILE || baseHalfIsEditOriginalName(fileName);
}

/** The files at and below an item that move as they are, an original before its edit record. */
export async function baseHalfFilesMovedAsTheyAre(fileService: IFileService, workspaceFolder: URI, below: string): Promise<IBaseHalfMirrorFileEntry[]> {
	const files = await baseHalfWalkMirrorFiles(fileService, workspaceFolder, baseHalfMovesAsItIs, below);
	return [...files.filter(file => baseHalfIsEditOriginalName(file.name)), ...files.filter(file => !baseHalfIsEditOriginalName(file.name))];
}

/** Moves a mirror file of any size, on disk, to a place that holds nothing. A file that is not there any more is nothing to move. */
export async function baseHalfMoveMirrorFile(fileService: IFileService, workspaceFolder: URI, source: URI, target: URI): Promise<void> {
	await baseHalfAssertMirrorPathComponentsNotSymbolicLink(fileService, workspaceFolder, source);
	if (!await fileService.exists(source)) {
		return;
	}
	await baseHalfAssertMirrorPathComponentsNotSymbolicLink(fileService, workspaceFolder, target);
	await fileService.createFolder(dirname(target));
	await baseHalfAssertMirrorPathComponentsNotSymbolicLink(fileService, workspaceFolder, target);
	await fileService.move(source, target, false);
	await baseHalfAssertMirrorPathComponentsNotSymbolicLink(fileService, workspaceFolder, target);
}

/** Whether two mirror files hold the same bytes; one too large for a move to read is like no other. */
export async function baseHalfIsSameMirrorFile(fileService: IFileService, workspaceFolder: URI, one: URI, other: URI): Promise<boolean> {
	try {
		const [bytes, otherBytes] = await Promise.all([baseHalfReadMirrorFile(fileService, workspaceFolder, one), baseHalfReadMirrorFile(fileService, workspaceFolder, other)]);
		return !!bytes && !!otherBytes?.equals(bytes);
	} catch (error) {
		if (toFileOperationResult(error) === FileOperationResult.FILE_TOO_LARGE) {
			return false;
		}
		throw error;
	}
}

/**
 * Removes a mirror file that gives way to one that moved to its path, after
 * saving it as a recovery copy. Resolves with the copy, or `undefined` when
 * there is nothing to remove or the file is too large to copy: it then stays.
 */
export async function baseHalfRecoverAndDeleteMirrorFile(fileService: IFileService, workspaceFolder: URI, resource: URI): Promise<URI | undefined> {
	const read = async () => {
		await baseHalfAssertMirrorPathComponentsNotSymbolicLink(fileService, workspaceFolder, resource);
		try {
			return (await fileService.readFile(resource, { atomic: true, limits: { size: BASEHALF_RECOVERY_COPY_MAX_BYTES } })).value;
		} catch (error) {
			if (isFileNotFound(error) || toFileOperationResult(error) === FileOperationResult.FILE_TOO_LARGE) {
				return undefined;
			}
			throw error;
		}
	};
	const contents = await read();
	if (!contents) {
		return undefined;
	}
	const copy = await baseHalfPreserveMirrorBytes(fileService, workspaceFolder, resource, contents);
	if (!(await read())?.equals(contents)) {
		throw new FileOperationError(`${resource.toString()} changed before it could be removed`, FileOperationResult.FILE_MODIFIED_SINCE);
	}
	await fileService.del(resource, { recursive: false, useTrash: false, atomic: false });
	return copy;
}

/** Reads a mirror file, or `null` when it does not exist. */
export async function baseHalfReadMirrorFile(fileService: IFileService, workspaceFolder: URI, resource: URI): Promise<VSBuffer | null> {
	await baseHalfAssertMirrorPathComponentsNotSymbolicLink(fileService, workspaceFolder, resource);
	try {
		return (await fileService.readFile(resource, { atomic: true, limits: { size: BASEHALF_MIRROR_FILE_MAX_BYTES } })).value;
	} catch (error) {
		if (isFileNotFound(error)) {
			return null;
		}
		throw error;
	}
}

/**
 * Writes a mirror file against the bytes it has now (`null` when it has
 * none), creating its directory first. A file that changed in between is not
 * written over: the write fails.
 */
export async function baseHalfWriteMirrorFile(fileService: IFileService, workspaceFolder: URI, resource: URI, contents: VSBuffer, current: VSBuffer | null): Promise<void> {
	await baseHalfAssertMirrorPathComponentsNotSymbolicLink(fileService, workspaceFolder, resource);
	await fileService.createFolder(dirname(resource));
	await baseHalfAssertMirrorPathComponentsNotSymbolicLink(fileService, workspaceFolder, resource);
	await baseHalfCommitMirrorFile(fileService, resource, contents, current);
	await baseHalfAssertMirrorPathComponentsNotSymbolicLink(fileService, workspaceFolder, resource);
}

/** Deletes one mirror file, never a directory; with `expected`, only while it still has those bytes. */
export async function baseHalfDeleteMirrorFile(fileService: IFileService, workspaceFolder: URI, resource: URI, expected?: VSBuffer): Promise<void> {
	if (expected) {
		const current = await baseHalfReadMirrorFile(fileService, workspaceFolder, resource);
		if (current === null) {
			return;
		}
		if (!current.equals(expected)) {
			throw new FileOperationError(`${resource.toString()} changed before it could be moved`, FileOperationResult.FILE_MODIFIED_SINCE);
		}
	}
	await baseHalfAssertMirrorPathComponentsNotSymbolicLink(fileService, workspaceFolder, resource);
	try {
		await fileService.del(resource, { recursive: false, useTrash: false, atomic: false });
	} catch (error) {
		if (!isFileNotFound(error)) {
			throw error;
		}
	}
}

/**
 * Whether a mirror file is generation information that BaseHalf cannot read:
 * a `generation.yaml` that is not YAML at all, or a `made.yaml` that is not a
 * whole record (mirror file resilience, "Structural operations").
 */
export function baseHalfIsUnreadableGenerationFile(fileName: string, contents: VSBuffer): boolean {
	if (fileName === BASEHALF_GENERATION_INFO_FILE) {
		return !parseBaseHalfGenerationInfo(contents.toString()).readable;
	}
	if (fileName === BASEHALF_GENERATION_MADE_FILE) {
		return parseBaseHalfGenerationMade(contents.toString()) === undefined;
	}
	return false;
}

/**
 * Keeps a recovery copy of a `generation.yaml` or `made.yaml` that BaseHalf
 * cannot read, before it is removed or replaced, so that content BaseHalf
 * cannot read is never destroyed. Resolves with the copy, or `undefined` when
 * the file is not one of these or can be read. A copy that cannot be saved
 * rejects, and the caller then leaves the file as it is.
 */
export async function baseHalfPreserveUnreadableGenerationFile(fileService: IFileService, workspaceFolder: URI, resource: URI, contents: VSBuffer): Promise<URI | undefined> {
	return baseHalfIsUnreadableGenerationFile(basename(resource), contents) ? baseHalfPreserveMirrorBytes(fileService, workspaceFolder, resource, contents) : undefined;
}

function isFileNotFound(error: unknown): boolean {
	return error instanceof Error && toFileOperationResult(error) === FileOperationResult.FILE_NOT_FOUND;
}
