/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { BaseHalfBoardChipMaker } from '../../../../../platform/basehalfBoards/common/basehalfBoardRun.js';
import { IBaseHalfWorld } from '../../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { readBaseHalfWorld } from '../../../../../platform/basehalfWorlds/common/basehalfWorldReader.js';
import { testFootprints } from '../../../../../platform/basehalfBoards/test/common/basehalfBoardTestFootprints.js';
import { playedChip } from '../../../../../platform/basehalfBoards/test/common/basehalfBoardTestPlayed.js';
import { BASEHALF_WORLD_RUN_FRAME_MS, IBaseHalfWorldRunBoardFiles, IBaseHalfWorldRunFrameData } from '../../../worlds/common/basehalfWorldRunData.js';
import { BASEHALF_BOARD_RUN_SLICE_MS, BASEHALF_BOARD_RUN_TIME_MS } from '../../common/basehalfBoardRuns.js';
import { BaseHalfBoardWorldRunReply } from '../../common/basehalfBoardWorkerProtocol.js';
import { BaseHalfWorldRuns, IBaseHalfWorldRunsHost } from '../../common/basehalfWorldRuns.js';

/**
 * What the window's worker does with a run of a world
 * (docs/specs/world-running.md, "A run in the world view", criterion 10),
 * with its clock and its timers played by the test and a microcontroller
 * played by a script. The board is a conveyor's: a start button and an end
 * switch on the chip, a bridge that drives the belt's motor, and a light
 * while the belt runs. The chip's clock is 1000 cycles a second, so it is
 * run a cycle at a time, and each cycle takes the machine a quarter of its
 * time: the machine runs the board four times as fast as it is.
 */
