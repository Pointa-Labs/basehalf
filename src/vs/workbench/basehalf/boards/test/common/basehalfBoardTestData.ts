/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { checkBaseHalfBoard } from '../../../../../platform/basehalfBoards/common/basehalfBoardCheck.js';
import { IBaseHalfBoardCopper } from '../../../../../platform/basehalfBoards/common/basehalfBoardCopper.js';
import { layOutBaseHalfBoard } from '../../../../../platform/basehalfBoards/common/basehalfBoardLayout.js';
import { readBaseHalfBoard } from '../../../../../platform/basehalfBoards/common/basehalfBoardReader.js';
import { testFootprints } from '../../../../../platform/basehalfBoards/test/common/basehalfBoardTestFootprints.js';
import { BaseHalfBoardPinState } from '../../../../../platform/basehalfBoards/common/basehalfBoardCircuit.js';
import { BaseHalfBoardChipMaker, IBaseHalfBoardChip, IBaseHalfBoardChipEvents } from '../../../../../platform/basehalfBoards/common/basehalfBoardRun.js';
import { IBaseHalfBoardBuiltData, baseHalfBoardPartData } from '../../common/basehalfBoardWorkerProtocol.js';

/**
 * A board with its copper written by hand, for the tests of the window that
 * run without the engine's libraries. It is 20 by 10 mm.
 *
 * - R1 stands at [-5, 0] and R2 at [5, 0] on the top, each a chip of two
 *   pads: at x = -5.825, -4.175, 4.175, and 5.825, 0.8 wide and 0.95 high.
 * - C1 stands at [0, -3] on the bottom, so it is mirrored: its pad 1 is at
 *   [0.825, -3] and its pad 2 at [-0.825, -3].
 * - J1 stands at [0, 3] on the top: two pads with holes at x = -1.27 and
 *   1.27, 1.5 across, which go through the board.
 * - The hole H1 is at [8, 3], 1 across.
 * - The net A joins R1.2 and R2.1 by one straight trace on the top.
 * - The net B joins R1.1 and C1.1: a trace on the top down to a via at
 *   [-5.825, -2], and from it a trace on the bottom around C1's other pad.
 * - The net C names R2.2 and J1.1 and has no copper: it is not connected.
 * - J1.2 is in no net.
 */
export const TEST_BOARD_TEXT = `{
	"board": 1,
	"outline": { "rect": [20, 10] },
	"holes": [ { "name": "H1", "at": [8, 3], "diameter": 1 } ],
	"parts": [
		{ "name": "R1", "footprint": "0603", "at": [-5, 0], "value": "10k" },
		{ "name": "R2", "footprint": "0603", "at": [5, 0] },
		{ "name": "C1", "footprint": "0603", "at": [0, -3], "side": "bottom", "value": "100nF" },
		{ "name": "J1", "footprint": "pinrow2", "at": [0, 3], "pins": { "SIG": 1 } }
	],
	"nets": [
		{ "name": "A", "pins": ["R1.2", "R2.1"] },
		{ "name": "B", "pins": ["R1.1", "C1.1"] },
		{ "name": "C", "pins": ["R2.2", "J1.SIG"] }
	]
}`;

export const TEST_BOARD_COPPER: IBaseHalfBoardCopper = {
	nets: [
		{ net: 'A', traces: [{ side: 'top', width: 0.2, points: [[-4.175, 0], [4.175, 0]] }], vias: [] },
		{
			net: 'B',
			traces: [
				{ side: 'top', width: 0.2, points: [[-5.825, 0], [-5.825, -2]] },
				{ side: 'bottom', width: 0.2, points: [[-5.825, -2], [-5.825, -4.4], [0.825, -4.4], [0.825, -3]] }
			],
			vias: [{ at: [-5.825, -2], pad: 0.6, drill: 0.3 }]
		}
	]
};

/** The board of {@link TEST_BOARD_TEXT} as the engine would answer it, with the copper given: laid out and checked. */
export function testBoard(copper: IBaseHalfBoardCopper = TEST_BOARD_COPPER, text = TEST_BOARD_TEXT): IBaseHalfBoardBuiltData {
	const reading = readBaseHalfBoard(text, testFootprints);
	assert.deepStrictEqual(reading.errors, undefined);
	const board = reading.board!;
	const layout = layOutBaseHalfBoard(board);
	return { layout, copper, check: checkBaseHalfBoard(layout, copper), parts: board.parts.map(baseHalfBoardPartData) };
}

