/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfBoardPartFigures, BaseHalfBoardPinState, solveBaseHalfBoardCircuit } from '../../common/basehalfBoardCircuit.js';
import { BaseHalfBoardCurrents } from '../../common/basehalfBoardCurrents.js';
import { BaseHalfBoardJunctions, baseHalfBoardThermalImpedance } from '../../common/basehalfBoardJunction.js';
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

	test('a start of 2.29 W for 30 ms in a sot223 of 100 degrees a watt warms it to 52.5 degrees, where the steady law found it over its 1 W', () => {
		// The doubtful finding of a real failure's run: an LM317 at a motor's start. Its terms of 1 ms and 3 ms reach their shares, those
		// of 0.1 and 0.3 s a quarter and a tenth of theirs: 25 + 2.29 x 100 x 0.1203 = 52.5 degrees; at 0.23 W after, it settles toward
		// 25 + 23 = 48 and is at 43.6 after 100 s.
		const junctions = new BaseHalfBoardJunctions(new Map([['U3', { thermal: 100, network: network('sot223'), junction: 125 }]]), 25);
		assert.strictEqual(junctions.follow('U3', 2.29, 0.03), undefined);
		assert.strictEqual(Number(junctions.celsius('U3').toFixed(1)), 52.5);
		assert.strictEqual(junctions.follow('U3', 0.23, 100.03), undefined);
		assert.strictEqual(Number(junctions.celsius('U3').toFixed(1)), 43.6);
		// What lasts past the end is its last second's 0.23 W, which puts it at 48 degrees: nothing to foresee.
		assert.deepStrictEqual(junctions.lasting('U3'), { watts: 0.23, after: undefined });
		// Run for 0.5 s, the mean of all of it, (2.29 x 0.03 + 0.23 x 0.47) / 0.5 = 0.3536 W, which lasting puts it at 60.4 degrees.
		const short = new BaseHalfBoardJunctions(new Map([['U3', { thermal: 100, network: network('sot223'), junction: 125 }]]), 25);
		short.follow('U3', 2.29, 0.03);
		short.follow('U3', 0.23, 0.5);
		assert.deepStrictEqual([Number(short.lasting('U3')!.watts.toFixed(4)), short.lasting('U3')!.after], [0.3536, undefined]);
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
		// junction at 25 + 2.393 x 90 = 240 degrees: it passes 125 where its network reaches 100 / 215.4 = 0.4643, at 3.510919 s.
		const hot = atMoments(15, [0, 10]);
		assert.deepStrictEqual(hot.found.map(finding => [finding.kind, finding.where]), [['over rating', 'U1']]);
		assert.strictEqual(hot.found[0].message, 'U1\'s junction passes the 125 °C it takes at 3.510919 s: it turns 2.39 W into heat, which in time puts it at 240 °C with 25 °C around it, through the 90 °C/W its "watts" give to the air. A lower input, less current, or a regulator that switches keeps it cool.');
		// Nothing turns it off in this run: at 10 s its junction is at 25 + 215.4 x 0.572 = 148 degrees.
		assert.strictEqual(hot.currents.report(10).parts?.['U1'].junction, 148);
		// Run for a second only, it is not over in the run: its junction is at 25 + 2.393 x 90 x 0.398 = 111 degrees. The heat of its
		// last second, 2.39 W, takes it past 125 degrees 3.510919 - 1 = 2.510919 s later if it lasts: over its rating at the end.
		const short = atMoments(15, [0, 1]);
		const ended = short.currents.ended(1);
		assert.deepStrictEqual([short.found, ended.map(finding => finding.message), short.currents.report(1).parts?.['U1'].junction], [[], [
			'U1\'s junction is at 111 \u00b0C at the end of the run, 1 s, and passes the 125 \u00b0C it takes 2.510919 s later if the 2.39 W it turned into heat on average over its last second lasts, which in time puts it at 240 \u00b0C with 25 \u00b0C around it, through the 90 \u00b0C/W its "watts" give to the air. A lower input, less current, or a regulator that switches keeps it cool.'
		], 111]);
		// Over 47 ohms, 0.805 W, it settles toward 97.4 degrees, and is at 66.4 after 10 s.
		const cool = atMoments(47, [0, 10]);
		assert.deepStrictEqual([cool.found, cool.currents.ended(10), cool.currents.report(10).parts?.['U1'].junction], [[], [], 66.4]);
	});
});
