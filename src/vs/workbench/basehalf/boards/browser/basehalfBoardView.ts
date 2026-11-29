/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import './media/basehalfBoardView.css';
import { $, addDisposableListener, append, clearNode, getWindow, trackFocus } from '../../../../base/browser/dom.js';
import { PixelRatio } from '../../../../base/browser/pixelRatio.js';
import { status } from '../../../../base/browser/ui/aria/aria.js';
import { RunOnceScheduler } from '../../../../base/common/async.js';
import { Color } from '../../../../base/common/color.js';
import { getErrorMessage } from '../../../../base/common/errors.js';
import { Disposable, DisposableMap, DisposableStore, toDisposable } from '../../../../base/common/lifecycle.js';
import { FileAccess } from '../../../../base/common/network.js';
import { basename, dirname, isEqual, resolvePath } from '../../../../base/common/resources.js';
import { URI } from '../../../../base/common/uri.js';
import { localize } from '../../../../nls.js';
import { readBaseHalfBoardFirmware } from '../../../../platform/basehalfBoards/common/basehalfBoardFirmware.js';
import { BaseHalfBoardSide, BaseHalfBoardVec2, IBaseHalfBoardFileError } from '../../../../platform/basehalfBoards/common/basehalfBoardFormat.js';
import { IBaseHalfBoardRunnerFinding } from '../../../../platform/basehalfBoards/common/basehalfBoardRun.js';
import { BaseHalfBoardNetlistFile } from '../../../../platform/basehalfBoards/common/basehalfBoardRunFiles.js';
import { BASEHALF_WORLD_PICTURE_FILL } from '../../../../platform/basehalfWorlds/common/basehalfWorldPicture.js';
import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { IContextKey, IContextKeyService, RawContextKey } from '../../../../platform/contextkey/common/contextkey.js';
import { FileOperationResult, IFileService, toFileOperationResult } from '../../../../platform/files/common/files.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import { ILogService } from '../../../../platform/log/common/log.js';
import { editorWarningForeground } from '../../../../platform/theme/common/colorRegistry.js';
import { IThemeService } from '../../../../platform/theme/common/themeService.js';
import { baseHalfBoardPartLabel } from '../../agentArea/common/basehalfAgentSelection.js';
import { IBaseHalfCardDetailHost, IBaseHalfCardDetailSurfaceInstance } from '../../cardDetail/browser/basehalfCardDetailSurface.js';
import { IBaseHalfCardDetailState } from '../../navigation/common/basehalfCanvasNavigation.js';
import { BaseHalfSetting } from '../../shell/common/basehalfConfiguration.js';
import { BASEHALF_BOARD_SELECTED } from '../../ui/common/basehalfColors.js';
import { IBaseHalfWorldViewGrab, installBaseHalfWorldViewGestures } from '../../worlds/browser/basehalfWorldViewGestures.js';
import { IBaseHalfWorldSharedFiles } from '../../../../platform/basehalfWorlds/common/basehalfWorldShared.js';
import { addBaseHalfBoardSerial, baseHalfBoardNoPowerText, baseHalfBoardRunTimeText, baseHalfBoardSerialLabel, baseHalfBoardSerialShown, IBaseHalfBoardSerialLine } from '../../worlds/common/basehalfRunText.js';
import { BaseHalfWorldFileReads, baseHalfWorldReadVersion, IBaseHalfWorldUsedFileRead } from '../../worlds/common/basehalfWorldUsedFiles.js';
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
import { baseHalfBoardButtonAt, baseHalfBoardRunnable, baseHalfBoardRunProblems, baseHalfBoardRunUnknownLines } from '../common/basehalfBoardRunState.js';
import {
	baseHalfBoardFileErrorLine,
	baseHalfBoardProblems,
	baseHalfBoardSelectedText,
	baseHalfBoardSelectionAt,
	baseHalfBoardSelectionForAgents,
	IBaseHalfBoardProblem,
	IBaseHalfBoardSelection,
	keepBaseHalfBoardSelection
} from '../common/basehalfBoardViewState.js';
import { BaseHalfBoardRunFrame, BaseHalfBoardRunStarted, IBaseHalfBoardBuiltData, IBaseHalfBoardRunUnknownData } from '../common/basehalfBoardWorkerProtocol.js';
import { baseHalfBoardFileText, baseHalfBoardVersion } from '../common/basehalfBoards.js';
import { IBaseHalfBoardBuilt, IBaseHalfBoardEngineService, IBaseHalfBoardRun } from './basehalfBoardEngineService.js';
import { IBaseHalfBoardCardPicture, IBaseHalfBoardPictureService } from './basehalfBoardPictures.js';
import { BaseHalfBoardViewControls } from './basehalfBoardViewControls.js';
import { BaseHalfBoardCanvasPainter, IBaseHalfBoardViewPainter } from './basehalfBoardViewPainter.js';

