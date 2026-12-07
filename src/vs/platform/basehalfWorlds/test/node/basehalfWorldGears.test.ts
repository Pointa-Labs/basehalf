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
 * and falls without a joint. A pair, and a rack and its pinion, through
 * their teeth in contact keep their ratio and their phase (D199), and at
 * 60 rpm a pair gives its motor its load's torque over the ratio (D200;
 * docs/specs/world-physics.md, "The laws it keeps").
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

	test('in a run a gear weighs its solid at its density, and with no joint falls as g t² / 2', async () => {
		// A steel gear of 20 teeth, its axis z, 100 mm above nothing, free: its solid is its outline's area less its bore's, times its width.
		const physics = await physicsOf({ world: 1, objects: [{ name: 'gear', gear: { module: 1, teeth: 20, width: 10, bore: 5 }, density: 7.8, friction: { static: 0.65, dynamic: 0.42 }, at: [0, 0, 100], moves: 'free' }] });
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

	test('through their teeth alone a pair of 20 and 40 teeth keeps its ratio and its phase, and a rack moves the pinion\'s pitch line (D199)', async () => {
		// Steel gears of module 1 on hinges along y, 30 mm apart, the gear turned half its pitch so that a space faces the pinion's
		// tooth, and loaded by its hinge's friction of 0.1 N·m; a rack of 100 teeth on a slide along x under the pinion, its pitch
		// line at the pinion's pitch circle, loaded by 5 N. The pinion is driven by a motor's line of a stall torque of 1 N·m at its
		// no-load speed. Past the first 0.2 s, the gear turns half the pinion's angle and the rack the pinion's pitch radius times
		// its angle, each within 0.1%, and neither slips by half a tooth (4.5 degrees of the gear, 1.57 mm of the rack).
		const pinion = (name: string, angle: string, at: readonly number[], teeth: number, rotate: readonly number[]) => ({ name, gear: { module: 1, teeth, width: 10, bore: 5 }, density: 7.8, friction: { static: 0.65, dynamic: 0.42 }, rotate, at, turn: { around: 'y', at, angle } });
		const floor = { name: 'floor', steps: [{ name: 'plate', do: 'box', from: [-60, -20, -5], to: [120, 30, 0] }] };
		const measure = async (scene: 'pair' | 'rack', seconds: number, rpm: number) => {
			const objects = scene === 'pair'
				? [floor, pinion('pinion', 'a', [0, 0, 100], 20, [-90, 0, 0]), pinion('gear', 'b', [30, 0, 100], 40, [-90, 4.5, 0])]
				: [floor, pinion('pinion', 'a', [0, 0, 100], 20, [-90, 0, 0]), { name: 'rack', rack: { module: 1, teeth: 100, width: 10, height: 10 }, density: 7.8, friction: { static: 0.65, dynamic: 0.42 }, rotate: [90, 0, 0], at: [`-30 * ${Math.PI} + b`, 10, 90] }];
			const parameters = scene === 'pair'
				? { a: { value: 0, range: [-400, 400] }, b: { value: 0, range: [-400, 400], friction: 0.1 } }
				: { a: { value: 0, range: [-400, 400] }, b: { value: 0, range: [-250, 10], friction: 5 } };
			const reading = readBaseHalfWorld(JSON.stringify({ world: 1, parameters, objects }));
			assert.deepStrictEqual(reading.errors, undefined);
			const { meshes } = await buildBaseHalfWorldMeshes(reading.world!, 'gears.world.json', async () => undefined, undefined);
			const physics = new BaseHalfWorldPhysics({ world: reading.world!, meshes, actuators: [{ name: 'M1', drives: [{ joint: 'a', per: 360 }], rotor: 5e-6 }], engine });
			const noLoad = rpm * 2 * Math.PI / 60;
			let first: readonly [number, number] = [0, 0], slipped = 0;
			// The driven side's travel for the pinion's: half its angle the other way, or its pitch radius of 10 mm times its angle.
			const driven = (a: number) => scene === 'pair' ? -a / 2 : -a * Math.PI / 180 * 10;
			for (let step = 0; step < seconds * 1000; step++) {
				physics.motor(0, { position: 0, speed: noLoad, stiffness: 0, damping: 1 / noLoad, most: 1 });
				physics.step();
				const now: readonly [number, number] = [physics.value('a'), physics.value('b')];
				if (step === 200) {
					first = now;
				} else if (step > 200) {
					slipped = Math.max(slipped, Math.abs(now[1] - first[1] - driven(now[0] - first[0])));
				}
			}
			const turned = [physics.value('a') - first[0], physics.value('b') - first[1]];
			physics.dispose();
			return { ratio: turned[1] / driven(turned[0]), slipped, turned: turned[0] };
		};
		const pair = await measure('pair', 1, 600);
		assert.ok(pair.turned > 2000 && Math.abs(pair.ratio - 1) <= 1e-3 && pair.slipped < 4.5, JSON.stringify(pair));
		const rack = await measure('rack', 1.5, 60);
		assert.ok(rack.turned > 300 && Math.abs(rack.ratio - 1) <= 1e-3 && rack.slipped < Math.PI / 2, JSON.stringify(rack));
	});

	test('through teeth of no friction at 60 rpm the motor gives the load\'s torque over the ratio (D200)', async () => {
		// The pair of module 1 above, its teeth of no friction, the gear loaded by its hinge's friction of 0.1 N·m, so 0.05 N·m at the
		// pinion. The motor's line, a stall torque of 1 N·m at a no-load speed of 60 rpm, turns a rotor of 5e-4 kg·m^2 at its shaft, as
		// a gearmotor's rotor does through its gears. From 0.5 s to 1.5 s its mean torque, read from its line at the shaft's speed, is
		// within 2% of 0.05 N·m (0.7% measured).
		const gear = (name: string, angle: string, at: readonly number[], teeth: number, rotate: readonly number[]) => ({ name, gear: { module: 1, teeth, width: 10, bore: 5 }, density: 7.8, friction: 0, rotate, at, turn: { around: 'y', at, angle } });
		const reading = readBaseHalfWorld(JSON.stringify({
			world: 1,
			parameters: { a: { value: 0, range: [-400, 400] }, b: { value: 0, range: [-400, 400], friction: 0.1 } },
			objects: [{ name: 'floor', steps: [{ name: 'plate', do: 'box', from: [-60, -20, -5], to: [120, 30, 0] }] }, gear('pinion', 'a', [0, 0, 100], 20, [-90, 0, 0]), gear('gear', 'b', [30, 0, 100], 40, [-90, 4.5, 0])]
		}));
		assert.deepStrictEqual(reading.errors, undefined);
		const { meshes } = await buildBaseHalfWorldMeshes(reading.world!, 'gears.world.json', async () => undefined, undefined);
		const physics = new BaseHalfWorldPhysics({ world: reading.world!, meshes, actuators: [{ name: 'M1', drives: [{ joint: 'a', per: 360 }], rotor: 5e-4 }], engine });
		const noLoad = 2 * Math.PI;
		let sum = 0, count = 0;
		for (let step = 0; step < 1500; step++) {
			physics.motor(0, { position: 0, speed: noLoad, stiffness: 0, damping: 1 / noLoad, most: 1 });
			physics.step();
			if (step >= 500) {
				sum += 1 - physics.shaft(0).speed / noLoad;
				count++;
			}
		}
		const turned = physics.value('a');
		physics.dispose();
		assert.ok(turned > 300 && Math.abs(sum / count / 0.05 - 1) <= 0.02, JSON.stringify({ torque: sum / count, turned }));
	});
});
