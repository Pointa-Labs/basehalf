/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { layOutBaseHalfBoard } from '../../common/basehalfBoardLayout.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';

/**
 * The pours of a board file (docs/specs/boards.md, "Pours", "The file"):
 * what each says, what it is where it says nothing, and the errors of the
 * file, each at its place and line.
 */
suite('BaseHalf boards: the pours of a board file (D167)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	function board(pours: string, rules = ''): string {
		return `{
	"board": 1,
	"outline": { "rect": [20, 10] },${rules}
	"parts": [
		{ "name": "R1", "footprint": "0603", "at": [-5, 0] },
		{ "name": "R2", "footprint": "0603", "at": [5, 0] }
	],
	"nets": [
		{ "name": "GND", "pins": ["R1.1", "R2.1"] },
		{ "name": "SIG", "pins": ["R1.2", "R2.2"] }
	],
	"pours": ${pours}
}`;
	}

	function errors(pours: string, rules = '') {
		return readBaseHalfBoard(board(pours, rules), testFootprints).errors?.map(error => `${error.path}@${error.line}: ${error.message}`);
	}

	test('a pour says its net and its side; what it keeps and leaves is what KiCad gives a new zone where it says nothing, and never less than the board\'s clearance', () => {
		const read = (pours: string, rules = '') => {
			const reading = readBaseHalfBoard(board(pours, rules), testFootprints);
			assert.deepStrictEqual(reading.errors, undefined);
			return reading.board!.pours!.map(pour => ({ net: pour.net, sides: pour.sides, clearance: pour.clearance, thermal: pour.thermal, width: pour.width, outline: pour.outline?.kind, line: pour.line, path: pour.path }));
		};
		assert.deepStrictEqual(read('[{ "net": "GND", "side": "both" }, { "net": "SIG", "side": "top", "outline": { "rect": [4, 4] } }]'), [
			{ net: 'GND', sides: ['top', 'bottom'], clearance: 0.5, thermal: { gap: 0.5, width: 0.5 }, width: 0.25, outline: undefined, line: 12, path: 'pours[0]' },
			{ net: 'SIG', sides: ['top'], clearance: 0.5, thermal: { gap: 0.5, width: 0.5 }, width: 0.25, outline: 'rect', line: 12, path: 'pours[1]' }
		]);
		assert.deepStrictEqual(read('[{ "net": "GND", "side": "bottom", "clearance": 0.3, "thermal": false, "width": "0.1 * 2" }]'), [
			{ net: 'GND', sides: ['bottom'], clearance: 0.3, thermal: undefined, width: 0.2, outline: undefined, line: 12, path: 'pours[0]' }
		]);
		assert.deepStrictEqual(read('[{ "net": "GND", "side": "top", "thermal": { "gap": 0.3 } }]'), [
			{ net: 'GND', sides: ['top'], clearance: 0.5, thermal: { gap: 0.3, width: 0.5 }, width: 0.25, outline: undefined, line: 12, path: 'pours[0]' }
		]);
		// A board whose own clearance is larger keeps that.
		assert.deepStrictEqual(read('[{ "net": "GND", "side": "top" }]', '\n\t"rules": { "clearance": 0.6 },').map(pour => pour.clearance), [0.6]);
	});

	test('the layout holds the pours with their outlines as polygons, and a board without pours has none', () => {
		const laid = layOutBaseHalfBoard(readBaseHalfBoard(board('[{ "net": "GND", "side": "top", "outline": { "rect": [4, 2], "center": [5, 0] } }]'), testFootprints).board!);
		assert.deepStrictEqual(laid.pours, [{ net: 'GND', sides: ['top'], clearance: 0.5, thermal: { gap: 0.5, width: 0.5 }, width: 0.25, outline: [[3, -1], [7, -1], [7, 1], [3, 1]], carries: false }]);
		const without = readBaseHalfBoard(board('[]').replace(',\n\t"pours": []', ''), testFootprints).board!;
		assert.deepStrictEqual([without.pours, Object.hasOwn(layOutBaseHalfBoard(without), 'pours')], [undefined, false]);
		// An empty list is no pour either.
		assert.deepStrictEqual(Object.hasOwn(layOutBaseHalfBoard(readBaseHalfBoard(board('[]'), testFootprints).board!), 'pours'), false);
	});

	test('what is wrong with a pour is an error of the file at its place and line, and nothing is built', () => {
		assert.deepStrictEqual({
			noNet: errors('[{ "net": "VCC", "side": "top" }]'),
			notText: errors('[{ "net": 5, "side": "top" }]'),
			side: errors('[{ "net": "GND", "side": "left" }]'),
			missing: errors('[{ "side": "top" }, { "net": "GND" }]'),
			field: errors('[{ "net": "GND", "side": "top", "layer": "F.Cu" }]'),
			clearance: errors('[{ "net": "GND", "side": "top", "clearance": 0.1 }]'),
			width: errors('[{ "net": "GND", "side": "top", "width": 0 }]'),
			thinSpokes: errors('[{ "net": "GND", "side": "top", "thermal": { "gap": 0.5, "width": 0.2 } }]'),
			wideLeast: errors('[{ "net": "GND", "side": "top", "width": 0.6 }]'),
			thermal: errors('[{ "net": "GND", "side": "top", "thermal": true }]'),
			gap: errors('[{ "net": "GND", "side": "top", "thermal": { "gap": -1 } }]'),
			outside: errors('[{ "net": "GND", "side": "top", "outline": { "rect": [4, 4], "center": [30, 0] } }]'),
			touching: errors('[{ "net": "GND", "side": "top", "outline": { "rect": [4, 4], "center": [12, 0] } }]'),
			notList: errors('{ "net": "GND" }'),
			tooMany: errors(`[${Array.from({ length: 17 }, () => '{ "net": "GND", "side": "top" }').join(', ')}]`)?.[0]
		}, {
			noNet: ['pours[0].net@12: "VCC" is no net of the board; its nets are "GND", "SIG".'],
			notText: ['pours[0].net@12: "net" is the name of a net of the board, in quotes: "GND".'],
			side: ['pours[0].side@12: "side" is "top", "bottom", or "both".'],
			missing: ['pours[0].net@12: "net" is missing.', 'pours[1].side@12: "side" is missing.'],
			field: ['pours[0].layer@12: "layer" is not a field here. The fields are "net", "side", "clearance", "thermal", "width", "outline", "carries".'],
			clearance: ['pours[0].clearance@12: A pour keeps at least the board\'s clearance, 0.15, from copper of other nets; this one asks 0.1.'],
			width: ['pours[0].width@12: "width" is larger than 0; it is 0.'],
			thinSpokes: ['pours[0].thermal@12: The spokes of a thermal are at least as wide as the pour\'s least width, 0.25; these are 0.2.'],
			wideLeast: ['pours[0].thermal@12: The spokes of a thermal are at least as wide as the pour\'s least width, 0.6; these are 0.5.'],
			thermal: ['pours[0].thermal@12: "thermal" is how a pad of the net is joined to the pour: { "gap": 0.5, "width": 0.5 }, the gap around the pad and the width of the spokes that cross it, or false for pads joined solid.'],
			gap: ['pours[0].thermal.gap@12: "gap" is larger than 0; it is -1.'],
			outside: ['pours[0].outline@12: The outline of the pour lies wholly outside the board: it pours no copper.'],
			touching: ['pours[0].outline@12: The outline of the pour lies wholly outside the board: it pours no copper.'],
			notList: ['pours@12: "pours" is a list of copper areas, each with its "net" and its "side": [{ "net": "GND", "side": "both" }].'],
			tooMany: 'pours@12: A board has at most 16 pours; this one has 17.'
		});
	});

	test('a pour of a net that has an error of its own is not told that its net is missing', () => {
		const text = board('[{ "net": "SIG", "side": "top" }]').replace('"pins": ["R1.2", "R2.2"]', '"pins": ["R1.2", "R9.2"]');
		assert.deepStrictEqual(readBaseHalfBoard(text, testFootprints).errors?.map(error => error.path), ['nets[1].pins[1]']);
	});
});
