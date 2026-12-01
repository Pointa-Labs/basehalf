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
import { BaseHalfWorldBuilder, IBaseHalfWorldBuild } from '../../common/basehalfWorldBuilder.js';
import { baseHalfWorldFaceNameText } from '../../common/basehalfWorldFaceNames.js';
import { gatherBaseHalfWorldFiles } from '../../common/basehalfWorldFiles.js';
import { BASEHALF_WORLD_BOARD_COLOR } from '../../common/basehalfWorldFormat.js';
import { BaseHalfWorldKernelModule } from '../../common/basehalfWorldKernelModule.js';
import { readBaseHalfWorld } from '../../common/basehalfWorldReader.js';
import { baseHalfWorldReport } from '../../common/basehalfWorldReport.js';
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

/** The part of a polygon that lies within a box of the plane, `[x1, y1, x2, y2]`, cut side by side. */
function clipped(points: readonly (readonly [number, number])[], [x1, y1, x2, y2]: readonly number[]): (readonly [number, number])[] {
	let polygon = [...points];
	for (const [axis, bound, keep] of [[0, x1, 1], [0, x2, -1], [1, y1, 1], [1, y2, -1]] as const) {
		const inside = (point: readonly [number, number]) => (point[axis] - bound) * keep >= 0;
		const next: (readonly [number, number])[] = [];
		polygon.forEach((point, index) => {
			const before = polygon[(index + polygon.length - 1) % polygon.length];
			if (inside(point) !== inside(before)) {
				const t = (bound - before[axis]) / (point[axis] - before[axis]);
				next.push([before[0] + t * (point[0] - before[0]), before[1] + t * (point[1] - before[1])]);
			}
			if (inside(point)) {
				next.push(point);
			}
		});
		polygon = next;
	}
	return polygon;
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

	test('criterion 27: the measured board is one closed solid of its outline, less its holes, with the parts that have a height and the leads of its pads with holes', async () => {
		const started = performance.now();
		const built = await build({ 'device.world.json': worldWithBoard(), 'main.board.json': measuredBoard() });
		const took = performance.now() - started;
		assert.strictEqual(built.ok, true);
		const [pcb] = objects(built);
		assert.deepStrictEqual([pcb.name, pcb.board, pcb.file, pcb.error, pcb.closed, pcb.pieces], ['pcb', 'main.board.json', undefined, undefined, true, 1]);
		// The steps are the board, its four holes and the two of the socket, the thirteen parts, and the leads of the parts with holes in their
		// pads, each built: the socket's slots of two sizes, the button's four legs, and the header's four pins (D176).
		assert.deepStrictEqual(pcb.steps.map(step => step.name), ['board', 'H1', 'H2', 'H3', 'H4', 'J1-hole1', 'J1-hole2', 'J1', 'R1', 'R2', 'C1', 'U1', 'C2', 'U2', 'C3', 'R3', 'SW1', 'R4', 'D1', 'J2', 'J1-leads', 'J1-leads2', 'SW1-leads', 'J2-leads']);
		assert.deepStrictEqual([...new Set(pcb.steps.map(step => step.state))], ['built']);
		// The volume, from the file and its layout: the outline's area times 1.6, less the holes, plus each part's place times its height, plus
		// each pad's hole, a circle or a slot, times the 1.5 its lead stands out under the board.
		const reading = readBaseHalfBoard(measuredBoard(), name => engine.footprint(name));
		const layout = layOutBaseHalfBoard(reading.board!);
		const holes = layout.holes.reduce((sum, hole) => sum + Math.PI * (hole.diameter / 2) ** 2 * 1.6, 0);
		const parts = reading.board!.parts.reduce((sum, part, index) => sum + areaOf(layout.parts[index].body) * part.height!, 0);
		const drilled = layout.pads.filter(pad => pad.drill);
		const leads = drilled.reduce((sum, pad) => {
			const [long, short] = [Math.max(...pad.drill!), Math.min(...pad.drill!)];
			return sum + ((long - short) * short + Math.PI * (short / 2) ** 2) * 1.5;
		}, 0);
		assert.deepStrictEqual([layout.holes.length, Math.round(holes * 1000) / 1000, reading.board!.parts.every(part => part.height! > 0), drilled.map(pad => pad.part).join(' ')], [6, 37.875, true, 'J1 J1 J1 J1 SW1 SW1 SW1 SW1 J2 J2 J2 J2']);
		const expected = 46 * 30 * 1.6 - holes + parts + leads;
		assert.ok(Math.abs(pcb.volume! - expected) < 0.005, `the volume is ${pcb.volume}, and ${expected} was worked out`);
		// It stands where the world puts it: the bottom at 5 and the leads 1.5 below it, the top of the tallest part, the header of 8.5, at 5 + 1.6 + 8.5.
		assert.deepStrictEqual([pcb.box!.min[2], pcb.box!.max[2]], [3.5, 15.1]);
		// The socket hangs over the board's edge at the left; the right edge is the board's.
		assert.ok(pcb.box!.min[0] < -23 && pcb.box!.max[0] === 23, JSON.stringify(pcb.box));
		// A board gives its object the green of a board when the object gives no colour.
		assert.strictEqual(built.objects[0].color, BASEHALF_WORLD_BOARD_COLOR);
		assert.ok(took < 5000, `the world with the measured board built in ${Math.round(took)} ms`);
	});

	test('a board object with a mass is weighed in a check, at the centre of its body, and one without is unweighed (criterion 63, D214)', async () => {
		const weighed = baseHalfWorldReport(await build({ 'device.world.json': worldWithBoard('', '{ "name": "pcb", "board": "main.board.json", "at": [0, 0, 5], "mass": 12 }'), 'main.board.json': measuredBoard() }), builder) as unknown as { readonly mass?: { readonly grams: number; readonly centre: readonly number[]; readonly unweighed?: readonly string[] }; readonly objects: readonly { readonly name: string; readonly mass?: number }[] };
		assert.deepStrictEqual([weighed.mass?.grams, weighed.mass?.unweighed, weighed.objects[0].mass], [12, undefined, 12]);
		const centre = builder.measure((await build({ 'device.world.json': worldWithBoard(), 'main.board.json': measuredBoard() })).objects[0])!.centre;
		assert.deepStrictEqual(weighed.mass?.centre, centre.map(value => Math.round(value * 1e4) / 1e4 + 0));
		// With a block of 1.24 g a cubic centimetre beside it and no mass of its own, the board is unweighed, and the world weighs the block.
		const block = '{ "name": "block", "density": 1.24, "steps": [ { "name": "body", "do": "box", "from": [40, 0, 0], "to": [50, 10, 10] } ] }';
		const unweighed = baseHalfWorldReport(await build({ 'device.world.json': worldWithBoard(block), 'main.board.json': measuredBoard() }), builder) as unknown as { readonly mass?: { readonly grams: number; readonly unweighed?: readonly string[] } };
		assert.deepStrictEqual([unweighed.mass?.grams, unweighed.mass?.unweighed], [1.24, ['pcb']]);
	});

	test('criterion 27: a box that stands where the regulator is shares space with the board, and none when it is moved off', async () => {
		// The regulator U1 stands at [-4, 0] and is 1.6 high: from 6.6 to 8.2 above the ground.
		const box = (at: string) => `{ "name": "block", "at": ${at}, "steps": [ { "name": "body", "do": "box", "from": [-5, -1, 7], "to": [-3, 1, 9] } ] }`;
		const files = (at: string) => ({ 'device.world.json': worldWithBoard(box(at)), 'main.board.json': measuredBoard() });
		const inPart = baseHalfWorldReport(await build(files('[0, 0, 0]')), builder);
		// The board is named by the part that stands in the box (D176).
		assert.deepStrictEqual([inPart.ok, inPart.interferences], [false, [{ a: 'pcb.U1', b: 'block', volume: 4.8 }]]);
		// Lifted so that it lies on the regulator, it touches and shares nothing.
		const onPart = baseHalfWorldReport(await build(files('[0, 0, 1.2]')), builder);
		assert.deepStrictEqual([onPart.ok, onPart.interferences], [true, []]);
		assert.deepStrictEqual(boardReads, ['main.board.json', 'main.board.json']);
	});

	test('criterion 42: each pad with a hole of a part that is placed has a lead as long as the part\'s leads, under the board, or over it for a part on the bottom', async () => {
		const header = (leads: string) => measuredBoard().replace('"value": "1x4 2.54mm", "height": 8.5', `"value": "1x4 2.54mm", "height": 8.5${leads}`);
		const built = async (board: string) => objects(await build({ 'device.world.json': worldWithBoard(), 'main.board.json': board }))[0];
		// The header's leads made 3 long reach 3 below the board, and with none it has no leads.
		const long = await built(header(', "leads": 3'));
		const none = await built(header(', "leads": 0'));
		assert.deepStrictEqual([long.box!.min[2], long.steps.map(step => step.name).slice(-1), none.box!.min[2], none.steps.map(step => step.name).slice(-3)], [2, ['J2-leads'], 3.5, ['J1-leads', 'J1-leads2', 'SW1-leads']]);
		// A header on the bottom has its leads over the board, 1.5 above its top; a header that is not placed has none.
		const board = `{ "board": 1, "outline": { "rect": [20, 10] }, "thickness": 1,
			"parts": [
				{ "name": "J1", "footprint": "pinrow2", "at": [-5, 0], "side": "bottom", "height": 2.5 },
				{ "name": "J2", "footprint": "pinrow2", "at": [5, 0], "place": false }
			] }`;
		const flat = await build({ 'device.world.json': worldWithBoard('', '{ "name": "pcb", "board": "small.board.json" }'), 'small.board.json': board });
		const [pcb] = objects(flat);
		assert.deepStrictEqual([flat.ok, pcb.steps.map(step => step.name), pcb.box!.min[2], pcb.box!.max[2], pcb.pieces], [true, ['board', 'J1', 'J1-leads'], -2.5, 2.5, 1]);
		const faces = builder.faceList(flat.objects[0]);
		const ends = faces.filter(face => face.names.some(name => /^J1-leads(#2)?\.end$/.test(name)));
		assert.deepStrictEqual(ends.map(face => [face.kind, Math.round(face.at[2] * 1e6) / 1e6]), [['plane', 2.5], ['plane', 2.5]]);
		// Each lead is the hole's circle, 1 across for this header: the board, the body on the bottom, and the two leads above the board.
		const place = areaOf(layOutBaseHalfBoard(readBaseHalfBoard(board, name => engine.footprint(name)).board!).parts[0].body);
		assert.ok(Math.abs(pcb.volume! - (20 * 10 * 1 + place * 2.5 + 2 * Math.PI * 0.25 * 1.5)) < 1e-3, `the volume is ${pcb.volume}`);
		// A box under the measured board, its top 1 below the board's bottom, stands in the leads of the header, and in nothing else.
		const box = '{ "name": "block", "steps": [ { "name": "body", "do": "box", "from": [-6, -12.5, 3], "to": [6, -9.5, 4] } ] }';
		const under = baseHalfWorldReport(await build({ 'device.world.json': worldWithBoard(box), 'main.board.json': measuredBoard() }), builder);
		assert.deepStrictEqual([under.ok, under.interferences.map(pair => [pair.a, pair.b])], [false, [['pcb.J2-leads', 'block']]]);
		assert.ok(Math.abs(under.interferences[0].volume - 4 * Math.PI * 0.25 * 0.5) < 1e-3, `${under.interferences[0].volume}`);
	});

	test('criterion 43: a box that two parts stand into is an interference with each part, by how far it stands into it', async () => {
		// The capacitor C1 is 1.25 high and the regulator U1 1.6: a box from 1 above the board's top stands 0.25 into the one and 0.6 into the other.
		const box = '{ "name": "block", "steps": [ { "name": "body", "do": "box", "from": [-13, -1, 7.6], "to": [-2, 1, 9.6] } ] }';
		const report = baseHalfWorldReport(await build({ 'device.world.json': worldWithBoard(box), 'main.board.json': measuredBoard() }), builder);
		const layout = layOutBaseHalfBoard(readBaseHalfBoard(measuredBoard(), name => engine.footprint(name)).board!);
		// The part of a part's place that lies under the box, from x = -13 to -2 and from y = -1 to 1.
		const under = (name: string) => areaOf(clipped(layout.parts.find(part => part.name === name)!.body, [-13, -1, -2, 1]));
		assert.deepStrictEqual(report.interferences.map(pair => [pair.a, pair.b]), [['pcb.C1', 'block'], ['pcb.U1', 'block']]);
		const [c1, u1] = report.interferences.map(pair => pair.volume);
		assert.ok(Math.abs(c1 - under('C1') * 0.25) < 1e-3 && Math.abs(u1 - under('U1') * 0.6) < 1e-3, `${c1} and ${u1}`);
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
			['pcb', undefined, 24, 1],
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
		// The bodies of the twenty-four steps, and one for each object where it stands.
		assert.strictEqual(kernel.bodies, 26);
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
		// The board's bottom at 5, its leads 1.5 below it.
		assert.deepStrictEqual([built.ok, boardReads, inside.file, inside.object, inside.board, inside.box!.min[2], built.objects[0].color], [true, ['boards/main.board.json'], 'parts/inner.world.json', 'pcb', 'boards/main.board.json', 3.5, BASEHALF_WORLD_BOARD_COLOR]);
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
		readonly poses?: readonly { readonly ok: boolean; readonly interferences: readonly { readonly a: string; readonly b: string }[]; readonly [name: string]: unknown }[];
		readonly limits?: readonly { readonly okUntil?: number; readonly okFrom?: number; readonly interferences: readonly { readonly a: string; readonly b: string }[] }[];
		readonly least?: readonly { readonly a: string; readonly b: string; readonly distance: number; readonly [name: string]: unknown }[];
	}

	test('criterion 41: a lid whose wall sweeps through the header between three poses that are each ok is found with nothing named, and the header is named', async () => {
		// The lid is hinged along x 2 behind its back wall, at the height of its top; as it opens, the wall's lower edge swings forward
		// through the header. A window turns with it on the same hinge.
		const swing = (board: string) => `{ "world": 1, "parameters": { "open": 0 }, "objects": [
			{ "name": "pcb", "board": "${board}" },
			{ "name": "lid", "steps": [
				{ "name": "plate", "do": "box", "from": [-10, -17, 12], "to": [10, 10, 13] },
				{ "name": "wall", "do": "box", "from": [-10, -17, 3], "to": [10, -16, 12] } ],
				"turn": { "around": "x", "at": [0, -19, 13], "angle": "open" } },
			{ "name": "window", "steps": [ { "name": "pane", "do": "box", "from": [-2, 0, 13], "to": [2, 4, 13.5] } ],
				"turn": { "around": "x", "at": [0, -19, 13], "angle": "open" } } ] }`;
		await fs.writeFile(join(folder, 'swing.world.json'), swing('boards/main.board.json'));
		const result = await run({ check: 'swing.world.json', vary: { open: [0, 150], steps: 3 } });
		const report = result.output as IReport;
		assert.deepStrictEqual([result.exitCode, report.ok, report.poses!.map(pose => [pose.open, pose.ok])], [1, false, [[0, true], [75, true], [150, true]]]);
		// The wall's lower front edge, 3 in front of the hinge and 10 below it, meets the front of the header's place where
		// 3 cos(open) + 10 sin(open) = 19 + y, worked out by hand.
		const engine = await loadBaseHalfBoardEngine();
		const layout = layOutBaseHalfBoard(readBaseHalfBoard(measuredBoard(), name => engine.footprint(name)).board!);
		const front = Math.min(...layout.parts.find(part => part.name === 'J2')!.body.map(point => point[1]));
		const touch = (Math.asin((19 + front) / Math.hypot(3, 10)) - Math.atan2(3, 10)) * 180 / Math.PI;
		const [into, out] = report.limits!;
		assert.ok(touch - into.okUntil! > 0 && touch - into.okUntil! <= 0.1, `${into.okUntil} and ${touch}`);
		assert.deepStrictEqual([into.interferences, out.interferences, report.least!.map(least => [least.a, least.b, least.distance])], [[{ a: 'pcb.J2', b: 'lid' }], [{ a: 'pcb.J2', b: 'lid' }], [['pcb.J2', 'lid', 0]]]);
		// The same limits as with the pair named, which names the board's part in its least.
		const named = (await run({ check: 'swing.world.json', vary: { open: [0, 150], steps: 3 }, gaps: [['lid', 'pcb']] })).output as IReport;
		assert.deepStrictEqual([named.limits, named.least!.map(least => [least.a, least.b, least.distance, least.open])], [report.limits, [['lid', 'pcb.J2', 0, report.least![0].open]]]);
		// The header lowered to 2 is out of the lid's way: nothing is found between the poses, and the report says what the poses say.
		await fs.writeFile(join(folder, 'boards', 'low.board.json'), measuredBoard().replace('"value": "1x4 2.54mm", "height": 8.5', '"value": "1x4 2.54mm", "height": 2'));
		await fs.writeFile(join(folder, 'low.world.json'), swing('boards/low.board.json'));
		const low = await run({ check: 'low.world.json', vary: { open: [0, 150], steps: 3 } });
		assert.deepStrictEqual([low.exitCode, Object.keys(low.output)], [0, ['ok', 'objects', 'interferences', 'poses']]);
	});

	test('criterion 43: a limit names the part a block touches as it comes down onto the board, and so does the least of the pair named as the board', async () => {
		await fs.writeFile(join(folder, 'drop.world.json'), `{ "world": 1, "parameters": { "drop": 0 }, "objects": [
			{ "name": "pcb", "board": "boards/main.board.json" },
			{ "name": "block", "at": [0, 0, "-drop"], "steps": [ { "name": "body", "do": "box", "from": [-5, -1, 4], "to": [-3, 1, 6] } ] } ] }`);
		// The regulator's top is 1.6 above the board's top, at 3.2: the block's bottom, at 4, comes to lie on it at 0.8, where the two touch
		// and share nothing yet.
		const result = await run({ check: 'drop.world.json', vary: { drop: [0, 2], steps: 3 }, gaps: [['block', 'pcb']] });
		const report = result.output as IReport;
		assert.deepStrictEqual([result.exitCode, report.poses!.map(pose => pose.interferences.map(pair => `${pair.a} ${pair.b}`))], [1, [[], ['pcb.U1 block'], ['pcb.U1 block']]]);
		assert.deepStrictEqual(report.limits, [{ okUntil: 0.799, interferences: [{ a: 'pcb.U1', b: 'block' }] }]);
		assert.deepStrictEqual(report.least!.map(least => [least.a, least.b, least.distance, least.drop]), [['block', 'pcb.U1', 0, 0.8]]);
	});

	test('check reports the board with the shell around it, and how near they come', async () => {
		const result = await run({ check: 'device.world.json', near: 1.2 });
		const report = result.output as IReport;
		assert.deepStrictEqual([result.exitCode, report.ok, report.interferences], [0, true, []]);
		assert.deepStrictEqual(report.objects!.map(object => [object.name, object.board, object.steps.length, object.closed, object.pieces]), [['shell', undefined, 3, true, 1], ['pcb', 'boards/main.board.json', 24, true, 1]]);
		// The board lies on the posts, so the least distance between the two is 0; they share no space.
		assert.deepStrictEqual(report.near, [{ a: 'shell', b: 'pcb', distance: 0 }]);
		assert.deepStrictEqual((await run({ check: 'device.world.json', faces: 'pcb' })).exitCode, 0);
	});

	test('check ends with 1 for a board that sits in the posts, and for a board that is not there', async () => {
		const sunk = await run({ check: 'sunk.world.json' });
		const report = sunk.output as IReport;
		// The posts stand in the board itself; the leads of the header touch the tray's floor and share nothing with it.
		assert.deepStrictEqual([sunk.exitCode, report.ok, report.interferences!.map(pair => [pair.a, pair.b])], [1, false, [['shell', 'pcb.board']]]);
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
