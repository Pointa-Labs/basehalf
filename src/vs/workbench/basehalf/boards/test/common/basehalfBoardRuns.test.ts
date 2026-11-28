/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { BaseHalfBoardPinState } from '../../../../../platform/basehalfBoards/common/basehalfBoardCircuit.js';
import { BaseHalfBoardChipMaker } from '../../../../../platform/basehalfBoards/common/basehalfBoardRun.js';
import { testFootprints } from '../../../../../platform/basehalfBoards/test/common/basehalfBoardTestFootprints.js';
import { BASEHALF_BOARD_RUN_BEHIND_MOST, BASEHALF_BOARD_RUN_FRAME_MS, BASEHALF_BOARD_RUN_SERIAL_MOST, BASEHALF_BOARD_RUN_SLICE_MS, BASEHALF_BOARD_RUN_TIME_MS, BaseHalfBoardRuns, IBaseHalfBoardRunsHost } from '../../common/basehalfBoardRuns.js';
import { BaseHalfBoardRunFrame, BaseHalfBoardRunReply } from '../../common/basehalfBoardWorkerProtocol.js';
import { IScriptedChipStep, scriptedTestChip, TEST_RUN_BOARD_TEXT } from './basehalfBoardTestData.js';

/**
 * What the window's worker does with a run (docs/specs/board-running.md, "A
 * run in the board view"), with its clock and its timers played by the test
 * and a microcontroller played by a script. The board's clock is 1000 cycles
 * a second, so the chip is run a cycle at a time; running a cycle takes the
 * machine as long as the test says.
 */
