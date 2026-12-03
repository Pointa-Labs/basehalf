/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { Event } from '../../../../../base/common/event.js';
import { Disposable } from '../../../../../base/common/lifecycle.js';
import { URI } from '../../../../../base/common/uri.js';
import { mock } from '../../../../../base/test/common/mock.js';
import { runWithFakedTimers } from '../../../../../base/test/common/timeTravelScheduler.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { NullLogService } from '../../../../../platform/log/common/log.js';
import { TestNotificationService } from '../../../../../platform/notification/test/common/testNotificationService.js';
import { IBaseHalfCommentService } from '../../../comments/browser/basehalfCommentService.js';
import { IBaseHalfCommentsSaveMessage } from '../../../comments/common/basehalfCommentProtocol.js';
import { IBaseHalfComment } from '../../../comments/common/basehalfComments.js';
import { BASEHALF_CARD_DETAIL_PANE_ID, BaseHalfEditorFlushService, baseHalfStructuralEditorFlushOptions } from '../../../navigation/common/basehalfEditorFlush.js';
import { BaseHalfCommentsBridge } from '../../browser/basehalfCommentsBridge.js';

suite('BaseHalfCommentsBridge', () => {
	const store = ensureNoDisposablesAreLeakedInTestSuite();
	const comment: IBaseHalfComment = { id: 'abcd1234', quote: 'q', color: 'yellow', text: 'why?', replies: [] };

	/** A bridge with the note of a comment open in its page, which answers a request to keep its words as `answer` does. */
	function open(answer: (bridge: BaseHalfCommentsBridge, message: IBaseHalfCommentsSaveMessage) => void) {
		const kept: string[] = [];
		const asked: string[] = [];
		const flushService = new BaseHalfEditorFlushService();
		const commentService = new class extends mock<IBaseHalfCommentService>() {
			override readonly onDidChange = Event.None;
			override readonly color = 'yellow';
			override watch() { return Disposable.None; }
			override async read() { return { comments: [comment], unreadable: false }; }
			override async change(_target: unknown, step: string, edit: { readonly comment?: IBaseHalfComment; readonly base?: IBaseHalfComment }) {
				kept.push(`${step} ${edit.comment?.replies.map(reply => reply.text).join()} on ${edit.base?.text}`);
			}
		};
		const bridge: BaseHalfCommentsBridge = store.add(new BaseHalfCommentsBridge({
			target: { resource: URI.file('/w/a.pdf'), workspaceFolder: URI.file('/w'), relativePath: 'a.pdf' },
			post: message => {
				const save = message as IBaseHalfCommentsSaveMessage;
				if (save.type === 'basehalf.comments.save') {
					asked.push(save.request);
					answer(bridge, save);
				}
			},
			onSelection: () => { }
		}, commentService, flushService, new TestNotificationService(), new NullLogService()));
		bridge.handleMessage({ type: 'basehalf.comments.ready' });
		return { bridge, kept, asked, leave: () => flushService.flushPane(BASEHALF_CARD_DETAIL_PANE_ID), flushService };
	}

	test('Card Detail is left once the page has kept the words typed in an open note', async () => {
		const { bridge, kept, leave } = open((bridge, message) => {
			bridge.handleMessage({ type: 'basehalf.comments.change', step: 'reply', comment: { ...comment, replies: [{ text: 'because' }] }, base: comment });
			bridge.handleMessage({ type: 'basehalf.comments.saved', request: message.request });
		});
		bridge.handleMessage({ type: 'basehalf.comments.focus', id: comment.id });
		assert.strictEqual(await leave(), true);
		assert.deepStrictEqual(kept, ['reply because on why?']);
	});

	test('without an open note the page is not asked, nor for a rename or a deletion, which the write would wait for', async () => {
		const { bridge, asked, leave, flushService } = open(() => { });
		assert.strictEqual(await leave(), true);
		bridge.handleMessage({ type: 'basehalf.comments.focus', id: comment.id });
		assert.strictEqual(await flushService.flushPane(BASEHALF_CARD_DETAIL_PANE_ID, baseHalfStructuralEditorFlushOptions('media')), true);
		bridge.handleMessage({ type: 'basehalf.comments.focus' });
		assert.strictEqual(await leave(), true);
		assert.deepStrictEqual(asked, []);
	});

	test('a page that does not answer holds nothing up', () => runWithFakedTimers({ useFakeTimers: true }, async () => {
		const { bridge, asked, leave } = open(() => { });
		bridge.handleMessage({ type: 'basehalf.comments.focus', id: comment.id });
		assert.strictEqual(await leave(), true);
		assert.strictEqual(asked.length, 1);
	}));
});
