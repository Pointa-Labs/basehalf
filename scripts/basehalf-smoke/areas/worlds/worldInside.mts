/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// Looking inside a world and moving its joints in the view (docs/specs/worlds.md, "Looking inside" and "Joints in the
// view", D181): on a hinged case, the slider moves the lid in a preview and no file changes, what the check of the
// joint found is drawn on the slider with the limit where the lid meets its stop, a section cuts the case and the panel
// says where, and the lid hidden from its row shows what is inside. The panel stands beside the world.

import fs from 'fs';
import path from 'path';
import { logsPath, workspacePath } from '../../context.mts';
import { assertCardDetail } from '../../lib/cardDetail.mts';
import { quickOpen } from '../../lib/quickInput.mts';
import { waitForReading } from '../../lib/steps.mts';

const CASE_PATH = 'hinged.world.json';

/**
 * A box, a lid hinged along its back edge whose angle is the joint `open`, from 0 to 120, and a stop behind the
 * hinge that the lid meets on its way up, between 45 and 60 degrees.
 */
const CASE_WORLD = `{
	// A lid on a box, hinged along its back edge, and a stop behind it.
	"world": 1,
	"parameters": { "open": { "value": 0, "range": [0, 120] } },
	"objects": [
		{ "name": "base", "color": "#d9dde2", "steps": [ { "name": "body", "do": "box", "from": [0, 0, 0], "to": [40, 30, 10] } ] },
		{ "name": "lid", "color": "#8fb3d9", "steps": [ { "name": "plate", "do": "box", "from": [0, 0, 10], "to": [40, 30, 12] } ],
			"turn": { "around": "-x", "at": [0, 30, 10], "angle": "open" } },
		{ "name": "stop", "steps": [ { "name": "bar", "do": "box", "from": [10, 31, 12], "to": [30, 33, 40] } ] }
	]
}
`;

const view = page => page.locator('.basehalf-card-detail-surface.active .basehalf-world-view');
const readView = page => view(page).evaluate(element => ({
	state: element.getAttribute('data-world-state'),
	builds: Number(element.getAttribute('data-world-builds') ?? 0),
	classes: element.className,
	preview: element.getAttribute('data-world-preview'),
	shared: element.getAttribute('data-world-shared'),
	section: element.getAttribute('data-world-section'),
	hidden: element.getAttribute('data-world-hidden'),
	problems: [...element.querySelectorAll('.basehalf-world-view-problem')].map(line => line.textContent),
	checked: element.querySelector('.basehalf-world-view-joint')?.getAttribute('data-checked') ?? null,
	found: [...element.querySelectorAll('[data-testid="world-joint-found"] > *')].map(line => line.textContent),
	stretches: element.querySelectorAll('.basehalf-world-view-slider-stretch').length,
	value: element.querySelector('.basehalf-world-view-joint-value')?.textContent ?? null,
	objects: [...element.querySelectorAll('.basehalf-world-view-object-row')].map(row => row.getAttribute('data-object')),
	stage: (() => { const box = element.querySelector('.basehalf-world-view-stage').getBoundingClientRect(); return { left: Math.round(box.left), right: Math.round(box.right) }; })(),
	panel: (() => { const box = element.querySelector('[data-testid="world-numbers"]').getBoundingClientRect(); return { left: Math.round(box.left), right: Math.round(box.right) }; })()
}));

/** The world is drawn at the next frame, and what the view says is of what it drew. */
const drawn = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(undefined)))));

async function keepPicture(page, name) {
	fs.mkdirSync(logsPath, { recursive: true });
	await page.locator('.basehalf-card-detail.visible').screenshot({ path: path.join(logsPath, name) });
}

/**
 * Criteria 52 to 57 on a hinged case: the panel stands beside the world; the check of `open` draws where the lid
 * meets its stop on the slider; a drag of the slider moves the lid in a preview, the space it shares with the stop
 * past it drawn, and no file changes; Escape puts it back; a section across `y` cuts the case and says where; and
 * the lid hidden from its row leaves the box alone in view.
 */
