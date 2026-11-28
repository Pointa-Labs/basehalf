/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { URI } from '../../../../../base/common/uri.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import {
	baseHalfBoardPictureEntryHolds,
	baseHalfBoardPictureKey,
	baseHalfBoardPictureStamp,
	baseHalfBoardPictureVersion,
	IBaseHalfBoardPictureEntry,
	isBaseHalfBoardPictureEntryKept,
	parseBaseHalfBoardPictureEntry,
	serializeBaseHalfBoardPictureEntry
} from '../../common/basehalfBoardPictureCache.js';

suite('BaseHalf boards: what is kept of the picture of a board (D162)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const picture = { width: 960, height: 720, frame: [47.5, 30] as const };

	test('the version of an entry is the file\'s and the engine\'s, and its name is the file\'s under every version', () => {
		assert.deepStrictEqual([
			baseHalfBoardPictureVersion('10-200', '5-48000+6-3300000'),
			baseHalfBoardPictureVersion('10-200', '5-48000+6-3300000') === baseHalfBoardPictureVersion('11-200', '5-48000+6-3300000'),
			// Another engine makes another picture of the same file.
			baseHalfBoardPictureVersion('10-200', '5-48000+6-3300000') === baseHalfBoardPictureVersion('10-200', '5-48000+7-3300000'),
			baseHalfBoardPictureKey(URI.file('/work/main.board.json')) === baseHalfBoardPictureKey(URI.file('/work/main.board.json')),
			baseHalfBoardPictureKey(URI.file('/work/main.board.json')) === baseHalfBoardPictureKey(URI.file('/work/other.board.json')),
			/^[0-9a-f]{40}$/.test(baseHalfBoardPictureKey(URI.file('/work/main.board.json')))
		], ['2:5-48000+6-3300000:10-200', false, false, true, false, true]);
	});

	test('an entry is read back as it was written, with the counts of its mark', () => {
		const entries: IBaseHalfBoardPictureEntry[] = [
			{ version: '2:e:1-2', picture, ok: true, unconnected: 0, findings: 0 },
			{ version: '2:e:1-2', picture, ok: false, unconnected: 1, findings: 3 },
			{ version: '2:e:1-2', ok: false, unconnected: 0, findings: 0, problem: { kind: 'file', message: 'The file is not JSON.', line: 3 } },
			{ version: '2:e:1-2', ok: false, unconnected: 0, findings: 0, problem: { kind: 'file', message: 'A footprint is missing.', path: 'parts[4].footprint', line: 18 } },
			// A board that shares sizes: the files it shares, one of which was not there, also with an error that may be theirs.
			{ version: '2:e:1-2', shared: [{ path: '/work/sizes.world.json', version: '5-640' }, { path: '/work/units.world.json' }], picture, ok: true, unconnected: 0, findings: 0 },
			{ version: '2:e:1-2', shared: [{ path: '/work/sizes.world.json' }], ok: false, unconnected: 0, findings: 0, problem: { kind: 'file', message: '"sizes.world.json" is not there or cannot be read.', path: 'shared[0]', line: 1 } }
		];
		assert.deepStrictEqual(entries.map(entry => parseBaseHalfBoardPictureEntry(serializeBaseHalfBoardPictureEntry(entry))), entries);
		assert.deepStrictEqual(entries.map(isBaseHalfBoardPictureEntryKept), [true, true, true, true, true, true]);
		// What the file does not decide is not kept: the engine may work the next time, and the file may be readable.
		assert.deepStrictEqual([
			isBaseHalfBoardPictureEntryKept({ version: '2:e:1-2', ok: false, unconnected: 0, findings: 0, problem: { kind: 'engine', message: 'It stopped.' } }),
			isBaseHalfBoardPictureEntryKept({ version: '2:e:1-2', ok: false, unconnected: 0, findings: 0, problem: { kind: 'unreadable', message: 'It is gone.' } })
		], [false, false]);
	});

	test('anything that is no entry is made again', () => {
		const ok = '"ok": true, "unconnected": 0, "findings": 0';
		assert.deepStrictEqual([
			'',
			'not JSON',
			'null',
			`{"version": 1, ${ok}, "picture": {"width": 960, "height": 720, "frame": [46, 30]}}`,
			// Neither a picture nor words in its place, and both.
			`{"version": "2:e:1-2", ${ok}}`,
			`{"version": "2:e:1-2", ${ok}, "picture": {"width": 960, "height": 720, "frame": [46, 30]}, "problem": {"kind": "file", "message": "Wrong."}}`,
			// A picture without its size, or without what it frames.
			`{"version": "2:e:1-2", ${ok}, "picture": {"width": 0, "height": 720, "frame": [46, 30]}}`,
			`{"version": "2:e:1-2", ${ok}, "picture": {"width": 960, "height": 720}}`,
			`{"version": "2:e:1-2", ${ok}, "picture": {"width": 960, "height": 720, "frame": [46, 0]}}`,
			`{"version": "2:e:1-2", ${ok}, "picture": {"width": 960, "height": 720, "frame": [46]}}`,
			// Counts that are no counts.
			'{"version": "2:e:1-2", "ok": false, "unconnected": -1, "findings": 0, "picture": {"width": 960, "height": 720, "frame": [46, 30]}}',
			'{"version": "2:e:1-2", "ok": false, "unconnected": 0, "findings": 1.5, "picture": {"width": 960, "height": 720, "frame": [46, 30]}}',
			'{"version": "2:e:1-2", "ok": false, "unconnected": 0, "picture": {"width": 960, "height": 720, "frame": [46, 30]}}',
			// A problem that is not kept, or that says nothing.
			'{"version": "2:e:1-2", "ok": false, "unconnected": 0, "findings": 0, "problem": {"kind": "engine", "message": "It stopped."}}',
			'{"version": "2:e:1-2", "ok": false, "unconnected": 0, "findings": 0, "problem": {"kind": "file"}}',
			'{"version": "2:e:1-2", "ok": false, "unconnected": 0, "findings": 0, "problem": {"kind": "file", "message": "Wrong.", "line": 0}}',
			// The files a board shares sizes with are a list of paths, each with its version or with none.
			`{"version": "2:e:1-2", ${ok}, "picture": {"width": 960, "height": 720, "frame": [46, 30]}, "shared": "sizes.world.json"}`,
			`{"version": "2:e:1-2", ${ok}, "picture": {"width": 960, "height": 720, "frame": [46, 30]}, "shared": [{"version": "5-640"}]}`,
			`{"version": "2:e:1-2", ${ok}, "picture": {"width": 960, "height": 720, "frame": [46, 30]}, "shared": [{"path": "/work/sizes.world.json", "version": 5}]}`
		].map(parseBaseHalfBoardPictureEntry), new Array(19).fill(undefined));
	});

	test('an entry holds while the board file and every file the board shares sizes with have the versions it records, and its picture has an address of its own', () => {
		const sizes = '/work/sizes.world.json';
		const units = '/work/units.world.json';
		const entry = (version: string | undefined): IBaseHalfBoardPictureEntry => ({ version: '2:e:1-2', shared: [{ path: sizes, ...(version ? { version } : {}) }, { path: units }], picture, ok: true, unconnected: 0, findings: 0 });
		const plain: IBaseHalfBoardPictureEntry = { version: '2:e:1-2', picture, ok: true, unconnected: 0, findings: 0 };
		const now = (versions: Record<string, string>) => (path: string) => versions[path];
		assert.deepStrictEqual([
			baseHalfBoardPictureEntryHolds(entry('5-640'), '2:e:1-2', now({ [sizes]: '5-640' })),
			// A size changed: the picture is of what the file held before.
			baseHalfBoardPictureEntryHolds(entry('5-640'), '2:e:1-2', now({ [sizes]: '6-640' })),
			// The shared file is gone, and one that was not there is there now.
			baseHalfBoardPictureEntryHolds(entry('5-640'), '2:e:1-2', now({})),
			baseHalfBoardPictureEntryHolds(entry('5-640'), '2:e:1-2', now({ [sizes]: '5-640', [units]: '7-120' })),
			// The board file itself, or the engine, changed.
			baseHalfBoardPictureEntryHolds(entry('5-640'), '2:e:2-2', now({ [sizes]: '5-640' })),
			// A board that shares nothing holds by its own version alone.
			baseHalfBoardPictureEntryHolds(plain, '2:e:1-2', now({}))
		], [true, false, false, false, false, true]);
		const stamps = [entry('5-640'), entry('6-640'), entry(undefined), entry('5-640')].map(baseHalfBoardPictureStamp);
		assert.deepStrictEqual({ differ: new Set(stamps).size, stable: stamps[0] === stamps[3], shape: stamps.every(stamp => /^2:e:1-2:[0-9a-f]{16}$/.test(stamp)), alone: baseHalfBoardPictureStamp(plain) }, { differ: 3, stable: true, shape: true, alone: '2:e:1-2' });
	});
});
