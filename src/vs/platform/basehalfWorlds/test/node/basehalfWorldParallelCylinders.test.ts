/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfWorldBuilder, IBaseHalfWorldBuild } from '../../common/basehalfWorldBuilder.js';
import { BaseHalfWorldMode, BaseHalfWorldVec3 } from '../../common/basehalfWorldFormat.js';
import { BaseHalfWorldBody } from '../../common/basehalfWorldKernel.js';
import { BaseHalfWorldKernelModule } from '../../common/basehalfWorldKernelModule.js';
import { readBaseHalfWorld } from '../../common/basehalfWorldReader.js';
import { loadBaseHalfWorldKernel } from '../../node/basehalfWorldKernelLoader.js';
import { baseHalfWorldLensArea } from './basehalfWorldLens.js';

/**
 * Two cylinders whose axes are parallel and that cross, with the engine's
 * module loaded (docs/specs/worlds.md, "How true a volume is" and "Objects
 * that share space", D179): the kernel's booleans of a rod beside the axis of
 * a bore and of a hole cut beside another, held to the closed form, and a
 * screw off the axis of its holes. Acceptance criteria 51 and 52.
 */
suite('BaseHalf worlds: two cylinders with parallel axes that cross (D179)', function () {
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

	function near(value: number, expected: number, within: number, what: string): void {
		assert.ok(Math.abs(value - expected) <= within, `${what}: ${value} is not ${expected}`);
	}

	/** What the rod holds outside the bore, across: its disc less the lens it shares with the bore's. */
	const crescent = (apart: number, bore: number, rod: number) => Math.PI * rod * rod - baseHalfWorldLensArea(apart, bore, rod);

	/** The volume of what one body less, with, or both with another is, which must be one closed solid. */
	function combined(body: BaseHalfWorldBody, tool: BaseHalfWorldBody, mode: BaseHalfWorldMode, what: string): number {
		const result = kernel.combine(body, tool, mode);
		try {
			assert.strictEqual(kernel.bounds(result).closed, true, `${what} is one closed solid`);
			return kernel.measure(result, 1e-9).volume;
		} finally {
			kernel.release(result);
		}
	}

	test('each boolean of a rod beside the axis of a bore, either way round, holds the closed form: through, in a blind bore, and past its floor (criterion 51)', () => {
		const H = 3;
		const plateVolume = 10 * 10 * H;
		for (const [bore, rod] of [[1.7, 1.5], [1.25, 1.5]]) {
			// From just crossing to just short of touching, in a direction that is no axis, so that the seams lie anywhere.
			for (const share of [0.01, 0.2, 0.5, 0.95]) {
				const apart = Math.abs(bore - rod) + share * (bore + rod - Math.abs(bore - rod));
				const at = (z: number): BaseHalfWorldVec3 => [apart * Math.cos(0.7), apart * Math.sin(0.7), z];
				for (const kind of ['through', 'blind', 'past the floor']) {
					// The bore is cut by a cylinder a hundredth longer than the plate at each end, as a hole step cuts it.
					const floor = kind === 'through' ? 0 : 1;
					const box = kernel.box([-5, -5, 0], [5, 5, H]);
					const tool = kernel.cylinder([0, 0, H + 0.01], [0, 0, kind === 'through' ? -0.01 : floor], bore);
					const plate = kernel.combine(box, tool, 'cut');
					kernel.release(box);
					kernel.release(tool);
					const z0 = kind === 'through' ? -2 : kind === 'blind' ? 1.5 : 0.5;
					const rodBody = kernel.cylinder(at(z0), at(H + 2), rod);
					try {
						const shared = kind === 'through' ? crescent(apart, bore, rod) * H
							: kind === 'blind' ? crescent(apart, bore, rod) * (H - z0)
								: Math.PI * rod * rod * (floor - z0) + crescent(apart, bore, rod) * (H - floor);
						const plateHolds = plateVolume - Math.PI * bore * bore * (H - floor);
						const rodHolds = Math.PI * rod * rod * (H + 2 - z0);
						const what = `${kind} ${bore} ${rod} ${apart}`;
						const within = 1e-6;
						near(kernel.shared(plate, rodBody, 1e-9), shared, within, `${what}: shared`);
						near(combined(plate, rodBody, 'keep', `${what}: the plate with the rod`), shared, within, `${what}: what both hold`);
						near(combined(rodBody, plate, 'keep', `${what}: the rod with the plate`), shared, within, `${what}: what both hold, the other way`);
						near(combined(plate, rodBody, 'cut', `${what}: the plate less the rod`), plateHolds - shared, within * 10, `${what}: the plate less the rod`);
						near(combined(rodBody, plate, 'cut', `${what}: the rod less the plate`), rodHolds - shared, within, `${what}: the rod less the plate`);
						near(combined(plate, rodBody, 'add', `${what}: the two united`), plateHolds + rodHolds - shared, within * 10, `${what}: the two united`);
						near(combined(rodBody, plate, 'add', `${what}: the two united, the other way`), plateHolds + rodHolds - shared, within * 10, `${what}: the two united, the other way`);
					} finally {
						kernel.release(plate);
						kernel.release(rodBody);
					}
				}
			}
		}
	});

	test('a hole cut beside another takes out what the two discs cover (criterion 51)', () => {
		for (const [first, second] of [[1.7, 1.5], [1.25, 1.5], [2, 2]]) {
			for (const share of [0.01, 0.5, 0.95]) {
				const apart = Math.abs(first - second) + share * (first + second - Math.abs(first - second));
				const [x, y] = [apart * Math.cos(2.1), apart * Math.sin(2.1)];
				const plate = world(`{ "name": "plate", "steps": [ { "name": "body", "do": "box", "from": [-10, -10, 0], "to": [10, 10, 3] },
					{ "name": "first", "do": "hole", "from": [0, 0, 3], "to": [0, 0, 0], "through": true, "radius": ${first} },
					{ "name": "second", "do": "hole", "from": [${x}, ${y}, 3], "to": [${x}, ${y}, 0], "through": true, "radius": ${second} } ] }`).objects[0];
				const what = `${first} ${second} ${apart}`;
				assert.deepStrictEqual([plate.steps.map(step => step.state), plate.bounds?.closed, plate.bounds?.pieces], [['built', 'built', 'built'], true, 1], what);
				const taken = (Math.PI * first * first + crescent(apart, first, second)) * 3;
				near(builder.measure(plate)!.volume, 1200 - taken, 1200 * 1e-6, what);
			}
		}
	});

	test('a screw off the axis of its holes shares with each part what lies beyond the hole\'s wall (criterion 52)', () => {
		// A plate 4 thick with a clearance hole of M3 (radius 1.7) over a block with a tapped hole of M3 8 deep, and an M3x10
		// screw put in from the top, off the holes' axis: the plate shares with it what lies beyond the clearance hole's
		// wall, 4 deep, and the block what lies beyond its thread (radius 1.51), 6 deep, where the screw ends.
		const screwed = (off: number) => world(`
			{ "name": "plate", "steps": [ { "name": "body", "do": "box", "from": [-10, -10, 8], "to": [10, 10, 12] },
				{ "name": "mount", "do": "hole", "from": [0, 0, 12], "to": [0, 0, 8], "through": true, "clearance": "M3" } ] },
			{ "name": "block", "steps": [ { "name": "body", "do": "box", "from": [-10, -10, -10], "to": [10, 10, 8] },
				{ "name": "thread", "do": "hole", "from": [0, 0, 8], "to": [0, 0, 0], "tap": "M3" } ] },
			{ "name": "screw", "fastener": "M3x10 ISO 4762", "at": [${off * Math.cos(0.7)}, ${off * Math.sin(0.7)}, 12] }`);
		// Within a hundredth of the axis, the screw is in its thread and clear of the clearance hole's wall.
		assert.deepStrictEqual(builder.interferences(screwed(0.005)), []);
		for (const off of [0.3, 0.5]) {
			const pairs = builder.interferences(screwed(off));
			assert.deepStrictEqual(pairs.map(pair => [pair.a, pair.b]), [['plate', 'screw'], ['block', 'screw']], `${off}`);
			near(pairs[0].volume, crescent(off, 1.7, 1.5) * 4, 1e-5, `${off}: the plate`);
			near(pairs[1].volume, crescent(off, 1.51, 1.5) * 6, 1e-5, `${off}: the block`);
		}
	});
});
