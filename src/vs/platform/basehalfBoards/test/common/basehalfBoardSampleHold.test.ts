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
 * An ADC reads what its sample-and-hold took (docs/specs/board-running.md,
 * "What the chip measures", D246): the ATmega328P's 14 pF charges through
 * the source's resistance and its own 100 kilohms, from what it held of the
 * channel before, for the time it had the channel before it held it. A
 * divider of 820 and 270 kilohms read 12 us after another channel reads short
 * of its 0.248 of the supply, or over it, as the real one does; one of 10 and
 * 3.3 kilohms reads its voltage within a step.
 */
suite('BaseHalf boards: an ADC reads what its sample-and-hold took (D246)', () => {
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

	/** 1.5 cycles of an ADC clock of 125 kHz, 16 MHz over 128: the moment an ATmega328P holds after a conversion starts. */
	const HOLD = 12e-6;

	/**
	 * An ATmega328P on 5 V with PC1 on a divider of `upper` over `lower` ohms, PC0 on the 5 V and PC2 on the ground, and with a
	 * capacitor at PC1 where given. It measures PC2 for long at 0.1 s and PC1 just after it, PC0 for long at 0.2 s and PC1 just
	 * after it, and PC1 for long at 0.3 s: as analogRead chooses a channel and starts at once, it had PC1 for 12 us.
	 */
	function sampled(upper: string, lower: string, capacitor?: string): { readonly readings: number[]; readonly report: IBaseHalfBoardRunReport } {
		const readings: number[] = [];
		const long = { hold: HOLD, seconds: 1e-3 }, short = { hold: HOLD, seconds: HOLD };
		const chip = playedChip(['PC0', 'PC1', 'PC2'], 1000, (cycle, io) => {
			switch (cycle) {
				case 100_000: io.sample('PC2', long); break;
				case 101_000: readings.push(io.sample('PC1', short)); break;
				case 200_000: io.sample('PC0', long); break;
				case 201_000: readings.push(io.sample('PC1', short)); break;
				case 300_000: readings.push(io.sample('PC1', long)); break;
			}
		});
		const text = board([
			'{ "name": "J1", "footprint": "pinrow2", "at": AT, "pins": { "V5": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "V5": 5, "GND": 0 } } }',
			`{ "name": "U1", "footprint": ${pads(5)}, "at": AT, "pins": { "VCC": 1, "GND": 2, "PC0": 3, "PC1": 4, "PC2": 5 }, "model": { "is": "atmega328p", "clock": 1000000 } }`,
			`{ "name": "R1", "footprint": "0603", "at": AT, "value": "${upper}", "model": "resistor" }`,
			`{ "name": "R2", "footprint": "0603", "at": AT, "value": "${lower}", "model": "resistor" }`,
			...capacitor ? [`{ "name": "C1", "footprint": "0603", "at": AT, "value": "${capacitor}", "model": "capacitor" }`] : []
		], {
			V5: ['J1.V5', 'U1.VCC', 'R1.1', 'U1.PC0'], GND: ['J1.GND', 'U1.GND', 'R2.2', 'U1.PC2', ...capacitor ? ['C1.2'] : []],
			A1: ['R1.2', 'R2.1', 'U1.PC1', ...capacitor ? ['C1.1'] : []]
		});
		const report = runBaseHalfBoard(circuitOf(text), new Uint8Array(2), chip, { for: 0.4, presses: [] });
		return { readings, report };
	}

	/** What the sample-and-hold holds after `seconds` on a divider from `from`, worked by hand: one RC, the source's resistance and its own 100 kilohms in a row with 14 pF. */
	function byHand(upper: number, lower: number, from: number, seconds: number): number {
		const volts = 5 * lower / (upper + lower), source = upper * lower / (upper + lower);
		return volts + (from - volts) * Math.exp(-seconds / ((source + 100e3) * 14e-12));
	}

	test('820k over 270k read 12 us after the ground reads short of 0.248 of the supply, and after 5 V over it, by the charge of its 14 pF', () => {
		// 5 x 270 / 1090 = 1.2385 V, 253.65 of 1024 steps; the source is 820k || 270k = 203.12 kilohms, and with its own 100 the time
		// constant is 303.12 kilohms x 14 pF = 4.2437 us. In 12 us, e^(-2.8277) = 0.05915 of the way is left: from 0 V it holds
		// 1.2385 x 0.94085 = 1.1653 V, 238.65 steps; from 5 V, 1.2385 + 3.7615 x 0.05915 = 1.4610 V, 299.21 steps.
		assert.ok(Math.abs(byHand(820e3, 270e3, 0, HOLD) - 1.16528) < 1e-5, `${byHand(820e3, 270e3, 0, HOLD)}`);
		assert.ok(Math.abs(byHand(820e3, 270e3, 5, HOLD) - 1.46101) < 1e-5, `${byHand(820e3, 270e3, 5, HOLD)}`);
		const { readings, report } = sampled('820k', '270k');
		assert.deepStrictEqual([report.ok, readings], [true, [238, 299, 253]]);
		const analog = report.analog?.['U1.PC1'];
		// The last reading had the channel for 1 ms, 236 time constants: its net's voltage.
		assert.strictEqual(analog?.volts, 1.24);
		// The note says the most it read away from its net, and why.
		assert.strictEqual(analog?.note, 'U1.PC1 read 1.46 V at 0.201012 s where its net was at 1.24 V: U1\'s ADC took it on its sample-and-hold of 14 pF for 12 µs, from the 5 V it held before, through the source\'s 203 kΩ and its own 100 kΩ: 2.83 of their time constant of 4.24 µs.');
	});

	test('10k over 3.3k reads its voltage within a step, from the ground and from 5 V', () => {
		// 5 x 3.3 / 13.3 = 1.2406 V, 254.08 steps; 10k || 3.3k = 2.4812 kilohms, a time constant of 102.48 kilohms x 14 pF = 1.4347 us,
		// of which 12 us are 8.364: e^(-8.364) = 0.000233 of the way is left, 0.29 mV from 0 V and 0.88 mV from 5 V, below the
		// 4.88 mV of a step.
		assert.ok(Math.abs(byHand(10e3, 3.3e3, 0, HOLD) - 5 * 3.3 / 13.3) < 0.0003);
		assert.ok(Math.abs(byHand(10e3, 3.3e3, 5, HOLD) - 5 * 3.3 / 13.3) < 0.0009);
		const { readings, report } = sampled('10k', '3.3k');
		assert.deepStrictEqual([report.ok, readings], [true, [254, 254, 254]]);
		assert.strictEqual(report.analog?.['U1.PC1']?.note, undefined);
	});

	test('a capacitor of 100 nF at the pin gives the sample-and-hold its charge: 820k over 270k reads its voltage after 5 V', () => {
		// The 14 pF shares its charge with the 100 nF at once through its own 100 kilohms: 3.7615 V x 14 pF / 100.014 nF = 0.53 mV,
		// a ninth of a step; the 100 nF is back through the 203 kilohms in its 20 ms. The capacitor charged from 0 V in 0.1 s, 4.9 of
		// its time constants, so the first reading, at 0.101 s, is short by its own charge: 1.2385 x e^(-0.101 / 0.020312) =
		// 8.6 mV, and less again by what the 14 pF took from it at the ground.
		const { readings, report } = sampled('820k', '270k', '100nF');
		assert.deepStrictEqual([report.ok, readings.slice(1)], [true, [253, 253]]);
		assert.strictEqual(report.analog?.['U1.PC1']?.note, undefined);
	});
});
