/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import path from 'path';
import { run } from '../esbuild-webview-common.mts';

const srcDir = path.join(import.meta.dirname, 'board-worker-src');
const outDir = path.join(import.meta.dirname, 'board-worker-out');

run({
	entryPoints: [
		// The window's worker that builds boards (Boards, "The card"). The libraries of the
		// engine are not built into it: it loads their bundle, board-engine-out/boardEngine.js.
		path.join(srcDir, 'boardWorker.ts'),
	],
	srcDir,
	outdir: outDir,
	additionalOptions: {
		conditions: ['browser', 'module', 'default'],
		legalComments: 'eof',
	},
}, process.argv);
