/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfBoardModel, IBaseHalfBoardCircuit, solveBaseHalfBoardCircuit } from '../../common/basehalfBoardCircuit.js';
import { baseHalfBoardCircuitOf } from '../../common/basehalfBoardCircuitOf.js';
import { baseHalfBoardDiodeCurve, baseHalfBoardDiodeLaw } from '../../common/basehalfBoardDiode.js';
import { readBaseHalfBoardNetlist } from '../../common/basehalfBoardLogic.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { BaseHalfBoardChipMaker, IBaseHalfBoardPress, IBaseHalfBoardRunReport, runBaseHalfBoard, startBaseHalfBoardRun } from '../../common/basehalfBoardRun.js';
import { circuitOf as partsOf, playedChip } from './basehalfBoardTestPlayed.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';
import { COUNTER_NETLIST } from './basehalfBoardTestNetlists.js';

/**
 * Power over time (docs/specs/board-running.md, "Power over time", criteria
 * 66 to 70, D187): a microcontroller played by a script runs only while it
 * has power, from its reset at each power-up; a button that is closed at
 * rest; a diode worked by hand; the input of a regulator held to its rating;
 * a gate on a divider; and what a run keeps of what it watched.
 */
suite('BaseHalf boards: a part runs while it has power, at every moment of a run (D187)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	/** The pads of a part written into the file: `count` pads in a row. */
	const pads = (count: number) => `{ "pads": [${Array.from({ length: count }, (_, index) => `{ "pin": ${index + 1}, "at": [${index * 1.27}, 0], "size": [0.6, 1.5] }`).join(', ')}] }`;

	/** A board of these parts and nets, each part and net as the file writes it, and the pins it leaves open. */
	const board = (parts: readonly string[], nets: Record<string, readonly string[]>, open: readonly string[] = []) => `{
		"board": 1,
		"outline": { "rect": [60, 40] },
		"parts": [${parts.map((part, index) => part.replace('AT', `[${-25 + (index % 8) * 7}, ${-15 + Math.floor(index / 8) * 8}]`)).join(',\n')}],
		"nets": [${Object.entries(nets).map(([name, pins]) => `{ "name": "${name}", "pins": [${pins.map(pin => `"${pin}"`).join(', ')}] }`).join(',\n')}],
		"open": [${open.map(pin => `"${pin}"`).join(', ')}]
	}`;

	function circuitOf(text: string): IBaseHalfBoardCircuit {
		const reading = readBaseHalfBoard(text, testFootprints);
		assert.deepStrictEqual(reading.errors, undefined);
		return baseHalfBoardCircuitOf(reading.board!);
	}

	const chipPart = `{ "name": "U1", "footprint": ${pads(3)}, "at": AT, "pins": { "VCC": 1, "GND": 2, "PB5": 3 }, "model": { "is": "atmega328p", "clock": 1000000 } }`;
	const light = [
		'{ "name": "R1", "footprint": "0603", "at": AT, "value": "330", "model": "resistor" }',
		`{ "name": "D1", "footprint": ${pads(2)}, "at": AT, "value": "red", "pins": { "A": 1, "K": 2 }, "model": "led" }`
	];
	const lightNets = { LED: ['U1.PB5', 'R1.1'], LED_A: ['R1.2', 'D1.A'] };

	/**
	 * The firmware, played: from its reset its light is dark, and lit 0.25 s
	 * after it. Each power-up makes the chip again, so the script begins again
	 * from cycle 0, as firmware does from its reset.
	 */
	const lightsLate: BaseHalfBoardChipMaker = playedChip(['PB5'], 1000, (cycle, io) => {
		io.set('PB5', cycle >= 250_000 ? 'high' : 'low');
	});

	const run = (text: string, presses: readonly IBaseHalfBoardPress[], seconds: number, watch?: readonly string[]): IBaseHalfBoardRunReport =>
		runBaseHalfBoard(circuitOf(text), new Uint8Array(2), lightsLate, { for: seconds, presses }, watch ? { watch } : {});
	const kinds = (report: IBaseHalfBoardRunReport) => report.findings.map(finding => [finding.kind, finding.where, finding.at]);

	/** A battery of 5 V, a key in its line, and the chip behind it; or with the key's other pin left open, so that nothing could give the chip power. */
	const keyed = (open = false) => board([
		'{ "name": "J1", "footprint": "pinrow2", "at": AT, "pins": { "VBAT": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VBAT": 5, "GND": 0 } } }',
		'{ "name": "SW1", "footprint": "0603", "at": AT, "value": "key", "model": "button" }',
		chipPart, ...light
	], { ...open ? {} : { BAT: ['J1.VBAT', 'SW1.1'] }, '5V': ['SW1.2', 'U1.VCC'], GND: ['J1.GND', 'U1.GND', 'D1.K'], ...lightNets }, open ? ['J1.VBAT', 'SW1.1'] : []);

	test('a board whose chip has no power at the start runs its firmware from its reset when a key closes, and stops when it opens', () => {
		const report = run(keyed(), [{ part: 'SW1', at: 0.1, for: 0.5 }, { part: 'SW1', at: 0.8, for: 0.4 }], 1.5);
		// Each power-up starts the firmware from its reset: the light is lit 0.25 s after it, and dark when the power goes.
		assert.deepStrictEqual([report.ok, report.ran, report.findings, report.chip?.powered, report.lights.D1], [true, 1.5, [], [[0.1, 0.6], [0.8, 1.2]], { times: 2, on: [[0.35, 0.6], [1.05, 1.2]] }]);
		// What the chip drives rises at each power-up's 0.25 s, and the presses say that each changed a level.
		assert.deepStrictEqual([report.nets.LED, report.presses?.map(press => press.changed)], [{ rises: 2 }, [true, true]]);

		// The runner says whether the chip has power now, and that the board runs.
		const runner = startBaseHalfBoardRun(circuitOf(keyed()), new Uint8Array(2), lightsLate);
		assert.deepStrictEqual([runner.powered, runner.runs], [false, true]);
		runner.advance(0.1);
		runner.press('SW1');
		runner.advance(0.4);
		assert.deepStrictEqual([runner.powered, runner.lit('D1'), runner.time], [true, true, 0.4]);
		runner.release('SW1');
		assert.deepStrictEqual([runner.powered, runner.lit('D1')], [false, false]);
	});

	test('a key that never closes leaves the chip without power for the whole run, which the run says at its end; one nothing could give power is not run', () => {
		const never = run(keyed(), [], 1);
		assert.deepStrictEqual([never.ok, never.ran, kinds(never), never.findings[0].message, never.chip?.powered, never.lights.D1.times], [false, 1, [['no power', 'U1.VCC', 0]],
			// Where the way from the supply stops, as every finding `no power` of a microcontroller says it (D211).
			'U1.VCC does not reach a high level at any moment of the run, so the microcontroller had no power and never ran: the way from the supply stops at SW1, which is open: the way from BAT goes through it.', [], 0]);
		// The key's other pin left open: nothing could ever give the chip power, so the board is not run, as before.
		const none = run(keyed(true), [{ part: 'SW1', at: 0.1, for: 0.5 }], 1);
		assert.deepStrictEqual([none.ran, kinds(none), none.findings[0].message], [0, [['no power', 'U1.VCC', 0]], 'U1.VCC does not reach a high level, so the microcontroller has no power and does not run.']);
		assert.strictEqual(startBaseHalfBoardRun(circuitOf(keyed(true)), new Uint8Array(2), lightsLate).runs, false);
	});

	/** A regulator of 3.3 V whose enable a resistor holds up from its input, and a key's contact that holds it to the ground while it is closed. */
	const enabled = (contact: string) => board([
		'{ "name": "J1", "footprint": "pinrow2", "at": AT, "pins": { "VIN": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VIN": 5, "GND": 0 } } }',
		'{ "name": "U2", "footprint": "sot223", "at": AT, "value": "AP2112K-3.3", "pins": { "GND": 1, "VOUT": 2, "VIN": 3, "EN": 4 }, "model": { "is": "regulator", "volts": 3.3, "enable": "EN" } }',
		'{ "name": "R4", "footprint": "0603", "at": AT, "value": "100k", "model": "resistor" }',
		contact, chipPart, ...light
	], { VIN: ['J1.VIN', 'U2.VIN', 'R4.1'], EN: ['R4.2', 'U2.EN', 'SW1.1'], '3V3': ['U2.VOUT', 'U1.VCC'], GND: ['J1.GND', 'U2.GND', 'SW1.2', 'U1.GND', 'D1.K'], ...lightNets });

	test('a key\'s contact that is closed at rest holds a regulator\'s enable low: turned on, the chip starts from its reset; turned off, it stops, and what the state at that moment would have found is nothing', () => {
		const text = enabled('{ "name": "SW1", "footprint": "0603", "at": AT, "value": "key, off contact", "model": { "is": "button", "normally": "closed" } }');
		// At rest the contact is closed and the regulator gives nothing; pressed, it is open, and the regulator gives.
		const atRest = solveBaseHalfBoardCircuit(circuitOf(text), new Map(), new Set(['SW1']));
		assert.deepStrictEqual([atRest.level('EN'), atRest.level('3V3')], ['low', 'none']);
		const report = run(text, [{ part: 'SW1', at: 0.1, for: 0.9 }], 1.2);
		// The light the chip drives when its supply goes is no `dim`: the moment the regulator's output went, the chip went with it.
		assert.deepStrictEqual([report.ok, report.findings, report.chip?.powered, report.lights.D1], [true, [], [[0.1, 1]], { times: 1, on: [[0.35, 1]] }]);
		// The regulator's note says when its enable held it off: 5 V through 100 kilohms against the contact's 0.1 ohms.
		assert.deepStrictEqual(report.currents?.parts?.U2.note, 'It gives nothing from 0 s to 0.1 s, and from 1 s to 1.2 s: its enable U2.EN is below the 1.5 V from which it gives, at 0.000005 V at 0 s.');
		// Held off for the whole run, it says so as before.
		assert.deepStrictEqual(run(text, [], 1).currents?.parts?.U2.note, 'From 0 s it gives nothing: its enable U2.EN is at 0.000005 V, below the 1.5 V from which it gives.');
	});

	test('a key of two contacts, one in the line and one on the enable, gives power while both are turned: the board is run, though no button alone could give it', () => {
		const text = board([
			'{ "name": "J1", "footprint": "pinrow2", "at": AT, "pins": { "VBAT": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VBAT": 5, "GND": 0 } } }',
			'{ "name": "SW1", "footprint": "0603", "at": AT, "value": "key, on contact", "model": "button" }',
			'{ "name": "SW2", "footprint": "0603", "at": AT, "value": "key, off contact", "model": { "is": "button", "normally": "closed" } }',
			'{ "name": "U2", "footprint": "sot223", "at": AT, "value": "AP2112K-3.3", "pins": { "GND": 1, "VOUT": 2, "VIN": 3, "EN": 4 }, "model": { "is": "regulator", "volts": 3.3, "enable": "EN" } }',
			'{ "name": "R4", "footprint": "0603", "at": AT, "value": "100k", "model": "resistor" }',
			chipPart, ...light
		], { BAT: ['J1.VBAT', 'SW1.1'], VIN: ['SW1.2', 'U2.VIN', 'R4.1'], EN: ['R4.2', 'U2.EN', 'SW2.1'], '3V3': ['U2.VOUT', 'U1.VCC'], GND: ['J1.GND', 'U2.GND', 'SW2.2', 'U1.GND', 'D1.K'], ...lightNets });
		const report = run(text, [{ part: 'SW1', at: 0.1, for: 0.5 }, { part: 'SW2', at: 0.1, for: 0.5 }], 1);
		assert.deepStrictEqual([report.ok, report.ran, report.chip?.powered, report.lights.D1.on], [true, 1, [[0.1, 0.6]], [[0.35, 0.6]]]);
	});

	test('a chip whose supply falls below the 1.8 V any grade of it runs from stops, and starts again from its reset when it comes back', () => {
		// 5 V through 100 ohms to the chip, and a button that holds its supply to the ground: 5 x 0.1 / 100.1 = 5 mV while it is held.
		const text = board([
			'{ "name": "J1", "footprint": "pinrow2", "at": AT, "pins": { "VBAT": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VBAT": 5, "GND": 0 } } }',
			'{ "name": "R2", "footprint": "0603", "at": AT, "value": "100", "model": { "is": "resistor", "watts": 1 } }',
			'{ "name": "SW2", "footprint": "0603", "at": AT, "value": "short", "model": "button" }',
			chipPart, ...light
		], { BAT: ['J1.VBAT', 'R2.1'], VCC: ['R2.2', 'U1.VCC', 'SW2.1'], GND: ['J1.GND', 'SW2.2', 'U1.GND', 'D1.K'], ...lightNets });
		const report = run(text, [{ part: 'SW2', at: 0.4, for: 0.2 }], 1);
		assert.deepStrictEqual([report.ok, report.findings, report.chip?.powered, report.lights.D1.on], [true, [], [[0, 0.4], [0.6, 1]], [[0.25, 0.4], [0.85, 1]]]);
	});

	test('a chip whose supply holds it before it runs and not while it runs starts and stops at one moment: it counts no time, and has no power at the end', () => {
		// A battery of 5 V with 100 kilohms inside: the chip at rest takes nothing, and running at 1 MHz it takes 0.13 mA a volt,
		// which leaves it 5 / (1 + 100000 x 0.00013) = 0.36 V.
		const text = keyed().replace('"volts": { "VBAT": 5, "GND": 0 } }', '"volts": { "VBAT": 5, "GND": 0 }, "ohms": 100000 }');
		const report = run(text, [{ part: 'SW1', at: 0.1, for: 0.5 }], 1);
		assert.deepStrictEqual([report.chip?.powered, report.lights.D1.times, report.findings.map(finding => [finding.kind, finding.where, finding.at])], [[], 0, [['no power', 'U1.VCC', 0]]]);
		// Where the way stopped at the moment its supply was at its most, the key pressed: within the battery (D195).
		assert.match(report.findings[0].message, /^U1 had no power at any moment of the run: its supply, its VCC over its GND, was 0\.3[0-9]+ V at most, below the 1\.8 V it needs to run, so the microcontroller never ran\. The way from the supply stops at J1, whose 100000 ohms within leave 0\.3[0-9]+ V of its 5 V at J1\.VBAT for the current it gives\.$/);
	});

	test('a diode drops its forward voltage on its curve and carries nothing back: 5 V through a 1N4001 and 100 ohms, worked by hand, and a battery put in backwards behind it', () => {
		// The law of its curve at 10 mA, 0.1 A, and 1 A: 0.70 V, 0.78 V, and 0.93 V, as the data sheet's Fig. 2 has them.
		assert.deepStrictEqual([0.01, 0.1, 1].map(amps => Number(baseHalfBoardDiodeLaw(0.93, 1, amps).toFixed(3))), [0.701, 0.779, 0.93]);
		const curve = baseHalfBoardDiodeCurve(0.93, 1);
		// Seven points of each of six decades from a millionth of its rated current, the rated current, and the point at no current.
		assert.deepStrictEqual([curve.length, curve[curve.length - 1]], [44, [0.93, 1]]);
		const diode = (reversed: boolean) => board([
			`{ "name": "J1", "footprint": "pinrow2", "at": AT, "pins": { "VBAT": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VBAT": ${reversed ? 0 : 5}, "GND": ${reversed ? 5 : 0} } } }`,
			`{ "name": "D2", "footprint": ${pads(2)}, "at": AT, "value": "1N4001", "pins": { "A": 1, "K": 2 }, "model": "diode" }`,
			'{ "name": "R5", "footprint": "0603", "at": AT, "value": "100", "model": { "is": "resistor", "watts": 0.5 } }',
			chipPart, ...light
		], { BAT: ['J1.VBAT', 'D2.A'], '5V': ['D2.K', 'U1.VCC', 'R5.1'], GND: ['J1.GND', 'R5.2', 'U1.GND', 'D1.K'], ...lightNets });
		// On its piece from 40 to 50 mA, 0.74574 V and 0.75343 V: 0.74574 + 0.7688 (I - 0.04) + 100 I = 5 - what the chip and its light
		// take beside R5, so R5 carries 42.5 mA, and the chip has what is left of 5 V less the diode's drop.
		const forward = run(diode(false), [], 1);
		assert.deepStrictEqual([forward.ok, forward.findings, forward.chip?.powered, forward.currents?.parts?.R5.amps], [true, [], undefined, 0.0425]);
		assert.ok(forward.currents!.parts!.D2.amps > 0.0425 && forward.currents!.parts!.D2.amps < 0.06, JSON.stringify(forward.currents!.parts!.D2));
		// Put in backwards, the battery gives the chip no power through the diode, and nothing flows: no conflict and no rating.
		const backward = run(diode(true), [], 1);
		assert.deepStrictEqual([backward.ran, kinds(backward), backward.currents?.parts?.D2.amps], [0, [['no power', 'U1.GND', 0]], 0]);
	});

	test('a diode ahead of a regulator powers it, and one put in backwards is where the way from the supply stops; a regulator\'s enable on its own input is no floating input while a switch keeps both off (D195)', () => {
		// A battery of 9 V, a 1N4001, and a regulator of 5 V whose enable is on its input, the chip behind it. Off, the regulator
		// carried nothing back, and a solve that took its input as nothing's held the diode off with it: the chip never ran.
		const fed = (backwards: boolean, key: boolean) => board([
			'{ "name": "J1", "footprint": "pinrow2", "at": AT, "pins": { "VBAT": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VBAT": 9, "GND": 0 } } }',
			`{ "name": "D2", "footprint": ${pads(2)}, "at": AT, "value": "1N4001", "pins": { "A": 1, "K": 2 }, "model": "diode" }`,
			...key ? ['{ "name": "SW1", "footprint": "0603", "at": AT, "value": "power switch", "model": "button" }'] : [],
			'{ "name": "U2", "footprint": "sot223", "at": AT, "value": "regulator", "pins": { "GND": 1, "VOUT": 2, "VIN": 3, "EN": 4 }, "model": { "is": "regulator", "volts": 5, "enable": "EN", "inputVolts": 15 } }',
			chipPart, ...light
		], {
			BAT: ['J1.VBAT', key ? 'SW1.1' : backwards ? 'D2.K' : 'D2.A'], ...key ? { ON: ['SW1.2', 'D2.A'] } : {},
			VIN: [backwards ? 'D2.A' : 'D2.K', 'U2.VIN', 'U2.EN'], '5V': ['U2.VOUT', 'U1.VCC'], GND: ['J1.GND', 'U2.GND', 'U1.GND', 'D1.K'], ...lightNets
		});
		const forward = run(fed(false, false), [], 1);
		assert.deepStrictEqual([forward.ok, forward.findings, forward.lights.D1.on], [true, [], [[0.25, 1]]]);
		const backward = run(fed(true, false), [], 1);
		assert.deepStrictEqual(kinds(backward), [['no power', 'U1.VCC', 0]]);
		assert.match(backward.findings[0].message, / The way from the supply stops at D2, which is in backwards: its cathode D2\.K is on the side of the supply, where it (has a high level|is at 9 V), and a diode carries only from its anode to its cathode\.$/);
		// A switch in front of the diode, open until 0.2 s: the regulator's enable has no level while its input has none, as a
		// regulator that has no power has no input to float; from the press it gives, and the chip runs.
		const switched = run(fed(false, true), [{ part: 'SW1', at: 0.2, for: 0.8 }], 1);
		assert.deepStrictEqual([switched.ok, switched.findings, switched.chip?.powered, switched.lights.D1.on], [true, [], [[0.2, 1]], [[0.45, 1]]]);
	});

	test('a regulator fed above the input its data sheet allows is over its rating, held to its own "inputVolts" alone: one that gives none is held to none, and the report says so (D196)', () => {
		const fed = (model: string) => board([
			'{ "name": "J1", "footprint": "pinrow2", "at": AT, "pins": { "VIN": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VIN": 12, "GND": 0 } } }',
			`{ "name": "U2", "footprint": "sot223", "at": AT, "value": "regulator", "pins": { "GND": 1, "VOUT": 2, "VIN": 3, "EN": 4 }, "model": ${model} }`,
			chipPart, ...light
		], { VIN: ['J1.VIN', 'U2.VIN', 'U2.EN'], '5V': ['U2.VOUT', 'U1.VCC'], GND: ['J1.GND', 'U2.GND', 'U1.GND', 'D1.K'], ...lightNets });
		// No figure of another part stands in for its own: without "inputVolts" its input is held to nothing, and the report says so.
		const unheld = run(fed('{ "is": "regulator", "volts": 5, "enable": "EN" }'), [], 0.5);
		assert.deepStrictEqual([unheld.findings, unheld.figures?.U2?.unchecked?.inputVolts], [[], 'the most voltage of its input is not held']);
		assert.ok(!JSON.stringify(unheld).includes('AP2112'));
		const over = run(fed('{ "is": "regulator", "volts": 5, "enable": "EN", "inputVolts": 6.5 }'), [], 0.5);
		assert.deepStrictEqual([kinds(over), over.findings[0].message, over.figures?.U2?.unchecked?.inputVolts], [[['over rating', 'U2', 0]],
			'U2 has 12 V on its input over its GND, above the 6.5 V of its "inputVolts". A regulator made for that input, with its "inputVolts" from its data sheet, or a lower input keeps it in its rating.', undefined]);
		assert.deepStrictEqual(run(fed('{ "is": "regulator", "volts": 5, "enable": "EN", "inputVolts": 30 }'), [], 0.5).findings, []);
		const low = run(fed('{ "is": "regulator", "volts": 5, "enable": "EN", "inputVolts": 10 }'), [], 0.5);
		assert.match(low.findings[0].message, /^U2 has 12 V on its input over its GND, above the 10 V of its "inputVolts"\./);
	});

	test('a MOSFET\'s gate on a divider from a pin has the level of the pin while its lamp is lit, and what a run watched says how much of it is kept', () => {
		// The trial's lamp: a pin through 100 ohms to the gate, 100 kilohms from the gate to the ground, the lamp from 12 V to the drain.
		const text = board([
			'{ "name": "J1", "footprint": "pinrow2", "at": AT, "pins": { "V12": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "V12": 12, "GND": 0 } } }',
			'{ "name": "U2", "footprint": "sot223", "at": AT, "value": "regulator", "pins": { "GND": 1, "VOUT": 2, "VIN": 3 }, "model": { "is": "regulator", "volts": 5, "inputVolts": 30 } }',
			chipPart,
			'{ "name": "R4", "footprint": "0603", "at": AT, "value": "100", "model": "resistor" }',
			'{ "name": "R5", "footprint": "0603", "at": AT, "value": "100k", "model": "resistor" }',
			`{ "name": "Q1", "footprint": ${pads(3)}, "at": AT, "value": "AO3400A", "pins": { "G": 1, "S": 2, "D": 3 }, "model": { "is": "mosfet", "volts": 2.5, "ohms": 0.05, "amps": 5.7 } }`,
			'{ "name": "R6", "footprint": "0603", "at": AT, "value": "lamp", "model": { "is": "resistor", "ohms": 48, "watts": 5 } }',
			'{ "name": "R7", "footprint": "0603", "at": AT, "value": "10k", "model": "resistor" }',
			'{ "name": "R8", "footprint": "0603", "at": AT, "value": "10k", "model": "resistor" }'
		], { V12: ['J1.V12', 'U2.VIN', 'R6.1'], '5V': ['U2.VOUT', 'U1.VCC', 'R7.1'], MID: ['R7.2', 'R8.1'], LAMP_PIN: ['U1.PB5', 'R4.1'], GATE: ['R4.2', 'Q1.G', 'R5.1'], LAMP_N: ['Q1.D', 'R6.2'], GND: ['J1.GND', 'U2.GND', 'U1.GND', 'Q1.S', 'R5.2', 'R8.2'] });
		const blink: BaseHalfBoardChipMaker = playedChip(['PB5'], 1000, (cycle, io) => io.set('PB5', Math.floor(cycle / 1000) % 2 === 1 ? 'high' : 'low'));
		const runner = startBaseHalfBoardRun(circuitOf(text), new Uint8Array(2), blink, { watch: ['GATE', 'MID'] });
		runner.advance(0.0015);
		// The pin drives the gate high through 100 ohms, against 100 kilohms to the ground: high, and so the lamp's 0.25 A flows.
		// The middle of two equal resistors from 5 V to the ground is half way between its two levels: not known.
		assert.deepStrictEqual([runner.level('GATE'), runner.level('LAMP_N'), runner.level('MID')], ['high', 'low', 'unknown']);
		runner.advance(0.5);
		const report = runner.report();
		// A change of its level each millisecond up to 0.5 s: 500 changes, of which the report keeps the level it began at and the first 199.
		assert.deepStrictEqual([report.watched?.GATE.changes, report.watched?.GATE.kept, report.watched?.GATE.at.length, report.watched?.GATE.at.slice(0, 3)], [500, 200, 200, [[0, 'low'], [0.001, 'high'], [0.002, 'low']]]);
		// A net that changed less than the list holds keeps all of it, and says nothing of what it keeps.
		assert.deepStrictEqual(report.watched?.MID, { changes: 0, at: [[0, 'unknown']] });
		assert.deepStrictEqual([report.findings, report.currents?.parts?.R6.amps], [[], 0.25]);
	});

	test('a clock and logic behind a key drive nothing while they have no power, start as at the start of a run when it comes, and stop when it goes', () => {
		// A clock of 100 Hz and the counter of four bits behind a key from a supply of 3.3 V, its reset held low by a resistor.
		const circuit = partsOf({
			J1: [{ is: 'supply', volts: new Map([['V', 3.3], ['G', 0]]) }, { V: 'RAW', G: 'GND' }],
			SW1: [{ is: 'button' }, { 1: 'RAW', 2: '3V3' }],
			X1: [{ is: 'clock', hertz: 100 }, { VCC: '3V3', GND: 'GND', OUT: 'CLK' }],
			U1: [{ is: 'logic', netlist: 'counter.json', top: undefined }, { VCC: '3V3', GND: 'GND', clk: 'CLK', rst: 'RST', en: '3V3', count_0: 'BIT0' }],
			R1: [{ is: 'resistor' }, { 1: 'RST', 2: 'GND' }],
			SW2: [{ is: 'button' }, { 1: '3V3', 2: 'RST' }]
		} satisfies Record<string, [BaseHalfBoardModel, Record<string, string>]>);
		const netlists = new Map([['U1', readBaseHalfBoardNetlist(COUNTER_NETLIST).netlist!]]);
		const report = runBaseHalfBoard(circuit, undefined, () => assert.fail('the board has no chip'), { for: 0.5, presses: [{ part: 'SW1', at: 0.1, for: 0.2 }, { part: 'SW2', at: 0.1, for: 0.01 }] }, { netlists, watch: ['CLK'] });
		// The clock is low from its power, and rises half a period after it, at 0.105 s; it drives nothing from 0.3 s.
		assert.deepStrictEqual([report.watched?.CLK.at.slice(0, 3), report.watched?.CLK.at.at(-1), report.logic?.U1.powered], [[[0, 'none'], [0.1, 'low'], [0.105, 'high']], [0.3, 'none'], [[0.1, 0.3]]]);
		assert.deepStrictEqual(report.findings, []);
		// Their key never pressed, the logic and the clock never had power: `no power` at 0 of each, made at the end of the run.
		const never = runBaseHalfBoard(circuit, undefined, () => assert.fail('the board has no chip'), { for: 0.5, presses: [] }, { netlists });
		assert.deepStrictEqual(never.findings.map(finding => [finding.kind, finding.where, finding.at]), [['no power', 'U1.VCC', 0], ['no power', 'X1.VCC', 0]]);
	});

	test('a motor driver and a step driver fed above the input their data sheets allow are over their ratings, held to their own "inputVolts" alone (D196)', () => {
		const fed = (volts: number, bridge: string, stepper: string) => board([
			`{ "name": "J1", "footprint": "pinrow2", "at": AT, "pins": { "VM": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VM": ${volts}, "GND": 0 } } }`,
			'{ "name": "J2", "footprint": "pinrow2", "at": AT, "pins": { "V5": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "V5": 5, "GND": 0 } } }',
			chipPart,
			`{ "name": "U2", "footprint": ${pads(6)}, "at": AT, "pins": { "IN1": 1, "IN2": 2, "OUT1": 3, "OUT2": 4, "VM": 5, "GND": 6 }, "model": ${bridge} }`,
			`{ "name": "U3", "footprint": ${pads(4)}, "at": AT, "pins": { "STEP": 1, "DIR": 2, "VM": 3, "GND": 4 }, "model": ${stepper} }`,
			'{ "name": "M1", "footprint": "pinrow2", "at": AT, "model": "motor" }'
		], { VM: ['J1.VM', 'U2.VM', 'U3.VM'], '5V': ['J2.V5', 'U1.VCC'], IN: ['U1.PB5', 'U2.IN1', 'U2.IN2', 'U3.STEP', 'U3.DIR'], A: ['U2.OUT1', 'M1.1'], B: ['U2.OUT2', 'M1.2'], GND: ['J1.GND', 'J2.GND', 'U1.GND', 'U2.GND', 'U3.GND'] });
		// Their own absolute maxima, from their data sheets: Texas Instruments' SLVSAR1E, 11.8 V (section 6.1), and Allegro's A4988, 35 V (p. 2).
		const over = run(fed(36, '{ "is": "bridge", "inputVolts": 11.8 }', '{ "is": "stepper", "inputVolts": 35 }'), [], 0.1);
		assert.deepStrictEqual(over.findings.map(finding => [finding.kind, finding.where, finding.message]), [
			['over rating', 'U2', 'U2 has 36 V on its VM over its GND, above the 11.8 V of its "inputVolts". A motor driver made for that supply, with its "inputVolts" from its data sheet, or a lower supply keeps it in its rating.'],
			['over rating', 'U3', 'U3 has 36 V on its VM over its GND, above the 35 V of its "inputVolts". A step driver made for that supply, with its "inputVolts" from its data sheet, or a lower supply keeps it in its rating.']
		]);
		// Without their own, nothing holds them, and the report says which ratings it did not check.
		const unheld = run(fed(36, '"bridge"', '"stepper"'), [], 0.1);
		assert.deepStrictEqual([unheld.findings, unheld.figures?.U2?.unchecked, unheld.figures?.U3?.unchecked], [[], { amps: 'the most current of an output is not held', inputVolts: 'the most voltage of its VM is not held' }, { inputVolts: 'the most voltage of its VM is not held' }]);
		assert.deepStrictEqual(run(fed(36, '{ "is": "bridge", "inputVolts": 50 }', '{ "is": "stepper", "inputVolts": 45 }'), [], 0.1).findings, []);
		assert.deepStrictEqual(run(fed(12, '{ "is": "bridge", "inputVolts": 50 }', '"stepper"'), [], 0.1).findings, []);
	});

	test('a diode above its rated current, or with more than its reverse voltage across it backward, is over its rating', () => {
		// 5 V through a 1N4001 and 1 ohm: some 4 A, above its 1 A; 60 V across one backward, above its 50 V.
		const diode = (volts: number, reversed: boolean, ohms: string, model = '{ "is": "diode", "amps": 1, "reverseVolts": 50 }') => board([
			`{ "name": "J1", "footprint": "pinrow2", "at": AT, "pins": { "V": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "V": ${volts}, "GND": 0 } } }`,
			'{ "name": "J2", "footprint": "pinrow2", "at": AT, "pins": { "V5": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "V5": 5, "GND": 0 } } }',
			// Its own ratings, from its data sheet: Diodes Incorporated's DS28002, 1 A forward and 50 V backward (p. 2).
			`{ "name": "D2", "footprint": ${pads(2)}, "at": AT, "value": "1N4001", "pins": { "A": 1, "K": 2 }, "model": ${model} }`,
			`{ "name": "R5", "footprint": "0603", "at": AT, "value": "${ohms}", "model": { "is": "resistor", "watts": 100 } }`,
			chipPart
		], { V: ['J1.V', reversed ? 'D2.K' : 'D2.A'], MID: [reversed ? 'D2.A' : 'D2.K', 'R5.1'], '5V': ['J2.V5', 'U1.VCC'], GND: ['J1.GND', 'J2.GND', 'R5.2', 'U1.GND'] }, ['U1.PB5']);
		const forward = run(diode(5, false, '1'), [], 0.1);
		assert.deepStrictEqual(forward.findings.map(finding => [finding.kind, finding.where]), [['over rating', 'D2']]);
		assert.match(forward.findings[0].message, /^D2 carries [0-9.]+ A forward, above its rated 1 A\. A diode made for more, or less current through it, keeps it in its rating\.$/);
		const backward = run(diode(60, true, '1k'), [], 0.1);
		assert.deepStrictEqual([backward.findings.map(finding => [finding.kind, finding.where]), backward.currents?.parts?.D2.amps], [[['over rating', 'D2']], 0]);
		assert.match(backward.findings[0].message, /^D2 has 60 V across it backward, above/);
		// A diode that gives no ratings of its own is held to none, and runs on a typical rectifier's curve, said as assumed (D196).
		const typical = run(diode(5, false, '1', '"diode"'), [], 0.1);
		assert.deepStrictEqual([typical.findings, typical.figures?.D2], [[], { assumed: { volts: '0.93 V at 1 A: a typical silicon rectifier\'s' }, unchecked: { amps: 'its forward current is not held', reverseVolts: 'the voltage across it backward is not held', surge: 'the most current of a pulse is not held: give its surge current, "surge", with the width it is given for, "surgeSeconds"' } }]);
	});

	test('what this round reads of a file is held to what it may be, at its field', () => {
		const errorsOf = (part: string, pins: readonly string[], net = 'N1') => readBaseHalfBoard(`{ "board": 1, "outline": { "rect": [30, 20] }, "parts": [ ${part} ], "nets": [{ "name": "${net}", "pins": [${pins.map(pin => `"${pin}"`).join(', ')}] }] }`, testFootprints).errors?.map(error => [error.path, error.message]);
		assert.deepStrictEqual(errorsOf('{ "name": "X1", "footprint": "0603", "at": [0, 0], "model": { "is": "button", "normally": "shut" } }', ['X1.1', 'X1.2']),
			[['parts[0].model.normally', '"normally" says what the button is while it is not pressed: "open", as most buttons are and as it is unless given, or "closed", for a switch that a press opens.']]);
		assert.deepStrictEqual(errorsOf('{ "name": "X1", "footprint": "0603", "at": [0, 0], "pins": { "A": 1, "K": 2 }, "model": { "is": "diode", "ohms": 1 } }', ['X1.A', 'X1.K'])?.map(([path]) => path), ['parts[0].model.ohms']);
		assert.deepStrictEqual(errorsOf('{ "name": "X1", "footprint": "0603", "at": [0, 0], "model": "resistor" }', ['X1.1', 'X1.2'], '+5V'),
			[['nets[0].name', 'The name of a net is letters, digits, "-", and "_", and begins with a letter or a digit: "V5", "5V", or "VCC_3V3", not "+5V".']]);
		assert.deepStrictEqual(errorsOf('{ "name": "X1", "footprint": "sot223", "at": [0, 0], "pins": { "GND": 1, "VOUT": 2, "VIN": 3 }, "model": { "is": "regulator", "volts": 3.3, "inputVolts": -1 } }', ['X1.VIN', 'X1.VOUT'])?.map(([path]) => path), ['parts[0].model.inputVolts']);
	});

	test('a motor\'s winding carries the mean of a wave of 20 kHz that drives it 62.5 ns of each period and brakes it between: 1.24 mA at most, worked by hand', () => {
		// A bridge of 0.18 ohms a switch from 6 V, the motor's 6 ohms and 3 mH: at rest in a pulse it would carry 6 / 6.36 = 0.9434 A,
		// toward which it goes by 3 mH / 6.36 ohms = 0.4717 ms; braked, toward 0 by the same. In the steady wave it ends each pulse at
		// 0.9434 x (1 - e^(-62.5 ns / 0.4717 ms)) / (1 - e^(-50 us / 0.4717 ms)) = 1.2426 mA, its mean 0.9434 x 62.5 / 50000 = 1.18 mA,
		// below what the motor needs to start: it stands, and carries only what the wave gives it.
		const circuit = partsOf({
			J1: [{ is: 'supply', volts: new Map([['M', 6], ['L', 5], ['GND', 0]]) }, { M: '6V', L: '5V', GND: 'GND' }],
			U1: [{ is: 'chip', chip: 'atmega328p', clock: 16_000_000, firmware: undefined }, { VCC: '5V', GND: 'GND', PB1: 'IN1', PB2: 'IN2' }],
			U2: [{ is: 'bridge' }, { IN1: 'IN1', IN2: 'IN2', OUT1: 'A', OUT2: 'B', VM: '6V', GND: 'GND' }],
			M1: [{ is: 'motor' }, { 1: 'A', 2: 'B' }]
		});
		const wave = playedChip(['PB1', 'PB2'], 1, (cycle, io) => {
			io.set('PB1', 'high');
			io.set('PB2', cycle % 800 === 0 ? 'low' : 'high');
		});
		const report = runBaseHalfBoard(circuit, new Uint8Array(2), wave, { for: 0.01, presses: [] });
		assert.deepStrictEqual([report.currents?.parts?.M1.amps, report.nets['IN2'].rises, report.findings], [0.00124, 200, []]);
	});
});
