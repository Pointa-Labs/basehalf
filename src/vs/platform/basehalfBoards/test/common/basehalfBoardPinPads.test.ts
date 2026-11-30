/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { checkBaseHalfBoard } from '../../common/basehalfBoardCheck.js';
import { baseHalfBoardCircuitOf } from '../../common/basehalfBoardCircuitOf.js';
import { IBaseHalfBoard, IBaseHalfBoardFileError } from '../../common/basehalfBoardFormat.js';
import { layOutBaseHalfBoard } from '../../common/basehalfBoardLayout.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { baseHalfBoardReport } from '../../common/basehalfBoardReport.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';

/**
 * A pin on several pads (docs/specs/boards.md, "The board file", D175;
 * acceptance criterion 32): a name of `pins` given a list of pads is one
 * pin, which a net joins with all of its pads, which the report says once,
 * and which a run knows as one; and the errors of `pins`, which say what to
 * write.
 */
suite('BaseHalf boards: a pin on several pads (D175)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	/** A regulator whose output is pin 2 and its tab, pad 4, as an AMS1117 in its SOT-223 has it, a capacitor, and a header. */
	function text(pins: string, nets: string, more = ''): string {
		return [
			'{',
			'"board": 1,',
			'"outline": { "rect": [30, 20] },',
			'"parts": [',
			`{ "name": "U1", "footprint": "sot223", "at": [-6, 0], "pins": ${pins}, "model": { "is": "regulator", "volts": 3.3 } },`,
			'{ "name": "C1", "footprint": "0603", "at": [4, 0] },',
			'{ "name": "J1", "footprint": "pinrow2", "at": [8, 6], "pins": { "VBUS": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VBUS": 5, "GND": 0 } } }',
			'],',
			'"nets": [',
			nets,
			`]${more}`,
			'}'
		].join('\n');
	}
	const pins = '{ "GND": 1, "VOUT": [2, 4], "VIN": 3 }';
	const nets = '{ "name": "VBUS", "pins": ["J1.VBUS", "U1.VIN"] },\n{ "name": "GND", "pins": ["J1.GND", "U1.GND", "C1.2"] },\n{ "name": "3V3", "pins": ["U1.VOUT", "C1.1"] }';

	function board(source: string): IBaseHalfBoard {
		const reading = readBaseHalfBoard(source, testFootprints);
		assert.deepStrictEqual(reading.errors, undefined);
		return reading.board!;
	}

	function errors(source: string): readonly [string, string][] {
		const reading = readBaseHalfBoard(source, testFootprints);
		assert.strictEqual(reading.board, undefined);
		return (reading.errors as readonly IBaseHalfBoardFileError[]).map(error => [error.path, error.message]);
	}

	test('a name of a list of pads is one pin, known by the first of its pads, and a net that names it joins all of them', () => {
		const read = board(text(pins, nets));
		const regulator = read.parts[0];
		assert.deepStrictEqual([...regulator.pins], [['GND', '1'], ['VOUT', '2'], ['VIN', '3']]);
		assert.deepStrictEqual([...regulator.pinPads], [['GND', ['1']], ['VOUT', ['2', '4']], ['VIN', ['3']]]);
		assert.deepStrictEqual(read.nets[2].pins.map(pin => [pin.text, pin.pin, pin.pads]), [['U1.VOUT', '2', ['2', '4']], ['C1.1', '1', ['1']]]);
		// Both pads of the pin are in its net, each named by the pin.
		const layout = layOutBaseHalfBoard(read);
		assert.deepStrictEqual(layout.pads.filter(pad => pad.part === 'U1').map(pad => [pad.pin, pad.name, pad.net]), [['1', 'U1.GND', 'GND'], ['2', 'U1.VOUT', '3V3'], ['3', 'U1.VIN', 'VBUS'], ['4', 'U1.VOUT', '3V3']]);
		assert.deepStrictEqual(layout.nets.find(net => net.name === '3V3')!.pads.map(index => layout.pads[index].name), ['U1.VOUT', 'U1.VOUT', 'C1.1']);
		// The check holds the two pads as pads of the net, which copper has not joined yet.
		const check = checkBaseHalfBoard(layout, { nets: [] });
		// Each pad of a pin on several pads is named with its number, where the pieces part them (D195).
		assert.deepStrictEqual(check.nets.find(net => net.name === '3V3')?.pieces, [['U1.VOUT (pad 2)'], ['U1.VOUT (pad 4)'], ['C1.1']]);
	});

	test('a number of the list names the pin, so the pin is in one net; a pad left out of the list is a pin of its own', () => {
		// U1.4 is the pin VOUT, already in 3V3.
		assert.deepStrictEqual(errors(text(pins, `${nets},\n{ "name": "TAB", "pins": ["U1.4", "J1.1"] }`)), [
			['nets[3].pins[0]', '"U1.4" is in the net "3V3" too; a pin is in at most one net.'],
			['nets[3].pins[1]', '"J1.1" is in the net "VBUS" too; a pin is in at most one net.']
		]);
		// Named by a number of its list, it joins all of its pads too.
		const byNumber = layOutBaseHalfBoard(board(text(pins, nets.replace('"U1.VOUT", "C1.1"', '"U1.4", "C1.1"'))));
		assert.deepStrictEqual(byNumber.pads.filter(pad => pad.part === 'U1' && pad.net === '3V3').map(pad => pad.pin), ['2', '4']);
		// The tab left out of the list is a pad of its own number, which the report lists as a pin no net names.
		const left = board(text('{ "GND": 1, "VOUT": 2, "VIN": 3 }', nets));
		const layout = layOutBaseHalfBoard(left);
		const report = baseHalfBoardReport({ layout, copper: { nets: [] }, routing: { copper: { nets: [] }, finished: true, reason: undefined }, check: checkBaseHalfBoard(layout, { nets: [] }), routingTime: 0 });
		assert.deepStrictEqual(report.unconnected, ['U1.4']);
		// A pin of a list that no net names is said once, by its name.
		const none = board(text(pins, '{ "name": "VBUS", "pins": ["J1.VBUS", "U1.VIN"] },\n{ "name": "GND", "pins": ["J1.GND", "U1.GND", "C1.2"] }'));
		const noneLayout = layOutBaseHalfBoard(none);
		assert.deepStrictEqual(baseHalfBoardReport({ layout: noneLayout, copper: { nets: [] }, routing: { copper: { nets: [] }, finished: true, reason: undefined }, check: checkBaseHalfBoard(noneLayout, { nets: [] }), routingTime: 0 }).unconnected, ['U1.VOUT', 'C1.1']);
		// A pin of a list in "open" is open with all of its pads.
		const open = layOutBaseHalfBoard(board(text(pins, '{ "name": "VBUS", "pins": ["J1.VBUS", "U1.VIN"] },\n{ "name": "GND", "pins": ["J1.GND", "U1.GND", "C1.2"] }', ',\n"open": ["U1.VOUT", "C1.1"]')));
		assert.deepStrictEqual(open.pads.filter(pad => pad.open).map(pad => [pad.part, pad.pin]), [['U1', '2'], ['U1', '4'], ['C1', '1']]);
	});

	test('a run knows a pin of a list of pads as one pin of its model', () => {
		const circuit = baseHalfBoardCircuitOf(board(text(pins, nets)));
		assert.deepStrictEqual([...circuit.parts.find(part => part.name === 'U1')!.nodes], [['VIN', 'VBUS'], ['GND', 'GND'], ['VOUT', '3V3']]);
		// Named in its net by a number of its list, it is the same pin.
		const byNumber = baseHalfBoardCircuitOf(board(text(pins, nets.replace('"U1.VOUT", "C1.1"', '"U1.4", "C1.1"'))));
		assert.strictEqual(byNumber.parts.find(part => part.name === 'U1')!.nodes.get('VOUT'), '3V3');
	});

	test('the errors of "pins" say what to write', () => {
		/** A part of no model, so that a pin its model would need is not also told. */
		const plain = (given: string) => `{\n"board": 1,\n"outline": { "rect": [30, 20] },\n"parts": [\n{ "name": "U1", "footprint": "sot223", "at": [-6, 0], "pins": ${given} }\n],\n"nets": []\n}`;
		const at = 'parts[0].pins';
		assert.deepStrictEqual(errors(plain('[1, 2]')), [[at, '"pins" gives names to the pins of the part: an object in braces with each name and the number of its pad, or a list of the numbers of its pads for a pin on several pads, as { "VIN": 1, "GND": [2, 5] }.']]);
		assert.deepStrictEqual(errors(plain('{ "VOUT": true }')), [[`${at}.VOUT`, '"VOUT" is given true: give it the number of its pad, as "VOUT": 3, or a list of the numbers of its pads, as "VOUT": [3, 5, 21].']]);
		assert.deepStrictEqual(errors(plain('{ "VOUT": 2.5 }')), [[`${at}.VOUT`, '"VOUT" is given 2.5, which is no whole number: give it the number of its pad, as "VOUT": 3, or a list of the numbers of its pads, as "VOUT": [3, 5, 21].']]);
		assert.deepStrictEqual(errors(plain('{ "VOUT": [] }')), [[`${at}.VOUT`, '"VOUT" is given an empty list: give it the numbers of its pads, as "VOUT": [3, 5, 21].']]);
		assert.deepStrictEqual(errors(plain('{ "VOUT": [2, 2] }')), [[`${at}.VOUT`, 'The pad 2 is in the list of "VOUT" twice: give each pad once.']]);
		assert.deepStrictEqual(errors(plain('{ "VOUT": [2, null] }')), [[`${at}.VOUT`, 'A list of "VOUT" holds null: give each pad by its number, a whole number or letters and digits in quotes, as "VOUT": [3, 5, 21].']]);
		assert.deepStrictEqual(errors(plain('{ "VOUT": [2, 7] }')), [[`${at}.VOUT`, 'The footprint has no pad numbered 7; its pads are 1, 2, 3, 4. Give "VOUT" the numbers of its pads among them.']]);
		// A pin given twice is told to be given once with its pads in a list.
		assert.deepStrictEqual(errors(plain('{ "VOUT": 2, "VOUT": 4 }')), [[`${at}.VOUT`, 'The pin "VOUT" is given twice: give it once, with all of its pads in a list, as "VOUT": [3, 5, 21].']]);
		// Two names that share part of their pads: a pad is one pin.
		assert.deepStrictEqual(errors(plain('{ "VOUT": [2, 4], "TAB": 4 }')), [[`${at}.TAB`, 'The pad 4 is given to "VOUT" and to "TAB", whose pads differ: a pad is one pin, so give the two names the same pads, or the pad to one of them.']]);
		// Two names of the same pads are one pin, as two names of one pad were.
		const twice = board(plain('{ "VOUT": [2, 4], "TAB": [4, 2] }'));
		assert.deepStrictEqual([twice.parts[0].pins.get('TAB'), twice.parts[0].pinPads.get('TAB')], ['2', ['2', '4']]);
		// A name that is the number of a pad names that pad's pin.
		assert.deepStrictEqual(errors(plain('{ "4": 2 }')), [[`${at}.4`, '"4" is the number of a pad of this footprint, so it names that pad\'s pin: give it that pad, or give this pin a name that is no number of a pad.']]);
		assert.deepStrictEqual(errors(plain('{ "a b": 2 }')), [[`${at}.a b`, '"a b" is no name of a pin, which is letters, digits, "-", and "_": write it as "VIN", "PB0", or "3V3".']]);
	});
});
