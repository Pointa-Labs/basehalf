/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The test of a chip's decoded program (D257): a chip runs its program decoded once, and must be, after every step, what
// it is when each instruction is decoded as it runs. This runner bundles board-engine-src/test/boardLockstep.entry.ts in
// memory twice, once as the engine is built and once with each instruction decoded as it runs: avr8js's own
// (board-engine-src/test/boardStepsInterpreted.ts) in the place of board-engine-src/boardDecoded.ts, and the core's own
// (board-engine-src/test/cortexM0Interpreted.ts) in the place of board-engine-src/chips/armv6m/cortex-m0-decoded.ts. It
// steps both side by side and asserts that they are the same to the bit: an AVR chip's program counter, cycles, and data
// space (its registers, status register, I/O, and memory) after every instruction, or every step where it goes over loops
// (D255); an RP2040's registers, xPSR, PRIMASK, stack pointers, modes, and cycles after every instruction, and its working
// memory after every microsecond of its time; and the events each told. A flash written while its code runs is decoded
// again.
//
//   node test.boardLockstep.mts

import assert from 'node:assert/strict';
import path from 'node:path';

import { rp2040BoardUf2 } from '../../src/vs/platform/basehalfBoards/test/node/basehalfBoardRp2040Firmware.ts';
import { build, type Plugin } from '../node_modules/esbuild/lib/main.js';

const started = performance.now();
const source = path.join(import.meta.dirname, 'board-engine-src');
const entryPath = path.join(source, 'test', 'boardLockstep.entry.ts');
const record = path.join(source, 'test', 'boardLockstepRecord.ts');

interface IEntry {
	openAvr(name: string, everyInstruction: boolean, cycles: number): void;
	stepAvr(): boolean;
	avrState(): { readonly pc: number; readonly cycles: number; readonly passed: number; readonly data: Uint8Array; readonly told: number };
	avrTold(): readonly string[];
	openRp2040(file: Uint8Array): void;
	stepRp2040(cycles: number): number;
	rp2040State(): { readonly trace: Float64Array; readonly sram: Uint8Array; readonly told: number };
	rp2040Told(): readonly string[];
	flashWritten(): { readonly trace: Float64Array; readonly ends: readonly (readonly number[])[] };
	openWords(first: number, count: number, wide: boolean, seed: number): void;
	stepWords(): boolean;
	wordsState(): { readonly pc: number; readonly cycles: number; readonly data: Uint8Array; readonly seen: number; readonly calls: number };
	openHalfwords(seed: number): void;
	stepHalfwords(): boolean;
	halfwordsState(): { readonly trace: Float64Array; readonly sram: Uint8Array; readonly logged: number };
}

/**
 * The engine's program of an AVR chip and code of an RP2040 taken from `avr` and `arm`, each recording the processor it is
 * given, and the RP2040's telling the test after each of its instructions.
 */
function recording(avr: string, arm: string): Plugin {
	return {
		name: 'lockstep-recording',
		setup(steps) {
			steps.onResolve({ filter: /boardDecoded\.js$/ }, args => ['boardChip.ts', 'boardLockstep.entry.ts'].includes(path.basename(args.importer)) ? { path: 'avr', namespace: 'lockstep' } : undefined);
			steps.onResolve({ filter: /cortex-m0-decoded\.js$/ }, args => ['boardRp2040.ts', 'boardLockstep.entry.ts'].includes(path.basename(args.importer)) ? { path: 'arm', namespace: 'lockstep' } : undefined);
			steps.onLoad({ filter: /.*/, namespace: 'lockstep' }, args => ({
				loader: 'js',
				resolveDir: source,
				contents: args.path === 'avr' ? [
					`import { decodeBaseHalfBoardProgram as decode } from ${JSON.stringify(avr)};`,
					`import { LOCKSTEP_RECORD } from ${JSON.stringify(record)};`,
					'export function decodeBaseHalfBoardProgram(cpu, steps) {',
					'	LOCKSTEP_RECORD.cpu = cpu;',
					'	return decode(cpu, steps);',
					'}'
				].join('\n') : [
					`import { CortexM0Code as Code } from ${JSON.stringify(arm)};`,
					`import { LOCKSTEP_RECORD } from ${JSON.stringify(record)};`,
					'export class CortexM0Code extends Code {',
					'	constructor(core, regions) {',
					'		super(core, regions);',
					'		LOCKSTEP_RECORD.core = core;',
					'	}',
					'	execute() {',
					'		const cycles = super.execute();',
					'		LOCKSTEP_RECORD.afterInstruction?.();',
					'		return cycles;',
					'	}',
					'}'
				].join('\n')
			}));
		}
	};
}

