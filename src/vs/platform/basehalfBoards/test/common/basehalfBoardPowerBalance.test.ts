/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfBoardModel, BaseHalfBoardPartFigures, BaseHalfBoardPinState, solveBaseHalfBoardCircuit } from '../../common/basehalfBoardCircuit.js';
import { BaseHalfBoardCurrents, IBaseHalfBoardPartPower } from '../../common/basehalfBoardCurrents.js';
import { circuitOf } from './basehalfBoardTestPlayed.js';

/**
 * Power in is power out and the losses (docs/specs/board-running.md, "The
 * laws it keeps", D197): in a state at rest, what the supplies give is what
 * every part delivers and loses, each part counted by all its elements, and
 * no part but a supply gives power.
 */
suite('BaseHalf boards: power in is power out and the losses (D197)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	/**
	 * A supply of 6 V with 0.2 ohms inside it; a regulator of 5 V from it; a
	 * microcontroller on the 5 V that lights a light through 330 ohms, drives
	 * a bridge, and switches a MOSFET; the bridge turning a motor from the 6 V;
	 * the MOSFET drawing 60 mA through 100 ohms; a pressed button into 1 k; a
	 * potentiometer across the 5 V; and a distance sensor whose output a 10 k
	 * load takes.
	 */
	const board = () => {
		const chip: BaseHalfBoardModel = { is: 'chip', chip: 'atmega328p', clock: 8_000_000, firmware: undefined };
		const sensor: BaseHalfBoardModel = { is: 'sensor', senses: 'distance', curve: [[40, 2.72], [100, 1.27]], supply: 5, outputs: ['OUT'], amps: 0.012, ohms: 100, reads: 70 };
		const circuit = circuitOf({
			J1: [{ is: 'supply', volts: new Map([['V', 6], ['GND', 0]]) }, { V: '6V', GND: 'GND' }],
			U3: [{ is: 'regulator', volts: 5 }, { VIN: '6V', VOUT: '5V', GND: 'GND' }],
			U1: [chip, { VCC: '5V', GND: 'GND', PB5: 'LED', PD5: 'IN1', PD6: 'IN2', PD7: 'GATE', PC0: 'SENSE' }],
			R1: [{ is: 'resistor' }, { 1: 'LED', 2: 'LED_A' }],
			D1: [{ is: 'led' }, { A: 'LED_A', K: 'GND' }],
			U2: [{ is: 'bridge' }, { IN1: 'IN1', IN2: 'IN2', OUT1: 'A', OUT2: 'B', VM: '6V', GND: 'GND' }],
			M1: [{ is: 'motor' }, { 1: 'A', 2: 'B' }],
			Q1: [{ is: 'mosfet' }, { G: 'GATE', D: 'LOAD', S: 'GND' }],
			R4: [{ is: 'resistor' }, { 1: '6V', 2: 'LOAD' }],
			SW1: [{ is: 'button' }, { 1: '5V', 2: 'PRESSED' }],
			R2: [{ is: 'resistor' }, { 1: 'PRESSED', 2: 'GND' }],
			RV1: [{ is: 'potentiometer' }, { 1: '5V', 2: 'WIPER', 3: 'GND' }],
			U4: [sensor, { VCC: '5V', GND: 'GND', OUT: 'SENSE' }],
			R3: [{ is: 'resistor' }, { 1: 'SENSE', 2: 'GND' }]
		}, { J1: { ohms: 0.2 }, R1: { ohms: 330 }, R2: { ohms: 1000 }, R3: { ohms: 10000 }, R4: { ohms: 100 }, RV1: { ohms: 10000 } });
		// A regulator by the typical figures of a low-dropout one: 0.25 V at 0.6 A, 55 µA of its own.
		(circuit.electrical!.parts as Map<string, BaseHalfBoardPartFigures>).set('U3', { is: 'regulator', dropout: 0.25, dropoutLeast: 0, amps: 0.6, rated: undefined, quiescent: 55e-6, thermal: undefined, junction: 125, package: undefined });
		return circuit;
	};

	test('in a state at rest, what the supplies give is what every part delivers and loses, to a millionth, and no part but a supply gives', () => {
		const circuit = board();
		const chip = circuit.parts.find(part => part.model.is === 'chip');
		const currents = new BaseHalfBoardCurrents(circuit, circuit.electrical!, { chip, quiet: new Set() });
		const pins = new Map<string, BaseHalfBoardPinState>([['PB5', 'high'], ['PD5', 'high'], ['PD6', 'low'], ['PD7', 'high'], ['PC0', 'input']]);
		// The bridge drives its motor forward, and the motor turns at a speed that makes 2 V against it.
		const others = new Map([['U2', new Map<string, BaseHalfBoardPinState>([['OUT1', 'high'], ['OUT2', 'low']])]]);
		const pressed = new Set(['SW1']);
		const levels = solveBaseHalfBoardCircuit(circuit, pins, pressed, others);
		currents.enter(0, pins, others, pressed, levels, new Map([['M1', 2]]));
		// The motor's winding carries nothing as the state begins and comes to its current at rest by its time constant, 3 mH over
		// some 6 ohms: at 0.1 s the state is at rest (D206). Its winding then stores nothing more.
		currents.enter(0.1, pins, others, pressed, levels, new Map([['M1', 2]]));
		const powers = currents.power()!;
		const sum = (of: (power: IBaseHalfBoardPartPower) => number) => [...powers.values()].reduce((total, power) => total + of(power), 0);
		const given = sum(power => power.given), used = sum(power => power.delivered + power.lost + (power.stored ?? 0));
		// Each part that carries is counted: the light, its resistor, the chip, the bridge's switches, the motor, the MOSFET and its
		// load, the button and its resistor, the potentiometer, the regulator, the sensor and its load, and the supply's own resistance.
		assert.deepStrictEqual([...powers.keys()].sort(), ['D1', 'J1', 'M1', 'Q1', 'R1', 'R2', 'R3', 'R4', 'RV1', 'SW1', 'U1', 'U2', 'U3', 'U4']);
		assert.ok([...powers].every(([part, power]) => power.delivered + power.lost > 0 || part === 'J1'), JSON.stringify([...powers]));
		// Only the supply gives; the motor delivers what its 2 V carry of its current to its shaft.
		assert.ok([...powers].every(([part, power]) => part === 'J1' ? power.given > 1 : power.given === 0), JSON.stringify([...powers]));
		assert.ok(powers.get('M1')!.delivered > 0.1, JSON.stringify(powers.get('M1')));
		// What the supply gives is what is delivered and lost, to a millionth of it.
		assert.ok(Math.abs(given - used) <= 1e-6 * given, `the supply gives ${given} W, and the parts take ${used} W`);
	});

	test('a sensor\'s output is fed by its own supply: what it gives its load comes in at its VCC, at the voltage its curve gives', () => {
		// At 70 mm its curve gives 1.995 V over its ground while its supply is the 5 V it is made for; its 10 k load takes 0.1995 mA, which
		// its output stage takes from its VCC, its 100 ohms of output aside: 1.995 / 10100 A.
		const circuit = board();
		const currents = new BaseHalfBoardCurrents(circuit, circuit.electrical!, { chip: circuit.parts.find(part => part.model.is === 'chip'), quiet: new Set() });
		const pins = new Map<string, BaseHalfBoardPinState>([['PB5', 'low'], ['PD5', 'low'], ['PD6', 'low'], ['PD7', 'low'], ['PC0', 'input']]);
		currents.enter(0, pins, new Map(), new Set(), solveBaseHalfBoardCircuit(circuit, pins, new Set()));
		const out = 1.995 * 10000 / 10100;
		assert.ok(Math.abs(currents.volts('SENSE')! - out) < 1e-6, String(currents.volts('SENSE')));
		const sensor = currents.power()!.get('U4')!;
		// It takes its own 12 mA at 5 V, and from its output stage (5 - 1.995) V at its load's current, less nothing it gives: 0.06 W
		// and 0.6 mW.
		const load = 1.995 / 10100;
		assert.ok(sensor.given === 0 && Math.abs(sensor.lost - (5 * 0.012 + (5 - out) * load)) < 1e-9, JSON.stringify(sensor));
	});
});
