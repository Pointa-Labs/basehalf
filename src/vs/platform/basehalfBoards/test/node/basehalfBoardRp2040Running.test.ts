/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { createHash } from 'crypto';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from '../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { baseHalfBoardCircuitOf } from '../../common/basehalfBoardCircuitOf.js';
import { readBaseHalfBoardFirmwareFile, readBaseHalfBoardUf2 } from '../../common/basehalfBoardFirmware.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { IBaseHalfBoardRunReport, startBaseHalfBoardRun } from '../../common/basehalfBoardRun.js';
import { runBaseHalfBoardCommand } from '../../node/basehalfBoardCommand.js';
import { loadBaseHalfBoardEngine } from '../../node/basehalfBoardEngineLoader.js';
import { ADXL345_PART } from '../common/basehalfBoardTestSensorChips.js';
import { RP2040_ADXL_BIN_BYTES, RP2040_ADXL_BIN_SHA256, rp2040AdxlUf2 } from './basehalfBoardRp2040AdxlFirmware.js';
import { RP2040_BOARD_BIN_BYTES, RP2040_BOARD_BIN_SHA256, rp2040BoardUf2 } from './basehalfBoardRp2040Firmware.js';

/**
 * An RP2040 run with BaseHalf's own code of the chip (docs/specs/board-running.md,
 * "The RP2040", criteria 113 to 119 and 121 to 124): firmware the Arduino
 * command line built for the generic board of the Arduino core for the RP2040,
 * started from the chip's boot ROM through the second stage in its flash, on
 * a board of the chip on its QFN of 56 pins with a flash of 2 MB on its QSPI
 * pins and one rail of 3.3 V.
 */
