/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { baseHalfBoardCircuitOf } from '../../common/basehalfBoardCircuitOf.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { IBaseHalfBoardRunReport, runBaseHalfBoard } from '../../common/basehalfBoardRun.js';
import { playedChip } from './basehalfBoardTestPlayed.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';

/**
 * A bridge as its data sheet has it (docs/specs/world-running.md, "A motor
 * driver", criterion 162, D235): a bipolar bridge's switches drop a
 * junction's voltage and a resistance's, one way, with a clamp diode across
 * each; by halves each output follows its own input, so both inputs low
 * brake; and a bridge whose part names its logic's supply drives only while
 * that has power.
 */
suite('BaseHalf boards: a bridge as its data sheet has it (D235)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const pads = (count: number) => `{ "pads": [${Array.from({ length: count }, (_, index) => `{ "pin": ${index + 1}, "at": [${index * 1.27}, 0], "size": [0.6, 1.5] }`).join(', ')}] }`;
	const board = (parts: readonly string[], nets: Record<string, readonly string[]>, open: readonly string[] = []) => `{
		"board": 1,
		"outline": { "rect": [60, 40] },
		"parts": [${parts.map((part, index) => part.replace('AT', `[${-25 + (index % 8) * 7}, ${-15 + Math.floor(index / 8) * 8}]`)).join(',\n')}],
		"nets": [${Object.entries(nets).map(([name, pins]) => `{ "name": "${name}", "pins": [${pins.map(pin => `"${pin}"`).join(', ')}] }`).join(',\n')}],
		"open": [${open.map(pin => `"${pin}"`).join(', ')}]
	}`;
	const read = (text: string) => readBaseHalfBoard(text, testFootprints);

	/** The firmware, played: PB5 high until `fall` seconds, from `rise` seconds. */
	const chip = (rise: number, fall = Infinity) => playedChip(['PB5'], 1000, (cycle, io) => io.set('PB5', cycle >= rise * 1e6 && cycle < fall * 1e6 ? 'high' : 'low'));
	const run = (text: string, played: ReturnType<typeof chip>, seconds = 0.5): IBaseHalfBoardRunReport => {
		const reading = read(text);
		assert.deepStrictEqual(reading.errors, undefined);
		return runBaseHalfBoard(baseHalfBoardCircuitOf(reading.board!), new Uint8Array(2), played, { for: seconds, presses: [] }, { watch: ['A', 'B'] });
	};

	/** The L293D's: VOH VCC2 - 1.4 V and VOL 1.2 V typical at 0.6 A, its clamps 1.3 V at 0.6 A (TI, SLRS008D, 6.5). */
	const l293d = '"table": "halves", "source": [[1.4, 0.6]], "sink": [[1.2, 0.6]], "diodeVolts": 1.3, "diodeAmps": 0.6';

	/**
	 * A chip on 5 V whose PB5 is the bridge's IN1, its IN2 on the ground and
	 * its EN on 5 V; the bridge on a supply of `volts` at its VM, with `load`
	 * across its outputs.
	 */
	const driven = (model: string, load: string, volts = 9, parts: readonly string[] = [], nets: Record<string, readonly string[]> = {}, open: readonly string[] = []) => board([
		`{ "name": "J1", "footprint": "pinrow2", "at": AT, "pins": { "VM": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VM": ${volts}, "GND": 0 } } }`,
		'{ "name": "J2", "footprint": "pinrow2", "at": AT, "pins": { "V5": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "V5": 5, "GND": 0 } } }',
		`{ "name": "U1", "footprint": ${pads(3)}, "at": AT, "pins": { "VCC": 1, "GND": 2, "PB5": 3 }, "model": { "is": "atmega328p", "clock": 1000000 } }`,
		`{ "name": "U2", "footprint": ${pads(7)}, "at": AT, "pins": { "IN1": 1, "IN2": 2, "EN": 3, "OUT1": 4, "OUT2": 5, "VM": 6, "GND": 7 }, "model": { "is": "bridge"${model ? `, ${model}` : ''} } }`,
		load,
		...parts
	], { VM: ['J1.VM', 'U2.VM'], '5V': ['J2.V5', 'U1.VCC', 'U2.EN'], IN: ['U1.PB5', 'U2.IN1'], A: ['U2.OUT1', 'M1.1'], B: ['U2.OUT2', 'M1.2'], GND: ['J1.GND', 'J2.GND', 'U1.GND', 'U2.GND', 'U2.IN2'], ...nets }, open);
	const resistor = '{ "name": "M1", "footprint": "0603", "at": AT, "value": "10", "model": { "is": "resistor", "watts": 10 } }';
	const motor = '{ "name": "M1", "footprint": "pinrow2", "at": AT, "model": "motor" }';

	/** A switch's drop by the law of D235 through one point of its data sheet: its junction's slope and a diode's share of resistance. */
	const drop = (volts: number, amps: number, current: number) => volts + 0.07 * Math.log10(current / amps) + 0.09 / amps * (current - amps);

	test('criterion 162: an L293D on 9 V drops a junction\'s and a resistance\'s voltage at each switch, where a MOSFET bridge drops its resistance\'s', () => {
		// By the law: 9 V = the source's drop + 10 ohms + the sink's drop, at the current that makes it so.
		let low = 0.01, high = 0.9;
		for (let step = 0; step < 60; step++) {
			const current = (low + high) / 2;
			(drop(1.4, 0.6, current) + drop(1.2, 0.6, current) + 10 * current > 9 ? (high = current) : (low = current));
		}
		const bipolar = run(driven(l293d, resistor), chip(0.25));
		assert.deepStrictEqual(bipolar.findings, []);
		const carried = bipolar.currents!.parts!['M1'] as { amps: number; at: number };
		assert.ok(Math.abs(carried.amps - low) < 0.001, `${carried.amps} A where the law gives ${low}`);
		// Some 0.64 A: 2.6 V less on the load than the 9 V of the supply, where a DRV8833's 0.36 ohms leave 8.69 V on it.
		assert.ok(carried.amps > 0.63 && carried.amps < 0.65, String(carried.amps));
		const mosfet = run(driven('', resistor), chip(0.25)).currents!.parts!['M1'] as { amps: number };
		assert.ok(Math.abs(mosfet.amps - 9 / 10.36) < 0.001, String(mosfet.amps));
	});

	test('by halves both inputs low drive both outputs low, and a turning motor brakes through one switch and the other\'s clamp diode; as the DRV8833 it coasts', () => {
		// Before 0.25 s both inputs are low: by halves both outputs are low; as the DRV8833 both are open.
		const halves = run(driven(l293d, motor), chip(0, 0.25));
		assert.deepStrictEqual([halves.watched?.A.at[0], halves.watched?.B.at[0]], [[0, 'low'], [0, 'low']]);
		const pair = run(driven('"source": [[1.4, 0.6]], "sink": [[1.2, 0.6]], "diodeVolts": 1.3, "diodeAmps": 0.6', motor), chip(0, 0.25));
		assert.deepStrictEqual(pair.watched?.A.at.at(-1)?.[1], 'none');
		// Driven forward until 0.25 s, the same in both; then braked, it turns less than coasting does in the 0.25 s after: 0.35
		// turns against 0.69. It brakes only while its turning makes more than a sink's drop and a clamp's, some 1.6 V, and coasts
		// below that, as a bipolar bridge does.
		const turns = (report: IBaseHalfBoardRunReport) => (report.actuators?.['M1'] as { turns: number }).turns;
		const until = (model: string) => turns(run(driven(model, motor), chip(0, 0.25), 0.25));
		const braked = turns(halves) - until(l293d), coasted = turns(pair) - until('"source": [[1.4, 0.6]], "sink": [[1.2, 0.6]], "diodeVolts": 1.3, "diodeAmps": 0.6');
		assert.ok(braked > 0 && braked < coasted * 0.6, `${braked} turns braked, ${coasted} coasting`);
	});

	test('a bridge whose part names its logic\'s supply drives only while that has power: `no power` at its VCC', () => {
		const report = run(driven(l293d, resistor, 9, [], {}, ['U2.VCC']).replace('"GND": 7 }', '"GND": 7, "VCC": 8 }').replace(pads(7), pads(8)), chip(0.25));
		assert.deepStrictEqual(report.findings.map(finding => [finding.kind, finding.where]), [['no power', 'U2.VCC']]);
		assert.deepStrictEqual(report.currents?.parts?.['M1'], { amps: 0 });
		const powered = run(driven(l293d, resistor, 9, [], { '5V': ['J2.V5', 'U1.VCC', 'U2.EN', 'U2.VCC'] }).replace('"GND": 7 }', '"GND": 7, "VCC": 8 }').replace(pads(7), pads(8)), chip(0.25));
		assert.deepStrictEqual(powered.findings, []);
	});

	test('the reader takes a bipolar bridge\'s two drops, and refuses one alone, one beside "ohms", and a drop that grows less than a junction\'s', () => {
		const errors = (model: string) => read(driven(model, resistor)).errors?.map(error => error.message);
		assert.deepStrictEqual(errors('"table": "halves", "source": [[1.35, 1], [2, 2]], "sink": [[1.2, 1], [1.7, 2]]'), undefined);
		assert.deepStrictEqual(errors('"source": [[1.35, 1]]'), ['A bipolar bridge gives the drops of both its switches, its "source" from VM and its "sink" to GND: give its "sink" too, as "source": [[1.35, 1], [2, 2]], "sink": [[1.2, 1], [1.7, 2]].']);
		assert.deepStrictEqual(errors('"ohms": 0.3, "source": [[1.35, 1]], "sink": [[1.2, 1]]'), ['"ohms" is the resistance of a MOSFET bridge\'s switches, and "source" and "sink" the drops of a bipolar one\'s: give the one its data sheet gives.']);
		assert.deepStrictEqual(errors('"source": [[1.35, 1], [1.36, 2]], "sink": [[1.2, 1]]'), ['A switch drops more at more current, by its junction and its resistance: 1.36 V at 2 A is too little after 1.35 V at 1 A.']);
		assert.deepStrictEqual(errors('"table": "both"'), ['"table" is how the inputs drive the outputs: "pair", as the DRV8833\'s, whose two inputs low let its motor coast, or "halves", as the L298\'s and the L293\'s, each output following its own input.']);
	});
});
