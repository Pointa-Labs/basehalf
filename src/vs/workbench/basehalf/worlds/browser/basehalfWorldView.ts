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
import { IBaseHalfWorldInterference } from '../../../../platform/basehalfWorlds/common/basehalfWorldBuilder.js';
import { BaseHalfWorldVec3, IBaseHalfWorldFileError } from '../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { baseHalfWorldColor } from '../../../../platform/basehalfWorlds/common/basehalfWorldMeshFiles.js';
import { IBaseHalfWorldMesh } from '../../../../platform/basehalfWorlds/common/basehalfWorldPicture.js';
import { readBaseHalfWorld } from '../../../../platform/basehalfWorlds/common/basehalfWorldReader.js';
import { IFileService } from '../../../../platform/files/common/files.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import { ILogService } from '../../../../platform/log/common/log.js';
import { IThemeService } from '../../../../platform/theme/common/themeService.js';
import { baseHalfWorldPartLabel } from '../../agentArea/common/basehalfAgentSelection.js';
import { IBaseHalfCardDetailHost, IBaseHalfCardDetailSurfaceInstance } from '../../cardDetail/browser/basehalfCardDetailSurface.js';
import { IBaseHalfCardDetailState } from '../../navigation/common/basehalfCanvasNavigation.js';
import { BaseHalfSetting } from '../../shell/common/basehalfConfiguration.js';
import { setBaseHalfHover } from '../../ui/browser/basehalfHover.js';
import { BASEHALF_CARD_WARNING, BASEHALF_WORLD_SELECTED_EDGE, BASEHALF_WORLD_SELECTED_FACE } from '../../ui/common/basehalfColors.js';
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
import { baseHalfWorldFacesOutline, IBaseHalfWorldHit, pickBaseHalfWorld } from '../common/basehalfWorldPicking.js';
import { baseHalfWorldFileText, baseHalfWorldReadVersion, baseHalfWorldUsedFilePath, IBaseHalfWorldUsedFileRead, readBaseHalfWorldUsedFiles } from '../common/basehalfWorldUsedFiles.js';
import {
	baseHalfWorldFileErrorLine,
	baseHalfWorldFileOfObject,
	baseHalfWorldProblems,
	baseHalfWorldSelectedFaces,
	baseHalfWorldSelectionAt,
	baseHalfWorldSelectionForAgents,
	baseHalfWorldSharingBodies,
	IBaseHalfWorldSelection,
	IBaseHalfWorldViewObject,
	keepBaseHalfWorldSelection
} from '../common/basehalfWorldViewState.js';
import { baseHalfWorldVersion } from '../common/basehalfWorlds.js';
import { IBaseHalfWorldBuilt, IBaseHalfWorldEngineService } from './basehalfWorldEngineService.js';
import { BaseHalfWorldViewControls } from './basehalfWorldViewControls.js';
import { installBaseHalfWorldViewGestures } from './basehalfWorldViewGestures.js';
import { BaseHalfWorldThreeScene, IBaseHalfWorldViewScene } from './basehalfWorldViewScene.js';
import { loadBaseHalfWorldViewVendor } from './basehalfWorldViewVendor.js';

/** The world view has the keyboard: the keys that zoom then zoom the world (each part zooms by itself, rule 1). */
export const BaseHalfWorldViewFocusContext = new RawContextKey<boolean>('basehalfWorldViewFocus', false, localize('basehalf.world.focus', "Whether the world view has the keyboard"));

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
 * moved, zoomed, and pointed in. It follows its file and the world files
 * that one uses: when one of them changes it builds again and keeps the look
 * and, by its name, what is selected. What is selected is what agents see.
 */
export class BaseHalfWorldView extends Disposable implements IBaseHalfCardDetailSurfaceInstance {

	/** The view that has the keyboard, which the keys that zoom act on. */
	static withKeyboard: BaseHalfWorldView | undefined;

	readonly drawsInTransitions = true;

	private readonly root: HTMLElement;
	/** Where the world is drawn, and what holds the keyboard. */
	private readonly stage: HTMLElement;
	private readonly problems: HTMLElement;
	private readonly notice: HTMLElement;
	private readonly fileErrors: HTMLElement;
	private readonly selected: HTMLElement;
	private readonly controls: BaseHalfWorldViewControls;
	private readonly hasKeyboard: IContextKey<boolean>;
	private readonly problemListeners = this._register(new DisposableStore());

