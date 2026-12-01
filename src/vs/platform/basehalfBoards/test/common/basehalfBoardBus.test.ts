/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfBoardChipKind, BaseHalfBoardModel, BaseHalfBoardPinState, IBaseHalfBoardCircuit, baseHalfBoardSupplyVolts } from '../../common/basehalfBoardCircuit.js';
import { readBaseHalfBoardNetlist } from '../../common/basehalfBoardLogic.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { BASEHALF_BOARD_RUN_NOT_MODELLED, BaseHalfBoardChipMaker, IBaseHalfBoardChip, IBaseHalfBoardChipEvents, runBaseHalfBoard, startBaseHalfBoardRun } from '../../common/basehalfBoardRun.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';
import { COUNTER_NETLIST } from './basehalfBoardTestNetlists.js';

suite('BaseHalf boards: the buses of a board that is run, its serial input, and what its chip measures (D165)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const chipOf = (chip: BaseHalfBoardChipKind): BaseHalfBoardModel => ({ is: 'chip', chip, clock: 1000, firmware: undefined });
	const chip = chipOf('atmega328p');
	const supply: BaseHalfBoardModel = { is: 'supply', volts: new Map([['VCC', 5], ['GND', 0]]) };
	const device = (address: number, registers: Record<number, number> = {}): BaseHalfBoardModel => ({ is: 'i2c', address, registers: new Map(Object.entries(registers).map(([register, value]) => [Number(register), value])) });
	type Parts = Record<string, [BaseHalfBoardModel, Record<string, string>]>;

	/** A circuit from parts written as their model and the net of each pin. */
	function circuit(parts: Parts): IBaseHalfBoardCircuit {
		const nets = new Set<string>();
		return {
			parts: Object.entries(parts).map(([name, [model, pins]]) => {
				Object.values(pins).forEach(net => nets.add(net));
				return { name, model, nodes: new Map(Object.entries(pins)) };
			}),
			nets: [...nets]
		};
	}

	/** A board with a sensor at 72 on the chip's I2C bus, each line held high by a resistor. */
	const board = (changes: Parts = {}) => circuit({
		J1: [supply, { VCC: '5V', GND: 'GND' }],
		U1: [chip, { VCC: '5V', GND: 'GND', PC4: 'SDA', PC5: 'SCL', PB3: 'MOSI', PB4: 'MISO' }],
		U3: [device(72, { 0: 3, 1: 128 }), { VCC: '5V', GND: 'GND', SDA: 'SDA', SCL: 'SCL' }],
		R4: [{ is: 'resistor' }, { 1: '5V', 2: 'SDA' }],
		R5: [{ is: 'resistor' }, { 1: '5V', 2: 'SCL' }],
		...changes
	});

	/** One step of a microcontroller that a test plays: at a cycle, what its pins do, and what its own hardware does, which is told the events and hears their answers. */
	interface IStep {
		readonly at: number;
		readonly pins?: Record<string, BaseHalfBoardPinState>;
		readonly does?: (events: IBaseHalfBoardChipEvents) => void;
	}

	/** A microcontroller played by a script. With `received`, it has a serial input, and what arrives there is put into that list; the receiver is on from the cycle `listens`. */
	function scripted(script: readonly IStep[], received?: number[], listens = 0): BaseHalfBoardChipMaker {
		return (_kind, _clock, _firmware, events): IBaseHalfBoardChip => {
			const states = new Map<string, BaseHalfBoardPinState>([['PC4', 'input'], ['PC5', 'input'], ['PB3', 'input'], ['PB4', 'input']]);
			let next = 0;
			// A byte that was sent arrives ten cycles after the one before it.
			const arriving: { readonly at: number; readonly byte: number }[] = [];
			const played: IBaseHalfBoardChip & { cycles: number } = {
				cycles: 0,
				pins: [...states.keys()],
				pin: name => states.get(name) ?? 'input',
				setInput: () => { },
				run: until => {
					for (; ;) {
						const step = next < script.length && script[next].at <= until ? script[next] : undefined;
						const byte = arriving.length > 0 && arriving[0].at <= until ? arriving[0] : undefined;
						if (byte && (!step || byte.at <= step.at)) {
							arriving.shift();
							played.cycles = byte.at;
							const taken = byte.at >= listens;
							if (taken) {
								received!.push(byte.byte);
							}
							events.received(byte.byte, taken);
						} else if (step) {
							next++;
							played.cycles = step.at;
							if (step.pins) {
								Object.entries(step.pins).forEach(([name, state]) => states.set(name, state));
								events.pinsChanged();
							}
							step.does?.(events);
						} else {
							break;
						}
					}
					played.cycles = until;
				},
				...received ? {
					receive: (bytes: readonly number[]) => {
						let at = Math.max(played.cycles, arriving.at(-1)?.at ?? 0);
						for (const byte of bytes) {
							at += 10;
							arriving.push({ at, byte });
						}
					}
				} : {}
			};
			return played;
		};
	}

	/** A write to an address as the chip's hardware does it: a start, the address, the bytes, the stop. Answers what was acknowledged. */
	const write = (events: IBaseHalfBoardChipEvents, address: number, bytes: readonly number[], stop = true): boolean[] => {
		events.i2cStart(100000);
		const heard = [events.i2cAddress(address, false), ...bytes.map(byte => events.i2cWrite(byte))];
		if (stop) {
			events.i2cStop();
		}
		return heard;
	};
	/** A read of so many bytes, the last not acknowledged. Answers whether the address was acknowledged, and the bytes. */
	const read = (events: IBaseHalfBoardChipEvents, address: number, count: number): [boolean, ...number[]] => {
		events.i2cStart(100000);
		const heard: [boolean, ...number[]] = [events.i2cAddress(address, true), ...Array.from({ length: count }, (_, index) => events.i2cRead(index < count - 1))];
		events.i2cStop();
		return heard;
	};
	const run = (of: IBaseHalfBoardCircuit, script: readonly IStep[], seconds = 1) => runBaseHalfBoard(of, new Uint8Array(4), scripted(script), { for: seconds, presses: [] });

	test('a transfer of the chip\'s I2C hardware is in the report with its time, its address, its bytes, and what was acknowledged, and the part answers from its registers', () => {
		const heard: unknown[] = [];
		const report = run(board(), [
			// The pointer to register 0 and, after a start without a stop, a read of two; then register 1 plus one into register 2.
			{ at: 100, does: events => heard.push(write(events, 72, [0], false), read(events, 72, 2)) },
			{ at: 200, does: events => heard.push(write(events, 72, [2, 129])) },
			// The pointer is where the write left it, at 3, which the file does not give: it holds 0. A read without the pointer set again goes on from there.
			{ at: 300, does: events => heard.push(read(events, 72, 1), write(events, 72, [1]), read(events, 72, 3)) },
			// An address nobody has: not acknowledged, and what is read from nobody is 255. That is no finding.
			{ at: 400, does: events => heard.push(write(events, 60, [7]), read(events, 60, 1)) }
		]);
		assert.deepStrictEqual(heard, [[true, true], [true, 3, 128], [true, true, true], [true, 0], [true, true], [true, 128, 129, 0], [false, false], [false, 255]]);
		assert.deepStrictEqual(report, {
			ok: true,
			ran: 1,
			chip: { part: 'U1', is: 'atmega328p', clock: 1000 },
			serial: [],
			lights: {},
			nets: {},
			i2c: {
				sda: 'U1.PC4', scl: 'U1.PC5', hertz: 100000, count: 8, transfers: [
					{ at: 0.1, address: 72, is: 'write', acknowledged: true, bytes: [0], acks: [true] },
					{ at: 0.1, address: 72, is: 'read', acknowledged: true, bytes: [3, 128], acks: [true, false] },
					{ at: 0.2, address: 72, is: 'write', acknowledged: true, bytes: [2, 129], acks: [true, true] },
					{ at: 0.3, address: 72, is: 'read', acknowledged: true, bytes: [0], acks: [false] },
					{ at: 0.3, address: 72, is: 'write', acknowledged: true, bytes: [1], acks: [true] },
					{ at: 0.3, address: 72, is: 'read', acknowledged: true, bytes: [128, 129, 0], acks: [true, true, false] },
					{ at: 0.4, address: 60, is: 'write', acknowledged: false, bytes: [7], acks: [false] },
					{ at: 0.4, address: 60, is: 'read', acknowledged: false, bytes: [255], acks: [false] }
				]
			},
			// The writes of a pointer alone wrote to no register. What the part holds at the end is said where it differs from the file.
			devices: { U3: { address: 72, addressed: 6, writes: 1, written: [{ at: 0.2, register: 2, bytes: [129] }], registers: { 2: 129 } } },
			findings: [],
			notModelled: BASEHALF_BOARD_RUN_NOT_MODELLED
		});
		// The same run again says the same.
		assert.deepStrictEqual(run(board(), [{ at: 100, does: events => write(events, 72, [2, 129]) }]), run(board(), [{ at: 100, does: events => write(events, 72, [2, 129]) }]));
	});

	test('a part keeps what is written to it, as a display\'s traffic is read: each write with its register and its bytes, the pointer going round after 255', () => {
		const frame = Array.from({ length: 300 }, (_, index) => index * 7 % 251);
		const report = run(board({ U3: [device(60), { VCC: '5V', GND: 'GND', SDA: 'SDA', SCL: 'SCL' }] }), [
			// A command to the display, then a frame of 300 bytes after the byte that says data follows.
			{ at: 10, does: events => write(events, 60, [0x00, 0xaf]) },
			{ at: 20, does: events => write(events, 60, [0x40, ...frame]) },
			// And 250 short writes: the report has the first 200 of a list, and the count.
			...Array.from({ length: 250 }, (_, index) => ({ at: 100 + index, does: (events: IBaseHalfBoardChipEvents) => { write(events, 60, [0x00, index]); } }))
		]);
		const display = report.devices!.U3;
		assert.deepStrictEqual([display.addressed, display.writes, display.written.length], [252, 252, 200]);
		assert.deepStrictEqual(display.written[0], { at: 0.01, register: 0, bytes: [0xaf] });
		// A write of more than 200 bytes has its first 200, and how many it had.
		assert.deepStrictEqual([display.written[1].at, display.written[1].register, display.written[1].bytes, display.written[1].length], [0.02, 0x40, frame.slice(0, 200), 300]);
		assert.deepStrictEqual(display.written[199], { at: 0.297, register: 0, bytes: [197] });
		const transfers = report.i2c!.transfers;
		assert.deepStrictEqual([report.i2c!.count, transfers.length, transfers[1].bytes.length, transfers[1].acks.length, transfers[1].length, transfers[0].length], [252, 200, 200, 200, 301, undefined]);
		// The frame went from register 0x40 on and round: byte 192 of it is at register 0, and the last, byte 299, at 0x40 + 299 - 256.
		assert.deepStrictEqual([display.registers![0x40 + 43], display.registers![0x40 + 44], Object.keys(display.registers!).length > 250], [frame[299], frame[44], true]);
	});

	test('a line of the bus that nothing holds high is found when the chip begins a transfer, and no part answers until it is held', () => {
		// The two resistors lead nowhere.
		const bare = board({ R4: [{ is: 'resistor' }, { 1: '5V', 2: 'SPARE1' }], R5: [{ is: 'resistor' }, { 1: '5V', 2: 'SPARE2' }] });
		const heard: unknown[] = [];
		const script: IStep[] = [
			{ at: 250, does: events => heard.push(read(events, 72, 1)) },
			// The firmware turns on the pull-up of each pin, which is weak and holds the line: the part answers.
			{ at: 500, pins: { PC4: 'pullup', PC5: 'pullup' }, does: events => heard.push(read(events, 72, 1)) }
		];
		const report = run(bare, script);
		assert.deepStrictEqual(heard, [[false, 255], [true, 3]]);
		assert.deepStrictEqual([report.ok, report.findings], [false, [
			{ kind: 'no pull-up', where: 'U1.PC4', at: 0.25, message: 'U1.PC4, the SDA of the I2C bus, is on the net "SDA", which nothing holds high: a line of this bus is only ever pulled low, so it needs a resistor from its net to a high level. No part answers on the bus until it has one.' },
			{ kind: 'no pull-up', where: 'U1.PC5', at: 0.25, message: 'U1.PC5, the SCL of the I2C bus, is on the net "SCL", which nothing holds high: a line of this bus is only ever pulled low, so it needs a resistor from its net to a high level. No part answers on the bus until it has one.' }
		]]);
		assert.deepStrictEqual([report.i2c!.transfers.map(transfer => transfer.acknowledged), report.devices!.U3.addressed], [[false, true], 1]);
		// A runner says it as it is found, at the chip's pin.
		const runner = startBaseHalfBoardRun(bare, new Uint8Array(4), scripted(script));
		runner.advance(0.2);
		assert.strictEqual(runner.findings.length, 0);
		runner.advance(0.3);
		assert.deepStrictEqual(runner.findings.map(finding => [finding.kind, finding.where, finding.at, finding.pins]), [['no pull-up', 'U1.PC4', 0.25, ['U1.PC4']], ['no pull-up', 'U1.PC5', 0.25, ['U1.PC5']]]);
		// One line without its resistor is one finding.
		assert.deepStrictEqual(run(board({ R5: [{ is: 'resistor' }, { 1: '5V', 2: 'SPARE' }] }), script).findings.map(finding => [finding.kind, finding.where]), [['no pull-up', 'U1.PC5']]);
		// A bus with no part of the circuit on its lines leads off the board: what holds it there is not the board's, and a scan of it finds nobody.
		const off = run(circuit({ J1: [supply, { VCC: '5V', GND: 'GND' }], U1: [chip, { VCC: '5V', GND: 'GND', PC4: 'SDA', PC5: 'SCL' }] }), script);
		assert.deepStrictEqual([off.ok, off.findings, off.i2c!.transfers.map(transfer => [transfer.acknowledged, transfer.bytes]), off.devices], [true, [], [[false, [255]], [false, [255]]], undefined]);
	});

	test('a part whose lines are swapped, on other nets, or in none is found before the run, and never answers', () => {
		const heard: unknown[] = [];
		const script: IStep[] = [{ at: 100, does: events => heard.push(read(events, 72, 1)) }];
		const swapped = startBaseHalfBoardRun(board({ U3: [device(72, { 0: 3 }), { VCC: '5V', GND: 'GND', SDA: 'SCL', SCL: 'SDA' }] }), new Uint8Array(4), scripted(script));
		// Before any time has passed, at the pins of the part, and at 0, since the board is so from its start (D175).
		assert.deepStrictEqual(swapped.findings, [{
			kind: 'not on the bus', where: 'U3.SDA', at: 0, pins: ['U3.SDA', 'U3.SCL'],
			message: 'The two lines of "U3" are swapped: its SDA is on the net "SCL", where U1.PC5, the SCL of the bus, is, and its SCL is on the net "SDA", where U1.PC4, the SDA of the bus, is. "U3" is not on the bus and never answers.'
		}]);
		swapped.advance(1);
		const report = swapped.report();
		assert.deepStrictEqual([heard, report.ok, report.findings.length, report.i2c!.transfers[0].acknowledged, report.devices!.U3], [[[false, 255]], false, 1, false, { address: 72, addressed: 0, writes: 0, written: [] }]);

		// Its SDA on another net, and its SCL in no net of the file.
		const other = run(board({ U3: [device(72), { VCC: '5V', GND: 'GND', SDA: 'SPARE', SCL: '~U3.SCL' }] }), script);
		assert.deepStrictEqual(other.findings, [
			{ kind: 'not on the bus', where: 'U3.SDA', at: 0, message: 'U3.SDA is on the net "SPARE", and U1.PC4, the SDA of the bus, is on the net "SDA". "U3" is not on the bus and never answers.' },
			{ kind: 'not on the bus', where: 'U3.SCL', at: 0, message: 'U3.SCL is in no net, and U1.PC5, the SCL of the bus, is on the net "SCL". "U3" is not on the bus and never answers.' }
		]);
		// The chip's own pin in no net: the part is on a net the bus is not on.
		const loose = run(board({ U1: [chip, { VCC: '5V', GND: 'GND', PC5: 'SCL' }] }), script);
		assert.deepStrictEqual(loose.findings.map(finding => [finding.kind, finding.where, finding.message]), [['not on the bus', 'U3.SDA', 'U3.SDA is on the net "SDA", and U1.PC4, the SDA of the bus, is in no net. "U3" is not on the bus and never answers.']]);
	});

	test('two parts with one address are found before the run, and a part without power answers nothing', () => {
		const heard: unknown[] = [];
		const script: IStep[] = [{ at: 100, does: events => heard.push(write(events, 72, [0, 0x0f]), write(events, 72, [1], false), read(events, 72, 1)) }];
		const lines = { VCC: '5V', GND: 'GND', SDA: 'SDA', SCL: 'SCL' };
		const two = run(board({ U3: [device(72, { 1: 0b1100 }), lines], U4: [device(72, { 1: 0b1010 }), lines], U5: [device(73), lines] }), script);
		assert.deepStrictEqual(two.findings, [{ kind: 'same address', where: 'U4', at: 0, message: '"U4" and "U3" both have the address 72 (0x48) on the bus of "U1": both answer at once, and what the chip reads is the two mixed.' }]);
		// Both take what is written, and what is read has only the bits both have.
		assert.deepStrictEqual([heard, two.devices!.U3.registers, two.devices!.U4.registers, two.devices!.U5.addressed], [[[true, true, true], [true, true], [true, 0b1000]], { 0: 0x0f }, { 0: 0x0f }, 0]);

		// The supply pin of the part in no net: it is on the bus, and answers nothing.
		const dark = run(board({ U3: [device(72, { 0: 3 }), { GND: 'GND', SDA: 'SDA', SCL: 'SCL' }] }), [{ at: 100, does: events => heard.push(read(events, 72, 1)) }]);
		assert.deepStrictEqual([heard.at(-1), dark.findings, dark.devices!.U3.addressed], [[false, 255], [{ kind: 'no power', where: 'U3.VCC', at: 0, message: 'U3.VCC does not reach a high level, so the part on the I2C bus has no power and does not run.' }], 0]);
	});

	test('a part on the bus behind a key answers nothing while it has no power, and from its power on answers from the registers its file gives (D187)', () => {
		const heard: unknown[] = [];
		const keyed = board({ U3: [device(72, { 0: 3 }), { VCC: 'KEYED', GND: 'GND', SDA: 'SDA', SCL: 'SCL' }], SW9: [{ is: 'button' }, { 1: '5V', 2: 'KEYED' }] });
		const runner = startBaseHalfBoardRun(keyed, new Uint8Array(4), scripted([{ at: 100, does: events => heard.push(read(events, 72, 1)) }, { at: 300, does: events => heard.push(read(events, 72, 1)) }]));
		runner.advance(0.2);
		runner.press('SW9');
		runner.advance(0.4);
		const report = runner.report();
		// Addressed once: the read without its power was acknowledged by no part.
		assert.deepStrictEqual([heard, report.findings, report.devices!.U3.addressed], [[[false, 255], [true, 3]], [], 1]);
	});

	test('a part on a board whose chip has no I2C hardware that is run, or that has no chip, is never addressed, and the report says so beside it', () => {
		const lines = { VCC: '5V', GND: 'GND', SDA: 'SDA', SCL: 'SCL' };
		const tiny = run(circuit({ J1: [supply, { VCC: '5V', GND: 'GND' }], U1: [chipOf('attiny85'), { VCC: '5V', GND: 'GND', PB0: 'SDA', PB2: 'SCL' }], U3: [device(72), lines] }), []);
		assert.deepStrictEqual([tiny.ok, tiny.findings, tiny.i2c, tiny.devices], [true, [], undefined, {
			U3: { address: 72, addressed: 0, writes: 0, written: [], note: 'An attiny85 is run without I2C hardware of its own, so "U3" is never addressed: a bus that firmware makes by toggling pins is not decoded.' }
		}]);
		// Logic and a clock with no microcontroller.
		const logic = circuit({
			J1: [supply, { VCC: '5V', GND: 'GND' }],
			X1: [{ is: 'clock', hertz: 1000 }, { VCC: '5V', GND: 'GND', OUT: 'CLK' }],
			U1: [{ is: 'logic', netlist: 'counter.json', top: undefined }, { VCC: '5V', GND: 'GND', clk: 'CLK', rst: '5V', en: '5V' }],
			U3: [device(72), lines]
		});
		const alone = runBaseHalfBoard(logic, undefined, () => assert.fail('the board has no chip'), { for: 0.01, presses: [] }, { netlists: new Map([['U1', readBaseHalfBoardNetlist(COUNTER_NETLIST).netlist!]]) });
		assert.deepStrictEqual([alone.findings, alone.devices], [[], { U3: { address: 72, addressed: 0, writes: 0, written: [], note: 'The board has no microcontroller, so "U3" is never addressed.' } }]);
	});

	test('a byte of the chip\'s SPI hardware is in the report with its time and the byte that came in, which is what the net of MISO gives', () => {
		const heard: number[] = [];
		const script: IStep[] = [
			{ at: 10, does: events => heard.push(events.spi(0x9f, 1000000), events.spi(0xa5, 1000000)) },
			{ at: 20, does: events => heard.push(events.spi(0x00, 250000)) }
		];
		// MISO on a resistor to the supply reads all ones.
		const pulled = run(board({ R6: [{ is: 'resistor' }, { 1: '5V', 2: 'MISO' }] }), script);
		assert.deepStrictEqual([heard.splice(0), pulled.spi], [[255, 255, 255], {
			mosi: 'U1.PB3', miso: 'U1.PB4', sck: 'U1.PB5', hertz: 250000, mode: 0, count: 3,
			bytes: [{ at: 0.01, out: 0x9f, in: 255 }, { at: 0.01, out: 0xa5, in: 255 }, { at: 0.02, out: 0, in: 255 }]
		}]);
		// A net that nothing holds, and one held low, read 0.
		assert.deepStrictEqual([run(board(), script).spi!.bytes.map(byte => byte.in), heard.splice(0)], [[0, 0, 0], [0, 0, 0]]);
		assert.deepStrictEqual(run(board({ R6: [{ is: 'resistor' }, { 1: 'GND', 2: 'MISO' }] }), script).spi!.bytes.map(byte => byte.in), [0, 0, 0]);
		// MOSI and MISO as one net: what goes out comes in.
		heard.splice(0);
		const looped = run(board({ U1: [chip, { VCC: '5V', GND: 'GND', PC4: 'SDA', PC5: 'SCL', PB3: 'LOOP', PB4: 'LOOP' }] }), script);
		assert.deepStrictEqual([heard, looped.spi!.bytes.map(byte => byte.in), looped.ok], [[0x9f, 0xa5, 0], [0x9f, 0xa5, 0], true]);
		// More than 200 bytes: the first 200, and the count.
		const many = run(board(), Array.from({ length: 300 }, (_, index) => ({ at: index, does: (events: IBaseHalfBoardChipEvents) => { events.spi(index & 0xff, 1000000); } })));
		assert.deepStrictEqual([many.spi!.count, many.spi!.bytes.length, many.spi!.bytes[199]], [300, 200, { at: 0.199, out: 199, in: 0 }]);
		// A board whose chip sends nothing on a bus has neither in its report.
		const quiet = run(board(), []);
		assert.deepStrictEqual([quiet.i2c, quiet.spi, quiet.analog, quiet.serialIn], [undefined, undefined, undefined, undefined]);
	});

	test('what the chip measures is the voltage the request gives, against the supply the board gives or a reference of the chip\'s own', () => {
		const heard: number[] = [];
		const script: IStep[] = [
			{ at: 10, does: events => heard.push(events.measure('PC0', undefined, 1024)) },
			// Against 1.1 V inside the chip, and a voltage inside the chip against the supply.
			{ at: 20, does: events => heard.push(events.measure('PC0', 1.1, 1024), events.measure(1.1, undefined, 1024)) },
			{ at: 30, does: events => heard.push(events.measure('PC1', undefined, 1024)) }
		];
		const given = (of: IBaseHalfBoardCircuit, analog: Record<string, number>) => runBaseHalfBoard(of, new Uint8Array(4), scripted(script), { for: 1, presses: [], analog: new Map(Object.entries(analog)) });
		// 5 V of supply: 1.65 V is 337 of 1024, and against 1.1 V it is at the top. The 1.1 V inside the chip is 225, and is no pin of the report.
		const five = given(board(), { 'U1.PC0': 1.65, 'U1.PC2': 2 });
		assert.deepStrictEqual([heard.splice(0), five.ok, five.findings, five.analog], [[337, 1023, 225, 0], true, [], {
			'U1.PC0': { volts: 1.65, against: 1.1, times: 2, reads: 1023 },
			// A pin that was given a voltage and never measured.
			'U1.PC2': { volts: 2, times: 0 },
			// A pin that was measured and given none reads 0, which the report says once, and which is no finding.
			'U1.PC1': { against: 5, times: 1, reads: 0, note: 'No voltage was given for U1.PC1, so it reads 0: give one with "analog" in the request, as { "U1.PC1": 1.65 }.' }
		}]);
		// Behind a regulator of 3.3 V the same voltage is half of the supply: 512.
		const regulated = circuit({
			J1: [{ is: 'supply', volts: new Map([['VBUS', 5], ['GND', 0]]) }, { VBUS: 'VBUS', GND: 'GND' }],
			U2: [{ is: 'regulator', volts: 3.3 }, { VIN: 'VBUS', GND: 'GND', VOUT: '3V3' }],
			U1: [chip, { VCC: '3V3', GND: 'GND' }]
		});
		given(regulated, { 'U1.PC0': 1.65 });
		assert.strictEqual(heard.splice(0)[0], 512);
		// The supply's voltage is found at the supply's pin, at a regulator's output, and behind a resistor; a net that neither holds has none.
		assert.deepStrictEqual([baseHalfBoardSupplyVolts(regulated, 'VBUS'), baseHalfBoardSupplyVolts(regulated, '3V3'), baseHalfBoardSupplyVolts(board(), 'SDA'), baseHalfBoardSupplyVolts(board(), 'GND'), baseHalfBoardSupplyVolts(board(), 'MISO')], [5, 3.3, 5, undefined, undefined]);
		// A voltage at the supply or above it reads the most.
		given(board(), { 'U1.PC0': 5 });
		assert.strictEqual(heard.splice(0)[0], 1023);
	});

	test('text sent to the chip\'s serial input arrives byte by byte, and the report says how many of each text the receiver took', () => {
		const received: number[] = [];
		const report = runBaseHalfBoard(board(), new Uint8Array(4), scripted([], received, 150), { for: 1, presses: [], serial: [{ at: 0.2, text: 'on\n' }, { at: 0.1, text: 'hi' }, { at: 0.985, text: 'late' }, { at: 2, text: 'never' }] });
		// The receiver is on from 0.15 s: the first text arrives at 0.11 and 0.12 and is lost. The text at 0.985 has one byte in when the run ends, and the one after the end is not sent.
		assert.deepStrictEqual([String.fromCharCode(...received), report.serialIn, report.ok], ['on\nl', [
			{ pin: 'U1.PD0', at: 0.1, text: 'hi', taken: 0 },
			{ pin: 'U1.PD0', at: 0.2, text: 'on\n', taken: 3 },
			{ pin: 'U1.PD0', at: 0.985, text: 'late', taken: 1 }
		], true]);
		// A runner is sent text at any moment. A chip without a serial input takes none, and neither does a board whose chip has no power.
		const runner = startBaseHalfBoardRun(board(), new Uint8Array(4), scripted([], received));
		runner.advance(0.5);
		received.splice(0);
		assert.strictEqual(runner.send('aé'), true);
		runner.advance(0.6);
		assert.deepStrictEqual([received, runner.report().serialIn], [[0x61, 0xe9], [{ pin: 'U1.PD0', at: 0.5, text: 'aé', taken: 2 }]]);
		assert.strictEqual(startBaseHalfBoardRun(board(), new Uint8Array(4), scripted([])).send('a'), false);
		assert.strictEqual(startBaseHalfBoardRun(board({ U1: [chip, { GND: 'GND' }] }), new Uint8Array(4), scripted([], received)).send('a'), false);
		assert.strictEqual(startBaseHalfBoardRun(circuit({ J1: [supply, { VCC: '5V', GND: 'GND' }], U1: [chipOf('attiny85'), { VCC: '5V', GND: 'GND' }] }), new Uint8Array(4), scripted([], received)).send('a'), false);
	});

	test('a board file says a part on the I2C bus by its address and its registers, in tens or in sixteens', () => {
		const part = (model: string, pins = '{ "SDA": 1, "SCL": 2, "GND": 3, "VCC": 4 }') => readBaseHalfBoard(`{ "board": 1, "outline": { "rect": [20, 20] }, "parts": [ { "name": "U3", "footprint": "sot223", "at": [0, 0], "pins": ${pins}, "model": ${model} } ], "nets": [] }`, testFootprints);
		const read = part('{ "is": "i2c", "address": "0x48", "registers": { "0": 25, "0x0F": "0x33", "16": 255 } }');
		const model = read.board?.parts[0].model;
		assert.deepStrictEqual([read.errors, model?.is === 'i2c' && [model.address, [...model.registers]]], [undefined, [72, [[0, 25], [15, 0x33], [16, 255]]]]);
		const plain = part('{ "is": "i2c", "address": 60 }').board?.parts[0].model;
		assert.deepStrictEqual(plain?.is === 'i2c' && [plain.address, plain.registers.size], [60, 0]);
		const errors = (model: string, pins?: string) => part(model, pins).errors?.map(error => [error.path, error.message]);
		assert.deepStrictEqual(errors('"i2c"'), [['parts[0].model', 'A part on the I2C bus says its address: { "is": "i2c", "address": 72, "registers": { "0": 25 } }, or the address a pin of it sets, as "address": { "pin": "AD0", "low": "0x68", "high": "0x69" }.']]);
		// The eight bits a data sheet prints are not the address.
		assert.deepStrictEqual(errors('{ "is": "i2c", "address": "0x90" }'), [['parts[0].model.address', '"address" is the seven bits of the part\'s address, from 8 to 119, as a number or as a text in sixteens ("0x48"); 144 may be the eight bits a data sheet prints, with the bit for read or write: the seven bits are 72.']]);
		assert.deepStrictEqual(errors('{ "is": "i2c", "address": 3 }'), [['parts[0].model.address', '"address" is the seven bits of the part\'s address, from 8 to 119, as a number or as a text in sixteens ("0x48").']]);
		assert.deepStrictEqual(errors('{ "is": "i2c", "address": "seventy" }')?.[0][0], 'parts[0].model.address');
		assert.deepStrictEqual(errors('{ "is": "i2c", "address": 72, "registers": { "first": 1 } }'), [['parts[0].model.registers.first', 'A register is named by its number from 0 to 255, in tens or in sixteens ("0x0F"); "first" is neither.']]);
		assert.deepStrictEqual(errors('{ "is": "i2c", "address": 72, "registers": { "16": 1, "0x10": 2 } }'), [['parts[0].model.registers.0x10', 'The register 16 is given twice.']]);
		assert.deepStrictEqual(errors('{ "is": "i2c", "address": 72, "registers": { "0": 256 } }'), [['parts[0].model.registers.0', 'A register holds one byte: a whole number from 0 to 255, or a text in sixteens ("0x80"), or it is an object of what its data sheet says of it: { "0x75": { "name": "WHO_AM_I", "holds": "0x68", "only": "read" }, "0x1C": { "name": "ACCEL_CONFIG", "fields": { "AFS_SEL": [4, 3] } } }.']]);
		assert.deepStrictEqual(errors('{ "is": "i2c", "address": 72, "registers": [1, 2] }'), [['parts[0].model.registers', '"registers" gives the part\'s registers, each by its number, as the byte it holds or as what its data sheet\'s register map says of it: { "0x75": { "name": "WHO_AM_I", "holds": "0x68", "only": "read" }, "0x1C": { "name": "ACCEL_CONFIG", "fields": { "AFS_SEL": [4, 3] } } }.']]);
		assert.deepStrictEqual(errors('{ "is": "i2c", "address": 72, "speed": 1 }'), [['parts[0].model.speed', '"speed" is not a field here. The fields are "is", "address", "registers", "pointer", "senses", "multiple", "hertz", "ready", "resets", "body", "amps", "counts", "crystal", "battery", "outputs", "alarms", "notRun", "time".']]);
		assert.deepStrictEqual(errors('{ "is": "i2c", "address": 72 }', '{ "SDA": 1, "GND": 3, "VCC": 4 }'), [['parts[0].model', 'A part on the I2C bus needs the pin "SCL", and the part has none of that name: name it in "pins".']]);
	});

	test('a part on the I2C bus, a clock, a reset, and logic say the current they draw from their supply, larger than 0 (D175)', () => {
		const modelOf = (model: string, pins: string) => readBaseHalfBoard(`{ "board": 1, "outline": { "rect": [20, 20] }, "parts": [ { "name": "U3", "footprint": "sot223", "at": [0, 0], "pins": ${pins}, "model": ${model} } ], "nets": [] }`, testFootprints);
		const bus = '{ "SDA": 1, "SCL": 2, "GND": 3, "VCC": 4 }', out = '{ "OUT": 1, "GND": 3, "VCC": 4 }';
		const amps = [
			modelOf('{ "is": "i2c", "address": 72, "amps": 0.0001 }', bus),
			modelOf('{ "is": "clock", "hertz": 1000, "amps": 0.002 }', out),
			modelOf('{ "is": "reset", "seconds": 0.01, "amps": 0.00002 }', out),
			modelOf('{ "is": "logic", "netlist": "top.json", "amps": 0.0005 }', '{ "GND": 3, "VCC": 4 }')
		].map(read => (read.board?.parts[0].model as { readonly amps?: number } | undefined)?.amps);
		assert.deepStrictEqual(amps, [0.0001, 0.002, 0.00002, 0.0005]);
		// Without it the model has none, and the part draws the round figure where the currents are worked out.
		assert.strictEqual((modelOf('{ "is": "i2c", "address": 72 }', bus).board?.parts[0].model as { readonly amps?: number }).amps, undefined);
		assert.deepStrictEqual(modelOf('{ "is": "i2c", "address": 72, "amps": 0 }', bus).errors?.map(error => [error.path, error.message]), [['parts[0].model.amps', '"amps" is larger than 0; it is 0.']]);
		assert.deepStrictEqual(modelOf('{ "is": "clock", "hertz": 1000, "amps": -1 }', out).errors?.map(error => [error.path, error.message]), [['parts[0].model.amps', '"amps" is larger than 0; it is -1.']]);
	});
});
