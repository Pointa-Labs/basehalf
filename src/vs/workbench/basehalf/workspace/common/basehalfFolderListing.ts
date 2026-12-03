/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { joinPath } from '../../../../base/common/resources.js';
import { URI } from '../../../../base/common/uri.js';
import { FileOperationResult, FileType, IFileService, IFileStatWithPartialMetadata, toFileOperationResult } from '../../../../platform/files/common/files.js';

/** A file or a folder as the listing of its folder shows it; a link is also what it leads to. */
export interface IBaseHalfListedItem {
	readonly name: string;
	readonly resource: URI;
	readonly isFile: boolean;
	readonly isDirectory: boolean;
	readonly isSymbolicLink: boolean;
}

/**
 * What is in a folder, and nothing where no folder is. Rejects where the
 * folder cannot be listed: `IFileService.resolve` shows such a folder as an
 * empty one, so it is not for code that deletes what it does not find.
 */
export async function baseHalfListFolder(fileService: IFileService, folder: URI): Promise<readonly IBaseHalfListedItem[] | undefined> {
	const provider = fileService.getProvider(folder.scheme);
	if (!provider) {
		throw new Error(`No file system for ${folder.toString()}`);
	}
	try {
		return (await provider.readdir(folder)).map(([name, type]) => ({
			name,
			resource: joinPath(folder, name),
			isFile: (type & FileType.File) !== 0,
			isDirectory: (type & FileType.Directory) !== 0,
			isSymbolicLink: (type & FileType.SymbolicLink) !== 0
		}));
	} catch (error) {
		if (resultOf(error) === FileOperationResult.FILE_NOT_FOUND) {
			return undefined;
		}
		throw error;
	}
}

/**
 * What is at a path, and nothing where nothing is. Rejects where that cannot
 * be told: `IFileService.exists` says then that nothing is there, so it is
 * not for code that deletes or forgets what it takes to be gone.
 */
export async function baseHalfStatIfThere(fileService: IFileService, resource: URI): Promise<IFileStatWithPartialMetadata | undefined> {
	try {
		return await fileService.stat(resource);
	} catch (error) {
		const result = resultOf(error);
		// Below a file there is nothing.
		if (result === FileOperationResult.FILE_NOT_FOUND || result === FileOperationResult.FILE_NOT_DIRECTORY) {
			return undefined;
		}
		throw error;
	}
}

function resultOf(error: unknown): FileOperationResult | undefined {
	return error instanceof Error ? toFileOperationResult(error) : undefined;
}
