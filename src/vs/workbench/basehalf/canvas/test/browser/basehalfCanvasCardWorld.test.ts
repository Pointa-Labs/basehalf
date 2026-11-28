/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import * as assert from 'assert';
import { mainWindow } from '../../../../../base/browser/window.js';
import { DeferredPromise, timeout } from '../../../../../base/common/async.js';
import { Event } from '../../../../../base/common/event.js';
import { encodeBase64, VSBuffer } from '../../../../../base/common/buffer.js';
import { toDisposable } from '../../../../../base/common/lifecycle.js';
import { URI } from '../../../../../base/common/uri.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { BASEHALF_HOVER_ATTRIBUTE } from '../../../ui/common/basehalfHover.js';
import { IBaseHalfWorldCardPicture, IBaseHalfWorldPictureService } from '../../../worlds/browser/basehalfWorldPictures.js';
import { renderBaseHalfCanvasCardWorld } from '../../browser/basehalfCanvasCardWorld.js';

const WORLD = URI.file('/workspace/parts/enclosure.world.json');

/** A picture service that makes nothing: a test says what the window knows and answers what a face asks for. */
class StandInPictures implements IBaseHalfWorldPictureService {
	declare readonly _serviceBrand: undefined;
	readonly onDidChangeWorld = Event.None;
	readonly known = new Map<string, IBaseHalfWorldCardPicture>();
	lastKnown: IBaseHalfWorldCardPicture | undefined;
	readonly asked: { readonly version: string; readonly answer: DeferredPromise<IBaseHalfWorldCardPicture> }[] = [];

	peek(_resource: URI, fileVersion: string): IBaseHalfWorldCardPicture | undefined {
		return this.known.get(fileVersion);
	}

	last(): IBaseHalfWorldCardPicture | undefined {
		return this.lastKnown;
	}

	picture(_resource: URI, fileVersion: string): Promise<IBaseHalfWorldCardPicture> {
		const answer = new DeferredPromise<IBaseHalfWorldCardPicture>();
		this.asked.push({ version: fileVersion, answer });
		return answer.p;
	}
}

/** A picture of one shade of grey, 4 wide and 3 high, as an address the window loads without a file. */
async function picture(shade: number, state: Partial<IBaseHalfWorldCardPicture> = {}): Promise<IBaseHalfWorldCardPicture> {
	const canvas = new OffscreenCanvas(4, 3);
	const pixels = new Uint8ClampedArray(4 * 3 * 4);
	for (let index = 0; index < pixels.length; index += 4) {
		pixels.set([shade, shade, shade, 255], index);
	}
	canvas.getContext('2d')!.putImageData(new ImageData(pixels, 4, 3), 0, 0);
	const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer());
	return { picture: { resource: URI.parse(`data:image/png;base64,${encodeBase64(VSBuffer.wrap(bytes))}`), width: 4, height: 3 }, ok: true, failedSteps: 0, openBodies: 0, piecedBodies: 0, failedObjects: 0, interferences: 0, ...state };
}

async function until(condition: () => boolean): Promise<void> {
	for (let turn = 0; turn < 500 && !condition(); turn++) {
		await timeout(1);
	}
	assert.ok(condition(), 'What the test waited for did not come.');
}

