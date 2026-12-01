/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfBoardCircuit } from '../../common/basehalfBoardCircuit.js';
import { baseHalfBoardCircuitOf } from '../../common/basehalfBoardCircuitOf.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { IBaseHalfBoardRunReport, runBaseHalfBoard } from '../../common/basehalfBoardRun.js';
import { playedChip } from './basehalfBoardTestPlayed.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';

/**
 * A power-up is held to its supply (docs/specs/board-running.md, "What a part
 * is in the solve", "A USB-C sink", "A pulse", D211): a supply's lead is a
 * winding in its row, so the board's capacitors charge through it as a series
 * RLC, whose peak and its width the report gives against the closed form; the
 * peak is held to the supply's own figure of a pulse where it gives one, and
 * a typical lead, taken where the supply gives its resistance, is said as
 * assumed; and a USB-C sink is held to the 10 uF a sink may show on its VBUS
 * at its connector.
 */
suite('BaseHalf boards: a power-up is held to its supply, through its lead (D211)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const idle = playedChip([], 1000, () => { });
	function run(text: string, seconds = 0.001): IBaseHalfBoardRunReport {
		const reading = readBaseHalfBoard(text, testFootprints);
		assert.deepStrictEqual(reading.errors, undefined);
		const circuit: IBaseHalfBoardCircuit = baseHalfBoardCircuitOf(reading.board!);
		return runBaseHalfBoard(circuit, undefined, idle, { for: seconds, presses: [] });
	}
	/** A supply of 5 V with its model's figures, and a capacitor of 10 uF across it behind a load of 1 kilohm. */
	const board = (supply: string, farads = '10uF') => `{
		"board": 1, "outline": { "rect": [40, 30] },
		"parts": [
			{ "name": "J1", "footprint": "pinrow2", "at": [-12, 0], "pins": { "V": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "V": 5, "GND": 0 }${supply} } },
			{ "name": "C1", "footprint": "0603", "at": [-4, 0], "value": "${farads}", "model": "capacitor" },
			{ "name": "R1", "footprint": "0603", "at": [4, 0], "value": "1k", "model": "resistor" }
		],
		"nets": [{ "name": "V", "pins": ["J1.V", "C1.1", "R1.1"] }, { "name": "GND", "pins": ["J1.GND", "C1.2", "R1.2"] }]
	}`;

	test('the board\'s capacitors charge through the supply\'s lead as a series RLC: its peak and its width above half of it as the closed form gives them', () => {
		// 5 V through 0.2 ohm and 1 uH into 10 uF: alpha = R / 2L = 1e5 /s, omega = sqrt(1 / LC - alpha^2) = 3e5 rad/s; the current
		// is V / (omega L) e^(-alpha t) sin(omega t), its peak at atan(omega / alpha) / omega, and the load's, its capacitor's voltage
		// over 1 kilohm, some 5 mA, which moves neither by a thousandth.
		const report = run(board(', "ohms": 0.2, "henries": 0.000001'));
		const alpha = 1e5, omega = 3e5;
		const volts = (t: number) => 5 * (1 - Math.exp(-alpha * t) * (Math.cos(omega * t) + alpha / omega * Math.sin(omega * t)));
		const current = (t: number) => 5 / (omega * 1e-6) * Math.exp(-alpha * t) * Math.sin(omega * t) + volts(t) / 1000;
		const peakAt = Math.atan(omega / alpha) / omega;
		const peak = current(peakAt);
		assert.deepStrictEqual([report.currents!.supplies!.J1.amps, report.currents!.supplies!.J1.at], [Number(peak.toPrecision(3)), Number(peakAt.toFixed(6))]);
		// Its width above half of it, from where it rose past it to where it fell back, by halving on the closed form.
		const cross = (low: number, high: number, rising: boolean) => {
			for (let k = 0; k < 80; k++) {
				const middle = (low + high) / 2;
				if ((current(middle) < peak / 2) === rising) {
					low = middle;
				} else {
					high = middle;
				}
			}
			return high;
		};
		const width = cross(peakAt, Math.PI / omega, false) - cross(0, peakAt, true);
		assert.strictEqual(report.currents!.supplies!.J1.note, `Its most is a pulse as the board's capacitors charge through its lead: ${Number(peak.toPrecision(3))} A at ${Number(peakAt.toFixed(6))} s, above half of it for ${Number((width * 1e6).toPrecision(3))} µs.`);
		// Its figures are its own: nothing is said as assumed of it, and its pulse is not held.
		assert.deepStrictEqual(report.figures?.J1, { unchecked: { pulse: 'the most current of a pulse is not held: give the most current it gives in a pulse, "pulse", with the width it is given for, "pulseSeconds"' } });
		assert.deepStrictEqual(report.findings, []);
	});

	test('a peak above the supply\'s own figure of a pulse is over its rating, and a typical lead is said as assumed where the supply gives its resistance', () => {
		const held = run(board(', "ohms": 0.2, "henries": 0.000001, "amps": 0.5, "pulse": 5'));
		assert.deepStrictEqual(held.findings.map(finding => [finding.kind, finding.where]), [['over rating', 'J1']]);
		assert.ok(/^J1 gives 10\.4 A at 0\.000004 s as the board's capacitors charge through its lead, above the 5 A it gives in a pulse\./.test(held.findings[0].message), held.findings[0].message);
		// A supply that gives its resistance and not its lead: 1 uH as assumed. One that gives its lead and no resistance: none of its
		// own, which rings without end.
		const typical = run(board(', "ohms": 0.2'));
		assert.deepStrictEqual(typical.figures?.J1?.assumed, { henries: '1 µH of its lead: the least of a lead of 3 to 10 feet that Linear Technology\'s Application Note 88 draws' });
		const ideal = run(board(', "henries": 0.000001'));
		assert.deepStrictEqual(ideal.figures?.J1?.assumed, { ohms: 'none of its own or of its lead: an ideal source, whose peaks and ringing are at their most, and which rings without end with its lead' });
		// Without its lead, given as none or for want of a resistance to damp a typical one, the capacitor takes the supply's voltage at
		// once, as before: no peak is a pulse of its lead.
		for (const none of [run(board(', "ohms": 0.2, "henries": 0')), run(board(''))]) {
			assert.deepStrictEqual([none.currents!.supplies!.J1.note, none.figures?.J1], [undefined, undefined]);
		}
	});

	test('a USB-C sink with more than 10 uF on its VBUS at its connector is over its rating before the run', () => {
		const sink = (farads: string) => `{
			"board": 1, "outline": { "rect": [40, 30] },
			"parts": [
				{ "name": "J1", "footprint": { "pads": [{ "pin": 1, "at": [0, 0], "size": [0.6, 1.5] }, { "pin": 2, "at": [1.27, 0], "size": [0.6, 1.5] }, { "pin": 3, "at": [2.54, 0], "size": [0.6, 1.5] }, { "pin": 4, "at": [3.81, 0], "size": [0.6, 1.5] }] }, "at": [-12, 0], "pins": { "VBUS": 1, "GND": 2, "CC1": 3, "CC2": 4 }, "model": { "is": "supply", "volts": { "VBUS": 5, "GND": 0 }, "cc": ["CC1", "CC2"] } },
				{ "name": "R1", "footprint": "0603", "at": [-4, 6], "value": "5.1k", "model": "resistor" },
				{ "name": "R2", "footprint": "0603", "at": [0, 6], "value": "5.1k", "model": "resistor" },
				{ "name": "C1", "footprint": "0603", "at": [-4, 0], "value": "${farads}", "model": "capacitor" },
				{ "name": "R3", "footprint": "0603", "at": [4, 0], "value": "1", "model": "resistor" },
				{ "name": "C2", "footprint": "0603", "at": [8, 0], "value": "22uF", "model": "capacitor" },
				{ "name": "R4", "footprint": "0603", "at": [12, 0], "value": "1k", "model": "resistor" }
			],
			"nets": [{ "name": "VBUS", "pins": ["J1.VBUS", "C1.1", "R3.1", "R4.1"] }, { "name": "SNUB", "pins": ["R3.2", "C2.1"] }, { "name": "GND", "pins": ["J1.GND", "C1.2", "C2.2", "R1.2", "R2.2", "R4.2"] },
				{ "name": "CC1", "pins": ["J1.CC1", "R1.1"] }, { "name": "CC2", "pins": ["J1.CC2", "R2.1"] }]
		}`;
		// 4.7 uF and, through a resistor of 1 ohm, 22 uF: 26.7 uF on VBUS at the connector.
		const over = run(sink('4.7uF'));
		assert.deepStrictEqual(over.findings.map(finding => [finding.kind, finding.where, finding.at, finding.message]), [['over rating', 'J1.VBUS', 0,
			'J1 is a USB-C sink with 26.7 µF on its VBUS at its connector (C1 and C2), above the 10 µF a sink may show there: a source may take it for a short and cut VBUS, or its current limit trips at the inrush. Less capacitance on VBUS, or a load switch with a slow start between VBUS and the larger capacitors, keeps it within it.']]);
	});
});
