/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import './media/basehalfWorldView.css';
import { $, addDisposableListener, append, clearNode, getWindow, trackFocus } from '../../../../base/browser/dom.js';
import { PixelRatio } from '../../../../base/browser/pixelRatio.js';
import { status } from '../../../../base/browser/ui/aria/aria.js';
import { RunOnceScheduler } from '../../../../base/common/async.js';
import { getErrorMessage } from '../../../../base/common/errors.js';
import { Disposable, DisposableMap, DisposableStore, toDisposable } from '../../../../base/common/lifecycle.js';
import { basename, isEqual } from '../../../../base/common/resources.js';
import { URI } from '../../../../base/common/uri.js';
import { localize } from '../../../../nls.js';
import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { IContextKey, IContextKeyService, RawContextKey } from '../../../../platform/contextkey/common/contextkey.js';
import { baseHalfWorldEditable, IBaseHalfWorldEditable } from '../../../../platform/basehalfWorlds/common/basehalfWorldEdits.js';
import { baseHalfWorldUsedPath } from '../../../../platform/basehalfWorlds/common/basehalfWorldFiles.js';
import { BaseHalfWorldVec3, IBaseHalfWorld, IBaseHalfWorldFileError } from '../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { baseHalfWorldColor } from '../../../../platform/basehalfWorlds/common/basehalfWorldMeshFiles.js';
import { IBaseHalfWorldMesh } from '../../../../platform/basehalfWorlds/common/basehalfWorldPicture.js';
import { IBaseHalfWorldInterferenceData } from '../../../../platform/basehalfWorlds/common/basehalfWorldWorkerProtocol.js';
import { IFileService } from '../../../../platform/files/common/files.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import { ILogService } from '../../../../platform/log/common/log.js';
import { errorForeground } from '../../../../platform/theme/common/colorRegistry.js';
import { IThemeService } from '../../../../platform/theme/common/themeService.js';
import { baseHalfWorldPartLabel } from '../../agentArea/common/basehalfAgentSelection.js';
import { IBaseHalfCardDetailHost, IBaseHalfCardDetailSurfaceInstance } from '../../cardDetail/browser/basehalfCardDetailSurface.js';
import { IBaseHalfCardDetailState } from '../../navigation/common/basehalfCanvasNavigation.js';
import { BaseHalfSetting } from '../../shell/common/basehalfConfiguration.js';
import { setBaseHalfHover } from '../../ui/browser/basehalfHover.js';
import { BASEHALF_WORLD_AXIS_RIM, BASEHALF_WORLD_AXIS_X, BASEHALF_WORLD_AXIS_Y, BASEHALF_WORLD_AXIS_Z, BASEHALF_WORLD_SELECTED_EDGE, BASEHALF_WORLD_SELECTED_FACE } from '../../ui/common/basehalfColors.js';
import {
	BASEHALF_WORLD_MAX_ZOOM,
	BASEHALF_WORLD_MIN_ZOOM,
	BASEHALF_WORLD_ZOOM_STEP,
	baseHalfWorldLookAbout,
	baseHalfWorldOpeningDirection,
	baseHalfWorldRayAt,
	baseHalfWorldReach,
	baseHalfWorldZoom,
	fitBaseHalfWorldLook,
	IBaseHalfWorldLook,
	IBaseHalfWorldViewPoint,
	IBaseHalfWorldViewSize,
	panBaseHalfWorldLook,
	turnBaseHalfWorldLook,
	zoomBaseHalfWorldLook
} from '../common/basehalfWorldLook.js';
import { BaseHalfWorldAxis } from '../common/basehalfWorldMove.js';
import { applyBaseHalfWorldMatrix, BaseHalfWorldMatrix } from '../common/basehalfWorldJoints.js';
import { baseHalfWorldSectionSide, baseHalfWorldShownBox } from '../common/basehalfWorldLooking.js';
import { baseHalfWorldNamesIn, baseHalfWorldNumbers, baseHalfWorldSharedNumbers, IBaseHalfWorldNumbersField, IBaseHalfWorldNumbersPart, IBaseHalfWorldNumbersShared } from '../common/basehalfWorldNumbers.js';
import { baseHalfWorldFacesOutline, IBaseHalfWorldHit, pickBaseHalfWorld } from '../common/basehalfWorldPicking.js';
import { baseHalfWorldFileText, baseHalfWorldReadVersion, baseHalfWorldUsedFilePath, IBaseHalfWorldFileRead, IBaseHalfWorldUsedFileRead, readBaseHalfWorldFile } from '../common/basehalfWorldUsedFiles.js';
import {
	baseHalfWorldFileErrorLine,
	baseHalfWorldFileOfObject,
	baseHalfWorldProblems,
	baseHalfWorldSelectedFaces,
	baseHalfWorldSelectionAt,
	baseHalfWorldSelectionForAgents,
	IBaseHalfWorldSelection,
	IBaseHalfWorldViewObject,
	keepBaseHalfWorldSelection
} from '../common/basehalfWorldViewState.js';
import { baseHalfWorldVersion } from '../common/basehalfWorlds.js';
import { IBaseHalfWorldBuilt, IBaseHalfWorldEngineService } from './basehalfWorldEngineService.js';
import { BaseHalfWorldViewControls } from './basehalfWorldViewControls.js';
import { installBaseHalfWorldViewGestures } from './basehalfWorldViewGestures.js';
import { BaseHalfWorldViewJoints } from './basehalfWorldViewJoints.js';
import { BaseHalfWorldViewLooking } from './basehalfWorldViewLooking.js';
import { BaseHalfWorldViewMove } from './basehalfWorldViewMove.js';
import { BASEHALF_WORLD_PANEL_BESIDE_FROM, BASEHALF_WORLD_PANEL_WIDTH, BaseHalfWorldNumberWritten, BaseHalfWorldViewNumbers } from './basehalfWorldViewNumbers.js';
import { BaseHalfWorldViewRun } from './basehalfWorldViewRun.js';
import { BaseHalfWorldThreeScene, IBaseHalfWorldSceneBody, IBaseHalfWorldViewScene } from './basehalfWorldViewScene.js';
import { loadBaseHalfWorldViewVendor } from './basehalfWorldViewVendor.js';
import { BaseHalfWorldViewWriting } from './basehalfWorldViewWriting.js';

/** The world view has the keyboard: the keys that zoom then zoom the world (each part zooms by itself, rule 1). */
export const BaseHalfWorldViewFocusContext = new RawContextKey<boolean>('basehalfWorldViewFocus', false, localize('basehalf.world.focus', "Whether the world view has the keyboard"));

/** An object of the world is selected in the view that has the keyboard: Delete then removes it. */
export const BaseHalfWorldObjectSelectedContext = new RawContextKey<boolean>('basehalfWorldObjectSelected', false, localize('basehalf.world.objectSelected', "Whether an object is selected in the world view that has the keyboard"));

/** How long the view waits for more changes of its file before it reads it again. */
const FILE_CHANGE_DELAY_MS = 100;
/** Card Detail is told that the view is drawn after this long also while the first build runs, so that the keyboard reaches the view. */
const FIRST_BUILD_WAIT_MS = 500;
/** An arrow key turns the world as a drag of this many pixels does: by 15 degrees. */
const ARROW_KEY_PIXELS = 30;

