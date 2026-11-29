/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { timeout } from '../../../../../base/common/async.js';
import { VSBuffer } from '../../../../../base/common/buffer.js';
import { DisposableStore } from '../../../../../base/common/lifecycle.js';
import { URI } from '../../../../../base/common/uri.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { IBaseHalfBoardRunnerFinding } from '../../../../../platform/basehalfBoards/common/basehalfBoardRun.js';
import { BASEHALF_BOARD_LIGHT_BEHIND, BaseHalfBoardDrawItem } from '../../common/basehalfBoardDrawing.js';
import { TEST_BOARD_TEXT, TEST_BOTH_BOARD_TEXT, TEST_LOGIC_BOARD_TEXT, TEST_RUN_BOARD_TEXT } from '../common/basehalfBoardTestData.js';
import { BOARD_RESOURCE, createBoardView } from './basehalfBoardViewHarness.js';

/** The firmware file the board of the tests names, from its folder. */
const FIRMWARE = URI.from({ scheme: BOARD_RESOURCE.scheme, path: '/device/build/main.hex' });
/** Two firmware files as a compiler writes them, of two bytes each, and one that was cut. */
const HEX = ':020000000C945E\n:00000001FF\n';
const OTHER_HEX = ':02000000AABB99\n:00000001FF\n';
const CUT_HEX = ':020000000C945E\n';
/** The netlist files the boards of the tests with logic name, from their folder. */
const COUNTER = 'logic/counter.json';
const DIVIDER = 'logic/divider.json';
const netlistFile = (path: string) => URI.from({ scheme: BOARD_RESOURCE.scheme, path: `/device/${path}` });

/**
 * A run in the board view (docs/specs/board-running.md, "A run in the board
 * view"), with the engine replaced: the view asks it for a run, and the test
 * tells the view what the worker would.
 */
