/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { getZoomFactor } from '../../../../../base/browser/browser.js';
import { getWindow } from '../../../../../base/browser/dom.js';
import { DisposableStore, IDisposable, toDisposable } from '../../../../../base/common/lifecycle.js';
import { URI } from '../../../../../base/common/uri.js';
import { localize } from '../../../../../nls.js';
import { UndoRedoElementType } from '../../../../../platform/undoRedo/common/undoRedo.js';
import { IBaseHalfCanvasBounds, IBaseHalfCanvasCard } from '../../common/basehalfCanvasModel.js';
import { IBaseHalfCanvasCardStateTransition, IBaseHalfCanvasEdgeStateTransition, IBaseHalfCanvasStateTransition } from '../../common/basehalfCanvasMirror.js';
import { IBaseHalfCanvasFolderState } from '../../../navigation/common/basehalfCanvasNavigation.js';
import { BaseHalfCanvasViewportSource, baseHalfOpenCanvasViewport, IBaseHalfCanvasViewport } from '../../common/basehalfCanvasViewportState.js';
import { baseHalfUserFacingErrorMessage } from '../../../workspace/common/basehalfPlainFailureReason.js';
import { BASEHALF_CANVAS_DEFAULT_ZOOM_MAX, BaseHalfSetting, normalizeBaseHalfCanvasZoom } from '../../../shell/common/basehalfConfiguration.js';
import { baseHalfCanvasDrawnZoom, baseHalfCanvasShownZoom, normalizeBaseHalfCanvasDrawnZoom } from '../basehalfCanvasWindowZoom.js';
import { BaseHalfCanvasSceneGeometryReason, IBaseHalfCanvasSceneGeometry, IBaseHalfCanvasSceneViewport } from '../../common/basehalfCanvasScene.js';
import { IBaseHalfCanvasMove, IBaseHalfCanvasMovedCard, IBaseHalfCanvasShownView, IBaseHalfCanvasViewScene } from '../basehalfCanvasExtensions.js';
import { IBaseHalfWorkspaceMutationLease } from '../../../workspace/common/basehalfWorkspaceMutation.js';
import type { BaseHalfCanvasWorkbenchContribution } from '../basehalfCanvasWorkbench.contribution.js';
import { baseHalfCanvasSceneEdgeId, IBaseHalfCanvasUndoNode, reverseCanvasStateTransition, roundCanvasPosition } from './basehalfCanvasViewShared.js';

/** How long a place the user gave a card waits for the move of that card's item before it is saved. */
const BASEHALF_CANVAS_MOVED_ITEMS_EDIT_HOLD_MS = 2000;

const BASEHALF_CANVAS_ZOOM_STEP = 0.1;

/** What has an undo of its own: a code editor, a field, an editable element, or an editor in a frame. */
const TEXT_EDITING_SELECTOR = '.monaco-editor, input, textarea, select, [contenteditable=""], [contenteditable="true"], iframe, webview';

function canvasStateTransitionChangesAnything(transition: IBaseHalfCanvasStateTransition): boolean {
	return (transition.cards ?? []).some(card => !canvasCardsEqual(card.expected, card.next))
		|| (transition.edges ?? []).some(edge => !canvasEdgesEqual(edge.expected, edge.next));
}

function canvasCardsEqual(left: IBaseHalfCanvasCardStateTransition['expected'], right: IBaseHalfCanvasCardStateTransition['next']): boolean {
	return left === right || !!left && !!right
		&& left.path === right.path
		&& left.kind === right.kind
		&& left.x === right.x
		&& left.y === right.y
		&& left.width === right.width
		&& left.height === right.height;
}

function canvasEdgesEqual(left: IBaseHalfCanvasEdgeStateTransition['expected'], right: IBaseHalfCanvasEdgeStateTransition['next']): boolean {
	return left === right || !!left && !!right
		&& left.from === right.from
		&& left.from_anchor === right.from_anchor
		&& left.to === right.to
		&& left.to_anchor === right.to_anchor;
}

function uniqueCanvasUndoNodes(nodes: readonly IBaseHalfCanvasUndoNode[]): readonly IBaseHalfCanvasUndoNode[] {
	const result = new Map<string, IBaseHalfCanvasUndoNode>();
	for (const node of nodes) {
		const existing = result.get(node.path);
		if (existing && existing.kind !== node.kind) {
			throw new Error(`Canvas node kind changed while preparing undo: ${node.path}`);
		}
		result.set(node.path, node);
	}
	return [...result.values()];
}


/**
 * Places, sizes, and the view: saving moved and resized cards as steps of
 * undo, putting cards back, zoom, fitting, and the viewport each folder keeps.
 *
 * A part of the canvas view (README.md in this folder): it keeps its own state,
 * and reaches the state the view shares and the other parts through `view`.
 */
