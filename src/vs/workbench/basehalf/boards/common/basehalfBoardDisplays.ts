/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import type { IBaseHalfBoardDisplayNow, IBaseHalfBoardRunDisplayData } from '../../../../platform/basehalfBoards/common/basehalfBoardDisplay.js';

/**
 * A display's panel between the worker that runs a board and the window that
 * draws it (docs/specs/board-running.md, "A run in the board view", and
 * docs/specs/world-running.md, "A run in the world view", D207): the worker
 * tells the pages of the panel that changed since it last told them, and the
 * window keeps the whole panel and puts each page it is told into it. A view
 * draws again only what changed.
 */

/** The columns of a panel, and the bytes of one of its pages. */
export const BASEHALF_BOARD_DISPLAY_PAGE = 128;

/** The worker's side: what it told the window of one display last, and what changed since. */
export class BaseHalfBoardDisplayTeller {
	private version = -1;
	private told: Uint8Array | undefined;
	private strength = -1;

	/** What changed of the panel since it was last told: its pages that differ, every page the first time; nothing where nothing changed. */
	tell(now: IBaseHalfBoardDisplayNow): IBaseHalfBoardRunDisplayData | undefined {
		if (now.version === this.version && now.strength === this.strength) {
			return undefined;
		}
		this.version = now.version;
		const pages: Record<number, Uint8Array> = {};
		const count = now.pages.length / BASEHALF_BOARD_DISPLAY_PAGE;
		for (let page = 0; page < count; page++) {
			const bytes = now.pages.subarray(page * BASEHALF_BOARD_DISPLAY_PAGE, (page + 1) * BASEHALF_BOARD_DISPLAY_PAGE);
			const before = this.told?.subarray(page * BASEHALF_BOARD_DISPLAY_PAGE, (page + 1) * BASEHALF_BOARD_DISPLAY_PAGE);
			if (!before || before.some((byte, index) => byte !== bytes[index])) {
				pages[page] = bytes.slice();
			}
		}
		const strengthChanged = now.strength !== this.strength;
		this.told = now.pages.slice();
		this.strength = now.strength;
		return Object.keys(pages).length > 0 || strengthChanged ? { rows: now.rows, strength: now.strength, pages } : undefined;
	}
}

/** The window's side: a display's whole panel, as the pages it was told make it. */
export interface IBaseHalfBoardShownDisplay {
	readonly rows: number;
	readonly strength: number;
	/** Its pages from the top, 128 bytes each, the lowest bit of a byte the top row of its page. */
	readonly pages: Uint8Array;
	/** Grows each time a page or the strength changes, by which a view knows to draw it again. */
	readonly version: number;
}

/** Puts what the worker told of a display into the panel the window keeps: a new panel, or the one it had with the told pages in it. */
export function baseHalfBoardApplyDisplay(kept: IBaseHalfBoardShownDisplay | undefined, told: IBaseHalfBoardRunDisplayData): IBaseHalfBoardShownDisplay {
	const pages = kept && kept.rows === told.rows ? kept.pages.slice() : new Uint8Array((told.rows / 8) * BASEHALF_BOARD_DISPLAY_PAGE);
	for (const [page, bytes] of Object.entries(told.pages)) {
		pages.set(bytes, Number(page) * BASEHALF_BOARD_DISPLAY_PAGE);
	}
	return { rows: told.rows, strength: told.strength, pages, version: (kept?.version ?? 0) + 1 };
}

/** Whether the pixel at a column and a row of a panel, from its top left, is lit. */
export function baseHalfBoardDisplayLit(display: IBaseHalfBoardShownDisplay, column: number, row: number): boolean {
	return ((display.pages[(row >> 3) * BASEHALF_BOARD_DISPLAY_PAGE + column] >> (row & 7)) & 1) === 1;
}

/** How many pixels of a panel are lit. */
export function baseHalfBoardShownPixels(display: IBaseHalfBoardShownDisplay): number {
	let pixels = 0;
	for (const byte of display.pages) {
		for (let bits = byte; bits; bits &= bits - 1) {
			pixels++;
		}
	}
	return pixels;
}
