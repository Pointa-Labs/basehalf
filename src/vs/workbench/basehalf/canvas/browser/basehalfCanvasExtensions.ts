/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { Event } from '../../../../base/common/event.js';
import { DisposableStore, IDisposable } from '../../../../base/common/lifecycle.js';
import { URI } from '../../../../base/common/uri.js';
import { BrandedService, IConstructorSignature } from '../../../../platform/instantiation/common/instantiation.js';
import { IBaseHalfCanvasFolderState } from '../../navigation/common/basehalfCanvasNavigation.js';
import { IBaseHalfAgentSelectionText } from '../../agentArea/common/basehalfAgentSelection.js';
import { BaseHalfCanvasCardPreview, IBaseHalfCanvasCodePreview } from '../common/basehalfCanvasCardPreview.js';
import { IBaseHalfCodePreviewPiece } from '../common/basehalfCanvasCodePreview.js';
import { IBaseHalfCanvasCardPick } from '../common/basehalfCanvasCardPick.js';
import { BaseHalfCanvasCommandId } from '../common/basehalfCanvasKeys.js';
import { IBaseHalfCanvasCard, IBaseHalfCanvasEdge, IBaseHalfCanvasItem } from '../common/basehalfCanvasModel.js';
import { IBaseHalfCanvasSceneCard, IBaseHalfCanvasSceneEdge, IBaseHalfCanvasSceneGeometry } from '../common/basehalfCanvasScene.js';

/**
 * What the canvas shows, as a feature keeps it to show it again: the point of the canvas at the middle of what is
 * shown, and the canvas's zoom. It holds at any zoom of the window and any size of the canvas, which the library's
 * own viewport does not (each part zooms by itself, rule 5).
 */
export interface IBaseHalfCanvasShownView {
	readonly x: number;
	readonly y: number;
	readonly zoom: number;
}

/** The cards and connections of the canvas as they were drawn last. */
export interface IBaseHalfCanvasViewScene {
	/** Names the canvas the scene belongs to. It changes when another folder's canvas is shown. */
	readonly key: string;
	/** Changes when cards come or go. A change for an older epoch is refused. */
	readonly structuralEpoch: number;
	readonly cards: readonly IBaseHalfCanvasSceneCard[];
	readonly edges: readonly IBaseHalfCanvasSceneEdge[];
}

/** The scene was drawn anew (IBaseHalfCanvasView.onDidChangeScene). */
export interface IBaseHalfCanvasViewSceneChange {
	readonly scene: IBaseHalfCanvasViewScene;
	/** The folder was read and its cards drawn; false when no folder is shown or the folder could not be read. */
	readonly drawn: boolean;
	/** The cards the drawing selected, such as cards the user just created. */
	readonly selection?: readonly string[];
}

/** The cards the user selected on a canvas. */
export interface IBaseHalfCanvasViewSelection {
	readonly sceneKey: string;
	readonly paths: readonly string[];
}

/** A card whose place a change moved, with its row of the layout before and after. */
export interface IBaseHalfCanvasMovedCard {
	readonly path: string;
	readonly before: IBaseHalfCanvasCard;
	readonly after: IBaseHalfCanvasCard;
}

/** A move of cards (IBaseHalfCanvasView.moveCards), with what it takes to put them back. */
export interface IBaseHalfCanvasMove {
	/** The cards whose place changed. */
	readonly cards: readonly IBaseHalfCanvasMovedCard[];
	/** The sides that the layout remembered for connections and that the move forgot. */
	readonly lineSides: readonly IBaseHalfCanvasEdge[];
	/** The sizes that cards took by themselves since this mark came from the move (IBaseHalfCanvasMirrorService.ownSizesMark). */
	readonly ownSizesMark: number;
}

/** What a feature does with what the user lets go on a folder (IBaseHalfCanvasView.takeFolderDrops). */
export interface IBaseHalfCanvasFolderDrops {
	/**
	 * Moves (`move`) or copies (`copy`) these items into `folder` (dropping
	 * into a folder): a move is one step of the canvas undo, drafts included.
	 * Throws with a reason in plain words when they cannot go there.
	 */
	drop(resources: readonly URI[], folder: URI, operation: 'move' | 'copy'): Promise<void>;
}

/** What a feature marks on a card or a row: the classes that VS Code's decorations give its name and its letter. */
export interface IBaseHalfCanvasMark {
	readonly labelClassName: string;
	readonly badgeClassName: string;
}

