/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import '../media/basehalfCanvasCard.css';
import '../media/basehalfCanvasCardPreview.css';
import { $, append, clearNode } from '../../../../../base/browser/dom.js';
import { disposableTimeout } from '../../../../../base/common/async.js';
import { DisposableStore, MutableDisposable, toDisposable } from '../../../../../base/common/lifecycle.js';
import { basename, dirname, isEqual } from '../../../../../base/common/resources.js';
import { URI } from '../../../../../base/common/uri.js';
import { localize } from '../../../../../nls.js';
import { mainWindow } from '../../../../../base/browser/window.js';
import { baseHalfCanvasChildPath, baseHalfCanvasItemBounds, baseHalfCanvasShowsDocument, IBaseHalfCanvasBounds, IBaseHalfCanvasItem } from '../../common/basehalfCanvasModel.js';
import { IBaseHalfCanvasFolderState } from '../../../navigation/common/basehalfCanvasNavigation.js';
import { BaseHalfItemGlyph, renderBaseHalfItemGlyph } from '../../../ui/browser/basehalfItemGlyph.js';
import { baseHalfPathHoldsDraft } from '../../../generation/common/basehalfGenerationDraft.js';
import { IBaseHalfGenerationCardFace, renderBaseHalfGenerationCardFace } from '../../../generation/browser/basehalfVideoCard.js';
import { captureBaseHalfVideoFrame, createBaseHalfVideoFrameReader } from '../../../generation/browser/basehalfVideoFrameCapture.js';
import { baseHalfGenerationCardToolbarActions, baseHalfGenerationPhase, IBaseHalfGenerationCardPresentation, BaseHalfGenerationToolbarAction } from '../../../generation/common/basehalfVideoCardPresentation.js';
import { BaseHalfCanvasCardPresentation } from '../../common/basehalfCanvasCardPresentation.js';
import { splitBaseHalfMarkdownFrontmatter } from '../../../markdown/common/basehalfMarkdownProjection.js';
import { renderBaseHalfCanvasNoteInParts } from '../basehalfCanvasNoteParts.js';
import { BASEHALF_MEDIA_DRAWN_TIMEOUT_MS, baseHalfMediaUrl, baseHalfMediaVersionQuery, baseHalfPictureCover, whenBaseHalfMediaDrawn } from '../../../playback/browser/basehalfMediaElements.js';
import { createBaseHalfVideoPlayer, IBaseHalfVideoPlayer } from '../../../playback/browser/basehalfVideoPlayer.js';
import { IBaseHalfCanvasCardDocumentFace, renderBaseHalfCanvasCardDocument } from '../basehalfCanvasCardDocument.js';
import { baseHalfDocumentVersion } from '../../../documents/common/basehalfDocuments.js';
import { IBaseHalfCanvasCardBoardFace, renderBaseHalfCanvasCardBoard } from '../basehalfCanvasCardBoard.js';
import { IBaseHalfCanvasCardWorldFace, renderBaseHalfCanvasCardWorld } from '../basehalfCanvasCardWorld.js';
import { baseHalfBoardVersion } from '../../../boards/common/basehalfBoards.js';
import { baseHalfWorldVersion } from '../../../worlds/common/basehalfWorlds.js';
import { setBaseHalfHover } from '../../../ui/browser/basehalfHover.js';
import {
	BaseHalfCanvasSceneCardControls,
	BaseHalfCanvasSceneVideoFrame,
	BaseHalfCanvasNoteBackground,
	BASEHALF_CANVAS_NOTE_DEFAULT_FORMAT_STATE,
	BASEHALF_CANVAS_NOTE_TITLE_LINE_FORMAT_STATE,
	IBaseHalfCanvasSceneCardPresentation
} from '../../common/basehalfCanvasScene.js';
import { BaseHalfCanvasCardPreview, IBaseHalfCanvasCodePreview } from '../../common/basehalfCanvasCardPreview.js';
import { BaseHalfCodePreviewTokens, baseHalfCodePreviewLinesFor } from '../../common/basehalfCanvasCodePreview.js';
import { TokenizationRegistry } from '../../../../../editor/common/languages.js';
import type { BaseHalfCanvasWorkbenchContribution } from '../basehalfCanvasWorkbench.contribution.js';
import { IBaseHalfCanvasCodeFace } from '../basehalfCanvasExtensions.js';
import { appendCanvasNoteFullEditorLabel, badgeType, BaseHalfCanvasNoteEmptyFace, cardDisplayName, isVideoMediaPreview } from './basehalfCanvasViewShared.js';
import { baseHalfNoteLinkServices, openBaseHalfNoteLink } from '../../../markdown/browser/basehalfNoteLinkRouter.js';
import { baseHalfItemDisplayName, isBaseHalfMarkdownResource } from '../../../workspace/common/basehalfItems.js';

type BaseHalfCanvasGlyphType = BaseHalfItemGlyph;

function glyphTone(type: BaseHalfCanvasGlyphType, orphan: boolean): string {
	if (orphan) {
		return 'var(--bh-card-danger)';
	}
	if (type === 'folder') {
		return 'var(--bh-card-folder-glyph)';
	}
	return 'var(--bh-card-text-tertiary)';
}

/**
 * Builds the element of each card: its caption and glyph, and the body for a
 * note, a file, media, a folder, or a generation card, and runs the actions
 * of a generation card's toolbar.
 *
 * A part of the canvas view (README.md in this folder): it keeps its own state,
 * and reaches the state the view shares and the other parts through `view`.
 */
export class BaseHalfCanvasCardRenderer {
	/** The player of the video file drawn in each card element. */
	private readonly mediaVideoPlayers = new WeakMap<HTMLElement, IBaseHalfVideoPlayer>();
	/** The face drawn last for each generation card, while it is drawn. */
	private readonly generationFaces = new Map<string, IBaseHalfGenerationCardFace>();
	/** Where each card element draws its badge toggle, to draw it again in place when only its connections change. */
	private readonly badgeToggles = new WeakMap<HTMLElement, { readonly container: HTMLElement; readonly listeners: DisposableStore; readonly issueCount: number }>();
	/** The face of the PDF or the book drawn in each card element, and its cover toggle, which a click changes in place. */
	private readonly documentFaces = new WeakMap<HTMLElement, IBaseHalfCanvasCardDocumentFace>();
	/** The version of the world file that each card element shows, and its face while that is drawn: a world card is kept while its file changes. */
	private readonly worldFaces = new WeakMap<HTMLElement, { version: string; face: IBaseHalfCanvasCardWorldFace | undefined }>();
	/** The version of the board file that each card element shows, and its face while that is drawn: a board card is kept while its file changes. */
	private readonly boardFaces = new WeakMap<HTMLElement, { version: string; face: IBaseHalfCanvasCardBoardFace | undefined }>();
	/** The faces of world cards that are drawn now, by the address of the world file: told when a file the world uses changed. */
	private readonly drawnWorldFaces = new Map<string, Set<IBaseHalfCanvasCardWorldFace>>();
	/** The faces of board cards that are drawn now, by the address of the board file: told when a file the board shares sizes with changed. */
	private readonly drawnBoardFaces = new Map<string, Set<IBaseHalfCanvasCardBoardFace>>();
	/** Cards whose picture, video, or sound could not be shown: drawing the face again tries again. */
	private readonly failedFaces = new WeakSet<HTMLElement>();
	private readonly coverToggles = new WeakMap<HTMLElement, () => void>();
	/** The picture of the card element that each card element replaces, until its own picture can be drawn. */
	private readonly pictureCovers = new WeakMap<HTMLElement, HTMLCanvasElement>();
	/** The card element drawn last for each path, which the next one of the path replaces. */
	private readonly lastCards = new Map<string, WeakRef<HTMLElement>>();
	/** The image or the video that each card element shows, and the version of its file. */
	private readonly cardPictures = new WeakMap<HTMLElement, { readonly picture: HTMLImageElement | HTMLVideoElement; readonly version: string }>();

