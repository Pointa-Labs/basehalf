/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { disposableTimeout } from '../../../../base/common/async.js';
import { Disposable } from '../../../../base/common/lifecycle.js';
import { generateUuid } from '../../../../base/common/uuid.js';
import { localize } from '../../../../nls.js';
import { ILogService } from '../../../../platform/log/common/log.js';
import { INotificationService } from '../../../../platform/notification/common/notification.js';
import { BaseHalfAgentSelectionDetail } from '../../agentArea/common/basehalfAgentSelection.js';
import { IBaseHalfCommentService, IBaseHalfCommentsTarget } from '../../comments/browser/basehalfCommentService.js';
import { baseHalfCommentsPageMessage, IBaseHalfCommentsSaveMessage, IBaseHalfCommentsSetMessage } from '../../comments/common/basehalfCommentProtocol.js';
import { IBaseHalfComment } from '../../comments/common/basehalfComments.js';
import { IBaseHalfDocumentSelection } from '../../documents/common/basehalfDocumentBranch.js';
import { BASEHALF_CARD_DETAIL_PANE_ID, IBaseHalfEditorFlushOptions, IBaseHalfEditorFlushService } from '../../navigation/common/basehalfEditorFlush.js';

/** A page that does not say within this time that it kept the words of its note holds nothing up. */
const SAVE_ANSWER_MS = 1_000;

export interface IBaseHalfCommentsBridgeOptions {
	readonly target: IBaseHalfCommentsTarget;
	/** Sends a message to the page that shows the comments. */
	readonly post: (message: unknown) => void;
	/** What agents can see of the page: the comment whose note is open, or else the selected text. */
	readonly onSelection: (selected: BaseHalfAgentSelectionDetail | undefined) => void;
	/** Grow branch of a comment; a page without it offers none. */
	readonly growBranch?: (selection: IBaseHalfDocumentSelection) => void;
}

/**
 * What Card Detail does for a page that shows the comments of its file, a
 * reader of a PDF or a book or the Rich view of a note (comments): it sends
 * the page the comments once it is ready and after every change, keeps what
 * the user changes as steps of undo, follows changes from outside, and tells
 * agents which comment is open.
 */
export class BaseHalfCommentsBridge extends Disposable {
	private comments: readonly IBaseHalfComment[] = [];
	private ready = false;
	/** The text selected in the page, and the comment whose note is open, which wins (comments, rule 25). */
	private selectedText: BaseHalfAgentSelectionDetail | undefined;
	private focusedComment: string | undefined;
	/** What waits for the page's answer that it kept the words of its note, by the request. */
	private readonly saving = new Map<string, () => void>();

	constructor(
		private readonly options: IBaseHalfCommentsBridgeOptions,
		@IBaseHalfCommentService private readonly commentService: IBaseHalfCommentService,
		@IBaseHalfEditorFlushService editorFlushService: IBaseHalfEditorFlushService,
		@INotificationService private readonly notificationService: INotificationService,
		@ILogService private readonly logService: ILogService
	) {
		super();
		// Card Detail is left once the words typed in an open note are kept (comments, rule 14).
		this._register(editorFlushService.registerPaneFlusher(BASEHALF_CARD_DETAIL_PANE_ID, options => this.saveOpenNote(options)));
		this._register(commentService.watch(options.target));
		this._register(commentService.onDidChange(resource => {
			if (resource.toString() === options.target.resource.toString()) {
				void this.sendComments();
			}
		}));
		void this.sendComments();
	}

	/** The text selected in the page, or none; an open comment wins over it. */
	setSelectedText(selected: BaseHalfAgentSelectionDetail | undefined): void {
		this.selectedText = selected;
		this.reportSelection();
	}

	/** Handles a message of the page about comments; false for any other. */
	handleMessage(value: unknown): boolean {
		if ((value as { type?: unknown } | undefined)?.type === 'basehalf.comments.ready') {
			this.ready = true;
			void this.sendComments();
			return true;
		}
		const message = baseHalfCommentsPageMessage(value);
		switch (message?.type) {
			case 'basehalf.comments.change':
				if (message.comment) {
					// The words of the comment that is open are what agents see of it, also before the file has them.
					this.comments = [...this.comments.filter(comment => comment.id !== message.comment!.id), message.comment];
					if (message.comment.id === this.focusedComment) {
						this.reportSelection();
					}
				}
				void this.commentService.change(this.options.target, message.step, message.comment ? { comment: message.comment, ...(message.base ? { base: message.base } : {}) } : { remove: message.remove! }).catch(error => {
					this.logService.error('[BaseHalf] a comment could not be kept', error);
					this.notificationService.error(localize('basehalf.comments.writeFailed', "BaseHalf could not save the comment: {0}", error instanceof Error ? error.message : String(error)));
					void this.sendComments();
				});
				return true;
			case 'basehalf.comments.focus':
				this.focusedComment = message.id;
				this.reportSelection();
				return true;
			case 'basehalf.comments.saved':
				this.saving.get(message.request)?.();
				return true;
			case 'basehalf.comments.grow': {
				const comment = this.comments.find(candidate => candidate.id === message.id);
				if (comment?.quote && this.options.growBranch) {
					this.options.growBranch({
						text: comment.quote,
						...(comment.page !== undefined ? { pages: [comment.page] } : {}),
						...(comment.chapter ? { chapter: comment.chapter } : {}),
						comment: { text: comment.text, replies: comment.replies }
					});
				}
				return true;
			}
		}
		return false;
	}

	/**
	 * Asks the page to keep the words typed in its open note. Its answer comes after the changes it asks the window to
	 * keep, which the comment service then writes on its own.
	 */
	private async saveOpenNote(options: IBaseHalfEditorFlushOptions = {}): Promise<boolean> {
		// A rename or a deletion in BaseHalf is begun from outside the page, and the words were kept when the keyboard left it for that.
		if (!this.ready || !this.focusedComment || options.structural) {
			return true;
		}
		const request = generateUuid();
		await new Promise<void>(resolve => {
			const answered = () => {
				timer.dispose();
				this.saving.delete(request);
				resolve();
			};
			const timer = disposableTimeout(answered, SAVE_ANSWER_MS);
			this.saving.set(request, answered);
			const message: IBaseHalfCommentsSaveMessage = { type: 'basehalf.comments.save', request };
			this.options.post(message);
		});
		return true;
	}

	private reportSelection(): void {
		const id = this.focusedComment;
		if (!id) {
			this.options.onSelection(this.selectedText);
			return;
		}
		const comment = this.comments.find(candidate => candidate.id === id);
		this.options.onSelection({
			path: this.options.target.relativePath,
			comment: id,
			...(comment?.quote ? { quote: comment.quote } : {}),
			text: comment?.text ?? ''
		});
	}

	private async sendComments(): Promise<void> {
		try {
			const read = await this.commentService.read(this.options.target);
			if (this._store.isDisposed) {
				return;
			}
			this.comments = read.comments;
			if (this.focusedComment) {
				this.reportSelection();
			}
			if (!this.ready) {
				return;
			}
			const message: IBaseHalfCommentsSetMessage = { type: 'basehalf.comments.set', comments: read.comments, unreadable: read.unreadable, color: this.commentService.color };
			this.options.post(message);
		} catch (error) {
			this.logService.warn(`[BaseHalf] the comments of ${this.options.target.resource.toString()} could not be read`, error);
		}
	}
}
