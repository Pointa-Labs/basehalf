/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { VSBuffer } from '../../../../base/common/buffer.js';
import { getErrorMessage } from '../../../../base/common/errors.js';
import { Event } from '../../../../base/common/event.js';
import { Disposable } from '../../../../base/common/lifecycle.js';
import { FileAccess } from '../../../../base/common/network.js';
import { joinPath } from '../../../../base/common/resources.js';
import { URI } from '../../../../base/common/uri.js';
import { localize } from '../../../../nls.js';
import { IEnvironmentService } from '../../../../platform/environment/common/environment.js';
import { FileOperationError, FileOperationResult, IFileService } from '../../../../platform/files/common/files.js';
import { InstantiationType, registerSingleton } from '../../../../platform/instantiation/common/extensions.js';
import { createDecorator } from '../../../../platform/instantiation/common/instantiation.js';
import { ILogService } from '../../../../platform/log/common/log.js';
import { BaseHalfWorldFollowedFiles } from '../../worlds/common/basehalfWorldFollowedFiles.js';
import { BaseHalfWorldFileReads } from '../../worlds/common/basehalfWorldUsedFiles.js';
import {
	BASEHALF_BOARD_PICTURE_CACHE_FOLDER,
	baseHalfBoardPictureEntryHolds,
	baseHalfBoardPictureKey,
	baseHalfBoardPictureStamp,
	baseHalfBoardPictureVersion,
	IBaseHalfBoardPictureEntry,
	IBaseHalfBoardPictureProblem,
	IBaseHalfBoardPictureSharedFile,
	isBaseHalfBoardPictureEntryKept,
	parseBaseHalfBoardPictureEntry,
	serializeBaseHalfBoardPictureEntry
} from '../common/basehalfBoardPictureCache.js';
import { IBaseHalfBoardPictureData } from '../common/basehalfBoardWorkerProtocol.js';
import { BASEHALF_BOARD_CARD_RATIO, BASEHALF_BOARD_FILE_MAX_BYTES, BASEHALF_BOARD_PICTURE_WIDTH, baseHalfBoardFileText, baseHalfBoardVersion } from '../common/basehalfBoards.js';
import { BASEHALF_BOARD_ENGINE_MODULE, BASEHALF_BOARD_WORKER_MODULE, IBaseHalfBoardBuilt, IBaseHalfBoardEngineService } from './basehalfBoardEngineService.js';

/** At most this many pictures are made at a time. The engine builds one board at a time. */
const PICTURES_AT_A_TIME = 2;
const ENTRY_MAX_BYTES = 64 * 1024;
/** A build whose place a newer one took is asked again, at most this often for one picture. */
const REPLACED_BUILDS_LIMIT = 8;
/** The picture's file keeps every point as the engine drew it, so the colours of a board are its own on the card too. */
const PICTURE_QUALITY = 1;

export const IBaseHalfBoardPictureService = createDecorator<IBaseHalfBoardPictureService>('baseHalfBoardPictureService');

/** The picture of a board, as its card draws it (docs/specs/boards.md, "The card"). */
export interface IBaseHalfBoardCardPicture {
	/** The picture, for the window's file protocol; none for a board that shows words in its place. */
	readonly picture?: { readonly resource: URI; readonly width: number; readonly height: number; readonly frame: readonly [number, number] };
	/** Whether every net is connected and the check found nothing. A card marks a board of which this is not so. */
	readonly ok: boolean;
	/** How many nets are not connected. */
	readonly unconnected: number;
	/** How many findings the check has beside those that say a net is not connected. */
	readonly findings: number;
	/** Why there is no picture. */
	readonly problem?: IBaseHalfBoardPictureProblem;
}

