/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { findNodeAtLocation, Node, parseTree } from '../../../../base/common/json.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import {
	baseHalfWorldDraggedNumber,
	baseHalfWorldEditable,
	baseHalfWorldEditPath,
	baseHalfWorldNumberText,
	checkBaseHalfWorldTyped,
	IBaseHalfWorldEditField,
	isBaseHalfWorldNumberText,
	removeBaseHalfWorldObject,
	setBaseHalfWorldValue,
	stepBaseHalfWorldNumberText
} from '../../common/basehalfWorldEdits.js';
import { readBaseHalfWorld } from '../../common/basehalfWorldReader.js';
import { IBaseHalfWorldSharedFiles } from '../../common/basehalfWorldShared.js';
import { enclosureWorld } from './basehalfWorldTestWorlds.js';

/** A world file as a person and an agent leave it: comments of both kinds, uneven space, a comma after a last entry, and every kind of step. */
const ANNOTATED = `// A device, annotated.
{
	/* the version */ "world": 1,
	"parameters": {
		"wall": 2, // the wall
		"length"  :   100.0,
		"post_x": "length/2 - 10" /* from the middle */
	},
	"objects": [
		// The shell.
		{
			"name": "shell", "color": "#d9dde2",
			"rotate": [0, 0, "wall * 0"],
			"steps": [
				{ "name": "body", "do": "box", "from": ["-length/2", -35, 0], "to": ["length/2", 35, 30] }, // the block
				{ "name": "corners", "do": "fillet", "edges": { "along": "z" }, "radius": 8 },
				{ "name": "hollow", "do": "shell", "wall": "wall", "open": ["body.+z"] },
				{
					"name": "post", "do": "cylinder",
					"from": [ 40 , 25 , "wall" ], "to": [40, 25, 22], "radius": 3.50,
					"copies": [[-80, 0, 0], [0, -50, 0],
						[-80, -50, 0]]
				},
				{ "name": "usb", "do": "extrude", "mode": "cut", "plane": "yz", "at": [44, 0, 12], "profile": { "slot": [9, 3.4], "center": [0, 1] }, "span": [0, 12] },
				{ "name": "tab", "do": "extrude", "plane": { "normal": [0, 0, 1], "right": "x" }, "at": [0, 0, 30], "profile": { "polygon": [[0, 0], [4, 0], [0, 3]], "round": 0.5 }, "span": [0, 1], },
				{ "name": "knob", "do": "revolve", "plane": "zx", "at": [0, 0, 40], "profile": { "rect": [20, 30], "center": [13, 19], "round": 1 }, "axis": "u", "angle": 270 },
				{ "name": "ring", "do": "torus", "center": [0, 0, 50], "axis": [0, 0, 1], "radius": 20, "tube": 3 },
				{ "name": "tip", "do": "cone", "from": [0, 0, 60], "to": [0, 0, 70], "radius": [5, 0] },
				{ "name": "ball", "do": "sphere", "center": [0, 0, 80], "radius": 4 },
				{ "name": "boss", "do": "extrude", "plane": { "on": "body.+z", "right": [1, 0, 0] }, "profile": { "circle": 4 }, "span": [0, 3] },
				{ "name": "edge", "do": "chamfer", "edges": [{ "near": [1, 2, 3] }, { "between": ["body.+x", "body.+y"] }], "distance": 0.5 }
			]
		},
		/* The lid, from its own file. */
		{ "name": "lid", "file": "parts/lid.world.json", "object": "lid" }, // lies on the rim
		{ "name": "foot", "at": [1, 2, 3], "file": "parts/foot.world.json" }
	]
}
`;

