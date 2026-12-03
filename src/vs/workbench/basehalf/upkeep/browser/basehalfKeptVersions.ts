/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { IntervalTimer } from '../../../../base/common/async.js';
import { VSBuffer } from '../../../../base/common/buffer.js';
import { Disposable } from '../../../../base/common/lifecycle.js';
import { basename, dirname, isEqualOrParent, joinPath, relativePath as getRelativePath } from '../../../../base/common/resources.js';
import { URI } from '../../../../base/common/uri.js';
import { generateUuid } from '../../../../base/common/uuid.js';
import { localize } from '../../../../nls.js';
import { IBaseHalfFileTimesService } from '../../../../platform/basehalfFiles/common/basehalfFileTimes.js';
import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { FileOperation, FileOperationResult, IFileService, toFileOperationResult } from '../../../../platform/files/common/files.js';
import { InstantiationType, registerSingleton } from '../../../../platform/instantiation/common/extensions.js';
import { createDecorator } from '../../../../platform/instantiation/common/instantiation.js';
import { ILogService } from '../../../../platform/log/common/log.js';
import { INotificationService } from '../../../../platform/notification/common/notification.js';
import { IUndoRedoService, IWorkspaceUndoRedoElement, UndoRedoElementType, UndoRedoGroup } from '../../../../platform/undoRedo/common/undoRedo.js';
import { IWorkspaceContextService } from '../../../../platform/workspace/common/workspace.js';
import { ILifecycleService } from '../../../services/lifecycle/common/lifecycle.js';
import { IWorkingCopyService } from '../../../services/workingCopy/common/workingCopyService.js';
import { BASEHALF_CANVAS_UNDO_REDO_SOURCE } from '../../canvas/common/basehalfCanvasEditing.js';
import { BaseHalfCanvasStateConflict, IBaseHalfCanvasMirrorService } from '../../canvas/common/basehalfCanvasMirror.js';
import { IBaseHalfCanvasCard, IBaseHalfCanvasEdge } from '../../canvas/common/basehalfCanvasModel.js';
import { baseHalfIsDraft, baseHalfReadDraftFacts } from '../../generation/common/basehalfGenerationDraft.js';
import { BASEHALF_GENERATION_INFO_FILE } from '../../generation/common/basehalfGenerationInfo.js';
import { IBaseHalfCanvasFolderState } from '../../navigation/common/basehalfCanvasNavigation.js';
import { baseHalfIsEditOriginalName } from '../../mediaEdit/common/basehalfEditRecord.js';
import { baseHalfListFolder, baseHalfStatIfThere, IBaseHalfListedItem } from '../../workspace/common/basehalfFolderListing.js';
import { baseHalfEnsureMirrorIgnoreFile } from '../../workspace/common/basehalfMirrorIgnore.js';
import { baseHalfPreserveMirrorBytes } from '../../workspace/common/basehalfMirrorRecovery.js';
import { baseHalfAssertBhPathComponentsNotSymbolicLink, baseHalfAssertMirrorPathComponentsNotSymbolicLink, baseHalfMirrorPathSegments, baseHalfMirrorRoot, BaseHalfMirrorSymbolicLinkError } from '../../workspace/common/basehalfMirrorTree.js';
import { baseHalfPlainFailureReason } from '../../workspace/common/basehalfPlainFailureReason.js';
import { BASEHALF_APPEARANCE_FILE_NAME, BASEHALF_RECOVERY_COPY_MAX_BYTES, baseHalfIsCardInformation, baseHalfMayStayOnTrash, baseHalfStaysOnTrash } from '../common/basehalfMirrorFiles.js';
import { IBaseHalfMovedItemsService } from '../common/basehalfMovedItemsService.js';
import { IBaseHalfWorkspaceMutationCoordinator, IBaseHalfWorkspaceMutationLease } from '../../workspace/common/basehalfWorkspaceMutation.js';
import { baseHalfIsWorkspaceFolderMarked } from '../../workspace/common/basehalfSourceTreeMarker.js';
import { baseHalfUsesTrash } from '../../workspace/common/basehalfTrash.js';

/** How often a window renews the mark of what it keeps (exact undo, "When the kept versions go to the Trash"). */
const KEPT_MARK_RENEWAL_MS = 60_000;
/** How old a mark is that no window renews any more: the window is gone. */
const KEPT_MARK_STALE_MS = 5 * 60_000;
const KEPT_MARK_FILE = 'owner.json';
/**
 * What a keep holds: the item under `item/`, its card information under
 * `mirror/`, and where it was in `place.json`. The keep of a version of a file
 * changed in place holds the version, and in `place.json` whether it is
 * deleted for good when the window closes.
 */
const KEPT_ITEM_FOLDER = 'item';
const KEPT_MIRROR_FOLDER = 'mirror';
const KEPT_PLACE_FILE = 'place.json';

export const IBaseHalfKeptVersionsService = createDecorator<IBaseHalfKeptVersionsService>('baseHalfKeptVersionsService');

/**
 * What one step changes in one file: its new bytes, or a file that the step
 * wrote into `.bh/cache/` first and moves into its place; `null` removes the
 * file. A file that is not there is created.
 */
export interface IBaseHalfFileReplacement {
	readonly resource: URI;
	readonly contents: VSBuffer | URI | null;
}

export interface IBaseHalfKeptStepOptions {
	/** The name of the step, as Undo in the menu bar shows it. */
	readonly label: string;
	/** Steps that one undo takes back together, such as the drafts of the same delete. */
	readonly undoRedoGroup?: UndoRedoGroup;
}

export interface IBaseHalfReplaceStepOptions extends IBaseHalfKeptStepOptions {
	/**
	 * What becomes of the versions the step keeps when the window closes: they
	 * go to the Trash, or they are deleted for good, because the feature keeps
	 * elsewhere what the user may want of them, as editing media keeps the
	 * original (exact undo, "When the kept versions go to the Trash").
	 */
	readonly whenClosed?: 'trash' | 'delete';
}

/**
 * The kept versions (exact undo): what a step of the canvas takes away from
 * the user's files is kept whole, with its card information, in
 * `.bh/cache/kept/` of its workspace folder, and undo moves it back. What a
 * window kept goes to the Trash when the window closes.
 */