	private scene: IBaseHalfWorldViewScene | undefined;
	private sceneLoading: Promise<IBaseHalfWorldViewScene> | undefined;
	private resource: URI | undefined;
	private workspaceFolder: URI | undefined;
	private path = '';
	/** The key the engine keeps this view's bodies under. */
	private engineKey: string | undefined;
	/** The version of the file, and of the files it uses, that is shown or was last tried. */
	private shownVersion: string | undefined;
	/** The world files the shown world uses, which the view follows as its own file. */
	private usedFiles: readonly URI[] = [];
	private readonly usedWatches = this._register(new DisposableMap<string>());
	private loads = 0;
	private builds = 0;

	private objects: readonly IBaseHalfWorldViewObject[] = [];
	/** The objects of the shown world that share space. */
	private interferences: readonly IBaseHalfWorldInterference[] = [];
	private meshes: readonly (IBaseHalfWorldMesh | undefined)[] = [];
	/** The boxes that hold the bodies, worked out once for each build. */
	private boxes: { readonly of: readonly (IBaseHalfWorldMesh | undefined)[]; readonly boxes: readonly IBox[] } | undefined;
	private look: IBaseHalfWorldLook | undefined;
	/** The scale at which the world last fitted the view: the control's 100%. */
	private fitScale = 1;
	private size: IBaseHalfWorldViewSize = { width: 0, height: 0 };
	private selection: IBaseHalfWorldSelection | undefined;
	private engineFailure: string | undefined;
	private drawScheduled = false;
	private disposed = false;

