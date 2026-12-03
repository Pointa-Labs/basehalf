/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import * as assert from 'assert';
import { mainWindow } from '../../../../../base/browser/window.js';
import { timeout } from '../../../../../base/common/async.js';
import { Emitter } from '../../../../../base/common/event.js';
import { DisposableStore, toDisposable } from '../../../../../base/common/lifecycle.js';
import { extUri } from '../../../../../base/common/resources.js';
import { URI } from '../../../../../base/common/uri.js';
import { runWithFakedTimers } from '../../../../../base/test/common/timeTravelScheduler.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { IConfigurationService } from '../../../../../platform/configuration/common/configuration.js';
import { TestConfigurationService } from '../../../../../platform/configuration/test/common/testConfigurationService.js';
import { IConfirmation, IDialogService } from '../../../../../platform/dialogs/common/dialogs.js';
import { FileChangesEvent, FileChangeType, IFileService } from '../../../../../platform/files/common/files.js';
import { TestInstantiationService } from '../../../../../platform/instantiation/test/common/instantiationServiceMock.js';
import { ILogService, NullLogService } from '../../../../../platform/log/common/log.js';
import { INotificationService } from '../../../../../platform/notification/common/notification.js';
import { TestNotificationService } from '../../../../../platform/notification/test/common/testNotificationService.js';
import { IQuickInputService, IQuickPickItem } from '../../../../../platform/quickinput/common/quickInput.js';
import { IUriIdentityService } from '../../../../../platform/uriIdentity/common/uriIdentity.js';
import { IWorkspaceContextService } from '../../../../../platform/workspace/common/workspace.js';
import { IEditorService } from '../../../../services/editor/common/editorService.js';
import { IFileQuery, ISearchComplete, ISearchService } from '../../../../services/search/common/search.js';
import { IBaseHalfReferenceRefactorService, IBaseHalfRelinkEverywhereOptions } from '../../browser/basehalfReferenceRefactorService.js';
import { BaseHalfUpstreamActions, IBaseHalfUpstreamActionNode } from '../../browser/basehalfUpstreamActions.js';
import { IBaseHalfBadgeMirrorService } from '../../common/basehalfBadgeMirror.js';
import { BASEHALF_CANVAS_UNDO_REDO_SOURCE } from '../../../canvas/common/basehalfCanvasEditing.js';
import { IBaseHalfCanvasMirrorService } from '../../../canvas/common/basehalfCanvasMirror.js';
import { IBaseHalfCanvasNavigationService, IBaseHalfWorkspaceResource } from '../../../navigation/common/basehalfCanvasNavigation.js';
import { IBaseHalfReferenceEditOptions, IBaseHalfReferenceEditResult, IBaseHalfReferenceEditService, IBaseHalfReferenceUndoElementOptions } from '../../common/basehalfReferenceEdit.js';
import { IBaseHalfIndexedDownstream, IBaseHalfReferenceIndexService, IBaseHalfUpstreamEntryView, IBaseHalfUpstreamView } from '../../common/basehalfReferenceIndex.js';
import { IBaseHalfGenerationCardActions, IBaseHalfGenerationInputChange } from '../../../generation/common/basehalfVideoGeneration.js';

const workspace = URI.file('/work');

function node(relativePath: string, kind: 'file' | 'folder' = 'file'): IBaseHalfUpstreamActionNode {
	return { resource: URI.joinPath(workspace, ...relativePath.split('/')), workspaceFolder: workspace, relativePath, kind };
}

function entry(index: number, text: string, status: IBaseHalfUpstreamEntryView['status'], extra: Partial<IBaseHalfUpstreamEntryView> = {}): IBaseHalfUpstreamEntryView {
	const valid = status !== 'invalid';
	return {
		index,
		text,
		scalar: true,
		path: valid ? text : undefined,
		problem: valid ? undefined : 'absolute',
		status,
		...(status === 'valid' ? { target: { ...node(text), kind: 'file' as const } } : {}),
		issue: status !== 'valid',
		...extra
	};
}

function view(target: IBaseHalfUpstreamActionNode, entries: readonly IBaseHalfUpstreamEntryView[], extra: Partial<IBaseHalfUpstreamView> = {}): IBaseHalfUpstreamView {
	return {
		node: target,
		storeKind: 'markdown',
		storeResource: target.resource,
		readable: true,
		writable: true,
		storeIssue: false,
		entries,
		issueCount: entries.filter(candidate => candidate.issue).length,
		...extra
	};
}