export interface IBaseHalfKeptVersionsService {
	readonly _serviceBrand: undefined;
	/** Deletes items as one step of the canvas undo: undo brings each back whole, its card at its place. */
	deleteItems(items: readonly URI[], options: IBaseHalfKeptStepOptions): Promise<void>;
	/** Records items the canvas has just made as one step: undo keeps them with what was put into them since, and redo brings them back. */
	recordMade(items: readonly URI[], options: IBaseHalfKeptStepOptions): void;
	/**
	 * Changes, creates, or removes files as one step: the version of each
	 * before goes into the kept versions, no file being one too, and undo swaps
	 * it back.
	 */
	replaceFiles(changes: readonly IBaseHalfFileReplacement[], options: IBaseHalfReplaceStepOptions): Promise<void>;
	/** Sends to the Trash what windows that are gone kept. */
	sweep(): Promise<void>;
}

/** A step that cannot be undone or redone as it was, with the reason in plain words. Nothing was changed. */
export class BaseHalfKeptRefusal extends Error {
	override readonly name = 'BaseHalfKeptRefusal';
}

/** An item in the kept versions: where it was, the keep that holds it, and its row and anchor rows. */
interface IBaseHalfKeptItem {
	readonly workspaceFolder: URI;
	readonly path: string;
	readonly resource: URI;
	readonly slot: URI;
	readonly row?: IBaseHalfCanvasCard;
	readonly edges: readonly IBaseHalfCanvasEdge[];
	/** The sizes that cards took by themselves since then took the room the item left. */
	readonly ownSizesMark: number;
}

/** The other version of a file that a step changed in place, and where the step keeps it. */
interface IBaseHalfKeptFile {
	readonly workspaceFolder: URI;
	readonly resource: URI;
	readonly kept: URI;
	/**
	 * Which side holds no file by what the step did: the file's place, after a
	 * step that removed it, or the keep, after one that created it. It turns
	 * over with every swap.
	 */
	absent?: 'resource' | 'kept';
}

/**
 * What `place.json` of a keep says. The keep of an item has its path. The
 * keep of a step that changed files in place and is deleted for good when the
 * window closes has `trash: false`; for a file changed in place, its two
 * versions being files, also the path of the file from the workspace folder:
 * it is deleted for good only while a file is at that path.
 */
interface IBaseHalfKeptPlace {
	readonly path?: string;
	readonly trash?: boolean;
	readonly file?: string;
}

interface IBaseHalfItemLocation {
	readonly resource: URI;
	readonly workspaceFolder: URI;
	readonly path: string;
}

export class BaseHalfKeptVersionsService extends Disposable implements IBaseHalfKeptVersionsService {
	declare readonly _serviceBrand: undefined;

	/** This window's part of the kept versions of every workspace folder. */
	private readonly windowKey = generateUuid();
	/** The workspace folders in which this window keeps something, by key. */
	private readonly keeping = new Map<string, URI>();
	private readonly renewal = this._register(new IntervalTimer());

	constructor(
		@IFileService private readonly fileService: IFileService,
		@IBaseHalfFileTimesService private readonly fileTimesService: IBaseHalfFileTimesService,
		@IWorkspaceContextService private readonly contextService: IWorkspaceContextService,
		@IWorkingCopyService private readonly workingCopyService: IWorkingCopyService,
		@IBaseHalfWorkspaceMutationCoordinator private readonly workspaceMutationCoordinator: IBaseHalfWorkspaceMutationCoordinator,
		@IBaseHalfCanvasMirrorService private readonly canvasMirrorService: IBaseHalfCanvasMirrorService,
		@IBaseHalfMovedItemsService private readonly movedItemsService: IBaseHalfMovedItemsService,
		@IUndoRedoService private readonly undoRedoService: IUndoRedoService,
		@INotificationService private readonly notificationService: INotificationService,
		@IConfigurationService private readonly configurationService: IConfigurationService,
		@ILifecycleService lifecycleService: ILifecycleService,
		@ILogService private readonly logService: ILogService
	) {
		super();
		this.renewal.cancelAndSet(() => void this.renewMarks().then(() => this.sweep()).catch(error => this.logService.warn('[BaseHalf] could not renew the kept versions', error)), KEPT_MARK_RENEWAL_MS);
		// Closing or reloading the window ends its undo history: what it kept goes to the Trash.
		this._register(lifecycleService.onWillShutdown(event => event.join(this.flushOwn(), {
			id: 'basehalf.keptVersions',
			label: localize('basehalf.kept.shutdown', "Moving deleted items to the Trash")
		})));
	}

	async deleteItems(items: readonly URI[], options: IBaseHalfKeptStepOptions): Promise<void> {
		const top = topmost(items);
		if (top.length === 0) {
			return;
		}
		const kept = await this.keep(top);
		this.push(new BaseHalfKeptStep(options.label, top, 'delete', kept, this), options.undoRedoGroup);
	}

	recordMade(items: readonly URI[], options: IBaseHalfKeptStepOptions): void {
		const top = topmost(items);
		if (top.length > 0) {
			this.push(new BaseHalfKeptStep(options.label, top, 'make', [], this), options.undoRedoGroup);
		}
	}

