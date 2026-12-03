/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The comment note and the tools of a highlight, which every page that shows
// comments draws alike (comments, "How comments show").

import './comments.css';
import { baseHalfCommentsSaveMessage, type BaseHalfCommentStep } from '../../../../src/vs/workbench/basehalf/comments/common/basehalfCommentProtocol.js';
import { BASEHALF_COMMENT_COLORS, baseHalfCommentCut, BaseHalfCommentColor, baseHalfCommentReplyIndex, baseHalfCommentTime, IBaseHalfComment, IBaseHalfCommentReply, isBaseHalfHighlight, withBaseHalfCommentReply } from '../../../../src/vs/workbench/basehalf/comments/common/basehalfComments.js';
import type { IBaseHalfReaderLabels } from '../../../../src/vs/workbench/basehalf/documents/common/basehalfReaderProtocol.js';
import { besideAnchor, element, iconButton } from './readerDom.js';

/** A note is saved this long after the typing stops (comments, rule 14). */
const SAVE_DELAY_MS = 1_000;
const HOVER_SHOW_MS = 300;
const HOVER_HIDE_MS = 200;
const NOTE_WIDTH = 240;

export interface ICommentNotesOptions {
	readonly root: HTMLElement;
	readonly labels: Pick<IBaseHalfReaderLabels, 'comment' | 'commentPlaceholder' | 'delete' | 'growBranch' | 'reply' | BaseHalfCommentColor>;
	/** Keeps a change of a comment, or takes one away by its id. */
	readonly change: (step: BaseHalfCommentStep, comment: IBaseHalfComment | undefined, remove?: string) => void;
	/** The words of the open note are kept, as the window asked before it leaves Card Detail. */
	readonly saved: (request: string) => void;
	/** The comment whose note is open, or the highlight whose tools are, or none: what the record of the selection names. */
	readonly focus: (id: string | undefined) => void;
	/** Grow branch of a comment; without it, a note offers none. */
	readonly grow?: (comment: IBaseHalfComment) => void;
	/** A comment that was made and closed without words: the page takes its wavy line away. */
	readonly discard: (comment: IBaseHalfComment) => void;
	/** The note or the tools closed: the page shows what it shows at rest. */
	readonly closed?: () => void;
	/**
	 * Comment in the tools of a highlight: the page opens the note of a comment
	 * on its passage, or makes one there (comments, rule 10). Without it, the
	 * tools offer no Comment.
	 */
	readonly commentOn?: (highlight: IBaseHalfComment, anchor: DOMRect) => void;
}

/** A reply as an open note draws it. */
interface IDrawnReply {
	reply: IBaseHalfCommentReply;
	readonly element: HTMLElement;
	readonly text: HTMLElement;
	/** The words of a reply of the user's, which can be changed. */
	readonly words?: NoteWords;
}

interface IOpenNote {
	readonly element: HTMLElement;
	/** The comment as the page knows it, with what the note has kept. */
	comment: IBaseHalfComment;
	readonly pinned: boolean;
	/** Made by Comment and not saved yet: closing it without words leaves nothing. */
	unsaved: boolean;
	/** The comment's words; none in the tools of a highlight. */
	readonly text?: HTMLElement;
	/** The comment's words while the note is open, which can be changed. */
	words?: NoteWords;
	replies: IDrawnReply[];
	/** The Reply line of an open note, and the reply being written in it once it has been kept. */
	line?: NoteWords;
	lineReply?: IBaseHalfCommentReply;
}

/**
 * A place of an open note that takes words: the comment's own, a reply of the user's, or the Reply line. Its words
 * are kept 1 s after the typing stops, when the keyboard leaves them, and when the note closes (comments, rule 14).
 */
class NoteWords {
	private timer: number | undefined;
	private composing = false;
	private ended = false;
	/** The words as the file last had them, against which the words that stand here count as changed. */
	private known: string;

