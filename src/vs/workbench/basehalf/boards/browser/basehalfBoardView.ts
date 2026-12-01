/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import './media/basehalfBoardView.css';
import { $, addDisposableListener, append, clearNode, getWindow, trackFocus } from '../../../../base/browser/dom.js';
import { PixelRatio } from '../../../../base/browser/pixelRatio.js';
import { status } from '../../../../base/browser/ui/aria/aria.js';
import { Color } from '../../../../base/common/color.js';
import { Disposable, IReference, MutableDisposable, toDisposable } from '../../../../base/common/lifecycle.js';
import { FileAccess } from '../../../../base/common/network.js';
import { basename } from '../../../../base/common/resources.js';
import { URI } from '../../../../base/common/uri.js';
import { localize } from '../../../../nls.js';
import { BaseHalfBoardSide, BaseHalfBoardVec2, IBaseHalfBoardFileError } from '../../../../platform/basehalfBoards/common/basehalfBoardFormat.js';
import { BASEHALF_WORLD_PICTURE_FILL } from '../../../../platform/basehalfWorlds/common/basehalfWorldPicture.js';
import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { IContextKey, IContextKeyService, RawContextKey } from '../../../../platform/contextkey/common/contextkey.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import { editorWarningForeground } from '../../../../platform/theme/common/colorRegistry.js';
import { IThemeService } from '../../../../platform/theme/common/themeService.js';
import { baseHalfBoardPartLabel } from '../../agentArea/common/basehalfAgentSelection.js';
import { IBaseHalfCardDetailHost, IBaseHalfCardDetailSurfaceInstance } from '../../cardDetail/browser/basehalfCardDetailSurface.js';
import { IBaseHalfCardDetailState } from '../../navigation/common/basehalfCanvasNavigation.js';
import { BaseHalfSetting } from '../../shell/common/basehalfConfiguration.js';
import { BASEHALF_BOARD_SELECTED } from '../../ui/common/basehalfColors.js';
import { IBaseHalfWorldViewGrab, installBaseHalfWorldViewGestures } from '../../worlds/browser/basehalfWorldViewGestures.js';
import { baseHalfBoardNoPowerText, baseHalfBoardRunTimeText } from '../../worlds/common/basehalfRunText.js';
import { baseHalfBoardShownPixels } from '../common/basehalfBoardDisplays.js';
import { baseHalfBoardDrawing, BaseHalfBoardDrawItem } from '../common/basehalfBoardDrawing.js';
import {
	BASEHALF_BOARD_MAX_ZOOM,
	BASEHALF_BOARD_MIN_ZOOM,
	BASEHALF_BOARD_ZOOM_STEP,
	baseHalfBoardLookShows,
	baseHalfBoardPointAt,
	baseHalfBoardZoom,
	centerBaseHalfBoardLook,
	fitBaseHalfBoardLook,
	IBaseHalfBoardLook,
	IBaseHalfBoardViewPoint,
	IBaseHalfBoardViewSize,
	panBaseHalfBoardLook,
	sideBaseHalfBoardLook,
	zoomBaseHalfBoardLook
} from '../common/basehalfBoardLook.js';
import { baseHalfBoardTracePlaces, pickBaseHalfBoard } from '../common/basehalfBoardPicking.js';
import { baseHalfBoardButtonAt } from '../common/basehalfBoardRunState.js';
import {
	baseHalfBoardFileErrorLine,
	baseHalfBoardSelectedText,
	baseHalfBoardSelectionAt,
	baseHalfBoardSelectionForAgents,
	IBaseHalfBoardProblem,
	IBaseHalfBoardSelection
} from '../common/basehalfBoardViewState.js';
import { IBaseHalfBoardBuiltData } from '../common/basehalfBoardWorkerProtocol.js';
import { IBaseHalfBoardPictureService, IBaseHalfBoardCardPicture } from './basehalfBoardPictures.js';
import { BaseHalfBoardRunState, BaseHalfBoardSession, IBaseHalfBoardSessionChange, IBaseHalfBoardSessions } from './basehalfBoardSession.js';
import { BaseHalfBoardStrip } from './basehalfBoardStrip.js';
import { BaseHalfBoardViewControls, IBaseHalfBoardKeyboardView } from './basehalfBoardViewControls.js';
import { BaseHalfBoardCanvasPainter, IBaseHalfBoardViewPainter } from './basehalfBoardViewPainter.js';

