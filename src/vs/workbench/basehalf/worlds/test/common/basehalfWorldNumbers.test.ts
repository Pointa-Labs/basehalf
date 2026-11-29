/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import * as assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { baseHalfWorldEditable } from '../../../../../platform/basehalfWorlds/common/basehalfWorldEdits.js';
import { readBaseHalfWorld } from '../../../../../platform/basehalfWorlds/common/basehalfWorldReader.js';
import { IBaseHalfWorldSharedFiles } from '../../../../../platform/basehalfWorlds/common/basehalfWorldShared.js';
import { enclosureWorld } from '../../../../../platform/basehalfWorlds/test/common/basehalfWorldTestWorlds.js';
import { baseHalfWorldNamesIn, baseHalfWorldNumbers, baseHalfWorldSharedNumbers, baseHalfWorldStepNameOfFace, IBaseHalfWorldNumbersSection } from '../../common/basehalfWorldNumbers.js';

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

	test('a parameter with a range is the row of its value, and a joint of the world\'s own file has its slider under the row (D181)', () => {
		const hinged = baseHalfWorldEditable('{ "world": 1, "parameters": { "open": { "value": 0, "range": [0, 120] }, "wall": 2 }, "objects": [] }')!;
		const sections = baseHalfWorldNumbers(hinged, undefined, undefined, [], new Set(['open']));
		assert.deepStrictEqual(sections.map(lines), [['Parameters', 'open: 0', 'wall: 2']]);
		assert.deepStrictEqual(sections[0].rows.map(row => [row.name, row.joint, row.fields[0].place, row.fields[0].change]), [['open', 'open', 'parameters.open.value', 'Change open'], ['wall', undefined, 'parameters.wall', 'Change wall']]);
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

	test('the parameters a world takes from shared files stand before its own, those of one file together under that file, and each field knows its file', () => {
		// The product takes its sizes from a file of sizes, which takes the wall from a file of units, and from the board file.
		const files: Record<string, string> = {
			'../common/units.world.json': '{ "world": 1, "parameters": { "wall": 2.0 }, "objects": [] }',
			'sizes.world.json': '{ "world": 1, "shared": ["../common/units.world.json"],\n\t"parameters": { "board_w": 65, "inner": "board_w - 2 * wall" }, "objects": [] }',
			'main.board.json': '{ "board": 1, "parameters": { "pitch": 2.54 }, "outline": { "rect": [65, 30] } }',
			// A shared file that gives no parameter has no section.
			'empty.world.json': '{ "world": 1, "objects": [] }'
		};
		const text = `{ "world": 1, "shared": ["sizes.world.json", "main.board.json", "empty.world.json"], "parameters": { "gap": 0.3 },
	"objects": [ { "name": "tray", "steps": [ { "name": "floor", "do": "box", "from": [0, 0, 0], "to": ["inner + gap", 30, "wall"] } ] } ] }`;
		const shared: IBaseHalfWorldSharedFiles = { path: 'product.world.json', texts: new Map(Object.entries(files)) };
		const world = readBaseHalfWorld(text, { shared }).world!;
		const numbers = baseHalfWorldSharedNumbers(world.sharedParameters, shared, file => `device/${file}`.replace('device/../', ''));
		assert.deepStrictEqual(numbers.map(file => [file.file, file.path, file.parameters.map(row => row.name)]), [
			// In the order the world has the parameters: the file a shared file shares comes before it.
			['../common/units.world.json', 'common/units.world.json', ['wall']],
			['sizes.world.json', 'device/sizes.world.json', ['board_w', 'inner']],
			['main.board.json', 'device/main.board.json', ['pitch']]
		]);

		const sections = baseHalfWorldNumbers(baseHalfWorldEditable(text), undefined, undefined, numbers);
		assert.deepStrictEqual(sections.map(lines), [
			['common/units.world.json | Parameters', 'wall: 2.0'],
			['device/sizes.world.json | Parameters', 'board_w: 65', 'inner: board_w - 2 * wall'],
			['device/main.board.json | Parameters', 'pitch: 2.54'],
			['Parameters', 'gap: 0.3']
		]);
		assert.deepStrictEqual(sections.map(section => section.id), ['shared:../common/units.world.json', 'shared:sizes.world.json', 'shared:main.board.json', 'parameters']);
		// A shared parameter is a number of the file it is written in: the field says which, and its change is named as a parameter's.
		assert.deepStrictEqual(sections[1].rows[1].fields[0], { place: 'parameters.inner', text: 'board_w - 2 * wall', expression: true, file: 'shared', sharedFile: 'sizes.world.json', label: 'device/sizes.world.json inner', change: 'Change inner' });
		assert.deepStrictEqual(sections[0].rows[0].fields[0], { place: 'parameters.wall', text: '2.0', expression: false, file: 'shared', sharedFile: '../common/units.world.json', label: 'common/units.world.json wall', change: 'Change wall' });
		assert.deepStrictEqual(sections[3].rows[0].fields[0], { place: 'parameters.gap', text: '0.3', expression: false, file: 'world', label: 'gap', change: 'Change gap' });
		// With a selection the shared parameters stay at the top.
		assert.deepStrictEqual(baseHalfWorldNumbers(baseHalfWorldEditable(text), { object: 'tray' }, undefined, numbers).map(section => section.id).slice(2), ['shared:main.board.json', 'parameters', 'object:tray']);

		// Of the shared parameters the panel has those the world's own text names: here "inner" and "wall", and not the board's width or its pitch.
		const named = baseHalfWorldNamesIn(text);
		assert.deepStrictEqual([['inner', 'gap', 'wall', 'board_w', 'sizes'].map(name => named.has(name)), baseHalfWorldSharedNumbers(world.sharedParameters, shared, file => file, named).map(file => [file.file, file.parameters.map(row => row.name)])],
			[[true, true, true, false, false], [['../common/units.world.json', ['wall']], ['sizes.world.json', ['inner']]]]);

		// A world that shares nothing, and one whose shared files were not read, shows none.
		assert.deepStrictEqual([baseHalfWorldSharedNumbers(undefined, shared, file => file), baseHalfWorldSharedNumbers(world.sharedParameters, undefined, file => file)], [[], []]);
		// A shared file whose text is gone shows no section, and the others stay.
		const without: IBaseHalfWorldSharedFiles = { path: shared.path, texts: new Map([...shared.texts].filter(([file]) => file !== 'main.board.json')) };
		assert.deepStrictEqual(baseHalfWorldSharedNumbers(world.sharedParameters, without, file => file).map(file => file.file), ['../common/units.world.json', 'sizes.world.json']);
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
