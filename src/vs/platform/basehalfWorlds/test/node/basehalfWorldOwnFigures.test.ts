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
 * What an object weighs and how its surface grips, by the figures the object
 * itself gives (docs/specs/world-physics.md, "Materials" and "Mass", D196,
 * D227: the engine holds no table of materials), each by the smallest world
 * that shows it, through the command: an object with its density, its mass,
 * and neither; a file that writes a material; what the notes say stood in
 * for the figures that touching objects did not give; a slope that holds a
 * block below the angle of its friction and lets it slide above; and the
 * body of a board's motor, by its part's own mass and by the typical one.
 */
suite('BaseHalf worlds: an object\'s own figures, what stands in for them, and the mass of a part\'s body (D196, D227)', function () {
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
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-world-own-figures-'));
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
	const plate = (tilt = 0, more: object = {}) => ({ name: 'plate', rotate: [tilt, 0, 0], ...more, steps: [{ name: 'slab', do: 'box', from: [-100, -100, -10], to: [100, 100, 0] }] });
	/** A cube of 50 mm lying free on the plate. */
	const cube = (more: object = {}) => ({ name: 'cube', moves: 'free', at: [0, 0, 0.01], ...more, steps: [{ name: 'body', do: 'box', from: [-25, -25, 0], to: [25, 25, 50] }] });

	test('an object weighs its mass, or its solid at its density, and one with neither weighs as water, which the notes say; a material is an error that says what to give (criteria 22 and 79)', async () => {
		// 125 cubic centimetres: at 2.7 g each, 337.5 g; with a mass, that mass; with neither, as water, 125 g.
		const dense = await run('dense.world.json', { world: 1, objects: [plate(0, { friction: 0.4 }), cube({ density: 2.7, friction: 0.4 })] });
		const own = await run('own.world.json', { world: 1, objects: [plate(0, { friction: 0.4 }), cube({ density: 2.7, mass: 50, friction: 0.4 })] });
		const water = await run('water.world.json', { world: 1, objects: [plate(0, { friction: 0.4 }), cube({ friction: 0.4 })] });
		assert.deepStrictEqual([dense.objects!['cube'].mass, own.objects!['cube'].mass, water.objects!['cube'].mass], [337.5, 50, 125]);
		assert.deepStrictEqual([dense.notes, own.notes, water.notes], [undefined, undefined, ['cube has no "density" or "mass", and weighs as water: 125 g.']]);
		// Several that weigh as water are said in one note (D228): each with its grams, in the file's order, and their sum; of ten, eight
		// are named and two counted.
		const block = (index: number) => ({ name: `block${index}`, moves: 'free', friction: 0.4, at: [-90 + index * 20, 0, 0.01], steps: [{ name: 'body', do: 'box', from: [-5, -5, 0], to: [5, 5, 10 + index] }] });
		const two = await run('two-water.world.json', { world: 1, objects: [plate(0, { friction: 0.4 }), block(0), block(5)] });
		assert.deepStrictEqual(two.notes, ['block0 (1 g) and block5 (1.5 g) have no "density" or "mass", and weigh as water: 2.5 g together.']);
		const ten = await run('ten-water.world.json', { world: 1, objects: [plate(0, { friction: 0.4 }), ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(block)] });
		assert.deepStrictEqual(ten.notes, ['block0 (1 g), block1 (1.1 g), block2 (1.2 g), block3 (1.3 g), block4 (1.4 g), block5 (1.5 g), block6 (1.6 g), block7 (1.7 g), and 2 more have no "density" or "mass", and weigh as water: 14.5 g together.']);
		// The engine holds no table of materials: the field is an error at its place, which says what an object gives.
		const material = await run('material.world.json', { world: 1, objects: [plate(), cube({ material: 'aluminium' })] });
		assert.deepStrictEqual(material.errors?.map(error => error.path), ['objects[1].material']);
		assert.match(material.errors![0].message, /^"material" is no field: BaseHalf holds no table of materials\. An object gives its own figures: its "mass" in grams, or the "density" of what it is made of in grams a cubic centimetre; the "friction" of its surface, where a measurement of such surfaces is known; and its "elastic", where its three figures are known\.$/);
	});

	test('the notes say once the objects that touched with no friction given, and the balls and cylinders that touched where one of the two gave no elastic figures (criterion 79)', async () => {
		const elastic = { modulus: 200, poisson: 0.303, loss: 0.003 };
		/** A ball of 10 mm lying free on the plate. */
		const ball = (more: object = {}) => ({ name: 'ball', moves: 'free', density: 7.8, at: [60, 0, 0.01], ...more, steps: [{ name: 'round', do: 'sphere', center: [0, 0, 10], radius: 10 }] });
		/** A shelf that stands in the air and touches nothing. */
		const shelf = { name: 'shelf', steps: [{ name: 'board', do: 'box', from: [-20, -20, 300], to: [20, 20, 310] }] };
		const friction = 'touched with no "friction" given';
		const rolling = 'a ball or a cylinder is resisted where it and what it touches both give "elastic".';
		// A plate and a ball that give nothing, a cube that gives its friction, and a shelf that touches nothing: the plate and the ball
		// are named, in the file's order, and the ball as what nothing holds back.
		const none = await run('none-given.world.json', { world: 1, objects: [shelf, plate(), cube({ density: 1, friction: 0.4 }), ball()] });
		assert.deepStrictEqual(none.notes, [`plate and ball ${friction}: each surface took a typical 0.5.`, `Nothing resists the rolling of ball: ${rolling}`]);
		// One alone is said so; a ball whose floor gives no elastic figures is still held back by nothing.
		const one = await run('one-given.world.json', { world: 1, objects: [plate(0, { friction: 0.4 }), ball({ elastic })] });
		assert.deepStrictEqual(one.notes, [`ball ${friction}: its surface took a typical 0.5.`, `Nothing resists the rolling of ball: ${rolling}`]);
		// Objects that all give theirs have neither note, and a pair with a friction of its own takes neither surface's.
		const all = await run('all-given.world.json', { world: 1, objects: [shelf, plate(0, { friction: 0.4, elastic }), cube({ density: 1, friction: 0.4 }), ball({ friction: 0.4, elastic })] });
		const pair = await run('pair-given.world.json', { world: 1, objects: [plate(), cube({ density: 1 })], pairs: [{ objects: ['cube', 'plate'], friction: 0.3 }] });
		assert.deepStrictEqual([all.notes, pair.notes], [undefined, undefined]);
		// Eight are named, and the rest counted.
		const blocks = Array.from({ length: 10 }, (_, index) => ({ name: `block${index}`, moves: 'free', density: 1, at: [-90 + index * 20, 0, 0.01], steps: [{ name: 'body', do: 'box', from: [-5, -5, 0], to: [5, 5, 10] }] }));
		const many = await run('many.world.json', { world: 1, objects: [plate(), ...blocks] });
		assert.deepStrictEqual(many.notes, [`plate, block0, block1, block2, block3, block4, block5, block6, and 3 more ${friction}: each surface took a typical 0.5.`]);
	});

	test('a block on a plate, both of 0.65 at rest and 0.42 sliding, holds below the angle whose tangent is 0.65, and slides above it with 0.42 (D197)', async () => {
		// atan(0.65) = 33.0 degrees. Below it the block, let go resting on the plate, stays; above it, it slides down the plate, which
		// falls along its -y as the plate is turned about x, at g (sin a - 0.42 cos a): in 0.4 s from rest, 194.6 mm at 36 degrees and
		// 252.0 mm at 40, on a plate long enough for it.
		const long = (tilt: number) => ({ name: 'plate', rotate: [tilt, 0, 0], friction: { static: 0.65, dynamic: 0.42 }, steps: [{ name: 'slab', do: 'box', from: [-100, -400, -10], to: [100, 100, 0] }] });
		const slid = async (tilt: number) => {
			const report = await run(`slope-${tilt}.world.json`, { world: 1, objects: [long(tilt), cube({ density: 7.8, friction: { static: 0.65, dynamic: 0.42 }, rotate: [tilt, 0, 0], at: [0, 0, 0] })] }, { for: 0.4 });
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
			objects: [plate(0, { friction: 0.4 }), { name: 'pcb', board, at: [0, 0, -200] }, cube({ part: 'pcb.M1', friction: 0.4 })]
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