/** A view of a board has the keyboard: the keys that zoom then zoom it (each part zooms by itself, rule 1). */
export const BaseHalfBoardViewFocusContext = new RawContextKey<boolean>('basehalfBoardViewFocus', false, localize('basehalf.board.focus', "Whether the board view has the keyboard"));

/** Card Detail is told that the view is drawn after this long also while the first build runs, so that the keyboard reaches the view. */
const FIRST_BUILD_WAIT_MS = 500;
/** The view says that it is drawing the copper once a build took this long. */
const WORKING_AFTER_MS = 1000;
/** An arrow key moves the board by this many pixels. */
const ARROW_KEY_PIXELS = 40;
/** A click this many pixels beside a piece of copper still meets it, so that a thin trace can be pointed at. */
const CLICK_SLACK_PIXELS = 3;
/** The place of a finding is in the view when it is at least this many pixels from its edges. */
const RING_MARGIN_PIXELS = 48;

/** Makes what draws the board. Tests give one that needs no canvas. */
export type BaseHalfBoardViewPainterFactory = () => IBaseHalfBoardViewPainter;

/**
 * The board view of Card Detail (docs/specs/boards.md, "The board view"): a
 * board file built by the engine and drawn flat, so that it can be moved,
 * zoomed, turned over, and pointed in. What it shows is its file's session
 * (basehalfBoardSession.ts), which the schematic of the same file shares: the
 * build, the one selection, the ring of the strip, and the run. The view
 * keeps the place, the zoom, and the side through every build. What is
 * selected is what agents see. A board with a microcontroller and its
 * firmware, with logic of its own, or with both runs in the view
 * (docs/specs/board-running.md, "A run in the board view"): its lights are
 * drawn lit, its buttons are pressed with the pointer, and what it sends and
 * what the run finds stand in the strip.
 */
export class BaseHalfBoardView extends Disposable implements IBaseHalfCardDetailSurfaceInstance, IBaseHalfBoardKeyboardView {

	/** The view of a board, or of its schematic, that has the keyboard, which the keys that zoom act on. */
	static withKeyboard: IBaseHalfBoardKeyboardView | undefined;

	readonly drawsInTransitions = true;

	readonly root: HTMLElement;
	/** Where the board is drawn, and what holds the keyboard. */
	private readonly stage: HTMLElement;
	private readonly strip: BaseHalfBoardStrip;
	private readonly notice: HTMLElement;
	private readonly fileErrors: HTMLElement;
	private readonly selected: HTMLElement;
	private readonly working: HTMLElement;
	private readonly controls: BaseHalfBoardViewControls;
	private readonly hasKeyboard: IContextKey<boolean>;

	private readonly painter: IBaseHalfBoardViewPainter;
	/** The card's picture, which stands for the board until its first build is drawn. */
	private firstPicture: { readonly element: HTMLImageElement; readonly picture: NonNullable<IBaseHalfBoardCardPicture['picture']> } | undefined;
	private sessionReference: IReference<BaseHalfBoardSession> | undefined;
	private readonly sessionListener = this._register(new MutableDisposable());
	private path = '';
	private workingTimer: number | undefined;
	/** Whether Card Detail shows the view: it draws only then, and draws again when it is shown. */
	private visible = true;

	look: IBaseHalfBoardLook | undefined;
	/** The side that is looked at, also before a board is drawn. */
	private side: BaseHalfBoardSide = 'top';
	/** The scale at which the board last fitted the view: the control's 100%. */
	private fitScale = 1;
	size: IBaseHalfBoardViewSize = { width: 0, height: 0 };
	/** What was drawn last, for a check of the view. */
	drawn: readonly BaseHalfBoardDrawItem[] = [];
	private drawScheduled = false;
	private disposed = false;
	/** While the view's own click changes the selection. */
	private selecting = false;

