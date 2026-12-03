/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { VSBuffer } from '../../../../../base/common/buffer.js';
import { DisposableStore } from '../../../../../base/common/lifecycle.js';
import { Schemas } from '../../../../../base/common/network.js';
import { joinPath, relativePath } from '../../../../../base/common/resources.js';
import { URI } from '../../../../../base/common/uri.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { FileService } from '../../../../../platform/files/common/fileService.js';
import { FileSystemProviderCapabilities, FileType, IFileDeleteOptions, IFileService, IStat } from '../../../../../platform/files/common/files.js';
import { InMemoryFileSystemProvider } from '../../../../../platform/files/common/inMemoryFilesystemProvider.js';
import { NullLogService } from '../../../../../platform/log/common/log.js';
import { BASEHALF_NOTE_FILE_RELEASE_MS, baseHalfReleaseUnmentionedNoteFiles, IBaseHalfNoteFileScanLimits } from '../../common/basehalfNoteFileRetention.js';

const WORKSPACE = URI.file('/workspace');
const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 10, 3);
const NOTES = '.bh/cache/note-files.json';

/** A disk with a Trash: what goes there is listed, and leaves the disk. */
class TrashingFileSystemProvider extends InMemoryFileSystemProvider {
	readonly trashed: string[] = [];
	/** Text written into a file right after its first read, as an edit while the scan runs. */
	readonly afterFirstRead = new Map<string, string>();
	/** Paths that are symbolic links. */
	readonly links = new Set<string>();
	/** Folders whose items cannot be listed. */
	readonly unlistable = new Set<string>();
	/** Files that cannot be read. */
	readonly unreadable = new Set<string>();

	override get capabilities(): FileSystemProviderCapabilities {
		return super.capabilities | FileSystemProviderCapabilities.Trash;
	}

	override async stat(resource: URI): Promise<IStat> {
		const stat = await super.stat(resource);
		return this.links.has(resource.path) ? { ...stat, type: stat.type | FileType.SymbolicLink } : stat;
	}

	override async readdir(resource: URI): Promise<[string, FileType][]> {
		if (this.unlistable.has(resource.path)) {
			throw new Error('no permission');
		}
		const entries = await super.readdir(resource);
		return entries.map(([name, type]) => [name, this.links.has(`${resource.path}/${name}`) ? type | FileType.SymbolicLink : type]);
	}

	override async delete(resource: URI, opts: IFileDeleteOptions): Promise<void> {
		if (opts.useTrash) {
			this.trashed.push(relativePath(WORKSPACE, resource)!);
		}
		return super.delete(resource, { ...opts, useTrash: false });
	}

	override async readFile(resource: URI): Promise<Uint8Array> {
		if (this.unreadable.has(resource.path)) {
			throw new Error('no permission');
		}
		const value = await super.readFile(resource);
		const later = this.afterFirstRead.get(resource.path);
		if (later !== undefined) {
			this.afterFirstRead.delete(resource.path);
			await this.writeFile(resource, VSBuffer.fromString(later).buffer, { create: false, overwrite: true, unlock: false, atomic: false });
		}
		return value;
	}
}

