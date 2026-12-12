/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { dirname, join } from '../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfBoardRunReport } from '../../../basehalfBoards/common/basehalfBoardRun.js';
import { IBaseHalfWorldRunReport } from '../../../basehalfBoards/common/basehalfWorldRun.js';
import { runBaseHalfBoardCommand } from '../../../basehalfBoards/node/basehalfBoardCommand.js';
import { assertBox, assertNear, assertPath } from '../../../basehalfBoards/test/node/basehalfWorldTestPhysics.js';
import { IBaseHalfWorldRunTrail, IBaseHalfWorldRunTrailLayer } from '../../common/basehalfWorldTrails.js';
import { runBaseHalfWorldCommand } from '../../node/basehalfWorldCommand.js';
import { BASEHALF_WORLD_TRIAL_PRINTER, SMALL_GCODE_FIRMWARE, TRIAL_PRINTER_FIRMWARE } from './basehalfWorldTrialPrinter.js';

/**
 * The trial's printer of D190, through the command (docs/specs/world-running.md,
 * criteria 37 and 38; docs/specs/board-running.md, criterion 75; and
 * docs/specs/worlds.md, criterion 60): its job sent a line at a time after
 * each `ok`, the square it prints on its moving bed, the line its nozzle goes
 * along in the world, a firmware whose serial buffer holds 64 bytes that
 * loses lines sent at once and none sent a line at a time, a wait that runs
 * out, the note beside a MOSFET whose gate is never driven, and an export
 * into a folder that is not there.
 */
