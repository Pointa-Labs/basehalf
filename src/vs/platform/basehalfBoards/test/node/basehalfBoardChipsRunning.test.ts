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
import { CHIPS_EEPROM, CHIPS_ATMEGA2560_FIRMWARE, CHIPS_ATMEGA328P_FIRMWARE, TINY_EEPROM, TINY_EEPROM_FIRMWARE, TINY_WATCHDOG_FIRMWARE } from './basehalfBoardChipsFirmware.js';

/**
 * What an AVR chip does of itself with the engine's microcontroller
 * (docs/specs/board-running.md, "What a chip does of itself", criteria 125 to
 * 128, D212): its EEPROM, erased at a new chip, written, kept through a
 * power-down, and written from the Arduino command line's .eep file; its
 * watchdog's reset, fed, its interrupt, and its interrupt and then its reset,
 * at its oscillator's frequency, with the cause in MCUSR; and what is not run
 * of it said beside it. The firmware is compiled from a sketch whose pins A0,
 * A1, and A2, tied to the ground by buttons held for the whole run, choose
 * what it does.
 */
suite('BaseHalf boards: an AVR chip\'s EEPROM, its watchdog, and what is not run of it (D212)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let folder: string;

	const button = { pads: [{ pin: 1, at: [-2.2, 0], size: [1.2, 1.8] }, { pin: 2, at: [2.2, 0], size: [1.2, 1.8] }] };
	/**
	 * A board of 5 V through a key that is closed at rest; the chip; three buttons that tie its A0, A1, and A2 to the ground;
	 * a light through 330 ohms on its pin 13; and its serial lines on a header, the receiving one held high.
	 */
	const board = (chip: 'atmega328p' | 'atmega2560') => {
		const mega = chip === 'atmega2560';
		const pin = mega ? { LED: 'PB7', A0: 'PF0', A1: 'PF1', A2: 'PF2', RX: 'PE0', TX: 'PE1' } : { LED: 'PB5', A0: 'PC0', A1: 'PC1', A2: 'PC2', RX: 'PD0', TX: 'PD1' };
		return JSON.stringify({
			board: 1,
			outline: { rect: [60, 40], round: 2 },
			parts: [
				{ name: 'J1', footprint: 'pinrow2', at: [-25, 0], rotate: 90, pins: { VBAT: 1, GND: 2 }, model: { is: 'supply', volts: { VBAT: 5, GND: 0 } } },
				{ name: 'SW9', footprint: button, at: [-15, -12], value: 'key', model: { is: 'button', normally: 'closed' } },
				mega
					? { name: 'U1', footprint: 'tqfp100', at: [0, 0], value: 'ATmega2560', pins: { VCC: [10, 31, 61, 80], GND: [11, 32, 62, 81, 99], PB7: 26, PF0: 97, PF1: 96, PF2: 95, PE0: 2, PE1: 3 }, model: { is: 'atmega2560', clock: 16000000, firmware: 'atmega2560.hex' } }
					: { name: 'U1', footprint: 'tqfp32', at: [0, 0], value: 'ATmega328P', pins: { GND: 3, VCC: 4, PB5: 17, PC0: 23, PC1: 24, PC2: 25, PD0: 30, PD1: 31 }, model: { is: 'atmega328p', clock: 16000000, firmware: 'atmega328p.hex' } },
				...['SW1', 'SW2', 'SW3'].map((name, index) => ({ name, footprint: button, at: [20, -12 + 8 * index], value: `A${index}`, model: 'button' })),
				{ name: 'R1', footprint: '0603', at: [12, 14], value: '330', model: 'resistor' },
				{ name: 'D1', footprint: '0603', at: [16, 14], value: 'red', pins: { A: 1, K: 2 }, model: 'led' },
				{ name: 'R2', footprint: '0603', at: [-6, 14], value: '10k', model: 'resistor' },
				{ name: 'TP1', footprint: { pads: [{ pin: 1, at: [-1.27, 0], size: [1.5, 1.5] }, { pin: 2, at: [1.27, 0], size: [1.5, 1.5] }] }, at: [-15, 14], value: 'serial' }
			],
			nets: [
				{ name: 'BAT', pins: ['J1.VBAT', 'SW9.1'] },
				{ name: '5V', pins: ['SW9.2', 'U1.VCC', 'R2.1'] },
				{ name: 'GND', pins: ['J1.GND', 'U1.GND', 'D1.K', 'SW1.2', 'SW2.2', 'SW3.2'] },
				{ name: 'M0', pins: [`U1.${pin.A0}`, 'SW1.1'] },
				{ name: 'M1', pins: [`U1.${pin.A1}`, 'SW2.1'] },
				{ name: 'M2', pins: [`U1.${pin.A2}`, 'SW3.1'] },
				{ name: 'LED', pins: [`U1.${pin.LED}`, 'R1.1'] },
				{ name: 'LED_A', pins: ['R1.2', 'D1.A'] },
				{ name: 'TX', pins: [`U1.${pin.TX}`, 'TP1.1'] },
				{ name: 'RX', pins: [`U1.${pin.RX}`, 'TP1.2', 'R2.2'] }
			]
		});
	};
	/** An ATtiny85 at 8 MHz on 5 V through a key closed at rest, its five pins on test points, which the tests watch. */
	const tiny = JSON.stringify({
		board: 1,
		outline: { rect: [40, 30], round: 2 },
		parts: [
			{ name: 'J1', footprint: 'pinrow2', at: [-15, 0], rotate: 90, pins: { VBAT: 1, GND: 2 }, model: { is: 'supply', volts: { VBAT: 5, GND: 0 } } },
			{ name: 'SW9', footprint: button, at: [-8, -10], value: 'key', model: { is: 'button', normally: 'closed' } },
			{ name: 'U1', footprint: 'dip8', at: [3, 0], value: 'ATtiny85', pins: { PB5: 1, PB3: 2, PB4: 3, GND: 4, PB0: 5, PB1: 6, PB2: 7, VCC: 8 }, model: { is: 'attiny85', clock: 8000000, firmware: 'tiny1.hex' } },
			{ name: 'TP1', footprint: { pads: [0, 1, 2, 3, 4].map(index => ({ pin: index + 1, at: [-5.08 + 2.54 * index, 0], size: [1.5, 1.5] })) }, at: [3, 10], value: 'test points' }
		],
		nets: [
			{ name: 'BAT', pins: ['J1.VBAT', 'SW9.1'] },
			{ name: '5V', pins: ['SW9.2', 'U1.VCC'] },
			{ name: 'GND', pins: ['J1.GND', 'U1.GND'] },
			...['ERASED', 'MARKED', 'WATCHDOG', 'WRITTEN', 'KEPT'].map((name, index) => ({ name, pins: [`U1.PB${index}`, `TP1.${index + 1}`] }))
		]
	});

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-chips-'));
		await fs.writeFile(join(folder, 'atmega328p.board.json'), board('atmega328p'));
		await fs.writeFile(join(folder, 'atmega2560.board.json'), board('atmega2560'));
		await fs.writeFile(join(folder, 'tiny.board.json'), tiny);
		await fs.writeFile(join(folder, 'atmega328p.hex'), CHIPS_ATMEGA328P_FIRMWARE);
		await fs.writeFile(join(folder, 'atmega2560.hex'), CHIPS_ATMEGA2560_FIRMWARE);
		await fs.writeFile(join(folder, 'chips.eep'), CHIPS_EEPROM);
		await fs.writeFile(join(folder, 'tiny1.hex'), TINY_EEPROM_FIRMWARE);
		await fs.writeFile(join(folder, 'tiny1.eep'), TINY_EEPROM);
		await fs.writeFile(join(folder, 'tiny2.hex'), TINY_WATCHDOG_FIRMWARE);
		await fs.writeFile(join(folder, 'cut.eep'), ':0400000012345678E8\n');
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	const run = async (request: object): Promise<IBaseHalfBoardRunReport> => {
		const result = await runBaseHalfBoardCommand(JSON.stringify(request), folder);
		assert.strictEqual(result.exitCode, 0, JSON.stringify(result.output));
		return result.output as unknown as IBaseHalfBoardRunReport;
	};
	/** The buttons that tie A0, A1, and A2 to the ground for a mode, held from 0 for the whole run. */
	const mode = (value: number, time: number) => [1, 2, 4].flatMap((bit, index) => value & bit ? [{ part: `SW${index + 1}`, at: 0, for: time }] : []);

	test('an ATmega328P\'s EEPROM reads 0xFF erased, takes a byte in 3.4 ms and keeps it through a power-down, wraps an address beyond it, and reads the .eep the command line wrote (criterion 125)', async () => {
		const erased = await run({ run: 'atmega328p.board.json', for: 0.5, press: mode(1, 0.5) });
		assert.deepStrictEqual([erased.findings, erased.serial[0].text], [[], 'start 1 mode 1 mcusr 01\r\ne0 FF FF FF FF last FF\r\ne100 FF now 01 wraps 01 took 3400\r\n']);
		// Its key turned off from 0.4 s to 0.5 s: the second start reads the byte the first wrote, and memory starts at 0 again.
		const kept = await run({ run: 'atmega328p.board.json', for: 1, eeprom: 'chips.eep', press: [...mode(1, 1), { part: 'SW9', at: 0.4, for: 0.1 }] });
		assert.deepStrictEqual([kept.chip?.powered, kept.serial[0].text], [[[0, 0.4], [0.5, 1]],
			'start 1 mode 1 mcusr 01\r\ne0 12 34 56 78 last FF\r\ne100 FF now 01 wraps 01 took 3400\r\nstart 1 mode 1 mcusr 01\r\ne0 12 34 56 78 last FF\r\ne100 01 now 02 wraps 02 took 3400\r\n']);
	});

	test('an ATmega2560\'s 4 KB and an ATtiny85\'s 512 bytes alike, at their own addresses (criterion 125)', async () => {
		const mega = await run({ run: 'atmega2560.board.json', for: 1, eeprom: 'chips.eep', press: [...mode(1, 1), { part: 'SW9', at: 0.4, for: 0.1 }] });
		assert.deepStrictEqual(mega.serial[0].text, 'start 1 mode 1 mcusr 01\r\ne0 12 34 56 78 last FF\r\ne100 FF now 01 wraps 01 took 3400\r\nstart 1 mode 1 mcusr 01\r\ne0 12 34 56 78 last FF\r\ne100 01 now 02 wraps 02 took 3400\r\n');
		// Erased, then written once its byte took its 3.4 ms; after its power came back, the byte the first start wrote.
		const watch = ['ERASED', 'MARKED', 'WRITTEN', 'KEPT'];
		const tinyErased = await run({ run: 'tiny.board.json', for: 0.2, press: [{ part: 'SW9', at: 0.05, for: 0.05 }], watch });
		const high = (report: IBaseHalfBoardRunReport, net: string) => report.watched![net].at.filter(([, level]) => level === 'high').map(([at]) => at);
		assert.deepStrictEqual(watch.map(net => high(tinyErased, net)), [[0.003419, 0.103419], [], [0.003419, 0.103419], [0.103419]]);
		const tinyMarked = await run({ run: 'tiny.board.json', for: 0.05, eeprom: 'tiny1.eep', watch });
		assert.deepStrictEqual(watch.map(net => high(tinyMarked, net)), [[], [0.003419], [0.003419], []]);
	});

	test('an EEPROM\'s file that is cut, or given to an RP2040, is refused in words (criterion 126)', async () => {
		const cut = await runBaseHalfBoardCommand(JSON.stringify({ run: 'atmega328p.board.json', for: 0.1, eeprom: 'cut.eep' }), folder);
		assert.deepStrictEqual([cut.exitCode, (cut.output as { error: string }).error], [1, 'The EEPROM\'s file cut.eep is cut: it has no last record.']);
		const wrongName = await runBaseHalfBoardCommand(JSON.stringify({ run: 'atmega328p.board.json', for: 0.1, eeprom: 'chips.bin' }), folder);
		assert.match((wrongName.output as { error: string }).error, /^"eeprom" names the file an AVR chip's EEPROM is written from: an Intel HEX file, whose name ends in \.eep or \.hex/);
	});

	test('a watchdog left to run out resets the chip 262,144 cycles of its 114.2 kHz after its last WDR, again and again; the firmware starts again, reads WDRF, and finds its .noinit count (criterion 127)', async () => {
		const report = await run({ run: 'atmega328p.board.json', for: 5, press: mode(2, 5) });
		assert.deepStrictEqual([report.ok, report.chip?.resets, report.serial[0].text], [true, [{ at: 2.295916, cause: 'watchdog' }, { at: 4.591831, cause: 'watchdog' }],
			'start 1 mode 2 mcusr 01\r\nhang\r\nstart 2 mode 2 mcusr 08\r\nhang\r\nstart 3 mode 2 mcusr 08\r\nhang\r\n']);
		// 2.2955 s after the WDR of wdt_enable(), which each start of its firmware comes to 0.43 ms after its reset.
		const [first, second] = report.chip!.resets!.map(reset => reset.at);
		assert.ok(Math.abs(second - first - first) < 2e-6 && first - 262144 / 114200 > 0 && first - 262144 / 114200 < 0.001, JSON.stringify([first, second]));
	});

	test('a watchdog fed in the loop never resets the chip; one in its interrupt mode interrupts every 2048 cycles of its oscillator, 17.93 ms; one in its interrupt and reset mode interrupts and then resets (criterion 127)', async () => {
		const fed = await run({ run: 'atmega328p.board.json', for: 10, press: mode(3, 10) });
		assert.deepStrictEqual([fed.ok, fed.chip?.resets, fed.serial[0].text], [true, undefined, 'start 1 mode 3 mcusr 01\r\n']);
		// The light toggles at each interrupt: rising every second one, 27.88 times a second.
		const interrupt = await run({ run: 'atmega328p.board.json', for: 1, press: mode(4, 1) });
		assert.deepStrictEqual([interrupt.chip?.resets, interrupt.nets['LED'].frequency, interrupt.nets['LED'].duty], [undefined, 27.88, 0.5]);
		assert.ok(Math.abs(interrupt.nets['LED'].frequency! - 114200 / 2048 / 2) < 0.01);
		const both = await run({ run: 'atmega328p.board.json', for: 0.1, press: mode(5, 0.1) });
		assert.deepStrictEqual(both.chip?.resets, [{ at: 0.036301, cause: 'watchdog' }, { at: 0.072602, cause: 'watchdog' }]);
		// The interrupt 17.93 ms after its start, then the reset a time-out later, which cuts the line it was sending.
		assert.match(both.serial[0].text, /^start 1 mode 5 mcusr 01\r\nbite 18328start 2 mode 5 mcusr 08\r\nbite 18328start 3 mode 5 mcusr 08\r\n/);
	});

	test('an ATmega2560\'s and an ATtiny85\'s watchdogs reset at their own oscillators, 122.4 and 120.1 kHz (criterion 127)', async () => {
		const mega = await run({ run: 'atmega2560.board.json', for: 3, press: mode(2, 3) });
		assert.deepStrictEqual([mega.chip?.resets, mega.serial[0].text], [[{ at: 2.142143, cause: 'watchdog' }], 'start 1 mode 2 mcusr 01\r\nhang\r\nstart 2 mode 2 mcusr 08\r\nhang\r\n']);
		const tinyReset = await run({ run: 'tiny.board.json', for: 5, firmware: 'tiny2.hex', watch: ['WATCHDOG', 'KEPT'] });
		assert.deepStrictEqual(tinyReset.chip?.resets, [{ at: 2.183719, cause: 'watchdog' }, { at: 4.367437, cause: 'watchdog' }]);
		// Its PB2 high from each start the watchdog made, as WDRF says.
		assert.deepStrictEqual(tinyReset.watched!['WATCHDOG'].at.filter(([, level]) => level === 'high').map(([at]) => at), [2.183722, 4.36744]);
	});

	test('sleep is said beside the chip at the write of SMCR\'s SE, and the comparator turned off is not (criterion 128)', async () => {
		const report = await run({ run: 'atmega328p.board.json', for: 0.1, press: mode(6, 0.1) });
		assert.deepStrictEqual([report.chip?.notRun, report.serial[0].text], [
			[{ block: 'sleep', at: 0.000435, register: 'SMCR', says: 'SLEEP goes on to the next instruction: no clock stops, and the chip waits for no interrupt' }],
			'start 1 mode 6 mcusr 01\r\nwoke\r\n'
		]);
	});
});
