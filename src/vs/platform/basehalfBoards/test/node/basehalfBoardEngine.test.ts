/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { promises as fs } from 'fs';
import { Worker } from 'worker_threads';
import { FileAccess } from '../../../../base/common/network.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { writeBaseHalfBoardCopper } from '../../common/basehalfBoardCopper.js';
import { IBaseHalfBoardBuild, IBaseHalfBoardEngine, IBaseHalfBoardFile, IBaseHalfBoardRouting, buildBaseHalfBoard } from '../../common/basehalfBoardEngine.js';
import { IBaseHalfBoard, IBaseHalfBoardFootprint } from '../../common/basehalfBoardFormat.js';
import { IBaseHalfBoardShape, baseHalfBoardRoundedRect, baseHalfBoardShapeGap } from '../../common/basehalfBoardGeometry.js';
import { layOutBaseHalfBoard } from '../../common/basehalfBoardLayout.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { IBaseHalfBoardReport, baseHalfBoardReport } from '../../common/basehalfBoardReport.js';
import { BASEHALF_BOARD_ENGINE_MODULE, loadBaseHalfBoardEngine } from '../../node/basehalfBoardEngineLoader.js';
import { boardWithCopperThroughHole, boardWithPartsOnEachOther, boardWithTrappedNet, boardWithUnusedPads, measuredBoard, turnedBoard } from '../common/basehalfBoardTestBoards.js';
import { readDrill, readGerber } from './basehalfBoardTestGerber.js';

/**
 * The engine with its libraries loaded: the acceptance criteria 1, 2, 3, and
 * 6 of docs/specs/boards.md. The libraries are the bundle that
 * `node extensions/basehalf/esbuild.boardEngine.mts` builds; without it the
 * suite fails with a sentence that says so.
 */
/**
 * What a thread of Node runs to stand for a worker of a window: it replaces
 * the network's functions by ones that fail and are counted, takes away what
 * only Node has, runs the bundle, and then answers what it is asked through
 * the engine.
 */
const WORKER = `
const { parentPort, workerData } = require('worker_threads');
const asked = [];
const refuse = what => function () { asked.push(what); throw new Error('The network is off in this test.'); };
globalThis.fetch = refuse('fetch');
globalThis.XMLHttpRequest = refuse('XMLHttpRequest');
globalThis.WebSocket = refuse('WebSocket');
globalThis.importScripts = refuse('importScripts');
for (const name of ['process', 'Buffer', 'global', 'setImmediate', 'clearImmediate', 'require', 'module', 'exports', '__filename', '__dirname']) {
	delete globalThis[name];
}
globalThis.self = globalThis;
(0, eval)(workerData.source);
const engine = globalThis.boardEngine;
parentPort.on('message', message => {
	switch (message.kind) {
		case 'globals':
			parentPort.postMessage({ left: ['process', 'Buffer', 'require', 'module', 'window', 'document'].filter(name => (0, eval)('typeof ' + name) !== 'undefined'), asked });
			break;
		case 'footprints':
			parentPort.postMessage(Object.fromEntries(message.names.map(name => [name, engine.footprint(name)])));
			break;
		case 'route':
			parentPort.postMessage(engine.route(message.layout, { time: 60000, now: () => performance.now() }));
			break;
		case 'fabricate':
			parentPort.postMessage(engine.fabricate(message.layout, message.copper));
			break;
	}
});
`;