	constructor(
		container: HTMLElement,
		public readonly host: IBaseHalfCardDetailHost,
		createPainter: BaseHalfBoardViewPainterFactory | undefined,
		@IBaseHalfBoardSessions private readonly sessions: IBaseHalfBoardSessions,
		@IBaseHalfBoardPictureService private readonly pictureService: IBaseHalfBoardPictureService,
		@IThemeService private readonly themeService: IThemeService,
		@IConfigurationService private readonly configurationService: IConfigurationService,
		@IContextKeyService contextKeyService: IContextKeyService,
		@IInstantiationService instantiationService: IInstantiationService
	) {
		super();
		this.root = append(container, $('.basehalf-board-view'));
		this.stage = append(this.root, $('.basehalf-board-view-stage'));
		this.stage.tabIndex = 0;
		this.stage.setAttribute('role', 'application');
		this.painter = (createPainter ?? (() => new BaseHalfBoardCanvasPainter()))();
		this.painter.element.setAttribute('aria-hidden', 'true');
		this.stage.appendChild(this.painter.element);
		this.strip = this._register(new BaseHalfBoardStrip(this.root, problem => this.showPlaceOf(problem)));
		this.notice = append(this.root, $('.basehalf-board-view-notice.hidden'));
		this.fileErrors = append(this.root, $('.basehalf-board-view-file-errors.hidden'));
		this.selected = append(this.root, $('.basehalf-board-view-selected.hidden'));
		this.selected.setAttribute('data-testid', 'board-selected');
		this.working = append(this.root, $('.basehalf-board-view-working.hidden'));
		this.working.setAttribute('role', 'status');
		this.working.textContent = localize('basehalf.board.working', "Drawing the copper");
		const chrome = append(this.root, $('.basehalf-board-view-chrome'));
		this.controls = this._register(instantiationService.createInstance(BaseHalfBoardViewControls, chrome, {
			zoomBy: steps => this.zoomBy(steps),
			fit: () => this.fit(),
			showSide: side => this.showSide(side),
			toggleRun: () => this.toggleRun()
		}, true));

		// The pointer and the wheel are heard as the world view hears them. A board is not turned, and nothing of
		// it takes a drag: a drag with the main button is kept for moving a part, which comes later.
		this._register(installBaseHalfWorldViewGestures(this.stage, {
			press: at => this.pressAt(at),
			beginTurn: () => undefined,
			turn: () => undefined,
			pan: (dx, dy) => this.changeLook(look => panBaseHalfBoardLook(look, dx, dy)),
			zoom: (factor, at) => this.zoomAt(factor, at),
			click: at => this.click(at),
			wheelZooms: () => this.configurationService.getValue(BaseHalfSetting.CanvasWheel) === 'zoom'
		}));
		this._register(addDisposableListener(this.root, 'keydown', (event: KeyboardEvent) => this.onKeyDown(event)));
		// The pointer shows a hand over a button of a board that runs.
		this._register(addDisposableListener(this.stage, 'pointermove', (event: PointerEvent) => {
			const box = this.stage.getBoundingClientRect();
			this.stage.classList.toggle('over-button', this.buttonAt({ x: event.clientX - box.left, y: event.clientY - box.top }) !== undefined);
		}));
		this._register(addDisposableListener(this.stage, 'pointerleave', () => this.stage.classList.remove('over-button')));

		// Which view has the keyboard, for the keys that zoom the board and not the window.
		this.hasKeyboard = BaseHalfBoardViewFocusContext.bindTo(contextKeyService);
		const focus = this._register(trackFocus(this.root));
		this._register(focus.onDidFocus(() => {
			BaseHalfBoardView.withKeyboard = this;
			this.hasKeyboard.set(true);
		}));
		this._register(focus.onDidBlur(() => this.lostKeyboard()));
		this._register(toDisposable(() => this.lostKeyboard()));

		const targetWindow = getWindow(this.root);
		const observer = new targetWindow.ResizeObserver(() => this.layout());
		observer.observe(this.stage);
		this._register(toDisposable(() => observer.disconnect()));
		this._register(PixelRatio.getInstance(targetWindow).onDidChange(() => this.layout(true)));
		this._register(this.themeService.onDidColorThemeChange(() => {
			this.applyColors();
			this.requestDraw();
		}));
		this._register(toDisposable(() => this.setWorking(false)));
		this.applyColors();
	}

	/** The session of the view's file, once it is open. */
	get session(): BaseHalfBoardSession | undefined {
		return this.sessionReference?.object;
	}

