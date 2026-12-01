/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfBoardCircuit } from '../../common/basehalfBoardCircuit.js';
import { baseHalfBoardCircuitOf } from '../../common/basehalfBoardCircuitOf.js';
import { baseHalfBoardDiodeCurve } from '../../common/basehalfBoardDiode.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { BaseHalfBoardChipMaker, IBaseHalfBoardPress, IBaseHalfBoardRunReport, runBaseHalfBoard } from '../../common/basehalfBoardRun.js';
import { playedChip } from './basehalfBoardTestPlayed.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';

/**
 * A part has power by the solve (docs/specs/board-running.md, "Power over
 * time", "The circuit", D211): where the currents of a state are worked out,
 * the levels follow them, so a chip behind a MOSFET in its ground return, or
 * behind a diode whose rail a divider also reaches, runs as the currents have
 * it; a diode's curve never goes below 0 V; and `no power` names where the way
 * stops. The boards are a balancing robot's power of a trial, made small.
 */
suite('BaseHalf boards: a part has power by the solve, which the levels follow (D211)', () => {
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
	/** From its reset its light is dark, and lit 0.25 s after it. */
	const lightsLate: BaseHalfBoardChipMaker = playedChip(['PB5'], 1000, (cycle, io) => {
		io.set('PB5', cycle >= 250_000 ? 'high' : 'low');
	});
	const run = (text: string, seconds: number, presses: readonly IBaseHalfBoardPress[] = []): IBaseHalfBoardRunReport =>
		runBaseHalfBoard(circuitOf(text), new Uint8Array(2), lightsLate, { for: seconds, presses });

	const battery = '{ "name": "J1", "footprint": "pinrow2", "at": AT, "pins": { "BAT": 1, "BATN": 2 }, "model": { "is": "supply", "volts": { "BAT": 7.4, "BATN": 0 } } }';
	const regulator = `{ "name": "U4", "footprint": ${pads(3)}, "at": AT, "pins": { "VIN": 1, "GND": 2, "VOUT": 3 }, "model": { "is": "regulator", "volts": 3.3, "dropout": 1.1, "dropoutLeast": 1.1, "amps": 0.8 } }`;
	const chip = `{ "name": "U1", "footprint": ${pads(3)}, "at": AT, "pins": { "VCC": 1, "GND": 2, "PB5": 3 }, "model": { "is": "atmega328p", "clock": 1000000 } }`;
	const light = [
		'{ "name": "R1", "footprint": "0603", "at": AT, "value": "330", "model": "resistor" }',
		`{ "name": "D1", "footprint": ${pads(2)}, "at": AT, "value": "red", "pins": { "A": 1, "K": 2 }, "model": "led" }`
	];
	const lightNets = { LED: ['U1.PB5', 'R1.1'], LED_A: ['R1.2', 'D1.A'] };

	test('a chip whose ground returns through a MOSFET that its gate turns on runs, as the currents have it', () => {
		// The battery's minus on the drain, the board's ground on the source, the gate held up from the battery by a divider: the
		// body diode gives the ground a low first, and the gate then turns the MOSFET on.
		const report = run(board([
			battery, regulator, chip, ...light,
			`{ "name": "Q1", "footprint": ${pads(3)}, "at": AT, "value": "AO3400A", "pins": { "G": 1, "D": 2, "S": 3 }, "model": { "is": "mosfet", "volts": 2.5, "ohms": 0.048 } }`,
			'{ "name": "R7", "footprint": "0603", "at": AT, "value": "10k", "model": "resistor" }',
			'{ "name": "R8", "footprint": "0603", "at": AT, "value": "100k", "model": "resistor" }'
		], {
			BAT: ['J1.BAT', 'R7.1', 'U4.VIN'], BATN: ['J1.BATN', 'Q1.D'], GATE: ['R7.2', 'R8.1', 'Q1.G'],
			GND: ['Q1.S', 'R8.2', 'U4.GND', 'U1.GND', 'D1.K'], V3V3: ['U4.VOUT', 'U1.VCC'], ...lightNets
		}), 0.5);
		assert.deepStrictEqual([report.ok, report.findings, report.chip?.powered, report.lights.D1], [true, [], undefined, { times: 1, on: [[0.25, 0.5]] }]);
		// The MOSFET carries all that the battery gives back to its minus: the chip's own, the light's, and the divider's.
		assert.deepStrictEqual([report.currents!.parts!.Q1.amps, report.currents!.parts!.Q1.at], [report.currents!.supplies!.J1.amps, report.currents!.supplies!.J1.at]);
		assert.ok(report.currents!.parts!.Q1.amps > 0.004, `Q1 carries ${report.currents!.parts!.Q1.amps} A`);
	});

	test('a chip behind a diode whose rail a divider to the ground also reaches runs, and its regulator gives by its input', () => {
		const report = run(board([
			battery, regulator, chip, ...light,
			'{ "name": "J8", "footprint": "0603", "at": AT, "value": "power switch", "model": "button" }',
			`{ "name": "D3", "footprint": ${pads(2)}, "at": AT, "value": "SS34", "pins": { "K": 1, "A": 2 }, "model": { "is": "diode", "volts": 0.5, "amps": 3 } }`,
			'{ "name": "R5", "footprint": "0603", "at": AT, "value": "100k", "model": "resistor" }',
			'{ "name": "R6", "footprint": "0603", "at": AT, "value": "47k", "model": "resistor" }'
		], {
			BAT: ['J1.BAT', 'J8.1'], BATSW: ['J8.2', 'D3.A'], VBAT: ['D3.K', 'U4.VIN', 'R5.1'], VSENSE: ['R5.2', 'R6.1'],
			GND: ['J1.BATN', 'R6.2', 'U4.GND', 'U1.GND', 'D1.K'], V3V3: ['U4.VOUT', 'U1.VCC'], ...lightNets
		}), 0.5, [{ part: 'J8', at: 0, for: 1 }]);
		assert.deepStrictEqual([report.ok, report.findings, report.chip?.powered, report.lights.D1], [true, [], undefined, { times: 1, on: [[0.25, 0.5]] }]);
	});

	test('the state with the switch before the diode open comes to rest, and the chip runs from when it closes', () => {
		// The divider between the switch and the diode: with the switch open the rail behind the diode floats.
		const report = run(board([
			battery, regulator, chip, ...light,
			'{ "name": "J8", "footprint": "0603", "at": AT, "value": "power switch", "model": "button" }',
			`{ "name": "D3", "footprint": ${pads(2)}, "at": AT, "value": "SS34", "pins": { "K": 1, "A": 2 }, "model": { "is": "diode", "volts": 0.5, "amps": 3 } }`,
			'{ "name": "R5", "footprint": "0603", "at": AT, "value": "100k", "model": "resistor" }',
			'{ "name": "R6", "footprint": "0603", "at": AT, "value": "47k", "model": "resistor" }'
		], {
			BAT: ['J1.BAT', 'J8.1'], BATSW: ['J8.2', 'D3.A', 'R5.1'], VSENSE: ['R5.2', 'R6.1'], VBAT: ['D3.K', 'U4.VIN'],
			GND: ['J1.BATN', 'R6.2', 'U4.GND', 'U1.GND', 'D1.K'], V3V3: ['U4.VOUT', 'U1.VCC'], ...lightNets
		}), 0.5, [{ part: 'J8', at: 0.1, for: 1 }]);
		assert.deepStrictEqual([report.ok, report.findings, report.chip?.powered, report.lights.D1], [true, [], [[0.1, 0.5]], { times: 1, on: [[0.35, 0.5]] }]);
	});

	test('a diode\'s curve never goes below 0 V: a Schottky\'s first points are left out where the law reaches no current below it', () => {
		const curve = baseHalfBoardDiodeCurve(0.5, 3);
		assert.ok(curve.every(([volts]) => volts >= 0), `the curve begins at ${curve[0][0]} V`);
		// Its pieces grow less steep from each to the next, as the solve needs.
		for (let piece = 1; piece < curve.length - 1; piece++) {
			const before = (curve[piece][0] - curve[piece - 1][0]) / (curve[piece][1] - curve[piece - 1][1]);
			const after = (curve[piece + 1][0] - curve[piece][0]) / (curve[piece + 1][1] - curve[piece][1]);
			assert.ok(after <= before * (1 + 1e-9), `piece ${piece}`);
		}
		// A rectifier's is as before: the 1N4001's first point is 0.42 V at a millionth of its current.
		assert.strictEqual(Number(baseHalfBoardDiodeCurve(0.93, 1)[1][0].toFixed(4)), 0.42);
	});

	test('a chip without power is told where the way stops: a MOSFET in its ground return that does not conduct', () => {
		// The MOSFET the wrong way round: its body diode cannot give the board's ground a low, and its gate is held at its source.
		const report = run(board([
			battery, regulator, chip, ...light,
			`{ "name": "Q1", "footprint": ${pads(3)}, "at": AT, "value": "AO3400A", "pins": { "G": 1, "D": 2, "S": 3 }, "model": { "is": "mosfet", "volts": 2.5, "ohms": 0.048 } }`,
			'{ "name": "R8", "footprint": "0603", "at": AT, "value": "100k", "model": "resistor" }'
		], {
			BAT: ['J1.BAT', 'U4.VIN'], BATN: ['J1.BATN', 'Q1.S', 'R8.2'], GATE: ['R8.1', 'Q1.G'],
			GND: ['Q1.D', 'U4.GND', 'U1.GND', 'D1.K'], V3V3: ['U4.VOUT', 'U1.VCC'], ...lightNets
		}), 0.2);
		assert.strictEqual(report.ok, false);
		const said = report.findings.filter(finding => finding.kind === 'no power').map(finding => finding.message).join(' ');
		assert.ok(/stops at Q1, which does not conduct: its gate Q1\.G is at 0 V over its source, below the 2\.5 V from which it conducts/.test(said), said);
	});
});