export interface IBaseHalfBoardPictureService {
	readonly _serviceBrand: undefined;
	/**
	 * A file that a board shares sizes with changed, appeared, or went
	 * (docs/specs/worlds.md, "Sizes that files share"): the picture this
	 * window has of the board is of what the file held before. Who draws the
	 * board's card asks for its picture again, and shows the one it has until
	 * the new one is made. The event names the board file.
	 */
	readonly onDidChangeBoard: Event<URI>;
	/**
	 * The picture of this version of a board file, when this window knows it
	 * already, so that a card draws it at once. An answer that is not the
	 * file's is not known so: the engine failed, the file could not be read,
	 * or the copper was not drawn because the time ran out. A card that finds
	 * nothing here asks again.
	 */
	peek(resource: URI, fileVersion: string): IBaseHalfBoardCardPicture | undefined;
	/**
	 * What this window was last answered of a board file, which a card shows
	 * until the picture of a newer version, or of another try, is made.
	 */
	last(resource: URI): IBaseHalfBoardCardPicture | undefined;
	/**
	 * The picture of this version of a board file: from the cache, or built
	 * now. It never fails: a board without a picture has a problem that says
	 * why in words. An answer that is not the file's is given to the one who
	 * asked and kept nowhere: the next one who asks has the board built again.
	 */
	picture(resource: URI, fileVersion: string): Promise<IBaseHalfBoardCardPicture>;
}

/** What was made of one version of a board file: its entry, and the picture's file when it has one. */
interface IBaseHalfBoardPictureMade {
	readonly entry: IBaseHalfBoardPictureEntry;
	readonly bytes?: Uint8Array;
	/** Whether this is the file's answer, which holds for every reading of this version: only such an answer is kept. */
	readonly holds: boolean;
}

/** Turns the picture the engine drew into the bytes of its file. Tests give one that needs no canvas. */
export type BaseHalfBoardPictureEncoder = (picture: IBaseHalfBoardPictureData) => Promise<Uint8Array>;

/**
 * Makes and keeps the pictures of boards for their cards
 * (docs/specs/boards.md, "The card"): the engine builds the file in its
 * worker and draws the picture, and the picture is kept in the application's
 * cache folder, one entry for each path, with the version of the file's
 * content and the version of the engine. An entry of another version is made
 * again. A card at rest asks nothing of the engine: an entry that holds needs
 * no build, and then the worker is not started.
 *
 * A picture is of the board file and of the files it shares sizes with. The
 * entry records the version of each, and holds only while each has that
 * version; in a running window the service follows the shared files of the
 * boards whose pictures it made, and says when one of them changed.
 */
export class BaseHalfBoardPictureService extends Disposable implements IBaseHalfBoardPictureService {
	declare readonly _serviceBrand: undefined;

	readonly onDidChangeBoard: Event<URI>;

	private readonly folder: URI;
	/** The files the boards share sizes with whose pictures the window has. */
	private readonly followed: BaseHalfWorldFollowedFiles;
	/** What the window was last answered of each file: its picture, the version of the file it is of, and whether it is the file's answer. */
	private readonly known = new Map<string, { readonly asked: string; readonly picture: IBaseHalfBoardCardPicture; readonly holds: boolean }>();
	private readonly loading = new Map<string, Promise<IBaseHalfBoardCardPicture>>();
	/** What was asked last of each file. Only its picture is kept, and a build it replaced answers with it. */
	private readonly newest = new Map<string, string>();
	private engineVersion: Promise<string> | undefined;
	private readonly turns: (() => void)[] = [];
	private running = 0;
	private encode: BaseHalfBoardPictureEncoder = encodeBoardPicture;

	constructor(
		@IFileService private readonly fileService: IFileService,
		@IEnvironmentService environmentService: IEnvironmentService,
		@IBaseHalfBoardEngineService private readonly engineService: IBaseHalfBoardEngineService,
		@ILogService private readonly logService: ILogService
	) {
		super();
		this.folder = joinPath(environmentService.cacheHome, BASEHALF_BOARD_PICTURE_CACHE_FOLDER);
		this.followed = this._register(new BaseHalfWorldFollowedFiles(this.fileService));
		this.onDidChangeBoard = this.followed.onDidChange;
	}

	/** For tests: what turns a drawn picture into the bytes of its file from now on. */
	setEncoder(encode: BaseHalfBoardPictureEncoder): void {
		this.encode = encode;
	}

