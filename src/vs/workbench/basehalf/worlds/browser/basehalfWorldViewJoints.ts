/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { $, addDisposableListener, append, clearNode, getWindow } from '../../../../base/browser/dom.js';
import { RunOnceScheduler } from '../../../../base/common/async.js';
import { Disposable, DisposableStore, MutableDisposable, toDisposable } from '../../../../base/common/lifecycle.js';
import { localize } from '../../../../nls.js';
import { BaseHalfWorldVec3, IBaseHalfWorld } from '../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { IBaseHalfWorldMesh } from '../../../../platform/basehalfWorlds/common/basehalfWorldPicture.js';
import { readBaseHalfWorld } from '../../../../platform/basehalfWorlds/common/basehalfWorldReader.js';
import { IBaseHalfWorldInterferenceData, IBaseHalfWorldJointCheck } from '../../../../platform/basehalfWorlds/common/basehalfWorldWorkerProtocol.js';
import { baseHalfWorldFreeJoints, BaseHalfWorldJointValues, BaseHalfWorldMatrix, baseHalfWorldJoints, baseHalfWorldPlacedPose, baseHalfWorldPose, formatBaseHalfWorldJointValue, IBaseHalfWorldJoint, IBaseHalfWorldPose, snapBaseHalfWorldJointValue } from '../common/basehalfWorldJoints.js';
import { baseHalfWorldPointInView } from '../common/basehalfWorldLook.js';
import { IBaseHalfWorldFileRead } from '../common/basehalfWorldUsedFiles.js';
import { IBaseHalfWorldViewObject } from '../common/basehalfWorldViewState.js';
import { IBaseHalfWorldBuilt } from './basehalfWorldEngineService.js';
import type { BaseHalfWorldView } from './basehalfWorldView.js';
import { IBaseHalfWorldSceneBody } from './basehalfWorldViewScene.js';
import { BaseHalfWorldViewSlider } from './basehalfWorldViewSlider.js';

/** What the panel shows of one joint: its slider, the value it stands at, Write and Reset, and what the check found. */
interface IJointElements {
	readonly element: HTMLElement;
	readonly slider: BaseHalfWorldViewSlider;
	readonly value: HTMLElement;
	readonly write: HTMLButtonElement;
	readonly reset: HTMLButtonElement;
	readonly reason: HTMLElement;
	readonly found: HTMLElement;
	readonly store: DisposableStore;
	/** The listeners of the lines of what was found, which go with the lines. */
	readonly foundListeners: DisposableStore;
	joint: IBaseHalfWorldJoint;
}

/**
 * While the world runs, what shares space is asked for a pose that has stood
 * still for this long, in milliseconds (docs/specs/world-running.md, "A run in
 * the world view"): the answer for a pose that moves on came when another was
 * shown, and was never drawn.
 */
const SPACES_WHILE_RUNNING_MS = 100;

/** A pose that was built in the worker, where a value changes the steps of an object. */
interface IBuiltPose {
	readonly key: string;
	readonly meshes: readonly (IBaseHalfWorldMesh | undefined)[];
	readonly objects: readonly IBaseHalfWorldViewObject[];
	readonly bodies: readonly (IBaseHalfWorldSceneBody | undefined)[];
	readonly interferences: readonly IBaseHalfWorldInterferenceData[];
}

/**
 * The joints of a world in its view (docs/specs/worlds.md, "Joints in the
 * view", D181): a slider under the field of each parameter of the world's own
 * file that has a range, which moves the joint without writing the file. The
 * values the joints stand at are a model of their own, apart from the file's,
 * which a slider sets and a run of the world may set. A pose whose objects are
 * made as in the world that is drawn is shown by moving each body by the
 * change of its placement, in the next frame; one whose steps change is built
 * in the worker. The worker checks each pose for what shares space, and checks
 * the world along each joint as `vary` does, and the slider shows what it
 * found. **Write** writes a value, and **Reset** and Escape put the world back
 * as the file has it.
 *
 * A part of the world view: it keeps the values, the pose, and what the checks
 * found, and reaches the files, the scene, and the engine through `view`.
 */
