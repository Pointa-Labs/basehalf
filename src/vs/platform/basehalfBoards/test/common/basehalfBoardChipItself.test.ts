/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BASEHALF_BOARD_CHIP_DESCRIPTIONS, baseHalfBoardBlockUsed } from '../../common/basehalfBoardChipBlocks.js';
import { BASEHALF_BOARD_CHIPS, BaseHalfBoardModel, IBaseHalfBoardCircuit } from '../../common/basehalfBoardCircuit.js';
import { readBaseHalfBoardEeprom } from '../../common/basehalfBoardFirmware.js';
import { BASEHALF_BOARD_RUN_SLOWEST, BaseHalfBoardChipMaker, BaseHalfBoardChipResetCause, IBaseHalfBoardChip, IBaseHalfBoardChipEvents, runBaseHalfBoard } from '../../common/basehalfBoardRun.js';

/**
 * What a chip does of itself, as the run takes it (docs/specs/board-running.md,
 * "What a chip does of itself", criteria 128 and 130, D212), with a chip
 * played by a script: a reset it makes, which the run starts it again from;
 * a block not run that its firmware uses, said beside it; a chip whose time
 * stands still, and a run too slow for the machine, each stopping the run
 * with what it found; each chip's description; and the EEPROM's file.
 */
suite('BaseHalf boards: what a chip does of itself (D212)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const supply: BaseHalfBoardModel = { is: 'supply', volts: new Map([['VCC', 5], ['GND', 0]]) };
	const circuit: IBaseHalfBoardCircuit = {
		parts: [
			{ name: 'J1', model: supply, nodes: new Map([['VCC', '5V'], ['GND', 'GND']]) },
			{ name: 'U1', model: { is: 'chip', chip: 'atmega328p', clock: 1000, firmware: undefined }, nodes: new Map([['VCC', '5V'], ['GND', 'GND'], ['PB5', 'LED']]) },
			{ name: 'R1', model: { is: 'resistor' }, nodes: new Map([['1', 'LED'], ['2', 'GND']]) }
		],
		nets: ['5V', 'GND', 'LED']
	};

	/** A chip at a clock of 1000 Hz that does at given cycles what its script says, and tells the run each chip it makes. */
	function scripted(script: (cycle: number, events: IBaseHalfBoardChipEvents) => 'stop' | void, made: { reset: BaseHalfBoardChipResetCause | undefined; after: boolean }[]): BaseHalfBoardChipMaker {
		return (_kind, _clock, _firmware, events, after, options): IBaseHalfBoardChip => {
			made.push({ reset: options?.reset, after: after !== undefined });
			let cycles = 0;
			let stopped = false;
			return {
				get cycles() {
					return cycles;
				},
				pins: ['PB5'],
				pin: () => 'low',
				setInput: () => { },
				run: until => {
					while (cycles < until && !stopped) {
						cycles++;
						if (script(cycles, events) === 'stop' || events.goOn?.() === false) {
							stopped = true;
						}
					}
				},
				stop: () => {
					stopped = true;
				}
			};
		};
	}

	test('a chip that resets itself by its watchdog is made again at that moment, after the one before, and the report says when (criterion 127)', () => {
		const made: { reset: BaseHalfBoardChipResetCause | undefined; after: boolean }[] = [];
		let starts = 0;
		const report = runBaseHalfBoard(circuit, new Uint8Array(4), scripted((cycle, events) => {
			if (cycle === 1) {
				starts++;
			}
			// The first chip resets itself at 250 ms, the second at 250 ms of its own.
			if (cycle === 250 && starts <= 2) {
				events.restarted?.('watchdog');
				return 'stop';
			}
			return undefined;
		}, made), { for: 1, presses: [] });
		assert.deepStrictEqual([report.ok, report.ran, report.chip?.resets, made], [true, 1, [{ at: 0.25, cause: 'watchdog' }, { at: 0.5, cause: 'watchdog' }],
			[{ reset: 'power', after: false }, { reset: 'watchdog', after: true }, { reset: 'watchdog', after: true }]]);
	});

	test('a block the run does not run is said beside the chip once, at its first use, with what of it is not run (criterion 128)', () => {
		const report = runBaseHalfBoard(circuit, new Uint8Array(4), scripted((cycle, events) => {
			if (cycle === 100 || cycle === 300) {
				events.notRun?.('sleep', 'SMCR');
			}
			if (cycle === 200) {
				events.notRun?.('analog comparator', 'ACSR');
			}
		}, []), { for: 0.5, presses: [] });
		const says = (block: string) => BASEHALF_BOARD_CHIP_DESCRIPTIONS.atmega328p.notRun.find(each => each.block === block)!.says;
		assert.deepStrictEqual(report.chip?.notRun, [
			{ block: 'sleep', at: 0.1, register: 'SMCR', says: says('sleep') },
			{ block: 'analog comparator', at: 0.2, register: 'ACSR', says: says('analog comparator') }
		]);
	});

	test('a chip whose time stands still stops the run there, with what it said, and the run goes no further (criterion 130)', () => {
		const report = runBaseHalfBoard(circuit, new Uint8Array(4), scripted((cycle, events) => {
			if (cycle === 400) {
				events.halted?.('time stood still at 400 ms of its own');
				return 'stop';
			}
			return undefined;
		}, []), { for: 1, presses: [] });
		assert.deepStrictEqual([report.ok, report.ran, report.findings], [false, 0.4, [{ kind: 'stopped', where: 'U1', at: 0.4, message: 'The run stopped at 0.4 s: U1\'s time stood still at 400 ms of its own' }]]);
	});

	test('a run that takes more of the machine\'s time than it may for each second of the board\'s stops there, once it has taken its time, and says how slow it was (criterion 130)', () => {
		// A machine whose clock goes on 0.4 s each time it is read: 21 s once the run has asked 52 times.
		let machine = 0;
		const report = runBaseHalfBoard(circuit, new Uint8Array(4), scripted(() => { }, []), { for: 1, presses: [] }, { machine: () => machine += 400 });
		const [finding] = report.findings;
		assert.deepStrictEqual([report.ok, finding.kind, finding.where], [false, 'stopped', 'U1']);
		assert.ok(report.ran < 1 && machine / 1000 > BASEHALF_BOARD_RUN_SLOWEST.after, JSON.stringify([report.ran, machine]));
		assert.match(finding.message, new RegExp(`^The run stopped at ${report.ran} s of the board's time, after \\d+(\\.\\d)? s of the machine's: \\d+ s for each second of the board's, more than the 60 s a run may take, so it would spin\\. Run it for less`));
		// A machine that keeps up does not stop it.
		let fast = 0;
		const kept = runBaseHalfBoard(circuit, new Uint8Array(4), scripted(() => { }, []), { for: 1, presses: [] }, { machine: () => fast += 0.01 });
		assert.deepStrictEqual([kept.ok, kept.ran], [true, 1]);
	});

	test('each chip\'s description says what the run runs of it, and each block it does not with registers that use it', () => {
		for (const kind of BASEHALF_BOARD_CHIPS) {
			const description = BASEHALF_BOARD_CHIP_DESCRIPTIONS[kind];
			assert.ok(description.runs.length > 0 && description.notRun.length > 0, kind);
			for (const block of description.notRun) {
				assert.ok(block.says.length > 0 && block.registers.length > 0, `${kind} ${block.block}`);
			}
		}
		const sleep = BASEHALF_BOARD_CHIP_DESCRIPTIONS.atmega328p.notRun.find(each => each.block === 'sleep')!.registers;
		const comparator = BASEHALF_BOARD_CHIP_DESCRIPTIONS.atmega328p.notRun.find(each => each.block === 'analog comparator')!.registers[0];
		const regulator = BASEHALF_BOARD_CHIP_DESCRIPTIONS.rp2040.notRun.find(each => each.block === 'the core regulator\'s voltage')!.registers[0];
		// SMCR's SE uses sleep; ACSR's ACD alone turns the comparator off, which is no use of it; VSEL at 1.10 V is the run's own.
		assert.deepStrictEqual([baseHalfBoardBlockUsed(sleep[0], 0x01), baseHalfBoardBlockUsed(sleep[0], 0x06), baseHalfBoardBlockUsed(comparator, 0x80), baseHalfBoardBlockUsed(comparator, 0x08), baseHalfBoardBlockUsed(regulator, 0xb1), baseHalfBoardBlockUsed(regulator, 0xc1)],
			[true, false, false, true, false, true]);
	});

	test('an EEPROM\'s file is read as the Arduino command line writes it, and one that does not fit, is cut, or is for an RP2040 is refused in words (criterion 126)', () => {
		const text = (lines: string) => new TextEncoder().encode(lines);
		assert.deepStrictEqual(readBaseHalfBoardEeprom(text(':0400000012345678E8\n:00000001FF\n'), 'atmega328p'), { bytes: new Uint8Array([0x12, 0x34, 0x56, 0x78]) });
		assert.deepStrictEqual(readBaseHalfBoardEeprom(text(':00000001FF\n'), 'attiny85'), { bytes: new Uint8Array(0) });
		assert.deepStrictEqual([
			readBaseHalfBoardEeprom(text(':010200005AA3\n:00000001FF\n'), 'attiny85').problem,
			readBaseHalfBoardEeprom(text(':0400000012345678E8\n'), 'atmega328p').problem,
			readBaseHalfBoardEeprom(text(':00000001FF\n'), 'rp2040').problem
		], ['places bytes up to the address 512, beyond the 512 bytes of an attiny85\'s EEPROM', 'is cut: it has no last record', 'is for an EEPROM, and an rp2040 has none']);
	});
});
