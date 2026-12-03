/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// Changing a world by hand (docs/specs/worlds.md, "Changing a world by hand" and "Where objects share space"):
// a number typed into the panel is one value of the file and one step of undo, an arrow key changes a number of
// the step that made the clicked face, a drag of the handle writes where an object stands, of one or of several at
// once, Delete takes objects out of the file, and the space two objects share is drawn in the colour of a problem.

import fs from 'fs';
import path from 'path';
import process from 'process';
import { logsPath, workspacePath } from '../../context.mts';
import { installAgentSkill, readSelectionRecord, SELECTION_RECORD_HEADER } from '../../lib/agentSkill.mts';
import { assertCardDetail } from '../../lib/cardDetail.mts';
import { decodePng } from '../../lib/png.mts';
import { quickOpen } from '../../lib/quickInput.mts';
import { waitForReading, waitUntil } from '../../lib/steps.mts';

const PART_PATH = 'measured.world.json';
const GADGET_PATH = 'gadget.world.json';
const GADGET_LID_PATH = 'gadget-lid.world.json';

const COMMAND = process.platform === 'darwin' ? 'Meta' : 'Control';

/** Criterion 16: how long a typed number may take to show in the world, in milliseconds. */
const SHOWN_LIMIT_MS = 1000;

/** The measured part of the specification, as a person and an agent leave a file: with comments of both kinds. */
const PART_WORLD = `// The lower shell of a small desk device.
{
	"world": 1,
	"parameters": { "wall": 2, "length": 100, "post_x": "length/2 - 10" }, // post_x: where the posts stand
	"objects": [
		{
			"name": "shell",
			"color": "#d9dde2",
			"steps": [
				{ "name": "body", "do": "box", "from": ["-length/2", -35, 0], "to": ["length/2", 35, 30] },
				{ "name": "corners", "do": "fillet", "edges": { "along": "z" }, "radius": 8 },
				{ "name": "rim", "do": "fillet", "edges": { "around": "body.-z" }, "radius": 3 },
				/* The wall is the parameter. */
				{ "name": "hollow", "do": "shell", "wall": "wall", "open": ["body.+z"] },
				{ "name": "post", "do": "cylinder", "from": ["post_x", 25, "wall"], "to": ["post_x", 25, 22], "radius": 3.5,
					"copies": [[0, -50, 0], ["-2 * post_x", 0, 0], ["-2 * post_x", -50, 0]] },
				{ "name": "hole", "do": "cylinder", "mode": "cut", "from": ["post_x", 25, 10], "to": ["post_x", 25, 22], "radius": 1.25,
					"copies": [[0, -50, 0], ["-2 * post_x", 0, 0], ["-2 * post_x", -50, 0]] },
				{ "name": "usb", "do": "extrude", "mode": "cut", "plane": "yz", "at": ["length/2 - 6", 0, 12], "profile": { "slot": [9, 3.4] }, "span": [0, 12] },
				{ "name": "vent", "do": "cylinder", "mode": "cut", "from": [-15, -41, 15], "to": [-15, -29, 15], "radius": 1.5,
					"copies": [[10, 0, 0], [20, 0, 0], [30, 0, 0]] },
				{ "name": "feet", "do": "fillet", "edges": { "between": ["post.side", "hollow.inside.body.-z"] }, "radius": 1 }
			]
		}
	]
}
`;

/** A device of two parts: a hollow shell with steps of its own, and the lid, which is the object of its own file and stands where that file has it. */
const GADGET_WORLD = `{
	"world": 1,
	"objects": [
		{
			"name": "shell",
			"color": "#d9dde2",
			"steps": [
				{ "name": "body", "do": "box", "from": [-50, -35, 0], "to": [50, 35, 30] },
				{ "name": "hollow", "do": "shell", "wall": 2, "open": ["body.+z"] }
			]
		},
		{ "name": "lid", "file": "${GADGET_LID_PATH}" } // lies on the rim
	]
}
`;

/**
 * The lid: a plate on the rim of the shell, and a lip that goes 3 mm down into it. The shell is 96 by 66 inside:
 * a lip of that size touches its wall, and one that is `wider` on every side sits in the wall by that much.
 */
function lidWorld(wider) {
	return `{
	"world": 1,
	"objects": [
		{
			"name": "lid",
			"color": "#8fb3d9",
			"steps": [
				{ "name": "plate", "do": "box", "from": [-50, -35, 30], "to": [50, 35, 32] },
				{ "name": "lip", "do": "box", "from": [${-48 - wider}, ${-33 - wider}, 27], "to": [${48 + wider}, ${33 + wider}, 30] }
			]
		}
	]
}
`;
}

/** The sizes two files agree on, as a person leaves the file (worlds, "Sizes that files share"). */
const SIZES_PATH = 'plate-sizes.world.json';
const SIZED_PATH = 'sized-plate.world.json';
const SIZES_WORLD = `{
	// What the plate and what stands on it agree on.
	"world": 1,
	"parameters": { "plate_w": 60, "plate_d": "plate_w / 2" },
	"objects": []
}
`;
const SIZED_WORLD = `{
	"world": 1,
	"shared": ["${SIZES_PATH}"],
	"parameters": { "rim": 2 },
	"objects": [
		{ "name": "plate", "steps": [{ "name": "body", "do": "box", "from": [0, 0, 0], "to": ["plate_w", "plate_d", "rim"] }] }
	]
}
`;
/** How long the open view may take to show a size that an agent changed in a shared file, in milliseconds. */
const FOLLOW_LIMIT_MS = 2000;

const file = relative => path.join(workspacePath, relative);
const read = relative => fs.readFileSync(file(relative), 'utf8');

