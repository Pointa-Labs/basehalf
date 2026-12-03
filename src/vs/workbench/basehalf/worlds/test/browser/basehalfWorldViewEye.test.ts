/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { mainWindow } from '../../../../../base/browser/window.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { BaseHalfWorldVec3 } from '../../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { BASEHALF_HOVER_ATTRIBUTE } from '../../../ui/common/basehalfHover.js';
import { baseHalfWorldAxisDirection, baseHalfWorldOpeningDirection, fitBaseHalfWorldLook, IBaseHalfWorldLook, IBaseHalfWorldViewPoint, isBaseHalfWorldLookParallel } from '../../common/basehalfWorldLook.js';
import { createWorldView, inView, VIEW_SIZE } from './basehalfWorldViewHarness.js';

/** The next frame of the window, in which a change of the look is drawn. */
const frame = () => new Promise(resolve => mainWindow.requestAnimationFrame(resolve));

/** A wide plate, and a small block that stands on it near a corner. */
const PLATE_AND_BLOCK = JSON.stringify({
	world: 1,
	objects: [
		{ name: 'plate', steps: [{ name: 'body', do: 'box', from: [-100, -80, -4], to: [100, 80, 0] }] },
		{ name: 'block', steps: [{ name: 'body', do: 'box', from: [70, -70, 0], to: [90, -50, 24] }] }
	]
});

