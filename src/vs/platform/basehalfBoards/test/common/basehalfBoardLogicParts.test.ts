/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfBoardPinState, solveBaseHalfBoardCircuit } from '../../common/basehalfBoardCircuit.js';
import { baseHalfBoardCircuitOf } from '../../common/basehalfBoardCircuitOf.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';

/**
 * A clock and logic of one's own as parts of a board
 * (docs/specs/board-running.md, "Logic of one's own"): what the file says
 * of them, and what their pins do in the circuit.
 */
suite('BaseHalf boards: a clock and logic as parts of a board (D164)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const three = '{ "pads": [{ "pin": 1, "at": [-2, 0], "size": [1, 1] }, { "pin": 2, "at": [0, 0], "size": [1, 1] }, { "pin": 3, "at": [2, 0], "size": [1, 1] }, { "pin": 4, "at": [4, 0], "size": [1, 1] }] }';
	const board = (clock: string, logic: string, pins = '{ "VCC": 1, "GND": 2, "clk": 3, "out": 4 }') => `{
		"board": 1,
		"outline": { "rect": [40, 20] },
		"parts": [
			{ "name": "J1", "footprint": "0603", "at": [-15, 5], "pins": { "V": 1, "G": 2 }, "model": { "is": "supply", "volts": { "V": 3.3, "G": 0 } } },
			{ "name": "X1", "footprint": ${three}, "at": [-8, -5], "pins": { "VCC": 1, "OUT": 2, "GND": 3 }, "model": ${clock} },
			{ "name": "U1", "footprint": ${three}, "at": [4, -5], "pins": ${pins}, "model": ${logic} },
			{ "name": "R1", "footprint": "0603", "at": [12, 5], "model": "resistor" },
			{ "name": "D1", "footprint": "0603", "at": [16, 5], "pins": { "A": 1, "K": 2 }, "model": "led" }
		],
		"nets": [
			{ "name": "3V3", "pins": ["J1.V", "X1.VCC", "U1.VCC"] },
			{ "name": "GND", "pins": ["J1.G", "X1.GND", "U1.GND", "D1.K"] },
			{ "name": "CLK", "pins": ["X1.OUT", "U1.clk"] },
			{ "name": "OUT", "pins": ["U1.out", "R1.1"] },
			{ "name": "LIGHT", "pins": ["R1.2", "D1.A"] }
		]
	}`;
	const CLOCK = '{ "is": "clock", "hertz": 1000000 }', LOGIC = '{ "is": "logic", "netlist": "logic/top.json" }';

	test('the file says what a clock and a logic part are, and the circuit has every pin the logic part names', () => {
		const reading = readBaseHalfBoard(board(CLOCK, '{ "is": "logic", "netlist": "logic/top.json", "top": "blink" }'), testFootprints);
		assert.deepStrictEqual(reading.errors, undefined);
		assert.deepStrictEqual(reading.board!.parts.map(part => part.model).slice(1, 3), [{ is: 'clock', hertz: 1000000 }, { is: 'logic', netlist: 'logic/top.json', top: 'blink' }]);
		const circuit = baseHalfBoardCircuitOf(reading.board!);
		assert.deepStrictEqual(circuit.parts.filter(part => part.name === 'X1' || part.name === 'U1').map(part => [part.name, [...part.nodes]]), [
			['X1', [['OUT', 'CLK'], ['VCC', '3V3'], ['GND', 'GND']]],
			['U1', [['VCC', '3V3'], ['GND', 'GND'], ['clk', 'CLK'], ['out', 'OUT']]]
		]);
	});

	test('what the pins of a clock and of logic do drives their nets: the light is on while the logic\'s output is high', () => {
		const circuit = baseHalfBoardCircuitOf(readBaseHalfBoard(board(CLOCK, LOGIC), testFootprints).board!);
		const doing = (clock: BaseHalfBoardPinState, out: BaseHalfBoardPinState) => new Map<string, ReadonlyMap<string, BaseHalfBoardPinState>>([['X1', new Map([['OUT', clock]])], ['U1', new Map<string, BaseHalfBoardPinState>([['out', out], ['clk', 'input']])]]);
		const solve = (clock: BaseHalfBoardPinState, out: BaseHalfBoardPinState) => {
			const state = solveBaseHalfBoardCircuit(circuit, new Map(), new Set(), doing(clock, out));
			return [state.level('CLK'), state.level('OUT'), state.lit.has('D1'), state.findings.map(finding => finding.kind)];
		};
		assert.deepStrictEqual(solve('high', 'high'), ['high', 'high', true, []]);
		assert.deepStrictEqual(solve('low', 'low'), ['low', 'low', false, []]);
		// An output that is unknown drives nothing: the net is held only by what else is on it.
		assert.deepStrictEqual(solve('high', 'input'), ['high', 'none', false, []]);
		// Without what the parts do, as for a circuit worked out before a run, they drive nothing.
		assert.deepStrictEqual(solveBaseHalfBoardCircuit(circuit, new Map(), new Set()).level('CLK'), 'none');
		// Two that drive one net to different levels are found as any two are.
		const fought = baseHalfBoardCircuitOf(readBaseHalfBoard(board(CLOCK, LOGIC).replace('{ "name": "OUT", "pins": ["U1.out", "R1.1"] },', '').replace('"X1.OUT", "U1.clk"', '"X1.OUT", "U1.clk", "U1.out"'), testFootprints).board!);
		assert.deepStrictEqual(solveBaseHalfBoardCircuit(fought, new Map(), new Set(), doing('high', 'low')).findings.map(finding => [finding.kind, finding.where]), [['conflict', 'CLK']]);
	});

	test('what a clock or a logic part cannot be is said at its place', () => {
		const errors = (clock: string, logic: string, pins?: string) => readBaseHalfBoard(board(clock, logic, pins), testFootprints).errors?.map(error => [error.path, error.message]);
		assert.deepStrictEqual(errors('"clock"', LOGIC), [['parts[1].model', 'A clock says how often it goes high in a second: { "is": "clock", "hertz": 1000000 }.']]);
		assert.deepStrictEqual(errors('{ "is": "clock", "hertz": 0.5 }', LOGIC), [['parts[1].model.hertz', '"hertz" is a whole number; it is 0.5.']]);
		const netlist = 'Logic names the netlist a synthesizer wrote, a file whose name ends in .json, by its path from the folder of this file: { "is": "logic", "netlist": "logic/top.json" }.';
		assert.deepStrictEqual(errors(CLOCK, '"logic"'), [['parts[2].model', netlist]]);
		assert.deepStrictEqual(errors(CLOCK, '{ "is": "logic", "netlist": "logic/top.v" }'), [['parts[2].model.netlist', netlist]]);
		assert.deepStrictEqual(errors(CLOCK, LOGIC, '{ "VCC": 1, "clk": 3, "out": 4 }')?.[0], ['parts[2].model', 'Logic needs the pin "GND", and the part has none of that name: name it in "pins".']);
	});
});
