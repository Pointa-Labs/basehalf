/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { VSBuffer } from '../../../../../base/common/buffer.js';
import { DisposableStore } from '../../../../../base/common/lifecycle.js';
import { Schemas } from '../../../../../base/common/network.js';
import { isEqualOrParent, joinPath, relativePath } from '../../../../../base/common/resources.js';
import { URI } from '../../../../../base/common/uri.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { IBaseHalfFileClonesService } from '../../../../../platform/basehalfFiles/common/basehalfFileClones.js';
import { FileService } from '../../../../../platform/files/common/fileService.js';
import { FileType, IStat } from '../../../../../platform/files/common/files.js';
import { InMemoryFileSystemProvider } from '../../../../../platform/files/common/inMemoryFilesystemProvider.js';
import { NullLogService } from '../../../../../platform/log/common/log.js';
import { baseHalfCopyNoteFiles } from '../../common/basehalfNoteFileCopies.js';

const WORKSPACE = URI.file('/workspace');

/** A disk on which some paths are symbolic links. */
class LinkingFileSystemProvider extends InMemoryFileSystemProvider {
	readonly links = new Set<string>();

	override async stat(resource: URI): Promise<IStat> {
		const stat = await super.stat(resource);
		return this.links.has(resource.path) ? { ...stat, type: stat.type | FileType.SymbolicLink } : stat;
	}

	override async readdir(resource: URI): Promise<[string, FileType][]> {
		return (await super.readdir(resource)).map(([name, type]) => [name, this.links.has(`${resource.path}/${name}`) ? type | FileType.SymbolicLink : type]);
	}
}

