/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { VSBuffer } from '../../../../base/common/buffer.js';
import { getErrorMessage } from '../../../../base/common/errors.js';
import { Emitter, Event } from '../../../../base/common/event.js';
import { Disposable, IDisposable } from '../../../../base/common/lifecycle.js';
import { isEqualOrParent, joinPath } from '../../../../base/common/resources.js';
import { URI } from '../../../../base/common/uri.js';
import { localize } from '../../../../nls.js';
import { IBaseHalfWorld } from '../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { BASEHALF_WORLD_BODY_COLOR, BASEHALF_WORLD_PICTURE_EDGE } from '../../../../platform/basehalfWorlds/common/basehalfWorldMeshFiles.js';
import { readBaseHalfWorld } from '../../../../platform/basehalfWorlds/common/basehalfWorldReader.js';
import { IBaseHalfWorldPictureData } from '../../../../platform/basehalfWorlds/common/basehalfWorldWorkerProtocol.js';
import { IEnvironmentService } from '../../../../platform/environment/common/environment.js';
import { FileOperationError, FileOperationResult, IFileService } from '../../../../platform/files/common/files.js';
import { InstantiationType, registerSingleton } from '../../../../platform/instantiation/common/extensions.js';
import { createDecorator } from '../../../../platform/instantiation/common/instantiation.js';
import { ILogService } from '../../../../platform/log/common/log.js';
import {
	BASEHALF_WORLD_PICTURE_CACHE_FOLDER,
	baseHalfWorldPictureEntryHolds,
	baseHalfWorldPictureKey,
	baseHalfWorldPictureStamp,
	baseHalfWorldPictureVersion,
	IBaseHalfWorldPictureEntry,
	IBaseHalfWorldPictureProblem,
	IBaseHalfWorldPictureUsedFile,
	isBaseHalfWorldPictureEntryKept,
	parseBaseHalfWorldPictureEntry,
	serializeBaseHalfWorldPictureEntry
} from '../common/basehalfWorldPictureCache.js';
import { BASEHALF_WORLD_FILE_MAX_BYTES, baseHalfWorldFileText, IBaseHalfWorldUsedFileRead, readBaseHalfWorldUsedFiles } from '../common/basehalfWorldUsedFiles.js';
import { BASEHALF_WORLD_CARD_RATIO, BASEHALF_WORLD_PICTURE_WIDTH, baseHalfWorldVersion } from '../common/basehalfWorlds.js';
import { IBaseHalfWorldBuilt, IBaseHalfWorldEngineService } from './basehalfWorldEngineService.js';

/** At most this many pictures are made at a time. The engine builds one world at a time. */
const PICTURES_AT_A_TIME = 2;
const ENTRY_MAX_BYTES = 64 * 1024;
/** A build whose place a newer one took is asked again, at most this often for one picture. */
const REPLACED_BUILDS_LIMIT = 8;
/**
 * How much of the picture its file keeps, from 0 to 1. At 1 every point is as
 * the engine drew it, so the colours of a world are its own on the card too.
 * Measured on 2026-11-29 for a picture 960 wide: 12 ms and 40 KB at 1, 28 ms
 * and 20 KB at 0.92.
 */
const PICTURE_QUALITY = 1;

export const IBaseHalfWorldPictureService = createDecorator<IBaseHalfWorldPictureService>('baseHalfWorldPictureService');

/** The picture of a world, as its card draws it (docs/specs/worlds.md, "The card"). */
export interface IBaseHalfWorldCardPicture {
	/** The picture, for the window's file protocol, clear where no body is; none for a world that shows words in its place. */
	readonly picture?: { readonly resource: URI; readonly width: number; readonly height: number };
	/** Whether every object was found, every step built, every body is one closed solid, and no two objects share space. A card marks a world in which this is not so. */
	readonly ok: boolean;
	/** How many steps failed. */
	readonly failedSteps: number;
	/** How many bodies are not closed solids. */
	readonly openBodies: number;
	/** How many bodies are closed and in several pieces that do not touch. */
	readonly piecedBodies: number;
	/** How many objects could not be taken from their file. */
	readonly failedObjects: number;
	/** How many pairs of objects share space. */
	readonly interferences: number;
	/** Why there is no picture. */
	readonly problem?: IBaseHalfWorldPictureProblem;
}

