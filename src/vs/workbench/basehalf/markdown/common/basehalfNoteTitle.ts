/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import type { Token } from '../../../../base/common/marked/marked.js';
import { baseHalfMarkdownBlocks, baseHalfMarkdownInlineAtoms } from './basehalfNoteInline.js';
import { segmentBaseHalfMarkdownTopLevelBody, splitBaseHalfMarkdownFrontmatter } from './basehalfMarkdownProjection.js';

// A note's title names its file (docs/specs/note-title.md): what the title of
// a note is, and the name of a file that a title gives.

/** How much of a note's body is read for its title: a title is the body's first block. */
const TITLE_READ_LENGTH = 8192;

/** The longest name a title gives, in bytes of UTF-8, before the extension and a number. */
const TITLE_NAME_MAX_BYTES = 200;

/** A run of a script that does not part its words. */
const UNSPACED = /([\p{scx=Han}\p{scx=Hira}\p{scx=Kana}\p{scx=Thai}\p{scx=Laoo}\p{scx=Khmr}\p{scx=Mymr}]+)/u;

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
 * What a change of a note's title did to the start of the note's body: the
 * title line, and the blocks right under it where the change only moved words
 * between the two. Nothing else in the note is part of it.
 */
export interface IBaseHalfNoteTitleChange {
	readonly before: IBaseHalfNoteStart;
	readonly after: IBaseHalfNoteStart;
	/** Not where the new title may hold words that the text lost: they would be nowhere without it. */
	readonly canUndo: boolean;
	/** Not where the text may have held words that the old title lost, and be without them by then. */
	readonly canRedo: boolean;
}

export interface IBaseHalfNoteStart {
	readonly title: string | undefined;
	/** The white space before the first block. */
	readonly lead: string;
	/** The blocks that the change wrote, wrote over, or took away. */
	readonly blocks: readonly string[];
	/** Those blocks as the note holds them. */
	readonly source: string;
	/** What stands between them and the text under them, or the end of a note that holds nothing else. */
	readonly gap: string;
	readonly endsNote: boolean;
}

/** The change of the title between two texts of a note. */
export function baseHalfNoteTitleChange(before: string, after: string): IBaseHalfNoteTitleChange {
	const old = readNote(before);
	const now = readNote(after);
	const change = (oldCount: number, nowCount: number, canUndo: boolean, canRedo: boolean): IBaseHalfNoteTitleChange => {
		const start = startOf(old, oldCount);
		// The empty lines under frontmatter that came or went are no part of the change.
		const sameFrame = (old.prefix.trim() === '') === (now.prefix.trim() === '');
		return { before: sameFrame ? start : { ...start, lead: now.lead }, after: startOf(now, nowCount), canUndo, canRedo };
	};
	const oldText = old.blocks.slice(old.titleLines);
	const nowText = now.blocks.slice(now.titleLines);
	const lost = without(oldText, nowText);
	const gained = without(nowText, oldText);
	const canUndo = !mayHoldLostWords(now.title, old.title, lost, gained);
	const canRedo = !mayHoldLostWords(old.title, now.title, gained, lost);
	if (old.titleLines && now.titleLines) {
		if (lost.includes(now.blocks[0])) {
			// The title was taken away, and a heading of the text is the title without it.
			return change(1, 0, true, canRedo);
		}
		if (nowText[0] === old.blocks[0] && gained.includes(nowText[0])) {
			// The title was written above the one there was, which is a heading of the text.
			return change(0, 1, canUndo, true);
		}
	}
	const moved = movedWords(old, now, lost, gained);
	return moved?.sure ? change(moved.old, moved.now, true, true)
		: change(old.titleLines, now.titleLines, canUndo && !(moved && moved.old > old.titleLines), canRedo && !(moved && moved.now > now.titleLines));
}

/**
 * The note with its title put back (`undo`) or written again, and the text
 * under it as it is now. `undefined` when the start of the note is not as the
 * change left it there, or when the rest would not read as it does.
 */
