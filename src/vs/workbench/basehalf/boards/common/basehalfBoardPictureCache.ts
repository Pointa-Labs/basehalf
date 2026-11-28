/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { StringSHA1 } from '../../../../base/common/hash.js';
import { URI } from '../../../../base/common/uri.js';

/**
 * Where the pictures of boards are kept, below the application's cache
 * folder (docs/specs/boards.md, "The card"): never in a workspace, as the
 * pictures of worlds are.
 */
export const BASEHALF_BOARD_PICTURE_CACHE_FOLDER = 'CachedBoardPictures';

/**
 * Changes when the window makes or keeps the pictures differently, so that
 * every picture is made again. What the engine itself draws differently is
 * told by the version of the engine, which is in the version of an entry too.
 * 2: a board is read with the files it shares sizes with, which an entry
 * records, also for an error of the file.
 */
const PICTURE_FORMAT = 2;

/**
 * Why the card of a board shows words in place of a picture: an error of the
 * file, an engine that failed, or a file that could not be read.
 */
export type BaseHalfBoardPictureProblemKind = 'file' | 'engine' | 'unreadable';

export interface IBaseHalfBoardPictureProblem {
	readonly kind: BaseHalfBoardPictureProblemKind;
	/** What is wrong, as the reader of the file or the engine says it. */
	readonly message: string;
	/** Where in the file, such as `parts[3].footprint`: for an error of the file. */
	readonly path?: string;
	/** The line of the file, counted from 1. */
	readonly line?: number;
}

/** A file that a board shares sizes with, as it was when the board's picture was made (docs/specs/worlds.md, "Sizes that files share"). */
export interface IBaseHalfBoardPictureSharedFile {
	/** The path of the file's address, which differs from the board file's own address in nothing else. */
	readonly path: string;
	/** The version of the content that was read; none for a file that was not there or could not be read. */
	readonly version?: string;
}

/** What is kept of the picture of one version of a board file, beside the picture itself. */
export interface IBaseHalfBoardPictureEntry {
	/** The version of the file the picture was made from, of the engine that made it, and of how it is kept. */
	readonly version: string;
	/**
	 * The files the board shares sizes with, through however many files, each
	 * at the version the picture was made from; left out for a board that
	 * shares none. The entry holds only while every one of them still has its
	 * version.
	 */
	readonly shared?: readonly IBaseHalfBoardPictureSharedFile[];
	/**
	 * The width and the height of the picture kept beside the entry, and of
	 * what it frames, the board with its parts, in millimetres, by which the
	 * board view lays the picture where it will draw the board; none without a
	 * picture.
	 */
	readonly picture?: { readonly width: number; readonly height: number; readonly frame: readonly [number, number] };
	/** Whether every net is connected and the check found nothing, so that a card shows its mark without building again. */
	readonly ok: boolean;
	/** How many nets are not connected. */
	readonly unconnected: number;
	/** How many findings the check has beside those that say a net is not connected. */
	readonly findings: number;
	readonly problem?: IBaseHalfBoardPictureProblem;
}

/** Whether an entry holds for every reading of its version of the file, and so is written to the cache: an engine that failed may work the next time. */
export function isBaseHalfBoardPictureEntryKept(entry: IBaseHalfBoardPictureEntry): boolean {
	return !entry.problem || entry.problem.kind === 'file';
}

/** The name of the entry of a file in the cache, the same for every version of it. */
export function baseHalfBoardPictureKey(resource: URI): string {
	const sha = new StringSHA1();
	sha.update(resource.toString());
	return sha.digest();
}

/**
 * The version an entry records: the version of the file's content, the
 * version of the engine, and the way pictures are kept. The same file gives
 * the same copper only with the same engine.
 */
export function baseHalfBoardPictureVersion(fileVersion: string, engineVersion: string): string {
	return `${PICTURE_FORMAT}:${engineVersion}:${fileVersion}`;
}

