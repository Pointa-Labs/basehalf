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
 * Rolling resistance by law (docs/specs/world-physics.md, "Rolling
 * resistance"; D225; criteria 71 to 77). Two round bodies whose materials'
 * elastic figures are known touch over the half-width a of Hertz's contact,
 * and the moment against their rolling is (6/π²) tan δ a N where they touch
 * at a point and (8/(3π)) tan δ a N along a line. Each test holds the run
 * against that closed form worked out here by hand, from the figures a file
 * gives: on a slope θ a body stays while tan θ is below μ = M / (N R), and
 * rolls down a steeper one with 5/7 or 2/3 of g (sin θ − μ cos θ).
 */
suite('BaseHalf worlds: rolling resistance by Hertz\'s contact and a material\'s loss (D225)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(240000);

	let engine: IBaseHalfWorldPhysicsEngine;
	suiteSetup(async () => {
		engine = await loadBaseHalfWorldPhysics();
	});

	/** Standard gravity, in mm/s². */
	const G = 9806.65;
	type Elastic = { readonly modulus: number; readonly poisson: number; readonly loss: number };
	// Two soft materials and a stiff one that loses nothing: figures of the tests, of no material by name.
	const soft: Elastic = { modulus: 0.005, poisson: 0.49, loss: 0.3 };
	const softer: Elastic = { modulus: 0.01, poisson: 0.45, loss: 0.05 };
	const stiff: Elastic = { modulus: 200, poisson: 0.3, loss: 0 };

	/** What a material gives under a load, (1 − ν²) / E, in 1/Pa. */
	const give = (elastic: Elastic) => (1 - elastic.poisson ** 2) / (elastic.modulus * 1e9);

	/**
	 * The law by hand, in SI: the half-width of the contact in millimetres and
	 * the coefficient μ = M / (N r) of a body of radius `r` mm and `grams`
	 * pressed by its weight's share `cos`, on a surface of radius `other` mm (a
	 * flat where none), along a line of `length` mm where it is a cylinder.
	 */
	const law = (one: Elastic, two: Elastic, r: number, grams: number, cos: number, length?: number, other?: number): { readonly a: number; readonly mu: number } => {
		const c1 = give(one), c2 = give(two), c = c1 + c2;
		const loss = (c1 * one.loss + c2 * two.loss) / c;
		const load = grams / 1000 * G / 1000 * cos;
		const radius = (other === undefined ? r : r * other / (r + other)) / 1000;
		const a = length === undefined ? Math.cbrt(0.75 * load * radius * c) : Math.sqrt(4 * load * radius * c / (Math.PI * length / 1000));
		const moment = (length === undefined ? 6 / Math.PI ** 2 : 8 / (3 * Math.PI)) * loss * a * load;
		return { a: a * 1000, mu: moment / (load * r / 1000) };
	};

	const slab = (elastic: Elastic | undefined, more: object = {}) => ({ name: 'floor', friction: 0.6, ...elastic ? { elastic } : {}, ...more, steps: [{ name: 'slab', do: 'box', from: [-3000, -400, -10], to: [3000, 400, 0] }] });
	const ball = (elastic: Elastic | undefined, r: number, grams: number, more: object = {}) => ({ name: 'body', moves: 'free', mass: grams, friction: 0.6, ...elastic ? { elastic } : {}, ...more, steps: [{ name: 'ball', do: 'sphere', center: [0, 0, r], radius: r }] });
	const roller = (elastic: Elastic | undefined, r: number, length: number, grams: number, more: object = {}) => ({ name: 'body', moves: 'free', mass: grams, friction: 0.6, ...elastic ? { elastic } : {}, ...more, steps: [{ name: 'roll', do: 'cylinder', from: [0, -length / 2, r], to: [0, length / 2, r], radius: r }] });

	const physicsOf = async (json: object): Promise<BaseHalfWorldPhysics> => {
		const reading = readBaseHalfWorld(JSON.stringify(json));
		assert.deepStrictEqual(reading.errors, undefined);
		const { meshes } = await buildBaseHalfWorldMeshes(reading.world!, 'rolling.world.json', async () => undefined, undefined);
		return new BaseHalfWorldPhysics({ world: reading.world!, meshes, actuators: [], engine });
	};

	/**
	 * The body on a slope of `theta` radians down +x, gravity turned in place of
	 * the floor: how far its middle has gone after the seconds, in mm; how far
	 * of that since it settled, the first half second, in which it sinks some
	 * micrometres into what it lies on and its load comes onto its contact; and
	 * how fast it turns at the end about +y, in rad/s.
	 */
	const onSlope = async (objects: object[], theta: number, middle: [number, number, number], seconds: number): Promise<{ readonly gone: number; readonly since: number; readonly turning: number }> => {
		const physics = await physicsOf({ world: 1, gravity: [G * Math.sin(theta), 0, -G * Math.cos(theta)], objects });
		const start = physics.pointOf('body', middle);
		let settled = start;
		for (let step = 1; step <= seconds * 1000; step++) {
			physics.step();
			if (step === 500) {
				settled = physics.pointOf('body', middle);
			}
		}
		const at = physics.pointOf('body', middle);
		const turning = physics.velocityOf('body', at).angular[1];
		physics.dispose();
		return { gone: Math.hypot(at[0] - start[0], at[1] - start[1]), since: Math.hypot(at[0] - settled[0], at[1] - settled[1]), turning };
	};

	/** That the body stays: it settles within a ten-thousandth of a millimetre, and from then on lies still. */
	const assertStays = (what: string, { gone, since, turning }: { readonly gone: number; readonly since: number; readonly turning: number }) => {
		assert.ok(gone < 1e-4 && since < 1e-9 && Math.abs(turning) < 1e-9, `${what}: it went ${gone} mm, ${since} mm of it after its first half second, and turns at ${turning} rad/s`);
	};

	/** That the body turns after `seconds` as one that rolls with `share` of g (sin θ − μ cos θ) on its radius, within `within` of it. */
	const assertRolls = (what: string, turning: number, share: number, theta: number, mu: number, r: number, seconds: number, within: number) => {
		const expected = share * G * (Math.sin(theta) - mu * Math.cos(theta)) / r * seconds;
		assert.ok(Math.abs(turning - expected) <= within * expected, `${what}: it turns at ${turning} rad/s after ${seconds} s, where the law gives ${expected}`);
	};

	test('a ball stays on a slope below (6/π²) tan δ a / R, and rolls down a steeper one with 5/7 g (sin θ − μ cos θ)', async () => {
		// By hand: N = 0.0392 N, 1/E* = 1.52e-7 /Pa, a = (3 N R / (4 E*))^(1/3) = 0.355 mm, μ = (6/π²) 0.3 a / R = 0.00647.
		const { a, mu } = law(soft, stiff, 10, 4, 1);
		assert.ok(Math.abs(a - 0.355) < 0.001 && Math.abs(mu - 0.00647) < 0.00001, `${a} ${mu}`);
		const objects = [slab(stiff), ball(soft, 10, 4)];
		const below = await onSlope(objects, 0.95 * mu, [0, 0, 10], 3);
		assertStays('below its rolling resistance', below);
		for (const [times, within] of [[1.05, 0.01], [2, 0.001], [10, 0.0005]] as const) {
			const theta = times * mu;
			const { turning } = await onSlope(objects, theta, [0, 0, 10], 2);
			assertRolls(`a ball on ${times} times its rolling resistance`, turning, 5 / 7, theta, law(soft, stiff, 10, 4, Math.cos(theta)).mu, 10, 2, within);
		}
	});

	test('a cylinder on its side stays below (8/(3π)) tan δ a / R, a by its line of contact, and rolls down a steeper slope with 2/3 g (sin θ − μ cos θ)', async () => {
		// By hand: N = 0.196 N over 30 mm, a = (4 N R / (π E* L))^(1/2) = 0.1125 mm, μ = (8/(3π)) 0.3 a / R = 0.00286.
		const { a, mu } = law(soft, stiff, 10, 20, 1, 30);
		assert.ok(Math.abs(a - 0.1125) < 0.0002 && Math.abs(mu - 0.00286) < 0.00001, `${a} ${mu}`);
		const objects = [slab(stiff), roller(soft, 10, 30, 20)];
		const below = await onSlope(objects, 0.95 * mu, [0, 0, 10], 3);
		assertStays('below its rolling resistance', below);
		for (const [times, within] of [[1.05, 0.01], [2, 0.001], [10, 0.0005]] as const) {
			const theta = times * mu;
			const { turning } = await onSlope(objects, theta, [0, 0, 10], 2);
			assertRolls(`a cylinder on ${times} times its rolling resistance`, turning, 2 / 3, theta, law(soft, stiff, 10, 20, Math.cos(theta), 30).mu, 10, 2, within);
		}
	});

	test('the coefficient grows with the load: a ball eight times as heavy and a cylinder four times as heavy stay on a slope that the lighter roll down', async () => {
		// A ball's a grows with the cube root of its load and a cylinder's with the square root: each of the heavier has twice
		// the coefficient of the lighter.
		const light = law(soft, stiff, 10, 4, 1).mu, heavy = law(soft, stiff, 10, 32, 1).mu;
		assert.ok(Math.abs(heavy / light - 2) < 1e-9);
		const slope = 1.5 * light;
		const lightBall = await onSlope([slab(stiff), ball(soft, 10, 4)], slope, [0, 0, 10], 2);
		assertRolls('the light ball', lightBall.turning, 5 / 7, slope, light, 10, 2, 0.002);
		const heavyBall = await onSlope([slab(stiff), ball(soft, 10, 32)], slope, [0, 0, 10], 2);
		assertStays('the heavy ball', heavyBall);

		const lightRoll = law(soft, stiff, 10, 20, 1, 30).mu, heavyRoll = law(soft, stiff, 10, 80, 1, 30).mu;
		assert.ok(Math.abs(heavyRoll / lightRoll - 2) < 1e-9);
		const lightCylinder = await onSlope([slab(stiff), roller(soft, 10, 30, 20)], 1.5 * lightRoll, [0, 0, 10], 2);
		assertRolls('the light cylinder', lightCylinder.turning, 2 / 3, 1.5 * lightRoll, lightRoll, 10, 2, 0.002);
		const heavyCylinder = await onSlope([slab(stiff), roller(soft, 10, 30, 80)], 1.5 * lightRoll, [0, 0, 10], 2);
		assertStays('the heavy cylinder', heavyCylinder);
	});

	test('two materials that both give: the contact is as wide as the two give together, and the loss is each one\'s by its share of the give', async () => {
		// By hand: 1/E* = 1.52e-7 + 0.7975e-7 /Pa, tan δ = (1.52 × 0.3 + 0.7975 × 0.05) / 2.3175 = 0.214.
		const { mu } = law(soft, softer, 10, 4, 1);
		const loss = (give(soft) * 0.3 + give(softer) * 0.05) / (give(soft) + give(softer));
		assert.ok(Math.abs(loss - 0.214) < 0.0005, `${loss}`);
		const objects = [slab(softer), ball(soft, 10, 4)];
		const below = await onSlope(objects, 0.95 * mu, [0, 0, 10], 3);
		assertStays('below its rolling resistance', below);
		const { turning } = await onSlope(objects, 3 * mu, [0, 0, 10], 2);
		assertRolls('a ball on three times its rolling resistance', turning, 5 / 7, 3 * mu, law(soft, softer, 10, 4, Math.cos(3 * mu)).mu, 10, 2, 0.001);
	});

	test('two round surfaces: a ball on a ball and a cylinder along a cylinder touch by the radius of the two together, 1/R = 1/R1 + 1/R2', async () => {
		// A ball of 10 mm on a fixed one of 40 mm touches as one of 8 mm on a flat, and its a is less by the cube root of 0.8:
		// on a slope between the two coefficients it stays on a flat and rolls off the ball.
		const flat = law(soft, soft, 10, 4, 1).mu, round = law(soft, soft, 10, 4, 1, undefined, 40).mu;
		assert.ok(Math.abs(round / flat - Math.cbrt(0.8)) < 1e-9);
		const under = { name: 'under', friction: 0.6, elastic: soft, steps: [{ name: 'ball', do: 'sphere', center: [0, 0, -40], radius: 40 }] };
		const between = (flat + round) / 2;
		const onFlat = await onSlope([slab(soft), ball(soft, 10, 4)], between, [0, 0, 10], 2);
		assertStays('on a flat', onFlat);
		const onBall = await onSlope([under, ball(soft, 10, 4)], between, [0, 0, 10], 0.5);
		assert.ok(onBall.gone > 0.01, `on a ball it went ${onBall.gone} mm`);
		const held = await onSlope([under, ball(soft, 10, 4)], 0.95 * round, [0, 0, 10], 2);
		assertStays('on a ball below its rolling resistance', held);

		// A cylinder of 10 mm along a fixed one of 40 mm: its a is less by the square root of 0.8.
		const flatRoll = law(soft, soft, 10, 20, 1, 30).mu, roundRoll = law(soft, soft, 10, 20, 1, 30, 40).mu;
		assert.ok(Math.abs(roundRoll / flatRoll - Math.sqrt(0.8)) < 1e-9);
		const log = { name: 'under', friction: 0.6, elastic: soft, steps: [{ name: 'roll', do: 'cylinder', from: [0, -15, -40], to: [0, 15, -40], radius: 40 }] };
		const betweenRoll = (flatRoll + roundRoll) / 2;
		const rollOnFlat = await onSlope([slab(soft), roller(soft, 10, 30, 20)], betweenRoll, [0, 0, 10], 2);
		assertStays('on a flat', rollOnFlat);
		const rollOnLog = await onSlope([log, roller(soft, 10, 30, 20)], betweenRoll, [0, 0, 10], 0.5);
		assert.ok(rollOnLog.gone > 0.01, `along a cylinder it went ${rollOnLog.gone} mm`);
		const rollHeld = await onSlope([log, roller(soft, 10, 30, 20)], 0.95 * roundRoll, [0, 0, 10], 2);
		assertStays('along a cylinder below its rolling resistance', rollHeld);
	});

	test('where either body\'s figures are not known, or the floor is no flat the engine knows, a ball rolls on as before: 5/7 g sin θ', async () => {
		const { mu } = law(soft, stiff, 10, 4, 1);
		const theta = 0.5 * mu;
		const holed = { name: 'floor', friction: 0.6, elastic: stiff, steps: [{ name: 'slab', do: 'box', from: [-3000, -400, -10], to: [3000, 400, 0] }, { name: 'hole', do: 'cylinder', mode: 'cut', from: [2900, 300, -20], to: [2900, 300, 10], radius: 20 }] };
		for (const [what, objects] of [
			['the floor has none', [slab(undefined), ball(soft, 10, 4)]],
			['the ball has none', [slab(stiff), ball(undefined, 10, 4)]],
			['neither has', [slab(undefined), ball(undefined, 10, 4)]],
			['neither loses', [slab(stiff), ball({ ...soft, loss: 0 }, 10, 4)]],
			['the floor touches by its triangles', [holed, ball(soft, 10, 4)]]
		] as const) {
			const { turning } = await onSlope([...objects], theta, [0, 0, 10], 2);
			assertRolls(what, turning, 5 / 7, theta, 0, 10, 2, 0.001);
		}
	});

	test('the figures read for hard steel and for glass, given by the objects: each ball stays and rolls by them, and a ball that gives none rolls with nothing against it', async () => {
		// The readings of the specification's "Where a loss comes from", written out: steel 200 GPa, 0.303, and 0.003; glass 70 GPa, 0.2,
		// and 0.0013. The engine holds no table of materials (D227): each object gives its own.
		const steel: Elastic = { modulus: 200, poisson: 0.303, loss: 0.003 };
		const glass: Elastic = { modulus: 70, poisson: 0.2, loss: 0.0013 };
		// By hand, a ball of steel of 10 mm, 32.67 g, on steel: N = 0.3204 N, 1/E* = 9.08e-12 /Pa, a = 0.0279 mm, and
		// μ = (6/π²) 0.003 a / R = 5.1e-6: 0.0018 a / R, the resistance that was measured of hard steel on hard steel.
		const ofSteel = law(steel, steel, 10, 32.67, 1);
		assert.ok(Math.abs(ofSteel.a - 0.0279) < 0.0001 && Math.abs(ofSteel.mu - 5.1e-6) < 0.05e-6 && Math.abs(ofSteel.mu / (ofSteel.a / 10) - 0.0018) < 0.00003, `${ofSteel.a} ${ofSteel.mu}`);
		// A ball of glass of 10 mm, 10.47 g, on steel: the loss is each one's by its share of the give, 0.00172.
		const ofGlass = law(glass, steel, 10, 10.47, 1);
		for (const [what, elastic, grams, mu] of [['steel on steel', steel, 32.67, ofSteel.mu], ['glass on steel', glass, 10.47, ofGlass.mu]] as const) {
			const objects = [slab(steel), ball(elastic, 10, grams)];
			assertStays(`${what} below its rolling resistance`, await onSlope(objects, 0.9 * mu, [0, 0, 10], 3));
			const { turning } = await onSlope(objects, 3 * mu, [0, 0, 10], 2);
			assertRolls(`${what} on three times its rolling resistance`, turning, 5 / 7, 3 * mu, mu, 10, 2, 0.002);
		}
		// A ball that gives no figures, of 11.31 g, rolls on that steel with nothing against it.
		const { turning } = await onSlope([slab(steel), ball(undefined, 10, 11.31)], 3 * ofSteel.mu, [0, 0, 10], 2);
		assertRolls('a ball with no figures on steel', turning, 5 / 7, 3 * ofSteel.mu, 0, 10, 2, 0.002);
	});

	test('a ball that rolls off a ramp onto a level floor comes to rest where 5/7 μ g stops it, and its energy only falls', async () => {
		// The ramp of 2 degrees ends at the floor; from where the ball is on the floor, at the speed v it has there, it goes
		// v² / (2 · 5/7 μ g) more and lies still.
		const { mu } = law(soft, stiff, 10, 4, 1);
		const physics = await physicsOf({
			world: 1, objects: [
				slab(stiff),
				{ name: 'ramp', friction: 0.6, elastic: stiff, rotate: [0, 2, 0], steps: [{ name: 'slab', do: 'box', from: [-200, -50, -10], to: [0, 50, 0] }] },
				{ name: 'body', moves: 'free', mass: 4, friction: 0.6, elastic: soft, rotate: [0, 2, 0], steps: [{ name: 'ball', do: 'sphere', center: [-150, 0, 10], radius: 10 }] }]
		});
		const total = () => {
			const { kinetic, potential } = physics.energy();
			return kinetic + potential;
		};
		let low = total(), climb = 0, most = 0;
		let from: { readonly x: number; readonly speed: number } | undefined;
		let rested = -1;
		for (let step = 1; step <= 20000 && rested < 0; step++) {
			physics.step();
			const now = total();
			climb = Math.max(climb, now - low);
			low = Math.min(low, now);
			most = Math.max(most, physics.energy().kinetic);
			const at = physics.pointOf('body', [-150, 0, 10]);
			const speed = physics.velocityOf('body', at).linear[0];
			// Well on the floor: 50 mm past the ramp's end.
			if (!from && at[0] > 50) {
				from = { x: at[0], speed };
			}
			if (from && Math.abs(speed) < 1e-9) {
				rested = at[0];
			}
		}
		physics.dispose();
		assert.ok(from && rested > 0, 'the ball reached the floor and came to rest');
		const expected = from.speed ** 2 / (2 * (5 / 7) * mu * G);
		assert.ok(expected > 100, `it rolls ${expected} mm on the floor`);
		assert.ok(Math.abs(rested - from.x - expected) <= 0.002 * expected, `it went ${rested - from.x} mm on the floor from ${from.speed} mm/s, where the law gives ${expected}`);
		assert.ok(climb <= 0.01 * most, `its energy came back by ${climb} J, where it moved with ${most} J at the most`);
	});

	test('a ball and a cylinder on a plate that itself lies free stay where they were put, in its middle or off it', async () => {
		// Without rolling resistance they creep at 0.0004 to 0.0005 mm/s and down the plate's lean (D224); a real body is held by
		// its rolling resistance, and so are these.
		const floor = { name: 'floor', friction: 0.6, elastic: soft, steps: [{ name: 'slab', do: 'box', from: [-400, -400, -10], to: [400, 400, 0] }] };
		const plate = { name: 'plate', moves: 'free', mass: 500, friction: 0.6, elastic: soft, steps: [{ name: 'plate', do: 'box', from: [-100, -100, 0], to: [100, 100, 10] }] };
		for (const [what, body, middle] of [
			['a ball', { name: 'body', moves: 'free', mass: 50, friction: 0.6, elastic: soft, steps: [{ name: 'ball', do: 'sphere', center: [0, 0, 20], radius: 10 }] }, [0, 0, 20]],
			['a cylinder', { name: 'body', moves: 'free', mass: 50, friction: 0.6, elastic: soft, steps: [{ name: 'roll', do: 'cylinder', from: [0, -5, 22], to: [0, 5, 22], radius: 12 }] }, [0, 0, 22]],
			['a cylinder off the middle', { name: 'body', moves: 'free', mass: 50, friction: 0.6, elastic: soft, at: [37, 21, 0], steps: [{ name: 'roll', do: 'cylinder', from: [0, -5, 22], to: [0, 5, 22], radius: 12 }] }, [0, 0, 22]]
		] as const) {
			const physics = await physicsOf({ world: 1, objects: [floor, plate, body] });
			for (let step = 0; step < 1000; step++) {
				physics.step();
			}
			const start = physics.pointOf('body', [...middle]);
			for (let step = 0; step < 4000; step++) {
				physics.step();
			}
			const at = physics.pointOf('body', [...middle]);
			const speed = Math.hypot(...physics.velocityOf('body', at).linear);
			physics.dispose();
			assert.ok(Math.hypot(at[0] - start[0], at[1] - start[1]) < 1e-9 && speed < 1e-9, `${what} went ${Math.hypot(at[0] - start[0], at[1] - start[1])} mm from the first second to the fifth and moves at ${speed} mm/s`);
		}
	});
});