/** Makes what draws the world. Tests give one that needs no graphics context. */
export type BaseHalfWorldViewSceneFactory = () => Promise<IBaseHalfWorldViewScene>;

const threeScene: BaseHalfWorldViewSceneFactory = async () => new BaseHalfWorldThreeScene(await loadBaseHalfWorldViewVendor());

interface IBox {
	readonly min: BaseHalfWorldVec3;
	readonly max: BaseHalfWorldVec3;
}

/** What takes the place of the world, or stands with it. */
type WorldViewState = 'building' | 'built' | 'empty' | 'fileErrors' | 'failed' | 'missing';

/**
 * The world view of Card Detail (docs/specs/worlds.md, "The world view"): a
 * world file read, built by the engine, and drawn so that it can be turned,
 * moved, zoomed, and pointed in. It follows its file, the files that one
 * uses, and the files that share sizes with any of them: when one of them
 * changes it builds again and keeps the look and, by its name, what is
 * selected. What is selected is what agents see.
 *
 * A hand changes the world through three parts of the view, each a class in
 * a file of its own that reaches the rest through the view
 * ("Changing a world by hand"): the panel of numbers, the arrows that move
 * an object, and the writing of each change into its file. Two more parts
 * show the world without changing its file (D181): what is hidden, seen
 * through, and cut ("Looking inside"), and the joints, moved in a preview
 * with what their checks found ("Joints in the view"). One more plays a run
 * of the world, its boards' firmware moving its joints (D184,
 * docs/specs/world-running.md, "A run in the world view").
 */
export class BaseHalfWorldView extends Disposable implements IBaseHalfCardDetailSurfaceInstance {

	/** The view that has the keyboard, which the keys that zoom act on. */
	static withKeyboard: BaseHalfWorldView | undefined;

	readonly drawsInTransitions = true;

	readonly root: HTMLElement;
	/** Where the world is drawn, and what holds the keyboard. */
	private readonly stage: HTMLElement;
	/** The parts of the view by which a hand changes the world. */
	private readonly numbers: BaseHalfWorldViewNumbers;
	private readonly move: BaseHalfWorldViewMove;
	private readonly writing: BaseHalfWorldViewWriting;
	private readonly looking: BaseHalfWorldViewLooking;
	readonly joints: BaseHalfWorldViewJoints;
	readonly run: BaseHalfWorldViewRun;
	/** The strip at the top: its lines, and after them what the boards of a running world send. */
	private readonly strip: HTMLElement;
	private readonly problems: HTMLElement;
	/** The lines the strip shows, as they were drawn last: it is drawn again only when they change. */
	private shownProblems = '';
	private readonly notice: HTMLElement;
	private readonly fileErrors: HTMLElement;
	private readonly selected: HTMLElement;
	readonly controls: BaseHalfWorldViewControls;
	private readonly hasKeyboard: IContextKey<boolean>;
	private readonly objectSelected: IContextKey<boolean>;
	private readonly problemListeners = this._register(new DisposableStore());

	scene: IBaseHalfWorldViewScene | undefined;
	private sceneLoading: Promise<IBaseHalfWorldViewScene> | undefined;
	/** The world file the view shows. */
	resource: URI | undefined;
	private workspaceFolder: URI | undefined;
	private path = '';
	/** The key the engine keeps this view's bodies under. */
	private engineKey: string | undefined;
	/** The version of the file, and of the files it uses, that is shown or was last tried. */
	private shownVersion: string | undefined;
	/** The files the shown world was read with, those it uses and those that are shared, which the view follows as its own file. */
	private usedFiles: readonly URI[] = [];
	private readonly usedWatches = this._register(new DisposableMap<string>());
	private loads = 0;
	private builds = 0;

	objects: readonly IBaseHalfWorldViewObject[] = [];
	/** The objects of the shown world that share space, each with the mesh of that space. */
	private interferences: readonly IBaseHalfWorldInterferenceData[] = [];
	meshes: readonly (IBaseHalfWorldMesh | undefined)[] = [];
	/** The bodies of the file's build as the scene draws them, which a preview of a built pose gives back. */
	private fileBodies: readonly (IBaseHalfWorldSceneBody | undefined)[] = [];
	/** What a hand can change in the world file, as the file was when the shown world was built. */
	private editable: IBaseHalfWorldEditable | undefined;
	/** For each object taken from another world file, by its name: that file, and the object there whose steps made the body. */
	private parts = new Map<string, { readonly resource: URI; readonly object: string }>();
	/** The files the world takes parameters from, as they were when the shown world was built (docs/specs/worlds.md, "Sizes that files share"). */
	private sharedNumbers: readonly IBaseHalfWorldNumbersShared[] = [];
	private numbersShown = 0;
	/** Why the last change of a hand was not written, until the next change or selection. */
	private refusal: string | undefined;
	/** The boxes that hold the bodies where they are shown, worked out once for each build and pose. */
	private boxes: { readonly of: readonly (IBaseHalfWorldMesh | undefined)[]; readonly moves: readonly (BaseHalfWorldMatrix | undefined)[]; readonly boxes: readonly IBox[] } | undefined;
	/** Whether the panel stands beside the world, in a view wide enough; otherwise it lies over it. */
	private panelBeside = true;
	look: IBaseHalfWorldLook | undefined;
	/** The scale at which the world last fitted the view: the control's 100%. */
	private fitScale = 1;
	size: IBaseHalfWorldViewSize = { width: 0, height: 0 };
	selection: IBaseHalfWorldSelection | undefined;
	private engineFailure: string | undefined;
	private drawScheduled = false;
	private disposed = false;
	/** How many pictures the view drew, for a check of the window that counts its frames. */
	private draws = 0;

