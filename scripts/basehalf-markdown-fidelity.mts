/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * Markdown fidelity regression: opens every file in
 * `scripts/basehalf-fidelity-corpus/` in the rich editor, forces a serialize
 * (Cmd+S), and asserts the file on disk stays byte-identical. This guards the
 * product's core promise — the Markdown file is the single content truth and
 * merely opening it in the rich projection never rewrites it.
 *
 * Then, for each file that `edits.json` gives places to, it types the letter
 * x right after each place and asserts the file holds exactly the bytes of
 * `edited/<file>`: that letter, and the stored form of the blocks typed into
 * alone (note formats, criterion 2).
 *
 * Run from the repository root after a compile (same prerequisites as
 * `npm run basehalf:smoke-no-compile`):
 *
 *     npm run basehalf:fidelity
 */

import { _electron } from '@playwright/test';
import fs from 'fs';
import os from 'os';
import path from 'path';
import process from 'process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.dirname(__dirname);
const product = JSON.parse(fs.readFileSync(path.join(root, 'product.json'), 'utf8'));
const corpusDir = path.join(__dirname, 'basehalf-fidelity-corpus');

const runRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'basehalf-fidelity-'));
const workspacePath = path.join(runRoot, 'workspace');
const userDataDir = path.join(runRoot, 'user-data');
const extensionsDir = path.join(runRoot, 'extensions');
// As in the smoke (basehalf-smoke/context.mts): the window neither changes the
// skill that the agents of this machine read, nor offers it, nor writes its
// workspace into the recently opened folders of the BaseHalf installed here.
const sharedDataDir = path.join(runRoot, 'shared-data');
const skillHome = path.join(runRoot, 'home');
for (const dir of [workspacePath, path.join(userDataDir, 'User'), extensionsDir]) {
	fs.mkdirSync(dir, { recursive: true });
}
fs.writeFileSync(path.join(userDataDir, 'User', 'settings.json'), JSON.stringify({ 'basehalf.agents.offerSkill': false }));

const corpusFiles = fs.readdirSync(corpusDir).filter(name => name.endsWith('.md')).sort();
if (corpusFiles.length === 0) {
	throw new Error(`No corpus files found in ${corpusDir}`);
}
const originals = new Map<string, Buffer>();
for (const name of corpusFiles) {
	const bytes = fs.readFileSync(path.join(corpusDir, name));
	originals.set(name, bytes);
	fs.writeFileSync(path.join(workspacePath, name), bytes);
}

// The corpus is byte-exact by contract (.gitattributes marks it -text).
// Guard against a checkout that normalized the line-ending fixture anyway.
if (!originals.get('crlf.md')?.includes('\r\n')) {
	throw new Error('crlf.md lost its CRLF line endings — check .gitattributes handling in this checkout');
}

// A DOM needle unique to each file, used to await the right webview frame.
const needles: Record<string, string> = {
	'comments-only.md': 'top comment',
	'crlf.md': 'Windows line endings',
	'deep-nesting.md': 'third level quote',
	'edge-whitespace.md': 'hard break',
	'frontmatter.md': 'Content under frontmatter',
	'html-and-comments.md': 'HTML block content',
	'line-breaks.md': 'Line breaks in tables',
	'links-and-refs.md': 'Links of every kind',
	'no-trailing-newline.md': 'ends without a final newline',
	'real-notes.md': 'Reading notes',
	'setext-and-escapes.md': 'Setext Title',
	'structures.md': 'Heading one',
	'boundaries.md': 'Title close above',
	'note-formats.md': 'Note formats',
	'wrapped-lists.md': 'Wrapped lists',
	'tabs.md': 'a list item with code under it',
};
const edits: Record<string, readonly string[]> = JSON.parse(fs.readFileSync(path.join(corpusDir, 'edits.json'), 'utf8'));
for (const name of corpusFiles) {
	if (!needles[name]) {
		throw new Error(`Missing DOM needle for corpus file ${name}`);
	}
}

