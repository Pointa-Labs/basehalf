/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BASEHALF_BOARD_LOGIC_RECIPE, BaseHalfBoardLogic, BaseHalfBoardLogicValue, readBaseHalfBoardNetlist } from '../../common/basehalfBoardLogic.js';
import { COUNTER_NETLIST, DIVIDER_NETLIST, LATCH_NETLIST, SHIFTER_NETLIST, STARTED_NETLIST } from './basehalfBoardTestNetlists.js';

/**
 * Netlists a synthesizer wrote, read and run
 * (docs/specs/board-running.md, "Logic of one's own").
 */
suite('BaseHalf boards: logic that a synthesizer wrote as gates (D164)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const X = 2;

	function logic(text: string, top?: string): BaseHalfBoardLogic {
		const reading = readBaseHalfBoardNetlist(text, top);
		assert.strictEqual(reading.problem, undefined);
		return new BaseHalfBoardLogic(reading.netlist!);
	}

	/** Sets inputs at one moment and lets the logic settle. */
	function put(run: BaseHalfBoardLogic, inputs: Readonly<Record<string, number>>): void {
		for (const [name, value] of Object.entries(inputs)) {
			run.set(name, value as BaseHalfBoardLogicValue);
		}
		assert.strictEqual(run.settle(), true);
	}

	/** One whole period of a clock: up, then down. */
	function tick(run: BaseHalfBoardLogic, clock = 'clk'): void {
		put(run, { [clock]: 1 });
		put(run, { [clock]: 0 });
	}

	/** The outputs `name_0`, `name_1`, … as one number, or nothing while a bit is unknown. */
	function number(run: BaseHalfBoardLogic, name: string, bits: number): number | undefined {
		let value = 0;
		for (let bit = 0; bit < bits; bit++) {
			const of = run.output(`${name}_${bit}`);
			if (of === X) {
				return undefined;
			}
			value |= of << bit;
		}
		return value;
	}

	test('a counter: unknown until it is reset, counts while it is enabled, and says when it is full', () => {
		const run = logic(COUNTER_NETLIST);
		assert.deepStrictEqual([run.inputs, run.outputs, run.gates, run.registers], [['clk', 'rst', 'en'], ['count_0', 'count_1', 'count_2', 'count_3', 'full'], 7, 4]);
		// Nothing is known before a reset, and a clock does not make it known.
		put(run, { clk: 0, rst: 0, en: 1 });
		tick(run);
		assert.deepStrictEqual([number(run, 'count', 4), run.output('full')], [undefined, X]);
		// A reset with the clock: held, it is taken at the next edge and not before.
		put(run, { rst: 1 });
		assert.strictEqual(number(run, 'count', 4), undefined);
		tick(run);
		assert.deepStrictEqual([number(run, 'count', 4), run.output('full')], [0, 0]);
		put(run, { rst: 0 });
		const seen: (number | undefined)[] = [];
		for (let i = 0; i < 17; i++) {
			tick(run);
			seen.push(number(run, 'count', 4));
		}
		assert.deepStrictEqual(seen, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 0, 1]);
		// Full at 15: an output of gates alone follows at once.
		for (let i = 0; i < 14; i++) {
			tick(run);
		}
		assert.deepStrictEqual([number(run, 'count', 4), run.output('full')], [15, 1]);
		// Not enabled, it holds; the falling edge counts nothing.
		put(run, { en: 0 });
		tick(run);
		tick(run);
		assert.strictEqual(number(run, 'count', 4), 15);
		// One before the reset, the reset's, 17, 14, and 2: each rising edge was taken once.
		assert.strictEqual(run.edges, 1 + 1 + 17 + 14 + 2);
	});

	test('a register takes what its input was before the change that made the edge', () => {
		const run = logic(COUNTER_NETLIST);
		put(run, { clk: 0, rst: 1, en: 0 });
		tick(run);
		// The enable rises at the same moment as the clock: the register saw it low.
		put(run, { rst: 0 });
		put(run, { clk: 1, en: 1 });
		assert.strictEqual(number(run, 'count', 4), 0);
		// And falls with the next edge: the register saw it high.
		put(run, { clk: 0 });
		put(run, { clk: 1, en: 0 });
		assert.strictEqual(number(run, 'count', 4), 1);
	});

	test('a reset at any time, and a register that another register clocks', () => {
		const run = logic(DIVIDER_NETLIST);
		put(run, { clk: 0, rst_n: 1 });
		tick(run);
		assert.deepStrictEqual([run.output('half'), run.output('quarter')], [X, X]);
		// The reset holds without a clock.
		put(run, { rst_n: 0 });
		assert.deepStrictEqual([run.output('half'), run.output('quarter')], [0, 0]);
		tick(run);
		assert.deepStrictEqual([run.output('half'), run.output('quarter')], [0, 0]);
		put(run, { rst_n: 1 });
		// The first halves the clock; the second changes when the first falls, in the same moment.
		const seen: string[] = [];
		for (let i = 0; i < 8; i++) {
			tick(run);
			seen.push(`${run.output('half')}${run.output('quarter')}`);
		}
		assert.deepStrictEqual(seen, ['10', '01', '11', '00', '10', '01', '11', '00']);
		// Ten rising edges of the clock, two of them before the reset was let go, and four falling edges of the first register.
		assert.strictEqual(run.edges, 14);
	});

	test('a shift register without a reset is known bit by bit, as it is written', () => {
		const run = logic(SHIFTER_NETLIST);
		put(run, { sck: 0, mosi: 0, cs_n: 1 });
		assert.deepStrictEqual([number(run, 'q', 8), run.output('any')], [undefined, X]);
		const send = (byte: number) => {
			put(run, { cs_n: 0 });
			for (let bit = 7; bit >= 0; bit--) {
				put(run, { mosi: (byte >> bit) & 1 });
				tick(run, 'sck');
			}
			put(run, { cs_n: 1 });
		};
		// Four bits in: what is shown at the end is known for those four alone.
		put(run, { cs_n: 0 });
		for (const bit of [1, 0, 1, 1]) {
			put(run, { mosi: bit });
			tick(run, 'sck');
		}
		put(run, { cs_n: 1 });
		assert.deepStrictEqual([run.output('q_0'), run.output('q_1'), run.output('q_2'), run.output('q_3'), run.output('q_4')], [1, 1, 0, 1, X]);
		// A known 1 among unknown bits is enough for an or.
		assert.strictEqual(run.output('any'), 1);
		send(0xa5);
		assert.deepStrictEqual([number(run, 'q', 8), run.output('any')], [0xa5, 1]);
		// A clock while the part is not chosen shifts nothing.
		tick(run, 'sck');
		send(0x00);
		assert.deepStrictEqual([number(run, 'q', 8), run.output('any')], [0, 0]);
	});

	test('a register begins with what the description gives it, and an input that is not known makes what follows unknown', () => {
		const run = logic(STARTED_NETLIST);
		assert.strictEqual(run.output('out'), 1);
		put(run, { clk: 0 });
		tick(run);
		assert.strictEqual(run.output('out'), 0);
		// A clock that is not known: there may have been an edge.
		put(run, { clk: X });
		assert.strictEqual(run.output('out'), X);
	});

	test('a clock that was not known and becomes known made no edge, at either level: a register keeps what it began with', () => {
		// A register on the falling edge that begins at 1, and its clock, which nothing has driven yet.
		const falling = () => logic(JSON.stringify({
			modules: {
				top: {
					ports: { clk: { direction: 'input', bits: [2] }, q: { direction: 'output', bits: [3] } },
					cells: { invert: { type: '$_NOT_', connections: { A: [3], Y: [4] } }, held: { type: '$_DFF_N_', attributes: { src: 'top.v:4.2-4.30' }, connections: { C: [2], D: [4], Q: [3] } } },
					netnames: { q: { hide_name: 0, bits: [3], attributes: { init: '1' } }, clk: { hide_name: 0, bits: [2] } }
				}
			}
		}));
		const low = falling();
		put(low, { clk: 0 });
		assert.deepStrictEqual([low.output('q'), low.edges], [1, 0]);
		// Its first real falling edge is taken.
		put(low, { clk: 1 });
		put(low, { clk: 0 });
		assert.deepStrictEqual([low.output('q'), low.edges], [0, 1]);
		const high = falling();
		put(high, { clk: 1 });
		assert.strictEqual(high.output('q'), 1);
		// A clock that was known and is lost at the level before its edge may have had one.
		put(high, { clk: X });
		assert.strictEqual(high.output('q'), X);
		// What the logic says of itself: its signals by their names, and the registers that hold no known value, with where they are written.
		assert.deepStrictEqual([high.signals, high.width('q'), high.value('q'), high.unknownInputs(), high.unknownRegisters()], [['q', 'clk'], 1, undefined, ['clk'], [{ name: 'q', source: 'top.v:4' }]]);
		const counter = logic(COUNTER_NETLIST);
		put(counter, { clk: 0, rst: 1, en: 1 });
		tick(counter);
		put(counter, { rst: 0 });
		tick(counter);
		tick(counter);
		tick(counter);
		assert.deepStrictEqual([counter.signals, counter.width('count'), counter.value('count'), counter.value('full'), counter.value('none'), counter.unknownRegisters()], [['clk', 'count', 'en', 'full', 'rst'], 4, 3, 0, undefined, []]);
	});

	test('what cannot be run is said in words: a latch, a loop, a cell of a maker, what is no netlist', () => {
		const how = `Write it with: ${BASEHALF_BOARD_LOGIC_RECIPE}`;
		assert.strictEqual(readBaseHalfBoardNetlist(LATCH_NETLIST).problem,
			`has the cell "$auto$ff.cc:337:slice$87" of the kind $_DLATCH_P_ (latch.v:3.2-5.5), a latch: a value that is kept without a clock, as when a branch of the description says nothing of a signal. A netlist that is run holds the plain gates and the clocked registers of the synthesizer's own library. Give the signal a value on every path of its block, and write the netlist again.`);
		const cells = (written: object) => JSON.stringify({ modules: { top: { ports: { a: { direction: 'input', bits: [2] }, y: { direction: 'output', bits: [3] } }, cells: written } } });
		assert.strictEqual(readBaseHalfBoardNetlist(cells({ n: { type: '$_NAND_', connections: { A: [2], B: [3], Y: [3] } } })).problem,
			'has logic that feeds itself without a register between, through 1 gates (one is "n"): such a loop has no value that can be worked out.');
		assert.strictEqual(readBaseHalfBoardNetlist(cells({ u1: { type: 'SB_LUT4', connections: { I0: [2], O: [3] } } })).problem,
			`has the cell "u1" of the kind SB_LUT4, a maker's cell, or a module that was not flattened. A netlist that is run holds the plain gates and the clocked registers of the synthesizer's own library. ${how}`);
		assert.strictEqual(readBaseHalfBoardNetlist(cells({ add: { type: '$add', connections: { A: [2], Y: [3] } } })).problem?.split(', ')[1].split('.')[0], 'a cell that was not brought down to gates');
		assert.strictEqual(readBaseHalfBoardNetlist('module top; endmodule').problem, `is not a netlist: it is not JSON. ${how}`);
		assert.strictEqual(readBaseHalfBoardNetlist('{}').problem, `is not a netlist: it has no "modules". ${how}`);
		const two = JSON.stringify({ modules: { a: {}, b: {} } });
		assert.strictEqual(readBaseHalfBoardNetlist(two).problem, 'has the modules "a", "b", and none is marked as the top: name one with "top".');
		assert.strictEqual(readBaseHalfBoardNetlist(two, 'c').problem, 'has no module named "c"; it has "a", "b".');
		assert.strictEqual(readBaseHalfBoardNetlist(two, 'b').problem, undefined);
	});

	test('logic that does not come to rest is told: two registers that clock each other', () => {
		// One register takes the rising edge and one the falling edge of a clock that is high while the two hold the same: each change of one is the other's edge.
		const run = logic(JSON.stringify({
			modules: {
				top: {
					ports: { go: { direction: 'input', bits: [2] }, q: { direction: 'output', bits: [3] } },
					cells: {
						same: { type: '$_XNOR_', connections: { A: [3], B: [4], Y: [5] } },
						clock: { type: '$_AND_', connections: { A: [5], B: [2], Y: [6] } },
						notFirst: { type: '$_NOT_', connections: { A: [3], Y: [7] } },
						notSecond: { type: '$_NOT_', connections: { A: [4], Y: [8] } },
						first: { type: '$_DFF_PN0_', connections: { C: [6], D: [7], Q: [3], R: [2] } },
						second: { type: '$_DFF_NN0_', connections: { C: [6], D: [8], Q: [4], R: [2] } }
					}
				}
			}
		}));
		// Held in reset, it rests.
		put(run, { go: 0 });
		assert.strictEqual(run.output('q'), 0);
		// Let go, it runs without end.
		run.set('go', 1);
		assert.strictEqual(run.settle(), false);
	});
});
