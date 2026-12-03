/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// A note's title names its file, and its card shows no name above it.

import fs from 'fs';
import path from 'path';
import process from 'process';
import { centerCanvasCards, deleteCanvasCardFromItsMenu } from './creation.mts';
import { workspacePath } from '../../context.mts';
import { cardFramesFailing, stopCardFrames, watchCardFrames } from '../../lib/cardFrames.mts';
import { clickCanvasCreateAction, emptyCanvasPoint, waitForCanvasCardSelection, waitForCanvasNoteInlineEditor } from '../../lib/canvas.mts';
import { waitUntil } from '../../lib/steps.mts';

const UNDO = process.platform === 'darwin' ? 'Meta+Z' : 'Control+Z';
const REDO = process.platform === 'darwin' ? 'Meta+Shift+Z' : 'Control+Y';
const TITLE = 'Smoke title';
const TITLED = `${TITLE}.md`;
const TITLED_AGAIN = `${TITLE} 2.md`;
// A note as an agent writes it: a name of its own, and a heading that says something else.
const WRITTEN = 'title-form.md';
const WRITTEN_RETITLED = 'How they form now.md';
// A note that lists the written note as upstream.
const DOWNSTREAM = 'title-uses.md';

const at = name => path.join(workspacePath, name);
const text = name => fs.existsSync(at(name)) ? fs.readFileSync(at(name), 'utf8') : null;

/**
 * Note title, criteria 1, 2, 4, 7 to 9, 11, 12, 15, 16, 34, and 35, in the real
 * window: a new note starts at its title line; the title typed there names
 * the file once the note is let go, and not before; the rename is a step of
 * the canvas's undo; a taken name gets a number; a note left empty keeps its
 * name; a note that was written with a name keeps it until its title is
 * changed, and the note that lists it follows; the undo of a title keeps what
 * came into the note since, and puts words that moved between the title and
 * the text back (34 and 35); the card shows no glyph and no name, with its
 * badge button in its corner; and F2 shows the caption with the rename editor.
 * Criterion 3, the note made from a connection, is part of
 * `canvas-create-from-connection`.
 */
