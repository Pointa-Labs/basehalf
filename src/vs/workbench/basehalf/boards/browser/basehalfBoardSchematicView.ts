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
import { basename } from '../../../../base/common/resources.js';
import { localize } from '../../../../nls.js';
import { BaseHalfBoardVec2, IBaseHalfBoardFileError } from '../../../../platform/basehalfBoards/common/basehalfBoardFormat.js';
import { IBaseHalfBoardSchematic } from '../../../../platform/basehalfBoards/common/basehalfBoardSchematic.js';
import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { IContextKey, IContextKeyService } from '../../../../platform/contextkey/common/contextkey.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import { editorBackground, editorWarningForeground } from '../../../../platform/theme/common/colorRegistry.js';
import { IThemeService } from '../../../../platform/theme/common/themeService.js';
import { baseHalfBoardPartLabel } from '../../agentArea/common/basehalfAgentSelection.js';
import { IBaseHalfCardDetailHost, IBaseHalfCardDetailSurfaceInstance } from '../../cardDetail/browser/basehalfCardDetailSurface.js';
import { IBaseHalfCardDetailState } from '../../navigation/common/basehalfCanvasNavigation.js';
import { BaseHalfSetting } from '../../shell/common/basehalfConfiguration.js';
import { BASEHALF_SCHEMATIC_FLAG, BASEHALF_SCHEMATIC_HIGH, BASEHALF_SCHEMATIC_LINE, BASEHALF_SCHEMATIC_LIT, BASEHALF_SCHEMATIC_LOW, BASEHALF_SCHEMATIC_SELECTED } from '../../ui/common/basehalfColors.js';
import { IBaseHalfWorldViewGrab, installBaseHalfWorldViewGestures } from '../../worlds/browser/basehalfWorldViewGestures.js';
import { baseHalfBoardNoPowerText, baseHalfBoardRunTimeText } from '../../worlds/common/basehalfRunText.js';
import { BASEHALF_BOARD_MAX_ZOOM, BASEHALF_BOARD_MIN_ZOOM, BASEHALF_BOARD_ZOOM_STEP, IBaseHalfBoardViewPoint, IBaseHalfBoardViewSize } from '../common/basehalfBoardLook.js';
import { baseHalfBoardSchematicAmps, baseHalfBoardSchematicDrawing, BaseHalfBoardSchematicDrawItem, baseHalfBoardSchematicLevel, baseHalfBoardSchematicMotion, baseHalfBoardSchematicVolts } from '../common/basehalfBoardSchematicDrawing.js';
import {
	baseHalfBoardSchematicLookShows,
	baseHalfBoardSchematicPointAt,
	fitBaseHalfBoardSchematicLook,
	IBaseHalfBoardSchematicLook,
	panBaseHalfBoardSchematicLook,
	zoomBaseHalfBoardSchematicLook
} from '../common/basehalfBoardSchematicLook.js';
import { baseHalfBoardSchematicPlaceOf, pickBaseHalfBoardSchematic } from '../common/basehalfBoardSchematicPicking.js';
import { baseHalfBoardFileErrorLine, baseHalfBoardSelectedText, baseHalfBoardSelectionForAgents, IBaseHalfBoardProblem, IBaseHalfBoardSelection } from '../common/basehalfBoardViewState.js';
import { BaseHalfBoardSession, IBaseHalfBoardSessionChange, IBaseHalfBoardSessions } from './basehalfBoardSession.js';
import { BaseHalfBoardSchematicCanvasPainter, IBaseHalfBoardSchematicPainter } from './basehalfBoardSchematicPainter.js';
import { BaseHalfBoardStrip } from './basehalfBoardStrip.js';
import { BaseHalfBoardView, BaseHalfBoardViewFocusContext } from './basehalfBoardView.js';
import { BaseHalfBoardViewControls, IBaseHalfBoardKeyboardView } from './basehalfBoardViewControls.js';

/** The projection of Card Detail that shows a board's schematic (docs/specs/schematic.md). */
export const BASEHALF_BOARD_SCHEMATIC_PROJECTION_ID = 'schematic';

/** Card Detail is told that the view is drawn after this long also while the first schematic is laid out. */
const FIRST_WAIT_MS = 500;
/** The view says that it is drawing the copper once a build took this long, as the board view does. */
const WORKING_AFTER_MS = 1000;
const ARROW_KEY_PIXELS = 40;
/** A click this many pixels beside a line still meets it. */
const CLICK_SLACK_PIXELS = 4;
const RING_MARGIN_PIXELS = 48;

