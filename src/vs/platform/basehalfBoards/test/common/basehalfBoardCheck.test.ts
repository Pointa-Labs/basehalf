/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfBoardCheck, checkBaseHalfBoard } from '../../common/basehalfBoardCheck.js';
import { IBaseHalfBoardNetCopper, IBaseHalfBoardTrace, baseHalfBoardCopperLength, widenBaseHalfBoardCopper, writeBaseHalfBoardCopper } from '../../common/basehalfBoardCopper.js';
import { BaseHalfBoardFootprintLibrary, BaseHalfBoardSide, IBaseHalfBoardFootprint } from '../../common/basehalfBoardFormat.js';
import { baseHalfBoardInsideGap, baseHalfBoardOutlinePolygon, baseHalfBoardRoundedRect, baseHalfBoardShapeGap } from '../../common/basehalfBoardGeometry.js';
import { IBaseHalfBoardLayout, layOutBaseHalfBoard } from '../../common/basehalfBoardLayout.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';

/**
 * The check of a board on copper written by hand: each kind of finding of
 * docs/specs/boards.md, "Building", step 4, and a board without one.
 *
 * The board is 20 by 10 mm with two chips of two pads. R1 stands at [-5, 0]
 * and R2 at [5, 0], so their pads are at x = -5.825, -4.175, 4.175, and
 * 5.825, each 0.8 wide and 0.95 high. The net A joins the two inner pads and
 * the net B the two outer ones.
 */
