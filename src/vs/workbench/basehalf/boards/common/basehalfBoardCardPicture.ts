/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import {
	BASEHALF_BOARD_PICTURE_BACKGROUND,
	BASEHALF_BOARD_PICTURE_BOARD,
	BASEHALF_BOARD_PICTURE_BOTTOM,
	BASEHALF_BOARD_PICTURE_PAD,
	BASEHALF_BOARD_PICTURE_TOP,
	BASEHALF_BOARD_PICTURE_VIA
} from '../../../../platform/basehalfBoards/common/basehalfBoardPicture.js';

/**
 * The engine's picture of a board for a card (docs/specs/boards.md, "The
 * card"): the board on the card's own background. The engine draws a picture
 * on a ground of its own colour, for an agent that looks at the file it
 * writes. A card shows the same picture with that ground taken away: clear
 * around the board and in the holes that go through it, so that the card's
 * surface shows there under every theme.
 *
 * This module is taken into the worker's bundle: it imports the engine's
 * colours and nothing else.
 */

type Color = readonly [number, number, number];

/** What the engine paints next to its ground: a point at the rim of one of these is a mix of it and the ground. */
const RIM_COLORS: readonly Color[] = [BASEHALF_BOARD_PICTURE_BOARD, BASEHALF_BOARD_PICTURE_PAD, BASEHALF_BOARD_PICTURE_TOP, BASEHALF_BOARD_PICTURE_BOTTOM, BASEHALF_BOARD_PICTURE_VIA];

/** How far a point's colour may lie from the line between the ground and a colour and still be a mix of the two: what rounding to whole numbers leaves. */
const MIX_TOLERANCE = 1.5;

/**
 * Takes the engine's ground out of a picture, in place. A point of the
 * ground's colour becomes clear. A point beside one, whose colour is a mix of
 * the ground and one colour of the board, as a point at the rim of the board
 * or of a hole is, becomes that colour with the share of it that the mix
 * holds, so that the rim is as smooth on a dark card as on a light one. Every
 * other point stays as the engine drew it.
 */
export function clearBaseHalfBoardPictureGround(pixels: Uint8ClampedArray, width: number, height: number): void {
	const ground = BASEHALF_BOARD_PICTURE_BACKGROUND;
	const count = width * height;
	const isGround = new Uint8Array(count);
	for (let i = 0; i < count; i++) {
		isGround[i] = pixels[i * 4] === ground[0] && pixels[i * 4 + 1] === ground[1] && pixels[i * 4 + 2] === ground[2] ? 1 : 0;
	}
	const besideGround = (x: number, y: number): boolean => {
		for (let dy = -1; dy <= 1; dy++) {
			for (let dx = -1; dx <= 1; dx++) {
				const nx = x + dx, ny = y + dy;
				if (nx >= 0 && ny >= 0 && nx < width && ny < height && isGround[ny * width + nx]) {
					return true;
				}
			}
		}
		return false;
	};
	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			const index = y * width + x;
			const at = index * 4;
			if (isGround[index]) {
				pixels[at] = pixels[at + 1] = pixels[at + 2] = pixels[at + 3] = 0;
				continue;
			}
			if (!besideGround(x, y)) {
				continue;
			}
			const mix = mixWithGround([pixels[at], pixels[at + 1], pixels[at + 2]], ground);
			if (mix) {
				pixels[at] = mix.color[0];
				pixels[at + 1] = mix.color[1];
				pixels[at + 2] = mix.color[2];
				pixels[at + 3] = Math.round(mix.share * 255);
			}
		}
	}
}

/** The colour of the board that a point is a mix of with the ground, and its share of the point; nothing for a point that is no such mix. */
function mixWithGround(point: Color, ground: Color): { readonly color: Color; readonly share: number } | undefined {
	let best: { color: Color; share: number; off: number } | undefined;
	for (const color of RIM_COLORS) {
		const line = [color[0] - ground[0], color[1] - ground[1], color[2] - ground[2]];
		const from = [point[0] - ground[0], point[1] - ground[1], point[2] - ground[2]];
		const lengthSquared = line[0] * line[0] + line[1] * line[1] + line[2] * line[2];
		if (lengthSquared === 0) {
			continue;
		}
		const share = (from[0] * line[0] + from[1] * line[1] + from[2] * line[2]) / lengthSquared;
		if (share <= 0 || share >= 1) {
			continue;
		}
		const off = Math.hypot(from[0] - share * line[0], from[1] - share * line[1], from[2] - share * line[2]);
		if (off <= MIX_TOLERANCE && (!best || off < best.off)) {
			best = { color, share, off };
		}
	}
	return best;
}
