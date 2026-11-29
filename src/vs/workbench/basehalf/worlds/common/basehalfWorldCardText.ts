/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../nls.js';
import { IBaseHalfWorldPictureProblem } from './basehalfWorldPictureCache.js';

/**
 * What the card of a world says in words (docs/specs/worlds.md, "The card"):
 * on its grey face, and in the hover of the mark at its corner.
 */

/** The line under the glyph on the grey face of a world's card, until its first picture is there. */
export function baseHalfWorldFaceLabel(): string {
	return localize('basehalf.worlds.card.label', "World");
}

/** The words of the grey face of a world without a picture, and under them the place they are about. */
export interface IBaseHalfWorldProblemText {
	readonly words: string;
	readonly place?: string;
}

/**
 * What the grey face of a world's card says in place of a picture. An error
 * of the file and a step that failed are said as the reader and the engine
 * say them, with their place and line.
 */
export function baseHalfWorldProblemText(problem: IBaseHalfWorldPictureProblem): IBaseHalfWorldProblemText {
	switch (problem.kind) {
		case 'file':
		case 'nothingBuilt': {
			const place = placeText(problem.path, problem.line);
			return { words: problem.message, ...(place ? { place } : {}) };
		}
		case 'noObjects': {
			// A file of sizes alone, which other files share, says how many it holds.
			const sizes = Number(problem.message);
			return { words: sizes === 1 ? localize('basehalf.worlds.card.oneSize', "1 size") : sizes > 1 ? localize('basehalf.worlds.card.sizes', "{0} sizes", sizes) : localize('basehalf.worlds.card.noObjects', "No objects") };
		}
		case 'engine':
			return { words: localize('basehalf.worlds.card.engineFailed', "The engine could not build this world"), place: problem.message };
		case 'unreadable':
			return { words: localize('basehalf.worlds.card.unreadable', "The file could not be read"), place: problem.message };
	}
}

function placeText(path: string | undefined, line: number | undefined): string | undefined {
	if (path && line !== undefined) {
		return localize('basehalf.worlds.card.placeAndLine', "{0}, line {1}", path, line);
	}
	if (line !== undefined) {
		return localize('basehalf.worlds.card.line', "Line {0}", line);
	}
	return path || undefined;
}

/** What a card counts of a world that is not right. */
export interface IBaseHalfWorldMarkCounts {
	readonly ok: boolean;
	readonly failedSteps: number;
	readonly openBodies: number;
	/** The bodies that are closed and in several pieces that do not touch. */
	readonly piecedBodies: number;
	/** The objects that could not be taken from their file. */
	readonly failedObjects: number;
	/** The pairs of objects that share space. */
	readonly interferences: number;
}

/**
 * What the hover of the mark at the corner of a world's card says: how many
 * steps failed, how many objects could not be built, how many bodies are not
 * closed solids, how many are in several pieces, and how many pairs of
 * objects share space. Nothing for a world in which all is right.
 */
export function baseHalfWorldMarkText(world: IBaseHalfWorldMarkCounts): string | undefined {
	if (world.ok) {
		return undefined;
	}
	const parts: string[] = [];
	if (world.failedSteps > 0) {
		parts.push(world.failedSteps === 1
			? localize('basehalf.worlds.card.oneStepFailed', "1 step failed")
			: localize('basehalf.worlds.card.stepsFailed', "{0} steps failed", world.failedSteps));
	}
	if (world.failedObjects > 0) {
		parts.push(world.failedObjects === 1
			? localize('basehalf.worlds.card.oneObjectFailed', "1 object could not be built")
			: localize('basehalf.worlds.card.objectsFailed', "{0} objects could not be built", world.failedObjects));
	}
	if (world.openBodies > 0) {
		parts.push(world.openBodies === 1
			? localize('basehalf.worlds.card.oneOpenBody', "1 body is not a closed solid")
			: localize('basehalf.worlds.card.openBodies', "{0} bodies are not closed solids", world.openBodies));
	}
	if (world.piecedBodies > 0) {
		parts.push(world.piecedBodies === 1
			? localize('basehalf.worlds.card.onePiecedBody', "1 body is in several pieces")
			: localize('basehalf.worlds.card.piecedBodies', "{0} bodies are in several pieces", world.piecedBodies));
	}
	if (world.interferences > 0) {
		parts.push(world.interferences === 1
			? localize('basehalf.worlds.card.onePairSharesSpace', "1 pair of objects shares space")
			: localize('basehalf.worlds.card.pairsShareSpace', "{0} pairs of objects share space", world.interferences));
	}
	return parts.length > 0 ? parts.join(localize('basehalf.worlds.card.markSeparator', "; ")) : localize('basehalf.worlds.card.notAllBuilt', "Not every step built");
}
