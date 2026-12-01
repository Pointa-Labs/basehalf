/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfBoardPinState, solveBaseHalfBoardCircuit } from '../../common/basehalfBoardCircuit.js';
import { BaseHalfBoardCurrents } from '../../common/basehalfBoardCurrents.js';
import { baseHalfBoardDiodeCurve, baseHalfBoardDiodeLaw } from '../../common/basehalfBoardDiode.js';
import { baseHalfBoardFreewheelAfter, baseHalfBoardFreewheelVolts } from '../../common/basehalfBoardWinding.js';
import { circuitOf } from './basehalfBoardTestPlayed.js';

/**
 * A winding's freewheel follows its diodes' curve (docs/specs/board-running.md,
 * "A winding's freewheel", "The laws it keeps", D206): where its way opens,
 * its current goes on through the diodes on its way, which hold it against
 * the current along their curve, and falls to 0. Held against its exact
 * answer on the diode's pieces, worked by hand, against the diode's law by a
 * fine step, and against the one drop the run took before.
 */
suite('BaseHalf boards: a winding\'s freewheel follows its diodes\' curve (D206)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	/** The points of a 1N4001's curve, 0.93 V at 1 A, as straight pieces: each from a current to the next, a voltage and a resistance. */
	const points = baseHalfBoardDiodeCurve(0.93, 1);
	const pieces = points.slice(0, -1).map(([volts, amps], k) => {
		const [nextVolts, nextAmps] = points[k + 1];
		const ohms = (nextVolts - volts) / (nextAmps - amps);
		return { from: amps, to: k === points.length - 2 ? Infinity : nextAmps, volts: volts - ohms * amps, ohms };
	});
	/** The winding: a held motor of 6 ohms and 3 mH, its turning 0. */
	const ohms = 6, henries = 3e-3;
	/** Its current on the pieces after a time from a current, worked by hand: an exponential on each, to the end of each, to 0. */
	const exact = (from: number, time: number): number => {
		let amps = from, left = time, k = pieces.findIndex(piece => amps <= piece.to);
		for (; ;) {
			const { from: low, volts, ohms: r } = pieces[k];
			const tau = henries / (ohms + r), toward = -volts / (ohms + r);
			const reaches = amps <= low ? 0 : tau * Math.log((amps - toward) / (low - toward));
			if (reaches >= left) {
				return toward + (amps - toward) * Math.exp(-left / tau);
			}
			left -= reaches;
			amps = low;
			if (k === 0) {
				return 0;
			}
			k--;
		}
	};
	/** When it comes to 0 from a current, by hand. */
	const ends = (from: number): number => {
		let amps = from, time = 0, k = pieces.findIndex(piece => amps <= piece.to);
		for (; ; k--) {
			const { from: low, volts, ohms: r } = pieces[k];
			const tau = henries / (ohms + r), toward = -volts / (ohms + r);
			time += amps <= low ? 0 : tau * Math.log((amps - toward) / (low - toward));
			amps = low;
			if (k === 0) {
				return time;
			}
		}
	};

	test('a held motor whose switch opens goes on through a 1N4001 across it along the diode\'s pieces, within a nanoampere of its exact answer, and ends within a nanosecond of it', () => {
		// 6 V through the motor and a switch of 0.1 ohms to the ground, a 1N4001 across the motor, its cathode on 6 V.
		const circuit = circuitOf({
			J1: [{ is: 'supply', volts: new Map([['V', 6], ['GND', 0]]) }, { V: '6V', GND: 'GND' }],
			M1: [{ is: 'motor' }, { 1: '6V', 2: 'D' }],
			D1: [{ is: 'diode' }, { A: 'D', K: '6V' }],
			SW1: [{ is: 'button' }, { 1: 'D', 2: 'GND' }]
		});
		const currents = new BaseHalfBoardCurrents(circuit, circuit.electrical!, { chip: undefined, quiet: new Set() });
		const pressed = new Set(['SW1']);
		const closed = solveBaseHalfBoardCircuit(circuit, new Map<string, BaseHalfBoardPinState>(), pressed), open = solveBaseHalfBoardCircuit(circuit, new Map(), new Set());
		currents.enter(0, undefined, new Map(), pressed, closed);
		// Closed for 5 ms, ten of its time constants of 3 mH over 6.1 ohms: 0.98357 A, of its 6 / 6.1 at rest.
		currents.enter(0.005, undefined, new Map(), pressed, closed);
		const from = currents.windingAmps('M1')!;
		assert.ok(Math.abs(from - 6 / 6.1 * (1 - Math.exp(-0.005 * 6.1 / henries))) < 1e-9, String(from));
		currents.enter(0.005, undefined, new Map(), new Set(), open);
		for (let k = 1; k <= 20; k++) {
			const t = k * 5e-5;
			currents.enter(0.005 + t, undefined, new Map(), new Set(), open);
			const amps = currents.windingAmps('M1')!;
			assert.ok(Math.abs(amps - exact(from, t)) < 1e-9, `${amps} A at ${t} s against ${exact(from, t)} A`);
		}
		// It ends at 1.0744 ms by the pieces.
		const end = ends(from);
		assert.strictEqual(Number((end * 1000).toFixed(4)), 1.0744);
		currents.enter(0.005 + end - 1e-9, undefined, new Map(), new Set(), open);
		assert.ok(currents.windingAmps('M1')! > 0, String(currents.windingAmps('M1')));
		currents.enter(0.005 + end + 1e-9, undefined, new Map(), new Set(), open);
		assert.strictEqual(currents.windingAmps('M1'), 0);
		// It carried its charge on the diode, and the supply none of it.
		assert.ok(currents.chargesOf('M1', 0.007).own! > 0);
	});

	test('its decay on the pieces is within 1% of the diode\'s own law, and the one drop of before ended it 26% later', () => {
		const from = 6 / 6.1 * (1 - Math.exp(-0.005 * 6.1 / henries));
		// The law by a fine step of Runge and Kutta to 1 mA: L di/dt = -(R i + v(i)).
		const slope = (i: number) => -(ohms * i + baseHalfBoardDiodeLaw(0.93, 1, i)) / henries;
		let amps = from, time = 0;
		const h = 1e-9;
		while (amps > 1e-3) {
			const k1 = slope(amps), k2 = slope(amps + k1 * h / 2), k3 = slope(amps + k2 * h / 2), k4 = slope(amps + k3 * h);
			const next = amps + (k1 + 2 * k2 + 2 * k3 + k4) * h / 6;
			time += next > 1e-3 ? h : h * (amps - 1e-3) / (amps - next);
			amps = next;
		}
		// On the pieces, by the same run's freewheel: the time it takes to fall to 1 mA.
		const freewheel = { turning: 0, ohms, henries, forward: [{ volts: 0, curves: [points] }], back: [] };
		let low = 0, high = 0.002;
		while (high - low > 1e-12) {
			const middle = (low + high) / 2;
			if (baseHalfBoardFreewheelAfter(from, freewheel, middle).now > 1e-3) {
				low = middle;
			} else {
				high = middle;
			}
		}
		assert.ok(Math.abs(high / time - 1) < 0.01, `${high} s on the pieces against ${time} s by the law`);
		// D195's drop: the voltage of the curve's first point with a current, 0.42 V, at any current. Its current ended at
		// L/R ln(1 + i R / 0.42), 1.3557 ms, where the curve ends it at 1.0744 ms.
		const drop = baseHalfBoardFreewheelVolts({ volts: 0, curves: [points] }, 1e-6);
		assert.strictEqual(Number(drop.toFixed(2)), 0.42);
		const old = henries / ohms * Math.log(1 + from * ohms / drop);
		const end = ends(from);
		assert.ok(Math.abs(old - 1.3557e-3) < 1e-7 && Math.abs((old - end) / end - 0.262) < 0.001, `${old} s against ${end} s`);
		// And its voltage at 1 A on the curve is the 1N4001's 0.93 V, where the one drop held 0.42 V.
		assert.ok(Math.abs(baseHalfBoardFreewheelVolts({ volts: 0, curves: [points] }, 1) - 0.93) < 1e-12);
	});

	test('a bridge that coasts carries its motor on along its two diodes\' curve into VM, and gives the charge back to the supply of VM', () => {
		// The bridge drives forward for 5 ms, then both inputs low: its outputs let go, and the held motor's current goes on through the
		// diode from the ground to OUT2 and the one from OUT1 to VM: 6 V and two diodes of 0.8 V at 1 A against it.
		const circuit = circuitOf({
			J1: [{ is: 'supply', volts: new Map([['V', 6], ['GND', 0]]) }, { V: '6V', GND: 'GND' }],
			U2: [{ is: 'bridge' }, { IN1: 'IN1', IN2: 'IN2', OUT1: 'A', OUT2: 'B', VM: '6V', GND: 'GND' }],
			M1: [{ is: 'motor' }, { 1: 'A', 2: 'B' }]
		});
		const currents = new BaseHalfBoardCurrents(circuit, circuit.electrical!, { chip: undefined, quiet: new Set() });
		const drive = new Map([['U2', new Map<string, BaseHalfBoardPinState>([['OUT1', 'high'], ['OUT2', 'low']])]]);
		const coast = new Map([['U2', new Map<string, BaseHalfBoardPinState>([['OUT1', 'input'], ['OUT2', 'input']])]]);
		currents.enter(0, undefined, drive, new Set(), solveBaseHalfBoardCircuit(circuit, new Map(), new Set(), drive));
		currents.enter(0.005, undefined, drive, new Set(), solveBaseHalfBoardCircuit(circuit, new Map(), new Set(), drive));
		const from = currents.windingAmps('M1')!;
		const charge = currents.chargesOf('M1', 0.005).supplies[0];
		const coasting = solveBaseHalfBoardCircuit(circuit, new Map(), new Set(), coast);
		currents.enter(0.005, undefined, coast, new Set(), coasting);
		const bridge = baseHalfBoardDiodeCurve(0.8, 1);
		const way = { volts: 6, curves: [bridge, bridge] };
		for (const t of [1e-5, 5e-5, 1e-4]) {
			currents.enter(0.005 + t, undefined, coast, new Set(), coasting);
			const byHand = baseHalfBoardFreewheelAfter(from, { turning: 0, ohms, henries, forward: [way], back: [way] }, t);
			assert.ok(Math.abs(currents.windingAmps('M1')! - byHand.now) < 1e-12, `${currents.windingAmps('M1')} A against ${byHand.now} A`);
		}
		// At its current of 0.94 A the two diodes drop 1.6 V less what their curve gives below 1 A; at 10 mA, 0.57 V each.
		assert.ok(Math.abs(baseHalfBoardFreewheelVolts(way, 0.01) - 6 - 2 * baseHalfBoardDiodeLaw(0.8, 1, 0.01)) < 2e-3 && Math.abs(baseHalfBoardDiodeLaw(0.8, 1, 0.01) - 0.571) < 1e-3);
		// What it carries after the bridge lets go goes back into the supply's own rail, so the supply's charge falls by it.
		currents.enter(0.006, undefined, coast, new Set(), coasting);
		const back = currents.chargesOf('M1', 0.006).supplies[0];
		const byHand = baseHalfBoardFreewheelAfter(from, { turning: 0, ohms, henries, forward: [way], back: [way] }, 0.001);
		assert.ok(Math.abs(charge - back - byHand.charge) < 1e-12, `${charge - back} C against ${byHand.charge} C`);
	});
});
