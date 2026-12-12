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
 * Firmware for an ATmega2560, assembled by hand, as the lines of its HEX
 * file: it turns its ADC on at 16 MHz over 128 and reads A3, then waits 767
 * cycles and reads A10, choosing it as the Arduino core's analogRead does on
 * that chip, ADCSRB's MUX5 first and ADMUX three cycles after, so that its
 * multiplexer has A11 between the two writes.
 *
 * 0000 ldi r16, 0x87; sts ADCSRA, r16    ADEN, over 128
 * 0003 ldi r16, 0x00; sts ADCSRB, r16    MUX5 0
 * 0006 ldi r16, 0x43; sts ADMUX, r16     AVCC, channel 3
 * 0009 ldi r16, 0xC7; sts ADCSRA, r16    ADSC
 * 000C lds r16, ADCSRA; sbrc r16, 6; rjmp 000C
 * 0010 ldi r17, 0; dec r17; brne 0011    767 cycles
 * 0013 ldi r16, 0x08; sts ADCSRB, r16    MUX5 1: channel 0x23, A11
 * 0016 ldi r16, 0x42; sts ADMUX, r16     channel 0x22, A10
 * 0019 ldi r16, 0xC7; sts ADCSRA, r16    ADSC
 * 001C lds r16, ADCSRA; sbrc r16, 6; rjmp 001C
 * 0020 rjmp 0020
 */
const TWO_WRITES_FIRMWARE = [
	':1000000007E800937A0000E000937B0003E400938C',
	':100010007C0007EC00937A0000917A0006FDFCCF8B',
	':1000200010E01A95F1F708E000937B0002E40093DA',
	':100030007C0007EC00937A0000917A0006FDFCCF6B',
	':02004000FFCFF0',
	':00000001FF',
	''
].join('\n');

/**
 * An ATmega328P's sample-and-hold under its own firmware
 * (docs/specs/board-running.md, "What the chip measures", criterion 175,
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
		await fs.writeFile(join(folder, 'two.hex'), TWO_WRITES_FIRMWARE);
		await fs.writeFile(join(folder, 'mega.board.json'), JSON.stringify({
			board: 1,
			outline: { rect: [70, 50], round: 2 },
			parts: [
				{ name: 'J1', footprint: 'pinrow2', at: [-31, 0], rotate: 90, value: 'supply 5 V', pins: { VCC: 1, GND: 2 }, model: { is: 'supply', volts: { VCC: 5, GND: 0 } } },
				{ name: 'U1', footprint: 'tqfp100', at: [0, 0], value: 'ATmega2560', pins: { VCC: [10, 31, 61, 80], GND: [11, 32, 62, 81, 99], AVCC: 100, PF3: 94, PK3: 86, PK2: 87 }, model: { is: 'atmega2560', clock: 16000000, firmware: 'two.hex' } },
				{ name: 'R1', footprint: '0603', at: [24, 6], value: '820k', model: 'resistor' },
				{ name: 'R2', footprint: '0603', at: [24, -6], value: '270k', model: 'resistor' }
			],
			nets: [
				{ name: '5V', pins: ['J1.VCC', 'U1.VCC', 'U1.AVCC', 'U1.PF3', 'R1.1'] },
				{ name: 'GND', pins: ['J1.GND', 'U1.GND', 'U1.PK3', 'R2.2'] },
				{ name: 'A10', pins: ['U1.PK2', 'R1.2', 'R2.1'] }
			]
		}, undefined, '\t'));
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

	test('820k over 270k read after 5 V reads over its net by what the 14 pF kept, by where the ADC\'s clock stood, and says why; 10k over 3.3k, or 100 nF at the pin, reads its net (criterion 175)', async () => {
		// 5 x 270 / 1090 = 1.2385 V, 253.65 steps, behind 203.1 kilohms: with its own 100 the time constant is 4.2437 us. analogRead
		// chooses A1 and sets ADSC a few cycles later; the conversion starts at the next rising edge of the ADC's clock of 125 kHz,
		// which its prescaler gives from the cycle ADEN was set, and holds 1.5 of its cycles after: 12.25 to 20.19 us on A1 by where
		// the prescaler stands. Here it stood so that A1 had 18.5 us and a little more, from the 5 V A0 left: e^(-4.359) = 0.0128
		// of the way, 1.2866 V, 263.5 steps; past 18.72 us, below 263 steps. The run read 263 and 262.
		const high = await said('high.board.json', 0.01);
		assert.ok(high.lines.every(line => line.a === 1023 && (line.b === 263 || line.b === 262)) && high.lines.some(line => line.b === 263), JSON.stringify(high.lines));
		assert.match(high.report.analog?.['U1.PC1']?.note ?? '', /^U1\.PC1 read 1\.29 V at [0-9.]+ s where its net was at 1\.24 V: U1's ADC took it on its sample-and-hold of 14 pF for 18\.5 \u00b5s, from the 5 V it held before, through the source's 203 k\u03a9 and its own 100 k\u03a9: 4\.36 of their time constant of 4\.24 \u00b5s\.$/);
		// 5 x 3.3 / 13.3 = 1.2406 V, 254.08 steps, behind 2.48 kilohms: 1.4347 us, of which 12.25 us at least are 8.5, 0.0002 of the way.
		const low = await said('low.board.json', 0.01);
		assert.ok(low.lines.every(line => line.a === 1023 && line.b === 254), JSON.stringify(low.lines));
		assert.strictEqual(low.report.analog?.['U1.PC1']?.note, undefined);
		// 100 nF at the pin, charged through 203.1 kilohms in its 20.3 ms by 0.2 s, takes the 14 pF's charge for 0.5 mV: its net's 253.
		const held = await said('held.board.json', 0.2);
		assert.ok(held.lines.every(line => line.a === 1023 && line.b === 253), JSON.stringify(held.lines));
	});

	test('an ATmega2560 that chooses A10 by two writes, MUX5 before ADMUX, has what A3 left on its sample-and-hold, less what A11 took between the writes (criterion 175)', async () => {
		const result = await runBaseHalfBoardCommand(JSON.stringify({ run: 'mega.board.json', for: 0.01 }), folder);
		const report = result.output as IBaseHalfBoardRunReport & { readonly error?: string };
		assert.strictEqual(report.error, undefined, report.error);
		// A3 on 5 V left 5 V on the 14 pF. A11 on the ground had it for the 3 cycles between the two writes, 187.5 ns, through
		// the chip's own 100 kilohms alone: 5 e^(-0.1875 / 1.4) = 4.3733 V. A10, 1.2385 V behind 203.1 kilohms, then had it until
		// it held, 1.5 cycles of the ADC's clock after the edge that followed ADSC, 3 cycles after the second write: 19.3 us here,
		// as the note says, e^(-4.548) = 0.010588 of the way from 4.3733 V, 1.27169 V, 260.4 steps. From A11's 0 V over the whole
		// gap it would read 250, and from A3's 5 V without A11's 3 cycles 261.
		const a10 = report.analog?.['U1.PK2'];
		assert.strictEqual(a10?.reads, 260);
		assert.match(a10?.note ?? '', /^U1\.PK2 read 1\.27 V at [0-9.]+ s where its net was at 1\.24 V: U1's ADC took it on its sample-and-hold of 14 pF for 19\.3 \u00b5s, from the 4\.37 V it held before, through the source's 203 k\u03a9 and its own 100 k\u03a9: 4\.55 of their time constant of 4\.24 \u00b5s\.$/);
	});
});
