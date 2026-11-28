/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { URI } from '../../../../../base/common/uri.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import {
	baseHalfBoardPictureKey,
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
		], ['1:5-48000+6-3300000:10-200', false, false, true, false, true]);
	});

	test('an entry is read back as it was written, with the counts of its mark', () => {
		const entries: IBaseHalfBoardPictureEntry[] = [
			{ version: '1:e:1-2', picture, ok: true, unconnected: 0, findings: 0 },
			{ version: '1:e:1-2', picture, ok: false, unconnected: 1, findings: 3 },
			{ version: '1:e:1-2', ok: false, unconnected: 0, findings: 0, problem: { kind: 'file', message: 'The file is not JSON.', line: 3 } },
			{ version: '1:e:1-2', ok: false, unconnected: 0, findings: 0, problem: { kind: 'file', message: 'A footprint is missing.', path: 'parts[4].footprint', line: 18 } }
		];
		assert.deepStrictEqual(entries.map(entry => parseBaseHalfBoardPictureEntry(serializeBaseHalfBoardPictureEntry(entry))), entries);
		assert.deepStrictEqual(entries.map(isBaseHalfBoardPictureEntryKept), [true, true, true, true]);
		// What the file does not decide is not kept: the engine may work the next time, and the file may be readable.
		assert.deepStrictEqual([
			isBaseHalfBoardPictureEntryKept({ version: '1:e:1-2', ok: false, unconnected: 0, findings: 0, problem: { kind: 'engine', message: 'It stopped.' } }),
			isBaseHalfBoardPictureEntryKept({ version: '1:e:1-2', ok: false, unconnected: 0, findings: 0, problem: { kind: 'unreadable', message: 'It is gone.' } })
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
			`{"version": "1:e:1-2", ${ok}}`,
			`{"version": "1:e:1-2", ${ok}, "picture": {"width": 960, "height": 720, "frame": [46, 30]}, "problem": {"kind": "file", "message": "Wrong."}}`,
			// A picture without its size, or without what it frames.
			`{"version": "1:e:1-2", ${ok}, "picture": {"width": 0, "height": 720, "frame": [46, 30]}}`,
			`{"version": "1:e:1-2", ${ok}, "picture": {"width": 960, "height": 720}}`,
			`{"version": "1:e:1-2", ${ok}, "picture": {"width": 960, "height": 720, "frame": [46, 0]}}`,
			`{"version": "1:e:1-2", ${ok}, "picture": {"width": 960, "height": 720, "frame": [46]}}`,
			// Counts that are no counts.
			'{"version": "1:e:1-2", "ok": false, "unconnected": -1, "findings": 0, "picture": {"width": 960, "height": 720, "frame": [46, 30]}}',
			'{"version": "1:e:1-2", "ok": false, "unconnected": 0, "findings": 1.5, "picture": {"width": 960, "height": 720, "frame": [46, 30]}}',
			'{"version": "1:e:1-2", "ok": false, "unconnected": 0, "picture": {"width": 960, "height": 720, "frame": [46, 30]}}',
			// A problem that is not kept, or that says nothing.
			'{"version": "1:e:1-2", "ok": false, "unconnected": 0, "findings": 0, "problem": {"kind": "engine", "message": "It stopped."}}',
			'{"version": "1:e:1-2", "ok": false, "unconnected": 0, "findings": 0, "problem": {"kind": "file"}}',
			'{"version": "1:e:1-2", "ok": false, "unconnected": 0, "findings": 0, "problem": {"kind": "file", "message": "Wrong.", "line": 0}}'
		].map(parseBaseHalfBoardPictureEntry), new Array(16).fill(undefined));
	});
});