export function baseHalfNoteWithTitleChange(content: string, change: IBaseHalfNoteTitleChange, undo: boolean): string | undefined {
	const [from, to] = undo ? [change.after, change.before] : [change.before, change.after];
	const note = readNote(content);
	// An empty title line is no title, whether the note shows one or not.
	const own = isEmptyTitleLine(note.blocks[0]) ? 1 : 0;
	const wanted = isEmptyTitleLine(from.blocks[0]) ? from.blocks.slice(1) : from.blocks;
	if (note.title !== from.title || wanted.some((block, index) => block !== note.blocks[own + index])) {
		return undefined;
	}
	const count = own + wanted.length;
	const { source, gap } = startOf(note, count);
	const rest = note.body.slice(source.length);
	const text = rest.slice(gap.length);
	const lineEnd = content.includes('\r\n') ? '\r\n' : '\n';
	const emptyLine = lineEnd + lineEnd;
	const starts = source === '' ? [to.source + (text === '' ? (to.endsNote ? to.gap : '') : to.endsNote || to.gap === '' ? emptyLine : to.gap) + text]
		// A heading of the text does not become the title of a note that had none, nor lines of the text its frontmatter.
		: to.source === '' ? [text, (/^#{1,6}/.exec(source)?.[0] ?? '#') + emptyLine + text]
			// A line right under the blocks stays a block of its own.
			: [to.source + rest, to.source + lineEnd + rest];
	const lead = note.lead === from.lead ? to.lead : note.lead;
	const expected = [...to.blocks, ...note.blocks.slice(count)];
	for (const start of starts) {
		// Frontmatter whose last line has no end gets one.
		const ended = note.prefix.trim() === '' || note.prefix.endsWith('\n') || start === '' || /^\r?\n/.test(lead) ? note.prefix : note.prefix + lineEnd;
		const result = ended + lead + start;
		const read = readNote(result);
		const blocks = isEmptyTitleLine(read.blocks[0]) && !isEmptyTitleLine(expected[0]) ? read.blocks.slice(1) : read.blocks;
		if (read.title === to.title && read.prefix.trimEnd() === note.prefix.trimEnd()
			&& blocks.length === expected.length && blocks.every((block, index) => block === expected[index])) {
			return result;
		}
	}
	return undefined;
}

/** Undo and redo of one change of a title. While the note stays as one of them left it, the next gives exactly what that one found. */
export class BaseHalfNoteTitleSteps {
	private readonly change: IBaseHalfNoteTitleChange;
	private last: { readonly found: string; readonly left: string } | undefined;

	constructor(before: string, after: string) {
		this.change = baseHalfNoteTitleChange(before, after);
	}

	/** The note's text after the next step, or why the note is left alone: it is not as the change left it, or the step could lose words of it. */
	next(content: string, undo: boolean): { readonly text: string } | { readonly refused: 'changed' | 'words' } {
		if (content === this.last?.left) {
			return { text: this.last.found };
		}
		const text = baseHalfNoteWithTitleChange(content, this.change, undo);
		if (text === undefined) {
			return { refused: 'changed' };
		}
		return (undo ? this.change.canUndo : this.change.canRedo) ? { text } : { refused: 'words' };
	}

	/** The step that gave `left` was done. */
	done(found: string, left: string): void {
		this.last = { found, left };
	}
}

/** A note as the change of its title reads it. */
interface IBaseHalfNoteRead {
	readonly title: string | undefined;
	/** The byte order mark and the frontmatter. */
	readonly prefix: string;
	/** The empty lines after them. */
	readonly lead: string;
	/** The note from its first block on. */
	readonly body: string;
	readonly blocks: readonly string[];
	/** Where in the body each block ends. */
	readonly ends: readonly number[];
	/** 1 when the first block is a heading, the title line, else 0. */
	readonly titleLines: number;
}

function readNote(content: string): IBaseHalfNoteRead {
	const text = content.charCodeAt(0) === 0xFEFF ? content.slice(1) : content;
	const rest = splitBaseHalfMarkdownFrontmatter(text).body;
	const lead = emptyLinesAt(rest);
	const body = rest.slice(lead.length);
	const blocks: string[] = [];
	const ends: number[] = [];
	let at = 0;
	for (const segment of segmentBaseHalfMarkdownTopLevelBody(body)) {
		// What stands between two blocks is one too: the definition of a link.
		for (const part of [segment.prefix, segment.source, segment.sep]) {
			const start = emptyLinesAt(part).length;
			const block = part.slice(start).replace(/(?:\r?\n[ \t]*)+$/, '');
			if (block !== '') {
				blocks.push(block);
				ends.push(at + start + block.length);
			}
			at += part.length;
		}
	}
	return {
		title: baseHalfNoteTitle(content), prefix: content.slice(0, content.length - rest.length), lead, body, blocks, ends,
		titleLines: blocks.length > 0 && baseHalfMarkdownBlocks(blocks[0])[0]?.type === 'heading' ? 1 : 0
	};
}

function startOf(note: IBaseHalfNoteRead, count: number): IBaseHalfNoteStart {
	const end = note.ends[count - 1] ?? 0;
	const rest = note.body.slice(end);
	const gap = emptyLinesAt(rest);
	return { title: note.title, lead: note.lead, blocks: note.blocks.slice(0, count), source: note.body.slice(0, end), gap, endsNote: gap.length === rest.length };
}

/** The line ends and empty lines that a text begins with, or all of a text that shows nothing. */
function emptyLinesAt(text: string): string {
	return text.trim() === '' ? text : /^(?:[ \t]*\r?\n)*/.exec(text)![0];
}

function isEmptyTitleLine(block: string | undefined): boolean {
	return block !== undefined && /^ {0,3}#{1,6}(?:[ \t]+#*)?[ \t]*$/.test(block);
}

/**
 * How many blocks at the start of a note hold the same words before and after
 * the change, cut into blocks in other places: a line joined to the title, a
 * title cut in two, a first line made the title. It is not `sure` where one of
 * them may as well be a block of the text that was changed, or holds more than
 * those words.
 */
function movedWords(old: IBaseHalfNoteRead, now: IBaseHalfNoteRead, lost: readonly string[], gained: readonly string[]): { readonly old: number; readonly now: number; readonly sure: boolean } | undefined {
	let oldCount = old.titleLines, nowCount = now.titleLines;
	let oldWords = old.blocks.slice(0, oldCount).map(lettersOf).join('');
	let nowWords = now.blocks.slice(0, nowCount).map(lettersOf).join('');
	while (oldWords !== nowWords) {
		if (nowWords.startsWith(oldWords) && oldCount < old.blocks.length) {
			oldWords += lettersOf(old.blocks[oldCount++]);
		} else if (oldWords.startsWith(nowWords) && nowCount < now.blocks.length) {
			nowWords += lettersOf(now.blocks[nowCount++]);
		} else {
			return undefined;
		}
	}
	const oldMoved = old.blocks.slice(old.titleLines, oldCount);
	const nowMoved = now.blocks.slice(now.titleLines, nowCount);
	if (oldMoved.length + nowMoved.length === 0 || without(oldMoved, lost).length > 0 || without(nowMoved, gained).length > 0) {
		return undefined;
	}
	const stands = (moved: readonly string[], text: readonly string[]) => moved.some(block => lettersOf(block) === '' || text.some(other => lettersOf(other).includes(lettersOf(block))));
	const sure = !stands(oldMoved, without(gained, nowMoved)) && !stands(nowMoved, without(lost, oldMoved))
		&& without(nowMoved.flatMap(marksOf), old.blocks.slice(0, oldCount).flatMap(marksOf)).length === 0;
	return { old: oldCount, now: nowCount, sure };
}

/** The letters and digits of a block, without the marks of lists and line breaks: what a block keeps when it is joined, cut, or made another kind of block. */
function lettersOf(block: string): string {
	return withoutFormat(block).toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '');
}

/** What a block shows besides its letters and digits, one character each. */
function marksOf(block: string): string[] {
	return Array.from(withoutFormat(block).replace(/[\p{L}\p{M}\p{N}\s\\]+/gu, ''));
}

function withoutFormat(block: string): string {
	return block.replace(/^[ \t]*(?:#{1,6}(?=[ \t]|$)|>|(?:[-*+]|\d+[.)])(?=[ \t])(?:[ \t]+\[[ xX]\](?=[ \t]))?)[ \t]*/gm, '').replace(/<br\s*\/?>/gi, '');
}

/** Whether a title may hold words that the text lost when the title came in place of the other one. */
function mayHoldLostWords(title = '', other = '', lost: readonly string[], gained: readonly string[]): boolean {
	const [lostLines, gainedLines] = [lost, gained].map(blocks => blocks.flatMap(block => block.split(/\r?\n/)));
	const words = new Set(without(lostLines.flatMap(wordsOf), gainedLines.flatMap(wordsOf)));
	// What is only in this title counts by itself: a line joined to a title may stand there without a space, and begin or end inside a word.
	const part = wordsOf(differenceOf(title, other));
	const held = new Set([...without(wordsOf(title), wordsOf(other)), ...part]);
	const start = part.at(0) ?? '', end = part.at(-1) ?? '';
	return without(lostLines, gainedLines).some(line => tellingWordsOf(line).some(word => words.has(word)
		&& (held.has(word) || start.length > 3 && word.endsWith(start) || end.length > 3 && word.startsWith(end))));
}

/** The words that tell a line from others: not the short ones that any line may hold, but for its last one, or where it has no others. */
function tellingWordsOf(line: string): string[] {
	const words = wordsOf(line);
	const long = words.filter(word => word.length > 3 || UNSPACED.test(word));
	return long.length === 0 ? words : [...long, ...words.slice(-1)];
}

/** The words of a text in lower case, as written and as they read without the marks of formats. A script that does not part its words counts by pairs of characters. */
function wordsOf(text: string): string[] {
	return [text, text.replace(/<[^<>]*>|[*~`\\]/g, '')]
		.flatMap(written => written.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [])
		.flatMap(run => run.split(UNSPACED).filter(part => part !== ''))
		.flatMap(part => {
			const characters = Array.from(part);
			return UNSPACED.test(part) && characters.length > 2 ? characters.slice(1).map((character, index) => characters[index] + character) : [part];
		});
}

/** The part of a text between what it and another one begin and end with in common. */
function differenceOf(text: string, other: string): string {
	const [one, two] = [text.toLowerCase(), other.toLowerCase()];
	let start = 0;
	while (start < one.length && one[start] === two[start]) {
		start++;
	}
	let end = 0;
	while (end < Math.min(one.length, two.length) - start && one[one.length - 1 - end] === two[two.length - 1 - end]) {
		end++;
	}
	return one.slice(start, one.length - end);
}

/** What a list holds more often than another one. */
function without(list: readonly string[], other: readonly string[]): string[] {
	const counts = new Map<string, number>();
	for (const item of other) {
		counts.set(item, (counts.get(item) ?? 0) + 1);
	}
	return list.filter(item => {
		const count = counts.get(item) ?? 0;
		counts.set(item, count - 1);
		return count <= 0;
	});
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
