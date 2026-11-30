/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfBoardModel } from '../../common/basehalfBoardCircuit.js';
import { BaseHalfBoardChipMaker, IBaseHalfBoardChip, runBaseHalfBoard, startBaseHalfBoardRun } from '../../common/basehalfBoardRun.js';
import { baseHalfBoardSerialLines, baseHalfBoardSerialListLines, IBaseHalfBoardLinesSend, readBaseHalfBoardSerialEntry } from '../../common/basehalfBoardSerialHost.js';
import { circuitOf } from './basehalfBoardTestPlayed.js';

/**
 * Lines sent to a board's serial port a line at a time, as a host sends a
 * printer its G-code (docs/specs/board-running.md, "A line at a time, as a
 * host sends", criterion 75, D190): a microcontroller played by a script
 * that takes a byte every 100 microseconds, works on each line for a time,
 * and answers it, sending a byte every 100 microseconds.
 */
suite('BaseHalf boards: lines sent a line at a time, each after the board answers the one before (D190)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const chipModel: BaseHalfBoardModel = { is: 'chip', chip: 'atmega328p', clock: 1_000_000, firmware: undefined };
	const firmware = new Uint8Array(2);
	const board = () => circuitOf({
		J1: [{ is: 'supply', volts: new Map([['V', 5], ['GND', 0]]) }, { V: '5V', GND: 'GND' }],
		U1: [chipModel, { VCC: '5V', GND: 'GND', PD0: 'RX', PD1: 'TX' }]
	});

	/**
	 * A chip whose serial port takes a byte every 100 cycles of its clock of
	 * 1 MHz and sends one as often: it says `start` when it starts, and
	 * answers each line it took as `answer` says, after the time `answer`
	 * gives, or not at all.
	 */
	const answering = (answer: (line: string, count: number) => { readonly after: number; readonly text: string } | undefined, start = 'start\n'): BaseHalfBoardChipMaker => (_kind, _clock, _firmware, events): IBaseHalfBoardChip => {
		const arriving: number[] = [];
		const sending: number[] = [...start].map(letter => letter.charCodeAt(0));
		const later: { at: number; text: string }[] = [];
		let cycles = 0, next = 0, line = '', count = 0;
		return {
			get cycles() {
				return cycles;
			},
			pins: ['PD0', 'PD1'],
			pin: name => name === 'PD1' ? 'high' : 'input',
			setInput: () => undefined,
			receive: bytes => {
				arriving.push(...bytes);
			},
			run: until => {
				for (; next <= until; next += 100) {
					cycles = next;
					const byte = arriving.shift();
					if (byte !== undefined) {
						events.received(byte, true, 0);
						if (byte === 0x0a) {
							const said = answer(line, ++count);
							if (said) {
								later.push({ at: next + said.after * 1e6, text: said.text });
							}
							line = '';
						} else {
							line += String.fromCharCode(byte);
						}
					}
					while (later.length > 0 && later[0].at <= next) {
						sending.push(...[...later.shift()!.text].map(letter => letter.charCodeAt(0)));
					}
					const out = sending.shift();
					if (out !== undefined) {
						events.serial('PD1', 9600, out);
					}
				}
				cycles = Math.max(cycles, until);
			}
		};
	};
	const ok = (after = 0.005) => () => ({ after, text: 'ok\n' });
	const lines = (...texts: string[]): Omit<IBaseHalfBoardLinesSend, 'at'> => ({ lines: baseHalfBoardSerialListLines(texts), after: 'ok' });

	test('each line goes when the line feed of the answer to the one before comes, and the report says when each was sent and answered', () => {
		const report = runBaseHalfBoard(board(), firmware, answering(ok()), { for: 0.2, presses: [], serial: [{ at: 0.01, ...lines('G28', 'G1 X10', 'M84') }] });
		const streamed = report.streamed![0];
		// "G28\n" is four bytes, taken from 100 microseconds after it was sent, its line feed at 400; the answer begins 5 ms after
		// that line feed, and its own line feed comes 200 microseconds after it began.
		assert.deepStrictEqual(streamed, {
			pin: 'U1.PD0', after: 'ok', sent: 3, unsent: 0,
			lines: [
				{ line: 1, text: 'G28', at: 0.01, answered: 0.0156 },
				{ line: 2, text: 'G1 X10', at: 0.0156, answered: 0.0215 },
				{ line: 3, text: 'M84', at: 0.0215, answered: 0.0271 }
			]
		});
		// The lines are not in what was sent at a time, and the board said its start and three answers.
		assert.deepStrictEqual([report.serialIn, report.serial[0].text, report.ok], [undefined, 'start\nok\nok\nok\n', true]);
		// A runner advanced in many pieces sends them at the same moments.
		const runner = startBaseHalfBoardRun(board(), firmware, answering(ok()));
		runner.advance(0.01);
		runner.stream(lines('G28', 'G1 X10', 'M84'));
		for (let time = 0.01; time < 0.2; time += 0.0007) {
			runner.advance(Math.min(0.2, time));
		}
		runner.advance(0.2);
		assert.deepStrictEqual(runner.report().streamed, report.streamed);
	});

	test('an answer is a line that ends after the line it answers was sent, and begins with the text, also after a carriage return', () => {
		// The board says "ok" by itself at its start, before anything is sent, and answers with "ok T:25" and a carriage return.
		const report = runBaseHalfBoard(board(), firmware, answering(() => ({ after: 0.002, text: 'ok T:25\r\n' }), 'ok\n'), { for: 0.1, presses: [], serial: [{ at: 0.02, ...lines('M105', 'M105') }] });
		const streamed = report.streamed![0];
		assert.deepStrictEqual(streamed.lines.map(line => [line.at, line.answered]), [[0.02, 0.0233], [0.0233, 0.0266]]);
		// A line of the board that does not begin with the text is no answer: the line waits.
		const not = runBaseHalfBoard(board(), firmware, answering(() => ({ after: 0.002, text: 'Error: unknown\n' })), { for: 0.1, presses: [], serial: [{ at: 0.02, ...lines('M999', 'M105') }] });
		assert.deepStrictEqual([not.streamed![0].sent, not.streamed![0].unsent, not.streamed![0].waiting, not.findings], [1, 1, { line: 1, text: 'M999', at: 0.02 }, []]);
	});

	test('a wait that runs out is "no answer" at the port at its moment, and no line after it is sent, even where an answer comes later', () => {
		// The second line is answered 80 ms after it came, later than its wait of 50 ms.
		const slow = answering((_line, count) => ({ after: count === 2 ? 0.08 : 0.005, text: 'ok\n' }));
		const report = runBaseHalfBoard(board(), firmware, slow, { for: 0.3, presses: [], serial: [{ at: 0.01, ...lines('G28', 'G4 P80', 'M84'), wait: 0.05, file: 'job.gcode' }] });
		const streamed = report.streamed![0];
		assert.deepStrictEqual([streamed.file, streamed.sent, streamed.unsent, streamed.waiting], ['job.gcode', 2, 1, { line: 2, text: 'G4 P80', at: 0.0156, ranOut: 0.0656 }]);
		assert.deepStrictEqual(report.findings.map(finding => [finding.kind, finding.where, finding.at]), [['no answer', 'U1.PD0', 0.0656]]);
		assert.strictEqual(report.findings[0].message, 'Line 2 of job.gcode, "G4 P80", was sent to U1.PD0 at 0.0156 s, and no line that begins with "ok" came back within 0.05 s: the 1 line after it was not sent. A firmware that answers each line it takes with a line that begins so, or a longer "wait", lets them go.');
		assert.strictEqual(report.ok, false);
		// Without a wait, the line waits to the end of the run: it is waiting, and nothing is found.
		const plain = runBaseHalfBoard(board(), firmware, answering((_line, count) => count === 2 ? undefined : { after: 0.005, text: 'ok\n' }), { for: 0.3, presses: [], serial: [{ at: 0.01, ...lines('G28', 'G4', 'M84') }] });
		assert.deepStrictEqual([plain.streamed![0].waiting, plain.findings, plain.ok], [{ line: 2, text: 'G4', at: 0.0156 }, [], true]);
		// The moment the wait ran out is the same however the runner is advanced.
		const runner = startBaseHalfBoardRun(board(), firmware, slow);
		runner.advance(0.01);
		runner.stream({ ...lines('G28', 'G4 P80', 'M84'), wait: 0.05, file: 'job.gcode' });
		for (let time = 0.01; time < 0.3; time += 0.013) {
			runner.advance(Math.min(0.3, time));
		}
		runner.advance(0.3);
		const pieces = runner.report();
		assert.deepStrictEqual([pieces.streamed, pieces.findings], [report.streamed, report.findings]);
	});

	test('a stop sends no more, a line of spaces is not sent, and the runner says where the sending stands', () => {
		const runner = startBaseHalfBoardRun(board(), firmware, answering(ok()));
		runner.advance(0.01);
		assert.strictEqual(runner.stream({ lines: baseHalfBoardSerialLines('G28\n   \nG1 X1\r\nM84\n'), after: 'ok' }), true);
		assert.deepStrictEqual(runner.streams, [{ pin: 'U1.PD0', sent: 1, lines: 3, waiting: { line: 1, text: 'G28' } }]);
		runner.advance(0.018);
		// The blank second line is left out: the third goes after the first's answer.
		assert.deepStrictEqual(runner.streams, [{ pin: 'U1.PD0', sent: 2, lines: 3, waiting: { line: 3, text: 'G1 X1' } }]);
		runner.stopStream();
		runner.advance(0.1);
		assert.deepStrictEqual(runner.streams, [{ pin: 'U1.PD0', sent: 2, lines: 3, waiting: { line: 3, text: 'G1 X1' }, ended: 'stopped' }]);
		const report = runner.report();
		assert.deepStrictEqual([report.streamed![0].sent, report.streamed![0].unsent, report.findings], [2, 1, []]);
		// A port that is no port of the chip takes nothing; a new sending to a port stops the one that goes there.
		const other = startBaseHalfBoardRun(board(), firmware, answering(ok()));
		assert.strictEqual(other.stream(lines('G28'), 'PB0'), false);
		other.stream(lines('G28', 'G1'));
		other.stream(lines('M84'));
		other.advance(0.05);
		assert.deepStrictEqual(other.streams.map(stream => [stream.sent, stream.ended]), [[1, 'stopped'], [1, 'answered']]);
	});

	test('the lines of a text and a file, and each entry of "serial" read with each wrong field refused in words', () => {
		assert.deepStrictEqual(baseHalfBoardSerialLines('G90\r\n\n \t\nG28 ; home\nM84'), [{ line: 1, text: 'G90' }, { line: 4, text: 'G28 ; home' }, { line: 5, text: 'M84' }]);
		assert.deepStrictEqual(baseHalfBoardSerialListLines(['G28', ' ', 'M84']), [{ line: 1, text: 'G28' }, { line: 3, text: 'M84' }]);
		assert.deepStrictEqual(readBaseHalfBoardSerialEntry({ board: 'pcb', at: 0.05, file: 'square.gcode', after: 'ok', wait: 30, pin: 'U1.PE0' }, true).entry, { at: 0.05, pin: 'U1.PE0', board: 'pcb', after: 'ok', wait: 30, is: 'file', file: 'square.gcode' });
		assert.deepStrictEqual(readBaseHalfBoardSerialEntry({ at: 0, lines: ['G28'] }, false).entry, { at: 0, is: 'lines', lines: ['G28'] });
		const problem = (one: unknown, world = false) => readBaseHalfBoardSerialEntry(one, world).problem;
		assert.deepStrictEqual([
			problem({ at: 0 }),
			problem({ at: 0, text: 'a', file: 'b' }),
			problem({ at: 0, lines: ['G28\nG1'] }),
			problem({ at: 0, lines: [] }),
			problem({ at: 0, text: 'G28', after: '' }),
			problem({ at: 0, text: 'G28', wait: 3 }),
			problem({ at: 0, text: 'G28', after: 'ok', wait: 0 }),
			problem({ at: 0, text: 'G28', board: 'pcb' }),
			problem({ at: -1, text: 'G28', board: 'pcb' }, true)
		], [
			'A text of "serial" gives one of "text", the text itself, "lines", a list of lines, and "file", a file of text from the folder the command runs in.',
			'A text of "serial" gives one of "text", the text itself, "lines", a list of lines, and "file", a file of text from the folder the command runs in, and this one gives "text" and "file".',
			'A line of "lines" is one line, without its line feed, and "G28\\nG1" holds a line feed or a carriage return: give each line apart.',
			'"lines" of "serial" is a list of the lines sent, each a text without its line feed: ["G28", "G1 Z5 F600"].',
			'"after" is the text a line of the board\'s answer begins with, as "ok", after which the next line is sent: a text of one line, not empty.',
			'"wait" is how long a line sent a line at a time waits for its answer, and goes with "after", the text the answer begins with.',
			'"wait" is the most a line waits for its answer, in seconds from when it was sent: a number above 0.',
			'"board" is no field of a text of "serial": its fields are "at", "text", "lines", "file", "after", "wait", "pin".',
			'"serial" is a list of texts sent to a board\'s serial input, each with the board\'s object, when, in seconds, and the text: [{"board": "pcb", "at": 0.2, "text": "go\\n"}].'
		]);
	});
});
