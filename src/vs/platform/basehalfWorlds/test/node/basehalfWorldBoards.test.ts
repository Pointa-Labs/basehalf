/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from '../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfBoardEngine } from '../../../basehalfBoards/common/basehalfBoardEngine.js';
import { layOutBaseHalfBoard } from '../../../basehalfBoards/common/basehalfBoardLayout.js';
import { readBaseHalfBoard } from '../../../basehalfBoards/common/basehalfBoardReader.js';
import { readBaseHalfBoardForWorld } from '../../../basehalfBoards/common/basehalfBoardSolid.js';
import { loadBaseHalfBoardEngine } from '../../../basehalfBoards/node/basehalfBoardEngineLoader.js';
import { measuredBoard } from '../../../basehalfBoards/test/common/basehalfBoardTestBoards.js';
import { BaseHalfWorldBuilder, baseHalfWorldReport, IBaseHalfWorldBuild } from '../../common/basehalfWorldBuilder.js';
import { baseHalfWorldFaceNameText } from '../../common/basehalfWorldFaceNames.js';
import { gatherBaseHalfWorldFiles } from '../../common/basehalfWorldFiles.js';
import { BASEHALF_WORLD_BOARD_COLOR } from '../../common/basehalfWorldFormat.js';
import { BaseHalfWorldKernelModule } from '../../common/basehalfWorldKernelModule.js';
import { readBaseHalfWorld } from '../../common/basehalfWorldReader.js';
import { runBaseHalfWorldCommand } from '../../node/basehalfWorldCommand.js';
import { loadBaseHalfWorldKernel } from '../../node/basehalfWorldKernelLoader.js';

/** What a report says of one object, as far as these tests read it. */
interface IReportObject {
	readonly name: string;
	readonly file?: string;
	readonly object?: string;
	readonly board?: string;
	readonly error?: string;
	readonly steps: readonly { readonly name: string; readonly state: string }[];
	readonly volume?: number;
	readonly closed?: boolean;
	readonly pieces?: number;
	readonly box?: { readonly min: readonly number[]; readonly max: readonly number[] };
}

/** The area a polygon encloses. */
function areaOf(points: readonly (readonly [number, number])[]): number {
	let twice = 0;
	points.forEach((point, index) => {
		const next = points[(index + 1) % points.length];
		twice += point[0] * next[1] - next[0] * point[1];
	});
	return Math.abs(twice) / 2;
}

/** A world of the measured board, 5 above the ground, and what else is written. */
function worldWithBoard(more = '', board = '{ "name": "pcb", "board": "main.board.json", "at": [0, 0, 5] }'): string {
	return `{ "world": 1, "objects": [ ${board}${more ? `, ${more}` : ''} ] }`;
}

/**
 * A board as an object of a world: acceptance criterion 27 of
 * docs/specs/worlds.md, with the engine's module and the board engine's
 * libraries loaded and the files held in memory.
 */