/**
 * A board that runs, for the tests of a run in the window. It is 30 by
 * 20 mm, and its microcontroller's clock is 1000 cycles a second, so that a
 * cycle is a thousandth of a second.
 *
 * - J1 at [-11, 0] is the supply: 5 V and ground.
 * - U1 at [0, 0] is the microcontroller, with its firmware named as
 *   `build/main.hex`: PB4 drives the lights, and PB3 reads the button.
 * - R1 at [8, 6] leads from PB4 to the anodes of D1, at [11, 6] on the top,
 *   and of D2, at [11, -6] on the bottom.
 * - SW1 at [-6, -6], whose pads the file gives, joins PB3 to ground. Its
 *   place reaches from x = -8.8 to -3.2 and from y = -6.9 to -5.1.
 * - R2 at [8, 0] has no model: it is not in the circuit.
 */
export const TEST_RUN_BOARD_TEXT = `{
	"board": 1,
	"outline": { "rect": [30, 20] },
	"parts": [
		{ "name": "J1", "footprint": "pinrow2", "at": [-11, 0], "rotate": 90, "pins": { "VCC": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VCC": 5, "GND": 0 } } },
		{ "name": "U1", "footprint": "sot223", "at": [0, 0], "value": "ATtiny85", "pins": { "GND": 1, "PB4": 2, "PB3": 3, "VCC": 4 },
			"model": { "is": "attiny85", "clock": 1000, "firmware": "build/main.hex" } },
		{ "name": "R1", "footprint": "0603", "at": [8, 6], "model": "resistor" },
		{ "name": "D1", "footprint": "0603", "at": [11, 6], "pins": { "A": 1, "K": 2 }, "model": "led" },
		{ "name": "D2", "footprint": "0603", "at": [11, -6], "side": "bottom", "pins": { "A": 1, "K": 2 }, "model": "led" },
		{ "name": "SW1", "footprint": { "pads": [{ "pin": 1, "at": [-2.2, 0], "size": [1.2, 1.8] }, { "pin": 2, "at": [2.2, 0], "size": [1.2, 1.8] }] }, "at": [-6, -6], "model": "button" },
		{ "name": "R2", "footprint": "0603", "at": [8, 0] }
	],
	"nets": [
		{ "name": "5V", "pins": ["J1.VCC", "U1.VCC"] },
		{ "name": "GND", "pins": ["J1.GND", "U1.GND", "D1.K", "D2.K", "SW1.2"] },
		{ "name": "LED", "pins": ["U1.PB4", "R1.1"] },
		{ "name": "LED_A", "pins": ["R1.2", "D1.A", "D2.A"] },
		{ "name": "BUTTON", "pins": ["U1.PB3", "SW1.1"] }
	]
}`;

/** The pads of a chip of two rows written into a board file: `count` pads, the first row from the left and the second back from the right. */
function rowsOfPads(count: number): string {
	const half = count / 2;
	return Array.from({ length: count }, (_, index) => `{ "pin": ${index + 1}, "at": [${((index < half ? index : count - 1 - index) - (half - 1) / 2) * 1.27}, ${index < half ? -2.7 : 2.7}], "size": [0.6, 1.5] }`).join(', ');
}

/**
 * A board that runs logic of its own and has no microcontroller, for the
 * tests of a run in the window. It is 40 by 24 mm.
 *
 * - J1 at [-16, 0] is the supply: 3.3 V and ground.
 * - X1 at [-8, 6] is a clock of 1 kHz.
 * - U1 at [2, 0] is the counter of four bits of the engine's tests, with
 *   its netlist named as `logic/counter.json`: its `en` is high, and its
 *   `rst` is held low by R1 and high while SW1 is pressed.
 * - SW1 at [-8, -9] has its pads in the file. Its place reaches from
 *   x = -10.8 to -5.2 and from y = -9.9 to -8.1.
 * - R2 leads from the counter's highest bit to D1 at [16, 6], and R3 from
 *   `full` to D2 at [16, -6].
 */