const view = page => page.locator('.basehalf-card-detail-surface.active .basehalf-world-view');
const stage = page => view(page).locator('.basehalf-world-view-stage');
const panel = page => view(page).locator('[data-testid="world-numbers"]');
const field = (page, place) => panel(page).locator(`input[data-place="${place}"]`);
const readView = page => view(page).evaluate(element => ({
	state: element.getAttribute('data-world-state'),
	builds: Number(element.getAttribute('data-world-builds') ?? 0),
	look: element.getAttribute('data-world-look'),
	shared: element.getAttribute('data-world-shared'),
	// What a drag of the handle did so far, as it is said beside it, and the parts of the handle that are drawn.
	moved: element.getAttribute('data-world-handle-change'),
	handle: [...element.querySelectorAll('.basehalf-world-view-handle:not(.hidden) g:not(.hidden)')].map(part => part.getAttribute('class').replace(' pointed', '')).sort().join(', '),
	objects: [...element.querySelectorAll('.basehalf-world-view-object-row')].map(row => row.getAttribute('data-object')).join(' '),
	problems: [...element.querySelectorAll('.basehalf-world-view-problem')].map(line => line.textContent),
	selected: [...element.querySelectorAll('.basehalf-world-view-selected:not(.hidden) > span')].map(part => part.textContent),
	// The panel as lines: each section's heading, and each row with what its fields hold.
	numbers: [...element.querySelectorAll('[data-testid="world-numbers"]:not(.hidden) .basehalf-world-view-numbers-section')].map(section => [
		[...section.querySelectorAll('.basehalf-world-view-numbers-from:not(.hidden), .basehalf-world-view-numbers-heading > span')].map(part => part.textContent).filter(Boolean).join(' | '),
		...[...section.querySelectorAll('.basehalf-world-view-numbers-row')].map(row => `${row.getAttribute('data-row')}: ${[...row.querySelectorAll('input')].map(input => input.value).join(' ')}`)
	]),
	refused: [...element.querySelectorAll('.basehalf-world-view-numbers-problem:not(.hidden), .basehalf-world-view-numbers-notice:not(.hidden)')].map(line => line.textContent),
	// Where the keyboard is: a field of the panel by its place, or the world.
	keyboard: document.activeElement?.getAttribute('data-place') ?? (document.activeElement?.classList.contains('basehalf-world-view-stage') ? 'world' : document.activeElement?.tagName ?? null),
	selectedText: document.activeElement instanceof HTMLInputElement ? document.activeElement.value.slice(document.activeElement.selectionStart ?? 0, document.activeElement.selectionEnd ?? 0) : null
}));

async function openWorld(page, name) {
	await quickOpen(page, name);
	await assertCardDetail(page, name);
	await page.waitForFunction(() => document.querySelector('.basehalf-card-detail-surface.active .basehalf-world-view')?.getAttribute('data-world-state') === 'built', null, { timeout: 60_000 }).catch(async error => {
		throw new Error(`The world ${name} was not built: ${JSON.stringify(await readView(page))}`, { cause: error });
	});
	await page.waitForFunction(() => document.activeElement?.classList.contains('basehalf-world-view-stage'), null, { timeout: 10_000 });
}

/** Waits until the open view has built more often than `builds`, and answers how long that took since `started`. */
async function waitForBuildAfter(page, builds, started, what) {
	await page.waitForFunction(before => Number(document.querySelector('.basehalf-card-detail-surface.active .basehalf-world-view')?.getAttribute('data-world-builds')) > before, builds, { timeout: 30_000, polling: 20 }).catch(async error => {
		throw new Error(`The world must be built again after ${what}: ${JSON.stringify(await readView(page))}`, { cause: error });
	});
	return Date.now() - started;
}

/** The world is drawn at the next frame, and what the view says of its look is of what it drew. */
const drawn = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(undefined)))));

/**
 * Where a point of the world is in the stage, in its pixels, as the view's own look places it, and how many pixels a
 * millimetre there is: what is nearer to the eye is larger (D215).
 */
function inStage(look, size, point) {
	const [turn, tilt, scale, cx, cy, cz, focal] = look.split(' ').map(Number);
	const right = [-Math.sin(turn), Math.cos(turn), 0];
	const up = [-Math.sin(tilt) * Math.cos(turn), -Math.sin(tilt) * Math.sin(turn), Math.cos(tilt)];
	const toEye = [Math.cos(tilt) * Math.cos(turn), Math.cos(tilt) * Math.sin(turn), Math.sin(tilt)];
	const from = [point[0] - cx, point[1] - cy, point[2] - cz];
	const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
	const here = scale / (1 - dot(from, toEye) * scale / focal);
	return { x: size.width / 2 + dot(from, right) * here, y: size.height / 2 - dot(from, up) * here, scale: here };
}

/**
 * A place of the handle whose middle is at a point of the world, in the stage: so many of its pixels along each axis
 * of the world from its middle. The handle is as large at every zoom, and its axes lie as the eye sees those of the
 * world where it stands.
 */
function onHandle(look, size, origin, pixels) {
	const middle = inStage(look, size, origin);
	const place = { x: middle.x, y: middle.y };
	// A step so short that a millimetre is as many pixels at both its ends, in the six figures that the look is said with.
	const step = 0.01;
	for (const axis of [0, 1, 2]) {
		const along = sign => inStage(look, size, origin.map((each, at) => at === axis ? each + sign * step : each));
		place.x += (along(1).x - along(-1).x) / (2 * step) / middle.scale * pixels[axis];
		place.y += (along(1).y - along(-1).y) / (2 * step) / middle.scale * pixels[axis];
	}
	return place;
}

/** The direction to the eye, level: a point of an upright cylinder that the eye sees lies this way from its axis. */
function towardsEye(look) {
	const turn = Number(look.split(' ')[0]);
	return [Math.cos(turn), Math.sin(turn)];
}

async function clickInWorld(page, point) {
	const box = await stage(page).boundingBox();
	const at = inStage((await readView(page)).look, box, point);
	await page.mouse.click(box.x + at.x, box.y + at.y);
}

const record = () => (readSelectionRecord() ?? '').slice(SELECTION_RECORD_HEADER.length);

/** A picture of Card Detail for whoever looks at the run afterwards, beside its logs. */
async function keepPicture(page, name) {
	fs.mkdirSync(logsPath, { recursive: true });
	await page.locator('.basehalf-card-detail.visible').screenshot({ path: path.join(logsPath, name) });
}

/**
 * Criteria 16 and 19: the panel shows the parameters of the measured part; 2.5 typed into `wall` changes the file
 * in that one value and the world within a second; text that is no number is not written; and Cmd+Z, in the field
 * and on the world, puts the file back byte for byte.
 */