export interface IBaseHalfWorldPictureService {
	readonly _serviceBrand: undefined;
	/**
	 * A file that a world uses changed, appeared, or went
	 * (docs/specs/worlds.md, "Objects from other files"): the picture this
	 * window has of the world is of what the file held before. Who draws the
	 * world's card asks for its picture again, and shows the one it has until
	 * the new one is made. The event names the world file.
	 */
	readonly onDidChangeWorld: Event<URI>;
	/** The picture of this version of a world file, when this window knows it already, so that a card draws it at once. */
	peek(resource: URI, fileVersion: string): IBaseHalfWorldCardPicture | undefined;
	/**
	 * What this window knows of a world file at the version it asked for last,
	 * which a card shows until the picture of a newer version is made.
	 */
	last(resource: URI): IBaseHalfWorldCardPicture | undefined;
	/**
	 * The picture of this version of a world file: from the cache, or built
	 * now. It never fails: a world without a picture has a problem that says
	 * why in words.
	 */
	picture(resource: URI, fileVersion: string): Promise<IBaseHalfWorldCardPicture>;
}

/** A file that worlds use, which this window follows while it has the picture of one of them. */
interface IBaseHalfWorldFollowedFile {
	readonly resource: URI;
	/**
	 * The worlds that use it, by the names of their entries, each with the
	 * version of the file that its picture is of: nothing for a file that was
	 * not there. A change of the file counts for a world when the file has
	 * another version than this, so that one change told twice counts once.
	 */
	readonly worlds: Map<string, string | undefined>;
	readonly watch: IDisposable;
}

/** What was made of one version of a world file: its entry, and the picture's file when it has one. */
interface IBaseHalfWorldPictureMade {
	readonly entry: IBaseHalfWorldPictureEntry;
	readonly bytes?: Uint8Array;
}

/**
 * Makes and keeps the pictures of worlds for their cards
 * (docs/specs/worlds.md, "The card"): the engine builds the file in its
 * worker and draws the picture, and the picture is kept in the application's
 * data folder, one entry for each path, made again when the file changes. The
 * engine's worker keeps the bodies of each file it built, so that a changed
 * file builds from its first changed step; it lets go of the oldest by itself,
 * and this service, which does not know when a card is gone, tells it nothing.
 *
 * A picture is of the world file and of the files it uses. The entry records
 * the version of each, and holds only while each has that version; in a
 * running window the service follows the files of the worlds whose pictures
 * it made, and says when one of them changed.
 */
export class BaseHalfWorldPictureService extends Disposable implements IBaseHalfWorldPictureService {
	declare readonly _serviceBrand: undefined;

	private readonly onDidChangeWorldEmitter = this._register(new Emitter<URI>());
	readonly onDidChangeWorld = this.onDidChangeWorldEmitter.event;

	private readonly folder: URI;
	/** What the window knows of each file: its picture, and what was asked for when it was made. */
	private readonly known = new Map<string, { readonly asked: string; readonly picture: IBaseHalfWorldCardPicture }>();
	private readonly loading = new Map<string, Promise<IBaseHalfWorldCardPicture>>();
	/** What was asked last of each file. Only its picture is kept, and a build it replaced answers with it. */
	private readonly newest = new Map<string, string>();
	/** How often a file that a world uses changed since the window opened, by the world. A picture asked for after a change is another one than before it. */
	private readonly rounds = new Map<string, number>();
	/** The worlds that use files, each with the files it was last found to use. */
	private readonly followed = new Map<string, { readonly resource: URI; readonly files: ReadonlySet<string> }>();
	/** The files that the followed worlds use, by their addresses. */
	private readonly usedFiles = new Map<string, IBaseHalfWorldFollowedFile>();
	private readonly turns: (() => void)[] = [];
	private running = 0;