suite('BaseHalf boards: a board runs an RP2040 from its boot ROM (D208)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(240000);

	let folder: string;

	/** How the board differs from the one every test runs: its flash, its core's supply, and its USB. */
	interface IVariant {
		/** No flash; its IO1 on a net of its own; or a flash of fewer bytes. */
		readonly flash?: 'none' | 'io1' | number;
		/** VREG_VOUT and DVDD each in no net. */
		readonly coreApart?: boolean;
		/** USB_DP and USB_DM in no net. */
		readonly noUsb?: boolean;
		/** The supply through a button, which gives the board its power while it is pressed. */
		readonly switched?: boolean;
		/** No part on the I2C bus, only its pull-ups. */
		readonly noPart?: boolean;
		/** ADC_AVDD in no net. */
		readonly noAdcSupply?: boolean;
		/** An ADXL345 by its part file on SPI0, its select on GPIO17, in place of the loop of its MOSI to its MISO, and the firmware that reads it. */
		readonly adxl?: boolean;
	}

	/** The ADXL345's LGA of 14 pads in two rows of seven, as D207's tests lay it out. */
	const lga = { pads: [...Array.from({ length: 7 }, (_, index) => ({ pin: String(index + 1), at: [-2.4 + 0.8 * index, -1.2], size: [0.5, 0.8] })), ...Array.from({ length: 7 }, (_, index) => ({ pin: String(index + 8), at: [2.4 - 0.8 * index, 1.2], size: [0.5, 0.8] }))] };

	/**
	 * The board: an RP2040 at its 12 MHz crystal on its QFN of 56 pins, on the
	 * land pattern of its data sheet with the pad under its middle its ground,
	 * its core regulator's output on
	 * its DVDD, and its other supplies on one rail of 3.3 V; a W25Q16JV of 2 MB
	 * on its QSPI pins; a light through 330 ohms on GPIO25; the part at 0x48 of
	 * the I2C bus on GPIO4 and GPIO5 with their pull-ups of 4.7k; SPI's MOSI on
	 * its MISO; a divider of two 10k on GPIO27; UART0, UART1, the PWM's pins,
	 * and GPIO26 on headers; and its USB on a receptacle.
	 */
	const board = (variant: IVariant = {}) => {
		const flashOn = variant.flash === undefined || typeof variant.flash === 'number';
		const qspi: readonly (readonly [string, string, string])[] = [
			['QSPI_CS', 'QSPI_CSn', 'CS'], ['QSPI_CLK', 'QSPI_SCLK', 'CLK'], ['QSPI_D0', 'QSPI_SD0', 'IO0'],
			['QSPI_D1', 'QSPI_SD1', 'IO1'], ['QSPI_D2', 'QSPI_SD2', 'IO2'], ['QSPI_D3', 'QSPI_SD3', 'IO3']
		];
		return JSON.stringify({
			board: 1,
			outline: { rect: [60, 40], round: 2 },
			parts: [
				{ name: 'J1', footprint: 'pinrow2', at: [-25, 0], rotate: 90, pins: { VCC: 1, GND: 2 }, model: { is: 'supply', volts: { VCC: 3.3, GND: 0 } } },
				{
					name: 'U1', footprint: 'qfn56_p0.4mm_w7.95mm_pw0.2mm_thermalpad3.2mmx3.2mm', at: [0, 0], value: 'RP2040',
					pins: {
						IOVDD: [1, 10, 22, 33, 42, 49], DVDD: [23, 50], VREG_VIN: 44, VREG_VOUT: 45, USB_VDD: 48, ADC_AVDD: 43, GND: 'thermalpad',
						RUN: 26, XIN: 20, XOUT: 21, USB_DM: 46, USB_DP: 47, QSPI_SD3: 51, QSPI_SCLK: 52, QSPI_SD0: 53, QSPI_SD2: 54, QSPI_SD1: 55, QSPI_CSn: 56,
						GPIO0: 2, GPIO1: 3, GPIO2: 4, GPIO4: 6, GPIO5: 7, GPIO8: 11, GPIO9: 12, GPIO16: 27, GPIO18: 29, GPIO19: 30, GPIO20: 31, GPIO21: 32,
						GPIO25: 37, GPIO26: 38, GPIO27: 39, ...variant.adxl ? { GPIO17: 28 } : {}
					},
					model: { is: 'rp2040', clock: 12000000, firmware: variant.adxl ? 'rp2040_adxl.ino.uf2' : 'rp2040_board.ino.uf2' }
				},
				...variant.flash === 'none' ? [] : [{
					name: 'U2', footprint: 'soic8', at: [14, 0], value: 'W25Q16JV', pins: { CS: 1, IO1: 2, IO2: 3, GND: 4, IO0: 5, CLK: 6, IO3: 7, VCC: 8 },
					model: { is: 'flash', bytes: typeof variant.flash === 'number' ? variant.flash : 2097152 }
				}],
				{ name: 'R1', footprint: '0603', at: [10, 10], value: '330', model: 'resistor' },
				{ name: 'D1', footprint: '0603', at: [14, 10], value: 'red', pins: { K: 1, A: 2 }, model: 'led' },
				{ name: 'R2', footprint: '0603', at: [10, -10], value: '4k7', model: 'resistor' },
				{ name: 'R3', footprint: '0603', at: [14, -10], value: '4k7', model: 'resistor' },
				...variant.noPart ? [] : [{ name: 'U3', footprint: 'soic8', at: [20, -10], value: 'temperature sensor', pins: { SDA: 1, SCL: 2, GND: 4, VCC: 8 }, model: { is: 'i2c', address: 72, registers: { 0: 25, 1: 128 } } }],
				{ name: 'R4', footprint: '0603', at: [20, 10], value: '10k', model: 'resistor' },
				{ name: 'R5', footprint: '0603', at: [24, 10], value: '10k', model: 'resistor' },
				{ name: 'J2', footprint: 'pinrow8', at: [-15, -15], value: 'header' },
				{ name: 'J3', footprint: 'usbcmidmount', at: [-25, 15], value: 'USB' },
				{ name: 'J4', footprint: 'pinrow2', at: [-15, 15], value: 'UART1' },
				...variant.switched ? [{ name: 'SW1', footprint: 'pinrow2', at: [-20, -5], value: 'power', model: 'button' }] : [],
				...variant.adxl ? [{ name: 'U5', footprint: lga, at: [20, 0], value: 'ADXL345', pins: { VCC: 1, GND: 2, CS: 7, MISO: 12, MOSI: 13, SCK: 14 }, model: { file: 'parts/ADXL345.part.json' } }] : []
			],
			nets: [
				...variant.switched ? [{ name: 'IN', pins: ['J1.VCC', 'SW1.1'] }] : [],
				{ name: '3V3', pins: [variant.switched ? 'SW1.2' : 'J1.VCC', 'U1.IOVDD', 'U1.VREG_VIN', 'U1.USB_VDD', ...variant.noAdcSupply ? [] : ['U1.ADC_AVDD'], ...variant.flash === 'none' ? [] : ['U2.VCC'], ...variant.noPart ? [] : ['U3.VCC'], ...variant.adxl ? ['U5.VCC'] : [], 'R2.2', 'R3.2', 'R4.1'] },
				...variant.coreApart ? [] : [{ name: '1V1', pins: ['U1.VREG_VOUT', 'U1.DVDD'] }],
				{ name: 'GND', pins: ['J1.GND', 'U1.GND', ...variant.flash === 'none' ? [] : ['U2.GND'], ...variant.noPart ? [] : ['U3.GND'], ...variant.adxl ? ['U5.GND'] : [], 'D1.K', 'R5.2'] },
				...flashOn ? qspi.map(([name, chip, flash]) => ({ name, pins: [`U1.${chip}`, `U2.${flash}`] })) : [],
				// The flash with its IO1 on a net of its own, where the chip's QSPI_SD1 is in none.
				...variant.flash === 'io1' ? [...qspi.filter(([, , flash]) => flash !== 'IO1').map(([name, chip, flash]) => ({ name, pins: [`U1.${chip}`, `U2.${flash}`] })), { name: 'STRAY', pins: ['U2.IO1', 'J2.8'] }] : [],
				{ name: 'LED', pins: ['U1.GPIO25', 'R1.1'] },
				{ name: 'LED_A', pins: ['R1.2', 'D1.A'] },
				{ name: 'SDA', pins: ['U1.GPIO4', ...variant.noPart ? [] : ['U3.SDA'], 'R2.1'] },
				{ name: 'SCL', pins: ['U1.GPIO5', ...variant.noPart ? [] : ['U3.SCL'], 'R3.1'] },
				{ name: 'TX0', pins: ['U1.GPIO0', 'J2.1'] },
				{ name: 'RX0', pins: ['U1.GPIO1', 'J2.2'] },
				{ name: 'WAVE', pins: ['U1.GPIO2', 'J2.3'] },
				...variant.adxl
					? [{ name: 'MISO', pins: ['U1.GPIO16', 'U5.MISO'] }, { name: 'MOSI', pins: ['U1.GPIO19', 'U5.MOSI'] }, { name: 'CS', pins: ['U1.GPIO17', 'U5.CS'] }]
					: [{ name: 'SPI_LOOP', pins: ['U1.GPIO16', 'U1.GPIO19'] }],
				{ name: 'SCK', pins: ['U1.GPIO18', 'J2.4', ...variant.adxl ? ['U5.SCK'] : []] },
				{ name: 'IN1', pins: ['U1.GPIO20', 'J2.5'] },
				{ name: 'IN2', pins: ['U1.GPIO21', 'J2.6'] },
				{ name: 'SENSE', pins: ['U1.GPIO26', 'J2.7'] },
				{ name: 'HALF', pins: ['U1.GPIO27', 'R4.2', 'R5.1'] },
				{ name: 'TX1', pins: ['U1.GPIO8', 'J4.1'] },
				{ name: 'RX1', pins: ['U1.GPIO9', 'J4.2'] },
				...variant.noUsb ? [] : [{ name: 'USB_P', pins: ['U1.USB_DP', 'J3.6'] }, { name: 'USB_N', pins: ['U1.USB_DM', 'J3.7'] }]
			]
		}, undefined, '\t');
	};

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-board-rp2040-'));
		const uf2 = rp2040BoardUf2();
		await fs.writeFile(join(folder, 'rp2040_board.ino.uf2'), uf2);
		// The binary image the compiler wrote beside the UF2 file: the flash's bytes the UF2 file places, up to its own length.
		await fs.writeFile(join(folder, 'rp2040_board.ino.bin'), readBaseHalfBoardUf2(uf2).bytes!.subarray(0, RP2040_BOARD_BIN_BYTES));
		const files: Record<string, string> = {
			'rp.board.json': board(), 'none.board.json': board({ flash: 'none' }), 'io1.board.json': board({ flash: 'io1' }),
			'small.board.json': board({ flash: 65536 }), 'core.board.json': board({ coreApart: true }), 'nousb.board.json': board({ noUsb: true }),
			'switched.board.json': board({ switched: true }), 'nopart.board.json': board({ noPart: true }), 'noadc.board.json': board({ noAdcSupply: true }),
			'adxl.board.json': board({ adxl: true }), 'parts/ADXL345.part.json': ADXL345_PART
		};
		const adxl = rp2040AdxlUf2();
		await fs.writeFile(join(folder, 'rp2040_adxl.ino.uf2'), adxl);
		await fs.mkdir(join(folder, 'parts'));
		for (const [name, text] of Object.entries(files)) {
			await fs.writeFile(join(folder, name), text);
		}
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	const run = async (request: object) => {
		const result = await runBaseHalfBoardCommand(JSON.stringify(request), folder);
		return { exitCode: result.exitCode, report: result.output as IBaseHalfBoardRunReport & { readonly error?: string; readonly errors?: readonly { readonly path: string; readonly message: string }[] }, text: JSON.stringify(result.output) };
	};

	/** 1.65 V given to GPIO26, a line sent to the USB's CDC port at 0.6 s, and one to UART0 at 0.7 s. */
	const request = {
		run: 'rp.board.json', for: 1.05, analog: { 'U1.GPIO26': 1.65 },
		serial: [{ at: 0.6, text: 'ping\n', pin: 'U1.USB_DP' }, { at: 0.7, text: 'pong\n', pin: 'U1.GPIO1' }]
	};
	/** The first report of the request, which the tests after the first read. */
	let first: Awaited<ReturnType<typeof run>> | undefined;
	const firstRun = async () => first ??= await run(request);

	test('the boot ROM starts the firmware from the flash: the light by millis(), its clock, and the light\'s current (criteria 113 and 119)', async () => {
		const { exitCode, report } = await firstRun();
		// The Arduino core selects 1.15 V of its core regulator for 200 MHz, which the run does not run, and says beside the chip (D212).
		assert.deepStrictEqual([exitCode, report.ok, report.ran, report.chip, report.findings], [0, true, 1.05, {
			part: 'U1', is: 'rp2040', clock: 12000000, hertz: 200000000,
			notRun: [{ block: 'the core regulator\'s voltage', at: 0.011689, register: 'VREG', says: 'the core regulator gives 1.1 V whatever VSEL selects' }]
		}, []]);
		// The light changes every 250 ms of millis(), whose timer counts from the chip's start: on from 0.25 s to 0.5 s and from 0.75
		// s to 1 s, each change some microseconds after its millisecond, when the loop next reads millis().
		const on = report.lights['D1'].on!;
		assert.strictEqual(on.length, 2, JSON.stringify(report.lights));
		for (const [index, [from, to]] of on.entries()) {
			assert.ok(Math.abs(from - (0.25 + index * 0.5)) <= 1e-5 && Math.abs(to - (0.5 + index * 0.5)) <= 1e-5, JSON.stringify(on));
		}
		// The core regulator gives the core its current at the 200 MHz the firmware set, by R Figure 173's line, 43 mA; IOVDD gives
		// the chip's own 1.2 mA and the light's 4.04 mA: 3.3 V less the red light's 1.82 V at that current, by its curve, over its
		// 330 ohms and the pin's 37. That is above the 4 mA at which R gives the pin's levels, which the report says beside the pin.
		const currents = report.currents!;
		assert.deepStrictEqual([currents.parts!['U1/VREG'], currents.parts!['U1'].amps, currents.parts!['U1'].pins!['GPIO25'].amps], [{ amps: 0.043, watts: 0.0946, at: 0.012105 }, 0.00524, 0.00404]);
		assert.match(currents.parts!['U1'].pins!['GPIO25'].note!, /^Above its recommended 4 mA at 3\.3 V from 0\.25000\d s/);
	});

	test('a slice of the PWM at 1000 Hz and 0.25, and another at 20 kHz and 0.75; UART0 at the baud its divider gives, a line of 100 characters in their time; UART1 at 38400 (criterion 114)', async () => {
		const { report } = await firstRun();
		// Slice 1 by analogWrite() on GPIO2, and slice 2 by the SDK on GPIO20, both from the system clock of 200 MHz.
		const { rises: waveRises, ...wave } = report.nets['WAVE'] as { rises: number; frequency: number; duty: number };
		const { rises: in1Rises, ...in1 } = report.nets['IN1'] as { rises: number; frequency: number; duty: number };
		assert.ok(waveRises > 1000 && in1Rises > 20000, JSON.stringify([waveRises, in1Rises]));
		assert.deepStrictEqual([wave.frequency, wave.duty, in1.frequency, in1.duty], [1000, 0.25, 20000, 0.75]);
		// UART0's divider from the peripheral clock of 48 MHz is 26 + 3/64, 115177 baud: a character of 10 bits takes 86.82 µs, and
		// the line of 98 letters and its CR and LF, 8.682 ms, which micros() gives as 8684 from the first write to the end of the
		// flush. The text sent to its RX at 0.7 s comes back. UART1's divider at 38400 baud is 78 + 8/64, exactly.
		assert.deepStrictEqual(report.serial![0], {
			pin: 'U1.GPIO0', baud: 115177,
			text: `${'abcdefghijklmnopqrstuvwxyz'.repeat(4).slice(0, 98)}\r\ntook 8684\r\ni2c 25 128\r\nspi 165\r\nadc 2048 2048\r\nfloat 0.3333333 1.414213562373 0.479426 2718281\r\nuart echo pong\r\n`
		});
		assert.deepStrictEqual([report.serial![1].pin, report.serial![1].baud], ['U1.GPIO8', 38400]);
	});

	test('Serial, the USB\'s CDC port, says its line once the run\'s host opens it and answers what the host sends; without its USB on nets it sends to nobody, said beside the chip (criterion 115)', async () => {
		const { report } = await firstRun();
		assert.deepStrictEqual(report.serial![2], { pin: 'U1.USB_DP', baud: 12000000, text: 'hello from usb\r\necho ping\r\n' });
		assert.deepStrictEqual(report.serialIn, [{ pin: 'U1.USB_DP', at: 0.6, text: 'ping\n', taken: 5 }, { pin: 'U1.GPIO1', at: 0.7, text: 'pong\n', taken: 5 }]);
		const alone = await run({ run: 'nousb.board.json', for: 0.05 });
		assert.deepStrictEqual([alone.exitCode, alone.report.chip?.note, alone.report.serial!.map(each => each.pin)], [0,
			'No host answered the USB of "U1": its USB_DP and USB_DM are not both on nets, so its USB\'s CDC port, the Serial of the Arduino core, sent to nobody.',
			['U1.GPIO0', 'U1.GPIO8']]);
	});

	test('a chip whose supply a switch gives from 0.1 s to 0.8 s runs in that span, from its reset at its power-up (criterion 123)', async () => {
		const { exitCode, report } = await run({ run: 'switched.board.json', for: 1.2, press: [{ part: 'SW1', at: 0.1, for: 0.7 }] });
		// Its boot ROM starts the firmware again from the flash, so millis() counts from 0.1 s: the light on 0.25 s later, off 0.25 s
		// after that, and the next change at 0.85 s, after the power went.
		assert.deepStrictEqual([exitCode, report.chip?.powered, report.lights['D1'].times], [0, [[0.1, 0.8]], 1]);
		const [[from, to]] = report.lights['D1'].on!;
		assert.ok(Math.abs(from - 0.35) <= 1e-5 && Math.abs(to - 0.6) <= 1e-5, JSON.stringify(report.lights));
	});

	test('I2C0 reads two registers of the part at 0x48 at 100 kHz, and SPI0 sends a byte at 1 MHz that its MISO reads back (criterion 116)', async () => {
		const { report } = await firstRun();
		const i2c = report.i2c!;
		assert.deepStrictEqual([i2c.sda, i2c.scl, i2c.hertz, i2c.count, i2c.transfers.map(({ at, ...transfer }) => transfer)], ['U1.GPIO4', 'U1.GPIO5', 100000, 2, [
			{ address: 72, is: 'write', acknowledged: true, bytes: [0], acks: [true] },
			{ address: 72, is: 'read', acknowledged: true, bytes: [25, 128], acks: [true, false] }
		]]);
		const spi = report.spi!;
		assert.deepStrictEqual([spi.mosi, spi.miso, spi.sck, spi.hertz, spi.bytes.map(({ at, ...byte }) => byte)], ['U1.GPIO19', 'U1.GPIO16', 'U1.GPIO18', 1000000, [{ out: 165, in: 165 }]]);
		// Where no part is at the address, the I2C block aborts at the address's NACK and stops, and the firmware's Wire goes on with
		// nothing read, as on the chip: no finding, since firmware scans a bus.
		const alone = await run({ run: 'nopart.board.json', for: 0.03 });
		assert.deepStrictEqual([alone.exitCode, alone.report.i2c!.transfers.map(transfer => [transfer.is, transfer.acknowledged]), alone.report.findings], [0, [['write', false], ['read', false]], []]);
		assert.match(alone.report.serial![0].text, /\r\ni2c -1 -1\r\nspi 165\r\n/);
	});

	test('SPI0 gives the run its mode by SSPCR0\'s SPO and SPH: an ADXL345 by its part file reads in mode 3 as on an AVR chip, and in mode 0 it reads nothing and is `wrong mode` (criterion 124)', async () => {
		// The UF2 file places the image the compiler wrote, and nothing after it but the rest of its last block, cleared.
		const placed = readBaseHalfBoardUf2(rp2040AdxlUf2()).bytes!;
		assert.deepStrictEqual([createHash('sha256').update(placed.subarray(0, RP2040_ADXL_BIN_BYTES)).digest('hex'), placed.subarray(RP2040_ADXL_BIN_BYTES).every(byte => byte === 0)], [RP2040_ADXL_BIN_SHA256, true]);
		const { exitCode, report } = await run({ run: 'adxl.board.json', for: 0.25, sense: { U5: { acceleration: ['sin(30)', 0, 'cos(30)'] } } });
		assert.strictEqual(report.error, undefined, report.error);
		const said = report.serial.find(port => port.pin === 'U1.GPIO0')!.text.split(/\r?\n/).filter(line => line.length > 0);
		assert.deepStrictEqual([said[0], said[1], said[4]], ['id E5', 'standby 0 0 0', 'mode0 0']);
		// 256 counts a g at full resolution, its noise 0.75 and 1.1 counts; 64 counts a g at 8 g in 10 bits, a quarter of that: as
		// D207's criterion 110 reads the same part from an ATmega328P.
		const [full, ten] = [said[2], said[3]].map(line => line.split(' ').slice(1).map(Number));
		assert.ok(Math.abs(full[0] - 128) <= 4 && Math.abs(full[1]) <= 4 && Math.abs(full[2] - Math.cos(Math.PI / 6) * 256) <= 5, said[2]);
		assert.ok(Math.abs(ten[0] - 32) <= 2 && Math.abs(ten[1]) <= 2 && Math.abs(ten[2] - Math.cos(Math.PI / 6) * 64) <= 2, said[3]);
		assert.deepStrictEqual([report.findings.map(finding => [finding.kind, finding.where]), report.spi!.mode, exitCode], [[['wrong mode', 'U5']], 0, 1]);
		assert.match(report.findings[0].message, /SSPCR0's SPO and SPH/);
	});

	test('the ADC reads 1.65 V given to GPIO26 against ADC_AVDD as 2048 of 4096, and the divider on GPIO27 as the currents give it (criterion 117)', async () => {
		const { report } = await firstRun();
		// The divider is at 1.65 V once the firmware takes GPIO27 for the ADC, which turns its pad's pull-down and input off.
		assert.deepStrictEqual(report.analog, {
			'U1.GPIO26': { volts: 1.65, against: 3.3, times: 1, reads: 2048 },
			'U1.GPIO27': { volts: 1.65, against: 3.3, times: 1, reads: 2048 }
		});
		// Without a voltage of ADC_AVDD, its one reference, it reads 0, which a note beside each pin says.
		const alone = await run({ run: 'noadc.board.json', for: 0.03, analog: { 'U1.GPIO26': 1.65 } });
		assert.deepStrictEqual([alone.exitCode, alone.report.analog?.['U1.GPIO26']], [0, {
			volts: 1.65, times: 1, reads: 0,
			note: 'The firmware measures against U1.ADC_AVDD, the reference from outside the chip, which no source reaches, so U1\'s readings are 0: give the pin its voltage on the board, as U1\'s ADC measures against it alone.'
		}]);
	});

	test('BaseHalf\'s floating point in the ROM\'s tables gives what R says, each case worked by hand; and the SDK\'s float and double through it (criterion 122)', async () => {
		const { report } = await firstRun();
		// R section 2.8.3.2: input denormals are 0, input NaNs infinities, output denormals 0, output NaNs infinities (+infinity, R
		// giving no sign), the five basic operations correctly rounded to the nearest, even on a tie, a conversion to an integer
		// toward -infinity and clamped, and the square root of a negative number -infinity.
		const lines = [
			// 1 + 2^-24 is a tie between 1 and 1 + 2^-23: to the even, 1; 1 + 1.5 x 2^-24 is nearer 1 + 2^-23.
			'fadd 3f800000 3f800001',
			// (1 + 2^-23) - 1 is 2^-23, exactly; 1 - 1 is +0.
			'fsub 34000000 00000000',
			// The denormal 2^-127 is 0, so 0 x 2; 2^-100 x 2^-30 = 2^-130 would be a denormal, so 0, and -0 for -2^-100.
			'fmul 00000000 00000000 80000000',
			// 1/3 rounded; 1/+0 = +infinity; -1/+0 = -infinity; 0/0, a NaN, is +infinity.
			'fdiv 3eaaaaab 7f800000 ff800000 7f800000',
			// A NaN is an infinity of its sign: NaN + 1 = +infinity, -NaN + 1 = -infinity.
			'fnan 7f800000 ff800000',
			// The square root of 2, rounded; of -1, -infinity.
			'fsqrt 3fb504f3 ff800000',
			// float2int(-1.5) = -2, toward -infinity; float2int(3 x 2^31) and float2int(NaN), clamped to 0x7fffffff;
			// float2uint(-1) clamped to 0; float2fix(0.5, 16) = 0x8000, R's own example.
			'f2i fffffffe 7fffffff 7fffffff 00000000 00008000',
			// int2float(2^24 + 1) is a tie: 2^24, whose last bit is even; int2float(2^24 + 3): 2^24 + 4; fix2float(3, 1) = 1.5.
			'i2f 4b800000 4b800002 3fc00000',
			// fcmp(1, 2) = -1; fcmp(the denormal 2^-127, 0) = 0, both 0.
			'fcmp ffffffff 00000000',
			// float2double(0.1f), exactly.
			'f2d 3fb99999a0000000',
			// 0.1 + 0.2 rounded; 1 + 2^-53, a tie, is 1; 1 + 1.5 x 2^-53 is 1 + 2^-52.
			'dadd 3fd3333333333334 3ff0000000000000 3ff0000000000001',
			'ddiv 3fd5555555555555',
			'dsqrt 3ff6a09e667f3bcd fff0000000000000',
			// The smallest denormal is 0, so 0 x 2; 2^-1000 x 2^-30 = 2^-1030 would be a denormal, so 0.
			'dmul 0000000000000000 0000000000000000',
			'dnan fff0000000000000',
			// double2float(1 + 2^-24), a tie, is 1; double2float(1 + 1.5 x 2^-24) is 1 + 2^-23; double2int(-0.5) = -1.
			'd2f 3f800000 3f800001',
			'd2i ffffffff'
		];
		assert.deepStrictEqual(report.serial![1], { pin: 'U1.GPIO8', baud: 38400, text: `${lines.join('\n')}\n` });
		// Through the SDK: 1/3 in float, the square root of 2 in double, sinf(0.5), and 10^6 e, each of a value the compiler could not
		// work out before, printed by the core's Print.
		assert.match(report.serial![0].text, /\r\nfloat 0\.3333333 1\.414213562373 0\.479426 2718281\r\n/);
	});

	test('the same request gives the same report twice, byte for byte; a runner advanced a millisecond at a time gives it too; and a binary image runs as its UF2 file does (criterion 121)', async () => {
		const { text, report } = await firstRun();
		assert.strictEqual((await run(request)).text, text);

		const engine = await loadBaseHalfBoardEngine();
		const reading = readBaseHalfBoard(board(), name => engine.footprint(name));
		assert.deepStrictEqual(reading.errors, undefined);
		const firmware = readBaseHalfBoardFirmwareFile(rp2040BoardUf2(), 'rp2040_board.ino.uf2', 'rp2040').bytes!;
		const runner = startBaseHalfBoardRun(baseHalfBoardCircuitOf(reading.board!), firmware, engine.chip, { analog: new Map([['U1.GPIO26', 1.65]]) });
		for (let piece = 1; piece <= 1050; piece++) {
			runner.advance(piece / 1000);
			if (piece === 600) {
				assert.strictEqual(runner.send('ping\n', 'USB_DP'), true);
			} else if (piece === 700) {
				assert.strictEqual(runner.send('pong\n', 'GPIO1'), true);
			}
		}
		assert.deepStrictEqual(runner.report(), report);

		// The binary image is what the UF2 file places in the flash, the compiler's to the byte; the UF2 file's last block of 256
		// bytes holds 0 after it.
		const placed = readBaseHalfBoardUf2(rp2040BoardUf2()).bytes!;
		const image = placed.subarray(0, RP2040_BOARD_BIN_BYTES);
		assert.deepStrictEqual([createHash('sha256').update(image).digest('hex'), placed.length, placed.subarray(RP2040_BOARD_BIN_BYTES).every(byte => byte === 0)], [RP2040_BOARD_BIN_SHA256, 87296, true]);
		const short = { run: 'rp.board.json', for: 0.1, analog: { 'U1.GPIO26': 1.65 } };
		assert.strictEqual((await run({ ...short, firmware: 'rp2040_board.ino.bin' })).text, (await run(short)).text);
	});

	test('without a flash on its QSPI pins, or with its IO1 elsewhere, the chip finds no program and the finding says which line is where; a firmware larger than the flash is refused (criterion 118)', async () => {
		const none = await run({ run: 'none.board.json', for: 0.6 });
		assert.deepStrictEqual([none.exitCode, none.report.findings.map(finding => [finding.kind, finding.where, finding.at])], [1, [['no flash', 'U1.QSPI_CSn', 0]]]);
		assert.strictEqual(none.report.findings[0].message, 'U1 starts from the flash on its QSPI pins, and no part of the board has the model "flash": its boot ROM finds no program, so the firmware does not run and the chip waits as a USB drive. Give the flash its model, as { "is": "flash", "bytes": 2097152 }, join its CS, CLK, IO0, IO1, IO2, and IO3 to U1\'s QSPI_CSn, QSPI_SCLK, QSPI_SD0, QSPI_SD1, QSPI_SD2, and QSPI_SD3, and give it power.');
		// Nothing of the firmware ran: no text and no light. The boot ROM tried the flash from its ring oscillator for some 0.48 s,
		// and then started its USB from its USB PLL, its system clock at 48 MHz, where it waits as a drive.
		assert.deepStrictEqual([none.report.serial, none.report.lights['D1'].times, none.report.chip?.hertz], [[], 0, 48000000]);

		const io1 = await run({ run: 'io1.board.json', for: 0.02 });
		assert.deepStrictEqual(io1.report.findings.map(finding => [finding.kind, finding.where]), [['no flash', 'U1.QSPI_CSn']]);
		assert.match(io1.report.findings[0].message, /and no flash is on them: U2\.IO1 is on the net "STRAY", and U1\.QSPI_SD1 in no net: its boot ROM finds no program/);

		const small = await run({ run: 'small.board.json', for: 0.02 });
		assert.deepStrictEqual([small.exitCode, small.report.error], [1, 'The firmware is 87296 bytes, more than the 65536 that U2, the flash on U1\'s QSPI pins, holds: give the flash its "bytes" as its data sheet does, or build the firmware for the flash there is.']);
	});

	test('a board whose VREG_VOUT is not joined to DVDD has no power at DVDD, and says to join them (criterion 119)', async () => {
		const { exitCode, report } = await run({ run: 'core.board.json', for: 0.02 });
		assert.deepStrictEqual([exitCode, report.ran, report.findings.map(finding => [finding.kind, finding.where, finding.at])], [1, 0, [['no power', 'U1.DVDD', 0]]]);
		assert.match(report.findings[0].message, /U1\.DVDD is not on the net of U1\.VREG_VOUT, where the chip's core regulator, U1\/VREG, gives 1\.1 V: join them, as the RP2040's data sheet's single supply does, or give DVDD a supply of 1\.1 V of its own\.$/);
	});

	test('the reader takes an RP2040 by its own supply pins and a UF2 file or a binary image, and a flash by its bytes; other files are refused in words', async () => {
		const engine = await loadBaseHalfBoardEngine();
		const errors = (text: string) => readBaseHalfBoard(text, name => engine.footprint(name)).errors?.map(error => [error.path, error.message]);
		const text = board();
		assert.deepStrictEqual(errors(text.replace('"rp2040_board.ino.uf2"', '"rp2040_board.ino.hex"')), [['parts[1].model.firmware', '"firmware" is the path of a UF2 file or of a binary image, whose name ends in .uf2 or .bin, from the folder of this file: what the Arduino command line writes beside the sketch, <sketch>.ino.uf2.']]);
		assert.deepStrictEqual(errors(text.replace('"bytes": 2097152', '"bytes": 2000000')), [['parts[2].model.bytes', 'A flash says what it holds, "bytes", a power of two from 1024 up to 16777216, the most an RP2040 reads in place: { "is": "flash", "bytes": 2097152 } for 2 MB.']]);
		// Its core's supply is one of the three it needs.
		const withoutCore = JSON.parse(text) as { parts: { pins?: Record<string, unknown> }[]; nets: { pins: string[] }[] };
		delete withoutCore.parts[1].pins!['DVDD'];
		withoutCore.nets = withoutCore.nets.map(net => ({ ...net, pins: net.pins.filter(pin => pin !== 'U1.DVDD') })).filter(net => net.pins.length > 1);
		assert.deepStrictEqual(errors(JSON.stringify(withoutCore, undefined, '\t')), [['parts[1].model', 'An RP2040 needs the pin "DVDD", and the part has none of that name: name it in "pins".']]);
		// A UF2 file whose length is no number of blocks, one of another family, and one for a place outside the flash.
		const uf2 = rp2040BoardUf2();
		const changed = (at: number, value: number) => {
			const copy = uf2.slice(0, 1024);
			new DataView(copy.buffer).setUint32(at, value, true);
			return copy;
		};
		assert.deepStrictEqual([
			readBaseHalfBoardUf2(uf2.subarray(0, 1000)).problem,
			readBaseHalfBoardUf2(changed(512 + 28, 0x68ed2b88)).problem,
			readBaseHalfBoardUf2(changed(512 + 12, 0x20000000)).problem,
			readBaseHalfBoardFirmwareFile(uf2, 'blink.hex', 'rp2040').problem,
			readBaseHalfBoardFirmwareFile(uf2, 'rp2040_board.ino.uf2', 'atmega328p').problem
		], [
			'is no UF2 file: its 1000 bytes are no whole number of blocks of 512',
			'is for another family of chips: its block 1 names the family 0x68ed2b88, and the RP2040\'s is 0xe48bff56',
			'places bytes outside the flash: its block 1 is for 0x20000000, and the RP2040\'s flash is read from 0x10000000 for 16 MB',
			'is no firmware of an RP2040, which takes a UF2 file (.uf2) or a binary image of its flash (.bin), as the Arduino command line writes them beside the sketch',
			'is a UF2 file or a binary image, which an RP2040 runs: an AVR chip runs an Intel HEX file (.hex), as the Arduino command line writes it beside the sketch'
		]);
	});
});