	/** What a feature drew as the face of a code card, by card. */
	private readonly codeFaces = new WeakMap<HTMLElement, IBaseHalfCanvasCodeFace>();
	/** What a code card read last of its file, when that came after the card was built. */
	private readonly latestCodePreviews = new WeakMap<HTMLElement, { readonly item: IBaseHalfCanvasItem; readonly preview: IBaseHalfCanvasCodePreview }>();
	/** What draws more of a code card's lines when the card grows, by card. */
	private readonly codePreviewDraws = new WeakMap<HTMLElement, (height: number) => void>();
	/** What draws a code card's lines anew, while the card shows them. */
	private readonly codePreviewRedraws = new Set<() => void>();
	private codePreviewTokensOfWindow: BaseHalfCodePreviewTokens | undefined;

	constructor(private readonly view: BaseHalfCanvasWorkbenchContribution) { }

	get codePreviewTokens(): BaseHalfCodePreviewTokens {
		this.codePreviewTokensOfWindow ??= new BaseHalfCodePreviewTokens(this.view.languageService.languageIdCodec, languageId => TokenizationRegistry.get(languageId));
		return this.codePreviewTokensOfWindow;
	}

	async invokeSceneVideoAction(
		sceneKey: string,
		structuralEpoch: number,
		path: string,
		action: BaseHalfGenerationToolbarAction,
		_anchor: HTMLElement,
		frame?: BaseHalfCanvasSceneVideoFrame
	): Promise<void> {
		const { folder, items } = await this.view.selectionActions.resolveSceneSelection(sceneKey, structuralEpoch, [path]);
		const item = items[0];
		const preview = this.view.renderedCardPreviewsByPath.get(path)?.preview;
		const controls = this.sceneCardControls(item, preview);
		if (controls?.kind !== 'video' || !controls.actions.includes(action)) {
			throw new Error(localize('basehalf.canvas.video.actionUnavailable', "That action is no longer available."));
		}
		this.view.markCanvasUserInteraction();
		switch (action) {
			case 'openFullPreview':
				// Open shows the card large, as a double click does; its video pauses.
				this.playerOf(path)?.pause();
				await this.view.selectionActions.openSceneCard(sceneKey, structuralEpoch, path);
				return;
			case 'revealVideo':
				await this.view.commandService.executeCommand('revealFileInOS', item.stat.resource);
				return;
			case 'captureFrame':
				await this.captureVideoFrame(folder, item, frame ?? 'first');
				return;
		}
	}

	sceneCardControls(item: IBaseHalfCanvasItem, preview: BaseHalfCanvasCardPreview | undefined): BaseHalfCanvasSceneCardControls | undefined {
		if (isBaseHalfMarkdownResource(item.stat.resource)) {
			// A note without text that is about to be edited starts at its title
			// line, and the toolbar says so before the editor is ready.
			const startsAtTitleLine = this.view.canvasNoteSurfacePath === item.path
				&& this.view.activeCanvasNoteEditor?.path !== item.path
				&& preview?.kind === 'markdown'
				&& !splitBaseHalfMarkdownFrontmatter(preview.text).body.trim();
			return {
				kind: 'note',
				formatState: startsAtTitleLine
					? BASEHALF_CANVAS_NOTE_TITLE_LINE_FORMAT_STATE
					: this.view.canvasNoteFormatStates.get(this.view.uriIdentityService.extUri.getComparisonKey(item.stat.resource)) ?? BASEHALF_CANVAS_NOTE_DEFAULT_FORMAT_STATE,
				background: this.view.renderedNoteBackgrounds.get(item.path) ?? 'default'
			};
		}
		const generation = item.generation;
		if (!generation) {
			return undefined;
		}
		// The toolbar of a generation card follows its phase, which the task record of this computer decides.
		const phase = baseHalfGenerationPhase({ path: item.path, hasFile: !generation.draft, task: this.view.generationTaskStore.forCard(item.stat.resource) });
		return { kind: 'video', media: generation.kind, actions: baseHalfGenerationCardToolbarActions(generation.kind, phase) };
	}

	/**
	 * A generation of a card on the canvas changed (generation cards, "The
	 * card"): the card's face follows by itself, and its toolbar is given the
	 * actions of its phase now, and the card whether it takes a connection,
	 * without drawing the canvas again.
	 */
	refreshGenerationControls(resource: URI): void {
		const folder = this.view.getCurrentFolder();
		const item = folder && isEqual(dirname(resource), folder.resource)
			? [...this.view.renderedItemsByPath.values()].find(candidate => isEqual(candidate.stat.resource, resource))
			: undefined;
		const card = item?.generation ? this.view.renderedSceneCards.find(candidate => candidate.path === item.path) : undefined;
		if (!folder || !item || !card) {
			return;
		}
		const controls = this.sceneCardControls(item, this.view.renderedCardPreviewsByPath.get(item.path)?.preview);
		// A draft that starts generating takes no connection until it is done (D67).
		const upstreamRefusal = this.view.connections.sceneUpstreamRefusal(item, this.view.renderedUpstreamRefusals);
		if (JSON.stringify(controls) === JSON.stringify(card.controls) && upstreamRefusal === card.upstreamRefusal) {
			return;
		}
		const { upstreamRefusal: _previous, ...rest } = card;
		const next = { ...rest, controls, ...(upstreamRefusal ? { upstreamRefusal } : {}) };
		this.view.renderedSceneCards = Object.freeze(this.view.renderedSceneCards.map(candidate => candidate === card ? next : candidate));
		this.view.canvasScene.update({
			key: this.view.sceneKey(folder),
			structuralEpoch: this.view.renderedSceneStructuralEpoch,
			revision: this.view.renderSeq,
			cards: this.view.renderedSceneCards,
			edges: this.view.renderedSceneEdges
		});
	}

	/**
	 * Draws a card's badge toggle again for the connections the card has now,
	 * in place: a change of connections alone keeps the card (canvas card
	 * interaction continuity, "A change of connections").
	 */
	refreshBadgeToggle(card: HTMLElement, item: IBaseHalfCanvasItem): void {
		const toggle = this.badgeToggles.get(card);
		if (!toggle) {
			return;
		}
		toggle.listeners.clear();
		clearNode(toggle.container);
		this.view.badgeEditor.renderCardBadgeToggle(toggle.container, item, toggle.issueCount, toggle.listeners);
	}

	/** The scene has put a card's element into the document in place of the previous one. */
	didMountCardElement(path: string, element: HTMLElement): void {
		this.view.cardListenerStores.didMount(path, element);
		this.view.creation.mountInlineRenameEditor(path, element);
		this.view.keyboardHome.cardMounted(element);
	}

	applyNoteBackground(card: HTMLElement, background: BaseHalfCanvasNoteBackground | undefined): void {
		if (background === undefined) {
			delete card.dataset.noteBackground;
			return;
		}
		card.dataset.noteBackground = background;
	}

