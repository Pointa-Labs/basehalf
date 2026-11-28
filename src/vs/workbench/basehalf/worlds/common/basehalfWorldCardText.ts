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
		case 'noObjects':
			return { words: localize('basehalf.worlds.card.noObjects', "No objects") };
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

/**
 * What the hover of the mark at the corner of a world's card says: how many
 * steps failed, and how many bodies are not one closed solid. Nothing for a
 * world in which every step built and every body is closed.
 */
export function baseHalfWorldMarkText(world: { readonly ok: boolean; readonly failedSteps: number; readonly openBodies: number }): string | undefined {
	if (world.ok) {
		return undefined;
	}
	const steps = world.failedSteps === 1
		? localize('basehalf.worlds.card.oneStepFailed', "1 step failed")
		: world.failedSteps > 1 ? localize('basehalf.worlds.card.stepsFailed', "{0} steps failed", world.failedSteps) : undefined;
	const bodies = world.openBodies === 1
		? localize('basehalf.worlds.card.oneOpenBody', "1 body is not a closed solid")
		: world.openBodies > 1 ? localize('basehalf.worlds.card.openBodies', "{0} bodies are not closed solids", world.openBodies) : undefined;
	if (steps && bodies) {
		return localize('basehalf.worlds.card.stepsAndBodies', "{0}; {1}", steps, bodies);
	}
	return steps ?? bodies ?? localize('basehalf.worlds.card.notAllBuilt', "Not every step built");
}