suite('BaseHalf boards: a run of a world in the window\'s worker (D184)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	class Machine implements IBaseHalfWorldRunsHost {
		time = 0;
		cycleCost = 0.25;
		private nextTimer = 1;
		readonly timers: { readonly id: number; readonly at: number; readonly handler: () => void }[] = [];
		readonly told: { readonly at: number; readonly reply: BaseHalfBoardWorldRunReply }[] = [];
		readonly slices: number[] = [];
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
		post(reply: BaseHalfBoardWorldRunReply): void { this.told.push({ at: this.time, reply }); }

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
					...(chip.receive ? { receive: chip.receive.bind(chip) } : {}),
					run: until => {
						const from = chip.cycles;
						chip.run(until);
						this.time += Math.max(0, chip.cycles - from) * this.cycleCost;
					}
				};
			};
		}

		get frames(): { readonly at: number; readonly frame: IBaseHalfWorldRunFrameData }[] {
			return this.told.flatMap(told => told.reply.type === 'basehalf.board.world.frame' ? [{ at: told.at, frame: told.reply }] : []);
		}
	}

	/** The pads of a part written into the board file, one for each of its pins in a row. */
	const pads = (count: number) => `{ "pads": [${Array.from({ length: count }, (_, index) => `{ "pin": ${index + 1}, "at": [${index * 1.27}, 0], "size": [0.6, 1.2] }`).join(', ')}] }`;
	const BOARD = `{
		"board": 1,
		"outline": { "rect": [70, 44] },
		"parts": [
			{ "name": "J1", "footprint": ${pads(3)}, "at": [-30, 0], "pins": { "VM": 1, "VCC": 2, "GND": 3 }, "model": { "is": "supply", "volts": { "VM": 6, "VCC": 5, "GND": 0 } } },
			{ "name": "U1", "footprint": ${pads(9)}, "at": [-10, 0], "pins": { "PD0": 1, "PD1": 2, "PD2": 3, "PD3": 4, "PD5": 5, "PD6": 6, "PB5": 7, "VCC": 8, "GND": 9 },
				"model": { "is": "atmega328p", "clock": 1000, "firmware": "conveyor.hex" } },
			{ "name": "U2", "footprint": ${pads(6)}, "at": [14, 12], "pins": { "IN1": 1, "IN2": 2, "OUT1": 3, "OUT2": 4, "VM": 5, "GND": 6 }, "model": "bridge" },
			{ "name": "J2", "footprint": "pinrow2", "at": [28, 12], "model": "motor" },
			{ "name": "J3", "footprint": "pinrow2", "at": [14, -12], "model": "button" },
			{ "name": "J4", "footprint": "pinrow2", "at": [28, -12], "model": "button" },
			{ "name": "R1", "footprint": "0603", "at": [4, -16], "value": "330", "model": "resistor" },
			{ "name": "D1", "footprint": "0603", "at": [8, -16], "height": 0.6, "pins": { "K": 1, "A": 2 }, "model": "led" }
		],
		"nets": [
			{ "name": "VM", "pins": ["J1.VM", "U2.VM"] },
			{ "name": "5V", "pins": ["J1.VCC", "U1.VCC"] },
			{ "name": "GND", "pins": ["J1.GND", "U1.GND", "U2.GND", "J3.2", "J4.2", "D1.K"] },
			{ "name": "START", "pins": ["U1.PD2", "J3.1"] },
			{ "name": "END", "pins": ["U1.PD3", "J4.1"] },
			{ "name": "IN1", "pins": ["U1.PD5", "U2.IN1"] },
			{ "name": "IN2", "pins": ["U1.PD6", "U2.IN2"] },
			{ "name": "MA", "pins": ["U2.OUT1", "J2.1"] },
			{ "name": "MB", "pins": ["U2.OUT2", "J2.2"] },
			{ "name": "LIGHT", "pins": ["U1.PB5", "R1.1"] },
			{ "name": "LIGHT_A", "pins": ["R1.2", "D1.A"] }
		]
	}`;

	const WORLD = {
		world: 1,
		parameters: { belt: 0, travel: { value: 0, range: [0, 300] }, knob: { value: 0, range: [0, 10] } },
		objects: [
			{ name: 'pcb', board: 'conveyor.board.json' },
			{ name: 'startButton', steps: [{ name: 'cap', do: 'box', from: [0, 0, 0], to: [10, 10, 4] }] }
		],
		drives: [{ part: 'pcb.J2', joint: 'belt', per: 40 }, { part: 'pcb.J2', joint: 'travel', per: 40, slips: true }],
		senses: [{ part: 'pcb.J4', closed: 'travel >= 290' }],
		controls: [{ object: 'startButton', part: 'pcb.J3' }]
	};

	function world(json: object = WORLD): IBaseHalfWorld {
		const reading = readBaseHalfWorld(JSON.stringify(json));
		assert.deepStrictEqual(reading.errors, undefined);
		return reading.world!;
	}

	/**
	 * The conveyor's firmware, played: a press of the start button runs the
	 * motor and lights the light, and the end switch brakes it and puts the
	 * light out. What reaches its serial input it sends back.
	 */
	function conveyorChip(received: number[][]): BaseHalfBoardChipMaker {
		const played = playedChip(['PD0', 'PD1', 'PD2', 'PD3', 'PD5', 'PD6', 'PB5'], 1, (cycle, io) => {
			if (cycle === 0) {
				io.set('PD2', 'pullup');
				io.set('PD3', 'pullup');
				io.set('PD5', 'low');
				io.set('PD6', 'low');
				io.set('PB5', 'low');
			}
			if (io.state('PD5') === 'low' && io.state('PD6') === 'low' && !io.read('PD2')) {
				io.set('PD5', 'high');
				io.set('PB5', 'high');
			}
			if (io.state('PD5') === 'high' && io.state('PD6') === 'low' && !io.read('PD3')) {
				// Both inputs high: the bridge brakes.
				io.set('PD6', 'high');
				io.set('PB5', 'low');
			}
		});
		return (kind, clock, firmware, events) => {
			const chip = played(kind, clock, firmware, events);
			const echo: number[] = [];
			return {
				get cycles() { return chip.cycles; },
				pins: chip.pins,
				pin: name => chip.pin(name),
				setInput: (name, high) => chip.setInput(name, high),
				receive: (bytes, port) => {
					received.push([port ?? 0, ...bytes]);
					echo.push(...bytes);
				},
				run: until => {
					chip.run(until);
					for (const byte of echo.splice(0)) {
						events.serial('PD1', 9600, byte);
					}
				}
			};
		};
	}

	function start(json: object = WORLD, boards: readonly IBaseHalfWorldRunBoardFiles[] = [{ object: 'pcb', file: 'conveyor.board.json', text: BOARD, firmware: new Uint8Array(4) }]) {
		const machine = new Machine();
		const received: number[][] = [];
		const runs = new BaseHalfWorldRuns(machine, testFootprints, machine.chip(conveyorChip(received)));
		runs.start({ type: 'basehalf.board.world.run', id: 3, files: { world: world(json), boards } });
		return { machine, runs, received };
	}

	test('a run begins and says its boards, the joints a drive moves, and its numbers; its time follows real time in slices', () => {
		const { machine, runs } = start();
		assert.deepStrictEqual([machine.told.map(told => told.reply), runs.count], [[{
			type: 'basehalf.board.world.started', id: 3,
			boards: [{ object: 'pcb', chip: { part: 'U1', is: 'atmega328p', clock: 1000 }, powered: true, lights: ['D1'] }],
			driven: ['belt', 'travel'],
			numbers: [{ of: 'pcb.J4', kind: 'closed', value: 0 }, { of: 'belt', kind: 'joint', value: 0 }, { of: 'pcb.J2', kind: 'rpm', value: 0 }],
			findings: []
		}], 1]);
		machine.pass(1000);
		const frames = machine.frames;
		const gaps = frames.slice(1).map((told, index) => told.at - frames[index].at);
		assert.deepStrictEqual({
			// Nothing moved: the time alone is told, at least ten times a second.
			apart: [Math.min(...gaps) >= BASEHALF_WORLD_RUN_FRAME_MS, Math.max(...gaps) <= 100, BASEHALF_BOARD_RUN_TIME_MS < 100],
			// The time is told at least ten times a second: the last telling is within a tenth of a second of the end.
			time: frames.every(told => Math.abs(told.at / 1000 - told.frame.time - told.frame.behind) < 0.0015) && frames.at(-1)!.frame.time >= 0.9,
			behind: Math.max(...frames.map(told => told.frame.behind)) < 0.02,
			slices: Math.max(...machine.slices) <= BASEHALF_BOARD_RUN_SLICE_MS,
			still: frames.every(told => Object.keys(told.frame.joints).length === 0 && Object.keys(told.frame.lights).length === 0 && told.frame.numbers.length === 0 && told.frame.serial.length === 0)
		}, { apart: [true, true, true], time: true, behind: true, slices: true, still: true });
		runs.stop(3);
		assert.deepStrictEqual([machine.timers.length, runs.count], [0, 0]);
		const told = machine.told.length;
		machine.pass(500);
		assert.strictEqual(machine.told.length, told);
	});

	test('a press of the control moves the belt and the parcel, told at most 60 times a second, until the end switch closes and the firmware brakes', () => {
		const { machine, runs } = start();
		machine.pass(100);
		runs.press(3, 'startButton', true);
		machine.pass(50);
		runs.press(3, 'startButton', false, 50);
		machine.pass(3000);
		const frames = machine.frames;
		const moving = frames.filter(told => told.frame.joints['travel'] !== undefined);
		const gaps = moving.slice(1).map((told, index) => told.at - moving[index].at);
		// The belt and the parcel are told together, each time they moved, and never more often than a frame of a world's run.
		assert.ok(moving.length > 60 && moving.every(told => told.frame.joints['belt'] === told.frame.joints['travel']), String(moving.length));
		assert.ok(Math.min(...gaps) >= BASEHALF_WORLD_RUN_FRAME_MS, String(Math.min(...gaps)));
		// A world that has caught up rests until it is next looked at, so what moves is told about every frame of a world's run, not every other.
		const median = [...gaps].sort((a, b) => a - b)[Math.floor(gaps.length / 2)];
		assert.ok(median < BASEHALF_WORLD_RUN_FRAME_MS + 3, String(median));
		// The parcel came to the switch at 290 and stopped there: after that no joint is told.
		const last = moving.at(-1)!.frame.joints['travel'];
		assert.ok(last >= 290 && last < 300, String(last));
		const stopped = frames.filter(told => told.at > moving.at(-1)!.at);
		assert.ok(stopped.length > 5 && stopped.every(told => Object.keys(told.frame.joints).length === 0));
		// The light was lit from the press to the brake, and the end switch's number was told once, when it closed.
		const strengths = frames.flatMap(told => told.frame.lights['pcb']?.['D1'] !== undefined ? [told.frame.lights['pcb']['D1']] : []);
		assert.deepStrictEqual([strengths.includes(1), strengths.at(-1)], [true, 0]);
		assert.deepStrictEqual(frames.flatMap(told => told.frame.numbers.filter(number => number.of === 'pcb.J4')), [{ of: 'pcb.J4', kind: 'closed', value: 1 }]);
		// The motor's speed is a number of the run, near its 200 rpm while it ran, and 0 once braked.
		const speeds = frames.flatMap(told => told.frame.numbers.filter(number => number.of === 'pcb.J2').map(number => number.value));
		assert.ok(Math.max(...speeds) > 180 && speeds.at(-1) === 0, JSON.stringify(speeds.slice(-3)));
		assert.deepStrictEqual(frames.flatMap(told => told.frame.findings), []);
		runs.stop(3);
	});

	test('a key that latches: its press in the window turns it on and its let-go leaves it so; the board behind it starts from its reset, and a second press turns it off (D187)', () => {
		// A key in the line from the supply to the chip, as a control of the world that latches.
		const keyed = BOARD
			.replace('{ "name": "5V", "pins": ["J1.VCC", "U1.VCC"] }', '{ "name": "RAW", "pins": ["J1.VCC", "J5.1"] },\n{ "name": "5V", "pins": ["J5.2", "U1.VCC"] }')
			.replace('{ "name": "J4", "footprint": "pinrow2", "at": [28, -12], "model": "button" },', '{ "name": "J4", "footprint": "pinrow2", "at": [28, -12], "model": "button" },\n{ "name": "J5", "footprint": "pinrow2", "at": [-24, -12], "model": "button" },');
		const json = {
			...WORLD,
			objects: [...WORLD.objects, { name: 'keySwitch', steps: [{ name: 'barrel', do: 'box', from: [20, 0, 0], to: [30, 10, 4] }] }],
			controls: [...WORLD.controls, { object: 'keySwitch', part: 'pcb.J5', latch: true }]
		};
		const { machine, runs } = start(json, [{ object: 'pcb', file: 'conveyor.board.json', text: keyed, firmware: new Uint8Array(4) }]);
		// The board runs, though its chip has no power until the key is turned.
		const started = machine.told[0].reply as Extract<BaseHalfBoardWorldRunReply, { type: 'basehalf.board.world.started' }>;
		assert.deepStrictEqual(started.boards, [{ object: 'pcb', chip: { part: 'U1', is: 'atmega328p', clock: 1000 }, powered: true, lights: ['D1'] }]);
		const moved = () => machine.frames.some(told => told.frame.joints['belt'] !== undefined);
		const click = (object: string) => {
			runs.press(3, object, true);
			machine.pass(50);
			runs.press(3, object, false, 50);
			machine.pass(100);
		};
		// The start button without power moves nothing.
		click('startButton');
		machine.pass(300);
		assert.strictEqual(moved(), false);
		// The key turned on stays on after its let-go: the chip starts, and the start button runs the belt.
		click('keySwitch');
		click('startButton');
		machine.pass(300);
		assert.strictEqual(moved(), true);
		// Turned off, the chip stops and the belt coasts to a stop; nothing moves after that.
		click('keySwitch');
		machine.pass(1500);
		const last = machine.frames.filter(told => told.frame.joints['belt'] !== undefined).at(-1)!.at;
		machine.pass(1000);
		assert.ok(machine.frames.filter(told => told.frame.joints['belt'] !== undefined).at(-1)!.at === last && last < machine.time - 900, String(last));
		assert.deepStrictEqual(machine.frames.flatMap(told => told.frame.findings), []);
		runs.stop(3);
	});

	test('a release that the worker hears with its press lets the button go only when it was down for as long as it was held', () => {
		const { machine, runs } = start();
		machine.pass(100);
		// The window held the control for 200 ms, and the worker hears both at once: the belt runs for 200 ms of the run.
		runs.press(3, 'startButton', true);
		runs.press(3, 'startButton', false, 200);
		assert.strictEqual(machine.timers.length, 2);
		machine.pass(150);
		// While it is held, a press of the firmware's own start is seen; the belt runs on after the release, as the firmware latches it.
		assert.ok(machine.frames.some(told => told.frame.joints['belt'] !== undefined));
		machine.pass(100);
		assert.strictEqual(machine.timers.length, 1);
		runs.stop(3);
		assert.strictEqual(machine.timers.length, 0);
	});

	test('text reaches the port it is sent to, and what the board sends back is told by its board and its pin; a hand sets a joint no drive moves, which is never told', () => {
		const { machine, runs, received } = start();
		machine.pass(50);
		runs.send(3, 'pcb', 'go\n');
		runs.send(3, 'pcb', 'G28\n', 'PD0');
		runs.send(3, 'nothing', 'lost\n');
		machine.pass(100);
		assert.deepStrictEqual(received, [[0, 103, 111, 10], [0, 71, 50, 56, 10]]);
		const serial = machine.frames.flatMap(told => told.frame.serial);
		assert.deepStrictEqual([serial.map(each => each.text).join(''), serial.every(each => each.board === 'pcb' && each.pin === 'U1.PD1' && each.baud === 9600)], ['go\nG28\n', true]);
		runs.set(3, { knob: 4, travel: 120 });
		machine.pass(100);
		assert.deepStrictEqual(machine.frames.flatMap(told => Object.keys(told.frame.joints)), []);
		runs.stop(3);
	});

	test('what cannot begin is said in the command\'s words, and holds nothing', () => {
		const ended = (json: object, boards?: readonly IBaseHalfWorldRunBoardFiles[]) => {
			const { machine, runs } = start(json, boards);
			assert.deepStrictEqual([runs.count, machine.timers.length], [0, 0]);
			const reply = machine.told[0].reply;
			return reply.type === 'basehalf.board.world.ended' ? reply.message : JSON.stringify(reply);
		};
		assert.strictEqual(ended({ ...WORLD, drives: [{ part: 'pcb.J4', joint: 'belt', per: 40 }] }), 'drives[0]: "pcb.J4" is a part whose model is "button", and a drive is moved by a motor, a stepper, or a servo.');
		assert.strictEqual(ended(WORLD, [{ object: 'pcb', file: 'conveyor.board.json', text: BOARD }]), 'No firmware is given for "pcb.U1".');
		assert.strictEqual(ended(WORLD, [{ object: 'pcb', file: 'conveyor.board.json', text: BOARD.replace(', "firmware": "conveyor.hex"', ''), firmware: new Uint8Array(4) }]),
			'No firmware is named for "pcb.U1": give "firmware" in the model of "U1" in conveyor.board.json.');
		assert.match(ended(WORLD, [{ object: 'pcb', file: 'conveyor.board.json', text: BOARD.replace('"pinrow2", "at": [28, 12]', '"pinrow9", "at": [28, 12]'), firmware: new Uint8Array(4) }]),
			/^The board file conveyor\.board\.json of "pcb" has an error on line 9: /);
	});
});
