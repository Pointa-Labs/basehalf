/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfWorldBuilder, IBaseHalfWorldBuild } from '../../common/basehalfWorldBuilder.js';
import { baseHalfWorldFaceNameText } from '../../common/basehalfWorldFaceNames.js';
import { baseHalfWorldUsedPath, gatherBaseHalfWorldFiles } from '../../common/basehalfWorldFiles.js';
import { BaseHalfWorldKernelModule } from '../../common/basehalfWorldKernelModule.js';
import { readBaseHalfWorld } from '../../common/basehalfWorldReader.js';
import { baseHalfWorldReport } from '../../common/basehalfWorldReport.js';
import { loadBaseHalfWorldKernel } from '../../node/basehalfWorldKernelLoader.js';
import { enclosureWorld } from '../common/basehalfWorldTestWorlds.js';

/**
 * Worlds whose objects are taken from other world files: acceptance
 * criteria 13 and 15 of docs/specs/worlds.md, with the engine's module
 * loaded and the files held in memory.
 */
suite('BaseHalf worlds: objects from other files (D161)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(60000);

	let kernel: BaseHalfWorldKernelModule;
	let builder: BaseHalfWorldBuilder;

	suiteSetup(async () => {
		kernel = await loadBaseHalfWorldKernel();
	});

	setup(() => {
		builder = new BaseHalfWorldBuilder(kernel);
	});

	teardown(() => {
		builder.dispose();
		assert.strictEqual(kernel.bodies, 0, 'every body is released');
	});

	const lid = (lip = 95.6) => `{ "world": 1, "objects": [ { "name": "lid", "color": "#8fb3d9", "steps": [
		{ "name": "plate", "do": "extrude", "profile": { "rect": [100, 70], "round": 8 }, "at": [0, 0, 30], "span": [0, 2] },
		{ "name": "lip", "do": "extrude", "profile": { "rect": [${lip}, ${lip - 30}], "round": 5.8 }, "at": [0, 0, 30], "span": [-3, 0] } ] } ] }`;
	const foot = '{ "world": 1, "objects": [ { "name": "foot", "steps": [ { "name": "pad", "do": "cylinder", "from": [0, 0, 0], "to": [0, 0, 3], "radius": 4 } ] } ] }';

	/** Builds the world file at a path of a folder held in memory, with every file it uses. */
	async function build(files: Record<string, string>, path: string): Promise<IBaseHalfWorldBuild> {
		const reading = readBaseHalfWorld(files[path]);
		assert.deepStrictEqual(reading.errors, undefined);
		const reads: string[] = [];
		const used = await gatherBaseHalfWorldFiles(reading.world!, path, async usedPath => {
			reads.push(usedPath);
			return Object.hasOwn(files, usedPath) ? readBaseHalfWorld(files[usedPath]) : undefined;
		});
		assert.strictEqual(new Set(reads).size, reads.length, 'each file is read once');
		return builder.build(reading.world!, used);
	}

	const volume = (built: IBaseHalfWorldBuild, name: string) => builder.measure(built.objects.find(object => object.name === name)!)?.volume ?? NaN;

	test('the path of a file is taken from the folder of the file that names it', () => {
		assert.strictEqual(baseHalfWorldUsedPath('device.world.json', 'lid.world.json'), 'lid.world.json');
		assert.strictEqual(baseHalfWorldUsedPath('products/desk/device.world.json', 'parts/foot.world.json'), 'products/desk/parts/foot.world.json');
		assert.strictEqual(baseHalfWorldUsedPath('products/desk/device.world.json', '../shared/./foot.world.json'), 'products/shared/foot.world.json');
		assert.strictEqual(baseHalfWorldUsedPath('/Users/someone/desk/device.world.json', '../foot.world.json'), '/Users/someone/foot.world.json');
		assert.strictEqual(baseHalfWorldUsedPath('device.world.json', '../foot.world.json'), '../foot.world.json');
	});

	test('a world of parts builds each as its own file builds it, where the world puts it', async () => {
		const files = {
			'device.world.json': `{ "world": 1, "objects": [
				{ "name": "shell", "file": "enclosure.world.json" },
				{ "name": "lid", "file": "lid.world.json", "at": [0, 0, 0.2] },
				{ "name": "left-foot", "file": "parts/foot.world.json", "object": "foot", "at": [-40, -25, -3] },
				{ "name": "right-foot", "file": "parts/foot.world.json", "color": "#202020", "at": [40, -25, -3] } ] }`,
			'enclosure.world.json': enclosureWorld(),
			'lid.world.json': lid(),
			'parts/foot.world.json': foot
		};
		const built = await build(files, 'device.world.json');
		assert.deepStrictEqual(built.objects.map(object => [object.name, object.from, object.color, object.error]), [
			['shell', { file: 'enclosure.world.json', object: 'shell' }, '#d9dde2', undefined],
			['lid', { file: 'lid.world.json', object: 'lid' }, '#8fb3d9', undefined],
			['left-foot', { file: 'parts/foot.world.json', object: 'foot' }, undefined, undefined],
			['right-foot', { file: 'parts/foot.world.json', object: 'foot' }, '#202020', undefined]
		]);
		assert.strictEqual(built.ok, true);
		// Each has the volume its own file gives it, and the steps of the object it was taken from.
		assert.ok(Math.abs(volume(built, 'shell') - 34004.5656) < 0.05);
		assert.ok(Math.abs(volume(built, 'left-foot') - Math.PI * 16 * 3) < 1e-3);
		assert.deepStrictEqual(built.objects[1].steps, [{ name: 'plate', state: 'built' }, { name: 'lip', state: 'built' }]);
		// Each stands where the world puts it, and its faces keep the names they have in their file.
		const [, lidObject, left, right] = built.objects;
		assert.deepStrictEqual([lidObject.bounds?.min[2], lidObject.bounds?.max[2]], [27.2, 32.2]);
		assert.deepStrictEqual([left.bounds?.min, left.bounds?.max], [[-44, -29, -3], [-36, -21, 0]]);
		assert.deepStrictEqual([right.bounds?.min, right.bounds?.max], [[36, -29, -3], [44, -21, 0]]);
		assert.deepStrictEqual([...new Set(left.faces.map(baseHalfWorldFaceNameText))].sort(), ['pad.from', 'pad.side', 'pad.to']);
		// The feet touch the shell from below and the lid lies on its rim: nothing shares space.
		const report = baseHalfWorldReport(built, builder);
		assert.deepStrictEqual([report.ok, report.interferences], [true, []]);
		assert.deepStrictEqual((report.objects as { name: string; file?: string; object?: string }[]).map(object => [object.name, object.file, object.object])[2], ['left-foot', 'parts/foot.world.json', 'foot']);
	});

	test('a lip made too wide sits in the wall of the shell, and the report says so', async () => {
		const files = (lip: number) => ({
			'device.world.json': '{ "world": 1, "objects": [ { "name": "shell", "file": "enclosure.world.json" }, { "name": "lid", "file": "lid.world.json" } ] }',
			'enclosure.world.json': enclosureWorld(),
			'lid.world.json': lid(lip)
		});
		const fits = baseHalfWorldReport(await build(files(95.6), 'device.world.json'), builder);
		assert.deepStrictEqual([fits.ok, fits.interferences], [true, []]);
		// A changed file of a part builds that part again and leaves the other as it was.
		const tight = await build(files(96.5), 'device.world.json');
		const report = baseHalfWorldReport(tight, builder);
		assert.strictEqual(report.ok, false);
		assert.deepStrictEqual(report.interferences.map(pair => [pair.a, pair.b]), [['shell', 'lid']]);
		assert.ok(report.interferences[0].volume > 50 && report.interferences[0].volume < 300, `they share ${report.interferences[0].volume}`);
	});

	test('a file that uses a file that uses a file, each placement after the one inside it', async () => {
		const built = await build({
			'desk.world.json': '{ "world": 1, "objects": [ { "name": "stand", "file": "units/pair.world.json", "object": "raised", "at": [100, 0, 0] } ] }',
			'units/pair.world.json': '{ "world": 1, "objects": [ { "name": "raised", "file": "../parts/foot.world.json", "rotate": [90, 0, 0], "at": [0, 0, 10] }, { "name": "other", "file": "../parts/foot.world.json" } ] }',
			'parts/foot.world.json': foot
		}, 'desk.world.json');
		const [stand] = built.objects;
		assert.deepStrictEqual(stand.from, { file: 'parts/foot.world.json', object: 'foot' });
		// The pad, 3 high along z, is turned to lie along -y, lifted by 10, and then moved 100 along x.
		assert.deepStrictEqual([stand.bounds?.min, stand.bounds?.max], [[96, -3, 6], [104, 0, 14]]);
	});

	test('a file that would use itself is refused with the files that lead back, and the other objects build', async () => {
		const built = await build({
			'a.world.json': `{ "world": 1, "objects": [ { "name": "loop", "file": "b.world.json" }, { "name": "pad", "file": "parts/foot.world.json" } ] }`,
			'b.world.json': '{ "world": 1, "objects": [ { "name": "back", "file": "a.world.json", "object": "loop" } ] }',
			'parts/foot.world.json': foot
		}, 'a.world.json');
		assert.strictEqual(built.ok, false);
		assert.deepStrictEqual(built.objects.map(object => [object.name, object.error, object.body !== undefined]), [
			['loop', 'a.world.json would use itself: a.world.json, then b.world.json, then a.world.json.', false],
			['pad', undefined, true]
		]);
	});

	test('a file that is missing, a file with an error, and an object the file does not have each fail their object in words', async () => {
		const built = await build({
			'device.world.json': `{ "world": 1, "objects": [
				{ "name": "gone", "file": "missing.world.json" },
				{ "name": "wrong", "file": "broken.world.json" },
				{ "name": "which", "file": "two.world.json" },
				{ "name": "named", "file": "two.world.json", "object": "third" },
				{ "name": "first", "file": "two.world.json", "object": "a" } ] }`,
			'broken.world.json': '{ "world": 1,\n"objects": [ { "name": "part", "steps": [ { "name": "body", "do": "box", "from": [0, 0, 0], "to": [1, 1, "tall"] } ] } ] }',
			'two.world.json': `{ "world": 1, "objects": [
				{ "name": "a", "steps": [ { "name": "body", "do": "box", "from": [0, 0, 0], "to": [1, 1, 1] } ] },
				{ "name": "b", "steps": [ { "name": "body", "do": "box", "from": [2, 0, 0], "to": [3, 1, 1] } ] } ] }`
		}, 'device.world.json');
		assert.deepStrictEqual(built.objects.map(object => [object.name, object.error]), [
			['gone', 'The file missing.world.json is not there or cannot be read.'],
			['wrong', 'The file broken.world.json has an error on line 2: "tall" cannot be worked out: no parameter is named "tall".'],
			['which', 'The file two.world.json has 2 objects, so "object" says which one is meant: "a", "b".'],
			['named', 'The file two.world.json has no object named "third"; it has "a", "b".'],
			['first', undefined]
		]);
		assert.strictEqual(built.ok, false);
		const report = baseHalfWorldReport(built, builder);
		assert.deepStrictEqual((report.objects as { name: string; error?: string; volume?: number }[]).map(object => [object.name, object.error !== undefined, object.volume]), [
			['gone', true, undefined], ['wrong', true, undefined], ['which', true, undefined], ['named', true, undefined], ['first', false, 1]
		]);
	});

	test('a step that failed in the file of a part fails where the part is used, with what built there', async () => {
		const built = await build({
			'device.world.json': '{ "world": 1, "objects": [ { "name": "shell", "file": "enclosure.world.json", "at": [0, 0, 5] } ] }',
			'enclosure.world.json': enclosureWorld({ feet: 30 })
		}, 'device.world.json');
		const [shell] = built.objects;
		assert.deepStrictEqual([built.ok, shell.error, shell.steps[8].state, shell.faces.length, shell.bounds?.min[2]], [false, undefined, 'failed', 59, 5]);
	});

	test('an object names steps of its own or a file, and a file by a path from its folder', () => {
		const errors = (object: string) => readBaseHalfWorld(`{ "world": 1, "objects": [ ${object} ] }`).errors?.map(error => [error.path, error.message]);
		const box = '"steps": [ { "name": "body", "do": "box", "from": [0, 0, 0], "to": [1, 1, 1] } ]';
		assert.deepStrictEqual(errors(`{ "name": "part", "file": "a.world.json", ${box} }`), [['objects[0].file', 'An object has "steps" of its own, or is taken from a "file", or is a "board", a "fastener", a "gear", or a "rack": one of the six.']]);
		assert.deepStrictEqual(errors('{ "name": "part" }'), [['objects[0].steps', 'An object has "steps", or a "file" it is taken from, or a "board", a "fastener", a "gear", or a "rack" it is.']]);
		assert.deepStrictEqual(errors(`{ "name": "part", "object": "a", ${box} }`), [['objects[0].object', '"object" goes with "file".']]);
		assert.deepStrictEqual(errors('{ "name": "part", "file": "a.json" }'), [['objects[0].file', '"file" is the path of a world file, whose name ends in .world.json.']]);
		assert.deepStrictEqual(errors('{ "name": "part", "file": "/Users/someone/a.world.json" }'), [['objects[0].file', '"file" is a path from the folder of this file, with forward slashes, such as "parts/foot.world.json" or "../lid.world.json".']]);
		assert.deepStrictEqual(errors('{ "name": "part", "file": "a.world.json", "object": 3 }'), [['objects[0].object', '"object" is the name of an object of the file.']]);
		const read = readBaseHalfWorld('{ "world": 1, "objects": [ { "name": "part", "file": "parts/a.world.json", "object": "a", "at": [1, 2, 3] } ] }').world!.objects[0];
		assert.deepStrictEqual([read.source, read.steps, read.at], [{ file: 'parts/a.world.json', object: 'a' }, [], [1, 2, 3]]);
	});
});
