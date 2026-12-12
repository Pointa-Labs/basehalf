/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfWorld } from '../../../basehalfWorlds/common/basehalfWorldFormat.js';
import { IBaseHalfWorldPhysicsEngine } from '../../../basehalfWorlds/common/basehalfWorldPhysicsEngine.js';
import { readBaseHalfWorld } from '../../../basehalfWorlds/common/basehalfWorldReader.js';
import { loadBaseHalfWorldPhysics } from '../../../basehalfWorlds/node/basehalfWorldPhysicsLoader.js';
import { baseHalfBoardStepperCurrent, baseHalfBoardStepperFigures } from '../../common/basehalfBoardActuators.js';
import { IBaseHalfWorldRunReport, runBaseHalfWorld } from '../../common/basehalfWorldRun.js';
import { circuitOf, playedChip } from '../common/basehalfBoardTestPlayed.js';
import { meshesOfBoxes } from './basehalfWorldTestPhysics.js';

/**
 * A stepper's torque is its coils' current (docs/specs/world-physics.md, "A
 * stepper", criterion 92, D238): its driver holds it, as far as its supply
 * pushes it through its coils' resistance and inductance against what its
 * turning makes, so the speed at which it can no longer carry its load
 * follows its supply; and its driver draws what its coils lose and the work
 * they do.
 */
suite('BaseHalf worlds: a stepper\'s torque is its coils\' current under its supply (D238)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let engine: IBaseHalfWorldPhysicsEngine;
	suiteSetup(async () => {
		engine = await loadBaseHalfWorldPhysics();
	});

	const world = (json: object): IBaseHalfWorld => {
		const reading = readBaseHalfWorld(JSON.stringify(json));
		assert.deepStrictEqual(reading.errors, undefined);
		return reading.world!;
	};
	const figures = baseHalfBoardStepperFigures({ is: 'stepper' });
	/** 500 turns a minute, in radians a second. */
	const top = 500 / 60 * 2 * Math.PI;
	const friction = 0.2;

	/**
	 * A typical stepper at an eighth on a supply of `volts`, that turns a
	 * disc whose bearing holds it with 0.2 N·m: its steps go from none to
	 * 500 turns a minute in 0.5 s, steadily faster, and on at that.
	 */
	const ramp = (volts: number): IBaseHalfWorldRunReport => {
		const objects = [
			{ name: 'frame', steps: [{ name: 'foot', do: 'box', from: [-100, -100, -60], to: [100, 100, -50] }] },
			{ name: 'disc', mass: 20, turn: { around: 'z', at: [0, 0, 0], angle: 'shaft' }, steps: [{ name: 'plate', do: 'box', from: [-15, -15, 0], to: [15, 15, 5] }] },
			{ name: 'pcb', board: 'drive.board.json', at: [60, 0, -50] }
		];
		const turning = world({ world: 1, parameters: { shaft: { value: 0, friction } }, objects, drives: [{ part: 'pcb.U2', joint: 'shaft', per: 360 }] });
		const circuit = circuitOf({
			J1: [{ is: 'supply', volts: new Map([['M', volts], ['L', 5], ['GND', 0]]) }, { M: 'VM', L: '5V', GND: 'GND' }],
			U1: [{ is: 'chip', chip: 'atmega328p', clock: 1_000_000, firmware: undefined }, { VCC: '5V', GND: 'GND', PD2: 'STEP', PD3: 'DIR' }],
			U2: [{ is: 'stepper', microsteps: 8 }, { STEP: 'STEP', DIR: 'DIR', VM: 'VM', GND: 'GND' }]
		});
		// Its steps are where the shaft is told to be: half its rate of speeding up times the time squared, and then on at its top.
		const step = 2 * Math.PI / (figures.steps * 8), rate = top / 0.5;
		let done = 0;
		const steps = playedChip(['PD2', 'PD3'], 5, (cycle, io) => {
			if (cycle === 0) {
				done = 0;
			}
			const at = cycle / 1e6;
			const told = at < 0.5 ? rate * at * at / 2 : rate * 0.25 / 2 + top * (at - 0.5);
			io.set('PD3', 'high');
			if (Math.floor(told / step) > done) {
				done++;
				io.set('PD2', 'high');
			} else {
				io.set('PD2', 'low');
			}
		});
		return runBaseHalfWorld(turning, [{ object: 'pcb', circuit, firmware: new Uint8Array(2) }], steps, { engine, meshes: meshesOfBoxes(objects) }, { for: 1, presses: [] });
	};

	test('criterion 92: a stepper that keeps up on 24 V loses its steps on 12 V at a speed its coils\' current falls short of its load', () => {
		// Its coils' 1.7 A give 0.283 N·m. At 500 turns a minute 12 V pushes 0.89 A through them against what its turning makes,
		// 0.149 N·m, short of the bearing's 0.2; 24 V pushes all of the 1.7 A.
		const torque = (volts: number, speed = top) => figures.torqueConstant * baseHalfBoardStepperCurrent(figures, speed, volts);
		assert.ok(torque(12) < friction && torque(24) > friction + 0.05, `${torque(12)}, ${torque(24)}`);
		const twelve = ramp(12), twentyFour = ramp(24);
		const stepper = (report: IBaseHalfWorldRunReport) => report.boards['pcb'].actuators!['U2'] as { lost: number; steps: { forward: number } };
		// On 24 V its shaft is where its steps put it, every one of them.
		const kept = stepper(twentyFour);
		assert.strictEqual(kept.lost, 0);
		assert.deepStrictEqual(twentyFour.findings, []);
		assert.ok(Math.abs(twentyFour.joints['shaft'].end - kept.steps.forward / 8 / figures.steps * 360) < 2, JSON.stringify([twentyFour.joints['shaft'].end, kept.steps]));
		// On 12 V it falls behind them once its coils' torque at its speed is less than its load, some 430 turns a minute, which its
		// steps pass 0.43 s into their ramp, and the run says so; its rotor, which slips past its steps, is pulled forward and back by
		// turns, and its load holds it back to a crawl.
		let short = 0;
		while (torque(12, short) > friction) {
			short += 0.01;
		}
		const lost = stepper(twelve);
		assert.ok(lost.lost > 0, JSON.stringify(lost));
		assert.deepStrictEqual(twelve.findings.map(finding => `${finding.kind} ${finding.where}`), ['lost steps pcb.U2']);
		assert.ok(twelve.findings[0].at >= short / (top / 0.5) && twelve.findings[0].at < short / (top / 0.5) + 0.05, `${twelve.findings[0].at}, ${short / (top / 0.5)}`);
		assert.ok(twelve.joints['shaft'].end < twentyFour.joints['shaft'].end / 2, `${twelve.joints['shaft'].end}, ${twentyFour.joints['shaft'].end}`);
		// On 24 V its driver draws what its coils lose, 1.7² × 1.5 ohms, 4.335 W, and the work they do against the bearing, 0.2 N·m
		// through the angle its shaft turned: over its second, with the chip's 0.65 mA, the supply's mean is those over 24 V.
		const angle = twentyFour.joints['shaft'].end * Math.PI / 180;
		const drawn = (figures.limit ** 2 * figures.ohms + friction * angle) / 24 + 0.00065;
		const average = (twentyFour.boards['pcb'].currents?.supplies?.['J1'] as { average: number }).average;
		assert.ok(Math.abs(average - drawn) < 0.01 * drawn, `${average}, ${drawn}`);
	});
});
