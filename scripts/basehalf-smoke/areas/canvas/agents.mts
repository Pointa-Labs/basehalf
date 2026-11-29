/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// What agents do on the canvas: a card they create, a connection they write, and the selection they can see.

import fs from 'fs';
import path from 'path';
import { agentNoteWithUpstream, canvasBadgeUpstreamRows, closeCanvasBadgeFace, openCanvasBadgeFace } from './badges.mts';
import { frameCanvasCardsForConnection } from './connections.mts';
import { centerCanvasCards } from './creation.mts';
import { root, smokeHome, workspacePath } from '../../context.mts';
import { gitStatusOfWorkspace } from '../../fixture.mts';
import { assertCanvasEdgeVisible, openRootCanvas, waitForCanvasCardSelection, waitForCanvasNoteInlineEditor, zoomCanvas } from '../../lib/canvas.mts';
import { assertCardDetail, closeCardDetailIfOpen } from '../../lib/cardDetail.mts';
import { activeMarkdownRichFrame } from '../../lib/markdownRich.mts';
import { cardFramesFailing, stopCardFrames, watchCardFrames } from '../../lib/cardFrames.mts';
import { acceptAgentSkillOffer } from '../../lib/agentSkill.mts';
import { quickOpen, runCommand } from '../../lib/quickInput.mts';
import { waitUntil } from '../../lib/steps.mts';
import { openExplorerRow, readWorkspaceFile } from '../../lib/workspace.mts';

export const AGENT_CREATED_CARD_PATH = 'agent-angle.md';
export const AGENT_CREATED_CARD_CONTENT = [
	'# Agent angle',
	'',
	'Created externally as another context-consuming document.',
	''
].join('\n');

