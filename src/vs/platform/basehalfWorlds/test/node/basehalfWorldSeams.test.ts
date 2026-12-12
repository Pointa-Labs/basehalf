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
 * A body is not where the depth of its contacts puts it
 * (docs/specs/world-physics.md, "Rapier, built from its source", the sixteenth
 * patch, D231; criteria 86 to 88), through the command. A body that lies on a
 * table lies some micrometres in it, and met by that depth the side of a table
 * that stands flush beside the first: it stopped at the line where the two
 * meet. It slides over that line as over one table, and stops at what stands
 * higher than the table it is on.
 */
suite('BaseHalf worlds: a body slides over the line where two tables meet, and stops at what stands above them (D231)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let folder: string;

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-world-seams-'));
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	const G = 9806.65;
	/** A slope of 30 degrees down along x: the world's gravity turned. */
	const gravity = [G * Math.sin(Math.PI / 6), 0, -G * Math.cos(Math.PI / 6)];
	/** How far Coulomb's law takes a body with friction 0.3 down that slope in 0.3 s: 105.997 mm. */
	const law = 0.5 * G * (Math.sin(Math.PI / 6) - 0.3 * Math.cos(Math.PI / 6)) * 0.3 * 0.3;

	const run = async (objects: readonly object[]): Promise<{ readonly went: number; readonly side: number; readonly report: IBaseHalfWorldRunReport }> => {
		await fs.writeFile(join(folder, 'seam.world.json'), JSON.stringify({ world: 1, gravity, objects }));
		const result = await runBaseHalfWorldCommand(JSON.stringify({ run: 'seam.world.json', for: 0.3 }), folder);
		const report = result.output as IBaseHalfWorldRunReport & { readonly error?: string; readonly errors?: unknown };
		assert.strictEqual(report.error, undefined, report.error);
		assert.strictEqual(report.errors, undefined, JSON.stringify(report.errors));
		const body = report.objects!['body'];
		return { went: body.end[0] - body.start[0], side: Math.hypot(body.end[1] - body.start[1], body.end[2] - body.start[2]), report };
	};

	const slab = (name: string, from: readonly number[], to: readonly number[]) => ({ name, do: 'box', from, to });
	/** Two tables that are objects of their own: the first ends at x = 0, the second begins `gap` beyond it with its top `above` the first's. */
	const tables = (gap = 0, above = 0) => [
		{ name: 'near', friction: 0.3, steps: [slab('near', [-400, -400, -10], [0, 400, 0])] },
		{ name: 'far', friction: 0.3, steps: [slab('far', [gap, -400, -10 + above], [400, 400, above])] }
	];
	/** One table that is one object of two boxes. */
	const table = () => [{ name: 'table', friction: 0.3, steps: [slab('near', [-400, -400, -10], [0, 400, 0]), slab('far', [0, -400, -10], [400, 400, 0])] }];
	const free = (steps: readonly object[]) => ({ name: 'body', moves: 'free', mass: 50, friction: 0.3, at: [-60, 0, 0], steps });
	/** A box of 30 by 24 mm and 4 high, its front 45 mm before the line. */
	const box = free([slab('whole', [-15, -12, 0], [15, 12, 4])]);
	/** The same with a round hole of 5 mm radius through it: a solid of several convex pieces. */
	const holed = free([slab('whole', [-15, -12, 0], [15, 12, 4]), { name: 'hole', do: 'hole', from: [0, 0, 4], to: [0, 0, 0], radius: 5 }]);
	/** A prism of six sides, 24 mm across and 4 high. */
	const prism = free([{ name: 'whole', do: 'extrude', plane: 'xy', profile: { regular: 6, across: 24 }, span: [0, 4] }]);

	test('a box, a prism, and a plate with a hole slide over the line where two tables meet flush as Coulomb\'s law takes them over one (criterion 86)', async () => {
		// Each stopped at the line: 45 mm, or 46.1 for the prism.
		for (const [name, body] of [['box', box], ['prism', prism], ['plate with a hole', holed]] as const) {
			const { went, side } = await run([...tables(), body]);
			assert.ok(Math.abs(went - law) <= 0.01 && side <= 0.01, `the ${name} went ${went} mm and ${side} to the side, where the law gives ${law}`);
		}
	});

	test('a box slides over a gap of 0.2 mm and of 1 mm between two tables, and onto a table 0.05 mm lower (criterion 86)', async () => {
		for (const gap of [0.2, 1]) {
			const { went } = await run([...tables(gap), box]);
			assert.ok(Math.abs(went - law) <= 0.01, `over a gap of ${gap} mm it went ${went} mm, where the law gives ${law}`);
		}
		const { went } = await run([...tables(0, -0.05), box]);
		assert.ok(went >= law - 0.01 && went <= law + 0.1, `onto a table 0.05 mm lower it went ${went} mm, where the law gives ${law}`);
	});

	test('a plate with a hole slides over the line where the two boxes of one table meet as over one box (criterion 87)', async () => {
		// It went 98.78 mm.
		const { went, side } = await run([...table(), holed]);
		assert.ok(Math.abs(went - law) <= 0.01 && side <= 0.01, `it went ${went} mm and ${side} to the side, where the law gives ${law}`);
	});

	test('a box stops at a table 0.01 mm or 0.5 mm higher, at a wall that stands on its table, and at a curb of 0.1 mm (criterion 88)', async () => {
		const floor = { name: 'floor', friction: 0.3, steps: [slab('floor', [-400, -400, -10], [400, 400, 0])] };
		const stops: readonly (readonly [string, readonly object[]])[] = [
			['a table 0.01 mm higher', tables(0, 0.01)],
			['a table 0.5 mm higher', tables(0, 0.5)],
			['a wall', [floor, { name: 'wall', friction: 0.3, steps: [slab('wall', [0, -400, 0], [10, 400, 30])] }]],
			['a curb of 0.1 mm', [floor, { name: 'curb', friction: 0.3, steps: [slab('curb', [0, -400, 0], [10, 400, 0.1])] }]]
		];
		for (const [name, fixed] of stops) {
			const { went, report } = await run([...fixed, box]);
			// Its front is 45 mm before what stops it.
			assert.ok(Math.abs(went - 45) <= 0.01, `at ${name} it went ${went} mm`);
			const other = (fixed[1] as { readonly name: string }).name;
			assert.ok(report.contacts?.some(contact => contact.a === other && contact.b === 'body'), `at ${name}: ${JSON.stringify(report.contacts)}`);
		}
	});
});
