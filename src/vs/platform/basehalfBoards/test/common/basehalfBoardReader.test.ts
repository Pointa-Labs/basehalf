/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { IBaseHalfBoard, IBaseHalfBoardFileError, isBaseHalfBoardFileName } from '../../common/basehalfBoardFormat.js';
import { layOutBaseHalfBoard } from '../../common/basehalfBoardLayout.js';
import { readBaseHalfBoard } from '../../common/basehalfBoardReader.js';
import { testFootprints } from './basehalfBoardTestFootprints.js';

/**
 * Reading a board file: acceptance criterion 4 of docs/specs/boards.md, every
 * error of the file with its place and its line.
 */
suite('BaseHalf boards: reading a board file (D162)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	function board(text: string): IBaseHalfBoard {
		const reading = readBaseHalfBoard(text, testFootprints);
		assert.deepStrictEqual(reading.errors, undefined);
		return reading.board!;
	}

	function errors(text: string): readonly IBaseHalfBoardFileError[] {
		const reading = readBaseHalfBoard(text, testFootprints);
		assert.strictEqual(reading.board, undefined);
		return reading.errors!;
	}

	/** A board of two parts and one net, each on a line of its own, with what a test puts in its place. */
	function small(changes: { readonly top?: string; readonly parts?: string; readonly nets?: string } = {}): string {
		return [
			'{',
			'"board": 1,',
			'"outline": { "rect": [20, 10] },',
			changes.top ?? '"thickness": 1.6,',
			'"parts": [',
			changes.parts ?? '{ "name": "R1", "footprint": "0603", "at": [-5, 0] },\n{ "name": "R2", "footprint": "0603", "at": [5, 0] }',
			'],',
			'"nets": [',
			changes.nets ?? '{ "name": "A", "pins": ["R1.2", "R2.1"] }',
			']',
			'}'
		].join('\n');
	}

	test('a file is a board file by the end of its name', () => {
		assert.strictEqual(isBaseHalfBoardFileName('main.board.json'), true);
		assert.strictEqual(isBaseHalfBoardFileName('Main.Board.JSON'), true);
		assert.strictEqual(isBaseHalfBoardFileName('.board.json'), false);
		assert.strictEqual(isBaseHalfBoardFileName('board.json'), false);
		assert.strictEqual(isBaseHalfBoardFileName('enclosure.world.json'), false);
	});

	test('the example of the specification is read, with comments, a comma after the last entry, and what the file leaves out', () => {
		const read = board(`{
			// A regulator and a light.
			"board": 1,
			"outline": { "rect": [46, 30], "round": 2 },
			"rules": { "clearance": 0.15, "width": 0.2 },
			"holes": [
				{ "name": "m1", "at": [-20, -12.5], "diameter": 2.7 }
			],
			"parts": [
				{ "name": "U1", "footprint": "sot223", "at": [-4, 0], "value": "AMS1117-3.3",
					"pins": { "GND": 1, "VOUT": 2, "VIN": 3 } },
				{ "name": "C1", "footprint": "0603", "at": [-10, 0], "rotate": 90, "value": "10uF" },
				{ "name": "R1", "footprint": "0603", "at": [6, 8], "value": "330" },
				{ "name": "D1", "footprint": "0603", "at": [10, 8], "value": "green", "pins": { "K": 1, "A": 2 } },
			],
			"nets": [
				{ "name": "5V", "pins": ["U1.VIN", "C1.1"] },
				{ "name": "GND", "pins": ["U1.GND", "C1.2", "D1.K"] },
				{ "name": "LED", "pins": ["R1.2", "D1.A"], "width": 0.3 },
			],
		}`);
		// The least gap between two holes is KiCad's default for a board where the file gives none (D169), and the least width of a printed line what factories state (D171).
		// The copper's thickness and the rise it may warm by at its current, which a run holds it to (D191).
		assert.deepStrictEqual(read.rules, { clearance: 0.15, width: 0.2, via: [0.6, 0.3], edge: 0.3, holeGap: 0.25, silkWidth: 0.15, copper: 0.035, rise: 10 });
		assert.strictEqual(read.thickness, 1.6);
		assert.deepStrictEqual(read.outline, { kind: 'rect', size: [46, 30], center: [0, 0], round: 2 });
		assert.deepStrictEqual(read.holes.map(hole => [hole.name, hole.at, hole.diameter, hole.line, hole.path]), [['m1', [-20, -12.5], 2.7, 7, 'holes[0]']]);
		assert.deepStrictEqual(read.parts.map(part => [part.name, part.footprintName, part.at, part.rotate, part.side, part.value, part.line]), [
			['U1', 'sot223', [-4, 0], 0, 'top', 'AMS1117-3.3', 10],
			['C1', '0603', [-10, 0], 90, 'top', '10uF', 12],
			['R1', '0603', [6, 8], 0, 'top', '330', 13],
			['D1', '0603', [10, 8], 0, 'top', 'green', 14]
		]);
		assert.deepStrictEqual([...read.parts[0].pins], [['GND', '1'], ['VOUT', '2'], ['VIN', '3']]);
		// The light's cathode is pad 1, which `0603` marks (D171).
		assert.deepStrictEqual(read.nets.map(net => [net.name, net.width, net.pins.map(pin => `${pin.part}.${pin.pin}`)]), [
			['5V', 0.2, ['U1.3', 'C1.1']],
			['GND', 0.2, ['U1.1', 'C1.2', 'D1.1']],
			['LED', 0.3, ['R1.2', 'D1.2']]
		]);
	});

	test('a number may be an expression over the parameters of the file', () => {
		const read = board(small({
			top: '"parameters": { "pitch": 2.5, "half": "pitch / 2" }, "rules": { "width": "pitch / 10", "via": ["0.3 * 2", 0.3] },',
			parts: '{ "name": "R1", "footprint": "0603", "at": ["-2 * pitch", 0], "rotate": "45 * 2" },\n{ "name": "R2", "footprint": "0603", "at": ["4 * half", "half"] }'
		}));
		assert.deepStrictEqual([...read.parameters], [['pitch', 2.5], ['half', 1.25]]);
		assert.deepStrictEqual([read.rules.width, read.rules.via, read.parts[0].at, read.parts[0].rotate, read.parts[1].at], [0.25, [0.6, 0.3], [-5, 0], 90, [5, 1.25]]);
		assert.deepStrictEqual(errors(small({ parts: '{ "name": "R1", "footprint": "0603", "at": ["pitch", 0] }', nets: '' })), [
			{ path: 'parts[0].at[0]', line: 6, message: '"pitch" cannot be worked out: no parameter is named "pitch".' }
		]);
	});

	test('a parameter of a board has no range: a range makes a parameter of a world a joint (D181)', () => {
		assert.deepStrictEqual(errors(small({ top: '"parameters": { "pitch": { "value": 2.5, "range": [2, 3] } },' })), [
			{ path: 'parameters.pitch', line: 4, message: '"pitch" is a number, or an expression in quotes: a board\'s parameters have no range, which makes a parameter of a world a joint.' }
		]);
	});

	test('a footprint may be its pads, written in the file', () => {
		const read = board(small({
			parts: '{ "name": "TP1", "at": [0, 0], "footprint": { "overEdge": true, "pads": [ { "pin": 1, "at": [0, 0], "size": [2, 1], "round": 0.5 }, { "pin": "S", "at": [3, 0], "size": [1.6, 1.6], "drill": 0.9 } ] } },\n{ "name": "R2", "footprint": "0603", "at": [5, 4] }',
			nets: '{ "name": "A", "pins": ["TP1.1", "TP1.S", "R2.1"] }'
		}));
		assert.strictEqual(read.parts[0].footprintName, undefined);
		assert.deepStrictEqual(read.parts[0].footprint, {
			pads: [
				{ pin: '1', at: [0, 0], size: [2, 1], round: 0.5, rotate: 0, drill: undefined, corners: undefined },
				{ pin: 'S', at: [3, 0], size: [1.6, 1.6], round: 0, rotate: 0, drill: [0.9, 0.9], corners: undefined }
			],
			holes: [], lines: [], body: undefined, overEdge: true
		});
		assert.deepStrictEqual(errors(small({ parts: '{ "name": "TP1", "at": [0, 0], "footprint": { "pads": [ { "pin": 1, "at": [0, 0], "size": [1, 1], "drill": 1 } ] } }', nets: '' })), [
			{ path: 'parts[0].footprint.pads[0].drill', line: 6, message: '"drill" is the diameter of the pad\'s hole, larger than 0 and smaller than the pad\'s shorter side, 1; it is 1.' }
		]);
	});

	test('a part is laid out turned counter to the clock, and mirrored when it is on the bottom', () => {
		const layout = layOutBaseHalfBoard(board(small({
			parts: '{ "name": "R1", "footprint": "0603", "at": [-5, 0], "rotate": 90 },\n{ "name": "R2", "footprint": "0603", "at": [5, 0], "side": "bottom" },\n{ "name": "U1", "footprint": "sot223", "at": [0, 0], "rotate": 30, "side": "bottom", "pins": { "TAB": 4 } }',
			nets: '{ "name": "A", "pins": ["R1.2", "R2.1", "U1.TAB"] }'
		})));
		const pad = (name: string) => layout.pads.find(one => one.name === name)!;
		// Turned by 90 degrees, pad 2 of R1 lies above its part.
		assert.deepStrictEqual([pad('R1.1').at, pad('R1.2').at, pad('R1.2').rotate, pad('R1.2').sides, pad('R1.2').net], [[-5, -0.825], [-5, 0.825], 90, ['top'], 'A']);
		// On the bottom, pad 1 of R2 lies to the right, seen from the top.
		assert.deepStrictEqual([pad('R2.1').at, pad('R2.2').at, pad('R2.1').sides, pad('R2.2').net], [[5.825, 0], [4.175, 0], ['bottom'], undefined]);
		// The tab of U1 is at [3.15, 0] in its footprint: mirrored to [-3.15, 0], then turned by 30 degrees.
		const tab = pad('U1.TAB');
		assert.ok(Math.abs(tab.at[0] + 3.15 * Math.cos(Math.PI / 6)) < 1e-6 && Math.abs(tab.at[1] + 3.15 * Math.sin(Math.PI / 6)) < 1e-6, JSON.stringify(tab.at));
		assert.deepStrictEqual([tab.rotate, tab.size, tab.pin], [30, [2, 3.8], '4']);
		assert.deepStrictEqual(layout.nets, [{ name: 'A', width: 0.2, pads: [1, 2, 7] }]);
	});

	test('what is not JSON gives one error with its line', () => {
		assert.deepStrictEqual(errors('{\n"board": 1,\n"parts": [ }\n}'), [{ path: '', line: 3, message: 'The file is not JSON: a value is expected.' }]);
		assert.deepStrictEqual(errors(''), [{ path: '', line: 1, message: 'The file is not JSON: a value is expected.' }]);
		assert.deepStrictEqual(errors('[]'), [{ path: '', line: 1, message: 'A board file is an object in braces.' }]);
	});

	test('a field the format does not have is an error at its place', () => {
		assert.deepStrictEqual(errors(small({ top: '"traces": [],' })), [
			{ path: 'traces', line: 4, message: '"traces" is not a field here. The fields are "board", "shared", "parameters", "outline", "thickness", "layers", "rules", "holes", "parts", "nets", "open", "pours", "bodies".' }
		]);
		assert.deepStrictEqual(errors(small({ parts: '{ "name": "R1", "footprint": "0603", "at": [0, 0], "angle": 90 }', nets: '' })), [
			{ path: 'parts[0].angle', line: 6, message: '"angle" is not a field here. The fields are "name", "footprint", "at", "rotate", "side", "value", "part", "height", "body", "leads", "pins", "place", "model".' }
		]);
		assert.deepStrictEqual(errors(small({ nets: '{ "name": "A", "pins": ["R1.2", "R2.1"], "class": "power" }' })), [
			{ path: 'nets[0].class', line: 10, message: '"class" is not a field here. The fields are "name", "pins", "width".' }
		]);
		// The holes of the board are a list of the file; the least gap between two holes is `holeGap` of the rules (D169).
		assert.deepStrictEqual(errors(small({ top: '"rules": { "holes": 0.25 },' })), [
			{ path: 'rules.holes', line: 4, message: '"holes" is not a field here. The fields are "clearance", "width", "via", "edge", "holeGap", "silkWidth", "copper", "rise".' }
		]);
	});

	test('a value of the wrong kind is an error at its place', () => {
		assert.deepStrictEqual(errors(small({ top: '"thickness": true,' })), [{ path: 'thickness', line: 4, message: '"thickness" is a number, or an expression in quotes.' }]);
		assert.deepStrictEqual(errors(small({ top: '"layers": 4,' })), [{ path: 'layers', line: 4, message: '"layers" is 2: a board of this version has copper on its two sides and nowhere between them.' }]);
		assert.deepStrictEqual(errors(small({ top: '"rules": { "clearance": 0, "via": [0.3, 0.6], "edge": -1, "holeGap": -0.1, "silkWidth": -0.15 },' })), [
			{ path: 'rules.clearance', line: 4, message: '"clearance" is larger than 0; it is 0.' },
			{ path: 'rules.via', line: 4, message: '"via" is the pad and the drill of a via, as diameters: the drill is larger than 0 and the pad larger than the drill.' },
			{ path: 'rules.edge', line: 4, message: '"edge" is not less than 0; it is -1.' },
			{ path: 'rules.holeGap', line: 4, message: '"holeGap" is not less than 0; it is -0.1.' },
			{ path: 'rules.silkWidth', line: 4, message: '"silkWidth" is not less than 0; it is -0.15.' }
		]);
		// The least gap between two holes may be given, as an expression too, and may be 0; so may the least width of a printed line (D171).
		assert.deepStrictEqual([board(small({ top: '"rules": { "holeGap": "0.5 / 2 + 0.25" },' })).rules.holeGap, board(small({ top: '"rules": { "holeGap": 0, "edge": 0, "silkWidth": 0 },' })).rules], [0.5, { clearance: 0.15, width: 0.2, via: [0.6, 0.3], edge: 0, holeGap: 0, silkWidth: 0, copper: 0.035, rise: 10 }]);
		assert.strictEqual(board(small({ top: '"rules": { "silkWidth": "2 * 0.09" },' })).rules.silkWidth, 0.18);
		assert.deepStrictEqual(errors(small({ parts: '{ "name": "R1", "footprint": "0603", "at": [0], "side": "back", "value": 330 }', nets: '' })), [
			{ path: 'parts[0].at', line: 6, message: '"at" is a list of 2 numbers.' },
			{ path: 'parts[0].side', line: 6, message: '"side" is "top" or "bottom".' },
			{ path: 'parts[0].value', line: 6, message: '"value" is text in quotes.' }
		]);
		assert.deepStrictEqual(errors(small({ top: '"holes": [ { "name": "m1", "at": [0, 0], "diameter": 0 } ],' })), [
			{ path: 'holes[0].diameter', line: 4, message: '"diameter" is larger than 0; it is 0.' }
		]);
		assert.deepStrictEqual(errors('{\n"board": 1,\n"outline": { "rect": [20, 10], "round": 6 },\n"parts": []\n}'), [
			{ path: 'outline.round', line: 3, message: '"round" is at most half the shorter side, 5.' }
		]);
		assert.deepStrictEqual(errors('{\n"board": 1,\n"parts": []\n}'), [{ path: 'outline', line: 1, message: 'A board file has an "outline".' }]);
		assert.deepStrictEqual(errors('{\n"board": 2,\n"outline": { "rect": [20, 10] },\n"parts": []\n}'), [
			{ path: 'board', line: 2, message: 'This board was written for a later BaseHalf (version 2 of the format); this one reads version 1.' }
		]);
	});

	test('a name used twice is an error: among parts and holes, and among nets', () => {
		assert.deepStrictEqual(errors(small({ parts: '{ "name": "R1", "footprint": "0603", "at": [-5, 0] },\n{ "name": "R1", "footprint": "0603", "at": [5, 0] }', nets: '' })), [
			{ path: 'parts[1].name', line: 7, message: 'The name "R1" is used twice.' }
		]);
		assert.deepStrictEqual(errors(small({ top: '"holes": [ { "name": "R2", "at": [0, 3], "diameter": 2 } ],' })), [
			{ path: 'parts[1].name', line: 7, message: 'The name "R2" is used twice.' }
		]);
		assert.deepStrictEqual(errors(small({ nets: '{ "name": "A", "pins": ["R1.2", "R2.1"] },\n{ "name": "A", "pins": ["R1.1", "R2.2"] }' })), [
			{ path: 'nets[1].name', line: 11, message: 'The name "A" is used twice.' }
		]);
		assert.deepStrictEqual(errors(small({ parts: '{ "name": "1R", "footprint": "0603", "at": [-5, 0] }', nets: '' })), [
			{ path: 'parts[0].name', line: 6, message: 'The name of a part is letters, digits, "-", and "_", and starts with a letter.' }
		]);
	});

	test('a pin that names no part, or no pad of its part, is an error', () => {
		assert.deepStrictEqual(errors(small({ nets: '{ "name": "A", "pins": ["R1.2", "R9.1"] }' })), [
			{ path: 'nets[0].pins[1]', line: 10, message: '"R9.1" names no part: no part is named "R9".' }
		]);
		assert.deepStrictEqual(errors(small({ nets: '{ "name": "A", "pins": ["R1.2",\n"R2.3"] }' })), [
			{ path: 'nets[0].pins[1]', line: 11, message: '"R2.3" names no pad of its part: "R2" has the pads 1, 2.' }
		]);
		assert.deepStrictEqual(errors(small({
			parts: '{ "name": "U1", "footprint": "sot223", "at": [0, 0], "pins": { "GND": 1, "VIN": 3 } },\n{ "name": "R2", "footprint": "0603", "at": [5, 4] }',
			nets: '{ "name": "A", "pins": ["U1.VOUT", "R2.1"] }'
		})), [
			{ path: 'nets[0].pins[0]', line: 10, message: '"U1.VOUT" names no pad of its part: "U1" has the pins "GND", "VIN" and the pads 1, 2, 3, 4.' }
		]);
		assert.deepStrictEqual(errors(small({ nets: '{ "name": "A", "pins": ["R1", "R2.1"] }' })), [
			{ path: 'nets[0].pins[0]', line: 10, message: 'A pin is written as the name of its part, a dot, and the pin: "R1.1" or "U1.VIN".' }
		]);
		assert.deepStrictEqual(errors(small({ parts: '{ "name": "U1", "footprint": "sot223", "at": [0, 0], "pins": { "GND": 7 } }', nets: '' })), [
			{ path: 'parts[0].pins.GND', line: 6, message: 'The footprint has no pad numbered 7; its pads are 1, 2, 3, 4. Give "GND" the numbers of its pads among them.' }
		]);
	});

	test('a pin in two nets, and a net of one pin, are errors', () => {
		assert.deepStrictEqual(errors(small({ nets: '{ "name": "A", "pins": ["R1.2", "R2.1"] },\n{ "name": "B", "pins": ["R1.1", "R2.1"] }' })), [
			{ path: 'nets[1].pins[1]', line: 11, message: '"R2.1" is in the net "A" too; a pin is in at most one net.' }
		]);
		// A pin named by its name and by its number is one pin.
		assert.deepStrictEqual(errors(small({
			parts: '{ "name": "U1", "footprint": "sot223", "at": [0, 0], "pins": { "GND": 1 } },\n{ "name": "R2", "footprint": "0603", "at": [5, 4] }',
			nets: '{ "name": "A", "pins": ["U1.GND", "R2.1", "U1.1"] }'
		})), [
			{ path: 'nets[0].pins[2]', line: 10, message: '"U1.1" is in this net twice.' }
		]);
		assert.deepStrictEqual(errors(small({ nets: '{ "name": "A", "pins": ["R1.2"] }' })), [
			{ path: 'nets[0].pins', line: 10, message: 'A net connects at least two pins; "A" has 1.' }
		]);
	});

	test('pins that are left open on purpose are read, and a part may say that nothing is placed on it', () => {
		const read = board(small({
			parts: '{ "name": "U1", "footprint": "sot223", "at": [0, 0], "pins": { "GND": 1 } },\n{ "name": "R2", "footprint": "0603", "at": [5, 4], "place": false }',
			nets: '{ "name": "A", "pins": ["U1.GND", "R2.1"] }',
			top: '"open": ["U1.4", "R2.2"],'
		}));
		assert.deepStrictEqual(read.open.map(pin => [pin.text, pin.part, pin.pin]), [['U1.4', 'U1', '4'], ['R2.2', 'R2', '2']]);
		assert.deepStrictEqual(read.parts.map(part => [part.name, part.placed]), [['U1', true], ['R2', false]]);
		// The layout says of each pad whether its pin is left open, and of each part whether it is placed.
		const layout = layOutBaseHalfBoard(read);
		assert.deepStrictEqual(layout.pads.filter(pad => pad.open).map(pad => pad.name), ['U1.4', 'R2.2']);
		assert.deepStrictEqual(layout.parts.map(part => part.placed), [true, false]);
		// A file that says nothing of either has no pin left open and every part placed.
		assert.deepStrictEqual([board(small({})).open, board(small({})).parts.every(part => part.placed)], [[], true]);
	});

	test('a pin of a net that is said to be left open, a pin said twice, and what is no pin are errors of "open"', () => {
		assert.deepStrictEqual(errors(small({ top: '"open": ["R1.2", "R1.1", "R1.1", "R9.1", "R1.7"],' })), [
			{ path: 'open[0]', line: 4, message: '"R1.2" is in the net "A"; a pin of a net is not left open.' },
			{ path: 'open[2]', line: 4, message: '"R1.1" is in "open" twice.' },
			{ path: 'open[3]', line: 4, message: '"R9.1" names no part: no part is named "R9".' },
			{ path: 'open[4]', line: 4, message: '"R1.7" names no pad of its part: "R1" has the pads 1, 2.' }
		]);
		assert.deepStrictEqual(errors(small({ top: '"open": "R1.1",' })), [
			{ path: 'open', line: 4, message: '"open" is a list of the pins that are left without a connection on purpose, each written as "U1.4".' }
		]);
		assert.deepStrictEqual(errors(small({ parts: '{ "name": "R1", "footprint": "0603", "at": [-5, 0], "place": "no" },\n{ "name": "R2", "footprint": "0603", "at": [5, 0] }' })), [
			{ path: 'parts[0].place', line: 6, message: '"place" is false for a part on whose pads nothing is put, such as a pad to test at, or true.' }
		]);
	});

	test('a footprint the library does not have is an error at the part', () => {
		assert.deepStrictEqual(errors(small({ parts: '{ "name": "R1", "footprint": "0603", "at": [-5, 0] },\n{ "name": "U9", "footprint": "bga999", "at": [5, 0] }', nets: '{ "name": "A", "pins": ["R1.2", "U9.1"] }' })), [
			{ path: 'parts[1].footprint', line: 7, message: 'The library of footprints reads no footprint named "bga999".' }
		]);
	});

	test('a board of more parts or nets than were measured is refused with its numbers', () => {
		const parts = Array.from({ length: 201 }, (_, index) => `{ "name": "R${index + 1}", "footprint": "0603", "at": [0, ${index}] }`).join(',');
		assert.deepStrictEqual(errors(small({ parts, nets: '' })), [{ path: 'parts', line: 5, message: 'A board has at most 200 parts; this one has 201.' }]);
		const nets = Array.from({ length: 301 }, (_, index) => `{ "name": "N${index}", "pins": ["R1.1", "R2.1"] }`).join(',');
		assert.deepStrictEqual(errors(small({ nets })).slice(0, 1), [{ path: 'nets', line: 9, message: 'A board has at most 300 nets; this one has 301.' }]);
	});
});