	createCard(
		item: IBaseHalfCanvasItem,
		bounds: IBaseHalfCanvasBounds,
		preview: BaseHalfCanvasCardPreview | undefined,
		sceneKey: string
	): HTMLElement {
		const card = $('.basehalf-canvas-card');
		// A card drawn anew, as for a file written anew by an edit in Card
		// Detail, shows the picture of the card it replaces until it can draw
		// its own: no frame shows it without a picture.
		const pictureCover = this.pictureCoverOf(this.lastCards.get(item.path)?.deref(), baseHalfMediaVersionQuery(item.stat));
		this.lastCards.set(item.path, new WeakRef(card));
		// The element this one replaces stays on screen, with its listeners,
		// until the scene mounts this one.
		const listeners = this.view.cardListenerStores.replace(item.path, card);
		if (pictureCover) {
			this.pictureCovers.set(card, pictureCover);
			// A card that never draws its picture, as one whose badge is open, lets it go too.
			listeners.add(disposableTimeout(() => {
				this.pictureCovers.delete(card);
				pictureCover.remove();
			}, BASEHALF_MEDIA_DRAWN_TIMEOUT_MS));
		}
		const presentationListeners = new MutableDisposable<DisposableStore>();
		listeners.add(presentationListeners);
		const displayName = cardDisplayName(item);
		const markdownNote = isBaseHalfMarkdownResource(item.stat.resource);
		const draft = item.generation?.draft === true;
		card.tabIndex = 0;
		card.setAttribute('role', 'group');
		card.dataset.basehalfCardPath = item.path;
		card.dataset.cardHeight = String(bounds.height);
		const badgeOpen = this.view.openBadgeFaces.has(item.path);
		card.dataset.previewLevel = 'shell';
		card.dataset.projection = badgeOpen ? 'badge' : 'preview';
		card.classList.add(item.kind);
		card.classList.toggle('badge-open', badgeOpen);
		if (item.generation) {
			// A generation card, of an image or a video: a draft has no file yet.
			card.dataset.generation = draft ? 'draft' : 'file';
			card.dataset.generationKind = item.generation.kind;
		}
		card.setAttribute('aria-label', `${displayName} card`);

		const type = badgeType(item.name, item.kind === 'folder');
		const orphan = item.badge?.orphan === true;
		const badgeIssueCount = (item.relationships?.issueCount ?? 0) + (this.view.renderedBadgeProblems.has(item.path) ? 1 : 0);
		card.classList.toggle('has-reference-issues', badgeIssueCount > 0);
		card.dataset.referenceIssueCount = String(badgeIssueCount);
		const issueText = badgeIssueCount === 0
			? ''
			: badgeIssueCount === 1
				? localize('basehalf.canvas.card.oneIssue', "1 issue")
				: localize('basehalf.canvas.card.issues', "{0} issues", badgeIssueCount);
		card.setAttribute('aria-label', `${displayName} card${orphan ? ', missing' : ''}${issueText ? `, ${issueText}` : ''}`);
		// A draft has no file whose description its badge would edit.
		const canShowBadgeFace = !(item.kind === 'folder' && orphan) && !draft;
		// A note is named by its title, in the note: its card shows no name above
		// it, and the buttons of its caption stand in its upper right corner. The
		// caption is back above the card while the name is edited (note title).
		const captionFree = markdownNote && item.kind === 'file' && !orphan && !draft;
		card.classList.toggle('caption-free', captionFree);
		const caption = append(card, $('.basehalf-canvas-card-caption'));
		const captionIdentity = append(caption, $('.basehalf-canvas-card-caption-identity'));
		const icon = append(captionIdentity, $('.basehalf-canvas-card-caption-icon'));
		icon.setAttribute('aria-hidden', 'true');
		this.renderGlyph(icon, type, glyphTone(type, orphan), 15);
		const label = append(captionIdentity, $('.basehalf-canvas-card-label'));
		label.textContent = displayName;
		label.classList.toggle('danger', orphan);
		// The name is the file name of a file that is there, or the name a
		// draft's file will have: a double click on it renames in place.
		label.classList.toggle('renamable', !orphan);
		if (!orphan) {
			// The name is text. A click on it selects no card: the first click of
			// the double click that edits it would bring the card's toolbar up
			// over the name. A drag from it still moves the card.
			listeners.add(this.view.addDisposableListener(label, 'click', event => event.stopPropagation()));
		}
		const captionActions = append(caption, $('.basehalf-canvas-card-caption-actions'));
		// What a feature says of the note's file stands with the buttons, since its name is not shown.
		const markHost = captionFree ? append(captionActions, $('.basehalf-canvas-card-corner-mark')) : captionIdentity;
		if (!orphan && baseHalfCanvasShowsDocument(item)) {
			// Before the badge toggle, in a box of its own, so that the badge toggle is drawn again without it.
			this.renderCoverToggle(append(captionActions, $('.basehalf-canvas-card-cover-toggle-slot')), item, card, displayName, listeners);
		}
		if (canShowBadgeFace) {
			const toggleListeners = listeners.add(new DisposableStore());
			const badgeSlot = append(captionActions, $('.basehalf-canvas-card-badge-toggle-slot'));
			this.view.badgeEditor.renderCardBadgeToggle(badgeSlot, item, badgeIssueCount, toggleListeners);
			this.badgeToggles.set(card, { container: badgeSlot, listeners: toggleListeners, issueCount: badgeIssueCount });
		}
		const content = append(card, $('.basehalf-canvas-card-content'));
		this.view.creation.renderInlineRenameEditor(card, item);
		this.view.renderedCardElementsByPath.set(item.path, card);
		this.view.cardMarks.attachCard(card, item.path, markHost, content, listeners);
		// The card of a file that was just saved says Saving until its picture can be drawn.
		let carried = item.generation && !draft ? this.generationFaces.get(item.path)?.saving : undefined;

		let renderedPresentation: BaseHalfCanvasCardPresentation | undefined;
		let renderedHeight: number | undefined;
		// The Open of a card's video player does what a double click on the card
		// does. A card outlives the drawings that keep it, so the epoch is the
		// scene's when Open is pressed, the one the scene's own double click reports.
		const openCard = (): void => {
			const structuralEpoch = this.view.canvasScene.structuralEpochOf(sceneKey);
			if (structuralEpoch !== undefined) {
				void this.view.selectionActions.openSceneCard(sceneKey, structuralEpoch, item.path).catch(error => this.view.logService.warn(error));
			}
		};
		const updatePresentation = (presentation: IBaseHalfCanvasSceneCardPresentation): void => {
			// A live Note editor is an overlay on the retained preview. Even a stale
			// scene callback must not dispose that preview's rendering/listener owner.
			const presentationLevel = this.view.activeCanvasNoteEditor?.card === card || this.view.codeCards?.isEditing(item.path)
				? 'preview'
				: presentation.level;
			this.view.previews.updateCardPreviewHydrationPresentation(item.path, presentationLevel, sceneKey);
			if (renderedHeight !== presentation.height) {
				renderedHeight = presentation.height;
				card.dataset.cardHeight = String(presentation.height);
				this.codePreviewDraws.get(card)?.(presentation.height);
			}
			if (renderedPresentation === presentationLevel) {
				card.dataset.previewLevel = presentationLevel;
				if (this.view.canvasNoteSurfacePath === item.path) {
					this.view.noteEditing.tryMountCanvasNoteEditor(item.path);
				}
				return;
			}
			// A card that is selected or deselected keeps what its face shows: the
			// face shows the item, not the selection. Only what belongs to the
			// selection changes, the controls of a player. Drawing the face again
			// would take a picture or a cover away until it is decoded again
			// (canvas card interaction continuity, "Selecting keeps the face"). A
			// face that could not be shown is drawn again, which tries again.
			const mediaPlayer = this.mediaVideoPlayers.get(card);
			if (renderedPresentation !== undefined && renderedPresentation !== 'shell' && presentationLevel !== 'shell' && !badgeOpen
				&& !this.failedFaces.has(card)
				&& (!isVideoMediaPreview(preview) || mediaPlayer)) {
				renderedPresentation = presentationLevel;
				card.dataset.previewLevel = presentationLevel;
				mediaPlayer?.setSelected(presentationLevel === 'interactive');
				if (this.view.canvasNoteSurfacePath === item.path) {
					this.view.noteEditing.tryMountCanvasNoteEditor(item.path);
				}
				return;
			}
			renderedPresentation = presentationLevel;
			card.dataset.previewLevel = presentationLevel;
			// A stale scene callback of a card that was replaced or removed: what it drew now would have no owner to go with.
			if (listeners.isDisposed) {
				return;
			}
			const nextListeners = new DisposableStore();
			presentationListeners.value = nextListeners;
			this.failedFaces.delete(card);
			clearNode(content);
			// The picture of the card this one replaced stands, also in a shell, until this one draws its own.
			const pending = this.pictureCovers.get(card);
			if (pending) {
				content.append(pending);
			}
			if (presentationLevel === 'shell') {
				return;
			}

			const active = append(content, $('.basehalf-canvas-card-active'));
			const body = append(active, $('.basehalf-canvas-card-body'));
			if (badgeOpen && canShowBadgeFace) {
				this.view.badgeEditor.renderCardBadgeFace(body, item, nextListeners);
			} else {
				this.renderCardPreview(body, item, preview, orphan, presentationLevel === 'interactive', nextListeners, card, openCard, carried, () => { carried = undefined; });
			}
			this.renderFolderCoverage(active, item, preview);
			this.view.badgeEditor.restorePendingCanvasBadgeFocus(card, item.path);
			this.view.cardMarks.faceDrawn(card);
		};
		this.view.cardPresentationUpdaters.set(card, updatePresentation);
		updatePresentation({
			level: 'shell',
			height: bounds.height
		});

		// Rename Card, Open Card, and Select Card for the card that has the keyboard (the keys of the canvas).
		this.view.keys.setCardKeys(card, {
			rename: () => void this.view.creation.requestInlineRename(item),
			open: () => {
				if (draft) {
					// A draft has no file to open: Enter selects it, and its panel shows.
					this.view.selectionActions.selectCard(item.path);
				} else if (this.view.codeCards?.editsOnCard(item, preview)) {
					this.view.selectionActions.selectCard(item.path);
					void this.view.codeCards.edit(item.path);
				} else if (markdownNote) {
					this.view.selectionActions.selectCard(item.path);
					const structuralEpoch = this.view.canvasScene.structuralEpochOf(sceneKey);
					if (structuralEpoch !== undefined) {
						void this.view.noteEditing.beginSceneNoteEdit(sceneKey, structuralEpoch, item.path);
					}
				} else {
					void this.view.canvasNavigationService.openResource(item.stat.resource, { source: 'api', pinned: true });
				}
			},
			select: () => this.view.selectionActions.selectCard(item.path)
		});
		return card;
	}