export class BaseHalfWorldViewJoints extends Disposable {

	readonly values = this._register(new BaseHalfWorldJointValues());

	private readonly elements = new Map<string, IJointElements>();
	private readonly check = this._register(new MutableDisposable());
	/** What the check of each joint found, for the files that are shown. */
	private readonly found = new Map<string, IBaseHalfWorldJointCheck>();
	/** The world as the file has it, and what it was read from, as it was shown last. */
	private world: IBaseHalfWorld | undefined;
	private text = '';
	private read: IBaseHalfWorldFileRead | undefined;
	/** The pose that is shown: how each body is moved, and what tells it from another. */
	private shownKey: string | undefined;
	private shownMoves: readonly (BaseHalfWorldMatrix | undefined)[] = [];
	private builtPose: IBuiltPose | undefined;
	/** What shares space at the pose that is shown, once the worker has answered for it. */
	private poseSpaces: { readonly key: string; readonly interferences: readonly IBaseHalfWorldInterferenceData[] } | undefined;
	/** Why the newest values give no world, under the slider of each joint that is moved. */
	private reason: string | undefined;
	private frame = false;
	private poses = 0;
	/** While the world runs: the joints that a drive moves, which the run alone sets; nothing while it does not. */
	private runDriven: ReadonlySet<string> | undefined;
	/**
	 * Where the run's physics has each body, by its place, while the world
	 * runs and after Stop until a hand moves a joint (D193): in place of the
	 * moves of the placements, since a free body has no joint to be posed by.
	 */
	private physicsMoves: readonly (BaseHalfWorldMatrix | undefined)[] | undefined;
	/** While the world runs: the objects whose steps the joints change, which are moved by their placement alone. */
	remade: readonly string[] = [];
	/** The pose whose shared space is asked once it has stood still, while the world runs. */
	private spacesWanted: { readonly key: string; readonly world: IBaseHalfWorld } | undefined;
	private readonly spacesLater = this._register(new RunOnceScheduler(() => this.askStoodSpaces(), SPACES_WHILE_RUNNING_MS));
	private readonly gapLabel: HTMLElement;
	/** How long the newest pose took to be worked out in the window, in milliseconds, for a check of the window. */
	lastPoseMs = 0;

	constructor(private readonly view: BaseHalfWorldView) {
		super();
		this.gapLabel = append(view.root, $('.basehalf-world-view-gap-label.hidden'));
		this.gapLabel.setAttribute('data-testid', 'world-gap-label');
		this.gapLabel.setAttribute('aria-hidden', 'true');
		this._register(this.values.onDidChange(() => {
			// A hand that moves a joint after the run poses the world by its placements again.
			if (!this.runDriven && this.physicsMoves) {
				this.physicsMoves = undefined;
			}
			this.schedulePose();
		}));
		this._register(toDisposable(() => {
			for (const shown of this.elements.values()) {
				shown.store.dispose();
			}
			this.elements.clear();
		}));
	}

	/** Whether some joint stands at another value than the file's. */
	get previewing(): boolean {
		return this.values.previewing;
	}

	/** How each body is moved from where the file's world has it, by its place; none while no pose moves it, or while a built pose is shown. */
	get moves(): readonly (BaseHalfWorldMatrix | undefined)[] {
		return this.physicsMoves ?? this.shownMoves;
	}

	/**
	 * Where the run's physics has each body, by its place (D193), drawn in the
	 * next frame; nothing puts the world back to the poses of its placements.
	 */
	setRunMoves(moves: readonly (BaseHalfWorldMatrix | undefined)[] | undefined): void {
		this.physicsMoves = moves;
		this.view.poseChanged(false);
		this.view.requestDraw();
	}

