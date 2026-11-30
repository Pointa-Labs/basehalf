/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { checkBaseHalfBoard } from '../../common/basehalfBoardCheck.js';
import { IBaseHalfBoardCopper, IBaseHalfBoardNetCopper, IBaseHalfBoardTrace, IBaseHalfBoardVia } from '../../common/basehalfBoardCopper.js';
import { IBaseHalfBoardEngine, IBaseHalfBoardRouteOptions, IBaseHalfBoardRoutePath, IBaseHalfBoardRouting, buildBaseHalfBoard } from '../../common/basehalfBoardEngine.js';
import { BaseHalfBoardSide, BaseHalfBoardVec2 } from '../../common/basehalfBoardFormat.js';
import { holdBaseHalfBoardCopper } from '../../common/basehalfBoardHold.js';
import { IBaseHalfBoardLayout, layOutBaseHalfBoard } from '../../common/basehalfBoardLayout.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { baseHalfBoardReport } from '../../common/basehalfBoardReport.js';
import { baseHalfBoardRouterWords, readBaseHalfBoardRefusal } from '../../common/basehalfBoardRefusals.js';
import { BASEHALF_BOARD_DRAWN_AGAIN, baseHalfBoardTurns, routeBaseHalfBoard } from '../../common/basehalfBoardRouting.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';

/**
 * How the copper is drawn (docs/specs/boards.md, "Drawing the copper",
 * D188), with a router that gives the copper a test hands it: the turns by
 * width, the copper held to the rules before it is drawn, a net drawn again
 * with what it broke given larger, what still breaks them left out, and the
 * finding of a net that could not be routed.
 *
 * The board is 20 by 10 mm with chips of two pads: R1 at [-5, 0] and R2 at
 * [5, 0], whose pads lie at x = -5.825, -4.175, 4.175, and 5.825, each 0.8
 * wide and 0.95 high, and R3, whose pads lie 0.825 to each side of it. The
 * net A joins R1.2 and R2.1, the pads 1 and 2 of the layout; B joins R1.1
 * and R2.2, the pads 0 and 3.
 */

/** The operations on polygons of an engine whose test pours no copper. */
function noPours(): never {
	throw new Error('this test pours no copper');
}

const trace = (points: readonly BaseHalfBoardVec2[], width = 0.2, side: BaseHalfBoardSide = 'top'): IBaseHalfBoardTrace => ({ side, width, points });
const via = (at: BaseHalfBoardVec2): IBaseHalfBoardVia => ({ at, pad: 0.6, drill: 0.3 });

/** A straight on the top along y = 0 between the inner pads, which passes 0.025 mm under the pads of R3 at [0, 0.6]. */
const STRAIGHT: readonly BaseHalfBoardVec2[] = [[-4.175, 0], [4.175, 0]];
/** A way under R3, a millimetre down. */
const DIPPED: readonly BaseHalfBoardVec2[] = [[-4.175, 0], [-3, -1], [3, -1], [4.175, 0]];
/** B around everything, three millimetres up. */
const AROUND: readonly BaseHalfBoardVec2[] = [[-5.825, 0], [-5.825, 3], [5.825, 3], [5.825, 0]];
/** B under A, 0.1 mm from its straight where they run side by side. */
const UNDER: readonly BaseHalfBoardVec2[] = [[-5.825, 0], [-5.825, -2], [-3, -2], [-3, -0.3], [3, -0.3], [3, -2], [5.825, -2], [5.825, 0]];

interface ITold {
	readonly nets: readonly string[];
	readonly options: IBaseHalfBoardRouteOptions;
}

/** A router that answers each turn with what `answer` gives for it, and tells each turn it was asked. */
function router(answer: (nets: readonly string[], turn: number) => IBaseHalfBoardRouting): { readonly engine: IBaseHalfBoardEngine; readonly told: ITold[] } {
	const told: ITold[] = [];
	const engine: IBaseHalfBoardEngine = {
		footprint: testFootprints,
		namedFootprint: name => `The test's library gives no reading of "${name}".`,
		chip: () => { throw new Error('this test runs no board'); },
		footprints: () => ({ chips: [], families: [] }),
		route: (layout, options) => {
			const nets = layout.nets.map(net => net.name);
			told.push({ nets, options });
			return answer(nets, told.length - 1);
		},
		fabricate: () => [],
		polygons: { union: noPours, difference: noPours, intersection: noPours }
	};
	return { engine, told };
}

