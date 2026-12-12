/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { baseHalfBoardCircuitOf } from '../../common/basehalfBoardCircuitOf.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { runBaseHalfBoard } from '../../common/basehalfBoardRun.js';
import { playedChip } from './basehalfBoardTestPlayed.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';

/**
 * The report gives the voltage of each net a part's pin is on
 * (docs/specs/board-running.md, "What the report says of the currents",
 * D247): its least and its most and when, or its one voltage, so that a
 * builder sees the rail a part is fed from sag under a load.
 */
suite('BaseHalf boards: the report gives the voltage of each net (D247)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const pads = (count: number) => `{ "pads": [${Array.from({ length: count }, (_, index) => `{ "pin": ${index + 1}, "at": [${index * 1.27}, 0], "size": [0.6, 1.5] }`).join(', ')}] }`;

	test('a rail of a supply of 1 ohm sags under a load of 50 ohms a pin switches on at 0.2 s, and its ground stays at 0 V', () => {
		const chip = playedChip(['PB1'], 1000, (cycle, io) => io.set('PB1', cycle >= 200_000 ? 'high' : 'low'));
		const parts = [
			'{ "name": "J1", "footprint": "pinrow2", "at": [-30, 0], "pins": { "V5": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "V5": 5, "GND": 0 }, "ohms": 1 } }',
			`{ "name": "U1", "footprint": ${pads(3)}, "at": [-20, 0], "pins": { "VCC": 1, "GND": 2, "PB1": 3 }, "model": { "is": "atmega328p", "clock": 1000000 } }`,
			'{ "name": "RL", "footprint": "0603", "at": [-10, 0], "value": "50", "model": { "is": "resistor", "watts": 1 } }',
			`{ "name": "Q1", "footprint": ${pads(3)}, "at": [0, 0], "pins": { "G": 1, "D": 2, "S": 3 }, "model": { "is": "mosfet", "volts": 2.5, "ohms": 0.048 } }`
		];
		const text = `{ "board": 1, "outline": { "rect": [80, 50] }, "parts": [${parts.join(',\n')}],
			"nets": [{ "name": "V5", "pins": ["J1.V5", "U1.VCC", "RL.1"] }, { "name": "GND", "pins": ["J1.GND", "U1.GND", "Q1.S"] },
				{ "name": "LOAD", "pins": ["RL.2", "Q1.D"] }, { "name": "GATE", "pins": ["U1.PB1", "Q1.G"] }] }`;
		const reading = readBaseHalfBoard(text, testFootprints);
		assert.deepStrictEqual(reading.errors, undefined);
		const report = runBaseHalfBoard(baseHalfBoardCircuitOf(reading.board!), new Uint8Array(2), chip, { for: 0.4, presses: [] });
		// The chip at 1 MHz draws 5.2 mA x 1/8 = 0.65 mA at 5 V, as 7692 ohms: the rail is 5 - 0.00065 = 4.9994 V, 5.00. With the load
		// on, 50.048 ohms with the MOSFET beside the chip's 7692 are 49.72 ohms, and the rail is 5 x 49.72 / 50.72 = 4.901 V, 4.90;
		// the drain is 4.901 x 0.048 / 50.048 = 4.70 mV; the gate is the pin's high, the rail less nothing it carries.
		assert.deepStrictEqual(report.currents?.nets, {
			V5: { least: 4.9, leastAt: 0.2, most: 5, mostAt: 0 },
			GND: { volts: 0 },
			LOAD: { least: 0.0047, leastAt: 0.2, most: 5, mostAt: 0 },
			GATE: { least: 0, leastAt: 0, most: 4.9, mostAt: 0.2 }
		});
	});
});