	/** The bodies of a pose that was built, in place of the file's; nothing while no built pose is shown. */
	get poseBodies(): Pick<IBuiltPose, 'meshes' | 'objects' | 'bodies'> | undefined {
		return this.builtPose;
	}

	/**
	 * What shares space where the world is shown: nothing while a preview is
	 * shown that the worker has not answered for, and the file's own when no
	 * joint is moved (`undefined`).
	 */
	get interferences(): readonly IBaseHalfWorldInterferenceData[] | undefined {
		if (!this.shownKey) {
			return undefined;
		}
		return this.poseSpaces?.key === this.shownKey ? this.poseSpaces.interferences : [];
	}

	/** The element under a joint's field in the panel: its slider and what goes with it. */
	elementOf(name: string): HTMLElement | undefined {
		return this.elements.get(name)?.element;
	}

	/**
	 * A build of the file was shown. The joints follow the file: a preview of a
	 * joint ends where the file came to have its value, and stays otherwise,
	 * shown at once against the new build. The check of the joints starts
	 * again for the files as they are now.
	 */
	built(world: IBaseHalfWorld, text: string, read: IBaseHalfWorldFileRead): void {
		this.world = world;
		this.text = text;
		this.read = read;
		this.values.setJoints(baseHalfWorldJoints(world), baseHalfWorldFreeJoints(world));
		this.showElements();
		this.found.clear();
		this.startCheck();
		// The pose is shown against the new build at once, before the world is drawn.
		this.shownKey = undefined;
		this.builtPose = undefined;
		this.poseSpaces = undefined;
		this.physicsMoves = undefined;
		this.applyPose();
		this.showFound();
	}

	/** Nothing of a build is shown any more: no joint, no check. */
	forgotten(): void {
		this.check.clear();
		this.world = undefined;
		this.read = undefined;
		this.physicsMoves = undefined;
		this.values.setJoints([]);
		this.found.clear();
		this.shownKey = undefined;
		this.shownMoves = [];
		this.builtPose = undefined;
		this.poseSpaces = undefined;
		this.showElements();
		this.showGap();
	}

	/**
	 * A run of the world begins, with the joints that a drive moves, or ends
	 * (docs/specs/world-running.md, "A run in the world view"): the slider of
	 * such a joint shows the run's value and takes no hand while it runs, and
	 * has no Write and no Reset.
	 */
	setRun(driven: ReadonlySet<string> | undefined): void {
		this.runDriven = driven;
		if (!driven) {
			this.spacesLater.cancel();
			this.spacesWanted = undefined;
		}
		for (const shown of this.elements.values()) {
			this.showValue(shown);
		}
		// The pose is worked out again, by its placements alone or built, as the world runs or not.
		this.schedulePose();
	}

	/** The view went to its other state: in Run no joint has Write (D215). */
	stateChanged(): void {
		for (const shown of this.elements.values()) {
			this.showValue(shown);
		}
	}

	/** Whether a joint is the run's to move now. */
	private runMoves(name: string): boolean {
		return !!this.runDriven?.has(name);
	}

	/** A hand moves joints: in the view, and in the run while the world runs. */
	private moveByHand(values: ReadonlyMap<string, number>): void {
		const own = new Map([...values].filter(([name]) => !this.runMoves(name)));
		if (own.size === 0) {
			return;
		}
		this.values.set(own);
		this.view.jointsSetByHand(own);
	}

	/** Puts the world back as the file has it, the bodies a run left where they stopped among it (D193). Answers whether a joint or a body was moved. */
	reset(): boolean {
		const posedByRun = !this.runDriven && this.physicsMoves !== undefined;
		if (posedByRun) {
			this.physicsMoves = undefined;
		}
		if (!this.values.previewing) {
			if (posedByRun) {
				this.schedulePose();
				this.view.poseChanged(false);
			}
			return posedByRun;
		}
		this.values.reset();
		return true;
	}

	/** The look changed: the distance of a least gap stays beside its line. */
	lookChanged(): void {
		this.placeGapLabel();
	}

