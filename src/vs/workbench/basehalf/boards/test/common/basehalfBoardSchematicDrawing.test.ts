/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { readBaseHalfBoard } from '../../../../../platform/basehalfBoards/common/basehalfBoardReader.js';
import { IBaseHalfBoardRunnerFinding } from '../../../../../platform/basehalfBoards/common/basehalfBoardRun.js';
import { BaseHalfBoardSchematicShape, IBaseHalfBoardSchematic } from '../../../../../platform/basehalfBoards/common/basehalfBoardSchematic.js';
import { layOutBaseHalfBoardSchematic } from '../../../../../platform/basehalfBoards/common/basehalfBoardSchematicLayout.js';
import { testFootprints } from '../../../../../platform/basehalfBoards/test/common/basehalfBoardTestFootprints.js';
import { baseHalfBoardSchematicAmps, baseHalfBoardSchematicDrawing, BaseHalfBoardSchematicDrawItem, baseHalfBoardSchematicLevel, baseHalfBoardSchematicMotion, baseHalfBoardSchematicVolts, IBaseHalfBoardSchematicRunState } from '../../common/basehalfBoardSchematicDrawing.js';
import { baseHalfBoardSchematicPlaceOf, pickBaseHalfBoardSchematic } from '../../common/basehalfBoardSchematicPicking.js';
import { baseHalfBoardProblems } from '../../common/basehalfBoardViewState.js';
import { baseHalfBoardRunProblems } from '../../common/basehalfBoardRunState.js';
import { IBaseHalfBoardRunNetData, IBaseHalfBoardRunPartData } from '../../common/basehalfBoardWorkerProtocol.js';
import { TEST_BOARD_TEXT, TEST_RUN_BOARD_TEXT, testBoard } from './basehalfBoardTestData.js';

/**
 * What the schematic of a board draws at rest, with a selection, and while
 * the board runs; what a click in it meets; and where a line of the strip is
 * in it (docs/specs/schematic.md, "Pointing", "What is not right", and "A run
 * in the schematic"). The boards are the window's test boards, laid out as
 * the worker lays them out, with the footprints of the tests.
 *
 * The run board's schematic: the microcontroller U1 on the right, with PB3
 * on its left at [18, 17] wired to SW1 below it, and PB4 at [18, 24] wired
 * through R1 to the lights D1 and D2, whose anodes share the wire of LED_A
 * from [13, 24] to [5, 24], and whose cathodes have ground flags. J1 and R2,
 * which is in no net, stand above.
 */
