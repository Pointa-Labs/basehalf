/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfBoard } from '../../common/basehalfBoardFormat.js';
import { BASEHALF_BOARD_LOGIC_RECIPE } from '../../common/basehalfBoardLogic.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { BaseHalfBoardNetlistFile, baseHalfBoardNetlistFiles, readBaseHalfBoardNetlists } from '../../common/basehalfBoardRunFiles.js';
import { baseHalfBoardRunNames } from '../../common/basehalfBoardRunNames.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';
import { COUNTER_NETLIST, DIVIDER_NETLIST, LATCH_NETLIST } from './basehalfBoardTestNetlists.js';

/**
 * The netlists of a board's logic parts as the files of a run
 * (docs/specs/board-running.md, "Logic of one's own" and "A run in the
 * board view"): read once for the command and for the window's worker, with
 * the words of each refusal.
 */
suite('BaseHalf boards: the netlists of a run and the words for what cannot be run (D164)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const pads = (count: number) => `{ "pads": [${Array.from({ length: count }, (_, index) => `{ "pin": ${index + 1}, "at": [${index * 2}, 0], "size": [1, 1] }`).join(', ')}] }`;
	/** Two counters that name one netlist file, two registers in a chain that name another, and a resistor. */
	const TEXT = `{
		"board": 1,
		"outline": { "rect": [60, 30] },
		"parts": [
			{ "name": "J1", "footprint": "pinrow2", "at": [-25, 10], "pins": { "V": 1, "G": 2 }, "model": { "is": "supply", "volts": { "V": 3.3, "G": 0 } } },
			{ "name": "U1", "footprint": ${pads(5)}, "at": [-20, 0], "pins": { "VCC": 1, "GND": 2, "clk": 3, "rst": 4, "count_3": 5 }, "model": { "is": "logic", "netlist": "logic/counter.json" } },
			{ "name": "U2", "footprint": ${pads(5)}, "at": [-5, 0], "pins": { "VCC": 1, "GND": 2, "clk": 3, "rst": 4, "full": 5 }, "model": { "is": "logic", "netlist": "logic/counter.json", "top": "counter" } },
			{ "name": "U3", "footprint": ${pads(4)}, "at": [10, 0], "pins": { "VCC": 1, "GND": 2, "clk": 3, "half": 4 }, "model": { "is": "logic", "netlist": "divider.json" } },
			{ "name": "R1", "footprint": "0603", "at": [20, 10], "model": "resistor" }
		],
		"nets": [
			{ "name": "3V3", "pins": ["J1.V", "U1.VCC", "U2.VCC", "U3.VCC"] },
			{ "name": "GND", "pins": ["J1.G", "U1.GND", "U2.GND", "U3.GND"] }
		]
	}`;
	const board = (text = TEXT): IBaseHalfBoard => {
		const reading = readBaseHalfBoard(text, testFootprints);
		assert.deepStrictEqual(reading.errors, undefined);
		return reading.board!;
	};
	const FILES: Readonly<Record<string, BaseHalfBoardNetlistFile>> = { 'logic/counter.json': { text: COUNTER_NETLIST }, 'divider.json': { text: DIVIDER_NETLIST } };
	const problem = (files: Readonly<Record<string, BaseHalfBoardNetlistFile>>, text = TEXT) => readBaseHalfBoardNetlists(board(text), netlist => files[netlist] ?? {}).problem;

	test('the netlist files of a board are those its logic parts name, each once, and each part has the gates of its file', () => {
		assert.deepStrictEqual(baseHalfBoardNetlistFiles(board()), ['logic/counter.json', 'divider.json']);
		assert.deepStrictEqual(baseHalfBoardNetlistFiles(board(TEXT.replace(/"model": \{ "is": "logic"[^}]*\}/g, '"model": "resistor"'))), []);
		const asked: string[] = [];
		const read = readBaseHalfBoardNetlists(board(), netlist => {
			asked.push(netlist);
			return FILES[netlist];
		});
		assert.deepStrictEqual([asked, [...read.netlists!].map(([part, netlist]) => [part, netlist.name, netlist.registers.length]), read.problem],
			[['logic/counter.json', 'logic/counter.json', 'divider.json'], [['U1', 'counter', 4], ['U2', 'counter', 4], ['U3', 'divider', 2]], undefined]);
		// A board without logic has no netlist to read, and nothing is asked for.
		const plain = readBaseHalfBoardNetlists(board(TEXT.replace(/"model": \{ "is": "logic"[^}]*\}/g, '"model": "resistor"')), () => assert.fail('no file is asked for'));
		assert.deepStrictEqual([plain.netlists?.size, plain.problem], [0, undefined]);
	});

	test('a netlist that is not there, or was not read, is said with the commands that write one, for the first part of the file that names it', () => {
		const how = `BaseHalf has no synthesizer; write the netlist with: ${BASEHALF_BOARD_LOGIC_RECIPE}`;
		assert.strictEqual(problem({ 'divider.json': { text: DIVIDER_NETLIST } }), `The netlist logic/counter.json of "U1" cannot be read: there is no such file. ${how}`);
		assert.strictEqual(problem({ 'logic/counter.json': { text: COUNTER_NETLIST } }), `The netlist divider.json of "U3" cannot be read: there is no such file. ${how}`);
		assert.strictEqual(problem({ ...FILES, 'divider.json': { why: 'EACCES: permission denied' } }), `The netlist divider.json of "U3" cannot be read: EACCES: permission denied. ${how}`);
	});

	test('a file that is no netlist, a latch, and a pin that is no port of the module are said in words that name the file, the cell, and the ports', () => {
		assert.ok(problem({ ...FILES, 'divider.json': { text: 'module divider; endmodule' } })?.startsWith('The netlist divider.json of "U3" is not a netlist: it is not JSON. '));
		assert.ok(problem({ ...FILES, 'logic/counter.json': { text: LATCH_NETLIST } })?.startsWith('The netlist logic/counter.json of "U1" has the cell "$auto$ff.cc:337:slice$87" of the kind $_DLATCH_P_ (latch.v:3.2-5.5), a latch:'));
		// A module the file has not, by the name the part gives.
		assert.strictEqual(problem(FILES, TEXT.replace('"top": "counter"', '"top": "timer"')), 'The netlist logic/counter.json of "U2" has no module named "timer"; it has "counter".');
		assert.strictEqual(problem(FILES, TEXT.replace('"clk": 3, "half": 4', '"clock": 3, "third": 4')),
			'"U3" names the pins "clock", "third", and the module "divider" of divider.json has no such port. Its ports are "clk", "rst_n", "half", "quarter"; bit i of a port "name" of several bits is the pin "name_i".');
		assert.strictEqual(problem(FILES, TEXT.replace('"rst": 4, "count_3": 5', '"rst": 4, "count": 5')),
			'"U1" names the pin "count", and the module "counter" of logic/counter.json has no such port. Its ports are "clk", "rst", "en", "count_0", "count_1", "count_2", "count_3", "full"; bit i of a port "name" of several bits is the pin "name_i".');
	});

	test('the files of a run as the text of a board names them, without the library of footprints: the microcontroller with its firmware, and the netlists once each (D184)', () => {
		assert.deepStrictEqual(baseHalfBoardRunNames(TEXT), { netlists: ['logic/counter.json', 'divider.json'] });
		const chip = (model: string) => baseHalfBoardRunNames(`{ "board": 1, // a comment
			"parts": [
				{ "name": "J1", "model": "supply" },
				{ "name": "U1", "footprint": "tqfp32", "model": ${model} },
				{ "name": "U2", "model": { "is": "attiny85", "firmware": "second.hex" } },
			] }`);
		assert.deepStrictEqual([
			chip('{ "is": "atmega328p", "clock": 16000000, "firmware": "build/main.hex" }'),
			chip('{ "is": "atmega2560", "clock": 16000000 }'),
			chip('"button"')
		], [
			{ chip: { part: 'U1', firmware: 'build/main.hex' }, netlists: [] },
			{ chip: { part: 'U1', firmware: undefined }, netlists: [] },
			{ chip: { part: 'U2', firmware: 'second.hex' }, netlists: [] }
		]);
		assert.deepStrictEqual([baseHalfBoardRunNames('not a board'), baseHalfBoardRunNames('{ "parts": 3 }')], [{ netlists: [] }, { netlists: [] }]);
	});
});