	constructor(
		readonly element: HTMLElement,
		label: string,
		/**
		 * Keeps the words, which changed, and says whether it did. `leaving`: the keyboard leaves them, or the note
		 * closes, so that they are done.
		 */
		private readonly keep: (words: string, leaving: boolean) => boolean
	) {
		element.contentEditable = 'plaintext-only';
		element.spellcheck = true;
		element.setAttribute('role', 'textbox');
		element.setAttribute('aria-multiline', 'true');
		element.setAttribute('aria-label', label);
		this.known = this.value;
		element.addEventListener('input', () => this.later());
		element.addEventListener('compositionstart', () => {
			this.composing = true;
			window.clearTimeout(this.timer);
		});
		element.addEventListener('compositionend', () => {
			this.composing = false;
			this.later();
		});
		element.addEventListener('blur', () => this.save(true));
	}

	/** The words that stand here, without the line break that an emptied or a last line leaves. */
	get value(): string {
		return baseHalfCommentCut(this.element.innerText.replace(/\n+$/, ''));
	}

	get isEmpty(): boolean {
		return !this.value.trim();
	}

	/** Shows words that came from the file, unless the user is in these words or has changed them since they were kept; says whether it does. */
	show(words: string): boolean {
		if (this.element === document.activeElement || this.value !== this.known) {
			return false;
		}
		this.set(words);
		return true;
	}

	/** Shows words in place of those that stand here. */
	set(words: string): void {
		window.clearTimeout(this.timer);
		if (this.element.textContent !== words) {
			this.element.textContent = words;
		}
		this.known = this.value;
	}

	/** Keeps the words now, when they changed. */
	save(leaving: boolean): void {
		window.clearTimeout(this.timer);
		const words = this.value;
		if (!this.ended && words !== this.known && this.keep(words, leaving)) {
			this.known = words;
		}
	}

	/** The note is gone: the words that stand here are kept no more. */
	end(): void {
		this.ended = true;
		window.clearTimeout(this.timer);
	}

	/** Keeps the words once the typing has stopped; what an input method is still composing is no word yet. */
	private later(): void {
		window.clearTimeout(this.timer);
		if (!this.composing) {
			this.timer = window.setTimeout(() => this.save(false), SAVE_DELAY_MS);
		}
	}
}

export function colorLabel(labels: Pick<IBaseHalfReaderLabels, BaseHalfCommentColor>, color: BaseHalfCommentColor): string {
	return labels[color];
}

/** The width and the height of a comment's mark, as comments.css draws it. */
export const COMMENT_MARK_SIZE = 14;
/** The room between two marks, one under the other. */
const MARK_GAP = 3;

/**
 * Marks that would cover one another stand one under the other, in the order
 * of their places: each keeps its place unless the mark above reaches into it
 * (comments, rule 7).
 */
export function stackCommentMarks<T extends { readonly top: number }>(marks: readonly T[]): T[] {
	let next = -Infinity;
	return [...marks].sort((a, b) => a.top - b.top).map(mark => {
		const top = Math.max(mark.top, next);
		next = top + COMMENT_MARK_SIZE + MARK_GAP;
		return top === mark.top ? mark : { ...mark, top };
	});
}

/**
 * The tile of the wavy line under a comment's passage (comments, rule 6): 1.2 px thick, 1.6 px from crest to
 * trough, every 6 px. bookComments.ts draws the same wave.
 */
