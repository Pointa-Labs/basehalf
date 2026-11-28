/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import './media/basehalfViewControls.css';
import { $, append } from '../../../../base/browser/dom.js';

/**
 * The controls of a view at its bottom left: the canvas has its zoom, its
 * snapping, and Tidy Canvas there, and the world view its zoom and Fit
 * (docs/specs/worlds.md, "The world view"). Both draw them alike, so what
 * makes the row and its buttons is here, below both.
 */

/** The row that holds a view's controls, named for what reads the window aloud. */
export function appendBaseHalfViewControls(parent: HTMLElement, label: string): HTMLElement {
	const controls = append(parent, $('.basehalf-canvas-zoom-controls'));
	controls.setAttribute('role', 'group');
	controls.setAttribute('aria-label', label);
	return controls;
}

/** A button of the row. `className` names it for its own stylesheet and for tests. */
export function appendBaseHalfViewControlButton(controls: HTMLElement, className: string): HTMLButtonElement {
	const button = append(controls, $(`button.basehalf-canvas-chrome-button.${className}`)) as HTMLButtonElement;
	button.type = 'button';
	return button;
}