export async function assertWorldNumbersChangeAParameter(page) {
	fs.writeFileSync(file(PART_PATH), PART_WORLD, 'utf8');
	const original = fs.readFileSync(file(PART_PATH));
	await openWorld(page, PART_PATH);
	const opened = await readView(page);
	if (JSON.stringify(opened.numbers) !== JSON.stringify([['Parameters', 'wall: 2', 'length: 100', 'post_x: length/2 - 10']])) {
		throw new Error(`The panel of numbers shows the parameters of the world, as the file writes them: ${JSON.stringify(opened)}`);
	}
	const button = page.locator('.basehalf-card-detail.visible [data-testid="world-numbers-button"]');
	const said = await button.evaluate(element => ({ pressed: element.getAttribute('aria-pressed'), label: element.getAttribute('aria-label'), hover: element.getAttribute('data-basehalf-hover'), title: element.hasAttribute('title') }));
	if (said.pressed !== 'true' || said.label !== 'Hide Panel' || said.hover !== 'Hide Panel' || said.title) {
		throw new Error(`The button of the header says that the panel is shown, in BaseHalf's own hover: ${JSON.stringify(said)}`);
	}

	// The world keeps its look when the panel comes and goes: hidden and shown again, the look is the same.
	await button.click();
	await drawn(page);
	const hidden = await readView(page);
	await button.click();
	await drawn(page);
	const shown = await readView(page);
	if (hidden.numbers.length !== 0 || hidden.look !== opened.look || shown.look !== opened.look || shown.numbers.length !== 1 || shown.keyboard !== 'world') {
		throw new Error(`The button hides and shows the panel, the world keeps its look, and the keyboard stays on the world: ${JSON.stringify({ opened, hidden, shown })}`);
	}

	// Text that is no number and no expression is not written, and the field says why.
	const wall = field(page, 'world:parameters.wall');
	await wall.click();
	await page.keyboard.press(`${COMMAND}+A`);
	await page.keyboard.type('thick');
	await page.keyboard.press('Enter');
	const refused = await waitForReading(() => readView(page), now => now.refused.length > 0, 'the reason a text was not written');
	if (refused.refused[0] !== '"thick" cannot be worked out: no parameter is named "thick".' || !fs.readFileSync(file(PART_PATH)).equals(original) || refused.builds !== opened.builds) {
		throw new Error(`A text that is no number and no expression is not written, and the file is as it was: ${JSON.stringify(refused)}`);
	}

	// 2.5 and Enter: one value of the file, and the thicker wall within a second.
	await page.keyboard.press(`${COMMAND}+A`);
	await page.keyboard.type('2.5');
	const started = Date.now();
	await page.keyboard.press('Enter');
	const took = await waitForBuildAfter(page, opened.builds, started, 'a number was typed');
	const changed = PART_WORLD.replace('"wall": 2,', '"wall": 2.5,');
	if (read(PART_PATH) !== changed) {
		throw new Error(`A typed number changes that one value of the file and no other character: ${JSON.stringify(read(PART_PATH))}`);
	}
	if (took > SHOWN_LIMIT_MS) {
		throw new Error(`The world must show a typed number within ${SHOWN_LIMIT_MS} ms: it took ${took} ms`);
	}
	console.log(`[basehalf-smoke] the world showed the typed number after ${took} ms`);
	// One write is one build, also once the file's own change has been told to the window.
	await page.waitForTimeout(600);
	const written = await readView(page);
	if (written.builds !== opened.builds + 1) {
		throw new Error(`A write builds the world once: it was built ${written.builds - opened.builds} times`);
	}
	if (written.state !== 'built' || written.look !== opened.look || written.problems.length > 0 || written.refused.length > 0
		|| written.keyboard !== 'world:parameters.wall' || written.selectedText !== '2.5' || written.numbers[0][1] !== 'wall: 2.5') {
		throw new Error(`After a write the world is built from where it was seen, and the field keeps the keyboard with its text selected: ${JSON.stringify(written)}`);
	}

	// Cmd+Z in the field, which holds nothing of its own to undo: the file is back, byte for byte, and the world follows.
	await page.keyboard.press(`${COMMAND}+Z`);
	await waitUntil(() => fs.readFileSync(file(PART_PATH)).equals(original), 'undo to put the file back byte for byte', 10_000);
	const undone = await waitForReading(() => readView(page), now => now.builds > written.builds && now.numbers[0]?.[1] === 'wall: 2', 'the world to follow the undo');
	if (undone.keyboard !== 'world:parameters.wall' || undone.look !== opened.look) {
		throw new Error(`After undo the field shows what the file has and keeps the keyboard: ${JSON.stringify(undone)}`);
	}
	await page.keyboard.press(`${COMMAND}+Shift+Z`);
	await waitUntil(() => read(PART_PATH) === changed, 'redo to write the number again', 10_000);
	const redone = await waitForReading(() => readView(page), now => now.builds > undone.builds && now.numbers[0]?.[1] === 'wall: 2.5', 'the world to follow the redo');

	// Escape gives the keyboard back to the world, where Cmd+Z undoes the same step.
	await page.keyboard.press('Escape');
	const onWorld = await readView(page);
	if (onWorld.keyboard !== 'world' || !(await page.locator('.basehalf-card-detail.visible').isVisible())) {
		throw new Error(`Escape in a field returns the keyboard to the world and leaves Card Detail open: ${JSON.stringify(onWorld)}`);
	}
	await page.keyboard.press(`${COMMAND}+Z`);
	await waitUntil(() => fs.readFileSync(file(PART_PATH)).equals(original), 'undo on the world to put the file back byte for byte', 10_000);
	await waitForReading(() => readView(page), now => now.builds > redone.builds && now.numbers[0]?.[1] === 'wall: 2', 'the world to follow the undo on the world');
}

/**
 * Criterion 32, in the open view: a parameter that a world takes from a file it shares sizes with is shown under
 * that file, a change of it by an agent builds the world again, a typed number is one value of that file, and
 * Cmd+Z puts that file back byte for byte.
 */