export const TEST_LOGIC_BOARD_TEXT = `{
	"board": 1,
	"outline": { "rect": [40, 24] },
	"parts": [
		{ "name": "J1", "footprint": "pinrow2", "at": [-16, 0], "rotate": 90, "pins": { "V": 1, "G": 2 }, "model": { "is": "supply", "volts": { "V": 3.3, "G": 0 } } },
		{ "name": "X1", "footprint": "sot223", "at": [-8, 6], "pins": { "VCC": 1, "OUT": 2, "GND": 3 }, "model": { "is": "clock", "hertz": 1000 } },
		{ "name": "U1", "footprint": { "pads": [${rowsOfPads(14)}] }, "at": [2, 0], "value": "counter",
			"pins": { "clk": 1, "rst": 2, "en": 3, "GND": 7, "count_3": 8, "full": 9, "VCC": 14 },
			"model": { "is": "logic", "netlist": "logic/counter.json" } },
		{ "name": "R1", "footprint": "0603", "at": [-8, -5], "model": "resistor" },
		{ "name": "SW1", "footprint": { "pads": [{ "pin": 1, "at": [-2.2, 0], "size": [1.2, 1.8] }, { "pin": 2, "at": [2.2, 0], "size": [1.2, 1.8] }] }, "at": [-8, -9], "model": "button" },
		{ "name": "R2", "footprint": "0603", "at": [12, 6], "model": "resistor" },
		{ "name": "D1", "footprint": "0603", "at": [16, 6], "pins": { "A": 1, "K": 2 }, "model": "led" },
		{ "name": "R3", "footprint": "0603", "at": [12, -6], "model": "resistor" },
		{ "name": "D2", "footprint": "0603", "at": [16, -6], "pins": { "A": 1, "K": 2 }, "model": "led" }
	],
	"nets": [
		{ "name": "3V3", "pins": ["J1.V", "X1.VCC", "U1.VCC", "U1.en", "SW1.1"] },
		{ "name": "GND", "pins": ["J1.G", "X1.GND", "U1.GND", "R1.2", "D1.K", "D2.K"] },
		{ "name": "CLK", "pins": ["X1.OUT", "U1.clk"] },
		{ "name": "RST", "pins": ["U1.rst", "SW1.2", "R1.1"] },
		{ "name": "HIGH_BIT", "pins": ["U1.count_3", "R2.1"] },
		{ "name": "D1_A", "pins": ["R2.2", "D1.A"] },
		{ "name": "FULL", "pins": ["U1.full", "R3.1"] },
		{ "name": "D2_A", "pins": ["R3.2", "D2.A"] }
	]
}`;

/**
 * A board with a microcontroller and logic of its own, for the tests of a
 * run in the window: the board of {@link TEST_RUN_BOARD_TEXT} with one light,
 * and beside its microcontroller the two registers in a chain of the
 * engine's tests, U3 at [8, -4], with their netlist named as
 * `logic/divider.json`.
 *
 * - PB4 of the microcontroller clocks the first register.
 * - `rst_n` is held high by R3 and low while SW1 is pressed.
 * - `half`, the first register, lights D1 through R1.
 * - `quarter`, the second, goes back to PB3, which the firmware reads.
 */
