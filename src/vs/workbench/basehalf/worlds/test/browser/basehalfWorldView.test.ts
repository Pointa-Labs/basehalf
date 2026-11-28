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
import { IBaseHalfWorldInterference } from '../../../../../platform/basehalfWorlds/common/basehalfWorldBuilder.js';
import { baseHalfWorldUsedPath } from '../../../../../platform/basehalfWorlds/common/basehalfWorldFiles.js';
import { BaseHalfWorldVec3, IBaseHalfWorld, IBaseHalfWorldBoxStep } from '../../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { IBaseHalfWorldBuiltObjectData } from '../../../../../platform/basehalfWorlds/common/basehalfWorldWorkerProtocol.js';
import { boxMesh } from '../../../../../platform/basehalfWorlds/test/common/basehalfWorldTestMeshes.js';
import { IConfigurationService } from '../../../../../platform/configuration/common/configuration.js';
import { TestConfigurationService } from '../../../../../platform/configuration/test/common/testConfigurationService.js';
import { IContextKeyService } from '../../../../../platform/contextkey/common/contextkey.js';
import { FileService } from '../../../../../platform/files/common/fileService.js';
import { IFileContent, IFileService, IReadFileOptions } from '../../../../../platform/files/common/files.js';
import { InMemoryFileSystemProvider } from '../../../../../platform/files/common/inMemoryFilesystemProvider.js';
import { TestInstantiationService } from '../../../../../platform/instantiation/test/common/instantiationServiceMock.js';
import { IKeybindingService } from '../../../../../platform/keybinding/common/keybinding.js';
import { MockContextKeyService, MockKeybindingService } from '../../../../../platform/keybinding/test/common/mockKeybindingService.js';
import { ILogService, NullLogService } from '../../../../../platform/log/common/log.js';
import { IThemeService } from '../../../../../platform/theme/common/themeService.js';
import { TestColorTheme, TestThemeService } from '../../../../../platform/theme/test/common/testThemeService.js';
import { BaseHalfAgentSelectionDetail } from '../../../agentArea/common/basehalfAgentSelection.js';
import { IBaseHalfCardDetailHost } from '../../../cardDetail/browser/basehalfCardDetailSurface.js';
import { IBaseHalfCardDetailState } from '../../../navigation/common/basehalfCanvasNavigation.js';
import { BASEHALF_CARD_WARNING, BASEHALF_WORLD_SELECTED_EDGE, BASEHALF_WORLD_SELECTED_FACE } from '../../../ui/common/basehalfColors.js';
import { BASEHALF_HOVER_ATTRIBUTE } from '../../../ui/common/basehalfHover.js';
import { IBaseHalfWorldBuilt, IBaseHalfWorldEngineService, IBaseHalfWorldWanted } from '../../browser/basehalfWorldEngineService.js';
import { BaseHalfWorldView } from '../../browser/basehalfWorldView.js';
import { IBaseHalfWorldSceneBody, IBaseHalfWorldSceneColors, IBaseHalfWorldSceneMark, IBaseHalfWorldViewScene } from '../../browser/basehalfWorldViewScene.js';
import { baseHalfWorldOpeningDirection, fitBaseHalfWorldLook, IBaseHalfWorldLook, IBaseHalfWorldViewSize } from '../../common/basehalfWorldLook.js';

/** What draws the world, without a graphics context: it keeps what it was told. */
class TestScene implements IBaseHalfWorldViewScene {
	readonly element = mainWindow.document.createElement('canvas');
	bodies: readonly (IBaseHalfWorldSceneBody | undefined)[] = [];
	mark: IBaseHalfWorldSceneMark | undefined;
	colors: IBaseHalfWorldSceneColors | undefined;
	size: IBaseHalfWorldViewSize | undefined;
	looks: IBaseHalfWorldLook[] = [];
	bodiesSet = 0;
	disposed = false;
	setBodies(bodies: readonly (IBaseHalfWorldSceneBody | undefined)[]): void { this.bodies = bodies; this.bodiesSet++; }
	problemBodies: readonly number[] = [];
	setMark(mark: IBaseHalfWorldSceneMark | undefined): void { this.mark = mark; }
	setProblemBodies(bodies: readonly number[]): void { this.problemBodies = bodies; }
	setColors(colors: IBaseHalfWorldSceneColors): void { this.colors = colors; }
	setSize(size: IBaseHalfWorldViewSize): void { this.size = size; }
	draw(look: IBaseHalfWorldLook): void { this.looks.push(look); }
	dispose(): void { this.disposed = true; this.element.remove(); }
	get look(): IBaseHalfWorldLook | undefined { return this.looks.at(-1); }
}

