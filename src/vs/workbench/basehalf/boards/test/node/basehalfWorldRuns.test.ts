/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { BaseHalfBoardChipMaker } from '../../../../../platform/basehalfBoards/common/basehalfBoardRun.js';
import { startBaseHalfWorldRun } from '../../../../../platform/basehalfBoards/common/basehalfWorldRun.js';
import { baseHalfWorldRunBoardOf, readBaseHalfWorldRunBoard } from '../../../../../platform/basehalfBoards/common/basehalfWorldRunBoards.js';
import { IBaseHalfWorld } from '../../../../../platform/basehalfWorlds/common/basehalfWorldFormat.js';
import { IBaseHalfWorldPhysicsEngine } from '../../../../../platform/basehalfWorlds/common/basehalfWorldPhysicsEngine.js';
import { readBaseHalfWorld } from '../../../../../platform/basehalfWorlds/common/basehalfWorldReader.js';
import { loadBaseHalfWorldPhysics } from '../../../../../platform/basehalfWorlds/node/basehalfWorldPhysicsLoader.js';
import { testFootprints } from '../../../../../platform/basehalfBoards/test/common/basehalfBoardTestFootprints.js';
import { playedChip } from '../../../../../platform/basehalfBoards/test/common/basehalfBoardTestPlayed.js';
import { BASEHALF_WORLD_RUN_FRAME_MS, BASEHALF_WORLD_RUN_TRAIL_FRAME_MOST, IBaseHalfWorldRunBoardFiles, IBaseHalfWorldRunFrameData } from '../../../worlds/common/basehalfWorldRunData.js';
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
 * time: the machine runs the board four times as fast as it is. A printer's
 * board heats a body and steps a nozzle that leaves a trail (D189).
 */
