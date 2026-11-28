/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { URI } from '../../../../base/common/uri.js';

/** A media file that a card shows: an image, a video, audio, a PDF, or a book. */
export interface IBaseHalfCanvasMediaPreview {
	readonly text: string;
	readonly mediaKind: 'image' | 'video' | 'audio' | 'pdf' | 'book';
	readonly resource: URI;
}

/**
 * A world file, whose card shows the picture of the built world (worlds, "The
 * card"). The card's face reads the picture for the file's version itself, so
 * this names the file alone, and a card keeps it while its file changes.
 */
export interface IBaseHalfCanvasWorldPreview {
	readonly kind: 'world';
	readonly text: string;
	readonly resource: URI;
}

/**
 * A board file, whose card shows the picture of the board (boards, "The
 * card"). As a world's, its face reads the picture for the file's version
 * itself, and the card keeps it while the file changes.
 */
export interface IBaseHalfCanvasBoardPreview {
	readonly kind: 'board';
	readonly text: string;
	readonly resource: URI;
}

/**
 * What the card of a code file shows (note rendering, rule 33): the file's first
 * lines as the editor shows them. `languageId` is missing when the window has no
 * language for the file, which then shows in one color.
 */
export interface IBaseHalfCanvasCodePreview {
	readonly kind: 'code';
	readonly text: string;
	readonly lines: readonly string[];
	/** Whether `lines` are all there is. Otherwise they are the head of a longer file. */
	readonly wholeFile: boolean;
	readonly languageId?: string;
	readonly tabSize: number;
}

/** An entry of the list that a folder's card shows. */
export type BaseHalfCanvasFolderPreviewItem = { readonly name: string; readonly kind: 'file' | 'folder' };

/**
 * What the card of an item shows of it, as the canvas read it last. A draft
 * has no file: its card shows what its generation information and the task
 * record of this computer say (generation cards, "The card").
 */
export type BaseHalfCanvasCardPreview =
	| { readonly kind: 'folder'; readonly total: number; readonly items: readonly BaseHalfCanvasFolderPreviewItem[] }
	| ({ readonly kind: 'media' } & IBaseHalfCanvasMediaPreview)
	| IBaseHalfCanvasWorldPreview
	| IBaseHalfCanvasBoardPreview
	| { readonly kind: 'draft' }
	| IBaseHalfCanvasCodePreview
	| { readonly kind: 'text' | 'markdown' | 'empty' | 'loading' | 'unavailable' | 'richRequired'; readonly text: string };

/** The preview of every draft: what it shows changes in place, as its generation goes on. */
export const BASEHALF_CANVAS_DRAFT_PREVIEW: BaseHalfCanvasCardPreview = Object.freeze({ kind: 'draft' });