/** The board view has the keyboard: the keys that zoom then zoom the board (each part zooms by itself, rule 1). */
export const BaseHalfBoardViewFocusContext = new RawContextKey<boolean>('basehalfBoardViewFocus', false, localize('basehalf.board.focus', "Whether the board view has the keyboard"));

/** How long the view waits for more changes of its file before it reads it again. */
const FILE_CHANGE_DELAY_MS = 100;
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
/** A firmware file is text that a compiler wrote: a larger one is not read. */
const FIRMWARE_MAX_BYTES = 4 * 1024 * 1024;
/** A netlist file is text that a synthesizer wrote: a larger one is not read. */
const NETLIST_MAX_BYTES = 16 * 1024 * 1024;

/**
 * Where a run of the view's board stands (docs/specs/board-running.md, "A
 * run in the board view"): no run is wanted; one is wanted and has not begun,
 * or cannot begin until a file changes; the board runs; or it has no power.
 */
type BoardRunState = 'off' | 'waiting' | 'running' | 'no power';

/** Makes what draws the board. Tests give one that needs no canvas. */
export type BaseHalfBoardViewPainterFactory = () => IBaseHalfBoardViewPainter;

/** What takes the place of the board, or stands with it. */
type BoardViewState = 'building' | 'built' | 'fileErrors' | 'failed' | 'missing';

/**
 * The board view of Card Detail (docs/specs/boards.md, "The board view"): a
 * board file built by the engine and drawn flat, so that it can be moved,
 * zoomed, turned over, and pointed in. It follows its file and the files
 * that one shares sizes with: when one of them changes it builds again and
 * keeps the place, the zoom, the side, and, by its name, what is selected.
 * What is selected is what agents see. A board with a microcontroller and
 * its firmware, with logic of its own, or with both runs in the view
 * (docs/specs/board-running.md, "A run in the board view"): its lights are
 * drawn lit, its buttons are pressed with the pointer, and what it sends
 * and what the run finds stand in the strip.
 */
export class BaseHalfBoardView extends Disposable implements IBaseHalfCardDetailSurfaceInstance {

	/** The view that has the keyboard, which the keys that zoom act on. */
	static withKeyboard: BaseHalfBoardView | undefined;

	readonly drawsInTransitions = true;

	readonly root: HTMLElement;
	/** Where the board is drawn, and what holds the keyboard. */
	private readonly stage: HTMLElement;
	private readonly problemsStrip: HTMLElement;
	/** The lines of the strip, and under them what a running board sends. */
	private readonly problemLines: HTMLElement;
	private readonly serialBox: HTMLElement;
	private readonly serialTexts = new Map<string, { readonly label: HTMLElement; readonly text: HTMLElement }>();
	private readonly notice: HTMLElement;
	private readonly fileErrors: HTMLElement;
	private readonly selected: HTMLElement;
	private readonly working: HTMLElement;
	private readonly controls: BaseHalfBoardViewControls;
	private readonly hasKeyboard: IContextKey<boolean>;
	private readonly problemListeners = this._register(new DisposableStore());

	private readonly painter: IBaseHalfBoardViewPainter;
	/** The card's picture, which stands for the board until its first build is drawn. */
	private firstPicture: { readonly element: HTMLImageElement; readonly picture: NonNullable<IBaseHalfBoardCardPicture['picture']> } | undefined;
	private resource: URI | undefined;
	private path = '';
	private engineKey: string | undefined;
	/** The version of the file, and of the files it shares sizes with, that is shown or was last tried. */
	private shownVersion: string | undefined;
	/** The files the shown board shares sizes with, which the view follows as its own file (docs/specs/worlds.md, "Sizes that files share"). */
	private sharedFiles: readonly URI[] = [];
	private readonly sharedWatches = this._register(new DisposableMap<string>());
	private loads = 0;
	private builds = 0;
	private workingTimer: number | undefined;

