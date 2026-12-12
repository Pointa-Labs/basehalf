/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BASEHALF_BOARD_GROUND as G, BaseHalfBoardDcElement, BaseHalfBoardDcMode, BaseHalfBoardDcPlans, IBaseHalfBoardDcSolution, baseHalfBoardDcOver, solveBaseHalfBoardDc } from '../../common/basehalfBoardDc.js';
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
	/** The AP2112K-3.3 by its data sheet: 0.25 V of dropout at its 600 mA, in proportion to its current, 0.416667 ohms. */
	const regulator = (vin: string, vout: string): BaseHalfBoardDcElement => ({ is: 'regulator', vin, gnd: G, vout, volts: 3.3, dropoutVolts: 0, dropoutOhms: 0.25 / 0.6, quiescent: 0.000055 });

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

	test('a regulator holds its output while its input less what it drops at its current is high enough, is a resistance below that, and gives nothing with no input', () => {
		// 3.3 V into 330 ohms is 10 mA, which comes in at the input with the regulator's own 0.055 mA.
		const holding = solved([source('VIN', 5), regulator('VIN', 'OUT'), resistor('OUT', G, 330)]);
		assert.deepStrictEqual([holding.volts.get('OUT'), to(holding.amps[1]), to(holding.amps[0]), holding.modes[1]], [3.3, 0.01, 0.010055, 'regulating']);
		// From 3.4 V into 33 ohms it would drop 0.416667 * 0.1 = 41.7 mV and hold 3.3 V: in regulation, where a fixed dropout of
		// 0.25 V had it give 3.15 V.
		const light = solved([source('VIN', 3.4), regulator('VIN', 'OUT'), resistor('OUT', G, 33)]);
		assert.deepStrictEqual([light.volts.get('OUT'), to(light.amps[1]), light.modes[1]], [3.3, 0.1, 'regulating']);
		// From 3.3 V into 10 ohms it is in dropout: the output is 3.3 * 10 / 10.416667 = 3.168 V, and 316.8 mA.
		const dropping = solved([source('VIN', 3.3), regulator('VIN', 'OUT'), resistor('OUT', G, 10)]);
		assert.deepStrictEqual([to(dropping.volts.get('OUT')), to(dropping.amps[1]), dropping.modes[1]], [3.168, 0.3168, 'dropout']);
		// With its input at its ground it gives nothing, and its output is held by its load at the ground.
		const off = solved([source('VIN', 0), regulator('VIN', 'OUT'), resistor('OUT', G, 330)]);
		assert.deepStrictEqual([off.volts.get('OUT'), off.amps[1], off.amps[0], off.modes[1]], [0, 0, 0, 'off']);
		// A dropout of 0 is no resistance: in dropout its output is its input.
		const none = solved([source('VIN', 3), { is: 'regulator', vin: 'VIN', gnd: G, vout: 'OUT', volts: 3.3, dropoutVolts: 0, dropoutOhms: 0, quiescent: 0 }, resistor('OUT', G, 30)]);
		assert.deepStrictEqual([none.volts.get('OUT'), to(none.amps[1]), none.modes[1]], [3, 0.1, 'dropout']);
	});

	test('one lithium cell of 3.5 V and 20 mA of load: the regulator holds its 3.3 V, as the AP2112K does, where a fixed 0.25 V had it in dropout (D173)', () => {
		// 3.3 V into 165 ohms is 20 mA, at which it drops 0.416667 * 0.02 = 8.33 mV: 3.5 V less that is more than 3.3 V.
		const cell = solved([source('BAT', 3.5), regulator('BAT', 'OUT'), resistor('OUT', G, 165)]);
		assert.deepStrictEqual([cell.volts.get('OUT'), to(cell.amps[1]), cell.modes[1]], [3.3, 0.02, 'regulating']);
		// It leaves regulation where the cell is below 3.3 V and 8.33 mV: at 3.305 V, 3.305 * 165 / 165.416667 = 3.29668 V.
		const spent = solved([source('BAT', 3.305), regulator('BAT', 'OUT'), resistor('OUT', G, 165)]);
		assert.deepStrictEqual([to(spent.volts.get('OUT')), spent.modes[1]], [3.29668, 'dropout']);
		// A regulator whose output something holds above its input gives nothing into it.
		const fed = solved([source('BAT', 3), regulator('BAT', 'OUT'), source('OUT', 3.2, 1), resistor('OUT', G, 165)]);
		assert.deepStrictEqual([fed.modes[1], fed.amps[1]], ['off', 0]);
	});

	test('a battery with an inside resistance sags under its load, and the regulator after it goes into dropout', () => {
		// 3.5 V through 2 ohms into the regulator, and 33 ohms on its output. Holding 3.3 V would draw 0.1 A, which leaves
		// 3.5 - 2 * 0.100055 = 3.29989 V at its input, less than 3.3 V and the 41.7 mV it drops at 0.1 A: so it is in dropout.
		// Then 3.5 V meets 2 + 0.416667 + 33 ohms, less the 2 ohms' share of its own current: the current is
		// (3.5 - 2 * 0.000055) / 35.416667 = 98.8204 mA, the output 33 times that, 3.26107 V, and the input 3.30225 V.
		const sagging = solved([source('BAT', 3.5, 2), regulator('BAT', 'OUT'), resistor('OUT', G, 33)]);
		assert.deepStrictEqual([to(sagging.volts.get('BAT')), to(sagging.volts.get('OUT')), to(sagging.amps[1]), sagging.modes[1]], [3.30225, 3.26107, 0.0988204, 'dropout']);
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

	test('a light of its family\'s curve carries what the line of the piece that holds its current gives, worked out by hand (D170, D173)', () => {
		const white = (a: string, k: string): BaseHalfBoardDcElement => ({ is: 'light', a, k, curve: baseHalfBoardLightCurve(3.3) });
		const redCurve = (a: string, k: string): BaseHalfBoardDcElement => ({ is: 'light', a, k, curve: baseHalfBoardLightCurve(2) });
		// A white light's law: 3.3 + 0.18 log10(i / 20 mA) + 26 (i - 20 mA). At 3 mA 3.3 + 0.18 log10(0.15) - 0.442 = 2.70970 V, at 4 mA
		// 3.3 + 0.18 log10(0.2) - 0.416 = 2.75819 V: a line of 48.489 ohms. From 3 V through 74 ohms, a pin's 35 and 39,
		// 3 - 74 i = 2.70970 + 48.489 (i - 3 mA), so i = 0.435770 / 122.489 = 3.55763 mA, on the piece from 3 to 4 mA.
		const three = solved([source('V', 3), resistor('V', 'A', 74), white('A', G)]);
		assert.deepStrictEqual([to(three.amps[2]), three.modes[2], to(three.volts.get('A'), 5)], [0.00355763, baseHalfBoardLightCurve(3.3).findIndex(([, amps]) => amps === 0.003), 2.7367]);
		// From 3.3 V through 72.5 ohms, on the piece from 5 mA (2.80163 V) to 7 mA (2.87993 V), 39.152 ohms: 0.694128 / 111.652 = 6.21692 mA.
		assert.deepStrictEqual(to(solved([source('V', 3.3), resistor('V', 'A', 72.5), white('A', G)]).amps[2]), 0.00621692);
		// A red light from 5 V through 355 ohms, between 7 mA (1.86341 V) and 10 mA (1.89990 V), 12.163 ohms: 3.22173 / 367.163 = 8.77467 mA.
		assert.deepStrictEqual(to(solved([source('V', 5), resistor('V', 'A', 355), redCurve('A', G)]).amps[2]), 0.00877467);
		// Below 1.94 V, where the line of its first piece reaches no current, a white light conducts nothing; at 2.4 V through 74 ohms it
		// carries 133 uA.
		const low = solved([source('V', 2.4), resistor('V', 'A', 74), white('A', G)]);
		assert.deepStrictEqual([to(low.amps[2], 3), solved([source('V', 1.9), resistor('V', 'A', 74), white('A', G)]).amps[2]], [0.000133, 0]);
		// The piece of the solution is the same from any guess: off, the lowest, the highest.
		for (const guess of ['off', 0, 41] as BaseHalfBoardDcMode[]) {
			const again = solveBaseHalfBoardDc([source('V', 3), resistor('V', 'A', 74), white('A', G)], { guess: ['on', 'on', guess] }).solution!;
			assert.deepStrictEqual([again.amps, again.modes], [three.amps, three.modes]);
		}
	});

	test('a solve of many lights of each family on resistors from several voltages comes to rest within its rounds, and from every guess to one answer', () => {
		// A chain of numbers that gives the same circuits each run.
		let seed = 7;
		const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
		const families = [1.2, 2, 2.1, 2.2, 3.3, 3.4];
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

	test('a solve of regulators in and out of dropout, one feeding another, with lights on their outputs, comes to rest within its rounds, and from every guess to one answer (D173)', () => {
		let seed = 11;
		const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
		const families = [1.2, 2, 2.2, 3.3];
		for (let circuit = 0; circuit < 60; circuit++) {
			// A battery with an inside resistance, and one regulator or two, the second fed by the first; each output has a load.
			const elements: BaseHalfBoardDcElement[] = [source('BAT', 2.5 + next() * 3, next() * 3)];
			const regulators = 1 + Math.floor(next() * 2);
			for (let index = 0; index < regulators; index++) {
				elements.push({ is: 'regulator', vin: index === 0 ? 'BAT' : 'OUT0', gnd: G, vout: `OUT${index}`, volts: 1.8 + next() * 1.5, dropoutVolts: 0, dropoutOhms: next() < 0.2 ? 0 : next() * 2, quiescent: next() * 0.0001 });
				elements.push(resistor(`OUT${index}`, G, 5 + next() * 500));
			}
			const lights = 1 + Math.floor(next() * 4);
			for (let light = 0; light < lights; light++) {
				const from = ['BAT', 'OUT0', `OUT${regulators - 1}`][Math.floor(next() * 3)];
				elements.push(resistor(from, `A${light}`, 1 + next() * 500));
				elements.push({ is: 'light', a: `A${light}`, k: G, curve: baseHalfBoardLightCurve(families[Math.floor(next() * families.length)]) });
			}
			const answer = solved(elements);
			const pieces = elements.filter(element => element.is === 'light' || element.is === 'regulator').length;
			assert.ok(answer.rounds <= 4 * pieces + 8, `circuit ${circuit}: ${answer.rounds} rounds`);
			for (let trial = 0; trial < 5; trial++) {
				const guess = elements.map((element): BaseHalfBoardDcMode => element.is === 'light' ? (next() < 0.3 ? 'off' : Math.floor(next() * 42))
					: element.is === 'regulator' ? (['regulating', 'dropout', 'off'] as const)[Math.floor(next() * 3)] : 'on');
				const again = solveBaseHalfBoardDc(elements, { guess });
				assert.deepStrictEqual(again.problem, undefined, `circuit ${circuit}, guess ${guess.join()}`);
				assert.deepStrictEqual([again.solution!.amps.map(amps => to(amps, 9)), again.solution!.modes], [answer.amps.map(amps => to(amps, 9)), answer.modes], `circuit ${circuit}, guess ${guess.join()}`);
			}
		}
	});

	test('a solve by the plans of its structures gives each answer to the last bit of a solve of its own, while a source of its own changes its voltage, and a plan is taken only for elements of its structure (D192)', () => {
		let seed = 17;
		const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
		const families = [1.2, 2, 2.2, 3.3];
		const plans = new BaseHalfBoardDcPlans();
		const nodes = [G, 'BAT', 'OUT', 'M', 'N', 'A0', 'A1', 'A2', 'A3', 'NONE'];
		const answer = (result: ReturnType<typeof solveBaseHalfBoardDc>) => result.solution
			? { amps: result.solution.amps, modes: result.solution.modes, volts: nodes.map(node => result.solution!.volts.get(node)), rounds: result.solution.rounds }
			: { problem: result.problem };
		for (let circuit = 0; circuit < 40; circuit++) {
			// A battery with an inside resistance, a regulator, lights from both, and a motor's winding through a bridge's
			// switches: its turning is a source of its own, whose voltage changes from one solve to the next as in a run.
			const battery = 4 + next() * 3, inside = next() * 2;
			const regulator = { volts: 2.5 + next() * 1.5, dropoutVolts: 0, dropoutOhms: next() * 2, quiescent: next() * 0.0001 };
			const winding = 2 + next() * 10, bridge = next() * 2;
			const lights = Array.from({ length: 1 + Math.floor(next() * 4) }, () => ({ from: next() < 0.5 ? 'BAT' : 'OUT', ohms: 20 + next() * 500, curve: baseHalfBoardLightCurve(families[Math.floor(next() * families.length)]) }));
			const elements = (turning: number): BaseHalfBoardDcElement[] => [
				source('BAT', battery, inside),
				{ is: 'regulator', vin: 'BAT', gnd: G, vout: 'OUT', ...regulator },
				resistor('OUT', G, 200),
				resistor('BAT', 'M', bridge),
				{ is: 'source', plus: 'M', minus: 'N', volts: turning, ohms: winding },
				resistor('N', G, bridge),
				...lights.flatMap(({ from, ohms, curve }, light): BaseHalfBoardDcElement[] => [resistor(from, `A${light}`, ohms), { is: 'light', a: `A${light}`, k: G, curve }])
			];
			for (let step = 0; step < 30; step++) {
				const turning = battery * (step / 30) * (0.9 + next() * 0.2);
				const own = solveBaseHalfBoardDc(elements(turning));
				const planned = solveBaseHalfBoardDc(elements(turning), { plans, shape: `circuit ${circuit}` });
				assert.deepStrictEqual(answer(planned), answer(own), `circuit ${circuit}, step ${step}`);
				assert.strictEqual(planned.solution?.plan !== undefined, own.solution !== undefined);
			}
			// Under one shape, another structure: the plan of the first is not taken, and the answer is its own.
			const other = [...elements(1), resistor('A0', G, 1000)];
			assert.deepStrictEqual(answer(solveBaseHalfBoardDc(other, { plans, shape: `circuit ${circuit}` })), answer(solveBaseHalfBoardDc(other)), `circuit ${circuit}, another structure`);
		}
	});

	test('a regulator with an enable gives nothing while its enable is below its level or no source reaches it, and gives once it is above', () => {
		const enabled = (node: string, volts = 1.5): BaseHalfBoardDcElement => ({ is: 'regulator', vin: 'VIN', gnd: G, vout: 'OUT', volts: 3.3, dropoutVolts: 0, dropoutOhms: 0.25 / 0.6, quiescent: 0.000055, enable: { node, volts } });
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

	test('lights in a row carry one current, though nothing reaches the nodes between them while they are dark (D232)', () => {
		// Two reds of 1.8 V and 10 ohms behind 330 ohms on 5 V: (5 - 3.6) / (330 + 20) = 4 mA, and the middle node at 1.8 + 0.04 V.
		// Both were left dark, the node between them having no voltage to hold against their first points'.
		const two = solved([source('VCC', 5), resistor('VCC', 'A', 330), red('A', 'MID'), red('MID', G)]);
		assert.deepStrictEqual([two.amps.map(value => to(value)), to(two.volts.get('MID')), two.modes.slice(2)], [[0.004, 0.004, 0.004, 0.004], 1.84, [0, 0]]);
		// Three: (12 - 5.4) / (330 + 30) = 18.3333 mA; and with the resistor between the lights it is the same.
		const three = solved([source('VCC', 12), resistor('VCC', 'A', 330), red('A', 'B'), red('B', 'C'), red('C', G)]);
		assert.deepStrictEqual(three.amps.map(value => to(value)), [0.0183333, 0.0183333, 0.0183333, 0.0183333, 0.0183333]);
		const between = solved([source('VCC', 12), red('VCC', 'B'), resistor('B', 'C', 330), red('C', 'D'), red('D', G)]);
		assert.deepStrictEqual(between.amps.map(value => to(value)), [0.0183333, 0.0183333, 0.0183333, 0.0183333, 0.0183333]);
		// From any guess to the one answer.
		for (const guess of [['on', 'on', 'off', 'off'], ['on', 'on', 0, 'off'], ['on', 'on', 'off', 0], ['on', 'on', 0, 0]] as BaseHalfBoardDcMode[][]) {
			const result = solveBaseHalfBoardDc([source('VCC', 5), resistor('VCC', 'A', 330), red('A', 'MID'), red('MID', G)], { guess });
			assert.deepStrictEqual(result.solution?.amps.map(value => to(value)), [0.004, 0.004, 0.004, 0.004], JSON.stringify(guess));
		}
	});

	test('lights in a row that their supply cannot light, or that face each other, stay dark and carry nothing (D232)', () => {
		// Two reds on 3.3 V: their first points are 3.6 V together.
		const low = solved([source('VCC', 3.3), resistor('VCC', 'A', 330), red('A', 'MID'), red('MID', G)]);
		assert.deepStrictEqual([low.amps.map(value => Math.abs(value) < 1e-12), low.volts.get('A')], [[true, true, true, true], 3.3]);
		// Face to face, and back to back: one of the two is the wrong way round whichever way the supply is.
		const facing = solved([source('VCC', 5), resistor('VCC', 'A', 330), red('A', 'MID'), red(G, 'MID')]);
		const backs = solved([source('VCC', 5), resistor('VCC', 'A', 330), red('MID', 'A'), red('MID', G)]);
		assert.deepStrictEqual([facing.amps.map(value => Math.abs(value) < 1e-12), backs.amps.map(value => Math.abs(value) < 1e-12)], [[true, true, true, true], [true, true, true, true]]);
		// A light on two nodes that nothing reaches is dark, as before: no way leads through it from a node that is reached.
		const lone = solved([source('VCC', 5), resistor('VCC', G, 1000), red('X', 'Y'), red('Y', 'Z')]);
		assert.deepStrictEqual([lone.amps.slice(2), lone.modes.slice(2), lone.volts.has('Y')], [[0, 0], ['off', 'off'], false]);
	});

	test('criterion 160: a supply holds its pins over its own pin at 0 V, and a current goes between two supplies only round a loop that joins them (D234)', () => {
		/** A battery: its plus over its own minus, which the voltages of its island are over. */
		const battery = (plus: string, minus: string, volts: number): BaseHalfBoardDcElement => ({ is: 'source', plus, minus, volts, ohms: 0, reference: true });
		const loads = [battery('A', 'A0', 5), resistor('A', 'A0', 1000), battery('B', 'B0', 9), resistor('B', 'B0', 1000)];
		// Two batteries that nothing joins: each carries its own load, 5 mA and 9 mA, each island over its own 0 V, and no voltage
		// is between the two.
		const apart = solved(loads);
		assert.deepStrictEqual([to(apart.amps[1]), to(apart.amps[3]), apart.volts.get('A'), apart.volts.get('B'), apart.volts.get('B0'), apart.volts.same('A', 'A0'), apart.volts.same('A', 'B'), baseHalfBoardDcOver(apart.volts, 'B', 'A0')], [0.005, 0.009, 5, 9, 0, true, false, undefined]);
		// A resistor from A's 5 V to B's 0 V alone joins them: nothing brings its current back, so it carries none, and B's 0 V is
		// at A's 5 V, B's 9 V at 14 V.
		const one = solved([...loads, resistor('A', 'B0', 100)]);
		assert.deepStrictEqual([one.amps[4], one.volts.same('A', 'B'), baseHalfBoardDcOver(one.volts, 'B0', 'A0'), baseHalfBoardDcOver(one.volts, 'B', 'A0')], [0, true, 5, 14]);
		// A second from B's 9 V to A's 0 V closes a loop of 14 V through 200 ohms: 70 mA in both, B's 0 V at -2 V over A's.
		const loop = solved([...loads, resistor('A', 'B0', 100), resistor('B', 'A0', 100)]);
		assert.deepStrictEqual([to(loop.amps[4]), to(loop.amps[5]), to(baseHalfBoardDcOver(loop.volts, 'B0', 'A0')), to(baseHalfBoardDcOver(loop.volts, 'B', 'A0'))], [0.07, 0.07, -2, 7]);
		// A light that alone would join them stays dark and carries nothing; with the way back it is lit, by 14 V less its 1.8 V
		// over its 10 ohms and the resistor's 100: 110.909 mA, on its line beyond its last point.
		const dark = solved([...loads, red('A', 'B0')]);
		assert.deepStrictEqual([dark.amps[4], dark.modes[4]], [0, 'off']);
		const lit = solved([...loads, red('A', 'B0'), resistor('B', 'A0', 100)]);
		assert.deepStrictEqual([to(lit.amps[4]), lit.modes[4]], [0.110909, 0]);
	});
});
