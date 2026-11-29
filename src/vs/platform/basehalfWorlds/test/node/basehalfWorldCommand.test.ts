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
import { BASEHALF_WORLD_PICTURE_BACKGROUND } from '../../common/basehalfWorldMeshFiles.js';
import { BASEHALF_WORLD_AXIS_COLORS, BASEHALF_WORLD_LEGEND_COLOR, baseHalfWorldScaleLength } from '../../common/basehalfWorldPictureLegend.js';
import { runBaseHalfWorldCommand } from '../../node/basehalfWorldCommand.js';
import { enclosureWorld } from '../common/basehalfWorldTestWorlds.js';

/**
 * The command for agents, run as the command line runs it, in a folder of
 * its own: acceptance criterion 6 of docs/specs/worlds.md.
 */
suite('BaseHalf worlds: the command for agents (D161)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(60000);

	let folder: string;

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-world-'));
		await fs.writeFile(join(folder, 'enclosure.world.json'), enclosureWorld());
		await fs.writeFile(join(folder, 'failing.world.json'), enclosureWorld({ feet: 30 }));
		// A cup and a round red lid that hangs 0.3 above it.
		await fs.writeFile(join(folder, 'pair.world.json'), `{ "world": 1, "objects": [
		{ "name": "cup", "color": "#40a060", "steps": [ { "name": "body", "do": "box", "from": [0, 0, 0], "to": [10, 20, 30] }, { "name": "hollow", "do": "shell", "wall": 1, "open": ["body.+z"] } ] },
		{ "name": "lid", "color": "#d02020", "steps": [ { "name": "plate", "do": "cylinder", "from": [5, 10, 30.3], "to": [5, 10, 32], "radius": 16 } ] } ] }`);
		await fs.writeFile(join(folder, 'broken.world.json'), '{ "world": 1, "objects": [ { "name": "part", "steps": [ { "name": "body", "do": "box", "from": [0, 0, 0], "to": [1, 1, "tall"] } ] } ] }');
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	const run = (request: object | string) => runBaseHalfWorldCommand(typeof request === 'string' ? request : JSON.stringify(request), folder);

	interface IReport {
		readonly ok: boolean;
		readonly error?: string;
		readonly errors?: readonly { readonly path: string; readonly line: number; readonly message: string }[];
		readonly written?: string | null;
		readonly objects?: readonly { readonly name: string; readonly volume?: number; readonly faces?: number; readonly closed?: boolean; readonly steps: readonly { readonly name: string; readonly state: string; readonly error?: string }[] }[];
	}

	test('check prints the report and ends with 0 for a world that built', async () => {
		const result = await run({ check: 'enclosure.world.json' });
		const report = result.output as IReport;
		assert.strictEqual(result.exitCode, 0);
		assert.strictEqual(report.ok, true);
		assert.deepStrictEqual(report.objects?.map(object => [object.name, object.faces, object.closed, object.steps.length]), [['shell', 63, true, 9]]);
		assert.ok(Math.abs(report.objects![0].volume! - 34004.5656) <= 0.05, `volume ${report.objects![0].volume}`);
	});

	test('check ends with 1 for a step that failed, and names it', async () => {
		const result = await run({ check: 'failing.world.json' });
		const report = result.output as IReport;
		assert.strictEqual(result.exitCode, 1);
		assert.strictEqual(report.ok, false);
		const feet = report.objects![0].steps[8];
		assert.deepStrictEqual([feet.name, feet.state], ['feet', 'failed']);
		assert.ok(feet.error);
		assert.strictEqual(report.objects![0].faces, 59);
	});

	test('an error of the file is printed with its place and line, and nothing is built', async () => {
		const result = await run({ check: 'broken.world.json' });
		assert.strictEqual(result.exitCode, 1);
		assert.deepStrictEqual(result.output, { ok: false, errors: [{ path: 'objects[0].steps[0].to[2]', line: 1, message: '"tall" cannot be worked out: no parameter is named "tall".' }] });
	});

	test('picture writes a PNG of the asked size that the body fills between a fifth and nine tenths of', async () => {
		const result = await run({ picture: 'enclosure.world.json', out: 'enclosure.png', view: 'iso', size: [320, 240] });
		assert.strictEqual(result.exitCode, 0);
		assert.strictEqual((result.output as IReport).written, 'enclosure.png');
		const png = await fs.readFile(join(folder, 'enclosure.png'));
		assert.deepStrictEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [320, 240]);
		// The picture's points, unpacked: each row begins with one byte, then four for each point.
		const length = png.readUInt32BE(33);
		assert.strictEqual(png.toString('latin1', 37, 41), 'IDAT');
		const raw = inflateSync(png.subarray(41, 41 + length));
		assert.strictEqual(raw.length, 240 * (320 * 4 + 1));
		let covered = 0;
		for (let y = 0; y < 240; y++) {
			for (let x = 0; x < 320; x++) {
				const at = y * (320 * 4 + 1) + 1 + x * 4;
				if (BASEHALF_WORLD_PICTURE_BACKGROUND.some((value, index) => raw[at + index] !== value)) {
					covered++;
				}
			}
		}
		const share = covered / (320 * 240);
		assert.ok(share > 0.2 && share < 0.9, `the body covers ${share}`);
	});

	test('export writes an STL file whose mesh is closed and holds the volume of the body', async () => {
		const result = await run({ export: 'enclosure.world.json', out: 'enclosure.stl' });
		assert.strictEqual(result.exitCode, 0);
		const stl = await fs.readFile(join(folder, 'enclosure.stl'));
		const count = stl.readUInt32LE(80);
		assert.strictEqual(stl.length, 84 + count * 50);
		assert.ok(count > 500);
		let six = 0;
		// Every side of a triangle is the side of exactly one other, the other way round.
		const sides = new Map<string, number>();
		const corner = (at: number) => [stl.readFloatLE(at), stl.readFloatLE(at + 4), stl.readFloatLE(at + 8)];
		const key = (point: number[]) => point.map(value => value.toFixed(4)).join(',');
		for (let t = 0; t < count; t++) {
			const at = 84 + t * 50;
			const [a, b, c] = [corner(at + 12), corner(at + 24), corner(at + 36)];
			six += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
			for (const [from, to] of [[a, b], [b, c], [c, a]]) {
				sides.set(`${key(from)}>${key(to)}`, (sides.get(`${key(from)}>${key(to)}`) ?? 0) + 1);
			}
		}
		let open = 0;
		for (const [side, times] of sides) {
			const [from, to] = side.split('>');
			if (times !== 1 || sides.get(`${to}>${from}`) !== 1) {
				open++;
			}
		}
		assert.strictEqual(open, 0, 'the mesh is closed');
		assert.ok(Math.abs(six / 6 - 34004.5656) < 34004.5656 * 0.005, `the mesh holds ${six / 6}`);
	});

	test('export writes a STEP file of the exact solids, the same bytes each time', async () => {
		const result = await run({ export: 'enclosure.world.json', out: 'enclosure.step' });
		assert.strictEqual(result.exitCode, 0);
		assert.strictEqual((result.output as IReport).written, 'enclosure.step');
		const step = await fs.readFile(join(folder, 'enclosure.step'), 'utf8');
		assert.ok(step.startsWith('ISO-10303-21;'));
		assert.ok(step.trimEnd().endsWith('END-ISO-10303-21;'));
		const count = (entity: string) => step.split(`=${entity}(`).length - 1;
		// One solid named after its object, with a face for each of the body's 63, each surface as what it is.
		assert.deepStrictEqual([count('MANIFOLD_SOLID_BREP'), count('ADVANCED_FACE'), count('PLANE'), count('CYLINDRICAL_SURFACE'), count('TOROIDAL_SURFACE'), count('B_SPLINE_SURFACE_WITH_KNOTS')], [1, 63, 21, 30, 12, 0]);
		assert.ok(step.includes(`MANIFOLD_SOLID_BREP('shell'`));
		assert.ok(step.includes(`PRODUCT('enclosure'`));
		assert.ok(/SI_UNIT\(\.MILLI\.,\.METRE\.\)/.test(step));
		await run({ export: 'enclosure.world.json', out: 'again.stp' });
		assert.strictEqual(await fs.readFile(join(folder, 'again.stp'), 'utf8'), step.replace(/enclosure\.step/g, 'again.stp'));
		await fs.rm(join(folder, 'again.stp'));
		await fs.rm(join(folder, 'enclosure.step'));
	});

	test('picture and export say a right world in a word, and a wrong one as check does', async () => {
		const right = await run({ picture: 'enclosure.world.json', out: 'word.png', size: [64, 64] });
		assert.deepStrictEqual([right.exitCode, right.output], [0, { ok: true, written: 'word.png' }]);
		const wrong = await run({ export: 'failing.world.json', out: 'wrong.stl' });
		const report = wrong.output as IReport;
		assert.deepStrictEqual([wrong.exitCode, report.ok, report.written, report.objects?.[0].steps[8].state], [1, false, 'wrong.stl', 'failed']);
		await fs.rm(join(folder, 'word.png'));
		await fs.rm(join(folder, 'wrong.stl'));
	});

	test('check lists the faces of an object, and the objects that come near each other', async () => {
		const faces = (await run({ check: 'pair.world.json', faces: 'cup' })).output as { objects: { name: string; faceList?: { names: string[]; kind: string; at: number[]; normal?: number[] }[] }[] };
		const [cup, lid] = faces.objects;
		assert.strictEqual(lid.faceList, undefined);
		assert.strictEqual(cup.faceList?.length, 11);
		const floor = cup.faceList?.find(face => face.names[0] === 'hollow.inside.body.-z');
		assert.deepStrictEqual([floor?.names, floor?.kind, floor?.at[2], floor?.normal], [['hollow.inside.body.-z'], 'plane', 1, [0, 0, 1]]);
		// The lid is a plate with a round side: its axis and its radius are told.
		const lidFaces = (await run({ check: 'pair.world.json', faces: 'lid' })).output as { objects: { faceList?: object[] }[] };
		assert.deepStrictEqual(lidFaces.objects[1].faceList?.find(face => (face as { kind: string }).kind === 'cylinder'), { names: ['plate.side'], kind: 'cylinder', at: (lidFaces.objects[1].faceList!.find(face => (face as { kind: string }).kind === 'cylinder') as { at: number[] }).at, axis: { at: [5, 10, 30.3], along: [0, 0, 1] }, radius: 16 });
		const near = await run({ check: 'pair.world.json', near: 0.5 });
		assert.deepStrictEqual([near.exitCode, (near.output as { near?: object[] }).near], [0, [{ a: 'cup', b: 'lid', distance: 0.3 }]]);
		assert.deepStrictEqual(((await run({ check: 'pair.world.json', near: 0.2 })).output as { near?: object[] }).near, []);
		assert.strictEqual(((await run({ check: 'pair.world.json' })).output as { near?: object[] }).near, undefined);
	});

	test('a gap is measured between two things that are named, with the two points it lies between', async () => {
		interface IGaps { ok: boolean; error?: string; gaps?: { a: string; b: string; distance: number; from: number[]; to: number[] }[] }
		// The lid hangs 0.3 above the cup, whose inner floor is 1 above its bottom.
		const measured = await run({ check: 'pair.world.json', gaps: [['cup', 'lid'], ['cup.hollow.inside.body.-z', 'lid.plate.from'], ['cup.body.-x', 'cup.body.+x']] });
		const gaps = (measured.output as IGaps).gaps!;
		assert.deepStrictEqual([measured.exitCode, gaps.map(gap => [gap.a, gap.b, gap.distance])], [0, [['cup', 'lid', 0.3], ['cup.hollow.inside.body.-z', 'lid.plate.from', 29.3], ['cup.body.-x', 'cup.body.+x', 10]]]);
		// The two points of the first lie one over the other, on the cup's rim and under the lid.
		assert.deepStrictEqual([gaps[0].from[2], gaps[0].to[2], gaps[0].from[0] === gaps[0].to[0]], [30, 30.3, true]);
		const error = async (pairs: unknown) => ((await run({ check: 'pair.world.json', gaps: pairs })).output as IGaps).error;
		assert.strictEqual(await error([['cup', 'knob']]), '"knob" names no object that built; the world has "cup", "lid".');
		assert.strictEqual(await error([['cup.rim', 'lid']]), 'The object "cup" has no face "rim".');
		assert.strictEqual(await error([['cup']]), '"gaps" is a list of pairs to measure between, each two names: an object, or an object, a dot, and a face of it, such as [["pcb.J1", "base.usb"], ["lid", "pin"]].');
	});

	test('a picture is drawn of some objects, or cut open at a plane', async () => {
		/** The colours of a written picture's points, each counted. */
		const colours = async (request: object) => {
			const result = await run({ ...request, out: 'cut.png', size: [200, 150] });
			assert.strictEqual(result.exitCode, 0, JSON.stringify(result.output));
			const png = await fs.readFile(join(folder, 'cut.png'));
			const raw = inflateSync(png.subarray(41, 41 + png.readUInt32BE(33)));
			const counted = new Map<string, number>();
			for (let y = 0; y < 150; y++) {
				for (let x = 0; x < 200; x++) {
					const at = y * (200 * 4 + 1) + 1 + x * 4;
					const colour = `${raw[at]},${raw[at + 1]},${raw[at + 2]}`;
					counted.set(colour, (counted.get(colour) ?? 0) + 1);
				}
			}
			await fs.rm(join(folder, 'cut.png'));
			return counted;
		};
		// The lid is red, far redder than the x of the picture's axes. From the top it hides the cup, and without it nothing so red is drawn.
		const red = (counted: Map<string, number>) => [...counted].filter(([colour]) => { const [r, g, b] = colour.split(',').map(Number); return r > 4 * g && r > 4 * b; }).reduce((sum, [, times]) => sum + times, 0);
		assert.ok(red(await colours({ picture: 'pair.world.json', view: 'top' })) > 5000);
		assert.strictEqual(red(await colours({ picture: 'pair.world.json', view: 'top', hide: ['lid'] })), 0);
		assert.strictEqual(red(await colours({ picture: 'pair.world.json', view: 'top', objects: ['cup'] })), 0);
		// Cut open at y = 10 and seen from the front, the cup's wall is drawn in the darker tone of its green.
		const whole = await colours({ picture: 'pair.world.json', view: 'front', objects: ['cup'] });
		const open = await colours({ picture: 'pair.world.json', view: 'front', objects: ['cup'], section: { y: 10 } });
		const tone = [0x40, 0xa0, 0x60].map(value => Math.round(value * 0.62));
		const dark = (counted: Map<string, number>) => [...counted].filter(([colour]) => colour.split(',').map(Number).every((value, index) => Math.abs(value - tone[index]) <= 40 && value < [0x40, 0xa0, 0x60][index] * 0.8)).reduce((sum, [, times]) => sum + times, 0);
		assert.ok(dark(open) > 300 && dark(open) > 4 * dark(whole), `${dark(open)} and ${dark(whole)}`);
		// A ball sunk into the cup's floor from below shares space with it: the space is drawn in red, seen through the cup from above.
		await fs.writeFile(join(folder, 'sunk.world.json'), `{ "world": 1, "objects": [
			{ "name": "cup", "color": "#40a060", "steps": [ { "name": "body", "do": "box", "from": [0, 0, 0], "to": [10, 20, 30] } ] },
			{ "name": "ball", "color": "#4060c0", "steps": [ { "name": "body", "do": "sphere", "center": [5, 10, 0], "radius": 3 } ] } ] }`);
		const shared = await run({ picture: 'sunk.world.json', out: 'cut.png', size: [200, 150], view: 'top' });
		assert.deepStrictEqual([shared.exitCode, (shared.output as IReport).ok, (shared.output as IReport).written], [1, false, 'cut.png']);
		const sunk = await fs.readFile(join(folder, 'cut.png'));
		const raw = inflateSync(sunk.subarray(41, 41 + sunk.readUInt32BE(33)));
		let reddish = 0;
		for (let y = 0; y < 150; y++) {
			for (let x = 0; x < 200; x++) {
				const at = y * (200 * 4 + 1) + 1 + x * 4;
				if (raw[at] > 150 && raw[at] > 1.3 * raw[at + 1] && raw[at] > 1.3 * raw[at + 2]) {
					reddish++;
				}
			}
		}
		assert.ok(reddish > 150, `${reddish}`);
		await fs.rm(join(folder, 'cut.png'));
		await fs.rm(join(folder, 'sunk.world.json'));
		const refused = await run({ picture: 'pair.world.json', out: 'cut.png', view: 'front', section: { x: 5 } });
		assert.deepStrictEqual([refused.exitCode, (refused.output as IReport).error], [1, 'The view "front" looks along the plane x = 5, so the cut would not be seen. Take a view that looks at it, such as "iso".']);
		const none = await run({ picture: 'pair.world.json', out: 'cut.png', hide: ['knob'] });
		assert.deepStrictEqual([none.exitCode, (none.output as IReport).error], [1, 'The world has no object named "knob"; it has "cup", "lid".']);
	});

	test('an STL is written of the objects that are meant, as fine as asked', async () => {
		const triangles = async (request: object) => {
			const result = await run({ export: 'pair.world.json', out: 'pair.stl', ...request });
			assert.strictEqual(result.exitCode, 0, JSON.stringify(result.output));
			const count = (await fs.readFile(join(folder, 'pair.stl'))).readUInt32LE(80);
			await fs.rm(join(folder, 'pair.stl'));
			return count;
		};
		const both = await triangles({});
		const lid = await triangles({ objects: ['lid'] });
		assert.ok(lid > 0 && lid < both, `${lid} of ${both}`);
		assert.ok(await triangles({ objects: ['lid'], tolerance: 0.002 }) > 2 * lid);
		// A scene for programs that show and render: one mesh for each object under a root named after the file, in millimetres, z up.
		const scene = await run({ export: 'pair.world.json', out: 'pair.usda' });
		assert.strictEqual(scene.exitCode, 0);
		const usd = await fs.readFile(join(folder, 'pair.usda'), 'utf8');
		assert.ok(usd.startsWith('#usda 1.0\n(\n    defaultPrim = "pair"\n    metersPerUnit = 0.001\n    upAxis = "Z"\n)\n'));
		assert.deepStrictEqual([...usd.matchAll(/def (\w+) "(\w+)"/g)].map(found => [found[1], found[2]]), [['Xform', 'pair'], ['Mesh', 'cup'], ['Mesh', 'lid']]);
		// Every corner a triangle names is a point of its mesh, and the lid is the red the file gives it.
		const counts = [...usd.matchAll(/faceVertexIndices = \[([^\]]*)\]/g)].map(found => Math.max(...found[1].split(', ').map(Number)) + 1);
		const points = [...usd.matchAll(/point3f\[\] points = \[([^\]]*)\]/g)].map(found => found[1].split('), (').length);
		assert.deepStrictEqual(counts, points);
		assert.ok(usd.includes('primvars:displayColor = [(0.81569, 0.12549, 0.12549)]'));
		await run({ export: 'pair.world.json', out: 'again.usda' });
		assert.strictEqual(await fs.readFile(join(folder, 'again.usda'), 'utf8'), usd);
		await fs.rm(join(folder, 'pair.usda'));
		await fs.rm(join(folder, 'again.usda'));
		const step = await run({ export: 'pair.world.json', out: 'pair.step', hide: ['cup'] });
		assert.strictEqual(step.exitCode, 0);
		const text = await fs.readFile(join(folder, 'pair.step'), 'utf8');
		assert.deepStrictEqual([text.includes(`MANIFOLD_SOLID_BREP('lid'`), text.includes(`MANIFOLD_SOLID_BREP('cup'`)], [true, false]);
		await fs.rm(join(folder, 'pair.step'));
	});

	test('a part that turns on a hinge is checked along its way, at values of a parameter the file is not changed for', async () => {
		// A lid on a box, hinged along its back edge, and a stop behind it that the lid meets on its way up.
		const hinge = `{ "world": 1, "parameters": { "open": 0, "lift": "open" }, "objects": [
			{ "name": "base", "steps": [ { "name": "body", "do": "box", "from": [0, 0, 0], "to": [40, 30, 10] } ] },
			{ "name": "lid", "color": "#d02020", "steps": [ { "name": "plate", "do": "box", "from": [0, 0, 10], "to": [40, 30, 12] } ],
				"turn": { "around": "-x", "at": [0, 30, 10], "angle": "lift" } },
			{ "name": "stop", "steps": [ { "name": "bar", "do": "box", "from": [10, 31, 12], "to": [30, 33, 40] } ] } ] }`;
		await fs.writeFile(join(folder, 'hinge.world.json'), hinge);
		interface IPosed { ok: boolean; error?: string; errors?: { path: string }[]; objects?: { name: string; box?: { min: number[]; max: number[] } }[]; poses?: { open: number; ok: boolean; interferences: { a: string; b: string }[] }[] }
		const closed = await run({ check: 'hinge.world.json' });
		assert.deepStrictEqual([closed.exitCode, (closed.output as IPosed).poses], [0, undefined]);
		// Along the way: free up to 45 degrees, and in the stop from 60 on.
		const way = await run({ check: 'hinge.world.json', vary: { open: [0, 90], steps: 7 }, gaps: [['lid', 'stop']] });
		const poses = (way.output as IPosed).poses!;
		// The gap to the stop along the way: a millimetre while the lid is down, and none once it is in the stop.
		assert.deepStrictEqual((poses as unknown as { gaps: { distance: number }[] }[]).map(pose => pose.gaps[0].distance > 0), [true, true, true, true, false, false, false]);
		assert.strictEqual((poses as unknown as { gaps: { distance: number }[] }[])[0].gaps[0].distance, 1);
		assert.deepStrictEqual([way.exitCode, (way.output as IPosed).ok, poses.map(pose => [pose.open, pose.ok])], [1, false, [[0, true], [15, true], [30, true], [45, true], [60, false], [75, false], [90, false]]]);
		assert.deepStrictEqual(poses[4].interferences.map(pair => [pair.a, pair.b]), [['lid', 'stop']]);
		// At one value: the lid stands upright behind the box's back edge at 90 degrees.
		const upright = await run({ check: 'hinge.world.json', set: { open: 90 } });
		const lid = (upright.output as IPosed).objects!.find(object => object.name === 'lid')!;
		assert.deepStrictEqual([upright.exitCode, lid.box], [1, { min: [0, 30, 10], max: [40, 32, 40] }]);
		assert.strictEqual((await run({ check: 'hinge.world.json', set: { open: 45 } })).exitCode, 0);
		const pictured = await run({ picture: 'hinge.world.json', out: 'hinge.png', set: { open: 45 }, size: [200, 150] });
		assert.deepStrictEqual([pictured.exitCode, pictured.output], [0, { ok: true, written: 'hinge.png' }]);
		// The file is as it was.
		assert.strictEqual(await fs.readFile(join(folder, 'hinge.world.json'), 'utf8'), hinge);
		const unknown = await run({ check: 'hinge.world.json', set: { wide: 3 } });
		assert.deepStrictEqual([unknown.exitCode, (unknown.output as IPosed).errors?.map(error => error.path)], [1, ['set.wide']]);
		assert.strictEqual(((await run({ check: 'hinge.world.json', vary: { wide: [0, 1] } })).output as IPosed).error, 'The file has no parameter named "wide" to vary; it has "open", "lift".');
		assert.strictEqual(((await run({ check: 'hinge.world.json', vary: { open: [0, 90], steps: 1 } })).output as IPosed).error,
			'"vary" builds the world at several values of one parameter, from one to another: {"open": [0, 110], "steps": 12}; "steps" is from 2 to 200, and 11 when it is left out. "vary": "open", the name alone, takes the range the file gives the parameter.');
		await fs.rm(join(folder, 'hinge.png'));
		await fs.rm(join(folder, 'hinge.world.json'));
	});

	test('a parameter with a range is varied by its name alone, over the range its file gives it (D181)', async () => {
		// The hinge above, its angle a joint from 0 to 90, an expression of the parameter before it.
		const hinge = `{ "world": 1, "parameters": { "most": 90, "open": { "value": 0, "range": [0, "most"] }, "lift": "open" }, "objects": [
			{ "name": "base", "steps": [ { "name": "body", "do": "box", "from": [0, 0, 0], "to": [40, 30, 10] } ] },
			{ "name": "lid", "steps": [ { "name": "plate", "do": "box", "from": [0, 0, 10], "to": [40, 30, 12] } ],
				"turn": { "around": "-x", "at": [0, 30, 10], "angle": "lift" } },
			{ "name": "stop", "steps": [ { "name": "bar", "do": "box", "from": [10, 31, 12], "to": [30, 33, 40] } ] } ] }`;
		await fs.writeFile(join(folder, 'joint.world.json'), hinge);
		const byName = await run({ check: 'joint.world.json', vary: 'open' });
		const written = await run({ check: 'joint.world.json', vary: { open: [0, 90] } });
		// The same report: 11 poses over the range, and the limit where the lid meets the stop.
		assert.deepStrictEqual(byName, written);
		const output = byName.output as { ok: boolean; poses: { open: number }[]; limits?: { okUntil?: number }[] };
		assert.deepStrictEqual([byName.exitCode, output.ok, output.poses.map(pose => pose.open), output.limits?.map(limit => limit.okUntil !== undefined)], [1, false, [0, 9, 18, 27, 36, 45, 54, 63, 72, 81, 90], [true]]);
		// A parameter without a range is refused in words that say how to give it one.
		const refused = await run({ check: 'joint.world.json', vary: 'lift' });
		assert.deepStrictEqual([refused.exitCode, (refused.output as { error: string }).error], [1,
			'"lift" has no range in joint.world.json, so "vary" does not know how far to move it: give it one in the file, as "lift": { "value": 0, "range": [lowest, highest] }, or give the two values, as "vary": { "lift": [from, to] }.']);
		assert.strictEqual(((await run({ check: 'joint.world.json', vary: 'wide' })).output as { error: string }).error, 'The file has no parameter named "wide" to vary; it has "most", "open", "lift".');
		// A value of `set` may lie outside the range: the range says what the parameter is meant to take.
		const beyond = (await run({ check: 'joint.world.json', set: { open: 120 } })).output as { ok: boolean; errors?: unknown; interferences: { a: string; b: string }[] };
		assert.deepStrictEqual([beyond.errors, beyond.ok, beyond.interferences.map(pair => `${pair.a} ${pair.b}`)], [undefined, false, ['lid stop']]);
		assert.strictEqual(await fs.readFile(join(folder, 'joint.world.json'), 'utf8'), hinge);
		await fs.rm(join(folder, 'joint.world.json'));
	});

	test('a world is pictured from below as it is from above', async () => {
		const below = await run({ picture: 'pair.world.json', out: 'below.png', view: 'below', size: [200, 150] });
		assert.deepStrictEqual([below.exitCode, below.output], [0, { ok: true, written: 'below.png' }]);
		// From below the cup's green bottom is seen, and from above the red lid that covers it.
		const greenAndRed = async (file: string) => {
			const png = await fs.readFile(join(folder, file));
			const raw = inflateSync(png.subarray(41, 41 + png.readUInt32BE(33)));
			let green = 0, red = 0;
			for (let y = 0; y < 150; y++) {
				for (let x = 0; x < 200; x++) {
					const at = y * (200 * 4 + 1) + 1 + x * 4;
					green += raw[at + 1] > 1.5 * raw[at] && raw[at + 1] > 1.3 * raw[at + 2] ? 1 : 0;
					red += raw[at] > 4 * raw[at + 1] ? 1 : 0;
				}
			}
			return [green, red];
		};
		const [greenBelow, redBelow] = await greenAndRed('below.png');
		await run({ picture: 'pair.world.json', out: 'above.png', view: 'iso', size: [200, 150] });
		const [, redAbove] = await greenAndRed('above.png');
		assert.ok(greenBelow > 1000 && redAbove > 2 * redBelow, `${greenBelow}, ${redBelow}, ${redAbove}`);
		await fs.rm(join(folder, 'below.png'));
		await fs.rm(join(folder, 'above.png'));
	});

	test('a picture says its size and its directions: a bar with its millimetres and the three axes', async () => {
		const result = await run({ picture: 'pair.world.json', out: 'legend.png', view: 'front', size: [400, 300] });
		assert.strictEqual(result.exitCode, 0);
		const png = await fs.readFile(join(folder, 'legend.png'));
		const raw = inflateSync(png.subarray(41, 41 + png.readUInt32BE(33)));
		const count = (colour: readonly number[], x0: number, x1: number, y0: number, y1: number) => {
			let found = 0;
			for (let y = y0; y < y1; y++) {
				for (let x = x0; x < x1; x++) {
					const at = y * (400 * 4 + 1) + 1 + x * 4;
					if (colour.every((value, index) => raw[at + index] === value)) {
						found++;
					}
				}
			}
			return found;
		};
		// From the front x and z lie in the picture, and y points away: its axis is not drawn.
		assert.ok(count(BASEHALF_WORLD_AXIS_COLORS[0], 0, 100, 200, 300) > 20 && count(BASEHALF_WORLD_AXIS_COLORS[2], 0, 100, 200, 300) > 20);
		assert.strictEqual(count(BASEHALF_WORLD_AXIS_COLORS[1], 0, 400, 0, 300), 0);
		// The bar and its length are at the lower right.
		assert.ok(count(BASEHALF_WORLD_LEGEND_COLOR, 250, 400, 250, 300) > 60);
		// The cup and its lid are 34 wide in a frame they fill to 84 hundredths: a bar of 5 is nearest to a sixth of the width.
		assert.strictEqual(baseHalfWorldScaleLength(400 * 0.84 / 32, 400), 5);
		assert.deepStrictEqual([baseHalfWorldScaleLength(10, 600), baseHalfWorldScaleLength(0.3, 1200), baseHalfWorldScaleLength(2000, 1200)], [10, 500, 0.1]);
		await fs.rm(join(folder, 'legend.png'));
	});

	test('what is asked wrongly is answered in words, and nothing is written', async () => {
		const error = async (request: object | string) => {
			const result = await run(request);
			assert.strictEqual(result.exitCode, 1);
			return (result.output as IReport).error;
		};
		const usage = 'Give one JSON object: {"check": "<file>"}, {"picture": "<file>", "out": "<file>.png"}, {"export": "<file>", "out": "<file>.step"}, {"run": "<file>"}, {"fastener": "M3x10 ISO 4762"}, or {"hole": "M3"}.';
		assert.strictEqual(await error('check enclosure'), `What follows --world is not JSON. ${usage}`);
		assert.strictEqual(await error({}), usage);
		assert.strictEqual(await error({ check: 'a.world.json', export: 'a.world.json' }), usage);
		assert.strictEqual(await error({ check: 'enclosure.json' }), '"check" names a world file, whose name ends in .world.json.');
		assert.strictEqual(await error({ check: 'enclosure.world.json', out: 'a.png' }), '"out" does not go with "check". Its fields are "check", "near", "thin", "faces", "gaps", "set", "vary".');
		assert.strictEqual(await error({ picture: 'enclosure.world.json' }), '"out" names the picture to write, a file whose name ends in .png.');
		assert.strictEqual(await error({ picture: 'enclosure.world.json', out: 'copy.world.json' }), '"out" names the picture to write, a file whose name ends in .png.');
		assert.strictEqual(await error({ picture: 'enclosure.world.json', out: 'a.png', view: 'under' }), '"view" is one of "iso", "below", "front", "back", "left", "right", "top", "bottom".');
		assert.strictEqual(await error({ picture: 'enclosure.world.json', out: 'a.png', size: [10, 10] }), '"size" is the width and the height of the picture, each a whole number from 64 to 4096.');
		assert.strictEqual(await error({ export: 'enclosure.world.json', out: 'a.obj' }), '"out" names the file to write; its name ends in .step for the exact solids, in .stl for a mesh, in .usda for a scene, or in .dxf for the flat outline at a section.');
		assert.strictEqual(await error({ check: 'missing.world.json' }), 'The world file missing.world.json cannot be read: there is no such file.');
		assert.deepStrictEqual((await fs.readdir(folder)).sort(), ['broken.world.json', 'enclosure.png', 'enclosure.stl', 'enclosure.world.json', 'failing.world.json', 'pair.world.json']);
	});
});
