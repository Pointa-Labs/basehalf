/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from '../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfWorldRunReport } from '../../../basehalfBoards/common/basehalfWorldRun.js';
import { rp2040BoardUf2 } from '../../../basehalfBoards/test/node/basehalfBoardRp2040Firmware.js';
import { runBaseHalfWorldCommand } from '../../node/basehalfWorldCommand.js';

/**
 * A world whose board drives a DC motor through a bridge from an RP2040
 * (docs/specs/board-running.md, "The RP2040", criterion 120): the firmware of
 * the board's tests, which the Arduino command line built for the generic
 * board of the Arduino core for the RP2040, drives the bridge's IN1 from a
 * slice of its PWM at 20 kHz and a duty of 0.75, and holds IN2 low, and the
 * motor turns the world's wheel.
 */
suite('BaseHalf worlds: an RP2040 turns a motor through a bridge (D208)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(240000);

	let folder: string;

	/**
	 * The board: a supply of 6 V for the motor and 3.3 V for the chip, an
	 * RP2040 at its 12 MHz crystal with its core regulator's output on its DVDD
	 * and a flash of 2 MB on its QSPI pins, a bridge whose IN1 is GPIO20 and IN2
	 * GPIO21, and the motor's connector; the nets of the motor's current are 0.5
	 * mm wide.
	 */
	const board = JSON.stringify({
		board: 1,
		outline: { rect: [60, 40] },
		parts: [
			{ name: 'J1', footprint: 'pinrow3', at: [-25, 0], rotate: 90, value: 'supply 6 V and 3.3 V', pins: { VM: 1, VCC: 2, GND: 3 }, model: { is: 'supply', volts: { VM: 6, VCC: 3.3, GND: 0 } } },
			{
				name: 'U1', footprint: 'qfn56_p0.4mm_w7.95mm_pw0.2mm_thermalpad3.2mmx3.2mm', at: [0, 0], value: 'RP2040',
				pins: {
					IOVDD: [1, 10, 22, 33, 42, 49], DVDD: [23, 50], VREG_VIN: 44, VREG_VOUT: 45, USB_VDD: 48, ADC_AVDD: 43, GND: 'thermalpad',
					QSPI_SD3: 51, QSPI_SCLK: 52, QSPI_SD0: 53, QSPI_SD2: 54, QSPI_SD1: 55, QSPI_CSn: 56, GPIO20: 31, GPIO21: 32
				},
				model: { is: 'rp2040', clock: 12000000, firmware: 'rp2040_board.ino.uf2' }
			},
			{ name: 'U2', footprint: 'soic8', at: [14, 0], value: 'W25Q16JV', pins: { CS: 1, IO1: 2, IO2: 3, GND: 4, IO0: 5, CLK: 6, IO3: 7, VCC: 8 }, model: { is: 'flash', bytes: 2097152 } },
			{ name: 'U3', footprint: 'pinrow6', at: [14, 12], value: 'DRV8833 carrier', pins: { IN1: 1, IN2: 2, OUT1: 3, OUT2: 4, VM: 5, GND: 6 }, model: 'bridge' },
			{ name: 'M1', footprint: 'pinrow2', at: [24, 12], value: 'wheel motor', model: 'motor' }
		],
		nets: [
			{ name: 'VM', pins: ['J1.VM', 'U3.VM'], width: 0.5 },
			{ name: '3V3', pins: ['J1.VCC', 'U1.IOVDD', 'U1.VREG_VIN', 'U1.USB_VDD', 'U1.ADC_AVDD', 'U2.VCC'] },
			{ name: '1V1', pins: ['U1.VREG_VOUT', 'U1.DVDD'] },
			{ name: 'GND', pins: ['J1.GND', 'U1.GND', 'U2.GND', 'U3.GND'], width: 0.5 },
			{ name: 'QSPI_CS', pins: ['U1.QSPI_CSn', 'U2.CS'] },
			{ name: 'QSPI_CLK', pins: ['U1.QSPI_SCLK', 'U2.CLK'] },
			{ name: 'QSPI_D0', pins: ['U1.QSPI_SD0', 'U2.IO0'] },
			{ name: 'QSPI_D1', pins: ['U1.QSPI_SD1', 'U2.IO1'] },
			{ name: 'QSPI_D2', pins: ['U1.QSPI_SD2', 'U2.IO2'] },
			{ name: 'QSPI_D3', pins: ['U1.QSPI_SD3', 'U2.IO3'] },
			{ name: 'IN1', pins: ['U1.GPIO20', 'U3.IN1'] },
			{ name: 'IN2', pins: ['U1.GPIO21', 'U3.IN2'] },
			{ name: 'MA', pins: ['U3.OUT1', 'M1.1'], width: 0.5 },
			{ name: 'MB', pins: ['U3.OUT2', 'M1.2'], width: 0.5 }
		]
	}, undefined, '\t');

	/** The wheel the motor turns, a turn of it 360 of the joint's degrees. */
	const world = JSON.stringify({
		world: 1,
		parameters: { wheel: 0 },
		objects: [
			{ name: 'wheel', turn: { around: 'z', at: [0, 0, 0], angle: 'wheel' }, steps: [{ name: 'disc', do: 'cylinder', from: [0, 0, 0], to: [0, 0, 5], radius: 20 }] },
			{ name: 'pcb', board: 'rp.board.json', at: [0, 60, 0] }
		],
		drives: [{ part: 'pcb.M1', joint: 'wheel', per: 360 }]
	}, undefined, '\t');

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-world-rp2040-'));
		await fs.writeFile(join(folder, 'rp2040_board.ino.uf2'), rp2040BoardUf2());
		await fs.writeFile(join(folder, 'rp.board.json'), board);
		await fs.writeFile(join(folder, 'wheel.world.json'), world);
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	test('the motor turns the wheel at its speed on its line at the wave\'s mean voltage, within 2%, as a bridge that an AVR chip drives turns it (criterion 120)', async () => {
		const result = await runBaseHalfWorldCommand(JSON.stringify({ run: 'wheel.world.json', for: 1 }), folder);
		const report = result.output as IBaseHalfWorldRunReport;
		const pcb = report.boards['pcb'];
		assert.deepStrictEqual([result.exitCode, report.ok, report.findings, pcb.findings, pcb.chip?.hertz], [0, true, [], [], 200000000], JSON.stringify(report).slice(0, 4000));
		// The wave on IN1: 20 kHz, 0.75 of each period high, from the slice of the PWM the firmware set up from its 200 MHz.
		const wave = pcb.nets['IN1'] as { frequency: number; duty: number };
		assert.deepStrictEqual([wave.frequency, wave.duty], [20000, 0.75]);
		// In each gap of 12.5 µs the bridge's outputs let go, and the winding's current, 0.1 A at the motor's friction, goes on
		// through the bridge's diodes against its 6 V and their curve, 1.30 V for the two at 0.1 A (D206): it falls by some 0.03 A,
		// far from 0, so the motor has -7.3 V across it in the gap. At the wave's duty d of 0.75, 6 V less the bridge's 0.036 V in
		// each pulse: 0.75 x 5.964 - 0.25 x 7.3 = 2.648 V, less its winding's 6 ohms at 0.1 A, 2.048 V of turning, at its 0.027 V
		// a turn a minute (5.4 V at 200 rpm): 75.9 rpm. Where the two held 1.6 V at every current, as before D206, it was 73.1 rpm.
		const motor = pcb.actuators!['M1'] as { turns: number; steady: { rpm: number; amps: number } };
		const byHand = (wave.duty * (6 - 0.36 * 0.1) - (1 - wave.duty) * (6 + 1.3) - 6 * 0.1) / (5.4 / 200);
		assert.ok(Math.abs(motor.steady.rpm - byHand) <= 0.02 * byHand && Math.abs(motor.steady.amps - 0.1) <= 0.002, JSON.stringify([motor, byHand]));
		// The wheel turned as far as the motor's shaft.
		assert.strictEqual(Math.round(report.joints['wheel'].end * 1e3), Math.round(motor.turns * 360 * 1e3));
	});
});
