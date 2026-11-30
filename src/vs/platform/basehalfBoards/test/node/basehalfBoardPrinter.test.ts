/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from '../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfBoardBuild, IBaseHalfBoardEngine, buildBaseHalfBoard } from '../../common/basehalfBoardEngine.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { baseHalfBoardReport } from '../../common/basehalfBoardReport.js';
import { IBaseHalfBoardRunReport } from '../../common/basehalfBoardRun.js';
import { runBaseHalfBoardCommand } from '../../node/basehalfBoardCommand.js';
import { loadBaseHalfBoardEngine } from '../../node/basehalfBoardEngineLoader.js';
import { PRINTER_BOARD, PRINTER_HEAT_FIRMWARE, PRINTER_SIZES, printerWithDirOnPk7 } from '../common/basehalfBoardTestPrinter.js';

/**
 * The printer's board of a trial (D191), with the engine's libraries loaded:
 * the route the router refused there, which left the board without copper,
 * is refused alone and said by its pins (docs/specs/boards.md, criterion
 * 49); its TO-220s at the pitch of their leads; and a run that switches its
 * heaters on, which holds the copper of each net to its current and its
 * MOSFETs to their heat (docs/specs/board-running.md, criteria 81 to 83).
 */
suite('BaseHalf boards: the printer\'s board of a trial, its routes, its copper, and its MOSFETs (D191)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(240000);

	let engine: IBaseHalfBoardEngine;
	let folder: string;

	suiteSetup(async () => {
		engine = await loadBaseHalfBoardEngine();
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-board-printer-'));
		await fs.mkdir(join(folder, 'build'));
		await fs.writeFile(join(folder, 'build', 'firmware.ino.hex'), PRINTER_HEAT_FIRMWARE);
		await fs.writeFile(join(folder, 'sizes.world.json'), PRINTER_SIZES);
		await fs.writeFile(join(folder, 'printer.board.json'), PRINTER_BOARD);
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	function build(text: string): IBaseHalfBoardBuild {
		const reading = readBaseHalfBoard(text, name => engine.footprint(name), { path: 'printer.board.json', texts: new Map([['sizes.world.json', PRINTER_SIZES]]) });
		assert.deepStrictEqual(reading.errors, undefined);
		return buildBaseHalfBoard(reading.board!, engine, { now: () => performance.now() });
	}

	/** The nets of two pads or more that have no copper of their own. */
	function notDrawn(built: IBaseHalfBoardBuild): string[] {
		const drawn = new Set(built.copper.nets.filter(net => net.traces.length > 0 || net.vias.length > 0).map(net => net.net));
		return built.layout.nets.filter(net => net.pads.length >= 2 && !drawn.has(net.name)).map(net => net.name);
	}

	test('criterion 49: with E_DIR on PK7, the route the router refused before it routed is a finding of `routed` by its pins, and every other net is drawn', () => {
		const built = build(printerWithDirOnPk7());
		const report = baseHalfBoardReport(built);
		// Before D191 the board had no copper, 55 findings of `connected`, and the router's sentence in `routing`:
		// "Static reachability precheck failed: 1 route(s) have no legal path ... E_DIR (pad_81->pad_175)".
		assert.deepStrictEqual([report.ok, report.routing, notDrawn(built), report.vias, report.copperLength], [false, undefined, ['E_DIR'], 54, 1968.987]);
		assert.deepStrictEqual(report.findings.map(finding => [finding.kind, finding.nets, finding.parts, finding.at]), [
			['routed', ['E_DIR'], ['U1', 'UE'], [25.65, 15.11]],
			// The copper drawn leaves pad 81 of U1.GND in an island of the bottom's pour that its traces cut off.
			['connected', ['GND'], ['U1'], [-10.5, 1.663]],
			['connected', ['E_DIR'], ['UE'], [25.65, 15.11]]
		]);
		assert.deepStrictEqual([report.findings[0].message, report.findings[2].message], [
			'The net "E_DIR" could not be routed: the router found no way between U1.PK7 and UE.DIR that keeps the rules. Give it room around these pins: move the parts beside them apart, turn one, or widen the board, and check again.',
			'The net "E_DIR" is in 2 pieces that no copper joins: U1.PK7 | UE.DIR.'
		]);
		// The pad of the pin on several pads that is cut off is named by its number (D195).
		assert.ok(report.findings[1].message.endsWith(' | U1.GND (pad 81).'), report.findings[1].message);
		// No name of the router's own is in what the report says.
		assert.deepStrictEqual(JSON.stringify(report).match(/\b(pad|hole|laid)_\d+/g), null);
	});

	test('criterion 51: the board as its agent left it, with its two TO-220s at 2.54 mm in holes of 1.1, is ok', () => {
		const built = build(PRINTER_BOARD);
		const leads = built.layout.pads.filter(pad => pad.part === 'QBED').map(pad => [pad.pin, Number((pad.at[0] - 20.46).toFixed(6)), pad.drill]);
		assert.deepStrictEqual(leads, [['1', -2.54, [1.1, 1.1]], ['2', 0, [1.1, 1.1]], ['3', 2.54, [1.1, 1.1]]]);
		const report = baseHalfBoardReport(built);
		assert.deepStrictEqual([report.ok, report.findings, notDrawn(built), report.vias, report.copperLength], [true, [], [], 54, 2014.325]);
	});

	test('criteria 81 to 83: a run whose firmware switches both heaters on holds the copper of each net to its current, and each MOSFET to its heat', async () => {
		const result = await runBaseHalfBoardCommand(JSON.stringify({ run: 'printer.board.json', for: 0.05 }), folder);
		const report = result.output as IBaseHalfBoardRunReport;
		// The firmware switches both on 12 microseconds after the reset. The regulator's input, which the trial's file gives no rating
		// of, is held to none (D196): before, a typical regulator's 6.5 V stood in for its own.
		assert.deepStrictEqual([result.exitCode, report.findings.map(finding => [finding.kind, finding.where, finding.at]), report.figures?.U2?.unchecked?.inputVolts], [1, [
			['over rating', 'QBED.S', 0.000012],
			['over rating', 'JBED.1', 0.000012],
			['over rating', 'J1.V12', 0.000012],
			['over rating', 'QHE.D', 0.000012],
			['over rating', 'JBED.2', 0.000012]
		], 'the most voltage of its input is not held']);
		const said = new Map(report.findings.map(finding => [finding.where, finding.message]));
		// The hot end's cartridge of 40 W at 12 V, 3.6 ohms, through its IRLB8721 of 0.0087 ohms: 12 / 3.6087 = 3.33 A, which
		// needs 1.58 mm of copper 0.035 mm thick to warm 10 °C: I = 0.048 × 10^0.44 × A^0.725 gives A = 85.7 square mils.
		assert.strictEqual(said.get('QHE.D'), 'The copper of the net "HE_SW" at QHE.D carries 3.33 A, which needs 1.58 mm of copper 0.035 mm thick to warm no more than 10 °C above the air (IPC-2221, outer layers); its traces are 1.2 mm wide. A "width" of 1.6 mm or more for the net, thicker copper ("copper": 0.07 in the rules), or a larger "rise" keeps it in its rating.');
		// The bed's 120 W at 12 V, 1.2 ohms: 12 / 1.2087 = 9.93 A, which needs 7.12 mm, where the narrowest of its copper is its
		// trace of 1.5 mm on the bottom.
		assert.strictEqual(said.get('JBED.2'), 'The copper of the net "BED_SW" at JBED.2 carries 9.93 A, which needs 7.12 mm of copper 0.035 mm thick to warm no more than 10 °C above the air (IPC-2221, outer layers); at its narrowest, within 5 mm of the pin, its copper is 1.47 mm wide on both sides together, at [20.5, -39.2] on the bottom. At QBED.D it is 1.47 mm wide for 9.93 A, which needs 7.12 mm, at [20.5, -34.5] on the bottom. Wider copper there, thicker copper ("copper": 0.07 in the rules), or a larger "rise" keeps it in its rating.');
		// The ground carries both heaters' currents and the regulator's back to J1: 13.3 A there.
		assert.ok(said.get('QBED.S')!.includes('its copper is 3.03 mm wide on both sides together, at [23.7, -33.5] on the bottom. At J1.GND it is 9.79 mm wide for 13.3 A, which needs 10.6 mm, at [45.5, -40.5] on the bottom.'), said.get('QBED.S'));
		// Each MOSFET's heat by hand: its current squared times its 0.0087 ohms. Its file gives no most temperature of its junction,
		// so its junction is held to none and is not worked out (D196), and the report says so.
		const figure = (value: number) => Number(value.toPrecision(3));
		const bed = 12 / (144 / 120 + 0.0087), hotEnd = 12 / (144 / 40 + 0.0087);
		const parts = report.currents?.parts ?? {};
		assert.deepStrictEqual([parts['QBED']?.watts, parts['QBED']?.junction, parts['QHE']?.watts, parts['QHE']?.junction], [figure(bed * bed * 0.0087), undefined, figure(hotEnd * hotEnd * 0.0087), undefined]);
		assert.deepStrictEqual([parts['QBED']?.watts, parts['QHE']?.watts, report.figures?.QBED?.unchecked?.junction !== undefined], [0.858, 0.0962, true]);
		assert.deepStrictEqual(report.findings.filter(finding => finding.where === 'QBED' || finding.where === 'QHE'), []);
	});
});
