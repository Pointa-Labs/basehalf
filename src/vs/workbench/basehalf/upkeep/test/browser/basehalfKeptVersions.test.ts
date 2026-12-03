/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import * as assert from 'assert';
import * as sinon from 'sinon';
import { timeout } from '../../../../../base/common/async.js';
import { VSBuffer } from '../../../../../base/common/buffer.js';
import { DisposableStore } from '../../../../../base/common/lifecycle.js';
import { Schemas } from '../../../../../base/common/network.js';
import { joinPath } from '../../../../../base/common/resources.js';
import { URI } from '../../../../../base/common/uri.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { IBaseHalfFileTimesService } from '../../../../../platform/basehalfFiles/common/basehalfFileTimes.js';
import { TestConfigurationService } from '../../../../../platform/configuration/test/common/testConfigurationService.js';
import { TestDialogService } from '../../../../../platform/dialogs/test/common/testDialogService.js';
import { FileService } from '../../../../../platform/files/common/fileService.js';
import { createFileSystemProviderError, FileOperation, FileSystemProviderCapabilities, FileSystemProviderErrorCode, FileType, IFileDeleteOptions, IFileOverwriteOptions, IFileService, IFileWriteOptions, IStat } from '../../../../../platform/files/common/files.js';
import { InMemoryFileSystemProvider } from '../../../../../platform/files/common/inMemoryFilesystemProvider.js';
import { NullLogService } from '../../../../../platform/log/common/log.js';
import { TestNotificationService } from '../../../../../platform/notification/test/common/testNotificationService.js';
import { UndoRedoService } from '../../../../../platform/undoRedo/common/undoRedoService.js';
import { testWorkspace } from '../../../../../platform/workspace/test/common/testWorkspace.js';
import { WorkingCopyService } from '../../../../services/workingCopy/common/workingCopyService.js';
import { TestContextService, TestLifecycleService } from '../../../../test/common/workbenchTestServices.js';
import { BASEHALF_CANVAS_UNDO_REDO_SOURCE } from '../../../canvas/common/basehalfCanvasEditing.js';
import { BaseHalfCanvasMirrorService } from '../../../canvas/common/basehalfCanvasMirror.js';
import { baseHalfNoMovedItems } from '../../../references/test/browser/basehalfReferenceTestFixtures.js';
import { BaseHalfKeptVersionsService } from '../../browser/basehalfKeptVersions.js';
import { IBaseHalfMovedItemsService } from '../../common/basehalfMovedItemsService.js';
import { BaseHalfWorkspaceMutationCoordinator } from '../../../workspace/common/basehalfWorkspaceMutation.js';

const folder = URI.file('/work');

/**
 * A disk with a Trash: what goes there is listed, and leaves the disk. It can
 * also look, after each operation that changes it, whether a file is at its
 * path, and fail the next rename onto a path, before or after doing it.
 */
class TrashingFileSystemProvider extends InMemoryFileSystemProvider {
	readonly trashed: string[] = [];
	/** The file looked for, and each operation after which it was not at its path. */
	watched: URI | undefined;
	readonly gone: string[] = [];
	looked = 0;
	/** The next rename onto this path fails: before it is done, or after. */
	failRename: { readonly to: URI; readonly done: boolean } | undefined;
	/** The folders that cannot be listed now, and the items that cannot be looked at. */
	unreadable: { readonly folder?: RegExp; readonly item?: RegExp } = {};
	/** The moves that do not happen now, by where they start, and those that fail once they are made, by where they end. */
	failing: { readonly from?: RegExp; readonly madeTo?: RegExp } = {};
	/** Runs once, while an item is on its way to the Trash. */
	duringTrash: (() => Promise<void>) | undefined;

	override get capabilities(): FileSystemProviderCapabilities {
		return super.capabilities | FileSystemProviderCapabilities.Trash;
	}

	override async delete(resource: URI, opts: IFileDeleteOptions): Promise<void> {
		if (opts.useTrash) {
			this.trashed.push(resource.path.slice(folder.path.length + 1));
			const during = this.duringTrash;
			this.duringTrash = undefined;
			await during?.();
		}
		await super.delete(resource, { ...opts, useTrash: false });
		await this.look(`delete ${resource.path}`);
	}

	override async rename(from: URI, to: URI, opts: IFileOverwriteOptions): Promise<void> {
		if (this.failing.from?.test(from.path)) {
			throw createFileSystemProviderError('input/output error', FileSystemProviderErrorCode.Unknown);
		}
		const failure = this.failRename?.to.path === to.path ? this.failRename : undefined;
		if (failure) {
			this.failRename = undefined;
			if (failure.done) {
				await super.rename(from, to, opts);
			}
			throw new Error('The disk said no.');
		}
		await super.rename(from, to, opts);
		await this.look(`rename ${from.path} -> ${to.path}`);
		if (this.failing.madeTo?.test(to.path)) {
			throw createFileSystemProviderError('input/output error', FileSystemProviderErrorCode.Unknown);
		}
	}

	override async writeFile(resource: URI, content: Uint8Array, opts: IFileWriteOptions): Promise<void> {
		await super.writeFile(resource, content, opts);
		await this.look(`write ${resource.path}`);
	}

	private async look(operation: string): Promise<void> {
		if (!this.watched) {
			return;
		}
		this.looked++;
		if (!await this.stat(this.watched).then(() => true, () => false)) {
			this.gone.push(operation);
		}
	}

	override async readdir(resource: URI): Promise<[string, FileType][]> {
		if (this.unreadable.folder?.test(resource.path)) {
			throw createFileSystemProviderError('too many open files', FileSystemProviderErrorCode.Unknown);
		}
		return super.readdir(resource);
	}

	override async stat(resource: URI): Promise<IStat> {
		if (this.unreadable.item?.test(resource.path)) {
			throw createFileSystemProviderError('input/output error', FileSystemProviderErrorCode.Unknown);
		}
		return super.stat(resource);
	}
}

/** A layout as BaseHalf writes it, with a row of the user's for each card. */
const layout = (path: string, cards: readonly { readonly path: string; readonly kind: 'file' | 'folder'; readonly x: number }[], edges: readonly (readonly [string, string])[] = []) => [
	`path: "${path}"`,
	...(cards.length ? ['cards:', ...cards.flatMap(card => [`  - path: "${card.path}"`, `    kind: ${card.kind}`, `    x: ${card.x}`, '    y: 20', '    width: 300', '    height: 220'])] : ['cards: []']),
	...(edges.length ? ['edges:', ...edges.flatMap(([from, to]) => [`  - from: "${from}"`, '    from_anchor: east', `    to: "${to}"`, '    to_anchor: west'])] : ['edges: []']),
	''
].join('\n');

