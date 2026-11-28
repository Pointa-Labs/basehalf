/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import * as assert from 'assert';
import { URI } from '../../../../../base/common/uri.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import {
	baseHalfWorldPictureKey,
	baseHalfWorldPictureVersion,
	IBaseHalfWorldPictureEntry,
	isBaseHalfWorldPictureEntryKept,
	parseBaseHalfWorldPictureEntry,
	serializeBaseHalfWorldPictureEntry
} from '../../common/basehalfWorldPictureCache.js';
import { baseHalfWorldVersion } from '../../common/basehalfWorlds.js';

suite('BaseHalfWorldPictureCache', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const built = { ok: true, failedSteps: 0, openBodies: 0 };

	test('keeps one entry for each path, whatever its version, and names it without the path', () => {
		const key = baseHalfWorldPictureKey(URI.file('/workspace/parts/enclosure.world.json'));
		assert.deepStrictEqual({
			stable: key === baseHalfWorldPictureKey(URI.file('/workspace/parts/enclosure.world.json')),
			other: key === baseHalfWorldPictureKey(URI.file('/workspace/parts/lid.world.json')),
			name: /^[0-9a-f]{40}$/.test(key),
			version: baseHalfWorldPictureVersion(baseHalfWorldVersion({ mtime: 1729800000000, size: 1842 }))
		}, { stable: true, other: false, name: true, version: '1:1729800000000-1842' });
	});

	test('reads back what it writes: a picture with whether every step built, or the words in its place', () => {
		const entries: IBaseHalfWorldPictureEntry[] = [
			{ version: '1:1-2', picture: { width: 960, height: 720 }, ...built },
			{ version: '1:1-2', picture: { width: 960, height: 720 }, ok: false, failedSteps: 2, openBodies: 1 },
			{ version: '1:1-2', ok: false, failedSteps: 0, openBodies: 0, problem: { kind: 'file', message: '"radius" is a number.', path: 'objects[0].steps[3].radius', line: 12 } },
			{ version: '1:1-2', ok: false, failedSteps: 0, openBodies: 0, problem: { kind: 'file', message: 'The file is not JSON.', line: 1 } },
			{ version: '1:1-2', ok: false, failedSteps: 1, openBodies: 0, problem: { kind: 'nothingBuilt', message: 'The radius is too large.', path: 'objects[0].steps[0]', line: 5 } },
			{ version: '1:1-2', ...built, problem: { kind: 'noObjects', message: '' } }
		];
		assert.deepStrictEqual(entries.map(entry => parseBaseHalfWorldPictureEntry(serializeBaseHalfWorldPictureEntry(entry))), entries);
	});

	test('an engine that failed and a file that was not read are not kept: the next window builds again', () => {
		const state = { version: '1:1-2', ok: false, failedSteps: 0, openBodies: 0 };
		const engine: IBaseHalfWorldPictureEntry = { ...state, problem: { kind: 'engine', message: 'The engine did not start.' } };
		assert.deepStrictEqual([
			isBaseHalfWorldPictureEntryKept({ version: '1:1-2', picture: { width: 960, height: 720 }, ...built }),
			isBaseHalfWorldPictureEntryKept({ ...state, problem: { kind: 'file', message: 'The file is not JSON.', line: 1 } }),
			isBaseHalfWorldPictureEntryKept({ ...state, failedSteps: 1, problem: { kind: 'nothingBuilt', message: 'The radius is too large.' } }),
			isBaseHalfWorldPictureEntryKept({ ...state, ok: true, problem: { kind: 'noObjects', message: '' } }),
			isBaseHalfWorldPictureEntryKept(engine),
			isBaseHalfWorldPictureEntryKept({ ...state, problem: { kind: 'unreadable', message: 'The file is too large.' } }),
			// Such an entry is not read back either, should a file hold one.
			parseBaseHalfWorldPictureEntry(serializeBaseHalfWorldPictureEntry(engine))
		], [true, true, true, true, false, false, undefined]);
	});

	test('reads nothing of an entry it did not write, which is then made again', () => {
		assert.deepStrictEqual([
			'',
			'not json',
			'null',
			'{}',
			'{"version": 1, "ok": true, "failedSteps": 0, "openBodies": 0, "picture": {"width": 960, "height": 720}}',
			'{"version": "1:1-2", "picture": {"width": 960, "height": 720}}',
			'{"version": "1:1-2", "ok": true, "failedSteps": 0, "openBodies": 0}',
			'{"version": "1:1-2", "ok": true, "failedSteps": 0, "openBodies": 0, "picture": {"width": 0, "height": 720}}',
			'{"version": "1:1-2", "ok": true, "failedSteps": 0, "openBodies": 0, "picture": "picture.webp"}',
			'{"version": "1:1-2", "ok": false, "failedSteps": -1, "openBodies": 0, "picture": {"width": 960, "height": 720}}',
			'{"version": "1:1-2", "ok": false, "failedSteps": 1.5, "openBodies": 0, "picture": {"width": 960, "height": 720}}',
			'{"version": "1:1-2", "ok": false, "failedSteps": 0, "openBodies": 0, "problem": {"kind": "melted", "message": "It melted."}}',
			'{"version": "1:1-2", "ok": false, "failedSteps": 0, "openBodies": 0, "problem": {"kind": "file"}}',
			'{"version": "1:1-2", "ok": false, "failedSteps": 0, "openBodies": 0, "problem": {"kind": "file", "message": "Wrong.", "line": 0}}',
			'{"version": "1:1-2", "ok": false, "failedSteps": 0, "openBodies": 0, "picture": {"width": 960, "height": 720}, "problem": {"kind": "file", "message": "Wrong.", "line": 3}}'
		].map(parseBaseHalfWorldPictureEntry), new Array(15).fill(undefined));
	});
});