suite('BaseHalf worlds: the changes a hand makes to a world file (D161)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const nodeAt = (text: string, place: string): Node | undefined => findNodeAtLocation(parseTree(text, [], { allowTrailingComma: true }), baseHalfWorldEditPath(place));

	/** Every number of the file that is there, with where it is. */
	function writtenFields(text: string): IBaseHalfWorldEditField[] {
		const editable = baseHalfWorldEditable(text)!;
		return [
			...editable.parameters.flatMap(row => row.fields),
			...editable.objects.flatMap(object => [...object.stands.flatMap(row => row.fields), ...object.steps.flatMap(step => step.rows.flatMap(row => row.fields))])
		].filter(field => nodeAt(text, field.place) !== undefined);
	}

	test('a number is written with its digits, in the shortest text that reads back the same', () => {
		assert.deepStrictEqual(
			[2.5, 100, -35, 0, -0, 0.1 + 0.2, 1e-7, 1.5e-9, -2.5e-8, 123456789.125, 1e21, 1e-30].map(baseHalfWorldNumberText),
			['2.5', '100', '-35', '0', '0', '0.30000000000000004', '0.0000001', '0.0000000015', '-0.000000025', '123456789.125', '1e+21', '1e-30']
		);
		// Every number reads back as itself, also those that have no short text.
		let seed = 7;
		const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
		for (let i = 0; i < 500; i++) {
			const value = (random() - 0.5) * Math.pow(10, Math.round(random() * 16 - 9));
			const text = baseHalfWorldNumberText(value);
			assert.strictEqual(Number(text), value, text);
			assert.ok(!/e/i.test(text), `${text} is written without a power of ten`);
		}
		// What a drag gives has six decimals at most.
		assert.deepStrictEqual([12.00000004, 0.1 + 0.2, -0.00000004, 11.9999996, 3.1234567].map(value => baseHalfWorldNumberText(baseHalfWorldDraggedNumber(value))), ['12', '0.3', '0', '12', '3.123457']);
	});

	test('an arrow key changes a written number by its step and leaves an expression alone', () => {
		assert.strictEqual(stepBaseHalfWorldNumberText('3.5', 1), '4.5');
		assert.strictEqual(stepBaseHalfWorldNumberText('3.50', -10), '-6.5');
		assert.strictEqual(stepBaseHalfWorldNumberText('0.2', 0.1), '0.3');
		assert.strictEqual(stepBaseHalfWorldNumberText('0.1', -0.1), '0');
		assert.strictEqual(stepBaseHalfWorldNumberText(' 8 ', 0.1), '8.1');
		assert.strictEqual(stepBaseHalfWorldNumberText('1.2345', 1), '2.2345');
		assert.strictEqual(stepBaseHalfWorldNumberText('wall', 1), undefined);
		assert.strictEqual(stepBaseHalfWorldNumberText('length/2 - 10', 1), undefined);
		assert.strictEqual(stepBaseHalfWorldNumberText('', 1), undefined);
		assert.deepStrictEqual(['2', '-.5', '1e3', ' 4.25 ', 'wall', '2 + 3', '', '1e999'].map(isBaseHalfWorldNumberText), [true, true, true, true, false, false, false, false]);
	});

	test('what a hand can change is every number of the file, in its order, as it is written', () => {
		const editable = baseHalfWorldEditable(ANNOTATED)!;
		assert.deepStrictEqual(editable.parameters, [
			{ name: 'wall', fields: [{ place: 'parameters.wall', text: '2', expression: false }] },
			// A number is shown with the characters it is written with.
			{ name: 'length', fields: [{ place: 'parameters.length', text: '100.0', expression: false }] },
			{ name: 'post_x', fields: [{ place: 'parameters.post_x', text: 'length/2 - 10', expression: true }] }
		]);
		assert.deepStrictEqual(editable.objects.map(object => [object.name, object.path, object.file, object.steps.length]), [
			['shell', 'objects[0]', undefined, 12],
			['lid', 'objects[1]', 'parts/lid.world.json', 0],
			['foot', 'objects[2]', 'parts/foot.world.json', 0]
		]);
		// Where an object stands: what the file says, and zeros where it says nothing.
		const stands = (index: number) => editable.objects[index].stands.map(row => `${row.name}: ${row.fields.map(field => field.text).join(' ')}`);
		assert.deepStrictEqual([stands(0), stands(1), stands(2)], [['at: 0 0 0', 'rotate: 0 0 wall * 0'], ['at: 0 0 0', 'rotate: 0 0 0'], ['at: 1 2 3', 'rotate: 0 0 0']]);
		assert.deepStrictEqual(editable.objects[0].stands[1].fields[2], { place: 'objects[0].rotate[2]', text: 'wall * 0', expression: true });
		assert.strictEqual(editable.objects[1].stands[0].fields[2].place, 'objects[1].at[2]');

		// Each step: its name, what it does, and its numbers. Names, modes, planes by their letters, and choices are left out.
		const steps = editable.objects[0].steps.map(step => `${step.name} (${step.do}): ${step.rows.map(row => `${row.name} ${row.fields.map(field => field.text).join(' ')}`).join('; ')}`);
		assert.deepStrictEqual(steps, [
			'body (box): from -length/2 -35 0; to length/2 35 30',
			'corners (fillet): radius 8',
			'hollow (shell): wall wall',
			'post (cylinder): from 40 25 wall; to 40 25 22; radius 3.50; copy 2 -80 0 0; copy 3 0 -50 0; copy 4 -80 -50 0',
			'usb (extrude): at 44 0 12; slot 9 3.4; center 0 1; span 0 12',
			'tab (extrude): normal 0 0 1; at 0 0 30; point 1 0 0; point 2 4 0; point 3 0 3; round 0.5; span 0 1',
			'knob (revolve): at 0 0 40; rect 20 30; center 13 19; round 1; angle 270',
			'ring (torus): center 0 0 50; axis 0 0 1; radius 20; tube 3',
			'tip (cone): from 0 0 60; to 0 0 70; radius 5 0',
			'ball (sphere): center 0 0 80; radius 4',
			// The face a profile is drawn on is a choice, and the direction beside it three numbers.
			'boss (extrude): right 1 0 0; circle 4; span 0 3',
			'edge (chamfer): distance 0.5'
		]);
		const post = editable.objects[0].steps[3];
		assert.strictEqual(post.path, 'objects[0].steps[3]');
		assert.deepStrictEqual(post.rows[0].fields[2], { place: 'objects[0].steps[3].from[2]', text: 'wall', expression: true });
		assert.strictEqual(post.rows[5].fields[1].place, 'objects[0].steps[3].copies[2][1]');
		assert.strictEqual(editable.objects[0].steps[4].rows[1].fields[1].place, 'objects[0].steps[4].profile.slot[1]');
		// A file that is not JSON has nothing to change.
		assert.strictEqual(baseHalfWorldEditable('{ "world": 1, '), undefined);
	});

	test('every change of every number changes the characters of that one value, and the file still reads', () => {
		const fields = writtenFields(ANNOTATED);
		assert.strictEqual(fields.length, 93);
		for (const field of fields) {
			const node = nodeAt(ANNOTATED, field.place)!;
			const before = ANNOTATED.slice(0, node.offset);
			const after = ANNOTATED.slice(node.offset + node.length);
			// What the list says is there is what is there.
			assert.strictEqual(ANNOTATED.slice(node.offset, node.offset + node.length), field.expression ? JSON.stringify(field.text) : field.text, field.place);

			// A number takes its place, also the place of an expression.
			const numbered = setBaseHalfWorldValue(ANNOTATED, field.place, 7.25);
			assert.strictEqual(numbered, `${before}7.25${after}`, field.place);
			assert.deepStrictEqual(readBaseHalfWorld(numbered!).errors, undefined, field.place);

			// An expression takes its place, as a string. A parameter uses none that comes after it.
			const expression = field.place.startsWith('parameters.') ? '2 * 3' : 'wall + 3';
			const written = setBaseHalfWorldValue(ANNOTATED, field.place, expression);
			assert.strictEqual(written, `${before}"${expression}"${after}`, field.place);
			assert.deepStrictEqual(readBaseHalfWorld(written!).errors, undefined, field.place);

			// The value reads back as it was written.
			assert.strictEqual(writtenFields(numbered!).find(candidate => candidate.place === field.place)?.text, '7.25');
			assert.deepStrictEqual(writtenFields(written!).find(candidate => candidate.place === field.place), { place: field.place, text: expression, expression: true });
		}
		// A place the file does not have, and one that is no number, change nothing.
		assert.strictEqual(setBaseHalfWorldValue(ANNOTATED, 'parameters.width', 3), undefined);
		assert.strictEqual(setBaseHalfWorldValue(ANNOTATED, 'objects[0].steps[0].name', 3), undefined);
		assert.strictEqual(setBaseHalfWorldValue(ANNOTATED, 'objects[0].steps[10].plane.on', 3), undefined);
		assert.strictEqual(setBaseHalfWorldValue(ANNOTATED, 'objects[0].steps[4].plane', 3), undefined);
		assert.strictEqual(setBaseHalfWorldValue(ANNOTATED, 'objects[0].color', 3), undefined);
		assert.strictEqual(setBaseHalfWorldValue(ANNOTATED, 'world', 3), undefined);
		assert.strictEqual(setBaseHalfWorldValue(ANNOTATED, 'objects[0].steps[0].from', 3), undefined);
		assert.strictEqual(setBaseHalfWorldValue(ANNOTATED, 'objects[9].at[0]', 3), undefined);
		assert.strictEqual(setBaseHalfWorldValue('{ "world": 1, ', 'parameters.wall', 3), undefined);
	});

	test('a place is added to an object that has none, before its steps or its file, in the file\'s own indentation', () => {
		// On a line of its own where `steps` has one, with the same indentation.
		const moved = setBaseHalfWorldValue(ANNOTATED, 'objects[0].at[2]', 12)!;
		assert.strictEqual(moved, ANNOTATED.replace('\t\t\t"steps": [', '\t\t\t"at": [0, 0, 12],\n\t\t\t"steps": ['));
		assert.deepStrictEqual(readBaseHalfWorld(moved).world!.objects[0].at, [0, 0, 12]);
		// On the line of the object where it is written on one line.
		const lid = setBaseHalfWorldValue(ANNOTATED, 'objects[1].at[2]', 0.2)!;
		assert.strictEqual(lid, ANNOTATED.replace('{ "name": "lid", "file"', '{ "name": "lid", "at": [0, 0, 0.2], "file"'));
		assert.deepStrictEqual(readBaseHalfWorld(lid).world!.objects[1].at, [0, 0, 0.2]);
		// A turn beside a place that is there, and an expression in it.
		const turned = setBaseHalfWorldValue(ANNOTATED, 'objects[2].rotate[0]', 'wall * 45')!;
		assert.strictEqual(turned, ANNOTATED.replace('"at": [1, 2, 3], "file"', '"at": [1, 2, 3], "rotate": ["wall * 45", 0, 0], "file"'));
		assert.deepStrictEqual(readBaseHalfWorld(turned).world!.objects[2].rotate, [90, 0, 0]);
		// A number of a place that is there changes alone, and the others stay as they are written.
		assert.strictEqual(setBaseHalfWorldValue(ANNOTATED, 'objects[2].at[1]', -4), ANNOTATED.replace('"at": [1, 2, 3], "file"', '"at": [1, -4, 3], "file"'));
		// The file's own line ends are kept.
		const windows = ANNOTATED.replace(/\n/g, '\r\n');
		assert.strictEqual(setBaseHalfWorldValue(windows, 'objects[0].at[0]', 5), windows.replace('\t\t\t"steps": [', '\t\t\t"at": [5, 0, 0],\r\n\t\t\t"steps": ['));
		// Before the board or the fastener that an object is (D178).
		const parts = '{ "world": 1, "objects": [\n\t{ "name": "pcb", "board": "main.board.json" },\n\t{ "name": "screw", "color": "#8a8f96", "fastener": "M3x10 ISO 4762" }\n] }';
		assert.strictEqual(setBaseHalfWorldValue(parts, 'objects[0].at[2]', 4.6), parts.replace('"pcb", "board"', '"pcb", "at": [0, 0, 4.6], "board"'));
		assert.strictEqual(setBaseHalfWorldValue(parts, 'objects[1].at[0]', 12), parts.replace('"#8a8f96", "fastener"', '"#8a8f96", "at": [12, 0, 0], "fastener"'));
	});

	test('an object is removed with its comma and its own lines, and its neighbours keep their comments', () => {
		const names = (text: string) => readBaseHalfWorld(text).world!.objects.map(object => object.name);

		// The lid: its line goes, with the comment after it on that line; the comment on the line above stays.
		const withoutLid = removeBaseHalfWorldObject(ANNOTATED, 'objects[1]')!;
		assert.strictEqual(withoutLid, ANNOTATED.replace('\t\t{ "name": "lid", "file": "parts/lid.world.json", "object": "lid" }, // lies on the rim\n', ''));
		assert.deepStrictEqual(names(withoutLid), ['shell', 'foot']);

		// The last object: the comma before it goes, and the comment after its neighbour stays.
		const withoutFoot = removeBaseHalfWorldObject(ANNOTATED, 'objects[2]')!;
		assert.strictEqual(withoutFoot, ANNOTATED
			.replace('\t\t{ "name": "foot", "at": [1, 2, 3], "file": "parts/foot.world.json" }\n', '')
			.replace('"object": "lid" }, // lies on the rim', '"object": "lid" } // lies on the rim'));
		assert.deepStrictEqual(names(withoutFoot), ['shell', 'lid']);
		// What is left is JSON without a comma before the end of the list.
		assert.doesNotThrow(() => JSON.parse(withoutFoot.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '').replace('"span": [0, 1], }', '"span": [0, 1] }')));

		// The first object, which has many lines: all of them go, and the comments around it stay.
		const withoutShell = removeBaseHalfWorldObject(ANNOTATED, 'objects[0]')!;
		assert.deepStrictEqual(names(withoutShell), ['lid', 'foot']);
		assert.ok(withoutShell.includes('\t"objects": [\n\t\t// The shell.\n\t\t/* The lid, from its own file. */\n\t\t{ "name": "lid"'), withoutShell);
		assert.ok(withoutShell.includes('// lies on the rim') && withoutShell.includes('/* from the middle */'));

		// Every object, one after another: the list is empty and the file still reads.
		const none = removeBaseHalfWorldObject(removeBaseHalfWorldObject(withoutShell, 'objects[1]')!, 'objects[0]')!;
		assert.deepStrictEqual(names(none), []);
		assert.ok(none.includes('"objects": [\n\t\t// The shell.\n\t\t/* The lid, from its own file. */\n\t]'), none);

		// Objects on one line.
		const box = (name: string) => `{"name":"${name}","steps":[{"name":"body","do":"box","from":[0,0,0],"to":[1,1,1]}]}`;
		const line = `{"world":1,"objects":[${box('a')}, ${box('b')} , /* c */ ${box('c')}]}`;
		assert.strictEqual(removeBaseHalfWorldObject(line, 'objects[0]'), `{"world":1,"objects":[${box('b')} , /* c */ ${box('c')}]}`);
		assert.strictEqual(removeBaseHalfWorldObject(line, 'objects[1]'), `{"world":1,"objects":[${box('a')}, /* c */ ${box('c')}]}`);
		assert.strictEqual(removeBaseHalfWorldObject(line, 'objects[2]'), `{"world":1,"objects":[${box('a')}, ${box('b')}  /* c */ ]}`);
		assert.strictEqual(removeBaseHalfWorldObject(`{"world":1,"objects":[${box('a')}, ${box('b')}]}`, 'objects[1]'), `{"world":1,"objects":[${box('a')}]}`);
		assert.strictEqual(removeBaseHalfWorldObject(`{"world":1,"objects":[${box('a')}]}`, 'objects[0]'), '{"world":1,"objects":[]}');
		// A comma after the last object stays one comma.
		assert.strictEqual(removeBaseHalfWorldObject(`{"world":1,"objects":[\n${box('a')},\n${box('b')},\n]}`, 'objects[1]'), `{"world":1,"objects":[\n${box('a')},\n]}`);

		// An object the file does not have, and a place that is no object.
		assert.strictEqual(removeBaseHalfWorldObject(ANNOTATED, 'objects[3]'), undefined);
		assert.strictEqual(removeBaseHalfWorldObject(ANNOTATED, 'objects[0].steps[0]'), undefined);
		assert.strictEqual(removeBaseHalfWorldObject('{ "world": 1, ', 'objects[0]'), undefined);
	});

	test('what is typed is a number, or an expression that the parameters of the file work out', () => {
		const world = enclosureWorld();
		// A number is written as a number, in its shortest text.
		const wall = checkBaseHalfWorldTyped(world, 'parameters.wall', ' 2.50 ');
		assert.strictEqual(wall.value, 2.5);
		assert.strictEqual(wall.text, world.replace('"wall": 2,', '"wall": 2.5,'));
		assert.strictEqual(checkBaseHalfWorldTyped(world, 'objects[0].steps[4].radius', '1e1').text, world.replace('"radius": 3.5,', '"radius": 10,'));
		// An expression is written as it was typed, in quotes.
		const radius = checkBaseHalfWorldTyped(world, 'objects[0].steps[4].radius', 'wall * 2');
		assert.strictEqual(radius.value, 'wall * 2');
		assert.strictEqual(radius.text, world.replace('"radius": 3.5,', '"radius": "wall * 2",'));

		const problem = (place: string, typed: string) => checkBaseHalfWorldTyped(world, place, typed).problem;
		assert.strictEqual(problem('parameters.wall', ''), 'A number or an expression is expected.');
		assert.strictEqual(problem('parameters.wall', 'thick'), '"thick" cannot be worked out: no parameter is named "thick".');
		assert.strictEqual(problem('objects[0].steps[4].radius', '3,5'), '"3,5" cannot be worked out: "," is not expected here.');
		assert.strictEqual(problem('objects[0].steps[4].radius', '2 +'), '"2 +" cannot be worked out: the expression ends too soon.');
		// A parameter uses the parameters named before it, and neither itself nor a later one.
		assert.strictEqual(problem('parameters.wall', 'wall + 1'), '"wall + 1" cannot be worked out: no parameter is named "wall".');
		assert.strictEqual(problem('parameters.length', 'post_x * 2'), '"post_x * 2" cannot be worked out: no parameter is named "post_x".');
		assert.strictEqual(checkBaseHalfWorldTyped(world, 'parameters.length', 'wall * 50').value, 'wall * 50');
		assert.strictEqual(checkBaseHalfWorldTyped(world, 'parameters.post_x', 'length / 4').value, 'length / 4');
		// What the reader would refuse is not written, in the reader's words.
		assert.strictEqual(problem('objects[0].steps[4].radius', '0'), '"radius" is larger than 0; it is 0.');
		assert.strictEqual(problem('objects[0].steps[4].radius', '-wall'), '"radius" is larger than 0; it is -2.');
		assert.strictEqual(problem('objects[0].steps[0].to[2]', '0'), 'A box has a size in x, y, and z: "from" and "to" are opposite corners.');
		assert.strictEqual(problem('parameters.length', '20'), undefined);
		assert.strictEqual(problem('objects[0].steps[9].radius', '1'), 'The file has no such number any more.');
		assert.strictEqual(checkBaseHalfWorldTyped('{ "world": ', 'parameters.wall', '1').problem, 'The file is not JSON, so nothing is written into it.');
	});

	test('a parameter with a range is the row of its value, which a change writes; the range is not changed, and a value outside it is refused (D181)', () => {
		const hinge = `{
	"world": 1,
	"parameters": { "most": 120, "open": { "value": 0, "range": [0, "most"] }, "lift": "open / 2" },
	"objects": [
		{ "name": "lid", "steps": [{ "name": "plate", "do": "box", "from": [0, 0, 0], "to": [10, 10, "lift + 1"] }] }
	]
}
`;
		const editable = baseHalfWorldEditable(hinge)!;
		assert.deepStrictEqual(editable.parameters, [
			{ name: 'most', fields: [{ place: 'parameters.most', text: '120', expression: false }] },
			{ name: 'open', fields: [{ place: 'parameters.open.value', text: '0', expression: false }] },
			{ name: 'lift', fields: [{ place: 'parameters.lift', text: 'open / 2', expression: true }] }
		]);
		// A typed value is written at the parameter's value, and every other character stays.
		const opened = checkBaseHalfWorldTyped(hinge, 'parameters.open.value', '60');
		assert.deepStrictEqual([opened.value, opened.text], [60, hinge.replace('"value": 0,', '"value": 60,')]);
		// A later parameter's expression knows a ranged one before it.
		assert.strictEqual(checkBaseHalfWorldTyped(hinge, 'parameters.lift', 'open + most').value, 'open + most');
		// What the reader refuses is not written: a value outside the range.
		assert.strictEqual(checkBaseHalfWorldTyped(hinge, 'parameters.open.value', '150').problem, '"open" is 150, outside its range from 0 to 120.');
	});

	test('what is typed into a file that shares sizes is checked with the shared files: their parameters are known, and what the reader refuses is not written', () => {
		const sizes = '{ "world": 1, "parameters": { "board_w": 65, "board_d": "board_w / 2" }, "objects": [] }';
		const tray = `{ "world": 1, "shared": ["sizes.world.json"], "parameters": { "gap": 1, "inner": "board_w + gap" },
	"objects": [ { "name": "tray", "steps": [ { "name": "floor", "do": "box", "from": [0, 0, 0], "to": ["inner", 30, 2] } ] } ] }`;
		const shared: IBaseHalfWorldSharedFiles = { path: 'tray.world.json', texts: new Map([['sizes.world.json', sizes]]) };
		const check = (place: string, typed: string) => checkBaseHalfWorldTyped(tray, place, typed, { shared });
		// An expression may name a shared parameter, in a step and in a parameter of the file, whose own earlier parameters it knows too.
		assert.deepStrictEqual([check('objects[0].steps[0].to[1]', 'board_d - gap').value, check('parameters.gap', 'board_w / 65').value, check('parameters.inner', 'board_w + 2 * gap').value], ['board_d - gap', 'board_w / 65', 'board_w + 2 * gap']);
		assert.strictEqual(check('objects[0].steps[0].to[1]', 'board_d - gap').text, tray.replace('"inner", 30, 2', '"inner", "board_d - gap", 2'));
		// A name that is no parameter of the file or of a shared one is refused, and a parameter still knows no later one.
		assert.deepStrictEqual([check('objects[0].steps[0].to[1]', 'board_h').problem, check('parameters.gap', 'inner / 2').problem], ['"board_h" cannot be worked out: no parameter is named "board_h".', '"inner / 2" cannot be worked out: no parameter is named "inner".']);
		// What the reader would refuse is not written: the file reads as a world only with what it shares, and is read with it.
		assert.deepStrictEqual([check('objects[0].steps[0].to[2]', '0').problem, check('parameters.gap', '-board_w').problem, check('objects[0].steps[0].to[2]', '3').problem], [
			'A box has a size in x, y, and z: "from" and "to" are opposite corners.',
			'A box has a size in x, y, and z: "from" and "to" are opposite corners.',
			undefined
		]);
		// Without the shared files the file is no world before or after, so nothing of it can be held against a change: who writes gives them.
		assert.strictEqual(checkBaseHalfWorldTyped(tray, 'objects[0].steps[0].to[2]', '0').problem, undefined);

		// A parameter of the file of sizes is checked by the file that takes it: what that file would be refused for is said in its reader's words.
		const refused = (next: string) => readBaseHalfWorld(tray, { shared: { path: shared.path, texts: new Map([['sizes.world.json', next]]) } }).errors?.[0]?.message;
		const size = (place: string, typed: string) => checkBaseHalfWorldTyped(sizes, place, typed, { refused });
		assert.deepStrictEqual([size('parameters.board_w', '70').text, size('parameters.board_d', 'board_w / 4').value], [sizes.replace('"board_w": 65', '"board_w": 70'), 'board_w / 4']);
		assert.deepStrictEqual([size('parameters.board_w', '-1').problem, size('parameters.board_w', 'gap * 2').problem], [
			'A box has a size in x, y, and z: "from" and "to" are opposite corners.',
			// The file of sizes is a world itself, so its own parameters decide what an expression of it may name.
			'"gap * 2" cannot be worked out: no parameter is named "gap".'
		]);
		// A board file is no world: an expression in it is worked out by the reader of the file that takes its parameters.
		const board = '{ "board": 1, "parameters": { "board_w": 65, "board_d": 30 }, "outline": { "rect": ["board_w", "board_d"] }, "parts": [], "nets": [] }';
		const withBoard = (next: string) => readBaseHalfWorld(tray.replace('sizes.world.json', 'main.board.json'), { shared: { path: shared.path, texts: new Map([['main.board.json', next]]) } }).errors?.[0]?.message;
		assert.deepStrictEqual([
			checkBaseHalfWorldTyped(board, 'parameters.board_d', 'board_w / 2', { refused: withBoard }).text,
			checkBaseHalfWorldTyped(board, 'parameters.board_w', '-1', { refused: withBoard }).problem,
			checkBaseHalfWorldTyped(board, 'parameters.board_d', 'depth', { refused: withBoard }).problem
		], [
			board.replace('"board_d": 30', '"board_d": "board_w / 2"'),
			'A box has a size in x, y, and z: "from" and "to" are opposite corners.',
			'"main.board.json" has an error on line 1: "depth" cannot be worked out: no parameter is named "depth".'
		]);
	});
});
