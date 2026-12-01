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
import { readBaseHalfBoardUf2 } from '../../common/basehalfBoardFirmware.js';
import { IBaseHalfBoardRunReport } from '../../common/basehalfBoardRun.js';
import { runBaseHalfBoardCommand } from '../../node/basehalfBoardCommand.js';
import { KEYS_BIN_BYTES, KEYS_BIN_SHA256, keysUf2 } from './basehalfBoardChipsFirmware.js';

/**
 * An RP2040 on USB as the run's host reads it, its watchdog, and its boot
 * ROM's USB boot (docs/specs/board-running.md, "USB" and "What a chip does of
 * itself", criteria 127, 129, and 131, D212), with firmware built by the
 * Arduino command line for the generic board of the Arduino core for the
 * RP2040 and its own USB stack: a keyboard of four keys and a consumer
 * control of three, whose key 1 held at its start reboots it into its boot
 * ROM, and key 2 starts its watchdog and hangs.
 */
suite('BaseHalf boards: an RP2040 on USB as the run\'s host reads it, its watchdog, and its USB boot (D212)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(240000);

	let folder: string;

	const button = { pads: [{ pin: 1, at: [-2.2, 0], size: [1.2, 1.8] }, { pin: 2, at: [2.2, 0], size: [1.2, 1.8] }] };
	/** Its keys by their buttons and their pins, each to the ground. */
	const keys: readonly (readonly [string, number])[] = [['SW1', 10], ['SW2', 11], ['SW3', 12], ['SW4', 13], ['SW5', 16], ['SW6', 17], ['SW7', 18]];
	const pads: Record<number, number> = { 0: 2, 10: 13, 11: 14, 12: 15, 13: 16, 16: 27, 17: 28, 18: 29 };
	/** The board: an RP2040 at its 12 MHz crystal with a W25Q16JV, one rail of 3.3 V, its USB on a receptacle, UART0's TX on a header, and its seven keys. */
	const board = JSON.stringify({
		board: 1,
		outline: { rect: [70, 50], round: 2 },
		parts: [
			{ name: 'J1', footprint: 'pinrow2', at: [-30, 0], rotate: 90, pins: { VCC: 1, GND: 2 }, model: { is: 'supply', volts: { VCC: 3.3, GND: 0 } } },
			{
				name: 'U1', footprint: 'qfn56_p0.4mm_w7.95mm_pw0.2mm_thermalpad3.2mmx3.2mm', at: [0, 0], value: 'RP2040',
				pins: {
					IOVDD: [1, 10, 22, 33, 42, 49], DVDD: [23, 50], VREG_VIN: 44, VREG_VOUT: 45, USB_VDD: 48, ADC_AVDD: 43, GND: 'thermalpad',
					RUN: 26, XIN: 20, XOUT: 21, USB_DM: 46, USB_DP: 47, QSPI_SD3: 51, QSPI_SCLK: 52, QSPI_SD0: 53, QSPI_SD2: 54, QSPI_SD1: 55, QSPI_CSn: 56,
					...Object.fromEntries(Object.entries(pads).map(([gpio, pad]) => [`GPIO${gpio}`, pad]))
				},
				model: { is: 'rp2040', clock: 12000000, firmware: 'keys.ino.uf2' }
			},
			{ name: 'U2', footprint: 'soic8', at: [16, 0], value: 'W25Q16JV', pins: { CS: 1, IO1: 2, IO2: 3, GND: 4, IO0: 5, CLK: 6, IO3: 7, VCC: 8 }, model: { is: 'flash', bytes: 2097152 } },
			{ name: 'J3', footprint: 'usbcmidmount', at: [-30, 18], value: 'USB' },
			{ name: 'J2', footprint: 'pinrow2', at: [-20, -18], value: 'UART0' },
			...keys.map(([name], index) => ({ name, footprint: button, at: [-20 + 7 * index, 20], value: `key ${index + 1}`, model: 'button' }))
		],
		nets: [
			{ name: '3V3', pins: ['J1.VCC', 'U1.IOVDD', 'U1.VREG_VIN', 'U1.USB_VDD', 'U1.ADC_AVDD', 'U2.VCC'] },
			{ name: '1V1', pins: ['U1.VREG_VOUT', 'U1.DVDD'] },
			{ name: 'GND', pins: ['J1.GND', 'U1.GND', 'U2.GND', ...keys.map(([name]) => `${name}.2`)] },
			...[['QSPI_CS', 'QSPI_CSn', 'CS'], ['QSPI_CLK', 'QSPI_SCLK', 'CLK'], ['QSPI_D0', 'QSPI_SD0', 'IO0'], ['QSPI_D1', 'QSPI_SD1', 'IO1'], ['QSPI_D2', 'QSPI_SD2', 'IO2'], ['QSPI_D3', 'QSPI_SD3', 'IO3']]
				.map(([name, chip, flash]) => ({ name, pins: [`U1.${chip}`, `U2.${flash}`] })),
			{ name: 'USB_P', pins: ['U1.USB_DP', 'J3.6'] },
			{ name: 'USB_N', pins: ['U1.USB_DM', 'J3.7'] },
			{ name: 'TX0', pins: ['U1.GPIO0', 'J2.1'] },
			...keys.map(([name, gpio], index) => ({ name: `KEY${index + 1}`, pins: [`U1.GPIO${gpio}`, `${name}.1`] }))
		]
	});

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-usb-'));
		await fs.writeFile(join(folder, 'keys.board.json'), board);
		await fs.writeFile(join(folder, 'keys.ino.uf2'), keysUf2());
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	const run = async (request: object): Promise<IBaseHalfBoardRunReport> => {
		const result = await runBaseHalfBoardCommand(JSON.stringify(request), folder);
		assert.strictEqual(result.exitCode, 0, JSON.stringify(result.output));
		return result.output as unknown as IBaseHalfBoardRunReport;
	};

	test('the firmware is the one its sketch was built into: its UF2 file holds the binary image the compiler wrote beside it', () => {
		// The UF2 file places the image in blocks of 256 bytes, the last filled with zeros.
		const image = readBaseHalfBoardUf2(keysUf2()).bytes!;
		assert.deepStrictEqual([image.length >= KEYS_BIN_BYTES, createHash('sha256').update(image.subarray(0, KEYS_BIN_BYTES)).digest('hex'), image.subarray(KEYS_BIN_BYTES).every(byte => byte === 0)], [true, KEYS_BIN_SHA256, true]);
	});

	const pressed = [
		{ part: 'SW1', at: 0.3, for: 0.1 }, { part: 'SW2', at: 0.45, for: 0.2 }, { part: 'SW3', at: 0.5, for: 0.05 }, { part: 'SW4', at: 0.7, for: 0.05 },
		{ part: 'SW5', at: 0.8, for: 0.05 }, { part: 'SW6', at: 0.9, for: 0.05 }, { part: 'SW7', at: 1, for: 0.05 }
	];

	test('the run\'s host enumerates the keyboard in a host\'s time and reads its descriptors; each press and release is a report it took at a poll, decoded by the report descriptor (criterion 131)', async () => {
		const report = await run({ run: 'keys.board.json', for: 1.2, press: pressed });
		const [device] = report.usb!;
		// Attached when the firmware connects its pull-up; 100 ms to settle, a reset of 50 ms, 10 ms to recover, and a request a frame.
		assert.deepStrictEqual([report.usb!.length, device.attached, device.configured, device.device, device.configuration], [1, 0.014125, 0.196107,
			{ vendor: '2e8a', product: 'f00b', release: '1.00', class: 'miscellaneous', manufacturer: 'Generic', name: 'RP2040', serial: '15161718191A1B1C' },
			{ value: 1, amps: 0.25, selfPowered: false }]);
		assert.deepStrictEqual(device.interfaces, [
			{ number: 0, class: 'CDC communications', endpoints: [{ address: '0x81', type: 'interrupt', bytes: 8, every: 0.016 }] },
			{ number: 1, class: 'CDC data', endpoints: [{ address: '0x01', type: 'bulk', bytes: 64 }, { address: '0x82', type: 'bulk', bytes: 64 }] },
			{ number: 2, class: 'HID', endpoints: [{ address: '0x83', type: 'interrupt', bytes: 64, every: 0.008 }], reports: [{ id: 1, is: 'keyboard' }, { id: 2, is: 'consumer control' }] }
		]);
		// Each key 5 ms after its press or its release, taken at the HID endpoint's next poll, every 8 ms from the configuration.
		assert.deepStrictEqual(device.hid!.map(({ at, keys, consumer }) => [at, keys ?? consumer]), [
			[0.307125, ['F13']], [0.411125, []], [0.459125, ['F14']], [0.507125, ['F14', 'F15']], [0.555125, ['F14']], [0.659125, []], [0.707125, ['F16']], [0.755125, []],
			[0.811125, ['Volume Increment']], [0.859125, []], [0.907125, ['Volume Decrement']], [0.955125, []], [1.011125, ['Mute']], [1.059125, []]
		]);
		assert.deepStrictEqual(device.hid![0], { at: 0.307125, interface: 2, bytes: '01 00 00 68 00 00 00 00 00', report: 1, keys: ['F13'] });
		for (const entry of device.hid!) {
			const polls = (entry.at - device.hid![0].at) / 0.008;
			assert.ok(Math.abs(polls - Math.round(polls)) < 1e-6, JSON.stringify(entry));
		}
		// The same request gives the same report.
		assert.deepStrictEqual(await run({ run: 'keys.board.json', for: 1.2, press: pressed }), report);
	});

	test('key 1 held at its start reboots it into its boot ROM by its watchdog, and the host enumerates the boot ROM\'s drive and its vendor interface; the run ends in its time (criterion 129)', async () => {
		const started = performance.now();
		const report = await run({ run: 'keys.board.json', for: 1, press: [{ part: 'SW1', at: 0, for: 1 }] });
		assert.ok(performance.now() - started < 60000);
		assert.deepStrictEqual([report.ok, report.ran, report.chip?.resets, report.chip?.hertz], [true, 1, [{ at: 0.019101, cause: 'watchdog' }], 48000000]);
		const [device] = report.usb!;
		assert.deepStrictEqual([report.usb!.length, device.attached, device.configured, device.device], [1, 0.019229, 0.191292,
			{ vendor: '2e8a', product: '0003', release: '1.00', manufacturer: 'Raspberry Pi', name: 'RP2 Boot', serial: 'E0C91200A4A1' }]);
		assert.deepStrictEqual(device.interfaces!.map(each => [each.number, each.class, each.note]), [
			[0, 'mass storage', 'The run\'s host mounts no drive: it sends no command to a mass storage interface.'],
			[1, 'vendor', 'The run\'s host sends nothing to a vendor interface.']
		]);
	});

	test('its watchdog left to run out resets it, its boot ROM starts the firmware again, and the SDK reads that the watchdog did (criterion 127)', async () => {
		const report = await run({ run: 'keys.board.json', for: 0.5, press: [{ part: 'SW2', at: 0, for: 0.5 }] });
		assert.deepStrictEqual([report.chip?.resets, report.serial.find(line => line.pin === 'U1.GPIO0')?.text], [
			[{ at: 0.114847, cause: 'watchdog' }, { at: 0.229954, cause: 'watchdog' }, { at: 0.345062, cause: 'watchdog' }, { at: 0.460169, cause: 'watchdog' }],
			'power\r\nwatchdog\r\nwatchdog\r\nwatchdog\r\nwatchdog\r\n'
		]);
		// Each device that attached for its 100 ms let go at the reset, before the host enumerated it.
		assert.deepStrictEqual(report.usb, [{ attached: 0.012093, detached: 0.114847 }, { attached: 0.12694, detached: 0.229954 }, { attached: 0.242047, detached: 0.345062 }, { attached: 0.357155, detached: 0.460169 }]);
	});
});
