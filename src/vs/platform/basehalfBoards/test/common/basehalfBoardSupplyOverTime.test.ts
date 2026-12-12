/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { baseHalfBoardBatteryVolts } from '../../common/basehalfBoardBattery.js';
import { baseHalfBoardBrownOut, baseHalfBoardStartUp } from '../../common/basehalfBoardBrownOut.js';
import { IBaseHalfBoardCircuit } from '../../common/basehalfBoardCircuit.js';
import { baseHalfBoardCircuitOf } from '../../common/basehalfBoardCircuitOf.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { BaseHalfBoardChipMaker, BaseHalfBoardChipResetCause, IBaseHalfBoardPress, IBaseHalfBoardRunReport, runBaseHalfBoard } from '../../common/basehalfBoardRun.js';
import { playedChip } from './basehalfBoardTestPlayed.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';

/**
 * A supply over time (docs/specs/board-running.md, "A battery over time",
 * "A supply at its limit", and "Its brown-out detector", criteria 168 to
 * 172, D243 to D245): a battery whose open-circuit voltage follows the
 * charge it has given, worked by hand; a supply that holds its current at
 * its limit; and a chip whose brown-out detector, at the level its fuses
 * choose and with its hysteresis, holds it in reset while its supply is
 * below it and starts it again after its start-up time, as a motor's start
 * current pulls a battery or a port down.
 */
