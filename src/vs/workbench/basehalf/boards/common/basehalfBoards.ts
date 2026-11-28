/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { basename } from '../../../../base/common/resources.js';
import { URI } from '../../../../base/common/uri.js';
import { isBaseHalfBoardFileName } from '../../../../platform/basehalfBoards/common/basehalfBoardFormat.js';
import { BASEHALF_WORLD_CARD_RATIO, BASEHALF_WORLD_PICTURE_WIDTH, baseHalfWorldVersion } from '../../worlds/common/basehalfWorlds.js';

/**
 * Which files are boards, and what every surface says of one
 * (docs/specs/boards.md).
 */

/** Whether a file is a board file: its name ends in `.board.json`. */
export function isBaseHalfBoardResource(resource: URI): boolean {
	return isBaseHalfBoardFileName(basename(resource));
}

/** The projection of Card Detail that shows a board: the board view. */
export const BASEHALF_BOARD_PROJECTION_ID = 'board';

/** The proportions of a board's card and of the picture on it, its width for a height of 1: those of a world's card. */
export const BASEHALF_BOARD_CARD_RATIO = BASEHALF_WORLD_CARD_RATIO;

/** The width of the picture a card shows, in points of the picture; a card is drawn smaller than this. */
export const BASEHALF_BOARD_PICTURE_WIDTH = BASEHALF_WORLD_PICTURE_WIDTH;

/**
 * What tells one content of a board file from another: the time it was
 * changed and its size, as a world file is told.
 */
export function baseHalfBoardVersion(stat: { readonly mtime: number; readonly size: number }): string {
	return baseHalfWorldVersion(stat);
}

/** A board file is text that a person or an agent writes: a larger file is not read. */
export const BASEHALF_BOARD_FILE_MAX_BYTES = 16 * 1024 * 1024;

/** The text of a board file without the mark of the byte order, which is no part of it. */
export function baseHalfBoardFileText(text: string): string {
	return text.charCodeAt(0) === 0xFEFF ? text.slice(1) : text;
}