suite('BaseHalf: the eye of the world view, the ground, and the axes at its corner (D215)', () => {
	const store = ensureNoDisposablesAreLeakedInTestSuite();

	async function open(text = PLATE_AND_BLOCK, motionReduced = true) {
		const harness = await createWorldView(store, text, undefined, false, 'beside', motionReduced);
		await harness.view.open(harness.state);
		const zoom = () => harness.root.querySelector('[data-testid="world-zoom-value"]')!.textContent;
		const axis = (name: string) => harness.root.querySelector<HTMLButtonElement>(`[data-testid="world-axes"] [data-axis="${name}"]`)!;
		const look = async () => {
			await frame();
			return harness.scene.look!;
		};
		const turnBy = async (dx: number, dy: number) => {
			harness.drag({ x: 400, y: 300 }, { x: 400 + dx, y: 300 + dy });
			return look();
		};
		return { ...harness, zoom, axis, look, turnBy };
	}

	/** Whether two places of the view are the same to a tenth of a pixel. */
	const same = (one: IBaseHalfWorldViewPoint, other: IBaseHalfWorldViewPoint, what: string, within = 0.1) => assert.ok(Math.hypot(one.x - other.x, one.y - other.y) < within, `${what}: ${one.x.toFixed(2)} ${one.y.toFixed(2)} and ${other.x.toFixed(2)} ${other.y.toFixed(2)}`);

	test('a turn is about the middle of what the look was fitted to, and after a hand has gone into the world about the body in the middle of the view, which stays where it is; z stays up', async () => {
		const { scene, turnBy, told, pointer, look, view, doubleClick, root } = await open();
		const opening = scene.look!;
		const toldBefore = told.length;
		// As the world opened, the turn is about the middle of the box around the plate and the block.
		const middle: BaseHalfWorldVec3 = [0, 0, 10];
		const turned = await turnBy(120, -40);
		assert.ok(turned.turn < opening.turn && turned.tilt < opening.tilt);
		same(inView(turned, middle), inView(opening, middle), 'the middle of the bodies');
		// With near and far, and with nothing selected by it.
		assert.deepStrictEqual([turned.focal, isBaseHalfWorldLookParallel(turned), told.length], [opening.focal, false, toldBefore]);

		// A hand moves the world, so that another place of the plate is in the middle: that is what the next turn is about.
		pointer('pointerdown', 400, 300, { button: 2 });
		pointer('pointermove', 380, 295, { button: 2 });
		pointer('pointermove', 340, 290, { button: 2 });
		pointer('pointerup', 340, 290, { button: 2 });
		const moved = await look();
		const place = view.pick({ x: 400, y: 300 })!.point;
		same(inView(moved, place), { x: 400, y: 300 }, 'the place in the middle');
		const again = await turnBy(-70, 25);
		same(inView(again, place), { x: 400, y: 300 }, 'the place after the turn');

		// The object of a look at one object: about the middle of its box.
		view.fit();
		const fitted = await look();
		const block = inView(fitted, [80, -60, 24]);
		doubleClick(block.x, block.y);
		const focused = await look();
		const around = await turnBy(50, 30);
		same(inView(around, [80, -60, 12]), inView(focused, [80, -60, 12]), 'the middle of the block');
		// A hidden object is no part of it.
		root.querySelector<HTMLButtonElement>('.basehalf-world-view-object-row[data-object="block"] [data-testid="world-object-hide"]')!.click();
		view.fit();
		const plate = await look();
		same(inView(await turnBy(50, 30), [0, 0, -2]), inView(plate, [0, 0, -2]), 'the middle of the plate');

		// A drag up and down stops before the eye is straight above.
		pointer('pointerdown', 400, 300);
		pointer('pointermove', 400, 2300);
		pointer('pointerup', 400, 2300);
		const top = await look();
		assert.ok(top.tilt < Math.PI / 2 && top.tilt > Math.PI / 2 - 0.02, String(top.tilt));
	});

	test('a move carries what is under the pointer as far as the pointer goes, and a zoom keeps what is under the pointer there', async () => {
		const { scene, stage, pointer, look } = await open();
		const corner: BaseHalfWorldVec3 = [90, -70, 24];
		const before = inView(scene.look!, [80, -60, 24]);
		// A drag with the right button, from the middle of the block's top.
		pointer('pointerdown', before.x, before.y, { button: 2 });
		pointer('pointermove', before.x - 60, before.y - 25, { button: 2 });
		pointer('pointermove', before.x - 150, before.y - 90, { button: 2 });
		pointer('pointerup', before.x - 150, before.y - 90, { button: 2 });
		const moved = await look();
		same(inView(moved, [80, -60, 24]), { x: before.x - 150, y: before.y - 90 }, 'the block after the move');
		// A pinch at a corner of the block: the corner stays, and the world around it is drawn larger.
		const at = inView(moved, corner);
		const box = stage.getBoundingClientRect();
		for (const deltaY of [-8, -8, -8, -8]) {
			stage.dispatchEvent(new WheelEvent('wheel', { clientX: box.left + at.x, clientY: box.top + at.y, deltaY, ctrlKey: true, bubbles: true, cancelable: true }));
		}
		const zoomed = await look();
		assert.ok(zoomed.scale > moved.scale * 1.2);
		// What is under the pointer is on a face of the block, so the corner itself may be off by what the pointer misses it by.
		same(inView(zoomed, corner), at, 'the corner under the pinch', 1.5);
		// The eye went nearer to it: how wide the view looks is as the fit gave it.
		assert.strictEqual(zoomed.focal, moved.focal);
		// A scroll of two fingers moves by what it says where the pointer rests.
		const held = inView(zoomed, corner);
		stage.dispatchEvent(new WheelEvent('wheel', { clientX: box.left + held.x, clientY: box.top + held.y + 3, deltaX: 12, deltaY: 30, bubbles: true, cancelable: true }));
		const scrolled = await look();
		same(inView(scrolled, corner), { x: held.x - 12, y: held.y - 30 }, 'the corner after the scroll', 2);
	});

	test('a press on an end of the axes looks straight along it without near and far, a second press from the other side, and a turn gives near and far back', async () => {
		const { root, axis, scene, look, turnBy, stage, view, zoom } = await open();
		const figure = root.querySelector<HTMLElement>('[data-testid="world-axes"]')!;
		assert.deepStrictEqual([figure.classList.contains('hidden'), figure.getAttribute('role'), figure.getAttribute('aria-label'), [...figure.querySelectorAll('button')].map(button => button.getAttribute('data-axis'))], [false, 'group', 'Axes', ['+x', '-x', '+y', '-y', '+z', '-z']]);
		assert.deepStrictEqual([axis('+x').getAttribute('aria-label'), axis('+x').getAttribute(BASEHALF_HOVER_ATTRIBUTE), axis('+x').hasAttribute('title'), axis('+x').textContent, axis('-x').textContent], ['Look from +x', 'Look from +x', false, 'x', '']);
		const opening = scene.look!;
		view.focus();
		const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
		axis('+z').dispatchEvent(down);
		axis('+z').click();
		const above = await look();
		assert.deepStrictEqual([down.defaultPrevented, mainWindow.document.activeElement === stage], [true, true]);
		// The whole world, which the opening look shows, is fitted to the view from there.
		const fittedAlong = (axisOfEnd: 0 | 1 | 2, sign: 1 | -1) => fitBaseHalfWorldLook(baseHalfWorldAxisDirection({ axis: axisOfEnd, sign }), scene.bodies.map(body => body!.mesh.positions), VIEW_SIZE, VIEW_SIZE.width, true);
		assert.deepStrictEqual([above, zoom(), isBaseHalfWorldLookParallel(above)], [fittedAlong(2, 1), '100%', true]);
		// Two bars of one length, one behind the other, are as long.
		const length = (at: IBaseHalfWorldLook, z: number) => Math.hypot(inView(at, [90, -70, z]).x - inView(at, [70, -70, z]).x, inView(at, [90, -70, z]).y - inView(at, [70, -70, z]).y);
		assert.ok(Math.abs(length(above, 24) - length(above, -4)) < 1e-6 && length(opening, 24) > length(opening, -4) + 1, `${length(above, 24)} ${length(above, -4)}`);
		// x to the right and y up.
		assert.ok(inView(above, [90, 0, 0]).x > inView(above, [-90, 0, 0]).x && inView(above, [0, 70, 0]).y < inView(above, [0, -70, 0]).y);
		// The same end once more looks from the other side.
		axis('+z').click();
		assert.deepStrictEqual(await look(), fittedAlong(2, -1));
		axis('-y').click();
		const front = await look();
		assert.deepStrictEqual([front, front.turn, front.tilt], [fittedAlong(1, -1), -Math.PI / 2, 0]);
		assert.ok(inView(front, [0, 0, 20]).y < inView(front, [0, 0, 0]).y);
		// Moving and zooming keep it, and Fit fits it as it is.
		view.zoomBy(1);
		assert.strictEqual(isBaseHalfWorldLookParallel(await look()), true);
		view.fit();
		const fitted = await look();
		assert.deepStrictEqual([fitted, zoom()], [fitBaseHalfWorldLook({ turn: -Math.PI / 2, tilt: 0 }, scene.bodies.map(body => body!.mesh.positions), VIEW_SIZE, VIEW_SIZE.width, true), '100%']);
		// A turn gives near and far back, as wide as the last fit with near and far saw.
		const turned = await turnBy(30, 20);
		assert.deepStrictEqual([isBaseHalfWorldLookParallel(turned), turned.turn < front.turn, turned.tilt > 0], [false, true, true]);
		assert.ok(Math.abs(turned.focal / fitBaseHalfWorldLook({ turn: -Math.PI / 2, tilt: 0 }, scene.bodies.map(body => body!.mesh.positions), VIEW_SIZE)!.focal - 1) < 1e-9);
		// A turned look is of the whole world still, however far the turn took its ends out of the view.
		axis('+x').click();
		assert.deepStrictEqual(await look(), fittedAlong(0, 1));
	});

	test('a look along an axis is of the object that was looked at, of the world while all of it is in the view, and otherwise of what is in the middle', async () => {
		const { axis, scene, look, view, doubleClick, pointer, zoom } = await open();
		const positions = scene.bodies.map(body => body!.mesh.positions);
		const along = (of: readonly Float32Array[], axisOfEnd: 0 | 1 | 2, sign: 1 | -1) => fitBaseHalfWorldLook(baseHalfWorldAxisDirection({ axis: axisOfEnd, sign }), of, VIEW_SIZE, VIEW_SIZE.width, true)!;
		// The block that was looked at is fitted from each side, and from the one it is turned to.
		const top = inView(scene.look!, [80, -60, 24]);
		doubleClick(top.x, top.y);
		await look();
		axis('+z').click();
		assert.deepStrictEqual(await look(), along([positions[1]], 2, 1));
		axis('+x').click();
		assert.deepStrictEqual(await look(), along([positions[1]], 0, 1));
		// 100% is the size of the whole world still.
		assert.notStrictEqual(zoom(), '100%');
		// The world made smaller by hand is all in the view: it is fitted.
		view.fit();
		view.zoomBy(-3);
		await look();
		axis('-y').click();
		assert.deepStrictEqual([await look(), zoom()], [along(positions, 1, -1), '100%']);
		// A hand goes into the world, to a corner of the plate that the view shows large: what is in the middle stays there at its size.
		view.fit();
		await look();
		axis('+z').click();
		const above = await look();
		const corner: BaseHalfWorldVec3 = [-90, 70, 0];
		const at = inView(above, corner);
		pointer('pointerdown', at.x, at.y, { button: 2 });
		pointer('pointermove', at.x + 40, at.y + 40, { button: 2 });
		pointer('pointermove', 400, 300, { button: 2 });
		pointer('pointerup', 400, 300, { button: 2 });
		view.zoomBy(4);
		const near = await look();
		same(inView(near, corner), { x: 400, y: 300 }, 'the corner in the middle');
		axis('-y').click();
		const front = await look();
		same(inView(front, corner), { x: 400, y: 300 }, 'the corner from the front');
		assert.deepStrictEqual([front.scale, front.turn, front.tilt, isBaseHalfWorldLookParallel(front)], [near.scale, -Math.PI / 2, 0, true]);
	});

	test('the axes at the corner lie as they lie in the view, what is nearer to the eye over what is farther', async () => {
		const { axis, root, look } = await open();
		const place = (name: string) => {
			const [, x, y] = /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(axis(name).style.transform)!;
			return { x: Number(x), y: Number(y), order: Number(axis(name).style.zIndex), behind: axis(name).classList.contains('behind') };
		};
		const covered = () => [...root.querySelectorAll('.basehalf-world-view-axis-end.covered')].map(end => end.getAttribute('data-axis'));
		assert.deepStrictEqual(covered(), []);
		// The opening view: x to the right and down, y to the right and up, z up.
		assert.ok(place('+x').x > 5 && place('+x').y > 5 && place('+y').x > 5 && place('+y').y < -5 && Math.abs(place('+z').x) < 0.1 && place('+z').y < -15, JSON.stringify(['+x', '+y', '+z'].map(place)));
		assert.deepStrictEqual([place('+x').behind, place('+y').behind, place('-y').behind, place('+z').order > place('-z').order], [false, true, false, true]);
		// Each end and the one opposite lie on one line through the middle.
		for (const name of ['x', 'y', 'z']) {
			assert.ok(Math.abs(place(`+${name}`).x + place(`-${name}`).x) < 0.02 && Math.abs(place(`+${name}`).y + place(`-${name}`).y) < 0.02);
		}
		axis('+x').click();
		await look();
		// Straight from the right: y to the right, z up, and x at the eye in the middle, over the others.
		assert.ok(Math.abs(place('+x').x) < 0.02 && Math.abs(place('+x').y) < 0.02 && place('+y').x > 27 && place('+z').y < -27);
		assert.deepStrictEqual([place('+x').order, place('-x').order, covered()], [5, 0, ['-x']]);
		// From the other side the end with the letter is the one that is covered: no piece of the letter is seen beside the ring.
		axis('-x').click();
		await look();
		assert.deepStrictEqual([place('+x').order, covered()], [0, ['+x']]);
		const lines = [...root.querySelectorAll<SVGLineElement>('.basehalf-world-view-axes-lines line')].map(line => line.getAttribute('class'));
		assert.deepStrictEqual(lines.slice().sort(), ['x', 'y', 'z']);
	});

	test('a double click on an object, in the view or on its row, fits the look to it from where the world is seen, and Fit goes back to the whole world', async () => {
		const { scene, root, doubleClick, zoom, view, look, told } = await open();
		const whole = scene.look!;
		assert.strictEqual(zoom(), '100%');
		const at = inView(whole, [80, -60, 24]);
		doubleClick(at.x, at.y);
		const focused = await look();
		const expected = fitBaseHalfWorldLook(baseHalfWorldOpeningDirection(), [scene.bodies[1]!.mesh.positions], VIEW_SIZE)!;
		assert.deepStrictEqual(focused, expected);
		// The zoom is a share of the size at which the whole world fits.
		assert.strictEqual(zoom(), `${Math.round(expected.scale / whole.scale * 100)}%`);
		// The clicks of it select the face, as clicks do.
		assert.strictEqual((told.at(-1) as { world: { object?: string } }).world.object, 'block');
		// From another direction: the look at the plate by its row keeps the direction.
		const name = root.querySelector<HTMLButtonElement>('.basehalf-world-view-object-row[data-object="plate"] .basehalf-world-view-object-name')!;
		name.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
		assert.deepStrictEqual(await look(), fitBaseHalfWorldLook(baseHalfWorldOpeningDirection(), [scene.bodies[0]!.mesh.positions], VIEW_SIZE));
		view.fit();
		assert.deepStrictEqual([await look(), zoom()], [whole, '100%']);
		// A double click on nothing does what its two clicks do.
		doubleClick(3, 3);
		assert.deepStrictEqual([await look(), (told.at(-1) as { world: object }).world], [whole, {}]);
	});

	test('the grid on the ground is drawn in Arrange, a click passes it, and no look is fitted to it', async () => {
		const { scene, press, told, root } = await open();
		assert.deepStrictEqual([scene.ground, root.getAttribute('data-world-mode')], [true, 'arrange']);
		// Beside the plate the ground alone is under the pointer: a click selects the world.
		const beside = inView(scene.look!, [100, 80, 0]);
		press(beside.x + 40, beside.y);
		assert.deepStrictEqual((told.at(-1) as { world: object }).world, {});
		assert.deepStrictEqual(scene.look, fitBaseHalfWorldLook(baseHalfWorldOpeningDirection(), scene.bodies.map(body => body!.mesh.positions), VIEW_SIZE));
	});

	test('a look that goes to its place is there in a fifth of a second, and a gesture on the way takes over from where it is', async () => {
		const { scene, view, axis, until, drag, look, zoom } = await open(PLATE_AND_BLOCK, false);
		const opening = scene.look!;
		axis('+z').click();
		await until(() => scene.look!.tilt !== opening.tilt, 'the look on its way');
		await until(() => scene.look!.tilt === Math.PI / 2, 'the look from above');
		// It went through looks between, with near and far going.
		const between = scene.looks.filter(each => each.tilt > opening.tilt && each.tilt < Math.PI / 2);
		assert.ok(between.length > 0 && between.every((each, index) => index === 0 || (each.tilt >= between[index - 1].tilt && each.focal >= between[index - 1].focal)), between.map(each => `${each.tilt} ${each.focal}`).join(', '));
		assert.strictEqual(isBaseHalfWorldLookParallel(scene.look!), true);
		// A drag on the way to another look takes over: the look does not arrive there.
		axis('+x').click();
		await until(() => scene.look!.tilt < Math.PI / 2, 'the look on its way to the side');
		drag({ x: 400, y: 300 }, { x: 430, y: 300 });
		const taken = await look();
		await new Promise(resolve => setTimeout(resolve, 260));
		assert.deepStrictEqual([await look(), isBaseHalfWorldLookParallel(taken)], [taken, false]);
		// A zoom about the middle is at once, and the opening was: the first picture had the fitted look.
		view.zoomBy(1);
		assert.ok(Math.abs((await look()).scale / taken.scale - 1.25) < 1e-9);
		assert.deepStrictEqual(scene.looks[0], fitBaseHalfWorldLook(baseHalfWorldOpeningDirection(), scene.bodies.map(body => body!.mesh.positions), VIEW_SIZE));
		assert.ok(/%$/.test(zoom() ?? ''));
	});
});