export async function assertCanvasNoteTitleNamesFile(page) {
	const card = name => page.locator(`.basehalf-canvas-card[data-basehalf-card-path="${name}"]`);
	const pressOutside = async () => {
		const blank = await emptyCanvasPoint(page);
		await page.mouse.click(blank.x, blank.y);
	};
	const keyboardOnCanvas = async () => {
		await page.locator('.basehalf-canvas-cards').focus();
		await page.waitForFunction(() => document.activeElement?.closest('.basehalf-canvas-cards') !== null, null, { timeout: 10_000 });
	};
	const newNote = async () => {
		await clickCanvasCreateAction(page, 'New Note');
		await waitUntil(() => fs.existsSync(at('untitled.md')), 'New Note to make untitled.md');
		return waitForCanvasNoteInlineEditor(page, 'untitled.md');
	};
	// What a note's card shows of its caption, in canvas pixels.
	const captionOf = name => page.evaluate(wanted => {
		const element = [...document.querySelectorAll('.basehalf-canvas-card')].find(candidate => candidate.getAttribute('data-basehalf-card-path') === wanted);
		const badge = element?.querySelector('.basehalf-canvas-card-badge-toggle');
		const caption = element?.querySelector('.basehalf-canvas-card-caption');
		if (!(element instanceof HTMLElement) || !(badge instanceof HTMLElement) || !(caption instanceof HTMLElement)) {
			return undefined;
		}
		const shown = part => (element.querySelector(part)?.getClientRects().length ?? 0) > 0;
		const zoom = Number(document.querySelector('.basehalf-canvas-workbench')?.getAttribute('data-zoom')) || 1;
		const box = element.getBoundingClientRect();
		const badgeBox = badge.getBoundingClientRect();
		const input = element.querySelector('.basehalf-canvas-inline-name-input input');
		return {
			glyph: shown('.basehalf-canvas-card-caption-icon'),
			name: shown('.basehalf-canvas-card-label'),
			badgeSize: badgeBox.width / zoom,
			badgeRight: (box.right - badgeBox.right) / zoom,
			badgeTop: (badgeBox.top - box.top) / zoom,
			captionAbove: caption.getBoundingClientRect().bottom <= box.top + 1,
			editor: input instanceof HTMLInputElement && input.getClientRects().length > 0
				? { value: input.value, selection: [input.selectionStart, input.selectionEnd], focused: document.activeElement === input }
				: null
		};
	}, name);
	const inCorner = caption => !!caption && !caption.glyph && !caption.name && caption.editor === null
		&& Math.abs(caption.badgeSize - 24) <= 0.5 && Math.abs(caption.badgeRight - 10) <= 0.5 && Math.abs(caption.badgeTop - 11) <= 0.5;

	if (fs.existsSync(at('untitled.md')) || fs.existsSync(at(TITLED))) {
		throw new Error('The note title checks need a canvas without untitled.md');
	}

	// 1. A new note starts at its title line: one empty heading of level 1
	// that shows a pale `Title`, with the caret in it, and an empty file.
	// 19. Every frame from the card's first shows the title line, the one card
	// that is drawn, and never the hint or a loading face.
	await watchCardFrames(page);
	const editor = await newNote();
	const madeFrames = cardFramesFailing(await stopCardFrames(page), ['untitled.md'], card => (card.editor || card.titleLine) && !card.hint && !card.loading);
	if (madeFrames.wrong.length) {
		throw new Error(`A new note must show its title line from the first frame of its card: of ${madeFrames.shown} frames, ${madeFrames.wrong.length} did not, first ${JSON.stringify(madeFrames.wrong[0])}`);
	}
	const start = await editor.editable.evaluate(editable => {
		const blocks = [...editable.querySelectorAll('h1, h2, h3, h4, h5, h6, p, ul, ol, blockquote, pre, hr')];
		const first = blocks[0];
		const before = first ? getComputedStyle(first, '::before') : undefined;
		return {
			blocks: blocks.map(block => block.tagName),
			text: editable.textContent,
			placeholder: before?.content,
			pale: before?.color,
			ink: first ? getComputedStyle(first).color : undefined,
			caretInTitle: !!first && first.contains(window.getSelection()?.anchorNode ?? null)
		};
	});
	if (start.blocks.join() !== 'H1,P' || start.text !== '' || start.placeholder !== '"Title"' || !start.pale || start.pale === start.ink || !start.caretInTitle || text('untitled.md') !== '') {
		throw new Error(`A new note must start at an empty title line that shows a pale Title, with an empty line under it: ${JSON.stringify({ start, file: text('untitled.md') })}`);
	}
	// 15. The card shows no glyph and no name while it is edited.
	const edited = await captionOf('untitled.md');
	if (!inCorner(edited)) {
		throw new Error(`The card of a note that is edited must show no caption, with its badge button in its corner: ${JSON.stringify(edited)}`);
	}

	// 12. While the editor is open, the file keeps its name.
	await page.keyboard.type(TITLE);
	await page.waitForTimeout(700);
	if (!fs.existsSync(at('untitled.md')) || fs.existsSync(at(TITLED))) {
		throw new Error('A note must keep the name of its file while its editor is open');
	}

	// 2. A press outside the card: the file takes the name of the title, and
	// the card stays where it is, as large as it is.
	const placeBefore = await card('untitled.md').boundingBox();
	// 20. Every frame of the rename shows the card at its place with its title.
	await watchCardFrames(page);
	await pressOutside();
	await waitUntil(() => fs.existsSync(at(TITLED)) && !fs.existsSync(at('untitled.md')), 'the new note to take the name of its title');
	await card(TITLED).waitFor({ state: 'visible', timeout: 10_000 });
	await page.waitForTimeout(1000);
	const renameFrames = cardFramesFailing(await stopCardFrames(page), ['untitled.md', TITLED], (shown, frame) => shown.text.includes(TITLE) && !shown.loading && !shown.hint
		&& Math.abs(shown.x - Math.round(placeBefore?.x ?? 0)) <= 1 && Math.abs(shown.y - Math.round(placeBefore?.y ?? 0)) <= 1
		&& frame.cards.filter(other => other.path === 'untitled.md' || other.path === TITLED).length === 1);
	if (renameFrames.wrong.length) {
		throw new Error(`A note that takes its title's name must show its title at its place in every frame: of ${renameFrames.shown} frames, ${renameFrames.wrong.length} did not, first ${JSON.stringify(renameFrames.wrong[0])}`);
	}
	const placeAfter = await card(TITLED).boundingBox();
	if (!/^# Smoke title\n?$/.test(text(TITLED) ?? '') || !placeBefore || !placeAfter
		|| Math.abs(placeAfter.x - placeBefore.x) > 1 || Math.abs(placeAfter.y - placeBefore.y) > 1
		|| Math.abs(placeAfter.width - placeBefore.width) > 1 || Math.abs(placeAfter.height - placeBefore.height) > 1) {
		throw new Error(`A note named by its title must hold the title and keep its place: ${JSON.stringify({ file: text(TITLED), placeBefore, placeAfter })}`);
	}
	// 15. At rest too.
	const atRest = await captionOf(TITLED);
	if (!inCorner(atRest)) {
		throw new Error(`The card of a note at rest must show no caption, with its badge button in its corner: ${JSON.stringify(atRest)}`);
	}

	// 11. The title is one step: undo takes it and the file's name back, a
	// second undo takes the note away, and two redos bring it back with both.
	const titledText = text(TITLED);
	await keyboardOnCanvas();
	await page.keyboard.press(UNDO);
	await waitUntil(() => text('untitled.md') === '' && !fs.existsSync(at(TITLED)), 'one undo to give the note the name it was made with, without its title');
	await card('untitled.md').waitFor({ state: 'visible', timeout: 10_000 });
	await keyboardOnCanvas();
	await page.keyboard.press(UNDO);
	await waitUntil(() => !fs.existsSync(at('untitled.md')) && !fs.existsSync(at(TITLED)), 'a second undo to take the new note away');
	await card('untitled.md').waitFor({ state: 'detached', timeout: 10_000 });
	await keyboardOnCanvas();
	await page.keyboard.press(REDO);
	await waitUntil(() => text('untitled.md') === '' && !fs.existsSync(at(TITLED)), 'redo to bring the new note back');
	await card('untitled.md').waitFor({ state: 'visible', timeout: 10_000 });
	await keyboardOnCanvas();
	await page.keyboard.press(REDO);
	await waitUntil(() => text(TITLED) === titledText && !fs.existsSync(at('untitled.md')), 'a second redo to name the note by its title again');
	await card(TITLED).waitFor({ state: 'visible', timeout: 10_000 });

	// 9. A name that is taken: the next note with that title gets a number.
	await newNote();
	await page.keyboard.type(TITLE);
	await pressOutside();
	await waitUntil(() => fs.existsSync(at(TITLED_AGAIN)) && !fs.existsSync(at('untitled.md')), 'a second note with the same title to take the title with a number');
	if (text(TITLED_AGAIN) !== titledText || text(TITLED) !== titledText) {
		throw new Error(`A note whose title names a file that is there must keep its title and leave that file: ${JSON.stringify({ first: text(TITLED), second: text(TITLED_AGAIN) })}`);
	}
	await card(TITLED_AGAIN).waitFor({ state: 'visible', timeout: 10_000 });

	// 4. A new note that is left without typing is an empty untitled.md.
	const left = await newNote();
	await pressOutside();
	await left.host.waitFor({ state: 'detached', timeout: 10_000 });
	await page.waitForTimeout(700);
	if (text('untitled.md') !== '') {
		throw new Error(`A new note left without typing must stay an empty untitled.md: ${JSON.stringify(text('untitled.md'))}`);
	}

	// 16. F2 on a selected note: the caption stands above the card with the
	// name in the rename editor, all of it selected, and Escape takes it away.
	await centerCanvasCards(page, [card(TITLED)]);
	await card(TITLED).click();
	await waitForCanvasCardSelection(page, TITLED);
	const selected = await captionOf(TITLED);
	if (!inCorner(selected)) {
		throw new Error(`The card of a selected note must show no caption, with its badge button in its corner: ${JSON.stringify(selected)}`);
	}
	await page.keyboard.press('F2');
	await card(TITLED).locator('.basehalf-canvas-inline-name-input input').waitFor({ state: 'visible', timeout: 10_000 });
	await page.waitForFunction(() => document.activeElement instanceof HTMLInputElement && document.activeElement.closest('.basehalf-canvas-inline-name-input') !== null, null, { timeout: 5_000 });
	const named = await captionOf(TITLED);
	if (!named?.glyph || !named.captionAbove || named.editor?.value !== TITLE || named.editor.selection.join() !== `0,${TITLE.length}` || !named.editor.focused) {
		throw new Error(`F2 on a note must show its caption above the card with the name in the rename editor, all of it selected: ${JSON.stringify(named)}`);
	}
	await page.keyboard.press('Escape');
	await card(TITLED).locator('.basehalf-canvas-inline-name-input input').waitFor({ state: 'detached', timeout: 10_000 });
	const afterEscape = await captionOf(TITLED);
	if (!inCorner(afterEscape) || !fs.existsSync(at(TITLED))) {
		throw new Error(`Escape in the rename editor of a note must take the caption away and leave the name: ${JSON.stringify(afterEscape)}`);
	}
	await pressOutside();

	// 7. A note that was written with a name keeps it: when it appears, and
	// when the text below its title is changed on the card.
	fs.writeFileSync(at(WRITTEN), '## How they form\n\nStars collapse.\n', 'utf8');
	fs.writeFileSync(at(DOWNSTREAM), `---\nupstream:\n  - ${WRITTEN}\n---\n# What follows\n`, 'utf8');
	await card(WRITTEN).waitFor({ state: 'visible', timeout: 10_000 });
	await card(DOWNSTREAM).waitFor({ state: 'visible', timeout: 10_000 });
	await centerCanvasCards(page, [card(WRITTEN)]);
	await card(WRITTEN).locator('.bh-md-preview p', { hasText: 'Stars collapse.' }).dblclick();
	const below = await waitForCanvasNoteInlineEditor(page, WRITTEN);
	await page.keyboard.press('End');
	await page.keyboard.type(' And gas.');
	await pressOutside();
	await below.host.waitFor({ state: 'detached', timeout: 10_000 });
	await waitUntil(() => (text(WRITTEN) ?? '').includes('Stars collapse. And gas.'), 'the text typed below the title to be saved');
	await page.waitForTimeout(700);
	if (!fs.existsSync(at(WRITTEN)) || fs.existsSync(at('How they form.md'))) {
		throw new Error('A change below the title of a note must not rename its file');
	}

	// 8. Its title changed on the card: the file takes the new title, and the
	// note that listed the file lists its new name.
	await centerCanvasCards(page, [card(WRITTEN)]);
	await card(WRITTEN).locator('.bh-md-preview h2', { hasText: 'How they form' }).dblclick();
	const retitled = await waitForCanvasNoteInlineEditor(page, WRITTEN);
	await page.keyboard.press('End');
	await page.keyboard.type(' now');
	await pressOutside();
	await retitled.host.waitFor({ state: 'detached', timeout: 10_000 });
	await waitUntil(() => fs.existsSync(at(WRITTEN_RETITLED)) && !fs.existsSync(at(WRITTEN)), 'a note whose title was changed to take the name of the new title');
	if (!(text(WRITTEN_RETITLED) ?? '').startsWith('## How they form now\n')) {
		throw new Error(`A note renamed by its title must hold the title as typed: ${JSON.stringify(text(WRITTEN_RETITLED))}`);
	}
	await waitUntil(() => /upstream:\n\s+- "?How they form now\.md"?\n/.test(text(DOWNSTREAM) ?? ''), 'the note that listed the renamed file to list its new name');
	await card(WRITTEN_RETITLED).waitFor({ state: 'visible', timeout: 10_000 });

	// 8 and 35. Undo and redo of that step: the title, the name, and the list
	// change, and what came into the note since stays. It is a list of its own,
	// as of a line pulled onto it, and words.
	const step = async (key, name, expected, what) => {
		await keyboardOnCanvas();
		await page.keyboard.press(key);
		await waitUntil(() => text(name) === expected, what).catch(error => {
			throw new Error(`${error instanceof Error ? error.message : error}: ${JSON.stringify(fs.readdirSync(workspacePath).filter(entry => entry.endsWith('.md')).map(entry => [entry, text(entry)]).filter(([, content]) => /How they|form/.test(content ?? '')))}`);
		});
		await card(name).waitFor({ state: 'visible', timeout: 10_000 });
	};
	const list = `---\nupstream:\n  - ${TITLED}\n---\n`;
	const textBelow = `${(text(WRITTEN_RETITLED) ?? '').slice('## How they form now\n'.length)}\nAnd dust.\n`;
	fs.writeFileSync(at(WRITTEN_RETITLED), `${list}## How they form now\n${textBelow}`, 'utf8');
	await card(WRITTEN_RETITLED).locator('.bh-md-preview p', { hasText: 'And dust.' }).waitFor({ state: 'visible', timeout: 10_000 });
	await step(UNDO, WRITTEN, `${list}## How they form\n${textBelow}`, 'one undo to give the note its title back and keep what came into it since');
	await waitUntil(() => new RegExp(`upstream:\\n\\s+- "?${WRITTEN}"?\\n`).test(text(DOWNSTREAM) ?? '') && !fs.existsSync(at(WRITTEN_RETITLED)), 'the undo of a title to give the file and the list that names it its name back');
	await step(REDO, WRITTEN_RETITLED, `${list}## How they form now\n${textBelow}`, 'one redo to give the note its new title again');
	await waitUntil(() => /upstream:\n\s+- "?How they form now\.md"?\n/.test(text(DOWNSTREAM) ?? '') && !fs.existsSync(at(WRITTEN)), 'the redo of a title to give the file and the list that names it the new name again');

	// 34. A title cut in two with Enter, and a line joined to the title with
	// Backspace: the undo gives the note exactly as it was, and the redo
	// exactly as it was left.
	const retitle = async (line, keys, name) => {
		const before = text(WRITTEN_RETITLED);
		await centerCanvasCards(page, [card(WRITTEN_RETITLED)]);
		// A double click at the start of the line puts the caret there. The keys
		// come at a person's speed: the editor hears of a caret that the arrow
		// keys moved with the next frame.
		const lineBox = await card(WRITTEN_RETITLED).locator(`.bh-md-preview ${line.tag}`, { hasText: line.text }).boundingBox();
		await page.mouse.click(lineBox.x + 2, lineBox.y + lineBox.height / 2);
		await page.waitForTimeout(150);
		await page.mouse.click(lineBox.x + 2, lineBox.y + lineBox.height / 2, { clickCount: 2 });
		const opened = await waitForCanvasNoteInlineEditor(page, WRITTEN_RETITLED);
		for (const key of keys) {
			await page.waitForTimeout(60);
			await page.keyboard.press(key);
		}
		await pressOutside();
		await opened.host.waitFor({ state: 'detached', timeout: 10_000 });
		await waitUntil(() => fs.existsSync(at(name)) && !fs.existsSync(at(WRITTEN_RETITLED)), `the note to take the name ${name}`);
		await card(name).waitFor({ state: 'visible', timeout: 10_000 });
		const after = text(name);
		await step(UNDO, WRITTEN_RETITLED, before, `the undo of ${name} to give the note as it was`);
		await step(REDO, name, after, `the redo of ${name} to give the note as it was left`);
		await step(UNDO, WRITTEN_RETITLED, before, `the second undo of ${name} to give the note as it was`);
		return after;
	};
	const cut = await retitle({ tag: 'h2', text: 'How they form now' }, [...Array(8).fill('ArrowRight'), 'Enter'], 'How they.md');
	if (cut !== `${list}## How they\n\nform now\n${textBelow}`) {
		throw new Error(`Enter in the middle of a title must move the text after the caret to a paragraph under it: ${JSON.stringify(cut)}`);
	}
	const joined = await retitle({ tag: 'p', text: 'Stars collapse.' }, ['Backspace'], 'How they form nowStars collapse. And gas.md');
	if (joined !== `${list}## How they form nowStars collapse. And gas.\n\nAnd dust.\n`) {
		throw new Error(`Backspace at the start of the line under the title must join it to the title: ${JSON.stringify(joined)}`);
	}

	// The notes of these checks go with their rows.
	for (const name of [TITLED, TITLED_AGAIN, 'untitled.md', DOWNSTREAM, WRITTEN_RETITLED]) {
		await centerCanvasCards(page, [card(name)]);
		await deleteCanvasCardFromItsMenu(page, name);
		await card(name).waitFor({ state: 'detached', timeout: 10_000 });
	}
	await page.keyboard.press('Escape');
}

