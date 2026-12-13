/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The test of a chip's steps (D192, D255): the board engine's chip makes a timer's counts in place where nothing falls in
// them and goes over the turns of a loop that changes nothing at once, and every event of the chip must come at the cycle
// it comes at by avr8js's own steps, which run every instruction. This runner bundles
// board-engine-src/test/boardSteps.entry.ts in memory twice, once as the engine is built and once with avr8js's own steps
// (board-engine-src/test/boardStepsOwn.ts) in the place of board-engine-src/boardClock.ts and avr8js's own decoding of
// each instruction as it runs (board-engine-src/test/boardStepsInterpreted.ts) in the place of the program decoded once
// (board-engine-src/boardDecoded.ts, D257), runs each case of the entry in
// both, and asserts that both told the same events at the same cycles, and that a firmware that waits had most of its
// cycles gone over.
//
//   node test.boardSteps.mts

import assert from 'node:assert/strict';
import path from 'node:path';

import { build, type Plugin } from '../node_modules/esbuild/lib/main.js';

const started = performance.now();
const source = path.join(import.meta.dirname, 'board-engine-src');
const entryPath = path.join(source, 'test', 'boardSteps.entry.ts');
const ownSteps = path.join(source, 'test', 'boardStepsOwn.ts');
const ownInstructions = path.join(source, 'test', 'boardStepsInterpreted.ts');

interface IEntry {
	readonly STEPS_CASES: readonly { readonly name: string; readonly cycles: number; readonly waits?: boolean }[];
	runSteps(name: string): string[];
	lastPassed(): number;
	standingStill(): { readonly stuck: { readonly nanos: number; readonly alarms: number } | undefined; readonly nanos: number };
}

/** avr8js's own steps and instructions in the place of the engine's, for the chip of the engine and nothing else. */
const own: Plugin = {
	name: 'avr8js-own-steps',
	setup(steps) {
		steps.onResolve({ filter: /^\.\/boardClock\.js$/ }, args => path.basename(args.importer) === 'boardChip.ts' ? { path: ownSteps } : undefined);
		steps.onResolve({ filter: /^\.\/boardDecoded\.js$/ }, args => path.basename(args.importer) === 'boardChip.ts' ? { path: ownInstructions } : undefined);
	}
};

/** The entry bundled, as the engine is built or with avr8js's own steps, and loaded. */
async function entry(plugins: Plugin[]): Promise<IEntry> {
	const bundle = await build({
		entryPoints: [entryPath],
		bundle: true,
		write: false,
		format: 'esm',
		platform: 'neutral',
		target: ['es2024'],
		mainFields: ['module', 'main'],
		nodePaths: [path.join(import.meta.dirname, 'node_modules')],
		logLevel: 'silent',
		plugins
	});
	const text = bundle.outputFiles[0].text;
	return await import(`data:text/javascript;base64,${Buffer.from(text).toString('base64')}`) as IEntry;
}

const engine = await entry([]);
const avr8js = await entry([own]);
let failed = 0;
for (const { name, cycles, waits } of engine.STEPS_CASES) {
	const from = performance.now();
	const kept = engine.runSteps(name);
	const passed = engine.lastPassed();
	const between = performance.now();
	const alone = avr8js.runSteps(name);
	const to = performance.now();
	const first = kept.findIndex((line, index) => line !== alone[index]);
	const pins = kept.filter(line => line.includes(' pins ')).length;
	try {
		if (first !== -1 || kept.length !== alone.length) {
			assert.fail(first === -1
				? `${name}: ${kept.length} events, where avr8js alone told ${alone.length}`
				: `${name}: event ${first} is "${kept[first]}", where avr8js alone told "${alone[first]}"`);
		}
		// The firmware did what it is for: its outputs changed.
		if (pins <= 100) {
			assert.fail(`${name}: only ${pins} changes of pins`);
		}
		// A firmware that waits went through each of its stretches, as its serial text says, the answers to A, B, and C among
		// them, and had most of its cycles gone over (D255).
		if (waits) {
			const text = String.fromCharCode(...kept.filter(line => line.includes(' serial ')).map(line => Number(line.split(' ').at(-1))));
			const stretches = ['waits', 'millis', 'serial', 'BCD', 'button', 'interrupt', 'timer', 'delay', 'two turns', 'end'];
			if (stretches.some(stretch => !text.includes(stretch))) {
				assert.fail(`${name}: its serial text is ${JSON.stringify(text)}`);
			}
			if (!(passed > cycles / 2)) {
				assert.fail(`${name}: ${passed} of its ${cycles} cycles gone over at once`);
			}
		}
		console.log(`ok  ${name}: ${kept.length} events, ${pins} of them changes of pins, the same at the same cycles; ${(100 * passed / cycles).toFixed(1)}% of its cycles gone over; ${(between - from).toFixed(0)} ms in the engine, ${(to - between).toFixed(0)} ms by avr8js alone`);
	} catch (error) {
		failed++;
		console.log(`not ok  ${(error as Error).message}`);
	}
}
// The RP2040's clock stops where its time stands still, and says where (D212).
try {
	assert.deepStrictEqual(engine.standingStill(), { stuck: { nanos: 1000, alarms: 100001 }, nanos: 1000 });
	console.log('ok  the RP2040\'s clock stops where its time stands still: 100001 alarms at 1000 ns');
} catch (error) {
	failed++;
	console.log(`not ok  the RP2040's clock where its time stands still: ${(error as Error).message}`);
}
console.log(`${engine.STEPS_CASES.length + 1 - failed} of ${engine.STEPS_CASES.length + 1} in ${((performance.now() - started) / 1000).toFixed(1)} s`);
process.exitCode = failed === 0 ? 0 : 1;
