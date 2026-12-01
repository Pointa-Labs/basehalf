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
		// The red light from 3.3 V through 33.5 + 330 ohms (D173), on its curve from 4 mA (1.81810 V) to 5 mA (1.83479 V), 16.691 ohms:
		// 1.54866 / 380.191 = 4.07338 mA, lit from 0.25 s.
		assert.deepStrictEqual([report.ok, report.findings, report.lights.D1, report.currents?.parts?.D1.amps], [true, [], { times: 1, on: [[0.25, 1]] }, 0.00407]);
		// The resistors of the CC pins carry nothing: the charger that holds them is not in the circuit.
		assert.deepStrictEqual([report.currents?.parts?.R1, report.currents?.parts?.R2], [{ amps: 0 }, { amps: 0 }]);
	});

	test('a regulator whose enable is held low gives nothing, which its note says; one whose enable is left open is floating before the run', () => {
		const low = run(board(text => text.replace('"J1.VBUS", "U2.VIN", "U2.EN"', '"J1.VBUS", "U2.VIN"').replace('"U1.GND", "D1.K"', '"U1.GND", "D1.K", "U2.EN"')));
		assert.deepStrictEqual([low.ok, low.ran, kinds(low), low.currents?.parts?.U2], [false, 0, [['no power', 'U1.VCC', 0]], {
			amps: 0, note: 'From 0 s it gives nothing: its enable U2.EN is at 0 V, below the 1.5 V from which it gives.'
		}]);
		const open = run(board(text => text.replace('"J1.VBUS", "U2.VIN", "U2.EN"', '"J1.VBUS", "U2.VIN"')));
		assert.deepStrictEqual([open.ok, open.findings.map(finding => [finding.kind, finding.where, finding.message])], [false, [
			['floating', 'U2.EN', 'U2.EN, the enable of the regulator "U2", is in no net, which nothing holds to a level: a real regulator whose enable is left open is off where it holds the enable low inside, as the AP2112 does through 3 megohms, and may be on or off where it does not; the run takes it as off, so it gives nothing. Tie it to U2.VIN to keep it on, or hold it with a resistor and drive it from a pin.'],
			// Where the way from the supply stops, and why (D195).
			['no power', 'U1.VCC', 'U1.VCC does not reach a high level, so the microcontroller has no power and does not run. The way from the supply stops at U2, which gives nothing at U2.VOUT: its enable U2.EN has no high level.']
		]]);
		// Held high through a resistor from its input, it gives; an enable of 6 V from 5 V does not.
		const pulled = (enable: string) => board(text => text.replace('"J1.VBUS", "U2.VIN", "U2.EN"', '"J1.VBUS", "U2.VIN", "R4.1"').replace('{ "name": "R3"', '{ "name": "R4", "footprint": "0603", "at": [-3, 8], "value": "100k", "model": "resistor" },\n{ "name": "R3"')
			.replace('"model": { "is": "regulator", "volts": 3.3, "enable": "EN" }', `"model": { "is": "regulator", "volts": 3.3, "enable": "EN"${enable} }`)).replace('{ "name": "3V3"', '{ "name": "EN", "pins": ["R4.2", "U2.EN"] },\n{ "name": "3V3"');
		assert.deepStrictEqual(run(pulled('')).findings, []);
		// Its enable at 5 V is below a level of 6 V: the levels have the chip powered, and the solve has the regulator give nothing, so
		// the chip is at 0 V, below the 1.8 V it runs from: it never runs, and is no `low supply` (D187).
		const above = run(pulled(', "enableVolts": 6'));
		assert.deepStrictEqual([kinds(above), above.findings[0].message, above.chip?.powered, above.currents?.parts?.U2.note], [[['no power', 'U1.VCC', 0]], 'U1 had no power at any moment of the run: its supply, its VCC over its GND, was 0 V, below the 1.8 V it needs to run, so the microcontroller never ran. The way from the supply stops at U2, which gives nothing at U2.VOUT: its enable U2.EN is at 5 V, below the 6 V from which it gives.', [], 'From 0 s it gives nothing: its enable U2.EN is at 5 V, below the 6 V from which it gives.']);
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
			['no pull-down', 'J1.CC1', 'J1.CC1 has 10 kilohms to the ground through R1, outside the 4.08 kilohms to 6.12 kilohms of a sink\'s Rd, and J1.CC2 has its resistor: a USB-C plug meets one CC pin, by the way round it is put in, so a charger gives VBUS one way round and not the other. A resistor of 5.1 kilohms from J1.CC1 to the ground lets it give either way round.']
		]);
		assert.deepStrictEqual([kinds(run(board(), new Map([['rd', 4700]]))), kinds(run(board(), new Map([['rd', 22000]])))], [[], [['no pull-down', 'J1.CC2', 0]]]);
	});

	test('a CC pin\'s Rd is its whole resistance to the ground, within 20%, or within 10% for a sink that detects the current a source advertises (D173)', () => {
		// R4 beside R1 from CC1 to the ground: two of 10 k are 5 k, within both ranges; 5.1 k beside 5.1 k is 2.55 k, within neither.
		const beside = (ohms: string, detects = '') => board(text => text.replace('"cc": ["CC1", "CC2"]', `"cc": ["CC1", "CC2"]${detects}`).replace('"value": "5.1k"', `"value": "${ohms}"`)
			.replace('{ "name": "R3"', `{ "name": "R4", "footprint": "0603", "at": [-10, 12], "value": "${ohms}", "model": "resistor" },\n{ "name": "R3"`).replace('"J1.CC1", "R1.1"', '"J1.CC1", "R1.1", "R4.1"').replace('"R2.2", "U2.GND"', '"R2.2", "R4.2", "U2.GND"'));
		assert.deepStrictEqual([kinds(run(beside('10k'))), kinds(run(beside('10k', ', "ccDetects": true')))], [[], []]);
		assert.deepStrictEqual(run(beside('5.1k')).findings.map(finding => finding.message.slice(0, finding.message.indexOf(', and'))), ['J1.CC1 has 2.55 kilohms to the ground through R1 and R4, outside the 4.08 kilohms to 6.12 kilohms of a sink\'s Rd']);
		// In series: 2.7 k and 2.4 k from CC1 by way of a net of their own are 5.1 k.
		const series = run(board(text => text.replace('"value": "5.1k"', '"value": "2.7k"')
			.replace('{ "name": "R3"', '{ "name": "R4", "footprint": "0603", "at": [-10, 12], "value": "2.4k", "model": "resistor" },\n{ "name": "R3"')
			.replace('"R1.2", "R2.2", "U2.GND"', '"R4.2", "R2.2", "U2.GND"').replace('{ "name": "CC1", "pins": ["J1.CC1", "R1.1"] },', '{ "name": "CC1", "pins": ["J1.CC1", "R1.1"] }, { "name": "MID", "pins": ["R1.2", "R4.1"] },')));
		assert.deepStrictEqual(kinds(series), []);
		// A sink that detects the current a charger offers holds its Rd to 4.59 to 5.61 kilohms: 4.7 k is within, 4.3 k only within 20%.
		const detecting = (ohms: number) => run(board(text => text.replace('"cc": ["CC1", "CC2"]', '"cc": ["CC1", "CC2"], "ccDetects": true')), new Map([['rd', ohms]]));
		assert.deepStrictEqual([kinds(detecting(4700)), kinds(run(board(), new Map([['rd', 4300]]))), detecting(4300).findings.map(finding => [finding.kind, finding.where, finding.message])], [[], [], [
			['no pull-down', 'J1.CC2', 'J1.CC2 has 4.3 kilohms to the ground through R2, outside the 4.59 kilohms to 5.61 kilohms of the Rd of a sink that detects the current a charger offers, and J1.CC1 has its resistor: a USB-C plug meets one CC pin, by the way round it is put in, so a charger gives VBUS one way round and not the other. A resistor of 5.1 kilohms from J1.CC2 to the ground lets it give either way round.']
		]]);
	});

	test('one lithium cell of 3.5 V, a regulator of 3.3 V, and 20 mA of load: in regulation, as the AP2112K is, and in dropout only once the cell is below 3.3 V and what it drops (D173)', () => {
		// The board's regulator is fed by a cell in place of the receptacle, and its output feeds the chip, the light, and a load of 270 ohms.
		const cell = (text: string) => text.replace('"parameters": { "rd": 5100 }', '"parameters": { "rd": 5100, "cell": 3.5 }').replace('"volts": { "VBUS": 5, "GND": 0 }, "cc": ["CC1", "CC2"]', '"volts": { "VBUS": "cell", "GND": 0 }, "capacity": 1000')
			.replace('{ "name": "R3"', '{ "name": "R5", "footprint": "0603", "at": [6, -8], "value": "270", "model": "resistor" },\n{ "name": "R3"').replace('"U2.VOUT", "U1.VCC"', '"U2.VOUT", "U1.VCC", "R5.1"').replace('"U1.GND", "D1.K"', '"U1.GND", "D1.K", "R5.2"');
		// It gives the chip's 3.432 mA at 8 MHz and 3.3 V, the load's 12.2222 mA, and from 0.25 s the light's 4.07338 mA: 19.7276 mA, at
		// which it drops 0.416667 * 0.0197276 = 8.22 mV, so 3.5 V holds its 3.3 V, where a fixed dropout of 0.25 V had it give 3.25 V.
		// It turns 0.2 V times that and 3.5 V times its own 0.055 mA into heat: 4.14 mW.
		const fresh = run(board(cell));
		assert.deepStrictEqual([fresh.ok, fresh.findings, fresh.currents?.parts?.U2, fresh.currents?.parts?.R5.amps, fresh.currents?.parts?.D1.amps], [true, [], { amps: 0.0197, watts: 0.00414, at: 0.25 }, 0.0122, 0.00407]);
		// At 3.3 V it is in dropout from the start: the chip and the load are 210.811 ohms, after its 0.416667: 3.3 / 211.228 = 15.6229 mA,
		// at which it drops 6.51 mV and gives 3.29349 V.
		const spent = run(board(cell), new Map([['cell', 3.3]]));
		assert.deepStrictEqual([spent.ok, spent.findings, spent.currents?.parts?.U2.note], [true, [], 'In dropout from 0 s: its input of 3.3 V is less than its 3.3 V and the 6.51 mV it drops at 15.6 mA (0.25 V at 600 mA), and it gives 3.29 V.']);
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
		// "ccDetects" is true or false, and goes with "cc" (D173).
		assert.deepStrictEqual(errors(board(text => text.replace('"cc": ["CC1", "CC2"]', '"cc": ["CC1", "CC2"], "ccDetects": "yes"'))), [['parts[0].model.ccDetects', '"ccDetects" is true for a sink that detects the current a USB-C source advertises on its CC pins, and false or left out for one that does not.']]);
		assert.deepStrictEqual(errors(board(text => text.replace('"cc": ["CC1", "CC2"]', '"ccDetects": true'))), [['parts[0].model.ccDetects', '"ccDetects" says how the sink holds its CC pins: give the pins with "cc" too, as "cc": ["CC1", "CC2"].']]);
		assert.deepStrictEqual(errors(board(text => text.replace('"cc": ["CC1", "CC2"]', '"cc": ["CC1", "CC2"], "ccDetects": false'))), undefined);
		// A name that is no parameter of the file is refused, with the parameters there are.
		assert.deepStrictEqual(errors(board(), new Map([['ldr', 5]])), [['set.ldr', 'The file has no parameter named "ldr"; it has "rd". "set" reaches a parameter of the file, or one it takes from a file it names in "shared".']]);
		assert.deepStrictEqual(readBaseHalfBoard(board(), testFootprints, undefined, new Map([['rd', 4700]])).board?.parameters, new Map([['rd', 4700]]));
	});
});