export async function assertWorldNumbersChangeASharedSize(page) {
	fs.writeFileSync(file(SIZES_PATH), SIZES_WORLD, 'utf8');
	fs.writeFileSync(file(SIZED_PATH), SIZED_WORLD, 'utf8');
	const original = fs.readFileSync(file(SIZES_PATH));
	const sized = fs.readFileSync(file(SIZED_PATH));
	await openWorld(page, SIZED_PATH);
	const opened = await readView(page);
	if (JSON.stringify(opened.numbers) !== JSON.stringify([[`${SIZES_PATH} | Parameters`, 'plate_w: 60', 'plate_d: plate_w / 2'], ['Parameters', 'rim: 2']])) {
		throw new Error(`The panel of numbers shows the shared parameters under the file they are from, before the world's own: ${JSON.stringify(opened)}`);
	}

	// An agent changes the width in the file of sizes: the world's own file is as it was, and the world is built again.
	let started = Date.now();
	fs.writeFileSync(file(SIZES_PATH), SIZES_WORLD.replace('"plate_w": 60', '"plate_w": 64'), 'utf8');
	const followed = await waitForBuildAfter(page, opened.builds, started, 'a shared size changed');
	const wider = await waitForReading(() => readView(page), now => now.numbers[0]?.[1] === 'plate_w: 64', 'the panel to show the changed size');
	if (followed > FOLLOW_LIMIT_MS || wider.look !== opened.look || wider.state !== 'built') {
		throw new Error(`The open view must follow a shared size within ${FOLLOW_LIMIT_MS} ms and keep its look: it took ${followed} ms, ${JSON.stringify(wider)}`);
	}
	console.log(`[basehalf-smoke] the world showed the shared size an agent changed after ${followed} ms`);
	fs.writeFileSync(file(SIZES_PATH), SIZES_WORLD, 'utf8');
	const back = await waitForReading(() => readView(page), now => now.builds > wider.builds && now.numbers[0]?.[1] === 'plate_w: 60', 'the world to follow the size put back');

	// A width with which the world would be no world is not written: the plate would have no size.
	const width = field(page, 'shared:parameters.plate_w');
	await width.click();
	await page.keyboard.press(`${COMMAND}+A`);
	await page.keyboard.type('0');
	await page.keyboard.press('Enter');
	const refused = await waitForReading(() => readView(page), now => now.refused.length > 0, 'the reason a shared size was not written');
	if (refused.refused[0] !== 'A box has a size in x, y, and z: "from" and "to" are opposite corners.' || !fs.readFileSync(file(SIZES_PATH)).equals(original) || refused.builds !== back.builds) {
		throw new Error(`A shared size with which the world would be no world is not written, and its file is as it was: ${JSON.stringify(refused)}`);
	}

	// 70 and Enter: one value of the file of sizes, and the wider plate within a second.
	await page.keyboard.press(`${COMMAND}+A`);
	await page.keyboard.type('70');
	started = Date.now();
	await page.keyboard.press('Enter');
	const took = await waitForBuildAfter(page, back.builds, started, 'a shared size was typed');
	if (read(SIZES_PATH) !== SIZES_WORLD.replace('"plate_w": 60', '"plate_w": 70') || !fs.readFileSync(file(SIZED_PATH)).equals(sized)) {
		throw new Error(`A typed shared size changes that one value of the file it is from, and nothing of the world's own file: ${JSON.stringify(read(SIZES_PATH))}`);
	}
	if (took > SHOWN_LIMIT_MS) {
		throw new Error(`The world must show a typed shared size within ${SHOWN_LIMIT_MS} ms: it took ${took} ms`);
	}
	console.log(`[basehalf-smoke] the world showed the typed shared size after ${took} ms`);
	const written = await waitForReading(() => readView(page), now => now.numbers[0]?.[1] === 'plate_w: 70', 'the panel to show the typed size');
	if (written.state !== 'built' || written.look !== opened.look || written.refused.length > 0 || written.keyboard !== 'shared:parameters.plate_w' || written.selectedText !== '70') {
		throw new Error(`After a write of a shared size the world is built from where it was seen, and the field keeps the keyboard with its text selected: ${JSON.stringify(written)}`);
	}

	// Cmd+Z in the field: the file of sizes is back, byte for byte, and the world follows.
	await page.keyboard.press(`${COMMAND}+Z`);
	await waitUntil(() => fs.readFileSync(file(SIZES_PATH)).equals(original), 'undo to put the file of sizes back byte for byte', 10_000);
	await waitForReading(() => readView(page), now => now.builds > written.builds && now.numbers[0]?.[1] === 'plate_w: 60', 'the world to follow the undo of a shared size');
	await page.keyboard.press('Escape');
	await page.keyboard.press('Escape');
	await page.locator('.basehalf-card-detail.visible').waitFor({ state: 'hidden', timeout: 10_000 });
	fs.rmSync(file(SIZED_PATH));
	fs.rmSync(file(SIZES_PATH));
}

