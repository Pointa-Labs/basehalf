/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfBoardCopper } from '../../common/basehalfBoardCopper.js';
import { IBaseHalfBoardEngine, IBaseHalfBoardRouting, buildBaseHalfBoard } from '../../common/basehalfBoardEngine.js';
import { IBaseHalfBoard } from '../../common/basehalfBoardFormat.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { baseHalfBoardReport } from '../../common/basehalfBoardReport.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';

/**
 * The build of a board and its report (docs/specs/boards.md, "Building"),
 * with a router that gives the copper a test hands it: what the engine does
 * with a router's answer, whatever router gave it.
 */

/** The operations on polygons of an engine whose test pours no copper. */
function noPours(): never {
	throw new Error('this test pours no copper');
}

suite('BaseHalf boards: the build and its report (D162)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	function board(nets: string): IBaseHalfBoard {
		const reading = readBaseHalfBoard(`{
			"board": 1,
			"outline": { "rect": [20, 10] },
			"parts": [ { "name": "R1", "footprint": "0603", "at": [-5, 0] }, { "name": "R2", "footprint": "0603", "at": [5, 0] } ],
			"nets": [ ${nets} ]
		}`, testFootprints);
		assert.deepStrictEqual(reading.errors, undefined);
		return reading.board!;
	}

	function engine(routing: IBaseHalfBoardRouting | undefined): IBaseHalfBoardEngine {
		return {
			footprint: testFootprints,
			namedFootprint: name => `The test's library gives no reading of "${name}".`,
			chip: () => { throw new Error('this test runs no board'); },
			footprints: () => ({ chips: [], families: [] }),
			route: () => {
				assert.ok(routing, 'a board without a net is not given to the router');
				return routing;
			},
			fabricate: () => [],
			polygons: { union: noPours, difference: noPours, intersection: noPours }
		};
	}

	/** The board's box, and the places of its two parts: each the box around its two pads. */
	const BOX = [-10, -5, 10, 5];
	const PLACES = [{ part: 'R1', side: 'top', box: [-6.225, -0.475, -3.775, 0.475] }, { part: 'R2', side: 'top', box: [3.775, -0.475, 6.225, 0.475] }];

	const joined: IBaseHalfBoardCopper = { nets: [{ net: 'A', traces: [{ side: 'top', width: 0.1, points: [[-4.175, 0], [4.175, 0]] }], vias: [] }] };
	let time = 0;
	const now = () => time += 250;

	test('a board whose nets the copper joins is ok, and its report counts what it has', () => {
		const build = buildBaseHalfBoard(board('{ "name": "A", "pins": ["R1.2", "R2.1"] }'), engine({ copper: joined, finished: true, reason: undefined }), { now });
		assert.strictEqual(build.routingTime, 250);
		assert.deepStrictEqual(baseHalfBoardReport(build), {
			ok: true, parts: 2, nets: 1, vias: 0, copperLength: 8.35, box: BOX, connected: [{ net: 'A', connected: true }],
			unconnected: ['R1.1', 'R2.2'], places: PLACES, findings: []
		});
	});

	test('a trace the router drew narrower than its net asks is widened before it is held to the rules and drawn', () => {
		const build = buildBaseHalfBoard(board('{ "name": "A", "pins": ["R1.2", "R2.1"], "width": 0.4 }'), engine({ copper: joined, finished: true, reason: undefined }), { now });
		// What is drawn is as wide as its net asks (Boards, "Drawing the copper", D188).
		assert.deepStrictEqual([build.routing.copper.nets[0].traces[0].width, build.copper.nets[0].traces[0].width], [0.4, 0.4]);
		assert.deepStrictEqual(build.check.findings, []);
		// The copper of the top as it was checked: the pads, and the trace 0.4 wide.
		assert.deepStrictEqual(build.check.extents.top, { min: [-6.225, -0.475], max: [6.225, 0.475] });
	});

	test('a board whose copper was not drawn to the end is not ok, and its report says why', () => {
		const build = buildBaseHalfBoard(board('{ "name": "A", "pins": ["R1.2", "R2.1"] }'), engine({ copper: { nets: [] }, finished: false, reason: 'The copper was not drawn within 60 seconds.' }), { now });
		const report = baseHalfBoardReport(build);
		assert.deepStrictEqual([report.ok, report.routing, report.connected], [false, 'The copper was not drawn within 60 seconds.', [{ net: 'A', connected: false, pieces: [['R1.2'], ['R2.1']] }]]);
		assert.deepStrictEqual(report.findings.map(finding => [finding.kind, finding.nets, finding.at]), [['connected', ['A'], [4.175, 0]]]);
		// Copper that joins every net does not make a board ok whose drawing did not finish.
		assert.strictEqual(baseHalfBoardReport(buildBaseHalfBoard(board('{ "name": "A", "pins": ["R1.2", "R2.1"] }'), engine({ copper: joined, finished: false, reason: 'The router found no path for the net "B".' }), { now })).ok, false);
	});

	test('a pin that is left open on purpose is not listed as unconnected, a part that is not placed says so, and neither changes ok', () => {
		const reading = readBaseHalfBoard(`{
			"board": 1,
			"outline": { "rect": [20, 10], "center": [1, 2] },
			"parts": [ { "name": "U1", "footprint": "sot223", "at": [-3, 2], "rotate": 90, "pins": { "GND": 1, "TAB": 4 } }, { "name": "TP1", "footprint": "0603", "at": [6, 2], "side": "bottom", "place": false } ],
			"open": ["U1.TAB", "TP1.2"]
		}`, testFootprints);
		const report = baseHalfBoardReport(buildBaseHalfBoard(reading.board!, engine(undefined), { now }));
		assert.deepStrictEqual([report.ok, report.box, report.unconnected], [true, [-9, -3, 11, 7], ['U1.GND', 'U1.2', 'U1.3', 'TP1.1']]);
		// The regulator's pads reach 4.15 to each side and 3.05 up and down; turned by a quarter, its place is 6.1 wide and 8.3 high about [-3, 2].
		assert.deepStrictEqual(report.places, [{ part: 'U1', side: 'top', box: [-6.05, -2.15, 0.05, 6.15] }, { part: 'TP1', side: 'bottom', box: [4.775, 1.525, 7.225, 2.475], placed: false }]);
	});

	test('a board without a net has no copper to draw and is ok', () => {
		assert.deepStrictEqual(baseHalfBoardReport(buildBaseHalfBoard(board(''), engine(undefined), { now })), {
			ok: true, parts: 2, nets: 0, vias: 0, copperLength: 0, box: BOX, connected: [], unconnected: ['R1.1', 'R1.2', 'R2.1', 'R2.2'], places: PLACES, findings: []
		});
	});
});
