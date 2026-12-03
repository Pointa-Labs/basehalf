/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { relativePath as getRelativePath } from '../../../../base/common/resources.js';
import { URI } from '../../../../base/common/uri.js';
import { FileOperationResult, IFileService, toFileOperationResult } from '../../../../platform/files/common/files.js';

/**
 * Utilities for treating `<workspace>/.bh/mirror/` as a tree of per-node
 * directories. Every workspace file/folder `rel` owns the directory
 * `.bh/mirror/<rel>/`, holding its YAML files (badge / canvas / adhd /
 * appearance). The workspace root maps to `.bh/mirror/` itself
 * (`rel === ''`).
 *
 * The mirror is sparse: only annotated nodes have a directory, so operations
 * that need "every node with a <kind>.yaml" walk the tree instead of walking
 * the workspace.
 */

export function baseHalfMirrorRoot(workspaceFolder: URI): URI {
	return URI.joinPath(workspaceFolder, '.bh', 'mirror');
}

export class BaseHalfMirrorSymbolicLinkError extends Error {
	override readonly name = 'BaseHalfMirrorSymbolicLinkError';

	constructor(
		readonly resource: URI,
		readonly symbolicLink: URI
	) {
		super(`Refusing to access BaseHalf mirror path through symbolic link ${symbolicLink.toString()} (target ${resource.toString()})`);
	}
}

/**
 * Fail closed when any EXISTING component below `<workspace>/.bh/` on the way
 * to a mirror resource is a symbolic link. This guard is shared by raw mirror
 * snapshot/commit paths; checking only the YAML leaf would still allow a
 * planted `.bh/mirror/<node>` directory link to redirect reads and writes.
 *
 * A missing component ends the walk because none of its descendants can exist
 * yet. Callers check again after directory creation and after commit. These
 * application-layer checks reject stable/planted links, but cannot close an
 * arbitrary external process' final check-to-provider-commit race; that needs
 * a future provider primitive based on component-relative no-follow IO.
 */
export async function baseHalfAssertMirrorPathComponentsNotSymbolicLink(
	fileService: IFileService,
	workspaceFolder: URI,
	resource: URI
): Promise<void> {
	const mirrorRoot = baseHalfMirrorRoot(workspaceFolder);
	const relative = getRelativePath(mirrorRoot, resource);
	if (relative === undefined || relative === '..' || relative.startsWith('../')) {
		throw new Error(`Resource is outside the BaseHalf mirror tree: ${resource.toString()}`);
	}

	await baseHalfAssertBhPathComponentsNotSymbolicLink(fileService, workspaceFolder, resource);
}

/**
 * The same fail-closed guard for any resource under `<workspace>/.bh/`
 * (for example legacy files directly under `.bh/` that cleanup removes):
 * every existing component from `.bh` down to `resource`, the resource
 * included, must not be a symbolic link.
 */
export async function baseHalfAssertBhPathComponentsNotSymbolicLink(
	fileService: IFileService,
	workspaceFolder: URI,
	resource: URI
): Promise<void> {
	const bhRoot = URI.joinPath(workspaceFolder, '.bh');
	const relative = getRelativePath(bhRoot, resource);
	if (relative === undefined || relative === '..' || relative.startsWith('../')) {
		throw new Error(`Resource is outside the BaseHalf .bh tree: ${resource.toString()}`);
	}

	const candidates = [bhRoot];
	let current = bhRoot;
	for (const segment of baseHalfMirrorPathSegments(relative)) {
		current = URI.joinPath(current, segment);
		candidates.push(current);
	}

	for (const candidate of candidates) {
		try {
			// `stat` observes the directory entry without enumerating a symbolic
			// link's target. `resolve` is intentionally not used here: checking a
			// hostile mirror-root link must not first traverse and list outside data.
			const stat = await fileService.stat(candidate);
			if (stat.isSymbolicLink) {
				throw new BaseHalfMirrorSymbolicLinkError(resource, candidate);
			}
		} catch (error) {
			// `IFileService.stat` deliberately exposes provider errors directly,
			// whereas read/resolve operations commonly wrap them in
			// `FileOperationError`. Treat both representations of a missing suffix
			// alike, also one below a file; every other provider failure still
			// fails closed.
			if (isFileNotFound(error) || (error instanceof Error && toFileOperationResult(error) === FileOperationResult.FILE_NOT_DIRECTORY)) {
				return;
			}
			throw error;
		}
	}
}

/** `.bh/mirror/<rel>/<fileName>`; rejects `.`/`..` segments so a hostile rel
 *  cannot escape the mirror tree through URI joins. */
export function baseHalfMirrorResource(workspaceFolder: URI, relativePath: string, fileName: string): URI {
	return URI.joinPath(baseHalfMirrorRoot(workspaceFolder), ...baseHalfMirrorPathSegments(relativePath), fileName);
}

export function baseHalfMirrorPathSegments(relativePath: string): string[] {
	if (!relativePath) {
		return [];
	}

	const segments = relativePath.split('/').filter(Boolean);
	if (segments.some(segment => segment === '.' || segment === '..')) {
		throw new Error(`Invalid BaseHalf mirror relative path: ${relativePath}`);
	}

	return segments;
}

/** True when `relativePath` is `root` itself or a descendant of it (prefix on a
 *  path boundary: `docs` matches `docs` and `docs/a`, not `docs-2`). */
export function baseHalfIsMirrorSubtree(relativePath: string, root: string): boolean {
	return relativePath === root || relativePath.startsWith(`${root}/`);
}

/** Re-root a subtree rel from under `from` to under `to` (`from` → `to`,
 *  `from/x` → `to/x`). Caller guarantees `baseHalfIsMirrorSubtree(rel, from)`. */
