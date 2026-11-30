/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from '../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { runBaseHalfWorldCommand } from '../../node/basehalfWorldCommand.js';

/** What a world weighs (docs/specs/worlds.md, "What a world weighs"). */
suite('BaseHalf worlds: what a world weighs, and where the middle of its mass is (D161)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(60000);

	let folder: string;

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-world-mass-'));
		// A lamp: a foot of steel, an arm of aluminium that tilts about the top of the foot, and a shade whose stuff is not said.
		await fs.writeFile(join(folder, 'lamp.world.json'), `{ "world": 1, "parameters": { "tilt": 0 }, "objects": [
			{ "name": "foot", "density": 7.85, "steps": [ { "name": "disc", "do": "cylinder", "from": [0, 0, 0], "to": [0, 0, 5], "radius": 30 } ] },
			{ "name": "arm", "density": 2.7, "turn": { "around": "y", "at": [0, 0, 5], "angle": "tilt" },
				"steps": [ { "name": "rod", "do": "box", "from": [-4, -4, 5], "to": [4, 4, 205] } ] },
			{ "name": "shade", "at": [200, 0, 0], "steps": [ { "name": "cap", "do": "sphere", "center": [0, 0, 20], "radius": 20 } ] }
		] }`);
		// The arm as a part of its own file, with what it weighs, and a world that uses it twice: once as it is, once of steel.
		await fs.writeFile(join(folder, 'arm.world.json'), '{ "world": 1, "objects": [ { "name": "arm", "density": 2.7, "steps": [ { "name": "rod", "do": "box", "from": [0, 0, 0], "to": [10, 10, 100] } ] } ] }');
		await fs.writeFile(join(folder, 'pair.world.json'), '{ "world": 1, "objects": [ { "name": "light", "file": "arm.world.json" }, { "name": "heavy", "file": "arm.world.json", "density": 7.85, "at": [50, 0, 0] } ] }');
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	interface IMass { readonly grams: number; readonly centre: readonly number[]; readonly unweighed?: readonly string[] }
	interface IReport { readonly ok: boolean; readonly objects: readonly { readonly name: string; readonly centre?: readonly number[]; readonly mass?: number }[]; readonly mass?: IMass; readonly poses?: readonly { readonly mass?: IMass }[]; readonly errors?: readonly { readonly path: string; readonly message: string }[] }
	const check = async (request: object) => (await runBaseHalfWorldCommand(JSON.stringify(request), folder)).output as IReport;

	test('each object has the middle of its mass, one with a density its grams, and the world what its weighed objects weigh together', async () => {
		const report = await check({ check: 'lamp.world.json' });
		// The foot is pi * 30^2 * 5 mm^3 of steel, the arm 8 * 8 * 200 mm^3 of aluminium.
		assert.deepStrictEqual(report.objects.map(object => [object.name, object.centre, object.mass]), [
			['foot', [0, 0, 2.5], Number((Math.PI * 900 * 5 * 7.85 / 1000).toFixed(4))],
			['arm', [0, 0, 105], 34.56],
			// The shade has no density: its middle is said, where it stands in the world, and no mass.
			['shade', [200, 0, 20], undefined]
		]);
		const foot = Math.PI * 900 * 5 * 7.85 / 1000, arm = 34.56;
		assert.deepStrictEqual(report.mass, { grams: Number((foot + arm).toFixed(4)), centre: [0, 0, Number(((foot * 2.5 + arm * 105) / (foot + arm)).toFixed(4))], unweighed: ['shade'] });
	});

	test('the middle of the mass moves with a part that moves', async () => {
		const report = await check({ check: 'lamp.world.json', vary: { tilt: [0, 60], steps: 3 } });
		const foot = Math.PI * 900 * 5 * 7.85 / 1000, arm = 34.56;
		// The arm's middle is 100 along it from the hinge at the top of the foot.
		const at = (degrees: number) => [arm * 100 * Math.sin(degrees * Math.PI / 180) / (foot + arm), 0, (foot * 2.5 + arm * (5 + 100 * Math.cos(degrees * Math.PI / 180))) / (foot + arm)].map(value => Number(value.toFixed(4)));
		assert.deepStrictEqual(report.poses!.map(pose => pose.mass?.centre), [at(0), at(30), at(60)]);
	});

	test('a part weighs what its own file says, unless the world that uses it says otherwise; a world without a density says no mass', async () => {
		const pair = await check({ check: 'pair.world.json' });
		assert.deepStrictEqual([pair.objects.map(object => object.mass), pair.mass], [[27, 78.5], { grams: 105.5, centre: [Number(((27 * 5 + 78.5 * 55) / 105.5).toFixed(4)), 5, 50] }]);
		assert.strictEqual((await check({ check: 'pair.world.json', hide: undefined })).mass?.unweighed, undefined);
		await fs.writeFile(join(folder, 'plain.world.json'), '{ "world": 1, "objects": [ { "name": "a", "steps": [ { "name": "b", "do": "box", "from": [0, 0, 0], "to": [1, 2, 3] } ] } ] }');
		const plain = await check({ check: 'plain.world.json' });
		assert.deepStrictEqual([plain.mass, plain.objects[0].centre, plain.objects[0].mass], [undefined, [0.5, 1, 1.5], undefined]);
		// An object that gives its `mass` weighs that, whatever its volume, and is no unweighed object (D195).
		await fs.writeFile(join(folder, 'given.world.json'), '{ "world": 1, "objects": [ { "name": "a", "mass": 50, "steps": [ { "name": "b", "do": "box", "from": [0, 0, 0], "to": [1, 2, 3] } ] }, { "name": "c", "density": 1, "steps": [ { "name": "d", "do": "box", "from": [10, 0, 0], "to": [20, 10, 10] } ] } ] }');
		const given = await check({ check: 'given.world.json' });
		assert.deepStrictEqual([given.objects.map(object => object.mass), given.mass], [[50, 1], { grams: 51, centre: [Number(((50 * 0.5 + 1 * 15) / 51).toFixed(4)), Number(((50 * 1 + 1 * 5) / 51).toFixed(4)), Number(((50 * 1.5 + 1 * 5) / 51).toFixed(4))] }]);
		await fs.writeFile(join(folder, 'wrong.world.json'), '{ "world": 1, "objects": [ { "name": "a", "density": 0, "steps": [ { "name": "b", "do": "box", "from": [0, 0, 0], "to": [1, 2, 3] } ] } ] }');
		assert.deepStrictEqual((await check({ check: 'wrong.world.json' })).errors?.map(error => error.path), ['objects[0].density']);
	});
});