/** Criterion 17: a click on a post's side shows the step `post` with its radius; the arrow up makes it 4.5, and the four posts are wider. */
export async function assertWorldArrowKeyChangesAStep(page) {
	await installAgentSkill(page);
	const before = await readView(page);
	const [eyeX, eyeY] = towardsEye(before.look);
	// The post at the far left, seen through the open top: the point of its side that faces the eye, halfway up.
	const post = [-40, 25];
	await clickInWorld(page, [post[0] + eyeX * 3.5, post[1] + eyeY * 3.5, 15]);
	const selected = await waitForReading(() => readView(page), now => now.numbers.length === 3, 'the step of the clicked face');
	if (selected.selected.join(' ') !== 'shell post#3.side'
		|| JSON.stringify(selected.numbers[1]) !== JSON.stringify(['shell', 'at: 0 0 0', 'rotate: 0 0 0'])
		|| JSON.stringify(selected.numbers[2]) !== JSON.stringify(['post | cylinder', 'from: post_x 25 wall', 'to: post_x 25 22', 'radius: 3.5', 'copy 2: 0 -50 0', 'copy 3: -2 * post_x 0 0', 'copy 4: -2 * post_x -50 0'])) {
		throw new Error(`A click on a post's side shows where the shell stands and the step of the copies, with every number of it: ${JSON.stringify(selected)}`);
	}
	await keepPicture(page, 'world-numbers.png');

	// Beside the post, 4 mm from its axis across the line of sight: the wall behind it, while the post is 3.5 thick.
	const beside = [post[0] - eyeY * 4, post[1] + eyeX * 4, 15];
	await clickInWorld(page, beside);
	await waitForReading(() => readView(page), now => now.selected.length === 2 && now.selected[1] !== 'post#3.side', 'a click beside the post to select what is behind it');
	await clickInWorld(page, [post[0] + eyeX * 3.5, post[1] + eyeY * 3.5, 15]);
	await waitForReading(() => readView(page), now => now.selected[1] === 'post#3.side' && now.numbers.length === 3, 'the post to be selected again');

	const radius = field(page, 'world:objects[0].steps[4].radius');
	await radius.click();
	const started = await readView(page);
	await page.keyboard.press('ArrowUp');
	await waitForBuildAfter(page, started.builds, Date.now(), 'the arrow up in a field');
	if (read(PART_PATH) !== PART_WORLD.replace('"radius": 3.5,', '"radius": 4.5,')) {
		throw new Error(`The arrow up changes the radius by 1 and writes it at once, in that one value: ${JSON.stringify(read(PART_PATH))}`);
	}
	const wider = await readView(page);
	if (wider.keyboard !== 'world:objects[0].steps[4].radius' || wider.selectedText !== '4.5' || wider.selected.join(' ') !== 'shell post#3.side' || wider.look !== before.look || wider.problems.length > 0) {
		throw new Error(`After the arrow up the post is still selected, and its field keeps the keyboard: ${JSON.stringify(wider)}`);
	}
	// The same place beside the post is on the post now, 4.5 from its axis: the posts are wider, this copy among them.
	await clickInWorld(page, beside);
	const onPost = /\nface: "post#3\.side"\npoint: \[(-?[\d.]+), (-?[\d.]+), (-?[\d.]+)\]\n$/;
	const fromAxis = () => {
		const met = onPost.exec(record());
		return met ? Math.hypot(Number(met[1]) - post[0], Number(met[2]) - post[1]) : undefined;
	};
	await waitUntil(() => Math.abs((fromAxis() ?? 0) - 4.5) < 0.06, 'a click beside the post to meet the wider post', 10_000).catch(error => {
		throw new Error(`The posts are wider after the arrow up: a click 4 mm from the axis of one meets its side 4.5 mm from it, and it records ${JSON.stringify(readSelectionRecord())}`, { cause: error });
	});
	// An expression takes the arrow as text: nothing is written.
	const builds = (await readView(page)).builds;
	await field(page, 'world:objects[0].steps[4].from[0]').click();
	await page.keyboard.press('ArrowUp');
	await page.waitForTimeout(400);
	const kept = await readView(page);
	if (kept.builds !== builds || read(PART_PATH) !== PART_WORLD.replace('"radius": 3.5,', '"radius": 4.5,')) {
		throw new Error(`A field that holds an expression takes the arrow keys as text: ${JSON.stringify(kept)}`);
	}
	await page.keyboard.press('Escape');
	await page.keyboard.press('Escape');
	await page.keyboard.press('Escape');
	await page.locator('.basehalf-card-detail.visible').waitFor({ state: 'hidden', timeout: 10_000 });
}

function parseColor(text) {
	const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(text.trim());
	if (hex) {
		return hex.slice(1, 4).map(part => parseInt(part, 16));
	}
	const rgb = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec(text.trim());
	if (!rgb) {
		throw new Error(`The registered colour of a problem cannot be read: ${JSON.stringify(text)}`);
	}
	return rgb.slice(1, 4).map(Number);
}

/** How far a point is from a shape of four corners in turn, in the shape's units; 0 inside it. */
function distanceToQuad(point, corners) {
	let inside = true;
	let nearest = Infinity;
	let sign = 0;
	for (let i = 0; i < corners.length; i++) {
		const a = corners[i], b = corners[(i + 1) % corners.length];
		const cross = (b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x);
		if (cross !== 0) {
			if (sign !== 0 && Math.sign(cross) !== sign) {
				inside = false;
			}
			sign = sign || Math.sign(cross);
		}
		const length = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
		const share = length > 0 ? Math.max(0, Math.min(1, ((point.x - a.x) * (b.x - a.x) + (point.y - a.y) * (b.y - a.y)) / length)) : 0;
		nearest = Math.min(nearest, Math.hypot(point.x - (a.x + (b.x - a.x) * share), point.y - (a.y + (b.y - a.y) * share)));
	}
	return inside ? 0 : nearest;
}

/**
 * Criterion 20: where the lid's lip sits in the shell's wall, the space they share is drawn in the colour of a
 * problem, over the bodies and through them, and nowhere else. The stage is read point by point with the lip
 * too wide and with the lip put right: the points that differ lie on the shared space, the colour of a problem
 * shows there and only there, and the bodies and their edges are the same in both.
 */