	async replaceFiles(changes: readonly IBaseHalfFileReplacement[], options: IBaseHalfReplaceStepOptions): Promise<void> {
		if (changes.length === 0) {
			return;
		}
		const files: IBaseHalfKeptFile[] = [];
		const present: boolean[] = [];
		for (const change of changes) {
			const workspaceFolder = this.contextService.getWorkspaceFolder(change.resource)?.uri;
			const stat = await this.fileService.stat(change.resource).catch(() => undefined);
			// A file to change or to remove is an ordinary file; one to create is not there.
			if (!workspaceFolder || (stat ? !stat.isFile : change.contents === null)) {
				throw new BaseHalfKeptRefusal(localize('basehalf.kept.notAFile', "'{0}' is no file of this workspace.", basename(change.resource)));
			}
			if (stat && this.workingCopyService.isDirty(change.resource)) {
				throw new BaseHalfKeptRefusal(localize('basehalf.kept.replaceUnsaved', "Save '{0}' before it is changed.", basename(change.resource)));
			}
			const slot = await this.newSlot(workspaceFolder);
			if (options.whenClosed === 'delete') {
				// The keep of a file changed in place names its file: the window's close deletes it for good only while
				// that file is at its path. What a step created or removed is absent there by what the step did.
				const place: IBaseHalfKeptPlace = { trash: false, ...stat && change.contents !== null ? { file: getRelativePath(workspaceFolder, change.resource) } : {} };
				await this.fileService.writeFile(joinPath(slot, KEPT_PLACE_FILE), VSBuffer.fromString(JSON.stringify(place)));
			}
			files.push({ workspaceFolder, resource: change.resource, kept: joinPath(slot, basename(change.resource)) });
			present.push(!!stat);
		}
		const done: IBaseHalfKeptFile[] = [];
		try {
			for (const [index, file] of files.entries()) {
				const contents = changes[index].contents;
				const was = present[index];
				// The window is told one write of the file, its creation, or its delete, and nothing of the moves that carry it out.
				await this.workspaceMutationCoordinator.runExclusive(file.workspaceFolder, async () => {
					if (contents === null) {
						await this.fileService.move(file.resource, file.kept, false, FileOperation.DELETE);
						file.absent = 'resource';
						return;
					}
					// New bytes are written beside where the version before is kept, as a new version from elsewhere is.
					const next = URI.isUri(contents) ? contents : joinPath(dirname(file.kept), `${generateUuid()}-${basename(file.resource)}`);
					const dropNext = () => URI.isUri(contents) ? Promise.resolve() : this.fileService.del(next).catch(() => undefined);
					if (!URI.isUri(contents)) {
						await this.fileService.writeFile(next, contents);
					}
					if (!was) {
						try {
							await this.fileService.createFolder(dirname(file.resource));
							await this.fileService.move(next, file.resource, false, FileOperation.CREATE);
						} catch (error) {
							await dropNext();
							throw error;
						}
						await this.touch(file.resource);
						file.absent = 'kept';
						return;
					}
					// The version before is copied into the keep and the new one renamed over the file, which replaces
					// it at once: the file's path holds one whole version at every moment (exact undo, "Changing files in place").
					try {
						await this.fileService.cloneFile(file.resource, file.kept);
					} catch (error) {
						await dropNext();
						throw error;
					}
					await this.renameOver(next, file.resource, async () => {
						await dropNext();
						await this.fileService.del(file.kept).catch(() => undefined);
					});
					await this.touch(file.resource);
				});
				done.push(file);
			}
		} catch (error) {
			for (const file of done.reverse()) {
				await this.swap(file).catch(rollbackError => this.logService.error(`[BaseHalf] could not put ${file.resource.toString()} back as it was`, rollbackError));
			}
			throw error;
		}
		this.push(new BaseHalfReplaceStep(options.label, files, this), options.undoRedoGroup);
	}

	async sweep(): Promise<void> {
		for (const folder of this.contextService.getWorkspace().folders) {
			await this.sweepFolder(folder.uri).catch(error => this.logService.warn(`[BaseHalf] could not sweep the kept versions of ${folder.uri.toString()}`, error));
		}
	}

	private async sweepFolder(workspaceFolder: URI): Promise<void> {
		const root = joinPath(workspaceFolder, '.bh', 'cache', 'kept');
		await baseHalfAssertBhPathComponentsNotSymbolicLink(this.fileService, workspaceFolder, root);
		for (const window of await baseHalfListFolder(this.fileService, root) ?? []) {
			// What a link leads to is nothing that a window kept.
			if (!window.isDirectory || window.isSymbolicLink || window.name === this.windowKey) {
				continue;
			}
			try {
				if (await this.isStale(window.resource)) {
					this.logService.info(`[BaseHalf] sending what a window that is gone kept to the Trash: ${window.resource.toString()}`);
					await this.flush(workspaceFolder, await this.claim(workspaceFolder, window.resource));
				}
			} catch (error) {
				// What the other windows kept goes all the same.
				this.logService.warn(`[BaseHalf] could not sweep ${window.resource.toString()}`, error);
			}
		}
	}

	/**
	 * Takes what a window that is gone kept for this window alone, by a rename
	 * of its folder: two windows that sweep it at once would part an item from
	 * its card information. The mark is renewed first, so that no window takes
	 * the folder under its new name.
	 */
	private async claim(workspaceFolder: URI, windowFolder: URI): Promise<URI> {
		const claimed = joinPath(dirname(windowFolder), `${this.windowKey}-${generateUuid()}`);
		await this.renewMark(workspaceFolder, windowFolder);
		await this.fileService.move(windowFolder, claimed, false, 'nothing');
		return claimed;
	}

	/** Moves items, whole and with their card information, into the kept versions. */
	async keep(items: readonly URI[]): Promise<IBaseHalfKeptItem[]> {
		const located = items.map(resource => {
			const location = this.location(resource);
			if (!location) {
				throw new BaseHalfKeptRefusal(localize('basehalf.kept.outside', "'{0}' is not in a folder of this workspace.", basename(resource)));
			}
			return location;
		});
		// Before anything is moved: an item among many that is refused keeps the step from all.
		const ways = new Map(located.map(item => [dirname(this.mirrorDirectory(item.workspaceFolder, item.path)).toString(), item]));
		for (const { workspaceFolder, path } of ways.values()) {
			await this.assertNoLinkOnTheWay(workspaceFolder, dirname(this.mirrorDirectory(workspaceFolder, path)));
		}
		await this.saveChangesBelow(located.map(item => item.resource));
		const kept: IBaseHalfKeptItem[] = [];
		for (const group of byWorkspaceFolder(located)) {
			const workspaceFolder = group[0].workspaceFolder;
			const reservation = this.workspaceMutationCoordinator.reserveStructural(workspaceFolder, group.map(item => ({ workspace: workspaceFolder, relativePath: item.path })));
			let done: IBaseHalfKeptItem[];
			try {
				done = await reservation.runPrepared(lease => this.keepAll(group, lease));
			} catch (error) {
				await reservation.abort();
				throw error;
			}
			await reservation.finish(async () => { }, done.map(item => ({ operation: FileOperation.DELETE, target: item.resource })));
			kept.push(...done);
		}
		return kept;
	}

