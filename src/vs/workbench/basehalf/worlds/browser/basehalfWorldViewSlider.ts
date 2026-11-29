/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { $, addDisposableListener, append, clearNode } from '../../../../base/browser/dom.js';
import { Disposable } from '../../../../base/common/lifecycle.js';

/** What a slider of the world view's panel asks of who made it. */
export interface IBaseHalfWorldViewSliderOptions {
	/** What the slider is called for one who does not see it. */
	readonly label: string;
	/** A value as the slider says it, for one who does not see it. */
	format(value: number): string;
	/** A value on the slider's grid, within its ends. */
	snap(value: number): number;
	/** The slider was moved by the pointer or the keys: the value it stands at now. */
	moved(value: number): void;
}

/** A mark on a slider's track: where the file has the value, or where something was found. */
export interface IBaseHalfWorldViewSliderMark {
	readonly at: number;
	readonly kind: 'file' | 'least';
}

/**
 * A slider of the world view's panel (docs/specs/worlds.md, "Looking inside"
 * and "Joints in the view"): a track from one end to the other with a
 * handle where the value stands, marks on the track, and stretches of it in
 * the colour of a problem. A drag or a press on the track moves it, and so do
 * the arrow keys when it has the keyboard, by a hundredth of its length, with
 * Shift by a tenth, and Home and End to its ends. A press leaves the keyboard
 * where it is.
 */
export class BaseHalfWorldViewSlider extends Disposable {

	readonly element: HTMLElement;
	private readonly track: HTMLElement;
	private readonly found: HTMLElement;
	private readonly handle: HTMLElement;
	private min = 0;
	private max = 1;
	private value = 0;
	private dragging: number | undefined;
	/** Whether the pointer and the keys move it: a slider that something else moves only shows where it stands. */
	private enabled = true;

	constructor(parent: HTMLElement, private readonly options: IBaseHalfWorldViewSliderOptions) {
		super();
		this.element = append(parent, $('.basehalf-world-view-slider'));
		this.element.tabIndex = 0;
		this.element.setAttribute('role', 'slider');
		this.element.setAttribute('aria-label', options.label);
		this.track = append(this.element, $('.basehalf-world-view-slider-track'));
		this.found = append(this.track, $('.basehalf-world-view-slider-found'));
		this.handle = append(this.track, $('.basehalf-world-view-slider-handle'));
		// The press does not take the keyboard: it stays on the world, or in a field.
		this._register(addDisposableListener(this.element, 'mousedown', event => event.preventDefault()));
		this._register(addDisposableListener(this.element, 'pointerdown', (event: PointerEvent) => {
			if (event.button !== 0 || this.dragging !== undefined || !this.enabled) {
				return;
			}
			event.preventDefault();
			this.dragging = event.pointerId;
			try {
				this.element.setPointerCapture(event.pointerId);
			} catch {
				// A pointer that is no longer down cannot be held.
			}
			this.element.classList.add('dragging');
			this.moveTo(this.valueAt(event.clientX));
		}));
		this._register(addDisposableListener(this.element, 'pointermove', (event: PointerEvent) => {
			if (this.dragging === event.pointerId) {
				this.moveTo(this.valueAt(event.clientX));
			}
		}));
		const end = (event: PointerEvent) => {
			if (this.dragging !== event.pointerId) {
				return;
			}
			this.dragging = undefined;
			this.element.classList.remove('dragging');
			if (this.element.hasPointerCapture(event.pointerId)) {
				this.element.releasePointerCapture(event.pointerId);
			}
		};
		this._register(addDisposableListener(this.element, 'pointerup', end));
		this._register(addDisposableListener(this.element, 'pointercancel', end));
		this._register(addDisposableListener(this.element, 'keydown', (event: KeyboardEvent) => this.onKeyDown(event)));
	}

	/** Whether the slider is being dragged. */
	get isDragging(): boolean {
		return this.dragging !== undefined;
	}

	/**
	 * Whether the pointer and the keys move the slider. One that does not
	 * shows where what moves it has its value, as the slider of a joint that a
	 * run moves (docs/specs/world-running.md, "A run in the world view").
	 */
	setEnabled(enabled: boolean): void {
		if (this.enabled === enabled) {
			return;
		}
		this.enabled = enabled;
		this.element.classList.toggle('disabled', !enabled);
		if (enabled) {
			this.element.removeAttribute('aria-disabled');
		} else {
			this.element.setAttribute('aria-disabled', 'true');
		}
		if (!enabled && this.dragging !== undefined) {
			const pointer = this.dragging;
			this.dragging = undefined;
			this.element.classList.remove('dragging');
			if (this.element.hasPointerCapture(pointer)) {
				this.element.releasePointerCapture(pointer);
			}
		}
	}

	setRange(min: number, max: number): void {
		this.min = min;
		this.max = max;
		this.element.setAttribute('aria-valuemin', String(min));
		this.element.setAttribute('aria-valuemax', String(max));
		this.place();
	}

	/** Where the slider stands, as who made it says: nothing is moved. */
	setValue(value: number): void {
		this.value = value;
		this.place();
	}

	/** The marks and the stretches of the track. */
	setFound(marks: readonly IBaseHalfWorldViewSliderMark[], stretches: readonly { readonly from: number; readonly to: number }[]): void {
		clearNode(this.found);
		for (const stretch of stretches) {
			const element = append(this.found, $('.basehalf-world-view-slider-stretch'));
			element.style.left = `${this.share(stretch.from) * 100}%`;
			element.style.width = `${Math.max(0, this.share(stretch.to) - this.share(stretch.from)) * 100}%`;
		}
		for (const mark of marks) {
			const element = append(this.found, $(`.basehalf-world-view-slider-mark.${mark.kind}`));
			element.style.left = `${this.share(mark.at) * 100}%`;
			element.setAttribute('data-at', String(mark.at));
		}
	}

	private share(value: number): number {
		return this.max > this.min ? Math.min(1, Math.max(0, (value - this.min) / (this.max - this.min))) : 0;
	}

	private place(): void {
		this.handle.style.left = `${this.share(this.value) * 100}%`;
		this.element.setAttribute('aria-valuenow', String(this.value));
		this.element.setAttribute('aria-valuetext', this.options.format(this.value));
	}

	private valueAt(clientX: number): number {
		const box = this.track.getBoundingClientRect();
		const share = box.width > 0 ? Math.min(1, Math.max(0, (clientX - box.left) / box.width)) : 0;
		return this.min + share * (this.max - this.min);
	}

	private moveTo(value: number): void {
		const snapped = this.options.snap(value);
		if (snapped !== this.value) {
			this.value = snapped;
			this.place();
			this.options.moved(snapped);
		}
	}

	private onKeyDown(event: KeyboardEvent): void {
		if (event.altKey || event.ctrlKey || event.metaKey || !this.enabled) {
			return;
		}
		const length = this.max - this.min;
		const step = (event.shiftKey ? 0.1 : 0.01) * length;
		let next: number | undefined;
		switch (event.key) {
			case 'ArrowLeft':
			case 'ArrowDown':
				next = this.value - step;
				break;
			case 'ArrowRight':
			case 'ArrowUp':
				next = this.value + step;
				break;
			case 'Home':
				next = this.min;
				break;
			case 'End':
				next = this.max;
				break;
		}
		if (next !== undefined) {
			// The key is the slider's: the world does not turn with it.
			event.preventDefault();
			event.stopPropagation();
			this.moveTo(Math.min(this.max, Math.max(this.min, next)));
		}
	}
}
