/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { baseHalfBoardMatrixExponential } from '../../common/basehalfBoardCapacitors.js';
import { BaseHalfBoardModel, BaseHalfBoardPinState, IBaseHalfBoardCircuit, solveBaseHalfBoardCircuit } from '../../common/basehalfBoardCircuit.js';
import { baseHalfBoardCircuitOf } from '../../common/basehalfBoardCircuitOf.js';
import { BaseHalfBoardCurrents, IBaseHalfBoardPartPower } from '../../common/basehalfBoardCurrents.js';
import { baseHalfBoardFiguresSaid } from '../../common/basehalfBoardFiguresSaid.js';
import { baseHalfBoardElectricalOf, baseHalfBoardFarads } from '../../common/basehalfBoardRatings.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { BaseHalfBoardChipMaker, IBaseHalfBoardPress, runBaseHalfBoard, startBaseHalfBoardRun } from '../../common/basehalfBoardRun.js';
import { circuitOf, playedChip } from './basehalfBoardTestPlayed.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';

/**
 * A capacitor holds its charge in a board's run (docs/specs/board-running.md,
 * "A capacitor", "The laws it keeps", D204): its voltage is a state, C·dv/dt =
 * i, carried exactly between the run's moments. Each scene is held to its
 * closed form, worked by hand: the charge through a resistor, a wave of 1 kHz
 * through a filter, a reset held by its capacitor, a button whose bounces the
 * capacitor takes, and the energy it stores.
 */