suite('BaseHalfCanvasCardWorld', () => {
	const store = ensureNoDisposablesAreLeakedInTestSuite();

	/** The face of a world's card in the window, and what it shows. */
	function draw(pictures: StandInPictures, version = '10-200') {
		const container = mainWindow.document.createElement('div');
		mainWindow.document.body.append(container);
		store.add(toDisposable(() => container.remove()));
		const face = store.add(renderBaseHalfCanvasCardWorld(container, {
			resource: WORLD,
			version,
			pictureService: pictures,
			renderGlyph: glyph => glyph.append('glyph')
		}));
		const one = (selector: string) => container.querySelector<HTMLElement>(selector)!;
		const images = () => [...container.querySelectorAll<HTMLImageElement>('img.basehalf-canvas-card-world-picture')];
		return {
			face,
			container,
			state: () => container.dataset.world,
			words: () => [one('.basehalf-canvas-card-world-words').textContent, one('.basehalf-canvas-card-world-place').hidden ? undefined : one('.basehalf-canvas-card-world-place').textContent],
			mark: () => one('.basehalf-canvas-card-world-mark'),
			images,
			shows: (made: IBaseHalfWorldCardPicture) => images().length === 1 && images()[0].src === made.picture!.resource.toString(true)
		};
	}

	test('shows the grey face of a file card until the first picture is there, and then the picture', async () => {
		const pictures = new StandInPictures();
		const card = draw(pictures);
		assert.deepStrictEqual({ state: card.state(), words: card.words(), images: card.images().length, mark: card.mark().hidden, asked: pictures.asked.map(ask => ask.version), glyph: card.container.textContent?.includes('glyph') }, {
			state: 'face',
			words: ['World', undefined],
			images: 0,
			mark: true,
			asked: ['10-200'],
			glyph: true
		});

		const made = await picture(200);
		void pictures.asked[0].answer.complete(made);
		await until(() => card.state() === 'picture');
		assert.deepStrictEqual({ shows: card.shows(made), mark: card.mark().hidden, classes: card.container.classList.contains('basehalf-canvas-card-world') }, { shows: true, mark: true, classes: true });
	});

	test('a world with an error of its file shows the grey face with the first error\'s words, place, and line', () => {
		const pictures = new StandInPictures();
		pictures.known.set('10-200', { ok: false, failedSteps: 0, openBodies: 0, piecedBodies: 0, failedObjects: 0, interferences: 0, problem: { kind: 'file', message: 'no parameter is named "wide"', path: 'objects[0].steps[1].radius', line: 6 } });
		const card = draw(pictures);
		assert.deepStrictEqual({ state: card.state(), words: card.words(), images: card.images().length, mark: card.mark().hidden, asked: pictures.asked.length }, {
			state: 'face',
			words: ['no parameter is named "wide"', 'objects[0].steps[1].radius, line 6'],
			images: 0,
			mark: true,
			asked: 0
		});
	});

	test('a world in which a step failed shows what built, and a mark whose hover says how many steps failed', async () => {
		const pictures = new StandInPictures();
		const made = await picture(200, { ok: false, failedSteps: 2 });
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
		}, { shows: true, mark: false, hover: '2 steps failed', title: false, label: '2 steps failed' });
	});

	test('a changed file keeps its picture on the card until the new one is made, with no other face between them', async () => {
		const pictures = new StandInPictures();
		const old = await picture(200, { ok: false, failedSteps: 1 });
		pictures.known.set('10-200', old);
		const card = draw(pictures);
		await until(() => card.state() === 'picture');

		// Every state the card is in from here on.
		const states: (string | undefined)[] = [];
		const observer = new MutationObserver(() => states.push(card.state()));
		observer.observe(card.container, { attributes: true, attributeFilter: ['data-world'] });
		store.add(toDisposable(() => observer.disconnect()));

		// The file changes twice before its first new picture is made: the card keeps what it shows.
		card.face.setVersion('11-200');
		card.face.setVersion('12-200');
		card.face.setVersion('12-200');
		assert.deepStrictEqual({ asked: pictures.asked.map(ask => ask.version), shows: card.shows(old), state: card.state(), mark: card.mark().hidden }, {
			asked: ['11-200', '12-200'],
			shows: true,
			state: 'picture',
			mark: false
		});

		// The picture of the version in between comes late and is not the file's any more.
		void pictures.asked[0].answer.complete(await picture(90));
		await timeout(20);
		assert.strictEqual(card.shows(old), true);

		const made = await picture(120);
		void pictures.asked[1].answer.complete(made);
		await until(() => card.shows(made));
		await timeout(0);
		assert.deepStrictEqual({ state: card.state(), mark: card.mark().hidden, hover: card.mark().getAttribute(BASEHALF_HOVER_ATTRIBUTE), between: states.filter(state => state !== 'picture') }, {
			state: 'picture',
			mark: true,
			hover: null,
			between: []
		});

		// A file that is changed into one with an error shows the words, and no picture of what it was.
		card.face.setVersion('13-200');
		void pictures.asked[2].answer.complete({ ok: false, failedSteps: 0, openBodies: 0, piecedBodies: 0, failedObjects: 0, interferences: 0, problem: { kind: 'file', message: 'The file is not JSON.', line: 1 } });
		await until(() => card.state() === 'face');
		assert.deepStrictEqual({ words: card.words(), images: card.images().length }, { words: ['The file is not JSON.', 'Line 1'], images: 0 });
	});

	test('a changed file of a part keeps the picture on the card until the one of the world as it is now is made, and the mark counts what is not right', async () => {
		const pictures = new StandInPictures();
		const old = await picture(200);
		pictures.known.set('10-200', old);
		const card = draw(pictures);
		await until(() => card.state() === 'picture');
		const states: (string | undefined)[] = [];
		const observer = new MutationObserver(() => states.push(card.state()));
		observer.observe(card.container, { attributes: true, attributeFilter: ['data-world'] });
		store.add(toDisposable(() => observer.disconnect()));

		// The world file is as it was: the face asks for the same version again, and keeps what it shows.
		card.face.refresh();
		assert.deepStrictEqual({ asked: pictures.asked.map(ask => ask.version), shows: card.shows(old), state: card.state() }, { asked: ['10-200'], shows: true, state: 'picture' });

		// The part is now too wide and another could not be read: the new picture has the mark, which counts both.
		const made = await picture(120, { ok: false, failedObjects: 1, interferences: 1 });
		void pictures.asked[0].answer.complete(made);
		await until(() => card.shows(made));
		await timeout(0);
		assert.deepStrictEqual({ state: card.state(), mark: card.mark().hidden, hover: card.mark().getAttribute(BASEHALF_HOVER_ATTRIBUTE), between: states.filter(state => state !== 'picture') }, {
			state: 'picture',
			mark: false,
			hover: '1 object could not be built; 1 pair of objects shares space',
			between: []
		});

		// A face that is gone asks for nothing.
		card.face.dispose();
		card.face.refresh();
		assert.strictEqual(pictures.asked.length, 1);
	});

	test('a card drawn anew for a changed file shows the picture the window has of the file until the new one is made', async () => {
		const pictures = new StandInPictures();
		const old = pictures.lastKnown = await picture(200);
		const card = draw(pictures, '11-200');
		// The picture is drawn as soon as it is decoded, and the grey face is not shown before it.
		assert.deepStrictEqual({ state: card.state() === 'face', asked: pictures.asked.map(ask => ask.version) }, { state: false, asked: ['11-200'] });
		await until(() => card.state() === 'picture');
		assert.strictEqual(card.shows(old), true);

		const made = await picture(120);
		void pictures.asked[0].answer.complete(made);
		await until(() => card.shows(made));
		assert.strictEqual(card.state(), 'picture');
	});

	test('a face that is gone takes no picture', async () => {
		const pictures = new StandInPictures();
		const card = draw(pictures);
		card.face.dispose();
		void pictures.asked[0].answer.complete(await picture(200));
		await timeout(20);
		assert.deepStrictEqual({ state: card.state(), images: card.images().length }, { state: 'face', images: 0 });
	});
});
