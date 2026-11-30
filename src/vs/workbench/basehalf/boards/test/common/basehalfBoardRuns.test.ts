/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { BaseHalfBoardPinState } from '../../../../../platform/basehalfBoards/common/basehalfBoardCircuit.js';
import { BASEHALF_BOARD_LOGIC_RECIPE } from '../../../../../platform/basehalfBoards/common/basehalfBoardLogic.js';
import { BaseHalfBoardChipMaker } from '../../../../../platform/basehalfBoards/common/basehalfBoardRun.js';
import { BASEHALF_BOARD_NOTHING_TO_RUN, BaseHalfBoardNetlistFile } from '../../../../../platform/basehalfBoards/common/basehalfBoardRunFiles.js';
import { testFootprints } from '../../../../../platform/basehalfBoards/test/common/basehalfBoardTestFootprints.js';
import { COUNTER_NETLIST, DIVIDER_NETLIST, LATCH_NETLIST } from '../../../../../platform/basehalfBoards/test/common/basehalfBoardTestNetlists.js';
import { BASEHALF_BOARD_RUN_BEHIND_MOST, BASEHALF_BOARD_RUN_FRAME_MS, BASEHALF_BOARD_RUN_PIECE_MS, BASEHALF_BOARD_RUN_SERIAL_MOST, BASEHALF_BOARD_RUN_UNKNOWN_AFTER, BASEHALF_BOARD_RUN_SLICE_MS, BASEHALF_BOARD_RUN_TIME_MS, BaseHalfBoardRuns, IBaseHalfBoardRunsHost } from '../../common/basehalfBoardRuns.js';
import { BaseHalfBoardRunFrame, BaseHalfBoardRunReply } from '../../common/basehalfBoardWorkerProtocol.js';
import { IScriptedChipStep, scriptedTestChip, TEST_BOTH_BOARD_TEXT, TEST_LOGIC_BOARD_TEXT, TEST_RUN_BOARD_TEXT } from './basehalfBoardTestData.js';

/**
 * What the window's worker does with a run (docs/specs/board-running.md, "A
 * run in the board view"), with its clock and its timers played by the test
 * and a microcontroller played by a script. The board's clock is 1000 cycles
 * a second, so the chip is run a cycle at a time; running a cycle takes the
 * machine as long as the test says. A board with logic of its own runs the
 * netlists of the engine's tests, with a microcontroller played by a script
 * or with none.
 */
