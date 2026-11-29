/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from '../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { gatherBaseHalfWorldShared } from '../../../basehalfWorlds/common/basehalfWorldShared.js';
import { IBaseHalfBoardCopper } from '../../common/basehalfBoardCopper.js';
import { buildBaseHalfBoard } from '../../common/basehalfBoardEngine.js';
import { BaseHalfBoardVec2 } from '../../common/basehalfBoardFormat.js';
import { roundBaseHalfBoardNumber, turnBaseHalfBoardPoint } from '../../common/basehalfBoardGeometry.js';
import { BASEHALF_BOARD_KICAD_ORIGIN, BASEHALF_BOARD_KICAD_VERSION } from '../../common/basehalfBoardKicadBoard.js';
import { baseHalfBoardFootprintFileNames, readBaseHalfBoardKicadFootprintList } from '../../common/basehalfBoardKicadFootprint.js';
import { IBaseHalfBoardLayout } from '../../common/basehalfBoardLayout.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { baseHalfBoardSexpAtoms, baseHalfBoardSexpHead, baseHalfBoardSexpList, baseHalfBoardSexpLists, baseHalfBoardSexpNumber, IBaseHalfBoardSexpList, isBaseHalfBoardSexpList, readBaseHalfBoardSexp } from '../../common/basehalfBoardSexp.js';
import { runBaseHalfBoardCommand } from '../../node/basehalfBoardCommand.js';
import { loadBaseHalfBoardEngine } from '../../node/basehalfBoardEngineLoader.js';
import { KICAD10_SHAPES, KICAD5_MODULE, KICAD8_SOCKET, KICAD9_SLOTTED, KICAD_REFUSED } from '../common/basehalfBoardTestKicad.js';

/**
 * Footprints from KiCad files and a board written out for KiCad, through the
 * command as an agent runs it, in a folder of its own: acceptance criteria
 * 16 and 18 of docs/specs/boards.md. The KiCad board is read back with the
 * same reader of S-expressions, and each of its footprints with the reader
 * of footprint files, and held against the layout and the copper the engine
 * built.
 */
