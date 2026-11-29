/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { checkBaseHalfBoard } from '../../common/basehalfBoardCheck.js';
import { IBaseHalfBoardCopper, IBaseHalfBoardNetCopper } from '../../common/basehalfBoardCopper.js';
import { IBaseHalfBoardBuild } from '../../common/basehalfBoardEngine.js';
import { IBaseHalfBoardFanout } from '../../common/basehalfBoardFanout.js';
import { BaseHalfBoardVec2 } from '../../common/basehalfBoardFormat.js';
import { baseHalfBoardKicadSideRules, writeBaseHalfBoardKicadBoard, writeBaseHalfBoardKicadRules } from '../../common/basehalfBoardKicadBoard.js';
import { IBaseHalfBoardLayout, layOutBaseHalfBoard } from '../../common/basehalfBoardLayout.js';
import { BaseHalfBoardPolygon, baseHalfBoardPolygonArea } from '../../common/basehalfBoardPolygons.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { baseHalfBoardReport } from '../../common/basehalfBoardReport.js';
import { baseHalfBoardSexpAtoms, baseHalfBoardSexpList, baseHalfBoardSexpLists, readBaseHalfBoardSexp } from '../../common/basehalfBoardSexp.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';

/**
 * A net carried by its pour (docs/specs/boards.md, "A net carried by its
 * pour", D177), without the engine's libraries: what a board file says of a
 * pour that carries its net and its errors, and the check and the report of
 * copper written by hand, a carried net joined through the pour and through
 * vias, a pad left alone, and an island cut off from the rest of the plane.
 */