	/** Moves kept items back to their paths, with their card information and their rows. */
	async restore(items: readonly IBaseHalfKeptItem[]): Promise<void> {
		for (const item of items) {
			await this.assertRestorable(item);
		}
		for (const group of byWorkspaceFolder(items)) {
			const workspaceFolder = group[0].workspaceFolder;
			const reservation = this.workspaceMutationCoordinator.reserveStructural(workspaceFolder, group.map(item => ({ workspace: workspaceFolder, relativePath: item.path })));
			try {
				await reservation.runPrepared(async lease => {
					for (const item of group) {
						await this.restoreOne(item, lease);
					}
				});
			} catch (error) {
				await reservation.abort();
				throw error;
			}
			await reservation.finish(async () => { });
		}
	}

	/**
	 * Swaps a file that a step changed in place with its other version, which
	 * is no file for a file that the step created or removed.
	 */
	async swap(file: IBaseHalfKeptFile): Promise<void> {
		await this.assertNoLinkOnTheWay(file.workspaceFolder, dirname(file.kept));
		if (file.absent !== 'kept' && !await this.fileService.exists(file.kept)) {
			throw new BaseHalfKeptRefusal(localize('basehalf.kept.gone', "'{0}' is in the Trash now. Restore it from there.", basename(file.resource)));
		}
		const present = await this.fileService.exists(file.resource);
		if (present && this.workingCopyService.isDirty(file.resource)) {
			throw new BaseHalfKeptRefusal(localize('basehalf.kept.replaceUnsaved', "Save '{0}' before it is changed.", basename(file.resource)));
		}
		// Another file took the place of one that the step removed: undo replaces nothing.
		if (file.absent === 'resource' && present) {
			throw new BaseHalfKeptRefusal(localize('basehalf.kept.taken', "'{0}' is there again. Undo did not replace it.", basename(file.resource)));
		}
		await this.workspaceMutationCoordinator.runExclusive(file.workspaceFolder, async () => {
			// The window is told one write of the file, its creation, or its delete.
			if (file.absent === 'kept') {
				if (present) {
					await this.fileService.move(file.resource, file.kept, false, FileOperation.DELETE);
				}
				file.absent = 'resource';
				return;
			}
			if (file.absent === 'resource' || !present) {
				await this.fileService.createFolder(dirname(file.resource));
				await this.fileService.move(file.kept, file.resource, false, FileOperation.CREATE);
				await this.touch(file.resource);
				if (file.absent === 'resource') {
					file.absent = 'kept';
				}
				return;
			}
			// The version at the path is copied aside, the other renamed over it, and the copy takes the other's place
			// in the keep: the file's path holds one whole version at every moment.
			const aside = joinPath(dirname(file.kept), `${generateUuid()}-${basename(file.resource)}`);
			await this.fileService.cloneFile(file.resource, aside);
			await this.renameOver(file.kept, file.resource, () => this.fileService.del(aside).catch(() => undefined));
			await this.touch(file.resource);
			await this.fileService.move(aside, file.kept, false, 'nothing');
		});
	}

	/**
	 * Renames a version over a file, which replaces it at once, told as a
	 * write of the file. A rename that failed leaves the file as it was: what
	 * `undo` takes back of the step is undone, and the failure is thrown. A
	 * rename that the disk did although it answered with a failure, its
	 * version gone from where it was, is a change that was made.
	 */
	private async renameOver(version: URI, resource: URI, undo: () => Promise<unknown>): Promise<void> {
		try {
			await this.fileService.move(version, resource, true, FileOperation.WRITE);
		} catch (error) {
			if (await this.fileService.exists(version)) {
				await undo();
				throw error;
			}
			this.logService.warn(`[BaseHalf] ${resource.toString()} has its new version although the rename answered with a failure`, error);
		}
	}

	/**
	 * Gives a version that was moved into the place of a file the time of
	 * now. A move keeps the time a version had, and the file watcher of macOS
	 * tells a change by that time: a version that comes back with a time the
	 * watcher saw at that path before is no change to it, and no view of the
	 * file would hear of it. Its bytes stay as they are.
	 */
	private async touch(resource: URI): Promise<void> {
		try {
			await this.fileTimesService.touch([resource]);
		} catch (error) {
			this.logService.warn(`[BaseHalf] could not give ${resource.toString()} the time of now: a view of it may still show the version before`, error);
		}
	}

	notify(message: string): void {
		this.notificationService.info(message);
	}

	private push(element: IWorkspaceUndoRedoElement, group: UndoRedoGroup | undefined): void {
		this.undoRedoService.pushElement(element, group ?? UndoRedoGroup.None, BASEHALF_CANVAS_UNDO_REDO_SOURCE);
	}

	private async keepAll(group: readonly IBaseHalfItemLocation[], lease: IBaseHalfWorkspaceMutationLease): Promise<IBaseHalfKeptItem[]> {
		const done: IBaseHalfKeptItem[] = [];
		try {
			for (const item of group) {
				done.push(await this.keepOne(item, lease));
			}
		} catch (error) {
			// What was kept before the failure goes back, so that the step changes nothing.
			for (const item of done.reverse()) {
				await this.restoreOne(item, lease).catch(rollbackError => this.logService.error(`[BaseHalf] could not put ${item.resource.toString()} back`, rollbackError));
			}
			throw error;
		}
		return done;
	}

	private async keepOne(item: IBaseHalfItemLocation, lease: IBaseHalfWorkspaceMutationLease): Promise<IBaseHalfKeptItem> {
		const { resource, workspaceFolder, path } = item;
		if (!await this.fileService.exists(resource)) {
			throw new BaseHalfKeptRefusal(localize('basehalf.kept.notThere', "'{0}' is not there any more.", basename(resource)));
		}
		const mirror = this.mirrorDirectory(workspaceFolder, path);
		const layout = await this.layoutOf(workspaceFolder, path);
		const slot = await this.newSlot(workspaceFolder);
		const keptItem = joinPath(slot, KEPT_ITEM_FOLDER, basename(resource));
		const keptMirror = joinPath(slot, KEPT_MIRROR_FOLDER);
		await this.fileService.writeFile(joinPath(slot, KEPT_PLACE_FILE), VSBuffer.fromString(JSON.stringify({ path })));
		await this.fileService.createFolder(dirname(keptItem));
		// Following moved items is told first: what disappears is no move to recognize.
		this.movedItemsService.acceptWorkbenchDelete(workspaceFolder, path);
		try {
			// The window is told the delete of the item and of its card information, not moves into the kept versions.
			await this.fileService.move(resource, keptItem, false, FileOperation.DELETE);
			// A file there is its folder's own, such as the layout, where the item has the name of one.
			if ((await baseHalfStatIfThere(this.fileService, mirror))?.isDirectory) {
				await this.fileService.move(mirror, keptMirror, false, FileOperation.DELETE);
			}
			// The row and the anchor rows that name the item; its own layouts went with its card information.
			await this.canvasMirrorService.purgeNode(workspaceFolder, path, lease);
		} catch (error) {
			// A move can also fail after it was made: what is in the keep goes back.
			for (const [from, to] of [[keptMirror, mirror], [keptItem, resource]]) {
				if (await this.fileService.exists(from)) {
					await this.fileService.move(from, to, false, FileOperation.CREATE).catch(rollbackError => this.logService.error(`[BaseHalf] could not put ${to.toString()} back`, rollbackError));
				}
			}
			throw error;
		}
		this.logService.info(`[BaseHalf] kept ${path} for undo`);
		return { workspaceFolder, path, resource, slot, ...(layout.row ? { row: layout.row } : {}), edges: layout.edges, ownSizesMark: this.canvasMirrorService.ownSizesMark };
	}

