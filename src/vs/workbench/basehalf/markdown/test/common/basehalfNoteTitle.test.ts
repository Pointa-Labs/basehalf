/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import * as assert from 'assert';
import { hasKey } from '../../../../../base/common/types.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { baseHalfNoteStartsAtTitleLine, baseHalfNoteTitle, baseHalfNoteTitleChange, baseHalfNoteTitleName, baseHalfNoteTitleNameNumbered, BaseHalfNoteTitleSteps, baseHalfNoteWithTitleChange } from '../../common/basehalfNoteTitle.js';

suite('BaseHalfNoteTitle', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	/** What undo, and a redo after it, give of a change of a title. */
	function undoOf(before: string, after: string, content = after) {
		const steps = new BaseHalfNoteTitleSteps(before, after);
		const undone = steps.next(content, true);
		return hasKey(undone, { text: true }) ? undone.text : undone.refused;
	}

	test('undo of a title puts the note back as it was, and redo writes the title again', () => {
		const pairs: Record<string, [before: string, after: string]> = {
			replaced: ['# Old\n\nText.\n', '# New\n\nText.\n'],
			otherLevel: ['## Old\ntext right below', '# New\ntext right below'],
			carriageReturns: ['# Old\r\n\r\nText\r\n', '# New\r\n\r\nText\r\n'],
			frontmatter: ['---\nupstream:\n  - a.md\n---\n\n# Old\n\nText', '---\nupstream:\n  - a.md\n---\n\n# New\n\nText'],
			byteOrderMark: ['﻿# Old\n\nText', '﻿# New\n\nText'],
			setext: ['Under\n=====\n\ntext', '# New\n\ntext'],
			setextRightAbove: ['Under\n=====\ntext right below', '# New\ntext right below'],
			endsWithSpaces: ['# Old  \n\nText.\n', '# New　\n\nText.\n'],
			newNote: ['', '# Anatomy'],
			newNoteWithLineEnd: ['', '# Anatomy\n'],
			newNoteFromLine: ['---\nupstream:\n  - a.md\n---\n', '---\nupstream:\n  - a.md\n---\n\n# Anatomy\n'],
			above: ['Text.\n', '# New\n\nText.\n'],
			aboveIndented: ['　　Text.\n', '# New\n\n　　Text.\n'],
			aboveDefinition: ['[ref]: https://x.y\n', '# New\n\n[ref]: https://x.y\n'],
			aboveTitle: ['# Old\n\nText.\n', '# New\n\n# Old\n\nText.\n'],
			aboveSameHeading: ['# Old\n\n# Old\n\nText.\n', '# New\n\n# Old\n\nText.\n'],
			emptyTitle: ['#\n\n## Goals\n', '# Plan\n\n## Goals\n'],
			emptyTitleRightAbove: ['#\ntext\n', '# Plan\ntext\n'],
			picture: ['# ![](a.png)\n\nText.\n', '# ![](a.png) Plan\n\nText.\n'],
			takenAway: ['# Old\n\n## Next\n\nText.\n', '## Next\n\nText.\n'],
			madeTitle: ['Anatomy\n\ntext', '# Anatomy\n\ntext'],
			madeTitleOfLine: ['Anatomy\ntext', '# Anatomy\ntext'],
			madeTitleOfListItem: ['- Anatomy\n- Feeding\n\ntext', '# Anatomy\n\n- Feeding\n\ntext'],
			madeTitleOfTask: ['- [ ] Anatomy\n- [x] Feeding\n', '# Anatomy\n\n- [x] Feeding\n'],
			joined: ['# Old\n\nText.', '# OldText.'],
			joinedAboveText: ['# Old\n\nText.\n\nMore.\n', '# Old: Text.\n\nMore.\n'],
			joinedLines: ['# Old\n\nOne\ntwo\n\nMore.\n', '# OldOne<br>two\n\nMore.\n'],
			joinedParagraphs: ['# Old\n\nFirst line\n\nSecond line\n\nMore.\n', '# Old first line, second line\n\nMore.\n'],
			joinedLink: ['# Old\n\nVisit <https://x.y/z> now\n\nMore.\n', '# OldVisit https://x.y/z now\n\nMore.\n'],
			cut: ['# Long title here', '# Long\n\ntitle here'],
			cutAboveText: ['# Long title here\n\nText.\n', '# Long\n\ntitle here\n\nText.\n'],
			cutWithCapital: ['# Long title here\n', '# Long\n\nTitle here\n'],
			cutChinese: ['# 黑洞是什么\n', '# 黑洞\n\n是什么\n'],
			cutInAFormat: ['# Long **title here**\n', '# Long **title**\n\n**here**\n'],
			cutParagraph: ['Cats. They sleep.\n\nText.\n', '# Cats.\n\nThey sleep.\n\nText.\n'],
			cutElsewhere: ['# Old\n\nText one. Text two.\n', '# Old Text one.\n\nText two.\n'],
		};
		for (const [name, [before, after]] of Object.entries(pairs)) {
			const change = baseHalfNoteTitleChange(before, after);
			assert.deepStrictEqual(
				{ name, canUndo: change.canUndo, undone: baseHalfNoteWithTitleChange(after, change, true), canRedo: change.canRedo, redone: baseHalfNoteWithTitleChange(before, change, false) },
				{ name, canUndo: true, undone: before, canRedo: true, redone: after }
			);
		}
	});

	test('undo of a title keeps what was written in the text in the same edit', () => {
		const notes: Record<string, [before: string, after: string, undone: string]> = {
			changed: ['# Old\n\nText.\n', '# New\n\nText, and more.\n', '# Old\n\nText, and more.\n'],
			written: ['# Old', '# New\n\nOld things, long ago.', '# Old\n\nOld things, long ago.'],
			newNote: ['', '# Plan\n\nText.', 'Text.'],
			newNoteWithHeading: ['', '# Plan\n\n## Goals\n\nText.', '#\n\n## Goals\n\nText.'],
			newNoteLikeFrontmatter: ['', '## T\n\n---\ntags: a\n---\n\nText\n', '##\n\n---\ntags: a\n---\n\nText\n'],
			aboveChanged: ['Text.\n', '# New\n\nText, and more.\n', 'Text, and more.\n'],
			aboveWithText: ['Text.\n', '# New\n\nIntro.\n\nText.\n', 'Intro.\n\nText.\n'],
			aboveTitleChanged: ['# Old\n\nText.\n', '# New\n\n# Old\n\nText, and more.\n', '# Old\n\nText, and more.\n'],
			takenAway: ['# Old\n\nGone.\n\n## Next\n\nText.\n', '## Next\n\nText, and more.\n', '# Old\n\n## Next\n\nText, and more.\n'],
			madeTitle: ['Anatomy\n\ntext', '# Anatomy\n\ntext, changed', 'Anatomy\n\ntext, changed'],
			joined: ['# Old\n\nText.\n\nMore.\n', '# OldText.\n\nMore words.\n\nNew.\n', '# Old\n\nText.\n\nMore words.\n\nNew.\n'],
			joinedBesideOther: ['# Old\n\nThe cat\n', '# OldThe cat\n\nThe dog\n', '# Old\n\nThe cat\n\nThe dog\n'],
			cut: ['# 黑洞是什么\n\n正文。\n', '# 黑洞\n\n是什么\n\n正文改了。\n', '# 黑洞是什么\n\n正文改了。\n'],
			shortened: ['# Long title\n\ntitle', '# Long\n\ntitle and more', '# Long title\n\ntitle and more'],
			shortenedAboveText: ['# Long title\n\ntitle\n\nText.\n', '# Long\n\ntitle\n\nText, changed.\n', '# Long title\n\ntitle\n\nText, changed.\n'],
			sharesWords: ['# Language Features\n\nIntro.\n\n## Features\n\nText.\n', '# Language Features of PHP\n\nIntro.\n\nA new paragraph.\n\nText.\n', '# Language Features\n\nIntro.\n\nA new paragraph.\n\nText.\n'],
			sharesLetters: ['# Old\n\nIntro.\n\n## A\n\nText.\n', '# About\n\nIntro, changed.\n\nText.\n', '# Old\n\nIntro, changed.\n\nText.\n'],
			sharesShortWords: ['# Plan\n\nThe goals are many.\n', '# The plan\n\nGoals are many.\n', '# Plan\n\nGoals are many.\n'],
			deleted: ['# Trip Plan\n\nGone.\n\nPlan\n\nText.\n', '# Trip Plan 2031\n\nText.\n', '# Trip Plan\n\nText.\n'],
			secondHeading: ['# Old\n\nText.\n\n# Old\n\nMore.\n', '# New\n\nText.\n\n# Old\n\nMore, changed.\n', '# Old\n\nText.\n\n# Old\n\nMore, changed.\n'],
			frontmatterCame: ['', '---\nupstream:\n  - a.md\n---\n\n# Anatomy\n\nText.', '---\nupstream:\n  - a.md\n---\n\nText.'],
			frontmatterWent: ['---\nupstream:\n  - a.md\n---\n\n# Old\n\nText.', '# New\n\nText.', '# Old\n\nText.'],
		};
		for (const [name, [before, after, undone]] of Object.entries(notes)) {
			assert.deepStrictEqual({ name, undone: undoOf(before, after) }, { name, undone });
		}
	});

	test('undo of a title leaves words of it twice rather than take away what may have been typed', () => {
		const notes: Record<string, [before: string, after: string, undone: string]> = {
			goneOn: ['# Long title here\n\nText.\n', '# Long\n\ntitle here, and more\n\nText.\n', '# Long title here\n\ntitle here, and more\n\nText.\n'],
			ended: ['# Long title here\n', '# Long\n\ntitle here!\n', '# Long title here\n\ntitle here!\n'],
			titledAnew: ['# Black holes and how they form\n', '# Black holes explained\n\nand how they form\n', '# Black holes and how they form\n\nand how they form\n'],
			movedDown: ['# Old\n\nText.\n', '# New\n\nOld\n\nText.\n', '# Old\n\nOld\n\nText.\n'],
			picture: ['# Long title here\n', '# Long\n\n<img src="x.png" width="300">\n\ntitle here\n', '# Long title here\n\n<img src="x.png" width="300">\n\ntitle here\n'],
			line: ['# Long title here\n', '# Long\n\n---\n\ntitle here\n', '# Long title here\n\n---\n\ntitle here\n'],
			comment: ['# Long title here\n', '# Long\n\n<!-- a comment -->\n\ntitle here\n', '# Long title here\n\n<!-- a comment -->\n\ntitle here\n'],
			namesTheOldTitle: ['# Black holes', '# Gravity\n\nBlack holes are where it wins.', '# Black holes\n\nBlack holes are where it wins.'],
		};
		for (const [name, [before, after, undone]] of Object.entries(notes)) {
			const steps = new BaseHalfNoteTitleSteps(before, after);
			const result = steps.next(after, true);
			steps.done(after, undone);
			assert.deepStrictEqual(
				{ name, result, redo: steps.next(undone, false), redoOfOther: steps.next(`${undone}\nand more\n`, false) },
				{ name, result: { text: undone }, redo: { text: after }, redoOfOther: { refused: 'words' } }
			);
		}
	});

	test('undo of a title changes nothing where the title may hold words of the text', () => {
		const notes: Record<string, [before: string, after: string]> = {
			joinedAndGoneOn: ['# Old\n\nText.\n\nMore.\n', '# Old and now Text.\n\nMore words.\n'],
			joinedInPart: ['# Old title\n\nFirst para text.\n\nMore.\n', '# Old para text.\n\nMore.\n'],
			joinedInsideAWord: ['# Old title\n\nFirst paragraph\n\nMore.\n', '# Oldagraph\n\nMore.\n'],
			joinedListItem: ['# Old\n\n- one\n- two\n\nMore.\n', '# Oldone\n\n- two\n- three\n\nMore.\n'],
			joinedCharacterReference: ['# Cartoons\n\nTom &amp; Jerry\n\nMore.\n', '# CartoonsTom & Jerry\n\nMore.\n'],
			joinedFormat: ['# Old\n\n**B**read\n\nMore.\n', '# Old **b**read now\n\nMore.\n'],
			joinedShortWords: ['# Old\n\nTo do\n\nMore.\n', '# Old, to do it\n\nMore.\n'],
			joinedShortWord: ['# Old title\n\nBlack holes and the sun\n\nMore.\n', '# Old sun\n\nMore.\n'],
			joinedOrRepeated: ['# Plan\n\nGoals', '# Plan Goals\n\nGoals of May'],
			joinedChinese: ['# 黑洞\n\n是什么\n\n正文。\n', '# 黑洞是什么呢\n\n正文。\n'],
			becameTitle: ['# Old\n\nIntro.\n\nAnatomy of a cell\n\nMore.\n', '# Anatomy of a cell\n\nIntro.\n\nMore.\n'],
			becameTitleOfNone: ['Intro.\n\nAnatomy\n\nText.\n', '# Anatomy\n\nIntro.\n\nTyped words here.\n\nText.\n'],
			becameTitleInPart: ['# Trip\n\nTo Japan in May with Anna.\n', '# To Japan in May\n\nwith Anna.\n'],
			endBecameTitle: ['This note is about black holes\n\nMore.\n', '# black holes\n\nThis note is about\n\nMore.\n'],
			extended: ['# Trip\n\nIntro.\n\nJapan\n\nText.\n', '# Trip to Japan\n\nIntro, changed.\n\nText.\n\nNew.\n'],
			movedAboveTheTitle: ['# Old\n\nText.\n\nMore.\n', '# Text.\n\n# Old\n\nMore.\n'],
		};
		for (const [name, [before, after]] of Object.entries(notes)) {
			assert.deepStrictEqual({ name, undone: undoOf(before, after) }, { name, undone: 'words' });
		}
	});

	test('undo of a title keeps the text and the frontmatter that came since, and leaves a note whose start is another one', () => {
		const replaced = baseHalfNoteTitleChange('# Old\n\nText.\n', '# New\n\nText.\n');
		const made = baseHalfNoteTitleChange('', '# Anatomy');
		const joined = baseHalfNoteTitleChange('# Old\n\nText.\n', '# OldText.\n');
		const cut = baseHalfNoteTitleChange('# Long title\n', '# Long\n\ntitle\n');
		const listed = baseHalfNoteTitleChange('---\nupstream:\n  - a.md\n---\n\n# Old\n', '---\nupstream:\n  - a.md\n---\n\n# New\n');
		const aboveTitle = baseHalfNoteTitleChange('# Old\n\nText.\n', '# New\n\n# Old\n\nText.\n');
		assert.deepStrictEqual({
			textChanged: baseHalfNoteWithTitleChange('# New\n\nText, and more.\n', replaced, true),
			otherTitle: baseHalfNoteWithTitleChange('# Newer\n\nText.\n', replaced, true),
			otherTitleRedo: baseHalfNoteWithTitleChange('# Older\n\nText.\n', replaced, false),
			noTitle: baseHalfNoteWithTitleChange('Text.\n', replaced, true),
			bodyTyped: baseHalfNoteWithTitleChange('# Anatomy\n\nBody', made, true),
			bodyTypedRedo: baseHalfNoteWithTitleChange('Body', made, false),
			headingTyped: baseHalfNoteWithTitleChange('# Anatomy\n\n## Head\n', made, true),
			headingTypedRedo: baseHalfNoteWithTitleChange('#\n\n## Head\n', made, false),
			titleCameSince: baseHalfNoteWithTitleChange('## Head\n', made, false),
			frontmatterCame: baseHalfNoteWithTitleChange('---\nupstream:\n  - a.md\n---\n\n# Anatomy\n\nBody', made, true),
			frontmatterCameRedo: baseHalfNoteWithTitleChange('---\nupstream:\n  - a.md\n---\nBody', made, false),
			frontmatterWithoutEndRedo: baseHalfNoteWithTitleChange('---\nupstream:\n  - a.md\n---', made, false),
			frontmatterCameRightAbove: baseHalfNoteWithTitleChange('---\nupstream:\n  - a.md\n---\n# New\n\nText.\n', replaced, true),
			frontmatterWent: baseHalfNoteWithTitleChange('# New\n', listed, true),
			frontmatterChanged: baseHalfNoteWithTitleChange('---\nupstream:\n  - a.md\n  - b.md\n---\n\n# New\n', listed, true),
			joinedTextBelow: baseHalfNoteWithTitleChange('# OldText.\nbelow\n', joined, true),
			joinedRedo: baseHalfNoteWithTitleChange('# Old\n\nText.\n\nMore.\n', joined, false),
			joinedRedoOfOther: baseHalfNoteWithTitleChange('# Old\n\nText. And more.\n', joined, false),
			cutTextBelow: baseHalfNoteWithTitleChange('# Long\n\ntitle\n\nText.\n', cut, true),
			cutGoneOn: baseHalfNoteWithTitleChange('# Long\n\ntitle, and more\n\nText.\n', cut, true),
			cutChanged: baseHalfNoteWithTitleChange('# Long\n\ntitles of books\n', cut, true),
			cutRedo: baseHalfNoteWithTitleChange('# Long title\n\nText.\n', cut, false),
			aboveTitleParted: baseHalfNoteWithTitleChange('# New\n\nBetween.\n\n# Old\n\nText.\n', aboveTitle, true)
		}, {
			textChanged: '# Old\n\nText, and more.\n',
			otherTitle: undefined,
			otherTitleRedo: undefined,
			noTitle: undefined,
			bodyTyped: 'Body',
			bodyTypedRedo: '# Anatomy\n\nBody',
			headingTyped: '#\n\n## Head\n',
			headingTypedRedo: '# Anatomy\n\n## Head\n',
			titleCameSince: undefined,
			frontmatterCame: '---\nupstream:\n  - a.md\n---\n\nBody',
			frontmatterCameRedo: '---\nupstream:\n  - a.md\n---\n# Anatomy\n\nBody',
			frontmatterWithoutEndRedo: '---\nupstream:\n  - a.md\n---\n# Anatomy',
			frontmatterCameRightAbove: '---\nupstream:\n  - a.md\n---\n# Old\n\nText.\n',
			frontmatterWent: '# Old\n',
			frontmatterChanged: '---\nupstream:\n  - a.md\n  - b.md\n---\n\n# Old\n',
			joinedTextBelow: '# Old\n\nText.\n\nbelow\n',
			joinedRedo: '# OldText.\n\nMore.\n',
			joinedRedoOfOther: undefined,
			cutTextBelow: '# Long title\n\nText.\n',
			cutGoneOn: undefined,
			cutChanged: undefined,
			cutRedo: '# Long\n\ntitle\n\nText.\n',
			aboveTitleParted: undefined
		});
	});

	test('a redo right after an undo, and an undo right after a redo, give exactly what was there', () => {
		const before = '# Long title', after = '# Long\n\ntitle and more';
		const steps = new BaseHalfNoteTitleSteps(before, after);
		const undone = '# Long title\n\ntitle and more';
		const undo = steps.next(after, true);
		steps.done(after, undone);
		const redo = steps.next(undone, false);
		const redoOfOther = steps.next('# Long title\n', false);
		steps.done(undone, after);
		assert.deepStrictEqual({ undo, redo, redoOfOther, undoAgain: steps.next(after, true), undoOfOther: steps.next('# Longer\n', true) }, {
			undo: { text: undone },
			redo: { text: after },
			redoOfOther: { refused: 'words' },
			undoAgain: { text: undone },
			undoOfOther: { refused: 'changed' }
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