// The selection agents can see: what the user selected is recorded in
// .bh/cache/selection.yaml while the skill is installed, as a link to
// BaseHalf's own copy, the status bar under the Agent Area shows it, and
// nothing reaches git. Until then, while the offer is on, the entry says that
// agents can't see the selection and leads to the offer.
export async function assertAgentSeesSelection(page) {
	await closeCardDetailIfOpen(page);
	const recordPath = path.join(workspacePath, '.bh', 'cache', 'selection.yaml');
	const skillLink = path.join(smokeHome, '.claude', 'skills', 'basehalf');
	const sharedSkillLink = path.join(smokeHome, '.agents', 'skills', 'basehalf');
	const skillCopy = path.join(smokeHome, '.basehalf', 'agent-skill', 'basehalf');
	const settingsPath = path.join(workspacePath, '.vscode', 'settings.json');
	const isLink = target => {
		try {
			return fs.lstatSync(target).isSymbolicLink();
		} catch {
			return false;
		}
	};
	const header = '# What the user selected last in BaseHalf. BaseHalf rewrites this file; see the basehalf skill.\n';
	const readRecord = () => {
		try {
			return fs.readFileSync(recordPath, 'utf8');
		} catch {
			return undefined;
		}
	};
	const statusText = () => page.evaluate(() => document.querySelector('.basehalf-agent-selection-text')?.textContent ?? null);
	const expectSelection = async (record, shown, what) => {
		await waitUntil(() => readRecord() === record, what, 10_000).catch(error => {
			throw new Error(`${what}: the record is ${JSON.stringify(readRecord())}`, { cause: error });
		});
		await page.waitForFunction(text => (document.querySelector('.basehalf-agent-selection-text')?.textContent ?? null) === text, shown, { timeout: 10_000 }).catch(async error => {
			throw new Error(`${what}: the status bar shows ${JSON.stringify(await statusText())}`, { cause: error });
		});
	};
	const pane = page.locator('.react-flow__pane');
	const readme = page.locator('.basehalf-canvas-card[data-basehalf-card-path="README.md"]');
	const src = page.locator('.basehalf-canvas-card[data-basehalf-card-path="src"]');

	// Without the skill and with the offer turned off, as the fixture has it,
	// there is no record and nothing in the status bar.
	await pane.click({ position: { x: 16, y: 16 } });
	await page.waitForTimeout(500);
	const entryShown = () => page.evaluate(() => document.getElementById('basehalf.agentSelection') !== null);
	if (readRecord() !== undefined || await entryShown()) {
		throw new Error(`Without the skill, nothing may be recorded or shown: ${JSON.stringify({ record: readRecord(), shown: await statusText() })}`);
	}

	// With the offer turned on, the entry says that agents can't see the
	// selection, as an entry of the status bar's own with a command, which
	// shows the offer.
	const settingsBefore = fs.readFileSync(settingsPath, 'utf8');
	fs.writeFileSync(settingsPath, JSON.stringify({ ...JSON.parse(settingsBefore), 'basehalf.agents.offerSkill': true }, null, '\t'), 'utf8');
	const offerLabel = page.locator('#basehalf\\.agentSelection .statusbar-item-label');
	const offerText = () => page.evaluate(() => document.getElementById('basehalf.agentSelection')?.querySelector('.statusbar-item-label')?.textContent?.trim() ?? null);
	await page.waitForFunction(() => document.getElementById('basehalf.agentSelection')?.querySelector('.statusbar-item-label')?.textContent?.trim() === 'Agents can\'t see your selection', null, { timeout: 10_000 }).catch(async error => {
		throw new Error(`With the offer on and no skill, the entry must say that agents can't see the selection: it shows ${JSON.stringify(await offerText())}`, { cause: error });
	});
	const offerEntry = await offerLabel.evaluate(label => ({
		cursor: getComputedStyle(label).cursor,
		icon: !!label.querySelector('.codicon-eye-closed'),
		// The entry of a selection draws its own content; this one is the status bar's.
		ownContent: !!label.closest('.statusbar-item')?.querySelector('.basehalf-agent-selection')
	}));
	if (readRecord() !== undefined || offerEntry.cursor !== 'pointer' || !offerEntry.icon || offerEntry.ownContent) {
		throw new Error(`Before the skill, nothing may be recorded and the entry must lead to the offer: ${JSON.stringify({ record: readRecord(), offerEntry })}`);
	}
	await acceptAgentSkillOffer(page);
	const installedSkill = {
		target: fs.readlinkSync(skillLink),
		sharedTarget: fs.readlinkSync(sharedSkillLink),
		throughLink: fs.readFileSync(path.join(skillLink, 'SKILL.md'), 'utf8'),
		copy: fs.readFileSync(path.join(skillCopy, 'SKILL.md'), 'utf8')
	};
	if (installedSkill.target !== skillCopy || installedSkill.sharedTarget !== skillCopy || installedSkill.throughLink !== installedSkill.copy || !installedSkill.copy.startsWith('---\nname: basehalf\n')) {
		throw new Error(`Both skill folders must be links to BaseHalf's own copy: ${JSON.stringify({ target: installedSkill.target, sharedTarget: installedSkill.sharedTarget, skillCopy, startsWith: installedSkill.copy.slice(0, 40) })}`);
	}
	// The files beside SKILL.md, which it names by links outside its code (as baseHalfAgentSkillNamedFiles reads them),
	// are in the copy and read the same through both links, and the copy holds nothing else (agent skill, "The files of
	// the hardware").
	const prose = installedSkill.copy.replace(/^```[^\n]*\n[\s\S]*?^```[ \t]*$/gm, '').replace(/`[^`\n]*`/g, '');
	const named = [...new Set([...prose.matchAll(/\]\(([A-Za-z0-9_-][A-Za-z0-9._-]*)\)/g)].map(link => link[1]))];
	const readsTheSame = name => [skillLink, sharedSkillLink].every(link => fs.existsSync(path.join(link, name)) && fs.readFileSync(path.join(link, name), 'utf8') === fs.readFileSync(path.join(skillCopy, name), 'utf8'));
	const besideFiles = named.map(name => ({ name, inCopy: fs.existsSync(path.join(skillCopy, name)), throughLinks: fs.existsSync(path.join(skillCopy, name)) && readsTheSame(name) }));
	const copyEntries = fs.readdirSync(skillCopy).sort();
	if (named.length === 0 || besideFiles.some(file => !file.inCopy || !file.throughLinks) || JSON.stringify(copyEntries) !== JSON.stringify(['SKILL.md', ...named].sort())) {
		throw new Error(`BaseHalf's own copy must hold SKILL.md and the files it names, each read the same through both links: ${JSON.stringify({ named, besideFiles, copyEntries })}`);
	}
	await zoomCanvas(page, 'reset');
	await readme.waitFor({ state: 'visible', timeout: 20_000 });
	await src.waitFor({ state: 'visible', timeout: 20_000 });
	await centerCanvasCards(page, [readme, src]);
	await pane.click({ position: { x: 16, y: 16 } });
	await expectSelection(`${header}selected: "folder"\npath: "."\n`, path.basename(workspacePath), 'nothing selected records the folder of the canvas');

	// The entry is in the status bar and has no command. With the Agent Area
	// hidden it is as wide as its text; with the Agent Area shown it starts
	// under the Agent Area's left edge.
	const measureEntry = () => page.evaluate(() => {
		const content = document.querySelector('.basehalf-agent-selection');
		const item = content?.parentElement;
		const statusbar = document.querySelector('.part.statusbar');
		const agentArea = document.querySelector('.part.auxiliarybar');
		const label = item?.querySelector('.statusbar-item-label');
		const text = document.querySelector('.basehalf-agent-selection-text')?.getBoundingClientRect();
		return {
			inStatusbar: !!item && !!statusbar?.contains(item),
			left: item?.getBoundingClientRect().left,
			width: item?.getBoundingClientRect().width,
			textWidth: text?.width,
			agentAreaLeft: agentArea instanceof HTMLElement && agentArea.offsetParent !== null ? agentArea.getBoundingClientRect().left : undefined,
			labelShown: label instanceof HTMLElement && getComputedStyle(label).display !== 'none',
			cursor: content ? getComputedStyle(content).cursor : undefined
		};
	});
	const agentArea = page.locator('.part.auxiliarybar');
	const agentAreaWasShown = await agentArea.isVisible();
	if (agentAreaWasShown) {
		await runCommand(page, 'Toggle Agent Area Terminal');
		await agentArea.waitFor({ state: 'hidden', timeout: 10_000 });
	}
	await page.waitForTimeout(300);
	const alone = await measureEntry();
	await runCommand(page, 'Toggle Agent Area Terminal');
	await agentArea.waitFor({ state: 'visible', timeout: 10_000 });
	await page.waitForTimeout(500);
	const underAgentArea = await measureEntry();
	if (!agentAreaWasShown) {
		await runCommand(page, 'Toggle Agent Area Terminal');
		await agentArea.waitFor({ state: 'hidden', timeout: 10_000 });
	}
	// Under the Agent Area the entry is as wide as its text and takes at most
	// 60% of the room there, from its right end.
	const room = underAgentArea.agentAreaLeft === undefined ? 0 : underAgentArea.left + underAgentArea.width - (underAgentArea.agentAreaLeft + 8);
	if (!alone.inStatusbar || alone.labelShown || alone.cursor !== 'default' || !(alone.textWidth > 20) || alone.width > 241
		|| !underAgentArea.inStatusbar || underAgentArea.agentAreaLeft === undefined || !(underAgentArea.textWidth > 20)
		|| underAgentArea.width > room * 0.6 + 1 || underAgentArea.left < underAgentArea.agentAreaLeft + 8) {
		throw new Error(`The entry must be in the status bar with no command, show its text, and stay in the right part of the room under the Agent Area: ${JSON.stringify({ alone, underAgentArea, room })}`);
	}

	await readme.click();
	await waitForCanvasCardSelection(page, 'README.md');
	await expectSelection(`${header}selected: "card"\npath: "README.md"\n`, 'README', 'one selected card is recorded by its path and shown by its name');

	// Earlier steps can leave README.md over part of another card: press src
	// where it is on top, away from its name, which selects nothing.
	const srcPoint = await src.evaluate(card => {
		const box = card.getBoundingClientRect();
		for (let y = box.top + 4; y < box.bottom - 4; y += 6) {
			for (let x = box.left + 4; x < box.right - 4; x += 6) {
				const hit = document.elementFromPoint(x, y);
				if (hit && card.contains(hit) && !hit.closest('.basehalf-canvas-card-caption')) {
					return { x, y };
				}
			}
		}
		return undefined;
	});
	if (!srcPoint) {
		throw new Error('No part of the src card is on top');
	}
	await page.keyboard.down('Shift');
	await page.mouse.click(srcPoint.x, srcPoint.y);
	await page.keyboard.up('Shift');
	await expectSelection(`${header}selected: "cards"\npaths:\n  - "src"\n  - "README.md"\n`, '2 cards selected', 'two selected cards are recorded in list order and shown by their number');

	await pane.click({ position: { x: 16, y: 16 } });
	await expectSelection(`${header}selected: "folder"\npath: "."\n`, path.basename(workspacePath), 'a click on empty canvas records the folder again');

	// Text selected in the note on its card: the lines it is on, and its text as the note shows it.
	await readme.locator('.bh-md-preview p', { hasText: 'soft-line-beta' }).first().dblclick();
	const editor = await waitForCanvasNoteInlineEditor(page, 'README.md');
	const ends = await editor.editable.evaluate(root => {
		const pointOf = (token, atEnd) => {
			const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
			let node;
			while ((node = walker.nextNode())) {
				const offset = node.textContent?.indexOf(token) ?? -1;
				if (offset >= 0) {
					const range = document.createRange();
					range.setStart(node, offset + (atEnd ? token.length : 0));
					range.collapse(true);
					const box = range.getClientRects()[0] ?? range.getBoundingClientRect();
					return { x: box.left + (atEnd ? 1 : -1), y: box.top + box.height / 2 };
				}
			}
			throw new Error(`No text ${token} in the note editor`);
		};
		return { from: pointOf('soft-line-beta', false), to: pointOf('soft-line-gamma', true) };
	});
	await page.mouse.move(ends.from.x + 1, ends.from.y);
	await page.mouse.down();
	await page.mouse.move(ends.to.x, ends.to.y, { steps: 8 });
	await page.mouse.up();
	const textRecord = `${header}selected: "text"\npath: "README.md"\nfirst_line: 4\nlast_line: 5\ntext: "soft-line-beta\\nsoft-line-gamma"\n`;
	await expectSelection(textRecord, 'soft-line-beta soft-line-gamma', 'selected text is recorded with its lines and shown by its start');

	// Focus elsewhere in the window keeps the record, and the note keeps showing the selection.
	// As when the user clicks into the Agent Area to ask an agent: its
	// terminal, or else the sidebar's list, takes focus. Neither opens anything.
	const movedTo = await page.evaluate(() => {
		const target = document.querySelector('.part.auxiliarybar .xterm-helper-textarea') ?? document.querySelector('.part.sidebar .monaco-list');
		if (!(target instanceof HTMLElement)) {
			return undefined;
		}
		target.focus();
		return target.className;
	});
	if (!movedTo) {
		throw new Error('Nothing outside the note could take focus');
	}
	await page.waitForTimeout(600);
	const kept = await editor.editable.evaluate(root => ({
		focused: root.contains(document.activeElement),
		highlighted: Array.from(root.querySelectorAll('.basehalf-canvas-markdown-inline-inactive-selection')).map(element => element.textContent).join('|')
	}));
	if (readRecord() !== textRecord || kept.focused || !kept.highlighted.includes('soft-line-beta') || !kept.highlighted.includes('soft-line-gamma')) {
		throw new Error(`Focus elsewhere must keep the record and the highlight: ${JSON.stringify({ record: readRecord(), ...kept })}`);
	}

	// An agent writes the note while the user is elsewhere: the selection
	// follows its text, keeps its highlight, and the record its new lines.
	const readmePath = path.join(workspacePath, 'README.md');
	const readmeBefore = fs.readFileSync(readmePath, 'utf8');
	if (!readmeBefore.startsWith('# Smoke README\n\n')) {
		throw new Error('The README fixture changed; this step writes above its first paragraph');
	}
	fs.writeFileSync(readmePath, readmeBefore.replace('# Smoke README\n\n', '# Smoke README\n\nAdded by an agent.\n\n'), 'utf8');
	const movedRecord = `${header}selected: "text"\npath: "README.md"\nfirst_line: 6\nlast_line: 7\ntext: "soft-line-beta\\nsoft-line-gamma"\n`;
	await expectSelection(movedRecord, 'soft-line-beta soft-line-gamma', 'the selection follows a write made elsewhere to lines 6 and 7');
	const afterWrite = await editor.editable.evaluate(root => ({
		focused: root.contains(document.activeElement),
		highlighted: Array.from(root.querySelectorAll('.basehalf-canvas-markdown-inline-inactive-selection')).map(element => element.textContent).join('|')
	}));
	if (afterWrite.focused || !afterWrite.highlighted.includes('soft-line-beta') || !afterWrite.highlighted.includes('soft-line-gamma')) {
		throw new Error(`After a write made elsewhere the note must still show the selection: ${JSON.stringify(afterWrite)}`);
	}
	fs.writeFileSync(readmePath, readmeBefore, 'utf8');
	await expectSelection(textRecord, 'soft-line-beta soft-line-gamma', 'the selection follows the note back to lines 4 and 5');

	// Escape ends the editing and leaves the card selected. Focus returns to
	// the note without a click, so the text is still selected when Escape comes.
	await editor.editable.evaluate(root => (root as HTMLElement).focus());
	await page.keyboard.press('Escape');
	await editor.host.waitFor({ state: 'detached', timeout: 15_000 });
	await expectSelection(`${header}selected: "card"\npath: "README.md"\n`, 'README', 'the card stays recorded after editing ends');

	// Card Detail's rich projection: selected text is recorded with its line,
	// stays drawn in grey while focus is elsewhere, and a press on the page
	// around the document, where no caret goes, ends the selection.
	await quickOpen(page, 'README.md');
	await assertCardDetail(page, 'README.md');
	await expectSelection(`${header}selected: "card"\npath: "README.md"\n`, 'README', 'Card Detail records its card');
	const frame = await activeMarkdownRichFrame(page);
	const frameBox = await (await frame.frameElement()).boundingBox();
	const word = await frame.evaluate(() => {
		const walker = document.createTreeWalker(document.querySelector('.ProseMirror') ?? document.body, NodeFilter.SHOW_TEXT);
		let node;
		while ((node = walker.nextNode())) {
			const offset = node.textContent?.indexOf('soft-line-beta') ?? -1;
			if (offset >= 0) {
				const range = document.createRange();
				range.setStart(node, offset);
				range.setEnd(node, offset + 'soft-line-beta'.length);
				const box = range.getBoundingClientRect();
				const scroll = document.querySelector('.basehalf-markdown-rich-scroll')?.getBoundingClientRect();
				const page = document.querySelector('.basehalf-markdown-rich-page')?.getBoundingClientRect();
				return { left: box.left, right: box.right, y: box.top + box.height / 2, blankX: scroll && page ? (scroll.left + page.left) / 2 : 4 };
			}
		}
		throw new Error('No soft-line-beta in Card Detail');
	});
	if (!frameBox) {
		throw new Error('Card Detail has no frame box');
	}
	await page.mouse.move(frameBox.x + word.left + 1, frameBox.y + word.y);
	await page.mouse.down();
	await page.mouse.move(frameBox.x + word.right - 1, frameBox.y + word.y, { steps: 6 });
	await page.mouse.up();
	await expectSelection(`${header}selected: "text"\npath: "README.md"\nfirst_line: 4\nlast_line: 4\ntext: "soft-line-beta"\n`, 'soft-line-beta', 'text selected in Card Detail is recorded with its line');
	const selectionStyle = () => frame.evaluate(() => {
		const paragraph = Array.from(document.querySelectorAll('.ProseMirror p')).find(element => element.textContent?.includes('soft-line-beta'));
		return {
			focused: document.querySelector('.ProseMirror')?.classList.contains('ProseMirror-focused'),
			background: paragraph ? getComputedStyle(paragraph, '::selection').backgroundColor : undefined
		};
	});
	const focusedSelection = await selectionStyle();
	await page.evaluate(() => {
		const elsewhere = document.querySelector('.part.auxiliarybar .xterm-helper-textarea') ?? document.querySelector('.part.sidebar .monaco-list');
		(elsewhere as HTMLElement | null)?.focus();
	});
	const unfocusedSelection = await selectionStyle();
	if (!focusedSelection.focused || unfocusedSelection.focused || !unfocusedSelection.background
		|| unfocusedSelection.background === focusedSelection.background || /^rgba\(0, 0, 0, 0\)$|^transparent$/.test(unfocusedSelection.background)) {
		throw new Error(`Card Detail must draw its selection in grey while focus is elsewhere: ${JSON.stringify({ focusedSelection, unfocusedSelection })}`);
	}
	await page.mouse.click(frameBox.x + word.blankX, frameBox.y + word.y);
	await expectSelection(`${header}selected: "card"\npath: "README.md"\n`, 'README', 'a press on the page around the document ends the selection');
	await closeCardDetailIfOpen(page);

	// Text in the Changes view of a file: on its right side lines of the file, on its
	// left side lines of the earlier version, which the record says (the changes of a
	// file, rule 15).
	const changedReadme = path.join(workspacePath, 'README.md');
	const changedReadmeBefore = fs.readFileSync(changedReadme, 'utf8');
	fs.writeFileSync(changedReadme, `${changedReadmeBefore}\nA line an agent wrote.\n`, 'utf8');
	await runCommand(page, 'Git: Refresh');
	await openRootCanvas(page);
	await readme.locator('.basehalf-canvas-card-caption .basehalf-canvas-card-change').click({ timeout: 20_000 });
	const changesSide = side => page.locator(`.basehalf-card-detail-surface.active .editor.${side} .view-lines`);
	await changesSide('modified').waitFor({ state: 'visible', timeout: 10_000 });
	await changesSide('modified').click({ position: { x: 100, y: 10 } });
	await page.keyboard.press('Meta+A');
	await waitUntil(() => /selected: "text"[\s\S]*first_line: 1[\s\S]*A line an agent wrote/.test(readRecord() ?? '') && !/committed: true/.test(readRecord() ?? ''), 'text on the right side of the Changes view in the record', 10_000);
	await changesSide('original').click({ position: { x: 100, y: 10 } });
	await page.keyboard.press('Meta+A');
	await waitUntil(() => /first_line: 1[\s\S]*committed: true/.test(readRecord() ?? '') && !/A line an agent wrote/.test(readRecord() ?? ''), 'text on the left side of the Changes view in the record, as an earlier version', 10_000);
	await closeCardDetailIfOpen(page);
	fs.writeFileSync(changedReadme, changedReadmeBefore, 'utf8');
	await runCommand(page, 'Git: Refresh');

	// What is selected in the editor on a code card reaches agents as a selection in Source does (code cards, rule 23).
	const codeFile = path.join(workspacePath, 'agent-code.ts');
	fs.writeFileSync(codeFile, 'export const first = 1;\nexport const second = 2;\n', 'utf8');
	const codeCard = page.locator('.basehalf-canvas-card[data-basehalf-card-path="agent-code.ts"]');
	// The card takes the first free place, which is below the view while the rows of the folders the steps before
	// removed still hold their places for 60 seconds (canvas card placement, "A chosen row whose item is gone"); a
	// code card out of view draws no lines. All cards are brought into view.
	await codeCard.waitFor({ state: 'attached', timeout: 15_000 });
	await zoomCanvas(page, 'fit');
	await codeCard.locator('.basehalf-canvas-code-scroller').waitFor({ state: 'visible', timeout: 15_000 });
	await codeCard.locator('.basehalf-canvas-code-scroller').dblclick({ timeout: 10_000 });
	await codeCard.locator('.basehalf-canvas-code-editor .monaco-editor').waitFor({ state: 'visible', timeout: 10_000 });
	await page.keyboard.press('Meta+A');
	await waitUntil(() => /selected: "text"[\s\S]*path: "agent-code\.ts"[\s\S]*first_line: 1[\s\S]*export const second/.test(readRecord() ?? ''), 'text selected on a code card to be recorded', 10_000);
	await page.keyboard.press('Escape');
	await codeCard.locator('.basehalf-canvas-code-editor').waitFor({ state: 'detached', timeout: 10_000 });
	fs.rmSync(codeFile);
	await codeCard.waitFor({ state: 'detached', timeout: 15_000 });

	if (/\.bh\/cache/.test(gitStatusOfWorkspace())) {
		throw new Error(`The record must stay out of git: ${gitStatusOfWorkspace()}`);
	}

	// Share the Selection, turned off, takes the record and the entry away at once and leaves the skill
	// linked; turned on again, both are back (the selection agents can see, "The record").
	await pane.click({ position: { x: 16, y: 16 } });
	await expectSelection(`${header}selected: "folder"\npath: "."\n`, path.basename(workspacePath), 'the folder recorded before the selection stops being shared');
	const settingsShared = fs.readFileSync(settingsPath, 'utf8');
	fs.writeFileSync(settingsPath, JSON.stringify({ ...JSON.parse(settingsShared), 'basehalf.agents.shareSelection': false }, null, '\t'), 'utf8');
	await waitUntil(() => readRecord() === undefined, 'the record to go once the selection is not shared', 10_000);
	await page.waitForFunction(() => document.getElementById('basehalf.agentSelection') === null, null, { timeout: 10_000 });
	// A selection made meanwhile is not recorded.
	await readme.click();
	await waitForCanvasCardSelection(page, 'README.md');
	await page.waitForTimeout(600);
	if (readRecord() !== undefined || !isLink(skillLink) || await entryShown()) {
		throw new Error(`While the selection is not shared nothing may be recorded or shown, and the skill stays linked: ${JSON.stringify({ record: readRecord(), linked: isLink(skillLink), shown: await statusText() })}`);
	}
	fs.writeFileSync(settingsPath, settingsShared, 'utf8');
	await expectSelection(`${header}selected: "card"\npath: "README.md"\n`, 'README', 'the selected card recorded once the selection is shared again');
	await pane.click({ position: { x: 16, y: 16 } });

	// Without the skill the record and the entry go: a removal answers the
	// offer, so the entry does not show the offer either. The link and
	// BaseHalf's own copy go with it.
	await runCommand(page, 'BaseHalf: Remove Agent Skill');
	await waitUntil(() => readRecord() === undefined, 'the record to go with the skill', 10_000);
	await page.waitForFunction(() => document.getElementById('basehalf.agentSelection') === null, null, { timeout: 10_000 });
	if (isLink(skillLink) || isLink(sharedSkillLink) || fs.existsSync(skillCopy)) {
		throw new Error(`Remove Agent Skill must take away the links and BaseHalf's own copy: ${JSON.stringify({ link: isLink(skillLink), sharedLink: isLink(sharedSkillLink), copy: fs.existsSync(skillCopy) })}`);
	}
	fs.writeFileSync(settingsPath, settingsBefore, 'utf8');
	await pane.click({ position: { x: 16, y: 16 } });
}