suite('BaseHalfNoteFileCopies', () => {
	const disposables = ensureNoDisposablesAreLeakedInTestSuite();

	async function open(files: Record<string, string>, failing: readonly string[] = [], links: readonly string[] = []) {
		const store = disposables.add(new DisposableStore());
		const fileService = store.add(new FileService(new NullLogService()));
		const provider = store.add(new LinkingFileSystemProvider());
		store.add(fileService.registerProvider(Schemas.file, provider));
		for (const link of links) {
			provider.links.add(joinPath(WORKSPACE, ...link.split('/')).path);
		}
		for (const [path, content] of Object.entries(files)) {
			await fileService.writeFile(joinPath(WORKSPACE, ...path.split('/')), VSBuffer.fromString(content));
		}
		// Clones as the disk's own clone does, never over a file that is there; a file named in `failing` fills the disk.
		const fileClonesService = {
			_serviceBrand: undefined,
			clone: async (source: URI, target: URI) => {
				if (failing.some(name => source.path.endsWith(name))) {
					throw new Error('ENOSPC: no space left on device');
				}
				if (await fileService.exists(target)) {
					throw new Error('EEXIST: file already exists');
				}
				await fileService.copy(source, target, false);
			}
		} as unknown as IBaseHalfFileClonesService;
		const services = { fileService, fileClonesService, workspaceFolderOf: (resource: URI) => isEqualOrParent(resource, WORKSPACE) ? WORKSPACE : undefined };
		const at = (path: string) => path.startsWith('/') ? URI.file(path) : joinPath(WORKSPACE, ...path.split('/'));
		const copy = async (source: string, target: string) => {
			await fileService.copy(at(source), at(target), false);
			return baseHalfCopyNoteFiles(services, [{ source: at(source), target: at(target) }]);
		};
		// A file of another workspace, as an import reads it.
		const elsewhere = (path: string, content: string) => fileService.writeFile(URI.file(path), VSBuffer.fromString(content));
		const tree = async () => {
			const files: Record<string, string> = {};
			const walk = async (folder: URI) => {
				for (const child of (await fileService.resolve(folder)).children ?? []) {
					if (child.isDirectory) {
						await walk(child.resource);
					} else {
						files[relativePath(WORKSPACE, child.resource)!] = (await fileService.readFile(child.resource)).value.toString();
					}
				}
			};
			await walk(WORKSPACE);
			return files;
		};
		return { copy, elsewhere, tree };
	}

	/** The tree with each new folder of the store named by the order it first shows in. */
	function named(files: Record<string, string>): Record<string, string> {
		const folders = new Map<string, string>();
		const name = (text: string) => text.replace(/attachments\/([a-z0-9]{10})\//g, (whole, folder: string) => {
			if (/^(?<letter>[a-z])\k<letter>{9}$/.test(folder)) {
				return whole;
			}
			if (!folders.has(folder)) {
				folders.set(folder, `<new${folders.size + 1}>`);
			}
			return `attachments/${folders.get(folder)}/`;
		});
		return Object.fromEntries(Object.entries(files).filter(([path]) => !path.endsWith('.gitignore')).map(([path, content]) => [name(path), name(content)]).sort(([a], [b]) => a.localeCompare(b)));
	}

	test('a copied note gets its own folder of clones and edit records, its links pointed at them from its place; the original is untouched', async () => {
		const note = '![a](.bh/attachments/aaaaaaaaaa/a%20b.png)\n\n<video src=".bh/attachments/aaaaaaaaaa/clip.mp4" controls></video>\n\n[again](<.bh/attachments/aaaaaaaaaa/a b.png>) [gone](.bh/attachments/aaaaaaaaaa/gone.pdf) [other](other.md)\n';
		const workspace = await open({
			'note.md': note,
			'other.md': '',
			'.bh/attachments/aaaaaaaaaa/a b.png': 'picture',
			'.bh/attachments/aaaaaaaaaa/clip.mp4': 'clip',
			'.bh/mirror/.bh/attachments/aaaaaaaaaa/a b.png/edit.yaml': 'original: original.png\n',
			'.bh/mirror/.bh/attachments/aaaaaaaaaa/a b.png/original.png': 'first',
		});
		const failed = await workspace.copy('note.md', 'deep/copy.md');
		assert.deepStrictEqual({ failed, tree: named(await workspace.tree()) }, {
			failed: [],
			tree: {
				'.bh/attachments/<new1>/a b.png': 'picture',
				'.bh/attachments/<new1>/clip.mp4': 'clip',
				'.bh/attachments/aaaaaaaaaa/a b.png': 'picture',
				'.bh/attachments/aaaaaaaaaa/clip.mp4': 'clip',
				'.bh/mirror/.bh/attachments/<new1>/a b.png/edit.yaml': 'original: original.png\n',
				'.bh/mirror/.bh/attachments/<new1>/a b.png/original.png': 'first',
				'.bh/mirror/.bh/attachments/aaaaaaaaaa/a b.png/edit.yaml': 'original: original.png\n',
				'.bh/mirror/.bh/attachments/aaaaaaaaaa/a b.png/original.png': 'first',
				'deep/copy.md': '![a](../.bh/attachments/<new1>/a%20b.png)\n\n<video src="../.bh/attachments/<new1>/clip.mp4" controls></video>\n\n[again](../.bh/attachments/<new1>/a%20b.png) [gone](.bh/attachments/aaaaaaaaaa/gone.pdf) [other](other.md)\n',
				'note.md': note,
				'other.md': '',
			},
		});
	});

	test('a note imported from another workspace gets its own folder of clones, each with the edit record that the nearest folder above it keeps (rule 33)', async () => {
		const workspace = await open({});
		await workspace.elsewhere('/other/notes/n.md', '![p](../.bh/attachments/bbbbbbbbbb/p.png)\n');
		await workspace.elsewhere('/other/.bh/attachments/bbbbbbbbbb/p.png', 'p');
		await workspace.elsewhere('/other/.bh/mirror/.bh/attachments/bbbbbbbbbb/p.png/edit.yaml', 'original: original.png\n');
		await workspace.elsewhere('/other/.bh/mirror/.bh/attachments/bbbbbbbbbb/p.png/original.png', 'first');

		const failed = await workspace.copy('/other/notes/n.md', 'n.md');
		assert.deepStrictEqual({ failed, tree: named(await workspace.tree()) }, {
			failed: [],
			tree: {
				'.bh/attachments/<new1>/p.png': 'p',
				'.bh/mirror/.bh/attachments/<new1>/p.png/edit.yaml': 'original: original.png\n',
				'.bh/mirror/.bh/attachments/<new1>/p.png/original.png': 'first',
				'n.md': '![p](.bh/attachments/<new1>/p.png)\n',
			},
		});
	});

	test('nothing is cloned that is a symbolic link or behind one: a stored file stays the original\'s, and a copy has no edit record', async () => {
		const result: Record<string, unknown> = {};
		for (const link of ['.bh/attachments/aaaaaaaaaa', '.bh/attachments/aaaaaaaaaa/p.png', '.bh/mirror', '.bh/mirror/.bh/attachments/aaaaaaaaaa', '.bh/mirror/.bh/attachments/aaaaaaaaaa/p.png', '.bh/mirror/.bh/attachments/aaaaaaaaaa/p.png/original.png', '.bh/mirror/.bh/attachments/aaaaaaaaaa/p.png/more']) {
			const workspace = await open({
				'note.md': '![p](.bh/attachments/aaaaaaaaaa/p.png)\n',
				'.bh/attachments/aaaaaaaaaa/p.png': 'picture',
				'.bh/mirror/.bh/attachments/aaaaaaaaaa/p.png/edit.yaml': 'original: original.png\n',
				'.bh/mirror/.bh/attachments/aaaaaaaaaa/p.png/original.png': 'first',
				'.bh/mirror/.bh/attachments/aaaaaaaaaa/p.png/more/one.txt': 'one',
			}, [], [link]);
			const failed = await workspace.copy('note.md', 'copy.md');
			const tree = named(await workspace.tree());
			result[link] = [failed.length, tree['copy.md'].includes('aaaaaaaaaa'), Object.keys(tree).filter(path => path.includes('<new1>'))];
		}
		const copy = '.bh/attachments/<new1>/p.png';
		const record = (name: string) => `.bh/mirror/.bh/attachments/<new1>/p.png/${name}`;
		assert.deepStrictEqual(result, {
			'.bh/attachments/aaaaaaaaaa': [1, true, []],
			'.bh/attachments/aaaaaaaaaa/p.png': [1, true, []],
			'.bh/mirror': [0, false, [copy]],
			'.bh/mirror/.bh/attachments/aaaaaaaaaa': [0, false, [copy]],
			'.bh/mirror/.bh/attachments/aaaaaaaaaa/p.png': [0, false, [copy]],
			'.bh/mirror/.bh/attachments/aaaaaaaaaa/p.png/original.png': [0, false, [copy, record('edit.yaml'), record('more/one.txt')]],
			'.bh/mirror/.bh/attachments/aaaaaaaaaa/p.png/more': [0, false, [copy, record('edit.yaml'), record('original.png')]],
		});
	});

	test('no edit record of another workspace is cloned where a link leads: not out of its record\'s folder, and not into this workspace\'s', async () => {
		const result: Record<string, unknown> = {};
		for (const link of ['.bh/mirror', '../other/.bh/mirror', '../other/.bh/mirror/.bh/attachments/bbbbbbbbbb/p.png']) {
			const workspace = await open({ '.bh/mirror/README.md': '' }, [], [link]);
			await workspace.elsewhere('/other/n.md', '![p](.bh/attachments/bbbbbbbbbb/p.png)\n');
			await workspace.elsewhere('/other/.bh/attachments/bbbbbbbbbb/p.png', 'p');
			await workspace.elsewhere('/other/.bh/mirror/.bh/attachments/bbbbbbbbbb/p.png/edit.yaml', 'original: original.png\n');
			await workspace.elsewhere('/other/.bh/mirror/.bh/attachments/bbbbbbbbbb/p.png/original.png', 'first');
			const failed = await workspace.copy('/other/n.md', 'n.md');
			result[link] = [failed.length, Object.keys(named(await workspace.tree()))];
		}
		const copied = [0, ['.bh/attachments/<new1>/p.png', '.bh/mirror/README.md', 'n.md']];
		assert.deepStrictEqual(result, { '.bh/mirror': copied, '../other/.bh/mirror': copied, '../other/.bh/mirror/.bh/attachments/bbbbbbbbbb/p.png': copied });
	});

	test('the notes of a copied folder each get their own folder; a store the folder carries along is the copy\'s own; a file that cannot be cloned stays the original\'s, linked from the copy', async () => {
		const workspace = await open({
			'notes/a.md': '![](../.bh/attachments/aaaaaaaaaa/a.png)\n',
			'notes/sub/b.md': '![](../../.bh/attachments/bbbbbbbbbb/b.png) ![](../../.bh/attachments/bbbbbbbbbb/full.png)\n',
			'notes/repo/.git/HEAD': 'ref: refs/heads/main\n',
			'notes/repo/c.md': '![](.bh/attachments/cccccccccc/c.png)\n',
			'notes/repo/.bh/attachments/cccccccccc/c.png': 'c',
			'.bh/attachments/aaaaaaaaaa/a.png': 'a',
			'.bh/attachments/bbbbbbbbbb/b.png': 'b',
			'.bh/attachments/bbbbbbbbbb/full.png': 'full',
		}, ['full.png']);
		const failed = await workspace.copy('notes', 'copied');
		const tree = named(await workspace.tree());
		assert.deepStrictEqual({ failed: failed.map(resource => relativePath(WORKSPACE, resource)), copies: Object.fromEntries(Object.entries(tree).filter(([path]) => path.startsWith('copied/') && /\.(?:md|png)$/.test(path) || path.includes('<new'))) }, {
			failed: ['copied/sub/b.md'],
			copies: {
				'.bh/attachments/<new1>/a.png': 'a',
				'.bh/attachments/<new2>/b.png': 'b',
				'copied/a.md': '![](../.bh/attachments/<new1>/a.png)\n',
				'copied/repo/.bh/attachments/cccccccccc/c.png': 'c',
				'copied/repo/c.md': '![](.bh/attachments/cccccccccc/c.png)\n',
				'copied/sub/b.md': '![](../../.bh/attachments/<new2>/b.png) ![](../../.bh/attachments/bbbbbbbbbb/full.png)\n',
			},
		});
	});
});
