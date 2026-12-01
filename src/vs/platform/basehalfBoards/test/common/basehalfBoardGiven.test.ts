/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfBoardCircuit } from '../../common/basehalfBoardCircuit.js';
import { baseHalfBoardCircuitOf } from '../../common/basehalfBoardCircuitOf.js';
import { IBaseHalfBoard, IBaseHalfBoardFootprint } from '../../common/basehalfBoardFormat.js';
import { BaseHalfBoardGivenDriver, IBaseHalfBoardGiven, baseHalfBoardEncoderCrossings, readBaseHalfBoardAmbient } from '../../common/basehalfBoardGiven.js';
import { BaseHalfBoardHeat } from '../../common/basehalfBoardHeat.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { readBaseHalfBoardRunSense } from '../../common/basehalfBoardRunSense.js';
import { layOutBaseHalfBoardSchematic } from '../../common/basehalfBoardSchematicLayout.js';

/**
 * What a run is given that it does not work out (docs/specs/board-running.md,
 * "The command for agents", "The laws it keeps", criteria 133 to 136, D210):
 * a sensor of a quantity the run does not model, with its unit; the
 * request's `sense` of every kind of part; an encoder's edges each at its own
 * time; the air of a run as an expression of the time, and a body that
 * follows it by its time constant against the closed form; and the
 * schematic's mark of a quantity that is given.
 */
