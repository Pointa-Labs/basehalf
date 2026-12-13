/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The page of the test of a chip's steps (D192, D255): a chip of the engine, made as a board's run makes it, runs firmware
// and tells each of its events with the cycle it came at. test.boardSteps.mts bundles this twice, once as the engine is
// built and once with avr8js's own steps in place of those that make a timer's counts in place and go over the turns of a
// loop that changes nothing, and the two must tell the same. Reads of the same pins one after another are told once, at
// the first: a read the run was told just before tells it nothing new (D255).

import type { BaseHalfBoardChipKind } from '../../../../src/vs/platform/basehalfBoards/common/basehalfBoardCircuit.js';
import { readBaseHalfBoardFirmware } from '../../../../src/vs/platform/basehalfBoards/common/basehalfBoardFirmware.js';
import type { IBaseHalfBoardChip } from '../../../../src/vs/platform/basehalfBoards/common/basehalfBoardRun.js';
import { TRIAL_CONVEYOR_FIRMWARE } from '../../../../src/vs/platform/basehalfWorlds/test/node/basehalfWorldTrialConveyor.js';
import { makeChip } from '../boardChip.js';
import { SimulationClock } from '../chips/clock/simulation-clock.js';
import { TIMERS_FIRMWARE_2560, TIMERS_FIRMWARE_328P } from './boardStepsFirmware.js';
import { WAITS_FIRMWARE_2560, WAITS_FIRMWARE_328P } from './boardWaitsFirmware.js';

/** A level given to an input pin at a cycle. */
interface IGiven {
	readonly at: number;
	readonly pin: string;
	readonly high: boolean;
}

/** Bytes sent to the chip's first serial port at a cycle. */
interface ISent {
	readonly at: number;
	readonly bytes: readonly number[];
}

/** A run of the test: a chip, its firmware, how long, what its inputs read, and what is sent to it. */
interface ICase {
	readonly name: string;
	readonly kind: BaseHalfBoardChipKind;
	readonly firmware: string;
	readonly cycles: number;
	readonly given: readonly IGiven[];
	readonly sent?: readonly ISent[];
	/** That the firmware waits most of its run in loops that change nothing, which the chip goes over (D255). */
	readonly waits?: boolean;
}

const MHZ_16 = 16e6;

/**
 * The runs: the firmware of each timer in each of its modes on both chips,
 * and the trial's conveyor, whose START (PD2, low while pressed) is pressed
 * at 50 ms for 30 ms, so that it ramps its belt by a wave of 20 kHz, with
 * its serial text at 115200 baud.
 */
export const STEPS_CASES: readonly ICase[] = [
	{ name: 'timers, ATmega328P', kind: 'atmega328p', firmware: TIMERS_FIRMWARE_328P, cycles: 0.045 * MHZ_16, given: [] },
	{ name: 'timers, ATmega2560', kind: 'atmega2560', firmware: TIMERS_FIRMWARE_2560, cycles: 0.05 * MHZ_16, given: [] },
	{
		name: 'the trial\'s conveyor, ramping', kind: 'atmega328p', firmware: TRIAL_CONVEYOR_FIRMWARE, cycles: 0.35 * MHZ_16, given: [
			...['PD2', 'PD3', 'PD4', 'PD7'].map(pin => ({ at: 0, pin, high: true })),
			{ at: 0.05 * MHZ_16, pin: 'PD2', high: false },
			{ at: 0.08 * MHZ_16, pin: 'PD2', high: true }
		]
	},
	...([['atmega328p', WAITS_FIRMWARE_328P, 'PD2', 'PD4'], ['atmega2560', WAITS_FIRMWARE_2560, 'PE4', 'PG5']] as const).map(([kind, firmware, interrupt, button]) => ({
		// waits.ino: three bytes for its serial stretch, its button pressed at 65 ms and let go at 70 ms, and its outside
		// interrupt's pin pulled low at 80 ms.
		name: `waits, ${kind === 'atmega328p' ? 'ATmega328P' : 'ATmega2560'}`, kind, firmware, cycles: 0.16 * MHZ_16, waits: true,
		given: [
			{ at: 0, pin: interrupt, high: true },
			{ at: 0, pin: button, high: true },
			{ at: 0.065 * MHZ_16, pin: button, high: false },
			{ at: 0.07 * MHZ_16, pin: button, high: true },
			{ at: 0.08 * MHZ_16, pin: interrupt, high: false },
			{ at: 0.082 * MHZ_16, pin: interrupt, high: true }
		],
		sent: [0.05, 0.052, 0.054].map((seconds, index) => ({ at: seconds * MHZ_16, bytes: [0x41 + index] }))
	}))
];

