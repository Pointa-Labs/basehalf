/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import * as assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { baseHalfWorldEditable } from '../../../../../platform/basehalfWorlds/common/basehalfWorldEdits.js';
import { enclosureWorld } from '../../../../../platform/basehalfWorlds/test/common/basehalfWorldTestWorlds.js';
import { baseHalfWorldNumbers, baseHalfWorldStepNameOfFace, IBaseHalfWorldNumbersSection } from '../../common/basehalfWorldNumbers.js';

suite('BaseHalf: what the panel of numbers of the world view shows', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const enclosure = baseHalfWorldEditable(enclosureWorld())!;
	const device = baseHalfWorldEditable(`{
	"world": 1,
	"objects": [
		{ "name": "shell", "file": "enclosure.world.json" },
		{ "name": "lid", "file": "parts/lid.world.json", "at": [0, 0, "0.2"] }
	]
}`)!;
	const lid = baseHalfWorldEditable(`{
	"world": 1,
	"parameters": { "lip": 1.5 },
	"objects": [
		{ "name": "knob", "steps": [{ "name": "ball", "do": "sphere", "center": [0, 0, 40], "radius": 4 }] },
		{ "name": "lid", "steps": [
			{ "name": "plate", "do": "box", "from": [-50, -35, 30], "to": [50, 35, 32] },
			{ "name": "lip", "do": "extrude", "plane": "xy", "at": [0, 0, 28], "profile": { "rect": [96, "66 + lip"], "round": 6 }, "span": [0, 2] }
		] }
	]
}`)!;
	const point = [0, 0, 0] as const;
	/** A section as lines: its heading, and each row with the texts of its fields. */
	const lines = (section: IBaseHalfWorldNumbersSection) => [
		[section.from, section.heading, section.detail].filter(part => part !== undefined).join(' | '),
		...section.rows.map(row => `${row.name}: ${row.fields.map(field => field.text).join(' ')}`)
	];

	test('the step of a face is the step of its copies', () => {
		assert.deepStrictEqual(['post.side', 'post#2.side', 'hollow.inside.body.-z', 'corners', 'vent#4'].map(baseHalfWorldStepNameOfFace), ['post', 'post', 'hollow', 'corners', 'vent']);
	});

	test('with nothing selected the panel shows the parameters of the world, as the file writes them', () => {
		const sections = baseHalfWorldNumbers(enclosure, undefined);
		assert.deepStrictEqual(sections.map(lines), [['Parameters', 'wall: 2', 'length: 100', 'post_x: length/2 - 10']]);
		assert.deepStrictEqual(sections[0].rows[2].fields[0], { place: 'parameters.post_x', text: 'length/2 - 10', expression: true, file: 'world', label: 'post_x', change: 'Change post_x' });
		assert.strictEqual(sections[0].axes, false);
		// A world without parameters has no such section, and a file that cannot be read nothing at all.
		assert.deepStrictEqual(baseHalfWorldNumbers(device, undefined), []);
		assert.deepStrictEqual(baseHalfWorldNumbers(undefined, { object: 'shell' }), []);
	});

	test('a selected object adds where it stands: three numbers each of at and rotate', () => {
		const sections = baseHalfWorldNumbers(enclosure, { object: 'shell' });
		assert.deepStrictEqual(sections.map(lines), [
			['Parameters', 'wall: 2', 'length: 100', 'post_x: length/2 - 10'],
			['shell', 'at: 0 0 0', 'rotate: 0 0 0']
		]);
		assert.strictEqual(sections[1].axes, true);
		assert.deepStrictEqual(sections[1].rows[0].fields.map(field => [field.place, field.label, field.change, field.file]), [
			['objects[0].at[0]', 'shell at x', 'Move shell', 'world'],
			['objects[0].at[1]', 'shell at y', 'Move shell', 'world'],
			['objects[0].at[2]', 'shell at z', 'Move shell', 'world']
		]);
		assert.deepStrictEqual(sections[1].rows[1].fields.map(field => [field.label, field.change]), [['shell rotate x', 'Turn shell'], ['shell rotate y', 'Turn shell'], ['shell rotate z', 'Turn shell']]);
		// An object the file does not have shows nothing of its own.
		assert.deepStrictEqual(baseHalfWorldNumbers(enclosure, { object: 'lid' }).map(section => section.id), ['parameters']);
	});

	test('a selected face adds the step that made it, with every number of the step', () => {
		const sections = baseHalfWorldNumbers(enclosure, { object: 'shell', face: { name: 'post#3.side', point } });
		assert.deepStrictEqual(sections.map(section => section.id), ['parameters', 'object:shell', 'step:shell:post']);
		assert.deepStrictEqual(lines(sections[2]), [
			'post | cylinder',
			'from: post_x 25 wall', 'to: post_x 25 22', 'radius: 3.5',
			'copy 2: 0 -50 0', 'copy 3: -2 * post_x 0 0', 'copy 4: -2 * post_x -50 0'
		]);
		const radius = sections[2].rows[2].fields[0];
		assert.deepStrictEqual(radius, { place: 'objects[0].steps[4].radius', text: '3.5', expression: false, file: 'world', label: 'post radius', change: 'Change radius of post' });
		assert.deepStrictEqual(sections[2].rows[0].fields.map(field => field.label), ['post from 1', 'post from 2', 'post from 3']);
		assert.deepStrictEqual(lines(baseHalfWorldNumbers(enclosure, { object: 'shell', face: { name: 'usb.side.2', point } })[2]), ['usb | extrude', 'at: length/2 - 6 0 12', 'slot: 9 3.4', 'span: 0 12']);
		// A face whose step the file no longer has shows the object alone.
		assert.deepStrictEqual(baseHalfWorldNumbers(enclosure, { object: 'shell', face: { name: 'lug.side', point } }).map(section => section.id), ['parameters', 'object:shell']);
	});

	test('a face of an object taken from another file shows its place in the world\'s file and its step in the part\'s file', () => {
		const selection = { object: 'lid', face: { name: 'lip.side.2', point } };
		const sections = baseHalfWorldNumbers(device, selection, { editable: lid, object: 'lid', path: 'parts/lid.world.json' });
		assert.deepStrictEqual(sections.map(lines), [
			['lid', 'at: 0 0 0.2', 'rotate: 0 0 0'],
			['parts/lid.world.json | lip | extrude', 'at: 0 0 28', 'rect: 96 66 + lip', 'round: 6', 'span: 0 2']
		]);
		// Where it stands is a number of the world's file, and its step one of the part's.
		assert.deepStrictEqual(sections[0].rows[0].fields.map(field => [field.file, field.place]), [['world', 'objects[1].at[0]'], ['world', 'objects[1].at[1]'], ['world', 'objects[1].at[2]']]);
		assert.deepStrictEqual(sections[0].rows[0].fields[2].expression, true);
		assert.deepStrictEqual(sections[1].rows[1].fields.map(field => [field.file, field.place, field.expression]), [['part', 'objects[1].steps[1].profile.rect[0]', false], ['part', 'objects[1].steps[1].profile.rect[1]', true]]);
		assert.strictEqual(sections[1].rows[1].fields[0].change, 'Change rect of lip');
		// The object alone, and a part that cannot be read, show where the object stands and no step.
		assert.deepStrictEqual(baseHalfWorldNumbers(device, { object: 'lid' }, { editable: lid, object: 'lid', path: 'parts/lid.world.json' }).map(section => section.id), ['object:lid']);
		assert.deepStrictEqual(baseHalfWorldNumbers(device, selection, { editable: undefined, object: 'lid', path: 'parts/lid.world.json' }).map(section => section.id), ['object:lid']);
		assert.deepStrictEqual(baseHalfWorldNumbers(device, selection).map(section => section.id), ['object:lid']);
	});
});
