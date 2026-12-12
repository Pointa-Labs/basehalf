/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from '../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { baseHalfBoardCircuitOf } from '../../common/basehalfBoardCircuitOf.js';
import { readBaseHalfBoardFirmware } from '../../common/basehalfBoardFirmware.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { BASEHALF_BOARD_RUN_NOT_MODELLED_AT_REST, IBaseHalfBoardRunReport, startBaseHalfBoardRun } from '../../common/basehalfBoardRun.js';
import { runBaseHalfBoardCommand } from '../../node/basehalfBoardCommand.js';
import { loadBaseHalfBoardEngine } from '../../node/basehalfBoardEngineLoader.js';
import { I2C_SERIAL_FIRMWARE, SPI_ANALOG_FIRMWARE, TINY_ANALOG_FIRMWARE, tinyTemperatureFirmware } from '../common/basehalfBoardTestFirmware.js';
import { COUNTER_NETLIST } from '../common/basehalfBoardTestNetlists.js';

/**
 * The buses of a board with the engine's own microcontroller
 * (docs/specs/board-running.md, criteria 23 to 30): firmware that talks to
 * a part on the I2C bus, takes text on its serial input, sends bytes on the
 * SPI bus, and measures a pin, run through the command.
 */
suite('BaseHalf boards: a board runs its firmware against its buses (D165)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(60000);

	let folder: string;

	/** A board with an ATmega328P, a light, and a sensor at 72 on its I2C bus, each line of the bus on a resistor to the supply. */
	const sensor = `{
		"board": 1,
		"outline": { "rect": [50, 34], "round": 2 },
		"parts": [
			{ "name": "J1", "footprint": "pinrow2", "at": [-21, 0], "rotate": 90, "pins": { "VCC": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VCC": 5, "GND": 0 } } },
			{ "name": "U1", "footprint": "tqfp32", "at": [0, 0], "value": "ATmega328P",
				"pins": { "GND": 3, "VCC": 4, "PB5": 17, "PC4": 27, "PC5": 28, "PD0": 30, "PD1": 31 },
				"model": { "is": "atmega328p", "clock": 16000000, "firmware": "i2c-serial.hex" } },
			{ "name": "R1", "footprint": "0603", "at": [12, 10], "value": "330", "model": "resistor" },
			{ "name": "D1", "footprint": "0603", "at": [16, 10], "pins": { "A": 1, "K": 2 }, "model": "led" },
			{ "name": "U3", "footprint": "soic8", "at": [14, -6], "value": "sensor",
				"pins": { "SDA": 1, "SCL": 2, "GND": 4, "VCC": 8 },
				"model": { "is": "i2c", "address": 72, "registers": { "0": 3, "1": "0x80" } } },
			{ "name": "R4", "footprint": "0603", "at": [6, -12], "value": "4k7", "model": "resistor" },
			{ "name": "R5", "footprint": "0603", "at": [10, -12], "value": "4k7", "model": "resistor" },
			{ "name": "TP1", "footprint": "pinrow2", "at": [-12, 12], "value": "serial" }
		],
		"nets": [
			{ "name": "5V", "pins": ["J1.VCC", "U1.VCC", "U3.VCC", "R4.1", "R5.1"] },
			{ "name": "GND", "pins": ["J1.GND", "U1.GND", "D1.K", "U3.GND"] },
			{ "name": "LED", "pins": ["U1.PB5", "R1.1"] },
			{ "name": "LED_A", "pins": ["R1.2", "D1.A"] },
			{ "name": "SDA", "pins": ["U1.PC4", "U3.SDA", "R4.2"] },
			{ "name": "SCL", "pins": ["U1.PC5", "U3.SCL", "R5.2"] },
			{ "name": "RX", "pins": ["U1.PD0", "TP1.1"] },
			{ "name": "TX", "pins": ["U1.PD1", "TP1.2"] }
		]
	}`;

	/** A board with an ATmega328P whose SPI bus leads to a header, MISO on a resistor to the supply, and PC0 to a test point. */
	const memory = `{
		"board": 1,
		"outline": { "rect": [50, 34], "round": 2 },
		"parts": [
			{ "name": "J1", "footprint": "pinrow2", "at": [-21, 0], "rotate": 90, "pins": { "VCC": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VCC": 5, "GND": 0 } } },
			{ "name": "U1", "footprint": "tqfp32", "at": [0, 0], "value": "ATmega328P",
				"pins": { "GND": 3, "VCC": 4, "PB2": 14, "PB3": 15, "PB4": 16, "PB5": 17, "PC0": 23, "PD1": 31 },
				"model": { "is": "atmega328p", "clock": 16000000, "firmware": "spi-analog.hex" } },
			{ "name": "R1", "footprint": "0603", "at": [12, 10], "value": "10k", "model": "resistor" },
			{ "name": "J2", "footprint": "pinrow4", "at": [14, -6], "value": "to the memory" },
			{ "name": "TP1", "footprint": "pinrow2", "at": [-12, 12], "value": "sense, serial" }
		],
		"nets": [
			{ "name": "5V", "pins": ["J1.VCC", "U1.VCC", "R1.1"] },
			{ "name": "GND", "pins": ["J1.GND", "U1.GND"] },
			{ "name": "SS", "pins": ["U1.PB2", "J2.1"] },
			{ "name": "MOSI", "pins": ["U1.PB3", "J2.2"] },
			{ "name": "MISO", "pins": ["U1.PB4", "J2.3", "R1.2"] },
			{ "name": "SCK", "pins": ["U1.PB5", "J2.4"] },
			{ "name": "SENSE", "pins": ["U1.PC0", "TP1.1"] },
			{ "name": "TX", "pins": ["U1.PD1", "TP1.2"] }
		]
	}`;

	/** A board with an ATtiny85 behind a regulator of 3.3 V: a light on PB0, and PB4 to a test point. */
	const tiny = `{
		"board": 1,
		"outline": { "rect": [30, 20], "round": 2 },
		"parts": [
			{ "name": "J1", "footprint": "pinrow2", "at": [-11, 0], "rotate": 90, "pins": { "VBUS": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VBUS": 5, "GND": 0 } } },
			{ "name": "U1", "footprint": "sot23_5", "at": [-5, 0], "pins": { "VIN": 1, "GND": 2, "EN": 3, "VOUT": 5 }, "model": { "is": "regulator", "volts": 3.3 } },
			{ "name": "U2", "footprint": "soic8", "at": [3, 0], "value": "ATtiny85",
				"pins": { "PB5": 1, "PB3": 2, "PB4": 3, "GND": 4, "PB0": 5, "PB1": 6, "PB2": 7, "VCC": 8 },
				"model": { "is": "attiny85", "clock": 8000000, "firmware": "tiny-analog.hex" } },
			{ "name": "R3", "footprint": "0603", "at": [10, 6], "model": "resistor" },
			{ "name": "D1", "footprint": "0603", "at": [10, 3], "pins": { "A": 1, "K": 2 }, "model": "led" },
			{ "name": "TP1", "footprint": "pinrow2", "at": [-3, -7], "value": "sense" }
		],
		"nets": [
			{ "name": "VBUS", "pins": ["J1.VBUS", "U1.VIN", "U1.EN"] },
			{ "name": "3V3", "pins": ["U1.VOUT", "U2.VCC"] },
			{ "name": "GND", "pins": ["J1.GND", "U1.GND", "U2.GND", "D1.K"] },
			{ "name": "LED", "pins": ["U2.PB0", "R3.1"] },
			{ "name": "LED_A", "pins": ["R3.2", "D1.A"] },
			{ "name": "SENSE", "pins": ["U2.PB4", "TP1.1"] }
		]
	}`;

	const second = '{ "name": "U4", "footprint": "soic8", "at": [14, 6], "pins": { "SDA": 1, "SCL": 2, "GND": 4, "VCC": 8 }, "model": { "is": "i2c", "address": 72 } },';

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-board-bus-'));
		await fs.writeFile(join(folder, 'i2c-serial.hex'), I2C_SERIAL_FIRMWARE);
		await fs.writeFile(join(folder, 'spi-analog.hex'), SPI_ANALOG_FIRMWARE);
		await fs.writeFile(join(folder, 'tiny-analog.hex'), TINY_ANALOG_FIRMWARE);
		await fs.writeFile(join(folder, 'sensor.board.json'), sensor);
		// The planted faults: the two resistors of the bus on no line of it; the two lines of the sensor swapped; its SDA in no net;
		// another address in the file than the firmware asks for; a second part at the sensor's address; the sensor's supply pin in no net.
		await fs.writeFile(join(folder, 'no-pull-ups.board.json'), sensor.replace(', "R4.2"]', ']').replace(', "R5.2"]', ']'));
		await fs.writeFile(join(folder, 'swapped.board.json'), sensor.replace('"U1.PC4", "U3.SDA"', '"U1.PC4", "U3.SCL"').replace('"U1.PC5", "U3.SCL"', '"U1.PC5", "U3.SDA"'));
		await fs.writeFile(join(folder, 'off-the-bus.board.json'), sensor.replace('"U1.PC4", "U3.SDA", "R4.2"', '"U1.PC4", "R4.2"'));
		await fs.writeFile(join(folder, 'address.board.json'), sensor.replace('"address": 72', '"address": 73'));
		await fs.writeFile(join(folder, 'two.board.json'), sensor.replace('{ "name": "R4"', `${second}\n{ "name": "R4"`).replace('"U3.VCC"', '"U3.VCC", "U4.VCC"').replace('"U3.GND"', '"U3.GND", "U4.GND"').replace('"U3.SDA"', '"U3.SDA", "U4.SDA"').replace('"U3.SCL"', '"U3.SCL", "U4.SCL"'));
		await fs.writeFile(join(folder, 'dark.board.json'), sensor.replace('"U1.VCC", "U3.VCC"', '"U1.VCC"'));
		await fs.writeFile(join(folder, 'memory.board.json'), memory);
		// MOSI and MISO as one net, as a bus is tried before its part is there.
		await fs.writeFile(join(folder, 'looped.board.json'), memory.replace('"U1.PB3", "J2.2"', '"U1.PB3", "U1.PB4", "J2.2"').replace('{ "name": "MISO", "pins": ["U1.PB4", "J2.3", "R1.2"] },', '{ "name": "PULL", "pins": ["J2.3", "R1.2"] },'));
		await fs.writeFile(join(folder, 'tiny.board.json'), tiny);
		// D175: the sensor's supply current from its data sheet; the chip's ground and supply on all of their pads of its TQFP;
		// its serial input in no net, and held high by a resistor to the supply.
		await fs.writeFile(join(folder, 'drawn.board.json'), sensor.replace('"registers": { "0": 3, "1": "0x80" } }', '"registers": { "0": 3, "1": "0x80" }, "amps": 0.0001 }'));
		await fs.writeFile(join(folder, 'pads.board.json'), sensor.replace('"GND": 3, "VCC": 4,', '"GND": [3, 5, 21], "VCC": [4, 6],'));
		await fs.writeFile(join(folder, 'deaf.board.json'), sensor.replace('{ "name": "RX", "pins": ["U1.PD0", "TP1.1"] },', ''));
		await fs.writeFile(join(folder, 'held.board.json'), sensor
			.replace('{ "name": "TP1"', '{ "name": "R6", "footprint": "0603", "at": [-12, 6], "value": "10k", "model": "resistor" },\n\t\t\t{ "name": "TP1"')
			.replace('"R4.1", "R5.1"]', '"R4.1", "R5.1", "R6.1"]')
			.replace('"pins": ["U1.PD0", "TP1.1"]', '"pins": ["U1.PD0", "TP1.1", "R6.2"]'));
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	const run = async (request: object) => {
		const result = await runBaseHalfBoardCommand(JSON.stringify(request), folder);
		return { exitCode: result.exitCode, report: result.output as IBaseHalfBoardRunReport & { readonly error?: string } };
	};
	const said = [{ at: 0.3, text: 'on\n' }];

	test('firmware reads two registers of a sensor, writes one back, blinks as often as the first says, and sends back what it is sent in upper case', async () => {
		const { exitCode, report } = await run({ run: 'sensor.board.json', for: 0.5, serial: said });
		assert.deepStrictEqual([exitCode, report], [0, {
			ok: true,
			ran: 0.5,
			chip: { part: 'U1', is: 'atmega328p', clock: 16000000 },
			serial: [{ pin: 'U1.PD1', baud: 9615, text: 'ON\n' }],
			serialIn: [{ pin: 'U1.PD0', at: 0.3, text: 'on\n', taken: 3 }],
			// Register 0 holds 3: three times, 20 ms each.
			lights: { D1: { times: 3, on: [[0.000775, 0.020775], [0.040776, 0.060777], [0.080778, 0.100779]] } },
			// Three blinks at 25 Hz in the first 80 ms, on half of that span (D175); the serial pin's bytes are in `serial`.
			nets: { LED: { rises: 3, frequency: 25, duty: 0.5, from: 0.000775, to: 0.080778 }, TX: { rises: 0, note: 'U1.PD1 sent 3 bytes of the serial port, which are in "serial": a run gives what the chip\'s serial and bus hardware sends as bytes, and does not move its line bit by bit.' } },
			// At 100 kHz a start takes 10 millionths of a second and an address or a byte 90.
			i2c: {
				sda: 'U1.PC4', scl: 'U1.PC5', hertz: 100000, count: 3, transfers: [
					{ at: 0.000013, address: 72, is: 'write', acknowledged: true, bytes: [0], acks: [true] },
					{ at: 0.000206, address: 72, is: 'read', acknowledged: true, bytes: [3, 128], acks: [true, false] },
					{ at: 0.000491, address: 72, is: 'write', acknowledged: true, bytes: [2, 129], acks: [true, true] }
				]
			},
			devices: { U3: { address: 72, addressed: 3, writes: 1, written: [{ at: 0.000491, register: 2, bytes: [129] }], registers: { 2: 129 } } },
			// The board has a supply and its resistors their ohms, so its currents are worked out (D168). The lines of the bus are
			// not moved bit by bit: no current flows in their resistors.
			currents: {
				supplies: { J1: { amps: 0.0194, at: 0.000775, average: 0.0117 } },
				parts: {
					U1: { amps: 0.0184, at: 0.000775, pins: { PB5: { amps: 0.00877, at: 0.000775 } } },
					R1: { amps: 0.00877, watts: 0.0254, at: 0.000775 },
					D1: { amps: 0.00877, watts: 0.0165, at: 0.000775, note: 'Its colour is not named in its "value", so it is taken as red, at 2 V at 20 mA: name its colour, as "value": "green", or give its "volts".' },
					U3: { amps: 0.001, at: 0 },
					R4: { amps: 0 },
					R5: { amps: 0 }
				},
				// The voltage of each net a part's pin is on (D247).
				nets: { '5V': { volts: 5 }, GND: { volts: 0 }, LED: { least: 0, leastAt: 0, most: 4.78, mostAt: 0.000775 }, LED_A: { least: 0, leastAt: 0, most: 1.88, mostAt: 0.000775 }, SCL: { volts: 5 }, SDA: { volts: 5 }, TX: { volts: 5 } }
			},
			// What the run took of no part's own (D196): the light's forward voltage, typical of red, and the sensor's own current.
			figures: {
				D1: { assumed: { volts: '2 V at 20 mA: typical of its colour' }, unchecked: { amps: 'its most current is not held' } },
				U3: { assumed: { amps: '1 mA drawn from VCC: a typical small part\'s' } }
			},
			findings: [],
			notModelled: BASEHALF_BOARD_RUN_NOT_MODELLED_AT_REST
		}]);
		// The same request says the same, to the last figure.
		assert.deepStrictEqual((await run({ run: 'sensor.board.json', for: 0.5, serial: said })).report, report);
	});

	test('a part on the bus draws the current its model gives, and a chip on all of its pads of ground and supply runs as on one of each (D175)', async () => {
		const plain = (await run({ run: 'sensor.board.json', for: 0.5, serial: said })).report;
		const drawn = (await run({ run: 'drawn.board.json', for: 0.5, serial: said })).report;
		// A tenth of a milliampere in place of 1 mA: the supply gives 0.9 mA less, at its most and on average.
		assert.deepStrictEqual([drawn.ok, drawn.currents?.parts?.U3, plain.currents?.parts?.U3, drawn.currents?.supplies?.J1.amps], [true, { amps: 0.0001, at: 0 }, { amps: 0.001, at: 0 }, 0.0185]);
		assert.ok(Math.abs(plain.currents!.supplies!.J1.average! - drawn.currents!.supplies!.J1.average! - 0.0009) < 0.00006, `${plain.currents!.supplies!.J1.average} and ${drawn.currents!.supplies!.J1.average}`);
		// GND on pads 3, 5, and 21 and VCC on 4 and 6 are one pin each: the same report, to the last figure.
		assert.deepStrictEqual((await run({ run: 'pads.board.json', for: 0.5, serial: said })).report, plain);
	});

	test('the serial receiver reads its pin while it is on: in no net it is floating from the moment the firmware turns it on, and held it is not (D175)', async () => {
		const deaf = await run({ run: 'deaf.board.json', for: 0.5, serial: said });
		assert.deepStrictEqual([deaf.exitCode, deaf.report.findings.map(finding => [finding.kind, finding.where, finding.at < 0.00001])], [1, [['floating', 'U1.PD0', true]]]);
		assert.strictEqual(deaf.report.findings[0].message, 'The serial receiver of "U1" is on and reads U1.PD0, which is in no net, and nothing holds it to a level: no driver, no resistor to one, and no pull-up, so the receiver takes noise for bytes. Turn on the pin\'s own pull-up before the receiver, give its net a resistor to the supply, or connect it to the part that sends to it.');
		// A resistor to the supply holds it high; on its test point alone, as criterion 23's board has it, it is driven from off the board.
		const held = await run({ run: 'held.board.json', for: 0.5, serial: said });
		assert.deepStrictEqual([held.exitCode, held.report.findings, held.report.serial[0].text], [0, [], 'ON\n']);
	});

	test('what cannot be right on the bus is found: no pull-ups, a part that is not on the lines of the bus, two parts with one address, a part without power', async () => {
		/** What a fault leaves of the run: the firmware's one transfer is not acknowledged, so the light never comes on, and the serial port works on. */
		const left = (report: IBaseHalfBoardRunReport) => [report.serial[0].text, report.lights.D1.times, report.i2c?.transfers.map(transfer => [transfer.address, transfer.is, transfer.acknowledged, transfer.bytes]), report.devices?.U3.addressed];
		const nobody = ['ON\n', 0, [[72, 'write', false, []]], 0];

		const bare = await run({ run: 'no-pull-ups.board.json', for: 0.5, serial: said });
		assert.deepStrictEqual([bare.exitCode, bare.report.ok, left(bare.report), bare.report.findings], [1, false, nobody, [
			{ kind: 'no pull-up', where: 'U1.PC4', at: 0.000013, message: 'U1.PC4, the SDA of the I2C bus, is on the net "SDA", which nothing holds high: a line of this bus is only ever pulled low, so it needs a resistor from its net to a high level. No part answers on the bus until it has one.' },
			{ kind: 'no pull-up', where: 'U1.PC5', at: 0.000013, message: 'U1.PC5, the SCL of the I2C bus, is on the net "SCL", which nothing holds high: a line of this bus is only ever pulled low, so it needs a resistor from its net to a high level. No part answers on the bus until it has one.' }
		]]);

		const swapped = await run({ run: 'swapped.board.json', for: 0.5, serial: said });
		assert.deepStrictEqual([swapped.exitCode, left(swapped.report), swapped.report.findings], [1, nobody, [
			{ kind: 'not on the bus', where: 'U3.SDA', at: 0, message: 'The two lines of "U3" are swapped: its SDA is on the net "SCL", where U1.PC5, the SCL of the bus, is, and its SCL is on the net "SDA", where U1.PC4, the SDA of the bus, is. "U3" is not on the bus and never answers.' }
		]]);

		const off = await run({ run: 'off-the-bus.board.json', for: 0.5, serial: said });
		assert.deepStrictEqual([off.exitCode, left(off.report), off.report.findings], [1, nobody, [
			{ kind: 'not on the bus', where: 'U3.SDA', at: 0, message: 'U3.SDA is in no net, and U1.PC4, the SDA of the bus, is on the net "SDA". "U3" is not on the bus and never answers.' }
		]]);

		// Both answer: the firmware reads 3 with only the bits a register of 0 also has, which is none, and does not blink.
		const two = await run({ run: 'two.board.json', for: 0.5, serial: said });
		assert.deepStrictEqual([two.exitCode, two.report.lights.D1.times, two.report.i2c?.transfers.map(transfer => [transfer.acknowledged, transfer.bytes]), two.report.devices?.U4, two.report.findings], [1, 0,
			[[true, [0]], [true, [0, 0]], [true, [2, 1]]],
			{ address: 72, addressed: 3, writes: 1, written: [{ at: 0.000491, register: 2, bytes: [1] }], registers: { 2: 1 } },
			[{ kind: 'same address', where: 'U4', at: 0, message: '"U4" and "U3" both have the address 72 (0x48) on the bus of "U1": both answer at once, and what the chip reads is the two mixed.' }]]);

		const dark = await run({ run: 'dark.board.json', for: 0.5, serial: said });
		assert.deepStrictEqual([dark.exitCode, left(dark.report), dark.report.findings.map(finding => [finding.kind, finding.where])], [1, nobody, [['no power', 'U3.VCC']]]);
	});

	test('an address in the file that the firmware does not ask for is no finding: the transfer is in the traffic as not acknowledged', async () => {
		const { exitCode, report } = await run({ run: 'address.board.json', for: 0.5, serial: said });
		assert.deepStrictEqual([exitCode, report.ok, report.findings, report.i2c, report.devices, report.lights.D1.times, report.serial[0].text], [0, true, [],
			{ sda: 'U1.PC4', scl: 'U1.PC5', hertz: 100000, count: 1, transfers: [{ at: 0.000013, address: 72, is: 'write', acknowledged: false, bytes: [], acks: [] }] },
			{ U3: { address: 73, addressed: 0, writes: 0, written: [] } },
			0, 'ON\n']);
	});

	test('firmware sends bytes on the SPI bus and measures a pin: the bytes with what came in, and the reading as the text it sent', async () => {
		// 1.65 V against the 5 V of the supply is 337 of 1024. MISO is on a resistor to the supply, so all ones come in, which the firmware sends as its third byte.
		const { exitCode, report } = await run({ run: 'memory.board.json', for: 0.1, analog: { 'U1.PC0': 1.65 } });
		assert.deepStrictEqual([exitCode, report], [0, {
			ok: true,
			ran: 0.1,
			chip: { part: 'U1', is: 'atmega328p', clock: 16000000 },
			serial: [{ pin: 'U1.PD1', baud: 9615, text: '0337\n' }],
			lights: {},
			// The lines of a bus stay as the port leaves them, and say where their bytes are (D175).
			nets: {
				SS: { rises: 0 },
				MOSI: { rises: 0, note: 'U1.PB3 is a line of the SPI bus, whose 3 bytes are in "spi": a run gives what the chip\'s serial and bus hardware sends as bytes, and does not move its line bit by bit.' },
				SCK: { rises: 0, note: 'U1.PB5 is a line of the SPI bus, whose 3 bytes are in "spi": a run gives what the chip\'s serial and bus hardware sends as bytes, and does not move its line bit by bit.' },
				TX: { rises: 0, note: 'U1.PD1 sent 5 bytes of the serial port, which are in "serial": a run gives what the chip\'s serial and bus hardware sends as bytes, and does not move its line bit by bit.' }
			},
			spi: {
				mosi: 'U1.PB3', miso: 'U1.PB4', sck: 'U1.PB5', hertz: 1000000, mode: 0, count: 3,
				bytes: [{ at: 0.000002, out: 0x9f, in: 255 }, { at: 0.00001, out: 0xa5, in: 255 }, { at: 0.000019, out: 255, in: 255 }]
			},
			analog: { 'U1.PC0': { volts: 1.65, against: 5, times: 1, reads: 337 } },
			// The chip's own current at 16 MHz and 5 V, 9.6 mA on its data sheet's curve (D173); MISO reads, so its resistor carries nothing (D168).
			currents: { supplies: { J1: { amps: 0.0096, at: 0, average: 0.0096 } }, parts: { U1: { amps: 0.0096, at: 0 }, R1: { amps: 0 } }, nets: { '5V': { volts: 5 }, GND: { volts: 0 }, MISO: { volts: 5 }, MOSI: { volts: 0 }, SCK: { volts: 0 }, SS: { volts: 0 }, TX: { volts: 5 } } },
			findings: [],
			notModelled: BASEHALF_BOARD_RUN_NOT_MODELLED_AT_REST
		}]);
		// With MOSI and MISO as one net, what goes out comes in. A voltage at the supply reads the most.
		const looped = await run({ run: 'looped.board.json', for: 0.1, analog: { 'U1.PC0': 5 } });
		assert.deepStrictEqual([looped.exitCode, looped.report.spi?.bytes.map(byte => [byte.out, byte.in]), looped.report.serial[0].text, looped.report.analog], [0, [[0x9f, 0x9f], [0xa5, 0xa5], [0xa5, 0xa5]], '1023\n', { 'U1.PC0': { volts: 5, against: 5, times: 1, reads: 1023 } }]);
		// With no voltage given the pin reads 0, the report says so beside it, and the run is ok. The firmware has its receiver off: text sent to it is lost.
		const none = await run({ run: 'memory.board.json', for: 0.1, serial: [{ at: 0.01, text: 'on' }] });
		assert.deepStrictEqual([none.exitCode, none.report.ok, none.report.findings, none.report.serial[0].text, none.report.analog, none.report.serialIn], [0, true, [], '0000\n',
			{ 'U1.PC0': { against: 5, times: 1, reads: 0, note: 'No voltage was given for U1.PC0, so it reads 0: give one with "analog" in the request, as { "U1.PC0": 1.65 }.' } },
			[{ pin: 'U1.PD0', at: 0.01, text: 'on', taken: 0 }]]);
	});

	test('an ATtiny85 measures a pin against the 3.3 V of its regulator, by the registers of its data sheet, and has no bus that is run', async () => {
		// The firmware holds the light on while PB4 is at half of the supply or more.
		const high = await run({ run: 'tiny.board.json', for: 0.01, analog: { 'U2.PB4': 2 } });
		assert.deepStrictEqual([high.exitCode, high.report.lights.D1.times, high.report.analog?.['U2.PB4'].volts, high.report.analog?.['U2.PB4'].against, high.report.analog?.['U2.PB4'].reads, high.report.findings], [0, 1, 2, 3.3, 620, []]);
		const low = await run({ run: 'tiny.board.json', for: 0.01, analog: { 'U2.PB4': 1.6 } });
		assert.deepStrictEqual([low.exitCode, low.report.lights.D1.times, low.report.analog?.['U2.PB4'].reads], [0, 0, 496]);
		// A part on its pins is never addressed, and the report says so beside it; text is refused, since it has no serial port.
		await fs.writeFile(join(folder, 'tiny-sensor.board.json'), tiny.replace('{ "name": "TP1", "footprint": "pinrow2", "at": [-3, -7], "value": "sense" }',
			'{ "name": "U3", "footprint": "soic8", "at": [-3, -7], "pins": { "SDA": 1, "SCL": 2, "GND": 4, "VCC": 8 }, "model": { "is": "i2c", "address": 72 } }').replace('"U2.PB4", "TP1.1"', '"U2.PB4", "U3.SDA"'));
		const sensed = await run({ run: 'tiny-sensor.board.json', for: 0.01, analog: { 'U2.PB4': 2 } });
		assert.deepStrictEqual([sensed.exitCode, sensed.report.findings, sensed.report.i2c, sensed.report.devices], [0, [], undefined,
			{ U3: { address: 72, addressed: 0, writes: 0, written: [], note: 'An attiny85 is run without I2C hardware of its own, so "U3" is never addressed: a bus that firmware makes by toggling pins is not decoded.' } }]);
	});

	test('an ATtiny85 reads its temperature as its data sheet has it at 25 degrees: 300 against its own 1.1 V (D173)', async () => {
		// The light is on while the upper eight bits of the reading are 75 or more, and dark while they are below 76: 300 to 303.
		await fs.writeFile(join(folder, 'tiny-temperature-75.hex'), tinyTemperatureFirmware(75));
		await fs.writeFile(join(folder, 'tiny-temperature-76.hex'), tinyTemperatureFirmware(76));
		const at = async (least: number) => (await run({ run: 'tiny.board.json', for: 0.01, firmware: `tiny-temperature-${least}.hex` })).report.lights.D1.times;
		assert.deepStrictEqual([await at(75), await at(76)], [1, 0]);
	});

	test('a runner with the engine\'s microcontroller, advanced in step and sent text between, does what the command reports', async () => {
		const engine = await loadBaseHalfBoardEngine();
		const reading = readBaseHalfBoard(sensor, name => engine.footprint(name));
		assert.deepStrictEqual(reading.errors, undefined);
		const runner = startBaseHalfBoardRun(baseHalfBoardCircuitOf(reading.board!), readBaseHalfBoardFirmware(I2C_SERIAL_FIRMWARE).bytes!, engine.chip);
		const seen: string[] = [];
		for (let piece = 1; piece <= 50; piece++) {
			runner.advance(piece / 100);
			if (piece === 30) {
				assert.strictEqual(runner.send('on\n'), true);
			}
			seen.push(runner.serial[0]?.text ?? '');
		}
		// A character takes about a thousandth of a second to arrive and as long to be sent back.
		assert.deepStrictEqual([seen[29], seen[30], seen[49]], ['', 'ON\n', 'ON\n']);
		assert.deepStrictEqual(runner.report(), (await run({ run: 'sensor.board.json', for: 0.5, serial: said })).report);
	});

	test('a request that cannot be run is refused in words that say what there is', async () => {
		const error = async (request: object) => (await run(request)).report.error;
		// The chips that have a serial port are named: the ATmega2560 too (D183).
		assert.strictEqual(await error({ run: 'tiny.board.json', serial: said }), '"serial" sends text to the serial input of the microcontroller, and an attiny85 has no serial port of its own, which an atmega328p, an atmega2560, and an rp2040 have.');
		assert.strictEqual(await error({ run: 'sensor.board.json', serial: [{ at: 0, text: 'café €' }] }), '"serial" sends each character as one byte, by its code, and "€" in "café €" has a code above 255.');
		assert.strictEqual(await error({ run: 'sensor.board.json', serial: 'on' }), '"serial" is a list of texts sent to the microcontroller\'s serial input, each with when, in seconds: [{"at": 0.2, "text": "on\\n"}].');
		assert.strictEqual(await error({ run: 'sensor.board.json', serial: [{ at: -1, text: 'on' }] }), '"serial" is a list of texts sent to the microcontroller\'s serial input, each with when, in seconds: [{"at": 0.2, "text": "on\\n"}].');
		assert.strictEqual(await error({ run: 'memory.board.json', analog: { 'U1.PB0': 1 } }), '"analog" gives "U1.PB0" a voltage, and it is no pin that the microcontroller measures: "U1", an atmega328p, measures U1.PC0, U1.PC1, U1.PC2, U1.PC3, U1.PC4, U1.PC5, U1.ADC6, U1.ADC7.');
		assert.strictEqual(await error({ run: 'memory.board.json', analog: { 'R1.1': 1 } }), '"analog" gives "R1.1" a voltage, and it is no pin that the microcontroller measures: "U1", an atmega328p, measures U1.PC0, U1.PC1, U1.PC2, U1.PC3, U1.PC4, U1.PC5, U1.ADC6, U1.ADC7.');
		assert.strictEqual(await error({ run: 'tiny.board.json', analog: { 'U2.PB0': 1 } }), '"analog" gives "U2.PB0" a voltage, and it is no pin that the microcontroller measures: "U2", an attiny85, measures U2.PB5, U2.PB2, U2.PB4, U2.PB3.');
		assert.strictEqual(await error({ run: 'memory.board.json', analog: { 'U1.PC0': -1 } }), '"analog" gives voltages to pins the microcontroller measures, each as "PART.PIN" with its volts, 0 or more: {"U1.PC0": 1.65}.');
		assert.strictEqual(await error({ run: 'memory.board.json', analog: [1.65] }), '"analog" gives voltages to pins the microcontroller measures, each as "PART.PIN" with its volts, 0 or more: {"U1.PC0": 1.65}.');
		// A board of logic alone has no microcontroller to send to or to measure.
		await fs.writeFile(join(folder, 'counter.json'), COUNTER_NETLIST);
		await fs.writeFile(join(folder, 'logic.board.json'), `{ "board": 1, "outline": { "rect": [30, 20] }, "parts": [
			{ "name": "J1", "footprint": "pinrow2", "at": [-11, 0], "pins": { "V": 1, "G": 2 }, "model": { "is": "supply", "volts": { "V": 3.3, "G": 0 } } },
			{ "name": "U1", "footprint": "soic8", "at": [3, 0], "pins": { "VCC": 8, "GND": 4, "clk": 1, "rst": 2, "en": 3 }, "model": { "is": "logic", "netlist": "counter.json" } }
		], "nets": [ { "name": "3V3", "pins": ["J1.V", "U1.VCC", "U1.rst", "U1.en"] }, { "name": "GND", "pins": ["J1.G", "U1.GND", "U1.clk"] } ] }`);
		assert.strictEqual(await error({ run: 'logic.board.json', serial: said }), '"serial" sends text to the serial input of the microcontroller, and the board has no microcontroller.');
		assert.strictEqual(await error({ run: 'logic.board.json', analog: { 'U1.clk': 1 } }), '"analog" gives "U1.clk" a voltage, and the board has no microcontroller to measure it.');
	});
});
