/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfWorld } from '../../../basehalfWorlds/common/basehalfWorldFormat.js';
import { IBaseHalfWorldPhysicsMesh } from '../../../basehalfWorlds/common/basehalfWorldPhysics.js';
import { IBaseHalfWorldPhysicsEngine } from '../../../basehalfWorlds/common/basehalfWorldPhysicsEngine.js';
import { readBaseHalfWorld } from '../../../basehalfWorlds/common/basehalfWorldReader.js';
import { loadBaseHalfWorldPhysics } from '../../../basehalfWorlds/node/basehalfWorldPhysicsLoader.js';
import { BaseHalfBoardChipMaker } from '../../common/basehalfBoardRun.js';
import { IBaseHalfWorldRunner, startBaseHalfWorldRun } from '../../common/basehalfWorldRun.js';

/**
 * A person's hand that takes a body of a running world and pulls it
 * (docs/specs/world-running.md, "A run in the world view", D217; criteria 65
 * to 67): a light box follows the hand and rests where it is pulled to, a
 * block heavier than the hand's 40 N lifts stays on the floor, a lid that a
 * slider held follows the hand and falls when the hand lets go, and what
 * stands is not taken.
 */
suite('BaseHalf boards: a hand pulls a body of a running world (D217)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let engine: IBaseHalfWorldPhysicsEngine;
	suiteSetup(async () => {
		engine = await loadBaseHalfWorldPhysics();
	});

	/** The triangles of a box from one corner to the other, in millimetres, facing out. */
	function boxMesh(from: readonly [number, number, number], to: readonly [number, number, number]): IBaseHalfWorldPhysicsMesh {
		const [x0, y0, z0] = from, [x1, y1, z1] = to;
		const corners = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
		const triangles = [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7];
		return { positions: new Float32Array(corners.flat()), triangles: new Uint32Array(triangles) };
	}

	/**
	 * A floor; a box of 100 g and a block of 20 kg that lie loose on it; and a
	 * lid of 17 g on a hinge along y, 60 mm deep, that no drive moves and
	 * that hangs down at 90 degrees where nothing holds it.
	 */
	function start(): IBaseHalfWorldRunner {
		const reading = readBaseHalfWorld(JSON.stringify({
			world: 1,
			parameters: { open: { value: 0, range: [-90, 90] } },
			objects: [
				{ name: 'floor', steps: [{ name: 'slab', do: 'box', from: [-400, -200, -10], to: [150, 200, 0] }] },
				{ name: 'box', moves: 'free', mass: 100, steps: [{ name: 'body', do: 'box', from: [-20, -20, 0], to: [20, 20, 40] }] },
				{ name: 'block', moves: 'free', mass: 20000, steps: [{ name: 'body', do: 'box', from: [-360, -60, 0], to: [-240, 60, 120] }] },
				{ name: 'post', steps: [{ name: 'body', do: 'box', from: [190, -30, -10], to: [200, 30, 14] }] },
				{ name: 'lid', density: 1.2, turn: { around: 'y', at: [200, 0, 12], angle: 'open' }, steps: [{ name: 'leaf', do: 'box', from: [202, -30, 10], to: [262, 30, 14] }] }
			]
		}));
		assert.deepStrictEqual(reading.errors, undefined);
		const world: IBaseHalfWorld = reading.world!;
		const meshes = new Map(Object.entries({
			floor: boxMesh([-400, -200, -10], [150, 200, 0]), box: boxMesh([-20, -20, 0], [20, 20, 40]), block: boxMesh([-360, -60, 0], [-240, 60, 120]),
			post: boxMesh([190, -30, -10], [200, 30, 14]), lid: boxMesh([202, -30, 10], [262, 30, 14])
		}));
		const noChip: BaseHalfBoardChipMaker = () => { throw new Error('No chip runs here.'); };
		return startBaseHalfWorldRun(world, [], noChip, { engine, meshes });
	}

	/** Where a point of an object is now, the point as the world stood at the start. */
	function pointOf(runner: IBaseHalfWorldRunner, object: string, point: readonly [number, number, number]): [number, number, number] {
		const at = runner.moving.indexOf(object) * 12;
		const pose = runner.poses();
		return [0, 1, 2].map(row => pose[at + row * 4] * point[0] + pose[at + row * 4 + 1] * point[1] + pose[at + row * 4 + 2] * point[2] + pose[at + row * 4 + 3]) as [number, number, number];
	}

	const apart = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

	/** Over so many seconds from now, each hundredth: how far at most a point of an object is from a place, and how far its mean place is from it. */
	function heldAt(runner: IBaseHalfWorldRunner, from: number, seconds: number, object: string, point: readonly [number, number, number], place: readonly [number, number, number]): { furthest: number; mean: number } {
		let furthest = 0;
		const sum = [0, 0, 0];
		const count = Math.round(seconds * 100);
		for (let index = 1; index <= count; index++) {
			runner.advance(from + index / 100);
			const at = pointOf(runner, object, point);
			furthest = Math.max(furthest, apart(at, place));
			at.forEach((value, axis) => sum[axis] += value);
		}
		return { furthest, mean: apart(sum.map(value => value / count), place) };
	}

	test('a box of 100 g follows the hand to where it is pulled, hangs there for as long as it is held, and falls when the hand lets go (criterion 65)', () => {
		const runner = start();
		assert.deepStrictEqual(runner.byHand, ['box', 'block', 'lid']);
		runner.advance(0.1);
		const top: [number, number, number] = [0, 0, 40];
		const to: [number, number, number] = [100, 30, 90];
		assert.strictEqual(runner.pull({ object: 'box', point: top, to }), true);
		// 40 N move 100 g over these 116 mm and stop it there in some 34 ms: 2 sqrt(d m / F). The hand holds a point and no turning, so the box hangs from it and swings as on a thread, and the swing moves the hand's spring by a few millimetres about the place.
		runner.advance(0.2);
		assert.strictEqual(runner.pullForce() !== undefined, true);
		const held = heldAt(runner, 0.2, 0.6, 'box', top, to);
		assert.ok(held.furthest < 5 && held.mean < 1.5, JSON.stringify(held));
		// What the hand gave over those 0.6 s, on the mean: no less than the box's weight, 0.98 N, and the some newtons that holding its swing takes.
		const carried = runner.pullForce()!;
		assert.ok(carried > 0.98 && carried < 6, String(carried));
		// The hand moves after it is there: the box follows.
		const on: [number, number, number] = [60, -40, 70];
		runner.pull({ object: 'box', point: top, to: on });
		runner.advance(1.0);
		const followed = heldAt(runner, 1.0, 0.6, 'box', top, on);
		assert.ok(followed.furthest < 5 && followed.mean < 1.5, JSON.stringify(followed));
		// Let go 30 mm over the floor, it falls and lies: its lowest corner on the floor again.
		runner.pull(undefined);
		runner.pullForce();
		runner.advance(3.2);
		assert.strictEqual(runner.pullForce(), undefined);
		const corners = ([[-20, -20, 0], [20, -20, 0], [20, 20, 0], [-20, 20, 0], [-20, -20, 40], [20, -20, 40], [20, 20, 40], [-20, 20, 40]] as const).map(corner => pointOf(runner, 'box', corner)[2]);
		assert.ok(Math.abs(Math.min(...corners)) < 0.2, JSON.stringify(corners));
		runner.dispose();
	});

	test('a block of 20 kg, which weighs 196 N, is not lifted by a hand\'s 40 N, and what stands is not taken (criterion 66)', () => {
		const runner = start();
		runner.advance(0.1);
		const top: [number, number, number] = [-300, 0, 120];
		const before = pointOf(runner, 'block', top);
		assert.strictEqual(runner.pull({ object: 'block', point: top, to: [-300, 0, 220] }), true);
		runner.advance(0.6);
		const after = pointOf(runner, 'block', top);
		assert.ok(apart(before, after) < 0.05, JSON.stringify([before, after]));
		// The hand gave its most all the while.
		assert.ok(Math.abs(runner.pullForce()! - 40) < 0.01);
		// The floor and the post stand, a name is no object, and a place that is no place is none.
		assert.deepStrictEqual([
			runner.pull({ object: 'floor', point: [0, 0, 0], to: [0, 0, 50] }),
			runner.pull({ object: 'post', point: [195, 0, 14], to: [195, 0, 50] }),
			runner.pull({ object: 'nothing', point: [0, 0, 0], to: [0, 0, 50] }),
			runner.pull({ object: 'box', point: [0, 0, 40], to: [0, 0, Number.NaN] })
		], [false, false, false, false]);
		// None of them holds the box, which lies where it lay.
		runner.advance(0.8);
		assert.ok(apart(pointOf(runner, 'box', [0, 0, 40]), [0, 0, 40]) < 0.2);
		runner.dispose();
	});

	test('a lid that a slider held level follows the hand that takes its edge, and hangs down once the hand lets go (criterion 67)', () => {
		const runner = start();
		// A person sets it level with its slider, which holds it there against its weight.
		runner.set(new Map([['open', 0]]));
		runner.advance(0.3);
		assert.ok(Math.abs(runner.values().get('open')!) < 2, String(runner.values().get('open')));
		// The hand takes the middle of its far edge and lifts it to where that edge is with the lid 45 degrees up.
		const edge: [number, number, number] = [262, 0, 12];
		const reach = 62 * Math.SQRT1_2;
		assert.strictEqual(runner.pull({ object: 'lid', point: edge, to: [200 + reach, 0, 12 + reach] }), true);
		runner.advance(0.8);
		assert.ok(Math.abs(Math.abs(runner.values().get('open')!) - 45) < 1, String(runner.values().get('open')));
		const lifted = pointOf(runner, 'lid', edge);
		assert.ok(lifted[2] > 50 && apart(lifted, [200 + reach, 0, 12 + reach]) < 1, JSON.stringify(lifted));
		// Let go: neither the hand nor the slider holds it, and it hangs down against the post.
		runner.pull(undefined);
		runner.advance(2.3);
		assert.ok(pointOf(runner, 'lid', edge)[2] < -20, JSON.stringify(pointOf(runner, 'lid', edge)));
		runner.dispose();
	});
});
