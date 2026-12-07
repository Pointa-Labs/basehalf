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
 * A chain of hinges that holds its weight across their lines
 * (docs/specs/world-physics.md, "Chains", D218, D224; criterion 57): a joint
 * that gave under what it held let the next hinge's line lean, and its link
 * turned downhill with nothing to turn it. The joints of a chain are solved
 * together to a thousand-millionth, so nothing gives, at the world's four
 * substeps.
 */
suite('BaseHalf worlds: links on upright hinges stay where they are (D218)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let engine: IBaseHalfWorldPhysicsEngine;
	suiteSetup(async () => {
		engine = await loadBaseHalfWorldPhysics();
	});

	test('two links of 60 mm on upright hinges, bent 90 degrees, with no motor and no friction, take the world\'s four substeps; after 2 s the end has sunk less than a millionth of a millimetre and gone less than 0.0001 mm, each hinge less than 0.0001 degrees', async () => {
		const reading = readBaseHalfWorld(JSON.stringify({
			world: 1,
			parameters: { shoulder: { value: 0, range: [-170, 170] }, elbow: { value: 90, range: [-170, 170] } },
			objects: [
				{ name: 'foot', steps: [{ name: 'plate', do: 'box', from: [-40, -40, -20], to: [-20, -20, -10] }] },
				{ name: 'upper', density: 1, turn: { around: 'z', at: [0, 0, 0], angle: 'shoulder' }, steps: [{ name: 'bar', do: 'box', from: [0, -5, -2], to: [60, 5, 2] }] },
				{ name: 'fore', density: 1, turn: [{ around: 'z', at: [60, 0, 0], angle: 'elbow' }, { around: 'z', at: [0, 0, 0], angle: 'shoulder' }], steps: [{ name: 'bar', do: 'box', from: [60, -4, 2], to: [120, 4, 6] }] }
			]
		}));
		assert.deepStrictEqual(reading.errors, undefined);
		const { meshes } = await buildBaseHalfWorldMeshes(reading.world!, 'holds.world.json', async () => undefined, undefined);
		const physics = new BaseHalfWorldPhysics({ world: reading.world!, meshes, actuators: [], engine });
		// Measured: sunk 3.8e-8 mm, gone 3.6e-6 mm, the hinges 3.4e-6 and 3.8e-6 degrees. With each joint pushed back by itself the
		// end sank 0.0001 mm at 128 substeps and 0.092 mm at four.
		assert.deepStrictEqual([physics.substepsOf('upper'), physics.substepsOf('fore')], [4, 4]);
		const end: [number, number, number] = [120, 0, 4];
		const start = physics.pointOf('fore', end);
		for (let step = 0; step < 2000; step++) {
			physics.step();
		}
		const at = physics.pointOf('fore', end);
		const sunk = start[2] - at[2], gone = Math.hypot(at[0] - start[0], at[1] - start[1]);
		assert.ok(Math.abs(sunk) < 1e-6 && gone < 1e-4 && Math.abs(physics.value('shoulder')) < 1e-4 && Math.abs(physics.value('elbow') - 90) < 1e-4, JSON.stringify([sunk, gone, physics.value('shoulder'), physics.value('elbow')]));
		physics.dispose();
	});
});
