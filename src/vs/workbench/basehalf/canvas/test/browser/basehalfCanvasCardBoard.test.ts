/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import * as assert from 'assert';
import { mainWindow } from '../../../../../base/browser/window.js';
import { DeferredPromise, timeout } from '../../../../../base/common/async.js';
import { encodeBase64, VSBuffer } from '../../../../../base/common/buffer.js';
import { Event } from '../../../../../base/common/event.js';
import { toDisposable } from '../../../../../base/common/lifecycle.js';
import { URI } from '../../../../../base/common/uri.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { IBaseHalfBoardCardPicture, IBaseHalfBoardPictureService } from '../../../boards/browser/basehalfBoardPictures.js';
import { BASEHALF_HOVER_ATTRIBUTE } from '../../../ui/common/basehalfHover.js';
import { BASEHALF_BOARD_CARD_WORKING_AFTER_MS, renderBaseHalfCanvasCardBoard } from '../../browser/basehalfCanvasCardBoard.js';

const BOARD = URI.file('/workspace/device/main.board.json');

/** A picture service that makes nothing: a test says what the window knows and answers what a face asks for. */
class StandInPictures implements IBaseHalfBoardPictureService {
	declare readonly _serviceBrand: undefined;
	readonly onDidChangeBoard = Event.None;
	readonly known = new Map<string, IBaseHalfBoardCardPicture>();
	lastKnown: IBaseHalfBoardCardPicture | undefined;
	readonly asked: { readonly version: string; readonly answer: DeferredPromise<IBaseHalfBoardCardPicture> }[] = [];

	peek(_resource: URI, fileVersion: string): IBaseHalfBoardCardPicture | undefined {
		return this.known.get(fileVersion);
	}

	last(): IBaseHalfBoardCardPicture | undefined {
		return this.lastKnown;
	}

	picture(_resource: URI, fileVersion: string): Promise<IBaseHalfBoardCardPicture> {
		const answer = new DeferredPromise<IBaseHalfBoardCardPicture>();
		this.asked.push({ version: fileVersion, answer });
		return answer.p;
	}
}

/** A picture of one shade of grey, 4 wide and 3 high, as an address the window loads without a file. */
async function picture(shade: number, state: Partial<IBaseHalfBoardCardPicture> = {}): Promise<IBaseHalfBoardCardPicture> {
	const canvas = new OffscreenCanvas(4, 3);
	const pixels = new Uint8ClampedArray(4 * 3 * 4);
	for (let index = 0; index < pixels.length; index += 4) {
		pixels.set([shade, shade, shade, 255], index);
	}
	canvas.getContext('2d')!.putImageData(new ImageData(pixels, 4, 3), 0, 0);
	const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer());
	return { picture: { resource: URI.parse(`data:image/png;base64,${encodeBase64(VSBuffer.wrap(bytes))}`), width: 4, height: 3, frame: [46, 30] }, ok: true, unconnected: 0, findings: 0, ...state };
}

async function until(condition: () => boolean): Promise<void> {
	for (let turn = 0; turn < 500 && !condition(); turn++) {
		await timeout(1);
	}
	assert.ok(condition(), 'What the test waited for did not come.');
}

