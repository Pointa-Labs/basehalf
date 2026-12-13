/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfBoardPartFigures, BaseHalfBoardPinState, solveBaseHalfBoardCircuit } from '../../common/basehalfBoardCircuit.js';
import { BaseHalfBoardCurrents } from '../../common/basehalfBoardCurrents.js';
import { BaseHalfBoardJunctions, baseHalfBoardTerms, baseHalfBoardThermalImpedance } from '../../common/basehalfBoardJunction.js';
import { BASEHALF_BOARD_PACKAGE_NETWORKS } from '../../common/basehalfBoardRatings.js';
import { circuitOf } from './basehalfBoardTestPlayed.js';

/**
 * A regulator's junction follows its heat over time (docs/specs/board-running.md,
 * "A regulator's heat over time", D241): its package's transient thermal
 * impedance as terms of a time and a share of its resistance to the air, each
 * term's rise following the heat by its closed form, and the junction above
 * its most from the time it passes it, not from the first moment its heat is
 * above what it takes for good.
 */
suite('BaseHalf boards: a regulator\'s junction follows its heat over time (D241)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const network = (name: string) => BASEHALF_BOARD_PACKAGE_NETWORKS.find(([each]) => each === name)![1];

	test('a term rises toward its share of the heat by its time, and the junction passes its most when the sum reaches it', () => {
		// One term of 2 s, 50 degrees a watt, 3 W: 150 (1 - e^(-t/2)) above 25 degrees passes 100 at t = 2 ln 3 = 2.197225 s.
		const junctions = new BaseHalfBoardJunctions(new Map([['U1', { thermal: 50, network: [[2, 1]], junction: 125 }]]), 25);
		assert.strictEqual(junctions.follow('U1', 3, 1), undefined);
		assert.strictEqual(Number(junctions.celsius('U1').toFixed(6)), Number((25 + 150 * (1 - Math.exp(-0.5))).toFixed(6)));
		assert.strictEqual(Number(junctions.follow('U1', 3, 5)!.toFixed(6)), Number((2 * Math.log(3)).toFixed(6)));
		// It cools by the same law with no heat: 150 (1 - e^-2.5) e^(-10/2) above the air at 15 s.
		junctions.follow('U1', 0, 15);
		assert.strictEqual(Number(junctions.celsius('U1').toFixed(6)), Number((25 + 150 * (1 - Math.exp(-2.5)) * Math.exp(-5)).toFixed(6)));
		assert.deepStrictEqual(junctions.most('U1'), { celsius: 25 + 150 * (1 - Math.exp(-2.5)), at: 5, watts: 3 });
	});

	test('each package\'s network meets the curve it was fitted to: the sot223\'s, the FZT851\'s single pulse on 2 oz copper', () => {
		// Diodes Incorporated's DS33174 Rev. 7-2, p. 3: about 1.7, 3.8, 8.2, 16.7, 24, 34, and 41 degrees a watt at 1 ms to 1000 s,
		// against its 42 to the air: each within 0.02 of 42.
		const sot223 = { thermal: 42, network: network('sot223'), junction: 150 };
		[1.7, 3.8, 8.2, 16.7, 24, 34, 41].forEach((reading, decade) => {
			const z = baseHalfBoardThermalImpedance(sot223, 10 ** (decade - 3));
			assert.ok(Math.abs(z - reading) <= 0.02 * 42, `${10 ** (decade - 3)} s: ${z} against ${reading}`);
		});
		for (const [name, terms] of BASEHALF_BOARD_PACKAGE_NETWORKS) {
			assert.strictEqual(Number(terms.reduce((sum, [, share]) => sum + share, 0).toFixed(9)), 1, name);
		}
	});

	test('a start of 2.29 W for 30 ms in a sot223 of 100 degrees a watt warms it to 36.6 degrees, where the steady law found it over its 1 W', () => {
		// The doubtful finding of a real failure's run: an LM317 at a motor's start. Its terms are the FZT851's, shares of its 42 degrees
		// a watt, and the 58 more of this board are its slowest's, of 300 s: 2.1 and 1.092 of 1 ms and 3 ms at theirs, 3.738 x 0.259 and
		// 8.988 x 0.0952 of 0.1 and 0.3 s, 0.041 of the slow ones: 5.058 degrees a watt, 25 + 2.29 x 5.058 = 36.6 degrees. At 0.23 W
		// after, it settles toward 25 + 23 = 48 by its slowest term, and is at 36.6 after 100 s.
		const junctions = new BaseHalfBoardJunctions(new Map([['U3', { thermal: 100, network: network('sot223'), curve: 42, junction: 125 }]]), 25);
		assert.strictEqual(junctions.follow('U3', 2.29, 0.03), undefined);
		assert.strictEqual(Number(junctions.celsius('U3').toFixed(1)), 36.6);
		assert.strictEqual(junctions.follow('U3', 0.23, 100.03), undefined);
		assert.strictEqual(Number(junctions.celsius('U3').toFixed(1)), 36.6);
		// Its mean over all it was followed, (2.29 x 0.03 + 0.23 x 100) / 100.03 = 0.2306 W, which held for good puts it at 48.1 degrees.
		assert.deepStrictEqual([Number(junctions.mean('U3')!.watts.toFixed(4)), Number(junctions.mean('U3')!.celsius.toFixed(1))], [0.2306, 48.1]);
	});

	test('a part\'s terms are its curve\'s part\'s, and its board\'s difference is the slowest\'s', () => {
		// A sot223 of 100 degrees a watt given 10 W for 50 ms: the FZT851's own terms, 6.11 degrees a watt by then, put it at 86.1 degrees,
		// where its board's copper cannot matter yet; scaled whole to 100 they made it 170.
		const sot223 = { thermal: 100, network: network('sot223'), curve: 42, junction: 125 };
		assert.strictEqual(Number((25 + 10 * baseHalfBoardThermalImpedance(sot223, 0.05)).toFixed(1)), 86.1);
		assert.strictEqual(Number(baseHalfBoardThermalImpedance(sot223, 1e6).toFixed(9)), 100);
		// A TO-220 whose "watts" of 15 give it 6.67 degrees a watt, on a heat sink: the BTA16's terms of its 60 to the air are taken from
		// the slowest on, its 56.28 of 50 s down to 2.947, so that they sum to 6.67: 0.72 + 0.3 + 1.2 + 1.5 x 0.632 + 2.947 x 0.0198 = 3.23
		// degrees a watt at 1 s, not 0.48.
		const to220 = { thermal: 100 / 15, network: network('to220'), curve: 60, junction: 125 };
		assert.deepStrictEqual(baseHalfBoardTerms(to220).map(([seconds, ohms]) => [seconds, Number(ohms.toFixed(3))]), [[0.001, 0.72], [0.01, 0.3], [0.1, 1.2], [1, 1.5], [50, 2.947]]);
		assert.strictEqual(Number(baseHalfBoardThermalImpedance(to220, 1).toFixed(2)), 3.23);
		// Where its own is below even the faster terms, 2 degrees a watt, those are taken too: the 50 s and 1 s terms to none, the 0.1 s
		// one to 2 - 1.02 = 0.98.
		assert.deepStrictEqual(baseHalfBoardTerms({ ...to220, thermal: 2 }).map(([, ohms]) => Number(ohms.toFixed(3))), [0.72, 0.3, 0.98, 0, 0]);
	});

	/** 12 V into a regulator of 5 V in a sot223 of 90 degrees a watt, an AMS1117's on its board (its data sheet, p. 2), into a load. */
	const board = (ohms: number) => {
		const circuit = circuitOf({
			J1: [{ is: 'supply', volts: new Map([['V', 12], ['GND', 0]]) }, { V: '12V', GND: 'GND' }],
			U1: [{ is: 'regulator', volts: 5 }, { VIN: '12V', GND: 'GND', VOUT: '5V' }],
			R1: [{ is: 'resistor' }, { 1: '5V', 2: 'GND' }]
		}, { R1: { ohms } });
		(circuit.electrical!.parts as Map<string, BaseHalfBoardPartFigures>).set('U1', {
			is: 'regulator', dropout: 1.1, dropoutLeast: 1.1, amps: 1, rated: 1, quiescent: 0.005, thermal: 90, junction: 125, package: undefined, network: network('sot223'), networkOf: 'sot223'
		});
		return circuit;
	};
	const atMoments = (ohms: number, times: readonly number[]) => {
		const circuit = board(ohms);
		const currents = new BaseHalfBoardCurrents(circuit, circuit.electrical!, { chip: undefined, quiet: new Set() });
		const levels = solveBaseHalfBoardCircuit(circuit, new Map<string, BaseHalfBoardPinState>(), new Set());
		const found = times.flatMap(at => currents.enter(at, undefined, new Map(), new Set(), levels));
		return { currents, found };
	};

	test('a regulator above the heat it takes for good is over its rating when its junction passes its most, not at once', () => {
		// 5 V over 15 ohms is 333 mA, and 12 V less 5 V at it with its 5 mA of its own at 12 V is 2.393 W, which in time would put its
		// junction at 25 + 2.393 x 90 = 240 degrees. Its terms are the FZT851's of its 42 degrees a watt, its board's 48 more at the
		// slowest, of 300 s: it passes 125 where they reach 100 / 2.393 = 41.78 degrees a watt, worked by hand at 63.205824 s.
		const hot = atMoments(15, [0, 100]);
		assert.deepStrictEqual(hot.found.map(finding => [finding.kind, finding.where]), [['over rating', 'U1']]);
		assert.strictEqual(hot.found[0].message, 'U1\'s junction passes the 125 °C it takes at 63.205824 s: it turns 2.39 W into heat, which in time puts it at 240 °C with 25 °C around it, through the 90 °C/W its "watts" give to the air. A lower input, less current, or a regulator that switches keeps it cool.');
		// Nothing turns it off in this run: at 100 s its junction is at 25 + 2.393 x 47.58 = 139 degrees.
		assert.strictEqual(hot.currents.report(100).parts?.['U1'].junction, 139);
		// Run for a second only, it is not over in the run, at 25 + 2.393 x 16.88 = 65.4 degrees: what its mean heat over the run would do
		// held for good is said beside it, as what it assumes, and found nothing.
		const short = atMoments(15, [0, 1]);
		const ended = short.currents.ended(1);
		assert.deepStrictEqual([short.found, ended, short.currents.report(1).parts?.['U1'].junction, short.currents.report(1).parts?.['U1'].note], [[], [], 65.4,
			'It turned 2.39 W into heat on average over the run, which held for good would put its junction at 240 \u00b0C with 25 \u00b0C around it, through the 90 \u00b0C/W its "watts" give to the air, past the 125 \u00b0C it takes: in the run, 1 s, it was at 65.4 \u00b0C at most.'
		]);
		// Over 47 ohms, 0.805 W, it settles toward 97.4 degrees, and is at 45.6 after 10 s.
		const cool = atMoments(47, [0, 10]);
		assert.deepStrictEqual([cool.found, cool.currents.ended(10), cool.currents.report(10).parts?.['U1'].junction], [[], [], 45.6]);
	});

	test('a junction goes where it goes whatever moments the run has: a start into a capacitor, with and without a moment each millisecond', () => {
		// 4.7 mF through 0.5 ohms on its output: 10 A at first, 70 W of heat, falling by 2.35 ms. Followed in pieces, each at its own
		// heat, a run whose only moment is its end and one with a moment each millisecond, as a motor makes, find the same.
		const capacitor = (times: readonly number[]) => {
			const circuit = circuitOf({
				J1: [{ is: 'supply', volts: new Map([['V', 12], ['GND', 0]]) }, { V: '12V', GND: 'GND' }],
				U1: [{ is: 'regulator', volts: 5 }, { VIN: '12V', GND: 'GND', VOUT: '5V' }],
				R1: [{ is: 'resistor' }, { 1: '5V', 2: 'GND' }],
				C1: [{ is: 'capacitor', farads: 0.0047, ohms: 0.5 }, { 1: '5V', 2: 'GND' }]
			}, { R1: { ohms: 47 } });
			(circuit.electrical!.parts as Map<string, BaseHalfBoardPartFigures>).set('U1', {
				is: 'regulator', dropout: 1.1, dropoutLeast: 1.1, amps: 1, rated: 1, quiescent: 0.005, thermal: 90, junction: 125, package: undefined, network: network('sot223'), networkOf: 'sot223'
			});
			const currents = new BaseHalfBoardCurrents(circuit, circuit.electrical!, { chip: undefined, quiet: new Set() });
			const levels = solveBaseHalfBoardCircuit(circuit, new Map<string, BaseHalfBoardPinState>(), new Set());
			const found = times.flatMap(at => currents.enter(at, undefined, new Map(), new Set(), levels));
			found.push(...currents.ended(0.1));
			return [found.map(finding => [finding.kind, finding.where]), currents.report(0.1).parts?.['U1'].junction];
		};
		// Held at its mean over the run's 0.1 s, the start's 0.16 J would have warmed it a few degrees and found nothing; followed by
		// the closed form of its heat (D256) it passes 125 degrees within its first 1.2 ms and is at 133 at its hottest, in both, as a
		// fine stepping of its law finds it: 132.80 at 1.75 ms. Followed in pieces, each held at its mean heat, it was 135.
		const sparse = capacitor([0]);
		const dense = capacitor(Array.from({ length: 100 }, (_, index) => index / 1000));
		assert.deepStrictEqual([sparse, dense], [[[['over rating', 'U1']], 133], [[['over rating', 'U1']], 133]]);
	});
});
