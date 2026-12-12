/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { baseHalfBoardBridgeOutputs, baseHalfBoardEncoderContacts, baseHalfBoardMicrostepsOf, baseHalfBoardMotorFigures, baseHalfBoardServoAngle, baseHalfBoardStepperCurrent, baseHalfBoardStepperFigures, followBaseHalfBoardMotor } from '../../common/basehalfBoardActuators.js';
import { BaseHalfBoardModel } from '../../common/basehalfBoardCircuit.js';
import { baseHalfBoardCircuitOf } from '../../common/basehalfBoardCircuitOf.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { runBaseHalfBoard, startBaseHalfBoardRun } from '../../common/basehalfBoardRun.js';
import { circuitOf, playedChip } from './basehalfBoardTestPlayed.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';

suite('BaseHalf boards: the actuators of a board alone, worked by hand (D182)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const motor = baseHalfBoardMotorFigures({ is: 'motor' });
	const rpm = (turnsASecond: number) => Math.round(turnsASecond * 60 * 1e3) / 1e3;
	const chip: BaseHalfBoardModel = { is: 'chip', chip: 'atmega328p', clock: 1_000_000, firmware: undefined };

	test('a DC motor of the defaults: its winding, what its turning makes, and its speed on 6 V and on 3 V', () => {
		// 6 V over 1 A is 6 ohms; at 200 rpm, 3.333 turns a second, it makes 6 V less 0.1 A times 6 ohms.
		assert.deepStrictEqual([motor.ohms, Number(motor.perTurn.toFixed(9))], [6, 1.62]);
		assert.strictEqual(rpm(followBaseHalfBoardMotor(motor, 0, 6, 2).speed), 200);
		// On 3 V: (3 - 0.6) / 1.62 turns a second.
		assert.strictEqual(rpm(followBaseHalfBoardMotor(motor, 0, 3, 2).speed), 88.889);
		// It gains 63% of the way in its time constant: 200 times (1 - 1/e).
		assert.strictEqual(rpm(followBaseHalfBoardMotor(motor, 0, 6, 0.05).speed), 126.424);
		// Followed in pieces, it is where it is followed in one.
		let speed = 0, turns = 0;
		for (let piece = 0; piece < 50; piece++) {
			const went = followBaseHalfBoardMotor(motor, speed, 6, 0.001);
			speed = went.speed;
			turns += went.turns;
		}
		const whole = followBaseHalfBoardMotor(motor, 0, 6, 0.05);
		assert.ok(Math.abs(speed - whole.speed) < 1e-12 && Math.abs(turns - whole.turns) < 1e-12);
	});

	test('a DC motor that coasts slows by its no-load current and stops; below its friction it does not start; held, it pushes', () => {
		// 0.6 V of friction over 1.62 V a turn a second and 0.05 s: 7.407 turns a second each second.
		const coasting = followBaseHalfBoardMotor(motor, 200 / 60, undefined, 0.1);
		assert.strictEqual(rpm(coasting.speed), 155.556);
		const stopped = followBaseHalfBoardMotor(motor, 200 / 60, undefined, 2);
		assert.deepStrictEqual([stopped.speed, Number(stopped.turns.toFixed(9))], [0, 0.75]);
		assert.deepStrictEqual(followBaseHalfBoardMotor(motor, 0, 0.5, 1), { speed: 0, turns: 0, pushing: false });
		assert.deepStrictEqual(followBaseHalfBoardMotor(motor, 0, 6, 0.01, 1), { speed: 0, turns: 0, pushing: true });
		const away = followBaseHalfBoardMotor(motor, 0, -6, 0.01, 1);
		assert.ok(away.turns < 0 && away.speed < 0 && !away.pushing);
		// Driven the other way, it slows through 0 and turns back.
		assert.ok(followBaseHalfBoardMotor(motor, 200 / 60, -6, 1).speed < -3.3);
	});

	test('a bridge follows its truth table: both low coast, one high turns, both high brake, and nothing while it is not enabled', () => {
		assert.deepStrictEqual([
			baseHalfBoardBridgeOutputs(false, false, true), baseHalfBoardBridgeOutputs(true, false, true),
			baseHalfBoardBridgeOutputs(false, true, true), baseHalfBoardBridgeOutputs(true, true, true), baseHalfBoardBridgeOutputs(true, false, false)
		], [['input', 'input'], ['high', 'low'], ['low', 'high'], ['low', 'low'], ['input', 'input']]);
	});

	test('a step driver takes its microsteps from its MS pins by the A4988\'s table; a servo goes by its pulse; an encoder closes A and then B', () => {
		const table = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 0, 1], [1, 0, 1], [0, 1, 1]].map(([a, b, c]) => baseHalfBoardMicrostepsOf(!!a, !!b, !!c));
		assert.deepStrictEqual(table, [1, 2, 4, 8, 16, 16, 16, 16]);
		// 1,472 microseconds is what most firmware sends for 90 degrees.
		assert.deepStrictEqual([baseHalfBoardServoAngle([544, 2400], 180, 1472), baseHalfBoardServoAngle([544, 2400], 180, 544), baseHalfBoardServoAngle([544, 2400], 180, 2600), baseHalfBoardServoAngle([544, 2400], 180, 200)], [90, 0, 180, undefined]);
		assert.deepStrictEqual([0, 0.25, 0.5, 0.75, 1, -0.25].map(cycles => baseHalfBoardEncoderContacts(cycles)), [[false, false], [true, false], [true, true], [false, true], [false, false], [false, true]]);
	});

	test('through a bridge of 0.18 ohms a switch from 6 V, a motor draws 0.943 A at rest and comes to 198.7 rpm', () => {
		const circuit = circuitOf({
			J1: [{ is: 'supply', volts: new Map([['V', 6], ['GND', 0]]) }, { V: '6V', GND: 'GND' }],
			J2: [{ is: 'supply', volts: new Map([['V', 5], ['GND', 0]]) }, { V: '5V', GND: 'GND' }],
			U1: [chip, { VCC: '5V', GND: 'GND', PD5: 'IN1', PD6: 'IN2' }],
			U2: [{ is: 'bridge' }, { IN1: 'IN1', IN2: 'IN2', OUT1: 'A', OUT2: 'B', VM: '6V', GND: 'GND' }],
			M1: [{ is: 'motor' }, { 1: 'A', 2: 'B' }]
		});
		const played = playedChip(['PD5', 'PD6'], 1000, (cycle, io) => {
			if (cycle === 0) {
				io.set('PD5', 'high');
				io.set('PD6', 'low');
			}
		});
		const report = runBaseHalfBoard(circuit, new Uint8Array(2), played, { for: 2, presses: [] });
		// 6 V over the motor's 6 ohms and the bridge's two switches: 6 / 6.36 A at rest at the start; at its speed it carries its
		// 0.1 A, which leaves it 5.964 V and (5.964 - 0.6) / 1.62 turns a second. Its winding of 3 mH holds its current (D187): the
		// time constant of its way is 3 mH over 6.36 ohms, 0.4717 ms, so it carries 0.9434 x (1 - e^(-1 / 0.4717)) = 0.8301 A after
		// the first millisecond, and 0.5519 A on average in it, which turned it: (6 x 0.5519 - 0.6) / 1.62 x (1 - e^(-0.02)) = 0.0331
		// turns a second, whose 0.0537 V leaves it (6 - 0.0537) / 6.36 = 0.9350 A at rest. After the second millisecond it carries
		// 0.9350 - (0.9350 - 0.8301) x e^(-1 / 0.4717) = 0.9224 A, its most: from then on its turning takes more than its winding gains.
		assert.deepStrictEqual(report.currents?.parts?.['M1'], { amps: 0.922, at: 0.002 });
		const turned = report.actuators?.['M1'] as { is: string; turns: number; rpm: number; most: { rpm: number }; turning: unknown };
		// It turns from the second millisecond: after the first it turned 0.0331 turns a second, 1.99 rpm, below the hundredth of
		// its 200 rpm from which a motor turns in a report, and after the second 0.0912, 5.47 rpm.
		assert.deepStrictEqual([turned.is, turned.rpm, turned.most.rpm, turned.turning], ['motor', 198.7, 198.7, [[0.002, 2]]]);
		assert.deepStrictEqual(report.findings, []);
		// Alone, a board's actuators are free: it turned 2 s at its speed, less what it took to come to it, its time constant
		// lengthened by the bridge: 3.311 x (2 - 0.05 x 6.36 / 6) turns.
		assert.ok(Math.abs(turned.turns - 3.31111 * (2 - 0.05 * 6.36 / 6)) < 0.01, String(turned.turns));
	});

	test('the bridge\'s outputs in the circuit: forward, back, brake, coast, and open while its EN is low', () => {
		const circuit = circuitOf({
			J1: [{ is: 'supply', volts: new Map([['V', 5], ['GND', 0]]) }, { V: '5V', GND: 'GND' }],
			U1: [chip, { VCC: '5V', GND: 'GND', PD5: 'IN1', PD6: 'IN2', PD7: 'EN' }],
			U2: [{ is: 'bridge' }, { IN1: 'IN1', IN2: 'IN2', OUT1: 'A', OUT2: 'B', VM: '5V', GND: 'GND', EN: 'EN' }]
		});
		const levels: string[] = [];
		const states: [string, string, string][] = [['high', 'low', 'high'], ['low', 'high', 'high'], ['high', 'high', 'high'], ['low', 'low', 'high'], ['high', 'low', 'low']];
		const runner = startBaseHalfBoardRun(circuit, new Uint8Array(2), playedChip(['PD5', 'PD6', 'PD7'], 1000, (cycle, io) => {
			const step = states[cycle / 1000];
			if (step) {
				io.set('PD5', step[0] as 'high');
				io.set('PD6', step[1] as 'high');
				io.set('PD7', step[2] as 'high');
			}
		}));
		for (let step = 0; step < states.length; step++) {
			runner.advance(step / 1000 + 0.0005);
			levels.push(`${runner.level('A')} ${runner.level('B')}`);
		}
		assert.deepStrictEqual(levels, ['high low', 'low high', 'low low', 'none none', 'none none']);
		runner.report();
	});

	test('a driver of two bridges, as the DRV8833, drives each motor by its own inputs: one turns forward and one back, and one coasts while the other turns (D195)', () => {
		const circuit = circuitOf({
			J1: [{ is: 'supply', volts: new Map([['V', 6], ['L', 5], ['GND', 0]]) }, { V: '6V', L: '5V', GND: 'GND' }],
			U1: [chip, { VCC: '5V', GND: 'GND', PD2: 'AIN1', PD3: 'AIN2', PD4: 'BIN1', PD5: 'BIN2' }],
			U2: [{ is: 'bridge', channels: 2 }, { AIN1: 'AIN1', AIN2: 'AIN2', AOUT1: 'A1', AOUT2: 'A2', BIN1: 'BIN1', BIN2: 'BIN2', BOUT1: 'B1', BOUT2: 'B2', VM: '6V', GND: 'GND' }],
			M1: [{ is: 'motor' }, { 1: 'A1', 2: 'A2' }],
			M2: [{ is: 'motor' }, { 1: 'B1', 2: 'B2' }]
		});
		// For a second A forward and B back; then A goes on and B's inputs are both low: B coasts on the bridge's diodes and stops.
		const played = playedChip(['PD2', 'PD3', 'PD4', 'PD5'], 1000, (cycle, io) => {
			if (cycle === 0) {
				io.set('PD2', 'high');
				io.set('PD3', 'low');
				io.set('PD4', 'low');
				io.set('PD5', 'high');
			} else if (cycle === 1_000_000) {
				io.set('PD5', 'low');
			}
		});
		const runner = startBaseHalfBoardRun(circuit, new Uint8Array(2), played);
		runner.advance(0.9);
		const rpm = (part: string) => runner.actuator(part)!.speed! * 60;
		// Each as the one bridge of the test above, 198.7 rpm on its 6 V, the one back the other way.
		assert.ok(Math.abs(rpm('M1') - 198.7) < 0.5 && Math.abs(rpm('M2') + 198.7) < 0.5, JSON.stringify([rpm('M1'), rpm('M2')]));
		assert.deepStrictEqual([runner.level('A1'), runner.level('A2'), runner.level('B1'), runner.level('B2')], ['high', 'low', 'low', 'high']);
		runner.advance(2);
		// B's outputs are open, and its motor stood by its friction within its 50 ms; A turns on.
		assert.ok(Math.abs(rpm('M1') - 198.7) < 0.5 && rpm('M2') === 0, JSON.stringify([rpm('M1'), rpm('M2')]));
		assert.deepStrictEqual([runner.level('B1'), runner.level('B2')], ['none', 'none']);
		const report = runner.report();
		assert.deepStrictEqual(report.findings, []);
		// A model of two bridges is read where the part names the pins of both, and one that names the pins of half of the second is an error.
		const read = (pins: Record<string, number>) => readBaseHalfBoard(JSON.stringify({ board: 1, outline: { rect: [40, 40] }, parts: [{ name: 'X1', footprint: { pads: Array.from({ length: 10 }, (_, index) => ({ pin: index + 1, at: [index * 2, 0], size: [1, 1] })) }, at: [0, 0], pins, model: 'bridge' }] }), testFootprints);
		const both = { AIN1: 1, AIN2: 2, AOUT1: 3, AOUT2: 4, BIN1: 5, BIN2: 6, BOUT1: 7, BOUT2: 8, VM: 9, GND: 10 };
		assert.deepStrictEqual(read(both).board?.parts[0].model, { is: 'bridge', channels: 2 });
		const { BOUT2: _left, ...half } = both;
		assert.deepStrictEqual(read(half).errors?.map(each => `${each.path}: ${each.message}`), ['parts[0].model: A motor driver of two bridges needs the pin "BOUT2", and the part has none of that name: name it in "pins".']);
	});

	test('a stepper moves a microstep at each rising edge of STEP while enabled, in DIR, by its pins of microsteps', () => {
		const board = (ms: Record<string, string>) => circuitOf({
			J1: [{ is: 'supply', volts: new Map([['V', 12], ['L', 5], ['GND', 0]]) }, { V: '12V', L: '5V', GND: 'GND' }],
			U1: [chip, { VCC: '5V', GND: 'GND', PD2: 'STEP', PD3: 'DIR', PD4: 'EN' }],
			U2: [{ is: 'stepper' }, { STEP: 'STEP', DIR: 'DIR', EN: 'EN', VM: '12V', GND: 'GND', ...ms }]
		});
		// 30 rising edges a millisecond apart: 10 forward, 10 back, and 10 with EN high.
		const played = playedChip(['PD2', 'PD3', 'PD4'], 500, (cycle, io) => {
			const edge = Math.floor(cycle / 1000);
			io.set('PD3', edge < 10 ? 'high' : 'low');
			io.set('PD4', edge >= 20 ? 'high' : 'low');
			io.set('PD2', cycle % 1000 === 0 && edge < 30 ? 'high' : 'low');
		});
		const full = runBaseHalfBoard(board({}), new Uint8Array(2), played, { for: 0.05, presses: [] });
		assert.deepStrictEqual(full.actuators?.['U2'], { is: 'stepper', microsteps: 1, steps: { forward: 10, back: 10 }, turns: 0, fastest: { hertz: 1000, at: 0 }, ignored: 10 });
		// MS1, MS2, and MS3 held high by the supply make a sixteenth.
		const sixteenth = runBaseHalfBoard(board({ MS1: '5V', MS2: '5V', MS3: '5V' }), new Uint8Array(2), played, { for: 0.0145, presses: [] });
		assert.deepStrictEqual((sixteenth.actuators?.['U2'] as { microsteps: number; turns: number }).microsteps, 16);
		// Ten sixteenths forward and five back, of 200 steps a turn, to a millionth of a turn.
		assert.strictEqual((sixteenth.actuators?.['U2'] as { turns: number }).turns, Math.round(5 / 3200 * 1e6) / 1e6);
		// Its driver takes from VM while enabled what its coils lose (D238): their 1.7 A held in each, peak, loses 1.7² × 1.5 ohms
		// in the two, 4.335 W, 0.361 A at 12 V, at the speed of its steps, at which its supply pushes all of it.
		assert.deepStrictEqual(full.currents?.parts?.['U2'], { amps: 0.361, at: 0 });
		// A driver held off by its EN the whole run says the microsteps its pins set at the end, not 1 (D211).
		const never = playedChip(['PD2', 'PD4'], 500, (cycle, io) => {
			io.set('PD4', 'high');
			io.set('PD2', cycle % 1000 === 0 ? 'high' : 'low');
		});
		const held = runBaseHalfBoard(board({ MS1: '5V', MS2: '5V', MS3: '5V' }), new Uint8Array(2), never, { for: 0.0095, presses: [] });
		assert.deepStrictEqual([(held.actuators?.['U2'] as { microsteps: number }).microsteps, (held.actuators?.['U2'] as { ignored: number }).ignored], [16, 10]);
	});

	test('a board\'s stepper alone draws what its coils lose at the speed of its steps, as far as its supply pushes their current (D238)', () => {
		const circuit = circuitOf({
			J1: [{ is: 'supply', volts: new Map([['V', 12], ['L', 5], ['GND', 0]]) }, { V: '12V', L: '5V', GND: 'GND' }],
			U1: [chip, { VCC: '5V', GND: 'GND', PD2: 'STEP', PD3: 'DIR' }],
			U2: [{ is: 'stepper', microsteps: 1 }, { STEP: 'STEP', DIR: 'DIR', VM: '12V', GND: 'GND' }]
		});
		// A full step every 0.5 ms from 0.1 s to 0.4 s: 2000 steps a second of 200 is 600 turns a minute.
		const played = playedChip(['PD2', 'PD3'], 250, (cycle, io) => {
			io.set('PD3', 'high');
			io.set('PD2', cycle >= 100_000 && cycle < 400_000 && cycle % 500 === 0 ? 'high' : 'low');
		});
		const report = runBaseHalfBoard(circuit, new Uint8Array(2), played, { for: 0.5, presses: [] });
		// At 62.8 radians a second its turning makes 10.45 V in each coil, and its inductance is 8.8 ohms: 12 V pushes 0.493 A
		// through them, which loses 0.493² × 1.5 ohms, 0.365 W, 0.0304 A at 12 V, while it steps.
		const figures = baseHalfBoardStepperFigures({ is: 'stepper' });
		const current = baseHalfBoardStepperCurrent(figures, 600 / 60 * 2 * Math.PI, 12);
		const stepping = current * current * figures.ohms / 12, resting = figures.limit * figures.limit * figures.ohms / 12;
		assert.ok(Math.abs(current - 0.493) < 0.001, String(current));
		const { from, to, ...steady } = (report.actuators?.['U2'] as { steady: { from: number; to: number; rpm: number; amps: number } }).steady;
		assert.ok(steady.rpm === 600 && Math.abs(steady.amps - stepping) < 0.0005 && from <= 0.101 && to >= 0.399, JSON.stringify([from, to, steady, stepping]));
		// At rest before and after, its 1.7 A held loses 4.335 W, 0.361 A at 12 V: over the run, with the chip's 0.65 mA at 1 MHz.
		const average = (report.currents?.supplies?.['J1'] as { average: number }).average;
		const mean = (0.2 * resting + 0.3 * stepping) / 0.5 + 0.00065;
		assert.ok(Math.abs(average - mean) < 0.01 * mean, `${average}, ${mean}`);
	});

	test('a servo goes where its pulse sends it at the speed its supply gives its motor, from the middle of its travel (D236)', () => {
		const circuit = circuitOf({
			J1: [{ is: 'supply', volts: new Map([['V', 5], ['GND', 0]]) }, { V: '5V', GND: 'GND' }],
			U1: [chip, { VCC: '5V', GND: 'GND', PB1: 'SIG' }],
			S1: [{ is: 'servo' }, { SIG: 'SIG', VCC: '5V', GND: 'GND' }]
		});
		// A pulse of 544 microseconds every 20 ms: 0 degrees.
		const played = playedChip(['PB1'], 8, (cycle, io) => io.set('PB1', cycle % 20000 < 544 ? 'high' : 'low'));
		const runner = startBaseHalfBoardRun(circuit, new Uint8Array(2), played);
		runner.advance(0.1);
		// Its motor at its output (D236): its winding 4.8 V / 0.65 A = 7.385 ohms, its turning 4.8 V less 0.08 A of it over its 60
		// degrees a tenth of a second, 0.40195 V for a radian a second. On 5 V with nothing on it, it turns where its current is its
		// 0.08 A: (5 - 0.08 x 7.385) / 0.40195 = 10.970 radians, 628.5 degrees, a second, faster than its figures' 600 at 4.8 V. From
		// 90 at 0.000544 s: 90 - 628.5 x (0.1 - 0.000544).
		const figures = { ohms: 4.8 / 0.65, perRadian: (4.8 - 0.08 * 4.8 / 0.65) / (Math.PI / 3 / 0.1) };
		const rate = (5 - 0.08 * figures.ohms) / figures.perRadian * 180 / Math.PI;
		assert.strictEqual(Number(runner.actuator('S1')!.angle!.toFixed(6)), Number((90 - rate * (0.1 - 0.000544)).toFixed(6)));
		runner.advance(0.3);
		const report = runner.report();
		// It moved at its one speed from 90 down to the edge of its dead band, 10 microseconds of the 1856 of its 180 degrees, 0.969828
		// degrees short of 0, where it stops as a servo does (D214); it reached it at 0.14220 s. The steady stretch of its report is
		// from the second millisecond, where its speed is first known from where it stood at the first, to the last millisecond before
		// it stood, with its motor's 0.08 A and its electronics' 0.005 A, and the supply's, beside which the chip draws 0.65 mA at
		// 1 MHz and 5 V (D187).
		assert.deepStrictEqual(report.actuators?.['S1'], { is: 'servo', angle: 0.969828, pulses: 15, width: 544, steady: { from: 0.002, to: 0.142, degrees: 629, amps: 0.085, supplies: { J1: 0.0857 } } });
		assert.deepStrictEqual(report.currents?.parts?.['S1'], { amps: 0.085, at: 0.000544 });
	});

	test('each new model reads with the defaults of the specification, and each wrong field is an error at its place', () => {
		const pads = (count: number) => ({ pads: Array.from({ length: count }, (_, index) => ({ pin: index + 1, at: [index * 2, 0], size: [1, 1] })) });
		const read = (model: unknown, pins?: Record<string, number>, count = 2) => readBaseHalfBoard(JSON.stringify({ board: 1, outline: { rect: [40, 40] }, parts: [{ name: 'X1', footprint: pads(count), at: [0, 0], ...pins ? { pins } : {}, model }] }), testFootprints);
		const model = (reading: ReturnType<typeof read>) => reading.board?.parts[0].model;
		assert.deepStrictEqual(model(read('motor')), { is: 'motor' });
		assert.deepStrictEqual(model(read({ is: 'motor', volts: 12, rpm: 3000, stall: 2.5, noLoad: 0, seconds: 0.02 })), { is: 'motor', volts: 12, rpm: 3000, stall: 2.5, noLoad: 0, seconds: 0.02 });
		assert.deepStrictEqual(model(read({ is: 'bridge', ohms: 0.25 }, { IN1: 1, IN2: 2, OUT1: 3, OUT2: 4, VM: 5, GND: 6 }, 6)), { is: 'bridge', ohms: 0.25 });
		assert.deepStrictEqual(model(read({ is: 'stepper', microsteps: 16 }, { STEP: 1, DIR: 2, VM: 3, GND: 4 }, 4)), { is: 'stepper', microsteps: 16 });
		assert.deepStrictEqual(model(read({ is: 'servo', pulse: [1000, 2000] }, { SIG: 1, VCC: 2, GND: 3 }, 3)), { is: 'servo', pulse: [1000, 2000] });
		assert.deepStrictEqual(model(read('mosfet', { G: 1, D: 2, S: 3 }, 3)), { is: 'mosfet' });
		assert.deepStrictEqual(model(read({ is: 'potentiometer', wiper: 0 }, undefined, 3)), { is: 'potentiometer', wiper: 0 });
		assert.deepStrictEqual(model(read('encoder', { A: 1, B: 2, C: 3 }, 3)), { is: 'encoder' });
		const error = (reading: ReturnType<typeof read>) => reading.errors?.map(each => `${each.path}: ${each.message}`);
		assert.deepStrictEqual(error(read({ is: 'motor', noLoad: 1 })), ['parts[0].model.noLoad: A motor draws less turning free than held: "noLoad", its current with nothing on its shaft, is below "stall", its current with its shaft held, which is 1.']);
		assert.deepStrictEqual(error(read({ is: 'motor', rpm: 0 })), ['parts[0].model.rpm: "rpm" is larger than 0; it is 0.']);
		assert.deepStrictEqual(error(read({ is: 'stepper', microsteps: 3 }, { STEP: 1, DIR: 2, VM: 3, GND: 4 }, 4)), ['parts[0].model.microsteps: "microsteps" is the steps of each full step, one of 1, 2, 4, 8, 16, 32, 64, 128, 256; it is 3.']);
		assert.deepStrictEqual(error(read({ is: 'servo', pulse: [2400, 544] }, { SIG: 1, VCC: 2, GND: 3 }, 3)), ['parts[0].model.pulse: "pulse" is the widths of the pulse in microseconds at the two ends of the servo\'s travel, the lower first, as [544, 2400]; it is [2400, 544].']);
		assert.deepStrictEqual(error(read({ is: 'potentiometer', wiper: 1.5 }, undefined, 3)), ['parts[0].model.wiper: "wiper" is where the wiper stands, from 0 at pad 1 to 1 at pad 3; it is 1.5.']);
		assert.deepStrictEqual(error(read('stepper', { STEP: 1, DIR: 2 }, 4)), ['parts[0].model: A stepper needs the pins "VM", "GND", and the part has none of those names: name them in "pins".']);
		assert.deepStrictEqual(error(read({ is: 'bridge', amps: 1, volts: 3 }, { IN1: 1, IN2: 2, OUT1: 3, OUT2: 4, VM: 5, GND: 6 }, 6))?.map(each => each.split(':')[0]), ['parts[0].model.volts']);
		// The optional pins are known where the part names them.
		const circuit = baseHalfBoardCircuitOf(read({ is: 'stepper' }, { STEP: 1, DIR: 2, VM: 3, GND: 4, EN: 5 }, 5).board!);
		assert.deepStrictEqual([...circuit.parts[0].nodes.keys()], ['STEP', 'DIR', 'VM', 'GND', 'EN']);
	});
});
