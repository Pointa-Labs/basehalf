/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { timeout } from '../../../../../base/common/async.js';
import { VSBuffer } from '../../../../../base/common/buffer.js';
import { URI } from '../../../../../base/common/uri.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { IBaseHalfAgentSelectionBoard } from '../../../agentArea/common/basehalfAgentSelection.js';
import { BaseHalfBoardSchematicDrawItem } from '../../common/basehalfBoardSchematicDrawing.js';
import { TEST_BOARD_TEXT, TEST_RUN_BOARD_TEXT } from '../common/basehalfBoardTestData.js';
import { BOARD_RESOURCE, createBoardView } from './basehalfBoardViewHarness.js';

/** The firmware file the run board of the tests names, from its folder, as a compiler writes it. */
const FIRMWARE = URI.from({ scheme: BOARD_RESOURCE.scheme, path: '/device/build/main.hex' });
const HEX = ':020000000C945E\n:00000001FF\n';

/**
 * The schematic of a board in Card Detail beside its board view
 * (docs/specs/schematic.md, "The projection", "Pointing", "What is not
 * right", and "A run in the schematic"), with the engine replaced: both
 * views show one session of the file, as Card Detail's Board and Schematic
 * do.
 *
 * The run board's schematic: the microcontroller U1 on the right, with PB3
 * at [18, 17] wired to SW1, whose body reaches from [15, 17.85] to
 * [17, 20.15]; PB4 at [18, 24] wired through R1, from [14, 23.6] to
 * [16, 24.4], to the lights D1 and D2, whose anodes share the wire of LED_A
 * on y = 24.
 */