suite('BaseHalf boards: what the schematic draws, what a click in it meets, and where a finding is in it (D194)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	function schematicOf(text: string): IBaseHalfBoardSchematic {
		const reading = readBaseHalfBoard(text, testFootprints);
		assert.deepStrictEqual(reading.errors, undefined);
		return layOutBaseHalfBoardSchematic(reading.board!);
	}
	const schematic = schematicOf(TEST_RUN_BOARD_TEXT);
	const symbol = (part: string) => schematic.symbols.find(each => each.part === part)!;

	/** How what is of a part or a net is drawn: each ink and width once, in the order they come. */
	function looks(items: readonly BaseHalfBoardSchematicDrawItem[], of: string): string[] {
		return [...new Set(items.flatMap(item => item.kind === 'shape' && item.of === of ? [`${item.ink} ${item.weight}${item.dashed ? ' dashed' : ''}${item.pulses !== undefined ? ` pulses ${item.pulses}` : ''}`] : []))];
	}
	const has = (items: readonly BaseHalfBoardSchematicDrawItem[], shapes: readonly BaseHalfBoardSchematicShape[]) => shapes.every(shape => items.some(item => item.kind === 'shape' && item.shape === shape));
	const run = (nets: Record<string, IBaseHalfBoardRunNetData>, more: { readonly parts?: Record<string, IBaseHalfBoardRunPartData>; readonly lights?: Record<string, number>; readonly pressed?: string } = {}): IBaseHalfBoardSchematicRunState => ({
		nets: new Map(Object.entries(nets)), parts: new Map(Object.entries(more.parts ?? {})), lights: new Map(Object.entries(more.lights ?? {})), ...(more.pressed ? { pressed: more.pressed } : {})
	});

	test('at rest, the symbols, the wires, and the labels are drawn in the colour of lines and the flags in their own; a switch is drawn as it is at rest', () => {
		const rest = baseHalfBoardSchematicDrawing(schematic, {});
		const button = symbol('SW1').contact!;
		assert.deepStrictEqual({
			kinds: [...new Set(rest.map(item => item.kind))],
			U1: looks(rest, 'U1'),
			LED_A: looks(rest, 'LED_A'),
			GND: looks(rest, 'GND'),
			// A button open at rest is drawn open.
			button: [button.closedAtRest, has(rest, button.open), has(rest, button.closed)],
			// R2's pins are in no net and not left open on purpose: they have no cross.
			R2: looks(rest, 'R2')
		}, {
			kinds: ['shape'],
			U1: ['line line'],
			LED_A: ['line wire'],
			GND: ['flag line'],
			button: [false, true, false],
			R2: ['line line']
		});
	});

	test('what is selected is drawn in the colour of a selection: a part\'s symbol; a net\'s wires, pins, and flags, stronger; a pin\'s stem strongest', () => {
		const part = baseHalfBoardSchematicDrawing(schematic, { selection: { part: 'U1' } });
		const net = baseHalfBoardSchematicDrawing(schematic, { selection: { net: 'LED_A' } });
		const ground = baseHalfBoardSchematicDrawing(schematic, { selection: { net: 'GND', pin: 'D1.K' } });
		const lone = baseHalfBoardSchematicDrawing(schematic, { selection: { pin: 'R2.1' } });
		assert.deepStrictEqual({
			part: [looks(part, 'U1'), looks(part, 'R1'), looks(part, 'LED_A')],
			// The wire of LED_A, and the stems of R1.2, D1.A, and D2.A, which are of its net.
			net: [looks(net, 'LED_A'), net.filter(item => item.kind === 'shape' && item.of === 'LED_A' && item.shape.kind === 'line' && item.shape.points.length === 2 && item.shape.points[0][1] !== item.shape.points[1][1]).length],
			// A flag of a ground net that is selected is drawn selected too.
			ground: looks(ground, 'GND'),
			// A pin in no net is drawn selected alone.
			lone: looks(lone, 'R2.1')
		}, {
			part: [['selected line'], ['line line'], ['line wire']],
			net: [['selected strong'], 2],
			ground: ['selected strong'],
			lone: ['selected strong']
		});
	});

	test('while the board runs, each net is drawn by its state: high wider, low, unknown dashed, and a net that switches fast in pieces of high over low; a flag keeps its colour', () => {
		const items = baseHalfBoardSchematicDrawing(schematic, {
			run: run({ '5V': { level: 'high', volts: 5 }, GND: { level: 'low', volts: 0 }, LED: { level: 'high', volts: 4.78 }, LED_A: { level: 'unknown' }, BUTTON: { high: 0.05 } })
		});
		assert.deepStrictEqual({
			LED: looks(items, 'LED'),
			LED_A: looks(items, 'LED_A'),
			// Pieces of a step: never less than a fifth high, so that both levels are seen.
			BUTTON: looks(items, 'BUTTON'),
			// The stems of the pins on ground in the colour of low, its flags in their own.
			GND: looks(items, 'GND'),
			'5V': looks(items, '5V')
		}, {
			LED: ['high strong'],
			LED_A: ['unknown wire dashed'],
			BUTTON: ['low wire', 'high strong pulses 0.2'],
			GND: ['low wire', 'flag line'],
			'5V': ['high strong', 'flag line']
		});
		// What a net's state is called beside the pointer.
		assert.deepStrictEqual([baseHalfBoardSchematicLevel({ level: 'high', volts: 4.78 }), baseHalfBoardSchematicLevel({ level: 'none' }), baseHalfBoardSchematicLevel({ high: 0.497 })], ['high', 'no level', { switching: 50 }]);
	});

	test('while the board runs, a lit light is filled at its strength, a pressed button is drawn closed, and a net\'s voltage is written in its tag', () => {
		const tagged: IBaseHalfBoardSchematic = { ...schematic, tags: [{ net: 'LED', at: [17.5, 23.6], box: [17.5, 23, 21, 23.8] }] };
		const items = baseHalfBoardSchematicDrawing(tagged, {
			run: run({ LED: { level: 'high', volts: 4.78 }, LED_A: { level: 'high', volts: 1.83 } }, { lights: { D1: 0.6 }, pressed: 'SW1' })
		});
		const button = symbol('SW1').contact!;
		assert.deepStrictEqual({
			lights: items.flatMap(item => item.kind === 'light' ? [[item.part, item.strength, item.polygon === symbol('D1').light!.polygon]] : []),
			button: [has(items, button.closed), has(items, button.open)],
			readings: items.flatMap(item => item.kind === 'reading' ? [[item.text, item.of, item.ink, item.align]] : []),
			// Lit and readings are drawn over the sheet.
			order: items.findIndex(item => item.kind === 'light') > items.findLastIndex(item => item.kind === 'shape')
		}, {
			lights: [['D1', 0.6, true]],
			button: [true, false],
			readings: [['4.78 V', 'LED', 'high', 'left']],
			order: true
		});
		// Stopped, the board is drawn as at rest again.
		assert.deepStrictEqual(baseHalfBoardSchematicDrawing(tagged, {}).filter(item => item.kind !== 'shape'), []);
	});

	test('a motor that turns has its arrow and its speed, the way it turns; a servo its angle; one at rest neither', () => {
		const motors = schematicOf(`{
			"board": 1,
			"outline": { "rect": [30, 20] },
			"parts": [
				{ "name": "J1", "footprint": "pinrow2", "at": [-10, 0], "pins": { "VCC": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VCC": 5, "GND": 0 } } },
				{ "name": "M1", "footprint": "pinrow2", "at": [0, 0], "value": "gear motor", "model": { "is": "motor" } },
				{ "name": "S1", "footprint": { "pads": [{ "pin": 1, "at": [-2.54, 0], "size": [1.5, 1.5] }, { "pin": 2, "at": [0, 0], "size": [1.5, 1.5] }, { "pin": 3, "at": [2.54, 0], "size": [1.5, 1.5] }] },
					"at": [8, 0], "value": "servo", "pins": { "SIG": 1, "VCC": 2, "GND": 3 }, "model": { "is": "servo" } }
			],
			"nets": [
				{ "name": "5V", "pins": ["J1.VCC", "M1.1", "S1.VCC"] },
				{ "name": "GND", "pins": ["J1.GND", "M1.2", "S1.GND"] }
			]
		}`);
		const motor = motors.symbols.find(each => each.part === 'M1')!;
		const draw = (parts: Record<string, IBaseHalfBoardRunPartData>) => baseHalfBoardSchematicDrawing(motors, { run: run({}, { parts }) }).filter(item => item.kind === 'turning' || item.kind === 'reading');
		const forward = draw({ M1: { amps: 0.12, rpm: 118 }, S1: { angle: 90 } });
		const back = draw({ M1: { rpm: -118 } });
		assert.deepStrictEqual({
			kinds: motors.symbols.map(each => each.is),
			forward: forward.map(item => item.kind === 'turning' ? ['turning', item.part, item.forward, item.at === motor.motor!.at] : ['reading', item.text, item.of]),
			back: back.map(item => item.kind === 'turning' ? item.forward : item.text),
			rest: [draw({ M1: { rpm: 0.01 } }), draw({})]
		}, {
			kinds: ['connector', 'DC motor', 'servo'],
			forward: [['turning', 'M1', true, true], ['reading', '118 rpm', 'M1'], ['reading', '90°', 'S1']],
			back: [false, '118 rpm'],
			rest: [[], []]
		});
		// The words of a current, a speed, and a voltage.
		assert.deepStrictEqual([baseHalfBoardSchematicAmps(0.00894), baseHalfBoardSchematicAmps(1.234), baseHalfBoardSchematicAmps(0.0000123), baseHalfBoardSchematicAmps(0), baseHalfBoardSchematicMotion({ rpm: -1230 }), baseHalfBoardSchematicMotion({ angle: 45 }), baseHalfBoardSchematicVolts(4.978)],
			['8.94 mA', '1.23 A', '12.3 µA', '0 A', '1230 rpm', '45°', '4.98 V']);
	});

	test('a display draws its panel in the room its box keeps for it while the board runs, and nothing at rest (D207)', () => {
		const screen = schematicOf(`{
			"board": 1,
			"outline": { "rect": [30, 20] },
			"parts": [
				{ "name": "J1", "footprint": "pinrow2", "at": [-10, 0], "pins": { "VCC": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VCC": 5, "GND": 0 } } },
				{ "name": "U5", "footprint": { "pads": [{ "pin": 1, "at": [-3.81, 0], "size": [1.5, 1.5] }, { "pin": 2, "at": [-1.27, 0], "size": [1.5, 1.5] }, { "pin": 3, "at": [1.27, 0], "size": [1.5, 1.5] }, { "pin": 4, "at": [3.81, 0], "size": [1.5, 1.5] }] },
					"at": [5, 0], "value": "SSD1306 128x64", "pins": { "GND": 1, "VCC": 2, "SCL": 3, "SDA": 4 }, "model": { "is": "ssd1306", "bus": "i2c", "address": 60 } }
			],
			"nets": [
				{ "name": "5V", "pins": ["J1.VCC", "U5.VCC"] },
				{ "name": "GND", "pins": ["J1.GND", "U5.GND"] }
			]
		}`);
		const panel = screen.symbols.find(each => each.part === 'U5')!.panel!;
		const shown = { rows: 64, strength: 0.8, pages: new Uint8Array(1024).fill(0x0f), version: 1 };
		const drawn = baseHalfBoardSchematicDrawing(screen, { run: { ...run({}), displays: new Map([['U5', shown]]) } }).filter(item => item.kind === 'display');
		assert.deepStrictEqual(drawn.map(item => item.kind === 'display' ? [item.part, item.shown === shown, item.corners] : []), [['U5', true, [[panel[0], panel[1]], [panel[2], panel[1]], [panel[0], panel[3]]]]]);
		assert.deepStrictEqual([baseHalfBoardSchematicDrawing(screen, { run: run({}) }).filter(item => item.kind === 'display'), baseHalfBoardSchematicDrawing(screen, {}).filter(item => item.kind === 'display')], [[], []]);
	});

	test('a click meets a pin and its net, else a label, a flag, or a wire\'s net, else a symbol\'s part, else nothing; a thin line is met a few pixels beside it', () => {
		const pick = (x: number, y: number, slack = 0.2) => pickBaseHalfBoardSchematic(schematic, [x, y], slack);
		assert.deepStrictEqual({
			pin: pick(18.5, 24),
			pinOfNoNet: pick(11, 3.5),
			wire: pick(8, 24),
			flag: pick(10, 28.7),
			body: pick(22, 22),
			button: pick(15.3, 19),
			nothing: pick(2, 30),
			beside: [pick(8, 24.15), pick(8, 24.3), pick(8, 24.3, 0.35)]
		}, {
			pin: { net: 'LED', pin: 'U1.PB4' },
			pinOfNoNet: { pin: 'R2.1' },
			wire: { net: 'LED_A' },
			flag: { net: 'GND', pin: 'D1.K' },
			body: { part: 'U1' },
			button: { part: 'SW1' },
			nothing: undefined,
			beside: [{ net: 'LED_A' }, undefined, { net: 'LED_A' }]
		});
	});

	test('a line of the strip is at its pin, on its part\'s symbol, or at the pin of the pad of its net nearest its place on the board', () => {
		// The check's line of the net C that is not connected, on the test board with its copper: at J1.SIG, the pad of C nearest its place.
		const board = testBoard();
		const checked = schematicOf(TEST_BOARD_TEXT);
		const [notConnected] = baseHalfBoardProblems(board, undefined);
		const pinOf = (of: IBaseHalfBoardSchematic, pin: string) => of.symbols.flatMap(each => each.pins).find(each => each.pin === pin)!.at;
		const middleOf = (part: string) => {
			const body = schematic.symbols.find(each => each.part === part)!.body;
			return [(body[0] + body[2]) / 2, (body[1] + body[3]) / 2];
		};
		// A run's findings: at a pin, named as the file names it or by its pad's number; at a part; and of a part the schematic does not have.
		const runBoard = testBoard({ nets: [] }, TEST_RUN_BOARD_TEXT);
		const finding = (kind: IBaseHalfBoardRunnerFinding['kind'], where: string, pins: string[]): IBaseHalfBoardRunnerFinding => ({ kind, where, at: 0.1, message: `${kind} at ${where}`, pins });
		const lines = baseHalfBoardRunProblems(runBoard, 'U1', [finding('floating', 'U1.PB3', ['U1.PB3']), finding('floating', 'U1.3', ['U1.3']), finding('no resistor', 'D2', []), finding('no resistor', 'D9', [])]);
		assert.deepStrictEqual({
			notConnected: [notConnected.nets, baseHalfBoardSchematicPlaceOf(notConnected, board, checked), pinOf(checked, 'J1.SIG')],
			run: lines.map(line => baseHalfBoardSchematicPlaceOf(line, runBoard, schematic)),
			// Without a board, a line that names a net and no pin has no place.
			noBoard: baseHalfBoardSchematicPlaceOf(notConnected, undefined, checked)
		}, {
			notConnected: [['C'], pinOf(checked, 'J1.SIG'), pinOf(checked, 'J1.SIG')],
			run: [[18, 17], [18, 17], middleOf('D2'), undefined],
			noBoard: undefined
		});
	});
});