suite('BaseHalf boards: the engine builds a board (D162)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(120000);

	let engine: IBaseHalfBoardEngine;

	suiteSetup(async () => {
		engine = await loadBaseHalfBoardEngine();
	});

	function read(text: string, from: IBaseHalfBoardEngine = engine): IBaseHalfBoard {
		const reading = readBaseHalfBoard(text, name => from.footprint(name));
		assert.deepStrictEqual(reading.errors, undefined);
		return reading.board!;
	}

	function build(text: string, from: IBaseHalfBoardEngine = engine): IBaseHalfBoardBuild {
		return buildBaseHalfBoard(read(text, from), from, { now: () => performance.now() });
	}

	function kinds(report: IBaseHalfBoardReport): string[] {
		return [...new Set(report.findings.map(finding => finding.kind))];
	}

	test('a footprint is read by its name, with its sizes in it', () => {
		const chip = engine.footprint('0603') as IBaseHalfBoardFootprint;
		assert.deepStrictEqual(chip.pads, [
			{ pin: '1', at: [-0.825, 0], size: [0.8, 0.95], round: 0.1, rotate: 0, drill: undefined, corners: undefined },
			{ pin: '2', at: [0.825, 0], size: [0.8, 0.95], round: 0.1, rotate: 0, drill: undefined, corners: undefined }
		]);
		assert.deepStrictEqual([chip.holes, chip.overEdge, chip.body, chip.lines.length], [[], false, [[-1.48, -0.73], [1.48, -0.73], [1.48, 0.73], [-1.48, 0.73]], 1]);
		const regulator = engine.footprint('sot223') as IBaseHalfBoardFootprint;
		assert.deepStrictEqual(regulator.pads.map(pad => [pad.pin, pad.at, pad.size]), [['1', [-3.15, 2.3], [2, 1.5]], ['2', [-3.15, 0], [2, 1.5]], ['3', [-3.15, -2.3], [2, 1.5]], ['4', [3.15, 0], [2, 3.8]]]);
		// A header's pins go through the board, the first in a square pad; a socket for the board's edge has holes without copper.
		const header = engine.footprint('pinrow4') as IBaseHalfBoardFootprint;
		assert.deepStrictEqual(header.pads.map(pad => [pad.pin, pad.at, pad.size, pad.round, pad.drill]), [
			['1', [-3.81, 0], [1.5, 1.5], 0, [1, 1]], ['2', [-1.27, 0], [1.5, 1.5], 0.75, [1, 1]], ['3', [1.27, 0], [1.5, 1.5], 0.75, [1, 1]], ['4', [3.81, 0], [1.5, 1.5], 0.75, [1, 1]]
		]);
		const socket = engine.footprint('usbcmidmount') as IBaseHalfBoardFootprint;
		assert.deepStrictEqual([socket.pads.length, socket.holes, socket.overEdge], [16, [{ at: [-2.89, 1.055], diameter: 0.7 }, { at: [2.89, 1.055], diameter: 0.7 }], true]);
		assert.deepStrictEqual(socket.pads[0], { pin: '1', at: [-4.325, 1.575], size: [1.1, 2], round: 0.55, rotate: 0, drill: [0.6, 1.5], corners: undefined });
	});

	test('a name the library does not read, and a footprint a board does not hold, give a sentence', () => {
		assert.strictEqual(engine.footprint('widget12'), 'The library of footprints reads no footprint named "widget12".');
		assert.strictEqual(engine.footprint(''), 'The library of footprints reads no footprint named "".');
		assert.strictEqual(engine.footprint('m2host'), 'The footprint "m2host" cannot be used on a board of this version: it cuts a piece out of the board.');
		assert.deepStrictEqual(readBaseHalfBoard('{\n"board": 1,\n"outline": { "rect": [20, 10] },\n"parts": [\n{ "name": "U1", "footprint": "nothing8", "at": [0, 0] }\n]\n}', name => engine.footprint(name)).errors, [
			{ path: 'parts[0].footprint', line: 5, message: 'The library of footprints reads no footprint named "nothing8".' }
		]);
	});

	test('criterion 1: the measured board builds, with 10 of 10 nets connected and no finding', () => {
		const built = build(measuredBoard());
		const report = baseHalfBoardReport(built);
		assert.deepStrictEqual(report.findings, []);
		assert.deepStrictEqual(report.connected, ['VBUS', 'GND', 'V3', 'CC1', 'CC2', 'BTN', 'LED', 'LED_A', 'SDA', 'SCL'].map(net => ({ net, connected: true })));
		assert.deepStrictEqual([report.ok, report.parts, report.nets, report.routing], [true, 13, 10, undefined]);
		// The router's version is fixed, so its copper is: these are its numbers for this board. They were 13 vias and 246.422 mm
		// while `soic8` had the library's pads; with the pads of the standard part, 0.55 mm further out, the nets of U2 take other ways.
		// They were 19 vias and 256.406 mm while the router held the holes of two vias only 0.1 mm apart: two vias of VBUS had
		// 0.2 mm between their holes, and keeping them 0.25 apart takes a via more (D169).
		assert.deepStrictEqual([report.vias, report.copperLength], [20, 256.587]);
		// No two holes of the board are nearer than 0.25 mm, wall to wall, but two of one footprint: the socket's slots among them.
		const holes: { readonly shape: IBaseHalfBoardShape; readonly part: string | undefined }[] = [
			...built.copper.nets.flatMap(net => net.vias.map(via => ({ shape: { points: [via.at], radius: via.drill / 2 }, part: undefined }))),
			...built.layout.pads.flatMap(pad => pad.drill ? [{ shape: baseHalfBoardRoundedRect(pad.at, pad.drill, Math.min(...pad.drill) / 2, pad.rotate), part: pad.part }] : []),
			...built.layout.holes.map(hole => ({ shape: { points: [hole.at], radius: hole.diameter / 2 }, part: hole.part }))
		];
		const nearest = Math.min(...holes.flatMap((one, a) => holes.slice(a + 1).filter(other => one.part === undefined || one.part !== other.part).map(other => baseHalfBoardShapeGap(one.shape, other.shape).gap)));
		assert.ok(nearest >= 0.25, `${nearest} mm`);
		// Every trace is as wide as the rules ask, as the router drew it.
		assert.deepStrictEqual([...new Set(built.routing.copper.nets.flatMap(net => net.traces.map(trace => trace.width)))], [0.2]);
		assert.deepStrictEqual(built.check.extents, { top: { min: [-22.025, -11.75], max: [20, 8.975] }, bottom: { min: [-22.025, -11.75], max: [20, 5.201] } });
	});

	test('criterion 2: the same file builds to the same copper twice, byte for byte, and to the same files for a factory', () => {
		const first = build(measuredBoard());
		const second = build(measuredBoard());
		const copper = writeBaseHalfBoardCopper(first.copper);
		assert.ok(copper.length > 5000, `${copper.length} characters`);
		assert.strictEqual(writeBaseHalfBoardCopper(second.copper), copper);
		assert.deepStrictEqual(engine.fabricate(second.layout, second.copper), engine.fabricate(first.layout, first.copper));
	});

	test('criterion 3: two parts moved onto each other give their finding with its place', () => {
		const report = baseHalfBoardReport(build(boardWithPartsOnEachOther()));
		assert.strictEqual(report.ok, false);
		const onEachOther = report.findings.filter(finding => finding.kind === 'parts');
		assert.deepStrictEqual(onEachOther.map(finding => [finding.parts, finding.side, finding.message]), [[['R1', 'R2'], 'top', '"R1" and "R2" stand in each other\'s place on the top.']]);
		// The place is on the two parts, which stand at [-12.5, -6].
		assert.ok(Math.hypot(onEachOther[0].at[0] + 12.5, onEachOther[0].at[1] + 6) < 2, JSON.stringify(onEachOther[0].at));
		// Their pads of two nets lie on each other, which the check finds as copper that touches.
		assert.ok(report.findings.some(finding => finding.kind === 'clear' && finding.message === 'The pad R1.1 touches the pad R2.1 on the top.'));
	});

	test('criterion 3: a net whose pins cannot be joined is named with the pins left apart, and the other nets are drawn', () => {
		const report = baseHalfBoardReport(build(boardWithTrappedNet()));
		assert.strictEqual(report.ok, false);
		// The net without a path is a finding of `routed` (D188); the copper was drawn to the end without it.
		assert.strictEqual(report.routing, undefined);
		assert.deepStrictEqual(report.connected.filter(net => !net.connected), [{ net: 'TRAP', connected: false, pieces: [['CAGE.X'], ['TP1.1']] }]);
		assert.deepStrictEqual(report.findings.map(finding => [finding.kind, finding.nets, finding.parts, finding.at, finding.message]), [
			['routed', ['TRAP'], ['CAGE', 'TP1'], [3, 9], 'The net "TRAP" could not be routed: the router found no way between CAGE.X and TP1.1 that keeps the rules. Give it room around these pins: move the parts beside them apart, turn one, or widen the board, and check again.'],
			['connected', ['TRAP'], ['TP1'], [3, 9], 'The net "TRAP" is in 2 pieces that no copper joins: CAGE.X | TP1.1.']
		]);
		assert.ok(report.vias > 0 && report.copperLength > 200, `${report.vias} vias, ${report.copperLength} mm`);
	});

	test('criterion 3: copper asked through a hole gives its finding with its place', () => {
		const report = baseHalfBoardReport(build(boardWithCopperThroughHole()));
		assert.strictEqual(report.ok, false);
		assert.ok(kinds(report).includes('inside'), JSON.stringify(report.findings));
		const pad = report.findings.find(finding => finding.kind === 'inside' && finding.parts.includes('R4'));
		assert.deepStrictEqual([pad?.nets, pad?.parts, pad?.at, pad?.side, pad?.message], [['LED_A'], ['R4'], [12.825, 8.5], 'top', 'The pad R4.2 lies over the hole "H5".']);
	});

	test('parts turned by any angle, on both sides: the board builds, and the factory\'s files hold the copper where the check saw it', () => {
		const built = build(turnedBoard());
		const report = baseHalfBoardReport(built);
		assert.deepStrictEqual(report.findings, []);
		assert.deepStrictEqual([report.ok, report.connected], [true, [{ net: 'A', connected: true }, { net: 'B', connected: true }]]);
		// The net that asks for wider traces has them.
		assert.deepStrictEqual(built.copper.nets.map(net => [net.net, [...new Set(net.traces.map(trace => trace.width))]]), [['A', [0.2]], ['B', [0.3]]]);
		const files = new Map(engine.fabricate(built.layout, built.copper).map(file => [file.name, file.text]));
		for (const [name, side] of [['F_Cu.gbr', 'top'], ['B_Cu.gbr', 'bottom']] as const) {
			const gerber = readGerber(files.get(name)!);
			assert.deepStrictEqual(gerber.problems, [], name);
			const seen = built.check.extents[side]!;
			const drawn = gerber.box!;
			const apart = Math.max(Math.abs(drawn.min[0] - seen.min[0]), Math.abs(drawn.min[1] - seen.min[1]), Math.abs(drawn.max[0] - seen.max[0]), Math.abs(drawn.max[1] - seen.max[1]));
			assert.ok(apart < 0.001, `${name}: the copper lies ${apart} mm from where the check saw it`);
		}
		// The outline with its rounded corners, drawn with a line of 0.05.
		const edge = readGerber(files.get('Edge_Cuts.gbr')!);
		assert.deepStrictEqual([edge.problems, edge.box], [[], { min: [-17.025, -12.025], max: [17.025, 12.025] }]);
		// Every via, every pad with a hole, and the two holes of the socket are drilled.
		const plated = readDrill(files.get('drill-L1-L2.drl')!);
		assert.deepStrictEqual(plated.problems, []);
		assert.strictEqual(plated.tools.find(tool => tool.diameter === 0.3)?.holes.length, report.vias);
		assert.strictEqual(plated.tools.reduce((sum, tool) => sum + tool.holes.length, 0), report.vias + built.layout.pads.filter(pad => pad.drill).length);
		assert.deepStrictEqual(readDrill(files.get('drill_npth.drl')!).tools.map(tool => [tool.diameter, tool.holes.length]), [[0.7, 2]]);
	});

	test('the copper keeps away from pads that no net names, and from a hole, that lie between the pins of a net', () => {
		const built = build(boardWithUnusedPads());
		const report = baseHalfBoardReport(built);
		// Ten of the fourteen pads are in no net, and each lies on the line between the two pins of its row's net.
		assert.deepStrictEqual(built.layout.pads.filter(pad => pad.net === undefined).map(pad => pad.name), ['R1.2', 'R2.1', 'R2.2', 'R3.1', 'R3.2', 'R4.1', 'R4.2', 'R5.1', 'R6.2', 'R7.1']);
		assert.deepStrictEqual(report.findings, []);
		assert.deepStrictEqual([report.ok, report.connected], [true, [{ net: 'N', connected: true }, { net: 'M', connected: true }]]);
		// Both nets are drawn on the side of their pads: the copper goes round what lies between, not under it.
		assert.deepStrictEqual([report.vias, built.copper.nets.map(net => [...new Set(net.traces.map(trace => trace.side))])], [0, [['top'], ['top']]]);
	});

	test('a board that is not drawn in its time is reported with its nets not finished', () => {
		const board = read(measuredBoard());
		let now = 0;
		// A clock that goes on by a second each time it is read: the first look at it is already late.
		const built = buildBaseHalfBoard(board, engine, { now: () => now += 1000, time: 500 });
		const report = baseHalfBoardReport(built);
		assert.deepStrictEqual([report.ok, report.routing, report.vias, report.copperLength], [false, 'The copper was not drawn to the end within the 0.5 s the drawing is given: the nets drawn so far are kept, and each net that was not drawn is a finding of "routed".', 0, 0]);
		assert.deepStrictEqual(report.connected.map(net => net.connected), new Array(10).fill(false));
		// Each net it did not draw is not routed, for the time, with its pins (D195).
		assert.deepStrictEqual(kinds(report), ['routed', 'connected']);
		const notRouted = report.findings.filter(finding => finding.kind === 'routed');
		assert.ok(notRouted.length === 10 && notRouted.every(finding => / was not routed between .*: the time the drawing is given ran out before it was drawn\./.test(finding.message)), JSON.stringify(notRouted[0]));
	});

	test('criterion 6: the engine loads and builds with the network off, in Node and in what a worker of a window has', async function () {
		const asked: string[] = [];
		const refuse = (what: string) => function (...args: unknown[]): never {
			asked.push(`${what} ${String(args[0])}`);
			throw new Error('The network is off in this test.');
		};
		const global = globalThis as unknown as Record<string, unknown>;
		const kept = { fetch: global['fetch'], XMLHttpRequest: global['XMLHttpRequest'], WebSocket: global['WebSocket'] };
		global['fetch'] = refuse('fetch');
		global['XMLHttpRequest'] = refuse('XMLHttpRequest');
		global['WebSocket'] = refuse('WebSocket');
		const file = FileAccess.asFileUri(BASEHALF_BOARD_ENGINE_MODULE);
		let copper: string;
		try {
			// The module once more, so that it is loaded with the network off as well.
			const again: { readonly boardEngine: IBaseHalfBoardEngine } = await import(`${file.toString(true)}?network-off`);
			const built = build(measuredBoard(), again.boardEngine);
			assert.strictEqual(baseHalfBoardReport(built).ok, true);
			assert.ok(again.boardEngine.fabricate(built.layout, built.copper).length >= 9);
			copper = writeBaseHalfBoardCopper(built.routing.copper);
		} finally {
			Object.assign(global, kept);
		}
		assert.deepStrictEqual(asked, []);

		// The second half makes a thread of Node, which the test runner of Node has and a window's own process has not:
		// where these tests are run in a window, a real worker of a window is the smoke suite's to start.
		if (process.versions['electron'] && (process as { type?: string }).type === 'renderer') {
			this.skip();
		}

		// A worker of a window has no process, no Buffer, no require, and no window. A thread of Node takes its
		// own away before it runs the bundle. The bundle is one module whose last statement exports the engine;
		// in the thread that statement hands the engine to the thread instead.
		const source = await fs.readFile(file.fsPath, 'utf8');
		const exported = /export\s*\{\s*([\w$]+) as boardEngine\s*\};?/.exec(source);
		assert.ok(exported, 'the bundle exports boardEngine');
		const worker = new Worker(WORKER, { eval: true, workerData: { source: source.replace(exported[0], `globalThis.boardEngine = ${exported[1]};`) } });
		const answer = <T>(message: object) => new Promise<T>((resolve, reject) => {
			worker.once('message', resolve);
			worker.once('error', reject);
			worker.postMessage(message);
		});
		try {
			assert.deepStrictEqual(await answer({ kind: 'globals' }), { left: [], asked: [] });
			// The footprints come from the thread, the board is read and laid out here, and the thread draws its copper.
			const names = [...new Set([...measuredBoard().matchAll(/"footprint": "([^"]+)"/g)].map(match => match[1]))];
			const footprints = await answer<Record<string, IBaseHalfBoardFootprint | string>>({ kind: 'footprints', names });
			const reading = readBaseHalfBoard(measuredBoard(), name => footprints[name]);
			assert.deepStrictEqual(reading.errors, undefined);
			const layout = layOutBaseHalfBoard(reading.board!);
			const routing = await answer<IBaseHalfBoardRouting>({ kind: 'route', layout });
			assert.deepStrictEqual([routing.finished, routing.reason], [true, undefined]);
			assert.strictEqual(writeBaseHalfBoardCopper(routing.copper), copper, 'the copper is the same in a worker as in Node');
			const files = await answer<IBaseHalfBoardFile[]>({ kind: 'fabricate', layout, copper: routing.copper });
			assert.ok(files.length >= 9, `${files.length} files`);
			assert.deepStrictEqual(await answer({ kind: 'globals' }), { left: [], asked: [] });
		} finally {
			await worker.terminate();
		}
	});

	test('the bundle holds no call of the network', async () => {
		// The build of the bundle refuses the router's pipelines that ask a server, by their names and hosts.
		const source = await fs.readFile(FileAccess.asFileUri(BASEHALF_BOARD_ENGINE_MODULE).fsPath, 'utf8');
		for (const text of ['fetch(', 'XMLHttpRequest', 'WebSocket', 'sendBeacon', 'EventSource', 'importScripts']) {
			assert.strictEqual(source.includes(text), false, `the bundle holds "${text}"`);
		}
	});
});
