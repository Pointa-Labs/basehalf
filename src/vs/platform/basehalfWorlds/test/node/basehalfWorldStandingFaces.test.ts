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
 * A moving solid that stands on a face of more than four corners
 * (docs/specs/world-physics.md, "The solver", the twelfth and thirteenth
 * patches, D229), through the command: it stands on the whole face, where it
 * stood on the face's first four corners, a sliver at one side of it; and one
 * put exactly on a floor touches it by the floor's normal.
 */
suite('BaseHalf worlds: a solid stands on the whole of a face of more than four corners (D229)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let folder: string;

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-world-standing-faces-'));
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	const run = async (name: string, world: object, seconds: number): Promise<IBaseHalfWorldRunReport> => {
		await fs.writeFile(join(folder, name), JSON.stringify(world));
		const result = await runBaseHalfWorldCommand(JSON.stringify({ run: name, for: seconds }), folder);
		const output = result.output as IBaseHalfWorldRunReport & { readonly error?: string; readonly errors?: unknown };
		assert.strictEqual(output.error, undefined, output.error);
		assert.strictEqual(output.errors, undefined, JSON.stringify(output.errors));
		return output;
	};

	/** A table of 200 mm, or of 600, with its top at 0. */
	const table = (half = 100) => ({ name: 'table', friction: 0.5, steps: [{ name: 'slab', do: 'box', from: [-half, -half, -10], to: [half, half, 0] }] });
	/** A round of 15 mm radius and 20 high made of two cylinders, so that it is no one cylinder: its ends are drawn with 64 flats. */
	const round = (at: readonly number[]) => ({
		name: 'body', moves: 'free', mass: 20, friction: 0.5, at,
		steps: [{ name: 'lower', do: 'cylinder', from: [0, 0, 0], to: [0, 0, 10], radius: 15 }, { name: 'upper', do: 'cylinder', from: [0, 0, 10], to: [0, 0, 20], radius: 15 }]
	});
	/** A prism of six sides, 20 mm across and 20 high. */
	const prism = (at: readonly number[]) => ({ name: 'body', moves: 'free', mass: 20, friction: 0.5, at, steps: [{ name: 'bar', do: 'extrude', plane: 'xy', profile: { regular: 6, across: 20 }, span: [0, 20] }] });
	/** The world's gravity turned by `degrees` about y: a slope down along x. */
	const slope = (degrees: number) => [9806.65 * Math.sin(degrees * Math.PI / 180), 0, -9806.65 * Math.cos(degrees * Math.PI / 180)];
	const moved = (report: IBaseHalfWorldRunReport) => {
		const body = report.objects!['body'];
		return { x: body.end[0] - body.start[0], y: body.end[1] - body.start[1], z: body.end[2] - body.start[2], travel: body.travel ?? 0 };
	};

	for (const [name, body] of [['an end of 64 flats', round], ['a prism of six sides', prism]] as const) {
		test(`a solid that stands on ${name} stays where it is put for 5 s (criterion 81)`, async () => {
			// The round wandered 28 mm in those 5 s on its first four corners; the prism, in the middle of the table, fell through it.
			const report = await run('rest.world.json', { world: 1, objects: [table(), body([0, 0, 0])] }, 5);
			const { x, y, z, travel } = moved(report);
			assert.ok(Math.hypot(x, y, z) <= 0.002 && travel <= 0.01, JSON.stringify(report.objects!['body']));
			assert.deepStrictEqual(report.contacts?.map(contact => [contact.a, contact.b]), [['table', 'body']]);
			assert.strictEqual(report.notes, undefined);
		});

		test(`a solid that stands on ${name} stays with its middle 1 mm within a table's edge, and falls with it 1 mm beyond (criterion 81)`, async () => {
			const within = moved(await run('within.world.json', { world: 1, objects: [table(), body([99, 0, 0])] }, 5));
			assert.ok(Math.hypot(within.x, within.y, within.z) <= 0.01, JSON.stringify(within));
			const beyond = moved(await run('beyond.world.json', { world: 1, objects: [table(), body([101, 0, 0])] }, 0.5));
			assert.ok(beyond.z < -100, JSON.stringify(beyond));
		});

		test(`a solid that stands on ${name} holds on a slope below the angle of its friction, and slides by Coulomb's law above it (criterion 81)`, async () => {
			// Friction 0.5 holds to 26.6 degrees. At 20 the round slid 42 mm in 5 s on its first four corners.
			const held = moved(await run('held.world.json', { world: 1, gravity: slope(20), objects: [table(300), body([0, 0, 0])] }, 5));
			assert.ok(Math.hypot(held.x, held.y, held.z) <= 0.01, JSON.stringify(held));
			// At 30 it goes g (sin 30 - 0.5 cos 30) t^2 / 2 = 29.56 mm in 0.3 s, straight down the slope.
			const slid = moved(await run('slid.world.json', { world: 1, gravity: slope(30), objects: [table(300), body([0, 0, 0])] }, 0.3));
			const law = 0.5 * 9806.65 * (Math.sin(Math.PI / 6) - 0.5 * Math.cos(Math.PI / 6)) * 0.3 * 0.3;
			assert.ok(Math.abs(slid.x - law) <= 0.005 * law && Math.abs(slid.y) <= 0.01, `${JSON.stringify(slid)} for ${law}`);
		});
	}
});