	constructor(
		@IFileService private readonly fileService: IFileService,
		@IEnvironmentService environmentService: IEnvironmentService,
		@IBaseHalfWorldEngineService private readonly engineService: IBaseHalfWorldEngineService,
		@ILogService private readonly logService: ILogService
	) {
		super();
		this.folder = joinPath(environmentService.cacheHome, BASEHALF_WORLD_PICTURE_CACHE_FOLDER);
		// A used file that changed on disk, and one that this window moved, deleted, or wrote.
		this._register(this.fileService.onDidFilesChange(event => void this.usedFilesChanged(file => event.contains(file))));
		this._register(this.fileService.onDidRunOperation(event => void this.usedFilesChanged(file => isEqualOrParent(file, event.resource) || (!!event.target && isEqualOrParent(file, event.target.resource)))));
	}

	override dispose(): void {
		for (const file of this.usedFiles.values()) {
			file.watch.dispose();
		}
		this.usedFiles.clear();
		this.followed.clear();
		super.dispose();
	}

	peek(resource: URI, fileVersion: string): IBaseHalfWorldCardPicture | undefined {
		const key = baseHalfWorldPictureKey(resource);
		const known = this.known.get(key);
		return known?.asked === this.asked(key, baseHalfWorldPictureVersion(fileVersion)) ? known.picture : undefined;
	}

	last(resource: URI): IBaseHalfWorldCardPicture | undefined {
		return this.known.get(baseHalfWorldPictureKey(resource))?.picture;
	}

	picture(resource: URI, fileVersion: string): Promise<IBaseHalfWorldCardPicture> {
		const key = baseHalfWorldPictureKey(resource);
		const version = baseHalfWorldPictureVersion(fileVersion);
		const asked = this.asked(key, version);
		this.newest.set(key, asked);
		const known = this.known.get(key);
		if (known?.asked === asked) {
			return Promise.resolve(known.picture);
		}
		const id = `${key}\n${asked}`;
		let loading = this.loading.get(id);
		if (!loading) {
			loading = this.load(resource, key, version, asked).finally(() => this.loading.delete(id));
			this.loading.set(id, loading);
		}
		return loading;
	}

	/**
	 * What a picture is asked by: the version of the world file, and how
	 * often a file the world uses changed before. The picture of a world
	 * whose part changed is so another one than the window knows.
	 */
	private asked(key: string, version: string): string {
		return `${version}\n${this.rounds.get(key) ?? 0}`;
	}

	private async load(resource: URI, key: string, version: string, asked: string): Promise<IBaseHalfWorldCardPicture> {
		// The entry of this version needs nothing built.
		let entry = await this.readEntry(resource, key, version);
		if (!entry) {
			await this.takeTurn();
			let made: IBaseHalfWorldPictureMade | undefined;
			try {
				made = await this.make(resource, key, version, asked);
			} finally {
				this.endTurn();
			}
			// The file was asked for anew meanwhile: that picture is the file's.
			const newer = this.newer(key, asked);
			if (newer) {
				return newer;
			}
			entry = made ? await this.keep(key, made) : this.failed(version, localize('basehalf.worlds.picture.replaced', "A newer build took the place of this one."));
		}
		const picture: IBaseHalfWorldCardPicture = Object.freeze({
			...(entry.picture ? { picture: { resource: this.pictureResource(key, baseHalfWorldPictureStamp(entry)), width: entry.picture.width, height: entry.picture.height } } : {}),
			ok: entry.ok,
			failedSteps: entry.failedSteps,
			openBodies: entry.openBodies,
			piecedBodies: entry.piecedBodies,
			failedObjects: entry.failedObjects,
			interferences: entry.interferences,
			...(entry.problem ? { problem: entry.problem } : {})
		});
		// What the window knows of a file is what was asked last, also when an older picture is answered after it.
		if (this.newest.get(key) === asked) {
			this.known.set(key, { asked, picture });
		}
		return picture;
	}

	/**
	 * What the load that was asked last answers, when that is another one
	 * than this: the file, or a file it uses, changed again while this
	 * picture was made.
	 */
	private newer(key: string, asked: string): Promise<IBaseHalfWorldCardPicture> | undefined {
		const newest = this.newest.get(key);
		if (newest === undefined || newest === asked) {
			return undefined;
		}
		const loading = this.loading.get(`${key}\n${newest}`);
		if (loading) {
			return loading;
		}
		const known = this.known.get(key);
		return known?.asked === newest ? Promise.resolve(known.picture) : undefined;
	}

	//#region The files a world uses

