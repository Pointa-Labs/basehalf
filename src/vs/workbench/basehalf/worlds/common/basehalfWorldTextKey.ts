/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import type { IBaseHalfWorldSharedFiles } from '../../../../platform/basehalfWorlds/common/basehalfWorldShared.js';

/**
 * What a worker keeps what it made of a file by (docs/specs/worlds.md, "Sizes
 * that files share"): the text of the file, and for a file that shares sizes
 * its path and the path and the text of each file it shares, since the same
 * text gives another board when a shared size changed. Two keys are equal
 * only when the reader is given the same to read. The workers' bundles
 * import this module, so it imports only a type.
 */
export function baseHalfWorldTextKey(text: string, shared: IBaseHalfWorldSharedFiles | undefined): string {
	if (!shared || shared.texts.size === 0) {
		// A file that shares nothing is its text, wherever it lies.
		return `0${text}`;
	}
	const files = [...shared.texts].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([path, shared]) => [path, shared ?? null]);
	return `1${JSON.stringify([text, shared.path, files])}`;
}
