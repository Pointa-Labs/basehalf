/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfBoardCircuit } from '../../common/basehalfBoardCircuit.js';
import { baseHalfBoardCircuitOf } from '../../common/basehalfBoardCircuitOf.js';
import { baseHalfBoardLightCurve } from '../../common/basehalfBoardRatings.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { IBaseHalfBoardRunner, runBaseHalfBoard, startBaseHalfBoardRun } from '../../common/basehalfBoardRun.js';
import { playedChip } from './basehalfBoardTestPlayed.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';

/**
 * A part follows its input at every moment (docs/specs/board-running.md,
 * "Capacitors and windings in one state", D211): within a state, a regulator,
 * a light, and a diode stay on a piece only while what the capacitors carry
 * keeps them there. A regulator at its power-up gives nothing, then drops its
 * line from its input, and holds its output from the moment its input less
 * what it drops reaches it, never above its input and never with less than no
 * heat; a light fed by a capacitor that discharges follows its own curve. Each
 * against a fine step of Runge and Kutta of the same law.
 */
suite('BaseHalf boards: a part follows its input at every moment, on the piece its input puts it on (D211)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	function circuitOf(text: string): IBaseHalfBoardCircuit {
		const reading = readBaseHalfBoard(text, testFootprints);
		assert.deepStrictEqual(reading.errors, undefined);
		return baseHalfBoardCircuitOf(reading.board!);
	}
	const idle = playedChip([], 1000, () => { });
	const pads = (count: number) => `{ "pads": [${Array.from({ length: count }, (_, index) => `{ "pin": ${index + 1}, "at": [${index * 1.27}, 0], "size": [0.6, 1.5] }`).join(', ')}] }`;

	/**
	 * 5 V through 1 ohm into 10 uF on the regulator's input; its output of 3.3 V on 1 uF and 330 ohms. A dropout of 0.25 V at
	 * 0.6 A in proportion to its current, 0.4167 ohms, and 0.055 mA of its own while it gives.
	 */
	const powerUp = `{
		"board": 1, "outline": { "rect": [40, 30] },
		"parts": [
			{ "name": "J1", "footprint": "pinrow2", "at": [-12, 0], "pins": { "V": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "V": 5, "GND": 0 }, "ohms": 1, "henries": 0 } },
			{ "name": "C1", "footprint": "0603", "at": [-6, 0], "value": "10uF", "model": "capacitor" },
			{ "name": "U2", "footprint": ${pads(3)}, "at": [0, 0], "pins": { "VIN": 1, "GND": 2, "VOUT": 3 }, "model": { "is": "regulator", "volts": 3.3, "dropout": 0.25, "dropoutLeast": 0, "amps": 0.6, "quiescent": 0.000055 } },
			{ "name": "C2", "footprint": "0603", "at": [6, 0], "value": "1uF", "model": "capacitor" },
			{ "name": "RL", "footprint": "0603", "at": [10, 0], "value": "330", "model": "resistor" }
		],
		"nets": [{ "name": "VIN", "pins": ["J1.V", "C1.1", "U2.VIN"] }, { "name": "GND", "pins": ["J1.GND", "C1.2", "U2.GND", "C2.2", "RL.2"] }, { "name": "VOUT", "pins": ["U2.VOUT", "C2.1", "RL.1"] }]
	}`;

	/** The same law by a fine step: in dropout C1 dA/dt = (5 - A) / 1 - (A - B) / Rd - q, C2 dB/dt = (A - B) / Rd - B / 330; then held at 3.3 V. */
	function stepped(until: number): { readonly at: (time: number) => readonly [number, number]; readonly holds: number } {
		const rd = 0.25 / 0.6, q = 0.000055, h = 1e-9;
		const samples: [number, number][] = [];
		let a = 0, b = 0, holds = Infinity;
		const slope = (va: number, vb: number, held: boolean): [number, number] => held
			? [((5 - va) / 1 - 3.3 / 330 - q) / 10e-6, 0]
			: [((5 - va) / 1 - (va - vb) / rd - q) / 10e-6, ((va - vb) / rd - vb / 330) / 1e-6];
		for (let k = 0; k * h <= until; k++) {
			samples.push([a, b]);
			const held = holds < Infinity;
			const [k1a, k1b] = slope(a, b, held);
			const [k2a, k2b] = slope(a + k1a * h / 2, b + k1b * h / 2, held);
			const [k3a, k3b] = slope(a + k2a * h / 2, b + k2b * h / 2, held);
			const [k4a, k4b] = slope(a + k3a * h, b + k3b * h, held);
			a += (k1a + 2 * k2a + 2 * k3a + k4a) * h / 6;
			const nextB = held ? 3.3 : b + (k1b + 2 * k2b + 2 * k3b + k4b) * h / 6;
			if (!held && nextB >= 3.3) {
				holds = (k + (3.3 - b) / (nextB - b)) * h;
				b = 3.3;
			} else {
				b = nextB;
			}
		}
		return { at: time => samples[Math.round(time / h)], holds };
	}

	test('a regulator at its power-up gives nothing, then drops its line from its input, and holds its output from when its input less its drop reaches it, as a fine step gives it', () => {
		const runner: IBaseHalfBoardRunner = startBaseHalfBoardRun(circuitOf(powerUp), undefined, idle);
		const law = stepped(60e-6);
		// It holds its output some microseconds in, where its input less its drop reaches 3.3 V.
		assert.ok(law.holds > 5e-6 && law.holds < 40e-6, String(law.holds));
		for (let k = 1; k <= 60; k++) {
			const time = k * 1e-6;
			runner.advance(time);
			const input = runner.volts('VIN')!, output = runner.volts('VOUT')!;
			const [a, b] = law.at(time);
			assert.ok(Math.abs(input - a) < 2e-5 && Math.abs(output - b) < 2e-5, `at ${time} s: ${input} and ${output} V, by the law ${a} and ${b} V`);
			// Never above its input, and never above what it holds.
			assert.ok(output <= input + 1e-9 && output <= 3.3 + 1e-9, `at ${time} s: ${output} V out of ${input} V`);
		}
		// Its heat is never below 0: its most is with its current, and it gave nothing while its input was 0.
		const report = runner.report();
		assert.ok(report.currents!.parts!.U2.watts! >= 0, JSON.stringify(report.currents!.parts!.U2));
	});

	test('a regulator that drops more than a volt at no current gives nothing while its input is below that, and its rail behind a diode and a lead comes up in microseconds', () => {
		// 12 V through 0.2 ohm and its lead's 1 uH, a Schottky of 0.5 V at 3 A, and 100 uF; a regulator of 5 V that drops 1.4 V at no
		// current and 2 V at 1.5 A, onto 10 uF and 1 kilohm: the trial's plotter, whose chip had power only 57 ms in.
		const text = `{
			"board": 1, "outline": { "rect": [40, 30] },
			"parts": [
				{ "name": "J1", "footprint": "pinrow2", "at": [-12, 0], "pins": { "V": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "V": 12, "GND": 0 }, "ohms": 0.2, "henries": 0.000001 } },
				{ "name": "D1", "footprint": ${pads(2)}, "at": [-8, 0], "pins": { "A": 1, "K": 2 }, "model": { "is": "diode", "volts": 0.5, "amps": 3 } },
				{ "name": "C1", "footprint": "0603", "at": [-4, 0], "value": "100uF", "model": "capacitor" },
				{ "name": "U1", "footprint": ${pads(3)}, "at": [0, 0], "pins": { "VIN": 1, "GND": 2, "VOUT": 3 }, "model": { "is": "regulator", "volts": 5, "dropout": 2, "dropoutLeast": 1.4, "amps": 1.5 } },
				{ "name": "C2", "footprint": "0603", "at": [6, 0], "value": "10uF", "model": "capacitor" },
				{ "name": "RL", "footprint": "0603", "at": [10, 0], "value": "1k", "model": "resistor" }
			],
			"nets": [{ "name": "V", "pins": ["J1.V", "D1.A"] }, { "name": "VIN", "pins": ["D1.K", "C1.1", "U1.VIN"] }, { "name": "GND", "pins": ["J1.GND", "C1.2", "U1.GND", "C2.2", "RL.2"] },
				{ "name": "VOUT", "pins": ["U1.VOUT", "C2.1", "RL.1"] }]
		}`;
		const runner = startBaseHalfBoardRun(circuitOf(text), undefined, idle);
		for (let k = 1; k <= 200; k++) {
			runner.advance(k * 1e-6);
			const input = runner.volts('VIN')!, output = runner.volts('VOUT')!;
			// While it gives, its input less its output is at least what it drops at no current, or it holds its 5 V.
			assert.ok(output < 1e-6 || input - output >= 1.4 - 1e-6 || Math.abs(output - 5) < 1e-6, `at ${k} us: ${input} V in, ${output} V out`);
		}
		// It holds its 5 V within 200 us of the power coming on.
		assert.ok(Math.abs(runner.volts('VOUT')! - 5) < 1e-6, String(runner.volts('VOUT')));
		// Its most, as the capacitor on its output charged through it, is said beside it: the run does not follow its limit of its current.
		const report = runner.report();
		assert.ok(/^It gave [\d.]+ A at [\d.]+ s, above the 1\.5 A it gives for good: what it gives at a moment, as the capacitors on its output charge through it, is held to no rating, and the run does not follow its own limit of its current/.test(report.currents!.parts!.U1.note ?? ''), JSON.stringify(report.currents!.parts!.U1));
	});

	test('a light fed by a capacitor that discharges follows its own curve, and is lit while it carries 1 mA', () => {
		// A key from 5 V to C1 of 100 uF, held for 0.1 s and let go; C1 through 1 kilohm into a red light, and 10 megohms across it.
		const text = `{
			"board": 1, "outline": { "rect": [40, 30] },
			"parts": [
				{ "name": "J1", "footprint": "pinrow2", "at": [-12, 0], "pins": { "V": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "V": 5, "GND": 0 }, "henries": 0 } },
				{ "name": "SW1", "footprint": "0603", "at": [-6, 0], "value": "key", "model": "button" },
				{ "name": "C1", "footprint": "0603", "at": [0, 0], "value": "100uF", "model": "capacitor" },
				{ "name": "R2", "footprint": "0603", "at": [0, 4], "value": "10M", "model": "resistor" },
				{ "name": "R1", "footprint": "0603", "at": [6, 0], "value": "1k", "model": "resistor" },
				{ "name": "D1", "footprint": ${pads(2)}, "at": [10, 0], "value": "red", "pins": { "A": 1, "K": 2 }, "model": "led" }
			],
			"nets": [{ "name": "V", "pins": ["J1.V", "SW1.1"] }, { "name": "A", "pins": ["SW1.2", "C1.1", "R2.1", "R1.1"] }, { "name": "B", "pins": ["R1.2", "D1.A"] }, { "name": "GND", "pins": ["J1.GND", "C1.2", "R2.2", "D1.K"] }]
		}`;
		const report = runBaseHalfBoard(circuitOf(text), undefined, idle, { for: 0.6, presses: [{ part: 'SW1', at: 0, for: 0.1 }] });
		// The light's curve as the run lays it out, and the capacitor's discharge through 1 kilohm into it by a fine step.
		const curve = baseHalfBoardLightCurve(2);
		const lightAt = (volts: number): number => {
			// The current at which the capacitor's voltage is 1 kilohm's drop and the light's.
			let low = 0, high = 0.01;
			for (let k = 0; k < 48; k++) {
				const middle = (low + high) / 2;
				const piece = curve.findIndex(([, amps], index) => index > 0 && middle <= amps);
				const [v0, i0] = curve[Math.max(0, (piece < 0 ? curve.length - 1 : piece) - 1)], [v1, i1] = curve[piece < 0 ? curve.length - 1 : piece];
				const light = v0 + (v1 - v0) / (i1 - i0) * (middle - i0);
				if (middle * 1000 + light < volts) {
					low = middle;
				} else {
					high = middle;
				}
			}
			return volts > curve[0][0] ? low : 0;
		};
		// From 5 V at the key's release, by a step of Runge and Kutta of 10 us, a ten-thousandth of its time constant.
		let volts = 5, dark: number | undefined;
		const h = 1e-5;
		const slope = (v: number) => -(lightAt(v) + v / 1e7) / 100e-6;
		for (let time = 0; dark === undefined && time < 0.5; time += h) {
			const k1 = slope(volts), k2 = slope(volts + k1 * h / 2), k3 = slope(volts + k2 * h / 2), k4 = slope(volts + k3 * h);
			const next = volts + (k1 + 2 * k2 + 2 * k3 + k4) * h / 6;
			if (lightAt(next) < 0.001) {
				// Between the two steps, in proportion to its current.
				const before = lightAt(volts), after = lightAt(next);
				dark = 0.1 + time + h * (before - 0.001) / (before - after);
			}
			volts = next;
		}
		// Lit from when C1, charging through the key's 0.1 ohm, brings it to 1 mA, to where its current falls below 1 mA again, within a
		// few steps of the law: 5 V (1 - e^(-t / 10 us)) reaches 1 kilohm's 1 V and the light's own voltage at 1 mA.
		let low = 0, high = 5;
		for (let k = 0; k < 60; k++) {
			const middle = (low + high) / 2;
			if (lightAt(middle) < 0.001) {
				low = middle;
			} else {
				high = middle;
			}
		}
		const lit = -1e-5 * Math.log(1 - high / 5);
		const spans = (report.lights.D1 as { readonly on?: readonly (readonly [number, number])[] }).on ?? [];
		assert.ok(spans.length === 1 && Math.abs(spans[0][0] - lit) < 5e-7 && Math.abs(spans[0][1] - dark!) < 1e-4, `${JSON.stringify(report.lights.D1)} against lit at ${lit} and dark at ${dark}`);
	});
});