/** Makes what draws the schematic. Tests give one that needs no canvas. */
export type BaseHalfBoardSchematicPainterFactory = () => IBaseHalfBoardSchematicPainter;

/**
 * The schematic of a board in Card Detail (docs/specs/schematic.md): the
 * schematic BaseHalf lays out from the board file's parts and nets, drawn
 * flat, moved, zoomed, and pointed in. It shows its file's session
 * (basehalfBoardSession.ts), which the board view of the same file shares:
 * one selection, one ring of the strip, and one run, which the schematic
 * draws by the states of its nets and parts.
 */
export class BaseHalfBoardSchematicView extends Disposable implements IBaseHalfCardDetailSurfaceInstance, IBaseHalfBoardKeyboardView {

	readonly drawsInTransitions = true;

	readonly root: HTMLElement;
	private readonly stage: HTMLElement;
	private readonly strip: BaseHalfBoardStrip;
	private readonly notice: HTMLElement;
	private readonly fileErrors: HTMLElement;
	private readonly selected: HTMLElement;
	private readonly working: HTMLElement;
	/** What the pointer is over while the board runs: a part's current, or a net's state. */
	private readonly reading: HTMLElement;
	private readonly controls: BaseHalfBoardViewControls;
	private readonly hasKeyboard: IContextKey<boolean>;
	private readonly painter: IBaseHalfBoardSchematicPainter;
	private sessionReference: IReference<BaseHalfBoardSession> | undefined;
	private readonly sessionListener = this._register(new MutableDisposable());
	private path = '';
	private workingTimer: number | undefined;
	/** Whether Card Detail shows the view: it draws only then, and draws again when it is shown. */
	private visible = true;
	/** Where the pointer is over the sheet, while it is. */
	private pointer: IBaseHalfBoardViewPoint | undefined;

	look: IBaseHalfBoardSchematicLook | undefined;
	private fitScale = 1;
	size: IBaseHalfBoardViewSize = { width: 0, height: 0 };
	/** What was drawn last, for a check of the view. */
	drawn: readonly BaseHalfBoardSchematicDrawItem[] = [];
	private drawScheduled = false;
	private disposed = false;
	/** While the view's own click changes the selection. */
	private selecting = false;

