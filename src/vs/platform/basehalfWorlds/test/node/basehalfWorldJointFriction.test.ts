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
 * A joint without ends whose friction is 0 (docs/specs/world-physics.md,
 * "Friction", D209, D233): it is a joint that nothing holds. Before D233 a
 * friction of 0 was dropped as it was read, so the parameter was no joint
 * and its object stood welded where its value put it.
 */
suite('BaseHalf worlds: a joint without ends and of no friction turns freely (D233)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let engine: IBaseHalfWorldPhysicsEngine;
	suiteSetup(async () => {
		engine = await loadBaseHalfWorldPhysics();
	});

	async function swung(friction: number): Promise<number> {
		const reading = readBaseHalfWorld(JSON.stringify({
			world: 1,
			parameters: { swing: { value: 0, friction } },
			objects: [
				{ name: 'post', steps: [{ name: 'block', do: 'box', from: [-10, 10, -60], to: [10, 30, 10] }] },
				{ name: 'arm', density: 1, turn: { around: 'y', at: [0, 0, 0], angle: 'swing' }, steps: [{ name: 'bar', do: 'box', from: [0, -5, -2], to: [60, 5, 2] }] }
			]
		}));
		assert.deepStrictEqual(reading.errors, undefined);
		const { meshes } = await buildBaseHalfWorldMeshes(reading.world!, 'swing.world.json', async () => undefined, undefined);
		const physics = new BaseHalfWorldPhysics({ world: reading.world!, meshes, actuators: [], engine });
		for (let step = 0; step < 100; step++) {
			physics.step();
		}
		const angle = physics.value('swing');
		physics.dispose();
		return angle;
	}

	test('an arm level on a hinge of no friction falls under its weight, as one whose friction is a thousand-millionth of a newton-metre does', async () => {
		// A bar of 60 mm on its end falls from level: in 0.1 s it has turned some tens of degrees, the same with no friction as with
		// a friction far below its weight's torque (60 mm x 2.4 g x g / 2, 0.7 mN m).
		const [none, least] = [await swung(0), await swung(1e-9)];
		assert.ok(Math.abs(none) > 10 && Math.abs(none - least) < 1e-3, JSON.stringify([none, least]));
	});
});
