/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { IBaseHalfBoardEngine, IBaseHalfBoardRouting } from '../../../../../platform/basehalfBoards/common/basehalfBoardEngine.js';
import { testFootprints } from '../../../../../platform/basehalfBoards/test/common/basehalfBoardTestFootprints.js';
import { BASEHALF_BOARDS_KEPT, BaseHalfBoardBuilds } from '../../common/basehalfBoardBuilds.js';
import { BaseHalfBoardBuildReply, IBaseHalfBoardBuildRequest } from '../../common/basehalfBoardWorkerProtocol.js';
import { TEST_BOARD_COPPER, TEST_BOARD_TEXT, TEST_RUN_BOARD_TEXT } from './basehalfBoardTestData.js';

/**
 * What the window's worker does with a build (docs/specs/boards.md, "The
 * card"), with the engine's libraries replaced: the router gives what the
 * test hands it, and the test counts how often it is asked.
 */

/** The operations on polygons of an engine whose test pours no copper. */
function noPours(): never {
	throw new Error('this test pours no copper');
}

suite('BaseHalf boards: what the worker keeps of a build (D162)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const drawn: IBaseHalfBoardRouting = { copper: TEST_BOARD_COPPER, finished: true, reason: undefined };
	const late: IBaseHalfBoardRouting = { copper: { nets: [] }, finished: false, reason: 'The copper was not drawn within 60 seconds.', late: true };

	function createBuilds() {
		const router = { answer: drawn, asked: 0, failure: undefined as string | undefined };
		const engine: IBaseHalfBoardEngine = {
			footprint: testFootprints,
			namedFootprint: name => `The test's library gives no reading of "${name}".`,
			chip: () => { throw new Error('this test runs no board'); },
			footprints: () => ({ chips: [], families: [] }),
			route: () => {
				router.asked++;
				if (router.failure !== undefined) {
					throw new Error(router.failure);
				}
				return router.answer;
			},
			fabricate: () => [],
			polygons: { union: noPours, difference: noPours, intersection: noPours }
		};
		let time = 0;
		const builds = new BaseHalfBoardBuilds(engine, () => time += 5);
		let id = 0;
		const build = (text: string, more: Partial<IBaseHalfBoardBuildRequest> = {}) => builds.build({ type: 'basehalf.board.build', id: ++id, text, shared: undefined, picture: undefined, board: false, ...more });
		const built = (text: string, more: Partial<IBaseHalfBoardBuildRequest> = {}) => build(text, more).reply as Extract<BaseHalfBoardBuildReply, { type: 'basehalf.board.built' }>;
		return { router, builds, build, built };
	}

	test('a text is built once: the card and the view of one file share the build, and a file written again with what it held costs nothing', () => {
		const { router, build, built } = createBuilds();
		const forCard = build(TEST_BOARD_TEXT, { picture: { width: 96, height: 72, side: 'top', clear: true } });
		const reply = forCard.reply as Extract<BaseHalfBoardBuildReply, { type: 'basehalf.board.built' }>;
		assert.deepStrictEqual({
			asked: router.asked, id: reply.id, errors: reply.errors, ok: reply.ok, unconnected: reply.unconnected, findings: reply.findings, routing: reply.routing, holds: reply.holds,
			// The picture goes to the window without a copy; the board is given only to one who asks for it.
			picture: reply.picture && [reply.picture.width, reply.picture.height, reply.picture.frame, forCard.transfer[0] === reply.picture.pixels.buffer], board: reply.board
		}, {
			// The net C has no copper: one net is not connected, which is the file's answer.
			asked: 1, id: 1, errors: undefined, ok: false, unconnected: 1, findings: 0, routing: undefined, holds: true,
			picture: [96, 72, [20, 10], true], board: undefined
		});
		const forView = built(TEST_BOARD_TEXT, { board: true });
		assert.deepStrictEqual([router.asked, forView.board?.layout.parts.map(part => part.name), forView.board?.parts[0], forView.picture, forView.holds], [1, ['R1', 'R2', 'C1', 'J1'], { name: 'R1', value: '10k', footprint: '0603' }, undefined, true]);

		// An error of the file is the file's answer too, and is kept.
		const wrong = built('{ "board": 2 }');
		assert.deepStrictEqual([wrong.errors?.length, wrong.ok, wrong.holds, built('{ "board": 2 }').errors?.length, router.asked], [1, false, true, 1, 1]);

		// What the view says of the parts of a board that runs: what each does, and the firmware of its microcontroller.
		const runs = built(TEST_RUN_BOARD_TEXT, { board: true });
		assert.deepStrictEqual(runs.board?.parts.map(part => [part.name, part.model, part.firmware]), [
			['J1', 'supply', undefined], ['U1', 'chip', 'build/main.hex'], ['R1', 'resistor', undefined], ['D1', 'led', undefined], ['D2', 'led', undefined], ['SW1', 'button', undefined], ['R2', undefined, undefined]
		]);
	});

	test('a board whose copper was not drawn because the time ran out is not kept: the next one who asks has it built again', () => {
		const { router, built } = createBuilds();
		router.answer = late;
		const first = built(TEST_BOARD_TEXT, { board: true });
		// The board says it in its own words, with each net it did not draw a finding of `routed` (D195).
		assert.deepStrictEqual([router.asked, first.ok, first.routing, first.holds, first.board?.copper.nets], [1, false, 'The copper was not drawn to the end within the 60 s the drawing is given: the nets drawn so far are kept, and each net that was not drawn is a finding of "routed".', false, []]);
		// The same text again: the router is asked again, and this time it finishes.
		router.answer = drawn;
		const second = built(TEST_BOARD_TEXT, { board: true });
		assert.deepStrictEqual([router.asked, second.routing, second.holds, second.board?.copper.nets.length], [2, undefined, true, 2]);
		// What it drew to the end is kept.
		built(TEST_BOARD_TEXT);
		assert.strictEqual(router.asked, 2);

		// A net without a path is the board's own: the router would say the same again, so it is kept.
		const other = TEST_BOARD_TEXT.replace('"value": "10k"', '"value": "12k"');
		router.answer = { copper: TEST_BOARD_COPPER, finished: false, reason: 'The router found no path for the net "C"; the other nets were drawn without it.' };
		const noPath = built(other);
		built(other);
		assert.deepStrictEqual([router.asked, noPath.holds, noPath.ok, noPath.routing], [3, true, false, 'The router found no path for the net "C"; the other nets were drawn without it.']);
	});

	test('the boards of the texts given last are kept, and a text the engine failed at is forgotten', () => {
		const { router, builds, build, built } = createBuilds();
		const text = (index: number) => TEST_BOARD_TEXT.replace('"value": "10k"', `"value": "${index}k"`);
		for (let index = 0; index <= BASEHALF_BOARDS_KEPT; index++) {
			built(text(index));
		}
		assert.strictEqual(router.asked, BASEHALF_BOARDS_KEPT + 1);
		// The newest are kept, and the one built longest ago is not.
		built(text(BASEHALF_BOARDS_KEPT));
		built(text(1));
		assert.strictEqual(router.asked, BASEHALF_BOARDS_KEPT + 1);
		built(text(0));
		assert.strictEqual(router.asked, BASEHALF_BOARDS_KEPT + 2);

		// The engine fails: the build fails, and nothing of that text is kept.
		router.failure = 'The router gave up.';
		assert.throws(() => build(text(99)), /The router gave up\./);
		builds.forget(text(99));
		router.failure = undefined;
		assert.deepStrictEqual([built(text(99)).holds, router.asked], [true, BASEHALF_BOARDS_KEPT + 4]);
	});
});