/**
 * Builds each object as the box of its first step, with the six faces of that
 * step, where the object stands. An object of another file is the first
 * object of that file as it was given with the world, and two boxes that
 * overlap share the space of their overlap.
 */
class TestEngine implements IBaseHalfWorldEngineService {
	declare readonly _serviceBrand: undefined;
	builds: string[] = [];
	wanted: IBaseHalfWorldWanted[] = [];
	forgotten: string[] = [];
	failure: string | undefined;
	/** While set, a build does not answer before it is completed. */
	hold: DeferredPromise<void> | undefined;
	async build(key: string, world: IBaseHalfWorld, wanted: IBaseHalfWorldWanted): Promise<IBaseHalfWorldBuilt | undefined> {
		this.builds.push(key);
		this.wanted.push(wanted);
		await this.hold?.p;
		if (this.failure !== undefined) {
			throw new Error(this.failure);
		}
		const objects: IBaseHalfWorldBuiltObjectData[] = world.objects.map(object => {
			let steps = object.steps;
			let from: IBaseHalfWorldBuiltObjectData['from'];
			if (object.source) {
				const file = baseHalfWorldUsedPath(wanted.used?.path ?? '', object.source.file);
				const found = wanted.used?.files.get(file);
				if (!found?.world) {
					return { name: object.name, color: object.color, from: undefined, error: `The file ${object.source.file} ${found?.problem ?? 'is not there or cannot be read'}.`, steps: [], faces: [], bounds: undefined, mesh: undefined };
				}
				steps = found.world.objects[0].steps;
				from = { file, object: found.world.objects[0].name };
			}
			const box = steps[0] as IBaseHalfWorldBoxStep;
			const moved = (corner: BaseHalfWorldVec3): BaseHalfWorldVec3 => [corner[0] + object.at[0], corner[1] + object.at[1], corner[2] + object.at[2]];
			return {
				name: object.name,
				color: object.color,
				from,
				error: undefined,
				steps: steps.map((step, index) => index === 0 ? { name: step.name, state: 'built' as const } : { name: step.name, state: 'failed' as const, error: 'the radius is too large' }),
				faces: ['-x', '+x', '-y', '+y', '-z', '+z'].map(face => `${box.name}.${face}`),
				bounds: { min: moved(box.from), max: moved(box.to), closed: true, pieces: 1 },
				mesh: boxMesh(moved(box.from), moved(box.to))
			};
		});
		const interferences: IBaseHalfWorldInterference[] = [];
		if (wanted.checks) {
			objects.forEach((a, index) => objects.slice(index + 1).forEach(b => {
				const volume = a.bounds && b.bounds ? [0, 1, 2].reduce((shared, axis) => shared * Math.max(0, Math.min(a.bounds!.max[axis], b.bounds!.max[axis]) - Math.max(a.bounds!.min[axis], b.bounds!.min[axis])), 1) : 0;
				if (volume > 0) {
					interferences.push({ a: a.name, b: b.name, volume });
				}
			}));
		}
		return { ok: interferences.length === 0, objects, interferences, picture: undefined, took: 1 };
	}
	forget(key: string): void { this.forgotten.push(key); }
}

/** A world of a shell with steps of its own and a lid that is the object of the file of the lid. */
const deviceText = (lidAt: readonly number[] = [0, 0, 0]): string => JSON.stringify({
	world: 1,
	objects: [
		{ name: 'shell', steps: [{ name: 'body', do: 'box', from: [-50, -35, 0], to: [50, 35, 30] }] },
		{ name: 'lid', file: 'parts/lid.world.json', at: lidAt }
	]
});

