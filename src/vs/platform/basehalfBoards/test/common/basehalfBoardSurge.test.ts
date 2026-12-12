/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfBoardModel, BaseHalfBoardPinState, IBaseHalfBoardCircuit, solveBaseHalfBoardCircuit } from '../../common/basehalfBoardCircuit.js';
import { BaseHalfBoardCurrents } from '../../common/basehalfBoardCurrents.js';
import { BaseHalfBoardSurges, baseHalfBoardHalfSineSquare, baseHalfBoardIntegral, baseHalfBoardSquareCurrent } from '../../common/basehalfBoardSurge.js';
import { circuitOf } from './basehalfBoardTestPlayed.js';

/**
 * A diode's surge is held by the heat of its pulse (docs/specs/board-running.md,
 * "A pulse", D240): its surge current is given for a single half sine of a
 * width, 8.3 ms for the 1N4001, whose I²t, the peak squared times half the
 * width, is the most heat it takes in a pulse of up to that width; a pulse of
 * the run is held by the integral of its current's square over that width
 * from where it begins, not by its peak.
 */
suite('BaseHalf boards: a diode\'s surge is held by the I²t of its pulse (D240)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	test('the I²t of a half sine is its peak squared times half its width: 30 A for 8.3 ms is the 3.7 A²s a data sheet gives for fusing', () => {
		// 30 x 30 x 0.0083 / 2 = 3.735 A²s, against the 3.7 A²s of Vishay's 88503 (the 1N4001, "rating for fusing (t < 8.3 ms)").
		assert.strictEqual(Number(baseHalfBoardHalfSineSquare(30, 0.0083).toPrecision(12)), 3.735);
		// The current whose square over the width reaches it: 30 / sqrt 2 = 21.21 A.
		assert.strictEqual(Number(baseHalfBoardSquareCurrent(3.735, 0.0083).toFixed(4)), 21.2132);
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

	test('a pulse begins above the current of its I²t, and is over its rating where its square over its width passes it', () => {
		const surges = new BaseHalfBoardSurges(new Map([['D1', { square: baseHalfBoardHalfSineSquare(30, 0.0083), width: 0.0083 }]]));
		const flat = (amps: number) => () => (begin: number, end: number) => amps * amps * (end - begin);
		// 21 A held for good is below the 21.21 A of its I²t: no pulse begins.
		surges.moment('D1', 21, 0);
		assert.strictEqual(surges.pulse('D1'), undefined);
		// 25 A held for 8.3 ms: 625 x 0.0083 = 5.19 A²s, above the 3.735 of the half sine of 30 A, which it passes at 3.735 / 625 = 5.976 ms,
		// though its peak is below 30 A: a flat pulse heats as much as a half sine of a peak the square root of 2 times its own.
		surges.moment('D1', 25, 1);
		const square = flat(25)();
		const passed = surges.to(1.01, (_, begin, end) => square(begin, end));
		assert.deepStrictEqual(passed.map(({ part, pulse }) => [part, pulse.from, Number(pulse.passed!.toFixed(9)), Number(pulse.square.toFixed(6))]), [['D1', 1, 1.005976, 5.1875]]);
		assert.strictEqual(surges.pulse('D1'), undefined);
		// A half sine of 29.9 A over the width is within it, and of 30.1 A over it.
		for (const [peak, over] of [[29.9, false], [30.1, true]] as const) {
			const held = new BaseHalfBoardSurges(new Map([['D1', { square: 3.735, width: 0.0083 }]]));
			held.moment('D1', peak, 0);
			const sine = (begin: number, end: number, tolerance: number) => baseHalfBoardIntegral(t => (peak * Math.sin(Math.PI * t / 0.0083)) ** 2, begin, end, tolerance);
			assert.strictEqual(held.to(0.01, (_, begin, end, tolerance) => sine(begin, end, tolerance)).length > 0, over, `${peak}`);
		}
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
		// = 0.0189 A²s, within the 3.735 of its surge. Its peak above 30 A is said beside it, not found.
		const short = atMoments(rectifier(68e-6, 0.235, diode), [0, 0.01]);
		assert.deepStrictEqual(short.found, []);
		assert.strictEqual(short.currents.report(0.01).parts?.['D1'].note, 'At 0 s it carries 31 A forward, above its surge current of 30 A: its data sheet gives that peak for a single half sine of 8.3 ms, whose heat, 3.73 A²s, a pulse of up to that width is held to, not its peak. Its largest pulse, from 0 s, took 0.0189 A²s over its 8.3 ms (31 A at its peak), within the 3.73 A²s of its surge\'s half sine.');
		// Into 0.1 F, 35.06 ms: its I²t over 8.3 ms would be 6.40 A²s; it passes 3.735 at 4.375 ms, where 0.906² t + 2 x 0.906 x 30.096
		// x tau (1 - e^(-t/tau)) + 30.096² x tau / 2 (1 - e^(-2t/tau)) reaches it.
		const held = atMoments(rectifier(0.1, 0.235, diode), [0, 0.01]);
		assert.deepStrictEqual(held.found.map(finding => [finding.kind, finding.where]), [['over rating', 'D1']]);
		assert.strictEqual(held.found[0].message, 'D1 carries a pulse from 0 s, 31 A at its peak, whose I²t, the integral of its forward current\'s square, passes 3.73 A²s at 0.004375 s: the I²t of a single half sine of 8.3 ms at its surge current of 30 A, the most heat it takes in a pulse of up to that width. A diode of a larger surge current, or more resistance in the pulse\'s way, keeps it within it.');
		// A surge given without its width is held by its peak, as before.
		const peak = atMoments(rectifier(68e-6, 0.235, { is: 'diode', volts: 0.93, amps: 1, surge: 30 }), [0, 0.01]);
		assert.deepStrictEqual(peak.found.map(finding => [finding.kind, finding.where]), [['over rating', 'D1']]);
		assert.ok(peak.found[0].message.startsWith('D1 carries 31 A forward at 0 s as C1 charges, above its surge current of 30 A.'), peak.found[0].message);
	});

	test('a pulse is followed span by span over the moments of the run', () => {
		// The same pulse into 0.1 F, its moments every millisecond: its square is added span by span, and passes at 4.375 ms all the same.
		const held = atMoments(rectifier(0.1, 0.235, diode), Array.from({ length: 11 }, (_, k) => k * 0.001));
		assert.deepStrictEqual(held.found.map(finding => [finding.kind, finding.where]), [['over rating', 'D1']]);
		assert.ok(held.found[0].message.includes('passes 3.73 A²s at 0.004375 s'), held.found[0].message);
	});
});
