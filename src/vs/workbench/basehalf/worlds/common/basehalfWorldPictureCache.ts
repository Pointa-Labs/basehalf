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

/** Changes when pictures are made differently, by this code or by the engine, so that every picture is made again. */
const PICTURE_FORMAT = 1;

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

/** What is kept of the picture of one version of a world file, beside the picture itself. */
export interface IBaseHalfWorldPictureEntry {
	/** The version of the file the picture was made from, and how. */
	readonly version: string;
	/** The width and the height of the picture kept beside the entry; none without a picture. */
	readonly picture?: { readonly width: number; readonly height: number };
	/** Whether every step built and every body is one closed solid, so that a card shows its mark without building again. */
	readonly ok: boolean;
	/** How many steps failed. The steps after a failed one are not tried, and are not counted. */
	readonly failedSteps: number;
	/** How many bodies are not one closed solid. */
	readonly openBodies: number;
	readonly problem?: IBaseHalfWorldPictureProblem;
}

/** The problems that the content of the file decides, which are kept with the entry. An engine that failed may work the next time. */
const KEPT_PROBLEMS = new Set<BaseHalfWorldPictureProblemKind>(['file', 'nothingBuilt', 'noObjects']);

/** Whether an entry holds for every reading of its version of the file, and so is written to the cache. */
export function isBaseHalfWorldPictureEntryKept(entry: IBaseHalfWorldPictureEntry): boolean {
	return !entry.problem || KEPT_PROBLEMS.has(entry.problem.kind);
}

/** The name of the entry of a file in the cache, the same for every version of it. */
export function baseHalfWorldPictureKey(resource: URI): string {
	const sha = new StringSHA1();
	sha.update(resource.toString());
	return sha.digest();
}

/** The version an entry records: the file's, and the way pictures are made. */
export function baseHalfWorldPictureVersion(fileVersion: string): string {
	return `${PICTURE_FORMAT}:${fileVersion}`;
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
		|| !isCount(entry.failedSteps) || !isCount(entry.openBodies)) {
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
		...(picture ? { picture: { width: picture.width as number, height: picture.height as number } } : {}),
		ok: entry.ok,
		failedSteps: entry.failedSteps,
		openBodies: entry.openBodies,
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