	/**
	 * Follows the files a world was found to use, in place of those it used
	 * before, each at the version the world's picture is of. Each is watched
	 * while a followed world uses it, since a file outside the workspace
	 * folder is watched by nothing else.
	 */
	private follow(key: string, resource: URI, files: readonly IBaseHalfWorldUsedFileRead[]): void {
		const next = new Map(files.map(file => [file.resource.toString(), file]));
		for (const id of this.followed.get(key)?.files ?? []) {
			const file = this.usedFiles.get(id);
			if (file && !next.has(id)) {
				file.worlds.delete(key);
				if (file.worlds.size === 0) {
					file.watch.dispose();
					this.usedFiles.delete(id);
				}
			}
		}
		for (const [id, file] of next) {
			let used = this.usedFiles.get(id);
			if (!used) {
				used = { resource: file.resource, worlds: new Map(), watch: this.fileService.watch(file.resource) };
				this.usedFiles.set(id, used);
			}
			used.worlds.set(key, file.version);
		}
		if (next.size > 0) {
			this.followed.set(key, { resource, files: new Set(next.keys()) });
		} else {
			this.followed.delete(key);
		}
	}

	/**
	 * Files changed: each world that uses one of them at another version has
	 * another picture from now on, and who draws its card is told, once for
	 * all its files that changed together.
	 */
	private async usedFilesChanged(changed: (file: URI) => boolean): Promise<void> {
		const files = [...this.usedFiles.values()].filter(file => changed(file.resource));
		if (files.length === 0) {
			return;
		}
		const versions = await Promise.all(files.map(file => this.versionNow(file.resource)));
		if (this._store.isDisposed) {
			return;
		}
		const worlds = new Set<string>();
		files.forEach((file, index) => {
			for (const [key, version] of file.worlds) {
				if (version !== versions[index]) {
					file.worlds.set(key, versions[index]);
					worlds.add(key);
				}
			}
		});
		for (const key of worlds) {
			const world = this.followed.get(key);
			if (world) {
				this.rounds.set(key, (this.rounds.get(key) ?? 0) + 1);
				this.onDidChangeWorldEmitter.fire(world.resource);
			}
		}
	}

	/** The version a file a world uses has now; nothing for a file that is not there. */
	private async versionNow(file: URI): Promise<string | undefined> {
		try {
			return baseHalfWorldVersion(await this.fileService.resolve(file, { resolveMetadata: true }));
		} catch {
			return undefined;
		}
	}

	//#endregion

	/**
	 * Reads the file and builds it. Nothing when a build of a newer version of
	 * the file took the place of this one; a build that was replaced otherwise
	 * is asked again with what the file holds then.
	 */
	private async make(resource: URI, key: string, version: string, asked: string): Promise<IBaseHalfWorldPictureMade | undefined> {
		const nothing = { version, ok: false, failedSteps: 0, openBodies: 0, piecedBodies: 0, failedObjects: 0, interferences: 0 };
		for (let replaced = 0; replaced <= REPLACED_BUILDS_LIMIT; replaced++) {
			let text: string;
			try {
				text = (await this.fileService.readFile(resource, { limits: { size: BASEHALF_WORLD_FILE_MAX_BYTES } })).value.toString();
			} catch (error) {
				this.logService.info(`[BaseHalf] the world ${resource.toString()} was not read for its picture: ${getErrorMessage(error)}`);
				this.follow(key, resource, []);
				return { entry: { ...nothing, problem: { kind: 'unreadable', message: getErrorMessage(error) } } };
			}
			const reading = readBaseHalfWorld(baseHalfWorldFileText(text));
			if (!reading.world) {
				const first = reading.errors[0];
				this.follow(key, resource, []);
				return {
					entry: {
						...nothing,
						problem: { kind: 'file', message: first?.message ?? localize('basehalf.worlds.picture.notAWorld', "The file is not a world."), ...(first?.path ? { path: first.path } : {}), ...(first ? { line: first.line } : {}) }
					}
				};
			}
			const read = await readBaseHalfWorldUsedFiles(this.fileService, resource, reading.world);
			// Followed before the build, so that a part that changes while the world is built is noticed.
			this.follow(key, resource, read.files);
			let built: IBaseHalfWorldBuilt | undefined;
			try {
				built = await this.engineService.build(`card:${resource.toString()}`, reading.world, {
					picture: {
						width: BASEHALF_WORLD_PICTURE_WIDTH,
						height: Math.round(BASEHALF_WORLD_PICTURE_WIDTH / BASEHALF_WORLD_CARD_RATIO),
						view: 'iso',
						bodyColor: BASEHALF_WORLD_BODY_COLOR,
						edgeColor: BASEHALF_WORLD_PICTURE_EDGE
					},
					// The card's mark counts the objects that share space.
					checks: true,
					...(read.used ? { used: read.used } : {}),
					...(read.boards ? { boards: read.boards } : {})
				});
			} catch (error) {
				this.logService.warn(`[BaseHalf] the engine did not build ${resource.toString()}: ${getErrorMessage(error)}`);
				return { entry: this.failed(version, getErrorMessage(error)) };
			}
			if (built) {
				return this.madeOf(reading.world, built, version, read.files.map(file => ({ path: file.resource.path, ...(file.version !== undefined ? { version: file.version } : {}) })));
			}
			if (this.newer(key, asked)) {
				return undefined;
			}
		}
		return undefined;
	}