export class BaseHalfCanvasGeometry {
	private restoredViewportSceneKey: string | undefined;
	/** Scene whose restore or automatic fit is driving the viewport: its scene
	 *  reports are not user changes and are persisted explicitly (or not at all). */
	private programmaticViewportSceneKey: string | undefined;
	/** The last automatic first fit that no user change has replaced yet. */
	private autoFramedViewport: { readonly sceneKey: string; readonly generation: number } | undefined;
	/** The zoom the features of the canvas were last told about. */
	private reportedCanvasZoom: number | undefined;

	constructor(private readonly view: BaseHalfCanvasWorkbenchContribution) { }

	/** Moves cards to new places and says what moved (IBaseHalfCanvasView.moveCards). */
	async moveCanvasCards(
		scene: IBaseHalfCanvasViewScene,
		places: readonly IBaseHalfCanvasSceneGeometry[],
		undoLabel: string,
		onUndoOrRedo?: (undone: boolean) => void,
		forgetLineSides = false
	): Promise<IBaseHalfCanvasMove> {
		const committed = await this.commitCanvasGeometry(scene.key, scene.structuralEpoch, places, undoLabel, onUndoOrRedo, true, forgetLineSides);
		const cards: IBaseHalfCanvasMovedCard[] = [];
		for (const card of committed?.transition.cards ?? []) {
			if (card.expected && card.next && (card.expected.x !== card.next.x || card.expected.y !== card.next.y)) {
				cards.push({ path: card.path, before: card.expected, after: card.next });
			}
		}
		return {
			cards,
			lineSides: (committed?.transition.edges ?? []).flatMap(edge => edge.expected ? [edge.expected] : []),
			ownSizesMark: committed?.ownSizesMark ?? this.view.canvasMirrorService.ownSizesMark
		};
	}

	/**
	 * The scene's lines after the layout forgot or took back remembered sides,
	 * drawn at once: the drawing that reads the layout derives the same.
	 */
	private showRememberedLineSides(changed: readonly IBaseHalfCanvasEdgeStateTransition[]): void {
		if (changed.length === 0) {
			return;
		}
		const nextOf = new Map(changed.map(edge => [baseHalfCanvasSceneEdgeId(edge.from, edge.to), edge.next]));
		this.view.renderedLayoutEdges = [
			...this.view.renderedLayoutEdges.filter(row => !nextOf.has(baseHalfCanvasSceneEdgeId(row.from, row.to))),
			...changed.flatMap(edge => edge.next ? [edge.next] : [])
		];
		this.view.renderedSceneEdges = Object.freeze(this.view.renderedSceneEdges.map(edge => {
			if (!nextOf.has(edge.id)) {
				return edge;
			}
			const next = nextOf.get(edge.id);
			const { remembered: _remembered, ...rest } = edge;
			return next ? { ...rest, remembered: { from_anchor: next.from_anchor, to_anchor: next.to_anchor } } : rest;
		}));
	}

	isCanvasUndoRedoActive(): boolean {
		const active = this.view.root.ownerDocument.activeElement;
		if (!this.view.canvasNavigationService.isSurfaceActive || !active || !this.view.root.contains(active)) {
			return false;
		}
		// While Card Detail is open, its steps and the canvas's are one history:
		// they are undone unless the keyboard is in an editor of text, whose own
		// undo goes first (exact undo, "Undo while Card Detail is open"). The page
		// of the reader of a PDF or a book is none, unless one of its fields, such
		// as a comment note, has the keyboard (comments, rule 26).
		if (!this.view.canvasNavigationService.state.cardDetail) {
			return true;
		}
		const textEditor = active.closest(TEXT_EDITING_SELECTOR);
		const reader = textEditor?.closest('.basehalf-reader-page');
		return !textEditor || (!!reader && !reader.classList.contains('text-focused'));
	}

	private pushCanvasUndoElement(
		label: string,
		folder: IBaseHalfCanvasFolderState,
		nodes: readonly IBaseHalfCanvasUndoNode[],
		apply: (reverse: boolean, lease: IBaseHalfWorkspaceMutationLease) => Promise<void>
	): void {
		const uniqueNodes = uniqueCanvasUndoNodes(nodes);
		const stampPaths = [...new Set([folder.relativePath, ...uniqueNodes.map(node => node.path)])];
		const stamps = stampPaths.map(path => this.view.workspaceMutationCoordinator.captureResource(folder.workspaceFolder, path));
		// A move or a resize changes the layout alone, so its step is no part of
		// the undo of a card's own file. There an editor of the card's text would
		// reach it and ask whether to undo it (canvas card resize, "While a Note
		// is edited"). The stamps refuse the step once a card's file has moved.
		const resources = [this.view.canvasMirrorService.canvasResource(folder)];
		const run = async (reverse: boolean): Promise<void> => {
			await this.view.workspaceMutationCoordinator.runResourceMutation(folder.workspaceFolder, stamps, lease => apply(reverse, lease));
			this.view.renderer.scheduleBackgroundRender();
		};
		this.view.undoRedoService.pushElement({
			type: UndoRedoElementType.Workspace,
			resources,
			label,
			code: 'basehalf.canvas.mutation',
			undo: () => run(true),
			redo: () => run(false)
		}, undefined, this.view.canvasUndoRedoSource);
	}

