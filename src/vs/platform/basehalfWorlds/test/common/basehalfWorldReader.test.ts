/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { evaluateBaseHalfWorldExpression } from '../../common/basehalfWorldExpressions.js';
import { IBaseHalfWorld, IBaseHalfWorldFileError, isBaseHalfWorldFileName, isBaseHalfWorldMaker } from '../../common/basehalfWorldFormat.js';
import { readBaseHalfWorld } from '../../common/basehalfWorldReader.js';

suite('BaseHalf worlds: reading a world file (D161)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	function world(text: string): IBaseHalfWorld {
		const reading = readBaseHalfWorld(text);
		assert.deepStrictEqual(reading.errors, undefined);
		return reading.world!;
	}

	function errors(text: string): readonly IBaseHalfWorldFileError[] {
		const reading = readBaseHalfWorld(text);
		assert.strictEqual(reading.world, undefined);
		return reading.errors!;
	}

	function oneObject(steps: string, parameters = '{}'): string {
		return `{\n"world": 1,\n"parameters": ${parameters},\n"objects": [\n{ "name": "part", "steps": [\n${steps}\n] }\n]\n}`;
	}

	const BOX = '{ "name": "body", "do": "box", "from": [0, 0, 0], "to": [10, 20, 30] }';

	test('a file is a world file by the end of its name', () => {
		assert.strictEqual(isBaseHalfWorldFileName('enclosure.world.json'), true);
		assert.strictEqual(isBaseHalfWorldFileName('Enclosure.World.JSON'), true);
		assert.strictEqual(isBaseHalfWorldFileName('.world.json'), false);
		assert.strictEqual(isBaseHalfWorldFileName('world.json'), false);
		assert.strictEqual(isBaseHalfWorldFileName('enclosure.json'), false);
	});

	test('an expression is numbers, parameters, the four operations, parentheses, and functions of degrees', () => {
		const parameters = new Map([['wall', 2], ['length', 100], ['half_w', 35]]);
		const value = (text: string) => evaluateBaseHalfWorldExpression(text, name => parameters.get(name));
		assert.strictEqual(value('wall'), 2);
		assert.strictEqual(value('length/2 - 10'), 40);
		assert.strictEqual(value('length-10'), 90);
		assert.strictEqual(value('-(wall + 1) * 2'), -6);
		assert.strictEqual(value('max(wall, half_w, 3)'), 35);
		assert.strictEqual(value('1.5e1'), 15);
		assert.ok(Math.abs(value('sin(30)') - 0.5) < 1e-12);
		assert.ok(Math.abs(value('2 * pi') - 2 * Math.PI) < 1e-12);
		assert.throws(() => value('width'), /no parameter is named "width"/);
		assert.throws(() => value('wall /'), /ends too soon/);
		assert.throws(() => value('wall wall'), /not expected here/);
		assert.throws(() => value('1 / (wall - 2)'), /divides by 0/);
		assert.throws(() => value('sqrt(0 - 1)'), /no finite value/);
		assert.throws(() => value('abs(1, 2)'), /takes one value/);
		assert.throws(() => value('wall $ 2'), /not part of an expression/);
	});

	test('reads objects and steps, works out every number, and fills in what is left out', () => {
		const read = world(oneObject([
			'{ "name": "body", "do": "box", "from": ["length/2", 35, 30], "to": ["-length/2", -35, 0] }',
			'{ "name": "corners", "do": "fillet", "edges": { "along": "z" }, "radius": 8 }',
			'{ "name": "hollow", "do": "shell", "wall": "wall", "open": ["body.+z"] }',
			'{ "name": "post", "do": "cylinder", "from": [40, 25, "wall"], "to": [40, 25, 22], "radius": 3.5, "copies": [[-80, 0, 0]] }',
			'{ "name": "usb", "do": "extrude", "mode": "cut", "plane": "yz", "at": [44, 0, 12], "profile": { "slot": [9, 3.4] }, "span": [12, 0] }'
		].join(',\n'), '{ "wall": 2, "length": "50 * wall" }'));
		assert.deepStrictEqual([...read.parameters], [['wall', 2], ['length', 100]]);
		const [part] = read.objects;
		assert.deepStrictEqual({ name: part.name, at: part.at, rotate: part.rotate, color: part.color, path: part.path, line: part.line },
			{ name: 'part', at: [0, 0, 0], rotate: [0, 0, 0], color: undefined, path: 'objects[0]', line: 5 });
		const [body, corners, hollow, post, usb] = part.steps;
		// A box is kept as its least and its greatest corner, whichever way they were given.
		assert.deepStrictEqual(body, { name: 'body', line: 6, path: 'objects[0].steps[0]', do: 'box', mode: 'add', copies: [], from: [-50, -35, 0], to: [50, 35, 30] });
		assert.deepStrictEqual(corners.do === 'fillet' && corners.edges, [{ kind: 'along', direction: [0, 0, 1], of: undefined }]);
		assert.deepStrictEqual(hollow.do === 'shell' && [hollow.wall, hollow.open], [2, ['body.+z']]);
		assert.deepStrictEqual(post.do === 'cylinder' && [post.from, post.copies, post.mode], [[40, 25, 2], [{ turn: undefined, move: [-80, 0, 0] }], 'add']);
		assert.deepStrictEqual(usb.do === 'extrude' && [usb.mode, usb.span, usb.profile, usb.plane], ['cut', [0, 12],
			{ kind: 'slot', length: 9, width: 3.4, center: [0, 0] },
			{ origin: [44, 0, 12], u: [0, 1, 0], v: [0, 0, 1], normal: [1, 0, 0] }]);
	});

	test('reads comments and a comma after the last entry', () => {
		const read = world(`{
			// the lower shell
			"world": 1,
			"objects": [ { "name": "part", "steps": [ ${BOX}, ], }, ], /* nothing else */
		}`);
		assert.strictEqual(read.objects[0].steps.length, 1);
	});

	test('a plane of its own has a normal and a direction to the right, which is made square to the normal', () => {
		const read = world(oneObject(`${BOX},
			{ "name": "rib", "do": "extrude", "plane": { "normal": [0, 0, 2], "right": [1, 0, 5] }, "profile": { "rect": [4, 2], "round": 1 }, "span": [0, 3] }`));
		const rib = read.objects[0].steps[1];
		assert.deepStrictEqual(rib.do === 'extrude' && rib.plane, { origin: [0, 0, 0], u: [1, 0, 0], v: [0, 1, 0], normal: [0, 0, 1] });
		assert.deepStrictEqual(rib.do === 'extrude' && rib.profile, { kind: 'rect', size: [4, 2], center: [0, 0], round: 1 });
	});

	test('what is not JSON is one error with its line', () => {
		assert.deepStrictEqual(errors('{\n"world": 1,\n"objects": [\n'), [{ path: '', line: 4, message: 'The file is not JSON: a closing bracket is expected.' }]);
		assert.deepStrictEqual(errors(''), [{ path: '', line: 1, message: 'The file is not JSON: a value is expected.' }]);
	});

	test('a world of a later format is not read', () => {
		assert.deepStrictEqual(errors('{ "world": 2, "objects": [], "later": true }').map(error => error.message),
			['"later" is not a field here. The fields are "world", "shared", "parameters", "objects", "drives", "senses", "controls", "trails", "lights", "heats", "displays", "gravity", "pairs", "pins", "springs".', 'This world was written for a later BaseHalf (version 2 of the format); this one reads version 1.']);
		assert.deepStrictEqual(errors('{ "objects": [] }')[0].message, 'A world file says its version: "world": 1.');
	});

	test('every error names its place and its line, and several are found at once', () => {
		const found = errors(oneObject([
			BOX,
			'{ "name": "body", "do": "fillet", "edges": { "along": "z" }, "radius": "wall * 2" }',
			'{ "name": "hole", "do": "cylinder", "from": [0, 0, 0], "to": [0, 0, 0], "radius": 0, "depth": 3 }',
			'{ "name": "lid", "do": "weld" }'
		].join(',\n')));
		assert.deepStrictEqual(found, [
			{ path: 'objects[0].steps[1].name', line: 7, message: 'The name "body" is used twice.' },
			{ path: 'objects[0].steps[1].radius', line: 7, message: '"wall * 2" cannot be worked out: no parameter is named "wall".' },
			{ path: 'objects[0].steps[2].depth', line: 8, message: '"depth" is not a field here. The fields are "name", "do", "mode", "copies", "from", "to", "radius".' },
			{ path: 'objects[0].steps[2].to', line: 8, message: '"from" and "to" are the two ends of the axis, so they differ.' },
			{ path: 'objects[0].steps[3].do', line: 9, message: '"do" is one of "box", "cylinder", "cone", "sphere", "torus", "extrude", "revolve", "hole", "fillet", "chamfer", "shell".' }
		]);
	});

	test('the first step makes the body, and a face is named after a step that comes before', () => {
		assert.deepStrictEqual(errors(oneObject('{ "name": "round", "do": "fillet", "edges": { "along": "z" }, "radius": 1 }')).map(error => error.message),
			['The first step of an object makes its body, so it is one of "box", "cylinder", "cone", "sphere", "torus", "extrude", "revolve".']);
		assert.deepStrictEqual(errors(oneObject('{ "name": "body", "do": "box", "mode": "cut", "from": [0, 0, 0], "to": [1, 1, 1] }')).map(error => error.message),
			['The first step of an object makes its body, so its mode is "add".']);
		assert.deepStrictEqual(errors(oneObject(`${BOX},
			{ "name": "hollow", "do": "shell", "wall": 1, "open": ["lid.+z"] },
			{ "name": "round", "do": "fillet", "edges": [{ "between": ["body.+x", "round"] }, { "around": "body" , "of": "body" }], "radius": 1 }`)).map(error => [error.path, error.message]), [
			['objects[0].steps[1].open[0]', 'No step named "lid" comes before this one; the steps before it are "body".'],
			['objects[0].steps[2].edges[0].between[1]', 'No step named "round" comes before this one; the steps before it are "body", "hollow".'],
			['objects[0].steps[2].edges[1].of', '"of" goes with "along".']
		]);
	});

	test('a parameter with a range is its value, and the range is kept for it as a joint; what is not a range is an error at its place (D181)', () => {
		const read = world(oneObject(BOX, '{ "most": 120, "open": { "value": 0, "range": [0, "most"] }, "lift": { "value": "most / 4", "range": ["-most", "most"] }, "wall": 2 }'));
		assert.deepStrictEqual([...read.parameters], [['most', 120], ['open', 0], ['lift', 30], ['wall', 2]]);
		assert.deepStrictEqual([...read.ranges!], [['open', [0, 120]], ['lift', [-120, 120]]]);
		// A world whose parameters have no range has none.
		assert.strictEqual(world(oneObject(BOX, '{ "wall": 2 }')).ranges, undefined);
		// A value set from outside may lie beyond the range: the file's value is what must lie within it.
		assert.deepStrictEqual([...readBaseHalfWorld(oneObject(BOX, '{ "open": { "value": 0, "range": [0, 120] } }'), { set: new Map([['open', 150]]) }).world!.parameters], [['open', 150]]);
		const place = (parameter: string) => errors(oneObject(BOX, `{ ${parameter} }`)).map(error => [error.path, error.line, error.message]);
		assert.deepStrictEqual(place('"open": { "value": 0, "range": [120, 0] }'), [['parameters.open.range', 3, '"range" is the lowest and the highest value "open" is meant to take, the lowest first: two numbers or expressions, such as [0, 120]. It is from 120 to 0.']]);
		assert.deepStrictEqual(place('"open": { "value": 5, "range": [5, 5] }'), [['parameters.open.range', 3, '"range" is the lowest and the highest value "open" is meant to take, the lowest first: two numbers or expressions, such as [0, 120]. It is from 5 to 5: a part that is not to move against another has no joint, and stands fixed to the object it is "on".']]);
		// A parameter whose range is wrong keeps its value, so what names it brings no error of its own after the range's (D195).
		assert.deepStrictEqual(errors(`{ "world": 1, "parameters": { "hold": { "value": 0, "range": [0, 0] } }, "objects": [ { "name": "part", "at": ["hold", 0, 0], "steps": [ ${BOX} ] } ] }`).map(error => error.path), ['parameters.hold.range']);
		assert.deepStrictEqual(place('"open": { "value": 0, "range": [0, 60, 120] }'), [['parameters.open.range', 3, '"range" is the lowest and the highest value "open" is meant to take, the lowest first: two numbers or expressions, such as [0, 120].']]);
		assert.deepStrictEqual(place('"open": { "value": 130, "range": [0, 120] }'), [['parameters.open.value', 3, '"open" is 130, outside its range from 0 to 120.']]);
		assert.deepStrictEqual(place('"open": { "range": [0, 120] }'), [['parameters.open.value', 3, '"value" is missing.']]);
		assert.deepStrictEqual(place('"open": { "value": 0, "range": [0, 120], "step": 1 }'), [['parameters.open.step', 3, '"step" is not a field here. The fields are "value", "range", "friction".']]);
		assert.deepStrictEqual(place('"open": { "value": 0, "range": [0, "far"] }'), [['parameters.open.range[1]', 3, '"far" cannot be worked out: no parameter is named "far".']]);
	});

	test('the names of objects are unique in the file, and parameters keep clear of what an expression means', () => {
		assert.deepStrictEqual(errors(`{ "world": 1, "parameters": { "pi": 3, "a-b": 1, "ok": "ok + 1" },
			"objects": [ { "name": "part", "steps": [ ${BOX} ] }, { "name": "part", "color": "red", "steps": [] } ] }`).map(error => [error.path, error.message]), [
			['parameters.pi', '"pi" means something in every expression, so no parameter has that name.'],
			['parameters.a-b', 'The name of a parameter is letters, digits, and "_", and does not start with a digit.'],
			['parameters.ok', '"ok + 1" cannot be worked out: no parameter is named "ok".'],
			['objects[1].name', 'The name "part" is used twice.'],
			['objects[1].color', '"color" is written as "#rrggbb".'],
			['objects[1].steps', '"steps" is a list with at least one step.']
		]);
	});

	test('copies are a list of offsets, a row, or a ring, and what is neither is refused in words', () => {
		const copies = (written: string) => {
			const step = world(oneObject(`${BOX},\n{ "name": "peg", "do": "box", "from": [0, 0, 30], "to": [1, 1, 31], "copies": ${written} }`)).objects[0].steps[1];
			return isBaseHalfWorldMaker(step) ? step.copies : [];
		};
		assert.deepStrictEqual(copies('[[3, 0, 0], [0, "2*2", 0]]'), [{ turn: undefined, move: [3, 0, 0] }, { turn: undefined, move: [0, 4, 0] }]);
		assert.deepStrictEqual(copies('{ "count": 3, "step": [2.5, 0, 0] }'), [{ turn: undefined, move: [2.5, 0, 0] }, { turn: undefined, move: [5, 0, 0] }]);
		assert.deepStrictEqual(copies('{ "count": 4, "around": "z" }').map(copy => [copy.turn?.angle, copy.turn?.axis, copy.turn?.at, copy.move]),
			[[90, [0, 0, 1], [0, 0, 0], [0, 0, 0]], [180, [0, 0, 1], [0, 0, 0], [0, 0, 0]], [270, [0, 0, 1], [0, 0, 0], [0, 0, 0]]]);
		assert.deepStrictEqual(copies('{ "count": 3, "around": [0, 2, 0], "at": [5, 0, 0], "angle": 90 }').map(copy => [copy.turn?.angle, copy.turn?.axis, copy.turn?.at]),
			[[45, [0, 1, 0], [5, 0, 0]], [90, [0, 1, 0], [5, 0, 0]]]);
		assert.deepStrictEqual(copies('{ "mirror": "y", "at": [0, 10, 0] }'), [{ mirror: { at: [0, 10, 0], axes: [1] }, turn: undefined, move: [0, 0, 0] }]);
		assert.deepStrictEqual(copies('{ "mirror": ["x", "z"] }').map(copy => copy.mirror?.axes), [[0], [2], [0, 2]]);
		assert.strictEqual(copies('{ "mirror": ["x", "y", "z"] }').length, 7);
		const refused = (written: string) => errors(oneObject(`${BOX},\n{ "name": "peg", "do": "box", "from": [0, 0, 30], "to": [1, 1, 31], "copies": ${written} }`)).map(error => [error.path, error.message]);
		const what = '"copies" is a list of offsets, each a list of 3 numbers; or a row, { "count": 4, "step": [10, 0, 0] }; or a ring, { "count": 12, "around": "z" }; or a mirror, { "mirror": "x" }.';
		assert.deepStrictEqual(refused('{ "mirror": "w" }'), [['objects[0].steps[1].copies.mirror', '"mirror" is "x", "y", or "z", the direction across which the solid is mirrored, or a list of two or three of them.']]);
		assert.deepStrictEqual(refused('{ "mirror": ["x", "x"] }'), [['objects[0].steps[1].copies.mirror', '"mirror" is "x", "y", or "z", the direction across which the solid is mirrored, or a list of two or three of them.']]);
		assert.deepStrictEqual(refused('{ "mirror": "x", "count": 2 }'), [['objects[0].steps[1].copies.count', '"count" does not go with "mirror": a mirror makes one copy, and two or three mirrors every copy they make together.']]);
		assert.deepStrictEqual(refused('{ "mirror": "x", "around": "z", "count": 2 }'), [['objects[0].steps[1].copies', what]]);
		assert.deepStrictEqual(refused('4'), [['objects[0].steps[1].copies', what]]);
		assert.deepStrictEqual(refused('{ "count": 4 }'), [['objects[0].steps[1].copies', what]]);
		assert.deepStrictEqual(refused('{ "count": 4, "step": [1, 0, 0], "around": "z" }'), [['objects[0].steps[1].copies', what]]);
		assert.deepStrictEqual(refused('{ "count": 1, "around": "z" }'), [['objects[0].steps[1].copies.count', '"count" is how many solids there are in all, the first with them: a whole number from 2 to 401; it is 1.']]);
		assert.deepStrictEqual(refused('{ "count": 3, "step": [0, 0, 0] }'), [['objects[0].steps[1].copies.step', '"step" moves each solid from the one before it, so not all of its numbers are 0.']]);
		assert.deepStrictEqual(refused('{ "count": 3, "step": [1, 0, 0], "angle": 90 }'), [['objects[0].steps[1].copies.angle', '"angle" goes with "around"; a row has "count" and "step".']]);
		assert.deepStrictEqual(refused('{ "count": 3, "around": "z", "angle": 400 }'), [['objects[0].steps[1].copies.angle', '"angle" is how far the ring goes round, more than 0 and at most 360 degrees; it is 400.']]);
	});

	test('a regular polygon has a number of sides and one size', () => {
		const profile = (written: string) => {
			const step = world(oneObject(`{ "name": "nut", "do": "extrude", "plane": "xy", "at": [0, 0, 0], "profile": ${written}, "span": [0, 1] }`)).objects[0].steps[0];
			return step.do === 'extrude' ? step.profile : undefined;
		};
		const square = profile('{ "regular": 4, "across": 2, "center": [10, 0], "round": 0.1 }');
		assert.strictEqual(square?.kind, 'polygon');
		assert.deepStrictEqual(square?.kind === 'polygon' && [square.points.map(point => point.map(value => Math.round(value * 1e9) / 1e9 + 0)), square.round], [[[9, -1], [11, -1], [11, 1], [9, 1]], 0.1]);
		const refused = (written: string) => errors(oneObject(`{ "name": "nut", "do": "extrude", "plane": "xy", "at": [0, 0, 0], "profile": ${written}, "span": [0, 1] }`)).map(error => [error.path, error.message]);
		assert.deepStrictEqual(refused('{ "regular": 2, "across": 2 }'), [['objects[0].steps[0].profile.regular', '"regular" is the number of equal sides, a whole number from 3 to 360; it is 2.']]);
		assert.deepStrictEqual(refused('{ "regular": 6 }'), [['objects[0].steps[0].profile', 'A "regular" has one size: "across", from one side to the side opposite, or "radius", from the middle to a corner.']]);
		assert.deepStrictEqual(refused('{ "regular": 6, "across": 5, "radius": 3 }'), [['objects[0].steps[0].profile', 'A "regular" has one size: "across", from one side to the side opposite, or "radius", from the middle to a corner.']]);
		assert.deepStrictEqual(refused('{ "circle": 6, "across": 5 }'), [['objects[0].steps[0].profile.across', '"across" is the size of a "regular"; a circle has its own.']]);
	});

	test('a path begins with a point, and goes on by points and arcs', () => {
		const profile = (written: string) => {
			const step = world(oneObject(`{ "name": "part", "do": "extrude", "plane": "xy", "at": [0, 0, 0], "profile": ${written}, "span": [0, 1] }`)).objects[0].steps[0];
			return step.do === 'extrude' ? step.profile : undefined;
		};
		assert.deepStrictEqual(profile('{ "path": [[0, 0], [4, 0], { "through": [5, "2/2"], "to": [4, 2] }, [0, 2]] }'),
			{ kind: 'path', start: [0, 0], pieces: [{ through: undefined, to: [4, 0] }, { through: [5, 1], to: [4, 2] }, { through: undefined, to: [0, 2] }] });
		const refused = (written: string) => errors(oneObject(`{ "name": "part", "do": "extrude", "plane": "xy", "at": [0, 0, 0], "profile": ${written}, "span": [0, 1] }`)).map(error => [error.path, error.message]);
		const what = '"path" is a list that begins with a point; then each entry is a point, to which a line goes, or { "through": [u, v], "to": [u, v] }, an arc.';
		assert.deepStrictEqual(refused('{ "path": [[0, 0]] }'), [['objects[0].steps[0].profile.path', what]]);
		assert.deepStrictEqual(refused('{ "path": [{ "through": [1, 1], "to": [2, 0] }, [0, 0]] }'), [['objects[0].steps[0].profile.path', what]]);
		assert.deepStrictEqual(refused('{ "path": [[0, 0], [4, 0], 7] }'), [['objects[0].steps[0].profile.path[2]', what]]);
		assert.deepStrictEqual(refused('{ "path": [[0, 0], [4, 0], { "to": [4, 2] }] }').map(error => error[0]), ['objects[0].steps[0].profile.path[2].through']);
		assert.deepStrictEqual(refused('{ "path": [[0, 0], [4, 0], [4, 4]], "round": 1 }'), [['objects[0].steps[0].profile.round', 'A "path" has its roundings as arcs; it has no "round".']]);
		assert.deepStrictEqual(refused('{ "path": [[0, 0], [4, 0], [4, 4]], "center": [1, 1] }'), [['objects[0].steps[0].profile.center', 'A "path" is where its points are; it has no "center".']]);
	});

	test('an object has steps, or is taken from a file, or is a board, a fastener, a gear, or a rack: one of the six', () => {
		const objects = (...written: string[]) => `{\n"world": 1,\n"objects": [\n${written.join(',\n')}\n]\n}`;
		const read = world(objects(
			`{ "name": "part", "steps": [ ${BOX} ] }`,
			'{ "name": "lid", "file": "parts/lid.world.json", "object": "plate" }',
			'{ "name": "pcb", "board": "../boards/Main.Board.JSON", "at": [0, 0, 4.6], "color": "#1F6F43" }'
		)).objects;
		assert.deepStrictEqual(read.map(object => [object.name, object.steps.length, object.source, object.board]), [
			['part', 1, undefined, undefined],
			['lid', 0, { file: 'parts/lid.world.json', object: 'plate' }, undefined],
			['pcb', 0, undefined, '../boards/Main.Board.JSON']
		]);
		assert.deepStrictEqual([read[2].at, read[2].rotate, read[2].color], [[0, 0, 4.6], [0, 0, 0], '#1f6f43']);
		const one = 'An object has "steps" of its own, or is taken from a "file", or is a "board", a "fastener", a "gear", or a "rack": one of the six.';
		assert.deepStrictEqual(errors(objects(
			`{ "name": "a", "steps": [ ${BOX} ], "file": "lid.world.json" }`,
			`{ "name": "b", "steps": [ ${BOX} ], "board": "main.board.json" }`,
			'{ "name": "c", "file": "lid.world.json", "board": "main.board.json" }',
			'{ "name": "d" }',
			'{ "name": "e", "board": "main.board.json", "object": "pcb" }',
			'{ "name": "f", "board": "main.world.json" }',
			'{ "name": "g", "board": 3 }',
			'{ "name": "h", "board": "/boards/main.board.json" }',
			'{ "name": "i", "board": ".board.json" }',
			'{ "name": "j", "file": "main.board.json" }'
		)).map(error => [error.path, error.line, error.message]), [
			['objects[0].file', 4, one],
			['objects[1].board', 5, one],
			['objects[2].board', 6, one],
			['objects[3].steps', 7, 'An object has "steps", or a "file" it is taken from, or a "board", a "fastener", a "gear", or a "rack" it is.'],
			['objects[4].object', 8, '"object" goes with "file".'],
			['objects[5].board', 9, '"board" is the path of a board file, whose name ends in .board.json.'],
			['objects[6].board', 10, '"board" is the path of a board file, whose name ends in .board.json.'],
			['objects[7].board', 11, '"board" is a path from the folder of this file, with forward slashes, such as "main.board.json" or "../boards/main.board.json".'],
			['objects[8].board', 12, '"board" is the path of a board file, whose name ends in .board.json.'],
			['objects[9].file', 13, '"file" is the path of a world file, whose name ends in .world.json.']
		]);
	});

	test('a hole is taken out of a body that is there, and its mouth is wider than it and ends before it', () => {
		const hole = (written: string) => oneObject(`${BOX},\n{ "name": "screw", "do": "hole", "from": [5, 10, 30], "to": [5, 10, 20], "radius": 2${written} }`);
		const step = world(hole(', "through": true, "sink": { "radius": 4 }')).objects[0].steps[1];
		assert.deepStrictEqual(step.do === 'hole' && [step.mode, step.through, step.sink, step.counterbore], ['cut', true, { radius: 4, angle: 90 }, undefined]);
		const plain = world(hole(', "counterbore": { "radius": 3, "depth": "1 + 1" }')).objects[0].steps[1];
		assert.deepStrictEqual(plain.do === 'hole' && [plain.through, plain.sink, plain.counterbore], [false, undefined, { radius: 3, depth: 2 }]);
		const refused = (written: string) => errors(hole(written)).map(error => [error.path, error.message]);
		assert.deepStrictEqual(refused(', "mode": "add"'), [['objects[0].steps[1].mode', 'A hole is taken out of the body, so it has no "mode".']]);
		assert.deepStrictEqual(refused(', "sink": { "radius": 4 }, "counterbore": { "radius": 3, "depth": 2 }'), [['objects[0].steps[1].counterbore', 'A hole has a "sink" or a "counterbore" at its mouth, or neither.']]);
		assert.deepStrictEqual(refused(', "sink": { "radius": 2 }'), [['objects[0].steps[1].sink.radius', '"radius" here is that of the hole\'s mouth, larger than the hole\'s own, 2; it is 2.']]);
		assert.deepStrictEqual(refused(', "sink": { "radius": 13 }'), [['objects[0].steps[1].sink', 'The cone of this sink is 11 deep, and the hole 10: the sink ends before the hole does.']]);
		assert.deepStrictEqual(refused(', "sink": { "radius": 4, "angle": 10 }'), [['objects[0].steps[1].sink.angle', '"angle" is the angle between the two sides of the cone, from 30 to 150 degrees; it is 10.']]);
		assert.deepStrictEqual(refused(', "counterbore": { "radius": 3, "depth": 10 }'), [['objects[0].steps[1].counterbore.depth', '"depth" is how deep the wide part is, less than the hole\'s own depth, 10; it is 10.']]);
		assert.deepStrictEqual(refused(', "through": "yes"'), [['objects[0].steps[1].through', '"through" is true for a hole that goes on through whatever is beyond "to", or false.']]);
		assert.deepStrictEqual(errors(oneObject('{ "name": "screw", "do": "hole", "from": [5, 10, 30], "to": [5, 10, 20], "radius": 2 }')).map(error => error.message),
			['The first step of an object makes its body, so it is one of "box", "cylinder", "cone", "sphere", "torus", "extrude", "revolve".']);
	});

	test('sizes that make no solid are refused where they are written', () => {
		const messages = errors(oneObject([
			'{ "name": "flat", "do": "box", "from": [0, 0, 0], "to": [10, 0, 5] }',
			'{ "name": "ball", "do": "sphere", "center": [0, 0, 0], "radius": -1 }',
			'{ "name": "ring", "do": "torus", "center": [0, 0, 0], "radius": 2, "tube": 2 }',
			'{ "name": "spike", "do": "cone", "from": [0, 0, 0], "to": [0, 0, 5], "radius": [0, 0] }',
			'{ "name": "pad", "do": "extrude", "profile": { "slot": [3, 3] }, "span": [1, 1] }',
			'{ "name": "tab", "do": "extrude", "profile": { "rect": [4, 2], "round": 1.5 }, "span": [0, 1] }',
			'{ "name": "lathe", "do": "revolve", "profile": { "circle": 1, "round": 1 }, "axis": "w", "angle": 400 }'
		].join(',\n'))).map(error => error.message);
		assert.deepStrictEqual(messages, [
			'A box has a size in x, y, and z: "from" and "to" are opposite corners.',
			'"radius" is larger than 0; it is -1.',
			'The tube of a torus is thinner than its ring: "tube" is less than "radius", 2.',
			'The radii of a cone are at "from" and at "to"; neither is less than 0, and one of them is larger.',
			'"slot" is a length and a width; the width is larger than 0 and the length larger than the width.',
			'"span" is two distances from the plane that differ.',
			'"round" is at most half the shorter side, 1.',
			'"round" rounds the corners of a "rect", a "polygon", or a "regular"; a circle has none.',
			'"axis" is "u" or "v": the line of the plane, through "at", that the profile turns about.',
			'"angle" is more than 0 and at most 360 degrees; it is 400.'
		]);
	});
});
