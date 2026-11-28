/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfWorldStep } from '../../../basehalfWorlds/common/basehalfWorldFormat.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { baseHalfBoardSolidSteps, readBaseHalfBoardForWorld } from '../../common/basehalfBoardSolid.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';

/**
 * A board as the steps of a world that make its solid
 * (docs/specs/worlds.md, "A board in a world"), with footprints written by
 * hand: what the steps are, without the engine that builds them.
 */
suite('BaseHalf boards: a board as the steps of a solid (D162)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	function steps(text: string): BaseHalfWorldStep[] {
		const reading = readBaseHalfBoard(text, testFootprints);
		assert.deepStrictEqual(reading.errors, undefined);
		return baseHalfBoardSolidSteps(reading.board!);
	}

	/** A footprint of one pad 2 by 1 and a hole without copper beside it; the library of footprints gives such holes, a file's footprint has none. */
	const withHoles = (name: string) => name === 'peg2'
		? { pads: [{ pin: '1', at: [0, 0] as const, size: [2, 1] as const, round: 0, rotate: 0, drill: undefined, corners: undefined }], holes: [{ at: [3, 0] as const, diameter: 1 }, { at: [-3, 0] as const, diameter: 0.8 }], lines: [], body: undefined, overEdge: false }
		: testFootprints(name);

	test('the board is its outline between 0 and its thickness, each hole is cut through it, and each part with a height stands on its side', () => {
		const made = steps(`{
			"board": 1,
			"outline": { "rect": [30, 20], "round": 2 },
			"thickness": 1.2,
			"holes": [
				{ "name": "m1", "at": [-12, 7], "diameter": 2.7 }
			],
			"parts": [
				{ "name": "R1", "footprint": "0603", "at": [5, 0], "height": 0.45 },
				{ "name": "R2", "footprint": "0603", "at": [-5, 2], "rotate": 90, "side": "bottom", "height": 2 },
				{ "name": "R3", "footprint": "0603", "at": [0, 6] },
				{ "name": "R4", "footprint": "0603", "at": [0, -6], "height": 0 }
			]
		}`);
		assert.deepStrictEqual(made.map(step => [step.name, step.do, step.do === 'extrude' || step.do === 'cylinder' ? step.mode : undefined, step.line, step.path]), [
			['board', 'extrude', 'add', 1, 'outline'],
			['m1', 'cylinder', 'cut', 6, 'holes[0]'],
			['R1', 'extrude', 'add', 9, 'parts[0]'],
			['R2', 'extrude', 'add', 10, 'parts[1]']
		]);
		const [board, hole, top, bottom] = made;
		// The outline is the file's own profile, so a round corner stays round.
		assert.deepStrictEqual(board.do === 'extrude' && [board.profile, board.span, board.plane.normal], [{ kind: 'rect', size: [30, 20], center: [0, 0], round: 2 }, [0, 1.2], [0, 0, 1]]);
		// What cuts a hole reaches beyond both sides of the board.
		assert.deepStrictEqual(hole.do === 'cylinder' && [hole.from, hole.to, hole.radius], [[-12, 7, -1], [-12, 7, 2.2], 1.35]);
		// A part of the top is the box around its pads, from the top up by its height.
		assert.deepStrictEqual(top.do === 'extrude' && [top.profile, top.span, top.plane.normal], [{ kind: 'polygon', points: [[3.775, -0.475], [6.225, -0.475], [6.225, 0.475], [3.775, 0.475]], round: 0 }, [1.2, 1.65], [0, 0, 1]]);
		// A part of the bottom is drawn in a plane that looks down, where `y` counts the other way, and is raised from 0 away from the board.
		assert.deepStrictEqual(bottom.do === 'extrude' && [bottom.plane, bottom.span], [{ origin: [0, 0, 0], u: [1, 0, 0], v: [0, -1, 0], normal: [0, 0, -1] }, [0, 2]]);
		const points = bottom.do === 'extrude' && bottom.profile.kind === 'polygon' ? bottom.profile.points : [];
		assert.deepStrictEqual([...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]), [[-5.475, -3.225], [-5.475, -0.775], [-4.525, -3.225], [-4.525, -0.775]]);
		// The points go counter to the clock in their plane.
		assert.ok(points.reduce((sum, point, index) => sum + point[0] * points[(index + 1) % points.length][1] - points[(index + 1) % points.length][0] * point[1], 0) > 0);
	});

	test('a hole of a footprint is named by its part and its number, and a name that is taken gets an underscore after it', () => {
		const reading = readBaseHalfBoard(`{
			"board": 1,
			"outline": { "circle": 20 },
			"holes": [
				{ "name": "J1-hole1", "at": [0, 10], "diameter": 1 }
			],
			"parts": [
				{ "name": "J1", "footprint": "peg2", "at": [0, 0], "rotate": 90, "height": 3 },
				{ "name": "J2", "footprint": "peg2", "at": [0, -10], "side": "bottom" },
				{ "name": "board", "footprint": "0603", "at": [8, 0], "height": 1 }
			]
		}`, withHoles);
		assert.deepStrictEqual(reading.errors, undefined);
		const made = baseHalfBoardSolidSteps(reading.board!);
		assert.deepStrictEqual(made.map(step => [step.name, step.do, step.path]), [
			['board_', 'extrude', 'outline'],
			['J1-hole1', 'cylinder', 'holes[0]'],
			['J1-hole1_', 'cylinder', 'parts[0].footprint'],
			['J1-hole2', 'cylinder', 'parts[0].footprint'],
			['J2-hole1', 'cylinder', 'parts[1].footprint'],
			['J2-hole2', 'cylinder', 'parts[1].footprint'],
			['J1', 'extrude', 'parts[0]'],
			['board', 'extrude', 'parts[2]']
		]);
		// The holes stand where their parts do: turned by a quarter, and seen through the board for a part of the bottom.
		assert.deepStrictEqual(made.slice(2, 6).map(step => step.do === 'cylinder' && [step.from[0], step.from[1], step.radius]), [[0, 3, 0.5], [0, -3, 0.4], [-3, -10, 0.5], [3, -10, 0.4]]);
		assert.strictEqual(new Set(made.map(step => step.name)).size, made.length);
	});

	test('a board file is read for a world as its steps, or as its first error in words', () => {
		const good = readBaseHalfBoardForWorld('{ "board": 1, "outline": { "rect": [10, 10] }, "parts": [] }', testFootprints);
		assert.deepStrictEqual([good.problem, good.steps?.map(step => step.name)], [undefined, ['board']]);
		assert.deepStrictEqual(readBaseHalfBoardForWorld('{\n"board": 1,\n"outline": { "rect": [10, 10] },\n"parts": [ { "name": "U1", "footprint": "bga999", "at": [0, 0] } ]\n}', testFootprints), { problem: 'has an error on line 4: The library of footprints reads no footprint named "bga999".' });
		assert.deepStrictEqual(readBaseHalfBoardForWorld('{ "board": 1,', testFootprints), { problem: 'has an error on line 1: The file is not JSON: the name of a field is expected, in quotes.' });
	});
});
