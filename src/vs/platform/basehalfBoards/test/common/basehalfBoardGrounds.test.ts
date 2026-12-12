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
 * A level is a voltage over the ground of what drives it, and a part reads
 * its pins over its own ground (docs/specs/board-running.md, "The circuit",
 * criterion 161, D234): a chip on one supply that drives a motor driver on
 * another, with and without the two supplies' 0 V joined.
 */
suite('BaseHalf boards: a part reads a level over its own ground (D234)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	/** The pads of a part written into the file: `count` pads in a row. */
	const pads = (count: number) => `{ "pads": [${Array.from({ length: count }, (_, index) => `{ "pin": ${index + 1}, "at": [${index * 1.27}, 0], "size": [0.6, 1.5] }`).join(', ')}] }`;

	/** A board of these parts and nets, each part and net as the file writes it, and the pins it leaves open. */
	const board = (parts: readonly string[], nets: Record<string, readonly string[]>, open: readonly string[] = []) => `{
		"board": 1,
		"outline": { "rect": [60, 40] },
		"parts": [${parts.map((part, index) => part.replace('AT', `[${-25 + (index % 8) * 7}, ${-15 + Math.floor(index / 8) * 8}]`)).join(',\n')}],
		"nets": [${Object.entries(nets).map(([name, pins]) => `{ "name": "${name}", "pins": [${pins.map(pin => `"${pin}"`).join(', ')}] }`).join(',\n')}],
		"open": [${open.map(pin => `"${pin}"`).join(', ')}]
	}`;

	function circuitOf(text: string): IBaseHalfBoardCircuit {
		const reading = readBaseHalfBoard(text, testFootprints);
		assert.deepStrictEqual(reading.errors, undefined);
		return baseHalfBoardCircuitOf(reading.board!);
	}

	/** The firmware, played: PB5 low from its reset, and high from 0.25 s. */
	const late = playedChip(['PB5'], 1000, (cycle, io) => io.set('PB5', cycle >= 250_000 ? 'high' : 'low'));
	const run = (text: string): IBaseHalfBoardRunReport => runBaseHalfBoard(circuitOf(text), new Uint8Array(2), late, { for: 0.5, presses: [] }, { watch: ['A'] });
	const kinds = (report: IBaseHalfBoardRunReport) => report.findings.map(finding => [finding.kind, finding.where, finding.at]);

	/**
	 * A chip on a supply of 5 V, J2, whose PB5 is the IN1 of a motor driver on
	 * a supply of 12 V, J1, with its IN2 on its own ground. `grounds` are the
	 * nets of the 0 V pins: one net for both, or one for each side.
	 */
	const driven = (grounds: Record<string, readonly string[]>, parts: readonly string[] = [], nets: Record<string, readonly string[]> = {}, open: readonly string[] = []) => board([
		'{ "name": "J1", "footprint": "pinrow2", "at": AT, "pins": { "VM": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VM": 12, "GND": 0 } } }',
		'{ "name": "J2", "footprint": "pinrow2", "at": AT, "pins": { "V5": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "V5": 5, "GND": 0 } } }',
		`{ "name": "U1", "footprint": ${pads(3)}, "at": AT, "pins": { "VCC": 1, "GND": 2, "PB5": 3 }, "model": { "is": "atmega328p", "clock": 1000000 } }`,
		`{ "name": "U2", "footprint": ${pads(6)}, "at": AT, "pins": { "IN1": 1, "IN2": 2, "OUT1": 3, "OUT2": 4, "VM": 5, "GND": 6 }, "model": "bridge" }`,
		'{ "name": "M1", "footprint": "pinrow2", "at": AT, "model": "motor" }',
		...parts
	], { VM: ['J1.VM', 'U2.VM'], '5V': ['J2.V5', 'U1.VCC'], IN: ['U1.PB5', 'U2.IN1'], A: ['U2.OUT1', 'M1.1'], B: ['U2.OUT2', 'M1.2'], ...grounds, ...nets }, open);
	const joined = { GND: ['J1.GND', 'J2.GND', 'U1.GND', 'U2.GND', 'U2.IN2'] };
	const apart = { GND: ['J1.GND', 'U2.GND', 'U2.IN2'], GND2: ['J2.GND', 'U1.GND'] };

	test('criterion 161: a motor driver whose ground is not joined to the chip\'s reads no level at its input, which is `floating`, and drives nothing; joined, it drives', () => {
		// The grounds joined: from 0.25 s the driver drives OUT1 high.
		const together = run(driven(joined));
		assert.deepStrictEqual([kinds(together), together.watched?.A.at.at(-1)], [[], [0.25, 'high']]);
		// Each on its own: the chip's high is over its own 0 V, to which nothing joins the driver's GND, so no current comes back
		// and the driver reads no level at IN1: it never drives OUT1.
		const alone = run(driven(apart));
		assert.deepStrictEqual([kinds(alone), alone.watched?.A.at.some(([, level]) => level === 'high')], [[['floating', 'U2.IN1', 0]], false]);
		assert.strictEqual(alone.findings[0].message, 'U2.IN1 is on the net "IN", and U1.PB5 holds it over a ground that nothing joins to the GND of "U2": no current comes back between the two, so "U2" reads no level there. Join the grounds.');
	});

	test('a part reads the pull of its own side where the grounds are not joined, and a supply with no way back gives no power (D234)', () => {
		// A pull-down of 10 k from IN1 to the driver's own ground: apart, the driver reads its own low, which is no finding, and
		// does not follow the chip; joined, the chip's high is driven over the pull-down, and the driver follows it.
		const pulled = (grounds: Record<string, readonly string[]>) => driven(grounds, ['{ "name": "R1", "footprint": "0603", "at": AT, "value": "10k", "model": "resistor" }'], { IN: ['U1.PB5', 'U2.IN1', 'R1.1'], [Object.keys(grounds)[0]]: [...Object.values(grounds)[0], 'R1.2'] });
		const alone = run(pulled(apart));
		assert.deepStrictEqual([kinds(alone), alone.watched?.A.at.some(([, level]) => level === 'high')], [[], false]);
		assert.deepStrictEqual(run(pulled(joined)).watched?.A.at.at(-1), [0.25, 'high']);
		// The driver's VM from J1 and its GND on J2's 0 V, J1's 0 V on nothing: no current comes back to J1, so the driver has no
		// power when the chip tells it to drive.
		const unreturned = run(driven({ GND: ['J2.GND', 'U1.GND', 'U2.GND', 'U2.IN2'] }, [], {}, ['J1.GND']));
		assert.deepStrictEqual(kinds(unreturned), [['no power', 'U2.VM', 0.25]]);
	});

	test('the reader refuses a supply with no pin at 0 V, the end its voltages are over (D234)', () => {
		const reading = readBaseHalfBoard(board(['{ "name": "J1", "footprint": "pinrow2", "at": AT, "pins": { "V": 1, "W": 2 }, "model": { "is": "supply", "volts": { "V": 5, "W": 3 } } }'], {}, ['J1.V', 'J1.W']), testFootprints);
		assert.deepStrictEqual(reading.errors?.map(error => error.message), ['A supply has a pin at 0 V, the end its other pins\' voltages are over and to which its current comes back: { "VBUS": 5, "GND": 0 }.']);
	});
});