/** The cycles the chip of the last run went over at once (D255). */
let passed = 0;

/** The cycles the chip of the last run went over at once, which ran no instruction (D255). */
export function lastPassed(): number {
	return passed;
}

/** Runs a case on a chip of the engine, and answers each event it told as a line that begins with its cycle. */
export function runSteps(name: string): string[] {
	const run = STEPS_CASES.find(each => each.name === name);
	if (!run) {
		throw new Error(`No case "${name}".`);
	}
	const firmware = readBaseHalfBoardFirmware(run.firmware);
	if (!firmware.bytes) {
		throw new Error(firmware.problem);
	}
	const told: string[] = [];
	// The chip, once it is made: an event it tells while it is made is at cycle 0.
	const made: { chip?: IBaseHalfBoardChip } = {};
	let lastWhat = '';
	const tell = (what: string) => {
		lastWhat = what;
		told.push(`${made.chip?.cycles ?? 0} ${what}`);
	};
	const chip = made.chip = makeChip(run.kind, MHZ_16, firmware.bytes, {
		pinsChanged: pins => tell(`pins ${(pins ?? made.chip?.pins ?? []).map(pin => `${pin}=${made.chip?.pin(pin)}`).join(' ')}`),
		read: pins => {
			const what = `read ${pins.join(' ')}`;
			if (what !== lastWhat) {
				tell(what);
			}
		},
		serial: (pin, baud, byte) => tell(`serial ${pin} ${baud} ${byte}`),
		i2cStart: hertz => tell(`i2c start ${hertz}`),
		i2cAddress: (address, read) => {
			tell(`i2c address ${address} ${read}`);
			return false;
		},
		i2cWrite: byte => {
			tell(`i2c write ${byte}`);
			return false;
		},
		i2cRead: acknowledged => {
			tell(`i2c read ${acknowledged}`);
			return 0xff;
		},
		i2cStop: () => tell('i2c stop'),
		spi: (out, hertz) => {
			tell(`spi ${out} ${hertz}`);
			return 0;
		},
		measure: (of, reference, steps) => {
			tell(`measure ${of} ${reference} ${steps}`);
			return 0;
		},
		received: (byte, taken, port) => tell(`received ${byte} ${taken} ${port}`)
	});
	const inputs = [...run.given.map(given => ({
		at: given.at, give: () => {
			chip.setInput(given.pin, given.high);
			tell(`given ${given.pin} ${given.high}`);
		}
	})), ...(run.sent ?? []).map(sent => ({
		at: sent.at, give: () => {
			chip.receive?.(sent.bytes);
			tell(`sent ${sent.bytes.join(' ')}`);
		}
	}))].sort((one, other) => one.at - other.at);
	for (const { at, give } of inputs) {
		chip.run(at);
		give();
	}
	chip.run(run.cycles);
	tell('end');
	passed = chip.passed ?? 0;
	return told;
}

/**
 * The RP2040's clock where its time stands still (D212): an alarm that sets
 * itself again for its own moment, as the RP2040's watchdog did when its count
 * ran out and reset nothing. The clock stops and says so, at that moment,
 * where it took such alarms for good. Answers what it said, and where it was.
 */
export function standingStill(): { readonly stuck: { readonly nanos: number; readonly alarms: number } | undefined; readonly nanos: number } {
	const clock = new SimulationClock();
	const alarm = clock.createAlarm(() => alarm.schedule(0));
	alarm.schedule(1000);
	clock.tick(5000);
	// A clock that stuck takes no more.
	clock.tick(5000);
	return { stuck: clock.stuck, nanos: clock.nanos };
}