	peek(resource: URI, fileVersion: string): IBaseHalfBoardCardPicture | undefined {
		const key = baseHalfBoardPictureKey(resource);
		const known = this.known.get(key);
		return known?.asked === this.asked(key, fileVersion) && known.holds ? known.picture : undefined;
	}

	last(resource: URI): IBaseHalfBoardCardPicture | undefined {
		return this.known.get(baseHalfBoardPictureKey(resource))?.picture;
	}

	picture(resource: URI, fileVersion: string): Promise<IBaseHalfBoardCardPicture> {
		const key = baseHalfBoardPictureKey(resource);
		const asked = this.asked(key, fileVersion);
		this.newest.set(key, asked);
		const known = this.known.get(key);
		// An answer that is not the file's is asked for again.
		if (known?.asked === asked && known.holds) {
			return Promise.resolve(known.picture);
		}
		const id = `${key}\n${asked}`;
		let loading = this.loading.get(id);
		if (!loading) {
			loading = this.load(resource, key, fileVersion, asked).finally(() => this.loading.delete(id));
			this.loading.set(id, loading);
		}
		return loading;
	}

	/**
	 * What a picture is asked by: the version of the board file, and how
	 * often a file the board shares sizes with changed before. The picture of
	 * a board whose shared size changed is so another one than the window
	 * knows.
	 */
	private asked(key: string, fileVersion: string): string {
		return `${fileVersion}\n${this.followed.round(key)}`;
	}

	/**
	 * The version of the engine: what tells the two bundles that build a
	 * board from those of another BaseHalf, by the time each was written and
	 * its size. A picture is the engine's work as much as the file's, so a
	 * picture of another engine is made again.
	 */
	private versionOfEngine(): Promise<string> {
		this.engineVersion ??= Promise.all([BASEHALF_BOARD_WORKER_MODULE, BASEHALF_BOARD_ENGINE_MODULE].map(async module => {
			try {
				return baseHalfBoardVersion(await this.fileService.resolve(FileAccess.asFileUri(module), { resolveMetadata: true }));
			} catch {
				// A bundle that is not there builds nothing: the card says so, and nothing of it is kept.
				return 'none';
			}
		})).then(versions => versions.join('+'));
		return this.engineVersion;
	}

	private async load(resource: URI, key: string, fileVersion: string, asked: string): Promise<IBaseHalfBoardCardPicture> {
		const version = baseHalfBoardPictureVersion(fileVersion, await this.versionOfEngine());
		// The entry of this version needs nothing built.
		let entry = await this.readEntry(resource, key, version);
		let holds = true;
		if (!entry) {
			await this.takeTurn();
			let made: IBaseHalfBoardPictureMade | undefined;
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
			entry = made ? await this.keep(key, made) : this.failed(version, localize('basehalf.boards.picture.replaced', "A newer build took the place of this one."));
			// A picture that could not be written is not the file's answer either.
			holds = !!made?.holds && entry === made.entry;
		}
		const picture: IBaseHalfBoardCardPicture = Object.freeze({
			...(entry.picture ? { picture: { resource: this.pictureResource(key, baseHalfBoardPictureStamp(entry)), width: entry.picture.width, height: entry.picture.height, frame: entry.picture.frame } } : {}),
			ok: entry.ok,
			unconnected: entry.unconnected,
			findings: entry.findings,
			...(entry.problem ? { problem: entry.problem } : {})
		});
		// What the window knows of a file is what was asked last, also when an older picture is answered after it.
		if (this.newest.get(key) === asked) {
			this.known.set(key, { asked, picture, holds });
		}
		return picture;
	}

