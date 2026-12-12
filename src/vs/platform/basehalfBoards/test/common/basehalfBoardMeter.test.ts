/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfBoardPinState, solveBaseHalfBoardCircuit } from '../../common/basehalfBoardCircuit.js';
import { BaseHalfBoardCurrents } from '../../common/basehalfBoardCurrents.js';
import { circuitOf } from './basehalfBoardTestPlayed.js';

/**
 * The meter of a run reads what each part carried exactly (docs/specs/
 * board-running.md, "Capacitors and windings in one state", D248): a
 * winding's current under a wave, which moves within each state, is added
 * up by the state's own exponential, not at its value at the start of each
 * stretch. Held against the closed form of a winding under a wave, worked
 * by hand.
 */
suite('BaseHalf boards: the meter reads what each part carried exactly (D248)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	/** A held motor of the defaults, 6 ohms and 3 mH, on a bridge's two switches of 0.18 ohm from 6 V. */
	const circuit = circuitOf({
		J1: [{ is: 'supply', volts: new Map([['V', 6], ['GND', 0]]) }, { V: '6V', GND: 'GND' }],
		U2: [{ is: 'bridge' }, { IN1: 'IN1', IN2: 'IN2', OUT1: 'A', OUT2: 'B', VM: '6V', GND: 'GND' }],
		M1: [{ is: 'motor' }, { 1: 'A', 2: 'B' }]
	});
	const outputs = (one: BaseHalfBoardPinState, two: BaseHalfBoardPinState) => new Map([['U2', new Map<string, BaseHalfBoardPinState>([['OUT1', one], ['OUT2', two]])]]);
	const drive = outputs('high', 'low'), brake = outputs('low', 'low'), coast = outputs('input', 'input');
	const solved = new Map([drive, brake, coast].map(others => [others, solveBaseHalfBoardCircuit(circuit, new Map(), new Set(), others)]));

	/**
	 * A wave of `duty` at `hertz` between driving the motor and `off`, the
	 * run's moments at its edges and at each millisecond, as a run's steps
	 * are; its motor turning against it by `turning` volts. The meter is
	 * asked from the start of its 50th period to the end of its 150th, and
	 * also at the times `asked` gives; what it read, and what the winding and
	 * the supply carried over the same span by their own charges (D206).
	 */
	const waved = (hertz: number, duty: number, off: typeof brake, turning = 0, asked: readonly number[] = []) => {
		const currents = new BaseHalfBoardCurrents(circuit, circuit.electrical!, { chip: undefined, quiet: new Set() });
		const period = 1 / hertz, from = 50 * period, to = 150 * period;
		const variables = new Map([['M1', turning]]);
		const moments: { at: number; others?: typeof brake; ask?: boolean }[] = [];
		for (let k = 0; k * period < to + 1e-12; k++) {
			moments.push({ at: k * period, others: drive }, { at: (k + duty) * period, others: off });
		}
		for (let m = 0; m * 1e-3 < to; m++) {
			moments.push({ at: m * 1e-3 });
		}
		moments.push({ at: from, ask: true }, { at: to, ask: true }, ...asked.map(at => ({ at, ask: true })));
		moments.sort((one, other) => one.at - other.at || (one.ask ? 1 : 0) - (other.ask ? 1 : 0));
		let others = drive;
		let start: { time: number; charge: number; supply: number; own: number; supplied: number } | undefined;
		let end: typeof start;
		for (const moment of moments) {
			if (moment.at > to + 1e-12) {
				break;
			}
			if (moment.ask) {
				if (moment.at < from - 1e-12) {
					continue;
				}
				const carried = currents.carriedTo(moment.at)!;
				const charges = currents.chargesOf('M1', moment.at);
				const now = { time: carried.time, charge: carried.charge.get('M1') ?? 0, supply: carried.charge.get('J1') ?? 0, own: charges.own!, supplied: charges.supplies[0] };
				start ??= now;
				end = now;
				continue;
			}
			others = moment.others ?? others;
			currents.enter(moment.at, undefined, others, new Set(), solved.get(others)!, variables);
		}
		const time = end!.time - start!.time;
		// The meter reads the size of what the part carried, with its sign, over the span (D248).
		return {
			meter: Math.abs(end!.charge - start!.charge) / time, supply: (end!.supply - start!.supply) / time,
			own: (end!.own - start!.own) / time, supplied: (end!.supplied - start!.supplied) / time, charge: end!.charge - start!.charge, time
		};
	};
	/** 490.196 Hz and 976.5625 Hz, an ATmega328P's analogWrite at 16 MHz: Timer1's 16 MHz / 64 / 510 and Timer0's 16 MHz / 64 / 256. */
	const timer1 = 16e6 / 64 / 510, timer0 = 16e6 / 64 / 256;

	test('a held motor under a wave at 490 Hz and at 980 Hz reads its duty times 6 V over 6.36 ohms, the closed form, within a nanoampere, and with its turning of 2 V, 4.5 V less 2 V over 6.36 ohms, or at a quarter, where it gives back, the size of 1.5 V less 2 V over 6.36 ohms (criterion 178)', () => {
		const read: string[] = [];
		for (const hertz of [timer1, timer0]) {
			for (const duty of [0.25, 0.5, 0.75]) {
				// Over whole periods a winding's current ends where it began, so L di/dt adds to nothing: its mean is the mean
				// voltage over the resistance of its way, the motor's 6 ohms and the bridge's two switches of 0.18 ohm.
				const { meter, own, supply, supplied } = waved(hertz, duty, brake);
				const byHand = duty * 6 / 6.36;
				assert.ok(Math.abs(meter - byHand) < 1e-9 && Math.abs(own - byHand) < 1e-9, `${meter} A and ${own} A against ${byHand} A at ${hertz} Hz and ${duty}`);
				// The supply gives the winding's current while the bridge drives it, and its meter reads what it gave.
				assert.ok(Math.abs(supply - supplied) < 1e-9, `${supply} A against ${supplied} A`);
				read.push(meter.toFixed(6));
			}
		}
		assert.deepStrictEqual(read, ['0.235849', '0.471698', '0.707547', '0.235849', '0.471698', '0.707547']);
		const turning = waved(timer0, 0.75, brake, 2);
		assert.ok(Math.abs(turning.meter - (4.5 - 2) / 6.36) < 1e-9, `${turning.meter} A`);
		// At a quarter on, against its turning of 2 V, it gives back while braked: its current turns within each period, and
		// its mean is (1.5 - 2) / 6.36 = -0.0786 A, which the meter reads as its size, as a meter in its way does.
		const back = waved(timer1, 0.25, brake, 2);
		assert.ok(Math.abs(back.meter - 0.5 / 6.36) < 1e-9 && Math.abs(Math.abs(back.own) - 0.5 / 6.36) < 1e-9, `${back.meter} A and ${back.own} A`);
	});

	test('the meter asked every 0.7 ms reads what it reads asked at the ends of the span, and asked every 0.1 ms the same of a motor whose current turns (criterion 179)', () => {
		const every = (step: number) => Array.from({ length: Math.ceil(0.21 / step) }, (_, k) => 50 / timer1 + step * (k + 1)).filter(at => at < 150 / timer1);
		const once = waved(timer1, 0.5, brake);
		const often = waved(timer1, 0.5, brake, 0, every(0.0007));
		assert.ok(Math.abs(often.charge - once.charge) < 1e-12 && often.time === once.time, `${often.charge} A s against ${once.charge} A s`);
		const back = waved(timer1, 0.25, brake, 2), backOften = waved(timer1, 0.25, brake, 2, every(0.0001));
		assert.ok(Math.abs(backOften.charge - back.charge) < 1e-12 && Math.abs(backOften.meter - 0.5 / 6.36) < 1e-9, `${backOften.charge} A s against ${back.charge} A s`);
	});

	test('a motor that coasts on its bridge\'s diodes between the pulses reads the charge its winding carried, and its supply what it gave less what came back (criterion 180)', () => {
		for (const duty of [0.25, 0.75]) {
			const { meter, own, supply, supplied } = waved(timer1, duty, coast);
			assert.ok(Math.abs(meter - own) < 1e-9, `${meter} A against ${own} A`);
			assert.ok(Math.abs(supply - supplied) < 1e-9, `${supply} A against ${supplied} A`);
		}
	});
});
