/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfBoardModel, BaseHalfBoardPinState, IBaseHalfBoardCircuit, solveBaseHalfBoardCircuit } from '../../common/basehalfBoardCircuit.js';
import { readBaseHalfBoardFirmware } from '../../common/basehalfBoardFirmware.js';
import { readBaseHalfBoardNetlist } from '../../common/basehalfBoardLogic.js';
import { BASEHALF_BOARD_RUN_NOT_MODELLED, IBaseHalfBoardChip, IBaseHalfBoardChipEvents, runBaseHalfBoard, startBaseHalfBoardRun } from '../../common/basehalfBoardRun.js';
import { COUNTER_NETLIST } from './basehalfBoardTestNetlists.js';

suite('BaseHalf boards: the circuit of a board that is run, and its report (D163)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const chip: BaseHalfBoardModel = { is: 'chip', chip: 'atmega328p', clock: 1000, firmware: undefined };
	const supply: BaseHalfBoardModel = { is: 'supply', volts: new Map([['VCC', 5], ['GND', 0]]) };

	/** A circuit from parts written as their model and the net of each pin. */
	function circuit(parts: Record<string, [BaseHalfBoardModel, Record<string, string>]>): IBaseHalfBoardCircuit {
		const nets = new Set<string>();
		return {
			parts: Object.entries(parts).map(([name, [model, pins]]) => {
				Object.values(pins).forEach(net => nets.add(net));
				return { name, model, nodes: new Map(Object.entries(pins)) };
			}),
			nets: [...nets]
		};
	}

	/** The board of the measured firmware: a light on PB5 through a resistor, a second on PD3, a button from PD2 to ground. */
	const board = (changes: Record<string, [BaseHalfBoardModel, Record<string, string>]> = {}) => circuit({
		J1: [supply, { VCC: '5V', GND: 'GND' }],
		U1: [chip, { VCC: '5V', GND: 'GND', PB5: 'LED', PD2: 'BUTTON', PD3: 'PRESSED', PB1: 'WAVE' }],
		R1: [{ is: 'resistor' }, { 1: 'LED', 2: 'LED_A' }],
		D1: [{ is: 'led' }, { A: 'LED_A', K: 'GND' }],
		R2: [{ is: 'resistor' }, { 1: 'PRESSED', 2: 'PRESSED_A' }],
		D2: [{ is: 'led' }, { A: 'PRESSED_A', K: 'GND' }],
		SW1: [{ is: 'button' }, { 1: 'BUTTON', 2: 'GND' }],
		...changes
	});

	const pins = (states: Record<string, BaseHalfBoardPinState>) => new Map(Object.entries(states));

	test('a supply and an output drive their nets, a resistor carries a level weakly, and a light is on between a high and a low', () => {
		const off = solveBaseHalfBoardCircuit(board(), pins({ PB5: 'low', PD3: 'low', PD2: 'pullup' }), new Set());
		assert.deepStrictEqual([off.level('5V'), off.level('GND'), off.level('LED'), off.level('LED_A'), off.level('BUTTON'), [...off.lit], off.findings], ['high', 'low', 'low', 'low', 'high', [], []]);
		const on = solveBaseHalfBoardCircuit(board(), pins({ PB5: 'high', PD3: 'low', PD2: 'pullup' }), new Set());
		// The light's anode is high through its resistor, and nothing is wrong with a net between a resistor and a light.
		assert.deepStrictEqual([on.level('LED'), [...on.lit], on.findings], ['high', ['D1'], []]);
		// A pressed button makes its two nets one: the pull-up gives way to the ground that drives.
		const pressed = solveBaseHalfBoardCircuit(board(), pins({ PB5: 'low', PD3: 'low', PD2: 'pullup' }), new Set(['SW1']));
		assert.strictEqual(pressed.level('BUTTON'), 'low');
	});

	test('what cannot be right is found: two drivers that differ, a light with no resistor, a net held both ways weakly', () => {
		const short = solveBaseHalfBoardCircuit(board({ U1: [chip, { VCC: '5V', GND: 'GND', PB5: 'GND' }] }), pins({ PB5: 'high' }), new Set());
		assert.deepStrictEqual(short.findings.map(finding => [finding.kind, finding.where, finding.message]),
			[['conflict', 'GND', 'J1.GND holds it low, and U1.PB5 holds it high: two drivers hold the net "GND" to different levels.']]);
		const bare = solveBaseHalfBoardCircuit(board({ D1: [{ is: 'led' }, { A: 'LED', K: 'GND' }] }), pins({ PB5: 'high' }), new Set());
		assert.deepStrictEqual([[...bare.lit], bare.findings.map(finding => [finding.kind, finding.where])], [['D1'], [['no resistor', 'D1']]]);
		// A light the wrong way round is never on, and that is no finding.
		const reversed = solveBaseHalfBoardCircuit(board({ D1: [{ is: 'led' }, { A: 'GND', K: 'LED_A' }] }), pins({ PB5: 'high' }), new Set());
		assert.deepStrictEqual([[...reversed.lit], reversed.findings], [[], []]);
		// A pull-up against a resistor to ground: which wins is a question of voltages.
		const divided = solveBaseHalfBoardCircuit(board({ R3: [{ is: 'resistor' }, { 1: 'BUTTON', 2: 'GND' }] }), pins({ PD2: 'pullup' }), new Set());
		assert.strictEqual(divided.level('BUTTON'), 'unknown');
		// An input with nothing on its net is at no level.
		assert.strictEqual(solveBaseHalfBoardCircuit(board(), pins({ PD2: 'input' }), new Set()).level('BUTTON'), 'none');
	});

	test('a regulator gives its output while its input is high and its ground low, and one may feed another', () => {
		const fed = circuit({
			J1: [{ is: 'supply', volts: new Map([['VBUS', 5], ['GND', 0]]) }, { VBUS: 'VBUS', GND: 'GND' }],
			U1: [{ is: 'regulator', volts: 3.3 }, { VIN: 'VBUS', GND: 'GND', VOUT: '3V3' }],
			U3: [{ is: 'regulator', volts: 1.8 }, { VIN: '3V3', GND: 'GND', VOUT: '1V8' }],
			U2: [chip, { VCC: '1V8', GND: 'GND' }]
		});
		const state = solveBaseHalfBoardCircuit(fed, new Map(), new Set());
		assert.deepStrictEqual([state.level('3V3'), state.level('1V8')], ['high', 'high']);
		const unfed = circuit({
			J1: [{ is: 'supply', volts: new Map([['GND', 0]]) }, { GND: 'GND' }],
			U1: [{ is: 'regulator', volts: 3.3 }, { VIN: 'VBUS', GND: 'GND', VOUT: '3V3' }]
		});
		assert.strictEqual(solveBaseHalfBoardCircuit(unfed, new Map(), new Set()).level('3V3'), 'none');
	});

	/** A microcontroller played by a script: at each cycle, what its pins do, what it reads, and what it sends. */
	function scripted(script: readonly { readonly at: number; readonly pins?: Record<string, BaseHalfBoardPinState>; readonly read?: string[]; readonly send?: string; readonly mirror?: [string, string] }[]) {
		const inputs = new Map<string, boolean>();
		const make = (_kind: string, _clock: number, _firmware: Uint8Array, events: IBaseHalfBoardChipEvents): IBaseHalfBoardChip => {
			const states = new Map<string, BaseHalfBoardPinState>([['PB5', 'input'], ['PD2', 'input'], ['PD3', 'input'], ['PB1', 'input']]);
			let next = 0;
			const played: IBaseHalfBoardChip & { cycles: number } = {
				cycles: 0,
				pins: [...states.keys()],
				pin: name => states.get(name) ?? 'input',
				setInput: (name, high) => inputs.set(name, high),
				run: until => {
					for (; next < script.length && script[next].at <= until; next++) {
						const step = script[next];
						played.cycles = step.at;
						if (step.pins) {
							Object.entries(step.pins).forEach(([name, state]) => states.set(name, state));
							events.pinsChanged();
						}
						if (step.read) {
							events.read(step.read);
						}
						if (step.mirror) {
							// As the measured firmware does: a second light shows whether the button's pin reads low.
							states.set(step.mirror[1], inputs.get(step.mirror[0]) ? 'low' : 'high');
							events.pinsChanged();
						}
						for (const letter of step.send ?? '') {
							events.serial('PD1', 9600, letter.charCodeAt(0));
						}
					}
					played.cycles = until;
				}
			};
			return played;
		};
		return make;
	}

	test('a run reports the lights by their spans, the nets by their rises, the text, and nothing found for a board that is right', () => {
		// The clock is 1000 cycles a second. The light blinks twice a second, the button's pin is read every tenth.
		const script = [
			{ at: 0, pins: { PB5: 'low', PD3: 'low', PD2: 'pullup', PB1: 'low' } as Record<string, BaseHalfBoardPinState>, send: 'hi\n' },
			...Array.from({ length: 20 }, (_, index) => ({ at: 100 * index + 50, read: ['PD2'], mirror: ['PD2', 'PD3'] as [string, string] })),
			...Array.from({ length: 8 }, (_, index) => ({ at: 250 * (index + 1), pins: { PB5: index % 2 === 0 ? 'high' : 'low' } as Record<string, BaseHalfBoardPinState> }))
		].sort((a, b) => a.at - b.at);
		const report = runBaseHalfBoard(board(), new Uint8Array(4), scripted(script), { for: 2, presses: [{ part: 'SW1', at: 0.5, for: 0.1 }] });
		assert.deepStrictEqual(report, {
			ok: true,
			ran: 2,
			chip: { part: 'U1', is: 'atmega328p', clock: 1000 },
			serial: [{ pin: 'U1.PD1', baud: 9600, text: 'hi\n' }],
			lights: {
				D1: { times: 4, on: [[0.25, 0.5], [0.75, 1], [1.25, 1.5], [1.75, 2]] },
				// The button is down from 0.5 to 0.6, and its pin is looked at every tenth from 0.05 on.
				D2: { times: 1, on: [[0.55, 0.65]] }
			},
			// A net that a pin drives and that never rose is said with no rise; a frequency and its duty are of the span from the
			// first rise to the last (D175).
			nets: { LED: { rises: 4, frequency: 2, duty: 0.5, from: 0.25, to: 1.75 }, PRESSED: { rises: 1 }, WAVE: { rises: 0 } },
			// The press changed the level of a net at its moment.
			presses: [{ part: 'SW1', at: 0.5, changed: true }],
			findings: [],
			notModelled: BASEHALF_BOARD_RUN_NOT_MODELLED
		});
		// The same run again says the same.
		assert.deepStrictEqual(runBaseHalfBoard(board(), new Uint8Array(4), scripted(script), { for: 2, presses: [{ part: 'SW1', at: 0.5, for: 0.1 }] }), report);
	});

	test('a run finds a pin wired to ground when it first goes high, an input read with nothing holding it, and a chip without its supply', () => {
		const blink = [{ at: 0, pins: { PB5: 'low' } as Record<string, BaseHalfBoardPinState> }, { at: 250, pins: { PB5: 'high' } as Record<string, BaseHalfBoardPinState> }];
		const short = runBaseHalfBoard(board({ U1: [chip, { VCC: '5V', GND: 'GND', PB5: 'GND' }] }), new Uint8Array(4), scripted(blink), { for: 1, presses: [] });
		assert.deepStrictEqual([short.ok, short.findings.map(finding => [finding.kind, finding.where, finding.at])], [false, [['conflict', 'GND', 0.25]]]);
		// No pull-up: the pin floats from the start, and is found when the firmware first reads it.
		const open = runBaseHalfBoard(board(), new Uint8Array(4), scripted([{ at: 0, pins: { PD2: 'input' } }, { at: 15, read: ['PD2'] }, { at: 30, read: ['PD2'] }]), { for: 1, presses: [] });
		assert.deepStrictEqual(open.findings.map(finding => [finding.kind, finding.where, finding.at, finding.message]),
			[['floating', 'U1.PD2', 0.015, 'The firmware reads U1.PD2, and nothing holds its net "BUTTON" to a level: no driver, no resistor to one, and no pull-up.']]);
		// A pin on a net that leads off the board, with no other part of the circuit on it, reads what comes there.
		assert.deepStrictEqual(runBaseHalfBoard(board({ U1: [chip, { VCC: '5V', GND: 'GND', PD2: 'HEADER' }] }), new Uint8Array(4), scripted([{ at: 0, pins: { PD2: 'input' } }, { at: 15, read: ['PD2'] }]), { for: 1, presses: [] }).findings, []);
		// A pin that is in no net is not connected, and reading it is nothing wrong.
		assert.deepStrictEqual(runBaseHalfBoard(board({ U1: [chip, { VCC: '5V', GND: 'GND' }] }), new Uint8Array(4), scripted([{ at: 0, pins: { PD2: 'input' } }, { at: 15, read: ['PD2'] }]), { for: 1, presses: [] }).findings, []);
		const dark = runBaseHalfBoard(board({ U1: [chip, { GND: 'GND', PB5: 'LED' }] }), new Uint8Array(4), scripted(blink), { for: 1, presses: [] });
		assert.deepStrictEqual([dark.ok, dark.ran, dark.findings.map(finding => [finding.kind, finding.where, finding.at]), dark.lights], [false, 0, [['no power', 'U1.VCC', 0]], { D1: { times: 0, on: [] }, D2: { times: 0, on: [] } }]);
	});

	test('a light that changes fast is given by how often and how much of the time', () => {
		// A wave of 100 in a second on the light's pin, on a fifth of the time: on at every tenth cycle, off two cycles later.
		const script = [{ at: 0, pins: { PB5: 'low' } as Record<string, BaseHalfBoardPinState> }, ...Array.from({ length: 100 }, (_, wave) => [
			{ at: 10 * wave, pins: { PB5: 'high' } as Record<string, BaseHalfBoardPinState> },
			{ at: 10 * wave + 2, pins: { PB5: 'low' } as Record<string, BaseHalfBoardPinState> }
		]).flat()];
		const fast = runBaseHalfBoard(board(), new Uint8Array(4), scripted(script), { for: 1, presses: [] });
		assert.deepStrictEqual(fast.lights.D1, { times: 100, frequency: 100, duty: 0.2, from: 0, to: 0.99 });
		assert.deepStrictEqual(fast.nets.LED, { rises: 100, frequency: 100, duty: 0.2, from: 0, to: 0.99 });
	});

	test('a frequency and its duty are of the span from the first rise to the last, which the report says as from and to (D175)', () => {
		// Three blinks of 20 cycles every 40 at the start of a run of 2 seconds, and nothing after.
		const script = [{ at: 0, pins: { PB5: 'low' } as Record<string, BaseHalfBoardPinState> }, ...[0, 1, 2].flatMap(blink => [
			{ at: 40 * blink + 1, pins: { PB5: 'high' } as Record<string, BaseHalfBoardPinState> },
			{ at: 40 * blink + 21, pins: { PB5: 'low' } as Record<string, BaseHalfBoardPinState> }
		])];
		const burst = runBaseHalfBoard(board(), new Uint8Array(4), scripted(script), { for: 2, presses: [] });
		// Over the whole run its duty would have been 0.03, beside the frequency of its three blinks.
		assert.deepStrictEqual(burst.nets.LED, { rises: 3, frequency: 25, duty: 0.5, from: 0.001, to: 0.081 });
		// Rises that are not evenly spaced have no frequency, and no span.
		const uneven = runBaseHalfBoard(board(), new Uint8Array(4), scripted([...script.slice(0, 5), { at: 200, pins: { PB5: 'high' } }, { at: 220, pins: { PB5: 'low' } }]), { for: 2, presses: [] });
		assert.deepStrictEqual(uneven.nets.LED, { rises: 3 });
	});

	test('a serial receiver that is on reads its pin: in no net, or on a net that nothing holds, it is floating (D175)', () => {
		/** A chip whose serial receiver is turned on at a cycle, as firmware turns it on, and whose pin reads or has its pull-up. */
		const receiving = (on: number, state: BaseHalfBoardPinState = 'input') => (_kind: string, _clock: number, _firmware: Uint8Array, events: IBaseHalfBoardChipEvents): IBaseHalfBoardChip => {
			const played: IBaseHalfBoardChip & { cycles: number } = {
				cycles: 0,
				pins: ['PD0', 'PB5'],
				pin: name => name === 'PD0' ? state : 'low',
				setInput: () => { },
				run: until => {
					if (played.cycles < on && until >= on) {
						played.cycles = on;
						events.pinsChanged();
					}
					played.cycles = until;
				},
				reading: () => played.cycles >= on ? ['PD0'] : []
			};
			return played;
		};
		const pinsOf = (rx: string | undefined) => ({ VCC: '5V', GND: 'GND', PB5: 'LED', ...rx !== undefined ? { PD0: rx } : {} });
		const found = (parts: Record<string, [BaseHalfBoardModel, Record<string, string>]>, on = 200, state: BaseHalfBoardPinState = 'input') =>
			runBaseHalfBoard(board(parts), new Uint8Array(4), receiving(on, state), { for: 1, presses: [] }).findings.map(finding => [finding.kind, finding.where, finding.at]);
		// In no net, named or not: nothing can drive it, and the receiver takes noise for bytes, from the moment it is on.
		assert.deepStrictEqual([found({ U1: [chip, pinsOf(undefined)] }), found({ U1: [chip, pinsOf('~U1.PD0')] })], [[['floating', 'U1.PD0', 0.2]], [['floating', 'U1.PD0', 0.2]]]);
		const message = runBaseHalfBoard(board({ U1: [chip, pinsOf(undefined)] }), new Uint8Array(4), receiving(200), { for: 1, presses: [] }).findings[0].message;
		assert.strictEqual(message, 'The serial receiver of "U1" is on and reads U1.PD0, which is in no net, and nothing holds it to a level: no driver, no resistor to one, and no pull-up, so the receiver takes noise for bytes. Turn on the pin\'s own pull-up before the receiver, give its net a resistor to the supply, or connect it to the part that sends to it.');
		// On a net the circuit holds and nothing holds to a level: a resistor of it leads nowhere.
		assert.deepStrictEqual(found({ U1: [chip, pinsOf('RX')], R3: [{ is: 'resistor' }, { 1: 'RX', 2: '~R3.2' }] }), [['floating', 'U1.PD0', 0.2]]);
		// Held by a resistor to the supply, by the pin's own pull-up, or leading off the board: nothing is wrong.
		assert.deepStrictEqual([
			found({ U1: [chip, pinsOf('RX')], R3: [{ is: 'resistor' }, { 1: 'RX', 2: '5V' }] }),
			found({ U1: [chip, pinsOf(undefined)] }, 200, 'pullup'),
			found({ U1: [chip, pinsOf('HEADER')] })
		], [[], [], []]);
		// A receiver that is never on reads nothing.
		assert.deepStrictEqual(found({ U1: [chip, pinsOf(undefined)] }, 5000), []);
	});

	/** The script of the measured firmware at 1000 cycles a second: the light blinks twice a second, the button's pin is read every tenth, and `hi` is sent at the start. */
	const blinking = () => [
		{ at: 0, pins: { PB5: 'low', PD3: 'low', PD2: 'pullup', PB1: 'low' } as Record<string, BaseHalfBoardPinState>, send: 'hi\n' },
		...Array.from({ length: 20 }, (_, index) => ({ at: 100 * index + 50, read: ['PD2'], mirror: ['PD2', 'PD3'] as [string, string] })),
		...Array.from({ length: 8 }, (_, index) => ({ at: 250 * (index + 1), pins: { PB5: index % 2 === 0 ? 'high' : 'low' } as Record<string, BaseHalfBoardPinState> }))
	].sort((a, b) => a.at - b.at);

	test('a runner is advanced to a time, pressed and let go between, and says what the lights, the nets, and the text are now', () => {
		const runner = startBaseHalfBoardRun(board(), new Uint8Array(4), scripted(blinking()));
		assert.deepStrictEqual([runner.chip, runner.powered, runner.lights, runner.buttons, runner.time], [{ part: 'U1', is: 'atmega328p', clock: 1000 }, true, ['D1', 'D2'], ['SW1'], 0]);
		// Before any time has passed the chip has not run: what it does at 0 comes with the first advance.
		assert.deepStrictEqual([runner.lit('D1'), runner.level('5V'), runner.level('LED'), runner.serial], [false, 'high', 'none', []]);

		runner.advance(0.2);
		assert.deepStrictEqual([runner.time, runner.lit('D1'), runner.litFor('D1'), runner.level('LED'), runner.level('BUTTON'), runner.serial], [0.2, false, 0, 'low', 'high', [{ pin: 'U1.PD1', baud: 9600, text: 'hi\n', sent: 3 }]]);
		runner.advance(0.4);
		// On since 0.25.
		assert.deepStrictEqual([runner.lit('D1'), Math.round(runner.litFor('D1') * 1000), runner.level('LED'), runner.level('LED_A')], [true, 150, 'high', 'high']);

		// The button goes down at 0.4: its net is low at once, and the second light follows when the firmware next looks, at 0.45.
		runner.press('SW1');
		assert.deepStrictEqual([runner.level('BUTTON'), runner.lit('D2')], ['low', false]);
		runner.advance(0.5);
		assert.deepStrictEqual([runner.lit('D2'), Math.round(runner.litFor('D2') * 1000), runner.lit('D1'), Math.round(runner.litFor('D1') * 1000)], [true, 50, false, 250]);
		assert.deepStrictEqual([runner.litTimes('D1'), runner.litTimes('D2'), runner.litTimes('R1')], [1, 1, 0]);
		runner.release('SW1');
		runner.advance(0.6);
		assert.deepStrictEqual([runner.level('BUTTON'), runner.lit('D2'), Math.round(runner.litFor('D2') * 1000)], ['high', false, 100]);

		// A time that is not later runs nothing, and a part that is no button is not pressed.
		runner.advance(0.3);
		runner.press('R1');
		runner.press('D1');
		assert.deepStrictEqual([runner.time, runner.level('LED'), runner.findings], [0.6, 'low', []]);

		// The report is of the run as far as it went, and ends it.
		const report = runner.report();
		assert.deepStrictEqual([report.ok, report.ran, report.lights, report.serial], [true, 0.6, { D1: { times: 1, on: [[0.25, 0.5]] }, D2: { times: 1, on: [[0.45, 0.55]] } }, [{ pin: 'U1.PD1', baud: 9600, text: 'hi\n' }]]);
		runner.advance(2);
		runner.press('SW1');
		assert.deepStrictEqual([runner.time, runner.level('BUTTON'), runner.report() === report], [0.6, 'high', true]);
	});

	test('a runner advanced in many pieces reports what a run in one piece reports', () => {
		const press = [{ part: 'SW1', at: 0.5, for: 0.1 }];
		const whole = runBaseHalfBoard(board(), new Uint8Array(4), scripted(blinking()), { for: 2, presses: press });
		const runner = startBaseHalfBoardRun(board(), new Uint8Array(4), scripted(blinking()));
		// A piece every 7 thousandths, as a window that follows real time advances it, with the press at its two moments.
		for (let piece = 1; piece * 0.007 < 2; piece++) {
			const to = piece * 0.007;
			for (const [moment, down] of [[0.5, true], [0.6, false]] as const) {
				if (runner.time < moment && to >= moment) {
					runner.advance(moment);
					if (down) {
						runner.press('SW1');
					} else {
						runner.release('SW1');
					}
				}
			}
			runner.advance(to);
		}
		runner.advance(2);
		assert.deepStrictEqual({ ...runner.report(), presses: whole.presses }, whole);
	});

	test('a runner says what it found as it finds it, each with the pins it is at, and a chip without power runs nothing', () => {
		const blink = [{ at: 0, pins: { PB5: 'low' } as Record<string, BaseHalfBoardPinState> }, { at: 250, pins: { PB5: 'high' } as Record<string, BaseHalfBoardPinState> }, { at: 300, pins: { PD2: 'input' } as Record<string, BaseHalfBoardPinState> }, { at: 315, read: ['PD2'] }];
		const short = startBaseHalfBoardRun(board({ U1: [chip, { VCC: '5V', GND: 'GND', PB5: 'GND', PD2: 'BUTTON' }] }), new Uint8Array(4), scripted(blink));
		short.advance(0.2);
		assert.strictEqual(short.findings.length, 0);
		short.advance(0.26);
		// The pins that hold the net two ways: the supply's and the chip's.
		assert.deepStrictEqual(short.findings.map(finding => [finding.kind, finding.where, finding.at, finding.pins]), [['conflict', 'GND', 0.25, ['J1.GND', 'U1.PB5']]]);
		short.advance(0.4);
		assert.deepStrictEqual(short.findings.map(finding => [finding.kind, finding.where, finding.at, finding.pins]), [['conflict', 'GND', 0.25, ['J1.GND', 'U1.PB5']], ['floating', 'U1.PD2', 0.315, ['U1.PD2']]]);
		// The report says the same without the pins, as the command prints it.
		assert.deepStrictEqual(short.report().findings.map(finding => Object.keys(finding)), [['kind', 'where', 'at', 'message'], ['kind', 'where', 'at', 'message']]);

		const bare = startBaseHalfBoardRun(board({ D1: [{ is: 'led' }, { A: 'LED', K: 'GND' }] }), new Uint8Array(4), scripted(blink));
		bare.advance(0.3);
		assert.deepStrictEqual(bare.findings.map(finding => [finding.kind, finding.where, finding.pins]), [['no resistor', 'D1', []]]);

		const dark = startBaseHalfBoardRun(board({ U1: [chip, { GND: 'GND', PB5: 'LED' }] }), new Uint8Array(4), scripted(blink));
		dark.advance(1);
		dark.press('SW1');
		assert.deepStrictEqual([dark.powered, dark.time, dark.lit('D1'), dark.litFor('D1'), dark.level('BUTTON'), dark.findings.map(finding => [finding.kind, finding.where, finding.at, finding.pins])],
			[false, 0, false, 0, 'none', [['no power', 'U1.VCC', 0, ['U1.VCC']]]]);
		assert.deepStrictEqual([dark.report().ok, dark.report().ran], [false, 0]);
	});

	test('a runner that keeps only so much of the text keeps the newest, and counts all that was sent', () => {
		const sends = Array.from({ length: 30 }, (_, index) => ({ at: 10 * index, send: `${String(index).padStart(2, '0')};` }));
		const runner = startBaseHalfBoardRun(board(), new Uint8Array(4), scripted(sends), { serialMost: 12 });
		runner.advance(0.035);
		assert.deepStrictEqual(runner.serial, [{ pin: 'U1.PD1', baud: 9600, text: '00;01;02;03;', sent: 12 }]);
		runner.advance(0.3);
		assert.deepStrictEqual(runner.serial, [{ pin: 'U1.PD1', baud: 9600, text: '26;27;28;29;', sent: 90 }]);
		// The report says how many it sent where it kept only the newest of them (D185).
		assert.deepStrictEqual(runner.report().serial, [{ pin: 'U1.PD1', baud: 9600, text: '26;27;28;29;', sent: 90 }]);
	});

	test('a firmware file is read by its records, and one that was cut or changed is refused in words', () => {
		// Two records of data and the last one: 0c 94 at 0, and 2 bytes at 0x10.
		const hex = ':020000000C945E\n:02001000AABB89\n:00000001FF\n';
		const read = readBaseHalfBoardFirmware(hex);
		assert.deepStrictEqual([read.bytes?.length, read.bytes?.[0], read.bytes?.[1], read.bytes?.[2], read.bytes?.[0x10], read.bytes?.[0x11]], [0x12, 0x0c, 0x94, 0xff, 0xaa, 0xbb]);
		assert.strictEqual(readBaseHalfBoardFirmware(':020000000C945F\n:00000001FF\n').problem, 'is cut or changed: the sum of the record on line 1 is wrong');
		assert.strictEqual(readBaseHalfBoardFirmware(':020000000C945E\n').problem, 'is cut: it has no last record');
		assert.strictEqual(readBaseHalfBoardFirmware('hello').problem, 'is no Intel HEX file: line 1 is not a record');
		assert.strictEqual(readBaseHalfBoardFirmware(':00000001FF\n').problem, 'holds no program');
		// A record that moves the base: the bytes land 0x10000 further on.
		const far = readBaseHalfBoardFirmware(':020000040001F9\n:0100000042BD\n:00000001FF\n');
		assert.deepStrictEqual([far.bytes?.length, far.bytes?.[0x10000]], [0x10001, 0x42]);
	});

	test('a runner says at any moment which outputs of logic are not known, since when, and why, in the sentence its report ends with', () => {
		// A clock of 1 kHz and the counter of four bits, with no microcontroller: its reset is held low by a resistor, and high while the button is down.
		const logic = (changes: Record<string, [BaseHalfBoardModel, Record<string, string>]> = {}) => circuit({
			J1: [{ is: 'supply', volts: new Map([['V', 3.3], ['G', 0]]) }, { V: '3V3', G: 'GND' }],
			X1: [{ is: 'clock', hertz: 1000 }, { VCC: '3V3', GND: 'GND', OUT: 'CLK' }],
			U1: [{ is: 'logic', netlist: 'counter.json', top: undefined }, { VCC: '3V3', GND: 'GND', clk: 'CLK', rst: 'RST', en: '3V3', count_3: 'HIGH', full: 'FULL' }],
			R1: [{ is: 'resistor' }, { 1: 'RST', 2: 'GND' }],
			SW1: [{ is: 'button' }, { 1: '3V3', 2: 'RST' }],
			...changes
		});
		const netlists = new Map([['U1', readBaseHalfBoardNetlist(COUNTER_NETLIST).netlist!]]);
		const start = (changes?: Parameters<typeof logic>[0]) => startBaseHalfBoardRun(logic(changes), undefined, () => assert.fail('the board has no chip'), { netlists });
		const registers = 'The registers "count[0]" (counter.v:3), "count[1]" (counter.v:3), "count[2]" (counter.v:3), and 1 more hold no known value: they were never reset or written with a known value.';

		// Before its reset nothing of the counter is known, from the start: no finding, and said when it is asked for.
		const runner = start();
		const before = [{ part: 'U1', outputs: [{ pin: 'count_3', since: 0 }, { pin: 'full', since: 0 }], why: registers }];
		assert.deepStrictEqual([runner.unknown, runner.findings], [before, []]);
		runner.advance(0.7);
		assert.deepStrictEqual([runner.unknown, runner.findings], [before, []]);
		// A run that ends here reports each of them as a finding, in the same sentence.
		const ended = start();
		ended.advance(0.7);
		assert.deepStrictEqual(ended.report().findings.map(finding => [finding.kind, finding.where, finding.at, finding.message]), [
			['unknown', 'U1.count_3', 0, `U1.count_3 is not known from the start to the end of the run. ${registers}`],
			['unknown', 'U1.full', 0, `U1.full is not known from the start to the end of the run. ${registers}`]
		]);
		// The reset is pressed: at the next edge of the clock everything is known, and nothing is said any more.
		runner.press('SW1');
		runner.advance(0.701);
		assert.deepStrictEqual(runner.unknown, []);
		runner.release('SW1');
		runner.advance(1);
		assert.deepStrictEqual([runner.unknown, runner.report().findings], [[], []]);

		// Without the resistor the reset's net is held by nothing once the button is let go: the count is lost again, at the edge
		// from which its highest bit can no longer be known, and the cause is the input.
		const lost = start({ R1: [{ is: 'resistor' }, { 1: 'SPARE', 2: 'GND' }] });
		lost.advance(0.01);
		lost.press('SW1');
		lost.advance(0.0123);
		assert.deepStrictEqual(lost.unknown, []);
		lost.release('SW1');
		lost.advance(0.02);
		const input = 'Of the logic\'s inputs, "rst" (the net "RST") is not known: nothing holds its net to a level.';
		assert.deepStrictEqual(lost.unknown, [{ part: 'U1', outputs: [{ pin: 'count_3', since: 0.0155 }, { pin: 'full', since: 0.0155 }], why: input }]);
		assert.deepStrictEqual(lost.report().findings.map(finding => [finding.where, finding.at, finding.message]), [
			['U1.count_3', 0.0155, `U1.count_3 is not known from 0.0155 s to the end of the run. ${input}`],
			['U1.full', 0.0155, `U1.full is not known from 0.0155 s to the end of the run. ${input}`]
		]);
		// A board without logic has nothing of the kind.
		assert.deepStrictEqual(startBaseHalfBoardRun(board(), new Uint8Array(4), scripted([])).unknown, []);
	});
});
