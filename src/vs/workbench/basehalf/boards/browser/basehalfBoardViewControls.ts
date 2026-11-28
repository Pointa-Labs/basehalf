/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { $, addDisposableListener, append } from '../../../../base/browser/dom.js';
import { Disposable } from '../../../../base/common/lifecycle.js';
import { localize } from '../../../../nls.js';
import { BaseHalfBoardSide } from '../../../../platform/basehalfBoards/common/basehalfBoardFormat.js';
import { IKeybindingService } from '../../../../platform/keybinding/common/keybinding.js';
import { setBaseHalfHover } from '../../ui/browser/basehalfHover.js';
import { appendBaseHalfViewControlButton, appendBaseHalfViewControls } from '../../ui/browser/basehalfViewControls.js';
import { formatBaseHalfWorldZoom } from '../../worlds/common/basehalfWorldLook.js';

/** The commands of the keys that zoom the board while its view has the keyboard (each part zooms by itself, rule 1). */
export const BASEHALF_BOARD_ZOOM_IN_COMMAND_ID = 'basehalf.board.zoomIn';
export const BASEHALF_BOARD_ZOOM_OUT_COMMAND_ID = 'basehalf.board.zoomOut';
export const BASEHALF_BOARD_FIT_COMMAND_ID = 'basehalf.board.fit';

export interface IBaseHalfBoardViewControlsTarget {
	/** One step larger for 1, one smaller for -1, about the middle of the view. */
	zoomBy(steps: number): void;
	fit(): void;
	/** Looks at a side of the board. */
	showSide(side: BaseHalfBoardSide): void;
}

/**
 * The controls of the board view at its bottom left, where the canvas has
 * its own (docs/specs/boards.md, "The board view", "Looking"): Zoom Out, the
 * zoom, Zoom In, and Fit, as the world view has, and beside them Top and
 * Bottom, the side that is looked at. A press leaves the keyboard with the
 * board.
 */
export class BaseHalfBoardViewControls extends Disposable {

	private readonly controls: HTMLElement;
	private readonly value: HTMLElement;
	private readonly buttons: HTMLButtonElement[] = [];
	private readonly sides: Record<BaseHalfBoardSide, HTMLButtonElement>;

	constructor(
		parent: HTMLElement,
		target: IBaseHalfBoardViewControlsTarget,
		@IKeybindingService private readonly keybindingService: IKeybindingService
	) {
		super();
		this.controls = appendBaseHalfViewControls(parent, localize('basehalf.board.viewControls', "Board view controls"));
		this.controls.classList.add('basehalf-board-view-controls');
		this.iconButton('basehalf-board-view-zoom-out', 'codicon-remove', localize('basehalf.board.zoomOut', "Zoom Out"), BASEHALF_BOARD_ZOOM_OUT_COMMAND_ID, () => target.zoomBy(-1));
		this.value = append(this.controls, $('span.basehalf-board-view-zoom-value'));
		this.value.setAttribute('data-testid', 'board-zoom-value');
		this.iconButton('basehalf-board-view-zoom-in', 'codicon-add', localize('basehalf.board.zoomIn', "Zoom In"), BASEHALF_BOARD_ZOOM_IN_COMMAND_ID, () => target.zoomBy(1));
		// Fit, Top, and Bottom show their words, so they have no hover.
		const fit = this.button('basehalf-board-view-fit', () => target.fit());
		fit.textContent = localize('basehalf.board.fit', "Fit");
		fit.setAttribute('data-testid', 'board-fit');
		append(this.controls, $('span.basehalf-board-view-controls-gap')).setAttribute('aria-hidden', 'true');
		const side = (which: BaseHalfBoardSide, label: string) => {
			const button = this.button(`basehalf-board-view-side-${which}`, () => target.showSide(which));
			button.classList.add('basehalf-board-view-side');
			button.textContent = label;
			button.setAttribute('data-testid', `board-side-${which}`);
			return button;
		};
		this.sides = {
			top: side('top', localize('basehalf.board.top', "Top")),
			bottom: side('bottom', localize('basehalf.board.bottom', "Bottom"))
		};
		this.setZoom(1);
		this.setSide('top');
		this.setEnabled(false);
	}

	/** The zoom as a share of the size at which the board fits the view. */
	setZoom(zoom: number): void {
		const text = formatBaseHalfWorldZoom(zoom);
		if (this.value.textContent !== text) {
			this.value.textContent = text;
		}
	}

	/** The side that is looked at: its button is the one that is pressed in. */
	setSide(side: BaseHalfBoardSide): void {
		for (const which of ['top', 'bottom'] as const) {
			this.sides[which].setAttribute('aria-pressed', String(which === side));
		}
	}

	/** The controls act only while a board is drawn. */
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
		setBaseHalfHover(button, key ? localize('basehalf.board.controlWithKey', "{0} ({1})", label, key) : label);
	}

	private button(className: string, run: () => void): HTMLButtonElement {
		const button = appendBaseHalfViewControlButton(this.controls, className);
		// The press does not take the keyboard from the board, so the keys go on acting on it.
		this._register(addDisposableListener(button, 'mousedown', event => event.preventDefault()));
		this._register(addDisposableListener(button, 'click', () => run()));
		this.buttons.push(button);
		return button;
	}
}