	/**
	 * Makes a change of the layout that was just written one step of undo. Its
	 * undo also takes back the sizes that cards took by themselves since the
	 * step (canvas card placement, "An undo takes such a size back").
	 */
	private pushCanvasGeometryStep(
		label: string,
		folder: IBaseHalfCanvasFolderState,
		nodes: readonly IBaseHalfCanvasUndoNode[],
		transition: IBaseHalfCanvasStateTransition,
		ownSizesMark: number,
		didApplyUndoOrRedo?: (reverse: boolean) => void
	): void {
		let doneAt = ownSizesMark;
		this.pushCanvasUndoElement(label, folder, nodes, async (reverse, lease) => {
			await this.view.resolveLiveWorkspaceNodes(folder.workspaceFolder, nodes);
			await this.view.canvasMirrorService.transitionCanvasState(folder, reverseCanvasStateTransition(transition, reverse), lease, reverse ? { takeBackOwnSizesSince: doneAt } : undefined);
			doneAt = this.view.canvasMirrorService.ownSizesMark;
			didApplyUndoOrRedo?.(reverse);
		});
	}

	async commitSceneGeometry(sceneKey: string, structuralEpoch: number, requested: readonly IBaseHalfCanvasSceneGeometry[], reason?: BaseHalfCanvasSceneGeometryReason): Promise<void> {
		await this.commitCanvasGeometry(sceneKey, structuralEpoch, requested, reason === 'arrange'
			? localize('basehalf.canvas.arrange.undo', "Arrange canvas cards")
			: localize('basehalf.canvas.geometry.undo', "Move or resize canvas cards"));
	}

