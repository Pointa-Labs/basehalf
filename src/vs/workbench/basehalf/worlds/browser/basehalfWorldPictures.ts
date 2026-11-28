/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { VSBuffer } from '../../../../base/common/buffer.js';
import { getErrorMessage } from '../../../../base/common/errors.js';
import { joinPath } from '../../../../base/common/resources.js';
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
	baseHalfWorldPictureKey,
	baseHalfWorldPictureVersion,
	IBaseHalfWorldPictureEntry,
	IBaseHalfWorldPictureProblem,
	isBaseHalfWorldPictureEntryKept,
	parseBaseHalfWorldPictureEntry,
	serializeBaseHalfWorldPictureEntry
} from '../common/basehalfWorldPictureCache.js';
import { BASEHALF_WORLD_CARD_RATIO, BASEHALF_WORLD_PICTURE_WIDTH } from '../common/basehalfWorlds.js';
import { IBaseHalfWorldBuilt, IBaseHalfWorldEngineService } from './basehalfWorldEngineService.js';

/** At most this many pictures are made at a time. The engine builds one world at a time. */
const PICTURES_AT_A_TIME = 2;
const ENTRY_MAX_BYTES = 64 * 1024;
/** A world file is text that a person or an agent writes: a larger file is not read for a picture. */
const WORLD_FILE_MAX_BYTES = 16 * 1024 * 1024;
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
	/** Whether every step built and every body is one closed solid. A card marks a world in which this is not so. */
	readonly ok: boolean;
	/** How many steps failed. */
	readonly failedSteps: number;
	/** How many bodies are not one closed solid. */
	readonly openBodies: number;
	/** Why there is no picture. */
	readonly problem?: IBaseHalfWorldPictureProblem;
}

export interface IBaseHalfWorldPictureService {
	readonly _serviceBrand: undefined;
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
 */
export class BaseHalfWorldPictureService implements IBaseHalfWorldPictureService {
	declare readonly _serviceBrand: undefined;

	private readonly folder: URI;
	private readonly known = new Map<string, { readonly version: string; readonly picture: IBaseHalfWorldCardPicture }>();
	private readonly loading = new Map<string, Promise<IBaseHalfWorldCardPicture>>();
	/** The version asked last of each file. Only its picture is kept, and a build it replaced answers with it. */
	private readonly newest = new Map<string, string>();
	private readonly turns: (() => void)[] = [];
	private running = 0;

	constructor(
		@IFileService private readonly fileService: IFileService,
		@IEnvironmentService environmentService: IEnvironmentService,
		@IBaseHalfWorldEngineService private readonly engineService: IBaseHalfWorldEngineService,
		@ILogService private readonly logService: ILogService
	) {
		this.folder = joinPath(environmentService.cacheHome, BASEHALF_WORLD_PICTURE_CACHE_FOLDER);
	}

	peek(resource: URI, fileVersion: string): IBaseHalfWorldCardPicture | undefined {
		const known = this.known.get(baseHalfWorldPictureKey(resource));
		return known?.version === baseHalfWorldPictureVersion(fileVersion) ? known.picture : undefined;
	}

	last(resource: URI): IBaseHalfWorldCardPicture | undefined {
		return this.known.get(baseHalfWorldPictureKey(resource))?.picture;
	}

	picture(resource: URI, fileVersion: string): Promise<IBaseHalfWorldCardPicture> {
		const key = baseHalfWorldPictureKey(resource);
		const version = baseHalfWorldPictureVersion(fileVersion);
		this.newest.set(key, version);
		const known = this.known.get(key);
		if (known?.version === version) {
			return Promise.resolve(known.picture);
		}
		const id = `${key}\n${version}`;
		let loading = this.loading.get(id);
		if (!loading) {
			loading = this.load(resource, key, version).finally(() => this.loading.delete(id));
			this.loading.set(id, loading);
		}
		return loading;
	}

	private async load(resource: URI, key: string, version: string): Promise<IBaseHalfWorldCardPicture> {
		// The entry of this version needs nothing built.
		let entry = await this.readEntry(key, version);
		if (!entry) {
			await this.takeTurn();
			let made: IBaseHalfWorldPictureMade | undefined;
			try {
				made = await this.make(resource, key, version);
			} finally {
				this.endTurn();
			}
			// The file was asked for at a newer version meanwhile: that version's picture is the file's.
			const newer = this.newer(key, version);
			if (newer) {
				return newer;
			}
			entry = made ? await this.keep(key, made) : this.failed(version, localize('basehalf.worlds.picture.replaced', "A newer build took the place of this one."));
		}
		const picture: IBaseHalfWorldCardPicture = Object.freeze({
			...(entry.picture ? { picture: { resource: this.pictureResource(key, version), width: entry.picture.width, height: entry.picture.height } } : {}),
			ok: entry.ok,
			failedSteps: entry.failedSteps,
			openBodies: entry.openBodies,
			...(entry.problem ? { problem: entry.problem } : {})
		});
		// What the window knows of a file is the version asked last, also when an older one is answered after it.
		if (this.newest.get(key) === version) {
			this.known.set(key, { version, picture });
		}
		return picture;
	}

