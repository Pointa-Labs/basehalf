/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// A world whose object is the object of another world file (docs/specs/worlds.md, "Objects from other files" and
// "Objects that share space"): the open view and the card follow the file of the part, a face of the part is
// recorded for agents with that file, and two objects that share space are listed in the view and marked on the card.

import fs from 'fs';
import path from 'path';
import { workspacePath } from '../../context.mts';
import { installAgentSkill, readSelectionRecord, SELECTION_RECORD_HEADER } from '../../lib/agentSkill.mts';
import { assertCanvasFolder, zoomCanvas } from '../../lib/canvas.mts';
import { assertCardDetail } from '../../lib/cardDetail.mts';
import { quickOpen } from '../../lib/quickInput.mts';
import { waitForReading, waitUntil } from '../../lib/steps.mts';

const FOLDER = 'device';
const DEVICE_PATH = `${FOLDER}/device.world.json`;
const LID_PATH = `${FOLDER}/lid.world.json`;

/** Criterion 14: how long a change of a part may take to show, in milliseconds. */
const FOLLOW_LIMIT_MS = 2000;

/** The device: a hollow shell with steps of its own, open at the top, and the lid, which is the object of its own file. */
const DEVICE_WORLD = `{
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
		{ "name": "lid", "file": "lid.world.json" }
	]
}
`;

/** The lid: a plate over the whole shell, from a height up to another. It lies on the shell's rim at 30. */
function lidWorld(from, to) {
	return `{
	"world": 1,
	"objects": [
		{
			"name": "lid",
			"color": "#8fb3d9",
			"steps": [
				{ "name": "plate", "do": "box", "from": [-50, -35, ${from}], "to": [50, 35, ${to}] }
			]
		}
	]
}
`;
}

function writeLid(from, to) {
	fs.writeFileSync(path.join(workspacePath, LID_PATH), lidWorld(from, to), 'utf8');
}

const view = page => page.locator('.basehalf-card-detail-surface.active .basehalf-world-view');
const stage = page => view(page).locator('.basehalf-world-view-stage');
const readView = page => view(page).evaluate(element => {
	const names = element.querySelector('.basehalf-world-view-selected');
	return {
		state: element.getAttribute('data-world-state'),
		builds: Number(element.getAttribute('data-world-builds') ?? 0),
		look: element.getAttribute('data-world-look'),
		problems: [...element.querySelectorAll('.basehalf-world-view-problem')].map(line => line.textContent),
		selected: [...element.querySelectorAll('.basehalf-world-view-selected:not(.hidden) > span')].map(part => part.textContent),
		// BaseHalf's own hover, and never the system's tooltip.
		hover: names?.getAttribute('data-basehalf-hover') ?? null,
		title: names?.hasAttribute('title') ?? false
	};
});

/** Waits until the open view has built more often than `builds`, and answers how long that took. */
async function waitForBuildAfter(page, builds, started) {
	await page.waitForFunction(before => Number(document.querySelector('.basehalf-card-detail-surface.active .basehalf-world-view')?.getAttribute('data-world-builds')) > before, builds, { timeout: 30_000, polling: 50 }).catch(async error => {
		throw new Error(`The world must be built again in the open view when the file of its part changes: ${JSON.stringify(await readView(page))}`, { cause: error });
	});
	return Date.now() - started;
}

const record = () => (readSelectionRecord() ?? '').slice(SELECTION_RECORD_HEADER.length);

/**
 * A world of two files builds in its view, and a click on a face of the part records the file the part's steps
 * are in, after the object; the hover of the names at the bottom adds the file.
 */