	/** The entry of a built world, and its picture as a file. */
	private async madeOf(world: IBaseHalfWorld, built: IBaseHalfWorldBuilt, version: string, used: readonly IBaseHalfWorldPictureUsedFile[]): Promise<IBaseHalfWorldPictureMade> {
		let failedSteps = 0;
		let openBodies = 0;
		let piecedBodies = 0;
		let failedObjects = 0;
		let firstFailed: IBaseHalfWorldPictureProblem | undefined;
		for (const object of built.objects) {
			if (object.error !== undefined) {
				// An object that could not be taken from its file: the error names the file, and its place is where the world names it.
				failedObjects++;
				const written = world.objects.find(candidate => candidate.name === object.name);
				firstFailed ??= { kind: 'nothingBuilt', message: object.error, ...(written ? { path: written.path, line: written.line } : {}) };
				continue;
			}
			const failed = object.steps.find(step => step.state === 'failed');
			if (failed) {
				failedSteps++;
				// Where the step is in the file, which the file as it was read says.
				const written = world.objects.find(candidate => candidate.name === object.name)?.steps.find(candidate => candidate.name === failed.name);
				firstFailed ??= {
					kind: 'nothingBuilt',
					message: failed.error ?? localize('basehalf.worlds.picture.stepFailed', "The step {0} failed.", failed.name),
					...(written ? { path: written.path, line: written.line } : {})
				};
			} else if (object.bounds && !object.bounds.closed) {
				openBodies++;
			} else if (object.bounds && object.bounds.pieces > 1) {
				piecedBodies++;
			}
		}
		const state = { version, ...(used.length > 0 ? { used } : {}), ok: built.ok, failedSteps, openBodies, piecedBodies, failedObjects, interferences: built.interferences.length };
		if (!built.picture) {
			// No object built a body: the card says why in words.
			const problem: IBaseHalfWorldPictureProblem = built.objects.length === 0
				? { kind: 'noObjects', message: '' }
				: firstFailed ?? { kind: 'nothingBuilt', message: localize('basehalf.worlds.picture.noBody', "No body was built.") };
			return { entry: { ...state, problem } };
		}
		try {
			return { entry: { ...state, picture: { width: built.picture.width, height: built.picture.height } }, bytes: await encodeWorldPicture(built.picture) };
		} catch (error) {
			this.logService.warn(`[BaseHalf] the picture of a world was not made: ${getErrorMessage(error)}`);
			return { entry: this.failed(version, getErrorMessage(error)) };
		}
	}

	/** The entry of a world that was not built for a reason that is not the file's. It is not kept: the next window builds again. */
	private failed(version: string, message: string): IBaseHalfWorldPictureEntry {
		return { version, ok: false, failedSteps: 0, openBodies: 0, piecedBodies: 0, failedObjects: 0, interferences: 0, problem: { kind: 'engine', message } };
	}