	// What a check of the view reads of what it shows, which the session holds for both of the file's views.
	get board(): IBaseHalfBoardBuiltData | undefined { return this.session?.board; }
	get problems(): readonly IBaseHalfBoardProblem[] { return this.session?.problems ?? []; }
	get ring(): IBaseHalfBoardProblem | undefined { return this.session?.ring; }
	get selection(): IBaseHalfBoardSelection | undefined { return this.session?.selection; }
	get runState(): BaseHalfBoardRunState { return this.session?.runState ?? 'off'; }
	get lights(): ReadonlyMap<string, number> { return this.session?.lights ?? new Map(); }
	get pressed(): string | undefined { return this.session?.pressed; }
	get runProblems(): readonly IBaseHalfBoardProblem[] { return this.session?.runProblems ?? []; }
	get runNotes(): readonly IBaseHalfBoardProblem[] { return this.session?.runNotes ?? []; }

	async open(state: IBaseHalfCardDetailState): Promise<void> {
		this.path = state.relativePath;
		this.stage.setAttribute('aria-label', localize('basehalf.board.viewName', "Board {0}", basename(state.resource)));
		// The view changes nothing of the file: nothing waits to be saved.
		this.host.setSaveStatus('saved');
		const reference = this.sessionReference = this.sessions.acquire(state.resource, state.relativePath);
		const session = reference.object;
		session.attach(this);
		if (this.visible) {
			session.setVisible(this, true);
		}
		this.sessionListener.value = session.onDidChange(change => this.follow(change));
		this.reportSelection(false);
		this.root.setAttribute('data-board-state', session.state);
		if (session.board || session.state !== 'building') {
			// The other view of the file built it already.
			this.follow({ built: true, building: true, strip: true, run: true, frame: true, serial: true, pressed: true, selection: true });
			return;
		}
		this.showFirstPicture(state.resource);
		// Card Detail fades in with the board when it is built in time, and with the card's picture otherwise.
		const targetWindow = getWindow(this.root);
		let waiting: number | undefined;
		await Promise.race([
			session.whenLoaded().finally(() => targetWindow.clearTimeout(waiting)),
			new Promise<void>(resolve => waiting = targetWindow.setTimeout(resolve, FIRST_BUILD_WAIT_MS))
		]);
	}

	activate(): void { }

	applySelection(): void { }

	setVisible(visible: boolean): void {
		this.visible = visible;
		this.session?.setVisible(this, visible);
		if (visible) {
			this.layout();
			// What changed while the view was hidden, as the schematic's pointing, is drawn now.
			this.requestDraw();
		}
	}

	focus(): void {
		this.stage.focus({ preventScroll: true });
	}

	override dispose(): void {
		this.disposed = true;
		this.sessionListener.clear();
		this.session?.detach(this);
		// Closing the view ends the run, with the session once no view of the file is left.
		this.sessionReference?.dispose();
		this.sessionReference = undefined;
		this.painter.dispose();
		super.dispose();
		this.root.remove();
	}

	/** One step larger for 1 and one smaller for -1, about the middle of the view. */
	zoomBy(steps: number): void {
		this.zoomAt(Math.pow(BASEHALF_BOARD_ZOOM_STEP, steps), { x: this.size.width / 2, y: this.size.height / 2 });
	}

	/** Fits the board to the view, from the side it is seen from. */
	fit(): void {
		const board = this.board;
		const look = board ? fitBaseHalfBoardLook(this.side, board.layout, this.size) : undefined;
		if (look) {
			this.look = look;
			this.fitScale = look.scale;
			this.lookChanged();
		}
	}

	/** Looks at a side of the board: the bottom is the board turned over, so that `x` stays to the right. */
	showSide(side: BaseHalfBoardSide): void {
		if (this.side === side) {
			return;
		}
		this.side = side;
		this.controls.setSide(side);
		this.root.setAttribute('data-board-side', side);
		this.recordTraces();
		if (this.look) {
			this.look = sideBaseHalfBoardLook(this.look, side);
			this.lookChanged();
		}
	}

	//#region What the session says

