/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from '../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfBoardRunReport } from '../../common/basehalfBoardRun.js';
import { runBaseHalfBoardCommand } from '../../node/basehalfBoardCommand.js';
import { FIGURES_FIRMWARE } from './basehalfBoardFiguresFirmware.js';

/**
 * The figures of the chip that a run models as its data sheet has them
 * (docs/specs/board-running.md, D195), each by the smallest firmware that
 * shows it: a timer's output at TOP in both compare modes, a bridge that a
 * wave of 7.8 kHz drives and that coasts in each gap, a pin whose digital
 * input DIDR0 switches off, and the ADC's three references.
 */
suite('BaseHalf boards: the chip\'s timers, its digital inputs, and its references, as the data sheet has them (D195)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let folder: string;

	/**
	 * An ATmega328P at 16 MHz on 5 V: PC0 and PC2 on a divider of two 10k at
	 * 2.5 V, between the levels; PC1 on one of 89k and 11k at 0.55 V; the
	 * outputs of timer 0 on a header; a bridge whose IN1 is OC2A and IN2 PB4,
	 * and its motor, on 6 V. Where `aref`, AREF is at 2.2 V by a divider of
	 * 2.8k and 2.2k, and PD2 is held low, by which the firmware reads against
	 * it; else AREF is open.
	 */
	const board = (aref: boolean) => JSON.stringify({
		board: 1,
		outline: { rect: [80, 50] },
		parts: [
			{ name: 'J1', footprint: 'pinrow3', at: [-32, 0], rotate: 90, pins: { VM: 1, VCC: 2, GND: 3 }, model: { is: 'supply', volts: { VM: 6, VCC: 5, GND: 0 } } },
			{
				name: 'U1', footprint: 'dip28', at: [-6, 0], value: 'ATmega328P',
				pins: { PD0: 2, PD1: 3, PD2: 4, VCC: 7, GND: 8, PD5: 11, PD6: 12, PB1: 15, PB2: 16, PB3: 17, PB4: 18, AVCC: 20, AREF: 21, PC0: 23, PC1: 24, PC2: 25 },
				model: { is: 'atmega328p', clock: 16000000, firmware: 'figures.hex' }
			},
			{ name: 'R1', footprint: '0603', at: [12, -14], value: '10k', model: 'resistor' },
			{ name: 'R2', footprint: '0603', at: [16, -14], value: '10k', model: 'resistor' },
			{ name: 'R3', footprint: '0603', at: [12, -18], value: '89k', model: 'resistor' },
			{ name: 'R4', footprint: '0603', at: [16, -18], value: '11k', model: 'resistor' },
			{ name: 'R7', footprint: '0603', at: [12, -26], value: '10k', model: 'resistor' },
			{ name: 'U2', footprint: 'pinrow6', at: [16, 10], value: 'DRV8833 carrier', pins: { IN1: 1, IN2: 2, OUT1: 3, OUT2: 4, VM: 5, GND: 6 }, model: 'bridge' },
			{ name: 'M1', footprint: 'pinrow2', at: [28, 10], value: 'motor', model: 'motor' },
			{ name: 'J2', footprint: 'pinrow3', at: [28, -6], value: 'serial and waves', pins: { TX: 1, HIGH: 2, LOW: 3 } },
			{ name: 'J3', footprint: 'pinrow2', at: [28, -16], value: 'waves at BOTTOM', pins: { SPIKE: 1, NOTCH: 2 } },
			...aref ? [{ name: 'R5', footprint: '0603', at: [12, -22], value: '2.8k', model: 'resistor' }, { name: 'R6', footprint: '0603', at: [16, -22], value: '2.2k', model: 'resistor' }] : []
		],
		nets: [
			{ name: 'VM', pins: ['J1.VM', 'U2.VM'], width: 0.5 },
			{ name: '5V', pins: ['J1.VCC', 'U1.VCC', 'U1.AVCC', 'R1.1', 'R3.1', 'R7.1', ...aref ? ['R5.1'] : []] },
			{ name: 'GND', pins: ['J1.GND', 'U1.GND', 'U2.GND', 'R2.2', 'R4.2', ...aref ? ['U1.PD2', 'R6.2'] : []], width: 0.5 },
			{ name: 'MID', pins: ['R1.2', 'R2.1', 'U1.PC0', 'U1.PC2'] },
			{ name: 'LOW', pins: ['R3.2', 'R4.1', 'U1.PC1'] },
			{ name: 'RX', pins: ['R7.2', 'U1.PD0'] },
			{ name: 'IN1', pins: ['U1.PB3', 'U2.IN1'] },
			{ name: 'IN2', pins: ['U1.PB4', 'U2.IN2'] },
			{ name: 'MA', pins: ['U2.OUT1', 'M1.1'], width: 0.5 },
			{ name: 'MB', pins: ['U2.OUT2', 'M1.2'], width: 0.5 },
			{ name: 'TX', pins: ['U1.PD1', 'J2.TX'] },
			{ name: 'HIGH', pins: ['U1.PD6', 'J2.HIGH'] },
			{ name: 'LOWWAVE', pins: ['U1.PD5', 'J2.LOW'] },
			{ name: 'SPIKE', pins: ['U1.PB1', 'J3.SPIKE'] },
			{ name: 'NOTCH', pins: ['U1.PB2', 'J3.NOTCH'] },
			...aref ? [{ name: 'AREF', pins: ['R5.2', 'R6.1', 'U1.AREF'] }] : []
		]
	});

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-board-figures-'));
		await fs.writeFile(join(folder, 'figures.hex'), FIGURES_FIRMWARE);
		await fs.writeFile(join(folder, 'open.board.json'), board(false));
		await fs.writeFile(join(folder, 'aref.board.json'), board(true));
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	const run = async (file: string) => {
		const result = await runBaseHalfBoardCommand(JSON.stringify({ run: file, for: 1.5 }), folder);
		return result.output as IBaseHalfBoardRunReport;
	};

	test('a timer\'s output in fast PWM whose compare is at TOP is constant, high not inverted and low inverted; at BOTTOM a spike a count long', async () => {
		const report = await run('open.board.json');
		// "Setting the OCR equal to TOP will result in a constant high or low output": the output not inverted rises once, as the
		// firmware sets its mode, and the inverted one never.
		assert.deepStrictEqual([report.nets['HIGH'], report.nets['LOWWAVE']], [{ rises: 1 }, { rises: 0 }]);
		// "If the OCR is set equal to BOTTOM, the output will be a narrow spike for each MAX+1 timer clock cycle": timer 1 at 16 MHz
		// over 256 counts, every 16 µs, high a count not inverted, and low a count inverted. A count is a cycle of 62.5 ns here; an
		// edge of the run falls between two instructions of the chip, some cycles late, and the report's times are to a microsecond:
		// each spike is within a microsecond, and the spikes 16 µs apart within one.
		const watched = (await runBaseHalfBoardCommand(JSON.stringify({ run: 'open.board.json', for: 0.01, watch: ['SPIKE', 'NOTCH'] }), folder)).output as { watched: Record<string, { at: readonly (readonly [number, string])[] }> };
		for (const [net, spiking] of [['SPIKE', 'high'], ['NOTCH', 'low']] as const) {
			const edges = watched.watched[net].at.filter(([, level]) => level !== 'none').slice(2);
			const starts = edges.filter(([, level]) => level === spiking).map(([at]) => at);
			const widths = starts.slice(0, -1).map(at => edges.find(([when, level]) => level !== spiking && when >= at)![0] - at);
			const periods = starts.slice(1).map((at, index) => at - starts[index]);
			assert.ok(starts.length > 20 && periods.every(period => Math.abs(period - 16e-6) <= 1.01e-6) && widths.every(width => width <= 1.01e-6), JSON.stringify([net, periods, widths]));
		}
	});

	test('a bridge driven at 90% by a wave of 7.8 kHz coasts in each gap on its diodes, and turns its motor at its speed by hand', async () => {
		const report = await run('open.board.json');
		// 16 MHz over 8 over 256: 7812.5 Hz.
		const wave = report.nets['IN1'] as { frequency: number; duty: number };
		assert.ok(Math.abs(wave.frequency - 7812.5) <= 1, JSON.stringify(wave));
		// In each gap of 12.8 µs the bridge's outputs let go, and the winding's current, 0.1 A at the motor's friction, goes on
		// through the bridge's diodes against its 6 V and their 1.6 V: it falls by some 0.05 A, far from 0, so the motor has
		// -7.6 V across it in the gap. At the wave's duty d of 0.898, 6 V less the bridge's 0.036 V in each pulse: 0.898 x 5.964 -
		// 0.102 x 7.6 = 4.58 V, less its winding's 6 ohms at 0.1 A, 3.98 V of turning, at its 0.027 V a turn a minute
		// (5.4 V at 200 rpm): 147 rpm. Were the current gone at each gap, its pulses alone would turn it.
		const motor = report.actuators!['M1'] as { steady: { rpm: number; amps: number } };
		const byHand = (wave.duty * (6 - 0.36 * 0.1) - (1 - wave.duty) * 7.6 - 6 * 0.1) / (5.4 / 200);
		assert.ok(Math.abs(motor.steady.rpm - byHand) <= 0.02 * byHand && Math.abs(motor.steady.amps - 0.1) <= 0.002, JSON.stringify([motor, byHand]));
	});

	test('a pin whose digital input DIDR0 switches off reads 0 through its port and is no finding; one that is not switched off is not known between the levels', async () => {
		const report = await run('open.board.json');
		// PC0 and PC2 are both at 2.5 V, between the 1.5 V up to which a pin reads low and the 3 V from which it reads high.
		assert.match(report.serial![0].text, /^pin 0\r\nread 0\r\n/);
		assert.deepStrictEqual(report.findings.map(finding => [finding.kind, finding.where]), [['unknown', 'U1.PC2']]);
	});

	test('the ADC reads against AVCC, the 1.1 V inside, or AREF as the circuit holds it, as ADMUX\'s REFS bits choose', async () => {
		// 0.55 V of 5 V is 112.6 of 1024, and of 1.1 V 512.
		const open = await run('open.board.json');
		assert.deepStrictEqual(open.serial![0].text, 'pin 0\r\nread 0\r\navcc 112\r\ninternal 512\r\n');
		assert.deepStrictEqual(open.analog?.['U1.PC1'], { volts: 0.55, against: 1.1, times: 2, reads: 512 });
		// AREF at 5 x 2.2 / 5 = 2.2 V by its divider: 0.55 V of it is 256.
		const aref = await run('aref.board.json');
		assert.deepStrictEqual(aref.serial![0].text, 'pin 0\r\nread 0\r\naref 256\r\n');
		assert.deepStrictEqual(aref.analog?.['U1.PC1'], { volts: 0.55, against: 2.2, times: 1, reads: 256 });
	});
});