	private async assertRestorable(item: IBaseHalfKeptItem): Promise<void> {
		const name = basename(item.resource);
		await this.assertNoLinkOnTheWay(item.workspaceFolder, item.slot);
		await this.assertNoLinkOnTheWay(item.workspaceFolder, this.mirrorDirectory(item.workspaceFolder, item.path));
		if (!await this.fileService.exists(joinPath(item.slot, KEPT_ITEM_FOLDER, name))) {
			throw new BaseHalfKeptRefusal(localize('basehalf.kept.gone', "'{0}' is in the Trash now. Restore it from there.", name));
		}
		if (await this.fileService.exists(item.resource) || baseHalfIsDraft(await baseHalfReadDraftFacts(this.fileService, item.workspaceFolder, item.path))) {
			throw new BaseHalfKeptRefusal(localize('basehalf.kept.taken', "'{0}' is there again. Undo did not replace it.", name));
		}
		if (!await this.fileService.exists(dirname(item.resource))) {
			throw new BaseHalfKeptRefusal(localize('basehalf.kept.folderGone', "The folder of '{0}' is not there any more.", name));
		}
	}

	private async restoreOne(item: IBaseHalfKeptItem, lease: IBaseHalfWorkspaceMutationLease): Promise<void> {
		const keptItem = joinPath(item.slot, KEPT_ITEM_FOLDER, basename(item.resource));
		const keptMirror = joinPath(item.slot, KEPT_MIRROR_FOLDER);
		const hasCardInformation = !!await baseHalfStatIfThere(this.fileService, keptMirror);
		// The row first: the item is drawn at its place when it appears.
		await this.restoreLayout(item, lease);
		if (hasCardInformation) {
			await this.returnCardInformation(item.workspaceFolder, item.path, keptMirror, baseHalfUsesTrash(this.configurationService, this.fileService, item.slot), true);
		}
		// The window is told the creation of the item, not a move out of the kept versions.
		await this.fileService.move(keptItem, item.resource, false, FileOperation.CREATE);
		await this.fileService.del(item.slot, { recursive: true }).catch(error => this.logService.warn(`[BaseHalf] could not clear ${item.slot.toString()}`, error));
		this.logService.info(`[BaseHalf] brought ${item.path} back`);
	}

	/** Puts the row and the anchor rows back, where nothing else took their place. */
	private async restoreLayout(item: IBaseHalfKeptItem, lease: IBaseHalfWorkspaceMutationLease): Promise<void> {
		if (!item.row && item.edges.length === 0) {
			return;
		}
		if (await baseHalfIsWorkspaceFolderMarked(this.fileService, item.workspaceFolder)) {
			return;
		}
		const folder = this.folderState(item.workspaceFolder, item.path);
		const cards = item.row ? [{ path: item.path, expected: null, next: { ...item.row, path: item.path } }] : [];
		const edges = item.edges.map(edge => ({ from: edge.from, to: edge.to, expected: null, next: edge }));
		for (const transition of [{ cards, edges }, { cards }]) {
			try {
				await this.canvasMirrorService.transitionCanvasState(folder, transition, lease, { takeBackOwnSizesSince: item.ownSizesMark });
				return;
			} catch (error) {
				if (!(error instanceof BaseHalfCanvasStateConflict)) {
					// A layout that cannot be read keeps the item from no undo: it gets a new place.
					this.logService.warn(`[BaseHalf] could not give ${item.path} its place back`, error);
					return;
				}
			}
		}
		// Another row took the place: the card is placed again when its canvas is drawn.
		this.logService.info(`[BaseHalf] the place of ${item.path} was taken; it gets a new one`);
	}

	private async layoutOf(workspaceFolder: URI, path: string): Promise<{ readonly row?: IBaseHalfCanvasCard; readonly edges: readonly IBaseHalfCanvasEdge[] }> {
		try {
			const canvas = await this.canvasMirrorService.readCanvas(this.folderState(workspaceFolder, path));
			return {
				row: canvas?.cards.find(card => card.path === path),
				edges: canvas?.edges.filter(edge => edge.from === path || edge.to === path) ?? []
			};
		} catch (error) {
			// A layout that cannot be read keeps no place to give back.
			this.logService.warn(`[BaseHalf] could not read the place of ${path}`, error);
			return { edges: [] };
		}
	}

	/** Saves the changes below the items that are not saved yet, so that what is kept is what the user sees. */
	private async saveChangesBelow(resources: readonly URI[]): Promise<void> {
		for (const workingCopy of this.workingCopyService.dirtyWorkingCopies) {
			if (!resources.some(resource => isEqualOrParent(workingCopy.resource, resource))) {
				continue;
			}
			await workingCopy.save();
			if (workingCopy.isDirty()) {
				throw new BaseHalfKeptRefusal(localize('basehalf.kept.unsaved', "'{0}' has changes that could not be saved. Nothing was deleted.", basename(workingCopy.resource)));
			}
		}
	}

	/** A new keep in this window's part of the kept versions of the folder. */
	private async newSlot(workspaceFolder: URI): Promise<URI> {
		const slot = joinPath(this.windowFolder(workspaceFolder), generateUuid());
		await this.assertNoLinkOnTheWay(workspaceFolder, slot);
		await baseHalfEnsureMirrorIgnoreFile(this.fileService, workspaceFolder);
		await this.fileService.createFolder(slot);
		if (!this.keeping.has(workspaceFolder.toString())) {
			this.keeping.set(workspaceFolder.toString(), workspaceFolder);
			await this.renewMark(workspaceFolder);
		}
		return slot;
	}

