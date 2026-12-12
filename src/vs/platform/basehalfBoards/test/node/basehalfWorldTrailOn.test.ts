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
import { BaseHalfBoardModel, IBaseHalfBoardCircuit } from '../../common/basehalfBoardCircuit.js';
import { BaseHalfBoardChipMaker } from '../../common/basehalfBoardRun.js';
import { IBaseHalfWorldRunBoard, IBaseHalfWorldRunner, IBaseHalfWorldRunRequest, runBaseHalfWorld as runWorld, startBaseHalfWorldRun as startRun } from '../../common/basehalfWorldRun.js';
import { circuitOf, playedChip } from '../common/basehalfBoardTestPlayed.js';
import { assertNear, assertPath, assertTrail, layersOf, TRAIL_WITHIN } from './basehalfWorldTestPhysics.js';

/**
 * Trails made on an object that moves, several to an object, a feed's
 * stretch whatever the time between its steps, and layers that keep their
 * length (docs/specs/world-running.md, "Trails", criteria 33 to 36, D190):
 * a nozzle on three steppers and an extruder, its board played by a script.
 */
suite('BaseHalf boards: a trail made on an object that moves, at any speed of its feed (D190, D193)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let engine: IBaseHalfWorldPhysicsEngine;
	suiteSetup(async () => {
		engine = await loadBaseHalfWorldPhysics();
	});
	/** The worlds here have no body that the run moves: their joints turn their steppers' rotors, and their points go where their placements put them (D193). */
	const runBaseHalfWorld = (world: IBaseHalfWorld, boards: readonly IBaseHalfWorldRunBoard[], makeChip: BaseHalfBoardChipMaker, request: IBaseHalfWorldRunRequest) => runWorld(world, boards, makeChip, { engine, meshes: new Map() }, request);
	const started: IBaseHalfWorldRunner[] = [];
	teardown(() => started.splice(0).forEach(runner => runner.dispose()));
	const startBaseHalfWorldRun = (world: IBaseHalfWorld, boards: readonly IBaseHalfWorldRunBoard[], makeChip: BaseHalfBoardChipMaker) => {
		const runner = startRun(world, boards, makeChip, { engine, meshes: new Map() });
		started.push(runner);
		return runner;
	};

	const chip: BaseHalfBoardModel = { is: 'chip', chip: 'atmega328p', clock: 1_000_000, firmware: undefined };
	const firmware = new Uint8Array(2);
	/** Four step drivers at a sixteenth, by the chip's pins of their STEP and DIR. */
	const axes: Readonly<Record<string, readonly [string, string]>> = { X: ['PD2', 'PD5'], Y: ['PD3', 'PD6'], Z: ['PD4', 'PD7'], E: ['PB0', 'PB1'] };
	const printer = (): IBaseHalfBoardCircuit => {
		const pins: Record<string, string> = { VCC: '5V', GND: 'GND' };
		const parts: Record<string, [BaseHalfBoardModel, Record<string, string>]> = { J1: [{ is: 'supply', volts: new Map([['V', 12], ['L', 5], ['GND', 0]]) }, { V: '12V', L: '5V', GND: 'GND' }] };
		for (const [axis, [step, dir]] of Object.entries(axes)) {
			pins[step] = `${axis}STEP`;
			pins[dir] = `${axis}DIR`;
			parts[`D${axis}`] = [{ is: 'stepper', microsteps: 16 }, { STEP: `${axis}STEP`, DIR: `${axis}DIR`, VM: '12V', GND: 'GND' }];
		}
		return circuitOf({ ...parts, U1: [chip, pins] });
	};

	/** Moves of the four axes, each a count of microsteps, signed, by the rule of Bresenham from 0: a tick every 100 microseconds on the axis that steps most. */
	const moving = (moves: readonly (readonly number[])[]): BaseHalfBoardChipMaker => {
		let move = 0, done = 0, high = false;
		let sums = [0, 0, 0, 0];
		return playedChip(Object.values(axes).flat(), 50, (cycle, io) => {
			if (cycle === 0) {
				move = done = 0;
				high = false;
				sums = [0, 0, 0, 0];
			}
			if (high) {
				Object.values(axes).forEach(([step]) => io.set(step, 'low'));
				high = false;
				return;
			}
			const now = moves[move];
			if (!now) {
				return;
			}
			const most = Math.max(...now.map(Math.abs));
			Object.values(axes).forEach(([step, dir], index) => {
				io.set(dir, now[index] >= 0 ? 'high' : 'low');
				sums[index] += Math.abs(now[index]);
				if (sums[index] >= most) {
					sums[index] -= most;
					io.set(step, 'high');
					high = true;
				}
			});
			if (++done >= most) {
				move++;
				done = 0;
				sums = [0, 0, 0, 0];
			}
		});
	};

	const world = (json: object): IBaseHalfWorld => {
		const reading = readBaseHalfWorld(JSON.stringify(json));
		assert.deepStrictEqual(reading.errors, undefined);
		return reading.world!;
	};
	const drives = [{ part: 'pcb.DX', joint: 'x', per: 40 }, { part: 'pcb.DY', joint: 'y', per: 40 }, { part: 'pcb.DZ', joint: 'z', per: 8 }, { part: 'pcb.DE', joint: 'e', per: 40 }];
	const parameters = { x: { value: 10, range: [0, 200] }, y: { value: 10, range: [0, 200] }, z: { value: 0.2, range: [0, 100] }, e: 0 };
	/** A nozzle that moves along x and z over a bed that moves along y under it, as the trial's printer of D190: on the bed the nozzle is at (x, y, z). */
	const bedWorld = (trails: readonly object[]) => world({
		world: 1, parameters,
		objects: [
			{ name: 'pcb', board: 'printer.board.json' },
			{ name: 'bed', at: [0, '-y', 0], steps: [{ name: 'plate', do: 'box', from: [0, 0, -3], to: [200, 200, 0] }] },
			{ name: 'nozzle', at: ['x', 0, 'z'], steps: [{ name: 'tip', do: 'cone', from: [0, 0, 0], to: [0, 0, 10], radius: [0.2, 3] }] }
		],
		drives, trails
	});
	/** A nozzle at x, y, and z over a bed that stands. */
	const nozzleWorld = (made: string) => world({
		world: 1, parameters,
		objects: [{ name: 'pcb', board: 'printer.board.json' }, { name: 'nozzle', at: ['x', 'y', 'z'], steps: [{ name: 'tip', do: 'cone', from: [0, 0, 0], to: [0, 0, 10], radius: [0.2, 3] }] }],
		drives, trails: [{ object: 'nozzle', while: made }]
	});
	const side = 20 * 80;
	/** A square of 20 mm, 1600 steps a side, feeding so many steps of filament on each, after a prime of 40 where the nozzle stands, and drawn back after it; z lifted 0.2 mm while nothing feeds; and the square again. */
	const twoLayers = (feed: number) => {
		const square = [[0, 0, 0, 40], [side, 0, 0, feed], [0, side, 0, feed], [-side, 0, 0, feed], [0, -side, 0, feed], [0, 0, 0, -40]];
		return [...square, [0, 0, 0.2 * 400, 0], ...square];
	};
	const square = (z: number) => [[10, 10, z], [30, 10, z], [30, 30, z], [10, 30, z], [10, 10, z]];
	const squareReport = { length: 160, box: [[10, 10, 0.2], [30, 30, 0.4]], layers: [{ z: 0.2, length: 80, box: [[10, 10], [30, 30]] }, { z: 0.4, length: 80, box: [[10, 10], [30, 30]] }], path: { within: 0.05, polylines: [square(0.2), square(0.4)] } };

	test('a trail made on the bed is in the bed\'s coordinates: the square that the nozzle prints on the bed that moves under it, where in the world it is a line, each trail by its name', () => {
		const report = runBaseHalfWorld(bedWorld([{ name: 'print', object: 'nozzle', on: 'bed', while: 'e' }, { object: 'nozzle', while: 'e' }]), [{ object: 'pcb', circuit: printer(), firmware }], moving(twoLayers(800)), { for: 1.6, presses: [] });
		const line = (z: number) => [[10, 0, z], [30, 0, z], [10, 0, z]];
		// Each corner is cut by the micrometres its rotors are behind (D193): each layer's length within 0.05 mm.
		assert.deepStrictEqual(Object.keys(report.trails!), ['print', 'nozzle']);
		assert.deepStrictEqual([report.trails!['print'].object, report.trails!['print'].on], ['nozzle', 'bed']);
		assertTrail(report.trails!['print'], squareReport, 0.05);
		// In the world the nozzle goes along a line and back: where it turns, its rotor passes its last step and comes back by as
		// much, so each layer is longer by twice that.
		assertTrail(report.trails!['nozzle'], {
			length: 80, box: [[10, 0, 0.2], [30, 0, 0.4]],
			layers: [{ z: 0.2, length: 40, box: [[10, 0], [30, 0]] }, { z: 0.4, length: 40, box: [[10, 0], [30, 0]] }],
			path: { within: 0.05, polylines: [line(0.2), line(0.4)] }
		}, 2 * TRAIL_WITHIN);
		assert.strictEqual(report.ok, true);
		// A runner advanced in many pieces reports the same, and says each trail by its name.
		const runner = startBaseHalfWorldRun(bedWorld([{ name: 'print', object: 'nozzle', on: 'bed', while: 'e' }, { object: 'nozzle', while: 'e' }]), [{ object: 'pcb', circuit: printer(), firmware }], moving(twoLayers(800)));
		assert.deepStrictEqual(runner.trails, ['print', 'nozzle']);
		let seed = 11;
		while (runner.time < 1.6) {
			seed = (seed * 48271) % 2147483647;
			runner.advance(Math.min(1.6, runner.time + Math.max(1e-6, (seed % 17000) / 1e6)));
			runner.trail('print');
		}
		assert.deepStrictEqual([runner.trail('print')!.polylines.length, runner.trailGrown('print', 0, 3)!.points.length], [2, 3]);
		assert.strictEqual(JSON.stringify(runner.report().trails), JSON.stringify(report.trails));
	});

	test('a feed whose steps come 16 ms apart, a step\'s way of the point apart, is one stretch: the square of two layers of 80 mm, where a pause of 10 ms broke it into points', () => {
		// Ten steps of filament a side, one each 160 ticks of 100 microseconds.
		const report = runBaseHalfWorld(nozzleWorld('e'), [{ object: 'pcb', circuit: printer(), firmware }], moving(twoLayers(10)), { for: 1.6, presses: [] });
		assertTrail(report.trails!['nozzle'], squareReport, 0.05);
		// The joint's own moves end where it stands still for 10 ms: each of its steps along a side is a move of its own.
		const moves = report.joints['e'].moves as readonly unknown[];
		assert.ok(moves.length > 80, String(moves.length));
	});

	test('a travel without the feed ends a stretch at its last forward move and the next begins at the first after it; a stretch\'s second move is measured by the way after it', () => {
		// A side of 20 mm with a step of the feed each 2 mm, a travel of 5 mm, and another side: the travel and the 2 mm before
		// the second side's first step are no part of the trail.
		const travel = runBaseHalfWorld(nozzleWorld('e'), [{ object: 'pcb', circuit: printer(), firmware }], moving([[0, 0, 0, 40], [side, 0, 0, 10], [400, 0, 0, 0], [side, 0, 0, 10], [0, 0, 0, -40]]), { for: 0.5, presses: [] });
		assertPath(travel.trails!['nozzle'].path.polylines, [[[10, 10, 0.2], [30, 10, 0.2]], [[37, 10, 0.2], [55, 10, 0.2]]]);
		assertNear(travel.trails!['nozzle'].length, 38, 2 * TRAIL_WITHIN);
		// One step of the feed, a travel of 5 mm, and a side: the one step is a stretch of its own, for the way after it is short. The
		// travel begins in the millisecond of the step, at whose end the physics takes the point: the one step is a point within the way of
		// that millisecond, 0.1 mm.
		const lone = runBaseHalfWorld(nozzleWorld('e'), [{ object: 'pcb', circuit: printer(), firmware }], moving([[0, 0, 0, 1], [400, 0, 0, 0], [side, 0, 0, 800], [0, 0, 0, -40]]), { for: 0.3, presses: [] });
		const [one, line] = lone.trails!['nozzle'].path.polylines;
		assert.strictEqual(lone.trails!['nozzle'].path.polylines.length, 2);
		assert.ok(one.every(([x, y, z]) => x >= 10 && x <= 10.15 && y === 10 && z === 0.2), JSON.stringify(one));
		// The side begins at its first step of the feed, at 15.025, where the physics takes the point at the end of that step's millisecond:
		// within 0.125 mm after it.
		assert.ok(line[0][0] >= 15.025 - TRAIL_WITHIN && line[0][0] <= 15.025 + 0.125 + TRAIL_WITHIN, JSON.stringify(line));
		assertPath([line], [[line[0], [35, 10, 0.2]]]);
		assertNear(lone.trails!['nozzle'].length, 19.975, 0.125 + 0.15 + 2 * TRAIL_WITHIN);
	});

	test('a layer keeps all of its length where the way rises less than 0.05 mm after it, as the trial\'s trail made while a condition held, and the rise is in no layer', () => {
		// The square at 0.2 and at 0.4 mm, without drawing back, then a lift of 0.05 mm, through which the condition holds to 0.4475.
		const condition = 'min(e - 0.001, 0.45 - z) > 0';
		const moves = [[0, 0, 0, 40], [side, 0, 0, 800], [0, side, 0, 800], [-side, 0, 0, 800], [0, -side, 0, 800]];
		const report = runBaseHalfWorld(nozzleWorld(condition), [{ object: 'pcb', circuit: printer(), firmware }], moving([...moves, [0, 0, 80, 0], ...moves.slice(1), [0, 0, 20, 0]]), { for: 1.6, presses: [] });
		const trail = report.trails!['nozzle'];
		// Each lift begins in the millisecond of the last step of its square, where y still comes to its corner: a layer is 80 mm to the
		// way of that millisecond, 0.125 mm, and its corners.
		assert.deepStrictEqual(layersOf(trail).map(layer => layer.z), [0.2, 0.4]);
		layersOf(trail).forEach(layer => assertNear(layer.length, 80, 0.2));
		// The way is one stretch: the two squares, the lift between them, and the way up toward where the condition ends at 0.45, which a
		// trail takes its point of at each step of the physics: its last within the 0.025 mm of the lift's last millisecond.
		assertNear(trail.length, 160.2475, 0.2);
		assert.strictEqual(trail.path.polylines.length, 1);
		const last = trail.path.polylines[0].at(-1)!;
		assert.ok(Math.hypot(last[0] - 10, last[1] - 10) <= TRAIL_WITHIN && last[2] > 0.42 && last[2] < 0.45, JSON.stringify(last));
	});

	test('trails read with "on" and "name", several to an object, and each wrong one an error at its place', () => {
		const base = { world: 1, parameters: { x: { value: 0, range: [0, 10] }, e: 0 }, objects: [{ name: 'pcb', board: 'a.board.json' }, { name: 'bed', at: [0, 'x', 0], steps: [{ name: 'plate', do: 'box', from: [0, 0, 0], to: [1, 1, 1] }] }, { name: 'nozzle', steps: [{ name: 'tip', do: 'box', from: [0, 0, 0], to: [1, 1, 1] }] }] };
		const read = (trails: unknown) => readBaseHalfWorld(JSON.stringify({ ...base, trails }));
		const trails = read([{ name: 'print', object: 'nozzle', while: 'e', on: 'bed' }, { object: 'nozzle', while: 'e' }]).world?.trails;
		assert.deepStrictEqual(trails?.map(each => [each.name, each.object, each.on]), [
			['print', 'nozzle', { object: 'bed', placement: { at: [0, 'x', 0], rotate: [0, 0, 0], turns: [] } }],
			[undefined, 'nozzle', undefined]
		]);
		const error = (trails: unknown) => read(trails).errors?.map(each => `${each.path}: ${each.message}`);
		assert.deepStrictEqual([
			error([{ object: 'nozzle', while: 'e', on: 'table' }]),
			error([{ object: 'nozzle', while: 'e', on: 'nozzle' }]),
			error([{ object: 'nozzle', while: 'e', name: '2nd' }]),
			error([{ name: 'print', object: 'nozzle', while: 'e' }, { name: 'print', object: 'bed', while: 'e' }]),
			error([{ object: 'nozzle', while: 'e' }, { name: 'nozzle', object: 'bed', while: 'e' }]),
			error([{ object: 'nozzle', while: 'e' }, { object: 'nozzle', while: 'x > 1' }])
		], [
			['trails[0].on: "on" names the object of the world the trail is made on, whose own coordinates its path is in, as a bed that moves under a nozzle; the objects are "pcb", "bed", "nozzle".'],
			['trails[0].on: "nozzle" is the trail\'s own object, in which its point stands still: "on" names another object, as the bed the point moves over.'],
			['trails[0].name: The name of a trail is letters, digits, "-", and "_", and starts with a letter: the report and the view say the trail by it.'],
			['trails[1].name: The name "print" is a trail\'s before this one: no two trails have one name.'],
			['trails[1].name: The name "nozzle" is a trail\'s before this one, which is named by its object: no two trails have one name.'],
			['trails[1].object: A trail before this one is named "nozzle", the name the report gives a trail of "nozzle" without a "name" of its own: an object may make several trails, each but one with a "name", as { "name": "print", "object": "nozzle", … }.']
		]);
	});
});