/** The entry bundled with the given program and code, and loaded. */
async function entry(avr: string, arm: string): Promise<IEntry> {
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
		plugins: [recording(avr, arm)]
	});
	const text = bundle.outputFiles[0].text;
	return await import(`data:text/javascript;base64,${Buffer.from(text).toString('base64')}`) as IEntry;
}

const decoded = await entry(path.join(source, 'boardDecoded.ts'), path.join(source, 'chips', 'armv6m', 'cortex-m0-decoded.ts'));
const interpreted = await entry(path.join(source, 'test', 'boardStepsInterpreted.ts'), path.join(source, 'test', 'cortexM0Interpreted.ts'));

/** Whether two arrays hold the same bytes. */
function same(one: ArrayBufferView, other: ArrayBufferView): boolean {
	return Buffer.from(one.buffer, one.byteOffset, one.byteLength).equals(Buffer.from(other.buffer, other.byteOffset, other.byteLength));
}

const MHZ_16 = 16e6;
/**
 * The AVR runs: cases of the test of a chip's steps, each instruction run, and
 * those that wait also with their loops gone over; a run longer than its case
 * goes on in its firmware's loop.
 */
const AVR_RUNS: readonly { readonly name: string; readonly everyInstruction: boolean; readonly cycles: number }[] = [
	{ name: 'timers, ATmega328P', everyInstruction: true, cycles: 0.045 * MHZ_16 },
	{ name: 'the trial\'s conveyor, ramping', everyInstruction: true, cycles: 0.2 * MHZ_16 },
	{ name: 'waits, ATmega328P', everyInstruction: true, cycles: 0.16 * MHZ_16 },
	{ name: 'waits, ATmega328P', everyInstruction: false, cycles: 0.16 * MHZ_16 },
	{ name: 'timers, ATmega2560', everyInstruction: true, cycles: 0.15 * MHZ_16 },
	{ name: 'waits, ATmega2560', everyInstruction: true, cycles: 0.16 * MHZ_16 },
	{ name: 'waits, ATmega2560', everyInstruction: false, cycles: 0.16 * MHZ_16 }
];
/** The RP2040's run: its crystal's cycles a step (a microsecond), and how many instructions at least. */
const RP2040_STEP = 12;
const RP2040_INSTRUCTIONS = 3_000_000;

let failed = 0;
let tests = 0;
const instructions = new Map<string, number>();
for (const { name, everyInstruction, cycles } of AVR_RUNS) {
	tests++;
	const from = performance.now();
	try {
		decoded.openAvr(name, everyInstruction, cycles);
		interpreted.openAvr(name, everyInstruction, cycles);
		let steps = 0;
		for (; ;) {
			const going = decoded.stepAvr();
			assert.equal(interpreted.stepAvr(), going, `${name}: step ${steps} ends one run and not the other`);
			if (!going) {
				break;
			}
			steps++;
			const one = decoded.avrState();
			const other = interpreted.avrState();
			if (one.pc !== other.pc || one.cycles !== other.cycles || one.passed !== other.passed || one.told !== other.told || !same(one.data, other.data)) {
				const at = one.data.findIndex((byte, index) => byte !== other.data[index]);
				assert.fail(`${name}: after step ${steps}, the decoded program is at ${one.pc} at cycle ${one.cycles} with ${one.told} events, and the interpreted at ${other.pc} at cycle ${other.cycles} with ${other.told}${at < 0 ? '' : `; data[${at}] is ${one.data[at]} and ${other.data[at]}`}`);
			}
		}
		assert.deepEqual(decoded.avrTold(), interpreted.avrTold(), `${name}: the events told differ`);
		const kind = name.endsWith('ATmega2560') ? 'ATmega2560' : 'ATmega328P';
		if (everyInstruction) {
			instructions.set(kind, (instructions.get(kind) ?? 0) + steps);
		}
		const { cycles: end, passed } = decoded.avrState();
		console.log(`ok  ${name}, ${everyInstruction ? 'each instruction' : `its loops gone over, ${(100 * passed / end).toFixed(1)}% of its cycles`}: the same after each of ${steps} steps, to cycle ${end}, with ${decoded.avrTold().length} events; ${((performance.now() - from) / 1000).toFixed(1)} s`);
	} catch (error) {
		failed++;
		console.log(`not ok  ${(error as Error).message}`);
	}
}

