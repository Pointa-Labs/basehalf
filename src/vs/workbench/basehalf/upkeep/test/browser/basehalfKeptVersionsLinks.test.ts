/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import * as assert from 'assert';
import { VSBuffer } from '../../../../../base/common/buffer.js';
import { DisposableStore } from '../../../../../base/common/lifecycle.js';
import { Schemas } from '../../../../../base/common/network.js';
import { joinPath, relativePath } from '../../../../../base/common/resources.js';
import { URI } from '../../../../../base/common/uri.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { TestConfigurationService } from '../../../../../platform/configuration/test/common/testConfigurationService.js';
import { TestDialogService } from '../../../../../platform/dialogs/test/common/testDialogService.js';
import { FileService } from '../../../../../platform/files/common/fileService.js';
import { FileSystemProviderCapabilities, FileType, IFileDeleteOptions, IFileOverwriteOptions, IFileWriteOptions, IStat } from '../../../../../platform/files/common/files.js';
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
import { BaseHalfWorkspaceMutationCoordinator } from '../../../workspace/common/basehalfWorkspaceMutation.js';
import { BaseHalfKeptVersionsService } from '../../browser/basehalfKeptVersions.js';

/**
 * A disk with a Trash and with symbolic links, as the disk of a system has
 * them: what is below a link is what is below its target, and a link that is
 * moved or deleted leaves its target as it is. A link is kept as a file whose
 * text says where it leads.
 */
class LinkingFileSystemProvider extends InMemoryFileSystemProvider {
	private static readonly LINK = '(link to) ';

	readonly trashed: string[] = [];
	/** Paths, with no link on their way, that nobody changed for long. */
	readonly old = new Set<string>();

	override get capabilities(): FileSystemProviderCapabilities {
		return (super.capabilities & ~FileSystemProviderCapabilities.FileOpenReadWriteClose) | FileSystemProviderCapabilities.Trash;
	}

	override async stat(resource: URI): Promise<IStat> {
		const at = await this.follow(resource);
		const target = await this.targetOf(at);
		if (!target) {
			const stat = await super.stat(at);
			return { type: stat.type, ctime: stat.ctime, mtime: this.old.has(at.path) ? 1 : stat.mtime, size: stat.size };
		}
		const stat = await this.stat(target).catch(() => undefined);
		return { ...stat ?? await super.stat(at), type: (stat?.type ?? FileType.Unknown) | FileType.SymbolicLink };
	}

	override async readdir(resource: URI): Promise<[string, FileType][]> {
		const at = await this.follow(resource, true);
		return Promise.all((await super.readdir(at)).map(async ([name]) => [name, (await this.stat(joinPath(at, name))).type] as [string, FileType]));
	}

	override async readFile(resource: URI): Promise<Uint8Array> {
		return super.readFile(await this.follow(resource, true));
	}

	override async writeFile(resource: URI, content: Uint8Array, opts: IFileWriteOptions): Promise<void> {
		return super.writeFile(await this.follow(resource, true), content, opts);
	}

	override async writeFileExclusiveAtomic(resource: URI, content: Uint8Array): Promise<IStat> {
		return super.writeFileExclusiveAtomic(await this.follow(resource), content);
	}

	override async mkdir(resource: URI): Promise<void> {
		return super.mkdir(await this.follow(resource));
	}

	override async rename(from: URI, to: URI, opts: IFileOverwriteOptions): Promise<void> {
		return super.rename(await this.follow(from), await this.follow(to), opts);
	}

	override async delete(resource: URI, opts: IFileDeleteOptions): Promise<void> {
		if (opts.useTrash) {
			this.trashed.push(resource.path);
		}
		return super.delete(await this.follow(resource), { ...opts, useTrash: false });
	}

	async link(resource: URI, target: URI): Promise<void> {
		await super.delete(resource, { recursive: true, useTrash: false, atomic: false });
		await super.writeFile(resource, VSBuffer.fromString(LinkingFileSystemProvider.LINK + target.path).buffer, { create: true, overwrite: true, unlock: false, atomic: false });
	}

	/** The files below a folder with their text; of a link, that it is one. */
	async tree(folder: URI): Promise<Record<string, string>> {
		const out: Record<string, string> = {};
		for (const [name, type] of await super.readdir(folder).catch(() => [])) {
			const resource = joinPath(folder, name);
			if (type === FileType.Directory) {
				for (const [path, text] of Object.entries(await this.tree(resource))) {
					out[`${name}/${path}`] = text;
				}
			} else {
				out[name] = await this.targetOf(resource) ? '(link)' : VSBuffer.wrap(await super.readFile(resource)).toString();
			}
		}
		return out;
	}

