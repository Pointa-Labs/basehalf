/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { baseHalfBoardFaceLabel, baseHalfBoardMarkText, baseHalfBoardProblemText } from '../../common/basehalfBoardCardText.js';

suite('BaseHalf boards: what the card of a board says in words (D162)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	test('the grey face says Board, and for a board without a picture what is wrong and where', () => {
		assert.strictEqual(baseHalfBoardFaceLabel(), 'Board');
		assert.deepStrictEqual([
			baseHalfBoardProblemText({ kind: 'file', message: 'The library of footprints reads no footprint named "sot999x".', path: 'parts[4].footprint', line: 18 }),
			baseHalfBoardProblemText({ kind: 'file', message: 'The file is not JSON.', line: 3 }),
			baseHalfBoardProblemText({ kind: 'file', message: 'The file is not a board.' }),
			baseHalfBoardProblemText({ kind: 'engine', message: 'The engine did not start: its bundle is missing.' }),
			baseHalfBoardProblemText({ kind: 'unreadable', message: 'The file is too large.' })
		], [
			{ words: 'The library of footprints reads no footprint named "sot999x".', place: 'parts[4].footprint, line 18' },
			{ words: 'The file is not JSON.', place: 'Line 3' },
			{ words: 'The file is not a board.' },
			{ words: 'The engine could not build this board', place: 'The engine did not start: its bundle is missing.' },
			{ words: 'The file could not be read', place: 'The file is too large.' }
		]);
	});

	test('the mark says each count that is not zero: the nets that are not connected, then the findings', () => {
		assert.deepStrictEqual([
			baseHalfBoardMarkText({ ok: true, unconnected: 0, findings: 0 }),
			baseHalfBoardMarkText({ ok: false, unconnected: 1, findings: 0 }),
			baseHalfBoardMarkText({ ok: false, unconnected: 2, findings: 0 }),
			baseHalfBoardMarkText({ ok: false, unconnected: 0, findings: 1 }),
			baseHalfBoardMarkText({ ok: false, unconnected: 0, findings: 3 }),
			baseHalfBoardMarkText({ ok: false, unconnected: 2, findings: 3 }),
			// A board whose copper was not drawn to the end, with nothing else counted.
			baseHalfBoardMarkText({ ok: false, unconnected: 0, findings: 0 })
		], [
			undefined,
			'1 net is not connected',
			'2 nets are not connected',
			'1 finding',
			'3 findings',
			'2 nets are not connected; 3 findings',
			'The copper was not drawn to the end'
		]);
	});
});
