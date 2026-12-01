/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { baseHalfBoardDrawing, BaseHalfBoardDrawItem, BASEHALF_BOARD_LIGHT_BEHIND, BASEHALF_BOARD_SELECTED_RIM } from '../../common/basehalfBoardDrawing.js';
import { TEST_RUN_BOARD_TEXT, testBoard } from './basehalfBoardTestData.js';

suite('BaseHalf boards: what the board view draws, in its order (D162)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const board = testBoard();
	/** One word for each thing drawn: what it is, what it is painted with, and where its first point is. */
	const told = (item: BaseHalfBoardDrawItem): string => {
		const first = (points: readonly (readonly [number, number])[]) => points[0].map(value => Math.round(value * 1000) / 1000).join(',');
		switch (item.kind) {
			case 'shape': return `${item.of} ${item.ink}${item.grow ? ' rim' : ''} ${first(item.shape.points)}`;
			case 'pour': return `pour ${item.net} ${item.ink}${item.grow ? ' rim' : ''} ${item.opacity} ${first(item.polygon[0])}`;
			case 'hole': return `hole ${first(item.shape.points)} r${item.shape.radius}`;
			case 'place': return `place ${item.part} ${item.ink} ${item.width}${item.dashed ? ' dashed' : ''}`;
			case 'name': return `name ${item.text}${item.faint ? ' faint' : ''}`;
			case 'pressed': return `pressed ${item.part} ${first(item.points)}`;
			case 'light': return `light ${item.part} ${item.strength} ${item.at.join(',')}`;
			case 'display': return `display ${item.part} ${item.faint} ${item.corners.map(corner => first([corner])).join(' ')}`;
			case 'mark': return `mark ${item.at.join(',')}`;
			case 'ring': return `ring ${item.at.join(',')}`;
		}
	};

	test('from the top: the board, the copper of the bottom, the copper of the top, the pads, the vias, the holes, the places, and the names', () => {
		assert.deepStrictEqual(baseHalfBoardDrawing(board, { side: 'top' }).map(told), [
			'board board -10,-5',
			// The other side first, so that the side that is looked at lies over it.
			'trace bottom -5.825,-2',
			'trace bottom -5.825,-4.4',
			'trace bottom 0.825,-4.4',
			'pad bottom 0.425,-3.475',
			'pad bottom -1.225,-3.475',
			'trace top -4.175,0',
			'trace top -5.825,0',
			'pad pad -6.225,-0.475',
			'pad pad -4.575,-0.475',
			'pad pad 3.775,-0.475',
			'pad pad 5.425,-0.475',
			// The two pads of J1 are circles: they go through the board and show on both sides.
			'pad pad -1.27,3',
			'pad pad 1.27,3',
			'via via -5.825,-2',
			'via board -5.825,-2',
			'hole -1.27,3 r0.5',
			'hole 1.27,3 r0.5',
			'hole 8,3 r0.5',
			// The part of the bottom is under those of the top, with a dashed outline and a fainter name.
			'place C1 place 1 dashed',
			'place R1 place 1',
			'place R2 place 1',
			'place J1 place 1',
			'name R1',
			'name R2',
			'name C1 faint',
			'name J1'
		]);
	});

	test('from the bottom the copper of the top lies under the copper of the bottom, and the pads of the bottom have the colour of pads', () => {
		const drawn = baseHalfBoardDrawing(board, { side: 'bottom' }).map(told);
		assert.deepStrictEqual(drawn.slice(1, 15), [
			'trace top -4.175,0',
			'trace top -5.825,0',
			'pad top -6.225,-0.475',
			'pad top -4.575,-0.475',
			'pad top 3.775,-0.475',
			'pad top 5.425,-0.475',
			'trace bottom -5.825,-2',
			'trace bottom -5.825,-4.4',
			'trace bottom 0.825,-4.4',
			'pad pad 0.425,-3.475',
			'pad pad -1.225,-3.475',
			'pad pad -1.27,3',
			'pad pad 1.27,3',
			'via via -5.825,-2'
		]);
		assert.deepStrictEqual(drawn.filter(line => line.startsWith('place') || line.startsWith('name')), [
			'place R1 place 1 dashed', 'place R2 place 1 dashed', 'place J1 place 1 dashed', 'place C1 place 1',
			'name R1 faint', 'name R2 faint', 'name C1', 'name J1 faint'
		]);
	});

	test('a selected net has all its copper and every pad of it drawn again with a rim, before the holes', () => {
		const plain = baseHalfBoardDrawing(board, { side: 'top' });
		const drawn = baseHalfBoardDrawing(board, { side: 'top', selection: { net: 'B', point: [0, 0] } });
		const added = drawn.slice(16, drawn.length - (plain.length - 16));
		assert.deepStrictEqual(drawn.slice(0, 16).map(told), plain.slice(0, 16).map(told));
		assert.deepStrictEqual(added.map(told), [
			// The rims, of the bottom's traces too, which show through from the top.
			'trace selected rim -5.825,-2',
			'trace selected rim -5.825,-4.4',
			'trace selected rim 0.825,-4.4',
			'trace selected rim -5.825,0',
			'via selected rim -5.825,-2',
			'pad selected rim -6.225,-0.475',
			'pad selected rim 0.425,-3.475',
			// Then the copper itself in its own colours, over everything else of the board.
			'trace bottom -5.825,-2',
			'trace bottom -5.825,-4.4',
			'trace bottom 0.825,-4.4',
			'trace top -5.825,0',
			'pad pad -6.225,-0.475',
			'pad bottom 0.425,-3.475',
			'via via -5.825,-2',
			'via board -5.825,-2'
		]);
		assert.ok(added.every(item => item.kind === 'shape' && (item.ink === 'selected') === (item.grow === BASEHALF_BOARD_SELECTED_RIM)));
		// The holes come after, so a rim never fills one.
		assert.deepStrictEqual(drawn.slice(16 + added.length).map(told), plain.slice(16).map(told));
		// Every pad of the net is drawn stronger: R1.1 and C1.1 for B, and for a pad that no net names that pad alone.
		const strongPads = (items: readonly BaseHalfBoardDrawItem[]) => items.filter(item => item.kind === 'shape' && item.ink === 'selected' && item.of === 'pad').length;
		assert.deepStrictEqual([strongPads(drawn), strongPads(baseHalfBoardDrawing(board, { side: 'top', selection: { pin: 'J1.2', point: [1.27, 3] } })), strongPads(plain)], [2, 1, 0]);
	});

	test('a selected part has its place drawn last and stronger; the marks and the ring lie over the names', () => {
		const drawn = baseHalfBoardDrawing(board, { side: 'top', selection: { part: 'R1', point: [-5, 0.3] }, marks: [[-1.27, 3], [2, 0]], ring: [2, 0] }).map(told);
		assert.deepStrictEqual(drawn.slice(19), [
			'place C1 place 1 dashed',
			'place R2 place 1',
			'place J1 place 1',
			'place R1 selected 2',
			'name R1',
			'name R2',
			'name C1 faint',
			'name J1',
			'mark -1.27,3',
			'mark 2,0',
			'ring 2,0'
		]);
	});

	test('while a board runs, a pressed button and the lit lights are drawn over the places and under the names, a light of the other side fainter', () => {
		const running = testBoard({ nets: [] }, TEST_RUN_BOARD_TEXT);
		const plain = baseHalfBoardDrawing(running, { side: 'top' }).map(told);
		// D1 is on the top and D2 on the bottom; a light that is not lit, and a part that is no part of the board, draw nothing.
		const drawn = baseHalfBoardDrawing(running, { side: 'top', lights: new Map([['D1', 1], ['D2', 0.5], ['R1', 0], ['D9', 1]]), pressed: 'SW1' }).map(told);
		const firstName = plain.findIndex(line => line.startsWith('name'));
		assert.deepStrictEqual([drawn.slice(0, firstName), drawn.slice(firstName, firstName + 3), drawn.slice(firstName + 3)], [
			plain.slice(0, firstName),
			['pressed SW1 -8.8,-6.9', `light D2 ${0.5 * BASEHALF_BOARD_LIGHT_BEHIND} 11,-6`, 'light D1 1 11,6'],
			plain.slice(firstName)
		]);
		// From the bottom, the light of the bottom has its strength and that of the top is the fainter one.
		assert.deepStrictEqual(baseHalfBoardDrawing(running, { side: 'bottom', lights: new Map([['D1', 1], ['D2', 0.5]]) }).map(told).filter(line => line.startsWith('light')), [`light D1 ${BASEHALF_BOARD_LIGHT_BEHIND} 11,6`, 'light D2 0.5 11,-6']);
		// A strength is never more than 1, and nothing of a run is drawn of a board that does not run.
		assert.deepStrictEqual(baseHalfBoardDrawing(running, { side: 'top', lights: new Map([['D1', 3]]) }).map(told).filter(line => line.startsWith('light')), ['light D1 1 11,6']);
		assert.ok(plain.every(line => !line.startsWith('light') && !line.startsWith('pressed')));
	});
});