	// --- the elements of the panel

	private showElements(): void {
		const joints = this.values.all;
		for (const [name, shown] of [...this.elements]) {
			if (!joints.some(joint => joint.name === name)) {
				shown.store.dispose();
				shown.element.remove();
				this.elements.delete(name);
			}
		}
		for (const joint of joints) {
			let shown = this.elements.get(joint.name);
			if (!shown) {
				shown = this.createElements(joint);
				this.elements.set(joint.name, shown);
			}
			shown.joint = joint;
			shown.slider.setRange(joint.from, joint.to);
			this.showValue(shown);
		}
	}

	private createElements(joint: IBaseHalfWorldJoint): IJointElements {
		const store = new DisposableStore();
		const element = $('.basehalf-world-view-joint');
		element.setAttribute('data-joint', joint.name);
		const line = append(element, $('.basehalf-world-view-joint-line'));
		const name = joint.name;
		const slider = store.add(new BaseHalfWorldViewSlider(line, {
			label: localize('basehalf.world.jointSlider', "Move {0}", name),
			format: value => formatBaseHalfWorldJointValue(this.elements.get(name)?.joint ?? joint, value),
			snap: value => snapBaseHalfWorldJointValue(this.elements.get(name)?.joint ?? joint, value),
			moved: value => {
				this.view.host.noteUserInteraction();
				this.moveByHand(new Map([[name, value]]));
			}
		}));
		slider.element.setAttribute('data-testid', 'world-joint-slider');
		const value = append(line, $('span.basehalf-world-view-joint-value'));
		const actions = append(element, $('.basehalf-world-view-joint-actions'));
		const write = append(actions, $<HTMLButtonElement>('button.basehalf-world-view-joint-button'));
		write.type = 'button';
		write.textContent = localize('basehalf.world.jointWrite', "Write");
		write.setAttribute('data-testid', 'world-joint-write');
		const reset = append(actions, $<HTMLButtonElement>('button.basehalf-world-view-joint-button'));
		reset.type = 'button';
		reset.textContent = localize('basehalf.world.jointReset', "Reset");
		reset.setAttribute('data-testid', 'world-joint-reset');
		for (const button of [write, reset]) {
			// A press leaves the keyboard where it is.
			store.add(addDisposableListener(button, 'mousedown', event => event.preventDefault()));
		}
		store.add(addDisposableListener(write, 'click', () => this.write(name)));
		store.add(addDisposableListener(reset, 'click', () => {
			this.view.host.noteUserInteraction();
			const values = this.values.movedValues();
			if (values.has(name)) {
				this.moveByHand(new Map([[name, this.values.all.find(each => each.name === name)?.value ?? 0]]));
				this.view.jointReset(name);
			}
		}));
		const reason = append(element, $('.basehalf-world-view-joint-reason.hidden'));
		reason.setAttribute('role', 'alert');
		const found = append(element, $('.basehalf-world-view-joint-found'));
		found.setAttribute('data-testid', 'world-joint-found');
		const foundListeners = store.add(new DisposableStore());
		return { element, slider, value, write, reset, reason, found, store, foundListeners, joint };
	}

	private showValue(shown: IJointElements): void {
		const joint = shown.joint;
		const value = this.values.value(joint.name) ?? joint.value;
		const moved = this.values.isMoved(joint.name);
		if (!shown.slider.isDragging || !moved) {
			shown.slider.setValue(value);
		}
		shown.value.textContent = formatBaseHalfWorldJointValue(joint, value);
		shown.element.classList.toggle('moved', moved);
		// The slider of a joint that a run moves shows the run's value: it takes no hand, and has no Reset. In Run no joint has Write.
		const run = this.runMoves(joint.name);
		shown.slider.setEnabled(!run);
		shown.element.classList.toggle('run-moves', run);
		shown.reset.hidden = run;
		shown.write.hidden = run || this.view.states.inRun;
		shown.write.disabled = !moved || run;
		shown.reset.disabled = !moved || run;
		const reason = moved ? this.reason : undefined;
		shown.reason.textContent = reason ?? '';
		shown.reason.classList.toggle('hidden', reason === undefined);
		shown.element.setAttribute('data-value', String(value));
		this.showMarks(shown);
	}