suite('BaseHalf boards: footprints from KiCad files and a KiCad board out (D166)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let folder: string;

	/** A board of a part from each footprint file: a socket that hangs over the edge, a part with slots turned by 30 degrees, a part of other shapes on the bottom, and a part of KiCad 5. */
	const BOARD = `{
	"board": 1,
	"outline": { "rect": [60, 40], "round": 2 },
	"holes": [ { "name": "H1", "at": [-26, 16], "diameter": 3 } ],
	"parts": [
		{ "name": "J1", "footprint": { "file": "parts/socket.kicad_mod", "overEdge": true }, "at": [0, -17], "value": "socket", "pins": { "VBUS": "A4", "GND": "A1" } },
		{ "name": "U1", "footprint": "parts/slotted.kicad_mod", "at": [-18, 2], "rotate": 30, "value": "jack" },
		{ "name": "U2", "footprint": "parts/shapes.kicad_mod", "at": [14, 4], "rotate": 15, "side": "bottom", "value": "shapes", "part": "TEST-SHAPES" },
		{ "name": "D1", "footprint": "parts/legacy.kicad_mod", "at": [0, 8], "value": "legacy" },
		{ "name": "R1", "footprint": "0603", "at": [-6, -4] },
		{ "name": "TP1", "footprint": { "pads": [{ "pin": 1, "at": [0, 0], "size": [1.5, 1.5], "round": 0.75 }] }, "at": [20, -12], "place": false }
	],
	"nets": [
		{ "name": "GND", "pins": ["J1.GND", "J1.B1", "J1.S1", "U1.1", "U2.EP", "D1.2"] },
		{ "name": "VBUS", "pins": ["J1.VBUS", "J1.B4", "U1.2", "R1.1"], "width": 0.3 },
		{ "name": "SIG", "pins": ["R1.2", "U2.1", "D1.1"] },
		{ "name": "TRIM", "pins": ["U2.2", "U2.3", "TP1.1"] },
		{ "name": "TURN", "pins": ["U2.4", "U1.3"] }
	],
	"open": ["J1.B8", "J1.A5", "J1.B7", "J1.A6", "J1.A7", "J1.B6", "J1.A8", "J1.B5"]
}
`;

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-kicad-'));
		await fs.mkdir(join(folder, 'parts'));
		await fs.writeFile(join(folder, 'parts', 'socket.kicad_mod'), KICAD8_SOCKET);
		await fs.writeFile(join(folder, 'parts', 'slotted.kicad_mod'), KICAD9_SLOTTED);
		await fs.writeFile(join(folder, 'parts', 'shapes.kicad_mod'), KICAD10_SHAPES);
		await fs.writeFile(join(folder, 'parts', 'legacy.kicad_mod'), KICAD5_MODULE);
		await fs.writeFile(join(folder, 'parts', 'refused.kicad_mod'), KICAD_REFUSED[0].text);
		await fs.writeFile(join(folder, 'device.board.json'), BOARD);
		// The same board with a part moved onto another: it builds, and is not ok.
		await fs.writeFile(join(folder, 'onto.board.json'), BOARD.replace('"at": [-6, -4]', '"at": [0, 8]'));
		await fs.writeFile(join(folder, 'refused.board.json'), BOARD.replace('"parts/legacy.kicad_mod"', '"parts/refused.kicad_mod"'));
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	const run = (request: object) => runBaseHalfBoardCommand(JSON.stringify(request), folder);

	/** The board as the command builds it: its layout and its copper. */
	async function built(file: string): Promise<{ readonly layout: IBaseHalfBoardLayout; readonly copper: IBaseHalfBoardCopper }> {
		const text = await fs.readFile(join(folder, file), 'utf8');
		const engine = await loadBaseHalfBoardEngine();
		const shared = await gatherBaseHalfWorldShared(text, file, name => fs.readFile(join(folder, name), 'utf8').catch(() => undefined), baseHalfBoardFootprintFileNames(text));
		const reading = readBaseHalfBoard(text, name => engine.footprint(name), shared);
		const build = buildBaseHalfBoard(reading.board!, engine, { now: () => performance.now() });
		return { layout: build.layout, copper: build.copper };
	}

	/** A point of the KiCad board in BaseHalf's numbers. */
	const fromKicad = (point: BaseHalfBoardVec2): BaseHalfBoardVec2 => [roundBaseHalfBoardNumber(point[0] - BASEHALF_BOARD_KICAD_ORIGIN[0]), roundBaseHalfBoardNumber(BASEHALF_BOARD_KICAD_ORIGIN[1] - point[1])];
	const pointOf = (list: IBaseHalfBoardSexpList, head: string): BaseHalfBoardVec2 => {
		const [x, y] = baseHalfBoardSexpAtoms(baseHalfBoardSexpList(list, head)!).map(baseHalfBoardSexpNumber);
		return [x!, y!];
	};
	const numberOf = (list: IBaseHalfBoardSexpList, head: string): number => baseHalfBoardSexpNumber(baseHalfBoardSexpAtoms(baseHalfBoardSexpList(list, head)!)[0])!;
	const key = (values: readonly (number | string)[]) => values.map(value => typeof value === 'number' ? value.toFixed(5) : value).join(' ');

	test('criterion 16: a board whose parts name footprint files builds and is ok, with each part\'s pads from its file', async () => {
		const result = await run({ check: 'device.board.json' });
		const report = result.output as { ok: boolean; parts: number; nets: number; findings: readonly object[]; unconnected: readonly string[]; places: readonly { part: string; side: string }[] };
		assert.deepStrictEqual([result.exitCode, report.ok, report.parts, report.nets, report.findings, report.unconnected], [0, true, 6, 5, [], []]);
		const { layout } = await built('device.board.json');
		assert.deepStrictEqual(layout.parts.map(part => [part.name, part.pads.length, part.side]), [['J1', 16, 'top'], ['U1', 3, 'top'], ['U2', 5, 'bottom'], ['D1', 2, 'top'], ['R1', 2, 'top'], ['TP1', 1, 'top']]);
		// The holes of the socket's file are holes of the board.
		assert.deepStrictEqual(layout.holes.map(hole => [hole.name, hole.part]), [['H1', undefined], ['J1', 'J1'], ['J1', 'J1']]);
	});

	test('criterion 16: footprint says what each footprint file is, with what it leaves, and pictures it; a file that is refused is answered with its line', async () => {
		const socket = await run({ footprint: 'parts/socket.kicad_mod', out: 'socket.png' });
		const said = socket.output as { ok: boolean; footprint: string; name: string; pads: readonly { pin: string }[]; holes: readonly object[]; pin1: BaseHalfBoardVec2; pitch: number; padBox: readonly number[]; place: readonly number[]; written: string; left?: readonly string[] };
		assert.deepStrictEqual([socket.exitCode, said.ok, said.footprint, said.name, said.pads.length, said.holes.length, said.pin1, said.pitch, said.place, said.written, said.left], [
			0, true, 'parts/socket.kicad_mod', 'test_socket', 16, 2, [-3.2, 3.6], 0.5, [-5.3, -4.2, 5.3, 4.8], 'socket.png', undefined
		]);
		assert.ok((await fs.stat(join(folder, 'socket.png'))).size > 1000);
		const shapes = (await run({ footprint: { file: 'parts/shapes.kicad_mod', overEdge: true } })).output as { name: string; left: readonly string[]; overEdge: boolean };
		assert.deepStrictEqual([shapes.name, shapes.left.length, shapes.left[0].startsWith('Paste of the file\'s own, on lines '), shapes.overEdge], ['test_shapes', 2, true, true]);
		assert.deepStrictEqual((await run({ footprint: 'parts/refused.kicad_mod' })).output, { ok: false, error: 'The footprint file "parts/refused.kicad_mod" cannot be used: the pad "2" has its hole away from the middle of its copper, on line 10 of the file.' });
		assert.deepStrictEqual((await run({ footprint: 'parts/gone.kicad_mod' })).output, { ok: false, error: 'The footprint file parts/gone.kicad_mod cannot be read: there is no such file.' });
		assert.deepStrictEqual([
			(await run({ footprint: { file: 'parts/socket.kicad_mod', pads: [] } })).output,
			(await run({ footprint: { file: 'parts/socket.kicad_mod', overEdge: 'yes' } })).output
		], [
			{ ok: false, errors: [{ path: 'file', message: 'A footprint has its "pads" or its "file", and not both.' }] },
			{ ok: false, errors: [{ path: 'overEdge', message: '"overEdge" is true for a part that is made to hang over the board\'s edge, or false.' }] }
		]);
	});

	test('a board that names a footprint file that is refused is an error of the board file, and nothing is built', async () => {
		const result = await run({ check: 'refused.board.json' });
		assert.deepStrictEqual([result.exitCode, (result.output as { errors: readonly { path: string; message: string }[] }).errors.map(error => [error.path, error.message])], [1, [
			['parts[3].footprint', 'The footprint file "parts/refused.kicad_mod" cannot be used: the pad "2" has its hole away from the middle of its copper, on line 10 of the file.']
		]]);
	});

	test('criterion 16: export writes what a factory takes for a board of footprint files', async () => {
		const result = await run({ export: 'device.board.json', out: 'fab' });
		assert.deepStrictEqual([result.exitCode, (result.output as { files: readonly string[] }).files.length], [0, 13]);
		// Criterion 27: the list of parts names the footprint of a file by the name the file gives it, as a factory expects, and not by the file's path (D171).
		assert.deepStrictEqual((await fs.readFile(join(folder, 'fab', 'parts.csv'), 'utf8')).trimEnd().split('\n'), [
			'Name,Value,Footprint,Part',
			'J1,socket,test_socket,',
			'U1,jack,test_slotted,',
			'U2,shapes,test_shapes,TEST-SHAPES',
			'D1,legacy,test_legacy,',
			'R1,,0603,'
		]);
	});

	test('criterion 26: the printed lines of the KiCad board are the layout\'s as they are printed, each piece that remains of a cut a line, at least 0.15 mm wide (D171)', async () => {
		await run({ export: 'device.board.json', out: 'kicad/device.kicad_pcb' });
		const board = readBaseHalfBoardSexp(await fs.readFile(join(folder, 'kicad', 'device.kicad_pcb'), 'utf8')).value!;
		const { layout } = await built('device.board.json');
		const parts = baseHalfBoardSexpLists(board, 'footprint').filter(footprint => baseHalfBoardSexpAtoms(footprint)[0].atom !== 'hole');
		const theirs: string[] = [], ours: string[] = [];
		parts.forEach((list, index) => {
			const laid = layout.parts[index];
			// Each line read back with the reader of footprint files, about the footprint's origin as it stands on the top.
			for (const line of readBaseHalfBoardKicadFootprintList(list).kicad!.footprint.lines) {
				theirs.push(key([laid.name, ...line.points.flat(), line.width]));
			}
			for (const line of laid.footprintLines) {
				line.points.slice(1).forEach((point, k) => {
					const start = line.points[k];
					if (start[0] !== point[0] || start[1] !== point[1]) {
						ours.push(key([laid.name, ...start, ...point, line.width]));
					}
				});
			}
		});
		assert.deepStrictEqual([theirs.length > 10, theirs.sort()], [true, ours.sort()]);
		assert.ok(layout.parts.every(part => part.lines.every(line => line.width >= 0.15)));
	});

	test('criterion 18: export to a .kicad_pcb writes the board and its project, and the board read back has every pad, segment, via, and the outline where the layout has them', async () => {
		const result = await run({ export: 'device.board.json', out: 'kicad/device.kicad_pcb' });
		// VBUS asks traces of 0.3 mm, so KiCad's rules of that width are written beside the project (D175).
		assert.deepStrictEqual([result.exitCode, result.output], [0, { ok: true, written: 'kicad/device.kicad_pcb', files: ['device.kicad_pcb', 'device.kicad_pro', 'device.kicad_dru'] }]);
		const text = await fs.readFile(join(folder, 'kicad', 'device.kicad_pcb'), 'utf8');
		const read = readBaseHalfBoardSexp(text);
		assert.ok(read.value, read.problem);
		const board = read.value;
		// KiCad 8's format, the two copper layers by KiCad 8's numbers, and the nets numbered from 1.
		const layers = baseHalfBoardSexpList(board, 'layers')!.list.slice(1).map(layer => (layer as IBaseHalfBoardSexpList).list.slice(0, 2).map(atom => isBaseHalfBoardSexpList(atom) ? '' : atom.atom));
		const nets = new Map(baseHalfBoardSexpLists(board, 'net').map(net => [baseHalfBoardSexpAtoms(net)[0].atom, baseHalfBoardSexpAtoms(net)[1].atom]));
		assert.deepStrictEqual({
			version: numberOf(board, 'version'), generator: baseHalfBoardSexpAtoms(baseHalfBoardSexpList(board, 'generator')!)[0].atom,
			copper: layers.slice(0, 2), names: layers.map(layer => layer[1]).includes('Edge.Cuts'), nets: [...nets], origin: pointOf(baseHalfBoardSexpList(board, 'setup')!, 'aux_axis_origin')
		}, {
			version: BASEHALF_BOARD_KICAD_VERSION, generator: 'basehalf', copper: [['0', 'F.Cu'], ['31', 'B.Cu']], names: true,
			nets: [['0', ''], ['1', 'GND'], ['2', 'VBUS'], ['3', 'SIG'], ['4', 'TRIM'], ['5', 'TURN']], origin: [148.5, 105]
		});

		const { layout, copper } = await built('device.board.json');
		// Each footprint of a part, read back with the reader of footprint files, and placed as BaseHalf places a part.
		const footprints = baseHalfBoardSexpLists(board, 'footprint');
		const parts = footprints.filter(footprint => baseHalfBoardSexpAtoms(footprint)[0].atom !== 'hole');
		assert.strictEqual(parts.length, layout.parts.length);
		const ourPads: string[] = [], theirPads: string[] = [];
		const ourHoles: string[] = layout.holes.map(hole => key([...hole.at, hole.diameter])).sort(), theirHoles: string[] = [];
		parts.forEach((list, index) => {
			const reading = readBaseHalfBoardKicadFootprintList(list);
			assert.ok(reading.kicad, reading.problem);
			const { footprint, side, angle, nets: padNets } = reading.kicad;
			const at = fromKicad(reading.kicad.at);
			// A part of the bottom is KiCad's turned by half a turn more.
			const rotate = side === 'top' ? angle : angle - 180;
			const place = (point: BaseHalfBoardVec2): BaseHalfBoardVec2 => {
				const turned = turnBaseHalfBoardPoint([side === 'bottom' ? -point[0] : point[0], point[1]], rotate);
				return [at[0] + turned[0], at[1] + turned[1]];
			};
			const laid = layout.parts[index];
			assert.deepStrictEqual([laid.name, side, laid.at, roundBaseHalfBoardNumber((((rotate - laid.rotate) % 360) + 360) % 360) % 360], [laid.name, laid.side, at, 0]);
			footprint.pads.forEach((pad, k) => {
				const corners = pad.corners?.map(corner => place([pad.at[0] + corner[0], pad.at[1] + corner[1]]));
				const turned = (((side === 'bottom' ? -pad.rotate : pad.rotate) + rotate) % 180 + 180) % 180;
				theirPads.push(key([laid.name, pad.pin, ...(corners ? corners.flat() : [...place(pad.at), turned]), ...pad.size, pad.round, ...(pad.drill ?? []), padNets[k] ?? '-']));
			});
			for (const hole of footprint.holes) {
				theirHoles.push(key([...place(hole.at), hole.diameter]));
			}
		});
		for (const pad of layout.pads) {
			const turned = ((pad.rotate % 180) + 180) % 180;
			const size = layout.parts.find(part => part.name === pad.part)!;
			ourPads.push(key([size.name, pad.pin, ...(pad.corners ? pad.corners.flat() : [...pad.at, turned]), ...pad.size, pad.round, ...(pad.drill ?? []), pad.net ?? '-']));
		}
		// The board's own holes, each a footprint of one hole without copper.
		for (const list of footprints.filter(footprint => baseHalfBoardSexpAtoms(footprint)[0].atom === 'hole')) {
			const pad = baseHalfBoardSexpList(list, 'pad')!;
			theirHoles.push(key([...fromKicad(pointOf(list, 'at')), numberOf(pad, 'drill')]));
		}
		assert.deepStrictEqual(theirPads, ourPads);
		assert.deepStrictEqual(theirHoles.sort(), ourHoles);

		// Every piece of every trace and every via, with its net.
		const netOf = (list: IBaseHalfBoardSexpList) => nets.get(String(numberOf(list, 'net')))!;
		const theirSegments = baseHalfBoardSexpLists(board, 'segment').map(segment => key([...fromKicad(pointOf(segment, 'start')), ...fromKicad(pointOf(segment, 'end')), numberOf(segment, 'width'), baseHalfBoardSexpAtoms(baseHalfBoardSexpList(segment, 'layer')!)[0].atom, netOf(segment)])).sort();
		const ourSegments = copper.nets.flatMap(net => net.traces.flatMap(trace => trace.points.slice(1).map((point, k) => [trace.points[k], point, trace, net.net] as const)))
			.filter(([a, b]) => a[0] !== b[0] || a[1] !== b[1])
			.map(([a, b, trace, net]) => key([...a, ...b, trace.width, trace.side === 'top' ? 'F.Cu' : 'B.Cu', net])).sort();
		assert.deepStrictEqual([theirSegments.length > 20, theirSegments], [true, ourSegments]);
		const theirVias = baseHalfBoardSexpLists(board, 'via').map(via => key([...fromKicad(pointOf(via, 'at')), numberOf(via, 'size'), numberOf(via, 'drill'), netOf(via)])).sort();
		const ourVias = copper.nets.flatMap(net => net.vias.map(via => key([...via.at, via.pad, via.drill, net.net]))).sort();
		assert.deepStrictEqual(theirVias, ourVias);
		// The outline, as lines on the board's edge, one from each corner of the polygon the check held copper against.
		const edges = baseHalfBoardSexpLists(board, 'gr_line').filter(line => baseHalfBoardSexpAtoms(baseHalfBoardSexpList(line, 'layer')!)[0].atom === 'Edge.Cuts');
		assert.deepStrictEqual(edges.map(edge => fromKicad(pointOf(edge, 'start'))), layout.outline.map(point => point.map(roundBaseHalfBoardNumber)));

		// The names of the parts stand on the fabrication layer, which no factory takes, and the part that is not placed is in no list and has no paste.
		const references = parts.map(list => baseHalfBoardSexpLists(list, 'property').filter(property => baseHalfBoardSexpAtoms(property)[0].atom === 'Reference').map(property => baseHalfBoardSexpAtoms(baseHalfBoardSexpList(property, 'layer')!)[0].atom)[0]);
		const tp1 = parts[5];
		assert.deepStrictEqual({
			references,
			attributes: parts.map(list => baseHalfBoardSexpAtoms(baseHalfBoardSexpList(list, 'attr')!).map(atom => atom.atom).join(' ')),
			tp1: baseHalfBoardSexpAtoms(baseHalfBoardSexpList(baseHalfBoardSexpList(tp1, 'pad')!, 'layers')!).map(atom => atom.atom),
			part: baseHalfBoardSexpLists(parts[2], 'property').map(property => baseHalfBoardSexpAtoms(property).map(atom => atom.atom).join('='))
		}, {
			references: ['F.Fab', 'F.Fab', 'B.Fab', 'F.Fab', 'F.Fab', 'F.Fab'],
			attributes: ['through_hole', 'through_hole', 'smd', 'smd', 'smd', 'smd exclude_from_pos_files exclude_from_bom'],
			tp1: ['F.Cu', 'F.Mask'],
			part: ['Reference=U2', 'Value=shapes', 'Part=TEST-SHAPES']
		});
	});

	test('criterion 18: the project holds the board\'s rules as KiCad\'s design rules and its default net class, as KiCad 8 writes a project', async () => {
		await run({ export: 'device.board.json', out: 'kicad/device.kicad_pcb' });
		const project = JSON.parse(await fs.readFile(join(folder, 'kicad', 'device.kicad_pro'), 'utf8'));
		assert.deepStrictEqual({
			meta: project.meta,
			rules: project.board.design_settings.rules,
			settings: project.board.design_settings.meta,
			classes: project.net_settings.classes.map((one: Record<string, unknown>) => [one.name, one.clearance, one.track_width, one.via_diameter, one.via_drill]),
			patterns: project.net_settings.netclass_patterns,
			netSettings: project.net_settings.meta
		}, {
			meta: { filename: 'device.kicad_pro', version: 1 },
			// The board gives no rules, so they are the defaults: the least width a net asks is the default width, as no net asks less.
			rules: { min_clearance: 0.15, min_copper_edge_clearance: 0.3, min_hole_clearance: 0.3, min_hole_to_hole: 0.25, min_through_hole_diameter: 0.3, min_track_width: 0.2, min_via_annular_width: 0.15, min_via_diameter: 0.6 },
			settings: { filename: 'board_design_settings.json', version: 2 },
			// A class for the width VBUS asks, with the board's clearance and via, and VBUS in it by its name (D175).
			classes: [['Default', 0.15, 0.2, 0.6, 0.3], ['Width 0.3 mm', 0.15, 0.3, 0.6, 0.3]],
			patterns: [{ netclass: 'Width 0.3 mm', pattern: 'VBUS' }],
			netSettings: { version: 3 }
		});
		// KiCad's rule that holds the traces of the class to its width, which its check does not do by the class alone.
		assert.strictEqual(await fs.readFile(join(folder, 'kicad', 'device.kicad_dru'), 'utf8'), '(version 1)\n(rule "Width 0.3 mm"\n\t(condition "A.NetClass == \'Width 0.3 mm\'")\n\t(constraint track_width (min 0.3mm)))\n');
		// The least gap between two holes that a board gives, `holeGap`, is KiCad's rule for it (D169).
		await fs.writeFile(join(folder, 'apart.board.json'), BOARD.replace('"holes": [', '"rules": { "holeGap": 0.3 },\n\t"holes": ['));
		await run({ export: 'apart.board.json', out: 'kicad/apart.kicad_pcb' });
		assert.strictEqual(JSON.parse(await fs.readFile(join(folder, 'kicad', 'apart.kicad_pro'), 'utf8')).board.design_settings.rules.min_hole_to_hole, 0.3);
	});

	test('criterion 18: the same board writes the same bytes twice, in any folder', async () => {
		await run({ export: 'device.board.json', out: 'one/device.kicad_pcb' });
		await run({ export: 'device.board.json', out: 'two/device.kicad_pcb' });
		for (const name of ['device.kicad_pcb', 'device.kicad_pro', 'device.kicad_dru']) {
			assert.ok((await fs.readFile(join(folder, 'one', name))).equals(await fs.readFile(join(folder, 'two', name))), name);
		}
		// No time, and identifiers made from names: each identifier is there once.
		const text = await fs.readFile(join(folder, 'one', 'device.kicad_pcb'), 'utf8');
		const ids = [...text.matchAll(/\(uuid "([0-9a-f-]{36})"\)/g)].map(match => match[1]);
		assert.deepStrictEqual([ids.length > 100, new Set(ids).size === ids.length, /20\d\d-\d\d-\d\d/.test(text)], [true, true, false]);
	});

	test('criterion 18: a board that is not ok is written with what was drawn, says its report, and ends with 1; a board file with an error writes nothing', async () => {
		const onto = await run({ export: 'onto.board.json', out: 'onto/onto.kicad_pcb' });
		const report = onto.output as { ok: boolean; findings: readonly { kind: string }[]; written: string; files: readonly string[] };
		assert.deepStrictEqual([onto.exitCode, report.ok, report.findings.some(finding => finding.kind === 'parts'), report.written, report.files], [1, false, true, 'onto/onto.kicad_pcb', ['onto.kicad_pcb', 'onto.kicad_pro', 'onto.kicad_dru']]);
		assert.ok((await fs.readFile(join(folder, 'onto', 'onto.kicad_pcb'), 'utf8')).includes('(segment'));
		const refused = await run({ export: 'refused.board.json', out: 'refused/refused.kicad_pcb' });
		assert.deepStrictEqual([refused.exitCode, (refused.output as { ok: boolean }).ok], [1, false]);
		await assert.rejects(fs.stat(join(folder, 'refused')));
	});

	test('a request to write a KiCad project alone is refused in words that say how a board is written', async () => {
		const result = await run({ export: 'device.board.json', out: 'device.kicad_pro' });
		assert.deepStrictEqual([result.exitCode, result.output], [1, { ok: false, error: '"out" names the KiCad board to write, whose name ends in .kicad_pcb: its project is written beside it.' }]);
		await assert.rejects(fs.stat(join(folder, 'device.kicad_pro')));
	});

	test('each list of the KiCad board starts with its token, as KiCad\'s reader asks', async () => {
		await run({ export: 'device.board.json', out: 'kicad/device.kicad_pcb' });
		const read = readBaseHalfBoardSexp(await fs.readFile(join(folder, 'kicad', 'device.kicad_pcb'), 'utf8'));
		const heads = new Set<string>();
		const walk = (list: IBaseHalfBoardSexpList) => {
			const head = baseHalfBoardSexpHead(list);
			heads.add(head === undefined ? '?' : /^\d+$/.test(head) ? '(number)' : head);
			list.list.forEach(item => isBaseHalfBoardSexpList(item) && walk(item));
		};
		walk(read.value!);
		assert.deepStrictEqual([...heads].sort(), [
			'(number)', 'allow_soldermask_bridges_in_footprints', 'anchor', 'at', 'attr', 'aux_axis_origin', 'clearance', 'drill', 'effects', 'end', 'fill', 'font', 'footprint',
			'fp_line', 'general', 'generator', 'gr_line', 'gr_poly', 'grid_origin', 'hide', 'justify', 'kicad_pcb', 'layer', 'layers', 'legacy_teardrops', 'net', 'options', 'pad',
			'pad_to_mask_clearance', 'paper', 'primitives', 'property', 'pts', 'roundrect_rratio', 'segment', 'setup', 'size', 'start', 'stroke', 'thickness', 'type',
			'uuid', 'version', 'via', 'width', 'xy'
		]);
	});
});