/**
 * Whether an entry is the picture of a board as it is now: it was made from
 * this version of the board file and of the engine, and every file the
 * board shares sizes with still has the version it had then. `versionOf`
 * gives the version a shared file has now, by its path, or nothing for a
 * file that is not there.
 */
export function baseHalfBoardPictureEntryHolds(entry: IBaseHalfBoardPictureEntry, version: string, versionOf: (path: string) => string | undefined): boolean {
	return entry.version === version && (entry.shared ?? []).every(file => versionOf(file.path) === file.version);
}

/**
 * What tells the picture of one entry from the picture of another of the
 * same board file: the version of the entry, and the versions of the files
 * the board shares sizes with. It goes into the picture's address, so that a
 * picture made again for a changed size is not taken from the window's
 * cache.
 */
export function baseHalfBoardPictureStamp(entry: IBaseHalfBoardPictureEntry): string {
	if (!entry.shared || entry.shared.length === 0) {
		return entry.version;
	}
	const sha = new StringSHA1();
	for (const file of entry.shared) {
		sha.update(`${file.path}\n${file.version ?? ''}\n`);
	}
	return `${entry.version}:${sha.digest().slice(0, 16)}`;
}

export function serializeBaseHalfBoardPictureEntry(entry: IBaseHalfBoardPictureEntry): string {
	return `${JSON.stringify(entry)}\n`;
}

/** An entry as it was written, or undefined for anything else: such an entry is made again. */
export function parseBaseHalfBoardPictureEntry(raw: string): IBaseHalfBoardPictureEntry | undefined {
	let value: unknown;
	try {
		value = JSON.parse(raw);
	} catch {
		return undefined;
	}
	const entry = value as Partial<Record<keyof IBaseHalfBoardPictureEntry, unknown>> | null;
	if (!entry || typeof entry !== 'object' || typeof entry.version !== 'string' || typeof entry.ok !== 'boolean' || !isCount(entry.unconnected) || !isCount(entry.findings)) {
		return undefined;
	}
	const shared = entry.shared as readonly Partial<Record<keyof IBaseHalfBoardPictureSharedFile, unknown>>[] | undefined;
	if (shared !== undefined && !(Array.isArray(shared) && shared.every(file => typeof file === 'object' && file !== null
		&& typeof file.path === 'string' && (file.version === undefined || typeof file.version === 'string')))) {
		return undefined;
	}
	const picture = entry.picture as Partial<Record<'width' | 'height' | 'frame', unknown>> | undefined;
	const frame = picture?.frame as readonly unknown[] | undefined;
	if (picture !== undefined && !(typeof picture === 'object' && picture !== null && isPositive(picture.width) && isPositive(picture.height)
		&& Array.isArray(frame) && frame.length === 2 && isPositive(frame[0]) && isPositive(frame[1]))) {
		return undefined;
	}
	const problem = entry.problem as Partial<Record<keyof IBaseHalfBoardPictureProblem, unknown>> | undefined;
	if (problem !== undefined && !(typeof problem === 'object' && problem !== null
		&& problem.kind === 'file'
		&& typeof problem.message === 'string'
		&& (problem.path === undefined || typeof problem.path === 'string')
		&& (problem.line === undefined || isPositive(problem.line)))) {
		return undefined;
	}
	// A picture and words in its place do not go together, and a board with neither was not made.
	if (!picture === !problem) {
		return undefined;
	}
	return {
		version: entry.version,
		...(shared && shared.length > 0 ? { shared: shared.map(file => ({ path: file.path as string, ...(typeof file.version === 'string' ? { version: file.version } : {}) })) } : {}),
		...(picture && frame ? { picture: { width: picture.width as number, height: picture.height as number, frame: [frame[0] as number, frame[1] as number] as const } } : {}),
		ok: entry.ok,
		unconnected: entry.unconnected,
		findings: entry.findings,
		...(problem ? {
			problem: {
				kind: 'file' as const,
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