tests++;
try {
	const from = performance.now();
	const file = rp2040BoardUf2();
	decoded.openRp2040(file);
	interpreted.openRp2040(file);
	let count = 0;
	let steps = 0;
	while (count < RP2040_INSTRUCTIONS) {
		const ran = decoded.stepRp2040(RP2040_STEP);
		assert.equal(interpreted.stepRp2040(RP2040_STEP), ran, `RP2040: step ${steps} ran a different number of instructions`);
		const one = decoded.rp2040State();
		const other = interpreted.rp2040State();
		if (!same(one.trace, other.trace)) {
			const at = one.trace.findIndex((value, index) => value !== other.trace[index]);
			assert.fail(`RP2040: in step ${steps}, after instruction ${count + Math.floor(at / 22)}, number ${at % 22} of the core's state is ${one.trace[at]} decoded and ${other.trace[at]} interpreted`);
		}
		if (!same(one.sram, other.sram) || one.told !== other.told) {
			assert.fail(`RP2040: after step ${steps}, its working memory or its events differ`);
		}
		count += ran;
		steps++;
	}
	assert.deepEqual(decoded.rp2040Told(), interpreted.rp2040Told(), 'RP2040: the events told differ');
	instructions.set('RP2040', count);
	console.log(`ok  the RP2040's firmware of its tests: the same after each of ${count} instructions, and its working memory after each of ${steps} microseconds, with ${decoded.rp2040Told().length} events; ${((performance.now() - from) / 1000).toFixed(1)} s`);
} catch (error) {
	failed++;
	console.log(`not ok  ${(error as Error).message}`);
}

tests++;
try {
	const one = decoded.flashWritten();
	const other = interpreted.flashWritten();
	assert.ok(same(one.trace, other.trace), 'the flash written while its code runs: the core differs after an instruction');
	assert.deepEqual(one.ends, other.ends);
	// Each program ran as written: the second function first, adding 5 to R2; the first after its BL was programmed, adding
	// 3 to R1; and the first of the program written after the erase, adding 7 to R1.
	const [first, second, third] = one.ends;
	assert.ok(first[1] === 0 && first[2] > 0 && second[1] > 0 && second[1] % 3 === 0 && second[2] === first[2] && third[1] > second[1] && (third[1] - second[1]) % 7 === 0 && third[2] === second[2],
		`the flash written while its code runs: R0 to R2 are ${JSON.stringify(one.ends)} after each thousand instructions`);
	console.log(`ok  the flash written while its code runs: the same after each of ${one.trace.length / 22} instructions; R0 to R2 ${JSON.stringify(one.ends)} after each thousand`);
} catch (error) {
	failed++;
	console.log(`not ok  ${(error as Error).message}`);
}

/**
 * Every word of an AVR's instruction set, run from random states twice, on a
 * program counter of 16 bits (in two halves, as its program memory holds half
 * of them at even addresses) and on one of 22 bits.
 */
const WORD_RUNS: readonly { readonly first: number; readonly count: number; readonly wide: boolean; readonly seed: number }[] = [
	{ first: 0, count: 0x8000, wide: false, seed: 1 },
	{ first: 0x8000, count: 0x8000, wide: false, seed: 2 },
	{ first: 0, count: 0x10000, wide: true, seed: 3 },
	{ first: 0, count: 0x8000, wide: false, seed: 4 },
	{ first: 0x8000, count: 0x8000, wide: false, seed: 5 },
	{ first: 0, count: 0x10000, wide: true, seed: 6 }
];

