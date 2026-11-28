/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../nls.js';
import { IBaseHalfBoardPictureProblem } from './basehalfBoardPictureCache.js';

/**
 * What the card of a board says in words (docs/specs/boards.md, "The card"):
 * on its grey face, in the hover of the mark at its corner, and for the sign
 * of work.
 */

/** The line under the glyph on the grey face of a board's card, until its first picture is there. */
export function baseHalfBoardFaceLabel(): string {
	return localize('basehalf.boards.card.label', "Board");
}

/** What the sign of work on a board's card is called, for what reads the window aloud. */
export function baseHalfBoardWorkingLabel(): string {
	return localize('basehalf.boards.card.working', "Drawing the copper");
}

/** The words of the grey face of a board without a picture, and under them the place they are about. */
export interface IBaseHalfBoardProblemText {
	readonly words: string;
	readonly place?: string;
}

/**
 * What the grey face of a board's card says in place of a picture. An error
 * of the file is said as the reader says it, with its place and line.
 */
export function baseHalfBoardProblemText(problem: IBaseHalfBoardPictureProblem): IBaseHalfBoardProblemText {
	switch (problem.kind) {
		case 'file': {
			const place = placeText(problem.path, problem.line);
			return { words: problem.message, ...(place ? { place } : {}) };
		}
		case 'engine':
			return { words: localize('basehalf.boards.card.engineFailed', "The engine could not build this board"), place: problem.message };
		case 'unreadable':
			return { words: localize('basehalf.boards.card.unreadable', "The file could not be read"), place: problem.message };
	}
}

function placeText(path: string | undefined, line: number | undefined): string | undefined {
	if (path && line !== undefined) {
		return localize('basehalf.boards.card.placeAndLine', "{0}, line {1}", path, line);
	}
	if (line !== undefined) {
		return localize('basehalf.boards.card.line', "Line {0}", line);
	}
	return path || undefined;
}

/** What a card counts of a board that is not right. */
export interface IBaseHalfBoardMarkCounts {
	readonly ok: boolean;
	/** The nets that are not connected. */
	readonly unconnected: number;
	/** The findings of the check beside those that say a net is not connected. */
	readonly findings: number;
}

/**
 * What the hover of the mark at the corner of a board's card says: how many
 * nets are not connected, and how many findings the check has. Nothing for a
 * board that is right.
 */
export function baseHalfBoardMarkText(board: IBaseHalfBoardMarkCounts): string | undefined {
	if (board.ok) {
		return undefined;
	}
	const parts: string[] = [];
	if (board.unconnected > 0) {
		parts.push(board.unconnected === 1
			? localize('basehalf.boards.card.oneNetNotConnected', "1 net is not connected")
			: localize('basehalf.boards.card.netsNotConnected', "{0} nets are not connected", board.unconnected));
	}
	if (board.findings > 0) {
		parts.push(board.findings === 1
			? localize('basehalf.boards.card.oneFinding', "1 finding")
			: localize('basehalf.boards.card.findings', "{0} findings", board.findings));
	}
	// A board that is not right with nothing counted is one whose copper was not drawn to the end.
	return parts.length > 0 ? parts.join(localize('basehalf.boards.card.markSeparator', "; ")) : localize('basehalf.boards.card.notDrawn', "The copper was not drawn to the end");
}
