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
import { BASEHALF_WORLD_RUN_NOT_MODELLED, BASEHALF_WORLD_RUN_NOT_MODELLED_TRAILS, IBaseHalfWorldRunBoard, IBaseHalfWorldRunner, IBaseHalfWorldRunRequest, runBaseHalfWorld as runWorld, startBaseHalfWorldRun as startRun } from '../../common/basehalfWorldRun.js';
import { circuitOf, playedChip } from '../common/basehalfBoardTestPlayed.js';
import { assertBox, assertNear, assertPath, layersOf, TRAIL_WITHIN } from './basehalfWorldTestPhysics.js';

/**
 * The trail a point of an object leaves while a world runs
 * (docs/specs/world-running.md, "Trails", criteria 18 and 19): a nozzle on
 * three steppers and an extruder, a pen, and an arm on a hinge, their boards
 * played by a script.
 */
suite('BaseHalf boards: the trail a point of an object leaves while a joint feeds (D185, D193)', function () {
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

	/**
	 * Firmware played by a script: moves of the four axes, each a count of microsteps, signed, by the rule of Bresenham, one tick
	 * every 100 microseconds on the axis that steps most.
	 */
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
	/** A nozzle at the joints x, y, and z, its tip 30 mm below its origin, on 80 steps a millimetre of x and y and 400 of z, and an extruder of 80 a millimetre. */
	const nozzleWorld = (made: string, y = 10) => world({
		world: 1,
		parameters: { x: { value: 10, range: [0, 200] }, y: { value: y, range: [0, 200] }, z: { value: 0.2, range: [0, 100] }, e: 0, lift: 'z + 30' },
		objects: [{ name: 'pcb', board: 'printer.board.json' }, { name: 'nozzle', at: ['x', 'y', 'lift'], steps: [{ name: 'tip', do: 'cone', from: [0, 0, -30], to: [0, 0, -20], radius: [0.2, 3] }] }],
		drives: [{ part: 'pcb.DX', joint: 'x', per: 40 }, { part: 'pcb.DY', joint: 'y', per: 40 }, { part: 'pcb.DZ', joint: 'z', per: 8 }, { part: 'pcb.DE', joint: 'e', per: 40 }],
		trails: [{ object: 'nozzle', point: [0, 0, -30], while: made }]
	});
	// A square of 20 mm, 1600 steps a side, feeding 800 steps of filament on each; filament fed where the nozzle stands, and drawn
	// back; z lifted 0.2 mm while nothing feeds; the square again.
	const side = 20 * 80, feed = 800;
	const square = [[0, 0, 0, 40], [side, 0, 0, feed], [0, side, 0, feed], [-side, 0, 0, feed], [0, -side, 0, feed], [0, 0, 0, -40]];
	const twoLayers = [...square, [0, 0, 0.2 * 400, 0], ...square];


	test('a nozzle that feeds while it draws a square of 20 mm at two heights leaves a trail of 160 mm in two layers of 80 mm, and the travel between is none of it', () => {
		const report = runBaseHalfWorld(nozzleWorld('e'), [{ object: 'pcb', circuit: printer(), firmware }], moving(twoLayers), { for: 1.6, presses: [] });
		const square = (z: number) => [[10, 10, z], [30, 10, z], [30, 30, z], [10, 30, z], [10, 10, z]];
		const trail = report.trails!['nozzle'];
		// Each corner is cut by the micrometres its rotors are behind: 80 mm a layer, within 0.05 mm.
		assertNear(trail.length, 160, 0.1);
		assertBox(trail.box, [[10, 10, 0.2], [30, 30, 0.4]]);
		assert.deepStrictEqual(layersOf(trail).map(layer => layer.z), [0.2, 0.4]);
		layersOf(trail).forEach(layer => {
			assertNear(layer.length, 80, 0.05);
			assertBox(layer.box, [[10, 10], [30, 30]]);
		});
		assert.strictEqual(trail.path.within, 0.05);
		assertPath(trail.path.polylines, [square(0.2), square(0.4)]);
		assertNear(report.joints['z'].end, 0.4, 1e-4);
		assertNear(report.joints['e'].end, 80, 1e-4);
		assert.strictEqual(report.ok, true);
		assert.strictEqual(report.notModelled, `${BASEHALF_WORLD_RUN_NOT_MODELLED} ${BASEHALF_WORLD_RUN_NOT_MODELLED_TRAILS}`);
		// A square turned by 45 degrees: the steps of x and y in turn are smoothed out, and each side is its diagonal.
		const diamond = [[0, 0, 0, 40], [side, side, 0, feed], [side, -side, 0, feed], [-side, -side, 0, feed], [-side, side, 0, feed]];
		const turned = runBaseHalfWorld(nozzleWorld('e', 40), [{ object: 'pcb', circuit: printer(), firmware }], moving(diamond), { for: 0.8, presses: [] });
		assertNear(turned.trails!['nozzle'].length, 4 * Math.hypot(20, 20), 0.1);
		assertBox(turned.trails!['nozzle'].box, [[10, 20, 0.2], [50, 60, 0.2]]);
		assert.strictEqual(turned.ok, true);
	});

	test('a trail made while a condition holds: a pen draws while it is down, and not while it is lifted', () => {
		// x on one driver, the pen on another: down on the paper at 0, lifted to 5. The pen is down within 0.05 mm of the paper: its
		// rotor stands within micrometres of where its steps put it, and a condition of exactly 0 would hang on them.
		const moves = [[side, 0, 0, 0], [0, 0, 0, 400], [-side / 2, 0, 0, 0], [0, 0, 0, -400], [0, side / 2, 0, 0]];
		const pen = world({
			world: 1,
			parameters: { x: { value: 0, range: [0, 100] }, y: { value: 0, range: [0, 100] }, pen: { value: 0, range: [0, 10] } },
			objects: [{ name: 'pcb', board: 'plotter.board.json' }, { name: 'holder', at: ['x', 'y', 'pen'], steps: [{ name: 'body', do: 'cylinder', from: [0, 0, 0], to: [0, 0, 40], radius: 5 }] }],
			drives: [{ part: 'pcb.DX', joint: 'x', per: 40 }, { part: 'pcb.DY', joint: 'y', per: 40 }, { part: 'pcb.DE', joint: 'pen', per: 40 }],
			trails: [{ object: 'holder', while: 'pen <= 0.05' }]
		});
		const report = runBaseHalfWorld(pen, [{ object: 'pcb', circuit: printer(), firmware }], moving(moves), { for: 1, presses: [] });
		const trail = report.trails!['holder'];
		assertNear(trail.length, 30, 0.05);
		assertBox(trail.box, [[0, 0, 0], [20, 10, 0]]);
		assert.deepStrictEqual(layersOf(trail).map(layer => layer.z), [0]);
		assertPath(trail.path.polylines, [[[0, 0, 0], [20, 0, 0]], [[10, 0, 0], [10, 10, 0]]]);
	});

	test('a point of an arm on a hinge leaves an arc where the placement puts it, its layer one of no height', () => {
		const arm = world({
			world: 1,
			parameters: { a: { value: 0, range: [0, 90] } },
			objects: [{ name: 'pcb', board: 'arm.board.json' }, { name: 'arm', turn: { around: 'z', at: [0, 0, 0], angle: 'a' }, steps: [{ name: 'bar', do: 'box', from: [0, -2, 0], to: [50, 2, 2] }] }],
			drives: [{ part: 'pcb.DE', joint: 'a', per: 360 }],
			trails: [{ object: 'arm', point: [50, 0, 0], while: 'a >= 0' }]
		});
		// A quarter of a turn, 800 sixteenths.
		const report = runBaseHalfWorld(arm, [{ object: 'pcb', circuit: printer(), firmware }], moving([[0, 0, 0, 800]]), { for: 0.2, presses: [] });
		const trail = report.trails!['arm'];
		// A quarter of a circle of 50 mm, kept as chords within 0.05 mm of it: some 0.03 mm short of 78.54 mm.
		assert.ok(trail.length < 25 * Math.PI && trail.length > 25 * Math.PI - 0.05, String(trail.length));
		assert.deepStrictEqual(trail.box, [[0, 0, 0], [50, 50, 0]]);
		const points = trail.path.polylines[0];
		assert.deepStrictEqual([points[0], points[points.length - 1]], [[50, 0, 0], [0, 50, 0]]);
		// The rule halves the arc until each piece is within 0.05 mm of it: 32 pieces of 2.8 degrees.
		assert.strictEqual(points.length, 33);
		for (const [x, y] of points) {
			assert.ok(Math.abs(Math.hypot(x, y) - 50) < 0.002, `${x}, ${y}`);
		}
	});

	test('the runner gives a trail\'s path so far while it is made, and reports the same advanced in one piece or in many', () => {
		const once = runBaseHalfWorld(nozzleWorld('e'), [{ object: 'pcb', circuit: printer(), firmware }], moving(twoLayers), { for: 1.6, presses: [] });
		const runner = startBaseHalfWorldRun(nozzleWorld('e'), [{ object: 'pcb', circuit: printer(), firmware }], moving(twoLayers));
		assert.deepStrictEqual([runner.trails, runner.trail('nozzle'), runner.trail('none')], [['nozzle'], { making: false, polylines: [], length: 0 }, undefined]);
		runner.advance(0.1);
		// Within the first side: being made, from the corner.
		const early = runner.trail('nozzle')!;
		assert.deepStrictEqual([early.making, early.polylines.length, early.polylines[0][0].map(value => Number(value.toFixed(9)))], [true, 1, [10, 10, 0.2]]);
		assert.ok(early.length > 5 && early.length < 20, String(early.length));
		let seed = 3;
		while (runner.time < 1.6) {
			seed = (seed * 48271) % 2147483647;
			runner.advance(Math.min(1.6, runner.time + Math.max(1e-6, (seed % 23000) / 1e6)));
			runner.trail('nozzle');
		}
		assert.deepStrictEqual(runner.trail('nozzle')!.polylines.length, 2);
		const { boards, findings, notes, notModelled, ...rest } = runner.report();
		assert.strictEqual(JSON.stringify({ ...rest, boards, findings, ...notes ? { notes } : {}, notModelled }), JSON.stringify(once));
		assert.strictEqual(JSON.stringify(runBaseHalfWorld(nozzleWorld('e'), [{ object: 'pcb', circuit: printer(), firmware }], moving(twoLayers), { for: 1.6, presses: [] })), JSON.stringify(once));
	});

	test('the runner gives what a trail grew by from a point on: the points kept for good, at most as many as asked, and the stretch being made, which make the report\'s path (D189)', () => {
		// The square at two heights, and then a line of 5,120 steps, 64 mm.
		const long = [...twoLayers, [0, 0, 0.2 * 400, 0], [0, 0, 0, 40], [side * 3.2, 0, 0, feed * 3], [0, 0, 0, -40]];
		const runner = startBaseHalfWorldRun(nozzleWorld('e'), [{ object: 'pcb', circuit: printer(), firmware }], moving(long));
		assert.deepStrictEqual([runner.trailGrown('nozzle', 0, 10), runner.trailGrown('none', 0, 10)], [{ points: [], begins: [], kept: 0, open: [], opens: false }, undefined]);
		const told: (readonly number[])[][] = [];
		const round = (point: readonly number[]) => point.map(value => Math.round(value * 1000) / 1000 + 0);
		let kept = 0, most = 0, standing = 0, seed = 7;
		while (runner.time < 2.6) {
			seed = (seed * 48271) % 2147483647;
			runner.advance(Math.min(2.6, runner.time + Math.max(1e-5, (seed % 9000) / 1e6)));
			// Three points at most at a time: the rest come with the next tellings.
			const grown = runner.trailGrown('nozzle', kept, 3)!;
			assert.ok(grown.points.length <= 3 && grown.kept >= kept + grown.points.length);
			grown.points.forEach((point, index) => {
				if (grown.begins[index]) {
					told.push([]);
				}
				told[told.length - 1].push(round(point));
			});
			kept += grown.points.length;
			most = Math.max(most, grown.points.length);
			// Where every point kept for good is told, the stretch being made goes on from the last point kept of its polyline,
			// which begins it where no point of it is kept for good yet, to where the stretch is now; each of its points is a
			// point of the way, on a side of the square or on the line.
			if (kept === grown.kept && grown.open.length > 0) {
				standing++;
				const now = runner.trail('nozzle')!.polylines.map(polyline => polyline.map(round));
				const open = grown.open.map(round);
				const polyline = now[now.length - 1];
				assert.deepStrictEqual([now.length, open[0], open.at(-1)], [told.length + (grown.opens ? 1 : 0), polyline[grown.opens ? 0 : told[told.length - 1].length], polyline.at(-1)]);
				assert.ok(open.every(([x, y]) => [x, y].some(value => Math.abs(value - 10) <= TRAIL_WITHIN || Math.abs(value - 30) <= TRAIL_WITHIN)), JSON.stringify(open));
			}
		}
		const rest = runner.trailGrown('nozzle', kept, 1000)!;
		rest.points.forEach((point, index) => {
			if (rest.begins[index]) {
				told.push([]);
			}
			told[told.length - 1].push(round(point));
		});
		const square = (z: number) => [[10, 10, z], [30, 10, z], [30, 30, z], [10, 30, z], [10, 10, z]];
		// Every point told once, in its polyline: the squares, and the line, each point of it on it.
		assertPath(told, [square(0.2), square(0.4), [[10, 10, 0.6], [74, 10, 0.6]]]);
		assert.deepStrictEqual([most, standing > 50, rest.open, runner.report().trails!['nozzle'].path.polylines], [3, true, [], told]);
	});

	test('trails read from a world file, with where their object stands as the file writes it, and each wrong one is an error at its place', () => {
		const base = { world: 1, parameters: { x: { value: 0, range: [0, 10] }, e: 0, pen: 0 }, objects: [{ name: 'pcb', board: 'a.board.json' }, { name: 'nozzle', at: ['x', 2, 'x / 2'], rotate: [0, 0, 90], turn: [{ around: 'z', at: [1, 0, 0], angle: 'x * 3' }, { around: [0, 1, 1], angle: 10 }], steps: [{ name: 'tip', do: 'box', from: [0, 0, 0], to: [1, 1, 1] }] }] };
		const read = (trails: unknown) => readBaseHalfWorld(JSON.stringify({ ...base, trails }));
		const trail = read([{ object: 'nozzle', point: [0, 0, -2], while: 'e' }]).world?.trails;
		assert.deepStrictEqual(trail?.map(each => ({ ...each, line: 0 })), [{
			line: 0, path: 'trails[0]', object: 'nozzle', point: [0, 0, -2], while: { is: 'joint', joint: 'e' },
			placement: { at: ['x', 2, 'x / 2'], rotate: [0, 0, 90], turns: [{ at: [1, 0, 0], axis: [0, 0, 1], angle: 'x * 3' }, { at: [0, 0, 0], axis: [0, 1, 1], angle: 10 }] }
		}]);
		assert.deepStrictEqual(read([{ object: 'nozzle', while: 'pen <= 1' }]).world?.trails?.map(each => [each.point, each.while]), [[[0, 0, 0], { is: 'condition', condition: 'pen <= 1' }]]);
		const error = (trails: unknown) => read(trails).errors?.map(each => `${each.path}: ${each.message}`);
		assert.deepStrictEqual([
			error([{ object: 'pump', while: 'e' }]),
			error([{ object: 'nozzle', while: 'e' }, { object: 'nozzle', while: 'pen <= 1' }]),
			error([{ object: 'nozzle', while: 'feed' }]),
			error([{ object: 'nozzle', while: 'q < 1' }]),
			error([{ object: 'nozzle', point: [0, 0], while: 'e' }]),
			error([{ object: 'nozzle', while: 'e', width: 0.4 }]),
			error({ object: 'nozzle' })
		], [
			['trails[0].object: "object" names the object of the world whose point leaves the trail: a nozzle, a pen.'],
			// An object may make several trails, each but one with a name of its own (D190).
			['trails[1].object: A trail before this one is named "nozzle", the name the report gives a trail of "nozzle" without a "name" of its own: an object may make several trails, each but one with a "name", as { "name": "print", "object": "nozzle", … }.'],
			['trails[0].while: "while" names a joint of this file, for a trail made while it moves forward, as "e", or is a condition of the joints, for one made while it holds, as "pen <= 1"; the file\'s parameters are "x", "e", "pen".'],
			['trails[0].while: "q < 1" cannot be worked out: no parameter is named "q".'],
			['trails[0].point: "point" is a list of 3 numbers.'],
			['trails[0].width: "width" is not a field here. The fields are "object", "point", "while", "color", "on", "name".'],
			['trails: "trails" is a list, such as [{ "object": "nozzle", "point": [0, 0, -30], "while": "e" }].']
		]);
	});
});
