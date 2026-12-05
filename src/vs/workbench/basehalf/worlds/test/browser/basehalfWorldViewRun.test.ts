/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { mainWindow } from '../../../../../base/browser/window.js';
import { VSBuffer } from '../../../../../base/common/buffer.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { BaseHalfWorldVec3 } from '../../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { applyBaseHalfWorldMatrix } from '../../common/basehalfWorldJoints.js';
import { baseHalfWorldToEyeFrom } from '../../common/basehalfWorldLook.js';
import { IBaseHalfWorldRunFrameData, IBaseHalfWorldRunStartedData } from '../../common/basehalfWorldRunData.js';
import { createWorldView, inView, onHandle, WORLD_RESOURCE } from './basehalfWorldViewHarness.js';

/**
 * A run of a world in its view (docs/specs/world-running.md, "A run in the
 * world view", criteria 11, 63, and 64), with a run service that the test plays and a
 * scene that needs no graphics context. A conveyor: a parcel that its belt
 * carries, a start button that is a control, the board, whose start button,
 * end switch, motor, knob, and two lights the run names, and a lamp of the
 * panel that shows the board's second light.
 */
const CONVEYOR = `{
	// A conveyor whose board runs a firmware.
	"world": 1,
	"parameters": {
		"belt": 0,
		"travel": { "value": 0, "range": [0, 300] },
		"knob": { "value": 0, "range": [0, 270] },
		"wide": { "value": 30, "range": [10, 60] }
	},
	"objects": [
		{ "name": "parcel", "at": ["travel", 0, 0], "steps": [{ "name": "body", "do": "box", "from": [0, 0, 0], "to": ["wide", 30, 30] }] },
		{ "name": "startButton", "at": [-40, -40, 0], "steps": [{ "name": "cap", "do": "box", "from": [0, 0, 0], "to": [10, 10, 10] }] },
		{ "name": "pcb", "board": "conveyor.board.json", "at": [-80, 0, 0] },
		{ "name": "runLamp", "color": "#2fa84f", "at": [40, -40, 0], "steps": [{ "name": "lens", "do": "box", "from": [0, 0, 0], "to": [10, 10, 10] }] }
	],
	"drives": [{ "part": "pcb.J2", "joint": "belt", "per": 40 }, { "part": "pcb.J2", "joint": "travel", "per": 40 }],
	"senses": [{ "part": "pcb.J4", "closed": "travel >= 290" }, { "part": "pcb.RV1", "wiper": "knob / 270" }],
	"controls": [{ "object": "startButton", "part": "pcb.J3" }],
	"lights": [{ "object": "runLamp", "part": "pcb.D2" }]
}
`;

/** The board as the window reads it: the test's engine makes a plate of it as wide as its outline. Its microcontroller names its firmware. */
const BOARD = `{ "board": 1, "outline": { "rect": [70, 44] }, "parts": [{ "name": "U1", "footprint": "tqfp32", "model": { "is": "atmega328p", "clock": 16000000, "firmware": "conveyor.hex" } }] }`;
const BOARD_RESOURCE = WORLD_RESOURCE.with({ path: '/device/conveyor.board.json' });
const FIRMWARE_RESOURCE = WORLD_RESOURCE.with({ path: '/device/conveyor.hex' });
/** Four bytes of program, and the end. */
const FIRMWARE = ':0400000001020304F2\n:00000001FF\n';

const STARTED: IBaseHalfWorldRunStartedData = {
	boards: [{ object: 'pcb', chip: { part: 'U1', is: 'atmega328p', clock: 16000000 }, powered: true, lights: ['D1', 'D2'] }],
	driven: ['belt', 'travel'],
	numbers: [{ of: 'pcb.J4', kind: 'closed', value: 0 }, { of: 'pcb.RV1', kind: 'wiper', value: 0 }, { of: 'belt', kind: 'joint', value: 0 }, { of: 'pcb.J2', kind: 'rpm', value: 0 }],
	findings: [],
	bodies: [],
	air: 25,
	moving: [],
	byHand: []
};

function frameOf(more: Partial<IBaseHalfWorldRunFrameData>): IBaseHalfWorldRunFrameData {
	return { time: 0.5, behind: 0, joints: {}, lights: {}, serial: [], findings: [], numbers: [], trails: {}, ...more };
}

/** The next frame of the window, in which a pose of the joints is shown. */
const nextFrame = () => new Promise(resolve => mainWindow.requestAnimationFrame(resolve));

