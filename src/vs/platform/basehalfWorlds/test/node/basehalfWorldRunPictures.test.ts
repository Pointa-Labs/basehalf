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
import { IBaseHalfWorldRunReport } from '../../../basehalfBoards/common/basehalfWorldRun.js';
import { runBaseHalfWorldCommand } from '../../node/basehalfWorldCommand.js';
import { SQUARE_FIRMWARE } from './basehalfWorldTrailFirmware.js';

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

	/** Four step drivers at a sixteenth on the pins of the square's sketch of criterion 18, which draws a square of 20 mm at two heights. */
	const plotterBoard = {
		board: 1,
		outline: { rect: [90, 60] },
		parts: [
			{ name: 'J1', footprint: 'pinrow3', at: [-40, 0], rotate: 90, value: 'supply 12 V and 5 V', pins: { VM: 1, VCC: 2, GND: 3 }, model: { is: 'supply', volts: { VM: 12, VCC: 5, GND: 0 } } },
			{ name: 'U1', footprint: 'dip28', at: [-18, 0], value: 'ATmega328P', pins: { PD0: 2, PD1: 3, PD2: 4, PD3: 5, PD4: 6, VCC: 7, GND: 8, PD5: 11, PD6: 12, PD7: 13, PB4: 18, PB5: 19 }, model: { is: 'atmega328p', clock: 16000000, firmware: 'square.hex' } },
			{ name: 'UX', footprint: 'pinrow4', at: [10, 20], value: 'X step driver', pins: { STEP: 1, DIR: 2, VM: 3, GND: 4 }, model: { is: 'stepper', microsteps: 16 } },
			{ name: 'UY', footprint: 'pinrow4', at: [10, 7], value: 'Y step driver', pins: { STEP: 1, DIR: 2, VM: 3, GND: 4 }, model: { is: 'stepper', microsteps: 16 } },
			{ name: 'UZ', footprint: 'pinrow4', at: [10, -7], value: 'Z step driver', pins: { STEP: 1, DIR: 2, VM: 3, GND: 4 }, model: { is: 'stepper', microsteps: 16 } },
			{ name: 'UE', footprint: 'pinrow4', at: [10, -20], value: 'feed step driver', pins: { STEP: 1, DIR: 2, VM: 3, GND: 4 }, model: { is: 'stepper', microsteps: 16 } },
			{ name: 'J8', footprint: 'pinrow2', at: [-40, 14], value: 'serial', pins: { RX: 1, TX: 2 } }
		],
		nets: [
			{ name: 'VM', pins: ['J1.VM', 'UX.VM', 'UY.VM', 'UZ.VM', 'UE.VM'], width: 0.8 },
			{ name: '5V', pins: ['J1.VCC', 'U1.VCC'] },
			{ name: 'GND', pins: ['J1.GND', 'U1.GND', 'UX.GND', 'UY.GND', 'UZ.GND', 'UE.GND'], width: 0.8 },
			{ name: 'XSTEP', pins: ['U1.PD2', 'UX.STEP'] }, { name: 'XDIR', pins: ['U1.PD5', 'UX.DIR'] },
			{ name: 'YSTEP', pins: ['U1.PD3', 'UY.STEP'] }, { name: 'YDIR', pins: ['U1.PD6', 'UY.DIR'] },
			{ name: 'ZSTEP', pins: ['U1.PD4', 'UZ.STEP'] }, { name: 'ZDIR', pins: ['U1.PD7', 'UZ.DIR'] },
			{ name: 'ESTEP', pins: ['U1.PB4', 'UE.STEP'] }, { name: 'EDIR', pins: ['U1.PB5', 'UE.DIR'] },
			{ name: 'RX', pins: ['U1.PD0', 'J8.RX'] }, { name: 'TX', pins: ['U1.PD1', 'J8.TX'] }
		]
	};
	/**
	 * A plotter: a pen at the joints x, y, and z over a sheet of paper of 40 mm, whose ink is the pen's trail while it is down, at
	 * 0.3 mm or lower. The sketch draws its first square with the pen at 0.2 mm, and lifts it 0.2 mm for its second, which leaves no ink.
	 */
	const plotter = {
		world: 1,
		parameters: { x: { value: 10, range: [0, 200] }, y: { value: 10, range: [0, 200] }, z: { value: 0.2, range: [0, 100] }, e: 0 },
		objects: [
			{ name: 'paper', color: '#f4f1ea', steps: [{ name: 'sheet', do: 'box', from: [0, 0, -1], to: [40, 40, 0] }] },
			{ name: 'pen', color: '#30343a', at: ['x', 'y', 'z'], steps: [{ name: 'tip', do: 'cylinder', from: [0, 0, 0], to: [0, 0, 20], radius: 1 }] },
			{ name: 'pcb', board: 'plotter.board.json', at: [100, 0, 0] }
		],
		drives: [{ part: 'pcb.UX', joint: 'x', per: 40 }, { part: 'pcb.UY', joint: 'y', per: 40 }, { part: 'pcb.UZ', joint: 'z', per: 8 }, { part: 'pcb.UE', joint: 'e', per: '3200 / 93' }],
		trails: [{ name: 'ink', object: 'pen', while: 'z <= 0.3', color: '#1d3fbf' }]
	};

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-world-run-pictures-'));
		await fs.writeFile(join(folder, 'drop.world.json'), JSON.stringify(world));
		await fs.writeFile(join(folder, 'plotter.board.json'), JSON.stringify(plotterBoard));
		await fs.writeFile(join(folder, 'square.hex'), SQUARE_FIRMWARE);
		await fs.writeFile(join(folder, 'plotter.world.json'), JSON.stringify(plotter));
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

	/** The points of a written picture of a width and a height that a colour takes, as `[x, y]`. */
	const taking = async (file: string, width: number, height: number, is: (r: number, g: number, b: number) => boolean) => {
		const png = await fs.readFile(join(folder, file));
		const raw = inflateSync(png.subarray(41, 41 + png.readUInt32BE(33)));
		const found: [number, number][] = [];
		for (let y = 0; y < height; y++) {
			for (let x = 0; x < width; x++) {
				const at = y * (width * 4 + 1) + 1 + x * 4;
				if (is(raw[at], raw[at + 1], raw[at + 2])) {
					found.push([x, y]);
				}
			}
		}
		return found;
	};

	test('a picture of a run from above draws the plotter\'s ink where the report\'s path has it, and none of the square the lifted pen drew (criterion 59, D214)', async () => {
		const pictures = [0, 1.6].map(at => ({ at, out: `ink/${at}.png`, view: 'top', size: [400, 400], objects: ['paper'] }));
		const result = await runBaseHalfWorldCommand(JSON.stringify({ run: 'plotter.world.json', for: 1.6, pictures }), folder);
		const report = result.output as IBaseHalfWorldRunReport & { readonly written?: readonly string[] };
		assert.deepStrictEqual([result.exitCode, report.written], [0, ['ink/0.png', 'ink/1.6.png']], JSON.stringify(report).slice(0, 2000));
		const ink = report.trails!['ink'];
		// The paper of 40 mm frames the picture: 8.4 points a millimetre, its middle at the picture's; the thread 0.4 mm, 3.36 points.
		const place = (x: number, y: number) => [200 + (x - 20) * 8.4, 200 - (y - 20) * 8.4] as const;
		const blue = (r: number, g: number, b: number) => b > 90 && b > 2 * r && b > 1.6 * g;
		const drawn = await taking('ink/1.6.png', 400, 400, blue);
		// The path's pieces in points of the picture; every point of ink lies within the thread's half width of one, and a point and a half.
		const pieces = ink.path.polylines.flatMap(polyline => polyline.slice(1).map((end, index) => [place(polyline[index][0], polyline[index][1]), place(end[0], end[1])] as const));
		const away = ([x, y]: readonly [number, number]) => Math.min(...pieces.map(([a, b]) => {
			const dx = b[0] - a[0], dy = b[1] - a[1];
			const share = Math.max(0, Math.min(1, ((x + 0.5 - a[0]) * dx + (y + 0.5 - a[1]) * dy) / (dx * dx + dy * dy || 1)));
			return Math.hypot(x + 0.5 - a[0] - share * dx, y + 0.5 - a[1] - share * dy);
		}));
		const astray = drawn.filter(point => away(point) > 1.68 + 1.5);
		assert.ok(drawn.length > 4 * 20 * 8.4 && astray.length === 0, `${drawn.length} points of ink, ${astray.length} astray: ${JSON.stringify(astray.slice(0, 5))}`);
		// Each corner of the square and the middle of each side, from (10, 10) to (30, 30), is ink.
		const at = (x: number, y: number) => drawn.some(([px, py]) => px === Math.floor(place(x, y)[0]) && py === Math.floor(place(x, y)[1]));
		assert.deepStrictEqual([[10, 10], [20, 10], [30, 10], [30, 20], [30, 30], [20, 30], [10, 30], [10, 20]].filter(([x, y]) => !at(x, y)), []);
		// The square the lifted pen drew left nothing: the path holds the one square, at 0.3 mm or lower.
		assert.ok(ink.path.polylines.flat().every(point => point[2] <= 0.3 + 1e-6), JSON.stringify(ink.path));
		// At the start the pen stands down where the square begins: the ink is a dot there, and no side.
		const start = await taking('ink/0.png', 400, 400, blue);
		assert.ok(start.length > 0 && start.every(point => Math.hypot(point[0] + 0.5 - place(10, 10)[0], point[1] + 0.5 - place(10, 10)[1]) < 3), JSON.stringify(start.slice(0, 5)));
		// A picture of the world file draws no trail, which only a run makes.
		const file = await runBaseHalfWorldCommand(JSON.stringify({ picture: 'plotter.world.json', out: 'ink/file.png', view: 'top', size: [400, 400], objects: ['paper'] }), folder);
		assert.strictEqual(file.exitCode, 0);
		assert.deepStrictEqual(await taking('ink/file.png', 400, 400, blue), []);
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
