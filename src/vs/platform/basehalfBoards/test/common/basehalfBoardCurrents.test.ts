/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfBoardPinState, IBaseHalfBoardCircuit, solveBaseHalfBoardCircuit } from '../../common/basehalfBoardCircuit.js';
import { baseHalfBoardCircuitOf } from '../../common/basehalfBoardCircuitOf.js';
import { BaseHalfBoardCurrents } from '../../common/basehalfBoardCurrents.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { BASEHALF_BOARD_RUN_NOT_MODELLED, BASEHALF_BOARD_RUN_NOT_MODELLED_AT_REST, IBaseHalfBoardChip, IBaseHalfBoardChipEvents, IBaseHalfBoardRunReport, runBaseHalfBoard, startBaseHalfBoardRun } from '../../common/basehalfBoardRun.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';

/**
 * The currents of a run (docs/specs/board-running.md, "The currents of a
 * run"), with a microcontroller played by a script that goes through
 * states: each state worked out once, the most with its time, the average
 * weighted by the time in each state, a battery's hours, what is over a
 * rating with its fix, what is said beside a part, and what the chip
 * measures of the circuit.
 */
suite('BaseHalf boards: the currents of a run (D168)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	/** The chip's clock: 8 MHz, at which it draws 0.13 mA a megahertz and a volt, 5.2 mA at 5 V. */
	const CLOCK = 8_000_000;

	/**
	 * A board of an ATmega328P at 5 V: a light on PB5 through R1, a divider of
	 * two resistors of 10 k on PC0, a button from PD2 to the ground, and PC1
	 * to a test point. `change` rewrites the text for a planted fault.
	 */
	const board = (change: (text: string) => string = text => text) => change(`{
		"board": 1,
		"outline": { "rect": [40, 30] },
		"parts": [
			{ "name": "J1", "footprint": "pinrow2", "at": [-15, 0], "pins": { "VCC": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VCC": 5, "GND": 0 }, "capacity": 100 } },
			{ "name": "U1", "footprint": { "pads": [${Array.from({ length: 8 }, (_, index) => `{ "pin": ${index + 1}, "at": [${index * 1.27}, 0], "size": [0.6, 1.5] }`).join(', ')}] }, "at": [-8, 5],
				"pins": { "VCC": 1, "GND": 2, "PB5": 3, "PD2": 4, "PD3": 5, "PC0": 6, "PC1": 7 },
				"model": { "is": "atmega328p", "clock": ${CLOCK} } },
			{ "name": "R1", "footprint": "0603", "at": [5, 8], "value": "330", "model": "resistor" },
			{ "name": "D1", "footprint": "0603", "at": [9, 8], "value": "red", "pins": { "A": 1, "K": 2 }, "model": { "is": "led", "amps": 0.02 } },
			{ "name": "R2", "footprint": "0603", "at": [5, -4], "value": "10k", "model": "resistor" },
			{ "name": "R3", "footprint": "0603", "at": [9, -4], "value": "10k", "model": "resistor" },
			{ "name": "SW1", "footprint": "0603", "at": [5, -9], "model": "button" },
			{ "name": "TP1", "footprint": "pinrow2", "at": [-5, -9], "value": "test" }
		],
		"nets": [
			{ "name": "5V", "pins": ["J1.VCC", "U1.VCC", "R2.1"] },
			{ "name": "GND", "pins": ["J1.GND", "U1.GND", "D1.K", "R3.2", "SW1.2"] },
			{ "name": "LED", "pins": ["U1.PB5", "R1.1"] },
			{ "name": "LED_A", "pins": ["R1.2", "D1.A"] },
			{ "name": "SENSE", "pins": ["R2.2", "R3.1", "U1.PC0"] },
			{ "name": "BUTTON", "pins": ["U1.PD2", "SW1.1"] },
			{ "name": "OUTSIDE", "pins": ["U1.PC1", "TP1.1"] }
		]
	}`);

	function circuitOf(text: string): IBaseHalfBoardCircuit {
		const reading = readBaseHalfBoard(text, testFootprints);
		assert.deepStrictEqual(reading.errors, undefined);
		return baseHalfBoardCircuitOf(reading.board!);
	}

	type Step = { readonly at: number; readonly pins?: Record<string, BaseHalfBoardPinState>; readonly measure?: string };

	/** A microcontroller played by a script, each step at a time in seconds: what its pins do, and a pin it measures, whose reading is kept. */
	function scripted(script: readonly Step[], readings: number[] = []) {
		return (_kind: string, _clock: number, _firmware: Uint8Array, events: IBaseHalfBoardChipEvents): IBaseHalfBoardChip => {
			const states = new Map<string, BaseHalfBoardPinState>(['PB5', 'PD2', 'PD3', 'PC0', 'PC1'].map(pin => [pin, 'input']));
			let next = 0;
			const played: IBaseHalfBoardChip & { cycles: number } = {
				cycles: 0,
				pins: [...states.keys()],
				pin: name => states.get(name) ?? 'input',
				setInput: () => { },
				run: until => {
					for (; next < script.length && Math.round(script[next].at * CLOCK) <= until; next++) {
						const step = script[next];
						played.cycles = Math.round(step.at * CLOCK);
						if (step.pins) {
							Object.entries(step.pins).forEach(([name, state]) => states.set(name, state));
							events.pinsChanged();
						}
						if (step.measure) {
							readings.push(events.measure(step.measure, undefined, 1024));
						}
					}
					played.cycles = until;
				}
			};
			return played;
		};
	}

	/** The light blinks: on from 0.25 to 0.5 s and from 0.75 to 1 s, and the button's pin reads with its pull-up. */
	const BLINK: readonly Step[] = [
		{ at: 0, pins: { PB5: 'low', PD2: 'pullup' } },
		{ at: 0.25, pins: { PB5: 'high' } }, { at: 0.5, pins: { PB5: 'low' } },
		{ at: 0.75, pins: { PB5: 'high' } }, { at: 1, pins: { PB5: 'low' } }
	];
	const run = (text: string, script: readonly Step[] = BLINK, more: Partial<Parameters<typeof runBaseHalfBoard>[3]> = {}): IBaseHalfBoardRunReport =>
		runBaseHalfBoard(circuitOf(text), new Uint8Array(4), scripted(script), { for: 1, presses: [], ...more });

	test('the most of each part with the time of its state, the supply\'s average over the time in each state, and a battery\'s hours', () => {
		const report = run(board(), BLINK, { presses: [{ part: 'SW1', at: 0.6, for: 0.1 }] });
		// The chip's own 5.2 mA; the light (5 - 1.8) / (25 + 330 + 10) = 8.76712 mA; the divider 5 / 20000 = 0.25 mA; the pull-up 5 / 35000.1 =
		// 0.142857 mA while the button is down. The supply's most is 5.2 + 8.76712 + 0.25 = 14.2171 mA, from 0.25 s. Its average: the light
		// half of the second and the pull-up a tenth, 5.2 + 0.25 + 8.76712 / 2 + 0.142857 / 10 = 9.84785 mA, and 100 mAh last 10.1545 hours.
		assert.deepStrictEqual([report.ok, report.currents, report.notModelled], [true, {
			supplies: { J1: { amps: 0.0142, at: 0.25, average: 0.00985, hours: 10.2 } },
			parts: {
				// Its own 5.2 mA and the light's 8.76712 mA.
				U1: { amps: 0.014, at: 0.25, pins: { PB5: { amps: 0.00877, at: 0.25 }, PD2: { amps: 0.000143, at: 0.6 } } },
				R1: { amps: 0.00877, watts: 0.0254, at: 0.25 },
				D1: { amps: 0.00877, watts: 0.0165, at: 0.25 },
				R2: { amps: 0.00025, watts: 0.000625, at: 0 },
				R3: { amps: 0.00025, watts: 0.000625, at: 0 },
				SW1: { amps: 0.000143, at: 0.6 }
			},
			// Each net's voltage (D247): the pin's net 5 - 25 x 8.767 mA = 4.78 V while it lights, the light's anode at 1.88 V on its curve
			// at 8.77 mA, the divider's middle 2.5 V, and the button's net the pull-up's 5 V less its 35 kilohms' drop, down to the
			// button's own 0.1 ohm x 0.143 mA = 14.3 uV while it is pressed.
			nets: {
				'5V': { volts: 5 }, GND: { volts: 0 }, LED: { least: 0, leastAt: 0, most: 4.78, mostAt: 0.25 }, LED_A: { least: 0, leastAt: 0, most: 1.88, mostAt: 0.25 },
				SENSE: { volts: 2.5 }, BUTTON: { least: 0.0000143, leastAt: 0.6, most: 5, mostAt: 0 }
			}
		}, BASEHALF_BOARD_RUN_NOT_MODELLED_AT_REST]);
		// The same run says the same, to the last figure, and a runner advanced in many pieces says what one piece says.
		assert.deepStrictEqual(run(board(), BLINK, { presses: [{ part: 'SW1', at: 0.6, for: 0.1 }] }), report);
		const runner = startBaseHalfBoardRun(circuitOf(board()), new Uint8Array(4), scripted(BLINK));
		for (let piece = 1; piece <= 100; piece++) {
			runner.advance(piece / 100);
			if (piece === 60) {
				runner.press('SW1');
			} else if (piece === 70) {
				runner.release('SW1');
			}
		}
		assert.deepStrictEqual(runner.report().currents, report.currents);
	});

	test('each state is worked out once, and the run keeps the time it spends in each', () => {
		const circuit = circuitOf(board());
		const chip = circuit.parts.find(part => part.model.is === 'chip');
		const currents = new BaseHalfBoardCurrents(circuit, circuit.electrical!, { chip, quiet: new Set() });
		const pins = (pb5: BaseHalfBoardPinState) => new Map<string, BaseHalfBoardPinState>([['PB5', pb5], ['PD2', 'pullup'], ['PD3', 'input'], ['PC0', 'input'], ['PC1', 'input']]);
		const levels = (pb5: BaseHalfBoardPinState) => solveBaseHalfBoardCircuit(circuit, pins(pb5), new Set());
		// A hundred blinks of 2 ms each, every 10 ms, pass through two states.
		for (let blink = 0; blink < 100; blink++) {
			currents.enter(blink / 100, pins('high'), new Map(), new Set(), levels('high'));
			currents.enter(blink / 100 + 0.002, pins('low'), new Map(), new Set(), levels('low'));
		}
		currents.enter(1, pins('low'), new Map(), new Set(), levels('low'));
		const report = currents.report(1);
		// On a fifth of the time: 5.2 + 0.25 + 8.76712 / 5 = 7.20342 mA.
		assert.deepStrictEqual([currents.solved, report.supplies?.J1.average], [2, 0.0072]);
	});

	test('a pin the chip measures reads its net\'s voltage where a source reaches it, a voltage given takes its place, and a net no source reaches reads 0', () => {
		const readings: number[] = [];
		const measured = runBaseHalfBoard(circuitOf(board()), new Uint8Array(4), scripted([...BLINK, { at: 0.1, measure: 'PC0' }, { at: 0.2, measure: 'PC1' }].sort((a, b) => a.at - b.at), readings), { for: 1, presses: [] });
		// The divider holds PC0 at 2.5 V: 512 of 1024 against the supply of 5 V. PC1 leads off the board, and no source reaches it.
		assert.deepStrictEqual([readings, measured.analog, measured.ok], [[512, 0], {
			'U1.PC0': { volts: 2.5, against: 5, times: 1, reads: 512 },
			'U1.PC1': { against: 5, times: 1, reads: 0, note: 'No voltage was given for U1.PC1, so it reads 0: give one with "analog" in the request, as { "U1.PC1": 1.65 }.' }
		}, true]);
		const given: number[] = [];
		runBaseHalfBoard(circuitOf(board()), new Uint8Array(4), scripted([{ at: 0.1, measure: 'PC0' }, { at: 0.2, measure: 'PC1' }], given), { for: 1, presses: [], analog: new Map([['U1.PC0', 1.65], ['U1.PC1', 5]]) });
		assert.deepStrictEqual(given, [337, 1023]);
	});

	test('a light straight on a pin is over its rating with the resistor that keeps it, and so is the pin', () => {
		const bare = run(board(text => text.replace('["U1.PB5", "R1.1"]', '["U1.PB5", "D1.A"]').replace('{ "name": "LED_A", "pins": ["R1.2", "D1.A"] },', '{ "name": "SPARE", "pins": ["R1.1", "R1.2"] },')));
		// On the red curve from 70 mA (2.40441 V) to 100 mA (2.62990 V), 7.5163 ohms: 5 - 25 i = 2.40441 + 7.5163 (i - 70 mA), so
		// i = 3.12173 / 32.5163 = 96.0052 mA. From 5 V, 2 V at 20 mA leaves 3 V for a resistor: 150 ohms.
		assert.deepStrictEqual([bare.ok, bare.findings], [false, [
			{ kind: 'no resistor', where: 'D1', at: 0.25, message: '"D1" is lit with no resistor on its way: its two sides are driven high and low.' },
			{ kind: 'over rating', where: 'D1', message: 'D1 carries 96 mA, above its most current of 20 mA. A resistor of at least 150 ohms in series with D1 keeps it at 20 mA.', at: 0.25 },
			{ kind: 'over rating', where: 'U1.PB5', message: 'U1.PB5 carries 96 mA, above its absolute maximum of 40 mA. More resistance in what it drives keeps it at its recommended 20 mA or less.', at: 0.25 }
		]]);
		// The runner says the same as it finds it, with the pins it is at: none for a part, the pin for a pin.
		const runner = startBaseHalfBoardRun(circuitOf(board(text => text.replace('["U1.PB5", "R1.1"]', '["U1.PB5", "D1.A"]').replace('{ "name": "LED_A", "pins": ["R1.2", "D1.A"] },', ''))), new Uint8Array(4), scripted(BLINK));
		runner.advance(0.2);
		assert.strictEqual(runner.findings.length, 0);
		runner.advance(0.3);
		assert.deepStrictEqual(runner.findings.map(finding => [finding.kind, finding.where, finding.at, finding.pins]), [['no resistor', 'D1', 0.25, []], ['over rating', 'D1', 0.25, []], ['over rating', 'U1.PB5', 0.25, ['U1.PB5']]]);
	});

	test('a resistor too small for its light names that resistor, and a pin between its recommended current and its most is a note', () => {
		const small = run(board(text => text.replace('"value": "330"', '"value": "47R"')));
		// On the red curve from 30 mA (2.08761 V) to 40 mA (2.17010 V), 8.2494 ohms: 5 - (25 + 47) i = 2.08761 + 8.2494 (i - 30 mA), so
		// i = 3.15987 / 80.2494 = 39.3757 mA: above the light's 20 mA, below the pin's 40, above its recommended 20.
		assert.deepStrictEqual([small.findings, small.currents?.parts?.U1.pins?.PB5], [[
			{ kind: 'over rating', where: 'D1', message: 'D1 carries 39.4 mA, above its most current of 20 mA. R1 is 47 ohms: at 150 ohms or more it keeps D1 at 20 mA.', at: 0.25 }
		], { amps: 0.0394, at: 0.25, note: 'Above its recommended 20 mA at 5 V from 0.25 s, and within its absolute maximum of 40 mA: the data sheet gives the pin\'s levels only up to its recommended current.' }]);
	});

	test('a resistor above its heat, a supply above its current, and a chip whose supply is above its absolute maximum', () => {
		// 47 ohms across 5 V turn 0.532 W into heat, more than the 0.1 W of a 0603; the 1210 takes 0.5 W and the 2010 0.75. Its film
		// follows its heat by the 0603's curve of a single pulse (D242), which lets it 0.532 W for some 40 ms: where its network reaches
		// 0.1 / 0.532 = 0.188, worked by hand at 0.0399 s.
		const across = board(text => text.replace('["R2.2", "R3.1", "U1.PC0"]', '["R2.2", "U1.PC0"]').replace('["J1.VCC", "U1.VCC", "R2.1"]', '["J1.VCC", "U1.VCC", "R2.1", "R3.1"]')
			.replace('"at": [9, -4], "value": "10k"', '"at": [9, -4], "value": "47"'));
		const hot = run(across, [{ at: 0, pins: { PB5: 'low' } }]);
		assert.deepStrictEqual(hot.findings.map(finding => [finding.kind, finding.where, finding.message]), [
			['over rating', 'R3', 'R3 turns 0.532 W into heat, above the 0.1 W of a resistor in a 0603, and passes what that lets it at 0.039888 s: by its size\'s curve of a single pulse, a resistor takes more than its rating only for a time. One in a 2010, which takes 0.75 W, or another made for 0.532 W or more, keeps it in its rating.']
		]);
		// Run for 0.02 s, before its film passes: nothing is found, and its mean heat over the run, above its rating, is said beside it.
		const brief = run(across, [{ at: 0, pins: { PB5: 'low' } }], { for: 0.02 });
		assert.deepStrictEqual([brief.findings, brief.currents?.parts?.R3.note], [[], 'It turned 0.532 W into heat on average over the run, above the 0.1 W of a resistor in a 0603, which it takes for good: in the run, 0.02 s, it was within what its size\'s curve of a single pulse lets it.']);
		const limited = run(board(text => text.replace('"capacity": 100', '"amps": 0.01')));
		assert.deepStrictEqual(limited.findings.map(finding => [finding.kind, finding.where, finding.at, finding.message]), [
			['over rating', 'J1', 0.25, 'J1 gives 14.2 mA, above its most current of 10 mA. A supply that gives more, or less on it, keeps it in its rating.']
		]);
		const high = run(board(text => text.replace('"volts": { "VCC": 5, "GND": 0 }', '"volts": { "VCC": 9, "GND": 0 }')), [{ at: 0, pins: { PB5: 'low' } }]);
		assert.deepStrictEqual(high.findings.map(finding => [finding.kind, finding.where, finding.at, finding.message]), [
			['over rating', 'U1.VCC', 0, 'U1.VCC is at 9 V above its GND, more than its absolute maximum of 6 V. A regulator in front of it, of 5.5 V or less, keeps it in its rating.']
		]);
	});

	test('a pin on a net above its supply is over its absolute maximum, and a regulator in dropout is said beside it', () => {
		// The chip at 3.3 V behind a regulator, with PC1 on the 5 V of the supply: above 3.3 + 0.5 V.
		const regulated = (text: string) => text.replace('{ "name": "TP1"', '{ "name": "U2", "footprint": "sot223", "at": [-12, -6], "pins": { "VIN": 3, "GND": 1, "VOUT": 2 }, "model": { "is": "regulator", "volts": 3.3 } },\n{ "name": "TP1"')
			.replace('"5V", "pins": ["J1.VCC", "U1.VCC", "R2.1"]', '"5V", "pins": ["J1.VCC", "U2.VIN", "U1.PC1"] }, { "name": "3V3", "pins": ["U2.VOUT", "U1.VCC", "R2.1"]').replace('"R3.2", "SW1.2"', '"R3.2", "SW1.2", "U2.GND"')
			.replace('{ "name": "OUTSIDE", "pins": ["U1.PC1", "TP1.1"] }', '{ "name": "OUTSIDE", "pins": ["TP1.2", "TP1.1"] }');
		const over = run(board(regulated), [{ at: 0, pins: { PB5: 'low' } }]);
		assert.deepStrictEqual(over.findings.map(finding => [finding.kind, finding.where, finding.message]), [
			['over rating', 'U1.PC1', 'U1.PC1 is at 5 V, above its absolute maximum of 3.8 V, its supply of 3.3 V and 0.5 V. A divider, or a part that shifts the level, keeps it at its supply or below.']
		]);
		// From 3.4 V, with the chip's 961.5 ohms and the divider's 20 k on its output, it drops 0.416667 ohms times 3.6 mA and holds 3.3 V (D173).
		const supplied = (volts: number) => run(board(text => regulated(text).replace('"volts": { "VCC": 5, "GND": 0 }', `"volts": { "VCC": ${volts}, "GND": 0 }`)), [{ at: 0, pins: { PB5: 'low' } }]);
		// It gives the chip's 3.432 mA and the divider's 0.165 mA, and turns 0.1 V times that and 3.4 V times its own 0.055 mA into heat.
		assert.deepStrictEqual([supplied(3.4).findings, supplied(3.4).currents?.parts?.U2], [[], { amps: 0.0036, watts: 0.000547, at: 0 }]);
		// From 3.2 V it is in dropout: 917.431 ohms of load after its 0.416667 give 3.2 * 917.431 / 917.848 = 3.19855 V and 3.48642 mA.
		const low = supplied(3.2);
		assert.deepStrictEqual([low.findings, low.currents?.parts?.U2.note], [[], 'In dropout from 0 s: its input of 3.2 V is less than its 3.3 V and the 1.45 mV it drops at 3.49 mA (0.25 V at 600 mA), and it gives 3.2 V.']);
	});

	test('a chip whose supply is above the 5.5 V its data sheet runs it at and within its absolute maximum has a note beside it, and no finding (D173)', () => {
		const at = (volts: number) => run(board(text => text.replace('"volts": { "VCC": 5, "GND": 0 }', `"volts": { "VCC": ${volts}, "GND": 0 }`)), [{ at: 0, pins: { PB5: 'low' } }]);
		const high = at(5.8);
		assert.deepStrictEqual([high.ok, high.findings, high.currents?.parts?.U1.note], [true, [], 'From 0 s its supply of 5.8 V is above the 5.5 V at which its data sheet runs it, and within its absolute maximum of 6 V: the data sheet promises its figures only up to 5.5 V.']);
		assert.deepStrictEqual([at(5.5).currents?.parts?.U1.note, at(6.5).findings.map(finding => finding.kind), at(6.5).currents?.parts?.U1.note], [undefined, ['over rating'], undefined]);
	});

	test('in a state where two drivers fight over a net, the conflict is found and nothing over its rating; two supplies at two voltages are a conflict', () => {
		// PB5 on the ground: 5 V over its 25 ohms is 200 mA, and the chip's VCC carries that and its own. The conflict is the fault.
		const short = run(board(text => text.replace('["U1.PB5", "R1.1"]', '["R1.1", "TP1.2"]').replace('"D1.K", "R3.2", "SW1.2"', '"D1.K", "R3.2", "SW1.2", "U1.PB5"')));
		assert.deepStrictEqual([short.findings.map(finding => [finding.kind, finding.where]), short.currents?.parts?.U1.pins?.PB5], [[['conflict', 'GND']], { amps: 0.2, at: 0.25 }]);
		// A second supply of 3.3 V on the 5 V net: both drive it high, and their voltages differ with nothing between them.
		const two = run(board(text => text.replace('{ "name": "TP1"', '{ "name": "J2", "footprint": "pinrow2", "at": [-15, 8], "pins": { "V": 1, "G": 2 }, "model": { "is": "supply", "volts": { "V": 3.3, "G": 0 } } },\n{ "name": "TP1"')
			.replace('"J1.VCC", "U1.VCC", "R2.1"', '"J1.VCC", "U1.VCC", "R2.1", "J2.V"').replace('"D1.K", "R3.2", "SW1.2"', '"D1.K", "R3.2", "SW1.2", "J2.G"')));
		// A state that is not worked out has no voltages: there the divider on PC0 is not known, as without the currents.
		assert.deepStrictEqual([two.ok, two.findings, two.currents], [false, [
			{ kind: 'conflict', where: '5V', message: 'J1.VCC holds the net "5V" at 5 V, and J2.V at 3.3 V: two sources hold one net at two voltages with nothing between them, so the currents of that state are not worked out.', at: 0 },
			{ kind: 'unknown', where: 'U1.PC0', at: 0, message: 'U1.PC0 reads the net "SENSE", which is held high and low at once, both weakly: its level is not known without the voltages.' }
		], {
				supplies: { J1: { amps: 0 }, J2: { amps: 0 } },
				parts: { U1: { amps: 0 }, R1: { amps: 0 }, D1: { amps: 0 }, R2: { amps: 0 }, R3: { amps: 0 }, SW1: { amps: 0 } },
				note: 'For 1 s of the run the circuit was in states whose currents are not worked out, and they are left out of the averages.'
			}]);
	});

	test('an input that a weak high and a weak low both reach reads by its voltage, and between the thresholds it is not known when it is read', () => {
		// PD2 with its pull-up of 35 k against 10 k to the ground: 5 * 10 / 45 = 1.11 V, below 0.3 of 5 V, so it reads low and nothing is found.
		const pulled = (ohms: string) => board(text => text.replace('{ "name": "TP1"', `{ "name": "R4", "footprint": "0603", "at": [12, -9], "value": "${ohms}", "model": "resistor" },\n{ "name": "TP1"`)
			.replace('"U1.PD2", "SW1.1"', '"U1.PD2", "SW1.1", "R4.1"').replace('"R3.2", "SW1.2"', '"R3.2", "SW1.2", "R4.2"'));
		const reads: boolean[] = [];
		const looked = (text: string) => runBaseHalfBoard(circuitOf(text), new Uint8Array(4), (kind, clock, firmware, events) => {
			const chip = scripted([{ at: 0, pins: { PD2: 'pullup' } }])(kind, clock, firmware, events);
			return { ...chip, setInput: (name: string, high: boolean) => name === 'PD2' && reads.push(high), get cycles() { return chip.cycles; }, run: (until: number) => { chip.run(until); events.read(['PD2']); } };
		}, { for: 0.01, presses: [] });
		assert.deepStrictEqual([looked(pulled('10k')).findings, reads.at(-1)], [[], false]);
		// With 22 k it is at 5 * 22 / 57 = 1.93 V, between 1.5 and 3 V: not known when the firmware reads it.
		assert.deepStrictEqual(looked(pulled('22k')).findings.map(finding => [finding.kind, finding.where, finding.message]), [
			['unknown', 'U1.PD2', 'The firmware reads U1.PD2, and its net "BUTTON" is at 1.93 V, between the 1.5 V up to which the pin reads low and the 3 V from which it reads high at a supply of 5 V: its level is not known.']
		]);
		// With 1 M, 5 * 1000 / 1035 = 4.83 V, above 3 V: it reads high.
		assert.deepStrictEqual([looked(pulled('1M')).findings, reads.at(-1)], [[], true]);
	});

	test('a light is lit by its current, and one that its levels light and that carries less than 1 mA is dim, with what drives it and the fix (D170)', () => {
		// A blue light from 3 V through the pin's 35 ohms and 470 (D173): on its curve's piece from 0.7 mA (2.53613 V) to 1 mA
		// (2.57181 V), 118.941 ohms, 3 - 505 i = 2.53613 + 118.941 (i - 0.7 mA), so i = 0.547127 / 623.941 = 0.876889 mA. What drives
		// its way is 3 V, more than its 2.57 V at 1 mA, so the resistance keeps it below: its way has (3 - 2.55717) / 0.876889 mA = 505
		// ohms, 1 mA leaves (3 - 2.57181) / 1 mA = 428.19 of them, and R1 may have 470 - (505 - 428.19) = 393.19: 390 ohms or less.
		const blue = (volts: number, ohms = '330') => run(board(text => text.replace('"volts": { "VCC": 5, "GND": 0 }', `"volts": { "VCC": ${volts}, "GND": 0 }`).replace('"value": "red"', '"value": "blue"').replace('"value": "330"', `"value": "${ohms}"`)));
		const resisted = blue(3, '470');
		assert.deepStrictEqual([resisted.ok, resisted.lights.D1, resisted.currents?.parts?.D1, resisted.findings], [false, { times: 0, on: [] }, { amps: 0.000877, watts: 0.00224, at: 0.25 }, [
			{ kind: 'dim', where: 'D1', at: 0.25, message: 'D1 carries 0.877 mA while its levels light it, less than the 1 mA at which a light is seen: the 3 V that drives its way is more than the 2.57 V it takes at 1 mA (its forward voltage is 3.3 V at 20 mA), and the resistance on its way keeps it below. R1 is 470 ohms: at 390 ohms or less D1 carries 1 mA.' }
		]]);
		// From 2.5 V through 365 ohms what drives its way is below its 2.57 V at 1 mA: it carries 0.202543 mA, and a lower forward voltage,
		// a higher supply, or a transistor lights it.
		assert.deepStrictEqual(blue(2.5).findings, [
			{ kind: 'dim', where: 'D1', at: 0.25, message: 'D1 carries 0.203 mA while its levels light it, less than the 1 mA at which a light is seen: the 2.5 V that drives its way is below the 2.57 V it takes at 1 mA (its forward voltage is 3.3 V at 20 mA). A light of a lower forward voltage, a higher supply, or a transistor that drives it from a higher supply lights it.' }
		]);
		// With 330 ohms, or 390, from 3 V it carries more than 1 mA (1.14 and 1.01 mA), and is lit as its levels say, with no finding.
		for (const ohms of ['330', '390']) {
			const lit = blue(3, ohms);
			assert.deepStrictEqual([lit.findings, lit.lights.D1.times, lit.currents!.parts!.D1.amps > 0.001], [[], 2, true]);
		}
	});

	test('lights in a row are lit by the levels at their ends and by the current they carry, and are dim together where it is too little (D232)', () => {
		// D1 and a second light D2 in a row from PB5 through R1 to the ground: the net between them has no level of its own, and the
		// levels light both by the high at D1's anode and the low at D2's cathode. Both carry one current.
		const row = (colour: string) => board(text => text.replace('"value": "red"', `"value": "${colour}"`)
			.replace('{ "name": "R2"', `{ "name": "D2", "footprint": "0603", "at": [13, 8], "value": "${colour}", "pins": { "A": 1, "K": 2 }, "model": { "is": "led", "amps": 0.02 } },\n{ "name": "R2"`)
			.replace('"U1.GND", "D1.K"', '"U1.GND", "D2.K"').replace('"R1.2", "D1.A"] }', '"R1.2", "D1.A"] },\n{ "name": "MID", "pins": ["D1.K", "D2.A"] }'));
		const red = run(row('red'));
		const D1 = red.currents?.parts?.D1, D2 = red.currents?.parts?.D2;
		assert.deepStrictEqual([red.ok, red.findings, red.lights.D1?.times, red.lights.D2?.times, D1?.amps === D2?.amps, (D1?.amps ?? 0) > 0.002 && (D1?.amps ?? 0) < 0.004], [true, [], 2, 2, true, true]);
		// Two blue lights ask 5.14 V together at 1 mA, more than 5 V: each is dim, and what drives its way is the 5 V less what the
		// other takes as it begins to conduct.
		const blue = run(row('blue'));
		assert.deepStrictEqual([blue.ok, blue.findings.map(finding => [finding.kind, finding.where]), blue.lights.D1?.times, blue.lights.D2?.times], [false, [['dim', 'D1'], ['dim', 'D2']], 0, 0]);
	});

	test('a chip whose supply is below what its clock needs is low supply, with both figures and the fix (D170)', () => {
		// The ATmega328P of the board at 8 MHz needs 1.8 + (8 - 4) / 6 * 0.9 = 2.4 V: on 2.2 V it is low, and 2.2 V runs it to
		// 4 + 6 * 0.4 / 0.9 = 6.667 MHz, which the fix rounds down.
		const low = run(board(text => text.replace('"volts": { "VCC": 5, "GND": 0 }', '"volts": { "VCC": 2.2, "GND": 0 }')), [{ at: 0, pins: { PB5: 'low' } }]);
		assert.deepStrictEqual(low.findings, [
			{ kind: 'low supply', where: 'U1.VCC', at: 0, message: 'U1 runs at 8 MHz on 2.2 V, below the 2.4 V its data sheet asks at that clock. A clock of 6.66 MHz or less, or a supply of 2.4 V or more, keeps it within its data sheet.' }
		]);
		// At 16 MHz on 3.3 V it needs 2.7 + 6 / 10 * 1.8 = 3.78 V, and 3.3 V runs it to 10 + 0.6 / 1.8 * 10 = 13.3 MHz; at 8 MHz on 3.3 V it is within.
		const fast = run(board(text => text.replace('"volts": { "VCC": 5, "GND": 0 }', '"volts": { "VCC": 3.3, "GND": 0 }').replace(`"clock": ${CLOCK}`, '"clock": 16000000')), [{ at: 0, pins: { PB5: 'low' } }]);
		assert.deepStrictEqual([fast.findings.map(finding => finding.message), run(board(text => text.replace('"volts": { "VCC": 5, "GND": 0 }', '"volts": { "VCC": 3.3, "GND": 0 }')), [{ at: 0, pins: { PB5: 'low' } }]).findings], [
			['U1 runs at 16 MHz on 3.3 V, below the 3.78 V its data sheet asks at that clock. A clock of 13.3 MHz or less, or a supply of 3.78 V or more, keeps it within its data sheet.'], []
		]);
		// Above 20 MHz no supply is enough.
		const over = run(board(text => text.replace(`"clock": ${CLOCK}`, '"clock": 24000000')), [{ at: 0, pins: { PB5: 'low' } }]);
		assert.deepStrictEqual(over.findings.map(finding => [finding.kind, finding.message]), [
			['low supply', 'U1 runs at 24 MHz, above the 20 MHz at which its data sheet runs it from 4.5 V: no supply keeps it within its data sheet at that clock. A clock of 20 MHz or less does.']
		]);
	});

	test('a board whose resistor has no value has its currents not worked out, a board without a supply none, and a chip without power the board as it stands', () => {
		const unvalued = run(board(text => text.replace('"value": "330", "model"', '"model"')));
		assert.deepStrictEqual([unvalued.ok, unvalued.currents, unvalued.notModelled], [false, { note: 'R1 has no "value", so its ohms are not known and no current is worked out: give it its ohms, as "value": "330".' }, BASEHALF_BOARD_RUN_NOT_MODELLED]);
		// Its levels are as they were before the currents: the divider holds PC0 high and low at once, which is not known without the voltages.
		assert.deepStrictEqual(unvalued.findings.map(finding => [finding.kind, finding.where, finding.at]), [['unknown', 'U1.PC0', 0]]);
		// Without a supply nothing has power, and the report is as it was before the currents.
		const unsupplied = run(board(text => text.replace('"model": { "is": "supply", "volts": { "VCC": 5, "GND": 0 }, "capacity": 100 }', '"value": "header"')));
		assert.deepStrictEqual([Object.keys(unsupplied), unsupplied.notModelled], [['ok', 'ran', 'chip', 'serial', 'lights', 'nets', 'findings', 'notModelled'], BASEHALF_BOARD_RUN_NOT_MODELLED]);
		// The chip's supply pin in no net: nothing runs, and the divider draws what it draws from the start.
		const dark = run(board(text => text.replace('"J1.VCC", "U1.VCC", "R2.1"', '"J1.VCC", "R2.1"')));
		assert.deepStrictEqual([dark.ran, dark.findings.map(finding => [finding.kind, finding.where, finding.at]), dark.currents?.supplies], [0, [['no power', 'U1.VCC', 0]], { J1: { amps: 0.00025, at: 0 } }]);
	});
});
