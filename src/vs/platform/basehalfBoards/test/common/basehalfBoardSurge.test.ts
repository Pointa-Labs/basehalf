/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfBoardModel, BaseHalfBoardPinState, IBaseHalfBoardCircuit, solveBaseHalfBoardCircuit } from '../../common/basehalfBoardCircuit.js';
import { BaseHalfBoardCurrents } from '../../common/basehalfBoardCurrents.js';
import { BASEHALF_BOARD_HALF_SINE_HOTTEST, BaseHalfBoardSurges, baseHalfBoardFlatSquare, baseHalfBoardHalfSineSquare, baseHalfBoardIntegral, baseHalfBoardSquareCurrent, baseHalfBoardSurgeHeat } from '../../common/basehalfBoardSurge.js';
import { circuitOf } from './basehalfBoardTestPlayed.js';

/**
 * A diode's surge is held by the heat of its pulse (docs/specs/board-running.md,
 * "A diode's surge by its heat", D240): its surge current is given for a
 * single half sine of a width, 8.3 ms for the 1N4001; within so short a time
 * the heat of the current's square spreads from the junction into the die as
 * into a body without end, which makes the junction the integral of
 * i(s)² / √(t − s), and a pulse of the run is held to the hottest the half
 * sine makes it, over the width from each moment at which it begins.
 */
