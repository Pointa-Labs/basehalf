/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The BaseHalf skill of the smoke's own home folder, without which BaseHalf records no selection for agents.

import fs from 'fs';
import path from 'path';
import { smokeHome, workspacePath } from '../context.mts';
import { clickNotificationAction } from './notifications.mts';
import { waitUntil } from './steps.mts';

const skillLinks = [path.join(smokeHome, '.claude', 'skills', 'basehalf'), path.join(smokeHome, '.agents', 'skills', 'basehalf')];

function isLink(target) {
	try {
		return fs.lstatSync(target).isSymbolicLink();
	} catch {
		return false;
	}
}

/** Where BaseHalf records what the user selected, and what the record starts with. */
export const selectionRecordPath = path.join(workspacePath, '.bh', 'cache', 'selection.yaml');
export const SELECTION_RECORD_HEADER = '# What the user selected last in BaseHalf. BaseHalf rewrites this file; see the basehalf skill.\n';

export function readSelectionRecord() {
	try {
		return fs.readFileSync(selectionRecordPath, 'utf8');
	} catch {
		return undefined;
	}
}

/** What the entry of the status bar says of the selection, or null while it shows none. */
export function selectionStatusText(page) {
	return page.evaluate(() => document.querySelector('.basehalf-agent-selection-text')?.textContent ?? null);
}

/** Takes the offer the entry of the status bar leads to: both skill folders of the smoke's home become links. */
export async function acceptAgentSkillOffer(page) {
	await page.locator('#basehalf\\.agentSelection .statusbar-item-label').click();
	await clickNotificationAction(page, 'Install the BaseHalf skill for your agents?', 'Install');
	await waitUntil(() => skillLinks.every(isLink), 'both skill folders to become links', 10_000);
}

/** Installs the skill in the smoke's home through the offer, which the fixture turns off. */
export async function installAgentSkill(page) {
	if (skillLinks.every(isLink)) {
		return;
	}
	const settingsPath = path.join(workspacePath, '.vscode', 'settings.json');
	fs.writeFileSync(settingsPath, JSON.stringify({ ...JSON.parse(fs.readFileSync(settingsPath, 'utf8')), 'basehalf.agents.offerSkill': true }, null, '\t'), 'utf8');
	await page.waitForFunction(() => document.getElementById('basehalf.agentSelection')?.querySelector('.statusbar-item-label')?.textContent?.trim() === 'Agents can\'t see your selection', null, { timeout: 15_000 });
	await acceptAgentSkillOffer(page);
}
