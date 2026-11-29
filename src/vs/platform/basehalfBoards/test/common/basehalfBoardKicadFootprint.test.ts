/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { gatherBaseHalfWorldShared, IBaseHalfWorldSharedFiles } from '../../../basehalfWorlds/common/basehalfWorldShared.js';
import { describeBaseHalfBoardFootprint } from '../../common/basehalfBoardFootprintDescription.js';
import { IBaseHalfBoardFootprintPad } from '../../common/basehalfBoardFormat.js';
import { baseHalfBoardFootprintFileNames, IBaseHalfBoardKicadFootprint, isBaseHalfBoardKicadFootprintName, readBaseHalfBoardKicadFootprint } from '../../common/basehalfBoardKicadFootprint.js';
import { BASEHALF_BOARD_NO_NUMBER, layOutBaseHalfBoard } from '../../common/basehalfBoardLayout.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { baseHalfBoardReport } from '../../common/basehalfBoardReport.js';
import { checkBaseHalfBoard } from '../../common/basehalfBoardCheck.js';
import { baseHalfBoardSexpHead, baseHalfBoardSexpString, isBaseHalfBoardSexpList, readBaseHalfBoardSexp, writeBaseHalfBoardSexp, writeBaseHalfBoardSexpNumber } from '../../common/basehalfBoardSexp.js';
import { KICAD10_SHAPES, KICAD5_MODULE, KICAD8_SOCKET, KICAD9_SLOTTED, KICAD_ONE_PART_IN_EACH_VERSION, KICAD_OWN_CLEARANCE, KICAD_REFUSED } from './basehalfBoardTestKicad.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';

/**
 * Footprints from KiCad files (docs/specs/boards.md, "Footprints from KiCad
 * files"): the S-expressions, the reader of footprint files on footprints
 * written by hand as KiCad 5, 8, 9, and 10 write them, its refusals with
 * their lines, and a board that names footprint files: acceptance criteria
 * 16 and 17.
 */