	/**
	 * Saves the places and sizes of cards in one change of the layout and one
	 * step of undo, and gives the scene the result. Returns what changed, and
	 * the mark after which a size a card takes by itself came from it.
	 *
	 * With `placesOnly` the sizes in the layout stay as they are, and the change
	 * holds only the cards whose place is new. The caller then need not know
	 * what the layout holds: what the canvas draws can be a moment behind it,
	 * for example right after an undo.
	 */
	private async commitCanvasGeometry(
		sceneKey: string,
		structuralEpoch: number,
		requested: readonly IBaseHalfCanvasSceneGeometry[],
		undoLabel: string,
		didApplyUndoOrRedo?: (reverse: boolean) => void,
		placesOnly = false,
		forgetLineSides = false
	): Promise<{ readonly transition: IBaseHalfCanvasStateTransition; readonly ownSizesMark: number } | undefined> {
		if (requested.length === 0) {
			return undefined;
		}
		const queuedFolder = this.view.folderForSceneMutation(sceneKey);
		// A card that is dragged while its item is being found at a new path is
		// saved under that path, once the item's card information is there. No
		// other card waits.
		if (requested.some(geometry => this.view.movedItemsService.isMoving(queuedFolder.workspaceFolder, geometry.path))) {
			await this.view.movedItemsService.whenSettled(queuedFolder.workspaceFolder, BASEHALF_CANVAS_MOVED_ITEMS_EDIT_HOLD_MS, queuedFolder.relativePath);
		}
		const geometries = requested.map(geometry => {
			const path = this.view.movedItemsService.resolveMovedPath(queuedFolder.workspaceFolder, geometry.path);
			return path === undefined ? geometry : { ...geometry, path };
		});
		let committedTransition: IBaseHalfCanvasStateTransition | undefined;
		let ownSizesMark = 0;
		let nodes = geometries.map(geometry => ({ path: geometry.path, kind: geometry.kind }));
		try {
			await this.view.workspaceMutationCoordinator.runSceneMutation(
				queuedFolder.workspaceFolder,
				this.view.sceneMutationStamp(queuedFolder, structuralEpoch),
				async lease => {
					const folder = this.view.folderForSceneMutation(sceneKey);
					await this.view.resolveLiveCanvasNodes(sceneKey, folder, geometries);
					// A change by the user writes the layout, and the places that wait are
					// saved with it: first, so that undo of this change puts the card back
					// at the place BaseHalf chose for it.
					await this.view.chosenCanvasPlaces.saveWithUserChange(folder, lease);
					const current = await this.view.canvasMirrorService.readCanvas(folder);
					const cards: IBaseHalfCanvasCardStateTransition[] = geometries.map(geometry => {
						const expected = current?.cards.find(card => card.path === geometry.path) ?? null;
						const width = placesOnly && expected ? expected.width : geometry.width;
						const height = placesOnly && expected ? expected.height : geometry.height;
						// A gesture that ends where it began changed nothing: a place
						// BaseHalf chose stays one BaseHalf chose.
						const unchanged = expected !== null && expected.kind === geometry.kind
							&& expected.x === geometry.x && expected.y === geometry.y
							&& expected.width === width && expected.height === height;
						return {
							path: geometry.path,
							expected,
							next: unchanged ? expected : {
								path: geometry.path,
								kind: geometry.kind,
								x: geometry.x,
								y: geometry.y,
								width,
								height
							}
						};
					});
					// A card whose row stays as it is takes no part in the change: undo
					// would otherwise refuse once such a card is moved afterwards.
					// A tidy lets every line take its sides from the new places: the
					// rows of remembered sides between these cards go with the same
					// change, and come back with its undo (the line of a connection).
					const moving = new Set(geometries.map(geometry => geometry.path));
					const edges: IBaseHalfCanvasEdgeStateTransition[] = forgetLineSides
						? (current?.edges ?? []).filter(row => moving.has(row.from) && moving.has(row.to)).map(row => ({ from: row.from, to: row.to, expected: row, next: null }))
						: [];
					committedTransition = { cards: placesOnly ? cards.filter(card => card.next !== card.expected) : cards, ...(edges.length > 0 ? { edges } : {}) };
					await this.view.canvasMirrorService.transitionCanvasState(folder, committedTransition, lease);
					ownSizesMark = this.view.canvasMirrorService.ownSizesMark;
					// Over a layout that could not be read in full they could not be saved
					// before. This write made it readable.
					await this.view.chosenCanvasPlaces.saveWithUserChange(folder, lease);
				},
				// A change elsewhere, also of another card of this canvas, leaves the
				// gesture as it was (canvas card interaction continuity).
				this.view.sceneStampPaths(queuedFolder, requested.map(geometry => geometry.path))
			);
		} catch (error) {
			// The scene returns the cards to their saved positions; say why.
			// A storage error's own text names system error codes and files
			// under `.bh/`: the user gets the reason in plain words.
			throw new Error(localize('basehalf.canvas.geometry.saveFailed', "Couldn't save the card position: {0}", baseHalfUserFacingErrorMessage(error)), { cause: error });
		}
		if (committedTransition) {
			this.supersedeCanvasReadsBeforeGeometryCommit();
		}
		if (placesOnly && committedTransition) {
			const changed = new Set((committedTransition as IBaseHalfCanvasStateTransition).cards?.map(card => card.path));
			nodes = nodes.filter(node => changed.has(node.path));
		}
		if (committedTransition && canvasStateTransitionChangesAnything(committedTransition)) {
			this.pushCanvasGeometryStep(undoLabel, queuedFolder, nodes, committedTransition, ownSizesMark, didApplyUndoOrRedo);
		}
		if (this.view.isCurrentSceneKey(sceneKey) && this.view.renderedSceneStructuralEpoch === structuralEpoch) {
			// With `placesOnly` the scene gets the rows that were written, which
			// keep the sizes of the layout.
			const committedRows = placesOnly ? (committedTransition as IBaseHalfCanvasStateTransition | undefined)?.cards?.flatMap(card => card.next ? [card.next] : []) : undefined;
			const geometryByPath = new Map<string, Pick<IBaseHalfCanvasSceneGeometry, 'x' | 'y' | 'width' | 'height'>>((committedRows ?? geometries).map(geometry => [geometry.path, geometry]));
			this.showRememberedLineSides((committedTransition as IBaseHalfCanvasStateTransition | undefined)?.edges ?? []);
			this.view.renderedSceneCards = Object.freeze(this.view.renderedSceneCards.map(card => {
				const geometry = geometryByPath.get(card.path);
				return geometry ? { ...card, x: geometry.x, y: geometry.y, width: geometry.width, height: geometry.height } : card;
			}));
			this.view.canvasScene.update({
				key: sceneKey,
				structuralEpoch,
				revision: this.view.renderSeq,
				cards: this.view.renderedSceneCards,
				edges: this.view.renderedSceneEdges
			});
		}
		// React Flow already owns the optimistic live geometry. Rebuilding every
		// card here used to replace hydrated contents with "Loading preview…"
		// until asynchronous file reads completed. The mirror file event still
		// provides canonical reconciliation, now with unchanged previews cached.
		return committedTransition && { transition: committedTransition, ownSizesMark };
	}