	/** Writes what was made to the cache, the picture before the entry that names it, and answers the entry that holds. */
	private async keep(key: string, made: IBaseHalfWorldPictureMade): Promise<IBaseHalfWorldPictureEntry> {
		if (made.bytes) {
			try {
				await this.fileService.writeFile(joinPath(this.folder, `${key}.webp`), VSBuffer.wrap(made.bytes), { atomic: { postfix: '.basehalf-tmp' } });
			} catch (error) {
				this.logService.warn(`[BaseHalf] the picture of a world could not be kept: ${getErrorMessage(error)}`);
				return this.failed(made.entry.version, getErrorMessage(error));
			}
		}
		if (isBaseHalfWorldPictureEntryKept(made.entry)) {
			try {
				await this.fileService.writeFile(joinPath(this.folder, `${key}.json`), VSBuffer.fromString(serializeBaseHalfWorldPictureEntry(made.entry)), { atomic: { postfix: '.basehalf-tmp' } });
			} catch (error) {
				// The picture still shows in this window; another one makes it again.
				this.logService.warn(`[BaseHalf] the entry of a world's picture could not be kept: ${getErrorMessage(error)}`);
			}
		}
		return made.entry;
	}

	/**
	 * The entry of this version of a file as the cache holds it, while every
	 * file the world uses still has the version the entry records; an entry
	 * whose picture is gone is made again.
	 */
	private async readEntry(resource: URI, key: string, version: string): Promise<IBaseHalfWorldPictureEntry | undefined> {
		try {
			const content = await this.fileService.readFile(joinPath(this.folder, `${key}.json`), { limits: { size: ENTRY_MAX_BYTES } });
			const entry = parseBaseHalfWorldPictureEntry(content.value.toString());
			if (entry?.version !== version) {
				return undefined;
			}
			const files = (entry.used ?? []).map(file => ({ resource: resource.with({ path: file.path }), version: file.version }));
			const versions = new Map<string, string | undefined>();
			await Promise.all(files.map(async file => versions.set(file.resource.path, await this.versionNow(file.resource))));
			if (!baseHalfWorldPictureEntryHolds(entry, version, path => versions.get(path))) {
				return undefined;
			}
			// The entry is the world's picture from now on: its files are followed at the versions it records.
			this.follow(key, resource, files);
			return !entry.picture || await this.fileService.exists(joinPath(this.folder, `${key}.webp`)) ? entry : undefined;
		} catch (error) {
			if (!(error instanceof FileOperationError && error.fileOperationResult === FileOperationResult.FILE_NOT_FOUND)) {
				this.logService.warn(`[BaseHalf] the entry of a world's picture could not be read: ${getErrorMessage(error)}`);
			}
			return undefined;
		}
	}

	/** The picture of an entry; what it was made from in the query, so that a picture made again is not taken from the window's cache. */
	private pictureResource(key: string, stamp: string): URI {
		return joinPath(this.folder, `${key}.webp`).with({ query: `basehalfWorldPicture=${encodeURIComponent(stamp)}` });
	}

	private takeTurn(): Promise<void> {
		if (this.running < PICTURES_AT_A_TIME) {
			this.running++;
			return Promise.resolve();
		}
		return new Promise(resolve => this.turns.push(resolve));
	}

	private endTurn(): void {
		const next = this.turns.shift();
		if (next) {
			next();
		} else {
			this.running--;
		}
	}
}

/**
 * The picture as the engine drew it, as a WebP file that loses nothing of it.
 * It is clear where no body is, and stays so: the card's own background shows
 * there.
 */
async function encodeWorldPicture(picture: IBaseHalfWorldPictureData): Promise<Uint8Array> {
	const canvas = new OffscreenCanvas(picture.width, picture.height);
	const context = canvas.getContext('2d');
	if (!context) {
		throw new Error('The window gave no canvas to draw the picture on.');
	}
	context.putImageData(new ImageData(picture.pixels as Uint8ClampedArray<ArrayBuffer>, picture.width, picture.height), 0, 0);
	const encoded = await canvas.convertToBlob({ type: 'image/webp', quality: PICTURE_QUALITY });
	return new Uint8Array(await encoded.arrayBuffer());
}

registerSingleton(IBaseHalfWorldPictureService, BaseHalfWorldPictureService, InstantiationType.Delayed);
