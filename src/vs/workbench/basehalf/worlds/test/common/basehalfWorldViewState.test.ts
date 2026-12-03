/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import * as assert from 'assert';
import { URI } from '../../../../../base/common/uri.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { baseHalfAgentSelectionFor, serializeBaseHalfAgentSelection } from '../../../agentArea/common/basehalfAgentSelection.js';
import {
	baseHalfWorldFileErrorLine,
	baseHalfWorldFileOfObject,
	baseHalfWorldProblems,
	baseHalfWorldSelectedFaces,
	baseHalfWorldSelectedObjects,
	baseHalfWorldSelectionAt,
	baseHalfWorldSelectionForAgents,
	baseHalfWorldSelectionLabel,
	baseHalfWorldSharedVolumeText,
	baseHalfWorldStepOfFace,
	IBaseHalfWorldSelection,
	IBaseHalfWorldViewObject,
	keepBaseHalfWorldSelection,
	toggleBaseHalfWorldSelection
} from '../../common/basehalfWorldViewState.js';

suite('BaseHalf: what the world view holds of a built world', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const built = (name: string, state: 'built' | 'failed' | 'not tried' = 'built', error?: string) => ({ name, state, ...(error ? { error } : {}) });
	const shell: IBaseHalfWorldViewObject = {
		name: 'shell',
		faces: ['body.-x', 'hollow.inside.body.-z', 'post.side', 'post#2.side', 'hollow.inside.body.-z', 'corners'],
		steps: [built('body'), built('corners'), built('hollow'), built('post')],
		closed: true
	};
	const lid: IBaseHalfWorldViewObject = { name: 'lid', faces: ['plate.+z'], steps: [built('plate')], closed: true };
	const objects = [shell, lid];

	test('the step of a face is its name before the first dot, with the number of a copy kept', () => {
		assert.deepStrictEqual(
			['hollow.inside.body.-z', 'post#2.side', 'corners', 'usb.side.2', 'post#12'].map(baseHalfWorldStepOfFace),
			['hollow', 'post#2', 'corners', 'usb', 'post#12']
		);
	});

	test('a click on a face selects the face and its object, and agents see the object, the step, the face, and the point', () => {
		const selection = baseHalfWorldSelectionAt(objects, { body: 0, face: 1, point: [12.34567, -3.25, 2.0000004] });
		assert.deepStrictEqual(selection, { object: 'shell', face: { name: 'hollow.inside.body.-z', point: [12.34567, -3.25, 2.0000004] } });
		const input = {
			workspaceFolder: URI.file('/work/device'), workspaceFolderName: 'device', folderPath: '.', cards: [],
			detail: { path: 'enclosure.world.json', isFolder: false }
		};
		const recorded = baseHalfAgentSelectionFor({ ...input, world: baseHalfWorldSelectionForAgents('enclosure.world.json', selection, objects) });
		// The point is rounded to a thousandth of a millimetre.
		assert.deepStrictEqual(recorded, { selected: 'world', path: 'enclosure.world.json', object: 'shell', step: 'hollow', face: 'hollow.inside.body.-z', point: [12.346, -3.25, 2] });
		assert.strictEqual(serializeBaseHalfAgentSelection(recorded), [
			'# What the user selected last in BaseHalf. BaseHalf rewrites this file; see the basehalf skill.',
			'selected: "world"',
			'path: "enclosure.world.json"',
			'object: "shell"',
			'step: "hollow"',
			'face: "hollow.inside.body.-z"',
			'point: [12.346, -3.25, 2]',
			''
		].join('\n'));
	});

	test('a face of a copy is recorded with the copy\'s number in its step', () => {
		const selection = baseHalfWorldSelectionAt(objects, { body: 0, face: 3, point: [-40, 25, 10] });
		assert.deepStrictEqual(baseHalfWorldSelectionForAgents('a.world.json', selection, objects).world, { object: 'shell', step: 'post#2', face: 'post#2.side', point: [-40, 25, 10] });
	});

	test('nothing selected is the world, and a selected object is recorded by its name alone', () => {
		assert.deepStrictEqual(baseHalfWorldSelectionForAgents('a.world.json', undefined, objects), { path: 'a.world.json', world: {} });
		assert.deepStrictEqual(baseHalfWorldSelectionForAgents('a.world.json', { object: 'lid' }, objects), { path: 'a.world.json', world: { object: 'lid' } });
		assert.strictEqual(baseHalfWorldSelectionAt(objects, { body: 7, face: 0, point: [0, 0, 0] }), undefined);
	});

	test('a face of an object taken from another file is recorded with the file its steps are in, after the object', () => {
		// The lid of the device is the object of its own file, in a folder beside the world.
		const part: IBaseHalfWorldViewObject = { ...lid, file: 'parts/lid.world.json' };
		const world = [shell, part];
		const selection = baseHalfWorldSelectionAt(world, { body: 1, face: 0, point: [0, 0, 32.2] });
		const told = baseHalfWorldSelectionForAgents('device.world.json', selection, world);
		assert.deepStrictEqual(told, { path: 'device.world.json', world: { object: 'lid', file: 'parts/lid.world.json', step: 'plate', face: 'plate.+z', point: [0, 0, 32.2] } });
		const input = { workspaceFolder: URI.file('/work/device'), workspaceFolderName: 'device', folderPath: '.', cards: [], detail: { path: 'device.world.json', isFolder: false } };
		assert.strictEqual(serializeBaseHalfAgentSelection(baseHalfAgentSelectionFor({ ...input, world: told })), [
			'# What the user selected last in BaseHalf. BaseHalf rewrites this file; see the basehalf skill.',
			'selected: "world"',
			'path: "device.world.json"',
			'object: "lid"',
			'file: "parts/lid.world.json"',
			'step: "plate"',
			'face: "plate.+z"',
			'point: [0, 0, 32.2]',
			''
		].join('\n'));
		// The object alone, as a line of what is not right selects it, is told with its file too.
		assert.deepStrictEqual(baseHalfWorldSelectionForAgents('device.world.json', { object: 'lid' }, world).world, { object: 'lid', file: 'parts/lid.world.json' });
		// An object with steps of its own has no file, and neither has one the world does not have.
		assert.deepStrictEqual([baseHalfWorldFileOfObject('lid', world), baseHalfWorldFileOfObject('shell', world), baseHalfWorldFileOfObject('gone', world)], ['parts/lid.world.json', undefined, undefined]);
		assert.deepStrictEqual(baseHalfWorldSelectionForAgents('device.world.json', { object: 'shell' }, world).world, { object: 'shell' });
	});

	test('a selection tints every face of its name, and a selected object none', () => {
		const face = { object: 'shell', face: { name: 'hollow.inside.body.-z', point: [0, 0, 2] as const } };
		assert.deepStrictEqual(baseHalfWorldSelectedFaces(face, objects), [{ body: 0, faces: [1, 4] }]);
		assert.deepStrictEqual(baseHalfWorldSelectedFaces({ object: 'lid' }, objects), [{ body: 1, faces: undefined }]);
		assert.deepStrictEqual(baseHalfWorldSelectedFaces(undefined, objects), []);
		assert.deepStrictEqual(baseHalfWorldSelectedFaces({ object: 'gone' }, objects), []);
		// Of several objects each body is marked, and none is tinted.
		assert.deepStrictEqual(baseHalfWorldSelectedFaces({ object: 'lid', more: ['shell', 'gone'] }, objects), [{ body: 1, faces: undefined }, { body: 0, faces: undefined }]);
	});

	test('a click with Shift held adds an object to the selection and takes it out again, and leaves no face in it', () => {
		const face = { object: 'shell', face: { name: 'corners', point: [0, 0, 0] as const } };
		const one = toggleBaseHalfWorldSelection(undefined, 'shell');
		const two = toggleBaseHalfWorldSelection(face, 'lid');
		const three = toggleBaseHalfWorldSelection(two, 'knob');
		assert.deepStrictEqual([one, two, three], [{ object: 'shell' }, { object: 'shell', more: ['lid'] }, { object: 'shell', more: ['lid', 'knob'] }]);
		// The first of them goes out as any other does, and with the last one nothing is selected.
		assert.deepStrictEqual(toggleBaseHalfWorldSelection(three, 'shell'), { object: 'lid', more: ['knob'] });
		assert.deepStrictEqual(toggleBaseHalfWorldSelection(two, 'lid'), { object: 'shell' });
		assert.strictEqual(toggleBaseHalfWorldSelection(one, 'shell'), undefined);
		// A face goes out with its object.
		assert.strictEqual(toggleBaseHalfWorldSelection(face, 'shell'), undefined);
		assert.deepStrictEqual([undefined, face, three].map(baseHalfWorldSelectedObjects), [[], ['shell'], ['shell', 'lid', 'knob']]);
		assert.deepStrictEqual([one, face, three].map(selection => baseHalfWorldSelectionLabel(selection!)), ['shell', 'shell: corners', '3 objects']);
	});

	test('several selected objects are recorded as a list in the order they were selected, each with the file its steps are in', () => {
		const part: IBaseHalfWorldViewObject = { ...lid, file: 'parts/lid.world.json' };
		const told = baseHalfWorldSelectionForAgents('device.world.json', { object: 'lid', more: ['shell'] }, [shell, part]);
		assert.deepStrictEqual(told, { path: 'device.world.json', world: { objects: [{ object: 'lid', file: 'parts/lid.world.json' }, { object: 'shell' }] } });
	});

	test('of several selected objects those a build still has stay selected', () => {
		const several: IBaseHalfWorldSelection = { object: 'shell', more: ['lid', 'knob'] };
		const knob: IBaseHalfWorldViewObject = { ...lid, name: 'knob' };
		assert.strictEqual(keepBaseHalfWorldSelection(several, [shell, lid, knob]), several);
		assert.deepStrictEqual(keepBaseHalfWorldSelection(several, [lid, knob]), { object: 'lid', more: ['knob'] });
		assert.deepStrictEqual(keepBaseHalfWorldSelection(several, [knob]), { object: 'knob' });
		assert.strictEqual(keepBaseHalfWorldSelection(several, []), undefined);
	});

	test('a selected face stays selected through a build while a face of its name is left on its object', () => {
		const selection = { object: 'shell', face: { name: 'hollow.inside.body.-z', point: [0, 0, 2] as const } };
		// The faces have other places after the build, and the name is still there.
		const rebuilt: IBaseHalfWorldViewObject = { ...shell, faces: ['corners', 'post.side', 'hollow.inside.body.-z'] };
		assert.strictEqual(keepBaseHalfWorldSelection(selection, [lid, rebuilt]), selection);
		assert.deepStrictEqual(baseHalfWorldSelectedFaces(selection, [lid, rebuilt]), [{ body: 1, faces: [2] }]);
		// The name is gone from the object, though another object has a face of that name.
		const without: IBaseHalfWorldViewObject = { ...shell, faces: ['corners', 'post.side'] };
		assert.strictEqual(keepBaseHalfWorldSelection(selection, [without, { ...lid, faces: ['hollow.inside.body.-z'] }]), undefined);
		// The object is gone.
		assert.strictEqual(keepBaseHalfWorldSelection(selection, [lid]), undefined);
		// A selected object stays while the world has it.
		assert.deepStrictEqual(keepBaseHalfWorldSelection({ object: 'lid' }, [lid]), { object: 'lid' });
		assert.strictEqual(keepBaseHalfWorldSelection({ object: 'lid' }, [shell]), undefined);
		assert.strictEqual(keepBaseHalfWorldSelection(undefined, objects), undefined);
	});

	test('each step that failed is one line, and a body that is not closed another', () => {
		const failed: IBaseHalfWorldViewObject = {
			name: 'shell', faces: [], closed: true,
			steps: [built('body'), built('feet', 'failed', 'the radius 40 is larger than the edge allows'), built('vents', 'not tried')]
		};
		const open: IBaseHalfWorldViewObject = { name: 'lid', faces: [], steps: [built('plate')], closed: false };
		const none: IBaseHalfWorldViewObject = { name: 'knob', faces: [], steps: [built('stem', 'failed', 'no face `body.+z` is left')], closed: undefined };
		assert.deepStrictEqual(baseHalfWorldProblems([shell, failed, open, none]).map(problem => [problem.object, problem.text]), [
			['shell', 'shell: feet: the radius 40 is larger than the edge allows'],
			['lid', 'lid: The body is not one closed solid.'],
			['knob', 'knob: stem: no face `body.+z` is left']
		]);
		assert.deepStrictEqual(baseHalfWorldProblems(objects), []);
	});

	test('a body that is closed and in several pieces is one line that says how many', () => {
		// A step left a post that touches nothing of the rest: the body is closed, and it is not one solid.
		const pieced: IBaseHalfWorldViewObject = { name: 'lid', faces: [], steps: [built('plate'), built('post')], closed: true, pieces: 4 };
		const whole: IBaseHalfWorldViewObject = { name: 'shell', faces: [], steps: [built('body')], closed: true, pieces: 1 };
		// A body that is not closed says so, however many pieces it is in.
		const open: IBaseHalfWorldViewObject = { name: 'skin', faces: [], steps: [built('sheet')], closed: false, pieces: 2 };
		assert.deepStrictEqual(baseHalfWorldProblems([pieced, whole, open]).map(problem => [problem.object, problem.text]), [
			['lid', 'lid: The body is in 4 pieces that do not touch.'],
			['skin', 'skin: The body is not one closed solid.']
		]);
	});

	test('an object that could not be taken from its file is one line with the error\'s words', () => {
		const missing: IBaseHalfWorldViewObject = { name: 'lid', faces: [], steps: [], closed: undefined, error: 'The file lid.world.json is not there or cannot be read.' };
		// A part whose own file has a step that failed is listed by that step, as an object of the world is.
		const part: IBaseHalfWorldViewObject = { name: 'foot', faces: [], closed: true, file: 'parts/foot.world.json', steps: [built('pad'), built('round', 'failed', 'the radius 9 is too large')] };
		assert.deepStrictEqual(baseHalfWorldProblems([shell, missing, part]).map(problem => [problem.object, problem.text]), [
			['lid', 'lid: The file lid.world.json is not there or cannot be read.'],
			['foot', 'foot: round: the radius 9 is too large']
		]);
	});

	test('each pair of objects that share space is one line after the others, which selects the first of the pair', () => {
		const open: IBaseHalfWorldViewObject = { name: 'knob', faces: [], steps: [built('stem')], closed: false };
		const pairs = [{ a: 'shell', b: 'lid', volume: 85.3492 }, { a: 'lid', b: 'knob', volume: 200.00004 }];
		assert.deepStrictEqual(baseHalfWorldProblems([shell, lid, open], pairs).map(problem => [problem.object, problem.text]), [
			['knob', 'knob: The body is not one closed solid.'],
			['shell', 'shell and lid share 85.3 cubic mm'],
			['lid', 'lid and knob share 200 cubic mm']
		]);
		// Three figures that count, whatever the size.
		assert.deepStrictEqual([85.3492, 200.00004, 12345.6, 0.0012349, 1.5, 0.000002].map(baseHalfWorldSharedVolumeText), ['85.3', '200', '12300', '0.00123', '1.5', '0.000002']);
		// A pair whose volume the kernel could not measure shares space all the same (D172).
		assert.deepStrictEqual(baseHalfWorldProblems([shell, lid], [{ a: 'shell', b: 'lid', volume: NaN }]).map(problem => [problem.object, problem.text]), [['shell', 'shell and lid share space']]);
	});

	test('an error of the file reads with its place and its line', () => {
		assert.deepStrictEqual([
			baseHalfWorldFileErrorLine({ path: 'objects[0].steps[3].radius', line: 12, message: 'The expression names no parameter: `wal`.' }),
			baseHalfWorldFileErrorLine({ path: '', line: 4, message: 'The file is not JSON.' })
		], [
			{ place: 'objects[0].steps[3].radius, line 12', message: 'The expression names no parameter: `wal`.' },
			{ place: 'line 4', message: 'The file is not JSON.' }
		]);
	});
});