/** What a feature marks on a card (IBaseHalfCanvasView.setCardMarks). */
export interface IBaseHalfCanvasCardMark extends IBaseHalfCanvasMark {
	readonly title: string;
	/** A click on the letter does this; without it the letter does nothing. */
	readonly open?: () => void;
	/** The mark of a row of a folder's list, by the name of the file or folder on it. */
	readonly rowMark?: (name: string, isFolder: boolean) => IBaseHalfCanvasMark | undefined;
}

/** What a code card's face is drawn from (code cards). */
export interface IBaseHalfCanvasCodeFaceContext {
	readonly container: HTMLElement;
	readonly item: IBaseHalfCanvasItem;
	readonly preview: IBaseHalfCanvasCodePreview;
	/** What goes with the drawing. */
	readonly listeners: DisposableStore;
}

/** What the canvas asks of a code card's face. */
export interface IBaseHalfCanvasCodeFace {
	/** What the canvas scrolls for a wheel gesture on the card. */
	readonly scrollableContent: HTMLElement;
	setHeight(): void;
	redraw(): void;
	/** The file was written, and this is what the card read of it now. */
	setPreview(preview: IBaseHalfCanvasCodePreview, size: number | undefined): void;
}

/** The feature that draws code cards and edits them where they stand. */
export interface IBaseHalfCanvasCodeCards {
	drawFace(context: IBaseHalfCanvasCodeFaceContext): IBaseHalfCanvasCodeFace;
	editsOnCard(item: IBaseHalfCanvasItem, preview: BaseHalfCanvasCardPreview | undefined): boolean;
	/** Edits a code card, with the caret at this point of the window or at its place. */
	edit(path: string, point?: { readonly clientX: number; readonly clientY: number }): Promise<void>;
	isEditing(path: string): boolean;
}

/**
 * The canvas as its features see it (docs/harness/code-organization.md, "The
 * canvas: a core and its features"). The canvas view implements it; a feature
 * gets it when the view creates the feature and uses nothing else of the view.
 */
export interface IBaseHalfCanvasView {
	/** The zoom of the canvas that is shown, between the lowest and the highest zoom. */
	readonly zoom: number;
	readonly onDidChangeZoom: Event<number>;
	setZoom(zoom: number): void;
	/** One zoom step in or out. */
	zoomBy(direction: -1 | 1): void;
	fitToScreen(): void;
	/** The part of the canvas that is shown, in a form that holds at any zoom of the window. */
	getViewport(): IBaseHalfCanvasShownView;
	/**
	 * Shows the canvas of the scene with this key at a view the user had,
	 * and saves it as theirs. Nothing happens when another canvas is shown.
	 */
	setViewport(sceneKey: string, viewport: IBaseHalfCanvasShownView): Promise<void>;

	/**
	 * Whether a card that is moved or resized snaps to the edges and centers
	 * of other cards. It does until it is told otherwise; the magnet's feature
	 * tells it what the setting Snap to Cards says.
	 */
	setSnapEnabled(enabled: boolean): void;

	/** The folder whose canvas is shown. */
	getFolder(): IBaseHalfCanvasFolderState | undefined;
	/** The scene of the canvas that is shown; without a folder, one without cards. */
	readonly scene: IBaseHalfCanvasViewScene;
	/**
	 * The scene was drawn anew from the folder and its layout: another folder's
	 * canvas is shown, or its items or layout changed. It also fires when no
	 * folder is shown or the folder cannot be read, with a scene without cards.
	 */
	readonly onDidChangeScene: Event<IBaseHalfCanvasViewSceneChange>;
	/** Whether the canvas of the scene with this key is the one shown. */
	isCurrentScene(sceneKey: string): boolean;
	/** The item of a card as it was drawn last, by its workspace-relative path. */
	getItem(path: string): IBaseHalfCanvasItem | undefined;
	/** What the card of an item shows of it, as the canvas read it last. */
	getCardPreview(path: string): BaseHalfCanvasCardPreview | undefined;
	/** Draws the canvas again from its folder, soon. */
	requestRender(): void;
	/**
	 * Draws the lines into the card at `path` for its upstream list
	 * `upstream`, workspace-relative paths, at once and between the cards
	 * that are shown, as a line drawn on the canvas shows: a panel that draws
	 * the card's inputs anew draws its lines with them (generation cards, "The
	 * line on the canvas changes with the tile"). The drawing from the folder
	 * that follows draws the same lines. Nothing changes while another canvas
	 * is shown, before the connections are known, or during a gesture.
	 */
	showUpstreamLines(sceneKey: string, path: string, upstream: readonly string[]): void;