suite('BaseHalfUpstreamActions', () => {
	const disposables = ensureNoDisposablesAreLeakedInTestSuite();

	let adds: { node: string; entry: string }[];
	let undoElements: Omit<IBaseHalfReferenceUndoElementOptions, 'stores'>[];
	let picks: string[][];
	let pickPath: string | undefined;
	let relinks: { from: string; to: string; undo: string[] }[];
	let rebuilds: string[];
	let confirmations: { message: string | undefined; detail: string | undefined; primaryButton: string | undefined }[];
	let confirmRebuild: boolean;
	let refusals: Map<string, string>;
	let refusalsAsked: string[];
	let notified: string[];
	let files: string[];
	let filesChanged: Emitter<FileChangesEvent>;
	let actions: BaseHalfUpstreamActions;

	setup(() => {
		files = ['a/b/note.md', 'a/overview.md', 'sources/book.pdf', 'outputs/run/frame.png', 'node_modules/x/y.md'];
		filesChanged = disposables.add(new Emitter<FileChangesEvent>());
		refusals = new Map();
		refusalsAsked = [];
		notified = [];
		adds = [];
		undoElements = [];
		picks = [];
		pickPath = undefined;
		relinks = [];
		rebuilds = [];
		confirmations = [];
		confirmRebuild = true;
		const instantiationService = disposables.add(new TestInstantiationService());
		const result: IBaseHalfReferenceEditResult = { stores: [], changed: true };
		instantiationService.stub(IBaseHalfReferenceEditService, {
			add: async (target: IBaseHalfWorkspaceResource, value: string, _options: IBaseHalfReferenceEditOptions) => {
				adds.push({ node: target.relativePath, entry: value });
				return result;
			},
			rebuild: async (target: IBaseHalfWorkspaceResource, _options: IBaseHalfReferenceEditOptions) => {
				rebuilds.push(target.relativePath);
				return result;
			},
			pushUndoElement: (_result: IBaseHalfReferenceEditResult, options: Omit<IBaseHalfReferenceUndoElementOptions, 'stores'>) => {
				undoElements.push(options);
				return undefined;
			}
		});
		instantiationService.stub(IDialogService, {
			confirm: async (confirmation: IConfirmation) => {
				confirmations.push({ message: confirmation.message, detail: confirmation.detail, primaryButton: confirmation.primaryButton });
				return { confirmed: confirmRebuild };
			}
		});
		// A draft is a node too: the index knows it, file search does not.
		instantiationService.stub(IBaseHalfReferenceIndexService, {
			getDrafts: () => ['shots/next.mp4']
		});
		instantiationService.stub(IBaseHalfReferenceRefactorService, {
			relinkEverywhere: async (_folder: URI, from: string, to: string, options?: IBaseHalfRelinkEverywhereOptions) => {
				relinks.push({ from, to, undo: (options?.undoResources ?? []).map(resource => resource.path) });
				return true;
			}
		});
		instantiationService.stub(IBaseHalfBadgeMirrorService, {
			listBadges: async () => ({ badges: new Map([['a/overview.md', { path: 'a/overview.md', kind: 'file' as const, description: 'The big picture' }]]), problems: [] })
		});
		instantiationService.stub(IBaseHalfCanvasMirrorService, {
			canvasResource: folder => URI.joinPath(folder.workspaceFolder, '.bh', 'mirror', ...(folder.relativePath ? folder.relativePath.split('/') : []), 'canvas.yaml')
		});
		instantiationService.stub(IBaseHalfCanvasNavigationService, {});
		instantiationService.stub(IQuickInputService, {
			pick: (async (items: Promise<readonly IQuickPickItem[]> | readonly IQuickPickItem[]) => {
				const resolved = await items;
				picks.push(resolved.map(item => item.description ?? item.label));
				return resolved.find(item => item.description === pickPath);
			}) as unknown as IQuickInputService['pick']
		});
		const notificationService = new TestNotificationService();
		notificationService.prompt = (_severity, message) => {
			notified.push(message);
			return undefined!;
		};
		instantiationService.stub(INotificationService, notificationService);
		// A generation card says which changes of its inputs it refuses (D67).
		instantiationService.stub(IBaseHalfGenerationCardActions, {
			inputRefusal: async (card: URI, change: IBaseHalfGenerationInputChange) => {
				refusalsAsked.push(`${card.path} ${change.add ?? ''}/${change.remove ?? ''}`);
				return refusals.get(card.path);
			}
		});
		instantiationService.stub(ISearchService, {
			fileSearch: async (_query: IFileQuery): Promise<ISearchComplete> => ({
				results: files.map(path => ({ resource: URI.joinPath(workspace, ...path.split('/')) })),
				messages: []
			})
		});
		// What Search leaves out by default.
		instantiationService.stub(IConfigurationService, new TestConfigurationService({ search: { exclude: { '**/node_modules': true } } }));
		instantiationService.stub(IFileService, { onDidFilesChange: filesChanged.event });
		instantiationService.stub(IEditorService, {});
		instantiationService.stub(IUriIdentityService, { extUri });
		instantiationService.stub(IWorkspaceContextService, {});
		instantiationService.stub(ILogService, new NullLogService());
		actions = disposables.add(instantiationService.createInstance(BaseHalfUpstreamActions));
	});

	function render(target: IBaseHalfUpstreamActionNode, upstream: IBaseHalfUpstreamView | undefined, downstream: readonly IBaseHalfIndexedDownstream[] = [], indexState: 'building' | 'ready' | 'partial' = 'ready'): HTMLElement {
		const container = mainWindow.document.createElement('div');
		const store = disposables.add(new DisposableStore());
		actions.renderConnections(container, {
			node: target,
			upstream,
			downstream,
			indexState,
			context: {},
			addListener: disposable => store.add(disposable),
			openNode: () => { },
			refresh: () => { }
		});
		return container;
	}

	function describe(container: HTMLElement): unknown {
		return [...container.querySelectorAll<HTMLElement>('.basehalf-canvas-card-badge-section')].map(section => ({
			title: section.querySelector('.basehalf-canvas-card-badge-section-title')?.textContent,
			text: [...section.querySelectorAll<HTMLElement>('.basehalf-canvas-card-badge-helper, .basehalf-canvas-card-badge-empty')].map(element => element.textContent),
			rows: [...section.querySelectorAll<HTMLElement>('.basehalf-canvas-card-badge-row, .basehalf-canvas-card-badge-issue-row')].map(row => ({
				status: row.getAttribute('data-upstream-status') ?? row.getAttribute('data-upstream-issue') ?? 'downstream',
				label: row.querySelector('.basehalf-canvas-card-badge-link, .basehalf-canvas-card-badge-entry-text')?.textContent ?? row.querySelector('.basehalf-canvas-card-badge-issue-message')?.textContent,
				role: row.querySelector('.basehalf-canvas-card-badge-role')?.textContent,
				remove: row.querySelector<HTMLButtonElement>('.basehalf-canvas-card-badge-remove') ? {
					disabled: row.querySelector<HTMLButtonElement>('.basehalf-canvas-card-badge-remove')!.disabled,
					// The workbench's hover names the button, never the system's tooltip.
					hover: row.querySelector<HTMLButtonElement>('.basehalf-canvas-card-badge-remove')!.hasAttribute('title')
						? 'the system\'s tooltip'
						: row.querySelector<HTMLButtonElement>('.basehalf-canvas-card-badge-remove')!.getAttribute('data-basehalf-hover')
				} : undefined,
				actions: [...row.querySelectorAll<HTMLButtonElement>('.basehalf-canvas-card-badge-issue-action')].map(button => button.textContent)
			})),
			add: section.querySelector('.basehalf-canvas-card-add-reference, .basehalf-canvas-card-add-downstream')?.textContent
		}));
	}

	test('renders Upstream rows with issue actions at their list position and Downstream rows with their remove tooltip', () => {
		const target = node('a/b/note.md');
		const container = render(target, view(target, [
			entry(0, 'a/overview.md', 'valid'),
			entry(1, 'gone.md', 'dangling'),
			entry(2, '../overview.md', 'invalid', { workspacePath: 'a/overview.md' })
		]), [{ node: node('a/b/summary.md'), storeKind: 'markdown', entryIndex: 0 }]);

		assert.deepStrictEqual(describe(container), [
			{
				title: 'Upstream',
				text: ['Context that flows into this card. Saved inside this file, so agents reading it see it too.'],
				rows: [
					{ status: 'valid', label: 'overview', role: undefined, remove: { disabled: false, hover: 'Remove a/overview.md from upstream' }, actions: [] },
					{ status: 'dangling', label: 'gone.md', role: undefined, remove: undefined, actions: ['Relink…', 'Relink Everywhere…', 'Remove'] },
					{ status: 'invalid', label: '../overview.md', role: undefined, remove: undefined, actions: ['Use a/overview.md', 'Remove'] }
				],
				add: '+ Add Upstream'
			},
			{
				title: 'Downstream',
				text: [],
				rows: [{ status: 'downstream', label: 'summary', role: undefined, remove: { disabled: false, hover: 'Remove from the upstream of a/b/summary.md' }, actions: [] }],
				add: '+ Add Downstream'
			}
		]);
	});

	test('Relink to … comes, names another file, and goes as the files of the folder change, and the keyboard stays where it is', () => runWithFakedTimers({}, async () => {
		const target = node('a/b/note.md');
		const container = render(target, view(target, [entry(0, 'gone.md', 'dangling')]));
		mainWindow.document.body.append(container);
		disposables.add(toDisposable(() => container.remove()));
		const button = (id: string) => container.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`);
		const shown = async (...paths: string[]) => {
			files = paths;
			filesChanged.fire(new FileChangesEvent([{ type: FileChangeType.ADDED, resource: URI.joinPath(workspace, 'a', 'b') }], false));
			await timeout(300);
			return [...container.querySelectorAll('.basehalf-canvas-card-badge-issue-action')].map(element => element.textContent);
		};
		const always = ['Relink…', 'Relink Everywhere…', 'Remove'];

		assert.deepStrictEqual(await shown('a/b/note.md'), always);
		button('badge-upstream-relink')!.focus();
		assert.deepStrictEqual(await shown('a/b/note.md', 'old/gone.md'), ['Relink to old/gone.md', ...always]);
		assert.strictEqual(mainWindow.document.activeElement, button('badge-upstream-relink'));

		const suggested = button('badge-upstream-relink-to')!;
		suggested.focus();
		assert.deepStrictEqual(await shown('a/b/note.md', 'new/gone.md'), ['Relink to new/gone.md', ...always]);
		assert.strictEqual(mainWindow.document.activeElement, suggested);

		// Two files have the name: which one it is, BaseHalf cannot tell.
		assert.deepStrictEqual(await shown('a/b/note.md', 'new/gone.md', 'old/gone.md'), always);
		assert.strictEqual(mainWindow.document.activeElement, button('badge-upstream-relink'));
	}));

	test('shows empty states, the sidecar helper, and Loading… while the index builds', () => {
		const folder = node('sources', 'folder');
		assert.deepStrictEqual(describe(render(folder, view(folder, [], { storeKind: 'sidecar' }), [], 'building')), [
			{
				title: 'Upstream',
				text: [
					'Context that flows into this card. BaseHalf keeps this list for this folder.',
					'Nothing flows into this card yet. Add upstream, or drag a connection into it on the canvas.'
				],
				rows: [],
				add: '+ Add Upstream'
			},
			{ title: 'Downstream', text: ['Loading…'], rows: [], add: '+ Add Downstream' }
		]);
		const note = node('note.md');
		assert.deepStrictEqual((describe(render(note, view(note, []))) as { text: string[] }[])[1].text, ['Nothing draws on this card yet.']);
	});

	test('every node can be downstream: a file under outputs and a generated file are editable, and their entries are removable', () => {
		const output = node('outputs/run/frame.png');
		assert.deepStrictEqual((describe(render(output, view(output, [entry(0, 'a/overview.md', 'valid')], { storeKind: 'sidecar' }))) as unknown[])[0], {
			title: 'Upstream',
			text: ['Context that flows into this card. BaseHalf keeps this list for this file.'],
			rows: [{ status: 'valid', label: 'overview', role: undefined, remove: { disabled: false, hover: 'Remove a/overview.md from upstream' }, actions: [] }],
			add: '+ Add Upstream'
		});

		const video = node('shots/video.mp4');
		const rows = (describe(render(video, view(video, [
			entry(0, 'a/overview.md', 'valid'),
			entry(1, 'sources/book.pdf', 'valid'),
			entry(2, 'old.png', 'dangling')
		], { storeKind: 'sidecar' }))) as { rows: unknown[] }[])[0].rows;
		assert.deepStrictEqual(rows, [
			{ status: 'valid', label: 'overview', role: undefined, remove: { disabled: false, hover: 'Remove a/overview.md from upstream' }, actions: [] },
			{ status: 'valid', label: 'book.pdf', role: undefined, remove: { disabled: false, hover: 'Remove sources/book.pdf from upstream' }, actions: [] },
			{ status: 'dangling', label: 'old.png', role: undefined, remove: undefined, actions: ['Relink…', 'Relink Everywhere…', 'Remove'] }
		]);

		// Every downstream row has its ×, a file under outputs and a draft included.
		const source = node('a/overview.md');
		const downstreamRows = (describe(render(source, view(source, []), [
			{ node: node('a/b/summary.md'), storeKind: 'markdown', entryIndex: 0 },
			{ node: node('outputs/run/copy.md'), storeKind: 'markdown', entryIndex: 0 },
			{ node: node('shots/next.mp4'), storeKind: 'sidecar', entryIndex: 0 }
		])) as { rows: { label: string; remove: unknown }[] }[])[1].rows.map(row => [row.label, !!row.remove]);
		assert.deepStrictEqual(downstreamRows, [['summary', true], ['copy', true], ['next.mp4', true]]);
	});

	test('offers Rebuild List exactly on a list BaseHalf can rebuild, and rebuilds only after the user confirms', async () => {
		const issueRows = (target: IBaseHalfUpstreamActionNode, extra: Partial<IBaseHalfUpstreamView>) => (describe(render(target, view(target, [], { readable: false, writable: false, storeIssue: true, issueCount: 1, ...extra }))) as { rows: { status: string; actions: string[] }[]; add: string | undefined }[])[0]
			.rows.map(row => [row.status, row.actions]);
		assert.deepStrictEqual({
			mergedNote: issueRows(node('merged.md'), { problem: 'duplicateKey' }),
			// A note whose list BaseHalf keeps, with connections still written in its unrecognized top block.
			blockEntries: issueRows(node('quote.md'), { storeKind: 'sidecar', readable: true, writable: true, problem: 'frontmatterRejected' }),
			foreignNote: issueRows(node('feed.md'), { problem: 'foreignValue' }),
			sidecar: issueRows(node('sources/book.pdf'), { storeKind: 'sidecar', problem: 'mappingValue' }),
			// Not BaseHalf's to edit, and a file the disk refuses: the reason,
			// and no action. A file under outputs is a file like any other.
			toml: issueRows(node('toml.md'), { problem: 'tomlFrontmatter' }),
			readError: issueRows(node('sources/locked.pdf'), { storeKind: 'sidecar', readError: 'permission denied' }),
			output: issueRows(node('outputs/run/frame.png'), { storeKind: 'sidecar', problem: 'mappingValue' })
		}, {
			mergedNote: [['store', ['Rebuild List']]],
			blockEntries: [['store', ['Rebuild List']]],
			foreignNote: [['store', ['Rebuild List']]],
			sidecar: [['store', ['Rebuild List']]],
			toml: [['store', []]],
			readError: [['store', []]],
			output: [['store', ['Rebuild List']]]
		});

		let refreshed = 0;
		const context = { onDidChange: () => refreshed++ };
		confirmRebuild = false;
		const cancelled = await actions.rebuildList(node('merged.md'), context);
		confirmRebuild = true;
		const rebuilt = await actions.rebuildList(node('merged.md'), context);
		// Carrying entries over from a note's top block changes nothing in the note.
		await actions.rebuildList(node('quote.md'), {}, true);
		assert.deepStrictEqual({ cancelled, rebuilt, rebuilds, refreshed, confirmations, undo: undoElements.length }, {
			cancelled: false,
			rebuilt: true,
			rebuilds: ['merged.md', 'quote.md'],
			refreshed: 1,
			confirmations: [
				...new Array(2).fill({
					message: 'Rebuild the upstream list of merged.md?',
					detail: 'BaseHalf will write the list again in a form it can use. It keeps the connections it can read. Anything else in the list is removed.',
					primaryButton: 'Rebuild List'
				}),
				{
					message: 'Rebuild the upstream list of quote.md?',
					detail: 'BaseHalf will keep the connections it can read from this note for you. The note itself is not changed.',
					primaryButton: 'Rebuild List'
				}
			],
			// The note's own undo stack owns the change.
			undo: 0
		});
	});

	test('Add Upstream picks any node of the workspace folder and writes the downstream note', async () => {
		const target = node('a/b/note.md');
		pickPath = 'sources/book.pdf';
		const changed = await actions.addUpstream(target, view(target, []), { canvasCardPaths: ['a/b/note.md'] });

		assert.deepStrictEqual({ changed, picks, adds, undo: undoElements.map(element => ({ label: element.label, resources: element.resources.map(resource => resource.path), source: element.source === BASEHALF_CANVAS_UNDO_REDO_SOURCE })) }, {
			changed: true,
			// The node itself is left out; the nearest folders come first; skipped
			// folders never appear; a draft is a node like a file.
			picks: [['a/b', 'a', 'a/overview.md', 'outputs', 'shots', 'sources', 'outputs/run', 'outputs/run/frame.png', 'shots/next.mp4', 'sources/book.pdf']],
			adds: [{ node: 'a/b/note.md', entry: 'sources/book.pdf' }],
			undo: [{ label: 'Add upstream', resources: ['/work/.bh/mirror/a/b/canvas.yaml'], source: true }]
		});
	});

	test('Relink Everywhere picks the new path and replaces the dangling path through the refactor service', async () => {
		const target = node('a/b/note.md');
		pickPath = 'a/overview.md';
		const changed = await actions.relinkEverywhere(target, { path: 'old/overview.md' }, {});
		pickPath = undefined;
		const cancelled = await actions.relinkEverywhere(target, { path: 'old/overview.md' }, { undoResources: [URI.file('/work/.bh/mirror/canvas.yaml')] });

		assert.deepStrictEqual({ changed, cancelled, relinks, picked: picks[0].includes('a/overview.md') }, {
			changed: true,
			cancelled: false,
			relinks: [{ from: 'old/overview.md', to: 'a/overview.md', undo: ['/work/.bh/mirror/a/b/canvas.yaml'] }],
			picked: true
		});
	});

	test('Add Downstream offers every node, a draft and a file under outputs included, and writes the other node\'s store', async () => {
		const source = node('sources/book.pdf');
		pickPath = 'shots/next.mp4';
		await actions.addDownstream(source, [], {});

		assert.deepStrictEqual({ picks, adds }, {
			picks: [['sources', 'a', 'outputs', 'shots', 'a/b', 'a/b/note.md', 'a/overview.md', 'outputs/run', 'outputs/run/frame.png', 'shots/next.mp4']],
			adds: [{ node: 'shots/next.mp4', entry: 'sources/book.pdf' }]
		});
	});

	test('a generation card that refuses a change of its inputs says why before anything is picked or written (D67)', async () => {
		const made = 'video.mp4 was made from these inputs. To change them, make a new version.';
		refusals.set('/work/shots/video.mp4', made);
		const video = node('shots/video.mp4');
		pickPath = 'sources/book.pdf';
		const results = [
			await actions.addUpstream(video, view(video, []), {}),
			await actions.removeEntry(video, { index: 0, text: 'a/overview.md' }, {}),
			await actions.relinkEntry(video, view(video, []), { index: 0, text: 'old.png' }, {}, 'sources/book.pdf'),
			// From the other end: this node is listed in the video's store.
			await actions.removeDownstream(node('a/overview.md'), video, {})
		];
		assert.deepStrictEqual({ results, picks, adds, undo: undoElements.length, notified, refusalsAsked }, {
			results: [false, false, false, false],
			picks: [],
			adds: [],
			undo: 0,
			notified: [made, made, made, made],
			refusalsAsked: ['/work/shots/video.mp4 /', '/work/shots/video.mp4 /a/overview.md', '/work/shots/video.mp4 /', '/work/shots/video.mp4 /a/overview.md']
		});

		// A draft refuses only an input its model cannot use, once it is picked.
		refusals.set('/work/shots/next.mp4', 'An image or video card cannot use book.pdf.');
		pickPath = 'shots/next.mp4';
		const added = await actions.addDownstream(node('sources/book.pdf'), [], {});
		assert.deepStrictEqual({ added, picks: picks.length, adds, last: notified.at(-1), asked: refusalsAsked.at(-1) }, {
			added: false,
			picks: 1,
			adds: [],
			last: 'An image or video card cannot use book.pdf.',
			asked: '/work/shots/next.mp4 sources/book.pdf/'
		});
	});
});
