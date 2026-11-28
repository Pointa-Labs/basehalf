/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import * as assert from 'assert';
import { URI } from '../../../../../base/common/uri.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import {
	baseHalfWorldPictureEntryHolds,
	baseHalfWorldPictureKey,
	baseHalfWorldPictureStamp,
	baseHalfWorldPictureVersion,
	IBaseHalfWorldPictureEntry,
	isBaseHalfWorldPictureEntryKept,
	parseBaseHalfWorldPictureEntry,
	serializeBaseHalfWorldPictureEntry
} from '../../common/basehalfWorldPictureCache.js';
import { baseHalfWorldVersion } from '../../common/basehalfWorlds.js';

suite('BaseHalfWorldPictureCache', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const built = { ok: true, failedSteps: 0, openBodies: 0, piecedBodies: 0, failedObjects: 0, interferences: 0 };
	const failed = { ok: false, failedSteps: 0, openBodies: 0, piecedBodies: 0, failedObjects: 0, interferences: 0 };

	test('keeps one entry for each path, whatever its version, and names it without the path', () => {
		const key = baseHalfWorldPictureKey(URI.file('/workspace/parts/enclosure.world.json'));
		assert.deepStrictEqual({
			stable: key === baseHalfWorldPictureKey(URI.file('/workspace/parts/enclosure.world.json')),
			other: key === baseHalfWorldPictureKey(URI.file('/workspace/parts/lid.world.json')),
			name: /^[0-9a-f]{40}$/.test(key),
			version: baseHalfWorldPictureVersion(baseHalfWorldVersion({ mtime: 1729800000000, size: 1842 }))
		}, { stable: true, other: false, name: true, version: '3:1729800000000-1842' });
	});

	test('reads back what it writes: a picture with whether every step built, or the words in its place', () => {
		const entries: IBaseHalfWorldPictureEntry[] = [
			{ version: '3:1-2', picture: { width: 960, height: 720 }, ...built },
			{ version: '3:1-2', picture: { width: 960, height: 720 }, ...failed, failedSteps: 2, openBodies: 1, piecedBodies: 0 },
			{ version: '3:1-2', ...failed, problem: { kind: 'file', message: '"radius" is a number.', path: 'objects[0].steps[3].radius', line: 12 } },
			{ version: '3:1-2', ...failed, problem: { kind: 'file', message: 'The file is not JSON.', line: 1 } },
			{ version: '3:1-2', ...failed, failedSteps: 1, problem: { kind: 'nothingBuilt', message: 'The radius is too large.', path: 'objects[0].steps[0]', line: 5 } },
			{ version: '3:1-2', ...built, problem: { kind: 'noObjects', message: '' } },
			// A world of parts: the files it uses, one of which was not there, and what is not right between its objects.
			{
				version: '3:1-2',
				used: [{ path: '/workspace/parts/lid.world.json', version: '5-640' }, { path: '/workspace/shared/foot.world.json' }],
				picture: { width: 960, height: 720 }, ...failed, failedObjects: 1, interferences: 2
			},
			{ version: '3:1-2', used: [{ path: '/workspace/parts/lid.world.json' }], ...failed, failedObjects: 1, problem: { kind: 'nothingBuilt', message: 'The file lid.world.json is not there or cannot be read.', path: 'objects[0]', line: 3 } }
		];
		assert.deepStrictEqual(entries.map(entry => parseBaseHalfWorldPictureEntry(serializeBaseHalfWorldPictureEntry(entry))), entries);
	});

	test('an engine that failed and a file that was not read are not kept: the next window builds again', () => {
		const state = { version: '3:1-2', ...failed };
		const engine: IBaseHalfWorldPictureEntry = { ...state, problem: { kind: 'engine', message: 'The engine did not start.' } };
		assert.deepStrictEqual([
			isBaseHalfWorldPictureEntryKept({ version: '3:1-2', picture: { width: 960, height: 720 }, ...built }),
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
			'{"version": 1, "ok": true, "failedSteps": 0, "openBodies": 0, "piecedBodies": 0, "failedObjects": 0, "interferences": 0, "picture": {"width": 960, "height": 720}}',
			'{"version": "3:1-2", "picture": {"width": 960, "height": 720}}',
			'{"version": "3:1-2", "ok": true, "failedSteps": 0, "openBodies": 0, "piecedBodies": 0, "failedObjects": 0, "interferences": 0}',
			'{"version": "3:1-2", "ok": true, "failedSteps": 0, "openBodies": 0, "piecedBodies": 0, "failedObjects": 0, "interferences": 0, "picture": {"width": 0, "height": 720}}',
			'{"version": "3:1-2", "ok": true, "failedSteps": 0, "openBodies": 0, "piecedBodies": 0, "failedObjects": 0, "interferences": 0, "picture": "picture.webp"}',
			'{"version": "3:1-2", "ok": false, "failedSteps": -1, "openBodies": 0, "piecedBodies": 0, "failedObjects": 0, "interferences": 0, "picture": {"width": 960, "height": 720}}',
			'{"version": "3:1-2", "ok": false, "failedSteps": 1.5, "openBodies": 0, "piecedBodies": 0, "failedObjects": 0, "interferences": 0, "picture": {"width": 960, "height": 720}}',
			'{"version": "3:1-2", "ok": false, "failedSteps": 0, "openBodies": 0, "piecedBodies": 0, "failedObjects": 0, "interferences": 0, "problem": {"kind": "melted", "message": "It melted."}}',
			'{"version": "3:1-2", "ok": false, "failedSteps": 0, "openBodies": 0, "piecedBodies": 0, "failedObjects": 0, "interferences": 0, "problem": {"kind": "file"}}',
			'{"version": "3:1-2", "ok": false, "failedSteps": 0, "openBodies": 0, "piecedBodies": 0, "failedObjects": 0, "interferences": 0, "problem": {"kind": "file", "message": "Wrong.", "line": 0}}',
			'{"version": "3:1-2", "ok": false, "failedSteps": 0, "openBodies": 0, "piecedBodies": 0, "failedObjects": 0, "interferences": 0, "picture": {"width": 960, "height": 720}, "problem": {"kind": "file", "message": "Wrong.", "line": 3}}',
			// The files a world uses are a list of paths, each with its version or with none.
			'{"version": "3:1-2", "ok": true, "failedSteps": 0, "openBodies": 0, "piecedBodies": 0, "failedObjects": 0, "interferences": 0, "picture": {"width": 960, "height": 720}, "used": "lid.world.json"}',
			'{"version": "3:1-2", "ok": true, "failedSteps": 0, "openBodies": 0, "piecedBodies": 0, "failedObjects": 0, "interferences": 0, "picture": {"width": 960, "height": 720}, "used": [{"version": "5-640"}]}',
			'{"version": "3:1-2", "ok": true, "failedSteps": 0, "openBodies": 0, "piecedBodies": 0, "failedObjects": 0, "interferences": 0, "picture": {"width": 960, "height": 720}, "used": [{"path": "/a.world.json", "version": 5}]}',
			'{"version": "3:1-2", "ok": true, "failedSteps": 0, "openBodies": 0, "piecedBodies": 0, "failedObjects": 0, "interferences": -1, "picture": {"width": 960, "height": 720}}'
		].map(parseBaseHalfWorldPictureEntry), new Array(19).fill(undefined));
	});

	test('an entry written before pictures followed the files a world uses is made again', () => {
		// As the first format wrote it: no count of the objects that failed or of the pairs that share space.
		const old = '{"version":"1:1-2","picture":{"width":960,"height":720},"ok":true,"failedSteps":0,"openBodies":0}\n';
		assert.strictEqual(parseBaseHalfWorldPictureEntry(old), undefined);
		// And the version of a file is told with the way pictures are made, so no entry of then is the entry of now.
		assert.notStrictEqual(baseHalfWorldPictureVersion('1-2'), '1:1-2');
	});

	test('an entry holds while the world file and every file the world uses have the versions it records', () => {
		const lid = '/workspace/parts/lid.world.json';
		const foot = '/workspace/shared/foot.world.json';
		const entry: IBaseHalfWorldPictureEntry = { version: '3:1-2', used: [{ path: lid, version: '5-640' }, { path: foot }], picture: { width: 960, height: 720 }, ...built };
		const now = (versions: Record<string, string>) => (path: string) => versions[path];
		const asked: string[] = [];
		assert.deepStrictEqual([
			baseHalfWorldPictureEntryHolds(entry, '3:1-2', path => { asked.push(path); return now({ [lid]: '5-640' })(path); }),
			// The part changed: the picture is of what it held before.
			baseHalfWorldPictureEntryHolds(entry, '3:1-2', now({ [lid]: '6-641' })),
			// The part is gone.
			baseHalfWorldPictureEntryHolds(entry, '3:1-2', now({})),
			// A part that was not there is there now.
			baseHalfWorldPictureEntryHolds(entry, '3:1-2', now({ [lid]: '5-640', [foot]: '7-120' })),
			// The world file itself changed.
			baseHalfWorldPictureEntryHolds(entry, '3:2-2', now({ [lid]: '5-640' })),
			// A world that uses no file holds by its own version alone.
			baseHalfWorldPictureEntryHolds({ version: '3:1-2', picture: { width: 960, height: 720 }, ...built }, '3:1-2', now({})),
			asked
		], [true, false, false, false, false, true, [lid, foot]]);
	});

	test('the picture of a world of parts has another address when a part has another version', () => {
		const lid = '/workspace/parts/lid.world.json';
		const entry = (version: string | undefined): IBaseHalfWorldPictureEntry => ({ version: '3:1-2', used: [{ path: lid, ...(version ? { version } : {}) }], picture: { width: 960, height: 720 }, ...built });
		const stamps = [entry('5-640'), entry('6-641'), entry(undefined), entry('5-640')].map(baseHalfWorldPictureStamp);
		assert.deepStrictEqual({
			differ: new Set(stamps).size,
			stable: stamps[0] === stamps[3],
			shape: stamps.every(stamp => /^3:1-2:[0-9a-f]{16}$/.test(stamp)),
			// A world that uses no file is told by its own version.
			alone: baseHalfWorldPictureStamp({ version: '3:1-2', picture: { width: 960, height: 720 }, ...built })
		}, { differ: 3, stable: true, shape: true, alone: '3:1-2' });
	});
});
