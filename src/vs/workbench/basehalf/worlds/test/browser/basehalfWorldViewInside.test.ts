/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { mainWindow } from '../../../../../base/browser/window.js';
import { DeferredPromise, timeout } from '../../../../../base/common/async.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { BaseHalfWorldVec3 } from '../../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { applyBaseHalfWorldMatrix } from '../../common/basehalfWorldJoints.js';
import { baseHalfWorldOpeningDirection, fitBaseHalfWorldLook } from '../../common/basehalfWorldLook.js';
import { createWorldView, inView, VIEW_SIZE, WORLD_RESOURCE } from './basehalfWorldViewHarness.js';

/**
 * A box and a lid on it that a joint lifts, from 10 below where it rests to 40 above: below, the lid stands in the
 * box. The file is left as a person leaves it, so that a byte that changes shows.
 */
const LIFTED = `{
	// A lid that lifts.
	"world": 1,
	"parameters": { "lift": { "value": 0, "range": [-10, 40] }, "wall": 2 },
	"objects": [
		{ "name": "base", "steps": [{ "name": "body", "do": "box", "from": [-50, -35, 0], "to": [50, 35, 30] }] },
		{ "name": "lid", "at": [0, 0, "lift"], "steps": [{ "name": "plate", "do": "box", "from": [-50, -35, 30], "to": [50, 35, 32] }] }
	]
}
`;

/** The next frame of the window, in which a pose of the joints is shown. */
const frame = () => new Promise(resolve => mainWindow.requestAnimationFrame(resolve));