suite('BaseHalf boards: the card of a board (D162)', () => {
	const store = ensureNoDisposablesAreLeakedInTestSuite();

	/** The face of a board's card in the window, and what it shows. */
	function draw(pictures: StandInPictures, version = '10-200') {
		const container = mainWindow.document.createElement('div');
		mainWindow.document.body.append(container);
		store.add(toDisposable(() => container.remove()));
		const face = store.add(renderBaseHalfCanvasCardBoard(container, {
			resource: BOARD,
			version,
			pictureService: pictures,
			renderGlyph: glyph => glyph.append('glyph')
		}));
		const one = (selector: string) => container.querySelector<HTMLElement>(selector)!;
		const images = () => [...container.querySelectorAll<HTMLImageElement>('img.basehalf-canvas-card-board-picture')];
		return {
			face,
			container,
			state: () => container.dataset.board,
			words: () => [one('.basehalf-canvas-card-board-words').textContent, one('.basehalf-canvas-card-board-place').hidden ? undefined : one('.basehalf-canvas-card-board-place').textContent],
			mark: () => one('.basehalf-canvas-card-board-mark'),
			working: () => one('.basehalf-canvas-card-board-working'),
			images,
			shows: (made: IBaseHalfBoardCardPicture) => images().length === 1 && images()[0].src === made.picture!.resource.toString(true)
		};
	}

	test('shows the grey face of a file card with the word Board until the first picture is there, and then the picture', async () => {
		const pictures = new StandInPictures();
		const card = draw(pictures);
		assert.deepStrictEqual({ state: card.state(), words: card.words(), images: card.images().length, mark: card.mark().hidden, working: card.working().hidden, asked: pictures.asked.map(ask => ask.version), glyph: card.container.textContent?.includes('glyph') }, {
			state: 'face',
			words: ['Board', undefined],
			images: 0,
			mark: true,
			working: true,
			asked: ['10-200'],
			glyph: true
		});

		const made = await picture(200);
		void pictures.asked[0].answer.complete(made);
		await until(() => card.state() === 'picture');
		assert.deepStrictEqual({ shows: card.shows(made), mark: card.mark().hidden, classes: card.container.classList.contains('basehalf-canvas-card-board') }, { shows: true, mark: true, classes: true });
	});

	test('an error of the file shows the grey face with the first error\'s words, and under them its place and line; an engine that failed says so', async () => {
		const pictures = new StandInPictures();
		pictures.known.set('10-200', { ok: false, unconnected: 0, findings: 0, problem: { kind: 'file', message: 'The library of footprints reads no footprint named "sot999x".', path: 'parts[4].footprint', line: 18 } });
		const card = draw(pictures);
		assert.deepStrictEqual({ state: card.state(), words: card.words(), images: card.images().length, mark: card.mark().hidden, asked: pictures.asked.length }, {
			state: 'face',
			words: ['The library of footprints reads no footprint named "sot999x".', 'parts[4].footprint, line 18'],
			images: 0,
			mark: true,
			asked: 0
		});
		card.face.setVersion('11-200');
		void pictures.asked[0].answer.complete({ ok: false, unconnected: 0, findings: 0, problem: { kind: 'engine', message: 'The engine did not start: its bundle is missing.' } });
		await until(() => card.words()[0] === 'The engine could not build this board');
		assert.deepStrictEqual(card.words(), ['The engine could not build this board', 'The engine did not start: its bundle is missing.']);
	});

	test('a board that is not right shows its picture and a mark whose hover says each count that is not zero', async () => {
		const pictures = new StandInPictures();
		const made = await picture(200, { ok: false, unconnected: 1 });
		pictures.known.set('10-200', made);
		const card = draw(pictures);
		await until(() => card.state() === 'picture');
		assert.deepStrictEqual({
			shows: card.shows(made),
			mark: card.mark().hidden,
			// BaseHalf's own hover, never the system's tooltip.
			hover: card.mark().getAttribute(BASEHALF_HOVER_ATTRIBUTE),
			title: card.mark().hasAttribute('title'),
			label: card.mark().getAttribute('aria-label')
		}, { shows: true, mark: false, hover: '1 net is not connected', title: false, label: '1 net is not connected' });

		card.face.setVersion('11-200');
		void pictures.asked[0].answer.complete(await picture(120, { ok: false, unconnected: 2, findings: 3 }));
		await until(() => card.mark().getAttribute(BASEHALF_HOVER_ATTRIBUTE) === '2 nets are not connected; 3 findings');
	});

	test('a changed file keeps its picture on the card until the new one is made, with no other face between them, and shows the sign of work after a second', async () => {
		const pictures = new StandInPictures();
		const old = await picture(200, { ok: false, findings: 1 });
		pictures.known.set('10-200', old);
		const card = draw(pictures);
		await until(() => card.state() === 'picture');

		// Every state the card is in from here on.
		const states: (string | undefined)[] = [];
		const observer = new MutationObserver(() => states.push(card.state()));
		observer.observe(card.container, { attributes: true, attributeFilter: ['data-board'] });
		store.add(toDisposable(() => observer.disconnect()));

		// The file changes twice before its first new picture is made: the card keeps what it shows.
		card.face.setVersion('11-200');
		card.face.setVersion('12-200');
		card.face.setVersion('12-200');
		assert.deepStrictEqual({ asked: pictures.asked.map(ask => ask.version), shows: card.shows(old), state: card.state(), mark: card.mark().hidden, working: card.working().hidden }, {
			asked: ['11-200', '12-200'],
			shows: true,
			state: 'picture',
			mark: false,
			working: true
		});

		// The picture of the version in between comes late and is not the file's any more.
		void pictures.asked[0].answer.complete(await picture(90));
		await timeout(20);
		assert.strictEqual(card.shows(old), true);

		// The copper takes longer than a second to draw: the sign of work shows over the picture that is there.
		await timeout(BASEHALF_BOARD_CARD_WORKING_AFTER_MS);
		assert.deepStrictEqual({ working: card.working().hidden, label: card.working().getAttribute('aria-label'), shows: card.shows(old), state: card.state() }, { working: false, label: 'Drawing the copper', shows: true, state: 'picture' });

		const made = await picture(120);
		void pictures.asked[1].answer.complete(made);
		await until(() => card.shows(made));
		await timeout(0);
		assert.deepStrictEqual({ state: card.state(), mark: card.mark().hidden, hover: card.mark().getAttribute(BASEHALF_HOVER_ATTRIBUTE), working: card.working().hidden, between: states.filter(state => state !== 'picture') }, {
			state: 'picture',
			mark: true,
			hover: null,
			working: true,
			between: []
		});
	});

	test('a changed file that the board shares sizes with keeps the picture on the card until the one of the board as it is now is made', async () => {
		const pictures = new StandInPictures();
		const old = await picture(200);
		pictures.known.set('10-200', old);
		const card = draw(pictures);
		await until(() => card.state() === 'picture');
		const states: (string | undefined)[] = [];
		const observer = new MutationObserver(() => states.push(card.state()));
		observer.observe(card.container, { attributes: true, attributeFilter: ['data-board'] });
		store.add(toDisposable(() => observer.disconnect()));

		// The board file is as it was: the face asks for the same version again, and keeps what it shows.
		card.face.refresh();
		assert.deepStrictEqual({ asked: pictures.asked.map(ask => ask.version), shows: card.shows(old), state: card.state() }, { asked: ['10-200'], shows: true, state: 'picture' });

		// The board is wider now, and a net no longer reaches: the new picture has the mark.
		const made = await picture(120, { ok: false, unconnected: 1 });
		void pictures.asked[0].answer.complete(made);
		await until(() => card.shows(made));
		await timeout(0);
		assert.deepStrictEqual({ state: card.state(), hover: card.mark().getAttribute(BASEHALF_HOVER_ATTRIBUTE), working: card.working().hidden, between: states.filter(state => state !== 'picture') }, {
			state: 'picture',
			hover: '1 net is not connected',
			working: true,
			between: []
		});

		// A face that is gone asks for nothing.
		card.face.dispose();
		card.face.refresh();
		assert.strictEqual(pictures.asked.length, 1);
	});

	test('a card drawn anew for a changed file shows the picture the window has of the file until the new one is made', async () => {
		const pictures = new StandInPictures();
		const old = await picture(200);
		pictures.lastKnown = old;
		const card = draw(pictures, '11-200');
		await until(() => card.state() === 'picture');
		assert.deepStrictEqual({ shows: card.shows(old), asked: pictures.asked.map(ask => ask.version) }, { shows: true, asked: ['11-200'] });
	});
});
