/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { solveBaseHalfBoardCircuit } from '../../common/basehalfBoardCircuit.js';
import { baseHalfBoardCircuitOf } from '../../common/basehalfBoardCircuitOf.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';

/**
 * A button of four pads (docs/specs/board-running.md, "What a part is"):
 * the file says which two pins its switch joins, and two pads of one side
 * are one pin or two pins of one net.
 */
suite('BaseHalf boards: a button says which pins it joins (D163)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const pads = '[{ "pin": 1, "at": [-3, 2], "size": [1, 1] }, { "pin": 2, "at": [3, 2], "size": [1, 1] }, { "pin": 3, "at": [-3, -2], "size": [1, 1] }, { "pin": 4, "at": [3, -2], "size": [1, 1] }]';
	const board = (model: string, pins = '') => `{
		"board": 1,
		"outline": { "rect": [30, 20] },
		"parts": [
			{ "name": "J1", "footprint": "0603", "at": [-10, 5], "pins": { "V": 1, "G": 2 }, "model": { "is": "supply", "volts": { "V": 3.3, "G": 0 } } },
			{ "name": "R1", "footprint": "0603", "at": [-10, -5], "model": "resistor" },
			{ "name": "D1", "footprint": "0603", "at": [10, -5], "pins": { "A": 1, "K": 2 }, "model": "led" },
			{ "name": "SW1", "footprint": { "pads": ${pads} }, "at": [0, 0]${pins}, "model": ${model} }
		],
		"nets": [
			{ "name": "3V3", "pins": ["J1.V", "SW1.1", "SW1.2"] },
			{ "name": "SWITCHED", "pins": ["SW1.3", "SW1.4", "R1.1"] },
			{ "name": "LIGHT", "pins": ["R1.2", "D1.A"] },
			{ "name": "GND", "pins": ["J1.G", "D1.K"] }
		]
	}`;

	/** Whether the light is on with the button let go and pressed. */
	function lights(text: string): [boolean, boolean] {
		const reading = readBaseHalfBoard(text, testFootprints);
		assert.deepStrictEqual(reading.errors, undefined);
		const circuit = baseHalfBoardCircuitOf(reading.board!);
		return [solveBaseHalfBoardCircuit(circuit, new Map(), new Set()).lit.has('D1'), solveBaseHalfBoardCircuit(circuit, new Map(), new Set(['SW1'])).lit.has('D1')];
	}

	test('pads 1 and 2 of this button are one side of its switch: by them the press joins nothing, and between 1 and 3 it lights the light', () => {
		assert.deepStrictEqual(lights(board('"button"')), [false, false]);
		assert.deepStrictEqual(lights(board('{ "is": "button", "between": [1, 3] }')), [false, true]);
		assert.deepStrictEqual(lights(board('{ "is": "button", "between": ["2", "4"] }')), [false, true]);
		// By the names the part gives its pins.
		assert.deepStrictEqual(lights(board('{ "is": "button", "between": ["IN", "OUT"] }', ', "pins": { "IN": 2, "OUT": 3 }')), [false, true]);
	});

	test('what "between" cannot be is said at its place', () => {
		const errors = (model: string) => readBaseHalfBoard(board(model), testFootprints).errors?.map(error => [error.path, error.message]);
		const what = '"between" is the two pins the button joins while it is pressed, by their names or their pads\' numbers: [1, 3].';
		assert.deepStrictEqual(errors('{ "is": "button", "between": [1] }'), [['parts[3].model.between', what]]);
		assert.deepStrictEqual(errors('{ "is": "button", "between": [1, 1] }'), [['parts[3].model.between', what]]);
		assert.deepStrictEqual(errors('{ "is": "button", "between": "1-3" }'), [['parts[3].model.between', what]]);
		assert.deepStrictEqual(errors('{ "is": "button", "between": [1, 7] }'), [['parts[3].model', 'This button needs the pin "7", and the part has none of that name: name it in "pins".']]);
		// A light takes the figures of its currents (D168), and no "between".
		assert.deepStrictEqual(errors('{ "is": "led", "between": [1, 3] }')?.[0], ['parts[3].model.between', '"between" is not a field here. The fields are "is", "volts", "amps".']);
	});
});
