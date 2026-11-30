/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import path from 'path';
import { promises as fs } from 'fs';
import type esbuild from 'esbuild';
import { run } from '../esbuild-webview-common.mts';

const srcDir = path.join(import.meta.dirname, 'physics-engine-src');
const outDir = path.join(import.meta.dirname, 'physics-engine-out');
/** Rapier as BaseHalf builds it from its source (build/basehalf/rapier/build.sh, D201), with the notices of all its module holds. */
const rapierNotices = path.join(srcDir, 'rapier', 'rapierNotices.txt');

/** What must never reach the bundle: a request of the network. Rapier's WebAssembly is within its JavaScript, read from there. */
const FORBIDDEN = ['XMLHttpRequest', 'WebSocket', 'importScripts('];

/** A build that is refused: the one who runs it reads why, and the build ends as a failed one. */
function refuse(message: string): never {
	console.error(message);
	throw new Error(message);
}

// What the bundle was made of, as the bundler says once it is done.
let inputs: string[] = [];

run({
	entryPoints: [
		// Rapier behind BaseHalf's own interface (The physics of a running world, "The engine and where it is").
		path.join(srcDir, 'physicsEngine.ts'),
	],
	srcDir,
	outdir: outDir,
	additionalOptions: {
		conditions: ['browser', 'module', 'default'],
		legalComments: 'eof',
		// Rapier's module, its bytes within the bundle's JavaScript (the compat form of rapier.js), which its `init` is given.
		loader: { '.wasm': 'binary' },
		metafile: true,
		plugins: [{
			name: 'basehalf-physics-engine-inputs',
			setup(build) {
				build.onEnd((result: esbuild.BuildResult) => {
					inputs = Object.entries(result.metafile?.outputs ?? {}).flatMap(([, output]) => Object.entries(output.inputs).filter(([, input]) => input.bytesInOutput > 0).map(([file]) => file));
				});
			}
		}],
	},
}, process.argv, async outputDirectory => {
	const bundleFile = path.join(outputDirectory, 'physicsEngine.js');
	const bundle = await fs.readFile(bundleFile, 'utf8');
	const found = FORBIDDEN.filter(text => bundle.includes(text));
	if (found.length > 0) {
		await fs.rm(bundleFile, { force: true });
		refuse(`The physics engine's bundle holds what asks a network, so it was not written: ${found.join(', ')}.`);
	}
	// The bundle is a module, as the board engine's is: this folder says so for Node.
	await fs.writeFile(path.join(outputDirectory, 'package.json'), '{\n\t"type": "module"\n}\n');
	// What the bundle holds is BaseHalf's and Rapier's, built from its source with the notices of all it holds: a package of
	// node_modules would come with notices of its own, which nothing here gathers (D201).
	const packages = inputs.filter(file => file.includes('node_modules/'));
	if (packages.length > 0) {
		await fs.rm(bundleFile, { force: true });
		refuse(`The physics engine's bundle takes in files of node_modules, whose notices it does not carry: ${packages.join(', ')}.`);
	}
	// Rapier is taken into the bundle and does not ship by itself (D122), so its notices go beside it.
	await fs.copyFile(rapierNotices, path.join(outputDirectory, 'physicsEngineNotices.txt'));
});
