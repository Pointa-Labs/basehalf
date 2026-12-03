/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { RunOnceScheduler } from '../../../../base/common/async.js';
import { Event } from '../../../../base/common/event.js';
import { VSBuffer } from '../../../../base/common/buffer.js';
import { Disposable, DisposableStore, IDisposable } from '../../../../base/common/lifecycle.js';
import { basename, relativePath as getRelativePath } from '../../../../base/common/resources.js';
import { URI } from '../../../../base/common/uri.js';
import { localize } from '../../../../nls.js';
import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { FileOperation, FileOperationResult, IFileService, toFileOperationResult } from '../../../../platform/files/common/files.js';
import { ILogService } from '../../../../platform/log/common/log.js';
import { INotificationHandle, INotificationService, Severity } from '../../../../platform/notification/common/notification.js';
import { IWorkspaceContextService } from '../../../../platform/workspace/common/workspace.js';
import { IUriIdentityService } from '../../../../platform/uriIdentity/common/uriIdentity.js';
import { IWorkbenchContribution, registerWorkbenchContribution2, WorkbenchPhase } from '../../../common/contributions.js';
import { IWorkingCopyFileOperationPreconditionGuard, IWorkingCopyFileService, SourceTargetPair } from '../../../services/workingCopy/common/workingCopyFileService.js';
import { IWorkingCopyService } from '../../../services/workingCopy/common/workingCopyService.js';
import { IBaseHalfAdhdMirrorService } from '../../markdown/common/basehalfAdhdMirror.js';
import { BaseHalfBadgeKind, IBaseHalfBadgeMirrorService, IBaseHalfBadgeNode } from '../../references/common/basehalfBadgeMirror.js';
import { IBaseHalfCanvasMirrorService } from '../../canvas/common/basehalfCanvasMirror.js';
import { IBaseHalfCanvasNavigationService, IBaseHalfWorkspaceResource } from '../../navigation/common/basehalfCanvasNavigation.js';
import { IBaseHalfCanvasViewportStateService } from '../../canvas/common/basehalfCanvasViewportState.js';
import { BaseHalfCardDetailProjection } from '../../cardDetail/common/basehalfCardDetail.js';
import { baseHalfIsEditOriginalName } from '../../mediaEdit/common/basehalfEditRecord.js';
import { baseHalfNoteGoneOriginals, baseHalfReleaseEditOriginal, IBaseHalfOriginalReleaseServices } from '../../mediaEdit/common/basehalfGoneOriginals.js';
import { baseHalfCommitMirrorFile } from '../../workspace/common/basehalfMirrorFileCommit.js';
import { baseHalfPreserveMirrorBytes } from '../../workspace/common/basehalfMirrorRecovery.js';
import { IBaseHalfMovedItem } from '../common/basehalfMovedItems.js';
import { IBaseHalfMovedItemsService } from '../common/basehalfMovedItemsService.js';
import { baseHalfPlainFailureReason } from '../../workspace/common/basehalfPlainFailureReason.js';
import {
	baseHalfIsMirrorSubtree,
	baseHalfAssertMirrorPathComponentsNotSymbolicLink,
	baseHalfMirrorPathSegments,
	baseHalfMirrorResource,
	baseHalfMirrorRoot,
	baseHalfPruneEmptyMirrorDirectories,
	baseHalfRemapSubtreeRel,
	baseHalfWalkMirror,
	IBaseHalfMirrorFileEntry
} from '../../workspace/common/basehalfMirrorTree.js';
import { BaseHalfMirrorCascadeStageError, baseHalfUpdateCanvasViewportsForStructuralChange, baseHalfMirrorCascadeCompletedMutations, baseHalfMoveCrossesWorkspaceRoots, baseHalfPrepareStructuralDetail, baseHalfRelocateBadgeText, baseHalfRunRequiredCascadeStages, baseHalfShouldRepublishCascadeRecoveryPrompt, baseHalfStructuralOperationAffectsResource } from '../common/basehalfMirrorCascadeOperation.js';
import { BASEHALF_UPSTREAM_SIDECAR_FILE_NAME } from '../../references/common/basehalfReferenceStore.js';
import { IBaseHalfStructuralMutationReservation, IBaseHalfWorkspaceMutationCoordinator, IBaseHalfWorkspaceMutationLease } from '../../workspace/common/basehalfWorkspaceMutation.js';
import { baseHalfStructuralEditorFlushOptions, BASEHALF_CARD_DETAIL_PANE_ID, IBaseHalfEditorFlushService } from '../../navigation/common/basehalfEditorFlush.js';
import { IBaseHalfGenerationTaskStore } from '../../generation/common/basehalfVideoGeneration.js';
import { BASEHALF_GENERATION_INFO_FILE, BASEHALF_GENERATION_MADE_FILE } from '../../generation/common/basehalfGenerationInfo.js';
import { baseHalfDraftAsidePath, baseHalfIsDraft, baseHalfReadDraftFacts, baseHalfWalkDraftInformation } from '../../generation/common/basehalfGenerationDraft.js';
import {
	BASEHALF_APPEARANCE_FILE_NAME,
	BASEHALF_BADGE_FILE_NAME,
	baseHalfDeleteMirrorFile,
	baseHalfFilesMovedAsTheyAre,
	baseHalfIsEditFile,
	baseHalfIsSameMirrorFile,
	baseHalfMoveMirrorFile,
	baseHalfPreserveUnreadableGenerationFile,
	baseHalfReadMirrorFile,
	baseHalfRecoverAndDeleteMirrorFile,
	baseHalfWriteMirrorFile
} from '../common/basehalfMirrorFiles.js';
// The draft operations that a draft at the new path of a moved item moves aside with.
import './basehalfDraftOperations.js';
import { baseHalfIsWorkspaceFolderMarked } from '../../workspace/common/basehalfSourceTreeMarker.js';
import { baseHalfUsesTrash } from '../../workspace/common/basehalfTrash.js';
import { IBaseHalfDraftOperations } from '../common/basehalfDraftOperations.js';

/** How many moved items of one relocation run are looked up on disk at the same time. */
const RELOCATION_CHECKS_AT_ONCE = 16;

/** A path in a workspace folder. */
interface IBaseHalfWorkspacePath {
	readonly workspaceFolder: URI;
	readonly relativePath: string;
}

/**
 * What the card information at the paths of a structural operation was
 * before it reached the disk, which the cascade can no longer tell
 * afterwards (generation cards, "Drafts and missing files" and "Deleting").
 */
interface IBaseHalfCardInformationBefore {
	/** The drafts at or below the targets of a move: no item was at their paths. */
	readonly drafts: IBaseHalfWorkspacePath[];
	/** The generation cards with their file and without a `made.yaml` at or below the deleted paths, such as a file uploaded to a draft. */
	readonly withoutRecord: IBaseHalfWorkspacePath[];
}

interface IBaseHalfPreparedStructuralOperation {
	readonly operation: FileOperation.MOVE | FileOperation.DELETE;
	readonly reservation: IBaseHalfStructuralMutationReservation;
	readonly before: IBaseHalfCardInformationBefore;
	finalized: boolean;
	published: boolean;
	publication?: Promise<void>;
}

interface IBaseHalfCascadeStage {
	readonly label: string;
	run(lease: IBaseHalfWorkspaceMutationLease): Promise<void>;
}

interface IBaseHalfCascadePlan {
	readonly workspaceFolder: URI;
	readonly description: string;
	readonly stages: readonly IBaseHalfCascadeStage[];
	/** The node whose old mirror directory is pruned of empty directories once every stage finished. */
	readonly prune?: string;
}

interface IBaseHalfPendingCascadeRecovery {
	readonly workspaceFolders: readonly URI[];
	readonly description: string;
	readonly stages: readonly IBaseHalfCascadeStage[];
	readonly lease: IBaseHalfWorkspaceMutationLease;
	readonly completion: Promise<void>;
	resolveCompletion(): void;
	rejectCompletion(error: unknown): void;
	nextStage: number;
	lastFailure: unknown;
	/** The user chose Skip: the stages from `nextStage` on did not run. */
	skipped?: boolean;
	running?: Promise<void>;
	notification?: { readonly handle: INotificationHandle; readonly closeListener: IDisposable; suppressed: boolean };
	notificationRepublishQueued?: boolean;
}

/**
 * Keeps `.bh/mirror/` in step with the files it annotates. The mirror is
 * addressed by workspace-relative path, so when a node moves or dies its own
 * mirror files must follow or fall away.
 *
 * In-app file operations (Explorer rename/delete, card renames, extension
 * `workspace.fs` calls) all flow through `IWorkingCopyFileService`; this
 * contribution listens there and cascades, for the moved or deleted node and
 * every node below it:
 *
 *  - MOVE   → a draft whose card information is at the new path moves
 *             aside, canvas relocate (geometry + edge anchor rows), ADHD
 *             reading aids relocate, and the node's own `badge.yaml`
 *             (description), `upstream.yaml` (its upstream list, D37),
 *             `generation.yaml`, and `made.yaml` (D63) move with its mirror
 *             directory, and so does every other file in it as it is, such
 *             as its color, its comments, and the original of an edited file;
 *             the task records of a generation that
 *             runs on it take its new path between the copy of its
 *             generation information and the removal of the old copy, so
 *             that the path a record names always holds the card's
 *             `generation.yaml`. The per-machine canvas viewports of the
 *             moved subtree (and of a replaced destination) are forgotten.
 *  - DELETE → canvas purge, ADHD dropped, the node's badge retired, and the
 *             canvas viewports of the subtree forgotten. A delete to the trash
 *             keeps every other file, so a restore brings the card back
 *             whole; a permanent delete removes them, apart from an edit
 *             record and its original, which wait for their file for 30 days.
 *             A generated file without a `made.yaml`, one that was
 *             uploaded to a draft, loses its `generation.yaml` with any delete,
 *             so that it does not stay behind as a draft.
 *
 * The cascade never changes another node's upstream list: entries that named
 * a moved or deleted node become dangling and stay visible until the rename
 * refactor the user confirms (reference graph, "Removed cascades"). Recipe
 * input bindings are not rewritten or removed either; a binding to a deleted
 * source shows as a missing source. The one cross-node rewrite is of legacy
 * `references` and `referenced_by` badge items that name a moved path, so a
 * pair a migration has not moved yet stays complete.
 *
 * Operations that happen OUTSIDE the app (a terminal `mv`, an agent's tools)
 * don't pass through the working-copy service. What following moved items
 * recognizes is relocated here; on workspace open every badge whose disk node
 * is gone and that is no draft's is marked `orphan`, preserving its
 * description, and a file reappearing clears the flag again via file events.
 *
 * All cascades run on one FIFO queue so two rapid operations (rename A→B, then
 * B→C) can never interleave their multi-file rewrites.
 *
 * Mirror content that cannot be read never stops a stage: the mirror services
 * leave such a file in place or work on its readable part. A stage fails only
 * when the file system refuses the operation, and the user can then retry or
 * skip the rest of the metadata update, so the workspace is never locked
 * (mirror file resilience, "Structural operations").
 */
export class BaseHalfMirrorCascadeContribution extends Disposable implements IWorkbenchContribution {