export function baseHalfRemapSubtreeRel(relativePath: string, from: string, to: string): string {
	return relativePath === from ? to : `${to}${relativePath.slice(from.length)}`;
}

export interface IBaseHalfMirrorTreeEntry {
	/** Workspace-relative path of the NODE (`''` for the workspace root). */
	readonly relativePath: string;
	/** The `<fileName>` resource inside the node's mirror directory. */
	readonly resource: URI;
}

export interface IBaseHalfMirrorFileEntry extends IBaseHalfMirrorTreeEntry {
	/** The name of the file in the node's mirror directory. */
	readonly name: string;
}

/**
 * Walk `.bh/mirror/` and return every node directory that contains `fileName`,
 * sorted by relative path. Symbolic links are never descended into (the mirror
 * is app-written; a symlinked directory inside it is hostile or an accident and
 * must not let the walk escape or loop). A missing mirror tree is an empty
 * result, never an error.
 *
 * With `below`, only that node's directory and what is under it is walked:
 * what one item's move needs, whatever the size of the rest of the tree.
 */
export async function baseHalfWalkMirror(fileService: IFileService, workspaceFolder: URI, fileName: string, below = ''): Promise<IBaseHalfMirrorTreeEntry[]> {
	const files = await baseHalfWalkMirrorFiles(fileService, workspaceFolder, name => name === fileName, below);
	return files.map(({ relativePath, resource }) => ({ relativePath, resource }));
}

/** The files with the names that `accept` takes, as {@link baseHalfWalkMirror} walks: by path, and by name in one directory. */
export async function baseHalfWalkMirrorFiles(fileService: IFileService, workspaceFolder: URI, accept: (name: string) => boolean, below = ''): Promise<IBaseHalfMirrorFileEntry[]> {
	const out: IBaseHalfMirrorFileEntry[] = [];
	const stack: Array<{ readonly resource: URI; readonly relativePath: string }> = [
		{ resource: below ? URI.joinPath(baseHalfMirrorRoot(workspaceFolder), ...below.split('/')) : baseHalfMirrorRoot(workspaceFolder), relativePath: below }
	];

	while (stack.length > 0) {
		const current = stack.pop()!;
		let children;
		try {
			await baseHalfAssertMirrorPathComponentsNotSymbolicLink(fileService, workspaceFolder, current.resource);
			const resolved = await fileService.resolve(current.resource);
			await baseHalfAssertMirrorPathComponentsNotSymbolicLink(fileService, workspaceFolder, current.resource);
			children = resolved.children ?? [];
		} catch (error) {
			if (isFileNotFound(error)) {
				continue;
			}

			throw error;
		}

		for (const child of children) {
			if (child.isSymbolicLink) {
				continue;
			}

			if (child.isDirectory) {
				stack.push({
					resource: child.resource,
					relativePath: current.relativePath ? `${current.relativePath}/${child.name}` : child.name
				});
			} else if (child.isFile && accept(child.name)) {
				out.push({ relativePath: current.relativePath, resource: child.resource, name: child.name });
			}
		}
	}

	return out.sort((a, b) => a.relativePath.localeCompare(b.relativePath) || a.name.localeCompare(b.name));
}

/**
 * Removes the directories below `.bh/mirror/<relativePath>/` that hold no
 * entry, bottom-up, then that directory's ancestors up to, but not including,
 * `.bh/mirror/`, stopping at the first that still holds an entry. Only empty
 * directories are removed, one at a time, and symbolic links are never
 * followed or removed. Returns the removed directories, deepest first.
 */
export async function baseHalfPruneEmptyMirrorDirectories(fileService: IFileService, workspaceFolder: URI, relativePath: string): Promise<URI[]> {
	const segments = baseHalfMirrorPathSegments(relativePath);
	if (segments.length === 0) {
		return [];
	}
	const mirrorRoot = baseHalfMirrorRoot(workspaceFolder);
	const removed: URI[] = [];
	// Whether `directory` is gone afterwards (removed now, or already missing).
	const removeIfEmpty = async (directory: URI): Promise<boolean> => {
		try {
			await baseHalfAssertMirrorPathComponentsNotSymbolicLink(fileService, workspaceFolder, directory);
			const stat = await fileService.resolve(directory);
			if (!stat.isDirectory || stat.isSymbolicLink || (stat.children?.length ?? 0) > 0) {
				return false;
			}
			await fileService.del(directory, { recursive: false, useTrash: false });
			removed.push(directory);
			return true;
		} catch (error) {
			if (isFileNotFound(error)) {
				return true;
			}
			throw error;
		}
	};
	const pruneSubtree = async (directory: URI): Promise<boolean> => {
		let children;
		try {
			await baseHalfAssertMirrorPathComponentsNotSymbolicLink(fileService, workspaceFolder, directory);
			const stat = await fileService.resolve(directory);
			if (!stat.isDirectory || stat.isSymbolicLink) {
				return false;
			}
			children = stat.children ?? [];
		} catch (error) {
			if (isFileNotFound(error)) {
				return true;
			}
			throw error;
		}
		let kept = 0;
		for (const child of children) {
			if (!child.isDirectory || child.isSymbolicLink || !await pruneSubtree(child.resource)) {
				kept++;
			}
		}
		return kept === 0 && removeIfEmpty(directory);
	};
	if (await pruneSubtree(URI.joinPath(mirrorRoot, ...segments))) {
		for (let depth = segments.length - 1; depth > 0; depth--) {
			if (!await removeIfEmpty(URI.joinPath(mirrorRoot, ...segments.slice(0, depth)))) {
				break;
			}
		}
	}
	return removed;
}

function isFileNotFound(error: unknown): boolean {
	return error instanceof Error && toFileOperationResult(error) === FileOperationResult.FILE_NOT_FOUND;
}