	/**
	 * A render or layout reconciliation still in flight may have read
	 * canvas.yaml before a geometry commit wrote it. Resolving after the
	 * commit's scene update, it would publish the old geometry and snap the
	 * moved or resized cards back until the next reconciliation. Supersede
	 * both: an in-flight reconciliation is dropped (the commit's own
	 * canvas.yaml change schedules a fresh one), and an in-flight render is
	 * replaced by a new render that reads the committed file.
	 */
	private supersedeCanvasReadsBeforeGeometryCommit(): void {
		this.view.canvasLayoutReconcileGeneration++;
		if (this.view.rendersInFlight > 0) {
			this.view.renderSeq++;
			this.view.requestRender();
		}
	}

	onSceneViewport(sceneKey: string, viewport: IBaseHalfCanvasSceneViewport, final: boolean): void {
		if (!this.view.isCurrentSceneKey(sceneKey)) {
			return;
		}
		this.view.canvasZoom = viewport.zoom;
		this.updateCanvasZoomChrome();
		if (final) {
			this.view.previews.scheduleOverscanCardPreviews(viewport);
			const folder = this.view.getCurrentFolder();
			if (folder && this.programmaticViewportSceneKey !== sceneKey) {
				this.scheduleViewportPersist(200, 'user', { folder, viewport });
			}
		}
	}

	/** The part of the canvas that the window shows, in canvas coordinates. */
	visibleCanvasBounds(): IBaseHalfCanvasBounds {
		const surface = this.view.surface.getBoundingClientRect();
		const start = this.view.canvasScene.screenToCanvasPosition(surface.left, surface.top);
		const end = this.view.canvasScene.screenToCanvasPosition(surface.right, surface.bottom);
		return { x: start.x, y: start.y, width: Math.max(0, end.x - start.x), height: Math.max(0, end.y - start.y) };
	}

	/**
	 * Puts the cards of a move back at the places they had, also a card that
	 * was moved again since, as one change of the layout and one step of undo.
	 * The sizes that cards took by themselves since the move go back with them,
	 * and a place that BaseHalf had chosen is again a chosen row
	 * (IBaseHalfCanvasView.restoreCardPlaces).
	 */
	async restoreCanvasCardPlaces(sceneKey: string, move: IBaseHalfCanvasMove, undoLabel: string): Promise<void> {
		const folder = this.view.getCurrentFolder();
		if (!folder || this.view.sceneKey(folder) !== sceneKey) {
			return;
		}
		const structuralEpoch = this.view.renderedSceneStructuralEpoch;
		const shown = new Set(this.view.renderedSceneCards.map(card => card.path));
		const previous = new Map(move.cards.map(card => [card.path, card.before]));
		let reverted: IBaseHalfCanvasStateTransition | undefined;
		let ownSizesMark = 0;
		await this.view.workspaceMutationCoordinator.runSceneMutation(
			folder.workspaceFolder,
			this.view.sceneMutationStamp(folder, structuralEpoch),
			async lease => {
				await this.view.chosenCanvasPlaces.saveWithUserChange(folder, lease);
				const current = await this.view.canvasMirrorService.readCanvas(folder);
				const now = new Map((current?.cards ?? []).map(card => [card.path, card]));
				const cards: IBaseHalfCanvasCardStateTransition[] = [];
				for (const row of this.view.canvasMirrorService.withoutOwnSizes(folder, current?.cards ?? [], move.ownSizesMark)) {
					const before = shown.has(row.path) ? previous.get(row.path) : undefined;
					// The row is again what it was: a place that BaseHalf had
					// chosen is again a chosen row.
					const next: IBaseHalfCanvasCard = before
						? { path: row.path, kind: row.kind, x: before.x, y: before.y, width: row.width, height: row.height, ...(before.auto ? { auto: true as const } : {}) }
						: row;
					const expected = now.get(row.path)!;
					if (!canvasCardsEqual(expected, next) || expected.auto !== next.auto) {
						cards.push({ path: row.path, expected, next });
					}
				}
				// The sides the layout remembered go back too, for the pairs whose
				// cards are both still shown, also over sides drawn since.
				const edges: IBaseHalfCanvasEdgeStateTransition[] = [];
				for (const row of move.lineSides) {
					const now = current?.edges.find(edge => edge.from === row.from && edge.to === row.to) ?? null;
					if (shown.has(row.from) && shown.has(row.to) && !(now && now.from_anchor === row.from_anchor && now.to_anchor === row.to_anchor)) {
						edges.push({ from: row.from, to: row.to, expected: now, next: row });
					}
				}
				if (cards.length > 0 || edges.length > 0) {
					reverted = { cards, ...(edges.length > 0 ? { edges } : {}) };
					await this.view.canvasMirrorService.transitionCanvasState(folder, reverted, lease);
					ownSizesMark = this.view.canvasMirrorService.ownSizesMark;
				}
			},
			this.view.sceneStampPaths(folder, [...previous.keys()])
		);
		const transition = reverted;
		if (transition?.cards) {
			const rows = new Map(transition.cards.map(card => [card.path, card.next!]));
			const nodes = [...rows.values()].map(row => ({ path: row.path, kind: row.kind }));
			this.supersedeCanvasReadsBeforeGeometryCommit();
			this.pushCanvasGeometryStep(undoLabel, folder, nodes, transition, ownSizesMark);
			if (this.view.isCurrentSceneKey(sceneKey) && this.view.renderedSceneStructuralEpoch === structuralEpoch) {
				this.view.renderedSceneCards = Object.freeze(this.view.renderedSceneCards.map(card => {
					const row = rows.get(card.path);
					return row ? { ...card, x: row.x, y: row.y, width: row.width, height: row.height } : card;
				}));
				this.showRememberedLineSides(transition.edges ?? []);
				this.view.canvasScene.update({
					key: sceneKey,
					structuralEpoch,
					revision: this.view.renderSeq,
					cards: this.view.renderedSceneCards,
					edges: this.view.renderedSceneEdges
				});
			}
		}
	}