/** Copper of nets, each a list of ways, a way its traces and its vias and the two pads it joins: what the router gives. */
function drawn(nets: readonly { readonly net: string; readonly ways: readonly { readonly pads: readonly number[]; readonly traces: readonly IBaseHalfBoardTrace[]; readonly vias?: readonly IBaseHalfBoardVia[] }[] }[]): IBaseHalfBoardRouting {
	const copper: IBaseHalfBoardNetCopper[] = [];
	const paths: IBaseHalfBoardRoutePath[] = [];
	for (const one of nets) {
		const traces: IBaseHalfBoardTrace[] = [], vias: IBaseHalfBoardVia[] = [];
		for (const way of one.ways) {
			paths.push({ net: one.net, pads: way.pads, traces: way.traces.map((_, index) => traces.length + index), vias: (way.vias ?? []).map((_, index) => vias.length + index) });
			traces.push(...way.traces);
			vias.push(...(way.vias ?? []));
		}
		copper.push({ net: one.net, traces, vias });
	}
	return { copper: { nets: copper }, finished: true, reason: undefined, paths };
}

suite('BaseHalf boards: drawing the copper, held to the rules (D188)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	function board(nets: string, parts = ''): { readonly text: string; readonly layout: IBaseHalfBoardLayout } {
		const text = `{
			"board": 1,
			"outline": { "rect": [20, 10] },
			"parts": [ { "name": "R1", "footprint": "0603", "at": [-5, 0] }, { "name": "R2", "footprint": "0603", "at": [5, 0] } ${parts} ],
			"nets": [ ${nets} ]
		}`;
		const reading = readBaseHalfBoard(text, testFootprints);
		assert.deepStrictEqual(reading.errors, undefined);
		return { text, layout: layOutBaseHalfBoard(reading.board!) };
	}

	function build(text: string, engine: IBaseHalfBoardEngine) {
		const reading = readBaseHalfBoard(text, testFootprints);
		return buildBaseHalfBoard(reading.board!, engine, { now: () => 0 });
	}

	const A = '{ "name": "A", "pins": ["R1.2", "R2.1"] }';
	const B = '{ "name": "B", "pins": ["R1.1", "R2.2"] }';
	const R3 = ', { "name": "R3", "footprint": "0603", "at": [0, 0.6] }';
	let time = 0;
	const now = () => time += 1;

	test('the nets are drawn in turns by their widths, the widest first, each turn with the copper drawn before', () => {
		const { layout } = board(`{ "name": "A", "pins": ["R1.2", "R2.1"], "width": 0.3 }, ${B}`);
		assert.deepStrictEqual(baseHalfBoardTurns(layout.nets).map(turn => turn.map(net => net.name)), [['A'], ['B']]);
		// The router drew A narrower than it asks: it is widened before it is held, and given to the next turn so wide.
		const { engine, told } = router(nets => nets[0] === 'A'
			? drawn([{ net: 'A', ways: [{ pads: [1, 2], traces: [trace(STRAIGHT, 0.2)] }] }])
			: drawn([{ net: 'B', ways: [{ pads: [0, 3], traces: [trace(AROUND)] }] }]));
		const routed = routeBaseHalfBoard(layout, layout.nets, engine, { time: 60000, now });
		assert.deepStrictEqual(told.map(one => [one.nets, one.options.obstacles?.map(obstacle => [obstacle.net, obstacle.side, obstacle.shape.points, obstacle.shape.radius]), one.options.farther]), [
			[['A'], undefined, undefined],
			[['B'], [['A', 'top', STRAIGHT, 0.15]], undefined]
		]);
		assert.deepStrictEqual([routed.routing.finished, routed.routing.copper.nets.map(net => [net.net, net.traces.map(one => one.width)]), routed.unrouted], [true, [['A', [0.3]], ['B', [0.2]]], []]);
	});

	test('a net whose copper breaks a rule is drawn again with what it broke given larger by what was missing, and the copper it gives then is kept', () => {
		const { layout } = board(A, R3);
		const { engine, told } = router(nets => drawn([{ net: 'A', ways: [{ pads: [1, 2], traces: [trace(told.length === 1 ? STRAIGHT : DIPPED)] }] }]));
		const routed = routeBaseHalfBoard(layout, layout.nets, engine, { time: 60000, now });
		// The straight came 0.025 mm from both pads of R3, the pads 4 and 5: each is given 0.125 mm larger and 0.01 more.
		assert.deepStrictEqual(told.map(one => [one.nets, one.options.farther && Object.fromEntries(Object.entries(one.options.farther.pads ?? {}).map(([pad, more]) => [pad, Number(more.toFixed(6))]))]), [[['A'], undefined], [['A'], { 4: 0.135, 5: 0.135 }]]);
		assert.deepStrictEqual([routed.routing.copper.nets.map(net => net.traces.map(one => one.points)), routed.unrouted], [[[DIPPED]], []]);
	});

	test('a net whose copper still breaks a rule after it was drawn again three times is not drawn, and is a finding of `routed` that says where and how much room it needs', () => {
		const { text, layout } = board(A, R3);
		const { engine, told } = router(() => drawn([{ net: 'A', ways: [{ pads: [1, 2], traces: [trace(STRAIGHT)] }] }]));
		const routed = routeBaseHalfBoard(layout, layout.nets, engine, { time: 60000, now });
		assert.strictEqual(told.length, 1 + BASEHALF_BOARD_DRAWN_AGAIN);
		// What it was given grew by what was missing each time it broke the rule again.
		assert.deepStrictEqual(Number(told[3].options.farther?.pads?.[5]?.toFixed(6)), 0.405);
		assert.deepStrictEqual([routed.routing.copper.nets, routed.unrouted.map(one => [one.net, one.why, one.ways, one.last?.label, Number(one.last?.gap.toFixed(6))])], [[], [['A', 'rules', [[1, 2]], 'the pad R3.2', 0.025]]]);

		const built = build(text, router(() => drawn([{ net: 'A', ways: [{ pads: [1, 2], traces: [trace(STRAIGHT)] }] }])).engine);
		const report = baseHalfBoardReport(built);
		assert.deepStrictEqual(report.findings.map(finding => [finding.kind, finding.nets, finding.parts, finding.at, finding.side, finding.message]), [
			['routed', ['A'], ['R1', 'R2', 'R3'], [0.425, 0.113], 'top', 'The net "A" could not be routed within the rules between R1.2 and R2.1: each time the router drew it, its copper came nearer than the rules allow, at last 0.025 mm from the pad R3.2 on the top, where the least gap is 0.15 mm. It needs 0.125 mm more room there: move the parts there apart (R3), turn one, or widen the board, and check again.'],
			['connected', ['A'], ['R2'], [4.175, 0], undefined, 'The net "A" is in 2 pieces that no copper joins: R1.2 | R2.1.']
		]);
		// The check finds no gap and no short in what was drawn, and the board is not ok.
		assert.deepStrictEqual([report.ok, report.routing, built.unrouted?.length], [false, undefined, 1]);
	});

	test('a net that asks a width of its own is told that a smaller width may make room', () => {
		const { text } = board('{ "name": "A", "pins": ["R1.2", "R2.1"], "width": 0.3 }', R3);
		const report = baseHalfBoardReport(build(text, router(() => drawn([{ net: 'A', ways: [{ pads: [1, 2], traces: [trace(STRAIGHT, 0.3)] }] }])).engine));
		assert.deepStrictEqual(report.findings[0].message, 'The net "A" could not be routed within the rules between R1.2 and R2.1: each time the router drew it, its copper came nearer than the rules allow, at last it touched the pad R3.2 on the top, where the least gap is 0.15 mm. It needs 0.175 mm more room there: move the parts there apart (R3), turn one, widen the board, or give the net a smaller width than its 0.3 mm, and check again.');
	});

	test('of a net with two ways of which one breaks a rule each time, the other way is drawn', () => {
		// A third pin of A on R3, 3 mm up: the way from R2.1 to it passes over the pad R3.2, which is of no net.
		const { text, layout } = board('{ "name": "A", "pins": ["R1.2", "R2.1", "R3.1"] }', ', { "name": "R3", "footprint": "0603", "at": [0, 3] }');
		const answer = () => drawn([{
			net: 'A', ways: [
				{ pads: [1, 2], traces: [trace(STRAIGHT)] },
				{ pads: [2, 4], traces: [trace([[4.175, 0], [4.175, 2.45], [-0.825, 2.45], [-0.825, 3]])] }
			]
		}]);
		const routed = routeBaseHalfBoard(layout, layout.nets, router(answer).engine, { time: 60000, now });
		assert.deepStrictEqual([routed.routing.copper.nets.map(net => net.traces.map(one => one.points)), routed.unrouted.map(one => [one.net, one.ways])], [[[STRAIGHT]], [['A', [[2, 4]]]]]);
		const report = baseHalfBoardReport(build(text, router(answer).engine));
		assert.deepStrictEqual(report.findings.map(finding => [finding.kind, finding.message]), [
			['routed', 'The net "A" could not be routed within the rules between R2.1 and R3.1: each time the router drew it, its copper came nearer than the rules allow, at last it touched the pad R3.2 on the top, where the least gap is 0.15 mm. It needs 0.175 mm more room there: move the parts there apart (R3), turn one, or widen the board, and check again.'],
			['connected', 'The net "A" is in 2 pieces that no copper joins: R1.2, R2.1 | R3.1.']
		]);
	});

	test('a net whose width cannot reach its pin between the pads of a part of fine pitch is told the width that does, and not to move parts (D195)', () => {
		// U1's two pads are 0.25 mm wide at a pitch of 0.5 mm, 0.25 mm apart. The net A, 0.6 mm wide, ends on U1.1: the end of its
		// trace comes within 0.075 mm of U1.2 each time, where the rules ask 0.15. A trace on that pad keeps 0.15 mm from the pad
		// beside at a width of 0.25 + 2 × (0.25 - 0.15) = 0.45 mm or less, which no move of a part changes.
		const fine = ', { "name": "U1", "footprint": { "pads": [{ "pin": 1, "at": [0, 0], "size": [0.25, 1.5] }, { "pin": 2, "at": [0.5, 0], "size": [0.25, 1.5] }] }, "at": [0, 2] }';
		const { text } = board('{ "name": "A", "pins": ["R1.2", "U1.1"], "width": 0.6 }', fine);
		const report = baseHalfBoardReport(build(text, router(() => drawn([{ net: 'A', ways: [{ pads: [1, 4], traces: [trace([[-4.175, 0], [-4.175, 2], [0, 2]], 0.6)] }] }])).engine));
		const routed = report.findings.find(finding => finding.kind === 'routed')!;
		assert.match(routed.message, /^The net "A" could not be routed within the rules between R1\.2 and U1\.1: each time the router drew it, its copper came nearer than the rules allow, .* Its width of 0\.6 mm does not reach U1\.1 between the pads of U1, which stand 0\.25 mm apart: a trace on its pad keeps 0\.15 mm from the pad beside only at a width of 0\.45 mm or less, and no move of a part gives it more room there\. Give the net a width of 0\.45 mm or less, and check again\.$/);
	});

	test('a net that is connected all the same has no finding of `routed`', () => {
		// The way that breaks the rule is one of two that join the same pins; the other joins them.
		const { text } = board(A, R3);
		const report = baseHalfBoardReport(build(text, router(() => drawn([{ net: 'A', ways: [{ pads: [1, 2], traces: [trace(DIPPED)] }, { pads: [1, 2], traces: [trace(STRAIGHT)] }] }])).engine));
		assert.deepStrictEqual([report.ok, report.findings], [true, []]);
	});

	test('of two nets of one turn whose copper is too near, the later in the file is drawn again, with the copper of the other given larger', () => {
		const { layout } = board(`${A}, ${B}`);
		const { engine, told } = router(nets => nets.length === 2
			? drawn([{ net: 'A', ways: [{ pads: [1, 2], traces: [trace(STRAIGHT)] }] }, { net: 'B', ways: [{ pads: [0, 3], traces: [trace(UNDER)] }] }])
			: drawn([{ net: 'B', ways: [{ pads: [0, 3], traces: [trace(AROUND)] }] }]));
		const routed = routeBaseHalfBoard(layout, layout.nets, engine, { time: 60000, now });
		// They ran 0.1 mm apart: A is kept, and B is drawn again with A's trace 0.06 mm wider on each side.
		assert.deepStrictEqual(told.map(one => [one.nets, one.options.obstacles?.map(obstacle => [obstacle.net, Number(obstacle.shape.radius.toFixed(6))])]), [[['A', 'B'], undefined], [['B'], [['A', 0.16]]]]);
		assert.deepStrictEqual([routed.routing.copper.nets.map(net => [net.net, net.traces.map(one => one.points)]), routed.unrouted], [[['A', [STRAIGHT]], ['B', [AROUND]]], []]);
	});

	test('a net stopped where no pad lies within a millimetre names the part of the nearest pad as the one there', () => {
		// B runs under A, 0.1 mm from it, each time it is drawn: it is stopped by A's trace at [3, -0.15], between the ends of
		// the two traces there, 1.185 mm from R2.1, the nearest pad.
		const { text } = board(`${A}, ${B}`);
		const answer = (nets: readonly string[]) => drawn([
			...(nets.includes('A') ? [{ net: 'A', ways: [{ pads: [1, 2], traces: [trace(STRAIGHT)] }] }] : []),
			{ net: 'B', ways: [{ pads: [0, 3], traces: [trace(UNDER)] }] }
		]);
		const report = baseHalfBoardReport(build(text, router(answer).engine));
		assert.deepStrictEqual(report.findings.map(finding => [finding.kind, finding.nets, finding.parts, finding.at, finding.message]), [
			['routed', ['B'], ['R1', 'R2'], [3, -0.15], 'The net "B" could not be routed within the rules between R1.1 and R2.2: each time the router drew it, its copper came nearer than the rules allow, at last 0.1 mm from a trace of the net "A" on the top, where the least gap is 0.15 mm. It needs 0.05 mm more room there: move the parts there apart (R2), turn one, or widen the board, and check again.'],
			['connected', ['B'], ['R2'], [5.825, 0], 'The net "B" is in 2 pieces that no copper joins: R1.1 | R2.2.']
		]);
	});

	/** What a router says when it stops for the routes it refused: no copper, and each route with its net and its two pads (D191). */
	const refusing = (...routes: { readonly net: string; readonly pads: readonly [number, number] }[]): IBaseHalfBoardRouting => ({
		copper: { nets: [] }, finished: false, reason: `The router refused a route of the net "${routes[0].net}".`, refused: routes
	});

	test('a route the router refuses of a net of two pads leaves that net out, and the other nets are drawn: a finding of `routed` with the route\'s pins (D191)', () => {
		const { text, layout } = board(`${A}, ${B}`);
		const answer = (nets: readonly string[]) => nets.includes('B') ? refusing({ net: 'B', pads: [0, 3] }) : drawn([{ net: 'A', ways: [{ pads: [1, 2], traces: [trace(STRAIGHT)] }] }]);
		const { engine, told } = router(answer);
		const routed = routeBaseHalfBoard(layout, layout.nets, engine, { time: 60000, now });
		assert.deepStrictEqual([told.map(one => one.nets), routed.routing.finished, routed.routing.copper.nets.map(net => net.net), routed.unrouted], [[['A', 'B'], ['A']], true, ['A'], [{ net: 'B', why: 'path', ways: [[0, 3]] }]]);
		const report = baseHalfBoardReport(build(text, router(answer).engine));
		assert.deepStrictEqual([report.ok, report.routing, report.findings.map(finding => [finding.kind, finding.nets, finding.parts, finding.at, finding.message])], [false, undefined, [
			['routed', ['B'], ['R1', 'R2'], [5.825, 0], 'The net "B" could not be routed: the router found no way between R1.1 and R2.2 that keeps the rules. Give it room around these pins: move the parts beside them apart, turn one, or widen the board, and check again.'],
			['connected', ['B'], ['R2'], [5.825, 0], 'The net "B" is in 2 pieces that no copper joins: R1.1 | R2.2.']
		]]);
	});

	test('a route the router refuses of a net of more pads leaves out its pad with less room alone, and the rest of the net is drawn (D191)', () => {
		// The net C joins R1.1, R2.2, and R3.1, the pads 0, 3, and 4; R4 stands 0.25 mm above R3, so R3.1 has less room than R1.1.
		const parts = ', { "name": "R3", "footprint": "0603", "at": [0, 3] }, { "name": "R4", "footprint": "0603", "at": [0, 4.2] }';
		const { text, layout } = board(`${A}, { "name": "C", "pins": ["R1.1", "R2.2", "R3.1"] }`, parts);
		const answer = (_nets: readonly string[], turn: number) => turn % 2 === 0 ? refusing({ net: 'C', pads: [0, 4] }) : drawn([
			{ net: 'A', ways: [{ pads: [1, 2], traces: [trace(STRAIGHT)] }] },
			// C below everything, 3 mm down.
			{ net: 'C', ways: [{ pads: [0, 3], traces: [trace([[-5.825, 0], [-5.825, -3], [5.825, -3], [5.825, 0]])] }] }
		]);
		const { engine, told } = router(answer);
		const routed = routeBaseHalfBoard(layout, layout.nets, engine, { time: 60000, now });
		// The router is asked again for C without R3.1, whose pad is the layout's fifth.
		assert.deepStrictEqual(told.map(one => one.nets), [['A', 'C'], ['A', 'C']]);
		assert.deepStrictEqual([routed.routing.copper.nets.map(net => net.net), routed.unrouted], [['A', 'C'], [{ net: 'C', why: 'path', ways: [[4, 0]], at: 4 }]]);
		const report = baseHalfBoardReport(build(text, router(answer).engine));
		assert.deepStrictEqual(report.findings.map(finding => [finding.kind, finding.nets, finding.parts, finding.at, finding.side, finding.message]), [
			['routed', ['C'], ['R3', 'R1'], [-0.825, 3], 'top', 'The net "C" could not be routed: the router found no way between R3.1 and R1.1 that keeps the rules. Give it room around these pins: move the parts beside them apart, turn one, or widen the board, and check again.'],
			['connected', ['C'], ['R3'], [-0.825, 3], undefined, 'The net "C" is in 2 pieces that no copper joins: R1.1, R2.2 | R3.1.']
		]);
	});

	test('where the router then refuses a route from the other pad of the route, that is the pad it cannot reach: the first comes back, and the other is left out; and where it refuses the route between the two pads left, the rest of the net is left out (D191)', () => {
		const parts = ', { "name": "R3", "footprint": "0603", "at": [0, 3] }, { "name": "R4", "footprint": "0603", "at": [0, 4.2] }';
		const { layout } = board(`${A}, { "name": "C", "pins": ["R1.1", "R2.2", "R3.1"] }`, parts);
		const { engine, told } = router((_nets, turn) => turn === 0 ? refusing({ net: 'C', pads: [0, 4] }) : turn === 1 ? refusing({ net: 'C', pads: [0, 3] }) : drawn([
			{ net: 'A', ways: [{ pads: [1, 2], traces: [trace(STRAIGHT)] }] },
			// From R2.2 up, under R3.2, and up into R3.1.
			{ net: 'C', ways: [{ pads: [3, 4], traces: [trace([[5.825, 0], [5.825, 2], [-0.825, 2], [-0.825, 3]])] }] }
		]));
		const routed = routeBaseHalfBoard(layout, layout.nets, engine, { time: 60000, now });
		assert.strictEqual(told.length, 3);
		assert.deepStrictEqual(routed.unrouted, [{ net: 'C', why: 'path', ways: [[0, 4]], at: 0 }]);
		// Where it then refuses the route between the two pads left, the rest of the net is left out as a net of two pads is.
		const again = router((_nets, turn) => turn === 0 ? refusing({ net: 'C', pads: [0, 4] }) : turn === 1 ? refusing({ net: 'C', pads: [0, 3] }) : turn === 2 ? refusing({ net: 'C', pads: [3, 4] }) : drawn([
			{ net: 'A', ways: [{ pads: [1, 2], traces: [trace(STRAIGHT)] }] }
		]));
		const none = routeBaseHalfBoard(layout, layout.nets, again.engine, { time: 60000, now });
		assert.deepStrictEqual([again.told.map(one => one.nets), none.routing.copper.nets.map(net => net.net), none.unrouted], [
			[['A', 'C'], ['A', 'C'], ['A', 'C'], ['A']], ['A'], [{ net: 'C', why: 'path', ways: [[3, 4]] }, { net: 'C', why: 'path', ways: [[0, 4]], at: 0 }]
		]);
	});

	test('the router\'s sentences are read for the routes they refuse, by the pads they name or the routes the router made, and its own names of pads are written as pins (D191)', () => {
		const parts = ', { "name": "R3", "footprint": "0603", "at": [0, 3] }';
		const { layout } = board(`${A}, { "name": "C", "pins": ["R1.1", "R2.2", "R3.1"] }`, parts);
		// Before it routes, the routes of a precheck, five at most and how many more.
		assert.deepStrictEqual(readBaseHalfBoardRefusal('Static reachability precheck failed: 2 route(s) have no legal path under the current reservation and start-region rules A (pad_1->pad_2), C_mst1 (pad_0->pad_4), +3 more', layout), {
			routes: [{ net: 'A', pads: [1, 2] }, { net: 'C', pads: [0, 4] }], more: 3
		});
		// While it routes, a route by its connection, whose pads the routes the router made give.
		assert.deepStrictEqual(readBaseHalfBoardRefusal('No path for 26 (C_mst0) after allowing movable routes to be rerouted', layout, new Map([['C_mst0', [3, 4]]])), { routes: [{ net: 'C', pads: [3, 4] }], more: 0 });
		assert.deepStrictEqual(readBaseHalfBoardRefusal('No path for 3 (A) after allowing movable routes to be rerouted', layout), { routes: [{ net: 'A', pads: undefined }], more: 0 });
		// A sentence that names no route of a net of the board is none.
		assert.strictEqual(readBaseHalfBoardRefusal('Start port 512 has no incident regions', layout), undefined);
		assert.strictEqual(baseHalfBoardRouterWords('Cell count exceeds at pad_4 near hole_0 and laid_2', { ...layout, holes: [{ name: 'H1', part: undefined, at: [0, 0], diameter: 1 }] }), 'Cell count exceeds at R3.1 near the hole "H1" and the copper laid before routing');
	});

	test('a net the router finds no path for is a finding of `routed`, and the other nets of its turn are drawn', () => {
		const { text } = board(`${A}, ${B}`);
		const { engine, told } = router(() => ({ ...drawn([{ net: 'A', ways: [{ pads: [1, 2], traces: [trace(STRAIGHT)] }] }]), finished: false, reason: 'The router found no path for the net "B"; the other nets were drawn without it.', left: ['B'] }));
		const built = build(text, engine);
		const report = baseHalfBoardReport(built);
		assert.deepStrictEqual([told.length, report.ok, report.routing, report.connected.map(net => net.connected)], [1, false, undefined, [true, false]]);
		assert.deepStrictEqual(report.findings.map(finding => [finding.kind, finding.nets, finding.parts, finding.at, finding.message]), [
			['routed', ['B'], ['R1', 'R2'], [5.825, 0], 'The net "B" could not be routed: the router found no way between R1.1 and R2.2 that keeps the rules. Give it room around these pins: move the parts beside them apart, turn one, or widen the board, and check again.'],
			['connected', ['B'], ['R2'], [5.825, 0], 'The net "B" is in 2 pieces that no copper joins: R1.1 | R2.2.']
		]);
	});

	test('a drawing whose time runs out between turns keeps the copper of the turns it finished, and the nets it did not draw are not routed for the time', () => {
		const { layout } = board(`{ "name": "A", "pins": ["R1.2", "R2.1"], "width": 0.4 }, { "name": "B", "pins": ["R1.1", "R2.2"], "width": 0.3 }, { "name": "C", "pins": ["R3.1", "R4.1"] }`, ', { "name": "R3", "footprint": "0603", "at": [0, 4] }, { "name": "R4", "footprint": "0603", "at": [0, -4] }');
		let clock = 0;
		const { engine, told } = router(nets => drawn([{ net: nets[0], ways: [] }]));
		const routed = routeBaseHalfBoard(layout, layout.nets, engine, { time: 1500, now: () => clock += 1000 });
		// The clock went on by a second at each look: the first turn had all of the time, the second what was left, and the third none.
		// What the two turns drew is kept, and the net of the third is not routed, for the time (D195).
		assert.deepStrictEqual([told.length, routed.routing.late, routed.routing.copper.nets.map(net => net.net), routed.unrouted.map(net => [net.net, net.why]), routed.routing.reason],
			[2, true, ['A', 'B'], [['C', 'time']], 'The copper was not drawn to the end within the 1.5 s the drawing is given: the nets drawn so far are kept, and each net that was not drawn is a finding of "routed".']);
	});

	test('a router that gives up for a reason that names no net leaves the board without copper, and says why', () => {
		const { layout } = board(`${A}, ${B}`);
		const routed = routeBaseHalfBoard(layout, layout.nets, router(() => ({ copper: { nets: [] }, finished: false, reason: 'The router could not draw the copper: it broke.' })).engine, { time: 60000, now });
		assert.deepStrictEqual([routed.routing.finished, routed.routing.reason, routed.unrouted], [false, 'The router could not draw the copper: it broke.', []]);
	});

	test('the hold measures what the check measures: a trace, a via, and the hole of a via against pads, copper, holes, and the edge', () => {
		const { layout } = board(`${A}, ${B}`, ', { "name": "J1", "footprint": "pinrow2", "at": [0, 3.5] }');
		const holed: IBaseHalfBoardLayout = { ...layout, holes: [{ name: 'H1', part: undefined, at: [-2.5, -3], diameter: 1 }] };
		// A's trace runs 0.85 mm from the middle of the hole H1 and 0.05 mm from the end of B's; one via of A lies 0.4 mm from the
		// board's edge, and another 0.8 mm from the middle of J1's pad 2, over the pad, with 0.15 mm between their holes.
		const copper: IBaseHalfBoardCopper = {
			nets: [
				{ net: 'A', traces: [trace([[-4, -2.15], [-1, -2.15]])], vias: [via([9.6, 0]), via([2.07, 3.5])] },
				{ net: 'B', traces: [trace([[-3, -1], [-3, -1.9]])], vias: [] }
			]
		};
		const breaks = holdBaseHalfBoardCopper(holed, copper, { nets: [] }, []);
		assert.deepStrictEqual(breaks.map(one => [one.net, one.piece.kind, one.label, Number(one.gap.toFixed(3)), one.asked, one.distance]), [
			['A', 'trace', 'the hole "H1"', 0.25, 0.3, 'distance'],
			['A', 'trace', 'a trace of the net "B"', 0.05, 0.15, 'gap'],
			['A', 'via', 'the board\'s edge', 0.1, 0.3, 'distance'],
			['A', 'via', 'the pad J1.2', -0.25, 0.15, 'gap'],
			['A', 'via', 'the hole of the pad J1.2', 0.15, 0.25, 'distance between holes'],
			['B', 'trace', 'a trace of the net "A"', 0.05, 0.15, 'gap']
		]);
		// The check finds the same: each of its findings of this copper is a rule the hold finds broken.
		assert.deepStrictEqual(checkBaseHalfBoard(holed, copper).findings.filter(finding => finding.kind !== 'connected').map(finding => finding.message), [
			'The pad J1.2 touches a via of the net "A" on the top, which is in no net.',
			'A trace of the net "A" is 0.05 mm from a trace of the net "B" on the top; the least gap is 0.15 mm.',
			'A trace of the net "A" is 0.25 mm from the hole "H1"; the least distance is 0.3 mm.',
			'A via of the net "A" is 0.1 mm from the board\'s edge; the least distance is 0.3 mm.',
			'The hole of the pad J1.2 is 0.15 mm from the hole of a via of the net "A"; the least distance between holes is 0.25 mm.'
		]);
	});

	test('copper that the hold passes is copper of which the check finds nothing, on boards drawn at random', () => {
		const { layout } = board(`${A}, ${B}`, ', { "name": "J1", "footprint": "pinrow2", "at": [0, 3.5] }, { "name": "R3", "footprint": "0603", "at": [0, -2], "rotate": 30 }');
		// A generator of numbers that is the same on every machine.
		let seed = 188;
		const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
		const point = (): BaseHalfBoardVec2 => [Number((random() * 19 - 9.5).toFixed(3)), Number((random() * 9 - 4.5).toFixed(3))];
		let held = 0, broken = 0;
		for (let board = 0; board < 300; board++) {
			const nets: IBaseHalfBoardNetCopper[] = ['A', 'B'].map(net => ({
				net,
				traces: random() < 0.8 ? [trace([point(), point()], 0.2, random() < 0.5 ? 'top' : 'bottom')] : [],
				vias: random() < 0.4 ? [via(point())] : []
			}));
			const copper = { nets };
			const breaks = holdBaseHalfBoardCopper(layout, copper, { nets: [] }, []);
			// The check's findings of the copper drawn: those that name a trace or a via.
			const found = checkBaseHalfBoard(layout, copper).findings.filter(finding => (finding.kind === 'clear' || finding.kind === 'inside') && /\b(a|A) (trace|via) of the net\b/.test(finding.message));
			assert.strictEqual(breaks.length === 0, found.length === 0, `board ${board}: ${breaks.map(one => one.label).join(', ')} | ${found.map(finding => finding.message).join(' | ')}`);
			if (breaks.length === 0) {
				held++;
			} else {
				broken++;
			}
		}
		// Both kinds of copper were drawn.
		assert.ok(held > 20 && broken > 20, `${held} held, ${broken} broken`);
	});
});
