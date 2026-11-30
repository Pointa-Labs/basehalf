/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { inflateSync } from 'zlib';
import { join } from '../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { baseHalfBoardInsideGap, baseHalfBoardShapeGap } from '../../common/basehalfBoardGeometry.js';
import { BASEHALF_BOARD_PICTURE_BEHIND, BASEHALF_BOARD_PICTURE_BOARD, BASEHALF_BOARD_PICTURE_BOTTOM, BASEHALF_BOARD_PICTURE_NAME, BASEHALF_BOARD_PICTURE_PAD, BASEHALF_BOARD_PICTURE_TOP } from '../../common/basehalfBoardPicture.js';
import { countBaseHalfBoardTextDots } from '../../common/basehalfBoardRaster.js';
import { runBaseHalfBoardCommand } from '../../node/basehalfBoardCommand.js';
import { boardWithCopperThroughHole, boardWithPartsOnEachOther, boardWithTestPadAndOpenPins, boardWithTrappedNet, measuredBoard } from '../common/basehalfBoardTestBoards.js';
import { readDrill, readGerber } from './basehalfBoardTestGerber.js';

/**
 * The command for agents, run as the command line runs it, in a folder of
 * its own: acceptance criteria 4 and 5 of docs/specs/boards.md.
 */
suite('BaseHalf boards: the command for agents (D162)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let folder: string;
	const PARTS = ['J1', 'R1', 'R2', 'C1', 'U1', 'C2', 'U2', 'C3', 'R3', 'SW1', 'R4', 'D1', 'J2'];

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-board-'));
		await fs.writeFile(join(folder, 'measured.board.json'), measuredBoard());
		await fs.writeFile(join(folder, 'onto.board.json'), boardWithPartsOnEachOther());
		await fs.writeFile(join(folder, 'trapped.board.json'), boardWithTrappedNet());
		await fs.writeFile(join(folder, 'hole.board.json'), boardWithCopperThroughHole());
		await fs.writeFile(join(folder, 'testpad.board.json'), boardWithTestPadAndOpenPins());
		await fs.writeFile(join(folder, 'broken.board.json'), '{\n"board": 1,\n"outline": { "rect": [20, 10] },\n"parts": [\n{ "name": "R1", "footprint": "0603", "at": [0, "far"] },\n{ "name": "U1", "footprint": "widget12", "at": [5, 0] }\n],\n"nets": [ { "name": "A", "pins": ["R1.1", "R9.2"] } ]\n}');
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	const run = (request: object | string) => runBaseHalfBoardCommand(typeof request === 'string' ? request : JSON.stringify(request), folder);

	interface IReport {
		readonly ok: boolean;
		readonly error?: string;
		readonly errors?: readonly { readonly path: string; readonly line: number; readonly message: string }[];
		readonly written?: string | null;
		readonly files?: readonly string[];
		readonly parts?: number;
		readonly nets?: number;
		readonly vias?: number;
		readonly copperLength?: number;
		readonly connected?: readonly { readonly net: string; readonly connected: boolean }[];
		readonly box?: readonly number[];
		readonly unconnected?: readonly string[];
		readonly places?: readonly { readonly part: string; readonly side: string; readonly box: readonly number[]; readonly placed?: boolean }[];
		readonly unwritten?: readonly string[];
		readonly findings?: readonly { readonly kind: string; readonly at: readonly [number, number]; readonly message: string }[];
	}

	test('check prints the report and ends with 0 for a board that is ok', async () => {
		const result = await run({ check: 'measured.board.json' });
		const report = result.output as IReport;
		assert.strictEqual(result.exitCode, 0);
		assert.deepStrictEqual([report.ok, report.parts, report.nets, report.findings, report.connected?.every(net => net.connected), report.connected?.length], [true, 13, 10, [], true, 10]);
		assert.ok(report.vias! > 0 && report.copperLength! > 200, `${report.vias} vias, ${report.copperLength} mm`);
		// Criterion 14: the board's box, the pins no net names, and the place of each part.
		assert.deepStrictEqual(report.box, [-23, -15, 23, 15]);
		assert.deepStrictEqual(report.unconnected, ['J1.SBU2', 'J1.DN2', 'J1.DP1', 'J1.DN1', 'J1.DP2', 'J1.SBU1', 'U2.RESET', 'U2.PB1', 'SW1.2', 'SW1.4']);
		assert.deepStrictEqual(report.places!.map(place => place.part), PARTS);
		// The regulator stands at [-4, 0]: its place is the library's, 8.8 by 7.2 about it. The narrow package of 8 pins at [9, 0] takes 7.45 by 5.545.
		assert.deepStrictEqual([report.places![4], report.places![6]], [{ part: 'U1', side: 'top', box: [-8.4, -3.6, 0.4, 3.6] }, { part: 'U2', side: 'top', box: [5.275, -2.773, 12.725, 2.773] }]);
		// What is printed is JSON as it stands.
		assert.deepStrictEqual(JSON.parse(JSON.stringify(result.output)), result.output);
	});

	test('check ends with 1 for each board that is not ok, and says what the check found and where', async () => {
		for (const [file, kind] of [['onto.board.json', 'parts'], ['trapped.board.json', 'connected'], ['hole.board.json', 'inside']] as const) {
			const result = await run({ check: file });
			const report = result.output as IReport;
			assert.deepStrictEqual([result.exitCode, report.ok], [1, false], file);
			const finding = report.findings!.find(one => one.kind === kind);
			assert.ok(finding && finding.at.length === 2 && finding.message.length > 0, `${file}: ${JSON.stringify(report.findings)}`);
		}
	});

	test('an error of the file is printed with its place and line, and nothing is built', async () => {
		const result = await run({ check: 'broken.board.json' });
		assert.strictEqual(result.exitCode, 1);
		assert.deepStrictEqual(result.output, {
			ok: false, errors: [
				{ path: 'parts[0].at[1]', line: 5, message: '"far" cannot be worked out: no parameter is named "far".' },
				{ path: 'parts[1].footprint', line: 6, message: 'The library of footprints reads no footprint named "widget12".' },
				{ path: 'nets[0].pins[1]', line: 8, message: '"R9.2" names no part: no part is named "R9".' }
			]
		});
	});

	test('picture writes a PNG in which copper of both sides and every part\'s name are drawn', async () => {
		const result = await run({ picture: 'measured.board.json', out: 'measured.png', size: [1000, 700] });
		assert.deepStrictEqual([result.exitCode, (result.output as IReport).written, (result.output as IReport).ok], [0, 'measured.png', true]);
		const bytes = await fs.readFile(join(folder, 'measured.png'));
		assert.deepStrictEqual([...bytes.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
		assert.deepStrictEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [1000, 700]);
		// The one IDAT chunk follows the header: its length at 33, its bytes from 41 on.
		const raw = inflateSync(bytes.subarray(41, 41 + bytes.readUInt32BE(33)));
		const count = (color: readonly number[]) => {
			let found = 0;
			for (let y = 0; y < 700; y++) {
				for (let x = 0; x < 1000; x++) {
					const at = y * (1000 * 4 + 1) + 1 + x * 4;
					found += raw[at] === color[0] && raw[at + 1] === color[1] && raw[at + 2] === color[2] ? 1 : 0;
				}
			}
			return found;
		};
		assert.ok(count(BASEHALF_BOARD_PICTURE_TOP) > 500, `copper of the top: ${count(BASEHALF_BOARD_PICTURE_TOP)} points`);
		// The copper of the other side is dimmer: its colour over the board's, at less than half its strength.
		const behind = BASEHALF_BOARD_PICTURE_BOTTOM.map((value, index) => Math.round(BASEHALF_BOARD_PICTURE_BOARD[index] + (value - BASEHALF_BOARD_PICTURE_BOARD[index]) * BASEHALF_BOARD_PICTURE_BEHIND));
		assert.deepStrictEqual([count(BASEHALF_BOARD_PICTURE_BOTTOM), count(behind) > 100], [0, true], `copper of the bottom: ${count(behind)} points`);
		assert.ok(count(BASEHALF_BOARD_PICTURE_PAD) > 500, `pads: ${count(BASEHALF_BOARD_PICTURE_PAD)} points`);
		// Nothing else of the picture has the colour of the names, and each dot of a letter is a square of whole points.
		const dots = PARTS.reduce((sum, name) => sum + countBaseHalfBoardTextDots(name), 0);
		const side = Math.sqrt(count(BASEHALF_BOARD_PICTURE_NAME) / dots);
		assert.ok(Number.isInteger(side) && side >= 1, `the names are drawn with ${count(BASEHALF_BOARD_PICTURE_NAME)} points for ${dots} dots`);

		const below = await run({ picture: 'measured.board.json', out: 'below.png', side: 'bottom', size: [320, 240] });
		assert.strictEqual(below.exitCode, 0);
		assert.strictEqual((await fs.readFile(join(folder, 'below.png'))).readUInt32BE(16), 320);
		// A board that is not ok is pictured all the same, and the command ends with 1.
		const failing = await run({ picture: 'onto.board.json', out: 'onto.png', size: [320, 240] });
		assert.deepStrictEqual([failing.exitCode, (failing.output as IReport).written], [1, 'onto.png']);
	});

	test('criterion 33: a picture into a folder that is not there makes the folder, and an answer with an error is never ok (D175)', async () => {
		const made = await run({ picture: 'measured.board.json', out: 'pictures/top.png', size: [320, 240] });
		assert.deepStrictEqual([made.exitCode, made.output], [0, { ok: true, written: 'pictures/top.png' }]);
		assert.strictEqual((await fs.readFile(join(folder, 'pictures', 'top.png'))).readUInt32BE(16), 320);
		const footprint = await run({ footprint: 'soic8', out: 'footprints/soic8.png', size: [200, 200] });
		assert.deepStrictEqual([footprint.exitCode, (footprint.output as { written?: string }).written], [0, 'footprints/soic8.png']);
		// A folder that cannot be made, under a file: the picture of a board that is ok answers ok false with its error.
		await fs.writeFile(join(folder, 'taken'), 'a file, not a folder');
		const refused = await run({ picture: 'measured.board.json', out: 'taken/top.png', size: [320, 240] });
		const output = refused.output as IReport & { readonly error?: string };
		assert.deepStrictEqual([refused.exitCode, output.ok, output.written, output.error?.startsWith('taken/top.png cannot be written: ')], [1, false, null, true]);
		const kicad = await run({ export: 'measured.board.json', out: 'taken/measured.kicad_pcb' });
		assert.deepStrictEqual([kicad.exitCode, (kicad.output as IReport).ok], [1, false]);
		const fab = await run({ export: 'measured.board.json', out: 'taken' });
		assert.deepStrictEqual([fab.exitCode, (fab.output as IReport).ok, (fab.output as { error?: string }).error?.startsWith('taken cannot be written into: ')], [1, false, true]);
	});

	test('export writes what a factory takes: well-formed Gerber files with the copper where the check saw it, the drill files, and the two lists', async () => {
		const result = await run({ export: 'measured.board.json', out: 'fab' });
		const report = result.output as IReport;
		assert.deepStrictEqual([result.exitCode, report.ok, report.written], [0, true, 'fab']);
		// A board that is right says only what was written; the check says what the board has.
		assert.deepStrictEqual(Object.keys(report), ['ok', 'written', 'files']);
		const checked = (await run({ check: 'measured.board.json' })).output as IReport;
		assert.deepStrictEqual(report.files, ['B_Cu.gbr', 'B_Mask.gbr', 'B_Paste.gbr', 'B_SilkScreen.gbr', 'Edge_Cuts.gbr', 'F_Cu.gbr', 'F_Mask.gbr', 'F_Paste.gbr', 'F_SilkScreen.gbr', 'drill-L1-L2.drl', 'drill_npth.drl', 'parts.csv', 'positions.csv']);
		assert.deepStrictEqual((await fs.readdir(join(folder, 'fab'))).sort(), [...report.files!].sort());
		const text = (name: string) => fs.readFile(join(folder, 'fab', name), 'utf8');
		for (const name of report.files!.filter(file => file.endsWith('.gbr'))) {
			assert.deepStrictEqual(readGerber(await text(name)).problems, [], name);
		}
		// The check saw the copper of the top from [-22.025, -11.75] to [20, 8.975], and of the bottom to [20, 5.201].
		assert.deepStrictEqual(readGerber(await text('F_Cu.gbr')).box, { min: [-22.025, -11.75], max: [20, 8.975] });
		assert.deepStrictEqual(readGerber(await text('B_Cu.gbr')).box, { min: [-22.025, -11.75], max: [20, 5.201] });
		// The outline of 46 by 30, drawn with a line of 0.05; paste on the pads of the top only, where every part without holes stands.
		assert.deepStrictEqual(readGerber(await text('Edge_Cuts.gbr')).box, { min: [-23.025, -15.025], max: [23.025, 15.025] });
		assert.deepStrictEqual([readGerber(await text('F_Paste.gbr')).flashes, readGerber(await text('B_Paste.gbr')).flashes], [40, 0]);
		// The drill files: every via, the 12 pads with holes (4 of them slots), the 4 holes of the board, and the 2 of the socket.
		const plated = readDrill(await text('drill-L1-L2.drl'));
		assert.deepStrictEqual(plated.problems, []);
		assert.deepStrictEqual(plated.tools.map(tool => [tool.diameter, tool.holes.length, tool.slots]), [[0.6, 4, 4], [1, 8, 0], [0.3, checked.vias, 0]]);
		const bare = readDrill(await text('drill_npth.drl'));
		assert.deepStrictEqual([bare.problems, bare.tools.map(tool => [tool.diameter, tool.holes.length])], [[], [[2.7, 4], [0.7, 2]]]);
		// The two lists, with a line for each part after the line of the names.
		const parts = (await text('parts.csv')).trimEnd().split('\n');
		const positions = (await text('positions.csv')).trimEnd().split('\n');
		assert.deepStrictEqual(parts.map(line => line.split(',')[0]), ['Name', ...PARTS]);
		assert.deepStrictEqual(positions.map(line => line.split(',')[0]), ['Name', ...PARTS]);
		assert.deepStrictEqual([parts[1], positions[1], positions[4]], ['J1,USB-C 16P,usbcmidmount,', 'J1,-18.5,0,270,top', 'C1,-11,0,90,top']);
		// The same board gives the same files: none holds the time.
		const again = await run({ export: 'measured.board.json', out: 'fab-again' });
		assert.strictEqual(again.exitCode, 0);
		for (const name of report.files!) {
			assert.strictEqual(await fs.readFile(join(folder, 'fab-again', name), 'utf8'), await text(name), name);
		}
	});

	test('criterion 26: every line of the printed files is at least 0.15 mm wide, and keeps 0.1 mm from each open mask of its side and from the edge (D171)', async () => {
		const result = await run({ export: 'measured.board.json', out: 'fab-printed' });
		assert.strictEqual(result.exitCode, 0);
		const read = async (name: string) => readGerber(await fs.readFile(join(folder, 'fab-printed', name), 'utf8'));
		// The outline as the edge's file draws it, one line from each corner.
		const outline = (await read('Edge_Cuts.gbr')).lines.map(line => line.from);
		const held: Record<string, { readonly lines: number; readonly thinnest: number; readonly fromMask: number; readonly fromEdge: number }> = {};
		for (const side of ['F', 'B']) {
			const printed = await read(`${side}_SilkScreen.gbr`), mask = await read(`${side}_Mask.gbr`);
			// What the mask leaves open: each flash, and each region.
			const open = [...mask.shapes, ...mask.areas.filter(area => !area.clear).flatMap(area => area.contours.map(contour => ({ points: contour.slice(0, -1), radius: 0 })))];
			let thinnest = Infinity, fromMask = Infinity, fromEdge = Infinity;
			for (const line of printed.lines) {
				const shape = { points: [line.from, line.to], radius: line.width / 2 };
				thinnest = Math.min(thinnest, line.width);
				fromMask = Math.min(fromMask, ...open.map(one => baseHalfBoardShapeGap(shape, one).gap));
				fromEdge = Math.min(fromEdge, baseHalfBoardInsideGap(shape, outline).gap);
			}
			held[side] = { lines: printed.lines.length, thinnest, fromMask: Number(fromMask.toFixed(6)), fromEdge: Number(fromEdge.toFixed(6)) };
		}
		// The measured board's lines of the button ran through its pads, a line of its socket lay outside the board, and those of its chips were 0.1 wide:
		// now the lines that were cut keep 0.1 mm from a pad, to the millionth of a millimetre the files are written to, and none keeps less.
		assert.ok(held.F.lines > 40 && held.F.fromEdge >= 0.1 && Math.abs(held.F.fromMask - 0.1) <= 2e-6, JSON.stringify(held));
		assert.deepStrictEqual([held.F.thinnest, held.B.lines], [0.15, 0]);
	});

	test('criterion 28: a light whose footprint marks its anode\'s pad has a note in the report, on `0603` with its anode on pad 1 and on `led0603` with it on pad 2, and the board is ok (D171)', async () => {
		const light = (name: string, footprint: string, y: number, pins: string) => `{ "name": "${name}", "footprint": "${footprint}", "at": [4, ${y}], "pins": ${pins}, "model": "led" }`;
		await fs.writeFile(join(folder, 'lights.board.json'), `{
			"board": 1,
			"outline": { "rect": [30, 16] },
			"parts": [
				{ "name": "J1", "footprint": "pinrow2", "at": [-11, 0], "pins": { "VBUS": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VBUS": 5, "GND": 0 } } },
				{ "name": "R1", "footprint": "0603", "at": [-2, 4], "value": "330" }, { "name": "R2", "footprint": "0603", "at": [-2, -4], "value": "330" }, { "name": "R3", "footprint": "0603", "at": [-2, 0], "value": "330" },
				${light('D1', '0603', 4, '{ "A": 1, "K": 2 }')}, ${light('D2', 'led0603', -4, '{ "K": 1, "A": 2 }')}, ${light('D3', '0603', 0, '{ "K": 1, "A": 2 }')}
			],
			"nets": [
				{ "name": "VBUS", "pins": ["J1.VBUS", "R1.1", "R2.1", "R3.1"] },
				{ "name": "A1", "pins": ["R1.2", "D1.A"] }, { "name": "A2", "pins": ["R2.2", "D2.A"] }, { "name": "A3", "pins": ["R3.2", "D3.A"] },
				{ "name": "GND", "pins": ["J1.GND", "D1.K", "D2.K", "D3.K"] }
			]
		}`);
		const result = await run({ check: 'lights.board.json' });
		const report = result.output as IReport & { readonly notes?: readonly { readonly part: string; readonly message: string }[] };
		assert.deepStrictEqual([result.exitCode, report.ok, report.findings, report.notes?.map(note => note.part)], [0, true, [], ['D1', 'D2']]);
		assert.deepStrictEqual(report.notes?.map(note => note.message.split('. ').slice(1).join('. ')), [
			'Give the cathode the marked pad, "pins": { "K": 1, "A": 2 }, or take a footprint that marks pad 2.',
			'Give the cathode the marked pad, "pins": { "K": 2, "A": 1 }, or take a footprint that marks pad 1.'
		]);
	});

	test('criterion 14: pins said to be left open are not listed, and a part that is not placed has copper, no paste, and no line in either list', async () => {
		const result = await run({ export: 'testpad.board.json', out: 'fab-testpad' });
		// What the board has is the check's to say; the export says what it wrote.
		const report = (await run({ check: 'testpad.board.json' })).output as IReport;
		assert.deepStrictEqual([result.exitCode, report.ok, report.parts, report.nets], [0, true, 14, 11]);
		assert.deepStrictEqual(report.unconnected, ['U2.RESET']);
		assert.deepStrictEqual(report.places![13], { part: 'TP1', side: 'top', box: [2.5, 8.5, 3.5, 9.5], placed: false });
		assert.ok(report.places!.slice(0, 13).every(place => place.placed === undefined));
		const text = (name: string) => fs.readFile(join(folder, 'fab-testpad', name), 'utf8');
		// The pad is copper with the mask open over it, as the 40 pads of the placed parts are, and has no paste.
		assert.deepStrictEqual([readGerber(await text('F_Mask.gbr')).flashes - readGerber(await fs.readFile(join(folder, 'fab', 'F_Mask.gbr'), 'utf8')).flashes, readGerber(await text('F_Paste.gbr')).flashes], [1, 40]);
		assert.deepStrictEqual((await text('parts.csv')).trimEnd().split('\n').map(line => line.split(',')[0]), ['Name', ...PARTS]);
		assert.deepStrictEqual((await text('positions.csv')).trimEnd().split('\n').map(line => line.split(',')[0]), ['Name', ...PARTS]);
		// A pin of a net that is said to be left open is an error of the file.
		await fs.writeFile(join(folder, 'both.board.json'), boardWithTestPadAndOpenPins().replace('"open": [', '"open": ["U2.PB1", '));
		assert.deepStrictEqual(await run({ check: 'both.board.json' }), { exitCode: 1, output: { ok: false, errors: [{ path: 'open[0]', line: 45, message: '"U2.PB1" is in the net "TEST"; a pin of a net is not left open.' }] } });
	});

	test('criterion 15: a region is pictured at the full size with the pins on its pads, and each net\'s name is written once', async () => {
		// The place of the microcontroller, as the report gives it, with a millimetre around it.
		const result = await run({ picture: 'measured.board.json', out: 'region.png', region: [4.275, -3.773, 13.725, 3.773], nets: true, size: [1000, 800] });
		assert.deepStrictEqual([result.exitCode, (result.output as IReport).written, (result.output as IReport).unwritten], [0, 'region.png', undefined]);
		const bytes = await fs.readFile(join(folder, 'region.png'));
		assert.deepStrictEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [1000, 800]);
		assert.deepStrictEqual(await run({ picture: 'measured.board.json', out: 'a.png', region: [4, 0, 4, 2] }), { exitCode: 1, output: { ok: false, error: '"region" is a box of the board in millimetres, [x1, y1, x2, y2], with x2 larger than x1 and y2 larger than y1.' } });
		assert.deepStrictEqual(await run({ picture: 'measured.board.json', out: 'a.png', nets: 'all' }), { exitCode: 1, output: { ok: false, error: '"nets" is true to write each net\'s name on its copper, or false.' } });
	});

	test('criterion 13: footprint says what a footprint is and pictures it, without a board file', async () => {
		const result = await run({ footprint: 'soic8', out: 'soic8.png', size: [800, 600] });
		const said = result.output as { readonly pads: readonly object[] } & Record<string, unknown>;
		assert.strictEqual(result.exitCode, 0);
		assert.deepStrictEqual({ ...said, pads: said.pads.length, sizes: undefined }, {
			ok: true, footprint: 'soic8', read: 'soic8_w6.95mm_pl1.55mm_pw0.6mm', standard: 'IPC-7351 at density level B, and the makers\' drawings that agree with it', sizes: undefined,
			pads: 8, holes: [], pin1: [-2.7, 1.905], pitch: 1.27, padBox: [-3.475, -2.205, 3.475, 2.205], place: [-3.725, -2.773, 3.725, 2.773], overEdge: false, written: 'soic8.png'
		});
		assert.deepStrictEqual([said.pads[0], said.pads[7]], [{ pin: '1', at: [-2.7, 1.905], size: [1.55, 0.6], round: 0.075 }, { pin: '8', at: [2.7, 1.905], size: [1.55, 0.6], round: 0.075 }]);
		assert.deepStrictEqual(Object.entries(said.sizes as object).slice(0, 5), [['num_pins', 8], ['w', 6.95], ['p', 1.27], ['pw', 0.6], ['pl', 1.55]]);
		const bytes = await fs.readFile(join(folder, 'soic8.png'));
		assert.deepStrictEqual([[...bytes.subarray(0, 4)], bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [[0x89, 0x50, 0x4e, 0x47], 800, 600]);
		// Without `out` nothing is written; a name that is not read whole is answered with its error.
		assert.deepStrictEqual([(await run({ footprint: 'sot223' })).exitCode, Object.hasOwn((await run({ footprint: 'sot223' })).output, 'written')], [0, false]);
		assert.deepStrictEqual(await run({ footprint: 'pinrow2x3' }), { exitCode: 1, output: { ok: false, error: 'The library of footprints reads "pinrow2x3" as "pinrow2" and passes over the rest.' } });
		// Pads written out are said as the pads of a name are, and read as a board file reads them.
		assert.deepStrictEqual(await run({ footprint: { pads: [{ pin: 'A', at: [-1, 0], size: [1, 1.2] }, { pin: 'K', at: [1, 0], size: [1.4, 1.4], round: 0.7, drill: 0.8 }] } }), {
			exitCode: 0, output: {
				ok: true, footprint: 'pads',
				pads: [{ pin: 'A', at: [-1, 0], size: [1, 1.2] }, { pin: 'K', at: [1, 0], size: [1.4, 1.4], round: 0.7, drill: 0.8 }],
				holes: [], pin1: [-1, 0], padBox: [-1.5, -0.7, 1.7, 0.7], place: [-1.5, -0.7, 1.7, 0.7], overEdge: false
			}
		});
		assert.deepStrictEqual(await run({ footprint: { pads: [{ pin: 1, at: [0, 0], size: [1, 0] }] } }), { exitCode: 1, output: { ok: false, errors: [{ path: 'footprint.pads[0].size', message: '"size" is a width and a height, each larger than 0.' }] } });
		assert.deepStrictEqual(await run({ footprint: 8 }), { exitCode: 1, output: { ok: false, error: '"footprint" is the name of a footprint in quotes, such as "soic8", or an object with its "pads".' } });
		assert.deepStrictEqual(await run({ footprint: 'soic8', side: 'top' }), { exitCode: 1, output: { ok: false, error: '"side" does not go with "footprint". Its fields are "footprint", "out", "size".' } });
	});

	test('criterion 13: footprints lists the families the library reads, each with a name of it and the sizes that name may change', async () => {
		const result = await run({ footprints: true });
		const list = result.output as { readonly ok: boolean; readonly chips: readonly string[]; readonly families: readonly { readonly family: string; readonly example: string | null; readonly pads?: number; readonly pieces?: Record<string, number | boolean>; readonly standard?: boolean }[] };
		assert.deepStrictEqual([result.exitCode, list.ok, list.families.length], [0, true, 106]);
		assert.deepStrictEqual(['0402', '0603', '0805', '1206'].filter(chip => !list.chips.includes(chip)), []);
		const family = (name: string) => list.families.find(one => one.family === name);
		assert.deepStrictEqual(family('soic'), { family: 'soic', example: 'soic8', pads: 8, pieces: { w: 6.95, p: 1.27, pw: 0.6, pl: 1.55, legsoutside: false, pillpads: false }, standard: true });
		assert.deepStrictEqual(family('sot223'), { family: 'sot223', example: 'sot223', pads: 4, pieces: { w: 8.5, h: 6.9, pl: 2, pw: 1.5, p: 2.3, tabpw: 3.8, taboffset: 0 } });
		assert.deepStrictEqual(family('pinrow')?.example, 'pinrow6');
		// A family that cuts the board, and the kinds of chips, which are read by a size and not by a count, have no example.
		assert.deepStrictEqual(list.families.filter(one => one.example === null).map(one => one.family), ['cap', 'diode', 'led', 'lga', 'm2host', 'mountedpcbmodule', 'pad', 'res', 'smdpads', 'vson']);
		assert.deepStrictEqual(await run({ footprints: 'all' }), { exitCode: 1, output: { ok: false, error: '"footprints" is true: it lists the families of footprints the library reads.' } });
	});

	test('export writes nothing for a board that is not ok, and says why', async () => {
		const result = await run({ export: 'trapped.board.json', out: 'fab-trapped' });
		const report = result.output as IReport;
		assert.deepStrictEqual([result.exitCode, report.ok, report.written], [1, false, null]);
		// The net without a path is a finding of `routed`, beside the check's finding of `connected` (D188).
		assert.strictEqual(report.error, 'Nothing was written, because the board is not ok: 1 of its 11 nets is not connected; the report has 2 findings.');
		await assert.rejects(fs.stat(join(folder, 'fab-trapped')));
	});

	test('a request that is not one says what one is', async () => {
		const usage = 'Give one JSON object: {"check": "<file>"}, {"picture": "<file>", "out": "<file>.png"}, {"schematic": "<file>", "out": "<file>.png"}, {"export": "<file>", "out": "<folder>"}, {"footprint": "<name>"}, {"footprints": true}, or {"run": "<file>"}.';
		assert.deepStrictEqual(await run('check measured.board.json'), { exitCode: 1, output: { ok: false, error: `What follows --board is not JSON. ${usage}` } });
		assert.deepStrictEqual(await run({}), { exitCode: 1, output: { ok: false, error: usage } });
		assert.deepStrictEqual(await run({ check: 'measured.board.json', picture: 'measured.board.json' }), { exitCode: 1, output: { ok: false, error: usage } });
		assert.deepStrictEqual(await run({ check: 'measured.json' }), { exitCode: 1, output: { ok: false, error: '"check" names a board file, whose name ends in .board.json.' } });
		assert.deepStrictEqual(await run({ check: 'measured.board.json', out: 'x.png' }), { exitCode: 1, output: { ok: false, error: '"out" does not go with "check". Its fields are "check", "time".' } });
		// The time the drawing of the copper is given, from 1 to 600 s (D195).
		const time = '"time" is how long the drawing of the copper is given, in seconds: from 1 to 600; it is 60 unless given. A board whose copper is drawn within it has the same copper whatever time it is given.';
		assert.deepStrictEqual([await run({ check: 'measured.board.json', time: 0 }), await run({ check: 'measured.board.json', time: 601 }), await run({ check: 'measured.board.json', time: '2' })], new Array(3).fill({ exitCode: 1, output: { ok: false, error: time } }));
		assert.deepStrictEqual(await run({ check: 'missing.board.json' }), { exitCode: 1, output: { ok: false, error: 'The board file missing.board.json cannot be read: there is no such file.' } });
		assert.deepStrictEqual(await run({ picture: 'measured.board.json', out: 'measured.jpg' }), { exitCode: 1, output: { ok: false, error: '"out" names the picture to write, a file whose name ends in .png.' } });
		assert.deepStrictEqual(await run({ picture: 'measured.board.json', out: 'a.png', side: 'left' }), { exitCode: 1, output: { ok: false, error: '"side" is "top" or "bottom".' } });
		assert.deepStrictEqual(await run({ picture: 'measured.board.json', out: 'a.png', size: [10, 10] }), { exitCode: 1, output: { ok: false, error: '"size" is the width and the height of the picture, each a whole number from 64 to 4096.' } });
		assert.deepStrictEqual(await run({ export: 'measured.board.json' }), { exitCode: 1, output: { ok: false, error: '"out" names the folder to write into.' } });
	});
});