	cardBoundsForPreview(
		item: IBaseHalfCanvasItem,
		index: number,
		total: number,
		_preview: BaseHalfCanvasCardPreview | undefined
	): IBaseHalfCanvasBounds {
		return baseHalfCanvasItemBounds(item, index, total);
	}

	renderGlyph(container: Element, type: BaseHalfCanvasGlyphType, tone: string, size: number | string): void {
		renderBaseHalfItemGlyph(container, type, tone, size);
	}

	private renderCardPreview(
		container: HTMLElement,
		item: IBaseHalfCanvasItem,
		preview: BaseHalfCanvasCardPreview | undefined,
		orphan: boolean,
		interactive: boolean,
		listeners: DisposableStore,
		card: HTMLElement,
		open: () => void,
		carried?: IBaseHalfGenerationCardPresentation,
		drawn?: () => void
	): void {
		const previewNode = append(container, $('.basehalf-canvas-card-preview'));
		const previewKindClass = `kind-${preview?.kind ?? 'unavailable'}`;
		previewNode.classList.add(previewKindClass);
		if (orphan) {
			previewNode.textContent = item.kind === 'folder' ? item.badge?.description ?? '' : 'Missing file';
			return;
		}
		if (this.view.canvasNoteSurfacePath === item.path
			&& isBaseHalfMarkdownResource(item.stat.resource)) {
			previewNode.classList.remove(previewKindClass);
			previewNode.classList.add('kind-markdown');
			this.view.noteEditing.renderMarkdownPreview(previewNode, item, preview?.kind === 'markdown' ? preview.text : undefined, listeners, card);
			return;
		}
		if (carried && item.generation && preview?.kind !== 'media') {
			// The picture of a file that was just saved is on its way: the card keeps saying Saving.
			previewNode.classList.remove(previewKindClass);
			previewNode.classList.add('kind-generation');
			this.trackGenerationFace(item.path, listeners, renderBaseHalfGenerationCardFace(previewNode, this.carriedFaceInput(item, carried), this.generationFaceServices()));
			return;
		}
		if (!preview) {
			previewNode.textContent = 'Preview unavailable';
			return;
		}
		if (preview.kind === 'draft') {
			this.renderGenerationFace(previewNode, item, listeners);
			return;
		}
		if (preview.kind === 'folder') {
			this.renderFolderPreview(previewNode, preview, item.badge?.description, card);
			return;
		}
		if (preview.kind === 'markdown') {
			this.view.noteEditing.renderMarkdownPreview(previewNode, item, preview.text, listeners, card);
			return;
		}
		if (preview.kind === 'media' && (preview.mediaKind === 'pdf' || preview.mediaKind === 'book')) {
			this.renderDocumentPreview(previewNode, item, preview, listeners, card);
			return;
		}
		if (preview.kind === 'world') {
			this.renderWorldPreview(previewNode, item, listeners, card);
			return;
		}
		if (preview.kind === 'board') {
			this.renderBoardPreview(previewNode, item, listeners, card);
			return;
		}
		if (preview.kind === 'media') {
			// A generation card with its file shows its image, its video, or its
			// sound as the card of any such file does; one that cannot be shown says so.
			const unshowable = item.generation ? () => this.renderGenerationFace(previewNode, item, listeners) : undefined;
			// One whose file was just saved says Saving over its picture until the
			// picture can be drawn, or the sound has its length, so that the card
			// goes from Saving straight to it.
			const cover = item.generation && carried && preview.mediaKind !== 'pdf'
				? this.renderSavingCover(previewNode, item, carried, listeners)
				: undefined;
			this.renderMediaPreview(previewNode, preview, interactive, listeners, open, card, unshowable, cover ? () => {
				cover.dispose();
				drawn?.();
			} : undefined);
			return;
		}
		if (preview.kind === 'code') {
			this.renderCodePreview(previewNode, item, preview, card, listeners);
			return;
		}
		previewNode.textContent = preview.text;
	}