export async function assertWorldDrawsWhereObjectsShareSpace(page) {
	fs.writeFileSync(file(GADGET_LID_PATH), lidWorld(0.5), 'utf8');
	fs.writeFileSync(file(GADGET_PATH), GADGET_WORLD, 'utf8');
	await openWorld(page, GADGET_PATH);
	const shared = await readView(page);
	// The lip is 97 by 67 where the shell is 96 by 66 inside, 3 high: 163 by 3 is 489 cubic mm.
	if (shared.problems.length !== 1 || shared.problems[0] !== 'shell and lid share 489 cubic mm' || shared.shared !== '1') {
		throw new Error(`A lip that sits in the wall is one pair that shares space, whose space is drawn: ${JSON.stringify(shared)}`);
	}
	const box = await stage(page).boundingBox();
	const clip = { x: Math.round(box.x), y: Math.round(box.y), width: Math.round(box.width), height: Math.round(box.height) };
	// What lies over the world is no part of it: the strip, the panel, the controls, and the pointer's place.
	const over = await view(page).evaluate(element => {
		const origin = element.querySelector('.basehalf-world-view-stage').getBoundingClientRect();
		return [...element.querySelectorAll('.basehalf-world-view-problems, [data-testid="world-numbers"], .basehalf-world-view-chrome, .basehalf-world-view-selected, [data-testid="world-axes"]')].map(part => {
			const rect = part.getBoundingClientRect();
			return { left: rect.left - origin.left - 2, top: rect.top - origin.top - 2, right: rect.right - origin.left + 2, bottom: rect.bottom - origin.top + 2 };
		});
	});
	const problem = parseColor(await view(page).evaluate(element => getComputedStyle(element).getPropertyValue('--vscode-errorForeground')));
	await page.mouse.move(box.x + 4, box.y + box.height - 4);
	await drawn(page);
	await keepPicture(page, 'world-shared-space.png');
	const withShared = decodePng(await page.screenshot({ clip }));

	// The lip put right: it touches the wall, and nothing is shared.
	fs.writeFileSync(file(GADGET_LID_PATH), lidWorld(0), 'utf8');
	await waitForBuildAfter(page, shared.builds, Date.now(), 'the lip was put right');
	const right = await readView(page);
	if (right.problems.length > 0 || right.shared !== '0' || right.look !== shared.look) {
		throw new Error(`A lip that touches the wall shares nothing, and nothing is drawn as a problem: ${JSON.stringify(right)}`);
	}
	await drawn(page);
	const without = decodePng(await page.screenshot({ clip }));
	if (withShared.width !== without.width || withShared.height !== without.height) {
		throw new Error('The two pictures of the stage must have one size');
	}

	// The shared space is a ring 0.5 mm thick around the lip, from 27 to 30 up: its four sides in the stage.
	const ratio = withShared.width / box.width;
	const corner = (x, y, z) => {
		const at = inStage(shared.look, box, [x, y, z]);
		return { x: at.x * ratio, y: at.y * ratio };
	};
	const sides = [
		[corner(48.5, -33.5, 27), corner(48.5, 33.5, 27), corner(48.5, 33.5, 30), corner(48.5, -33.5, 30)],
		[corner(-48.5, -33.5, 27), corner(-48.5, 33.5, 27), corner(-48.5, 33.5, 30), corner(-48.5, -33.5, 30)],
		[corner(-48.5, -33.5, 27), corner(48.5, -33.5, 27), corner(48.5, -33.5, 30), corner(-48.5, -33.5, 30)],
		[corner(-48.5, 33.5, 27), corner(48.5, 33.5, 27), corner(48.5, 33.5, 30), corner(-48.5, 33.5, 30)]
	];
	const colorAt = (shot, x, y) => {
		const index = (y * shot.width + x) * shot.channels;
		return [shot.pixels[index], shot.pixels[index + 1], shot.pixels[index + 2]];
	};
	const apart = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
	const covered = (x, y) => over.some(rect => x / ratio >= rect.left && x / ratio <= rect.right && y / ratio >= rect.top && y / ratio <= rect.bottom);
	// A point may be this far from the shared space and still show it: half a line's width, and the smoothing of its rim.
	const reach = 4 * ratio;
	// The x axis on the ground has a red of its own, which is near to the colour of a problem: it lies along its line, in both pictures.
	const axisFrom = corner(-100, 0, 0), axisTo = corner(0, 0, 0);
	const fromXAxis = at => Math.abs((axisTo.x - axisFrom.x) * (at.y - axisFrom.y) - (axisTo.y - axisFrom.y) * (at.x - axisFrom.x)) / Math.hypot(axisTo.x - axisFrom.x, axisTo.y - axisFrom.y);
	let inProblemColor = 0;
	let changedElsewhere = 0;
	let problemColorWithout = 0;
	let farthest = 0;
	for (let y = 0; y < withShared.height; y++) {
		for (let x = 0; x < withShared.width; x++) {
			if (covered(x, y)) {
				continue;
			}
			const a = colorAt(withShared, x, y);
			const b = colorAt(without, x, y);
			if (apart(b, problem) <= 60 && fromXAxis({ x: x + 0.5, y: y + 0.5 }) > reach) {
				problemColorWithout++;
			}
			const nearProblem = apart(a, problem) <= 60 && (apart(b, problem) > 60 || fromXAxis({ x: x + 0.5, y: y + 0.5 }) > reach);
			if (!nearProblem && apart(a, b) <= 36) {
				continue;
			}
			const distance = Math.min(...sides.map(side => distanceToQuad({ x: x + 0.5, y: y + 0.5 }, side)));
			farthest = Math.max(farthest, distance);
			if (distance > reach) {
				changedElsewhere++;
			} else if (nearProblem) {
				inProblemColor++;
			}
		}
	}
	if (inProblemColor < 60 || changedElsewhere > 0 || problemColorWithout > 0) {
		throw new Error(`The colour of a problem (${problem}) shows where the lip sits in the wall and nowhere else: ${inProblemColor} points of it on the shared space, ${changedElsewhere} changed points elsewhere (the farthest ${Math.round(farthest / ratio)} px away), and ${problemColorWithout} points of it with nothing shared`);
	}
	// The faces of the shared space are half as strong as its lines: in the middle of each side, the point is halfway to the colour of a problem.
	for (const side of sides) {
		const x = Math.round(side.reduce((sum, at) => sum + at.x, 0) / 4);
		const y = Math.round(side.reduce((sum, at) => sum + at.y, 0) / 4);
		if (covered(x, y)) {
			continue;
		}
		const a = colorAt(withShared, x, y);
		const b = colorAt(without, x, y);
		if (!(apart(a, problem) < apart(b, problem) * 0.75)) {
			throw new Error(`A side of the shared space is tinted with the colour of a problem, through the bodies before it: at ${x}, ${y} the point is ${a} with the lip too wide and ${b} without`);
		}
	}
	console.log(`[basehalf-smoke] the shared space shows in ${inProblemColor} points of the colour of a problem, none elsewhere`);
}

/** Every part of the handle, as the view draws it. */
const WHOLE_HANDLE = 'arrow x, arrow y, arrow z, ring x, ring y, ring z, square x, square y, square z';

/**
 * Drags the handle until it says that it has moved as far as it should. A millimetre is more pixels the nearer it is to
 * the eye, so the first place is only near; and a step of the drag may be less than a pixel, so the pointer is moved by
 * parts of one along the way it came.
 */
async function dragUntilItSays(page, from, way, says) {
	let share = 1;
	await page.mouse.move(from.x + way.x, from.y + way.y, { steps: 8 });
	const pixels = Math.hypot(way.x, way.y);
	for (let tries = 0; tries < 40; tries++) {
		const moved = (await readView(page)).moved;
		if (moved === says) {
			return;
		}
		const missing = parseFloat(says) - parseFloat(moved);
		share = Math.abs(missing) > 0.5 ? share * parseFloat(says) / parseFloat(moved) : share + Math.sign(missing) * 0.25 / pixels;
		await page.mouse.move(from.x + way.x * share, from.y + way.y * share);
	}
	throw new Error(`The handle never said "${says}": ${JSON.stringify(await readView(page))}`);
}

/**
 * Criteria 18, 67, and 68: a drag of the lid's `z` arrow by 12 mm writes `"at": [0, 0, 12]` in the world's file and
 * nothing in the lid's file. Escape during a drag writes nothing; Delete takes the lid out of the file, and undo
 * brings it back. A drag of a ring writes its turn. With Shift the shell is selected beside the lid: agents are told
 * both, one arrow moves both, and Delete removes both, each as one step of undo.
 */
