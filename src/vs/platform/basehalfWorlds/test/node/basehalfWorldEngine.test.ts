/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfWorldBuilder, IBaseHalfWorldBuild } from '../../common/basehalfWorldBuilder.js';
import { baseHalfWorldFaceNameText } from '../../common/basehalfWorldFaceNames.js';
import { IBaseHalfWorld } from '../../common/basehalfWorldFormat.js';
import { BaseHalfWorldKernelModule } from '../../common/basehalfWorldKernelModule.js';
import { drawBaseHalfWorldPicture } from '../../common/basehalfWorldPicture.js';
import { readBaseHalfWorld } from '../../common/basehalfWorldReader.js';
import { baseHalfWorldReport } from '../../common/basehalfWorldReport.js';
import { loadBaseHalfWorldKernel } from '../../node/basehalfWorldKernelLoader.js';
import { enclosureWorld } from '../common/basehalfWorldTestWorlds.js';

/**
 * The engine with its module loaded: the acceptance criteria 1 to 5 and 10
 * of docs/specs/worlds.md. The volumes are those an established kernel
 * computes for the same steps.
 */
suite('BaseHalf worlds: the engine builds a world (D161)', function () {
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

	function world(text: string): IBaseHalfWorld {
		const reading = readBaseHalfWorld(text);
		assert.deepStrictEqual(reading.errors, undefined);
		return reading.world!;
	}

	function steps(build: IBaseHalfWorldBuild): string[] {
		return build.objects[0].steps.map(step => `${step.name}: ${step.state}${step.error ? ` (${step.error})` : ''}`);
	}

	function close(actual: number | undefined, expected: number, within: number): void {
		assert.ok(actual !== undefined && Math.abs(actual - expected) <= within, `${actual} is not within ${within} of ${expected}`);
	}

	const ALL_BUILT = ['body', 'corners', 'rim', 'hollow', 'post', 'hole', 'usb', 'vent', 'feet'].map(name => `${name}: built`);

	test('the measured part builds in nine steps to the volume an established kernel computes', () => {
		const build = builder.build(world(enclosureWorld()));
		assert.deepStrictEqual(steps(build), ALL_BUILT);
		const [shell] = build.objects;
		close(builder.measure(shell)?.volume, 34004.5656, 0.05);
		close(builder.measure(shell)?.area, 34009.1529, 0.05);
		assert.strictEqual(shell.faces.length, 63);
		assert.strictEqual(shell.bounds?.closed, true);
		assert.deepStrictEqual([shell.bounds?.min.map(Math.round), shell.bounds?.max.map(Math.round)], [[-50, -35, 0], [50, 35, 30]]);
		assert.strictEqual(build.ok, true);
		const report = baseHalfWorldReport(build, builder);
		const [reported] = report.objects as { name: string; steps: object[]; volume: number; area: number; box: object; faces: number; closed: boolean }[];
		assert.deepStrictEqual({ ...report, objects: [{ ...reported, volume: 0, area: 0 }] }, {
			ok: true,
			objects: [{
				name: 'shell', steps: ALL_BUILT.map(text => ({ name: text.split(':')[0], state: 'built' })),
				volume: 0, area: 0, centre: [-0.081, 0.0565, 9.764], box: { min: [-50, -35, 0], max: [50, 35, 30] }, faces: 63, closed: true, pieces: 1
			}],
			interferences: []
		});
		// A measure is printed with seven figures, which is as fine as it is true.
		close(reported.volume, 34004.57, 0.05);
		close(reported.area, 34009.15, 0.05);
		assert.strictEqual(reported.volume, Number(reported.volume.toPrecision(7)));
	});

	test('a changed parameter builds every later step again', () => {
		builder.build(world(enclosureWorld()));
		const thicker = builder.build(world(enclosureWorld({ wall: 2.5 })));
		assert.deepStrictEqual(steps(thicker), ALL_BUILT);
		close(builder.measure(thicker.objects[0])?.volume, 41293.3175, 0.05);
		assert.strictEqual(thicker.objects[0].faces.length, 63);
		const longer = builder.build(world(enclosureWorld({ length: 110 })));
		assert.deepStrictEqual(steps(longer), ALL_BUILT);
		close(builder.measure(longer.objects[0])?.volume, 36490.2293, 0.05);
		assert.deepStrictEqual([longer.objects[0].bounds?.min[0], longer.objects[0].bounds?.max[0]].map(value => Math.round(value!)), [-55, 55]);
	});

	test('every face has the name of the step that made it', () => {
		const [shell] = builder.build(world(enclosureWorld())).objects;
		const counts = new Map<string, number>();
		for (const face of shell.faces) {
			const name = baseHalfWorldFaceNameText(face);
			counts.set(name, (counts.get(name) ?? 0) + 1);
		}
		const count = (name: string) => counts.get(name) ?? 0;
		// Outside: five sides of the box, four round corners, and the rim's eight faces.
		assert.deepStrictEqual(['body.-x', 'body.+x', 'body.-y', 'body.+y', 'body.-z', 'body.+z'].map(count), [1, 1, 1, 1, 1, 0]);
		assert.deepStrictEqual([count('corners'), count('rim')], [4, 8]);
		// Inside: each inner face is named after the face it is the inside of, and the lip is the rim.
		assert.deepStrictEqual(['hollow.inside.body.-x', 'hollow.inside.body.+x', 'hollow.inside.body.-y', 'hollow.inside.body.+y', 'hollow.inside.body.-z', 'hollow.inside.corners', 'hollow.inside.rim', 'hollow.rim'].map(count), [1, 1, 1, 1, 1, 4, 8, 1]);
		// Each post, hole, and vent is a copy with its own number.
		assert.deepStrictEqual(['post.side', 'post#2.side', 'post#3.side', 'post#4.side', 'post.to', 'post#4.to'].map(count), [1, 1, 1, 1, 1, 1]);
		assert.deepStrictEqual(['hole.side', 'hole#4.side', 'hole.from', 'hole#4.from'].map(count), [1, 1, 1, 1]);
		assert.deepStrictEqual(['usb.side.1', 'usb.side.2', 'usb.side.3', 'usb.side.4', 'vent.side', 'vent#4.side'].map(count), [1, 1, 1, 1, 1, 1]);
		assert.strictEqual(count('feet'), 4);
		assert.strictEqual([...counts.values()].reduce((sum, value) => sum + value, 0), 63);
	});

	test('a step that cannot be done fails alone, and the body is that of the steps before it', () => {
		const text = enclosureWorld({ feet: 30 }).replace('"objects": [', `"objects": [
			{ "name": "lid", "steps": [ { "name": "plate", "do": "box", "from": [-50, -35, 31], "to": [50, 35, 33] } ] },`);
		const build = builder.build(world(text));
		assert.strictEqual(build.ok, false);
		const [lid, shell] = build.objects;
		assert.deepStrictEqual(lid.steps, [{ name: 'plate', state: 'built' }]);
		close(builder.measure(lid)?.volume, 14000, 0.02);
		const feet = shell.steps[8];
		assert.strictEqual(feet.state, 'failed');
		assert.match(feet.error ?? '', /^The engine could not round 4 of the 4 edges chosen, even alone: the edge between "hollow\.inside\.body\.-z" and "post\.side" at \[36\.5, 25, 2\]; .+; a smaller radius builds there, so 30 is too large for them \(.+\)\.$/);
		assert.deepStrictEqual(shell.steps.slice(0, 8).map(step => step.state), new Array(8).fill('built'));
		// What built is the part before its feet were rounded.
		close(builder.measure(shell)?.volume, 33984.4835, 0.05);
		assert.strictEqual(shell.faces.length, 59);
	});

	test('a choice that finds no edge, and a face that is gone, fail their step in words', () => {
		const gone = builder.build(world(enclosureWorld().replace('{ "between": ["post.side", "hollow.inside.body.-z"] }', '{ "between": ["post.side", "body.+z"] }')));
		assert.strictEqual(gone.objects[0].steps[8].error, '"between": ["post.side", "body.+z"] finds no edge.');
		const twice = builder.build(world(enclosureWorld().replace('"name": "feet", "do": "fillet", "edges": { "between": ["post.side", "hollow.inside.body.-z"] }, "radius": 1',
			'"name": "feet", "do": "shell", "wall": 0.2, "open": ["body.+z"]')));
		assert.strictEqual(twice.objects[0].steps[8].error, 'No face "body.+z" is left.');
	});

	test('choices of edges: along an axis, around a face, between two, and near a point', () => {
		const box = '{ "name": "body", "do": "box", "from": [0, 0, 0], "to": [10, 20, 30] }';
		const part = (edges: string) => builder.build(world(`{ "world": 1, "objects": [ { "name": "part", "steps": [ ${box},
			{ "name": "round", "do": "fillet", "edges": ${edges}, "radius": 1 } ] } ] }`)).objects[0];
		const volume = (edges: string) => builder.measure(part(edges))?.volume;
		// A rounded edge of length L takes away (1 - pi/4) r^2 L.
		const lost = (length: number) => (1 - Math.PI / 4) * length;
		close(volume('{ "along": "z" }'), 6000 - lost(4 * 30), 0.01);
		close(volume('{ "along": "z", "of": "body.-x" }'), 6000 - lost(2 * 30), 0.01);
		close(volume('{ "between": ["body.+x", "body.+z"] }'), 6000 - lost(20), 0.01);
		close(volume('{ "near": [10, 20, 14] }'), 6000 - lost(30), 0.01);
		close(volume('[{ "between": ["body.+x", "body.+z"] }, { "near": [0, 0, 3] }]'), 6000 - lost(20) - lost(30), 0.01);
		// Around the top, the four round faces meet in a mitre at each corner: no corner faces are made.
		const top = part('{ "around": "body.+z" }');
		assert.strictEqual(top.steps[1].state, 'built');
		assert.strictEqual(top.faces.length, 6 + 4);
		// What four rounded edges take away, less the little that two of them share at each corner.
		close(builder.measure(top)?.volume, 6000 - lost(2 * 10 + 2 * 20), 1);
	});

	test('an object is turned and then moved to where it stands, and its faces keep their names', () => {
		const build = builder.build(world(`{ "world": 1, "objects": [ { "name": "bar", "at": [100, 0, 0], "rotate": [0, 0, 90], "steps": [
			{ "name": "body", "do": "box", "from": [0, 0, 0], "to": [10, 2, 1] } ] } ] }`));
		const [bar] = build.objects;
		// Turned a quarter about z, the bar's length lies along y; then it is moved 100 along x.
		assert.deepStrictEqual([bar.bounds?.min.map(Math.round), bar.bounds?.max.map(Math.round)], [[98, 0, 0], [100, 10, 1]]);
		const faces = kernel.faces(bar.body!);
		const far = faces.findIndex(face => Math.abs(face.normal[1] - 1) < 1e-9);
		assert.strictEqual(baseHalfWorldFaceNameText(bar.faces[far]), 'body.+x');
	});

	test('objects whose bodies share space are reported with the volume they share, and bodies that touch are not', () => {
		const two = (x: number) => world(`{ "world": 1, "objects": [
			{ "name": "block", "steps": [ { "name": "body", "do": "box", "from": [0, 0, 0], "to": [10, 10, 10] } ] },
			{ "name": "plate", "at": [${x}, 0, 0], "steps": [ { "name": "body", "do": "box", "from": [0, 0, 0], "to": [10, 10, 10] } ] },
			{ "name": "far", "steps": [ { "name": "body", "do": "sphere", "center": [100, 100, 100], "radius": 2 } ] } ] }`);
		const overlapping = builder.build(two(8));
		assert.strictEqual(overlapping.ok, true);
		const report = baseHalfWorldReport(overlapping, builder);
		assert.deepStrictEqual(report.interferences, [{ a: 'block', b: 'plate', volume: 200 }]);
		assert.strictEqual(report.ok, false);
		const touching = baseHalfWorldReport(builder.build(two(10)), builder);
		assert.deepStrictEqual([touching.interferences, touching.ok], [[], true]);
		// A post through a floor shares the part of it that is in the floor.
		const through = builder.build(world(`{ "world": 1, "objects": [
			{ "name": "floor", "steps": [ { "name": "body", "do": "box", "from": [-10, -10, 0], "to": [10, 10, 2] } ] },
			{ "name": "post", "steps": [ { "name": "body", "do": "cylinder", "from": [0, 0, -5], "to": [0, 0, 5], "radius": 3 } ] } ] }`));
		const [pair] = builder.interferences(through);
		assert.deepStrictEqual([pair.a, pair.b], ['floor', 'post']);
		close(pair.volume, Math.PI * 9 * 2, 0.06);
		// The space they share is the part of the post in the floor, as a mesh to draw.
		const shared = builder.sharedMesh(through, pair)!;
		let least = Infinity, greatest = -Infinity;
		for (let i = 2; i < shared.positions.length; i += 3) {
			least = Math.min(least, shared.positions[i]);
			greatest = Math.max(greatest, shared.positions[i]);
		}
		assert.deepStrictEqual([Math.round(least), Math.round(greatest), shared.triangles.length > 0], [0, 2, true]);
		assert.strictEqual(builder.sharedMesh(through, { a: 'floor', b: 'nothing', volume: 0 }), undefined);
	});

	test('a change of a late step builds less than a change of an early one', () => {
		const time = (text: string) => {
			const start = performance.now();
			builder.build(world(text));
			return performance.now() - start;
		};
		const first = time(enclosureWorld());
		const late = time(enclosureWorld({ feet: 0.8 }));
		const none = time(enclosureWorld({ feet: 0.8 }));
		const early = time(enclosureWorld({ feet: 0.8, wall: 2.2 }));
		assert.ok(first < 2000, `the whole part took ${first.toFixed(0)} ms`);
		assert.ok(late < early / 2, `a late step took ${late.toFixed(0)} ms, an early one ${early.toFixed(0)} ms`);
		assert.ok(none < 5, `nothing changed and it took ${none.toFixed(1)} ms`);
	});

	test('the mesh of a body is closed and draws as a picture', () => {
		const build = builder.build(world(enclosureWorld()));
		const mesh = builder.mesh(build.objects[0])!;
		assert.ok(mesh.triangles.length / 3 > 500);
		assert.strictEqual(mesh.triangleFaces.length, mesh.triangles.length / 3);
		assert.strictEqual(mesh.normals.length, mesh.positions.length);
		assert.ok([...mesh.triangleFaces].every(face => face < 63));
		// The volume inside the triangles is the body's, within half a percent.
		let six = 0;
		for (let t = 0; t < mesh.triangles.length; t += 3) {
			const [a, b, c] = [0, 1, 2].map(i => mesh.positions.subarray(mesh.triangles[t + i] * 3, mesh.triangles[t + i] * 3 + 3));
			six += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
		}
		close(six / 6, 34004.5656, 34004.5656 * 0.005);
		assert.ok(mesh.edges.length / 6 > 100);
		const picture = drawBaseHalfWorldPicture([{ mesh, color: [217, 221, 226] }], { width: 400, height: 300, view: 'iso', background: undefined, edgeColor: [40, 44, 52] });
		assert.ok(picture.covered > 0.2 && picture.covered < 0.9, `covered ${picture.covered}`);
	});
});