	/**
	 * The first lines of a code file as the editor shows them (note rendering,
	 * rule 33). Only the lines the card has room for are drawn; a card that grows
	 * draws the next ones.
	 */
	private renderCodePreview(container: HTMLElement, item: IBaseHalfCanvasItem, preview: IBaseHalfCanvasCodePreview, card: HTMLElement, listeners: DisposableStore): void {
		const codeCards = this.view.codeCards;
		if (codeCards) {
			// A card that was kept while its file changed draws what it read last when it comes back into view.
			const latest = this.latestCodePreviews.get(card);
			const face = codeCards.drawFace({ container, item: latest?.item ?? item, preview: latest?.preview ?? preview, listeners });
			const redrawFace = () => face.redraw();
			this.codeFaces.set(card, face);
			this.codePreviewDraws.set(card, () => face.setHeight());
			this.codePreviewRedraws.add(redrawFace);
			listeners.add(toDisposable(() => {
				if (this.codeFaces.get(card) === face) {
					this.codeFaces.delete(card);
					this.codePreviewDraws.delete(card);
				}
				this.codePreviewRedraws.delete(redrawFace);
			}));
			return;
		}
		container.style.tabSize = String(preview.tabSize);
		let drawn = 0;
		const draw = (height: number): void => {
			const wanted = Math.min(baseHalfCodePreviewLinesFor(height), preview.lines.length);
			if (wanted <= drawn) {
				return;
			}
			const colored = this.codePreviewTokens.linesOf(preview, wanted);
			for (; drawn < wanted; drawn++) {
				const pieces = colored?.[drawn];
				if (pieces) {
					for (const piece of pieces) {
						append(container, $(`span.${piece.className.split(' ').join('.')}`)).textContent = piece.text;
					}
				} else {
					container.append(preview.lines[drawn]);
				}
				container.append('\n');
			}
		};
		const redraw = () => {
			clearNode(container);
			drawn = 0;
			draw(Number(card.dataset.cardHeight) || 0);
		};
		draw(Number(card.dataset.cardHeight) || 0);
		this.codePreviewDraws.set(card, draw);
		this.codePreviewRedraws.add(redraw);
		listeners.add(toDisposable(() => {
			this.codePreviewDraws.delete(card);
			this.codePreviewRedraws.delete(redraw);
		}));
	}

	/** What a code card draws at rest, which the canvas scrolls. */
	/** A code card is kept while its file changes: this is what it read of it now. */
	updateCodePreview(card: HTMLElement, item: IBaseHalfCanvasItem, preview: IBaseHalfCanvasCodePreview): void {
		this.latestCodePreviews.set(card, { item, preview });
		this.codeFaces.get(card)?.setPreview(preview, item.stat.size);
	}

	codeFaceOf(card: HTMLElement): IBaseHalfCanvasCodeFace | undefined {
		return this.codeFaces.get(card);
	}

	/** The theme changed: the code cards that show are colored anew, and the others when they draw. */
	recolorCodePreviews(): void {
		this.codePreviewTokensOfWindow?.forget();
		for (const redraw of this.codePreviewRedraws) {
			redraw();
		}
	}

	/**
	 * The face of a generation card without a file that can be shown: a draft,
	 * a generation, its end, or a file that cannot be shown (generation cards,
	 * "The card"). It follows the generation by itself.
	 */
	private renderGenerationFace(container: HTMLElement, item: IBaseHalfCanvasItem, listeners: DisposableStore): void {
		if (!item.generation) {
			return;
		}
		clearNode(container);
		container.classList.add('kind-generation');
		this.trackGenerationFace(item.path, listeners, renderBaseHalfGenerationCardFace(container, {
			resource: item.stat.resource,
			path: item.path,
			name: item.name,
			kind: item.generation.kind,
			hasFile: !item.generation.draft
		}, this.generationFaceServices()));
	}

	/**
	 * Draws what the face of a generation card showed while its file was saved
	 * over the card's picture, which is still loading: the cover is disposed
	 * once the picture can be drawn, or with the card's body.
	 */
	private renderSavingCover(container: HTMLElement, item: IBaseHalfCanvasItem, carried: IBaseHalfGenerationCardPresentation, listeners: DisposableStore): DisposableStore {
		const cover = new DisposableStore();
		listeners.add(cover);
		const host = append(container, $('.basehalf-canvas-card-saving-cover'));
		host.setAttribute('aria-hidden', 'true');
		cover.add(toDisposable(() => host.remove()));
		this.trackGenerationFace(item.path, cover, renderBaseHalfGenerationCardFace(host, this.carriedFaceInput(item, carried), this.generationFaceServices()));
		return cover;
	}

	/** The face of the card of a file that was just saved, which shows what the card showed while it was saved. */
	private carriedFaceInput(item: IBaseHalfCanvasItem, carried: IBaseHalfGenerationCardPresentation) {
		return {
			resource: item.stat.resource,
			path: item.path,
			name: item.name,
			kind: item.generation?.kind ?? 'video',
			hasFile: true,
			carried
		};
	}

	/** Keeps the face as the one drawn last for the card while it is drawn, for the drawing that replaces it. */
	private trackGenerationFace(path: string, store: DisposableStore, face: IBaseHalfGenerationCardFace): void {
		store.add(face);
		this.generationFaces.set(path, face);
		store.add(toDisposable(() => {
			if (this.generationFaces.get(path) === face) {
				this.generationFaces.delete(path);
			}
		}));
	}

	private generationFaceServices() {
		return {
			hoverService: this.view.hoverService,
			generationService: this.view.videoGenerationService,
			taskStore: this.view.generationTaskStore
		};
	}

	/** The player of the video that the card of `path` shows, while it shows one. */
	private playerOf(path: string): IBaseHalfVideoPlayer | undefined {
		const element = this.view.renderedCardElementsByPath.get(path);
		return element ? this.mediaVideoPlayers.get(element) : undefined;
	}

	/**
	 * Capture Frame: writes the frame as a PNG into the card's folder, named
	 * after the card and the frame; its card appears to the right of the video
	 * card, connected from it (generation cards, "The toolbar").
	 */
	private async captureVideoFrame(folder: IBaseHalfCanvasFolderState, item: IBaseHalfCanvasItem, frame: BaseHalfCanvasSceneVideoFrame): Promise<void> {
		let image: URI;
		try {
			image = await captureBaseHalfVideoFrame(this.view.fileService, {
				video: item.stat.resource.with({ query: baseHalfMediaVersionQuery(item.stat) }),
				folder: folder.resource,
				title: baseHalfCanvasCardBaseName(item.name),
				frame,
				currentTime: this.playerOf(item.path)?.currentTime,
				// A draft's path is taken, as for every name the canvas chooses.
				isNameTaken: target => this.isDraftPath(folder, target)
			}, createBaseHalfVideoFrameReader(mainWindow));
		} catch (error) {
			this.view.logService.warn(error);
			this.view.queueCanvasWarning(localize('basehalf.canvas.video.captureFailed', "BaseHalf could not capture that frame: {0}", error instanceof Error ? error.message : String(error)));
			this.view.requestRender();
			return;
		}
		await this.view.creation.placeNewCardBeside(folder, item.path, image);
		// The frame comes from the video: its upstream list names the video (D67).
		const framePath = baseHalfCanvasChildPath(folder.relativePath, basename(image));
		try {
			await this.view.referenceEditService.add(this.view.workspaceNode(folder.workspaceFolder, framePath, 'file'), item.path, {
				label: localize('basehalf.canvas.video.captureConnect', "Capture Frame")
			});
		} catch (error) {
			this.view.logService.warn(`[BaseHalf] the frame ${framePath} was not connected from ${item.path}`, error);
		}
		this.view.requestRender();
	}

	/** Whether a path of the canvas's folder holds a draft, which takes its name. */
	private isDraftPath(folder: IBaseHalfCanvasFolderState, resource: URI): Promise<boolean> {
		const relativePath = this.view.uriIdentityService.extUri.relativePath(folder.workspaceFolder, resource);
		return relativePath ? baseHalfPathHoldsDraft(this.view.fileService, folder.workspaceFolder, relativePath) : Promise.resolve(false);
	}

