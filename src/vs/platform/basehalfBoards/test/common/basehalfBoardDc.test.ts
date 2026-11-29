/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BASEHALF_BOARD_GROUND as G, BaseHalfBoardDcElement, IBaseHalfBoardDcSolution, solveBaseHalfBoardDc } from '../../common/basehalfBoardDc.js';

/**
 * The solve of a circuit at rest (docs/specs/board-running.md, "The solve",
 * criterion 31), on circuits written by hand, each with its answer worked
 * out by hand beside it.
 */
suite('BaseHalf boards: the solve of a circuit at rest (D168)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	/** A source of a voltage from the ground. */
	const source = (plus: string, volts: number, ohms = 0): BaseHalfBoardDcElement => ({ is: 'source', plus, minus: G, volts, ohms });
	const resistor = (a: string, b: string, ohms: number): BaseHalfBoardDcElement => ({ is: 'resistor', a, b, ohms });
	/** A red light: 2 V at 20 mA, so its threshold is 1.8 V below 10 ohms. */
	const red = (a: string, k: string): BaseHalfBoardDcElement => ({ is: 'light', a, k, threshold: 1.8, ohms: 10 });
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
		assert.deepStrictEqual([to(lit.amps[2]), to(lit.volts.get('A')), lit.modes[2]], [0.00941176, 1.89412, 'on']);
		// (5 - 1.8) / (25 + 10) = 91.4286 mA.
		const bare = solved([source('VCC', 5), resistor('VCC', 'PIN', 25), red('PIN', G)]);
		assert.deepStrictEqual([to(bare.amps[2]), to(bare.amps[0])], [0.0914286, 0.0914286]);
	});

	test('a light the wrong way round carries nothing, and of two lights side by side only the one of the lower threshold conducts', () => {
		const reversed = solved([source('VCC', 5), resistor('VCC', 'A', 330), red(G, 'A')]);
		assert.deepStrictEqual([reversed.amps[2], reversed.volts.get('A'), reversed.modes[2]], [0, 5, 'off']);
		// A blue light of 3.2 V at 20 mA beside the red: the red holds the node at 1.894 V, below the blue's threshold of 3 V.
		const both = solved([source('VCC', 5), resistor('VCC', 'A', 330), red('A', G), { is: 'light', a: 'A', k: G, threshold: 3, ohms: 10 }]);
		assert.deepStrictEqual([to(both.amps[2]), both.amps[3], both.modes.slice(2)], [0.00941176, 0, ['on', 'off']]);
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
		const blue: BaseHalfBoardDcElement = { is: 'light', a: 'A', k: G, threshold: 3, ohms: 10 };
		assert.deepStrictEqual(solveBaseHalfBoardDc([source('VCC', 5), resistor('VCC', 'A', 330), red('A', G), blue], { rounds: 2 }).problem, { is: 'unsettled', elements: [2, 3] });
		assert.deepStrictEqual(solveBaseHalfBoardDc([source('VCC', 5), resistor('VCC', 'A', 330), red('A', G), blue]).solution?.rounds, 3);
		// Given its guess from before, it needs one.
		assert.deepStrictEqual(solveBaseHalfBoardDc([source('VCC', 5), resistor('VCC', 'A', 330), red('A', G)], { rounds: 1, guess: ['on', 'on', 'on'] }).solution?.rounds, 1);
	});

	test('the same circuit gives the same answer to the last figure, from any guess', () => {
		const elements = [source('VIN', 5), regulator('VIN', 'OUT'), resistor('OUT', 'A', 150), red('A', G), resistor('OUT', 'B', 220), red('B', G)];
		const plain = solved(elements);
		const guessed = solveBaseHalfBoardDc(elements, { guess: ['on', 'dropout', 'on', 'on', 'on', 'off'] }).solution!;
		assert.deepStrictEqual([guessed.volts, guessed.amps, guessed.modes], [plain.volts, plain.amps, plain.modes]);
	});
});