	/** The user changed which cards are selected, and the canvas took the change. */
	readonly onDidChangeSelection: Event<IBaseHalfCanvasViewSelection>;
	/** Selects these cards. `onDidChangeSelection` does not fire for it. */
	select(paths: readonly string[]): void;
	/**
	 * Selects a card of this canvas that the user just created at a place
	 * BaseHalf chose, once it is drawn: the view goes to it when it is not in
	 * sight, and its panel takes the focus when it first shows (canvas card
	 * placement, "A card the user just created is shown"). The drawing that
	 * selects it reports the selection in `onDidChangeScene`.
	 */
	selectCreatedCard(path: string): void;
	/** Whether a gesture of the pointer is going on on the canvas, such as a drag. */
	isInteracting(): boolean;
	/** Moves the keyboard focus to a card: to the card itself, where the keys of a card act. */
	focusCard(path: string): void;
	/**
	 * Pick on Canvas (generation cards, "Pick on Canvas"; D69): until it is
	 * ended, a click on a card that `pick` connects or removes hands it to
	 * `pick`, and no click selects, moves, or connects a card. The canvas
	 * shows what a click on each card does, as `pick.cardOf` says. Escape or
	 * the bar's Done ends it and tells `pick`; disposing the result ends it
	 * without. A new pick ends the one before.
	 */
	startCardPick(pick: IBaseHalfCanvasCardPick): IDisposable;
	/** Ends Pick on Canvas, when it is on, without telling its pick. */
	endCardPick(): void;
	/**
	 * Shows an element as the panel under a selected card, such as the Video
	 * panel. The scene places it; `screenHeight` is its height in screen
	 * pixels, and its width is fixed.
	 */
	showCardPanel(sceneKey: string, path: string, element: HTMLElement, screenHeight: number): void;
	/** Takes away the panel with this element. */
	clearCardPanel(element: HTMLElement): void;
	/**
	 * Whether the user just created the node at this path, so that its panel
	 * takes the focus when it first shows. Asking forgets it.
	 */
	takeCreatedNodeFocus(path: string): boolean;
	/** Resolves once the scene has drawn, in its next frames, what was changed before. */
	whenDrawn(): Promise<void>;
	/**
	 * Moves cards of the scene to new places, as one change of the canvas's
	 * layout and one step of undo, and draws them there. Sizes stay as the
	 * layout holds them. `onUndoOrRedo` hears when that step is undone or done
	 * again. Throws with a reason in plain words when the change cannot be
	 * saved.
	 *
	 * With `forgetLineSides` the same change forgets the sides that the layout
	 * remembers for the connections between these cards, so that their lines
	 * take their sides from the new places (the line of a connection, "Tidy
	 * Canvas"). Undo of the step brings them back with the places.
	 */
	moveCards(scene: IBaseHalfCanvasViewScene, places: readonly IBaseHalfCanvasSceneGeometry[], undoLabel: string, onUndoOrRedo?: (undone: boolean) => void, forgetLineSides?: boolean): Promise<IBaseHalfCanvasMove>;
	/**
	 * Puts the cards of a move back, as one change of the layout and one step
	 * of undo. Their places go back, and so do the sizes that cards took by
	 * themselves since the move; a size that the user changed since stays. A
	 * card that is gone is passed over, and a place that BaseHalf had chosen is
	 * again one it chose. The sides that the move forgot are remembered again
	 * for the connections whose two cards are still shown. Nothing happens when
	 * another canvas is shown.
	 */
	restoreCardPlaces(sceneKey: string, move: IBaseHalfCanvasMove, undoLabel: string): Promise<void>;

	/**
	 * Hands what the user lets go on a folder to `drops` (dropping into a
	 * folder): cards of the canvas let go on a folder's card or on a folder of
	 * the path in the title bar, and items from Files or files from outside the
	 * window let go on a folder's card. Disposing the result stops it.
	 */
	takeFolderDrops(drops: IBaseHalfCanvasFolderDrops): IDisposable;

