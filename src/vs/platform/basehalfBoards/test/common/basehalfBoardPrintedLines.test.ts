/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfBoardEngine, buildBaseHalfBoard } from '../../common/basehalfBoardEngine.js';
import { BaseHalfBoardVec2, IBaseHalfBoardFootprint, IBaseHalfBoardFootprintPad } from '../../common/basehalfBoardFormat.js';
import { IBaseHalfBoardShape, baseHalfBoardRoundedRect, roundBaseHalfBoardNumber } from '../../common/basehalfBoardGeometry.js';
import { layOutBaseHalfBoard } from '../../common/basehalfBoardLayout.js';
import { IBaseHalfBoardLine, baseHalfBoardMarkedPin, baseHalfBoardNotes, baseHalfBoardPrintBounds, printBaseHalfBoardFootprintLines, printBaseHalfBoardLines } from '../../common/basehalfBoardPrintedLines.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { baseHalfBoardReport } from '../../common/basehalfBoardReport.js';

/**
 * The lines printed beside the parts (docs/specs/boards.md, "Printed lines"
 * and "A light's mark"), on lines, pads, holes, and outlines written by hand:
 * the least width, the cut at what the mask leaves open and at the board's
 * edge, the pieces that stay lines, the pad a footprint's lines mark, and the
 * note of a light whose mark is beside its anode (acceptance criteria 26 and
 * 28).
 */