suite('BaseHalf boards: a net carried by its pour (D177)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	/** Two resistors and a header: GND on R1.1, R2.2, and the header's pin 1, SIG on R1.2, R2.1, and the header's pin 2. */
	function board(pours: string): string {
		return `{
	"board": 1,
	"outline": { "rect": [20, 10] },
	"parts": [
		{ "name": "R1", "footprint": "0603", "at": [-5, 0] },
		{ "name": "R2", "footprint": "0603", "at": [5, 0] },
		{ "name": "J1", "footprint": "pinrow2", "at": [0, -3] }
	],
	"nets": [
		{ "name": "GND", "pins": ["R1.1", "R2.2", "J1.1"], "width": 0.3 },
		{ "name": "SIG", "pins": ["R1.2", "R2.1", "J1.2"] }
	],
	"pours": ${pours}
}`;
	}

	function errors(pours: string) {
		return readBaseHalfBoard(board(pours), testFootprints).errors?.map(error => `${error.path}@${error.line}: ${error.message}`);
	}

	function layout(pours = '[{ "net": "GND", "side": "bottom", "carries": true, "thermal": false }]'): IBaseHalfBoardLayout {
		const reading = readBaseHalfBoard(board(pours), testFootprints);
		assert.deepStrictEqual(reading.errors, undefined);
		return layOutBaseHalfBoard(reading.board!);
	}

	test('a pour carries its net where it says so, on one side of the whole board, with a pour of the net on the other side beside it', () => {
		const read = (pours: string) => readBaseHalfBoard(board(pours), testFootprints).board?.pours?.map(pour => [pour.net, pour.sides.join(' '), pour.carries]);
		assert.deepStrictEqual({
			carried: read('[{ "net": "GND", "side": "bottom", "carries": true }, { "net": "GND", "side": "top" }]'),
			added: read('[{ "net": "GND", "side": "both", "carries": false }, { "net": "SIG", "side": "top", "outline": { "rect": [4, 4] } }]'),
			laid: layout().pours?.map(pour => pour.carries)
		}, {
			carried: [['GND', 'bottom', true], ['GND', 'top', false]],
			added: [['GND', 'top bottom', false], ['SIG', 'top', false]],
			laid: [true]
		});
	});

	test('a pour that carries its net on both sides or within an outline, a net carried twice, a side that carries two nets, and a "carries" that is no true or false are errors of the file at its "carries"', () => {
		assert.deepStrictEqual({
			both: errors('[{ "net": "GND", "side": "both", "carries": true }]'),
			outline: errors('[{ "net": "GND", "side": "bottom", "carries": true, "outline": { "rect": [4, 4] } }]'),
			netTwice: errors('[{ "net": "GND", "side": "bottom", "carries": true }, { "net": "GND", "side": "top", "carries": true }]'),
			sideTwice: errors('[{ "net": "GND", "side": "bottom", "carries": true }, { "net": "SIG", "side": "bottom", "carries": true }]'),
			notBoolean: errors('[{ "net": "GND", "side": "bottom", "carries": "yes" }]')
		}, {
			both: ['pours[0].carries@13: A pour that carries its net covers one side of the whole board, and this one is of both: carry the net on one side and pour it on the other, [{ "net": "GND", "side": "bottom", "carries": true }, { "net": "GND", "side": "top" }].'],
			outline: ['pours[0].carries@13: A pour that carries its net covers one side of the whole board, and this one has an "outline": leave the outline out, or let the pour add copper to the traces of its net without "carries".'],
			netTwice: ['pours[1].carries@13: "GND" is carried by pours[0] already, on the bottom: a net is carried by one pour. Pour it here without "carries".'],
			sideTwice: ['pours[1].carries@13: The bottom carries "GND" by pours[0] already: a side carries one net, whose plane it is.'],
			notBoolean: ['pours[0].carries@13: "carries" is true for a pour that carries its net in place of its traces, or false.']
		});
	});

	const pad = (laid: IBaseHalfBoardLayout, name: string) => laid.pads.findIndex(one => one.name === name);
	const rect = (x1: number, y1: number, x2: number, y2: number): BaseHalfBoardVec2[] => [[x1, y1], [x2, y1], [x2, y2], [x1, y2]];
	/** The hole of the plane about the header's pin of SIG: 0.55 mm from its pad, more than the pour's clearance. */
	const aboutSig = rect(1.27 + 1.3, -3 - 1.3, 1.27 - 1.3, -3 + 1.3);

	/** The fanout of a pad of GND: a via 1.2 mm above the pad's middle, and its trace. */
	function fanout(laid: IBaseHalfBoardLayout, name: string, via = true): IBaseHalfBoardFanout {
		const at = laid.pads[pad(laid, name)].at;
		const place: BaseHalfBoardVec2 = [at[0], at[1] + 1.2];
		return {
			pad: pad(laid, name), net: 'GND', pour: 0, after: false,
			via: via ? { at: place, pad: 0.6, drill: 0.3 } : undefined,
			trace: via ? { side: 'top', width: 0.3, points: [at, place] } : undefined
		};
	}

	/** The copper: SIG on the top, the fanout of GND, and the plane of the bottom as the islands given. */
	function copper(laid: IBaseHalfBoardLayout, fanned: readonly IBaseHalfBoardFanout[], islands: readonly BaseHalfBoardPolygon[]): IBaseHalfBoardCopper {
		const sig: IBaseHalfBoardNetCopper = { net: 'SIG', traces: [{ side: 'top', width: 0.2, points: [[-4.175, 0], [4.175, 0]] }, { side: 'top', width: 0.2, points: [[1.27, -3], [4.175, 0]] }], vias: [] };
		const laidVias = fanned.filter(one => one.via);
		const gnd: IBaseHalfBoardNetCopper = { net: 'GND', traces: laidVias.map(one => one.trace!), vias: laidVias.map(one => one.via!) };
		return {
			nets: [...(laidVias.length > 0 ? [gnd] : []), sig],
			pours: [{ pour: 0, net: 'GND', side: 'bottom', islands, area: islands.reduce((sum, one) => sum + baseHalfBoardPolygonArea(one), 0), removed: 0, pads: [pad(laid, 'J1.1')] }]
		};
	}

	function build(laid: IBaseHalfBoardLayout, fanned: readonly IBaseHalfBoardFanout[], islands: readonly BaseHalfBoardPolygon[]): IBaseHalfBoardBuild {
		const poured = copper(laid, fanned, islands);
		const sig = poured.nets.find(net => net.net === 'SIG')!;
		return { layout: laid, copper: poured, routing: { copper: { nets: [sig] }, finished: true, reason: undefined }, check: checkBaseHalfBoard(laid, poured), routingTime: 0, pourTime: 0, fanout: fanned };
	}

	test('a carried net is connected through its vias and the pour, and the report counts the pads each joins, the fanout\'s vias and their traces, apart from the router\'s', () => {
		const laid = layout();
		const fanned = [fanout(laid, 'R1.1'), fanout(laid, 'R2.2')];
		const built = build(laid, fanned, [[rect(-9.5, -4.5, 9.5, 4.5), aboutSig]]);
		const report = baseHalfBoardReport(built);
		assert.deepStrictEqual({
			ok: report.ok, findings: report.findings, connected: report.connected,
			vias: report.vias, copperLength: report.copperLength, carried: report.carried,
			check: built.check.carried?.map(one => ({ ...one, byPour: one.byPour.map(index => laid.pads[index].name), byVias: one.byVias.map(index => laid.pads[index].name) }))
		}, {
			ok: true, findings: [], connected: [{ net: 'GND', connected: true }, { net: 'SIG', connected: true }],
			// The router's copper is SIG's alone.
			vias: 0, copperLength: Number((8.35 + Math.hypot(2.905, 3)).toFixed(3)),
			carried: [{ net: 'GND', side: 'bottom', pads: 3, byPour: 1, byVias: 2, vias: 2, length: 2.4 }],
			check: [{ copper: 0, byPour: ['J1.1'], byVias: ['R1.1', 'R2.2'], alone: [], apart: [] }]
		});
		// The pours of the report come before what is carried, and the findings after.
		assert.deepStrictEqual(Object.keys(report).slice(Object.keys(report).indexOf('pours'), Object.keys(report).indexOf('pours') + 3), ['pours', 'carried', 'findings']);
	});

	test('a pad that found no place for its via is in noRoom and alone, a piece of its own of its net, and the board is not ok', () => {
		const laid = layout();
		const report = baseHalfBoardReport(build(laid, [fanout(laid, 'R1.1'), fanout(laid, 'R2.2', false)], [[rect(-9.5, -4.5, 9.5, 4.5), aboutSig]]));
		assert.deepStrictEqual({ ok: report.ok, carried: report.carried, connected: report.connected[0], findings: report.findings.map(finding => finding.message) }, {
			ok: false,
			carried: [{ net: 'GND', side: 'bottom', pads: 3, byPour: 1, byVias: 1, vias: 1, length: 1.2, noRoom: ['R2.2'], alone: ['R2.2'] }],
			connected: { net: 'GND', connected: false, pieces: [['R1.1', 'J1.1'], ['R2.2']] },
			findings: ['The net "GND" is in 2 pieces that no copper joins: R1.1, J1.1 | R2.2.']
		});
	});

	test('an island of the plane that the traces of other nets cut off is apart, with its box, its area, and the pads of its piece, and the net is in pieces', () => {
		const laid = layout();
		// The plane cut in two across, as a slot of traces of other nets cuts it: the header and R1 on the left, R2 on the right.
		const left: BaseHalfBoardPolygon = [rect(-9.5, -4.5, 3, 4.5), aboutSig];
		const right: BaseHalfBoardPolygon = [rect(4, -4.5, 9.5, 4.5)];
		const built = build(laid, [fanout(laid, 'R1.1'), fanout(laid, 'R2.2')], [left, right]);
		const report = baseHalfBoardReport(built);
		assert.deepStrictEqual({ ok: report.ok, carried: report.carried, pieces: report.connected[0].pieces, findings: report.findings.map(finding => finding.kind) }, {
			ok: false,
			carried: [{
				net: 'GND', side: 'bottom', pads: 3, byPour: 1, byVias: 2, vias: 2, length: 2.4,
				apart: [{ box: [4, -4.5, 9.5, 4.5], area: 49.5, pads: ['R2.2'] }]
			}],
			pieces: [['R1.1', 'J1.1'], ['R2.2']],
			findings: ['connected']
		});
	});

	test('in KiCad, a pad that no pour touches has no connection to the zones, and a pad with a hole that the pour of one side joins and that of the other leaves has a rule of KiCad\'s for that side', () => {
		const laid = layout('[{ "net": "GND", "side": "bottom", "carries": true, "thermal": false }, { "net": "GND", "side": "top", "thermal": false }]');
		const fanned = [fanout(laid, 'R1.1'), fanout(laid, 'R2.2')];
		const bottom = copper(laid, fanned, [[rect(-9.5, -4.5, 9.5, 4.5), aboutSig]]);
		// The pour of the top: one island about R1.1's via and its pad, 0.5 mm from R1.2, which leaves the header and R2.2.
		const top: BaseHalfBoardPolygon = [rect(-7.5, -0.4, -5.1, 2.2)];
		const poured: IBaseHalfBoardCopper = { ...bottom, pours: [...bottom.pours!, { pour: 1, net: 'GND', side: 'top', islands: [top], area: baseHalfBoardPolygonArea(top), removed: 0, pads: [] }] };
		const check = checkBaseHalfBoard(laid, poured);
		const file = readBaseHalfBoard(board('[{ "net": "GND", "side": "bottom", "carries": true, "thermal": false }, { "net": "GND", "side": "top", "thermal": false }]'), testFootprints).board!;
		const unjoined = baseHalfBoardSexpLists(readBaseHalfBoardSexp(writeBaseHalfBoardKicadBoard(file, laid, poured, check.joined)).value!, 'footprint').flatMap(footprint =>
			baseHalfBoardSexpLists(footprint, 'pad').filter(pad => baseHalfBoardSexpList(pad, 'zone_connect')).map(pad => `${baseHalfBoardSexpAtoms(baseHalfBoardSexpLists(footprint, 'property').find(property => baseHalfBoardSexpAtoms(property)[0].atom === 'Reference')!)[1].atom}.${baseHalfBoardSexpAtoms(pad)[0].atom}`));
		const sides = baseHalfBoardKicadSideRules(laid, poured, check.joined!);
		assert.deepStrictEqual({
			findings: check.findings.map(finding => finding.message),
			joined: check.joined?.map(pads => pads.map(index => laid.pads[index].name)),
			// R2.2 lies in the zone of the top, whose copper does not touch it, and no pour joins it: no connection to the zones.
			unjoined,
			// The header's pin is joined by the plane of the bottom, and the pour of the top leaves it: no connection on the top alone.
			sides,
			rules: writeBaseHalfBoardKicadRules(file, sides)
		}, {
			findings: [],
			joined: [['J1.1'], ['R1.1']],
			unjoined: ['R2.2'],
			sides: [{ part: 'J1', pin: '1', side: 'top' }],
			rules: '(version 1)\n(rule "Width 0.3 mm"\n\t(condition "A.NetClass == \'Width 0.3 mm\'")\n\t(constraint track_width (min 0.3mm)))\n(rule "No zone of F.Cu for J1 1"\n\t(layer "F.Cu")\n\t(condition "A.memberOfFootprint(\'J1\') && A.Pad_Number == \'1\'")\n\t(constraint zone_connection none))\n'
		});
		// Without such a pad and a width of its own, a board has no rules beside its project.
		assert.strictEqual(writeBaseHalfBoardKicadRules(readBaseHalfBoard(board('[]').replace(', "width": 0.3', ''), testFootprints).board!, []), undefined);
	});

	test('a board whose pours carry no net has nothing of it in its check and its report', () => {
		const laid = layout('[{ "net": "GND", "side": "bottom", "thermal": false }]');
		const poured = copper(laid, [fanout(laid, 'R1.1'), fanout(laid, 'R2.2')], [[rect(-9.5, -4.5, 9.5, 4.5), aboutSig]]);
		const built: IBaseHalfBoardBuild = { layout: laid, copper: poured, routing: { copper: poured, finished: true, reason: undefined }, check: checkBaseHalfBoard(laid, poured), routingTime: 0, pourTime: 0 };
		const report = baseHalfBoardReport(built);
		// The vias of GND are the router's here, as every via of a board without a carried net is.
		assert.deepStrictEqual([Object.hasOwn(built.check, 'carried'), Object.hasOwn(report, 'carried'), report.vias, report.ok], [false, false, 2, true]);
	});
});