	/** What the canvas shows, as a feature keeps it (IBaseHalfCanvasView.getViewport): the point at its middle and the canvas's zoom. */
	shownCanvasView(): IBaseHalfCanvasShownView {
		const { x, y, zoom } = this.view.canvasScene.getViewport();
		const drawn = zoom > 0 ? zoom : 1;
		return { x: (this.view.cards.clientWidth / 2 - x) / drawn, y: (this.view.cards.clientHeight / 2 - y) / drawn, zoom: this.shownZoom(drawn) };
	}

	/** Shows the canvas of the scene at a view the user had, and saves it as theirs (IBaseHalfCanvasView.setViewport). */
	async showCanvasViewport(sceneKey: string, view: IBaseHalfCanvasShownView): Promise<void> {
		const folder = this.view.getCurrentFolder();
		if (!folder || this.view.sceneKey(folder) !== sceneKey) {
			return;
		}
		this.view.viewportRestoreGeneration++;
		await this.view.canvasScene.setViewportCenter(view.x, view.y, this.drawnZoomOf(view.zoom));
		if (this.view.isCurrentSceneKey(sceneKey)) {
			this.scheduleViewportPersist(0, 'user', { folder, viewport: this.view.canvasScene.getViewport() });
		}
	}

	/**
	 * Shows the zoom on the canvas, whose sizes in screen pixels follow it, and
	 * tells the features of the canvas when it changed.
	 */
	updateCanvasZoomChrome(): void {
		const zoom = this.normalizeDrawnZoom(this.view.canvasZoom);
		this.view.canvasZoom = zoom;
		// The zoom the cards are drawn at, in the window's pixels: what the stylesheets size by.
		this.view.root.style.setProperty('--basehalf-canvas-zoom', String(zoom));
		this.view.root.dataset.zoom = String(zoom);
		if (zoom !== this.reportedCanvasZoom) {
			this.reportedCanvasZoom = zoom;
			this.view.onDidChangeZoomEmitter.fire(this.shownZoom());
		}
	}

	/**
	 * The canvas's zoom: the size of its cards on the screen, which the zoom control shows and the keys step (each part
	 * zooms by itself, rule 5). The scene draws at it divided by the window's zoom factor.
	 */
	shownZoom(drawnZoom = this.view.canvasZoom): number {
		return baseHalfCanvasShownZoom(drawnZoom, this.view.windowZoomFactor);
	}

	/** The zoom the scene draws at for a zoom of the canvas. */
	drawnZoomOf(shownZoom: number): number {
		return baseHalfCanvasDrawnZoom(shownZoom, this.view.windowZoomFactor);
	}

	private normalizeDrawnZoom(drawnZoom: number): number {
		return normalizeBaseHalfCanvasDrawnZoom(drawnZoom, this.view.windowZoomFactor);
	}

	/**
	 * Keeps the size of the cards on the screen when the window's zoom changes (each part zooms by itself, rule 6):
	 * the scene draws at a zoom that changes the other way, and what is at the canvas's top left corner stays there,
	 * as when the canvas's room changes for any other reason. The new zoom is applied in the frame that draws it,
	 * which the ratio of the screen's pixels and the canvas's size, measured anew, tell.
	 */
	followWindowZoom(): IDisposable {
		const store = new DisposableStore();
		const targetWindow = getWindow(this.view.root);
		const follow = () => this.applyWindowZoom(getZoomFactor(targetWindow));
		const resizes = new targetWindow.ResizeObserver(follow);
		resizes.observe(this.view.root);
		store.add(toDisposable(() => resizes.disconnect()));
		let pixels: MediaQueryList | undefined;
		const onPixels = () => {
			follow();
			watchPixels();
		};
		const watchPixels = () => {
			pixels?.removeEventListener('change', onPixels);
			pixels = targetWindow.matchMedia(`(resolution: ${targetWindow.devicePixelRatio}dppx)`);
			pixels.addEventListener('change', onPixels);
		};
		watchPixels();
		store.add(toDisposable(() => pixels?.removeEventListener('change', onPixels)));
		follow();
		return store;
	}

