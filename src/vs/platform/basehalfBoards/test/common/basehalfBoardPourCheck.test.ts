/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { checkBaseHalfBoard } from '../../common/basehalfBoardCheck.js';
import { IBaseHalfBoardCopper } from '../../common/basehalfBoardCopper.js';
import { BaseHalfBoardVec2 } from '../../common/basehalfBoardFormat.js';
import { isInBaseHalfBoardPolygon } from '../../common/basehalfBoardGeometry.js';
import { IBaseHalfBoardLayout, layOutBaseHalfBoard } from '../../common/basehalfBoardLayout.js';
import { BASEHALF_BOARD_ARC_OUTSIDE, BaseHalfBoardPolygon, baseHalfBoardCircleCorners, baseHalfBoardJoinedRing, baseHalfBoardPolygonArea, baseHalfBoardPolygonDepths, baseHalfBoardRingArea, isInBaseHalfBoardPolygonWithHoles } from '../../common/basehalfBoardPolygons.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';

/**
 * The check of a board with pours, on copper written by hand (docs/specs/
 * boards.md, "Building", step 4, and "Pours"): the copper of a pour is held
 * to the pour's own clearance, to its distance from the edge and from holes,
 * joins what it touches, and a pad of its net that lies in it and that it
 * does not reach is said of the pour, and is no finding. And the polygons
 * BaseHalf keeps a pour in.
 */