	constructor(
		container: HTMLElement,
		private readonly host: IBaseHalfCardDetailHost,
		private readonly createScene: BaseHalfWorldViewSceneFactory | undefined,
		@IFileService private readonly fileService: IFileService,
		@IBaseHalfWorldEngineService private readonly engineService: IBaseHalfWorldEngineService,
		@IThemeService private readonly themeService: IThemeService,
		@IConfigurationService private readonly configurationService: IConfigurationService,
		@IContextKeyService contextKeyService: IContextKeyService,
		@IInstantiationService instantiationService: IInstantiationService,
		@ILogService private readonly logService: ILogService
	) {
		super();
		this.root = append(container, $('.basehalf-world-view'));
		this.stage = append(this.root, $('.basehalf-world-view-stage'));
		this.stage.tabIndex = 0;
		this.stage.setAttribute('role', 'application');
		this.problems = append(this.root, $('.basehalf-world-view-problems.hidden'));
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
			fit: () => this.fit()
		}));

		this._register(installBaseHalfWorldViewGestures(this.stage, {
			beginTurn: () => this.beginTurn(),
			turn: (dx, dy) => this.changeLook(look => turnBaseHalfWorldLook(look, dx, dy)),
			pan: (dx, dy) => this.changeLook(look => panBaseHalfWorldLook(look, dx, dy)),
			zoom: (factor, at) => this.zoomAt(factor, at),
			click: at => this.click(at),
			wheelZooms: () => this.configurationService.getValue(BaseHalfSetting.CanvasWheel) === 'zoom'
		}));
		this._register(addDisposableListener(this.root, 'keydown', (event: KeyboardEvent) => this.onKeyDown(event)));

		// Which view has the keyboard, for the keys that zoom the world and not the window.
		this.hasKeyboard = BaseHalfWorldViewFocusContext.bindTo(contextKeyService);
		const focus = this._register(trackFocus(this.root));
		this._register(focus.onDidFocus(() => {
			BaseHalfWorldView.withKeyboard = this;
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
	}

	async open(state: IBaseHalfCardDetailState): Promise<void> {
		const resource = this.resource = state.resource;
		this.workspaceFolder = state.workspaceFolder;
		this.path = state.relativePath;
		this.engineKey = `view:${resource.toString()}`;
		this.stage.setAttribute('aria-label', localize('basehalf.world.viewName', "World {0}", basename(resource)));
		// The view changes nothing in the file.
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
		if (visible) {
			this.layout();
		}
	}

	focus(): void {
		this.stage.focus({ preventScroll: true });
	}

	override dispose(): void {
		this.disposed = true;
		if (this.engineKey) {
			this.engineService.forget(this.engineKey);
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

	/** Fits the world to the view from the direction it is seen from now. */
	fit(): void {
		const look = fitBaseHalfWorldLook(this.look ?? baseHalfWorldOpeningDirection(), this.positions(), this.size);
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
		// The files the world uses are followed as its own: one that changes, appears, or goes builds the world again.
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

	/** Follows the files the world was found to use, in place of those it used before. Each is watched, since one outside the workspace folder is watched by nothing else. */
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

	/** Reads the file and the files it uses and builds the world, unless what is shown is what the files hold. */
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
			// The file is as it is shown, and the world uses no other.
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
		const reading = readBaseHalfWorld(baseHalfWorldFileText(text));
		if (reading.errors) {
			this.shownVersion = version;
			this.followUsed([]);
			this.showFileErrors(reading.errors);
			return;
		}
		const read = await readBaseHalfWorldUsedFiles(this.fileService, resource, reading.world);
		if (stale()) {
			return;
		}
		this.followUsed(read.files);
		const readVersion = baseHalfWorldReadVersion(version, read.files);
		if (readVersion === this.shownVersion) {
			return;
		}
		this.shownVersion = readVersion;
		// From here on this build is the view's while no other content was read: a later reading that
		// finds what is being built ends at once, and must not take the build's place.
		const replaced = () => this.disposed || this.shownVersion !== readVersion;
		let built: IBaseHalfWorldBuilt | undefined;
		try {
			built = await this.engineService.build(key, reading.world, { meshes: true, checks: true, ...(read.used ? { used: read.used } : {}) });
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
			this.showBuilt(built, scene);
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

	private showBuilt(built: IBaseHalfWorldBuilt, scene: IBaseHalfWorldViewScene): void {
		this.engineFailure = undefined;
		const resource = this.resource;
		const workspaceFolder = this.workspaceFolder;
		const selectedFile = this.selection ? baseHalfWorldFileOfObject(this.selection.object, this.objects) : undefined;
		this.objects = built.objects.map(object => ({
			name: object.name,
			faces: object.faces,
			steps: object.steps,
			closed: object.mesh && object.bounds ? object.bounds.closed && object.bounds.pieces === 1 : undefined,
			// The file an object's steps are in, as agents are told it: from the workspace folder.
			...(object.from && resource && workspaceFolder ? { file: baseHalfWorldUsedFilePath(workspaceFolder, resource, object.from.file) } : {}),
			...(object.error !== undefined ? { error: object.error } : {})
		}));
		this.interferences = built.interferences;
		this.meshes = built.objects.map(object => object.mesh);
		scene.setBodies(built.objects.map(object => object.mesh ? { mesh: object.mesh, color: baseHalfWorldColor(object.color) } : undefined));
		scene.setProblemBodies(baseHalfWorldSharingBodies(this.objects, this.interferences));
		this.builds++;
		this.fileErrors.classList.add('hidden');
		this.stage.classList.remove('hidden');
		this.controls.setVisible(true);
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
		this.setState(built.objects.length === 0 ? 'empty' : 'built');
		this.root.setAttribute('data-world-builds', String(this.builds));
		// Drawn now, so that the frame Card Detail fades in with holds the world.
		this.draw();
	}

	/** The corners of every body, for fitting. */
	private positions(): Float32Array[] {
		const positions: Float32Array[] = [];
		for (const mesh of this.meshes) {
			if (mesh) {
				positions.push(mesh.positions);
			}
		}
		return positions;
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
		this.scene?.setBodies([]);
		this.scene?.setProblemBodies([]);
		this.engineFailure = undefined;
		this.stage.classList.add('hidden');
		this.controls.setVisible(false);
		this.problems.classList.add('hidden');
		if (this.selection) {
			this.selection = undefined;
			this.applySelectionToScene();
			this.reportSelection(false);
		}
	}

	/**
	 * The strip at the top: a failure of the engine, and a line for each
	 * object that could not be built, each step that failed, each body that
	 * is not closed, and each pair of objects that share space. A click on a
	 * line selects its object, the first of a pair.
	 */
	private showProblems(): void {
		clearNode(this.problems);
		this.problemListeners.clear();
		if (this.engineFailure !== undefined) {
			const line = append(this.problems, $('.basehalf-world-view-problem'));
			line.textContent = localize('basehalf.world.engineFailed', "The engine failed: {0}", this.engineFailure);
		}
		for (const problem of baseHalfWorldProblems(this.objects, this.interferences)) {
			const line = append(this.problems, $('button.basehalf-world-view-problem')) as HTMLButtonElement;
			line.type = 'button';
			line.textContent = problem.text;
			// The press leaves the keyboard with the world.
			this.problemListeners.add(addDisposableListener(line, 'mousedown', event => event.preventDefault()));
			this.problemListeners.add(addDisposableListener(line, 'click', () => this.select({ object: problem.object })));
		}
		this.problems.classList.toggle('hidden', !this.problems.firstChild);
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
		this.requestDraw();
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

	/** The boxes that hold the bodies. */
	private bodyBoxes(): readonly IBox[] {
		if (this.boxes?.of === this.meshes) {
			return this.boxes.boxes;
		}
		const boxes: IBox[] = [];
		for (const mesh of this.meshes) {
			if (!mesh || mesh.positions.length < 3) {
				continue;
			}
			const min: [number, number, number] = [Infinity, Infinity, Infinity];
			const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
			for (let i = 0; i + 2 < mesh.positions.length; i += 3) {
				for (let axis = 0; axis < 3; axis++) {
					min[axis] = Math.min(min[axis], mesh.positions[i + axis]);
					max[axis] = Math.max(max[axis], mesh.positions[i + axis]);
				}
			}
			boxes.push({ min, max });
		}
		this.boxes = { of: this.meshes, boxes };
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

	private requestDraw(): void {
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
		if (this.disposed || !this.scene || !this.look) {
			return;
		}
		this.scene.draw(this.look, baseHalfWorldReach(this.look, this.bodyBoxes()));
		const look = this.look;
		const round = (value: number) => Math.round(value * 1e4) / 1e4;
		// What a check of the window reads: from where the world is seen, and how large.
		this.root.setAttribute('data-world-look', [look.turn, look.tilt, look.scale, ...look.center].map(round).join(' '));
	}

	private applyColors(): void {
		const theme = this.themeService.getColorTheme();
		const tint = theme.getColor(BASEHALF_WORLD_SELECTED_FACE)?.rgba;
		const edge = theme.getColor(BASEHALF_WORLD_SELECTED_EDGE)?.rgba;
		// Two bodies that share space are marked as the card of their world is: in the colour of a warning.
		const problem = theme.getColor(BASEHALF_CARD_WARNING)?.rgba;
		if (tint && edge && problem) {
			this.scene?.setColors({
				tint: [tint.r / 255, tint.g / 255, tint.b / 255, tint.a],
				strongEdge: [edge.r / 255, edge.g / 255, edge.b / 255],
				problemEdge: [problem.r / 255, problem.g / 255, problem.b / 255]
			});
		}
	}

	//#endregion

	//#region Pointing

	private pick(at: IBaseHalfWorldViewPoint): IBaseHalfWorldHit | undefined {
		const look = this.look;
		if (!look) {
			return undefined;
		}
		const reach = baseHalfWorldReach(look, this.bodyBoxes());
		return pickBaseHalfWorld(this.meshes, baseHalfWorldRayAt(look, this.size, at, reach * 1.01 + 1));
	}

	/** A press and release at one place: on a face it selects the face and its object, on nothing the world. */
	private click(at: IBaseHalfWorldViewPoint): void {
		this.host.noteUserInteraction();
		const hit = this.pick(at);
		this.select(hit ? baseHalfWorldSelectionAt(this.objects, hit) : undefined);
	}

	private select(selection: IBaseHalfWorldSelection | undefined): void {
		this.selection = selection;
		this.applySelectionToScene();
		this.reportSelection(true);
		this.requestDraw();
	}

	/** The selected face tinted with its outline drawn stronger, or the edges of a selected object. */
	private applySelectionToScene(): void {
		const selection = this.selection;
		const marked = baseHalfWorldSelectedFaces(selection, this.objects);
		const mesh = marked ? this.meshes[marked.body] : undefined;
		if (marked && mesh) {
			this.scene?.setMark(marked.faces
				? { body: marked.body, faces: marked.faces, lines: baseHalfWorldFacesOutline(mesh, new Set(marked.faces)) }
				: { body: marked.body, faces: [], lines: mesh.edges });
		} else {
			this.scene?.setMark(undefined);
		}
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
	}

	//#endregion
}