	/**
	 * What the load of the version asked last answers, when that is another
	 * version than this one: the file changed again while this one was made.
	 */
	private newer(key: string, version: string): Promise<IBaseHalfWorldCardPicture> | undefined {
		const newest = this.newest.get(key);
		if (newest === undefined || newest === version) {
			return undefined;
		}
		const loading = this.loading.get(`${key}\n${newest}`);
		if (loading) {
			return loading;
		}
		const known = this.known.get(key);
		return known?.version === newest ? Promise.resolve(known.picture) : undefined;
	}

	/**
	 * Reads the file and builds it. Nothing when a build of a newer version of
	 * the file took the place of this one; a build that was replaced otherwise
	 * is asked again with what the file holds then.
	 */
	private async make(resource: URI, key: string, version: string): Promise<IBaseHalfWorldPictureMade | undefined> {
		for (let replaced = 0; replaced <= REPLACED_BUILDS_LIMIT; replaced++) {
			let text: string;
			try {
				text = (await this.fileService.readFile(resource, { limits: { size: WORLD_FILE_MAX_BYTES } })).value.toString();
			} catch (error) {
				this.logService.info(`[BaseHalf] the world ${resource.toString()} was not read for its picture: ${getErrorMessage(error)}`);
				return { entry: { version, ok: false, failedSteps: 0, openBodies: 0, problem: { kind: 'unreadable', message: getErrorMessage(error) } } };
			}
			// A mark of the byte order is no part of the text.
			const reading = readBaseHalfWorld(text.charCodeAt(0) === 0xFEFF ? text.slice(1) : text);
			if (!reading.world) {
				const first = reading.errors[0];
				return {
					entry: {
						version, ok: false, failedSteps: 0, openBodies: 0,
						problem: { kind: 'file', message: first?.message ?? localize('basehalf.worlds.picture.notAWorld', "The file is not a world."), ...(first?.path ? { path: first.path } : {}), ...(first ? { line: first.line } : {}) }
					}
				};
			}
			let built: IBaseHalfWorldBuilt | undefined;
			try {
				built = await this.engineService.build(`card:${resource.toString()}`, reading.world, {
					picture: {
						width: BASEHALF_WORLD_PICTURE_WIDTH,
						height: Math.round(BASEHALF_WORLD_PICTURE_WIDTH / BASEHALF_WORLD_CARD_RATIO),
						view: 'iso',
						bodyColor: BASEHALF_WORLD_BODY_COLOR,
						edgeColor: BASEHALF_WORLD_PICTURE_EDGE
					}
				});
			} catch (error) {
				this.logService.warn(`[BaseHalf] the engine did not build ${resource.toString()}: ${getErrorMessage(error)}`);
				return { entry: this.failed(version, getErrorMessage(error)) };
			}
			if (built) {
				return this.madeOf(reading.world, built, version);
			}
			if (this.newer(key, version)) {
				return undefined;
			}
		}
		return undefined;
	}

	/** The entry of a built world, and its picture as a file. */
	private async madeOf(world: IBaseHalfWorld, built: IBaseHalfWorldBuilt, version: string): Promise<IBaseHalfWorldPictureMade> {
		let failedSteps = 0;
		let openBodies = 0;
		let firstFailed: IBaseHalfWorldPictureProblem | undefined;
		for (const object of built.objects) {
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
			}
		}
		const state = { version, ok: built.ok, failedSteps, openBodies };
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
		return { version, ok: false, failedSteps: 0, openBodies: 0, problem: { kind: 'engine', message } };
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

	/** The entry of this version of a file as the cache holds it; an entry whose picture is gone is made again. */
	private async readEntry(key: string, version: string): Promise<IBaseHalfWorldPictureEntry | undefined> {
		try {
			const content = await this.fileService.readFile(joinPath(this.folder, `${key}.json`), { limits: { size: ENTRY_MAX_BYTES } });
			const entry = parseBaseHalfWorldPictureEntry(content.value.toString());
			if (entry?.version !== version) {
				return undefined;
			}
			return !entry.picture || await this.fileService.exists(joinPath(this.folder, `${key}.webp`)) ? entry : undefined;
		} catch (error) {
			if (!(error instanceof FileOperationError && error.fileOperationResult === FileOperationResult.FILE_NOT_FOUND)) {
				this.logService.warn(`[BaseHalf] the entry of a world's picture could not be read: ${getErrorMessage(error)}`);
			}
			return undefined;
		}
	}

	/** The picture of an entry; its version in the query, so that a picture made again is not taken from the window's cache. */
	private pictureResource(key: string, version: string): URI {
		return joinPath(this.folder, `${key}.webp`).with({ query: `basehalfWorldPicture=${encodeURIComponent(version)}` });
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
