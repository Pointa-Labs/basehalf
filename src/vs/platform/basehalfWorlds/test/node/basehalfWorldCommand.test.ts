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

	test('what is asked wrongly is answered in words, and nothing is written', async () => {
		const error = async (request: object | string) => {
			const result = await run(request);
			assert.strictEqual(result.exitCode, 1);
			return (result.output as IReport).error;
		};
		const usage = 'Give one JSON object: {"check": "<file>"}, {"picture": "<file>", "out": "<file>.png"}, or {"export": "<file>", "out": "<file>.step"}.';
		assert.strictEqual(await error('check enclosure'), `What follows --world is not JSON. ${usage}`);
		assert.strictEqual(await error({}), usage);
		assert.strictEqual(await error({ check: 'a.world.json', export: 'a.world.json' }), usage);
		assert.strictEqual(await error({ check: 'enclosure.json' }), '"check" names a world file, whose name ends in .world.json.');
		assert.strictEqual(await error({ check: 'enclosure.world.json', out: 'a.png' }), '"out" does not go with "check". Its fields are "check".');
		assert.strictEqual(await error({ picture: 'enclosure.world.json' }), '"out" names the picture to write, a file whose name ends in .png.');
		assert.strictEqual(await error({ picture: 'enclosure.world.json', out: 'copy.world.json' }), '"out" names the picture to write, a file whose name ends in .png.');
		assert.strictEqual(await error({ picture: 'enclosure.world.json', out: 'a.png', view: 'under' }), '"view" is one of "iso", "front", "back", "left", "right", "top", "bottom".');
		assert.strictEqual(await error({ picture: 'enclosure.world.json', out: 'a.png', size: [10, 10] }), '"size" is the width and the height of the picture, each a whole number from 64 to 4096.');
		assert.strictEqual(await error({ export: 'enclosure.world.json', out: 'a.obj' }), '"out" names the file to write; its name ends in .step for the exact solids, or in .stl for a mesh.');
		assert.strictEqual(await error({ check: 'missing.world.json' }), 'The world file missing.world.json cannot be read: there is no such file.');
		assert.deepStrictEqual((await fs.readdir(folder)).sort(), ['broken.world.json', 'enclosure.png', 'enclosure.stl', 'enclosure.world.json', 'failing.world.json']);
	});
});