suite('BaseHalf boards: what a run is given, and said to be given (D210)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	/** A library of footprints: a name of a family of pins (`pinrow3`) is so many pads in a row, any other name two. */
	const footprints = (name: string): IBaseHalfBoardFootprint => {
		const counted = /^(?:pinrow)(\d+)$/.exec(name);
		const count = counted ? Number(counted[1]) : 2;
		return { pads: Array.from({ length: count }, (_, index) => ({ pin: String(index + 1), at: [index * 2, 0] as const, size: [1, 1] as const, round: 0, rotate: 0, drill: undefined, corners: undefined })), holes: [], lines: [], body: undefined, overEdge: false };
	};
	/** A board of 5 V with a soil probe, a sensor of three outputs, a potentiometer, an encoder, and a button; `probe` is the probe's model. */
	const boardText = (probe: object = { is: 'sensor', senses: 'moisture', unit: '%', curve: [[0, 2.95], [100, 1.4]] }) => JSON.stringify({
		board: 1,
		outline: { rect: [60, 40] },
		parts: [
			{ name: 'J1', footprint: 'pinrow2', at: [-25, 0], pins: { VCC: 1, GND: 2 }, model: { is: 'supply', volts: { VCC: 5, GND: 0 } } },
			{ name: 'U5', footprint: 'pinrow3', at: [0, 10], value: 'soil probe', pins: { VCC: 1, GND: 2, OUT: 3 }, model: probe },
			{ name: 'U4', footprint: 'pinrow5', at: [0, -10], value: 'three axes', pins: { VCC: 1, GND: 2, XOUT: 3, YOUT: 4, ZOUT: 5 }, model: { is: 'sensor', senses: 'acceleration', curve: [[-3, 0], [3, 3]], outputs: ['XOUT', 'YOUT', 'ZOUT'] } },
			{ name: 'RV1', footprint: 'pinrow3', at: [15, 0], value: '10k', model: 'potentiometer' },
			{ name: 'ENC1', footprint: 'pinrow3', at: [15, 10], pins: { A: 1, C: 2, B: 3 }, model: 'encoder' },
			{ name: 'SW1', footprint: 'pinrow2', at: [15, -10], model: 'button' }
		],
		nets: [
			{ name: '5V', pins: ['J1.VCC', 'U5.VCC', 'U4.VCC', 'RV1.3'] },
			{ name: 'GND', pins: ['J1.GND', 'U5.GND', 'U4.GND', 'RV1.1', 'ENC1.C', 'SW1.2'] }
		]
	});
	const read = (text: string) => readBaseHalfBoard(text, footprints);
	const board = (text = boardText()): IBaseHalfBoard => {
		const reading = read(text);
		assert.deepStrictEqual(reading.errors, undefined);
		return reading.board!;
	};
	const errorsOf = (probe: object) => read(boardText(probe)).errors?.map(error => `${error.path}: ${error.message}`);

	test('a sensor of a quantity the run does not work out reads with its unit, and what is wrong of it is said at the model (criterion 133)', () => {
		const probe = board().parts.find(part => part.name === 'U5')!.model;
		assert.deepStrictEqual(probe, { is: 'sensor', senses: 'moisture', unit: '%', curve: [[0, 2.95], [100, 1.4]], outputs: ['OUT'], amps: 0.001, ohms: 25, reads: 0, typical: ['amps', 'ohms'] });
		assert.deepStrictEqual(errorsOf({ is: 'sensor', senses: 'moisture', curve: [[0, 2.95], [100, 1.4]] }), ['parts[1].model.senses: "moisture" is a quantity the run does not work out, which a run is given: give the unit its curve is in, "unit", as its data sheet writes it, as "%".']);
		assert.deepStrictEqual(errorsOf({ is: 'sensor', senses: 'distance', unit: 'mm', curve: [[40, 2.72], [300, 0.43]] }), ['parts[1].model.unit: "distance" is a quantity the run works out, in millimetres: "unit" goes with a quantity the run does not work out, which a run is given.']);
		// A sensor of temperature reads the air or its body, which the run works out: no unit of its own, and a body of the board's (D210).
		assert.deepStrictEqual(board(boardText({ is: 'sensor', senses: 'temperature', curve: [[-40, 0.1], [125, 1.75]], amps: 0.00005 })).parts.find(part => part.name === 'U5')!.model,
			{ is: 'sensor', senses: 'temperature', curve: [[-40, 0.1], [125, 1.75]], outputs: ['OUT'], amps: 0.00005, ohms: 25, reads: 0, typical: ['ohms'] });
		assert.deepStrictEqual(errorsOf({ is: 'sensor', senses: 'temperature', unit: 'C', curve: [[0, 0.5], [100, 1.5]] }), ['parts[1].model.unit: "temperature" is a quantity the run works out, in \u00b0C: "unit" goes with a quantity the run does not work out, which a run is given.']);
		assert.deepStrictEqual(errorsOf({ is: 'sensor', senses: 'temperature', body: 'room', curve: [[0, 0.5], [100, 1.5]] }), ['parts[1].model.body: "body" names a body of the board\'s "bodies", in quotes, and the board has none: give it "bodies", as "bodies": { "hotend": { "capacity": 13, "loss": 0.065 } }.']);
		assert.deepStrictEqual(errorsOf({ is: 'sensor', senses: 'moisture', unit: '%', body: 'room', curve: [[0, 2.95], [100, 1.4]] }), ['parts[1].model.body: "body" is the body of heat a sensor of "temperature" is on, which it reads as a thermistor reads its body: a sensor of "moisture" reads none.']);
		assert.match(errorsOf({ is: 'sensor', senses: 'moisture', unit: '', curve: [[0, 2.95], [100, 1.4]] })![0], /"unit" is the unit a quantity the run does not work out is in/);
		assert.match(errorsOf({ is: 'sensor', senses: 'Moisture', unit: '%', curve: [[0, 2.95], [100, 1.4]] })![0], /or the name of a quantity the run does not work out, a word in lower case/);
	});

	test('the request\'s `sense` gives every kind of part what it reads, and refuses what a part cannot take in words that say what it reads (criteria 133, 135)', () => {
		const parts = board().parts;
		const read = (sense: unknown) => readBaseHalfBoardRunSense(sense, parts);
		const given = read({ U5: { moisture: '60 - 20 * t' }, U4: { acceleration: [0, 0, 1] }, RV1: { wiper: 0.25 }, ENC1: { cycles: '20 * t' } });
		assert.deepStrictEqual(given.given, [
			{ part: 'U5', kind: 'sensor', thing: 'moisture', unit: '%', outputs: ['OUT'], values: ['60 - 20 * t'] },
			{ part: 'U4', kind: 'sensor', thing: 'acceleration', unit: 'g', outputs: ['XOUT', 'YOUT', 'ZOUT'], values: [0, 0, 1] },
			{ part: 'RV1', kind: 'wiper', thing: 'wiper', values: [0.25] },
			{ part: 'ENC1', kind: 'cycles', thing: 'cycles', values: ['20 * t'] }
		]);
		assert.strictEqual(given.sense!.size, 0);
		assert.match(read({ U4: { acceleration: 1 } }).problem!, /"U4" its "acceleration" as a list of 3, one for each of its outputs, "XOUT", "YOUT", "ZOUT"/);
		assert.match(read({ U4: { acceleration: [0, 'x', 1] } }).problem!, /"U4" its "acceleration", at YOUT, as "x", which names "x"/);
		assert.match(read({ SW1: { closed: 1 } }).problem!, /a part that reads nothing a run is given: the parts that read what is given are "U5", "U4", "RV1", "ENC1"/);
		assert.match(read({ RV1: { cycles: 1 } }).problem!, /"RV1" "cycles", which it does not read: it reads "wiper"/);
		assert.match(read({ ENC1: { cycles: [1] } }).problem!, /"ENC1" its "cycles" as one number, or an expression in quotes/);
		assert.match(read({ RV1: { wiper: true } }).problem!, /"RV1" its "wiper" as true, and it is a number, or an expression in quotes/);
		// A value with none at the start alone, as 1 / t, is taken; one with none anywhere is refused.
		assert.strictEqual(read({ RV1: { wiper: '1 / (t + 2)' } }).problem, undefined);
		assert.strictEqual(read({ RV1: { wiper: '0.1 / t' } }).problem, undefined);
		assert.match(read([1]).problem!, /"sense" gives each part of the board that reads something what it reads over the run/);
		// A sensor of temperature reads what the run works out (D210): the request gives its air, and never its reading.
		const thermometer = board(boardText({ is: 'sensor', senses: 'temperature', curve: [[-40, 0.1], [125, 1.75]] })).parts;
		assert.strictEqual(readBaseHalfBoardRunSense({ U5: { temperature: 30 } }, thermometer).problem, '"sense" gives "U5" what it reads, and it reads the temperature of the air around its board, which the run works out: the air over the run is "ambient", as "ambient": "20 + 0.01 * t".');
	});

	test('an encoder\'s edges each at its own time, as its cycles go in a straight line through a span, forward and back', () => {
		assert.deepStrictEqual(baseHalfBoardEncoderCrossings(0, 1, 0, 1), [{ at: 0.25, cycles: 0.375 }, { at: 0.5, cycles: 0.625 }, { at: 0.75, cycles: 0.875 }, { at: 1, cycles: 1.125 }]);
		assert.deepStrictEqual(baseHalfBoardEncoderCrossings(0.6, 0.1, 2, 3), [{ at: 2.2, cycles: 0.375 }, { at: 2.7, cycles: 0.125 }]);
		assert.deepStrictEqual(baseHalfBoardEncoderCrossings(0.3, 0.45, 0, 1), []);
		assert.deepStrictEqual(baseHalfBoardEncoderCrossings(-0.1, 0.1, 0, 0.002), [{ at: 0.001, cycles: 0.125 }]);
	});

	test('a board alone\'s driver sets each part at its own times: a sensor at its `every`, its reading out after its `delay` with its noise, the same each time; an encoder at each edge (criteria 132, 133)', () => {
		const set: [string, string, number, number][] = [];
		const given: IBaseHalfBoardGiven[] = [
			{ part: 'U5', kind: 'sensor', thing: 'moisture', unit: '%', outputs: ['OUT'], values: ['10 + 1000 * t'], every: 0.005, delay: 0.002, noise: 0.5 },
			{ part: 'ENC1', kind: 'cycles', thing: 'cycles', values: ['400 * t'] }
		];
		const driver = new BaseHalfBoardGivenDriver(given, (part, value, at) => set.push([part, value.is, value.is === 'reads' ? value.reads : value.is === 'cycles' ? value.cycles : 0, at]));
		driver.until(0.01);
		const probe = set.filter(([part]) => part === 'U5');
		// What it reads at the start comes out at once; then a reading at 0, 5 and 10 ms, each out 2 ms later, each with a noise.
		assert.deepStrictEqual(probe.map(([, , , at]) => at), [0, 0.002, 0.007, 0.012]);
		assert.ok(probe.every(([, , reads], index) => Math.abs(reads - (10 + 1000 * [0, 0, 0.005, 0.01][index])) < 3 && reads !== 10 + 1000 * [0, 0, 0.005, 0.01][index]), JSON.stringify(probe));
		// 400 cycles a second: an edge each 0.625 ms, 16 in 10 ms, each at its own time.
		const edges = set.filter(([part]) => part === 'ENC1').slice(1);
		assert.deepStrictEqual(edges.map(([, , , at]) => Math.round(at * 1e7) / 1e7), Array.from({ length: 16 }, (_, index) => Math.round((index + 1) * 0.000625 * 1e7) / 1e7));
		assert.deepStrictEqual(driver.report.report(), {
			U5: { moisture: { unit: '%', start: 10, end: 20, least: 10, most: 20 } },
			ENC1: { cycles: { end: 4, edges: 16 } }
		});
		// The same request reads the same noise.
		const again: number[] = [];
		new BaseHalfBoardGivenDriver(given, (part, value) => part === 'U5' && value.is === 'reads' && again.push(value.reads)).until(0.01);
		assert.deepStrictEqual(again, probe.map(([, , reads]) => reads));
	});

	test('the air of a run is a number or an expression of the time that stays within -40 and 125, refused in words otherwise (criterion 134)', () => {
		assert.deepStrictEqual(readBaseHalfBoardAmbient(undefined, 10), { ambient: undefined });
		assert.deepStrictEqual(readBaseHalfBoardAmbient(40, 10), { ambient: 40 });
		const air = readBaseHalfBoardAmbient('20 + 0.01 * t', 600).ambient as (at: number) => number;
		assert.deepStrictEqual([air(0), air(100), air(600)], [20, 21, 26]);
		assert.match(readBaseHalfBoardAmbient(126, 10).problem!, /"ambient" is the temperature of the air around the board in degrees Celsius, from -40 to 125/);
		assert.match(readBaseHalfBoardAmbient('100 + t', 30).problem!, /"ambient" is "100 \+ t", which is 125\.1 °C at 25\.1 s: the air of a run is from -40 to 125 °C at every moment/);
		assert.match(readBaseHalfBoardAmbient('20 + room', 10).problem!, /names "room": the air is an expression of the time "t" alone/);
		assert.match(readBaseHalfBoardAmbient('20 + 1 / t', 10).problem!, /"ambient" is "20 \+ 1 \/ t", which cannot be worked out at 0 s: the expression divides by 0/);
		assert.match(readBaseHalfBoardAmbient(true, 10).problem!, /or an expression of the time "t" in seconds in quotes/);
	});

	/** A board of one body of 100 J/K and 0.5 W/K, its time constant 200 s, and a thermistor in it: its heat alone, followed a millisecond at a time for so many seconds, sampled each 10 s. */
	const heated = (air: (at: number) => number, seconds: number) => {
		const circuit: IBaseHalfBoardCircuit = baseHalfBoardCircuitOf(board(JSON.stringify({
			board: 1, outline: { rect: [30, 20] },
			bodies: { room: { capacity: 100, loss: 0.5, start: 20 } },
			parts: [{ name: 'RT1', footprint: 'pinrow2', at: [0, 0], model: { is: 'thermistor', body: 'room', ohms: 10000, beta: 3950 } }],
			nets: []
		})));
		const heat = new BaseHalfBoardHeat(circuit, air, () => { });
		const celsius: number[] = [];
		for (let step = 1; step <= seconds * 1000; step++) {
			heat.follow((step - 1) / 1000, step / 1000, () => 0, () => 0);
			if (step % 10_000 === 0) {
				celsius.push(heat.now('room')!.celsius);
			}
		}
		return celsius;
	};

	test('a body follows the air it is given by its time constant: a ramp of 0.01 °C a second as 20 + 0.01 (t - τ (1 - e^(-t/τ))), within 0.01 °C (the law\'s row)', () => {
		const tau = 200;
		heated(at => 20 + 0.01 * at, 600).forEach((celsius, index) => {
			const t = (index + 1) * 10;
			const byHand = 20 + 0.01 * (t - tau * (1 - Math.exp(-t / tau)));
			assert.ok(Math.abs(celsius - byHand) < 0.01, `${t} s: ${celsius} against ${byHand}`);
		});
	});

	test('a body in air that goes as a sine of 600 s swings by 1/√(1 + (2πτ/600)²) of the air\'s swing, within 1% (the law\'s row)', () => {
		// τ = 200 s: 1/√(1 + 4.3865) = 0.4309 of the air's 5 °C either way; after 2,400 s, twelve time constants, what is left of how the
		// body started is a millionth of its swing.
		const celsius = heated(at => 20 + 5 * Math.sin(at / 600 * 2 * Math.PI), 3000).slice(-60);
		const swing = (Math.max(...celsius) - Math.min(...celsius)) / 2;
		const byHand = 5 / Math.sqrt(1 + (2 * Math.PI * 200 / 600) ** 2);
		assert.ok(Math.abs(swing - byHand) < 0.01 * byHand, `${swing} against ${byHand}`);
	});

	test('a sensor of temperature reads the air, or the body it is on, through its curve at its every, its reading out after its delay (criterion 136)', () => {
		// A TMP36 in the air, and a sensor on a body of 1 J/K that loses 1 W/K, its time constant 1 s, whose reading comes 0.1 s late; the
		// air rises 10 degrees a second from 20.
		const circuit = baseHalfBoardCircuitOf(board(JSON.stringify({
			board: 1, outline: { rect: [30, 20] },
			bodies: { room: { capacity: 1, loss: 1 } },
			parts: [
				{ name: 'U6', footprint: 'pinrow3', at: [0, 0], pins: { VCC: 1, GND: 2, OUT: 3 }, model: { is: 'sensor', senses: 'temperature', curve: [[-40, 0.1], [125, 1.75]], amps: 0.00005 } },
				{ name: 'U7', footprint: 'pinrow3', at: [0, 5], pins: { VCC: 1, GND: 2, OUT: 3 }, model: { is: 'sensor', senses: 'temperature', body: 'room', delay: 0.1, curve: [[-40, 0.1], [125, 1.75]] } }
			],
			nets: []
		})));
		const heat = new BaseHalfBoardHeat(circuit, at => 20 + 10 * at, () => { });
		const reads = () => {
			const values = new Map<string, number>();
			heat.variables(values);
			return [values.get('U6.OUT')!, values.get('U7.OUT')!];
		};
		assert.deepStrictEqual(reads(), [20, 20]);
		// The body follows the air by its time constant: 20 + 10 (t - 1 + e^-t).
		const body = (t: number) => t <= 0 ? 20 : 20 + 10 * (t - 1 + Math.exp(-t));
		for (let step = 1; step <= 1000; step++) {
			heat.follow((step - 1) / 1000, step / 1000, () => 0, () => 0);
			if (step % 50 === 0) {
				const t = step / 1000;
				const [air, late] = reads();
				assert.ok(Math.abs(air - (20 + 10 * t)) < 1e-9 && Math.abs(late - body(t - 0.1)) < 1e-6, `${t} s: ${air} and ${late}, against ${20 + 10 * t} and ${body(t - 0.1)}`);
			}
		}
	});

	test('the schematic draws a sensor of a given quantity as the sensor it is: its unit over the word given, and a sensor of temperature its unit (criterion 133)', () => {
		const schematic = layOutBaseHalfBoardSchematic(board());
		const probe = schematic.symbols.find(symbol => symbol.part === 'U5')!;
		const signs = probe.shapes.filter(shape => shape.kind === 'text' && shape.role === 'sign').map(shape => shape.kind === 'text' ? shape.text : '');
		assert.deepStrictEqual(signs, ['%', 'given']);
		assert.ok(probe.shapes.every(shape => shape.kind !== 'text' || (shape.at[0] > probe.body[0] && shape.at[0] < probe.body[2]) || shape.role !== 'sign'));
		// A sensor of temperature, which the run works out, is marked by its unit alone.
		const thermometer = layOutBaseHalfBoardSchematic(board(boardText({ is: 'sensor', senses: 'temperature', curve: [[-40, 0.1], [125, 1.75]] }))).symbols.find(symbol => symbol.part === 'U5')!;
		assert.deepStrictEqual(thermometer.shapes.filter(shape => shape.kind === 'text' && shape.role === 'sign').map(shape => shape.kind === 'text' ? shape.text : ''), ['\u00b0C']);
	});
});