// An AGENT creates a user file with its own tools. BaseHalf observes the real
// file and projects it as a card without requiring a canvas.yaml geometry row.
export async function assertAgentCreatesCard(page) {
	fs.writeFileSync(path.join(workspacePath, AGENT_CREATED_CARD_PATH), AGENT_CREATED_CARD_CONTENT, 'utf8');

	await page.locator(`.basehalf-canvas-card[data-basehalf-card-path="${AGENT_CREATED_CARD_PATH}"]`)
		.waitFor({ state: 'visible', timeout: 10_000 });
}

// Canvas card interaction continuity, "A card that appears shows its face":
// notes that an agent writes at once into the shown folder appear in one frame,
// each with its face, never with a loading face that fills in later.
export async function assertAgentNotesAppearWithFaces(page) {
	const names = ['Probe one', 'Probe two', 'Probe three', 'Probe four', 'Probe five', 'Probe six'];
	const paths = names.map(name => `${name}.md`);
	// The notes follow README.md: with the canvas small enough, they appear in sight beside it.
	await closeCardDetailIfOpen(page);
	await openRootCanvas(page);
	const readme = page.locator('.basehalf-canvas-card[data-basehalf-card-path="README.md"]');
	await centerCanvasCards(page, [readme]);
	await page.locator('.basehalf-canvas-cards').focus();
	for (let step = 0; step < 4; step++) {
		await zoomCanvas(page, 'out', { preserveFocus: true });
	}
	await centerCanvasCards(page, [readme]);
	await watchCardFrames(page);
	for (const [index, name] of names.entries()) {
		fs.writeFileSync(path.join(workspacePath, paths[index]), `---\nupstream:\n  - README.md\n---\n# ${name}\n\nA line that an agent wrote.\n`, 'utf8');
	}
	await page.waitForFunction(count => document.querySelectorAll('.basehalf-canvas-card[data-basehalf-card-path^="Probe "]').length === count, names.length, { timeout: 15_000 });
	await page.waitForTimeout(600);
	const frames = await stopCardFrames(page);
	try {
		for (const [index, name] of names.entries()) {
			const failing = cardFramesFailing(frames, [paths[index]], card => card.shell || (!card.loading && card.text.includes(name)));
			if (failing.wrong.length) {
				throw new Error(`The card of ${paths[index]} must appear with its face: of ${failing.shown} frames, ${failing.wrong.length} did not show it, first ${JSON.stringify(failing.wrong[0])}`);
			}
		}
		const drawn = paths.filter(cardPath => frames.some(frame => frame.cards.some(card => card.path === cardPath && !card.shell)));
		if (drawn.length < 3) {
			throw new Error(`At least three of the notes must appear in sight to be checked, ${drawn.length} did: ${JSON.stringify(drawn)}`);
		}
		const firsts = paths.map(cardPath => frames.findIndex(frame => frame.cards.some(card => card.path === cardPath)));
		if (new Set(firsts).size !== 1) {
			throw new Error(`Notes written at once must appear in one frame: ${JSON.stringify(Object.fromEntries(paths.map((cardPath, index) => [cardPath, firsts[index]])))}`);
		}
	} finally {
		for (const cardPath of paths) {
			fs.rmSync(path.join(workspacePath, cardPath), { force: true });
		}
		await page.waitForFunction(() => document.querySelectorAll('.basehalf-canvas-card[data-basehalf-card-path^="Probe "]').length === 0, undefined, { timeout: 15_000 });
	}
}