tests++;
try {
	const from = performance.now();
	let count = 0;
	for (const { first, count: words, wide, seed } of WORD_RUNS) {
		decoded.openWords(first, words, wide, seed);
		interpreted.openWords(first, words, wide, seed);
		for (let index = 0; ; index++) {
			const going = decoded.stepWords();
			assert.equal(interpreted.stepWords(), going);
			if (!going) {
				break;
			}
			count++;
			const one = decoded.wordsState();
			const other = interpreted.wordsState();
			if (one.pc !== other.pc || one.cycles !== other.cycles || one.seen !== other.seen || one.calls !== other.calls || !same(one.data, other.data)) {
				const at = one.data.findIndex((byte, place) => byte !== other.data[place]);
				const word = index < words ? (first + index).toString(16).padStart(4, '0') : 'the last';
				assert.fail(`every AVR word: word ${word} on a ${wide ? '22' : '16'}-bit program counter goes to ${one.pc} at cycle ${one.cycles} decoded and ${other.pc} at cycle ${other.cycles} interpreted${one.seen !== other.seen || one.calls !== other.calls ? ', and its hooks saw other numbers' : ''}${at < 0 ? '' : `; data[${at}] is ${one.data[at]} and ${other.data[at]}`}`);
			}
		}
	}
	instructions.set('every AVR word', count);
	console.log(`ok  every word of an AVR's instruction set from random states, on program counters of 16 and 22 bits: the same after each of ${count}; ${((performance.now() - from) / 1000).toFixed(1)} s`);
} catch (error) {
	failed++;
	console.log(`not ok  ${(error as Error).message}`);
}

/** The halfwords' runs: each halfword of the Thumb instruction set from a random state, twice. */
const HALFWORD_SEEDS = [7, 8];
/** How many halfwords between two comparisons of the working memory. */
const SRAM_EVERY = 256;

tests++;
try {
	const from = performance.now();
	let count = 0;
	for (const seed of HALFWORD_SEEDS) {
		decoded.openHalfwords(seed);
		interpreted.openHalfwords(seed);
		for (let index = 0; ; index++) {
			const going = decoded.stepHalfwords();
			assert.equal(interpreted.stepHalfwords(), going);
			if (!going) {
				break;
			}
			count++;
			const one = decoded.halfwordsState();
			const other = interpreted.halfwordsState();
			const halfword = index < 0x10000 ? index.toString(16).padStart(4, '0') : 'the last';
			if (!same(one.trace, other.trace)) {
				const at = one.trace.findIndex((value, place) => value !== other.trace[place]);
				assert.fail(`every Thumb halfword: after halfword ${halfword}, number ${at % 22} of the core's state is ${one.trace[at]} decoded and ${other.trace[at]} interpreted`);
			}
			assert.equal(one.logged, other.logged, `every Thumb halfword: halfword ${halfword} logs another count of warnings`);
			if (index % SRAM_EVERY === 0 && !same(one.sram, other.sram)) {
				assert.fail(`every Thumb halfword: the working memory differs after halfword ${halfword}, or one of the ${SRAM_EVERY} before it`);
			}
		}
		assert.ok(same(decoded.halfwordsState().sram, interpreted.halfwordsState().sram), 'every Thumb halfword: the working memory differs at the end');
	}
	instructions.set('every Thumb halfword', count);
	console.log(`ok  every halfword of the Thumb instruction set from random states: the same after each of ${count}; ${((performance.now() - from) / 1000).toFixed(1)} s`);
} catch (error) {
	failed++;
	console.log(`not ok  ${(error as Error).message}`);
}

console.log(`instructions run side by side: ${[...instructions].map(([kind, count]) => `${kind} ${count}`).join(', ')}`);
console.log(`${tests - failed} of ${tests} in ${((performance.now() - started) / 1000).toFixed(1)} s`);
process.exitCode = failed === 0 ? 0 : 1;
