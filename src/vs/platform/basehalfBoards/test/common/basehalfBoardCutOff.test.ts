/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfBoardModel, BaseHalfBoardPinState, IBaseHalfBoardCircuit, solveBaseHalfBoardCircuit } from '../../common/basehalfBoardCircuit.js';
import { baseHalfBoardCircuitOf } from '../../common/basehalfBoardCircuitOf.js';
import { BaseHalfBoardCurrents, IBaseHalfBoardCurrentsFinding } from '../../common/basehalfBoardCurrents.js';
import { baseHalfBoardDiodeCurve } from '../../common/basehalfBoardDiode.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { runBaseHalfBoard } from '../../common/basehalfBoardRun.js';
import { circuitOf, playedChip } from './basehalfBoardTestPlayed.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';

/**
 * A winding cut off goes on through what conducts, and its current is that
 * part's (docs/specs/board-running.md, "A winding's freewheel", "A pulse",
 * D211): a flyback diode carries the winding's current at each turn-off, held
 * by its peak and its mean; a MOSFET with no diode across its load takes the
 * winding's energy in avalanche at its breakdown voltage, against the closed
 * form of an inductive switch; its body diode and a pin's clamp carry it too;
 * and where nothing does, the winding is over its rating. And a supply over
 * its rating where a winding follows each pulse of a slow wave says so.
 */
