/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The world view of Card Detail (docs/specs/worlds.md, "The world view"): a world file opens into a world
// that is drawn, a click on a face is what agents see, and a rewritten file is built again where it is seen.

import fs from 'fs';
import path from 'path';
import { workspacePath } from '../../context.mts';
import { installAgentSkill, readSelectionRecord, SELECTION_RECORD_HEADER, selectionStatusText } from '../../lib/agentSkill.mts';
import { assertCardDetail } from '../../lib/cardDetail.mts';
import { decodePng } from '../../lib/png.mts';
import { quickOpen } from '../../lib/quickInput.mts';
import { waitForReading, waitUntil } from '../../lib/steps.mts';

export const WORLD_PATH = 'enclosure.world.json';

/** The measured part of the specification: the lower shell of a small desk device, in nine steps. */
function enclosureWorld(wall) {
	return `{
	"world": 1,
	"parameters": { "wall": ${wall}, "length": 100, "post_x": "length/2 - 10" },
	"objects": [
		{
			"name": "shell",
			"color": "#d9dde2",
			"steps": [
				{ "name": "body", "do": "box", "from": ["-length/2", -35, 0], "to": ["length/2", 35, 30] },
				{ "name": "corners", "do": "fillet", "edges": { "along": "z" }, "radius": 8 },
				{ "name": "rim", "do": "fillet", "edges": { "around": "body.-z" }, "radius": 3 },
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
}

const view = page => page.locator('.basehalf-card-detail-surface.active .basehalf-world-view');
const stage = page => view(page).locator('.basehalf-world-view-stage');
const readView = page => view(page).evaluate(element => ({
	state: element.getAttribute('data-world-state'),
	builds: Number(element.getAttribute('data-world-builds') ?? 0),
	look: element.getAttribute('data-world-look'),
	problems: [...element.querySelectorAll('.basehalf-world-view-problem')].map(line => line.textContent),
	selected: [...element.querySelectorAll('.basehalf-world-view-selected:not(.hidden) > span')].map(part => part.textContent),
	zoom: element.querySelector('[data-testid="world-zoom-value"]')?.textContent ?? null
}));

/** How many points of the world view's middle are not the colour of its corner, which shows Card Detail's background. */
async function drawnShareOfTheMiddle(page) {
	const box = await stage(page).boundingBox();
	const shot = decodePng(await page.screenshot({ clip: { x: Math.round(box.x), y: Math.round(box.y), width: Math.round(box.width), height: Math.round(box.height) } }));
	const at = (x, y) => {
		const index = (y * shot.width + x) * shot.channels;
		return [shot.pixels[index], shot.pixels[index + 1], shot.pixels[index + 2]];
	};
	const corner = at(2, Math.round(shot.height / 2));
	let drawn = 0;
	let points = 0;
	for (let y = Math.round(shot.height * 0.3); y < shot.height * 0.7; y += 4) {
		for (let x = Math.round(shot.width * 0.3); x < shot.width * 0.7; x += 4) {
			const color = at(x, y);
			points++;
			if (Math.abs(color[0] - corner[0]) + Math.abs(color[1] - corner[1]) + Math.abs(color[2] - corner[2]) > 24) {
				drawn++;
			}
		}
	}
	return drawn / points;
}

/** A world file opens in the world view, built and drawn, with the keyboard, and keeps Source beside it. */
export async function assertWorldOpensInItsView(page) {
	fs.writeFileSync(path.join(workspacePath, WORLD_PATH), enclosureWorld(2), 'utf8');
	await quickOpen(page, WORLD_PATH);
	await assertCardDetail(page, WORLD_PATH);
	await view(page).waitFor({ state: 'visible', timeout: 20_000 });
	// The first build starts the engine's worker and loads its module.
	await page.waitForFunction(() => document.querySelector('.basehalf-card-detail-surface.active .basehalf-world-view')?.getAttribute('data-world-state') === 'built', null, { timeout: 60_000 }).catch(async error => {
		throw new Error(`The world was not built: ${JSON.stringify(await readView(page))}`, { cause: error });
	});
	const opened = await readView(page);
	if (opened.builds !== 1 || opened.problems.length > 0 || opened.zoom !== '100%' || opened.selected.length > 0) {
		throw new Error(`The world view must open on the built world, fitted, with nothing selected: ${JSON.stringify(opened)}`);
	}
	// From the front, the right, and above, with near and far: the look of the card's picture. A world that cannot run has no states.
	const [turn, tilt, , , , , focal] = opened.look.split(' ').map(Number);
	if (Math.abs(turn + Math.PI / 4) > 1e-3 || Math.abs(tilt - Math.asin(1 / Math.sqrt(3))) > 1e-3 || !(focal > 0 && focal < Infinity)) {
		throw new Error(`The world view must open on the look of the card's picture: ${opened.look}`);
	}
	if (await view(page).locator('[data-testid="world-states"]').isVisible()) {
		throw new Error('The view of a world that cannot run has no switch of its states');
	}
	const share = await drawnShareOfTheMiddle(page);
	if (share < 0.6) {
		throw new Error(`The world must be drawn in the middle of its view: ${Math.round(share * 100)}% of the points there differ from the background`);
	}
	const projections = await page.locator('.basehalf-card-detail-projection').evaluateAll(buttons => buttons.map(button => button.getAttribute('aria-label') ?? button.textContent));
	if (projections.length !== 2) {
		throw new Error(`A world file has the world view and Source: ${JSON.stringify(projections)}`);
	}
	await page.waitForFunction(() => document.activeElement?.classList.contains('basehalf-world-view-stage'), null, { timeout: 10_000 }).catch(error => {
		throw new Error('The world view must take the keyboard when Card Detail has opened', { cause: error });
	});
}