suite('BaseHalf worlds: a board in a world (D161, D162)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let kernel: BaseHalfWorldKernelModule;
	let engine: IBaseHalfBoardEngine;
	let builder: BaseHalfWorldBuilder;
	/** The board files that were read for the last build, in order. */
	let boardReads: string[];

	suiteSetup(async () => {
		kernel = await loadBaseHalfWorldKernel();
		engine = await loadBaseHalfBoardEngine();
	});

	setup(() => {
		builder = new BaseHalfWorldBuilder(kernel);
		boardReads = [];
	});

	teardown(() => {
		builder.dispose();
		assert.strictEqual(kernel.bodies, 0, 'every body is released');
	});

	/** Builds the world file at a path of a folder held in memory, with every world file and board file it uses. */
	async function build(files: Record<string, string>, path = 'device.world.json'): Promise<IBaseHalfWorldBuild> {
		const reading = readBaseHalfWorld(files[path]);
		assert.deepStrictEqual(reading.errors, undefined);
		const used = await gatherBaseHalfWorldFiles(reading.world!, path,
			async usedPath => Object.hasOwn(files, usedPath) ? readBaseHalfWorld(files[usedPath]) : undefined,
			async usedPath => {
				boardReads.push(usedPath);
				return Object.hasOwn(files, usedPath) ? readBaseHalfBoardForWorld(files[usedPath], name => engine.footprint(name)) : undefined;
			});
		return builder.build(reading.world!, used);
	}

	const objects = (built: IBaseHalfWorldBuild, options?: { near?: number }) => baseHalfWorldReport(built, builder, options).objects as readonly IReportObject[];

	test('criterion 27: the measured board is one closed solid of its outline, less its holes, with the parts that have a height', async () => {
		const started = performance.now();
		const built = await build({ 'device.world.json': worldWithBoard(), 'main.board.json': measuredBoard() });
		const took = performance.now() - started;
		assert.strictEqual(built.ok, true);
		const [pcb] = objects(built);
		assert.deepStrictEqual([pcb.name, pcb.board, pcb.file, pcb.error, pcb.closed, pcb.pieces], ['pcb', 'main.board.json', undefined, undefined, true, 1]);
		// The steps are the board, its four holes and the two of the socket, and the thirteen parts, each built.
		assert.deepStrictEqual(pcb.steps.map(step => step.name), ['board', 'H1', 'H2', 'H3', 'H4', 'J1-hole1', 'J1-hole2', 'J1', 'R1', 'R2', 'C1', 'U1', 'C2', 'U2', 'C3', 'R3', 'SW1', 'R4', 'D1', 'J2']);
		assert.deepStrictEqual([...new Set(pcb.steps.map(step => step.state))], ['built']);
		// The volume, from the file and its layout: the outline's area times 1.6, less the holes, plus each part's place times its height.
		const reading = readBaseHalfBoard(measuredBoard(), name => engine.footprint(name));
		const layout = layOutBaseHalfBoard(reading.board!);
		const holes = layout.holes.reduce((sum, hole) => sum + Math.PI * (hole.diameter / 2) ** 2 * 1.6, 0);
		const parts = reading.board!.parts.reduce((sum, part, index) => sum + areaOf(layout.parts[index].body) * part.height!, 0);
		assert.deepStrictEqual([layout.holes.length, Math.round(holes * 1000) / 1000, reading.board!.parts.every(part => part.height! > 0)], [6, 37.875, true]);
		const expected = 46 * 30 * 1.6 - holes + parts;
		assert.ok(Math.abs(pcb.volume! - expected) < 0.005, `the volume is ${pcb.volume}, and ${expected} was worked out`);
		// It stands where the world puts it: the bottom at 5, the top of the tallest part, the header of 8.5, at 5 + 1.6 + 8.5.
		assert.deepStrictEqual([pcb.box!.min[2], pcb.box!.max[2]], [5, 15.1]);
		// The socket hangs over the board's edge at the left; the right edge is the board's.
		assert.ok(pcb.box!.min[0] < -23 && pcb.box!.max[0] === 23, JSON.stringify(pcb.box));
		// A board gives its object the green of a board when the object gives no colour.
		assert.strictEqual(built.objects[0].color, BASEHALF_WORLD_BOARD_COLOR);
		assert.ok(took < 5000, `the world with the measured board built in ${Math.round(took)} ms`);
	});

	test('criterion 27: a box that stands where the regulator is shares space with the board, and none when it is moved off', async () => {
		// The regulator U1 stands at [-4, 0] and is 1.6 high: from 6.6 to 8.2 above the ground.
		const box = (at: string) => `{ "name": "block", "at": ${at}, "steps": [ { "name": "body", "do": "box", "from": [-5, -1, 7], "to": [-3, 1, 9] } ] }`;
		const files = (at: string) => ({ 'device.world.json': worldWithBoard(box(at)), 'main.board.json': measuredBoard() });
		const inPart = baseHalfWorldReport(await build(files('[0, 0, 0]')), builder);
		assert.deepStrictEqual([inPart.ok, inPart.interferences], [false, [{ a: 'pcb', b: 'block', volume: 4.8 }]]);
		// Lifted so that it lies on the regulator, it touches and shares nothing.
		const onPart = baseHalfWorldReport(await build(files('[0, 0, 1.2]')), builder);
		assert.deepStrictEqual([onPart.ok, onPart.interferences], [true, []]);
		assert.deepStrictEqual(boardReads, ['main.board.json', 'main.board.json']);
	});

	test('how near the board\'s edge comes to a wall is measured', async () => {
		const wall = '{ "name": "wall", "steps": [ { "name": "body", "do": "box", "from": [23.3, -20, 0], "to": [25, 20, 20] } ] }';
		const built = await build({ 'device.world.json': worldWithBoard(wall), 'main.board.json': measuredBoard() });
		const near = baseHalfWorldReport(built, builder, { near: 0.5 });
		assert.deepStrictEqual([near.ok, near.interferences, near.near], [true, [], [{ a: 'pcb', b: 'wall', distance: 0.3 }]]);
		assert.deepStrictEqual(baseHalfWorldReport(built, builder, { near: 0.2 }).near, []);
	});

	test('the faces of a board are named as if steps had made it', async () => {
		const built = await build({ 'device.world.json': worldWithBoard(), 'main.board.json': measuredBoard() });
		const names = new Set(built.objects[0].faceNames.flatMap(faces => faces.map(baseHalfWorldFaceNameText)));
		for (const name of ['board.start', 'board.end', 'board.side.1', 'board.side.2', 'board.side.3', 'board.side.4', 'H1.side', 'H4.side', 'J1-hole1.side', 'J1-hole2.side', 'U1.end', 'U1.side.1', 'J2.end']) {
			assert.ok(names.has(name), `a face is named ${name}; the names are ${[...names].join(', ')}`);
		}
		// What cut a hole left only its side, and where a part stands on the board its bottom is no face.
		for (const name of ['H1.from', 'H1.to', 'U1.start']) {
			assert.ok(!names.has(name), `no face is named ${name}`);
		}
		// The top of the regulator is 1.6 above the board's top, where the world puts the board.
		const top = builder.faceList(built.objects[0]).find(face => face.names.includes('U1.end'))!;
		assert.deepStrictEqual([top.kind, Math.round(top.at[2] * 1e6) / 1e6], ['plane', 8.2]);
	});

	test('a board is turned and moved as any object, and a part on the bottom is raised from the bottom', async () => {
		const board = `{ "board": 1, "outline": { "rect": [20, 10], "round": 2 }, "thickness": 1,
			"holes": [ { "name": "m1", "at": [-7, 0], "diameter": 2 } ],
			"parts": [
				{ "name": "R1", "footprint": "0603", "at": [0, 0], "height": 0.5 },
				{ "name": "R2", "footprint": "0603", "at": [5, 2], "rotate": 30, "side": "bottom", "height": 2 },
				{ "name": "R3", "footprint": "0603", "at": [5, -2] },
				{ "name": "R4", "footprint": "0603", "at": [-3, 3], "height": 0 }
			] }`;
		const flat = await build({ 'device.world.json': worldWithBoard('', '{ "name": "pcb", "board": "small.board.json", "color": "#204080" }'), 'small.board.json': board });
		const [pcb] = objects(flat);
		// A part without a height, or with none to speak of, has no body.
		assert.deepStrictEqual(pcb.steps.map(step => step.name), ['board', 'm1', 'R1', 'R2']);
		assert.deepStrictEqual([flat.ok, flat.objects[0].color, pcb.pieces, pcb.box!.min, pcb.box!.max], [true, '#204080', 1, [-10, -5, -2], [10, 5, 1.5]]);
		// The outline keeps its round corners as round faces; the place of a 0603 is 2.96 by 1.46.
		const place = 2.96 * 1.46;
		const expected = (20 * 10 - (4 - Math.PI) * 2 * 2 - Math.PI) * 1 + place * 0.5 + place * 2;
		assert.ok(Math.abs(pcb.volume! - expected) < 1e-3, `the volume is ${pcb.volume}, and ${expected} was worked out`);
		const faces = builder.faceList(flat.objects[0]);
		assert.deepStrictEqual(faces.filter(face => face.names.some(name => name.startsWith('board.corner'))).map(face => face.kind), ['cylinder', 'cylinder', 'cylinder', 'cylinder']);
		// The face `end` of a part is the one away from the board: under the board for a part on the bottom.
		assert.deepStrictEqual(faces.filter(face => face.names.includes('R2.end')).map(face => Math.round(face.at[2] * 1e6) / 1e6), [-2]);
		assert.deepStrictEqual(faces.filter(face => face.names.includes('R1.end')).map(face => Math.round(face.at[2] * 1e6) / 1e6), [1.5]);

		// Stood on its long edge and moved: what was `y` is up.
		const stood = await build({ 'device.world.json': worldWithBoard('', '{ "name": "pcb", "board": "small.board.json", "rotate": [90, 0, 0], "at": [100, 0, 5] }'), 'small.board.json': board });
		const [turned] = objects(stood);
		assert.deepStrictEqual([turned.box!.min, turned.box!.max, turned.pieces], [[90, -1.5, 0], [110, 2, 10], 1]);
		assert.ok(Math.abs(turned.volume! - expected) < 1e-3);
	});

	test('a round board is one round face, a part outside the board makes the body two pieces, and parts on each other are one piece', async () => {
		const board = (at: string, more = '') => `{ "board": 1, "outline": { "circle": 10 }, "holes": [ { "name": "far", "at": [40, 0], "diameter": 2 } ],
			"parts": [ { "name": "board", "footprint": "0603", "at": ${at}, "height": 1 }${more} ] }`;
		const world = worldWithBoard('', '{ "name": "pcb", "board": "round.board.json" }');
		const built = await build({ 'device.world.json': world, 'round.board.json': board('[0, 0]') });
		const [pcb] = objects(built);
		// The part is named as the board's own solid would be, so that solid gets a name of its own; a hole beside the board cuts nothing.
		assert.deepStrictEqual([built.ok, pcb.steps, pcb.pieces], [true, [{ name: 'board_', state: 'built' }, { name: 'far', state: 'built' }, { name: 'board', state: 'built' }], 1]);
		assert.ok(Math.abs(pcb.volume! - (Math.PI * 100 * 1.6 + 2.96 * 1.46)) < 1e-3, `the volume is ${pcb.volume}`);
		assert.deepStrictEqual(builder.faceList(built.objects[0]).filter(face => face.names.some(name => name.startsWith('board_.side'))).map(face => [face.names, face.kind]), [[['board_.side'], 'cylinder']]);
		const apart = await build({ 'device.world.json': world, 'round.board.json': board('[30, 0]') });
		assert.deepStrictEqual([apart.ok, objects(apart)[0].pieces, objects(apart)[0].closed], [false, 2, true]);
		// Two parts that stand in each other's place are one piece of the solid, and what they share is there once.
		const crossed = await build({ 'device.world.json': world, 'round.board.json': board('[0, 0]', ', { "name": "R2", "footprint": "0603", "at": [1, 0.46], "height": 1 }') });
		assert.deepStrictEqual([crossed.ok, objects(crossed)[0].pieces], [true, 1]);
		assert.ok(Math.abs(objects(crossed)[0].volume! - (Math.PI * 100 * 1.6 + 2 * 2.96 * 1.46 - 1.96 * 1)) < 1e-3, `the volume is ${objects(crossed)[0].volume}`);
	});

	test('a board that is not there, and a board with an error, each fail their object alone, in words that name the file', async () => {
		const world = `{ "world": 1, "objects": [
			{ "name": "pcb", "board": "main.board.json" },
			{ "name": "lost", "board": "boards/lost.board.json" },
			{ "name": "wrong", "board": "wrong.board.json" },
			{ "name": "unknown", "board": "unknown.board.json" },
			{ "name": "block", "steps": [ { "name": "body", "do": "box", "from": [40, 0, 0], "to": [50, 10, 10] } ] } ] }`;
		const built = await build({
			'device.world.json': world,
			'main.board.json': measuredBoard(),
			'wrong.board.json': '{\n"board": 1,\n"outline": { "rect": [20, 10] },\n"parts": [ { "name": "R1", "footprint": "0603", "at": [0, "far"] } ]\n}',
			'unknown.board.json': '{\n"board": 1,\n"outline": { "rect": [20, 10] },\n"parts": [\n{ "name": "U1", "footprint": "nothing8", "at": [0, 0] }\n]\n}'
		});
		assert.strictEqual(built.ok, false);
		assert.deepStrictEqual(objects(built).map(object => [object.name, object.error, object.steps.length, object.pieces]), [
			['pcb', undefined, 20, 1],
			['lost', 'The file boards/lost.board.json is not there or cannot be read.', 0, undefined],
			['wrong', 'The file wrong.board.json has an error on line 4: "far" cannot be worked out: no parameter is named "far".', 0, undefined],
			['unknown', 'The file unknown.board.json has an error on line 5: The library of footprints reads no footprint named "nothing8".', 0, undefined],
			['block', undefined, 1, 1]
		]);
		assert.deepStrictEqual(boardReads, ['main.board.json', 'boards/lost.board.json', 'wrong.board.json', 'unknown.board.json']);
	});

	test('a world without a board never asks for one, and a board that several objects are is read once', async () => {
		const plain = await build({ 'device.world.json': '{ "world": 1, "objects": [ { "name": "block", "steps": [ { "name": "body", "do": "box", "from": [0, 0, 0], "to": [1, 1, 1] } ] }, { "name": "foot", "file": "foot.world.json" } ] }', 'foot.world.json': '{ "world": 1, "objects": [ { "name": "foot", "steps": [ { "name": "pad", "do": "cylinder", "from": [5, 5, 0], "to": [5, 5, 3], "radius": 1 } ] } ] }' });
		assert.deepStrictEqual([plain.ok, boardReads], [true, []]);

		// Two boards side by side are the same file: it is read once, and both stand on the bodies of its steps.
		const twice = await build({ 'device.world.json': worldWithBoard('{ "name": "second", "board": "./main.board.json", "at": [60, 0, 5] }'), 'main.board.json': measuredBoard() });
		assert.deepStrictEqual([twice.ok, boardReads, twice.objects.map(object => object.board)], [true, ['main.board.json'], ['main.board.json', 'main.board.json']]);
		// The bodies of the twenty steps, and one for each object where it stands.
		assert.strictEqual(kernel.bodies, 22);
	});

	test('a board that did not change is not built again, and a changed part builds from its step on', async () => {
		const files = (board: string) => ({ 'device.world.json': worldWithBoard(), 'main.board.json': board });
		const first = await build(files(measuredBoard()));
		const bodies = kernel.bodies;
		const again = await build(files(measuredBoard()));
		assert.deepStrictEqual([again.objects[0].body, kernel.bodies], [first.objects[0].body, bodies]);
		// The last part made higher: the bodies of the steps before it stay, and the board is as much larger.
		const volume = builder.measure(again.objects[0])!.volume;
		const higher = await build(files(measuredBoard().replace('"value": "1x4 2.54mm", "height": 8.5', '"value": "1x4 2.54mm", "height": 9.5')));
		assert.deepStrictEqual([higher.ok, kernel.bodies, higher.objects[0].bounds?.max[2]], [true, bodies, 16.1]);
		const reading = readBaseHalfBoard(measuredBoard(), name => engine.footprint(name));
		const header = areaOf(layOutBaseHalfBoard(reading.board!).parts[12].body);
		assert.ok(Math.abs(builder.measure(higher.objects[0])!.volume - volume - header) < 1e-3);
	});

	test('a board of a world file that another world uses is found from the folder of that file', async () => {
		const built = await build({
			'device.world.json': '{ "world": 1, "objects": [ { "name": "inside", "file": "parts/inner.world.json", "object": "pcb", "at": [0, 0, 2] } ] }',
			'parts/inner.world.json': '{ "world": 1, "objects": [ { "name": "pcb", "board": "../boards/main.board.json", "at": [0, 0, 3] }, { "name": "other", "steps": [ { "name": "body", "do": "box", "from": [0, 0, 0], "to": [1, 1, 1] } ] } ] }',
			'boards/main.board.json': measuredBoard()
		});
		const [inside] = objects(built);
		assert.deepStrictEqual([built.ok, boardReads, inside.file, inside.object, inside.board, inside.box!.min[2], built.objects[0].color], [true, ['boards/main.board.json'], 'parts/inner.world.json', 'pcb', 'boards/main.board.json', 5, BASEHALF_WORLD_BOARD_COLOR]);
	});

	test('where no board is read, an object that is a board says so and the others build', async () => {
		const reading = readBaseHalfWorld(worldWithBoard('{ "name": "block", "steps": [ { "name": "body", "do": "box", "from": [0, 0, 0], "to": [1, 1, 1] } ] }'));
		const said = 'The board main.board.json was not read: a world with a board is built by the command for agents, and not yet for a card or a view.';
		// As the window builds a world today: without the files it uses, or with the world files alone.
		for (const used of [undefined, await gatherBaseHalfWorldFiles(reading.world!, 'device.world.json', async () => undefined)]) {
			const built = builder.build(reading.world!, used);
			assert.deepStrictEqual([built.ok, built.objects.map(object => [object.name, object.error, object.body !== undefined])], [false, [['pcb', said, false], ['block', undefined, true]]]);
		}
	});
});