	private applyWindowZoom(factor: number): void {
		const before = this.view.windowZoomFactor;
		if (!(factor > 0) || factor === before) {
			return;
		}
		const ratio = before / factor;
		this.view.windowZoomFactor = factor;
		this.view.canvasScene.setSettings({ windowZoomFactor: factor });
		this.view.canvasZoom = this.normalizeDrawnZoom(this.view.canvasZoom * ratio);
		this.updateCanvasZoomChrome();
		// The canvas's own move, not the user's: the folder keeps the view it had, whose zoom is the canvas's.
		const folder = this.view.getCurrentFolder();
		const sceneKey = folder ? this.view.sceneKey(folder) : undefined;
		this.programmaticViewportSceneKey = sceneKey;
		void this.view.canvasScene.scaleViewport(ratio).catch(error => this.view.logService.error(error)).finally(() => {
			if (this.programmaticViewportSceneKey === sceneKey) {
				this.programmaticViewportSceneKey = undefined;
			}
		});
	}

	zoomBy(direction: -1 | 1): void {
		this.setCanvasZoom(this.shownZoom() + direction * BASEHALF_CANVAS_ZOOM_STEP);
	}

	fitCanvasToScreen(): void {
		const folder = this.view.getCurrentFolder();
		if (!folder) {
			return;
		}
		this.view.viewportRestoreGeneration++;
		const sceneKey = this.view.sceneKey(folder);
		void this.view.canvasScene.fit(undefined, {
			padding: 0.12,
			maxZoom: this.drawnZoomOf(1)
		}).then(() => {
			if (this.view.isCurrentSceneKey(sceneKey)) {
				this.scheduleViewportPersist(0, 'user', { folder, viewport: this.view.canvasScene.getViewport() });
			}
		}).catch(error => this.view.logService.error(error));
	}

	/** Sets the canvas's zoom, as the zoom control and the keys give it. */
	setCanvasZoom(value: number): void {
		const nextZoom = this.drawnZoomOf(value);
		if (nextZoom === this.view.canvasZoom) {
			return;
		}
		this.view.viewportRestoreGeneration++;
		const folder = this.view.getCurrentFolder();
		const sceneKey = folder ? this.view.sceneKey(folder) : undefined;
		this.view.canvasZoom = nextZoom;
		this.updateCanvasZoomChrome();
		void this.view.canvasScene.setZoom(nextZoom).then(() => {
			if (folder && sceneKey && this.view.isCurrentSceneKey(sceneKey)) {
				this.scheduleViewportPersist(0, 'user', { folder, viewport: this.view.canvasScene.getViewport() });
			}
		}).catch(() => {
			if (sceneKey && this.view.isCurrentSceneKey(sceneKey) && this.view.canvasZoom === nextZoom) {
				this.view.canvasZoom = this.normalizeDrawnZoom(this.view.canvasScene.getViewport().zoom);
				this.updateCanvasZoomChrome();
			}
		});
	}

	/** Canvas-space center of the visible area, independent of window size.
	 *  Undefined while the canvas has no size: that center would be wrong. */
	private canvasViewportCenter(viewport: IBaseHalfCanvasSceneViewport): { x: number; y: number } | undefined {
		const width = this.view.root.clientWidth;
		const height = this.view.root.clientHeight;
		if (width <= 0 || height <= 0 || !(viewport.zoom > 0)) {
			return undefined;
		}
		return {
			x: roundCanvasPosition((width / 2 - viewport.x) / viewport.zoom),
			y: roundCanvasPosition((height / 2 - viewport.y) / viewport.zoom)
		};
	}

	scheduleViewportPersist(
		delay: number,
		source: BaseHalfCanvasViewportSource,
		context?: { readonly folder: IBaseHalfCanvasFolderState; readonly viewport: IBaseHalfCanvasSceneViewport }
	): void {
		const folder = context?.folder ?? this.view.getCurrentFolder();
		if (!folder) {
			return;
		}
		const viewport = context?.viewport ?? this.view.canvasScene.getViewport();
		const center = this.canvasViewportCenter(viewport);
		if (!center) {
			return;
		}
		if (source !== 'auto') {
			this.autoFramedViewport = undefined;
		}
		const sceneKey = this.view.sceneKey(folder);
		const structuralStamp = this.view.workspaceMutationCoordinator.capture(folder.workspaceFolder);
		// A folder keeps the canvas's zoom, so that it opens at the same size at another zoom of the window (each part zooms by itself, rule 8).
		const settled: IBaseHalfCanvasViewport = { x: center.x, y: center.y, zoom: this.shownZoom(viewport.zoom), source };
		this.view.viewportPersister.schedule(delay, {
			folder: folder.resource,
			viewport: settled,
			// A write whose scene is no longer current, or whose workspace saw a
			// structural change (its folder may have moved), is dropped: it
			// would recreate a key the move forgot.
			isCurrent: () => this.view.isCurrentSceneKey(sceneKey)
				&& this.view.workspaceMutationCoordinator.isStampCurrent(folder.workspaceFolder, structuralStamp)
		});
	}