	/** Draws what changed of the session. */
	private follow(change: IBaseHalfBoardSessionChange): void {
		const session = this.session;
		if (this.disposed || !session) {
			return;
		}
		if (change.building) {
			this.setWorking(session.building);
		}
		if (change.built) {
			this.showState(session);
		}
		if (change.strip || change.built) {
			this.strip.showLines(session);
		}
		if (change.serial || change.built) {
			this.strip.showSerial(session);
		}
		if (change.run || change.built) {
			this.controls.setRunnable(session.board !== undefined && session.runnable);
			this.controls.setRunning(session.runWanted);
			this.showRunState(session);
		}
		if (change.frame || change.run) {
			this.showRunTime(session);
			this.root.setAttribute('data-board-lights', [...session.lights].map(([light, strength]) => `${light}:${strength}`).join(' '));
			// What a check of the window reads of each display: its lit pixels (D207).
			this.root.setAttribute('data-board-displays', [...session.displays].map(([part, shown]) => `${part}:${baseHalfBoardShownPixels(shown)}`).join(' '));
			if (session.runUnknownTold) {
				this.root.setAttribute('data-board-run-unknown', session.runUnknown.map(each => `${each.part}:${each.outputs}`).join(' '));
			}
		}
		if (change.pressed) {
			if (session.pressed !== undefined) {
				this.root.setAttribute('data-board-pressed', session.pressed);
			} else {
				this.root.removeAttribute('data-board-pressed');
				this.stage.classList.remove('over-button');
			}
		}
		if (change.selection) {
			this.showSelected();
			if (!this.selecting) {
				this.reportSelection(false);
			}
		}
		this.requestDraw();
	}

	/** What takes the place of the board, or the board. */
	private showState(session: BaseHalfBoardSession): void {
		this.root.setAttribute('data-board-state', session.state);
		if (session.state === 'built' && session.board) {
			this.showBuilt();
		} else if (session.state === 'fileErrors' && session.fileErrors) {
			this.showFileErrors(session.fileErrors);
		} else if (session.state === 'missing') {
			this.showInPlace(session.missing ?? '');
		} else if (session.state === 'failed') {
			// No board is in view: the failure stands alone in the strip. The errors of the version before are not this version's.
			this.hideFirstPicture();
			this.forgetBuilt();
			this.notice.classList.add('hidden');
			this.fileErrors.classList.add('hidden');
		}
	}

	private showBuilt(): void {
		this.recordTraces();
		this.hideFirstPicture();
		this.fileErrors.classList.add('hidden');
		this.notice.classList.add('hidden');
		this.stage.classList.remove('hidden');
		this.controls.setVisible(true);
		this.controls.setEnabled(true);
		// The stage has its room again when it was given to an error of the file.
		this.layout();
		// The look stays where it is through a build; the first board is fitted as the card's picture fits it.
		if (!this.look) {
			this.fit();
		}
		this.showSelected();
		this.root.setAttribute('data-board-builds', String(this.session?.builds ?? 0));
		// Drawn now, so that the frame Card Detail fades in with holds the board.
		this.draw();
	}

	/** One line where the board would be, with nothing of a board drawn. */
	private showInPlace(text: string): void {
		this.forgetBuilt();
		this.fileErrors.classList.add('hidden');
		this.notice.textContent = text;
		this.notice.classList.remove('hidden');
	}

	/** An error of the file takes the place of the view: each with its place, its line, and what is wrong, in words. */
	private showFileErrors(errors: readonly IBaseHalfBoardFileError[]): void {
		this.forgetBuilt();
		this.notice.classList.add('hidden');
		clearNode(this.fileErrors);
		const heading = append(this.fileErrors, $('.basehalf-board-view-file-errors-heading'));
		heading.textContent = errors.length === 1
			? localize('basehalf.board.fileError', "This board is not built: its file has an error.")
			: localize('basehalf.board.fileErrors', "This board is not built: its file has {0} errors.", errors.length);
		const list = append(this.fileErrors, $('ul.basehalf-board-view-file-errors-list'));
		for (const error of errors) {
			const line = baseHalfBoardFileErrorLine(error);
			const item = append(list, $('li'));
			append(item, $('span.basehalf-board-view-file-error-place')).textContent = line.place;
			append(item, $('span.basehalf-board-view-file-error-message')).textContent = line.message;
		}
		this.fileErrors.classList.remove('hidden');
	}

	/**
	 * Nothing of a build is shown any more, and nothing of it is selected.
	 * The look stays: a file that an agent is in the middle of rewriting is
	 * seen from the same place once it builds again.
	 */
	private forgetBuilt(): void {
		this.hideFirstPicture();
		this.recordTraces();
		this.stage.classList.add('hidden');
		this.controls.setVisible(false);
		this.showSelected();
	}

