/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { mainWindow } from '../../../../../base/browser/window.js';
import { DeferredPromise, timeout } from '../../../../../base/common/async.js';
import { VSBuffer } from '../../../../../base/common/buffer.js';
import { Schemas } from '../../../../../base/common/network.js';
import { URI } from '../../../../../base/common/uri.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { BASEHALF_HOVER_ATTRIBUTE } from '../../../ui/common/basehalfHover.js';
import { baseHalfWorldOpeningDirection, fitBaseHalfWorldLook } from '../../common/basehalfWorldLook.js';
import { createWorldView, deviceText, inView, lidText, WORLD_RESOURCE, worldText } from './basehalfWorldViewHarness.js';

suite('BaseHalf: the world view of Card Detail', () => {
	const store = ensureNoDisposablesAreLeakedInTestSuite();

	const resource = WORLD_RESOURCE;
	const createView = (text: string, lidFile?: string, sameTime = false) => createWorldView(store, text, lidFile, sameTime);

	test('opens on the look of the card\'s picture, and says for agents that the world is shown', async () => {
		const { view, root, stage, scene, engine, told, state } = await createView(worldText('body', [50, 35, 30]));
		await view.open(state);
		assert.strictEqual(root.getAttribute('data-world-state'), 'built');
		assert.deepStrictEqual(engine.builds, [`view:${resource.toString()}`]);
		assert.strictEqual(scene.bodies.length, 1);
		// The world's own light grey for an object that gives no colour.
		assert.deepStrictEqual(scene.bodies[0]!.color, [205, 210, 217]);
		assert.deepStrictEqual(scene.size, { width: 800, height: 600 });
		assert.deepStrictEqual(scene.look, fitBaseHalfWorldLook(baseHalfWorldOpeningDirection(), [scene.bodies[0]!.mesh.positions], { width: 800, height: 600 }));
		assert.deepStrictEqual(scene.colors?.tint.map(part => Math.round(part * 100) / 100), [0.2, 0.53, 1, 0.5]);
		assert.deepStrictEqual(scene.colors?.strongEdge.map(part => Math.round(part * 255)), [31, 111, 224]);
		assert.deepStrictEqual(told.at(-1), { path: 'enclosure.world.json', world: {} });
		assert.strictEqual(stage.getAttribute('aria-label'), 'World enclosure.world.json');
		assert.strictEqual(root.querySelector('[data-testid="world-zoom-value"]')!.textContent, '100%');
		view.focus();
		assert.strictEqual(mainWindow.document.activeElement, stage);
	});

	test('a press and release on a face selects it for agents, and Escape clears it before it closes Card Detail', async () => {
		const { view, root, scene, told, state, press, key, interactions } = await createView(worldText('body', [50, 35, 30]));
		await view.open(state);
		// The middle of the opening view lies on the top of the box: the point told is the one of the top under the press.
		press(400, 300);
		const selected = told.at(-1) as { path: string; world: { object: string; step: string; face: string; point: readonly number[] } };
		assert.deepStrictEqual({ path: selected.path, object: selected.world.object, step: selected.world.step, face: selected.world.face }, { path: 'enclosure.world.json', object: 'shell', step: 'body', face: 'body.+z' });
		const [x, y, z] = selected.world.point;
		const there = inView(scene.look!, [x, y, z]);
		assert.ok(Math.abs(z - 30) < 1e-3 && Math.hypot(there.x - 400, there.y - 300) < 0.02, `point ${selected.world.point} is shown at ${there.x}, ${there.y}`);
		assert.deepStrictEqual([scene.mark?.body, scene.mark?.faces, scene.mark!.lines.length / 6], [0, [5], 4]);
		assert.strictEqual(root.querySelector('[data-testid="world-selected"]')!.textContent, 'shellbody.+z');
		assert.strictEqual(interactions(), 1);

		// Escape clears the selection and goes no further.
		assert.strictEqual(key('Escape').defaultPrevented, true);
		assert.deepStrictEqual(told.at(-1), { path: 'enclosure.world.json', world: {} });
		assert.strictEqual(scene.mark, undefined);
		assert.ok(root.querySelector('[data-testid="world-selected"]')!.classList.contains('hidden'));
		// With nothing selected it is left for Card Detail, which closes.
		assert.strictEqual(key('Escape').defaultPrevented, false);

		// A press on nothing selects the world.
		press(400, 300);
		press(3, 3);
		assert.deepStrictEqual(told.at(-1), { path: 'enclosure.world.json', world: {} });
	});

	test('a drag turns the world and selects nothing, and the zoom keeps its limits', async () => {
		const { view, root, stage, scene, told, state } = await createView(worldText('body', [50, 35, 30]));
		await view.open(state);
		const before = scene.look!;
		const toldBefore = told.length;
		const box = stage.getBoundingClientRect();
		const at = (x: number, y: number) => ({ clientX: box.left + x, clientY: box.top + y, button: 0, pointerId: 78, bubbles: true, cancelable: true });
		stage.dispatchEvent(new PointerEvent('pointerdown', at(400, 300)));
		stage.dispatchEvent(new PointerEvent('pointermove', at(460, 330)));
		stage.dispatchEvent(new PointerEvent('pointerup', at(460, 330)));
		view.zoomBy(1);
		// What changed is drawn once, at the next frame.
		await new Promise<void>(resolve => mainWindow.requestAnimationFrame(() => resolve()));
		const after = scene.look!;
		assert.ok(after.turn < before.turn && after.tilt > before.tilt, 'the look turned with the drag');
		assert.ok(Math.abs(after.scale / before.scale - 1.25) < 1e-9);
		assert.strictEqual(told.length, toldBefore);
		assert.strictEqual(root.querySelector('[data-testid="world-zoom-value"]')!.textContent, '125%');
		// Fit brings the world back to the view from the direction it is seen from.
		view.fit();
		await new Promise<void>(resolve => mainWindow.requestAnimationFrame(() => resolve()));
		assert.deepStrictEqual([scene.look!.turn, scene.look!.tilt], [after.turn, after.tilt]);
		assert.strictEqual(root.querySelector('[data-testid="world-zoom-value"]')!.textContent, '100%');
	});

	test('a change of the file builds again, keeps the look, and keeps a selected face while its name is left', async () => {
		const { view, root, scene, engine, told, state, write, until, press } = await createView(worldText('body', [50, 35, 30]));
		await view.open(state);
		press(400, 300);
		view.zoomBy(2);
		await new Promise<void>(resolve => mainWindow.requestAnimationFrame(() => resolve()));
		const look = scene.look!;

		// A taller box: the same names, other places.
		await write(worldText('body', [50, 35, 44]));
		await until(() => root.getAttribute('data-world-builds') === '2', 'the second build');
		assert.strictEqual(engine.builds.length, 2);
		assert.strictEqual(scene.bodies[0]!.mesh.positions.includes(44), true);
		assert.deepStrictEqual(scene.look, look);
		assert.deepStrictEqual(scene.mark?.faces, [5]);
		assert.strictEqual((told.at(-1) as { world: { face?: string } }).world.face, 'body.+z');

		// The step has another name: no face of the selected name is left.
		await write(worldText('base', [50, 35, 44]));
		await until(() => root.getAttribute('data-world-builds') === '3', 'the third build');
		assert.deepStrictEqual(scene.look, look);
		assert.strictEqual(scene.mark, undefined);
		assert.deepStrictEqual(told.at(-1), { path: 'enclosure.world.json', world: {} });
	});

	test('an error of the file takes the place of the view, and the file put right is shown again from where it was seen', async () => {
		const { view, root, stage, scene, state, write, until } = await createView(worldText('body', [50, 35, 30]));
		await view.open(state);
		view.zoomBy(1);
		await new Promise<void>(resolve => mainWindow.requestAnimationFrame(() => resolve()));
		const look = scene.look!;
		await write('{ "world": 1,\n  "objects": [ { "name": "shell", "steps": [], "colour": "#ffffff" } ]\n}');
		await until(() => root.getAttribute('data-world-state') === 'fileErrors', 'the errors of the file');
		const errors = root.querySelector<HTMLElement>('.basehalf-world-view-file-errors')!;
		assert.ok(!errors.classList.contains('hidden') && stage.classList.contains('hidden'));
		assert.ok(/its file has/.test(errors.textContent ?? ''));
		assert.ok(/line 2/.test(errors.querySelector('.basehalf-world-view-file-error-place')!.textContent ?? ''), errors.textContent ?? '');
		assert.deepStrictEqual(scene.bodies, []);

		await write(worldText('body', [50, 35, 31]));
		await until(() => root.getAttribute('data-world-state') === 'built' && scene.bodies.length === 1, 'the world built again');
		assert.ok(errors.classList.contains('hidden') && !stage.classList.contains('hidden'));
		assert.deepStrictEqual(scene.look, look);
	});

	test('a step that failed is a line of the strip, which selects its object; the engine failing is one line, and the next change tries again', async () => {
		const { view, root, scene, engine, told, state, write, until } = await createView(worldText('body', [50, 35, 30], 'feet'));
		await view.open(state);
		const strip = root.querySelector<HTMLElement>('.basehalf-world-view-problems')!;
		assert.deepStrictEqual([...strip.children].map(line => line.textContent), ['shell: feet: the radius is too large']);
		assert.strictEqual(scene.bodies.length, 1);
		(strip.firstElementChild as HTMLElement).click();
		assert.deepStrictEqual(told.at(-1), { path: 'enclosure.world.json', world: { object: 'shell' } });
		// The edges of the object are drawn stronger, and no face is tinted.
		assert.deepStrictEqual([scene.mark?.faces, scene.mark!.lines.length], [[], scene.bodies[0]!.mesh.edges.length]);

		engine.failure = 'out of memory';
		await write(worldText('body', [50, 35, 33], 'feet'));
		await until(() => /The engine failed/.test(strip.textContent ?? ''), 'the failure of the engine');
		assert.strictEqual(strip.firstElementChild!.textContent, 'The engine failed: out of memory');
		// The world of the last build stays in view.
		assert.strictEqual(scene.bodies.length, 1);
		assert.strictEqual(root.getAttribute('data-world-state'), 'built');

		engine.failure = undefined;
		await write(worldText('body', [50, 35, 36]));
		await until(() => root.getAttribute('data-world-builds') === '2', 'the build after the failure');
		assert.ok(strip.classList.contains('hidden'));
	});

	test('a change told while a build runs, of files that hold what is being built, leaves the build to be shown', async () => {
		const { view, root, scene, engine, state, write, writeLid, until } = await createView(deviceText(), lidText(32), true);
		engine.hold = new DeferredPromise<void>();
		const opened = view.open(state);
		await until(() => engine.builds.length === 1, 'the first build to be asked for');
		// The world file and the lid are written again with what they hold, as the files of a world just made are told once more.
		await write(deviceText());
		await writeLid(lidText(32));
		// Longer than the view waits for more changes before it reads again.
		await timeout(300);
		assert.deepStrictEqual([engine.builds.length, root.getAttribute('data-world-state')], [1, null]);
		void engine.hold.complete();
		await opened;
		await until(() => root.getAttribute('data-world-state') === 'built', 'the world of the build that ran');
		assert.deepStrictEqual([engine.builds.length, scene.bodies.length, root.getAttribute('data-world-builds')], [1, 2, '1']);
	});

	test('a world that names a board gives the engine the board\'s text, draws the board, and follows the board file as it follows a part', async () => {
		const world = JSON.stringify({ world: 1, objects: [{ name: 'tray', steps: [{ name: 'floor', do: 'box', from: [-30, -20, 0], to: [30, 20, 2] }] }, { name: 'pcb', board: 'boards/main.board.json', at: [-23, -15, 3] }] });
		const board = URI.from({ scheme: Schemas.inMemory, path: '/device/boards/main.board.json' });
		const { view, root, scene, engine, state, until, fileService } = await createView(world);
		await fileService.writeFile(board, VSBuffer.fromString('{ "board": 1, "outline": { "rect": [46, 30] } }'));
		await view.open(state);
		const strip = root.querySelector<HTMLElement>('.basehalf-world-view-problems')!;
		assert.deepStrictEqual({
			state: root.getAttribute('data-world-state'),
			// The window read the board as text, by its path from the world's folder: the engine reads it as a board.
			boards: [...engine.wanted[0].boards ?? []],
			bodies: scene.bodies.map(body => !!body),
			wide: scene.bodies[1]!.mesh.positions.includes(23),
			strip: strip.classList.contains('hidden')
		}, {
			state: 'built',
			boards: [['/device/boards/main.board.json', '{ "board": 1, "outline": { "rect": [46, 30] } }']],
			bodies: [true, true],
			wide: true,
			strip: true
		});
		view.zoomBy(2);
		await new Promise<void>(resolve => mainWindow.requestAnimationFrame(() => resolve()));
		const look = scene.look!;

		// An agent makes the board wider: the world file is as it was, and the world is built again from where it is seen.
		await fileService.writeFile(board, VSBuffer.fromString('{ "board": 1, "outline": { "rect": [50, 30] } }'));
		await until(() => root.getAttribute('data-world-builds') === '2', 'the build after the board changed');
		assert.deepStrictEqual([scene.bodies[1]!.mesh.positions.includes(27), scene.look], [true, look]);

		// The board file goes: the board alone is not built, and the strip says why.
		await fileService.del(board);
		await until(() => root.getAttribute('data-world-builds') === '3', 'the build after the board went');
		assert.deepStrictEqual({ lines: [...strip.children].map(line => line.textContent), bodies: scene.bodies.map(body => !!body) }, {
			lines: ['pcb: The file boards/main.board.json is not there or cannot be read.'],
			bodies: [true, false]
		});
	});

	test('a world follows the files that share sizes with it, with a part, and with a board: a change, a going, and an appearing each build again', async () => {
		const at = (path: string) => URI.from({ scheme: Schemas.inMemory, path: `/device/${path}` });
		const sizes = (width: number) => `{ "world": 1, "parameters": { "board_w": ${width} }, "objects": [] }`;
		// The product takes the width of its base from the file of sizes; its tray, in a folder of its own, and its board take theirs from the same file.
		const product = '{ "world": 1,\n "shared": ["sizes.world.json"], "objects": [ { "name": "base", "steps": [ { "name": "plate", "do": "box", "from": [0, 0, -2], "to": ["board_w", 30, 0] } ] }, { "name": "tray", "file": "parts/tray.world.json" }, { "name": "pcb", "board": "main.board.json", "at": [0, 0, 4] } ] }';
		const tray = '{ "world": 1, "shared": ["../sizes.world.json"], "objects": [ { "name": "tray", "steps": [ { "name": "floor", "do": "box", "from": [0, 0, 0], "to": ["board_w + 2", 30, 2] } ] } ] }';
		const board = '{ "board": 1, "shared": ["sizes.world.json"], "outline": { "rect": ["board_w", 30] }, "parts": [], "nets": [] }';
		const { view, root, scene, engine, state, fileService, until } = await createView(product);
		await fileService.writeFile(at('sizes.world.json'), VSBuffer.fromString(sizes(46)));
		await fileService.writeFile(at('parts/tray.world.json'), VSBuffer.fromString(tray));
		await fileService.writeFile(at('main.board.json'), VSBuffer.fromString(board));
		await view.open(state);
		/** The widths the engine was given last: of the base, of the tray as its file was read, and the size the board was given to be read with. */
		const widths = () => {
			const wanted = engine.wanted.at(-1)!;
			const plate = engine.worlds.at(-1)!.objects[0].steps[0];
			const floor = wanted.used?.files.get('/device/parts/tray.world.json')?.world?.objects[0].steps[0];
			return {
				base: plate.do === 'box' ? plate.to[0] : undefined,
				tray: floor?.do === 'box' ? floor.to[0] : wanted.used?.files.get('/device/parts/tray.world.json')?.problem,
				board: [...wanted.boardShared?.get('/device/main.board.json')?.texts ?? []]
			};
		};
		assert.deepStrictEqual({ state: root.getAttribute('data-world-state'), widths: widths(), bodies: scene.bodies.length }, {
			state: 'built',
			// The board is read by the engine, which is given the file of sizes as the window read it, named from the world's folder.
			widths: { base: 46, tray: 48, board: [['sizes.world.json', sizes(46)]] },
			bodies: 3
		});
		view.zoomBy(1);
		await new Promise<void>(resolve => mainWindow.requestAnimationFrame(() => resolve()));
		const look = scene.look!;

		// The size is changed in the one file: no file that names it changed, and the world is built again with all three wider.
		await fileService.writeFile(at('sizes.world.json'), VSBuffer.fromString(sizes(52)));
		await until(() => root.getAttribute('data-world-builds') === '2', 'the build after the size changed');
		assert.deepStrictEqual({ widths: widths(), look: scene.look }, { widths: { base: 52, tray: 54, board: [['sizes.world.json', sizes(52)]] }, look });

		// The file of sizes goes: the world is refused at the place that names it, and the look is kept for when it is back.
		await fileService.del(at('sizes.world.json'));
		await until(() => root.getAttribute('data-world-state') === 'fileErrors', 'the world without its sizes');
		const errors = root.querySelector<HTMLElement>('.basehalf-world-view-file-errors')!;
		assert.deepStrictEqual([errors.querySelector('.basehalf-world-view-file-error-message')?.textContent, /shared\[0\]/.test(errors.textContent ?? ''), /line 2/.test(errors.textContent ?? '')], ['"sizes.world.json" is not there or cannot be read.', true, true]);

		// It appears again: the world is built, with nothing else written.
		await fileService.writeFile(at('sizes.world.json'), VSBuffer.fromString(sizes(60)));
		await until(() => root.getAttribute('data-world-state') === 'built' && scene.bodies.length === 3, 'the world with its sizes back');
		assert.deepStrictEqual({ widths: widths(), look: scene.look }, { widths: { base: 60, tray: 62, board: [['sizes.world.json', sizes(60)]] }, look });

		// The file of sizes is renamed away by this window: the world follows that too.
		await fileService.move(at('sizes.world.json'), at('old-sizes.world.json'));
		await until(() => root.getAttribute('data-world-state') === 'fileErrors', 'the world after its sizes were renamed');
	});

	test('a world that uses another file builds with it, and a change of that file builds again and keeps the look', async () => {
		const { view, root, scene, engine, state, writeLid, deleteLid, until } = await createView(deviceText(), lidText(32));
		await view.open(state);
		assert.strictEqual(root.getAttribute('data-world-state'), 'built');
		// The engine is given the lid as it was read, by its path, and is asked which objects share space.
		const given = engine.wanted[0];
		assert.deepStrictEqual({
			bodies: scene.bodies.length,
			path: given.used?.path,
			files: [...given.used!.files].map(([path, file]) => [path, file.world?.objects[0].name]),
			checks: given.checks,
			meshes: given.meshes
		}, { bodies: 2, path: '/device/enclosure.world.json', files: [['/device/parts/lid.world.json', 'lid']], checks: true, meshes: true });
		view.zoomBy(2);
		await new Promise<void>(resolve => mainWindow.requestAnimationFrame(() => resolve()));
		const look = scene.look!;
		const strip = root.querySelector<HTMLElement>('.basehalf-world-view-problems')!;

		// A thicker lid: the world file is as it was, and the world is built again from where it is seen.
		await writeLid(lidText(36));
		await until(() => root.getAttribute('data-world-builds') === '2', 'the build after the lid changed');
		assert.strictEqual(scene.bodies[1]!.mesh.positions.includes(36), true);
		assert.deepStrictEqual(scene.look, look);
		assert.ok(strip.classList.contains('hidden'));

		// The lid's file goes: the lid alone is not built, and the strip says why in the engine's words.
		await deleteLid();
		await until(() => root.getAttribute('data-world-builds') === '3', 'the build after the lid went');
		assert.deepStrictEqual({ lines: [...strip.children].map(line => line.textContent), bodies: scene.bodies.map(body => !!body), look: scene.look }, {
			lines: ['lid: The file parts/lid.world.json is not there or cannot be read.'],
			bodies: [true, false],
			look
		});

		// It appears again: the view followed the file while it was not there.
		await writeLid(lidText(33));
		await until(() => root.getAttribute('data-world-builds') === '4', 'the build after the lid came back');
		assert.deepStrictEqual({ strip: strip.classList.contains('hidden'), bodies: scene.bodies.length, top: scene.bodies[1]!.mesh.positions.includes(33), look: scene.look, builds: engine.builds.length }, {
			strip: true, bodies: 2, top: true, look, builds: 4
		});
	});

	test('a face of an object taken from another file is told to agents with that file, and the hover of its names adds it', async () => {
		const { view, root, told, state, press, writeLid, until } = await createView(deviceText(), lidText(32));
		await view.open(state);
		const names = root.querySelector<HTMLElement>('[data-testid="world-selected"]')!;
		// The middle of the opening view lies on the top of the lid.
		press(400, 300);
		const selected = told.at(-1) as { path: string; world: { object: string; file?: string; step: string; face: string; point: readonly number[] } };
		assert.deepStrictEqual({ path: selected.path, keys: Object.keys(selected.world), object: selected.world.object, file: selected.world.file, step: selected.world.step, face: selected.world.face, height: Math.round(selected.world.point[2] * 1000) / 1000 }, {
			path: 'enclosure.world.json',
			// The file is written after the object, whose steps it holds.
			keys: ['object', 'file', 'step', 'face', 'point'],
			object: 'lid',
			file: 'parts/lid.world.json',
			step: 'plate',
			face: 'plate.+z',
			height: 32
		});
		assert.deepStrictEqual({ shown: names.textContent, hover: names.getAttribute(BASEHALF_HOVER_ATTRIBUTE), label: names.getAttribute('aria-label'), title: names.hasAttribute('title') }, {
			shown: 'lidplate.+z',
			hover: 'lid: plate.+z, from parts/lid.world.json',
			label: 'lid: plate.+z, from parts/lid.world.json',
			title: false
		});

		// The face stays selected through a build of the changed lid, by its name.
		await writeLid(lidText(31));
		await until(() => root.getAttribute('data-world-builds') === '2', 'the build after the lid changed');
		assert.deepStrictEqual((told.at(-1) as typeof selected).world.file, 'parts/lid.world.json');
		assert.strictEqual(names.getAttribute(BASEHALF_HOVER_ATTRIBUTE), 'lid: plate.+z, from parts/lid.world.json');
	});

	test('a face of an object with steps of its own names no file, and its names have no hover', async () => {
		const { view, root, told, state, press } = await createView(worldText('body', [50, 35, 30]));
		await view.open(state);
		press(400, 300);
		const names = root.querySelector<HTMLElement>('[data-testid="world-selected"]')!;
		assert.deepStrictEqual({ keys: Object.keys((told.at(-1) as { world: object }).world), hover: names.getAttribute(BASEHALF_HOVER_ATTRIBUTE), label: names.getAttribute('aria-label') }, {
			keys: ['object', 'step', 'face', 'point'],
			hover: null,
			label: 'shell: body.+z'
		});
	});

	test('two objects that share space are a line of the strip that selects the first, and the space they share is drawn as a problem', async () => {
		// The lid sits 2 mm down in the shell: they share 100 x 70 x 2.
		const { view, root, scene, engine, told, state, write, until } = await createView(deviceText([0, 0, -2]), lidText(32));
		await view.open(state);
		const strip = root.querySelector<HTMLElement>('.basehalf-world-view-problems')!;
		assert.deepStrictEqual({ lines: [...strip.children].map(line => line.textContent), shared: root.getAttribute('data-world-shared'), state: root.getAttribute('data-world-state') }, {
			lines: ['shell and lid share 14000 cubic mm'],
			shared: '1',
			state: 'built'
		});
		// The meshes and the checks are asked for together, so the mesh of the shared space comes with the pair.
		assert.deepStrictEqual([engine.wanted[0].meshes, engine.wanted[0].checks], [true, true]);
		// The space itself is drawn, from 28 to 30 over the whole shell, and the bodies keep their own colours.
		assert.strictEqual(scene.sharedSpaces.length, 1);
		const heights = [...scene.sharedSpaces[0].positions].filter((_, index) => index % 3 === 2);
		assert.deepStrictEqual([Math.min(...heights), Math.max(...heights)], [28, 30]);
		assert.deepStrictEqual(scene.bodies.map(body => body?.color), [[205, 210, 217], [205, 210, 217]]);
		// The colour of the words that say so in the strip.
		assert.deepStrictEqual(scene.colors?.problem.map(part => Math.round(part * 255)), [248, 81, 73]);
		(strip.firstElementChild as HTMLElement).click();
		assert.deepStrictEqual(told.at(-1), { path: 'enclosure.world.json', world: { object: 'shell' } });
		assert.deepStrictEqual([scene.mark?.body, scene.mark?.faces], [0, []]);

		// Moved up so that it lies on the shell, the two only touch: no line, and nothing is drawn as a problem.
		await write(deviceText([0, 0, 0]));
		await until(() => root.getAttribute('data-world-builds') === '2', 'the build after the lid moved');
		assert.deepStrictEqual({ strip: strip.classList.contains('hidden'), shared: scene.sharedSpaces.length, said: root.getAttribute('data-world-shared') }, { strip: true, shared: 0, said: '0' });
	});

	test('a world with no object says so, and closing the view gives back what it held', async () => {
		const { view, root, scene, engine, state } = await createView('{ "world": 1, "objects": [] }');
		await view.open(state);
		assert.strictEqual(root.getAttribute('data-world-state'), 'empty');
		assert.strictEqual(root.querySelector('.basehalf-world-view-notice')!.textContent, 'This world has no objects.');
		view.dispose();
		assert.strictEqual(scene.disposed, true);
		// The bodies of the view, and those of the check of its joints, are let go.
		assert.deepStrictEqual(engine.forgotten, [`view:${resource.toString()}`, `check:view:${resource.toString()}`]);
		assert.strictEqual(root.isConnected, false);
	});
});
