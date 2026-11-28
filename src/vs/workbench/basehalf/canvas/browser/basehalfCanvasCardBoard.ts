/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import './media/basehalfCanvasCardBoard.css';
import { $, append, getWindow } from '../../../../base/browser/dom.js';
import { IDisposable } from '../../../../base/common/lifecycle.js';
import { FileAccess } from '../../../../base/common/network.js';
import { URI } from '../../../../base/common/uri.js';
import { IBaseHalfBoardCardPicture, IBaseHalfBoardPictureService } from '../../boards/browser/basehalfBoardPictures.js';
import { baseHalfBoardFaceLabel, baseHalfBoardMarkText, baseHalfBoardProblemText, baseHalfBoardWorkingLabel } from '../../boards/common/basehalfBoardCardText.js';
import { setBaseHalfHover } from '../../ui/browser/basehalfHover.js';

/** The face of the card of a board, while it is drawn. */
export interface IBaseHalfCanvasCardBoardFace extends IDisposable {
	/** The file changed: the face keeps what it shows until the picture of this version is made. */
	setVersion(version: string): void;
	/** A file the board shares sizes with changed: the face keeps what it shows until the picture of the board as it is now is made. */
	refresh(): void;
}

export interface IBaseHalfCanvasCardBoardOptions {
	/** The board file. */
	readonly resource: URI;
	/** The version of the file: its time and its size. */
	readonly version: string;
	readonly pictureService: Pick<IBaseHalfBoardPictureService, 'peek' | 'last' | 'picture'>;
	/** Draws the glyph of a board. */
	readonly renderGlyph: (container: HTMLElement) => void;
}

/** The card shows its sign of work once a picture was waited for this long. */
export const BASEHALF_BOARD_CARD_WORKING_AFTER_MS = 1000;

/**
 * What the card of a board shows (docs/specs/boards.md, "The card"): the
 * picture of the board seen from the top, on the card's own background; the
 * grey face of a file card until the first picture is there, and with words
 * in place of a picture for a board that has none, such as the first error
 * of its file; a mark at its corner for a board that is not right, whose
 * hover says how many nets are not connected and how many findings the
 * check has; and a quiet sign of work once a picture was waited for longer
 * than a second.
 *
 * What the face shows stays until what takes its place can be drawn: a
 * picture is put on the card when it is decoded, so a changed file goes from
 * its old picture to its new one with no frame between them (D133).
 */
export function renderBaseHalfCanvasCardBoard(container: HTMLElement, options: IBaseHalfCanvasCardBoardOptions): IBaseHalfCanvasCardBoardFace {
	container.classList.add('basehalf-canvas-card-board');
	const face = append(container, $('.basehalf-canvas-card-media-fallback.basehalf-canvas-card-board-face'));
	options.renderGlyph(append(face, $('.basehalf-canvas-card-media-fallback-glyph')));
	const words = append(face, $('span.basehalf-canvas-card-media-fallback-label.basehalf-canvas-card-board-words'));
	const place = append(face, $('span.basehalf-canvas-card-board-place'));
	const frame = append(container, $('.basehalf-canvas-card-board-frame'));
	const mark = append(container, $('.basehalf-canvas-card-board-mark.codicon.codicon-warning'));
	mark.setAttribute('role', 'img');
	const working = append(container, $('.basehalf-canvas-card-board-working.codicon.codicon-loading.codicon-modifier-spin'));
	working.setAttribute('role', 'img');
	working.setAttribute('aria-label', baseHalfBoardWorkingLabel());
	working.hidden = true;
	const targetWindow = getWindow(container);
	let version = options.version;
	/** The picture on the card, and the one that is being decoded to take its place. */
	let image: HTMLImageElement | undefined;
	let coming: HTMLImageElement | undefined;
	let workingTimer: number | undefined;
	let disposed = false;

	const setMark = (text: string | undefined) => {
		mark.hidden = !text;
		setBaseHalfHover(mark, text);
		if (text) {
			mark.setAttribute('aria-label', text);
		} else {
			mark.removeAttribute('aria-label');
		}
	};
	/** The sign of work shows once a picture was waited for longer than a second, and goes when it is there. */
	const setWaiting = (waiting: boolean) => {
		targetWindow.clearTimeout(workingTimer);
		workingTimer = undefined;
		if (waiting) {
			workingTimer = targetWindow.setTimeout(() => working.hidden = false, BASEHALF_BOARD_CARD_WORKING_AFTER_MS);
		} else {
			working.hidden = true;
		}
	};
	/** The grey face, with the words of a board without a picture, or the name of the kind while there is nothing to say. */
	const showFace = (made: IBaseHalfBoardCardPicture | undefined) => {
		const text = made?.problem ? baseHalfBoardProblemText(made.problem) : undefined;
		words.textContent = text?.words ?? baseHalfBoardFaceLabel();
		place.textContent = text?.place ?? '';
		place.hidden = !text?.place;
		image?.remove();
		image = undefined;
		setMark(undefined);
		container.dataset.board = 'face';
	};
	const showPicture = (made: IBaseHalfBoardCardPicture, element: HTMLImageElement) => {
		frame.append(element);
		image?.remove();
		image = element;
		setMark(baseHalfBoardMarkText(made));
		container.dataset.board = 'picture';
	};
	const show = (made: IBaseHalfBoardCardPicture) => {
		// What was on its way is of an older version.
		coming = undefined;
		const picture = made.picture;
		if (!picture) {
			showFace(made);
			return;
		}
		const element = coming = $('img.basehalf-canvas-card-board-picture') as HTMLImageElement;
		element.alt = '';
		element.draggable = false;
		const settle = (decoded: boolean) => {
			if (disposed || coming !== element) {
				return;
			}
			coming = undefined;
			if (decoded) {
				showPicture(made, element);
			} else {
				// A picture that cannot be shown: the card says what it is.
				showFace(undefined);
			}
		};
		// The window's address leaves out the query; the version in it keeps a picture made again from the window's cache.
		element.src = FileAccess.uriToBrowserUri(picture.resource).with({ query: picture.resource.query }).toString(true);
		if (element.complete && element.naturalWidth > 0) {
			// A picture the window holds already is drawn in this frame.
			settle(true);
		} else {
			element.decode().then(() => settle(true), () => settle(false));
		}
	};
	const ask = () => {
		const asked = version;
		setWaiting(true);
		void options.pictureService.picture(options.resource, asked).then(made => {
			if (!disposed && asked === version) {
				setWaiting(false);
				show(made);
			}
		});
	};

	const known = options.pictureService.peek(options.resource, version);
	// A card drawn anew for a changed file shows the picture the window has of the file until the new one is made.
	const first = known ?? options.pictureService.last(options.resource);
	if (first) {
		show(first);
		if (!image && coming) {
			// Until the picture is decoded the card shows its surface and nothing else, as the card of a document.
			setMark(undefined);
			container.dataset.board = 'surface';
		}
	} else {
		showFace(undefined);
	}
	if (!known) {
		ask();
	}
	return {
		setVersion(next: string): void {
			if (next === version) {
				return;
			}
			version = next;
			const made = options.pictureService.peek(options.resource, version);
			if (made) {
				setWaiting(false);
				show(made);
			} else {
				ask();
			}
		},
		refresh(): void {
			// The picture service knows that the picture it has is of what the shared files held before.
			if (!disposed) {
				ask();
			}
		},
		dispose(): void {
			disposed = true;
			targetWindow.clearTimeout(workingTimer);
			setBaseHalfHover(mark, undefined);
		}
	};
}
