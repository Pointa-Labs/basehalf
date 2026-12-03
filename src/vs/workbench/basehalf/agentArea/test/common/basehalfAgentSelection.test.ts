/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import * as assert from 'assert';
import { parse as parseYaml, YamlNode } from '../../../../../base/common/yaml.js';
import { URI } from '../../../../../base/common/uri.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import {
	BASEHALF_AGENT_SELECTION_TEXT_LIMIT,
	baseHalfAgentSelectionFor,
	baseHalfAgentSelectionLabel,
	baseHalfAgentSelectionOfDetail,
	IBaseHalfAgentSelectionInput,
	serializeBaseHalfAgentSelection
} from '../../common/basehalfAgentSelection.js';
import { baseHalfSelectionLines } from '../../common/basehalfSelectionLines.js';

function toPlain(node: YamlNode | undefined): unknown {
	switch (node?.type) {
		case 'map': return Object.fromEntries(node.properties.map(property => [property.key.value, toPlain(property.value)]));
		case 'sequence': return node.items.map(toPlain);
		case 'scalar': return node.value;
		default: return undefined;
	}
}

suite('BaseHalfAgentSelection', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const canvas: IBaseHalfAgentSelectionInput = {
		workspaceFolder: URI.file('/work/notes'),
		workspaceFolderName: 'notes',
		folderPath: 'courses',
		cards: []
	};
	const note = { path: 'courses/untitled.md', isFolder: false };
	const image = { path: 'courses/cover.png', isFolder: false };
	const text = { path: 'courses/untitled.md', firstLine: 3, lastLine: 5, text: '核心概念\nIR（原始需求）：用户想要什么' };

	test('selected text wins, then the card Card Detail shows, then the selected cards, then the folder', () => {
		assert.deepStrictEqual([
			baseHalfAgentSelectionFor(canvas),
			baseHalfAgentSelectionFor({ ...canvas, folderPath: '.' }),
			baseHalfAgentSelectionFor({ ...canvas, cards: [note] }),
			baseHalfAgentSelectionFor({ ...canvas, cards: [note, image] }),
			baseHalfAgentSelectionFor({ ...canvas, cards: [note, image], detail: note }),
			baseHalfAgentSelectionFor({ ...canvas, cards: [note], text }),
			baseHalfAgentSelectionFor({ ...canvas, cards: [note], text: { ...text, text: '' } }),
		], [
			{ selected: 'folder', path: 'courses', name: 'courses' },
			{ selected: 'folder', path: '.', name: 'notes' },
			{ selected: 'card', path: 'courses/untitled.md', isFolder: false },
			{ selected: 'cards', paths: ['courses/untitled.md', 'courses/cover.png'] },
			{ selected: 'card', path: 'courses/untitled.md', isFolder: false },
			{ selected: 'text', path: 'courses/untitled.md', firstLine: 3, lastLine: 5, text: '核心概念\nIR（原始需求）：用户想要什么', cut: false },
			{ selected: 'card', path: 'courses/untitled.md', isFolder: false },
		]);
	});

	test('the record reads back as the YAML the skill describes, also for paths and text YAML would misread', () => {
		const long = 'a'.repeat(BASEHALF_AGENT_SELECTION_TEXT_LIMIT + 5);
		const records = [
			baseHalfAgentSelectionFor({ ...canvas, folderPath: '.' }),
			baseHalfAgentSelectionFor({ ...canvas, cards: [{ path: 'courses/09: plan #1.md', isFolder: false }] }),
			baseHalfAgentSelectionFor({ ...canvas, cards: [note, { path: 'courses/true', isFolder: true }] }),
			baseHalfAgentSelectionFor({ ...canvas, text: { ...text, text: '- item: "quoted"\n\ttab' } }),
			baseHalfAgentSelectionFor({ ...canvas, text: { ...text, text: long } }),
		].map(selection => {
			const content = serializeBaseHalfAgentSelection(selection);
			return { comment: content.startsWith('# '), endsWithLineBreak: content.endsWith('\n'), fields: toPlain(parseYaml(content, [])) };
		});
		const header = { comment: true, endsWithLineBreak: true };
		assert.deepStrictEqual(records, [
			{ ...header, fields: { selected: 'folder', path: '.' } },
			{ ...header, fields: { selected: 'card', path: 'courses/09: plan #1.md' } },
			{ ...header, fields: { selected: 'cards', paths: ['courses/untitled.md', 'courses/true'] } },
			{ ...header, fields: { selected: 'text', path: 'courses/untitled.md', first_line: '3', last_line: '5', text: '- item: "quoted"\n\ttab' } },
			{ ...header, fields: { selected: 'text', path: 'courses/untitled.md', first_line: '3', last_line: '5', text: 'a'.repeat(BASEHALF_AGENT_SELECTION_TEXT_LIMIT), text_is_cut: 'true' } },
		]);
	});

	test('text selected in the earlier version of a file says so (the changes of a file, rule 15)', () => {
		const earlier = baseHalfAgentSelectionFor({ ...canvas, text: { ...text, committed: true } });
		const now = baseHalfAgentSelectionFor({ ...canvas, text });
		const fieldsOf = (selection: typeof now) => toPlain(parseYaml(serializeBaseHalfAgentSelection(selection))) as Record<string, unknown>;
		assert.strictEqual(fieldsOf(earlier).committed, 'true');
		assert.strictEqual(fieldsOf(now).committed, undefined);
	});

	test('text selected in a PDF names its pages, and in a book its chapter (PDFs and books, "What agents can see")', () => {
		const pdf = { path: 'sources/strang.pdf', isFolder: false };
		const records = [
			baseHalfAgentSelectionFor({ ...canvas, detail: pdf, text: { path: 'sources/strang.pdf', pages: { first: 12, last: 13 }, text: 'A matrix times a vector' } }),
			baseHalfAgentSelectionFor({ ...canvas, detail: pdf, text: { path: 'books/sicp.epub', chapter: '1.1 The Elements of Programming', text: 'Every powerful language' } }),
			baseHalfAgentSelectionFor({ ...canvas, detail: pdf, text: { path: 'books/comic.cbz', text: 'POW' } }),
			baseHalfAgentSelectionFor({ ...canvas, detail: pdf, text: { path: 'sources/strang.pdf', pages: { first: 1, last: 1 }, text: ' \n ' } })
		];
		assert.deepStrictEqual(records.map(selection => toPlain(parseYaml(serializeBaseHalfAgentSelection(selection), []))), [
			{ selected: 'text', path: 'sources/strang.pdf', first_page: '12', last_page: '13', text: 'A matrix times a vector' },
			{ selected: 'text', path: 'books/sicp.epub', chapter: '1.1 The Elements of Programming', text: 'Every powerful language' },
			{ selected: 'text', path: 'books/comic.cbz', text: 'POW' },
			{ selected: 'card', path: 'sources/strang.pdf' }
		]);
		assert.deepStrictEqual(baseHalfAgentSelectionLabel(records[0]), { icon: 'selectedText', text: 'A matrix times a vector' });
	});

	test('an open comment wins, with its id, its passage, and its words (comments, "Agents")', () => {
		const pdf = { path: 'sources/strang.pdf', isFolder: false };
		const records = [
			baseHalfAgentSelectionFor({ ...canvas, detail: pdf, text: { path: 'sources/strang.pdf', pages: { first: 1, last: 1 }, text: 'selected too' }, comment: { path: 'sources/strang.pdf', comment: 'k3f9a2xq', quote: 'A matrix times a vector', text: '这里没看懂' } }),
			baseHalfAgentSelectionFor({ ...canvas, detail: pdf, comment: { path: 'sources/strang.pdf', comment: 'p0w8r4zz', text: '' } })
		];
		assert.deepStrictEqual(records.map(selection => toPlain(parseYaml(serializeBaseHalfAgentSelection(selection), []))), [
			{ selected: 'comment', path: 'sources/strang.pdf', comment: 'k3f9a2xq', quote: 'A matrix times a vector', text: '这里没看懂' },
			{ selected: 'comment', path: 'sources/strang.pdf', comment: 'p0w8r4zz', text: '' }
		]);
		assert.deepStrictEqual(records.map(baseHalfAgentSelectionLabel), [{ icon: 'comment', text: '这里没看懂' }, { icon: 'comment', text: '' }]);
	});

	test('a world in its view is recorded as a world, with the object, the step, the face, and the point of what is selected (worlds, "The world view")', () => {
		const world = { path: 'device/enclosure.world.json', isFolder: false };
		const face = { object: 'shell', step: 'hollow', face: 'hollow.inside.body.-z', point: [12.3456, -0.0004, 2] as const };
		const nothing = baseHalfAgentSelectionFor({ ...canvas, detail: world, world: { path: world.path, world: {} } });
		const object = baseHalfAgentSelectionFor({ ...canvas, detail: world, world: { path: world.path, world: { object: 'shell' } } });
		const selected = baseHalfAgentSelectionFor({ ...canvas, cards: [note], detail: world, world: { path: world.path, world: face } });
		// A face without its point is no face: the object alone is recorded.
		const half = baseHalfAgentSelectionFor({ ...canvas, detail: world, world: { path: world.path, world: { object: 'shell', face: 'body.+z' } } });
		assert.deepStrictEqual([nothing, object, selected, half], [
			{ selected: 'world', path: 'device/enclosure.world.json' },
			{ selected: 'world', path: 'device/enclosure.world.json', object: 'shell' },
			// To a thousandth of a millimetre, and never -0.
			{ selected: 'world', path: 'device/enclosure.world.json', object: 'shell', step: 'hollow', face: 'hollow.inside.body.-z', point: [12.346, 0, 2] },
			{ selected: 'world', path: 'device/enclosure.world.json', object: 'shell' }
		]);
		assert.ok(Object.is((selected as { point: readonly number[] }).point[1], 0));
		assert.deepStrictEqual([nothing, object, selected].map(selection => toPlain(parseYaml(serializeBaseHalfAgentSelection(selection), []))), [
			{ selected: 'world', path: 'device/enclosure.world.json' },
			{ selected: 'world', path: 'device/enclosure.world.json', object: 'shell' },
			{ selected: 'world', path: 'device/enclosure.world.json', object: 'shell', step: 'hollow', face: 'hollow.inside.body.-z', point: ['12.346', '0', '2'] }
		]);
		assert.strictEqual(serializeBaseHalfAgentSelection(selected).split('\n')[6], 'point: [12.346, 0, 2]');
		// Selected text wins over the world, as it wins over a card.
		assert.strictEqual(baseHalfAgentSelectionFor({ ...canvas, detail: world, text, world: { path: world.path, world: face } }).selected, 'text');
	});

	test('a part of a world that is taken from another file is recorded with that file, after the object (worlds, "Objects from other files")', () => {
		const world = { path: 'device/device.world.json', isFolder: false };
		const face = { object: 'lid', file: 'device/parts/lid.world.json', step: 'lip', face: 'lip.side.2', point: [0, 47.8, 28.5] as const };
		const selected = baseHalfAgentSelectionFor({ ...canvas, detail: world, world: { path: world.path, world: face } });
		const object = baseHalfAgentSelectionFor({ ...canvas, detail: world, world: { path: world.path, world: { object: 'lid', file: face.file } } });
		// A file without its object names nothing.
		const alone = baseHalfAgentSelectionFor({ ...canvas, detail: world, world: { path: world.path, world: { file: face.file } } });
		assert.deepStrictEqual([selected, object, alone], [
			{ selected: 'world', path: 'device/device.world.json', object: 'lid', file: 'device/parts/lid.world.json', step: 'lip', face: 'lip.side.2', point: [0, 47.8, 28.5] },
			{ selected: 'world', path: 'device/device.world.json', object: 'lid', file: 'device/parts/lid.world.json' },
			{ selected: 'world', path: 'device/device.world.json' }
		]);
		assert.strictEqual(serializeBaseHalfAgentSelection(selected), [
			'# What the user selected last in BaseHalf. BaseHalf rewrites this file; see the basehalf skill.',
			'selected: "world"',
			'path: "device/device.world.json"',
			'object: "lid"',
			'file: "device/parts/lid.world.json"',
			'step: "lip"',
			'face: "lip.side.2"',
			'point: [0, 47.8, 28.5]',
			''
		].join('\n'));
		assert.deepStrictEqual(toPlain(parseYaml(serializeBaseHalfAgentSelection(object), [])), { selected: 'world', path: 'device/device.world.json', object: 'lid', file: 'device/parts/lid.world.json' });
		// The status bar names the object and the face, as for an object of the world's own.
		assert.deepStrictEqual(baseHalfAgentSelectionLabel(selected).text, 'lid: lip.side.2');
	});

	test('several objects of a world are recorded as a list, each with the file its steps are in, and the label counts them (D215)', () => {
		const world = { path: 'device/device.world.json', isFolder: false, caption: { name: 'device.world.json', icon: 'file' as const } };
		const objects = [{ object: 'base' }, { object: 'lid', file: 'device/parts/lid.world.json' }];
		const selected = baseHalfAgentSelectionFor({ ...canvas, detail: world, world: { path: world.path, world: { objects } } });
		assert.deepStrictEqual(selected, { selected: 'world', path: 'device/device.world.json', caption: world.caption, objects });
		assert.strictEqual(serializeBaseHalfAgentSelection(selected), [
			'# What the user selected last in BaseHalf. BaseHalf rewrites this file; see the basehalf skill.',
			'selected: "world"',
			'path: "device/device.world.json"',
			'objects:',
			'  - object: "base"',
			'  - object: "lid"',
			'    file: "device/parts/lid.world.json"',
			''
		].join('\n'));
		assert.deepStrictEqual(toPlain(parseYaml(serializeBaseHalfAgentSelection(selected), [])), { selected: 'world', path: 'device/device.world.json', objects });
		assert.deepStrictEqual(baseHalfAgentSelectionLabel(selected), { icon: 'file', text: '2 objects' });
	});

	test('the status bar names the selected object and face of a world, and the world itself by its caption', () => {
		const world = { path: 'device/enclosure.world.json', isFolder: false, caption: { name: 'enclosure.world.json', icon: 'file' as const } };
		const label = (part: { object?: string; step?: string; face?: string; point?: readonly [number, number, number] }) =>
			baseHalfAgentSelectionLabel(baseHalfAgentSelectionFor({ ...canvas, detail: world, world: { path: world.path, world: part } }));
		assert.deepStrictEqual([
			label({}),
			label({ object: 'shell' }),
			label({ object: 'shell', step: 'hollow', face: 'hollow.inside.body.-z', point: [0, 0, 2] })
		], [
			{ icon: 'file', text: 'enclosure.world.json' },
			{ icon: 'file', text: 'shell' },
			{ icon: 'file', text: 'shell: hollow.inside.body.-z' }
		]);
		// Without a caption the world is named by its file.
		assert.strictEqual(baseHalfAgentSelectionLabel(baseHalfAgentSelectionFor({ ...canvas, world: { path: world.path, world: {} } })).text, 'enclosure.world.json');
	});

	test('what the view of Card Detail told is text, a comment, or a world, and counts only for the file that is shown', () => {
		const comment = { path: 'courses/paper.pdf', comment: 'c1', text: 'check this' };
		const world = { path: 'device/enclosure.world.json', world: { object: 'shell' } };
		assert.deepStrictEqual([
			baseHalfAgentSelectionOfDetail(text, 'courses/untitled.md'),
			baseHalfAgentSelectionOfDetail(comment, 'courses/paper.pdf'),
			baseHalfAgentSelectionOfDetail(world, 'device/enclosure.world.json'),
			baseHalfAgentSelectionOfDetail({ path: world.path, world: {} }, 'device/enclosure.world.json'),
			baseHalfAgentSelectionOfDetail(world, 'device/other.world.json'),
			baseHalfAgentSelectionOfDetail(undefined, 'device/enclosure.world.json')
		], [
			{ text },
			{ comment },
			{ world },
			{ world: { path: world.path, world: {} } },
			{},
			{}
		]);
	});

	test('text that is only white space shows nothing, and a card is shown as its caption', () => {
		assert.deepStrictEqual([
			baseHalfAgentSelectionFor({ ...canvas, cards: [note], text: { ...text, text: '\n \n' } }),
			baseHalfAgentSelectionLabel(baseHalfAgentSelectionFor({ ...canvas, cards: [{ path: 'shots/scene.mp4', isFolder: false, caption: { name: 'scene.mp4', icon: 'video' } }] })),
		], [
			{ selected: 'card', path: 'courses/untitled.md', isFolder: false },
			{ icon: 'video', text: 'scene.mp4' },
		]);
	});

	test('a selected draft is a card by the path its file will have, with draft: true, and among cards it is listed like any card', () => {
		const draft = { path: 'shots/video.mp4', isFolder: false, caption: { name: 'video.mp4', icon: 'video' as const }, draft: true as const };
		const selection = baseHalfAgentSelectionFor({ ...canvas, cards: [draft] });
		const several = baseHalfAgentSelectionFor({ ...canvas, cards: [note, draft] });
		assert.deepStrictEqual({
			selection,
			record: toPlain(parseYaml(serializeBaseHalfAgentSelection(selection), [])),
			several: toPlain(parseYaml(serializeBaseHalfAgentSelection(several), [])),
			label: baseHalfAgentSelectionLabel(selection)
		}, {
			selection: { selected: 'card', path: 'shots/video.mp4', isFolder: false, caption: { name: 'video.mp4', icon: 'video' }, draft: true },
			record: { selected: 'card', path: 'shots/video.mp4', draft: 'true' },
			several: { selected: 'cards', paths: ['courses/untitled.md', 'shots/video.mp4'] },
			label: { icon: 'video', text: 'video.mp4' }
		});
		// An audio draft is recorded the same way, with the icon of a sound (D78).
		const sound = baseHalfAgentSelectionFor({ ...canvas, cards: [{ path: 'voice/audio.mp3', isFolder: false, draft: true }] });
		assert.deepStrictEqual({ record: toPlain(parseYaml(serializeBaseHalfAgentSelection(sound), [])), label: baseHalfAgentSelectionLabel(sound) }, {
			record: { selected: 'card', path: 'voice/audio.mp3', draft: 'true' },
			label: { icon: 'audio', text: 'audio.mp3' }
		});
	});

	test('the record escapes what YAML does not allow, and a cut never splits a character', () => {
		const odd = 'a\u2028b\u0085c\u007fd\uffff';
		const record = serializeBaseHalfAgentSelection(baseHalfAgentSelectionFor({ ...canvas, text: { ...text, text: odd } }));
		const cut = baseHalfAgentSelectionFor({ ...canvas, text: { ...text, text: `${'x'.repeat(BASEHALF_AGENT_SELECTION_TEXT_LIMIT - 1)}😀tail` } });
		assert.deepStrictEqual({
			raw: /[\u007f-\u009f\u2028\u2029\uffff]/.test(record),
			readBack: (toPlain(parseYaml(record, [])) as { text?: string }).text,
			cut: cut.selected === 'text' ? { length: cut.text.length, endsWhole: !/[\ud800-\udbff]$/.test(cut.text), marked: cut.cut } : undefined,
		}, { raw: false, readBack: odd, cut: { length: BASEHALF_AGENT_SELECTION_TEXT_LIMIT - 1, endsWhole: true, marked: true } });
	});

	test('narrows the lines of a selection inside its first and last block', () => {
		// Lines 10 to 14 of a note: a heading, then a list.
		const note = ['## 核心概念', '', '- **IR（原始需求）**：用户想要什么', '- **SR（系统需求）**：系统必须做什么', '- AR（分配需求）：[模块](modules.md)来实现'];
		const lineAt = (line: number) => note[line - 10] ?? '';
		const heading = { start: 10, end: 10 };
		const list = { start: 12, end: 14 };
		assert.deepStrictEqual([
			baseHalfSelectionLines(lineAt, list, list, 'SR（系统需求）：系统必须做什么'),
			baseHalfSelectionLines(lineAt, list, list, '需求）：用户想要什么\nSR（系统'),
			baseHalfSelectionLines(lineAt, heading, list, '核心概念\nIR（原始需求）：用户想要什么\nSR（系统需求）：系统必须做什么\nAR'),
			// Text on several lines: the ends stay at the edges of the blocks.
			baseHalfSelectionLines(lineAt, list, list, '需求）'),
			// A link is read as its text.
			baseHalfSelectionLines(lineAt, list, list, '模块来实现'),
		], [
			{ firstLine: 13, lastLine: 13 },
			{ firstLine: 12, lastLine: 13 },
			{ firstLine: 10, lastLine: 14 },
			{ firstLine: 12, lastLine: 14 },
			{ firstLine: 14, lastLine: 14 },
		]);
	});

	test('never narrows to a line that does not hold the start of the selection', () => {
		// The selection starts inside a link's text on line 10 and ends on line
		// 11, whose text holds the same words.
		const note = ['- 参考 [文档](docs.md) 第三章', '- 文档第三章的要点'];
		const list = { start: 10, end: 11 };
		assert.deepStrictEqual(
			baseHalfSelectionLines(line => note[line - 10] ?? '', list, list, '文档 第三章\n文档第三章的要点'),
			{ firstLine: 10, lastLine: 11 }
		);
	});

	test('the status bar shows a name as the caption does, the start of the text, or how many cards', () => {
		assert.deepStrictEqual([
			baseHalfAgentSelectionLabel(baseHalfAgentSelectionFor({ ...canvas, folderPath: '.' })),
			baseHalfAgentSelectionLabel(baseHalfAgentSelectionFor({ ...canvas, cards: [note] })),
			baseHalfAgentSelectionLabel(baseHalfAgentSelectionFor({ ...canvas, cards: [image] })),
			baseHalfAgentSelectionLabel(baseHalfAgentSelectionFor({ ...canvas, cards: [{ path: 'courses/week 1', isFolder: true }] })),
			baseHalfAgentSelectionLabel(baseHalfAgentSelectionFor({ ...canvas, cards: [note, image, note] })),
			baseHalfAgentSelectionLabel(baseHalfAgentSelectionFor({ ...canvas, text: { ...text, text: '  核心概念\n\n- IR（原始需求）：\t用户想要什么  ' } })),
			baseHalfAgentSelectionLabel(baseHalfAgentSelectionFor({ ...canvas, text: { ...text, text: 'x'.repeat(500) } })).text.length,
		], [
			{ icon: 'folder', text: 'notes' },
			{ icon: 'text', text: 'untitled' },
			{ icon: 'image', text: 'cover.png' },
			{ icon: 'folder', text: 'week 1' },
			{ icon: 'cards', text: '', count: 3 },
			{ icon: 'selectedText', text: '核心概念 - IR（原始需求）： 用户想要什么' },
			120,
		]);
	});
});
