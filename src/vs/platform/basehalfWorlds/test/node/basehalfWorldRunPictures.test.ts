/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { inflateSync } from 'zlib';
import { join } from '../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { runBaseHalfWorldCommand } from '../../node/basehalfWorldCommand.js';

/**
 * Pictures of a world at moments of its run (docs/specs/world-running.md,
 * "The command for agents", D195): `pictures` on `run` draws the world as
 * the run has it at each moment asked, each object where the run put it, as
 * `picture` draws a world, and the report says the files it wrote.
 */
suite('BaseHalf worlds: pictures of a world at moments of its run (D195)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let folder: string;

	/**
	 * A green plate, a red box of 40 mm let go 100 mm over it, a grey post,
	 * and a blue bar of 100 mm that hangs from a hinge on the post, let go at
	 * 60 degrees: in 0.6 s the box lies on the plate, and the bar swung down
	 * and back up to 53 degrees.
	 */
	const world = {
		world: 1,
		parameters: { swing: { value: 60, range: [-170, 170] } },
		objects: [
			{ name: 'plate', color: '#40a040', steps: [{ name: 'slab', do: 'box', from: [-100, -100, -10], to: [100, 100, 0] }] },
			{ name: 'box', color: '#c03030', moves: 'free', mass: 100, at: [-50, 0, 100], steps: [{ name: 'cube', do: 'box', from: [-20, -20, 0], to: [20, 20, 40] }] },
			{ name: 'post', color: '#808080', steps: [{ name: 'column', do: 'box', from: [55, 30, 0], to: [65, 40, 200] }] },
			{ name: 'bar', color: '#3050c0', density: 2, turn: { around: 'y', at: [60, 0, 180], angle: 'swing' }, steps: [{ name: 'rod', do: 'box', from: [57, -3, 80], to: [63, 3, 180] }] }
		]
	};

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-world-run-pictures-'));
		await fs.writeFile(join(folder, 'drop.world.json'), JSON.stringify(world));
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	const run = async (request: object) => {
		const result = await runBaseHalfWorldCommand(JSON.stringify(request), folder);
		return { exitCode: result.exitCode, output: result.output as { readonly ok: boolean; readonly written?: readonly string[]; readonly error?: string; readonly joints?: Record<string, { readonly end: number }> } };
	};

	/** The points of a written picture of 400 by 300 whose colour `is` takes: the lowest and the highest row, and the mean column; the corner of the picture's axes is left out. */
	const points = async (file: string, is: (r: number, g: number, b: number) => boolean) => {
		const png = await fs.readFile(join(folder, file));
		const raw = inflateSync(png.subarray(41, 41 + png.readUInt32BE(33)));
		let top = Infinity, bottom = -Infinity, columns = 0, count = 0;
		for (let y = 0; y < 300; y++) {
			for (let x = 0; x < 400; x++) {
				const at = y * (400 * 4 + 1) + 1 + x * 4;
				if (!(x < 90 && y > 200) && is(raw[at], raw[at + 1], raw[at + 2])) {
					top = Math.min(top, y);
					bottom = Math.max(bottom, y);
					columns += x;
					count++;
				}
			}
		}
		return { top, bottom, column: columns / count, count };
	};
	const red = (r: number, g: number, b: number) => r > 100 && r > 2 * g && r > 2 * b;
	const green = (r: number, g: number, b: number) => g > 100 && g > 1.5 * r && g > 1.5 * b;
	const blue = (r: number, g: number, b: number) => b > 100 && b > 2 * r && b > 1.5 * g;

	test('a picture of a moment of the run is the world as the run had it then: at 0 the picture of the file, at 0.6 s the box on the plate and the bar where it swung', async () => {
		const { exitCode, output } = await run({
			run: 'drop.world.json', for: 0.6,
			pictures: [{ at: 0, out: 'frames/start.png', view: 'front', size: [400, 300] }, { at: 0.6, out: 'frames/end.png', view: 'front', size: [400, 300] }]
		});
		assert.deepStrictEqual([exitCode, output.ok, output.written], [0, true, ['frames/start.png', 'frames/end.png']], JSON.stringify(output));
		// At the start the run has the world as its file has it: the picture is the one `picture` draws of it, byte for byte.
		const drawn = await runBaseHalfWorldCommand(JSON.stringify({ picture: 'drop.world.json', out: 'picture.png', view: 'front', size: [400, 300] }), folder);
		assert.strictEqual(drawn.exitCode, 0);
		assert.deepStrictEqual(await fs.readFile(join(folder, 'frames/start.png')), await fs.readFile(join(folder, 'picture.png')));
		// The box hangs 100 mm over the plate at the start, and lies on it at the end: the rows between its red and the plate's green.
		const [plateStart, boxStart, plateEnd, boxEnd] = [await points('frames/start.png', green), await points('frames/start.png', red), await points('frames/end.png', green), await points('frames/end.png', red)];
		assert.ok(plateStart.top - boxStart.bottom > 60 && plateEnd.top - boxEnd.bottom <= 3, JSON.stringify([plateStart, boxStart, plateEnd, boxEnd]));
		// The bar swung from 60 degrees to some 53: its free end hangs 10 mm lower, some 12 rows.
		const [barStart, barEnd] = [await points('frames/start.png', blue), await points('frames/end.png', blue)];
		assert.ok(output.joints!['swing'].end < 55 && barEnd.bottom - barStart.bottom > 6, JSON.stringify([output.joints!['swing'], barStart, barEnd]));
	});

	test('the same request writes the same report and the same pictures, byte for byte', async () => {
		const request = { run: 'drop.world.json', for: 0.3, pictures: [{ at: 0.15, out: 'again.png', size: [200, 150] }] };
		const once = await run(request);
		const bytes = await fs.readFile(join(folder, 'again.png'));
		const twice = await run(request);
		assert.deepStrictEqual([JSON.stringify(twice.output), await fs.readFile(join(folder, 'again.png'))], [JSON.stringify(once.output), bytes]);
	});

	test('pictures that cannot be drawn are refused in words that say what is wrong and what there is', async () => {
		const refused = async (pictures: unknown) => {
			const result = await run({ run: 'drop.world.json', for: 0.5, pictures });
			assert.strictEqual(result.exitCode, 1);
			return result.output.error;
		};
		const list = '"pictures" is a list of pictures of the world at moments of the run, 50 at most, each with "at", the moment in seconds, and "out", the .png it is written to, and as "picture" takes them "view", "size", and "objects" or "hide": [{"at": 1.5, "out": "run-1.5.png", "view": "front"}].';
		assert.strictEqual(await refused({ at: 0.1, out: 'a.png' }), list);
		assert.strictEqual(await refused(Array.from({ length: 51 }, (_, index) => ({ at: 0, out: `${index}.png` }))), list);
		assert.strictEqual(await refused([{ at: 0.6, out: 'late.png' }]), 'pictures[0]: "at" is the moment of the run the picture is of, in seconds: from 0 to the time of the run, 0.5.');
		assert.strictEqual(await refused([{ at: 0.1, out: 'early.jpg' }]), 'pictures[0]: "out" names the picture to write, a file whose name ends in .png.');
		assert.strictEqual(await refused([{ at: 0.1, out: 'a.png' }, { at: 0.2, out: 'a.png' }]), 'pictures[1]: "out" is a.png, which pictures[0] writes too: each picture is a file of its own.');
		assert.strictEqual(await refused([{ at: 0.1, out: 'a.png', section: { y: 0 } }]), 'pictures[0]: "section" is no field of a picture of a run. Its fields are "at", "out", "view", "size", "objects", "hide", "part".');
		assert.strictEqual(await refused([{ at: 0.1, out: 'a.png', view: 'side' }]), 'pictures[0]: "view" is one of "iso", "below", "front", "back", "left", "right", "top", "bottom".');
		assert.strictEqual(await refused([{ at: 0.1, out: 'a.png', objects: ['box'], hide: ['bar'] }]), 'pictures[0]: "objects" names the only objects that are drawn, and "hide" the ones that are not; give one of the two.');
		assert.strictEqual(await refused([{ at: 0.1, out: 'a.png', objects: ['lid'] }]), 'pictures[0]: the world has no object named "lid"; it has "plate", "box", "post", "bar".');
		assert.strictEqual(await refused([{ at: 0.1, out: 'a.png', hide: ['plate', 'box', 'post', 'bar'] }]), 'pictures[0] draws no object that has a body: it hides all that have one.');
		assert.deepStrictEqual(await fs.readdir(folder).then(names => names.filter(name => name === 'a.png' || name === 'late.png')), []);
	});
});
