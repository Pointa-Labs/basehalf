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

	test('a part whose file gives its own body stands on that, turned and put on its side with the footprint, and not on its pads', () => {
		const made = steps(`{
			"board": 1,
			"outline": { "rect": [30, 20] },
			"parts": [
				{ "name": "R1", "footprint": "0603", "at": [5, 0], "height": 0.45, "body": [1.6, 0.8] },
				{ "name": "J1", "footprint": "0603", "at": [-10, 0], "rotate": 90, "height": 3, "body": { "size": [9, 7], "at": [0, 2] } },
				{ "name": "J2", "footprint": "0603", "at": [0, 5], "side": "bottom", "height": 3, "body": { "size": [4, 2], "at": [1, 1] } }
			]
		}`);
		const profile = (name: string) => {
			const step = made.find(each => each.name === name)!;
			// The corners, whichever comes first: from the lower left, row by row.
			return step.do === 'extrude' && step.profile.kind === 'polygon' ? step.profile.points.map(point => point.map(value => Number(value.toFixed(6)))).sort((a, b) => a[1] - b[1] || a[0] - b[0]) : undefined;
		};
		// The body of a chip resistor is narrower than its pads reach: 1.6 by 0.8 about the part.
		assert.deepStrictEqual(profile('R1'), [[4.2, -0.4], [5.8, -0.4], [4.2, 0.4], [5.8, 0.4]]);
		// Turned a quarter counter to the clock, a middle 2 up from the origin lies 2 to the left, and the body is 7 wide and 9 deep.
		assert.deepStrictEqual(profile('J1'), [[-15.5, -4.5], [-8.5, -4.5], [-15.5, 4.5], [-8.5, 4.5]]);
		// On the bottom the footprint is mirrored from left to right: a middle 1 to the right lies 1 to the left, seen from the top; the profile is in the plane that looks down.
		assert.deepStrictEqual(profile('J2'), [[-3, -7], [1, -7], [-3, -5], [1, -5]]);
		const errorsOf = (part: string) => readBaseHalfBoard(`{ "board": 1, "outline": { "rect": [30, 20] }, "parts": [ ${part} ] }`, testFootprints).errors?.map(error => [error.path, error.message]);
		assert.deepStrictEqual(errorsOf('{ "name": "R1", "footprint": "0603", "at": [0, 0], "body": [1.6, 0.8] }'),
			[['parts[0].body', 'A body stands on the board by the part\'s "height": give "height" too, larger than 0.']]);
		assert.deepStrictEqual(errorsOf('{ "name": "R1", "footprint": "0603", "at": [0, 0], "height": 1, "body": [1.6, 0] }'),
			[['parts[0].body', 'The width and the depth of a body are larger than 0; they are 1.6 and 0.']]);
		assert.deepStrictEqual(errorsOf('{ "name": "R1", "footprint": "0603", "at": [0, 0], "height": 1, "body": "small" }'),
			[['parts[0].body', '"body" is the part\'s own body seen from the top: its width and depth, [5, 2.5], or { "size": [5, 2.5], "at": [0, 1] } for one whose middle is not the footprint\'s origin.']]);
		assert.deepStrictEqual(errorsOf('{ "name": "R1", "footprint": "0603", "at": [0, 0], "height": 1, "body": { "at": [0, 1] } }'),
			[['parts[0].body.size', '"size" is missing.']]);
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

	test('each pad with a hole of a part that is placed has a lead on the far side of the board, the leads of one size one step with a copy for each (D176)', () => {
		// Two round holes of 1 and a slot of 0.6 by 1.5, as a footprint file gives one, and a pad without a hole.
		const pad = (pin: string, at: readonly [number, number], drill: readonly [number, number] | undefined) => ({ pin, at, size: [1.5, 2] as const, round: 0, rotate: 0, drill, corners: undefined });
		const slotted = (name: string) => name === 'slotted'
			? { pads: [pad('1', [-2, 0], [1, 1]), pad('2', [2, 0], [1, 1]), pad('3', [0, 3], [0.6, 1.5]), pad('4', [0, -3], undefined)], holes: [], lines: [], body: undefined, overEdge: false }
			: testFootprints(name);
		const reading = readBaseHalfBoard(`{
			"board": 1,
			"outline": { "rect": [30, 20] },
			"thickness": 1.2,
			"parts": [
				{ "name": "J1", "footprint": "pinrow2", "at": [-10, 0], "height": 8.5 },
				{ "name": "J2", "footprint": "pinrow2", "at": [10, 5], "side": "bottom", "leads": 2.5 },
				{ "name": "J3", "footprint": "slotted", "at": [0, 0], "rotate": 90 },
				{ "name": "J4", "footprint": "pinrow2", "at": [10, -5], "leads": 0 },
				{ "name": "J5", "footprint": "pinrow2", "at": [-10, -6], "place": false },
				{ "name": "R1", "footprint": "0603", "at": [-10, 6] }
			]
		}`, slotted);
		assert.deepStrictEqual(reading.errors, undefined);
		const made = baseHalfBoardSolidSteps(reading.board!);
		assert.deepStrictEqual(made.map(step => [step.name, step.do, step.path]), [
			['board', 'extrude', 'outline'],
			['J1', 'extrude', 'parts[0]'],
			['J1-leads', 'extrude', 'parts[0].footprint'],
			['J2-leads', 'extrude', 'parts[1].footprint'],
			['J3-leads', 'extrude', 'parts[2].footprint'],
			['J3-leads2', 'extrude', 'parts[2].footprint']
		]);
		const lead = (name: string) => {
			const step = made.find(each => each.name === name)!;
			return step.do === 'extrude' ? [step.plane.origin, step.plane.normal, step.span, step.profile, step.copies.map(copy => copy.move)] : undefined;
		};
		// Under the board for a part on the top, from the middle of the board down 1.5; a copy for the second pin.
		assert.deepStrictEqual(lead('J1-leads'), [[-11.27, 0, 0], [0, 0, -1], [-0.6, 1.5], { kind: 'circle', radius: 0.5, center: [0, 0] }, [[2.54, 0, 0]]]);
		// Over the board for a part on the bottom, its own length; mirrored from left to right, its pin 1 is on the right.
		assert.deepStrictEqual(lead('J2-leads'), [[11.27, 5, 1.2], [0, 0, 1], [-0.6, 2.5], { kind: 'circle', radius: 0.5, center: [0, 0] }, [[-2.54, 0, 0]]]);
		// The round holes are one step and the slot another, turned with its part: its long side, along y in the footprint, lies along -x.
		const [round, slot] = [lead('J3-leads'), made.find(each => each.name === 'J3-leads2')!];
		assert.deepStrictEqual(round, [[0, -2, 0], [0, 0, -1], [-0.6, 1.5], { kind: 'circle', radius: 0.5, center: [0, 0] }, [[0, 4, 0]]]);
		assert.deepStrictEqual(slot.do === 'extrude' && [slot.plane.origin, slot.plane.u.map(value => Math.round(value * 1e9) / 1e9 + 0), slot.profile], [[-3, 0, 0], [1, 0, 0], { kind: 'slot', length: 1.5, width: 0.6, center: [0, 0] }]);
		// The errors of `leads`.
		const errorsOf = (part: string) => readBaseHalfBoard(`{ "board": 1, "outline": { "rect": [30, 20] }, "parts": [ ${part} ] }`, testFootprints).errors?.map(error => [error.path, error.message]);
		assert.deepStrictEqual([
			errorsOf('{ "name": "R1", "footprint": "0603", "at": [0, 0], "leads": 1 }'),
			errorsOf('{ "name": "J1", "footprint": "pinrow2", "at": [0, 0], "place": false, "leads": 1 }'),
			errorsOf('{ "name": "J1", "footprint": "pinrow2", "at": [0, 0], "leads": -1 }')
		], [
			[['parts[0].leads', '"leads" is how far the leads of the part\'s pads with holes stand out of the board, and its footprint has no pad with a hole.']],
			[['parts[0].leads', 'A part that is not placed has no leads: nothing is put on its pads.']],
			[['parts[0].leads', '"leads" is how far the part\'s leads stand out of the board, not less than 0; it is -1.']]
		]);
	});
});