/** Criterion 8: a click on the inner floor records its face for agents, and the status bar's entry names it. */
export async function assertWorldViewRecordsTheClickedFace(page) {
	await installAgentSkill(page);
	const world = `${SELECTION_RECORD_HEADER}selected: "world"\npath: "${WORLD_PATH}"\n`;
	await waitUntil(() => readSelectionRecord() === world, 'the open world to be recorded', 10_000).catch(error => {
		throw new Error(`An open world view records the world: the record is ${JSON.stringify(readSelectionRecord())}`, { cause: error });
	});
	// The middle of the opening look lies on the floor inside the shell, seen through its open top.
	const box = await stage(page).boundingBox();
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
	const face = /^selected: "world"\npath: "enclosure\.world\.json"\nobject: "shell"\nstep: "hollow"\nface: "hollow\.inside\.body\.-z"\npoint: \[(-?[\d.]+), (-?[\d.]+), 2\]\n$/;
	await waitUntil(() => face.test((readSelectionRecord() ?? '').slice(SELECTION_RECORD_HEADER.length)), 'the clicked face to be recorded', 10_000).catch(error => {
		throw new Error(`A click on the inner floor records its face: the record is ${JSON.stringify(readSelectionRecord())}`, { cause: error });
	});
	await page.waitForFunction(() => document.querySelector('.basehalf-agent-selection-text')?.textContent === 'shell: hollow.inside.body.-z', null, { timeout: 10_000 }).catch(async error => {
		throw new Error(`The status bar names the object and the face: it shows ${JSON.stringify(await selectionStatusText(page))}`, { cause: error });
	});
	const selected = await readView(page);
	if (selected.selected.join(' ') !== 'shell hollow.inside.body.-z') {
		throw new Error(`The view shows the names of the selected object and face: ${JSON.stringify(selected)}`);
	}
}