	/** Refuses a step where the way to a folder of BaseHalf's leads through a link: nothing is moved or deleted behind one, where files can be that are not BaseHalf's. */
	private async assertNoLinkOnTheWay(workspaceFolder: URI, folder: URI): Promise<void> {
		try {
			await baseHalfAssertBhPathComponentsNotSymbolicLink(this.fileService, workspaceFolder, folder);
		} catch (error) {
			throw error instanceof BaseHalfMirrorSymbolicLinkError ? new BaseHalfKeptRefusal(baseHalfPlainFailureReason(error)) : error;
		}
	}

	private async renewMarks(): Promise<void> {
		for (const workspaceFolder of this.keeping.values()) {
			await this.renewMark(workspaceFolder).catch(error => this.logService.warn(`[BaseHalf] could not renew the mark of what is kept of ${workspaceFolder.toString()}`, error));
		}
	}

	private async renewMark(workspaceFolder: URI, windowFolder = this.windowFolder(workspaceFolder)): Promise<void> {
		const mark = joinPath(windowFolder, KEPT_MARK_FILE);
		await baseHalfAssertBhPathComponentsNotSymbolicLink(this.fileService, workspaceFolder, mark);
		await this.fileService.writeFile(mark, VSBuffer.fromString(JSON.stringify({ renewed: Date.now() })));
	}

	/** Whether no window has renewed the mark of a window's kept versions for a while. */
	private async isStale(windowFolder: URI): Promise<boolean> {
		// Without a mark, the folder's own time tells.
		let renewed = (await this.fileService.stat(windowFolder)).mtime;
		try {
			const mark = JSON.parse((await this.fileService.readFile(joinPath(windowFolder, KEPT_MARK_FILE))).value.toString()) as { readonly renewed?: unknown };
			if (typeof mark.renewed === 'number') {
				renewed = mark.renewed;
			}
		} catch {
			// No mark.
		}
		return Date.now() - renewed > KEPT_MARK_STALE_MS;
	}

	private async flushOwn(): Promise<void> {
		for (const workspaceFolder of this.keeping.values()) {
			await this.flush(workspaceFolder, this.windowFolder(workspaceFolder)).catch(error => this.logService.error(`[BaseHalf] could not move the kept versions of ${workspaceFolder.toString()} to the Trash`, error));
		}
		this.keeping.clear();
	}

	/**
	 * Sends every keep of a window's part of the kept versions to the Trash, or
	 * deletes it for good when the Trash is off. A keep that the Trash refuses,
	 * or that cannot be read, stays, and the next sweep tries again. Only what
	 * the folder itself holds is touched: a link, also one on the way to it,
	 * can lead to files that are not BaseHalf's.
	 */
	private async flush(workspaceFolder: URI, windowFolder: URI): Promise<void> {
		await baseHalfAssertBhPathComponentsNotSymbolicLink(this.fileService, workspaceFolder, windowFolder);
		const slots: { readonly resource: URI; readonly mtime: number }[] = [];
		for (const entry of await baseHalfListFolder(this.fileService, windowFolder) ?? []) {
			if (entry.isDirectory && !entry.isSymbolicLink) {
				slots.push({ resource: entry.resource, mtime: (await this.fileService.stat(entry.resource)).mtime });
			}
		}
		// The latest first: of items that were deleted under one name, the card information of the last waits at the path for a restore.
		slots.sort((one, other) => other.mtime - one.mtime);
		let left = false;
		let renewed = Date.now();
		for (const slot of slots) {
			try {
				await this.flushSlot(workspaceFolder, slot.resource);
			} catch (error) {
				left = true;
				this.logService.warn(`[BaseHalf] ${slot.resource.toString()} stays kept: it could not go to the Trash`, error);
			}
			// Many keeps take a while: no other window takes the rest meanwhile.
			if (Date.now() - renewed > KEPT_MARK_RENEWAL_MS) {
				renewed = Date.now();
				await this.renewMark(workspaceFolder, windowFolder).catch(error => this.logService.warn(`[BaseHalf] could not renew the mark of ${windowFolder.toString()}`, error));
			}
		}
		if (!left) {
			await this.fileService.del(windowFolder, { recursive: true }).catch(error => this.logService.warn(`[BaseHalf] could not clear ${windowFolder.toString()}`, error));
		}
	}

	private async flushSlot(workspaceFolder: URI, slot: URI): Promise<void> {
		const held = new Map((await baseHalfListFolder(this.fileService, slot) ?? []).filter(entry => !entry.isSymbolicLink).map(entry => [entry.name, entry]));
		const placeFile = held.get(KEPT_PLACE_FILE);
		// A keep of a file changed in place has no place: it is its other version.
		const place = placeFile?.isFile ? placeOf((await this.fileService.readFile(placeFile.resource)).value.toString()) : undefined;
		// Its feature keeps elsewhere what the user may want of the version, and a file changed in place is at its
		// path. A version whose file is gone goes to the Trash all the same: it may be the last one there is.
		if (place?.trash === false && (place.file === undefined || (isItemPath(place.file) && await this.fileService.exists(joinPath(workspaceFolder, ...place.file.split('/')))))) {
			await this.fileService.del(slot, { recursive: true });
			return;
		}
		const path = place?.path;
		const trash = baseHalfUsesTrash(this.configurationService, this.fileService, slot);
		const itemFolder = held.get(KEPT_ITEM_FOLDER);
		for (const item of itemFolder?.isDirectory ? await baseHalfListFolder(this.fileService, itemFolder.resource) ?? [] : []) {
			await this.discard(workspaceFolder, path, item.resource, trash);
		}
		const mirrorFolder = held.get(KEPT_MIRROR_FOLDER);
		const taken: IBaseHalfListedItem[] = [];
		if (trash && path !== undefined && mirrorFolder?.isDirectory && await this.staysOnTrash(mirrorFolder.resource, taken)) {
			for (const item of taken) {
				await this.fileService.del(item.resource, { recursive: item.isDirectory });
			}
			// What stays for a restore from the Trash.
			await this.returnCardInformation(workspaceFolder, path, mirrorFolder.resource, trash, false);
		}
		// The other version of a file that a step changed in place lies in the keep itself.
		for (const entry of held.values()) {
			if (entry.isFile && entry !== placeFile) {
				await this.fileService.del(entry.resource, { useTrash: trash });
			}
		}
		await this.fileService.del(slot, { recursive: true });
	}