	static readonly ID = 'workbench.contrib.basehalf.mirrorCascade';

	private queue: Promise<void> = Promise.resolve();
	private readonly pendingCascadeRecoveries = new Set<IBaseHalfPendingCascadeRecovery>();
	private disposed = false;

	constructor(
		@IWorkingCopyFileService workingCopyFileService: IWorkingCopyFileService,
		@IBaseHalfCanvasNavigationService private readonly canvasNavigationService: IBaseHalfCanvasNavigationService,
		@IBaseHalfEditorFlushService private readonly editorFlushService: IBaseHalfEditorFlushService,
		@IWorkspaceContextService private readonly contextService: IWorkspaceContextService,
		@IUriIdentityService private readonly uriIdentityService: IUriIdentityService,
		@IFileService private readonly fileService: IFileService,
		@IConfigurationService private readonly configurationService: IConfigurationService,
		@ILogService private readonly logService: ILogService,
		@INotificationService private readonly notificationService: INotificationService,
		@IBaseHalfBadgeMirrorService private readonly badgeMirrorService: IBaseHalfBadgeMirrorService,
		@IBaseHalfCanvasMirrorService private readonly canvasMirrorService: IBaseHalfCanvasMirrorService,
		@IBaseHalfAdhdMirrorService private readonly adhdMirrorService: IBaseHalfAdhdMirrorService,
		@IBaseHalfCanvasViewportStateService private readonly viewportStateService: IBaseHalfCanvasViewportStateService,
		@IBaseHalfWorkspaceMutationCoordinator private readonly workspaceMutationCoordinator: IBaseHalfWorkspaceMutationCoordinator,
		@IBaseHalfGenerationTaskStore private readonly taskStore: IBaseHalfGenerationTaskStore,
		@IBaseHalfDraftOperations private readonly draftOperations: IBaseHalfDraftOperations,
		@IBaseHalfMovedItemsService private readonly movedItemsService: IBaseHalfMovedItemsService,
		@IWorkingCopyService private readonly workingCopyService: IWorkingCopyService
	) {
		super();

		// Items that were moved outside BaseHalf: their card information follows.
		// Every pair that is still pending is tried with each comparison, not only the new ones.
		this._register(this.movedItemsService.onDidRecognize(event => this.enqueue(() => this.followMoves(event.workspaceFolder, this.movedItemsService.getPendingMoves(event.workspaceFolder)))));
		// A move that was held back is tried again when what held it back ends.
		// Many of these events come in a row, and a run that reports progress has not ended.
		const retry = this._register(new RunOnceScheduler(() => this.retryPendingMoves(), 100));
		this._register(this.workingCopyService.onDidChangeDirty(() => retry.schedule()));

		this._register(workingCopyFileService.addFileOperationPrecondition({
			prepare: (files, operation) => this.prepareStructuralDetail(files, operation)
		}));

		this._register(this.fileService.onDidFilesChange(event => {
			for (const resource of event.rawAdded) {
				this.handleAppeared(resource);
			}
		}));

		this._register(this.canvasMirrorService.onDidPreserveUnreadableCanvas(event => {
			this.logService.warn(`BaseHalf canvas mirror: replaced the ${event.damage.kind === 'partial' ? 'partly unreadable' : 'unreadable'} layout of '${event.relativePath}' (${event.damage.reason}); its bytes are kept at ${event.recoveryCopy.toString()}`);
			this.notificationService.info(localize(
				'basehalf.mirrorCascade.canvasLayoutRecovered',
				"BaseHalf could not read part of the saved layout of {0}, so it saved a new one. A copy of the old one is kept.",
				event.relativePath || basename(event.workspaceFolder)
			));
		}));
		this._register(this.badgeMirrorService.onDidPreserveUnreadableBadge(event => {
			this.logService.warn(`BaseHalf badge mirror: replaced the unreadable badge of '${event.relativePath}' (${event.reason}); its bytes are kept at ${event.recoveryCopy.toString()}`);
			this.notificationService.info(localize(
				'basehalf.mirrorCascade.badgeRecovered',
				"BaseHalf could not read the saved description of {0}, so it saved the new one. A copy of the old one is kept.",
				event.relativePath || basename(event.workspaceFolder)
			));
		}));
		this._register(this.adhdMirrorService.onDidPreserveUnreadableAdhd(event => {
			this.logService.warn(`BaseHalf ADHD mirror: replaced the unreadable reading aids of '${event.relativePath}' (${event.reason}); their bytes are kept at ${event.recoveryCopy.toString()}`);
			this.notificationService.info(localize(
				'basehalf.mirrorCascade.adhdRecovered',
				"BaseHalf could not read the saved reading aids of {0}, so it saved new ones. A copy of the old ones is kept.",
				event.relativePath
			));
		}));

		this._register(this.contextService.onDidChangeWorkspaceFolders(event => {
			for (const added of event.added) {
				this.enqueue(() => this.sweepOrphansAfterComparison(added.uri));
			}
		}));

		for (const folder of this.contextService.getWorkspace().folders) {
			this.enqueue(() => this.sweepOrphansAfterComparison(folder.uri));
		}
	}

	private async prepareStructuralDetail(files: readonly SourceTargetPair[], operation: FileOperation): Promise<IWorkingCopyFileOperationPreconditionGuard | void> {
		if (operation !== FileOperation.MOVE && operation !== FileOperation.DELETE) {
			return;
		}
		if (operation === FileOperation.MOVE && baseHalfMoveCrossesWorkspaceRoots(files, resource => this.contextService.getWorkspaceFolder(resource)?.uri)) {
			throw new Error(localize('basehalf.mirrorCascade.crossRootMove', "Moving an item between workspace folders is not supported, because upstream lists can only name items in their own workspace folder."));
		}
		const affectedPaths = this.operationAffectedPaths(files);
		const workspaces = this.operationWorkspaces(files);
		if (affectedPaths.length === 0 || workspaces.length === 0) {
			return;
		}
		const pendingRecovery = this.pendingRecoveryFor(workspaces);
		if (pendingRecovery) {
			throw new Error(localize('basehalf.mirrorCascade.recoveryPending', "BaseHalf is still updating its cards and badges after an earlier change ({0}). Choose Retry or Skip in Notifications before moving or deleting these items again.", pendingRecovery.description));
		}

		// This is deliberately the first await boundary in BaseHalf's prepare:
		// commit order is the order operations reach this hard barrier after VS
		// Code participants complete, not the order of un-awaited API calls.
		const context: IBaseHalfPreparedStructuralOperation = {
			operation,
			reservation: this.workspaceMutationCoordinator.reserveStructural(workspaces, affectedPaths),
			before: { drafts: [], withoutRecord: [] },
			finalized: false,
			published: false
		};
		let fence: IDisposable | undefined;
		try {
			await context.reservation.ready;
			if (this.disposed) {
				throw new Error('BaseHalf mirror cascade was disposed before the file operation reached its commit barrier.');
			}
			const activeEditor = this.activeEditorProjection();
			const preparedFence = await baseHalfPrepareStructuralDetail(
				operation,
				files,
				activeEditor?.resource,
				() => {
					const fences = new DisposableStore();
					for (const path of affectedPaths) {
						fences.add(this.workspaceMutationCoordinator.acquireResourceMutationFence(path.workspace, path.relativePath));
					}
					return fences;
				},
				async () => this.flushAffectedActiveProjection(files, operation)
			);
			fence = preparedFence || undefined;
			await context.reservation.runPrepared(() => this.readCardInformationBefore(operation, files, context.before));
			let disposed = false;
			return {
				didRun: completedFiles => this.finalizePreparedOperation(context, completedFiles, false),
				didFail: completedFiles => this.finalizePreparedOperation(context, completedFiles, true),
				afterPublicEvents: () => this.publishPreparedOperation(context),
				dispose: () => {
					if (disposed) {
						return;
					}
					disposed = true;
					if (context.finalized) {
						if (!context.published) {
							void this.publishPreparedOperation(context);
						}
					} else {
						void this.abortPreparedOperation(context);
					}
					fence?.dispose();
				}
			};
		} catch (error) {
			fence?.dispose();
			await this.abortPreparedOperation(context);
			throw error;
		}
	}

	private async flushAffectedActiveProjection(files: readonly SourceTargetPair[], operation: FileOperation): Promise<boolean> {
		for (let attempt = 0; attempt < 3; attempt++) {
			const inlineEditor = this.canvasNavigationService.activeCanvasEditor;
			if (inlineEditor && baseHalfStructuralOperationAffectsResource(operation, files, inlineEditor.resource)) {
				if (!await inlineEditor.prepareToClose()) {
					return false;
				}
				if (this.canvasNavigationService.activeCanvasEditor === inlineEditor) {
					return false;
				}
				continue;
			}
			const activeEditor = this.activeEditorProjection();
			if (!activeEditor || !baseHalfStructuralOperationAffectsResource(operation, files, activeEditor.resource)) {
				return true;
			}
			const identity = `${activeEditor.resource.toString()}\0${activeEditor.projection}`;
			if (!await this.editorFlushService.flushPane(BASEHALF_CARD_DETAIL_PANE_ID, baseHalfStructuralEditorFlushOptions(activeEditor.projection))) {
				return false;
			}
			const current = this.activeEditorProjection();
			if (`${current?.resource.toString()}\0${current?.projection}` === identity) {
				return true;
			}
		}
		return false;
	}

	private activeEditorProjection(): { readonly resource: URI; readonly projection: BaseHalfCardDetailProjection } | undefined {
		const detail = this.canvasNavigationService.state.cardDetail;
		if (detail) {
			return detail;
		}
		const inlineEditor = this.canvasNavigationService.activeCanvasEditor;
		return inlineEditor ? { resource: inlineEditor.resource, projection: 'rich' } : undefined;
	}

	override dispose(): void {
		this.disposed = true;
		for (const recovery of this.pendingCascadeRecoveries) {
			this.cancelCascadeRecovery(recovery);
		}
		super.dispose();
	}

	private async publishPreparedOperation(context: IBaseHalfPreparedStructuralOperation): Promise<void> {
		if (!context.finalized || context.published) {
			return;
		}
		if (!context.publication) {
			const publication = context.reservation.publish();
			context.publication = publication;
			void publication.then(undefined, () => {
				if (!context.published && context.publication === publication) {
					context.publication = undefined;
				}
			});
		}
		await context.publication;
		context.published = true;
	}

	private async finalizePreparedOperation(context: IBaseHalfPreparedStructuralOperation, completedFiles: readonly SourceTargetPair[], failed: boolean): Promise<void> {
		if (context.finalized) {
			return;
		}
		context.finalized = true;
		if (!failed) {
			await context.reservation.finishInternal(
				lease => this.handleOperation(context.operation, completedFiles, lease, context.before),
				baseHalfMirrorCascadeCompletedMutations(context.operation, completedFiles)
			);
		} else if (completedFiles.length === 0) {
			await context.reservation.abortInternal();
		} else {
			this.logService.warn(`BaseHalf mirror cascade: ${context.operation === FileOperation.MOVE ? 'move' : 'delete'} batch failed after ${completedFiles.length} member(s) reached disk; reconciling the completed prefix`);
			await context.reservation.reconcileInternal(
				baseHalfMirrorCascadeCompletedMutations(context.operation, completedFiles),
				lease => this.handleOperation(context.operation, completedFiles, lease, context.before)
			);
		}
	}

