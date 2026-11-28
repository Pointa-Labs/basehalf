/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { Emitter, Event } from '../../../../base/common/event.js';
import { Disposable, IDisposable } from '../../../../base/common/lifecycle.js';
import { isEqualOrParent } from '../../../../base/common/resources.js';
import { URI } from '../../../../base/common/uri.js';
import { IFileService } from '../../../../platform/files/common/files.js';
import { IBaseHalfWorldUsedFileRead } from './basehalfWorldUsedFiles.js';
import { baseHalfWorldVersion } from './basehalfWorlds.js';

/** A file that pictures were made with, which a window follows while it has the picture of one of them. */
interface IBaseHalfWorldFollowedFile {
	readonly resource: URI;
	/**
	 * The worlds and boards that were read with it, by the names of their
	 * entries, each with the version of the file that its picture is of:
	 * nothing for a file that was not there. A change of the file counts for
	 * one of them when the file has another version than this, so that one
	 * change told twice counts once.
	 */
	readonly owners: Map<string, string | undefined>;
	readonly watch: IDisposable;
}

/**
 * The files that the pictures of a window were made with, beside the file
 * each picture is of: the files a world uses (docs/specs/worlds.md, "Objects
 * from other files" and "A board in a world") and the files a world or a
 * board shares sizes with ("Sizes that files share"). The service of the
 * pictures of worlds and the one of boards each follow theirs here, and are
 * told when one of them changed, appeared, or went: the picture the window
 * has is then of what the file held before.
 */
export class BaseHalfWorldFollowedFiles extends Disposable {

	private readonly onDidChangeEmitter = this._register(new Emitter<URI>());
	/** A file that a picture was made with has another version than the picture is of. The event names the world or the board file of the picture. */
	readonly onDidChange: Event<URI> = this.onDidChangeEmitter.event;

	/** How often a followed file changed since the window opened, by the picture's key. */
	private readonly rounds = new Map<string, number>();
	/** The worlds and boards that were read with other files, each with the files it was last found to be read with. */
	private readonly followed = new Map<string, { readonly resource: URI; readonly files: ReadonlySet<string> }>();
	/** The followed files, by their addresses. */
	private readonly files = new Map<string, IBaseHalfWorldFollowedFile>();

	constructor(private readonly fileService: IFileService) {
		super();
		// A file that changed on disk, and one that this window moved, deleted, or wrote.
		this._register(this.fileService.onDidFilesChange(event => void this.changed(file => event.contains(file))));
		this._register(this.fileService.onDidRunOperation(event => void this.changed(file => isEqualOrParent(file, event.resource) || (!!event.target && isEqualOrParent(file, event.target.resource)))));
	}

	override dispose(): void {
		for (const file of this.files.values()) {
			file.watch.dispose();
		}
		this.files.clear();
		this.followed.clear();
		super.dispose();
	}

	/**
	 * How often a file that a picture was made with changed before now. A
	 * picture asked for after a change is another one than before it.
	 */
	round(key: string): number {
		return this.rounds.get(key) ?? 0;
	}

	/**
	 * Follows the files a world or a board was found to be read with, in
	 * place of those it was read with before, each at the version its picture
	 * is of. Each is watched while something followed is read with it, since
	 * a file outside the workspace folder is watched by nothing else.
	 */
	follow(key: string, resource: URI, files: readonly IBaseHalfWorldUsedFileRead[]): void {
		const next = new Map(files.map(file => [file.resource.toString(), file]));
		for (const id of this.followed.get(key)?.files ?? []) {
			const file = this.files.get(id);
			if (file && !next.has(id)) {
				file.owners.delete(key);
				if (file.owners.size === 0) {
					file.watch.dispose();
					this.files.delete(id);
				}
			}
		}
		for (const [id, file] of next) {
			let followed = this.files.get(id);
			if (!followed) {
				followed = { resource: file.resource, owners: new Map(), watch: this.fileService.watch(file.resource) };
				this.files.set(id, followed);
			}
			followed.owners.set(key, file.version);
		}
		if (next.size > 0) {
			this.followed.set(key, { resource, files: new Set(next.keys()) });
		} else {
			this.followed.delete(key);
		}
	}

	/** The version a file has now; nothing for a file that is not there. */
	async versionNow(file: URI): Promise<string | undefined> {
		try {
			return baseHalfWorldVersion(await this.fileService.resolve(file, { resolveMetadata: true }));
		} catch {
			return undefined;
		}
	}

	/**
	 * Files changed: each world or board that was read with one of them at
	 * another version has another picture from now on, and who draws its card
	 * is told, once for all its files that changed together.
	 */
	private async changed(changed: (file: URI) => boolean): Promise<void> {
		const files = [...this.files.values()].filter(file => changed(file.resource));
		if (files.length === 0) {
			return;
		}
		const versions = await Promise.all(files.map(file => this.versionNow(file.resource)));
		if (this._store.isDisposed) {
			return;
		}
		const owners = new Set<string>();
		files.forEach((file, index) => {
			for (const [key, version] of file.owners) {
				if (version !== versions[index]) {
					file.owners.set(key, versions[index]);
					owners.add(key);
				}
			}
		});
		for (const key of owners) {
			const owner = this.followed.get(key);
			if (owner) {
				this.rounds.set(key, (this.rounds.get(key) ?? 0) + 1);
				this.onDidChangeEmitter.fire(owner.resource);
			}
		}
	}
}
