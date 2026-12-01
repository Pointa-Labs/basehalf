/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfBoardModel, IBaseHalfBoardCircuit } from '../../common/basehalfBoardCircuit.js';
import { baseHalfBoardCircuitOf } from '../../common/basehalfBoardCircuitOf.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { BaseHalfBoardChipMaker, startBaseHalfBoardRun } from '../../common/basehalfBoardRun.js';
import { baseHalfBoardSensorVolts } from '../../common/basehalfBoardSensors.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';
import { testPartFiles } from './basehalfBoardTestPartFiles.js';

/**
 * An analog sensor as a part of its own (docs/specs/board-running.md, "An
 * analog sensor", D195): its figures from its part file or its board (D196),
 * its curve, an output in volts and one that is a share of its supply, and
 * what it reads while no sense sets it. The three sensors are the part files
 * of the tests, held against their data sheets. The figures by hand are
 * beside each.
 */
suite('BaseHalf boards: an analog sensor with its data sheet\'s curve (D195)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	/**
	 * A supply of 5 V and its 3.3 V through a regulator; a GP2Y0A41SK0F on
	 * the 5 V, an ADXL335 on the 3.3 V, and an ADXRS620 on the 5 V, each by
	 * its part file. `extra` adds a part.
	 */
	/** The pads of a part written into the file: `count` pads in a row. */
	const pads = (count: number) => `{ "pads": [${Array.from({ length: count }, (_, index) => `{ "pin": ${index + 1}, "at": [${index * 2.54}, 0], "size": [1.2, 1.2] }`).join(', ')}] }`;
	const board = (extra = '', model = '{ "file": "parts/GP2Y0A41SK0F.part.json" }') => `{
		"board": 1,
		"outline": { "rect": [60, 40] },
		"parts": [
			{ "name": "J1", "footprint": ${pads(2)}, "at": [-25, 0], "pins": { "VCC": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VCC": 5, "GND": 0 } } },
			{ "name": "U1", "footprint": "sot223", "at": [-15, 0], "value": "AP2112K-3.3", "pins": { "GND": 1, "VOUT": 2, "VIN": 3 }, "model": { "is": "regulator", "volts": 3.3 } },
			{ "name": "J2", "footprint": ${pads(4)}, "at": [20, -15], "value": "header", "pins": { "EYE": 1, "AX": 2, "AZ": 3, "RATE": 4 } },
			{ "name": "U2", "footprint": ${pads(3)}, "at": [0, 12], "value": "GP2Y0A41SK0F", "pins": { "OUT": 1, "GND": 2, "VCC": 3 }, "model": ${model} },
			{ "name": "U3", "footprint": ${pads(5)}, "at": [0, 0], "value": "ADXL335 module", "pins": { "VCC": 1, "XOUT": 2, "YOUT": 3, "ZOUT": 4, "GND": 5 }, "model": { "file": "parts/ADXL335.part.json" } },
			{ "name": "U4", "footprint": ${pads(3)}, "at": [0, -12], "value": "ADXRS620", "pins": { "VCC": 1, "RATE": 2, "GND": 3 }, "model": { "file": "parts/ADXRS620.part.json" } }${extra}
		],
		"nets": [
			{ "name": "5V", "pins": ["J1.VCC", "U1.VIN", "U2.VCC", "U4.VCC"] },
			{ "name": "3V3", "pins": ["U1.VOUT", "U3.VCC"] },
			{ "name": "GND", "pins": ["J1.GND", "U1.GND", "U2.GND", "U3.GND", "U4.GND"] },
			{ "name": "EYE", "pins": ["U2.OUT", "J2.EYE"] },
			{ "name": "AX", "pins": ["U3.XOUT", "J2.AX"] },
			{ "name": "AZ", "pins": ["U3.ZOUT", "J2.AZ"] },
			{ "name": "RATE", "pins": ["U4.RATE", "J2.RATE"] }
		],
		"open": ["U3.YOUT"]
	}`;

	const read = (text: string) => readBaseHalfBoard(text, testFootprints, testPartFiles());
	const circuitOf = (text: string): IBaseHalfBoardCircuit => {
		const reading = read(text);
		assert.deepStrictEqual(reading.errors, undefined);
		return baseHalfBoardCircuitOf(reading.board!);
	};
	const modelOf = (text: string, part: string) => circuitOf(text).parts.find(each => each.name === part)!.model as Extract<BaseHalfBoardModel, { is: 'sensor' }>;
	const noChip: BaseHalfBoardChipMaker = () => { throw new Error('No chip runs here.'); };
	const errors = (text: string) => read(text).errors?.map(error => `${error.path}: ${error.message}`);

	test('a sensor takes the figures of its part file, and its board adds what its part file does not give', () => {
		const eye = modelOf(board(), 'U2');
		assert.deepStrictEqual([eye.senses, eye.supply, eye.outputs, eye.amps, eye.reads, eye.every, eye.delay, eye.curve[0], eye.curve[eye.curve.length - 1]], ['distance', undefined, ['OUT'], 0.012, 300, 0.0165, 0.005, [40, 2.72], [300, 0.43]]);
		const tilt = modelOf(board(), 'U3');
		assert.deepStrictEqual([tilt.senses, tilt.supply, tilt.outputs, tilt.amps, tilt.ohms, tilt.curve], ['acceleration', 3, ['XOUT', 'YOUT', 'ZOUT'], 0.00035, 32000, [[-3.6, 0.42], [3.6, 2.58]]]);
		const rate = modelOf(board(), 'U4');
		assert.deepStrictEqual([rate.senses, rate.supply, rate.outputs, rate.curve], ['rotation', 5, ['RATE'], [[-300, 0.7], [300, 4.3]]]);
		// Its noise, which its part file does not give, beside its part file; a figure its part file gives is given once.
		const own = modelOf(board('', '{ "file": "parts/GP2Y0A41SK0F.part.json", "noise": 1.5 }'), 'U2');
		assert.deepStrictEqual([own.every, own.noise, own.delay, own.curve.length], [0.0165, 1.5, 0.005, 7]);
		assert.deepStrictEqual(errors(board('', '{ "file": "parts/GP2Y0A41SK0F.part.json", "every": 0.04 }')), ['parts[3].model.every: "every" is given in the part file "parts/GP2Y0A41SK0F.part.json": a figure is given once, there or here.']);
	});

	test('the curve is interpolated between its points and held beyond its ends; an output that is a share of its supply follows its supply', () => {
		const eye = modelOf(board(), 'U2');
		// Its data sheet's curve: 2.02 V at 60 mm, 1.79 V half way to 80 mm in a straight line, 1.27 V at 100 mm; held beyond 40 and 300.
		assert.deepStrictEqual([60, 70, 100, 20, 400].map(mm => Number(baseHalfBoardSensorVolts(eye.curve, eye.supply, mm, 5).toFixed(4))), [2.02, 1.79, 1.27, 2.72, 0.43]);
		// The ADXL335 at 3.3 V: 1.5 V and 0.3 V a g at its 3 V, times 1.1; at 1 g 1.98 V.
		const tilt = modelOf(board(), 'U3');
		assert.deepStrictEqual([0, 1, -1].map(g => Number(baseHalfBoardSensorVolts(tilt.curve, tilt.supply, g, 3.3).toFixed(4))), [1.65, 1.98, 1.32]);
	});

	test('a run sets each output to its curve at what it reads, over its ground, and each reads its own while no sense sets it', () => {
		const runner = startBaseHalfBoardRun(circuitOf(board()), undefined, noChip);
		{
			runner.advance(0.001);
			// Nothing in sight: the GP2Y0A41SK0F's far end, 0.43 V; at rest the ADXL335 at its 0 g, 1.65 V of 3.3, and the ADXRS620 at
			// no rate, 2.5 V of 5.
			const volts = (net: string) => Number(runner.volts(net)!.toFixed(4));
			assert.deepStrictEqual([volts('EYE'), volts('AX'), volts('AZ'), volts('RATE')], [0.43, 1.65, 1.65, 2.5]);
			runner.sense('U2', { is: 'reads', output: 'OUT', reads: 100 }, 0.001);
			runner.sense('U3', { is: 'reads', output: 'ZOUT', reads: 1 }, 0.001);
			runner.sense('U4', { is: 'reads', output: 'RATE', reads: 100 }, 0.001);
			runner.advance(0.002);
			// 1.27 V at 100 mm; 1 g on Z, 1.98 V, and X as it was; 100 degrees a second, 2.5 V and 0.6 V more.
			assert.deepStrictEqual([volts('EYE'), volts('AX'), volts('AZ'), volts('RATE')], [1.27, 1.65, 1.98, 3.1]);
			// What each draws comes out of its supply: 12 mA, 0.35 mA, and 3.5 mA, with what its outputs give, which nothing loads.
			const report = runner.report();
			assert.deepStrictEqual(['U2', 'U3', 'U4'].map(part => Number((report.currents!.parts![part].amps * 1000).toFixed(2))), [12, 0.35, 3.5]);
		}
	});

	test('a sensor gives what it senses and its curve, the run knowing none by its name, and what is wrong of a sensor is said at its place', () => {
		const own = '{ "is": "sensor", "senses": "force", "curve": [[0, 0.5], [50, 4.5]], "supply": 5 }';
		const cell = modelOf(board(`, { "name": "U5", "footprint": ${pads(3)}, "at": [20, 0], "value": "load cell amplifier", "pins": { "VCC": 1, "OUT": 2, "GND": 3 }, "model": ${own} }`), 'U5');
		assert.deepStrictEqual([cell.senses, cell.outputs, cell.supply, cell.reads, cell.amps], ['force', ['OUT'], 5, 0, 0.001]);
		const at = (model: string) => errors(board(`, { "name": "U5", "footprint": ${pads(3)}, "at": [20, 0], "value": "load cell amplifier", "pins": { "VCC": 1, "OUT": 2, "GND": 3 }, "model": ${model} }`));
		assert.deepStrictEqual(at('"sensor"'), ['parts[6].model: A sensor gives what it "senses" and its "curve" from its data sheet, in its model or in its part file: { "is": "sensor", "senses": "distance", "curve": [[40, 2.72], [100, 1.27], [300, 0.43]] }.']);
		// A part's value names it and gives it no figures: the GP2Y0A41SK0F by its value alone is no sensor the run knows.
		assert.deepStrictEqual(errors(board('', '"sensor"')), ['parts[3].model: A sensor gives what it "senses" and its "curve" from its data sheet, in its model or in its part file: { "is": "sensor", "senses": "distance", "curve": [[40, 2.72], [100, 1.27], [300, 0.43]] }.']);
		// A quantity the run does not work out is given to a run, with its unit (D210).
		assert.deepStrictEqual(at('{ "is": "sensor", "senses": "smell", "curve": [[0, 0], [1, 1]] }'), ['parts[6].model.senses: "smell" is a quantity the run does not work out, which a run is given: give the unit its curve is in, "unit", as its data sheet writes it, as "%".']);
		assert.deepStrictEqual(at('{ "is": "sensor", "senses": "Smell!", "curve": [[0, 0], [1, 1]] }'), ['parts[6].model.senses: "senses" is what the sensor senses: "acceleration", "rotation", "distance", "force", which a world\'s "accelerometer", "gyroscope", "distance", or "force" sets; "temperature", of the body it is on or the air; or the name of a quantity the run does not work out, a word in lower case with its "unit", as "moisture" in "%", which a run is given.']);
		assert.deepStrictEqual(at('{ "is": "sensor", "senses": "force", "curve": [[10, 0], [5, 1]] }'), ['parts[6].model.curve[1]: What the sensor senses rises from point to point of its curve: 5 comes after 10.']);
		assert.deepStrictEqual(at('{ "is": "sensor", "senses": "force", "curve": [[0, 0], [5, 1]], "outputs": ["OUT", "SIG"] }'), ['parts[6].model: A sensor needs the pin "SIG", and the part has none of that name: name it in "pins".']);
		assert.deepStrictEqual(at('{ "is": "sensor", "senses": "force", "curve": [[0, 0], [5, 1]], "outputs": ["VCC"] }'), ['parts[6].model.outputs: "outputs" names the pins of the sensor that give its curve, each once, and none of them its "VCC" or its "GND": ["XOUT", "YOUT", "ZOUT"].']);
	});
});
