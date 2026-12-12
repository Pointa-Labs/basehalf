/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { baseHalfBoardCircuitOf } from '../../common/basehalfBoardCircuitOf.js';
import { baseHalfBoardNamedFiles } from '../../common/basehalfBoardPartFiles.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { BaseHalfBoardChipMaker, startBaseHalfBoardRun } from '../../common/basehalfBoardRun.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';
import { AMS1117_PART, testPartFiles } from './basehalfBoardTestPartFiles.js';

/**
 * Part files (docs/specs/board-running.md, "Part files", D196): a part's
 * figures from its data sheet, each with its place, read and checked when a
 * board names it; a board that uses one; a regulator whose drop is near one
 * voltage at every current; and a part that gives nothing, whose run says
 * each figure it assumed and each rating it did not check.
 */
suite('BaseHalf boards: part files, typical figures, and ratings of a part\'s own (D196)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	/** A supply of `volts` into a regulator whose model is `model`, and a load of `load` ohms on its output. */
	const board = (model: string, volts = 4, load = '33', more = '') => `{
		"board": 1,
		"outline": { "rect": [40, 20] },
		"parts": [
			{ "name": "J1", "footprint": "pinrow2", "at": [-15, 0], "pins": { "V": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "V": ${volts}, "GND": 0 } } },
			{ "name": "U1", "footprint": "sot223", "at": [0, 0]${more}, "model": ${model} },
			{ "name": "R1", "footprint": "pinrow2", "at": [12, 0], "value": "${load}", "model": { "is": "resistor", "watts": 10 } }
		],
		"nets": [
			{ "name": "VIN", "pins": ["J1.V", "U1.VIN"] },
			{ "name": "VOUT", "pins": ["U1.VOUT", "R1.1"] },
			{ "name": "GND", "pins": ["J1.GND", "U1.GND", "R1.2"] }
		]
	}`;
	const ams = '{ "file": "parts/AMS1117-3.3.part.json" }';
	const typical = '{ "is": "regulator", "volts": 3.3 }';
	const typicalPins = ', "pins": { "GND": 1, "VOUT": 2, "VIN": 3 }';
	const errors = (text: string, more: Readonly<Record<string, string>> = {}) => readBaseHalfBoard(text, testFootprints, testPartFiles(more)).errors?.map(error => `${error.path}: ${error.message}`);
	const noChip: BaseHalfBoardChipMaker = () => { throw new Error('No chip runs here.'); };
	const run = (text: string) => {
		const reading = readBaseHalfBoard(text, testFootprints, testPartFiles());
		assert.deepStrictEqual(reading.errors, undefined);
		const runner = startBaseHalfBoardRun(baseHalfBoardCircuitOf(reading.board!), undefined, noChip);
		runner.advance(0.01);
		return { out: Number(runner.volts('VOUT')!.toFixed(4)), report: runner.report() };
	};

	test('a board names a part file by its path, and the part takes its figures and its pins from it', () => {
		const reading = readBaseHalfBoard(board(ams), testFootprints, testPartFiles());
		assert.deepStrictEqual(reading.errors, undefined);
		const part = reading.board!.parts.find(each => each.name === 'U1')!;
		// Its pins are its data sheet's, as its part file gives them, on the pads of the footprint of its package.
		assert.deepStrictEqual([[...part.pins], part.model], [[['GND', '1'], ['VOUT', '2'], ['VIN', '3']], { is: 'regulator', volts: 3.3, dropout: 1.1, dropoutLeast: 1.1, amps: 0.8, quiescent: 0.005, inputVolts: 15, junction: 125 }]);
		// The files a board names are read with it: its footprint files and its part files.
		assert.deepStrictEqual(baseHalfBoardNamedFiles(board(ams)), ['parts/AMS1117-3.3.part.json']);
	});

	test('a regulator whose drop is near one voltage at every current drops it at every current: 4 V less 1.1 V at 88 mA and at 518 mA', () => {
		// The AMS1117's 1.1 V at 0.8 A, near one voltage at every current: from 4 V it gives 2.9 V into 33 ohms, 87.9 mA, and into
		// 5.6 ohms, 518 mA, alike. A typical LDO drops 0.42 ohms times its current, 42 mV at the 100 mA it gives into 33 ohms,
		// and holds its 3.3 V.
		const light = run(board(ams)), heavy = run(board(ams, 4, '5.6'));
		assert.deepStrictEqual([light.out, heavy.out, light.report.currents?.parts?.U1.amps, heavy.report.currents?.parts?.U1.amps], [2.9, 2.9, 0.0879, 0.518]);
		assert.deepStrictEqual(run(board(typical, 4, '33', typicalPins)).out, 3.3);
		// From 5 V it holds its 3.3 V, 1.7 V above, which is more than its 1.1 V.
		assert.deepStrictEqual(run(board(ams, 5)).out, 3.3);
		// Its figures are its own, but for the heat its package takes on this board, which its data sheet gives for no board: a
		// typical SOT-223's, said as assumed, and how its inside follows its heat over time, by a part's curve in that package (D241). Its
		// input is held to its own 15 V.
		assert.deepStrictEqual(light.report.figures?.U1, {
			assumed: {
				watts: '100 \u00b0C/W from its inside to the air: a typical sot223\'s, on little copper in still air',
				network: 'its inside follows its heat over time by the transient thermal impedance of a sot223, a single pulse on a small board, that of Diodes Incorporated\'s FZT851 (DS33174 Rev. 7-2, p. 3)'
			}
		});
		const fed = run(board(ams, 16, '3300'));
		assert.deepStrictEqual(fed.report.findings.map(finding => [finding.kind, finding.where, finding.message]), [['over rating', 'U1', 'U1 has 16 V on its input over its GND, above the 15 V of its "inputVolts". A regulator made for that input, with its "inputVolts" from its data sheet, or a lower input keeps it in its rating.']]);
	});

	test('a part that gives nothing runs on the typical figures of its kind, each said as assumed, and is held to no rating', () => {
		const { out, report } = run(board(typical, 12, '33', typicalPins));
		assert.deepStrictEqual([out, report.findings], [3.3, []]);
		assert.deepStrictEqual(report.figures?.U1, {
			assumed: { dropout: '0.25 V at 600 mA, in proportion to its current: a typical LDO\'s', quiescent: '0.055 mA of its own: a typical LDO\'s' },
			unchecked: { amps: 'the most current it gives is not held', inputVolts: 'the most voltage of its input is not held', junction: 'its heat is not held: give the most temperature of its inside, "junction", with the heat its package takes on this board, "watts"' }
		});
		// No named part stands in for it: its 12 V in is no finding, and nothing of the report names another part.
		assert.ok(!JSON.stringify(report).includes('AP2112'));
	});

	test('what is wrong of a part file is said at its place in the board, with its own place and line', () => {
		const file = (text: string) => errors(board('{ "file": "parts/x.part.json" }'), { 'parts/x.part.json': text });
		// A figure without its place in the data sheet, and a place of no figure.
		const noPlace = AMS1117_PART.replace('"junction": "page 2 of 8, Absolute Maximum Ratings: 125 \\u00b0C"', '"colour": "p. 9"');
		assert.deepStrictEqual(file(noPlace), ['parts[1].model.file: The part file "parts/x.part.json" is wrong. At "from.colour", on line 16: "colour" is no figure of the model; "from" says where each of them is from: "volts", "dropout", "dropoutLeast", "amps", "quiescent", "inputVolts", "junction". At "from", on line 9: Each figure of a part file says where in its data sheet it is from, and "junction" does not: give its place in "from", as "junction": "p. 3, Table 1".']);
		// A figure in another unit: 55 microamperes written as 55.
		assert.deepStrictEqual(file(AMS1117_PART.replace('"quiescent": 0.005', '"quiescent": 55')), ['parts[1].model.file: The part file "parts/x.part.json" is wrong. At "model.quiescent", on line 8: "quiescent", its own current in amperes, is below "amps", the most it gives, 0.8; it is 55: a current of microamperes is written as 0.000055.']);
		// The version of its format, and a file that is not there.
		assert.deepStrictEqual(file(AMS1117_PART.replace('"part": 1', '"part": 2')), ['parts[1].model.file: The part file "parts/x.part.json" is wrong. At "part", on line 2: "part" is the version of the format of a part file, 1.']);
		assert.deepStrictEqual(errors(board('{ "file": "parts/none.part.json" }')), ['parts[1].model.file: The part file "parts/none.part.json" is not there or cannot be read.']);
		// Its package against the footprint, and its pins against the footprint's pads, said there and not again as pins its model lacks.
		assert.deepStrictEqual(errors(board(ams).replace('"footprint": "sot223"', '"footprint": "0603"')), ['parts[1].footprint: The part file "parts/AMS1117-3.3.part.json" says the part\'s package is "SOT-223", and the footprint "0603" is no footprint of it: give the footprint of that package.', 'parts[1].model.file: The part file "parts/AMS1117-3.3.part.json" gives the pin "VIN" the pad 3, and the footprint has no pad numbered 3; its pads are 1, 2.']);
		assert.deepStrictEqual(file(AMS1117_PART.replace('"package": "SOT-223",', '').replace('"VIN": 3', '"VIN": 7')), ['parts[1].model.file: The part file "parts/x.part.json" gives the pin "VIN" the pad 7, and the footprint has no pad numbered 7; its pads are 1, 2, 3, 4.']);
		// Its pins are its part file's alone, which it keeps when the board gives others, and a figure is given once.
		assert.deepStrictEqual(errors(board(ams, 4, '33', typicalPins)), ['parts[1].pins: The part\'s pins are those of its part file "parts/AMS1117-3.3.part.json", from its data sheet: give them there, and not here.']);
		assert.deepStrictEqual(errors(board('{ "file": "parts/AMS1117-3.3.part.json", "quiescent": 0.01 }')), ['parts[1].model.quiescent: "quiescent" is given in the part file "parts/AMS1117-3.3.part.json": a figure is given once, there or here.']);
	});
});
