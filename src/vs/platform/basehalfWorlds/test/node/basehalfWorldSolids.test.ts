/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfWorldBuilder, IBaseHalfWorldBuiltObject } from '../../common/basehalfWorldBuilder.js';
import { baseHalfWorldFaceNameText } from '../../common/basehalfWorldFaceNames.js';
import { BaseHalfWorldKernelModule } from '../../common/basehalfWorldKernelModule.js';
import { readBaseHalfWorld } from '../../common/basehalfWorldReader.js';
import { loadBaseHalfWorldKernel } from '../../node/basehalfWorldKernelLoader.js';

/**
 * Every step of docs/specs/worlds.md with the engine's module loaded: each
 * solid against the volume its formula gives, each mode, and each failure in
 * words.
 */
suite('BaseHalf worlds: every step of a world (D161)', function () {
	ensureNoDisposablesAreLeakedInTestSuite();
	this.timeout(60000);

	let kernel: BaseHalfWorldKernelModule;
	let builder: BaseHalfWorldBuilder;

	suiteSetup(async () => {
		kernel = await loadBaseHalfWorldKernel();
	});

	setup(() => {
		builder = new BaseHalfWorldBuilder(kernel);
	});

	teardown(() => {
		builder.dispose();
		assert.strictEqual(kernel.bodies, 0, 'every body is released');
	});

	/** One object built from steps written as JSON. */
	function part(...steps: string[]): IBaseHalfWorldBuiltObject {
		const reading = readBaseHalfWorld(`{ "world": 1, "objects": [ { "name": "part", "steps": [ ${steps.join(', ')} ] } ] }`);
		assert.deepStrictEqual(reading.errors, undefined);
		return builder.build(reading.world!).objects[0];
	}

	function built(object: IBaseHalfWorldBuiltObject): IBaseHalfWorldBuiltObject {
		assert.deepStrictEqual(object.steps.filter(step => step.state !== 'built'), []);
		assert.strictEqual(object.bounds?.closed, true);
		return object;
	}

	/** The volume of a built object, checked to be the formula's to a hundred-thousandth of it. */
	function holds(object: IBaseHalfWorldBuiltObject, volume: number): void {
		const measured = builder.measure(built(object))?.volume;
		assert.ok(measured !== undefined && Math.abs(measured - volume) <= volume * 1e-5, `${measured} is not ${volume}`);
	}

	function names(object: IBaseHalfWorldBuiltObject): string[] {
		return [...new Set(object.faces.map(baseHalfWorldFaceNameText))].sort();
	}

	function error(object: IBaseHalfWorldBuiltObject): string {
		const failed = object.steps.find(step => step.state === 'failed');
		assert.ok(failed, 'a step failed');
		return failed.error ?? '';
	}

	const BOX = '{ "name": "body", "do": "box", "from": [0, 0, 0], "to": [10, 20, 30] }';

	test('a cylinder and a cone stand between two points, whichever way the line goes', () => {
		holds(part('{ "name": "rod", "do": "cylinder", "from": [0, 0, 0], "to": [0, 0, 10], "radius": 5 }'), Math.PI * 25 * 10);
		const slanted = part('{ "name": "rod", "do": "cylinder", "from": [1, 2, 3], "to": [4, 6, 15], "radius": 2 }');
		holds(slanted, Math.PI * 4 * 13);
		assert.deepStrictEqual(names(slanted), ['rod.from', 'rod.side', 'rod.to']);
		holds(part('{ "name": "spike", "do": "cone", "from": [0, 0, 0], "to": [0, 12, 0], "radius": [5, 0] }'), Math.PI * 25 * 12 / 3);
		const cup = part('{ "name": "cup", "do": "cone", "from": [0, 0, 0], "to": [-9, 0, 0], "radius": [5, 2] }');
		holds(cup, Math.PI * 9 / 3 * (25 + 10 + 4));
		assert.deepStrictEqual(names(cup), ['cup.from', 'cup.side', 'cup.to']);
		// A cone with the same radius at both ends is a cylinder.
		holds(part('{ "name": "rod", "do": "cone", "from": [0, 0, 0], "to": [0, 0, 10], "radius": [3, 3] }'), Math.PI * 9 * 10);
	});

	test('a sphere and a torus', () => {
		const ball = part('{ "name": "ball", "do": "sphere", "center": [5, 5, 5], "radius": 10 }');
		holds(ball, 4 / 3 * Math.PI * 1000);
		assert.deepStrictEqual([ball.bounds?.min, ball.bounds?.max], [[-5, -5, -5], [15, 15, 15]]);
		assert.deepStrictEqual(names(ball), ['ball.face']);
		const ring = part('{ "name": "ring", "do": "torus", "center": [0, 0, 0], "axis": "x", "radius": 10, "tube": 2 }');
		holds(ring, 2 * Math.PI * Math.PI * 10 * 4);
		assert.deepStrictEqual([ring.bounds?.min, ring.bounds?.max], [[-2, -12, -12], [2, 12, 12]]);
	});

	test('an outline is pushed along the normal of its plane, between two distances', () => {
		const bar = part('{ "name": "bar", "do": "extrude", "profile": { "rect": [4, 2], "round": 0.5 }, "span": [0, 3] }');
		holds(bar, (8 - (4 - Math.PI) * 0.25) * 3);
		assert.deepStrictEqual(names(bar), ['bar.corner.1', 'bar.corner.2', 'bar.corner.3', 'bar.corner.4', 'bar.end', 'bar.side.1', 'bar.side.2', 'bar.side.3', 'bar.side.4', 'bar.start']);
		const ell = part('{ "name": "ell", "do": "extrude", "profile": { "polygon": [[0, 0], [4, 0], [4, 2], [2, 2], [2, 4], [0, 4]] }, "span": [1, 3] }');
		holds(ell, 12 * 2);
		assert.deepStrictEqual([ell.bounds?.min, ell.bounds?.max], [[0, 0, 1], [4, 4, 3]]);
		assert.strictEqual(ell.faces.length, 8);
		// In the plane zx the profile's first direction is z and its second x, and it is pushed along y.
		const disc = part('{ "name": "disc", "do": "extrude", "plane": "zx", "at": [0, 5, 0], "profile": { "circle": 3 }, "span": [-1, 1] }');
		holds(disc, Math.PI * 9 * 2);
		assert.deepStrictEqual([disc.bounds?.min, disc.bounds?.max], [[-3, 4, -3], [3, 6, 3]]);
		assert.deepStrictEqual(names(disc), ['disc.end', 'disc.side', 'disc.start']);
		const slot = part('{ "name": "slot", "do": "extrude", "plane": "yz", "at": [44, 0, 12], "profile": { "slot": [9, 3.4] }, "span": [0, 12] }');
		holds(slot, (5.6 * 3.4 + Math.PI * 1.7 * 1.7) * 12);
		assert.deepStrictEqual([slot.bounds?.min, slot.bounds?.max], [[44, -4.5, 10.3], [56, 4.5, 13.7]]);
	});

	test('an outline is turned about a line of its plane, all the way or part of it', () => {
		const plane = '"plane": { "normal": [0, -1, 0], "right": "x" }';
		const tube = part(`{ "name": "tube", "do": "revolve", ${plane}, "profile": { "rect": [2, 10], "center": [5, 5] }, "axis": "v" }`);
		holds(tube, Math.PI * (36 - 16) * 10);
		assert.deepStrictEqual([tube.bounds?.min, tube.bounds?.max], [[-6, -6, 0], [6, 6, 10]]);
		assert.deepStrictEqual(names(tube), ['tube.side.1', 'tube.side.2', 'tube.side.3', 'tube.side.4']);
		const half = part(`{ "name": "arch", "do": "revolve", ${plane}, "profile": { "rect": [2, 10], "center": [5, 5] }, "axis": "v", "angle": 180 }`);
		holds(half, Math.PI * (36 - 16) * 10 / 2);
		assert.deepStrictEqual(names(half), ['arch.end', 'arch.side.1', 'arch.side.2', 'arch.side.3', 'arch.side.4', 'arch.start']);
	});

	test('a solid is united with the body, taken out of it, or kept where both are', () => {
		const post = '"do": "cylinder", "from": [5, 10, 10], "to": [5, 10, 40], "radius": 2';
		holds(part(BOX, `{ "name": "post", ${post} }`), 6000 + Math.PI * 4 * 10);
		const drilled = part(BOX, `{ "name": "hole", "mode": "cut", ${post} }`);
		holds(drilled, 6000 - Math.PI * 4 * 20);
		// A blind hole has its wall and its floor, and the top of the box is one face with a hole in it.
		assert.deepStrictEqual(names(drilled), ['body.+x', 'body.+y', 'body.+z', 'body.-x', 'body.-y', 'body.-z', 'hole.from', 'hole.side']);
		const kept = part(BOX, `{ "name": "core", "mode": "keep", ${post} }`);
		holds(kept, Math.PI * 4 * 20);
		assert.deepStrictEqual(names(kept), ['body.+z', 'core.from', 'core.side']);
		holds(part(BOX, '{ "name": "ball", "mode": "keep", "do": "sphere", "center": [0, 0, 0], "radius": 10 }'), 4 / 3 * Math.PI * 1000 / 8);
	});

	test('a profile is drawn on a flat face of the body, out of it or into it, wherever the steps before put the face', () => {
		// Out of the top: `at` says where above the face, whatever its height.
		const post = part(BOX, '{ "name": "post", "do": "extrude", "plane": { "on": "body.+z" }, "at": [5, 10, 999], "profile": { "circle": 2 }, "span": [0, 10] }');
		holds(post, 6000 + Math.PI * 4 * 10);
		assert.deepStrictEqual([post.bounds?.max[2], names(post).filter(name => name.startsWith('post'))], [40, ['post.end', 'post.side']]);
		// Into the side that looks along x: the profile's first direction is then y.
		const pocket = part(BOX, '{ "name": "pocket", "do": "extrude", "mode": "cut", "plane": { "on": "body.+x" }, "at": [0, 10, 15], "profile": { "rect": [6, 4] }, "span": [-3, 0] }');
		holds(pocket, 6000 - 6 * 4 * 3);
		const floor = pocket.faces.findIndex(face => face.step === 'pocket' && face.face === 'start');
		// The floor of the pocket lies 3 inside the face at x = 10.
		assert.strictEqual(Math.round(kernel.faces(pocket.body!)[floor].point[0] * 1e6) / 1e6, 7);
		// The same steps on a taller box: the post still stands on the top.
		const tall = part('{ "name": "body", "do": "box", "from": [0, 0, 0], "to": [10, 20, 50] }',
			'{ "name": "post", "do": "extrude", "plane": { "on": "body.+z" }, "at": [5, 10, 0], "profile": { "circle": 2 }, "span": [0, 10] }');
		assert.deepStrictEqual([tall.bounds?.max[2], builder.measure(built(tall)) !== undefined], [60, true]);
		// A face that is not flat takes no profile, and neither does one that is gone.
		assert.strictEqual(error(part('{ "name": "rod", "do": "cylinder", "from": [0, 0, 0], "to": [0, 0, 10], "radius": 5 }',
			'{ "name": "pad", "do": "extrude", "plane": { "on": "rod.side" }, "profile": { "circle": 1 }, "span": [0, 1] }')), 'The face "rod.side" is not flat, so no profile is drawn on it.');
		assert.strictEqual(error(part(BOX, '{ "name": "hollow", "do": "shell", "wall": 1, "open": ["body.+z"] }',
			'{ "name": "pad", "do": "extrude", "plane": { "on": "body.+z" }, "profile": { "circle": 1 }, "span": [0, 1] }')), 'No face "body.+z" is left.');
	});

	test('every face says what its surface is', () => {
		const rounded = part(BOX, '{ "name": "post", "do": "cylinder", "from": [5, 10, 30], "to": [5, 10, 40], "radius": 2 }',
			'{ "name": "foot", "do": "fillet", "edges": { "between": ["post.side", "body.+z"] }, "radius": 1 }',
			'{ "name": "ball", "do": "sphere", "center": [5, 10, 40], "radius": 3 }',
			'{ "name": "tip", "do": "cone", "from": [5, 2, 30], "to": [5, 2, 34], "radius": [1.5, 0.5] }');
		const kinds = new Map<string, string>();
		kernel.faces(built(rounded).body!).forEach((face, index) => kinds.set(baseHalfWorldFaceNameText(rounded.faces[index]), face.kind));
		assert.deepStrictEqual(['body.+z', 'body.-x', 'post.side', 'foot', 'ball.face', 'tip.side', 'tip.to'].map(name => kinds.get(name)), ['plane', 'plane', 'cylinder', 'torus', 'sphere', 'cone', 'plane']);
	});

	test('copies are made at their offsets, each with its number', () => {
		const pegs = part(BOX, '{ "name": "peg", "do": "box", "from": [1, 1, 30], "to": [2, 2, 31], "copies": [[3, 0, 0], [6, 0, 0]] }');
		holds(pegs, 6003);
		assert.deepStrictEqual(names(pegs).filter(name => name.startsWith('peg')),
			['peg#2.+x', 'peg#2.+y', 'peg#2.+z', 'peg#2.-x', 'peg#2.-y', 'peg#3.+x', 'peg#3.+y', 'peg#3.+z', 'peg#3.-x', 'peg#3.-y', 'peg.+x', 'peg.+y', 'peg.+z', 'peg.-x', 'peg.-y']);
	});

	test('copies stand in a row, or in a ring about a line, and a copy that is turned names its faces as the first does', () => {
		const row = part(BOX, '{ "name": "peg", "do": "box", "from": [1, 1, 30], "to": [2, 2, 31], "copies": { "count": 3, "step": [3, 0, 0] } }');
		holds(row, 6003);
		assert.strictEqual(names(row).filter(name => name.startsWith('peg')).length, 15);
		// Twelve flutes about z are what the same step with eleven offsets makes.
		const disc = '{ "name": "disc", "do": "cylinder", "from": [0, 0, 0], "to": [0, 0, 10], "radius": 20 }';
		const flute = '"name": "flute", "do": "cylinder", "mode": "cut", "from": [20, 0, -1], "to": [20, 0, 11], "radius": 3';
		const ring = part(disc, `{ ${flute}, "copies": { "count": 12, "around": "z" } }`);
		const offsets = Array.from({ length: 11 }, (_, index) => {
			const angle = (index + 1) * Math.PI / 6;
			return `[${20 * Math.cos(angle) - 20}, ${20 * Math.sin(angle)}, 0]`;
		});
		const ringVolume = builder.measure(built(ring))!.volume;
		const ringNames = names(ring);
		const writtenVolume = builder.measure(built(part(disc, `{ ${flute}, "copies": [${offsets.join(', ')}] }`)))!.volume;
		assert.ok(Math.abs(ringVolume - writtenVolume) < 1e-3 && ringVolume < Math.PI * 400 * 10 - 12 * 100, `${ringVolume} and ${writtenVolume}`);
		assert.deepStrictEqual(ringNames.filter(name => name.startsWith('flute')), ['flute#10.side', 'flute#11.side', 'flute#12.side', 'flute#2.side', 'flute#3.side', 'flute#4.side', 'flute#5.side', 'flute#6.side', 'flute#7.side', 'flute#8.side', 'flute#9.side', 'flute.side']);
		// A quarter ring of three has its last solid a quarter turn on. Turned about the line through [5, 0, 0] along y,
		// the third fin lies under the body, from z = -9 to z = -5, and what was its far end in x is now its underside.
		const fan = part(BOX, '{ "name": "fin", "do": "box", "from": [10, 9, 0], "to": [14, 11, 5], "copies": { "count": 3, "around": "y", "at": [5, 0, 0], "angle": 90 } }');
		assert.deepStrictEqual(fan.steps.map(step => step.state), ['built', 'built']);
		assert.ok(Math.abs(fan.bounds!.min[2] - -9) < 1e-6, `${fan.bounds!.min[2]}`);
		const third = builder.faceList(fan).filter(face => face.names[0].startsWith('fin#3'));
		assert.deepStrictEqual(third.map(face => face.names[0]).sort(), ['fin#3.+x', 'fin#3.+y', 'fin#3.+z', 'fin#3.-x', 'fin#3.-y', 'fin#3.-z']);
		assert.ok(Math.abs(third.find(face => face.names[0] === 'fin#3.+x')!.at[2] - -9) < 1e-6);
		assert.ok(Math.abs(third.find(face => face.names[0] === 'fin#3.+z')!.at[0] - 10) < 1e-6);
	});

	test('a solid is mirrored across one axis, or across two or three, and a mirrored copy names its faces as the first does', () => {
		// A peg in one corner of the top, and its mirrors in the other three.
		const pegs = part(BOX, '{ "name": "peg", "do": "box", "from": [1, 1, 30], "to": [2, 3, 31], "copies": { "mirror": ["x", "y"], "at": [5, 10, 0] } }');
		holds(pegs, 6008);
		const faces = builder.faceList(pegs);
		const at = (name: string) => faces.find(face => face.names[0] === name)?.at.map(value => Math.round(value * 1e6) / 1e6);
		// The second is the first across x: what was its far side in x is now its near one, at 10 - 2.
		assert.strictEqual(at('peg#2.+x')?.[0], 8);
		assert.strictEqual(at('peg#2.-x')?.[0], 9);
		// The third is across y, and the fourth across both.
		assert.strictEqual(at('peg#3.+y')?.[1], 17);
		assert.deepStrictEqual([at('peg#4.+x')?.[0], at('peg#4.+y')?.[1]], [8, 17]);
		// A shape that is not its own mirror image: an L, whose foot points the other way in the copy.
		const ell = '"do": "extrude", "plane": "xy", "at": [0, 0, 0], "profile": { "polygon": [[1, 0], [4, 0], [4, 1], [2, 1], [2, 3], [1, 3]] }, "span": [0, 1]';
		const pair = part(`{ "name": "ell", ${ell}, "copies": { "mirror": "x" } }`);
		assert.deepStrictEqual([pair.bounds!.min, pair.bounds!.max], [[-4, 0, 0], [4, 3, 1]]);
		assert.strictEqual(pair.bounds!.pieces, 2);
		const mirrored = builder.faceList(pair).filter(face => face.names[0].startsWith('ell#2'));
		assert.strictEqual(mirrored.length, 8);
		// The foot's end, side.2 of the first at u = 4, is at x = -4 in the copy.
		assert.strictEqual(Math.round(mirrored.find(face => face.names[0] === 'ell#2.side.2')!.at[0] * 1e6) / 1e6, -4);
		holds(part(BOX, `{ "name": "ell", ${ell.replace('"at": [0, 0, 0]', '"at": [0, 0, 30]')}, "copies": { "mirror": "x", "at": [5, 0, 0] } }`), 6000 + 2 * 5);
	});

	test('a hole is taken out in one step, with a sink for a screw\'s head or a wider bore at its mouth', () => {
		const plate = '{ "name": "plate", "do": "box", "from": [0, 0, 0], "to": [20, 20, 6] }';
		// Through the plate, countersunk at 90 degrees from a radius of 4.5 to the hole's 2.25: the bore and the ring of the cone around it.
		const cone = Math.PI * 2.25 / 3 * (4.5 * 4.5 + 4.5 * 2.25 + 2.25 * 2.25) - Math.PI * 2.25 * 2.25 * 2.25;
		const sunk = part(plate, '{ "name": "screw", "do": "hole", "from": [10, 10, 6], "to": [10, 10, 0], "radius": 2.25, "through": true, "sink": { "radius": 4.5 } }');
		holds(sunk, 2400 - Math.PI * 2.25 * 2.25 * 6 - cone);
		assert.deepStrictEqual(names(sunk).filter(name => name.startsWith('screw')), ['screw.side', 'screw.sink']);
		// A blind hole with a wide bore at its mouth has a floor, and a flat ring where the wide part ends.
		const bored = part(plate, '{ "name": "bolt", "do": "hole", "from": [10, 10, 6], "to": [10, 10, 2], "radius": 1.5, "counterbore": { "radius": 3, "depth": 2 } }');
		holds(bored, 2400 - Math.PI * 9 * 2 - Math.PI * 2.25 * 2);
		assert.deepStrictEqual(names(bored).filter(name => name.startsWith('bolt')), ['bolt.counterbore', 'bolt.floor', 'bolt.shoulder', 'bolt.side']);
		const listed = new Map(builder.faceList(bored).map(face => [face.names[0], face]));
		const sixth = (value: number | undefined) => value === undefined ? undefined : Math.round(value * 1e6) / 1e6;
		assert.deepStrictEqual([listed.get('bolt.side')?.radius, listed.get('bolt.counterbore')?.radius, sixth(listed.get('bolt.floor')?.at[2]), sixth(listed.get('bolt.shoulder')?.at[2])], [1.5, 3, 2, 4]);
		// A plain hole from a side, and three of them in a ring.
		holds(part(plate, '{ "name": "pin", "do": "hole", "from": [0, 10, 3], "to": [5, 10, 3], "radius": 1 }'), 2400 - Math.PI * 5);
		holds(part(plate, '{ "name": "vent", "do": "hole", "from": [15, 10, 6], "to": [15, 10, 0], "radius": 1, "through": true, "copies": { "count": 3, "around": "z", "at": [10, 10, 0] } }'), 2400 - 3 * Math.PI * 6);
	});

	test('a regular polygon is as wide as it is asked to be between two sides', () => {
		const nut = part('{ "name": "nut", "do": "extrude", "plane": "xy", "at": [0, 0, 0], "profile": { "regular": 6, "across": 5 }, "span": [0, 2] }');
		holds(nut, Math.sqrt(3) / 2 * 25 * 2);
		assert.deepStrictEqual([nut.bounds!.min[1], nut.bounds!.max[1]].map(value => Math.round(value * 1e6) / 1e6), [-2.5, 2.5]);
		assert.deepStrictEqual(names(nut), ['nut.end', 'nut.side.1', 'nut.side.2', 'nut.side.3', 'nut.side.4', 'nut.side.5', 'nut.side.6', 'nut.start']);
		const post = part('{ "name": "post", "do": "extrude", "plane": "xy", "at": [0, 0, 0], "profile": { "regular": 3, "radius": 2, "center": [10, 0] }, "span": [0, 1] }');
		holds(post, 3 * Math.sqrt(3) / 4 * 4);
		// Its first side is the lowest and lies along u.
		assert.ok(Math.abs(post.bounds!.min[1] - -1) < 1e-6 && Math.abs(post.bounds!.max[1] - 2) < 1e-6);
	});

	test('a path of lines and arcs is the outline it draws: the D of a shaft with a flat', () => {
		// A circle of radius 3 about the origin, with a flat 2 from its middle: the flat from left to right, then the arc round below it.
		const half = Math.sqrt(9 - 4);
		const shaft = part(`{ "name": "shaft", "do": "extrude", "plane": "xy", "at": [0, 0, 0], "profile": { "path": [[${-half}, 2], [${half}, 2], { "through": [0, -3], "to": [${-half}, 2] }] }, "span": [0, 10] }`);
		const segment = 9 * Math.acos(2 / 3) - 2 * half;
		holds(shaft, (Math.PI * 9 - segment) * 10);
		assert.deepStrictEqual(names(shaft), ['shaft.end', 'shaft.side.1', 'shaft.side.2', 'shaft.start']);
		const kinds = new Map(builder.faceList(shaft).map(face => [face.names[0], face.kind]));
		assert.deepStrictEqual([kinds.get('shaft.side.1'), kinds.get('shaft.side.2')], ['plane', 'cylinder']);
		// A path that does not come back to its beginning is closed by a line: a quarter of a disc.
		holds(part('{ "name": "fan", "do": "extrude", "plane": "xy", "at": [0, 0, 0], "profile": { "path": [[0, 0], [4, 0], { "through": [2.8284271247461903, 2.8284271247461903], "to": [0, 4] }] }, "span": [0, 1] }'), Math.PI * 16 / 4);
		// Three points on one line draw no arc.
		assert.strictEqual(error(part('{ "name": "bad", "do": "extrude", "plane": "xy", "at": [0, 0, 0], "profile": { "path": [[0, 0], [4, 0], { "through": [4, 2], "to": [4, 4] }] }, "span": [0, 1] }')),
			'The profile makes no outline: the three points of an arc lie on one line: [4,0], [4,2], [4,4].');
	});

	test('edges are cut flat a distance back on each face', () => {
		holds(part(BOX, '{ "name": "bevel", "do": "chamfer", "edges": { "between": ["body.+x", "body.+z"] }, "distance": 2 }'), 6000 - 2 * 2 / 2 * 20);
		const all = part(BOX, '{ "name": "bevel", "do": "chamfer", "edges": { "along": "z" }, "distance": 1 }');
		holds(all, 6000 - 4 * 0.5 * 30);
		assert.strictEqual(all.faces.filter(face => face.step === 'bevel').length, 4);
	});

	test('the seam of a round face is not an edge that a choice finds', () => {
		// The post's side meets itself along a line parallel to z; "along z" rounds the four edges of the box alone.
		const rounded = part(BOX, '{ "name": "post", "do": "cylinder", "from": [5, 10, 30], "to": [5, 10, 40], "radius": 2 }',
			'{ "name": "round", "do": "fillet", "edges": { "along": "z" }, "radius": 1 }');
		holds(rounded, 6000 + Math.PI * 4 * 10 - (1 - Math.PI / 4) * 4 * 30);
		assert.strictEqual(error(part('{ "name": "rod", "do": "cylinder", "from": [0, 0, 0], "to": [0, 0, 10], "radius": 5 }',
			'{ "name": "round", "do": "fillet", "edges": { "along": "z" }, "radius": 1 }')), '"along": [0,0,1] finds no edge.');
	});

	test('what cannot be done is said in words', () => {
		const far = '"do": "sphere", "center": [100, 100, 100], "radius": 1';
		assert.strictEqual(error(part(BOX, `{ "name": "ball", "mode": "keep", ${far} }`)), 'The engine could not keep what the solid and the body both hold: the solid and the body share no space.');
		assert.strictEqual(error(part(BOX, '{ "name": "all", "mode": "cut", "do": "box", "from": [-1, -1, -1], "to": [11, 21, 31] }')), 'The engine could not take the solid out of the body: the solid takes the whole body away.');
		assert.match(error(part(BOX, '{ "name": "round", "do": "fillet", "edges": { "along": "z" }, "radius": 8 }')), /^The engine could not round these 4 edges with the radius 8, though it can round each of them alone: a smaller radius builds, so 8 is too large where the edges come near each other \(.+\)\.$/);
		assert.match(error(part(BOX, '{ "name": "hollow", "do": "shell", "wall": 6, "open": ["body.+z"] }')), /^The engine could not hollow the body: .*the wall may be too thick for the body.*\.$/);
		// A body that failed keeps what built, and the kernel goes on working.
		holds(part(BOX), 6000);
	});

	test('a solid that touches nothing of the body makes a body of two pieces, and the world is not right', () => {
		const world = (post: string) => readBaseHalfWorld(`{ "world": 1, "objects": [ { "name": "part", "steps": [ ${BOX}, ${post} ] } ] }`).world!;
		const apart = builder.build(world('{ "name": "post", "do": "cylinder", "from": [5, 10, 31], "to": [5, 10, 40], "radius": 2 }'));
		assert.deepStrictEqual(apart.objects[0].steps.map(step => step.state), ['built', 'built']);
		assert.strictEqual(apart.objects[0].faces.length, 9);
		assert.strictEqual(apart.objects[0].bounds?.pieces, 2);
		assert.strictEqual(apart.ok, false);
		const standing = builder.build(world('{ "name": "post", "do": "cylinder", "from": [5, 10, 29], "to": [5, 10, 40], "radius": 2 }'));
		assert.deepStrictEqual([standing.objects[0].bounds?.pieces, standing.objects[0].bounds?.closed, standing.ok], [1, true, true]);
	});

	test('a face that two steps made together has the names of both, and each of them means it', () => {
		// An arm whose sides lie in the planes of a ring's ends.
		const arm = '{ "name": "arm", "do": "box", "from": [0, -9, -5], "to": [55, 9, 5] }';
		const ring = '{ "name": "ring", "do": "cylinder", "from": [55, -9, 0], "to": [55, 9, 0], "radius": 15.7 }';
		const joined = built(part(arm, ring));
		const shared = joined.faceNames.map(face => face.map(baseHalfWorldFaceNameText)).filter(face => face.length > 1);
		assert.deepStrictEqual(shared.map(face => [...face].sort()).sort(), [['arm.+y', 'ring.to'], ['arm.-y', 'ring.from']]);
		// The first name of a face is the one it had first.
		assert.deepStrictEqual(shared.map(face => face[0]).sort(), ['arm.+y', 'arm.-y']);
		// Either name finds the edges around the one face.
		const rounded = (a: string, b: string) => built(part(arm, ring, `{ "name": "edge", "do": "chamfer", "edges": { "between": ["${a}", "${b}"] }, "distance": 0.5 }`));
		const byRing = builder.measure(rounded('ring.to', 'ring.side'))?.volume;
		const byArm = builder.measure(rounded('arm.+y', 'ring.side'))?.volume;
		assert.ok(byRing !== undefined && byArm !== undefined && Math.abs(byRing - byArm) < 1e-6, `${byRing} and ${byArm}`);
		// A later step keeps both names, and so does the inside of a hollowed body.
		const drilled = built(part(arm, ring, '{ "name": "bore", "do": "cylinder", "mode": "cut", "from": [55, -10, 0], "to": [55, 10, 0], "radius": 11 }'));
		assert.ok(drilled.faceNames.some(face => face.length === 2 && face.some(name => baseHalfWorldFaceNameText(name) === 'ring.to')));
	});

	test('a rounding the kernel refuses names the edges it refuses, and whether a smaller radius would build', () => {
		const boss = '{ "name": "boss", "do": "box", "from": [4, 9, 30], "to": [6, 11, 31] }';
		const refused = error(part(BOX, boss, '{ "name": "round", "do": "fillet", "edges": [{ "along": "z", "of": "body" }, { "along": "z", "of": "boss" }], "radius": 3 }'));
		assert.match(refused, /^The engine could not round 4 of the 8 edges chosen, even alone: the edge between "boss\.[-+][xy]" and "boss\.[-+][xy]" at \[[46], (9|11), 30\.5\]; .+; a smaller radius builds there, so 3 is too large for them \(.+\)\.$/);
		assert.ok(!refused.includes('"body.'), refused);
		const one = error(part(BOX, boss, '{ "name": "round", "do": "fillet", "edges": { "near": [4, 9, 30.5] }, "radius": 3 }'));
		assert.match(one, /^The engine could not round the edge between "boss\.-[xy]" and "boss\.-[xy]" at \[4, 9, 30\.5\]: a smaller radius builds there, so 3 is too large for it \(.+\)\.$/);
	});

	test('a round runs along the arc where a flat face meets a cylinder, whatever the cylinder\'s seam cuts', () => {
		// What the kernel as published refuses, and BaseHalf's patch of it builds (build/basehalf/world-kernel/patches).
		const ring = '{ "name": "ring", "do": "cylinder", "from": [55, -9, 0], "to": [55, 9, 0], "radius": 15.7 }';
		const volume = (...steps: string[]) => builder.measure(built(part(ring, ...steps)))!.volume;
		// A plate through the ring: the half circle on its side gains what a round of radius 2 adds, by Pappus.
		const plate = '{ "name": "rib", "do": "box", "from": [30, -3, -30], "to": [80, 3, 0] }';
		const plain = volume(plate);
		const rounded = volume(plate, '{ "name": "neck", "do": "fillet", "edges": { "between": ["rib.+y", "ring.side"] }, "radius": 2 }');
		// A volume is true to a millionth of itself, which is 0.02 here.
		assert.ok(Math.abs(rounded - plain - 43.543972) < 0.05, `${rounded - plain}`);
		// The one edge nearest a point is the whole arc, though the seam cuts it in pieces.
		const byPoint = volume(plate, '{ "name": "neck", "do": "fillet", "edges": { "near": [55, 3, -15.7] }, "radius": 2 }');
		assert.ok(Math.abs(byPoint - rounded) < 1e-6, `${byPoint} and ${rounded}`);
		// A rib that slants into the ring.
		const rib = '{ "name": "rib", "do": "extrude", "plane": "zx", "at": [0, 0, 0], "profile": { "polygon": [[0, 2], [0, 55], [-14.7, 55], [-44, 4], [-44, 2]] }, "span": [-3, 3] }';
		const slanted = volume(rib, '{ "name": "neck", "do": "fillet", "edges": { "between": ["rib.end", "ring.side"] }, "radius": 2 }') - volume(rib);
		assert.ok(Math.abs(slanted - 19.845950) < 0.05, `${slanted}`);
	});

	test('the list of faces gives a plain surface its numbers: a plane its direction, what is round its axis and radius', () => {
		const listed = (...steps: string[]) => builder.faceList(built(part(...steps)));
		const near = (a: readonly number[], b: readonly number[]) => a.every((value, index) => Math.abs(value - b[index]) < 1e-9);
		const post = listed(BOX, '{ "name": "post", "do": "cylinder", "from": [5, 10, 30], "to": [5, 10, 40], "radius": 2 }');
		const top = post.find(face => face.names[0] === 'body.+z')!;
		assert.ok(top.kind === 'plane' && near(top.normal!, [0, 0, 1]));
		assert.ok(near(post.find(face => face.names[0] === 'body.-x')!.normal!, [-1, 0, 0]));
		const side = post.find(face => face.names[0] === 'post.side')!;
		// The axis passes through the post's middle, along z one way or the other.
		assert.ok(side.kind === 'cylinder' && side.radius === 2 && Math.abs(side.axis!.along[2]) === 1);
		assert.ok(Math.abs(side.axis!.at[0] - 5) < 1e-9 && Math.abs(side.axis!.at[1] - 10) < 1e-9);
		// A hole in the body is a cylinder too, told by the same numbers: the wall between the two is worked out from them.
		const bored = listed(BOX, '{ "name": "bore", "do": "cylinder", "mode": "cut", "from": [5, 10, -1], "to": [5, 10, 31], "radius": 1.5 }');
		assert.strictEqual(bored.find(face => face.names[0] === 'bore.side')!.radius, 1.5);
		const cone = listed('{ "name": "spike", "do": "cone", "from": [0, 0, 0], "to": [0, 0, 10], "radius": [5, 0] }').find(face => face.kind === 'cone')!;
		// Half a millimetre of radius for each millimetre along the axis, growing or shrinking by the way the axis looks.
		assert.ok(Math.abs(Math.abs(cone.grows!) - 0.5) < 1e-9, `${cone.grows}`);
		const ball = listed('{ "name": "ball", "do": "sphere", "center": [1, 2, 3], "radius": 4 }')[0];
		assert.ok(ball.kind === 'sphere' && ball.radius === 4 && near(ball.center!, [1, 2, 3]));
		const ring = listed('{ "name": "ring", "do": "torus", "center": [0, 0, 5], "axis": "z", "radius": 10, "tube": 2 }')[0];
		assert.ok(ring.kind === 'torus' && Math.abs(ring.radius! - 10) < 1e-9 && Math.abs(ring.tube! - 2) < 1e-9 && Math.abs(ring.axis!.along[2]) === 1);
	});

	test('a flat cut on a circle is a cone, and the body it leaves measures the same whichever way it lies', () => {
		// What the kernel as published fitted with a spline that left the body open by a hair, so that its volume changed with its direction.
		const exact = Math.PI * 16 - 2 * (Math.PI * 0.2 - Math.PI * 0.2 / 3 * (1 + 0.8 + 0.64));
		const pin = (from: string, to: string) => part(`{ "name": "rod", "do": "cylinder", "from": ${from}, "to": ${to}, "radius": 1 }`, '{ "name": "ends", "do": "chamfer", "edges": [{ "around": "rod.from" }, { "around": "rod.to" }], "distance": 0.2 }');
		for (const [from, to] of [['[0, 0, -8]', '[0, 0, 8]'], ['[-8, 0, 0]', '[8, 0, 0]'], ['[0, 0, 0]', '[9.237604307, 9.237604307, 9.237604307]']]) {
			const built = pin(from, to);
			const volume = builder.measure(built)!.volume;
			// True to a millionth of itself, which the spline was not by thirty times.
			assert.ok(Math.abs(volume - exact) < exact * 1e-6, `${from}: ${volume - exact}`);
			assert.deepStrictEqual(builder.faceList(built).filter(face => face.names[0] === 'ends').map(face => face.kind), ['cone', 'cone']);
		}
		// The rim of a hole in a plate, cut flat: the ring that is taken away, by its formula.
		const plate = '{ "name": "plate", "do": "box", "from": [0, 0, 0], "to": [20, 20, 6] }';
		const bore = '{ "name": "bore", "do": "hole", "from": [10, 10, 6], "to": [10, 10, 0], "radius": 3, "through": true }';
		const plain = builder.measure(built(part(plate, bore)))!.volume;
		const eased = builder.measure(built(part(plate, bore, '{ "name": "lead", "do": "chamfer", "edges": { "between": ["bore.side", "plate.+z"] }, "distance": 1 }')))!.volume;
		// A ring of a triangle 1 by 1 turned about the hole's axis, its middle a third of the way out.
		assert.ok(Math.abs(plain - eased - 2 * Math.PI * (3 + 1 / 3) * 0.5) < 1e-3, `${plain - eased}`);
	});

	test('objects that come near each other are listed with the distance between them', () => {
		const world = (gap: number) => readBaseHalfWorld(`{ "world": 1, "objects": [
			{ "name": "left", "steps": [ { "name": "body", "do": "box", "from": [0, 0, 0], "to": [10, 10, 10] } ] },
			{ "name": "right", "steps": [ { "name": "body", "do": "box", "from": [${10 + gap}, 0, 0], "to": [20, 10, 10] } ] },
			{ "name": "far", "steps": [ { "name": "body", "do": "sphere", "center": [50, 5, 5], "radius": 2 } ] } ] }`).world!;
		const apart = builder.build(world(0.2));
		const near = builder.near(apart, 0.3);
		assert.deepStrictEqual(near.map(pair => [pair.a, pair.b]), [['left', 'right']]);
		assert.ok(Math.abs(near[0].distance - 0.2) < 1e-6, `${near[0].distance}`);
		assert.deepStrictEqual(builder.near(apart, 0.1), []);
		assert.strictEqual(apart.ok, true);
		// Objects that touch are 0 apart, and objects that share space are not in this list.
		assert.deepStrictEqual(builder.near(builder.build(world(0)), 0.3).map(pair => [pair.a, pair.b, pair.distance]), [['left', 'right', 0]]);
		assert.deepStrictEqual(builder.near(builder.build(world(-1)), 0.3), []);
		// A ball in a hollow is as far from it as the least gap between the two.
		const inside = builder.build(readBaseHalfWorld(`{ "world": 1, "objects": [
			{ "name": "cup", "steps": [ { "name": "body", "do": "box", "from": [0, 0, 0], "to": [10, 10, 10] }, { "name": "hollow", "do": "shell", "wall": 1, "open": ["body.+z"] } ] },
			{ "name": "ball", "steps": [ { "name": "body", "do": "sphere", "center": [5, 5, 4.5], "radius": 3 } ] } ] }`).world!);
		const held = builder.near(inside, 2);
		assert.deepStrictEqual(held.map(pair => [pair.a, pair.b]), [['cup', 'ball']]);
		assert.ok(Math.abs(held[0].distance - 0.5) < 1e-3, `${held[0].distance}`);
	});

	test('a body is cut open at a plane, and the faces the cut left are told from the others', () => {
		const cup = built(part(BOX, '{ "name": "hollow", "do": "shell", "wall": 1, "open": ["body.+z"] }'));
		const open = builder.sectionMesh(cup, 1, 10, -1)!;
		// The cut at y = 10 leaves the wall's section: 10 by 30 less the hollow's 8 by 29.
		let area = 0;
		const corner = (index: number) => [0, 1, 2].map(axis => open.mesh.positions[index * 3 + axis]);
		for (const triangle of open.cut) {
			const [a, b, c] = [0, 1, 2].map(at => corner(open.mesh.triangles[triangle * 3 + at]));
			assert.ok([a, b, c].every(point => Math.abs(point[1] - 10) < 1e-4));
			area += Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2])) / 2;
		}
		assert.ok(Math.abs(area - 68) < 1e-3, `${area}`);
		// Nothing of the body is left before the plane.
		assert.ok(open.mesh.positions.every((value, index) => index % 3 !== 1 || value >= 10 - 1e-4));
		// A plane that misses the body leaves it whole, or takes it away.
		assert.strictEqual(builder.sectionMesh(cup, 1, -5, -1)?.cut.length, 0);
		assert.strictEqual(builder.sectionMesh(cup, 1, 25, -1), undefined);
	});
});
