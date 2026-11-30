/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { StringSHA1 } from '../../../../base/common/hash.js';
import { URI } from '../../../../base/common/uri.js';

/**
 * Where the pictures of worlds are kept, below the application's data folder
 * (docs/specs/worlds.md, "The card"): never in a workspace, as the covers of
 * documents are.
 */
export const BASEHALF_WORLD_PICTURE_CACHE_FOLDER = 'CachedWorldPictures';

/**
 * Changes when pictures are made differently, by this code or by the engine,
 * or when an entry records something else, so that every picture is made
 * again. 2: an entry records the files a world uses, and counts the objects
 * that could not be built and the pairs that share space. 3: a world with a
 * board is built, with the board file among the files it uses, and an entry
 * counts the bodies that are in several pieces apart from those that are not
 * closed. 4: a file is read with the files it shares sizes with, which an
 * entry records with the files the world uses, also for an error of the
 * file; and an entry of a world that names a board records the version of
 * the libraries of boards. 5: a world file may hold sizes alone, without
 * objects, and says how many on its card. 6: two bodies share space where
 * the kernel's intersection of them comes out open (D172). 7: the kernel's
 * booleans keep a curve that leaves a hole of a face (D174). 8: a board in a
 * world has the leads of its parts under it (D176). 9: a hole may be made by
 * what goes in it, an object may be a fastener by its standard, and a screw
 * in a thread of its own shares no space with it (D178). 10: the kernel's
 * booleans keep the lines along which two cylinders with parallel axes cross
 * (D179). 11: a parameter may be written with a range, which made the file an
 * error before (D181). 12: a world may have `heats`, and a trail `color`,
 * which made the file an error before (D189). 13: a trail may have `on` and
 * `name`, and an object several trails, which made the file an error before
 * (D190).
 *
 * A BaseHalf that is installed tells its entries from another's by its
 * commit, which is part of the version. One run from its source has no
 * commit: there this number is raised when the reader or the engine comes
 * to say something else of a file.
 */
const PICTURE_FORMAT = 13;

/**
 * Why the card of a world shows words in place of a picture: an error of the
 * file, a world none of whose objects built a body, a world without objects,
 * an engine that failed, or a file that could not be read.
 */
export type BaseHalfWorldPictureProblemKind = 'file' | 'nothingBuilt' | 'noObjects' | 'engine' | 'unreadable';

export interface IBaseHalfWorldPictureProblem {
	readonly kind: BaseHalfWorldPictureProblemKind;
	/** What is wrong, as the reader of the file or the engine says it. */
	readonly message: string;
	/** Where in the file, such as `objects[0].steps[3].radius`: for an error of the file, and for the step that failed first. */
	readonly path?: string;
	/** The line of the file, counted from 1. */
	readonly line?: number;
}

/**
 * A file that a world was read with, as it was when the world's picture was
 * made: a world file or a board file the world uses (docs/specs/worlds.md,
 * "Objects from other files"), or a file that the world or one of those
 * shares sizes with ("Sizes that files share").
 */
export interface IBaseHalfWorldPictureUsedFile {
	/** The path of the file's address, which differs from the world file's own address in nothing else. */
	readonly path: string;
	/** The version of the content that was read; none for a file that was not there or could not be read. */
	readonly version?: string;
}

/** What is kept of the picture of one version of a world file, beside the picture itself. */
export interface IBaseHalfWorldPictureEntry {
	/** The version of the file the picture was made from, and how. */
	readonly version: string;
	/**
	 * The files the world uses and the files that are shared, through however
	 * many files, each at the version the picture was made from; left out for
	 * a world that is read with none. The entry holds only while every one of
	 * them still has its version.
	 */
	readonly used?: readonly IBaseHalfWorldPictureUsedFile[];
	/**
	 * For a world that names a board that was read: the version of the
	 * libraries of boards the picture was made with (docs/specs/worlds.md, "A
	 * board in a world"). The entry holds only with those libraries. Left out
	 * for a world without a board, which never asks for them.
	 */
	readonly boardLibraries?: string;
	/**
	 * What failed in the build that is not the files', such as the libraries
	 * of boards that could not be loaded. The picture is shown in the window
	 * that made it, and the entry is not kept.
	 */
	readonly failure?: string;
	/** The width and the height of the picture kept beside the entry; none without a picture. */
	readonly picture?: { readonly width: number; readonly height: number };
	/** Whether every step built and every body is one closed solid, so that a card shows its mark without building again. */
	readonly ok: boolean;
	/** How many steps failed. The steps after a failed one are not tried, and are not counted. */
	readonly failedSteps: number;
	/** How many bodies are not closed solids. */
	readonly openBodies: number;
	/** How many bodies are closed and in several pieces that do not touch. */
	readonly piecedBodies: number;
	/** How many objects could not be taken from their file. */
	readonly failedObjects: number;
	/** How many pairs of objects share space, so that a card counts them without building again. */
	readonly interferences: number;
	readonly problem?: IBaseHalfWorldPictureProblem;
}

/** The problems that the content of the file decides, which are kept with the entry. An engine that failed may work the next time. */
const KEPT_PROBLEMS = new Set<BaseHalfWorldPictureProblemKind>(['file', 'nothingBuilt', 'noObjects']);

/** Whether an entry holds for every reading of its version of the file, and so is written to the cache. */
export function isBaseHalfWorldPictureEntryKept(entry: IBaseHalfWorldPictureEntry): boolean {
	return entry.failure === undefined && (!entry.problem || KEPT_PROBLEMS.has(entry.problem.kind));
}

/** The name of the entry of a file in the cache, the same for every version of it. */
export function baseHalfWorldPictureKey(resource: URI): string {
	const sha = new StringSHA1();
	sha.update(resource.toString());
	return sha.digest();
}

