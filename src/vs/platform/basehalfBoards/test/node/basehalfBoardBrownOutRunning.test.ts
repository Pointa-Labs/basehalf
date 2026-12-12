/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from '../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfBoardRunReport } from '../../common/basehalfBoardRun.js';
import { runBaseHalfBoardCommand } from '../../node/basehalfBoardCommand.js';
import { CHIPS_ATMEGA328P_FIRMWARE } from './basehalfBoardChipsFirmware.js';

/**
 * A chip's brown-out detector with the engine's microcontroller
 * (docs/specs/board-running.md, "Its brown-out detector", criterion 168,
 * D245): an ATmega328P at 16 MHz with an Uno's fuses, whose firmware prints
 * how often it started, a count its working memory keeps through a reset
 * that is no power-on, and MCUSR at each start.
 */
suite('BaseHalf boards: an ATmega328P\'s brown-out detector resets its firmware, which finds BORF in MCUSR (D245)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let folder: string;
	const button = { pads: [{ pin: 1, at: [-2.2, 0], size: [1.2, 1.8] }, { pin: 2, at: [2.2, 0], size: [1.2, 1.8] }] };
	/** 5 V with 10 ohms inside; the chip on it, with its fuses or none; 8 ohms a button puts across it; its serial line on a test point. */
	const board = (fuses: object | undefined) => JSON.stringify({
		board: 1,
		outline: { rect: [60, 40], round: 2 },
		parts: [
			{ name: 'J1', footprint: 'pinrow2', at: [-25, 0], rotate: 90, pins: { VBAT: 1, GND: 2 }, model: { is: 'supply', volts: { VBAT: 5, GND: 0 }, ohms: 10 } },
			{ name: 'U1', footprint: 'tqfp32', at: [0, 0], value: 'ATmega328P', pins: { GND: 3, VCC: 4, PD0: 30, PD1: 31 }, model: { is: 'atmega328p', clock: 16000000, firmware: 'atmega328p.hex', ...fuses ? { fuses } : {} } },
			{ name: 'SW1', footprint: button, at: [20, -12], value: 'load', model: 'button' },
			{ name: 'RL', footprint: '2512', at: [20, 0], value: '8', model: { is: 'resistor', watts: 2 } },
			{ name: 'R2', footprint: '0603', at: [-6, 14], value: '10k', model: 'resistor' },
			{ name: 'TP1', footprint: { pads: [{ pin: 1, at: [-1.27, 0], size: [1.5, 1.5] }, { pin: 2, at: [1.27, 0], size: [1.5, 1.5] }] }, at: [-15, 14], value: 'serial' }
		],
		nets: [
			{ name: '5V', pins: ['J1.VBAT', 'U1.VCC', 'SW1.1', 'R2.1'] },
			{ name: 'GND', pins: ['J1.GND', 'U1.GND', 'RL.2'] },
			{ name: 'LOAD', pins: ['SW1.2', 'RL.1'] },
			{ name: 'TX', pins: ['U1.PD1', 'TP1.1'] },
			{ name: 'RX', pins: ['U1.PD0', 'TP1.2', 'R2.2'] }
		]
	});

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-brown-out-'));
		await fs.writeFile(join(folder, 'uno.board.json'), board({ low: '0xFF', high: '0xDE', extended: '0xFD' }));
		await fs.writeFile(join(folder, 'bare.board.json'), board(undefined));
		await fs.writeFile(join(folder, 'atmega328p.hex'), CHIPS_ATMEGA328P_FIRMWARE);
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	/** The report of a run, which ran whatever it found. */
	const run = async (request: object): Promise<IBaseHalfBoardRunReport> => {
		const report = (await runBaseHalfBoardCommand(JSON.stringify(request), folder)).output as unknown as IBaseHalfBoardRunReport;
		assert.strictEqual(report.ran, 0.5, JSON.stringify(report));
		return report;
	};

	test('8 ohms across 5 V with 10 ohms inside leave 2.22 V, below 2.675 V: the chip is reset, and its firmware starts again 66.025 ms after the load goes, its count kept and BORF in MCUSR (criterion 168)', async () => {
		const uno = await run({ run: 'uno.board.json', for: 0.5, press: [{ part: 'SW1', at: 0.2, for: 0.1 }] });
		assert.deepStrictEqual([uno.findings.map(finding => [finding.kind, finding.where]), uno.chip?.resets, uno.chip?.powered, uno.serial[0].text],
			[[], [{ at: 0.2, cause: 'brown-out' }], undefined, 'start 1 mode 0 mcusr 01\r\nstart 2 mode 0 mcusr 04\r\n']);
		// Without fuses its detector is off: it runs on at 2.2 V, below what 16 MHz needs, and starts once.
		const bare = await run({ run: 'bare.board.json', for: 0.5, press: [{ part: 'SW1', at: 0.2, for: 0.1 }] });
		assert.deepStrictEqual([bare.findings.map(finding => [finding.kind, finding.where]), bare.chip?.resets, bare.serial[0].text],
			[[['low supply', 'U1.VCC']], undefined, 'start 1 mode 0 mcusr 01\r\n']);
	});
});
