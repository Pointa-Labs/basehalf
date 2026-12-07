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
 * The bodies of a running world (docs/specs/world-physics.md, D195), each by
 * the smallest world that shows it, through the command: what a belt
 * carries, how deep a stack of blocks sinks, a wheel on a gentle slope, an
 * object fixed to a moving body by `on`, the friction of a pair, a slide's
 * joint pushed aside, what the report says of each body, and what it says of
 * shapes that lie in each other where their solids do not.
 */
suite('BaseHalf worlds: the bodies of a running world (D195)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let folder: string;

	/** A board of a supply of 6 V and a motor across it, which turns at its 200 rpm from the start. */
	const motorBoard = JSON.stringify({
		board: 1,
		outline: { rect: [30, 20] },
		parts: [
			{ name: 'J1', footprint: 'pinrow2', at: [-8, 0], pins: { VM: 1, GND: 2 }, model: { is: 'supply', volts: { VM: 6, GND: 0 } } },
			{ name: 'M1', footprint: 'pinrow2', at: [8, 0], value: 'motor', model: 'motor' }
		],
		nets: [{ name: 'VM', pins: ['J1.VM', 'M1.1'], width: 0.5 }, { name: 'GND', pins: ['J1.GND', 'M1.2'], width: 0.5 }]
	});

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-world-bodies-'));
		await fs.writeFile(join(folder, 'motor.board.json'), motorBoard);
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
	/** The belt's motor, 40 mm of belt a turn: 133 mm/s at its 200 rpm. */
	const beltDrive = { part: 'pcb.M1', joint: 'belt', per: 40 };
	const pcb = { name: 'pcb', board: 'motor.board.json', at: [0, 0, -200] };

	test('a belt carries what touches its top, and nothing it touches by its side or that has left it; the report\'s contacts say the same', async () => {
		// A block whose centre lies 5 mm past the belt's edge tips off it onto the floor 40 mm below; one in the middle rides it.
		const edge = await run('edge.world.json', {
			world: 1,
			parameters: { belt: 0 },
			objects: [
				{ name: 'floor', steps: [{ name: 'slab', do: 'box', from: [-100, -150, -50], to: [500, 150, -40] }] },
				{ name: 'belt', surface: { joint: 'belt', along: [1, 0, 0] }, steps: [{ name: 'top', do: 'box', from: [0, -30, -8], to: [400, 30, 0] }] },
				{ name: 'over', moves: 'free', mass: 33, at: [200, -35, 0.5], steps: [{ name: 'cube', do: 'box', from: [-15, -15, 0], to: [15, 15, 30] }] },
				{ name: 'riding', moves: 'free', mass: 33, at: [100, 0, 0.5], steps: [{ name: 'cube', do: 'box', from: [-15, -15, 0], to: [15, 15, 30] }] },
				pcb
			],
			drives: [beltDrive]
		}, { for: 1.5, every: 0.25 });
		const belt = edge.joints['belt'].end, over = edge.objects!['over'], riding = edge.objects!['riding'];
		assert.ok(belt > 190, String(belt));
		// The block that tipped off was carried while it touched the top, 0.1 s, and lies on its side where it fell from then on.
		const touched = edge.contacts!.find(contact => contact.a === 'belt' && contact.b === 'over')!;
		assert.ok(touched.to.length === 1 && touched.to[0]! <= 0.11, JSON.stringify(edge.contacts));
		assert.ok(over.end[0] - over.start[0] < 20 && over.samples.slice(1).every(sample => sample[0] === over.end[0]), JSON.stringify(over.samples));
		assert.ok(Math.abs(over.turned - 90) < 1, String(over.turned));
		// The one in the middle went as far as the belt.
		assert.ok(Math.abs(riding.end[0] - riding.start[0] - belt) < 1, JSON.stringify([riding.end, belt]));

		// The floor and the belt sloping 10° about x: a block on a smooth floor beside the belt slides into its side and rests
		// against it, and the belt runs on beside it without carrying it.
		const side = await run('side.world.json', {
			world: 1,
			parameters: { belt: 0 },
			objects: [
				{ name: 'floor', rotate: [10, 0, 0], steps: [{ name: 'slab', do: 'box', from: [-300, -150, -10], to: [300, 150, 0] }] },
				{ name: 'belt', rotate: [10, 0, 0], surface: { joint: 'belt', along: [1, 0, 0] }, steps: [{ name: 'top', do: 'box', from: [-250, -30, 0], to: [250, 30, 20] }] },
				{ name: 'beside', moves: 'free', mass: 100, rotate: [10, 0, 0], steps: [{ name: 'cube', do: 'box', from: [-20, 31, 0], to: [20, 71, 15] }] },
				pcb
			],
			drives: [beltDrive],
			pairs: [{ objects: ['beside', 'floor'], friction: 0 }]
		}, { for: 1.5 });
		const beside = side.objects!['beside'];
		assert.ok(side.joints['belt'].end > 190 && Math.abs(beside.end[0] - beside.start[0]) < 0.5, JSON.stringify([side.joints['belt'].end, beside]));
		// It touches the belt by its side to the end, once it leans on it after the start, and the floor it rests on from the start (D209).
		assert.deepStrictEqual(side.contacts!.map(contact => [contact.a, contact.b, contact.from[0] === 0, contact.to[contact.to.length - 1]]), [['floor', 'beside', true, 1.5], ['belt', 'beside', false, 1.5]]);
	});

	test('a stack of four blocks of 33 g sinks no more than 0.05 mm in all: the solver leaves a thousandth of the size of the machine\'s smallest moving part', async () => {
		// Blocks of 30 mm, 33.48 g each, let go half a millimetre apart: the length unit is 30 mm, so the depth a contact leaves is
		// 0.03 mm; at rest each contact gives what its stiffness asks of the weight on it.
		const block = (name: string, z: number) => ({ name, moves: 'free', density: 1.24, at: [0, 0, z], steps: [{ name: 'body', do: 'box', from: [-15, -15, 0], to: [15, 15, 30] }] });
		const report = await run('stack.world.json', { world: 1, objects: [plate, block('b1', 0.5), block('b2', 31), block('b3', 61.5), block('b4', 92)] }, { for: 2 });
		const sunk = ['b1', 'b2', 'b3', 'b4'].map((name, index) => 15 + 30 * index - report.objects![name].end[2]);
		assert.ok(sunk.every((depth, index) => depth > 0 && depth <= 0.02 * (index + 1)) && sunk[3] <= 0.05, JSON.stringify(sunk));
		assert.ok(['b1', 'b2', 'b3', 'b4'].every(name => Math.hypot(report.objects![name].end[0], report.objects![name].end[1]) < 0.1), JSON.stringify(report.objects));
	});

	test('a wheel on a slope of half a degree rolls on for the whole run: no body that a force is on stops', async () => {
		// A solid wheel of 30 mm on a ramp of 0.5°: it gathers speed from the start to the end, and turns as it rolls. Rapier put a body
		// that moved slower than its bounds for a while to sleep, and a wheel on such a slope stopped dead after 0.5 s.
		const report = await run('wheel.world.json', {
			world: 1,
			objects: [
				{ name: 'ramp', rotate: [0, 0.5, 0], steps: [{ name: 'slab', do: 'box', from: [-600, -60, -10], to: [600, 60, 0] }] },
				{ name: 'wheel', moves: 'free', density: 1, rotate: [0, 0.5, 0], steps: [{ name: 'disc', do: 'cylinder', from: [0, -10, 30], to: [0, 10, 30], radius: 30 }] }
			]
		}, { for: 2, every: 0.25 });
		const wheel = report.objects!['wheel'];
		const way = wheel.samples.map(sample => sample[0] - wheel.start[0]);
		const steps = way.slice(1).map((at, index) => at - way[index]);
		assert.ok(steps.every((step, index) => index === 0 || step > steps[index - 1]), JSON.stringify(way));
		// By hand a solid cylinder gathers 2/3 g sin θ: 114.14 mm in 2 s, within 1% (D222; the solver's contact of a cylinder once drove it to 197.6 mm).
		const byHand = 2 / 3 * 9810 * Math.sin(0.5 * Math.PI / 180) * 2 * 2 / 2;
		assert.ok(Math.abs(way[way.length - 1] / byHand - 1) < 0.01, JSON.stringify([way, byHand]));
		// It rolls without slipping: the way over its radius is its turn, which the report gives as the angle it stands turned by, up to 180°.
		const turn = way[way.length - 1] / 30 * 180 / Math.PI % 360;
		assert.ok(Math.abs(Math.min(turn, 360 - turn) - wheel.turned) < 0.5, JSON.stringify([way, wheel.turned]));
	});

	test('an object on a moving body by "on" and no joint is fixed to it: one body, of their mass and centre, its parts named, and no space shared', async () => {
		const report = await run('on.world.json', {
			world: 1,
			objects: [
				plate,
				{ name: 'chassis', moves: 'free', mass: 200, at: [0, 0, 20], steps: [{ name: 'body', do: 'box', from: [-40, -20, 0], to: [40, 20, 20] }] },
				{ name: 'battery', on: 'chassis', mass: 100, at: [0, 0, 40], steps: [{ name: 'cell', do: 'box', from: [-30, -10, 0], to: [30, 10, 30] }] }
			]
		}, { for: 0.5 });
		const chassis = report.objects!['chassis'];
		// 200 g with its centre at 30 and 100 g at 55: 300 g at 38.33; it falls 20 mm onto the plate, the battery with it.
		assert.deepStrictEqual([chassis.mass, chassis.parts, chassis.start, Object.keys(report.objects!)], [300, ['battery'], [0, 0, 38.333], ['chassis']]);
		assert.ok(Math.abs(chassis.end[2] - 18.333) < 0.02 && Math.hypot(chassis.end[0], chassis.end[1]) < 0.5, JSON.stringify(chassis.end));
		// The one note is of the friction that the two that touched did not give (D227); the battery touches nothing.
		assert.deepStrictEqual(report.notes, ['plate and chassis touched with no "friction" given: each surface took a typical 0.5.']);
	});

	test('a pair\'s friction holds where its two touch, in place of the mean of their two surfaces\'; a pair that is not one is refused in words', async () => {
		// A box of 40 mm on a ramp of 20°: both of a friction of 0.5, it sticks, tan 20° being 0.364; with a pair of 0.2 it slides
		// as g (sin 20° - 0.2 cos 20°) = 1511.5 mm/s², 47.2 mm in 0.25 s.
		const slope = (pairs?: object[]) => ({
			world: 1,
			objects: [
				{ name: 'ramp', friction: 0.5, rotate: [20, 0, 0], steps: [{ name: 'slab', do: 'box', from: [-60, -200, -10], to: [60, 200, 0] }] },
				{ name: 'box', moves: 'free', density: 1, friction: 0.5, rotate: [20, 0, 0], steps: [{ name: 'cube', do: 'box', from: [-20, -20, 0], to: [20, 20, 40] }] }
			],
			...pairs ? { pairs } : {}
		});
		const along = (report: IBaseHalfWorldRunReport) => {
			const box = report.objects!['box'];
			return Math.hypot(box.end[1] - box.start[1], box.end[2] - box.start[2]);
		};
		assert.ok(along(await run('stick.world.json', slope(), { for: 0.25 })) < 0.01);
		const slid = along(await run('slide.world.json', slope([{ objects: ['box', 'ramp'], friction: 0.2 }]), { for: 0.25 }));
		assert.ok(Math.abs(slid - 1511.5 * 0.25 * 0.25 / 2) <= 0.02 * 47.2, String(slid));
		await fs.writeFile(join(folder, 'wrong.world.json'), JSON.stringify(slope([{ objects: ['box', 'lid'], friction: 0.2 }, { objects: ['ramp', 'box'], friction: -1 }])));
		const refused = await runBaseHalfWorldCommand(JSON.stringify({ run: 'wrong.world.json' }), folder);
		assert.deepStrictEqual((refused.output as { errors: readonly { path: string; message: string }[] }).errors.map(error => [error.path, error.message]), [
			['pairs[0].objects', '"objects" names the two objects of the world whose surfaces touch with this friction, as ["box", "plate"]; the objects are "ramp", "box".'],
			['pairs[1].friction', '"friction" is the coefficient of friction where the two touch, 0 or more, in place of the mean of their two surfaces\' own; or { "static": 0.61, "dynamic": 0.47 }, the first at rest and the second while they slide.']
		]);
	});

	test('a slide\'s joint is how far its point went along its axis: a pusher far from the world\'s origin whose block a wall stops reads no speed beyond its motor\'s', async () => {
		// The pusher, 300 mm from the origin, pushes a low block that lies to one side of its middle into a wall at 40: the wall's force
		// turns the pusher about z within the give of its joint. Measured at the origin of its frame, that turn moved it by a
		// millimetre, and its motor read 1031 rpm of its 200 for a step.
		const report = await run('wedge.world.json', {
			world: 1,
			parameters: { push: { value: 0, range: [0, 150] } },
			objects: [
				{ name: 'table', steps: [{ name: 'top', do: 'box', from: [-120, 260, -10], to: [100, 340, 0] }] },
				{ name: 'wall', steps: [{ name: 'stop', do: 'box', from: [40, 260, 0], to: [50, 340, 40] }] },
				{ name: 'pusher', at: ['push', 0, 0], density: 1, steps: [{ name: 'plate', do: 'box', from: [-30, 280, 1], to: [-20, 320, 30] }] },
				{ name: 'block', moves: 'free', mass: 100, steps: [{ name: 'cube', do: 'box', from: [-18, 282, 0], to: [12, 292, 10] }] },
				pcb
			],
			drives: [{ part: 'pcb.M1', joint: 'push', per: 40 }]
		}, { for: 1 });
		const motor = report.boards['pcb'].actuators!['M1'] as { most: { rpm: number } };
		const push = report.joints['push'];
		// The block goes 28 mm to the wall, and the pusher's face with it: 30 mm and the give of the contacts.
		assert.ok(motor.most.rpm <= 200 && Math.abs(push.end - 30) < 0.3 && push.most - push.end < 0.3, JSON.stringify([motor.most, push.end, push.most]));
		assert.deepStrictEqual(report.findings.map(finding => [finding.kind, finding.where]), [['stalled', 'pcb.M1']]);
	});

	test('the report gives each loose body its centre and its turn at every sample as far apart as "every" asks, and refuses more than 2001 samples', async () => {
		const edge = { world: 1, objects: [plate, { name: 'box', moves: 'free', mass: 50, at: [0, 0, 20], steps: [{ name: 'cube', do: 'box', from: [-10, -10, 0], to: [10, 10, 20] }] }] };
		const report = await run('samples.world.json', edge, { for: 1, every: 0.005 });
		const box = report.objects!['box'];
		// 201 samples, each the centre in millimetres and the turn from the start as a vector of degrees.
		assert.deepStrictEqual([box.samples.length, box.samples.every(sample => sample.length === 6), box.samples[0], box.mass], [201, true, [0, 0, 30, 0, 0, 0], 50]);
		const refused = await runBaseHalfWorldCommand(JSON.stringify({ run: 'samples.world.json', for: 3, every: 0.001 }), folder);
		assert.deepStrictEqual(refused.output, { ok: false, error: '"every" of 0.001 s asks 3001 samples of a run of 3 s, and a report holds 2001 at most: an "every" of 0.002 s or more, or a shorter run, keeps within them.' });
	});

	test('shapes of the solver that lie in each other where their solids do not are said so, as check finds them', async () => {
		// A tray of a wall of 3 mm and a weight on its floor: their solids touch, and share no space, but the convex pieces the run
		// gives the tray hold some of the space within it.
		const report = await run('tray.world.json', {
			world: 1,
			objects: [
				plate,
				{ name: 'tray', moves: 'free', mass: 50, steps: [{ name: 'box', do: 'box', from: [-50, -30, 0], to: [50, 30, 30] }, { name: 'hollow', do: 'shell', wall: 3, open: ['box.+z'] }] },
				{ name: 'weight', moves: 'free', mass: 100, steps: [{ name: 'cube', do: 'box', from: [-20, -10, 3], to: [20, 10, 23] }] }
			]
		}, { for: 0.1 });
		// After it, the note of the friction that those which touched did not give (D227).
		assert.deepStrictEqual(report.notes?.slice(1), ['plate, tray, and weight touched with no "friction" given: each surface took a typical 0.5.']);
		assert.match(report.notes![0], /^The shapes the run gives tray and weight lie [0-9.]+ mm deep in each other at the start, where their solids do not share space \(`check` finds none\): tray's convex pieces hold space its solid leaves open, as the inside of a hollow body\. The two do not touch each other in the run\./);
	});
});
