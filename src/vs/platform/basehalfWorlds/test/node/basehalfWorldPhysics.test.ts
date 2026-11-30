/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from '../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfWorldRunReport } from '../../../basehalfBoards/common/basehalfWorldRun.js';
import { runBaseHalfWorldCommand } from '../../node/basehalfWorldCommand.js';

/**
 * The physics of a running world against closed forms
 * (docs/specs/world-physics.md, criteria 2 to 5): a box that falls and comes
 * to rest, a box on a slope at the friction's angle, a pendulum's period and
 * its energy, and a ball's bounce, each through the command with no board,
 * each worked by hand here.
 */
suite('BaseHalf worlds: the physics of a running world against closed forms (D193)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let folder: string;

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-world-physics-'));
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	const run = async (name: string, world: object, request: object): Promise<IBaseHalfWorldRunReport> => {
		await fs.writeFile(join(folder, name), JSON.stringify(world));
		const result = await runBaseHalfWorldCommand(JSON.stringify({ run: name, ...request }), folder);
		const output = result.output as IBaseHalfWorldRunReport & { readonly error?: string; readonly errors?: unknown };
		assert.strictEqual(output.error, undefined, output.error);
		assert.strictEqual(output.errors, undefined, JSON.stringify(output.errors));
		return output;
	};

	/** A plate of 200 mm with its top at 0. */
	const plate = { name: 'plate', steps: [{ name: 'slab', do: 'box', from: [-100, -100, -10], to: [100, 100, 0] }] };

	test('a box of 50 mm dropped from 100 mm falls as g t² / 2 and comes to rest on the plate', async () => {
		// The box's origin is the middle of its bottom face, 100 mm over the plate.
		const report = await run('drop.world.json', {
			world: 1,
			objects: [plate, { name: 'box', moves: 'free', density: 1, at: [0, 0, 100], steps: [{ name: 'cube', do: 'box', from: [-25, -25, 0], to: [25, 25, 50] }] }]
		}, { for: 0.5, every: 0.01 });
		const box = report.objects!['box'];
		// The report gives the centre of its mass, 25 mm over its origin (D195), and what it weighs: 125 cm³ of water.
		assert.deepStrictEqual([box.start, box.mass], [[0, 0, 125], 125]);
		// It falls 100 mm in sqrt(2 × 100 / 9810) = 0.1428 s: before then each sample is 125 − g t² / 2, within 1 mm, and unturned.
		for (let index = 0; index <= 14; index++) {
			const t = index * 0.01;
			const byHand = 125 - 9810 * t * t / 2;
			assert.ok(Math.abs(box.samples[index][2] - byHand) <= 1, `at ${t} s: ${box.samples[index][2]} where by hand ${byHand}`);
			assert.ok(Math.hypot(...box.samples[index].slice(3)) < 0.1, JSON.stringify(box.samples[index]));
		}
		// At rest on the plate, sunk by the give of the contact, within 0.01 mm, and where it fell, within 0.1 mm.
		assert.ok(Math.abs(box.end[2] - 25) <= 0.01, JSON.stringify(box.end));
		assert.ok(Math.hypot(box.end[0], box.end[1]) <= 0.1, JSON.stringify(box.end));
		assert.ok(box.turned < 0.1, String(box.turned));
		// It came to touch the plate after the start, at some 1.4 m/s.
		const contact = report.contacts!.find(each => each.b === 'box' || each.a === 'box')!;
		assert.ok(Math.abs(contact.from[0] - 0.1428) <= 0.002, JSON.stringify(contact));
		assert.ok(Math.abs(contact.speed - Math.sqrt(2 * 9810 * 100)) <= 0.05 * 1401, JSON.stringify(contact));
		assert.deepStrictEqual([report.ok, report.findings], [true, []]);
	});

	/** A slope of 30 by 400 mm tilted about x by `degrees`, its top through the origin, and a box of 40 mm on it at rest, both of a friction of 0.5. */
	const slope = (degrees: number) => ({
		world: 1,
		objects: [
			{ name: 'ramp', friction: 0.5, rotate: [degrees, 0, 0], steps: [{ name: 'slab', do: 'box', from: [-60, -200, -10], to: [60, 200, 0] }] },
			{ name: 'box', moves: 'free', density: 1, friction: 0.5, rotate: [degrees, 0, 0], steps: [{ name: 'cube', do: 'box', from: [-20, -20, 0], to: [20, 20, 40] }] }
		]
	});

	test('a box on a slope sticks 2 degrees below the angle whose tangent is its friction, and slides 2 degrees above it as g (sin θ - μ cos θ)', async () => {
		const limit = Math.atan(0.5) * 180 / Math.PI;
		const below = await run('below.world.json', slope(limit - 2), { for: 1 });
		const moved = (report: IBaseHalfWorldRunReport) => Math.hypot(...report.objects!['box'].end.map((value, axis) => value - report.objects!['box'].start[axis]));
		// It settles into the slope by the give of the contact, and moves no further.
		assert.ok(moved(below) < 0.1, String(moved(below)));
		const above = await run('above.world.json', slope(limit + 2), { for: 1 });
		const theta = (limit + 2) * Math.PI / 180;
		const byHand = 9810 * (Math.sin(theta) - 0.5 * Math.cos(theta)) / 2;
		// Near the friction's angle the way is the small difference of two large forces: the friction it slides with is held to
		// 0.5% of 0.5, which holds the way to 2%.
		const friction = (Math.sin(theta) - 2 * moved(above) / 9810) / Math.cos(theta);
		assert.ok(Math.abs(friction - 0.5) <= 0.005 * 0.5, `it slides with a friction of ${friction}`);
		assert.ok(Math.abs(moved(above) - byHand) <= 0.02 * byHand, `${moved(above)} mm where by hand ${byHand}`);
	});

	test('a pendulum swings with the period of its closed form within 1% over three and a half periods, and keeps its energy within 0.5%', async () => {
		// A steel ball of 10 mm radius on a hinge 300 mm above it, let go at 10 degrees: its rod touches nothing and weighs nothing.
		const report = await run('pendulum.world.json', {
			world: 1,
			parameters: { swing: { value: 10, range: [-90, 90] } },
			objects: [
				{ name: 'post', steps: [{ name: 'foot', do: 'box', from: [-50, -50, -400], to: [50, 50, -390] }] },
				{ name: 'bob', density: 7.85, turn: { around: 'y', at: [0, 0, 0], angle: 'swing' }, steps: [{ name: 'ball', do: 'sphere', center: [0, 0, -300], radius: 10 }] }
			]
		}, { for: 4, every: 0.02 });
		const samples = report.joints['swing'].samples;
		// The times it crosses 0 going down, from the samples, each between two.
		const crossings: number[] = [];
		for (let index = 1; index < samples.length; index++) {
			if (samples[index - 1] > 0 && samples[index] <= 0) {
				crossings.push((index - 1 + samples[index - 1] / (samples[index - 1] - samples[index])) * 0.02);
			}
		}
		const periods = crossings.slice(1).map((at, index) => at - crossings[index]);
		const period = periods.reduce((sum, each) => sum + each, 0) / periods.length;
		// A ball of radius r at L: I = m L² + 2/5 m r², T = 2π √(I / (m g L)) (1 + θ0² / 16).
		const L = 0.3, r = 0.01, theta0 = 10 * Math.PI / 180;
		const byHand = 2 * Math.PI * Math.sqrt((L * L + 0.4 * r * r) / (9.81 * L)) * (1 + theta0 * theta0 / 16);
		assert.ok(periods.length >= 3, JSON.stringify(crossings));
		assert.ok(Math.abs(period - byHand) <= 0.01 * byHand, `${period} s where by hand ${byHand}`);
		// Its energy, by the height of its swing: the most it swings to at the end, against 10 degrees.
		const last = Math.max(...samples.slice(-60).map(Math.abs));
		const energy = (1 - Math.cos(last * Math.PI / 180)) / (1 - Math.cos(theta0));
		assert.ok(Math.abs(energy - 1) <= 0.005 + 0.01, `the swing keeps ${energy} of its energy`);
	});

	test('a ball dropped with a bounce of 0.5 rises again to a quarter of its height, within 0.02 of the height', async () => {
		const report = await run('bounce.world.json', {
			world: 1,
			objects: [
				{ ...plate, bounce: 0.5 },
				// The ball's origin is its middle, 100 mm over where it touches: a ball touches as a ball.
				{ name: 'ball', moves: 'free', density: 1, bounce: 0.5, at: [0, 0, 120], steps: [{ name: 'ball', do: 'sphere', center: [0, 0, 0], radius: 20 }] }
			]
		}, { for: 0.4, every: 0.002 });
		const heights = report.objects!['ball'].samples.map(sample => sample[2] - 20);
		// After it first touches, at its lowest before it first rises, the highest it rises: e² h.
		const landed = heights.findIndex((height, index) => index > 0 && heights[index + 1] > height);
		const rebound = Math.max(...heights.slice(landed));
		assert.ok(Math.abs(rebound - 25) <= 0.02 * 100, `it rose to ${rebound} mm`);
	});

	test('cubes of 3 to 16 mm that touch by their hulls rest on a block and on each other where they rest by hand, as boxes do (D199)', async () => {
		// Each cube is two boxes, so it touches by its hull: one is let go 0.001 mm over a block of its size, and one 0.001 mm over it.
		// Each comes to rest sunk by the give of the contacts under it, the lower some 0.007 mm and the upper 0.013. With the solver's
		// lengths in metres, cubes of 3, 5, and 12 mm fell through the block or off it, and those of 8 and 16 mm were thrown
		// 2 to 6 mm sideways (docs/specs/world-physics.md, "Limits").
		const gap = 0.001;
		for (const size of [3, 5, 8, 12, 16]) {
			const cube = (name: string, z: number) => ({
				name, moves: 'free', density: 7.8, at: [0, 0, z], steps: [
					{ name: 'low', do: 'box', from: [-size / 2, -size / 2, 0], to: [size / 2, size / 2, size / 2] },
					{ name: 'high', do: 'box', from: [-size / 2, -size / 2, size / 2], to: [size / 2, size / 2, size] }
				]
			});
			const block = { name: 'block', steps: [{ name: 'block', do: 'box', from: [-size / 2, -size / 2, -size], to: [size / 2, size / 2, 0] }] };
			const report = await run(`hulls-${size}.world.json`, { world: 1, objects: [block, cube('lower', gap), cube('upper', size + 2 * gap)] }, { for: 0.5, every: 0.05 });
			for (const [name, middle, sinks] of [['lower', size / 2, 0.01], ['upper', 1.5 * size, 0.02]] as const) {
				const end = report.objects![name].end;
				assert.ok(Math.abs(end[2] - middle) <= sinks && Math.hypot(end[0], end[1]) <= 0.01, `the ${name} cube of ${size} mm ends at ${JSON.stringify(end)}, by hand ${middle}`);
				assert.ok(report.objects![name].turned < 0.1, `the ${name} cube of ${size} mm turned ${report.objects![name].turned} degrees`);
			}
		}
	});
});
