/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { mainWindow } from '../../../../../base/browser/window.js';
import { timeout } from '../../../../../base/common/async.js';
import { VSBuffer } from '../../../../../base/common/buffer.js';
import { Schemas } from '../../../../../base/common/network.js';
import { URI } from '../../../../../base/common/uri.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { IBaseHalfWorld, IBaseHalfWorldBoxStep } from '../../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { IBaseHalfWorldBuiltObjectData } from '../../../../../platform/basehalfWorlds/common/basehalfWorldWorkerProtocol.js';
import { boxMesh } from '../../../../../platform/basehalfWorlds/test/common/basehalfWorldTestMeshes.js';
import { IConfigurationService } from '../../../../../platform/configuration/common/configuration.js';
import { TestConfigurationService } from '../../../../../platform/configuration/test/common/testConfigurationService.js';
import { IContextKeyService } from '../../../../../platform/contextkey/common/contextkey.js';
import { FileService } from '../../../../../platform/files/common/fileService.js';
import { IFileService } from '../../../../../platform/files/common/files.js';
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
import { BASEHALF_WORLD_SELECTED_EDGE, BASEHALF_WORLD_SELECTED_FACE } from '../../../ui/common/basehalfColors.js';
import { IBaseHalfWorldBuilt, IBaseHalfWorldEngineService } from '../../browser/basehalfWorldEngineService.js';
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
	setMark(mark: IBaseHalfWorldSceneMark | undefined): void { this.mark = mark; }
	setColors(colors: IBaseHalfWorldSceneColors): void { this.colors = colors; }
	setSize(size: IBaseHalfWorldViewSize): void { this.size = size; }
	draw(look: IBaseHalfWorldLook): void { this.looks.push(look); }
	dispose(): void { this.disposed = true; this.element.remove(); }
	get look(): IBaseHalfWorldLook | undefined { return this.looks.at(-1); }
}

/** Builds each object as the box of its first step, with the six faces of that step. */
class TestEngine implements IBaseHalfWorldEngineService {
	declare readonly _serviceBrand: undefined;
	builds: string[] = [];
	forgotten: string[] = [];
	failure: string | undefined;
	async build(key: string, world: IBaseHalfWorld): Promise<IBaseHalfWorldBuilt | undefined> {
		this.builds.push(key);
		if (this.failure !== undefined) {
			throw new Error(this.failure);
		}
		const objects: IBaseHalfWorldBuiltObjectData[] = world.objects.map(object => {
			const box = object.steps[0] as IBaseHalfWorldBoxStep;
			return {
				name: object.name,
				color: object.color,
				from: undefined,
				error: undefined,
				steps: object.steps.map((step, index) => index === 0 ? { name: step.name, state: 'built' as const } : { name: step.name, state: 'failed' as const, error: 'the radius is too large' }),
				faces: ['-x', '+x', '-y', '+y', '-z', '+z'].map(face => `${box.name}.${face}`),
				bounds: { min: box.from, max: box.to, closed: true },
				mesh: boxMesh(box.from, box.to)
			};
		});
		return { ok: true, objects, picture: undefined, took: 1 };
	}
	forget(key: string): void { this.forgotten.push(key); }
}

const worldText = (step: string, to: readonly number[], more = ''): string => JSON.stringify({
	world: 1,
	objects: [{ name: 'shell', steps: [{ name: step, do: 'box', from: [-50, -35, 0], to }, ...(more ? [{ name: more, do: 'fillet', edges: { along: 'z' }, radius: 80 }] : [])] }]
});

suite('BaseHalf: the world view of Card Detail', () => {
	const store = ensureNoDisposablesAreLeakedInTestSuite();

	const resource = URI.from({ scheme: Schemas.inMemory, path: '/device/enclosure.world.json' });

	async function createView(text: string) {
		const fileService = store.add(new FileService(new NullLogService()));
		store.add(fileService.registerProvider(Schemas.inMemory, store.add(new InMemoryFileSystemProvider())));
		await fileService.writeFile(resource, VSBuffer.fromString(text));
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
		instantiationService.stub(IThemeService, new TestThemeService(new TestColorTheme({ [BASEHALF_WORLD_SELECTED_FACE]: '#3388ff80', [BASEHALF_WORLD_SELECTED_EDGE]: '#1f6fe0' })));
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
		return { view, root, stage, scene, engine, told, state, write, until, press, key, interactions: () => interactions };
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
