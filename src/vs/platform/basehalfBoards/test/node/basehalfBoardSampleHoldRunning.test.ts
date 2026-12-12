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
import { INPUTS_FIRMWARE } from './basehalfBoardGivenFirmware.js';

/**
 * An ATmega328P's sample-and-hold under its own firmware
 * (docs/specs/board-running.md, "What the chip measures", criterion 177,
 * D246): a sketch the Arduino command line built reads A0 and then A1 every
 * 10 ms, as `analogRead` does, choosing each channel and starting at once.
 * A0 is on 5 V; A1 on a divider of 820 and 270 kilohms reads over its net by
 * what its 14 pF kept of A0, and one of 10 and 3.3 kilohms, or the first with
 * 100 nF at the pin, reads its net.
 */
suite('BaseHalf boards: an ATmega328P\'s sample-and-hold under its own firmware (D246)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let folder: string;
	/** The board: 5 V, the chip at 16 MHz, A0 on the 5 V, A1 on a divider, and a capacitor at A1 where given. */
	const board = (upper: string, lower: string, capacitor?: string) => JSON.stringify({
		board: 1,
		outline: { rect: [60, 40], round: 2 },
		parts: [
			{ name: 'J1', footprint: 'pinrow2', at: [-26, 0], rotate: 90, value: 'supply 5 V', pins: { VCC: 1, GND: 2 }, model: { is: 'supply', volts: { VCC: 5, GND: 0 } } },
			{ name: 'U1', footprint: 'tqfp32', at: [-6, 0], value: 'ATmega328P', pins: { GND: 3, VCC: 4, PC0: 23, PC1: 24, PD0: 30, PD1: 31 }, model: { is: 'atmega328p', clock: 16000000, firmware: 'inputs.hex' } },
			{ name: 'R1', footprint: '0603', at: [14, 6], value: upper, model: 'resistor' },
			{ name: 'R2', footprint: '0603', at: [14, -6], value: lower, model: 'resistor' },
			...capacitor ? [{ name: 'C1', footprint: '0603', at: [20, 0], value: capacitor, model: 'capacitor' }] : [],
			{ name: 'TP1', footprint: 'pinrow2', at: [24, 14], value: 'serial' }
		],
		nets: [
			{ name: '5V', pins: ['J1.VCC', 'U1.VCC', 'U1.PC0', 'R1.1'] },
			{ name: 'GND', pins: ['J1.GND', 'U1.GND', 'R2.2', ...capacitor ? ['C1.2'] : []] },
			{ name: 'A1', pins: ['U1.PC1', 'R1.2', 'R2.1', ...capacitor ? ['C1.1'] : []] },
			{ name: 'RX', pins: ['U1.PD0', 'TP1.1'] },
			{ name: 'TX', pins: ['U1.PD1', 'TP1.2'] }
		]
	}, undefined, '\t');

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-sample-hold-'));
		await fs.writeFile(join(folder, 'inputs.hex'), INPUTS_FIRMWARE);
		await fs.writeFile(join(folder, 'high.board.json'), board('820k', '270k'));
		await fs.writeFile(join(folder, 'low.board.json'), board('10k', '3.3k'));
		await fs.writeFile(join(folder, 'held.board.json'), board('820k', '270k', '100nF'));
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	/** What the firmware said every 10 ms after `from` seconds: its millis(), and A0's and A1's readings. */
	const said = async (file: string, from: number) => {
		const result = await runBaseHalfBoardCommand(JSON.stringify({ run: file, for: 0.3 }), folder);
		const report = result.output as IBaseHalfBoardRunReport & { readonly error?: string };
		assert.strictEqual(report.error, undefined, report.error);
		assert.deepStrictEqual([result.exitCode, report.ok, report.findings], [0, true, []]);
		const lines = report.serial[0].text.split(/\r?\n/).filter(line => line.startsWith('T ')).map(line => {
			const [, ms, , a, , b] = line.split(' ');
			return { ms: Number(ms), a: Number(a), b: Number(b) };
		}).filter(line => line.ms >= from * 1000);
		assert.ok(lines.length >= 9, String(lines.length));
		return { lines, report };
	};

	test('820k over 270k read after 5 V reads over its net by what the 14 pF kept, and says why; 10k over 3.3k, or 100 nF at the pin, reads its net (criterion 177)', async () => {
		// 5 x 270 / 1090 = 1.2385 V, 253.65 steps, behind 203.1 kilohms: with its own 100 the time constant is 4.2437 us. analogRead
		// chooses A1 and starts a few cycles later, and the hold is 1.5 cycles of the ADC's 125 kHz after: 12.25 to 12.375 us on A1,
		// from the 5 V A0 left, leave e^(-2.887) = 0.0557 to e^(-2.916) = 0.0541 of the way: 1.4482 to 1.4421 V, 296.6 to 295.3
		// steps. The run's 12.3 us read 295 every time.
		const high = await said('high.board.json', 0.01);
		assert.ok(high.lines.every(line => line.a === 1023 && line.b === 295), JSON.stringify(high.lines));
		assert.match(high.report.analog?.['U1.PC1']?.note ?? '', /^U1\.PC1 read 1\.45 V at [0-9.]+ s where its net was at 1\.24 V: U1's ADC took it on its sample-and-hold of 14 pF for 12\.3 \u00b5s, from the 5 V it held before, through the source's 203 k\u03a9 and its own 100 k\u03a9: 2\.9 of their time constant of 4\.24 \u00b5s\.$/);
		// 5 x 3.3 / 13.3 = 1.2406 V, 254.08 steps, behind 2.48 kilohms: 1.4347 us, of which 12.3 us are 8.6, 0.0002 of the way.
		const low = await said('low.board.json', 0.01);
		assert.ok(low.lines.every(line => line.a === 1023 && line.b === 254), JSON.stringify(low.lines));
		assert.strictEqual(low.report.analog?.['U1.PC1']?.note, undefined);
		// 100 nF at the pin, charged through 203.1 kilohms in its 20.3 ms by 0.2 s, takes the 14 pF's charge for 0.5 mV: its net's 253.
		const held = await said('held.board.json', 0.2);
		assert.ok(held.lines.every(line => line.a === 1023 && line.b === 253), JSON.stringify(held.lines));
	});
});
