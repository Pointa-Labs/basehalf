/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import * as assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { baseHalfNoteStartsAtTitleLine, baseHalfNoteTitle, baseHalfNoteTitleChange, baseHalfNoteTitleName, baseHalfNoteTitleNameNumbered, baseHalfNoteWithTitleChange } from '../../common/basehalfNoteTitle.js';

suite('BaseHalfNoteTitle', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	test('undo of a title puts the note back as it was, and redo writes the title again', () => {
		const pairs: Record<string, [before: string, after: string]> = {
			replaced: ['# Old\n\nText.\n', '# New\n\nText.\n'],
			otherLevel: ['## Old\ntext right below', '# New\ntext right below'],
			carriageReturns: ['# Old\r\n\r\nText\r\n', '# New\r\n\r\nText\r\n'],
			frontmatter: ['---\nupstream:\n  - a.md\n---\n\n# Old\n\nText', '---\nupstream:\n  - a.md\n---\n\n# New\n\nText'],
			setext: ['Under\n=====\n\ntext', '# New\n\ntext'],
			paragraph: ['Anatomy\n\ntext', '# Anatomy\n\ntext'],
			newNote: ['', '# Anatomy'],
			newNoteWithLineEnd: ['', '# Anatomy\n'],
			newNoteFromLine: ['---\nupstream:\n  - a.md\n---\n', '---\nupstream:\n  - a.md\n---\n\n# Anatomy\n'],
			above: ['Text.\n', '# New\n\nText.\n'],
			aboveTitle: ['# Old\n\nText.\n', '# New\n\n# Old\n\nText.\n'],
			takenAway: ['# Old\n\n## Next\n\nText.\n', '## Next\n\nText.\n'],
		};
		for (const [name, [before, after]] of Object.entries(pairs)) {
			const change = baseHalfNoteTitleChange(before, after);
			assert.deepStrictEqual({ name, undone: baseHalfNoteWithTitleChange(after, change, true), redone: baseHalfNoteWithTitleChange(before, change, false) }, { name, undone: before, redone: after });
		}
	});

	test('undo of a title keeps the text under it, and leaves a note whose title is another one', () => {
		const replaced = baseHalfNoteTitleChange('# Old\n\nText.\n', '# New\n\nText.\n');
		const made = baseHalfNoteTitleChange('', '# Anatomy');
		assert.deepStrictEqual({
			textChanged: baseHalfNoteWithTitleChange('# New\n\nText, and more.\n', replaced, true),
			otherTitle: baseHalfNoteWithTitleChange('# Newer\n\nText.\n', replaced, true),
			otherTitleRedo: baseHalfNoteWithTitleChange('# Older\n\nText.\n', replaced, false),
			noTitle: baseHalfNoteWithTitleChange('Text.\n', replaced, true),
			bodyTyped: baseHalfNoteWithTitleChange('# Anatomy\n\nBody', made, true),
			bodyTypedRedo: baseHalfNoteWithTitleChange('Body', made, false)
		}, {
			textChanged: '# Old\n\nText, and more.\n',
			otherTitle: undefined,
			otherTitleRedo: undefined,
			noTitle: undefined,
			bodyTyped: 'Body',
			bodyTypedRedo: '# Anatomy\n\nBody'
		});
	});

	test('the title is the first block of the body when it is a heading', () => {
		assert.deepStrictEqual({
			h1: baseHalfNoteTitle('# Black holes\n\nWhere gravity wins.\n'),
			h2: baseHalfNoteTitle('## Anatomy'),
			h6: baseHalfNoteTitle('###### Deep\ntext right below'),
			afterFrontmatter: baseHalfNoteTitle('---\nupstream:\n  - black-holes.md\n---\n## How they form\n\nText.\n'),
			afterEmptyLines: baseHalfNoteTitle('\n\n# Later\n'),
			afterBom: baseHalfNoteTitle('﻿# Marked\n'),
			carriageReturns: baseHalfNoteTitle('# One\r\n\r\ntext\r\n'),
			setext: baseHalfNoteTitle('Under\n=====\n\ntext'),
			closedAtx: baseHalfNoteTitle('## Closed ##'),
			formats: baseHalfNoteTitle('# **Bold** and *slanted* `code` ~~gone~~'),
			link: baseHalfNoteTitle('# See [the notes](./notes.md) here'),
			underline: baseHalfNoteTitle('# <u>Under</u>lined'),
			escaped: baseHalfNoteTitle('# 2 \\* 3 &amp; more'),
			spaces: baseHalfNoteTitle('#   Wide    apart   '),
		}, {
			h1: 'Black holes',
			h2: 'Anatomy',
			h6: 'Deep',
			afterFrontmatter: 'How they form',
			afterEmptyLines: 'Later',
			afterBom: 'Marked',
			carriageReturns: 'One',
			setext: 'Under',
			closedAtx: 'Closed',
			formats: 'Bold and slanted code gone',
			link: 'See the notes here',
			underline: 'Underlined',
			escaped: '2 * 3 & more',
			spaces: 'Wide apart',
		});
	});

	test('a note that begins with anything else has no title', () => {
		assert.deepStrictEqual([
			baseHalfNoteTitle(''),
			baseHalfNoteTitle('Just a paragraph.\n\n# A heading further down\n'),
			baseHalfNoteTitle('- a list\n\n# Later'),
			baseHalfNoteTitle('---\nupstream:\n  - a.md\n---\n'),
			baseHalfNoteTitle('# \n\ntext'),
			baseHalfNoteTitle('#'),
			baseHalfNoteTitle('#hashtag is no heading'),
			baseHalfNoteTitle('> # quoted'),
		], [undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]);
	});

	test('the name of a title is a name a file can have', () => {
		assert.deepStrictEqual({
			plain: baseHalfNoteTitleName('Black holes'),
			separators: baseHalfNoteTitleName('a/b: c?'),
			reserved: baseHalfNoteTitleName('<in> "quotes" | pipe * star \\ back'),
			control: baseHalfNoteTitleName('tab\there\u0000null'),
			leadingDots: baseHalfNoteTitleName('...hidden'),
			trailingDots: baseHalfNoteTitleName('The end... '),
			onlyDots: baseHalfNoteTitleName('...'),
			onlySpaces: baseHalfNoteTitleName('   '),
			onlySeparators: baseHalfNoteTitleName('/:?'),
			chinese: baseHalfNoteTitleName('特征是什么'),
			extension: baseHalfNoteTitleName('notes.md'),
			long: baseHalfNoteTitleName('x'.repeat(300))?.length,
			// 3 bytes each: 66 characters are 198 bytes, the 67th would pass 200.
			longWide: baseHalfNoteTitleName('黑'.repeat(100))?.length,
			cutAtSpace: baseHalfNoteTitleName(`${'x'.repeat(199)} tail`),
		}, {
			plain: 'Black holes',
			separators: 'a b c',
			reserved: 'in quotes pipe star back',
			control: 'tab here null',
			leadingDots: 'hidden',
			trailingDots: 'The end',
			onlyDots: undefined,
			onlySpaces: undefined,
			onlySeparators: undefined,
			chinese: '特征是什么',
			extension: 'notes.md',
			long: 200,
			longWide: 66,
			cutAtSpace: 'x'.repeat(199),
		});
	});

	test('the editor on a card starts a note without text, or one that begins with a heading, at its title line', () => {
		assert.deepStrictEqual({
			empty: baseHalfNoteStartsAtTitleLine(''),
			blank: baseHalfNoteStartsAtTitleLine('\n\n  \n'),
			frontmatterOnly: baseHalfNoteStartsAtTitleLine('---\nupstream:\n  - a.md\n---\n'),
			titled: baseHalfNoteStartsAtTitleLine('# Anatomy\n\nText.\n'),
			secondLevel: baseHalfNoteStartsAtTitleLine('---\nupstream:\n  - a.md\n---\n## How they form\n'),
			emptyHeading: baseHalfNoteStartsAtTitleLine('#\n\nText.\n'),
			paragraphFirst: baseHalfNoteStartsAtTitleLine('A note that begins with a paragraph.\n\n# Later\n'),
			listFirst: baseHalfNoteStartsAtTitleLine('- a list\n'),
			toggleFirst: baseHalfNoteStartsAtTitleLine('<details>\n<summary><h2>T</h2></summary>\n</details>\n'),
		}, {
			empty: true,
			blank: true,
			frontmatterOnly: true,
			titled: true,
			secondLevel: true,
			emptyHeading: true,
			paragraphFirst: false,
			listFirst: false,
			toggleFirst: false,
		});
	});

	test('a taken name gets a number after it', () => {
		assert.deepStrictEqual([baseHalfNoteTitleNameNumbered('Anatomy', 2), baseHalfNoteTitleNameNumbered('特征', 11)], ['Anatomy 2', '特征 11']);
	});
});
