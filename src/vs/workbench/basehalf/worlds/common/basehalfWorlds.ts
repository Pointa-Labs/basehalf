/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { basename } from '../../../../base/common/resources.js';
import { URI } from '../../../../base/common/uri.js';
import { isBaseHalfWorldFileName } from '../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';

/**
 * Which files are worlds, and what every surface says of one
 * (docs/specs/worlds.md).
 */

/** Whether a file is a world file: its name ends in `.world.json`. */
export function isBaseHalfWorldResource(resource: URI): boolean {
	return isBaseHalfWorldFileName(basename(resource));
}

/** The projection of Card Detail that shows a world: the world view. */
export const BASEHALF_WORLD_PROJECTION_ID = 'world';

/** The proportions of a world's card and of the picture on it: its width for a height of 1. */
export const BASEHALF_WORLD_CARD_RATIO = 4 / 3;

/** The width of the picture a card shows, in points of the picture; a card is drawn smaller than this. */
export const BASEHALF_WORLD_PICTURE_WIDTH = 960;

/**
 * What tells one content of a world file from another: the time it was
 * changed and its size, as a cover of a document is told.
 */
export function baseHalfWorldVersion(stat: { readonly mtime: number; readonly size: number }): string {
	return `${stat.mtime}-${stat.size}`;
}
