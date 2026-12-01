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
 * A part's output is measured from its own ground (docs/specs/board-running.md,
 * "An analog sensor", "What the chip measures", D211): a sensor and the chip
 * share a ground through the supply's resistance, and a load switched on the
 * supply moves the supply's voltage but not what the chip reads of the
 * sensor. The sorter of a trial read 37.3 mm for a box at 40 mm, and less
 * while its servo moved.
 */
suite('BaseHalf boards: a part\'s output is measured from its own ground (D211)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const pads = (count: number) => `{ "pads": [${Array.from({ length: count }, (_, index) => `{ "pin": ${index + 1}, "at": [${index * 1.27}, 0], "size": [0.6, 1.5] }`).join(', ')}] }`;
	const board = (parts: readonly string[], nets: Record<string, readonly string[]>) => `{
		"board": 1,
		"outline": { "rect": [80, 50] },
		"parts": [${parts.map((part, index) => part.replace('AT', `[${-35 + (index % 8) * 9}, ${-20 + Math.floor(index / 8) * 9}]`)).join(',\n')}],
		"nets": [${Object.entries(nets).map(([name, pins]) => `{ "name": "${name}", "pins": [${pins.map(pin => `"${pin}"`).join(', ')}] }`).join(',\n')}]
	}`;
	function circuitOf(text: string): IBaseHalfBoardCircuit {
		const reading = readBaseHalfBoard(text, testFootprints);
		assert.deepStrictEqual(reading.errors, undefined);
		return baseHalfBoardCircuitOf(reading.board!);
	}

	/**
	 * A chip that measures its PC0 at 0.1 s, switches a load of 20 ohms on the supply on at 0.2 s by PB1 and a MOSFET, and
	 * measures again at 0.3 s; with what the supply gives with the load off and on. The supply is 5 V and 0.15 ohms, as the
	 * trial's USB-C supply.
	 */
	function measured(sensor: string, sensorVcc: 'VBUS' | 'V3'): { readonly readings: number[]; readonly report: IBaseHalfBoardRunReport } {
		const readings: number[] = [];
		const chip = playedChip(['PC0', 'PB1'], 1000, (cycle, io) => {
			if (cycle === 100_000 || cycle === 300_000) {
				readings.push(io.measure('PC0'));
			}
			io.set('PB1', cycle >= 200_000 ? 'high' : 'low');
		});
		const text = board([
			'{ "name": "J1", "footprint": "pinrow2", "at": AT, "pins": { "VBUS": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VBUS": 5, "GND": 0 }, "ohms": 0.15 } }',
			`{ "name": "U2", "footprint": ${pads(3)}, "at": AT, "pins": { "VIN": 1, "GND": 2, "VOUT": 3 }, "model": { "is": "regulator", "volts": 3, "dropout": 0.05, "dropoutLeast": 0, "amps": 0.025 } }`,
			`{ "name": "U1", "footprint": ${pads(4)}, "at": AT, "pins": { "VCC": 1, "GND": 2, "PC0": 3, "PB1": 4 }, "model": { "is": "atmega328p", "clock": 1000000 } }`,
			sensor,
			'{ "name": "RL", "footprint": "0603", "at": AT, "value": "20", "model": { "is": "resistor", "watts": 2 } }',
			`{ "name": "Q1", "footprint": ${pads(3)}, "at": AT, "pins": { "G": 1, "D": 2, "S": 3 }, "model": { "is": "mosfet", "volts": 2.5, "ohms": 0.048 } }`
		], {
			VBUS: ['J1.VBUS', 'U2.VIN', 'RL.1', ...sensorVcc === 'VBUS' ? ['J2.VCC'] : []], LOAD: ['RL.2', 'Q1.D'],
			GND: ['J1.GND', 'U2.GND', 'U1.GND', 'J2.GND', 'Q1.S'], V3: ['U2.VOUT', 'U1.VCC', ...sensorVcc === 'V3' ? ['J2.VCC'] : []],
			OUT: ['J2.OUT', 'U1.PC0'], GATE: ['U1.PB1', 'Q1.G']
		});
		const report = runBaseHalfBoard(circuitOf(text), new Uint8Array(2), chip, { for: 0.4, presses: [] });
		return { readings, report };
	}

	test('a sensor whose output is in volts reads its true distance, and a load on the supply does not move it', () => {
		// A GP2Y0A41SK0F at 40 mm: 2.72 V over its ground, which the chip measures against its 3 V: 2.72 / 3 * 1024 = 928.4.
		const { readings, report } = measured('{ "name": "J2", "footprint": { "pads": [{ "pin": 1, "at": [0, 0], "size": [0.6, 1.5] }, { "pin": 2, "at": [1.27, 0], "size": [0.6, 1.5] }, { "pin": 3, "at": [2.54, 0], "size": [0.6, 1.5] }] }, "at": AT, "value": "GP2Y0A41SK0F", "pins": { "OUT": 1, "GND": 2, "VCC": 3 }, "model": { "is": "sensor", "senses": "distance", "curve": [[40, 2.72], [60, 2.02], [80, 1.56], [100, 1.27], [150, 0.87], [200, 0.66], [300, 0.43]], "amps": 0.012, "reads": 40 } }', 'VBUS');
		assert.deepStrictEqual([report.ok, readings], [true, [928, 928]]);
		// The load moved the supply: 5 V less its 0.15 ohms times what it gives.
		assert.ok(report.currents!.supplies!.J1.amps > 0.25, `${report.currents!.supplies!.J1.amps}`);
		assert.deepStrictEqual(report.analog?.['U1.PC0']?.volts, 2.72);
	});

	test('a sensor whose curve is a share of its supply follows its supply at each moment, and a chip that measures against the same reads the same', () => {
		// An ADXL335 at 0 g gives half its supply: 1.5 V of 3 V, so 1.5 V of the chip's 3 V, 512.
		const { readings, report } = measured('{ "name": "J2", "footprint": { "pads": [{ "pin": 1, "at": [0, 0], "size": [0.6, 1.5] }, { "pin": 2, "at": [1.27, 0], "size": [0.6, 1.5] }, { "pin": 3, "at": [2.54, 0], "size": [0.6, 1.5] }] }, "at": AT, "value": "ADXL335", "pins": { "OUT": 1, "GND": 2, "VCC": 3 }, "model": { "is": "sensor", "senses": "acceleration", "curve": [[-3.6, 0.42], [3.6, 2.58]], "supply": 3, "amps": 0.00035, "ohms": 32000 } }', 'V3');
		assert.deepStrictEqual([report.ok, readings], [true, [512, 512]]);
	});
});