	constructor(
		container: HTMLElement,
		public readonly host: IBaseHalfCardDetailHost,
		private readonly createScene: BaseHalfWorldViewSceneFactory | undefined,
		@IFileService public readonly fileService: IFileService,
		@IBaseHalfWorldEngineService private readonly engineService: IBaseHalfWorldEngineService,
		@IThemeService private readonly themeService: IThemeService,
		@IConfigurationService private readonly configurationService: IConfigurationService,
		@IContextKeyService contextKeyService: IContextKeyService,
		@IInstantiationService instantiationService: IInstantiationService,
		@ILogService private readonly logService: ILogService
	) {
		super();
		this.root = append(container, $('.basehalf-world-view.panel-beside'));
		this.stage = append(this.root, $('.basehalf-world-view-stage'));
		this.stage.tabIndex = 0;
		this.stage.setAttribute('role', 'application');
		this.strip = append(this.root, $('.basehalf-world-view-strip.hidden'));
		this.problems = append(this.strip, $('.basehalf-world-view-problems.hidden'));
		this.problems.setAttribute('role', 'group');
		this.problems.setAttribute('aria-label', localize('basehalf.world.problems', "What did not build"));
		this.notice = append(this.root, $('.basehalf-world-view-notice.hidden'));
		this.fileErrors = append(this.root, $('.basehalf-world-view-file-errors.hidden'));
		this.selected = append(this.root, $('.basehalf-world-view-selected.hidden'));
		this.selected.setAttribute('data-testid', 'world-selected');
		// A press on the names leaves the keyboard with the world.
		this._register(addDisposableListener(this.selected, 'mousedown', event => event.preventDefault()));
		const chrome = append(this.root, $('.basehalf-world-view-chrome'));
		this.controls = this._register(instantiationService.createInstance(BaseHalfWorldViewControls, chrome, {
			zoomBy: steps => this.zoomBy(steps),
			fit: () => this.fit(),
			toggleRun: () => this.run.toggle()
		}));

		this.writing = new BaseHalfWorldViewWriting(this);
		this.move = new BaseHalfWorldViewMove(this);
		this.numbers = this._register(instantiationService.createInstance(BaseHalfWorldViewNumbers, this.root, host.modeActions, {
			write: (field, typed) => this.writeNumber(field, typed),
			returnKeyboard: () => this.focus(),
			undo: () => this.host.undo(),
			redo: () => this.host.redo(),
			shownChanged: () => this.numbersShownChanged(),
			jointElement: name => this.joints.elementOf(name)
		}));
		this.looking = this._register(new BaseHalfWorldViewLooking(this, this.numbers.head));
		this.joints = this._register(new BaseHalfWorldViewJoints(this));
		this.run = this._register(instantiationService.createInstance(BaseHalfWorldViewRun, this, this.numbers.head, this.strip));

		this._register(installBaseHalfWorldViewGestures(this.stage, {
			// While the world runs, a press on a control presses it; otherwise it may take an arrow.
			press: at => this.run.press(at) ?? this.move.press(at),
			beginTurn: () => this.beginTurn(),
			turn: (dx, dy) => this.changeLook(look => turnBaseHalfWorldLook(look, dx, dy)),
			pan: (dx, dy) => this.changeLook(look => panBaseHalfWorldLook(look, dx, dy)),
			zoom: (factor, at) => this.zoomAt(factor, at),
			click: at => this.click(at),
			wheelZooms: () => this.configurationService.getValue(BaseHalfSetting.CanvasWheel) === 'zoom'
		}));
		this._register(addDisposableListener(this.root, 'keydown', (event: KeyboardEvent) => this.onKeyDown(event)));
		// The pointer shows a hand over a control of a world that runs.
		this._register(addDisposableListener(this.stage, 'pointermove', (event: PointerEvent) => {
			if (this.run.state === 'running') {
				const box = this.stage.getBoundingClientRect();
				this.run.hover({ x: event.clientX - box.left, y: event.clientY - box.top });
			}
		}));
		this._register(addDisposableListener(this.stage, 'pointerleave', () => this.stage.classList.remove('over-control')));

		// Which view has the keyboard, for the keys that zoom the world and not the window.
		this.hasKeyboard = BaseHalfWorldViewFocusContext.bindTo(contextKeyService);
		this.objectSelected = BaseHalfWorldObjectSelectedContext.bindTo(contextKeyService);
		const focus = this._register(trackFocus(this.root));
		this._register(focus.onDidFocus(() => {
			BaseHalfWorldView.withKeyboard = this;
			this.hasKeyboard.set(true);
			this.objectSelected.set(!!this.selection);
		}));
		this._register(focus.onDidBlur(() => this.lostKeyboard()));
		this._register(toDisposable(() => this.lostKeyboard()));

		const targetWindow = getWindow(this.root);
		const observer = new targetWindow.ResizeObserver(() => this.layout());
		observer.observe(this.stage);
		// The width of the view says whether the panel stands beside the world or lies over it.
		observer.observe(this.root);
		this._register(toDisposable(() => observer.disconnect()));
		this._register(PixelRatio.getInstance(targetWindow).onDidChange(() => this.layout(true)));
		this._register(this.themeService.onDidColorThemeChange(() => {
			this.applyColors();
			this.requestDraw();
		}));
	}

	async open(state: IBaseHalfCardDetailState): Promise<void> {
		const resource = this.resource = state.resource;
		this.workspaceFolder = state.workspaceFolder;
		this.path = state.relativePath;
		this.engineKey = `view:${resource.toString()}`;
		this.stage.setAttribute('aria-label', localize('basehalf.world.viewName', "World {0}", basename(resource)));
		// A change of a hand is written at once: nothing waits to be saved.
		this.host.setSaveStatus('saved');
		this.reportSelection(false);
		this.followFile(resource);
		// Card Detail fades in with the world when it is built in time, and otherwise with its own background.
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
		this.numbers.setVisible(visible);
		if (visible) {
			this.layout();
		} else if (this.run.holds) {
			// Another view shows in its place: the world stops, as a player does.
			this.run.stop();
		}
	}

	focus(): void {
		this.stage.focus({ preventScroll: true });
	}

	override dispose(): void {
		this.disposed = true;
		if (this.engineKey) {
			this.engineService.forget(this.engineKey);
			this.engineService.forget(this.checkKey);
		}
		this.scene?.dispose();
		this.scene = undefined;
		setBaseHalfHover(this.selected, undefined);
		super.dispose();
		this.root.remove();
	}

	/** One step larger for 1 and one smaller for -1, about the middle of the view. */
	zoomBy(steps: number): void {
		this.zoomAt(Math.pow(BASEHALF_WORLD_ZOOM_STEP, steps), { x: this.size.width / 2, y: this.size.height / 2 });
	}

	/** Fits the world to the view from the direction it is seen from now: the objects that are not hidden, where they are shown, in the room the panel leaves. */
	fit(): void {
		const look = fitBaseHalfWorldLook(this.look ?? baseHalfWorldOpeningDirection(), this.positions(), this.size, this.room());
		if (look) {
			this.look = look;
			this.fitScale = look.scale;
			this.lookChanged();
		}
	}

	//#region The file and its builds

	private followFile(resource: URI): void {
		const check = this._register(new RunOnceScheduler(() => void this.load(), FILE_CHANGE_DELAY_MS));
		this._register(this.fileService.watch(resource));
		// The files the world uses, and the files that are shared, are followed as its own: one that changes, appears, or goes builds the world again.
		this._register(this.fileService.onDidFilesChange(event => {
			if (event.contains(resource) || this.usedFiles.some(file => event.contains(file))) {
				check.schedule();
			}
		}));
		this._register(this.fileService.onDidRunOperation(event => {
			if ([resource, ...this.usedFiles].some(file => isEqual(event.resource, file) || (event.target && isEqual(event.target.resource, file)))) {
				check.schedule();
			}
		}));
	}

	/** Follows the files the world was read with, in place of those it was read with before. Each is watched, since one outside the workspace folder is watched by nothing else. */
	private followUsed(files: readonly IBaseHalfWorldUsedFileRead[]): void {
		const next = new Map(files.map(file => [file.resource.toString(), file.resource]));
		for (const id of [...this.usedWatches.keys()]) {
			if (!next.has(id)) {
				this.usedWatches.deleteAndDispose(id);
			}
		}
		for (const [id, file] of next) {
			if (!this.usedWatches.has(id)) {
				this.usedWatches.set(id, this.fileService.watch(file));
			}
		}
		this.usedFiles = [...next.values()];
	}