export async function assertWorldOfPartsRecordsTheFileOfAPart(page) {
	await installAgentSkill(page);
	fs.mkdirSync(path.join(workspacePath, FOLDER), { recursive: true });
	writeLid(30, 32);
	fs.writeFileSync(path.join(workspacePath, DEVICE_PATH), DEVICE_WORLD, 'utf8');
	await quickOpen(page, 'device.world.json');
	await assertCardDetail(page, 'device.world.json');
	await page.waitForFunction(() => document.querySelector('.basehalf-card-detail-surface.active .basehalf-world-view')?.getAttribute('data-world-state') === 'built', null, { timeout: 60_000 }).catch(async error => {
		throw new Error(`The world of two files was not built: ${JSON.stringify(await readView(page))}`, { cause: error });
	});
	const opened = await readView(page);
	if (opened.problems.length > 0 || opened.selected.length > 0) {
		throw new Error(`A world whose part lies on its shell builds both with nothing to say: ${JSON.stringify(opened)}`);
	}
	// The lid covers the shell: the middle of the opening look lies on its top.
	const box = await stage(page).boundingBox();
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
	const face = new RegExp(`^selected: "world"\\npath: "${DEVICE_PATH}"\\nobject: "lid"\\nfile: "${LID_PATH}"\\nstep: "plate"\\nface: "plate\\.\\+z"\\npoint: \\[-?[\\d.]+, -?[\\d.]+, 32\\]\\n$`);
	await waitUntil(() => face.test(record()), 'the clicked face of the part to be recorded with its file', 10_000).catch(error => {
		throw new Error(`A click on the lid records its face and the file its steps are in: the record is ${JSON.stringify(readSelectionRecord())}`, { cause: error });
	});
	await page.waitForFunction(() => document.querySelector('.basehalf-agent-selection-text')?.textContent === 'lid: plate.+z', null, { timeout: 10_000 }).catch(error => {
		throw new Error('The status bar names the object and the face of a part as of any object', { cause: error });
	});
	const selected = await readView(page);
	if (selected.selected.join(' ') !== 'lid plate.+z' || selected.hover !== `lid: plate.+z, from ${LID_PATH}` || selected.title) {
		throw new Error(`The names at the bottom are the object's and the face's, and their hover adds the file: ${JSON.stringify(selected)}`);
	}
	// The pointer on the names shows the hover, and a press there leaves the keyboard with the world.
	const names = view(page).locator('.basehalf-world-view-selected');
	await names.hover();
	await page.locator('.workbench-hover', { hasText: `lid: plate.+z, from ${LID_PATH}` }).waitFor({ state: 'visible', timeout: 10_000 }).catch(error => {
		throw new Error('The names of a face of a part must show BaseHalf\'s hover with the file of the part', { cause: error });
	});
	await names.click();
	if (!(await page.evaluate(() => document.activeElement?.classList.contains('basehalf-world-view-stage')))) {
		throw new Error('A press on the names at the bottom must leave the keyboard with the world');
	}
	if (!face.test(record())) {
		throw new Error(`A press on the names at the bottom selects nothing else: the record is ${JSON.stringify(readSelectionRecord())}`);
	}
	// Away from the names, so that the hover goes.
	await page.mouse.move(box.x + 8, box.y + box.height / 2);
}

/** Criterion 14, the view: rewriting the file of the part shows the new body in the open view within two seconds, from where it is seen. */
export async function assertWorldViewFollowsTheFileOfAPart(page) {
	const before = await readView(page);
	const started = Date.now();
	writeLid(30, 36);
	const took = await waitForBuildAfter(page, before.builds, started);
	const after = await readView(page);
	if (took > FOLLOW_LIMIT_MS) {
		throw new Error(`The open view must show the changed part within ${FOLLOW_LIMIT_MS} ms: it took ${took} ms`);
	}
	console.log(`[basehalf-smoke] the open view showed the changed part after ${took} ms`);
	if (after.state !== 'built' || after.look !== before.look || after.problems.length > 0 || after.selected.join(' ') !== 'lid plate.+z') {
		throw new Error(`The world with the changed part is shown from where it was seen, with its face still selected: ${JSON.stringify({ before, after })}`);
	}
	// The top of the lid is now at 36: a click there says so.
	const box = await stage(page).boundingBox();
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
	await waitUntil(() => new RegExp(`\\nobject: "lid"\\nfile: "${LID_PATH}"\\nstep: "plate"\\nface: "plate\\.\\+z"\\npoint: \\[-?[\\d.]+, -?[\\d.]+, 36\\]\\n$`).test(record()), 'a click on the changed lid to be recorded', 10_000).catch(error => {
		throw new Error(`A click in the rebuilt world records the new top of the lid: the record is ${JSON.stringify(readSelectionRecord())}`, { cause: error });
	});
}

/**
 * A lid that sits in the wall of the shell: the view lists the pair with the volume they share, a click on the
 * line selects the first of the two, and the line goes when the part is put right.
 */
export async function assertWorldViewListsObjectsThatShareSpace(page) {
	const before = await readView(page);
	// Two millimetres down into the shell, whose wall is 2 thick: 100 x 70 less 96 x 66, by 2, is 1328 cubic mm.
	writeLid(28, 32);
	await waitForBuildAfter(page, before.builds, Date.now());
	const shared = await readView(page);
	if (shared.state !== 'built' || shared.problems.length !== 1 || shared.problems[0] !== 'shell and lid share 1330 cubic mm' || shared.look !== before.look) {
		throw new Error(`Two objects that share space are one line of the strip, with the volume in three figures: ${JSON.stringify(shared)}`);
	}
	await view(page).locator('.basehalf-world-view-problem').first().click();
	// The shell has steps of its own: it is recorded without a file.
	const shell = `${SELECTION_RECORD_HEADER}selected: "world"\npath: "${DEVICE_PATH}"\nobject: "shell"\n`;
	await waitUntil(() => readSelectionRecord() === shell, 'the first object of the pair to be recorded', 10_000).catch(error => {
		throw new Error(`A click on the line of a pair selects its first object: the record is ${JSON.stringify(readSelectionRecord())}`, { cause: error });
	});
	const selected = await readView(page);
	if (selected.selected.join(' ') !== 'shell' || selected.hover !== null) {
		throw new Error(`The view names the selected object, which is of the world's own file: ${JSON.stringify(selected)}`);
	}
	if (!(await page.evaluate(() => document.activeElement?.classList.contains('basehalf-world-view-stage')))) {
		throw new Error('A press on a line of the strip must leave the keyboard with the world');
	}

	// The lid back on the rim: the two touch, and nothing is listed.
	writeLid(30, 32);
	await waitForBuildAfter(page, shared.builds, Date.now());
	const right = await readView(page);
	if (right.state !== 'built' || right.problems.length > 0) {
		throw new Error(`Objects that only touch share nothing: ${JSON.stringify(right)}`);
	}
	// Escape clears the selection, and then closes Card Detail.
	await page.keyboard.press('Escape');
	await page.keyboard.press('Escape');
	await page.locator('.basehalf-card-detail.visible').waitFor({ state: 'hidden', timeout: 10_000 });
}