	/**
	 * What the card of a media file shows. `card` is given for the card whose
	 * preview this is, so that its video player stays while the card is
	 * selected or deselected. `unshowable` draws the card instead when the file
	 * cannot be shown, for a generation card; otherwise the card says so and
	 * offers to try again.
	 */
	private renderMediaPreview(
		container: HTMLElement,
		preview: Extract<BaseHalfCanvasCardPreview, { readonly kind: 'media' }>,
		interactive: boolean,
		listeners: DisposableStore,
		open: () => void,
		card?: HTMLElement,
		unshowable?: () => void,
		drawn?: () => void
	): void {
		container.classList.add(`media-${preview.mediaKind}`);
		if (preview.mediaKind === 'image') {
			const image = $('img.basehalf-canvas-card-media-visual') as HTMLImageElement;
			// Below the cover of a file that was just saved, when there is one.
			container.insertBefore(image, container.firstChild);
			image.alt = '';
			image.draggable = false;
			image.loading = 'lazy';
			if (drawn) {
				whenBaseHalfMediaDrawn(image, listeners, drawn);
			}
			image.src = baseHalfMediaUrl(preview.resource);
			this.coverUntilDrawn(card, image, preview.resource.query, listeners);
			image.addEventListener('error', () => {
				image.remove();
				if (card) {
					this.failedFaces.add(card);
				}
				if (unshowable) {
					unshowable();
					return;
				}
				this.renderMediaFallback(container, preview.text, 'image', () => {
					clearNode(container);
					this.renderMediaPreview(container, preview, interactive, listeners, open, card);
				});
			}, { once: true });
			return;
		}
		if (preview.mediaKind === 'video' || preview.mediaKind === 'audio') {
			// A video or a sound plays as in the player of every card that shows one (generation cards, "The player").
			const kind = preview.mediaKind;
			const player = createBaseHalfVideoPlayer(container, container.firstChild, {
				source: preview.resource,
				videoClasses: ['basehalf-canvas-card-media-visual'],
				sound: kind === 'audio',
				open,
				onError: () => {
					player.dispose();
					if (card) {
						this.failedFaces.add(card);
					}
					// No player stays: selecting the card draws its preview again, which tries the video again.
					if (card && this.mediaVideoPlayers.get(card) === player) {
						this.mediaVideoPlayers.delete(card);
					}
					if (unshowable) {
						unshowable();
						return;
					}
					this.renderMediaFallback(container, preview.text, kind, () => {
						clearNode(container);
						this.renderMediaPreview(container, preview, interactive, listeners, open, card);
					});
				},
				hoverService: this.view.hoverService,
				pointerPlays: this.view.videoPointerPlays
			});
			player.setSelected(interactive);
			listeners.add(player);
			this.coverUntilDrawn(card, player.video, preview.resource.query, listeners);
			if (drawn) {
				whenBaseHalfMediaDrawn(player.video, listeners, drawn);
			}
			if (card) {
				this.mediaVideoPlayers.set(card, player);
				listeners.add(toDisposable(() => {
					if (this.mediaVideoPlayers.get(card) === player) {
						this.mediaVideoPlayers.delete(card);
					}
				}));
			}
			return;
		}
		this.renderMediaFallback(container, preview.text, preview.mediaKind);
	}

	/**
	 * A copy of the picture that a card element shows, for the card of the same
	 * path that replaces it with another version of the file: its own picture,
	 * or the one it still shows of the card it replaced. Nothing for a card
	 * without one, nor for the same version, whose picture the window has.
	 */
	private pictureCoverOf(previous: HTMLElement | undefined, version: string): HTMLCanvasElement | undefined {
		if (!previous) {
			return undefined;
		}
		const held = this.pictureCovers.get(previous);
		if (!held) {
			const shown = this.cardPictures.get(previous);
			return shown && shown.version !== version ? baseHalfPictureCover(shown.picture) : undefined;
		}
		// The element that holds it stays on screen until this one is mounted: this one draws a copy.
		const copy = held.ownerDocument.createElement('canvas');
		copy.className = held.className;
		copy.setAttribute('aria-hidden', 'true');
		copy.width = held.width;
		copy.height = held.height;
		copy.getContext('2d')?.drawImage(held, 0, 0);
		return copy;
	}

	/** Shows the picture of the card element that `card` replaced over `picture`, of the file at `version`, until `picture` can be drawn. */
	private coverUntilDrawn(card: HTMLElement | undefined, picture: HTMLImageElement | HTMLVideoElement, version: string, listeners: DisposableStore): void {
		if (card) {
			this.cardPictures.set(card, { picture, version });
		}
		const cover = card && this.pictureCovers.get(card);
		if (!card || !cover) {
			return;
		}
		this.pictureCovers.delete(card);
		// Over the picture, under the player's controls.
		picture.after(cover);
		listeners.add(toDisposable(() => cover.remove()));
		whenBaseHalfMediaDrawn(picture, listeners, () => cover.remove());
	}

	/**
	 * The face of the card of a PDF or a book: its cover, or the grey face
	 * while the cover is hidden (PDFs and books, "The card"). `card` is the
	 * card element, whose cover toggle changes the face in place.
	 */
	private renderDocumentPreview(
		container: HTMLElement,
		item: IBaseHalfCanvasItem,
		preview: Extract<BaseHalfCanvasCardPreview, { readonly kind: 'media' }>,
		listeners: DisposableStore,
		card: HTMLElement
	): void {
		container.classList.add(`media-${preview.mediaKind}`);
		const face = listeners.add(renderBaseHalfCanvasCardDocument(container, {
			resource: item.stat.resource,
			version: baseHalfDocumentVersion(item.stat),
			coverShown: !this.view.renderedHiddenCovers.has(item.path),
			coverService: this.view.documentCoverService,
			renderGlyph: glyph => this.renderGlyph(glyph, preview.mediaKind, 'var(--bh-card-text-tertiary)', 24)
		}));
		this.documentFaces.set(card, face);
		listeners.add(toDisposable(() => {
			if (this.documentFaces.get(card) === face) {
				this.documentFaces.delete(card);
			}
		}));
	}

	/**
	 * The face of the card of a world: the picture of the built world, or the
	 * grey face with what is to say of it (worlds, "The card"). A card that was
	 * kept while its file changed draws the version it was told last.
	 */
	private renderWorldPreview(container: HTMLElement, item: IBaseHalfCanvasItem, listeners: DisposableStore, card: HTMLElement): void {
		const kept = this.worldFaces.get(card) ?? { version: worldVersion(item), face: undefined };
		const face = kept.face = listeners.add(renderBaseHalfCanvasCardWorld(container, {
			resource: item.stat.resource,
			version: kept.version,
			pictureService: this.view.worldPictureService,
			renderGlyph: glyph => this.renderGlyph(glyph, 'world', 'var(--bh-card-text-tertiary)', 24)
		}));
		this.worldFaces.set(card, kept);
		const address = item.stat.resource.toString();
		let drawn = this.drawnWorldFaces.get(address);
		if (!drawn) {
			drawn = new Set();
			this.drawnWorldFaces.set(address, drawn);
		}
		drawn.add(face);
		listeners.add(toDisposable(() => {
			if (kept.face === face) {
				kept.face = undefined;
			}
			drawn.delete(face);
			if (drawn.size === 0 && this.drawnWorldFaces.get(address) === drawn) {
				this.drawnWorldFaces.delete(address);
			}
		}));
	}