suite('BaseHalf boards: a board runs in its view (D163, D164)', () => {
	const store = ensureNoDisposablesAreLeakedInTestSuite();

	async function createRunView(store: Pick<DisposableStore, 'add'>, text = TEST_RUN_BOARD_TEXT, hex: string | undefined = HEX, netlists: Readonly<Record<string, string>> = {}) {
		const created = await createBoardView(store, text);
		// The boards of these tests have no copper written for them: they are run, and what the check says of copper is not looked at.
		created.engine.joined = true;
		if (hex !== undefined) {
			await created.fileService.writeFile(FIRMWARE, VSBuffer.fromString(hex));
		}
		// The netlist files stand in for what a synthesizer writes: the engine of these tests reads none.
		for (const [path, written] of Object.entries(netlists)) {
			await created.fileService.writeFile(netlistFile(path), VSBuffer.fromString(written));
		}
		// The file service tells of a write a moment later. The view is opened after it told of the last of these, so that
		// a run that begins at once does not take what was written before it for a change of its files.
		const last = Object.keys(netlists).map(netlistFile).at(-1) ?? (hex !== undefined ? FIRMWARE : undefined);
		if (last) {
			await new Promise<void>(resolve => {
				const listener = created.fileService.onDidFilesChange(event => {
					if (event.contains(last)) {
						listener.dispose();
						resolve();
					}
				});
			});
		}
		await created.view.open(created.state);
		const { root, engine, painter, until } = created;
		const control = root.querySelector<HTMLButtonElement>('[data-testid="board-run"]')!;
		const time = root.querySelector<HTMLElement>('[data-testid="board-run-time"]')!;
		/** What the control and the view say of the run. */
		const running = () => ({
			control: control.classList.contains('hidden') ? undefined : control.textContent,
			time: time.classList.contains('hidden') ? undefined : time.textContent,
			state: root.getAttribute('data-board-run'),
			runs: engine.runs.length
		});
		const drawn = (kind: 'light' | 'pressed' | 'mark' | 'ring') => (painter.draws.at(-1)?.items ?? []).filter(item => item.kind === kind);
		const lights = () => drawn('light').map(item => item.kind === 'light' ? `${item.part} ${item.strength}` : '');
		const serial = () => root.querySelector('.basehalf-board-view-serial')!.classList.contains('hidden') ? undefined
			: [...root.querySelectorAll('.basehalf-board-view-serial > *')].map(element => element.textContent);
		/** Presses Run, and waits until the view has asked the engine for the run. */
		const run = async () => {
			const before = engine.runs.length;
			control.click();
			await until(() => engine.runs.length > before, 'the run');
			return engine.runs.at(-1)!;
		};
		/** Where a place of the board is in the view, in its pixels: the view is 800 by 600 and shows the top. */
		const place = (x: number, y: number): [number, number] => {
			const look = created.view.look!;
			return [400 + (x - look.center[0]) * look.scale, 300 - (y - look.center[1]) * look.scale];
		};
		return { ...created, control, time, running, drawn, lights, serial, run, place };
	}

	test('a board whose microcontroller names a firmware has Run, and nothing runs before it is pressed; a board without one has no such control', async () => {
		const { engine, control, running, root, stage, view } = await createRunView(store);
		assert.deepStrictEqual({
			running: running(),
			// A button of the view's controls, after Top and Bottom: the Tab key reaches it as it reaches them.
			button: [control.tagName, control.type, control.disabled, control.tabIndex, control.parentElement === root.querySelector('[data-testid="board-side-bottom"]')!.parentElement],
			sign: control.querySelector('.codicon')?.classList.contains('codicon-play'),
			lit: view.lights.size, strip: root.querySelector('.basehalf-board-view-problems')!.classList.contains('hidden')
		}, { running: { control: 'Run', time: undefined, state: null, runs: 0 }, button: ['BUTTON', 'button', false, 0, true], sign: true, lit: 0, strip: true });
		// A press with the pointer leaves the keyboard with the board.
		view.focus();
		const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
		control.dispatchEvent(down);
		assert.deepStrictEqual([down.defaultPrevented, stage.ownerDocument.activeElement === stage, engine.runs.length], [true, true, 0]);

		// No microcontroller, and a microcontroller that names no firmware.
		const plain = await createRunView(store, TEST_BOARD_TEXT, undefined);
		const unnamed = await createRunView(store, TEST_RUN_BOARD_TEXT.replace(', "firmware": "build/main.hex"', ''));
		assert.deepStrictEqual([plain.running().control, unnamed.running().control, plain.shown().state, unnamed.shown().state], [undefined, undefined, 'built', 'built']);
		unnamed.view.toggleRun();
		await timeout(20);
		assert.strictEqual(unnamed.engine.runs.length, 0);
	});

	test('Run runs the board with its firmware: the time shows, the lights are drawn at their strength, and what the board sends stands in the strip; Stop ends it', async () => {
		const { view, control, running, run, lights, serial, shown, root, interactions } = await createRunView(store);
		const first = await run();
		assert.deepStrictEqual({
			// The board file's text, and the program as the bytes of the firmware file beside it.
			given: [first.text === TEST_RUN_BOARD_TEXT, [...first.firmware]],
			running: running(), sign: control.querySelector('.codicon')?.classList.contains('codicon-primitive-square'), interactions: interactions()
		}, { given: [true, [0x0c, 0x94]], running: { control: 'Stop', time: undefined, state: 'waiting', runs: 1 }, sign: true, interactions: 1 });

		first.started();
		assert.deepStrictEqual(running(), { control: 'Stop', time: '0.0 s', state: 'running', runs: 1 });
		// Both lights come on: the one on the top at its strength, the one on the bottom fainter and under it.
		first.frame(0.3, { lights: { D1: 1, D2: 1 } });
		await timeout(30);
		assert.deepStrictEqual([running().time, lights(), root.getAttribute('data-board-lights'), root.getAttribute('data-board-run-time')], ['0.3 s', [`D2 ${BASEHALF_BOARD_LIGHT_BEHIND}`, 'D1 1'], 'D1:1 D2:1', '0.3 0']);
		// A light that blinks faster than the eye follows has the strength of its share of the time on; one that went dark is not drawn.
		first.frame(0.56, { lights: { D1: 0.2, D2: 0 } });
		await timeout(30);
		assert.deepStrictEqual([running().time, lights(), view.lights.size], ['0.5 s', ['D1 0.2'], 1]);
		// The board falls behind: the view says how far.
		first.frame(1.24, { behind: 0.42 });
		assert.strictEqual(running().time, '1.2 s, 0.4 s behind');

		// What the serial port sends grows in the strip as it comes, under its pin and its speed.
		assert.deepStrictEqual([serial(), shown().problems], [undefined, []]);
		first.frame(1.3, { serial: [{ pin: 'U1.PB1', baud: 9600, text: 'hello ' }] });
		first.frame(1.34, { serial: [{ pin: 'U1.PB1', baud: 9600, text: 'from avr\r\nD' }] });
		assert.deepStrictEqual({ serial: serial(), strip: root.querySelector('.basehalf-board-view-problems')!.classList.contains('hidden'), role: root.querySelector('.basehalf-board-view-serial')!.getAttribute('role'), lines: shown().problems },
			{ serial: ['U1.PB1, 9600 baud', 'hello from avr\nD'], strip: false, role: 'log', lines: [] });

		// Stop: the run is taken out of the worker, the lights go dark, and the time is gone. What the board sent stays to be read.
		control.click();
		await timeout(30);
		assert.deepStrictEqual({ disposed: first.disposed, running: running(), lights: lights(), lit: root.getAttribute('data-board-lights'), serial: serial() },
			{ disposed: true, running: { control: 'Run', time: undefined, state: 'off', runs: 1 }, lights: [], lit: '', serial: ['U1.PB1, 9600 baud', 'hello from avr\nD'] });
		// What a run that was stopped still says is not shown.
		first.frame(2, { lights: { D1: 1 } });
		assert.deepStrictEqual([view.lights.size, running().time], [0, undefined]);

		// The next Run starts from 0, and the text of the run before goes.
		const second = await run();
		assert.deepStrictEqual([serial(), running().state, second === first], [undefined, 'waiting', false]);
		second.started();
		assert.strictEqual(running().time, '0.0 s');
	});

	test('while the board runs, the pointer going down on a button presses it and selects nothing; going up or leaving the part lets it go', async () => {
		const { view, run, pointer, place, drawn, shown, told, root, stage, running, control } = await createRunView(store);
		const before = told.length;
		// Before the board runs, a click on the button selects it, as it selects every part.
		pointer('pointerdown', ...place(-6, -6));
		pointer('pointerup', ...place(-6, -6));
		assert.deepStrictEqual([shown().selected, told.length - before], [['SW1'], 1]);
		view.select(undefined);

		const going = await run();
		// The run has not begun: nothing is pressed yet.
		pointer('pointerdown', ...place(-6, -6));
		pointer('pointerup', ...place(-6, -6));
		assert.deepStrictEqual([going.presses, shown().selected], [[], ['SW1']]);
		view.select(undefined);
		going.started();
		const selections = told.length;

		// Down on the part, on one of its pads: pressed, drawn pressed, and nothing selected. Up: let go.
		pointer('pointerdown', ...place(-8.2, -6));
		await timeout(30);
		assert.deepStrictEqual([going.presses, root.getAttribute('data-board-pressed'), view.pressed, drawn('pressed').map(item => (item as Extract<BaseHalfBoardDrawItem, { kind: 'pressed' }>).part)], [['SW1 down'], 'SW1', 'SW1', ['SW1']]);
		pointer('pointerup', ...place(-8.2, -6));
		await timeout(30);
		assert.deepStrictEqual([going.presses, root.getAttribute('data-board-pressed'), drawn('pressed'), shown().selected, told.length - selections], [['SW1 down', 'SW1 up'], null, [], undefined, 0]);

		// The pointer leaves the part while it is down: let go at once, and coming back does not press again.
		pointer('pointerdown', ...place(-6, -6));
		pointer('pointermove', ...place(-4, -6));
		assert.deepStrictEqual(going.presses.slice(2), ['SW1 down']);
		pointer('pointermove', ...place(-3, -6));
		assert.deepStrictEqual(going.presses.slice(2), ['SW1 down', 'SW1 up']);
		pointer('pointermove', ...place(-6, -6));
		pointer('pointerup', ...place(-6, -6));
		assert.deepStrictEqual([going.presses.slice(2), view.pressed, shown().selected], [['SW1 down', 'SW1 up'], undefined, undefined]);

		// A pointer that is taken away lets go too.
		pointer('pointerdown', ...place(-6, -6));
		pointer('pointercancel', ...place(-6, -6));
		assert.deepStrictEqual(going.presses.slice(4), ['SW1 down', 'SW1 up']);

		// The pointer shows a hand over the button, and nowhere else.
		pointer('pointermove', ...place(-6, -6));
		const over = stage.classList.contains('over-button');
		pointer('pointermove', ...place(0, 5));
		assert.deepStrictEqual([over, stage.classList.contains('over-button')], [true, false]);

		// Every other part is selected by a click as before, and the middle and the right button move the board.
		pointer('pointerdown', ...place(8, 0.3));
		pointer('pointerup', ...place(8, 0.3));
		assert.deepStrictEqual([shown().selected, going.presses.length], [['R2', '0603'], 6]);
		pointer('pointerdown', ...place(-6, -6), { button: 2 });
		pointer('pointerup', ...place(-6, -6), { button: 2 });
		assert.strictEqual(going.presses.length, 6);

		// Stop while the button is down: the run goes, and with it the press. The pointer going up then presses nothing.
		view.select(undefined);
		pointer('pointerdown', ...place(-6, -6));
		control.click();
		pointer('pointerup', ...place(-6, -6));
		assert.deepStrictEqual([going.disposed, view.pressed, root.getAttribute('data-board-pressed'), running().state, going.presses.slice(6)], [true, undefined, null, 'off', ['SW1 down']]);
	});

	test('the findings of a run are lines of the strip with their places, and a board without power says so and runs nothing', async () => {
		const { view, run, shown, root, drawn, running, fileService, until } = await createRunView(store);
		const going = await run();
		going.started();
		const conflict: IBaseHalfBoardRunnerFinding = { kind: 'conflict', where: 'GND', at: 0.25, message: 'J1.GND holds it low, and U1.PB4 holds it high: two drivers hold the net "GND" to different levels.', pins: ['J1.GND', 'U1.PB4'] };
		const unnamed: IBaseHalfBoardRunnerFinding = { kind: 'unknown', where: 'U1.PB0', at: 0.3, message: 'U1.PB0 reads the net "X", which is held high and low at once.', pins: ['U1.PB0'] };
		going.frame(0.26, { findings: [conflict] });
		going.frame(0.31, { findings: [unnamed] });
		await timeout(30);
		const lines = () => [...root.querySelectorAll<HTMLElement>('.basehalf-board-view-problem')];
		const marks = () => [...drawn('mark'), ...drawn('ring')].map(item => item.kind === 'mark' || item.kind === 'ring' ? [item.kind, ...item.at] : []);
		assert.deepStrictEqual({ problems: shown().problems, lines: lines().map(line => line.tagName), marks: marks() }, {
			problems: [conflict.message, unnamed.message],
			// The pin PB0 is none the part names: its line has no place to show.
			lines: ['BUTTON', 'DIV'],
			// The conflict is at the pad of the microcontroller's pin: the second pad of U1, at [-3.15, 0].
			marks: [['mark', -3.15, 0]]
		});
		lines()[0].click();
		await timeout(30);
		assert.deepStrictEqual([root.getAttribute('data-board-ring'), marks(), lines().map(line => line.getAttribute('aria-pressed'))], ['-3.15 0', [['mark', -3.15, 0], ['ring', -3.15, 0]], ['true', null]]);

		// A new start: the findings of the run before go, with their mark and their ring.
		await fileService.writeFile(FIRMWARE, VSBuffer.fromString(OTHER_HEX));
		await until(() => running().runs === 2, 'the run started again');
		await timeout(30);
		assert.deepStrictEqual([shown().problems, marks(), view.ring, root.getAttribute('data-board-ring')], [[], [], undefined, null]);

		// No power: the line says which pin lacks its level, the time reads so, and a button is not pressed.
		const dark = await createRunView(store, TEST_RUN_BOARD_TEXT.replace('"pins": ["J1.VCC", "U1.VCC"]', '"pins": ["J1.VCC", "R2.1"]'));
		const unpowered = await dark.run();
		unpowered.started(false, [{ kind: 'no power', where: 'U1.VCC', at: 0, message: 'U1.VCC does not reach a high level, so the microcontroller has no power and does not run.', pins: ['U1.VCC'] }]);
		dark.pointer('pointerdown', ...dark.place(-6, -6));
		dark.pointer('pointerup', ...dark.place(-6, -6));
		await timeout(30);
		assert.deepStrictEqual({ running: dark.running(), problems: dark.shown().problems, presses: unpowered.presses, selected: dark.shown().selected, lights: dark.lights(), marks: dark.drawn('mark').length }, {
			running: { control: 'Stop', time: 'No power', state: 'no power', runs: 1 },
			problems: ['U1.VCC does not reach a high level, so the microcontroller has no power and does not run.'],
			// The click selects the button, as on a board that does not run.
			presses: [], selected: ['SW1'], lights: [], marks: 1
		});
	});

	test('a change of the firmware file or of the board file starts the run again, and a firmware that cannot be read is said in words until it can', async () => {
		const { view, engine, run, running, shown, serial, lights, fileService, write, until } = await createRunView(store);
		const first = await run();
		first.started();
		first.frame(0.3, { lights: { D1: 1 }, serial: [{ pin: 'U1.PB1', baud: 9600, text: 'old' }] });

		// The firmware is built again: the run starts from 0 with the new program, and what the run before showed goes.
		await fileService.writeFile(FIRMWARE, VSBuffer.fromString(OTHER_HEX));
		await until(() => running().runs === 2, 'the run with the new firmware');
		await timeout(30);
		const second = engine.runs[1];
		assert.deepStrictEqual({ first: first.disposed, firmware: [...second.firmware], text: second.text === TEST_RUN_BOARD_TEXT, running: running(), serial: serial(), lights: lights() },
			{ first: true, firmware: [0xaa, 0xbb], text: true, running: { control: 'Stop', time: undefined, state: 'waiting', runs: 2 }, serial: undefined, lights: [] });
		second.started();

		// The file is taken away, as a build does before it writes it anew: the strip says so, and the control stays Stop.
		await fileService.del(FIRMWARE);
		await until(() => shown().problems.length === 1, 'that the firmware is gone');
		assert.deepStrictEqual([shown().problems, second.disposed, running()], [['The firmware build/main.hex cannot be read: there is no such file.'], true, { control: 'Stop', time: undefined, state: 'waiting', runs: 2 }]);
		// A file that is cut is said in the reader's words.
		await fileService.writeFile(FIRMWARE, VSBuffer.fromString(CUT_HEX));
		await until(() => shown().problems[0]?.includes('is cut'), 'that the firmware is cut');
		assert.deepStrictEqual([shown().problems, running().runs], [['The firmware build/main.hex is cut: it has no last record.'], 2]);
		// The file is whole again: the run starts by itself.
		await fileService.writeFile(FIRMWARE, VSBuffer.fromString(HEX));
		await until(() => running().runs === 3, 'the run with the firmware that is there again');
		const third = engine.runs[2];
		assert.deepStrictEqual([shown().problems, [...third.firmware]], [[], [0x0c, 0x94]]);
		third.started();
		third.frame(0.2, { lights: { D1: 1 } });

		// The board file changes: the board is built again, and the run starts again with the new text.
		const moved = TEST_RUN_BOARD_TEXT.replace('"at": [8, 0]', '"at": [8, 1]');
		await write(moved);
		await until(() => running().runs === 4, 'the run of the changed board');
		const fourth = engine.runs[3];
		assert.deepStrictEqual([third.disposed, fourth.text === moved, view.board?.layout.parts.at(-1)?.at, view.lights.size], [true, true, [8, 1], 0]);
		fourth.started();

		// An error of the board file takes the place of the view: nothing runs, and the run starts again with the file that builds.
		await write(moved.replace('"footprint": "0603", "at": [8, 1]', '"footprint": "sot999x", "at": [8, 1]'));
		await until(() => shown().state === 'fileErrors', 'the error of the file');
		assert.deepStrictEqual([fourth.disposed, running().state, running().runs], [true, 'waiting', 4]);
		await write(moved);
		await until(() => running().runs === 5, 'the run of the board that builds again');
		assert.deepStrictEqual([shown().state, running().control], ['built', 'Stop']);

		// The board names no firmware any more: it has no control, and nothing runs; named again, Run is there and waits for its press.
		await write(moved.replace(', "firmware": "build/main.hex"', ''));
		await until(() => running().control === undefined, 'the control to go');
		assert.deepStrictEqual([engine.runs[4].disposed, running()], [true, { control: undefined, time: undefined, state: 'off', runs: 5 }]);
		await write(moved);
		await until(() => running().control === 'Run', 'the control again');
		await fileService.writeFile(FIRMWARE, VSBuffer.fromString(OTHER_HEX));
		await timeout(250);
		assert.strictEqual(running().runs, 5);
	});

	test('a run that cannot begin waits for the next change of a file, and one that ends by itself says so and leaves Run; closing the view and showing another in its place end the run', async () => {
		const { view, engine, run, running, shown, lights, fileService, until } = await createRunView(store);
		// The chip refuses the program: the line says why, and the control stays Stop.
		const refused = await run();
		refused.events.ended('The firmware is 65537 bytes, and the program memory of an attiny85 holds 8192.');
		assert.deepStrictEqual([shown().problems, running()], [['The firmware is 65537 bytes, and the program memory of an attiny85 holds 8192.'], { control: 'Stop', time: undefined, state: 'waiting', runs: 1 }]);
		await fileService.writeFile(FIRMWARE, VSBuffer.fromString(OTHER_HEX));
		await until(() => running().runs === 2, 'the run with the next firmware');
		assert.deepStrictEqual(shown().problems, []);

		// The worker ends while the board runs: the lights go dark, the strip says so, and the control is Run again.
		const going = engine.runs[1];
		going.started();
		going.frame(0.3, { lights: { D1: 1 } });
		going.events.ended('out of memory');
		await timeout(30);
		assert.deepStrictEqual([shown().problems, running(), lights()], [['The run ended: out of memory'], { control: 'Run', time: undefined, state: 'off', runs: 2 }, []]);
		// A change of the firmware starts nothing now.
		await fileService.writeFile(FIRMWARE, VSBuffer.fromString(HEX));
		await timeout(250);
		assert.strictEqual(running().runs, 2);

		// Another view shows in its place: the board stops, as a player does.
		const third = await run();
		third.started();
		view.setVisible(false);
		assert.deepStrictEqual([third.disposed, running()], [true, { control: 'Run', time: undefined, state: 'off', runs: 3 }]);
		view.setVisible(true);
		assert.strictEqual(running().runs, 3);

		// Closing the view ends the run, and nothing of it is heard afterwards.
		const fourth = await run();
		fourth.started();
		view.dispose();
		fourth.frame(1, { lights: { D1: 1 } });
		assert.deepStrictEqual([fourth.disposed, view.lights.size], [true, 0]);
	});

	test('a board with logic of its own has Run, without a microcontroller too, and runs with its netlists as the text of their files', async () => {
		const { view, control, running, run, lights, shown, root, drawn, pointer, place } = await createRunView(store, TEST_LOGIC_BOARD_TEXT, undefined, { [COUNTER]: 'the gates' });
		assert.deepStrictEqual(running(), { control: 'Run', time: undefined, state: null, runs: 0 });
		const first = await run();
		// The board's text, no program, and the netlist by the path the board file gives it.
		assert.deepStrictEqual([first.files.text === TEST_LOGIC_BOARD_TEXT, first.files.firmware, first.files.netlists, running()],
			[true, undefined, { 'logic/counter.json': { text: 'the gates' } }, { control: 'Stop', time: undefined, state: 'waiting', runs: 1 }]);

		// The run begins without a microcontroller: the place of the time shows the board's time all the same.
		first.started();
		assert.deepStrictEqual(running(), { control: 'Stop', time: '0.0 s', state: 'running', runs: 1 });
		first.frame(0.4);
		assert.deepStrictEqual([running().time, lights(), shown().problems], ['0.4 s', [], []]);
		// The button is pressed with the pointer, and the lights are drawn at the share of the time they are on.
		pointer('pointerdown', ...place(-8, -9));
		pointer('pointerup', ...place(-8, -9));
		first.frame(0.8, { lights: { D1: 0.5, D2: 0.06 } });
		await timeout(30);
		assert.deepStrictEqual([first.presses, shown().selected, lights(), running().time], [['SW1 down', 'SW1 up'], undefined, ['D1 0.5', 'D2 0.06'], '0.8 s']);

		// What a run of logic finds stands in the strip with its place: logic that does not settle on the middle of its part,
		// and a conflict at the pin of the logic, the first that holds the net, on a board without a microcontroller.
		const unsettled: IBaseHalfBoardRunnerFinding = { kind: 'unsettled', where: 'U1', at: 0.9, message: 'The logic of "U1" does not come to rest: its registers clock each other without end. It is stopped, and its outputs drive nothing.', pins: [] };
		const conflict: IBaseHalfBoardRunnerFinding = { kind: 'conflict', where: 'HIGH_BIT', at: 0.9, message: 'U1.count_3 holds it high, and J1.G holds it low: two drivers hold the net "HIGH_BIT" to different levels.', pins: ['U1.count_3', 'J1.G'] };
		first.frame(0.9, { findings: [unsettled, conflict] });
		await timeout(30);
		const pad = view.board!.layout.pads.find(candidate => candidate.name === 'U1.count_3')!.at;
		assert.deepStrictEqual([shown().problems, drawn('mark').map(item => item.kind === 'mark' ? item.at : []), [...root.querySelectorAll('.basehalf-board-view-problem')].map(line => line.tagName)],
			[[unsettled.message, conflict.message], [[2, 0], [...pad]], ['BUTTON', 'BUTTON']]);

		control.click();
		assert.deepStrictEqual([first.disposed, running()], [true, { control: 'Run', time: undefined, state: 'off', runs: 1 }]);
	});

	test('what a run says is not known of a logic part is a quiet line of the strip, with no mark, that rings the part and goes when the outputs are known', async () => {
		const { view, control, running, run, shown, root, drawn, fileService, until } = await createRunView(store, TEST_LOGIC_BOARD_TEXT, undefined, { [COUNTER]: 'the gates' });
		const first = await run();
		first.started();
		first.frame(0.4);
		const lines = () => [...root.querySelectorAll<HTMLElement>('.basehalf-board-view-problem')];
		const looks = () => lines().map(line => [line.tagName, line.classList.contains('quiet'), line.classList.contains('whole'), line.getAttribute('aria-pressed')]);
		assert.deepStrictEqual([shown().problems, root.getAttribute('data-board-run-unknown')], [[], null]);
		// The worker says which part has outputs that are not known, and why: one line, after the findings of the run.
		const why = 'The registers "count[0]" (counter.v:3), "count[1]" (counter.v:3), "count[2]" (counter.v:3), and 1 more hold no known value: they were never reset or written with a known value.';
		const conflict: IBaseHalfBoardRunnerFinding = { kind: 'conflict', where: 'HIGH_BIT', at: 0.5, message: 'Two drivers hold the net "HIGH_BIT" to different levels.', pins: ['U1.count_3', 'J1.G'] };
		first.frame(0.55, { findings: [conflict], unknown: [{ part: 'U1', outputs: 2, why }] });
		await timeout(30);
		const pad = view.board!.layout.pads.find(candidate => candidate.name === 'U1.count_3')!.at;
		assert.deepStrictEqual({
			lines: shown().problems,
			// The line of the finding is cut to a row and has the colour of a warning; the other is quiet, whole, and a button as it.
			looks: looks(),
			// Only the finding has a mark on the board.
			marks: drawn('mark').map(item => item.kind === 'mark' ? item.at : []), ring: drawn('ring').length,
			unknown: root.getAttribute('data-board-run-unknown'), running: running()
		}, {
			lines: [conflict.message, `2 outputs of "U1" are not known. ${why}`],
			looks: [['BUTTON', false, false, 'false'], ['BUTTON', true, true, 'false']],
			marks: [[...pad]], ring: 0,
			unknown: 'U1:2', running: { control: 'Stop', time: '0.5 s', state: 'running', runs: 1 }
		});
		// A frame that says nothing of it leaves the line; a click on it rings the middle of the part.
		first.frame(0.7);
		lines()[1].click();
		await timeout(30);
		assert.deepStrictEqual([shown().problems.length, root.getAttribute('data-board-ring'), drawn('ring').map(item => item.kind === 'ring' ? item.at : []), looks()[1][3], drawn('mark').length], [2, '2 0', [[2, 0]], 'true', 1]);
		// The cause changes: the line says the new one, and the ring stays around the part.
		const input = 'Of the logic\'s inputs, "rst" (the net "RST") is not known: nothing holds its net to a level.';
		first.frame(0.9, { unknown: [{ part: 'U1', outputs: 1, why: input }] });
		await timeout(30);
		assert.deepStrictEqual([shown().problems[1], root.getAttribute('data-board-ring'), root.getAttribute('data-board-run-unknown')], [`1 output of "U1" is not known. ${input}`, '2 0', 'U1:1']);
		// The outputs are known: the line goes, and its ring with it. The finding of the run stays.
		first.frame(1.2, { unknown: [], lights: { D1: 0.5 } });
		await timeout(30);
		assert.deepStrictEqual([shown().problems, root.getAttribute('data-board-ring'), view.ring, root.getAttribute('data-board-run-unknown')], [[conflict.message], null, undefined, '']);

		// Stop takes the line with the run, where the findings of the run stay to be read; and so does a new start.
		first.frame(1.9, { unknown: [{ part: 'U1', outputs: 2, why }] });
		assert.strictEqual(shown().problems.length, 2);
		control.click();
		assert.deepStrictEqual([shown().problems, running().state], [[conflict.message], 'off']);
		const second = await run();
		second.started();
		second.frame(0.6, { unknown: [{ part: 'U1', outputs: 2, why }] });
		assert.deepStrictEqual(shown().problems, [`2 outputs of "U1" are not known. ${why}`]);
		await fileService.writeFile(netlistFile(COUNTER), VSBuffer.fromString('other gates'));
		await until(() => running().runs === 3, 'the run with the new netlist');
		assert.deepStrictEqual([shown().problems, second.disposed], [[], true]);
	});

	test('a netlist written again starts the run again, and one that is not there or cannot be run is said in the strip until the file is right', async () => {
		const { engine, control, running, run, shown, lights, fileService, until, root } = await createRunView(store, TEST_LOGIC_BOARD_TEXT, undefined, { [COUNTER]: 'the gates' });
		const first = await run();
		first.started();
		first.frame(0.3, { lights: { D1: 0.5 } });

		// The synthesizer writes the netlist again: the run starts from 0 with the new gates.
		await fileService.writeFile(netlistFile(COUNTER), VSBuffer.fromString('other gates'));
		await until(() => running().runs === 2, 'the run with the new netlist');
		await timeout(30);
		const second = engine.runs[1];
		assert.deepStrictEqual([first.disposed, second.files.netlists, running(), lights()], [true, { 'logic/counter.json': { text: 'other gates' } }, { control: 'Stop', time: undefined, state: 'waiting', runs: 2 }, []]);
		second.started();

		// The file is taken away: the worker is given that it is not there, and what it says of it stands in the strip. The control stays Stop.
		await fileService.del(netlistFile(COUNTER));
		await until(() => running().runs === 3, 'the run without the netlist');
		const third = engine.runs[2];
		assert.deepStrictEqual([second.disposed, third.files.netlists], [true, { 'logic/counter.json': {} }]);
		const gone = 'The netlist logic/counter.json of "U1" cannot be read: there is no such file. BaseHalf has no synthesizer; write the netlist with: yosys';
		third.events.ended(gone);
		assert.deepStrictEqual([shown().problems, running()], [[gone], { control: 'Stop', time: undefined, state: 'waiting', runs: 3 }]);
		// The line is shown whole, however long: it is no button, and it is not cut to one row as the lines of findings are.
		const line = root.querySelector<HTMLElement>('.basehalf-board-view-problem')!;
		assert.deepStrictEqual([line.tagName, line.classList.contains('whole')], ['DIV', true]);

		// A netlist with a latch is there: the worker refuses it in words, and the view waits again.
		await fileService.writeFile(netlistFile(COUNTER), VSBuffer.fromString('a latch'));
		await until(() => running().runs === 4, 'the run with the netlist that holds a latch');
		assert.deepStrictEqual([shown().problems, engine.runs[3].files.netlists], [[], { 'logic/counter.json': { text: 'a latch' } }]);
		const latch = 'The netlist logic/counter.json of "U1" has the cell "q" of the kind $_DLATCH_P_, a latch: its value does not come from a clock.';
		engine.runs[3].events.ended(latch);
		assert.deepStrictEqual([shown().problems, running().state, running().control], [[latch], 'waiting', 'Stop']);

		// The right file is back: the run starts by itself, and the line goes.
		await fileService.writeFile(netlistFile(COUNTER), VSBuffer.fromString('the gates'));
		await until(() => running().runs === 5, 'the run with the netlist that is right again');
		const fifth = engine.runs[4];
		fifth.started();
		assert.deepStrictEqual([shown().problems, fifth.files.netlists, running()], [[], { 'logic/counter.json': { text: 'the gates' } }, { control: 'Stop', time: '0.0 s', state: 'running', runs: 5 }]);

		// After Stop the files of the run are followed no longer.
		control.click();
		await fileService.writeFile(netlistFile(COUNTER), VSBuffer.fromString('more gates'));
		await timeout(250);
		assert.deepStrictEqual([fifth.disposed, running()], [true, { control: 'Run', time: undefined, state: 'off', runs: 5 }]);
	});

	test('a board with a microcontroller and logic runs with its firmware and its netlists, follows each of them, and says the firmware\'s trouble first', async () => {
		const { engine, running, run, shown, fileService, until, write } = await createRunView(store, TEST_BOTH_BOARD_TEXT, HEX, { [DIVIDER]: 'two registers' });
		const first = await run();
		assert.deepStrictEqual([[...first.files.firmware ?? []], first.files.netlists], [[0x0c, 0x94], { 'logic/divider.json': { text: 'two registers' } }]);
		first.started();
		assert.strictEqual(running().time, '0.0 s');
		// Either file written again starts the run again with both as they are now.
		await fileService.writeFile(netlistFile(DIVIDER), VSBuffer.fromString('three registers'));
		await until(() => running().runs === 2, 'the run with the new netlist');
		await fileService.writeFile(FIRMWARE, VSBuffer.fromString(OTHER_HEX));
		await until(() => running().runs === 3, 'the run with the new firmware');
		assert.deepStrictEqual([[...engine.runs[2].files.firmware ?? []], engine.runs[2].files.netlists, engine.runs[1].disposed], [[0xaa, 0xbb], { 'logic/divider.json': { text: 'three registers' } }, true]);

		// Both files are taken away: the firmware's line stands in the strip, and the worker is not asked. With the firmware back, the worker
		// is given that the netlist is not there.
		await fileService.del(FIRMWARE);
		await fileService.del(netlistFile(DIVIDER));
		await until(() => shown().problems.length === 1, 'that the firmware is gone');
		await timeout(250);
		assert.deepStrictEqual([shown().problems, running()], [['The firmware build/main.hex cannot be read: there is no such file.'], { control: 'Stop', time: undefined, state: 'waiting', runs: 3 }]);
		await fileService.writeFile(FIRMWARE, VSBuffer.fromString(HEX));
		await until(() => running().runs === 4, 'the run with the firmware that is there again');
		assert.deepStrictEqual([shown().problems, engine.runs[3].files.netlists], [[], { 'logic/divider.json': {} }]);

		// A microcontroller that names no firmware is not run, with logic beside it: the control goes, and the run with it.
		await write(TEST_BOTH_BOARD_TEXT.replace(', "firmware": "build/main.hex"', ''));
		await until(() => running().control === undefined, 'the control to go');
		assert.deepStrictEqual([engine.runs[3].disposed, running()], [true, { control: undefined, time: undefined, state: 'off', runs: 4 }]);
		// A clock alone is nothing to run.
		const clock = await createRunView(store, TEST_LOGIC_BOARD_TEXT.replace('"model": { "is": "logic", "netlist": "logic/counter.json" }', '"height": 1'), undefined);
		assert.deepStrictEqual([clock.running().control, clock.shown().state], [undefined, 'built']);
	});
});
