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
const modules = path.join(import.meta.dirname, 'node_modules');

/** What must never reach the bundle: a request of the network. Rapier's WebAssembly is within its JavaScript, read from there. */
const FORBIDDEN = ['XMLHttpRequest', 'WebSocket', 'importScripts('];

/** The package a file of `node_modules` belongs to, or nothing for a file of BaseHalf's own. */
function packageOf(file: string): string | undefined {
	const at = file.lastIndexOf('node_modules/');
	if (at < 0) {
		return undefined;
	}
	const parts = file.slice(at + 'node_modules/'.length).split('/');
	return parts[0].startsWith('@') ? `${parts[0]}/${parts[1]}` : parts[0];
}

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
	// Rapier is taken into the bundle and does not ship by itself (D122), so its notice goes beside it.
	const named = [...new Set(inputs.map(packageOf).filter((name): name is string => name !== undefined))].sort();
	const notices: string[] = [];
	for (const name of named) {
		const folder = path.join(modules, ...name.split('/'));
		const version = JSON.parse(await fs.readFile(path.join(folder, 'package.json'), 'utf8')).version;
		const file = (await fs.readdir(folder)).sort().find(entry => /^(licen[sc]e|copying|notice)/i.test(entry));
		if (!file) {
			refuse(`The package ${name} is in the physics engine's bundle and ships no license file.`);
		}
		notices.push(`${name} ${version}\n\n${(await fs.readFile(path.join(folder, file), 'utf8')).trim()}\n`);
	}
	await fs.writeFile(path.join(outputDirectory, 'physicsEngineNotices.txt'), notices.join('\n---\n\n'));
});
