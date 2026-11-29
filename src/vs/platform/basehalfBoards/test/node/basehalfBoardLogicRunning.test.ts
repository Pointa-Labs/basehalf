/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from '../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BASEHALF_BOARD_LOGIC_RECIPE } from '../../common/basehalfBoardLogic.js';
import { IBaseHalfBoardRunReport } from '../../common/basehalfBoardRun.js';
import { runBaseHalfBoardCommand } from '../../node/basehalfBoardCommand.js';
import { TINY_FIRMWARE } from '../common/basehalfBoardTestFirmware.js';
import { BOTH_BOARD, COUNTER_BOARD, COUNTER_NETLIST, DIVIDER_NETLIST, LATCH_NETLIST } from '../common/basehalfBoardTestNetlists.js';

/**
 * Boards that run logic of their own (docs/specs/board-running.md, "Logic
 * of one's own"), through the command: the netlists are the ones a
 * synthesizer wrote, and the microcontroller is the engine's.
 */
suite('BaseHalf boards: a board runs logic of its own (D164)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(60000);

	let folder: string;

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-board-logic-'));
		await fs.writeFile(join(folder, 'counter.board.json'), COUNTER_BOARD);
		await fs.writeFile(join(folder, 'counter.json'), COUNTER_NETLIST);
		await fs.writeFile(join(folder, 'both.board.json'), BOTH_BOARD);
		await fs.writeFile(join(folder, 'divider.json'), DIVIDER_NETLIST);
		await fs.writeFile(join(folder, 'tiny.hex'), TINY_FIRMWARE);
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	const run = async (request: object) => {
		const result = await runBaseHalfBoardCommand(JSON.stringify(request), folder);
		return { exitCode: result.exitCode, report: result.output as IBaseHalfBoardRunReport & { readonly error?: string } };
	};

	test('logic and a clock run without a microcontroller: the counter counts from its reset, and its lights follow', async () => {
		const { exitCode, report } = await run({ run: 'counter.board.json', for: 0.2, press: [{ part: 'SW1', at: 0.01, for: 0.005 }] });
		// The clock rises at 0.5 ms and every millisecond after. The reset is taken at the edges from 10.5 to 14.5 ms, the count is
		// 8 at 22.5 ms and every 16 ms after, twelve times before 200 ms; it is 15 for one millisecond of every sixteen. A frequency and
		// its duty are of the span from the first rise to the last (D175): the highest bit is high for half of it, the full count a sixteenth.
		assert.deepStrictEqual([exitCode, report], [0, {
			ok: true,
			ran: 0.2,
			logic: { U1: { gates: 7, registers: 4, edges: 200 } },
			serial: [],
			lights: { D1: { times: 12, frequency: 62.5, duty: 0.5, from: 0.0225, to: 0.1985 }, D2: { times: 11, frequency: 62.5, duty: 0.063, from: 0.0295, to: 0.1895 } },
			nets: { HIGH_BIT: { rises: 12, frequency: 62.5, duty: 0.5, from: 0.0225, to: 0.1985 }, FULL: { rises: 11, frequency: 62.5, duty: 0.063, from: 0.0295, to: 0.1895 } },
			// The board has a supply and its resistors no ohms: its currents are not worked out, and that is said (D168).
			currents: { note: 'R1, R2, and R3 have no "value", so their ohms are not known and no current is worked out: give each its ohms, as "value": "330".' },
			findings: [],
			notModelled: report.notModelled,
			presses: [{ part: 'SW1', at: 0.01, changed: true }]
		}]);
		// The same request says the same.
		assert.deepStrictEqual((await run({ run: 'counter.board.json', for: 0.2, press: [{ part: 'SW1', at: 0.01, for: 0.005 }] })).report, report);
	});

	test('a register that nothing resets is found: its outputs are not known from the start, and the registers behind them are named', async () => {
		const { exitCode, report } = await run({ run: 'counter.board.json', for: 0.05 });
		const why = 'The registers "count[0]" (counter.v:3), "count[1]" (counter.v:3), "count[2]" (counter.v:3), and 1 more hold no known value: they were never reset or written with a known value.';
		assert.deepStrictEqual([exitCode, report.ok, report.lights, report.findings], [1, false, { D1: { times: 0, on: [] }, D2: { times: 0, on: [] } }, [
			{ kind: 'unknown', where: 'U1.count_3', at: 0, message: `U1.count_3 is not known from the start to the end of the run. ${why}` },
			{ kind: 'unknown', where: 'U1.full', at: 0, message: `U1.full is not known from the start to the end of the run. ${why}` }
		]]);
	});

	test('an input of the module that no pin names, and an input on a net that nothing holds, are said as what they are', async () => {
		// The part names no pin for "en": the port is read as not known for good, which is told before the run and not as a missing reset.
		await fs.writeFile(join(folder, 'open.board.json'), COUNTER_BOARD.replace('"clk": 1, "rst": 2, "en": 3,', '"clk": 1, "rst": 2,').replace('"U1.VCC", "U1.en", "SW1.1"', '"U1.VCC", "SW1.1"'));
		const open = await run({ run: 'open.board.json', for: 0.05, press: [{ part: 'SW1', at: 0.01, for: 0.005 }] });
		assert.deepStrictEqual(open.report.findings[0], { kind: 'floating', where: 'U1.en', at: 0, message: 'The module\'s input "en" is named by no pin of "U1", so the logic reads it as not known for the whole run: name it in the part\'s "pins" and connect it, or take the port out of the description.' });
		// The reset's resistor to ground is gone: let go at 15 ms, the reset's net is held by nothing. The count was 0, and a reset to 0 that may
		// or may not be taken loses only the bits that would change: the lowest at the edge of 15.5 ms, and one more with each edge, the highest at 18.5 ms.
		await fs.writeFile(join(folder, 'loose.board.json'), COUNTER_BOARD.replace('"U1.GND", "R1.2", "D1.K"', '"U1.GND", "D1.K"').replace('"pins": ["U1.rst", "SW1.2", "R1.1"]', '"pins": ["U1.rst", "SW1.2"]'));
		const loose = await run({ run: 'loose.board.json', for: 0.05, press: [{ part: 'SW1', at: 0.01, for: 0.005 }] });
		assert.deepStrictEqual(loose.report.findings, [
			{ kind: 'unknown', where: 'U1.count_3', at: 0.0185, message: 'U1.count_3 is not known from 0.0185 s to the end of the run. Of the logic\'s inputs, "rst" (the net "RST") is not known: nothing holds its net to a level.' },
			{ kind: 'unknown', where: 'U1.full', at: 0.0185, message: 'U1.full is not known from 0.0185 s to the end of the run. Of the logic\'s inputs, "rst" (the net "RST") is not known: nothing holds its net to a level.' }
		]);
	});

	test('a reset part holds its line low from the start and lets it go, and what is watched is said change by change', async () => {
		// The board of the two, with a reset part in place of the button and its resistor.
		await fs.writeFile(join(folder, 'reset.board.json'), BOTH_BOARD
			.replace(/\t\t\{ "name": "R1"[^\n]*\n\t\t\{ "name": "SW1"[^\n]*\n/, '\t\t{ "name": "U4", "footprint": "sot23", "at": [8, 8], "pins": { "GND": 1, "OUT": 2, "VCC": 3 }, "model": { "is": "reset", "seconds": 0.15 } },\n')
			.replace('"U3.VCC", "R1.1"]', '"U3.VCC", "U4.VCC"]').replace('"U3.GND", "SW1.2", "D2.K"]', '"U3.GND", "U4.GND", "D2.K"]').replace('"pins": ["U3.rst_n", "R1.2", "SW1.1"]', '"pins": ["U3.rst_n", "U4.OUT"]'));
		const { exitCode, report } = await run({ run: 'reset.board.json', for: 1, watch: ['RESET_N', 'HALF', 'U3.quarter'] });
		assert.deepStrictEqual([exitCode, report.ok, report.findings, report.presses], [0, true, [], undefined]);
		// As with the button let go at 0.15 s: no press is needed.
		assert.deepStrictEqual([report.nets.HALF, report.nets.MIRROR], [{ rises: 213, frequency: 250, duty: 0.5, from: 0.150994, to: 0.998994 }, { rises: 107 }]);
		const watched = report.watched!;
		// A net by its level, a signal of the logic by its number; each with the time of its change, to a millionth of a second.
		assert.deepStrictEqual(watched.RESET_N, { changes: 1, at: [[0, 'low'], [0.15, 'high']] });
		assert.deepStrictEqual([watched.HALF.changes, watched.HALF.at.slice(0, 4), watched.HALF.at.length], [425, [[0, 'low'], [0.150994, 'high'], [0.152994, 'low'], [0.154994, 'high']], 200]);
		assert.deepStrictEqual([watched['U3.quarter'].changes, watched['U3.quarter'].at.slice(0, 3)], [212, [[0, 0], [0.152994, 1], [0.156994, 0]]]);
		// What is watched is a net of the board or a signal the netlist names.
		const error = async (watch: string[]) => (await run({ run: 'reset.board.json', watch })).report.error;
		assert.strictEqual(await error(['NOPE']), '"NOPE" is watched and is no net of the board. The nets are "3V3", "GND", "WAVE", "RESET_N", "HALF", "QUARTER", "MIRROR", "D2_A"; a signal of logic is written "PART.signal".');
		assert.strictEqual(await error(['U3.count']), '"U3.count" is watched, and the module "divider" names no signal "count". It names "clk", "half", "quarter", "rst_n"; a signal the synthesizer took away is not among them.');
		assert.strictEqual(await error(['U2.x']), '"U2.x" is watched and is no net of the board, and "U2" is no logic part. The nets are "3V3", "GND", "WAVE", "RESET_N", "HALF", "QUARTER", "MIRROR", "D2_A"; a signal of logic is written "PART.signal".');
	});

	test('a microcontroller and logic run on the same nets in the same time: its pin clocks the logic, and the logic\'s output comes back to a pin it reads', async () => {
		const { exitCode, report } = await run({ run: 'both.board.json', for: 1, press: [{ part: 'SW1', at: 0.1, for: 0.05 }] });
		assert.deepStrictEqual([exitCode, report.ok, report.chip, report.logic, report.findings, report.presses], [0, true,
			{ part: 'U2', is: 'attiny85', clock: 8000000 },
			// 500 rising edges of the wave, and those of the first register that the second takes, from the reset's end at 0.15 s.
			{ U3: { gates: 2, registers: 2, edges: 712 } },
			[], [{ part: 'SW1', at: 0.1, changed: true }]]);
		// The wave at 500 Hz, halved and halved again from 0.15 s; the firmware mirrors the last, inverted, to its other pin.
		assert.deepStrictEqual(report.nets, { WAVE: { rises: 500, frequency: 500, duty: 0.5, from: 0.000994, to: 0.998994 }, HALF: { rises: 213, frequency: 250, duty: 0.5, from: 0.150994, to: 0.998994 }, QUARTER: { rises: 107 }, MIRROR: { rises: 107 } });
		assert.strictEqual(report.lights.D2.times, 107);
	});

	test('what cannot be run is said in words: a netlist that is not there or is no netlist, a pin that is no port, logic without power, too many edges', async () => {
		const error = async (request: object) => (await run(request)).report.error;
		const written = (from: string, to: string, netlist = 'counter.json') => fs.writeFile(join(folder, 'changed.board.json'), (from ? COUNTER_BOARD.split(from).join(to) : COUNTER_BOARD).replace('"netlist": "counter.json"', `"netlist": "${netlist}"`));
		await written('', '', 'gone.json');
		assert.strictEqual(await error({ run: 'changed.board.json' }), `The netlist gone.json of "U1" cannot be read: there is no such file. BaseHalf has no synthesizer; write the netlist with: ${BASEHALF_BOARD_LOGIC_RECIPE}`);
		await fs.writeFile(join(folder, 'latch.json'), LATCH_NETLIST);
		await written('', '', 'latch.json');
		assert.ok((await error({ run: 'changed.board.json' }))?.startsWith('The netlist latch.json of "U1" has the cell "$auto$ff.cc:337:slice$87" of the kind $_DLATCH_P_ (latch.v:3.2-5.5), a latch:'));
		await written('count_3', 'count_4');
		assert.strictEqual(await error({ run: 'changed.board.json' }), '"U1" names the pin "count_4", and the module "counter" of counter.json has no such port. Its ports are "clk", "rst", "en", "count_0", "count_1", "count_2", "count_3", "full"; bit i of a port "name" of several bits is the pin "name_i".');
		// Logic whose supply pin is in no net does not run, and the lights it would drive stay dark.
		await written('"X1.VCC", "U1.VCC", "U1.en"', '"X1.VCC", "U1.en"');
		const dark = await run({ run: 'changed.board.json', for: 0.05, press: [{ part: 'SW1', at: 0.01, for: 0.005 }] });
		assert.deepStrictEqual([dark.exitCode, dark.report.logic, dark.report.findings.map(finding => [finding.kind, finding.where]), dark.report.lights.D1], [1, undefined, [['no power', 'U1.VCC']], { times: 0, on: [] }]);
		// A clock of 1 MHz for a minute is 120 million edges.
		await written('"hertz": 1000', '"hertz": 1000000');
		assert.strictEqual(await error({ run: 'changed.board.json', for: 60 }), 'The clocks of the board make 120000000 edges in 60 s, and a run takes 20000000 at most: run it for 10 s or less.');
	});
});
