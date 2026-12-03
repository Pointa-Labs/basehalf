/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The development documents hold together (docs/specs/spec-driven-development.md, D216): the guide
// for agents stays short and CLAUDE.md only imports it, the index has a line for every specification,
// and a link from one document to another leads to a file and a heading that exist.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const guideLineLimit = 120;
const indexFile = 'docs/harness/README.md';
const problems: string[] = [];

function read(file: string): string {
	return fs.readFileSync(path.join(repositoryRoot, file), 'utf8');
}

function markdownFilesUnder(folder: string): string[] {
	const found: string[] = [];
	for (const entry of fs.readdirSync(path.join(repositoryRoot, folder), { withFileTypes: true })) {
		const file = `${folder}/${entry.name}`;
		if (entry.isDirectory()) {
			found.push(...markdownFilesUnder(file));
		} else if (entry.name.endsWith('.md')) {
			found.push(file);
		}
	}
	return found.sort();
}

// Code holds no links and no headings. What is blanked keeps its length, so that a place in the
// result is the same place in the file.
function blank(text: string): string {
	return text.replace(/[^\n]/g, ' ');
}

function withoutFences(text: string): string {
	return text.replace(/^[ \t]*(```|~~~)[^\n]*\n[\s\S]*?^[ \t]*\1[ \t]*$/gm, blank);
}

function withoutCode(text: string): string {
	return withoutFences(text).replace(/(`+)(?!`)[^\n]*?(?<!`)\1(?!`)/g, blank);
}

// The anchor a rendered page gives a heading: its text in lower case, without punctuation, with a
// hyphen for each space, and with a number after it when an earlier heading has the same.
const anchorsOfFile = new Map<string, Set<string>>();
function anchorsOf(file: string): Set<string> {
	let anchors = anchorsOfFile.get(file);
	if (!anchors) {
		anchors = new Set<string>();
		const seen = new Map<string, number>();
		const text = read(file);
		for (const match of withoutFences(text).matchAll(/^#{1,6}[ \t]+(.+?)[ \t]*$/gm)) {
			const title = (match[1] ?? '').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[`*]/g, '');
			const anchor = title.trim().toLowerCase().replace(/[^\p{L}\p{N}\p{M}_\- ]/gu, '').replace(/ /g, '-');
			const earlier = seen.get(anchor) ?? 0;
			seen.set(anchor, earlier + 1);
			anchors.add(earlier === 0 ? anchor : `${anchor}-${earlier}`);
		}
		for (const match of text.matchAll(/<a\s+(?:id|name)="([^"]+)"/g)) {
			anchors.add(match[1] ?? '');
		}
		anchorsOfFile.set(file, anchors);
	}
	return anchors;
}

// The guide.
const guideLines = read('AGENTS.md').trimEnd().split('\n').length;
if (guideLines >= guideLineLimit) {
	problems.push(`AGENTS.md has ${guideLines} lines. The guide has fewer than ${guideLineLimit}.`);
}
if (read('CLAUDE.md').trim() !== '@AGENTS.md') {
	problems.push('CLAUDE.md holds more than the line that imports AGENTS.md.');
}

// The index.
const index = read(indexFile);
for (const entry of fs.readdirSync(path.join(repositoryRoot, 'docs/specs'), { withFileTypes: true })) {
	if (!entry.isDirectory() && !entry.name.endsWith('.md')) {
		continue;
	}
	const target = entry.isDirectory() ? `${entry.name}/` : entry.name;
	if (!index.includes(`](../specs/${target})`)) {
		problems.push(`${indexFile} has no line for docs/specs/${target}`);
	}
}
for (const name of fs.readdirSync(path.join(repositoryRoot, 'docs/harness'))) {
	if (name.endsWith('.md') && name !== 'README.md' && !index.includes(`](${name})`)) {
		problems.push(`${indexFile} has no line for docs/harness/${name}`);
	}
}

// The links.
const documents = [
	'AGENTS.md',
	'CONTRIBUTING.md',
	'README.md',
	...markdownFilesUnder('docs'),
	...markdownFilesUnder('scripts/basehalf-smoke'),
];
let linkCount = 0;
for (const file of documents) {
	const text = withoutCode(read(file));
	for (const match of text.matchAll(/\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)) {
		const target = match[1] ?? '';
		// Another site or a mail address, and the internal repository that a checkout may not have.
		if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.includes('private-docs/')) {
			continue;
		}
		linkCount++;
		const line = text.slice(0, match.index).split('\n').length;
		const hash = target.indexOf('#');
		const targetPath = decodeURIComponent(hash === -1 ? target : target.slice(0, hash));
		const anchor = hash === -1 ? '' : target.slice(hash + 1);
		const targetFile = targetPath ? path.posix.normalize(path.posix.join(path.posix.dirname(file), targetPath)) : file;
		if (targetFile.startsWith('..') || !fs.existsSync(path.join(repositoryRoot, targetFile))) {
			problems.push(`${file}:${line} links to ${target}, and there is no ${targetFile}`);
		} else if (anchor && targetFile.endsWith('.md') && !anchorsOf(targetFile).has(anchor)) {
			problems.push(`${file}:${line} links to ${target}, and ${targetFile} has no such heading`);
		}
	}
}

if (problems.length > 0) {
	console.error(problems.join('\n'));
	console.error(`\n${problems.length} problem${problems.length === 1 ? '' : 's'} in the development documents.`);
	process.exit(1);
}
console.log(`Checked the guide, the index, and ${linkCount} links in ${documents.length} documents.`);