	constructor(
		container: HTMLElement,
		public readonly host: IBaseHalfCardDetailHost,
		createPainter: BaseHalfBoardSchematicPainterFactory | undefined,
		@IBaseHalfBoardSessions private readonly sessions: IBaseHalfBoardSessions,
		@IThemeService private readonly themeService: IThemeService,
		@IConfigurationService private readonly configurationService: IConfigurationService,
		@IContextKeyService contextKeyService: IContextKeyService,
		@IInstantiationService instantiationService: IInstantiationService
	) {
		super();
		this.root = append(container, $('.basehalf-board-view.basehalf-board-schematic'));
		this.stage = append(this.root, $('.basehalf-board-view-stage'));
		this.stage.tabIndex = 0;
		this.stage.setAttribute('role', 'application');
		this.painter = (createPainter ?? (() => new BaseHalfBoardSchematicCanvasPainter()))();
		this.painter.element.setAttribute('aria-hidden', 'true');
		this.stage.appendChild(this.painter.element);
		this.strip = this._register(new BaseHalfBoardStrip(this.root, problem => this.showPlaceOf(problem)));
		this.notice = append(this.root, $('.basehalf-board-view-notice.hidden'));
		this.fileErrors = append(this.root, $('.basehalf-board-view-file-errors.hidden'));
		this.selected = append(this.root, $('.basehalf-board-view-selected.hidden'));
		this.selected.setAttribute('data-testid', 'schematic-selected');
		this.working = append(this.root, $('.basehalf-board-view-working.hidden'));
		this.working.setAttribute('role', 'status');
		this.working.textContent = localize('basehalf.board.working', "Drawing the copper");
		this.reading = append(this.root, $('.basehalf-board-schematic-reading.hidden'));
		this.reading.setAttribute('aria-hidden', 'true');
		const chrome = append(this.root, $('.basehalf-board-view-chrome'));
		this.controls = this._register(instantiationService.createInstance(BaseHalfBoardViewControls, chrome, {
			zoomBy: steps => this.zoomBy(steps),
			fit: () => this.fit(),
			showSide: () => undefined,
			toggleRun: () => this.toggleRun()
		}, false));

		this._register(installBaseHalfWorldViewGestures(this.stage, {
			press: at => this.pressAt(at),
			beginTurn: () => undefined,
			turn: () => undefined,
			pan: (dx, dy) => this.changeLook(look => panBaseHalfBoardSchematicLook(look, dx, dy)),
			zoom: (factor, at) => this.zoomAt(factor, at),
			click: at => this.click(at),
			wheelZooms: () => this.configurationService.getValue(BaseHalfSetting.CanvasWheel) === 'zoom'
		}));
		this._register(addDisposableListener(this.root, 'keydown', (event: KeyboardEvent) => this.onKeyDown(event)));
		this._register(addDisposableListener(this.stage, 'pointermove', (event: PointerEvent) => {
			const box = this.stage.getBoundingClientRect();
			this.pointer = { x: event.clientX - box.left, y: event.clientY - box.top };
			this.stage.classList.toggle('over-button', this.buttonAt(this.pointer) !== undefined);
			this.showReading();
		}));
		this._register(addDisposableListener(this.stage, 'pointerleave', () => {
			this.pointer = undefined;
			this.stage.classList.remove('over-button');
			this.showReading();
		}));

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

	get session(): BaseHalfBoardSession | undefined {
		return this.sessionReference?.object;
	}

	get schematic(): IBaseHalfBoardSchematic | undefined {
		return this.session?.schematic;
	}

	get selection(): IBaseHalfBoardSelection | undefined {
		return this.session?.selection;
	}

	async open(state: IBaseHalfCardDetailState): Promise<void> {
		this.path = state.relativePath;
		this.stage.setAttribute('aria-label', localize('basehalf.board.schematicName', "Schematic {0}", basename(state.resource)));
		this.host.setSaveStatus('saved');
		const reference = this.sessionReference = this.sessions.acquire(state.resource, state.relativePath);
		const session = reference.object;
		session.attach(this);
		if (this.visible) {
			session.setVisible(this, true);
		}
		this.sessionListener.value = session.onDidChange(change => this.follow(change));
		this.reportSelection(false);
		this.follow({ built: true, building: true, schematic: true, strip: true, run: true, frame: true, serial: true, pressed: true, selection: true });
		if (session.schematic) {
			return;
		}
		const targetWindow = getWindow(this.root);
		let waiting: number | undefined;
		await Promise.race([
			session.whenSchematic().finally(() => targetWindow.clearTimeout(waiting)),
			new Promise<void>(resolve => waiting = targetWindow.setTimeout(resolve, FIRST_WAIT_MS))
		]);
	}

	activate(): void { }

	applySelection(): void { }

	setVisible(visible: boolean): void {
		this.visible = visible;
		this.session?.setVisible(this, visible);
		if (visible) {
			this.layout();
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
		this.sessionReference?.dispose();
		this.sessionReference = undefined;
		this.painter.dispose();
		super.dispose();
		this.root.remove();
	}

	zoomBy(steps: number): void {
		this.zoomAt(Math.pow(BASEHALF_BOARD_ZOOM_STEP, steps), { x: this.size.width / 2, y: this.size.height / 2 });
	}

	/** Fits the sheet to the view. */
	fit(): void {
		const schematic = this.schematic;
		const look = schematic ? fitBaseHalfBoardSchematicLook(schematic.size, this.size) : undefined;
		if (look) {
			this.look = look;
			this.fitScale = look.scale;
			this.lookChanged();
		}
	}

	//#region What the session says

	private follow(change: IBaseHalfBoardSessionChange): void {
		const session = this.session;
		if (this.disposed || !session) {
			return;
		}
		if (change.building) {
			this.setWorking(session.building);
		}
		if (change.built || change.schematic) {
			this.showState(session);
		}
		if (change.strip || change.built || change.schematic) {
			this.strip.showLines(session, session.schematicFailure !== undefined ? localize('basehalf.board.schematicFailed', "The schematic could not be drawn: {0}", session.schematicFailure) : undefined);
		}
		if (change.serial || change.built) {
			this.strip.showSerial(session);
		}
		if (change.run || change.built || change.schematic) {
			this.controls.setRunnable(session.board !== undefined && session.runnable);
			this.controls.setRunning(session.runWanted);
			if (session.runAsked) {
				this.root.setAttribute('data-board-run', session.runState);
			}
		}
		if (change.frame || change.run) {
			this.showRunTime(session);
			this.root.setAttribute('data-schematic-states', String(session.nets.size));
			this.showReading();
		}
		if (change.pressed) {
			if (session.pressed !== undefined) {
				this.root.setAttribute('data-board-pressed', session.pressed);
			} else {
				this.root.removeAttribute('data-board-pressed');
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

	/** What takes the place of the schematic, or the schematic. */
	private showState(session: BaseHalfBoardSession): void {
		this.root.setAttribute('data-board-state', session.schematic ? 'built' : session.state);
		const schematic = session.schematic;
		if (schematic) {
			this.fileErrors.classList.add('hidden');
			this.notice.classList.add('hidden');
			this.stage.classList.remove('hidden');
			this.controls.setVisible(true);
			this.controls.setEnabled(true);
			this.layout();
			// The look stays through a new layout of the file; the first is fitted.
			if (!this.look) {
				this.fit();
			}
			// What a check of the window reads: how many symbols, and how long the worker took to lay them out.
			this.root.setAttribute('data-schematic-symbols', String(schematic.symbols.length));
			this.root.setAttribute('data-schematic-took', String(Math.round((session.schematicTook ?? 0) * 10) / 10));
			this.showSelected();
			this.draw();
			return;
		}
		this.stage.classList.add('hidden');
		this.controls.setVisible(false);
		if (session.state === 'fileErrors' && session.fileErrors) {
			this.showFileErrors(session.fileErrors);
		} else if (session.state === 'missing') {
			this.fileErrors.classList.add('hidden');
			this.notice.textContent = session.missing ?? '';
			this.notice.classList.remove('hidden');
		} else {
			this.fileErrors.classList.add('hidden');
			this.notice.classList.add('hidden');
		}
	}

	private showFileErrors(errors: readonly IBaseHalfBoardFileError[]): void {
		this.notice.classList.add('hidden');
		clearNode(this.fileErrors);
		const heading = append(this.fileErrors, $('.basehalf-board-view-file-errors-heading'));
		heading.textContent = errors.length === 1
			? localize('basehalf.board.schematicFileError', "This schematic is not drawn: its board file has an error.")
			: localize('basehalf.board.schematicFileErrors', "This schematic is not drawn: its board file has {0} errors.", errors.length);
		const list = append(this.fileErrors, $('ul.basehalf-board-view-file-errors-list'));
		for (const error of errors) {
			const line = baseHalfBoardFileErrorLine(error);
			const item = append(list, $('li'));
			append(item, $('span.basehalf-board-view-file-error-place')).textContent = line.place;
			append(item, $('span.basehalf-board-view-file-error-message')).textContent = line.message;
		}
		this.fileErrors.classList.remove('hidden');
	}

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

	/** A click on a line of the strip puts the ring around its place in the schematic, and moves the view there when it is outside it. */
	private showPlaceOf(problem: IBaseHalfBoardProblem): void {
		const session = this.session;
		const schematic = this.schematic;
		const place = schematic ? baseHalfBoardSchematicPlaceOf(problem, session?.board, schematic) : undefined;
		if (!place) {
			return;
		}
		this.host.noteUserInteraction();
		if (this.look && !baseHalfBoardSchematicLookShows(this.look, this.size, place, Math.min(RING_MARGIN_PIXELS, this.size.width / 4, this.size.height / 4))) {
			this.look = { ...this.look, center: place };
			this.lookChanged();
		}
		session?.setRing(problem);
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
		if (!this.look && this.schematic) {
			this.fit();
		}
		this.draw();
	}

	private changeLook(change: (look: IBaseHalfBoardSchematicLook) => IBaseHalfBoardSchematicLook): void {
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
			this.controls.setZoom(this.fitScale > 0 ? this.look.scale / this.fitScale : 1);
		}
		this.showReading();
		this.requestDraw();
	}

	private zoomAt(factor: number, at: IBaseHalfBoardViewPoint): void {
		const limits = { min: this.fitScale * BASEHALF_BOARD_MIN_ZOOM, max: this.fitScale * BASEHALF_BOARD_MAX_ZOOM };
		this.changeLook(look => zoomBaseHalfBoardSchematicLook(look, factor, at, this.size, limits));
	}

	requestDraw(): void {
		if (this.drawScheduled || this.disposed || !this.visible) {
			return;
		}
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
		const schematic = this.schematic;
		if (this.disposed || !schematic || !look || !session) {
			return;
		}
		const marks = [...session.problems, ...session.runProblems].flatMap(problem => {
			const place = problem.at ? baseHalfBoardSchematicPlaceOf(problem, session.board, schematic) : undefined;
			return place ? [place] : [];
		});
		const ring = session.ring ? baseHalfBoardSchematicPlaceOf(session.ring, session.board, schematic) : undefined;
		const running = session.runState === 'running' || session.runState === 'no power';
		this.drawn = baseHalfBoardSchematicDrawing(schematic, {
			...(session.selection ? { selection: session.selection } : {}),
			marks,
			...(ring ? { ring } : {}),
			...(running ? { run: { nets: session.nets, parts: session.parts, lights: session.lights, displays: session.displays, ...(session.pressed !== undefined ? { pressed: session.pressed } : {}) } } : {})
		});
		this.painter.draw(this.drawn, look);
		const round = (value: number) => Math.round(value * 1e4) / 1e4;
		// What a check of the window reads: where the sheet is seen from and how large, and where the ring is.
		this.root.setAttribute('data-schematic-look', [look.center[0], look.center[1], look.scale].map(round).join(' '));
		if (ring) {
			this.root.setAttribute('data-schematic-ring', `${round(ring[0])} ${round(ring[1])}`);
		} else {
			this.root.removeAttribute('data-schematic-ring');
		}
	}

	private applyColors(): void {
		const theme = this.themeService.getColorTheme();
		// Every colour of the schematic is registered with a value for each kind of theme.
		const css = (id: string) => Color.Format.CSS.formatHexA(theme.getColor(id) ?? Color.transparent, true);
		this.painter.setColors({
			line: css(BASEHALF_SCHEMATIC_LINE), flag: css(BASEHALF_SCHEMATIC_FLAG), selected: css(BASEHALF_SCHEMATIC_SELECTED),
			high: css(BASEHALF_SCHEMATIC_HIGH), low: css(BASEHALF_SCHEMATIC_LOW), unknown: css(BASEHALF_SCHEMATIC_LINE),
			lit: css(BASEHALF_SCHEMATIC_LIT), warning: css(editorWarningForeground), paper: css(editorBackground)
		});
	}

	//#endregion

	//#region Running the board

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

	private showRunTime(session: BaseHalfBoardSession): void {
		if (session.runState === 'no power') {
			this.controls.setRunTime(baseHalfBoardNoPowerText());
		} else if (session.runState === 'running' && session.runTime) {
			this.controls.setRunTime(baseHalfBoardRunTimeText(session.runTime.time, session.runTime.behind));
		} else {
			this.controls.setRunTime(undefined);
		}
	}

	/** The button of a running board whose symbol holds a place of the view. */
	private buttonAt(at: IBaseHalfBoardViewPoint): string | undefined {
		const session = this.session;
		const schematic = this.schematic;
		if (!session?.running || !this.look || !schematic) {
			return undefined;
		}
		const point = baseHalfBoardSchematicPointAt(this.look, this.size, at);
		const symbol = schematic.symbols.find(each => each.contact && point[0] >= each.body[0] - 0.3 && point[0] <= each.body[2] + 0.3 && point[1] >= each.body[1] - 0.3 && point[1] <= each.body[3] + 0.3);
		return symbol && session.board?.parts.some(part => part.name === symbol.part && part.model === 'button') ? symbol.part : undefined;
	}

	/** The pointer goes down on a button of a running board: it presses it and selects nothing, as in the board view. */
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

	/**
	 * Under the pointer, while the board runs: the current of the part, or the
	 * state of the net, beside the pointer (docs/specs/schematic.md, "A run in
	 * the schematic").
	 */
	private showReading(): void {
		const text = this.pointer ? this.readingAt(this.pointer) : undefined;
		this.reading.classList.toggle('hidden', text === undefined);
		if (text === undefined || !this.pointer) {
			return;
		}
		this.reading.textContent = text;
		this.reading.style.left = `${Math.round(this.pointer.x + 14)}px`;
		this.reading.style.top = `${Math.round(this.pointer.y + 14)}px`;
	}

	private readingAt(at: IBaseHalfBoardViewPoint): string | undefined {
		const session = this.session;
		const schematic = this.schematic;
		if (!session || !schematic || !this.look || (session.runState !== 'running')) {
			return undefined;
		}
		const hit = pickBaseHalfBoardSchematic(schematic, baseHalfBoardSchematicPointAt(this.look, this.size, at), CLICK_SLACK_PIXELS / this.look.scale);
		return hit ? this.stateOf(hit) : undefined;
	}

	/** What a running board says of a part or a net: `R2: 9.81 mA`, `LED: high, 1.92 V`. */
	private stateOf(selection: IBaseHalfBoardSelection): string | undefined {
		const session = this.session;
		if (!session) {
			return undefined;
		}
		if (selection.part !== undefined) {
			const state = session.parts.get(selection.part);
			const said = [state?.amps !== undefined ? baseHalfBoardSchematicAmps(state.amps) : undefined, baseHalfBoardSchematicMotion(state)].filter((each): each is string => each !== undefined);
			return said.length > 0 ? `${selection.part}: ${said.join(', ')}` : undefined;
		}
		if (selection.net !== undefined) {
			const state = session.nets.get(selection.net);
			if (!state) {
				return undefined;
			}
			const said = baseHalfBoardSchematicLevel(state);
			const level = said === 'high' ? localize('basehalf.board.schematic.high', "high")
				: said === 'low' ? localize('basehalf.board.schematic.low', "low")
					: said === 'no level' ? localize('basehalf.board.schematic.unknown', "no level")
						: localize('basehalf.board.schematic.switching', "switching, high {0}% of the time", said.switching);
			return `${selection.net}: ${[level, state.volts !== undefined ? baseHalfBoardSchematicVolts(state.volts) : undefined].filter(Boolean).join(', ')}`;
		}
		return undefined;
	}

	//#endregion

	//#region Pointing

	private click(at: IBaseHalfBoardViewPoint): void {
		this.host.noteUserInteraction();
		const look = this.look;
		const schematic = this.schematic;
		if (!look || !schematic) {
			return;
		}
		this.select(pickBaseHalfBoardSchematic(schematic, baseHalfBoardSchematicPointAt(look, this.size, at), CLICK_SLACK_PIXELS / look.scale));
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

	/** The words at the bottom of the view, as the board view says them, and what a running board says of it. */
	private showSelected(): void {
		const selection = this.selection;
		const text = baseHalfBoardSelectedText(selection, this.session?.board);
		clearNode(this.selected);
		if (text) {
			append(this.selected, $('span.basehalf-board-view-selected-name')).textContent = text.name;
			const state = selection && this.session?.runState === 'running' ? this.stateOf(selection) : undefined;
			const more = [...text.more, ...(state !== undefined ? [state.slice(state.indexOf(': ') + 2)] : [])];
			for (const each of more) {
				append(this.selected, $('span.basehalf-board-view-selected-more')).textContent = each;
			}
			this.selected.setAttribute('aria-label', [text.name, ...more].join(', '));
		}
		this.selected.classList.toggle('hidden', !text);
	}

	/** Tells Card Detail what agents see of the board in its schematic, and says a new selection to what reads the window aloud. */
	private reportSelection(announce: boolean): void {
		const told = baseHalfBoardSelectionForAgents(this.path, this.selection, 'schematic');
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
		if (event.key === 'Escape' && (this.selection || this.session?.ring)) {
			event.preventDefault();
			this.select(undefined);
			return;
		}
		if (event.target !== this.stage || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
			return;
		}
		const move: BaseHalfBoardVec2 | undefined = event.key === 'ArrowLeft' ? [1, 0] : event.key === 'ArrowRight' ? [-1, 0] : event.key === 'ArrowUp' ? [0, 1] : event.key === 'ArrowDown' ? [0, -1] : undefined;
		if (move && this.look) {
			event.preventDefault();
			this.changeLook(look => panBaseHalfBoardSchematicLook(look, move[0] * ARROW_KEY_PIXELS, move[1] * ARROW_KEY_PIXELS));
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