/** The version an entry records: the file's, the way pictures are made, and the BaseHalf that made it, by its commit. */
export function baseHalfWorldPictureVersion(fileVersion: string, product = ''): string {
	return `${PICTURE_FORMAT}:${product ? `${product}:` : ''}${fileVersion}`;
}

/**
 * Whether an entry is the picture of a world as it is now: it was made from
 * this version of the world file, every file the world was read with still
 * has the version it had then, and, for a world with a board, the libraries
 * of boards are those it was made with. `versionOf` gives the version a file
 * has now, by its path, or nothing for a file that is not there;
 * `boardLibraries` the version of the libraries now, which is asked only of
 * an entry that records one.
 */
export function baseHalfWorldPictureEntryHolds(entry: IBaseHalfWorldPictureEntry, version: string, versionOf: (path: string) => string | undefined, boardLibraries?: string): boolean {
	return entry.version === version
		&& (entry.boardLibraries === undefined || entry.boardLibraries === boardLibraries)
		&& (entry.used ?? []).every(file => versionOf(file.path) === file.version);
}

/**
 * What tells the picture of one entry from the picture of another of the
 * same world file: the version of the file, the versions of the files the
 * world was read with, the libraries of boards, and whether something
 * failed that is not the files'. It goes into the picture's address, so
 * that a picture made again for a changed part is not taken from the
 * window's cache.
 */
export function baseHalfWorldPictureStamp(entry: IBaseHalfWorldPictureEntry): string {
	if ((!entry.used || entry.used.length === 0) && entry.boardLibraries === undefined && entry.failure === undefined) {
		return entry.version;
	}
	const sha = new StringSHA1();
	for (const file of entry.used ?? []) {
		sha.update(`${file.path}\n${file.version ?? ''}\n`);
	}
	if (entry.boardLibraries !== undefined) {
		sha.update(`libraries of boards\n${entry.boardLibraries}\n`);
	}
	if (entry.failure !== undefined) {
		sha.update(`failure\n${entry.failure}\n`);
	}
	return `${entry.version}:${sha.digest().slice(0, 16)}`;
}

export function serializeBaseHalfWorldPictureEntry(entry: IBaseHalfWorldPictureEntry): string {
	return `${JSON.stringify(entry)}\n`;
}

/** An entry as it was written, or undefined for anything else: such an entry is made again. */
export function parseBaseHalfWorldPictureEntry(raw: string): IBaseHalfWorldPictureEntry | undefined {
	let value: unknown;
	try {
		value = JSON.parse(raw);
	} catch {
		return undefined;
	}
	const entry = value as Partial<Record<keyof IBaseHalfWorldPictureEntry, unknown>> | null;
	if (!entry || typeof entry !== 'object' || typeof entry.version !== 'string' || typeof entry.ok !== 'boolean'
		|| !isCount(entry.failedSteps) || !isCount(entry.openBodies) || !isCount(entry.piecedBodies) || !isCount(entry.failedObjects) || !isCount(entry.interferences)) {
		return undefined;
	}
	const used = entry.used as readonly Partial<Record<keyof IBaseHalfWorldPictureUsedFile, unknown>>[] | undefined;
	if (used !== undefined && !(Array.isArray(used) && used.every(file => typeof file === 'object' && file !== null
		&& typeof file.path === 'string' && (file.version === undefined || typeof file.version === 'string')))) {
		return undefined;
	}
	if (entry.boardLibraries !== undefined && typeof entry.boardLibraries !== 'string') {
		return undefined;
	}
	// An entry with a failure that is not the files' is never written: one that is read was not written by this.
	if (entry.failure !== undefined) {
		return undefined;
	}
	const picture = entry.picture as Partial<Record<'width' | 'height', unknown>> | undefined;
	if (picture !== undefined && !(typeof picture === 'object' && picture !== null && isPositive(picture.width) && isPositive(picture.height))) {
		return undefined;
	}
	const problem = entry.problem as Partial<Record<keyof IBaseHalfWorldPictureProblem, unknown>> | undefined;
	if (problem !== undefined && !(typeof problem === 'object' && problem !== null
		&& KEPT_PROBLEMS.has(problem.kind as BaseHalfWorldPictureProblemKind)
		&& typeof problem.message === 'string'
		&& (problem.path === undefined || typeof problem.path === 'string')
		&& (problem.line === undefined || isPositive(problem.line)))) {
		return undefined;
	}
	// A picture and words in its place do not go together, and a world with neither was not made.
	if (!picture === !problem) {
		return undefined;
	}
	return {
		version: entry.version,
		...(used && used.length > 0 ? { used: used.map(file => ({ path: file.path as string, ...(typeof file.version === 'string' ? { version: file.version } : {}) })) } : {}),
		...(typeof entry.boardLibraries === 'string' ? { boardLibraries: entry.boardLibraries } : {}),
		...(picture ? { picture: { width: picture.width as number, height: picture.height as number } } : {}),
		ok: entry.ok,
		failedSteps: entry.failedSteps,
		openBodies: entry.openBodies,
		piecedBodies: entry.piecedBodies,
		failedObjects: entry.failedObjects,
		interferences: entry.interferences,
		...(problem ? {
			problem: {
				kind: problem.kind as BaseHalfWorldPictureProblemKind,
				message: problem.message as string,
				...(typeof problem.path === 'string' ? { path: problem.path } : {}),
				...(typeof problem.line === 'number' ? { line: problem.line } : {})
			}
		} : {})
	};
}

function isPositive(value: unknown): value is number {
	return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function isCount(value: unknown): value is number {
	return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}
