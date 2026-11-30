/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from '../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { baseHalfWorldFlatArc, encodeBaseHalfWorldDxf, joinBaseHalfWorldFlatCircles } from '../../common/basehalfWorldDxf.js';
import { runBaseHalfWorldCommand } from '../../node/basehalfWorldCommand.js';

/**
 * The flat outline of a world at a plane, as a DXF file
 * (docs/specs/worlds.md, "The command for agents", `.dxf`; criterion 34).
 */
suite('BaseHalf worlds: the flat outline at a section, for cutting (D161)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(60000);

	let folder: string;

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-world-outline-'));
		// A plate of 60 by 40 by 3 with corners rounded by 5, two holes of radius 2, and a slot of 16 by 4.
		await fs.writeFile(join(folder, 'plate.world.json'), `{ "world": 1, "parameters": { "t": 3 }, "objects": [ { "name": "plate", "steps": [
			{ "name": "body", "do": "extrude", "plane": "xy", "profile": { "rect": [60, 40], "round": 5 }, "span": [0, "t"] },
			{ "name": "hole", "do": "hole", "from": [-20, 10, "t"], "to": [-20, 10, 0], "radius": 2, "through": true, "copies": [[40, 0, 0]] },
			{ "name": "slot", "do": "extrude", "mode": "cut", "plane": "xy", "at": [0, -8, 0], "profile": { "slot": [16, 4] }, "span": [-1, "t + 1"] }
		] }, { "name": "peg", "at": [0, 0, 20], "steps": [
			{ "name": "rod", "do": "cylinder", "from": [0, 0, 0], "to": [10, 0, 10], "radius": 3 }
		] } ] }`);
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	const run = async (request: object) => {
		const result = await runBaseHalfWorldCommand(JSON.stringify(request), folder);
		return { exitCode: result.exitCode, output: result.output as { ok: boolean; written?: string | null; error?: string } };
	};

	/** The entities of a DXF text: each with its kind, its layer, and its numbers by their codes. */
	function entities(text: string): { kind: string; layer: string; numbers: Record<string, number> }[] {
		const lines = text.split('\n');
		const found: { kind: string; layer: string; numbers: Record<string, number> }[] = [];
		for (let at = lines.indexOf('ENTITIES') + 1; at + 1 < lines.length; at += 2) {
			const code = lines[at], value = lines[at + 1];
			if (code === '0') {
				if (value === 'ENDSEC') {
					break;
				}
				found.push({ kind: value, layer: '', numbers: {} });
			} else if (code === '8') {
				found[found.length - 1].layer = value;
			} else {
				found[found.length - 1].numbers[code] = Number(value);
			}
		}
		return found;
	}

	test('a plate cut through its middle: lines and exact arcs for the outline and the slot, and a circle for each hole', async () => {
		const { exitCode, output } = await run({ export: 'plate.world.json', out: 'plate.dxf', section: { z: 1.5 }, objects: ['plate'] });
		assert.deepStrictEqual([exitCode, output], [0, { ok: true, written: 'plate.dxf' }]);
		const text = await fs.readFile(join(folder, 'plate.dxf'), 'utf8');
		const all = entities(text);
		assert.deepStrictEqual([...new Set(all.map(each => each.layer))], ['plate']);
		const of = (kind: string) => all.filter(each => each.kind === kind).map(each => each.numbers);
		// The holes are whole circles, so that a machine drills or cuts them as holes.
		assert.deepStrictEqual(of('CIRCLE').map(circle => [circle['10'], circle['20'], circle['40']]).sort((a, b) => a[0] - b[0]), [[-20, 10, 2], [20, 10, 2]]);
		// Four arcs of the corners' radius about the corners' middles, and two of the slot's ends.
		assert.deepStrictEqual(of('ARC').map(arc => [arc['10'], arc['20'], arc['40'], arc['50'], arc['51']]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), [
			[-25, -15, 5, 180, 270], [-25, 15, 5, 90, 180], [-6, -8, 2, 90, 270], [6, -8, 2, 270, 90], [25, -15, 5, 270, 0], [25, 15, 5, 0, 90]
		]);
		// Four sides of the plate and two of the slot, each between the ends of its arcs.
		const ends = of('LINE').map(line => [[line['10'], line['20']], [line['11'], line['21']]].sort((a, b) => a[0] - b[0] || a[1] - b[1]).flat()).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
		assert.deepStrictEqual(ends, [[-30, -15, -30, 15], [-25, -20, 25, -20], [-25, 20, 25, 20], [-6, -10, 6, -10], [-6, -6, 6, -6], [30, -15, 30, 15]]);
		// The file is in millimetres, and the same world gives the same bytes.
		assert.ok(text.includes('$INSUNITS\n70\n4\n') && text.endsWith('0\nEOF\n'));
		await run({ export: 'plate.world.json', out: 'again.dxf', section: { z: 1.5 }, objects: ['plate'] });
		assert.strictEqual(await fs.readFile(join(folder, 'again.dxf'), 'utf8'), text);
	});

	test('a plane along another axis has its two directions: across the plate at y = 0 the outline is 60 wide and 3 high', async () => {
		await run({ export: 'plate.world.json', out: 'across.dxf', section: { y: 0 }, objects: ['plate'] });
		const all = entities(await fs.readFile(join(folder, 'across.dxf'), 'utf8'));
		assert.deepStrictEqual(all.map(each => each.kind), ['LINE', 'LINE', 'LINE', 'LINE']);
		const points = all.flatMap(each => [[each.numbers['10'], each.numbers['20']], [each.numbers['11'], each.numbers['21']]]);
		assert.deepStrictEqual([Math.min(...points.map(point => point[0])), Math.max(...points.map(point => point[0])), Math.min(...points.map(point => point[1])), Math.max(...points.map(point => point[1]))], [-30, 30, 0, 3]);
	});

	test('what is no flat outline is refused in words: no plane, a plane that meets nothing, a round face cut at a slant', async () => {
		assert.strictEqual((await run({ export: 'plate.world.json', out: 'plate.dxf' })).output.error, 'A .dxf file is the flat outline of the bodies where a plane cuts them: give "section" with it, as {"z": 1.5}.');
		assert.strictEqual((await run({ export: 'plate.world.json', out: 'plate.step', section: { z: 1.5 } })).output.error, '"section" goes with a .dxf file, the flat outline at that plane; the other files hold the whole bodies.');
		// An answer with an error is never ok, whatever the world is (D190).
		assert.deepStrictEqual((await run({ export: 'plate.world.json', out: 'none.dxf', section: { z: 12 } })).output, { ok: false, written: null, error: 'The plane z = 12 meets no body, so nothing was written.' });
		// The peg leans: a plane square to z cuts its side in an ellipse.
		assert.strictEqual((await run({ export: 'plate.world.json', out: 'peg.dxf', section: { z: 25 } })).output.error,
			'The outline of "peg" at z = 25 has a curve that is no part of a circle, where the plane cuts the face "rod.side": a plane that cuts a round face at a slant leaves no arc, and a .dxf of it is not written. Cut it square to the face\'s axis.');
	});

	test('an arc is the circle through three points, counter to the clock, and arcs that go all the way round one circle are that circle', () => {
		assert.deepStrictEqual(baseHalfWorldFlatArc([1, 0], [0, 1], [-1, 0]), { is: 'arc', center: [0, 0], radius: 1, from: 0, to: 180 });
		// By way of the other side, the same ends are the lower half, which goes counter to the clock from the last to the first.
		const lower = baseHalfWorldFlatArc([1, 0], [0, -1], [-1, 0]);
		assert.deepStrictEqual(lower, { is: 'arc', center: [0, 0], radius: 1, from: 180, to: 0 });
		assert.deepStrictEqual(baseHalfWorldFlatArc([3, 2], [-1, 2], [3, 2]), { is: 'circle', center: [1, 2], radius: 2 });
		assert.strictEqual(baseHalfWorldFlatArc([0, 0], [1, 1], [2, 2]), undefined);
		const upper = baseHalfWorldFlatArc([1, 0], [0, 1], [-1, 0])!;
		assert.deepStrictEqual(joinBaseHalfWorldFlatCircles([{ is: 'line', from: [0, 0], to: [1, 0] }, upper, lower!]), [{ is: 'line', from: [0, 0], to: [1, 0] }, { is: 'circle', center: [0, 0], radius: 1 }]);
		assert.deepStrictEqual(joinBaseHalfWorldFlatCircles([upper]), [upper]);
		// An angle is written from 0 up to 360, a number to a millionth, and a name as the format takes it.
		assert.ok(encodeBaseHalfWorldDxf([{ name: 'top lid', pieces: [{ is: 'arc', center: [0.1 + 0.2, -0], radius: 1, from: 359.99999999, to: 90 }] }]).includes('ARC\n8\ntop_lid\n10\n0.3\n20\n0\n30\n0\n40\n1\n50\n0\n51\n90\n'));
	});
});