suite('BaseHalf boards: the check of a board (D162)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	function layout(more: { readonly top?: string; readonly parts?: string; readonly nets?: string } = {}, footprints: BaseHalfBoardFootprintLibrary = testFootprints): IBaseHalfBoardLayout {
		const reading = readBaseHalfBoard(`{
			"board": 1,
			"outline": { "rect": [20, 10] },
			${more.top ?? ''}
			"parts": [
				{ "name": "R1", "footprint": "0603", "at": [-5, 0] },
				{ "name": "R2", "footprint": "0603", "at": [5, 0] }
				${more.parts ?? ''}
			],
			"nets": [
				${more.nets ?? '{ "name": "A", "pins": ["R1.2", "R2.1"] }, { "name": "B", "pins": ["R1.1", "R2.2"] }'}
			]
		}`, footprints);
		assert.deepStrictEqual(reading.errors, undefined);
		return layOutBaseHalfBoard(reading.board!);
	}

	const trace = (side: BaseHalfBoardSide, points: readonly (readonly [number, number])[], width = 0.2): IBaseHalfBoardTrace => ({ side, width, points });
	/** A joins its pads by one straight trace on the top. */
	const A: IBaseHalfBoardNetCopper = { net: 'A', traces: [trace('top', [[-4.175, 0], [4.175, 0]])], vias: [] };
	/** B goes around A on the top. */
	const B: IBaseHalfBoardNetCopper = { net: 'B', traces: [trace('top', [[-5.825, 0], [-5.825, 3], [5.825, 3], [5.825, 0]])], vias: [] };

	function check(nets: readonly IBaseHalfBoardNetCopper[], board = layout()): IBaseHalfBoardCheck {
		return checkBaseHalfBoard(board, { nets });
	}

	function findings(result: IBaseHalfBoardCheck): unknown[] {
		return result.findings.map(finding => [finding.kind, finding.nets, finding.parts, finding.at, finding.side, finding.message]);
	}

	test('the distance between two shapes is exact, and less than 0 by how far they reach into each other', () => {
		const pad = baseHalfBoardRoundedRect([0, 0], [2, 1], 0, 0);
		assert.deepStrictEqual(pad, { points: [[-1, -0.5], [1, -0.5], [1, 0.5], [-1, 0.5]], radius: 0 });
		// A via of 0.6 whose middle is 1 above the pad's upper side.
		assert.ok(Math.abs(baseHalfBoardShapeGap(pad, { points: [[0, 1.5]], radius: 0.3 }).gap - 0.7) < 1e-12);
		// A trace of 0.2 that ends within the pad.
		assert.ok(baseHalfBoardShapeGap(pad, { points: [[0, 0], [5, 0]], radius: 0.1 }).gap < 0);
		// A pad turned by 45 degrees: its corner is half its diagonal from its middle.
		const turned = baseHalfBoardRoundedRect([0, 0], [1, 1], 0, 45);
		assert.ok(Math.abs(baseHalfBoardShapeGap(turned, { points: [[2, 0]], radius: 0 }).gap - (2 - Math.SQRT1_2)) < 1e-9);
		// A circle is a point grown by its radius, and a rounded slot a line piece.
		assert.deepStrictEqual(baseHalfBoardRoundedRect([1, 1], [2, 2], 1, 30), { points: [[1, 1]], radius: 1 });
		assert.deepStrictEqual(baseHalfBoardRoundedRect([0, 0], [3, 1], 0.5, 0), { points: [[-1, 0], [1, 0]], radius: 0.5 });
	});

	test('the outline of a board is a polygon that follows its rounded corners within two thousandths of a millimetre', () => {
		assert.deepStrictEqual(baseHalfBoardOutlinePolygon({ kind: 'rect', size: [20, 10], center: [0, 0], round: 0 }), [[-10, -5], [10, -5], [10, 5], [-10, 5]]);
		const rounded = baseHalfBoardOutlinePolygon({ kind: 'rect', size: [20, 10], center: [0, 0], round: 2 });
		// The middle of a corner's arc is 2 from the corner's centre at [8, 3].
		const least = Math.min(...rounded.map(point => Math.abs(Math.hypot(point[0] - 8, point[1] - 3) - 2)));
		assert.ok(least < 1e-6, `least ${least}`);
		// A point in the cut corner is outside, and one well within the board is 4 from the nearest side.
		assert.ok(baseHalfBoardInsideGap({ points: [[9.9, 4.9]], radius: 0 }, rounded).gap < 0);
		assert.ok(Math.abs(baseHalfBoardInsideGap({ points: [[0, 1]], radius: 0 }, rounded).gap - 4) < 1e-9);
		assert.strictEqual(baseHalfBoardOutlinePolygon({ kind: 'circle', radius: 5, center: [0, 0] }).length > 60, true);
	});

	test('a board whose nets are joined and whose copper keeps its distances has no finding', () => {
		const result = check([A, B]);
		assert.deepStrictEqual(result.nets, [{ name: 'A', connected: true, pieces: [] }, { name: 'B', connected: true, pieces: [] }]);
		assert.deepStrictEqual(result.findings, []);
		// The copper of the top reaches from the outer pads' sides to the trace of B, 0.1 above its middle.
		assert.deepStrictEqual(result.extents, { top: { min: [-6.225, -0.475], max: [6.225, 3.1] }, bottom: undefined });
	});

	test('vias join the two sides', () => {
		const through: IBaseHalfBoardNetCopper = {
			net: 'B',
			traces: [trace('top', [[-5.825, 0], [-5.825, 2]]), trace('bottom', [[-5.825, 2], [5.825, 2]]), trace('top', [[5.825, 2], [5.825, 0]])],
			vias: [{ at: [-5.825, 2], pad: 0.6, drill: 0.3 }, { at: [5.825, 2], pad: 0.6, drill: 0.3 }]
		};
		const result = check([A, through]);
		assert.deepStrictEqual(result.findings, []);
		assert.deepStrictEqual(result.extents.bottom, { min: [-6.125, 1.7], max: [6.125, 2.3] });
		assert.ok(Math.abs(baseHalfBoardCopperLength({ nets: [A, through] }) - (8.35 + 2 + 11.65 + 2)) < 1e-9);
	});

	test('connected: a net that copper does not join is named with the pins left apart', () => {
		// A trace on the bottom under two pads of the top joins nothing.
		const under: IBaseHalfBoardNetCopper = { net: 'B', traces: [trace('bottom', [[-5.825, 0], [-5.825, 3], [5.825, 3], [5.825, 0]])], vias: [] };
		const result = check([A, under]);
		assert.deepStrictEqual(result.nets, [{ name: 'A', connected: true, pieces: [] }, { name: 'B', connected: false, pieces: [['R1.1'], ['R2.2']] }]);
		assert.deepStrictEqual(findings(result), [
			['connected', ['B'], ['R2'], [5.825, 0], undefined, 'The net "B" is in 2 pieces that no copper joins: R1.1 | R2.2.']
		]);
		// No copper at all: both nets.
		assert.deepStrictEqual(check([]).findings.map(finding => [finding.kind, finding.nets]), [['connected', ['A']], ['connected', ['B']]]);
	});

	test('the check reads the copper, not what the copper is said to be of', () => {
		// The trace that joins the pads of A is said to be of B: A is joined all the same, and its copper touches no other net's.
		const result = check([{ ...A, net: 'B' }, B]);
		assert.deepStrictEqual(result.nets.map(net => net.connected), [true, true]);
		assert.deepStrictEqual(result.findings.map(finding => [finding.kind, finding.message]), [
			['clear', 'The pad R1.2 touches a trace of the net "B" on the top.'],
			['clear', 'The pad R2.1 touches a trace of the net "B" on the top.']
		]);
	});

	test('clear: copper of two nets that touches, or comes nearer than the clearance, is a finding with its place', () => {
		// A piece of B across the trace of A.
		assert.deepStrictEqual(findings(check([A, { ...B, traces: [...B.traces, trace('top', [[0, -1], [0, 1]])] }])), [
			['clear', ['A', 'B'], [], [0, 0], 'top', 'A trace of the net "A" touches a trace of the net "B" on the top.']
		]);
		// A piece of B beside the trace of A, the middles 0.3 apart: 0.1 between their sides.
		assert.deepStrictEqual(findings(check([A, { ...B, traces: [...B.traces, trace('top', [[-2, 0.3], [2, 0.3]])] }])), [
			['clear', ['A', 'B'], [], [-2, 0.15], 'top', 'A trace of the net "A" is 0.1 mm from a trace of the net "B" on the top; the least gap is 0.15 mm.']
		]);
		// The same piece 0.35 away leaves exactly the clearance, and on the bottom it is under the trace, not beside it.
		assert.deepStrictEqual(check([A, { ...B, traces: [...B.traces, trace('top', [[-2, 0.35], [2, 0.35]])] }]).findings, []);
		assert.deepStrictEqual(check([A, { ...B, traces: [...B.traces, trace('bottom', [[-2, 0.3], [2, 0.3]])] }]).findings, []);
		// A trace of B that ends 0.1 above the pad R1.2 of A, whose upper side is at y = 0.475; and a via of B as near.
		assert.deepStrictEqual(findings(check([A, { ...B, traces: [...B.traces, trace('top', [[-4.175, 3], [-4.175, 0.675]])] }])), [
			['clear', ['A', 'B'], ['R1'], [-4.175, 0.525], 'top', 'The pad R1.2 is 0.1 mm from a trace of the net "B" on the top; the least gap is 0.15 mm.']
		]);
		assert.deepStrictEqual(findings(check([A, { ...B, vias: [{ at: [-4.175, 0.875], pad: 0.6, drill: 0.3 }] }])), [
			['clear', ['A', 'B'], ['R1'], [-4.175, 0.525], 'top', 'The pad R1.2 is 0.1 mm from a via of the net "B" on the top; the least gap is 0.15 mm.']
		]);
	});

	test('wide: a trace narrower than its net asks is a finding, and widening the copper takes it away', () => {
		const board = layout({ nets: '{ "name": "A", "pins": ["R1.2", "R2.1"], "width": 0.3 }, { "name": "B", "pins": ["R1.1", "R2.2"] }' });
		const thin = [A, { ...B, traces: [trace('top', [[-5.825, 0], [-5.825, 3], [5.825, 3], [5.825, 0]], 0.1)] }];
		assert.deepStrictEqual(findings(check(thin, board)), [
			['wide', ['A'], [], [-4.175, 0], 'top', 'A trace of the net "A" is 0.2 mm wide; its net asks for 0.3 mm.'],
			['wide', ['B'], [], [-5.825, 0], 'top', 'A trace of the net "B" is 0.1 mm wide; its net asks for 0.2 mm.']
		]);
		const widened = widenBaseHalfBoardCopper({ nets: thin }, net => net === 'A' ? 0.3 : 0.2);
		assert.deepStrictEqual(widened.nets.map(net => net.traces.map(one => one.width)), [[0.3], [0.2]]);
		assert.deepStrictEqual(check(widened.nets, board).findings, []);
		assert.strictEqual(writeBaseHalfBoardCopper(widened), '{"nets":[{"net":"A","traces":[{"side":"top","width":0.3,"points":[[-4.175,0],[4.175,0]]}],"vias":[]},{"net":"B","traces":[{"side":"top","width":0.2,"points":[[-5.825,0],[-5.825,3],[5.825,3],[5.825,0]]}],"vias":[]}]}');
	});

	test('inside: copper near the edge, over it, near a hole, and over a hole is a finding', () => {
		// The upper edge is at y = 5: a trace of 0.2 that ends at 4.8 is 0.1 from it.
		assert.deepStrictEqual(findings(check([{ ...A, traces: [...A.traces, trace('top', [[0, 0], [0, 4.8]])] }, { ...B, traces: [trace('bottom', [[-5.825, 0], [5.825, 0]])] }])).filter(finding => (finding as unknown[])[0] === 'inside'), [
			['inside', ['A'], [], [0, 5], 'top', 'A trace of the net "A" is 0.1 mm from the board\'s edge; the least distance is 0.3 mm.']
		]);
		assert.deepStrictEqual(check([{ ...A, traces: [...A.traces, trace('top', [[0, 0], [0, 6]])] }]).findings.filter(finding => finding.kind === 'inside').map(finding => finding.message), [
			'A trace of the net "A" reaches over the board\'s edge.'
		]);
		// A hole of 2 at [0, -3]: its side is at y = -2.
		const holed = layout({ top: '"holes": [ { "name": "m1", "at": [0, -3], "diameter": 2 } ],' });
		assert.deepStrictEqual(findings(check([{ ...A, traces: [...A.traces, trace('top', [[0, 0], [0, -1.8]])] }, B], holed)), [
			['inside', ['A'], [], [0, -1.95], 'top', 'A trace of the net "A" is 0.1 mm from the hole "m1"; the least distance is 0.3 mm.']
		]);
		assert.deepStrictEqual(findings(check([{ ...A, traces: [...A.traces, trace('top', [[0, 0], [0, -3]])] }, B], holed)), [
			['inside', ['A'], [], [0, -3], 'top', 'A trace of the net "A" lies over the hole "m1".']
		]);
		// A via is on both sides, so its finding names neither.
		assert.deepStrictEqual(findings(check([{ ...A, vias: [{ at: [0, 0], pad: 0.6, drill: 0.3 }, { at: [0, -1.5], pad: 0.6, drill: 0.3 }], traces: [...A.traces, trace('bottom', [[0, 0], [0, -1.5]])] }, B], holed)), [
			['inside', ['A'], [], [0, -1.9], undefined, 'A via of the net "A" is 0.2 mm from the hole "m1"; the least distance is 0.3 mm.']
		]);
	});

	test('inside: two drilled holes nearer each other than `holeGap`, wall to wall, are a finding that names both, and two holes of one footprint are not (D169)', () => {
		const via = (x: number, y: number) => ({ at: [x, y] as const, pad: 0.6, drill: 0.3 });
		// Two vias of A on its trace, their middles 0.5 apart: 0.2 between their holes of 0.3.
		const twoVias = [{ ...A, vias: [via(-1, 0), via(-0.5, 0)] }, B];
		assert.deepStrictEqual(findings(check(twoVias)), [
			['inside', ['A'], [], [-0.75, 0], undefined, 'The hole of a via of the net "A" is 0.2 mm from the hole of another via of the net "A"; the least distance between holes is 0.25 mm.']
		]);
		// 0.25 between them is the distance asked, and a board that asks less has no finding.
		assert.deepStrictEqual(check([{ ...A, vias: [via(-1, 0), via(-0.45, 0)] }, B]).findings, []);
		assert.deepStrictEqual(check(twoVias, layout({ top: '"rules": { "holeGap": 0.15 },' })).findings, []);

		// A via of A against the pad J1.1 of A, whose hole of 1 is 0.85 from the via's middle: the via's copper joins the pad.
		const header = layout({ parts: ', { "name": "J1", "footprint": "pinrow2", "at": [0, -2.5] }', nets: '{ "name": "A", "pins": ["R1.2", "R2.1", "J1.1"] }, { "name": "B", "pins": ["R1.1", "R2.2"] }' });
		assert.deepStrictEqual(findings(check([{ ...A, traces: [...A.traces, trace('top', [[-1.27, 0], [-1.27, -2.5]])], vias: [via(-0.42, -2.5)] }, B], header)), [
			['inside', ['A'], ['J1'], [-0.67, -2.5], undefined, 'The hole of the pad J1.1 is 0.2 mm from the hole of a via of the net "A"; the least distance between holes is 0.25 mm.']
		]);

		// A via beside the hole "m1" of 2, its copper 0.05 from the hole, as far as the board's `edge` asks: its own hole is 0.2 from it.
		const near = layout({ top: '"rules": { "edge": 0.05 }, "holes": [ { "name": "m1", "at": [0, -3], "diameter": 2 } ],' });
		assert.deepStrictEqual(findings(check([{ ...A, vias: [via(0, -1.65)] }, B], near)), [
			['inside', ['A'], [], [0, -1.9], undefined, 'The hole of a via of the net "A" is 0.2 mm from the hole "m1"; the least distance between holes is 0.25 mm.']
		]);

		// A pad with a slot of 0.6 by 1.8, turned to lie along x, and a part whose own two holes without copper are 0.2 apart, the
		// first of them 0.2 from the end of the slot: the slot and the hole are held against each other, the part's two holes not.
		const slotted: IBaseHalfBoardFootprint = { pads: [{ pin: '1', at: [0, 0], size: [0.8, 2], round: 0.4, rotate: 0, drill: [0.6, 1.8], corners: undefined }], holes: [], lines: [], body: undefined, overEdge: false };
		const holed: IBaseHalfBoardFootprint = { pads: [{ pin: '1', at: [0.6, 1.5], size: [0.5, 0.5], round: 0, rotate: 0, drill: undefined, corners: undefined }], holes: [{ at: [0, 0], diameter: 1 }, { at: [1.2, 0], diameter: 1 }], lines: [], body: undefined, overEdge: false };
		const library = (name: string) => name === 'slotted' ? slotted : name === 'holed' ? holed : testFootprints(name);
		const parts = layout({ top: '"rules": { "edge": 0 },', parts: ', { "name": "S1", "footprint": "slotted", "at": [-6, -3], "rotate": 90 }, { "name": "H", "footprint": "holed", "at": [-4.4, -3] }' }, library);
		assert.deepStrictEqual(findings(check([A, B], parts)), [
			['inside', [], ['S1', 'H'], [-5, -3], undefined, 'The hole of the pad S1.1 is 0.2 mm from a hole of "H"; the least distance between holes is 0.25 mm.']
		]);

		// Two holes of the board 0.2 apart, and a third that reaches 0.2 into the first.
		const board = layout({ top: '"holes": [ { "name": "m1", "at": [6, -3], "diameter": 1 }, { "name": "m2", "at": [7.2, -3], "diameter": 1 }, { "name": "m3", "at": [6, -3.8], "diameter": 1 } ],' });
		assert.deepStrictEqual(findings(check([A, B], board)), [
			['inside', [], [], [6.6, -3], undefined, 'The hole "m1" is 0.2 mm from the hole "m2"; the least distance between holes is 0.25 mm.'],
			['inside', [], [], [6, -3.4], undefined, 'The hole "m1" overlaps the hole "m3".']
		]);
	});

	test('parts: two parts in one place on one side, and a part over the edge, are findings', () => {
		const copper = [A, B];
		// R3 stands half a millimetre above R1, on it.
		assert.deepStrictEqual(check(copper, layout({ parts: ', { "name": "R3", "footprint": "0603", "at": [-5, 0.5] }' })).findings.filter(finding => finding.kind === 'parts').map(finding => [finding.parts, finding.side, finding.message]), [
			[['R1', 'R3'], 'top', '"R1" and "R3" stand in each other\'s place on the top.']
		]);
		// The same part on the bottom is under R1, not on it; and beside R1, side to side, it is in no one's place.
		assert.deepStrictEqual(check(copper, layout({ parts: ', { "name": "R3", "footprint": "0603", "at": [-5, 0.5], "side": "bottom" }' })).findings.filter(finding => finding.kind === 'parts'), []);
		assert.deepStrictEqual(check(copper, layout({ parts: ', { "name": "R3", "footprint": "0603", "at": [-5, 0.95] }' })).findings.filter(finding => finding.kind === 'parts'), []);
		// A part whose pad reaches over the right edge at x = 10.
		const over = check(copper, layout({ parts: ', { "name": "R3", "footprint": "0603", "at": [9.5, -3] }' }));
		assert.deepStrictEqual(over.findings.map(finding => [finding.kind, finding.parts, finding.message]), [
			['inside', ['R3'], 'The pad R3.2 reaches over the board\'s edge.'],
			['parts', ['R3'], '"R3" stands over the board\'s edge, and its footprint does not say that it hangs over it.']
		]);
		// A footprint that says it hangs over the edge may.
		assert.deepStrictEqual(check(copper, layout({ parts: ', { "name": "J9", "at": [9.5, -3], "footprint": { "overEdge": true, "pads": [ { "pin": 1, "at": [0, 0], "size": [2, 1] } ] } }' })).findings, []);
	});
});