	/**
	 * The face of the card of a board: the picture of the board, or the grey
	 * face with what is to say of it (boards, "The card"). A card that was
	 * kept while its file changed draws the version it was told last.
	 */
	private renderBoardPreview(container: HTMLElement, item: IBaseHalfCanvasItem, listeners: DisposableStore, card: HTMLElement): void {
		const kept = this.boardFaces.get(card) ?? { version: boardVersion(item), face: undefined };
		const face = kept.face = listeners.add(renderBaseHalfCanvasCardBoard(container, {
			resource: item.stat.resource,
			version: kept.version,
			pictureService: this.view.boardPictureService,
			renderGlyph: glyph => this.renderGlyph(glyph, 'board', 'var(--bh-card-text-tertiary)', 24)
		}));
		this.boardFaces.set(card, kept);
		const address = item.stat.resource.toString();
		let drawn = this.drawnBoardFaces.get(address);
		if (!drawn) {
			drawn = new Set();
			this.drawnBoardFaces.set(address, drawn);
		}
		drawn.add(face);
		listeners.add(toDisposable(() => {
			if (kept.face === face) {
				kept.face = undefined;
			}
			drawn.delete(face);
			if (drawn.size === 0 && this.drawnBoardFaces.get(address) === drawn) {
				this.drawnBoardFaces.delete(address);
			}
		}));
	}

	/**
	 * A file that a board shares sizes with changed (worlds, "Sizes that
	 * files share"): the cards of the board ask for its picture again and
	 * show the one they have until it is made, as after a change of the
	 * board file itself.
	 */
	refreshBoardFaces(board: URI): void {
		for (const face of this.drawnBoardFaces.get(board.toString()) ?? []) {
			face.refresh();
		}
	}

	/**
	 * A board card is kept while its file changes: its face is told the file's
	 * version now, and shows the picture it has until the new one is made.
	 * Whether the card element has drawn a board, and so can be kept.
	 */
	updateBoardFace(card: HTMLElement, item: IBaseHalfCanvasItem): boolean {
		const kept = this.boardFaces.get(card);
		if (!kept) {
			return false;
		}
		kept.version = boardVersion(item);
		kept.face?.setVersion(kept.version);
		return true;
	}

	/**
	 * A file that a world uses changed (worlds, "Objects from other files"):
	 * the cards of the world ask for its picture again and show the one they
	 * have until it is made, as after a change of the world file itself.
	 */
	refreshWorldFaces(world: URI): void {
		for (const face of this.drawnWorldFaces.get(world.toString()) ?? []) {
			face.refresh();
		}
	}

	/**
	 * A world card is kept while its file changes: its face is told the file's
	 * version now, and shows the picture it has until the new one is made.
	 * Whether the card element has drawn a world, and so can be kept.
	 */
	updateWorldFace(card: HTMLElement, item: IBaseHalfCanvasItem): boolean {
		const kept = this.worldFaces.get(card);
		if (!kept) {
			return false;
		}
		kept.version = worldVersion(item);
		kept.face?.setVersion(kept.version);
		return true;
	}

	/**
	 * The button at the right end of the caption of a PDF's or a book's card
	 * that hides or shows its cover (PDFs and books, "Hiding and showing the
	 * cover"). A click changes the card's face in place and keeps the choice in
	 * the card's `appearance.yaml`; the selection does not change.
	 */
	private renderCoverToggle(container: HTMLElement, item: IBaseHalfCanvasItem, card: HTMLElement, displayName: string, listeners: DisposableStore): void {
		const button = append(container, $('button.basehalf-canvas-card-cover-toggle')) as HTMLButtonElement;
		button.classList.add('nodrag', 'nopan', 'nowheel');
		button.type = 'button';
		const paint = () => {
			const shown = !this.view.renderedHiddenCovers.has(item.path);
			clearNode(button);
			this.renderGlyph(button, shown ? 'coverShown' : 'coverHidden', 'var(--bh-card-text-tertiary)', 15);
			setBaseHalfHover(button, shown ? localize('basehalf.canvas.cover.hide', "Hide Cover") : localize('basehalf.canvas.cover.show', "Show Cover"));
			button.setAttribute('aria-label', shown
				? localize('basehalf.canvas.cover.hideAria', "Hide the cover of {0}", displayName)
				: localize('basehalf.canvas.cover.showAria', "Show the cover of {0}", displayName));
			button.setAttribute('aria-pressed', String(shown));
			button.classList.toggle('hidden-cover', !shown);
		};
		paint();
		this.coverToggles.set(card, paint);
		listeners.add(toDisposable(() => {
			if (this.coverToggles.get(card) === paint) {
				this.coverToggles.delete(card);
			}
		}));
		// The button takes no part in moving or selecting the card.
		listeners.add(this.view.addDisposableListener(button, 'pointerdown', event => event.stopPropagation()));
		listeners.add(this.view.addDisposableListener(button, 'dblclick', event => {
			event.preventDefault();
			event.stopPropagation();
		}));
		listeners.add(this.view.addDisposableListener(button, 'click', event => {
			event.preventDefault();
			event.stopPropagation();
			void this.toggleCover(item, card);
		}));
	}

	private async toggleCover(item: IBaseHalfCanvasItem, card: HTMLElement): Promise<void> {
		const folder = this.view.getCurrentFolder();
		if (!folder) {
			return;
		}
		this.view.markCanvasUserInteraction();
		const hidden = !this.view.renderedHiddenCovers.has(item.path);
		this.setCoverHidden(item.path, card, hidden);
		try {
			await this.view.appearanceWrites.run(item.path, () => this.view.canvasAppearanceService.setCover(folder.workspaceFolder, item.path, hidden ? 'hidden' : 'shown'));
		} catch (error) {
			this.view.logService.warn(`[BaseHalf] the cover of ${item.path} could not be ${hidden ? 'hidden' : 'shown'}`, error);
			this.setCoverHidden(item.path, card, !hidden);
			this.view.queueCanvasWarning(hidden
				? localize('basehalf.canvas.cover.hideFailed', "BaseHalf could not hide the cover of {0}.", cardDisplayName(item))
				: localize('basehalf.canvas.cover.showFailed', "BaseHalf could not show the cover of {0}.", cardDisplayName(item)));
			this.view.requestRender();
		}
	}

	/** Shows or hides a card's cover in place, and keeps the card's element for the next drawing. */
	private setCoverHidden(path: string, card: HTMLElement, hidden: boolean): void {
		const next = new Set(this.view.renderedHiddenCovers);
		if (hidden) {
			next.add(path);
		} else {
			next.delete(path);
		}
		this.view.renderedHiddenCovers = next;
		this.documentFaces.get(card)?.setCoverShown(!hidden);
		this.coverToggles.get(card)?.();
		const cached = this.view.renderedCardsByPath.get(path);
		if (cached?.element === card) {
			this.view.renderedCardsByPath.set(path, { ...cached, visualKey: this.view.renderer.cardVisualKey(cached.item) });
		}
	}