	/** The board of the last build. */
	board: IBaseHalfBoardBuiltData | undefined;
	problems: readonly IBaseHalfBoardProblem[] = [];
	/** The line of the strip whose place has the ring. */
	ring: IBaseHalfBoardProblem | undefined;
	look: IBaseHalfBoardLook | undefined;
	/** The side that is looked at, also before a board is drawn. */
	private side: BaseHalfBoardSide = 'top';
	/** The scale at which the board last fitted the view: the control's 100%. */
	private fitScale = 1;
	size: IBaseHalfBoardViewSize = { width: 0, height: 0 };
	selection: IBaseHalfBoardSelection | undefined;
	private engineFailure: string | undefined;
	/** The text of the board file that the board in view was built from: what a run runs. */
	private builtText: string | undefined;
	/** The files that text shares sizes with, as they were read for the build: a run reads the board with them too. */
	private builtShared: IBaseHalfWorldSharedFiles | undefined;
	/** Whether the board is to run: from Run until Stop, through every change of its files. */
	private runWanted = false;
	runState: BoardRunState = 'off';
	/** The run in the engine's worker, while there is one. */
	private run: IBaseHalfBoardRun | undefined;
	/** Counts the starts of a run, so that what a start before this one reads or hears is let go. */
	private runStarts = 0;
	/** The part of the microcontroller that runs: nothing for a board that runs logic alone. */
	private runChip: string | undefined;
	/** The lights that are lit, each with its strength. */
	readonly lights = new Map<string, number>();
	/** The button the pointer holds down. */
	pressed: string | undefined;
	private runFindings: IBaseHalfBoardRunnerFinding[] = [];
	runProblems: readonly IBaseHalfBoardProblem[] = [];
	/** What the run says that is no finding: the logic parts whose outputs are not known, each a line with the part as its place. */
	runNotes: readonly IBaseHalfBoardProblem[] = [];
	/** Why a run cannot begin, or ended by itself. */
	private runLine: string | undefined;
	serial: readonly IBaseHalfBoardSerialLine[] = [];
	/** The files of the run beside the board file, its firmware and its netlists, which are followed while a run is wanted. */
	private runFiles: readonly URI[] = [];
	private readonly runFileWatches = this._register(new DisposableMap<string>());
	private readonly runFileChanged = this._register(new RunOnceScheduler(() => this.startRunAgain(), FILE_CHANGE_DELAY_MS));
	/** What was drawn last, for a check of the view. */
	drawn: readonly BaseHalfBoardDrawItem[] = [];
	private drawScheduled = false;
	private disposed = false;

