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
 * The shape a moving solid touches by (docs/specs/world-physics.md, "The
 * shape that touches", D228), through the command: a solid that is not
 * convex touches by its convex pieces, cut by its own faces, which hold its
 * space and no other; one of too many faces touches by a shape near it,
 * which the report says of what touched.
 */
suite('BaseHalf worlds: a moving solid touches by its solid (D228)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let folder: string;

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-world-touch-shapes-'));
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
	const plate = { name: 'plate', friction: 0.5, steps: [{ name: 'slab', do: 'box', from: [-100, -100, -10], to: [100, 100, 0] }] };

	test('a cap that is open below falls over a block 0.25 mm within its skirt, and comes to rest with its top on the block (criterion 80)', async () => {
		// A keycap of 18.5 by 18.5 by 7.4 with walls of 1.2, and a switch's housing of 15.6 by 15.6 by 11.6 under it: the skirt
		// passes the housing with 0.25 mm on every side, its rim 1 mm above the housing at the start.
		const report = await run('cap.world.json', {
			world: 1,
			objects: [
				plate,
				{ name: 'housing', friction: 0.5, steps: [{ name: 'block', do: 'box', from: [-7.8, -7.8, 0], to: [7.8, 7.8, 11.6] }] },
				{
					name: 'cap', moves: 'free', mass: 5, friction: 0.5, at: [0, 0, 12.6],
					steps: [{ name: 'box', do: 'box', from: [-9.25, -9.25, 0], to: [9.25, 9.25, 7.4] }, { name: 'hollow', do: 'shell', wall: 1.2, open: ['box.-z'] }]
				}
			]
		}, { for: 0.5 });
		const cap = report.objects!['cap'];
		// The underside of its top, 6.2 above its rim, comes down from 18.8 onto the housing's top at 11.6.
		const fell = cap.start[2] - cap.end[2];
		assert.ok(Math.abs(fell - 7.2) <= 0.02, `fell ${fell}`);
		assert.ok(Math.hypot(cap.end[0] - cap.start[0], cap.end[1] - cap.start[1]) <= 0.26, JSON.stringify(cap.end));
		assert.strictEqual(report.notes, undefined);
	});

	test('a plate of two round holes is cut by its faces, and a pin that stands in one of them touches nothing (criterion 80)', async () => {
		// 63 pieces. The pin of 2 mm stands in a hole of 3 mm through the plate, which lies on the floor around it.
		const report = await run('two-holes.world.json', {
			world: 1,
			objects: [
				plate,
				{ name: 'pin', friction: 0.5, steps: [{ name: 'rod', do: 'cylinder', from: [-36, -36, 0], to: [-36, -36, 10], radius: 1 }] },
				{
					name: 'lid', moves: 'free', mass: 20, friction: 0.5,
					steps: [{ name: 'sheet', do: 'box', from: [-40, -40, 0], to: [40, 40, 2] }, { name: 'hole', do: 'hole', from: [-36, -36, 2], to: [-36, -36, 0], radius: 1.5, copies: [[8, 0, 0]] }]
				}
			]
		}, { for: 0.5 });
		const lid = report.objects!['lid'];
		assert.ok(Math.hypot(lid.end[0] - lid.start[0], lid.end[1] - lid.start[1], lid.end[2] - lid.start[2]) <= 0.02, JSON.stringify(lid.end));
		assert.deepStrictEqual(report.contacts?.map(contact => [contact.a, contact.b]), [['plate', 'lid']]);
		assert.strictEqual(report.notes, undefined);
	});

	test('a tray holds the weight that lies on its floor: the two touch, and no note says their shapes lie in each other (criterion 80)', async () => {
		const report = await run('tray.world.json', {
			world: 1,
			objects: [
				plate,
				{ name: 'tray', moves: 'free', mass: 50, friction: 0.5, steps: [{ name: 'box', do: 'box', from: [-50, -30, 0], to: [50, 30, 30] }, { name: 'hollow', do: 'shell', wall: 3, open: ['box.+z'] }] },
				{ name: 'weight', moves: 'free', mass: 100, friction: 0.5, steps: [{ name: 'cube', do: 'box', from: [-20, -10, 3], to: [20, 10, 23] }] }
			]
		}, { for: 0.5 });
		const weight = report.objects!['weight'];
		assert.ok(Math.hypot(weight.end[0] - weight.start[0], weight.end[1] - weight.start[1], weight.end[2] - weight.start[2]) <= 0.02, JSON.stringify(weight.end));
		assert.deepStrictEqual(report.contacts?.map(contact => [contact.a, contact.b]).sort(), [['plate', 'tray'], ['tray', 'weight']]);
		assert.strictEqual(report.notes, undefined);
	});

	test('a moving solid of too many faces to be cut by them touches by a shape near it, which a note says of what touched (criterion 80)', async () => {
		// A plate of nine round holes: 280 pieces by its faces, more than the 64 it may be cut into. It fills more than 0.8 of its
		// hull, and touches by that.
		const holes: number[][] = [];
		for (let row = 0; row < 3; row++) {
			for (let column = 0; column < 3; column++) {
				if (row + column > 0) {
					holes.push([column * 8, row * 8, 0]);
				}
			}
		}
		const sieve = {
			name: 'sieve', moves: 'free', mass: 20, friction: 0.5,
			steps: [{ name: 'sheet', do: 'box', from: [-40, -40, 0], to: [40, 40, 2] }, { name: 'hole', do: 'hole', from: [-36, -36, 2], to: [-36, -36, 0], radius: 1.5, copies: holes }]
		};
		const report = await run('sieve.world.json', { world: 1, objects: [plate, sieve] }, { for: 0.1 });
		assert.deepStrictEqual(report.notes, ['sieve touched by a shape that is not its solid\'s own: a moving solid of too many faces to be cut into convex pieces by them touches by its convex hull, which holds some of the space its solid leaves open, so what stood close to it may have touched it where the solid would not.']);
		// A peg that stands in one of its holes shares no space with its solid, and lies in its hull: the two are kept apart, and a
		// note says so, as check finds them (D195).
		const peg = { name: 'peg', friction: 0.5, steps: [{ name: 'pin', do: 'cylinder', from: [-36, -36, 0], to: [-36, -36, 10], radius: 1 }] };
		const pegged = await run('sieve-peg.world.json', { world: 1, objects: [plate, sieve, peg] }, { for: 0.1 });
		assert.match(pegged.notes![0], /^The shapes the run gives peg and sieve lie [0-9.]+ mm deep in each other at the start, where their solids do not share space \(`check` finds none\): sieve's hull holds space its solid leaves open, as the inside of a hollow body\. The two do not touch each other in the run\./);
		assert.deepStrictEqual(pegged.notes!.slice(1), report.notes);
		// One that touches nothing is not said.
		const apart = await run('sieve-apart.world.json', { world: 1, objects: [plate, { ...sieve, at: [0, 0, 500] }] }, { for: 0.1 });
		assert.strictEqual(apart.notes, undefined);
	});
});