// Canvas card interaction continuity, criterion 12: a pinch is one gesture.
// The canvas library starts a pinch anew on each of its wheel events and ends
// it once; counted as many gestures, it held every drawing until the next
// click. A note written after a pinch gets its card with no click.
export async function assertAgentNoteAppearsAfterAPinch(page) {
	const name = 'Probe after a pinch';
	const cardPath = `${name}.md`;
	await closeCardDetailIfOpen(page);
	await openRootCanvas(page);
	const readme = page.locator('.basehalf-canvas-card[data-basehalf-card-path="README.md"]');
	await centerCanvasCards(page, [readme]);
	const box = await readme.boundingBox();
	if (!box) {
		throw new Error('README.md has no card to pinch beside');
	}
	// Over empty canvas below README.md, six wheel events with the zoom key, as a trackpad pinch sends them.
	await page.mouse.move(box.x + box.width / 2, box.y + box.height + 40);
	await page.keyboard.down('Control');
	try {
		for (let event = 0; event < 6; event++) {
			await page.mouse.wheel(0, 3);
			await page.waitForTimeout(40);
		}
	} finally {
		await page.keyboard.up('Control');
	}
	await page.waitForTimeout(400);
	try {
		fs.writeFileSync(path.join(workspacePath, cardPath), `---\nupstream:\n  - README.md\n---\n# ${name}\n\nA line that an agent wrote after a pinch.\n`, 'utf8');
		const appeared = await page.waitForFunction(
			cardPathToFind => Array.from(document.querySelectorAll('.basehalf-canvas-card[data-basehalf-card-path]')).some(card => card.getAttribute('data-basehalf-card-path') === cardPathToFind),
			cardPath,
			{ timeout: 2_000 }
		).then(() => true, () => false);
		if (!appeared) {
			throw new Error(`${cardPath}, written after a pinch, must get its card within 2 s with no click`);
		}
	} finally {
		fs.rmSync(path.join(workspacePath, cardPath), { force: true });
		await page.locator(`.basehalf-canvas-card[data-basehalf-card-path="${cardPath}"]`).waitFor({ state: 'detached', timeout: 15_000 });
	}
}