suite('BaseHalf boards: the schematic of a board in Card Detail (D194)', () => {
	const store = ensureNoDisposablesAreLeakedInTestSuite();

	/** The board view and the schematic of the run board, its firmware beside it; the copper joins every net unless `joined` is false. */
	async function createBoth(text = TEST_RUN_BOARD_TEXT, joined = true) {
		const created = await createBoardView(store, text);
		created.engine.joined = joined;
		await created.fileService.writeFile(FIRMWARE, VSBuffer.fromString(HEX));
		// The file service tells of a write a moment later: the views open after it told, so that a run does not take it for a change.
		await new Promise<void>(resolve => {
			const listener = created.fileService.onDidFilesChange(event => {
				if (event.contains(FIRMWARE)) {
					listener.dispose();
					resolve();
				}
			});
		});
		await created.view.open(created.state);
		const schematic = await created.openSchematic();
		/** What agents were told last. */
		const told = () => (created.told.at(-1) as IBaseHalfAgentSelectionBoard).board;
		/** What the schematic draws in the colour of a selection: the parts and the nets of its shapes. */
		const schematicSelected = () => [...new Set(schematic.painter.items.flatMap(item => item.kind === 'shape' && item.ink === 'selected' ? [item.of] : []))];
		const words = () => [...schematic.root.querySelectorAll('.basehalf-board-view-selected > span')].map(element => element.textContent);
		return { ...created, schematic, told, schematicSelected, words };
	}

	test('opens on the schematic laid out from the board, fitted; a click selects a part, a pin with its net, or a net, which the board view shows selected too, and agents are told it was the schematic', async () => {
		const { view, schematic, told, schematicSelected, words, click, engine } = await createBoth();
		assert.deepStrictEqual({
			// One build for both views: the schematic came with the board.
			builds: engine.builds.length,
			state: [schematic.root.getAttribute('data-board-state'), schematic.root.getAttribute('data-schematic-symbols')],
			fitted: schematic.painter.look !== undefined && schematic.painter.items.length > 0,
			name: schematic.stage.getAttribute('aria-label'),
			// The schematic has no sides: its controls are Zoom, Fit, and Run.
			sides: schematic.root.querySelector('[data-testid="board-side-top"]')?.classList.contains('hidden'),
			told: told()
		}, { builds: 1, state: ['built', '7'], fitted: true, name: 'Schematic main.board.json', sides: true, told: { view: 'schematic' } });

		// The pin PB4 of U1, on its stem: the pin and its net, without a point.
		schematic.click(18.5, 24);
		await timeout(30);
		assert.deepStrictEqual([told(), words(), view.selection, schematicSelected(), view.root.getAttribute('data-board-strong-pads')], [
			{ net: 'LED', pin: 'U1.PB4', view: 'schematic' }, ['LED', 'U1.PB4'], { net: 'LED', pin: 'U1.PB4' },
			// The net's wire and the stems of its pins; on the board, the net's two pads.
			['LED'], '2'
		]);
		// The wire of LED_A: the net. R1's body: the part.
		schematic.click(9, 24);
		assert.deepStrictEqual(told(), { net: 'LED_A', view: 'schematic' });
		schematic.click(15, 24.2);
		await timeout(30);
		assert.deepStrictEqual([told(), words(), schematicSelected()], [{ part: 'R1', view: 'schematic' }, ['R1', '0603'], ['R1']]);

		// A click in the board view, on D1, is drawn selected in the schematic.
		click(11, 6);
		await timeout(30);
		assert.deepStrictEqual([told().part, told().view, schematicSelected(), words()], ['D1', undefined, ['D1'], ['D1', '0603']]);
		// Escape clears it in both, and a click on nothing selects the board.
		schematic.stage.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
		await timeout(30);
		assert.deepStrictEqual([view.selection, schematicSelected(), told()], [undefined, [], { view: 'schematic' }]);
		schematic.click(15, 24.2);
		schematic.click(2, 33);
		assert.deepStrictEqual([view.selection, told()], [undefined, { view: 'schematic' }]);
	});

	test('the strip of the schematic has the board view\'s lines, each marked at its place in the schematic; a click on a line rings its place in both views', async () => {
		const { view, schematic, root } = await createBoth(TEST_BOARD_TEXT, false);
		const lines = () => [...schematic.root.querySelectorAll<HTMLElement>('.basehalf-board-view-problem')];
		const drawn = (kind: 'mark' | 'ring') => schematic.painter.items.filter((item): item is Extract<BaseHalfBoardSchematicDrawItem, { kind: typeof kind }> => item.kind === kind).map(item => item.at);
		const pin = schematic.view.schematic!.symbols.flatMap(symbol => symbol.pins).find(each => each.pin === 'J1.SIG')!.at;
		assert.deepStrictEqual([lines().map(line => line.textContent), drawn('mark'), drawn('ring')], [['The net "C" is in 2 pieces that no copper joins: R2.2 | J1.SIG.'], [pin], []]);
		lines()[0].click();
		await timeout(30);
		assert.deepStrictEqual([drawn('ring'), schematic.root.getAttribute('data-schematic-ring'), root.getAttribute('data-board-ring'), view.ring?.id], [[pin], `${pin[0]} ${pin[1]}`, '-1.27 3', 'connected|C|J1|']);
	});

	test('Run in the schematic runs the board once for both views: its nets are drawn by their states, its lights lit, a button pressed with the pointer, and the pointer reads a part\'s current; switching views keeps the run, and hiding both stops it', async () => {
		const { view, schematic, engine, until } = await createBoth();
		const control = schematic.root.querySelector<HTMLButtonElement>('[data-testid="board-run"]')!;
		control.click();
		await until(() => engine.runs.length === 1, 'the run');
		const run = engine.runs[0];
		run.started();
		run.frame(0.3, {
			lights: { D1: 1 },
			nets: { '5V': { level: 'high', volts: 5 }, GND: { level: 'low', volts: 0 }, LED: { level: 'high', volts: 4.78 }, LED_A: { level: 'high', volts: 1.83 }, BUTTON: { high: 0.5 } },
			parts: { R1: { amps: 0.00894 }, D1: { amps: 0.00447 }, D2: { amps: 0.00447 } }
		});
		await timeout(30);
		const looks = (of: string) => [...new Set(schematic.painter.items.flatMap(item => item.kind === 'shape' && item.of === of ? [`${item.ink} ${item.weight}${item.pulses !== undefined ? ' pulses' : ''}`] : []))];
		assert.deepStrictEqual({
			runs: [engine.runs.length, schematic.root.getAttribute('data-board-run'), view.root.getAttribute('data-board-run'), control.textContent],
			lit: schematic.painter.items.flatMap(item => item.kind === 'light' ? [`${item.part} ${item.strength}`] : []),
			nets: [looks('LED'), looks('GND'), looks('BUTTON')],
			states: schematic.root.getAttribute('data-schematic-states')
		}, {
			runs: [1, 'running', 'running', 'Stop'],
			lit: ['D1 1'],
			nets: [['high strong'], ['low wire', 'flag line'], ['low wire', 'high strong pulses']],
			states: '5'
		});

		// Over R1, the pointer reads its current; over the wire of LED_A, its level and its voltage.
		const reading = schematic.root.querySelector<HTMLElement>('.basehalf-board-schematic-reading')!;
		schematic.pointer('pointermove', 15, 24.2);
		const overPart = [reading.classList.contains('hidden'), reading.textContent];
		schematic.pointer('pointermove', 9, 24);
		assert.deepStrictEqual([overPart, reading.textContent, schematic.stage.classList.contains('over-button')], [[false, 'R1: 8.94 mA'], 'LED_A: high, 1.83 V', false]);

		// Down on SW1: pressed, drawn closed, and nothing selected; up: let go.
		const contact = schematic.view.schematic!.symbols.find(symbol => symbol.part === 'SW1')!.contact!;
		const drawnClosed = () => contact.closed.every(shape => schematic.painter.items.some(item => item.kind === 'shape' && item.shape === shape));
		schematic.pointer('pointermove', 16, 19);
		schematic.pointer('pointerdown', 16, 19);
		await timeout(30);
		const down = [run.presses.slice(), schematic.root.getAttribute('data-board-pressed'), drawnClosed(), schematic.stage.classList.contains('over-button')];
		schematic.pointer('pointerup', 16, 19);
		await timeout(30);
		assert.deepStrictEqual([down, run.presses, drawnClosed(), view.selection], [[['SW1 down'], 'SW1', true, true], ['SW1 down', 'SW1 up'], false, undefined]);

		// Card Detail switches to Board: the schematic is hidden as the board view is shown, and the run goes on.
		schematic.view.setVisible(false);
		view.setVisible(true);
		await timeout(10);
		assert.deepStrictEqual([run.disposed, view.root.getAttribute('data-board-run')], [false, 'running']);
		// And to Source: both are hidden, and the board stops. Shown again, the schematic is drawn as at rest.
		view.setVisible(false);
		await timeout(10);
		const stopped = [run.disposed, schematic.root.getAttribute('data-board-run'), control.textContent];
		schematic.view.setVisible(true);
		await timeout(30);
		assert.deepStrictEqual([stopped, schematic.painter.items.some(item => item.kind === 'light' || item.kind === 'reading'), looks('LED'), engine.runs.length], [[true, 'off', 'Run'], false, ['line wire'], 1]);
	});
});
