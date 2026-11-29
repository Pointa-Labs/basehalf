/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from '../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfBoardCopper, IBaseHalfBoardPourCopper, writeBaseHalfBoardCopper } from '../../common/basehalfBoardCopper.js';
import { IBaseHalfBoardBuild, IBaseHalfBoardEngine, buildBaseHalfBoard } from '../../common/basehalfBoardEngine.js';
import { BaseHalfBoardVec2, IBaseHalfBoard } from '../../common/basehalfBoardFormat.js';
import { baseHalfBoardKicadPoint, writeBaseHalfBoardKicadBoard } from '../../common/basehalfBoardKicadBoard.js';
import { baseHalfBoardPadShape } from '../../common/basehalfBoardLayout.js';
import { BaseHalfBoardPolygonSides, BaseHalfBoardRegion, baseHalfBoardRingArea, isInBaseHalfBoardRegion } from '../../common/basehalfBoardPolygons.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { baseHalfBoardReport } from '../../common/basehalfBoardReport.js';
import { IBaseHalfBoardSexpList, baseHalfBoardSexpAtoms, baseHalfBoardSexpHead, baseHalfBoardSexpList, baseHalfBoardSexpLists, baseHalfBoardSexpNumber, isBaseHalfBoardSexpList, readBaseHalfBoardSexp } from '../../common/basehalfBoardSexp.js';
import { runBaseHalfBoardCommand } from '../../node/basehalfBoardCommand.js';
import { loadBaseHalfBoardEngine } from '../../node/basehalfBoardEngineLoader.js';
import { measuredBoard } from '../common/basehalfBoardTestBoards.js';
import { HAND_BOARD_TOP_AREA, TRIAL_USB_C, handBoard, handCopper, trialBoard } from '../common/basehalfBoardTestPours.js';
import { isCoveredByGerberRegions, readGerber } from './basehalfBoardTestGerber.js';

/**
 * Pours, with the engine's operations on polygons (docs/specs/boards.md,
 * "Pours"; acceptance criteria 21 to 23): the pour of a board written by
 * hand whose copper is written by hand, so that what it makes is known; its
 * files for a factory read back; its KiCad board read back; and through the
 * command as an agent runs it, the trial board of D166 and the measured
 * board with GND poured on both sides.
 */
