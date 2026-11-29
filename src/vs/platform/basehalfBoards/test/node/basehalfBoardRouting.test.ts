/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfBoardBuild, IBaseHalfBoardEngine, buildBaseHalfBoard } from '../../common/basehalfBoardEngine.js';
import { IBaseHalfBoardShape, baseHalfBoardShapeGap } from '../../common/basehalfBoardGeometry.js';
import { baseHalfBoardPadShape } from '../../common/basehalfBoardLayout.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { IBaseHalfBoardReport, baseHalfBoardReport } from '../../common/basehalfBoardReport.js';
import { writeBaseHalfBoardCopper } from '../../common/basehalfBoardCopper.js';
import { loadBaseHalfBoardEngine } from '../../node/basehalfBoardEngineLoader.js';
import { boardWithPartsOnEachOther, measuredBoard } from '../common/basehalfBoardTestBoards.js';
import { CONVEYOR_BOARD, CONVEYOR_FIRST_BOARD, conveyorWithCrystalAndHeader } from '../common/basehalfBoardTestConveyor.js';

/**
 * The router held to the board's rules, with the engine's libraries loaded
 * (docs/specs/boards.md, "Drawing the copper"; acceptance criteria 43 to 48;
 * D188): the conveyor's boards whose checks refused the router's copper,
 * nets routed past each kind of footprint, a crystal of four pads and a
 * header of two rows, the same copper whatever was routed before, and the
 * time of a check.
 */

/** A footprint file of one pad that is a trapezoid: a polygon, 2 mm wide at its foot and 1.2 mm at its head, 0.8 mm high. */
const TRAPEZOID = `(footprint "test_trapezoid"
	(version 20260206)
	(generator "pcbnew")
	(layer "F.Cu")
	(pad "1" smd trapezoid
		(at 0 0)
		(size 2 0.8)
		(rect_delta 0 0.4)
		(layers "F.Cu" "F.Mask" "F.Paste")
	)
)
`;

