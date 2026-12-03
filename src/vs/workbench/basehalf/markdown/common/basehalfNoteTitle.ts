/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import type { Token } from '../../../../base/common/marked/marked.js';
import { baseHalfMarkdownBlocks, baseHalfMarkdownInlineAtoms } from './basehalfNoteInline.js';
import { splitBaseHalfMarkdownFrontmatter } from './basehalfMarkdownProjection.js';

// A note's title names its file (docs/specs/note-title.md): what the title of
// a note is, and the name of a file that a title gives.

/** How much of a note's body is read for its title: a title is the body's first block. */
const TITLE_READ_LENGTH = 8192;

/** The longest name a title gives, in bytes of UTF-8, before the extension and a number. */
const TITLE_NAME_MAX_BYTES = 200;

/** The body of a note, without a byte order mark, its frontmatter, or the white space before its first block. */
function bodyOf(content: string): string {
	const text = content.charCodeAt(0) === 0xFEFF ? content.slice(1) : content;
	return splitBaseHalfMarkdownFrontmatter(text).body.trimStart();
}

/** The first block of a note's body, read from the body's start alone. */
function firstBlockOf(body: string): Token | undefined {
	// A heading that the cut leaves whole: the first block ends at the first empty line.
	const end = body.search(/\r?\n[ \t]*\r?\n/);
	const head = end === -1 || end > TITLE_READ_LENGTH ? body.slice(0, TITLE_READ_LENGTH) : body.slice(0, end);
	return baseHalfMarkdownBlocks(head)[0];
}

/**
 * The title of a note: the first block of its body when that block is a
 * heading, read as the card shows it, without the marks of formats and with
 * a line break as a space. `undefined` for a note that begins with anything
 * else, and for a first heading that shows no character.
 */
export function baseHalfNoteTitle(content: string): string | undefined {
	const first = firstBlockOf(bodyOf(content));
	if (!first || first.type !== 'heading') {
		return undefined;
	}
	const atoms = baseHalfMarkdownInlineAtoms(first.text, { place: 'heading' });
	const shown = atoms ? atoms.map(atom => atom.text).join('') : first.text;
	const title = shown.replace(/\s+/g, ' ').trim();
	return title.length > 0 ? title : undefined;
}

/**
 * What a change of a note's title put at the start of the note's body, and
 * what stood there before: the white space before the first block, and the
 * block that the change wrote, wrote over, or took away. No block is a title
 * that was written above what the note began with, or taken away from it.
 */
export interface IBaseHalfNoteTitleChange {
	readonly before: IBaseHalfNoteStart;
	readonly after: IBaseHalfNoteStart;
	/** What followed a title that was written or taken away: what stands between it and the text under it, or the end of a note that held nothing else. */
	readonly gap: string;
	readonly endsNote: boolean;
}

export interface IBaseHalfNoteStart {
	readonly title: string | undefined;
	readonly lead: string;
	readonly block: string;
}

/** The change of the title between two texts of a note. Text under the title is no part of it. */
export function baseHalfNoteTitleChange(before: string, after: string): IBaseHalfNoteTitleChange {
	const old = startOf(before);
	const now = startOf(after);
	const oldStart = { title: baseHalfNoteTitle(before), lead: old.lead, block: old.block };
	const newStart = { title: baseHalfNoteTitle(after), lead: now.lead, block: now.block };
	if (old.block === '' || startsWithBlock(now.rest, old.block)) {
		return { before: { ...oldStart, block: '' }, after: newStart, gap: now.gap, endsNote: now.rest === '' };
	}
	if (startsWithBlock(old.rest, now.block)) {
		return { before: oldStart, after: { ...newStart, block: '' }, gap: old.gap, endsNote: false };
	}
	return { before: oldStart, after: newStart, gap: '', endsNote: false };
}

/** The note with its title put back (`undo`) or written again, or `undefined` when its title is not the one that the change left there. */
export function baseHalfNoteWithTitleChange(content: string, change: IBaseHalfNoteTitleChange, undo: boolean): string | undefined {
	const [from, to] = undo ? [change.after, change.before] : [change.before, change.after];
	const { prefix, body } = startOf(content);
	if (baseHalfNoteTitle(content) !== from.title || from.block !== '' && !startsWithBlock(body, from.block)) {
		return undefined;
	}
	const rest = body.slice(from.block.length);
	if (to.block === '') {
		return prefix + to.lead + rest.replace(/^(?:[ \t]*\r?\n)+/, '');
	}
	if (from.block !== '') {
		return prefix + to.lead + to.block + rest;
	}
	const gap = rest === '' ? change.endsNote ? change.gap : '' : change.endsNote ? '\n\n' : change.gap;
	return prefix + to.lead + to.block + gap + rest;
}

/** The start of a note's body: what stands before it, its first block without the line end after it, and what follows. */
function startOf(content: string): { readonly prefix: string; readonly lead: string; readonly body: string; readonly block: string; readonly gap: string; readonly rest: string } {
	const body = bodyOf(content);
	const before = content.slice(0, content.length - body.length);
	const prefix = before.trimEnd() === '' ? before.charAt(0) === '\uFEFF' ? '\uFEFF' : '' : before.trimEnd();
	const lines = (baseHalfMarkdownBlocks(body)[0]?.raw.trimEnd() ?? '').split('\n').length;
	const end = body === '' ? 0 : [...body.matchAll(/\r?\n|$/g)][lines - 1]?.index ?? body.length;
	const rest = body.slice(end).trimStart();
	return { prefix, lead: before.slice(prefix.length), body, block: body.slice(0, end), gap: body.slice(end, body.length - rest.length), rest };
}

function startsWithBlock(text: string, block: string): boolean {
	return block !== '' && text.startsWith(block) && /^(?:\r?\n|$)/.test(text.slice(block.length));
}

/**
 * Whether the editor on a note's card starts with the title line (note
 * title, "The title line and the text under it"): for a note without text,
 * and for a note whose body begins with a heading. Any other note is edited
 * on its card as the card shows it at rest, so that nothing on the card
 * moves when the edit begins.
 */
export function baseHalfNoteStartsAtTitleLine(content: string): boolean {
	const body = bodyOf(content);
	return body.trim() === '' || firstBlockOf(body)?.type === 'heading';
}

/**
 * The name a title gives a file, without an extension: the title's
 * characters, with what a file name cannot hold on any system as a space,
 * no dot at the beginning, no dot or space at the end, and at most 200 bytes
 * of UTF-8. `undefined` when nothing is left.
 */
export function baseHalfNoteTitleName(title: string): string | undefined {
	let name = title
		.replace(/[\/\\:*?"<>|\u0000-\u001F\u007F]/g, ' ')
		.replace(/\s+/g, ' ')
		.trim()
		.replace(/^\.+/, '')
		.replace(/[. ]+$/, '')
		.trim();
	name = cutToUtf8Bytes(name, TITLE_NAME_MAX_BYTES).replace(/[. ]+$/, '');
	return name.length > 0 ? name : undefined;
}

/** `name` with the number `count` after it, as a moved item that keeps both names gets one: `Plan 2`. */
export function baseHalfNoteTitleNameNumbered(name: string, count: number): string {
	return `${name} ${count}`;
}

function cutToUtf8Bytes(text: string, limit: number): string {
	let bytes = 0;
	let end = 0;
	for (const character of text) {
		const code = character.codePointAt(0)!;
		const size = code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
		if (bytes + size > limit) {
			break;
		}
		bytes += size;
		end += character.length;
	}
	return text.slice(0, end);
}
