/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { timeout } from '../../../../../base/common/async.js';
import { isMacintosh } from '../../../../../base/common/platform.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { BaseHalfWorldVec3 } from '../../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { readBaseHalfWorld } from '../../../../../platform/basehalfWorlds/common/basehalfWorldReader.js';
import { BASEHALF_HOVER_ATTRIBUTE } from '../../../ui/common/basehalfHover.js';
import { BaseHalfWorldAxis } from '../../common/basehalfWorldHandle.js';
import { baseHalfWorldToEyeFrom, IBaseHalfWorldViewPoint } from '../../common/basehalfWorldLook.js';
import { createWorldView, deviceText, inView, LID_RESOURCE, lidText, onHandle, WORLD_RESOURCE } from './basehalfWorldViewHarness.js';

/** The key that frees a drag from its steps. */
const FREE = isMacintosh ? { metaKey: true } : { ctrlKey: true };
const SHIFT = { shiftKey: true };

/**
 * Two blocks beside each other and a plate away from both, as a person leaves
 * the file: the first has no place of its own, the second an expression in
 * its place.
 */
const BLOCKS = `{
	// Three things on a table.
	"world": 1,
	"parameters": { "gap": 4 },
	"objects": [
		{ "name": "block", "steps": [{ "name": "body", "do": "box", "from": [0, 0, 0], "to": [20, 20, 20] }] },
		{ "name": "cap", "at": [40, "gap * 2", 0], "steps": [{ "name": "body", "do": "box", "from": [0, 0, 0], "to": [20, 20, 10] }] },
		{ "name": "plate", "at": [-50, -40, 0], "steps": [{ "name": "body", "do": "box", "from": [0, 0, 0], "to": [30, 30, 2] }] }
	]
}
`;