suite('BaseHalf boards: a run in the window\'s worker (D163, D164)', () => {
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
		/** The most cycles the chip was asked to run at once, the cycles of each time it was asked, and the cycles it has run. */
		longestPiece = 0;
		readonly pieces: number[] = [];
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
						this.pieces.push(until - from);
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

	/** Starts a run of a board with logic of its own, with its netlist files as the window read them: with a microcontroller played by a script, or with none. */
	function startLogic(text: string, netlists: Record<string, BaseHalfBoardNetlistFile> | undefined, script?: readonly IScriptedChipStep[]) {
		const machine = new Machine();
		const runs = new BaseHalfBoardRuns(machine, testFootprints, machine.chip(scriptedTestChip(script ?? [])));
		runs.start({ type: 'basehalf.board.run', id: 7, text, ...(script ? { firmware: new Uint8Array(4) } : {}), ...(netlists ? { netlists } : {}) });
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
			nothingElse: frames.every(told => told.frame.id === 7 && told.frame.serial.length === 0 && told.frame.findings.length === 0 && told.frame.unknown === undefined)
		}, { often: true, apart: [true, true, true], time: [true, true], behind: true, slices: true, cycles: true, lights: ['0 0', '1 1', '1 1', '0 0', '0 0', '1 1', '0 0', '1 1'], tellings: true, nothingElse: true });
	});

	test('the findings of the currents are told as the others are, and a resistor whose value is no number of ohms ends a run in words (D168)', () => {
		// The two lights share a resistor of 10 ohms on PB4: 40 mA in each, 80 mA from the pin, from the first quarter of a second.
		// Each light is held to the 20 mA its data sheet would give as its most, its own "amps" (D196).
		const hot = TEST_RUN_BOARD_TEXT.replace('{ "name": "R1", "footprint": "0603", "at": [8, 6], "model": "resistor" }', '{ "name": "R1", "footprint": "0603", "at": [8, 6], "value": "10", "model": "resistor" }')
			.replace(/"pins": \{ "A": 1, "K": 2 \}, "model": "led"/g, '"pins": { "A": 1, "K": 2 }, "model": { "is": "led", "amps": 0.02 }');
		const { machine, runs } = start(blink, {}, hot);
		machine.pass(400);
		assert.deepStrictEqual(machine.frames.flatMap(told => told.frame.findings).map(finding => [finding.kind, finding.where, finding.at, finding.pins]), [
			['over rating', 'D1', 0.25, []], ['over rating', 'D2', 0.25, []], ['over rating', 'U1.PB4', 0.25, ['U1.PB4']]
		]);
		runs.stop(7);
		const refused = start(blink, {}, hot.replace('"value": "10"', '"value": "pull-up"'));
		assert.deepStrictEqual([refused.machine.told.map(told => told.reply), refused.runs.count], [[{
			type: 'basehalf.board.run.ended', id: 7,
			message: 'The board file has an error: The "value" of a resistor is its ohms in a run of a board with a supply: a number with R, k, or M after it or in place of its point, as "330", "4k7", "4.7k", "10K", "1M", "330R", or "0R"; "pull-up" is none of these. A resistor whose value is a name, as a sensor\'s, gives its ohms in its model: { "is": "resistor", "ohms": 5000 }.'
		}], 0]);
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
		// The worker hears a press late, with its release, as after it built a board: the button is down on the board for as long as
		// it was held, and is let go then. A press that was heard in time is let go at once.
		runs.press(7, 'SW1', true);
		runs.press(7, 'SW1', false, 150);
		machine.pass(120);
		assert.strictEqual(machine.strength('D1'), 1);
		machine.pass(180);
		assert.strictEqual(machine.strength('D1'), 0);
		runs.press(7, 'SW1', true);
		machine.pass(150);
		runs.press(7, 'SW1', false, 150);
		assert.strictEqual(machine.timers.length, 1);
		machine.pass(100);
		assert.strictEqual(machine.strength('D1'), 0);
		// A button that goes down again before it was let go stays down, and Stop leaves no timer of a release behind.
		const held = start([{ at: 0, pins: pins({ PB4: 'low', PB3: 'pullup' }) }], { mirror: ['PB3', 'PB4'], every: 10 });
		held.machine.pass(100);
		held.runs.press(7, 'SW1', true);
		held.runs.press(7, 'SW1', false, 100);
		held.runs.press(7, 'SW1', true);
		held.machine.pass(300);
		assert.strictEqual(held.machine.strength('D1'), 1);
		held.runs.press(7, 'SW1', false, 5000);
		held.runs.press(7, 'SW1', true);
		held.runs.press(7, 'SW1', false, 60_000);
		held.runs.stop(7);
		assert.deepStrictEqual([held.runs.count, held.machine.timers.length], [0, 0]);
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
			findings: [{ kind: 'no power', where: 'U1.VCC', at: 0, message: 'U1.VCC does not reach a high level, so the microcontroller has no power and does not run.', pins: ['U1.VCC'] }]
		}]]);
		dark.runs.press(7, 'SW1', true);
		dark.runs.stop(7);
		assert.strictEqual(dark.runs.count, 0);

		// What cannot begin says why, and is not held: a program larger than the chip's memory, a file that is no board, a board with neither a microcontroller nor logic.
		const ended = (text: string, firmware = new Uint8Array(4)) => {
			const { machine, runs } = start(blink, {}, text, firmware);
			return [runs.count, machine.timers.length, machine.told.map(one => one.reply)];
		};
		assert.deepStrictEqual(ended(TEST_RUN_BOARD_TEXT, new Uint8Array(65)), [0, 0, [{ type: 'basehalf.board.run.ended', id: 7, message: 'The firmware is 65 bytes, and the program memory of this chip holds 64.' }]]);
		assert.deepStrictEqual(ended('{ "board": 2 }'), [0, 0, [{ type: 'basehalf.board.run.ended', id: 7, message: 'The board file has an error: This board was written for a later BaseHalf (version 2 of the format); this one reads version 1.' }]]);
		assert.deepStrictEqual(ended('{ "board": 1, "outline": { "rect": [10, 10] }, "parts": [ { "name": "R1", "footprint": "0603", "at": [0, 0], "model": "resistor" } ], "nets": [] }'),
			[0, 0, [{ type: 'basehalf.board.run.ended', id: 7, message: BASEHALF_BOARD_NOTHING_TO_RUN }]]);

		// A run that is started again under its number takes the place of the one before: one run, one timer.
		const again = start(blink);
		again.machine.pass(100);
		again.runs.start({ type: 'basehalf.board.run', id: 7, text: TEST_RUN_BOARD_TEXT, firmware: new Uint8Array(4) });
		assert.deepStrictEqual([again.runs.count, again.machine.timers.length], [1, 1]);
	});

	test('a board whose chip has no power at the start but has a key runs: its time goes on, and its chip starts from its reset when the key is pressed (D187)', () => {
		// A key in the line from the supply to the chip.
		const keyed = TEST_RUN_BOARD_TEXT
			.replace('{ "name": "5V", "pins": ["J1.VCC", "U1.VCC"] }', '{ "name": "BAT", "pins": ["J1.VCC", "SW2.1"] },\n{ "name": "5V", "pins": ["SW2.2", "U1.VCC"] }')
			.replace('{ "name": "R2", "footprint": "0603", "at": [8, 0] }', '{ "name": "R2", "footprint": "0603", "at": [8, 0] },\n{ "name": "SW2", "footprint": { "pads": [{ "pin": 1, "at": [-2.2, 0], "size": [1.2, 1.8] }, { "pin": 2, "at": [2.2, 0], "size": [1.2, 1.8] }] }, "at": [-6, 6], "model": "button" }');
		const { machine, runs } = start(blink, {}, keyed);
		assert.deepStrictEqual([machine.told.map(one => one.reply), runs.count, machine.timers.length], [[{ type: 'basehalf.board.run.started', id: 7, chip: { part: 'U1', is: 'attiny85', clock: 1000 }, powered: true, findings: [] }], 1, 1]);
		// Without its power the chip lights nothing; with the key held from 1 s, the light blinks from a quarter of a second after it.
		machine.pass(1000);
		assert.strictEqual(machine.strength('D1'), 0);
		runs.press(7, 'SW2', true);
		machine.pass(1400);
		assert.deepStrictEqual([machine.strength('D1', 1200), machine.strength('D1')], [0, 1]);
		runs.stop(7);
	});

	test('a board of logic and a clock runs with no microcontroller: its time goes on, its lights are dark until the logic is reset, and then follow the count', () => {
		const { machine, runs } = startLogic(TEST_LOGIC_BOARD_TEXT, { 'logic/counter.json': { text: COUNTER_NETLIST } });
		// The run begins without a chip, and nothing is found: before its first reset every design is unknown.
		assert.deepStrictEqual([machine.told.map(told => told.reply), runs.count, machine.timers.length], [[{ type: 'basehalf.board.run.started', id: 7, powered: true, findings: [] }], 1, 1]);
		machine.pass(500);
		const before = machine.frames;
		assert.deepStrictEqual({
			// The time is told at least ten times a second: the last telling is at most a tenth of a second old.
			time: [before.length >= 5, before.at(-1)!.frame.time > 0.4, Math.max(...before.map(told => told.frame.behind)) < 0.02],
			// An output that is not known drives nothing: no light is lit, and it is no finding.
			lights: [machine.strength('D1'), machine.strength('D2')],
			findings: before.flatMap(told => told.frame.findings),
			// For its first half second nothing is said of it.
			unknown: before.filter(told => told.frame.unknown !== undefined).length
		}, { time: [true, true, true], lights: [0, 0], findings: [], unknown: 0 });
		// Then the window is told once which part has outputs that are not known, how many, and why, in the runner's sentence;
		// and not again while that stays so.
		machine.pass(500);
		const said = machine.frames.filter(told => told.frame.unknown !== undefined);
		assert.deepStrictEqual([said.map(told => told.frame.unknown), said[0].frame.time > BASEHALF_BOARD_RUN_UNKNOWN_AFTER, said[0].frame.time < BASEHALF_BOARD_RUN_UNKNOWN_AFTER + 0.1, machine.frames.flatMap(told => told.frame.findings)], [[[{
			part: 'U1', outputs: 2,
			why: 'The registers "count[0]" (counter.v:3), "count[1]" (counter.v:3), "count[2]" (counter.v:3), and 1 more hold no known value: they were never reset or written with a known value.'
		}]], true, true, []]);

		// The button holds the reset high: the count is 0, and both lights stay dark. The worker hears of the press when it is over,
		// and the reset is held on the board all the same, for as long as the button was.
		runs.press(7, 'SW1', true);
		runs.press(7, 'SW1', false, 200);
		machine.pass(190);
		assert.deepStrictEqual([machine.strength('D1'), machine.strength('D2')], [0, 0]);
		// With the reset everything is known: the window is told so, once.
		assert.deepStrictEqual(machine.frames.filter(told => told.frame.unknown !== undefined).map(told => told.frame.unknown).slice(1), [[]]);
		// Let go, the counter counts a thousand times a second: its highest bit is high half of the time, 62.5 times a second,
		// and it is full for one count of sixteen.
		machine.pass(1500);
		const told = (light: string) => machine.frames.filter(frame => frame.at > 1700 && frame.frame.lights[light] !== undefined).map(frame => frame.frame.lights[light]);
		assert.deepStrictEqual({
			high: [Math.abs(machine.strength('D1') - 0.5) <= 0.05, told('D1').every(strength => Math.abs(strength - 0.5) <= 0.05)],
			full: [Math.abs(machine.strength('D2') - 1 / 16) <= 0.02, told('D2').every(strength => Math.abs(strength - 1 / 16) <= 0.02)],
			findings: machine.frames.flatMap(frame => frame.frame.findings),
			behind: machine.frames.at(-1)!.frame.behind < 0.02,
			// A counter that counts has nothing that is not known, and nothing more is said of it.
			unknown: machine.frames.filter(told => told.frame.unknown !== undefined).length
		}, { high: [true, true], full: [true, true], findings: [], behind: true, unknown: 2 });
		runs.stop(7);
		assert.deepStrictEqual([runs.count, machine.timers.length], [0, 0]);
	});

	test('a microcontroller and logic run together: its pin clocks the logic, the light follows a register, and a pin that reads an output that is not known is found', () => {
		// The firmware makes a wave of 100 Hz on PB4, and reads PB3 once before anything is reset.
		const wave: IScriptedChipStep[] = [{ at: 0, pins: pins({ PB4: 'low' }) }, { at: 3, read: ['PB3'] }, ...Array.from({ length: 800 }, (_, index) => ({ at: 5 * (index + 1), pins: pins({ PB4: index % 2 === 0 ? 'high' : 'low' }) }))];
		const { machine, runs } = startLogic(TEST_BOTH_BOARD_TEXT, { 'logic/divider.json': { text: DIVIDER_NETLIST } }, wave);
		assert.deepStrictEqual(machine.told.map(told => told.reply), [{ type: 'basehalf.board.run.started', id: 7, chip: { part: 'U1', is: 'attiny85', clock: 1000 }, powered: true, findings: [] }]);
		machine.pass(300);
		assert.deepStrictEqual([machine.strength('D1'), machine.frames.flatMap(told => told.frame.findings)], [0, [{
			kind: 'unknown', where: 'U1.PB3', at: 0.003, pins: ['U1.PB3'],
			message: 'The firmware reads U1.PB3, and U3.quarter, the output of logic on its net "QUARTER", is not known: a register it comes from was never reset or written with a known value.'
		}]]);
		// The reset is held: the first register is 0. Let go, it halves the wave: its light is on half of the time, 50 times a second.
		runs.press(7, 'SW1', true);
		machine.pass(200);
		assert.strictEqual(machine.strength('D1'), 0);
		runs.press(7, 'SW1', false);
		machine.pass(1500);
		assert.deepStrictEqual([Math.abs(machine.strength('D1') - 0.5) <= 0.05, machine.frames.flatMap(told => told.frame.findings).length, machine.everyCycle], [true, 1, true]);
	});

	test('what is not known is told with its cause as it is now: an input that nothing holds, the registers of two parts, and again when it is lost again', () => {
		// The reset's net has lost its resistor: nothing holds it but the button. From the start the cause is that input.
		const open = TEST_LOGIC_BOARD_TEXT.replace('"U1.rst", "SW1.2", "R1.1"', '"U1.rst", "SW1.2"');
		const { machine, runs } = startLogic(open, { 'logic/counter.json': { text: COUNTER_NETLIST } });
		const told = () => machine.frames.filter(frame => frame.frame.unknown !== undefined).map(frame => frame.frame.unknown);
		const input = [{ part: 'U1', outputs: 2, why: 'Of the logic\'s inputs, "rst" (the net "RST") is not known: nothing holds its net to a level.' }];
		machine.pass(700);
		assert.deepStrictEqual(told(), [input]);
		// While the button holds the reset the count is known. Let go, the net is held by nothing again: the count is lost within a few
		// edges, and half a second later the window is told again.
		runs.press(7, 'SW1', true);
		machine.pass(300);
		assert.deepStrictEqual(told(), [input, []]);
		runs.press(7, 'SW1', false);
		machine.pass(400);
		assert.deepStrictEqual(told(), [input, []]);
		machine.pass(300);
		assert.deepStrictEqual([told(), machine.frames.flatMap(frame => frame.frame.findings)], [[input, [], input], []]);

		// Beside a microcontroller: both outputs of the two registers, by the registers' names, until the reset.
		const both = startLogic(TEST_BOTH_BOARD_TEXT, { 'logic/divider.json': { text: DIVIDER_NETLIST } }, [{ at: 0, pins: pins({ PB4: 'low' }) }]);
		both.machine.pass(700);
		both.runs.press(7, 'SW1', true);
		both.machine.pass(100);
		assert.deepStrictEqual(both.machine.frames.filter(frame => frame.frame.unknown !== undefined).map(frame => frame.frame.unknown), [
			[{ part: 'U3', outputs: 2, why: 'The registers "quarter" (divider.v:7), "half" (divider.v:3) hold no known value: they were never reset or written with a known value.' }],
			[]
		]);

		// Logic without its supply does not run: its finding says so, and nothing is said of its outputs.
		const dark = startLogic(TEST_LOGIC_BOARD_TEXT.replace('"X1.VCC", "U1.VCC", "U1.en"', '"X1.VCC", "U1.en"'), { 'logic/counter.json': { text: COUNTER_NETLIST } });
		dark.machine.pass(1000);
		assert.strictEqual(dark.machine.frames.filter(frame => frame.frame.unknown !== undefined).length, 0);
	});

	test('a netlist that is not there, is no netlist, or holds what is not run, and a pin that is no port, are said in the words of the command, and nothing is held', () => {
		const refused = (text: string, netlists: Record<string, BaseHalfBoardNetlistFile> | undefined, script?: readonly IScriptedChipStep[]) => {
			const { machine, runs } = startLogic(text, netlists, script);
			const reply = machine.told.at(-1)?.reply;
			assert.deepStrictEqual([runs.count, machine.timers.length, machine.told.length, reply?.type], [0, 0, 1, 'basehalf.board.run.ended']);
			return reply?.type === 'basehalf.board.run.ended' ? reply.message : '';
		};
		const gone = `The netlist logic/counter.json of "U1" cannot be read: there is no such file. BaseHalf has no synthesizer; write the netlist with: ${BASEHALF_BOARD_LOGIC_RECIPE}`;
		assert.deepStrictEqual([refused(TEST_LOGIC_BOARD_TEXT, { 'logic/counter.json': {} }), refused(TEST_LOGIC_BOARD_TEXT, undefined)], [gone, gone]);
		assert.strictEqual(refused(TEST_LOGIC_BOARD_TEXT, { 'logic/counter.json': { why: 'The file is too large to open' } }),
			`The netlist logic/counter.json of "U1" cannot be read: The file is too large to open. BaseHalf has no synthesizer; write the netlist with: ${BASEHALF_BOARD_LOGIC_RECIPE}`);
		assert.ok(refused(TEST_LOGIC_BOARD_TEXT, { 'logic/counter.json': { text: 'module counter' } }).startsWith('The netlist logic/counter.json of "U1" is not a netlist: it is not JSON.'));
		assert.ok(refused(TEST_LOGIC_BOARD_TEXT, { 'logic/counter.json': { text: LATCH_NETLIST } }).startsWith('The netlist logic/counter.json of "U1" has the cell "$auto$ff.cc:337:slice$87" of the kind $_DLATCH_P_ (latch.v:3.2-5.5), a latch:'));
		assert.strictEqual(refused(TEST_LOGIC_BOARD_TEXT.replace('"count_3": 8', '"count_4": 8').replace('"U1.count_3"', '"U1.count_4"'), { 'logic/counter.json': { text: COUNTER_NETLIST } }),
			'"U1" names the pin "count_4", and the module "counter" of logic/counter.json has no such port. Its ports are "clk", "rst", "en", "count_0", "count_1", "count_2", "count_3", "full"; bit i of a port "name" of several bits is the pin "name_i".');
		// A board with a microcontroller is not run without its program.
		assert.strictEqual(refused(TEST_BOTH_BOARD_TEXT, { 'logic/divider.json': { text: DIVIDER_NETLIST } }), 'No firmware is given for "U1".');
	});

	test('logic without its supply is found at its supply pin and drives nothing, and the rest of the board runs on', () => {
		const { machine, runs } = startLogic(TEST_LOGIC_BOARD_TEXT.replace('"X1.VCC", "U1.VCC", "U1.en"', '"X1.VCC", "U1.en"'), { 'logic/counter.json': { text: COUNTER_NETLIST } });
		assert.deepStrictEqual([machine.told.map(told => told.reply), runs.count, machine.timers.length], [[{
			type: 'basehalf.board.run.started', id: 7, powered: true,
			findings: [{ kind: 'no power', where: 'U1.VCC', at: 0, message: 'U1.VCC does not reach a high level, so the logic has no power and does not run.', pins: ['U1.VCC'] }]
		}], 1, 1]);
		runs.press(7, 'SW1', true);
		machine.pass(100);
		runs.press(7, 'SW1', false);
		machine.pass(900);
		assert.deepStrictEqual([machine.strength('D1'), machine.strength('D2'), machine.frames.at(-1)!.frame.time > 0.95, machine.frames.flatMap(told => told.frame.findings)], [0, 0, true, []]);
	});

	test('the schematic is told each net\'s level and voltage and each part\'s current when it changed, a net that switches fast by its share of the time high, and nothing of what stays (D194)', () => {
		// R1 of 330 ohms, so that the currents are worked out. The lights' pin goes high at each quarter of a second and low at each half.
		const valued = TEST_RUN_BOARD_TEXT.replace('{ "name": "R1", "footprint": "0603", "at": [8, 6], "model": "resistor" }', '{ "name": "R1", "footprint": "0603", "at": [8, 6], "value": "330", "model": "resistor" }');
		const { machine, runs } = start(blink, {}, valued);
		machine.pass(1000);
		const told = machine.frames.filter(one => one.frame.nets !== undefined || one.frame.parts !== undefined);
		const off = { J1: { amps: 0 }, U1: { amps: 0 }, R1: { amps: 0 }, D1: { amps: 0 }, D2: { amps: 0 } };
		const on = { J1: { amps: 0.00894 }, U1: { amps: 0.00894 }, R1: { amps: 0.00894 }, D1: { amps: 0.00447 }, D2: { amps: 0.00447 } };
		const changes = told.filter(one => one.frame.nets !== undefined);
		assert.deepStrictEqual({
			// Of the frames of a second, seven tell the schematic anything: the first; each of the three changes of the lights' pin,
			// within a frame; and the frame after each, whose mean current is the whole of what the parts carry.
			frames: [machine.frames.length > 10, told.map(one => Math.round(one.frame.time * 4) / 4), changes.slice(1).every(one => one.frame.time % 0.25 < 0.02)],
			// The first tells every net and every part that carries; a change, what it changed. The pin drops a little under its
			// load, and the lights' anodes stand at their forward voltage: 2.95 V over 330 ohms is 8.94 mA, half of it in each light.
			nets: changes.map(one => one.frame.nets),
			first: told[0].frame.parts,
			steady: told.filter(one => one.frame.nets === undefined).map(one => one.frame.parts),
			// A part's current is its mean over the frame, as a meter reads it: in the frame of a change, a share of the whole.
			partial: changes.slice(1).map(one => one.frame.parts!.R1.amps! > 0 && one.frame.parts!.R1.amps! < 0.00894)
		}, {
			frames: [true, [0, 0.25, 0.25, 0.5, 0.5, 0.75, 0.75], true],
			nets: [
				{ '5V': { level: 'high', volts: 5 }, GND: { level: 'low', volts: 0 }, LED: { level: 'low', volts: 0 }, LED_A: { level: 'low', volts: 0 }, BUTTON: { level: 'high', volts: 5 } },
				{ LED: { level: 'high', volts: 4.78 }, LED_A: { level: 'high', volts: 1.83 } },
				{ LED: { level: 'low', volts: 0 }, LED_A: { level: 'low', volts: 0 } },
				{ LED: { level: 'high', volts: 4.78 }, LED_A: { level: 'high', volts: 1.83 } }
			],
			first: off,
			steady: [on, off, on],
			partial: [true, true, true]
		});
		runs.stop(7);

		// The lights' pin on for two thousandths of every hundredth of a second: its net is told by its share of the time high,
		// and R1 by its mean current, a fifth of the 8.94 mA it carries while the pin is high.
		const wave = [{ at: 0, pins: pins({ PB4: 'low' }) }, ...Array.from({ length: 300 }, (_, index) => [{ at: 10 * index + 3, pins: pins({ PB4: 'high' }) }, { at: 10 * index + 5, pins: pins({ PB4: 'low' }) }]).flat()];
		const dimmed = start(wave, {}, valued);
		dimmed.machine.pass(1500);
		const lastOf = <T>(pick: (frame: BaseHalfBoardRunFrame) => T | undefined) => dimmed.machine.frames.map(one => pick(one.frame)).filter(value => value !== undefined).at(-1);
		assert.deepStrictEqual([lastOf(frame => frame.nets?.LED), Math.abs(lastOf(frame => frame.parts?.R1?.amps)! / 0.00894 - 0.2) < 0.02], [{ high: 0.2 }, true]);
		dimmed.runs.stop(7);

		// A step driver on the lights' pin: a step at each rising edge, 500 a second at the chip's thousand cycles a second, is
		// 2.5 turns a second of a motor of 200 steps a turn, told as 150 rpm; and 0 once the steps stop at 1 s.
		const driverPads = JSON.stringify([1, 2, 3, 4, 5].map(pin => ({ pin, at: [(pin - 3) * 1.27, 0], size: [0.6, 1.2] })));
		const driver = `{ "name": "U2", "footprint": { "pads": ${driverPads} }, "at": [5, -8], "pins": { "STEP": 1, "DIR": 2, "EN": 3, "VM": 4, "GND": 5 }, "model": { "is": "stepper" } }`;
		const stepped = TEST_RUN_BOARD_TEXT
			.replace('{ "name": "R2", "footprint": "0603", "at": [8, 0] }', `{ "name": "R2", "footprint": "0603", "at": [8, 0] },\n${driver}`)
			.replace('"pins": ["U1.PB4", "R1.1"]', '"pins": ["U1.PB4", "R1.1", "U2.STEP"]')
			.replace('"pins": ["J1.VCC", "U1.VCC"]', '"pins": ["J1.VCC", "U1.VCC", "U2.VM"]')
			.replace('"SW1.2"]', '"SW1.2", "U2.EN", "U2.GND"]')
			.replace('"pins": ["U1.PB3", "SW1.1"]', '"pins": ["U1.PB3", "SW1.1", "U2.DIR"]');
		const steps = [{ at: 0, pins: pins({ PB4: 'low', PB3: 'pullup' }) }, ...Array.from({ length: 1000 }, (_, index) => ({ at: index + 1, pins: pins({ PB4: index % 2 === 0 ? 'high' : 'low' }) }))];
		const stepping = start(steps, {}, stepped);
		stepping.machine.pass(800);
		const turning = stepping.machine.frames.flatMap(one => one.frame.parts?.U2?.rpm !== undefined ? [one.frame.parts.U2.rpm] : []);
		stepping.machine.pass(700);
		const rpmAt = (until: number) => stepping.machine.frames.filter(one => one.at <= until).flatMap(one => one.frame.parts?.U2?.rpm !== undefined ? [one.frame.parts.U2.rpm] : []).at(-1);
		assert.deepStrictEqual([turning.length > 0, Math.abs(rpmAt(800)! - 150) <= 15, rpmAt(1500)], [true, true, 0]);
		stepping.runs.stop(7);

		// A clock of 1 kHz switches faster than the eye follows: it is told once, high half of the time, and never by its level, which
		// changes between any two frames. Once the counter is reset and let go, its highest bit is high half of the time and its
		// output `full` for one count of sixteen, each told while its share changes, and the nets after their resistors with them.
		const logic = startLogic(TEST_LOGIC_BOARD_TEXT, { 'logic/counter.json': { text: COUNTER_NETLIST } });
		logic.machine.pass(300);
		logic.runs.press(7, 'SW1', true);
		logic.machine.pass(200);
		logic.runs.press(7, 'SW1', false);
		logic.machine.pass(1500);
		const nets = logic.machine.frames.flatMap(one => Object.entries(one.frame.nets ?? {}).map(([net, state]) => ({ net, state, time: one.frame.time })));
		const last = (net: string) => nets.filter(one => one.net === net).at(-1)!.state;
		assert.deepStrictEqual({
			clock: nets.filter(one => one.net === 'CLK').map(one => one.state),
			reset: nets.filter(one => one.net === 'RST').map(one => one.state.level),
			high: [Math.abs(last('HIGH_BIT').high! - 0.5) <= 0.03, last('D1_A').high === last('HIGH_BIT').high, Math.abs(last('FULL').high! - 1 / 16) <= 0.02],
			// The shares settle: in the last half second the highest bit is told at most a few times.
			settled: nets.filter(one => one.net === 'HIGH_BIT' && one.time > 1.5).length <= 5
		}, { clock: [{ high: 0.5 }], reset: ['low', 'high', 'low'], high: [true, true, true], settled: true });
		logic.runs.stop(7);
	});

	test('a board that takes the machine long is run in shorter pieces, so that a slice ends in time, and in whole pieces again when the machine is free', () => {
		// A chip of a million cycles a second on a machine that takes a hundredth of a millisecond for each: a tenth of the chip's speed,
		// and ten milliseconds for a thousandth of a second of the board's time.
		const { machine } = start([{ at: 0, pins: pins({ PB4: 'low' }) }], {}, TEST_RUN_BOARD_TEXT.replace('"clock": 1000', '"clock": 1000000'));
		machine.cycleCost = 0.01;
		machine.pass(5000);
		const slow = machine.frames;
		const last = slow.at(-1)!.frame;
		assert.deepStrictEqual({
			// The first piece is a whole one; each after it is as long as the machine runs in two milliseconds.
			pieces: [machine.pieces[0], Math.max(...machine.pieces.slice(1)) <= 1000 * BASEHALF_BOARD_RUN_PIECE_MS / 10 + 1],
			// No slice is longer than its time and one piece.
			slices: Math.max(...machine.slices) <= BASEHALF_BOARD_RUN_SLICE_MS + BASEHALF_BOARD_RUN_PIECE_MS,
			// A tenth of five seconds, and two seconds behind for as long as the machine is too slow.
			time: last.time > 0.45 && last.time < 0.51,
			behind: [last.behind > BASEHALF_BOARD_RUN_BEHIND_MOST - 0.05, Math.max(...slow.map(told => told.frame.behind)) <= BASEHALF_BOARD_RUN_BEHIND_MOST + 0.02],
			// Every cycle is run: the time that is told is the time the chip has run.
			cycles: slow.every(told => Math.abs(told.frame.time * 1e6 - told.cycles) <= 500)
		}, { pieces: [1000, true], slices: true, time: true, behind: [true, true], cycles: true });

		// The machine is free: the pieces grow to whole ones, and the board catches up and keeps step.
		machine.cycleCost = 0.0001;
		machine.pass(3000);
		const after = machine.frames.at(-1)!.frame;
		assert.deepStrictEqual([Math.max(...machine.pieces.slice(-40)), after.behind < 0.02, Math.abs(after.time - (last.time + BASEHALF_BOARD_RUN_BEHIND_MOST + 3)) < 0.1], [1000, true, true]);
	});
});
