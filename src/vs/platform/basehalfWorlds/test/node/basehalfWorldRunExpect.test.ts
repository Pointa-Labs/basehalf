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
import { IBaseHalfWorldRunExpected, readBaseHalfWorldExpectations } from '../../../basehalfBoards/common/basehalfWorldRunExpect.js';
import { runBaseHalfWorldCommand } from '../../node/basehalfWorldCommand.js';
import { CONVEYOR_FIRMWARE } from './basehalfWorldRunFirmware.js';

/**
 * What a run is expected to do (docs/specs/world-running.md, "What a run is
 * expected to do", criteria 71 to 74, D249): the request's `expect`, each
 * quantity held and failed on the conveyor that its firmware runs, the exit
 * code of a run whose expectation failed, a run that leaves physics, and the
 * report of a request without `expect`, as it was.
 */
suite('BaseHalf worlds: a run says whether the machine did what it was built for (D249)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(240000);

	let folder: string;

	/** The conveyor's board, as the running test has it: a supply of 6 V and 5 V, a bridge, the motor, a start button, an end switch, and a light. */
	const conveyorBoard = {
		board: 1,
		outline: { rect: [70, 44] },
		parts: [
			{ name: 'J1', footprint: 'pinrow3', at: [-30, 0], rotate: 90, value: 'supply 6 V and 5 V', pins: { VM: 1, VCC: 2, GND: 3 }, model: { is: 'supply', volts: { VM: 6, VCC: 5, GND: 0 } } },
			{ name: 'U1', footprint: 'dip28', at: [-8, 0], value: 'ATmega328P', pins: { PD0: 2, PD1: 3, PD2: 4, PD3: 5, VCC: 7, GND: 8, PD5: 11, PD6: 12, PB5: 19 }, model: { is: 'atmega328p', clock: 16000000, firmware: 'conveyor.hex' } },
			{ name: 'U2', footprint: 'pinrow6', at: [14, 12], value: 'DRV8833 carrier', pins: { IN1: 1, IN2: 2, OUT1: 3, OUT2: 4, VM: 5, GND: 6 }, model: 'bridge' },
			{ name: 'J2', footprint: 'pinrow2', at: [28, 12], value: 'belt motor', model: 'motor' },
			{ name: 'J3', footprint: 'pinrow2', at: [14, -12], value: 'start button', model: 'button' },
			{ name: 'J4', footprint: 'pinrow2', at: [28, -12], value: 'end switch', model: 'button' },
			{ name: 'J5', footprint: 'pinrow2', at: [14, 0], value: 'serial', pins: { RX: 1, TX: 2 } },
			{ name: 'R1', footprint: '0603', at: [4, -16], value: '330', model: 'resistor' },
			{ name: 'D1', footprint: '0603', at: [8, -16], value: 'green', pins: { K: 1, A: 2 }, model: 'led' }
		],
		nets: [
			{ name: 'VM', pins: ['J1.VM', 'U2.VM'], width: 0.3 },
			{ name: '5V', pins: ['J1.VCC', 'U1.VCC'] },
			{ name: 'GND', pins: ['J1.GND', 'U1.GND', 'U2.GND', 'J3.2', 'J4.2', 'D1.K'], width: 0.3 },
			{ name: 'START', pins: ['U1.PD2', 'J3.1'] },
			{ name: 'END', pins: ['U1.PD3', 'J4.1'] },
			{ name: 'IN1', pins: ['U1.PD5', 'U2.IN1'] },
			{ name: 'IN2', pins: ['U1.PD6', 'U2.IN2'] },
			{ name: 'MA', pins: ['U2.OUT1', 'J2.1'], width: 0.3 },
			{ name: 'MB', pins: ['U2.OUT2', 'J2.2'], width: 0.3 },
			{ name: 'RX', pins: ['U1.PD0', 'J5.RX'] },
			{ name: 'TX', pins: ['U1.PD1', 'J5.TX'] },
			{ name: 'LIGHT', pins: ['U1.PB5', 'R1.1'] },
			{ name: 'LIGHT_A', pins: ['R1.2', 'D1.A'] }
		]
	};

	/** The conveyor under physics: its belt carries a loose parcel of 100 g to the end plate, whose switch stops it. */
	const conveyor = {
		world: 1,
		parameters: { belt: 0 },
		objects: [
			{ name: 'frame', surface: { joint: 'belt', along: [1, 0, 0] }, steps: [{ name: 'rail', do: 'box', from: [-20, -30, -10], to: [340, 30, 0] }] },
			{ name: 'parcel', moves: 'free', mass: 100, steps: [{ name: 'body', do: 'box', from: [0, -15, 0], to: [30, 15, 30] }] },
			{ name: 'endPlate', steps: [{ name: 'plate', do: 'box', from: [320, -30, 2], to: [330, 30, 40] }] },
			{ name: 'startButton', at: [-30, 40, 0], steps: [{ name: 'cap', do: 'cylinder', from: [0, 0, 0], to: [0, 0, 6], radius: 6 }] },
			{ name: 'pcb', board: 'conveyor.board.json', at: [-60, 60, 0] }
		],
		drives: [{ part: 'pcb.J2', joint: 'belt', per: 40 }],
		senses: [{ part: 'pcb.J4', touch: 'endPlate', by: ['parcel'], force: 0.2 }],
		controls: [{ object: 'startButton', part: 'pcb.J3' }]
	};
	const press = [{ part: 'startButton', at: 0.5, for: 0.1 }];

	setup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-world-expect-'));
		const files: Record<string, string> = {
			'conveyor.board.json': JSON.stringify(conveyorBoard), 'conveyor.hex': CONVEYOR_FIRMWARE, 'conveyor.world.json': JSON.stringify(conveyor),
			// The belt with ends of its own 200 mm apart and the end switch where the parcel never comes: the motor stalls at the end.
			'stall.world.json': JSON.stringify({
				...conveyor, parameters: { belt: { value: 0, range: [0, 200] } },
				objects: [...conveyor.objects, { name: 'farPlate', steps: [{ name: 'plate', do: 'box', from: [400, -30, 2], to: [410, 30, 40] }] }],
				senses: [{ part: 'pcb.J4', touch: 'farPlate', by: ['parcel'], force: 0.2 }], pairs: [{ objects: ['parcel', 'endPlate'], friction: 0 }]
			}),
			// A lamp's board, with no microcontroller, beside a spring of 100 N/mm on a block of 1 g, which rings at 1592 Hz: the run's
			// millisecond overshoots it, and the run leaves physics (world physics, "A run that leaves physics").
			'lamp.board.json': JSON.stringify({
				board: 1, outline: { rect: [30, 20] },
				parts: [
					{ name: 'J1', footprint: 'pinrow2', at: [-10, 0], value: 'supply 5 V', pins: { VCC: 1, GND: 2 }, model: { is: 'supply', volts: { VCC: 5, GND: 0 } } },
					{ name: 'R1', footprint: '0603', at: [0, 4], value: '330', model: 'resistor' },
					{ name: 'D1', footprint: '0603', at: [6, 4], value: 'green', pins: { K: 1, A: 2 }, model: 'led' }
				],
				nets: [{ name: '5V', pins: ['J1.VCC', 'R1.1'] }, { name: 'A', pins: ['R1.2', 'D1.A'] }, { name: 'GND', pins: ['J1.GND', 'D1.K'] }]
			}),
			'stiff.world.json': JSON.stringify({
				world: 1, gravity: [0, 0, 0],
				objects: [
					{ name: 'frame', steps: [{ name: 'wall', do: 'box', from: [-60, -10, -10], to: [-50, 10, 10] }] },
					{ name: 'mass', moves: 'free', mass: 1, steps: [{ name: 'block', do: 'box', from: [-5, -5, -5], to: [5, 5, 5] }] },
					{ name: 'pcb', board: 'lamp.board.json', at: [0, 100, 0] }
				],
				springs: [{ objects: ['frame', 'mass'], from: [-50, 0, 0], to: [-5, 0, 0], rate: 100, length: 44 }]
			})
		};
		for (const [name, text] of Object.entries(files)) {
			await fs.writeFile(join(folder, name), text);
		}
	});

	teardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	type Report = IBaseHalfWorldRunReport & { readonly error?: string };
	async function run(request: object): Promise<{ readonly exitCode: number; readonly report: Report; readonly text: string }> {
		const result = await runBaseHalfWorldCommand(JSON.stringify(request), folder);
		return { exitCode: result.exitCode, report: result.output as Report, text: JSON.stringify(result.output) };
	}
	/** Each expectation's result, moment, and value, in the order of the request. */
	const verdicts = (expected: readonly IBaseHalfWorldRunExpected[] | undefined) => (expected ?? []).map(each => [each.result, each.when, each.value]);

	test('each quantity holds and fails on the conveyor, with the moment and the value that decided it; and the report is the same as without it', async () => {
		const plain = await run({ run: 'conveyor.world.json', for: 4, press });
		assert.strictEqual(plain.exitCode, 0, plain.text);
		const expect = [
			// 0-3: a joint by a time, throughout, and at a moment.
			{ joint: 'belt', above: 280, by: 4 },
			{ joint: 'belt', below: 100 },
			{ joint: 'belt', below: 1, at: 0.4 },
			{ joint: 'belt', above: 400, by: 4 },
			// 4-7: the loose parcel's place and turn.
			{ object: 'parcel', of: 'x', above: 300, by: 4 },
			{ object: 'parcel', of: 'z', within: [14, 16] },
			{ object: 'parcel', of: 'turned', below: 5, from: 0.5, to: 3 },
			{ object: 'parcel', of: 'x', above: 400, by: 4 },
			// 8-10: the motor's current, as its mean over each millisecond.
			{ current: 'pcb.J2', above: 0.3, by: 0.6 },
			{ current: 'pcb.J2', below: 0.5, from: 1 },
			{ current: 'pcb.J2', below: 0.3, from: 1, to: 2 },
			// 11-14: a net's level and its voltage.
			{ net: 'pcb.LIGHT', is: 'low', at: 0.4 },
			{ net: 'pcb.LIGHT', is: 'high', by: 0.6 },
			{ net: 'pcb.LIGHT', is: 'high', from: 3.5 },
			{ net: 'pcb.VM', within: [5.99, 6.01] },
			// 15-17: the end switch's contact.
			{ sense: 'pcb.J4', is: 'closed', by: 4 },
			{ sense: 'pcb.J4', is: 'open', to: 2 },
			{ sense: 'pcb.J4', is: 'closed', by: 2 },
			// 18-19: findings.
			{ finding: 'stalled', is: 'absent' },
			{ finding: 'over rating', is: 'present' },
			// 20: the light's resistor, a part that is no motor.
			{ current: 'pcb.R1', within: [0.005, 0.012], from: 1, to: 2 },
			// 21-24: what touches: the parcel on the belt, and at the plate.
			{ touch: ['parcel', 'frame'], is: 'touching' },
			{ touch: ['endPlate', 'parcel'], is: 'touching', by: 4 },
			{ touch: ['parcel', 'endPlate'], is: 'apart', to: 3 },
			{ touch: ['parcel', 'endPlate'], is: 'apart', from: 3.5 }
		];
		const { exitCode, report, text } = await run({ run: 'conveyor.world.json', for: 4, press, expect });
		assert.strictEqual(exitCode, 2, text);
		const expected = report.expected!;
		// Each says itself again, as the request gave it.
		assert.deepStrictEqual(expected.map(each => { const { result: _r, when: _w, value: _v, ...given } = each; return given; }), expect);
		const results = expected.map(each => each.result);
		assert.deepStrictEqual(results, ['held', 'failed', 'held', 'failed', 'held', 'held', 'held', 'failed', 'held', 'failed', 'held', 'held', 'held', 'failed', 'held', 'held', 'held', 'failed', 'held', 'failed', 'held', 'held', 'held', 'held', 'failed'], JSON.stringify(expected));
		const closed = (plain.report.senses!['pcb.J4'] as { readonly closed: readonly (readonly [number, number])[] }).closed;

		// The belt: first above 280 at the millisecond its samples put it there; first at 100 or more at the moment it went past, at the
		// belt's 112 mm/s within a millisecond's way; at 0.4, before the press, at 0; and never at 400, its nearest its most, its end.
		const belt = plain.report.joints['belt'];
		const samples = belt.samples;
		const over280 = samples.findIndex(each => each > 280) * 0.1;
		assert.ok(expected[0].when! <= over280 && expected[0].when! > over280 - 0.1 && (expected[0].value as number) > 280 && (expected[0].value as number) < 280.2, JSON.stringify([expected[0], over280]));
		assert.ok((expected[1].value as number) >= 100 && (expected[1].value as number) < 100.2 && expected[1].when! > 1 && expected[1].when! < 2, JSON.stringify(expected[1]));
		assert.deepStrictEqual(verdicts([expected[2]]), [['held', 0.4, 0]]);
		assert.deepStrictEqual([expected[3].value, expected[3].when! >= (belt.moves as readonly { to: number }[])[0].to - 0.001], [belt.most, true]);
		// The parcel: past 300 as it neared the plate; its centre stays within 14 and 16 of height, nearest where the belt's push tips it;
		// it turns less than 5 degrees; and its nearest to 400 is where it ends, at the plate, 305.
		const parcel = plain.report.objects!['parcel'];
		assert.ok((expected[4].value as number) > 300 && (expected[4].value as number) < 300.2, JSON.stringify(expected[4]));
		assert.ok(typeof expected[5].when === 'number' && Math.abs((expected[5].value as number) - 15) < 1, JSON.stringify(expected[5]));
		assert.ok((expected[6].value as number) <= parcel.turned + 1e-3 || (expected[6].value as number) < 5, JSON.stringify(expected[6]));
		assert.ok(Math.abs((expected[7].value as number) - parcel.end[0]) < 0.05, JSON.stringify([expected[7], parcel.end]));
		// The motor: the mean of its winding's current over a millisecond, by which the physics turned it. From rest, its first pulse of
		// 0.817 ms takes it toward 6 V over 6.36 ohms, 0.9434 A, by its time constant of 0.4717 ms, a mean of 0.495 A over the pulse, and
		// the gap of 0.207 ms after it brings it down to 0.094 A, near a line against the 6 V and the diodes' 1.55 V: a mean of 0.483 A
		// over the wave's first period, and 0.505 over its second, from 0.094 A, worked by hand; the first millisecond's mean after the
		// press lies between them. At its speed it carries some 0.1 A, every millisecond's mean from 1 to 2 s within 0.3 A, the wave's
		// period of 1.024 ms giving each millisecond a little more or less of a pulse. Braked at the switch, its turning at 168 rpm makes
		// 4.54 V by its constant of 0.2578 V·s, which drives a current back through its winding and the bridge's switches, less than
		// 4.54 V over 6.36 ohms, 0.713 A, and more than 0.5 A in the millisecond after the switch closed: as a size, either way.
		assert.ok(expected[8].when! > 0.5 && expected[8].when! < 0.503 && (expected[8].value as number) > 0.483 && (expected[8].value as number) < 0.505, JSON.stringify(expected[8]));
		assert.ok(expected[9].when! > closed[0][0] && expected[9].when! < closed[0][0] + 0.003 && (expected[9].value as number) > 0.5 && (expected[9].value as number) < 0.713, JSON.stringify(expected[9]));
		assert.ok((expected[10].value as number) > 0.0995 && (expected[10].value as number) < 0.11, JSON.stringify(expected[10]));
		// The light: low before the press; high in the millisecond after it, as the report's light has it; low after the parcel came to the
		// switch; and its supply of 6 V at 6 V throughout.
		const lit = plain.report.boards['pcb'].lights['D1'].on![0];
		assert.deepStrictEqual(verdicts(expected.slice(11, 12)), [['held', 0.4, 'low']]);
		assert.deepStrictEqual([expected[12].when, expected[12].value, expected[13].when, expected[13].value], [Math.ceil(lit[0] * 1000) / 1000, 'high', 3.5, 'low']);
		assert.ok(expected[14].value === 6, JSON.stringify(expected[14]));
		// The switch: closed at the first millisecond after its span began, open to 2 s, and not closed by 2 s, with no moment.
		assert.deepStrictEqual(verdicts(expected.slice(15, 18)), [['held', Math.ceil(closed[0][0] * 1000) / 1000, 'closed'], ['held', undefined, undefined], ['failed', undefined, undefined]]);
		// Nothing stalled, and nothing was over its rating.
		assert.deepStrictEqual(verdicts(expected.slice(18, 20)), [['held', undefined, undefined], ['failed', undefined, undefined]]);
		// The light's resistor carries what its board's run counts it carried, steady while the light is lit: the most the report gives
		// it, 8.23 mA, whose 2.716 V over its 330 ohms is its 0.0224 W.
		const resistor = plain.report.boards['pcb'].currents!.parts!['R1'];
		assert.deepStrictEqual([expected[20].value, resistor.amps, Math.round(resistor.amps * resistor.amps * 330 * 1e4) / 1e4], [0.00823, 0.00823, resistor.watts]);
		// The parcel lies on the belt from the start to the end, and meets the plate at the moment the report's contact begins, after 3 s;
		// it presses the plate to the end.
		const met = plain.report.contacts!.find(contact => contact.a === 'endPlate' && contact.b === 'parcel')!;
		const lies = plain.report.contacts!.find(contact => [contact.a, contact.b].includes('parcel') && [contact.a, contact.b].includes('frame'))!;
		assert.deepStrictEqual([lies.from, lies.to, met.to], [[0], [4], [4]]);
		assert.deepStrictEqual(verdicts(expected.slice(21)), [['held', undefined, undefined], ['held', met.from[0], 'touching'], ['held', undefined, undefined], ['failed', 3.5, 'touching']]);

		// Looking at the run changes nothing of it: its report is the one without `expect`, with `expected` after `ran`.
		const { expected: _expected, ...rest } = report;
		assert.strictEqual(JSON.stringify(rest), plain.text);
		assert.deepStrictEqual(Object.keys(report).slice(0, 4), ['ok', 'ran', 'expected', 'every']);
	});

	test('the exit code: 0 where each expectation held and nothing was found, 2 where one failed, and 1 where something was found and each held', async () => {
		const held = await run({ run: 'conveyor.world.json', for: 4, press, expect: [{ sense: 'pcb.J4', is: 'closed', by: 4 }, { finding: 'stalled', is: 'absent' }] });
		assert.deepStrictEqual([held.exitCode, held.report.ok, held.report.expected!.map(each => each.result)], [0, true, ['held', 'held']], held.text);
		// The stall at the belt's end is a finding: a run that expects it exits with 1, as one that found something; one that expects none,
		// with 2.
		const stalled = await run({ run: 'stall.world.json', for: 5, press, expect: [{ finding: 'stalled', where: 'pcb.J2', is: 'present', by: 5 }, { joint: 'belt', within: [199, 201], at: 5 }] });
		assert.strictEqual(stalled.exitCode, 1, stalled.text);
		const finding = stalled.report.findings.find(each => each.kind === 'stalled')!;
		assert.deepStrictEqual(verdicts(stalled.report.expected), [['held', finding.at, finding.message], ['held', 5, 200]]);
		const failed = await run({ run: 'stall.world.json', for: 5, press, expect: [{ finding: 'stalled', is: 'absent' }, { finding: 'stalled', where: 'pcb.J3', is: 'present' }, { finding: 'stalled', is: 'absent', to: 2 }] });
		assert.deepStrictEqual([failed.exitCode, verdicts(failed.report.expected)], [2, [['failed', finding.at, finding.message], ['failed', undefined, undefined], ['held', undefined, undefined]]], failed.text);
	});

	test('a run that leaves physics exits with 1, and what it did not reach is undecided', async () => {
		const { exitCode, report, text } = await run({ run: 'stiff.world.json', for: 0.2, expect: [{ object: 'mass', of: 'x', within: [-100, 100] }, { object: 'mass', of: 'x', below: -1000, by: 0.1 }, { finding: 'unphysical', is: 'absent', from: 0.1 }, { finding: 'unphysical', is: 'present' }, { object: 'mass', of: 'x', below: -1000, at: 0 }] });
		assert.strictEqual(exitCode, 1, text);
		// It leaves physics in its first millisecond and stops there. The block's place held within 100 mm up to then, and what it was to
		// hold to the end of the run is not decided; nor is a place by 0.1 s, nor a finding from 0.1 s on; the finding it made is present;
		// and what failed at the start failed, while the run exits with 1, as one that left physics.
		const left = report.findings.find(each => each.kind === 'unphysical')!;
		assert.deepStrictEqual([report.ran, left.at, verdicts(report.expected)], [0.001, 0.001, [['undecided', undefined, undefined], ['undecided', undefined, undefined], ['undecided', undefined, undefined], ['held', 0.001, left.message], ['failed', 0, 0]]]);
	});

	test('an expectation that is not so is refused before the run, by its place, in words that say what is wrong and what there is', async () => {
		const refused = async (expect: unknown) => {
			const { exitCode, report } = await run({ run: 'conveyor.world.json', for: 2, press, expect });
			assert.strictEqual(exitCode, 1);
			return report.error;
		};
		assert.match((await refused({ joint: 'belt' }))!, /^"expect" is a list/);
		assert.match((await refused([{ joint: 'belt', above: 1 }, { joint: 'belt', object: 'parcel', above: 1 }]))!, /^expect\[1\] names two quantities, "joint" and "object"/);
		assert.match((await refused([{ joint: 'lid', above: 1 }]))!, /^expect\[0\]: "lid" is no joint of the world: its joints are "belt"\./);
		assert.match((await refused([{ object: 'frame', of: 'z', above: 1 }]))!, /^expect\[0\]: "frame" is no body of the world that lies loose, by its first object: "parcel"/);
		assert.match((await refused([{ touch: ['parcel', 'floor'], is: 'touching' }]))!, /^expect\[0\]: "floor" is no object of the world: its objects are "frame", "parcel", "endPlate", "startButton", "pcb"\./);
		assert.match((await refused([{ net: 'pcb.VCC', is: 'high' }]))!, /^expect\[0\]: "VCC" is no net of "pcb": its nets are "VM", "5V"/);
		assert.match((await refused([{ current: 'other.J2', below: 1 }]))!, /^expect\[0\]: "other.J2" names no board of the world before its part: its boards are "pcb"\./);
		assert.match((await refused([{ sense: 'pcb.J4', above: 1 }]))!, /^expect\[0\]: "pcb.J4" is a contact, "closed" or "open", which "is" says\./);
		assert.match((await refused([{ sense: 'pcb.J9', is: 'closed' }]))!, /^expect\[0\]: "pcb.J9" is no sense of the run: its senses are "pcb.J4"\./);
		assert.match((await refused([{ finding: 'stall', is: 'present' }]))!, /^expect\[0\]: "stall" is no kind of finding the run makes\. The kinds are "stalled", "lost steps"/);
		assert.match((await refused([{ joint: 'belt', above: 1, at: 3 }]))!, /^expect\[0\]: "at" is a time of the run in seconds, a whole number of milliseconds from 0 to the time of the run, 2\./);
	});

	test('the reader of `expect`: each wrong field is said at its expectation', () => {
		const problem = (entry: unknown) => readBaseHalfWorldExpectations([entry], 2).problem;
		assert.deepStrictEqual([
			readBaseHalfWorldExpectations(undefined, 2).expectations,
			readBaseHalfWorldExpectations([{ joint: 'z', above: 39.9, from: 0.8 }, { current: 'pcb.J2', below: 1.5 }], 2).expectations?.map(each => [each.quantity, each.name, each.from, each.to, each.once])
		], [[], [['joint', 'z', 800, 2000, false], ['current', 'pcb.J2', 1, 2000, false]]]);
		const said = [
			problem('z'),
			problem({ joint: 'z', above: 1, near: 2 }),
			problem({ above: 1 }),
			problem({ object: 'box', above: 1 }),
			problem({ object: 'box', of: 'height', above: 1 }),
			problem({ joint: 'z', of: 'x', above: 1 }),
			problem({ joint: 'z', where: 'pcb.J2', above: 1 }),
			problem({ joint: 'z' }),
			problem({ joint: 'z', above: 1, below: 3 }),
			problem({ joint: 'z', within: [3, 1] }),
			problem({ joint: 'z', is: 'high' }),
			problem({ net: 'pcb.VM', is: 'on' }),
			problem({ net: 'VM', is: 'high' }),
			problem({ finding: 'stalled', above: 1 }),
			problem({ joint: 'z', above: 1, at: 1, from: 0.5 }),
			problem({ joint: 'z', above: 1, to: 1, by: 1.5 }),
			problem({ joint: 'z', above: 1, from: 1.5, to: 1 }),
			problem({ joint: 'z', above: 1, by: 0.0005 }),
			problem({ current: 'pcb.J2', above: 1, at: 0 }),
			problem({ joint: 'z', above: '1' }),
			problem({ touch: ['wheel'], is: 'touching' }),
			problem({ touch: ['wheel', 'wheel'], is: 'touching' }),
			problem({ touch: ['wheel', 'floor'], is: 'closed' }),
			problem({ touch: ['wheel', 'floor'], is: 'apart', at: 0 })
		];
		assert.deepStrictEqual(said, [
			'expect[0] is an expectation in braces, a quantity, a bound, and a time: {"joint": "z", "above": 39.9, "from": 0.8}.',
			'expect[0]: "near" is no field of an expectation. Its fields are "joint", "object", "touch", "current", "net", "sense", "finding", "of", "where", "above", "below", "within", "is", "at", "from", "to", "by".',
			'expect[0] names no quantity: it reads one, a "joint" by its parameter, an "object" that lies loose with "of", two objects that "touch", a part\'s "current" as "pcb.J2", a "net" as "pcb.VM", a "sense" by its part as "pcb.J4", or a kind of "finding".',
			'expect[0]: "of" says what of the object is read: "x", "y", "z", "turned", the place of the centre of its mass in millimetres, or the degrees it turned by from the start.',
			'expect[0]: "of" says what of the object is read: "x", "y", "z", "turned", the place of the centre of its mass in millimetres, or the degrees it turned by from the start.',
			'expect[0]: "of" goes with an "object" alone.',
			'expect[0]: "where" goes with a "finding" alone.',
			'expect[0] gives no bound: it gives one, "above" a number, "below" a number, "within" the least and the most, or "is" a state.',
			'expect[0] gives "above" and "below": it gives one, "above" a number, "below" a number, "within" the least and the most, or "is" a state.',
			'expect[0]: "within" is the least and the most the quantity may be, two numbers, the least first: [88, 92].',
			'expect[0]: a joint has a number, which "above", "below", or "within" bounds, and no state that "is" says.',
			'expect[0]: "is" of a net is "high" or "low".',
			'expect[0]: "net" names a net of a board with the board\'s object before it, as "pcb.VM".',
			'expect[0]: a finding is "present" or "absent", which "is" says, and has no number to bound.',
			'expect[0]: "at" is a moment of its own, and goes without "from", "to", and "by".',
			'expect[0]: "to" ends a time it holds throughout, and "by" one in which it holds once; give one of the two.',
			'expect[0]: "to" comes before "from".',
			'expect[0]: "by" is a time of the run in seconds, a whole number of milliseconds from 0 to the time of the run, 2.',
			'expect[0]: a current is its mean over the millisecond that ends at its moment, and the first ends at 0.001 s: its time is not 0 alone.',
			'expect[0]: "above" is a number.',
			'expect[0]: "touch" names two objects of the world, whose bodies touch or are apart: ["rearWheel", "floor"].',
			'expect[0]: "touch" names two objects of the world, whose bodies touch or are apart: ["rearWheel", "floor"].',
			'expect[0]: "is" of a touch is "touching" or "apart".',
			'expect[0]: what touches is what the physics finds after each of its steps, and the first ends at 0.001 s: its time is not 0 alone.'
		]);
	});
});
