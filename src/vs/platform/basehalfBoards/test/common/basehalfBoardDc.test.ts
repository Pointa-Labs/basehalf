/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BASEHALF_BOARD_GROUND as G, BaseHalfBoardDcElement, BaseHalfBoardDcMode, IBaseHalfBoardDcSolution, solveBaseHalfBoardDc } from '../../common/basehalfBoardDc.js';
import { baseHalfBoardLightCurve } from '../../common/basehalfBoardRatings.js';

/**
 * The solve of a circuit at rest (docs/specs/board-running.md, "The solve",
 * criteria 31 and 40), on circuits written by hand, each with its answer
 * worked out by hand beside it. A light of one piece, from its threshold at
 * no current to its forward voltage at 20 mA and on beyond, is the knee of
 * D168, whose answers these circuits keep; the lights of their families'
 * curves follow.
 */
suite('BaseHalf boards: the solve of a circuit at rest (D168, D170)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	/** A source of a voltage from the ground. */
	const source = (plus: string, volts: number, ohms = 0): BaseHalfBoardDcElement => ({ is: 'source', plus, minus: G, volts, ohms });
	const resistor = (a: string, b: string, ohms: number): BaseHalfBoardDcElement => ({ is: 'resistor', a, b, ohms });
	/** A red light of one piece: 2 V at 20 mA, from its threshold of 1.8 V at no current, so it is 10 ohms above it. */
	const red = (a: string, k: string): BaseHalfBoardDcElement => ({ is: 'light', a, k, curve: [[1.8, 0], [2, 0.02]] });
	const regulator = (vin: string, vout: string): BaseHalfBoardDcElement => ({ is: 'regulator', vin, gnd: G, vout, volts: 3.3, dropout: 0.25, quiescent: 0.000055 });

	function solved(elements: readonly BaseHalfBoardDcElement[]): IBaseHalfBoardDcSolution {
		const result = solveBaseHalfBoardDc(elements);
		assert.deepStrictEqual(result.problem, undefined);
		return result.solution!;
	}
	/** A number to so many figures, to hold a worked answer against. */
	const to = (value: number | undefined, figures = 6) => value === undefined ? undefined : Number(value.toPrecision(figures));

	test('a divider of two resistors: the middle at half the supply, and a quarter of a milliampere through both', () => {
		// 5 V over 10 k and 10 k: 2.5 V in the middle, 5 / 20000 = 0.25 mA.
		const { volts, amps } = solved([source('VCC', 5), resistor('VCC', 'MID', 10000), resistor('MID', G, 10000)]);
		assert.deepStrictEqual([volts.get('VCC'), volts.get('MID'), amps.map(value => to(value))], [5, 2.5, [0.00025, 0.00025, 0.00025]]);
	});

	test('a light with its resistor, and a light straight on a pin of 25 ohms', () => {
		// (5 - 1.8) / (330 + 10) = 9.41176 mA, and the light then has 1.8 + 0.0941176 = 1.89412 V across it.
		const lit = solved([source('VCC', 5), resistor('VCC', 'A', 330), red('A', G)]);
		assert.deepStrictEqual([to(lit.amps[2]), to(lit.volts.get('A')), lit.modes[2]], [0.00941176, 1.89412, 0]);
		// (5 - 1.8) / (25 + 10) = 91.4286 mA.
		const bare = solved([source('VCC', 5), resistor('VCC', 'PIN', 25), red('PIN', G)]);
		assert.deepStrictEqual([to(bare.amps[2]), to(bare.amps[0])], [0.0914286, 0.0914286]);
	});

	test('a light the wrong way round carries nothing, and of two lights side by side only the one of the lower threshold conducts', () => {
		const reversed = solved([source('VCC', 5), resistor('VCC', 'A', 330), red(G, 'A')]);
		assert.deepStrictEqual([reversed.amps[2], reversed.volts.get('A'), reversed.modes[2]], [0, 5, 'off']);
		// A blue light of 3.2 V at 20 mA beside the red: the red holds the node at 1.894 V, below the blue's threshold of 3 V.
		const both = solved([source('VCC', 5), resistor('VCC', 'A', 330), red('A', G), { is: 'light', a: 'A', k: G, curve: [[3, 0], [3.2, 0.02]] }]);
		assert.deepStrictEqual([to(both.amps[2]), both.amps[3], both.modes.slice(2)], [0.00941176, 0, [0, 'off']]);
	});

	test('a regulator holds its output while its input is high enough, gives its input less its dropout below that, and nothing with no input', () => {
		// 3.3 V into 330 ohms is 10 mA, which comes in at the input with the regulator's own 0.055 mA.
		const holding = solved([source('VIN', 5), regulator('VIN', 'OUT'), resistor('OUT', G, 330)]);
		assert.deepStrictEqual([holding.volts.get('OUT'), to(holding.amps[1]), to(holding.amps[0]), holding.modes[1]], [3.3, 0.01, 0.010055, 'regulating']);
		// From 3.4 V it gives 3.4 - 0.25 = 3.15 V, into 315 ohms 10 mA.
		const dropping = solved([source('VIN', 3.4), regulator('VIN', 'OUT'), resistor('OUT', G, 315)]);
		assert.deepStrictEqual([dropping.volts.get('OUT'), to(dropping.amps[1]), dropping.modes[1]], [3.15, 0.01, 'dropout']);
		// 0.2 V is not more than its dropout: it gives nothing, and its output is held by its load at the ground.
		const off = solved([source('VIN', 0.2), regulator('VIN', 'OUT'), resistor('OUT', G, 330)]);
		assert.deepStrictEqual([off.volts.get('OUT'), off.amps[1], off.amps[0], off.modes[1]], [0, 0, 0, 'off']);
	});

	test('a battery with an inside resistance sags under its load, and the regulator after it goes into dropout', () => {
		// 3.7 V through 2 ohms into the regulator, and 33 ohms on its output. Holding 3.3 V would draw 0.1 A, which leaves
		// 3.7 - 2 * 0.100055 = 3.49989 V at its input, less than 3.3 + 0.25: so it is in dropout. Then the input is
		// (3.7 + 2 * 0.25 / 33 - 2 * 0.000055) / (1 + 2 / 33) = 3.50275 V, the output 0.25 V less, 3.25275 V, and the
		// current 3.25275 / 33 = 98.5683 mA.
		const sagging = solved([source('BAT', 3.7, 2), regulator('BAT', 'OUT'), resistor('OUT', G, 33)]);
		assert.deepStrictEqual([to(sagging.volts.get('BAT')), to(sagging.volts.get('OUT')), to(sagging.amps[1]), sagging.modes[1]], [3.50275, 3.25275, 0.0985683, 'dropout']);
	});

	test('a pull-up against a pin that drives low: the pull-up\'s current, and the pin a few millivolts above the ground', () => {
		// 5 V over 35 k and 25 ohms: 5 / 35025 = 142.755 uA, and 25 times that is 3.56888 mV at the pin.
		const { volts, amps } = solved([source('VCC', 5), resistor('VCC', 'PIN', 35000), resistor('PIN', G, 25)]);
		assert.deepStrictEqual([to(amps[1]), to(volts.get('PIN'))], [0.000142755, 0.00356888]);
	});

	test('two supplies at one voltage are one, and the first gives the current; at two voltages they are a conflict', () => {
		const one = solved([source('VCC', 5), source('VCC', 5), resistor('VCC', G, 100)]);
		assert.deepStrictEqual([to(one.amps[0]), one.amps[1], to(one.amps[2])], [0.05, 0, 0.05]);
		assert.deepStrictEqual(solveBaseHalfBoardDc([source('VCC', 5), source('VCC', 3.3), resistor('VCC', G, 100)]).problem, { is: 'conflict', node: 'VCC', first: 0, second: 1, volts: [5, 3.3] });
		// With an inside resistance between them the current is finite: (5 - 3.3) / (1 + 1) = 0.85 A, less what the load takes.
		const fought = solved([source('VCC', 5, 1), source('VCC', 3.3, 1), resistor('VCC', G, 100)]);
		assert.deepStrictEqual([to(fought.volts.get('VCC')), to(fought.amps[0]), to(fought.amps[1])], [4.12935, 0.870647, -0.829353]);
	});

	test('a net that no source reaches has no voltage, and what lies on it carries nothing', () => {
		const { volts, amps } = solved([source('VCC', 5), resistor('VCC', G, 1000), resistor('X', 'Y', 1000), red('Y', 'Z')]);
		assert.deepStrictEqual([volts.has('X'), volts.has('Y'), volts.has('Z'), amps], [false, false, false, [0.005, 0.005, 0, 0]]);
	});

	test('a solve that does not come to rest in its rounds is unsettled and ends, naming what kept changing', () => {
		// The light needs two sets of equations: guessed dark, and then lit. Cut to one, the solve ends at once, at the light.
		assert.deepStrictEqual(solveBaseHalfBoardDc([source('VCC', 5), resistor('VCC', 'A', 330), red('A', G)], { rounds: 1 }).problem, { is: 'unsettled', elements: [2] });
		// A red and a blue side by side need three: both dark, both lit, and the blue dark again. Cut to two, it names both.
		const blue: BaseHalfBoardDcElement = { is: 'light', a: 'A', k: G, curve: [[3, 0], [3.2, 0.02]] };
		assert.deepStrictEqual(solveBaseHalfBoardDc([source('VCC', 5), resistor('VCC', 'A', 330), red('A', G), blue], { rounds: 2 }).problem, { is: 'unsettled', elements: [2, 3] });
		assert.deepStrictEqual(solveBaseHalfBoardDc([source('VCC', 5), resistor('VCC', 'A', 330), red('A', G), blue]).solution?.rounds, 3);
		// Given its guess from before, it needs one.
		assert.deepStrictEqual(solveBaseHalfBoardDc([source('VCC', 5), resistor('VCC', 'A', 330), red('A', G)], { rounds: 1, guess: ['on', 'on', 0] }).solution?.rounds, 1);
	});

	test('the same circuit gives the same answer to the last figure, from any guess', () => {
		const elements = [source('VIN', 5), regulator('VIN', 'OUT'), resistor('OUT', 'A', 150), red('A', G), resistor('OUT', 'B', 220), red('B', G)];
		const plain = solved(elements);
		const guessed = solveBaseHalfBoardDc(elements, { guess: ['on', 'dropout', 'on', 0, 'on', 'off'] }).solution!;
		assert.deepStrictEqual([guessed.volts, guessed.amps, guessed.modes], [plain.volts, plain.amps, plain.modes]);
	});

	test('a light of its family\'s curve carries what the line of the piece that holds its current gives, worked out by hand (D170)', () => {
		const white = (a: string, k: string): BaseHalfBoardDcElement => ({ is: 'light', a, k, curve: baseHalfBoardLightCurve(3.2) });
		const redCurve = (a: string, k: string): BaseHalfBoardDcElement => ({ is: 'light', a, k, curve: baseHalfBoardLightCurve(2) });
		// A white light's law: 3.2 + 0.2 log10(i / 20 mA) + 12 (i - 20 mA). At 2 mA 3.2 - 0.2 - 0.216 = 2.784 V, at 3 mA
		// 3.2 + 0.2 log10(0.15) - 0.204 = 2.83122 V: a line of 47.218 ohms. From 3 V through 79 ohms, 3 - 79 i = 2.784 + 47.218 (i - 2 mA),
		// so i = 0.310436 / 126.218 = 2.45952 mA, on the piece from 2 to 3 mA.
		const three = solved([source('V', 3), resistor('V', 'A', 79), white('A', G)]);
		assert.deepStrictEqual([to(three.amps[2]), three.modes[2], to(three.volts.get('A'), 5)], [0.00245952, baseHalfBoardLightCurve(3.2).findIndex(([, amps]) => amps === 0.002), 2.8057]);
		// From 3.3 V through 76.75 ohms, on the piece from 5 mA (2.89959 V) to 7 mA (2.95281 V), 26.613 ohms: 0.533477 / 103.363 = 5.16120 mA.
		assert.deepStrictEqual(to(solved([source('V', 3.3), resistor('V', 'A', 76.75), white('A', G)]).amps[2]), 0.0051612);
		// A red light from 5 V through 355 ohms, between 7 mA (1.86341 V) and 10 mA (1.89990 V), 12.163 ohms: 3.22173 / 367.163 = 8.77467 mA.
		assert.deepStrictEqual(to(solved([source('V', 5), resistor('V', 'A', 355), redCurve('A', G)]).amps[2]), 0.00877467);
		// Below 2.03 V, where the line of its first piece reaches no current, a white light conducts nothing; at 2.4 V through 79 ohms it
		// carries 30.8 uA.
		const low = solved([source('V', 2.4), resistor('V', 'A', 79), white('A', G)]);
		assert.deepStrictEqual([to(low.amps[2], 3), solved([source('V', 2), resistor('V', 'A', 79), white('A', G)]).amps[2]], [0.0000308, 0]);
		// The piece of the solution is the same from any guess: off, the lowest, the highest.
		for (const guess of ['off', 0, 41] as BaseHalfBoardDcMode[]) {
			const again = solveBaseHalfBoardDc([source('V', 3), resistor('V', 'A', 79), white('A', G)], { guess: ['on', 'on', guess] }).solution!;
			assert.deepStrictEqual([again.amps, again.modes], [three.amps, three.modes]);
		}
	});

	test('a solve of many lights of each family on resistors from several voltages comes to rest within its rounds, and from every guess to one answer', () => {
		// A chain of numbers that gives the same circuits each run.
		let seed = 7;
		const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
		const families = [1.2, 2, 2.1, 2.2, 3.2, 3.4];
		for (let circuit = 0; circuit < 60; circuit++) {
			const elements: BaseHalfBoardDcElement[] = [source('V1', 2 + next() * 4), source('V2', 2 + next() * 4, next() * 5), resistor('V1', 'N', 10 + next() * 500)];
			const lights = 2 + Math.floor(next() * 5);
			for (let light = 0; light < lights; light++) {
				const from = ['V1', 'V2', 'N'][Math.floor(next() * 3)];
				elements.push(resistor(from, `A${light}`, 1 + next() * 2000));
				elements.push({ is: 'light', a: `A${light}`, k: next() < 0.3 ? 'N' : G, curve: baseHalfBoardLightCurve(families[Math.floor(next() * families.length)]) });
			}
			const answer = solved(elements);
			// The rounds stay within the bound, and every guess comes to the same answer.
			assert.ok(answer.rounds <= 4 * lights + 8, `circuit ${circuit}: ${answer.rounds} rounds`);
			for (let trial = 0; trial < 5; trial++) {
				const guess = elements.map((element): BaseHalfBoardDcMode => element.is === 'light' ? (next() < 0.3 ? 'off' : Math.floor(next() * 42)) : 'on');
				const again = solveBaseHalfBoardDc(elements, { guess });
				assert.deepStrictEqual(again.problem, undefined, `circuit ${circuit}, guess ${guess.join()}`);
				assert.deepStrictEqual(again.solution!.amps.map(amps => to(amps, 9)), answer.amps.map(amps => to(amps, 9)), `circuit ${circuit}, guess ${guess.join()}`);
			}
		}
	});

	test('a regulator with an enable gives nothing while its enable is below its level or no source reaches it, and gives once it is above', () => {
		const enabled = (node: string, volts = 1.5): BaseHalfBoardDcElement => ({ is: 'regulator', vin: 'VIN', gnd: G, vout: 'OUT', volts: 3.3, dropout: 0.25, quiescent: 0.000055, enable: { node, volts } });
		// The enable on its input: it holds 3.3 V, 10 mA into 330 ohms.
		const on = solved([source('VIN', 5), enabled('VIN'), resistor('OUT', G, 330)]);
		assert.deepStrictEqual([on.volts.get('OUT'), to(on.amps[1]), on.modes[1]], [3.3, 0.01, 'regulating']);
		// On the ground, and on a net that no source reaches: nothing, and no own current.
		const low = solved([source('VIN', 5), enabled(G), resistor('OUT', G, 330)]);
		const open = solved([source('VIN', 5), enabled('EN'), resistor('OUT', G, 330)]);
		assert.deepStrictEqual([low.amps[0], low.modes[1], open.amps[0], open.modes[1]], [0, 'off', 0, 'off']);
		// On a divider of 10 k and 10 k from 5 V: 2.5 V, on above 1.5 V and off below a level of 3 V.
		const divider = [source('VIN', 5), resistor('VIN', 'EN', 10000), resistor('EN', G, 10000), resistor('OUT', G, 330)];
		assert.deepStrictEqual([solved([...divider, enabled('EN')]).modes[4], solved([...divider, enabled('EN', 3)]).modes[4]], ['regulating', 'off']);
	});
});
