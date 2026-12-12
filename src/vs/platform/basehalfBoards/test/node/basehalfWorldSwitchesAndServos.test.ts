/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfWorld } from '../../../basehalfWorlds/common/basehalfWorldFormat.js';
import { readBaseHalfWorldHand } from '../../../basehalfWorlds/common/basehalfWorldHand.js';
import { IBaseHalfWorldPhysicsEngine } from '../../../basehalfWorlds/common/basehalfWorldPhysicsEngine.js';
import { readBaseHalfWorld } from '../../../basehalfWorlds/common/basehalfWorldReader.js';
import { loadBaseHalfWorldPhysics } from '../../../basehalfWorlds/node/basehalfWorldPhysicsLoader.js';
import { baseHalfBoardServoBand, baseHalfBoardServoFigures } from '../../common/basehalfBoardActuators.js';
import { BaseHalfBoardModel } from '../../common/basehalfBoardCircuit.js';
import { BaseHalfBoardChipMaker } from '../../common/basehalfBoardRun.js';
import { IBaseHalfWorldRunReport, runBaseHalfWorld } from '../../common/basehalfWorldRun.js';
import { circuitOf, playedChip } from '../common/basehalfBoardTestPlayed.js';
import { meshesOfBoxes } from './basehalfWorldTestPhysics.js';

/**
 * A switch closed at rest that a touch presses, and a servo's dead band of
 * its error (docs/specs/world-running.md, criteria 61 and 62, D214), with
 * chips played by a script and bodies of boxes.
 */
