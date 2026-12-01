/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from '../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfWorldBuilder, IBaseHalfWorldBuild, IBaseHalfWorldBuiltObject, IBaseHalfWorldListedFace } from '../../common/basehalfWorldBuilder.js';
import { BaseHalfWorldMode } from '../../common/basehalfWorldFormat.js';
import { BASEHALF_WORLD_KERNEL_ALL_TAKEN, BaseHalfWorldBody, BaseHalfWorldKernelError, IBaseHalfWorldKernel } from '../../common/basehalfWorldKernel.js';
import { BaseHalfWorldKernelModule } from '../../common/basehalfWorldKernelModule.js';
import { readBaseHalfWorld } from '../../common/basehalfWorldReader.js';
import { baseHalfWorldReport } from '../../common/basehalfWorldReport.js';
import { runBaseHalfWorldCommand } from '../../node/basehalfWorldCommand.js';
import { loadBaseHalfWorldKernel } from '../../node/basehalfWorldKernelLoader.js';
import { baseHalfWorldLensArea } from './basehalfWorldLens.js';
import { BASEHALF_WORLD_TRIAL_CASE } from './basehalfWorldTrialCase.js';

/**
 * Holes by what goes in them and fasteners by their standards, with the
 * engine's module loaded (docs/specs/worlds.md, "Holes by what goes in
 * them", "Fasteners", and "A screw in its thread", D178): acceptance
 * criteria 45 to 50.
 */