suite('BaseHalfNoteFileRetention', () => {
	const disposables = ensureNoDisposablesAreLeakedInTestSuite();

	async function open(files: Record<string, string>) {
		const store = disposables.add(new DisposableStore());
		const fileService = store.add(new FileService(new NullLogService()));
		const provider = store.add(new TrashingFileSystemProvider());
		store.add(fileService.registerProvider(Schemas.file, provider));
		for (const [path, content] of Object.entries(files)) {
			await fileService.writeFile(joinPath(WORKSPACE, ...path.split('/')), VSBuffer.fromString(content));
		}
		const scan = (now: number, options: { readonly openTexts?: readonly string[]; readonly limits?: IBaseHalfNoteFileScanLimits; readonly trash?: boolean } = {}) => baseHalfReleaseUnmentionedNoteFiles({
			fileService,
			logService: new NullLogService(),
			trash: options.trash ?? true,
			now: () => now,
			openTexts: () => options.openTexts ?? [],
			limits: options.limits,
		}, WORKSPACE);
		return { fileService, provider, scan, files: () => tree(fileService), notes: async () => JSON.parse((await fileService.readFile(joinPath(WORKSPACE, ...NOTES.split('/')))).value.toString()) };
	}

	async function tree(fileService: IFileService): Promise<string[]> {
		const out: string[] = [];
		const stack = [WORKSPACE];
		while (stack.length) {
			const stat = await fileService.resolve(stack.pop()!).catch(() => undefined);
			for (const child of stat?.children ?? []) {
				if (child.isDirectory) {
					stack.push(child.resource);
				} else {
					out.push(relativePath(WORKSPACE, child.resource)!);
				}
			}
		}
		return out.filter(path => !path.startsWith('.bh/cache/') && path !== '.bh/.gitignore').sort();
	}

	test('a file that a note mentions stays; one nothing mentions for 30 days goes to the Trash, a folder none of whose files is mentioned as one item', async () => {
		const workspace = await open({
			'notes/a.md': '![x](../.bh/attachments/aaaaaaaaaa/x%20y.png)\n',
			'b.md': 'no files\n',
			'.bh/attachments/aaaaaaaaaa/x y.png': 'kept',
			'.bh/attachments/aaaaaaaaaa/gone.png': 'released alone',
			'.bh/attachments/bbbbbbbbbb/one.pdf': 'released with its folder',
			'.bh/attachments/bbbbbbbbbb/two.pdf': 'released with its folder',
		});

		const first = await workspace.scan(NOW);
		const notedAt = (await workspace.notes()).unmentioned;
		const early = await workspace.scan(NOW + BASEHALF_NOTE_FILE_RELEASE_MS - DAY);
		const due = await workspace.scan(NOW + BASEHALF_NOTE_FILE_RELEASE_MS);

		assert.deepStrictEqual({
			first: first.outcome,
			notedAt,
			early: early.outcome,
			due,
			trashed: workspace.provider.trashed.sort(),
			files: await workspace.files(),
			notes: (await workspace.notes()).unmentioned
		}, {
			first: 'noted',
			notedAt: { '.bh/attachments/aaaaaaaaaa/gone.png': NOW, '.bh/attachments/bbbbbbbbbb/one.pdf': NOW, '.bh/attachments/bbbbbbbbbb/two.pdf': NOW },
			early: 'noted',
			due: { outcome: 'released', released: ['.bh/attachments/aaaaaaaaaa/gone.png', '.bh/attachments/bbbbbbbbbb'] },
			trashed: ['.bh/attachments/aaaaaaaaaa/gone.png', '.bh/attachments/bbbbbbbbbb'],
			files: ['.bh/attachments/aaaaaaaaaa/x y.png', 'b.md', 'notes/a.md'],
			notes: {}
		});
	});

	test('a mention counts as written, percent-encoded, in NFD, in HTML, in the kept versions, and in the open text of a note; a file mentioned again loses its note', async () => {
		const workspace = await open({
			'a.md': '<img src="../.bh/attachments/cccccccccc/%E6%8A%A5%E5%91%8A.png">\n[x](.bh%2Fattachments%2Fcccccccccc%2Fplain.pdf)\n',
			'b.txt': `.bh/attachments/cccccccccc/${'é'}tude.m4a`,
			'.bh/cache/kept/window/deleted.md': '![d](.bh/attachments/cccccccccc/deleted.png)\n',
			'.bh/attachments/cccccccccc/报告.png': '',
			'.bh/attachments/cccccccccc/plain.pdf': '',
			'.bh/attachments/cccccccccc/étude.m4a': '',
			'.bh/attachments/cccccccccc/deleted.png': '',
			'.bh/attachments/cccccccccc/open.png': '',
			'.bh/attachments/cccccccccc/back.png': '',
			[NOTES]: JSON.stringify({ unmentioned: { '.bh/attachments/cccccccccc/back.png': NOW - 40 * DAY } }),
		});
		await workspace.fileService.writeFile(joinPath(WORKSPACE, 'c.md'), VSBuffer.fromString('![back](.bh/attachments/cccccccccc/back.png)\n'));

		const result = await workspace.scan(NOW, { openTexts: ['![o](.bh/attachments/cccccccccc/open.png)'] });

		assert.deepStrictEqual({ result, notes: (await workspace.notes()).unmentioned }, { result: { outcome: 'noted', released: [] }, notes: {} });
	});

	test('a scan runs at most once a day and by one window at a time; a stale lock is taken over', async () => {
		const workspace = await open({ 'a.md': '', '.bh/attachments/dddddddddd/x.png': '' });

		const first = await workspace.scan(NOW);
		const again = await workspace.scan(NOW + DAY - 1);
		await workspace.fileService.writeFile(joinPath(WORKSPACE, '.bh', 'cache', 'note-files.lock'), VSBuffer.fromString(String(NOW + DAY)));
		const locked = await workspace.scan(NOW + DAY + 60_000);
		const stale = await workspace.scan(NOW + DAY + 6 * 60_000);

		assert.deepStrictEqual([first.outcome, again.outcome, locked.outcome, stale.outcome, await workspace.fileService.exists(joinPath(WORKSPACE, '.bh', 'cache', 'note-files.lock'))], ['noted', 'recent', 'locked', 'noted', false]);
	});

	test('a run that could not read everything, met a file kept in the cloud, or reached a limit notes and releases nothing; a marked folder and one without .bh are not scanned', async () => {
		const files = { 'a.md': 'x'.repeat(100), '.bh/attachments/eeeeeeeeee/x.png': '' };
		const limited = await open(files);
		await limited.scan(NOW - BASEHALF_NOTE_FILE_RELEASE_MS);
		await limited.fileService.writeFile(joinPath(WORKSPACE, '.bh', 'attachments', 'eeeeeeeeee', 'new.png'), VSBuffer.fromString(''));
		const limit = await limited.scan(NOW, { limits: { files: 10, fileBytes: 50, totalBytes: 1000 } });
		const unreadable = await open(files);
		unreadable.provider.unreadable.add('/workspace/a.md');
		const unread = await unreadable.scan(NOW);
		const mention = await open({ 'b.md': '![](.bh/attachments/eeeeeeeeee/x.png)', ...files, [NOTES]: JSON.stringify({ unmentioned: { '.bh/attachments/eeeeeeeeee/x.png': NOW - 40 * DAY } }) });
		mention.provider.unreadable.add('/workspace/a.md');
		const mentioned = await mention.scan(NOW);
		const cloud = await open({ ...files, '.b.md.icloud': '', [NOTES]: JSON.stringify({ unmentioned: { '.bh/attachments/eeeeeeeeee/x.png': NOW - 40 * DAY } }) });
		const inCloud = await cloud.scan(NOW);
		const marked = await open({ ...files, '.basehalf-no-workspace-setup': '' });
		const bare = await open({ 'a.md': '' });

		assert.deepStrictEqual({
			limit: [limit, await limited.notes(), await limited.fileService.exists(joinPath(WORKSPACE, '.bh', 'attachments', 'eeeeeeeeee', 'x.png'))],
			unread: [unread, await unreadable.notes()],
			mentioned: [mentioned, await mention.notes()],
			cloud: [inCloud.outcome, await cloud.fileService.exists(joinPath(WORKSPACE, '.bh', 'attachments', 'eeeeeeeeee', 'x.png'))],
			marked: (await marked.scan(NOW)).outcome,
			bare: [(await bare.scan(NOW)).outcome, await bare.files()],
		}, {
			// The note from before stays, and none is made; the day's scan is done all the same.
			limit: [{ outcome: 'limit', released: [] }, { scanned: NOW, unmentioned: { '.bh/attachments/eeeeeeeeee/x.png': NOW - BASEHALF_NOTE_FILE_RELEASE_MS } }, true],
			unread: [{ outcome: 'unread', released: [] }, { scanned: NOW, unmentioned: {} }],
			// A mention that was read takes the note away.
			mentioned: [{ outcome: 'unread', released: [] }, { scanned: NOW, unmentioned: {} }],
			cloud: ['cloud', true],
			marked: 'marked',
			bare: ['none', ['a.md']],
		});
	});

	test('a folder with .bh/ but no store and no noted file writes nothing at a scan, so that opening it writes only layouts (rule 37)', async () => {
		const workspace = await open({ 'a.md': '# A\n', '.bh/canvas.yaml': 'cards: []\n' });

		const result = await workspace.scan(NOW);

		assert.deepStrictEqual({
			outcome: result.outcome,
			cache: await workspace.fileService.exists(joinPath(WORKSPACE, '.bh', 'cache')),
			files: await workspace.files(),
		}, {
			outcome: 'empty',
			cache: false,
			files: ['.bh/canvas.yaml', 'a.md'],
		});
	});

	test('just before a release, a file that changed since the scan is read again; without the Trash a released file is deleted with its edit record', async () => {
		const workspace = await open({
			'late.md': 'nothing yet\n',
			'.bh/attachments/ffffffffff/late.png': '',
			'.bh/attachments/gggggggggg/edited.png': '',
			'.bh/mirror/.bh/attachments/gggggggggg/edited.png/edit.yaml': 'original: original.png\n',
			[NOTES]: JSON.stringify({ unmentioned: { '.bh/attachments/ffffffffff/late.png': NOW - 40 * DAY, '.bh/attachments/gggggggggg/edited.png': NOW - 40 * DAY } }),
		});
		workspace.provider.afterFirstRead.set('/workspace/late.md', 'now it links ![l](.bh/attachments/ffffffffff/late.png) after a longer while\n');

		const result = await workspace.scan(NOW, { trash: false });

		assert.deepStrictEqual({ result, trashed: workspace.provider.trashed, files: await workspace.files() }, {
			result: { outcome: 'released', released: ['.bh/attachments/gggggggggg'] },
			trashed: [],
			files: ['.bh/attachments/ffffffffff/late.png', 'late.md']
		});
	});

	test('nothing is written, taken for a store, or deleted through a symbolic link', async () => {
		const files = {
			'a.md': 'nothing\n',
			'.bh/attachments/hhhhhhhhhh/x.png': 'x',
			'.bh/mirror/.bh/attachments/hhhhhhhhhh/x.png/edit.yaml': 'original: original.png\n',
			[NOTES]: JSON.stringify({ unmentioned: { '.bh/attachments/hhhhhhhhhh/x.png': NOW - 40 * DAY } }),
		};
		const result: Record<string, unknown> = {};
		for (const link of ['.bh/cache', '.bh/cache/note-files.lock', NOTES, '.bh/attachments', '.bh/mirror', '.bh/mirror/.bh/attachments/hhhhhhhhhh']) {
			const workspace = await open(link.endsWith('.lock') ? { ...files, [link]: 'not of BaseHalf' } : files);
			workspace.provider.links.add(joinPath(WORKSPACE, ...link.split('/')).path);
			const before = [await workspace.files(), JSON.stringify(await workspace.notes())];
			const scanned = await workspace.scan(NOW);
			result[link] = [
				scanned.outcome,
				scanned.released,
				workspace.provider.trashed,
				JSON.stringify(await workspace.files()) === JSON.stringify(before[0]),
				JSON.stringify(await workspace.notes()) === before[1],
				await workspace.fileService.exists(joinPath(WORKSPACE, '.bh', 'cache', 'note-files.lock')),
			];
		}

		assert.deepStrictEqual(result, {
			'.bh/cache': ['unread', [], [], true, true, false],
			'.bh/cache/note-files.lock': ['unread', [], [], true, true, true],
			'.bh/cache/note-files.json': ['unread', [], [], true, true, false],
			// No store: only the note of a file that is in none goes.
			'.bh/attachments': ['noted', [], [], true, false, false],
			// The file waits: its edit record could not go with it.
			'.bh/mirror': ['noted', [], [], true, false, false],
			'.bh/mirror/.bh/attachments/hhhhhhhhhh': ['noted', [], [], true, false, false],
		});
	});

	test('a folder that cannot be listed may hold the note that mentions a file: nothing is released', async () => {
		const workspace = await open({
			'notes/a.md': '![x](../.bh/attachments/iiiiiiiiii/x.png)\n',
			'.bh/attachments/iiiiiiiiii/x.png': 'x',
			[NOTES]: JSON.stringify({ unmentioned: { '.bh/attachments/iiiiiiiiii/x.png': NOW - 40 * DAY } }),
		});
		workspace.provider.unlistable.add('/workspace/notes');

		const unread = await workspace.scan(NOW);
		workspace.provider.unlistable.clear();
		const read = await workspace.scan(NOW + 2 * DAY);

		assert.deepStrictEqual({ unread, read, trashed: workspace.provider.trashed, files: await workspace.files(), notes: (await workspace.notes()).unmentioned }, {
			unread: { outcome: 'unread', released: [] },
			read: { outcome: 'noted', released: [] },
			trashed: [],
			files: ['.bh/attachments/iiiiiiiiii/x.png', 'notes/a.md'],
			notes: {},
		});
	});
});
