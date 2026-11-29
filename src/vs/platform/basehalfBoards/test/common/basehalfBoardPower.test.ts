/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfBoardPinState, IBaseHalfBoardCircuit } from '../../common/basehalfBoardCircuit.js';
import { baseHalfBoardCircuitOf } from '../../common/basehalfBoardCircuitOf.js';
import { baseHalfBoardElectricalOf } from '../../common/basehalfBoardRatings.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { IBaseHalfBoardChip, IBaseHalfBoardChipEvents, IBaseHalfBoardRunReport, runBaseHalfBoard } from '../../common/basehalfBoardRun.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';

/**
 * What gives a board its power and what holds it off (docs/specs/board-running.md,
 * "A regulator's enable" and "A USB-C sink", criteria 43 and 45), a
 * resistor's `ohms`, and `set` as the reader takes it (criterion 42), with a
 * microcontroller played by a script.
 */
suite('BaseHalf boards: a regulator\'s enable, a USB-C sink, and set (D170)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	/** The pads of a part written into the file: `count` pads in a row. */
	const pads = (count: number) => `{ "pads": [${Array.from({ length: count }, (_, index) => `{ "pin": ${index + 1}, "at": [${index * 1.27}, 0], "size": [0.6, 1.5] }`).join(', ')}] }`;

	/**
	 * A USB-C receptacle with its two resistors of 5.1 k from its CC pins to the ground, a regulator of 3.3 V whose enable is on
	 * VBUS, an ATmega328P at 8 MHz behind it, and a red light on PB5 through 330 ohms. `change` plants a fault.
	 */
	const board = (change: (text: string) => string = text => text) => change(`{
		"board": 1,
		"outline": { "rect": [44, 30] },
		"parameters": { "rd": 5100 },
		"parts": [
			{ "name": "J1", "footprint": ${pads(4)}, "at": [-18, 0], "value": "USB-C receptacle", "pins": { "VBUS": 1, "GND": 2, "CC1": 3, "CC2": 4 },
				"model": { "is": "supply", "volts": { "VBUS": 5, "GND": 0 }, "cc": ["CC1", "CC2"] } },
			{ "name": "R1", "footprint": "0603", "at": [-10, 8], "value": "5.1k", "model": "resistor" },
			{ "name": "R2", "footprint": "0603", "at": [-10, -8], "value": "CC2 resistor", "model": { "is": "resistor", "ohms": "rd" } },
			{ "name": "U2", "footprint": "sot223", "at": [-3, 0], "value": "AP2112K-3.3", "pins": { "GND": 1, "VOUT": 2, "VIN": 3, "EN": 4 },
				"model": { "is": "regulator", "volts": 3.3, "enable": "EN" } },
			{ "name": "U1", "footprint": ${pads(3)}, "at": [6, 5], "pins": { "VCC": 1, "GND": 2, "PB5": 3 }, "model": { "is": "atmega328p", "clock": 8000000 } },
			{ "name": "R3", "footprint": "0603", "at": [12, 8], "value": "330", "model": "resistor" },
			{ "name": "D1", "footprint": "0603", "at": [16, 8], "value": "red", "pins": { "A": 1, "K": 2 }, "model": "led" }
		],
		"nets": [
			{ "name": "VBUS", "pins": ["J1.VBUS", "U2.VIN", "U2.EN"] },
			{ "name": "GND", "pins": ["J1.GND", "R1.2", "R2.2", "U2.GND", "U1.GND", "D1.K"] },
			{ "name": "CC1", "pins": ["J1.CC1", "R1.1"] },
			{ "name": "CC2", "pins": ["J1.CC2", "R2.1"] },
			{ "name": "3V3", "pins": ["U2.VOUT", "U1.VCC"] },
			{ "name": "LED", "pins": ["U1.PB5", "R3.1"] },
			{ "name": "LED_A", "pins": ["R3.2", "D1.A"] }
		]
	}`);

	function circuitOf(text: string, set?: ReadonlyMap<string, number>): IBaseHalfBoardCircuit {
		const reading = readBaseHalfBoard(text, testFootprints, undefined, set);
		assert.deepStrictEqual(reading.errors, undefined);
		return baseHalfBoardCircuitOf(reading.board!);
	}

	/** A chip that drives PB5 high from 0.25 s on. */
	const chip = (_kind: string, clock: number, _firmware: Uint8Array, events: IBaseHalfBoardChipEvents): IBaseHalfBoardChip => {
		let high = false;
		const played: IBaseHalfBoardChip & { cycles: number } = {
			cycles: 0,
			pins: ['PB5'],
			pin: (): BaseHalfBoardPinState => high ? 'high' : 'low',
			setInput: () => { },
			run: until => {
				if (!high && until >= 0.25 * clock) {
					played.cycles = Math.round(0.25 * clock);
					high = true;
					events.pinsChanged();
				}
				played.cycles = until;
			}
		};
		return played;
	};
	const run = (text: string, set?: ReadonlyMap<string, number>): IBaseHalfBoardRunReport => runBaseHalfBoard(circuitOf(text, set), new Uint8Array(4), chip, { for: 1, presses: [] });
	const kinds = (report: IBaseHalfBoardRunReport) => report.findings.map(finding => [finding.kind, finding.where, finding.at]);

	test('a sink with both its resistors, and a regulator whose enable is on its input, run as without either', () => {
		const report = run(board());
		// The red light from 3.3 V through 37.75 + 330 ohms, on its curve from 4 mA to 5 mA: 4.02835 mA, lit from 0.25 s.
		assert.deepStrictEqual([report.ok, report.findings, report.lights.D1, report.currents?.parts?.D1.amps], [true, [], { times: 1, on: [[0.25, 1]] }, 0.00403]);
		// The resistors of the CC pins carry nothing: the charger that holds them is not in the circuit.
		assert.deepStrictEqual([report.currents?.parts?.R1, report.currents?.parts?.R2], [{ amps: 0 }, { amps: 0 }]);
	});

	test('a regulator whose enable is held low gives nothing, which its note says; one whose enable is left open is floating before the run', () => {
		const low = run(board(text => text.replace('"J1.VBUS", "U2.VIN", "U2.EN"', '"J1.VBUS", "U2.VIN"').replace('"U1.GND", "D1.K"', '"U1.GND", "D1.K", "U2.EN"')));
		assert.deepStrictEqual([low.ok, low.ran, kinds(low), low.currents?.parts?.U2], [false, 0, [['no power', 'U1.VCC', undefined]], {
			amps: 0, note: 'From 0 s it gives nothing: its enable U2.EN is at 0 V, below the 1.5 V from which it gives.'
		}]);
		const open = run(board(text => text.replace('"J1.VBUS", "U2.VIN", "U2.EN"', '"J1.VBUS", "U2.VIN"')));
		assert.deepStrictEqual([open.ok, open.findings.map(finding => [finding.kind, finding.where, finding.message])], [false, [
			['floating', 'U2.EN', 'U2.EN, the enable of the regulator "U2", is in no net, which nothing holds to a level: a real regulator whose enable is left open may be on or off, and the run takes it as off, so it gives nothing. Tie it to U2.VIN to keep it on, or hold it with a resistor and drive it from a pin.'],
			['no power', 'U1.VCC', 'U1.VCC does not reach a high level, so the microcontroller has no power and does not run.']
		]]);
		// Held high through a resistor from its input, it gives; an enable of 6 V from 5 V does not.
		const pulled = (enable: string) => board(text => text.replace('"J1.VBUS", "U2.VIN", "U2.EN"', '"J1.VBUS", "U2.VIN", "R4.1"').replace('{ "name": "R3"', '{ "name": "R4", "footprint": "0603", "at": [-3, 8], "value": "100k", "model": "resistor" },\n{ "name": "R3"')
			.replace('"model": { "is": "regulator", "volts": 3.3, "enable": "EN" }', `"model": { "is": "regulator", "volts": 3.3, "enable": "EN"${enable} }`)).replace('{ "name": "3V3"', '{ "name": "EN", "pins": ["R4.2", "U2.EN"] },\n{ "name": "3V3"');
		assert.deepStrictEqual(run(pulled('')).findings, []);
		// Its enable at 5 V is below a level of 6 V: the levels have the chip powered, and the solve has the regulator give nothing, so
		// the chip is at 0 V and the light it drives is dim.
		const above = run(pulled(', "enableVolts": 6'));
		assert.deepStrictEqual([kinds(above), above.currents?.parts?.U2.note], [[['low supply', 'U1.VCC', 0], ['dim', 'D1', 0.25]], 'From 0 s it gives nothing: its enable U2.EN is at 5 V, below the 6 V from which it gives.']);
	});

	test('a USB-C sink gives only while a CC pin has its resistor of 5.1 k to the ground, and works one way round with one', () => {
		const neither = run(board(text => text.replace('{ "name": "CC1", "pins": ["J1.CC1", "R1.1"] },', '').replace('{ "name": "CC2", "pins": ["J1.CC2", "R2.1"] },', '')));
		assert.deepStrictEqual([neither.ok, neither.ran, neither.findings.map(finding => [finding.kind, finding.where, finding.message]), neither.currents?.supplies], [false, 0, [
			['no pull-down', 'J1.CC1', 'J1.CC1 is in no net, with no resistor to the ground, and J1.CC2 has no resistor of 5.1 kilohms to the ground either: a USB-C charger gives VBUS only to a sink that holds a CC pin to the ground through 5.1 kilohms, its Rd in the USB Type-C Specification, so J1 gives nothing. A resistor of 5.1 kilohms from each CC pin to the ground lets it give, either way round the plug is put in.'],
			['no pull-down', 'J1.CC2', 'J1.CC2 is in no net, with no resistor to the ground, and J1.CC1 has no resistor of 5.1 kilohms to the ground either: a USB-C charger gives VBUS only to a sink that holds a CC pin to the ground through 5.1 kilohms, its Rd in the USB Type-C Specification, so J1 gives nothing. A resistor of 5.1 kilohms from each CC pin to the ground lets it give, either way round the plug is put in.'],
			['no power', 'U1.VCC', 'U1.VCC does not reach a high level, so the microcontroller has no power and does not run.']
		], { J1: { amps: 0 } }]);
		// With one resistor it gives, and the other pin is found.
		const one = run(board(text => text.replace('{ "name": "CC2", "pins": ["J1.CC2", "R2.1"] },', '')));
		assert.deepStrictEqual([one.ok, one.lights.D1.times, one.findings.map(finding => [finding.kind, finding.where, finding.message])], [false, 1, [
			['no pull-down', 'J1.CC2', 'J1.CC2 is in no net, with no resistor to the ground, and J1.CC1 has its resistor: a USB-C plug meets one CC pin, by the way round it is put in, so a charger gives VBUS one way round and not the other. A resistor of 5.1 kilohms from J1.CC2 to the ground lets it give either way round.']
		]]);
		// A resistor of 10 k is outside the range of a sink's; one of 5.1 k given as the board's parameter, and set to 4.7 k, is within it.
		const ten = run(board(text => text.replace('"value": "5.1k"', '"value": "10k"')));
		assert.deepStrictEqual(ten.findings.map(finding => [finding.kind, finding.where, finding.message]), [
			['no pull-down', 'J1.CC1', 'J1.CC1 has R1 of 10 kilohms to the ground, outside the 4.08 kilohms to 6.12 kilohms of a sink\'s resistor, and J1.CC2 has its resistor: a USB-C plug meets one CC pin, by the way round it is put in, so a charger gives VBUS one way round and not the other. A resistor of 5.1 kilohms from J1.CC1 to the ground lets it give either way round.']
		]);
		assert.deepStrictEqual([kinds(run(board(), new Map([['rd', 4700]]))), kinds(run(board(), new Map([['rd', 22000]])))], [[], [['no pull-down', 'J1.CC2', undefined]]]);
	});

	test('a resistor\'s ohms are its model\'s where it gives them, an expression over the parameters, and the value is then not read', () => {
		const figures = (text: string, set?: ReadonlyMap<string, number>) => baseHalfBoardElectricalOf(readBaseHalfBoard(text, testFootprints, undefined, set).board!).electrical?.parts.get('R2');
		assert.deepStrictEqual([figures(board()), figures(board(), new Map([['rd', 200000]])), figures(board(text => text.replace('"ohms": "rd"', '"ohms": "rd * 2"')))], [
			{ is: 'resistor', ohms: 5100, watts: 0.1, size: '0603' }, { is: 'resistor', ohms: 200000, watts: 0.1, size: '0603' }, { is: 'resistor', ohms: 10200, watts: 0.1, size: '0603' }
		]);
		// No ohms and no value: not known, as before.
		assert.deepStrictEqual(baseHalfBoardElectricalOf(readBaseHalfBoard(board(text => text.replace('"value": "CC2 resistor", "model": { "is": "resistor", "ohms": "rd" }', '"model": "resistor"')), testFootprints).board!).electrical?.unknown, ['R2']);
	});

	test('the errors of the new fields, and set as the reader takes it', () => {
		const errors = (text: string, set?: ReadonlyMap<string, number>) => readBaseHalfBoard(text, testFootprints, undefined, set).errors?.map(error => [error.path, error.message]);
		assert.deepStrictEqual(errors(board(text => text.replace('"cc": ["CC1", "CC2"]', '"cc": ["CC1"]'))), [['parts[0].model.cc', '"cc" is the two CC pins of a USB-C receptacle, by their names in "pins" or their pads\' numbers, and neither of them in "volts": ["CC1", "CC2"].']]);
		assert.deepStrictEqual(errors(board(text => text.replace('"cc": ["CC1", "CC2"]', '"cc": ["CC1", "SBU"]'))), [['parts[0].model', 'This supply needs the pin "SBU", and the part has none of that name: name it in "pins".']]);
		assert.deepStrictEqual(errors(board(text => text.replace('"enable": "EN"', '"enableVolts": 1.2'))), [['parts[3].model.enableVolts', '"enableVolts" is the voltage from which the regulator\'s enable turns it on: give the pin with "enable" too, as "enable": "EN".']]);
		assert.deepStrictEqual(errors(board(text => text.replace('"enable": "EN"', '"enable": "SHDN"'))), [['parts[3].model', 'A regulator needs the pin "SHDN", and the part has none of that name: name it in "pins".']]);
		assert.deepStrictEqual(errors(board(text => text.replace('"ohms": "rd"', '"ohms": -5'))), [['parts[2].model.ohms', '"ohms" is not less than 0; it is -5.']]);
		// A name that is no parameter of the file is refused, with the parameters there are.
		assert.deepStrictEqual(errors(board(), new Map([['ldr', 5]])), [['set.ldr', 'The file has no parameter named "ldr"; it has "rd".']]);
		assert.deepStrictEqual(readBaseHalfBoard(board(), testFootprints, undefined, new Map([['rd', 4700]])).board?.parameters, new Map([['rd', 4700]]));
	});
});
