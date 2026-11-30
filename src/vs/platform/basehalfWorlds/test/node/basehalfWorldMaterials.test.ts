/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from '../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfWorldRunReport } from '../../../basehalfBoards/common/basehalfWorldRun.js';
import { runBaseHalfWorldCommand } from '../../node/basehalfWorldCommand.js';

/**
 * What an object weighs and how its surface grips (docs/specs/world-physics.md,
 * "Materials" and "Mass", D196), each by the smallest world that shows it,
 * through the command: an object of a material, of none, and of one whose
 * friction no table gives; a slope that holds a block of steel below the
 * angle of steel's friction and lets it slide above; and the body of a
 * board's motor, by its part's own mass and by the typical one.
 */
suite('BaseHalf worlds: materials and the mass of a part\'s body (D196)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let folder: string;
	const motorBoard = (model: object) => JSON.stringify({
		board: 1,
		outline: { rect: [30, 20] },
		parts: [
			{ name: 'J1', footprint: 'pinrow2', at: [-8, 0], pins: { VM: 1, GND: 2 }, model: { is: 'supply', volts: { VM: 6, GND: 0 } } },
			{ name: 'M1', footprint: 'pinrow2', at: [8, 0], value: 'motor', model },
			{ name: 'R1', footprint: '0603', at: [0, 6], value: '1k', model: 'resistor' }
		],
		nets: [{ name: 'VM', pins: ['J1.VM', 'R1.1'], width: 0.5 }, { name: 'GND', pins: ['J1.GND', 'R1.2'], width: 0.5 }]
	});

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-world-materials-'));
		await fs.writeFile(join(folder, 'typical.board.json'), motorBoard({ is: 'motor' }));
		await fs.writeFile(join(folder, 'own.board.json'), motorBoard({ is: 'motor', mass: 30 }));
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	const run = async (name: string, world: object, request: object = { for: 0.1 }): Promise<IBaseHalfWorldRunReport & { readonly error?: string; readonly errors?: readonly { readonly path: string; readonly message: string }[] }> => {
		await fs.writeFile(join(folder, name), JSON.stringify(world));
		return (await runBaseHalfWorldCommand(JSON.stringify({ run: name, ...request }), folder)).output as IBaseHalfWorldRunReport;
	};
	/** A plate of 200 mm with its top at 0, turned about x by `tilt` degrees. */
	const plate = (tilt = 0, material?: string) => ({ name: 'plate', rotate: [tilt, 0, 0], ...material ? { material } : {}, steps: [{ name: 'slab', do: 'box', from: [-100, -100, -10], to: [100, 100, 0] }] });
	/** A cube of 50 mm lying free on the plate. */
	const cube = (more: object = {}) => ({ name: 'cube', moves: 'free', at: [0, 0, 0.01], ...more, steps: [{ name: 'body', do: 'box', from: [-25, -25, 0], to: [25, 25, 50] }] });

	test('an object weighs its solid at its material\'s density, and one of none weighs as water, which the notes say', async () => {
		// 125 cubic centimetres: of aluminium, 2.7 g each, 337.5 g; of PLA, 1.24, 155 g; of nothing, as water, 125 g.
		const aluminium = await run('aluminium.world.json', { world: 1, objects: [plate(), cube({ material: 'aluminium' })] });
		const pla = await run('pla.world.json', { world: 1, objects: [plate(), cube({ material: 'PLA' })] });
		const water = await run('water.world.json', { world: 1, objects: [plate(), cube()] });
		assert.deepStrictEqual([aluminium.objects!['cube'].mass, pla.objects!['cube'].mass, water.objects!['cube'].mass], [337.5, 155, 125]);
		assert.deepStrictEqual([aluminium.notes, pla.notes, water.notes], [undefined,
			['cube is of PLA, whose friction no table read gives, and its surface takes a typical 0.5: give its "friction".'],
			['cube has no "material", "density", or "mass", and weighs as water: 125 g.']]);
		// Its own mass takes the place of its material's.
		assert.deepStrictEqual((await run('own.world.json', { world: 1, objects: [plate(), cube({ material: 'aluminium', mass: 50 })] })).objects!['cube'].mass, 50);
		// A material that is none of the list is an error of the file at its field.
		const unknown = await run('unknown.world.json', { world: 1, objects: [plate(), cube({ material: 'unobtainium' })] });
		assert.match(unknown.errors![0].message, /^"material" is what the object is made of: one of "PLA", "PETG", "nylon", "aluminium", "steel", "stainless steel", "brass", "wood", "rubber", "glass"/);
	});

	test('a block of steel on a plate of steel holds below the angle whose tangent is steel\'s static 0.65, and slides above it with its dynamic 0.42 (D197)', async () => {
		// atan(0.65) = 33.0 degrees. Below it the block, let go resting on the plate, stays; above it, it slides down the plate, which
		// falls along its -y as the plate is turned about x, at g (sin a - 0.42 cos a): in 0.4 s from rest, 194.6 mm at 36 degrees and
		// 252.0 mm at 40, on a plate long enough for it.
		const long = (tilt: number) => ({ name: 'plate', rotate: [tilt, 0, 0], material: 'steel', steps: [{ name: 'slab', do: 'box', from: [-100, -400, -10], to: [100, 100, 0] }] });
		const slid = async (tilt: number) => {
			const report = await run(`slope-${tilt}.world.json`, { world: 1, objects: [long(tilt), cube({ material: 'steel', rotate: [tilt, 0, 0], at: [0, 0, 0] })] }, { for: 0.4 });
			const cubeReport = report.objects!['cube'];
			return Math.hypot(cubeReport.end[0] - cubeReport.start[0], cubeReport.end[1] - cubeReport.start[1], cubeReport.end[2] - cubeReport.start[2]);
		};
		const law = (tilt: number) => 0.5 * 9.81 * (Math.sin(tilt * Math.PI / 180) - 0.42 * Math.cos(tilt * Math.PI / 180)) * 0.4 * 0.4 * 1000;
		const held = await slid(32);
		assert.ok(held < 0.1, `held ${held}`);
		for (const tilt of [36, 40]) {
			const distance = await slid(tilt);
			assert.ok(Math.abs(distance - law(tilt)) <= 0.03 * law(tilt), `at ${tilt} degrees it slid ${distance} mm, where the law gives ${law(tilt)}`);
		}
	});

	test('the body of a board\'s motor weighs its part\'s own mass, or the typical mass of its kind, which the notes say', async () => {
		const world = (board: string) => ({
			world: 1,
			objects: [plate(), { name: 'pcb', board, at: [0, 0, -200] }, cube({ part: 'pcb.M1' })]
		});
		const typical = await run('typical.world.json', world('typical.board.json'));
		assert.deepStrictEqual([typical.objects!['cube'].mass, typical.notes], [9.5, ['cube weighs 9.5 g, the mass of a typical small DC gear motor\'s: give its part\'s "mass" from its data sheet.']]);
		const own = await run('own-mass.world.json', world('own.board.json'));
		assert.deepStrictEqual([own.objects!['cube'].mass, own.notes], [30, undefined]);
		// A part that is no motor, stepper, or servo is refused when the world runs; a board that is none of the world's is an error of the file.
		const resistor = await run('resistor.world.json', { world: 1, objects: [plate(), { name: 'pcb', board: 'typical.board.json', at: [0, 0, -200] }, cube({ part: 'pcb.R1' })] });
		assert.match(resistor.error ?? '', /"pcb\.R1" is a part whose model is "resistor", and an object is the body of a motor, a stepper, or a servo/);
		const none = await run('none.world.json', { world: 1, objects: [plate(), cube({ part: 'board.M1' })] });
		assert.deepStrictEqual(none.errors?.map(error => error.path), ['objects[1].part']);
	});
});