	/** Reads the file, the files it shares sizes with, and the files it uses, and builds the world, unless what is shown is what the files hold. */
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
		let version: string;
		try {
			const content = await this.fileService.readFile(resource);
			if (stale()) {
				return;
			}
			version = baseHalfWorldVersion(content);
			// The file is as it is shown, and the world is read with no other.
			if (version === this.shownVersion) {
				return;
			}
			text = content.value.toString();
		} catch (error) {
			if (!stale()) {
				this.shownVersion = undefined;
				this.followUsed([]);
				this.showInPlace('missing', localize('basehalf.world.missing', "This world file can't be read: {0}", getErrorMessage(error)));
			}
			return;
		}
		const read = await readBaseHalfWorldFile(this.fileService, resource, text);
		if (stale()) {
			return;
		}
		this.followUsed(read.files);
		const readVersion = baseHalfWorldReadVersion(version, read.files);
		if (readVersion === this.shownVersion) {
			return;
		}
		this.shownVersion = readVersion;
		const reading = read.reading;
		if (reading.errors) {
			// The shared files that were read stay followed: the error may be one of theirs, and goes when that file is put right.
			this.showFileErrors(reading.errors);
			return;
		}
		// From here on this build is the view's while no other content was read: a later reading that
		// finds what is being built ends at once, and must not take the build's place.
		const replaced = () => this.disposed || this.shownVersion !== readVersion;
		let built: IBaseHalfWorldBuilt | undefined;
		try {
			// With the meshes and the checks together, each pair of objects that share space comes with the mesh of that space.
			built = await this.engineService.build(key, reading.world, { meshes: true, checks: true, ...(read.used ? { used: read.used } : {}), ...(read.boards ? { boards: read.boards } : {}), ...(read.boardShared ? { boardShared: read.boardShared } : {}) });
		} catch (error) {
			if (!replaced()) {
				this.logService.error('[BaseHalf] the engine failed to build a world', error);
				// What was built before stays in view, and the next change of the file tries again.
				this.engineFailure = getErrorMessage(error);
				this.showProblems();
				this.setState(this.builds > 0 ? 'built' : 'failed');
			}
			return;
		}
		// Nothing is answered when a newer build of this view took this one's place.
		if (!built || replaced()) {
			return;
		}
		let scene: IBaseHalfWorldViewScene;
		try {
			scene = await this.ensureScene();
		} catch (error) {
			if (!replaced()) {
				this.logService.error('[BaseHalf] the world view could not start drawing', error);
				this.showInPlace('failed', localize('basehalf.world.cannotDraw', "This world can't be drawn: {0}", getErrorMessage(error)));
			}
			return;
		}
		if (!replaced()) {
			this.showBuilt(built, scene, baseHalfWorldFileText(text), read);
		}
	}

	private ensureScene(): Promise<IBaseHalfWorldViewScene> {
		if (this.scene) {
			return Promise.resolve(this.scene);
		}
		this.sceneLoading ??= (this.createScene ?? threeScene)().then(scene => {
			if (this.disposed) {
				scene.dispose();
				throw new Error('The view closed.');
			}
			this.scene = scene;
			scene.element.setAttribute('aria-hidden', 'true');
			this.stage.appendChild(scene.element);
			// A context the window took away comes back with nothing drawn.
			this._register(addDisposableListener(scene.element, 'webglcontextlost', event => event.preventDefault()));
			this._register(addDisposableListener(scene.element, 'webglcontextrestored', () => this.requestDraw()));
			this.applyColors();
			this.layout(true);
			return scene;
		}, error => {
			this.sceneLoading = undefined;
			throw error;
		});
		return this.sceneLoading;
	}

	private showBuilt(built: IBaseHalfWorldBuilt, scene: IBaseHalfWorldViewScene, text: string, read: IBaseHalfWorldFileRead): void {
		this.engineFailure = undefined;
		this.editable = baseHalfWorldEditable(text);
		const resource = this.resource;
		const workspaceFolder = this.workspaceFolder;
		// The parameters the world takes from shared files are shown from the texts the world was read with, each file by its path from the
		// workspace folder: those the world's own text names, since a file of sizes holds those of every part that shares it.
		this.sharedNumbers = baseHalfWorldSharedNumbers(read.reading.world?.sharedParameters, read.shared, file => resource && workspaceFolder ? baseHalfWorldUsedFilePath(workspaceFolder, resource, baseHalfWorldUsedPath(resource.path, file)) : file, baseHalfWorldNamesIn(text));
		const selectedFile = this.selection ? baseHalfWorldFileOfObject(this.selection.object, this.objects) : undefined;
		this.objects = this.viewObjectsOf(built);
		this.parts = new Map(built.objects.flatMap(object => object.from && resource ? [[object.name, { resource: resource.with({ path: object.from.file }), object: object.from.object }] as const] : []));
		this.interferences = built.interferences;
		this.meshes = built.objects.map(object => object.mesh);
		this.fileBodies = this.sceneBodiesOf(built);
		scene.setBodies(this.fileBodies);
		// The space each pair shares is drawn over the bodies, which keep their own colours and edges.
		const shared = built.interferences.flatMap(pair => pair.mesh ? [pair.mesh] : []);
		scene.setSharedSpaces(shared);
		this.root.setAttribute('data-world-shared', String(shared.length));
		this.builds++;
		// A preview of the joints is shown against the build at once, and what is hidden, seen through, and cut stays through it.
		if (read.reading.world) {
			this.joints.built(read.reading.world, text, read);
			// A run that is wanted starts again with the world that is built.
			this.run.built(read.reading.world, text, read);
		}
		this.looking.built();
		this.fileErrors.classList.add('hidden');
		this.stage.classList.remove('hidden');
		this.controls.setVisible(true);
		// The panel comes with the world, beside it in a view wide enough: the world is fitted to the room it leaves.
		this.numbers.setAvailable(true);
		this.root.classList.toggle('numbers-shown', this.numbers.shown);
		// The stage has its room again when it was given to an error of the file.
		this.layout();
		const drawn = this.meshes.some(mesh => !!mesh);
		this.controls.setEnabled(drawn);
		if (built.objects.length === 0) {
			this.showNotice(localize('basehalf.world.noObjects', "This world has no objects."));
		} else {
			this.notice.classList.add('hidden');
		}
		this.showProblems();
		// The look stays where it is through a build; the first bodies are fitted as the card's picture fits them.
		if (!this.look && drawn) {
			this.fit();
		}
		const kept = keepBaseHalfWorldSelection(this.selection, this.objects);
		// What agents see changes with the selection, and with the file a selected object is taken from.
		const changed = kept !== this.selection || (kept ? baseHalfWorldFileOfObject(kept.object, this.objects) : undefined) !== selectedFile;
		this.selection = kept;
		this.applySelectionToScene();
		if (changed) {
			this.reportSelection(false);
		}
		this.numbers.setAvailable(true);
		this.numbersShownChanged();
		this.setState(built.objects.length === 0 ? 'empty' : 'built');
		this.root.setAttribute('data-world-builds', String(this.builds));
		// Drawn now, so that the frame Card Detail fades in with holds the world.
		this.draw();
	}

	/** The corners of every body that is not hidden, where it is shown, for fitting. */
	private positions(): Float32Array[] {
		const positions: Float32Array[] = [];
		const moves = this.shownMoves();
		this.shownMeshes().forEach((mesh, index) => {
			const object = this.objects[index];
			if (!mesh || (object && this.looking.looks.isHidden(object.name))) {
				return;
			}
			const move = moves[index];
			if (!move) {
				positions.push(mesh.positions);
				return;
			}
			const moved = new Float32Array(mesh.positions.length);
			for (let i = 0; i + 2 < moved.length; i += 3) {
				moved.set(applyBaseHalfWorldMatrix(move, [mesh.positions[i], mesh.positions[i + 1], mesh.positions[i + 2]]), i);
			}
			positions.push(moved);
		});
		return positions;
	}

	/**
	 * The objects of the world as they are built for the view: by name, with
	 * the names of their faces, their steps, whether their body is closed and
	 * in how many pieces, the file their steps are in, and why one could not
	 * be built.
	 */
	viewObjectsOf(built: IBaseHalfWorldBuilt): IBaseHalfWorldViewObject[] {
		const resource = this.resource;
		const workspaceFolder = this.workspaceFolder;
		return built.objects.map(object => ({
			name: object.name,
			faces: object.faces,
			steps: object.steps,
			closed: object.mesh && object.bounds ? object.bounds.closed : undefined,
			...(object.mesh && object.bounds ? { pieces: object.bounds.pieces } : {}),
			// The file an object's steps are in, as agents are told it: from the workspace folder.
			...(object.from && resource && workspaceFolder ? { file: baseHalfWorldUsedFilePath(workspaceFolder, resource, object.from.file) } : {}),
			...(object.density !== undefined ? { density: object.density } : {}),
			...(object.error !== undefined ? { error: object.error } : {})
		}));
	}

	/** The bodies of a build as the scene draws them: each mesh with its colours. */
	sceneBodiesOf(built: IBaseHalfWorldBuilt): (IBaseHalfWorldSceneBody | undefined)[] {
		return built.objects.map(object => object.mesh ? { mesh: object.mesh, color: baseHalfWorldColor(object.color), faceColors: object.faceColors?.map(written => written === undefined ? undefined : baseHalfWorldColor(written)) } : undefined);
	}

	/** The meshes of the bodies as they are drawn: those of a pose that was built, or else the file's. */
	shownMeshes(): readonly (IBaseHalfWorldMesh | undefined)[] {
		return this.joints.poseBodies?.meshes ?? this.meshes;
	}

	/** The objects as they are drawn: those of a pose that was built, or else the file's. */
	shownObjects(): readonly IBaseHalfWorldViewObject[] {
		return this.joints.poseBodies?.objects ?? this.objects;
	}

	/** How each body is moved from where it was built, by its place, for a pose of the joints. */
	shownMoves(): readonly (BaseHalfWorldMatrix | undefined)[] {
		return this.joints.moves;
	}

	/** Whether a pose of the joints moved an object from where the file has it: it then has no arrows. */
	movedInPose(body: number): boolean {
		return this.joints.previewing && (!!this.joints.poseBodies || !!this.joints.moves[body]);
	}

	/** Whether an object is hidden in the view. */
	isHidden(name: string): boolean {
		return this.looking.looks.isHidden(name);
	}

	//#endregion

	//#region What takes the place of the world, and what stands with it

	private setState(state: WorldViewState): void {
		this.root.setAttribute('data-world-state', state);
	}

	private showNotice(text: string): void {
		this.notice.textContent = text;
		this.notice.classList.remove('hidden');
	}

	/** One line where the world would be, with nothing of a world drawn. */
	private showInPlace(state: WorldViewState, text: string): void {
		this.forgetBuilt();
		this.fileErrors.classList.add('hidden');
		this.showNotice(text);
		this.setState(state);
	}

	/** An error of the file takes the place of the view: each with its place, its line, and what is wrong, in words. */
	private showFileErrors(errors: readonly IBaseHalfWorldFileError[]): void {
		this.forgetBuilt();
		this.notice.classList.add('hidden');
		clearNode(this.fileErrors);
		const heading = append(this.fileErrors, $('.basehalf-world-view-file-errors-heading'));
		heading.textContent = errors.length === 1
			? localize('basehalf.world.fileError', "This world is not built: its file has an error.")
			: localize('basehalf.world.fileErrors', "This world is not built: its file has {0} errors.", errors.length);
		const list = append(this.fileErrors, $('ul.basehalf-world-view-file-errors-list'));
		for (const error of errors) {
			const line = baseHalfWorldFileErrorLine(error);
			const item = append(list, $('li'));
			append(item, $('span.basehalf-world-view-file-error-place')).textContent = line.place;
			append(item, $('span.basehalf-world-view-file-error-message')).textContent = line.message;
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
		this.objects = [];
		this.interferences = [];
		this.meshes = [];
		this.joints.forgotten();
		this.run.forgotten();
		this.looking.cleared();
		this.editable = undefined;
		this.sharedNumbers = [];
		this.parts = new Map();
		this.refusal = undefined;
		this.scene?.setBodies([]);
		this.scene?.setSharedSpaces([]);
		this.root.removeAttribute('data-world-shared');
		this.numbers.setAvailable(false);
		this.numbers.setNotice(undefined);
		this.numbersShownChanged();
		this.engineFailure = undefined;
		this.stage.classList.add('hidden');
		this.controls.setVisible(false);
		this.strip.classList.add('hidden');
		if (this.selection) {
			this.selection = undefined;
			this.applySelectionToScene();
			this.reportSelection(false);
		} else {
			this.move.update();
		}
	}

	/**
	 * The strip at the top: a failure of the engine, and a line for each
	 * object that could not be built, each step that failed, each body that
	 * is not closed or is in several pieces, and each pair of objects that
	 * share space; then the lines of a run. A click on a line selects its
	 * object, the first of a pair. The lines are drawn again only when they
	 * change: while the world runs, the pose changes many times a second, and
	 * a line made anew under the pointer would lose the click begun on it.
	 */
	showProblems(): void {
		const lines: { readonly text: string; readonly object?: string; readonly kind?: 'refusal' | 'whole' | 'quiet' }[] = [];
		if (this.engineFailure !== undefined) {
			lines.push({ text: localize('basehalf.world.engineFailed', "The engine failed: {0}", this.engineFailure) });
		}
		// Why a change was not written is said in the panel of numbers, and here while the panel is hidden.
		if (this.refusal !== undefined && !this.numbers.shown) {
			lines.push({ text: this.refusal, kind: 'refusal' });
		}
		// While the joints are moved, what shares space is that of the pose that is shown, once the worker has answered for it.
		for (const problem of baseHalfWorldProblems(this.objects, this.joints.interferences ?? this.interferences)) {
			lines.push({ text: problem.text, object: problem.object });
		}
		for (const line of this.run?.lines() ?? []) {
			lines.push({ text: line.text, ...(line.object !== undefined ? { object: line.object } : {}), ...(line.whole ? { kind: 'whole' as const } : line.quiet ? { kind: 'quiet' as const } : {}) });
		}
		const shown = JSON.stringify(lines);
		if (shown !== this.shownProblems) {
			this.shownProblems = shown;
			clearNode(this.problems);
			this.problemListeners.clear();
			for (const each of lines) {
				const object = each.object;
				const line = append(this.problems, object !== undefined ? $('button.basehalf-world-view-problem') : $('.basehalf-world-view-problem'));
				line.textContent = each.text;
				line.classList.toggle('basehalf-world-view-refusal', each.kind === 'refusal');
				// Why a run cannot begin is read to its end; what a run says that is no finding is quiet, and whole.
				line.classList.toggle('whole', each.kind === 'whole' || each.kind === 'quiet');
				line.classList.toggle('quiet', each.kind === 'quiet');
				if (object !== undefined) {
					(line as HTMLButtonElement).type = 'button';
					// The press leaves the keyboard with the world.
					this.problemListeners.add(addDisposableListener(line, 'mousedown', event => event.preventDefault()));
					this.problemListeners.add(addDisposableListener(line, 'click', () => this.select({ object })));
				}
			}
		}
		this.showStrip();
	}

	/** The strip shows while it has a line, or the entry of a serial port. */
	showStrip(): void {
		this.problems.classList.toggle('hidden', !this.problems.firstChild);
		this.strip.classList.toggle('hidden', !this.problems.firstChild && this.run?.serialBox.classList.contains('hidden') !== false);
	}

	//#endregion

	//#region The look

	private layout(force = false): void {
		if (this.disposed) {
			return;
		}
		// The panel stands beside the world while the view is wide enough, and lies over it otherwise.
		const beside = this.root.clientWidth >= BASEHALF_WORLD_PANEL_BESIDE_FROM;
		if (beside !== this.panelBeside) {
			this.panelBeside = beside;
			this.root.classList.toggle('panel-beside', beside);
			this.root.classList.toggle('panel-over', !beside);
		}
		const size = { width: this.stage.clientWidth, height: this.stage.clientHeight };
		if (!force && size.width === this.size.width && size.height === this.size.height) {
			return;
		}
		this.size = size;
		if (!this.scene || !(size.width > 0) || !(size.height > 0)) {
			return;
		}
		this.scene.setSize(size, PixelRatio.getInstance(getWindow(this.root)).value);
		// A world that was built while the view had no room is fitted now.
		if (!this.look && this.meshes.some(mesh => !!mesh)) {
			this.fit();
		}
		// Sizing clears what was drawn: it is drawn again in the same frame.
		this.draw();
	}

	private changeLook(change: (look: IBaseHalfWorldLook) => IBaseHalfWorldLook): void {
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
			this.controls.setZoom(baseHalfWorldZoom(this.look, this.fitScale));
		}
		this.move.lookChanged();
		this.joints.lookChanged();
		this.requestDraw();
	}

	/** How much of the stage's width, from its left, the world is fitted to: all of it, less the panel where it lies over the world. */
	private room(): number {
		return this.numbers.shown && !this.panelBeside ? this.size.width - BASEHALF_WORLD_PANEL_WIDTH : this.size.width;
	}

	private zoomAt(factor: number, at: IBaseHalfWorldViewPoint): void {
		const limits = { min: this.fitScale * BASEHALF_WORLD_MIN_ZOOM, max: this.fitScale * BASEHALF_WORLD_MAX_ZOOM };
		this.changeLook(look => zoomBaseHalfWorldLook(look, factor, at, this.size, limits));
	}

	/** A turn is about what is in the middle of the view: the body there, or else the middle of the bodies. */
	private beginTurn(): void {
		const look = this.look;
		if (!look) {
			return;
		}
		const hit = this.pick({ x: this.size.width / 2, y: this.size.height / 2 });
		const about = hit?.point ?? this.middleOfBodies();
		if (about) {
			// Along the line of sight only, so nothing that is drawn moves.
			this.look = baseHalfWorldLookAbout(look, about);
		}
	}

	/** The boxes that hold the bodies where they are shown. */
	private bodyBoxes(): readonly IBox[] {
		const meshes = this.shownMeshes();
		const moves = this.shownMoves();
		if (this.boxes?.of === meshes && this.boxes.moves === moves) {
			return this.boxes.boxes;
		}
		const boxes: IBox[] = [];
		meshes.forEach((mesh, index) => {
			const box = mesh && mesh.positions.length >= 3 ? baseHalfWorldShownBox(mesh, moves[index]) : undefined;
			if (box) {
				boxes.push(box);
			}
		});
		this.boxes = { of: meshes, moves, boxes };
		return boxes;
	}

	private middleOfBodies(): BaseHalfWorldVec3 | undefined {
		const boxes = this.bodyBoxes();
		if (boxes.length === 0) {
			return undefined;
		}
		const middle: [number, number, number] = [0, 0, 0];
		for (let axis = 0; axis < 3; axis++) {
			middle[axis] = (Math.min(...boxes.map(box => box.min[axis])) + Math.max(...boxes.map(box => box.max[axis]))) / 2;
		}
		return middle;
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

	/** Draws the world now, in the frame this is called in. */
	drawNow(): void {
		this.draw();
	}

	private draw(): void {
		this.drawScheduled = false;
		if (this.disposed || !this.scene || !this.look) {
			return;
		}
		// The glow of a light is drawn where the light is seen from where the eye stands now.
		if (this.run.glowing) {
			// What is hidden, seen through, and cut changes what the eye meets: the lights are looked at again then.
			const looking = `${this.shownObjects().map((_, body) => this.looking.passes(body) ? 1 : 0).join('')} ${JSON.stringify(this.looking.section ?? null)}`;
			this.scene.setGlowsSeen(this.run.glowsSeen(getWindow(this.root).performance.now(), looking));
		}
		// A body that a hand is moving is drawn away from its box, and a trail lies where its object went: the eye stands before both.
		this.scene.draw(this.look, baseHalfWorldReach(this.look, [...this.bodyBoxes(), ...this.run.trailBoxes]) + this.move.reach);
		const look = this.look;
		const round = (value: number) => Math.round(value * 1e4) / 1e4;
		// What a check of the window reads: from where the world is seen, and how large, and how many pictures were drawn.
		this.root.setAttribute('data-world-look', [look.turn, look.tilt, look.scale, ...look.center].map(round).join(' '));
		this.root.setAttribute('data-world-draws', String(++this.draws));
	}

	private applyColors(): void {
		const theme = this.themeService.getColorTheme();
		const tint = theme.getColor(BASEHALF_WORLD_SELECTED_FACE)?.rgba;
		const edge = theme.getColor(BASEHALF_WORLD_SELECTED_EDGE)?.rgba;
		// The space two objects share has the colour of the words that say so in the strip at the top.
		const problem = theme.getColor(errorForeground)?.rgba;
		const axes = [BASEHALF_WORLD_AXIS_X, BASEHALF_WORLD_AXIS_Y, BASEHALF_WORLD_AXIS_Z].map(axis => theme.getColor(axis)?.rgba);
		const [x, y, z] = axes;
		const rim = theme.getColor(BASEHALF_WORLD_AXIS_RIM)?.rgba;
		if (tint && edge && problem && x && y && z && rim) {
			this.scene?.setColors({
				tint: [tint.r / 255, tint.g / 255, tint.b / 255, tint.a],
				strongEdge: [edge.r / 255, edge.g / 255, edge.b / 255],
				problem: [problem.r / 255, problem.g / 255, problem.b / 255],
				axes: [[x.r / 255, x.g / 255, x.b / 255], [y.r / 255, y.g / 255, y.b / 255], [z.r / 255, z.g / 255, z.b / 255]],
				axisRim: [rim.r / 255, rim.g / 255, rim.b / 255]
			});
		}
	}

	//#endregion

	//#region Pointing

	/**
	 * What lies under a place of the view, where it is shown: a click passes
	 * what is hidden, what is seen through, and what a section takes away, and
	 * meets the fill of a cut.
	 */
	pick(at: IBaseHalfWorldViewPoint): IBaseHalfWorldHit | undefined {
		const look = this.look;
		if (!look) {
			return undefined;
		}
		const reach = baseHalfWorldReach(look, this.bodyBoxes());
		const section = this.looking.section;
		const objects = this.shownObjects();
		return pickBaseHalfWorld(this.shownMeshes(), baseHalfWorldRayAt(look, this.size, at, reach * 1.01 + 1), {
			passes: body => this.looking.passes(body),
			moves: this.shownMoves(),
			...(section ? { section: { axis: section.axis, at: section.at, side: baseHalfWorldSectionSide(look, section.axis), filled: body => objects[body]?.closed === true && !this.looking.passes(body) } } : {})
		});
	}

	/**
	 * A press and release at one place: on a face it selects the face and its
	 * object, on the fill of a section its object, on nothing the world. The
	 * point is where the face is in the file: a body that a pose moved is moved
	 * back with it.
	 */
	private click(at: IBaseHalfWorldViewPoint): void {
		this.host.noteUserInteraction();
		const hit = this.pick(at);
		this.select(hit ? baseHalfWorldSelectionAt(this.shownObjects(), { ...hit, point: hit.builtPoint }) : undefined);
	}

	private select(selection: IBaseHalfWorldSelection | undefined): void {
		this.selection = selection;
		this.showRefusal(undefined);
		this.applySelectionToScene();
		this.reportSelection(true);
		this.showNumbers();
		this.requestDraw();
	}

	/** A click on a name in the list of objects selects the object, as a line of the strip does. */
	selectObject(name: string): void {
		this.host.noteUserInteraction();
		this.select({ object: name });
	}

	/** The selected face tinted with its outline drawn stronger, or the edges of a selected object. */
	private applySelectionToScene(): void {
		const selection = this.selection;
		const marked = baseHalfWorldSelectedFaces(selection, this.shownObjects());
		const mesh = marked ? this.shownMeshes()[marked.body] : undefined;
		if (marked && mesh) {
			this.scene?.setMark(marked.faces
				? { body: marked.body, faces: marked.faces, lines: baseHalfWorldFacesOutline(mesh, new Set(marked.faces)) }
				: { body: marked.body, faces: [], lines: mesh.edges });
		} else {
			this.scene?.setMark(undefined);
		}
		// A selected object has the arrows that move it, and Delete removes it; its row in the panel is marked.
		this.move.update();
		this.looking.selectionChanged();
		this.objectSelected.set(!!selection && BaseHalfWorldView.withKeyboard === this);
		const label = selection ? baseHalfWorldPartLabel(selection.object, selection.face?.name) : '';
		clearNode(this.selected);
		if (selection) {
			append(this.selected, $('span.basehalf-world-view-selected-object')).textContent = selection.object;
			if (selection.face) {
				append(this.selected, $('span.basehalf-world-view-selected-face')).textContent = selection.face.name;
			}
		}
		this.selected.classList.toggle('hidden', !selection);
		// The hover adds the file an object is taken from, where its steps are.
		const file = selection ? baseHalfWorldFileOfObject(selection.object, this.objects) : undefined;
		const told = file !== undefined ? localize('basehalf.world.selectedFromFile', "{0}, from {1}", label, file) : label;
		setBaseHalfHover(this.selected, file !== undefined ? told : undefined);
		this.selected.setAttribute('aria-label', told);
	}

	/** Tells Card Detail what agents see of the world, and says a new selection to what reads the window aloud. */
	private reportSelection(announce: boolean): void {
		this.host.setSelectionForAgents(baseHalfWorldSelectionForAgents(this.path, this.selection, this.objects));
		if (announce) {
			status(this.selection
				? localize('basehalf.world.selectedStatus', "Selected {0}", baseHalfWorldPartLabel(this.selection.object, this.selection.face?.name))
				: localize('basehalf.world.nothingSelectedStatus', "Nothing selected in the world"));
		}
	}

	//#endregion

	//#region The keyboard

	private onKeyDown(event: KeyboardEvent): void {
		if (event.defaultPrevented || event.isComposing) {
			return;
		}
		// Escape puts back an object that is being dragged, and nothing is written.
		if (event.key === 'Escape' && this.move.cancel()) {
			event.preventDefault();
			return;
		}
		// Escape then puts the world back as the file has it, its joints and the trails a run drew, before it clears a selection;
		// while the world runs, the run holds them.
		if (event.key === 'Escape' && !this.run.holds) {
			const joints = this.joints.reset();
			if (this.run.clearTrails() || joints) {
				event.preventDefault();
				return;
			}
		}
		// Escape clears a selection first; with none it goes on to Card Detail, which closes.
		if (event.key === 'Escape' && this.selection) {
			event.preventDefault();
			this.select(undefined);
			return;
		}
		if (event.target !== this.stage || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
			return;
		}
		// The arrow keys turn the world, as a drag does for who has no pointer.
		const turn = event.key === 'ArrowLeft' ? [-1, 0] : event.key === 'ArrowRight' ? [1, 0] : event.key === 'ArrowUp' ? [0, -1] : event.key === 'ArrowDown' ? [0, 1] : undefined;
		if (turn && this.look) {
			event.preventDefault();
			this.beginTurn();
			this.changeLook(look => turnBaseHalfWorldLook(look, turn[0] * ARROW_KEY_PIXELS, turn[1] * ARROW_KEY_PIXELS));
		}
	}

	private lostKeyboard(): void {
		if (BaseHalfWorldView.withKeyboard === this) {
			BaseHalfWorldView.withKeyboard = undefined;
		}
		this.hasKeyboard.reset();
		this.objectSelected.reset();
	}

	//#endregion

	//#region Changing the world by hand

	/** A change was written into a file of the world: the world is read and built from its files now, without the wait for more changes. */
	wrote(): void {
		void this.load();
	}

	/** Where the world is drawn, which holds the keyboard. */
	get stageElement(): HTMLElement {
		return this.stage;
	}

	get isDisposed(): boolean {
		return this.disposed;
	}

	/** A hand set joints that no drive moves: a run of the world takes them too. */
	jointsSetByHand(values: ReadonlyMap<string, number>): void {
		this.run.setByHand(values);
	}

	/** A hand put a joint back where the file has it by its Reset: a trail goes with the pose of the joints a drive moves (D189). */
	jointReset(name: string): void {
		this.run.jointReset(name);
	}

	/** What a run adds to the strip changed. */
	runLinesChanged(): void {
		this.showProblems();
	}

	/** The engine that builds the world, which the parts of the view ask too. */
	get engine(): IBaseHalfWorldEngineService {
		return this.engineService;
	}

	/** The key the check of the joints runs under in the engine. */
	get checkKey(): string {
		return `check:${this.engineKey ?? ''}`;
	}

	/**
	 * Builds a pose of the joints with the bodies of the view, so that only
	 * what moved is placed again (docs/specs/worlds.md, "Joints in the view"):
	 * the checks of what shares space, with the mesh of each such space, and
	 * the meshes of the bodies where a value changes the steps of an object.
	 * The newest pose takes the place of one that has not begun, and no build
	 * of the file is taken the place of.
	 */
	buildPose(world: IBaseHalfWorld, read: IBaseHalfWorldFileRead | undefined, meshes: boolean): Promise<IBaseHalfWorldBuilt | undefined> {
		const key = this.engineKey;
		if (!key) {
			return Promise.resolve(undefined);
		}
		return this.engineService.build(key, world, {
			meshes, checks: true, spaces: !meshes, queue: `pose:${key}`,
			...(read?.used ? { used: read.used } : {}), ...(read?.boards ? { boards: read.boards } : {}), ...(read?.boardShared ? { boardShared: read.boardShared } : {})
		});
	}

	/**
	 * The pose of the joints changed: the bodies are drawn where it has them,
	 * the space they share is that of the pose once the worker has answered,
	 * and an object it moved has no arrows. `bodiesChanged` says that the
	 * bodies of a built pose came or went.
	 */
	poseChanged(bodiesChanged: boolean): void {
		const scene = this.scene;
		if (!scene) {
			return;
		}
		if (bodiesChanged) {
			scene.setBodies(this.joints.poseBodies?.bodies ?? this.fileBodies);
			this.looking.apply();
			this.applySelectionToScene();
		}
		scene.setBodyMoves(this.shownMoves());
		// A trail made on an object moves with it (D190).
		this.run.posed();
		this.showSharedSpaces();
		this.move.update();
		this.showProblems();
		this.requestDraw();
	}

	/** The worker answered what shares space at the pose that is shown. */
	poseChecked(): void {
		this.showSharedSpaces();
		this.showProblems();
		this.requestDraw();
	}

	/** The space two objects share where the world is shown: the file's, or the pose's once answered, or none until then. */
	private showSharedSpaces(): void {
		const interferences = this.joints.interferences ?? this.interferences;
		const shared = interferences.flatMap(pair => pair.mesh ? [pair.mesh] : []);
		this.scene?.setSharedSpaces(shared);
		this.root.setAttribute('data-world-shared', String(shared.length));
	}

	/** Writes the value a joint stands at into the world's file, at the parameter's value, as a typed number is written. Answers why it was not written, or nothing. */
	async writeJoint(name: string, value: string): Promise<string | undefined> {
		const resource = this.resource;
		const place = this.editable?.parameters.find(row => row.name === name)?.fields[0]?.place;
		if (!resource || place === undefined) {
			return localize('basehalf.world.fileGone', "The file of this number is not shown any more.");
		}
		this.showRefusal(undefined);
		const written = await this.writing.typed(resource, place, value, localize('basehalf.world.numbers.changeParameter', "Change {0}", name));
		if (!this.disposed) {
			this.showRefusal(written.problem);
		}
		return written.problem;
	}

	/**
	 * Delete and Backspace with the keyboard on the world: takes the selected
	 * object out of the world's file, as one step of undo. Nothing is selected
	 * afterwards.
	 */
	removeSelectedObject(): void {
		const selection = this.selection;
		const resource = this.resource;
		if (!selection || !resource || this.move.dragging || this.numbers.hasKeyboard) {
			return;
		}
		this.host.noteUserInteraction();
		void this.writing.removed(resource, selection.object).then(problem => {
			if (this.disposed) {
				return;
			}
			if (problem !== undefined) {
				this.showRefusal(problem);
			} else if (this.selection?.object === selection.object) {
				this.select(undefined);
			}
		});
	}

	/** Writes where an object stands after an arrow moved it. Answers why it was not written, or nothing. */
	async writeMove(object: string, axis: BaseHalfWorldAxis, distance: number): Promise<string | undefined> {
		const resource = this.resource;
		if (!resource) {
			return '';
		}
		const problem = await this.writing.moved(resource, object, axis, distance);
		if (!this.disposed) {
			this.showRefusal(problem);
		}
		return problem;
	}

	/**
	 * Writes what was typed into a field of the panel: into the world's file,
	 * into the file of the part the selected object is taken from, or, for a
	 * shared parameter, into the file it is written in.
	 */
	private writeNumber(field: IBaseHalfWorldNumbersField, typed: string): Promise<BaseHalfWorldNumberWritten> {
		const world = this.resource;
		const resource = field.file === 'part' ? (this.selection ? this.parts.get(this.selection.object)?.resource : undefined)
			: field.file === 'shared' ? (world && field.sharedFile !== undefined ? world.with({ path: baseHalfWorldUsedPath(world.path, field.sharedFile) }) : undefined)
				: world;
		if (!resource || !world) {
			return Promise.resolve({ problem: localize('basehalf.world.fileGone', "The file of this number is not shown any more.") });
		}
		this.host.noteUserInteraction();
		this.showRefusal(undefined);
		// A shared parameter is a size of the world that is shown: what the world would be refused for is not written.
		return this.writing.typed(resource, field.place, typed, field.change, field.file === 'shared' ? world : undefined);
	}

	/** Says why a change of a hand was not written, in the panel of numbers and, while that is hidden, in the strip. Without a reason, what was said goes. */
	private showRefusal(text: string | undefined): void {
		if (this.refusal === text) {
			return;
		}
		this.refusal = text;
		this.numbers.setNotice(text);
		this.showProblems();
		if (text !== undefined) {
			status(text);
		}
	}

	/** The panel of numbers was shown or hidden, or the world it shows the numbers of came or went. */
	private numbersShownChanged(): void {
		this.root.classList.toggle('numbers-shown', this.numbers.shown);
		this.showProblems();
		this.showNumbers();
	}

	/**
	 * Fills the panel of numbers from the files: the parameters the world
	 * takes from shared files, each under its file, the parameters of the
	 * world, where the selected object stands, and the step that made the
	 * selected face. The step of an object taken from another file is read
	 * from that file, which is where a change of it is written.
	 */
	private showNumbers(): void {
		const shown = ++this.numbersShown;
		if (!this.numbers.shown) {
			return;
		}
		const selection = this.selection;
		const quiet = !selection
			? localize('basehalf.world.numbers.noObject', "No object selected")
			: !selection.face ? localize('basehalf.world.numbers.noFace', "No face selected") : undefined;
		const part = selection?.face ? this.parts.get(selection.object) : undefined;
		// A joint's row has its slider under it.
		const joints = new Set(this.joints.values.all.map(joint => joint.name));
		const show = (read?: IBaseHalfWorldNumbersPart) => this.numbers.show(baseHalfWorldNumbers(this.editable, selection, read, this.sharedNumbers, joints), quiet);
		if (!selection || !part) {
			show();
			return;
		}
		const path = baseHalfWorldFileOfObject(selection.object, this.objects) ?? basename(part.resource);
		void this.fileService.readFile(part.resource).then(content => baseHalfWorldEditable(baseHalfWorldFileText(content.value.toString())), () => undefined).then(editable => {
			// A later selection or build shows its own numbers.
			if (!this.disposed && shown === this.numbersShown) {
				show({ editable, object: part.object, path });
			}
		});
	}

	//#endregion
}