	/** The marks and the stretches of a joint's track: where the file has the value, where the least gap is, and where the world is not ok. */
	private showMarks(shown: IJointElements): void {
		const check = this.found.get(shown.joint.name);
		shown.slider.setFound([
			{ at: shown.joint.value, kind: 'file' },
			...(check?.least ? [{ at: check.least.value, kind: 'least' as const }] : [])
		], check?.stretches ?? []);
	}

	/** The lines under each slider that say what the check found; each moves the joint to its value at a press. */
	private showFound(): void {
		for (const shown of this.elements.values()) {
			const joint = shown.joint;
			const check = this.found.get(joint.name);
			shown.foundListeners.clear();
			clearNode(shown.found);
			this.showMarks(shown);
			shown.element.setAttribute('data-checked', String(!!check));
			if (!check) {
				continue;
			}
			const format = (value: number) => formatBaseHalfWorldJointValue(joint, value);
			for (const stretch of check.stretches) {
				const pairs = stretch.interferences.map(pair => localize('basehalf.world.jointPair', "{0} and {1}", pair.a, pair.b)).join(', ');
				const what = pairs ? localize('basehalf.world.jointShare', "{0} share space", pairs) : stretch.failed.join(' ');
				this.line(shown, 'stretch', localize('basehalf.world.jointStretch', "{0} from {1} to {2}", what, format(stretch.from), format(stretch.to)), stretch.from);
			}
			if (check.least) {
				const least = check.least;
				this.line(shown, 'least', localize('basehalf.world.jointLeast', "least gap {0} mm at {1}: {2} and {3}", String(Number(least.distance.toPrecision(3))), format(least.value), least.a, least.b), least.value);
			}
			if (check.short) {
				append(shown.found, $('.basehalf-world-view-joint-short')).textContent = localize('basehalf.world.jointShort', "not searched all the way");
			}
		}
		this.showGap();
	}

	private line(shown: IJointElements, kind: 'stretch' | 'least', text: string, value: number): void {
		const button = append(shown.found, $<HTMLButtonElement>(`button.basehalf-world-view-joint-line-found.${kind}`));
		button.type = 'button';
		button.textContent = text;
		button.setAttribute('data-value', String(value));
		const name = shown.joint.name;
		// A press moves the joint to the value the line is about, and leaves the keyboard where it is.
		shown.foundListeners.add(addDisposableListener(button, 'mousedown', event => event.preventDefault()));
		shown.foundListeners.add(addDisposableListener(button, 'click', () => {
			this.view.host.noteUserInteraction();
			this.moveByHand(new Map([[name, value]]));
		}));
	}

	/** Writes the value a joint stands at into the file, as a typed number is written, as one step of undo. */
	private write(name: string): void {
		const shown = this.elements.get(name);
		const value = this.values.value(name);
		if (!shown || value === undefined || !this.values.isMoved(name) || this.runMoves(name) || this.view.states.inRun) {
			return;
		}
		this.view.host.noteUserInteraction();
		void this.view.writeJoint(name, formatBaseHalfWorldJointValue(shown.joint, value));
	}

	// --- the check of each joint

	private startCheck(): void {
		const read = this.read;
		const joints = this.values.all;
		if (!read || joints.length === 0) {
			this.check.clear();
			return;
		}
		this.check.value = this.view.engine.check(this.view.checkKey, {
			text: this.text,
			shared: read.shared,
			used: read.used,
			boards: read.boards,
			boardShared: read.boardShared,
			joints: joints.map(joint => ({ name: joint.name, from: joint.from, to: joint.to }))
		}, check => {
			this.found.set(check.joint, check);
			this.showFound();
		});
	}

	// --- the pose

