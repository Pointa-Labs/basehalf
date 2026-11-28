/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import './media/basehalfCanvasCardWorld.css';
import { $, append } from '../../../../base/browser/dom.js';
import { IDisposable } from '../../../../base/common/lifecycle.js';
import { FileAccess } from '../../../../base/common/network.js';
import { URI } from '../../../../base/common/uri.js';
import { setBaseHalfHover } from '../../ui/browser/basehalfHover.js';
import { IBaseHalfWorldCardPicture, IBaseHalfWorldPictureService } from '../../worlds/browser/basehalfWorldPictures.js';
import { baseHalfWorldFaceLabel, baseHalfWorldMarkText, baseHalfWorldProblemText } from '../../worlds/common/basehalfWorldCardText.js';

/** The face of the card of a world, while it is drawn. */
export interface IBaseHalfCanvasCardWorldFace extends IDisposable {
	/** The file changed: the face keeps what it shows until the picture of this version is made. */
	setVersion(version: string): void;
	/** A file the world uses changed: the face keeps what it shows until the picture of the world as it is now is made. */
	refresh(): void;
}

export interface IBaseHalfCanvasCardWorldOptions {
	/** The world file. */
	readonly resource: URI;
	/** The version of the file: its time and its size. */
	readonly version: string;
	readonly pictureService: IBaseHalfWorldPictureService;
	/** Draws the glyph of a world. */
	readonly renderGlyph: (container: HTMLElement) => void;
}

/**
 * What the card of a world shows (docs/specs/worlds.md, "The card"): the
 * picture of the built world on the card's own background; the grey face of a
 * file card until the first picture is there, and with words in place of a
 * picture for a world that has none, such as the first error of its file; and
 * a mark at its corner when a step failed, an object could not be built, or
 * two objects share space, whose hover says how many.
 *
 * What the face shows stays until what takes its place can be drawn: a
 * picture is put on the card when it is decoded, so a changed file goes from
 * its old picture to its new one with no frame between them (D133).
 */
export function renderBaseHalfCanvasCardWorld(container: HTMLElement, options: IBaseHalfCanvasCardWorldOptions): IBaseHalfCanvasCardWorldFace {
	container.classList.add('basehalf-canvas-card-world');
	const face = append(container, $('.basehalf-canvas-card-media-fallback.basehalf-canvas-card-world-face'));
	options.renderGlyph(append(face, $('.basehalf-canvas-card-media-fallback-glyph')));
	const words = append(face, $('span.basehalf-canvas-card-media-fallback-label.basehalf-canvas-card-world-words'));
	const place = append(face, $('span.basehalf-canvas-card-world-place'));
	const frame = append(container, $('.basehalf-canvas-card-world-frame'));
	const mark = append(container, $('.basehalf-canvas-card-world-mark.codicon.codicon-warning'));
	mark.setAttribute('role', 'img');
	let version = options.version;
	/** The picture on the card, and the one that is being decoded to take its place. */
	let image: HTMLImageElement | undefined;
	let coming: HTMLImageElement | undefined;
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
	/** The grey face, with the words of a world without a picture, or the name of the kind while there is nothing to say. */
	const showFace = (made: IBaseHalfWorldCardPicture | undefined) => {
		const text = made?.problem ? baseHalfWorldProblemText(made.problem) : undefined;
		words.textContent = text?.words ?? baseHalfWorldFaceLabel();
		place.textContent = text?.place ?? '';
		place.hidden = !text?.place;
		image?.remove();
		image = undefined;
		setMark(undefined);
		container.dataset.world = 'face';
	};
	const showPicture = (made: IBaseHalfWorldCardPicture, element: HTMLImageElement) => {
		frame.append(element);
		image?.remove();
		image = element;
		setMark(baseHalfWorldMarkText(made));
		container.dataset.world = 'picture';
	};
	const show = (made: IBaseHalfWorldCardPicture) => {
		// What was on its way is of an older version.
		coming = undefined;
		const picture = made.picture;
		if (!picture) {
			showFace(made);
			return;
		}
		const element = coming = $('img.basehalf-canvas-card-world-picture') as HTMLImageElement;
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
		void options.pictureService.picture(options.resource, asked).then(made => {
			if (!disposed && asked === version) {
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
			container.dataset.world = 'surface';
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
				show(made);
			} else {
				ask();
			}
		},
		refresh(): void {
			// The picture service knows that the picture it has is of what the world's files held before.
			if (!disposed) {
				ask();
			}
		},
		dispose(): void {
			disposed = true;
			setBaseHalfHover(mark, undefined);
		}
	};
}
