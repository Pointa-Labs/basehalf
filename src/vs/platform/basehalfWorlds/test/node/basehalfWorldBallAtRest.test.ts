/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfWorldPhysics } from '../../common/basehalfWorldPhysics.js';
import { IBaseHalfWorldPhysicsEngine } from '../../common/basehalfWorldPhysicsEngine.js';
import { readBaseHalfWorld } from '../../common/basehalfWorldReader.js';
import { buildBaseHalfWorldMeshes } from '../../node/basehalfWorldGather.js';
import { loadBaseHalfWorldPhysics } from '../../node/basehalfWorldPhysicsLoader.js';

/**
 * A ball's centre of mass is its middle (docs/specs/world-physics.md, "Mass",
 * D219; criterion 58): worked out from its triangles it lay some
 * ten-thousandth of the radius aside, and the ball rolled its heavy side
 * down.
 */
suite('BaseHalf worlds: a ball at rest on a level floor stays (D219)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let engine: IBaseHalfWorldPhysicsEngine;
	suiteSetup(async () => {
		engine = await loadBaseHalfWorldPhysics();
	});

	test('balls of 10 and 12 mm radius, one of them placed aside, lie within a thousandth of a millimetre of where they were put after 5 s', async () => {
		const reading = readBaseHalfWorld(JSON.stringify({
			world: 1,
			objects: [
				{ name: 'floor', steps: [{ name: 'slab', do: 'box', from: [-200, -200, -10], to: [200, 200, 0] }] },
				{ name: 'small', moves: 'free', mass: 50, steps: [{ name: 'ball', do: 'sphere', center: [0, 0, 10], radius: 10 }] },
				{ name: 'aside', moves: 'free', mass: 50, at: [70, -40, 0], steps: [{ name: 'ball', do: 'sphere', center: [0, 0, 12], radius: 12 }] }
			]
		}));
		assert.deepStrictEqual(reading.errors, undefined);
		const { meshes } = await buildBaseHalfWorldMeshes(reading.world!, 'ball.world.json', async () => undefined, undefined);
		const physics = new BaseHalfWorldPhysics({ world: reading.world!, meshes, actuators: [], engine });
		const middles: [string, [number, number, number]][] = [['small', [0, 0, 10]], ['aside', [0, 0, 12]]];
		const starts = middles.map(([name, middle]) => physics.pointOf(name, middle));
		assert.ok(Math.hypot(starts[1][0] - 70, starts[1][1] + 40) < 1e-6, JSON.stringify(starts));
		for (let step = 0; step < 5000; step++) {
			physics.step();
		}
		const gone = middles.map(([name, middle], index) => {
			const at = physics.pointOf(name, middle);
			return Math.hypot(at[0] - starts[index][0], at[1] - starts[index][1]);
		});
		assert.ok(gone.every(each => each < 0.001), JSON.stringify(gone));
		physics.dispose();
	});
});