	/**
	 * What a check of the window reads to point at a trace: where the traces
	 * of the side that is looked at lie, in the board's millimetres, which it
	 * takes to the window through the look the view says it has, whatever the
	 * size of the screen's pixels.
	 */
	private recordTraces(): void {
		const board = this.board;
		if (!board) {
			this.root.removeAttribute('data-board-traces');
			return;
		}
		const round = (value: number) => Math.round(value * 1e4) / 1e4;
		this.root.setAttribute('data-board-traces', baseHalfBoardTracePlaces(board.copper, this.side).map(at => at.map(round).join(',')).join(' '));
	}

	/** After a second of work the view says that it is drawing the copper, over the board of the last build. */
	private setWorking(working: boolean): void {
		const targetWindow = getWindow(this.root);
		targetWindow.clearTimeout(this.workingTimer);
		this.workingTimer = undefined;
		if (working) {
			this.workingTimer = targetWindow.setTimeout(() => this.working.classList.remove('hidden'), WORKING_AFTER_MS);
		} else {
			this.working.classList.add('hidden');
		}
	}

	/**
	 * The card's picture stands where the board will be drawn until the first
	 * build is ready: the view opens on what the card showed.
	 */
	private showFirstPicture(resource: URI): void {
		const picture = this.pictureService.last(resource)?.picture;
		if (!picture) {
			return;
		}
		const element = append(this.stage, $('img.basehalf-board-view-first-picture')) as HTMLImageElement;
		element.alt = '';
		element.draggable = false;
		element.src = FileAccess.uriToBrowserUri(picture.resource).with({ query: picture.resource.query }).toString(true);
		this.firstPicture = { element, picture };
		this.placeFirstPicture();
	}

	/** Lays the card's picture so that its board is where the view will fit the board. */
	private placeFirstPicture(): void {
		const first = this.firstPicture;
		if (!first || !(this.size.width > 0) || !(this.size.height > 0)) {
			return;
		}
		const { width, height, frame } = first.picture;
		const scaleOf = (w: number, h: number) => Math.min(w * BASEHALF_WORLD_PICTURE_FILL / frame[0], h * BASEHALF_WORLD_PICTURE_FILL / frame[1]);
		const grown = scaleOf(this.size.width, this.size.height) / scaleOf(width, height);
		first.element.style.width = `${width * grown}px`;
		first.element.style.height = `${height * grown}px`;
	}

	private hideFirstPicture(): void {
		this.firstPicture?.element.remove();
		this.firstPicture = undefined;
	}

	/**
	 * A click on a line of the strip shows where it is: a ring around the
	 * place, on the side it is on, which the view turns to when it shows the
	 * other. The view moves there only when the place is outside it.
	 */
	private showPlaceOf(problem: IBaseHalfBoardProblem): void {
		if (!problem.at) {
			return;
		}
		this.host.noteUserInteraction();
		if (problem.side && problem.side !== this.side) {
			this.showSide(problem.side);
		}
		if (this.look && !baseHalfBoardLookShows(this.look, this.size, problem.at, Math.min(RING_MARGIN_PIXELS, this.size.width / 4, this.size.height / 4))) {
			this.look = centerBaseHalfBoardLook(this.look, problem.at);
			this.lookChanged();
		}
		this.session?.setRing(problem);
	}

	//#endregion

	//#region The look

	private layout(force = false): void {
		if (this.disposed) {
			return;
		}
		const size = { width: this.stage.clientWidth, height: this.stage.clientHeight };
		if (!force && size.width === this.size.width && size.height === this.size.height) {
			return;
		}
		this.size = size;
		if (!(size.width > 0) || !(size.height > 0)) {
			return;
		}
		this.painter.setSize(size, PixelRatio.getInstance(getWindow(this.root)).value);
		this.placeFirstPicture();
		// A board that was built while the view had no room is fitted now.
		if (!this.look && this.board) {
			this.fit();
		}
		// Sizing clears what was drawn: it is drawn again in the same frame.
		this.draw();
	}

	private changeLook(change: (look: IBaseHalfBoardLook) => IBaseHalfBoardLook): void {
		if (!this.look) {
			return;
		}
		const next = change(this.look);
		if (next !== this.look) {
			this.look = next;
			this.lookChanged();
		}
	}

