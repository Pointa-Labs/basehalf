/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { baseHalfBoardEigenvalues } from '../../common/basehalfBoardCapacitors.js';
import { BaseHalfBoardModel, BaseHalfBoardPinState, solveBaseHalfBoardCircuit } from '../../common/basehalfBoardCircuit.js';
import { BaseHalfBoardCurrents, IBaseHalfBoardPartPower } from '../../common/basehalfBoardCurrents.js';
import { runBaseHalfBoard, startBaseHalfBoardRun } from '../../common/basehalfBoardRun.js';
import { circuitOf, playedChip } from './basehalfBoardTestPlayed.js';

/**
 * A capacitor and a winding ring together (docs/specs/board-running.md,
 * "Capacitors and windings in one state", "The laws it keeps", D206): the
 * voltages of a state's capacitors and the currents of its windings are one
 * linear system, carried by one exponential. Each scene is held to its closed
 * form, worked by hand: a series RLC stepped to 5 V, a bulk capacitor that
 * holds a rail through a motor's start, and an LC that filters a pin's wave.
 */
suite('BaseHalf boards: a capacitor and a winding ring together, and an LC is kept (D206)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const chip: BaseHalfBoardModel = { is: 'chip', chip: 'atmega328p', clock: 1_000_000, firmware: undefined };
	const five: BaseHalfBoardModel = { is: 'supply', volts: new Map([['V', 5], ['GND', 0]]) };

	/** 5 V through 10 ohms, 1 mH, and 10 uF in a row, at the currents' own level, with nothing but time. */
	const series = () => {
		const circuit = circuitOf({
			J1: [five, { V: '5V', GND: 'GND' }],
			R1: [{ is: 'resistor' }, { 1: '5V', 2: 'A' }],
			L1: [{ is: 'inductor', henries: 1e-3 }, { 1: 'A', 2: 'B' }],
			C1: [{ is: 'capacitor', farads: 1e-5 }, { 1: 'B', 2: 'GND' }]
		}, { R1: { ohms: 10 } });
		const currents = new BaseHalfBoardCurrents(circuit, circuit.electrical!, { chip: undefined, quiet: new Set() });
		const levels = solveBaseHalfBoardCircuit(circuit, new Map(), new Set());
		currents.enter(0, undefined, new Map(), new Set(), levels);
		return Object.assign(currents, { at: (time: number) => currents.enter(time, undefined, new Map(), new Set(), levels) });
	};
	// alpha = R / 2L, omega = sqrt(1 / LC - alpha^2).
	const alpha = 5000, omega = Math.sqrt(1e8 - alpha * alpha);
	const law = (t: number) => 5 * (1 - Math.exp(-alpha * t) * (Math.cos(omega * t) + alpha / omega * Math.sin(omega * t)));

	test('a series RLC stepped to 5 V rings at sqrt(1/LC - (R/2L)^2) / 2 pi, decays by e^(-Rt/2L), and overshoots by e^(-alpha pi / omega), within a microvolt of its closed form', () => {
		const currents = series();
		for (let k = 1; k <= 300; k++) {
			const t = k * 1e-5;
			const volts = currents.volts('B', t)!;
			assert.ok(Math.abs(volts - law(t)) < 1e-6, `${volts} V at ${t} s against ${law(t)} V`);
		}
		// It crosses its 5 V first at (pi - atan(omega / alpha)) / omega, and again half a period later: 1378.3 Hz.
		const first = currents.crossing([['B', 1]], 5, 0, 1)!;
		const second = currents.crossing([['B', 1]], 5, first + 1e-7, 1)!;
		assert.ok(Math.abs(first - (Math.PI - Math.atan(omega / alpha)) / omega) < 2e-9, String(first));
		const hertz = 1 / (2 * (second - first));
		assert.ok(Math.abs(hertz / (omega / (2 * Math.PI)) - 1) < 1e-5, `${hertz} Hz against ${omega / (2 * Math.PI)} Hz`);
		assert.strictEqual(Number((omega / (2 * Math.PI)).toFixed(1)), 1378.3);
		// Its peaks: 16.30% over at pi / omega, and each the next e^(-2 pi alpha / omega) of the one before.
		const peak = (n: number) => currents.volts('B', (2 * n + 1) * Math.PI / omega)! - 5;
		assert.strictEqual(Number((peak(0) / 5).toFixed(4)), 0.1630);
		assert.ok(Math.abs(peak(0) / 5 - Math.exp(-alpha * Math.PI / omega)) < 1e-6, String(peak(0)));
		assert.ok(Math.abs(peak(1) / peak(0) - Math.exp(-2 * Math.PI * alpha / omega)) < 1e-5, `${peak(1) / peak(0)}`);
		// The modes of its matrix: -alpha +- i omega.
		const modes = baseHalfBoardEigenvalues(Float64Array.from([0, 1e5, -1e3, -1e4]), 2)!;
		assert.ok([...modes.re].every(re => Math.abs(re + alpha) < 1e-6) && Math.abs(Math.abs(modes.im[0]) - omega) < 1e-6, JSON.stringify(modes));
	});

	test('what the supply gives as it rings is what the resistor loses and the capacitor and the winding store, the winding at the rate of LI^2/2', () => {
		const currents = series();
		const t = 2e-4;
		currents.at(t);
		const powers = currents.power()!;
		const sum = (of: (power: IBaseHalfBoardPartPower) => number) => [...powers.values()].reduce((total, power) => total + of(power), 0);
		const given = sum(power => power.given), used = sum(power => power.delivered + power.lost + (power.stored ?? 0));
		// Its current is 5 / (omega L) e^(-alpha t) sin(omega t), and what its winding stores changes at L i di/dt.
		const amps = 5 / (omega * 1e-3) * Math.exp(-alpha * t) * Math.sin(omega * t);
		const slope = 5 / (omega * 1e-3) * Math.exp(-alpha * t) * (omega * Math.cos(omega * t) - alpha * Math.sin(omega * t));
		assert.ok(Math.abs(currents.windingAmps('L1')! - amps) < 1e-9, `${currents.windingAmps('L1')} A against ${amps} A`);
		assert.ok(Math.abs(given - 5 * amps) < 1e-8, `${given} W against ${5 * amps} W`);
		assert.ok(Math.abs(given - used) <= 1e-9 * given, `the supply gives ${given} W, and the parts take ${used} W`);
		assert.ok(Math.abs(powers.get('L1')!.stored! - 1e-3 * amps * slope) < 1e-9, `${powers.get('L1')!.stored} W against ${1e-3 * amps * slope} W`);
	});

	/** A supply of 6 V and 0.5 ohms, 1000 uF on its rail, and a motor of 6 ohms and 3 mH that a switch of 0.1 ohms starts. */
	const rail = () => circuitOf({
		J1: [{ is: 'supply', volts: new Map([['V', 6], ['GND', 0]]) }, { V: '6V', GND: 'GND' }],
		C1: [{ is: 'capacitor', farads: 1e-3 }, { 1: '6V', 2: 'GND' }],
		M1: [{ is: 'motor' }, { 1: '6V', 2: 'D' }],
		SW1: [{ is: 'button' }, { 1: 'D', 2: 'GND' }]
	}, { J1: { ohms: 0.5 } });
	// C dv/dt = (6 - v) / 0.5 - i and L di/dt = v - 6.1 i, from v = 6 V and i = 0: s^2 + (1/RsC + R/L) s + (1 + R/Rs)/LC = 0.
	const start = { volts: 6, rs: 0.5, farads: 1e-3, ohms: 6.1, henries: 3e-3 };
	const settles = start.volts * start.ohms / (start.ohms + start.rs);
	const decay = (1 / (start.rs * start.farads) + start.ohms / start.henries) / 2;
	const turns = Math.sqrt((1 + start.ohms / start.rs) / (start.henries * start.farads) - decay * decay);
	const railLaw = (t: number) => settles + (start.volts - settles) * Math.exp(-decay * t) * (Math.cos(turns * t) + decay / turns * Math.sin(turns * t));

	test('a bulk capacitor holds a rail through a held motor\'s start along the closed form of the two, where carried apart it fell 0.11 V too fast', () => {
		const circuit = rail();
		const currents = new BaseHalfBoardCurrents(circuit, circuit.electrical!, { chip: undefined, quiet: new Set() });
		const open = solveBaseHalfBoardCircuit(circuit, new Map(), new Set());
		const pressed = new Set(['SW1']);
		const closed = solveBaseHalfBoardCircuit(circuit, new Map(), pressed);
		currents.enter(0, undefined, new Map(), new Set(), open);
		// The capacitor charges through 0.5 ohms (0.5 ms) and is at 6 V when the switch closes at 0.1 s; the motor is held, its turning 0.
		currents.enter(0.1, undefined, new Map(), pressed, closed);
		for (let k = 0; k <= 100; k++) {
			const t = k * 1e-4;
			const volts = currents.volts('6V', 0.1 + t)!;
			assert.ok(Math.abs(volts - railLaw(t)) < 1e-6, `${volts} V at ${t} s against ${railLaw(t)} V`);
		}
		// It comes to 5.545 V, a little below at pi / omega (5.44 ms), and at 1 ms it is at 5.7115 V; each carried apart with the other
		// at rest, as before D206, the capacitor alone fell by 0.5 || 6.1 ohms times 1000 uF, to 5.5977 V at 1 ms.
		assert.strictEqual(Number(railLaw(1e-3).toFixed(4)), 5.7115);
		const apart = settles + (start.volts - settles) * Math.exp(-1e-3 / (start.rs * start.ohms / (start.rs + start.ohms) * start.farads));
		const after = currents.volts('6V', 0.101)!;
		assert.ok(Math.abs(after - apart - 0.1138) < 1e-4, `${after} V against ${apart} V carried apart`);
		assert.ok(Math.abs(currents.volts('6V', 0.1 + Math.PI / turns)! - railLaw(Math.PI / turns)) < 1e-6 && railLaw(Math.PI / turns) < settles);
		// The winding's current at 1 ms by the same system: C dv/dt gives it, (6 - v) / 0.5 - C dv/dt.
		const slope = (railLaw(1e-3 + 1e-7) - railLaw(1e-3 - 1e-7)) / 2e-7;
		currents.enter(0.101, undefined, new Map(), pressed, closed);
		assert.ok(Math.abs(currents.windingAmps('M1')! - ((6 - railLaw(1e-3)) / 0.5 - 1e-3 * slope)) < 1e-5, String(currents.windingAmps('M1')));
	});

	test('a turning motor that a firmware starts dips its rail as the held one does while its turning holds at the speed of the span\'s start, and less as it turns', () => {
		// The same rail, with a chip on 5 V that turns a MOSFET of 0.1 ohms on at 0.1 s: the motor is free and turns as its winding drives it.
		const circuit = circuitOf({
			J1: [{ is: 'supply', volts: new Map([['V', 6], ['V5', 5], ['GND', 0]]) }, { V: '6V', V5: '5V', GND: 'GND' }],
			U1: [chip, { VCC: '5V', GND: 'GND', PB1: 'GATE' }],
			C1: [{ is: 'capacitor', farads: 1e-3 }, { 1: '6V', 2: 'GND' }],
			M1: [{ is: 'motor' }, { 1: '6V', 2: 'D' }],
			Q1: [{ is: 'mosfet', ohms: 0.1 }, { G: 'GATE', D: 'D', S: 'GND' }]
		}, { J1: { ohms: 0.5 } });
		const starts = playedChip(['PB1'], 100, (cycle, io) => io.set('PB1', cycle >= 100_000 ? 'high' : 'low'));
		const runner = startBaseHalfBoardRun(circuit, new Uint8Array(2), starts);
		// Within its first millisecond its turning is that of the span's start, none (D206): the rail is the held motor's.
		let most = 0;
		for (let k = 1; k <= 10; k++) {
			const t = k * 1e-4;
			runner.advance(0.1 + t);
			most = Math.max(most, Math.abs(runner.volts('6V')! - railLaw(t)));
		}
		assert.ok(most < 1e-6, `${most} V from the held motor's rail`);
		// From the end of its first millisecond the motor turns by the current that went, and its turning stands against the start:
		// 2.6 mV above the held motor's rail at 2 ms, and 56 mV at 10 ms, toward its own rest where it turns.
		runner.advance(0.102);
		const lifted = runner.volts('6V')! - railLaw(0.002);
		assert.ok(lifted > 0.002 && lifted < 0.0035, `${lifted} V at 2 ms`);
		runner.advance(0.11);
		assert.ok(runner.volts('6V')! - railLaw(0.01) > 0.05, `${runner.volts('6V')} V at 10 ms`);
	});

	/** A pin's wave of 25 kHz through 10 mH into 10 uF, with 100 ohms of load. */
	const filter = (duty: number) => {
		const circuit = circuitOf({
			J1: [five, { V: '5V', GND: 'GND' }],
			U1: [chip, { VCC: '5V', GND: 'GND', PB1: 'PWM' }],
			L1: [{ is: 'inductor', henries: 0.01 }, { 1: 'PWM', 2: 'OUT' }],
			C1: [{ is: 'capacitor', farads: 1e-5 }, { 1: 'OUT', 2: 'GND' }],
			R1: [{ is: 'resistor' }, { 1: 'OUT', 2: 'GND' }]
		}, { R1: { ohms: 100 } });
		const high = 40 * duty;
		return { circuit, wave: playedChip(['PB1'], 10, (cycle, io) => io.set('PB1', cycle % 40 < high ? 'high' : 'low')) };
	};

	test('an LC of 10 mH and 10 uF turns a pin\'s wave of 25 kHz into its mean by the divider of its load, with a ripple near V D (1 - D) / (8 L C f^2)', () => {
		for (const duty of [0.5, 0.25]) {
			const { circuit, wave } = filter(duty);
			const runner = startBaseHalfBoardRun(circuit, new Uint8Array(2), wave);
			// Its equations by a fine step of Runge and Kutta, the pin 5 V or 0 through its 25 ohms at 5 V, from rest to 20 ms.
			const h = 1e-7, period = 400, high = 400 * duty;
			let amps = 0, volts = 0;
			const slope = (i: number, v: number, source: number) => [(source - 25 * i - v) / 0.01, (i - v / 100) / 1e-5];
			const step = (k: number) => {
				const source = k % period < high ? 5 : 0;
				const k1 = slope(amps, volts, source), k2 = slope(amps + k1[0] * h / 2, volts + k1[1] * h / 2, source);
				const k3 = slope(amps + k2[0] * h / 2, volts + k2[1] * h / 2, source), k4 = slope(amps + k3[0] * h, volts + k3[1] * h, source);
				amps += (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]) * h / 6;
				volts += (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]) * h / 6;
			};
			for (let k = 0; k < 200_000; k++) {
				step(k);
			}
			runner.advance(0.02);
			assert.ok(Math.abs(runner.volts('OUT')! - volts) < 1e-6, `${runner.volts('OUT')} V against ${volts} V at 20 ms`);
			// One period sampled at each microsecond, the chip's cycle, at which the run's time stands.
			const samples: number[] = [], exact: number[] = [];
			for (let k = 1; k <= 40; k++) {
				for (let s = 0; s < 10; s++) {
					step(200_000 + (k - 1) * 10 + s);
				}
				exact.push(volts);
				runner.advance(0.02 + k * 1e-6);
				samples.push(runner.volts('OUT')!);
			}
			assert.ok(samples.every((value, index) => Math.abs(value - exact[index]) < 1e-6), `duty ${duty}: ${Math.max(...samples.map((value, index) => Math.abs(value - exact[index])))} V from the fine step`);
			const mean = samples.reduce((sum, value) => sum + value, 0) / samples.length;
			const ripple = Math.max(...samples) - Math.min(...samples);
			const byHand = 5 * duty * (1 - duty) / (8 * 0.01 * 1e-5 * 25_000 * 25_000);
			assert.ok(Math.abs(mean - 5 * duty * 100 / 125) < 1e-3, `duty ${duty}: mean ${mean} V against ${5 * duty * 100 / 125} V`);
			assert.ok(Math.abs(ripple - byHand) < 0.01 * byHand, `duty ${duty}: ripple ${ripple} V against ${byHand} V by hand`);
		}
		// The same request gives the same report.
		const { circuit, wave } = filter(0.5);
		const once = JSON.stringify(runBaseHalfBoard(circuit, new Uint8Array(2), wave, { for: 0.05, presses: [] }));
		assert.strictEqual(JSON.stringify(runBaseHalfBoard(circuit, new Uint8Array(2), wave, { for: 0.05, presses: [] })), once);
	});

	test('a board without a winding carries its capacitors as before, and one without a capacitor its windings', () => {
		// A ladder of two RC filters: the two capacitors in one group of their own, no winding in it.
		const circuit = circuitOf({
			J1: [five, { V: '5V', GND: 'GND' }],
			R1: [{ is: 'resistor' }, { 1: '5V', 2: 'A' }],
			C1: [{ is: 'capacitor', farads: 1e-6 }, { 1: 'A', 2: 'GND' }],
			R2: [{ is: 'resistor' }, { 1: 'A', 2: 'B' }],
			C2: [{ is: 'capacitor', farads: 1e-7 }, { 1: 'B', 2: 'GND' }]
		}, { R1: { ohms: 1000 }, R2: { ohms: 10_000 } });
		const currents = new BaseHalfBoardCurrents(circuit, circuit.electrical!, { chip: undefined, quiet: new Set<string>() });
		currents.enter(0, undefined, new Map<string, ReadonlyMap<string, BaseHalfBoardPinState>>(), new Set(), solveBaseHalfBoardCircuit(circuit, new Map(), new Set()));
		assert.ok(currents.volts('B', 0.01)! > 4.99);
		// An inductor alone from 5 V through 10 ohms: its current is 0.5 A (1 - e^(-t R / L)).
		const lr = circuitOf({
			J1: [five, { V: '5V', GND: 'GND' }],
			R1: [{ is: 'resistor' }, { 1: '5V', 2: 'A' }],
			L1: [{ is: 'inductor', henries: 1e-3, ohms: 0 }, { 1: 'A', 2: 'GND' }]
		}, { R1: { ohms: 10 } });
		const winding = new BaseHalfBoardCurrents(lr, lr.electrical!, { chip: undefined, quiet: new Set() });
		const levels = solveBaseHalfBoardCircuit(lr, new Map(), new Set());
		winding.enter(0, undefined, new Map(), new Set(), levels);
		winding.enter(1e-4, undefined, new Map(), new Set(), levels);
		assert.ok(Math.abs(winding.windingAmps('L1')! - 0.5 * (1 - Math.exp(-1))) < 1e-12, String(winding.windingAmps('L1')));
		assert.ok(Math.abs(winding.volts('A')! - 5 * Math.exp(-1)) < 1e-9, String(winding.volts('A')));
	});
});