/** The lines of a note's editor on its card: each block's tag and text, whether the caret is in it, and the pale word it shows. */
function cardEditorLines(page, cardPath) {
	return page.evaluate(wanted => {
		const editable = document.querySelector(`[data-testid="canvas-note-editor-${wanted}"] .basehalf-canvas-markdown-inline > .ProseMirror`);
		const selection = window.getSelection();
		return editable ? [...editable.querySelectorAll('h1, h2, h3, p')].map(block => ({
			tag: block.tagName,
			text: block.textContent,
			caret: block.contains(selection?.anchorNode ?? null),
			pale: getComputedStyle(block, '::before').content,
		})) : undefined;
	}, cardPath);
}

/**
 * Note title, criteria 21 to 23 (D136), on the card in the real window: a
 * press below the title line of a new note puts the caret in the line under
 * it, and the text typed there is no title; a double click below the title of
 * a note of only a title puts the caret in an empty line under the title;
 * Backspace at the start of the title line changes nothing, and the toolbar's
 * text button makes the title a line of text under a new empty title line,
 * which one undo takes back.
 */
export async function assertCanvasNoteTitleLine(page) {
	const ONLY_TITLE = 'title-only-comet.md';
	const card = name => page.locator(`.basehalf-canvas-card[data-basehalf-card-path="${name}"]`);
	const shape = lines => JSON.stringify(lines?.map(line => [line.tag, line.text, line.caret]));
	const pressOutside = async () => {
		const blank = await emptyCanvasPoint(page);
		await page.mouse.click(blank.x, blank.y);
	};
	if (fs.existsSync(at('untitled.md'))) {
		throw new Error('The title line checks need a canvas without untitled.md');
	}

	// 21. New Note, a press below the title line, the text first.
	await clickCanvasCreateAction(page, 'New Note');
	await waitUntil(() => fs.existsSync(at('untitled.md')), 'New Note to make untitled.md');
	await waitForCanvasNoteInlineEditor(page, 'untitled.md');
	const made = await card('untitled.md').boundingBox();
	await page.mouse.click(made.x + made.width / 2, made.y + made.height * 0.7);
	await page.waitForTimeout(200);
	const pressed = await cardEditorLines(page, 'untitled.md');
	if (shape(pressed) !== JSON.stringify([['H1', '', false], ['P', '', true]]) || pressed[0].pale !== '"Title"') {
		throw new Error(`A press below the title line of a new note must put the caret in the line under it: ${JSON.stringify(pressed)}`);
	}
	await page.keyboard.type('Body first');
	await pressOutside();
	await waitUntil(() => text('untitled.md') === 'Body first', 'the text typed under the empty title line to be saved as the note\'s text');
	await page.waitForTimeout(700);
	if (!fs.existsSync(at('untitled.md')) || fs.existsSync(at('Body first.md'))) {
		throw new Error('Text typed under the title line must not name the file');
	}
	await centerCanvasCards(page, [card('untitled.md')]);
	await deleteCanvasCardFromItsMenu(page, 'untitled.md');
	await card('untitled.md').waitFor({ state: 'detached', timeout: 10_000 });

	// 22. A note of only a title: a double click below the title, at a person's speed.
	fs.writeFileSync(at(ONLY_TITLE), '# Comet\n', 'utf8');
	await card(ONLY_TITLE).waitFor({ state: 'visible', timeout: 10_000 });
	await centerCanvasCards(page, [card(ONLY_TITLE)]);
	const comet = await card(ONLY_TITLE).boundingBox();
	await page.mouse.click(comet.x + comet.width / 2, comet.y + comet.height * 0.7);
	await page.waitForTimeout(150);
	await page.mouse.click(comet.x + comet.width / 2, comet.y + comet.height * 0.7, { clickCount: 2 });
	await waitForCanvasNoteInlineEditor(page, ONLY_TITLE);
	const below = await cardEditorLines(page, ONLY_TITLE);
	if (shape(below) !== JSON.stringify([['H1', 'Comet', false], ['P', '', true]])) {
		throw new Error(`A double click below the title of a note of only a title must put the caret in an empty line under the title: ${JSON.stringify(below)}`);
	}
	await page.keyboard.type('A tail of dust.');
	// The smoke's workspace saves an open note when its editor closes (files.autoSaveDelay of an hour).
	await pressOutside();
	await waitUntil(() => text(ONLY_TITLE) === '# Comet\n\nA tail of dust.\n', 'the text typed below the title to be saved under it');
	await page.waitForTimeout(700);
	if (!fs.existsSync(at(ONLY_TITLE)) || fs.readdirSync(workspacePath).some(name => name.startsWith('Comet'))) {
		throw new Error('Text typed under the title must not rename the note');
	}

	// 23. Backspace at the start of the title line; the title made text; one undo.
	await centerCanvasCards(page, [card(ONLY_TITLE)]);
	const restingTitle = await card(ONLY_TITLE).locator('.bh-md-preview h1').boundingBox();
	await page.mouse.click(restingTitle.x + 4, restingTitle.y + restingTitle.height / 2);
	await page.waitForTimeout(150);
	await page.mouse.click(restingTitle.x + 4, restingTitle.y + restingTitle.height / 2, { clickCount: 2 });
	await waitForCanvasNoteInlineEditor(page, ONLY_TITLE);
	await page.keyboard.press(process.platform === 'darwin' ? 'Meta+ArrowLeft' : 'Home');
	await page.keyboard.press('Backspace');
	await page.waitForTimeout(300);
	const kept = await cardEditorLines(page, ONLY_TITLE);
	if (shape(kept) !== JSON.stringify([['H1', 'Comet', true], ['P', 'A tail of dust.', false]])) {
		throw new Error(`Backspace at the start of the title line must change nothing: ${JSON.stringify(kept)}`);
	}
	await page.locator('.basehalf-canvas-note-toolbar button[aria-label="Paragraph"]').click();
	await page.waitForTimeout(300);
	const madeText = await cardEditorLines(page, ONLY_TITLE);
	if (JSON.stringify(madeText?.map(line => [line.tag, line.text])) !== JSON.stringify([['H1', ''], ['P', 'Comet'], ['P', 'A tail of dust.']]) || madeText[0].pale !== '"Title"') {
		throw new Error(`The title made text must stand under a new empty title line: ${JSON.stringify(madeText)}`);
	}
	const textBox = await card(ONLY_TITLE).locator('.ProseMirror p', { hasText: 'A tail of dust.' }).boundingBox();
	await page.mouse.click(textBox.x + textBox.width - 4, textBox.y + textBox.height / 2);
	await page.keyboard.press(process.platform === 'darwin' ? 'Meta+Z' : 'Control+Z');
	await page.waitForFunction(wanted => {
		const first = document.querySelector(`[data-testid="canvas-note-editor-${wanted}"] .basehalf-canvas-markdown-inline > .ProseMirror`)?.querySelector('h1, h2, h3, p');
		return first?.tagName === 'H1' && first.textContent === 'Comet';
	}, ONLY_TITLE, { timeout: 10_000 }).catch(async () => {
		throw new Error(`One undo in the note's editor must give the title back: ${JSON.stringify(await cardEditorLines(page, ONLY_TITLE))}`);
	});
	await pressOutside();
	await waitUntil(() => text(ONLY_TITLE) === '# Comet\n\nA tail of dust.\n', 'the note to be as it was after the title came back');
	await page.waitForTimeout(700);
	if (!fs.existsSync(at(ONLY_TITLE))) {
		throw new Error('A note whose title is as it was must keep its name');
	}
	await centerCanvasCards(page, [card(ONLY_TITLE)]);
	await deleteCanvasCardFromItsMenu(page, ONLY_TITLE);
	await card(ONLY_TITLE).waitFor({ state: 'detached', timeout: 10_000 });
	await page.keyboard.press('Escape');
}
