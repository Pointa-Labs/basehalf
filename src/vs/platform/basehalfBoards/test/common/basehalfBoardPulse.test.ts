/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { baseHalfBoardStateSquare, baseHalfBoardStateWays } from '../../common/basehalfBoardCapacitors.js';
import { BaseHalfBoardModel, BaseHalfBoardPinState, IBaseHalfBoardCircuit, solveBaseHalfBoardCircuit } from '../../common/basehalfBoardCircuit.js';
import { baseHalfBoardCircuitOf } from '../../common/basehalfBoardCircuitOf.js';
import { BaseHalfBoardCurrents } from '../../common/basehalfBoardCurrents.js';
import { solveBaseHalfBoardDc } from '../../common/basehalfBoardDc.js';
import { baseHalfBoardFiguresSaid } from '../../common/basehalfBoardFiguresSaid.js';
import { baseHalfBoardElectricalOf, baseHalfBoardHenries } from '../../common/basehalfBoardRatings.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { BaseHalfBoardChipMaker, runBaseHalfBoard } from '../../common/basehalfBoardRun.js';
import { circuitOf, playedChip } from './basehalfBoardTestPlayed.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';

/**
 * A pulse is held to its part's rating (docs/specs/board-running.md, "A
 * pulse", D206): the peaks a run takes at its moments, with what its
 * capacitors and windings carry then, against what a part takes in a pulse,
 * from its data sheet: a pin of the chip's absolute maximum, a diode's surge
 * current with its width, a MOSFET's pulsed drain current, and a
 * capacitor's ripple current by its rms over each second. A part that gives
 * no figure of a pulse is held to none. And the inductor that a winding of a
 * board is, read from its file.
 */