	private lookChanged(): void {
		if (this.look) {
			this.controls.setZoom(baseHalfBoardZoom(this.look, this.fitScale));
		}
		this.requestDraw();
	}

	private zoomAt(factor: number, at: IBaseHalfBoardViewPoint): void {
		const limits = { min: this.fitScale * BASEHALF_BOARD_MIN_ZOOM, max: this.fitScale * BASEHALF_BOARD_MAX_ZOOM };
		this.changeLook(look => zoomBaseHalfBoardLook(look, factor, at, this.size, limits));
	}

	requestDraw(): void {
		if (this.drawScheduled || this.disposed || !this.visible) {
			return;
		}
		// One picture for all that changed since the last, and none while nothing changes.
		this.drawScheduled = true;
		getWindow(this.root).requestAnimationFrame(() => {
			if (this.drawScheduled) {
				this.draw();
			}
		});
	}

	private draw(): void {
		this.drawScheduled = false;
		const look = this.look;
		const session = this.session;
		const board = this.board;
		if (this.disposed || !board || !look || !session) {
			return;
		}
		this.drawn = baseHalfBoardDrawing(board, {
			side: look.side,
			...(session.selection ? { selection: session.selection } : {}),
			marks: [...session.problems, ...session.runProblems].flatMap(problem => problem.at ? [problem.at] : []),
			...(session.ring?.at ? { ring: session.ring.at } : {}),
			...(session.lights.size > 0 ? { lights: session.lights } : {}),
			...(session.displays.size > 0 ? { displays: session.displays } : {}),
			...(session.pressed !== undefined ? { pressed: session.pressed } : {})
		});
		this.painter.draw(this.drawn, look);
		const round = (value: number) => Math.round(value * 1e4) / 1e4;
		// What a check of the window reads: from where the board is seen and how large, what is drawn stronger, and where the ring is.
		this.root.setAttribute('data-board-look', [look.side, ...[look.center[0], look.center[1], look.scale].map(round)].join(' '));
		this.root.setAttribute('data-board-strong-pads', String(this.drawn.filter(item => item.kind === 'shape' && item.ink === 'selected' && item.of === 'pad').length));
		if (session.ring?.at) {
			this.root.setAttribute('data-board-ring', `${session.ring.at[0]} ${session.ring.at[1]}`);
		} else {
			this.root.removeAttribute('data-board-ring');
		}
	}

	private applyColors(): void {
		const theme = this.themeService.getColorTheme();
		const selected = theme.getColor(BASEHALF_BOARD_SELECTED);
		const warning = theme.getColor(editorWarningForeground);
		if (selected && warning) {
			this.painter.setColors({ selected: Color.Format.CSS.format(selected), warning: Color.Format.CSS.format(warning) });
		}
	}

	//#endregion

	//#region Running the board

	/** Run, and Stop while the board runs. */
	toggleRun(): void {
		this.host.noteUserInteraction();
		const session = this.session;
		if (!session) {
			return;
		}
		const wanted = session.runWanted;
		const runs = session.toggleRun();
		if (wanted) {
			status(localize('basehalf.board.run.stoppedStatus', "The board stopped"));
		} else if (runs) {
			status(localize('basehalf.board.run.runsStatus', "The board runs"));
		}
	}

	/** What a check of the window reads of the run, once one was asked for: until then the view says nothing of a run. */
	private showRunState(session: BaseHalfBoardSession): void {
		if (session.runAsked) {
			this.root.setAttribute('data-board-run', session.runState);
		}
	}

	private showRunTime(session: BaseHalfBoardSession): void {
		if (session.runState === 'no power') {
			this.controls.setRunTime(baseHalfBoardNoPowerText());
			this.root.removeAttribute('data-board-run-time');
		} else if (session.runState === 'running' && session.runTime) {
			this.controls.setRunTime(baseHalfBoardRunTimeText(session.runTime.time, session.runTime.behind));
			// What a check of the window reads: the board's time, and how far it is behind.
			this.root.setAttribute('data-board-run-time', `${session.runTime.time} ${session.runTime.behind}`);
		} else {
			this.controls.setRunTime(undefined);
			this.root.removeAttribute('data-board-run-time');
		}
	}

