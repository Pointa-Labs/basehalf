/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfBoardExponentialsBuilder, IBaseHalfBoardExponentials, baseHalfBoardExponentialsAt, baseHalfBoardExponentialsBound, baseHalfBoardExponentialsIntegral, baseHalfBoardExponentialsLagged, baseHalfBoardExponentialsProduct } from '../../common/basehalfBoardExponentials.js';
import { BaseHalfBoardJunctions } from '../../common/basehalfBoardJunction.js';

/**
 * A state's quantities as sums of exponentials (D256): their values, products,
 * integrals, and answers through a lag are the closed forms, here held to
 * the same sums worked out by many small steps; and a junction followed by
 * them stands where it stands however often it is followed.
 */
suite('BaseHalf boards: a state\'s heat by its closed form (D256)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	/** A ringing pair and a decay toward a constant, as a winding and a capacitor give across a resistor. */
	const volts = (): IBaseHalfBoardExponentials => {
		const sum = new BaseHalfBoardExponentialsBuilder(4.2);
		sum.add(-3.1, 0.7, -900, 12000);
		sum.add(0.25, -0.4, -1500, 0);
		return sum.build();
	};

	/** Simpson's rule on a million pieces. */
	const integral = (f: (t: number) => number, a: number, b: number) => {
		const pieces = 1_000_000, step = (b - a) / pieces;
		let sum = f(a) + f(b);
		for (let piece = 1; piece < pieces; piece++) {
			sum += f(a + piece * step) * (piece % 2 === 1 ? 4 : 2);
		}
		return sum * step / 3;
	};

	test('a product is the product of the values, at each time', () => {
		const v = volts();
		const square = baseHalfBoardExponentialsProduct(v, v);
		for (const t of [0, 1e-5, 3.3e-4, 2e-3]) {
			const value = baseHalfBoardExponentialsAt(v, t);
			assert.ok(Math.abs(baseHalfBoardExponentialsAt(square, t) - value * value) <= 1e-12 * Math.max(1, value * value), `at ${t}`);
		}
	});

	test('an integral and an answer through a lag are their sums by small steps', function () {
		// 18 sums of a million pieces, which take more than the two seconds a test has.
		this.timeout(20_000);
		const v = volts();
		const watts = baseHalfBoardExponentialsProduct(v, v);
		const f = (t: number) => baseHalfBoardExponentialsAt(watts, t);
		for (const [a, b] of [[0, 1e-3], [2e-4, 7e-4], [1e-3, 1.0001e-3]]) {
			const exact = baseHalfBoardExponentialsIntegral(watts, a, b);
			assert.ok(Math.abs(exact - integral(f, a, b)) <= 1e-11 * Math.abs(exact), `integral over ${a}..${b}`);
			for (const tau of [1e-7, 1e-5, 1e-4, 2.5e-3, 3]) {
				const lagged = baseHalfBoardExponentialsLagged(watts, tau, a, b);
				const stepped = integral(s => f(s) * Math.exp(-(b - s) / tau) / tau, a, b);
				assert.ok(Math.abs(lagged - stepped) <= 1e-10 * Math.max(Math.abs(lagged), 1e-300), `lag of ${tau} over ${a}..${b}: ${lagged} against ${stepped}`);
			}
		}
	});

	test('a bound holds the size over a span', () => {
		const v = volts();
		const bound = baseHalfBoardExponentialsBound(v, 1e-4, 5e-4);
		for (let t = 1e-4; t <= 5e-4; t += 1e-6) {
			assert.ok(Math.abs(baseHalfBoardExponentialsAt(v, t)) <= bound);
		}
	});

	test('a junction followed by its closed form stands where it stands however often it is followed, and passes its most where the sum first reaches it', () => {
		const figures = new Map([['R1', { thermal: 400, network: [[1e-3, 0.2], [0.05, 0.3], [2, 0.5]] as [number, number][], junction: 155 }]]);
		const v = volts();
		const watts = new BaseHalfBoardExponentialsBuilder();
		watts.addScaled(baseHalfBoardExponentialsProduct(v, v), 1 / 10);
		const heat = watts.build();
		const once = new BaseHalfBoardJunctions(figures, 70);
		const often = new BaseHalfBoardJunctions(figures, 70);
		once.followExactly('R1', heat, 0, 0.02);
		for (let at = 1e-4; at < 0.02 - 1e-9; at += 1e-4) {
			often.followExactly('R1', heat, 0, at);
		}
		often.followExactly('R1', heat, 0, 0.02);
		assert.ok(Math.abs(once.celsius('R1') - often.celsius('R1')) <= 1e-9, `${once.celsius('R1')} against ${often.celsius('R1')}`);
		assert.ok(Math.abs(once.mean('R1')!.watts - often.mean('R1')!.watts) <= 1e-12 * once.mean('R1')!.watts);

		// Heat that drives it over its most: the first time is where many small steps of the same law first reach it.
		const hot = new BaseHalfBoardExponentialsBuilder();
		hot.addScaled(heat, 40);
		const burning = hot.build();
		const junction = new BaseHalfBoardJunctions(figures, 70);
		const passed = junction.followExactly('R1', burning, 0, 0.02)!.passed!;
		const step = 1e-7;
		const rises = [0, 0, 0];
		let reached: number | undefined;
		for (let t = 0; t < 0.02 && reached === undefined; t += step) {
			const w = baseHalfBoardExponentialsAt(burning, t + step / 2);
			figures.get('R1')!.network.forEach(([seconds, share], term) => {
				const ohms = share * 400;
				rises[term] = ohms * w + (rises[term] - ohms * w) * Math.exp(-step / seconds);
			});
			if (rises[0] + rises[1] + rises[2] > 85) {
				reached = t + step;
			}
		}
		assert.ok(reached !== undefined && Math.abs(passed - reached) <= 2 * step, `${passed} against ${reached}`);
	});

	test('a network whose times run from 0.1 microseconds to 10 seconds, as a film\'s, is followed over spans far longer than its shortest', () => {
		const ohms = [[1e-7, 1.53], [1e-5, 2.89], [3e-5, 1.955], [1e-3, 15.3], [3e-3, 49.555], [0.1, 202.725], [0.3, 143.735], [3, 246.16], [10, 186.15]];
		const thermal = ohms.reduce((sum, [, share]) => sum + share, 0);
		const figures = new Map([['R1', { thermal, network: ohms.map(([seconds, share]) => [seconds, share / thermal]) as [number, number][], junction: 155 }]]);
		const v = volts();
		const watts = new BaseHalfBoardExponentialsBuilder();
		watts.addScaled(baseHalfBoardExponentialsProduct(v, v), 1 / 1000);
		const heat = watts.build();
		const junction = new BaseHalfBoardJunctions(figures, 25);
		for (let at = 1e-3; at < 0.02 + 1e-9; at += 1e-3) {
			junction.followExactly('R1', heat, 0, at);
			assert.ok(Number.isFinite(junction.celsius('R1')), `at ${at}`);
		}
		// Small steps, each term moved exactly by the heat of the step's middle: by 20 ms the heat no longer rings, and the short
		// terms stand where it puts them.
		const step = 1e-6;
		const rises = ohms.map(() => 0);
		for (let t = 0; t < 0.02 - step / 2; t += step) {
			const w = baseHalfBoardExponentialsAt(heat, t + step / 2);
			ohms.forEach(([seconds, share], term) => rises[term] = share * w + (rises[term] - share * w) * Math.exp(-step / seconds));
		}
		const stepped = 25 + rises.reduce((sum, rise) => sum + rise, 0);
		assert.ok(Math.abs(junction.celsius('R1') - stepped) <= 1e-6, `${junction.celsius('R1')} against ${stepped}`);
		assert.ok(Number.isFinite(junction.most('R1')!.celsius));
	});

	test('a junction\'s hottest is where its law puts it within a span, however often it is followed', () => {
		const figures = new Map([['R1', { thermal: 400, network: [[1e-3, 0.2], [0.05, 0.3], [2, 0.5]] as [number, number][], junction: 155 }]]);
		// A voltage that rings and dies away, as a capacitor's across a resistor gives it after a start: the heat comes and goes.
		const dying = new BaseHalfBoardExponentialsBuilder();
		dying.add(0.3, 0, -200, 0);
		dying.add(-0.2, 0.05, -900, 12000);
		const v = dying.build();
		const watts = new BaseHalfBoardExponentialsBuilder();
		watts.addScaled(baseHalfBoardExponentialsProduct(v, v), 1);
		const heat = watts.build();
		const once = new BaseHalfBoardJunctions(figures, 70);
		const often = new BaseHalfBoardJunctions(figures, 70);
		once.followExactly('R1', heat, 0, 0.02);
		for (let at = 1e-3; at < 0.02 - 1e-9; at += 1e-3) {
			often.followExactly('R1', heat, 0, at);
		}
		often.followExactly('R1', heat, 0, 0.02);
		// The same law in small steps, each at the heat of its middle.
		const step = 1e-7;
		const rises = [0, 0, 0];
		let hottest = 0, when = 0;
		for (let t = 0; t < 0.02; t += step) {
			const w = baseHalfBoardExponentialsAt(heat, t + step / 2);
			figures.get('R1')!.network.forEach(([seconds, share], term) => {
				const ohms = share * 400;
				rises[term] = ohms * w + (rises[term] - ohms * w) * Math.exp(-step / seconds);
			});
			const rise = rises[0] + rises[1] + rises[2];
			if (rise > hottest) {
				hottest = rise;
				when = t + step;
			}
		}
		assert.ok(when > 1e-4 && when < 0.02 - 1e-4, `the hottest is within the span, at ${when}`);
		for (const followed of [once, often]) {
			const most = followed.most('R1')!;
			assert.ok(Math.abs(most.celsius - (70 + hottest)) <= 1e-6, `${most.celsius} against ${70 + hottest}`);
			assert.ok(Math.abs(most.at - when) <= 1e-5, `${most.at} against ${when}`);
		}
		assert.ok(Math.abs(once.most('R1')!.celsius - often.most('R1')!.celsius) <= 1e-9);
	});
});