suite('BaseHalf: looking inside a world and moving its joints in its view (D181)', () => {
	const store = ensureNoDisposablesAreLeakedInTestSuite();

	async function open(text = LIFTED, panel: 'beside' | 'over' = 'beside') {
		const harness = await createWorldView(store, text, undefined, false, panel);
		await harness.view.open(harness.state);
		const slider = () => harness.root.querySelector<HTMLElement>('[data-testid="world-joint-slider"]')!;
		const button = (testId: string) => harness.root.querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`)!;
		/** Moves the joint as the keys of its slider move it, and waits for the frame its pose is shown in. */
		const slide = async (key: string) => {
			slider().focus();
			harness.key(key, {}, slider());
			await harness.until(() => !!harness.root.getAttribute('data-world-preview') || key === 'Home' && harness.root.getAttribute('data-world-preview') === null, 'the joint moved');
			await frame();
		};
		const lift = () => harness.scene.moves[1] ? applyBaseHalfWorldMatrix(harness.scene.moves[1], [0, 0, 0])[2] : 0;
		const found = () => [...harness.root.querySelectorAll<HTMLElement>('[data-testid="world-joint-found"] > *')].map(line => line.textContent);
		const objectButton = (object: string, kind: 'hide' | 'through') => harness.root.querySelector<HTMLButtonElement>(`.basehalf-world-view-object-row[data-object="${object}"] [data-testid="world-object-${kind}"]`)!;
		const strip = () => [...harness.root.querySelectorAll('.basehalf-world-view-problem')].map(line => line.textContent);
		return { ...harness, slider, button, slide, lift, found, objectButton, strip };
	}

	test('a joint moved by its slider is shown at its value by its placement alone, and no file changes; Write writes it as one step, and Reset and Escape put it back', async () => {
		const { root, scene, engine, slide, lift, read, button, steps, key, until, press, told, slider, view, handleAt } = await open();
		assert.deepStrictEqual([engine.builds.length, slider().getAttribute('aria-valuemin'), slider().getAttribute('aria-valuemax'), slider().getAttribute('aria-valuenow')], [1, '-10', '40', '0']);
		assert.deepStrictEqual([button('world-joint-write').disabled, button('world-joint-reset').disabled], [true, true]);
		await slide('End');
		// The lid is moved 40 up in the window: nothing of it is built, and only what shares space there is asked of the engine.
		assert.deepStrictEqual([lift(), scene.moves[0], scene.bodiesSet, root.getAttribute('data-world-preview')], [40, undefined, 1, 'lift=40']);
		assert.deepStrictEqual(engine.wanted.slice(1).map(wanted => [wanted.meshes, wanted.checks, wanted.spaces, wanted.queue]), [[false, true, true, `pose:view:${WORLD_RESOURCE.toString()}`]]);
		assert.deepStrictEqual(engine.worlds.at(-1)!.parameters.get('lift'), 40);
		assert.strictEqual(engine.builds.at(-1), `view:${WORLD_RESOURCE.toString()}`);
		// The file is as it was, and its field says so; the slider says where the joint stands.
		assert.strictEqual(await read(WORLD_RESOURCE), LIFTED);
		assert.strictEqual(root.querySelector<HTMLInputElement>('input[data-place="world:parameters.lift.value"]')!.value, '0');
		assert.deepStrictEqual([root.querySelector('.basehalf-world-view-joint-value')!.textContent, button('world-joint-write').disabled], ['40', false]);
		// A click on the lid where it is shown selects it, and agents are told the point where the file has it: on its top, at 32.
		const shownLid = inView(scene.look!, [0, 0, 72]);
		press(shownLid.x, shownLid.y);
		const selected = told.at(-1) as { world: { object?: string; face?: string; point?: BaseHalfWorldVec3 } };
		assert.deepStrictEqual([selected.world.object, selected.world.face], ['lid', 'plate.+z']);
		assert.ok(Math.abs(selected.world.point![2] - 32) < 1e-3, `the point is of the file: ${selected.world.point}`);
		// A lid the joint moved has no handle: its `at` would be written where it is shown.
		assert.strictEqual(handleAt(), undefined);

		// Write: the value at the parameter's value, one step, and the world built from the file at once.
		button('world-joint-write').click();
		await until(() => steps.length === 1 && root.getAttribute('data-world-preview') === null, 'the value written');
		assert.deepStrictEqual([steps[0].label, await read(WORLD_RESOURCE)], ['Change lift', LIFTED.replace('"value": 0,', '"value": 40,')]);
		await until(() => Number(root.getAttribute('data-world-builds')) === 2, 'the build of the file');
		assert.deepStrictEqual([scene.moves.length, lift()], [0, 0]);

		// Reset puts the world back as the file has it, and so does Escape, before it clears the selection.
		await slide('Home');
		assert.deepStrictEqual([lift(), root.getAttribute('data-world-preview')], [-50, 'lift=-10']);
		button('world-joint-reset').click();
		await frame();
		assert.deepStrictEqual([root.getAttribute('data-world-preview'), lift()], [null, 0]);
		await slide('Home');
		view.focus();
		assert.strictEqual(key('Escape').defaultPrevented, true);
		await frame();
		assert.deepStrictEqual([root.getAttribute('data-world-preview'), root.querySelector('[data-testid="world-selected"]')!.textContent], [null, 'lidplate.+z']);
		assert.deepStrictEqual([steps.length, await read(WORLD_RESOURCE)], [1, LIFTED.replace('"value": 0,', '"value": 40,')]);
	});

	test('what shares space at a pose is drawn once the engine has answered for that pose, and the file\'s own is not drawn while a joint is moved', async () => {
		const { root, scene, engine, slide, strip } = await open(LIFTED.replace('"value": 0, "range": [-10, 40]', '"value": -5, "range": [-10, 40]'));
		// As the file has it the lid stands 5 in the box.
		assert.deepStrictEqual([root.getAttribute('data-world-shared'), strip()], ['1', ['base and lid share 14000 cubic mm']]);
		engine.hold = new DeferredPromise();
		await slide('End');
		// Until the engine answers for the pose, nothing is said to share space.
		assert.deepStrictEqual([scene.sharedSpaces.length, strip(), root.getAttribute('data-world-shared')], [0, [], '0']);
		engine.hold.complete();
		engine.hold = undefined;
		await timeout(20);
		assert.deepStrictEqual([scene.sharedSpaces.length, strip()], [0, []]);
		// At the bottom of its range the lid stands in the box again: the space they share, as the engine answered for that pose.
		await slide('Home');
		await timeout(20);
		assert.deepStrictEqual([scene.sharedSpaces.length, strip(), root.getAttribute('data-world-shared')], [1, ['base and lid share 14000 cubic mm'], '1']);
	});

	test('a joint that changes the steps of an object is built in the worker, and the pose that is shown stays until it comes', async () => {
		const SIZED = LIFTED.replace('"lift": { "value": 0, "range": [-10, 40] }', '"lift": { "value": 0, "range": [-10, 40] }, "height": { "value": 30, "range": [10, 60] }').replace('"to": [50, 35, 30] }', '"to": [50, 35, "height"] }');
		const { root, scene, engine, key, until, read } = await open(SIZED);
		const top = () => Math.max(...[...scene.bodies[0]!.mesh.positions].filter((_, index) => index % 3 === 2));
		assert.deepStrictEqual([root.querySelectorAll('[data-testid="world-joint-slider"]').length, top(), scene.bodiesSet], [2, 30, 1]);
		engine.hold = new DeferredPromise();
		const height = root.querySelectorAll<HTMLElement>('[data-testid="world-joint-slider"]')[1];
		height.focus();
		key('End', {}, height);
		await until(() => root.getAttribute('data-world-preview') === 'height=60', 'the height moved');
		await frame();
		// Until the worker has built it, the world as it was is shown.
		assert.deepStrictEqual([top(), scene.bodiesSet, engine.wanted.at(-1)!.meshes, engine.wanted.at(-1)!.queue], [30, 1, true, `pose:view:${WORLD_RESOURCE.toString()}`]);
		engine.hold.complete();
		engine.hold = undefined;
		await until(() => scene.bodiesSet === 2, 'the built pose shown');
		assert.deepStrictEqual([top(), await read(WORLD_RESOURCE)], [60, SIZED]);
		// Reset under the height's slider gives the file's own bodies back.
		root.querySelector<HTMLButtonElement>('.basehalf-world-view-joint[data-joint="height"] [data-testid="world-joint-reset"]')!.click();
		await until(() => scene.bodiesSet === 3, 'the bodies of the file shown again');
		assert.deepStrictEqual([top(), root.getAttribute('data-world-preview')], [30, null]);
	});

	test('a preview stays through a build of the file, and ends when the file comes to have its value', async () => {
		const { root, slide, lift, write, until } = await open();
		await slide('End');
		await write(LIFTED.replace('"wall": 2', '"wall": 3'));
		await until(() => Number(root.getAttribute('data-world-builds')) === 2, 'the changed file built');
		await frame();
		assert.deepStrictEqual([root.getAttribute('data-world-preview'), lift()], ['lift=40', 40]);
		await write(LIFTED.replace('"value": 0,', '"value": 40,'));
		await until(() => Number(root.getAttribute('data-world-builds')) === 3, 'the file with the value built');
		assert.deepStrictEqual([root.getAttribute('data-world-preview'), lift()], [null, 0]);
	});

	test('the check of the joints is asked after each build, its answer is drawn on the slider, and a press on a line moves the joint there', async () => {
		const { root, engine, found, write, until, scene, slider, lift } = await open();
		assert.deepStrictEqual(engine.checks.map(check => [check.key, check.world.joints, check.world.text === LIFTED, check.stopped]), [[`check:view:${WORLD_RESOURCE.toString()}`, [{ name: 'lift', from: -10, to: 40 }], true, false]]);
		// Nothing is shown of it until it answers.
		assert.deepStrictEqual([found(), root.querySelector('.basehalf-world-view-joint')!.getAttribute('data-checked')], [[], 'false']);
		engine.checks[0].answer({
			joint: 'lift', within: 0.01,
			stretches: [{ from: -10, to: -0.01, interferences: [{ a: 'base', b: 'lid' }], failed: [] }],
			least: { a: 'base', b: 'lid', distance: 1.234, value: 20, from: [0, 0, 30], to: [0, 0, 31.234] },
			short: true
		});
		assert.deepStrictEqual(found(), ['base and lid share space from -10 to -0.01', 'least gap 1.23 mm at 20: base and lid', 'not searched all the way']);
		// The stretch in the colour of a problem, and the marks of the file's value and of the least gap.
		assert.deepStrictEqual([slider().querySelectorAll('.basehalf-world-view-slider-stretch').length, [...slider().querySelectorAll('.basehalf-world-view-slider-mark')].map(mark => `${mark.classList.contains('least') ? 'least' : 'file'} ${mark.getAttribute('data-at')}`)], [1, ['file 0', 'least 20']]);
		// A press on the line of the least gap moves the joint there, where the line of the gap is drawn between its two points.
		root.querySelector<HTMLButtonElement>('.basehalf-world-view-joint-line-found.least')!.click();
		await until(() => root.getAttribute('data-world-preview') === 'lift=20', 'the joint at the least gap');
		await frame();
		assert.deepStrictEqual([lift(), scene.gapLine, root.querySelector('[data-testid="world-gap-label"]')!.textContent], [20, { from: [0, 0, 30], to: [0, 0, 31.234] }, '1.23 mm']);
		root.querySelector<HTMLButtonElement>('.basehalf-world-view-joint-line-found.stretch')!.click();
		await until(() => root.getAttribute('data-world-preview') === 'lift=-10', 'the joint where the world is first wrong');
		assert.strictEqual(scene.gapLine, undefined);
		// A change of the file stops the check that ran and asks again; what was found goes until the new one answers.
		await write(LIFTED.replace('"wall": 2', '"wall": 3'));
		await until(() => engine.checks.length === 2, 'the check asked again');
		assert.deepStrictEqual([engine.checks[0].stopped, engine.checks[1].stopped, found()], [true, false, []]);
	});

	test('each object can be hidden or seen through from its row, which changes what is drawn and pointed at and no file; Fit leaves a hidden object out', async () => {
		const { root, scene, objectButton, press, told, read, view, steps } = await open();
		assert.deepStrictEqual([...root.querySelectorAll('.basehalf-world-view-object-row')].map(row => row.getAttribute('data-object')), ['base', 'lid']);
		assert.deepStrictEqual([objectButton('lid', 'hide').getAttribute('aria-label'), objectButton('lid', 'through').getAttribute('aria-label'), objectButton('lid', 'hide').classList.contains('codicon-eye')], ['Hide lid', 'See Through lid', true]);
		objectButton('lid', 'hide').click();
		assert.deepStrictEqual([scene.bodyLooks, root.getAttribute('data-world-hidden'), objectButton('lid', 'hide').getAttribute('aria-pressed'), objectButton('lid', 'hide').classList.contains('codicon-eye-closed')], [['solid', 'hidden'], 'lid', 'true', true]);
		// A click where the lid would be passes it, to the top of the box.
		press(400, 300);
		assert.deepStrictEqual((told.at(-1) as { world: { object?: string; face?: string } }).world, { object: 'base', step: 'body', face: 'body.+z', point: (told.at(-1) as { world: { point: BaseHalfWorldVec3 } }).world.point });
		// Fit leaves the hidden lid out: the box alone fills the view.
		view.fit();
		await frame();
		assert.deepStrictEqual(scene.look, fitBaseHalfWorldLook(baseHalfWorldOpeningDirection(), [scene.bodies[0]!.mesh.positions], VIEW_SIZE));
		// Seen through, the base is drawn faint and passed by a click: nothing is met.
		objectButton('lid', 'hide').click();
		objectButton('lid', 'through').click();
		objectButton('base', 'through').click();
		assert.deepStrictEqual([scene.bodyLooks, root.getAttribute('data-world-through'), objectButton('base', 'through').classList.contains('codicon-circle-large')], [['through', 'through'], 'base lid', true]);
		press(400, 300);
		assert.deepStrictEqual((told.at(-1) as { world: object }).world, {});
		// A click on a name selects its object, and its row is marked.
		root.querySelector<HTMLButtonElement>('.basehalf-world-view-object-row[data-object="lid"] .basehalf-world-view-object-name')!.click();
		assert.deepStrictEqual([(told.at(-1) as { world: object }).world, root.querySelector('.basehalf-world-view-object-row.selected')!.getAttribute('data-object')], [{ object: 'lid' }, 'lid']);
		assert.deepStrictEqual([steps.length, await read(WORLD_RESOURCE)], [0, LIFTED]);
	});

	test('a section cuts every body across an axis through the middle of what is shown; its field says where and takes a typed place, and a click on its fill selects the object', async () => {
		const { root, scene, press, told, key } = await open();
		const axis = (letter: string) => root.querySelector<HTMLButtonElement>(`.basehalf-world-view-section-axis[data-axis="${letter}"]`)!;
		axis('y').click();
		assert.deepStrictEqual([scene.section?.axis, scene.section?.at, scene.section?.filled, root.getAttribute('data-world-section'), axis('y').getAttribute('aria-pressed')], [1, 0, [true, true], 'y = 0', 'true']);
		const field = root.querySelector<HTMLInputElement>('[data-testid="world-section-field"]')!;
		field.focus();
		field.value = '12.5';
		key('Enter', {}, field);
		assert.deepStrictEqual([scene.section?.at, root.getAttribute('data-world-section'), field.value], [12.5, 'y = 12.5', '12.5']);
		// A place beyond what is shown stands at its end.
		field.value = '90';
		key('Enter', {}, field);
		assert.strictEqual(scene.section?.at, 35);
		field.value = '0';
		key('Enter', {}, field);
		// From the front, the right, and above, the front half is taken away: the middle of the view is on the fill of the box's cut.
		press(400, 300);
		assert.deepStrictEqual((told.at(-1) as { world: object }).world, { object: 'base' });
		// Another axis cuts across it, and a press on the axis that is on takes the section away.
		axis('z').click();
		assert.deepStrictEqual([scene.section?.axis, scene.section?.at, axis('y').getAttribute('aria-pressed')], [2, 16, 'false']);
		axis('z').click();
		assert.deepStrictEqual([scene.section, root.getAttribute('data-world-section')], [undefined, null]);
	});

	test('the panel stands beside the world in a view wide enough, and lies over it in a narrower one, where the world is fitted to the room it leaves', async () => {
		const beside = await open();
		assert.deepStrictEqual([beside.root.classList.contains('panel-beside'), beside.root.classList.contains('panel-over')], [true, false]);
		const over = await open(LIFTED, 'over');
		assert.deepStrictEqual([over.root.classList.contains('panel-beside'), over.root.classList.contains('panel-over')], [false, true]);
		const positions = over.scene.bodies.map(body => body!.mesh.positions);
		assert.deepStrictEqual(over.scene.look, fitBaseHalfWorldLook(baseHalfWorldOpeningDirection(), positions, VIEW_SIZE, 512));
		// The middle of the world is in the middle of the room the panel leaves.
		const middle = inView(over.scene.look!, [0, 0, 16]);
		assert.ok(Math.abs(middle.x - 256) < 40, `${middle.x}`);
		// A room too narrow for the axes beside the switch shows the switch alone, and one narrower than the switch neither.
		const places = () => ['no-place-for-axes', 'no-place-for-states'].map(name => over.root.classList.contains(name));
		assert.deepStrictEqual(places(), [false, false]);
		over.container.style.width = '560px';
		await over.until(() => places()[0], 'no place for the axes');
		assert.deepStrictEqual(places(), [true, false]);
		over.container.style.width = '400px';
		await over.until(() => places()[1], 'no place for the switch');
		// Wide enough, the panel stands beside the world.
		over.container.style.width = '1100px';
		await over.until(() => over.root.classList.contains('panel-beside'), 'the panel beside the world');
		assert.deepStrictEqual(places(), [false, false]);
	});
});