	/** The button of a board that runs under a place of the view. */
	private buttonAt(at: IBaseHalfBoardViewPoint): string | undefined {
		const session = this.session;
		if (!session?.running || !this.look || !this.board) {
			return undefined;
		}
		return baseHalfBoardButtonAt(this.board, this.look.side, baseHalfBoardPointAt(this.look, this.size, at));
	}

	/**
	 * The pointer goes down: on a button of a board that runs it presses the
	 * button and selects nothing. The pointer going up, or leaving the part,
	 * lets it go.
	 */
	private pressAt(at: IBaseHalfBoardViewPoint): IBaseHalfWorldViewGrab | undefined {
		const button = this.buttonAt(at);
		const release = button !== undefined ? this.session?.press(button) : undefined;
		if (button === undefined || !release) {
			return undefined;
		}
		this.host.noteUserInteraction();
		return {
			move: next => {
				if (this.buttonAt(next) !== button) {
					release();
				}
			},
			end: () => release()
		};
	}

	//#endregion

	//#region Pointing

	/** A press and release at one place: on a part it selects the part, on a pad its pin and its net, on a trace or a via its net, and on nothing the board. */
	private click(at: IBaseHalfBoardViewPoint): void {
		this.host.noteUserInteraction();
		const look = this.look;
		const board = this.board;
		if (!look || !board) {
			return;
		}
		const point = baseHalfBoardPointAt(look, this.size, at);
		const hit = pickBaseHalfBoard(board, look.side, point, CLICK_SLACK_PIXELS / look.scale);
		this.select(hit ? baseHalfBoardSelectionAt(board, hit, point) : undefined);
	}

	select(selection: IBaseHalfBoardSelection | undefined): void {
		// The view that selects tells Card Detail once, and says it aloud; the other view of the file tells it as it follows.
		this.selecting = true;
		try {
			this.session?.select(selection);
		} finally {
			this.selecting = false;
		}
		this.reportSelection(true);
	}

	/** The words at the bottom of the view: the selected part with its value and its footprint, or the net with the pin of a pad. */
	private showSelected(): void {
		const text = baseHalfBoardSelectedText(this.selection, this.board);
		clearNode(this.selected);
		if (text) {
			append(this.selected, $('span.basehalf-board-view-selected-name')).textContent = text.name;
			for (const more of text.more) {
				append(this.selected, $('span.basehalf-board-view-selected-more')).textContent = more;
			}
			this.selected.setAttribute('aria-label', [text.name, ...text.more].join(', '));
		}
		this.selected.classList.toggle('hidden', !text);
	}

	/** Tells Card Detail what agents see of the board, and says a new selection to what reads the window aloud. */
	private reportSelection(announce: boolean): void {
		const told = baseHalfBoardSelectionForAgents(this.path, this.selection);
		this.host.setSelectionForAgents(told);
		if (announce) {
			const label = baseHalfBoardPartLabel(told.board);
			status(label !== undefined
				? localize('basehalf.board.selectedStatus', "Selected {0}", label)
				: localize('basehalf.board.nothingSelectedStatus', "Nothing selected on the board"));
		}
	}

	//#endregion

	//#region The keyboard

	private onKeyDown(event: KeyboardEvent): void {
		if (event.defaultPrevented || event.isComposing) {
			return;
		}
		// Escape clears a selection and a ring first; with neither it goes on to Card Detail, which closes.
		if (event.key === 'Escape' && (this.selection || this.ring)) {
			event.preventDefault();
			this.select(undefined);
			return;
		}
		if (event.target !== this.stage || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
			return;
		}
		// The arrow keys move the board, as a scroll does for who has no pointer: the key's own way is what comes into view.
		const move: BaseHalfBoardVec2 | undefined = event.key === 'ArrowLeft' ? [1, 0] : event.key === 'ArrowRight' ? [-1, 0] : event.key === 'ArrowUp' ? [0, 1] : event.key === 'ArrowDown' ? [0, -1] : undefined;
		if (move && this.look) {
			event.preventDefault();
			this.changeLook(look => panBaseHalfBoardLook(look, move[0] * ARROW_KEY_PIXELS, move[1] * ARROW_KEY_PIXELS));
		}
	}

	private lostKeyboard(): void {
		if (BaseHalfBoardView.withKeyboard === this) {
			BaseHalfBoardView.withKeyboard = undefined;
		}
		this.hasKeyboard.reset();
	}

	//#endregion
}