suite('BaseHalf boards: pours (D167)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let engine: IBaseHalfBoardEngine;

	suiteSetup(async () => {
		engine = await loadBaseHalfBoardEngine();
	});

	function read(text: string): IBaseHalfBoard {
		const reading = readBaseHalfBoard(text, name => engine.footprint(name));
		assert.deepStrictEqual(reading.errors, undefined);
		return reading.board!;
	}

	/** A board built with the copper the test writes in place of the router's. */
	function build(text: string, copper: IBaseHalfBoardCopper = handCopper()): IBaseHalfBoardBuild {
		return buildBaseHalfBoard(read(text), { ...engine, route: () => ({ copper, finished: true, reason: undefined }) }, { now: () => performance.now() });
	}

	const poured = (built: IBaseHalfBoardBuild, side: 'top' | 'bottom', net = 'GND'): IBaseHalfBoardPourCopper => built.copper.pours!.find(pour => pour.side === side && pour.net === net)!;
	const padOf = (built: IBaseHalfBoardBuild, name: string) => built.layout.pads.find(pad => pad.name === name)!;
	/** How far the copper of a pour is from a pad. */
	const gapToPad = (islands: BaseHalfBoardRegion, pad: ReturnType<typeof padOf>) => Math.min(...islands.map(island => new BaseHalfBoardPolygonSides(island).gap(baseHalfBoardPadShape(pad), 5)?.gap ?? Infinity));
	const around = (center: BaseHalfBoardVec2, radius: number, degrees: number): BaseHalfBoardVec2 => [center[0] + radius * Math.cos(degrees * Math.PI / 180), center[1] + radius * Math.sin(degrees * Math.PI / 180)];

	test('a pour of the top has the area worked out by hand, its clearance at every pad of another net and at the hole, and four spokes at each pad of its net', () => {
		const built = build(handBoard('[{ "net": "GND", "side": "top" }]'));
		const top = poured(built, 'top');
		const report = baseHalfBoardReport(built);
		const gaps = ['A.1', 'B.1'].map(name => gapToPad(top.islands, padOf(built, name)));
		const holeGap = Math.min(...top.islands.map(island => new BaseHalfBoardPolygonSides(island).gap({ points: [[10, -6]], radius: 1 }, 5)?.gap ?? Infinity));
		const g = padOf(built, 'G.1');
		assert.deepStrictEqual({
			ok: report.ok,
			pours: report.pours,
			nearHand: Math.abs(top.area - HAND_BOARD_TOP_AREA) < 0.02,
			joins: top.pads.map(index => built.layout.pads[index].name),
			// The pour keeps its clearance, and is outside it by no more than a round thing's polygon is.
			gaps: gaps.map(gap => gap >= 0.5 - 1e-4 && gap <= 0.5 + 0.0025),
			hole: holeGap >= 0.5 - 1e-4 && holeGap <= 0.5 + 0.0025,
			// A round pad has its spokes at 45 degrees to its sides; between them is its gap.
			spokes: [45, 135, 225, 315].map(degrees => isInBaseHalfBoardRegion(around(g.at, 0.75, degrees), top.islands)),
			gap: [0, 90, 180].map(degrees => isInBaseHalfBoardRegion(around(g.at, 0.75, degrees), top.islands)),
			touchesPad: gapToPad(top.islands, g) < 0
		}, {
			ok: true,
			pours: [{ net: 'GND', side: 'top', area: 533.429, islands: 1, removed: 0 }],
			nearHand: true,
			joins: ['G.1', 'H.1'],
			gaps: [true, true],
			hole: true,
			spokes: [true, true, true, true],
			gap: [false, false, false],
			touchesPad: true
		});
		// The area worked out by hand, to the thousandth: what the polygons of round things hold beyond their circles is the rest.
		assert.ok(Math.abs(HAND_BOARD_TOP_AREA - 533.441) < 0.001, String(HAND_BOARD_TOP_AREA));
	});

	test('a pad is joined by two spokes or more, or by none: one that has room for one alone is in unreached, and in KiCad has no connection to the zone (D175)', () => {
		// Short traces of another net across the ways of the spokes of G, 1.6 mm from its middle: each keeps the pour's
		// clearance from it, so that no spoke is made that way.
		const fence = (degrees: readonly number[]) => ({
			net: 'FENCE', vias: [], traces: degrees.map(angle => {
				const middle = around([0, 5], 1.6, angle), along = around([0, 0], 0.3, angle + 90);
				return { side: 'top' as const, width: 0.2, points: [[middle[0] - along[0], middle[1] - along[1]], [middle[0] + along[0], middle[1] + along[1]]] as BaseHalfBoardVec2[] };
			})
		});
		const text = handBoard('[{ "net": "GND", "side": "top" }]');
		const spokes = (built: IBaseHalfBoardBuild) => [45, 135, 225, 315].map(degrees => isInBaseHalfBoardRegion(around(padOf(built, 'G.1').at, 0.75, degrees), poured(built, 'top').islands));
		// Room for one spoke: it is not made, and the pad lies in the pour and is not reached.
		const one = build(text, handCopper([fence([135, 225, 315])]));
		const oneReport = baseHalfBoardReport(one);
		assert.deepStrictEqual([spokes(one), oneReport.pours?.[0].unreached, poured(one, 'top').pads.map(index => one.layout.pads[index].name)], [[false, false, false, false], ['G.1'], ['G.1', 'H.1']]);
		// Room for two: both are made.
		const two = build(text, handCopper([fence([225, 315])]));
		assert.deepStrictEqual([spokes(two), baseHalfBoardReport(two).pours?.[0].unreached], [[true, true, false, false], undefined]);
		// The KiCad board gives the pad the pour leaves no connection to the zone, so that KiCad's own fill leaves it too, and no other pad.
		const board = readBaseHalfBoardSexp(writeBaseHalfBoardKicadBoard(read(text), one.layout, one.copper, one.check.joined)).value!;
		const connections = baseHalfBoardSexpLists(board, 'footprint').flatMap(footprint => baseHalfBoardSexpLists(footprint, 'pad').map(pad => [
			baseHalfBoardSexpAtoms(baseHalfBoardSexpLists(footprint, 'property').find(property => baseHalfBoardSexpAtoms(property)[0].atom === 'Reference')!)[1].atom,
			baseHalfBoardSexpList(pad, 'zone_connect') ? baseHalfBoardSexpAtoms(baseHalfBoardSexpList(pad, 'zone_connect')!)[0].atom : undefined
		])).filter(([, connect]) => connect !== undefined);
		assert.deepStrictEqual(connections, [['G', '0']]);
	});

	test('the same board pours the same copper, to the last digit', () => {
		const text = handBoard('[{ "net": "GND", "side": "both" }, { "net": "SIG", "side": "top", "outline": { "rect": [6, 6], "center": [8, 0] } }]');
		assert.strictEqual(writeBaseHalfBoardCopper(build(text).copper), writeBaseHalfBoardCopper(build(text).copper));
	});

	test('an island that touches no copper of its net is taken away, and a neck thinner than the pour\'s width too', () => {
		// A trace of another net that cuts off a corner of the board, and two pads of another net 2.2 mm apart, whose clearances leave 0.2 mm between them.
		const fence = { net: 'FENCE', traces: [{ side: 'top' as const, width: 0.2, points: [[-14.6, 6], [-9, 9.6]] as BaseHalfBoardVec2[] }], vias: [] };
		const text = handBoard('[{ "net": "GND", "side": "top" }]', {
			parts: [
				'{ "name": "N1", "at": [-2, -7], "footprint": { "pads": [ { "pin": 1, "at": [0, 0], "size": [1, 1], "round": 0.5, "drill": 0.5 } ] } }',
				'{ "name": "N2", "at": [0.2, -7], "footprint": { "pads": [ { "pin": 1, "at": [0, 0], "size": [1, 1], "round": 0.5, "drill": 0.5 } ] } }'
			],
			nets: ['{ "name": "NECK", "pins": ["N1.1", "N2.1"] }']
		});
		const top = poured(build(text, handCopper([fence])), 'top');
		assert.deepStrictEqual({
			islands: top.islands.length,
			removed: top.removed,
			corner: isInBaseHalfBoardRegion([-13.5, 8.5], top.islands),
			// The middle of the neck is outside both clearances, and was taken away for being thin; below the two pads the pour goes on.
			neck: isInBaseHalfBoardRegion([-0.9, -7], top.islands),
			outsideBoth: [Math.hypot(-0.9 + 2, 0), Math.hypot(-0.9 - 0.2, 0)].every(distance => distance > 1),
			below: isInBaseHalfBoardRegion([-0.9, -8.7], top.islands)
		}, { islands: 1, removed: 1, corner: false, neck: false, outsideBoth: true, below: true });
	});

	test('a pour with an outline has copper only within it, and joins only the pads within it', () => {
		const built = build(handBoard('[{ "net": "GND", "side": "top", "outline": { "rect": [10, 6] } }]'));
		const top = poured(built, 'top');
		const points = top.islands.flat(2);
		assert.deepStrictEqual({
			within: points.every(point => Math.abs(point[0]) <= 5 + 1e-9 && Math.abs(point[1]) <= 3 + 1e-9),
			reaches: [Math.max(...points.map(point => point[0])), Math.max(...points.map(point => point[1]))],
			joins: top.pads,
			islands: top.islands.length
		}, { within: true, reaches: [5, 3], joins: [], islands: 1 });
	});

	test('of two pours on one side the later fills only what the earlier left: it keeps its clearance from a pour of another net, and pours nothing within the outline of one of its own', () => {
		const built = build(handBoard('[{ "net": "SIG", "side": "top", "outline": { "rect": [6, 6], "center": [8, 0] } }, { "net": "GND", "side": "top" }]'));
		const sig = poured(built, 'top', 'SIG'), gnd = poured(built, 'top', 'GND');
		const apart = Math.min(...gnd.islands.flatMap(island => sig.islands.map(other => new BaseHalfBoardPolygonSides(island).gapTo(new BaseHalfBoardPolygonSides(other), 5)?.gap ?? Infinity)));
		const same = build(handBoard('[{ "net": "GND", "side": "top", "outline": { "rect": [8, 8], "center": [-2, 0] }, "thermal": false }, { "net": "GND", "side": "top" }]'));
		const [first, second] = same.copper.pours!;
		const inside = (point: BaseHalfBoardVec2) => Math.abs(point[0] + 2) < 4 - 1e-6 && Math.abs(point[1]) < 4 - 1e-6;
		assert.deepStrictEqual({
			order: built.copper.pours!.map(pour => `${pour.net} ${pour.side}`),
			sigJoins: sig.pads.map(index => built.layout.pads[index].name),
			apart: apart >= 0.5 - 1e-4 && apart <= 0.5 + 0.0025,
			check: baseHalfBoardReport(built).findings.map(finding => finding.message),
			secondOutsideFirst: second.islands.flat(2).every(point => !inside(point)),
			firstArea: first.area > 50
		}, { order: ['SIG top', 'GND top'], sigJoins: ['B.1'], apart: true, check: [], secondOutsideFirst: true, firstArea: true });
	});

	test('a pour of both sides has copper on each, and the one of the bottom is joined by the via of its net and keeps its clearance from the trace of the bottom', () => {
		const built = build(handBoard('[{ "net": "GND", "side": "both" }]'));
		const bottom = poured(built, 'bottom');
		const traceGap = Math.min(...bottom.islands.map(island => new BaseHalfBoardPolygonSides(island).gap({ points: [[-8, 0], [8, 0]], radius: 0.1 }, 5)?.gap ?? Infinity));
		const report = baseHalfBoardReport(built);
		assert.deepStrictEqual({
			ok: report.ok,
			sides: report.pours!.map(pour => [pour.side, pour.islands, pour.removed]),
			bottomArea: bottom.area > 400,
			// The pads of the top are not the bottom's: nothing on the bottom is joined by spokes, and the via joins it.
			bottomJoins: bottom.pads,
			traceGap: traceGap >= 0.5 - 1e-4 && traceGap <= 0.5 + 0.0025
		}, { ok: true, sides: [['top', 1, 0], ['bottom', 1, 0]], bottomArea: true, bottomJoins: [], traceGap: true });
	});

	test('the files for a factory have each pour on the copper of its side, its holes cut out, and an island in a hole of another pour drawn after it', () => {
		const built = build(handBoard('[{ "net": "SIG", "side": "top", "outline": { "rect": [6, 6], "center": [8, 0] } }, { "net": "GND", "side": "both" }]'));
		const files = new Map(engine.fabricate(built.layout, built.copper).map(file => [file.name, file.text]));
		const top = readGerber(files.get('F_Cu.gbr')!), bottom = readGerber(files.get('B_Cu.gbr')!);
		const covered = (reading: ReturnType<typeof readGerber>, point: BaseHalfBoardVec2) => isCoveredByGerberRegions(reading, point);
		assert.deepStrictEqual({
			problems: [...top.problems, ...bottom.problems],
			// GND's island of the top and SIG's, and GND's of the bottom.
			regions: [top.areas.filter(area => !area.clear).length, bottom.areas.filter(area => !area.clear).length],
			pour: covered(top, [-12, 7]),
			gapOfAnotherNet: covered(top, [-8, 0.8]),
			gapOfItsOwn: covered(top, [0.75, 5]),
			spoke: covered(top, around([0, 5], 0.75, 45)),
			hole: covered(top, [10, -6 + 1.2]),
			// SIG's pour lies in a hole of GND's: GND's hole, drawn as clearing, does not clear it.
			sigPour: covered(top, [10, 2]),
			bottomPour: covered(bottom, [-12, 7]),
			bottomTrace: covered(bottom, [0, 0.4])
		}, {
			problems: [],
			regions: [2, 1],
			pour: true,
			gapOfAnotherNet: false,
			gapOfItsOwn: false,
			spoke: true,
			hole: false,
			sigPour: true,
			bottomPour: true,
			bottomTrace: false
		});
	});

	test('the KiCad board has each pour as a zone with its settings, its priority, its outline, and BaseHalf\'s fill as one polygon for each island', () => {
		const text = handBoard('[{ "net": "SIG", "side": "top", "outline": { "rect": [6, 6], "center": [8, 0] }, "thermal": false, "clearance": 0.3, "width": 0.2 }, { "net": "GND", "side": "both" }]');
		const built = build(text);
		const sexp = readBaseHalfBoardSexp(writeBaseHalfBoardKicadBoard(read(text), built.layout, built.copper));
		assert.ok(sexp.value);
		const zones = baseHalfBoardSexpLists(sexp.value, 'zone');
		const value = (list: IBaseHalfBoardSexpList, ...path: string[]) => {
			let found: IBaseHalfBoardSexpList | undefined = list;
			for (const head of path) {
				found = found && baseHalfBoardSexpList(found, head);
			}
			return found ? baseHalfBoardSexpAtoms(found).map(atom => atom.atom) : undefined;
		};
		const points = (list: IBaseHalfBoardSexpList) => baseHalfBoardSexpList(list, 'pts')!.list.filter(isBaseHalfBoardSexpList).map(xy => {
			const [x, y] = baseHalfBoardSexpAtoms(xy);
			return [baseHalfBoardSexpNumber(x)!, baseHalfBoardSexpNumber(y)!] as const;
		});
		const filled = (zone: IBaseHalfBoardSexpList) => baseHalfBoardSexpLists(zone, 'filled_polygon').map(polygon => ({ layer: value(polygon, 'layer')?.[0], area: Math.abs(baseHalfBoardRingArea(points(polygon))) }));
		const told = zones.map(zone => ({
			net: value(zone, 'net_name')?.[0],
			layers: value(zone, 'layers') ?? value(zone, 'layer'),
			priority: value(zone, 'priority')?.[0],
			connect: value(zone, 'connect_pads'),
			clearance: value(zone, 'connect_pads', 'clearance')?.[0],
			least: value(zone, 'min_thickness')?.[0],
			thermal: [value(zone, 'fill', 'thermal_gap')?.[0], value(zone, 'fill', 'thermal_bridge_width')?.[0]],
			outline: points(baseHalfBoardSexpList(zone, 'polygon')!).length,
			filled: filled(zone).map(polygon => polygon.layer)
		}));
		const areaOf = (zone: IBaseHalfBoardSexpList, layer: string) => filled(zone).filter(polygon => polygon.layer === layer).reduce((sum, polygon) => sum + polygon.area, 0);
		assert.deepStrictEqual(told, [
			{ net: 'SIG', layers: ['F.Cu'], priority: '1', connect: ['yes'], clearance: '0.3', least: '0.2', thermal: ['0.5', '0.5'], outline: 4, filled: ['F.Cu'] },
			{ net: 'GND', layers: ['F.Cu', 'B.Cu'], priority: undefined, connect: [], clearance: '0.5', least: '0.25', thermal: ['0.5', '0.5'], outline: 4, filled: ['F.Cu', 'B.Cu'] }
		]);
		// The fill KiCad reads is BaseHalf's copper: the cuts that join the holes to the outline hold no area.
		assert.deepStrictEqual([areaOf(zones[1], 'F.Cu'), areaOf(zones[1], 'B.Cu')].map(area => Number(area.toFixed(3))), [poured(built, 'top').area, poured(built, 'bottom').area]);
		// The outline of the zone of the whole board is the board's, in KiCad's places.
		assert.deepStrictEqual(points(baseHalfBoardSexpList(zones[1], 'polygon')!), built.layout.outline.map(point => baseHalfBoardKicadPoint(point)));
		assert.strictEqual(baseHalfBoardSexpHead(zones[0]), 'zone');
	});

	suite('through the command', () => {
		let folder: string;

		suiteSetup(async () => {
			folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-pours-'));
			await fs.mkdir(join(folder, 'parts'));
			await fs.writeFile(join(folder, 'parts', 'usb_c.kicad_mod'), TRIAL_USB_C);
			await fs.writeFile(join(folder, 'trial.board.json'), trialBoard('[{ "net": "GND", "side": "both" }]'));
			await fs.writeFile(join(folder, 'measured.board.json'), measuredBoard().replace(/\n\t\],\n\}\n$/, '\n\t],\n\t"pours": [{ "net": "GND", "side": "both" }]\n}\n'));
		});

		suiteTeardown(async () => {
			await fs.rm(folder, { recursive: true, force: true });
		});

		const run = async (request: object) => runBaseHalfBoardCommand(JSON.stringify(request), folder);

		// The islands of each side, and the pads of GND that the pour of the top does not reach: the socket's pins of
		// ground among its fine pins, whose gaps and those of the shield's pads beside them leave no room for a spoke.
		// Their traces join them, so the board is ok. On the measured board the traces of the top cut off three pieces
		// of the pour that touch copper of GND: the third, of 0.27 square millimetres beside the socket, since the
		// router keeps the holes of the vias of VBUS apart there (D169). On the trial board, whose nets are drawn by
		// their widths since D188, the pour of the bottom does not reach a pad of the socket's shield either, beside
		// the traces of VBUS; its traces join it.
		const boards = [['trial', [1, 1], ['J1.GND', 'J1.GND2'], ['J1.SHIELD']], ['measured', [4, 1], ['J1.GND_A', 'J1.GND_B'], undefined]] as const;
		for (const [name, islands, unreached, unreachedBelow] of boards) {
			test(`the ${name} board with GND poured on both sides is ok, says the pads its pour does not reach, is pictured from both sides, and goes out to a factory and to KiCad`, async () => {
				const check = await run({ check: `${name}.board.json` });
				const report = check.output as ReturnType<typeof baseHalfBoardReport>;
				const top = await run({ picture: `${name}.board.json`, out: `${name}-top.png` });
				const bottom = await run({ picture: `${name}.board.json`, out: `${name}-bottom.png`, side: 'bottom' });
				const fab = await run({ export: `${name}.board.json`, out: `${name}-fab` });
				const kicad = await run({ export: `${name}.board.json`, out: `${name}-kicad/${name}.kicad_pcb` });
				const copperFiles = await Promise.all(['F_Cu.gbr', 'B_Cu.gbr'].map(async file => readGerber(await fs.readFile(join(folder, `${name}-fab`, file), 'utf8'))));
				const board = await fs.readFile(join(folder, `${name}-kicad`, `${name}.kicad_pcb`), 'utf8');
				const zones = baseHalfBoardSexpLists(readBaseHalfBoardSexp(board).value!, 'zone');
				assert.deepStrictEqual({
					exit: [check.exitCode, top.exitCode, bottom.exitCode, fab.exitCode, kicad.exitCode],
					ok: report.ok,
					pours: report.pours!.map(pour => [pour.net, pour.side, pour.area > 900, pour.islands, pour.unreached]),
					findings: report.findings,
					written: [(top.output as { written?: string }).written, (bottom.output as { written?: string }).written],
					regions: copperFiles.map(file => [file.problems.length, file.areas.length > 0]),
					zones: zones.map(zone => baseHalfBoardSexpLists(zone, 'filled_polygon').length > 0)
				}, {
					exit: [0, 0, 0, 0, 0],
					ok: true,
					pours: [['GND', 'top', true, islands[0], unreached], ['GND', 'bottom', true, islands[1], unreachedBelow]],
					findings: [],
					written: [`${name}-top.png`, `${name}-bottom.png`],
					regions: [[0, true], [0, true]],
					zones: [true]
				});
			});
		}
	});
});
