/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfBoardModel, BaseHalfBoardPinState, IBaseHalfBoardCircuit, solveBaseHalfBoardCircuit } from '../../common/basehalfBoardCircuit.js';
import { readBaseHalfBoardFirmware } from '../../common/basehalfBoardFirmware.js';
import { BASEHALF_BOARD_RUN_NOT_MODELLED, IBaseHalfBoardChip, IBaseHalfBoardChipEvents, runBaseHalfBoard } from '../../common/basehalfBoardRun.js';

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
			nets: { LED: { rises: 4, frequency: 2, duty: 0.5 }, PRESSED: { rises: 1 } },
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
		assert.deepStrictEqual([dark.ok, dark.ran, dark.findings.map(finding => [finding.kind, finding.where, finding.at]), dark.lights], [false, 0, [['no power', 'U1.VCC', undefined]], { D1: { times: 0, on: [] }, D2: { times: 0, on: [] } }]);
	});

	test('a light that changes fast is given by how often and how much of the time', () => {
		// A wave of 100 in a second on the light's pin, on a fifth of the time: on at every tenth cycle, off two cycles later.
		const script = [{ at: 0, pins: { PB5: 'low' } as Record<string, BaseHalfBoardPinState> }, ...Array.from({ length: 100 }, (_, wave) => [
			{ at: 10 * wave, pins: { PB5: 'high' } as Record<string, BaseHalfBoardPinState> },
			{ at: 10 * wave + 2, pins: { PB5: 'low' } as Record<string, BaseHalfBoardPinState> }
		]).flat()];
		const fast = runBaseHalfBoard(board(), new Uint8Array(4), scripted(script), { for: 1, presses: [] });
		assert.deepStrictEqual(fast.lights.D1, { times: 100, frequency: 100, duty: 0.2 });
		assert.deepStrictEqual(fast.nets.LED, { rises: 100, frequency: 100, duty: 0.2 });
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
});
