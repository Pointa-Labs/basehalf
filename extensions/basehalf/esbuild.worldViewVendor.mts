/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import path from 'path';
import { promises as fs } from 'fs';
import { run } from '../esbuild-webview-common.mts';

const srcDir = path.join(import.meta.dirname, 'world-view-vendor-src');
const outDir = path.join(import.meta.dirname, 'world-view-vendor-out');

run({
	entryPoints: [
		// What the world view of Card Detail draws with (Worlds, "The world view").
		path.join(srcDir, 'worldViewVendor.ts'),
	],
	srcDir,
	outdir: outDir,
	additionalOptions: {
		conditions: ['browser', 'module', 'default'],
		legalComments: 'eof',
	},
}, process.argv, async outputDirectory => {
	// three.js is taken into the bundle and does not ship by itself (D122), so
	// its notice goes beside the bundle.
	await fs.mkdir(outputDirectory, { recursive: true });
	const license = await fs.readFile(path.join(import.meta.dirname, 'node_modules', 'three', 'LICENSE'), 'utf8');
	await fs.writeFile(path.join(outputDirectory, 'worldViewVendorNotices.txt'), `three.js\n\n${license.trim()}\n`);
});
