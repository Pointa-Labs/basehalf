/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import path from 'path';
import { promises as fs } from 'fs';
import type esbuild from 'esbuild';
import { run } from '../esbuild-webview-common.mts';

const srcDir = path.join(import.meta.dirname, 'board-engine-src');
const outDir = path.join(import.meta.dirname, 'board-engine-out');
const modules = path.join(import.meta.dirname, 'node_modules');

/**
 * What must never reach the bundle: the two pipelines of the router that ask
 * a server for routes, and the hosts they ask. The engine names only the
 * router's default pipeline, and the bundler leaves out what is not named;
 * this list is how the build knows that it did.
 */
const FORBIDDEN = ['AutoroutingPipelineSolver5_HdCache', 'AutoroutingPipelineSolver9_Networked', 'hd-cache.tscircuit.com', 'hd-cache2.tscircuit.com', 'tscircuit.com', 'fetch(', 'XMLHttpRequest', 'WebSocket'];

/** The packages of the bundle that ship no license file, each with the license it is under and who says so. */
const WITHOUT_LICENSE_FILE: Readonly<Record<string, string>> = {
	'@tscircuit/mm': 'MIT, as its repository says (github.com/tscircuit/mm); its package says nothing of a license',
	'splaytree': 'MIT, as its package.json says',
};

/** The packages that another package of the bundle carries within its own file. */
const CARRIED: Readonly<Record<string, readonly string[]>> = {
	'@flatten-js/core': ['@flatten-js/interval-tree'],
	'polygon-clipping': ['splaytree', 'robust-predicates'],
};

/**
 * The packages that the router's distribution carries within its one file,
 * without their notices: each with the license it is under, as its entry in
 * the npm registry (R) or the repository it is taken from (G, under
 * github.com/tscircuit) said on 2026-11-29. The list is the one the source
 * map of the router's distribution gives; the build fails when the two
 * differ, so that a new version of the router is read again.
 */
const CARRIED_BY_ROUTER: Readonly<Record<string, string>> = {
	'@babel/runtime': 'MIT (R)',
	'@flatten-js/core': 'MIT (R)',
	'@tscircuit/alphabet': 'MIT (G: alphabet)',
	'@tscircuit/bga-escape-routing-solver': 'MIT (G: bga-escape-routing-solver)',
	'@tscircuit/checks': 'MIT (R)',
	'@tscircuit/circuit-json-util': 'MIT (R)',
	'@tscircuit/curvy-trace-solver': 'MIT (R)',
	'@tscircuit/fanout-solver': 'MIT (R)',
	'@tscircuit/find-convex-regions': 'MIT (G: find-convex-regions)',
	'@tscircuit/high-density-a01': 'MIT (G: high-density-a01)',
	'@tscircuit/high-density-a13': 'MIT (G: high-density-a01, which the router takes it from)',
	'@tscircuit/high-density-b01': 'MIT (G: high-density-b01)',
	'@tscircuit/hypergraph': 'MIT (G: hypergraph)',
	'@tscircuit/jlcpcb-manufacturing-specs': 'MIT (G: jlcpcb-manufacturing-specs)',
	'@tscircuit/jumper-topology-generator': 'MIT (G: jumper-topology-generator)',
	'@tscircuit/length-matching-solver': 'MIT (G: length-matching-solver)',
	'@tscircuit/math-utils': 'MIT (G: math-utils)',
	'@tscircuit/power-trace-expander': 'MIT (G: power-trace-expander)',
	'@tscircuit/rectdiff': 'MIT (R)',
	'@tscircuit/repair04': 'MIT (G: repair04)',
	'@tscircuit/trace-simplification-solver': 'MIT (G: trace-simplification-solver)',
	'binary-search-bounds': 'MIT (R)',
	'cdt2d': 'MIT (R)',
	'circuit-json': 'ISC (R)',
	'circuit-json-to-connectivity-map': 'MIT (G: circuit-json-to-connectivity-map)',
	'connectivity-map': 'MIT (G: connectivity-map)',
	'deep-rename-keys': 'MIT (R)',
	'eventemitter3': 'MIT (R)',
	'fast-png': 'MIT (R)',
	'flatbush': 'ISC (R)',
	'flatqueue': 'ISC (R)',
	'format-si-unit': 'MIT (G: format-si-unit)',
	'graphics-debug': 'MIT (R)',
	'high-density-repair01': 'MIT (G: high-density-repair01)',
	'high-density-repair02': 'MIT (G: high-density-repair02)',
	'high-density-repair03': 'MIT (G: high-density-repair03)',
	'iobuffer': 'MIT (R)',
	'is-buffer': 'MIT (R)',
	'kind-of': 'MIT (R)',
	'pcb-poly-hyper-graph': 'MIT (G: pcb-poly-hyper-graph)',
	'polished': 'MIT (R)',
	'quickselect': 'ISC (R)',
	'rbush': 'MIT (R)',
	'rename-keys': 'MIT (R)',
	'robust-in-sphere': 'MIT (R)',
	'robust-orientation': 'MIT (R)',
	'robust-scale': 'MIT (R)',
	'robust-subtract': 'MIT (R)',
	'robust-sum': 'MIT (R)',
	'svgson': 'MIT (R)',
	'tiny-hypergraph': 'MIT (G: tiny-hypergraph)',
	'tiny-hypergraph-poly': 'MIT (G: tiny-hypergraph, which the router takes it from)',
	'transformation-matrix': 'MIT (R)',
	'two-product': 'MIT (R)',
	'two-sum': 'MIT (R)',
	'xml-lexer': 'MIT (R)',
	'xml-reader': 'MIT (R)',
	'zod': 'MIT (R)',
};

