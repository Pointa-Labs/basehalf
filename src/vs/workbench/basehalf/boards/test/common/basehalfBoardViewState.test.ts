/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { URI } from '../../../../../base/common/uri.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { baseHalfAgentSelectionFor, baseHalfAgentSelectionLabel, baseHalfAgentSelectionOfDetail, baseHalfBoardPartLabel, serializeBaseHalfAgentSelection } from '../../../agentArea/common/basehalfAgentSelection.js';
import { pickBaseHalfBoard } from '../../common/basehalfBoardPicking.js';
import {
	baseHalfBoardFileErrorLine,
	baseHalfBoardProblems,
	baseHalfBoardSelectedText,
	baseHalfBoardSelectionAt,
	baseHalfBoardSelectionForAgents,
	IBaseHalfBoardSelection,
	keepBaseHalfBoardSelection
} from '../../common/basehalfBoardViewState.js';
import { TEST_BOARD_COPPER, TEST_BOARD_TEXT, testBoard } from './basehalfBoardTestData.js';

suite('BaseHalf boards: what the board view holds of a built board (D162)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const board = testBoard();
	const click = (x: number, y: number): IBaseHalfBoardSelection | undefined => {
		const hit = pickBaseHalfBoard(board, 'top', [x, y], 0.05);
		return hit ? baseHalfBoardSelectionAt(board, hit, [x, y]) : undefined;
	};
	const input = {
		workspaceFolder: URI.file('/work/device'), workspaceFolderName: 'device', folderPath: '.', cards: [],
		detail: { path: 'main.board.json', isFolder: false }
	};
	const recorded = (selection: IBaseHalfBoardSelection | undefined) => baseHalfAgentSelectionFor({ ...input, board: baseHalfBoardSelectionForAgents('main.board.json', selection) });

	test('a click on a part selects the part, and agents see the board, the part, and the point', () => {
		const selection = click(-5, 0.30004);
		assert.deepStrictEqual(selection, { part: 'R1', point: [-5, 0.30004] });
		const record = recorded(selection);
		// The point is rounded to a thousandth of a millimetre.
		assert.deepStrictEqual(record, { selected: 'board', path: 'main.board.json', part: 'R1', point: [-5, 0.3] });
		assert.strictEqual(serializeBaseHalfAgentSelection(record), [
			'# What the user selected last in BaseHalf. BaseHalf rewrites this file; see the basehalf skill.',
			'selected: "board"',
			'path: "main.board.json"',
			'part: "R1"',
			'point: [-5, 0.3]',
			''
		].join('\n'));
		assert.deepStrictEqual(baseHalfBoardSelectedText(selection, board), { name: 'R1', more: ['10k', '0603'] });
		// A part without a value says its footprint alone.
		assert.deepStrictEqual(baseHalfBoardSelectedText({ part: 'R2', point: [5, 0.3] }, board), { name: 'R2', more: ['0603'] });
	});

	test('a click on a pad selects its pin and its net, on a trace or a via the net, and on a pad that no net names the pin alone', () => {
		const pad = click(-5.825, 0.3);
		const named = click(-1.27, 3);
		const trace = click(0, 0);
		const via = click(-5.825, -2.2);
		const loose = click(1.27, 3.6);
		assert.deepStrictEqual({ pad, named, trace, via, loose }, {
			pad: { net: 'B', pin: 'R1.1', point: [-5.825, 0.3] },
			// The pin is named as the file names it.
			named: { net: 'C', pin: 'J1.SIG', point: [-1.27, 3] },
			trace: { net: 'A', point: [0, 0] },
			via: { net: 'B', point: [-5.825, -2.2] },
			loose: { pin: 'J1.2', point: [1.27, 3.6] }
		});
		assert.deepStrictEqual([pad, trace, loose].map(recorded), [
			{ selected: 'board', path: 'main.board.json', net: 'B', pin: 'R1.1', point: [-5.825, 0.3] },
			{ selected: 'board', path: 'main.board.json', net: 'A', point: [0, 0] },
			{ selected: 'board', path: 'main.board.json', pin: 'J1.2', point: [1.27, 3.6] }
		]);
		assert.strictEqual(serializeBaseHalfAgentSelection(recorded(pad)), [
			'# What the user selected last in BaseHalf. BaseHalf rewrites this file; see the basehalf skill.',
			'selected: "board"',
			'path: "main.board.json"',
			'net: "B"',
			'pin: "R1.1"',
			'point: [-5.825, 0.3]',
			''
		].join('\n'));
		assert.deepStrictEqual([pad, trace, loose].map(selection => baseHalfBoardSelectedText(selection, board)), [
			{ name: 'B', more: ['R1.1'] },
			{ name: 'A', more: [] },
			{ name: 'J1.2', more: ['in no net'] }
		]);
	});

	test('with nothing selected agents see the board, and the status bar names what is selected as the view does', () => {
		assert.deepStrictEqual(recorded(undefined), { selected: 'board', path: 'main.board.json' });
		assert.strictEqual(serializeBaseHalfAgentSelection(recorded(undefined)), '# What the user selected last in BaseHalf. BaseHalf rewrites this file; see the basehalf skill.\nselected: "board"\npath: "main.board.json"\n');
		assert.deepStrictEqual([
			baseHalfAgentSelectionLabel(recorded(undefined)),
			baseHalfAgentSelectionLabel(recorded(click(-5, 0.3))),
			baseHalfAgentSelectionLabel(recorded(click(-5.825, 0.3))),
			baseHalfAgentSelectionLabel(recorded(click(0, 0))),
			baseHalfAgentSelectionLabel(recorded(click(1.27, 3.6)))
		], [
			{ icon: 'board', text: 'main.board.json' },
			{ icon: 'board', text: 'R1' },
			{ icon: 'board', text: 'B: R1.1' },
			{ icon: 'board', text: 'A' },
			{ icon: 'board', text: 'J1.2' }
		]);
		assert.strictEqual(baseHalfBoardPartLabel({}), undefined);
		// What a view told of another file than the one Card Detail shows counts for nothing.
		const told = baseHalfBoardSelectionForAgents('main.board.json', click(0, 0));
		assert.deepStrictEqual([baseHalfAgentSelectionOfDetail(told, 'main.board.json'), baseHalfAgentSelectionOfDetail(told, 'other.board.json')], [{ board: told }, {}]);
		// Selected text wins over the board, and the board over the card that Card Detail shows.
		assert.strictEqual(baseHalfAgentSelectionFor({ ...input, board: told, text: { path: 'note.md', firstLine: 1, lastLine: 1, text: 'words' } }).selected, 'text');
	});

	test('a selection made in the schematic is recorded as one made in the board view, with `view: "schematic"` and no point, and is kept through a build without one (D194)', () => {
		const told = (selection: IBaseHalfBoardSelection | undefined) => baseHalfAgentSelectionFor({ ...input, board: baseHalfBoardSelectionForAgents('main.board.json', selection, 'schematic') });
		// A selection made in the board view, with its point, shown in the schematic: the point is a place of the board, not of the schematic.
		assert.deepStrictEqual([told({ part: 'R1' }), told({ net: 'B', pin: 'R1.1', point: [-5.825, 0.3] }), told({ pin: 'J1.2' }), told(undefined)], [
			{ selected: 'board', path: 'main.board.json', view: 'schematic', part: 'R1' },
			{ selected: 'board', path: 'main.board.json', view: 'schematic', net: 'B', pin: 'R1.1' },
			{ selected: 'board', path: 'main.board.json', view: 'schematic', pin: 'J1.2' },
			{ selected: 'board', path: 'main.board.json', view: 'schematic' }
		]);
		assert.strictEqual(serializeBaseHalfAgentSelection(told({ net: 'B', pin: 'R1.1' })), [
			'# What the user selected last in BaseHalf. BaseHalf rewrites this file; see the basehalf skill.',
			'selected: "board"',
			'path: "main.board.json"',
			'view: "schematic"',
			'net: "B"',
			'pin: "R1.1"',
			''
		].join('\n'));
		assert.deepStrictEqual([baseHalfAgentSelectionLabel(told({ part: 'R1' })), baseHalfAgentSelectionLabel(told({ net: 'B', pin: 'R1.1' }))], [{ icon: 'board', text: 'R1' }, { icon: 'board', text: 'B: R1.1' }]);
		// The same board keeps it as it is; a pad put into another net is kept with that net, and still without a point.
		const pad: IBaseHalfBoardSelection = { net: 'B', pin: 'R1.1' };
		const moved = testBoard(TEST_BOARD_COPPER, TEST_BOARD_TEXT.replace('["R1.2", "R2.1"]', '["R1.1", "R1.2", "R2.1"]').replace('["R1.1", "C1.1"]', '["C1.1", "C1.2"]'));
		assert.deepStrictEqual([keepBaseHalfBoardSelection(pad, board) === pad, keepBaseHalfBoardSelection(pad, moved)], [true, { net: 'A', pin: 'R1.1' }]);
	});

	test('a selected part or net stays selected through a build while the board has one of its name', () => {
		const part: IBaseHalfBoardSelection = { part: 'R1', point: [-5, 0.3] };
		const net: IBaseHalfBoardSelection = { net: 'A', point: [0, 0] };
		const pad: IBaseHalfBoardSelection = { net: 'B', pin: 'R1.1', point: [-5.825, 0.3] };
		// The same board keeps each selection as it is.
		assert.deepStrictEqual([part, net, pad].map(selection => keepBaseHalfBoardSelection(selection, board) === selection), [true, true, true]);
		assert.strictEqual(keepBaseHalfBoardSelection(undefined, board), undefined);
		// R1 is renamed, and the net B joins its pad no more: the part and the pad are gone, the net B stays.
		const renamed = testBoard(TEST_BOARD_COPPER, TEST_BOARD_TEXT.replace('"name": "R1"', '"name": "R9"').replaceAll('"R1.', '"R9.'));
		assert.deepStrictEqual([part, net, pad].map(selection => keepBaseHalfBoardSelection(selection, renamed)), [undefined, net, { net: 'B', point: [-5.825, 0.3] }]);
		// The pad R1.1 is put into the net A: the pad stays selected, with the net it is in now.
		const moved = testBoard(TEST_BOARD_COPPER, TEST_BOARD_TEXT.replace('["R1.2", "R2.1"]', '["R1.1", "R1.2", "R2.1"]').replace('["R1.1", "C1.1"]', '["C1.1", "C1.2"]'));
		assert.deepStrictEqual(keepBaseHalfBoardSelection(pad, moved), { net: 'A', pin: 'R1.1', point: [-5.825, 0.3] });
		// The net A is gone from the file: nothing is selected.
		const without = testBoard(TEST_BOARD_COPPER, TEST_BOARD_TEXT.replace('{ "name": "A", "pins": ["R1.2", "R2.1"] },', ''));
		assert.deepStrictEqual([keepBaseHalfBoardSelection(net, without), keepBaseHalfBoardSelection({ pin: 'J1.2', point: [1.27, 3] }, without)], [undefined, { pin: 'J1.2', point: [1.27, 3] }]);
	});

	test('the strip has a line for each finding, in the words of the report, with its place; a net that is not connected is its finding', () => {
		const problems = baseHalfBoardProblems(board, undefined);
		// The line names the nets and parts of its finding, by which the schematic finds it (D194).
		assert.deepStrictEqual(problems, [
			{ id: 'connected|C|J1|', text: 'The net "C" is in 2 pieces that no copper joins: R2.2 | J1.SIG.', at: [-1.27, 3], nets: ['C'], parts: ['J1'] }
		]);
		// Why the copper was not drawn to the end is the first line, and has no place.
		assert.deepStrictEqual(baseHalfBoardProblems(board, 'The router found no path for the net "C"; the other nets were drawn without it.').map(problem => [problem.id, problem.at]), [['routing', undefined], ['connected|C|J1|', [-1.27, 3]]]);
		assert.deepStrictEqual(baseHalfBoardProblems(undefined, undefined), []);
		// A finding on one side says its side, and two findings about the same nets and parts are told apart.
		const crossing = testBoard({
			nets: [
				...TEST_BOARD_COPPER.nets,
				{ net: 'C', traces: [{ side: 'top', width: 0.2, points: [[5.825, 0], [5.825, 2], [-1.27, 2], [-1.27, 3]] }, { side: 'top', width: 0.2, points: [[2, -1], [2, 1]] }, { side: 'top', width: 0.2, points: [[3, -1], [3, 1]] }], vias: [] }
			]
		});
		const lines = baseHalfBoardProblems(crossing, undefined);
		assert.deepStrictEqual(lines.map(line => [line.id, line.side, line.at]), [
			['clear|A,C||top', 'top', [2, 0]],
			['clear|A,C||top|1', 'top', [3, 0]]
		]);
		// A net that is not connected and has no finding that says so gets a line of its own.
		const silent = { ...board, check: { ...board.check, findings: [] } };
		assert.deepStrictEqual(baseHalfBoardProblems(silent, undefined), [{ id: 'connected|C||', text: 'The net "C" is not connected.' }]);
	});

	test('an error of the file is one line: its place, its line, and what is wrong', () => {
		assert.deepStrictEqual([
			baseHalfBoardFileErrorLine({ path: 'parts[4].footprint', line: 18, message: 'The library of footprints reads no footprint named "sot999x".' }),
			baseHalfBoardFileErrorLine({ path: '', line: 3, message: 'The file is not JSON.' })
		], [
			{ place: 'parts[4].footprint, line 18', message: 'The library of footprints reads no footprint named "sot999x".' },
			{ place: 'line 3', message: 'The file is not JSON.' }
		]);
	});
});
