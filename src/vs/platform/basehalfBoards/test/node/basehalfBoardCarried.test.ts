/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from '../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfBoardCopper, baseHalfBoardCopperLength, writeBaseHalfBoardCopper } from '../../common/basehalfBoardCopper.js';
import { IBaseHalfBoardBuild, IBaseHalfBoardEngine, IBaseHalfBoardRouteOptions, buildBaseHalfBoard } from '../../common/basehalfBoardEngine.js';
import { BASEHALF_BOARD_FANOUT_REACH } from '../../common/basehalfBoardFanout.js';
import { IBaseHalfBoard } from '../../common/basehalfBoardFormat.js';
import { writeBaseHalfBoardKicadBoard } from '../../common/basehalfBoardKicadBoard.js';
import { baseHalfBoardInsideGap, baseHalfBoardRoundedRect, baseHalfBoardShapeGap } from '../../common/basehalfBoardGeometry.js';
import { IBaseHalfBoardLayout, baseHalfBoardPadShape } from '../../common/basehalfBoardLayout.js';
import { BaseHalfBoardPolygonSides, isInBaseHalfBoardRegion } from '../../common/basehalfBoardPolygons.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { IBaseHalfBoardReport, baseHalfBoardReport } from '../../common/basehalfBoardReport.js';
import { baseHalfBoardSexpAtoms, baseHalfBoardSexpList, baseHalfBoardSexpLists, readBaseHalfBoardSexp } from '../../common/basehalfBoardSexp.js';
import { runBaseHalfBoardCommand } from '../../node/basehalfBoardCommand.js';
import { loadBaseHalfBoardEngine } from '../../node/basehalfBoardEngineLoader.js';
import { TRIAL_USB_C, trialBoard } from '../common/basehalfBoardTestPours.js';
import { SENSOR_SIZES, sensorBoard } from '../common/basehalfBoardTestSensor.js';

/**
 * A net carried by its pour, with the engine's libraries (docs/specs/
 * boards.md, "A net carried by its pour", D177; acceptance criteria 36 to
 * 40): a board written by hand whose GND a pour of the bottom carries, its
 * vias against every rule and what the router is told of them; a pad with no
 * place for a via; a pad of the bottom that the pour does not reach, joined
 * after the pours; a plane that a slot of another net cuts in two; and the
 * trial boards of D166 and D175 through the command, with GND carried.
 */