suite('BaseHalf boards: the lines printed beside the parts (D171)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	/** A pad of 0.5 by 0.5 about a middle, as the check holds it. */
	const square = (x: number, y: number, size = 0.5): IBaseHalfBoardShape => baseHalfBoardRoundedRect([x, y], [size, size], 0, 0);

	/** The lines as they are printed on a board, each as its points and its width. */
	function print(lines: readonly IBaseHalfBoardLine[], open: readonly IBaseHalfBoardShape[], outline?: readonly BaseHalfBoardVec2[], least = 0.15): IBaseHalfBoardLine[] {
		return printBaseHalfBoardLines(lines.map(line => ({ points: line.points, own: line.points, width: line.width })), baseHalfBoardPrintBounds(open, outline), least).lines;
	}

	const across: IBaseHalfBoardLine = { points: [[-1, 0], [3, 0]], width: 0.15 };

	test('a line thinner than silkWidth is printed that wide, a wider one keeps its width, and silkWidth 0 keeps every width', () => {
		const lines = [{ points: [[-1, 0], [1, 0]] as BaseHalfBoardVec2[], width: 0.05 }, { points: [[-1, 1], [1, 1]] as BaseHalfBoardVec2[], width: 0.25 }];
		assert.deepStrictEqual(print(lines, []).map(line => line.width), [0.15, 0.25]);
		assert.deepStrictEqual(print(lines, [], undefined, 0.2).map(line => line.width), [0.2, 0.25]);
		assert.deepStrictEqual(print(lines, [], undefined, 0).map(line => line.width), [0.05, 0.25]);
	});

	test('a line that nothing cuts is the same line, its points the same numbers', () => {
		const outline: BaseHalfBoardVec2[] = [[-5, -5], [5, -5], [5, 5], [-5, 5]];
		const line: IBaseHalfBoardLine = { points: [[-1.2, 0.875], [1.2, 0.875], [1.2, 0.875], [1.2, -0.875]], width: 0.2 };
		// The pad keeps more than half the width and 0.1 mm from the line: 0.875 - 0.475 - 0.1 = 0.3.
		assert.deepStrictEqual(print([line], [square(0, 0, 0.95)], outline), [line]);
	});

	test('a line that keeps the distance exactly, along a pad\'s side and turned by any angle with it, is whole', () => {
		// The pad's top side is at 0.25, and the line's middle 0.075 and 0.1 above it.
		const along: IBaseHalfBoardLine = { points: [[-1, 0.425], [3, 0.425]], width: 0.15 };
		assert.deepStrictEqual(print([along], [square(1, 0)]), [along]);
		for (const degrees of [17, 30, 45, 133]) {
			const turn = (point: BaseHalfBoardVec2): BaseHalfBoardVec2 => {
				const radians = degrees * Math.PI / 180;
				return [point[0] * Math.cos(radians) - point[1] * Math.sin(radians), point[0] * Math.sin(radians) + point[1] * Math.cos(radians)];
			};
			const turned: IBaseHalfBoardLine = { points: along.points.map(turn), width: 0.15 };
			assert.deepStrictEqual(print([turned], [baseHalfBoardRoundedRect(turn([1, 0]), [0.5, 0.5], 0, degrees)]), [turned], `${degrees} degrees`);
		}
	});

	test('a line across a pad is cut into the two pieces that keep half its width and 0.1 mm from it, each a line', () => {
		// The pad reaches from 0.75 to 1.25; the line keeps 0.075 and 0.1 from it.
		assert.deepStrictEqual(print([across], [square(1, 0)]), [{ points: [[-1, 0], [0.575, 0]], width: 0.15 }, { points: [[1.425, 0], [3, 0]], width: 0.15 }]);
		// A line 0.2 mm wide keeps 0.1 and 0.1.
		assert.deepStrictEqual(print([{ ...across, width: 0.2 }], [square(1, 0)]), [{ points: [[-1, 0], [0.55, 0]], width: 0.2 }, { points: [[1.45, 0], [3, 0]], width: 0.2 }]);
	});

	test('a line along a pad nearer than the distance is cut where it passes the pad, its round corners counted', () => {
		// 0.05 from the pad's top side, and beyond its corners until it is 0.175 from them.
		const reach = Math.sqrt(0.175 * 0.175 - 0.05 * 0.05);
		assert.deepStrictEqual(print([{ points: [[-1, 0.3], [3, 0.3]], width: 0.15 }], [square(1, 0)]), [
			{ points: [[-1, 0.3], [roundBaseHalfBoardNumber(0.75 - reach), 0.3]], width: 0.15 },
			{ points: [[roundBaseHalfBoardNumber(1.25 + reach), 0.3], [3, 0.3]], width: 0.15 }
		]);
		// A pad with rounded corners: the line keeps 0.175 from the arc, not from the corner of the box around it.
		const round = baseHalfBoardRoundedRect([1, 0], [0.5, 0.5], 0.25, 0);
		const arc = Math.sqrt(0.425 * 0.425 - 0.3 * 0.3);
		assert.deepStrictEqual(print([{ points: [[-1, 0.3], [3, 0.3]], width: 0.15 }], [round]), [
			{ points: [[-1, 0.3], [roundBaseHalfBoardNumber(1 - arc), 0.3]], width: 0.15 },
			{ points: [[roundBaseHalfBoardNumber(1 + arc), 0.3], [3, 0.3]], width: 0.15 }
		]);
	});

	test('a hole without copper cuts a line as a pad does', () => {
		assert.deepStrictEqual(print([across], [{ points: [[1, 0]], radius: 0.5 }]), [{ points: [[-1, 0], [0.325, 0]], width: 0.15 }, { points: [[1.675, 0], [3, 0]], width: 0.15 }]);
	});

	test('nothing is printed outside the board or nearer its edge than 0.1 mm', () => {
		const outline: BaseHalfBoardVec2[] = [[-2, -1], [2, -1], [2, 1], [-2, 1]];
		assert.deepStrictEqual(print([{ points: [[-3, 0], [3, 0]], width: 0.15 }], [], outline), [{ points: [[-1.825, 0], [1.825, 0]], width: 0.15 }]);
		// A line wholly outside the board, and one along its edge nearer than the distance.
		assert.deepStrictEqual(print([{ points: [[-3, 2], [3, 2]], width: 0.15 }, { points: [[-1, 0.85], [1, 0.85]], width: 0.15 }], [], outline), []);
	});

	test('the pieces of an outline that a cut leaves whole stay joined, and the outline is two lines where a pad cuts one side', () => {
		const outline: IBaseHalfBoardLine = { points: [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]], width: 0.15 };
		assert.deepStrictEqual(print([outline], [square(1, 0, 0.4)]), [
			{ points: [[-1, -1], [1, -1], [1, -0.375]], width: 0.15 },
			{ points: [[1, 0.375], [1, 1], [-1, 1], [-1, -1]], width: 0.15 }
		]);
	});

	test('what a cut leaves of a line that is shorter than the line is wide is left out', () => {
		// From 0.5 to the cut at 0.575 is 0.075 mm, and from the cut at 1.425 to 1.6 is 0.175.
		assert.deepStrictEqual(print([{ points: [[0.5, 0], [1.6, 0]], width: 0.15 }], [square(1, 0)]), [{ points: [[1.425, 0], [1.6, 0]], width: 0.15 }]);
	});

	test('a line is cut at the same share of each piece in its own frame', () => {
		const own: BaseHalfBoardVec2[] = across.points.map(point => [point[0] + 10, point[1] + 5]);
		const printed = printBaseHalfBoardLines([{ points: across.points, own, width: 0.1 }], baseHalfBoardPrintBounds([square(1, 0)], undefined), 0.15);
		assert.deepStrictEqual(printed.own, [{ points: [[9, 5], [10.575, 5]], width: 0.15 }, { points: [[11.425, 5], [13, 5]], width: 0.15 }]);
	});

	/** A pad of a chip of two pads, as the library's `0603` has it. */
	const chipPad = (pin: string, x: number): IBaseHalfBoardFootprintPad => ({ pin, at: [x, 0], size: [0.8, 0.95], round: 0, rotate: 0, drill: undefined, corners: undefined });
	/** An outline that closes on the side of the left pad, as the library prints beside its chips; and the same closing on the right. */
	const LEFT: BaseHalfBoardVec2[] = [[0.825, 0.875], [-1.425, 0.875], [-1.425, -0.875], [0.825, -0.875]];
	const RIGHT: BaseHalfBoardVec2[] = LEFT.map(point => [-point[0], point[1]]);
	const BOX: BaseHalfBoardVec2[] = [[-1.6, -0.8], [1.6, -0.8], [1.6, 0.8], [-1.6, 0.8], [-1.6, -0.8]];

	function footprint(lines: readonly BaseHalfBoardVec2[][], pins: readonly [string, string] = ['1', '2']): IBaseHalfBoardFootprint {
		return { pads: [chipPad(pins[0], -0.825), chipPad(pins[1], 0.825)], holes: [], lines: lines.map(points => ({ points, width: 0.1 })), body: undefined, overEdge: false };
	}

	test('the picture of a footprint prints its lines cut at its own pads and holes, and at least 0.15 mm wide', () => {
		const crossed: IBaseHalfBoardFootprint = { ...footprint([[[-2, 0], [2, 0]]]), holes: [{ at: [0, 0], diameter: 0.4 }] };
		// The pads reach from 0.425 to 1.225 each side of the middle, and the hole 0.2.
		assert.deepStrictEqual(printBaseHalfBoardFootprintLines(crossed, 0.15), [
			{ points: [[-2, 0], [-1.4, 0]], width: 0.15 },
			{ points: [[1.4, 0], [2, 0]], width: 0.15 }
		]);
	});

	test('a footprint\'s lines mark the pad more of their length lies beside, and an outline around both pads marks neither', () => {
		assert.deepStrictEqual([
			baseHalfBoardMarkedPin(footprint([LEFT]), '1', '2'),
			baseHalfBoardMarkedPin(footprint([RIGHT]), '1', '2'),
			baseHalfBoardMarkedPin(footprint([RIGHT]), '2', '1'),
			baseHalfBoardMarkedPin(footprint([BOX]), '1', '2'),
			baseHalfBoardMarkedPin(footprint([]), '1', '2'),
			baseHalfBoardMarkedPin(footprint([LEFT]), '1', '3')
		], ['1', '2', '2', undefined, undefined, undefined]);
	});

	/** A library of footprints of two pads with the lines above; `letters` numbers its pads A and K. */
	function library(name: string): IBaseHalfBoardFootprint | string {
		const lines = ({ left: [LEFT], right: [RIGHT], box: [BOX] } as Readonly<Record<string, BaseHalfBoardVec2[][]>>)[name];
		if (lines) {
			return footprint(lines);
		}
		return name === 'letters' ? footprint([LEFT], ['A', 'K']) : `The library of footprints reads no footprint named "${name}".`;
	}

	const LIGHTS = `{
		"board": 1,
		"outline": { "rect": [30, 20] },
		"parts": [
			{ "name": "D1", "footprint": "left", "at": [-8, 0], "pins": { "A": 1, "K": 2 }, "model": "led" },
			{ "name": "D2", "footprint": "left", "at": [-4, 0], "pins": { "K": 1, "A": 2 }, "model": "led" },
			{ "name": "D3", "footprint": "right", "at": [0, 0], "pins": { "K": 1, "A": 2 }, "model": "led" },
			{ "name": "D4", "footprint": "left", "at": [4, 0], "pins": { "A": 1, "K": 2 } },
			{ "name": "D5", "footprint": "box", "at": [8, 0], "pins": { "A": 1, "K": 2 }, "model": "led" },
			{ "name": "D6", "footprint": "letters", "at": [0, 6], "model": "led" },
			{ "name": "D7", "footprint": "right", "at": [0, -6], "side": "bottom", "pins": { "A": 1, "K": 2 }, "model": "led" }
		]
	}`;

	test('a light whose footprint marks its anode\'s pad has a note that names it and says what to change; one marked at its cathode, at neither, or without a model has none', () => {
		const reading = readBaseHalfBoard(LIGHTS, library);
		assert.deepStrictEqual(reading.errors, undefined);
		const said = 'and whoever assembles or inspects the board reads that mark as a light\'s cathode';
		assert.deepStrictEqual(baseHalfBoardNotes(reading.board!), [
			{ part: 'D1', message: `The printed lines of D1 mark its pad 1, ${said}; its cathode, K, is pad 2. Give the cathode the marked pad, "pins": { "K": 1, "A": 2 }, or take a footprint that marks pad 2.` },
			{ part: 'D3', message: `The printed lines of D3 mark its pad 2, ${said}; its cathode, K, is pad 1. Give the cathode the marked pad, "pins": { "K": 2, "A": 1 }, or take a footprint that marks pad 1.` },
			// The footprint numbers its pads A and K: no name of the file can be given another pad.
			{ part: 'D6', message: `The printed lines of D6 mark its pad A, ${said}; its cathode, K, is pad K. Take a footprint that marks pad K.` }
		]);
	});

	test('the notes are in the report after the findings, and change neither ok nor the findings; a board without one has no notes', () => {
		const noPours = (): never => { throw new Error('this test pours no copper'); };
		const engine: IBaseHalfBoardEngine = {
			footprint: library,
			namedFootprint: name => `The test's library gives no reading of "${name}".`,
			chip: () => { throw new Error('this test runs no board'); },
			footprints: () => ({ chips: [], families: [] }),
			route: () => { throw new Error('a board without a net is not given to the router'); },
			fabricate: () => [],
			polygons: { union: noPours, difference: noPours, intersection: noPours }
		};
		const report = (text: string) => baseHalfBoardReport(buildBaseHalfBoard(readBaseHalfBoard(text, library).board!, engine, { now: () => 0 }));
		const noted = report(LIGHTS);
		assert.deepStrictEqual([noted.ok, noted.findings, Object.keys(noted).slice(-2), noted.notes?.map(note => note.part)], [true, [], ['findings', 'notes'], ['D1', 'D3', 'D6']]);
		assert.strictEqual(Object.hasOwn(report(LIGHTS.replace(/"model": "led"/g, '"value": "red"')), 'notes'), false);
	});

	test('the layout prints each part\'s lines against the pads of every part of its side and the holes, and keeps them in the footprint\'s frame too', () => {
		const reading = readBaseHalfBoard(`{
			"board": 1,
			"outline": { "rect": [10, 6] },
			"holes": [ { "name": "H1", "at": [-2.5, 0.875], "diameter": 0.3 } ],
			"parts": [
				{ "name": "D1", "footprint": "left", "at": [-2, 0] },
				{ "name": "D2", "footprint": "box", "at": [1.2, 1.2], "rotate": 90 },
				{ "name": "D3", "footprint": "right", "at": [3, 0], "side": "bottom" }
			]
		}`, library);
		const layout = layOutBaseHalfBoard(reading.board!);
		const [d1, d2, d3] = layout.parts;
		// The hole at [-2.5, 0.875] cuts the top line of D1 from -2.825 to -2.175: the hole's radius, 0.15, half the line's width, and 0.1. The lines are 0.15 wide.
		assert.deepStrictEqual(d1.lines, [
			{ points: [[-1.175, 0.875], [-2.175, 0.875]], width: 0.15 },
			{ points: [[-2.825, 0.875], [-3.425, 0.875], [-3.425, -0.875], [-1.175, -0.875]], width: 0.15 }
		]);
		assert.deepStrictEqual(d1.footprintLines, [
			{ points: [[0.825, 0.875], [-0.175, 0.875]], width: 0.15 },
			{ points: [[-0.825, 0.875], [-1.425, 0.875], [-1.425, -0.875], [0.825, -0.875]], width: 0.15 }
		]);
		// D2, turned to stand upright at [1.2, 1.2], keeps its outline 0.2 mm from the board's edge at 3: it is whole.
		assert.deepStrictEqual(d2.lines.map(line => line.points.length), [5]);
		// D3 is on the bottom: its lines run under a pad of D2, which is on the top, and are not cut there.
		assert.deepStrictEqual(d3.lines.map(line => line.points.length), [4]);
	});
});
