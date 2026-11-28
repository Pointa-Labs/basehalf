/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import * as assert from 'assert';
import { URI } from '../../../../../base/common/uri.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { baseHalfItemIcon, isBaseHalfMediaResource } from '../../../workspace/common/basehalfItems.js';
import { baseHalfWorldFaceLabel, baseHalfWorldMarkText, baseHalfWorldProblemText } from '../../common/basehalfWorldCardText.js';
import { isBaseHalfWorldResource } from '../../common/basehalfWorlds.js';

suite('BaseHalfWorldCardText', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	test('a world file is one by the end of its name, has a glyph of its own in captions, and is no media file', () => {
		const names = ['enclosure.world.json', 'Enclosure.WORLD.JSON', 'world.json', 'enclosure.json', '.world.json', 'enclosure.world.json.bak', 'enclosure.world.md'];
		assert.deepStrictEqual(names.map(name => [isBaseHalfWorldResource(URI.file(`/workspace/${name}`)), baseHalfItemIcon(name, false), isBaseHalfMediaResource(URI.file(`/workspace/${name}`))]), [
			[true, 'world', false],
			[true, 'world', false],
			[false, 'code', false],
			[false, 'code', false],
			[false, 'code', false],
			[false, 'generic', false],
			[false, 'text', false]
		]);
		// A folder of that name is a folder.
		assert.strictEqual(baseHalfItemIcon('enclosure.world.json', true), 'folder');
	});

	test('the grey face names the kind until the first picture is there', () => {
		assert.strictEqual(baseHalfWorldFaceLabel(), 'World');
	});

	test('a world without a picture says why in words, with the place and the line of an error of the file', () => {
		assert.deepStrictEqual([
			baseHalfWorldProblemText({ kind: 'file', message: '"radius" is a number.', path: 'objects[0].steps[3].radius', line: 12 }),
			baseHalfWorldProblemText({ kind: 'file', message: 'The file is not JSON.', line: 1 }),
			baseHalfWorldProblemText({ kind: 'nothingBuilt', message: 'The radius is too large.', path: 'objects[0].steps[0]', line: 5 }),
			baseHalfWorldProblemText({ kind: 'nothingBuilt', message: 'No body was built.' }),
			baseHalfWorldProblemText({ kind: 'noObjects', message: '' }),
			baseHalfWorldProblemText({ kind: 'engine', message: 'The engine did not start: It did not start in time.' }),
			baseHalfWorldProblemText({ kind: 'unreadable', message: 'The file is too large.' })
		], [
			{ words: '"radius" is a number.', place: 'objects[0].steps[3].radius, line 12' },
			{ words: 'The file is not JSON.', place: 'Line 1' },
			{ words: 'The radius is too large.', place: 'objects[0].steps[0], line 5' },
			{ words: 'No body was built.' },
			{ words: 'No objects' },
			{ words: 'The engine could not build this world', place: 'The engine did not start: It did not start in time.' },
			{ words: 'The file could not be read', place: 'The file is too large.' }
		]);
	});

	test('the mark of a world says how many steps failed and how many bodies are not closed, and a world that built has none', () => {
		assert.deepStrictEqual([
			baseHalfWorldMarkText({ ok: true, failedSteps: 0, openBodies: 0 }),
			baseHalfWorldMarkText({ ok: false, failedSteps: 1, openBodies: 0 }),
			baseHalfWorldMarkText({ ok: false, failedSteps: 3, openBodies: 0 }),
			baseHalfWorldMarkText({ ok: false, failedSteps: 0, openBodies: 1 }),
			baseHalfWorldMarkText({ ok: false, failedSteps: 0, openBodies: 2 }),
			baseHalfWorldMarkText({ ok: false, failedSteps: 2, openBodies: 1 }),
			baseHalfWorldMarkText({ ok: false, failedSteps: 0, openBodies: 0 })
		], [
			undefined,
			'1 step failed',
			'3 steps failed',
			'1 body is not a closed solid',
			'2 bodies are not closed solids',
			'2 steps failed; 1 body is not a closed solid',
			'Not every step built'
		]);
	});
});