suite('BaseHalf worlds: holes, screws, nuts, washers, and standoffs (D178)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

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

	function world(objects: string): IBaseHalfWorldBuild {
		const reading = readBaseHalfWorld(`{ "world": 1, "objects": [ ${objects} ] }`);
		assert.deepStrictEqual(reading.errors, undefined);
		return builder.build(reading.world!);
	}

	function volumeOf(object: IBaseHalfWorldBuiltObject): number {
		assert.deepStrictEqual(object.steps.filter(step => step.state !== 'built'), []);
		assert.deepStrictEqual([object.bounds?.closed, object.bounds?.pieces], [true, 1]);
		return builder.measure(object)!.volume;
	}

	function near(value: number, expected: number, within: number, what: string): void {
		assert.ok(Math.abs(value - expected) <= within, `${what}: ${value} is not ${expected}`);
	}

	/** The area of a hexagon `across` wide from flat to flat. */
	const hexagon = (across: number) => Math.sqrt(3) / 2 * across * across;

	/** A number or a point to a millionth, without a negative zero. */
	const fine = (value: number) => Number(value.toFixed(6)) + 0;
	const finePoint = (point: readonly number[] | undefined) => point?.map(fine);

	/** The faces of an object with a name that begins so. */
	function faces(object: IBaseHalfWorldBuiltObject, name: string): IBaseHalfWorldListedFace[] {
		return builder.faceList(object).filter(face => face.names.some(each => each === name || each.startsWith(`${name}.`)));
	}

	test('a hole by what goes in it takes out a cylinder of the radius of the table, and its mouth the table\'s too (criterion 45)', () => {
		const table: Record<string, { clearance: number; tap: number; pilot: number; insert: number; counterbore: number; depth: number }> = {
			'M2': { clearance: 2.4, tap: 1.6, pilot: 1.6, insert: 3.2, counterbore: 4.4, depth: 2.4 },
			'M2.5': { clearance: 2.9, tap: 2.05, pilot: 2, insert: 3.6, counterbore: 5.5, depth: 2.9 },
			'M3': { clearance: 3.4, tap: 2.5, pilot: 2.4, insert: 4, counterbore: 6.5, depth: 3.4 }
		};
		const plate = 40 * 40 * 10;
		for (const [thread, figures] of Object.entries(table)) {
			const holes: [string, number][] = [[`"clearance": "${thread}"`, figures.clearance], [`"tap": "${thread}"`, figures.tap], [`"pilot": "${thread}"`, figures.pilot], [`"insert": "${thread}"`, figures.insert]];
			for (const [fields, diameter] of holes) {
				const part = world(`{ "name": "plate", "steps": [ { "name": "body", "do": "box", "from": [-20, -20, 0], "to": [20, 20, 10] },
					{ "name": "hole", "do": "hole", "from": [0, 0, 10], "to": [0, 0, 0], "through": true, ${fields} } ] }`).objects[0];
				near(plate - volumeOf(part), Math.PI * diameter * diameter / 4 * 10, plate * 1e-6, `${thread} ${fields}`);
				assert.deepStrictEqual(faces(part, 'hole.side').map(face => [face.kind, face.radius]), [['cylinder', diameter / 2]], `${thread} ${fields}`);
			}
			// The bore of a head of ISO 4762 is as wide and as deep as the table says, over the clearance hole.
			const bored = world(`{ "name": "plate", "steps": [ { "name": "body", "do": "box", "from": [-20, -20, 0], "to": [20, 20, 10] },
				{ "name": "mount", "do": "hole", "from": [0, 0, 10], "to": [0, 0, 0], "through": true, "clearance": "${thread}", "counterbore": "ISO 4762" } ] }`).objects[0];
			const taken = Math.PI / 4 * (figures.counterbore ** 2 * figures.depth + figures.clearance ** 2 * (10 - figures.depth));
			near(plate - volumeOf(bored), taken, plate * 1e-6, `${thread} counterbore`);
			assert.deepStrictEqual(faces(bored, 'mount.shoulder').map(face => [face.kind, fine(face.at[2])]), [['plane', fine(10 - figures.depth)]], thread);
			assert.deepStrictEqual(faces(bored, 'mount.counterbore').map(face => face.radius), [figures.counterbore / 2], thread);
		}
		// The countersink of a head of ISO 10642 M3: a cone of 90 degrees from the head's 6.72 at the face down to the clearance hole's 3.4.
		const sunk = world(`{ "name": "plate", "steps": [ { "name": "body", "do": "box", "from": [-20, -20, 0], "to": [20, 20, 10] },
			{ "name": "flat", "do": "hole", "from": [0, 0, 10], "to": [0, 0, 0], "through": true, "clearance": "M3", "sink": "ISO 10642" } ] }`).objects[0];
		const [big, small] = [3.36, 1.7];
		const cone = big - small;
		near(plate - volumeOf(sunk), Math.PI * cone / 3 * (big * big + big * small + small * small) + Math.PI * small * small * (10 - cone), plate * 1e-6, 'M3 sink');
		const sink = faces(sunk, 'flat.sink')[0];
		assert.deepStrictEqual([sink.kind, fine(Math.abs(sink.grows!)), fine(sink.radius! + sink.grows! * (10 - sink.axis!.at[2]) * sink.axis!.along[2])], ['cone', 1, 3.36]);
	});

	test('the report gives a hole by what goes in it the sizes it got, and a fastener its name', () => {
		const built = world(`{ "name": "plate", "steps": [ { "name": "body", "do": "box", "from": [-20, -20, 0], "to": [20, 20, 10] },
				{ "name": "mount", "do": "hole", "from": [-10, 0, 10], "to": [-10, 0, 0], "through": true, "clearance": "M3", "counterbore": "ISO 4762" },
				{ "name": "flat", "do": "hole", "from": [0, 0, 10], "to": [0, 0, 0], "through": true, "clearance": "M3", "series": "fine", "sink": "ISO 10642" },
				{ "name": "insert", "do": "hole", "from": [10, 0, 10], "to": [10, 0, 2], "insert": "M3" },
				{ "name": "plain", "do": "hole", "from": [10, 10, 10], "to": [10, 10, 2], "radius": 1 } ] },
			{ "name": "screw", "fastener": "M3x12 ISO 4762", "at": [-10, 0, 6.6] }`);
		const report = baseHalfWorldReport(built, builder) as unknown as { ok: boolean; objects: { name: string; fastener?: string; steps: object[] }[] };
		assert.deepStrictEqual(report.objects.map(object => [object.name, object.fastener, object.steps]), [
			['plate', undefined, [
				{ name: 'body', state: 'built' },
				{ name: 'mount', state: 'built', hole: { clearance: 'M3', series: 'medium', diameter: 3.4, counterbore: { for: 'ISO 4762', diameter: 6.5, depth: 3.4 } } },
				{ name: 'flat', state: 'built', hole: { clearance: 'M3', series: 'fine', diameter: 3.2, sink: { for: 'ISO 10642', diameter: 6.72, angle: 90 } } },
				{ name: 'insert', state: 'built', hole: { insert: 'M3', length: 5.7, diameter: 4 } },
				{ name: 'plain', state: 'built' }
			]],
			['screw', 'M3x12 ISO 4762', [{ name: 'head', state: 'built' }, { name: 'shank', state: 'built' }, { name: 'socket', state: 'built' }]]
		]);
		// The screw's head stands on the counterbore's floor, 3.4 below the face: it touches and shares nothing.
		assert.strictEqual(report.ok, true);
	});

	test('the body of each fastener holds the sizes of its standard, and weighs as steel (criterion 46)', () => {
		const screws: [string, number, number, number, number, number, number][] = [
			// thread, d, length, dk, k, s, t: ISO 4762
			['M2', 2, 6, 3.8, 2, 1.5, 1],
			['M2.5', 2.5, 8, 4.5, 2.5, 2, 1.1],
			['M3', 3, 10, 5.5, 3, 2.5, 1.3]
		];
		for (const [thread, d, l, dk, k, s, t] of screws) {
			const screw = world(`{ "name": "s", "fastener": "${thread}x${l} ISO 4762" }`).objects[0];
			const volume = Math.PI * dk * dk / 4 * k - hexagon(s) * t + Math.PI * d * d / 4 * l;
			near(volumeOf(screw), volume, volume * 1e-6, thread);
			assert.deepStrictEqual([finePoint(screw.bounds?.min), finePoint(screw.bounds?.max)], [[-dk / 2, -dk / 2, -l], [dk / 2, dk / 2, k]], thread);
			assert.deepStrictEqual([faces(screw, 'head.side').map(face => fine(face.radius!)), faces(screw, 'shank.side').map(face => fine(face.radius!))], [[dk / 2], [d / 2]], thread);
			const [from, top, end] = [faces(screw, 'head.from')[0], faces(screw, 'head.to')[0], faces(screw, 'shank.to')[0]];
			assert.deepStrictEqual([finePoint(from.normal), fine(from.at[2]), finePoint(top.normal), fine(top.at[2]), finePoint(end.normal), fine(end.at[2])], [[0, 0, -1], 0, [0, 0, 1], k, [0, 0, -1], -l], thread);
			// The socket: six flats, each s / 2 from the axis, and its floor t below the top.
			const flats = faces(screw, 'socket.side');
			assert.deepStrictEqual(flats.map(face => fine(Math.abs(face.at[0] * face.normal![0] + face.at[1] * face.normal![1]))), new Array(6).fill(s / 2), thread);
			assert.deepStrictEqual(faces(screw, 'socket.start').map(face => [fine(face.at[2]), finePoint(face.normal)]), [[fine(k - t), [0, 0, 1]]], thread);
			assert.strictEqual(screw.density, 7.85);
		}
		// A countersunk screw of ISO 10642: a cone of 90 degrees from 6.72 at z = 0 down to the shank, 10 long with its head.
		const sunk = world('{ "name": "s", "fastener": "M3x10 ISO 10642" }').objects[0];
		const coneVolume = Math.PI * 1.86 / 3 * (3.36 * 3.36 + 3.36 * 1.5 + 1.5 * 1.5);
		const sunkVolume = coneVolume + Math.PI * 2.25 * (10 - 1.86) - hexagon(2) * 1.1;
		near(volumeOf(sunk), sunkVolume, sunkVolume * 1e-6, 'ISO 10642');
		const cone = faces(sunk, 'head.side')[0];
		const radiusAt = (z: number) => cone.radius! + cone.grows! * (z - cone.axis!.at[2]) * cone.axis!.along[2];
		assert.deepStrictEqual([cone.kind, fine(radiusAt(0)), fine(radiusAt(-1.86)), fine(faces(sunk, 'head.from')[0].at[2])], ['cone', 3.36, 1.5, 0]);
		assert.deepStrictEqual([finePoint(sunk.bounds?.min), finePoint(sunk.bounds?.max)], [[-3.36, -3.36, -10], [3.36, 3.36, 0]]);
		// A nut, a washer, and a standoff lie below z = 0, a nut's and a standoff's thread the hole of the tap drill.
		const [nut, washer, standoff] = world(`{ "name": "nut", "fastener": "M3 ISO 4032" }, { "name": "washer", "fastener": "M3 ISO 7089", "at": [20, 0, 0] },
			{ "name": "standoff", "fastener": "M3x10 standoff", "at": [40, 0, 0] }`).objects;
		near(volumeOf(nut), (hexagon(5.5) - Math.PI * 1.25 * 1.25) * 2.4, 1e-4, 'nut');
		// How far a flat lies from the axis of its fastener, which stands at x = 0 or x = 40.
		const fromAxis = (face: IBaseHalfWorldListedFace) => fine(Math.abs((face.at[0] - (face.at[0] > 20 ? 40 : 0)) * face.normal![0] + face.at[1] * face.normal![1]));
		assert.deepStrictEqual([fine(nut.bounds!.min[2]), fine(nut.bounds!.max[2]), faces(nut, 'nut.side').map(fromAxis), faces(nut, 'thread.side').map(face => fine(face.radius!))],
			[-2.4, 0, new Array(6).fill(2.75), [1.25]]);
		near(volumeOf(washer), Math.PI * (3.5 * 3.5 - 1.6 * 1.6) * 0.5, 1e-4, 'washer');
		assert.deepStrictEqual([fine(washer.bounds!.min[2]), fine(washer.bounds!.max[2]), faces(washer, 'washer.side').map(face => fine(face.radius!)), faces(washer, 'hole.side').map(face => fine(face.radius!))], [-0.5, 0, [3.5], [1.6]]);
		near(volumeOf(standoff), (hexagon(5.5) - Math.PI * 1.25 * 1.25) * 10, 1e-3, 'standoff');
		assert.deepStrictEqual([fine(standoff.bounds!.min[2]), fine(standoff.bounds!.max[2]), faces(standoff, 'standoff.side').map(fromAxis), faces(standoff, 'thread.side').map(face => fine(face.radius!))], [-10, 0, new Array(6).fill(2.75), [1.25]]);
		// Each weighs as steel unless its object says otherwise.
		const weighed = world('{ "name": "s", "fastener": "M3 ISO 4032" }, { "name": "n", "fastener": "M3x10 standoff", "density": 1.14, "at": [20, 0, 0] }');
		assert.deepStrictEqual(weighed.objects.map(object => object.density), [7.85, 1.14]);
		const report = baseHalfWorldReport(weighed, builder) as unknown as { objects: { mass: number }[] };
		assert.deepStrictEqual(report.objects.map(object => object.mass), weighed.objects.map(object => Math.round(builder.measure(object)!.volume * object.density! / 1000 * 1e4) / 1e4));
	});

	/** A plate 4 thick with a clearance hole over a block with a tapped hole of `thread` 8 deep, and a screw from the plate's top. */
	function screwed(screw: string, thread = 'M3', more = ''): IBaseHalfWorldBuild {
		return world(`
			{ "name": "plate", "steps": [ { "name": "body", "do": "box", "from": [-10, -10, 8], "to": [10, 10, 12] },
				{ "name": "mount", "do": "hole", "from": [0, 0, 12], "to": [0, 0, 8], "through": true, "clearance": "M3" } ] },
			{ "name": "block", "steps": [ { "name": "body", "do": "box", "from": [-10, -10, -10], "to": [10, 10, 8] },
				{ "name": "thread", "do": "hole", "from": [0, 0, 8], "to": [0, 0, 0], "tap": "${thread}" }${more} ] },
			{ "name": "screw", "fastener": "${screw}", "at": [0, 0, 12] }`);
	}

	test('a screw in a tapped hole of its own thread is no interference, and one that goes past the floor strikes the part below it (criterion 47)', () => {
		assert.deepStrictEqual(builder.interferences(screwed('M3x10 ISO 4762')), []);
		const long = builder.interferences(screwed('M3x16 ISO 4762'));
		assert.deepStrictEqual(long.map(pair => [pair.a, pair.b]), [['block', 'screw']]);
		near(long[0].volume, Math.PI * 1.5 * 1.5 * 4, 1e-4, 'past the floor');
		// A screw of another thread than the hole's is in its wall.
		const wrong = builder.interferences(screwed('M3x10 ISO 4762', 'M2.5'));
		assert.deepStrictEqual(wrong.map(pair => [pair.a, pair.b]), [['block', 'screw']]);
		near(wrong[0].volume, Math.PI * (1.5 * 1.5 - 1.025 * 1.025) * 6, 1e-4, 'another thread');
		// Material a later step puts back in the hole is no thread: the screw strikes what lies inside the hole's wall.
		const filled = builder.interferences(screwed('M3x10 ISO 4762', 'M3', ', { "name": "plug", "do": "cylinder", "from": [0, 0, 3], "to": [0, 0, 5], "radius": 1.3 }'));
		assert.deepStrictEqual(filled.map(pair => [pair.a, pair.b]), [['block', 'screw']]);
		near(filled[0].volume, Math.PI * 1.24 * 1.24 * 2, 1e-4, 'a plug in the hole');
		// The space drawn is what the screw holds past the floor, and not its thread.
		const drawn = builder.sharedMesh(screwed('M3x16 ISO 4762'), long[0])!;
		const heights = Array.from({ length: drawn.positions.length / 3 }, (_, index) => drawn.positions[index * 3 + 2]);
		assert.deepStrictEqual([fine(Math.min(...heights)), fine(Math.max(...heights))], [-4, 0]);
	});

	test('a nut and a washer on a screw share nothing with it, and a screw in a pilot hole of its thread is no interference', () => {
		const built = world(`
			{ "name": "plate", "steps": [ { "name": "body", "do": "box", "from": [-10, -10, 0], "to": [10, 10, 4] },
				{ "name": "mount", "do": "hole", "from": [0, 0, 4], "to": [0, 0, 0], "through": true, "clearance": "M3" } ] },
			{ "name": "washer", "fastener": "M3 ISO 7089", "at": [0, 0, 4.5] },
			{ "name": "screw", "fastener": "M3x10 ISO 4762", "at": [0, 0, 4.5] },
			{ "name": "nut", "fastener": "M3 ISO 4032", "at": [0, 0, 0] },
			{ "name": "post", "steps": [ { "name": "body", "do": "cylinder", "from": [20, 0, 0], "to": [20, 0, 10], "radius": 3 },
				{ "name": "pilot", "do": "hole", "from": [20, 0, 10], "to": [20, 0, 2], "pilot": "M2.5" } ] },
			{ "name": "screw2", "fastener": "M2.5x6 ISO 4762", "at": [20, 0, 10] },
			{ "name": "standoff", "fastener": "M3x12 standoff", "at": [40, 0, 10] },
			{ "name": "screw3", "fastener": "M3x5 ISO 4762", "at": [40, 0, 10] },
			{ "name": "screw4", "fastener": "M3x5 ISO 4762", "at": [40, 0, -2], "rotate": [180, 0, 0] }`);
		assert.deepStrictEqual(builder.interferences(built), []);
		// Two screws that meet inside a standoff are an interference.
		const met = world(`{ "name": "standoff", "fastener": "M3x10 standoff" }, { "name": "top", "fastener": "M3x6 ISO 4762" }, { "name": "bottom", "fastener": "M3x6 ISO 4762", "at": [0, 0, -10], "rotate": [180, 0, 0] }`);
		const pairs = builder.interferences(met);
		assert.deepStrictEqual(pairs.map(pair => [pair.a, pair.b]), [['top', 'bottom']]);
		near(pairs[0].volume, Math.PI * 1.5 * 1.5 * 2, 1e-4, 'two screws');
	});

	test('an answer of the kernel that no two bodies can give is not taken (criterion 50)', () => {
		// The answers the kernel gave before D179 for a rod 0.5 off the axis of a bore of radius 1.7, put in its place: the
		// space the two share is the whole plate; in a blind bore the plate less the rod takes it away whole; through the
		// plate the plate less the rod is refused, the rod less the plate takes it away whole, and the union leaves the rod out.
		let wrong = false;
		let through = false;
		const replaced = new Proxy(kernel, {
			get: (target, name) => {
				if (name === 'shared' && wrong) {
					return (body: BaseHalfWorldBody) => target.measure(body, 1e-6).volume;
				}
				if (name === 'combine' && wrong) {
					return (body: BaseHalfWorldBody, tool: BaseHalfWorldBody, mode: BaseHalfWorldMode) => {
						if (mode === 'cut' && kernel.bounds(body).max[2] < 4) {
							throw new BaseHalfWorldKernelError(through ? 'the kernel refused (SM_ERR in SmApiBooleanDifference)' : BASEHALF_WORLD_KERNEL_ALL_TAKEN);
						}
						if (mode === 'cut' && through) {
							throw new BaseHalfWorldKernelError(BASEHALF_WORLD_KERNEL_ALL_TAKEN);
						}
						return mode === 'add' && through ? target.placed(body, [0, 0, 0], [0, 0, 0]) : target.combine(body, tool, mode);
					};
				}
				return Reflect.get(target, name, target);
			}
		});
		const guarded = new BaseHalfWorldBuilder(replaced as IBaseHalfWorldKernel);
		try {
			// What the rod holds outside the bore: its disc less the lens it shares with the bore's.
			const crescent = Math.PI * 1.5 * 1.5 - baseHalfWorldLensArea(0.5, 1.7, 1.5);
			// A blind bore: the whole plate is not what the two share, and what the rod loses to the plate is.
			const blind = guarded.build(readBaseHalfWorld(`{ "world": 1, "objects": [ { "name": "plate", "steps": [ { "name": "body", "do": "box", "from": [-5, -5, 0], "to": [5, 5, 3] },
					{ "name": "bore", "do": "hole", "from": [0, 0, 3], "to": [0, 0, 1], "radius": 1.7 } ] },
				{ "name": "rod", "steps": [ { "name": "body", "do": "cylinder", "from": [0.5, 0, 1.5], "to": [0.5, 0, 6], "radius": 1.5 } ] } ] }`).world!);
			wrong = true;
			const pairs = guarded.interferences(blind);
			assert.deepStrictEqual(pairs.map(pair => [pair.a, pair.b]), [['plate', 'rod']]);
			near(pairs[0].volume, crescent * 1.5, 1e-4, 'the crescent');
			// Through the plate no way is left that two such bodies can give: the pair shares space with no volume.
			wrong = false;
			const passing = guarded.build(readBaseHalfWorld(`{ "world": 1, "objects": [ { "name": "plate", "steps": [ { "name": "body", "do": "box", "from": [-5, -5, 0], "to": [5, 5, 3] },
					{ "name": "bore", "do": "hole", "from": [0, 0, 3], "to": [0, 0, 0], "through": true, "radius": 1.7 } ] },
				{ "name": "rod", "steps": [ { "name": "body", "do": "cylinder", "from": [0.5, 0, -2], "to": [0.5, 0, 6], "radius": 1.5 } ] } ] }`).world!);
			[wrong, through] = [true, true];
			assert.deepStrictEqual(guarded.interferences(passing).map(pair => [pair.a, pair.b, pair.volume]), [['plate', 'rod', NaN]]);
			// The kernel's own intersection measures it, 3 deep (D179).
			const measured = builder.interferences(world(`{ "name": "plate", "steps": [ { "name": "body", "do": "box", "from": [-5, -5, 0], "to": [5, 5, 3] },
					{ "name": "bore", "do": "hole", "from": [0, 0, 3], "to": [0, 0, 0], "through": true, "radius": 1.7 } ] },
				{ "name": "rod", "steps": [ { "name": "body", "do": "cylinder", "from": [0.5, 0, -2], "to": [0.5, 0, 6], "radius": 1.5 } ] }`));
			assert.deepStrictEqual(measured.map(pair => [pair.a, pair.b]), [['plate', 'rod']]);
			near(measured[0].volume, crescent * 3, 1e-5, 'the kernel\'s own intersection');
		} finally {
			guarded.dispose();
		}
	});

	/** A fixture folder of the trial's case, its base's pilot holes by `"pilot": "M2.5"`, and four screws of `screw` from the top of its board. */
	async function trialCase(screw: string): Promise<string> {
		const folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-trial-screws-'));
		const base = BASEHALF_WORLD_TRIAL_CASE['base.world.json'].replace('"to": ["boardL/2 - holeIn", "boardW/2 - holeIn", "boardZ - 5"], "radius": 1.05,', '"to": ["boardL/2 - holeIn", "boardW/2 - holeIn", "boardZ - 5"], "pilot": "M2.5",');
		assert.notStrictEqual(base, BASEHALF_WORLD_TRIAL_CASE['base.world.json']);
		const screws = [['', ''], ['-', ''], ['-', '-'], ['', '-']].map(([x, y], index) =>
			`,\n\t\t{ "name": "screw${index + 1}", "fastener": "${screw}", "at": ["${x}(boardL/2 - holeIn)", "${y}(boardW/2 - holeIn)", "boardZ + boardT"] }`).join('');
		const worldText = BASEHALF_WORLD_TRIAL_CASE['case.world.json'].replace('"angle": "open" } }\n\t]', `"angle": "open" } }${screws}\n\t]`);
		assert.notStrictEqual(worldText, BASEHALF_WORLD_TRIAL_CASE['case.world.json']);
		for (const [name, text] of Object.entries({ ...BASEHALF_WORLD_TRIAL_CASE, 'base.world.json': base, 'case.world.json': worldText })) {
			await fs.writeFile(join(folder, name), text);
		}
		return folder;
	}

	interface ITrialReport {
		readonly ok: boolean;
		readonly objects: readonly { readonly name: string; readonly fastener?: string; readonly mass?: number; readonly steps: readonly { readonly name: string; readonly hole?: object }[] }[];
		readonly interferences: readonly { readonly a: string; readonly b: string; readonly volume: number }[];
		readonly mass: { readonly grams: number };
	}

	test('the case of the seventh trial with its four M2.5 screws put in by name (criterion 48)', async () => {
		const fits = await trialCase('M2.5x6 ISO 4762');
		const long = await trialCase('M2.5x8 ISO 4762');
		try {
			const result = await runBaseHalfWorldCommand(JSON.stringify({ check: 'case.world.json' }), fits);
			const report = result.output as ITrialReport;
			assert.deepStrictEqual([result.exitCode, report.ok, report.interferences], [0, true, []]);
			assert.deepStrictEqual(report.objects.filter(object => object.fastener).map(object => object.name), ['screw1', 'screw2', 'screw3', 'screw4']);
			assert.deepStrictEqual(report.objects[0].steps.find(step => step.name === 'screw')?.hole, { pilot: 'M2.5', diameter: 2 });
			// Each screw weighs as steel: its head, less its socket, and its shank 6 long.
			const screwMass = (Math.PI * 2.25 * 2.25 * 2.5 - Math.sqrt(3) / 2 * 4 * 1.1 + Math.PI * 1.25 * 1.25 * 6) * 7.85 / 1000;
			assert.deepStrictEqual(report.objects.filter(object => object.fastener).map(object => Number(object.mass!.toFixed(3))), new Array(4).fill(Number(screwMass.toFixed(3))));
			// Each M2.5x8 goes 1.4 past the floor of its pilot hole, 5 deep from the top of its post, into the post.
			const longResult = await runBaseHalfWorldCommand(JSON.stringify({ check: 'case.world.json' }), long);
			const longReport = longResult.output as ITrialReport;
			assert.deepStrictEqual([longResult.exitCode, longReport.ok, longReport.interferences.map(pair => [pair.a, pair.b])], [1, false, [['base', 'screw1'], ['base', 'screw2'], ['base', 'screw3'], ['base', 'screw4']]]);
			for (const pair of longReport.interferences) {
				near(pair.volume, Math.PI * 1.25 * 1.25 * 1.4, 0.001, pair.b);
			}
		} finally {
			await fs.rm(fits, { recursive: true, force: true });
			await fs.rm(long, { recursive: true, force: true });
		}
	});

	test('the command says what a fastener and the holes of a thread are, without a world (criterion 49)', async () => {
		const run = (request: object) => runBaseHalfWorldCommand(JSON.stringify(request), tmpdir());
		const screw = await run({ fastener: 'M2.5x8 ISO 4762' });
		assert.deepStrictEqual([screw.exitCode, screw.output], [0, {
			ok: true, fastener: 'M2.5x8 ISO 4762', is: 'a socket head cap screw', standard: 'ISO 4762', thread: 'M2.5', pitch: 0.45,
			head: { diameter: 4.5, height: 2.5 }, socket: { across: 2, depth: 1.1 }, length: 8, lengths: [4, 5, 6, 8, 10, 12, 16, 20, 25],
			box: { min: [-2.25, -2.25, -8], max: [2.25, 2.25, 2.5] }
		}]);
		const holes = await run({ hole: 'M2.5' });
		const said = holes.output as { ok: boolean; clearance: object; tap: { diameter: number }; pilot: { diameter: number }; insert: { diameter: number; length: number }; counterbore: { diameter: number; depth: number }; sink?: object };
		assert.deepStrictEqual([holes.exitCode, said.ok, said.clearance, said.tap.diameter, said.pilot.diameter, said.insert.diameter, said.insert.length, said.counterbore.diameter, said.counterbore.depth, said.sink],
			[0, true, { fine: 2.7, medium: 2.9, coarse: 3.1, standard: 'ISO 273' }, 2.05, 2, 3.6, 4, 5.5, 2.9, undefined]);
		assert.deepStrictEqual(await run({ fastener: 'M2.5x7 ISO 4762' }), { exitCode: 1, output: { ok: false, error: 'ISO 4762 gives a screw of M2.5 the lengths 4, 5, 6, 8, 10, 12, 16, 20, and 25 under its head, and not 7.' } });
		assert.deepStrictEqual(await run({ hole: 'M7' }), { exitCode: 1, output: { ok: false, error: '"M7" is no thread here: the threads are the metric threads of the coarse pitch, "M1.6", "M2", "M2.5", "M3", "M4", "M5", "M6", and "M8", and the inch threads of ASME B1.1, "#2-56", "#4-40", "#6-32", "#8-32", "#10-24", "#10-32", "1/4-20", and "1/4-28".' } });
		assert.deepStrictEqual(await run({ hole: 'M3', out: 'x.png' }), { exitCode: 1, output: { ok: false, error: '"out" does not go with "hole". Its fields are "hole".' } });
	});
	/**
	 * A camera with a tripod mount tapped 1/4-20, a plate of 10 mm on it with a counterbored clearance hole of its screw, and a 1/4-20
	 * socket head cap screw of 1/2 inch in it, its head on the counterbore's floor, 6.35 mm down; or the mount tapped another thread,
	 * or the plate's hole cleared for a #10 screw with the screw's head on the plate (D214).
	 */
	const tripod = (tap: string, clearance: string) => world(`
		{ "name": "camera", "steps": [ { "name": "body", "do": "box", "from": [-30, -20, -40], "to": [30, 20, 0] },
			{ "name": "mount", "do": "hole", "from": [0, 0, 0], "to": [0, 0, -10], "tap": "${tap}" } ] },
		{ "name": "plate", "steps": [ { "name": "body", "do": "box", "from": [-30, -20, 0], "to": [30, 20, 10] },
			{ "name": "pass", "do": "hole", "from": [0, 0, 10], "to": [0, 0, 0], "through": true, "clearance": "${clearance}"${clearance === '1/4-20' ? ', "counterbore": "socket head"' : ''} } ] },
		{ "name": "screw", "fastener": "1/4-20x1/2 socket head", "at": [0, 0, ${clearance === '1/4-20' ? 10 - 6.35 : 10}] }`);

	test('a 1/4-20 screw holds in its tapped hole and passes its clearance hole, and in a thread or a clearance hole not its own it is an interference (criterion 61 of worlds, D214)', () => {
		// The plate keeps its counterbore of 7/16 inch, 0.25 deep, over its clearance hole of the normal fit, 0.281 inch.
		const own = tripod('1/4-20', '1/4-20');
		assert.deepStrictEqual(builder.interferences(own), []);
		const [camera, plate, screw] = own.objects;
		const inch = 25.4;
		near(60 * 40 * 10 - volumeOf(plate), Math.PI / 4 * ((7 / 16 * inch) ** 2 * 0.25 * inch + (0.281 * inch) ** 2 * (10 - 0.25 * inch)), 60 * 40 * 10 * 1e-6, 'the plate');
		near(60 * 40 * 40 - volumeOf(camera), Math.PI / 4 * (0.201 * inch) ** 2 * 10, 60 * 40 * 40 * 1e-6, 'the camera');
		// The screw's head of 0.375 inch and its socket of 3/16 inch, 0.120 deep, and its shank of 0.25 inch, half an inch long.
		near(volumeOf(screw), Math.PI / 4 * ((0.375 * inch) ** 2 * 0.25 * inch + (0.25 * inch) ** 2 * 0.5 * inch) - Math.sqrt(3) / 2 * (3 / 16 * inch) ** 2 * 0.12 * inch, 1e-3 * 0.8, 'the screw');
		// In a hole tapped M6 its thread is not the hole's: it strikes the camera; through a #10 clearance hole, narrower than it, the plate.
		assert.deepStrictEqual(builder.interferences(tripod('M6', '1/4-20')).map(pair => [pair.a, pair.b]), [['camera', 'screw']]);
		assert.deepStrictEqual(builder.interferences(tripod('1/4-20', '#10-24')).map(pair => [pair.a, pair.b]), [['plate', 'screw']]);
	});

	test('every inch fastener of every size builds one closed solid of its table\'s sizes (criterion 61 of worlds, D214)', () => {
		const names = ['#2-56', '#4-40', '#6-32', '#8-32', '#10-24', '#10-32', '1/4-20', '1/4-28'].flatMap(thread => [
			`${thread}x1/2 socket head`, ...thread === '#2-56' ? [] : [`${thread}x1/2 flat head`], `${thread} hex nut`, `${thread} washer`, `${thread}x1/2 standoff`]);
		const built = world(names.map((name, index) => `{ "name": "f${index}", "fastener": "${name}", "at": [${index * 30}, 0, 0] }`).join(', '));
		built.objects.forEach((object, index) => assert.ok(volumeOf(object) > 0, names[index]));
		// A washer of 1/4 inch: its ring of 0.625 and 0.281 inch, 0.065 thick.
		const washer = built.objects[names.indexOf('1/4-20 washer')];
		near(volumeOf(washer), Math.PI / 4 * (0.625 ** 2 - 0.281 ** 2) * 0.065 * 25.4 ** 3, 1e-4, 'the washer');
	});
});