	/** The path with no link on its way, and with `whole` what it leads to where it is one itself. */
	private async follow(resource: URI, whole = false): Promise<URI> {
		let at = resource.with({ path: '/' });
		const names = resource.path.split('/').slice(1);
		for (const [index, name] of names.entries()) {
			at = joinPath(at, name);
			const target = whole || index < names.length - 1 ? await this.targetOf(at) : undefined;
			at = target ? await this.follow(target, true) : at;
		}
		return at;
	}

	/** Where a link leads, of a path with no link on its way. */
	private async targetOf(at: URI): Promise<URI | undefined> {
		const text = await super.readFile(at).then(bytes => VSBuffer.wrap(bytes).toString(), () => '');
		return text.startsWith(LinkingFileSystemProvider.LINK) ? at.with({ path: text.slice(LinkingFileSystemProvider.LINK.length) }) : undefined;
	}
}

suite('BaseHalfKeptVersions (links)', () => {
	const disposables = ensureNoDisposablesAreLeakedInTestSuite();

	const workspace = URI.file('/work');
	const outside = URI.file('/outside');
	const outsideCache = URI.file('/outside-cache');
	const refusal = 'BaseHalf\'s own folder is behind a symbolic link, and BaseHalf doesn\'t change files through links.';
	const ofOthers = { 'Photos/trip/one.jpg': 'one', 'Photos/list.txt': 'list', 'top.txt': 'top', 'note.md/private.txt': 'private' };

	let provider: LinkingFileSystemProvider;
	let fileService: FileService;
	let service: BaseHalfKeptVersionsService;
	let lifecycleService: TestLifecycleService;
	let undoRedoService: UndoRedoService;
	let told: string[];

	setup(async () => {
		told = [];
		const store = disposables.add(new DisposableStore());
		fileService = store.add(new FileService(new NullLogService()));
		provider = store.add(new LinkingFileSystemProvider());
		store.add(fileService.registerProvider(Schemas.file, provider));
		for (const [path, content] of Object.entries(ofOthers)) {
			await write(joinPath(outside, path), content);
		}
		await fileService.createFolder(joinPath(outside, 'empty'));
		await write(joinPath(workspace, 'note.md'), '# Note\n');
		await fileService.createFolder(joinPath(workspace, '.bh', 'cache'));

		const coordinator = new BaseHalfWorkspaceMutationCoordinator();
		const notificationService = new class extends TestNotificationService {
			override info(message: string): ReturnType<TestNotificationService['info']> {
				told.push(message);
				return super.info(message);
			}
		};
		undoRedoService = new UndoRedoService(new TestDialogService(), notificationService);
		lifecycleService = store.add(new TestLifecycleService());
		service = store.add(new BaseHalfKeptVersionsService(
			fileService,
			{ _serviceBrand: undefined, touch: async () => { } },
			new TestContextService(testWorkspace(workspace)),
			store.add(new WorkingCopyService()),
			coordinator,
			store.add(new BaseHalfCanvasMirrorService(fileService, coordinator)),
			baseHalfNoMovedItems,
			undoRedoService,
			notificationService,
			new TestConfigurationService({ files: { enableTrash: true } }),
			lifecycleService,
			new NullLogService()
		));
	});

	async function write(resource: URI, content: string): Promise<void> {
		await fileService.writeFile(resource, VSBuffer.fromString(content));
	}

	async function link(resource: URI, target: URI): Promise<void> {
		await fileService.createFolder(joinPath(resource, '..'));
		await provider.link(resource, target);
	}

	const inMirror = (...path: string[]) => joinPath(workspace, '.bh', 'mirror', ...path);
	const kept = (...path: string[]) => joinPath(workspace, '.bh', 'cache', 'kept', ...path);
	/** A keep of a window that is gone, as the sweep finds it. */
	const keepOfAGoneWindow = async () => {
		await write(kept('gone', 'owner.json'), JSON.stringify({ renewed: 1 }));
		await write(kept('gone', 'one', 'place.json'), JSON.stringify({ path: 'old.md' }));
	};

	const sweeps: readonly (readonly [string, () => Promise<void>])[] = [
		['the kept versions', () => link(kept(), outside)],
		['the cache', () => link(joinPath(workspace, '.bh', 'cache'), outsideCache).then(() => write(joinPath(outsideCache, 'kept', 'Photos', 'trip', 'one.jpg'), 'one'))],
		['BaseHalf\'s folder', () => link(joinPath(workspace, '.bh'), outsideCache).then(() => write(joinPath(outsideCache, 'cache', 'kept', 'Photos', 'trip', 'one.jpg'), 'one'))],
		['a window', () => link(kept('gone'), outside)],
		['a keep', () => keepOfAGoneWindow().then(() => link(kept('gone', 'one'), joinPath(outside, 'Photos')))],
		['the items of a keep', () => keepOfAGoneWindow().then(() => link(kept('gone', 'one', 'item'), outside))],
		['the card information of a keep', () => keepOfAGoneWindow().then(() => link(kept('gone', 'one', 'mirror'), outside))],
		['a folder in the card information of a keep', () => keepOfAGoneWindow().then(() => link(kept('gone', 'one', 'mirror', 'inside'), outside))],
		['the place of the card information of a keep', () => keepOfAGoneWindow().then(() => write(kept('gone', 'one', 'mirror', 'comments.yaml'), 'comments')).then(() => link(inMirror('old.md'), joinPath(outside, 'empty')))]
	];
	for (const [what, plant] of sweeps) {
		test(`a sweep touches nothing outside the workspace where ${what} is a link out of it`, async () => {
			await plant();
			const before = await provider.tree(outsideCache);
			// Folders that nobody changed for long look like what a window left that is gone.
			for (const folder of [outside, joinPath(outside, 'Photos'), joinPath(outsideCache, 'kept', 'Photos'), joinPath(outsideCache, 'cache', 'kept', 'Photos')]) {
				provider.old.add(folder.path);
			}
			await service.sweep();
			assert.deepStrictEqual({ outside: await provider.tree(outside), outsideCache: await provider.tree(outsideCache), note: (await provider.tree(workspace))['note.md'] }, { outside: ofOthers, outsideCache: before, note: '# Note\n' });
		});
	}

	test('a delete and the close of its window touch nothing that the card information of the item reaches through a link', async () => {
		await link(inMirror('note.md'), joinPath(outside, 'Photos'));
		await write(joinPath(workspace, 'other.md'), '# Other\n');
		await write(inMirror('other.md', 'comments.yaml'), 'comments');
		await write(inMirror('other.md', 'generation.yaml'), 'prompt: "a note"\n');
		await link(inMirror('other.md', 'made.yaml'), joinPath(outside, 'top.txt'));
		await link(inMirror('other.md', 'linked'), outside);
		await service.deleteItems([joinPath(workspace, 'note.md'), joinPath(workspace, 'other.md')], { label: 'Delete 2 items' });
		// Undo gives back the links as they were.
		await undoRedoService.undo(BASEHALF_CANVAS_UNDO_REDO_SOURCE);
		const undone = await provider.tree(inMirror());
		await undoRedoService.redo(BASEHALF_CANVAS_UNDO_REDO_SOURCE);
		lifecycleService.fireShutdown();
		await Promise.all(lifecycleService.shutdownJoiners);
		assert.deepStrictEqual({ undone, outside: await provider.tree(outside), mirror: await provider.tree(inMirror()), trashed: provider.trashed.map(path => relativePath(workspace, URI.file(path))).sort() }, {
			undone: { 'note.md': '(link)', 'other.md/comments.yaml': 'comments', 'other.md/generation.yaml': 'prompt: "a note"\n', 'other.md/linked': '(link)', 'other.md/made.yaml': '(link)' },
			outside: ofOthers,
			mirror: { 'other.md/comments.yaml': 'comments' },
			trashed: ['note.md', 'other.md']
		});
	});

	test('an undo touches nothing that a link leads to, where something is in the place of the card information by then', async () => {
		await link(inMirror('note.md'), outside);
		await write(joinPath(workspace, 'other.md'), '# Other\n');
		await write(inMirror('other.md', 'comments.yaml'), 'comments');
		await write(inMirror('other.md', 'upstream.yaml'), 'upstream');
		await link(inMirror('other.md', 'linked.yaml'), joinPath(outside, 'top.txt'));
		await link(inMirror('other.md', 'linked'), outside);
		await service.deleteItems([joinPath(workspace, 'note.md'), joinPath(workspace, 'other.md')], { label: 'Delete 2 items' });
		await write(inMirror('note.md', 'appearance.yaml'), 'background: red\n');
		await link(inMirror('other.md', 'comments.yaml'), joinPath(outside, 'top.txt'));
		await undoRedoService.undo(BASEHALF_CANVAS_UNDO_REDO_SOURCE);
		const { '.bh/.gitignore': _ignore, ...files } = await provider.tree(workspace);
		assert.deepStrictEqual({ outside: await provider.tree(outside), files: Object.fromEntries(Object.entries(files).filter(([path]) => !path.startsWith('.bh/cache/kept/')).map(([path, text]) => [path.replace(/\.[0-9a-f]{12}\./, '.<digest>.'), text])) }, {
			outside: ofOthers,
			files: {
				'note.md': '# Note\n',
				'other.md': '# Other\n',
				'.bh/mirror/note.md/appearance.yaml': 'background: red\n',
				// A link is not the place of a file: what would be there is saved as a recovery copy.
				'.bh/mirror/other.md/comments.yaml': '(link)',
				'.bh/cache/recovered/mirror/other.md/comments.<digest>.yaml': 'comments',
				'.bh/mirror/other.md/upstream.yaml': 'upstream'
			}
		});
	});

	for (const [what, at] of [['the kept versions', kept()], ['the cache', joinPath(workspace, '.bh', 'cache')]] as const) {
		test(`undo and the close of a window touch nothing outside the workspace where ${what} became a link since it kept something`, async () => {
			await write(joinPath(workspace, 'clip.txt'), 'before');
			await service.replaceFiles([{ resource: joinPath(workspace, 'clip.txt'), contents: VSBuffer.fromString('after') }], { label: 'Edit clip.txt', whenClosed: 'delete' });
			await service.deleteItems([joinPath(workspace, 'note.md')], { label: 'Delete note.md' });
			// The folder was moved out of the workspace, and a link is in its place.
			await provider.rename(at, outsideCache, { overwrite: false });
			await provider.link(at, outsideCache);
			const before = await provider.tree(outsideCache);
			await undoRedoService.undo(BASEHALF_CANVAS_UNDO_REDO_SOURCE);
			await undoRedoService.undo(BASEHALF_CANVAS_UNDO_REDO_SOURCE);
			lifecycleService.fireShutdown();
			await Promise.all(lifecycleService.shutdownJoiners);
			const { 'clip.txt': clip, 'note.md': note } = await provider.tree(workspace);
			assert.deepStrictEqual({ told, outsideCache: await provider.tree(outsideCache), trashed: provider.trashed, clip, note }, {
				told: [refusal, refusal],
				outsideCache: before,
				trashed: [],
				clip: 'after',
				note: undefined
			});
		});
	}

	for (const [what, at] of [['the card information of all', inMirror()], ['the card information of the item', inMirror('note.md')]] as const) {
		test(`an undo is refused in plain words, and what the step kept stays, where ${what} became a link`, async () => {
			await write(inMirror('note.md', 'comments.yaml'), 'comments');
			await service.deleteItems([joinPath(workspace, 'note.md')], { label: 'Delete note.md' });
			await link(at, outside);
			await undoRedoService.undo(BASEHALF_CANVAS_UNDO_REDO_SOURCE);
			const files = await provider.tree(workspace);
			assert.deepStrictEqual({ told, outside: await provider.tree(outside), note: files['note.md'], kept: Object.entries(files).filter(([path]) => /\/kept\/[^/]+\/[^/]+\/(?:item|mirror)\//.test(path)).map(([path, text]) => [path.replace(/^.*\/kept\/[^/]+\/[^/]+\//, ''), text]) }, {
				told: [refusal],
				outside: ofOthers,
				note: undefined,
				kept: [['item/note.md', '# Note\n'], ['mirror/comments.yaml', 'comments']]
			});
		});
	}

	test('of several items, one whose card information is behind a link is refused before any is moved', async () => {
		await write(joinPath(workspace, 'box', 'inner.md'), '# Inner\n');
		await link(inMirror('box'), outside);
		const before = await provider.tree(workspace);
		const moved: string[] = [];
		disposables.add(fileService.onDidRunOperation(operation => moved.push(operation.resource.path)));
		const refused = await service.deleteItems([joinPath(workspace, 'note.md'), joinPath(workspace, 'box', 'inner.md')], { label: 'Delete 2 items' }).then(() => undefined, (error: Error) => error.message);
		assert.deepStrictEqual({ refused, moved, after: await provider.tree(workspace), outside: await provider.tree(outside) }, { refused: refusal, moved: [], after: before, outside: ofOthers });
	});

	for (const [what, at] of [['BaseHalf\'s folder', ['.bh']], ['the cache', ['.bh', 'cache']], ['the kept versions', ['.bh', 'cache', 'kept']], ['the card information', ['.bh', 'mirror']]] as const) {
		test(`a delete is refused in plain words, and nothing is moved, where ${what} is a link`, async () => {
			await link(joinPath(workspace, ...at), outside);
			const refused = await service.deleteItems([joinPath(workspace, 'note.md')], { label: 'Delete note.md' }).then(() => undefined, (error: Error) => error.message);
			assert.deepStrictEqual({ refused, outside: await provider.tree(outside), note: (await provider.tree(workspace))['note.md'] }, {
				refused: refusal,
				outside: ofOthers,
				note: '# Note\n'
			});
		});
	}
});
