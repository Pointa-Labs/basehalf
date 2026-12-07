/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from '../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfWorldRunHand, IBaseHalfWorldRunReport } from '../../../basehalfBoards/common/basehalfWorldRun.js';
import { BASEHALF_WORLD_HAND_FORCE, baseHalfWorldHandPath, readBaseHalfWorldHand } from '../../common/basehalfWorldHand.js';
import { readBaseHalfWorld } from '../../common/basehalfWorldReader.js';
import { runBaseHalfWorldCommand } from '../../node/basehalfWorldCommand.js';

/**
 * A person's hand at the machine's boundary (docs/specs/world-physics.md,
 * "The laws it keeps", criterion 42, and docs/specs/world-running.md, "A
 * person's hand", criteria 50 to 52, D210): a grip of a joint up to a
 * person's strength, 40 N where the hand holds, on a hinge times that
 * point's distance from the axis, and a push at a point of an object, each
 * scene a world run through the command, its figures worked by hand here.
 */
suite('BaseHalf worlds: a person\'s hand moves the machine with no more than a person\'s force, and the mechanism decides what follows (D210)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let folder: string;

	/** A key of PLA on a slide of 4 mm, held up by a spring of 0.075 N/mm that gives 0.3 N at rest, with no gravity: the spring's own figures alone push back. */
	const key = (damping = 0) => ({
		world: 1,
		gravity: [0, 0, 0],
		parameters: { k: { value: 0, range: [-4, 0] } },
		objects: [
			{ name: 'frame', color: '#888888', steps: [{ name: 'base', do: 'box', from: [-15, -15, -5], to: [15, 15, 0] }] },
			{ name: 'key', color: '#dddddd', density: 1.24, friction: 0.5, at: [0, 0, 'k'], steps: [{ name: 'cap', do: 'box', from: [-9, -9, 10], to: [9, 9, 18] }] }
		],
		// 10 mm long at rest and 14 mm free: 4 mm short, 0.3 N; at the bottom 8 mm short, 0.6 N.
		springs: [{ objects: ['frame', 'key'], from: [0, 0, 0], to: [0, 0, 10], rate: 0.075, length: 14, damping }]
	});

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-world-hand-'));
		await fs.writeFile(join(folder, 'key.world.json'), JSON.stringify(key()));
		// The key's spring with its own damping, as a key switch's stem damps it, near critical for the key: it settles where it stops.
		await fs.writeFile(join(folder, 'damped.world.json'), JSON.stringify(key(0.001)));
		// An encoder's knob of aluminium on a shaft without ends, which only the hand turns.
		await fs.writeFile(join(folder, 'knob.world.json'), JSON.stringify({
			world: 1,
			parameters: { knob: 0 },
			objects: [
				{ name: 'panel', color: '#333333', steps: [{ name: 'plate', do: 'box', from: [-20, -20, -5], to: [20, 20, 0] }] },
				{ name: 'knob', color: '#aaaaaa', density: 2.7, friction: { static: 0.61, dynamic: 0.47 }, turn: { around: 'z', at: [0, 0, 0], angle: 'knob' }, steps: [{ name: 'cap', do: 'cylinder', from: [0, 0, 1], to: [0, 0, 14], radius: 10 }] }
			]
		}));
		// A lever of 60 mm and 6 mm wide on a hinge about z, whose edge, 3 mm from its line, meets the corner of a block at (40, 20) as it
		// turns: where -40 sin a + 20 cos a = 3, a = 22.72 degrees.
		await fs.writeFile(join(folder, 'lever.world.json'), JSON.stringify({
			world: 1,
			gravity: [0, 0, 0],
			parameters: { a: { value: 0, range: [0, 120] } },
			objects: [
				{ name: 'base', color: '#888888', steps: [{ name: 'plate', do: 'box', from: [-20, -20, -10], to: [80, 20, -5] }] },
				{ name: 'lever', color: '#cc8844', density: 2.7, friction: { static: 0.61, dynamic: 0.47 }, turn: { around: 'z', at: [0, 0, 0], angle: 'a' }, steps: [{ name: 'bar', do: 'box', from: [0, -3, 0], to: [60, 3, 6] }] },
				{ name: 'block', color: '#444444', steps: [{ name: 'stop', do: 'box', from: [30, 20, 0], to: [40, 30, 6] }] }
			]
		}));
		// A box of 100 g, 100 by 100 by 20 mm, lying loose on a floor, both of friction 0.5.
		await fs.writeFile(join(folder, 'box.world.json'), JSON.stringify({
			world: 1,
			objects: [
				{ name: 'floor', color: '#777777', friction: 0.5, steps: [{ name: 'slab', do: 'box', from: [-100, -400, -10], to: [100, 400, 0] }] },
				{ name: 'box', color: '#3366aa', moves: 'free', mass: 100, friction: 0.5, steps: [{ name: 'body', do: 'box', from: [-50, -50, 0], to: [50, 50, 20] }] }
			]
		}));
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	const run = async (request: object) => {
		const result = await runBaseHalfWorldCommand(JSON.stringify(request), folder);
		return result.output as IBaseHalfWorldRunReport & { readonly error?: string; readonly errors?: unknown };
	};
	type Grip = Extract<IBaseHalfWorldRunHand, { readonly at: number; readonly start: number }>;

	test('a knob of no load turned 360 degrees in 1 s follows the path of least jerk within 0.1 degree, held at its rim with a person\'s strength, and the hand holds it with almost nothing (criterion 42)', async () => {
		const report = await run({ run: 'knob.world.json', for: 1.5, every: 0.01, hand: [{ at: 0.2, move: 'knob', by: 360, in: 1 }] });
		assert.strictEqual(report.error, undefined, report.error);
		const samples = report.joints['knob'].samples;
		samples.forEach((value, index) => {
			const path = baseHalfWorldHandPath(0, 360, 0.2, 1, index * 0.01).value;
			assert.ok(Math.abs(value - path) < 0.1, `${index * 0.01} s: ${value} against ${path}`);
		});
		const grip = report.hand![0] as Grip;
		// The hand holds the knob by its rim, 10 mm from its axis, with a person's 40 N: 0.4 N·m.
		assert.deepStrictEqual([grip.move, grip.start, grip.to, grip.reached, grip.unit, grip.reach, grip.typical], ['knob', 0, 360, 1.2, 'N·m', 10, 'a person\'s 40 N at 10 mm from the axis, 0.4 N·m']);
		assert.ok(Math.abs(grip.end - 360) < 0.01 && grip.force < 1e-4, JSON.stringify(grip));
		assert.deepStrictEqual([report.ok, report.findings], [true, []]);
	});

	test('a hand that holds a key against its spring gives the spring\'s force: 0.45 N at 2 mm and 0.6 N at its bottom, within 1% (criterion 42)', async () => {
		// Held at 2 mm: 0.3 + 0.075 * 2 N.
		const held = await run({ run: 'key.world.json', for: 0.3, hand: [{ at: 0.02, move: 'k', to: -2, in: 0.04 }] });
		const middle = held.hand![0] as Grip;
		assert.ok(Math.abs(middle.force - 0.45) <= 0.0045 && Math.abs(middle.end + 2) < 0.01, JSON.stringify(middle));
		// Pressed to its bottom: 0.3 + 0.075 * 4 N, the grip a few micrometres above it, at its give of 0.1 mm at a person's 40 N: 0.6 / 40 * 0.1 mm.
		const pressed = await run({ run: 'key.world.json', for: 0.3, hand: [{ at: 0.02, move: 'k', to: -4, in: 0.04 }] });
		const bottom = pressed.hand![0] as Grip;
		assert.ok(Math.abs(bottom.force - 0.6) <= 0.006 && Math.abs(bottom.end - (-4 + 0.6 / BASEHALF_WORLD_HAND_FORCE * 0.1)) < 0.001, JSON.stringify(bottom));
		assert.deepStrictEqual([bottom.reached, bottom.reach, bottom.typical, pressed.ok], [0.06, undefined, 'a person\'s 40 N', true]);
		// Let go, the spring takes the key back to its top.
		const released = await run({ run: 'damped.world.json', for: 0.5, hand: [{ at: 0.02, move: 'k', to: -4, in: 0.04, for: 0.1 }] });
		assert.ok(Math.abs(released.joints['k'].end) < 0.01, JSON.stringify(released.joints['k']));
	});

	test('a finger of 0.4 N stops the key where its spring gives 0.4 N, 1.333 mm down, and is held there: `stalled` with its force (criteria 42, 50)', async () => {
		const report = await run({ run: 'damped.world.json', for: 0.6, hand: [{ at: 0.02, move: 'k', to: -4, in: 0.04, most: 0.4 }] });
		const grip = report.hand![0] as Grip;
		// 0.3 + 0.075 x = 0.4, x = 1.333 mm.
		assert.ok(Math.abs(grip.end + 1 / 0.75) < 0.005 && grip.force === 0.4 && grip.stalled !== undefined, JSON.stringify(grip));
		assert.deepStrictEqual(report.findings.map(finding => [finding.kind, finding.where]), [['stalled', 'hand[0]']]);
		assert.match(report.findings[0].message, /the mechanism's load \(its springs, its weight, its friction\) holds it at -1\.33\d+, short of -4, and the hand pushes with its most, 0\.4 N/);
		assert.strictEqual(report.ok, false);
	});

	test('a lever that a hand turns against a block stands where the block holds it, the hand pushing with its most, a person\'s 40 N times its reach: `stalled`, which names the block (criterion 50)', async () => {
		// The lever's end meets the block's corner at (40, 20) where -40 sin a + 20 cos a = 3: a = 22.72 degrees. Pushed lightly, with the
		// request's 0.032 N·m, it stands there, the contact a few hundredths of a degree beyond.
		const meets = Math.acos(3 / Math.sqrt(2000)) * 180 / Math.PI - Math.atan2(40, 20) * 180 / Math.PI;
		const light = (await run({ run: 'lever.world.json', for: 1, hand: [{ at: 0.1, move: 'a', to: 90, in: 0.3, most: 0.032 }] })).hand![0] as Grip;
		assert.ok(Math.abs(meets - 22.72) < 0.01 && Math.abs(light.end - meets) < 0.2, `${light.end} against ${meets}`);
		assert.deepStrictEqual([light.force, light.most, light.typical, light.stalled! > 0.3 && light.stalled! < 0.45], [0.032, 0.032, undefined, true]);
		// A person's hand holds the lever at its end, its corner 60.07 mm from the axis, (60² + 3²)^0.5: 40 N there is 2.403 N·m.
		const report = await run({ run: 'lever.world.json', for: 1, hand: [{ at: 0.1, move: 'a', to: 90, in: 0.3 }] });
		const grip = report.hand![0] as Grip;
		assert.ok(Math.abs(grip.reach! - Math.hypot(60, 3)) < 0.001, String(grip.reach));
		assert.deepStrictEqual([grip.force, grip.most, grip.stalled !== undefined], [2.4, 2.4, true]);
		assert.deepStrictEqual(report.findings.map(finding => [finding.kind, finding.where]), [['stalled', 'hand[0]']]);
		assert.match(report.findings[0].message, /block, which lever meets, holds it at 2\d\.\d+, short of 90, and the hand pushes with its most, 2\.4 N·m, a person's 40 N at 60\.1 mm from the axis, 2\.4 N·m/);
		// The block's corner holds it, before its other corner, (30, 20), would at 28.92 degrees; the contact gives under the 54 N the
		// hand puts on the corner of a lever of 6 g, some degrees, by the contacts' stiffness of 300 Hz (docs/specs/world-physics.md, "Limits").
		const other = Math.atan2(20, 30) * 180 / Math.PI - Math.asin(3 / Math.hypot(30, 20)) * 180 / Math.PI;
		assert.ok(grip.end > meets && grip.end < other, `${grip.end} between ${meets} and ${other}`);
		// Held at a point 30 mm from the axis, the same hand turns it with 1.2 N·m.
		const nearer = (await run({ run: 'lever.world.json', for: 1, hand: [{ at: 0.1, move: 'a', to: 90, in: 0.3, point: [30, 0, 3] }] })).hand![0] as Grip;
		assert.deepStrictEqual([nearer.reach, nearer.force, nearer.most, nearer.typical, nearer.stalled !== undefined], [30, 1.2, 1.2, 'a person\'s 40 N at 30 mm from the axis, 1.2 N·m', true]);
		assert.ok(nearer.end > meets && nearer.end < grip.end, String(nearer.end));
	});

	test('a push of 1 N along a box\'s floor, above its friction of 0.49 N, moves it as the force less its friction does (criterion 51)', async () => {
		// 1 N less 0.5 * 0.1 kg * 9.81 m/s² over 0.1 kg is 5.095 m/s²; in 0.2 s, 101.9 mm.
		const report = await run({ run: 'box.world.json', for: 0.6, hand: [{ at: 0.1, push: 'box', point: [0, 0, 10], force: [0, 1, 0], for: 0.2 }] });
		assert.strictEqual(report.error, undefined, report.error);
		const push = report.hand![0] as Extract<IBaseHalfWorldRunHand, { readonly push: string }>;
		const byHand = 0.5 * (1 - 0.5 * 0.1 * 9.81) / 0.1 * 0.2 * 0.2 * 1000;
		assert.ok(Math.abs(push.moved - byHand) < 0.02 * byHand, `${push.moved} mm against ${byHand}`);
		assert.deepStrictEqual([push.push, push.at, push.until, push.force, push.point], ['box', 0.1, 0.3, [0, 1, 0], [0, 0, 10]]);
		// A push below the friction moves nothing.
		const weak = await run({ run: 'box.world.json', for: 0.4, hand: [{ at: 0.1, push: 'box', point: [0, 0, 10], force: [0, 0.4, 0], for: 0.2 }] });
		assert.ok((weak.hand![0] as Extract<IBaseHalfWorldRunHand, { readonly push: string }>).moved < 0.05, JSON.stringify(weak.hand));
	});

	test('the same request with a hand gives the same report, byte for byte (criterion 57)', async () => {
		const request = { run: 'lever.world.json', for: 0.6, hand: [{ at: 0.1, move: 'a', to: 90, in: 0.3 }] };
		assert.strictEqual(JSON.stringify(await run(request)), JSON.stringify(await run(request)));
	});

	test('`hand` is read and each wrong field refused in words (criterion 52)', async () => {
		const world = readBaseHalfWorld(JSON.stringify(key())).world!;
		const problem = (hand: unknown) => readBaseHalfWorldHand(hand, 1, world).problem;
		assert.strictEqual(problem(undefined), undefined);
		assert.match(problem({})!, /"hand" is a list/);
		assert.match(problem([{ at: 0.1 }])!, /hand\[0\] is one action: .* it gives none of them/);
		assert.match(problem([{ at: 0.1, move: 'k', hold: 'k' }])!, /it gives "move" and "hold"/);
		assert.match(problem([{ at: 0.1, move: 'k', to: 1, by: 1 }])!, /gives one of "to", .* and "by"/);
		assert.match(problem([{ at: 0.1, move: 'k' }])!, /gives one of "to"/);
		assert.match(problem([{ at: 0.1, move: 'lid', to: 1 }])!, /"lid" is no parameter of the world's own file, which the hand moves as a joint; the world's own parameters are "k"/);
		assert.match(problem([{ at: 0.1, push: 'lid', force: [0, 0, 1] }])!, /"lid" is no object of the world's own file, which the hand pushes; its objects are "frame", "key"/);
		assert.match(problem([{ at: 0.1, push: 'key', force: [0, 1] }])!, /gives its "force", three numbers in newtons/);
		assert.match(problem([{ at: 0.1, push: 'key', force: [0, 0, 1], point: 'top' }])!, /"point" is the point of the object/);
		assert.match(problem([{ at: 2, hold: 'k' }])!, /"at" is when the hand acts, in seconds, from 0 to before the end of the run of 1 s/);
		assert.match(problem([{ at: 0.1, move: 'k', to: 1, in: -1 }])!, /"in" is the seconds the hand takes along its path, 0 or more/);
		assert.match(problem([{ at: 0.1, move: 'k', to: 1, most: 0 }])!, /"most" is the most force/);
		assert.match(problem([{ at: 0.1, hold: 'k', to: 1 }])!, /"to" does not go with a "hold", which takes "point", "most", "for"/);
		assert.match(problem([{ at: 0.1, move: 'k', to: 1, point: [1, 2] }])!, /"point" is where the hand holds the joint's body, three numbers in millimetres/);
		assert.match(problem([{ at: 0.1, release: 'k', grip: 1 }])!, /"grip" is no field of an action of the hand/);
		assert.deepStrictEqual(readBaseHalfWorldHand([{ at: 0.1, move: 'k', by: -1, in: 0.2, most: 2, for: 0.5 }, { at: 0.8, release: 'k' }], 1, world).hand,
			[{ index: 0, at: 0.1, for: 0.5, move: 'k', by: -1, in: 0.2, most: 2 }, { index: 1, at: 0.8, release: 'k' }]);
	});

	test('the path of least jerk sets off and comes to rest with no speed, and passes half the way at half the time', () => {
		assert.deepStrictEqual(baseHalfWorldHandPath(0, 10, 1, 2, 1), { value: 0, speed: 0 });
		assert.deepStrictEqual(baseHalfWorldHandPath(0, 10, 1, 2, 2), { value: 5, speed: 10 / 2 * 30 / 16 });
		assert.deepStrictEqual(baseHalfWorldHandPath(0, 10, 1, 2, 3), { value: 10, speed: 0 });
		assert.deepStrictEqual(baseHalfWorldHandPath(0, 10, 1, 0, 1), { value: 10, speed: 0 });
	});
});