suite('BaseHalf boards: the check holds the copper of pours (D167)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	/** Two resistors: GND joins R1.1 and R2.2 through a pour of the top, SIG joins R1.2 and R2.1 by a trace. */
	function layout(thermal = ''): IBaseHalfBoardLayout {
		const reading = readBaseHalfBoard(`{
	"board": 1,
	"outline": { "rect": [20, 10] },
	"holes": [ { "name": "H1", "at": [0, -3.5], "diameter": 1 } ],
	"parts": [
		{ "name": "R1", "footprint": "0603", "at": [-5, 0] },
		{ "name": "R2", "footprint": "0603", "at": [5, 0] }
	],
	"nets": [
		{ "name": "GND", "pins": ["R1.1", "R2.2"] },
		{ "name": "SIG", "pins": ["R1.2", "R2.1"] }
	],
	"pours": [{ "net": "GND", "side": "top"${thermal} }]
}`, testFootprints);
		assert.deepStrictEqual(reading.errors, undefined);
		return layOutBaseHalfBoard(reading.board!);
	}

	/** The pads of a layout by their names. */
	const pad = (laid: IBaseHalfBoardLayout, name: string) => laid.pads.findIndex(one => one.name === name);

	/** A strip above the trace of SIG, with a spoke down to the top of each pad of GND that `spokes` names. */
	function island(spokes: readonly number[], top = 4.5, bottom = 1.5): BaseHalfBoardPolygon {
		const ring: BaseHalfBoardVec2[] = [[-9.5, bottom]];
		for (const x of spokes) {
			ring.push([x - 0.25, bottom], [x - 0.25, 0.47], [x + 0.25, 0.47], [x + 0.25, bottom]);
		}
		ring.push([9.5, bottom], [9.5, top], [-9.5, top]);
		return [ring];
	}

	function copper(laid: IBaseHalfBoardLayout, islands: readonly BaseHalfBoardPolygon[], vias: IBaseHalfBoardCopper['nets'][number]['vias'] = []): IBaseHalfBoardCopper {
		return {
			nets: [{ net: 'SIG', traces: [{ side: 'top', width: 0.2, points: [[-4.175, 0], [4.175, 0]] }], vias }],
			pours: [{ pour: 0, net: 'GND', side: 'top', islands, area: islands.reduce((sum, one) => sum + baseHalfBoardPolygonArea(one), 0), removed: 0, pads: [pad(laid, 'R1.1'), pad(laid, 'R2.2')] }]
		};
	}

	const findings = (laid: IBaseHalfBoardLayout, poured: IBaseHalfBoardCopper) => {
		const check = checkBaseHalfBoard(laid, poured);
		return { findings: check.findings.map(finding => `${finding.kind}: ${finding.message}`), connected: check.nets.map(net => `${net.name} ${net.connected}`) };
	};

	test('a pour that joins its pads by spokes and keeps its distances joins its net and gives no finding', () => {
		const laid = layout();
		assert.deepStrictEqual(findings(laid, copper(laid, [island([-5.825, 5.825])])), { findings: [], connected: ['GND true', 'SIG true'] });
	});

	test('copper of a pour nearer than its own clearance to copper of another net, to the edge, or over a hole is a finding', () => {
		const laid = layout();
		const nearTrace: BaseHalfBoardPolygon = [[[-2, 0.5], [2, 0.5], [2, 1.2], [-2, 1.2]]];
		const overHole: BaseHalfBoardPolygon = [[[-1, -4.5], [1, -4.5], [1, -2.5], [-1, -2.5]]];
		assert.deepStrictEqual(findings(laid, copper(laid, [island([-5.825, 5.825], 4.8), nearTrace, overHole])).findings, [
			'clear: A trace of the net "SIG" is 0.4 mm from the pour of the net "GND" on the top; the least gap is 0.5 mm.',
			'inside: The pour of the net "GND" is 0.2 mm from the board\'s edge; the least distance is 0.5 mm.',
			'inside: The pour of the net "GND" lies over the hole "H1".'
		]);
	});

	test('copper of another net that lies wholly within a pour touches it, and a pour that touches a pad of another net is found', () => {
		const laid = layout();
		const via = { at: [0, 3] as const, pad: 0.6, drill: 0.3 };
		assert.deepStrictEqual(findings(laid, copper(laid, [island([-5.825, 5.825])], [via])).findings, [
			'clear: A via of the net "SIG" touches the pour of the net "GND" on the top.'
		]);
		// A spoke laid down onto a pad of SIG.
		assert.deepStrictEqual(findings(laid, copper(laid, [island([-5.825, 5.825, -4.175])])).findings, [
			'clear: The pad R1.2 touches the pour of the net "GND" on the top.'
		]);
	});

	test('a pad of the pour\'s net that lies in it and that no spoke reaches is said of the pour, and is no finding: whether its net is in one piece is what connected says', () => {
		const laid = layout();
		const unreached = (poured: IBaseHalfBoardCopper) => checkBaseHalfBoard(laid, poured).pours?.map(pads => pads.map(pad => laid.pads[pad].name));
		// Here no trace joins R2.2, so its net is in two pieces: a finding of connected, as for any net.
		assert.deepStrictEqual({ ...findings(laid, copper(laid, [island([-5.825])])), unreached: unreached(copper(laid, [island([-5.825])])) }, {
			findings: ['connected: The net "GND" is in 2 pieces that no copper joins: R1.1 | R2.2.'],
			connected: ['GND false', 'SIG true'],
			unreached: [['R2.2']]
		});
		// A trace of GND joins the two pads below the trace of SIG: the board is right, and the pour still does not reach R2.2.
		const joined: IBaseHalfBoardCopper = { ...copper(laid, [island([-5.825])]), nets: [...copper(laid, []).nets, { net: 'GND', traces: [{ side: 'top', width: 0.2, points: [[-5.825, 0], [-5.825, -2], [5.825, -2], [5.825, 0]] }], vias: [] }] };
		assert.deepStrictEqual({ ...findings(laid, joined), unreached: unreached(joined) }, { findings: [], connected: ['GND true', 'SIG true'], unreached: [['R2.2']] });
		// A pour that reaches all its pads leaves none, and a board without pours has nothing of pours in its check.
		assert.deepStrictEqual([unreached(copper(laid, [island([-5.825, 5.825])])), Object.hasOwn(checkBaseHalfBoard(laid, { nets: [] }), 'pours')], [[[]], false]);
	});

	test('the polygon of a circle holds it, lies within 0.002 mm of it, and has its corners at the same angles for every circle of its radius', () => {
		const corners = baseHalfBoardCircleCorners([3, -2], 0.75);
		const reach = corners.map(corner => Math.hypot(corner[0] - 3, corner[1] + 2));
		const sides = corners.map((corner, index) => {
			const next = corners[(index + 1) % corners.length];
			return Math.hypot((corner[0] + next[0]) / 2 - 3, (corner[1] + next[1]) / 2 + 2);
		});
		const other = baseHalfBoardCircleCorners([-1, 4], 0.75).map(corner => [corner[0] + 4, corner[1] - 6]);
		assert.deepStrictEqual({
			count: corners.length % 4,
			outside: Math.min(...sides) >= 0.75 * (1 - 1e-12),
			within: Math.max(...reach) <= 0.75 + BASEHALF_BOARD_ARC_OUTSIDE + 1e-12,
			sameAngles: other.every((corner, index) => Math.abs(corner[0] - corners[index][0]) < 1e-9 && Math.abs(corner[1] - corners[index][1]) < 1e-9)
		}, { count: 0, outside: true, within: true, sameAngles: true });
	});

	test('a polygon with holes is one ring with its holes joined to its outline by cuts of no width, as KiCad keeps a fill, and an island in a hole lies deeper', () => {
		const square = (x: number, y: number, side: number, turn: 1 | -1): BaseHalfBoardVec2[] => turn === 1
			? [[x, y], [x + side, y], [x + side, y + side], [x, y + side]]
			: [[x, y], [x, y + side], [x + side, y + side], [x + side, y]];
		const polygon: BaseHalfBoardPolygon = [square(0, 0, 10, 1), square(2, 2, 2, -1), square(6, 5, 3, -1)];
		const ring = baseHalfBoardJoinedRing(polygon);
		const probes: BaseHalfBoardVec2[] = [[1, 1], [3, 3], [7, 6], [5, 5.5], [9.5, 9.5], [7.5, 2]];
		assert.deepStrictEqual({
			area: [baseHalfBoardRingArea(ring), baseHalfBoardPolygonArea(polygon)],
			probes: probes.map(point => [isInBaseHalfBoardPolygon(point, ring), isInBaseHalfBoardPolygonWithHoles(point, polygon)]),
			depths: baseHalfBoardPolygonDepths([polygon, [square(2.5, 2.5, 1, 1)], [square(11, 0, 1, 1)]])
		}, {
			area: [100 - 4 - 9, 100 - 4 - 9],
			probes: [[true, true], [false, false], [false, false], [true, true], [true, true], [true, true]],
			depths: [0, 1, 0]
		});
	});
});