	private renderMediaFallback(container: HTMLElement, label: string, kind: 'image' | 'video' | 'audio' | 'pdf' | 'book', reload?: () => void): void {
		// eslint-disable-next-line no-restricted-syntax
		if (container.querySelector('.basehalf-canvas-card-media-fallback')) {
			return;
		}
		const fallback = append(container, $('.basehalf-canvas-card-media-fallback'));
		const glyph = append(fallback, $('.basehalf-canvas-card-media-fallback-glyph'));
		this.renderGlyph(glyph, kind, 'var(--bh-card-text-tertiary)', 24);
		const text = append(fallback, $('span.basehalf-canvas-card-media-fallback-label'));
		text.textContent = reload ? 'Preview unavailable' : label;
		if (reload) {
			const button = append(fallback, $('button.basehalf-canvas-card-media-reload')) as HTMLButtonElement;
			button.type = 'button';
			button.textContent = 'Reload preview';
			button.setAttribute('aria-label', `Reload preview for ${label}`);
			button.addEventListener('pointerdown', event => event.stopPropagation());
			button.addEventListener('click', event => {
				event.preventDefault();
				event.stopPropagation();
				reload();
			}, { once: true });
		}
	}

	private renderFolderPreview(container: HTMLElement, preview: Extract<BaseHalfCanvasCardPreview, { readonly kind: 'folder' }>, description: string | undefined, card: HTMLElement): void {
		if (preview.total === 0) {
			const empty = append(container, $('span.basehalf-canvas-folder-empty'));
			empty.textContent = 'Empty folder';
		} else {
			const list = append(container, $('.basehalf-canvas-folder-preview-list'));
			const rows = new Map<string, { readonly row: HTMLElement; readonly isFolder: boolean }>();
			for (const child of preview.items) {
				const row = append(list, $('.basehalf-canvas-folder-preview-row'));
				rows.set(child.name, { row, isFolder: child.kind === 'folder' });
				const glyph = append(row, $('.basehalf-canvas-folder-preview-glyph'));
				this.renderGlyph(glyph, badgeType(child.name, child.kind === 'folder'), child.kind === 'folder' ? 'var(--bh-card-folder-glyph)' : 'var(--bh-card-text-tertiary)', 12);
				const label = append(row, $('.basehalf-canvas-folder-preview-label'));
				const name = baseHalfItemDisplayName(child.name, child.kind === 'folder');
				label.textContent = child.kind === 'folder' ? `${name}/` : name;
				label.classList.toggle('folder', child.kind === 'folder');
			}
			this.view.cardMarks.attachFolderRows(card, rows);
			const remaining = preview.total - preview.items.length;
			if (remaining > 0) {
				const more = append(list, $('.basehalf-canvas-folder-preview-more'));
				more.textContent = `+${remaining} more`;
			}
		}
		if (description) {
			const note = append(container, $('.basehalf-canvas-folder-note'));
			note.textContent = description;
		}
	}

	renderStaticMarkdownPreview(
		container: HTMLElement,
		item: IBaseHalfCanvasItem,
		text: string,
		listeners: DisposableStore,
		empty: BaseHalfCanvasNoteEmptyFace = 'hint'
	): void {
		this.renderStaticMarkdownSource(container, item.stat.resource, text, listeners, empty);
	}

	/**
	 * Draws the note `text` as its card shows it at rest. A note without text
	 * shows `empty`: the hint at rest, the title line for a note that is about
	 * to be edited, which is drawn as its editor shows it (note title, "From
	 * the card's first frame"), and nothing while its text is not read.
	 */
	renderStaticMarkdownSource(
		container: HTMLElement,
		resource: URI,
		text: string,
		listeners: DisposableStore,
		empty: BaseHalfCanvasNoteEmptyFace = 'hint'
	): void {
		const { body } = splitBaseHalfMarkdownFrontmatter(text);
		if (!body.trim()) {
			if (empty === 'titleLine') {
				const line = append(container, $('h1.basehalf-canvas-note-title-line'));
				line.dataset.placeholder = localize('basehalf.canvas.note.titleLine', "Title");
			} else if (empty === 'hint') {
				const hint = append(container, $('span.basehalf-canvas-note-empty'));
				hint.textContent = localize('basehalf.canvas.note.empty', "Double-click to edit");
			}
			return;
		}
		const rendering = renderBaseHalfCanvasNoteInParts(
			container,
			resource,
			text,
			href => this.openStaticMarkdownPreviewLink(resource, href)
		);
		if (rendering) {
			listeners.add(rendering);
		} else {
			appendCanvasNoteFullEditorLabel(container);
		}
	}

	/** The text of a note whose whole projection its card holds, if it holds one. */
	shownMarkdownPreview(path: string): string | undefined {
		const preview = this.view.renderedCardPreviewsByPath.get(path)?.preview;
		return preview?.kind === 'markdown' ? preview.text : undefined;
	}

	/** A click on a link of the note `note` on its card: what the link goes to (note formats, rule 53). */
	openStaticMarkdownPreviewLink(note: URI, href: string): void {
		void this.view.instantiationService.invokeFunction(accessor => openBaseHalfNoteLink(baseHalfNoteLinkServices(accessor), note, href));
	}

	/** Open a workspace-relative path in BaseHalf navigation — via the rendered
	 *  canvas item when it is on the current canvas, else straight from the URI
	 *  (a cross-folder reference target is still one click away). */
	openWorkspaceRelative(workspaceFolder: URI, relativePath: string): void {
		const rendered = this.view.renderedItemsByPath.get(relativePath);
		if (rendered?.generation?.draft) {
			// A draft has no file to open: its card is selected, where its panel is.
			this.view.selectionActions.selectCard(relativePath);
			return;
		}
		const resource = rendered?.stat.resource ?? (relativePath ? URI.joinPath(workspaceFolder, ...relativePath.split('/')) : workspaceFolder);
		void this.view.canvasNavigationService.openResource(resource, { source: 'api', pinned: true });
	}

	/** A folder card's coverage heat: how many of its DIRECT children carry a
	 *  human note. Rendered only once something is annotated — an untouched
	 *  folder stays clean. Direct children (this canvas's granularity), not a
	 *  recursive census, so rendering never walks the workspace. */
	private renderFolderCoverage(container: HTMLElement, item: IBaseHalfCanvasItem, preview: BaseHalfCanvasCardPreview | undefined): void {
		if (item.kind !== 'folder' || preview?.kind !== 'folder' || preview.total === 0) {
			return;
		}

		const childPrefix = `${item.path}/`;
		let noted = 0;
		for (const [path, badge] of this.view.renderedBadges) {
			if (badge.description && path.startsWith(childPrefix) && !path.slice(childPrefix.length).includes('/')) {
				noted++;
			}
		}
		if (noted === 0) {
			return;
		}

		const share = Math.min(1, noted / preview.total);
		const coverage = append(container, $('.basehalf-canvas-card-coverage'));
		coverage.setAttribute('role', 'img');
		coverage.setAttribute('aria-label', `${noted} of ${preview.total} annotated`);
		const fill = append(coverage, $('.basehalf-canvas-card-coverage-fill'));
		fill.style.width = `${Math.max(6, Math.round(share * 100))}%`;
	}
}

/** The version of a board file that its card shows the picture of. */
function boardVersion(item: IBaseHalfCanvasItem): string {
	return baseHalfBoardVersion({ mtime: item.stat.mtime ?? 0, size: item.stat.size ?? 0 });
}

/** The version of a world file that its card shows the picture of. */
function worldVersion(item: IBaseHalfCanvasItem): string {
	return baseHalfWorldVersion({ mtime: item.stat.mtime ?? 0, size: item.stat.size ?? 0 });
}

/** The name of a card without its extension, which names what is made from it: `shot.mp4` is `shot`. */
export function baseHalfCanvasCardBaseName(name: string): string {
	const dot = name.lastIndexOf('.');
	return dot > 0 ? name.slice(0, dot) : name;
}