	/** The values changed: the pose is worked out once for the next frame, however often they change before it. */
	private schedulePose(): void {
		for (const shown of this.elements.values()) {
			this.showValue(shown);
		}
		if (this.frame) {
			return;
		}
		this.frame = true;
		getWindow(this.view.root).requestAnimationFrame(() => {
			this.frame = false;
			this.applyPose();
			// Drawn in this frame: a pose of placements alone is shown in the frame after the values changed.
			this.view.drawNow();
		});
	}

	/**
	 * Shows the world at the values of the joints. Where every object is made
	 * as in the world that is drawn, each body is moved by the change of its
	 * placement, and the worker is asked what shares space there; otherwise
	 * the worker builds the pose, and the pose that is shown stays until it
	 * comes. At values with which the file is no world, nothing new is shown.
	 */
	private applyPose(): void {
		// The run's physics poses the bodies while it has them (D193): the placements pose nothing then.
		if (this.physicsMoves) {
			this.afterPose();
			return;
		}
		const world = this.world;
		const moved = this.values.movedValues();
		const started = getWindow(this.view.root).performance.now();
		if (!world || moved.size === 0) {
			const wasShown = this.shownKey !== undefined;
			const wasBuilt = !!this.builtPose;
			this.shownKey = undefined;
			this.shownMoves = [];
			this.builtPose = undefined;
			this.poseSpaces = undefined;
			this.reason = undefined;
			this.setRemade([]);
			if (wasShown) {
				this.view.poseChanged(wasBuilt);
			}
			this.afterPose();
			return;
		}
		const key = JSON.stringify([...moved].sort(([one], [other]) => one < other ? -1 : one > other ? 1 : 0));
		const posed = readBaseHalfWorld(this.text, { set: moved, shared: this.read?.shared });
		if (!posed.world) {
			// The last pose stays, and the reason stands under the slider.
			this.reason = posed.errors[0]?.message;
			this.afterPose();
			return;
		}
		this.reason = undefined;
		let pose: IBaseHalfWorldPose = baseHalfWorldPose(world, posed.world);
		let remade: readonly string[] = [];
		if (pose.built && this.runDriven) {
			// While the world runs, an object whose steps change keeps the body it was built with, moved by its placement:
			// a build of each pose would come later and later.
			const placed = baseHalfWorldPlacedPose(world, posed.world);
			if (placed) {
				pose = { moves: placed.moves, built: false };
				remade = placed.remade;
			}
		}
		this.setRemade(remade);
		if (pose.built) {
			this.askBuild(key, posed.world);
			this.afterPose();
			return;
		}
		const wasBuilt = !!this.builtPose;
		this.shownKey = key;
		this.shownMoves = pose.moves;
		this.builtPose = undefined;
		this.lastPoseMs = getWindow(this.view.root).performance.now() - started;
		this.view.poseChanged(wasBuilt);
		this.askSpaces(key, posed.world);
		this.afterPose();
	}

	private afterPose(): void {
		for (const shown of this.elements.values()) {
			this.showValue(shown);
		}
		const root = this.view.root;
		const moved = this.values.movedValues();
		if (moved.size > 0) {
			root.setAttribute('data-world-preview', [...moved].map(([name, value]) => `${name}=${value}`).join(' '));
		} else {
			root.removeAttribute('data-world-preview');
		}
		root.setAttribute('data-world-pose-ms', String(Math.round(this.lastPoseMs * 1000) / 1000));
		this.showGap();
	}

	/** The objects moved by their placement alone, while the world runs: the strip says each in a line. */
	private setRemade(remade: readonly string[]): void {
		if (remade.join('\n') !== this.remade.join('\n')) {
			this.remade = remade;
			this.view.runLinesChanged();
		}
	}

	/**
	 * Asks the worker what shares space at the newest pose: its answer is
	 * shown only while that pose is. While the world runs, it is asked once
	 * the pose has stood still for a while.
	 */
	private askSpaces(key: string, world: IBaseHalfWorld): void {
		if (this.runDriven) {
			this.spacesWanted = { key, world };
			this.spacesLater.schedule();
			return;
		}
		this.askSpacesNow(key, world);
	}