	/**
	 * Sends a kept item to the Trash from its path, so that Put Back in Finder
	 * returns it there: the Trash keeps the place an item had when it went in.
	 * An item whose path another item took, or whose folder is gone, goes from
	 * the kept versions. Without the Trash, it is deleted for good where it is.
	 * The window was told the item's delete when it was kept, and is told
	 * nothing of its way back to its path.
	 */
	private async discard(workspaceFolder: URI, path: string | undefined, kept: URI, trash: boolean): Promise<void> {
		const home = trash && path !== undefined ? joinPath(workspaceFolder, ...path.split('/')) : undefined;
		const atHome = home !== undefined && await this.fileService.exists(dirname(home))
			&& await this.fileService.move(kept, home, false, 'nothing').then(() => true, () => false);
		if (!home || !atHome) {
			await this.fileService.del(kept, { recursive: true, useTrash: trash });
			return;
		}
		try {
			// What disappears is no move to recognize.
			this.movedItemsService.acceptWorkbenchDelete(workspaceFolder, path!);
			await this.fileService.del(home, { recursive: true, useTrash: true });
		} catch (error) {
			// What the Trash refused stays kept, and the next window tries again.
			await this.fileService.move(home, kept, false, 'nothing');
			throw error;
		}
	}

	/**
	 * Whether something of kept card information stays when its item goes to the
	 * Trash. What does not is put into `taken`, a folder in which nothing stays
	 * as one, and a link as a link.
	 */
	private async staysOnTrash(folder: URI, taken: IBaseHalfListedItem[]): Promise<boolean> {
		const children = await baseHalfListFolder(this.fileService, folder) ?? [];
		const names = new Set(children.filter(child => child.isFile && !child.isSymbolicLink).map(child => child.name));
		let stays = false;
		for (const child of children) {
			const before = taken.length;
			if (!child.isSymbolicLink && (child.isDirectory ? await this.staysOnTrash(child.resource, taken) : baseHalfStaysOnTrash(child.name, names))) {
				stays = true;
			} else {
				taken.length = before;
				taken.push(child);
			}
		}
		return stays;
	}

	/**
	 * Moves kept card information to its place in `.bh/mirror/`, in one move
	 * where nothing is there. Where its item comes back too (`withItem`), a file
	 * that is in the place of one of its files gives way. Where the item went to
	 * the Trash, and the path is another card's by now, an item's, a draft's, or
	 * that of an item which was deleted later, it would become that card's:
	 * there it is the one that gives way, as where a file of the folder's own has
	 * the place of its folder.
	 */
	private async returnCardInformation(workspaceFolder: URI, path: string, kept: URI, trash: boolean, withItem: boolean, hasNoPlace = false): Promise<void> {
		const place = this.mirrorDirectory(workspaceFolder, path);
		await baseHalfAssertMirrorPathComponentsNotSymbolicLink(this.fileService, workspaceFolder, place);
		const itemIsThere = !!await baseHalfStatIfThere(this.fileService, joinPath(workspaceFolder, ...path.split('/')));
		let there: readonly IBaseHalfListedItem[] | undefined;
		try {
			there = await baseHalfListFolder(this.fileService, place);
		} catch (error) {
			if (toFileOperationResult(error as Error) !== FileOperationResult.FILE_NOT_DIRECTORY) {
				throw error;
			}
			hasNoPlace = true;
		}
		if (!itemIsThere && !there && !hasNoPlace) {
			// Only where it is not there: `createFolder` reads all that a folder holds.
			if (!await baseHalfStatIfThere(this.fileService, dirname(place))) {
				await this.fileService.createFolder(dirname(place));
			}
			await this.fileService.move(kept, place, false, FileOperation.CREATE);
			return;
		}
		if ((await this.fileService.stat(kept)).isSymbolicLink) {
			return;
		}
		const taken = hasNoPlace || (!withItem && (itemIsThere || !!there?.some(child => child.isFile && baseHalfMayStayOnTrash(child.name))));
		const found = new Map(there?.map(child => [child.name, child]));
		for (const child of inOrderOfReturn(await baseHalfListFolder(this.fileService, kept) ?? [])) {
			const target = joinPath(place, child.name);
			if (child.isSymbolicLink || (child.isFile && !baseHalfIsCardInformation(child.name))) {
				continue;
			}
			if (child.isDirectory) {
				await this.returnCardInformation(workspaceFolder, `${path}/${child.name}`, child.resource, trash, withItem, hasNoPlace);
				continue;
			}
			const other = found.get(child.name);
			const givesWay = withItem && other?.isFile && !other.isSymbolicLink;
			if (givesWay) {
				await this.giveWay(workspaceFolder, target, target, trash);
			}
			if (taken || (other && !givesWay)) {
				await this.giveWay(workspaceFolder, child.resource, target, trash);
			} else {
				await this.fileService.move(child.resource, target, false, FileOperation.CREATE);
			}
		}
	}

	/**
	 * A file of card information whose place is another card's goes (mirror file
	 * resilience, "Structural operations"): the original of an edited file, and
	 * a file too large for a recovery copy, to the Trash, a color for good, and
	 * any other file once it is saved as a recovery copy.
	 */
	private async giveWay(workspaceFolder: URI, file: URI, place: URI, trash: boolean): Promise<void> {
		const name = basename(file);
		const toTrash = baseHalfIsEditOriginalName(name) || (await this.fileService.stat(file)).size > BASEHALF_RECOVERY_COPY_MAX_BYTES;
		if (!toTrash && name !== BASEHALF_APPEARANCE_FILE_NAME) {
			await baseHalfPreserveMirrorBytes(this.fileService, workspaceFolder, place, (await this.fileService.readFile(file, { atomic: true })).value);
		}
		await this.fileService.del(file, { useTrash: toTrash && trash });
	}

	private windowFolder(workspaceFolder: URI): URI {
		return joinPath(workspaceFolder, '.bh', 'cache', 'kept', this.windowKey);
	}

