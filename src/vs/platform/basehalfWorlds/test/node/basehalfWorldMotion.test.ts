/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from '../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfWorldBuilder, baseHalfWorldReport } from '../../common/basehalfWorldBuilder.js';
import { BaseHalfWorldBody, IBaseHalfWorldKernel } from '../../common/basehalfWorldKernel.js';
import { BaseHalfWorldKernelModule } from '../../common/basehalfWorldKernelModule.js';
import { readBaseHalfWorld } from '../../common/basehalfWorldReader.js';
import { runBaseHalfWorldCommand } from '../../node/basehalfWorldCommand.js';
import { loadBaseHalfWorldKernel } from '../../node/basehalfWorldKernelLoader.js';

/**
 * What a `vary` finds between its poses, as the command for agents prints it
 * (docs/specs/worlds.md, "Between the poses"): acceptance criteria 35 to 39,
 * each against what was worked out by hand from the geometry.
 */
suite('BaseHalf worlds: what lies between the poses, by the command (D172)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let folder: string;

	// The lid and the stop of criterion 30: the lid turns about its back edge, and the stop's lower front edge, 1 mm behind
	// the hinge and 2 above it, meets the lid's top face where tan(open / 2) = 1/2.
	const hinge = `{ "world": 1, "parameters": { "open": 0, "lift": "open" }, "objects": [
			{ "name": "base", "steps": [ { "name": "body", "do": "box", "from": [0, 0, 0], "to": [40, 30, 10] } ] },
			{ "name": "lid", "color": "#d02020", "steps": [ { "name": "plate", "do": "box", "from": [0, 0, 10], "to": [40, 30, 12] } ],
				"turn": { "around": "-x", "at": [0, 30, 10], "angle": "lift" } },
			{ "name": "stop", "steps": [ { "name": "bar", "do": "box", "from": [10, 31, 12], "to": [30, 33, 40] } ] } ] }\n`;
	// A blade 0.5 thick on a hub, and a post of radius 1.5 that stands 20 from the hub at 20 degrees: the blade's faces
	// touch the post where 20 sin(20 - spin) = 0.25 + 1.5.
	const blade = `{ "world": 1, "parameters": { "spin": 0 }, "objects": [
			{ "name": "blade", "steps": [ { "name": "plate", "do": "box", "from": [0, -0.25, 0], "to": [30, 0.25, 5] } ],
				"turn": { "around": "z", "at": [0, 0, 0], "angle": "spin" } },
			{ "name": "post", "steps": [ { "name": "rod", "do": "cylinder", "from": ["20 * cos(20)", "20 * sin(20)", 0], "to": ["20 * cos(20)", "20 * sin(20)", 5], "radius": 1.5 } ] } ] }`;
	// A lid 30 deep and 2 thick that turns about the x axis past a plug, a rod of radius 2 parallel to it, 33 from it at 50
	// degrees: the lid's far top edge, sqrt(30² + 2²) from the axis, passes it nearest where it points at the plug.
	const plug = `{ "world": 1, "parameters": { "open": 0 }, "objects": [
			{ "name": "lid", "steps": [ { "name": "plate", "do": "box", "from": [0, 0, 0], "to": [20, 30, 2] } ],
				"turn": { "around": "x", "at": [0, 0, 0], "angle": "open" } },
			{ "name": "plug", "steps": [ { "name": "rod", "do": "cylinder", "from": [0, "33 * cos(50)", "33 * sin(50)"], "to": [20, "33 * cos(50)", "33 * sin(50)"], "radius": 2 } ] } ] }`;
	// The lid of a case with the round opening for its button, hinged along its back above a stop behind it: where the
	// opening crosses the stop's face, the kernel's intersection of the two comes out open. The stop's upper front edge,
	// 3 behind the hinge and 12 above it, meets the lid's top face, 1.5 over the hinge, where 3 sin(open) + 12 cos(open) = 1.5.
	const holed = `{ "world": 1, "parameters": { "open": 0 }, "objects": [
			{ "name": "lid", "steps": [ { "name": "plate", "do": "box", "from": [-22.5, -14.5, 0], "to": [22.5, 14.5, 1.5] },
				{ "name": "button", "do": "hole", "from": [-4, 6.5, 1.5], "to": [-4, 6.5, 0], "radius": 4, "through": true } ],
				"at": [0, 0, 11.5], "turn": { "around": "-x", "at": [0, 14.5, 11.5], "angle": "open" } },
			{ "name": "stop", "steps": [ { "name": "block", "do": "box", "from": [-8, 17.5, 0], "to": [8, 20.5, 23.5] } ] } ] }`;
	// A block 10 wide whose upright edges are rounded: a radius of more than half its width leaves no side between them.
	const round = `{ "world": 1, "parameters": { "r": 1 }, "objects": [
			{ "name": "block", "steps": [ { "name": "body", "do": "box", "from": [0, 0, 0], "to": [10, 10, 4] },
				{ "name": "corners", "do": "fillet", "edges": { "along": "z" }, "radius": "r" } ] } ] }`;

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-world-motion-'));
		for (const [name, text] of Object.entries({ hinge, blade, plug, holed, round })) {
			await fs.writeFile(join(folder, `${name}.world.json`), text);
		}
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	interface IPair { readonly a: string; readonly b: string; readonly volume?: number | null }
	interface IMoved {
		readonly ok: boolean;
		readonly error?: string;
		readonly interferences?: readonly IPair[];
		readonly poses?: readonly { readonly ok: boolean; readonly [name: string]: unknown }[];
		readonly limits?: readonly { readonly okUntil?: number; readonly okFrom?: number; readonly interferences: readonly IPair[]; readonly failed?: readonly string[] }[];
		readonly least?: readonly { readonly a: string; readonly b: string; readonly distance: number; readonly from: readonly number[]; readonly to: readonly number[]; readonly [name: string]: unknown }[];
		readonly refined?: { readonly within: number; readonly builds: number; readonly unrefined?: number };
	}

	const run = async (request: object) => {
		const result = await runBaseHalfWorldCommand(JSON.stringify(request), folder);
		return { exitCode: result.exitCode, report: result.output as IMoved };
	};
	const degrees = (radians: number) => radians * 180 / Math.PI;

	test('the lid opens until it touches the stop, to within the default and a finer within, either way along (criterion 35)', async () => {
		const touch = degrees(2 * Math.atan(1 / 2));
		const { exitCode, report } = await run({ check: 'hinge.world.json', vary: { open: [0, 90], steps: 7 } });
		assert.deepStrictEqual([exitCode, report.ok, report.limits, report.least, report.refined?.within], [1, false, [{ okUntil: 53.13, interferences: [{ a: 'lid', b: 'stop' }] }], undefined, 0.01]);
		assert.ok(touch - 53.13 > 0 && touch - 53.13 <= 0.01, `${touch}`);
		// Finer: the lid is ok at the value, and within 0.001 of the touch.
		const fine = (await run({ check: 'hinge.world.json', vary: { open: [0, 90], steps: 7, within: 0.001 }, gaps: [['lid', 'stop']] })).report;
		const okUntil = fine.limits![0].okUntil!;
		assert.ok(touch - okUntil > 0 && touch - okUntil <= 0.001, `${okUntil}`);
		// Their least is 0, at the first value at which they touch.
		assert.deepStrictEqual(fine.least?.map(least => [least.a, least.b, least.distance, least.open]), [['lid', 'stop', 0, Number((okUntil + 0.001).toFixed(3))]]);
		assert.strictEqual(fine.refined?.within, 0.001);
		// The other way along, the world is ok from there on.
		const back = (await run({ check: 'hinge.world.json', vary: { open: [90, 0], steps: 7 } })).report;
		assert.deepStrictEqual(back.limits, [{ okFrom: 53.13, interferences: [{ a: 'lid', b: 'stop' }] }]);
		assert.strictEqual(await fs.readFile(join(folder, 'hinge.world.json'), 'utf8'), hinge);
	});

	test('a blade that passes through a post between two poses that are both ok is found, with where it enters and leaves (criterion 36)', async () => {
		const enters = 20 - degrees(Math.asin(1.75 / 20)), leaves = 20 + degrees(Math.asin(1.75 / 20));
		for (const asked of [{ gaps: [['blade', 'post']] }, { near: 6 }]) {
			const { exitCode, report } = await run({ check: 'blade.world.json', vary: { spin: [0, 60], steps: 3 }, ...asked });
			assert.deepStrictEqual([exitCode, report.ok, report.poses?.map(pose => [pose.spin, pose.ok])], [1, false, [[0, true], [30, true], [60, true]]], JSON.stringify(asked));
			const [into, out] = report.limits!;
			assert.ok(enters - into.okUntil! > 0 && enters - into.okUntil! <= 0.01 && out.okFrom! - leaves > 0 && out.okFrom! - leaves <= 0.01, JSON.stringify(report.limits));
			assert.deepStrictEqual([into.interferences, out.interferences, report.least?.map(least => [least.a, least.b, least.distance])], [[{ a: 'blade', b: 'post' }], [{ a: 'blade', b: 'post' }], [['blade', 'post', 0]]]);
		}
		// Asked for no gap, the poses say all there is.
		const unasked = await run({ check: 'blade.world.json', vary: { spin: [0, 60], steps: 3 } });
		assert.deepStrictEqual([unasked.exitCode, unasked.report.limits, unasked.report.least, unasked.report.refined], [0, undefined, undefined, undefined]);
	});

	test('the least gap of a lid that passes a plug is found between the poses (criterion 37)', async () => {
		const least = 33 - 2 - Math.hypot(30, 2), at = 50 - degrees(Math.atan2(2, 30));
		const { exitCode, report } = await run({ check: 'plug.world.json', vary: { open: [0, 90], steps: 7 }, gaps: [['lid', 'plug']] });
		const [found] = report.least!;
		assert.deepStrictEqual([exitCode, report.ok, report.limits, found.a, found.b, found.distance], [0, true, undefined, 'lid', 'plug', Math.round(least * 1e4) / 1e4]);
		assert.ok(Math.abs((found.open as number) - at) <= 0.01, `${found.open} and ${at}`);
		// The poses alone have their least at 45, farther.
		const nearest = report.poses!.map(pose => (pose.gaps as { distance: number }[])[0].distance);
		assert.deepStrictEqual([Math.min(...nearest), report.poses![nearest.indexOf(Math.min(...nearest))].open], [1.005, 45]);
		// The two points lie 0.9334 apart, the one on the lid and the other on the plug.
		assert.ok(Math.abs(Math.hypot(found.to[0] - found.from[0], found.to[1] - found.from[1], found.to[2] - found.from[2]) - least) < 1e-3, JSON.stringify(found));
		assert.ok((report.refined?.builds ?? 0) > 0 && (report.refined?.builds ?? 0) <= 18, JSON.stringify(report.refined));
	});

	test('a vary whose poses are all ok and that asks for no gaps prints the same bytes as before (criterion 38)', async () => {
		const result = await runBaseHalfWorldCommand(JSON.stringify({ check: 'hinge.world.json', vary: { open: [0, 45], steps: 4 } }), folder);
		assert.strictEqual(result.exitCode, 0);
		assert.strictEqual(JSON.stringify(result.output), '{"ok":true,"objects":[{"name":"base","steps":[{"name":"body","state":"built"}],"volume":12000,"area":3800,"centre":[20,15,5],"box":{"min":[0,0,0],"max":[40,30,10]},"faces":6,"closed":true,"pieces":1},{"name":"lid","steps":[{"name":"plate","state":"built"}],"volume":2400,"area":2680,"centre":[20,15,11],"box":{"min":[0,0,10],"max":[40,30,12]},"faces":6,"closed":true,"pieces":1},{"name":"stop","steps":[{"name":"bar","state":"built"}],"volume":1120,"area":1312,"centre":[20,32,26],"box":{"min":[10,31,12],"max":[30,33,40]},"faces":6,"closed":true,"pieces":1}],"interferences":[],"poses":[{"open":0,"ok":true,"interferences":[]},{"open":15,"ok":true,"interferences":[]},{"open":30,"ok":true,"interferences":[]},{"open":45,"ok":true,"interferences":[]}]}');
	});

	test('the limit of a size at which a step fails says the step, and within is refused out of its range', async () => {
		const { report } = await run({ check: 'round.world.json', vary: { r: [1, 9], steps: 5 } });
		// Half the width of the block: the rounds of two corners meet in the middle of a side.
		assert.deepStrictEqual([report.limits?.map(limit => [limit.okUntil, limit.interferences, limit.failed?.length]), report.refined?.within], [[[5, [], 1]], 0.001]);
		assert.ok(report.limits![0].failed![0].startsWith('block: corners: The engine could not round these 4 edges with the radius 5.001'), report.limits![0].failed![0]);
		const refused = (within: number) => run({ check: 'hinge.world.json', vary: { open: [0, 90], steps: 7, within } });
		const words = '"within" in "vary" is how finely the places between the poses are found, in the parameter\'s own unit: more than a millionth of the range, and at most the step between two poses, here 15.';
		assert.deepStrictEqual([(await refused(20)).report.error, (await refused(0.00001)).report.error, (await refused(15)).report.error], [words, words, undefined]);
	});

	test('a lid that turns through a stop shares space with it at every pose, also where the kernel\'s intersection of the two is open (criterion 39)', async () => {
		const touch = 180 - degrees(Math.asin(1.5 / Math.hypot(3, 12))) - degrees(Math.atan2(12, 3));
		const { report } = await run({ check: 'holed.world.json', vary: { open: [90, 150], steps: 7 } });
		assert.deepStrictEqual(report.poses?.map(pose => [pose.open, pose.ok, (pose.interferences as IPair[]).map(pair => `${pair.a} ${pair.b}`)]),
			[[90, true, []], ...[100, 110, 120, 130, 140, 150].map(value => [value, false, ['lid stop']])]);
		assert.deepStrictEqual(report.limits?.map(limit => limit.okUntil), [97.07]);
		assert.ok(touch - 97.07 > 0 && touch - 97.07 <= 0.01, `${touch}`);
		// At 110 the kernel's own intersection is open; the volume is what the lid loses to the stop, and the other two ways agree.
		const kernel = await loadBaseHalfWorldKernel();
		const builder = new BaseHalfWorldBuilder(kernel);
		try {
			const built = builder.build(readBaseHalfWorld(holed, { set: new Map([['open', 110]]) }).world!);
			const [lid, stop] = built.objects.map(object => object.body!);
			const both = kernel.combine(lid, stop, 'keep');
			const open = !kernel.bounds(both).closed;
			kernel.release(both);
			const volume = (body: BaseHalfWorldBody) => kernel.measure(body, 1e-6).volume;
			const made = (body: BaseHalfWorldBody) => {
				try {
					return volume(body);
				} finally {
					kernel.release(body);
				}
			};
			const [pair] = builder.interferences(built);
			const byStop = volume(stop) - made(kernel.combine(stop, lid, 'cut'));
			const byUnion = volume(lid) + volume(stop) - made(kernel.combine(lid, stop, 'add'));
			assert.deepStrictEqual([open, pair.a, pair.b], [true, 'lid', 'stop']);
			assert.ok(Math.abs(pair.volume - byStop) < 1e-3 && Math.abs(pair.volume - byUnion) < 1e-3 && pair.volume > 99 && pair.volume < 101, `${pair.volume}, ${byStop}, ${byUnion}`);
			// Asked again with the same bodies, the pair is not worked out again.
			const sharedCalls = { count: 0 };
			const counting = new Proxy(kernel, { get: (target, name) => name === 'combine' ? (...values: Parameters<BaseHalfWorldKernelModule['combine']>) => { sharedCalls.count++; return target.combine(...values); } : Reflect.get(target, name, target) });
			const again = new BaseHalfWorldBuilder(counting as IBaseHalfWorldKernel);
			try {
				const twice = again.build(readBaseHalfWorld(holed, { set: new Map([['open', 110]]) }).world!);
				const first = again.interferences(twice);
				const before = sharedCalls.count;
				const second = again.interferences(twice);
				assert.deepStrictEqual([second, sharedCalls.count - before], [first, 0]);
			} finally {
				again.dispose();
			}
		} finally {
			builder.dispose();
		}
	});

	test('a pair the kernel says shares space, but none of whose three ways is a closed solid, shares space with no volume', async () => {
		const kernel = await loadBaseHalfWorldKernel();
		// The answers of the kernel replaced: from the time it is asked, every body that combines two is open.
		const combined = new Set<BaseHalfWorldBody>();
		let opening = false;
		const replaced = new Proxy(kernel, {
			get: (target, name) => {
				if (name === 'combine') {
					return (...values: Parameters<BaseHalfWorldKernelModule['combine']>) => {
						const body = target.combine(...values);
						if (opening) {
							combined.add(body);
						}
						return body;
					};
				}
				if (name === 'bounds') {
					return (body: BaseHalfWorldBody) => ({ ...target.bounds(body), ...(combined.has(body) ? { closed: false } : {}) });
				}
				return Reflect.get(target, name, target);
			}
		});
		const builder = new BaseHalfWorldBuilder(replaced as IBaseHalfWorldKernel);
		try {
			const built = builder.build(readBaseHalfWorld(holed, { set: new Map([['open', 110]]) }).world!);
			opening = true;
			const report = baseHalfWorldReport(built, builder);
			assert.deepStrictEqual([report.ok, JSON.stringify(report.interferences)], [false, '[{"a":"lid","b":"stop","volume":null}]']);
		} finally {
			builder.dispose();
		}
		assert.strictEqual(kernel.bodies, 0, 'every body is released');
	});
});