/** The file of the lid: a plate that lies on the shell, from 30 up to a height. */
const lidText = (top = 32): string => JSON.stringify({ world: 1, objects: [{ name: 'lid', steps: [{ name: 'plate', do: 'box', from: [-50, -35, 30], to: [50, 35, top] }] }] });

/** A file service whose files keep the time they were first written at: writing what a file holds leaves its version as it was. */
class SameTimeFileService extends FileService {
	override async readFile(resource: URI, options?: IReadFileOptions): Promise<IFileContent> {
		return { ...await super.readFile(resource, options), mtime: 1 };
	}
}

const worldText = (step: string, to: readonly number[], more = ''): string => JSON.stringify({
	world: 1,
	objects: [{ name: 'shell', steps: [{ name: step, do: 'box', from: [-50, -35, 0], to }, ...(more ? [{ name: more, do: 'fillet', edges: { along: 'z' }, radius: 80 }] : [])] }]
});

suite('BaseHalf: the world view of Card Detail', () => {
	const store = ensureNoDisposablesAreLeakedInTestSuite();

	const resource = URI.from({ scheme: Schemas.inMemory, path: '/device/enclosure.world.json' });
	const lid = URI.from({ scheme: Schemas.inMemory, path: '/device/parts/lid.world.json' });

	async function createView(text: string, lidFile?: string, sameTime = false) {
		const fileService = store.add(sameTime ? new SameTimeFileService(new NullLogService()) : new FileService(new NullLogService()));
		store.add(fileService.registerProvider(Schemas.inMemory, store.add(new InMemoryFileSystemProvider())));
		await fileService.writeFile(resource, VSBuffer.fromString(text));
		if (lidFile !== undefined) {
			await fileService.writeFile(lid, VSBuffer.fromString(lidFile));
		}
		const engine = new TestEngine();
		const scene = new TestScene();
		const told: (BaseHalfAgentSelectionDetail | undefined)[] = [];
		let interactions = 0;
		const host = {
			setSaveStatus: () => undefined,
			setSelectionForAgents: selected => told.push(selected),
			noteUserInteraction: () => interactions++
		} as Partial<IBaseHalfCardDetailHost> as IBaseHalfCardDetailHost;
		const instantiationService = store.add(new TestInstantiationService());
		instantiationService.stub(IFileService, fileService);
		instantiationService.stub(IBaseHalfWorldEngineService, engine);
		// The theme's values stand in for the registered colours of a selected face and its lines.
		instantiationService.stub(IThemeService, new TestThemeService(new TestColorTheme({ [BASEHALF_WORLD_SELECTED_FACE]: '#3388ff80', [BASEHALF_WORLD_SELECTED_EDGE]: '#1f6fe0', [BASEHALF_CARD_WARNING]: '#cca700' })));
		instantiationService.stub(IConfigurationService, new TestConfigurationService());
		instantiationService.stub(IContextKeyService, store.add(new MockContextKeyService()));
		instantiationService.stub(IKeybindingService, new MockKeybindingService());
		instantiationService.stub(ILogService, new NullLogService());
		const container = mainWindow.document.createElement('div');
		container.style.cssText = 'position: fixed; left: 0; top: 0; width: 800px; height: 600px;';
		mainWindow.document.body.appendChild(container);
		store.add({ dispose: () => container.remove() });
		const view = store.add(instantiationService.createInstance(BaseHalfWorldView, container, host, async () => scene));
		const root = container.querySelector<HTMLElement>('.basehalf-world-view')!;
		const stage = container.querySelector<HTMLElement>('.basehalf-world-view-stage')!;
		// The tests load no stylesheet: the view and the world fill their room as the stylesheet makes them.
		root.style.cssText = stage.style.cssText = scene.element.style.cssText = 'position: absolute; inset: 0; width: 100%; height: 100%;';
		const state: IBaseHalfCardDetailState = { workspaceFolder: URI.from({ scheme: Schemas.inMemory, path: '/device' }), resource, relativePath: 'enclosure.world.json', source: 'explorer', projection: 'world' };
		const write = (next: string) => fileService.writeFile(resource, VSBuffer.fromString(next));
		const writeLid = (next: string) => fileService.writeFile(lid, VSBuffer.fromString(next));
		const deleteLid = () => fileService.del(lid);
		/** Waits until the view says so, as a change of the file reaches it after a moment. */
		const until = async (condition: () => boolean, what: string): Promise<void> => {
			for (let waited = 0; !condition(); waited += 10) {
				assert.ok(waited < 3000, `the view never showed ${what}`);
				await timeout(10);
			}
		};
		const press = (x: number, y: number): void => {
			const box = stage.getBoundingClientRect();
			const at = { clientX: box.left + x, clientY: box.top + y, button: 0, pointerId: 77, bubbles: true, cancelable: true };
			stage.dispatchEvent(new PointerEvent('pointerdown', at));
			stage.dispatchEvent(new PointerEvent('pointerup', at));
		};
		const key = (name: string): KeyboardEvent => {
			const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
			stage.dispatchEvent(event);
			return event;
		};
		return { view, root, stage, scene, engine, told, state, write, writeLid, deleteLid, until, press, key, interactions: () => interactions };
	}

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
		// The middle of the opening view lies on the top of the box.
		press(400, 300);
		const selected = told.at(-1) as { path: string; world: { object: string; step: string; face: string; point: readonly number[] } };
		assert.deepStrictEqual({ path: selected.path, object: selected.world.object, step: selected.world.step, face: selected.world.face }, { path: 'enclosure.world.json', object: 'shell', step: 'body', face: 'body.+z' });
		selected.world.point.forEach((value, index) => assert.ok(Math.abs(value - [15, -15, 30][index]) < 1e-3, `point ${selected.world.point}`));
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

	test('two objects that share space are a line of the strip that selects the first, and the edges of both are drawn as a problem', async () => {
		// The lid sits 2 mm down in the shell: they share 100 x 70 x 2.
		const { view, root, scene, told, state, write, until } = await createView(deviceText([0, 0, -2]), lidText(32));
		await view.open(state);
		const strip = root.querySelector<HTMLElement>('.basehalf-world-view-problems')!;
		assert.deepStrictEqual({ lines: [...strip.children].map(line => line.textContent), problem: scene.problemBodies, state: root.getAttribute('data-world-state') }, {
			lines: ['shell and lid share 14000 cubic mm'],
			problem: [0, 1],
			state: 'built'
		});
		// The colour the app has for a warning, as the mark on the world's card.
		assert.deepStrictEqual(scene.colors?.problemEdge.map(part => Math.round(part * 255)), [204, 167, 0]);
		(strip.firstElementChild as HTMLElement).click();
		assert.deepStrictEqual(told.at(-1), { path: 'enclosure.world.json', world: { object: 'shell' } });
		assert.deepStrictEqual([scene.mark?.body, scene.mark?.faces], [0, []]);

		// Moved up so that it lies on the shell, the two only touch: no line, and no edge is a problem.
		await write(deviceText([0, 0, 0]));
		await until(() => root.getAttribute('data-world-builds') === '2', 'the build after the lid moved');
		assert.deepStrictEqual({ strip: strip.classList.contains('hidden'), problem: scene.problemBodies }, { strip: true, problem: [] });
	});

	test('a world with no object says so, and closing the view gives back what it held', async () => {
		const { view, root, scene, engine, state } = await createView('{ "world": 1, "objects": [] }');
		await view.open(state);
		assert.strictEqual(root.getAttribute('data-world-state'), 'empty');
		assert.strictEqual(root.querySelector('.basehalf-world-view-notice')!.textContent, 'This world has no objects.');
		view.dispose();
		assert.strictEqual(scene.disposed, true);
		assert.deepStrictEqual(engine.forgotten, [`view:${resource.toString()}`]);
		assert.strictEqual(root.isConnected, false);
	});
});