/** The package a file of `node_modules` belongs to, or nothing for a file of BaseHalf's own. */
function packageOf(file: string): string | undefined {
	const at = file.lastIndexOf('node_modules/');
	if (at < 0) {
		return undefined;
	}
	const parts = file.slice(at + 'node_modules/'.length).split('/');
	return parts[0].startsWith('@') ? `${parts[0]}/${parts[1]}` : parts[0];
}

/** The text of a package's license file, or nothing for a package that ships none. */
async function licenseOf(name: string): Promise<string | undefined> {
	const folder = path.join(modules, ...name.split('/'));
	const file = (await fs.readdir(folder)).sort().find(entry => /^(licen[sc]e|copying|notice)/i.test(entry));
	return file ? (await fs.readFile(path.join(folder, file), 'utf8')).trim() : undefined;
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
		// The libraries of the board engine behind BaseHalf's own functions (Boards, "The engine and what ships").
		path.join(srcDir, 'boardEngine.ts'),
	],
	srcDir,
	outdir: outDir,
	additionalOptions: {
		conditions: ['browser', 'module', 'default'],
		legalComments: 'eof',
		metafile: true,
		// The router asks which kind of build it is in; the bundle is the one that ships.
		define: { 'process.env.NODE_ENV': '"production"' },
		// The router's solvers import one function for debug pictures from a package that the engine leaves out.
		alias: { 'graphics-debug': path.join(srcDir, 'noDebugPictures.ts') },
		plugins: [{
			name: 'basehalf-board-engine-inputs',
			setup(build) {
				build.onEnd((result: esbuild.BuildResult) => {
					inputs = Object.entries(result.metafile?.outputs ?? {}).flatMap(([, output]) => Object.entries(output.inputs).filter(([, input]) => input.bytesInOutput > 0).map(([file]) => file));
				});
			}
		}],
	},
}, process.argv, async outputDirectory => {
	const bundleFile = path.join(outputDirectory, 'boardEngine.js');
	const bundle = await fs.readFile(bundleFile, 'utf8');
	const found = FORBIDDEN.filter(text => bundle.includes(text));
	if (found.length > 0) {
		await fs.rm(bundleFile, { force: true });
		refuse(`The board engine's bundle holds what asks a network, so it was not written: ${found.join(', ')}.`);
	}

	// The bundle is a module. The package of this folder does not say so for its files, so this folder says it
	// for its own: Node then loads the bundle as what it is, without reading it twice.
	await fs.writeFile(path.join(outputDirectory, 'package.json'), '{\n\t"type": "module"\n}\n');

	// The packages are taken into the bundle and do not ship by themselves (D122), so their notices go beside it.
	const taken = [...new Set(inputs.map(packageOf).filter((name): name is string => name !== undefined))];
	const named = [...new Set([...taken, ...taken.flatMap(name => CARRIED[name] ?? [])])].sort();
	const notices: string[] = [];
	for (const name of named) {
		const version = JSON.parse(await fs.readFile(path.join(modules, ...name.split('/'), 'package.json'), 'utf8')).version;
		const license = await licenseOf(name);
		if (license === undefined && !WITHOUT_LICENSE_FILE[name]) {
			refuse(`The package ${name} is in the board engine's bundle and ships no license file. Find out its license and record it in WITHOUT_LICENSE_FILE of esbuild.boardEngine.mts.`);
		}
		notices.push(`${name} ${version}\n\n${license ?? `License: ${WITHOUT_LICENSE_FILE[name]}.`}\n`);
	}

	// The router's one file carries other packages without their notices. Its source map names them.
	const map = JSON.parse(await fs.readFile(path.join(modules, '@tscircuit', 'capacity-autorouter', 'dist', 'index.js.map'), 'utf8')) as { readonly sources: readonly string[] };
	const carried = [...new Set(map.sources.map(packageOf).filter((name): name is string => name !== undefined))].sort();
	const unrecorded = carried.filter(name => !CARRIED_BY_ROUTER[name]);
	const gone = Object.keys(CARRIED_BY_ROUTER).filter(name => !carried.includes(name));
	if (unrecorded.length > 0 || gone.length > 0) {
		refuse(`The packages the router carries are not the ones recorded in CARRIED_BY_ROUTER of esbuild.boardEngine.mts. Not recorded: ${unrecorded.join(', ') || 'none'}. Recorded and no longer carried: ${gone.join(', ') || 'none'}.`);
	}
	// BaseHalf's own code that was taken from other projects (D208): rp2040js's sources, made BaseHalf's in board-engine-src/chips/,
	// under rp2040js's licence, and the RP2040's boot ROM without its floating point library, under the licence of its sources.
	if (inputs.some(file => file.includes('board-engine-src/chips/'))) {
		const chips = path.join(srcDir, 'chips');
		notices.push(`rp2040js 1.4.3, taken into BaseHalf's own code of the RP2040 (board-engine-src/chips/), changed as its files say\n\n${(await fs.readFile(path.join(chips, 'LICENSE'), 'utf8')).trim()}\n`);
		notices.push(`The RP2040's boot ROM, revision B1, without its floating point library (board-engine-src/chips/rp2040/bootrom.ts)\n\n${(await fs.readFile(path.join(chips, 'rp2040', 'BOOTROM-LICENSE'), 'utf8')).trim()}\n`);
	}
	notices.push([
		'Packages that @tscircuit/capacity-autorouter carries within its file',
		'',
		'The router\'s distribution holds the code of these packages, in whole or in part, and none of their notices.',
		'Each is listed with the license it is under, as its entry in the npm registry (R) or the repository it is',
		'taken from (G, under github.com/tscircuit) said on 2026-11-29.',
		'',
		...carried.map(name => `${name}: ${CARRIED_BY_ROUTER[name]}`),
		''
	].join('\n'));
	await fs.writeFile(path.join(outputDirectory, 'boardEngineNotices.txt'), notices.join('\n---\n\n'));
});