	private askStoodSpaces(): void {
		const wanted = this.spacesWanted;
		this.spacesWanted = undefined;
		if (wanted && wanted.key === this.shownKey) {
			this.askSpacesNow(wanted.key, wanted.world);
		}
	}

	private askSpacesNow(key: string, world: IBaseHalfWorld): void {
		const read = this.read;
		const asked = ++this.poses;
		void this.view.buildPose(world, read, false).then(built => {
			if (!built || asked !== this.poses || this.shownKey !== key) {
				return;
			}
			this.poseSpaces = { key, interferences: built.interferences };
			this.view.poseChecked();
		}, () => undefined);
	}

	/** Asks the worker to build the newest pose, where a value changes the steps of an object; the pose that is shown stays until it comes. */
	private askBuild(key: string, world: IBaseHalfWorld): void {
		const asked = ++this.poses;
		void this.view.buildPose(world, this.read, true).then((built: IBaseHalfWorldBuilt | undefined) => {
			if (!built || asked !== this.poses || this.values.movedValues().size === 0) {
				return;
			}
			const objects = this.view.viewObjectsOf(built);
			this.shownKey = key;
			this.shownMoves = [];
			this.builtPose = { key, meshes: built.objects.map(object => object.mesh), objects, bodies: this.view.sceneBodiesOf(built), interferences: built.interferences };
			this.poseSpaces = { key, interferences: built.interferences };
			this.view.poseChanged(true);
			this.afterPose();
			this.view.requestDraw();
		}, () => undefined);
	}

	// --- the line of a least gap

	/** The least gap of a joint, where the world is shown at its value: the joint there, and every other joint where the file has it. */
	private shownGap(): { readonly from: BaseHalfWorldVec3; readonly to: BaseHalfWorldVec3; readonly distance: number } | undefined {
		for (const joint of this.values.all) {
			const least = this.found.get(joint.name)?.least;
			if (!least) {
				continue;
			}
			const others = this.values.all.every(other => other.name === joint.name || !this.values.isMoved(other.name));
			const at = this.values.value(joint.name);
			if (others && at !== undefined && Math.abs(at - least.value) <= 1e-9) {
				return least;
			}
		}
		return undefined;
	}

	private showGap(): void {
		const gap = this.shownGap();
		this.view.scene?.setGapLine(gap ? { from: gap.from, to: gap.to } : undefined);
		this.gapLabel.classList.toggle('hidden', !gap);
		if (gap) {
			this.gapLabel.textContent = localize('basehalf.world.gapDistance', "{0} mm", String(Number(gap.distance.toPrecision(3))));
			this.view.root.setAttribute('data-world-gap', `${Number(gap.distance.toPrecision(3))}`);
		} else {
			this.view.root.removeAttribute('data-world-gap');
		}
		this.placeGapLabel();
		this.view.requestDraw();
	}

	private placeGapLabel(): void {
		const gap = this.shownGap();
		const look = this.view.look;
		if (!gap || !look) {
			return;
		}
		const middle: BaseHalfWorldVec3 = [(gap.from[0] + gap.to[0]) / 2, (gap.from[1] + gap.to[1]) / 2, (gap.from[2] + gap.to[2]) / 2];
		const at = baseHalfWorldPointInView(look, this.view.size, middle);
		// A line whose middle is not before the eye has its distance nowhere in the view.
		this.gapLabel.classList.toggle('hidden', !at);
		if (!at) {
			return;
		}
		const size = this.view.size;
		const x = Math.max(4, Math.min(size.width - this.gapLabel.offsetWidth - 4, at.x + 10));
		const y = Math.max(4, Math.min(size.height - this.gapLabel.offsetHeight - 4, at.y - 10));
		this.gapLabel.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
	}
}