	constructor(
		container: HTMLElement,
		public readonly host: IBaseHalfCardDetailHost,
		createPainter: BaseHalfBoardViewPainterFactory | undefined,
		@IFileService private readonly fileService: IFileService,
		@IBaseHalfBoardEngineService private readonly engineService: IBaseHalfBoardEngineService,
		@IBaseHalfBoardPictureService private readonly pictureService: IBaseHalfBoardPictureService,
		@IThemeService private readonly themeService: IThemeService,
		@IConfigurationService private readonly configurationService: IConfigurationService,
		@IContextKeyService contextKeyService: IContextKeyService,
		@IInstantiationService instantiationService: IInstantiationService,
		@ILogService private readonly logService: ILogService
	) {
		super();
		this.root = append(container, $('.basehalf-board-view'));
		this.stage = append(this.root, $('.basehalf-board-view-stage'));
		this.stage.tabIndex = 0;
		this.stage.setAttribute('role', 'application');
		this.painter = (createPainter ?? (() => new BaseHalfBoardCanvasPainter()))();
		this.painter.element.setAttribute('aria-hidden', 'true');
		this.stage.appendChild(this.painter.element);
		this.problemsStrip = append(this.root, $('.basehalf-board-view-problems.hidden'));
		this.problemsStrip.setAttribute('role', 'group');
		this.problemsStrip.setAttribute('aria-label', localize('basehalf.board.problems', "What is not right"));
		this.problemLines = append(this.problemsStrip, $('.basehalf-board-view-problem-lines'));
		this.serialBox = append(this.problemsStrip, $('.basehalf-board-view-serial.hidden'));
		this.serialBox.setAttribute('role', 'log');
		this.serialBox.setAttribute('aria-label', localize('basehalf.board.run.serial', "What the board sends"));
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
		}));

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
		// The firmware file and the netlist files of a run are followed as the board file is.
		this._register(this.fileService.onDidFilesChange(event => {
			if (this.runFiles.some(file => event.contains(file))) {
				this.runFileChanged.schedule();
			}
		}));
		this._register(this.fileService.onDidRunOperation(event => {
			if (this.runFiles.some(file => isEqual(event.resource, file) || (event.target && isEqual(event.target.resource, file)))) {
				this.runFileChanged.schedule();
			}
		}));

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

	async open(state: IBaseHalfCardDetailState): Promise<void> {
		const resource = this.resource = state.resource;
		this.path = state.relativePath;
		this.engineKey = `view:${resource.toString()}`;
		this.stage.setAttribute('aria-label', localize('basehalf.board.viewName', "Board {0}", basename(resource)));
		// The view changes nothing of the file: nothing waits to be saved.
		this.host.setSaveStatus('saved');
		this.reportSelection(false);
		this.followFile(resource);
		this.setState('building');
		this.showFirstPicture(resource);
		// Card Detail fades in with the board when it is built in time, and otherwise with the card's picture.
		const targetWindow = getWindow(this.root);
		let waiting: number | undefined;
		await Promise.race([
			this.load().finally(() => targetWindow.clearTimeout(waiting)),
			new Promise<void>(resolve => waiting = targetWindow.setTimeout(resolve, FIRST_BUILD_WAIT_MS))
		]);
	}

	activate(): void { }

	applySelection(): void { }

	setVisible(visible: boolean): void {
		if (visible) {
			this.layout();
		} else if (this.runWanted) {
			// Another view shows in its place: the board stops, as a player does.
			this.stopRun();
		}
	}

	focus(): void {
		this.stage.focus({ preventScroll: true });
	}

	override dispose(): void {
		this.disposed = true;
		// Closing the view ends the run.
		this.runWanted = false;
		this.dropRun();
		if (this.engineKey) {
			this.engineService.forget(this.engineKey);
		}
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
		const look = this.board ? fitBaseHalfBoardLook(this.side, this.board.layout, this.size) : undefined;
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

	//#region The file and its builds

	private followFile(resource: URI): void {
		const check = this._register(new RunOnceScheduler(() => void this.load(), FILE_CHANGE_DELAY_MS));
		this._register(this.fileService.watch(resource));
		// The files the board shares sizes with are followed as its own: one that changes, appears, or goes builds the board again.
		this._register(this.fileService.onDidFilesChange(event => {
			if (event.contains(resource) || this.sharedFiles.some(file => event.contains(file))) {
				check.schedule();
			}
		}));
		this._register(this.fileService.onDidRunOperation(event => {
			if ([resource, ...this.sharedFiles].some(file => isEqual(event.resource, file) || (event.target && isEqual(event.target.resource, file)))) {
				check.schedule();
			}
		}));
	}

	/** Follows the files the board was read with, in place of those it was read with before. Each is watched, since one outside the workspace folder is watched by nothing else. */
	private followShared(files: readonly IBaseHalfWorldUsedFileRead[]): void {
		const next = new Map(files.map(file => [file.resource.toString(), file.resource]));
		for (const id of [...this.sharedWatches.keys()]) {
			if (!next.has(id)) {
				this.sharedWatches.deleteAndDispose(id);
			}
		}
		for (const [id, file] of next) {
			if (!this.sharedWatches.has(id)) {
				this.sharedWatches.set(id, this.fileService.watch(file));
			}
		}
		this.sharedFiles = [...next.values()];
	}

	/** Reads the file, and the files it shares sizes with, and builds the board, unless what is shown is what the files hold. */
	private async load(): Promise<void> {
		const resource = this.resource;
		const key = this.engineKey;
		if (this.disposed || !resource || !key) {
			return;
		}
		// A later reading takes the place of this one while this one reads.
		const load = ++this.loads;
		const stale = () => this.disposed || load !== this.loads;
		let text: string;
		let fileVersion: string;
		try {
			const content = await this.fileService.readFile(resource);
			if (stale()) {
				return;
			}
			fileVersion = baseHalfBoardVersion(content);
			// The file is as it is shown, and the board shares sizes with no other.
			if (fileVersion === this.shownVersion) {
				return;
			}
			text = baseHalfBoardFileText(content.value.toString());
		} catch (error) {
			if (!stale()) {
				this.shownVersion = undefined;
				this.followShared([]);
				this.showInPlace('missing', localize('basehalf.board.missing', "This board file can't be read: {0}", getErrorMessage(error)));
			}
			return;
		}
		// The files the board shares sizes with are read before it, and given to the engine with its text.
		const reads = new BaseHalfWorldFileReads(this.fileService, resource);
		const shared = await reads.shared(text, resource.path);
		if (stale()) {
			return;
		}
		this.followShared(reads.files);
		const version = baseHalfWorldReadVersion(fileVersion, reads.files);
		if (version === this.shownVersion) {
			return;
		}
		this.shownVersion = version;
		// From here on this build is the view's while no other content was read.
		const replaced = () => this.disposed || this.shownVersion !== version;
		this.setWorking(true);
		let built: IBaseHalfBoardBuilt | undefined;
		try {
			built = await this.engineService.build(key, text, { board: true, ...(shared ? { shared } : {}) });
		} catch (error) {
			if (!replaced()) {
				this.setWorking(false);
				this.logService.error('[BaseHalf] the engine failed to build a board', error);
				// What was built before stays in view, and the next change of the file tries again.
				this.engineFailure = getErrorMessage(error);
				this.hideFirstPicture();
				if (!this.board) {
					// No board is in view: the failure stands alone. The errors of the version before, or the
					// words of a file that could not be read, are not this version's.
					this.fileErrors.classList.add('hidden');
					this.notice.classList.add('hidden');
				}
				this.showProblems();
				this.setState(this.board ? 'built' : 'failed');
			}
			return;
		}
		// Nothing is answered when a newer build of this view took this one's place.
		if (!built || replaced()) {
			return;
		}
		this.setWorking(false);
		if (built.errors) {
			this.showFileErrors(built.errors);
		} else if (built.board) {
			this.showBuilt(built.board, built.routing, baseHalfBoardFileText(text), shared);
		}
	}

	private showBuilt(board: IBaseHalfBoardBuiltData, routing: string | undefined, text: string, shared: IBaseHalfWorldSharedFiles | undefined): void {
		this.engineFailure = undefined;
		this.board = board;
		this.builtText = text;
		this.builtShared = shared;
		this.builds++;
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
		this.problems = baseHalfBoardProblems(board, routing);
		// The ring stays around the finding it was put around while the board still has it, where it is now.
		this.ring = this.ring ? this.problems.find(problem => problem.id === this.ring!.id && problem.at) : undefined;
		// What a run before this build left in the strip goes: a run that is wanted starts again below.
		this.forgetRunLeft();
		const runnable = baseHalfBoardRunnable(board);
		this.controls.setRunnable(!!runnable);
		if (!runnable && this.runWanted) {
			// The board has nothing to run any more: no microcontroller with a firmware, and no logic.
			this.stopRun();
		}
		this.showProblems();
		const kept = keepBaseHalfBoardSelection(this.selection, board);
		const changed = kept?.part !== this.selection?.part || kept?.net !== this.selection?.net || kept?.pin !== this.selection?.pin;
		this.selection = kept;
		this.showSelected();
		if (changed) {
			this.reportSelection(false);
		}
		this.setState('built');
		this.root.setAttribute('data-board-builds', String(this.builds));
		// Drawn now, so that the frame Card Detail fades in with holds the board.
		this.draw();
		// A changed board file starts the run again with what it holds now.
		if (this.runWanted) {
			void this.beginRun();
		}
	}

	//#endregion

	//#region What takes the place of the board, and what stands with it

	private setState(state: BoardViewState): void {
		this.root.setAttribute('data-board-state', state);
	}

	/**
	 * What a check of the window reads to point at a trace: where the traces
	 * of the side that is looked at lie, in the board's millimetres, which it
	 * takes to the window through the look the view says it has, whatever the
	 * size of the screen's pixels.
	 */
	private recordTraces(): void {
		if (!this.board) {
			this.root.removeAttribute('data-board-traces');
			return;
		}
		const round = (value: number) => Math.round(value * 1e4) / 1e4;
		this.root.setAttribute('data-board-traces', baseHalfBoardTracePlaces(this.board.copper, this.side).map(at => at.map(round).join(',')).join(' '));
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

	private showNotice(text: string): void {
		this.notice.textContent = text;
		this.notice.classList.remove('hidden');
	}

	/** One line where the board would be, with nothing of a board drawn. */
	private showInPlace(state: BoardViewState, text: string): void {
		this.forgetBuilt();
		this.fileErrors.classList.add('hidden');
		this.showNotice(text);
		this.setState(state);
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
		this.setState('fileErrors');
	}

	/**
	 * Nothing of a build is shown any more, and nothing of it is selected.
	 * The look stays: a file that an agent is in the middle of rewriting is
	 * seen from the same place once it builds again.
	 */
	private forgetBuilt(): void {
		this.setWorking(false);
		this.hideFirstPicture();
		this.board = undefined;
		this.recordTraces();
		this.builtText = undefined;
		this.builtShared = undefined;
		this.problems = [];
		this.ring = undefined;
		this.engineFailure = undefined;
		// No board is in view to run. A run that is wanted starts again with the file that builds.
		this.runStarts++;
		this.dropRun();
		this.forgetRunLeft();
		if (this.runWanted) {
			this.setRunState('waiting');
		}
		this.stage.classList.add('hidden');
		this.controls.setVisible(false);
		this.problemsStrip.classList.add('hidden');
		if (this.selection) {
			this.selection = undefined;
			this.showSelected();
			this.reportSelection(false);
		}
	}

	/**
	 * The strip at the top: a failure of the engine, a line for each finding
	 * of the check, among which each net that is not connected, why a run
	 * cannot begin, shown whole, a line for each finding of a run, and last
	 * what a run says that is no finding, quiet and whole. A click on a line
	 * that has a place puts the ring around it. What a running board sends
	 * stands under the lines.
	 */
	private showProblems(): void {
		clearNode(this.problemLines);
		this.problemListeners.clear();
		const words = (text: string, whole = false) => {
			const line = append(this.problemLines, $('.basehalf-board-view-problem'));
			line.textContent = text;
			line.classList.toggle('whole', whole);
			return line;
		};
		// A line that is no finding is quiet, in the colour of text, and read to its end.
		const lines = (problems: readonly IBaseHalfBoardProblem[], quiet = false) => {
			for (const problem of problems) {
				if (!problem.at) {
					words(problem.text, quiet).classList.toggle('quiet', quiet);
					continue;
				}
				const line = append(this.problemLines, $('button.basehalf-board-view-problem')) as HTMLButtonElement;
				line.type = 'button';
				line.textContent = problem.text;
				line.classList.toggle('quiet', quiet);
				line.classList.toggle('whole', quiet);
				line.setAttribute('aria-pressed', String(this.ring?.id === problem.id));
				// The press leaves the keyboard with the board.
				this.problemListeners.add(addDisposableListener(line, 'mousedown', event => event.preventDefault()));
				this.problemListeners.add(addDisposableListener(line, 'click', () => this.showPlaceOf(problem)));
			}
		};
		if (this.engineFailure !== undefined) {
			words(localize('basehalf.board.engineFailed', "The engine failed: {0}", this.engineFailure));
		}
		lines(this.problems);
		if (this.runLine !== undefined) {
			// Why a run cannot begin is read to its end: the line names the file, what is wrong with it, and how it is written.
			words(this.runLine, true);
		}
		lines(this.runProblems);
		lines(this.runNotes, true);
		this.showStrip();
	}

	/** The strip shows while it has a line or text of a serial line. */
	private showStrip(): void {
		this.problemsStrip.classList.toggle('hidden', !this.problemLines.firstChild && this.serial.length === 0);
	}

	/**
	 * What the board sent, under the lines of the strip: each serial line
	 * with its pin and its speed. The text stays at its end as it grows,
	 * unless it was scrolled up.
	 */
	private showSerial(): void {
		for (const [pin, shown] of this.serialTexts) {
			if (!this.serial.some(line => line.pin === pin)) {
				shown.label.remove();
				shown.text.remove();
				this.serialTexts.delete(pin);
			}
		}
		for (const line of this.serial) {
			let shown = this.serialTexts.get(line.pin);
			if (!shown) {
				shown = { label: append(this.serialBox, $('.basehalf-board-view-serial-label')), text: append(this.serialBox, $('pre.basehalf-board-view-serial-text')) };
				shown.text.tabIndex = 0;
				this.serialTexts.set(line.pin, shown);
			}
			const label = baseHalfBoardSerialLabel(line);
			if (shown.label.textContent !== label) {
				shown.label.textContent = label;
			}
			const text = baseHalfBoardSerialShown(line.text);
			if (shown.text.textContent !== text) {
				const atEnd = shown.text.scrollTop + shown.text.clientHeight >= shown.text.scrollHeight - 4;
				shown.text.textContent = text;
				if (atEnd) {
					shown.text.scrollTop = shown.text.scrollHeight;
				}
			}
		}
		this.serialBox.classList.toggle('hidden', this.serial.length === 0);
		this.showStrip();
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
		this.ring = problem;
		if (problem.side && problem.side !== this.side) {
			this.showSide(problem.side);
		}
		if (this.look && !baseHalfBoardLookShows(this.look, this.size, problem.at, Math.min(RING_MARGIN_PIXELS, this.size.width / 4, this.size.height / 4))) {
			this.look = centerBaseHalfBoardLook(this.look, problem.at);
			this.lookChanged();
		}
		this.showProblems();
		this.requestDraw();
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
		if (this.drawScheduled || this.disposed) {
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
		if (this.disposed || !this.board || !look) {
			return;
		}
		this.drawn = baseHalfBoardDrawing(this.board, {
			side: look.side,
			...(this.selection ? { selection: this.selection } : {}),
			marks: [...this.problems, ...this.runProblems].flatMap(problem => problem.at ? [problem.at] : []),
			...(this.ring?.at ? { ring: this.ring.at } : {}),
			...(this.lights.size > 0 ? { lights: this.lights } : {}),
			...(this.pressed !== undefined ? { pressed: this.pressed } : {})
		});
		this.painter.draw(this.drawn, look);
		const round = (value: number) => Math.round(value * 1e4) / 1e4;
		// What a check of the window reads: from where the board is seen and how large, what is drawn stronger, and where the ring is.
		this.root.setAttribute('data-board-look', [look.side, ...[look.center[0], look.center[1], look.scale].map(round)].join(' '));
		this.root.setAttribute('data-board-strong-pads', String(this.drawn.filter(item => item.kind === 'shape' && item.ink === 'selected' && item.of === 'pad').length));
		if (this.ring?.at) {
			this.root.setAttribute('data-board-ring', `${this.ring.at[0]} ${this.ring.at[1]}`);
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
		if (this.runWanted) {
			this.stopRun();
			status(localize('basehalf.board.run.stoppedStatus', "The board stopped"));
		} else if (baseHalfBoardRunnable(this.board)) {
			this.runWanted = true;
			this.controls.setRunning(true);
			status(localize('basehalf.board.run.runsStatus', "The board runs"));
			void this.beginRun();
		}
	}

	private setRunState(state: BoardRunState): void {
		this.runState = state;
		this.root.setAttribute('data-board-run', state);
		if (state === 'off' || state === 'waiting') {
			this.controls.setRunTime(undefined);
			this.root.removeAttribute('data-board-run-time');
		}
	}

	/**
	 * Ends the run: the lights go dark, a pressed button is let go, and the
	 * time is no longer shown. What the run sent and found stays in the strip
	 * until the next Run, or until the board is built again.
	 */
	private stopRun(): void {
		this.runWanted = false;
		this.runStarts++;
		this.dropRun();
		this.followRunFiles([]);
		this.runFileChanged.cancel();
		this.controls.setRunning(false);
		this.setRunState('off');
	}

	/** Takes the run out of the worker, with what the view shows of a board that runs. */
	private dropRun(): void {
		this.run?.dispose();
		this.run = undefined;
		this.pressed = undefined;
		this.root.removeAttribute('data-board-pressed');
		this.stage.classList.remove('over-button');
		// What the run said is not known was of the run that goes: with it the lines go.
		if (this.runNotes.length > 0) {
			this.showRunUnknown([]);
		}
		if (this.lights.size > 0) {
			this.lights.clear();
			this.showLights();
			this.requestDraw();
		}
	}

	/** What a run left in the strip goes: its findings with their marks and their ring, its line, and what it sent. */
	private forgetRunLeft(): void {
		if (this.ring && this.runProblems.some(problem => problem.id === this.ring!.id)) {
			this.ring = undefined;
		}
		this.runFindings = [];
		this.runProblems = [];
		this.runLine = undefined;
		this.runChip = undefined;
		this.serial = [];
		this.showSerial();
	}

	/** A change of the firmware file or of a netlist file starts the run again with what the files hold now. */
	private startRunAgain(): void {
		if (this.runWanted && !this.disposed) {
			void this.beginRun();
		}
	}

	/** Follows the files of the run, in place of those of the run before. A file may not be there yet. */
	private followRunFiles(files: readonly URI[]): void {
		const next = new Map(files.map(file => [file.toString(), file]));
		for (const id of [...this.runFileWatches.keys()]) {
			if (!next.has(id)) {
				this.runFileWatches.deleteAndDispose(id);
			}
		}
		for (const [id, file] of next) {
			if (!this.runFileWatches.has(id)) {
				this.runFileWatches.set(id, this.fileService.watch(file));
			}
		}
		this.runFiles = [...next.values()];
	}

	/**
	 * Starts the run with what its files hold now: from 0, in place of a run
	 * that goes. A firmware or a netlist that cannot be read or run is said
	 * in a line of the strip, and the run starts with the next change of one
	 * of the files.
	 */
	private async beginRun(): Promise<void> {
		const start = ++this.runStarts;
		this.dropRun();
		this.forgetRunLeft();
		const board = this.board;
		const text = this.builtText;
		const shared = this.builtShared;
		const resource = this.resource;
		const runnable = baseHalfBoardRunnable(board);
		if (!this.runWanted || !board || text === undefined || !resource || !runnable) {
			this.showProblems();
			return;
		}
		this.setRunState('waiting');
		this.showProblems();
		this.requestDraw();
		const replaced = () => this.disposed || start !== this.runStarts || !this.runWanted;
		const refuse = (line: string) => {
			this.runLine = line;
			this.showProblems();
		};
		// The firmware and the netlists are named from the board file's folder, and followed from here on.
		const folder = dirname(resource);
		const firmware = runnable.firmware !== undefined ? resolvePath(folder, runnable.firmware) : undefined;
		const netlistFiles = runnable.netlists.map(netlist => ({ netlist, file: resolvePath(folder, netlist) }));
		this.followRunFiles([...(firmware ? [firmware] : []), ...netlistFiles.map(each => each.file)]);
		let bytes: Uint8Array | undefined;
		if (firmware && runnable.firmware !== undefined) {
			try {
				const content = await this.fileService.readFile(firmware, { limits: { size: FIRMWARE_MAX_BYTES } });
				if (replaced()) {
					return;
				}
				const read = readBaseHalfBoardFirmware(content.value.toString());
				if (!read.bytes) {
					refuse(localize('basehalf.board.run.firmwareWrong', "The firmware {0} {1}.", runnable.firmware, read.problem));
					return;
				}
				bytes = read.bytes;
			} catch (error) {
				if (!replaced()) {
					refuse(toFileOperationResult(error) === FileOperationResult.FILE_NOT_FOUND
						? localize('basehalf.board.run.firmwareMissing', "The firmware {0} cannot be read: there is no such file.", runnable.firmware)
						: localize('basehalf.board.run.firmwareUnreadable', "The firmware {0} cannot be read: {1}", runnable.firmware, getErrorMessage(error)));
				}
				return;
			}
		}
		// The netlists go to the worker as the text of their files. It reads them, and says of one that is not there, or cannot
		// be run, what the command says of it.
		const netlists: Record<string, BaseHalfBoardNetlistFile> = {};
		for (const { netlist, file } of netlistFiles) {
			try {
				netlists[netlist] = { text: (await this.fileService.readFile(file, { limits: { size: NETLIST_MAX_BYTES } })).value.toString() };
			} catch (error) {
				// The worker ends the sentence that says why.
				netlists[netlist] = toFileOperationResult(error) === FileOperationResult.FILE_NOT_FOUND ? {} : { why: getErrorMessage(error).replace(/\.$/, '') };
			}
			if (replaced()) {
				return;
			}
		}
		let began = false;
		this.run = this.engineService.run({ text, ...(shared ? { shared } : {}), ...(bytes ? { firmware: bytes } : {}), ...(netlistFiles.length > 0 ? { netlists } : {}) }, {
			started: run => {
				if (!replaced()) {
					began = true;
					this.runStarted(run);
				}
			},
			frame: frame => {
				if (!replaced()) {
					this.runFrame(frame);
				}
			},
			ended: message => {
				if (replaced()) {
					return;
				}
				this.run = undefined;
				if (began) {
					// The worker ended or the engine failed: nothing runs any more, and the control is Run again.
					this.stopRun();
					this.runLine = localize('basehalf.board.run.ended', "The run ended: {0}", message);
				} else {
					// The run cannot begin with these files: it starts with the next change of one of them.
					this.runLine = message;
				}
				this.showProblems();
			}
		});
	}

	private runStarted(run: BaseHalfBoardRunStarted): void {
		this.runChip = run.chip?.part;
		this.setRunState(run.powered ? 'running' : 'no power');
		this.controls.setRunTime(run.powered ? baseHalfBoardRunTimeText(0, 0) : baseHalfBoardNoPowerText());
		if (run.powered) {
			this.root.setAttribute('data-board-run-time', '0 0');
		}
		this.addRunFindings(run.findings);
	}

	private runFrame(frame: BaseHalfBoardRunFrame): void {
		this.controls.setRunTime(baseHalfBoardRunTimeText(frame.time, frame.behind));
		// What a check of the window reads: the board's time, and how far it is behind.
		this.root.setAttribute('data-board-run-time', `${frame.time} ${frame.behind}`);
		let lights = false;
		for (const [light, strength] of Object.entries(frame.lights)) {
			lights = true;
			if (strength > 0) {
				this.lights.set(light, strength);
			} else {
				this.lights.delete(light);
			}
		}
		if (lights) {
			this.showLights();
			this.requestDraw();
		}
		if (frame.serial.length > 0) {
			this.serial = addBaseHalfBoardSerial(this.serial, frame.serial);
			this.showSerial();
		}
		this.addRunFindings(frame.findings);
		if (frame.unknown) {
			this.showRunUnknown(frame.unknown);
		}
	}

	/**
	 * The logic parts whose outputs are not known, as the worker says them
	 * now: a quiet line of the strip for each, in place of those before. A
	 * ring around a part whose line is gone goes with it.
	 */
	private showRunUnknown(unknown: readonly IBaseHalfBoardRunUnknownData[]): void {
		this.runNotes = baseHalfBoardRunUnknownLines(this.board, unknown);
		if (this.ring?.id.startsWith('run|not known|')) {
			this.ring = this.runNotes.find(note => note.id === this.ring!.id && note.at);
		}
		// What a check of the window reads: each such part with the count of its outputs.
		this.root.setAttribute('data-board-run-unknown', unknown.map(each => `${each.part}:${each.outputs}`).join(' '));
		if (!this.disposed) {
			this.showProblems();
			this.requestDraw();
		}
	}

	private addRunFindings(findings: readonly IBaseHalfBoardRunnerFinding[]): void {
		if (findings.length === 0) {
			return;
		}
		this.runFindings.push(...findings);
		this.runProblems = baseHalfBoardRunProblems(this.board, this.runChip, this.runFindings);
		this.showProblems();
		this.requestDraw();
	}

	/** What a check of the window reads: the lights that are lit, each with its strength. */
	private showLights(): void {
		this.root.setAttribute('data-board-lights', [...this.lights].map(([light, strength]) => `${light}:${strength}`).join(' '));
	}

	/** The button of a board that runs under a place of the view. */
	private buttonAt(at: IBaseHalfBoardViewPoint): string | undefined {
		if (this.runState !== 'running' || !this.run || !this.look || !this.board) {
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
		const run = this.run;
		if (button === undefined || !run) {
			return undefined;
		}
		this.host.noteUserInteraction();
		const set = (down: boolean) => {
			// A run that started again meanwhile has no button down.
			if (this.run !== run || (this.pressed === button) === down) {
				return;
			}
			run.press(button, down);
			this.pressed = down ? button : undefined;
			if (down) {
				this.root.setAttribute('data-board-pressed', button);
			} else {
				this.root.removeAttribute('data-board-pressed');
			}
			this.requestDraw();
		};
		set(true);
		return {
			move: next => {
				if (this.buttonAt(next) !== button) {
					set(false);
				}
			},
			end: () => set(false)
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
		this.selection = selection;
		// A click in the board takes the ring from a finding's place.
		if (this.ring) {
			this.ring = undefined;
			this.showProblems();
		}
		this.showSelected();
		this.reportSelection(true);
		this.requestDraw();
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