	private async abortPreparedOperation(context: IBaseHalfPreparedStructuralOperation): Promise<void> {
		if (context.finalized) {
			return;
		}
		context.finalized = true;
		await context.reservation.cancel();
	}

	/**
	 * Before a move or delete reaches the disk, under its reservation: the
	 * drafts at its targets, which a moved item may take the path of, and the
	 * generated files without a record that it deletes. Afterwards a draft and
	 * the card information of a file that is gone look the same. What cannot
	 * be read here never holds the user's operation back: it is logged, and the
	 * cascade then treats nothing there as a draft or as a file without a
	 * record.
	 */
	private async readCardInformationBefore(operation: FileOperation.MOVE | FileOperation.DELETE, files: readonly SourceTargetPair[], before: IBaseHalfCardInformationBefore): Promise<void> {
		for (const pair of files) {
			const location = this.workspaceLocation(pair.target);
			if (!location) {
				continue;
			}
			try {
				for (const path of await baseHalfWalkDraftInformation(this.fileService, location.workspaceFolder, location.relativePath)) {
					const itemExists = (await baseHalfReadDraftFacts(this.fileService, location.workspaceFolder, path)).itemExists;
					if (operation === FileOperation.MOVE && !itemExists) {
						before.drafts.push({ workspaceFolder: location.workspaceFolder, relativePath: path });
					} else if (operation === FileOperation.DELETE && itemExists) {
						before.withoutRecord.push({ workspaceFolder: location.workspaceFolder, relativePath: path });
					}
				}
			} catch (error) {
				this.logService.warn(`BaseHalf mirror cascade: could not read the generation information at '${location.relativePath}' before the ${operation === FileOperation.MOVE ? 'move' : 'delete'}`, error);
			}
		}
	}

	private async handleOperation(operation: FileOperation.MOVE | FileOperation.DELETE, files: readonly SourceTargetPair[], lease: IBaseHalfWorkspaceMutationLease, before: IBaseHalfCardInformationBefore): Promise<void> {
		baseHalfUpdateCanvasViewportsForStructuralChange(this.viewportStateService, operation, files);
		// A move or delete through the workbench is not something to recognize:
		// what BaseHalf last saw takes it here.
		for (const pair of files) {
			const target = this.workspaceLocation(pair.target);
			const source = pair.source ? this.workspaceLocation(pair.source) : undefined;
			if (operation === FileOperation.MOVE && source && target) {
				this.movedItemsService.acceptWorkbenchMove(target.workspaceFolder, source.relativePath, target.relativePath);
			} else if (operation === FileOperation.DELETE && target) {
				this.movedItemsService.acceptWorkbenchDelete(target.workspaceFolder, target.relativePath);
			}
		}
		const plans: IBaseHalfCascadePlan[] = [];
		for (const pair of files) {
			if (operation === FileOperation.MOVE && pair.source) {
				const plan = this.planCascadeMove(pair.source, pair.target, before.drafts);
				if (plan) {
					plans.push(plan);
				}
			} else if (operation === FileOperation.DELETE) {
				const plan = this.planCascadeDelete(pair.target, this.deletesToTrash(pair.target) ? 'to the Trash' : 'for good', before.withoutRecord);
				if (plan) {
					plans.push(plan);
				}
			}
		}
		if (plans.length === 0) {
			return;
		}

		// A working-copy batch is one ordered physical fact. Keep every pair in
		// that same order behind ONE recovery cursor: if pair 1 stops at Canvas,
		// no stage from pair 2 may observe or mutate the half-reconciled mirror.
		// Recovery resumes the failed stage and then drains the untouched suffix.
		const workspaceFolders = [...new Map(plans.map(plan => [plan.workspaceFolder.toString(), plan.workspaceFolder])).values()];
		const description = plans.length === 1
			? plans[0].description
			: `${operation === FileOperation.MOVE ? 'move' : 'delete'} batch (${plans.map(plan => plan.description).join(', ')})`;
		const completed = await this.runCascadeStagesOrRecover(
			workspaceFolders,
			description,
			plans.flatMap(plan => plan.stages),
			lease
		);
		// After a Skip, metadata the dropped stages would have moved or retired
		// is still at the old mirror paths, so nothing there is pruned.
		if (completed) {
			await this.pruneEmptyMirrorDirectories(plans);
		}
	}

	/**
	 * Removes the directories the cascade left empty at the old mirror paths
	 * (workspace state, "What BaseHalf persists"). Best effort: a failure is
	 * logged and never fails the operation. Marked folders are left alone.
	 */
	private async pruneEmptyMirrorDirectories(plans: readonly IBaseHalfCascadePlan[]): Promise<void> {
		for (const plan of plans) {
			if (plan.prune === undefined || this.disposed) {
				continue;
			}
			try {
				if (await baseHalfIsWorkspaceFolderMarked(this.fileService, plan.workspaceFolder)) {
					continue;
				}
				await baseHalfPruneEmptyMirrorDirectories(this.fileService, plan.workspaceFolder, plan.prune);
			} catch (error) {
				this.logService.warn(`BaseHalf mirror cascade: could not remove empty mirror directories for ${plan.description}`, error);
			}
		}
	}

	/**
	 * Whether a workbench delete of `resource` goes to the trash. The working
	 * copy precondition does not receive the delete's `useTrash` option, so
	 * this follows the same rule the canvas and Explorer use to choose it:
	 * the Trash is not turned off, and the provider has one.
	 */
	private deletesToTrash(resource: URI): boolean {
		return baseHalfUsesTrash(this.configurationService, this.fileService, resource);
	}

	private planCascadeMove(source: URI, target: URI, drafts: readonly IBaseHalfWorkspacePath[] = []): IBaseHalfCascadePlan | undefined {
		const from = this.workspaceLocation(source);
		const to = this.workspaceLocation(target);
		if (from && !to) {
			// Moved OUT of the workspace: the mirror cannot follow, and nothing
			// can restore the node here, so this is a permanent delete of what
			// makes it a node. What the user wrote about it, such as comments,
			// is not deleted by a move.
			return this.planCascadeDelete(source, 'moved out');
		}
		if (!from || !to || from.workspaceFolder.toString() !== to.workspaceFolder.toString()) {
			return undefined;
		}

		const workspaceFolder = from.workspaceFolder;
		const sameResourceIdentity = this.uriIdentityService.extUri.isEqual(source, target);
		if (sameResourceIdentity) {
			// The user-file provider has already committed the casing change. Mirror
			// files still contain the old logical paths, so first rename the ONE
			// physical mirror subtree (which carries every file in it) and then
			// rewrite every projection in place. Do not route this branch through
			// best-effort steps: half of a same-resource identity rewrite would
			// leave aliased YAML that cannot be repaired by a later ordinary rename.
			return {
				workspaceFolder,
				description: `"${from.relativePath}" → "${to.relativePath}"`,
				stages: [
					{
						label: 'mirror directory casing',
						run: () => this.relocateMirrorDirectoryIdentity(workspaceFolder, from.relativePath, to.relativePath)
					},
					{
						label: 'canvas identity rewrite',
						run: activeLease => this.canvasMirrorService.relocateNodeIdentity(workspaceFolder, from.relativePath, to.relativePath, activeLease)
					},
					{
						label: 'ADHD identity rewrite',
						run: activeLease => this.relocateAdhd(workspaceFolder, from.relativePath, to.relativePath, true, activeLease)
					},
					{
						label: 'badge identity rewrite',
						run: () => this.rewriteBadgeIdentities(workspaceFolder, to.relativePath)
					},
					{
						label: 'legacy connection paths',
						run: () => this.renameLegacyConnectionPaths(workspaceFolder, from.relativePath, to.relativePath)
					},
					this.generationTaskStage(workspaceFolder, from.relativePath, to.relativePath)
				]
			};
		}

		// The drafts that were at the new path before the move: one whose path
		// the moved item took moves aside, and one whose path names nothing
		// stays where it is, out of reach of the retirement below.
		const draftsHere = drafts.filter(draft => draft.workspaceFolder.toString() === workspaceFolder.toString() && baseHalfIsMirrorSubtree(draft.relativePath, to.relativePath)).map(draft => draft.relativePath);
		const keptDrafts = new Set<string>();
		return {
			workspaceFolder,
			description: `"${from.relativePath}" → "${to.relativePath}"`,
			stages: [
				{
					label: 'drafts at the new path',
					run: activeLease => this.moveDraftsAside(workspaceFolder, draftsHere, activeLease, keptDrafts)
				},
				{
					label: 'canvas subtree relocation',
					run: activeLease => this.canvasMirrorService.relocateNode(
						workspaceFolder,
						from.relativePath,
						to.relativePath,
						{ retireDestination: true },
						activeLease
					)
				},
				{
					label: 'destination ADHD retirement',
					run: activeLease => this.retireAdhd(workspaceFolder, to.relativePath, activeLease)
				},
				{
					label: 'ADHD subtree relocation',
					run: activeLease => this.relocateAdhd(workspaceFolder, from.relativePath, to.relativePath, false, activeLease)
				},
				this.mirrorFileRelocationStage('badge subtree relocation', workspaceFolder, from.relativePath, to.relativePath, BASEHALF_BADGE_FILE_NAME, keptDrafts),
				this.mirrorFileRelocationStage('upstream list relocation', workspaceFolder, from.relativePath, to.relativePath, BASEHALF_UPSTREAM_SIDECAR_FILE_NAME, keptDrafts),
				this.otherFilesRelocationStage(workspaceFolder, from.relativePath, to.relativePath, keptDrafts),
				// The path a task record names always holds the card's
				// generation.yaml: the generation information is copied, the
				// records take the new paths, and only then are the old copies
				// removed. A stage that fails, and a Skip, leave the records
				// naming a path that holds it.
				this.mirrorFileRelocationStage('generation record copy', workspaceFolder, from.relativePath, to.relativePath, BASEHALF_GENERATION_MADE_FILE, keptDrafts, 'copy'),
				this.mirrorFileRelocationStage('generation information copy', workspaceFolder, from.relativePath, to.relativePath, BASEHALF_GENERATION_INFO_FILE, keptDrafts, 'copy'),
				this.generationTaskStage(workspaceFolder, from.relativePath, to.relativePath),
				{
					label: 'generation information removal',
					run: () => this.removeCopiedGenerationInformation(workspaceFolder, from.relativePath, to.relativePath)
				},
				{
					label: 'legacy connection paths',
					run: () => this.renameLegacyConnectionPaths(workspaceFolder, from.relativePath, to.relativePath)
				}
			],
			prune: from.relativePath
		};
	}

	/**
	 * A generation that runs on a moved card, or on a card below a moved
	 * folder, lands where the card is now: its task record takes the new path
	 * in the same exclusive run (generation cards, "Moving, renaming, copying,
	 * and undo"), once the card's generation information is at the new path
	 * and before it leaves the old one.
	 */
	private generationTaskStage(workspaceFolder: URI, from: string, to: string): IBaseHalfCascadeStage {
		return {
			label: 'generation task records',
			run: () => this.taskStore.retarget(this.workspaceNode(workspaceFolder, from).resource, this.workspaceNode(workspaceFolder, to).resource)
		};
	}