/** Criterion 9: rewriting the file with another wall shows the new body without closing, and the look does not move. */
export async function assertWorldViewFollowsItsFile(page) {
	// A look of the user's own: turned, and zoomed in. The drag begins at the left, which the panel of numbers leaves free.
	const box = await stage(page).boundingBox();
	await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.25);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width * 0.25 + 40, box.y + box.height * 0.25 + 20, { steps: 4 });
	await page.mouse.up();
	await page.keyboard.press(process.platform === 'darwin' ? 'Meta+Equal' : 'Control+Equal');
	await page.waitForFunction(() => document.querySelector('.basehalf-card-detail-surface.active [data-testid="world-zoom-value"]')?.textContent === '125%', null, { timeout: 10_000 }).catch(error => {
		throw new Error('The key that zooms the canvas in must zoom the world while its view has the keyboard', { cause: error });
	});
	// The world is drawn at the next frame, and what the view says of its look is of what it drew.
	await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(undefined)))));
	const before = await readView(page);
	if (before.selected.length !== 2) {
		throw new Error(`A drag turns the world and keeps what is selected: ${JSON.stringify(before)}`);
	}
	fs.writeFileSync(path.join(workspacePath, WORLD_PATH), enclosureWorld(2.5), 'utf8');
	await page.waitForFunction(builds => Number(document.querySelector('.basehalf-card-detail-surface.active .basehalf-world-view')?.getAttribute('data-world-builds')) > builds, before.builds, { timeout: 30_000 }).catch(async error => {
		throw new Error(`The rewritten world must be built again in the open view: ${JSON.stringify(await readView(page))}`, { cause: error });
	});
	const after = await readView(page);
	if (after.state !== 'built' || after.look !== before.look || after.zoom !== before.zoom || after.problems.length > 0) {
		throw new Error(`The new body is shown from where the world was seen: ${JSON.stringify({ before, after })}`);
	}
	// The floor is now 2.5 above the ground, and its face keeps its name: it stays selected.
	if (after.selected.join(' ') !== 'shell hollow.inside.body.-z') {
		throw new Error(`A selected face stays selected while a face of its name is left: ${JSON.stringify(after)}`);
	}
	await assertCardDetail(page, WORLD_PATH);
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
	// The middle of the view is still on the inner floor, which is now 2.5 above the ground.
	await waitUntil(() => /\nface: "hollow\.inside\.body\.-z"\npoint: \[-?[\d.]+, -?[\d.]+, 2\.5\]\n$/.test(readSelectionRecord() ?? ''), 'a click on the floor of the rebuilt world to be recorded', 10_000).catch(error => {
		throw new Error(`A click in the rebuilt world records the new floor: the record is ${JSON.stringify(readSelectionRecord())}`, { cause: error });
	});

	// Criterion 65: the end of the z axis at the corner looks straight down, in a parallel look; a second press looks from
	// below; a turn goes back to near and far; and Fit has the whole world, whose direction it keeps.
	const numbersOf = read => read.look.split(' ').map(Number);
	const end = view(page).locator('[data-testid="world-axes"] [data-axis="+z"]');
	await end.click();
	await waitForReading(() => readView(page), read => numbersOf(read)[6] === Infinity && Math.abs(numbersOf(read)[1] - Math.PI / 2) < 1e-3, 'an end of the axes to look straight along its axis');
	await end.click();
	await waitForReading(() => readView(page), read => numbersOf(read)[6] === Infinity && Math.abs(numbersOf(read)[1] + Math.PI / 2) < 1e-3, 'a second press to look from the other side');
	await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.25);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width * 0.25 + 30, box.y + box.height * 0.25 + 60, { steps: 4 });
	await page.mouse.up();
	await waitForReading(() => readView(page), read => numbersOf(read)[6] < Infinity && numbersOf(read)[1] > -1.4, 'a turn to go back to near and far');
	await view(page).locator('[data-testid="world-fit"]').click();
	await waitForReading(() => readView(page), read => read.zoom === '100%', 'Fit to show the whole world');
	if (!(await page.evaluate(() => document.activeElement?.classList.contains('basehalf-world-view-stage')))) {
		throw new Error('A press on the axes and on Fit must leave the keyboard with the world');
	}

	// Escape clears the selection first, and closes Card Detail when nothing is selected.
	await page.keyboard.press('Escape');
	const world = `${SELECTION_RECORD_HEADER}selected: "world"\npath: "${WORLD_PATH}"\n`;
	await waitUntil(() => readSelectionRecord() === world, 'Escape to clear the selection', 10_000).catch(error => {
		throw new Error(`Escape clears the selection and leaves the world open: the record is ${JSON.stringify(readSelectionRecord())}`, { cause: error });
	});
	if (!(await page.locator('.basehalf-card-detail.visible').isVisible())) {
		throw new Error('Escape with a selection must leave Card Detail open');
	}
	await page.keyboard.press('Escape');
	await page.locator('.basehalf-card-detail.visible').waitFor({ state: 'hidden', timeout: 10_000 });
}