suite('BaseHalf boards: a supply over time, and a chip\'s brown-out detector (D243, D244, D245)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const pads = (count: number) => `{ "pads": [${Array.from({ length: count }, (_, index) => `{ "pin": ${index + 1}, "at": [${index * 1.27}, 0], "size": [0.6, 1.5] }`).join(', ')}] }`;
	const board = (parts: readonly string[], nets: Record<string, readonly string[]>) => `{
		"board": 1,
		"outline": { "rect": [60, 40] },
		"parts": [${parts.map((part, index) => part.replace('AT', `[${-25 + (index % 8) * 7}, ${-15 + Math.floor(index / 8) * 8}]`)).join(',\n')}],
		"nets": [${Object.entries(nets).map(([name, pins]) => `{ "name": "${name}", "pins": [${pins.map(pin => `"${pin}"`).join(', ')}] }`).join(',\n')}]
	}`;
	const reading = (text: string) => readBaseHalfBoard(text, testFootprints);
	function circuitOf(text: string): IBaseHalfBoardCircuit {
		const read = reading(text);
		assert.deepStrictEqual(read.errors, undefined);
		return baseHalfBoardCircuitOf(read.board!);
	}

	/** The firmware, played: its light lit 0.25 s after its start, and what started it each time, as the chip's maker is told. */
	const played = () => {
		const causes: BaseHalfBoardChipResetCause[] = [];
		const lights = playedChip(['PB5'], 1000, (cycle, io) => io.set('PB5', cycle >= 250_000 ? 'high' : 'low'));
		const maker: BaseHalfBoardChipMaker = (kind, clock, firmware, events, after, options) => {
			causes.push(options?.reset ?? 'power');
			return lights(kind, clock, firmware, events, after, options);
		};
		return { causes, maker };
	};
	const run = (text: string, presses: readonly IBaseHalfBoardPress[], seconds: number) => {
		const { causes, maker } = played();
		const report = runBaseHalfBoard(circuitOf(text), new Uint8Array(2), maker, { for: seconds, presses });
		return { report, causes };
	};
	const kinds = (report: IBaseHalfBoardRunReport) => report.findings.map(finding => [finding.kind, finding.where]);

	test('a battery\'s open-circuit voltage follows the charge it has given by its curve, from what it holds at the start: 3 V falling a volt over 0.01 mAh into 100 ohms is 3 e^(-t / 3.6 s), worked by hand (criterion 168)', () => {
		// Its curve, on its straight pieces and beyond its last point on the line of its last piece, to 0 V at most.
		const curve = [[0, 3], [0.004, 2.8], [0.01, 2]] as const;
		assert.deepStrictEqual([0, 0.002, 0.004, 0.007, 0.01, 0.0115, 0.1].map(given => Math.round(baseHalfBoardBatteryVolts(curve, given) * 1e9) / 1e9), [3, 2.9, 2.8, 2.4, 2, 1.8, 0]);
		// A cell of 0.01 mAh whose curve falls a volt over it, across 100 ohms: its voltage v gives v / 100 A, which is v / 360 mAh a
		// second, and takes 100 V a mAh off it, so dv/dt = -v / 3.6 s, and v = 3 e^(-t / 3.6 s): 2.2724 V after 1 s, having given
		// (3 - 2.2724) / 100 = 0.0072757 mAh, 0.026193 A on average, and holding 0.0027243 mAh.
		const cell = (extra: string) => board([
			`{ "name": "J1", "footprint": "pinrow2", "at": AT, "pins": { "VBAT": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VBAT": 3, "GND": 0 }, "capacity": 0.01, "curve": [[0, 3], [0.01, 2]]${extra} } }`,
			'{ "name": "R1", "footprint": "0603", "at": AT, "value": "100", "model": { "is": "resistor", "watts": 1 } }'
		], { BAT: ['J1.VBAT', 'R1.1'], GND: ['J1.GND', 'R1.2'] });
		const full = run(cell(''), [], 1).report;
		const supply = full.currents?.supplies?.J1;
		assert.deepStrictEqual([full.ok, supply?.volts, supply?.average, supply?.hours], [true, 2.27, 0.0262, 0.000382]);
		assert.ok(Math.abs(supply!.charge! - 0.0027243) < 0.000005, `${supply?.charge}`);
		// Holding half of it at the start, 2.5 V: after 1 s, 2.5 e^(-1 / 3.6) = 1.8937 V, having given 0.0060634 mAh, 0.021828 A on
		// average, and its hours are the 0.005 mAh it held over that.
		const half = run(cell(', "charge": 0.005'), [], 1).report.currents?.supplies?.J1;
		assert.deepStrictEqual([half?.volts, half?.average, half?.hours], [1.89, 0.0218, 0.000229]);
		// A supply without a curve is the ideal source it was: 3 V for good, 0.03 A, and 0.01 mAh last 0.000333 hours.
		const ideal = run(cell('').replace(', "curve": [[0, 3], [0.01, 2]]', ''), [], 1).report.currents?.supplies?.J1;
		assert.deepStrictEqual(ideal, { amps: 0.03, at: 0, average: 0.03, hours: 0.000333 });
	});

	test('a battery\'s curve and charge, a supply\'s limit, and a chip\'s fuses, are held to what they may be, at their fields (criterion 169)', () => {
		const supply = (model: string) => board([`{ "name": "J1", "footprint": "pinrow2", "at": AT, "pins": { "VBAT": 1, "GND": 2 }, "model": ${model} }`], { BAT: ['J1.VBAT'], GND: ['J1.GND'] });
		const errors = (text: string) => reading(text).errors?.filter(error => error.path?.startsWith('parts')).map(error => [error.path, error.message]);
		assert.deepStrictEqual(errors(supply('{ "is": "supply", "volts": { "VBAT": 3, "GND": 0 }, "curve": [[0.1, 3], [225, 2]] }')),
			[['parts[0].model.curve', '"curve" begins at 0 milliampere-hours given, the battery full: "curve": [[0, 3.0], [100, 2.92], [200, 2.75], [225, 2.0]].']]);
		assert.deepStrictEqual(errors(supply('{ "is": "supply", "volts": { "VBAT": 3, "GND": 0 }, "curve": [[0, 3], [100, 3.1]] }')),
			[['parts[0].model.curve', '"curve" has no voltage below 0 or above the one before it: a battery\'s voltage does not rise as it gives charge: "curve": [[0, 3.0], [100, 2.92], [200, 2.75], [225, 2.0]].']]);
		assert.deepStrictEqual(errors(supply('{ "is": "supply", "volts": { "VBAT": 3, "GND": 0 }, "charge": 100 }')),
			[['parts[0].model.charge', '"charge" is what the battery holds at the start, out of its "capacity": give that too, as "capacity": 225.']]);
		assert.deepStrictEqual(errors(supply('{ "is": "supply", "volts": { "VBAT": 3, "GND": 0 }, "capacity": 225, "charge": 300 }')),
			[['parts[0].model.charge', '"charge" is what the battery holds at the start, from 0 to its "capacity" of 225 milliampere-hours; it is 300.']]);
		// A supply's limit is a current above 0, and no lead's winding carries its current on through it (D244).
		assert.deepStrictEqual(errors(supply('{ "is": "supply", "volts": { "VBAT": 5, "GND": 0 }, "ohms": 0.1, "henries": 0.000001, "limitAmps": 1 }')),
			[['parts[0].model.limitAmps', '"limitAmps" is the current a supply holds once a load would draw more, which its lead\'s "henries" would carry on through it: give one of the two.']]);
		assert.deepStrictEqual(errors(supply('{ "is": "supply", "volts": { "VBAT": 5, "GND": 0 }, "limitAmps": 0 }'))?.map(([path]) => path), ['parts[0].model.limitAmps']);
		const chip = (fuses: string, is = 'atmega328p') => board([`{ "name": "U1", "footprint": ${pads(2)}, "at": AT, "pins": { "VCC": 1, "GND": 2 }, "model": { "is": "${is}", "clock": 16000000, "fuses": ${fuses} } }`], { VCC: ['U1.VCC'], GND: ['U1.GND'] });
		assert.deepStrictEqual(errors(chip('{ "extended": "0xFB" }')),
			[['parts[0].model.fuses.extended', 'BODLEVEL, bits 2 to 0 of the extended fuse, is 011, which the chip\'s data sheet reserves: 111 is the brown-out detector off, 110 is 1.8 V, 101 is 2.7 V, and 100 is 4.3 V.']]);
		assert.deepStrictEqual(errors(chip('{ "lock": "0x3F" }')),
			[['parts[0].model.fuses.lock', 'A chip\'s fuses are its "low", "high", and "extended" bytes: "fuses": { "low": "0xFF", "high": "0xDE", "extended": "0xFD" }.']]);
		assert.deepStrictEqual(errors(chip('{ "low": 256 }')),
			[['parts[0].model.fuses.low', 'A fuse is a byte, from 0 to 255 or as "0xFD": "fuses": { "low": "0xFF", "high": "0xDE", "extended": "0xFD" }.']]);
		assert.deepStrictEqual(errors(chip('{ "low": "0xF1" }')),
			[['parts[0].model.fuses.low', 'CKSEL, bits 3 to 0 of the low fuse, is 0001, which the chip\'s data sheet reserves: an Uno\'s low fuse is "0xFF", a crystal with its slowest start-up, and a chip as it comes has "0x62", its internal 8 MHz oscillator divided by 8.']]);
		assert.deepStrictEqual(errors(chip('{ "low": "0xF2" }', 'attiny85'))?.map(([path, message]) => [path, message.slice(0, 63)]),
			[['parts[0].model.fuses.low', 'SUT, bits 5 and 4 of the low fuse, is 11 beside CKSEL 0010, whi']]);
		// An Uno's fuses as the Arduino core writes them: BODLEVEL 101, 2.7 V, reset below 2.675 V and let go above 2.725 V. The
		// ATtiny85's level is in its high fuse.
		assert.deepStrictEqual([baseHalfBoardBrownOut('atmega328p', { extended: 0xFD }), baseHalfBoardBrownOut('attiny85', { high: 0xDC }), baseHalfBoardBrownOut('atmega2560', { extended: 0xFF }), baseHalfBoardBrownOut('atmega328p', undefined)],
			[{ level: 2.7, falls: 2.675, rises: 2.725 }, { level: 4.3, falls: 4.275, rises: 4.325 }, undefined, undefined]);
		// Start-ups worked by hand from the tables. The Uno's 0xFF, a low power crystal of slowly rising power, CKSEL0 1 and SUT 11:
		// 16K cycles and 14 and 65 ms, 66.025 ms at 16 MHz; 0xDE, CKSEL0 0 and SUT 01, 258 cycles and 14 and 65 ms. The chip as it
		// comes, 0x62, its calibrated internal RC with SUT 10 and CKDIV8 programmed, at 1 MHz: 6 and 14 cycles of its 8 MHz and
		// 65 ms; 0xE2, the same undivided, at 8 MHz, the same. A low frequency crystal of 32.768 kHz, 0xE5, CKSEL0 1 and SUT 10:
		// 32K cycles and 14 and 65 ms. The ATmega2560 as the ATmega328P. The ATtiny85's time-out is 64 ms: its crystal 0xFF, 16K
		// cycles and 14 and 64 ms at 16 MHz; as it comes, 0x62, 6 and 14 cycles of 8 MHz and 64 ms; its PLL, 0xF1, is not run.
		const startUps = [
			baseHalfBoardStartUp('atmega328p', { low: 0xFF }, 16e6), baseHalfBoardStartUp('atmega328p', { low: 0xDE }, 16e6),
			baseHalfBoardStartUp('atmega328p', { low: 0x62 }, 1e6), baseHalfBoardStartUp('atmega328p', { low: 0xE2 }, 8e6),
			baseHalfBoardStartUp('atmega328p', { low: 0xE5 }, 32768), baseHalfBoardStartUp('atmega2560', { low: 0xFF }, 16e6),
			baseHalfBoardStartUp('attiny85', { low: 0xFF }, 16e6), baseHalfBoardStartUp('attiny85', { low: 0x62 }, 1e6),
			baseHalfBoardStartUp('attiny85', { low: 0xF1 }, 16e6), baseHalfBoardStartUp('atmega328p', undefined, 16e6)
		];
		assert.deepStrictEqual(startUps.map(each => each === undefined ? each : Math.round(each * 1e9) / 1e9),
			[0.066024875, 0.065017, 0.0650025, 0.0650025, 1.065427246, 0.066024875, 0.065024875, 0.0640025, undefined, undefined]);
	});

	/** 3 V with 1 ohm inside; the chip on it with its fuses; its light; and loads that buttons put across the battery. */
	const browned = (fuses: string, loads: readonly string[]) => board([
		'{ "name": "J1", "footprint": "pinrow2", "at": AT, "pins": { "VBAT": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VBAT": 3, "GND": 0 }, "ohms": 1 } }',
		`{ "name": "U1", "footprint": ${pads(3)}, "at": AT, "pins": { "VCC": 1, "GND": 2, "PB5": 3 }, "model": { "is": "atmega328p", "clock": 1000000${fuses} } }`,
		'{ "name": "R1", "footprint": "0603", "at": AT, "value": "330", "model": "resistor" }',
		`{ "name": "D1", "footprint": ${pads(2)}, "at": AT, "value": "red", "pins": { "A": 1, "K": 2 }, "model": "led" }`,
		...loads.flatMap((ohms, index) => [
			`{ "name": "SW${index + 1}", "footprint": "0603", "at": AT, "value": "load", "model": "button" }`,
			`{ "name": "RL${index + 1}", "footprint": "0603", "at": AT, "value": "${ohms}", "model": { "is": "resistor", "watts": 10 } }`
		])
	], {
		BAT: ['J1.VBAT', 'U1.VCC', ...loads.map((_, index) => `SW${index + 1}.1`)], GND: ['J1.GND', 'U1.GND', 'D1.K', ...loads.map((_, index) => `RL${index + 1}.2`)],
		LED: ['U1.PB5', 'R1.1'], LED_A: ['R1.2', 'D1.A'], ...Object.fromEntries(loads.map((_, index) => [`L${index + 1}`, [`SW${index + 1}.2`, `RL${index + 1}.1`]]))
	});
	/** An Uno's fuses: the brown-out detector at 2.7 V, and its crystal's start-up, at 1 MHz (16384 + 14) / 1 MHz + 65 ms = 81.398 ms. */
	const uno = ', "fuses": { "low": "0xFF", "high": "0xDE", "extended": "0xFD" }';

	test('a chip whose supply falls below its brown-out level less half its hysteresis is held in reset, and starts again from it, BORF in its MCUSR, its start-up time after its supply rises above the level and half of it (criterion 170)', () => {
		// 2 ohms across the battery: 3 x 2 / 3 = 2.0 V, below 2.675 V and above the 1.8 V that runs it.
		const { report, causes } = run(browned(uno, ['2']), [{ part: 'SW1', at: 0.4, for: 0.2 }], 1);
		// It starts 81.398 ms after its power comes and after the load lets go, and lights 0.25 s after each start.
		assert.deepStrictEqual([kinds(report), report.chip?.powered, report.chip?.resets, report.chip?.brownOut, causes, report.lights.D1.on],
			[[], undefined, [{ at: 0.4, cause: 'brown-out' }], [[0.4, 0.6]], ['power', 'brown-out'], [[0.331398, 0.4], [0.931398, 1]]]);
		// At 4.3 V, BODLEVEL 100, 3 V holds it in reset for the whole run: it never starts, and the report says what held it.
		const high = run(browned(', "fuses": { "low": "0xFF", "high": "0xDE", "extended": "0xFC" }', []), [], 1);
		assert.deepStrictEqual([high.report.chip?.powered, high.report.chip?.brownOut, high.causes, high.report.lights.D1?.on], [undefined, [[0, 1]], [], []]);
		// Without fuses its detector is off, as a chip comes: it runs on at 2.0 V, from its power-on at once, and its light is dim
		// there, as 2.0 V less a red light's 1.7 V over 330 ohms is below the 1 mA at which a light is seen.
		const off = run(browned('', ['2']), [{ part: 'SW1', at: 0.4, for: 0.2 }], 1);
		assert.deepStrictEqual([kinds(off.report), off.report.chip?.resets, off.causes, off.report.lights.D1.on], [[['dim', 'D1']], undefined, ['power'], [[0.25, 0.4], [0.6, 1]]]);
		// Its hysteresis: 9 ohms across the battery leave 2.7 V, between 2.675 V and 2.725 V; with 2 ohms beside them, 1.862 V.
		// Running at 2.7 V it runs on; reset at 1.862 V, it stays held at 2.7 V, and starts 81.398 ms after 3 V comes back at 0.9 s.
		const between = run(browned(uno, ['9', '2']), [{ part: 'SW1', at: 0.4, for: 0.5 }, { part: 'SW2', at: 0.5, for: 0.1 }], 1.5);
		assert.deepStrictEqual([kinds(between.report), between.report.chip?.resets, between.causes, between.report.lights.D1.on],
			[[], [{ at: 0.5, cause: 'brown-out' }], ['power', 'brown-out'], [[0.331398, 0.5], [1.231398, 1.5]]]);
	});

	test('a supply at its limit gives that current, its voltage falling to what its load takes at it, and holds its voltage again once that is back; a motor held on a USB port at its limit resets the chip on it, worked by hand (criterion 171)', () => {
		// 5 V that holds 0.1 A at most, with 1 ohm inside, across 100 ohms, 5 / 101 = 0.0495 A; with 20 ohms and the button's 0.1 ohm
		// beside them from 0.2 s to 0.4 s, 16.74 ohms, it would give 5 / 17.74 = 0.282 A, so it gives 0.1 A, at 1.674 V, 0.0833 A of
		// it in the 20 ohms.
		const bench = (extra: string) => board([
			`{ "name": "J1", "footprint": "pinrow2", "at": AT, "pins": { "VOUT": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VOUT": 5, "GND": 0 }, "ohms": 1${extra} } }`,
			'{ "name": "SW1", "footprint": "0603", "at": AT, "value": "load", "model": "button" }',
			'{ "name": "RL1", "footprint": "0603", "at": AT, "value": "20", "model": { "is": "resistor", "watts": 5 } }',
			'{ "name": "RL2", "footprint": "0603", "at": AT, "value": "100", "model": { "is": "resistor", "watts": 5 } }'
		], { OUT: ['J1.VOUT', 'SW1.1', 'RL2.1'], GND: ['J1.GND', 'RL1.2', 'RL2.2'], L: ['SW1.2', 'RL1.1'] });
		const limited = run(bench(', "limitAmps": 0.1'), [{ part: 'SW1', at: 0.2, for: 0.2 }], 0.5).report;
		// Its average: 0.0495 A for 0.3 s and 0.1 A for 0.2 s, over 0.5 s, 0.0697 A.
		assert.deepStrictEqual([kinds(limited), limited.currents?.supplies?.J1, limited.currents?.parts?.RL1?.amps, limited.currents?.parts?.RL2?.amps],
			[[], { amps: 0.1, at: 0.2, average: 0.0697, limited: 0.2 }, 0.0833, 0.0495]);
		// Without its limit the same supply gives 0.282 A, 0.235 A of it in the 20 ohms.
		const free = run(bench(''), [{ part: 'SW1', at: 0.2, for: 0.2 }], 0.5).report;
		assert.deepStrictEqual([free.currents?.supplies?.J1?.amps, free.currents?.supplies?.J1?.limited, free.currents?.parts?.RL1?.amps], [0.282, undefined, 0.235]);

		// A capacitor of 100 uF, 0.01 ohm in series, with 1 kilohm across it, switched through the button across 5 V of no
		// resistance that holds 0.1 A: it charges toward the 100 V that 0.1 A makes across 1 kilohm, as 100 V x (1 - exp(-t / 0.1
		// s)), rather than at once, until the supply is at 5 V, at 4.989 V on the capacitor with the 0.011 V the button and its series
		// resistance drop: 0.1 s x ln(100 / 95.011) = 5.118 ms on. It gave 0.1 A for that, 0.5118 mC, and then 5 mA to the end of the
		// run and 1.1 uC more into the capacitor, 0.5273 mC over the run of 0.01 s: 0.0527 A.
		const charging = board([
			'{ "name": "J1", "footprint": "pinrow2", "at": AT, "pins": { "VOUT": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VOUT": 5, "GND": 0 }, "limitAmps": 0.1 } }',
			'{ "name": "SW1", "footprint": "0603", "at": AT, "value": "load", "model": "button" }',
			'{ "name": "C1", "footprint": "0603", "at": AT, "value": "100u", "model": { "is": "capacitor", "ohms": 0.01 } }',
			'{ "name": "R1", "footprint": "0603", "at": AT, "value": "1k", "model": "resistor" }'
		], { OUT: ['J1.VOUT', 'SW1.1'], GND: ['J1.GND', 'C1.2', 'R1.2'], C: ['SW1.2', 'C1.1', 'R1.1'] });
		const charged = run(charging, [{ part: 'SW1', at: 0.002, for: 0.008 }], 0.01).report;
		assert.deepStrictEqual([kinds(charged), charged.currents?.supplies?.J1], [[], { amps: 0.1, at: 0.002, average: 0.0527, limited: 0.002 }]);
		// A capacitor of no series resistance across a supply of none takes its voltage at once, as before, whatever its limit: 0.5 uC
		// at once, 0.05 mA over the run of 0.01 s, beside the 5 mA of 1 kilohm.
		const decoupled = board([
			'{ "name": "J1", "footprint": "pinrow2", "at": AT, "pins": { "VOUT": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VOUT": 5, "GND": 0 }, "limitAmps": 0.1 } }',
			'{ "name": "C1", "footprint": "0603", "at": AT, "value": "100n", "model": "capacitor" }',
			'{ "name": "R1", "footprint": "0603", "at": AT, "value": "1k", "model": "resistor" }'
		], { OUT: ['J1.VOUT', 'C1.1', 'R1.1'], GND: ['J1.GND', 'C1.2', 'R1.2'] });
		const held = run(decoupled, [], 0.01).report;
		assert.deepStrictEqual([kinds(held), held.currents?.supplies?.J1?.average, held.currents?.supplies?.J1?.limited], [[], 0.00505, undefined]);

		// A USB port of 5 V whose power switch holds 1 A once a load would draw more (TPS2051B, IOS 1 A typical), an ATmega328P on it
		// with an Uno's fuses, and a motor of 5 V, 2 A held (2.5 ohms, and 1.25 mH in its winding), 0.1 A free at 6000 rpm, 63% of
		// its speed in 0.1 s, switched on at 0.4 s through a button of 0.1 ohm. Its winding's current rises as 5 V / 2.6 ohms x (1 -
		// exp(-t / 0.48 ms)) to 1 A, 0.48 ms x ln(1.923 / 0.923) = 0.353 ms after, or near it: the port gives 1 A, at 1 A x 2.6 ohms
		// and what the motor's turning makes, 2.6 V at first, below the 2.675 V that resets the chip. 1 A less its 0.1 A free turns
		// it up at 2.5 ohms x 0.9 A / 0.1 s = 22.5 V a second, so the port is above 2.725 V once its turning makes 0.125 V, 5.6 ms
		// on, at 0.4059 s, which the run finds at the motor's step of 1 ms, 0.406 s; and the chip starts 81.398 ms after that, at
		// 0.4874 s. The port holds its 5 V again once the turning makes 2.4 V, 0.107 s on.
		const port = board([
			'{ "name": "J1", "footprint": "pinrow2", "at": AT, "pins": { "VBUS": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VBUS": 5, "GND": 0 }, "limitAmps": 1 } }',
			`{ "name": "U1", "footprint": ${pads(3)}, "at": AT, "pins": { "VCC": 1, "GND": 2, "PB5": 3 }, "model": { "is": "atmega328p", "clock": 1000000${uno} } }`,
			'{ "name": "SW1", "footprint": "0603", "at": AT, "value": "motor", "model": "button" }',
			'{ "name": "M1", "footprint": "pinrow2", "at": AT, "model": { "is": "motor", "volts": 5, "stall": 2, "noLoad": 0.1, "rpm": 6000, "seconds": 0.1 } }',
			'{ "name": "R1", "footprint": "0603", "at": AT, "value": "330", "model": "resistor" }',
			`{ "name": "D1", "footprint": ${pads(2)}, "at": AT, "value": "red", "pins": { "A": 1, "K": 2 }, "model": "led" }`
		], { VBUS: ['J1.VBUS', 'U1.VCC', 'SW1.1'], GND: ['J1.GND', 'U1.GND', 'M1.2', 'D1.K'], M: ['SW1.2', 'M1.1'], LED: ['U1.PB5', 'R1.1'], LED_A: ['R1.2', 'D1.A'] });
		const { report, causes } = run(port, [{ part: 'SW1', at: 0.4, for: 0.6 }], 1);
		assert.deepStrictEqual([kinds(report), causes, report.chip?.resets?.map(reset => reset.cause), report.currents?.supplies?.J1?.amps], [[], ['power', 'brown-out'], ['brown-out'], 1]);
		const reset = report.chip!.resets![0].at;
		assert.ok(Math.abs(reset - 0.40035) < 0.00001, `reset at ${reset}`);
		assert.ok(Math.abs(report.currents!.supplies!.J1.limited! - reset) < 0.00002, `limited at ${report.currents?.supplies?.J1.limited}`);
		const on = report.lights.D1.on ?? [];
		assert.deepStrictEqual([on.length, on[0], on[1]?.[1]], [2, [0.331398, reset], 1]);
		assert.ok(Math.abs(on[1][0] - 0.25 - 0.4874) < 0.001, `started again at ${on[1][0] - 0.25}`);
	});

	test('a motor\'s start current pulls a battery with 0.5 ohms inside below the brown-out level: the chip resets, and starts again once the motor\'s turning lets its supply rise, worked by hand (criterion 172)', () => {
		// A motor of 3 V, 2 A held (1.5 ohms), 0.1 A free at 6000 rpm, 63% of its speed in 0.1 s, switched onto 3 V with 0.5 ohms
		// inside. Held, it draws 3 / 2 = 1.5 A, which leaves 2.25 V: the chip is reset once its winding, of 0.75 mH, carries
		// (3 - 2.675) / 0.5 = 0.65 A, 0.375 ms x ln(1.5 / 0.85) = 0.213 ms after the switch closes. Its turning makes e = 2.8 V
		// x (1 - exp(-t / 0.1333 s)), its time constant through the battery 0.1 s x 2 / 1.5, and the battery rises above 2.725 V
		// once the motor draws less than 0.55 A, at e = 3 - 0.55 x 2 = 1.9 V: 0.1333 s x ln(2.8 / 0.9) = 151.3 ms after it. The
		// chip held draws nothing, and starts 81.398 ms after that, at 0.4 + 0.1513 + 0.0814 = 0.6327 s.
		const text = board([
			'{ "name": "J1", "footprint": "pinrow2", "at": AT, "pins": { "VBAT": 1, "GND": 2 }, "model": { "is": "supply", "volts": { "VBAT": 3, "GND": 0 }, "ohms": 0.5 } }',
			`{ "name": "U1", "footprint": ${pads(3)}, "at": AT, "pins": { "VCC": 1, "GND": 2, "PB5": 3 }, "model": { "is": "atmega328p", "clock": 1000000${uno} } }`,
			'{ "name": "SW1", "footprint": "0603", "at": AT, "value": "motor", "model": "button" }',
			'{ "name": "M1", "footprint": "pinrow2", "at": AT, "model": { "is": "motor", "volts": 3, "stall": 2, "noLoad": 0.1, "rpm": 6000, "seconds": 0.1 } }',
			'{ "name": "R1", "footprint": "0603", "at": AT, "value": "330", "model": "resistor" }',
			`{ "name": "D1", "footprint": ${pads(2)}, "at": AT, "value": "red", "pins": { "A": 1, "K": 2 }, "model": "led" }`
		], { BAT: ['J1.VBAT', 'U1.VCC', 'SW1.1'], GND: ['J1.GND', 'U1.GND', 'M1.2', 'D1.K'], M: ['SW1.2', 'M1.1'], LED: ['U1.PB5', 'R1.1'], LED_A: ['R1.2', 'D1.A'] });
		const { report, causes } = run(text, [{ part: 'SW1', at: 0.4, for: 0.6 }], 1);
		assert.deepStrictEqual([kinds(report), causes, report.chip?.resets?.map(reset => reset.cause)], [[], ['power', 'brown-out'], ['brown-out']]);
		const reset = report.chip!.resets![0].at;
		assert.ok(Math.abs(reset - 0.400213) < 0.00002, `reset at ${reset}`);
		// Its light, lit 0.25 s after each start: from 0.3314 s to the reset, and again from 0.6327 + 0.25 = 0.8827 s, within the
		// motor's step of 1 ms; the chip had power for the whole run.
		const on = report.lights.D1.on ?? [];
		assert.deepStrictEqual([on.length, on[0], on[1]?.[1], report.chip?.powered], [2, [0.331398, reset], 1, undefined]);
		assert.ok(Math.abs(on[1][0] - 0.8827) < 0.002, `started again at ${on[1][0] - 0.25}`);
		// On its internal 8 MHz oscillator, 0xE2, it waits 6 and 14 cycles of it and 65 ms from each reset, 65.0025 ms, and lights
		// 250,000 cycles, 31.25 ms, after each start: from 0.0963 s, and again 0.4 + 0.1513 + 0.0650 + 0.0313 = 0.6476 s.
		const internal = run(text.replace('"clock": 1000000, "fuses": { "low": "0xFF"', '"clock": 8000000, "fuses": { "low": "0xE2"'), [{ part: 'SW1', at: 0.4, for: 0.6 }], 1);
		const lit = internal.report.lights.D1.on ?? [];
		assert.deepStrictEqual([kinds(internal.report), internal.causes, lit.length, lit[0]?.[0]], [[], ['power', 'brown-out'], 2, 0.096253]);
		assert.ok(Math.abs(lit[1][0] - 0.6476) < 0.002, `started again at ${lit[1][0] - 0.03125}`);
	});
});
