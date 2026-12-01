/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { BASEHALF_BOARD_DISPLAY_PAGE, IBaseHalfBoardShownDisplay, baseHalfBoardDisplayLit } from '../common/basehalfBoardDisplays.js';

/**
 * How the board view and the schematic paint a display's panel while a board
 * runs (docs/specs/board-running.md, "A run in the board view", and
 * docs/specs/schematic.md, "A run in the schematic", D207): its pixels as the
 * run gives them, a lit one in the panel's white at the strength of its
 * contrast and a dark one black, each a square of its own while it takes a
 * pixel of the screen or more, and blended with its neighbours when smaller,
 * so that a line one pixel wide is not lost. The panel is made into a picture
 * once for each thing it shows, and that picture is drawn where the panel
 * lies at each frame of the view.
 */

/** The light of a lit pixel at its full strength: the panel's white. */
const PANEL_WHITE: readonly [number, number, number] = [236, 242, 248];

const pictures = new WeakMap<IBaseHalfBoardShownDisplay, HTMLCanvasElement>();

/** The panel as a picture of a pixel for each of its pixels, made once for what it shows. */
function pictureOf(document: Document, shown: IBaseHalfBoardShownDisplay): HTMLCanvasElement {
	let picture = pictures.get(shown);
	if (!picture) {
		picture = document.createElement('canvas');
		picture.width = BASEHALF_BOARD_DISPLAY_PAGE;
		picture.height = shown.rows;
		const context = picture.getContext('2d')!;
		const image = context.createImageData(BASEHALF_BOARD_DISPLAY_PAGE, shown.rows);
		for (let row = 0; row < shown.rows; row++) {
			for (let column = 0; column < BASEHALF_BOARD_DISPLAY_PAGE; column++) {
				const at = (row * BASEHALF_BOARD_DISPLAY_PAGE + column) * 4;
				const lit = baseHalfBoardDisplayLit(shown, column, row);
				for (let channel = 0; channel < 3; channel++) {
					image.data[at + channel] = lit ? Math.round(PANEL_WHITE[channel] * shown.strength) : 0;
				}
				image.data[at + 3] = 255;
			}
		}
		context.putImageData(image, 0, 0);
		pictures.set(shown, picture);
	}
	return picture;
}

/**
 * Paints a panel through its top left, top right, and bottom left corners in
 * the pixels of the context as it stands, at `opacity`.
 */
export function paintBaseHalfBoardDisplay(context: CanvasRenderingContext2D, shown: IBaseHalfBoardShownDisplay, corners: readonly [{ readonly x: number; readonly y: number }, { readonly x: number; readonly y: number }, { readonly x: number; readonly y: number }], opacity = 1): void {
	const picture = pictureOf(context.canvas.ownerDocument, shown);
	const [topLeft, topRight, bottomLeft] = corners;
	context.save();
	context.transform(
		(topRight.x - topLeft.x) / BASEHALF_BOARD_DISPLAY_PAGE, (topRight.y - topLeft.y) / BASEHALF_BOARD_DISPLAY_PAGE,
		(bottomLeft.x - topLeft.x) / shown.rows, (bottomLeft.y - topLeft.y) / shown.rows,
		topLeft.x, topLeft.y
	);
	// A pixel of the panel as large as a pixel of the canvas or larger is a square; a smaller one is blended with its neighbours.
	const placed = context.getTransform();
	const smaller = Math.hypot(placed.a, placed.b) < 1 || Math.hypot(placed.c, placed.d) < 1;
	context.imageSmoothingEnabled = smaller;
	if (smaller) {
		context.imageSmoothingQuality = 'high';
	}
	context.globalAlpha = opacity;
	context.drawImage(picture, 0, 0);
	context.restore();
}