	/**
	 * The drafts among `drafts` whose path an item has just taken move aside
	 * to the next free name, with their card information and card row, so
	 * that the item keeps its own card information (generation cards, "Drafts
	 * and missing files"); the others stay drafts where they are. `kept`
	 * collects the paths of both, which a folder's move must not retire. It is
	 * safe to run again.
	 */
	private async moveDraftsAside(workspaceFolder: URI, drafts: readonly string[], lease: IBaseHalfWorkspaceMutationLease, kept?: Set<string>): Promise<void> {
		for (const draft of drafts) {
			const facts = await baseHalfReadDraftFacts(this.fileService, workspaceFolder, draft);
			if (!facts.hasGenerationInfo || facts.hasMade) {
				// Moved aside by an earlier run of this stage, or no draft's any more.
				continue;
			}
			if (!facts.itemExists) {
				kept?.add(draft);
				continue;
			}
			const aside = await baseHalfDraftAsidePath(this.fileService, workspaceFolder, draft);
			if (aside === undefined) {
				this.logService.warn(`BaseHalf mirror cascade: found no free name to move the draft at '${draft}' aside to`);
				continue;
			}
			await this.draftOperations.move(this.workspaceNode(workspaceFolder, draft).resource, this.workspaceNode(workspaceFolder, aside).resource, { lease, aside: true });
			// Below a moved folder its new place is out of reach of the retirement too.
			kept?.add(aside);
			this.logService.info(`BaseHalf mirror cascade: moved the draft at '${draft}' aside to '${aside}' for the item that took its path`);
		}
	}

	private planCascadeDelete(resource: URI, kind: 'to the Trash' | 'for good' | 'moved out', withoutRecord: readonly IBaseHalfWorkspacePath[] = []): IBaseHalfCascadePlan | undefined {
		const location = this.workspaceLocation(resource);
		if (!location) {
			return undefined;
		}

		const { workspaceFolder, relativePath } = location;
		const filesWithoutRecord = withoutRecord.filter(file => file.workspaceFolder.toString() === workspaceFolder.toString() && baseHalfIsMirrorSubtree(file.relativePath, relativePath)).map(file => file.relativePath);
		const stages: IBaseHalfCascadeStage[] = [
			{
				label: 'canvas subtree retirement',
				run: activeLease => this.canvasMirrorService.purgeNode(workspaceFolder, relativePath, activeLease)
			},
			{
				label: 'ADHD subtree retirement',
				run: activeLease => this.retireAdhd(workspaceFolder, relativePath, activeLease)
			},
			{
				label: 'badge subtree retirement',
				run: () => this.retireBadges(workspaceFolder, relativePath)
			}
		];
		if (filesWithoutRecord.length > 0) {
			// A generated file without a record, one that was uploaded to a
			// draft, would otherwise stay behind as a draft.
			stages.push({
				label: 'generation information of files without a record',
				run: () => this.removeGenerationInformation(workspaceFolder, filesWithoutRecord)
			});
		}
		if (kind !== 'to the Trash') {
			// A delete to the trash keeps every upstream.yaml, generation.yaml,
			// and made.yaml of the subtree, and the other files that move as
			// they are, so a restore brings the card back whole (the index
			// treats the lists as naming a missing node until then).
			stages.push({
				label: 'upstream list and generation information removal',
				run: () => this.removeKeptCardInformation(workspaceFolder, relativePath)
			});
		}
		if (kind === 'for good') {
			stages.push({
				label: 'removal of the other card information',
				run: () => this.removeOtherFiles(workspaceFolder, relativePath)
			});
		}
		return {
			workspaceFolder,
			description: `delete "${relativePath}"`,
			stages,
			prune: relativePath
		};
	}

	/**
	 * A stage that moves one kind of per-node mirror file of a moved subtree to
	 * the new paths, or with `copy` only writes it there and leaves the old
	 * copy for {@link removeCopiedGenerationInformation}. Destination files that
	 * no incoming file replaces belong to a replaced or deleted node and are
	 * retired, apart from those of the drafts in `kept`, which stay drafts
	 * there. That set is computed on the first run only, so a retry never
	 * retires a file this stage already moved in. A `generation.yaml` or
	 * `made.yaml` that cannot be read is kept as a recovery copy before it is
	 * retired or replaced. `upstream.yaml` is neither moved nor retired in a
	 * folder marked with the source-tree marker, where BaseHalf writes no
	 * upstream.yaml.
	 */
	private mirrorFileRelocationStage(label: string, workspaceFolder: URI, from: string, to: string, fileName: string, kept: ReadonlySet<string> = new Set(), mode: 'move' | 'copy' = 'move'): IBaseHalfCascadeStage {
		let retired: readonly string[] | undefined;
		return {
			label,
			run: async () => {
				if (fileName === BASEHALF_UPSTREAM_SIDECAR_FILE_NAME && await baseHalfIsWorkspaceFolderMarked(this.fileService, workspaceFolder)) {
					return;
				}
				const entries = await baseHalfWalkMirror(this.fileService, workspaceFolder, fileName);
				const sources = entries.filter(entry => baseHalfIsMirrorSubtree(entry.relativePath, from));
				if (!retired) {
					const incoming = new Set(sources.map(entry => baseHalfRemapSubtreeRel(entry.relativePath, from, to)));
					retired = entries
						.filter(entry => baseHalfIsMirrorSubtree(entry.relativePath, to) && !incoming.has(entry.relativePath) && !kept.has(entry.relativePath))
						.map(entry => entry.relativePath);
				}
				for (const path of retired) {
					if (fileName === BASEHALF_BADGE_FILE_NAME) {
						await this.retireBadge(workspaceFolder, path);
					} else {
						await this.removeMirrorFile(workspaceFolder, baseHalfMirrorResource(workspaceFolder, path, fileName));
					}
				}
				for (const source of sources) {
					const targetPath = baseHalfRemapSubtreeRel(source.relativePath, from, to);
					await this.moveMirrorFile(workspaceFolder, source.resource, baseHalfMirrorResource(workspaceFolder, targetPath, fileName), fileName === BASEHALF_BADGE_FILE_NAME ? targetPath : undefined, mode === 'copy');
				}
			}
		};
	}

	/**
	 * The stage that moves every file of a moved subtree's card information
	 * that no other stage moves, as it is. What such a file finds at the new
	 * paths is of a replaced or deleted node and gives way first, apart from
	 * what the drafts in `kept` have. That set is computed on the first run
	 * only, and what gave way is struck off it, so a retry never takes away a
	 * file this stage already moved in.
	 */
	private otherFilesRelocationStage(workspaceFolder: URI, from: string, to: string, kept: ReadonlySet<string>): IBaseHalfCascadeStage {
		let leftover: IBaseHalfMirrorFileEntry[] | undefined;
		return {
			label: 'other card information relocation',
			run: async () => {
				leftover ??= (await baseHalfFilesMovedAsTheyAre(this.fileService, workspaceFolder, to)).filter(file => !kept.has(file.relativePath));
				while (leftover.length > 0) {
					await this.giveWay(workspaceFolder, leftover[0]);
					leftover.shift();
				}
				for (const file of await baseHalfFilesMovedAsTheyAre(this.fileService, workspaceFolder, from)) {
					const target = baseHalfMirrorResource(workspaceFolder, baseHalfRemapSubtreeRel(file.relativePath, from, to), file.name);
					if (await this.fileService.exists(target)) {
						this.logService.warn(`BaseHalf mirror cascade: kept ${file.resource.toString()}, because ${target.toString()} could not give way`);
						continue;
					}
					await baseHalfMoveMirrorFile(this.fileService, workspaceFolder, file.resource, target);
				}
			}
		};
	}

	/**
	 * A file of the card information of an item that was replaced or is gone
	 * gives way to the one of an item that moved to its path: an original goes
	 * to the Trash, as the original of a file that is gone does in the end
	 * (editing media, "When the file is gone"), an `appearance.yaml` is
	 * removed, and any other file is saved as a recovery copy first.
	 */
	private async giveWay(workspaceFolder: URI, file: IBaseHalfMirrorFileEntry): Promise<void> {
		if (baseHalfIsEditOriginalName(file.name)) {
			if (await this.fileService.exists(file.resource)) {
				await baseHalfReleaseEditOriginal(this.originalReleaseServices(workspaceFolder), workspaceFolder, file.relativePath, file.resource);
			}
		} else if (file.name === BASEHALF_APPEARANCE_FILE_NAME) {
			await this.deleteMirrorFile(workspaceFolder, file.resource);
		} else {
			const copy = await baseHalfRecoverAndDeleteMirrorFile(this.fileService, workspaceFolder, file.resource);
			if (copy) {
				this.logService.info(`BaseHalf mirror cascade: ${file.name} of the item that used to be at '${file.relativePath}' is kept at ${copy.toString()}`);
			}
		}
	}

	private originalReleaseServices(workspaceFolder: URI): IBaseHalfOriginalReleaseServices {
		return {
			fileService: this.fileService,
			trash: this.deletesToTrash(workspaceFolder),
			acceptWorkbenchDelete: (folder, path) => this.movedItemsService.acceptWorkbenchDelete(folder, path)
		};
	}

	/**
	 * Moves one mirror file, or with `keepSource` copies it. A relocated
	 * `badge.yaml` gets its new `path`; every other byte travels unchanged, so
	 * legacy reference keys a migration has not removed yet move with the
	 * badge, and `generation.yaml` and `made.yaml`, which store no path, move
	 * as they are. The target is written against its current bytes before the
	 * source is removed against the bytes that were copied, so a retry after a
	 * partial move finishes it without loss. A `generation.yaml` or
	 * `made.yaml` at the target that cannot be read is kept as a recovery copy
	 * first.
	 */
	private async moveMirrorFile(workspaceFolder: URI, source: URI, target: URI, badgePath: string | undefined, keepSource = false): Promise<void> {
		const bytes = await this.readMirrorFile(workspaceFolder, source);
		if (bytes === null) {
			return;
		}
		let next = bytes;
		if (badgePath !== undefined) {
			const relocated = baseHalfRelocateBadgeText(bytes.toString(), badgePath);
			if (relocated !== undefined) {
				next = VSBuffer.fromString(relocated);
			}
		}
		const current = await this.readMirrorFile(workspaceFolder, target);
		if (!current?.equals(next)) {
			if (current) {
				await this.preserveGenerationFile(workspaceFolder, target, current);
			}
			await baseHalfWriteMirrorFile(this.fileService, workspaceFolder, target, next, current);
		}
		if (!keepSource) {
			await this.deleteMirrorFile(workspaceFolder, source, bytes);
		}
	}