/**
 * The command for agents on a world with a board, in a folder of its own:
 * `check`, `picture`, and `export` (docs/specs/worlds.md, "A board in a
 * world").
 */
suite('BaseHalf worlds: the command for agents on a world with a board (D161, D162)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let folder: string;

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-world-board-'));
		await fs.mkdir(join(folder, 'boards'));
		await fs.writeFile(join(folder, 'boards', 'main.board.json'), measuredBoard());
		// A tray the board lies in on four posts, with a wall around it, open at the left for the socket.
		const shell = `{ "name": "shell", "color": "#d9dde2", "steps": [
			{ "name": "body", "do": "box", "from": [-25, -17, 0], "to": [25, 17, 12] },
			{ "name": "hollow", "do": "shell", "wall": 1.5, "open": ["body.+z", "body.-x"] },
			{ "name": "post", "do": "cylinder", "from": [-20, -12.5, 1.5], "to": [-20, -12.5, 4], "radius": 2.5, "copies": [[40, 0, 0], [0, 25, 0], [40, 25, 0]] } ] }`;
		const device = (at: string) => `{ "world": 1, "objects": [ ${shell}, { "name": "pcb", "board": "boards/main.board.json", "at": ${at} } ] }`;
		await fs.writeFile(join(folder, 'device.world.json'), device('[0, 0, 4]'));
		// The board lowered into the posts it should lie on.
		await fs.writeFile(join(folder, 'sunk.world.json'), device('[0, 0, 3]'));
		await fs.writeFile(join(folder, 'lost.world.json'), '{ "world": 1, "objects": [ { "name": "pcb", "board": "none.board.json" }, { "name": "block", "steps": [ { "name": "body", "do": "box", "from": [0, 0, 0], "to": [1, 1, 1] } ] } ] }');
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	const run = (request: object) => runBaseHalfWorldCommand(JSON.stringify(request), folder);

	interface IReport {
		readonly ok: boolean;
		readonly written?: string | null;
		readonly objects?: readonly IReportObject[];
		readonly interferences?: readonly { readonly a: string; readonly b: string; readonly volume: number }[];
		readonly near?: readonly { readonly a: string; readonly b: string; readonly distance: number }[];
	}

	test('check reports the board with the shell around it, and how near they come', async () => {
		const result = await run({ check: 'device.world.json', near: 1.2 });
		const report = result.output as IReport;
		assert.deepStrictEqual([result.exitCode, report.ok, report.interferences], [0, true, []]);
		assert.deepStrictEqual(report.objects!.map(object => [object.name, object.board, object.steps.length, object.closed, object.pieces]), [['shell', undefined, 3, true, 1], ['pcb', 'boards/main.board.json', 20, true, 1]]);
		// The board lies on the posts, so the least distance between the two is 0; they share no space.
		assert.deepStrictEqual(report.near, [{ a: 'shell', b: 'pcb', distance: 0 }]);
		assert.deepStrictEqual((await run({ check: 'device.world.json', faces: 'pcb' })).exitCode, 0);
	});

	test('check ends with 1 for a board that sits in the posts, and for a board that is not there', async () => {
		const sunk = await run({ check: 'sunk.world.json' });
		const report = sunk.output as IReport;
		assert.deepStrictEqual([sunk.exitCode, report.ok, report.interferences!.map(pair => [pair.a, pair.b])], [1, false, [['shell', 'pcb']]]);
		// Each post goes 1 into the board around a hole of 2.7 through it.
		const expected = 4 * Math.PI * (2.5 ** 2 - 1.35 ** 2) * 1;
		assert.ok(Math.abs(report.interferences![0].volume - expected) < expected / 500, `${report.interferences![0].volume} of ${expected}`);
		const lost = await run({ check: 'lost.world.json' });
		assert.deepStrictEqual([lost.exitCode, (lost.output as IReport).objects!.map(object => [object.name, object.error])], [1, [['pcb', 'The file none.board.json is not there or cannot be read.'], ['block', undefined]]]);
	});

	test('picture writes a PNG of the shell with the board in it', async () => {
		const result = await run({ picture: 'device.world.json', out: 'device.png', size: [400, 300] });
		assert.deepStrictEqual([result.exitCode, result.output], [0, { ok: true, written: 'device.png' }]);
		const png = await fs.readFile(join(folder, 'device.png'));
		assert.deepStrictEqual([png.toString('latin1', 1, 4), png.readUInt32BE(16), png.readUInt32BE(20)], ['PNG', 400, 300]);
		// The board alone, cut open across its header.
		const alone = await run({ picture: 'device.world.json', out: 'board.png', objects: ['pcb'], section: { y: -11 } });
		assert.deepStrictEqual([alone.exitCode, alone.output], [0, { ok: true, written: 'board.png' }]);
	});

	test('export writes a STEP file with the shell and the board, each a solid of its own', async () => {
		const result = await run({ export: 'device.world.json', out: 'device.step' });
		assert.deepStrictEqual([result.exitCode, result.output], [0, { ok: true, written: 'device.step' }]);
		const step = await fs.readFile(join(folder, 'device.step'), 'utf8');
		assert.ok(step.startsWith('ISO-10303-21;') && step.trimEnd().endsWith('END-ISO-10303-21;'));
		assert.strictEqual((step.match(/MANIFOLD_SOLID_BREP\(/g) ?? []).length, 2);
		assert.ok(step.includes('\'shell\'') && step.includes('\'pcb\''), 'both objects are named');
		// The same world gives the same bytes.
		await run({ export: 'device.world.json', out: 'again.step' });
		assert.strictEqual(await fs.readFile(join(folder, 'again.step'), 'utf8'), step);
		// A mesh of the board alone, for printing a stand-in of it.
		const mesh = await run({ export: 'device.world.json', out: 'board.stl', objects: ['pcb'] });
		assert.deepStrictEqual([mesh.exitCode, (await fs.stat(join(folder, 'board.stl'))).size > 1000], [0, true]);
	});
});
