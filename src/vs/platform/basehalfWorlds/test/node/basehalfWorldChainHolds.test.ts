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
 * (docs/specs/world-physics.md, "Chains", D218; criterion 57): the solver's
 * joints give under what they hold by the square of the substep, the next
 * hinge's line leans, and its link turns downhill with nothing to turn it.
 * The chain takes the substeps of how fast that weight would tip it over.
 */
suite('BaseHalf worlds: links on upright hinges stay where they are (D218)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let engine: IBaseHalfWorldPhysicsEngine;
	suiteSetup(async () => {
		engine = await loadBaseHalfWorldPhysics();
	});

	test('two links of 60 mm on upright hinges, bent 90 degrees, with no motor and no friction, take the most substeps, 128; after 2 s the end has sunk less than 0.002 mm and gone less than 0.1 mm, the shoulder less than 0.1 degrees', async () => {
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
		// The second link would tip about its hinge as a rod about its end: the square root of 1.5 g / 60 mm, 15.7 radians a second, 197 substeps of 0.00008 radians, more than the most a chain takes.
		assert.deepStrictEqual([physics.substepsOf('upper'), physics.substepsOf('fore')], [128, 128]);
		const end: [number, number, number] = [120, 0, 4];
		const start = physics.pointOf('fore', end);
		for (let step = 0; step < 2000; step++) {
			physics.step();
		}
		const at = physics.pointOf('fore', end);
		const sunk = start[2] - at[2], gone = Math.hypot(at[0] - start[0], at[1] - start[1]);
		assert.ok(sunk < 0.002 && gone < 0.1 && Math.abs(physics.value('shoulder')) < 0.1 && Math.abs(physics.value('elbow') - 90) < 0.1, JSON.stringify([sunk, gone, physics.value('shoulder'), physics.value('elbow')]));
		physics.dispose();
	});
});
