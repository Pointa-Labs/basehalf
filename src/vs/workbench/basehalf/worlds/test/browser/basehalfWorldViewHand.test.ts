/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { mainWindow } from '../../../../../base/browser/window.js';
import { timeout } from '../../../../../base/common/async.js';
import { VSBuffer } from '../../../../../base/common/buffer.js';
import { isMacintosh } from '../../../../../base/common/platform.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { readBaseHalfWorld } from '../../../../../platform/basehalfWorlds/common/basehalfWorldReader.js';
import { createWorldView, deviceText, LID_RESOURCE, lidText, WORLD_RESOURCE } from './basehalfWorldViewHarness.js';

/** A world as a person leaves it, with a comment and parameters: a shell that is a box. */
const SHELL = `{
	// The lower shell.
	"world": 1,
	"parameters": { "wall": 2, "height": "wall * 15" },
	"objects": [
		{ "name": "shell", "steps": [{ "name": "body", "do": "box", "from": [-50, -35, 0], "to": [50, 35, 30] }] }
	]
}
`;

suite('BaseHalf: changing a world by hand in its view', () => {
	const store = ensureNoDisposablesAreLeakedInTestSuite();

	/** Opens the view on a world, with the lid's file and with other files of the workspace folder, by their paths from it. */
	async function open(text: string, lidFile?: string, more: Record<string, string> = {}) {
		const harness = await createWorldView(store, text, lidFile);
		for (const [path, held] of Object.entries(more)) {
			await harness.fileService.writeFile(WORLD_RESOURCE.with({ path: `/device/${path}` }), VSBuffer.fromString(held));
		}
		await harness.view.open(harness.state);
		const panel = harness.root.querySelector<HTMLElement>('[data-testid="world-numbers"]')!;
		/** The panel as lines: each section's heading, and each row with what its fields hold. */
		const shown = () => [...panel.querySelectorAll<HTMLElement>('.basehalf-world-view-numbers-section')].map(section => [
			[...section.querySelectorAll<HTMLElement>('.basehalf-world-view-numbers-from:not(.hidden), .basehalf-world-view-numbers-heading > span')].map(part => part.textContent).filter(Boolean).join(' | '),
			...[...section.querySelectorAll<HTMLElement>('.basehalf-world-view-numbers-row')].map(row => `${row.getAttribute('data-row')}: ${[...row.querySelectorAll('input')].map(input => input.value).join(' ')}`)
		]);
		const field = (place: string) => panel.querySelector<HTMLInputElement>(`input[data-place="${place}"]`)!;
		const problemOf = (input: HTMLInputElement) => input.closest('.basehalf-world-view-numbers-row')!.querySelector<HTMLElement>('.basehalf-world-view-numbers-problem:not(.hidden)')?.textContent ?? undefined;
		/** Types a text into a field as a person does: with the keyboard in it. */
		const type = (input: HTMLInputElement, text: string) => {
			input.focus();
			input.value = text;
			input.dispatchEvent(new Event('input', { bubbles: true }));
		};
		const builds = () => Number(harness.root.getAttribute('data-world-builds'));
		const built = (count: number) => harness.until(() => builds() === count, `build ${count}`);
		const quiet = () => panel.querySelector<HTMLElement>('.basehalf-world-view-numbers-quiet:not(.hidden)')?.textContent ?? undefined;
		return { ...harness, panel, shown, field, problemOf, type, builds, built, quiet };
	}

	test('the panel shows the parameters, then where the selected object stands, then the step of the selected face', async () => {
		const { root, panel, shown, press, key, quiet, actions } = await open(SHELL);
		assert.deepStrictEqual(shown(), [['Parameters', 'wall: 2', 'height: wall * 15']]);
		assert.strictEqual(quiet(), 'No object selected');
		assert.ok(!panel.classList.contains('hidden') && root.classList.contains('numbers-shown'));
		// The button in Card Detail's header says that the panel is shown, in BaseHalf's own hover.
		const button = actions.querySelector<HTMLButtonElement>('[data-testid="world-numbers-button"]')!;
		assert.deepStrictEqual([button.getAttribute('aria-pressed'), button.getAttribute('aria-label'), button.hasAttribute('title'), button.classList.contains('codicon-layout-sidebar-right')], ['true', 'Hide Panel', false, true]);

		// A click on the top of the box: the object, and the step that made the face.
		press(400, 300);
		assert.deepStrictEqual(shown(), [
			['Parameters', 'wall: 2', 'height: wall * 15'],
			['shell', 'at: 0 0 0', 'rotate: 0 0 0'],
			['body | box', 'from: -50 -35 0', 'to: 50 35 30']
		]);
		assert.strictEqual(quiet(), undefined);
		assert.strictEqual(panel.querySelector<HTMLInputElement>('input[data-place="world:objects[0].steps[0].to[2]"]')!.getAttribute('aria-label'), 'body to 3');

		// Escape clears the selection: the parameters alone are left.
		key('Escape');
		assert.deepStrictEqual(shown(), [['Parameters', 'wall: 2', 'height: wall * 15']]);
	});

	test('a typed number is one value of the file and one step, the world builds once, and the field keeps the keyboard and its text selected', async () => {
		const { root, stage, scene, engine, steps, field, type, key, press, read, built, told } = await open(SHELL);
		press(400, 300);
		const look = scene.look;
		const wall = field('world:parameters.wall');
		type(wall, ' 2.50 ');
		assert.strictEqual(key('Enter', {}, wall).defaultPrevented, true);
		await built(2);
		// One value changed, every other character is as it was, and the step has a name.
		assert.deepStrictEqual(steps.map(step => [step.label, step.resource.toString(), step.before === SHELL]), [['Change wall', WORLD_RESOURCE.toString(), true]]);
		assert.strictEqual(await read(WORLD_RESOURCE), SHELL.replace('"wall": 2,', '"wall": 2.5,'));
		assert.strictEqual(engine.worlds.at(-1)!.parameters.get('wall'), 2.5);
		// The same field, with the keyboard, shows what the file has, selected: the next number can be typed at once.
		assert.strictEqual(field('world:parameters.wall'), wall);
		assert.deepStrictEqual([mainWindow.document.activeElement === wall, wall.value, wall.selectionStart, wall.selectionEnd], [true, '2.5', 0, 3]);
		// The selection and the look are as they were, and what was told twice built once.
		assert.deepStrictEqual([root.querySelector('[data-testid="world-selected"]')!.textContent, scene.look], ['shellbody.+z', look]);
		assert.strictEqual((told.at(-1) as { world: { face?: string } }).world.face, 'body.+z');
		await timeout(250);
		assert.deepStrictEqual([engine.builds.length, root.getAttribute('data-world-builds')], [2, '2']);

		// An expression is written as it is typed, and leaving the field writes too.
		const height = field('world:parameters.height');
		type(height, 'wall * 12');
		stage.focus();
		height.dispatchEvent(new FocusEvent('blur'));
		await built(3);
		assert.strictEqual(await read(WORLD_RESOURCE), SHELL.replace('"wall": 2,', '"wall": 2.5,').replace('"wall * 15"', '"wall * 12"'));
		assert.deepStrictEqual([steps.length, steps[1].label, height.value, mainWindow.document.activeElement === stage], [2, 'Change height', 'wall * 12', true]);
		// Enter on what the file has writes nothing.
		type(wall, '2.5');
		key('Enter', {}, wall);
		await timeout(50);
		assert.strictEqual(steps.length, 2);
	});

	test('the arrow keys change a number by 1, by 10 with Shift, and by 0.1 with Alt, and write it at once; an expression takes them as text', async () => {
		const { field, key, press, read, built, steps } = await open(SHELL);
		press(400, 300);
		const top = field('world:objects[0].steps[0].to[2]');
		top.focus();
		assert.strictEqual(key('ArrowUp', {}, top).defaultPrevented, true);
		await built(2);
		assert.deepStrictEqual([top.value, top.selectionStart, top.selectionEnd, mainWindow.document.activeElement === top], ['31', 0, 2, true]);
		key('ArrowDown', { shiftKey: true }, top);
		await built(3);
		assert.strictEqual(top.value, '21');
		key('ArrowUp', { altKey: true }, top);
		await built(4);
		assert.strictEqual(top.value, '21.1');
		assert.strictEqual(await read(WORLD_RESOURCE), SHELL.replace('"to": [50, 35, 30]', '"to": [50, 35, 21.1]'));
		assert.deepStrictEqual(steps.map(step => step.label), ['Change to of body', 'Change to of body', 'Change to of body']);
		// The same field took all three, and is the same element after each build.
		assert.strictEqual(field('world:objects[0].steps[0].to[2]'), top);

		// An expression is text: the key moves in it, and nothing is written.
		const height = field('world:parameters.height');
		height.focus();
		assert.strictEqual(key('ArrowUp', {}, height).defaultPrevented, false);
		await timeout(50);
		assert.deepStrictEqual([height.value, steps.length], ['wall * 15', 3]);
	});

	test('a text that is no number and no expression is not written and says why under the field, and Escape puts back what the file has', async () => {
		const { root, stage, field, type, key, press, read, problemOf, steps, refusal, engine } = await open(SHELL);
		press(400, 300);
		const wall = field('world:parameters.wall');
		type(wall, 'thick');
		key('Enter', {}, wall);
		await timeout(50);
		assert.deepStrictEqual([problemOf(wall), wall.value, wall.getAttribute('aria-invalid'), steps.length, await read(WORLD_RESOURCE) === SHELL], ['"thick" cannot be worked out: no parameter is named "thick".', 'thick', 'true', 0, true]);
		// A parameter that uses itself, and a size the reader refuses.
		type(wall, 'wall + 1');
		key('Enter', {}, wall);
		await timeout(50);
		assert.strictEqual(problemOf(wall), '"wall + 1" cannot be worked out: no parameter is named "wall".');
		const top = field('world:objects[0].steps[0].to[2]');
		type(top, '0');
		key('Enter', {}, top);
		await timeout(50);
		assert.strictEqual(problemOf(top), 'A box has a size in x, y, and z: "from" and "to" are opposite corners.');
		assert.deepStrictEqual([steps.length, engine.builds.length], [0, 1]);

		// Escape: the file's value, no reason, and the keyboard on the world. The selection stays, and Card Detail is not asked to close.
		const escape = key('Escape', {}, top);
		assert.deepStrictEqual([top.value, problemOf(top), mainWindow.document.activeElement === stage, escape.defaultPrevented], ['30', undefined, true, true]);
		assert.strictEqual(root.querySelector('[data-testid="world-selected"]')!.textContent, 'shellbody.+z');

		// A file with changes that are not saved is refused by what changes files: the field says its reason.
		refusal.reason = 'Save \'enclosure.world.json\' before it is changed.';
		type(top, '31');
		key('Enter', {}, top);
		await timeout(50);
		assert.deepStrictEqual([problemOf(top), steps.length, await read(WORLD_RESOURCE) === SHELL], ['Save \'enclosure.world.json\' before it is changed.', 0, true]);
		// A field that is left with a refused text shows what the file has again, and keeps the reason.
		stage.focus();
		top.dispatchEvent(new FocusEvent('blur'));
		await timeout(50);
		assert.deepStrictEqual([top.value, problemOf(top)], ['30', 'Save \'enclosure.world.json\' before it is changed.']);
	});

	test('undo in a field is the field\'s own while it holds text that is not written, and otherwise the step before', async () => {
		const { field, type, key, read, built } = await open(SHELL);
		const wall = field('world:parameters.wall');
		const command = isMacintosh ? { metaKey: true } : { ctrlKey: true };
		type(wall, '3');
		// Text that is not written: the key is left to the field.
		assert.strictEqual(key('z', command, wall).defaultPrevented, false);
		key('Enter', {}, wall);
		await built(2);
		assert.strictEqual(await read(WORLD_RESOURCE), SHELL.replace('"wall": 2,', '"wall": 3,'));
		// Nothing of its own to undo: the step is undone, the file is back byte for byte, and the field follows with the keyboard.
		assert.strictEqual(key('z', command, wall).defaultPrevented, true);
		await built(3);
		assert.strictEqual(await read(WORLD_RESOURCE), SHELL);
		assert.deepStrictEqual([wall.value, mainWindow.document.activeElement === wall, wall.selectionEnd], ['2', true, 1]);
		assert.strictEqual(key('z', { ...command, shiftKey: true }, wall).defaultPrevented, true);
		await built(4);
		assert.deepStrictEqual([await read(WORLD_RESOURCE), wall.value], [SHELL.replace('"wall": 2,', '"wall": 3,'), '3']);
	});

	test('a face of an object taken from another file shows the part\'s file above its step, and a change there is a change of that file', async () => {
		const { shown, field, key, press, read, built, steps, until, panel } = await open(deviceText(), lidText(32));
		// The lid lies on the shell: the middle of the opening view is on its top.
		press(400, 300);
		await until(() => shown().length === 2, 'the step of the part');
		assert.deepStrictEqual(shown(), [
			['lid', 'at: 0 0 0', 'rotate: 0 0 0'],
			['parts/lid.world.json | plate | box', 'from: -50 -35 30', 'to: 50 35 32']
		]);
		const top = field('part:objects[0].steps[0].to[2]');
		top.focus();
		key('ArrowUp', {}, top);
		await built(2);
		assert.deepStrictEqual(steps.map(step => [step.label, step.resource.toString()]), [['Change to of plate', LID_RESOURCE.toString()]]);
		assert.deepStrictEqual([await read(LID_RESOURCE), await read(WORLD_RESOURCE)], [lidText(33), deviceText()]);
		await until(() => field('part:objects[0].steps[0].to[2]')?.value === '33', 'the changed number of the part');
		assert.strictEqual(field('part:objects[0].steps[0].to[2]'), top);

		// Where the lid stands is a number of the world's own file.
		const z = panel.querySelector<HTMLInputElement>('input[data-place="world:objects[1].at[2]"]')!;
		z.focus();
		key('ArrowUp', { altKey: true }, z);
		await built(3);
		assert.deepStrictEqual([steps[1].label, steps[1].resource.toString(), await read(WORLD_RESOURCE), await read(LID_RESOURCE)], ['Move lid', WORLD_RESOURCE.toString(), deviceText([0, 0, 0.1]), lidText(33)]);
	});

	/** A tray that takes the size of its board from the file of sizes, which it shares. */
	const TRAY = `{
	// The tray under the board.
	"world": 1,
	"shared": ["sizes.world.json"],
	"parameters": { "gap": 1 },
	"objects": [
		{ "name": "tray", "steps": [{ "name": "floor", "do": "box", "from": [0, 0, 0], "to": ["board_w + gap", 30, 2] }, { "name": "rim", "do": "box", "from": [0, 0, 2], "to": ["board_w + gap", "board_d", 3] }] }
	]
}
`;
	/** The sizes the parts agree on, as a person leaves the file. */
	const SIZES = `{
	// What the board, the tray, and the lid agree on.
	"world": 1,
	"parameters": { "board_w": 65, "board_d": "board_w / 2" },
	"objects": []
}
`;
	const SIZES_RESOURCE = WORLD_RESOURCE.with({ path: '/device/sizes.world.json' });

	test('a shared parameter is shown under the file it is from, and a change of it is one step of that file, with which the world builds', async () => {
		const { shown, field, type, key, read, built, steps, engine, panel, scene } = await open(TRAY, undefined, { 'sizes.world.json': SIZES });
		// The parameters of the shared file that the tray's own text names come first, under its path from the workspace folder; then the world's own.
		assert.deepStrictEqual(shown(), [
			['sizes.world.json | Parameters', 'board_w: 65', 'board_d: board_w / 2'],
			['Parameters', 'gap: 1']
		]);
		const width = field('shared:parameters.board_w');
		assert.deepStrictEqual([width.getAttribute('aria-label'), panel.querySelector('[data-section="shared:sizes.world.json"] .basehalf-world-view-numbers-from')?.textContent], ['sizes.world.json board_w', 'sizes.world.json']);
		const widthOfTray = () => {
			const floor = engine.worlds.at(-1)!.objects[0].steps[0];
			return floor.do === 'box' ? floor.to[0] : undefined;
		};
		assert.strictEqual(widthOfTray(), 66);
		const look = scene.look;

		// A typed number is one value of the shared file, and one step of it; the world's own file is as it was.
		type(width, '70');
		key('Enter', {}, width);
		await built(2);
		assert.deepStrictEqual(steps.map(step => [step.label, step.resource.toString(), step.before === SIZES]), [['Change board_w', SIZES_RESOURCE.toString(), true]]);
		assert.deepStrictEqual([await read(SIZES_RESOURCE), await read(WORLD_RESOURCE)], [SIZES.replace('"board_w": 65', '"board_w": 70'), TRAY]);
		// The world is built with the new size, seen from where it was, and the same field keeps the keyboard with its text selected.
		assert.deepStrictEqual([widthOfTray(), scene.look === look], [71, true]);
		assert.strictEqual(field('shared:parameters.board_w'), width);
		assert.deepStrictEqual([mainWindow.document.activeElement === width, width.value, width.selectionStart, width.selectionEnd], [true, '70', 0, 2]);

		// The arrow keys change it as any number, and an expression of the shared file uses that file's parameters.
		key('ArrowUp', {}, width);
		await built(3);
		const depth = field('shared:parameters.board_d');
		type(depth, 'board_w / 4');
		key('Enter', {}, depth);
		await built(4);
		assert.deepStrictEqual([await read(SIZES_RESOURCE), steps.map(step => step.label), widthOfTray()], [
			SIZES.replace('"board_w": 65', '"board_w": 71').replace('"board_w / 2"', '"board_w / 4"'),
			['Change board_w', 'Change board_w', 'Change board_d'],
			72
		]);

		// Undo puts the shared file back, a step at a time, and the world follows.
		const command = isMacintosh ? { metaKey: true } : { ctrlKey: true };
		key('z', command, depth);
		await built(5);
		key('z', command, depth);
		await built(6);
		key('z', command, depth);
		await built(7);
		assert.deepStrictEqual([await read(SIZES_RESOURCE), width.value, depth.value, widthOfTray()], [SIZES, '65', 'board_w / 2', 66]);
	});

	test('a shared parameter with which the world would be no world is not written, and the world\'s own numbers are checked with the shared sizes', async () => {
		const { field, type, key, read, built, steps, problemOf, press, view, shown, until } = await open(TRAY, undefined, { 'sizes.world.json': SIZES });
		const width = field('shared:parameters.board_w');
		// With a width of -1 the floor of the tray has no size in x: the world would be refused, so the shared file is not changed.
		type(width, '-1');
		key('Enter', {}, width);
		await until(() => problemOf(width) !== undefined, 'why the width is not written');
		assert.deepStrictEqual([problemOf(width), await read(SIZES_RESOURCE), steps.length], ['A box has a size in x, y, and z: "from" and "to" are opposite corners.', SIZES, 0]);
		// An expression that the shared file cannot work out is refused in the words of expressions: the world's own "gap" is no parameter there.
		type(width, 'gap * 60');
		key('Enter', {}, width);
		await until(() => /cannot be worked out/.test(problemOf(width) ?? ''), 'why the expression is not written');
		assert.deepStrictEqual([await read(SIZES_RESOURCE), steps.length], [SIZES, 0]);
		key('Escape', {}, width);

		// A number of the world's own file may be an expression of a shared parameter, which the check knows.
		press(400, 300);
		await until(() => shown().length === 4, 'the step of the floor');
		const depth = field('world:objects[0].steps[0].to[1]');
		type(depth, 'board_d - gap');
		key('Enter', {}, depth);
		await built(2);
		assert.deepStrictEqual([await read(WORLD_RESOURCE), problemOf(depth)], [TRAY.replace('"board_w + gap", 30, 2', '"board_w + gap", "board_d - gap", 2'), undefined]);
		// And what the file would be refused for is still not written, though the file reads only with its shared sizes.
		const top = field('world:objects[0].steps[0].to[2]');
		type(top, '0');
		key('Enter', {}, top);
		await until(() => problemOf(top) !== undefined, 'why the height is not written');
		assert.deepStrictEqual([problemOf(top), steps.length], ['A box has a size in x, y, and z: "from" and "to" are opposite corners.', 1]);
		key('Escape', {}, top);

		// The handle moves an object of a world that shares sizes, and Delete removes it: both read the file with its shared sizes.
		assert.strictEqual(await view.writePlaces(['tray'], [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 5], false), undefined);
		await built(3);
		assert.strictEqual((await read(WORLD_RESOURCE)).includes('{ "name": "tray", "at": [0, 0, 5], "steps": ['), true);
		view.focus();
		view.removeSelectedObjects();
		await built(4);
		assert.deepStrictEqual([steps.map(step => step.label), /"objects": \[\s*\]/.test(await read(WORLD_RESOURCE)), await read(SIZES_RESOURCE)], [['Change to of floor', 'Move tray', 'Remove tray'], true, SIZES]);
	});

	test('Delete removes the selected object from the world\'s file as one step, and nothing is selected afterwards', async () => {
		const { view, root, scene, press, read, built, steps, told, field, panel, until, handleAt } = await open(deviceText(), lidText(32));
		// With nothing selected there is nothing to remove.
		view.removeSelectedObjects();
		await timeout(50);
		assert.strictEqual(steps.length, 0);
		press(400, 300);
		// While the keyboard is in a field of the panel, the key is the field's.
		await until(() => !!panel.querySelector('input'), 'the numbers of the lid');
		panel.querySelector<HTMLInputElement>('input')!.focus();
		view.removeSelectedObjects();
		await timeout(50);
		assert.strictEqual(steps.length, 0);
		view.focus();
		view.removeSelectedObjects();
		await built(2);
		assert.deepStrictEqual(steps.map(step => [step.label, step.resource.toString(), step.before]), [['Remove lid', WORLD_RESOURCE.toString(), deviceText()]]);
		assert.deepStrictEqual(readBaseHalfWorld(await read(WORLD_RESOURCE)).world!.objects.map(object => object.name), ['shell']);
		assert.strictEqual(await read(LID_RESOURCE), lidText(32));
		assert.deepStrictEqual([told.at(-1), scene.marks, handleAt(), scene.bodies.length, root.querySelector('[data-testid="world-selected"]')!.classList.contains('hidden')], [{ path: 'enclosure.world.json', world: {} }, [], undefined, 1, true]);
		assert.strictEqual(field('world:objects[1].at[2]'), null);
	});

	test('the button of the header hides and shows the panel, the choice is remembered, and a change that is refused is said where it can be seen', async () => {
		const { view, root, panel, actions, press, refusal, steps, stage } = await open(deviceText(), lidText(32));
		const button = actions.querySelector<HTMLButtonElement>('[data-testid="world-numbers-button"]')!;
		const strip = () => [...root.querySelectorAll('.basehalf-world-view-problem')].map(line => line.textContent);
		press(400, 300);
		refusal.reason = 'Save \'enclosure.world.json\' before it is changed.';
		view.removeSelectedObjects();
		await timeout(50);
		// In the panel while it is shown, and the object is still there and selected.
		assert.deepStrictEqual([panel.querySelector('.basehalf-world-view-numbers-notice:not(.hidden)')?.textContent, strip(), steps.length], ['Save \'enclosure.world.json\' before it is changed.', [], 0]);
		assert.strictEqual(root.querySelector('[data-testid="world-selected"]')!.textContent, 'lidplate.+z');

		// A press on the button leaves the keyboard on the world and hides the panel: the reason is a line of the strip.
		stage.focus();
		const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
		button.dispatchEvent(down);
		button.click();
		assert.deepStrictEqual([down.defaultPrevented, panel.classList.contains('hidden'), root.classList.contains('numbers-shown'), button.getAttribute('aria-pressed'), button.getAttribute('aria-label')], [true, true, false, 'false', 'Show Panel']);
		assert.deepStrictEqual(strip(), ['Save \'enclosure.world.json\' before it is changed.']);
		// The next selection takes the reason away.
		press(3, 3);
		assert.deepStrictEqual(strip(), []);
		button.click();
		assert.deepStrictEqual([panel.classList.contains('hidden'), root.classList.contains('numbers-shown'), button.getAttribute('aria-pressed')], [false, true, 'true']);
		// Another projection is shown: the button leaves the header with the view.
		view.setVisible(false);
		assert.strictEqual(button.hidden, true);
		view.setVisible(true);
		assert.strictEqual(button.hidden, false);
	});

	test('an error of the file takes the panel away with the world, and the file put right brings it back', async () => {
		const { root, panel, write, until, shown, actions } = await open(SHELL);
		const button = actions.querySelector<HTMLButtonElement>('[data-testid="world-numbers-button"]')!;
		await write(SHELL.replace('"wall": 2,', '"wall": 2'));
		await until(() => root.getAttribute('data-world-state') === 'fileErrors', 'the error of the file');
		assert.deepStrictEqual([panel.classList.contains('hidden'), root.classList.contains('numbers-shown'), button.disabled], [true, false, true]);
		await write(SHELL.replace('"wall": 2,', '"wall": 3,'));
		await until(() => root.getAttribute('data-world-state') === 'built', 'the world built again');
		assert.deepStrictEqual([panel.classList.contains('hidden'), button.disabled, shown()], [false, false, [['Parameters', 'wall: 3', 'height: wall * 15']]]);
	});
});