const card = page => page.locator(`.basehalf-canvas-card[data-basehalf-card-path="${DEVICE_PATH}"]`);

/** What the card of the world shows: its picture's address once the picture is drawn, what is drawn in it, and its mark. */
function readCard(page) {
	return card(page).evaluate(element => {
		const face = element.querySelector('.basehalf-canvas-card-world');
		const image = face?.querySelector('img.basehalf-canvas-card-world-picture');
		const mark = face?.querySelector('.basehalf-canvas-card-world-mark');
		const drawn = image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0;
		let covered = null;
		if (drawn) {
			// How many points of the picture a body covers: the picture is clear where no body is.
			const canvas = document.createElement('canvas');
			canvas.width = image.naturalWidth;
			canvas.height = image.naturalHeight;
			const context = canvas.getContext('2d');
			context.drawImage(image, 0, 0);
			const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
			covered = 0;
			for (let index = 3; index < pixels.length; index += 4) {
				if (pixels[index] > 127) {
					covered++;
				}
			}
		}
		return {
			state: face?.getAttribute('data-world') ?? null,
			source: drawn ? image.currentSrc || image.src : null,
			size: drawn ? [image.naturalWidth, image.naturalHeight] : null,
			covered,
			marked: mark instanceof HTMLElement && !mark.hidden,
			hover: mark?.getAttribute('data-basehalf-hover') ?? null,
			title: mark?.hasAttribute('title') ?? false
		};
	});
}

/**
 * Criterion 14, the card: rewriting the file of the part changes the picture on the card of the world that uses it
 * within two seconds, and a part that shares space with another object marks the card.
 */
export async function assertWorldCardFollowsTheFileOfAPart(page) {
	await assertCanvasFolder(page, FOLDER);
	await zoomCanvas(page, 'fit');
	await card(page).waitFor({ state: 'visible', timeout: 15_000 });
	const shown = await waitForReading(() => readCard(page), read => read.state === 'picture' && read.source !== null, 'the card of the world of two files to show its picture', 60_000);
	if (shown.marked || shown.size[0] !== 960 || shown.size[1] !== 720 || !(shown.covered > 960 * 720 / 5)) {
		throw new Error(`The card of a world that is right shows its picture, 4:3, without a mark: ${JSON.stringify(shown)}`);
	}

	// A lid many times as thick: the world file is as it was, and the picture is another.
	const started = Date.now();
	writeLid(30, 60);
	await page.waitForFunction(([cardPath, before]) => {
		const image = document.querySelector(`.basehalf-canvas-card[data-basehalf-card-path="${cardPath}"] img.basehalf-canvas-card-world-picture`);
		return image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0 && (image.currentSrc || image.src) !== before;
	}, [DEVICE_PATH, shown.source], { timeout: 30_000, polling: 50 }).catch(async error => {
		throw new Error(`The card of the world must show a new picture when the file of its part changes: ${JSON.stringify(await readCard(page))}`, { cause: error });
	});
	const took = Date.now() - started;
	const changed = await readCard(page);
	if (took > FOLLOW_LIMIT_MS) {
		throw new Error(`The card must show the changed part within ${FOLLOW_LIMIT_MS} ms: it took ${took} ms`);
	}
	console.log(`[basehalf-smoke] the card showed the changed part after ${took} ms`);
	if (changed.state !== 'picture' || changed.marked || changed.covered === shown.covered) {
		throw new Error(`The new picture is of the world with the changed part: ${JSON.stringify({ shown, changed })}`);
	}

	// The lid down in the wall of the shell: the card is marked, and the hover of the mark counts the pair.
	writeLid(28, 32);
	const marked = await waitForReading(() => readCard(page), read => read.marked && read.source !== changed.source, 'the card of a world whose objects share space to be marked', 30_000);
	if (marked.state !== 'picture' || marked.hover !== '1 pair of objects shares space' || marked.title) {
		throw new Error(`The mark of the card counts the pairs of objects that share space, in BaseHalf's own hover: ${JSON.stringify(marked)}`);
	}

	// Put right, the card loses its mark.
	writeLid(30, 32);
	await waitForReading(() => readCard(page), read => read.state === 'picture' && !read.marked && read.source !== marked.source, 'the mark to go when the part is put right', 30_000);
}
