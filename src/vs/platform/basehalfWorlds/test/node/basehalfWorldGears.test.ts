/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfWorldGear } from '../../common/basehalfWorldFormat.js';
import { BASEHALF_WORLD_GEAR_THINNER, baseHalfWorldGearOutline, baseHalfWorldGearPieces, baseHalfWorldSpurFigures } from '../../common/basehalfWorldGears.js';
import { BaseHalfWorldPhysics } from '../../common/basehalfWorldPhysics.js';
import { IBaseHalfWorldPhysicsEngine } from '../../common/basehalfWorldPhysicsEngine.js';
import { readBaseHalfWorld } from '../../common/basehalfWorldReader.js';
import { buildBaseHalfWorldMeshes } from '../../node/basehalfWorldGather.js';
import { loadBaseHalfWorldPhysics } from '../../node/basehalfWorldPhysicsLoader.js';

/**
 * Spur gears and racks by their standard (docs/specs/worlds.md, "Gears",
 * D198): read by their figures, drawn with their involute teeth, built by
 * the kernel, and in a run a body with its mass that touches by its teeth
 * and falls without a joint. Whether a pair holds its ratio through its
 * teeth in contact was measured and is not yet kept (docs/specs/world-physics.md,
 * "The laws it keeps"), so no test here asks it.
 */
