/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { promises as fs } from 'fs';
import { FileAccess } from '../../../base/common/network.js';
import { IBaseHalfBoardEngine } from '../common/basehalfBoardEngine.js';

/**
 * Loads the board engine's libraries in a process without a window: the
 * command for agents and the tests (docs/specs/boards.md, "The engine and
 * what ships"). They are one module, the bundle that
 * `extensions/basehalf/esbuild.boardEngine.mts` builds.
 */

/** Where the bundle is, from the root of the application. */
export const BASEHALF_BOARD_ENGINE_MODULE = 'vs/../../extensions/basehalf/board-engine-out/boardEngine.js';

/** The command that builds the bundle in a checkout of the source, where it is not kept. */
export const BASEHALF_BOARD_ENGINE_BUILD = 'node extensions/basehalf/esbuild.boardEngine.mts';

/** The bundle is not where it belongs, in words for the one who runs the command. */
export class BaseHalfBoardEngineMissingError extends Error { }

let loading: Promise<IBaseHalfBoardEngine> | undefined;

/** The board engine's libraries. They are loaded once for the process. */
export function loadBaseHalfBoardEngine(): Promise<IBaseHalfBoardEngine> {
	loading ??= (async () => {
		const file = FileAccess.asFileUri(BASEHALF_BOARD_ENGINE_MODULE);
		try {
			await fs.access(file.fsPath);
		} catch {
			throw new BaseHalfBoardEngineMissingError(`The board engine is not built: ${file.fsPath} is missing. In a checkout of the source, \`${BASEHALF_BOARD_ENGINE_BUILD}\` builds it.`);
		}
		const module: { readonly boardEngine: IBaseHalfBoardEngine } = await import(file.toString(true));
		return module.boardEngine;
	})();
	// A load that failed is tried again by the one who asks next.
	loading.catch(() => loading = undefined);
	return loading;
}