suite('BaseHalf: moving and turning with the handle of the world view (D215)', () => {
	const store = ensureNoDisposablesAreLeakedInTestSuite();

	async function open(text = BLOCKS, lidFile?: string) {
		const harness = await createWorldView(store, text, lidFile);
		await harness.view.open(harness.state);
		const { view, scene, root } = harness;
		/** Selects an object as its row in the panel does. */
		const select = (name: string, shift = false) => view.selectObject(name, shift);
		const selected = () => root.querySelector<HTMLElement>('[data-testid="world-selected"]')!;
		const built = (count: number) => harness.until(() => Number(root.getAttribute('data-world-builds')) === count, `build ${count}`);
		/** The place of the middle of the handle, as it is drawn. */
		const handleIsAt = (point: BaseHalfWorldVec3) => {
			const at = harness.handleAt(), expected = inView(scene.look!, point);
			assert.ok(at && Math.hypot(at.x - expected.x, at.y - expected.y) < 0.02, `the handle is at ${JSON.stringify(at)} and not at ${expected.x} ${expected.y}`);
		};
		/** Where a person presses an arrow whose middle is at a point of the world, so that the place under the pointer is so far along the axis, and where that place is after a way along it. */
		const along = (origin: BaseHalfWorldVec3, axis: BaseHalfWorldAxis, by: number): IBaseHalfWorldViewPoint => {
			const grip = 78 / inView(scene.look!, origin).scale;
			return inView(scene.look!, [0, 1, 2].map(each => origin[each] + (each === axis ? grip + by : 0)) as [number, number, number]);
		};
		/** The same for the square across an axis, on the side of the eye: a place in its plane. */
		const within = (origin: BaseHalfWorldVec3, axis: BaseHalfWorldAxis, by: BaseHalfWorldVec3): IBaseHalfWorldViewPoint => {
			const grip = 20 / inView(scene.look!, origin).scale;
			const eye = baseHalfWorldToEyeFrom(scene.look!, origin);
			return inView(scene.look!, [0, 1, 2].map(each => origin[each] + (each === axis ? 0 : (eye[each] < 0 ? -grip : grip) + by[each])) as [number, number, number]);
		};
		return { ...harness, host: view.host, select, selected, built, handleIsAt, along, within };
	}

	test('a selected object has one handle at the middle of its box, with three arrows, three squares, and three rings; nothing selected has none', async () => {
		const { root, select, drawn, handleAt, handleIsAt, key, pointer, scene, press } = await open(deviceText(), lidText(32));
		assert.deepStrictEqual([handleAt(), drawn()], [undefined, []]);
		select('lid');
		handleIsAt([0, 0, 31]);
		assert.deepStrictEqual(drawn(), ['arrow x', 'arrow y', 'arrow z', 'ring x', 'ring y', 'ring z', 'square x', 'square y', 'square z']);
		// What a press would take is drawn stronger while the pointer is over it.
		const pointed = () => [...root.querySelectorAll('.basehalf-world-view-handle .pointed')].map(part => [...part.classList].join(' '));
		for (const part of [{ kind: 'arrow', axis: 2 }, { kind: 'square', axis: 0 }, { kind: 'ring', axis: 1 }] as const) {
			const at = onHandle(scene.look!, [0, 0, 31], part);
			pointer('pointermove', at.x, at.y);
			assert.deepStrictEqual(pointed(), [`${part.kind} ${'xyz'[part.axis]} pointed`]);
		}
		pointer('pointermove', 20, 20);
		assert.deepStrictEqual(pointed(), []);
		// The handle is drawn for the look that is now: another face is selected, and it stays.
		press(400, 300);
		handleIsAt([0, 0, 31]);
		key('Escape');
		assert.deepStrictEqual([handleAt(), drawn()], [undefined, []]);
	});

	test('a drag of an arrow moves the object in the view by whole tenths, and letting go writes its place; Escape puts it back', async () => {
		const { root, scene, pointer, key, read, built, steps, told, engine, select, selected, change, drawn, handleAt, handleIsAt, along } = await open(deviceText(), lidText(32));
		select('lid');
		const look = scene.look!;
		const middle: BaseHalfWorldVec3 = [0, 0, 31];
		const toldBefore = told.length;

		// A press on the z arrow and a drag of 12.04 mm along it: the lid is drawn 12 up, the way is said, and the one arrow is drawn.
		const to = (by: number, more: PointerEventInit = {}) => pointer('pointermove', along(middle, 2, by).x, along(middle, 2, by).y, more);
		pointer('pointerdown', along(middle, 2, 0).x, along(middle, 2, 0).y);
		to(12.04);
		assert.deepStrictEqual([scene.at(1, [0, 0, 0]), change(), root.getAttribute('data-world-handle-change'), drawn()], [[0, 0, 12], '12 mm', '12 mm', ['arrow z']]);
		handleIsAt([0, 0, 43]);
		// With the zoom key held it moves by any amount.
		to(12.04, FREE);
		assert.deepStrictEqual([scene.at(1, [0, 0, 0])[2].toFixed(2), change()?.replace(/(\.\d\d)\d* /, '$1 ')], ['12.04', '12.04 mm']);
		to(11.97);
		// The world was not turned, and nothing else was selected.
		assert.deepStrictEqual([scene.look, told.length, steps.length], [look, toldBefore, 0]);

		// Letting go writes the place into the world's file, as numbers, and nothing into the part's.
		pointer('pointerup', along(middle, 2, 11.97).x, along(middle, 2, 11.97).y);
		await built(2);
		assert.deepStrictEqual(steps.map(step => [step.label, step.resource.toString()]), [['Move lid', WORLD_RESOURCE.toString()]]);
		assert.deepStrictEqual([await read(WORLD_RESOURCE), await read(LID_RESOURCE)], [deviceText([0, 0, 12]), lidText(32)]);
		// The built world stands where the hand left it: no move is kept, the handle is at the new middle, and the lid is still selected.
		assert.deepStrictEqual([scene.moves.filter(move => !!move), change(), root.getAttribute('data-world-handle-change')], [[], undefined, null]);
		handleIsAt([0, 0, 43]);
		assert.strictEqual(selected().textContent, 'lid');
		assert.strictEqual(drawn().length, 9);

		// Escape during a drag puts the object back, and letting go then writes nothing.
		const next: BaseHalfWorldVec3 = [0, 0, 43];
		const x = (by: number) => along(next, 0, by);
		pointer('pointerdown', x(0).x, x(0).y);
		pointer('pointermove', x(5).x, x(5).y);
		assert.deepStrictEqual([scene.at(1, [0, 0, 0]), drawn()], [[5, 0, 0], ['arrow x']]);
		assert.strictEqual(key('Escape').defaultPrevented, true);
		assert.deepStrictEqual([scene.at(1, [0, 0, 0]), change(), drawn().length], [[0, 0, 0], undefined, 9]);
		handleIsAt(next);
		pointer('pointermove', x(9).x, x(9).y);
		pointer('pointerup', x(9).x, x(9).y);
		// The selection stays, which Escape would otherwise clear, and letting go elsewhere is no click.
		assert.deepStrictEqual([scene.at(1, [0, 0, 0]), selected().textContent], [[0, 0, 0], 'lid']);
		// A drag that ends where it began writes nothing either.
		pointer('pointerdown', x(0).x, x(0).y);
		pointer('pointermove', x(8).x, x(8).y);
		pointer('pointermove', x(0).x, x(0).y);
		pointer('pointerup', x(0).x, x(0).y);
		await timeout(150);
		assert.deepStrictEqual([steps.length, engine.builds.length, scene.at(1, [0, 0, 0]), selected().textContent], [1, 2, [0, 0, 0], 'lid']);
		assert.ok(handleAt());
	});

	test('a drag of a square moves the object in the plane of two axes, under the pointer, and writes the two numbers', async () => {
		const { scene, pointer, read, built, steps, select, change, drawn, handleIsAt, within } = await open();
		select('plate');
		const middle: BaseHalfWorldVec3 = [-35, -25, 1];
		const to = (by: BaseHalfWorldVec3) => within(middle, 2, by);
		pointer('pointerdown', to([0, 0, 0]).x, to([0, 0, 0]).y);
		pointer('pointermove', to([7.03, -3.28, 0]).x, to([7.03, -3.28, 0]).y);
		// By whole tenths along each axis; the third stays.
		assert.deepStrictEqual([scene.at(2, [-50, -40, 0]), change(), drawn()], [[-43, -43.3, 0], '7, -3.3 mm', ['square z']]);
		handleIsAt([-28, -28.3, 1]);
		pointer('pointerup', to([7.03, -3.28, 0]).x, to([7.03, -3.28, 0]).y);
		await built(2);
		assert.strictEqual(await read(WORLD_RESOURCE), BLOCKS.replace('"at": [-50, -40, 0]', '"at": [-43, -43.3, 0]'));
		assert.deepStrictEqual(steps.map(step => step.label), ['Move plate']);
		handleIsAt([-28, -28.3, 1]);
	});

	test('a drag of a ring turns the object about the middle of its box by steps of 15 degrees, and writes its turn and the place that keeps the middle where it was', async () => {
		const { scene, pointer, read, built, steps, select, change, drawn, handleIsAt, host } = await open();
		select('cap');
		const middle: BaseHalfWorldVec3 = [50, 18, 5];
		const ring = (degrees: number) => onHandle(scene.look!, middle, { kind: 'ring', axis: 2 }, degrees);
		pointer('pointerdown', ring(0).x, ring(0).y);
		for (const degrees of [10, 20, 30, 40, 50]) {
			pointer('pointermove', ring(degrees).x, ring(degrees).y);
		}
		// 50 degrees is nearest to 45; with the zoom key held the turn goes by tenths.
		assert.deepStrictEqual([change(), drawn()], ['45°', ['ring z']]);
		handleIsAt(middle);
		pointer('pointermove', ring(50).x, ring(50).y, FREE);
		assert.ok(/^(49|50|51)(\.\d)?°$/.test(change() ?? ''), change());
		for (const degrees of [60, 70, 80, 90]) {
			pointer('pointermove', ring(degrees).x, ring(degrees).y);
		}
		assert.strictEqual(change(), '90°');
		// The corner of the cap that was nearest to the origin is drawn a quarter turn about the middle on.
		assert.deepStrictEqual(scene.at(1, [40, 8, 0]), [60, 8, 0]);
		pointer('pointerup', ring(90).x, ring(90).y);
		await built(2);
		// The turn is written, and the numbers of the place that changed: the second was 8 and is 8 again, so its expression stays.
		assert.strictEqual(await read(WORLD_RESOURCE), BLOCKS.replace('{ "name": "cap", "at": [40, "gap * 2", 0], "steps"', '{ "name": "cap", "at": [60, "gap * 2", 0], "rotate": [0, 0, 90], "steps"'));
		assert.deepStrictEqual(steps.map(step => step.label), ['Turn cap']);
		// One undo puts the file back, byte for byte.
		host.undo();
		await built(3);
		assert.strictEqual(await read(WORLD_RESOURCE), BLOCKS);
		handleIsAt(middle);

		// Escape during a turn writes nothing.
		pointer('pointerdown', ring(0).x, ring(0).y);
		pointer('pointermove', ring(35).x, ring(35).y);
		assert.strictEqual(change(), '30°');
		// A whole turn and back to where it began moves nothing, and a turn the other way is negative.
		pointer('pointermove', ring(-30).x, ring(-30).y);
		assert.strictEqual(change(), '-30°');
		pointer('pointermove', ring(0).x, ring(0).y);
		pointer('pointerup', ring(0).x, ring(0).y);
		await timeout(100);
		assert.deepStrictEqual([steps.length, await read(WORLD_RESOURCE)], [0, BLOCKS]);
	});

	test('an object without a place is given the list it needs, and an expression in the coordinate that moved gives way to the number', async () => {
		const { drag, read, built, steps, select, along } = await open();
		select('cap');
		drag(along([50, 18, 5], 1, 0), along([50, 18, 5], 1, -7.5));
		await built(2);
		assert.strictEqual(await read(WORLD_RESOURCE), BLOCKS.replace('"at": [40, "gap * 2", 0]', '"at": [40, 0.5, 0]'));
		select('block');
		drag(along([10, 10, 10], 0, 0), along([10, 10, 10], 0, 3.2));
		await built(3);
		assert.strictEqual(await read(WORLD_RESOURCE), BLOCKS.replace('"at": [40, "gap * 2", 0]', '"at": [40, 0.5, 0]').replace('{ "name": "block", "steps"', '{ "name": "block", "at": [3.2, 0, 0], "steps"'));
		assert.deepStrictEqual(steps.map(step => step.label), ['Move cap', 'Move block']);
		assert.deepStrictEqual(readBaseHalfWorld(await read(WORLD_RESOURCE)).world!.objects.map(object => object.at), [[3.2, 0, 0], [40, 0.5, 0], [-50, -40, 0]]);
	});

	test('a press on the handle that goes no farther than a click is a click on what lies under it, and changes nothing where nothing does', async () => {
		const { scene, press, pointer, select, selected, steps, handleAt, drag, until } = await open(deviceText(), lidText(32));
		select('lid');
		assert.strictEqual(selected().textContent, 'lid');
		// The z square lies over the lid's top: a click there selects the face.
		const square = onHandle(scene.look!, [0, 0, 31], { kind: 'square', axis: 2 });
		press(square.x, square.y);
		assert.strictEqual(selected().textContent, 'lidplate.+z');
		// A press that trembles by less than a click does is a click still, and moves nothing.
		select('shell');
		select('lid');
		pointer('pointerdown', square.x, square.y);
		pointer('pointermove', square.x + 2, square.y + 1);
		assert.deepStrictEqual(scene.moves.filter(move => !!move), []);
		pointer('pointerup', square.x + 2, square.y + 1);
		assert.strictEqual(selected().textContent, 'lidplate.+z');
		// A press beside the handle on nothing selects the world, as without one.
		press(3, 3);
		assert.deepStrictEqual([selected().classList.contains('hidden'), handleAt(), steps.length], [true, undefined, 0]);
		// A drag there turns the world and moves nothing.
		const turn = scene.look!.turn;
		drag({ x: 3, y: 3 }, { x: 90, y: 3 });
		await until(() => scene.look!.turn !== turn, 'the turned world');
		assert.deepStrictEqual([steps.length, scene.moves.filter(move => !!move)], [0, []]);
	});

	test('a click whose press was on the handle over nothing leaves the selection as it is', async () => {
		const { scene, press, select, selected, handleAt, root } = await open(BLOCKS);
		// The plate lies at the edge of the view: the z arrow of its handle stands over nothing.
		select('plate');
		const arrow = onHandle(scene.look!, [-35, -25, 1], { kind: 'arrow', axis: 2 });
		press(arrow.x, arrow.y);
		assert.deepStrictEqual([selected().textContent, !!handleAt()], ['plate', true]);
		// The same place without a handle selects the world.
		select('block');
		press(arrow.x, arrow.y);
		assert.deepStrictEqual([selected().classList.contains('hidden'), root.getAttribute('data-world-handle')], [true, null]);
	});

	test('a change that is refused puts the object back and says why; a build that comes during a drag ends it', async () => {
		const { scene, pointer, drag, write, built, steps, refusal, root, select, along, change, until, handleIsAt, read } = await open();
		select('plate');
		const middle: BaseHalfWorldVec3 = [-35, -25, 1];
		refusal.reason = 'Save \'enclosure.world.json\' before it is changed.';
		drag(along(middle, 0, 0), along(middle, 0, 6));
		// Until the answer, it stays where the hand left it; then it goes back.
		assert.deepStrictEqual(scene.at(2, [0, 0, 0]), [6, 0, 0]);
		await until(() => root.querySelector('.basehalf-world-view-numbers-notice:not(.hidden)')?.textContent === refusal.reason, 'why it was not written');
		assert.deepStrictEqual([scene.at(2, [0, 0, 0]), steps.length, await read(WORLD_RESOURCE)], [[0, 0, 0], 0, BLOCKS]);
		handleIsAt(middle);
		refusal.reason = undefined;

		// An agent changes the file while the arrow is dragged: what the file has is shown, and letting go writes nothing.
		pointer('pointerdown', along(middle, 0, 0).x, along(middle, 0, 0).y);
		pointer('pointermove', along(middle, 0, 9).x, along(middle, 0, 9).y);
		assert.strictEqual(change(), '9 mm');
		await write(BLOCKS.replace('[-50, -40, 0]', '[-50, -40, 5]'));
		await built(2);
		assert.deepStrictEqual([scene.at(2, [0, 0, 0]), change()], [[0, 0, 0], undefined]);
		handleIsAt([-35, -25, 6]);
		pointer('pointermove', along(middle, 0, 12).x, along(middle, 0, 12).y);
		pointer('pointerup', along(middle, 0, 12).x, along(middle, 0, 12).y);
		await timeout(100);
		assert.deepStrictEqual([steps.length, await read(WORLD_RESOURCE)], [0, BLOCKS.replace('[-50, -40, 0]', '[-50, -40, 5]')]);
	});

	test('an object that is hidden has no handle, and neither have several while one of them is hidden', async () => {
		const { root, select, handleAt } = await open();
		const hide = (name: string) => root.querySelector<HTMLButtonElement>(`.basehalf-world-view-object-row[data-object="${name}"] [data-testid="world-object-hide"]`)!.click();
		select('block');
		assert.ok(handleAt());
		hide('block');
		assert.strictEqual(handleAt(), undefined);
		select('cap');
		assert.ok(handleAt());
		select('block', true);
		assert.strictEqual(handleAt(), undefined);
		hide('block');
		assert.ok(handleAt());
	});

	test('with Shift held a click adds an object to what is selected and takes it out, in the view and on its row, and agents see them all', async () => {
		const { root, scene, press, told, select, selected, handleIsAt, handleAt, write, built, key, interactions } = await open();
		const rows = () => [...root.querySelectorAll('.basehalf-world-view-object-row.selected')].map(row => row.getAttribute('data-object'));
		const quiet = () => root.querySelector('.basehalf-world-view-numbers-quiet:not(.hidden)')?.textContent;
		const top = (point: BaseHalfWorldVec3) => inView(scene.look!, point);
		// A click on the block's top selects the face; one on the cap's with Shift selects both, and no face.
		press(top([3, 3, 20]).x, top([3, 3, 20]).y);
		assert.strictEqual(selected().textContent, 'blockbody.+z');
		press(top([57, 25, 10]).x, top([57, 25, 10]).y, SHIFT);
		assert.deepStrictEqual([selected().textContent, selected().getAttribute(BASEHALF_HOVER_ATTRIBUTE), selected().getAttribute('aria-label'), quiet()], ['2 objects', 'block, cap', '2 objects: block, cap', '2 objects selected']);
		assert.deepStrictEqual(told.at(-1), { path: 'enclosure.world.json', world: { objects: [{ object: 'block' }, { object: 'cap' }] } });
		// The edges of each are drawn stronger, and no face is tinted; the rows of both are marked; the panel has the place of neither.
		assert.deepStrictEqual([scene.marks.map(mark => [mark.body, mark.faces.length, mark.lines.length]), rows(), root.querySelector('[data-row="at"]')], [[[0, 0, scene.bodies[0]!.mesh.edges.length], [1, 0, scene.bodies[1]!.mesh.edges.length]], ['block', 'cap'], null]);
		// One handle, at the middle of the box around both: x from 0 to 60, y from 0 to 28, z from 0 to 20.
		handleIsAt([30, 14, 10]);
		// The row of the third, with Shift, adds it; a second such click takes it out.
		const name = root.querySelector<HTMLButtonElement>('.basehalf-world-view-object-row[data-object="plate"] .basehalf-world-view-object-name')!;
		const click = (more: MouseEventInit = {}) => name.dispatchEvent(new MouseEvent('click', { bubbles: true, ...more }));
		const before = interactions();
		click(SHIFT);
		assert.deepStrictEqual([selected().textContent, rows(), interactions() - before], ['3 objects', ['block', 'cap', 'plate'], 1]);
		click(SHIFT);
		assert.deepStrictEqual([selected().textContent, rows()], ['2 objects', ['block', 'cap']]);
		// Shift on nothing changes nothing, and on one that is selected it takes that one out.
		press(3, 3, SHIFT);
		assert.strictEqual(selected().textContent, '2 objects');
		press(top([3, 3, 20]).x, top([3, 3, 20]).y, SHIFT);
		assert.deepStrictEqual([selected().textContent, told.at(-1)], ['cap', { path: 'enclosure.world.json', world: { object: 'cap' } }]);
		// Without Shift a click selects what it meets alone.
		select('block', true);
		assert.strictEqual(selected().textContent, '2 objects');
		click();
		assert.strictEqual(selected().textContent, 'plate');

		// After a build the objects that are still there stay selected.
		select('block', true);
		select('cap', true);
		assert.deepStrictEqual((told.at(-1) as { world: object }).world, { objects: [{ object: 'plate' }, { object: 'block' }, { object: 'cap' }] });
		await write(BLOCKS.replace(/\t\t\{ "name": "block".*\n/, ''));
		await built(2);
		assert.deepStrictEqual([selected().textContent, (told.at(-1) as { world: object }).world], ['2 objects', { objects: [{ object: 'plate' }, { object: 'cap' }] }]);
		assert.ok(handleAt());
		// Escape clears them all.
		key('Escape');
		assert.deepStrictEqual([(told.at(-1) as { world: object }).world, scene.marks, handleAt()], [{}, [], undefined]);
	});

	test('the handle moves and turns several objects together, and Delete removes them, each as one step of undo', async () => {
		const { view, scene, drag, pointer, read, built, steps, told, select, change, handleIsAt, along, host, selected } = await open();
		select('block');
		select('cap', true);
		const middle: BaseHalfWorldVec3 = [30, 14, 10];
		handleIsAt(middle);
		drag(along(middle, 2, 0), along(middle, 2, 5));
		// Both are drawn where the hand left them until the world is built.
		assert.deepStrictEqual([scene.at(0, [0, 0, 0]), scene.at(1, [0, 0, 0]), scene.moves[2]], [[0, 0, 5], [0, 0, 5], undefined]);
		await built(2);
		const moved = BLOCKS.replace('{ "name": "block", "steps"', '{ "name": "block", "at": [0, 0, 5], "steps"').replace('"at": [40, "gap * 2", 0]', '"at": [40, "gap * 2", 5]');
		assert.deepStrictEqual([await read(WORLD_RESOURCE), steps.map(step => step.label)], [moved, ['Move 2 objects']]);
		assert.strictEqual(selected().textContent, '2 objects');
		handleIsAt([30, 14, 15]);

		// A turn about the middle of the box around both: each goes around it, and each is turned.
		const ring = (degrees: number) => onHandle(scene.look!, [30, 14, 15], { kind: 'ring', axis: 2 }, degrees);
		pointer('pointerdown', ring(0).x, ring(0).y);
		for (const degrees of [30, 60, 90, 120, 150, 180]) {
			pointer('pointermove', ring(degrees).x, ring(degrees).y);
		}
		assert.strictEqual(change(), '180°');
		pointer('pointerup', ring(180).x, ring(180).y);
		await built(3);
		assert.deepStrictEqual(steps.map(step => step.label), ['Move 2 objects', 'Turn 2 objects']);
		// Half a turn about (30, 14): the block's origin (0, 0) goes to (60, 28), and the cap's (40, 8) to (20, 20).
		assert.deepStrictEqual(readBaseHalfWorld(await read(WORLD_RESOURCE)).world!.objects.map(object => [object.name, object.at, object.rotate]), [
			['block', [60, 28, 5], [0, 0, 180]],
			['cap', [20, 20, 5], [0, 0, 180]],
			['plate', [-50, -40, 0], [0, 0, 0]]
		]);
		// One undo for both.
		host.undo();
		await built(4);
		assert.strictEqual(await read(WORLD_RESOURCE), moved);

		// Delete takes both out of the file as one step, and nothing is selected afterwards.
		view.focus();
		view.removeSelectedObjects();
		await built(5);
		assert.deepStrictEqual([readBaseHalfWorld(await read(WORLD_RESOURCE)).world!.objects.map(object => object.name), steps.map(step => step.label), (told.at(-1) as { world: object }).world], [['plate'], ['Move 2 objects', 'Remove 2 objects'], {}]);
		host.undo();
		await built(6);
		assert.strictEqual(await read(WORLD_RESOURCE), moved);
	});

	test('a second drag before the world is built goes on from where the first left the object', async () => {
		const { scene, drag, read, built, steps, select, along, handleIsAt, until } = await open();
		select('plate');
		drag(along([-35, -25, 1], 0, 0), along([-35, -25, 1], 0, 10));
		handleIsAt([-25, -25, 1]);
		drag(along([-25, -25, 1], 1, 0), along([-25, -25, 1], 1, 4));
		assert.deepStrictEqual(scene.at(2, [-50, -40, 0]), [-40, -36, 0]);
		await until(() => steps.length === 2, 'both drags written');
		await built(3);
		assert.deepStrictEqual([steps.map(step => step.label), readBaseHalfWorld(await read(WORLD_RESOURCE)).world!.objects[2].at], [['Move plate', 'Move plate'], [-40, -36, 0]]);
		handleIsAt([-25, -21, 1]);
	});
});
