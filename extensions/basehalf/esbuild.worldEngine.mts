/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import path from 'path';
import { run } from '../esbuild-webview-common.mts';

const srcDir = path.join(import.meta.dirname, 'world-engine-src');
const outDir = path.join(import.meta.dirname, 'world-engine-out');

run({
	entryPoints: [
		// The window's worker that builds worlds (Worlds, "Limits"). The engine's
		// module itself is not built here: it is the file under world-kernel/.
		path.join(srcDir, 'worldWorker.ts'),
	],
	srcDir,
	outdir: outDir,
	additionalOptions: {
		conditions: ['browser', 'module', 'default'],
		legalComments: 'eof',
	},
}, process.argv);