suite('BaseHalf: a run of a world in its view (D184)', () => {
	const store = ensureNoDisposablesAreLeakedInTestSuite();

	async function open(text = CONVEYOR, board = BOARD) {
		const harness = await createWorldView(store, text);
		await harness.fileService.writeFile(BOARD_RESOURCE, VSBuffer.fromString(board));
		await harness.fileService.writeFile(FIRMWARE_RESOURCE, VSBuffer.fromString(FIRMWARE));
		// The plate of the board carries the faces of its light D1 on its top: the other light has no body.
		harness.engine.boardFaces = ['board.-x', 'board.+x', 'board.-y', 'board.+y', 'board.-z', 'D1.end'];
		await harness.view.open(harness.state);
		await harness.until(() => harness.root.getAttribute('data-world-state') === 'built', 'the world built');
		const run = () => harness.root.querySelector<HTMLButtonElement>('[data-testid="world-run"]')!;
		const time = () => harness.root.querySelector<HTMLElement>('[data-testid="world-run-time"]')!;
		const strip = () => [...harness.root.querySelectorAll('.basehalf-world-view-problem')].map(line => line.textContent);
		const sliderOf = (joint: string) => harness.root.querySelector<HTMLElement>(`.basehalf-world-view-joint[data-joint="${joint}"] [data-testid="world-joint-slider"]`)!;
		const jointOf = (joint: string) => harness.root.querySelector<HTMLElement>(`.basehalf-world-view-joint[data-joint="${joint}"]`)!;
		const numbers = () => [...harness.root.querySelectorAll('.basehalf-world-view-run-row')].map(row => row.textContent);
		const field = () => harness.root.querySelector<HTMLInputElement>('[data-testid="world-serial-field"]');
		/** Where a point of the world is shown in the view. */
		const shown = (point: BaseHalfWorldVec3) => inView(harness.scene.look!, point);
		/** The words of the switch, and a press of one. */
		const states = () => harness.root.querySelector<HTMLElement>('[data-testid="world-states"]')!;
		const word = (state: 'arrange' | 'run') => harness.root.querySelector<HTMLButtonElement>(`[data-testid="world-state-${state}"]`)!;
		const mode = () => harness.root.getAttribute('data-world-mode');
		/** Presses Run, of the switch or, in Run, of the control, and answers that the run has begun. */
		const begin = async (started = STARTED) => {
			const runs = harness.runs.runs.length;
			(mode() === 'run' ? run() : word('run')).click();
			await harness.until(() => harness.runs.runs.length === runs + 1, 'the run started');
			harness.runs.last!.events.started(started);
			return harness.runs.last!;
		};
		return { ...harness, run, time, strip, sliderOf, jointOf, numbers, field, shown, states, word, mode, begin };
	}

	test('Run starts the run with the world as the view read it and the files of its board; a frame poses the bodies by the values told, in the next frame', async () => {
		const { root, scene, runs, run, time, begin, numbers, sliderOf, jointOf, key, mode } = await open();
		// The view opens in Arrange, where nothing runs and there is no control.
		assert.deepStrictEqual([mode(), run().classList.contains('hidden'), time().classList.contains('hidden'), root.getAttribute('data-world-run')], ['arrange', true, true, null]);
		const started = await begin();
		// The world as read, with its drives, and the board's text with the bytes of its firmware.
		assert.deepStrictEqual([started.files.world.parameters.get('travel'), started.files.world.drives?.length, started.files.world.lights?.map(light => light.object), started.files.boards.map(board => [board.object, board.file, board.text === BOARD, [...board.firmware ?? []]])], [0, 2, ['runLamp'], [['pcb', 'conveyor.board.json', true, [1, 2, 3, 4]]]]);
		assert.deepStrictEqual([mode(), run().classList.contains('hidden'), run().textContent, time().textContent, root.getAttribute('data-world-run'), numbers()], ['run', false, 'Stop', '0.0 s', 'running', ['pcb.J4open', 'pcb.RV10', 'belt0', 'pcb.J20.0 rpm']]);
		// While it runs, the slider of a joint a drive moves takes no hand and has no Write and no Reset; the knob's is the person's.
		assert.deepStrictEqual([sliderOf('travel').getAttribute('aria-disabled'), jointOf('travel').classList.contains('run-moves'), sliderOf('knob').getAttribute('aria-disabled')], ['true', true, null]);

		started.events.frame(frameOf({ time: 1.25, joints: { belt: 120, travel: 120 }, numbers: [{ of: 'pcb.J2', kind: 'rpm', value: 192.7 }, { of: 'belt', kind: 'joint', value: 120 }] }));
		await nextFrame();
		// The parcel moved along x by its placement, and nothing was built for it.
		assert.deepStrictEqual([applyBaseHalfWorldMatrix(scene.moves[0]!, [0, 0, 0]), scene.moves[1], scene.bodiesSet], [[120, 0, 0], undefined, 1]);
		assert.deepStrictEqual([root.getAttribute('data-world-preview'), time().textContent, root.getAttribute('data-world-run-time'), numbers()], ['belt=120 travel=120', '1.2 s', '1.25 0', ['pcb.J4open', 'pcb.RV10', 'belt120', 'pcb.J2192.7 rpm']]);
		assert.strictEqual(sliderOf('travel').getAttribute('aria-valuenow'), '120');
		// The keys of the slider the run moves move nothing; those of the knob's set it in the run too.
		sliderOf('travel').focus();
		key('End', {}, sliderOf('travel'));
		sliderOf('knob').focus();
		key('End', {}, sliderOf('knob'));
		await nextFrame();
		assert.deepStrictEqual([root.getAttribute('data-world-preview'), started.set.map(values => [...values])], ['belt=120 travel=120 knob=270', [[['knob', 270]]]]);
		// A frame that tells the joints a drive moves leaves the knob where the hand put it.
		started.events.frame(frameOf({ time: 1.5, joints: { belt: 130, travel: 130 } }));
		await nextFrame();
		assert.strictEqual(root.getAttribute('data-world-preview'), 'belt=130 travel=130 knob=270');
		assert.strictEqual(runs.runs.length, 1);
	});

	test('a press on a control presses its part and selects nothing, draws it darker, and letting go anywhere lets it go; after Stop a click selects it', async () => {
		const { root, scene, stage, begin, shown, pointer, told, press, run, until } = await open();
		const started = await begin();
		const button = shown([-35, -35, 5]);
		pointer('pointermove', button.x, button.y);
		assert.strictEqual(stage.classList.contains('over-control'), true);
		const selections = told.length;
		pointer('pointerdown', button.x, button.y);
		assert.deepStrictEqual([started.presses, scene.pressed, root.getAttribute('data-world-pressed')], [[{ object: 'startButton', down: true }], 1, 'startButton']);
		// The pointer leaves the body, as a control on a moving part leaves a pointer that stands still: it is still held.
		pointer('pointermove', 5, 5);
		assert.deepStrictEqual([started.presses.length, scene.pressed], [1, 1]);
		pointer('pointerup', 5, 5);
		assert.deepStrictEqual([started.presses, scene.pressed, root.getAttribute('data-world-pressed'), told.length], [[{ object: 'startButton', down: true }, { object: 'startButton', down: false }], undefined, null, selections]);
		// Elsewhere a click selects as it does without a run.
		const parcel = shown([15, 15, 30]);
		press(parcel.x, parcel.y);
		assert.strictEqual((told.at(-1) as { world: { object?: string } }).world.object, 'parcel');
		// Stop: the run goes, and a click on the control selects it, as it selects every object.
		run().click();
		await until(() => started.disposed, 'the run stopped');
		press(button.x, button.y);
		assert.deepStrictEqual([(told.at(-1) as { world: { object?: string } }).world.object, started.presses.length, stage.classList.contains('over-control')], ['startButton', 2, false]);
	});

	test('in Run a press on a body the physics moves and a move of the pointer take it at the point under it: the run is told the pull and each next place, and that the hand let go; a click, a body that stands, a control, and Arrange take nothing (D217)', async () => {
		const { root, scene, stage, begin, shown, pointer, told, press, word } = await open();
		const started = await begin({ ...STARTED, moving: ['parcel'], byHand: ['parcel', 'startButton'] });
		const parcel = shown([15, 15, 30]);
		pointer('pointermove', parcel.x, parcel.y);
		assert.deepStrictEqual([stage.classList.contains('over-loose'), stage.classList.contains('over-control')], [true, false]);
		const line = () => !root.querySelector('.basehalf-world-view-pull')!.classList.contains('hidden');
		// A press let go where it began is a click: it selects, and no hand took anything.
		press(parcel.x, parcel.y);
		assert.deepStrictEqual([(told.at(-1) as { world: { object?: string } }).world.object, started.pulls, line()], ['parcel', [], false]);
		// The pointer moves on with the button down: the hand has the point under it and pulls it to where the pointer is, in the plane through the point that faces the eye.
		pointer('pointerdown', parcel.x, parcel.y);
		assert.strictEqual(started.pulls.length, 0);
		pointer('pointermove', parcel.x + 40, parcel.y - 30);
		const first = started.pulls[0]!;
		const near = (a: readonly number[], b: readonly number[], within: number) => Math.hypot(...a.map((value, axis) => value - b[axis])) < within;
		const facing = baseHalfWorldToEyeFrom(scene.look!, [15, 15, 30]);
		const pulledTo = shown(first.to);
		assert.deepStrictEqual([started.pulls.length, first.object, near(first.point, [15, 15, 30], 0.01), near([pulledTo.x, pulledTo.y], [parcel.x + 40, parcel.y - 30], 0.01), Math.abs(first.to.reduce((sum, value, axis) => sum + (value - first.point[axis]) * facing[axis], 0)) < 0.01], [1, 'parcel', true, true, true]);
		assert.deepStrictEqual([stage.classList.contains('pulling'), root.getAttribute('data-world-pulled'), line()], [true, 'parcel', true]);
		// The run tells the force the hand gives: it stands beside the pointer, and at a person's most as a warning.
		const force = () => root.querySelector('.basehalf-world-view-pull text')!;
		assert.strictEqual(force().textContent, '');
		started.events.frame(frameOf({ time: 0.6, hand: 4.2 }));
		assert.deepStrictEqual([force().textContent, force().classList.contains('most')], ['4.2 N', false]);
		started.events.frame(frameOf({ time: 0.7, hand: 40 }));
		assert.deepStrictEqual([force().textContent, force().classList.contains('most')], ['40 N', true]);
		// The run moves the parcel 20 mm along x: the hand has the same point of it, and the next place is in the plane through where that point is now.
		started.events.frame(frameOf({ time: 1, poses: new Float32Array([1, 0, 0, 20, 0, 1, 0, 0, 0, 0, 1, 0]) }));
		await nextFrame();
		pointer('pointermove', parcel.x + 60, parcel.y - 30);
		const second = started.pulls[1]!;
		const facingNow = baseHalfWorldToEyeFrom(scene.look!, [35, 15, 30]);
		assert.deepStrictEqual([started.pulls.length, near(second.point, [15, 15, 30], 0.01), Math.abs(second.to.reduce((sum, value, axis) => sum + (value - [35, 15, 30][axis]) * facingNow[axis], 0)) < 0.01], [2, true, true]);
		// Letting go, anywhere: the run is told that the hand let go, once, and nothing was selected by it.
		const selections = told.length;
		pointer('pointerup', 5, 5);
		assert.deepStrictEqual([started.pulls.length, started.pulls[2], stage.classList.contains('pulling'), root.getAttribute('data-world-pulled'), line(), told.length], [3, undefined, false, null, false, selections]);
		// The lamp stands, and the button is a control, which is pressed: no hand takes either.
		const lamp = shown([45, -35, 10]), button = shown([-35, -35, 5]);
		pointer('pointermove', lamp.x, lamp.y);
		assert.strictEqual(stage.classList.contains('over-loose'), false);
		pointer('pointerdown', lamp.x, lamp.y);
		pointer('pointermove', lamp.x + 40, lamp.y);
		pointer('pointerup', lamp.x + 40, lamp.y);
		pointer('pointerdown', button.x, button.y);
		pointer('pointermove', button.x + 40, button.y);
		pointer('pointerup', button.x + 40, button.y);
		assert.deepStrictEqual([started.pulls.length, started.presses.length], [3, 2]);
		// Arrange while the hand pulls: it lets go, and in Arrange a drag on the parcel pulls nothing.
		const now = shown([35, 15, 30]);
		pointer('pointerdown', now.x, now.y);
		// A force told while no hand pulls is of the hand before: it is not shown, and a new pull starts with none.
		started.events.frame(frameOf({ time: 1.1, hand: 7 }));
		pointer('pointermove', now.x + 30, now.y);
		assert.deepStrictEqual([started.pulls.length, started.pulls[3]?.object, force().textContent], [4, 'parcel', '']);
		word('arrange').click();
		await nextFrame();
		assert.deepStrictEqual([started.pulls.length, started.pulls[4], stage.classList.contains('pulling'), line()], [5, undefined, false, false]);
		pointer('pointerup', now.x + 30, now.y);
		const back = shown([15, 15, 30]);
		pointer('pointermove', back.x, back.y);
		pointer('pointerdown', back.x, back.y);
		pointer('pointermove', back.x + 30, back.y);
		pointer('pointerup', back.x + 30, back.y);
		assert.deepStrictEqual([started.pulls.length, stage.classList.contains('over-loose')], [5, false]);
	});

	test('a light told lit is drawn on the faces of its part with its glow, and a lamp of the world that shows a light in its own colour; a light without either is said in a quiet line; findings are lines that select their board', async () => {
		const { root, scene, begin, strip, told } = await open();
		// The board has a third light, which neither a part's body nor a lamp shows.
		const started = await begin({ ...STARTED, boards: [{ ...STARTED.boards[0], lights: ['D1', 'D2', 'D3'] }] });
		assert.ok(strip().includes('pcb: D3 has no body, and is not drawn lit: give it a height'), JSON.stringify(strip()));
		started.events.frame(frameOf({ lights: { pcb: { D1: 1, D2: 0.5 } } }));
		const round = (value: number) => Math.round(value * 100) / 100;
		// D1 on the faces of its part on the board; D2, which has no body on the board, on every face of the lamp that shows it.
		assert.deepStrictEqual(scene.lights.map(light => [light.body, light.faces, light.strength, light.middle.map(round), round(light.reach), !!light.own]), [
			[2, [5], 1, [-45, 15, 1.6], round(Math.hypot(35, 15)), false],
			[3, [0, 1, 2, 3, 4, 5], 0.5, [45, -35, 5], round(Math.hypot(5, 5, 5)), true]
		]);
		assert.strictEqual(root.getAttribute('data-world-lights'), 'pcb.D1:1 pcb.D2:0.5');
		assert.deepStrictEqual(strip().filter(line => line?.includes('has no body')), ['pcb: D3 has no body, and is not drawn lit: give it a height']);
		// Each glow is drawn where its light is seen from the eye, and not where something hides it: here the lamp, hidden from its row.
		await nextFrame();
		assert.deepStrictEqual(scene.glowsSeen, [true, true]);
		root.querySelector<HTMLButtonElement>('.basehalf-world-view-object-row[data-object="runLamp"] [data-testid="world-object-hide"]')!.click();
		await nextFrame();
		assert.deepStrictEqual(scene.glowsSeen, [true, false]);
		started.events.frame(frameOf({
			lights: { pcb: { D1: 0 } },
			findings: [
				{ kind: 'stalled', where: 'pcb.J2', at: 2, message: 'pcb.J2 drives the joint "belt" into its end at 200 from 2 s, and stalls there with its shaft held.' },
				{ board: 'pcb', kind: 'over rating', where: 'U2', at: 2, message: 'U2 carries 1.6 A from 2 s, above its 1.5 A.' }
			]
		}));
		// D1 went out: D2 is lit on its lamp still.
		assert.deepStrictEqual(scene.lights.map(light => [light.body, light.strength]), [[3, 0.5]]);
		const lines = [...root.querySelectorAll<HTMLButtonElement>('button.basehalf-world-view-problem')];
		const finding = lines.find(line => line.textContent === 'pcb: U2 carries 1.6 A from 2 s, above its 1.5 A.')!;
		assert.ok(lines.some(line => line.textContent?.startsWith('pcb.J2 drives the joint "belt"')) && finding, JSON.stringify(strip()));
		finding.click();
		assert.strictEqual((told.at(-1) as { world: { object?: string } }).world.object, 'pcb');
	});

	test('what a board sends shows with a field under it: Enter sends the line and a line feed to the port, and the arrow keys put it back; a character above 255 is not sent', async () => {
		const { root, begin, field, key } = await open();
		const started = await begin();
		// The first port's field is there from the start: a firmware that waits for a command has sent nothing yet.
		assert.deepStrictEqual([field()?.placeholder, root.querySelector('.basehalf-world-view-serial-label')?.textContent], ['Send to U1.PD0', 'pcb: U1.PD1']);
		started.events.frame(frameOf({ serial: [{ board: 'pcb', pin: 'U1.PD1', baud: 9615, text: 'start\r\nok\n\x07' }] }));
		assert.deepStrictEqual([root.querySelector('.basehalf-world-view-serial-label')?.textContent, root.querySelector('.basehalf-world-view-serial-text')?.textContent], ['pcb: U1.PD1, 9615 baud', 'start\nok\n·']);
		field()!.focus();
		field()!.value = 'G28';
		key('Enter', {}, field()!);
		field()!.value = 'M114';
		key('Enter', {}, field()!);
		assert.deepStrictEqual([started.sent, field()!.value], [[{ board: 'pcb', text: 'G28\n', pin: 'PD0' }, { board: 'pcb', text: 'M114\n', pin: 'PD0' }], '']);
		key('ArrowUp', {}, field()!);
		key('ArrowUp', {}, field()!);
		assert.strictEqual(field()!.value, 'G28');
		key('ArrowDown', {}, field()!);
		assert.strictEqual(field()!.value, 'M114');
		field()!.value = 'price €5';
		key('Enter', {}, field()!);
		assert.deepStrictEqual([started.sent.length, field()!.value, root.querySelector('.basehalf-world-view-serial-problem')?.textContent], [2, 'price €5', 'Each character is sent as one byte, and "€" has a code above 255.']);
		// Escape gives the keyboard to the world, and nothing closes.
		assert.strictEqual(key('Escape', {}, field()!).defaultPrevented, true);
		assert.strictEqual(mainWindow.document.activeElement, root.querySelector('.basehalf-world-view-stage'));
	});

	test('Stop leaves the world where the run left it, and Run goes on from there; Arrange puts it back; a change of the firmware starts the run again, the joints a drive moves back where they stood at Run', async () => {
		const { root, scene, begin, run, time, numbers, field, until, fileService, runs, sliderOf, word, mode, view, key } = await open();
		let started = await begin();
		started.events.frame(frameOf({ time: 2, joints: { belt: 150, travel: 150 }, lights: { pcb: { D1: 1 } }, serial: [{ board: 'pcb', pin: 'U1.PD1', baud: 9615, text: 'start\n' }] }));
		await nextFrame();
		run().click();
		await until(() => started.disposed, 'the run stopped');
		// The world stays in Run where the run left it, the light is out, the time and the numbers are gone, and the text stays without its field.
		assert.deepStrictEqual([mode(), root.getAttribute('data-world-preview'), scene.lights, time().classList.contains('hidden'), numbers(), root.querySelector('.basehalf-world-view-serial-text')?.textContent, field()?.classList.contains('hidden'), run().textContent], ['run', 'belt=150 travel=150', [], true, [], 'start\n', true, 'Run']);
		assert.strictEqual(sliderOf('travel').getAttribute('aria-disabled'), null);
		// Run goes on from there: the world that runs stands where the run before it left it.
		started = await begin();
		assert.deepStrictEqual([root.getAttribute('data-world-preview'), started.files.world.parameters.get('travel')], ['belt=150 travel=150', 150]);
		// Arrange ends it and puts the world back, with the text of the run gone.
		word('arrange').click();
		await nextFrame();
		assert.deepStrictEqual([started.disposed, mode(), root.getAttribute('data-world-preview'), scene.at(0, [0, 0, 0]), root.querySelector('.basehalf-world-view-serial-text'), run().classList.contains('hidden')], [true, 'arrange', null, [0, 0, 0], null, true]);

		// Run again from the file's values; the run moves the parcel, and a hand turns the knob.
		started = await begin();
		started.events.frame(frameOf({ time: 1, joints: { belt: 80, travel: 80 } }));
		sliderOf('knob').focus();
		key('End', {}, sliderOf('knob'));
		await nextFrame();
		assert.strictEqual(root.getAttribute('data-world-preview'), 'belt=80 travel=80 knob=270');
		// The firmware is written again: a new run starts, with the parcel and the belt back where they stood at Run and the knob where the hand left it.
		await fileService.writeFile(FIRMWARE_RESOURCE, VSBuffer.fromString(`${FIRMWARE}\n`));
		await until(() => runs.runs.length === 4, 'the run started again');
		await nextFrame();
		assert.deepStrictEqual([started.disposed, mode(), root.getAttribute('data-world-preview'), runs.last!.files.world.parameters.get('travel'), runs.last!.files.world.parameters.get('knob')], [true, 'run', 'knob=270', 0, 270]);
		runs.last!.events.started(STARTED);
		assert.deepStrictEqual([time().textContent, root.getAttribute('data-world-run')], ['0.0 s', 'running']);
		// The knob that a hand turned in Run goes back with the rest.
		view.focus();
		assert.strictEqual(key('Escape').defaultPrevented, true);
		await nextFrame();
		assert.deepStrictEqual([mode(), runs.last!.disposed, root.getAttribute('data-world-preview')], ['arrange', true, null]);
	});

	test('the view of a world that can run has a switch at its top, Arrange and Run: a press and the arrow keys choose, and a press leaves the keyboard with the world', async () => {
		const { root, stage, states, word, mode, key, runs, until, view, interactions } = await open();
		assert.deepStrictEqual([states().classList.contains('hidden'), states().getAttribute('role'), states().getAttribute('aria-label'), [word('arrange').textContent, word('run').textContent]], [false, 'radiogroup', 'State of the world', ['Arrange', 'Run']]);
		const checked = () => (['arrange', 'run'] as const).map(state => [word(state).getAttribute('aria-checked'), word(state).classList.contains('checked'), word(state).tabIndex]);
		assert.deepStrictEqual(checked(), [['true', true, 0], ['false', false, -1]]);
		assert.strictEqual(root.classList.contains('states-shown'), true);
		view.focus();
		const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
		word('run').dispatchEvent(down);
		const before = interactions();
		word('run').click();
		await until(() => runs.runs.length === 1, 'the run started');
		assert.deepStrictEqual([down.defaultPrevented, mainWindow.document.activeElement === stage, mode(), checked(), interactions() - before], [true, true, 'run', [['false', false, -1], ['true', true, 0]], 1]);
		// A press of the word that holds changes nothing.
		word('run').click();
		assert.deepStrictEqual([runs.runs.length, runs.last!.disposed], [1, false]);
		// The keyboard reaches the word that holds, and the arrow keys choose the other and go with it.
		word('run').focus();
		assert.strictEqual(key('ArrowLeft', {}, word('run')).defaultPrevented, true);
		assert.deepStrictEqual([mode(), runs.last!.disposed, mainWindow.document.activeElement === word('arrange'), checked()], ['arrange', true, true, [['true', true, 0], ['false', false, -1]]]);
		// The key does not turn the world too.
		assert.strictEqual(key('ArrowRight', {}, word('arrange')).defaultPrevented, true);
		await until(() => runs.runs.length === 2, 'the run started by the keyboard');
		assert.deepStrictEqual([mode(), mainWindow.document.activeElement === word('run')], ['run', true]);
	});

	test('in Run no hand changes the files: the grid, the handle, and Write are gone, the fields take no text, and Delete removes nothing; in Arrange all of it is back', async () => {
		const { view, root, scene, begin, word, mode, jointOf, handleAt, drag, press, shown, steps, read, until, sliderOf, key, stage, told } = await open();
		const field = (place: string) => root.querySelector<HTMLInputElement>(`input[data-place="${place}"]`)!;
		const write = (joint: string) => jointOf(joint).querySelector<HTMLButtonElement>('[data-testid="world-joint-write"]')!;
		const parcel = shown([15, 15, 30]);
		press(parcel.x, parcel.y);
		assert.deepStrictEqual([scene.ground, !!handleAt(), write('wide').hidden, field('world:parameters.belt').readOnly], [true, true, false, false]);
		const started = await begin();
		assert.deepStrictEqual([scene.ground, handleAt(), write('wide').hidden, write('knob').hidden, field('world:parameters.belt').readOnly, field('world:objects[0].at[1]').readOnly, root.querySelector('[data-testid="world-numbers"]')!.classList.contains('read-only')], [false, undefined, true, true, true, true, true]);
		// The selection is as it was, and another is made as before.
		assert.strictEqual(root.querySelector('[data-testid="world-selected"]')!.textContent, 'parcelbody.+z');
		const lamp = shown([45, -35, 10]);
		press(lamp.x, lamp.y);
		assert.deepStrictEqual([(told.at(-1) as { world: { object?: string } }).world.object, handleAt(), field('world:objects[3].at[0]').readOnly], ['runLamp', undefined, true]);
		// A drag where the handle was turns the world. Delete and the keys of a field write nothing.
		const turn = scene.look!.turn;
		const arrow = onHandle(scene.look!, [45, -35, 5], { kind: 'arrow', axis: 2 });
		drag(arrow, { x: arrow.x + 60, y: arrow.y });
		await nextFrame();
		assert.ok(scene.look!.turn !== turn);
		view.focus();
		view.removeSelectedObjects();
		const belt = field('world:parameters.belt');
		belt.focus();
		key('ArrowUp', {}, belt);
		key('Enter', {}, belt);
		// A joint that a hand moves in Run has no Write, and one that was pressed before it went writes nothing.
		stage.focus();
		sliderOf('knob').focus();
		key('End', {}, sliderOf('knob'));
		write('knob').click();
		await new Promise(resolve => setTimeout(resolve, 60));
		assert.deepStrictEqual([steps.length, await read(WORLD_RESOURCE), started.disposed], [0, CONVEYOR, false]);

		word('arrange').click();
		await nextFrame();
		assert.deepStrictEqual([mode(), scene.ground, !!handleAt(), write('knob').hidden, field('world:parameters.belt').readOnly, root.querySelector('[data-testid="world-numbers"]')!.classList.contains('read-only')], ['arrange', true, true, false, false, false]);
		// Delete removes again, and the object of the last selection is the lamp.
		view.focus();
		view.removeSelectedObjects();
		await until(() => steps.length === 1, 'the lamp removed');
		assert.strictEqual(steps[0].label, 'Remove runLamp');
	});

	test('a text that was typed into a field and not written is written when the view goes to Run, before the run that starts with it', async () => {
		const { root, word, steps, read, runs, until } = await open();
		const belt = root.querySelector<HTMLInputElement>('input[data-place="world:parameters.belt"]')!;
		belt.focus();
		belt.value = '12';
		belt.dispatchEvent(new Event('input', { bubbles: true }));
		word('run').click();
		await until(() => steps.length === 1, 'the number written');
		assert.deepStrictEqual([steps[0].label, await read(WORLD_RESOURCE)], ['Change belt', CONVEYOR.replace('"belt": 0', '"belt": 12')]);
		// The world built from the changed file runs, also where the run had begun before it was built.
		await until(() => runs.last?.files.world.parameters.get('belt') === 12, 'the run with the number');
		assert.deepStrictEqual(runs.runs.slice(0, -1).every(run => run.disposed), true);
	});

	test('Arrange puts every joint, with one that a slider had moved before Run, and every loose body back where it stood when Run was chosen', async () => {
		const { root, scene, begin, word, sliderOf, key, strip, numbers, time, run, until } = await open();
		// A hand lifts the knob and the width before Run: both are previews that the file does not have.
		sliderOf('knob').focus();
		key('End', {}, sliderOf('knob'));
		await nextFrame();
		assert.strictEqual(root.getAttribute('data-world-preview'), 'knob=270');
		const started = await begin({ ...STARTED, moving: ['parcel', 'runLamp'] });
		// The run moves the parcel by its joint and the lamp as a loose body, and a hand turns the knob back in the run.
		started.events.frame(frameOf({ time: 1, joints: { belt: 60, travel: 60 }, poses: new Float32Array([1, 0, 0, 60, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 5, 0, 1, 0, -3, 0, 0, 1, -8]), findings: [{ kind: 'stalled', where: 'pcb.J2', at: 2, message: 'pcb.J2 stalls.' }] }));
		sliderOf('knob').focus();
		key('Home', {}, sliderOf('knob'));
		await nextFrame();
		assert.deepStrictEqual([root.getAttribute('data-world-preview'), scene.at(0, [0, 0, 0]), scene.at(3, [0, 0, 0]), strip().includes('pcb.J2 stalls.')], ['belt=60 travel=60', [60, 0, 0], [5, -3, -8], true]);
		// Stop leaves both where they are.
		run().click();
		await until(() => started.disposed, 'the run stopped');
		await nextFrame();
		assert.deepStrictEqual([scene.at(0, [0, 0, 0]), scene.at(3, [0, 0, 0]), strip().includes('pcb.J2 stalls.')], [[60, 0, 0], [5, -3, -8], true]);
		word('arrange').click();
		await nextFrame();
		assert.deepStrictEqual([root.getAttribute('data-world-preview'), scene.at(0, [0, 0, 0]), scene.at(3, [0, 0, 0]), strip(), numbers(), time().classList.contains('hidden')], ['knob=270', [0, 0, 0], [0, 0, 0], [], [], true]);
	});

	test('in Run, Escape clears a selection first and then goes to Arrange, and from there it does as before', async () => {
		const { root, view, begin, mode, key, press, shown, word, runs } = await open();
		const started = await begin();
		const parcel = shown([15, 15, 30]);
		press(parcel.x, parcel.y);
		view.focus();
		assert.strictEqual(key('Escape').defaultPrevented, true);
		assert.deepStrictEqual([root.querySelector('[data-testid="world-selected"]')!.classList.contains('hidden'), mode(), started.disposed], [true, 'run', false]);
		assert.strictEqual(key('Escape').defaultPrevented, true);
		assert.deepStrictEqual([mode(), started.disposed], ['arrange', true]);
		// With nothing left to put back, the key goes to Card Detail, which closes.
		assert.strictEqual(key('Escape').defaultPrevented, false);
		// A world that stopped in Run goes to Arrange as one that runs does.
		const next = await begin();
		root.querySelector<HTMLButtonElement>('[data-testid="world-run"]')!.click();
		assert.deepStrictEqual([mode(), next.disposed], ['run', true]);
		assert.strictEqual(key('Escape').defaultPrevented, true);
		assert.deepStrictEqual([mode(), word('arrange').getAttribute('aria-checked'), runs.runs.length], ['arrange', 'true', 2]);
	});

	test('a file that leaves nothing to run goes to Arrange, an error of the file keeps the state, and another view in its place stops the run and keeps it too', async () => {
		const { view, root, scene, begin, mode, states, write, until, runs, run } = await open();
		let started = await begin();
		// An error of the file: the run ends with the world, the state is kept, and the file put right runs again.
		await write(CONVEYOR.replace('"world": 1,', '"world": 1'));
		await until(() => root.getAttribute('data-world-state') === 'fileErrors', 'the error of the file');
		assert.deepStrictEqual([started.disposed, mode(), states().classList.contains('hidden')], [true, 'run', true]);
		const before = runs.last;
		await write(CONVEYOR);
		await until(() => root.getAttribute('data-world-state') === 'built' && runs.last !== before && !runs.last!.disposed, 'the run of the file put right');
		assert.deepStrictEqual([mode(), states().classList.contains('hidden'), scene.ground], ['run', false, false]);
		// Another view of the file shows in its place: the world stops, and it is in Run still when it is back.
		started = runs.last!;
		started.events.started(STARTED);
		view.setVisible(false);
		assert.deepStrictEqual([started.disposed, mode()], [true, 'run']);
		view.setVisible(true);
		assert.deepStrictEqual([mode(), run().textContent, run().classList.contains('hidden')], ['run', 'Run', false]);
		// The file loses its board, its drives, and its senses: there is nothing to run, and the view is in Arrange without the switch.
		await write(JSON.stringify({ world: 1, objects: [{ name: 'box', steps: [{ name: 'body', do: 'box', from: [0, 0, 0], to: [10, 10, 10] }] }] }));
		await until(() => mode() === 'arrange', 'the view in Arrange');
		assert.deepStrictEqual([states().classList.contains('hidden'), root.classList.contains('states-shown'), scene.ground, run().classList.contains('hidden')], [true, false, true, true]);
	});

	test('a joint that changes the steps of an object moves it by its placement alone while the world runs, and the strip says so; a firmware that is not there is said, and the run waits for it', async () => {
		const { root, scene, engine, begin, strip, sliderOf, key, until, fileService, runs, run } = await open();
		const started = await begin();
		const builds = engine.builds.length;
		sliderOf('wide').focus();
		key('End', {}, sliderOf('wide'));
		started.events.frame(frameOf({ joints: { belt: 40, travel: 40 } }));
		await nextFrame();
		assert.deepStrictEqual([engine.wanted.slice(builds).filter(wanted => wanted.meshes).length, applyBaseHalfWorldMatrix(scene.moves[0]!, [0, 0, 0]), scene.bodiesSet], [0, [40, 0, 0], 1]);
		assert.ok(strip().includes('parcel: drawn as it was built, moved by its place alone while the world runs'), JSON.stringify(strip()));
		// Stop: the pose is built as any preview, and the line goes.
		run().click();
		await until(() => engine.wanted.slice(builds).some(wanted => wanted.meshes), 'the pose built after Stop');
		assert.ok(!strip().some(line => line?.startsWith('parcel: drawn as it was built')));

		// Without its firmware the run cannot begin: the strip says why, the control stays Stop, and the run starts once the file is there.
		await fileService.del(FIRMWARE_RESOURCE);
		const count = runs.runs.length;
		run().click();
		await until(() => strip().includes('The firmware conveyor.hex of "pcb.U1" cannot be read: there is no such file.'), 'the line of the missing firmware');
		assert.deepStrictEqual([runs.runs.length, run().textContent, root.getAttribute('data-world-run')], [count, 'Stop', 'waiting']);
		await fileService.writeFile(FIRMWARE_RESOURCE, VSBuffer.fromString(FIRMWARE));
		await until(() => runs.runs.length === count + 1, 'the run started with the firmware');
		assert.ok(!strip().some(line => line?.startsWith('The firmware')));
	});

	/** A printer (D189): a nozzle and its block on x and y, a bed, and a lid that no drive moves; the nozzle's trail in the colour of its filament; the block shows the hot end, and the bed a body without `most`. */
	const PRINTER = `{
		"world": 1,
		"parameters": { "x": { "value": 10, "range": [0, 200] }, "y": { "value": 10, "range": [0, 200] }, "e": 0, "lid": { "value": 0, "range": [0, 90] } },
		"objects": [
			{ "name": "nozzle", "color": "#c8a050", "at": ["x", "y", 0], "steps": [{ "name": "tip", "do": "box", "from": [-1, -1, 0], "to": [1, 1, 5] }] },
			{ "name": "block", "color": "#c0c4c8", "at": ["x", "y", 5], "steps": [{ "name": "body", "do": "box", "from": [-5, -5, 0], "to": [5, 5, 8] }] },
			{ "name": "bed", "color": "#202020", "steps": [{ "name": "plate", "do": "box", "from": [0, 0, -3], "to": [100, 100, 0] }] },
			{ "name": "pcb", "board": "conveyor.board.json", "at": [150, 0, 0] }
		],
		"drives": [{ "part": "pcb.UX", "joint": "x", "per": 40 }, { "part": "pcb.UY", "joint": "y", "per": 40 }, { "part": "pcb.UE", "joint": "e", "per": 40 }],
		"trails": [{ "object": "nozzle", "while": "e", "color": "#ff8c1a" }],
		"heats": [{ "object": "block", "body": "pcb.hotend" }, { "object": "bed", "body": "pcb.bed" }]
	}`;
	const PRINTER_STARTED: IBaseHalfWorldRunStartedData = {
		boards: [{ object: 'pcb', chip: { part: 'U1', is: 'atmega2560', clock: 16000000 }, powered: true, lights: [] }],
		driven: ['x', 'y', 'e'],
		numbers: [{ of: 'pcb.hotend', kind: 'celsius', value: 25, on: false }, { of: 'pcb.bed', kind: 'celsius', value: 55, on: false }, { of: 'e', kind: 'joint', value: 0 }],
		findings: [],
		bodies: [{ of: 'pcb.hotend', most: 285 }, { of: 'pcb.bed' }],
		air: 25,
		moving: [],
		byHand: []
	};
	/** Points as a frame tells them: four numbers each, the last 1 where the point begins a polyline. */
	const told = (...points: readonly (readonly number[])[]) => new Float32Array(points.flat());

	test('a body\'s row shows its temperature, with a flame while a heater of it is on; an object that shows a body is drawn by its share of the way from the air to the body\'s most, and in its own colour after Stop; a body without most is a quiet line (D189)', async () => {
		const { root, scene, begin, numbers, strip, run, until } = await open(PRINTER);
		const started = await begin(PRINTER_STARTED);
		const flame = (body: string) => root.querySelector(`.basehalf-world-view-run-row[data-of="celsius ${body}"] .basehalf-world-view-run-heater`)!;
		assert.deepStrictEqual([numbers(), flame('pcb.hotend').classList.contains('on'), scene.heats, root.getAttribute('data-world-heats')], [['pcb.hotend25.0 °C', 'pcb.bed55.0 °C', 'e0'], false, [{ body: 1, share: 0 }], 'block:0']);
		assert.ok(strip().includes('bed: pcb.bed has no "most", and is not drawn by its heat: give it the most it takes'), JSON.stringify(strip()));
		started.events.frame(frameOf({ numbers: [{ of: 'pcb.hotend', kind: 'celsius', value: 155, on: true }] }));
		// Half the way from the air to its most: the block is drawn half toward the colour of heat.
		assert.deepStrictEqual([numbers()[0], flame('pcb.hotend').classList.contains('on'), flame('pcb.hotend').parentElement!.getAttribute('aria-label'), scene.heats, root.getAttribute('data-world-heats')],
			['pcb.hotend155.0 °C', true, 'pcb.hotend 155.0 °C, heater on', [{ body: 1, share: 0.5 }], 'block:0.5']);
		started.events.frame(frameOf({ numbers: [{ of: 'pcb.hotend', kind: 'celsius', value: 300.5, on: false }] }));
		assert.deepStrictEqual([numbers()[0], flame('pcb.hotend').classList.contains('on'), scene.heats], ['pcb.hotend300.5 °C', false, [{ body: 1, share: 1 }]]);
		// Stop: the block in its own colour, the rows and the line gone.
		run().click();
		await until(() => started.disposed, 'the run stopped');
		await nextFrame();
		assert.deepStrictEqual([scene.heats, root.getAttribute('data-world-heats'), numbers(), strip().some(line => line?.includes('has no "most"'))], [[], null, [], false]);
	});

	test('a trail\'s points are added to its buffer as they are told, in its colour; it stays after Stop, Run draws on after it, a new start puts it back as it was at Run, and the Reset of a joint a drive moves and Arrange take it away (D189)', async () => {
		const { root, scene, begin, run, until, fileService, runs, jointOf, sliderOf, key, word } = await open(PRINTER);
		let started = await begin(PRINTER_STARTED);
		started.events.frame(frameOf({ trails: { nozzle: { kept: told([10, 10, 0.25, 1]), open: told([30, 10, 0.25, 0], [30, 20, 0.25, 0]) } } }));
		assert.deepStrictEqual([scene.trails.map(trail => [trail.count, trail.color]), scene.polylines(0), root.getAttribute('data-world-trails')], [[[3, [255, 140, 26]]], [[[10, 10, 0.25], [30, 10, 0.25], [30, 20, 0.25]]], 'nozzle 3 1 10,10,0.25 30,20,0.25']);
		// The corner is kept and the side goes on: the scene takes again only the points from the corner on, and the one after the last.
		const taken = scene.taken.length;
		started.events.frame(frameOf({ joints: { x: 30, y: 30 }, trails: { nozzle: { kept: told([30, 10, 0.25, 0], [30, 30, 0.25, 0]), open: told() } } }));
		assert.deepStrictEqual([scene.taken.slice(taken), scene.polylines(0)], [[{ trail: 0, from: 1, to: 4 }], [[[10, 10, 0.25], [30, 10, 0.25], [30, 30, 0.25]]]]);
		// Stop: the trail stays with the world where the run left it.
		run().click();
		await until(() => started.disposed, 'the run stopped');
		assert.deepStrictEqual([scene.trails[0].count, root.getAttribute('data-world-trails')], [3, 'nozzle 3 1 10,10,0.25 30,30,0.25']);
		// Run again: the next run's trail is drawn after it.
		started = await begin(PRINTER_STARTED);
		started.events.frame(frameOf({ trails: { nozzle: { kept: told([10, 10, 0.5, 1], [30, 10, 0.5, 0]), open: told() } } }));
		assert.deepStrictEqual(scene.polylines(0), [[[10, 10, 0.25], [30, 10, 0.25], [30, 30, 0.25]], [[10, 10, 0.5], [30, 10, 0.5]]]);
		// A new start, on a change of the firmware: the trail as it was at Run.
		await fileService.writeFile(FIRMWARE_RESOURCE, VSBuffer.fromString(`${FIRMWARE}\n`));
		await until(() => runs.runs.length === 3, 'the run started again');
		assert.deepStrictEqual(scene.polylines(0), [[[10, 10, 0.25], [30, 10, 0.25], [30, 30, 0.25]]]);
		runs.last!.events.started(PRINTER_STARTED);
		runs.last!.events.frame(frameOf({ joints: { x: 40 } }));
		run().click();
		await until(() => runs.last!.disposed, 'the run stopped');
		// The Reset of a joint that no drive moves leaves the trail; that of a joint a drive moves takes it away.
		sliderOf('lid').focus();
		key('End', {}, sliderOf('lid'));
		jointOf('lid').querySelector<HTMLButtonElement>('[data-testid="world-joint-reset"]')!.click();
		await nextFrame();
		assert.strictEqual(scene.trails[0].count, 3);
		jointOf('x').querySelector<HTMLButtonElement>('[data-testid="world-joint-reset"]')!.click();
		await nextFrame();
		assert.deepStrictEqual([scene.trails[0].count, root.getAttribute('data-world-trails')], [0, null]);
		// A trail drawn and nothing moved: Arrange takes the trail away.
		started = await begin(PRINTER_STARTED);
		started.events.frame(frameOf({ trails: { nozzle: { kept: told([10, 10, 0.25, 1]), open: told([12, 10, 0.25, 0]) } } }));
		run().click();
		await until(() => started.disposed, 'the run stopped');
		assert.strictEqual(scene.trails[0].count, 2);
		word('arrange').click();
		assert.deepStrictEqual([scene.trails[0].count, root.getAttribute('data-world-trails')], [0, null]);
	});

	test('a trail that came to the 100,000 points a trail is drawn with is said in a quiet line while the world runs (D189)', async () => {
		const { scene, begin, strip } = await open(PRINTER);
		const started = await begin(PRINTER_STARTED);
		const many = new Float32Array(100_000 * 4);
		for (let point = 0; point < 100_000; point++) {
			many.set([10 + point % 200 * 0.1, 10 + Math.floor(point / 200) * 0.1, 0.25, point === 0 ? 1 : 0], point * 4);
		}
		started.events.frame(frameOf({ trails: { nozzle: { kept: many, open: told([1, 1, 0.25, 0]) } } }));
		assert.deepStrictEqual([scene.trails[0].count, strip().filter(line => line?.includes('its trail is drawn'))], [100_000, ['nozzle: its trail is drawn to its first 100,000 points']]);
	});

	test('each serial port of an ATmega2560 has its field from the start, one line each until its port sends, and Enter sends to its port (D189)', async () => {
		const { root, begin, key } = await open(PRINTER);
		const started = await begin(PRINTER_STARTED);
		const entries = () => [...root.querySelectorAll<HTMLElement>('.basehalf-world-view-serial')];
		assert.deepStrictEqual(entries().map(entry => [entry.querySelector('.basehalf-world-view-serial-label')?.textContent, entry.querySelector<HTMLInputElement>('[data-testid="world-serial-field"]')?.placeholder, entry.classList.contains('quiet')]), [
			['pcb: U1.PE1', 'Send to U1.PE0', true], ['pcb: U1.PD3', 'Send to U1.PD2', true], ['pcb: U1.PH1', 'Send to U1.PH0', true], ['pcb: U1.PJ1', 'Send to U1.PJ0', true]
		]);
		started.events.frame(frameOf({ serial: [{ board: 'pcb', pin: 'U1.PH1', baud: 115200, text: 'ok\n' }] }));
		assert.deepStrictEqual(entries().map(entry => entry.classList.contains('quiet')), [true, true, false, true]);
		const field = entries()[3].querySelector<HTMLInputElement>('[data-testid="world-serial-field"]')!;
		field.focus();
		field.value = 'M115';
		key('Enter', {}, field);
		assert.deepStrictEqual(started.sent, [{ board: 'pcb', text: 'M115\n', pin: 'PJ0' }]);
	});

	/** The printer with its bed on y under the nozzle on x (D190): the nozzle's print is made on the bed, and its line in the world. */
	const MOVING = PRINTER
		.replace('"at": ["x", "y", 0], "steps": [{ "name": "tip"', '"at": ["x", 0, 0], "steps": [{ "name": "tip"')
		.replace('{ "name": "bed", "color": "#202020", "steps"', '{ "name": "bed", "color": "#202020", "at": [0, "y", 0], "steps"')
		.replace('"trails": [{ "object": "nozzle", "while": "e", "color": "#ff8c1a" }]', '"trails": [{ "name": "print", "object": "nozzle", "while": "e", "on": "bed", "color": "#ff8c1a" }, { "object": "nozzle", "while": "e" }]');

	test('a trail made on an object is drawn through the placement that poses the object, and moves with it; two trails of one object are drawn apart by their names, each in its colour (D190)', async () => {
		const { root, scene, begin, run, until } = await open(MOVING);
		const started = await begin(PRINTER_STARTED);
		started.events.frame(frameOf({ joints: { y: 30 }, trails: { print: { kept: told([10, 10, 0.2, 1], [30, 10, 0.2, 0]), open: told() }, nozzle: { kept: told([10, 0, 0.2, 1], [30, 0, 0.2, 0]), open: told() } } }));
		await nextFrame();
		// The print is in the bed's coordinates, drawn where the bed stands at y = 30; the nozzle's line is in the world's.
		assert.deepStrictEqual(scene.trails.map(trail => [trail.color, trail.place]), [[[255, 140, 26], [1, 0, 0, 0, 0, 1, 0, 30, 0, 0, 1, 0]], [[200, 160, 80], undefined]]);
		assert.strictEqual(root.getAttribute('data-world-trails'), 'print 2 1 10,10,0.2 30,10,0.2 nozzle 2 1 10,0,0.2 30,0,0.2');
		started.events.frame(frameOf({ joints: { y: 50 } }));
		await nextFrame();
		assert.deepStrictEqual(scene.trails[0].place, [1, 0, 0, 0, 0, 1, 0, 50, 0, 0, 1, 0]);
		// After Stop the print stays with the bed where the run left it.
		run().click();
		await until(() => started.disposed, 'the run stopped');
		await nextFrame();
		assert.deepStrictEqual([scene.trails[0].count, scene.trails[0].place], [2, [1, 0, 0, 0, 0, 1, 0, 50, 0, 0, 1, 0]]);
	});

	test('Send File… sends the lines of the file picked to its port a line at a time after each ok, the line under the field says what was sent, Stop Sending stops it, and a file that cannot be sent is said (D190)', async () => {
		const { root, begin, until, fileService, dialog, run } = await open(PRINTER);
		const started = await begin(PRINTER_STARTED);
		const entry = root.querySelectorAll<HTMLElement>('.basehalf-world-view-serial')[0];
		const button = entry.querySelector<HTMLButtonElement>('[data-testid="world-serial-file"]')!;
		const line = () => entry.querySelector('[data-testid="world-serial-status"]')!;
		assert.deepStrictEqual([button.textContent, line().classList.contains('hidden')], ['Send File\u2026', true]);
		const job = WORLD_RESOURCE.with({ path: '/device/job.gcode' });
		await fileService.writeFile(job, VSBuffer.fromString('G28\n\nG1 X10\r\nM84\n'));
		dialog.picked = job;
		button.click();
		await until(() => started.streamed.length === 1, 'the file was sent');
		assert.deepStrictEqual(started.streamed, [{ board: 'pcb', pin: 'PE0', lines: [{ line: 1, text: 'G28' }, { line: 3, text: 'G1 X10' }, { line: 4, text: 'M84' }], after: 'ok', file: 'job.gcode' }]);
		assert.deepStrictEqual([line().textContent, button.textContent], ['job.gcode: 0 of 3 lines', 'Stop Sending']);
		started.events.frame(frameOf({ streams: [{ board: 'pcb', pin: 'U1.PE0', sent: 2, lines: 3, waiting: { line: 3, text: 'G1 X10' } }] }));
		assert.strictEqual(line().textContent, 'job.gcode: 2 of 3 lines sent\nwaiting for ok: G1 X10');
		button.click();
		assert.deepStrictEqual(started.stopped, [{ board: 'pcb', pin: 'PE0' }]);
		started.events.frame(frameOf({ streams: [{ board: 'pcb', pin: 'U1.PE0', sent: 2, lines: 3, waiting: { line: 3, text: 'G1 X10' }, ended: 'stopped' }] }));
		assert.deepStrictEqual([line().textContent, button.textContent], ['job.gcode: stopped after 2 of 3 lines', 'Send File\u2026']);
		// Sent again, and answered to its end.
		button.click();
		await until(() => started.streamed.length === 2, 'the file was sent again');
		started.events.frame(frameOf({ streams: [{ board: 'pcb', pin: 'U1.PE0', sent: 3, lines: 3, ended: 'answered' }] }));
		assert.deepStrictEqual([line().textContent, button.textContent], ['job.gcode: 3 lines sent, each answered', 'Send File\u2026']);
		// A character that is no byte is said under the field, and nothing goes.
		const wide = WORLD_RESOURCE.with({ path: '/device/wide.gcode' });
		await fileService.writeFile(wide, VSBuffer.fromString('M117 €5\n'));
		dialog.picked = wide;
		button.click();
		await until(() => !entry.querySelector('.basehalf-world-view-serial-problem')!.classList.contains('hidden'), 'the problem was said');
		assert.deepStrictEqual([started.streamed.length, entry.querySelector('.basehalf-world-view-serial-problem')!.textContent], [2, 'Each character is sent as one byte, and "€" in wide.gcode has a code above 255.']);
		// After Stop the field and its button go, and what was sent stays.
		run().click();
		await until(() => started.disposed, 'the run stopped');
		assert.deepStrictEqual([entry.querySelector('.basehalf-world-view-serial-send')!.classList.contains('hidden'), line().textContent], [true, 'job.gcode: 3 lines sent, each answered']);
	});

	test('a world without a board has no switch and no Run, and closing the view ends the run', async () => {
		const plain = await createWorldView(store, JSON.stringify({ world: 1, objects: [{ name: 'box', steps: [{ name: 'body', do: 'box', from: [0, 0, 0], to: [10, 10, 10] }] }] }));
		await plain.view.open(plain.state);
		await plain.until(() => plain.root.getAttribute('data-world-state') === 'built', 'the world built');
		assert.deepStrictEqual(['world-run', 'world-states'].map(testId => plain.root.querySelector(`[data-testid="${testId}"]`)!.classList.contains('hidden')), [true, true]);
		assert.deepStrictEqual([plain.root.getAttribute('data-world-mode'), plain.scene.ground], ['arrange', true]);
		const { view, begin } = await open();
		const started = await begin();
		view.dispose();
		assert.strictEqual(started.disposed, true);
	});
});