const electronPath = getDevElectronPath();
if (!fs.existsSync(electronPath)) {
	throw new Error(`Dev Electron was not found at ${electronPath}. Run npm run basehalf:smoke first.`);
}

const env: Record<string, string | undefined> = {
	...process.env,
	NODE_ENV: 'development',
	VSCODE_DEV: '1',
	VSCODE_CLI: '1',
	BASEHALF_SMOKE_AGENT_SKILL_HOME: skillHome,
	ELECTRON_RUN_AS_NODE: undefined,
};

const app = await _electron.launch({
	executablePath: electronPath,
	args: [
		root,
		workspacePath,
		'--skip-release-notes', '--skip-welcome', '--disable-telemetry', '--disable-experiments',
		'--no-cached-data', '--disable-updates', '--disable-workspace-trust',
		`--user-data-dir=${userDataDir}`, `--shared-data-dir=${sharedDataDir}`, `--extensions-dir=${extensionsDir}`,
		'--use-inmemory-secretstorage',
	],
	timeout: 60_000,
	env: env as Record<string, string>,
});

const failures: string[] = [];
try {
	const page = await app.firstWindow();
	await page.setViewportSize({ width: 1280, height: 860 });
	await page.locator('.monaco-workbench').waitFor({ state: 'visible', timeout: 60_000 });
	await page.locator('.basehalf-canvas-workbench').waitFor({ state: 'visible', timeout: 60_000 });
	await page.waitForTimeout(2000);

	for (const name of corpusFiles) {
		await quickOpen(page, name);

		const frame = await richFrameContaining(page, needles[name]);
		await frame.locator('.bn-editor').first().click();
		await page.keyboard.press('Meta+s');
		// There is no visible save status (auto-save is the product surface),
		// and a byte-identical serialize is a no-op that never touches disk —
		// so wait until the file stays stable long enough for a late rewrite
		// to have landed, instead of watching UI or mtime.
		await waitForStableFile(path.join(workspacePath, name));

		const after = fs.readFileSync(path.join(workspacePath, name));
		const before = originals.get(name)!;
		if (after.equals(before)) {
			console.log(`[fidelity] pass ${name}`);
		} else {
			failures.push(name);
			console.error(`[fidelity] FAIL ${name}: ${before.length} -> ${after.length} bytes`);
			console.error(firstDivergence(before, after));
			continue;
		}

		const places = edits[name];
		if (!places) {
			continue;
		}
		for (const place of places) {
			await caretAfter(frame, place);
			await page.keyboard.type('x');
			await page.waitForTimeout(150);
		}
		await waitForStableFile(path.join(workspacePath, name));
		const edited = fs.readFileSync(path.join(workspacePath, name));
		const expected = fs.readFileSync(path.join(corpusDir, 'edited', name));
		if (edited.equals(expected)) {
			console.log(`[fidelity] pass ${name} with x typed after ${places.length} place(s)`);
		} else {
			failures.push(`${name} (typed)`);
			console.error(`[fidelity] FAIL ${name} with x typed: ${expected.length} expected -> ${edited.length} bytes`);
			console.error(firstDivergence(expected, edited));
		}
	}
} finally {
	await app.close().catch(() => undefined);
	fs.rmSync(runRoot, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
}

if (failures.length > 0) {
	console.error(`[fidelity] ${failures.length} check(s) failed: ${failures.join(', ')}`);
	process.exit(1);
}
console.log(`[fidelity] all ${corpusFiles.length} corpus files stayed byte-identical, and the ${Object.keys(edits).length} with places to type kept every byte but the letters and the stored forms of their blocks`);
process.exit(0);

async function quickOpen(page: Awaited<ReturnType<typeof app.firstWindow>>, value: string) {
	await page.keyboard.press('Meta+P');
	const quickInput = page.locator('.quick-input-widget:visible input:visible').last();
	await quickInput.waitFor({ state: 'visible', timeout: 15_000 });
	await quickInput.fill(value);
	await page.locator('.quick-input-list .monaco-list-row[role="option"]', { hasText: value }).first()
		.waitFor({ state: 'visible', timeout: 15_000 });
	// The press takes the keyboard into the note's frame, and its own answer can be lost on the way. That the list closes shows that it arrived.
	void page.keyboard.press('Enter').catch(() => undefined);
	await quickInput.waitFor({ state: 'hidden', timeout: 15_000 });
}

/** Puts the caret of the rich editor right after the first text that holds `text`. */
async function caretAfter(frame: Awaited<ReturnType<typeof richFrameContaining>>, text: string): Promise<void> {
	const placed = await frame.evaluate((needle: string) => {
		const editor = document.querySelector<HTMLElement>('.ProseMirror');
		if (!editor) {
			return false;
		}
		const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
		for (let node = walker.nextNode(); node; node = walker.nextNode()) {
			const at = node.textContent?.indexOf(needle) ?? -1;
			if (at >= 0) {
				editor.focus();
				const range = document.createRange();
				range.setStart(node, at + needle.length);
				range.collapse(true);
				const selection = window.getSelection();
				selection?.removeAllRanges();
				selection?.addRange(range);
				return true;
			}
		}
		return false;
	}, text);
	if (!placed) {
		throw new Error(`The rich editor shows no text "${text}"`);
	}
	// The editor reads the caret from the page when the selection changes.
	await new Promise(resolve => setTimeout(resolve, 150));
}

async function richFrameContaining(page: Awaited<ReturnType<typeof app.firstWindow>>, needle: string) {
	const started = Date.now();
	while (Date.now() - started < 30_000) {
		for (const frame of page.frames()) {
			const ready = await frame.locator('.basehalf-markdown-rich.ready .bn-editor').count().catch(() => 0);
			if (ready === 0) {
				continue;
			}
			const hasNeedle = await frame.evaluate(
				(text: string) => document.body.textContent?.includes(text) ?? false, needle
			).catch(() => false);
			if (hasNeedle) {
				return frame;
			}
		}
		await page.waitForTimeout(150);
	}
	throw new Error(`Rich editor frame containing "${needle}" was not ready`);
}

/**
 * Waits until the file's bytes have not changed for `stableMs`. Every observed
 * change resets the stability clock, so a late rewrite (the regression this
 * script exists to catch) is always observed before the byte comparison runs.
 */
async function waitForStableFile(filePath: string, stableMs = 1_200, timeoutMs = 15_000): Promise<void> {
	const started = Date.now();
	let last = fs.readFileSync(filePath);
	let stableSince = Date.now();
	while (Date.now() - started < timeoutMs) {
		await new Promise(resolve => setTimeout(resolve, 100));
		const current = fs.readFileSync(filePath);
		if (!current.equals(last)) {
			last = current;
			stableSince = Date.now();
			continue;
		}
		if (Date.now() - stableSince >= stableMs) {
			return;
		}
	}
	throw new Error(`File ${filePath} kept changing for ${timeoutMs}ms after save`);
}

function firstDivergence(before: Buffer, after: Buffer): string {
	const max = Math.min(before.length, after.length);
	let index = 0;
	while (index < max && before[index] === after[index]) {
		index++;
	}
	const context = (buffer: Buffer) => JSON.stringify(buffer.subarray(Math.max(0, index - 40), index + 40).toString('utf8'));
	return `[fidelity]   diverges at byte ${index}\n[fidelity]   before: ${context(before)}\n[fidelity]   after:  ${context(after)}`;
}

function getDevElectronPath(): string {
	switch (process.platform) {
		case 'darwin':
			return path.join(root, '.build', 'electron', `${product.nameLong}.app`, 'Contents', 'MacOS', product.nameShort);
		case 'linux':
			return path.join(root, '.build', 'electron', product.applicationName);
		case 'win32':
			return path.join(root, '.build', 'electron', `${product.nameShort}.exe`);
		default:
			throw new Error(`Unsupported platform: ${process.platform}`);
	}
}