suite('BaseHalf boards: a run of a world in the window\'s worker (D184, D189, D193)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	/** The solver of the physics, loaded once, as the worker loads it for the first world that runs (D193). */
	let engine: IBaseHalfWorldPhysicsEngine;
	suiteSetup(async () => {
		engine = await loadBaseHalfWorldPhysics();
	});
	const physics = () => Promise.resolve(engine);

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
	/** The conveyor's board, the nets of its motor's current of 0.83 A 0.3 mm wide (D191). */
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
			{ "name": "VM", "pins": ["J1.VM", "U2.VM"], "width": 0.3 },
			{ "name": "5V", "pins": ["J1.VCC", "U1.VCC"] },
			{ "name": "GND", "pins": ["J1.GND", "U1.GND", "U2.GND", "J3.2", "J4.2", "D1.K"], "width": 0.3 },
			{ "name": "START", "pins": ["U1.PD2", "J3.1"] },
			{ "name": "END", "pins": ["U1.PD3", "J4.1"] },
			{ "name": "IN1", "pins": ["U1.PD5", "U2.IN1"] },
			{ "name": "IN2", "pins": ["U1.PD6", "U2.IN2"] },
			{ "name": "MA", "pins": ["U2.OUT1", "J2.1"], "width": 0.3 },
			{ "name": "MB", "pins": ["U2.OUT2", "J2.2"], "width": 0.3 },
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
		drives: [{ part: 'pcb.J2', joint: 'belt', per: 40 }, { part: 'pcb.J2', joint: 'travel', per: 40 }],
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

	/** A run of the world in the worker, begun once the physics is there; its objects have no bodies here, so its joints turn its motor's rotor. */
	async function start(json: object = WORLD, boards: readonly IBaseHalfWorldRunBoardFiles[] = [{ object: 'pcb', file: 'conveyor.board.json', text: BOARD, firmware: new Uint8Array(4) }]) {
		const machine = new Machine();
		const received: number[][] = [];
		const runs = new BaseHalfWorldRuns(machine, testFootprints, machine.chip(conveyorChip(received)), physics);
		await runs.start({ type: 'basehalf.board.world.run', id: 3, files: { world: world(json), boards, meshes: [] } });
		return { machine, runs, received };
	}

	test('a run begins and says its boards, the joints a drive moves, and its numbers; its time follows real time in slices', async () => {
		const { machine, runs } = await start();
		assert.deepStrictEqual([machine.told.map(told => told.reply), runs.count], [[{
			type: 'basehalf.board.world.started', id: 3,
			boards: [{ object: 'pcb', chip: { part: 'U1', is: 'atmega328p', clock: 1000 }, powered: true, lights: ['D1'] }],
			driven: ['belt', 'travel'],
			numbers: [{ of: 'pcb.J4', kind: 'closed', value: 0 }, { of: 'belt', kind: 'joint', value: 0 }, { of: 'pcb.J2', kind: 'rpm', value: 0 }],
			findings: [],
			bodies: [],
			air: 25,
			// Its objects have no bodies here: no body moves (D193).
			moving: [],
			byHand: []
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
			still: frames.every(told => Object.keys(told.frame.joints).length === 0 && Object.keys(told.frame.lights).length === 0 && told.frame.numbers.length === 0 && told.frame.serial.length === 0 && Object.keys(told.frame.trails).length === 0)
		}, { apart: [true, true, true], time: true, behind: true, slices: true, still: true });
		runs.stop(3);
		assert.deepStrictEqual([machine.timers.length, runs.count], [0, 0]);
		const told = machine.told.length;
		machine.pass(500);
		assert.strictEqual(machine.told.length, told);
	});

	test('a press of the control moves the belt and the parcel, told at most 60 times a second, until the end switch closes and the firmware brakes', async () => {
		const { machine, runs } = await start();
		machine.pass(100);
		runs.press(3, 'startButton', true);
		machine.pass(50);
		runs.press(3, 'startButton', false, 50);
		machine.pass(3000);
		const frames = machine.frames;
		const moving = frames.filter(told => told.frame.joints['travel'] !== undefined);
		const gaps = moving.slice(1).map((told, index) => told.at - moving[index].at);
		// The belt and the parcel are told together, each time they moved, and never more often than a frame of a world's run: both follow
		// the motor's shaft at 40 mm a turn.
		assert.ok(moving.length > 60 && moving.every(told => Math.abs(told.frame.joints['belt'] - told.frame.joints['travel']) < 1e-6), String(moving.length));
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

	test('a key that latches: its press in the window turns it on and its let-go leaves it so; the board behind it starts from its reset, and a second press turns it off (D187)', async () => {
		// A key in the line from the supply to the chip, as a control of the world that latches.
		const keyed = BOARD
			.replace('{ "name": "5V", "pins": ["J1.VCC", "U1.VCC"] }', '{ "name": "RAW", "pins": ["J1.VCC", "J5.1"] },\n{ "name": "5V", "pins": ["J5.2", "U1.VCC"] }')
			.replace('{ "name": "J4", "footprint": "pinrow2", "at": [28, -12], "model": "button" },', '{ "name": "J4", "footprint": "pinrow2", "at": [28, -12], "model": "button" },\n{ "name": "J5", "footprint": "pinrow2", "at": [-24, -12], "model": "button" },');
		const json = {
			...WORLD,
			objects: [...WORLD.objects, { name: 'keySwitch', steps: [{ name: 'barrel', do: 'box', from: [20, 0, 0], to: [30, 10, 4] }] }],
			controls: [...WORLD.controls, { object: 'keySwitch', part: 'pcb.J5', latch: true }]
		};
		const { machine, runs } = await start(json, [{ object: 'pcb', file: 'conveyor.board.json', text: keyed, firmware: new Uint8Array(4) }]);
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

	test('a release that the worker hears with its press lets the button go only when it was down for as long as it was held', async () => {
		const { machine, runs } = await start();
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

	test('text reaches the port it is sent to, and what the board sends back is told by its board and its pin; a hand sets a joint no drive moves, which is never told', async () => {
		const { machine, runs, received } = await start();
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

	/**
	 * A printer's board (D189): a hot end whose heater a MOSFET switches from
	 * PB0, and step drivers at a sixteenth for x, y, and the extruder, their
	 * STEP on PD2, PD3, and PD4 and their DIR on PD5, PD6, and PD7.
	 */
	const PRINTER_BOARD = `{
		"board": 1,
		"outline": { "rect": [90, 60] },
		"bodies": { "hotend": { "capacity": 2, "loss": 0.065, "most": 285 }, "bed": { "capacity": 350, "loss": 1, "start": 55 } },
		"parts": [
			{ "name": "J1", "footprint": ${pads(3)}, "at": [-40, 0], "pins": { "VM": 1, "VCC": 2, "GND": 3 }, "model": { "is": "supply", "volts": { "VM": 12, "VCC": 5, "GND": 0 } } },
			{ "name": "U1", "footprint": ${pads(9)}, "at": [-18, 0], "pins": { "PD2": 1, "PD3": 2, "PD4": 3, "PD5": 4, "PD6": 5, "PD7": 6, "PB0": 7, "VCC": 8, "GND": 9 },
				"model": { "is": "atmega328p", "clock": 1000000, "firmware": "printer.hex" } },
			{ "name": "UX", "footprint": ${pads(4)}, "at": [10, 20], "pins": { "STEP": 1, "DIR": 2, "VM": 3, "GND": 4 }, "model": { "is": "stepper", "microsteps": 16 } },
			{ "name": "UY", "footprint": ${pads(4)}, "at": [10, 7], "pins": { "STEP": 1, "DIR": 2, "VM": 3, "GND": 4 }, "model": { "is": "stepper", "microsteps": 16 } },
			{ "name": "UE", "footprint": ${pads(4)}, "at": [10, -7], "pins": { "STEP": 1, "DIR": 2, "VM": 3, "GND": 4 }, "model": { "is": "stepper", "microsteps": 16 } },
			{ "name": "Q1", "footprint": ${pads(3)}, "at": [10, -20], "pins": { "G": 1, "S": 2, "D": 3 }, "model": { "is": "mosfet", "amps": 10 } },
			{ "name": "J5", "footprint": "pinrow2", "at": [30, -20], "model": { "is": "heater", "watts": 40, "volts": 12, "body": "hotend" } }
		],
		"nets": [
			{ "name": "VM", "pins": ["J1.VM", "UX.VM", "UY.VM", "UE.VM", "J5.1"] },
			{ "name": "5V", "pins": ["J1.VCC", "U1.VCC"] },
			{ "name": "GND", "pins": ["J1.GND", "U1.GND", "UX.GND", "UY.GND", "UE.GND", "Q1.S"] },
			{ "name": "XSTEP", "pins": ["U1.PD2", "UX.STEP"] }, { "name": "XDIR", "pins": ["U1.PD5", "UX.DIR"] },
			{ "name": "YSTEP", "pins": ["U1.PD3", "UY.STEP"] }, { "name": "YDIR", "pins": ["U1.PD6", "UY.DIR"] },
			{ "name": "ESTEP", "pins": ["U1.PD4", "UE.STEP"] }, { "name": "EDIR", "pins": ["U1.PD7", "UE.DIR"] },
			{ "name": "HEAT_GATE", "pins": ["U1.PB0", "Q1.G"] }, { "name": "HEAT", "pins": ["Q1.D", "J5.2"] }
		]
	}`;
	/** A nozzle at x and y over the printer's board, on belts of 40 mm a turn, 80 sixteenths a millimetre; its block shows the hot end, and it leaves a trail while the extruder feeds. */
	const PRINTER = {
		world: 1,
		parameters: { x: { value: 10, range: [0, 200] }, y: { value: 10, range: [0, 200] }, e: 0 },
		objects: [
			{ name: 'pcb', board: 'printer.board.json', at: [250, 0, 0] },
			{ name: 'nozzle', at: ['x', 'y', 0.2], steps: [{ name: 'tip', do: 'cone', from: [0, 0, 0], to: [0, 0, 10], radius: [0.2, 3] }] },
			{ name: 'block', at: ['x', 'y', 10], steps: [{ name: 'body', do: 'box', from: [-8, -8, 0], to: [8, 8, 12] }] }
		],
		drives: [{ part: 'pcb.UX', joint: 'x', per: 40 }, { part: 'pcb.UY', joint: 'y', per: 40 }, { part: 'pcb.UE', joint: 'e', per: 40 }],
		trails: [{ object: 'nozzle', while: 'e' }],
		heats: [{ object: 'block', body: 'pcb.hotend' }]
	};
	const printerFiles: readonly IBaseHalfWorldRunBoardFiles[] = [{ object: 'pcb', file: 'printer.board.json', text: PRINTER_BOARD, firmware: new Uint8Array(4) }];
	/**
	 * The printer's firmware, played a call each `every` microseconds: its
	 * heater on for the first `heating` seconds; and a zigzag of so many legs,
	 * each twelve sixteenths of y up or down while the extruder feeds and one
	 * of x on, a step taking two calls: a corner every leg, 0.15 mm from the
	 * line of its neighbours, which the path keeps.
	 */
	function printerChip(heating: number, legs: number, every = 1): BaseHalfBoardChipMaker {
		let leg = 0, steps = 0, high = false;
		return playedChip(['PD2', 'PD3', 'PD4', 'PD5', 'PD6', 'PD7', 'PB0'], every, (cycle, io) => {
			if (cycle === 0) {
				leg = steps = 0;
				high = false;
				io.set('PD5', 'high');
				io.set('PD7', 'high');
			}
			io.set('PB0', cycle < heating * 1e6 ? 'high' : 'low');
			if (high) {
				['PD2', 'PD3', 'PD4'].forEach(pin => io.set(pin, 'low'));
				high = false;
				return;
			}
			if (leg >= legs) {
				return;
			}
			if (steps < 12) {
				io.set('PD6', leg % 2 === 0 ? 'high' : 'low');
				io.set('PD3', 'high');
				io.set('PD4', 'high');
				steps++;
			} else {
				io.set('PD2', 'high');
				steps = 0;
				leg++;
			}
			high = true;
		});
	}

	test('each body of a board is a row of the numbers with its temperature to a tenth, and whether a heater of it was on since the last look, told when either changes (D189)', async () => {
		const machine = new Machine();
		machine.cycleCost = 0.00025;
		const runs = new BaseHalfWorldRuns(machine, testFootprints, machine.chip(printerChip(1.5, 0)), physics);
		await runs.start({ type: 'basehalf.board.world.run', id: 5, files: { world: world(PRINTER), boards: printerFiles, meshes: [] } });
		const started = machine.told[0].reply;
		assert.ok(started.type === 'basehalf.board.world.started');
		// The bodies come first, in the order of the file, each at its start; and what an object that shows one is drawn against.
		assert.deepStrictEqual([started.numbers.slice(0, 2), started.bodies, started.air], [
			[{ of: 'pcb.hotend', kind: 'celsius', value: 25, on: false }, { of: 'pcb.bed', kind: 'celsius', value: 55, on: false }],
			[{ of: 'pcb.hotend', most: 285 }, { of: 'pcb.bed' }], 25
		]);
		machine.pass(3000);
		const rows = machine.frames.flatMap(told => told.frame.numbers.filter(number => number.of === 'pcb.hotend').map(number => ({ ...number, at: told.frame.time })));
		// Heated by 38.9 W for 1.5 s, the block of 2 J/K comes to some 53 degrees, its tenths told at each look, the heater on all
		// the while; then the heater is off, told once, and the block cools.
		const on = rows.filter(row => row.on);
		const off = rows.filter(row => !row.on);
		assert.ok(on.length > 50 && on.every((row, index) => index === 0 || row.value > on[index - 1].value) && on.every(row => row.at <= 1.52), JSON.stringify(on.slice(-2)));
		assert.ok(Math.abs(Math.max(...rows.map(row => row.value)) - 53.4) < 0.3, JSON.stringify(rows.slice(-3)));
		assert.ok(off.length > 3 && off[0].at >= 1.5 && off.every((row, index) => index === 0 || row.value < off[index - 1].value), JSON.stringify(off.slice(0, 3)));
		assert.ok(rows.every((row, index) => index === 0 || row.value !== rows[index - 1].value || row.on !== rows[index - 1].on));
		// The bed, which no heater heats, cools from where it starts by its loss to the air, a tenth at a time.
		assert.deepStrictEqual(machine.frames.flatMap(told => told.frame.numbers.filter(number => number.of === 'pcb.bed')), [54.9, 54.8, 54.7].map(value => ({ of: 'pcb.bed', kind: 'celsius', value, on: false })));
		runs.stop(5);
	});

	test('a trail\'s points are told as its path grows, with the stretch being made, the path within its tolerance; nothing is told of a trail that did not grow (D189, D193)', async function () {
		// A zigzag of 310 legs, a step each 120 microseconds, a leg each 3 milliseconds: under physics a trail takes its point at each step
		// of the physics, a millisecond apart, and a run makes up at most 2 s, so that a frame tells at most some 2,000 of its points, well
		// within the 10,000 a frame takes (D193). A stepper's rotor follows a zigzag of 160 Hz: on its magnets' spring it swings at
		// 306 Hz, and of a leg each millisecond it follows less than the path's tolerance, a line with no corners to keep (D224).
		this.timeout(20_000);
		const machine = new Machine();
		machine.cycleCost = 0.000001;
		const legs = 310;
		const runs = new BaseHalfWorldRuns(machine, testFootprints, machine.chip(printerChip(0, legs, 120)), physics);
		await runs.start({ type: 'basehalf.board.world.run', id: 6, files: { world: world(PRINTER), boards: printerFiles, meshes: [] } });
		machine.pass(1000);
		const told = machine.frames.filter(each => each.frame.trails['nozzle']);
		const kept = told.map(each => each.frame.trails['nozzle'].kept.length / 4);
		assert.ok(told.length > 10 && kept.every(count => count <= BASEHALF_WORLD_RUN_TRAIL_FRAME_MOST), JSON.stringify(kept));
		// The points told and the stretch last told make the path as the runner keeps it, in the numbers a frame tells.
		const points: number[] = [];
		for (const each of told) {
			points.push(...each.frame.trails['nozzle'].kept);
		}
		const open = told.at(-1)!.frame.trails['nozzle'].open;
		const runner = startBaseHalfWorldRun(world(PRINTER), [baseHalfWorldRunBoardOf('pcb', readBaseHalfWorldRunBoard('pcb', 'printer.board.json', PRINTER_BOARD, testFootprints, undefined).board!, new Uint8Array(4), () => ({})).board!], printerChip(0, legs, 120), { engine, meshes: new Map() });
		runner.advance(1);
		const path = runner.trail('nozzle')!.polylines;
		runner.dispose();
		assert.strictEqual(path.length, 1);
		const all = [...points, ...open];
		assert.deepStrictEqual([all[3], all.slice(4).filter((_, index) => index % 4 === 3).every(begins => begins === 0)], [1, true]);
		// The stretch being made is kept to the tolerance again from where it stood when last asked (D189): the path told over the
		// frames of the zigzag, asked each frame, and the runner's, asked once, are the same way within the path's 0.05 mm.
		const way = Array.from({ length: all.length / 4 }, (_, index) => [all[index * 4], all[index * 4 + 1], all[index * 4 + 2]]);
		const fromWay = (point: readonly number[], way: readonly (readonly number[])[]) => Math.min(...way.slice(1).map((end, index) => {
			const start = way[index];
			const along = end.map((value, axis) => value - start[axis]);
			const size = along.reduce((sum, value) => sum + value * value, 0);
			const share = size > 0 ? Math.max(0, Math.min(1, point.reduce((sum, value, axis) => sum + (value - start[axis]) * along[axis], 0) / size)) : 0;
			return Math.hypot(...point.map((value, axis) => value - (start[axis] + share * along[axis])));
		}));
		assert.ok(way.every(point => fromWay(point, path[0]) <= 0.05 + 1e-6) && path[0].every(point => fromWay(point, way) <= 0.05 + 1e-6));
		// A corner each two legs or so: some hundreds of points.
		assert.ok(path[0].length > 200 && way.length > 200, JSON.stringify([path[0].length, way.length]));
		// The zigzag is done: nothing more is told of the trail.
		const frames = machine.frames.length;
		machine.pass(300);
		assert.ok(machine.frames.length > frames && machine.frames.slice(frames).every(each => !each.frame.trails['nozzle']));
		runs.stop(6);
	});

	test('lines sent to a port go a line at a time after each answer, the window told how many were sent and the line that waits in the frames that changed it, and a stop sends no more (D190)', async () => {
		const { machine, runs, received } = await start();
		machine.pass(50);
		// The board sends back what it takes: a line that begins with "ok" comes back as its own answer.
		runs.stream(3, 'pcb', undefined, [{ line: 1, text: 'ok 1' }, { line: 2, text: 'ok 2' }, { line: 4, text: 'ok 4' }], 'ok', 'job.gcode');
		machine.pass(300);
		assert.deepStrictEqual(received.map(([, ...bytes]) => String.fromCharCode(...bytes)), ['ok 1\n', 'ok 2\n', 'ok 4\n']);
		const told = machine.frames.flatMap(each => each.frame.streams ?? []);
		assert.deepStrictEqual(told.at(-1), { board: 'pcb', pin: 'U1.PD0', sent: 3, lines: 3, ended: 'answered' });
		assert.ok(told.length >= 1 && told.every((each, index) => index === 0 || JSON.stringify(each) !== JSON.stringify(told[index - 1])), JSON.stringify(told));
		// A line whose echo is no answer waits, which the window is told; a stop sends no more, and the window is told that.
		runs.stream(3, 'pcb', 'PD0', [{ line: 1, text: 'G28' }, { line: 2, text: 'G1 X1' }], 'ok', 'two.gcode');
		machine.pass(100);
		assert.deepStrictEqual(machine.frames.flatMap(each => each.frame.streams ?? []).at(-1), { board: 'pcb', pin: 'U1.PD0', sent: 1, lines: 2, waiting: { line: 1, text: 'G28' } });
		runs.stopStream(3, 'pcb', 'PD0');
		machine.pass(100);
		assert.deepStrictEqual(machine.frames.flatMap(each => each.frame.streams ?? []).at(-1), { board: 'pcb', pin: 'U1.PD0', sent: 1, lines: 2, waiting: { line: 1, text: 'G28' }, ended: 'stopped' });
		assert.strictEqual(received.length, 4);
		runs.stop(3);
	});

	test('a trail is told by its name, and one made on an object in that object\'s coordinates (D190)', async function () {
		this.timeout(10_000);
		const machine = new Machine();
		machine.cycleCost = 0.000001;
		const named = { ...PRINTER, objects: [...PRINTER.objects, { name: 'bed', at: [0, 'y', 0], steps: [{ name: 'plate', do: 'box', from: [0, 0, -3], to: [200, 200, 0] }] }], trails: [{ name: 'print', object: 'nozzle', while: 'e', on: 'bed' }, { object: 'nozzle', while: 'e' }] };
		const runs = new BaseHalfWorldRuns(machine, testFootprints, machine.chip(printerChip(0, 40)), physics);
		await runs.start({ type: 'basehalf.board.world.run', id: 7, files: { world: world(named), boards: printerFiles, meshes: [] } });
		machine.pass(200);
		const told = (name: string) => machine.frames.flatMap(each => each.frame.trails[name] ? [...each.frame.trails[name].kept, ...each.frame.trails[name].open] : []);
		// On the bed, which moves with y, the nozzle stands at its y less the bed's: every point of the print has y 0, where in the world it goes up and down.
		const print = told('print');
		assert.ok(print.length > 0 && print.filter((_, index) => index % 4 === 1).every(y => y === 0), JSON.stringify(print.slice(0, 12)));
		assert.ok(told('nozzle').filter((_, index) => index % 4 === 1).some(y => y !== 10));
		runs.stop(7);
	});

	test('what cannot begin is said in the command\'s words, and holds nothing', async () => {
		const ended = async (json: object, boards?: readonly IBaseHalfWorldRunBoardFiles[]) => {
			const { machine, runs } = await start(json, boards);
			assert.deepStrictEqual([runs.count, machine.timers.length], [0, 0]);
			const reply = machine.told[0].reply;
			return reply.type === 'basehalf.board.world.ended' ? reply.message : JSON.stringify(reply);
		};
		assert.strictEqual(await ended({ ...WORLD, drives: [{ part: 'pcb.J4', joint: 'belt', per: 40 }] }), 'drives[0]: "pcb.J4" is a part whose model is "button", and a drive is moved by a motor, a stepper, or a servo.');
		assert.strictEqual(await ended(WORLD, [{ object: 'pcb', file: 'conveyor.board.json', text: BOARD }]), 'No firmware is given for "pcb.U1".');
		assert.strictEqual(await ended(WORLD, [{ object: 'pcb', file: 'conveyor.board.json', text: BOARD.replace(', "firmware": "conveyor.hex"', ''), firmware: new Uint8Array(4) }]),
			'No firmware is named for "pcb.U1": give "firmware" in the model of "U1" in conveyor.board.json.');
		assert.match(await ended(WORLD, [{ object: 'pcb', file: 'conveyor.board.json', text: BOARD.replace('"pinrow2", "at": [28, 12]', '"pinrow9", "at": [28, 12]'), firmware: new Uint8Array(4) }]),
			/^The board file conveyor\.board\.json of "pcb" has an error on line 9: /);
	});
});
