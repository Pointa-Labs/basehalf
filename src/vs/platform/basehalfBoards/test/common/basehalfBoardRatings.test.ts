/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { baseHalfBoardCircuitOf } from '../../common/basehalfBoardCircuitOf.js';
import { BASEHALF_BOARD_CHIP_FIGURES, baseHalfBoardAtSupply, baseHalfBoardElectricalOf, baseHalfBoardLeastSupply, baseHalfBoardLightColour, baseHalfBoardLightCurve, baseHalfBoardLightLaw, baseHalfBoardLightVolts, baseHalfBoardMostClock, baseHalfBoardOhms, baseHalfBoardRegulatorPackage, baseHalfBoardResistorSize } from '../../common/basehalfBoardRatings.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';

/**
 * The figures of parts that the currents of a run take
 * (docs/specs/board-running.md, "What a part is in the solve"): the ohms of
 * a resistor and the colour of a light read from `value`, the sizes and
 * packages read from a footprint's name, the model's own fields, and the
 * errors of each.
 */
suite('BaseHalf boards: the figures of parts for the currents of a run (D168)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	test('a resistor\'s value is its ohms, with its letter after it or in place of its point, and anything else is none', () => {
		const read = (values: readonly string[]) => values.map(value => baseHalfBoardOhms(value));
		assert.deepStrictEqual(read(['330', '4k7', '4.7k', '10K', '1M', '330R', '0R', '2R2', 'R47', '1M5', '4.7 kΩ', '1 MΩ', '470 ohms', '100Ω', '5m']),
			[330, 4700, 4700, 10000, 1e6, 330, 0, 2.2, 0.47, 1.5e6, 4700, 1e6, 470, 100, 0.005]);
		assert.deepStrictEqual(read(['pull-up', '10k 1%', '1e3', '', 'k', '4k7k', '-10', '100nF', '0603']), [undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, 603]);
	});

	test('a light\'s colour is the first colour word of its value, and a value of none names no colour', () => {
		const read = (values: readonly (string | undefined)[]) => values.map(value => baseHalfBoardLightColour(value)?.colour);
		assert.deepStrictEqual(read(['red', 'Green LED', 'warm white 0603', 'IR 940nm', 'LED, UV', 'amber/red', 'blue']), ['red', 'green', 'white', 'ir', 'uv', 'amber', 'blue']);
		assert.deepStrictEqual(read(['RGB', 'LED', 'reddish', 'irregular', undefined]), [undefined, undefined, undefined, undefined, undefined]);
		assert.deepStrictEqual(['red', 'yellow', 'green', 'white', 'infrared', 'ultraviolet'].map(word => baseHalfBoardLightColour(word)?.volts), [2, 2.1, 2.2, 3.2, 1.2, 3.4]);
	});

	test('a footprint\'s name says the size of a resistor and the package of a regulator', () => {
		assert.deepStrictEqual(['0603', 'res0805', '1206_pw1mm', 'parts/R_0603_1608Metric.kicad_mod', 'parts/R_Axial_DIN0207_L6.3mm.kicad_mod', 'axial', 'soic8', '0504', undefined].map(name => baseHalfBoardResistorSize(name)),
			['0603', '0805', '1206', '0603', 'axial', 'axial', undefined, undefined, undefined]);
		assert.deepStrictEqual([['sot23', 3], ['sot23_5', 5], ['sot25', 5], ['sot223', 4], ['parts/SOT-223-3_TabPin2.kicad_mod', 4], ['to220', 3], ['TO-220-3_Vertical.kicad_mod', 3], ['to92s', 3], ['dpak3', 3], ['to263', 3], ['soic8', 8]]
			.map(([name, pads]) => baseHalfBoardRegulatorPackage(name as string, pads as number)), ['sot23', 'sot23_5', 'sot23_5', 'sot223', 'sot223', 'to220', 'to220', 'to92', 'dpak', 'd2pak', undefined]);
	});

	test('a figure at a supply voltage is in proportion between its figures at 3 V and 5 V, and the nearer beyond', () => {
		const ohms = BASEHALF_BOARD_CHIP_FIGURES.attiny85.outputOhms;
		assert.deepStrictEqual([1.8, 3, 3.3, 4, 5, 5.5].map(volts => baseHalfBoardAtSupply(ohms, volts)), [40, 40, 37.75, 32.5, 25, 25]);
		assert.deepStrictEqual(Number(baseHalfBoardAtSupply(BASEHALF_BOARD_CHIP_FIGURES.attiny85.pinAmpsRecommended, 3.3).toPrecision(6)), 0.00575);
		// The chip's own current: 5.2 mA at 8 MHz and 5 V, in proportion to both; the ATtiny85's 5 mA at 8 MHz and 5 V, 3 mA at 3 V.
		assert.deepStrictEqual(Number((BASEHALF_BOARD_CHIP_FIGURES.atmega328p.ampsPerHertzVolt * 16e6 * 5).toPrecision(6)), 0.0104);
		assert.deepStrictEqual([5, 3.3, 3].map(volts => Number((BASEHALF_BOARD_CHIP_FIGURES.attiny85.ampsPerHertzVolt * 8e6 * volts).toPrecision(6))), [0.005, 0.0033, 0.003]);
	});

	test('the least supply of each chip at its clocks and the fastest clock at a supply, by its speed grades (D170)', () => {
		const least = (chip: 'atmega328p' | 'attiny85', megahertz: number) => {
			const volts = baseHalfBoardLeastSupply(BASEHALF_BOARD_CHIP_FIGURES[chip], megahertz * 1e6);
			return volts === undefined ? undefined : Number(volts.toPrecision(6));
		};
		// The ATmega328P: 1.8 V up to 4 MHz, 2.7 V at 10, 4.5 V at 20, in proportion between; the ATtiny85 from 2.7 V up to 10 MHz.
		assert.deepStrictEqual([1, 4, 8, 10, 16, 20, 24].map(megahertz => least('atmega328p', megahertz)), [1.8, 1.8, 2.4, 2.7, 3.78, 4.5, undefined]);
		assert.deepStrictEqual([1, 8, 10, 16, 20, 21].map(megahertz => least('attiny85', megahertz)), [2.7, 2.7, 2.7, 3.78, 4.5, undefined]);
		const most = (chip: 'atmega328p' | 'attiny85', volts: number) => {
			const hertz = baseHalfBoardMostClock(BASEHALF_BOARD_CHIP_FIGURES[chip], volts);
			return hertz === undefined ? undefined : Number((hertz / 1e6).toPrecision(6));
		};
		assert.deepStrictEqual([1.7, 1.8, 2.4, 3.3, 4.5, 5].map(volts => most('atmega328p', volts)), [undefined, 4, 8, 13.3333, 20, 20]);
		assert.deepStrictEqual([2.4, 2.7, 3, 5].map(volts => most('attiny85', volts)), [undefined, 10, 11.6667, 20]);
	});

	test('a light\'s curve follows its family\'s law at its points: each colour\'s voltage at 1, 5, and 20 mA, as the skill\'s table has them (D170)', () => {
		const at = (volts: number, amps: number) => Number(baseHalfBoardLightVolts(baseHalfBoardLightCurve(volts), amps).toFixed(2));
		// v(i) = vF + s log10(i / 20 mA) + r (i - 20 mA): the phosphides 0.1 V and 7 ohms, the nitrides 0.2 V and 12 ohms, the arsenides
		// 0.1 V and 1.5 ohms. A red light at 1 mA: 2 - 0.130103 - 0.133 = 1.73690 V; at 5 mA: 2 - 0.060206 - 0.105 = 1.83479 V. A white one at
		// 1 mA: 3.2 - 0.260206 - 0.228 = 2.71179 V; at 5 mA: 3.2 - 0.120412 - 0.18 = 2.89959 V. An infrared one: 1.04140 V and 1.11729 V.
		assert.deepStrictEqual(['red', 'yellow', 'green', 'blue', 'white', 'ultraviolet', 'infrared'].map(word => {
			const volts = baseHalfBoardLightColour(word)!.volts;
			return [word, at(volts, 0.001), at(volts, 0.005), at(volts, 0.02)];
		}), [['red', 1.74, 1.83, 2], ['yellow', 1.84, 1.93, 2.1], ['green', 1.94, 2.03, 2.2], ['blue', 2.71, 2.9, 3.2], ['white', 2.71, 2.9, 3.2], ['ultraviolet', 2.91, 3.1, 3.4], ['infrared', 1.04, 1.12, 1.2]]);
		// Its points: the law's 43 from 1 uA to 1 A, and before them the one at no current on the line from 1 to 1.5 uA, where it begins
		// to conduct: at 1 uA the law is 3.2 + 0.2 log10(5e-5) - 12 * 0.019999 = 2.09981 V, at 1.5 uA 2.13503 V, and that line reaches no
		// current at 2.09981 - 2 * 0.0352243 = 2.02936 V. No piece is steeper than the one before it.
		const curve = baseHalfBoardLightCurve(3.2);
		const steepness = curve.slice(1).map(([volts, amps], index) => (volts - curve[index][0]) / (amps - curve[index][1]));
		assert.deepStrictEqual([curve.length, curve[0][1], curve[1][1], curve[43][1], Number(curve[0][0].toFixed(5)), Number(curve[1][0].toFixed(5)), steepness.every((ohms, index) => index === 0 || ohms <= steepness[index - 1] * (1 + 1e-12))],
			[44, 0, 0.000001, 1, 2.02936, 2.09981, true]);
		// A green of indium gallium nitride, given as "volts": 3.2, takes the nitride's curve; the family is the forward voltage's.
		assert.deepStrictEqual([baseHalfBoardLightLaw(1.59, 0.001) - 1.59, baseHalfBoardLightLaw(1.6, 0.001) - 1.6, baseHalfBoardLightLaw(2.6, 0.001) - 2.6].map(drop => Number(drop.toFixed(4))), [-0.1586, -0.2631, -0.4882]);
	});

	/** A board with a supply, a resistor of a value, a light, a regulator, and a button. */
	const board = (resistor = '"value": "330"', more = '') => `{
		"board": 1,
		"outline": { "rect": [40, 30] },
		"parts": [
			{ "name": "J1", "footprint": "0603", "at": [-15, 0], "pins": { "V": 1, "G": 2 }, "model": { "is": "supply", "volts": { "V": 5, "G": 0 }, "capacity": 220 } },
			{ "name": "U1", "footprint": "sot223", "at": [-8, 0], "pins": { "VIN": 3, "GND": 1, "VOUT": 2 }, "model": { "is": "regulator", "volts": 3.3 } },
			{ "name": "R1", "footprint": "0603", "at": [0, 0], ${resistor}, "model": "resistor" },
			{ "name": "D1", "footprint": "0603", "at": [5, 0], "value": "green", "pins": { "A": 1, "K": 2 }, "model": "led" }${more}
		],
		"nets": [
			{ "name": "5V", "pins": ["J1.V", "U1.VIN"] },
			{ "name": "3V3", "pins": ["U1.VOUT", "R1.1"] },
			{ "name": "A", "pins": ["R1.2", "D1.A"] },
			{ "name": "GND", "pins": ["J1.G", "U1.GND", "D1.K"] }
		]
	}`;
	const read = (text: string) => {
		const reading = readBaseHalfBoard(text, testFootprints);
		assert.deepStrictEqual(reading.errors, undefined);
		return reading.board!;
	};

	test('the figures of a board\'s parts: by their values, their footprints, and the figures their models give', () => {
		const { electrical } = baseHalfBoardElectricalOf(read(board()));
		assert.deepStrictEqual(electrical && Object.fromEntries(electrical.parts), {
			J1: { is: 'supply', ohms: 0, amps: undefined, capacity: 220 },
			U1: { is: 'regulator', dropout: 0.25, quiescent: 0.000055, amps: undefined, watts: 1, package: 'sot223' },
			R1: { is: 'resistor', ohms: 330, watts: 0.1, size: '0603' },
			D1: { is: 'led', volts: 2.2, amps: 0.02 }
		});
		// The circuit of the board carries them for a run.
		assert.deepStrictEqual(baseHalfBoardCircuitOf(read(board())).electrical?.parts.get('R1'), { is: 'resistor', ohms: 330, watts: 0.1, size: '0603' });
		// What the models give takes the place of what the values and the footprints say.
		const given = read(board().replace('"model": "resistor"', '"model": { "is": "resistor", "watts": 0.25 }').replace('"model": "led"', '"model": { "is": "led", "volts": 3.1, "amps": 0.03 }')
			.replace('"model": { "is": "regulator", "volts": 3.3 }', '"model": { "is": "regulator", "volts": 3.3, "amps": 0.6, "dropout": 1.1, "quiescent": 0.005, "watts": 1 }'));
		const figures = baseHalfBoardElectricalOf(given).electrical!.parts;
		assert.deepStrictEqual([figures.get('R1'), figures.get('D1'), figures.get('U1')], [
			{ is: 'resistor', ohms: 330, watts: 0.25, size: undefined },
			{ is: 'led', volts: 3.1, amps: 0.03 },
			{ is: 'regulator', dropout: 1.1, quiescent: 0.005, amps: 0.6, watts: 1, package: undefined }
		]);
	});

	test('what the report says beside a part whose figure is taken: a light of no colour, a resistor of no size, a regulator of no package', () => {
		const pads = (count: number) => `{ "pads": [${Array.from({ length: count }, (_, index) => `{ "pin": ${index + 1}, "at": [${index * 2}, 0], "size": [1, 1] }`).join(', ')}] }`;
		const text = board('"value": "1k"').replace('"value": "green", ', '').replace('"footprint": "sot223"', `"footprint": ${pads(3)}`)
			.replace('"name": "R1", "footprint": "0603"', `"name": "R1", "footprint": ${pads(2)}`);
		const figures = baseHalfBoardElectricalOf(read(text)).electrical!.parts;
		assert.deepStrictEqual([figures.get('D1'), figures.get('R1'), figures.get('U1')], [
			{ is: 'led', volts: 2, amps: 0.02, note: 'Its colour is not named in its "value", so it is taken as red, at 2 V at 20 mA: name its colour, as "value": "green", or give its "volts".' },
			{ is: 'resistor', ohms: 1000, watts: undefined, size: undefined, note: 'Its footprint names no size of resistor, so its heat is held to no rating: give its "watts" in its model, as { "is": "resistor", "watts": 0.25 }.' },
			{ is: 'regulator', dropout: 0.25, quiescent: 0.000055, amps: undefined, watts: undefined, package: undefined, note: 'Its footprint is no package of the table, so its heat is held to no rating: give its "watts" in its model, the heat its package takes on this board.' }
		]);
	});

	test('a value that is no number of ohms is an error of the file at the value in a run, a resistor without a value leaves its ohms not known, and a board without a supply needs neither', () => {
		const pullUp = read(board('"value": "pull-up"'));
		assert.deepStrictEqual(baseHalfBoardElectricalOf(pullUp), {
			electrical: undefined, errors: [{ path: 'parts[2].value', line: 7, message: 'The "value" of a resistor is its ohms in a run of a board with a supply: a number with R, k, or M after it or in place of its point, as "330", "4k7", "4.7k", "10K", "1M", "330R", or "0R"; "pull-up" is none of these. A resistor whose value is a name, as a sensor\'s, gives its ohms in its model: { "is": "resistor", "ohms": 5000 }.' }]
		});
		// Its circuit has no figures, and a run of it is refused by the one who runs it.
		assert.deepStrictEqual(baseHalfBoardCircuitOf(pullUp).electrical, undefined);
		assert.deepStrictEqual(baseHalfBoardElectricalOf(read(board('"part": "RC0603"'))).electrical?.unknown, ['R1']);
		// A board without a supply: its currents are not worked out, and nothing of a value is asked.
		const unsupplied = read(board('"value": "pull-up"').replace('"model": { "is": "supply", "volts": { "V": 5, "G": 0 }, "capacity": 220 }', '"value": "header"'));
		assert.deepStrictEqual([baseHalfBoardElectricalOf(unsupplied), baseHalfBoardCircuitOf(unsupplied).electrical], [{ electrical: undefined }, undefined]);
		// A resistor of 0 ohms joins its nets as a thousandth of an ohm.
		assert.deepStrictEqual(baseHalfBoardElectricalOf(read(board('"value": "0R"'))).electrical?.parts.get('R1'), { is: 'resistor', ohms: 0.001, watts: 0.1, size: '0603' });
	});

	test('the figures of a model are numbers larger than 0, or not less than 0 where they may be nothing, and other fields are not its', () => {
		/** The errors of one more part with a model, and the names of its pins. */
		const errors = (model: string, pins = '{}') => readBaseHalfBoard(board('"value": "330"', `,\n{ "name": "X1", "footprint": "0603", "at": [10, 5], "pins": ${pins}, "model": ${model} }`), testFootprints).errors?.map(error => [error.path, error.message]);
		const light = '{ "A": 1, "K": 2 }', supply = '{ "V": 1, "G": 2 }';
		assert.deepStrictEqual(errors('{ "is": "resistor", "watts": 0 }'), [['parts[4].model.watts', '"watts" is larger than 0; it is 0.']]);
		assert.deepStrictEqual(errors('{ "is": "led", "volts": -2 }', light), [['parts[4].model.volts', '"volts" is larger than 0; it is -2.']]);
		assert.deepStrictEqual(errors('{ "is": "led", "colour": "red" }', light), [['parts[4].model.colour', '"colour" is not a field here. The fields are "is", "volts", "amps".']]);
		assert.deepStrictEqual(errors('{ "is": "supply", "volts": { "V": 5, "G": 0 }, "ohms": -1 }', supply), [['parts[4].model.ohms', '"ohms" is not less than 0; it is -1.']]);
		assert.deepStrictEqual(errors('{ "is": "supply", "volts": { "V": 5, "G": 0 }, "ohms": 0, "capacity": "1000 * 2" }', supply), undefined);
		assert.deepStrictEqual(errors('{ "is": "supply", "volts": { "V": 5, "G": 0 }, "watts": 1 }', supply), [['parts[4].model.watts', '"watts" is not a field here. The fields are "is", "volts", "ohms", "amps", "capacity", "cc".']]);
		assert.deepStrictEqual(errors('{ "is": "regulator", "volts": 3.3, "dropout": 0, "quiescent": 0, "amps": 0 }', '{ "VIN": 1, "VOUT": 2, "GND": 1 }'), [['parts[4].model.amps', '"amps" is larger than 0; it is 0.']]);
	});
});