export const TEST_BOTH_BOARD_TEXT = `{
	"board": 1,
	"outline": { "rect": [30, 20] },
	"parts": [
		{ "name": "J1", "footprint": "pinrow2", "at": [-11, 0], "rotate": 90, "pins": { "VCC": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VCC": 5, "GND": 0 } } },
		{ "name": "U1", "footprint": "sot223", "at": [0, 0], "value": "ATtiny85", "pins": { "GND": 1, "PB4": 2, "PB3": 3, "VCC": 4 },
			"model": { "is": "attiny85", "clock": 1000, "firmware": "build/main.hex" } },
		{ "name": "U3", "footprint": { "pads": [${rowsOfPads(8)}] }, "at": [8, -4], "value": "divider",
			"pins": { "clk": 1, "rst_n": 2, "half": 3, "GND": 4, "quarter": 5, "VCC": 8 },
			"model": { "is": "logic", "netlist": "logic/divider.json" } },
		{ "name": "R1", "footprint": "0603", "at": [8, 6], "model": "resistor" },
		{ "name": "D1", "footprint": "0603", "at": [11, 6], "pins": { "A": 1, "K": 2 }, "model": "led" },
		{ "name": "R3", "footprint": "0603", "at": [-6, -3], "model": "resistor" },
		{ "name": "SW1", "footprint": { "pads": [{ "pin": 1, "at": [-2.2, 0], "size": [1.2, 1.8] }, { "pin": 2, "at": [2.2, 0], "size": [1.2, 1.8] }] }, "at": [-6, -6], "model": "button" }
	],
	"nets": [
		{ "name": "5V", "pins": ["J1.VCC", "U1.VCC", "U3.VCC", "R3.1"] },
		{ "name": "GND", "pins": ["J1.GND", "U1.GND", "U3.GND", "D1.K", "SW1.2"] },
		{ "name": "WAVE", "pins": ["U1.PB4", "U3.clk"] },
		{ "name": "RESET_N", "pins": ["U3.rst_n", "R3.2", "SW1.1"] },
		{ "name": "HALF", "pins": ["U3.half", "R1.1"] },
		{ "name": "LED_A", "pins": ["R1.2", "D1.A"] },
		{ "name": "QUARTER", "pins": ["U3.quarter", "U1.PB3"] }
	]
}`;

/** One step of a microcontroller that a test plays: at a cycle, what its pins do, which it reads, what it sends, and what its bus hardware does, which is told the events. */
export interface IScriptedChipStep {
	readonly at: number;
	readonly pins?: Readonly<Record<string, BaseHalfBoardPinState>>;
	readonly read?: readonly string[];
	readonly send?: string;
	readonly does?: (events: IBaseHalfBoardChipEvents) => void;
}

/**
 * A microcontroller played by a script, in place of the engine's own: it has
 * the pins PB3 and PB4, does at each cycle what the script says, and after
 * the script's last step, when `mirror` is given, drives the second pin of it
 * high whenever it finds the first one low, every `every` cycles. `fails` is
 * the cycle at which it breaks.
 */
export function scriptedTestChip(script: readonly IScriptedChipStep[], more: { readonly mirror?: readonly [string, string]; readonly every?: number; readonly fails?: number } = {}): BaseHalfBoardChipMaker {
	return (_kind, _clock, firmware, events): IBaseHalfBoardChip => {
		if (firmware.length > 64) {
			throw new Error(`The firmware is ${firmware.length} bytes, and the program memory of this chip holds 64.`);
		}
		const states = new Map<string, BaseHalfBoardPinState>([['PB3', 'input'], ['PB4', 'input']]);
		const inputs = new Map<string, boolean>();
		let next = 0;
		let looked = 0;
		const chip: IBaseHalfBoardChip & { cycles: number } = {
			cycles: 0,
			pins: [...states.keys()],
			pin: name => states.get(name) ?? 'input',
			setInput: (name, high) => inputs.set(name, high),
			run: until => {
				if (more.fails !== undefined && until >= more.fails) {
					chip.cycles = more.fails;
					throw new Error('The chip broke.');
				}
				for (; next < script.length && script[next].at <= until; next++) {
					const step = script[next];
					chip.cycles = step.at;
					if (step.pins) {
						Object.entries(step.pins).forEach(([name, state]) => states.set(name, state));
						events.pinsChanged();
					}
					if (step.read) {
						events.read(step.read);
					}
					for (const letter of step.send ?? '') {
						events.serial('PB1', 9600, letter.charCodeAt(0));
					}
					step.does?.(events);
				}
				if (more.mirror && more.every) {
					for (looked = Math.max(looked, more.every); looked <= until; looked += more.every) {
						chip.cycles = looked;
						const wanted: BaseHalfBoardPinState = inputs.get(more.mirror[0]) ? 'low' : 'high';
						if (states.get(more.mirror[1]) !== wanted) {
							states.set(more.mirror[1], wanted);
							events.pinsChanged();
						}
					}
				}
				chip.cycles = until;
			}
		};
		return chip;
	};
}
