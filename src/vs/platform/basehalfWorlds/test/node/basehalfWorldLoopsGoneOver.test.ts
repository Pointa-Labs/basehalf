/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { dirname, join } from '../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfBoardChipMaker, IBaseHalfBoardChip } from '../../../basehalfBoards/common/basehalfBoardRun.js';
import { runBaseHalfBoardCommand } from '../../../basehalfBoards/node/basehalfBoardCommand.js';
import { loadBaseHalfBoardEngine } from '../../../basehalfBoards/node/basehalfBoardEngineLoader.js';
import { runBaseHalfWorldCommand } from '../../node/basehalfWorldCommand.js';
import { BASEHALF_WORLD_TRIAL_CONVEYOR, TRIAL_CONVEYOR_FIRMWARE, TRIAL_NOSTOP_FIRMWARE } from './basehalfWorldTrialConveyor.js';
import { BASEHALF_WORLD_TRIAL_PRINTER, SMALL_GCODE_FIRMWARE, TRIAL_PRINTER_FIRMWARE } from './basehalfWorldTrialPrinter.js';

/**
 * A chip that goes over the turns of a loop that changes nothing at once
 * (docs/specs/board-running.md, "How a run keeps up", D255) does what the
 * chip that runs every instruction does, to the bit: the trials' runs give
 * the report they give with every instruction run, byte for byte. The
 * command takes its chips from the board engine, which is loaded once for
 * the process; the test makes them run every instruction for one of the
 * two runs, and counts the cycles each chip went over.
 */
suite('BaseHalf worlds: a chip goes over the loops that change nothing, and a run gives what it gives with every instruction run (D255)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(600000);

	const folders: Record<'conveyor' | 'printer', string> = { conveyor: '', printer: '' };
	/** The printer's job without the lines that heat and wait, which take minutes of the run, as the printer's own test sends it. */
	const cold = BASEHALF_WORLD_TRIAL_PRINTER['square.gcode'].split('\n').filter(line => !/^M1(04|09|40|90) /.test(line)).join('\n');

	suiteSetup(async () => {
		const trials = {
			conveyor: { ...BASEHALF_WORLD_TRIAL_CONVEYOR, 'build/conveyor.ino.hex': TRIAL_CONVEYOR_FIRMWARE, 'build/nostop.hex': TRIAL_NOSTOP_FIRMWARE },
			printer: { ...BASEHALF_WORLD_TRIAL_PRINTER, 'build/firmware.ino.hex': TRIAL_PRINTER_FIRMWARE, 'build/small.hex': SMALL_GCODE_FIRMWARE, 'cold.gcode': cold }
		};
		for (const [trial, files] of Object.entries(trials) as [keyof typeof folders, Record<string, string>][]) {
			folders[trial] = await fs.mkdtemp(join(tmpdir(), `basehalf-loops-${trial}-`));
			for (const [name, text] of Object.entries(files)) {
				await fs.mkdir(dirname(join(folders[trial], name)), { recursive: true });
				await fs.writeFile(join(folders[trial], name), text);
			}
		}
	});

	suiteTeardown(async () => {
		for (const folder of Object.values(folders)) {
			await fs.rm(folder, { recursive: true, force: true });
		}
	});

	/**
	 * Runs a command once as the engine runs it and once with every
	 * instruction run, and answers both outputs as text, with the cycles the
	 * chips of the first went over and those they ran.
	 */
	async function twice(command: (argument: string, cwd: string) => Promise<{ readonly output: unknown }>, folder: string, request: object): Promise<{ readonly gone: string; readonly every: string; readonly passed: number; readonly cycles: number }> {
		const engine = await loadBaseHalfBoardEngine() as { chip: BaseHalfBoardChipMaker };
		const chip = engine.chip;
		const made: IBaseHalfBoardChip[] = [];
		const run = async (everyInstruction: boolean) => {
			engine.chip = (kind, clock, firmware, events, after, options) => {
				const one = chip(kind, clock, firmware, events, after, { ...options, everyInstruction });
				made.push(one);
				return one;
			};
			try {
				return JSON.stringify((await command(JSON.stringify(request), folder)).output);
			} finally {
				engine.chip = chip;
			}
		};
		const gone = await run(false);
		const passed = made.reduce((sum, one) => sum + (one.passed ?? 0), 0);
		const cycles = made.reduce((sum, one) => sum + one.cycles, 0);
		made.length = 0;
		const every = await run(true);
		assert.strictEqual(made.reduce((sum, one) => sum + (one.passed ?? 0), 0), 0);
		return { gone, every, passed, cycles };
	}

	test('the trial\'s conveyor: its key on, START, the box to the far switch, and its key off and on again over 7 s', async () => {
		const { gone, every, passed, cycles } = await twice(runBaseHalfWorldCommand, folders.conveyor, {
			run: 'conveyor.world.json', for: 7,
			press: [{ part: 'keySwitch', at: 0.1, for: 0.1 }, { part: 'startBtn', at: 0.5, for: 0.1 }, { part: 'keySwitch', at: 5, for: 0.1 }, { part: 'keySwitch', at: 5.5, for: 0.1 }]
		});
		assert.ok(gone.includes('STATE DONE'), gone);
		assert.strictEqual(gone, every);
		// Its firmware waits in IDLE and DONE, polling its buttons and millis(): most of its cycles are gone over.
		assert.ok(passed > 0.5 * cycles, `${passed} of ${cycles}`);
	});

	test('the trial\'s printer: homed, and its job sent a line at a time after each "ok", printed on its moving bed over 20 s', async () => {
		const { gone, every, passed, cycles } = await twice(runBaseHalfWorldCommand, folders.printer, {
			run: 'printer.world.json', for: 20, set: { x: 5, y: 5, z: 3 }, serial: [{ board: 'pcb', at: 0.05, file: 'cold.gcode', after: 'ok', wait: 30 }]
		});
		assert.ok(gone.includes('"trails"'), gone.slice(0, 2000));
		assert.strictEqual(gone, every);
		assert.ok(passed > 0, `${passed} of ${cycles}`);
	});

	test('the conveyor\'s board alone by its own command: its key on, and START pressed, over 2 s', async () => {
		const { gone, every, passed, cycles } = await twice(runBaseHalfBoardCommand, folders.conveyor, {
			run: 'conveyor.board.json', for: 2, press: [{ part: 'J8', at: 0.1, for: 1.9 }, { part: 'J5', at: 0.5, for: 0.1 }]
		});
		assert.ok(gone.includes('STATE RUN'), gone.slice(0, 2000));
		assert.strictEqual(gone, every);
		assert.ok(passed > 0, `${passed} of ${cycles}`);
	});
});