suite('BaseHalf boards: a pulse is held to its part\'s rating, and an inductor is a part (D206)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const chip: BaseHalfBoardModel = { is: 'chip', chip: 'atmega328p', clock: 1_000_000, firmware: undefined };
	const five: BaseHalfBoardModel = { is: 'supply', volts: new Map([['V', 5], ['GND', 0]]) };
	const run = (circuit: IBaseHalfBoardCircuit, maker: BaseHalfBoardChipMaker, seconds: number) => runBaseHalfBoard(circuit, new Uint8Array(2), maker, { for: seconds, presses: [] });
	/** A firmware that drives PB1 high from 0.1 s. */
	const rises = playedChip(['PB1'], 100, (cycle, io) => io.set('PB1', cycle >= 100_000 ? 'high' : 'low'));

	test('a pin that drives 100 uF with no resistor is over its absolute maximum, with its peak, its time, the capacitor, and the resistor that keeps it within it', () => {
		const bare = circuitOf({
			J1: [five, { V: '5V', GND: 'GND' }],
			U1: [chip, { VCC: '5V', GND: 'GND', PB1: 'OUT' }],
			C1: [{ is: 'capacitor', farads: 1e-4 }, { 1: 'OUT', 2: 'GND' }]
		});
		// The pin's 25 ohms at 5 V into the empty capacitor: 200 mA at 0.1 s, against its 40 mA (A, section 29.1). 25 x (0.2 / 0.04 - 1)
		// = 100 ohms more keeps it at 40 mA.
		const report = run(bare, rises, 0.2);
		assert.deepStrictEqual(report.findings.map(finding => [finding.kind, finding.where, finding.at]), [['over rating', 'U1.PB1', 0.1]]);
		assert.strictEqual(report.findings[0].message, 'U1.PB1 carries 200 mA at 0.1 s as C1 charges, above its absolute maximum of 40 mA. A resistor of at least 100 ohms between U1.PB1 and C1 keeps it within it.');
		assert.deepStrictEqual(report.currents?.parts?.['U1'].pins?.['PB1'], { amps: 0.2, at: 0.1 });
		// With 220 ohms between them its peak is 5 / 245 A, 20.4 mA, within it.
		const resisted = circuitOf({
			J1: [five, { V: '5V', GND: 'GND' }],
			U1: [chip, { VCC: '5V', GND: 'GND', PB1: 'PIN' }],
			R1: [{ is: 'resistor' }, { 1: 'PIN', 2: 'OUT' }],
			C1: [{ is: 'capacitor', farads: 1e-4 }, { 1: 'OUT', 2: 'GND' }]
		}, { R1: { ohms: 220 } });
		const within = run(resisted, rises, 0.2);
		assert.deepStrictEqual(within.findings, []);
		// Its peak is no current it carries for good: no note of its recommended 20 mA, which what lasts is held to.
		assert.deepStrictEqual(within.currents?.parts?.['U1'].pins?.['PB1'], { amps: 0.0204, at: 0.1 });
	});

	/** 12 V of 0.05 ohms through a 1N4001 to 12 ohms of load and a capacitor that is empty at the start. */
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

	test('a diode above its surge current is over its rating; a current above its amps for longer than the width of its surge is said beside it', () => {
		const rated: BaseHalfBoardModel = { is: 'diode', volts: 0.93, amps: 1, surge: 30, surgeSeconds: 0.0083 };
		// At its start the capacitor is empty: the diode, on the piece of its curve of its 0.92 A at rest, carries 63.6 A into it, by
		// (12 V less that piece's 0.804 V) over 0.05 ohms and the piece's 0.126. A surge given without its width is held by its peak.
		const { found } = atMoments(rectifier(1e-3, 0.05, { is: 'diode', volts: 0.93, amps: 1, surge: 30 }), [0, 0.001]);
		assert.deepStrictEqual(found.map(finding => [finding.kind, finding.where]), [['over rating', 'D1']]);
		assert.strictEqual(found[0].message, 'D1 carries 63.6 A forward at 0 s as C1 charges, above its surge current of 30 A. A resistance of at least 0.2 ohms more in the way of C1, or a smaller capacitor, keeps it within it.');
		// With its width, 8.3 ms, the pulse is held by its I²t (D240): falling by 0.1736 ms toward 0.92 A, it takes 0.92² x 0.0083 +
		// 2 x 0.92 x 62.64 x 0.1736e-3 + 62.64² x 0.1736e-3 / 2 = 0.368 A²s over the width; its heat at the junction is at most 42.9% of
		// the hottest of a half sine of 30 A (D240).
		const widthGiven = atMoments(rectifier(1e-3, 0.05, rated), [0, 0.01]);
		assert.deepStrictEqual(widthGiven.found, []);
		assert.strictEqual(widthGiven.currents.report(0.01).parts?.['D1'].note, 'At 0 s it carries 63.6 A forward, above its surge current of 30 A: its data sheet gives that peak for a single half sine of 8.3 ms, whose heat, 3.73 A\u00b2s, a pulse of up to that width is held to, not its peak. Its largest pulse, from 0 s, took 0.368 A\u00b2s over its 8.3 ms (63.6 A at its peak), and made its junction at most 42.9% as hot as its surge\'s half sine of 3.73 A\u00b2s does.');
		// Through 1 ohm of supply into 100 mF, 9.9 A at most, within its 30 A; but above its 1 A for longer than 8.3 ms.
		const slow = atMoments(rectifier(0.1, 1, rated), Array.from({ length: 21 }, (_, k) => k * 0.001));
		assert.deepStrictEqual(slow.found, []);
		const report = slow.currents.report(0.02);
		assert.strictEqual(report.parts?.['D1'].note, 'From 0 s it carries more than its 1 A for longer than the 8.3 ms its "surge" is given for: its data sheet gives nothing for such a pulse.');
		// A diode that gives no surge is held to none, and says so.
		const plain = atMoments(rectifier(1e-3, 0.05, { is: 'diode', volts: 0.93, amps: 1 }), [0, 0.001]);
		assert.deepStrictEqual(plain.found, []);
	});

	test('a MOSFET that empties a capacitor is held to its pulsed drain current', () => {
		const circuit = (pulse?: number) => circuitOf({
			J1: [five, { V: '5V', GND: 'GND' }],
			U1: [chip, { VCC: '5V', GND: 'GND', PB1: 'GATE' }],
			R1: [{ is: 'resistor' }, { 1: '5V', 2: 'D' }],
			C1: [{ is: 'capacitor', farads: 1e-4 }, { 1: 'D', 2: 'GND' }],
			Q1: [{ is: 'mosfet', ohms: 0.05, ...pulse !== undefined ? { pulse } : {} }, { G: 'GATE', D: 'D', S: 'GND' }]
		}, { R1: { ohms: 1000 } });
		// The capacitor charges through 1 k for 0.1 s, its time constant, to 5 (1 - 1/e) = 3.16 V; the MOSFET then empties it through its
		// 0.05 ohms: 63.2 A at 0.1 s, and 0.05 x (63.2 / 30 - 1) ohms more keep it at 30 A.
		const held = run(circuit(30), rises, 0.2);
		assert.deepStrictEqual(held.findings.map(finding => [finding.kind, finding.where, finding.at]), [['over rating', 'Q1', 0.1]]);
		assert.strictEqual(held.findings[0].message, 'Q1 carries 63.2 A at 0.1 s as C1 charges, above its pulsed drain current of 30 A. A resistance of at least 0.056 ohms more in the way of C1, or a smaller capacitor, keeps it within it.');
		const free = run(circuit(), rises, 0.2);
		assert.deepStrictEqual([free.findings, free.figures?.Q1?.unchecked?.pulse], [[], 'the most current of a pulse is not held: give its pulsed drain current, "pulse", with the width it is given for, "pulseSeconds", where its data sheet gives one']);
	});

	test('a capacitor whose ripple over a second is above its ripple current is over its rating, its rms worked out exactly', () => {
		// A pin's wave of 1 kHz through 175 ohms (200 with the pin's) into 5 uF: an rms of 12.38 mA over the first second, by the
		// exponentials of each half period summed by hand, above a ripple current of 10 mA. Its peak into the empty capacitor, 25 mA,
		// is within the pin's 40 mA.
		const board = (ripple: number) => circuitOf({
			J1: [five, { V: '5V', GND: 'GND' }],
			U1: [chip, { VCC: '5V', GND: 'GND', PB1: 'PWM' }],
			R1: [{ is: 'resistor' }, { 1: 'PWM', 2: 'OUT' }],
			C1: [{ is: 'capacitor', farads: 5e-6, ripple }, { 1: 'OUT', 2: 'GND' }]
		}, { R1: { ohms: 175 } });
		const wave = playedChip(['PB1'], 50, (cycle, io) => io.set('PB1', cycle % 1000 < 500 ? 'high' : 'low'));
		const report = run(board(0.01), wave, 1.5);
		assert.deepStrictEqual(report.findings.map(finding => [finding.kind, finding.where, finding.at]), [['over rating', 'C1', 1]]);
		assert.strictEqual(report.findings[0].message, 'C1 carries 12.4 mA rms over the second from 0 s, above the 10 mA ripple current it is rated for. A capacitor rated for more ripple, several side by side, or more resistance or inductance before it keeps it in its rating.');
		// Rated for 12.5 mA it is within it; a run of 0.3 s holds its second as a whole second: 6.78 mA over it, above 6.5 mA.
		assert.deepStrictEqual(run(board(0.0125), wave, 1.5).findings, []);
		const cut = run(board(0.0065), wave, 0.3);
		assert.deepStrictEqual(cut.findings.map(finding => [finding.kind, finding.where, finding.at]), [['over rating', 'C1', 0.3]]);
		assert.match(cut.findings[0].message, /^C1 carries 6\.78 mA rms over the second from 0 s/);
	});

	test('the square of a capacitor\'s current over a span is exact alone and in a group: against its closed form, and against a fine step for a ladder', () => {
		// 5 V through 1 k into 1 uF, then 10 k into 100 nF, as the elements of its solve: the square of C1's current over its first 2 ms
		// against Runge and Kutta.
		const units = [{ a: 'A', b: 'GND', farads: 1e-6, ohms: 0, members: [{ index: 0, sign: 1 as const, share: 1 }] }, { a: 'B', b: 'GND', farads: 1e-7, ohms: 0, members: [{ index: 1, sign: 1 as const, share: 1 }] }];
		const elements = [
			{ is: 'source' as const, plus: '5V', minus: '', volts: 5, ohms: 0 }, { is: 'source' as const, plus: 'GND', minus: '', volts: 0, ohms: 0 },
			{ is: 'resistor' as const, a: '5V', b: 'A', ohms: 1000 }, { is: 'resistor' as const, a: 'A', b: 'B', ohms: 10_000 }
		];
		const solved = solveBaseHalfBoardDc(elements).solution!;
		const ways = baseHalfBoardStateWays(units, [], elements, solved)!;
		const rest = Float64Array.of(5, 5), from = Float64Array.of(0, 0);
		const step = (a: number, b: number) => [((5 - a) / 1000 - (a - b) / 10_000) / 1e-6, ((a - b) / 10_000) / 1e-7];
		let a = 0, b = 0, square = 0;
		const h = 1e-8;
		for (let t = 0; t < 0.002 - h / 2; t += h) {
			const current = (x: number, y: number) => (5 - x) / 1000 - (x - y) / 10_000;
			const k1 = step(a, b), k2 = step(a + k1[0] * h / 2, b + k1[1] * h / 2), k3 = step(a + k2[0] * h / 2, b + k2[1] * h / 2), k4 = step(a + k3[0] * h, b + k3[1] * h);
			const i0 = current(a, b);
			a += (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]) * h / 6;
			b += (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]) * h / 6;
			const i1 = current(a, b);
			square += (i0 * i0 + i1 * i1) / 2 * h;
		}
		const exact = baseHalfBoardStateSquare(ways, rest, from, 0, 0.002, 0);
		assert.ok(Math.abs(exact / square - 1) < 1e-6, `${exact} A^2 s against ${square} A^2 s by a fine step`);
		// A capacitor alone through 10 k: (5 V / 10 k)^2 RC/2 (1 - e^(-2t/RC)).
		const one = [{ is: 'source' as const, plus: '5V', minus: '', volts: 5, ohms: 0 }, { is: 'source' as const, plus: 'GND', minus: '', volts: 0, ohms: 0 }, { is: 'resistor' as const, a: '5V', b: 'OUT', ohms: 10_000 }];
		const oneWays = baseHalfBoardStateWays([{ a: 'OUT', b: 'GND', farads: 1e-6, ohms: 0, members: [{ index: 0, sign: 1, share: 1 }] }], [], one, solveBaseHalfBoardDc(one).solution!)!;
		const byHand = 2.5e-7 * 0.005 * (1 - Math.exp(-2));
		assert.ok(Math.abs(baseHalfBoardStateSquare(oneWays, Float64Array.of(5), Float64Array.of(0), 0, 0.01, 0) / byHand - 1) < 1e-12);
	});

	test('a part that gives no figure of a pulse is held to none, and its figures say so; a typical figure is held to no pulse', () => {
		const board = (models: string) => readBaseHalfBoard(`{
			"board": 1, "outline": { "rect": [40, 20] },
			"parts": [
				{ "name": "J1", "footprint": "pinrow2", "at": [-15, 0], "pins": { "V": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "V": 5, "GND": 0 } } },
				${models}
			],
			"nets": [{ "name": "5V", "pins": ["J1.V", "C1.1", "L1.1", "D1.A"] }, { "name": "GND", "pins": ["J1.GND", "C1.2", "Q1.S"] }, { "name": "X", "pins": ["L1.2", "D1.K", "Q1.D"] }]
		}`, testFootprints);
		const read = board(`{ "name": "C1", "footprint": "0603", "at": [0, 0], "value": "1uF", "model": "capacitor" },
				{ "name": "L1", "footprint": "0603", "at": [5, 0], "value": "10uH", "model": "inductor" },
				{ "name": "D1", "footprint": "0603", "at": [10, 0], "pins": { "A": 2, "K": 1 }, "model": "diode" },
				{ "name": "Q1", "footprint": "sot223", "at": [15, 0], "pins": { "G": 1, "D": 2, "S": 3 }, "model": "mosfet" }`);
		assert.deepStrictEqual(read.errors, undefined);
		const circuit = baseHalfBoardCircuitOf(read.board!);
		const said = (name: string) => baseHalfBoardFiguresSaid(circuit.parts.find(part => part.name === name)!, circuit.electrical?.parts.get(name), true, false)?.unchecked;
		assert.deepStrictEqual([said('C1')?.ripple, said('L1'), said('D1')?.surge, said('Q1')?.pulse], [
			'its ripple current is not held: give the ripple current its data sheet gives, "ripple", in amperes rms',
			{ amps: 'its rated current is not held' },
			'the most current of a pulse is not held: give its surge current, "surge", with the width it is given for, "surgeSeconds"',
			'the most current of a pulse is not held: give its pulsed drain current, "pulse", with the width it is given for, "pulseSeconds", where its data sheet gives one'
		]);
		// A surge's width without its surge, and a pulse's without its pulse, are errors of the file.
		const errors = (models: string) => board(models).errors?.map(error => error.message);
		assert.deepStrictEqual(errors(`{ "name": "C1", "footprint": "0603", "at": [0, 0], "value": "1uF", "model": "capacitor" },
				{ "name": "L1", "footprint": "0603", "at": [5, 0], "value": "10uH", "model": "inductor" },
				{ "name": "D1", "footprint": "0603", "at": [10, 0], "pins": { "A": 2, "K": 1 }, "model": { "is": "diode", "surgeSeconds": 0.0083 } },
				{ "name": "Q1", "footprint": "sot223", "at": [15, 0], "pins": { "G": 1, "D": 2, "S": 3 }, "model": { "is": "mosfet", "pulseSeconds": 0.00001 } }`), [
			'"surgeSeconds" is the width of the pulse a diode\'s surge current is given for: give that current as "surge" too, as "surge": 30, "surgeSeconds": 0.0083.',
			'"pulseSeconds" is the width of the pulse a MOSFET\'s pulsed drain current is given for: give that current as "pulse" too, as "pulse": 30.'
		]);
	});

	test('an inductor is read by its henries, its resistance, and its rated current, joins its nets weakly, is its resistance at rest, and is held to its rated current by what lasts', () => {
		assert.deepStrictEqual(['100nH', '10uH', '4u7H', '2m2H', '1mH', '0.5H', '1 mH', '10µH', '10u', '1m', 'big'].map(baseHalfBoardHenries), [1e-7, 1e-5, 4.7e-6, 2.2e-3, 1e-3, 0.5, 1e-3, 1e-5, undefined, undefined, undefined]);
		const board = (value: string, model: string) => readBaseHalfBoard(`{
			"board": 1, "outline": { "rect": [30, 20] },
			"parts": [
				{ "name": "J1", "footprint": "pinrow2", "at": [-10, 0], "pins": { "V": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "V": 5, "GND": 0 } } },
				{ "name": "L1", "footprint": "0603", "at": [0, 0]${value}, "model": ${model} },
				{ "name": "R1", "footprint": "0603", "at": [8, 0], "value": "10", "model": { "is": "resistor", "watts": 5 } }
			],
			"nets": [{ "name": "5V", "pins": ["J1.V", "L1.1"] }, { "name": "X", "pins": ["L1.2", "R1.1"] }, { "name": "GND", "pins": ["J1.GND", "R1.2"] }]
		}`, testFootprints);
		const read = board(', "value": "1mH"', '{ "is": "inductor", "ohms": 0.2, "amps": 0.3 }');
		assert.deepStrictEqual(read.errors, undefined);
		const circuit = baseHalfBoardCircuitOf(read.board!);
		assert.deepStrictEqual(circuit.electrical?.parts.get('L1'), { is: 'inductor', henries: 1e-3, ohms: 0.2, amps: 0.3 });
		// A value that is no number of henries, and an inductor with neither, are errors of the file in a run of a board with a supply.
		assert.match(baseHalfBoardElectricalOf(board(', "value": "big"', '"inductor"').board!).errors![0].message, /^The "value" of an inductor is its henries in a run of a board with a supply/);
		assert.match(baseHalfBoardElectricalOf(board('', '"inductor"').board!).errors![0].message, /^An inductor in a run of a board with a supply has its henries/);
		// In the levels it joins its nets weakly, as a resistor does: X, between it and the resistor to the ground, is reached by a weak
		// high and a weak low, and its voltage says which. 5 V through its 0.2 ohms and 10 ohms: 0.49 A at rest, by 1 mH over 10.2
		// ohms, above its 0.3 A once it comes to it; X at rest at 5 x 10 / 10.2 V.
		const levels = solveBaseHalfBoardCircuit(circuit, new Map(), new Set());
		assert.strictEqual(levels.level('X'), 'unknown');
		const currents = new BaseHalfBoardCurrents(circuit, circuit.electrical!, { chip: undefined, quiet: new Set() });
		const found = [0, 1e-5, 1e-4, 1e-3].flatMap(at => currents.enter(at, undefined, new Map(), new Set(), levels));
		assert.deepStrictEqual(found.map(finding => [finding.kind, finding.where]), [['over rating', 'L1']]);
		// First so at 0.1 ms, by 0.49 A (1 - e^(-1.02)): 313 mA.
		assert.strictEqual(found[0].message, 'L1 carries 313 mA, above its rated current of 300 mA. An inductor rated for more, or less current through it, keeps it in its rating.');
		// Its current at rest is the solve's, of voltages worked out to a thousand-millionth of a volt: across its 0.2 ohms, 5 nA.
		assert.ok(Math.abs(currents.windingAmps('L1')! - 5 / 10.2 * (1 - Math.exp(-1e-3 * 10.2 / 1e-3))) < 5e-9, String(currents.windingAmps('L1')));
		assert.ok(Math.abs(currents.restVolts('X')! - 50 / 10.2) < 1e-9, String(currents.restVolts('X')));
		const report = currents.report(1e-3);
		// Its resistance's heat at its most, 0.49 A: 0.0481 W.
		assert.deepStrictEqual(report.parts?.['L1'], { amps: 0.49, watts: 0.0481, at: 0.001 });
	});
});
