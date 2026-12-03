/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { addDisposableListener, getWindow } from '../../../../base/browser/dom.js';
import { combinedDisposable, IDisposable, MutableDisposable } from '../../../../base/common/lifecycle.js';
import { isMacintosh } from '../../../../base/common/platform.js';
import { BaseHalfCanvasWheelGestures, baseHalfCanvasWheelAfterQuietTime, readBaseHalfCanvasWheel } from '../../canvas/common/basehalfCanvasWheelGesture.js';
import { baseHalfZoomFactor } from '../../cardDetail/common/basehalfCardDetailZoom.js';
import { followBaseHalfControlKey } from '../../ui/browser/basehalfControlKey.js';
import { IBaseHalfWorldViewPoint } from '../common/basehalfWorldLook.js';

/**
 * A part of the view that took a press, such as the handle that moves an
 * object (docs/specs/worlds.md, "Changing a world by hand"): the drag is its
 * own until the button is let go.
 */
export interface IBaseHalfWorldViewGrab {
	/** The pointer is at a place of the view. `free` says that the zoom key is held. */
	move(at: IBaseHalfWorldViewPoint, free: boolean): void;
	/** The button was let go, or, when `completed` is false, the drag was taken away. */
	end(completed: boolean): void;
	/** Whether a press that is let go where it began is a click on what lies under the part that took it. */
	readonly clicksThrough?: boolean;
}

/** What the pointer and the wheel ask of the world view (docs/specs/worlds.md, "The world view"). */
export interface IBaseHalfWorldViewGestureTarget {
	/**
	 * The main button went down at a place. A handle there takes the drag:
	 * the world is then neither turned nor clicked.
	 */
	press(at: IBaseHalfWorldViewPoint): IBaseHalfWorldViewGrab | undefined;
	/** A drag with the main button is about to turn the world. */
	beginTurn(): void;
	/** The drag went on by this many pixels to the right and down. */
	turn(dx: number, dy: number): void;
	/** A drag that began at a place is about to move the world. */
	beginPan?(at: IBaseHalfWorldViewPoint): void;
	/** The world moves in the view by this many pixels to the right and down. A scroll moves it with the pointer resting at `at`; a drag has no such place. */
	pan(dx: number, dy: number, at?: IBaseHalfWorldViewPoint): void;
	/** The world grows by `factor` where the place under `at` stays. */
	zoom(factor: number, at: IBaseHalfWorldViewPoint): void;
	/** The main button was pressed and let go at one place, with Shift held or without. `through` says that a part of the view which lets a click through took the press. */
	click(at: IBaseHalfWorldViewPoint, shift: boolean, through: boolean): void;
	/** The main button was clicked twice in a row at a place without Shift: each of the two was a click of its own. */
	doubleClick?(at: IBaseHalfWorldViewPoint): void;
	/** Whether the setting of the canvas says that the wheel zooms; otherwise it moves. */
	wheelZooms(): boolean;
}

/** A press that moves farther than this many pixels is a drag and selects nothing; until then it moves nothing. */
export const BASEHALF_WORLD_CLICK_SLOP = 3;

/**
 * Hears the pointer and the wheel on the element the world is drawn on. A
 * drag with the main button turns the world, unless it began on a handle of
 * the view, and one with the middle or the right button moves it, as such a
 * drag moves the canvas. The wheel is read
 * as the canvas reads it: a pinch zooms at the pointer, and a scroll of two
 * fingers or of a mouse wheel moves the world or zooms it as the canvas's
 * setting says, the other with the zoom key held.
 */