	/**
	 * After the task records name the new paths of a moved subtree, its
	 * `generation.yaml` and then its `made.yaml` copies at the old paths are
	 * removed, each only while the new path holds exactly its bytes; a copy
	 * whose new path holds something else stays where it is. `generation.yaml`
	 * goes first, so that a removal that fails leaves no draft at an old path.
	 * It is safe to run again.
	 */
	private async removeCopiedGenerationInformation(workspaceFolder: URI, from: string, to: string): Promise<void> {
		for (const fileName of [BASEHALF_GENERATION_INFO_FILE, BASEHALF_GENERATION_MADE_FILE]) {
			for (const source of await baseHalfWalkMirror(this.fileService, workspaceFolder, fileName, from)) {
				await this.removeCopiedSource(workspaceFolder, source.resource, baseHalfMirrorResource(workspaceFolder, baseHalfRemapSubtreeRel(source.relativePath, from, to), fileName));
			}
		}
	}

	/** Removes a mirror file that was copied to `target`, only while `target` holds exactly its bytes. */
	private async removeCopiedSource(workspaceFolder: URI, source: URI, target: URI): Promise<void> {
		const [bytes, copy] = await Promise.all([this.readMirrorFile(workspaceFolder, source), this.readMirrorFile(workspaceFolder, target)]);
		if (bytes === null) {
			return;
		}
		if (!copy?.equals(bytes)) {
			this.logService.info(`BaseHalf mirror cascade: kept ${source.toString()}, because ${target.toString()} does not hold its bytes`);
			return;
		}
		await this.deleteMirrorFile(workspaceFolder, source, bytes);
	}

	/** Reads a mirror file, or `null` when it does not exist. */
	private readMirrorFile(workspaceFolder: URI, resource: URI): Promise<VSBuffer | null> {
		return baseHalfReadMirrorFile(this.fileService, workspaceFolder, resource);
	}

	/** Deletes one mirror file (never a directory); with `expected`, only while it still has those bytes. */
	private deleteMirrorFile(workspaceFolder: URI, resource: URI, expected?: VSBuffer): Promise<void> {
		return baseHalfDeleteMirrorFile(this.fileService, workspaceFolder, resource, expected);
	}

	/**
	 * Removes one mirror file that is retired or deleted for good. A
	 * `generation.yaml` or `made.yaml` that cannot be read is kept as a
	 * recovery copy first, so that content BaseHalf cannot read is never
	 * destroyed (mirror file resilience, "Structural operations").
	 */
	private async removeMirrorFile(workspaceFolder: URI, resource: URI): Promise<void> {
		const contents = await this.readMirrorFile(workspaceFolder, resource);
		if (contents === null) {
			return;
		}
		await this.preserveGenerationFile(workspaceFolder, resource, contents);
		await this.deleteMirrorFile(workspaceFolder, resource, contents);
	}

	private async preserveGenerationFile(workspaceFolder: URI, resource: URI, contents: VSBuffer): Promise<void> {
		const copy = await baseHalfPreserveUnreadableGenerationFile(this.fileService, workspaceFolder, resource, contents);
		if (copy) {
			this.logService.warn(`BaseHalf mirror cascade: ${resource.toString()} could not be read; its bytes are kept at ${copy.toString()}`);
		}
	}

	/** Case-only rename: the mirror directory already has the new casing, so
	 * give every badge below it the path of its (renamed) mirror location. */
	private async rewriteBadgeIdentities(workspaceFolder: URI, to: string): Promise<void> {
		for (const entry of await baseHalfWalkMirror(this.fileService, workspaceFolder, BASEHALF_BADGE_FILE_NAME)) {
			if (!baseHalfIsMirrorSubtree(entry.relativePath, to)) {
				continue;
			}
			const bytes = await this.readMirrorFile(workspaceFolder, entry.resource);
			const relocated = bytes === null ? undefined : baseHalfRelocateBadgeText(bytes.toString(), entry.relativePath);
			if (bytes === null || relocated === undefined || relocated === bytes.toString()) {
				continue;
			}
			await baseHalfCommitMirrorFile(this.fileService, entry.resource, VSBuffer.fromString(relocated), bytes);
			await baseHalfAssertMirrorPathComponentsNotSymbolicLink(this.fileService, workspaceFolder, entry.resource);
		}
	}

	/**
	 * Legacy pairs before migration: every badge's legacy `references` and
	 * `referenced_by` items that name the moved path, or a path below it, are
	 * renamed the way releases before D37 renamed badge graph endpoints, so an
	 * unmigrated pair stays complete. It runs after the badges themselves
	 * moved. Only legacy keys change, never an upstream value, and nothing is
	 * written in a folder marked with the source-tree marker, where no
	 * migration runs.
	 */
	private async renameLegacyConnectionPaths(workspaceFolder: URI, from: string, to: string): Promise<void> {
		if (await baseHalfIsWorkspaceFolderMarked(this.fileService, workspaceFolder)) {
			return;
		}
		const rename = (item: string) => baseHalfIsMirrorSubtree(item, from) ? baseHalfRemapSubtreeRel(item, from, to) : undefined;
		const { entries } = await this.badgeMirrorService.listLegacyReferences(workspaceFolder);
		for (const entry of entries) {
			if (![...entry.references ?? [], ...entry.referencedBy ?? []].some(item => rename(item) !== undefined)) {
				continue;
			}
			await this.badgeMirrorService.renameLegacyReferences(this.badgeNode(workspaceFolder, entry.relativePath, entry.kind ?? 'file'), rename);
		}
	}

	/** Retires the node's own badge and those below it. Nothing else is
	 * touched: no other badge is rewritten or scrubbed. */
	private async retireBadges(workspaceFolder: URI, subtree: string): Promise<void> {
		for (const entry of await baseHalfWalkMirror(this.fileService, workspaceFolder, BASEHALF_BADGE_FILE_NAME)) {
			if (baseHalfIsMirrorSubtree(entry.relativePath, subtree)) {
				await this.retireBadge(workspaceFolder, entry.relativePath);
			}
		}
	}

	/** Clears the badge's description and orphan flag. The badge mirror keeps
	 * legacy reference keys verbatim until a migration removes them, and leaves
	 * a badge whose content cannot be read in place. */
	private async retireBadge(workspaceFolder: URI, relativePath: string): Promise<void> {
		await this.badgeMirrorService.patchBadge(this.badgeNode(workspaceFolder, relativePath, 'file'), () => null);
	}

	/**
	 * Permanent delete, or a move out of the workspace: removes the
	 * `upstream.yaml`, `generation.yaml`, and `made.yaml` of the node and of
	 * every node below it, the drafts below a deleted folder included. No
	 * upstream.yaml is removed in a folder marked with the source-tree marker,
	 * where BaseHalf writes none.
	 */
	private async removeKeptCardInformation(workspaceFolder: URI, subtree: string): Promise<void> {
		const marked = await baseHalfIsWorkspaceFolderMarked(this.fileService, workspaceFolder);
		for (const fileName of [...(marked ? [] : [BASEHALF_UPSTREAM_SIDECAR_FILE_NAME]), BASEHALF_GENERATION_INFO_FILE, BASEHALF_GENERATION_MADE_FILE]) {
			for (const entry of await baseHalfWalkMirror(this.fileService, workspaceFolder, fileName, subtree)) {
				await this.removeMirrorFile(workspaceFolder, entry.resource);
			}
		}
	}

	/**
	 * Permanent delete: removes the files that move as they are of the node
	 * and of every node below it, such as comments. An edit record and its
	 * original stay for the 30 days in which their file may come back (editing
	 * media, "When the file is gone").
	 */
	private async removeOtherFiles(workspaceFolder: URI, subtree: string): Promise<void> {
		for (const file of await baseHalfFilesMovedAsTheyAre(this.fileService, workspaceFolder, subtree)) {
			if (!baseHalfIsEditFile(file.name)) {
				await this.deleteMirrorFile(workspaceFolder, file.resource);
			}
		}
	}

	/**
	 * Removes the `generation.yaml` of deleted files that had no `made.yaml`,
	 * such as a file uploaded to a draft, while they still have none, so that
	 * they do not stay behind as drafts (generation cards, "Deleting").
	 */
	private async removeGenerationInformation(workspaceFolder: URI, paths: readonly string[]): Promise<void> {
		for (const path of paths) {
			if (await this.readMirrorFile(workspaceFolder, baseHalfMirrorResource(workspaceFolder, path, BASEHALF_GENERATION_MADE_FILE)) === null) {
				await this.removeMirrorFile(workspaceFolder, baseHalfMirrorResource(workspaceFolder, path, BASEHALF_GENERATION_INFO_FILE));
			}
		}
	}

	private async relocateMirrorDirectoryIdentity(workspaceFolder: URI, from: string, to: string): Promise<void> {
		const source = URI.joinPath(baseHalfMirrorRoot(workspaceFolder), ...baseHalfMirrorPathSegments(from));
		const target = URI.joinPath(baseHalfMirrorRoot(workspaceFolder), ...baseHalfMirrorPathSegments(to));
		try {
			await baseHalfAssertMirrorPathComponentsNotSymbolicLink(this.fileService, workspaceFolder, source);
			await baseHalfAssertMirrorPathComponentsNotSymbolicLink(this.fileService, workspaceFolder, target);
			await this.fileService.move(source, target);
			await baseHalfAssertMirrorPathComponentsNotSymbolicLink(this.fileService, workspaceFolder, target);
		} catch (error) {
			if (!isFileNotFound(error)) {
				throw error;
			}
			// The mirror is sparse. A node with no mirror directory has no identity
			// bytes to relocate, and every following rewrite is naturally a no-op.
		}
	}

	/** A file/folder appeared on disk (in-app or external): if it has an
	 *  orphaned badge, the node is back — clear the flag so its description
	 *  rejoins the live overlay. Guarded by a cheap existence probe of the
	 *  badge.yaml so bulk file creations don't schedule badge work. */
	private handleAppeared(resource: URI): void {
		const location = this.workspaceLocation(resource);
		if (!location) {
			return;
		}

		this.enqueue(async () => {
			// A path that a moved item took is not a node that came back:
			// relocation decides what happens to an orphan badge there.
			await this.whenNotComparing(location.workspaceFolder);
			if (this.movedItemsService.getPendingMoves(location.workspaceFolder).some(move => baseHalfIsMirrorSubtree(location.relativePath, move.to))) {
				return;
			}
			await this.clearOrphanFlag(location);
		});
	}

	private clearOrphanFlag(location: { readonly workspaceFolder: URI; readonly relativePath: string }): Promise<void> {
		return this.workspaceMutationCoordinator.runExclusive(location.workspaceFolder, async () => {
			const node = this.badgeNode(location.workspaceFolder, location.relativePath, 'file');
			if (!(await this.fileService.exists(this.badgeMirrorService.badgeResource(node)))) {
				return;
			}
			const badge = await this.badgeMirrorService.readBadge(node);
			if (badge?.orphan !== true) {
				return;
			}
			await this.badgeMirrorService.patchBadge(node, current => {
				if (current === null || current.orphan !== true) {
					return current;
				}
				const { orphan: _orphan, ...rest } = current;
				return rest;
			});
		});
	}

	//#region Items moved outside BaseHalf (following moved items, "Relocation")

	private async whenNotComparing(workspaceFolder: URI): Promise<void> {
		while (!this.disposed && this.movedItemsService.isComparing(workspaceFolder)) {
			await Event.toPromise(this.movedItemsService.onDidChangeComparing);
		}
	}