suite('BaseHalf boards: a capacitor holds its charge, and the RC time constant is kept (D204)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const chip: BaseHalfBoardModel = { is: 'chip', chip: 'atmega328p', clock: 1_000_000, firmware: undefined };
	const supply: BaseHalfBoardModel = { is: 'supply', volts: new Map([['V', 5], ['GND', 0]]) };

	/** 5 V through a resistor into a capacitor to the ground, at the currents' own level, with nothing but time. */
	const charging = (farads = 1e-6, ohms = 10_000, series?: number) => {
		const circuit = circuitOf({
			J1: [supply, { V: '5V', GND: 'GND' }],
			R1: [{ is: 'resistor' }, { 1: '5V', 2: 'OUT' }],
			C1: [{ is: 'capacitor', farads, ...series !== undefined ? { ohms: series } : {} }, { 1: 'OUT', 2: 'GND' }]
		}, { R1: { ohms } });
		const currents = new BaseHalfBoardCurrents(circuit, circuit.electrical!, { chip: undefined, quiet: new Set() });
		const levels = solveBaseHalfBoardCircuit(circuit, new Map(), new Set());
		currents.enter(0, undefined, new Map(), new Set(), levels);
		// A moment of the run's own in the same state, at which it is followed to that time.
		return Object.assign(currents, { at: (time: number) => currents.enter(time, undefined, new Map(), new Set(), levels) });
	};

	test('a capacitor charged through a resistor reaches 63.2% of its supply at RC and 99.3% at 5 RC, as e^(-t/RC) gives, to a microvolt', () => {
		// 10 kilohms and 1 microfarad: RC = 10 ms.
		const currents = charging();
		const law = (t: number) => 5 * (1 - Math.exp(-t / 0.01));
		for (const [t, share] of [[0.01, 0.632], [0.05, 0.993]] as const) {
			const volts = currents.volts('OUT', t)!;
			assert.ok(Math.abs(volts - law(t)) < 1e-6, `${volts} V at ${t} s against ${law(t)} V`);
			assert.strictEqual(Number((volts / 5).toFixed(3)), share);
		}
		// It holds no charge at the start, and its own current is the supply's over the resistor then: 0.5 mA.
		assert.deepStrictEqual([currents.volts('OUT', 0), currents.restVolts('OUT')], [0, 5]);
		// Through a resistance of its own, its series resistance, RC is (10 k + 1 k) times 1 uF.
		const series = charging(1e-6, 10_000, 1000);
		const volts = series.volts('OUT', 0.011)! - 1000 * (5 - series.volts('OUT', 0.011)!) / 10_000;
		assert.ok(Math.abs(volts - 5 * (1 - Math.exp(-1))) < 1e-6, String(volts));
	});

	test('the time it reaches a level is worked out exactly, and asking it at more moments changes nothing', () => {
		const currents = charging();
		// 0.6 of 5 V at RC ln 2.5.
		const at = currents.crossing([['OUT', 1]], 3, 0, 1)!;
		assert.ok(Math.abs(at - 0.01 * Math.log(2.5)) < 1e-12, String(at));
		// The voltage at 30 ms is the same whether it was asked at 10 ms and 20 ms first or not.
		const once = charging().volts('OUT', 0.03);
		const asked = charging();
		asked.volts('OUT', 0.01);
		asked.volts('OUT', 0.02);
		assert.strictEqual(asked.volts('OUT', 0.03), once);
	});

	test('two capacitors that share a way are carried together by their matrix: a ladder of two filters against its own closed form', () => {
		// R1 = 1 k into C1 = 1 uF, then R2 = 10 k into C2 = 100 nF. Their voltages follow dv/dt = A·v + b, whose answer the
		// exponential of A gives exactly; held against a fine step of the same equations by Runge and Kutta.
		const circuit = circuitOf({
			J1: [supply, { V: '5V', GND: 'GND' }],
			R1: [{ is: 'resistor' }, { 1: '5V', 2: 'A' }],
			C1: [{ is: 'capacitor', farads: 1e-6 }, { 1: 'A', 2: 'GND' }],
			R2: [{ is: 'resistor' }, { 1: 'A', 2: 'B' }],
			C2: [{ is: 'capacitor', farads: 1e-7 }, { 1: 'B', 2: 'GND' }]
		}, { R1: { ohms: 1000 }, R2: { ohms: 10_000 } });
		const currents = new BaseHalfBoardCurrents(circuit, circuit.electrical!, { chip: undefined, quiet: new Set() });
		currents.enter(0, undefined, new Map(), new Set(), solveBaseHalfBoardCircuit(circuit, new Map(), new Set()));
		const step = (a: number, b: number) => [((5 - a) / 1000 - (a - b) / 10_000) / 1e-6, ((a - b) / 10_000) / 1e-7];
		let a = 0, b = 0;
		const h = 1e-7;
		for (let t = 0; t < 0.002 - h / 2; t += h) {
			const k1 = step(a, b), k2 = step(a + k1[0] * h / 2, b + k1[1] * h / 2), k3 = step(a + k2[0] * h / 2, b + k2[1] * h / 2), k4 = step(a + k3[0] * h, b + k3[1] * h);
			a += (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]) * h / 6;
			b += (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]) * h / 6;
		}
		assert.ok(Math.abs(currents.volts('A', 0.002)! - a) < 1e-6 && Math.abs(currents.volts('B', 0.002)! - b) < 1e-6, `${currents.volts('A', 0.002)}, ${currents.volts('B', 0.002)} against ${a}, ${b}`);
		// And the exponential itself, of a matrix whose own is known: [[-1, 1], [0, -2]] for a time of 1.
		const e = baseHalfBoardMatrixExponential(Float64Array.from([-1, 1, 0, -2]), 2, 1);
		const known = [Math.exp(-1), Math.exp(-1) - Math.exp(-2), 0, Math.exp(-2)];
		assert.ok(known.every((value, index) => Math.abs(e[index] - value) < 1e-15), String(e));
	});

	test('the power the supply gives is what the resistor loses and the capacitor stores, its stored energy CV^2/2 changing at the rate the run says', () => {
		const currents = charging();
		currents.at(0.01);
		const powers = currents.power()!;
		const sum = (of: (power: IBaseHalfBoardPartPower) => number) => [...powers.values()].reduce((total, power) => total + of(power), 0);
		const given = sum(power => power.given), used = sum(power => power.delivered + power.lost + (power.stored ?? 0));
		// At RC: the current is 0.5 mA / e, the supply gives 5 V times it, the resistor loses its square times 10 k.
		const amps = 0.0005 * Math.exp(-1);
		assert.ok(Math.abs(given - 5 * amps) < 1e-12 && Math.abs(powers.get('R1')!.lost - amps * amps * 10_000) < 1e-12, JSON.stringify([...powers]));
		assert.ok(Math.abs(given - used) <= 1e-9 * given, `the supply gives ${given} W, and the parts take ${used} W`);
		// What the capacitor stores is the rate of its energy, CV^2/2, by its voltage a microsecond either side.
		const energy = (t: number) => 0.5 * 1e-6 * currents.volts('OUT', t)! ** 2;
		const rate = (energy(0.010001) - energy(0.009999)) / 2e-6;
		assert.ok(Math.abs(powers.get('C1')!.stored! - rate) < 1e-9, `${powers.get('C1')!.stored} W against ${rate} W`);
		// Over the run, the supply gives the charge the capacitor took: C times its voltage at 50 ms, as a mean over the 50 ms.
		const report = currents.report(0.05);
		assert.strictEqual(report.supplies!.J1.average, Number((1e-6 * 5 * (1 - Math.exp(-5)) / 0.05).toPrecision(3)));
	});

	/** A board with a chip played by a script, and the request that runs it. */
	const run = (circuit: IBaseHalfBoardCircuit, chipMaker: BaseHalfBoardChipMaker, seconds: number, presses: readonly IBaseHalfBoardPress[] = [], watch?: readonly string[]) =>
		runBaseHalfBoard(circuit, new Uint8Array(2), chipMaker, { for: seconds, presses }, watch ? { watch } : {});

	test('a filter of 10 k and 1 uF turns a wave of 1 kHz into its mean, V times its duty, with a ripple near V D (1 - D) / (f R C)', () => {
		for (const duty of [0.5, 0.25]) {
			// The pin drives through its own 25 ohms at 5 V, which add to the 10 k: RC = 10.025 ms.
			const circuit = circuitOf({
				J1: [supply, { V: '5V', GND: 'GND' }],
				U1: [chip, { VCC: '5V', GND: 'GND', PB1: 'PWM' }],
				R1: [{ is: 'resistor' }, { 1: 'PWM', 2: 'OUT' }],
				C1: [{ is: 'capacitor', farads: 1e-6 }, { 1: 'OUT', 2: 'GND' }]
			}, { R1: { ohms: 10_000 } });
			const high = 1000 * duty;
			const wave = playedChip(['PB1'], 50, (cycle, io) => io.set('PB1', cycle % 1000 < high ? 'high' : 'low'));
			const runner = startBaseHalfBoardRun(circuit, new Uint8Array(2), wave);
			// After fifteen of its time constants, one period sampled a thousand times, and at its two edges.
			runner.advance(0.15);
			const samples: number[] = [];
			for (let k = 1; k <= 1000; k++) {
				runner.advance(0.15 + k * 1e-6);
				samples.push(runner.volts('OUT')!);
			}
			const mean = samples.reduce((sum, value) => sum + value, 0) / samples.length;
			const ripple = Math.max(...samples) - Math.min(...samples);
			const rc = 10_025e-6, f = 1000;
			const byHand = 5 * duty * (1 - duty) / (f * rc);
			const exact = 5 * (1 - Math.exp(-duty / f / rc)) * (1 - Math.exp(-(1 - duty) / f / rc)) / (1 - Math.exp(-1 / f / rc));
			assert.ok(Math.abs(mean - 5 * duty) < 2e-3, `duty ${duty}: mean ${mean} V against ${5 * duty} V`);
			assert.ok(Math.abs(ripple - exact) < 1e-4 && Math.abs(ripple - byHand) < 0.01 * byHand, `duty ${duty}: ripple ${ripple} V against ${exact} V exactly and ${byHand} V by hand`);
		}
	});

	test('10 k and 1 uF on RESET hold the chip in reset until RESET rises to 0.9 of its supply, at RC ln 10; a press of a reset button holds it again', () => {
		const circuit = circuitOf({
			J1: [supply, { V: '5V', GND: 'GND' }],
			U1: [chip, { VCC: '5V', GND: 'GND', RESET: 'RST', PB5: 'LED' }],
			R1: [{ is: 'resistor' }, { 1: '5V', 2: 'RST' }],
			C1: [{ is: 'capacitor', farads: 1e-6 }, { 1: 'RST', 2: 'GND' }],
			SW1: [{ is: 'button' }, { 1: 'RST', 2: 'GND' }],
			R2: [{ is: 'resistor' }, { 1: 'LED', 2: 'GND' }]
		}, { R1: { ohms: 10_000 }, R2: { ohms: 1000 } });
		// The firmware lights its light from its reset.
		const lights = playedChip(['PB5'], 10, (_cycle, io) => io.set('PB5', 'high'));
		// RC ln 10 = 23.026 ms; pressed at 0.1 s for 5 ms, it is held again, and let go 23.026 ms after the button opens.
		const report = run(circuit, lights, 0.2, [{ part: 'SW1', at: 0.1, for: 0.005 }], ['LED']);
		const byHand = 0.01 * Math.log(10);
		assert.deepStrictEqual([report.ok, report.chip?.reset, report.chip?.powered], [true, [[0, Number(byHand.toFixed(6))], [0.1, Number((0.105 + byHand).toFixed(6))]], undefined]);
		assert.deepStrictEqual(report.watched?.LED.at, [[0, 'low'], [0.023026, 'high'], [0.1, 'low'], [0.128026, 'high']]);
		// Without the capacitor it runs from the start, and the button holds it only while it is pressed.
		const bare = circuitOf({
			J1: [supply, { V: '5V', GND: 'GND' }],
			U1: [chip, { VCC: '5V', GND: 'GND', RESET: 'RST', PB5: 'LED' }],
			R1: [{ is: 'resistor' }, { 1: '5V', 2: 'RST' }],
			SW1: [{ is: 'button' }, { 1: 'RST', 2: 'GND' }],
			R2: [{ is: 'resistor' }, { 1: 'LED', 2: 'GND' }]
		}, { R1: { ohms: 10_000 }, R2: { ohms: 1000 } });
		assert.deepStrictEqual(run(bare, lights, 0.2, [{ part: 'SW1', at: 0.1, for: 0.005 }], ['LED']).watched?.LED.at, [[0, 'low'], [0, 'high'], [0.1, 'low'], [0.105, 'high']]);
	});

	test('a button whose contact bounces is read once a press with a capacitor of 1 uF on its 10 k pull-up, and once a bounce without it', () => {
		const board = (filtered: boolean) => circuitOf({
			J1: [supply, { V: '5V', GND: 'GND' }],
			U1: [chip, { VCC: '5V', GND: 'GND', PD2: 'BTN' }],
			R1: [{ is: 'resistor' }, { 1: '5V', 2: 'BTN' }],
			SW1: [{ is: 'button' }, { 1: 'BTN', 2: 'GND' }],
			...filtered ? { C1: [{ is: 'capacitor', farads: 1e-6 }, { 1: 'BTN', 2: 'GND' }] as [BaseHalfBoardModel, Record<string, string>] } : {}
		}, { R1: { ohms: 10_000 } });
		// The firmware reads its pin every 10 us and counts each fall and each rise from 50 ms on, when the capacitor has charged from
		// its start (it rises at RC ln 2.5, 9.163 ms), with the time of the last rise.
		const counted = () => {
			const seen = { falls: 0, rises: 0, risen: 0 };
			let last: boolean | undefined;
			const maker = playedChip(['PD2'], 10, (cycle, io) => {
				const now = io.read('PD2');
				if (last !== undefined && now !== last && cycle >= 50_000) {
					seen[now ? 'rises' : 'falls']++;
					if (now) {
						seen.risen = cycle / 1e6;
					}
				}
				last = now;
			});
			return { seen, maker };
		};
		// Pressed, its contact bounces open three times in a millisecond; let go, it bounces shut twice.
		const bounces: IBaseHalfBoardPress[] = [
			{ part: 'SW1', at: 0.1, for: 0.0002 }, { part: 'SW1', at: 0.1004, for: 0.0002 }, { part: 'SW1', at: 0.1008, for: 0.0002 }, { part: 'SW1', at: 0.1012, for: 0.2 },
			{ part: 'SW1', at: 0.3016, for: 0.0001 }, { part: 'SW1', at: 0.302, for: 0.0001 }
		];
		const bare = counted();
		run(board(false), bare.maker, 0.4, bounces);
		assert.deepStrictEqual([bare.seen.falls, bare.seen.rises], [6, 6]);
		// With the capacitor each bounce open charges it by 2% of 5 V at most, and each bounce shut empties it through the contact's
		// 0.1 ohm: one fall, and one rise 9.163 ms (RC ln 2.5) after the contact last opened, at 0.3021 s.
		const filtered = counted();
		const report = run(board(true), filtered.maker, 0.4, bounces, ['BTN']);
		assert.deepStrictEqual([filtered.seen.falls, filtered.seen.rises, report.findings], [1, 1, []]);
		assert.ok(Math.abs(filtered.seen.risen - (0.3021 + 0.01 * Math.log(2.5))) < 2e-5, String(filtered.seen.risen));
		assert.deepStrictEqual(report.watched?.BTN.at.map(([at, level]) => [at, level]), [[0, 'low'], [0.009163, 'high'], [0.1, 'low'], [Number((0.3021 + 0.01 * Math.log(2.5)).toFixed(6)), 'high']]);
	});

	test('a request gives the same report each time, however often the run is asked between', () => {
		const circuit = circuitOf({
			J1: [supply, { V: '5V', GND: 'GND' }],
			U1: [chip, { VCC: '5V', GND: 'GND', PB1: 'PWM' }],
			R1: [{ is: 'resistor' }, { 1: 'PWM', 2: 'OUT' }],
			C1: [{ is: 'capacitor', farads: 1e-6 }, { 1: 'OUT', 2: 'GND' }]
		}, { R1: { ohms: 10_000 } });
		const wave = playedChip(['PB1'], 50, (cycle, io) => io.set('PB1', cycle % 1000 < 300 ? 'high' : 'low'));
		const one = startBaseHalfBoardRun(circuit, new Uint8Array(2), wave);
		one.advance(0.05);
		const other = startBaseHalfBoardRun(circuit, new Uint8Array(2), wave);
		for (let t = 0.0001; t < 0.05; t += 0.0007) {
			other.advance(t);
			other.volts('OUT');
			other.carried();
		}
		other.advance(0.05);
		assert.strictEqual(other.volts('OUT'), one.volts('OUT'));
		assert.deepStrictEqual(JSON.stringify(other.report()), JSON.stringify(one.report()));
	});

	test('a capacitor is read from its file: its farads by its value, its series resistance, its rating, and its leakage', () => {
		assert.deepStrictEqual(['100nF', '100n', '0.1uF', '4u7', '10µF', '1000pF', '2n2', '1F', 'ten'].map(baseHalfBoardFarads), [1e-7, 1e-7, 1e-7, 4.7e-6, 1e-5, 1e-9, 2.2e-9, 1, undefined]);
		const board = (model: string, value = '"1uF"') => `{
			"board": 1, "outline": { "rect": [30, 20] },
			"parts": [
				{ "name": "J1", "footprint": "pinrow2", "at": [-10, 0], "pins": { "V": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "V": 5, "GND": 0 } } },
				{ "name": "C1", "footprint": "0603", "at": [5, 0], "value": ${value}, "model": ${model} }
			],
			"nets": [{ "name": "5V", "pins": ["J1.V", "C1.1"] }, { "name": "GND", "pins": ["J1.GND", "C1.2"] }]
		}`;
		const read = readBaseHalfBoard(board('{ "is": "capacitor", "ohms": 0.05, "volts": 16, "leakage": 0.000003 }'), testFootprints);
		assert.deepStrictEqual(read.errors, undefined);
		assert.deepStrictEqual(baseHalfBoardCircuitOf(read.board!).electrical?.parts.get('C1'), { is: 'capacitor', farads: 1e-6, ohms: 0.05, volts: 16, leakOhms: 16 / 0.000003, ripple: undefined });
		// Without its rated voltage it is held to none, which the report's figures say (D196).
		const plain = readBaseHalfBoard(board('"capacitor"', '"4u7"'), testFootprints);
		const plainCircuit = baseHalfBoardCircuitOf(plain.board!);
		assert.deepStrictEqual(plainCircuit.electrical?.parts.get('C1'), { is: 'capacitor', farads: 4.7e-6, ohms: 0, volts: undefined, leakOhms: undefined, ripple: undefined });
		// Its ripple current not given is said too (D206).
		assert.deepStrictEqual(baseHalfBoardFiguresSaid(plainCircuit.parts.find(part => part.name === 'C1')!, plainCircuit.electrical?.parts.get('C1'), true, false), { unchecked: { volts: 'its rated voltage is not held', ripple: 'its ripple current is not held: give the ripple current its data sheet gives, "ripple", in amperes rms' } });
		const errors = (text: string) => readBaseHalfBoard(text, testFootprints).errors?.map(error => error.message);
		assert.deepStrictEqual(errors(board('{ "is": "capacitor", "leakage": 0.000003 }')), ['"leakage" is the current the capacitor leaks at its rated voltage, as its data sheet gives it: give that voltage as "volts" too.']);
		// A value that is no number of farads is an error of the file at its value, in a run of a board with a supply.
		assert.match(baseHalfBoardElectricalOf(readBaseHalfBoard(board('"capacitor"', '"big"'), testFootprints).board!).errors![0].message, /^The "value" of a capacitor is its farads in a run of a board with a supply/);
	});

	test('a capacitor above the voltage it is rated for is found', () => {
		const circuit = circuitOf({
			J1: [supply, { V: '5V', GND: 'GND' }],
			R1: [{ is: 'resistor' }, { 1: '5V', 2: 'OUT' }],
			C1: [{ is: 'capacitor', farads: 1e-6, volts: 4 }, { 1: 'OUT', 2: 'GND' }]
		}, { R1: { ohms: 1000 } });
		const currents = new BaseHalfBoardCurrents(circuit, circuit.electrical!, { chip: undefined, quiet: new Set() });
		const levels = solveBaseHalfBoardCircuit(circuit, new Map<string, BaseHalfBoardPinState>(), new Set());
		assert.deepStrictEqual(currents.enter(0, undefined, new Map(), new Set(), levels), []);
		// It passes 4 V at RC ln 5 = 1.609 ms; at 2 ms the run is past it.
		const found = currents.enter(0.002, undefined, new Map(), new Set(), levels);
		assert.deepStrictEqual(found.map(finding => [finding.kind, finding.where]), [['over rating', 'C1']]);
		assert.match(found[0].message, /^C1 is at 4\.32 V from 0\.002 s, above the 4 V it is rated for\./);
	});
});