suite('BaseHalf worlds: the trial\'s printer prints its square on its moving bed, sent its job a line at a time (D190, D193)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(300000);

	let folder: string;
	/** The job without the lines that heat the hot end and the bed and wait for them, which take minutes of the run. */
	const cold = BASEHALF_WORLD_TRIAL_PRINTER['square.gcode'].split('\n').filter(line => !/^M1(04|09|40|90) /.test(line)).join('\n');
	/** Near the switches, so that homing takes a moment. */
	const near = { x: 5, y: 5, z: 3 };

	suiteSetup(async () => {
		folder = await fs.mkdtemp(join(tmpdir(), 'basehalf-trial-printer-'));
		const files: Record<string, string> = { ...BASEHALF_WORLD_TRIAL_PRINTER, 'build/firmware.ino.hex': TRIAL_PRINTER_FIRMWARE, 'build/small.hex': SMALL_GCODE_FIRMWARE, 'cold.gcode': cold };
		for (const [name, text] of Object.entries(files)) {
			await fs.mkdir(dirname(join(folder, name)), { recursive: true });
			await fs.writeFile(join(folder, name), text);
		}
	});

	suiteTeardown(async () => {
		await fs.rm(folder, { recursive: true, force: true });
	});

	async function run(request: object): Promise<{ readonly exitCode: number; readonly report: IBaseHalfWorldRunReport & { readonly error?: string }; readonly text: string }> {
		const result = await runBaseHalfWorldCommand(JSON.stringify(request), folder);
		return { exitCode: result.exitCode, report: result.output as IBaseHalfWorldRunReport & { error?: string }, text: JSON.stringify(result.output) };
	}

	/** The board's findings that its files as the agent wrote them give: its regulator's input, which its model gives no rating (D187). */
	const regulator = (report: IBaseHalfBoardRunReport) => report.findings.map(finding => `${finding.kind} ${finding.where}`);
	/**
	 * The print on the bed: its two layers, short of their 80 mm by the half-steps of the extruder at the ends of the stretch. Under
	 * physics its axes' rotors follow their steps within micrometres and ring about each corner by some, its bed's carriage of 2.4 kg
	 * the most (D193): each corner within 0.02 mm, each layer within 0.1 mm.
	 */
	const square = (z: number) => [[100, 100, z], [120, 100, z], [120, 120, z], [100, 120, z], [100, 100, z]];
	const print = {
		length: 159.888, box: [[100, 100, 0.2], [120, 120, 0.4]],
		layers: [{ z: 0.2, length: 79.838, box: [[100, 100], [120, 120]] }, { z: 0.4, length: 79.85, box: [[100, 100], [120, 120]] }]
	};
	const assertPrint = (made: IBaseHalfWorldRunTrail) => {
		assert.deepStrictEqual([made.object, made.on], ['hotend', 'bed']);
		assertNear(made.length, print.length, 0.2);
		assertBox(made.box!, print.box);
		const layers = made.layers as readonly IBaseHalfWorldRunTrailLayer[];
		assert.deepStrictEqual(layers.map(layer => layer.z), [0.2, 0.4]);
		layers.forEach((layer, index) => {
			assertNear(layer.length, print.layers[index].length, 0.1);
			assertBox(layer.box, print.layers[index].box);
		});
		// One stretch through the two squares and the lift between them.
		assertPath(made.path.polylines, [[...square(0.2), ...square(0.4)]]);
	};

	test('its firmware homes it, and its job sent a line at a time after each "ok" prints a square of two layers on the bed that moves under the nozzle, where in the world the nozzle went along a line', async () => {
		const { report, text } = await run({ run: 'printer.world.json', for: 20, set: near, serial: [{ board: 'pcb', at: 0.05, file: 'cold.gcode', after: 'ok', wait: 30 }] });
		const pcb = report.boards['pcb'];
		// Its regulator, whose file gives no "inputVolts", is held to none, and the board's report says so (D196): before, a typical
		// regulator's 6.5 V stood in for its own, and it was over that rating.
		assert.deepStrictEqual([report.findings, regulator(pcb), pcb.figures?.['U2']?.unchecked?.['inputVolts']], [[], [], 'the most voltage of its input is not held'], text);
		// Each line went at the moment the line feed of the answer to the one before came; homing took three seconds.
		const streamed = pcb.streamed![0];
		assert.deepStrictEqual([streamed.pin, streamed.file, streamed.sent, streamed.unsent, streamed.waiting], ['U1.PE0', 'cold.gcode', 17, 0, undefined]);
		assert.ok(streamed.lines.every((line, index) => line.answered !== undefined && (index === 0 || line.at === streamed.lines[index - 1].answered)), JSON.stringify(streamed.lines));
		assert.deepStrictEqual(streamed.lines.slice(1, 4).map(line => [line.text, line.at, line.answered]), [['G90', 0.057159, 0.057701], ['G28', 0.057701, 3.29425], ['G92 E0', 3.29425, 3.2951]]);
		// The print on the bed, in the bed's coordinates, as the job's G-code has it: the square from (100, 100) to (120, 120).
		assertPrint(report.trails!['print']);
		// The nozzle in the world: along x at the bed's middle, where the bed's y moves under it.
		assertBox(report.trails!['hotend'].box, [[190, 205, 70.2], [210, 205, 70.4]]);
		// The agent's own trail, of a point that followed the bed while a condition held: its second layer keeps its 80 mm,
		// where the trial read 72.725 for its last 7.3 mm joined to the start of the lift.
		const tip = report.trails!['tipOnBed'].layers as readonly { z: number; length: number; box: readonly (readonly number[])[] }[];
		assert.deepStrictEqual(tip.map(layer => layer.z), [-999.8, -999.6]);
		assert.ok(Math.abs(tip[0].length - 79.838) <= 0.1 && Math.abs(tip[1].length - 80) <= 0.1, JSON.stringify(tip));
		tip.forEach(layer => assertBox(layer.box, [[100, 100], [120, 120]]));
		// Its nozzle touches the bed where Z is homed, at 0, as its file says: slowly, at the speed it homes at. The gantry's beam lies
		// flush on the frame's posts, as its file draws it, and so touches them from the start, pressing with nothing (D228: the gantry
		// touches by its solid, where a shape near it kept the two apart).
		const [slide, ...nozzle] = report.contacts!;
		assert.deepStrictEqual([slide.a, slide.b, slide.from, slide.to, slide.speed, slide.force < 1e-3], ['frame', 'gantry', [0], [20], 0, true], JSON.stringify(report.contacts));
		assert.ok(nozzle.length > 0 && nozzle.every(contact => contact.a === 'bed' && contact.b === 'hotend' && contact.speed < 10), JSON.stringify(report.contacts));
		// Its firmware drives the gates of its heaters and its fan low from its start: nothing is said beside them.
		assert.deepStrictEqual(['QHE', 'QBED', 'QFAN'].map(part => pcb.currents?.parts?.[part].note), [undefined, undefined, undefined]);
	});

	test('a firmware whose serial buffer holds 64 bytes takes the whole job sent a line at a time after each "ok", and loses lines of it sent at once', async () => {
		const request = { run: 'printer.world.json', for: 20, set: near, firmware: { pcb: 'build/small.hex' }, serial: [{ board: 'pcb', at: 0.05, file: 'square.gcode', after: 'ok' }] };
		const { report, text } = await run(request);
		const pcb = report.boards['pcb'];
		const streamed = pcb.streamed![0];
		// Each of the job's 23 lines was taken and answered, in its order: the square is printed.
		assert.deepStrictEqual([streamed.sent, streamed.unsent, streamed.lines.length, streamed.lines.every(line => line.answered !== undefined && line.taken === undefined)], [23, 0, 23, true], text);
		assert.deepStrictEqual([pcb.serial[0].text.match(/^ok$/gm)?.length, pcb.serialIn], [23, undefined]);
		assertPrint(report.trails!['print']);
		// It never makes the pins of its heaters and its fan outputs: their MOSFETs never conducted, which is said beside each.
		assert.deepStrictEqual(['QHE', 'QBED', 'QFAN'].map(part => pcb.currents?.parts?.[part].note), [
			'Its gate is driven from U1.PL4, which the firmware never made an output in the run: the gate stayed at 0 V, below the 4.5 V from which it conducts, and it never conducted.',
			'Its gate is driven from U1.PL5, which the firmware never made an output in the run: the gate stayed at 0 V, below the 4.5 V from which it conducts, and it never conducted.',
			'Its gate is driven from U1.PL3, which the firmware never made an output in the run: the gate stayed at 0 V, below the 2.5 V from which it conducts, and it never conducted.'
		]);
		// The same request gives the same report, byte for byte.
		assert.strictEqual((await run(request)).text, text);
		// Sent at once, its receiver takes every byte, but what comes while the firmware homes does not fit in its 64 bytes:
		// it answers 10 lines, and prints nothing.
		const once = await run({ ...request, serial: [{ board: 'pcb', at: 0.05, file: 'square.gcode' }] });
		const all = once.report.boards['pcb'];
		assert.deepStrictEqual([all.serialIn?.[0].taken, all.serial[0].text.match(/^ok$/gm)?.length, once.report.trails!['print'].length], [384, 10, 0]);
	});

	test('a line whose answer does not come within its wait is "no answer", and no line after it is sent; a request that cannot be sent is refused in words', async () => {
		const { exitCode, report } = await run({ run: 'printer.world.json', for: 3, set: near, firmware: { pcb: 'build/small.hex' }, serial: [{ board: 'pcb', at: 0.05, file: 'square.gcode', after: 'ok', wait: 0.3 }] });
		const pcb = report.boards['pcb'];
		// Homing takes 0.6 s.
		assert.deepStrictEqual([exitCode, pcb.streamed![0].sent, pcb.streamed![0].unsent, pcb.streamed![0].waiting?.text], [1, 5, 18, 'G28']);
		const found = pcb.findings.find(finding => finding.kind === 'no answer')!;
		assert.deepStrictEqual([found.where, found.at, found.message], ['U1.PE0', 0.359763, 'Line 5 of square.gcode, "G28", was sent to U1.PE0 at 0.059763 s, and no line that begins with "ok" came back within 0.3 s: the 18 lines after it were not sent. A firmware that answers each line it takes with a line that begins so, or a longer "wait", lets them go.']);
		const refused = async (request: object) => {
			const result = await run({ run: 'printer.world.json', ...request });
			assert.strictEqual(result.exitCode, 1);
			return result.report.error;
		};
		assert.deepStrictEqual([
			await refused({ serial: [{ at: 0, file: 'none.gcode', after: 'ok' }] }),
			await refused({ serial: [{ at: 0, file: 'square.gcode', after: 'ok' }, { at: 1, lines: ['G28'], after: 'ok', pin: 'U1.PE0' }] }),
			await refused({ serial: [{ at: 0, text: 'G28\n', pin: 'U1.PB0' }] })
		], [
			'The file none.gcode of "serial" cannot be read: there is no such file.',
			'"serial" sends lines a line at a time to U1.PE0 of "pcb" twice: a port takes one file or list of lines so in a run, so give them as one.',
			'"serial" sends text to "U1.PB0" of "pcb", which is no receiving pin of a serial port of its microcontroller: it receives on U1.PE0, U1.PD2, U1.PH0, U1.PJ0.'
		]);
	});

	test('the board alone is sent lines a line at a time by its own command, at a port by its pin', async () => {
		const result = await runBaseHalfBoardCommand(JSON.stringify({ run: 'printer.board.json', for: 2, firmware: 'build/small.hex', serial: [{ at: 0.05, lines: ['G91', 'G1 X2 F1200', 'G1 Y2'], after: 'ok', pin: 'U1.PE0' }] }), folder);
		const report = result.output as unknown as IBaseHalfBoardRunReport;
		assert.deepStrictEqual([report.streamed?.[0].sent, report.streamed?.[0].lines.map(line => line.text), report.streamed?.[0].lines.every(line => line.answered !== undefined)], [3, ['G91', 'G1 X2 F1200', 'G1 Y2'], true]);
		// Its steppers turned as the lines said: 2 mm of X and of Y at 80 steps a millimetre.
		const steps = (part: string) => (report.actuators![part] as { steps: { forward: number } }).steps.forward;
		assert.deepStrictEqual([steps('UX'), steps('UY')], [160, 160]);
	});

	test('the world\'s export makes the folder of its file, and one that cannot be written is "ok": false', async () => {
		const written = await runBaseHalfWorldCommand(JSON.stringify({ export: 'printer.world.json', out: 'step/new/printer-frame.step', objects: ['frame'] }), folder);
		assert.deepStrictEqual([written.exitCode, written.output], [0, { ok: true, written: 'step/new/printer-frame.step' }]);
		assert.ok((await fs.readFile(join(folder, 'step/new/printer-frame.step'), 'utf8')).startsWith('ISO-10303-21;'));
		// A picture too.
		const drawn = await runBaseHalfWorldCommand(JSON.stringify({ picture: 'printer.world.json', out: 'pictures/new/printer.png', objects: ['frame'], size: [160, 120] }), folder);
		assert.deepStrictEqual([drawn.exitCode, drawn.output], [0, { ok: true, written: 'pictures/new/printer.png' }]);
		assert.deepStrictEqual([...(await fs.readFile(join(folder, 'pictures/new/printer.png'))).subarray(1, 4)], [...Buffer.from('PNG')]);
		// A folder that would be in a file cannot be made.
		const refused = await runBaseHalfWorldCommand(JSON.stringify({ export: 'printer.world.json', out: 'square.gcode/printer-frame.step', objects: ['frame'] }), folder);
		const output = refused.output as { ok: boolean; written: string | null; error: string };
		assert.deepStrictEqual([refused.exitCode, output.ok, output.written, output.error.startsWith('square.gcode/printer-frame.step cannot be written: ')], [1, false, null, true]);
	});
});