	/** Replaces the marks on the cards of the canvas, by the path of the card. What a card shows of its file stays as it is. */
	setCardMarks(marks: ReadonlyMap<string, IBaseHalfCanvasCardMark>): void;
	/** This feature draws code cards from now on, until it is disposed. */
	takeCodeCards(codeCards: IBaseHalfCanvasCodeCards): IDisposable;
	/** The first `count` lines of what a code card read of its file, in the editor's colors. */
	codePreviewLines(preview: IBaseHalfCanvasCodePreview, count: number): readonly (readonly IBaseHalfCodePreviewPiece[])[] | undefined;
	/** What is selected in a card's editor, for agents; nothing once nothing is. */
	setCardSelectedText(selected: IBaseHalfAgentSelectionText | undefined): void;
	/** Whether the editor on a card could not write its file. */
	setCardSaveError(path: string, error: boolean): void;
	/** Opens a card in Card Detail. */
	openCard(path: string): Promise<void>;

	/** Closes the note that is being edited on its card, as a click elsewhere does. False when it stays open. */
	closeNoteEditor(): Promise<boolean>;
	/**
	 * Gives the keyboard focus to the canvas, where its keys and undo work: to the card that last had
	 * the keyboard, or to the canvas itself (where the keyboard returns).
	 */
	focus(): void;
	/**
	 * The feature runs this command of the canvas, as Tidy Canvas runs its own (the keys of the canvas).
	 * The canvas view runs it for the command's key and from the Command Palette.
	 */
	registerCommand(id: BaseHalfCanvasCommandId, run: () => void | Promise<void>): IDisposable;
	/** Says on the canvas that what the user did could not be done, and logs the error. */
	reportError(error: unknown): void;

	/**
	 * The group of view controls at the corner of the canvas. A feature appends
	 * its controls to it when it is created, after the controls of the view
	 * itself and those of features registered before it.
	 */
	readonly viewControls: HTMLElement;
	/**
	 * The corner of the canvas that holds the view controls. A feature may show
	 * a passing element above them there, such as a question about its last
	 * action. It is hidden with the controls.
	 */
	readonly viewControlsCorner: HTMLElement;
	/**
	 * The view controls can no longer be used: Card Detail opened, no folder is
	 * shown, or an editor covers the canvas. What a control opened closes.
	 */
	readonly onDidHideViewControls: Event<void>;
}

/** A feature of the canvas, created once for the canvas view and disposed with it. */
export interface IBaseHalfCanvasContribution extends IDisposable { }

export interface IBaseHalfCanvasContributionContext {
	readonly canvas: IBaseHalfCanvasView;
}

export type BaseHalfCanvasContributionCtor = IConstructorSignature<IBaseHalfCanvasContribution, [IBaseHalfCanvasContributionContext]>;

export interface IBaseHalfCanvasContributionDescription {
	readonly id: string;
	readonly ctor: BaseHalfCanvasContributionCtor;
}

/**
 * Registers a feature of the canvas, as VS Code's code editor and terminal
 * register theirs (`registerEditorContribution`, `registerTerminalContribution`).
 * The canvas view creates each registered feature through dependency injection,
 * in the order of registration. Features live in `canvasContrib/<feature>/`,
 * which the canvas core never imports.
 */
export function registerBaseHalfCanvasContribution<Services extends BrandedService[]>(
	id: string,
	ctor: { new(context: IBaseHalfCanvasContributionContext, ...services: Services): IBaseHalfCanvasContribution }
): void {
	BaseHalfCanvasContributionRegistry.INSTANCE.register({ id, ctor: ctor as BaseHalfCanvasContributionCtor });
}

export namespace BaseHalfCanvasExtensionsRegistry {
	export function getCanvasContributions(): readonly IBaseHalfCanvasContributionDescription[] {
		return BaseHalfCanvasContributionRegistry.INSTANCE.getCanvasContributions();
	}
}

class BaseHalfCanvasContributionRegistry {
	static readonly INSTANCE = new BaseHalfCanvasContributionRegistry();

	private readonly contributions: IBaseHalfCanvasContributionDescription[] = [];

	register(description: IBaseHalfCanvasContributionDescription): void {
		if (this.contributions.some(contribution => contribution.id === description.id)) {
			throw new Error(`A canvas feature with the id ${description.id} is registered already.`);
		}
		this.contributions.push(description);
	}

	getCanvasContributions(): readonly IBaseHalfCanvasContributionDescription[] {
		return this.contributions.slice(0);
	}
}