suite('BaseHalf boards: a winding cut off goes on through what conducts, and its current is that part\'s (D211)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	/** The points of a 1N4001's curve, 0.93 V at 1 A, as straight pieces: each a voltage and a resistance from a current to the next. */
	const points = baseHalfBoardDiodeCurve(0.93, 1);
	const pieces = points.slice(0, -1).map(([volts, amps], k) => {
		const [nextVolts, nextAmps] = points[k + 1];
		const ohms = (nextVolts - volts) / (nextAmps - amps);
		return { from: amps, to: k === points.length - 2 ? Infinity : nextAmps, volts: volts - ohms * amps, ohms };
	});
	/** The charge a winding of `ohms` and `henries` carries through the diode from a current to 0, by hand: on each piece, the integral of its exponential. */
	const chargeOf = (from: number, ohms: number, henries: number): number => {
		let amps = from, charge = 0, k = pieces.findIndex(piece => amps <= piece.to);
		for (; ; k--) {
			const { from: low, volts, ohms: r } = pieces[k];
			const tau = henries / (ohms + r), toward = -volts / (ohms + r);
			const span = amps <= low ? 0 : tau * Math.log((amps - toward) / (low - toward));
			charge += toward * span + (amps - toward) * tau * (1 - Math.exp(-span / tau));
			amps = low;
			if (k === 0) {
				return charge;
			}
		}
	};

	/** A run of the currents alone, entered at the times given, with a switch SW1 that closes and opens. */
	function switched(circuit: IBaseHalfBoardCircuit, times: readonly (readonly [number, boolean])[], end: number): { readonly currents: BaseHalfBoardCurrents; readonly findings: IBaseHalfBoardCurrentsFinding[] } {
		const currents = new BaseHalfBoardCurrents(circuit, circuit.electrical!, { chip: undefined, quiet: new Set() });
		const closed = solveBaseHalfBoardCircuit(circuit, new Map<string, BaseHalfBoardPinState>(), new Set(['SW1'])), open = solveBaseHalfBoardCircuit(circuit, new Map(), new Set());
		const findings: IBaseHalfBoardCurrentsFinding[] = [];
		for (const [at, on] of times) {
			findings.push(...currents.enter(at, undefined, new Map(), on ? new Set(['SW1']) : new Set(), on ? closed : open));
		}
		findings.push(...currents.ended(end));
		return { currents, findings };
	}

	test('a flyback diode carries the winding\'s current at each turn-off: its peak the winding\'s current then, and its mean over the second its charges by hand', () => {
		// A held motor of 6 ohms and 3 mH from 6 V through a switch of 0.1 ohms, a 1N4001 across it: closed 0.5 ms, open 2 ms, 400 times.
		const circuit = circuitOf({
			J1: [{ is: 'supply', volts: new Map([['V', 6], ['GND', 0]]) }, { V: '6V', GND: 'GND' }],
			M1: [{ is: 'motor' }, { 1: '6V', 2: 'D' }],
			D1: [{ is: 'diode', volts: 0.93, amps: 1, surge: 30 }, { A: 'D', K: '6V' }],
			SW1: [{ is: 'button' }, { 1: 'D', 2: 'GND' }]
		});
		const times: [number, boolean][] = [];
		for (let k = 0; k < 400; k++) {
			times.push([k * 0.0025, true], [k * 0.0025 + 0.0005, false]);
		}
		const { currents, findings } = switched(circuit, times, 1);
		// Each pulse from 0 ends at 6/6.1 (1 - e^(-0.5 ms 6.1 / 3 mH)), and the diode carries that on.
		const peak = 6 / 6.1 * (1 - Math.exp(-0.0005 * 6.1 / 3e-3));
		const report = currents.report(1);
		assert.deepStrictEqual([report.parts!.D1.amps, report.parts!.D1.at], [Number(peak.toPrecision(3)), 0.0005]);
		// Its mean over the second: 400 times the charge of each freewheel, worked by hand on the diode's pieces.
		const mean = 400 * chargeOf(peak, 6, 3e-3);
		assert.deepStrictEqual(report.parts!.D1.mean, { amps: Number(mean.toPrecision(3)), from: 0 });
		assert.deepStrictEqual(findings, []);
	});

	test('a diode whose mean over a second is above its average forward current is over its rating', () => {
		// A winding of 1 ohm and 10 mH on 6 V, closed 25 us of each 50 us: its current builds to some 2.6 A, which the diode carries half the
		// time.
		const circuit = circuitOf({
			J1: [{ is: 'supply', volts: new Map([['V', 6], ['GND', 0]]) }, { V: '6V', GND: 'GND' }],
			L1: [{ is: 'inductor', henries: 0.01, ohms: 1 } as BaseHalfBoardModel, { 1: '6V', 2: 'D' }],
			D1: [{ is: 'diode', volts: 0.93, amps: 1 }, { A: 'D', K: '6V' }],
			SW1: [{ is: 'button' }, { 1: 'D', 2: 'GND' }]
		});
		const times: [number, boolean][] = [];
		for (let k = 0; k < 20000; k++) {
			times.push([k * 5e-5, true], [k * 5e-5 + 2.5e-5, false]);
		}
		const { currents, findings } = switched(circuit, times, 1);
		const report = currents.report(1);
		assert.ok(report.parts!.D1.mean!.amps > 1, JSON.stringify(report.parts!.D1));
		const over = findings.find(finding => finding.where === 'D1');
		assert.ok(over && /^D1 carries [\d.]+ A on average over the second from 0 s, above its rated 1 A\./.test(over.message), JSON.stringify(findings));
	});

	/** A winding of 1 mH and 0.5 ohms from 5 V through a MOSFET of 0.05 ohms to the ground, its gate driven by SW1's level. */
	const avalanching = (mosfet: Record<string, number>) => circuitOf({
		J1: [{ is: 'supply', volts: new Map([['V', 5], ['GND', 0]]) }, { V: '5V', GND: 'GND' }],
		L1: [{ is: 'inductor', henries: 0.001, ohms: 0.5 } as BaseHalfBoardModel, { 1: '5V', 2: 'D' }],
		Q1: [{ is: 'mosfet', volts: 2.5, ohms: 0.05, drainVolts: 30, ...mosfet } as BaseHalfBoardModel, { G: 'G', D: 'D', S: 'GND' }],
		R1: [{ is: 'resistor' }, { 1: '5V', 2: 'SWG' }],
		SW1: [{ is: 'button' }, { 1: 'SWG', 2: 'G' }],
		R2: [{ is: 'resistor' }, { 1: 'G', 2: 'GND' }]
	}, { R1: { ohms: 1000 }, R2: { ohms: 100000 } });

	test('a MOSFET with no diode across its winding takes the winding\'s energy in avalanche at its breakdown voltage, as an inductive switch\'s closed form gives it', () => {
		// On for 1 ms: 5 / 0.55 (1 - e^(-0.55 ms / 1 mH)). Off: L di/dt = -(0.5 i + 30 - 5), to 0 at L/R ln(1 + I R / 25); the charge
		// I L/R - (25/R) t, and the energy 30 V times it.
		const { currents, findings } = switched(avalanching({}), [[0, true], [0.001, false]], 0.002);
		const from = 5 / 0.55 * (1 - Math.exp(-0.001 * 0.55 / 0.001));
		const tau = 0.001 / 0.5, end = tau * Math.log(1 + from * 0.5 / 25);
		const energy = 30 * (from * tau - 25 / 0.5 * end);
		// The same with no resistance: 1/2 L I^2 times 30 over 30 less 5, the energy of a switch's avalanche on a supply.
		assert.ok(energy < 0.5 * 0.001 * from * from * 30 / 25 && energy > 0.5 * 0.001 * from * from, `${energy}`);
		const said = currents.report(0.002).parts!.Q1;
		assert.ok(said.note?.includes(`At a turn-off it took the energy of L1's winding in avalanche, ${Number((energy * 1000).toPrecision(3))} mJ at most, at 0.001 s: at its 30 V from ${Number(from.toPrecision(3))} A.`), said.note);
		// Its drain current was the winding's as it turned off.
		assert.deepStrictEqual([said.amps, said.at], [Number(from.toPrecision(3)), 0.001]);
		// It gives no avalanche energy, so the avalanche is over its rating.
		assert.deepStrictEqual(findings.map(finding => [finding.kind, finding.where]), [['over rating', 'Q1']]);
		assert.ok(/^Q1 takes the energy of L1's winding in avalanche at 0\.001 s: [\d.]+ mJ at its 30 V from [\d.]+ A, with no avalanche energy of its own to hold it, and its drain passes its absolute maximum\. A diode across L1/.test(findings[0].message), findings[0].message);
		// With its own figure above the energy it is no finding, and below it, it is.
		assert.deepStrictEqual(switched(avalanching({ avalanche: 0.21 }), [[0, true], [0.001, false]], 0.002).findings, []);
		assert.ok(/above the 5 mJ of its "avalanche"/.test(switched(avalanching({ avalanche: 0.005 }), [[0, true], [0.001, false]], 0.002).findings[0]?.message ?? ''));
	});

	test('a MOSFET\'s body diode carries a winding\'s current where it runs from its source to its drain', () => {
		// A high-side switch SW1 from 6 V to X, a winding from X to the ground, and a MOSFET held off with its drain on X and its source on
		// the ground: its body diode, 0.7 V at 1 A, carries the winding on as the switch opens, as a buck's low-side switch does.
		const circuit = circuitOf({
			J1: [{ is: 'supply', volts: new Map([['V', 6], ['GND', 0]]) }, { V: '6V', GND: 'GND' }],
			SW1: [{ is: 'button' }, { 1: '6V', 2: 'X' }],
			L1: [{ is: 'inductor', henries: 0.003, ohms: 6 } as BaseHalfBoardModel, { 1: 'X', 2: 'GND' }],
			Q1: [{ is: 'mosfet' }, { G: 'GND', D: 'X', S: 'GND' }]
		});
		const { currents, findings } = switched(circuit, [[0, true], [0.005, false]], 0.007);
		// Through the switch's 0.1 ohms: 6 / 6.1 (1 - e^(-5 ms 6.1 / 3 mH)).
		const from = 6 / 6.1 * (1 - Math.exp(-0.005 * 6.1 / 0.003));
		const report = currents.report(0.007);
		assert.deepStrictEqual([report.parts!.Q1.amps, report.parts!.Q1.at, findings], [Number(from.toPrecision(3)), 0.005, []]);
	});

	test('a pin of the chip that lets go of a winding carries it through its clamp, beyond its supply\'s absolute maximum', () => {
		// A coil of 1 mH and 140 ohms from PB5 to the ground: driven high for 2 ms, then an input. Its 5 V over the pin's 25 ohms and its
		// own 140, 30.3 mA, goes on through the pin's clamp from the chip's ground, which holds the pin some 0.74 V below its ground.
		const chip = playedChip(['PB5'], 100, (cycle, io) => {
			io.set('PB5', cycle < 2000 ? 'high' : 'input');
		});
		const text = `{
			"board": 1, "outline": { "rect": [40, 30] },
			"parts": [
				{ "name": "J1", "footprint": "pinrow2", "at": [-10, 0], "pins": { "V": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "V": 5, "GND": 0 } } },
				{ "name": "U1", "footprint": { "pads": [{ "pin": 1, "at": [0, 0], "size": [0.6, 1.5] }, { "pin": 2, "at": [1.27, 0], "size": [0.6, 1.5] }, { "pin": 3, "at": [2.54, 0], "size": [0.6, 1.5] }] }, "at": [0, 0], "pins": { "VCC": 1, "GND": 2, "PB5": 3 }, "model": { "is": "atmega328p", "clock": 1000000 } },
				{ "name": "L1", "footprint": "0603", "at": [10, 0], "value": "1mH", "model": { "is": "inductor", "ohms": 140 } }
			],
			"nets": [{ "name": "5V", "pins": ["J1.V", "U1.VCC"] }, { "name": "GND", "pins": ["J1.GND", "U1.GND", "L1.2"] }, { "name": "COIL", "pins": ["U1.PB5", "L1.1"] }]
		}`;
		const reading = readBaseHalfBoard(text, testFootprints);
		assert.deepStrictEqual(reading.errors, undefined);
		const report = runBaseHalfBoard(baseHalfBoardCircuitOf(reading.board!), new Uint8Array(2), chip, { for: 0.004, presses: [] });
		const pin = report.findings.find(finding => finding.where === 'U1.PB5');
		assert.ok(pin && /^U1\.PB5 carries 30\.3 mA at 0\.002 s as L1's current goes on through its clamp, and its clamp holds it 0\.736 V beyond its supply or its ground, past the 0\.5 V it takes\./.test(pin.message), JSON.stringify(report.findings));
		assert.strictEqual(report.currents!.parts!.U1.pins!.PB5.at, 0.002);
	});

	test('a winding whose way opens with nothing to carry its current is over its rating, with its energy', () => {
		const circuit = circuitOf({
			J1: [{ is: 'supply', volts: new Map([['V', 6], ['GND', 0]]) }, { V: '6V', GND: 'GND' }],
			M1: [{ is: 'motor' }, { 1: '6V', 2: 'D' }],
			SW1: [{ is: 'button' }, { 1: 'D', 2: 'GND' }]
		});
		const { findings } = switched(circuit, [[0, true], [0.005, false]], 0.01);
		const from = 6 / 6.1 * (1 - Math.exp(-0.005 * 6.1 / 3e-3));
		const energy = 0.5 * 3e-3 * from * from;
		assert.deepStrictEqual(findings.map(finding => [finding.kind, finding.where, finding.message]), [['over rating', 'M1',
			`M1's way opens at 0.005 s while it carries ${Number((from * 1000).toPrecision(3))} mA, and nothing on its way carries the current on: its ${Number((energy * 1000).toPrecision(3))} mJ goes into the gap that opened its way, which arcs, or a part on its way that breaks down. A diode across M1, its cathode on the side of its supply, carries it on.`]]);
	});

	test('a supply over its rating where a winding follows each pulse of a slow wave says so, with the winding\'s time constant', () => {
		// The trial's pump: 5 V, 6000 rpm, 0.6 A held, through a MOSFET from a pin at 488 Hz and half on, a Schottky across it, on a
		// supply of 0.2 ohms rated for 0.5 A.
		const chip = playedChip(['PB1'], 16, (cycle, io) => {
			io.set('PB1', cycle % 2048 < 1024 ? 'high' : 'low');
		});
		const text = `{
			"board": 1, "outline": { "rect": [40, 30] },
			"parts": [
				{ "name": "J1", "footprint": "pinrow2", "at": [-10, 0], "pins": { "V": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "V": 5, "GND": 0 }, "ohms": 0.2, "amps": 0.5 } },
				{ "name": "U1", "footprint": { "pads": [{ "pin": 1, "at": [0, 0], "size": [0.6, 1.5] }, { "pin": 2, "at": [1.27, 0], "size": [0.6, 1.5] }, { "pin": 3, "at": [2.54, 0], "size": [0.6, 1.5] }] }, "at": [0, 0], "pins": { "VCC": 1, "GND": 2, "PB1": 3 }, "model": { "is": "atmega328p", "clock": 1000000 } },
				{ "name": "J3", "footprint": "pinrow2", "at": [10, 0], "pins": { "P": 1, "N": 2 }, "model": { "is": "motor", "volts": 5, "rpm": 6000, "stall": 0.6, "noLoad": 0.18, "seconds": 0.05 } },
				{ "name": "D1", "footprint": "0603", "at": [10, 6], "pins": { "K": 1, "A": 2 }, "model": { "is": "diode", "volts": 0.6, "amps": 1 } },
				{ "name": "Q1", "footprint": { "pads": [{ "pin": 1, "at": [0, 0], "size": [0.6, 1.5] }, { "pin": 2, "at": [1.27, 0], "size": [0.6, 1.5] }, { "pin": 3, "at": [2.54, 0], "size": [0.6, 1.5] }] }, "at": [10, -6], "pins": { "G": 1, "S": 2, "D": 3 }, "model": { "is": "mosfet", "volts": 2.5, "ohms": 0.048 } }
			],
			"nets": [{ "name": "5V", "pins": ["J1.V", "U1.VCC", "J3.P", "D1.K"] }, { "name": "GND", "pins": ["J1.GND", "U1.GND", "Q1.S"] }, { "name": "N", "pins": ["J3.N", "D1.A", "Q1.D"] }, { "name": "GATE", "pins": ["U1.PB1", "Q1.G"] }]
		}`;
		const reading = readBaseHalfBoard(text, testFootprints);
		assert.deepStrictEqual(reading.errors, undefined);
		const report = runBaseHalfBoard(baseHalfBoardCircuitOf(reading.board!), new Uint8Array(2), chip, { for: 0.05, presses: [] });
		const over = report.findings.find(finding => finding.where === 'J1');
		assert.ok(over && /^J1 gives [\d.]+ mA, above its most current of 500 mA\. [\d.]+ mA of it is J3's winding, whose current rose toward the [\d.]+ mA its way gives it at rest through this pulse of [\d.]+ ms, longer than its time constant of 0\.\d+ ms, its inductance over the resistance of its way: it follows each pulse of the wave that drives it, rather than their mean\. A wave whose pulses are short beside/.test(over.message), over?.message ?? JSON.stringify(report.findings));
	});
});