export async function assertWorldHandleMovesAndTurnsObjects(page) {
	const lidBytes = fs.readFileSync(file(GADGET_LID_PATH));
	// The lid covers the shell: the middle of the opening look is on its top.
	const box = await stage(page).boundingBox();
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
	await waitForReading(() => readView(page), now => now.selected.join(' ') === 'lid plate.+z' && now.numbers.length === 2, 'the lid to be selected');
	// Closer, as a person looks at what is moved.
	for (let i = 0; i < 2; i++) {
		await page.keyboard.press(`${COMMAND}+Equal`);
	}
	await drawn(page);
	const before = await readView(page);
	// The handle is at the middle of the lid's box, which with its lip reaches from 27 to 32.
	const middle = [0, 0, 29.5];
	const origin = inStage(before.look, box, middle);
	const said = (await view(page).getAttribute('data-world-handle')).split(' ').map(Number);
	if (Math.hypot(said[0] - origin.x, said[1] - origin.y) > 1 || before.handle !== WHOLE_HANDLE) {
		throw new Error(`The handle of a selected object is at the middle of its box, with three arrows, squares, and rings: the view says ${said} and ${before.handle}, the box is at ${origin.x}, ${origin.y}`);
	}
	// The z arrow is taken in its middle; a millimetre along it there is this many pixels of the stage.
	const onStage = at => ({ x: box.x + at.x, y: box.y + at.y });
	const grip = onStage(onHandle(before.look, box, middle, [0, 0, 78]));
	const alongZ = by => {
		const from = onHandle(before.look, box, middle, [0, 0, 78]), to = onHandle(before.look, box, middle, [0, 0, 78 + by * origin.scale]);
		return { x: to.x - from.x, y: to.y - from.y };
	};

	// A drag that Escape ends writes nothing, and the lid is where it was.
	await page.mouse.move(grip.x, grip.y);
	await page.mouse.down();
	await page.mouse.move(grip.x + alongZ(5).x, grip.y + alongZ(5).y, { steps: 4 });
	const dragging = await waitForReading(() => readView(page), now => now.moved !== null && parseFloat(now.moved) > 4, 'the lid to follow the arrow');
	if (dragging.look !== before.look || dragging.selected.join(' ') !== 'lid plate.+z' || dragging.handle !== 'arrow z') {
		throw new Error(`A press on an arrow is no turn of the world and selects nothing else, and the one arrow is drawn: ${JSON.stringify(dragging)}`);
	}
	await page.keyboard.press('Escape');
	await page.mouse.up();
	await page.waitForTimeout(300);
	const escaped = await readView(page);
	if (escaped.moved !== null || read(GADGET_PATH) !== GADGET_WORLD || escaped.builds !== before.builds || escaped.selected.join(' ') !== 'lid plate.+z') {
		throw new Error(`Escape during a drag puts the object back and writes nothing: ${JSON.stringify(escaped)}`);
	}

	// Twelve millimetres up: the lid moves in the view while it is dragged, and the distance is said beside the arrow.
	await page.mouse.move(grip.x, grip.y);
	await page.mouse.down();
	await dragUntilItSays(page, grip, alongZ(12), '12 mm');
	const distance = view(page).locator('[data-testid="world-handle-label"]:not(.hidden)');
	const during = await readView(page);
	if (during.moved !== '12 mm' || (await distance.textContent()) !== '12 mm' || during.builds !== before.builds || read(GADGET_PATH) !== GADGET_WORLD) {
		throw new Error(`A drag of the z arrow moves the lid in the view, by whole tenths, and writes nothing before it ends: ${JSON.stringify(during)}`);
	}
	// The distance is said inside the view, wherever the arrow's point has gone.
	const said12 = await distance.boundingBox();
	if (!said12 || said12.x < box.x || said12.y < box.y || said12.x + said12.width > box.x + box.width || said12.y + said12.height > box.y + box.height) {
		throw new Error(`The moved distance must show inside the view: ${JSON.stringify({ said12, box })}`);
	}
	await drawn(page);
	await keepPicture(page, 'world-move.png');
	await page.mouse.up();
	await waitForBuildAfter(page, before.builds, Date.now(), 'an arrow was let go');
	const moved = GADGET_WORLD.replace('{ "name": "lid", "file"', '{ "name": "lid", "at": [0, 0, 12], "file"');
	if (read(GADGET_PATH) !== moved || !fs.readFileSync(file(GADGET_LID_PATH)).equals(lidBytes)) {
		throw new Error(`Letting go writes "at": [0, 0, 12] in the world's file and nothing in the lid's: ${JSON.stringify(read(GADGET_PATH))}`);
	}
	const after = await readView(page);
	if (after.look !== before.look || after.selected.join(' ') !== 'lid plate.+z' || after.moved !== null || after.numbers[0][1] !== 'at: 0 0 12' || after.problems.length > 0) {
		throw new Error(`The world is built with the lid 12 mm up, from where it was seen, with the lid still selected: ${JSON.stringify(after)}`);
	}
	await drawn(page);
	await keepPicture(page, 'world-moved.png');

	// Delete, with the keyboard on the world, takes the lid out of the file; nothing is selected afterwards.
	if (after.keyboard !== 'world') {
		throw new Error(`A drag of an arrow leaves the keyboard on the world: ${JSON.stringify(after)}`);
	}
	await page.keyboard.press('Delete');
	await waitForBuildAfter(page, after.builds, Date.now(), 'Delete');
	const removed = await readView(page);
	const withoutLid = moved.replace(',\n\t\t{ "name": "lid", "at": [0, 0, 12], "file": "gadget-lid.world.json" } // lies on the rim\n', '\n');
	if (read(GADGET_PATH) !== withoutLid || removed.selected.length > 0 || removed.state !== 'built' || removed.handle !== '') {
		throw new Error(`Delete removes the selected object from the world's file, with its comma and its line: ${JSON.stringify({ file: read(GADGET_PATH), removed })}`);
	}
	// Cmd+Z brings the lid back, and once more takes it down to where it was: each change is a step.
	await page.keyboard.press(`${COMMAND}+Z`);
	await waitUntil(() => read(GADGET_PATH) === moved, 'undo to bring the lid back', 10_000);
	await page.keyboard.press(`${COMMAND}+Z`);
	await waitUntil(() => read(GADGET_PATH) === GADGET_WORLD, 'undo to put the lid back on the rim', 10_000);
	// The world follows: the lid is back on the rim, where a click in the middle of the view meets its top.
	await waitForReading(() => readView(page), now => now.builds > removed.builds && now.state === 'built', 'the world to follow the undos');
	const back = await waitForReading(async () => {
		await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
		return readView(page);
	}, now => now.selected.join(' ') === 'lid plate.+z' && now.numbers[0]?.[1] === 'at: 0 0 0', 'the lid to stand on the rim again after both undos', 10_000);

	// An eighth of a turn with the ring about z, from where it is nearest to the eye: the turn is written, and one undo takes it back.
	const ring = degrees => onStage(onHandle(before.look, box, middle, [52 * Math.cos(degrees * Math.PI / 180), 52 * Math.sin(degrees * Math.PI / 180), 0]));
	const nearest = Number(before.look.split(' ')[0]) * 180 / Math.PI;
	await page.mouse.move(ring(nearest).x, ring(nearest).y);
	await page.mouse.down();
	for (let turned = 5; turned <= 45; turned += 5) {
		await page.mouse.move(ring(nearest + turned).x, ring(nearest + turned).y);
	}
	const turning = await waitForReading(() => readView(page), now => now.moved === '45\u00b0', 'the lid to turn with the ring');
	if (turning.handle !== 'ring z' || turning.look !== before.look || read(GADGET_PATH) !== GADGET_WORLD) {
		throw new Error(`A drag of a ring turns the object in the view and writes nothing before it ends: ${JSON.stringify(turning)}`);
	}
	await drawn(page);
	await keepPicture(page, 'world-turn.png');
	await page.mouse.up();
	await waitForBuildAfter(page, back.builds, Date.now(), 'a ring was let go');
	if (read(GADGET_PATH) !== GADGET_WORLD.replace('{ "name": "lid", "file"', '{ "name": "lid", "rotate": [0, 0, 45], "file"')) {
		throw new Error(`Letting go of a ring writes the turn, and no place, since the lid turned about the middle of its box: ${JSON.stringify(read(GADGET_PATH))}`);
	}
	await page.keyboard.press(`${COMMAND}+Z`);
	await waitUntil(() => read(GADGET_PATH) === GADGET_WORLD, 'undo to take the turn back', 10_000);
	const level = await waitForReading(() => readView(page), now => now.builds > turning.builds + 1 && now.state === 'built' && now.numbers[0]?.[2] === 'rotate: 0 0 0', 'the world to follow the undo of the turn');

	// With Shift the shell is selected beside the lid, by its row in the panel; agents are told both.
	const row = name => view(page).locator(`.basehalf-world-view-object-row[data-object="${name}"] .basehalf-world-view-object-name`);
	await row('shell').click({ modifiers: ['Shift'] });
	const both = await waitForReading(() => readView(page), now => now.selected.join(' ') === '2 objects' && now.handle === WHOLE_HANDLE, 'both objects to be selected');
	const told = `selected: "world"\npath: "${GADGET_PATH}"\nobjects:\n  - object: "lid"\n    file: "${GADGET_LID_PATH}"\n  - object: "shell"\n`;
	await waitUntil(() => record() === told, 'both objects to be recorded', 10_000).catch(error => {
		throw new Error(`Agents are told each of the selected objects: the record is ${JSON.stringify(readSelectionRecord())}`, { cause: error });
	});
	// One handle at the middle of the box around both, from 0 to 32: its arrow along x moves both by 5 mm, as one step.
	const around = [0, 0, 16];
	const xFrom = onHandle(both.look, box, around, [78, 0, 0]);
	const xTo = onHandle(both.look, box, around, [78 + 5 * inStage(both.look, box, around).scale, 0, 0]);
	const xGrip = onStage(xFrom);
	await page.mouse.move(xGrip.x, xGrip.y);
	await page.mouse.down();
	await dragUntilItSays(page, xGrip, { x: xTo.x - xFrom.x, y: xTo.y - xFrom.y }, '5 mm');
	await page.mouse.up();
	await waitForBuildAfter(page, level.builds, Date.now(), 'two objects were let go');
	const movedBoth = GADGET_WORLD.replace('{ "name": "lid", "file"', '{ "name": "lid", "at": [5, 0, 0], "file"').replace('"color": "#d9dde2",\n', '"color": "#d9dde2",\n\t\t\t"at": [5, 0, 0],\n');
	if (read(GADGET_PATH) !== movedBoth) {
		throw new Error(`A drag of two objects writes the place of each: ${JSON.stringify(read(GADGET_PATH))}`);
	}
	const bothMoved = await readView(page);
	if (bothMoved.selected.join(' ') !== '2 objects' || bothMoved.keyboard !== 'world') {
		throw new Error(`Both objects stay selected after a drag, with the keyboard on the world: ${JSON.stringify(bothMoved)}`);
	}
	await keepPicture(page, 'world-two-objects.png');
	await page.keyboard.press('Delete');
	await waitUntil(() => !/"name"/.test(read(GADGET_PATH)), 'Delete to remove both objects from the file', 10_000);
	await page.keyboard.press(`${COMMAND}+Z`);
	await waitUntil(() => read(GADGET_PATH) === movedBoth, 'one undo to bring both objects back', 10_000);
	await page.keyboard.press(`${COMMAND}+Z`);
	await waitUntil(() => read(GADGET_PATH) === GADGET_WORLD, 'one undo to take both objects back to where they were', 10_000);
	await waitForReading(() => readView(page), now => now.state === 'built' && now.objects === 'shell lid' && now.selected.length === 0 && now.problems.length === 0, 'the world to follow the undos of two objects');

	// A double-click on the lid's row fits the look to the lid, from the same direction, and Fit to the whole world again.
	await row('lid').dblclick();
	const closer = await waitForReading(() => readView(page), now => Number(now.look.split(' ')[2]) !== Number(both.look.split(' ')[2]) && now.look.split(' ').slice(0, 2).join(' ') === both.look.split(' ').slice(0, 2).join(' '), 'a double-click to fit the look to an object');
	await view(page).locator('[data-testid="world-fit"]').click();
	await waitForReading(async () => ({ ...(await readView(page)), zoom: await view(page).locator('[data-testid="world-zoom-value"]').textContent() }), now => now.zoom === '100%' && now.look !== closer.look, 'Fit to go back to the whole world');
	// Escape clears the selection, and then closes Card Detail.
	await stage(page).focus();
	await page.keyboard.press('Escape');
	await page.keyboard.press('Escape');
	await page.locator('.basehalf-card-detail.visible').waitFor({ state: 'hidden', timeout: 10_000 });
}