export function installBaseHalfWorldViewGestures(element: HTMLElement, target: IBaseHalfWorldViewGestureTarget): IDisposable {
	const targetWindow = getWindow(element);
	const at = (event: MouseEvent): IBaseHalfWorldViewPoint => {
		const box = element.getBoundingClientRect();
		return { x: event.clientX - box.left, y: event.clientY - box.top };
	};

	// The zoom key frees a drag of a handle from its steps: Command where the system has it, Control elsewhere.
	const zoomKeyHeld = (event: MouseEvent): boolean => isMacintosh ? event.metaKey : event.ctrlKey;

	/** How many presses in a row were clicks: a double click is two. */
	let clicks = 0;
	let drag: { readonly pointer: number; readonly button: number; readonly startX: number; readonly startY: number; lastX: number; lastY: number; moved: boolean; readonly grab: IBaseHalfWorldViewGrab | undefined } | undefined;
	const end = (event: PointerEvent, completed: boolean): void => {
		if (!drag || drag.pointer !== event.pointerId) {
			return;
		}
		const ended = drag;
		drag = undefined;
		if (element.hasPointerCapture(event.pointerId)) {
			element.releasePointerCapture(event.pointerId);
		}
		const clicked = completed && !ended.moved && ended.button === 0 && (!ended.grab || !!ended.grab.clicksThrough);
		clicks = clicked ? clicks + 1 : 0;
		ended.grab?.end(completed);
		if (clicked) {
			target.click(at(event), event.shiftKey, !!ended.grab);
		}
	};
	const pointer = combinedDisposable(
		addDisposableListener(element, 'pointerdown', (event: PointerEvent) => {
			if (drag || event.button > 2) {
				return;
			}
			const grab = event.button === 0 ? target.press(at(event)) : undefined;
			drag = { pointer: event.pointerId, button: event.button, startX: event.clientX, startY: event.clientY, lastX: event.clientX, lastY: event.clientY, moved: false, grab };
			// The drag goes on outside the view. A pointer that is no longer down cannot be held, and then the drag ends where it leaves.
			try {
				element.setPointerCapture(event.pointerId);
			} catch {
				// Nothing to hold.
			}
			// The middle button would start the browser's own scrolling.
			if (event.button === 1) {
				event.preventDefault();
			}
		}),
		addDisposableListener(element, 'pointermove', (event: PointerEvent) => {
			if (!drag || drag.pointer !== event.pointerId) {
				return;
			}
			const moved = drag.moved || Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > BASEHALF_WORLD_CLICK_SLOP;
			if (drag.grab) {
				drag.moved = moved;
				drag.grab.move(at(event), zoomKeyHeld(event));
				return;
			}
			if (!moved) {
				return;
			}
			if (!drag.moved) {
				drag.moved = true;
				if (drag.button === 0) {
					target.beginTurn();
				} else {
					const box = element.getBoundingClientRect();
					target.beginPan?.({ x: drag.startX - box.left, y: drag.startY - box.top });
				}
			}
			const dx = event.clientX - drag.lastX, dy = event.clientY - drag.lastY;
			drag.lastX = event.clientX;
			drag.lastY = event.clientY;
			if (drag.button === 0) {
				target.turn(dx, dy);
			} else {
				target.pan(dx, dy);
			}
		}),
		addDisposableListener(element, 'pointerup', (event: PointerEvent) => end(event, true)),
		addDisposableListener(element, 'pointercancel', (event: PointerEvent) => end(event, false)),
		addDisposableListener(element, 'dblclick', (event: MouseEvent) => {
			if (clicks >= 2 && !event.shiftKey) {
				target.doubleClick?.(at(event));
			}
			clicks = 0;
		}),
		// A drag with the right button moves the world: no menu opens where it ends.
		addDisposableListener(element, 'contextmenu', (event: MouseEvent) => event.preventDefault())
	);

	const gestures = new BaseHalfCanvasWheelGestures();
	const quietTime = new MutableDisposable();
	const zoomKeyIsControl = !isMacintosh;
	const controlKey = zoomKeyIsControl ? followBaseHalfControlKey(targetWindow) : undefined;
	const none = () => undefined;
	const wheel = addDisposableListener(element, 'wheel', (event: WheelEvent) => {
		// Nothing behind the world scrolls or zooms with it.
		event.preventDefault();
		event.stopPropagation();
		const scroll = readBaseHalfCanvasWheel(event, { zoomKeyIsControl, controlDown: controlKey?.down ?? false, shiftTurnsSideways: !isMacintosh });
		if (!scroll) {
			// A pinch, by the measure every page of Card Detail zooms with.
			target.zoom(baseHalfZoomFactor(event), at(event));
			return;
		}
		// The world has no cards: every gesture is the view's own, as a gesture on the blank canvas is the canvas's.
		const step = gestures.step(scroll, () => ({ ownScroll: false, card: undefined, buttonHeld: event.buttons !== 0, wheelZooms: target.wheelZooms() }), none, none);
		quietTime.value = baseHalfCanvasWheelAfterQuietTime({
			now: () => targetWindow.performance.now(),
			setTimeout: (handler, ms) => targetWindow.setTimeout(handler, ms),
			clearTimeout: timer => targetWindow.clearTimeout(timer)
		}, () => gestures.end());
		if (step.kind === 'pan') {
			// A scroll to the right shows what is to the right: the world moves left.
			target.pan(-step.deltaX, -step.deltaY, at(event));
		} else if (step.kind === 'zoom') {
			target.zoom(step.factor, at(event));
		}
	}, { passive: false });

	return combinedDisposable(pointer, wheel, quietTime, ...(controlKey ? [controlKey] : []));
}