suite('BaseHalf boards: a net carried by its pour, with the engine (D177)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(240000);

	let engine: IBaseHalfBoardEngine;

	suiteSetup(async () => {
		engine = await loadBaseHalfBoardEngine();
	});

	function read(text: string): IBaseHalfBoard {
		const reading = readBaseHalfBoard(text, name => engine.footprint(name));
		assert.deepStrictEqual(reading.errors, undefined);
		return reading.board!;
	}

	/** A build whose router is the engine's, with what it is told kept, or one whose copper the test writes in its place. */
	function build(text: string, copper?: IBaseHalfBoardCopper): { readonly built: IBaseHalfBoardBuild; readonly told: IBaseHalfBoardRouteOptions[] } {
		const told: IBaseHalfBoardRouteOptions[] = [];
		const route = (layout: IBaseHalfBoardLayout, options: IBaseHalfBoardRouteOptions) => {
			told.push(options);
			return copper ? { copper, finished: true, reason: undefined } : engine.route(layout, options);
		};
		return { built: buildBaseHalfBoard(read(text), { ...engine, route }, { now: () => performance.now() }), told };
	}

	const padOf = (built: IBaseHalfBoardBuild, name: string) => built.layout.pads.findIndex(pad => pad.name === name);
	const names = (built: IBaseHalfBoardBuild, pads: readonly number[]) => pads.map(pad => built.layout.pads[pad].name);

	/**
	 * A chip, a capacitor, and a header on the top, and a resistor on the
	 * bottom; GND is on a pin of each, and a pour of the bottom carries it.
	 */
	const handBoard = (pours = '[{ "net": "GND", "side": "bottom", "carries": true }]') => `{
	"board": 1,
	"outline": { "rect": [30, 20] },
	"parts": [
		{ "name": "U1", "footprint": "soic8", "at": [0, 2], "pins": { "IN": 1, "GND": 4, "OUT": 5, "VCC": 8 } },
		{ "name": "C1", "footprint": "0603", "at": [6, 2], "rotate": 90 },
		{ "name": "J1", "footprint": "pinrow3", "at": [-9, -5] },
		{ "name": "R1", "footprint": "0603", "at": [8, -5], "side": "bottom" }
	],
	"nets": [
		{ "name": "GND", "pins": ["U1.GND", "C1.2", "J1.1", "R1.2"] },
		{ "name": "VCC", "pins": ["U1.VCC", "C1.1", "J1.3"] },
		{ "name": "IN", "pins": ["U1.IN", "J1.2"] },
		{ "name": "OUT", "pins": ["U1.OUT", "R1.1"] }
	],
	"open": ["U1.2", "U1.3", "U1.6", "U1.7"],
	"pours": ${pours}
}`;

	test('the router leaves the carried net out; each pad of it without a hole on the top gets a via beside it that keeps every rule, the pad with a hole and the pad of the bottom none, and the board is ok', () => {
		const { built, told } = build(handBoard());
		const { layout, copper } = built;
		const report = baseHalfBoardReport(built);
		const { clearance, edge, holeGap } = layout.rules;
		const fanout = built.fanout ?? [];
		const holes = [
			...layout.pads.filter(pad => pad.drill).map(pad => baseHalfBoardRoundedRect(pad.at, pad.drill!, Math.min(...pad.drill!) / 2, pad.rotate)),
			...copper.nets.flatMap(net => net.vias.map(via => ({ points: [via.at], radius: via.drill / 2 })))
		];
		const least = (via: { readonly at: readonly [number, number] }) => ({
			pad: Math.min(...layout.pads.map(pad => baseHalfBoardShapeGap({ points: [via.at], radius: 0.3 }, baseHalfBoardPadShape(pad)).gap)),
			hole: Math.min(...holes.filter(hole => hole.points[0] !== via.at).map(hole => baseHalfBoardShapeGap({ points: [via.at], radius: 0.15 }, hole).gap)),
			edge: baseHalfBoardInsideGap({ points: [via.at], radius: 0.3 }, layout.outline).gap
		});
		// The length of the traces of GND, which are its fanout's alone.
		const length = Number(baseHalfBoardCopperLength({ nets: copper.nets.filter(net => net.net === 'GND') }).toFixed(3));
		assert.deepStrictEqual({
			ok: report.ok, findings: report.findings, carried: report.carried,
			// The router was given the other nets alone, and the fanout: each via on both sides and each trace.
			routed: told.map(options => options.obstacles?.map(obstacle => [obstacle.net, obstacle.side ?? 'both', obstacle.shape.points.length, obstacle.shape.radius])),
			drawnForGnd: built.routing.copper.nets.some(net => net.net === 'GND'),
			fanout: fanout.map(one => [names(built, [one.pad])[0], one.after, one.trace?.side, one.trace?.width]),
			// Each trace runs from its pad's middle to its via's middle, and is the only copper of GND.
			traces: fanout.every(one => one.trace!.points[0] === layout.pads[one.pad].at && one.trace!.points[1] === one.via!.at),
			gnd: copper.nets.find(net => net.net === 'GND')?.traces.length,
			short: length > 0 && length < 2 * (BASEHALF_BOARD_FANOUT_REACH + 1)
		}, {
			ok: true, findings: [],
			carried: [{ net: 'GND', side: 'bottom', pads: 4, byPour: 2, byVias: 2, vias: 2, length }],
			routed: [[['GND', 'both', 1, 0.3], ['GND', 'top', 2, 0.1], ['GND', 'both', 1, 0.3], ['GND', 'top', 2, 0.1]]],
			drawnForGnd: false,
			fanout: [['U1.GND', false, 'top', 0.2], ['C1.2', false, 'top', 0.2]],
			traces: true,
			gnd: 2,
			short: true
		});
		for (const one of fanout) {
			const gaps = least(one.via!);
			// Each distance is kept 0.01 mm more than the rule asks, and the via lies within the reach of its pad.
			assert.ok(gaps.pad >= clearance + 0.01 - 1e-9 && gaps.hole >= holeGap + 0.01 - 1e-9 && gaps.edge >= edge + 0.01 - 1e-9, JSON.stringify(gaps));
			assert.ok(baseHalfBoardShapeGap({ points: [one.via!.at], radius: 0.3 }, baseHalfBoardPadShape(layout.pads[one.pad])).gap <= BASEHALF_BOARD_FANOUT_REACH);
		}
		// The pads of the bottom pour that it joins: the header's pin with its hole and the resistor's pad of the bottom; in KiCad,
		// every pad keeps its connection to the zone.
		assert.deepStrictEqual([names(built, built.check.carried![0].byPour), unjoinedInKicad(handBoard(), built)], [['J1.1', 'R1.2'], []]);
		// The same file gives the same copper.
		assert.strictEqual(writeBaseHalfBoardCopper(build(handBoard()).built.copper), writeBaseHalfBoardCopper(copper));
	});

	test('the same board with GND routed and poured as before draws its traces of GND, and reports no carried net', () => {
		const { built, told } = build(handBoard('[{ "net": "GND", "side": "bottom" }]'));
		const report = baseHalfBoardReport(built);
		assert.deepStrictEqual([report.ok, Object.hasOwn(report, 'carried'), built.routing.copper.nets.some(net => net.net === 'GND'), told[0].obstacles], [true, false, true, undefined]);
	});

	test('a pad whose neighbours leave no place for its via within the reach is in noRoom and alone, and its net is not connected', () => {
		// Pads of no net about F.1 on every side, which leave a slit too narrow for a trace and no room for a via within 3 mm.
		const frame = [
			'{ "pin": 2, "at": [0, 2.575], "size": [9, 3.85] }', '{ "pin": 2, "at": [0, -2.575], "size": [9, 3.85] }', '{ "pin": 2, "at": [-2.575, 0], "size": [3.85, 1.3] }',
			'{ "pin": 2, "at": [2.575, 0.425], "size": [3.85, 0.45] }', '{ "pin": 2, "at": [2.575, -0.425], "size": [3.85, 0.45] }'
		];
		const { built } = build(`{
	"board": 1,
	"outline": { "rect": [30, 20] },
	"parts": [
		{ "name": "F", "at": [-7, 0], "footprint": { "pads": [ { "pin": 1, "at": [0, 0], "size": [0.5, 0.5] }, ${frame.join(', ')} ] } },
		{ "name": "G", "footprint": "0603", "at": [6, 0] },
		{ "name": "H", "footprint": "0603", "at": [6, -5] }
	],
	"nets": [
		{ "name": "GND", "pins": ["F.1", "G.1", "H.1"] },
		{ "name": "SIG", "pins": ["G.2", "H.2"] }
	],
	"open": ["F.2"],
	"pours": [{ "net": "GND", "side": "bottom", "carries": true }]
}`);
		const report = baseHalfBoardReport(built);
		assert.deepStrictEqual({
			ok: report.ok,
			carried: report.carried?.map(one => ({ ...one, length: undefined })),
			connected: report.connected[0],
			// It was looked for before routing and again after the pours.
			fanout: (built.fanout ?? []).map(one => [names(built, [one.pad])[0], one.via !== undefined, one.after])
		}, {
			ok: false,
			carried: [{ net: 'GND', side: 'bottom', pads: 3, byPour: 0, byVias: 2, vias: 2, length: undefined, noRoom: ['F.1'], alone: ['F.1'] }],
			connected: { net: 'GND', connected: false, pieces: [['F.1'], ['G.1', 'H.1']] },
			fanout: [['F.1', false, true], ['G.1', true, false], ['H.1', true, false]]
		});
	});

	/** The pads that have no connection to the zones in the KiCad board of a build, by their parts' names and their numbers. */
	function unjoinedInKicad(text: string, built: IBaseHalfBoardBuild): string[] {
		const board = readBaseHalfBoardSexp(writeBaseHalfBoardKicadBoard(read(text), built.layout, built.copper, built.check.joined)).value!;
		return baseHalfBoardSexpLists(board, 'footprint').flatMap(footprint => baseHalfBoardSexpLists(footprint, 'pad').filter(pad => baseHalfBoardSexpList(pad, 'zone_connect')).map(pad =>
			`${baseHalfBoardSexpAtoms(baseHalfBoardSexpLists(footprint, 'property').find(property => baseHalfBoardSexpAtoms(property)[0].atom === 'Reference')!)[1].atom}.${baseHalfBoardSexpAtoms(pad)[0].atom}`));
	}

	test('a pad of the pour\'s side that the pour does not reach gets its via after the pours, in an island of the pour, and is joined; in KiCad it has no connection to the zone', () => {
		// K stands on the bottom: pads of no net close about K.1 on three sides leave the pour no room to reach it, and a trace room to leave it.
		const text = `{
	"board": 1,
	"outline": { "rect": [30, 20] },
	"parts": [
		{ "name": "K", "at": [0, 0], "side": "bottom", "footprint": { "pads": [
			{ "pin": 1, "at": [0, 0], "size": [0.5, 0.5] },
			{ "pin": 2, "at": [0.25, 0.9], "size": [2.5, 0.6] }, { "pin": 2, "at": [0.25, -0.9], "size": [2.5, 0.6] }, { "pin": 2, "at": [-0.9, 0], "size": [0.6, 2.4] } ] } },
		{ "name": "G", "footprint": "0603", "at": [8, 4] }
	],
	"nets": [
		{ "name": "GND", "pins": ["K.1", "G.1"] }
	],
	"open": ["K.2", "G.2"],
	"pours": [{ "net": "GND", "side": "bottom", "carries": true }]
}`;
		const { built } = build(text);
		const report = baseHalfBoardReport(built);
		const after = (built.fanout ?? []).find(one => one.after)!;
		const bottom = built.copper.pours![0];
		assert.deepStrictEqual({
			ok: report.ok, findings: report.findings, carried: report.carried?.map(one => ({ ...one, length: undefined })),
			unreached: report.pours?.[0].unreached,
			after: [names(built, [after.pad])[0], after.trace?.side, isInBaseHalfBoardRegion(after.via!.at, bottom.islands)]
		}, {
			ok: true, findings: [],
			carried: [{ net: 'GND', side: 'bottom', pads: 2, byPour: 0, byVias: 2, vias: 2, length: undefined }],
			// The plane does not reach the pad itself: its via joins it.
			unreached: undefined,
			after: ['K.1', 'bottom', true]
		});
		// The pour does not touch the pad, which does not lie in it either, and KiCad's own fill is told to leave it as BaseHalf's does.
		const shape = baseHalfBoardPadShape(built.layout.pads[padOf(built, 'K.1')]);
		assert.ok(bottom.islands.every(island => (new BaseHalfBoardPolygonSides(island).gap(shape, 1)?.gap ?? Infinity) > 0));
		assert.deepStrictEqual([bottom.pads, unjoinedInKicad(text, built)], [[], ['K.1']]);
	});

	test('a plane that a slot of another net cuts in two: the net is not connected, and the island cut off is apart with its pads', () => {
		// The slot: a trace of SIG on the bottom from edge to edge, too near the edge at each end for the pour to pass.
		const slot: IBaseHalfBoardCopper = { nets: [{ net: 'SIG', traces: [{ side: 'bottom', width: 0.2, points: [[-14.5, 0], [14.5, 0]] }], vias: [] }] };
		const text = `{
	"board": 1,
	"outline": { "rect": [30, 20] },
	"parts": [
		{ "name": "A", "at": [-13, 0], "footprint": { "pads": [ { "pin": 1, "at": [0, 0], "size": [1, 1], "round": 0.5, "drill": 0.5 } ] } },
		{ "name": "B", "at": [13, 0], "footprint": { "pads": [ { "pin": 1, "at": [0, 0], "size": [1, 1], "round": 0.5, "drill": 0.5 } ] } },
		{ "name": "G1", "at": [0, 5], "footprint": { "pads": [ { "pin": 1, "at": [0, 0], "size": [1, 1] } ] } },
		{ "name": "G2", "at": [0, -5], "footprint": { "pads": [ { "pin": 1, "at": [0, 0], "size": [1, 1] } ] } }
	],
	"nets": [
		{ "name": "SIG", "pins": ["A.1", "B.1"] },
		{ "name": "GND", "pins": ["G1.1", "G2.1"] }
	],
	"pours": [{ "net": "GND", "side": "bottom", "carries": true }]
}`;
		const { built } = build(text, slot);
		const report = baseHalfBoardReport(built);
		const carried = report.carried![0];
		assert.deepStrictEqual({
			ok: report.ok, islands: report.pours?.[0].islands, connected: report.connected[1],
			apart: carried.apart?.map(island => [island.pads, island.box[3] < 0, island.area > 100]),
			alone: carried.alone, byVias: carried.byVias
		}, {
			ok: false, islands: 2, connected: { net: 'GND', connected: false, pieces: [['G1.1'], ['G2.1']] },
			// Of two pieces of as many pads, the one of the earlier pad is the rest of the net: the island below the slot is apart.
			apart: [[['G2.1'], true, true]],
			alone: undefined, byVias: 2
		});
	});

	test('a via that traces of another net cut off from the plane, in an island apart, gets its place in the plane after the pours, and its pad is joined (D188)', () => {
		// A ring of SIG on the bottom, 3 mm square about [1, -5], encloses the place where the via of G2 goes before routing: the pour
		// within the ring is an island of its own, apart from the rest of the plane. SIG leads from A to the ring and on to B.
		const ring: IBaseHalfBoardCopper = {
			nets: [{
				net: 'SIG', vias: [], traces: [
					{ side: 'bottom', width: 0.2, points: [[-13, 0], [-0.5, -3.5]] },
					{ side: 'bottom', width: 0.2, points: [[-0.5, -3.5], [-0.5, -6.5], [2.5, -6.5], [2.5, -3.5], [-0.5, -3.5]] },
					{ side: 'bottom', width: 0.2, points: [[2.5, -3.5], [13, 0]] }
				]
			}]
		};
		const text = `{
	"board": 1,
	"outline": { "rect": [30, 20] },
	"parts": [
		{ "name": "A", "at": [-13, 0], "footprint": { "pads": [ { "pin": 1, "at": [0, 0], "size": [1, 1], "round": 0.5, "drill": 0.5 } ] } },
		{ "name": "B", "at": [13, 0], "footprint": { "pads": [ { "pin": 1, "at": [0, 0], "size": [1, 1], "round": 0.5, "drill": 0.5 } ] } },
		{ "name": "G1", "at": [0, 5], "footprint": { "pads": [ { "pin": 1, "at": [0, 0], "size": [1, 1] } ] } },
		{ "name": "G2", "at": [0, -5], "footprint": { "pads": [ { "pin": 1, "at": [0, 0], "size": [1, 1] } ] } }
	],
	"nets": [
		{ "name": "SIG", "pins": ["A.1", "B.1"] },
		{ "name": "GND", "pins": ["G1.1", "G2.1"] }
	],
	"pours": [{ "net": "GND", "side": "bottom", "carries": true }]
}`;
		const { built } = build(text, ring);
		const report = baseHalfBoardReport(built);
		const g2 = (built.fanout ?? []).find(one => names(built, [one.pad])[0] === 'G2.1')!;
		assert.deepStrictEqual({
			ok: report.ok, findings: report.findings, carried: report.carried?.map(one => ({ ...one, length: undefined })), islands: report.pours?.[0].islands,
			// The via was laid again after the pours, outside the ring, where the plane is.
			g2: [g2.after, g2.via!.at[0] < -0.5 - 0.1 - 0.3]
		}, {
			ok: true, findings: [], carried: [{ net: 'GND', side: 'bottom', pads: 2, byPour: 0, byVias: 2, vias: 2, length: undefined }], islands: 1,
			g2: [true, true]
		});
	});

	suite('through the command', () => {
		let folder: string;

		suiteSetup(async () => {
			folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-carried-'));
			await fs.mkdir(join(folder, 'parts'));
			await fs.writeFile(join(folder, 'parts', 'usb_c.kicad_mod'), TRIAL_USB_C);
			await fs.writeFile(join(folder, 'trial.board.json'), trialBoard('[{ "net": "GND", "side": "bottom", "carries": true }]'));
			await fs.writeFile(join(folder, 'sensor.board.json'), sensorBoard('[{ "net": "GND", "side": "bottom", "carries": true }, { "net": "GND", "side": "top" }]'));
			await fs.writeFile(join(folder, 'sizes.world.json'), SENSOR_SIZES);
		});

		suiteTeardown(async () => {
			await fs.rm(folder, { recursive: true, force: true });
		});

		const run = async (request: object) => runBaseHalfBoardCommand(JSON.stringify(request), folder);

		// Each board with GND carried by a pour of the bottom: what the router drew, and how GND is joined. With GND routed,
		// the router drew 12 vias and 229.135 mm for the trial board, and 31 vias and 474.723 mm for the sensor. The router's
		// copper was 1 via and 109.383 mm, and 18 vias and 318.016 mm, in a process that had routed other boards before, whose
		// work the router took up again; with its store emptied before each turn, and each net drawn at its width in a turn of
		// its own, a board's copper is its file's alone, the same as in a process of its own (D188).
		const boards = [
			['trial', { vias: 3, copperLength: 121.862 }, { net: 'GND', side: 'bottom', pads: 15, byPour: 5, byVias: 10, vias: 10, length: 9.55 }],
			['sensor', { vias: 20, copperLength: 311.136 }, { net: 'GND', side: 'bottom', pads: 23, byPour: 3, byVias: 20, vias: 20, length: 20.05 }]
		] as const;
		for (const [name, routed, carried] of boards) {
			test(`the ${name} board with GND carried by a pour of the bottom is ok, is pictured, and goes out to a factory and to KiCad with its fanout as copper of GND`, async () => {
				const check = await run({ check: `${name}.board.json` });
				const report = check.output as IBaseHalfBoardReport;
				const picture = await run({ picture: `${name}.board.json`, out: `${name}.png`, side: 'bottom' });
				const fab = await run({ export: `${name}.board.json`, out: `${name}-fab` });
				const kicad = await run({ export: `${name}.board.json`, out: `${name}-kicad/${name}.kicad_pcb` });
				const board = readBaseHalfBoardSexp(await fs.readFile(join(folder, `${name}-kicad`, `${name}.kicad_pcb`), 'utf8')).value!;
				const gnd = baseHalfBoardSexpAtoms(baseHalfBoardSexpLists(board, 'net').find(net => baseHalfBoardSexpAtoms(net)[1]?.atom === 'GND')!)[0].atom;
				const ofGnd = (head: string) => baseHalfBoardSexpLists(board, head).filter(item => baseHalfBoardSexpAtoms(baseHalfBoardSexpList(item, 'net')!)[0].atom === gnd).length;
				assert.deepStrictEqual({
					exit: [check.exitCode, picture.exitCode, fab.exitCode, kicad.exitCode],
					ok: report.ok, findings: report.findings,
					routed: { vias: report.vias, copperLength: report.copperLength },
					carried: report.carried,
					// KiCad's board has the vias and traces of the fanout as copper of GND, and the zone of the plane on the bottom.
					kicad: { vias: ofGnd('via'), segments: ofGnd('segment') > 0, zones: baseHalfBoardSexpLists(board, 'zone').length }
				}, {
					exit: [0, 0, 0, 0],
					ok: true, findings: [],
					routed,
					carried: [carried],
					kicad: { vias: carried.vias, segments: true, zones: name === 'sensor' ? 2 : 1 }
				});
			});
		}
	});
});