	/** The sweep marks only what is still missing once the moved items were followed. */
	private async sweepOrphansAfterComparison(workspaceFolder: URI): Promise<void> {
		await this.movedItemsService.whenCompared(workspaceFolder);
		await this.followMoves(workspaceFolder, this.movedItemsService.getPendingMoves(workspaceFolder));
		await this.workspaceMutationCoordinator.runExclusive(workspaceFolder, async () => {
			await this.sweepOrphans(workspaceFolder);
			// The original of an edited file that is gone stays for 30 days, so that the file can come back with its edit.
			await baseHalfNoteGoneOriginals({ ...this.originalReleaseServices(workspaceFolder), logService: this.logService }, workspaceFolder, this.movedItemsService.getPendingMoves(workspaceFolder).map(move => move.from));
		});
	}

	private retryPendingMoves(): void {
		for (const folder of this.contextService.getWorkspace().folders) {
			if (this.movedItemsService.getPendingMoves(folder.uri).length > 0) {
				this.enqueue(() => this.followMoves(folder.uri, this.movedItemsService.getPendingMoves(folder.uri)));
			}
		}
	}

	private async followMoves(workspaceFolder: URI, moves: readonly IBaseHalfMovedItem[]): Promise<void> {
		if (moves.length === 0 || this.disposed || await baseHalfIsWorkspaceFolderMarked(this.fileService, workspaceFolder)) {
			return;
		}
		try {
			// The plain lease: a drag the user makes meanwhile waits and is not refused.
			await this.workspaceMutationCoordinator.runExclusive(workspaceFolder, lease => this.followMovesTogether(workspaceFolder, moves, lease));
		} catch (error) {
			// They stay pending, and are tried again at the next comparison and at open.
			this.logService.warn(`BaseHalf mirror cascade: could not move the cards of ${moves.length} item(s) that were moved outside BaseHalf`, error);
			this.waitForNextTry(workspaceFolder, moves);
		}
	}

	/** A pair whose relocation failed waits for the next try, and the canvas does not wait for it. */
	private waitForNextTry(workspaceFolder: URI, moves: readonly IBaseHalfMovedItem[]): void {
		const pending = this.movedItemsService.getPendingMoves(workspaceFolder);
		for (const move of moves) {
			if (pending.some(other => other.from === move.from && other.to === move.to)) {
				this.movedItemsService.acceptRelocated(workspaceFolder, move, 'held');
			}
		}
	}

	/**
	 * Moves the card information of the items that were found at a new path,
	 * in one run (following moved items, "Many items at once"): they are
	 * checked together, every layout is read once and written once, and they
	 * are reported together. Every piece moves only into a free place and
	 * nothing at the new path is replaced, so this can be run again after it
	 * was interrupted.
	 */
	private async followMovesTogether(workspaceFolder: URI, moves: readonly IBaseHalfMovedItem[], lease: IBaseHalfWorkspaceMutationLease): Promise<void> {
		const pending = this.movedItemsService.getPendingMoves(workspaceFolder);
		const current = moves.filter(move => pending.some(other => other.from === move.from && other.to === move.to));
		const checks: Awaited<ReturnType<BaseHalfMirrorCascadeContribution['checkMovedItem']>>[] = [];
		for (let start = 0; start < current.length; start += RELOCATION_CHECKS_AT_ONCE) {
			checks.push(...await Promise.all(current.slice(start, start + RELOCATION_CHECKS_AT_ONCE).map(move => this.checkMovedItem(workspaceFolder, move))));
		}
		const ready: { readonly move: IBaseHalfMovedItem; readonly withoutMirrorDirectory: boolean }[] = [];
		// A pair below one of this run starts again where its card information is afterwards.
		const leftForTheNextRun: { readonly move: IBaseHalfMovedItem; readonly below: IBaseHalfMovedItem }[] = [];
		for (const [index, check] of checks.entries()) {
			const move = current[index];
			const above = ready.find(earlier => baseHalfIsMirrorSubtree(move.from, earlier.move.from));
			if (check.outcome) {
				this.movedItemsService.acceptRelocated(workspaceFolder, move, check.outcome);
			} else if (above) {
				leftForTheNextRun.push({ move, below: above.move });
			} else {
				ready.push({ move, withoutMirrorDirectory: check.withoutMirrorDirectory });
			}
		}
		if (ready.length === 0 || this.disposed) {
			return;
		}

		// A draft at the new path of a recognized item moves aside first, so
		// that the item keeps its own card information and card row there.
		const relocatable: typeof ready = [];
		for (const one of ready) {
			try {
				await this.moveDraftsAside(workspaceFolder, await this.draftsAtNewPath(workspaceFolder, one.move), lease);
				relocatable.push(one);
			} catch (error) {
				this.logService.warn(`BaseHalf mirror cascade: could not move a draft at '${one.move.to}' aside for the card of '${one.move.from}'`, error);
				this.waitForNextTry(workspaceFolder, [one.move, ...leftForTheNextRun.filter(left => left.below === one.move).map(left => left.move)]);
			}
		}
		if (relocatable.length === 0) {
			return;
		}

		const failed = await this.canvasMirrorService.followNodes(workspaceFolder, relocatable.map(one => ({ from: one.move.from, to: one.move.to, withoutMirrorDirectory: one.withoutMirrorDirectory })), lease);
		const done: IBaseHalfMovedItem[] = [];
		for (const [index, { move, withoutMirrorDirectory }] of relocatable.entries()) {
			try {
				if (failed.has(index)) {
					throw failed.get(index);
				}
				// A generation that runs on the item, or below the folder, lands
				// where it is now: the mirror files write the new path into its
				// task record once its generation information is there. An item
				// without a mirror directory has none.
				if (!withoutMirrorDirectory) {
					await this.followMirrorFiles(workspaceFolder, move, lease);
				}
				if (move.kind === 'folder') {
					this.viewportStateService.moveSubtree(this.workspaceNode(workspaceFolder, move.from).resource, this.workspaceNode(workspaceFolder, move.to).resource);
				}
				done.push(move);
			} catch (error) {
				// It stays pending, and is tried again at the next comparison and at open.
				this.logService.warn(`BaseHalf mirror cascade: could not move the card of '${move.from}' to '${move.to}'`, error);
				// A pair that was left for the next run because of this one waits with it.
				this.waitForNextTry(workspaceFolder, [move, ...leftForTheNextRun.filter(left => left.below === move).map(left => left.move)]);
			}
		}
		this.movedItemsService.acceptRelocatedTogether(workspaceFolder, done);
		for (const move of done) {
			this.logService.info(`BaseHalf mirror cascade: the card of '${move.from}' followed it to '${move.to}'`);
		}
	}

	/**
	 * Before the card information of an item follows it: whether the old path
	 * still names nothing and the new one still names the item, whether
	 * unsaved changes hold the item back, and whether it has a directory under
	 * `.bh/mirror/`. A generation card that generates, or a folder that holds
	 * one, is not held back: the run writes the card's new path into its task
	 * record (generation cards, "Moving, renaming, copying, and undo").
	 */
	private async checkMovedItem(workspaceFolder: URI, move: IBaseHalfMovedItem): Promise<{ readonly outcome?: 'kept' | 'gone' | 'held'; readonly withoutMirrorDirectory: boolean }> {
		const [oldPathNamesAnItem, newPathNamesIt, hasMirrorDirectory] = await Promise.all([
			this.nodeExists(workspaceFolder, move.from),
			this.nodeExists(workspaceFolder, move.to, move.kind),
			this.hasMirrorDirectory(workspaceFolder, move.from)
		]);
		const withoutMirrorDirectory = !hasMirrorDirectory;
		if (oldPathNamesAnItem) {
			// The old path names an item again: its card stays with it.
			return { outcome: 'kept', withoutMirrorDirectory };
		}
		if (!newPathNamesIt) {
			return { outcome: 'gone', withoutMirrorDirectory };
		}
		const from = this.workspaceNode(workspaceFolder, move.from);
		const heldBack = this.workingCopyService.dirtyWorkingCopies.some(workingCopy => this.uriIdentityService.extUri.isEqualOrParent(workingCopy.resource, from.resource));
		return { ...(heldBack ? { outcome: 'held' as const } : {}), withoutMirrorDirectory };
	}

	/**
	 * The drafts at or below the new path of a recognized item, whose path the
	 * item, or an item below the folder, took. A `generation.yaml` there that
	 * has exactly the bytes of the one at the matching old path is the item's
	 * own, which an earlier run had begun to move, and not a draft's.
	 */
	private async draftsAtNewPath(workspaceFolder: URI, move: IBaseHalfMovedItem): Promise<string[]> {
		const drafts: string[] = [];
		for (const path of await baseHalfWalkDraftInformation(this.fileService, workspaceFolder, move.to)) {
			const [here, there] = await Promise.all([
				this.readMirrorFile(workspaceFolder, baseHalfMirrorResource(workspaceFolder, path, BASEHALF_GENERATION_INFO_FILE)),
				this.readMirrorFile(workspaceFolder, baseHalfMirrorResource(workspaceFolder, baseHalfRemapSubtreeRel(path, move.to, move.from), BASEHALF_GENERATION_INFO_FILE))
			]);
			if (!here || !there?.equals(here)) {
				drafts.push(path);
			}
		}
		return drafts;
	}

	/** An item without a directory under `.bh/mirror/` has no mirror files and no layouts of its own. */
	private async hasMirrorDirectory(workspaceFolder: URI, relativePath: string): Promise<boolean> {
		try {
			return await this.fileService.exists(URI.joinPath(baseHalfMirrorRoot(workspaceFolder), ...baseHalfMirrorPathSegments(relativePath)));
		} catch {
			// What cannot be told is looked at piece by piece, with the checks of each piece.
			return true;
		}
	}