export async function assertWorldJointMovesInPreviewAndTheInsideIsSeen(page) {
	fs.writeFileSync(path.join(workspacePath, CASE_PATH), CASE_WORLD, 'utf8');
	const original = fs.readFileSync(path.join(workspacePath, CASE_PATH));
	await quickOpen(page, CASE_PATH);
	await assertCardDetail(page, CASE_PATH);
	await page.waitForFunction(() => document.querySelector('.basehalf-card-detail-surface.active .basehalf-world-view')?.getAttribute('data-world-state') === 'built', null, { timeout: 60_000 }).catch(async error => {
		throw new Error(`The hinged case was not built: ${JSON.stringify(await readView(page))}`, { cause: error });
	});
	// The panel stands beside the world in a view 900 pixels wide or more, and nothing of the stage lies under it; in a narrower one it lies over it.
	const opened = await readView(page);
	const wide = opened.panel.right - opened.stage.left >= 900;
	const beside = opened.classes.includes('panel-beside') && opened.stage.right <= opened.panel.left + 1;
	const over = opened.classes.includes('panel-over') && opened.stage.right >= opened.panel.right - 1;
	if ((wide ? !beside : !over) || opened.objects.join(' ') !== 'base lid stop') {
		throw new Error(`The panel stands beside the world in a view wide enough, and over it otherwise, with the objects of the world at its top: ${JSON.stringify(opened)}`);
	}

	// What the check of the joint found: the lid in the stop from where it meets it to the end of the range.
	const checked = await waitForReading(() => readView(page), now => now.checked === 'true', 'the check of the joint', 60_000);
	const stretch = /^lid and stop share space from (\d+(?:\.\d+)?) to 120$/.exec(checked.found[0] ?? '');
	if (!stretch || Number(stretch[1]) <= 45 || Number(stretch[1]) >= 60 || checked.stretches !== 1) {
		throw new Error(`The slider shows where the lid meets its stop, from there to the end of the range: ${JSON.stringify(checked)}`);
	}

	// A drag of the slider to its end: the lid open past its stop, in a preview, and the space it shares with the stop drawn.
	const slider = view(page).locator('[data-testid="world-joint-slider"]');
	const track = await slider.locator('.basehalf-world-view-slider-track').boundingBox();
	await page.mouse.move(track.x + 1, track.y + track.height / 2);
	await page.mouse.down();
	for (let step = 1; step <= 12; step++) {
		await page.mouse.move(track.x + track.width * step / 12, track.y + track.height / 2);
	}
	await page.mouse.up();
	const moved = await waitForReading(() => readView(page), now => now.preview === 'open=120' && now.shared === '1', 'the lid in the stop, in a preview', 20_000);
	if (moved.problems.join(' ') !== moved.problems.find(line => /^lid and stop share [\d.]+ cubic mm$/.test(line)) || moved.builds !== opened.builds) {
		throw new Error(`A preview is drawn without a build of the file, with the space the lid and the stop share: ${JSON.stringify(moved)}`);
	}
	if (!fs.readFileSync(path.join(workspacePath, CASE_PATH)).equals(original)) {
		throw new Error('A preview of a joint changes no file');
	}
	await drawn(page);
	await keepPicture(page, 'world-joint-preview.png');

	// A press on the line of what was found moves the lid to where it first meets the stop.
	await view(page).locator('.basehalf-world-view-joint-line-found.stretch').click();
	await waitForReading(() => readView(page), now => now.preview === `open=${stretch[1]}`, 'the lid where it meets its stop');

	// Escape puts the world back as the file has it.
	await view(page).locator('.basehalf-world-view-stage').focus();
	await page.keyboard.press('Escape');
	const back = await waitForReading(() => readView(page), now => now.preview === null, 'the world back as the file has it');
	if (back.shared !== '0' || back.value !== '0') {
		throw new Error(`Escape puts the joint back where the file has it: ${JSON.stringify(back)}`);
	}

	// A section across y, through the middle of the case, and the lid hidden from its row.
	await view(page).locator('.basehalf-world-view-section-axis[data-axis="y"]').click();
	await view(page).locator('.basehalf-world-view-object-row[data-object="lid"] [data-testid="world-object-hide"]').click();
	const inside = await waitForReading(() => readView(page), now => now.section === 'y = 16.5' && now.hidden === 'lid', 'the section and the hidden lid');
	await drawn(page);
	await keepPicture(page, 'world-section-hidden-lid.png');
	if (!fs.readFileSync(path.join(workspacePath, CASE_PATH)).equals(original) || inside.builds !== opened.builds) {
		throw new Error(`Looking inside changes no file and builds nothing: ${JSON.stringify(inside)}`);
	}
	await page.keyboard.press('Escape');
	await page.locator('.basehalf-card-detail.visible').waitFor({ state: 'hidden', timeout: 10_000 });
}
