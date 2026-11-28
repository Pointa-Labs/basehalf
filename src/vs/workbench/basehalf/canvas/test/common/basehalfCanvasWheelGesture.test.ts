/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import * as assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import {
	BASEHALF_CANVAS_WHEEL_BUSY_GRACE_MS,
	BASEHALF_CANVAS_WHEEL_GESTURE_QUIET_MS,
	BaseHalfCanvasWheelGestures,
	IBaseHalfCanvasWheelExtent,
	baseHalfCanvasWheelAfterQuietTime,
	baseHalfCanvasWheelContentPosition,
	baseHalfCanvasWheelMovesContent,
	baseHalfCanvasWheelZoomFactor,
	baseHalfCanvasWheelZooms,
	readBaseHalfCanvasWheel
} from '../../common/basehalfCanvasWheelGesture.js';

suite('BaseHalfCanvasWheelGesture', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	/** A note in the middle of its text. */
	const middle: IBaseHalfCanvasWheelExtent = { position: 500, max: 1000 };

	interface ITestWheel {
		/** The quiet time has passed since the event before this one. */
		readonly afterQuietTime?: boolean;
		/** What is under the pointer: a card's path, `editor` for a surface that takes the wheel, or the empty canvas. */
		readonly on?: string;
		readonly deltaX?: number;
		readonly deltaY?: number;
		readonly buttonHeld?: boolean;
		/** The zoom key is held. */
		readonly zoomKey?: boolean;
		/** The setting says that the wheel zooms, when this event is asked for it: at the first event of a gesture. */
		readonly wheelZooms?: boolean;
	}

	/**
	 * Runs wheel events over cards whose notes are at `notes`, and says what
	 * each one moved. `tables` gives the table of a note that a gesture on that
	 * note begins on.
	 */
	function run(notes: Record<string, IBaseHalfCanvasWheelExtent | undefined>, events: readonly ITestWheel[], tables: Record<string, IBaseHalfCanvasWheelExtent | undefined> = {}): string[] {
		const gestures = new BaseHalfCanvasWheelGestures();
		return events.map(event => {
			if (event.afterQuietTime) {
				gestures.end();
			}
			const step = gestures.step(
				{ deltaX: event.deltaX ?? 0, deltaY: event.deltaY ?? 0, zoomKey: event.zoomKey },
				() => ({ ownScroll: event.on === 'editor', card: event.on === 'editor' ? undefined : event.on, buttonHeld: event.buttonHeld === true, wheelZooms: event.wheelZooms }),
				card => notes[card],
				card => tables[card]
			);
			switch (step.kind) {
				case 'scroll': return `${step.card} ${step.deltaY}`;
				case 'scrollSideways': return `table of ${step.card} ${step.deltaX}`;
				case 'pan': return `canvas ${step.deltaX},${step.deltaY}${step.held ? ' held' : ''}`;
				case 'zoom': return `zoom ${step.factor.toFixed(4)}`;
				default: return step.kind;
			}
		});
	}

	test('a gesture belongs to what the pointer was on when it began, until the quiet time has passed', () => {
		assert.deepStrictEqual({
			noteGestureLeavesTheNote: run({ 'a.md': middle }, [{ on: 'a.md', deltaY: 30 }, { deltaY: 30 }, { on: 'editor', deltaY: 30 }]),
			canvasGestureReachesANote: run({ 'a.md': middle }, [{ deltaY: 30 }, { on: 'a.md', deltaY: 30 }, { on: 'editor', deltaY: 30 }]),
			surfaceGestureLeavesTheSurface: run({ 'a.md': middle }, [{ on: 'editor', deltaY: 30 }, { on: 'a.md', deltaY: 30 }]),
			// The pan ended with the note under the pointer: the next scroll begins on the note.
			aNewGestureOnTheNote: run({ 'a.md': middle }, [{ deltaY: 30 }, { on: 'a.md', deltaY: 30 }, { afterQuietTime: true, on: 'a.md', deltaY: 30 }]),
			aNewGestureOnTheCanvas: run({ 'a.md': middle }, [{ on: 'a.md', deltaY: 30 }, { afterQuietTime: true, deltaY: 30 }])
		}, {
			noteGestureLeavesTheNote: ['a.md 30', 'a.md 30', 'a.md 30'],
			canvasGestureReachesANote: ['canvas 0,30', 'canvas 0,30', 'canvas 0,30'],
			surfaceGestureLeavesTheSurface: ['leave', 'leave'],
			aNewGestureOnTheNote: ['canvas 0,30', 'canvas 0,30', 'a.md 30'],
			aNewGestureOnTheCanvas: ['a.md 30', 'canvas 0,30']
		});
	});

	test('a gesture on a note is held until it shows its direction', () => {
		assert.deepStrictEqual({
			// The first events of a trackpad ask for a pixel or two, sometimes sideways.
			downAfterASidewaysPixel: run({ 'a.md': middle }, [{ on: 'a.md', deltaX: 1 }, { deltaY: 1 }, { deltaY: 3 }, { deltaY: 8 }]),
			sidewaysAfterAPixelDown: run({ 'a.md': middle }, [{ on: 'a.md', deltaY: 1 }, { deltaX: 2 }, { deltaX: 6 }, { deltaX: 9, deltaY: 1 }]),
			tooSmallToTell: run({ 'a.md': middle }, [{ on: 'a.md', deltaY: 1 }, { deltaY: 1 }, { afterQuietTime: true, on: 'a.md', deltaY: 30 }]),
			oneNotchOfAMouseWheel: run({ 'a.md': middle }, [{ on: 'a.md', deltaY: -100 }]),
			evenly: run({ 'a.md': middle }, [{ on: 'a.md', deltaX: 30, deltaY: 30 }])
		}, {
			downAfterASidewaysPixel: ['hold', 'hold', 'a.md 4', 'a.md 8'],
			sidewaysAfterAPixelDown: ['hold', 'hold', 'canvas 8,1 held', 'canvas 9,1'],
			tooSmallToTell: ['hold', 'hold', 'a.md 30'],
			oneNotchOfAMouseWheel: ['a.md -100'],
			evenly: ['canvas 30,30']
		});
	});

	test('the canvas pans when the note under the pointer cannot move that way', () => {
		assert.deepStrictEqual({
			upAtTheTop: run({ 'a.md': { position: 0, max: 1000 } }, [{ on: 'a.md', deltaY: -30 }]),
			downAtTheBottom: run({ 'a.md': { position: 999.5, max: 1000 } }, [{ on: 'a.md', deltaY: 30 }]),
			// The note at its end handed the gesture to the canvas. It takes the next one that it can follow.
			backFromTheBottom: run({ 'a.md': { position: 1000, max: 1000 } }, [{ on: 'a.md', deltaY: 30 }, { afterQuietTime: true, on: 'a.md', deltaY: -30 }]),
			aNoteThatFits: run({ 'a.md': { position: 0, max: 0 } }, [{ on: 'a.md', deltaY: 30 }]),
			aCardWithoutANote: run({}, [{ on: 'folder', deltaY: 30 }]),
			aButtonIsHeld: run({ 'a.md': middle }, [{ on: 'a.md', deltaY: 30, buttonHeld: true }])
		}, {
			upAtTheTop: ['canvas 0,-30'],
			downAtTheBottom: ['canvas 0,30'],
			backFromTheBottom: ['canvas 0,30', 'a.md -30'],
			aNoteThatFits: ['canvas 0,30'],
			aCardWithoutANote: ['canvas 0,30'],
			aButtonIsHeld: ['canvas 0,30']
		});
	});

	test('a sideways gesture that begins on a wide table scrolls the table', () => {
		/** A table in the middle of its columns. */
		const table: IBaseHalfCanvasWheelExtent = { position: 100, max: 300 };
		const fits: IBaseHalfCanvasWheelExtent = { position: 0, max: 0 };
		assert.deepStrictEqual({
			// The table keeps the gesture, and the vertical part of its events is dropped.
			sideways: run({ 'a.md': middle }, [{ on: 'a.md', deltaX: 30 }, { deltaX: 20, deltaY: 50 }, { on: 'editor', deltaX: 10 }], { 'a.md': table }),
			downOnTheTable: run({ 'a.md': middle }, [{ on: 'a.md', deltaY: 30 }, { deltaX: 30 }], { 'a.md': table }),
			held: run({ 'a.md': middle }, [{ on: 'a.md', deltaY: 1 }, { deltaX: 2 }, { deltaX: 6 }], { 'a.md': table }),
			// A note that fits its card still has a table to scroll, and nothing to scroll down.
			inANoteThatFits: run({ 'a.md': fits }, [{ on: 'a.md', deltaX: 30 }, { afterQuietTime: true, on: 'a.md', deltaY: 30 }], { 'a.md': table }),
			leftAtTheLeftEnd: run({ 'a.md': middle }, [{ on: 'a.md', deltaX: -30 }], { 'a.md': { position: 0, max: 300 } }),
			rightAtTheRightEnd: run({ 'a.md': middle }, [{ on: 'a.md', deltaX: 30 }], { 'a.md': { position: 299.5, max: 300 } }),
			aTableThatFits: run({ 'a.md': fits }, [{ on: 'a.md', deltaX: 30 }], { 'a.md': fits }),
			outsideTheTable: run({ 'a.md': middle }, [{ on: 'a.md', deltaX: 30 }]),
			aButtonIsHeld: run({ 'a.md': middle }, [{ on: 'a.md', deltaX: 30, buttonHeld: true }], { 'a.md': table })
		}, {
			sideways: ['table of a.md 30', 'table of a.md 20', 'table of a.md 10'],
			downOnTheTable: ['a.md 30', 'a.md 0'],
			held: ['hold', 'hold', 'table of a.md 8'],
			inANoteThatFits: ['table of a.md 30', 'canvas 0,30'],
			leftAtTheLeftEnd: ['canvas -30,0'],
			rightAtTheRightEnd: ['canvas 30,0'],
			aTableThatFits: ['canvas 30,0'],
			outsideTheTable: ['canvas 30,0'],
			aButtonIsHeld: ['canvas 30,0']
		});
	});

	test('an event without movement goes on with a gesture and never starts one', () => {
		assert.deepStrictEqual({
			first: run({ 'a.md': middle }, [{}, { on: 'a.md', deltaY: 30 }]),
			inside: run({ 'a.md': middle }, [{ on: 'a.md', deltaY: 30 }, {}, { deltaY: 30 }])
		}, {
			first: ['leave', 'a.md 30'],
			inside: ['a.md 30', 'a.md 0', 'a.md 30']
		});
	});

	test('a gesture moves nothing once its card shows no note', () => {
		const notes: Record<string, IBaseHalfCanvasWheelExtent | undefined> = { 'a.md': middle };
		const gestures = new BaseHalfCanvasWheelGestures();
		const step = () => gestures.step({ deltaX: 0, deltaY: 30 }, () => ({ ownScroll: false, card: 'a.md', buttonHeld: false }), card => notes[card], () => undefined).kind;

		const shown = step();
		notes['a.md'] = undefined;

		assert.deepStrictEqual([shown, step(), step()], ['scroll', 'hold', 'hold']);
	});

	test('a gesture of the canvas moves it or zooms it as the setting says, and the zoom key makes it the other', () => {
		assert.deepStrictEqual({
			rule: [baseHalfCanvasWheelZooms(false, false), baseHalfCanvasWheelZooms(false, true), baseHalfCanvasWheelZooms(true, false), baseHalfCanvasWheelZooms(true, true)],
			moves: run({}, [{ deltaY: 100 }, { deltaY: -100 }]),
			movesWithTheKey: run({}, [{ deltaY: 100, zoomKey: true }, { deltaY: -100, zoomKey: true }]),
			zooms: run({}, [{ deltaY: 100, wheelZooms: true }, { deltaY: -100 }]),
			zoomsWithTheKey: run({}, [{ deltaY: 100, wheelZooms: true, zoomKey: true }, { deltaY: -100, zoomKey: true }])
		}, {
			rule: [false, true, true, false],
			moves: ['canvas 0,100', 'canvas 0,-100'],
			// 100 pixels down make the canvas 13% smaller, 100 up 15% larger: the rate the wheel with the key had.
			movesWithTheKey: ['zoom 0.8706', 'zoom 1.1487'],
			zooms: ['zoom 0.8706', 'zoom 1.1487'],
			zoomsWithTheKey: ['canvas 0,100', 'canvas 0,-100']
		});
	});

	test('an event that zooms: small ones add up to a large one, none zooms by more than the square root of two, and a sideways one moves the canvas sideways', () => {
		const thirtySmall = Array.from({ length: 30 }, () => baseHalfCanvasWheelZoomFactor(4)).reduce((zoom, factor) => zoom * factor, 1);
		assert.deepStrictEqual({
			thirtySmall: thirtySmall.toFixed(6),
			oneLarge: baseHalfCanvasWheelZoomFactor(120).toFixed(6),
			noMovement: baseHalfCanvasWheelZoomFactor(0),
			largest: [baseHalfCanvasWheelZoomFactor(250), baseHalfCanvasWheelZoomFactor(1200), baseHalfCanvasWheelZoomFactor(-1200)].map(factor => factor.toFixed(4)),
			// What Shift with a wheel sends, a wheel that tilts, and two fingers that drift while they zoom.
			sideways: run({}, [{ deltaX: 100, wheelZooms: true }, { deltaX: -30, deltaY: 10 }, { deltaX: 3, deltaY: 40 }, { deltaX: 40, deltaY: 40 }]),
			sidewaysWithTheKey: run({}, [{ deltaX: 100, zoomKey: true }])
		}, {
			thirtySmall: '0.846745',
			oneLarge: '0.846745',
			noMovement: 1,
			largest: ['0.7071', '0.7071', '1.4142'],
			sideways: ['canvas 100,0', 'canvas -30,0', 'zoom 0.9461', 'zoom 0.9461'],
			sidewaysWithTheKey: ['canvas 100,0']
		});
	});

	test('with the wheel that zooms, a gesture belongs to what the pointer was on as ever: a note is read, and the canvas zooms where it would have moved', () => {
		assert.deepStrictEqual({
			onANote: run({ 'a.md': middle }, [{ on: 'a.md', deltaY: 30, wheelZooms: true }, { deltaY: 30 }, { on: 'editor', deltaY: 30 }]),
			fromTheCanvasOverANote: run({ 'a.md': middle }, [{ deltaY: 30, wheelZooms: true }, { on: 'a.md', deltaY: 30 }, { on: 'editor', deltaY: 30 }]),
			onASurface: run({}, [{ on: 'editor', deltaY: 30, wheelZooms: true }]),
			downAtTheBottom: run({ 'a.md': { position: 1000, max: 1000 } }, [{ on: 'a.md', deltaY: 30, wheelZooms: true }]),
			aNoteThatFits: run({ 'a.md': { position: 0, max: 0 } }, [{ on: 'a.md', deltaY: 30, wheelZooms: true }]),
			// The small first events on a note are held, and the canvas zooms by their sum.
			heldThenBeyondTheEnd: run({ 'a.md': { position: 1000, max: 1000 } }, [{ on: 'a.md', deltaY: 1, wheelZooms: true }, { deltaY: 2 }, { deltaY: 3 }, { deltaY: 4 }]),
			heldThenSideways: run({ 'a.md': middle }, [{ on: 'a.md', deltaY: 1, wheelZooms: true }, { deltaX: 2 }, { deltaX: 6 }]),
			aButtonIsHeld: run({ 'a.md': middle }, [{ on: 'a.md', deltaY: 30, buttonHeld: true, wheelZooms: true }])
		}, {
			onANote: ['a.md 30', 'a.md 30', 'a.md 30'],
			fromTheCanvasOverANote: ['zoom 0.9593', 'zoom 0.9593', 'zoom 0.9593'],
			onASurface: ['leave'],
			downAtTheBottom: ['zoom 0.9593'],
			aNoteThatFits: ['zoom 0.9593'],
			heldThenBeyondTheEnd: ['hold', 'hold', 'zoom 0.9917', 'zoom 0.9945'],
			heldThenSideways: ['hold', 'hold', 'canvas 8,0 held'],
			aButtonIsHeld: ['zoom 0.9593']
		});
	});

	test('with the zoom key the gesture is the canvas\'s also on a long note, and a surface that takes the wheel keeps its own', () => {
		assert.deepStrictEqual({
			onANote: run({ 'a.md': middle }, [{ on: 'a.md', deltaY: 100, zoomKey: true }]),
			onANoteWithTheWheelThatZooms: run({ 'a.md': middle }, [{ on: 'a.md', deltaY: 100, zoomKey: true, wheelZooms: true }]),
			onASurface: run({}, [{ on: 'editor', deltaY: 100, zoomKey: true }])
		}, {
			onANote: ['zoom 0.8706'],
			onANoteWithTheWheelThatZooms: ['canvas 0,100'],
			onASurface: ['leave']
		});
	});

	test('the zoom key pressed or released starts a new gesture, and a change of the setting does not', () => {
		assert.deepStrictEqual({
			// The key acts on the next event, and the new gesture belongs to what the pointer is on then.
			keyDownInAMove: run({ 'a.md': middle }, [{ deltaY: 30 }, { on: 'a.md', deltaY: 30, zoomKey: true }, { on: 'a.md', deltaY: 30, zoomKey: true }]),
			keyUpInAZoom: run({ 'a.md': middle }, [{ deltaY: 30, zoomKey: true }, { deltaY: 30 }, { on: 'a.md', deltaY: 30 }]),
			keyUpOverANote: run({ 'a.md': middle }, [{ on: 'a.md', deltaY: 30, zoomKey: true }, { on: 'a.md', deltaY: 30 }]),
			// The setting is asked at the first event only: the gesture that runs goes on as it began.
			settingChangedInAMove: run({}, [{ deltaY: 30 }, { deltaY: 30, wheelZooms: true }, { afterQuietTime: true, deltaY: 30, wheelZooms: true }]),
			settingChangedInAZoom: run({}, [{ deltaY: 30, wheelZooms: true }, { deltaY: 30, wheelZooms: false }, { afterQuietTime: true, deltaY: 30, wheelZooms: false }])
		}, {
			keyDownInAMove: ['canvas 0,30', 'zoom 0.9593', 'zoom 0.9593'],
			keyUpInAZoom: ['zoom 0.9593', 'canvas 0,30', 'canvas 0,30'],
			keyUpOverANote: ['zoom 0.9593', 'a.md 30'],
			settingChangedInAMove: ['canvas 0,30', 'canvas 0,30', 'zoom 0.9593'],
			settingChangedInAZoom: ['zoom 0.9593', 'zoom 0.9593', 'canvas 0,30']
		});
	});

	test('a gesture ends by a timer that fires on time, and not by one that a busy window held up', () => {
		const quiet = BASEHALF_CANVAS_WHEEL_GESTURE_QUIET_MS;
		const grace = BASEHALF_CANVAS_WHEEL_BUSY_GRACE_MS;
		/** Says when the gesture ended, with timers that fire at `fireTimes`, and which waits were set. */
		function run(fireTimes: readonly number[], disposeAt?: number): { readonly ended: number | undefined; readonly waits: number[] } {
			let now = 0;
			let pending: (() => void) | undefined;
			let ended: number | undefined;
			const waits: number[] = [];
			const store = baseHalfCanvasWheelAfterQuietTime({
				now: () => now,
				setTimeout: (handler, ms) => {
					waits.push(ms);
					pending = handler;
					return handler;
				},
				clearTimeout: handler => {
					if (pending === handler) {
						pending = undefined;
					}
				}
			}, () => ended = now);
			for (const time of fireTimes) {
				now = time;
				if (time === disposeAt) {
					store.dispose();
				}
				const handler = pending;
				pending = undefined;
				handler?.();
			}
			store.dispose();
			return { ended, waits };
		}

		assert.deepStrictEqual({
			onTime: run([quiet]),
			aLittleLate: run([quiet + 10]),
			// The window was busy for 400 ms. The grace time passes without a wheel event.
			heldUp: run([quiet + 400, quiet + 400 + grace]),
			// It was busy again when the grace time ran out.
			heldUpTwice: run([quiet + 400, quiet + 900, quiet + 900 + grace]),
			// A wheel event came in during the grace time and took the timer away.
			wheelEventInTheGraceTime: run([quiet + 400, quiet + 400 + grace], quiet + 400 + grace)
		}, {
			onTime: { ended: quiet, waits: [quiet] },
			aLittleLate: { ended: quiet + 10, waits: [quiet] },
			heldUp: { ended: quiet + 400 + grace, waits: [quiet, grace] },
			heldUpTwice: { ended: quiet + 900 + grace, waits: [quiet, grace, grace] },
			wheelEventInTheGraceTime: { ended: undefined, waits: [quiet, grace] }
		});
	});

	test('content moves for a vertical scroll that does not point beyond its end', () => {
		const top = { position: 0, max: 100 };
		const bottom = { position: 99.5, max: 100 };
		assert.deepStrictEqual({
			mostlyVertical: baseHalfCanvasWheelMovesContent({ deltaX: 3, deltaY: -4 }, { position: 50, max: 100 }),
			sideways: baseHalfCanvasWheelMovesContent({ deltaX: 4, deltaY: 0 }, { position: 50, max: 100 }),
			upAtTop: baseHalfCanvasWheelMovesContent({ deltaX: 0, deltaY: -4 }, top),
			downAtTop: baseHalfCanvasWheelMovesContent({ deltaX: 0, deltaY: 4 }, top),
			downAtBottom: baseHalfCanvasWheelMovesContent({ deltaX: 0, deltaY: 4 }, bottom),
			upAtBottom: baseHalfCanvasWheelMovesContent({ deltaX: 0, deltaY: -4 }, bottom)
		}, {
			mostlyVertical: true,
			sideways: false,
			upAtTop: false,
			downAtTop: true,
			downAtBottom: false,
			upAtBottom: true
		});
	});

	test('a wheel event reads as a pinch, or as a scroll in pixels with whether the zoom key is held', () => {
		const event = { deltaX: 3, deltaY: -4, deltaMode: 0, ctrlKey: false, metaKey: false, shiftKey: false };
		const withCommand = { zoomKeyIsControl: false, controlDown: false, shiftTurnsSideways: false };
		const withControl = { zoomKeyIsControl: true, controlDown: false, shiftTurnsSideways: true };
		assert.deepStrictEqual({
			scroll: readBaseHalfCanvasWheel(event, withCommand),
			// A pinch says that Ctrl is held while the zoom key is not: it is no scroll.
			pinch: readBaseHalfCanvasWheel({ ...event, ctrlKey: true }, withCommand),
			withZoomKey: readBaseHalfCanvasWheel({ ...event, metaKey: true }, withCommand),
			// Where Ctrl is the zoom key, the key itself tells a pinch from the wheel with the key.
			pinchWhereControlZooms: readBaseHalfCanvasWheel({ ...event, ctrlKey: true }, withControl),
			withControlKey: readBaseHalfCanvasWheel({ ...event, ctrlKey: true }, { ...withControl, controlDown: true }),
			// A line is 20 pixels, and Shift turns the wheel sideways where the system does not.
			lines: readBaseHalfCanvasWheel({ ...event, deltaX: 0, deltaY: 3, deltaMode: 1 }, withControl),
			sideways: readBaseHalfCanvasWheel({ ...event, deltaX: 0, deltaY: 3, deltaMode: 1, shiftKey: true }, withControl),
			shiftWhereTheSystemTurns: readBaseHalfCanvasWheel({ ...event, shiftKey: true }, withCommand)
		}, {
			scroll: { deltaX: 3, deltaY: -4, zoomKey: false },
			pinch: undefined,
			withZoomKey: { deltaX: 3, deltaY: -4, zoomKey: true },
			pinchWhereControlZooms: undefined,
			withControlKey: { deltaX: 3, deltaY: -4, zoomKey: true },
			lines: { deltaX: 0, deltaY: 60, zoomKey: false },
			sideways: { deltaX: 60, deltaY: 0, zoomKey: false },
			shiftWhereTheSystemTurns: { deltaX: 3, deltaY: -4, zoomKey: false }
		});
	});

	test('content stops at its ends', () => {
		assert.deepStrictEqual([
			baseHalfCanvasWheelContentPosition({ position: 50, max: 100 }, 12.5),
			baseHalfCanvasWheelContentPosition({ position: 50, max: 100 }, 80),
			baseHalfCanvasWheelContentPosition({ position: 50, max: 100 }, -80),
			baseHalfCanvasWheelContentPosition({ position: 50, max: -4 }, 10)
		], [62.5, 100, 0, 0]);
	});
});