suite('BaseHalf worlds: gears by their standard, and their bodies in a run (D198)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let engine: IBaseHalfWorldPhysicsEngine;

	suiteSetup(async () => {
		engine = await loadBaseHalfWorldPhysics();
	});

	const SPUR: BaseHalfWorldGear = { kind: 'spur', module: 1, teeth: 20, width: 10, bore: 5 };
	/** The area of a polygon, by its corners in turn. */
	const areaOf = (points: readonly (readonly [number, number])[]) => points.reduce((sum, [x, y], index) => {
		const [nx, ny] = points[(index + 1) % points.length];
		return sum + (x * ny - nx * y) / 2;
	}, 0);
	const physicsOf = async (json: object) => {
		const reading = readBaseHalfWorld(JSON.stringify(json));
		assert.deepStrictEqual(reading.errors, undefined);
		const { meshes } = await buildBaseHalfWorldMeshes(reading.world!, 'gears.world.json', async () => undefined, undefined);
		return new BaseHalfWorldPhysics({ world: reading.world!, meshes, actuators: [], engine });
	};

	test('a gear and a rack are read by their figures, and figures no standard gear has are errors of the file at the field', () => {
		const read = (object: object) => readBaseHalfWorld(JSON.stringify({ world: 1, objects: [{ name: 'g', ...object }] }));
		assert.deepStrictEqual(read({ gear: { module: 1, teeth: 20, width: 10, bore: 5 } }).world?.objects[0].gear, SPUR);
		assert.deepStrictEqual(read({ gear: { module: 2, teeth: 40, width: 8 } }).world?.objects[0].gear, { kind: 'spur', module: 2, teeth: 40, width: 8, bore: 0 });
		assert.deepStrictEqual(read({ rack: { module: 1, teeth: 30, width: 10, height: 10 } }).world?.objects[0].gear, { kind: 'rack', module: 1, teeth: 30, width: 10, height: 10 });
		const errors = (object: object) => (read(object).errors ?? []).map(error => [error.path, error.message]);
		assert.deepStrictEqual(errors({ gear: { module: 1, teeth: 12, width: 10 } }), [['objects[0].gear', '"gear" has "teeth" a whole number from 17 to 400: a standard spur gear of fewer teeth at 20 degrees is undercut where it is cut.']]);
		assert.deepStrictEqual(errors({ gear: { module: 1, teeth: 20, width: 10, bore: 16 } }), [['objects[0].gear', '"gear" has a "bore" of 16 mm, and its root circle is 17.5 mm across: a bore leaves a hub of a module at least, so it is less than 15.5 mm.']]);
		assert.deepStrictEqual(errors({ rack: { module: 1, teeth: 30, width: 10, height: 1 } }), [['objects[0].rack', '"rack" has a "height" of 1 mm from its back to its pitch line, which is more than its dedendum, 1.25 mm.']]);
		assert.deepStrictEqual(errors({ gear: { module: 1, teeth: 20, width: 10, angle: 25 } }).map(([path]) => path), ['objects[0].gear.angle']);
		assert.deepStrictEqual(errors({ gear: { module: 1, teeth: 20, width: 10 }, steps: [] }).map(([path]) => path), ['objects[0].gear']);
	});

	test('a spur gear has the circles of ISO 21771 and involute flanks, each tooth half the pitch thick at its pitch circle less its thinning', () => {
		// m = 1, z = 20: pitch radius 10, base 10 cos 20° = 9.3969, tip 11, root 8.75.
		const figures = baseHalfWorldSpurFigures(SPUR);
		assert.deepStrictEqual([figures.pitch, Number(figures.base.toFixed(4)), figures.tip, figures.root], [10, 9.3969, 11, 8.75]);
		// A flank point's polar angle from its tooth's middle is ψ + inv 20° − inv φ, with cos φ = rb / r: the involute, at every point of it.
		const alpha = 20 * Math.PI / 180, inv = (angle: number) => Math.tan(angle) - angle;
		const tooth = baseHalfWorldGearPieces(SPUR)[0];
		for (const [x, y] of tooth) {
			const radius = Math.hypot(x, y);
			if (radius > figures.base + 1e-9) {
				assert.ok(Math.abs(Math.abs(Math.atan2(y, x)) - (figures.half + inv(alpha) - inv(Math.acos(figures.base / radius)))) < 1e-12, `${x}, ${y}`);
			}
		}
		// Its thickness along its pitch circle: π m / 2 less the thinning.
		assert.ok(Math.abs(2 * figures.half * figures.pitch - (Math.PI / 2 - BASEHALF_WORLD_GEAR_THINNER)) < 1e-12);
		// The outline goes counterclockwise round the gear: its area is positive, between the root circle's and the tip circle's.
		const area = areaOf(baseHalfWorldGearOutline(SPUR));
		assert.ok(area > Math.PI * 8.75 ** 2 && area < Math.PI * 11 ** 2, String(area));
		// Its pieces: a convex piece for each tooth and its hub.
		assert.strictEqual(baseHalfWorldGearPieces(SPUR).length, 21);
		assert.strictEqual(baseHalfWorldGearPieces({ kind: 'rack', module: 1, teeth: 30, width: 10, height: 10 }).length, 31);
	});

	test('in a run a gear weighs its solid at its material\'s density, and with no joint falls as g t² / 2', async () => {
		// A steel gear of 20 teeth, its axis z, 100 mm above nothing, free: its solid is its outline's area less its bore's, times its width.
		const physics = await physicsOf({ world: 1, objects: [{ name: 'gear', gear: { module: 1, teeth: 20, width: 10, bore: 5 }, material: 'steel', at: [0, 0, 100], moves: 'free' }] });
		const volume = (areaOf(baseHalfWorldGearOutline(SPUR)) - Math.PI * 2.5 ** 2) * 10;
		assert.ok(Math.abs(physics.massOf('gear')! - volume * 7.8e-6) < 1e-3 * volume * 7.8e-6, `${physics.massOf('gear')} kg against ${volume * 7.8e-6}`);
		const start = physics.placeOf('gear').centre[2];
		for (let step = 0; step < 100; step++) {
			physics.step();
		}
		// After 0.1 s it has fallen 9810 × 0.1² / 2 = 49.05 mm, within a millimetre, and turned not at all.
		const place = physics.placeOf('gear');
		physics.dispose();
		assert.ok(Math.abs(start - place.centre[2] - 49.05) < 1, String(start - place.centre[2]));
		assert.ok(place.turn.every(value => Math.abs(value) < 1e-6), JSON.stringify(place.turn));
	});
});
