/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { BaseHalfBoardSide } from '../../../../../platform/basehalfBoards/common/basehalfBoardFormat.js';
import { BaseHalfBoardHit, baseHalfBoardTracePlaces, pickBaseHalfBoard } from '../../common/basehalfBoardPicking.js';
import { TEST_BOARD_COPPER, testBoard } from './basehalfBoardTestData.js';

suite('BaseHalf boards: what lies under a place of a board (D162)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const board = testBoard();
	/** What a hit is, by the names of the board. */
	const named = (hit: BaseHalfBoardHit | undefined): string | undefined => {
		if (!hit) {
			return undefined;
		}
		return hit.kind === 'pad' ? `pad ${board.layout.pads[hit.pad].name}` : hit.kind === 'part' ? `part ${board.layout.parts[hit.part].name}` : `copper ${hit.net}`;
	};
	const pick = (side: BaseHalfBoardSide, x: number, y: number, slack = 0.05, of = board) => named(pickBaseHalfBoard(of, side, [x, y], slack));

	test('a pad gives its pin, a trace and a via their net, the place of a part the part, and nothing nothing', () => {
		assert.deepStrictEqual({
			pad: pick('top', -5.825, 0.3),
			padNamedByTheFile: pick('top', -1.27, 3),
			padInNoNet: pick('top', 1.27, 3.6),
			trace: pick('top', 0, 0),
			via: pick('top', -5.825, -2.2),
			// Between the two pads of R1, where its place is and no copper.
			part: pick('top', -5, 0.3),
			board: pick('top', 7, -3),
			besideTheBoard: pick('top', 30, 0)
		}, {
			pad: 'pad R1.1',
			padNamedByTheFile: 'pad J1.SIG',
			padInNoNet: 'pad J1.2',
			trace: 'copper A',
			via: 'copper B',
			part: 'part R1',
			board: undefined,
			besideTheBoard: undefined
		});
	});

	test('where the traces of a side lie, the middle of the longest piece first, and what a click there meets', () => {
		const places = (side: BaseHalfBoardSide) => baseHalfBoardTracePlaces(TEST_BOARD_COPPER, side).map(at => at.map(value => Math.round(value * 1e4) / 1e4));
		// The top: the trace of A from -4.175 to 4.175 on y = 0, and the piece of B from the pad R1.1 down to its via. The bottom: the
		// three pieces of B, of 6.65, 2.4, and 1.4 mm. A click at each meets the trace's net.
		assert.deepStrictEqual([places('top'), places('bottom')], [[[0, 0], [-5.825, -1]], [[-2.5, -4.4], [-5.825, -3.2], [0.825, -3.7]]]);
		assert.deepStrictEqual([places('top').map(([x, y]) => pick('top', x, y)), places('bottom').map(([x, y]) => pick('bottom', x, y))], [['copper A', 'copper B'], ['copper B', 'copper B', 'copper B']]);
	});

	test('a click a few pixels beside a thin trace still meets it, and one farther away does not', () => {
		// The trace of A is 0.2 wide along y = 0: its edge is at 0.1.
		assert.deepStrictEqual([pick('top', 0, 0.14, 0.05), pick('top', 0, 0.16, 0.05), pick('top', 0, 0.16, 0.1)], ['copper A', undefined, 'copper A']);
		// Where a pad and a trace both lie under the place, the pad is met: it is drawn over the trace.
		assert.strictEqual(pick('top', -4.3, 0), 'pad R1.2');
		// Beside both, the nearer one is met: the pad R1.2 ends at x = -3.775, and the trace's edge is at y = 0.1.
		assert.deepStrictEqual([pick('top', -3.76, 0.12, 0.05), pick('top', -3.74, 0.11, 0.05)], ['pad R1.2', 'copper A']);
	});

	test('what is on the side that is looked at comes before what is on the other side', () => {
		assert.deepStrictEqual({
			// The copper of the bottom shows from the top where nothing of the top lies over it.
			bottomTraceFromTop: pick('top', -2, -4.4),
			bottomPadFromTop: pick('top', 0.825, -3),
			bottomPartFromTop: pick('top', 0, -3),
			// From the bottom the same places are the bottom's own.
			bottomPadFromBottom: pick('bottom', 0.825, -3),
			bottomPartFromBottom: pick('bottom', 0, -3),
			topTraceFromBottom: pick('bottom', 0, 0),
			topPadFromBottom: pick('bottom', -5.825, 0.3),
			topPartFromBottom: pick('bottom', -5, 0.3),
			// A pad that goes through the board is met from both sides, and so is a via.
			throughPadFromBottom: pick('bottom', -1.27, 3),
			viaFromBottom: pick('bottom', -5.825, -2.2)
		}, {
			bottomTraceFromTop: 'copper B',
			bottomPadFromTop: 'pad C1.1',
			bottomPartFromTop: 'part C1',
			bottomPadFromBottom: 'pad C1.1',
			bottomPartFromBottom: 'part C1',
			topTraceFromBottom: 'copper A',
			topPadFromBottom: 'pad R1.1',
			topPartFromBottom: 'part R1',
			throughPadFromBottom: 'pad J1.SIG',
			viaFromBottom: 'copper B'
		});
		// A trace of the bottom under the place of a part of the top: from the top the part is met, from the bottom the trace.
		const under = testBoard({ nets: [...TEST_BOARD_COPPER.nets, { net: 'C', traces: [{ side: 'bottom', width: 0.2, points: [[-5, -1], [-5, 1]] }], vias: [] }] });
		assert.deepStrictEqual([pick('top', -5, 0.3, 0.05, under), pick('bottom', -5, 0.3, 0.05, under)], ['part R1', 'copper C']);
	});
});
