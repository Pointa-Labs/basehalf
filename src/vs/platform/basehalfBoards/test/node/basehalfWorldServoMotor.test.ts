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
import { baseHalfBoardServoFigures } from '../../common/basehalfBoardActuators.js';
import { BaseHalfBoardModel } from '../../common/basehalfBoardCircuit.js';
import { IBaseHalfWorldRunReport, runBaseHalfWorld } from '../../common/basehalfWorldRun.js';
import { circuitOf, playedChip } from '../common/basehalfBoardTestPlayed.js';
import { meshesOfBoxes } from './basehalfWorldTestPhysics.js';

/**
 * A servo is a DC motor behind its gears and its own bridge (docs/specs/
 * world-physics.md, "A servo", criterion 90, D236): its torque, its speed,
 * and the current it draws from its VCC follow its supply's voltage and its
 * load, and a stalled servo's current pulls down a supply that has a
 * resistance.
 */
suite('BaseHalf worlds: a servo\'s motor follows its supply and its load (D236)', function () {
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
	const figures = baseHalfBoardServoFigures({ is: 'servo' });

	/**
	 * A typical micro servo, told to its middle until 0.2 s and then 30
	 * degrees up, that holds out an arm of `grams` and 60 mm about y, which
	 * gravity loads; the servo and the chip on a supply of `volts` and
	 * `ohms`. With `stop`, the arm's joint ends at its middle, below which
	 * it cannot rise, and the servo is told 30 degrees up from the start.
	 */
	const lift = (grams: number, volts: number, ohms = 0, stop = false): IBaseHalfWorldRunReport => {
		const objects = [
			{ name: 'frame', steps: [{ name: 'foot', do: 'box', from: [-300, -300, -320], to: [300, 300, -310] }] },
			{ name: 'horn', mass: grams, turn: { around: 'y', at: [0, 0, 0], angle: 'arm' }, steps: [{ name: 'bar', do: 'box', from: [0, -5, 0], to: [60, 5, 4] }] },
			{ name: 'pcb', board: 'arm.board.json', at: [100, 0, -300] }
		];
		const arm = world({ world: 1, parameters: { arm: { value: 0, range: [stop ? 0 : -90, 90] } }, objects, drives: [{ part: 'pcb.S1', joint: 'arm', per: 360 }] });
		const supply: [BaseHalfBoardModel, Record<string, string>] = [{ is: 'supply', volts: new Map([['L', volts], ['GND', 0]]) }, { L: 'V', GND: 'GND' }];
		const circuit = circuitOf({ J1: supply, U1: [{ is: 'chip', chip: 'atmega328p', clock: 16_000_000, firmware: undefined }, { VCC: 'V', GND: 'GND', PB1: 'SIG' }], S1: [{ is: 'servo', pulse: [1000, 2000] }, { SIG: 'SIG', VCC: 'V', GND: 'GND' }] }, { J1: { ohms } });
		// About y a turn of the arm by a positive angle lowers it: up is less. 30 degrees up is 1500 less 30 / 180 of 1000 microseconds.
		const pulses = playedChip(['PB1'], 8, (cycle, io) => {
			const at = cycle / 16e6;
			const frame = Math.floor(at / 0.02);
			io.set('PB1', (at - frame * 0.02) * 1e6 < (frame * 0.02 < 0.2 && !stop ? 1500 : 1333.5) ? 'high' : 'low');
		});
		return runBaseHalfWorld(arm, [{ object: 'pcb', circuit, firmware: new Uint8Array(2) }], pulses, { engine, meshes: meshesOfBoxes(objects) }, { for: 1, presses: [] }, { every: 0.005 });
	};
	/** The torque gravity puts on an arm of `grams` whose centre is 30 mm out, in N·m. */
	const load = (grams: number) => grams / 1000 * 9.81 * 0.030;

	test('criterion 90: a servo lifts on 5 V an arm it cannot lift on 3.3 V, its stall torque in proportion to its supply', () => {
		// Its motor at its output: 7.385 ohms, 0.402 V and 0.31 N·m for an ampere, its gears' friction 0.0248 N·m. Held, it gives
		// its torque for an ampere times its supply over its winding: 0.21 N·m on 5 V and 0.138 on 3.3 V. An arm of 500 g loads it
		// with 0.147 N·m, and to lift it, it must pass that and its gears' friction, 0.172 N·m: on 5 V it does, on 3.3 V not.
		const held = (volts: number) => figures.torqueConstant * volts / figures.ohms;
		assert.ok(held(5) > load(500) + figures.friction && held(3.3) < load(500) + figures.friction, `${held(5)}, ${held(3.3)}, ${load(500) + figures.friction}`);
		const five = lift(500, 5), three = lift(500, 3.3);
		// On 5 V it stands near -30 degrees, within its band and the droop its load puts on its loop; on 3.3 V it hangs below its
		// middle, where it held it before it was told up. Each is said stalled, held near its middle by its load beyond its band.
		assert.ok(five.joints['arm'].end < -24, String(five.joints['arm'].end));
		assert.ok(three.joints['arm'].end > 0, String(three.joints['arm'].end));
		assert.deepStrictEqual(three.findings.map(finding => [finding.kind, finding.where]), [['stalled', 'pcb.S1']]);
	});

	test('a stalled servo draws its supply over its winding, and pulls down a supply with a resistance as its winding and that resistance share it', () => {
		// Pushed into the end of its joint on an ideal 3.3 V, it draws 3.3 V over its 7.385 ohms, with its loop's drive all of it, and
		// its electronics' 5 mA.
		const ideal = lift(100, 3.3, 0, true);
		const drawn = ideal.boards['pcb'].currents?.parts?.['S1'] as { amps: number };
		assert.ok(Math.abs(drawn.amps - (3.3 / figures.ohms + 0.005)) < 0.01, String(drawn.amps));
		assert.ok(Math.abs(ideal.joints['arm'].end) < 0.01, String(ideal.joints['arm'].end));
		// On 5 V behind 4 ohms: its stall current is 5 V over its 7.385 ohms and those 4, some 0.44 A, where the ideal 5 V would give
		// 0.68; its VCC falls to some 3.25 V.
		const behind = lift(100, 5, 4, true);
		const supplied = behind.boards['pcb'].currents?.supplies?.['J1'] as { amps: number };
		assert.ok(Math.abs(supplied.amps - 5 / (figures.ohms + 4)) < 0.01, String(supplied.amps));
		// That sag takes its torque: on 5 V behind 4 ohms it cannot lift the 500 g arm the ideal 5 V lifts.
		assert.ok(lift(500, 5, 4).joints['arm'].end > 0);
	});
});