suite('BaseHalf boards: footprints from KiCad files (D166)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	function read(text: string): IBaseHalfBoardKicadFootprint {
		const reading = readBaseHalfBoardKicadFootprint(text);
		assert.deepStrictEqual(reading.kicad ? undefined : [reading.problem, reading.line], undefined);
		return reading.kicad!;
	}

	/** The line of a text on which a piece of it first stands, counted from 1. */
	function lineOf(text: string, piece: string): number {
		return text.slice(0, text.indexOf(piece)).split('\n').length;
	}

	/** What a test compares of a pad: the numbers that say where its copper is. */
	function padOf(pad: IBaseHalfBoardFootprintPad): object {
		return { pin: pad.pin, at: pad.at, size: pad.size, round: pad.round, rotate: pad.rotate, ...(pad.drill ? { drill: pad.drill } : {}), ...(pad.corners ? { corners: pad.corners } : {}) };
	}

	test('S-expressions are read with the line of each item, strings with their escapes, and every way a file may be broken', () => {
		const read = readBaseHalfBoardSexp('(a "b \\"c\\" \\\\ d"\n\t(e 1.5 -2)\n\t(f "")\n)\n');
		assert.ok(read.value);
		const [head, string, e, f] = read.value.list;
		assert.deepStrictEqual([baseHalfBoardSexpHead(read.value), string, isBaseHalfBoardSexpList(e) && e.line, isBaseHalfBoardSexpList(f) && f.list[1]], [
			'a', { atom: 'b "c" \\ d', quoted: true, line: 1 }, 2, { atom: '', quoted: true, line: 3 }
		]);
		assert.strictEqual(head && !isBaseHalfBoardSexpList(head) && head.quoted, false);
		assert.deepStrictEqual([
			readBaseHalfBoardSexp('(a (b)'),
			readBaseHalfBoardSexp('(a) b'),
			readBaseHalfBoardSexp('(a "b'),
			readBaseHalfBoardSexp('(a))'),
			readBaseHalfBoardSexp('a'),
			readBaseHalfBoardSexp('  \n')
		].map(one => [one.problem, one.problem === undefined ? undefined : one.line]), [
			['a parenthesis is not closed', 1],
			['there is more after the list that ends the file', 1],
			['a string in quotes does not end', 1],
			['there is more after the list that ends the file', 1],
			['the file does not begin with a parenthesis', 1],
			['the file is empty', 1]
		]);
	});

	test('S-expressions are written as KiCad lays out its files, numbers to the millionth without an exponent', () => {
		assert.strictEqual(writeBaseHalfBoardSexp(['pad', baseHalfBoardSexpString('1'), 'smd', 'rect', ['at', 1.5, -0.25], ['layers', baseHalfBoardSexpString('F.Cu'), baseHalfBoardSexpString('a "b"')], ['primitives', ['gr_poly', ['pts', ['xy', 0, 0]]]]]),
			'(pad "1" smd rect\n\t(at 1.5 -0.25)\n\t(layers "F.Cu" "a \\"b\\"")\n\t(primitives\n\t\t(gr_poly\n\t\t\t(pts\n\t\t\t\t(xy 0 0)\n\t\t\t)\n\t\t)\n\t)\n)');
		assert.deepStrictEqual([0.1 + 0.2, -0, 1e-7, 2.0000004, 148.5 - 0.000001, -3, 1e21 / 1e21].map(writeBaseHalfBoardSexpNumber), ['0.3', '0', '0', '2', '148.499999', '-3', '1']);
	});

	test('a footprint is a KiCad footprint file by the end of its name, and a board file names its files each once', () => {
		assert.deepStrictEqual(['parts/usb_c.kicad_mod', 'A.KICAD_MOD', '.kicad_mod', 'soic8', 'parts/usb_c.mod'].map(isBaseHalfBoardKicadFootprintName), [true, true, false, false, false]);
		const text = '{ "board": 1, "parts": [ { "footprint": "a.kicad_mod" }, { "footprint": "0603" }, { "footprint": { "file": "../b.kicad_mod", "overEdge": true } }, { "footprint": "a.kicad_mod" }, { "footprint": { "pads": [] } }, ], }';
		assert.deepStrictEqual(baseHalfBoardFootprintFileNames(text), ['a.kicad_mod', '../b.kicad_mod']);
		assert.deepStrictEqual([baseHalfBoardFootprintFileNames('not json'), baseHalfBoardFootprintFileNames('{ "world": 1, "objects": [] }')], [[], []]);
	});

	test('a socket as KiCad 8 writes it: its pads in a row, one pin of four shield pads with slots, two holes without copper, the printed lines, and the courtyard', () => {
		const kicad = read(KICAD8_SOCKET);
		const { footprint } = kicad;
		const row = (pin: string, x: number, wide: boolean) => ({ pin, at: [x, 3.6], size: [wide ? 0.6 : 0.3, 1.2], round: wide ? 0.15 : 0, rotate: 0 });
		assert.deepStrictEqual(footprint.pads.map(padOf), [
			row('A1', -3.2, true), row('A4', -2.4, true), row('B8', -1.75, false), row('A5', -1.25, false), row('B7', -0.75, false), row('A6', -0.25, false),
			row('A7', 0.25, false), row('B6', 0.75, false), row('A8', 1.25, false), row('B5', 1.75, false), row('B4', 2.4, true), row('B1', 3.2, true),
			// KiCad's y points down: a pad at (-4.3 -2.9) of the file is at y 2.9 here. A slot is turned with its pad.
			{ pin: 'S1', at: [-4.3, 2.9], size: [1, 2.1], round: 0.5, rotate: 0, drill: [0.6, 1.7] },
			{ pin: 'S1', at: [4.3, 2.9], size: [1, 2.1], round: 0.5, rotate: 0, drill: [0.6, 1.7] },
			{ pin: 'S1', at: [-4.3, -1.3], size: [1, 1.6], round: 0.5, rotate: 0, drill: [0.6, 1.2] },
			{ pin: 'S1', at: [4.3, -1.3], size: [1, 1.6], round: 0.5, rotate: 0, drill: [0.6, 1.2] }
		]);
		assert.deepStrictEqual(footprint.holes, [{ at: [-2.9, 2.4], diameter: 0.65 }, { at: [2.9, 2.4], diameter: 0.65 }]);
		// The lines of the silk screen, and not those of the fabrication layer or the text.
		assert.deepStrictEqual(footprint.lines, [
			{ points: [[-4.5, -3.9], [4.5, -3.9]], width: 0.12 },
			{ points: [[-4.5, 0.2], [-4.5, -3.9]], width: 0.12 },
			{ points: [[4.5, 0.2], [4.5, -3.9]], width: 0.12 }
		]);
		assert.deepStrictEqual(footprint.body, [[-5.3, 4.8], [5.3, 4.8], [5.3, -4.2], [-5.3, -4.2]]);
		assert.deepStrictEqual([kicad.name, kicad.left, kicad.clearance, kicad.side, kicad.angle, footprint.overEdge], ['test_socket', [], undefined, 'top', 0, false]);
		// Pin 1 is the first pad with a number where none is numbered 1, and the pads in a row are 0.5 apart.
		const described = describeBaseHalfBoardFootprint(footprint);
		assert.deepStrictEqual([described.pin1, described.pitch, described.place], [[-3.2, 3.6], 0.5, [-5.3, -4.2, 5.3, 4.8]]);
	});

	test('a part with slots as KiCad 9 writes it: a slot in a rectangle, an oval, and a rounded pad turned by a quarter, an arc beside it, and a courtyard that is a polygon', () => {
		const kicad = read(KICAD9_SLOTTED);
		assert.deepStrictEqual(kicad.footprint.pads.map(padOf), [
			{ pin: '1', at: [0, 0], size: [2.4, 3.6], round: 0, rotate: 0, drill: [1, 2.6] },
			{ pin: '2', at: [6, 0], size: [2.4, 3.6], round: 1.2, rotate: 0, drill: [1, 2.6] },
			{ pin: '3', at: [3, -4.7], size: [2.4, 3.6], round: 0.6, rotate: 90, drill: [1, 2.6] }
		]);
		assert.deepStrictEqual(kicad.footprint.body, [[-2, 3.4], [8, 3.4], [8, -7.2], [-2, -7.2]]);
		// The arc is short lines from its start through its middle to its end, all within the tolerance of its circle.
		const arc = kicad.footprint.lines[0].points;
		assert.deepStrictEqual([arc[0], arc[arc.length - 1], arc.length > 10, kicad.footprint.lines[1]], [[-1.6, 2.2], [7.6, 2.2], true, { points: [[-1.6, -2.4], [-1.6, -6.6]], width: 0.12 }]);
		const highest = arc.reduce((top, point) => point[1] > top[1] ? point : top);
		assert.ok(Math.abs(highest[0] - 3) < 0.2 && Math.abs(highest[1] - 3.1) < 0.002, `the arc passes its middle: ${highest}`);
		assert.deepStrictEqual(kicad.left, []);
	});

	test('a part of other shapes as KiCad 10 writes it: a polygon, a trapezoid, cut corners, a pad turned by 30 degrees, and paste of its own, which is said', () => {
		const kicad = read(KICAD10_SHAPES);
		assert.deepStrictEqual(kicad.footprint.pads.map(padOf), [
			// The anchor of the custom pad lies inside its polygon, which is the pad, about the anchor's place.
			{ pin: '1', at: [-2.5, 1], size: [1.3, 1.1], round: 0, rotate: 0, corners: [[-0.5, 0.5], [0.8, 0.5], [0.8, -0.1], [0.2, -0.1], [0.2, -0.6], [-0.5, -0.6]] },
			// KiCad's corners of a trapezoid with a delta in y: the side at KiCad's +y, which is below here, is the wider.
			{ pin: '2', at: [-2.5, -1.5], size: [1.5, 0.8], round: 0, rotate: 0, corners: [[-0.75, -0.4], [0.75, -0.4], [0.45, 0.4], [-0.45, 0.4]] },
			// The corner KiCad calls top left is cut by a quarter of the shorter side.
			{ pin: '3', at: [2.5, -1.5], size: [1.2, 0.8], round: 0, rotate: 0, corners: [[-0.6, 0.2], [-0.4, 0.4], [0.6, 0.4], [0.6, -0.4], [-0.6, -0.4]] },
			{ pin: '4', at: [2.5, 1], size: [1, 0.5], round: 0.1, rotate: 30 },
			{ pin: 'EP', at: [0, 0], size: [2, 2], round: 0, rotate: 0 }
		]);
		assert.deepStrictEqual(kicad.left, [
			`Paste of the file's own, on lines ${lineOf(KICAD10_SHAPES, '(pad "EP"')}, ${lineOf(KICAD10_SHAPES, '(pad "" smd roundrect\n\t\t(at -0.5')}, and ${lineOf(KICAD10_SHAPES, '(pad "" smd roundrect\n\t\t(at 0.5')}: BaseHalf puts paste on each pad without a hole, as its copper is.`,
			`Filled printing, on line ${lineOf(KICAD10_SHAPES, '(fp_poly')}: BaseHalf prints its outline.`
		]);
		// A filled shape of no width is printed as its outline 0.1 mm wide; a circle as short lines around it; lines of a courtyard that close are its outline.
		assert.deepStrictEqual([kicad.footprint.lines[0], kicad.footprint.lines.length, kicad.footprint.lines[1].points.length > 8], [
			{ points: [[-3, 2.6], [3, 2.6], [3, 1.8], [-3, 1.8], [-3, 2.6]], width: 0.1 }, 2, true
		]);
		assert.deepStrictEqual(kicad.footprint.body, [[-4, 3.2], [4, 3.2], [4, -3.2], [-4, -3.2]]);
	});

	test('a part as KiCad 5 wrote it: a module of bare names whose arc is its centre, its start, and an angle that goes with the clock', () => {
		const kicad = read(KICAD5_MODULE);
		assert.deepStrictEqual(kicad.footprint.pads.map(padOf), [
			{ pin: '1', at: [-0.8, 0], size: [0.9, 1.1], round: 0.225, rotate: 0 },
			{ pin: '2', at: [0.8, 0], size: [0.9, 1.1], round: 0.225, rotate: 0 }
		]);
		// From (1.2, 0) a quarter with the clock seen from the top ends at (0, -1.2), as KiCad 10 reads it.
		const arc = kicad.footprint.lines[0].points.map(point => point.map(value => Number(value.toFixed(6))));
		assert.deepStrictEqual([arc[0], arc[arc.length - 1], kicad.footprint.lines[0].width], [[1.2, 0], [0, -1.2], 0.12]);
		assert.deepStrictEqual([kicad.name, kicad.footprint.body], ['test_legacy', [[-1.5, 0.9], [1.5, 0.9], [1.5, -0.9], [-1.5, -0.9]]]);
	});

	test('one part written by KiCad 5, 8, 9, and 10 is read to the same footprint', () => {
		const footprints = Object.values(KICAD_ONE_PART_IN_EACH_VERSION).map(text => read(text));
		for (const kicad of footprints.slice(1)) {
			assert.deepStrictEqual([kicad.footprint, kicad.name, kicad.left], [footprints[0].footprint, footprints[0].name, footprints[0].left]);
		}
		assert.deepStrictEqual(footprints[0].footprint.pads.map(padOf), [
			{ pin: '1', at: [-0.75, 0], size: [0.8, 0.9], round: 0.2, rotate: 0 },
			{ pin: '2', at: [0.75, 0], size: [0.9, 0.9], round: 0.45, rotate: 0, drill: [0.5, 0.5] }
		]);
	});

	test('criterion 17: what a board of this version does not hold is refused, with what it is and its line', () => {
		for (const refused of KICAD_REFUSED) {
			const reading = readBaseHalfBoardKicadFootprint(refused.text);
			assert.ok(reading.problem?.includes(refused.words), `${reading.problem} has "${refused.words}"`);
			assert.strictEqual(reading.kicad ? undefined : reading.line, refused.line, refused.words);
		}
	});

	test('a footprint of a board file is read back with its place, its angle, its side, and its nets: KiCad keeps a part of the bottom mirrored in y', () => {
		// A footprint on the bottom, turned, with a pad turned in it, as KiCad 10 wrote it when the part of the file above was turned over.
		const kicad = read(`(footprint "probe"
			(layer "B.Cu")
			(at 30 20 30)
			(pad "1" smd rect (at 1 -0.5) (size 1 0.4) (layers "B.Cu" "B.Mask" "B.Paste") (net 1 "GND"))
			(pad "2" smd roundrect (at -1 0.5 30) (size 0.8 0.6) (layers "B.Cu" "B.Mask" "B.Paste") (roundrect_rratio 0.25) (net "VBUS"))
		)`);
		// The pads as they stand in the footprint on the top: pad 1 of 30 degrees at (1, 0.5) of KiCad's file, which is (1, -0.5) here.
		assert.deepStrictEqual([kicad.side, kicad.angle, kicad.at, kicad.nets, kicad.footprint.pads.map(padOf)], ['bottom', 30, [30, 20], ['GND', 'VBUS'], [
			{ pin: '1', at: [1, -0.5], size: [1, 0.4], round: 0, rotate: 30 },
			{ pin: '2', at: [-1, 0.5], size: [0.8, 0.6], round: 0.15, rotate: 0 }
		]]);
	});

	suite('a board that names footprint files', () => {

		const SHARED_PATH = 'boards/main.board.json';

		function boardText(footprint: string, rules = '', more = ''): string {
			return [
				'{',
				'"board": 1,',
				'"outline": { "rect": [30, 20] },',
				`${rules}"parts": [`,
				`{ "name": "J1", "footprint": ${footprint}, "at": [0, 0], "pins": { "VBUS": "A4", "GND": "A1" } },`,
				'{ "name": "R1", "footprint": "0603", "at": [8, 6] }',
				'],',
				`"nets": [ { "name": "GND", "pins": ["J1.GND", "J1.B1", "R1.1"] }${more} ]`,
				'}'
			].join('\n');
		}

		function shared(files: Readonly<Record<string, string>>): IBaseHalfWorldSharedFiles {
			return { path: SHARED_PATH, texts: new Map(Object.entries(files)) };
		}

		test('a part takes the pads of its footprint file, read from the folder of the board file, and a net names them by their numbers and names', () => {
			const reading = readBaseHalfBoard(boardText('"parts/socket.kicad_mod"', '', ', { "name": "SHIELD", "pins": ["J1.S1", "R1.2"] }'), testFootprints, shared({ 'boards/parts/socket.kicad_mod': KICAD8_SOCKET }));
			assert.deepStrictEqual(reading.errors, undefined);
			const part = reading.board!.parts[0];
			assert.deepStrictEqual([part.footprintName, part.footprint.pads.length, part.footprint.holes.length, part.footprint.overEdge], ['parts/socket.kicad_mod', 16, 2, false]);
			const layout = layOutBaseHalfBoard(reading.board!);
			assert.deepStrictEqual(layout.nets.map(net => [net.name, net.pads.map(index => layout.pads[index].name)]), [
				['GND', ['J1.GND', 'J1.B1', 'R1.1']],
				// The four pads of one number are one pin.
				['SHIELD', ['J1.S1', 'J1.S1', 'J1.S1', 'J1.S1', 'R1.2']]
			]);
		});

		test('a footprint object with a file says what the file has no word for: that the part hangs over the edge', () => {
			const reading = readBaseHalfBoard(boardText('{ "file": "parts/socket.kicad_mod", "overEdge": true }'), testFootprints, shared({ 'boards/parts/socket.kicad_mod': KICAD8_SOCKET }));
			assert.deepStrictEqual([reading.errors, reading.board?.parts[0].footprint.overEdge, reading.board?.parts[0].footprintName], [undefined, true, 'parts/socket.kicad_mod']);
		});

		test('a footprint file that is not there, one that is refused, a clearance larger than the board\'s, and a path that does not end as a file\'s are errors at the part\'s footprint', () => {
			const messages = (text: string, files: Readonly<Record<string, string>>) => readBaseHalfBoard(text, testFootprints, shared(files)).errors?.map(error => [error.path, error.line, error.message]);
			assert.deepStrictEqual(messages(boardText('"parts/gone.kicad_mod"'), {}), [['parts[0].footprint', 5, 'The footprint file "parts/gone.kicad_mod" is not there or cannot be read.']]);
			assert.deepStrictEqual(messages(boardText('"parts/refused.kicad_mod"'), { 'boards/parts/refused.kicad_mod': KICAD_REFUSED[0].text }), [
				['parts[0].footprint', 5, 'The footprint file "parts/refused.kicad_mod" cannot be used: the pad "2" has its hole away from the middle of its copper, on line 10 of the file.']
			]);
			// A clearance of its own larger than the board's is an error; no larger, the board's clearance holds it.
			const own = (rules: string) => `{ "board": 1, "outline": { "rect": [10, 10] }, ${rules}"parts": [ { "name": "J1", "footprint": { "file": "parts/own.kicad_mod" }, "at": [0, 0] } ] }`;
			assert.deepStrictEqual(messages(own(''), { 'boards/parts/own.kicad_mod': KICAD_OWN_CLEARANCE }), [
				['parts[0].footprint.file', 1, 'The footprint file "parts/own.kicad_mod" asks a clearance of 0.4 mm of its own, on line 10 of the file, and a board holds every pad to its "clearance", which is 0.15: give the board a clearance of 0.4 or more.']
			]);
			assert.deepStrictEqual(messages(own('"rules": { "clearance": 0.4 }, '), { 'boards/parts/own.kicad_mod': KICAD_OWN_CLEARANCE }), undefined);
			assert.deepStrictEqual(messages(boardText('"parts/socket.mod"'), {})?.map(one => one[2]), [
				'The library of footprints reads no footprint named "parts/socket.mod". A KiCad footprint file is named by its path, which ends in .kicad_mod.'
			]);
			assert.deepStrictEqual(messages(boardText('{ "file": "parts/socket.kicad_mod", "pads": [] }'), {})?.map(one => one[2]), ['A footprint has its "pads" or its "file", and not both.']);
		});

		test('a copper pad without a number is in no net, no name of "pins" is given to it, and the report does not list it as a pin left without a net', () => {
			const unnumbered = '(footprint "test_mount"\n\t(layer "F.Cu")\n\t(pad "1" smd rect (at -1 0) (size 1 1) (layers "F.Cu" "F.Paste" "F.Mask"))\n\t(pad "" smd rect (at 1 0) (size 1 1) (layers "F.Cu" "F.Paste" "F.Mask"))\n)\n';
			const text = '{ "board": 1, "outline": { "rect": [10, 10] }, "parts": [ { "name": "M1", "footprint": "mount.kicad_mod", "at": [0, 0] } ] }';
			const reading = readBaseHalfBoard(text, testFootprints, { path: 'main.board.json', texts: new Map([['mount.kicad_mod', unnumbered]]) });
			const layout = layOutBaseHalfBoard(reading.board!);
			assert.deepStrictEqual(layout.pads.map(pad => [pad.pin, pad.name, pad.net]), [['1', 'M1.1', undefined], ['', `M1 ${BASEHALF_BOARD_NO_NUMBER}`, undefined]]);
			const copper = { nets: [] };
			const report = baseHalfBoardReport({ layout, copper, routing: { copper, finished: true, reason: undefined }, check: checkBaseHalfBoard(layout, copper), routingTime: 0 });
			assert.deepStrictEqual(report.unconnected, ['M1.1']);
			const named = readBaseHalfBoard(text.replace('"at": [0, 0]', '"at": [0, 0], "pins": { "X": "" }'), testFootprints, { path: 'main.board.json', texts: new Map([['mount.kicad_mod', unnumbered]]) });
			assert.deepStrictEqual(named.errors?.map(error => [error.path, error.message]), [['parts[0].pins.X', 'A pad without a number is in no net, and no name is given to it: give "X" the number of a pad that has one.']]);
		});

		test('the footprint files are gathered with the files the board shares sizes with, from the folder of the board file', async () => {
			const asked: string[] = [];
			const gathered = await gatherBaseHalfWorldShared('{ "shared": ["sizes.world.json"] }', 'boards/main.board.json', async path => {
				asked.push(path);
				return path === 'boards/sizes.world.json' ? '{ "world": 1 }' : path === 'parts/socket.kicad_mod' ? KICAD8_SOCKET : undefined;
			}, ['../parts/socket.kicad_mod', 'gone.kicad_mod']);
			assert.deepStrictEqual([asked, [...gathered.texts.keys()], gathered.texts.get('boards/gone.kicad_mod')], [
				['parts/socket.kicad_mod', 'boards/gone.kicad_mod', 'boards/sizes.world.json'],
				['parts/socket.kicad_mod', 'boards/gone.kicad_mod', 'boards/sizes.world.json'],
				undefined
			]);
		});
	});

	test('a footprint file that a board left with its angle has its pads at their angles in the footprint: the footprint\'s own is taken away', () => {
		const turned = read('(footprint "turned"\n\t(layer "F.Cu")\n\t(at 0 0 90)\n\t(pad "1" smd rect (at 1 0 90) (size 1 0.5) (layers "F.Cu" "F.Paste" "F.Mask"))\n)\n');
		assert.deepStrictEqual(turned.footprint.pads.map(padOf), [{ pin: '1', at: [1, 0], size: [1, 0.5], round: 0, rotate: 0 }]);
	});
});
