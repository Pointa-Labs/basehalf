/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BASEHALF_BOARD_CHIP_PINS, BaseHalfBoardPinState, IBaseHalfBoardCircuit } from '../../common/basehalfBoardCircuit.js';
import { baseHalfBoardCircuitOf } from '../../common/basehalfBoardCircuitOf.js';
import { BASEHALF_BOARD_CHIP_FIGURES, baseHalfBoardAtSupply, baseHalfBoardGroupPins, baseHalfBoardGroupWords, baseHalfBoardLeastSupply, baseHalfBoardMostClock, baseHalfBoardOwnAmps } from '../../common/basehalfBoardRatings.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { IBaseHalfBoardChip, IBaseHalfBoardChipEvents, runBaseHalfBoard, startBaseHalfBoardRun } from '../../common/basehalfBoardRun.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';

/**
 * The ATmega2560 of a run (docs/specs/board-running.md, "The ATmega2560"),
 * with a microcontroller played by a script: its figures from its data
 * sheet, the sums of its groups of pins, its supply pins held to four of
 * 200 mA, its grade from 4.5 V, text sent to each of its four serial ports
 * by the port's receiving pin, and its model in a board file.
 */
suite('BaseHalf boards: the ATmega2560 (D183)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const figures = BASEHALF_BOARD_CHIP_FIGURES.atmega2560;
	/** The chip's clock in the tests that run: 16 MHz, at which it draws 20.3 mA at 5 V. */
	const CLOCK = 16_000_000;

	test('its own current at its clocks and supplies, its pins as the other chips\' at each supply, its pull-up, and its grade from 4.5 V up to 16 MHz', () => {
		const own = (megahertz: number, volts = 5) => Number((baseHalfBoardOwnAmps(figures, megahertz * 1e6) * volts / 5).toPrecision(6));
		// 10 mA at 8 MHz and 5 V by its table, 20.3 mA at 16 MHz by its curve: 1.25 mA a megahertz up to 8 MHz, 1.2875 beyond.
		assert.deepStrictEqual([1, 4, 8, 12, 16].map(megahertz => own(megahertz)), [0.00125, 0.005, 0.01, 0.01515, 0.0203]);
		// Its data sheet's other points: 3.2 mA at 4 MHz and 3 V, 0.5 mA at 1 MHz and 2 V, 7.0 mA at 8 MHz and 3.3 V, 17.8 mA at 16 MHz and 4.5 V.
		assert.deepStrictEqual([own(4, 3), own(1, 2), own(8, 3.3), own(16, 4.5)], [0.003, 0.0005, 0.0066, 0.01827]);
		assert.deepStrictEqual([1.8, 3, 3.3, 4, 5, 5.5].map(volts => Number(baseHalfBoardAtSupply(figures.outputOhms, volts).toPrecision(6))), [35, 35, 33.5, 30, 25, 25]);
		assert.deepStrictEqual([figures.pullUpOhms, figures.pinAmpsMost, figures.supplyAmpsMost, figures.supplyVoltsMost, figures.supplyVoltsRun, figures.pinAmpsRecommended], [36000, 0.04, 0.8, 6, 5.5, [0.01, 0.02]]);
		// 4.5 V at any clock up to 16 MHz, and no supply above it; up to 16 MHz from 4.5 V, and no clock below it.
		assert.deepStrictEqual([1e6, 8e6, 16e6, 16.000001e6, 20e6].map(hertz => baseHalfBoardLeastSupply(figures, hertz)), [4.5, 4.5, 4.5, undefined, undefined]);
		assert.deepStrictEqual([3.3, 4.49, 4.5, 5, 5.5].map(volts => baseHalfBoardMostClock(figures, volts)), [undefined, undefined, 16e6, 16e6, 16e6]);
	});

	test('its groups of pins: each of its 86 pins in one, by its data sheet\'s notes', () => {
		const groups = (figures.groups ?? []).map(group => [baseHalfBoardGroupWords(group.of), group.amps]);
		assert.deepStrictEqual(groups, [
			['PJ0 to PJ7, PA0 to PA7, and PG2', 0.2],
			['PC0 to PC7, PG0, PG1, PD0 to PD7, and PL0 to PL7', 0.2],
			['PG3, PG4, PB0 to PB7, and PH0 to PH7', 0.2],
			['PE0 to PE7 and PG5', 0.1],
			['PF0 to PF7 and PK0 to PK7', 0.1]
		]);
		// The pins of its ports A to L without I, port G with six: each in exactly one group.
		const ports = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K', 'L'].flatMap(letter => Array.from({ length: letter === 'G' ? 6 : 8 }, (_, bit) => `P${letter}${bit}`));
		const grouped = (figures.groups ?? []).flatMap(group => baseHalfBoardGroupPins(group.of));
		assert.deepStrictEqual([ports.length, grouped.length, [...grouped].sort(), new Set(grouped).size], [86, 86, [...ports].sort(), 86]);
		// Its measured pins are those of ports F and K, and its serial ports and buses are on pins of its ports.
		const pins = BASEHALF_BOARD_CHIP_PINS.atmega2560;
		assert.deepStrictEqual([pins.analog, [...pins.serial!.flatMap(port => [port.out, port.in]), pins.i2c!.sda, pins.i2c!.scl, pins.spi!.mosi, pins.spi!.miso, pins.spi!.sck].every(pin => ports.includes(pin))],
			[[...baseHalfBoardGroupPins(['F']), ...baseHalfBoardGroupPins(['K'])], true]);
	});

	/**
	 * A board of an ATmega2560 at 16 MHz on a supply of `volts`, with a
	 * resistor of `ohms` from each named pin to the supply's high pin or to
	 * its ground, where `to` says, each made for half a watt.
	 */
	const board = (pins: readonly string[], ohms: number, to: 'VCC' | 'GND', volts = 5, clock = CLOCK) => {
		const names = ['VCC', 'GND', ...pins];
		const resistors = pins.map((pin, index) => `{ "name": "R${index + 1}", "footprint": "0603", "at": [${10 + index * 2}, 0], "value": "${ohms}", "model": { "is": "resistor", "watts": 0.5 } }`);
		const text = `{
			"board": 1,
			"outline": { "rect": [120, 40] },
			"parts": [
				{ "name": "J1", "footprint": "pinrow2", "at": [-50, 0], "pins": { "VCC": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VCC": ${volts}, "GND": 0 } } },
				{ "name": "U1", "footprint": { "pads": [${names.map((_, index) => `{ "pin": ${index + 1}, "at": [${index * 0.5}, -10], "size": [0.3, 1.5] }`).join(', ')}] }, "at": [-40, 0],
					"pins": { ${names.map((name, index) => `"${name}": ${index + 1}`).join(', ')} },
					"model": { "is": "atmega2560", "clock": ${clock} } },
				${resistors.join(',\n')}
			],
			"nets": [
				{ "name": "5V", "pins": ["J1.VCC", "U1.VCC"${to === 'VCC' ? pins.map((_, index) => `, "R${index + 1}.2"`).join('') : ''}] },
				{ "name": "GND", "pins": ["J1.GND", "U1.GND"${to === 'GND' ? pins.map((_, index) => `, "R${index + 1}.2"`).join('') : ''}] },
				${pins.map((pin, index) => `{ "name": "N${pin}", "pins": ["U1.${pin}", "R${index + 1}.1"] }`).join(',\n')}
			]
		}`;
		const reading = readBaseHalfBoard(text, testFootprints);
		assert.deepStrictEqual(reading.errors, undefined);
		return baseHalfBoardCircuitOf(reading.board!);
	};

	/** A microcontroller played by a script that drives its named pins as `state` from the start. */
	const driving = (pins: readonly string[], state: BaseHalfBoardPinState) => (_kind: string, _clock: number, _firmware: Uint8Array, events: IBaseHalfBoardChipEvents): IBaseHalfBoardChip => {
		const played: IBaseHalfBoardChip & { cycles: number } = {
			cycles: 0,
			pins: [...pins],
			pin: () => state,
			setInput: () => { },
			run: until => {
				played.cycles = until;
			}
		};
		return played;
	};
	const run = (circuit: IBaseHalfBoardCircuit, pins: readonly string[], state: BaseHalfBoardPinState) => runBaseHalfBoard(circuit, new Uint8Array(4), driving(pins, state), { for: 0.01, presses: [] });

	test('a group of its pins that sinks or sources more than its sum is a note beside the chip, and no finding', () => {
		// Six pins of port E, each through 270 ohms and its own 25: 5 / 295 = 16.95 mA each, 101.7 mA together, above the
		// 100 mA of the group of port E and PG5. Each pin is within its recommended 20 mA.
		const six = ['PE0', 'PE1', 'PE2', 'PE3', 'PE4', 'PE5'];
		const sinking = run(board(six, 270, 'VCC'), six, 'low');
		const sourcing = run(board(six, 270, 'GND'), six, 'high');
		assert.deepStrictEqual([sinking.ok, sinking.findings, sinking.currents?.parts?.U1.note, sinking.currents?.parts?.U1.pins?.PE0], [true, [],
			'From 0 s its pins PE0 to PE7 and PG5 sink 102 mA together, above the 100 mA its data sheet gives that group: the data sheet gives the levels of those pins only within it.',
			{ amps: 0.0169, at: 0 }]);
		assert.deepStrictEqual([sourcing.ok, sourcing.findings, sourcing.currents?.parts?.U1.note], [true, [],
			'From 0 s its pins PE0 to PE7 and PG5 source 102 mA together, above the 100 mA its data sheet gives that group: the data sheet gives the levels of those pins only within it.']);
		// Five of them, 84.7 mA, are within it; so are six pins spread over two groups.
		const five = six.slice(0, 5);
		const spread = ['PE0', 'PE1', 'PE2', 'PL0', 'PL1', 'PL2'];
		assert.deepStrictEqual([run(board(five, 270, 'VCC'), five, 'low').currents?.parts?.U1.note, run(board(spread, 270, 'VCC'), spread, 'low').currents?.parts?.U1.note], [undefined, undefined]);
	});

	test('its VCC and its GND are held to four of 200 mA, 800 mA, as one pin each of its four VCC pins', () => {
		// 25 pins of three groups, each through 125 ohms and its own 25: 33.3 mA each, within the 40 mA of a pin. With its own
		// 20.3 mA, its VCC carries 853.6 mA, above its 800 mA. The groups that source more than their sums say so beside it.
		const pins = [...baseHalfBoardGroupPins(['A', 'C', 'L']), 'PD0'];
		const report = run(board(pins, 125, 'GND'), pins, 'high');
		assert.deepStrictEqual([report.ok, report.findings.map(finding => [finding.kind, finding.where, finding.message])], [false, [
			['over rating', 'U1.VCC', 'U1.VCC carries 854 mA, above its absolute maximum of 800 mA: its own current and what its pins give from it. Less from its pins keeps it in its rating.']
		]]);
		assert.deepStrictEqual(report.currents?.parts?.U1.note, 'From 0 s its pins PJ0 to PJ7, PA0 to PA7, and PG2 source 267 mA together, above the 200 mA its data sheet gives that group: the data sheet gives the levels of those pins only within it. From 0 s its pins PC0 to PC7, PG0, PG1, PD0 to PD7, and PL0 to PL7 source 567 mA together, above the 200 mA its data sheet gives that group: the data sheet gives the levels of those pins only within it.');
		// 23 of them, 787 mA with its own, are within it.
		const fewer = pins.slice(0, 23);
		assert.deepStrictEqual(run(board(fewer, 125, 'GND'), fewer, 'high').findings, []);
	});

	test('below the 4.5 V of its grade, or above its 16 MHz, it is low supply', () => {
		const low = run(board(['PA0'], 1000, 'GND', 3.3), ['PA0'], 'low');
		const fast = run(board(['PA0'], 1000, 'GND', 5, 20_000_000), ['PA0'], 'low');
		assert.deepStrictEqual([low, fast].map(report => report.findings.map(finding => [finding.kind, finding.where, finding.message])), [
			[['low supply', 'U1.VCC', 'U1 runs at 16 MHz on 3.3 V, below the 4.5 V its data sheet asks at that clock. No clock of it runs on 3.3 V: a supply of 4.5 V or more keeps it within its data sheet.']],
			[['low supply', 'U1.VCC', 'U1 runs at 20 MHz, above the 16 MHz at which its data sheet runs it from 4.5 V: no supply keeps it within its data sheet at that clock. A clock of 16 MHz or less does.']]
		]);
		// A pin with its pull-up on draws 5 V over 36 kilohms.
		const pulled = run(board(['PA0'], 1, 'GND'), ['PA0'], 'pullup');
		assert.deepStrictEqual(pulled.currents?.parts?.U1.pins?.PA0, { amps: 0.000139, at: 0 });
	});

	test('text is sent to each of its serial ports by the port\'s receiving pin, each port in its turn, and the report names each text\'s pin', () => {
		const circuit = board(['PE0', 'PD2', 'PH0', 'PJ0'], 10000, 'VCC');
		/** A chip played by a script with four serial ports: each byte arrives ten cycles after the one before it at its own port. */
		const ports: { readonly byte: number; readonly port: number; readonly at: number }[] = [];
		const listening = (_kind: string, _clock: number, _firmware: Uint8Array, events: IBaseHalfBoardChipEvents): IBaseHalfBoardChip => {
			const arriving: { at: number; byte: number; port: number }[] = [];
			const played: IBaseHalfBoardChip & { cycles: number } = {
				cycles: 0,
				pins: ['PE0', 'PD2', 'PH0', 'PJ0'],
				pin: () => 'input',
				setInput: () => { },
				run: until => {
					arriving.sort((a, b) => a.at - b.at);
					while (arriving.length > 0 && arriving[0].at <= until) {
						const byte = arriving.shift()!;
						played.cycles = byte.at;
						ports.push({ byte: byte.byte, port: byte.port, at: byte.at });
						// The receiver of USART2 is off, and loses what arrives.
						events.received(byte.byte, byte.port !== 2, byte.port);
					}
					played.cycles = until;
				},
				receive: (bytes, port = 0) => {
					let at = Math.max(played.cycles, ...arriving.filter(each => each.port === port).map(each => each.at));
					for (const byte of bytes) {
						at += 10;
						arriving.push({ at, byte, port });
					}
				}
			};
			return played;
		};
		const report = runBaseHalfBoard(circuit, new Uint8Array(4), listening, {
			for: 0.001, presses: [],
			serial: [{ at: 0, text: 'ab', pin: 'PJ0' }, { at: 0, text: 'c' }, { at: 0, text: 'de', pin: 'PD2' }, { at: 0, text: 'f', pin: 'PH0' }]
		});
		assert.deepStrictEqual(report.serialIn, [
			{ pin: 'U1.PJ0', at: 0, text: 'ab', taken: 2 },
			{ pin: 'U1.PE0', at: 0, text: 'c', taken: 1 },
			{ pin: 'U1.PD2', at: 0, text: 'de', taken: 2 },
			{ pin: 'U1.PH0', at: 0, text: 'f', taken: 0 }
		]);
		// Each port took its bytes in their turn, apart from the others: the first byte of each ten cycles after the start.
		assert.deepStrictEqual(ports.map(each => [String.fromCharCode(each.byte), each.port, each.at]), [['a', 3, 10], ['c', 0, 10], ['d', 1, 10], ['f', 2, 10], ['b', 3, 20], ['e', 1, 20]]);
		// A pin that is no receiving pin of the chip takes nothing; nor does a chip without serial ports.
		const runner = startBaseHalfBoardRun(circuit, new Uint8Array(4), listening);
		assert.deepStrictEqual([runner.send('x', 'PB0'), runner.send('x', 'PE1'), runner.send('x', 'PJ0'), runner.send('x')], [false, false, true, true]);
	});

	test('its model is read with its clock and its firmware, and needs its supply pins as the others do', () => {
		const text = (pins: string) => `{ "board": 1, "outline": { "rect": [30, 20] }, "parts": [
			{ "name": "U1", "footprint": "sot223", "at": [0, 0], "pins": { ${pins} }, "model": { "is": "atmega2560", "clock": 16000000, "firmware": "build/mega.ino.hex" } }
		], "nets": [] }`;
		const read = readBaseHalfBoard(text('"VCC": 1, "GND": 2, "PB7": 3'), testFootprints);
		assert.deepStrictEqual([read.errors, read.board?.parts[0].model], [undefined, { is: 'chip', chip: 'atmega2560', clock: 16000000, firmware: 'build/mega.ino.hex' }]);
		assert.deepStrictEqual(readBaseHalfBoard(text('"VCC": 1, "PB7": 3'), testFootprints).errors?.map(error => [error.path, error.message]), [
			['parts[0].model', 'A microcontroller needs the pin "GND", and the part has none of that name: name it in "pins".']
		]);
	});
});