	/**
	 * The mirror files of one item follow it, each into a free place only, and
	 * the task records that name the item or a card below it take the new
	 * paths. The drafts below a folder come along: their card information is
	 * all they have (rule 4).
	 *
	 * The path a task record names always holds the card's `generation.yaml`:
	 * the generation information is copied first, the records take the new
	 * paths, and only then are the old copies removed. A card whose
	 * `generation.yaml` finds its new place taken keeps all of its card
	 * information at the old path, and its record keeps naming it.
	 */
	private async followMirrorFiles(workspaceFolder: URI, move: IBaseHalfMovedItem, lease: IBaseHalfWorkspaceMutationLease): Promise<void> {
		// Only the item's own mirror directory is walked, so that one item costs
		// the same in a folder with ten cards and in one with ten thousand.
		for (const entry of await baseHalfWalkMirror(this.fileService, workspaceFolder, 'adhd.yaml', move.from)) {
			await this.adhdMirrorService.relocateAdhd(
				this.workspaceNode(workspaceFolder, entry.relativePath),
				this.workspaceNode(workspaceFolder, baseHalfRemapSubtreeRel(entry.relativePath, move.from, move.to)),
				{ keepTarget: true },
				lease
			);
		}
		const target = (path: string, fileName: string) => baseHalfMirrorResource(workspaceFolder, baseHalfRemapSubtreeRel(path, move.from, move.to), fileName);
		// 1. The generation information is copied: `generation.yaml` decides
		// whether a card can follow, and `made.yaml` follows only with it. A
		// run that stops here leaves at the new path a `generation.yaml` with
		// the bytes of the one at the old path, which is not taken for a draft's.
		const followed: string[] = [];
		const stayed = new Set<string>();
		for (const entry of await baseHalfWalkMirror(this.fileService, workspaceFolder, BASEHALF_GENERATION_INFO_FILE, move.from)) {
			if (await this.copyIntoFreePlace(workspaceFolder, entry.resource, target(entry.relativePath, BASEHALF_GENERATION_INFO_FILE))) {
				followed.push(entry.relativePath);
			} else {
				stayed.add(entry.relativePath);
			}
		}
		for (const entry of await baseHalfWalkMirror(this.fileService, workspaceFolder, BASEHALF_GENERATION_MADE_FILE, move.from)) {
			if (!stayed.has(entry.relativePath)) {
				await this.copyIntoFreePlace(workspaceFolder, entry.resource, target(entry.relativePath, BASEHALF_GENERATION_MADE_FILE));
			}
		}
		// 2. The other mirror files follow, apart from those of a card that stays.
		for (const fileName of [BASEHALF_BADGE_FILE_NAME, BASEHALF_UPSTREAM_SIDECAR_FILE_NAME]) {
			for (const entry of await baseHalfWalkMirror(this.fileService, workspaceFolder, fileName, move.from)) {
				if (!stayed.has(entry.relativePath)) {
					await this.followMirrorFile(workspaceFolder, entry.resource, target(entry.relativePath, fileName), fileName === BASEHALF_BADGE_FILE_NAME ? baseHalfRemapSubtreeRel(entry.relativePath, move.from, move.to) : undefined);
				}
			}
		}
		const others = (await baseHalfFilesMovedAsTheyAre(this.fileService, workspaceFolder, move.from)).filter(file => !stayed.has(file.relativePath));
		// An edit record and its original follow together or not at all.
		const editStays = new Set<string>();
		for (const file of others) {
			if (baseHalfIsEditFile(file.name) && !await this.isFreePlace(workspaceFolder, file.resource, target(file.relativePath, file.name))) {
				editStays.add(file.relativePath);
			}
		}
		for (const file of others) {
			if (!baseHalfIsEditFile(file.name) || !editStays.has(file.relativePath)) {
				await this.followOtherFile(workspaceFolder, file.resource, target(file.relativePath, file.name));
			}
		}
		// 3. The task records take the new paths of the cards that followed.
		if (stayed.size === 0) {
			await this.taskStore.retarget(this.workspaceNode(workspaceFolder, move.from).resource, this.workspaceNode(workspaceFolder, move.to).resource);
		} else {
			for (const path of followed) {
				await this.taskStore.retarget(this.workspaceNode(workspaceFolder, path).resource, this.workspaceNode(workspaceFolder, baseHalfRemapSubtreeRel(path, move.from, move.to)).resource);
			}
		}
		// 4. The old copies go, `generation.yaml` first, so that a removal that fails leaves no draft at an old path.
		for (const fileName of [BASEHALF_GENERATION_INFO_FILE, BASEHALF_GENERATION_MADE_FILE]) {
			for (const entry of await baseHalfWalkMirror(this.fileService, workspaceFolder, fileName, move.from)) {
				if (!stayed.has(entry.relativePath)) {
					await this.removeCopiedSource(workspaceFolder, entry.resource, target(entry.relativePath, fileName));
				}
			}
		}
		await this.pruneEmptyMirrorDirectories([{ workspaceFolder, description: `${move.from} to ${move.to}, moved outside BaseHalf`, stages: [], prune: move.from }]);
	}

	/**
	 * Copies a mirror file of a followed move into a free place: the target
	 * holds nothing, or exactly these bytes already. Resolves with whether the
	 * target holds the source's bytes now; a target that holds anything else
	 * keeps it.
	 */
	private async copyIntoFreePlace(workspaceFolder: URI, source: URI, target: URI): Promise<boolean> {
		const [bytes, current] = await Promise.all([this.readMirrorFile(workspaceFolder, source), this.readMirrorFile(workspaceFolder, target)]);
		if (bytes === null) {
			return false;
		}
		if (current !== null) {
			return current.equals(bytes);
		}
		await baseHalfWriteMirrorFile(this.fileService, workspaceFolder, target, bytes, null);
		return true;
	}

	/** Whether a mirror file of a followed move finds nothing at its new place, or exactly its own bytes. */
	private async isFreePlace(workspaceFolder: URI, source: URI, target: URI): Promise<boolean> {
		return !await this.fileService.exists(target) || baseHalfIsSameMirrorFile(this.fileService, workspaceFolder, source, target);
	}

	/** A file that moves as it is follows into a free place; a target that holds anything else keeps it, and the source stays. */
	private async followOtherFile(workspaceFolder: URI, source: URI, target: URI): Promise<void> {
		if (!await this.fileService.exists(target)) {
			await baseHalfMoveMirrorFile(this.fileService, workspaceFolder, source, target);
		} else if (await baseHalfIsSameMirrorFile(this.fileService, workspaceFolder, source, target)) {
			await this.deleteMirrorFile(workspaceFolder, source);
		}
	}

	/**
	 * {@link moveMirrorFile} for a followed move: the file moves only into a
	 * free place. A target that holds anything else keeps it, and the source
	 * stays. The one exception is a badge that is empty or belongs to an item
	 * that is gone: the moved badge takes its place, and an orphan's bytes are
	 * kept as a recovery copy first.
	 */
	private async followMirrorFile(workspaceFolder: URI, source: URI, target: URI, badgePath: string | undefined): Promise<void> {
		const bytes = await this.readMirrorFile(workspaceFolder, source);
		if (bytes === null) {
			return;
		}
		let next = bytes;
		if (badgePath !== undefined) {
			const relocated = baseHalfRelocateBadgeText(bytes.toString(), badgePath);
			if (relocated !== undefined) {
				next = VSBuffer.fromString(relocated);
			}
		}
		const current = await this.readMirrorFile(workspaceFolder, target);
		if (current !== null && !current.equals(next)) {
			// Anything else at the new place stays as it is, and so does the piece.
			if (badgePath === undefined) {
				return;
			}
			const badge = await this.badgeMirrorService.readBadge(this.badgeNode(workspaceFolder, badgePath, 'file'));
			if (badge?.orphan === true) {
				const recoveryCopy = await baseHalfPreserveMirrorBytes(this.fileService, workspaceFolder, target, current);
				this.logService.info(`BaseHalf mirror cascade: kept the badge of the item that used to be at '${badgePath}' at ${recoveryCopy.toString()}`);
			} else if (!isEmptyBadgeText(current.toString())) {
				// A description of its own, or content that cannot be read: it stays.
				return;
			}
		}
		if (!current?.equals(next)) {
			await baseHalfWriteMirrorFile(this.fileService, workspaceFolder, target, next, current);
		}
		await this.deleteMirrorFile(workspaceFolder, source, bytes);
	}

	//#endregion

	/** Marks every badge whose node is gone from disk as `orphan`, keeping its
	 * description. A draft is card information without a file by design: its
	 * badge is never marked, and neither is one whose card information cannot
	 * be looked at now. A generated file that is gone has a `made.yaml` and is
	 * no draft. Folders marked with the source-tree marker are skipped. */
	private async sweepOrphans(workspaceFolder: URI): Promise<void> {
		if (await baseHalfIsWorkspaceFolderMarked(this.fileService, workspaceFolder)) {
			return;
		}
		const { badges } = await this.badgeMirrorService.listBadges(workspaceFolder);
		const orphaned: string[] = [];
		for (const badge of badges.values()) {
			if (badge.orphan === true || await this.nodeExists(workspaceFolder, badge.path, badge.kind) || await this.mayBeDraft(workspaceFolder, badge.path)) {
				continue;
			}
			await this.badgeMirrorService.patchBadge(
				this.badgeNode(workspaceFolder, badge.path, badge.kind),
				current => current === null ? null : { ...current, orphan: true }
			);
			orphaned.push(badge.path);
		}
		if (orphaned.length > 0) {
			this.logService.info(`BaseHalf mirror cascade: marked ${orphaned.length} badge(s) orphan (disk node gone): ${orphaned.join(', ')}`);
		}
	}

	/** Whether the path holds a draft, or its card information cannot be looked at now: an error is never read as absence. */
	private async mayBeDraft(workspaceFolder: URI, relativePath: string): Promise<boolean> {
		try {
			return baseHalfIsDraft(await baseHalfReadDraftFacts(this.fileService, workspaceFolder, relativePath));
		} catch (error) {
			this.logService.warn(`BaseHalf mirror cascade: could not tell whether '${relativePath}' is a draft; its badge is left as it is`, error);
			return true;
		}
	}

	/** Whether the path names an item of that kind, or of either kind when none is given. */
	private async nodeExists(workspaceFolder: URI, relativePath: string, kind?: BaseHalfBadgeKind): Promise<boolean> {
		try {
			const stat = await this.fileService.stat(URI.joinPath(workspaceFolder, ...baseHalfMirrorPathSegments(relativePath)));
			return kind === undefined ? stat.isDirectory || stat.isFile : kind === 'folder' ? stat.isDirectory : stat.isFile;
		} catch {
			return false;
		}
	}

	/** Move every adhd.yaml under the subtree to the remapped location. Reading
	 * aids are authored user state: a member the file system refuses to move is
	 * a required-stage failure with an explicit recovery cursor, and a member
	 * that cannot be read is left in place, byte for byte, by the ADHD mirror. */
	private async relocateAdhd(workspaceFolder: URI, from: string, to: string, sameResourceIdentity: boolean, lease: IBaseHalfWorkspaceMutationLease): Promise<void> {
		for (const entry of await baseHalfWalkMirror(this.fileService, workspaceFolder, 'adhd.yaml')) {
			const actualRoot = sameResourceIdentity ? to : from;
			if (!baseHalfIsMirrorSubtree(entry.relativePath, actualRoot)) {
				continue;
			}

			const oldRel = sameResourceIdentity
				? baseHalfRemapSubtreeRel(entry.relativePath, to, from)
				: entry.relativePath;
			const newRel = sameResourceIdentity
				? entry.relativePath
				: baseHalfRemapSubtreeRel(entry.relativePath, from, to);
			await this.adhdMirrorService.relocateAdhd(
				this.workspaceNode(workspaceFolder, oldRel),
				this.workspaceNode(workspaceFolder, newRel),
				{ sameResourceIdentity },
				lease
			);
		}
	}

	private async retireAdhd(workspaceFolder: URI, subtree: string, lease: IBaseHalfWorkspaceMutationLease): Promise<void> {
		for (const entry of await baseHalfWalkMirror(this.fileService, workspaceFolder, 'adhd.yaml')) {
			if (baseHalfIsMirrorSubtree(entry.relativePath, subtree)) {
				await this.adhdMirrorService.retireAdhd(this.workspaceNode(workspaceFolder, entry.relativePath), lease);
			}
		}
	}

