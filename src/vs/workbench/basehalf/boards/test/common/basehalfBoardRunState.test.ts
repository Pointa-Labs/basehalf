/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { IBaseHalfBoardRunnerFinding } from '../../../../../platform/basehalfBoards/common/basehalfBoardRun.js';
import {
	addBaseHalfBoardSerial,
	BASEHALF_BOARD_SERIAL_KEPT,
	baseHalfBoardButtonAt,
	baseHalfBoardNoPowerText,
	baseHalfBoardRunnable,
	baseHalfBoardRunProblems,
	baseHalfBoardRunTimeText,
	baseHalfBoardRunUnknownLines,
	baseHalfBoardSerialLabel,
	baseHalfBoardSerialShown
} from '../../common/basehalfBoardRunState.js';
import { TEST_BOTH_BOARD_TEXT, TEST_LOGIC_BOARD_TEXT, TEST_RUN_BOARD_TEXT, testBoard } from './basehalfBoardTestData.js';

suite('BaseHalf boards: what the board view holds of a run (D163, D164)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const board = testBoard({ nets: [] }, TEST_RUN_BOARD_TEXT);

	test('a board is run when its microcontroller names a firmware, and not otherwise', () => {
		assert.deepStrictEqual(baseHalfBoardRunnable(board), { chip: 'U1', firmware: 'build/main.hex', netlists: [] });
		// A microcontroller that names no firmware, a board without one, a board with no model at all, and no board.
		assert.strictEqual(baseHalfBoardRunnable(testBoard({ nets: [] }, TEST_RUN_BOARD_TEXT.replace(', "firmware": "build/main.hex"', ''))), undefined);
		assert.strictEqual(baseHalfBoardRunnable(testBoard({ nets: [] }, '{ "board": 1, "outline": { "rect": [10, 10] }, "parts": [ { "name": "R1", "footprint": "0603", "at": [0, 0], "model": "resistor" } ], "nets": [] }')), undefined);
		assert.strictEqual(baseHalfBoardRunnable(testBoard()), undefined);
		assert.strictEqual(baseHalfBoardRunnable(undefined), undefined);
	});

	test('a board with logic of its own is run, with a microcontroller that names its firmware or without one, and its netlists are files of the run', () => {
		const built = (text: string) => testBoard({ nets: [] }, text);
		assert.deepStrictEqual(baseHalfBoardRunnable(built(TEST_LOGIC_BOARD_TEXT)), { netlists: ['logic/counter.json'] });
		assert.deepStrictEqual(baseHalfBoardRunnable(built(TEST_BOTH_BOARD_TEXT)), { chip: 'U1', firmware: 'build/main.hex', netlists: ['logic/divider.json'] });
		// Two parts that name one file share it.
		const twice = TEST_LOGIC_BOARD_TEXT.replace('{ "name": "R1", "footprint": "0603", "at": [-8, -5], "model": "resistor" }', '{ "name": "R1", "footprint": "0603", "at": [-8, -5], "pins": { "VCC": 1, "GND": 2 }, "model": { "is": "logic", "netlist": "logic/counter.json" } }');
		assert.deepStrictEqual(baseHalfBoardRunnable(built(twice)), { netlists: ['logic/counter.json'] });
		// A microcontroller that names no firmware is not run, with logic beside it or without; and a clock alone is nothing to run.
		assert.strictEqual(baseHalfBoardRunnable(built(TEST_BOTH_BOARD_TEXT.replace(', "firmware": "build/main.hex"', ''))), undefined);
		assert.strictEqual(baseHalfBoardRunnable(built(TEST_LOGIC_BOARD_TEXT.replace('"model": { "is": "logic", "netlist": "logic/counter.json" }', '"height": 1'))), undefined);
	});

	test('a button is pressed where its place holds the pointer, on the side that is looked at, also over one of its pads', () => {
		const at = (x: number, y: number, side: 'top' | 'bottom' = 'top') => baseHalfBoardButtonAt(board, side, [x, y]);
		assert.deepStrictEqual({
			// Between its pads, on its first pad, and just within its place.
			middle: at(-6, -6), pad: at(-8.2, -6), rim: at(-3.25, -5.15),
			beside: at(-3.1, -6), above: at(-6, -5),
			// A part that is no button is none, where its place holds the pointer too.
			light: at(11, 6), chip: at(0, 0),
			// The button is on the top: it is not pressed through the board.
			fromBelow: at(-6, -6, 'bottom')
		}, { middle: 'SW1', pad: 'SW1', rim: 'SW1', beside: undefined, above: undefined, light: undefined, chip: undefined, fromBelow: undefined });
	});

	test('a finding of a run is a line with its place: the pad of its pin, the middle of its part, and for a conflict the pad of the microcontroller\'s pin', () => {
		const finding = (kind: IBaseHalfBoardRunnerFinding['kind'], where: string, pins: string[], message = `${kind} at ${where}`): IBaseHalfBoardRunnerFinding => ({ kind, where, at: 0.25, message, pins });
		const pad = (name: string) => board.layout.pads.find(candidate => candidate.name === name)!.at;
		const problems = baseHalfBoardRunProblems(board, 'U1', [
			finding('floating', 'U1.PB3', ['U1.PB3']),
			finding('no resistor', 'D2', []),
			// The supply's pin is named first, as the circuit finds it; the ring is where the firmware acts.
			finding('conflict', 'GND', ['J1.GND', 'U1.PB4'], 'J1.GND holds it low, and U1.PB4 holds it high: two drivers hold the net "GND" to different levels.'),
			// A resistor's pin is named by the number of its pad.
			finding('conflict', 'LED_A', ['R1.2', 'J1.VCC']),
			// A pin the part does not name has no pad, and a part that is not there no place.
			finding('unknown', 'U1.PB0', ['U1.PB0']),
			finding('no resistor', 'D9', [])
		]);
		assert.deepStrictEqual(problems, [
			{ id: 'run|floating|U1.PB3', text: 'floating at U1.PB3', at: pad('U1.PB3'), side: 'top' },
			{ id: 'run|no resistor|D2', text: 'no resistor at D2', at: [11, -6], side: 'bottom' },
			{ id: 'run|conflict|GND', text: 'J1.GND holds it low, and U1.PB4 holds it high: two drivers hold the net "GND" to different levels.', at: pad('U1.PB4'), side: 'top' },
			{ id: 'run|conflict|LED_A', text: 'conflict at LED_A', at: pad('R1.2'), side: 'top' },
			{ id: 'run|unknown|U1.PB0', text: 'unknown at U1.PB0' },
			{ id: 'run|no resistor|D9', text: 'no resistor at D9' }
		]);
		// A pad that goes through the board is on no one side. Without the microcontroller's name, the first pin that has a pad is the place.
		assert.deepStrictEqual(baseHalfBoardRunProblems(board, undefined, [finding('conflict', 'GND', ['J1.GND', 'U1.PB4'])]).map(problem => [problem.at, problem.side]), [[pad('J1.GND'), undefined]]);
		// On a board that runs logic alone: logic that does not settle is on the middle of its part, logic without its supply at its
		// supply pin, and a conflict at the first pin that holds the net.
		const logic = testBoard({ nets: [] }, TEST_LOGIC_BOARD_TEXT);
		const logicPad = (name: string) => logic.layout.pads.find(candidate => candidate.name === name)!.at;
		assert.deepStrictEqual(baseHalfBoardRunProblems(logic, undefined, [
			finding('unsettled', 'U1', []),
			finding('no power', 'U1.VCC', ['U1.VCC']),
			finding('conflict', 'HIGH_BIT', ['U1.count_3', 'J1.V'])
		]).map(problem => [problem.id, problem.at, problem.side]), [
			['run|unsettled|U1', [2, 0], 'top'],
			['run|no power|U1.VCC', logicPad('U1.VCC'), 'top'],
			['run|conflict|HIGH_BIT', logicPad('U1.count_3'), 'top']
		]);
		// Without a board in view the lines have no places.
		assert.deepStrictEqual(baseHalfBoardRunProblems(undefined, 'U1', [finding('floating', 'U1.PB3', ['U1.PB3'])]), [{ id: 'run|floating|U1.PB3', text: 'floating at U1.PB3' }]);
	});

	test('what is not known of a logic part is a line that says how many of its outputs, and why in the runner\'s sentence, with the middle of the part as its place', () => {
		const logic = testBoard({ nets: [] }, TEST_LOGIC_BOARD_TEXT);
		const why = 'The registers "count[0]" (counter.v:3), and 3 more hold no known value: they were never reset or written with a known value.';
		assert.deepStrictEqual(baseHalfBoardRunUnknownLines(logic, [{ part: 'U1', outputs: 2, why }, { part: 'U9', outputs: 1, why: 'Of the logic\'s inputs, "rst" (the net "RST") is not known: nothing holds its net to a level.' }]), [
			{ id: 'run|not known|U1', text: `2 outputs of "U1" are not known. ${why}`, at: [2, 0], side: 'top' },
			// One output is said as one, and a part the board does not have is a line without a place.
			{ id: 'run|not known|U9', text: '1 output of "U9" is not known. Of the logic\'s inputs, "rst" (the net "RST") is not known: nothing holds its net to a level.' }
		]);
		assert.deepStrictEqual([baseHalfBoardRunUnknownLines(logic, []), baseHalfBoardRunUnknownLines(undefined, [{ part: 'U1', outputs: 2, why }]).map(line => line.at)], [[], [undefined]]);
	});

	test('the view keeps the newest of what a serial line sent, and draws line feeds as new lines', () => {
		let lines = addBaseHalfBoardSerial([], [{ pin: 'U1.PD1', baud: 9615, text: 'hello ' }]);
		lines = addBaseHalfBoardSerial(lines, [{ pin: 'U1.PD1', baud: 9600, text: 'from avr\r\n' }, { pin: 'U1.PB1', baud: 1200, text: 'D' }]);
		assert.deepStrictEqual(lines, [{ pin: 'U1.PD1', baud: 9600, text: 'hello from avr\r\n' }, { pin: 'U1.PB1', baud: 1200, text: 'D' }]);
		assert.strictEqual(baseHalfBoardSerialLabel(lines[0]), 'U1.PD1, 9600 baud');
		// Nothing sent changes nothing.
		assert.deepStrictEqual(addBaseHalfBoardSerial(lines, []), lines);
		const long = addBaseHalfBoardSerial(lines, [{ pin: 'U1.PB1', baud: 1200, text: 'u'.repeat(BASEHALF_BOARD_SERIAL_KEPT) + 'the end' }]);
		assert.deepStrictEqual([long[1].text.length, long[1].text.endsWith('uuthe end'), long[0]], [BASEHALF_BOARD_SERIAL_KEPT, true, lines[0]]);
		// A carriage return is left out, a tab and a line feed stay, and what cannot be drawn is a middle dot.
		assert.strictEqual(baseHalfBoardSerialShown('a\r\nb\tc\x00\x07\x1b\x7f\x80\xe9!'), 'a\nb\tc·····\xe9!');
	});

	test('the time reads in seconds to a tenth, from a minute on in minutes, and says how far the board is behind', () => {
		assert.deepStrictEqual([0, 0.04, 0.1, 12.349, 12.3, 59.99, 60, 62.35, 754.21].map(time => baseHalfBoardRunTimeText(time, 0)),
			['0.0 s', '0.0 s', '0.1 s', '12.3 s', '12.3 s', '59.9 s', '1:00.0', '1:02.3', '12:34.2']);
		// Less than a tenth of a second behind is not said.
		assert.deepStrictEqual([0, 0.04, 0.099, 0.1, 0.44, 2].map(behind => baseHalfBoardRunTimeText(12.3, behind)),
			['12.3 s', '12.3 s', '12.3 s', '12.3 s, 0.1 s behind', '12.3 s, 0.4 s behind', '12.3 s, 2.0 s behind']);
		assert.strictEqual(baseHalfBoardNoPowerText(), 'No power');
	});
});
