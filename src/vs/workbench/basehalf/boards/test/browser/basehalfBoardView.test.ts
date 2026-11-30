/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { DeferredPromise, timeout } from '../../../../../base/common/async.js';
import { VSBuffer } from '../../../../../base/common/buffer.js';
import { URI } from '../../../../../base/common/uri.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { IBaseHalfAgentSelectionBoard } from '../../../agentArea/common/basehalfAgentSelection.js';
import { BaseHalfBoardView } from '../../browser/basehalfBoardView.js';
import { BaseHalfBoardDrawItem } from '../../common/basehalfBoardDrawing.js';
import { TEST_BOARD_COPPER, TEST_BOARD_TEXT } from '../common/basehalfBoardTestData.js';
import { BOARD_RESOURCE, createBoardView } from './basehalfBoardViewHarness.js';

/** The board of the tests without the net that has no copper: every net is connected, and the check finds nothing. */
const RIGHT_BOARD = TEST_BOARD_TEXT.replace(',\n\t\t{ "name": "C", "pins": ["R2.2", "J1.SIG"] }', '');

suite('BaseHalf boards: the board view of Card Detail (D162)', () => {
	const store = ensureNoDisposablesAreLeakedInTestSuite();

	const round = (value: number) => Math.round(value * 1e4) / 1e4;
	const strong = (items: readonly BaseHalfBoardDrawItem[] | undefined) => (items ?? []).flatMap(item => item.kind === 'shape' && item.ink === 'selected' ? [item.of] : item.kind === 'place' && item.ink === 'selected' ? [`place ${item.part}`] : []);

	test('opens on the board from the top, fitted as the picture on its card, and tells agents the board', async () => {
		const { view, state, engine, painter, told, shown, root, stage } = await createBoardView(store, RIGHT_BOARD);
		await view.open(state);
		assert.deepStrictEqual({
			builds: engine.builds,
			wanted: engine.wanted.map(wanted => ({ ...wanted, schematic: typeof wanted.schematic })),
			look: painter.look && { side: painter.look.side, center: painter.look.center, scale: round(painter.look.scale) },
			size: painter.size,
			colors: painter.colors,
			told,
			shown: shown(),
			zoom: root.querySelector('[data-testid="board-zoom-value"]')?.textContent,
			sides: ['top', 'bottom'].map(side => root.querySelector(`[data-testid="board-side-${side}"]`)?.getAttribute('aria-pressed')),
			name: stage.getAttribute('aria-label'),
			lookForChecks: root.getAttribute('data-board-look'),
			tracesForChecks: root.getAttribute('data-board-traces')
		}, {
			builds: [`view:${BOARD_RESOURCE.toString()}`],
			// The view asks for the board as it was built and for its schematic, and for no picture.
			wanted: [{ board: true, schematic: 'function' }],
			// The board is 20 mm wide, and fills 0.84 of the 800 pixels.
			look: { side: 'top', center: [0, 0], scale: 33.6 },
			size: { width: 800, height: 600 },
			colors: { selected: '#ffffff', warning: '#cca700' },
			told: [{ path: 'main.board.json', board: {} }],
			shown: { state: 'built', selected: undefined, problems: [] },
			zoom: '100%',
			sides: ['true', 'false'],
			name: 'Board main.board.json',
			lookForChecks: 'top 0 0 33.6',
			// Where the traces of the top lie, the middle of the longest piece first: the trace of A, and the piece of B on the top.
			tracesForChecks: '0,0 -5.825,-1'
		});
		// The view takes the keyboard without a ring, and gives the engine its key back when it closes.
		view.focus();
		assert.strictEqual(stage.ownerDocument.activeElement, stage);
		view.dispose();
		assert.deepStrictEqual([engine.forgotten, painter.disposed, BaseHalfBoardView.withKeyboard], [[`view:${BOARD_RESOURCE.toString()}`], true, undefined]);
	});

	test('a click selects a part, a pad with its net, or a net, and draws it stronger; a click on nothing and Escape select the board', async () => {
		const { view, state, painter, told: all, shown, click, key, root, interactions } = await createBoardView(store, RIGHT_BOARD);
		await view.open(state);
		// What agents were told last, with the point as the record writes it: to a thousandth of a millimetre.
		const last = () => {
			const told = all.at(-1) as IBaseHalfAgentSelectionBoard;
			return { path: told.path, board: { ...told.board, ...(told.board.point ? { point: told.board.point.map(value => Math.round(value * 1000) / 1000) } : {}) } };
		};

		// R1, between its pads.
		click(-5, 0.3);
		// What is selected shows at once; it is drawn stronger with the next frame.
		const part = { shown: shown().selected, told: last() };
		await timeout(30);
		assert.deepStrictEqual([part.shown, part.told, strong(painter.draws.at(-1)?.items)], [['R1', '10k', '0603'], { path: 'main.board.json', board: { part: 'R1', point: [-5, 0.3] } }, ['place R1']]);

		// The pad R1.1 of the net B: every pad and all the copper of B is drawn stronger.
		click(-5.825, 0.3);
		await timeout(30);
		assert.deepStrictEqual([shown().selected, last(), strong(painter.draws.at(-1)?.items), root.getAttribute('data-board-strong-pads')], [
			['B', 'R1.1'],
			{ path: 'main.board.json', board: { net: 'B', pin: 'R1.1', point: [-5.825, 0.3] } },
			['trace', 'trace', 'trace', 'trace', 'via', 'pad', 'pad'],
			'2'
		]);

		// The trace of A.
		click(0, 0);
		await timeout(30);
		assert.deepStrictEqual([shown().selected, last(), strong(painter.draws.at(-1)?.items)], [['A'], { path: 'main.board.json', board: { net: 'A', point: [0, 0] } }, ['trace', 'pad', 'pad']]);

		// Nothing: the board.
		click(7, -3);
		await timeout(30);
		assert.deepStrictEqual([shown().selected, last(), strong(painter.draws.at(-1)?.items)], [undefined, { path: 'main.board.json', board: {} }, []]);

		// Escape clears a selection, and with none it is left to Card Detail, which closes.
		click(0, 0);
		const cleared = key('Escape');
		const passed = key('Escape');
		assert.deepStrictEqual([cleared.defaultPrevented, passed.defaultPrevented, shown().selected, last()], [true, false, undefined, { path: 'main.board.json', board: {} }]);
		// Each click counts as work on the canvas.
		assert.strictEqual(interactions(), 5);
	});

	test('Bottom shows the board turned over with x to the right; the controls, a drag, and the arrow keys move and zoom it', async () => {
		const { view, state, painter, pointer, click, key, root, shown, told } = await createBoardView(store, RIGHT_BOARD);
		await view.open(state);
		const press = (selector: string) => root.querySelector<HTMLButtonElement>(selector)!.click();

		press('[data-testid="board-side-bottom"]');
		await timeout(30);
		assert.deepStrictEqual({
			look: painter.look && [painter.look.side, painter.look.center, round(painter.look.scale)],
			sides: ['top', 'bottom'].map(side => root.querySelector(`[data-testid="board-side-${side}"]`)?.getAttribute('aria-pressed')),
			attribute: root.getAttribute('data-board-side'),
			traces: root.getAttribute('data-board-traces')
		}, { look: ['bottom', [0, 0], 33.6], sides: ['false', 'true'], attribute: 'bottom', traces: '-2.5,-4.4 -5.825,-3.2 0.825,-3.7' });
		// From the bottom the part of the bottom is met where it is drawn: below the middle of the view is y greater than 0 now.
		pointer('pointerdown', 400, 300 - 3 * 33.6);
		pointer('pointerup', 400, 300 - 3 * 33.6);
		assert.deepStrictEqual([shown().selected, (told.at(-1) as IBaseHalfAgentSelectionBoard).board.part], [['C1', '100nF', '0603'], 'C1']);
		// And x is to the right as from the top: R2, at x = 5, is right of the middle.
		click(5, 0.3);
		assert.deepStrictEqual(shown().selected, ['R2', '0603']);
		press('[data-testid="board-side-top"]');

		// Zoom In and Zoom Out are a quarter each, about the middle; Fit goes back.
		press('.basehalf-board-view-zoom-in');
		press('.basehalf-board-view-zoom-in');
		assert.deepStrictEqual([round(view.look!.scale), view.look!.center, root.querySelector('[data-testid="board-zoom-value"]')?.textContent], [52.5, [0, 0], '156%']);
		press('.basehalf-board-view-zoom-out');
		assert.strictEqual(round(view.look!.scale), 42);

		// A drag with the right button moves the board; one with the main button moves nothing and selects nothing.
		click(7, -3);
		pointer('pointerdown', 100, 100, { button: 2 });
		pointer('pointermove', 142, 121, { button: 2 });
		pointer('pointerup', 142, 121, { button: 2 });
		assert.deepStrictEqual(view.look!.center.map(round), [-1, 0.5]);
		pointer('pointerdown', 400, 300);
		pointer('pointermove', 450, 340);
		pointer('pointerup', 450, 340);
		assert.deepStrictEqual([view.look!.center.map(round), shown().selected], [[-1, 0.5], undefined]);

		// An arrow key moves the board by 40 pixels, so that what lies the key's way comes into view.
		key('ArrowRight');
		key('ArrowUp');
		assert.deepStrictEqual(view.look!.center.map(value => Math.round(value * 1000) / 1000), [-0.048, 1.452]);
		press('[data-testid="board-fit"]');
		assert.deepStrictEqual([round(view.look!.scale), view.look!.center, root.querySelector('[data-testid="board-zoom-value"]')?.textContent], [33.6, [0, 0], '100%']);
		// The keys that zoom reach the view through its commands.
		view.zoomBy(1);
		assert.strictEqual(round(view.look!.scale), 42);
	});

	test('a change of the file builds again and keeps the place, the zoom, the side, and by its name what is selected', async () => {
		const { view, state, engine, painter, told, shown, write, until, click, root } = await createBoardView(store, RIGHT_BOARD);
		await view.open(state);
		root.querySelector<HTMLButtonElement>('[data-testid="board-side-bottom"]')!.click();
		view.zoomBy(2);
		click(-5, 0.3);
		const look = view.look;
		const before = told.length;

		// An agent moves R1 by a millimetre: the part stays selected, and the look is as it was.
		await write(RIGHT_BOARD.replace('"at": [-5, 0], "value": "10k"', '"at": [-5, 1], "value": "12k"'));
		await until(() => engine.builds.length === 2, 'the changed board');
		await until(() => root.getAttribute('data-board-builds') === '2', 'the changed board drawn');
		assert.deepStrictEqual({
			look: view.look === look,
			drawn: painter.look === look,
			selected: shown().selected,
			// The selection is the same part: agents are told nothing new.
			told: told.length - before,
			moved: view.board?.layout.parts[0].at
		}, { look: true, drawn: true, selected: ['R1', '12k', '0603'], told: 0, moved: [-5, 1] });

		// The file is written again with what it holds. It is another version of the file, so the view asks the engine,
		// which keeps what it built of a text; what the view shows, selects, and tells agents stays as it is.
		await write(RIGHT_BOARD.replace('"at": [-5, 0], "value": "10k"', '"at": [-5, 1], "value": "12k"'));
		await until(() => root.getAttribute('data-board-builds') === '3', 'the board of the same text');
		assert.deepStrictEqual([engine.texts[2] === engine.texts[1], view.look === look, shown().selected, told.length - before], [true, true, ['R1', '12k', '0603'], 0]);

		// The part is renamed: nothing is selected any more, and agents see the board.
		await write(RIGHT_BOARD.replace('"name": "R1"', '"name": "R9"').replaceAll('"R1.', '"R9.'));
		await until(() => view.board?.layout.parts[0].name === 'R9', 'the renamed part');
		assert.deepStrictEqual([shown().selected, told.at(-1), view.look === look], [undefined, { path: 'main.board.json', board: {} }, true]);
	});

	test('a board is built with the files it shares sizes with, and a change of one of them, its going, and its appearing build again and keep the look', async () => {
		const SIZES = BOARD_RESOURCE.with({ path: '/device/sizes.world.json' });
		const sizes = (width: number) => `{ "world": 1, "parameters": { "board_w": ${width} }, "objects": [] }`;
		const sized = RIGHT_BOARD.replace('"board": 1,', '"board": 1,\n\t"shared": ["sizes.world.json"],').replace('"rect": [20, 10]', '"rect": ["board_w", 10]');
		const { view, state, engine, shown, until, root, fileService, click } = await createBoardView(store, sized);
		await fileService.writeFile(SIZES, VSBuffer.fromString(sizes(20)));
		await view.open(state);
		/** How wide the board that is shown is, from its outline. */
		const width = () => {
			const xs = view.board!.layout.outline.map(point => point[0]);
			return round(Math.max(...xs) - Math.min(...xs));
		};
		assert.deepStrictEqual({
			state: shown().state, width: width(),
			// The engine is given the texts of the shared files with the board's, named from the board's folder.
			given: [engine.wanted[0].shared?.path, [...engine.wanted[0].shared?.texts ?? []]]
		}, { state: 'built', width: 20, given: ['main.board.json', [['sizes.world.json', sizes(20)]]] });
		click(-5, 0.3);
		view.zoomBy(1);
		const look = view.look;

		// The size is changed in the one file: the board file is as it was, and the board is built again, wider, with what was selected.
		await fileService.writeFile(SIZES, VSBuffer.fromString(sizes(24)));
		await until(() => root.getAttribute('data-board-builds') === '2', 'the board of the changed size');
		assert.deepStrictEqual({ width: width(), look: view.look === look, selected: shown().selected, texts: engine.texts[1] === engine.texts[0] }, { width: 24, look: true, selected: ['R1', '10k', '0603'], texts: true });

		// The file of sizes is written again with what it holds: it is another version of it, and what is shown stays.
		await fileService.writeFile(SIZES, VSBuffer.fromString(sizes(24)));
		await until(() => engine.builds.length === 3, 'the board asked again');
		assert.deepStrictEqual([width(), view.look === look], [24, true]);

		// The file of sizes goes: the board is refused at the place that names it, in the reader's words.
		await fileService.del(SIZES);
		await until(() => shown().state === 'fileErrors', 'the board without its sizes');
		assert.strictEqual([...root.querySelectorAll('.basehalf-board-view-file-errors li')][0]?.textContent?.includes('"sizes.world.json" is not there or cannot be read.'), true);

		// It appears again, with another size: the board is built, seen from where it was.
		await fileService.writeFile(SIZES, VSBuffer.fromString(sizes(30)));
		await until(() => shown().state === 'built', 'the board with its sizes back');
		assert.deepStrictEqual({ width: width(), look: view.look === look }, { width: 30, look: true });
	});

	test('a board is built with the footprint files its parts name, and a change of one builds it again with the file\'s new pads and keeps the look (D166)', async () => {
		const FOOTPRINT = BOARD_RESOURCE.with({ path: '/device/parts/pad.kicad_mod' });
		const footprint = (x: number) => `(footprint "pad"\n\t(layer "F.Cu")\n\t(pad "1" smd rect (at ${x} 0) (size 1 1) (layers "F.Cu" "F.Paste" "F.Mask"))\n\t(pad "2" smd rect (at ${-x} 0) (size 1 1) (layers "F.Cu" "F.Paste" "F.Mask"))\n)\n`;
		const text = RIGHT_BOARD.replace(/("name": "R1", "footprint": )"0603"/, '$1"parts/pad.kicad_mod"');
		assert.notStrictEqual(text, RIGHT_BOARD);
		const { view, state, engine, shown, until, root, fileService } = await createBoardView(store, text);
		await fileService.writeFile(FOOTPRINT, VSBuffer.fromString(footprint(1)));
		await view.open(state);
		const padsOfR1 = () => view.board!.layout.pads.filter(pad => pad.part === 'R1').map(pad => pad.at[0] - view.board!.layout.parts[0].at[0]);
		assert.deepStrictEqual({ state: shown().state, given: [...engine.wanted[0].shared?.texts.keys() ?? []], pads: padsOfR1() }, { state: 'built', given: ['parts/pad.kicad_mod'], pads: [1, -1] });
		view.zoomBy(1);
		const look = view.look;

		// The footprint file changes: the board file is as it was, and the board is built again with the file's pads, seen from where it was.
		await fileService.writeFile(FOOTPRINT, VSBuffer.fromString(footprint(1.5)));
		await until(() => root.getAttribute('data-board-builds') === '2', 'the board of the changed footprint');
		assert.deepStrictEqual({ pads: padsOfR1(), look: view.look === look, texts: engine.texts[1] === engine.texts[0] }, { pads: [1.5, -1.5], look: true, texts: true });

		// The footprint file goes: the part is refused in the reader's words.
		await fileService.del(FOOTPRINT);
		await until(() => shown().state === 'fileErrors', 'the board without its footprint file');
		assert.strictEqual([...root.querySelectorAll('.basehalf-board-view-file-errors li')][0]?.textContent?.includes('The footprint file "parts/pad.kicad_mod" is not there or cannot be read.'), true);
	});

	test('a board that is not right lists each finding in the strip; a click on a line rings its place on its side, and moves the view only when the place is outside it', async () => {
		const { view, state, engine, painter, shown, root, write, until, key } = await createBoardView(store, TEST_BOARD_TEXT);
		// The net C gets a trace of the top that crosses the trace of A.
		engine.copper = { nets: [...TEST_BOARD_COPPER.nets, { net: 'C', traces: [{ side: 'top', width: 0.2, points: [[2, -1], [2, 1]] }], vias: [] }] };
		engine.routing = 'The router found no path for the net "C"; the other nets were drawn without it.';
		await view.open(state);
		const lines = () => [...root.querySelectorAll<HTMLElement>('.basehalf-board-view-problem')];
		const marks = () => painter.draws.at(-1)!.items.flatMap(item => item.kind === 'mark' || item.kind === 'ring' ? [[item.kind, ...item.at]] : []);
		assert.deepStrictEqual({ problems: shown().problems, buttons: lines().map(line => line.tagName), marks: marks(), ring: root.getAttribute('data-board-ring') }, {
			problems: [
				'The router found no path for the net "C"; the other nets were drawn without it.',
				'The net "C" is in 2 pieces that no copper joins: R2.2 | J1.SIG.',
				'A trace of the net "A" touches a trace of the net "C" on the top.'
			],
			// Why the copper was not drawn to the end has no place to show.
			buttons: ['DIV', 'BUTTON', 'BUTTON'],
			// While the board is not right, the places of all findings carry a mark.
			marks: [['mark', -1.27, 3], ['mark', 2, 0]],
			ring: null
		});

		// The place is in the view: the ring is drawn, and the view stays.
		const look = view.look;
		lines()[2].click();
		await timeout(30);
		assert.deepStrictEqual({ marks: marks(), ring: root.getAttribute('data-board-ring'), stayed: view.look === look, pressed: lines().map(line => line.getAttribute('aria-pressed')) }, {
			marks: [['mark', -1.27, 3], ['mark', 2, 0], ['ring', 2, 0]], ring: '2 0', stayed: true, pressed: [null, 'false', 'true']
		});

		// From the bottom, a finding of the top turns the view to the top; zoomed in far from it, the view moves there.
		root.querySelector<HTMLButtonElement>('[data-testid="board-side-bottom"]')!.click();
		view.zoomBy(8);
		view.select(undefined);
		await timeout(30);
		assert.strictEqual(root.getAttribute('data-board-ring'), null);
		lines()[2].click();
		await timeout(30);
		assert.deepStrictEqual([view.look!.side, view.look!.center, round(view.look!.scale), root.getAttribute('data-board-ring')], ['top', [2, 0], round(33.6 * Math.pow(1.25, 8)), '2 0']);

		// Escape takes the ring away; the board put right has no strip, no mark, and no ring.
		key('Escape');
		assert.strictEqual(view.ring, undefined);
		lines()[1].click();
		engine.copper = TEST_BOARD_COPPER;
		engine.routing = undefined;
		await write(RIGHT_BOARD);
		await until(() => shown().problems.length === 0, 'the board put right');
		await timeout(30);
		assert.deepStrictEqual([marks(), view.ring, root.getAttribute('data-board-ring')], [[], undefined, null]);
	});

	test('an error of the file takes the place of the view with its place and line, and the look is kept for the file put right', async () => {
		const { view, state, engine, shown, root, write, until, click, told } = await createBoardView(store, RIGHT_BOARD);
		await view.open(state);
		view.zoomBy(1);
		click(-5, 0.3);
		const look = view.look;

		await write(RIGHT_BOARD.replace('"footprint": "0603", "at": [5, 0]', '"footprint": "sot999x", "at": [5, 0]'));
		await until(() => shown().state === 'fileErrors', 'the error of the file');
		const hidden = (selector: string) => root.querySelector(selector)!.classList.contains('hidden');
		assert.deepStrictEqual({
			heading: root.querySelector('.basehalf-board-view-file-errors-heading')?.textContent,
			errors: [...root.querySelectorAll('.basehalf-board-view-file-errors-list > li')].map(item => [...item.children].map(part => part.textContent)),
			stage: hidden('.basehalf-board-view-stage'),
			controls: hidden('.basehalf-board-view-controls'),
			selected: shown().selected,
			told: told.at(-1)
		}, {
			heading: 'This board is not built: its file has an error.',
			errors: [['parts[1].footprint, line 7', 'The library of footprints reads no footprint named "sot999x".']],
			stage: true,
			controls: true,
			selected: undefined,
			told: { path: 'main.board.json', board: {} }
		});

		await write(RIGHT_BOARD);
		await until(() => shown().state === 'built', 'the board again');
		assert.deepStrictEqual([view.look === look, hidden('.basehalf-board-view-stage'), hidden('.basehalf-board-view-file-errors'), engine.builds.length], [true, false, true, 3]);

		// A file that is gone says so in one line.
		const { view: other, state: otherState, shown: otherShown, root: otherRoot } = await createBoardView(store, RIGHT_BOARD);
		await other.open({ ...otherState, resource: URI.from({ scheme: BOARD_RESOURCE.scheme, path: '/device/gone.board.json' }) });
		assert.deepStrictEqual([otherShown().state, /^This board file can't be read: /.test(otherRoot.querySelector('.basehalf-board-view-notice')?.textContent ?? '')], ['missing', true]);
	});

	test('when the engine fails the strip says so, what was built stays in view, and the next change of the file is built', async () => {
		const { view, state, engine, painter, shown, write, until } = await createBoardView(store, RIGHT_BOARD);
		await view.open(state);
		const drawn = painter.draws.length;
		engine.failure = 'The router gave up.';
		await write(RIGHT_BOARD.replace('"at": [5, 0] }', '"at": [5, 0], "value": "1k" }'));
		await until(() => shown().problems.length === 1, 'the failure');
		assert.deepStrictEqual([shown(), view.board?.parts[1].value, painter.draws.length >= drawn], [{ state: 'built', selected: undefined, problems: ['The engine failed: The router gave up.'] }, undefined, true]);
		engine.failure = undefined;
		await write(RIGHT_BOARD.replace('"at": [5, 0] }', '"at": [5, 0], "value": "2k" }'));
		await until(() => view.board?.parts[1].value === '2k', 'the next build');
		assert.deepStrictEqual(shown().problems, []);

		// An engine that fails for the first build of a file has nothing to show but the line.
		const { view: other, state: otherState, engine: otherEngine, shown: otherShown } = await createBoardView(store, RIGHT_BOARD);
		otherEngine.failure = 'The engine did not start: its bundle is missing.';
		await other.open(otherState);
		assert.deepStrictEqual(otherShown(), { state: 'failed', selected: undefined, problems: ['The engine failed: The engine did not start: its bundle is missing.'] });
	});

	test('when the engine fails after an error of the file took the place of the view, the failure is shown and not the errors of the version before', async () => {
		const { view, state, engine, shown, root, write, until } = await createBoardView(store, RIGHT_BOARD);
		await view.open(state);
		const hidden = (selector: string) => root.querySelector(selector)!.classList.contains('hidden');
		await write(RIGHT_BOARD.replace('"footprint": "0603", "at": [5, 0]', '"footprint": "sot999x", "at": [5, 0]'));
		await until(() => shown().state === 'fileErrors', 'the error of the file');
		assert.deepStrictEqual([hidden('.basehalf-board-view-file-errors'), view.board], [false, undefined]);

		// The next version of the file is right, and the engine fails at it.
		engine.failure = 'The router gave up.';
		await write(RIGHT_BOARD.replace('"at": [5, 0] }', '"at": [5, 0], "value": "1k" }'));
		await until(() => shown().problems.length === 1, 'the failure');
		assert.deepStrictEqual({ shown: shown(), errors: hidden('.basehalf-board-view-file-errors'), notice: hidden('.basehalf-board-view-notice'), stage: hidden('.basehalf-board-view-stage') },
			{ shown: { state: 'failed', selected: undefined, problems: ['The engine failed: The router gave up.'] }, errors: true, notice: true, stage: true });

		// The same after a file that could not be read; and the next change of the file is built.
		const { view: other, state: otherState, engine: otherEngine, shown: otherShown, root: otherRoot, fileService, until: otherUntil } = await createBoardView(store, RIGHT_BOARD);
		const gone = URI.from({ scheme: BOARD_RESOURCE.scheme, path: '/device/later.board.json' });
		await other.open({ ...otherState, resource: gone });
		assert.strictEqual(otherShown().state, 'missing');
		otherEngine.failure = 'The router gave up.';
		await fileService.writeFile(gone, VSBuffer.fromString(RIGHT_BOARD));
		await otherUntil(() => otherShown().state === 'failed', 'the failure');
		assert.deepStrictEqual([otherShown().problems, otherRoot.querySelector('.basehalf-board-view-notice')!.classList.contains('hidden')], [['The engine failed: The router gave up.'], true]);
		otherEngine.failure = undefined;
		await fileService.writeFile(gone, VSBuffer.fromString(RIGHT_BOARD.replace('"at": [5, 0] }', '"at": [5, 0], "value": "2k" }')));
		await otherUntil(() => otherShown().state === 'built', 'the next build');
		assert.deepStrictEqual([otherShown().problems, other.board?.parts[1].value], [[], '2k']);
	});

	test('the first build shows the card\'s picture where the board will be, and after a second of work the view says that it is drawing the copper', async () => {
		// The card's picture is 960 by 720 of a board that is 20 by 10: its board is 806.4 points wide.
		const picture = { resource: URI.file('/application/cache/CachedBoardPictures/main.webp').with({ query: 'basehalfBoardPicture=1' }), width: 960, height: 720, frame: [20, 10] as const };
		const { view, state, engine, root, stage, shown, until } = await createBoardView(store, RIGHT_BOARD, { picture, ok: true, unconnected: 0, findings: 0 });
		engine.hold = new DeferredPromise<void>();
		const working = root.querySelector('.basehalf-board-view-working')!;
		// Card Detail does not wait for the copper: the view answers after half a second, with the picture in place.
		const started = Date.now();
		await view.open(state);
		const first = stage.querySelector<HTMLImageElement>('img.basehalf-board-view-first-picture');
		assert.deepStrictEqual({
			waited: Date.now() - started >= 450 && Date.now() - started < 950,
			state: shown().state,
			// In a view of 800 by 600 the fitted board is 672 pixels wide: the picture is shown at 800 by 600, so that its board is as wide.
			picture: first && [first.style.width, first.style.height, first.src.includes('basehalfBoardPicture=1')],
			working: working.classList.contains('hidden')
		}, { waited: true, state: 'building', picture: ['800px', '600px', true], working: true });
		await until(() => !working.classList.contains('hidden'), 'that it is drawing the copper');
		assert.deepStrictEqual([Date.now() - started >= 950, working.textContent], [true, 'Drawing the copper']);

		void engine.hold.complete();
		await until(() => shown().state === 'built', 'the board');
		assert.deepStrictEqual([stage.querySelector('img.basehalf-board-view-first-picture'), working.classList.contains('hidden')], [null, true]);
	});
});