	/** Runs every stage. Resolves `false` when a stage failed and the user chose
	 * Skip, so the stages from the failed one on did not run. */
	private async runCascadeStagesOrRecover(
		workspaceFolders: readonly URI[],
		description: string,
		stages: readonly IBaseHalfCascadeStage[],
		lease: IBaseHalfWorkspaceMutationLease
	): Promise<boolean> {
		try {
			await this.runCascadeStages(stages, 0, lease);
			return true;
		} catch (error) {
			if (!(error instanceof BaseHalfMirrorCascadeStageError)) {
				throw error;
			}
			if (this.disposed) {
				// No notification/retry surface remains to resolve a deferred recovery.
				// Propagate so the reservation's finally path releases its lease.
				throw error;
			}

			let resolveCompletion!: () => void;
			let rejectCompletion!: (error: unknown) => void;
			const completion = new Promise<void>((resolve, reject) => {
				resolveCompletion = resolve;
				rejectCompletion = reject;
			});
			const recovery: IBaseHalfPendingCascadeRecovery = {
				workspaceFolders,
				description,
				stages,
				lease,
				completion,
				resolveCompletion,
				rejectCompletion,
				nextStage: error.stageIndex,
				lastFailure: error
			};
			this.pendingCascadeRecoveries.add(recovery);
			this.logService.error(`BaseHalf mirror cascade: ${description} stopped at required stage "${error.stageLabel}"`, error.failure);
			// The physical operation has committed, but the original structural lease
			// and editor fences remain held while this promise waits. Public outcomes,
			// later batch stages, and ordinary mirror mutations therefore cannot observe
			// or overtake half-reconciled metadata. Retry resumes on this SAME lease;
			// Skip gives the rest up and releases it.
			this.showCascadeRecoveryFailure(recovery, error);
			await recovery.completion;
			return !recovery.skipped;
		}
	}

	private runCascadeStages(stages: readonly IBaseHalfCascadeStage[], startStage: number, lease: IBaseHalfWorkspaceMutationLease): Promise<void> {
		return baseHalfRunRequiredCascadeStages(
			stages.map(stage => ({ label: stage.label, run: () => stage.run(lease) })),
			startStage
		);
	}

	private async retryCascadeRecovery(recovery: IBaseHalfPendingCascadeRecovery): Promise<void> {
		if (this.disposed || !this.pendingCascadeRecoveries.has(recovery)) {
			return;
		}
		if (recovery.running) {
			await recovery.running;
			return;
		}

		this.closeCascadeRecoveryNotification(recovery);
		const running = (async () => {
			try {
				await this.runCascadeStages(recovery.stages, recovery.nextStage, recovery.lease);
				this.pendingCascadeRecoveries.delete(recovery);
				this.logService.info(`BaseHalf mirror cascade: recovered ${recovery.description}`);
				this.notificationService.info(localize('basehalf.mirrorCascade.recovered', "BaseHalf finished updating its cards and badges ({0}).", recovery.description));
				recovery.resolveCompletion();
			} catch (error) {
				if (error instanceof BaseHalfMirrorCascadeStageError) {
					recovery.nextStage = error.stageIndex;
					this.logService.error(`BaseHalf mirror cascade recovery: ${recovery.description} still fails at "${error.stageLabel}"`, error.failure);
					this.showCascadeRecoveryFailure(recovery, error);
				} else {
					this.logService.error(`BaseHalf mirror cascade recovery failed for ${recovery.description}`, error);
					this.showCascadeRecoveryFailure(recovery, error);
				}
			}
		})();
		recovery.running = running;
		try {
			await running;
		} finally {
			if (recovery.running === running) {
				recovery.running = undefined;
			}
		}
	}

	/**
	 * Ends the metadata update of an operation whose stage keeps failing. The
	 * stages that have not run are dropped and the lease is released, so later
	 * file operations proceed. Metadata those stages would have moved or
	 * retired stays at its old mirror path, the state a move or delete outside
	 * BaseHalf leaves.
	 */
	private skipCascadeRecovery(recovery: IBaseHalfPendingCascadeRecovery): void {
		if (this.disposed || recovery.running || !this.pendingCascadeRecoveries.delete(recovery)) {
			return;
		}
		recovery.skipped = true;
		this.closeCascadeRecoveryNotification(recovery);
		const stage = recovery.stages[recovery.nextStage]?.label ?? 'unknown stage';
		this.logService.warn(`BaseHalf mirror cascade: skipped the metadata update for ${recovery.description} from "${stage}" on; that metadata stays at its old mirror paths`, recovery.lastFailure);
		recovery.resolveCompletion();
	}

	private showCascadeRecoveryFailure(recovery: IBaseHalfPendingCascadeRecovery, error: unknown): void {
		if (this.disposed || !this.pendingCascadeRecoveries.has(recovery)) {
			return;
		}
		const failure = error instanceof BaseHalfMirrorCascadeStageError ? error.failure : error;
		recovery.lastFailure = error;
		this.closeCascadeRecoveryNotification(recovery);
		// The stage that failed is in the log; the message names only what the
		// user did and what they can do next.
		const handle = this.notificationService.prompt(
			Severity.Error,
			localize(
				'basehalf.mirrorCascade.recovery',
				"Your change is done ({0}), but BaseHalf couldn't finish updating its cards and badges to match. Retry, or Skip to keep working. Cause: {1}",
				recovery.description,
				baseHalfPlainFailureReason(failure)
			),
			[{
				label: localize('basehalf.mirrorCascade.recovery.retry', "Retry"),
				keepOpen: true,
				run: () => { void this.retryCascadeRecovery(recovery); }
			}, {
				label: localize('basehalf.mirrorCascade.recovery.skip', "Skip"),
				run: () => this.skipCascadeRecovery(recovery)
			}],
			{ sticky: true }
		);
		const notification = {
			handle,
			suppressed: false,
			closeListener: Event.once(handle.onDidClose)(() => {
				if (recovery.notification === notification) {
					recovery.notification = undefined;
				}
				this.scheduleCascadeRecoveryNotificationRepublish(recovery, notification.suppressed);
			})
		};
		recovery.notification = notification;
	}

	private closeCascadeRecoveryNotification(recovery: IBaseHalfPendingCascadeRecovery): void {
		const notification = recovery.notification;
		if (!notification) {
			return;
		}
		notification.suppressed = true;
		recovery.notification = undefined;
		notification.handle.close();
		notification.closeListener.dispose();
	}

	private scheduleCascadeRecoveryNotificationRepublish(recovery: IBaseHalfPendingCascadeRecovery, closeWasSuppressed: boolean): void {
		const state = () => ({
			disposed: this.disposed,
			pending: this.pendingCascadeRecoveries.has(recovery),
			running: recovery.running !== undefined,
			hasNotification: recovery.notification !== undefined,
			closeWasSuppressed
		});
		if (!baseHalfShouldRepublishCascadeRecoveryPrompt(state()) || recovery.notificationRepublishQueued) {
			return;
		}
		recovery.notificationRepublishQueued = true;
		queueMicrotask(() => {
			recovery.notificationRepublishQueued = false;
			if (baseHalfShouldRepublishCascadeRecoveryPrompt(state())) {
				this.showCascadeRecoveryFailure(recovery, recovery.lastFailure);
			}
		});
	}

	private cancelCascadeRecovery(recovery: IBaseHalfPendingCascadeRecovery): void {
		this.closeCascadeRecoveryNotification(recovery);
		const reject = (): void => {
			if (!this.pendingCascadeRecoveries.delete(recovery)) {
				return;
			}
			recovery.rejectCompletion(new Error(`BaseHalf metadata recovery for ${recovery.description} was interrupted during workbench shutdown.`));
		};
		if (recovery.running) {
			void recovery.running.finally(reject);
		} else {
			reject();
		}
	}

	private pendingRecoveryFor(workspaces: readonly URI[]): IBaseHalfPendingCascadeRecovery | undefined {
		const keys = new Set(workspaces.map(workspace => workspace.toString()));
		return [...this.pendingCascadeRecoveries].find(recovery => recovery.workspaceFolders.some(workspace => keys.has(workspace.toString())));
	}

	private workspaceLocation(resource: URI): { workspaceFolder: URI; relativePath: string } | undefined {
		const folder = this.contextService.getWorkspaceFolder(resource);
		if (!folder) {
			return undefined;
		}

		const relative = getRelativePath(folder.uri, resource);
		if (!relative) {
			// The folder root itself, or an unrelated scheme — nothing to cascade.
			return undefined;
		}

		// Mirror-internal writes (the app or an agent editing `.bh/` itself) must
		// never recurse back into the cascade.
		if (relative === '.bh' || relative.startsWith('.bh/')) {
			return undefined;
		}

		return { workspaceFolder: folder.uri, relativePath: relative };
	}

	private operationWorkspaces(files: readonly SourceTargetPair[]): URI[] {
		const workspaces = new Map<string, URI>();
		for (const pair of files) {
			for (const resource of pair.source ? [pair.source, pair.target] : [pair.target]) {
				const folder = this.contextService.getWorkspaceFolder(resource);
				if (folder) {
					workspaces.set(folder.uri.toString(), folder.uri);
				}
			}
		}
		return [...workspaces.values()];
	}

	private operationAffectedPaths(files: readonly SourceTargetPair[]): Array<{ readonly workspace: URI; readonly relativePath: string }> {
		const affected = new Map<string, { readonly workspace: URI; readonly relativePath: string }>();
		for (const pair of files) {
			for (const resource of pair.source ? [pair.source, pair.target] : [pair.target]) {
				const location = this.workspaceLocation(resource);
				if (location) {
					affected.set(`${location.workspaceFolder.toString()}\0${location.relativePath}`, {
						workspace: location.workspaceFolder,
						relativePath: location.relativePath
					});
				}
			}
		}
		return [...affected.values()];
	}

	private workspaceNode(workspaceFolder: URI, relativePath: string): IBaseHalfWorkspaceResource {
		return {
			resource: URI.joinPath(workspaceFolder, ...baseHalfMirrorPathSegments(relativePath)),
			workspaceFolder,
			relativePath
		};
	}

	private badgeNode(workspaceFolder: URI, relativePath: string, kind: BaseHalfBadgeKind): IBaseHalfBadgeNode {
		return { ...this.workspaceNode(workspaceFolder, relativePath), kind };
	}

	private enqueue(task: () => Promise<void>): void {
		this.queue = this.queue
			.then(task)
			.catch(error => this.logService.error('BaseHalf mirror cascade step failed', error));
	}
}

/**
 * Whether a badge file holds only what retirement leaves: its `path` and
 * `kind`, without a description.
 */
function isEmptyBadgeText(text: string): boolean {
	return text.split(/\r\n|\n|\r/).every(line => line.trim() === '' || /^(?:path|kind)[ \t]*:/.test(line));
}

function isFileNotFound(error: unknown): boolean {
	return error instanceof Error && toFileOperationResult(error) === FileOperationResult.FILE_NOT_FOUND;
}

registerWorkbenchContribution2(BaseHalfMirrorCascadeContribution.ID, BaseHalfMirrorCascadeContribution, WorkbenchPhase.AfterRestored);