// An AGENT edits the note's `upstream` list as ordinary text (D37). The index
// picks up the saved file: a new entry draws its edge, and an entry that names
// nothing is one dangling issue on the card and an inline row in its badge
// editor, where Remove repairs it by explicit action. An open Card Detail
// refreshes its collapsed summary in place, keeping keyboard focus.
export async function assertAgentUpstreamEditDrawsEdge(page) {
	const note = AGENT_CREATED_CARD_PATH;
	const notePath = path.join(workspacePath, note);
	const noteCard = page.locator(`.basehalf-canvas-card[data-basehalf-card-path="${note}"]`);
	const readme = page.locator('.basehalf-canvas-card[data-basehalf-card-path="README.md"]');
	const docs = page.locator('.basehalf-canvas-card[data-basehalf-card-path="docs"]');
	await frameCanvasCardsForConnection(page, [readme, docs, noteCard]);
	fs.writeFileSync(notePath, agentNoteWithUpstream(['docs', 'README.md', 'missing-source.md']), 'utf8');
	await assertCanvasEdgeVisible(page, 'README.md', note);
	await assertCanvasEdgeVisible(page, 'docs', note);
	const issueMarker = noteCard.locator('.basehalf-canvas-card-badge-dot.issue[data-testid="card-reference-issue-marker"]:visible');
	await issueMarker.waitFor({ state: 'visible', timeout: 10_000 });
	if (await issueMarker.getAttribute('data-reference-issue-count') !== '1') {
		throw new Error('The dangling upstream entry did not expose exactly one card-level issue');
	}

	await openCanvasBadgeFace(noteCard);
	await page.waitForFunction(path => {
		const rows = Array.from(document.querySelectorAll(`.basehalf-canvas-card[data-basehalf-card-path="${CSS.escape(path)}"] [data-testid="badge-upstream-row"]`));
		return rows.map(row => row.getAttribute('data-upstream-status')).join(',') === 'valid,valid,dangling';
	}, note, { timeout: 10_000 });
	const rows = await canvasBadgeUpstreamRows(noteCard);
	if (JSON.stringify(rows) !== JSON.stringify(['valid:docs', 'valid:README.md', 'dangling:missing-source.md'])) {
		throw new Error(`The badge editor did not list the note's own upstream entries in file order: ${JSON.stringify(rows)}`);
	}
	await noteCard.locator('[data-testid="badge-downstream-empty"]', { hasText: 'Nothing draws on this card yet.' }).waitFor({ state: 'visible', timeout: 10_000 });
	await noteCard.locator('[data-testid="badge-upstream-row"][data-upstream-status="dangling"] [data-testid="badge-upstream-remove"]').click();
	await waitUntil(() => readWorkspaceFile(note) === agentNoteWithUpstream(['docs', 'README.md']), 'Remove to delete only the dangling entry from the note');
	await issueMarker.waitFor({ state: 'detached', timeout: 10_000 });
	await closeCanvasBadgeFace(noteCard);

	// Both sides of a merge added the list: BaseHalf cannot read it. The badge
	// states that in plain words and offers Rebuild List, which keeps every
	// connection after the user confirms. Nothing sends the user to the file.
	fs.writeFileSync(notePath, `---\nupstream:\n  - docs\nupstream:\n  - README.md\n---\n${AGENT_CREATED_CARD_CONTENT}`, 'utf8');
	await issueMarker.waitFor({ state: 'visible', timeout: 10_000 });
	await openCanvasBadgeFace(noteCard);
	const storeIssue = noteCard.locator('[data-testid="badge-upstream"] .basehalf-canvas-card-badge-issue-row[data-upstream-issue="store"]');
	await storeIssue.waitFor({ state: 'visible', timeout: 10_000 });
	const storeIssueText = await storeIssue.locator('.basehalf-canvas-card-badge-issue-message').textContent();
	if (storeIssueText !== 'BaseHalf can\'t read this upstream list.') {
		throw new Error(`The unreadable upstream list is not stated in plain words: ${JSON.stringify(storeIssueText)}`);
	}
	const upstreamSectionText = await noteCard.locator('[data-testid="badge-upstream"]').textContent() ?? '';
	if (/Open File|frontmatter|YAML|`/.test(upstreamSectionText)) {
		throw new Error(`The Upstream section names code or offers to open the file: ${JSON.stringify(upstreamSectionText)}`);
	}
	await storeIssue.locator('[data-testid="badge-upstream-rebuild"]').click();
	const rebuildDialog = page.locator('.monaco-dialog-box', { hasText: 'Rebuild the upstream list of' }).first();
	await rebuildDialog.waitFor({ state: 'visible', timeout: 10_000 });
	await rebuildDialog.locator('.monaco-button', { hasText: /^Rebuild List$/ }).click();
	await rebuildDialog.waitFor({ state: 'hidden', timeout: 10_000 });
	await waitUntil(() => readWorkspaceFile(note) === agentNoteWithUpstream(['docs', 'README.md']), 'Rebuild List to write one list that keeps both connections');
	await issueMarker.waitFor({ state: 'detached', timeout: 10_000 });
	await closeCanvasBadgeFace(noteCard);
	await assertCanvasEdgeVisible(page, 'README.md', note);
	await assertCanvasEdgeVisible(page, 'docs', note);

	// The same edit reaches an open Card Detail through its live refresh: the
	// collapsed summary changes in place and focus stays on the toggle.
	await openExplorerRow(page, note);
	await assertCardDetail(page, note);
	const detailBadgeToggle = page.locator('[data-testid="card-detail-badge-toggle"]');
	await detailBadgeToggle.waitFor({ state: 'visible', timeout: 10_000 });
	const detailSummaryIs = expected => page.waitForFunction(text => {
		const toggle = document.querySelector('.basehalf-card-detail.visible [data-testid="card-detail-badge-toggle"]');
		return toggle?.getAttribute('aria-expanded') === 'false'
			&& toggle.querySelector('.basehalf-card-detail-badge-summary')?.textContent?.trim() === text
			&& toggle.getAttribute('data-reference-issue-count') === '0';
	}, expected, { timeout: 10_000 });
	await detailSummaryIs('↑2 upstream · ↓0 downstream');
	await detailBadgeToggle.focus();
	fs.writeFileSync(notePath, agentNoteWithUpstream(['docs']), 'utf8');
	await detailSummaryIs('↑1 upstream · ↓0 downstream');
	await page.waitForFunction(() => document.activeElement?.getAttribute('data-testid') === 'card-detail-badge-toggle', null, { timeout: 10_000 });
	fs.writeFileSync(notePath, agentNoteWithUpstream(['docs', 'README.md']), 'utf8');
	await detailSummaryIs('↑2 upstream · ↓0 downstream');
	await closeCardDetailIfOpen(page);
	await assertCanvasEdgeVisible(page, 'README.md', note);
	await assertCanvasEdgeVisible(page, 'docs', note);
}