suite('BaseHalf boards: the router held to the rules, with the engine (D188)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(240000);

	let engine: IBaseHalfBoardEngine;

	suiteSetup(async () => {
		engine = await loadBaseHalfBoardEngine();
	});

	function build(text: string, files: Readonly<Record<string, string>> = {}): IBaseHalfBoardBuild {
		const reading = readBaseHalfBoard(text, name => engine.footprint(name), { path: 'main.board.json', texts: new Map(Object.entries(files)) });
		assert.deepStrictEqual(reading.errors, undefined);
		return buildBaseHalfBoard(reading.board!, engine, { now: () => performance.now() });
	}

	/** What the check finds of the copper the router drew: a gap, a short, a trace too narrow, or copper too near the edge or a hole. */
	function ofTheRouter(report: IBaseHalfBoardReport): string[] {
		return report.findings.filter(finding => finding.kind === 'routed' || ((finding.kind === 'clear' || finding.kind === 'wide' || finding.kind === 'inside') && /\b(a|A) (trace|via) of the net\b|hole of a via/.test(finding.message))).map(finding => finding.message);
	}

	/** Each net's traces, each as wide as its net asks or wider. */
	function asWideAsAsked(built: IBaseHalfBoardBuild): string[] {
		const widths = new Map(built.layout.nets.map(net => [net.name, net.width]));
		return built.copper.nets.flatMap(net => net.traces.filter(trace => trace.width < (widths.get(net.net) ?? 0) - 1e-9).map(trace => `${net.net} ${trace.width}`));
	}

	test('criterion 43: the conveyor\'s board as its agent left it is ok, each net as wide as it asks, and its copper is what its file gives', () => {
		const built = build(CONVEYOR_BOARD);
		const report = baseHalfBoardReport(built);
		assert.deepStrictEqual([report.ok, report.findings, asWideAsAsked(built), report.vias, report.copperLength], [true, [], [], 23, 703.811]);
		assert.strictEqual(writeBaseHalfBoardCopper(build(CONVEYOR_BOARD).copper), writeBaseHalfBoardCopper(built.copper));
	});

	test('criterion 43: with its crystal of four pads and its 2×3 header put back, which the router drew copper through and too near, the board is ok', () => {
		const built = build(conveyorWithCrystalAndHeader());
		const report = baseHalfBoardReport(built);
		// Before D188 the check found the pad U1.PB2 touched by a trace of IN1 and the pad Y1.4 0.079 mm from a trace of XTAL1.
		assert.deepStrictEqual([report.ok, ofTheRouter(report), report.findings, asWideAsAsked(built)], [true, [], [], []]);
		// The pins of the crystal and of the header are joined, each to its own net.
		assert.deepStrictEqual(report.connected.filter(net => ['XTAL1', 'XTAL2', 'MISO', 'MOSI', 'SCK', 'RESET'].includes(net.net)).map(net => net.connected), [true, true, true, true, true, true]);
	});

	test('criterion 43: the conveyor\'s first board, with rules of 0.2 mm, has no finding in the router\'s copper where the check had 13', () => {
		const built = build(CONVEYOR_FIRST_BOARD);
		const report = baseHalfBoardReport(built);
		assert.deepStrictEqual([ofTheRouter(report), asWideAsAsked(built), report.ok], [[], [], true]);
	});

	test('criterion 44: a net routed past a footprint of each kind keeps the least gap from its pads, and passes at it where the room is the least it needs', () => {
		// Each board is just high enough that the net cannot go round the two walls on its side: it passes between them.
		const kinds: readonly { readonly kind: string; readonly half: number; readonly side?: 'bottom'; readonly walls: readonly string[]; readonly exact: boolean }[] = [
			// Two rows of rectangular pads: the net passes between the pins 2 and 3 of each row, 0.67 mm apart.
			{ kind: 'two rows of rectangular pads', half: 2.8, walls: ['{ "name": "W1", "footprint": "soic8", "at": [0, 0] }'], exact: true },
			// Round pads with holes, 0.54 mm apart: the trace and its two gaps of 0.16.
			{ kind: 'round pads with holes', half: 2.3, walls: [1.02, -1.02].map((y, index) => `{ "name": "W${index + 1}", "at": [0, ${y}], "footprint": { "pads": [ { "pin": 1, "at": [0, 0], "size": [1.5, 1.5], "round": 0.75, "drill": 1 } ] } }`), exact: true },
			// Pads turned by 30 degrees, whose boxes, which the router keeps clear of, leave 0.552 mm.
			{ kind: 'a part turned by 30 degrees', half: 2.9, walls: [1.3, -1.3].map((y, index) => `{ "name": "W${index + 1}", "footprint": "0603", "at": [0, ${y}], "rotate": 30 }`), exact: false },
			// Pads that are polygons, their straight feet 0.54 mm apart.
			{ kind: 'pads that are polygons', half: 1.7, walls: ['{ "name": "W1", "footprint": "trapezoid.kicad_mod", "at": [0, 0.67] }', '{ "name": "W2", "footprint": "trapezoid.kicad_mod", "at": [0, -0.67], "rotate": 180 }'], exact: true },
			// Pads with rounded corners, on the bottom, where the net is, and on the top, so that it does not go round by vias.
			{ kind: 'pads with rounded corners on the bottom', half: 3.5, side: 'bottom', walls: [1.695, -1.695].flatMap((y, index) => [`{ "name": "W${index + 1}", "footprint": "0805", "at": [0, ${y}], "rotate": 90, "side": "bottom" }`, `{ "name": "V${index + 1}", "footprint": "0805", "at": [0, ${y}], "rotate": 90 }`]), exact: true }
		];
		const found: unknown[] = [];
		for (const { kind, half, side, walls, exact } of kinds) {
			const on = side ? `, "side": "${side}"` : '';
			const built = build(`{
	"board": 1,
	"outline": { "rect": [16, ${2 * half}] },
	"parts": [
		{ "name": "A1", "footprint": "0603", "at": [-6, 0]${on} },
		{ "name": "A2", "footprint": "0603", "at": [6, 0]${on} },
		${walls.join(',\n\t\t')}
	],
	"nets": [ { "name": "PAST", "pins": ["A1.2", "A2.1"] } ]
}`, { 'trapezoid.kicad_mod': TRAPEZOID });
			const report = baseHalfBoardReport(built);
			// The nearest the net's copper comes to a pad of the walls.
			const shapes: IBaseHalfBoardShape[] = built.copper.nets.flatMap(net => net.traces.flatMap(trace => trace.points.slice(1).map((point, index) => ({ points: [trace.points[index], point], radius: trace.width / 2 }))));
			const walled = built.layout.pads.filter(pad => /^[WV]\d$/.test(pad.part) && pad.sides.includes(side ?? 'top')).map(baseHalfBoardPadShape);
			const nearest = Math.min(...shapes.flatMap(shape => walled.map(pad => baseHalfBoardShapeGap(shape, pad).gap)));
			// The net goes straight through, between the walls.
			const through = shapes.some(shape => shape.points.some(point => Math.abs(point[0]) < 3)) || shapes.some(shape => Math.sign(shape.points[0][0]) !== Math.sign(shape.points[1][0]) && Math.abs(shape.points[0][1]) < 0.3);
			found.push([kind, report.ok, report.findings.length, report.vias, through, nearest >= 0.15 - 1e-4, exact ? nearest < 0.25 : true]);
		}
		assert.deepStrictEqual(found, kinds.map(({ kind }) => [kind, true, 0, 0, true, true, true]));
	});

	test('criterion 45: a crystal of four pads and a 2×3 header at 2.54 mm, with nets on their pins and nets that pass between their pads where the gaps allow, build ok', () => {
		const built = build(`{
	"board": 1,
	"outline": { "rect": [36, 26] },
	"parts": [
		{ "name": "Y1", "footprint": "crystal4", "at": [-8, 0] },
		{ "name": "C1", "footprint": "0603", "at": [-13, -0.85] },
		{ "name": "C2", "footprint": "0603", "at": [-3, 0.85] },
		{ "name": "T1", "at": [-8, 5], "footprint": { "pads": [ { "pin": 1, "at": [0, 0], "size": [1, 1] } ] } },
		{ "name": "T2", "at": [-8, -5], "footprint": { "pads": [ { "pin": 1, "at": [0, 0], "size": [1, 1] } ] } },
		{ "name": "J1", "footprint": "pinrow6_rows2", "at": [8, 0], "pins": { "MISO": 1, "VCC": 2, "SCK": 3, "MOSI": 4, "RST": 5, "GND": 6 } },
		{ "name": "U1", "footprint": "soic8", "at": [8, -8.5], "rotate": 90 },
		{ "name": "T3", "at": [9.27, 6], "footprint": { "pads": [ { "pin": 1, "at": [0, 0], "size": [1, 1] } ] } },
		{ "name": "T4", "at": [9.27, -3.8], "footprint": { "pads": [ { "pin": 1, "at": [0, 0], "size": [1, 1] } ] } }
	],
	"nets": [
		{ "name": "XTAL1", "pins": ["Y1.1", "C1.2"] },
		{ "name": "XTAL2", "pins": ["Y1.3", "C2.1"] },
		{ "name": "GND", "pins": ["Y1.2", "Y1.4", "C1.1", "C2.2", "J1.GND", "U1.4"] },
		{ "name": "UNDER", "pins": ["T1.1", "T2.1"] },
		{ "name": "MISO", "pins": ["J1.MISO", "U1.1"] },
		{ "name": "SCK", "pins": ["J1.SCK", "U1.2"] },
		{ "name": "MOSI", "pins": ["J1.MOSI", "U1.3"] },
		{ "name": "VCC", "pins": ["J1.VCC", "U1.8"] },
		{ "name": "RST", "pins": ["J1.RST", "U1.5"] },
		{ "name": "BETWEEN", "pins": ["T3.1", "T4.1"] }
	]
}`);
		const report = baseHalfBoardReport(built);
		assert.deepStrictEqual([report.ok, report.findings, report.connected.every(net => net.connected)], [true, [], true]);
		// Where each of the two nets that pass crosses the line through the middle of the crystal and of the header: UNDER between the
		// crystal's pads 1 and 2, which are 0.8 mm apart, and BETWEEN between the header's second and third columns, 1.04 mm apart.
		const crossing = (name: string) => built.copper.nets.find(net => net.net === name)!.traces.flatMap(trace => trace.points.slice(1).flatMap((point, index) => {
			const before = trace.points[index];
			return Math.sign(before[1]) !== Math.sign(point[1]) ? [Number((before[0] + (point[0] - before[0]) * before[1] / (before[1] - point[1])).toFixed(3))] : [];
		}));
		const under = crossing('UNDER'), between = crossing('BETWEEN');
		assert.ok(under.length > 0 && under.every(x => x > -8.4 && x < -7.6), `UNDER crosses at ${under}`);
		assert.ok(between.length > 0 && between.every(x => x > 8.75 && x < 9.79), `BETWEEN crosses at ${between}`);
	});

	test('criterion 47: a board\'s copper is the same, byte for byte, when another board was routed before it in the same process', () => {
		// Before D188 the router took up what it had worked out for the board before: the measured board had 17 vias and
		// 259.959 mm after the board of two parts on each other, where it has 20 and 256.587 alone.
		const alone = writeBaseHalfBoardCopper(build(measuredBoard()).copper);
		build(boardWithPartsOnEachOther());
		const after = build(measuredBoard());
		assert.strictEqual(writeBaseHalfBoardCopper(after.copper), alone);
		assert.deepStrictEqual([baseHalfBoardReport(after).vias, baseHalfBoardReport(after).copperLength], [20, 256.587]);
	});

	test('criterion 48: the copper of the conveyor\'s board with its crystal and its header is drawn in a fraction of the time it took', () => {
		// It took 33.6 s to route on 2026-11-30 on the machine the board was measured on, and 3.9 s with D188.
		const built = build(conveyorWithCrystalAndHeader());
		assert.ok(built.routingTime < 15000, `${Math.round(built.routingTime)} ms`);
	});
});