suite('BaseHalf boards: a diode\'s surge is held by the I²t of its pulse (D240)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	test('the I²t of a half sine is its peak squared times half its width: 30 A for 8.3 ms is the 3.7 A²s a data sheet gives for fusing', () => {
		// 30 x 30 x 0.0083 / 2 = 3.735 A²s, against the 3.7 A²s of Vishay's 88503 (the 1N4001, "rating for fusing (t < 8.3 ms)").
		assert.strictEqual(Number(baseHalfBoardHalfSineSquare(30, 0.0083).toPrecision(12)), 3.735);
		// The current whose square over the width reaches it: 30 / sqrt 2 = 21.21 A.
		assert.strictEqual(Number(baseHalfBoardSquareCurrent(3.735, 0.0083).toFixed(4)), 21.2132);
	});

	test('a half sine makes its junction hottest after two thirds of its width, and a flat pulse shorter than the width takes less I²t', () => {
		// The most of the integral of sin(pi u)² / sqrt(x - u) over u from 0 to x, x at 0.668 of the width, worked by hand: 1.16810.
		assert.strictEqual(Number(BASEHALF_BOARD_HALF_SINE_HOTTEST.toFixed(5)), 1.1681);
		// The 1N4001's 30 A for 8.3 ms: 2 x 3.735 / 0.0083 x sqrt(0.0083) x 1.16810 = 95.777.
		const rating = { square: 3.735, width: 0.0083 };
		assert.strictEqual(Number(baseHalfBoardSurgeHeat(rating).toFixed(3)), 95.777);
		// A flat pulse of t makes it 2 I² sqrt(t): of 1 ms it takes 95.777 / 2 x sqrt(0.001) = 1.514 A²s, 38.9 A, below the 45 A for
		// 1 ms of the Vishay data sheet's square pulse (88503, Fig. 3); of 2 ms 2.142 A²s, 32.7 A, below its 35 A.
		const flat = (time: number) => Number(Math.sqrt(baseHalfBoardFlatSquare(rating, time) / time).toFixed(1));
		assert.deepStrictEqual([Number(baseHalfBoardFlatSquare(rating, 0.001).toFixed(3)), flat(0.001), Number(baseHalfBoardFlatSquare(rating, 0.002).toFixed(3)), flat(0.002)], [1.514, 38.9, 2.142, 32.7]);
	});

	test('the integral of a square follows the closed forms of a half sine and of an exponential', () => {
		// A half sine of 30 A over 8.3 ms: 3.735 A²s.
		const halfSine = baseHalfBoardIntegral(t => (30 * Math.sin(Math.PI * t / 0.0083)) ** 2, 0, 0.0083, 1e-9);
		assert.ok(Math.abs(halfSine - 3.735) < 1e-8, `${halfSine}`);
		// 31 A falling by a time constant of 23.84 us, over 8.3 ms: 31² x 23.84e-6 / 2 = 0.011455 A²s.
		const tau = 23.84e-6;
		const exponential = baseHalfBoardIntegral(t => (31 * Math.exp(-t / tau)) ** 2, 0, 0.0083, 1e-9);
		assert.ok(Math.abs(exponential - 31 * 31 * tau / 2) < 1e-8, `${exponential}`);
		// A ringing of 63 us under a decay of 1 ms, its period given, is not stepped over: the integral of e^(-at) sin²(wt) from 0 on
		// is (1/a - a / (a² + 4w²)) / 2, a = 2000 and w = 2 pi / 63e-6 (the end at 8.3 ms leaves out e^-16.6 of it).
		const a = 2000, w = 2 * Math.PI / 63e-6;
		const ringing = baseHalfBoardIntegral(t => (Math.exp(-t / 1e-3) * Math.sin(w * t)) ** 2, 0, 0.0083, 1e-12, 63e-6);
		const closed = (1 / a - a / (a * a + 4 * w * w)) / 2;
		assert.ok(Math.abs(ringing - closed) < 1e-6 * closed, `${ringing} ${closed}`);
	});

	/** Pieces of a span: 256, as a run follows a long span whose current moves. */
	const pieces = () => 256;
	/** A current of time, followed through moments: each moment's current, then the span to the next. */
	const follow = (current: (t: number) => number, moments: readonly number[], end: number) => {
		const surges = new BaseHalfBoardSurges(new Map([['D1', { square: baseHalfBoardHalfSineSquare(30, 0.0083), width: 0.0083 }]]));
		const square = (_: string, begin: number, until: number, tolerance: number) => baseHalfBoardIntegral(t => current(t) ** 2, begin, until, tolerance * 1e-3);
		const passed = [];
		for (let k = 0; k < moments.length; k++) {
			surges.moment('D1', current(moments[k]), moments[k]);
			passed.push(...surges.to(k + 1 < moments.length ? moments[k + 1] : end, square, pieces));
		}
		return { surges, passed };
	};

	test('a pulse begins above the current of its I²t, and is over its rating where its heat passes the half sine\'s hottest', () => {
		// 21 A held for good is below the 21.21 A of its I²t: no pulse begins.
		assert.strictEqual(follow(() => 21, [0], 0.01).surges.pulse('D1'), undefined);
		// 25 A held: 2 x 625 x sqrt(t) passes 95.777 at t = (95.777 / 1250)² = 5.8709 ms, though its peak is below 30 A; over the width it
		// takes 625 x 0.0083 = 5.1875 A²s.
		const flat = follow(() => 25, [1], 1.01);
		assert.deepStrictEqual(flat.passed.map(({ part, pulse }) => [part, pulse.from, Number(pulse.passed!.toFixed(9)), Number(pulse.square.toFixed(6))]), [['D1', 1, 1.005870889, 5.1875]]);
		assert.strictEqual(flat.surges.pulse('D1'), undefined);
		// A square pulse of 50 A for 1 ms, 2.5 A²s, within the half sine's 3.735, passes at (95.777 / 5000)² = 0.367 ms; one of 45 A, the
		// most of the data sheet's for 1 ms, at (95.777 / 4050)² = 0.559 ms: the law is the stricter.
		for (const [amps, at] of [[50, 0.000367], [45, 0.000559]] as const) {
			const square = follow(t => t < 0.001 ? amps : 0, [0, 0.001], 0.01);
			assert.deepStrictEqual(square.passed.map(({ pulse }) => Number(pulse.passed!.toFixed(6))), [at]);
		}
		// A half sine of 29.9 A over the width is within it, at 0.9933 of its hottest, and of 30.1 A over it, at 1.0067.
		for (const [peak, over] of [[29.9, false], [30.1, true]] as const) {
			const held = new BaseHalfBoardSurges(new Map([['D1', { square: 3.735, width: 0.0083 }]]));
			held.moment('D1', peak, 0);
			const sine = (_: string, begin: number, end: number, tolerance: number) => baseHalfBoardIntegral(t => (peak * Math.sin(Math.PI * t / 0.0083)) ** 2, begin, end, tolerance * 1e-3);
			assert.strictEqual(held.to(0.01, sine, pieces).length > 0, over, `${peak}`);
		}
	});

	// The rectifier below, by hand: 0.9058 A at rest, 31.0022 A at its peak, 30.0965 A of it falling by 23.84 us into 68 uF and by
	// 35.06 ms into 0.1 F.
	const rest = 11.19614 / 12.36114, peakAmps = 11.19614 / 0.36114;
	const charge = (tau: number, from: number) => (t: number) => rest + (peakAmps - rest) * Math.exp(-(t - from) / tau);

	test('a pulse that begins while another is held is held over its own width', () => {
		// The charge of 68 uF at 0 s, then of 0.1 F from 6 ms, moments at 0, 6 ms, and 100 ms. The first pulse's width ends at 8.3 ms
		// with its heat at 0.887 of the half sine's hottest; the second's alone passes it 3.11559 ms after it begins, where the integral
		// of i(s)² / sqrt(t - s) from 6 ms, worked by hand, reaches 95.777: at 9.115591 ms, with 2.7506 A²s. Each piece held at its mean
		// square makes it pass a little early: within a microsecond in 256 pieces of the width.
		const small = charge(68e-6 * 0.35059, 0), large = charge(0.1 * 0.35059, 0.006);
		const two = follow(t => t < 0.006 ? small(t) : large(t), [0, 0.006, 0.1], 0.1);
		assert.deepStrictEqual(two.passed.map(({ pulse }) => [pulse.from, Math.abs(pulse.passed! - 0.009115591) < 1e-6, Number(pulse.passedSquare!.toFixed(2))]), [[0.006, true, 2.75]]);
		// A flat 25 A from 6 to 14 ms after the same charge, moments every millisecond: it passes 5.8709 ms after it begins, at 11.8709 ms.
		const flat = follow(t => t < 0.006 ? small(t) : t < 0.014 ? 25 : rest, Array.from({ length: 21 }, (_, k) => k * 0.001), 0.02);
		assert.deepStrictEqual(flat.passed.map(({ pulse }) => [pulse.from, Number(pulse.passed!.toFixed(7))]), [[0.006, 0.0118709]]);
	});

	/** 12 V through `ohms` of its own and a 1N4001 into 12 ohms of load and a capacitor that is empty at the start. */
	const rectifier = (farads: number, ohms: number, diode: BaseHalfBoardModel) => circuitOf({
		J1: [{ is: 'supply', volts: new Map([['V', 12], ['GND', 0]]) }, { V: '12V', GND: 'GND' }],
		D1: [diode, { A: '12V', K: 'OUT' }],
		R1: [{ is: 'resistor' }, { 1: 'OUT', 2: 'GND' }],
		C1: [{ is: 'capacitor', farads }, { 1: 'OUT', 2: 'GND' }]
	}, { J1: { ohms }, R1: { ohms: 12 } });
	const atMoments = (circuit: IBaseHalfBoardCircuit, times: readonly number[]) => {
		const currents = new BaseHalfBoardCurrents(circuit, circuit.electrical!, { chip: undefined, quiet: new Set() });
		const levels = solveBaseHalfBoardCircuit(circuit, new Map<string, BaseHalfBoardPinState>(), new Set());
		const found = times.flatMap(at => currents.enter(at, undefined, new Map(), new Set(), levels));
		return { currents, found };
	};
	const diode: BaseHalfBoardModel = { is: 'diode', volts: 0.93, amps: 1, surge: 30, surgeSeconds: 0.0083 };

	test('a surge of 31 A that passes in some 22 us through a diode rated 30 A for 8.3 ms is no finding; the same peak held over the width is', () => {
		// The diode is on the piece of its curve of its 0.906 A at rest, 0.80386 V and 0.12614 ohms (the law at 0.7 and 1 A). From
		// 0.235 ohms of supply its peak into the empty capacitor is (12 - 0.80386) / (0.235 + 0.12614) = 31.0 A, falling toward
		// 11.19614 / 12.36114 = 0.906 A at rest by the time constant of the capacitor behind 0.36114 ohms beside 12, 0.35059 ohms.
		// Into 68 uF, 23.84 us: over 8.3 ms its I²t is 0.906² x 0.0083 + 2 x 0.906 x 30.096 x 23.84e-6 + 30.096² x 23.84e-6 / 2
		// = 0.0189 A²s, and its heat at the junction is at its most at 10.6 us, 3.82% of the half sine's hottest by hand (3.86% in the
		// run's pieces of 2 us). Its peak above 30 A is said beside it, not found.
		const short = atMoments(rectifier(68e-6, 0.235, diode), [0, 0.01]);
		assert.deepStrictEqual(short.found, []);
		assert.strictEqual(short.currents.report(0.01).parts?.['D1'].note, 'At 0 s it carries 31 A forward, above its surge current of 30 A: its data sheet gives that peak for a single half sine of 8.3 ms, whose heat, 3.73 A²s, a pulse of up to that width is held to, not its peak. Its largest pulse, from 0 s, took 0.0189 A²s over its 8.3 ms (31 A at its peak), and made its junction at most 3.86% as hot as its surge\'s half sine of 3.73 A²s does.');
		// Into 0.1 F, 35.06 ms: its heat at the junction, the integral of i(s)² / sqrt(t - s), worked by hand, reaches the half sine's
		// hottest, 95.777, at 3.11559 ms, with 2.7506 A²s, where 0.906² t + 2 x 0.906 x 30.096 x tau (1 - e^(-t/tau)) + 30.096² x tau / 2
		// (1 - e^(-2t/tau)) gives its I²t: below the half sine's 3.735, which it passes at 4.375 ms.
		const held = atMoments(rectifier(0.1, 0.235, diode), [0, 0.01]);
		assert.deepStrictEqual(held.found.map(finding => [finding.kind, finding.where]), [['over rating', 'D1']]);
		assert.strictEqual(held.found[0].message, 'D1 carries a pulse from 0 s, 31 A at its peak, whose heat at its junction passes at 0.003116 s the hottest that a single half sine of 8.3 ms at its surge current of 30 A, 3.73 A\u00b2s, makes it: its I\u00b2t over its first 3.12 ms is 2.75 A\u00b2s, and a pulse that short heats the junction before its heat spreads into the die, so it takes less than the half sine\'s. A diode of a larger surge current, or more resistance in the pulse\'s way, keeps it within it.');
		// A surge given without its width is held by its peak, as before.
		const peak = atMoments(rectifier(68e-6, 0.235, { is: 'diode', volts: 0.93, amps: 1, surge: 30 }), [0, 0.01]);
		assert.deepStrictEqual(peak.found.map(finding => [finding.kind, finding.where]), [['over rating', 'D1']]);
		assert.ok(peak.found[0].message.startsWith('D1 carries 31 A forward at 0 s as C1 charges, above its surge current of 30 A.'), peak.found[0].message);
	});

	test('a pulse is followed span by span over the moments of the run', () => {
		// The same pulse into 0.1 F, its moments every millisecond: its square is added span by span, and passes at 3.116 ms all the same.
		const held = atMoments(rectifier(0.1, 0.235, diode), Array.from({ length: 11 }, (_, k) => k * 0.001));
		assert.deepStrictEqual(held.found.map(finding => [finding.kind, finding.where]), [['over rating', 'D1']]);
		assert.ok(held.found[0].message.includes('passes at 0.003116 s'), held.found[0].message);
	});
});
