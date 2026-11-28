/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { writeBaseHalfBoardPartsList, writeBaseHalfBoardPositionsList } from '../../common/basehalfBoardLists.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';

suite('BaseHalf boards: the list of parts and the positions (D162)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const reading = readBaseHalfBoard(`{
		"board": 1,
		"outline": { "rect": [30, 20] },
		"parts": [
			{ "name": "U1", "footprint": "sot223", "at": [-4, 0], "value": "AMS1117-3.3", "part": "AMS1117-3.3" },
			{ "name": "C1", "footprint": "0603", "at": [-10, 0.5], "rotate": 450, "value": "10uF, 16 V" },
			{ "name": "R1", "footprint": "0603", "at": [6, 8], "rotate": -90, "side": "bottom", "value": "5.1k \\"1 %\\"" },
			{ "name": "TP1", "at": [8, -6], "footprint": { "pads": [ { "pin": 1, "at": [0, 0], "size": [1, 1] } ] } },
			{ "name": "TP2", "at": [8, 6], "place": false, "value": "test", "footprint": { "pads": [ { "pin": 1, "at": [0, 0], "size": [1, 1] } ] } }
		]
	}`, testFootprints);

	test('the list of parts has a line for each part that is placed, with a field in quotes where it holds a comma or a quote', () => {
		assert.strictEqual(writeBaseHalfBoardPartsList(reading.board!), [
			'Name,Value,Footprint,Part',
			'U1,AMS1117-3.3,sot223,AMS1117-3.3',
			'C1,"10uF, 16 V",0603,',
			'R1,"5.1k ""1 %""",0603,',
			'TP1,,pads in the board file,',
			''
		].join('\n'));
	});

	test('the positions have a line for each part that is placed: where it stands, how far it is turned from 0 up to 360, and its side', () => {
		assert.strictEqual(writeBaseHalfBoardPositionsList(reading.board!), [
			'Name,X,Y,Rotate,Side',
			'U1,-4,0,0,top',
			'C1,-10,0.5,90,top',
			'R1,6,8,270,bottom',
			'TP1,8,-6,0,top',
			''
		].join('\n'));
	});
});