	/**
	 * Restore the folder's stored viewport once per scene, or fit its content
	 * when none is stored. The first restore of a workspace folder waits
	 * (bounded) for the legacy viewport import so an imported viewport is not
	 * missed by a race with cleanup.
	 */
	restoreFolderViewport(folder: IBaseHalfCanvasFolderState): void {
		if (this.view.canvasNavigationService.state.cardDetail) {
			return;
		}

		const sceneKey = this.view.sceneKey(folder);
		if (this.restoredViewportSceneKey === sceneKey) {
			return;
		}

		this.restoredViewportSceneKey = sceneKey;
		const generation = this.view.viewportRestoreGeneration;
		void (async () => {
			const outcome = await baseHalfOpenCanvasViewport(this.view.viewportStateService, folder.resource, folder.workspaceFolder, {
				isCurrent: () => this.isViewportRestoreCurrent(sceneKey, generation),
				restore: stored => this.applyStoredViewport(sceneKey, stored),
				fit: () => this.frameFreshFolderView(folder, sceneKey),
				persistFit: () => {
					this.scheduleViewportPersist(0, 'auto', { folder, viewport: this.view.canvasScene.getViewport() });
					this.autoFramedViewport = { sceneKey, generation };
				}
			});
			if (outcome === 'stale'
				&& !this.view.disposed
				&& this.restoredViewportSceneKey === sceneKey
				&& this.view.isCurrentSceneKey(sceneKey)
				&& generation === this.view.viewportRestoreGeneration) {
				// Only Card Detail blocked it: retry on the next canvas render.
				this.restoredViewportSceneKey = undefined;
			}
		})().catch(error => this.view.logService.error(error));
	}

	private isViewportRestoreCurrent(sceneKey: string, generation: number): boolean {
		return !this.view.disposed
			&& this.view.isCurrentSceneKey(sceneKey)
			&& generation === this.view.viewportRestoreGeneration
			&& !this.view.canvasNavigationService.state.cardDetail;
	}

	private async applyStoredViewport(sceneKey: string, stored: IBaseHalfCanvasViewport): Promise<void> {
		const zoom = this.drawnZoomOf(normalizeBaseHalfCanvasZoom(stored.zoom));
		this.view.canvasZoom = zoom;
		this.updateCanvasZoomChrome();
		this.autoFramedViewport = undefined;
		this.programmaticViewportSceneKey = sceneKey;
		try {
			await this.view.canvasScene.setViewportCenter(stored.x, stored.y, zoom);
		} finally {
			if (this.programmaticViewportSceneKey === sceneKey) {
				this.programmaticViewportSceneKey = undefined;
			}
		}
	}

	private async frameFreshFolderView(folder: IBaseHalfCanvasFolderState, sceneKey: string): Promise<void> {
		const maxZoom = this.drawnZoomOf(Math.min(BASEHALF_CANVAS_DEFAULT_ZOOM_MAX, this.defaultCanvasZoom(folder)));
		this.programmaticViewportSceneKey = sceneKey;
		try {
			await this.view.canvasScene.fit(undefined, { maxZoom, padding: 0.12 });
		} finally {
			if (this.programmaticViewportSceneKey === sceneKey) {
				this.programmaticViewportSceneKey = undefined;
			}
		}
	}

	/** A legacy viewport imported after this scene's automatic first fit wins
	 *  over it, as long as the user has not changed the viewport since. */
	onDidImportViewports(folders: readonly URI[]): void {
		const auto = this.autoFramedViewport;
		const folder = this.view.getCurrentFolder();
		if (!auto || !folder || !this.isViewportRestoreCurrent(auto.sceneKey, auto.generation)) {
			return;
		}
		if (!folders.some(imported => this.view.uriIdentityService.extUri.isEqual(imported, folder.resource))) {
			return;
		}
		const stored = this.view.viewportStateService.get(folder.resource);
		if (stored?.source !== 'import') {
			return;
		}
		void this.applyStoredViewport(auto.sceneKey, stored).catch(error => this.view.logService.error(error));
	}

	defaultCanvasZoom(folder: IBaseHalfCanvasFolderState): number {
		return normalizeBaseHalfCanvasZoom(this.view.configurationService.getValue(BaseHalfSetting.CanvasDefaultZoom, { resource: folder.resource }));
	}
}