suite('BaseHalfKeptVersions', () => {
	const disposables = ensureNoDisposablesAreLeakedInTestSuite();

	async function open(files: Record<string, string | VSBuffer>, options: { readonly trash?: boolean } = {}) {
		const store = disposables.add(new DisposableStore());
		const fileService = store.add(new FileService(new NullLogService()));
		const provider = store.add(new TrashingFileSystemProvider());
		store.add(fileService.registerProvider(Schemas.file, provider));
		await fileService.createFolder(folder);
		for (const [path, content] of Object.entries(files)) {
			await fileService.writeFile(resource(path), typeof content === 'string' ? VSBuffer.fromString(content) : content);
		}
		const notifications: string[] = [];
		const notificationService = new class extends TestNotificationService {
			override info(message: string): ReturnType<TestNotificationService['info']> {
				notifications.push(message);
				return super.info(message);
			}
		};
		const deletes: string[] = [];
		const movedItems: IBaseHalfMovedItemsService = { ...baseHalfNoMovedItems, acceptWorkbenchDelete: (_workspaceFolder, path) => deletes.push(path) };
		const undoRedoService = new UndoRedoService(new TestDialogService(), notificationService);
		const lifecycleService = store.add(new TestLifecycleService());
		const coordinator = new BaseHalfWorkspaceMutationCoordinator();
		const mirror = store.add(new BaseHalfCanvasMirrorService(fileService, coordinator));
		// The files that were given the time of now, by path; the disk here has no times to set.
		const touched: string[] = [];
		const fileTimesService: IBaseHalfFileTimesService = {
			_serviceBrand: undefined,
			touch: async resources => {
				touched.push(...resources.map(resource => resource.path.slice(folder.path.length + 1)));
			}
		};
		const openWindow = () => store.add(new BaseHalfKeptVersionsService(
			fileService,
			fileTimesService,
			new TestContextService(testWorkspace(folder)),
			store.add(new WorkingCopyService()),
			coordinator,
			mirror,
			movedItems,
			undoRedoService,
			notificationService,
			new TestConfigurationService({ files: { enableTrash: options.trash ?? true } }),
			lifecycleService,
			new NullLogService()
		));
		const service = openWindow();
		return {
			fileService,
			provider,
			service,
			openWindow,
			notifications,
			deletes,
			touched,
			lifecycleService,
			undo: () => undoRedoService.undo(BASEHALF_CANVAS_UNDO_REDO_SOURCE),
			redo: () => undoRedoService.redo(BASEHALF_CANVAS_UNDO_REDO_SOURCE),
			files: () => tree(fileService),
			/** The workspace as the user and BaseHalf see it: the kept versions and BaseHalf's own ignore file left out. */
			shown: async () => Object.fromEntries(Object.entries(await tree(fileService)).filter(([path]) => !path.startsWith('.bh/cache/') && path !== '.bh/.gitignore')),
			/** The rows and anchor rows of the root canvas, in the order of their paths: the order of the file's lines is not shown anywhere. */
			rows: async () => {
				const canvas = await mirror.readCanvas({ resource: folder, workspaceFolder: folder, relativePath: '', source: 'api' });
				return { cards: [...canvas?.cards ?? []].sort((left, right) => left.path.localeCompare(right.path)), edges: canvas?.edges ?? [] };
			}
		};
	}

	const resource = (path: string) => joinPath(folder, ...path.split('/'));

	/** Every file of the workspace folder with its text, or its size when it is large. */
	async function tree(fileService: IFileService): Promise<Record<string, string>> {
		const out: Record<string, string> = {};
		const stack = [folder];
		while (stack.length) {
			const stat = await fileService.resolve(stack.pop()!).catch(() => undefined);
			for (const child of stat?.children ?? []) {
				if (child.isDirectory) {
					stack.push(child.resource);
				} else {
					const value = (await fileService.readFile(child.resource)).value;
					out[child.resource.path.slice(folder.path.length + 1)] = value.byteLength > 1000 ? `${value.byteLength} bytes` : value.toString();
				}
			}
		}
		return out;
	}

	const workspace = {
		'keep.md': '# Keep\n\nA note with words of its own.\n',
		'big.bin': VSBuffer.alloc(6_000_000),
		'box/a.md': '# A\n',
		'box/b.md': '# B\n',
		'.bh/mirror/keep.md/badge.yaml': 'path: "keep.md"\nkind: file\ndescription: "A description"\n',
		'.bh/mirror/keep.md/appearance.yaml': 'background: cyan\n',
		'.bh/mirror/box/canvas.yaml': layout('box', [{ path: 'box/a.md', kind: 'file', x: 40 }, { path: 'box/b.md', kind: 'file', x: 380 }]),
		'.bh/mirror/canvas.yaml': layout('', [{ path: 'keep.md', kind: 'file', x: 40 }, { path: 'big.bin', kind: 'file', x: 380 }, { path: 'box', kind: 'folder', x: 720 }, { path: 'other.md', kind: 'file', x: 1060 }], [['keep.md', 'other.md']]),
		'other.md': '# Other\n'
	};

	test('deletes a note, a large file, and a folder with what it holds, and one undo brings each back whole, with its card information and its place', async () => {
		const harness = await open(workspace);
		const before = await harness.shown();
		const rowsBefore = await harness.rows();
		const shownApartFromRows = async () => Object.fromEntries(Object.entries(await harness.shown()).filter(([path]) => path !== '.bh/mirror/canvas.yaml'));
		const withoutRows = Object.fromEntries(Object.entries(before).filter(([path]) => path !== '.bh/mirror/canvas.yaml'));

		await harness.service.deleteItems([resource('keep.md'), resource('big.bin'), resource('box'), resource('box/a.md')], { label: 'Delete 3 items' });
		assert.deepStrictEqual(await harness.shown(), {
			'other.md': '# Other\n',
			'.bh/mirror/canvas.yaml': layout('', [{ path: 'other.md', kind: 'file', x: 1060 }])
		});
		// What is inside a deleted folder goes with it, and is no item of its own.
		assert.deepStrictEqual(harness.deletes, ['keep.md', 'big.bin', 'box']);

		await harness.undo();
		assert.deepStrictEqual({ shown: await shownApartFromRows(), rows: await harness.rows() }, { shown: withoutRows, rows: rowsBefore });
		await harness.redo();
		assert.deepStrictEqual(Object.keys(await harness.shown()).sort(), ['.bh/mirror/canvas.yaml', 'other.md']);
		await harness.undo();
		assert.deepStrictEqual({ shown: await shownApartFromRows(), rows: await harness.rows() }, { shown: withoutRows, rows: rowsBefore });
		// Nothing of the step is left in the kept versions but the window's mark.
		assert.deepStrictEqual(Object.keys(await harness.files()).filter(path => path.startsWith('.bh/cache/kept/')).map(path => path.replace(/kept\/[^/]+\//, 'kept/<window>/')), ['.bh/cache/kept/<window>/owner.json']);
	});

	test('undo of what the canvas made keeps it with what was put into it since, and redo brings it back at its place', async () => {
		const harness = await open({ '.bh/mirror/canvas.yaml': layout('', [{ path: 'untitled folder', kind: 'folder', x: 40 }]) });
		await harness.fileService.createFolder(resource('untitled folder'));
		harness.service.recordMade([resource('untitled folder')], { label: 'Create Folder untitled folder' });
		await harness.fileService.writeFile(resource('untitled folder/inside.md'), VSBuffer.fromString('# Inside\n'));
		const made = await harness.shown();

		await harness.undo();
		assert.deepStrictEqual(await harness.shown(), { '.bh/mirror/canvas.yaml': layout('', []) });
		await harness.redo();
		assert.deepStrictEqual(await harness.shown(), made);
	});

	test('does not replace an item that took the path of a deleted one, says why, and is done with', async () => {
		const harness = await open({ 'keep.md': '# Keep\n' });
		await harness.service.deleteItems([resource('keep.md')], { label: 'Delete keep.md' });
		await harness.fileService.writeFile(resource('keep.md'), VSBuffer.fromString('# A new note\n'));

		await harness.undo();
		assert.deepStrictEqual({ shown: await harness.shown(), notifications: harness.notifications }, {
			shown: { 'keep.md': '# A new note\n' },
			notifications: ['\'keep.md\' is there again. Undo did not replace it.']
		});
		await harness.redo();
		assert.deepStrictEqual(await harness.shown(), { 'keep.md': '# A new note\n' });
	});

	test('does not put an item back where a draft took its path, says why, and loses nothing of either', async () => {
		const harness = await open({ 'image.png': 'the picture', '.bh/mirror/image.png/made.yaml': 'id: "a"\n', '.bh/mirror/image.png/comments.yaml': 'comments' });
		await harness.service.deleteItems([resource('image.png')], { label: 'Delete image.png' });
		await harness.fileService.writeFile(resource('.bh/mirror/image.png/generation.yaml'), VSBuffer.fromString('prompt: "another"\n'));

		await harness.undo();
		const files = await harness.files();
		assert.deepStrictEqual({
			shown: await harness.shown(),
			notifications: harness.notifications,
			kept: Object.entries(files).filter(([path]) => /\/kept\/[^/]+\/[^/]+\/(?:item|mirror)\//.test(path)).map(([path, content]) => [path.replace(/^.*\/kept\/[^/]+\/[^/]+\//, ''), content]).sort()
		}, {
			shown: { '.bh/mirror/image.png/generation.yaml': 'prompt: "another"\n' },
			notifications: ['\'image.png\' is there again. Undo did not replace it.'],
			kept: [['item/image.png', 'the picture'], ['mirror/comments.yaml', 'comments'], ['mirror/made.yaml', 'id: "a"\n']]
		});
	});

	test('undo brings back the card information also where something is in its folder by then, and what is in the place of one of its files gives way', async () => {
		const large = 'x'.repeat(16 * 1024 * 1024 + 1);
		const harness = await open({
			'box/a.md': '# A\n',
			'box/shot.mp4': 'the edited video',
			'.bh/mirror/box/canvas.yaml': layout('box', [{ path: 'box/a.md', kind: 'file', x: 40 }]),
			'.bh/mirror/box/comments.yaml': 'comments of the folder',
			'.bh/mirror/box/a.md/comments.yaml': 'comments of a',
			'.bh/mirror/box/a.md/appearance.yaml': 'background: cyan\n',
			'.bh/mirror/box/a.md/later.bin': 'of a',
			'.bh/mirror/box/shot.mp4/edit.yaml': 'the edit',
			'.bh/mirror/box/shot.mp4/original.mp4': 'the original'
		});
		await harness.service.deleteItems([resource('box')], { label: 'Delete box' });
		// A layout that was written late, card information that came with the project, that of a later item which is in the Trash, and an empty folder.
		const late: Record<string, string> = {
			'.bh/mirror/box/canvas.yaml': layout('box', []),
			'.bh/mirror/box/b.md/comments.yaml': 'comments of b',
			'.bh/mirror/box/a.md/comments.yaml': 'comments of a later a',
			'.bh/mirror/box/a.md/appearance.yaml': 'background: red\n',
			'.bh/mirror/box/a.md/upstream.yaml': 'upstream of a later a',
			'.bh/mirror/box/a.md/later.bin': large,
			'.bh/mirror/box/shot.mp4/edit.yaml': 'another edit',
			'.bh/mirror/box/shot.mp4/original.mp4': 'another original'
		};
		for (const [path, content] of Object.entries(late)) {
			await harness.fileService.writeFile(resource(path), VSBuffer.fromString(content));
		}
		await harness.fileService.createFolder(resource('.bh/mirror/box/a.md/more'));

		await harness.undo();
		const files = await harness.files();
		assert.deepStrictEqual({
			shown: await harness.shown(),
			recovered: Object.entries(files).filter(([path]) => path.startsWith('.bh/cache/recovered/')).map(([path, content]) => [path.replace(/\.[0-9a-f]{12}\./, '.<digest>.'), content]).sort(),
			trashed: [...harness.provider.trashed].sort(),
			notifications: harness.notifications
		}, {
			shown: {
				'box/a.md': '# A\n',
				'box/shot.mp4': 'the edited video',
				'.bh/mirror/box/canvas.yaml': layout('box', [{ path: 'box/a.md', kind: 'file', x: 40 }]),
				'.bh/mirror/box/comments.yaml': 'comments of the folder',
				'.bh/mirror/box/a.md/comments.yaml': 'comments of a',
				'.bh/mirror/box/a.md/appearance.yaml': 'background: cyan\n',
				'.bh/mirror/box/a.md/later.bin': 'of a',
				'.bh/mirror/box/a.md/upstream.yaml': 'upstream of a later a',
				'.bh/mirror/box/b.md/comments.yaml': 'comments of b',
				'.bh/mirror/box/shot.mp4/edit.yaml': 'the edit',
				'.bh/mirror/box/shot.mp4/original.mp4': 'the original'
			},
			recovered: [
				['.bh/cache/recovered/mirror/box/a.md/comments.<digest>.yaml', 'comments of a later a'],
				['.bh/cache/recovered/mirror/box/canvas.<digest>.yaml', layout('box', [])],
				['.bh/cache/recovered/mirror/box/shot.mp4/edit.<digest>.yaml', 'another edit']
			],
			trashed: ['.bh/mirror/box/a.md/later.bin', '.bh/mirror/box/shot.mp4/original.mp4'],
			notifications: []
		});
	});

	test('changes files in place as one step: undo puts the version before back, and redo the new one, each with the time of now', async () => {
		const harness = await open({ 'clip.mp4': 'the video', '.bh/mirror/clip.mp4/made.yaml': 'id: "a"\n' });
		await harness.fileService.writeFile(resource('.bh/cache/trim.mp4'), VSBuffer.fromString('the trimmed video'));

		await harness.service.replaceFiles([
			{ resource: resource('clip.mp4'), contents: resource('.bh/cache/trim.mp4') },
			{ resource: resource('.bh/mirror/clip.mp4/made.yaml'), contents: VSBuffer.fromString('id: "a"\ntrimmed: true\n') }
		], { label: 'Trim clip.mp4' });
		const changed = { 'clip.mp4': 'the trimmed video', '.bh/mirror/clip.mp4/made.yaml': 'id: "a"\ntrimmed: true\n' };
		assert.deepStrictEqual(await harness.shown(), changed);
		await harness.undo();
		assert.deepStrictEqual(await harness.shown(), { 'clip.mp4': 'the video', '.bh/mirror/clip.mp4/made.yaml': 'id: "a"\n' });
		await harness.redo();
		assert.deepStrictEqual(await harness.shown(), changed);
		// Each version that is moved into place is given the time of now, so that
		// the file watcher sees it; new bytes are written beside it and moved into place too.
		assert.deepStrictEqual(harness.touched, ['clip.mp4', '.bh/mirror/clip.mp4/made.yaml', 'clip.mp4', '.bh/mirror/clip.mp4/made.yaml', 'clip.mp4', '.bh/mirror/clip.mp4/made.yaml']);
	});

	test('creates and removes files in a step as it changes them: undo takes away what it created and puts back what it removed, and redo does it again (D84)', async () => {
		const harness = await open({ 'clip.mp4': 'the trimmed video', '.bh/mirror/clip.mp4/original.mp4': 'the video', '.bh/mirror/clip.mp4/edit.yaml': 'original: "original.mp4"\n' });
		const edited = await harness.shown();
		await harness.fileService.writeFile(resource('.bh/cache/edit/copy.mp4'), VSBuffer.fromString('the video'));
		await harness.service.replaceFiles([
			{ resource: resource('clip.mp4'), contents: resource('.bh/cache/edit/copy.mp4') },
			{ resource: resource('.bh/mirror/clip.mp4/original.mp4'), contents: null },
			{ resource: resource('.bh/mirror/clip.mp4/edit.yaml'), contents: null }
		], { label: 'Revert clip.mp4' });
		const reverted = await harness.shown();
		await harness.undo();
		const undone = await harness.shown();
		await harness.redo();
		const redone = await harness.shown();
		// A first edit creates the original and the record beside the file.
		await harness.fileService.writeFile(resource('.bh/cache/edit/trim.mp4'), VSBuffer.fromString('a new trim'));
		await harness.fileService.writeFile(resource('.bh/cache/edit/original.mp4'), VSBuffer.fromString('the video'));
		await harness.service.replaceFiles([
			{ resource: resource('clip.mp4'), contents: resource('.bh/cache/edit/trim.mp4') },
			{ resource: resource('.bh/mirror/clip.mp4/edit.yaml'), contents: VSBuffer.fromString('original: "original.mp4"\n') },
			{ resource: resource('.bh/mirror/clip.mp4/original.mp4'), contents: resource('.bh/cache/edit/original.mp4') }
		], { label: 'Edit clip.mp4' });
		const editedAgain = await harness.shown();
		await harness.undo();
		const undoneAgain = await harness.shown();
		await harness.redo();
		assert.deepStrictEqual({ reverted, undone, redone, editedAgain, undoneAgain, redoneAgain: await harness.shown() }, {
			reverted: { 'clip.mp4': 'the video' },
			undone: edited,
			redone: { 'clip.mp4': 'the video' },
			editedAgain: { 'clip.mp4': 'a new trim', '.bh/mirror/clip.mp4/original.mp4': 'the video', '.bh/mirror/clip.mp4/edit.yaml': 'original: "original.mp4"\n' },
			undoneAgain: { 'clip.mp4': 'the video' },
			redoneAgain: { 'clip.mp4': 'a new trim', '.bh/mirror/clip.mp4/original.mp4': 'the video', '.bh/mirror/clip.mp4/edit.yaml': 'original: "original.mp4"\n' }
		});
	});

	test('does not put a removed file back where another file is now, says why, changes nothing of the step, and refuses to remove a file that is not there (D84)', async () => {
		const harness = await open({ 'clip.mp4': 'the trimmed video', '.bh/mirror/clip.mp4/original.mp4': 'the video', '.bh/mirror/clip.mp4/edit.yaml': 'original: "original.mp4"\n' });
		await harness.fileService.writeFile(resource('.bh/cache/edit/copy.mp4'), VSBuffer.fromString('the video'));
		await harness.service.replaceFiles([
			{ resource: resource('clip.mp4'), contents: resource('.bh/cache/edit/copy.mp4') },
			{ resource: resource('.bh/mirror/clip.mp4/edit.yaml'), contents: null }
		], { label: 'Revert clip.mp4' });
		await harness.fileService.writeFile(resource('.bh/mirror/clip.mp4/edit.yaml'), VSBuffer.fromString('original: "original.mp4"\nmute: true\n'));
		await harness.undo();
		const refused = await harness.service.replaceFiles([{ resource: resource('gone.mp4'), contents: null }], { label: 'Revert gone.mp4' }).then(() => undefined, (error: Error) => error.message);
		assert.deepStrictEqual({ shown: await harness.shown(), notifications: harness.notifications, refused }, {
			shown: { 'clip.mp4': 'the video', '.bh/mirror/clip.mp4/original.mp4': 'the video', '.bh/mirror/clip.mp4/edit.yaml': 'original: "original.mp4"\nmute: true\n' },
			notifications: ['\'edit.yaml\' is there again. Undo did not replace it.'],
			refused: '\'gone.mp4\' is no file of this workspace.'
		});
	});

	test('tells the window a delete, a creation, or a write for each item of a step, and never a move into or out of the kept versions', async () => {
		const harness = await open({
			'keep.md': '# Keep\n',
			'box/a.md': '# A\n',
			'clip.mp4': 'the video',
			'.bh/mirror/keep.md/badge.yaml': 'path: "keep.md"\nkind: file\ndescription: "A description"\n'
		});
		await harness.fileService.writeFile(resource('.bh/cache/trim.mp4'), VSBuffer.fromString('the trimmed video'));
		const names = new Map([[FileOperation.CREATE, 'create'], [FileOperation.DELETE, 'delete'], [FileOperation.MOVE, 'move'], [FileOperation.COPY, 'copy'], [FileOperation.WRITE, 'write']]);
		const pathOf = (uri: URI) => uri.path.slice(folder.path.length + 1);
		const items = new Set(['keep.md', 'box', 'clip.mp4', 'original.mp4', '.bh/mirror/keep.md']);
		let told: string[] = [];
		const moves: string[] = [];
		disposables.add(harness.fileService.onDidRunOperation(e => {
			const paths = [pathOf(e.resource), ...(e.target ? [pathOf(e.target.resource)] : [])];
			if (e.operation === FileOperation.MOVE || e.operation === FileOperation.COPY) {
				moves.push(paths.join(' -> '));
			}
			if (items.has(paths[0])) {
				told.push(`${names.get(e.operation)} ${paths[0]}`);
			}
		}));
		const during = async (act: () => unknown) => {
			told = [];
			await act();
			return [...told].sort();
		};

		assert.deepStrictEqual({
			deleted: await during(() => harness.service.deleteItems([resource('keep.md'), resource('box')], { label: 'Delete 2 items' })),
			undone: await during(() => harness.undo()),
			redone: await during(() => harness.redo()),
			trimmed: await during(() => harness.service.replaceFiles([{ resource: resource('clip.mp4'), contents: resource('.bh/cache/trim.mp4') }], { label: 'Trim clip.mp4' })),
			trimUndone: await during(() => harness.undo()),
			trimRedone: await during(() => harness.redo()),
			created: await during(() => harness.service.replaceFiles([{ resource: resource('original.mp4'), contents: VSBuffer.fromString('the original') }], { label: 'Edit clip.mp4' })),
			createUndone: await during(() => harness.undo()),
			createRedone: await during(() => harness.redo()),
			removed: await during(() => harness.service.replaceFiles([{ resource: resource('original.mp4'), contents: null }], { label: 'Revert clip.mp4' })),
			removeUndone: await during(() => harness.undo()),
			removeRedone: await during(() => harness.redo()),
			moves
		}, {
			deleted: ['delete .bh/mirror/keep.md', 'delete box', 'delete keep.md'],
			undone: ['create .bh/mirror/keep.md', 'create box', 'create keep.md'],
			redone: ['delete .bh/mirror/keep.md', 'delete box', 'delete keep.md'],
			trimmed: ['write clip.mp4'],
			trimUndone: ['write clip.mp4'],
			trimRedone: ['write clip.mp4'],
			created: ['create original.mp4'],
			createUndone: ['delete original.mp4'],
			createRedone: ['create original.mp4'],
			removed: ['delete original.mp4'],
			removeUndone: ['create original.mp4'],
			removeRedone: ['delete original.mp4'],
			moves: []
		});
	});

	test('sends what it kept to the Trash from where each item was when the window closes, and leaves the card information that a delete to the Trash keeps', async () => {
		const harness = await open({
			'shot.mp4': 'the video',
			'.bh/mirror/shot.mp4/badge.yaml': 'path: "shot.mp4"\nkind: file\ndescription: "Shot"\n',
			'.bh/mirror/shot.mp4/upstream.yaml': 'upstream:\n  - brief.md\n',
			'.bh/mirror/shot.mp4/generation.yaml': 'prompt: "a shot"\n',
			'.bh/mirror/shot.mp4/made.yaml': 'id: "a"\n',
			'.bh/mirror/shot.mp4/original.mp4': 'the video before its edit',
			'.bh/mirror/shot.mp4/edit.yaml': 'original: "original.mp4"\n',
			'note.md': '# Note\n',
			'.bh/mirror/note.md/generation.yaml': 'prompt: "uploaded"\n',
			'.bh/mirror/note.md/original.md': '# An original without its record\n',
			'.bh/mirror/note.md/comments.yaml': 'comments',
			'.bh/mirror/note.md/adhd.yaml': 'path: "note.md"\n',
			// A file that only a later feature knows.
			'.bh/mirror/note.md/later.json': '{}'
		});
		await harness.service.deleteItems([resource('shot.mp4'), resource('note.md')], { label: 'Delete 2 items' });

		harness.lifecycleService.fireShutdown();
		await Promise.all(harness.lifecycleService.shutdownJoiners);
		// The Trash keeps the place an item had when it went in, which Put Back returns it to.
		assert.deepStrictEqual({ trashed: [...harness.provider.trashed].sort(), files: await harness.shown() }, {
			trashed: ['note.md', 'shot.mp4'],
			// A generation.yaml without a made.yaml would be a draft, and an original without its edit record is of no edit: they go.
			// So do the description and the reading aids.
			files: {
				'.bh/mirror/note.md/comments.yaml': 'comments',
				'.bh/mirror/note.md/later.json': '{}',
				'.bh/mirror/shot.mp4/upstream.yaml': 'upstream:\n  - brief.md\n',
				'.bh/mirror/shot.mp4/generation.yaml': 'prompt: "a shot"\n',
				'.bh/mirror/shot.mp4/made.yaml': 'id: "a"\n',
				'.bh/mirror/shot.mp4/original.mp4': 'the video before its edit',
				'.bh/mirror/shot.mp4/edit.yaml': 'original: "original.mp4"\n'
			}
		});
	});

	test('sends to the Trash what a window kept whose mark nobody renewed for five minutes, and leaves a window that renews it', async () => {
		const harness = await open({
			'.bh/cache/kept/gone/owner.json': JSON.stringify({ renewed: Date.now() - 6 * 60_000 }),
			'.bh/cache/kept/gone/one/place.json': JSON.stringify({ path: 'old.md' }),
			'.bh/cache/kept/gone/one/item/old.md': '# Old\n',
			'.bh/cache/kept/open/owner.json': JSON.stringify({ renewed: Date.now() - 60_000 }),
			'.bh/cache/kept/open/one/place.json': JSON.stringify({ path: 'open.md' }),
			'.bh/cache/kept/open/one/item/open.md': '# Open\n'
		});

		await harness.service.sweep();
		assert.deepStrictEqual({ trashed: harness.provider.trashed, kept: Object.keys(await harness.files()).filter(path => path.startsWith('.bh/cache/kept/')).sort() }, {
			trashed: ['old.md'],
			kept: ['.bh/cache/kept/open/one/item/open.md', '.bh/cache/kept/open/one/place.json', '.bh/cache/kept/open/owner.json']
		});
	});

	test('sends an item to the Trash from the kept versions when another item took its path or its folder is gone', async () => {
		const harness = await open({ 'keep.md': '# Keep\n', 'box/a.md': '# A\n', 'box/b.md': '# B\n' });
		await harness.service.deleteItems([resource('keep.md'), resource('box/a.md')], { label: 'Delete 2 items' });
		await harness.fileService.writeFile(resource('keep.md'), VSBuffer.fromString('# A new note\n'));
		await harness.fileService.del(resource('box'), { recursive: true });

		harness.lifecycleService.fireShutdown();
		await Promise.all(harness.lifecycleService.shutdownJoiners);
		assert.deepStrictEqual({ trashed: harness.provider.trashed.map(path => path.replace(/kept\/[^/]+\/[^/]+\//, 'kept/<keep>/')).sort(), files: await harness.shown() }, {
			trashed: ['.bh/cache/kept/<keep>/item/a.md', '.bh/cache/kept/<keep>/item/keep.md'],
			files: { 'keep.md': '# A new note\n' }
		});
	});

	test('leaves no card information of a deleted item to an item that took its path: what may hold words of the user is saved as a recovery copy, and an original goes to the Trash', async () => {
		const harness = await open({
			'shot.mp4': 'the video',
			'.bh/mirror/shot.mp4/original.mp4': 'the video before its edit',
			'.bh/mirror/shot.mp4/edit.yaml': 'original: "original.mp4"\n',
			'.bh/mirror/shot.mp4/appearance.yaml': 'background: cyan\n',
			'note.md': '# Note\n',
			'.bh/mirror/note.md/comments.yaml': 'comments',
			'.bh/mirror/note.md/badge.yaml': 'path: "note.md"\nkind: file\ndescription: "Note"\n',
			'box/a.md': '# A\n',
			'box/b.md': '# B\n',
			'.bh/mirror/box/a.md/comments.yaml': 'comments of a',
			'.bh/mirror/box/b.md/comments.yaml': 'comments of b'
		});
		await harness.service.deleteItems([resource('shot.mp4'), resource('note.md'), resource('box')], { label: 'Delete 3 items' });
		await harness.fileService.writeFile(resource('shot.mp4'), VSBuffer.fromString('another video'));
		await harness.fileService.writeFile(resource('note.md'), VSBuffer.fromString('# Another note\n'));
		await harness.fileService.writeFile(resource('.bh/mirror/note.md/comments.yaml'), VSBuffer.fromString('comments of the other note'));
		await harness.fileService.writeFile(resource('box/a.md'), VSBuffer.fromString('# Another A\n'));

		harness.lifecycleService.fireShutdown();
		await Promise.all(harness.lifecycleService.shutdownJoiners);
		const files = await harness.files();
		assert.deepStrictEqual({
			trashed: harness.provider.trashed.map(path => path.replace(/kept\/[^/]+\/[^/]+\//, 'kept/<keep>/')).sort(),
			shown: await harness.shown(),
			recovered: Object.fromEntries(Object.entries(files).filter(([path]) => path.startsWith('.bh/cache/recovered/')).map(([path, content]) => [path.replace(/\.[0-9a-f]{12}\./, '.<digest>.'), content])),
			kept: Object.keys(files).filter(path => path.startsWith('.bh/cache/kept/'))
		}, {
			trashed: ['.bh/cache/kept/<keep>/item/box', '.bh/cache/kept/<keep>/item/note.md', '.bh/cache/kept/<keep>/item/shot.mp4', '.bh/cache/kept/<keep>/mirror/original.mp4'],
			shown: {
				'shot.mp4': 'another video',
				'note.md': '# Another note\n',
				'.bh/mirror/note.md/comments.yaml': 'comments of the other note',
				'box/a.md': '# Another A\n',
				// Nothing is at box/b.md: its comments stay for a restore.
				'.bh/mirror/box/b.md/comments.yaml': 'comments of b'
			},
			recovered: {
				'.bh/cache/recovered/mirror/shot.mp4/edit.<digest>.yaml': 'original: "original.mp4"\n',
				'.bh/cache/recovered/mirror/note.md/comments.<digest>.yaml': 'comments',
				'.bh/cache/recovered/mirror/box/a.md/comments.<digest>.yaml': 'comments of a'
			},
			kept: []
		});
	});

	test('leaves no card information of a deleted item to a draft that took its path, nor to an item that was deleted later under its name', async () => {
		const harness = await open({
			'image.png': 'the picture',
			'.bh/mirror/image.png/generation.yaml': 'prompt: "a picture"\n',
			'.bh/mirror/image.png/made.yaml': 'id: "a"\n',
			'.bh/mirror/image.png/upstream.yaml': 'upstream:\n  - brief.md\n',
			'.bh/mirror/image.png/appearance.yaml': 'background: cyan\n',
			'note.md': '# First\n',
			'.bh/mirror/note.md/comments.yaml': 'comments of the first'
		});
		await harness.service.deleteItems([resource('image.png'), resource('note.md')], { label: 'Delete 2 items' });
		await harness.fileService.writeFile(resource('.bh/mirror/image.png/generation.yaml'), VSBuffer.fromString('prompt: "another"\n'));
		await harness.fileService.writeFile(resource('note.md'), VSBuffer.fromString('# Second\n'));
		await harness.fileService.writeFile(resource('.bh/mirror/note.md/comments.yaml'), VSBuffer.fromString('comments of the second'));
		// The disk tells which of two keeps is the later one by the time of each.
		await timeout(5);
		await harness.service.deleteItems([resource('note.md')], { label: 'Delete note.md' });

		harness.lifecycleService.fireShutdown();
		await Promise.all(harness.lifecycleService.shutdownJoiners);
		const files = await harness.files();
		assert.deepStrictEqual({
			trashed: [...harness.provider.trashed].sort(),
			shown: await harness.shown(),
			recovered: Object.fromEntries(Object.entries(files).filter(([path]) => path.startsWith('.bh/cache/recovered/')).map(([path, content]) => [path.replace(/\.[0-9a-f]{12}\./, '.<digest>.'), content]))
		}, {
			trashed: ['image.png', 'note.md', 'note.md'],
			shown: {
				// The draft is as it was, and no picture's record makes it one that is gone.
				'.bh/mirror/image.png/generation.yaml': 'prompt: "another"\n',
				'.bh/mirror/note.md/comments.yaml': 'comments of the second'
			},
			recovered: {
				'.bh/cache/recovered/mirror/image.png/generation.<digest>.yaml': 'prompt: "a picture"\n',
				'.bh/cache/recovered/mirror/image.png/made.<digest>.yaml': 'id: "a"\n',
				'.bh/cache/recovered/mirror/image.png/upstream.<digest>.yaml': 'upstream:\n  - brief.md\n',
				'.bh/cache/recovered/mirror/note.md/comments.<digest>.yaml': 'comments of the first'
			}
		});
	});

	for (const [what, unlistable] of [['a window', /\/kept\/[^/]+$/], ['a keep', /\/one$/], ['its items', /\/one\/item$/], ['its card information', /\/one\/mirror$/]] as const) {
		test(`never takes what it cannot list for nothing: the folder of ${what} stays kept with all in it`, async () => {
			const held = {
				'.bh/cache/kept/gone/owner.json': JSON.stringify({ renewed: 1 }),
				'.bh/cache/kept/gone/one/place.json': JSON.stringify({ path: 'old.md' }),
				'.bh/cache/kept/gone/one/item/old.md': '# Old\n',
				'.bh/cache/kept/gone/one/mirror/comments.yaml': 'comments'
			};
			const harness = await open(held);
			harness.provider.unreadable = { folder: unlistable };
			await harness.service.sweep();
			harness.provider.unreadable = {};
			const left = Object.keys(await harness.files());
			// The window that tried is gone too, and the next one tries again.
			await harness.fileService.writeFile(resource(left.find(path => path.endsWith('/owner.json'))!), VSBuffer.fromString(JSON.stringify({ renewed: 1 })));
			await harness.service.sweep();
			assert.deepStrictEqual({ left: left.map(path => path.replace(/kept\/[^/]+\//, 'kept/gone/')).filter(path => !/\/item\//.test(path)).sort(), after: await harness.shown(), trashed: harness.provider.trashed }, {
				left: Object.keys(held).filter(path => !/\/item\//.test(path)).sort(),
				after: { '.bh/mirror/old.md/comments.yaml': 'comments' },
				trashed: ['old.md']
			});
		});
	}

	test('sweeps what the other windows left when one window\'s folder cannot be', async () => {
		const harness = await open(Object.fromEntries(['a', 'b', 'c'].flatMap(window => [
			[`.bh/cache/kept/${window}/owner.json`, JSON.stringify({ renewed: 1 })],
			[`.bh/cache/kept/${window}/one/place.json`, JSON.stringify({ path: `${window}.md` })],
			[`.bh/cache/kept/${window}/one/item/${window}.md`, 'text']
		])));
		harness.provider.failing = { from: /\/kept\/b$/ };
		await harness.service.sweep();
		assert.deepStrictEqual({ trashed: harness.provider.trashed, left: Object.keys(await harness.files()).sort() }, {
			trashed: ['a.md', 'c.md'],
			left: ['.bh/cache/kept/b/one/item/b.md', '.bh/cache/kept/b/one/place.json', '.bh/cache/kept/b/owner.json']
		});
	});

	test('two windows never sweep one folder at once, which would part an item from its card information', async () => {
		const harness = await open({
			'.bh/cache/kept/gone/owner.json': JSON.stringify({ renewed: 1 }),
			'.bh/cache/kept/gone/one/place.json': JSON.stringify({ path: 'old.md' }),
			'.bh/cache/kept/gone/one/item/old.md': '# Old\n',
			'.bh/cache/kept/gone/one/mirror/comments.yaml': 'comments'
		});
		const other = harness.openWindow();
		harness.provider.duringTrash = () => other.sweep();
		await harness.service.sweep();
		assert.deepStrictEqual({ trashed: harness.provider.trashed, files: await harness.files() }, {
			trashed: ['old.md'],
			files: { '.bh/mirror/old.md/comments.yaml': 'comments' }
		});
	});

	test('renews the mark of what it sweeps while that takes long, so that no other window takes the rest', async () => {
		const clock = sinon.useFakeTimers({ now: Date.UTC(2026, 11, 3), toFake: ['Date'] });
		try {
			const harness = await open({
				'.bh/cache/kept/gone/owner.json': JSON.stringify({ renewed: 1 }),
				'.bh/cache/kept/gone/one/item/one.md': 'one',
				'.bh/cache/kept/gone/two/item/two.md': 'two'
			});
			const marks: number[] = [];
			const mark = async () => {
				marks.push(JSON.parse(Object.entries(await harness.files()).find(([path]) => path.endsWith('/owner.json'))![1]).renewed - Date.UTC(2026, 11, 3));
			};
			harness.provider.duringTrash = async () => {
				await mark();
				clock.tick(61_000);
				harness.provider.duringTrash = mark;
			};
			await harness.service.sweep();
			assert.deepStrictEqual(marks, [0, 61_000]);
		} finally {
			clock.restore();
		}
	});

	test('takes nothing that it cannot look at for gone: a delete or an undo that fails there leaves everything where it was', async () => {
		const harness = await open({ 'note.md': '# Note\n', '.bh/mirror/note.md/comments.yaml': 'comments' });
		const before = await harness.shown();
		harness.provider.unreadable = { item: /\.bh\/mirror\/note\.md$/ };
		await assert.rejects(harness.service.keep([resource('note.md')]));
		harness.provider.unreadable = {};
		const afterDelete = await harness.shown();

		const kept = await harness.service.keep([resource('note.md')]);
		const inKeep = async () => Object.fromEntries(Object.entries(await harness.files()).filter(([path]) => /\/kept\/[^/]+\/[^/]+\/(?:item|mirror)\//.test(path)).map(([path, text]) => [path.replace(/kept\/[^/]+\/[^/]+\//, 'kept/<keep>/'), text]));
		harness.provider.unreadable = { item: /\/kept\/[^/]+\/[^/]+\/mirror$/ };
		await assert.rejects(harness.service.restore(kept));
		harness.provider.unreadable = {};
		const afterUndo = [await harness.shown(), await inKeep()];
		await harness.service.restore(kept);

		assert.deepStrictEqual({ afterDelete, afterUndo, after: await harness.shown() }, {
			afterDelete: before,
			afterUndo: [{}, { '.bh/cache/kept/<keep>/item/note.md': '# Note\n', '.bh/cache/kept/<keep>/mirror/comments.yaml': 'comments' }],
			after: before
		});
	});

	test('gives no card information to an item that it cannot look at: it stays kept until the next sweep', async () => {
		const harness = await open({ 'note.md': '# Note\n', '.bh/mirror/note.md/comments.yaml': 'comments' });
		await harness.service.keep([resource('note.md')]);
		await harness.fileService.writeFile(resource('note.md'), VSBuffer.fromString('# Another note\n'));
		harness.provider.unreadable = { item: /^\/work\/note\.md$/ };
		harness.lifecycleService.fireShutdown();
		await Promise.all(harness.lifecycleService.shutdownJoiners);
		harness.provider.unreadable = {};
		const kept = Object.keys(await harness.files()).filter(path => path.endsWith('/mirror/comments.yaml')).length;
		assert.deepStrictEqual({ kept, shown: await harness.shown() }, { kept: 1, shown: { 'note.md': '# Another note\n' } });
	});

	test('a move that fails once it is made is taken back', async () => {
		const harness = await open({ 'note.md': '# Note\n', '.bh/mirror/note.md/comments.yaml': 'comments' });
		const before = await harness.shown();
		const after: unknown[] = [];
		for (const madeTo of [/\/item\/note\.md$/, /\/mirror$/]) {
			harness.provider.failing = { madeTo };
			await assert.rejects(harness.service.keep([resource('note.md')]));
			harness.provider.failing = {};
			after.push(await harness.shown());
		}
		assert.deepStrictEqual(after, [before, before]);
	});

	test('takes a folder for card information only: an item that has the name of a file of its folder\'s own leaves that file as it is', async () => {
		const harness = await open({
			'canvas.yaml': 'of the user',
			'badge.yaml': 'of the user too',
			'a.md': '# A\n',
			'.bh/mirror/badge.yaml': 'path: ""\nkind: folder\ndescription: "All"\n',
			'.bh/mirror/canvas.yaml': layout('', [{ path: 'a.md', kind: 'file', x: 40 }, { path: 'canvas.yaml', kind: 'file', x: 380 }, { path: 'badge.yaml', kind: 'file', x: 720 }])
		});
		const before = await harness.rows();
		await harness.service.deleteItems([resource('canvas.yaml'), resource('badge.yaml')], { label: 'Delete 2 items' });
		const deleted = [await harness.shown(), await harness.rows()];
		await harness.undo();
		const undone = [Object.keys(await harness.shown()).sort(), await harness.rows()];
		await harness.redo();
		harness.lifecycleService.fireShutdown();
		await Promise.all(harness.lifecycleService.shutdownJoiners);

		const left = {
			'a.md': '# A\n',
			'.bh/mirror/badge.yaml': 'path: ""\nkind: folder\ndescription: "All"\n',
			'.bh/mirror/canvas.yaml': layout('', [{ path: 'a.md', kind: 'file', x: 40 }])
		};
		assert.deepStrictEqual({ deleted, undone, closed: await harness.shown(), trashed: [...harness.provider.trashed].sort() }, {
			deleted: [left, { cards: before.cards.filter(card => card.path === 'a.md'), edges: [] }],
			undone: [['.bh/mirror/badge.yaml', '.bh/mirror/canvas.yaml', 'a.md', 'badge.yaml', 'canvas.yaml'], before],
			closed: left,
			trashed: ['badge.yaml', 'canvas.yaml']
		});
	});

	test('brings an item back also where a file of its folder\'s own took the place of its card information, which is saved as a recovery copy', async () => {
		const harness = await open({
			'box/canvas.yaml/note.md': '# Note\n',
			'.bh/mirror/box/canvas.yaml/badge.yaml': 'path: "box/canvas.yaml"\nkind: folder\ndescription: "A folder"\n',
			'.bh/mirror/box/canvas.yaml/note.md/comments.yaml': 'comments'
		});
		await harness.service.deleteItems([resource('box/canvas.yaml')], { label: 'Delete canvas.yaml' });
		await harness.fileService.writeFile(resource('.bh/mirror/box/canvas.yaml'), VSBuffer.fromString(layout('box', [])));
		await harness.undo();
		const files = await harness.files();
		assert.deepStrictEqual({ told: harness.notifications, shown: await harness.shown(), recovered: Object.fromEntries(Object.entries(files).filter(([path]) => path.startsWith('.bh/cache/recovered/')).map(([path, text]) => [path.replace(/\.[0-9a-f]{12}\./, '.<digest>.'), text])) }, {
			told: [],
			shown: { 'box/canvas.yaml/note.md': '# Note\n', '.bh/mirror/box/canvas.yaml': layout('box', []) },
			recovered: {
				'.bh/cache/recovered/mirror/box/canvas.yaml/badge.<digest>.yaml': 'path: "box/canvas.yaml"\nkind: folder\ndescription: "A folder"\n',
				'.bh/cache/recovered/mirror/box/canvas.yaml/note.md/comments.<digest>.yaml': 'comments'
			}
		});
	});

	test('takes no path from a keep that no item can have, and sends what it holds to the Trash from where it is', async () => {
		const harness = await open(Object.fromEntries(['../outside.md', '.bh/mirror/note.md', 'a//b.md', ''].flatMap((path, index) => [
			[`.bh/cache/kept/gone/${index}/place.json`, JSON.stringify({ path })],
			[`.bh/cache/kept/gone/${index}/item/one.md`, '# One\n'],
			[`.bh/cache/kept/gone/${index}/mirror/comments.yaml`, 'comments']
		])));
		await harness.fileService.writeFile(resource('.bh/cache/kept/gone/owner.json'), VSBuffer.fromString(JSON.stringify({ renewed: 1 })));
		await harness.service.sweep();
		assert.deepStrictEqual({ trashed: harness.provider.trashed.map(path => path.replace(/kept\/[^/]+\//, 'kept/<window>/')).sort(), files: await harness.files() }, {
			trashed: [0, 1, 2, 3].map(index => `.bh/cache/kept/<window>/${index}/item/one.md`),
			files: {}
		});
	});

	test('deletes for good, when the window closes, what a step that changed files in place kept for a feature that keeps it elsewhere, and sends the versions of other steps to the Trash (D84)', async () => {
		const harness = await open({ 'clip.mp4': 'the video', 'note.md': '# Note\n' });
		await harness.fileService.writeFile(resource('.bh/cache/edit/trim.mp4'), VSBuffer.fromString('the trimmed video'));
		await harness.service.replaceFiles([
			{ resource: resource('clip.mp4'), contents: resource('.bh/cache/edit/trim.mp4') },
			{ resource: resource('.bh/mirror/clip.mp4/edit.yaml'), contents: VSBuffer.fromString('original: "original.mp4"\n') },
			{ resource: resource('.bh/mirror/clip.mp4/original.mp4'), contents: VSBuffer.fromString('the video') }
		], { label: 'Edit clip.mp4', whenClosed: 'delete' });
		await harness.service.replaceFiles([{ resource: resource('note.md'), contents: VSBuffer.fromString('# Note, changed\n') }], { label: 'Change note.md' });
		// An undone step keeps the other version too.
		await harness.undo();
		await harness.undo();

		harness.lifecycleService.fireShutdown();
		await Promise.all(harness.lifecycleService.shutdownJoiners);
		assert.deepStrictEqual({
			trashed: harness.provider.trashed.map(path => path.replace(/kept\/[^/]+\/[^/]+\//, 'kept/<keep>/')),
			kept: Object.keys(await harness.files()).filter(path => path.startsWith('.bh/cache/kept/')),
			shown: await harness.shown()
		}, {
			trashed: ['.bh/cache/kept/<keep>/note.md'],
			kept: [],
			shown: { 'clip.mp4': 'the video', 'note.md': '# Note\n' }
		});
	});

	test('deletes for good what it kept when the Trash is off', async () => {
		const harness = await open({ 'keep.md': '# Keep\n', '.bh/mirror/keep.md/upstream.yaml': 'upstream:\n  - a.md\n' }, { trash: false });
		await harness.service.deleteItems([resource('keep.md')], { label: 'Delete keep.md' });

		harness.lifecycleService.fireShutdown();
		await Promise.all(harness.lifecycleService.shutdownJoiners);
		assert.deepStrictEqual({ trashed: harness.provider.trashed, files: Object.keys(await harness.files()) }, { trashed: [], files: ['.bh/.gitignore'] });
	});

	/** The versions in the kept versions, without the marks and the places of the keeps. */
	const keptVersions = async (harness: Awaited<ReturnType<typeof open>>) => Object.keys(await harness.files())
		.filter(path => path.startsWith('.bh/cache/kept/') && !path.endsWith('/owner.json') && !path.endsWith('/place.json'));

	test('a file changed in place, its undo, and its redo leave the file at its path with a whole version after every operation on the disk (criterion 26)', async () => {
		const harness = await open({ 'case.world.json': '{ "open": 0 }\n' });
		harness.provider.watched = resource('case.world.json');
		const text = async () => (await harness.shown())['case.world.json'];

		await harness.service.replaceFiles([{ resource: resource('case.world.json'), contents: VSBuffer.fromString('{ "open": 60 }\n') }], { label: 'Change open', whenClosed: 'delete' });
		const changed = await text();
		await harness.undo();
		const undone = await text();
		await harness.redo();
		assert.deepStrictEqual({ gone: harness.provider.gone, looked: harness.provider.looked > 6, changed, undone, redone: await text() }, {
			gone: [],
			looked: true,
			changed: '{ "open": 60 }\n',
			undone: '{ "open": 0 }\n',
			redone: '{ "open": 60 }\n'
		});
	});

	test('a rename over a file that fails leaves the file as it was and takes the copy out of the keep; one the disk did although it failed is a step that undo takes back (criterion 26)', async () => {
		const harness = await open({ 'a.world.json': 'a 0\n', 'b.world.json': 'b 0\n' });
		harness.provider.failRename = { to: resource('a.world.json'), done: false };
		const refused = await harness.service.replaceFiles([{ resource: resource('a.world.json'), contents: VSBuffer.fromString('a 1\n') }], { label: 'Change a', whenClosed: 'delete' })
			.then(() => undefined, (error: Error) => error.message);
		const failed = { shown: await harness.shown(), kept: await keptVersions(harness) };
		harness.provider.failRename = { to: resource('b.world.json'), done: true };
		await harness.service.replaceFiles([{ resource: resource('b.world.json'), contents: VSBuffer.fromString('b 1\n') }], { label: 'Change b', whenClosed: 'delete' });
		const done = await harness.shown();
		await harness.undo();

		assert.deepStrictEqual({ refused, failed, done, undone: await harness.shown() }, {
			refused: 'The disk said no.',
			failed: { shown: { 'a.world.json': 'a 0\n', 'b.world.json': 'b 0\n' }, kept: [] },
			done: { 'a.world.json': 'a 0\n', 'b.world.json': 'b 1\n' },
			undone: { 'a.world.json': 'a 0\n', 'b.world.json': 'b 0\n' }
		});
	});

	test('deletes for good, when the window closes, the kept version of a file changed in place while the file is at its path, and sends one whose file is gone to the Trash (criterion 26)', async () => {
		const harness = await open({ 'a.world.json': 'a 0\n', 'b.world.json': 'b 0\n' });
		await harness.service.replaceFiles([{ resource: resource('a.world.json'), contents: VSBuffer.fromString('a 1\n') }], { label: 'Change a', whenClosed: 'delete' });
		await harness.service.replaceFiles([{ resource: resource('b.world.json'), contents: VSBuffer.fromString('b 1\n') }], { label: 'Change b', whenClosed: 'delete' });
		await harness.fileService.del(resource('b.world.json'));

		harness.lifecycleService.fireShutdown();
		await Promise.all(harness.lifecycleService.shutdownJoiners);
		assert.deepStrictEqual({
			trashed: harness.provider.trashed.map(path => path.replace(/kept\/[^/]+\/[^/]+\//, 'kept/<keep>/')),
			kept: Object.keys(await harness.files()).filter(path => path.startsWith('.bh/cache/kept/')),
			shown: await harness.shown()
		}, {
			trashed: ['.bh/cache/kept/<keep>/b.world.json'],
			kept: [],
			shown: { 'a.world.json': 'a 1\n' }
		});
	});
});