	private mirrorDirectory(workspaceFolder: URI, path: string): URI {
		return joinPath(baseHalfMirrorRoot(workspaceFolder), ...baseHalfMirrorPathSegments(path));
	}

	private location(resource: URI): IBaseHalfItemLocation | undefined {
		const folder = this.contextService.getWorkspaceFolder(resource);
		const path = folder ? getRelativePath(folder.uri, resource) : undefined;
		if (!folder || !path || path === '.bh' || path.startsWith('.bh/')) {
			return undefined;
		}
		return { resource, workspaceFolder: folder.uri, path };
	}

	/** The folder of the item at `path`, as the canvas mirror addresses its layout. */
	private folderState(workspaceFolder: URI, path: string): IBaseHalfCanvasFolderState {
		const slash = path.lastIndexOf('/');
		const relativePath = slash < 0 ? '' : path.slice(0, slash);
		return { resource: relativePath ? joinPath(workspaceFolder, ...relativePath.split('/')) : workspaceFolder, workspaceFolder, relativePath, source: 'api' };
	}
}

/**
 * One step of the canvas undo over items (exact undo): a delete, whose undo
 * brings the items back, or what the canvas made, whose undo keeps it. A
 * step that cannot be undone or redone as it was says why, changes nothing,
 * and is done with; the next undo goes to the step before.
 */
class BaseHalfKeptStep implements IWorkspaceUndoRedoElement {
	readonly type = UndoRedoElementType.Workspace;
	readonly code = 'basehalf.keptVersions';
	/** A resource of the step's own: the items' own undo stacks, such as a note's text, stay apart from it. */
	readonly resources: readonly URI[] = [URI.from({ scheme: 'basehalf-kept', path: `/${generateUuid()}` })];
	private state: 'done' | 'undone' | 'over' = 'done';

	constructor(
		readonly label: string,
		private readonly items: readonly URI[],
		/** What the step did: deleted the items, or made them. */
		private readonly did: 'delete' | 'make',
		private kept: readonly IBaseHalfKeptItem[],
		private readonly service: BaseHalfKeptVersionsService
	) { }

	async undo(): Promise<void> {
		if (this.state === 'done') {
			await this.run(this.did === 'delete' ? 'restore' : 'keep', 'undone');
		}
	}

	async redo(): Promise<void> {
		if (this.state === 'undone') {
			await this.run(this.did === 'delete' ? 'keep' : 'restore', 'done');
		}
	}

	private async run(action: 'keep' | 'restore', next: 'done' | 'undone'): Promise<void> {
		try {
			if (action === 'keep') {
				this.kept = await this.service.keep(this.items);
			} else {
				await this.service.restore(this.kept);
				this.kept = [];
			}
			this.state = next;
		} catch (error) {
			if (!(error instanceof BaseHalfKeptRefusal)) {
				throw error;
			}
			this.service.notify(error.message);
			this.state = 'over';
		}
	}
}

/** One step of the canvas undo that changed files in place: undo and redo swap each with its other version. */
class BaseHalfReplaceStep implements IWorkspaceUndoRedoElement {
	readonly type = UndoRedoElementType.Workspace;
	readonly code = 'basehalf.keptVersions.replace';
	readonly resources: readonly URI[] = [URI.from({ scheme: 'basehalf-kept', path: `/${generateUuid()}` })];
	private state: 'done' | 'undone' | 'over' = 'done';

	constructor(
		readonly label: string,
		private readonly files: readonly IBaseHalfKeptFile[],
		private readonly service: BaseHalfKeptVersionsService
	) { }

	async undo(): Promise<void> {
		if (this.state === 'done') {
			await this.run('undone');
		}
	}

	async redo(): Promise<void> {
		if (this.state === 'undone') {
			await this.run('done');
		}
	}

	private async run(next: 'done' | 'undone'): Promise<void> {
		const done: IBaseHalfKeptFile[] = [];
		try {
			for (const file of this.files) {
				await this.service.swap(file);
				done.push(file);
			}
			this.state = next;
		} catch (error) {
			for (const file of done.reverse()) {
				await this.service.swap(file).catch(() => undefined);
			}
			if (!(error instanceof BaseHalfKeptRefusal)) {
				throw error;
			}
			this.service.notify(error.message);
			this.state = 'over';
		}
	}
}

/** The items that are not inside another of them, each once. */
function topmost(items: readonly URI[]): URI[] {
	const unique = [...new Map(items.map(item => [item.toString(), item])).values()];
	return unique.filter(item => !unique.some(other => other !== item && isEqualOrParent(item, other)));
}

/** What the place file of a keep says. A path that no item can have is none. */
function placeOf(text: string): IBaseHalfKeptPlace | undefined {
	let place: { readonly [K in keyof IBaseHalfKeptPlace]?: unknown };
	try {
		place = JSON.parse(text) ?? {};
	} catch {
		// A write that was cut short, before anything was moved into the keep.
		return undefined;
	}
	return {
		...(isItemPath(place.path) ? { path: place.path } : {}),
		...(typeof place.trash === 'boolean' ? { trash: place.trash } : {}),
		...(typeof place.file === 'string' ? { file: place.file } : {})
	};
}

/** Whether an item of a workspace folder can have this path. */
function isItemPath(path: unknown): path is string {
	return typeof path === 'string' && !/^\.bh(?:\/|$)/.test(path) && path.split('/').every(segment => segment !== '' && segment !== '.' && segment !== '..');
}

/** The original of an edited file before its record, and `generation.yaml` before `made.yaml`: where the moves stop in between, what the sweep of a keep takes unless the other is beside it is not left in the keep alone. */
function inOrderOfReturn(files: readonly IBaseHalfListedItem[]): IBaseHalfListedItem[] {
	const first = (file: IBaseHalfListedItem) => baseHalfIsEditOriginalName(file.name) || file.name === BASEHALF_GENERATION_INFO_FILE;
	return [...files.filter(first), ...files.filter(file => !first(file))];
}

function byWorkspaceFolder<T extends { readonly workspaceFolder: URI }>(items: readonly T[]): T[][] {
	const groups = new Map<string, T[]>();
	for (const item of items) {
		const key = item.workspaceFolder.toString();
		groups.set(key, [...groups.get(key) ?? [], item]);
	}
	return [...groups.values()];
}

registerSingleton(IBaseHalfKeptVersionsService, BaseHalfKeptVersionsService, InstantiationType.Delayed);