suite('BaseHalf boards: a run in the window\'s worker (D163)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	/** The worker's clock and timers, and what it told the window with the real time of each telling. */
	class Machine implements IBaseHalfBoardRunsHost {
		time = 0;
		/** How long the machine takes to run one cycle of the chip, in milliseconds: a quarter is four times the board's own speed. */
		cycleCost = 0.25;
		private nextTimer = 1;
		readonly timers: { readonly id: number; readonly at: number; readonly handler: () => void }[] = [];
		/** What the window was told, each with the real time of the telling and the cycles the chip had run by then. */
		readonly told: { readonly at: number; readonly cycles: number; readonly reply: BaseHalfBoardRunReply }[] = [];
		/** How long each slice took, from its timer to the timer it set for the next. */
		readonly slices: number[] = [];
		/** The most cycles the chip was asked to run at once, and the cycles it has run. */
		longestPiece = 0;
		cycles = 0;
		private firedAt: number | undefined;

		now(): number { return this.time; }
		setTimeout(handler: () => void, milliseconds: number): number {
			if (this.firedAt !== undefined) {
				this.slices.push(this.time - this.firedAt);
			}
			this.timers.push({ id: this.nextTimer, at: this.time + milliseconds, handler });
			return this.nextTimer++;
		}
		clearTimeout(timer: number): void {
			const index = this.timers.findIndex(candidate => candidate.id === timer);
			if (index >= 0) {
				this.timers.splice(index, 1);
			}
		}
		post(reply: BaseHalfBoardRunReply): void { this.told.push({ at: this.time, cycles: this.cycles, reply }); }

		/** Real time passes: the timers that come due run in their order, each at its time or when the machine is free again. */
		pass(milliseconds: number): void {
			const until = this.time + milliseconds;
			for (; ;) {
				const next = [...this.timers].sort((a, b) => a.at - b.at)[0];
				if (!next || next.at > until) {
					break;
				}
				this.timers.splice(this.timers.indexOf(next), 1);
				this.time = Math.max(this.time, next.at);
				this.firedAt = this.time;
				next.handler();
				this.firedAt = undefined;
			}
			this.time = Math.max(this.time, until);
		}

		/** A chip whose every cycle costs the machine its time. */
		chip(make: BaseHalfBoardChipMaker): BaseHalfBoardChipMaker {
			return (kind, clock, firmware, events) => {
				const chip = make(kind, clock, firmware, events);
				return {
					get cycles() { return chip.cycles; },
					pins: chip.pins,
					pin: name => chip.pin(name),
					setInput: (name, high) => chip.setInput(name, high),
					run: until => {
						const from = chip.cycles;
						chip.run(until);
						this.cycles = chip.cycles;
						this.longestPiece = Math.max(this.longestPiece, until - from);
						this.time += (until - from) * this.cycleCost;
					}
				};
			};
		}

		get frames(): { readonly at: number; readonly cycles: number; readonly frame: BaseHalfBoardRunFrame }[] {
			return this.told.flatMap(told => told.reply.type === 'basehalf.board.run.frame' ? [{ at: told.at, cycles: told.cycles, frame: told.reply }] : []);
		}
		/**
		 * Whether the board's time never skipped: every time the window was
		 * told is time the chip has run, cycle by cycle, and the chip was
		 * run a piece of a thousandth of a second at a time, so that a slice
		 * can end between two pieces.
		 */
		get everyCycle(): boolean {
			return this.frames.length > 0 && this.frames.every(told => Math.abs(told.frame.time * 1000 - told.cycles) <= 1) && this.longestPiece <= 2;
		}
		/** The strength the window was last told of a light, up to a real time. */
		strength(light: string, until = Infinity): number {
			return this.frames.filter(told => told.at <= until && told.frame.lights[light] !== undefined).at(-1)?.frame.lights[light] ?? 0;
		}
	}

	const pins = (states: Record<string, BaseHalfBoardPinState>) => states;
	/** The light's pin high from each quarter of a second to the next half, as the firmware of the tests blinks it. */
	const blink: IScriptedChipStep[] = [{ at: 0, pins: pins({ PB4: 'low', PB3: 'pullup' }) }, ...Array.from({ length: 400 }, (_, index) => ({ at: 250 * (index + 1), pins: pins({ PB4: index % 2 === 0 ? 'high' : 'low' }) }))];

	function start(script: readonly IScriptedChipStep[], more: Parameters<typeof scriptedTestChip>[1] = {}, text = TEST_RUN_BOARD_TEXT, firmware = new Uint8Array(4)) {
		const machine = new Machine();
		const runs = new BaseHalfBoardRuns(machine, testFootprints, machine.chip(scriptedTestChip(script, more)));
		runs.start({ type: 'basehalf.board.run', id: 7, text, firmware });
		return { machine, runs };
	}

	test('the board\'s time follows real time one to one, in slices, and the window is told what changed at most 30 times a second', () => {
		const { machine, runs } = start(blink);
		assert.deepStrictEqual([machine.told.map(told => told.reply), runs.count, machine.timers.length], [[{ type: 'basehalf.board.run.started', id: 7, chip: { part: 'U1', is: 'attiny85', clock: 1000 }, powered: true, findings: [] }], 1, 1]);
		machine.pass(2000);
		const frames = machine.frames;
		const gaps = frames.slice(1).map((told, index) => told.at - frames[index].at);
		assert.deepStrictEqual({
			// The time is told at least ten times a second, and nothing more often than a frame.
			often: frames.length >= 20 && frames.length <= 2000 / BASEHALF_BOARD_RUN_FRAME_MS,
			apart: [Math.min(...gaps) >= BASEHALF_BOARD_RUN_FRAME_MS, Math.max(...gaps) <= 100, BASEHALF_BOARD_RUN_TIME_MS < 100],
			// On a machine that runs the chip four times as fast as it is, the board is never a fiftieth of a second behind.
			time: [frames.every(told => Math.abs(told.at / 1000 - told.frame.time - told.frame.behind) < 0.0015), frames.at(-1)!.frame.time > 1.88],
			behind: Math.max(...frames.map(told => told.frame.behind)) < 0.02,
			slices: Math.max(...machine.slices) <= BASEHALF_BOARD_RUN_SLICE_MS,
			// Every cycle of the chip is run, one after the other.
			cycles: machine.everyCycle,
			// The two lights are on from each quarter to the next half: both are on PB4. Within a tenth of a second of real time the window knows.
			lights: [240, 350, 490, 600, 740, 850, 1240, 1350].map(at => [machine.strength('D1', at), machine.strength('D2', at)].join(' ')),
			// A light is told when its strength changed, and not again while it stays: at most twice for each of its eight changes,
			// once for the span in which it changed and once for the span after.
			tellings: frames.filter(told => told.frame.lights.D1 !== undefined).length <= 2 * 8,
			nothingElse: frames.every(told => told.frame.id === 7 && told.frame.serial.length === 0 && told.frame.findings.length === 0)
		}, { often: true, apart: [true, true, true], time: [true, true], behind: true, slices: true, cycles: true, lights: ['0 0', '1 1', '1 1', '0 0', '0 0', '1 1', '0 0', '1 1'], tellings: true, nothingElse: true });
	});

	test('a machine that cannot keep up falls behind and says how far, never skips a cycle, and is at most two seconds behind', () => {
		const { machine } = start(blink);
		// The machine runs the chip at half its speed.
		machine.cycleCost = 2;
		machine.pass(10_000);
		const slow = machine.frames;
		const last = slow.at(-1)!.frame;
		assert.deepStrictEqual({
			// Half of ten seconds, less the gaps between its slices.
			time: last.time > 4.4 && last.time < 5.05,
			behind: [slow.find(told => told.at >= 1000)!.frame.behind > 0.4, last.behind > BASEHALF_BOARD_RUN_BEHIND_MOST - 0.05, Math.max(...slow.map(told => told.frame.behind)) <= BASEHALF_BOARD_RUN_BEHIND_MOST + 0.02],
			// A slice ends when its time is up, also in the middle of what it owes: the last cycle of a slice may begin within it and end after it.
			slices: Math.max(...machine.slices) <= BASEHALF_BOARD_RUN_SLICE_MS + machine.cycleCost,
			cycles: machine.everyCycle,
			// The lights are told as the board's time has them: the first is on from a quarter second of the board's time.
			lit: Math.abs(slow.find(told => told.frame.lights.D1 === 1)!.frame.time - 0.3) < 0.06
		}, { time: true, behind: [true, true, true], slices: true, cycles: true, lit: true });

		// The machine is free again: the board catches up the two seconds it is behind, running faster than real time, and then keeps step.
		machine.cycleCost = 0.25;
		const before = last.time;
		machine.pass(3000);
		const after = machine.frames.at(-1)!.frame;
		assert.deepStrictEqual([after.behind < 0.02, Math.abs(after.time - (before + BASEHALF_BOARD_RUN_BEHIND_MOST + 3)) < 0.1, machine.everyCycle], [true, true, true]);
	});

	test('a worker that stood still, as while it builds a board, makes up at most two seconds, and the board\'s time goes on from where it is', () => {
		const { machine } = start(blink);
		machine.pass(1000);
		const before = machine.frames.at(-1)!.frame.time;
		// Ten seconds in which no timer of the worker ran.
		machine.time += 10_000;
		machine.pass(40);
		const stalled = machine.frames.at(-1)!.frame;
		assert.ok(stalled.behind > 1.8 && stalled.behind <= BASEHALF_BOARD_RUN_BEHIND_MOST + 0.02, `behind ${stalled.behind}`);
		machine.pass(1960);
		const after = machine.frames.at(-1)!.frame;
		assert.deepStrictEqual([after.behind < 0.02, Math.abs(after.time - (before + BASEHALF_BOARD_RUN_BEHIND_MOST + 2)) < 0.1, machine.everyCycle], [true, true, true]);
	});

	test('a button goes down and is let go at the board\'s time now, and the text and the findings are told as they come, each once', () => {
		// The firmware looks at the button every hundredth of a second, and lights the lights while it is down.
		const { machine, runs } = start([{ at: 0, pins: pins({ PB4: 'low', PB3: 'pullup' }), send: 'hello\n' }, { at: 600, send: 'more' }], { mirror: ['PB3', 'PB4'], every: 10 });
		machine.pass(300);
		assert.deepStrictEqual([machine.strength('D1'), machine.frames.flatMap(told => told.frame.serial)], [0, [{ pin: 'U1.PB1', baud: 9600, text: 'hello\n' }]]);
		runs.press(7, 'SW1', true);
		machine.pass(100);
		assert.strictEqual(machine.strength('D1'), 1);
		runs.press(7, 'SW1', false);
		machine.pass(100);
		assert.strictEqual(machine.strength('D1'), 0);
		// A part that is no button, and a run that is not there, are not pressed.
		runs.press(7, 'R1', true);
		runs.press(8, 'SW1', true);
		machine.pass(300);
		assert.deepStrictEqual([machine.strength('D1'), machine.frames.flatMap(told => told.frame.serial)], [0, [{ pin: 'U1.PB1', baud: 9600, text: 'hello\n' }, { pin: 'U1.PB1', baud: 9600, text: 'more' }]]);

		// The light's pin wired to ground: found when the pin first goes high, and told once, with the pins that hold the net.
		const wired = TEST_RUN_BOARD_TEXT.replace('"U1.GND", "D1.K"', '"U1.GND", "U1.PB4", "D1.K"').replace('["U1.PB4", "R1.1"]', '["R1.1", "R2.1"]');
		const short = start([{ at: 0, pins: pins({ PB4: 'low' }) }, { at: 100, pins: pins({ PB4: 'high' }) }], {}, wired);
		short.machine.pass(1000);
		assert.deepStrictEqual(short.machine.frames.flatMap(told => told.frame.findings).map(finding => [finding.kind, finding.where, finding.at, finding.pins]), [['conflict', 'GND', 0.1, ['J1.GND', 'U1.PB4']]]);

		// A long text: the window is told the newest of it, as much as is kept.
		const long = start([{ at: 0, pins: pins({ PB4: 'low' }) }, { at: 5, send: 'x'.repeat(BASEHALF_BOARD_RUN_SERIAL_MOST) + 'the end' }]);
		long.machine.pass(200);
		const sent = long.machine.frames.flatMap(told => told.frame.serial).map(line => line.text).join('');
		assert.deepStrictEqual([sent.length, sent.endsWith('xxthe end')], [BASEHALF_BOARD_RUN_SERIAL_MOST, true]);
	});

	test('a light that blinks faster than the eye follows is told at its share of the time on, which stands still', () => {
		// On for two thousandths of every hundredth of a second: 100 times a second, a fifth of the time.
		const wave = [{ at: 0, pins: pins({ PB4: 'low' }) }, ...Array.from({ length: 300 }, (_, index) => [{ at: 10 * index + 3, pins: pins({ PB4: 'high' }) }, { at: 10 * index + 5, pins: pins({ PB4: 'low' }) }]).flat()];
		const { machine } = start(wave);
		machine.pass(2000);
		const told = machine.frames.flatMap(frame => frame.frame.lights.D1 !== undefined ? [{ at: frame.at, strength: frame.frame.lights.D1 }] : []);
		const settled = told.filter(one => one.at > 400);
		assert.deepStrictEqual([machine.strength('D1'), settled.every(one => Math.abs(one.strength - 0.2) <= 0.02)], [0.2, true]);
	});

	test('each way a run ends leaves nothing in the worker: Stop, a chip that breaks, and a run that cannot begin', () => {
		// Stop: no timer is left, and nothing more is told.
		const stopped = start(blink);
		stopped.machine.pass(500);
		const told = stopped.machine.told.length;
		stopped.runs.stop(7);
		stopped.machine.pass(1000);
		assert.deepStrictEqual([stopped.runs.count, stopped.machine.timers.length, stopped.machine.told.length - told], [0, 0, 0]);
		stopped.runs.stop(7);

		// The chip breaks at a cycle: the run ends in words, once.
		const broken = start(blink, { fails: 50 });
		broken.machine.pass(1000);
		assert.deepStrictEqual([broken.runs.count, broken.machine.timers.length, broken.machine.told.at(-1)?.reply, broken.machine.told.filter(one => one.reply.type === 'basehalf.board.run.ended').length],
			[0, 0, { type: 'basehalf.board.run.ended', id: 7, message: 'The chip broke.' }, 1]);

		// A board without power does not run: it says which pin lacks its level, has no timer, and is held until it is stopped.
		const dark = start(blink, {}, TEST_RUN_BOARD_TEXT.replace('"pins": ["J1.VCC", "U1.VCC"]', '"pins": ["J1.VCC", "R2.1"]'));
		dark.machine.pass(1000);
		assert.deepStrictEqual([dark.runs.count, dark.machine.timers.length, dark.machine.told.map(one => one.reply)], [1, 0, [{
			type: 'basehalf.board.run.started', id: 7, chip: { part: 'U1', is: 'attiny85', clock: 1000 }, powered: false,
			findings: [{ kind: 'no power', where: 'U1.VCC', message: 'U1.VCC does not reach a high level, so the microcontroller has no power and does not run.', pins: ['U1.VCC'] }]
		}]]);
		dark.runs.press(7, 'SW1', true);
		dark.runs.stop(7);
		assert.strictEqual(dark.runs.count, 0);

		// What cannot begin says why, and is not held: a program larger than the chip's memory, a file that is no board, a board without a microcontroller.
		const ended = (text: string, firmware = new Uint8Array(4)) => {
			const { machine, runs } = start(blink, {}, text, firmware);
			return [runs.count, machine.timers.length, machine.told.map(one => one.reply)];
		};
		assert.deepStrictEqual(ended(TEST_RUN_BOARD_TEXT, new Uint8Array(65)), [0, 0, [{ type: 'basehalf.board.run.ended', id: 7, message: 'The firmware is 65 bytes, and the program memory of this chip holds 64.' }]]);
		assert.deepStrictEqual(ended('{ "board": 2 }'), [0, 0, [{ type: 'basehalf.board.run.ended', id: 7, message: 'The board file has an error: This board was written for a later BaseHalf (version 2 of the format); this one reads version 1.' }]]);
		assert.deepStrictEqual(ended('{ "board": 1, "outline": { "rect": [10, 10] }, "parts": [ { "name": "R1", "footprint": "0603", "at": [0, 0], "model": "resistor" } ], "nets": [] }'),
			[0, 0, [{ type: 'basehalf.board.run.ended', id: 7, message: 'The board has no microcontroller to run.' }]]);

		// A run that is started again under its number takes the place of the one before: one run, one timer.
		const again = start(blink);
		again.machine.pass(100);
		again.runs.start({ type: 'basehalf.board.run', id: 7, text: TEST_RUN_BOARD_TEXT, firmware: new Uint8Array(4) });
		assert.deepStrictEqual([again.runs.count, again.machine.timers.length], [1, 1]);
	});
});