function waveTile(color: string): string {
	const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='6' height='4' viewBox='0 0 6 4'><path d='M-3 2Q-1.5 .4 0 2T3 2T6 2T9 2' fill='none' stroke='${color}' stroke-width='1.2'/></svg>`;
	return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/**
 * A tile is a picture, which a stylesheet can't draw in a variable of the theme: the page writes the tiles in the
 * palette's colors onto its body (light and dark, rule 3). `--bh-comment-wave` follows the kind of the theme, and
 * `--bh-comment-wave-paper` is the line on a PDF's page, which is paper in both kinds (comments, rule 15).
 */
function writeCommentWaves(): void {
	const style = getComputedStyle(document.documentElement);
	document.body.style.setProperty('--bh-comment-wave', waveTile(style.getPropertyValue('--vscode-basehalf-commentWave').trim()));
	document.body.style.setProperty('--bh-comment-wave-paper', waveTile(style.getPropertyValue('--vscode-basehalf-pageCommentWave').trim()));
}

/** Writes the tiles now, and again each time the theme changes: the workbench gives a page a theme by the variables on its root and the classes on its body. */
function writeCommentWavesWithTheTheme(): void {
	writeCommentWaves();
	const observer = new MutationObserver(() => writeCommentWaves());
	observer.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
	observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
}

// Every page that shows comments loads this module, so the tiles are there before its first passage is drawn.
if (document.body) {
	writeCommentWavesWithTheTheme();
} else {
	document.addEventListener('DOMContentLoaded', writeCommentWavesWithTheTheme, { once: true });
}

/** The comment note and the tools of a highlight. Only one is open at a time (comments, rule 11). */
export class CommentNotes {
	private note: IOpenNote | undefined;
	private hoverTimer: number | undefined;
	private hoverComment: string | undefined;

	constructor(private readonly options: ICommentNotesOptions) {
		window.addEventListener('pointerdown', event => {
			const note = this.note;
			if (note?.pinned && event.target instanceof Node && !note.element.contains(event.target)) {
				this.close();
			}
		}, true);
		window.addEventListener('message', event => {
			const message = baseHalfCommentsSaveMessage(event.data);
			if (message) {
				if (this.note) {
					this.save(this.note);
				}
				this.options.saved(message.request);
			}
		});
	}

	/** A press in a document of the page that holds no note, such as a section of a book: an open note closes. */
	pressedOutside(): void {
		if (this.note?.pinned) {
			this.close();
		}
	}

	/** The comment whose note or tools are open. */
	get openId(): string | undefined {
		return this.note?.pinned ? this.note.comment.id : undefined;
	}

	get isOpen(): boolean {
		return !!this.note?.pinned;
	}

	/** The pointer came onto a mark or the passage of a comment: its note shows after a moment, with `status` under its words. */
	hoverEnter(comment: IBaseHalfComment, anchor: () => DOMRect | undefined, status?: string): void {
		if (this.note?.pinned || isBaseHalfHighlight(comment)) {
			return;
		}
		window.clearTimeout(this.hoverTimer);
		if (this.note && this.note.comment.id === comment.id) {
			return;
		}
		this.hoverComment = comment.id;
		this.hoverTimer = window.setTimeout(() => {
			const rect = anchor();
			if (rect && this.hoverComment === comment.id && !this.note?.pinned) {
				this.show(comment, rect, false, false, status);
			}
		}, HOVER_SHOW_MS);
	}

	/** The pointer left a mark or a passage; the note goes a moment later unless the pointer is on it. */
	hoverLeave(): void {
		this.hoverComment = undefined;
		window.clearTimeout(this.hoverTimer);
		if (this.note && !this.note.pinned) {
			this.hoverTimer = window.setTimeout(() => this.removePreview(), HOVER_HIDE_MS);
		}
	}

	/** Opens a comment's note to be read and changed; with `unsaved`, a comment just made by Comment. */
	open(comment: IBaseHalfComment, anchor: DOMRect, options: { readonly unsaved?: boolean; readonly status?: string } = {}): void {
		window.clearTimeout(this.hoverTimer);
		this.close();
		this.show(comment, anchor, true, !!options.unsaved, options.status);
		this.options.focus(comment.id);
		this.takeKeyboard();
	}

	/** Shows the tools of a highlight beside it: the colors, Comment, and Delete (comments, rule 10). */
	tools(highlight: IBaseHalfComment, anchor: DOMRect, options: { readonly status?: string } = {}): void {
		window.clearTimeout(this.hoverTimer);
		this.close();
		const tools = element('div', 'comment-tools floating', this.options.root);
		tools.setAttribute('role', 'toolbar');
		this.colorDots(tools, highlight, color => this.change(this.note!, 'color', { ...this.note!.comment, color }));
		const commentOn = this.options.commentOn;
		if (commentOn) {
			const commentButton = iconButton('comment', this.options.labels.comment, { parent: tools });
			commentButton.addEventListener('click', () => {
				const current = this.note!.comment;
				this.close();
				commentOn(current, anchor);
			});
		}
		const remove = iconButton('delete', this.options.labels.delete, { parent: tools });
		remove.addEventListener('click', () => {
			const current = this.note!.comment;
			this.note = undefined;
			tools.remove();
			this.options.change('delete', undefined, current.id);
			this.options.focus(undefined);
			this.options.closed?.();
		});
		if (options.status) {
			element('span', 'comment-tools-status', tools).textContent = options.status;
		}
		this.place(tools, anchor);
		this.note = { element: tools, comment: highlight, pinned: true, unsaved: false, replies: [] };
		this.options.focus(highlight.id);
		this.takeKeyboard();
	}

	/**
	 * A note or tools opened by a click that left the keyboard where it was,
	 * such as on a mark in a note, whose press does not move the caret: the
	 * page takes the keyboard, so that Escape closes them here and not Card
	 * Detail.
	 */
	private takeKeyboard(): void {
		if (!document.hasFocus()) {
			window.focus();
		}
	}

	/**
	 * Closes the open note or tools. All words typed in a note are saved first;
	 * a note that closes without words deletes its comment, when it has no
	 * replies (comments, rule 14).
	 */
	close(): void {
		const note = this.note;
		if (!note) {
			return;
		}
		this.note = undefined;
		this.save(note);
		if (note.words) {
			if (note.unsaved) {
				this.options.discard(note.comment);
			} else if (note.words.isEmpty) {
				if (note.comment.replies.length === 0) {
					this.options.change('delete', undefined, note.comment.id);
				} else if (note.comment.text) {
					this.options.change('edit', { ...note.comment, text: '' });
				}
			}
		}
		this.remove(note);
	}

	/** Keeps all words typed in a note that are not kept yet. */
	private save(note: IOpenNote): void {
		for (const words of [note.words, ...note.replies.map(drawn => drawn.words), note.line]) {
			words?.save(true);
		}
	}

	/** Takes a note or tools away, with nothing more of it to keep. */
	private remove(note: IOpenNote): void {
		for (const words of [note.words, ...note.replies.map(drawn => drawn.words), note.line]) {
			words?.end();
		}
		note.element.remove();
		if (note.pinned) {
			this.options.focus(undefined);
		}
		this.options.closed?.();
	}

	/** The comments of the file changed: an open note shows what it holds now, and keeps every word the user typed in it. */
	update(comments: readonly IBaseHalfComment[]): void {
		const note = this.note;
		if (!note || note.unsaved) {
			return;
		}
		const current = comments.find(comment => comment.id === note.comment.id);
		if (!current) {
			// Deleted elsewhere, or by undo.
			this.note = undefined;
			this.remove(note);
			return;
		}
		note.comment = current;
		if (note.words) {
			note.words.show(current.text);
		} else if (note.text && note.text.textContent !== current.text) {
			note.text.textContent = current.text;
		}
		if (note.line && note.lineReply) {
			// The reply in the Reply line changed or went elsewhere, as by undo.
			const reply = current.replies[baseHalfCommentReplyIndex(current.replies, note.lineReply)];
			if (note.line.show(reply?.text ?? '')) {
				note.lineReply = reply;
			}
		}
		this.showColor(note);
		this.renderReplies(note);
	}

	/** Escape closes the open note or tools first (PDFs and books, rule 26). */
	escape(): boolean {
		if (this.note) {
			this.close();
			return true;
		}
		return false;
	}

	private removePreview(): void {
		if (this.note && !this.note.pinned) {
			this.note.element.remove();
			this.note = undefined;
		}
	}

	private show(comment: IBaseHalfComment, anchor: DOMRect, pinned: boolean, unsaved = false, status?: string): void {
		this.removePreview();
		const labels = this.options.labels;
		const note = element('div', `comment-note${pinned ? ' open' : ''}`, this.options.root);
		note.dataset.comment = comment.id;
		note.setAttribute('role', pinned ? 'dialog' : 'tooltip');
		if (pinned) {
			const tools = element('div', 'comment-tools', note);
			element('span', 'spacer', tools);
			const growBranch = this.options.grow;
			if (comment.quote && growBranch) {
				const grow = iconButton('branch', labels.growBranch, { parent: tools });
				grow.addEventListener('click', () => {
					const current = this.note?.comment ?? comment;
					this.close();
					growBranch(current);
				});
			}
			const remove = iconButton('delete', labels.delete, { parent: tools });
			remove.addEventListener('click', () => {
				const current = this.note!;
				this.note = undefined;
				if (!current.unsaved) {
					this.options.change('delete', undefined, current.comment.id);
				} else {
					this.options.discard(current.comment);
				}
				this.remove(current);
			});
		}
		if (status) {
			element('div', 'comment-status', note).textContent = status;
		}
		if (comment.by) {
			element('div', 'comment-author', note).textContent = comment.by;
		}
		const text = element('div', 'comment-text', note);
		text.textContent = comment.text;
		text.dataset.placeholder = labels.commentPlaceholder;
		const open: IOpenNote = { element: note, comment, pinned, unsaved, text, replies: [] };
		this.note = open;
		element('div', 'comment-replies', note);
		if (pinned) {
			open.words = new NoteWords(text, labels.commentPlaceholder, words => this.keepText(open, words));
			open.line = this.replyLine(open);
			text.addEventListener('input', () => this.showReplyLine(open));
		}
		this.renderReplies(open);
		if (pinned) {
			note.addEventListener('keydown', event => {
				if (event.key === 'Escape') {
					event.preventDefault();
					event.stopPropagation();
					this.close();
				}
			});
		} else {
			note.addEventListener('pointerenter', () => window.clearTimeout(this.hoverTimer));
			note.addEventListener('pointerleave', () => this.hoverLeave());
			note.addEventListener('click', () => this.open(this.note?.comment ?? comment, anchor));
		}
		this.place(note, anchor);
		if (pinned && (unsaved || !comment.text)) {
			text.focus();
		}
	}

	/**
	 * Draws the replies, but for the one being written in the Reply line. A reply that is drawn keeps its element, so
	 * that the caret in it and the words typed there stay.
	 */
	private renderReplies(note: IOpenNote): void {
		const container = note.element.querySelector<HTMLElement>('.comment-replies');
		if (!container) {
			return;
		}
		let replies = note.comment.replies;
		if (note.lineReply) {
			replies = withBaseHalfCommentReply(replies, note.lineReply, undefined);
		}
		const left = [...note.replies];
		note.replies = replies.map(reply => {
			const index = baseHalfCommentReplyIndex(left.map(drawn => drawn.reply), reply);
			if (index === -1) {
				return this.drawReply(note, container, reply);
			}
			const drawn = left.splice(index, 1)[0];
			drawn.reply = reply;
			if (drawn.words) {
				drawn.words.show(reply.text);
			} else if (drawn.text.textContent !== reply.text) {
				drawn.text.textContent = reply.text;
			}
			return drawn;
		});
		for (const drawn of left) {
			drawn.words?.end();
			drawn.element.remove();
		}
		note.replies.forEach((drawn, index) => {
			if (container.children[index] !== drawn.element) {
				container.insertBefore(drawn.element, container.children[index] ?? null);
			}
		});
		this.showReplyLine(note);
		if (note.line && note.line.element === document.activeElement) {
			// A reply drawn above the line that the user is writing in does not push the line out of sight.
			note.element.scrollTop += Math.max(0, note.line.element.getBoundingClientRect().bottom - note.element.getBoundingClientRect().bottom);
		}
	}

	private drawReply(note: IOpenNote, container: HTMLElement, reply: IBaseHalfCommentReply): IDrawnReply {
		const item = element('div', 'comment-reply', container);
		if (reply.by) {
			element('div', 'comment-author', item).textContent = reply.by;
		}
		const text = element('div', 'comment-reply-text', item);
		text.textContent = reply.text;
		const drawn: IDrawnReply = {
			reply,
			element: item,
			text,
			words: note.pinned && !reply.by ? new NoteWords(text, this.options.labels.reply, (words, leaving) => this.keepReply(note, drawn, words, leaving)) : undefined
		};
		return drawn;
	}

	/** The Reply line of an open note. Enter puts the reply under the others and empties the line. */
	private replyLine(note: IOpenNote): NoteWords {
		const field = element('div', 'comment-reply-field');
		field.dataset.placeholder = this.options.labels.reply;
		const line = new NoteWords(field, this.options.labels.reply, (words, leaving) => this.keepLine(note, words, leaving));
		field.addEventListener('keydown', event => {
			if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
				event.preventDefault();
				if (!line.isEmpty) {
					line.save(true);
					note.lineReply = undefined;
					line.set('');
					field.blur();
					this.renderReplies(note);
				}
			}
		});
		return line;
	}

	/** The Reply line shows while the note is open and the comment has words, and as long as it holds words itself. */
	private showReplyLine(note: IOpenNote): void {
		const line = note.line;
		const container = note.element.querySelector<HTMLElement>('.comment-replies');
		if (!line || !container) {
			return;
		}
		if ((!note.unsaved && !note.words?.isEmpty) || !line.isEmpty) {
			if (line.element.parentElement !== container) {
				container.append(line.element);
			}
		} else {
			line.element.remove();
		}
	}

	/**
	 * Keeps a comment's words; the first words of a comment just made make it.
	 * While the note holds no words, nothing is kept: closing it so deletes the
	 * comment (comments, rule 14).
	 */
	private keepText(note: IOpenNote, words: string): boolean {
		if (!words.trim()) {
			return false;
		}
		if (note.unsaved) {
			note.unsaved = false;
			this.change(note, 'comment', { ...note.comment, text: words, at: baseHalfCommentTime() });
			this.renderReplies(note);
		} else if (words !== note.comment.text) {
			this.change(note, 'edit', { ...note.comment, text: words });
		}
		return true;
	}

	/** Keeps the words of a reply of the user's; without words it goes, once the keyboard leaves it or the note closes. */
	private keepReply(note: IOpenNote, drawn: IDrawnReply, words: string, leaving: boolean): boolean {
		const text = words.trim();
		if (!text && !leaving) {
			return false;
		}
		const next = text ? { ...drawn.reply, text } : undefined;
		const replies = withBaseHalfCommentReply(note.comment.replies, drawn.reply, next);
		if (next) {
			drawn.reply = next;
		}
		this.change(note, 'edit', { ...note.comment, replies });
		this.renderReplies(note);
		return true;
	}

	/** Keeps the reply being written in the Reply line: its first words add it, and more words change it. */
	private keepLine(note: IOpenNote, words: string, leaving: boolean): boolean {
		const text = words.trim();
		const reply = note.lineReply;
		if (!text && !leaving) {
			return false;
		}
		if (reply) {
			const next = text ? { ...reply, text } : undefined;
			note.lineReply = next;
			this.change(note, 'edit', { ...note.comment, replies: withBaseHalfCommentReply(note.comment.replies, reply, next) });
		} else if (text) {
			note.lineReply = { text, at: baseHalfCommentTime() };
			this.change(note, 'reply', { ...note.comment, replies: [...note.comment.replies, note.lineReply] });
		}
		return true;
	}

	/** Keeps a change of the note's comment. */
	private change(note: IOpenNote, step: BaseHalfCommentStep, comment: IBaseHalfComment): void {
		note.comment = comment;
		this.showColor(note);
		this.options.change(step, comment);
	}

	/** The tools of a highlight show its color as chosen. */
	private showColor(note: IOpenNote): void {
		note.element.querySelectorAll<HTMLElement>('.comment-color').forEach(dot => dot.classList.toggle('selected', dot.dataset.color === note.comment.color));
	}

	private colorDots(parent: HTMLElement, comment: IBaseHalfComment, pick: (color: BaseHalfCommentColor) => void): void {
		for (const color of BASEHALF_COMMENT_COLORS) {
			const dot = element('button', `comment-color${color === comment.color ? ' selected' : ''}`, parent);
			dot.type = 'button';
			dot.dataset.color = color;
			dot.dataset.hover = colorLabel(this.options.labels, color);
			dot.setAttribute('aria-label', colorLabel(this.options.labels, color));
			dot.addEventListener('click', () => pick(color));
		}
	}

	private place(box: HTMLElement, anchor: DOMRect): void {
		const bounds = this.options.root.getBoundingClientRect();
		const width = box.classList.contains('floating') ? box.offsetWidth : NOTE_WIDTH;
		const { left, top } = besideAnchor(anchor, width, box.offsetHeight, bounds);
		box.style.left = `${left - bounds.left}px`;
		box.style.top = `${top - bounds.top}px`;
	}
}
