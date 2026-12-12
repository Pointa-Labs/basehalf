/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { baseHalfBoardCircuitOf } from '../../common/basehalfBoardCircuitOf.js';
import { BASEHALF_BOARD_CHIP_FIGURES, BASEHALF_BOARD_PACKAGE_NETWORKS, baseHalfBoardAtSupply, baseHalfBoardElectricalOf, baseHalfBoardInputLevels, baseHalfBoardLeastSupply, baseHalfBoardLightColour, baseHalfBoardLightCurve, baseHalfBoardLightLaw, baseHalfBoardLightVolts, baseHalfBoardMostClock, baseHalfBoardOhms, baseHalfBoardOwnAmps, baseHalfBoardRegulatorPackage, baseHalfBoardRegulatorWatts, baseHalfBoardResistorSize, baseHalfBoardUsbSinkRange } from '../../common/basehalfBoardRatings.js';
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
		assert.deepStrictEqual(['red', 'yellow', 'green', 'blue', 'white', 'infrared', 'ultraviolet'].map(word => baseHalfBoardLightColour(word)?.volts), [2, 2.1, 2.2, 3.3, 3.3, 1.2, 3.4]);
	});

	test('a footprint\'s name says the size of a resistor and the package of a regulator', () => {
		assert.deepStrictEqual(['0603', 'res0805', '1206_pw1mm', 'parts/R_0603_1608Metric.kicad_mod', 'parts/R_Axial_DIN0207_L6.3mm.kicad_mod', 'axial', 'soic8', '0504', undefined].map(name => baseHalfBoardResistorSize(name)),
			['0603', '0805', '1206', '0603', 'axial', 'axial', undefined, undefined, undefined]);
		assert.deepStrictEqual([['sot23', 3], ['sot23_5', 5], ['sot25', 5], ['sot223', 4], ['parts/SOT-223-3_TabPin2.kicad_mod', 4], ['to220', 3], ['TO-220-3_Vertical.kicad_mod', 3], ['to92s', 3], ['dpak3', 3], ['to263', 3], ['soic8', 8]]
			.map(([name, pads]) => baseHalfBoardRegulatorPackage(name as string, pads as number)), ['sot23', 'sot23_5', 'sot23_5', 'sot223', 'sot223', 'to220', 'to220', 'to92', 'dpak', 'd2pak', undefined]);
	});

	test('a figure at a supply voltage is in proportion between its figures at 3 V and 5 V, and the nearer beyond', () => {
		// A pin drives through 35 ohms at 3 V and 25 ohms at 5 V, the typical of both chips at 25 degrees (D173).
		for (const chip of ['atmega328p', 'attiny85'] as const) {
			assert.deepStrictEqual([1.8, 3, 3.3, 4, 5, 5.5].map(volts => Number(baseHalfBoardAtSupply(BASEHALF_BOARD_CHIP_FIGURES[chip].outputOhms, volts).toPrecision(6))), [35, 35, 33.5, 30, 25, 25]);
		}
		assert.deepStrictEqual(Number(baseHalfBoardAtSupply(BASEHALF_BOARD_CHIP_FIGURES.attiny85.pinAmpsRecommended, 3.3).toPrecision(6)), 0.00575);
	});

	test('a chip\'s own current: in proportion to its clock up to its first point, along its points beyond, and in proportion to its supply (D173)', () => {
		const own = (chip: 'atmega328p' | 'attiny85', megahertz: number, volts = 5) => Number((baseHalfBoardOwnAmps(BASEHALF_BOARD_CHIP_FIGURES[chip], megahertz * 1e6) * volts / 5).toPrecision(6));
		// The ATmega328P: 5.2 mA at 8 MHz and 5 V by its table, 9.6 mA at 16 MHz by its curve, so 0.55 mA a megahertz between them and beyond.
		assert.deepStrictEqual([1, 4, 8, 12, 16, 20].map(megahertz => own('atmega328p', megahertz)), [0.00065, 0.0026, 0.0052, 0.0074, 0.0096, 0.0118]);
		// At 8 MHz and 3 V, 5.2 * 3 / 5 = 3.12 mA. The ATtiny85: 5 mA at 8 MHz and 5 V, 3.3 mA at 3.3 V, 3 mA at 3 V, and 10 mA at 16 MHz.
		assert.deepStrictEqual([own('atmega328p', 8, 3), own('attiny85', 8), own('attiny85', 8, 3.3), own('attiny85', 8, 3), own('attiny85', 16)], [0.00312, 0.005, 0.0033, 0.003, 0.01]);
	});

	test('an input reads low up to 0.3 and high from 0.6 of a supply from 2.4 V, and 0.2 and 0.7 below it (D173)', () => {
		assert.deepStrictEqual([1.8, 2.39, 2.4, 3.3, 5].map(volts => baseHalfBoardInputLevels(BASEHALF_BOARD_CHIP_FIGURES.atmega328p, volts)), [
			{ below: 2.4, low: 0.2, high: 0.7 }, { below: 2.4, low: 0.2, high: 0.7 }, { below: Infinity, low: 0.3, high: 0.6 }, { below: Infinity, low: 0.3, high: 0.6 }, { below: Infinity, low: 0.3, high: 0.6 }
		]);
	});

	test('the heat a regulator\'s package takes: the degrees its inside may rise above the air over its resistance to it, and the range of a USB-C sink\'s Rd (D173)', () => {
		const regulator = (thermal: number | undefined, junction = 125) => ({ is: 'regulator' as const, dropout: 0.25, dropoutLeast: 0, amps: 0.6, rated: 0.6, quiescent: 0.000055, thermal, junction, package: 'sot23_5' });
		const watts = (value: number | undefined) => value === undefined ? undefined : Number(value.toPrecision(3));
		// A SOT25 of 184 degrees a watt: (125 - 25) / 184 = 0.543 W; at 60 degrees 65 / 184 = 0.353 W; to 150 inside 125 / 184 = 0.679 W; none in air as warm as its inside may be.
		assert.deepStrictEqual([watts(baseHalfBoardRegulatorWatts(regulator(184), 25)), watts(baseHalfBoardRegulatorWatts(regulator(184), 60)), watts(baseHalfBoardRegulatorWatts(regulator(184, 150), 25)), baseHalfBoardRegulatorWatts(regulator(184), 125), baseHalfBoardRegulatorWatts(regulator(undefined), 25)],
			[0.543, 0.353, 0.679, 0, undefined]);
		// 5.1 kilohms within 20%, and within 10% for a sink that detects the current a source advertises.
		assert.deepStrictEqual([baseHalfBoardUsbSinkRange(false), baseHalfBoardUsbSinkRange(true)], [[4080, 6120], [4590, 5610]]);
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

	test('a light\'s curve follows its family\'s law at its points: each colour\'s voltage at 1, 5, and 20 mA, as the skill\'s table has them (D170, D173)', () => {
		const at = (volts: number, amps: number) => Number(baseHalfBoardLightVolts(baseHalfBoardLightCurve(volts), amps).toFixed(2));
		// v(i) = vF + s log10(i / 20 mA) + r (i - 20 mA): the phosphides 0.1 V and 7 ohms, the nitrides 0.18 V and 26 ohms, the arsenides
		// 0.1 V and 1.5 ohms. A red light at 1 mA: 2 - 0.130103 - 0.133 = 1.73690 V; at 5 mA: 2 - 0.060206 - 0.105 = 1.83479 V, against the
		// 1.71 and 1.82 V of the APT1608SURCK. A white one at 1 mA: 3.3 - 0.234185 - 0.494 = 2.57181 V; at 5 mA: 3.3 - 0.108371 - 0.39 =
		// 2.80163 V, the 2.57 and 2.80 V of the APT1608QBC/D at 3.30 V. An infrared one: 1.04140 V and 1.11729 V.
		assert.deepStrictEqual(['red', 'yellow', 'green', 'blue', 'white', 'ultraviolet', 'infrared'].map(word => {
			const volts = baseHalfBoardLightColour(word)!.volts;
			return [word, at(volts, 0.001), at(volts, 0.005), at(volts, 0.02)];
		}), [['red', 1.74, 1.83, 2], ['yellow', 1.84, 1.93, 2.1], ['green', 1.94, 2.03, 2.2], ['blue', 2.57, 2.8, 3.3], ['white', 2.57, 2.8, 3.3], ['ultraviolet', 2.67, 2.9, 3.4], ['infrared', 1.04, 1.12, 1.2]]);
		// Its points: the law's 43 from 1 uA to 1 A, and before them the one at no current on the line from 1 to 1.5 uA, where it begins
		// to conduct: at 1 uA the law is 3.3 + 0.18 log10(5e-5) - 26 * 0.019999 = 2.00584 V, at 1.5 uA 2.03755 V, and that line reaches no
		// current at 2.00584 - 2 * 0.0317094 = 1.94242 V. No piece is steeper than the one before it.
		const curve = baseHalfBoardLightCurve(3.3);
		const steepness = curve.slice(1).map(([volts, amps], index) => (volts - curve[index][0]) / (amps - curve[index][1]));
		assert.deepStrictEqual([curve.length, curve[0][1], curve[1][1], curve[43][1], Number(curve[0][0].toFixed(5)), Number(curve[1][0].toFixed(5)), steepness.every((ohms, index) => index === 0 || ohms <= steepness[index - 1] * (1 + 1e-12))],
			[44, 0, 0.000001, 1, 1.94242, 2.00584, true]);
		// A green of indium gallium nitride, given as "volts": 3.2, takes the nitride's curve; the family is the forward voltage's.
		assert.deepStrictEqual([baseHalfBoardLightLaw(1.59, 0.001) - 1.59, baseHalfBoardLightLaw(1.6, 0.001) - 1.6, baseHalfBoardLightLaw(2.6, 0.001) - 2.6].map(drop => Number(drop.toFixed(4))), [-0.1586, -0.2631, -0.7282]);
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
			// Its lead's inductance: none, as it gives no resistance to damp a typical lead (D211).
			J1: { is: 'supply', ohms: 0, amps: undefined, capacity: 220, henries: 0 },
			// A typical LDO's figures, its part giving none: 0.25 V of dropout at 600 mA and its own 55 uA, each said as assumed; no
			// rating of its own, so no current and no heat it is held to (D196).
			U1: { is: 'regulator', dropout: 0.25, dropoutLeast: 0, amps: 0.6, rated: undefined, quiescent: 0.000055, thermal: undefined, junction: 125, package: undefined },
			R1: { is: 'resistor', ohms: 330, watts: 0.1, size: '0603' },
			// A green light's forward voltage, typical of its colour; no most current of its own.
			D1: { is: 'led', volts: 2.2, amps: undefined }
		});
		// The circuit of the board carries them for a run.
		assert.deepStrictEqual(baseHalfBoardCircuitOf(read(board())).electrical?.parts.get('R1'), { is: 'resistor', ohms: 330, watts: 0.1, size: '0603' });
		// What the models give takes the place of what the values and the footprints say.
		const given = read(board().replace('"model": "resistor"', '"model": { "is": "resistor", "watts": 0.25 }').replace('"model": "led"', '"model": { "is": "led", "volts": 3.1, "amps": 0.03 }')
			.replace('"model": { "is": "regulator", "volts": 3.3 }', '"model": { "is": "regulator", "volts": 3.3, "amps": 0.8, "dropout": 1.1, "quiescent": 0.005, "watts": 1 }'));
		const figures = baseHalfBoardElectricalOf(given).electrical!.parts;
		const sot223 = BASEHALF_BOARD_PACKAGE_NETWORKS.find(([name]) => name === 'sot223')![1];
		// Its "watts" are the heat it takes with 25 degrees around it: (125 - 25) / 1 = 100 degrees a watt.
		assert.deepStrictEqual([figures.get('R1'), figures.get('D1'), figures.get('U1')], [
			{ is: 'resistor', ohms: 330, watts: 0.25, size: undefined },
			{ is: 'led', volts: 3.1, amps: 0.03 },
			{ is: 'regulator', dropout: 1.1, dropoutLeast: 0, amps: 0.8, rated: 0.8, quiescent: 0.005, thermal: 100, junction: 125, package: undefined, network: sot223, networkOf: 'sot223' }
		]);
		// A part's own most temperature inside: to 150 degrees a sot223 takes 125 / 100 = 1.25 W, and "watts" of 1 W are 125 / 1 = 125 degrees a watt.
		// Either way its junction follows its heat over time by the network of its footprint's package (D241).
		const hot = (more: string) => baseHalfBoardElectricalOf(read(board().replace('"model": { "is": "regulator", "volts": 3.3 }', `"model": { "is": "regulator", "volts": 3.3, "junction": 150${more} }`))).electrical!.parts.get('U1');
		assert.deepStrictEqual([hot(''), hot(', "watts": 1')], [
			{ is: 'regulator', dropout: 0.25, dropoutLeast: 0, amps: 0.6, rated: undefined, quiescent: 0.000055, thermal: 100, junction: 150, package: 'sot223', network: sot223, networkOf: 'sot223' },
			{ is: 'regulator', dropout: 0.25, dropoutLeast: 0, amps: 0.6, rated: undefined, quiescent: 0.000055, thermal: 125, junction: 150, package: undefined, network: sot223, networkOf: 'sot223' }
		]);
	});

	test('what the report says beside a part whose figure is taken: a light of no colour, a resistor of no size, a regulator of no package', () => {
		const pads = (count: number) => `{ "pads": [${Array.from({ length: count }, (_, index) => `{ "pin": ${index + 1}, "at": [${index * 2}, 0], "size": [1, 1] }`).join(', ')}] }`;
		const text = board('"value": "1k"').replace('"value": "green", ', '').replace('"footprint": "sot223"', `"footprint": ${pads(3)}`)
			.replace('"name": "R1", "footprint": "0603"', `"name": "R1", "footprint": ${pads(2)}`);
		const figures = baseHalfBoardElectricalOf(read(text)).electrical!.parts;
		assert.deepStrictEqual([figures.get('D1'), figures.get('R1'), figures.get('U1')], [
			{ is: 'led', volts: 2, amps: undefined, note: 'Its colour is not named in its "value", so it is taken as red, at 2 V at 20 mA: name its colour, as "value": "green", or give its "volts".' },
			{ is: 'resistor', ohms: 1000, watts: undefined, size: undefined, note: 'Its footprint names no size of resistor, so its heat is held to no rating: give its "watts" in its model, as { "is": "resistor", "watts": 0.25 }.' },
			// A regulator of no package of the table that gives no rating of its own is held to no heat, and needs no note of its package.
			{ is: 'regulator', dropout: 0.25, dropoutLeast: 0, amps: 0.6, rated: undefined, quiescent: 0.000055, thermal: undefined, junction: 125, package: undefined }
		]);
		// One that gives its own most temperature inside is held to its heat, which a package of no table leaves to its "watts".
		const own = baseHalfBoardElectricalOf(read(text.replace('"model": { "is": "regulator", "volts": 3.3 }', '"model": { "is": "regulator", "volts": 3.3, "junction": 125 }'))).electrical!.parts.get('U1');
		assert.deepStrictEqual(own, { is: 'regulator', dropout: 0.25, dropoutLeast: 0, amps: 0.6, rated: undefined, quiescent: 0.000055, thermal: undefined, junction: 125, package: undefined, note: 'Its footprint is no package of the table, so its heat is held to no rating: give its "watts" in its model, the heat its package takes on this board with 25 \u00b0C around it.' });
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
		assert.deepStrictEqual(errors('{ "is": "supply", "volts": { "V": 5, "G": 0 }, "watts": 1 }', supply), [['parts[4].model.watts', '"watts" is not a field here. The fields are "is", "volts", "ohms", "amps", "capacity", "cc", "ccDetects", "henries", "pulse", "pulseSeconds", "curve", "charge", "limitAmps".']]);
		assert.deepStrictEqual(errors('{ "is": "regulator", "volts": 3.3, "dropout": 0, "quiescent": 0, "amps": 0 }', '{ "VIN": 1, "VOUT": 2, "GND": 1 }'), [['parts[4].model.amps', '"amps" is larger than 0; it is 0.']]);
		// The most temperature of a regulator's inside is above the 25 degrees its "watts" are given at.
		assert.deepStrictEqual(errors('{ "is": "regulator", "volts": 3.3, "junction": 25 }', '{ "VIN": 1, "VOUT": 2, "GND": 1 }'), [['parts[4].model.junction', '"junction" is the most temperature of the regulator\'s inside, in degrees Celsius, above 25: 150 for a part whose data sheet gives that; it is 25.']]);
		assert.deepStrictEqual(errors('{ "is": "regulator", "volts": 3.3, "junction": 150, "dropout": 0.4 }', '{ "VIN": 1, "VOUT": 2, "GND": 1 }'), undefined);
	});
});
