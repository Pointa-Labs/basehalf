/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { $, addDisposableListener, append } from '../../../../base/browser/dom.js';
import { Disposable } from '../../../../base/common/lifecycle.js';
import { localize } from '../../../../nls.js';
import { IKeybindingService } from '../../../../platform/keybinding/common/keybinding.js';
import { setBaseHalfHover } from '../../ui/browser/basehalfHover.js';
import { appendBaseHalfViewControlButton, appendBaseHalfViewControls } from '../../ui/browser/basehalfViewControls.js';
import { formatBaseHalfWorldZoom } from '../common/basehalfWorldLook.js';

/** The commands of the keys that zoom the world while its view has the keyboard (each part zooms by itself, rule 1). */
export const BASEHALF_WORLD_ZOOM_IN_COMMAND_ID = 'basehalf.world.zoomIn';
export const BASEHALF_WORLD_ZOOM_OUT_COMMAND_ID = 'basehalf.world.zoomOut';
export const BASEHALF_WORLD_FIT_COMMAND_ID = 'basehalf.world.fit';

export interface IBaseHalfWorldViewControlsTarget {
	/** One step larger for 1, one smaller for -1, about the middle of the view. */
	zoomBy(steps: number): void;
	fit(): void;
	/** Runs the world, or stops it while it runs. */
	toggleRun(): void;
}

/**
 * The controls of the world view at its bottom left, where the canvas has
 * its own (docs/specs/worlds.md, "The world view"): Zoom Out, the zoom, Zoom
 * In, and Fit. A world that can run has Run after them, which is Stop while
 * it runs, and beside it the world's time (docs/specs/world-running.md, "A
 * run in the world view"), as the board view has them. A press leaves the
 * keyboard with the world, as a press of a control of Card Detail's media
 * does.
 */
export class BaseHalfWorldViewControls extends Disposable {

	private readonly controls: HTMLElement;
	private readonly value: HTMLElement;
	private readonly buttons: HTMLButtonElement[] = [];
	/** Run and what stands with it: the gap before it, the button with its sign and its word, and the world's time. */
	private readonly runGap: HTMLElement;
	private readonly run: HTMLButtonElement;
	private readonly runSign: HTMLElement;
	private readonly runWord: HTMLElement;
	private readonly runTime: HTMLElement;

	constructor(
		parent: HTMLElement,
		target: IBaseHalfWorldViewControlsTarget,
		@IKeybindingService private readonly keybindingService: IKeybindingService
	) {
		super();
		this.controls = appendBaseHalfViewControls(parent, localize('basehalf.world.viewControls', "World view controls"));
		this.controls.classList.add('basehalf-world-view-controls');
		this.iconButton('basehalf-world-view-zoom-out', 'codicon-remove', localize('basehalf.world.zoomOut', "Zoom Out"), BASEHALF_WORLD_ZOOM_OUT_COMMAND_ID, () => target.zoomBy(-1));
		this.value = append(this.controls, $('span.basehalf-world-view-zoom-value'));
		this.value.setAttribute('data-testid', 'world-zoom-value');
		this.iconButton('basehalf-world-view-zoom-in', 'codicon-add', localize('basehalf.world.zoomIn', "Zoom In"), BASEHALF_WORLD_ZOOM_IN_COMMAND_ID, () => target.zoomBy(1));
		// Fit shows its word, so it has no hover.
		const fit = this.button('basehalf-world-view-fit', () => target.fit());
		fit.textContent = localize('basehalf.world.fit', "Fit");
		fit.setAttribute('data-testid', 'world-fit');
		this.runGap = append(this.controls, $('span.basehalf-world-view-controls-gap'));
		this.runGap.setAttribute('aria-hidden', 'true');
		// Run shows its word, so it has no hover.
		this.run = this.button('basehalf-world-view-run', () => target.toggleRun());
		this.run.setAttribute('data-testid', 'world-run');
		this.runSign = append(this.run, $('span.codicon'));
		this.runSign.setAttribute('aria-hidden', 'true');
		this.runWord = append(this.run, $('span.basehalf-world-view-run-word'));
		this.runTime = append(this.controls, $('span.basehalf-world-view-run-time'));
		this.runTime.setAttribute('data-testid', 'world-run-time');
		this.setZoom(1);
		this.setRunnable(false);
		this.setRunning(false);
		this.setEnabled(false);
	}

	/** Whether the world can be run: one that cannot has no Run. */
	setRunnable(runnable: boolean): void {
		for (const element of [this.runGap, this.run]) {
			element.classList.toggle('hidden', !runnable);
		}
		if (!runnable) {
			this.setRunTime(undefined);
		}
	}

	/** The control is Stop while the world runs, and Run otherwise. */
	setRunning(running: boolean): void {
		this.runSign.classList.toggle('codicon-play', !running);
		this.runSign.classList.toggle('codicon-primitive-square', running);
		this.runWord.textContent = running ? localize('basehalf.world.stop', "Stop") : localize('basehalf.world.run', "Run");
		this.run.setAttribute('data-world-running', String(running));
	}

	/** The world's time beside the control; nothing while no world runs. */
	setRunTime(text: string | undefined): void {
		if (this.runTime.textContent !== (text ?? '')) {
			this.runTime.textContent = text ?? '';
		}
		this.runTime.classList.toggle('hidden', text === undefined);
	}

	/** The zoom as a share of the size at which the world fits the view. */
	setZoom(zoom: number): void {
		const text = formatBaseHalfWorldZoom(zoom);
		if (this.value.textContent !== text) {
			this.value.textContent = text;
		}
	}

	/** The controls act only while a world is drawn. */
	setEnabled(enabled: boolean): void {
		for (const button of this.buttons) {
			button.disabled = !enabled;
		}
	}

	setVisible(visible: boolean): void {
		this.controls.classList.toggle('hidden', !visible);
	}

	private iconButton(className: string, icon: string, label: string, command: string, run: () => void): void {
		const button = this.button(className, run);
		append(button, $(`span.codicon.${icon}`)).setAttribute('aria-hidden', 'true');
		button.setAttribute('aria-label', label);
		// The hover names the button and the key its command has now.
		const key = this.keybindingService.lookupKeybinding(command)?.getLabel();
		setBaseHalfHover(button, key ? localize('basehalf.world.controlWithKey', "{0} ({1})", label, key) : label);
	}

	private button(className: string, run: () => void): HTMLButtonElement {
		const button = appendBaseHalfViewControlButton(this.controls, className);
		// The press does not take the keyboard from the world, so the keys go on acting on it.
		this._register(addDisposableListener(button, 'mousedown', event => event.preventDefault()));
		this._register(addDisposableListener(button, 'click', () => run()));
		this.buttons.push(button);
		return button;
	}
}