suite('BaseHalf boards: a touch presses a switch closed at rest open, and a servo stops within its dead band of its error (D214)', function () {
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
	const firmware = new Uint8Array(2);
	const supply: [BaseHalfBoardModel, Record<string, string>] = [{ is: 'supply', volts: new Map([['L', 5], ['GND', 0]]) }, { L: '5V', GND: 'GND' }];

	/** Firmware played: its pin of the switch held up by its own pull-up, read each millisecond, and the moments it read it change. */
	const reading = (changes: [number, boolean][]): BaseHalfBoardChipMaker => playedChip(['PD2'], 1000, (cycle, io) => {
		if (cycle === 0) {
			changes.length = 0;
			io.set('PD2', 'pullup');
		}
		const high = io.read('PD2');
		if (changes.length === 0 || changes[changes.length - 1][1] !== high) {
			changes.push([cycle / 1_000_000, high]);
		}
	});
	/** A pad that stands, a board whose switch is closed at rest, from its pin to the ground, and a knob a hand turns. */
	const pad = (sense: object) => {
		const objects = [
			{ name: 'pad', steps: [{ name: 'body', do: 'box', from: [-10, -10, 0], to: [10, 10, 5] }] },
			{ name: 'pcb', board: 'pad.board.json', at: [50, 0, 0] }
		];
		return {
			world: world({ world: 1, parameters: { knob: 0 }, objects, senses: [{ part: 'pcb.SW1', ...sense }] }),
			meshes: meshesOfBoxes(objects),
			circuit: circuitOf({ J1: supply, U1: [{ is: 'chip', chip: 'atmega328p', clock: 1_000_000, firmware: undefined }, { VCC: '5V', GND: 'GND', PD2: 'SW' }], SW1: [{ is: 'button', normally: 'closed' }, { 1: 'SW', 2: 'GND' }] })
		};
	};

	test('a touch presses a switch closed at rest as a finger does: its contact opens while a body presses its lever, and closes when the body lets go (criterion 61)', () => {
		const { world: touched, meshes, circuit } = pad({ touch: 'pad', force: 0.5 });
		const hand = readBaseHalfWorldHand([{ at: 0.1, push: 'pad', force: [0, 0, -2], for: 0.2 }], 0.5, touched);
		assert.strictEqual(hand.problem, undefined);
		const changes: [number, boolean][] = [];
		const report = runBaseHalfWorld(touched, [{ object: 'pcb', circuit, firmware }], reading(changes), { engine, meshes }, { for: 0.5, presses: [] }, { hand: hand.hand });
		// Closed at rest until the push, open while the pad is pushed with 2 N, above the switch's 0.5 N, and closed again after.
		const switched = report.senses!['pcb.SW1'] as { readonly closed: readonly (readonly [number, number])[]; readonly times: number };
		assert.deepStrictEqual([switched.closed, switched.times], [[[0, 0.101], [0.301, 0.5]], 2]);
		// The firmware reads its pin low while the contact is closed, and high, by its pull-up, while it is open.
		assert.deepStrictEqual(changes.map(([at, high]) => [Math.round(at * 1000) / 1000, high]), [[0, false], [0.102, true], [0.302, false]]);
		assert.deepStrictEqual([report.ok, report.findings], [true, []]);
	});

	test('a condition of the joints is when the contact is closed, whatever the switch\'s "normally": closed while it holds (criterion 61)', () => {
		const { world: conditioned, meshes, circuit } = pad({ closed: 'knob < 5' });
		const hand = readBaseHalfWorldHand([{ at: 0.1, move: 'knob', to: 10, in: 0.2 }], 0.5, conditioned);
		assert.strictEqual(hand.problem, undefined);
		const changes: [number, boolean][] = [];
		const report = runBaseHalfWorld(conditioned, [{ object: 'pcb', circuit, firmware }], reading(changes), { engine, meshes }, { for: 0.5, presses: [] }, { hand: hand.hand });
		const switched = report.senses!['pcb.SW1'] as { readonly closed: readonly (readonly [number, number])[] };
		// The knob passes 5 at half its path, 0.2 s: closed from the start to there, open after it.
		assert.strictEqual(switched.closed.length, 1);
		assert.ok(switched.closed[0][0] === 0 && Math.abs(switched.closed[0][1] - 0.2) < 0.003, JSON.stringify(switched.closed));
		assert.deepStrictEqual(changes.map(([, high]) => high), [false, true]);
	});

	/**
	 * A servo of the pan-tilt's calibration, 1000 to 2000 microseconds for 180 degrees, so its dead band of 10 microseconds is 1.8
	 * degrees, turning an arm of 60 mm about z, where gravity does not load it, or about y, where it does; its pulses every 20 ms with
	 * the widths a script gives, to a half microsecond as a timer makes them.
	 */
	const servoRun = (around: 'z' | 'y', width: (at: number) => number, time: number, grams = 60): IBaseHalfWorldRunReport => {
		const objects = [
			{ name: 'frame', steps: [{ name: 'foot', do: 'box', from: [-300, -300, -320], to: [300, 300, -310] }] },
			{ name: 'horn', mass: grams, turn: { around, at: [0, 0, 0], angle: 'arm' }, steps: [{ name: 'bar', do: 'box', from: [0, -5, 0], to: [60, 5, 4] }] },
			{ name: 'pcb', board: 'arm.board.json', at: [100, 0, -300] }
		];
		const arm = world({ world: 1, parameters: { arm: { value: 0, range: [-90, 90] } }, objects, drives: [{ part: 'pcb.S1', joint: 'arm', per: 360 }] });
		const circuit = circuitOf({ J1: supply, U1: [{ is: 'chip', chip: 'atmega328p', clock: 16_000_000, firmware: undefined }, { VCC: '5V', GND: 'GND', PB1: 'SIG' }], S1: [{ is: 'servo', pulse: [1000, 2000] }, { SIG: 'SIG', VCC: '5V', GND: 'GND' }] });
		const pulses = playedChip(['PB1'], 8, (cycle, io) => {
			const at = cycle / 16e6;
			const frame = Math.floor(at / 0.02);
			io.set('PB1', (at - frame * 0.02) * 1e6 < Math.round(width(frame * 0.02) * 2) / 2 ? 'high' : 'low');
		});
		return runBaseHalfWorld(arm, [{ object: 'pcb', circuit, firmware }], pulses, { engine, meshes: meshesOfBoxes(objects) }, { for: time, presses: [] }, { every: 0.005 });
	};
	/** Where a width puts the arm: 1500 microseconds is the middle of the travel, the arm's 0. */
	const angleOf = (width: number) => (width - 1500) / 1000 * 180;
	const band = baseHalfBoardServoBand({ is: 'servo', pulse: [1000, 2000] });
	/**
	 * Its motor at its horn on the 5 V of the run (D236): the torque it holds there, 0.2097 N·m, and its gears' friction,
	 * 0.0248 N·m, which holds it where its loop's push, in proportion to how far beyond its band it is, does not pass it.
	 */
	const figures = baseHalfBoardServoFigures({ is: 'servo' });
	const held = figures.torqueConstant * 5 / figures.ohms;
	const stuck = 5 * figures.friction / held;

	test('a servo\'s dead band is its data sheet\'s 10 microseconds of its pulse: 1.8 degrees of a travel of 180 over 1000 microseconds, 0.97 over the 1856 of the widths unless given (criterion 62)', () => {
		assert.strictEqual(Math.round(band * 1e6) / 1e6, 1.8);
		assert.strictEqual(Math.round(baseHalfBoardServoBand({ is: 'servo' }) * 1e4) / 1e4, 0.9698);
		assert.strictEqual(baseHalfBoardServoBand({ is: 'servo', deadBand: 0 }), 0);
	});

	test('a step of a servo\'s command leaves it within its dead band of the command and what its gears\' friction holds, where it holds; a load holds it its band and its droop away (criterion 62)', () => {
		// Told 36 degrees at 0.2 s and 27 at 0.8 s, with nothing to load it.
		const free = servoRun('z', at => at < 0.2 ? 1500 : at < 0.8 ? 1700 : 1650, 1.4);
		const samples = free.joints['arm'].samples as readonly number[];
		for (const [at, told] of [[0.75, angleOf(1700)], [1.4, angleOf(1650)]]) {
			const stood = samples[Math.round(at / 0.005)];
			assert.ok(Math.abs(stood - told) <= band + stuck + 1e-3, `${stood} at ${at} s, told ${told}`);
		}
		// It came to rest within its band, its motor braking it: it moves by less than a hundredth of a degree in the last 0.25 s of each command.
		assert.ok(Math.abs(samples[150] - samples[100]) < 0.01 && Math.abs(samples[280] - samples[230]) < 0.01, JSON.stringify([samples[100], samples[150], samples[230], samples[280]]));
		// An arm of 60 g whose centre is 30 mm out, about y, which gravity loads with 0.0177 N·m: its gears' friction holds it where it
		// stands. One of 200 g, 0.0589 N·m: the servo holds it its band and the droop of its loop away from where it is told, 5 degrees
		// times the load, less or more by its friction, over the torque it holds: where it falls to rest between 0.81 and 2.20 degrees
		// beyond its band, its push and the load differ by less than its friction.
		assert.ok(Math.abs(servoRun('y', () => 1500, 0.6).joints['arm'].end) < 0.01);
		const loaded = Math.abs(servoRun('y', () => 1500, 0.6, 200).joints['arm'].end);
		const load = 0.200 * 9.81 * 0.030;
		assert.ok(loaded > band + 5 * (load - figures.friction) / held - 0.05 && loaded < band + 5 * (load + figures.friction) / held + 0.05, String(loaded));
	});

	test('a slow ramp of commands is followed at each pulse, a band behind, with no jump by the band (criterion 62)', () => {
		// 16 degrees a second, 0.32 degrees a pulse, from 0.1 s: before D214 the arm stood until the commands had gathered more than 4
		// microseconds, 0.72 degrees, and then jumped, a degree every 60 ms.
		const rate = 16 / 180 * 1000;
		const ramp = servoRun('z', at => 1500 + rate * Math.max(0, at - 0.1), 1);
		const moves = ramp.joints['arm'].moves as readonly { readonly from: number; readonly to: number }[];
		assert.strictEqual(moves.length, 1, JSON.stringify(moves));
		const samples = ramp.joints['arm'].samples as readonly number[];
		// From 0.3 s on, it is behind its command by its band and what its loop needs to move at 16 degrees a second, and never by more
		// than a pulse's step beyond that; and it moves in every 20 ms.
		for (let index = 60; index < samples.length; index++) {
			const at = index * 0.005;
			const told = angleOf(1500 + rate * Math.floor(at / 0.02) * 0.02 - rate * 0.1);
			assert.ok(told - samples[index] > 0 && told - samples[index] < band + 1, `${samples[index]} at ${at} s, told ${told}`);
			if (index >= 64) {
				assert.ok(samples[index] - samples[index - 4] > 0.05, `${samples[index - 4]} to ${samples[index]} at ${at} s`);
			}
		}
	});

	test('a command that jitters by the microseconds of a chip\'s timing, within the band, moves nothing, and a servo at rest within its band draws only its electronics\' current (criterion 62)', () => {
		// The middle, and 2 microseconds more at every other pulse.
		const jitter = servoRun('z', at => 1500 + (Math.round(at / 0.02) % 2) * 2, 0.6);
		assert.ok(jitter.joints['arm'].travel < 1e-6, String(jitter.joints['arm'].travel));
		// Its electronics' 5 mA from the start, and nothing for its motor (D236).
		assert.deepStrictEqual(jitter.boards['pcb'].currents?.parts?.['S1'], { amps: 0.005, at: 0 });
	});
});
