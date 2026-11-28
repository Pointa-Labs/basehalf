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
import { BASEHALF_BOARD_PICTURE_BOTTOM, BASEHALF_BOARD_PICTURE_NAME, BASEHALF_BOARD_PICTURE_PAD, BASEHALF_BOARD_PICTURE_TOP } from '../../common/basehalfBoardPicture.js';
import { countBaseHalfBoardTextDots } from '../../common/basehalfBoardRaster.js';
import { runBaseHalfBoardCommand } from '../../node/basehalfBoardCommand.js';
import { boardWithCopperThroughHole, boardWithPartsOnEachOther, boardWithTrappedNet, measuredBoard } from '../common/basehalfBoardTestBoards.js';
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
		readonly findings?: readonly { readonly kind: string; readonly at: readonly [number, number]; readonly message: string }[];
	}

	test('check prints the report and ends with 0 for a board that is ok', async () => {
		const result = await run({ check: 'measured.board.json' });
		const report = result.output as IReport;
		assert.strictEqual(result.exitCode, 0);
		assert.deepStrictEqual([report.ok, report.parts, report.nets, report.findings, report.connected?.every(net => net.connected), report.connected?.length], [true, 13, 10, [], true, 10]);
		assert.ok(report.vias! > 0 && report.copperLength! > 200, `${report.vias} vias, ${report.copperLength} mm`);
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
		assert.ok(count(BASEHALF_BOARD_PICTURE_BOTTOM) > 100, `copper of the bottom: ${count(BASEHALF_BOARD_PICTURE_BOTTOM)} points`);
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

	test('export writes what a factory takes: well-formed Gerber files with the copper where the check saw it, the drill files, and the two lists', async () => {
		const result = await run({ export: 'measured.board.json', out: 'fab' });
		const report = result.output as IReport;
		assert.deepStrictEqual([result.exitCode, report.ok, report.written], [0, true, 'fab']);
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
		assert.deepStrictEqual(plated.tools.map(tool => [tool.diameter, tool.holes.length, tool.slots]), [[0.6, 4, 4], [1, 8, 0], [0.3, report.vias, 0]]);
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

	test('export writes nothing for a board that is not ok, and says why', async () => {
		const result = await run({ export: 'trapped.board.json', out: 'fab-trapped' });
		const report = result.output as IReport;
		assert.deepStrictEqual([result.exitCode, report.ok, report.written], [1, false, null]);
		assert.strictEqual(report.error, 'Nothing was written, because the board is not ok: The router found no path for the net "TRAP"; the other nets were drawn without it; 1 of its 11 nets is not connected; the check has 1 finding.');
		await assert.rejects(fs.stat(join(folder, 'fab-trapped')));
	});

	test('a request that is not one says what one is', async () => {
		const usage = 'Give one JSON object: {"check": "<file>"}, {"picture": "<file>", "out": "<file>.png"}, or {"export": "<file>", "out": "<folder>"}.';
		assert.deepStrictEqual(await run('check measured.board.json'), { exitCode: 1, output: { ok: false, error: `What follows --board is not JSON. ${usage}` } });
		assert.deepStrictEqual(await run({}), { exitCode: 1, output: { ok: false, error: usage } });
		assert.deepStrictEqual(await run({ check: 'measured.board.json', picture: 'measured.board.json' }), { exitCode: 1, output: { ok: false, error: usage } });
		assert.deepStrictEqual(await run({ check: 'measured.json' }), { exitCode: 1, output: { ok: false, error: '"check" names a board file, whose name ends in .board.json.' } });
		assert.deepStrictEqual(await run({ check: 'measured.board.json', out: 'x.png' }), { exitCode: 1, output: { ok: false, error: '"out" does not go with "check". Its fields are "check".' } });
		assert.deepStrictEqual(await run({ check: 'missing.board.json' }), { exitCode: 1, output: { ok: false, error: 'The board file missing.board.json cannot be read: there is no such file.' } });
		assert.deepStrictEqual(await run({ picture: 'measured.board.json', out: 'measured.jpg' }), { exitCode: 1, output: { ok: false, error: '"out" names the picture to write, a file whose name ends in .png.' } });
		assert.deepStrictEqual(await run({ picture: 'measured.board.json', out: 'a.png', side: 'left' }), { exitCode: 1, output: { ok: false, error: '"side" is "top" or "bottom".' } });
		assert.deepStrictEqual(await run({ picture: 'measured.board.json', out: 'a.png', size: [10, 10] }), { exitCode: 1, output: { ok: false, error: '"size" is the width and the height of the picture, each a whole number from 64 to 4096.' } });
		assert.deepStrictEqual(await run({ export: 'measured.board.json' }), { exitCode: 1, output: { ok: false, error: '"out" names the folder to write into.' } });
	});
});