	/** What the load that was asked last answers, when that is another one than this: the file, or a file it shares sizes with, changed again while this picture was made. */
	private newer(key: string, asked: string): Promise<IBaseHalfBoardCardPicture> | undefined {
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

	/**
	 * Reads the file, and the files it shares sizes with, and builds it.
	 * Nothing when a build of a newer version of the file took the place of
	 * this one; a build that was replaced otherwise is asked again with what
	 * the files hold then.
	 */
	private async make(resource: URI, key: string, version: string, asked: string): Promise<IBaseHalfBoardPictureMade | undefined> {
		for (let replaced = 0; replaced <= REPLACED_BUILDS_LIMIT; replaced++) {
			let text: string;
			try {
				text = (await this.fileService.readFile(resource, { limits: { size: BASEHALF_BOARD_FILE_MAX_BYTES } })).value.toString();
			} catch (error) {
				this.logService.info(`[BaseHalf] the board ${resource.toString()} was not read for its picture: ${getErrorMessage(error)}`);
				this.followed.follow(key, resource, []);
				return { entry: { version, ok: false, unconnected: 0, findings: 0, problem: { kind: 'unreadable', message: getErrorMessage(error) } }, holds: false };
			}
			// The files the board shares sizes with are read before it, each once, and given to the engine with its text.
			const own = baseHalfBoardFileText(text);
			const reads = new BaseHalfWorldFileReads(this.fileService, resource);
			const shared = await reads.shared(own, resource.path);
			// Followed before the build, so that a size that changes while the board is built is noticed.
			this.followed.follow(key, resource, reads.files);
			const sharedFiles: readonly IBaseHalfBoardPictureSharedFile[] = reads.files.map(file => ({ path: file.resource.path, ...(file.version !== undefined ? { version: file.version } : {}) }));
			let built: IBaseHalfBoardBuilt | undefined;
			try {
				built = await this.engineService.build(`card:${resource.toString()}`, own, {
					picture: { width: BASEHALF_BOARD_PICTURE_WIDTH, height: Math.round(BASEHALF_BOARD_PICTURE_WIDTH / BASEHALF_BOARD_CARD_RATIO), side: 'top', clear: true },
					...(shared ? { shared } : {}),
					// The schematic is laid out before the copper, so that Card Detail opened meanwhile shows it at once (D194).
					schematic: () => undefined
				});
			} catch (error) {
				this.logService.warn(`[BaseHalf] the engine did not build ${resource.toString()}: ${getErrorMessage(error)}`);
				return { entry: this.failed(version, getErrorMessage(error)), holds: false };
			}
			if (built) {
				return this.madeOf(built, version, sharedFiles);
			}
			if (this.newer(key, asked)) {
				return undefined;
			}
		}
		return undefined;
	}

	/** The entry of a built board, and its picture as a file. */
	private async madeOf(built: IBaseHalfBoardBuilt, version: string, sharedFiles: readonly IBaseHalfBoardPictureSharedFile[]): Promise<IBaseHalfBoardPictureMade> {
		// The entry holds only while the files that are shared are as they were read: an error of the file may be one of theirs.
		const shared = sharedFiles.length > 0 ? { shared: sharedFiles } : {};
		if (built.errors) {
			const first = built.errors[0];
			return {
				entry: {
					version, ...shared, ok: false, unconnected: 0, findings: 0,
					problem: { kind: 'file', message: first?.message ?? localize('basehalf.boards.picture.notABoard', "The file is not a board."), ...(first?.path ? { path: first.path } : {}), ...(first ? { line: first.line } : {}) }
				},
				holds: built.holds
			};
		}
		if (!built.picture || !(built.picture.frame[0] > 0) || !(built.picture.frame[1] > 0)) {
			return { entry: this.failed(version, localize('basehalf.boards.picture.noPicture', "The engine drew no picture.")), holds: false };
		}
		try {
			// A board whose time ran out has the picture that was drawn, the board and its parts without copper, and is not the file's answer.
			return { entry: { version, ...shared, picture: { width: built.picture.width, height: built.picture.height, frame: built.picture.frame }, ok: built.ok, unconnected: built.unconnected, findings: built.findings }, bytes: await this.encode(built.picture), holds: built.holds };
		} catch (error) {
			this.logService.warn(`[BaseHalf] the picture of a board was not made: ${getErrorMessage(error)}`);
			return { entry: this.failed(version, getErrorMessage(error)), holds: false };
		}
	}

	/** The entry of a board that was not built for a reason that is not the file's. It is not kept: the next one who asks has it built again. */
	private failed(version: string, message: string): IBaseHalfBoardPictureEntry {
		return { version, ok: false, unconnected: 0, findings: 0, problem: { kind: 'engine', message } };
	}

	/**
	 * Writes what was made to the cache, the picture before the entry that
	 * names it, and answers the entry that holds. Of an answer that is not the
	 * file's, only the picture is written, for the card that asked to show:
	 * no entry names it, so no window takes it for the picture of the file.
	 */
	private async keep(key: string, made: IBaseHalfBoardPictureMade): Promise<IBaseHalfBoardPictureEntry> {
		if (made.bytes) {
			try {
				await this.fileService.writeFile(joinPath(this.folder, `${key}.webp`), VSBuffer.wrap(made.bytes), { atomic: { postfix: '.basehalf-tmp' } });
			} catch (error) {
				this.logService.warn(`[BaseHalf] the picture of a board could not be kept: ${getErrorMessage(error)}`);
				return this.failed(made.entry.version, getErrorMessage(error));
			}
		}
		if (made.holds && isBaseHalfBoardPictureEntryKept(made.entry)) {
			try {
				await this.fileService.writeFile(joinPath(this.folder, `${key}.json`), VSBuffer.fromString(serializeBaseHalfBoardPictureEntry(made.entry)), { atomic: { postfix: '.basehalf-tmp' } });
			} catch (error) {
				// The picture still shows in this window; another one makes it again.
				this.logService.warn(`[BaseHalf] the entry of a board's picture could not be kept: ${getErrorMessage(error)}`);
			}
		}
		return made.entry;
	}

	/**
	 * The entry of this version of a file as the cache holds it, while every
	 * file the board shares sizes with still has the version the entry
	 * records; an entry whose picture is gone is made again.
	 */
	private async readEntry(resource: URI, key: string, version: string): Promise<IBaseHalfBoardPictureEntry | undefined> {
		try {
			const content = await this.fileService.readFile(joinPath(this.folder, `${key}.json`), { limits: { size: ENTRY_MAX_BYTES } });
			const entry = parseBaseHalfBoardPictureEntry(content.value.toString());
			if (entry?.version !== version) {
				return undefined;
			}
			const files = (entry.shared ?? []).map(file => ({ resource: resource.with({ path: file.path }), version: file.version }));
			const versions = new Map<string, string | undefined>();
			await Promise.all(files.map(async file => versions.set(file.resource.path, await this.followed.versionNow(file.resource))));
			if (!baseHalfBoardPictureEntryHolds(entry, version, path => versions.get(path))) {
				return undefined;
			}
			// The entry is the board's picture from now on: its shared files are followed at the versions it records.
			this.followed.follow(key, resource, files);
			return !entry.picture || await this.fileService.exists(joinPath(this.folder, `${key}.webp`)) ? entry : undefined;
		} catch (error) {
			if (!(error instanceof FileOperationError && error.fileOperationResult === FileOperationResult.FILE_NOT_FOUND)) {
				this.logService.warn(`[BaseHalf] the entry of a board's picture could not be read: ${getErrorMessage(error)}`);
			}
			return undefined;
		}
	}

	/** The picture of an entry; what it was made from in the query, so that a picture made again is not taken from the window's cache. */
	private pictureResource(key: string, stamp: string): URI {
		return joinPath(this.folder, `${key}.webp`).with({ query: `basehalfBoardPicture=${encodeURIComponent(stamp)}` });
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

/** The picture as the worker made it, as a WebP file that loses nothing of it. It is clear around the board, and stays so: the card's own background shows there. */
async function encodeBoardPicture(picture: IBaseHalfBoardPictureData): Promise<Uint8Array> {
	const canvas = new OffscreenCanvas(picture.width, picture.height);
	const context = canvas.getContext('2d');
	if (!context) {
		throw new Error('The window gave no canvas to draw the picture on.');
	}
	context.putImageData(new ImageData(picture.pixels as Uint8ClampedArray<ArrayBuffer>, picture.width, picture.height), 0, 0);
	const encoded = await canvas.convertToBlob({ type: 'image/webp', quality: PICTURE_QUALITY });
	return new Uint8Array(await encoded.arrayBuffer());
}

registerSingleton(IBaseHalfBoardPictureService, BaseHalfBoardPictureService, InstantiationType.Delayed);
